// Racing on Saturn's ring, tied to the game: the window where a race is made or joined, the race itself (it moves
// the player and the camera, like a film), its display, and the stakes. The rules are in race.ts and raceRoom.ts.

import { Group, PerspectiveCamera, Vector3 } from "three";
import { audio } from "./audio";
import type { Game } from "./game";
import { getLang, t, tr } from "./i18n";
import { iconUrl } from "./icons";
import { disposeMerged } from "./merge";
import { ALIEN_PRIZE, clock, FINISH, gridX, LAP, LAPS, makeCourse, MAX_RACERS, onTrack, Pilot, Racer, RideKind, RIDES, rideOf, STAKES } from "./race";
import { RaceMsg, RaceRoom } from "./raceRoom";
import { alienLift, rideModel } from "./rides";
import { CourseView } from "./ring";
import { Alien, Film } from "./saucer";
import { writeSave } from "./save";
import type { Card } from "./ui";
import { seeded } from "./voxel";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** 1 -> "1er" / "1st" */
const nth = (n: number) => (getLang() === "fr" ? `${n}${n === 1 ? "er" : "e"}` : `${n}${["th", "st", "nd", "rd"][n > 3 ? 0 : n]}`);
const youAre = (n: number) => (getLang() === "fr" ? `Tu es ${nth(n)} !` : `You are ${nth(n)}!`);
/** Seconds from the lights to the start. */
const COUNT = 3.4;
const ALIENS = [
  { name: "Zip", ride: "skate", skin: 0x4ad8a0, suit: 0xd8508a, care: 0.72 },
  { name: "Bloup", ride: "bike", skin: 0xa8e84a, suit: 0x2a7ab8, care: 0.8 },
  { name: "Kwak", ride: "rollers", skin: 0x7ae04a, suit: 0xc87a1a, care: 0.87 },
] as const;

interface Rival {
  name: string;
  /** metres so far */
  s: number;
  ms: number;
}

/** One race under way. */
class RaceFilm implements Film {
  readonly at = { x: 0, z: 0 };
  readonly done: Promise<void>;
  readonly me: Racer;
  readonly fov = 58;
  /** seconds since the lights came on */
  t = 0;
  private finish!: () => void;
  private readonly view: CourseView;
  private readonly bots: { racer: Racer; pilot: Pilot; alien: Alien; name: string; rig: Group }[] = [];
  private said = 4;
  private place = 0;
  private readonly look = new Vector3();
  private readonly eye = new Vector3();
  private overFor = 0;
  private shake = 0;

  constructor(private readonly game: Game, ride: RideKind, seed: number, slot: number, of: number, aliens: boolean,
    private readonly rivals: () => Rival[], private readonly onFinish: (ms: number) => void) {
    this.done = new Promise((r) => (this.finish = r));
    const course = makeCourse(seed), group = game.area!.group;
    this.me = new Racer(rideOf(ride), gridX(slot, of), course);
    this.view = new CourseView(group, course, (at, color) => {
      game.effects.burst(at.clone().setY(0.4), color, 18, 5, 0.18);
      game.effects.ring(at, color, 2.4, 0.4);
      audio.play("boom", 0.7);
    });
    if (aliens) ALIENS.forEach((a, i) => {
      const racer = new Racer(rideOf(a.ride), gridX(i + 1, of), course);
      const rig = new Group();
      const alien = new Alien(rig, 0, 0, 0, a.skin, a.suit);
      alien.group.position.y = alienLift(a.ride);
      rig.add(rideModel(a.ride));
      group.add(rig);
      this.bots.push({ racer, pilot: new Pilot(racer, course, seeded(seed + i * 31), a.care), alien, name: a.name, rig });
    });
    const p = game.player;
    p.puppet = "idle1";
    p.setRide(ride);
    this.pose();
    const back = onTrack(this.me.s - 7, this.me.x * 0.6);
    this.eye.set(back.x, 3.4, back.z);
    game.ui.toast(t("race.ready"), t("race.how"), 2);
  }

  get running(): boolean {
    return this.t > COUNT;
  }

  step(dt: number): void {
    const g = this.game, input = g.input, me = this.me, p = g.player;
    this.t += dt;
    if (!this.running) {
      const n = Math.ceil(COUNT - this.t);
      if (n < this.said && n <= 3 && n > 0) {
        this.said = n;
        if (n < 3) g.ui.toast(`${n}`, "", 0.8);
        audio.play("click");
      }
    } else {
      if (this.said > 0) {
        this.said = 0;
        g.ui.toast(t("race.go"), "", 0.8);
        audio.play("levelup");
      }
      const free = !g.ui.isPanelOpen && g.mode === "play", axes = free ? input.moveAxes() : { x: 0, z: 0 };
      for (const e of me.step(dt, { x: axes.x, brake: axes.z > 0.7, jump: free && input.wasPressed("Space") })) this.event(e);
      for (const b of this.bots) b.racer.step(dt, b.pilot.steer());
    }
    p.ride?.update(dt, me.v, me.lean, me.y);
    this.shake = Math.max(0, this.shake - dt);
    this.pose();
    for (const b of this.bots) {
      const r = b.racer, w = onTrack(r.s, r.x);
      b.rig.position.set(w.x, r.y, w.z);
      b.rig.rotation.set(0, w.yaw, 0);
      b.rig.rotation.z = -r.lean * 0.25;
      b.alien.waving = r.stun > 0 || !this.running;
      b.alien.update(dt);
    }
    this.view.update(dt, me);
    this.hud();
    if (me.result) this.overFor += dt;
  }

  private event(e: string): void {
    const g = this.game, p = g.player.position, at = p.clone().setY(p.y + 0.5);
    if (e === "jump") audio.play("jump");
    else if (e === "land") audio.play("land");
    else if (e === "surprise") {
      g.effects.text(p.clone().setY(p.y + 2.6), t("race.watch"), "");
      audio.play("whistle", 0.35);
    } else if (e === "boost") {
      g.effects.burst(at, 0x5aff7a, 14, 4, 0.12);
      audio.play("jump2");
    } else if (e === "hit") {
      g.effects.burst(at, 0xffd23f, 20, 5, 0.14);
      this.shake = 0.35;
      audio.play("hurt");
    } else if (e === "lap") g.ui.toast(t("race.lastLap"), "", 1.4);
    else if (e === "finish") {
      audio.play("levelup");
      this.onFinish(this.me.result);
      g.ui.toast(youAre(this.rank()), clock(this.me.result), 2.6);
    }
  }

  private pose(): void {
    const p = this.game.player, me = this.me, w = onTrack(me.s, me.x);
    p.position.set(w.x, me.y, w.z);
    p.yaw = w.yaw + (me.stun > 0 ? (me.stun / 0.55) * Math.PI * 2 : 0); // a bump: spun right round
    p.lean = me.lean;
    this.at.x = w.x;
    this.at.z = w.z;
  }

  all(): Rival[] {
    return [...this.bots.map((b) => ({ name: b.name, s: b.racer.s, ms: b.racer.result })), ...this.rivals()];
  }
  /** 1: in front. */
  rank(): number {
    const me = this.me;
    return 1 + this.all().filter((r) => (me.result ? r.ms > 0 && r.ms < me.result : r.ms > 0 || r.s > me.s)).length;
  }

  private hud(): void {
    const el = document.getElementById("race")!, me = this.me, all = this.all(), n = this.rank();
    if (n !== this.place) {
      this.place = n;
      el.querySelector(".pos")!.innerHTML = `${nth(n)}<small>/${all.length + 1}</small>`;
    }
    el.querySelector(".info")!.textContent = `${t("race.lap", { n: Math.min(LAPS, Math.floor(me.s / LAP) + 1), of: LAPS })} · ${clock(me.result || Math.max(0, me.time * 1000))}`;
    const bar = el.querySelector(".bar")!, dots = [...all.map((r) => ({ k: "", s: r.s })), { k: "me", s: me.s }];
    while (bar.children.length > dots.length) bar.lastChild!.remove();
    while (bar.children.length < dots.length) bar.appendChild(document.createElement("i"));
    dots.forEach((d, i) => {
      const x = bar.children[i] as HTMLElement;
      x.className = d.k;
      x.style.left = `${Math.min(100, (d.s / FINISH) * 100)}%`;
    });
  }

  shoot(cam: PerspectiveCamera, dt: number): void {
    const me = this.me, over = this.overFor > 0.4;
    // Behind the racer, a little across, looking ahead round the bend. After the line, it comes round to the front.
    const from = over ? onTrack(me.s + 5.5, me.x + 2.4) : onTrack(me.s - 6.6, me.x * 0.72), to = over ? onTrack(me.s, me.x) : onTrack(me.s + 7, me.x * 0.72);
    const want = new Vector3(from.x, (over ? 1.8 : 3.5) + me.y * 0.35, from.z), aim = new Vector3(to.x, over ? 1.1 : 0.9 + me.y * 0.3, to.z);
    const k = over ? 1 - Math.exp(-dt * 3) : 1 - Math.exp(-dt * (this.t < 1 ? 5 : 14));
    // Kept at a steady distance: follow the turn at once, ease only the rest.
    this.eye.lerp(want, this.running && !over ? Math.max(k, 0.35) : k);
    if (!this.look.lengthSq()) this.look.copy(aim);
    this.look.lerp(aim, this.running && !over ? Math.max(k, 0.35) : k);
    cam.position.copy(this.eye);
    if (this.shake > 0) cam.position.y += Math.sin(this.t * 60) * 0.12 * (this.shake / 0.35);
    cam.lookAt(this.look);
    if (me.boost > 0) cam.position.lerp(this.look, -0.06 * Math.min(1, me.boost * 2));
    cam.updateMatrixWorld();
  }

  skip(): void {}

  end(): void {
    const p = this.game.player;
    p.puppet = null;
    p.setRide(null);
    p.lean = 0;
    this.view.dispose();
    for (const b of this.bots) {
      b.rig.removeFromParent();
      disposeMerged(b.rig);
    }
    this.finish();
  }
}

export class Racing {
  readonly me = Math.random().toString(36).slice(2, 12).padEnd(10, "0");
  readonly room: RaceRoom;
  private film: RaceFilm | null = null;
  /** racing the aliens rather than players */
  private solo = false;
  private last: { place: number; ms: number; prize: number; rows: { name: string; s: number; ms: number; me: boolean; ride?: RideKind }[] } | null = null;
  private stake = STAKES[1];
  private open = false;
  /** a friend is waiting there, until then */
  invitedUntil = 0;
  private invitedAt = 0;

  constructor(private readonly game: Game) {
    this.room = new RaceRoom({
      me: this.me, name: () => game.playerName, now: () => performance.now(),
      whereIs: (u) => this.remote(u)?.id ?? "",
      send: (m: RaceMsg) => game.mp.sendRace(m),
    }, {
      start: () => this.startRoom(),
      end: () => this.endRoom(),
      gone: () => {
        game.ui.toast(t("race.off"), "", 2.5);
        this.redraw();
      },
      change: () => this.redraw(),
    });
    document.getElementById("race-quit")!.onclick = () => this.quit();
  }

  /** A race is on: the player is on wheels. */
  get running(): boolean {
    return !!this.film;
  }

  /** What the others need to know: who I am in races, how far, on what. */
  state(): { rr: string; rp: number; rd: RideKind | "" } {
    const on = this.game.area?.kind === "ring";
    return { rr: on ? this.me : "", rp: Math.round((this.film?.me.s ?? 0) * 10) / 10, rd: this.film ? this.film.me.ride.id : "" };
  }

  private remote(u: string) {
    const now = performance.now();
    for (const r of this.game.mp.remotes.values()) {
      if (u && r.state?.rr === u && r.state.area === "ring" && now - r.lastSeen < (r.relayed ? 12_000 : 6000)) return r;
    }
    return undefined;
  }

  update(): void {
    if (this.game.area?.kind === "ring") this.room.update();
  }

  // ---- The race ------------------------------------------------------------

  private begin(film: RaceFilm): void {
    const g = this.game;
    this.film = film;
    g.ui.closePanel();
    g.input.reset();
    g.setFilm(film);
    document.body.classList.add("racing");
  }

  private startAliens(): void {
    this.solo = true;
    const seed = 1 + Math.floor(Math.random() * 1e9);
    this.begin(new RaceFilm(this.game, this.room.ride, seed, 0, 1 + ALIENS.length, true, () => [], () => {
      setTimeout(() => this.solo && this.film && this.endAliens(), 2600);
    }));
  }

  private startRoom(): void {
    const g = this.game, room = this.room, s = g.save;
    if (s.coins < room.stake) { // spent in the meantime
      room.leave();
      return g.ui.toast(t("race.poor"), "", 2.5);
    }
    s.coins -= room.stake;
    writeSave(s);
    if (room.stake) audio.play("coin");
    this.solo = false;
    // The same places on the line for everybody.
    const order = room.racers.map((r) => r.u).sort();
    this.begin(new RaceFilm(g, room.ride, room.seed, order.indexOf(this.me), order.length, false,
      () => room.racers.filter((r) => r.u !== this.me).map((r) => {
        const st = this.remote(r.u)?.state;
        return { name: r.name, s: room.times.has(r.u) ? FINISH : st?.rd ? st.rp ?? 0 : 0, ms: room.times.get(r.u) ?? 0 };
      }), (ms) => {
        room.finished(ms);
        if (room.state === "over") setTimeout(() => this.showRoom(), 2600); // the winner is known already
      }));
  }

  private endAliens(): void {
    const film = this.film!, ms = film.me.result, place = film.rank(), prize = place === 1 ? ALIEN_PRIZE : 0, s = this.game.save;
    if (prize) this.earn(prize);
    s.races = { run: (s.races?.run ?? 0) + 1, won: (s.races?.won ?? 0) + (place === 1 ? 1 : 0), best: Math.min(s.races?.best || 1e9, ms) };
    writeSave(s);
    const rows = [{ name: this.game.playerName, s: FINISH, ms, me: true, ride: this.room.ride }, ...film.all().map((r) => ({ name: r.name, s: r.s, ms: r.ms, me: false, ride: ALIENS.find((a) => a.name === r.name)?.ride as RideKind }))];
    this.last = { place, ms, prize, rows: rows.sort((a, b) => (a.ms || 1e9) - (b.ms || 1e9) || b.s - a.s) };
    this.stop();
    this.show();
  }

  /** Players: the winner is known. */
  private endRoom(): void {
    const room = this.room, won = room.winner?.u === this.me, s = this.game.save;
    if (won && room.pot) this.earn(room.pot);
    const mine = room.times.get(this.me) ?? 0;
    s.races = { run: (s.races?.run ?? 0) + 1, won: (s.races?.won ?? 0) + (won ? 1 : 0), best: Math.min(s.races?.best || 1e9, mine || 1e9) };
    writeSave(s);
    if (won) audio.play("levelup");
    else if (room.winner && !mine) this.game.ui.toast(t("race.wonBy", { name: room.winner.name }), t("race.finishAnyway"), 2.6);
    if (mine) setTimeout(() => this.showRoom(), 0);
  }

  private showRoom(): void {
    if (!this.film || this.solo) return;
    this.stop();
    this.show();
  }

  private earn(n: number): void {
    this.game.save.coins += n;
    this.game.effects.text(this.game.player.position.clone().setY(2.4), `+${n}`, "coin");
    audio.play("coin");
  }

  private stop(): void {
    this.film = null;
    this.game.setFilm(null);
    document.body.classList.remove("racing");
    const p = this.game.player, at = onTrack(-6 + Math.random() * 2, (Math.random() - 0.5) * 4);
    p.place(new Vector3(at.x, 0, at.z), at.yaw);
    this.game.camYaw = at.yaw + Math.PI;
  }

  /** Give up: the stake stays in the pot. */
  private quit(): void {
    if (!this.film) return;
    if (!this.solo && this.room.state === "run") this.room.leave();
    this.solo = false;
    this.stop();
    this.game.ui.toast(t("race.quitted"), "", 2);
  }

  /** The player goes somewhere else. */
  left(): void {
    if (this.film) {
      this.film = null;
      this.game.setFilm(null);
      document.body.classList.remove("racing");
    }
    this.solo = false;
    this.last = null;
    if (this.room.state !== "none") this.room.leave();
  }

  // ---- The window ------------------------------------------------------------

  private redraw(): void {
    if (this.open) this.game.ui.redrawPanel();
  }

  show(): void {
    const g = this.game;
    if (g.mode !== "play" || this.film) return;
    g.mode = "busy";
    g.input.reset();
    this.open = true;
    g.ui.panel(t("race.title"), t("race.sub"), () => [this.card()], () => {
      this.open = false;
      g.mode = "play";
      g.input.reset();
      if (this.room.state === "over") this.room.leave();
      this.last = null;
    }, () => g.save.coins);
  }

  private card(): Card {
    const room = this.room, over = room.state === "over" || !!this.last;
    const html = over ? this.resultHtml() : `${this.ridesHtml()}${room.state === "open" ? this.lobbyHtml() : this.choiceHtml()}`;
    return { title: "", actions: [], custom: { html: `<div class="race">${html}</div>`, bind: (el) => this.bind(el) } };
  }

  private ridesHtml(): string {
    const top = { speed: 15.6, side: 9, jump: 8.8 }, low = { speed: 13.6, side: 4.5, jump: 4.4 };
    const bar = (k: "speed" | "side" | "jump", v: number) => `<span><em>${t(`race.${k}`)}</em><u><s style="width:${Math.round(((v - low[k]) / (top[k] - low[k])) * 100)}%"></s></u></span>`;
    return `<h3 class="rides-title">${t("race.ride")}</h3><div class="rides">${RIDES.map((r) => `<button data-ride="${r.id}" class="${r.id === this.room.ride ? "on" : ""}" title="${esc(tr(r.desc))}">
      <img alt="" src="${iconUrl(r.id)}" /><b>${esc(tr(r.name))}</b>${bar("speed", r.speed)}${bar("side", r.side)}${bar("jump", r.jump)}</button>`).join("")}</div>`;
  }

  private choiceHtml(): string {
    const coins = this.game.save.coins, offers = [...this.room.offers.values()];
    if (!STAKES.includes(this.stake) || this.stake > coins) this.stake = [...STAKES].reverse().find((x) => x <= Math.min(coins, STAKES[1])) ?? 0;
    return `<div class="ways">
      <section><h3>${t("race.friends")}</h3>
        ${offers.map((o) => `<div class="offer"><div><b>${esc(t("race.of", { name: o.racers[0].name }))}</b><small>${o.stake ? `<span class="coin"></span> ${t("race.stakeIs", { n: o.stake })}` : t("race.free")} · ${t("race.count", { n: o.racers.length })}</small></div>
          <button class="primary" data-join="${esc(o.id)}" ${o.stake > coins || o.racers.length >= MAX_RACERS ? "disabled" : ""}>${o.stake > coins ? t("race.poorShort") : t("race.join")}</button></div>`).join("")}
        <p>${t("race.friendsText")}</p>
        <div class="stakes" role="group" aria-label="${t("race.stake")}">${STAKES.map((n) => `<button data-stake="${n}" class="${n === this.stake ? "on" : ""}" ${n > coins ? "disabled" : ""}>${n ? `<span class="coin"></span>${n}` : t("race.free")}</button>`).join("")}</div>
        <button data-do="open" class="${offers.length ? "" : "primary"}">${t("race.create")}</button>
      </section>
      <section><h3>${t("race.aliens")}</h3><p>${t("race.aliensText", { n: ALIEN_PRIZE })}</p>
        <button data-do="aliens">${t("race.start")}</button></section></div>`;
  }

  private lobbyHtml(): string {
    const room = this.room, n = room.racers.length;
    const host = room.racers.find((r) => r.u === room.host)?.name ?? "?";
    return `<h3>${t("race.on")} · ${room.stake ? `${t("race.pot")} <span class="coin"></span> ${room.pot}` : t("race.free")}</h3>
      <ul class="grid">${room.racers.map((r) => `<li class="${r.u === this.me ? "me" : ""}"><img alt="" src="${iconUrl(r.ride)}" />${esc(r.name)}</li>`).join("")}</ul>
      <p>${room.hosting ? (n < 2 ? t("race.needTwo") : t("race.canGo")) : t("race.waiting", { name: esc(host) })}</p>
      <div class="row">${room.hosting ? `<button class="primary" data-do="go" ${n < 2 ? "disabled" : ""}>${t("race.start")}</button><button data-do="invite" class="${n < 2 ? "primary" : ""}">${t("race.invite")}</button>` : ""}
        <button data-do="leave">${t("race.leave")}</button></div>`;
  }

  private resultHtml(): string {
    const room = this.room, last = this.last;
    const rows = last ? last.rows : room.ranking().map((r) => ({ name: r.name, ms: r.ms, me: r.u === this.me, ride: r.ride, out: room.quit.has(r.u) }));
    const won = last ? last.place === 1 : room.winner?.u === this.me, prize = last ? last.prize : won ? room.pot : 0;
    const title = won ? t("race.youWon") : last ? youAre(last.place) : t("race.wonBy", { name: esc(room.winner?.name ?? "?") });
    const lost = !last && !won && room.stake ? `<p>${t("race.lost", { n: room.stake, name: esc(room.winner?.name ?? "?") })}</p>` : "";
    return `<div class="won ${won ? "yes" : ""}"><b>${title}</b>${prize ? `<span><span class="coin"></span> +${prize}</span>` : ""}</div>${lost}
      <ol class="ranks">${rows.map((r, i) => `<li class="${r.me ? "me" : ""}"><i>${i + 1}</i>${r.ride ? `<img alt="" src="${iconUrl(r.ride)}" />` : ""}<b>${esc(r.name)}</b><small>${r.ms ? clock(r.ms) : t("out" in r && r.out ? "race.out" : "race.onTrack")}</small></li>`).join("")}</ol>
      <div class="row"><button class="primary" data-do="again">${t("race.again")}</button></div>`;
  }

  private bind(el: HTMLElement): void {
    const g = this.game, room = this.room, all = (q: string, f: (b: HTMLButtonElement) => void) => el.querySelectorAll<HTMLButtonElement>(q).forEach((b) => (b.onclick = () => (audio.play("click"), f(b))));
    all("[data-ride]", (b) => {
      room.setRide(b.dataset.ride as RideKind);
      g.save.ride = room.ride;
      writeSave(g.save);
      this.redraw();
    });
    all("[data-stake]", (b) => {
      this.stake = Number(b.dataset.stake);
      this.redraw();
    });
    all("[data-join]", (b) => {
      const o = room.offers.get(b.dataset.join!);
      if (o && o.stake <= g.save.coins) room.join(o.id);
      this.redraw();
    });
    all("[data-do]", (b) => {
      const what = b.dataset.do;
      if (what === "aliens") return this.startAliens();
      if (what === "go") return room.go();
      if (what === "open") {
        if (this.stake <= g.save.coins) room.open(this.stake);
        this.invite(false);
      } else if (what === "invite") this.invite(true);
      else if (what === "leave") room.leave();
      else if (what === "again") {
        if (room.state === "over") room.leave();
        this.last = null;
      }
      this.redraw();
    });
  }

  /** Tell friends online, wherever they are. At most every 20 seconds. */
  private invite(say: boolean): void {
    const now = performance.now();
    const n = now - this.invitedAt < 20_000 && this.invitedAt ? -1 : this.game.mp.inviteToRace();
    if (n >= 0) this.invitedAt = now;
    if (say) this.game.ui.toast(n < 0 ? t("race.invitedAlready") : n ? t("race.invited", { n }) : t("race.nobody"), "", 2.4);
  }
}
