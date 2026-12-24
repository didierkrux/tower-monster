import { floorId } from "./catalog";
import { MateLevel, teamLevel } from "./teamplay";
import { Vector3 } from "three";
import type { Game } from "./game";
import { t } from "./i18n";
import { Monster, ROOMS, Target } from "./monsters";
import { cleanTeam, newTeamCode, sameTeam } from "./identity";
import { Mailbox, relayPool } from "./mailbox";
import { RelayLink } from "./relay";
import { loadTeam, saveTeam } from "./save";
import { Net, NetMsg } from "./net";
import { cleanMonsters, cleanState, floorIn, num, text } from "./proto";
import { type PlayerState, RemotePlayer } from "./remote";

/**
 * Playing together. Everyone on the server sees everyone else in the village, the hall and the
 * shops. In the tower's levels you only see your team, and you all fight the same monsters:
 * the teammate who reached the floor first runs them and sends snapshots; the others mirror
 * them and send their hits back. Coins for a kill go to every teammate on the floor.
 */
/** How often to tell far friends I am here, and how long they count as online after that. */
const FAR_EVERY_MS = 25_000, FAR_ONLINE_MS = 70_000;

/** The most Meebits drawn at once: teammates and friends first, then the nearest. The others are simple figures. */
const MAX_SHOWN = matchMedia("(pointer: coarse)").matches ? 6 : 20;

export class Multiplayer {
  readonly net = new Net();
  readonly remotes = new Map<string, RemotePlayer>();
  /** friends (by account) who say through the relays that they're here, for those out of direct reach */
  private readonly far = new Map<string, { name: string; area: string; tag: string; others: boolean; seen: number; since: number }>();
  private readonly mail = new Mailbox((pk) => this.game.isFriend(pk), (pk, m) => this.onMail(pk, m));
  private readonly relay = new RelayLink(this.net, relayPool);
  /** when this player arrived in the current place */
  since = Date.now();
  /** just got here, or back from a pause: `since` is worked out on the next frame */
  private arriving = true;
  private lastFrame = 0;
  private shown = new Set<string>();
  /** those shown with their Meebit */
  private full = new Set<string>();
  private sendIn = 0;
  private sendAllIn = 0;
  private monIn = 0;
  private nextMonId = 1;
  private wasAuthority = true;

  constructor(private readonly game: Game) {
    const n = this.net;
    n.on("state", (m) => this.onState(m));
    // A direct link opened to someone followed through the relays: same figure, so nobody blinks.
    n.on("linked", (m) => {
      const id = String(m.from), old = String(m.old), r = this.remotes.get(old);
      if (!r || this.remotes.has(id)) return;
      this.remotes.delete(old);
      this.remotes.set(id, r);
      r.id = id;
    });
    n.on("bye", (m) => {
      this.drop(String(m.from));
    });
    n.on("team-info", () => this.game.ui.setTeamList(this.teamList(), this.net.team));
    n.on("mon", (m) => this.onMonsters(m));
    n.on("hit", (m) => this.onHit(m));
    n.on("kill", (m) => this.onKill(m));
    n.on("hurt", (m) => this.onHurt(m));
    // Invitations, and asking to join: friends only.
    n.on("invite", (m) => this.fromFriend(m, (name, from) => this.game.invited("invite", name, cleanTeam(m.code), from)));
    n.on("ask", (m) => this.fromFriend(m, (name, from) => this.game.invited("ask", name, "", from)));
    n.on("race", (m) => this.game.racing.room.receive(String(m.from), m));
    n.on("raceinvite", (m) => {
      const from = String(m.from), pk = n.accountOf(from);
      if (n.isMate(from) || this.game.isFriend(pk)) this.game.invited("race", this.nameOf(m), "", pk || from);
    });
    // "I sent you a friend request" (or answered yours): only a nudge, the signed note itself is on the relays.
    n.on("friend", (m) => n.accountOf(String(m.from)) && this.game.friendNews());
    n.on("chat", (m) => {
      // From a teammate, or from a friend (wherever they are). Nobody else can write to you.
      const from = String(m.from), mate = n.isMate(from);
      if (!mate && !this.game.isFriend(n.accountOf(from))) return;
      this.game.chatReceived(this.nameOf(m), text(m.text, 140));
    });
    n.on("shot", (m) => {
      if (m.area !== this.areaKey()) return;
      const v = (k: string) => num(m[k], -100, 100);
      this.game.spawnShot(new Vector3(v("x"), v("y"), v("z")), new Vector3(v("vx"), v("vy"), v("vz")), num(m.c, 0, 0xffffff));
    });
  }

  private drop(id: string): void {
    this.remotes.get(id)?.dispose();
    this.remotes.delete(id);
  }

  private remote(id: string): RemotePlayer {
    let r = this.remotes.get(id);
    if (!r) this.remotes.set(id, (r = new RemotePlayer(id, this.game.stage.scene, this.game.ui.layer)));
    return r;
  }

  private nameOf(m: NetMsg): string {
    return this.remotes.get(String(m.from))?.state?.name ?? (text(m.name, 16) || "?");
  }

  /** `from` is given as the friend's account. */
  private fromFriend(m: NetMsg, then: (name: string, from: string) => void): void {
    const pk = this.net.accountOf(String(m.from));
    if (this.game.isFriend(pk)) then(this.nameOf(m), pk);
  }

  /** About a race on the ring: to everyone there. */
  sendRace(m: NetMsg): void {
    this.net.sendTo(m, this.net.peersIn("ring"));
  }

  /** Tell friends online and teammates that a race is waiting for them. Returns how many. */
  inviteToRace(): number {
    const m = { t: "raceinvite", name: this.game.playerName }, ring = new Set(this.net.peersIn("ring")), done = new Set<string>();
    for (const [pk, o] of this.online()) if (this.game.isFriend(pk) && o.area !== "ring") {
      this.sendFriend(pk, m);
      done.add(pk);
    }
    const mates = this.net.members.map((x) => x.id).filter((id) => id !== this.net.id && !ring.has(id) && !done.has(this.net.accountOf(id)));
    if (mates.length) this.net.sendTo(m, mates);
    return done.size + mates.length;
  }

  /** A line of chat to my teammates and my friends who are online. */
  sendChat(text: string, name: string): void {
    const msg = { t: "chat", text, name };
    this.net.sendTo(msg, this.chatPeers());
    for (const pk of this.farFriends()) this.mail.send(pk, msg);
  }

  /** Who a chat line goes to directly: teammates, and friends online. */
  private chatPeers(): string[] {
    const ids = new Set(this.net.members.map((m) => m.id).filter((id) => id !== this.net.id));
    for (const [pk, r] of onlineById(this)) if (this.game.isFriend(pk)) ids.add(r.id);
    return [...ids];
  }

  /** Is there anyone to read a chat line? */
  get canChat(): boolean {
    return this.chatPeers().length > 0 || this.farFriends().length > 0;
  }

  // ---- Friends out of direct reach -------------------------------------------------

  /** Friends online but only reachable through the relays. */
  private farFriends(): string[] {
    const direct = onlineById(this), now = performance.now();
    return [...this.far].filter(([pk, f]) => now - f.seen < FAR_ONLINE_MS && !direct.has(pk) && this.game.isFriend(pk)).map(([pk]) => pk);
  }

  /** Every account online, and how to reach it. */
  online(): Map<string, OnlinePlayer> {
    const map = new Map<string, OnlinePlayer>();
    for (const pk of this.farFriends()) {
      markSeen(pk);
      const f = this.far.get(pk)!;
      map.set(pk, { name: f.name, area: f.area, otherTeam: f.others && f.tag !== this.net.teamTag, mate: !!f.tag && f.tag === this.net.teamTag,
        skin: knownSkin(pk), cutOff: performance.now() - f.since > 20_000 }); // the direct link takes a few seconds
    }
    for (const [pk, r] of onlineById(this)) {
      if (this.game.isFriend(pk)) {
        rememberSkin(pk, r.state!.skin);
        markSeen(pk);
      }
      map.set(pk, { name: r.state!.name, skin: r.state!.skin, area: r.state!.area, otherTeam: this.busyElsewhere(r.id), mate: this.net.isMate(r.id), cutOff: false });
    }
    return map;
  }

  /** Already playing with others, in a team that isn't mine. (Being alone in a team doesn't count.) */
  private busyElsewhere(id: string): boolean {
    return this.net.inOtherTeam(id) && this.net.teamSize(id) > 1;
  }

  /** Whoever is shown closest, within `r` metres. */
  nearest(at: Vector3, r: number): (OnlinePlayer & { id: string }) | null {
    let best: RemotePlayer | null = null;
    for (const o of this.remotes.values()) {
      const d = o.pos.distanceTo(at);
      if (d < r && this.shown.has(o.id) && this.net.accountOf(o.id)) [best, r] = [o, d];
    }
    if (!best) return null;
    return { id: this.net.accountOf(best.id), name: best.state!.name, area: best.state!.area, otherTeam: this.busyElsewhere(best.id), mate: this.net.isMate(best.id), cutOff: false, skin: best.state!.skin };
  }

  /** Friend news for someone playing now, so they don't wait for their next look. */
  tellFriendNews(pk: string): void {
    const r = onlineById(this).get(pk);
    if (r) this.net.send({ t: "friend", to: r.id });
  }

  /** Send to a friend, directly if possible. */
  sendFriend(pk: string, m: NetMsg): void {
    const r = onlineById(this).get(pk);
    if (r) this.net.send({ ...m, to: r.id });
    else this.mail.send(pk, m);
  }

  /** Tell friends I can't see directly that I'm here (`ask`: say so too). */
  private sayHere(ask = false): void {
    if (document.hidden) return;
    const direct = onlineById(this);
    for (const pk of this.game.friendList().slice(0, 30)) if (!direct.has(pk)) this.here(pk, ask);
  }

  private here(pk: string, ask: boolean): void {
    this.mail.send(pk, { t: "here", name: this.game.playerName, area: this.areaKey(), tag: this.net.teamTag, others: this.net.members.length > 1, ask });
  }

  /** From a friend, through the relays (checked: signed by their account). */
  private onMail(pk: string, m: NetMsg): void {
    const name = text(m.name, 16) || "?";
    if (m.t === "here") {
      markSeen(pk);
      this.far.set(pk, { name, area: text(m.area, 40), tag: text(m.tag, 40), others: m.others === true, seen: performance.now(), since: this.far.get(pk)?.since ?? performance.now() });
      if (m.ask === true && !document.hidden) this.here(pk, false);
    } else if (m.t === "away") this.far.delete(pk);
    else if (m.t === "chat") this.game.chatReceived(name, text(m.text, 140));
    else if (m.t === "invite") this.game.invited("invite", name, cleanTeam(m.code), pk);
    else if (m.t === "ask") this.game.invited("ask", name, "", pk);
    else if (m.t === "raceinvite") this.game.invited("race", name, "", pk);
  }

  /** Open the friends' mailbox with the account's key. */
  openMail(secret: Uint8Array): void {
    this.mail.open(secret);
    this.relay.open();
    setTimeout(() => this.sayHere(true), 1500); // the relays need a moment to connect
    setTimeout(() => this.sayHere(true), 6000);
    setInterval(() => this.sayHere(), FAR_EVERY_MS);
    const away = () => this.farFriends().forEach((pk) => this.mail.send(pk, { t: "away" }));
    document.addEventListener("visibilitychange", () => (document.hidden ? away() : this.sayHere(true)));
    window.addEventListener("pagehide", away);
  }

  /** Connect once an account is chosen; join the team in the link, or go back to the one this account was in. */
  start(name: string): void {
    const saved = loadTeam();
    const link = cleanTeam(new URLSearchParams(location.search).get("team"));
    const code = link || saved?.code;
    const back = !!code && !!saved && sameTeam(code, saved.code);
    if (code) this.setTeam(code, back ? saved.joined : undefined);
    this.net.connect(name);
    if (code) this.game.ui.toast(t("team.joined", { code }), t(back ? "team.back.sub" : "team.joined.sub"), 3);
  }

  // ---- Where am I, who is with me ------------------------------------------

  areaKey(): string {
    const a = this.game.area;
    if (!a) return "";
    if (a.kind === "floor") return `floor:${this.game.currentFloor}${this.game.currentRoom ? `/${this.game.currentRoom}` : ""}`;
    if (a.kind === "shop") return `shop:${this.game.currentShop}`;
    if (a.kind === "training") return `training:${this.game.currentTraining}`;
    return a.kind;
  }

  arrived(): void {
    this.arriving = true;
    this.sendIn = this.sendAllIn = 0; // tell everyone at once
  }

  /**
   * After everyone in my team who is already here, whatever their clock says: whoever was here first keeps
   * running the floor. Also after a pause (phone locked, hidden tab): the others carried on without me.
   */
  private sinceNow(): number {
    const here = this.areaKey();
    const mates = [...this.remotes.values()].filter((r) => r.state?.area === here && this.net.isMate(r.id));
    return Math.max(Date.now(), ...mates.map((r) => r.state!.since + 1));
  }

  /** Other players to show here: anyone outside the levels; only teammates inside. */
  private visible(r: RemotePlayer): boolean {
    const s = r.state;
    if (!s || performance.now() - r.lastSeen > (r.relayed ? 10_000 : 5000)) return false;
    const here = this.areaKey();
    if (s.area !== here) return false;
    return !here.startsWith("floor") || this.net.isMate(r.id);
  }

  /** Teammates on this floor. */
  floorMates(): RemotePlayer[] {
    const here = this.areaKey();
    if (!here.startsWith("floor") || !this.net.team) return [];
    return [...this.remotes.values()].filter((r) => this.visible(r) && r.state!.area === here);
  }

  /** Does this player run the floor's monsters? Whoever got there first does. */
  isAuthority(): boolean {
    return this.authority() === this.net.id;
  }

  private authority(): string {
    let best = { since: this.since, id: this.net.id };
    for (const r of this.floorMates()) {
      const s = r.state!;
      if (s.since < best.since || (s.since === best.since && r.id < best.id)) best = { since: s.since, id: r.id };
    }
    return best.id;
  }

  /** The furthest room of `floor` where a teammate is now (0: the first, or nobody there). The team stays together. */
  mateRoom(floor: number): number {
    let room = 0;
    if (this.net.team) for (const r of this.remotes.values()) {
      if (!r.state || !this.net.isMate(r.id) || performance.now() - r.lastSeen > (r.relayed ? 10_000 : 2500)) continue; // not someone who just left
      const at = floorIn(r.state.area);
      if (at.floor && floorId(at.floor) === floor) room = Math.max(room, at.room);
    }
    return Math.min(room, ROOMS - 1);
  }

  /** How far each teammate online is, and the level they are in. `here`: only those on this floor. */
  teamLevels(here = false): MateLevel[] {
    if (!this.net.team) return [];
    const area = this.areaKey();
    return [...this.remotes.values()]
      .filter((r) => r.state && this.net.isMate(r.id) && performance.now() - r.lastSeen < 15_000 && (!here || r.state.area === area))
      .map((r) => ({ name: r.state!.name, best: r.state!.bf && floorId(r.state!.bf), at: floorIn(r.state!.area).floor }))
      .map((m) => ({ ...m, at: m.at && floorId(m.at) }));
  }

  /** Monsters' targets: me, and teammates on this floor who are still standing. */
  targets(meAlive: boolean, mePos: Vector3): Target[] {
    const list: Target[] = meAlive ? [{ id: this.net.id || "me", pos: mePos }] : [];
    for (const r of this.floorMates()) if (r.state!.hp > 0) list.push({ id: r.id, pos: r.pos });
    return list;
  }

  teamList(): { name: string; hp: number; me: boolean; level: number; skin: number }[] {
    return this.net.members.map((m) => {
      const me = m.id === this.net.id;
      const s = this.remotes.get(m.id)?.state;
      const hp = me ? (this.game.player ? this.game.player.hp / this.game.maxHp : 1) : s ? s.hp / s.mhp : 1;
      return { name: m.name, hp, me, level: me ? this.game.unlockedFloors() : s?.bf ?? 0, skin: me ? this.game.save.skin : s?.skin ?? 0 };
    });
  }

  // ---- Every frame -----------------------------------------------------------

  update(dt: number): void {
    const g = this.game, p = g.player;
    if (!p) return;
    const now = performance.now();
    if (now - this.lastFrame > 3000) this.arriving = true;
    this.lastFrame = now;
    if (this.arriving) {
      this.arriving = false;
      this.since = this.sinceNow();
      this.wasAuthority = true;
    }
    const rank = (r: RemotePlayer) => this.net.isMate(r.id) ? -2 : g.isFriend(this.net.accountOf(r.id)) ? -1
      : r.pos.distanceTo(p.position) * (this.full.has(r.id) ? 0.8 : 1);
    const list = g.isPlaying() ? [...this.remotes.values()].filter((r) => this.visible(r)) : [];
    if (list.length > MAX_SHOWN) list.sort((a, b) => rank(a) - rank(b));
    this.full = new Set(list.slice(0, MAX_SHOWN).map((r) => r.id));
    this.shown = new Set(list.map((r) => r.id));
    for (const r of this.remotes.values()) r.update(dt, this.shown.has(r.id), this.full.has(r.id), g.stage.camera);

    this.sendAllIn -= dt;
    if ((this.sendIn -= dt) <= 0) {
      this.sendIn = 0.1;
      const s: PlayerState = {
        area: this.areaKey(), x: +p.position.x.toFixed(2), y: +p.position.y.toFixed(2), z: +p.position.z.toFixed(2),
        yaw: +p.yaw.toFixed(2), m: p.motion, atk: p.attackCount, st: p.style, cast: p.castCount, cr: p.ducking, ro: p.rollCount,
        name: g.playerName, skin: g.save.skin, w: p.weaponId, g: p.gear, hp: Math.round(p.hp), mhp: g.maxHp,
        ...g.racing.state(),
        since: this.since, bf: g.unlockedFloors(), tf: teamLevel(g.unlockedFloors(), this.teamLevels()).floor,
      };
      if (g.isPlaying()) this.relay.tick({ t: "state", ...s }, this.net.id, g.racing.busy);
      // Ten times a second to the players in this place, once a second to the rest.
      if (this.sendAllIn <= 0) {
        this.sendAllIn = 1;
        this.net.send({ t: "state", ...s });
      } else this.net.sendTo({ t: "state", ...s }, this.net.peersIn(s.area));
      if (this.net.team) g.ui.setTeamList(this.teamList(), this.net.team);
    }

    if (g.area?.kind !== "floor" || !this.net.team) return;
    const auth = this.isAuthority();
    if (auth && !this.wasAuthority) {
      for (const m of g.monsters) if (m.mirror) m.takeOver(); // the one running the floor left: carry on
      if (!g.isCleared() && g.monsters.length && g.monsters.every((m) => !m.alive)) g.teamCleared(); // they left before saying it was won
      else if (!g.isCleared() && !g.monsters.length && g.area) g.spawnRoom(g.area); // they left before sharing the room's monsters
    } else if (!auth) {
      // Someone got here first: their monsters are the real ones.
      for (const m of g.monsters) if (!m.mirror) m.dispose();
      g.monsters = g.monsters.filter((m) => m.mirror);
    }
    this.wasAuthority = auth;
    if (auth && (this.monIn -= dt) <= 0 && this.floorMates().length) {
      this.monIn = 0.1;
      this.net.send({
        t: "mon", area: this.areaKey(), cl: g.isCleared(),
        list: g.monsters.map((m) => [m.netId, m.kind, m.boss ? 1 : 0, +m.position.x.toFixed(2), +m.position.z.toFixed(2),
          +m.group.rotation.y.toFixed(2), Math.max(0, Math.round(m.hp)), m.alive ? 1 : 0, m.windCode]),
      });
    }
  }

  /** Give a monster spawned here its id, shared with the team. */
  tag(m: Monster): void {
    m.netId = this.nextMonId++;
  }

  // ---- Messages ----------------------------------------------------------------

  private onState(m: NetMsg): void {
    const id = String(m.from);
    const r = this.remote(id);
    r.relayed = this.net.isRelayed(id);
    const s = cleanState(m), was = r.state?.area;
    r.apply(s);
    const pk = this.net.accountOf(id);
    if (pk && this.game.isFriend(pk)) markSeen(pk);
    // A teammate goes up while I'm not in the levels: say so, once.
    if (was && !was.startsWith("floor") && s.area.startsWith("floor") && this.net.isMate(id)) this.game.mateWentUp(s.name, floorIn(s.area).floor);
  }

  private onMonsters(m: NetMsg): void {
    const g = this.game;
    if (m.area !== this.areaKey() || this.arriving || !g.area || m.from !== this.authority()) return; // only from the one running the floor
    const list = cleanMonsters(m.list);
    const seen = new Set<number>();
    for (const { id, kind, boss, x, z, yaw, hp, alive, wind } of list) {
      seen.add(id);
      let mon = g.monsters.find((mm) => mm.mirror && mm.netId === id);
      if (mon && (mon.kind !== kind || mon.boss !== boss)) {
        // Someone else ran the floor for an instant and used the same number for another monster.
        mon.dispose();
        g.monsters = g.monsters.filter((mm) => mm !== mon);
        mon = undefined;
      }
      if (!mon) {
        if (!alive) continue;
        mon = g.spawnMirror(kind, boss, id, x, z);
      }
      mon.applySnapshot(x, z, yaw, hp, alive, wind);
    }
    for (const mon of g.monsters) if (mon.mirror && !seen.has(mon.netId) && mon.alive) mon.applySnapshot(mon.position.x, mon.position.z, 0, 0, false, 0);
    if (m.cl && !g.isCleared()) g.teamCleared();
  }

  /** A teammate hit one of the monsters this player runs. */
  private onHit(m: NetMsg): void {
    const g = this.game;
    if (m.area !== this.areaKey() || !this.isAuthority()) return;
    const mon = g.monsters.find((mm) => mm.netId === Number(m.id) && mm.alive && !mm.mirror);
    if (mon) g.applyHit(mon, num(m.dmg, 0, 5000), new Vector3(num(m.x, -100, 100), 0, num(m.z, -100, 100)), num(m.kb, 0, 20), num(m.slow, 0, 10));
  }

  /** Tell the team; each teammate on the floor gets the coins too. */
  sendKill(mon: Monster): void {
    if (this.floorMates().length) this.net.send({ t: "kill", area: this.areaKey(), id: mon.netId });
  }

  private onKill(m: NetMsg): void {
    if (m.area !== this.areaKey()) return;
    // The coins are worked out here, once per monster seen here, never taken from the message.
    const mon = this.game.monsters.find((mm) => mm.mirror && mm.netId === Number(m.id));
    if (!mon || mon.paid) return;
    mon.paid = true;
    this.game.rewardKill(mon.coins, mon.center(), mon.boss);
  }

  sendHit(mon: Monster, dmg: number, from: Vector3, kb: number, slow: number): void {
    this.net.send({ t: "hit", area: this.areaKey(), id: mon.netId, dmg, x: from.x, z: from.z, kb, slow });
  }

  sendHurt(to: string, dmg: number, from: Vector3, kind: "melee" | "shot"): void {
    this.net.send({ t: "hurt", to, dmg, x: from.x, z: from.z, kind });
  }

  sendShot(from: Vector3, vel: Vector3, color: number): void {
    if (!this.floorMates().length) return;
    this.net.send({ t: "shot", area: this.areaKey(), x: from.x, y: from.y, z: from.z, vx: vel.x, vy: vel.y, vz: vel.z, c: color });
  }

  private onHurt(m: NetMsg): void {
    this.game.hurtByTeamMonster(num(m.dmg, 0, 1000), new Vector3(num(m.x, -100, 100), 0, num(m.z, -100, 100)), m.kind === "shot");
  }

  // ---- Teams -----------------------------------------------------------------------

  link(code = this.net.team): string {
    return `${location.origin}${location.pathname}?team=${encodeURIComponent(code)}`;
  }

  createTeam(): string {
    const code = newTeamCode();
    this.setTeam(code);
    return code;
  }

  /** Join a team ("" = leave). It's remembered for this account until it leaves. */
  setTeam(code: string, joined = Date.now()): void {
    this.net.setTeam(code, joined);
    saveTeam(code ? { code, joined } : null);
    // Not in the address: on a shared device, the next account would end up in this team.
    const url = new URL(location.href);
    url.searchParams.delete("team");
    history.replaceState(null, "", url);
    this.game.ui.setTeamList(this.teamList(), this.net.team);
  }
}

/** Someone online, for the friends list. `cutOff`: their device and this one can't connect directly, which playing together needs. */
export interface OnlinePlayer {
  name: string;
  area: string;
  /** playing with others, in a team that isn't mine */
  otherTeam: boolean;
  /** in my team */
  mate: boolean;
  cutOff: boolean;
  /** the Meebit they wear, 0 if not known */
  skin: number;
}

const SKINS_KEY = "tower-monster-friend-skins";
const SEEN_KEY = "tower-monster-friends-seen";
let seen: Record<string, number> | null = null;
/** When this device last saw a friend online (seconds since 1970), or 0. */
export function lastSeen(pk: string): number {
  if (!seen) {
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Record<string, number>;
    } catch { /* storage off or damaged */ }
    seen ??= {};
  }
  return Number(seen[pk]) || 0;
}
function markSeen(pk: string): void {
  const now = Math.floor(Date.now() / 1000);
  if (now - lastSeen(pk) < 30) return;
  seen![pk] = now;
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
  } catch { /* storage off or full */ }
}

let skins: Record<string, number> | null = null;
/** The Meebit someone was last seen wearing from this device, or 0. */
export function knownSkin(pk: string): number {
  if (!skins) {
    try {
      skins = JSON.parse(localStorage.getItem(SKINS_KEY) ?? "{}") as Record<string, number>;
    } catch { /* storage off */ }
    skins ??= {};
  }
  const n = Number(skins[pk]);
  return Number.isInteger(n) && n >= 1 && n <= 20000 ? n : 0;
}
function rememberSkin(pk: string, skin: number): void {
  if (knownSkin(pk) === skin) return;
  delete skins![pk]; // the latest go last
  skins![pk] = skin;
  skins = Object.fromEntries(Object.entries(skins!).slice(-60));
  try {
    localStorage.setItem(SKINS_KEY, JSON.stringify(skins));
  } catch { /* storage off or full */ }
}

/** Players this device exchanges moves with (directly or through the relays), by account id. */
function onlineById(mp: Multiplayer): Map<string, RemotePlayer> {
  const map = new Map<string, RemotePlayer>();
  for (const r of mp.remotes.values()) {
    const pk = mp.net.accountOf(r.id);
    if (pk && r.state && performance.now() - r.lastSeen < (r.relayed ? 45_000 : 6000)) map.set(pk, r);
  }
  return map;
}
