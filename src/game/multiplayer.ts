import { Vector3 } from "three";
import type { Game } from "./game";
import { t } from "./i18n";
import { Monster, Target } from "./monsters";
import { newTeamCode } from "./identity";
import { loadTeam, saveTeam } from "./save";
import { Net, NetMsg } from "./net";
import { cleanMonsters, cleanState, num, text } from "./proto";
import { type PlayerState, RemotePlayer } from "./remote";

/**
 * Playing together. Everyone on the server sees everyone else in the village, the hall and the
 * shops. In the tower's levels you only see your team, and you all fight the same monsters:
 * the teammate who reached the floor first runs them and sends snapshots; the others mirror
 * them and send their hits back. Coins for a kill go to every teammate on the floor.
 */
/** The most other players drawn at once: teammates and friends first, then the nearest. */
const MAX_SHOWN = matchMedia("(pointer: coarse)").matches ? 6 : 20;

export class Multiplayer {
  readonly net = new Net();
  readonly remotes = new Map<string, RemotePlayer>();
  /** when this player arrived in the current place */
  since = Date.now();
  /** just got here, or back from a pause: `since` is worked out on the next frame */
  private arriving = true;
  private lastFrame = 0;
  private shown = new Set<string>();
  private sendIn = 0;
  private sendAllIn = 0;
  private monIn = 0;
  private nextMonId = 1;
  private wasAuthority = true;

  constructor(private readonly game: Game) {
    const n = this.net;
    n.on("state", (m) => this.onState(m));
    n.on("bye", (m) => {
      this.remotes.get(String(m.from))?.dispose();
      this.remotes.delete(String(m.from));
    });
    n.on("team-info", () => this.game.ui.setTeamList(this.teamList(), this.net.team));
    n.on("mon", (m) => this.onMonsters(m));
    n.on("hit", (m) => this.onHit(m));
    n.on("kill", (m) => this.onKill(m));
    n.on("hurt", (m) => this.onHurt(m));
    // Invitations, and asking to join: friends only.
    n.on("invite", (m) => this.fromFriend(m, (name, from) => this.game.invited("invite", name, text(m.code, 12).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8), from)));
    n.on("ask", (m) => this.fromFriend(m, (name, from) => this.game.invited("ask", name, "", from)));
    n.on("chat", (m) => {
      // From a teammate, or from a friend (wherever they are). Nobody else can write to you.
      const from = String(m.from), mate = n.isMate(from);
      if (!mate && !this.game.isFriend(n.accountOf(from))) return;
      this.game.chatReceived(this.nameOf(m), text(m.text, 140), !mate);
    });
    n.on("shot", (m) => {
      if (m.area !== this.areaKey()) return;
      const v = (k: string) => num(m[k], -100, 100);
      this.game.spawnShot(new Vector3(v("x"), v("y"), v("z")), new Vector3(v("vx"), v("vy"), v("vz")), num(m.c, 0, 0xffffff));
    });
  }

  private nameOf(m: NetMsg): string {
    return this.remotes.get(String(m.from))?.state?.name ?? (text(m.name, 16) || "?");
  }

  private fromFriend(m: NetMsg, then: (name: string, from: string) => void): void {
    const from = String(m.from);
    if (this.game.isFriend(this.net.accountOf(from))) then(this.nameOf(m), from);
  }

  /** A line of chat to my teammates and my friends who are online. */
  sendChat(text: string, name: string): void {
    this.net.sendTo({ t: "chat", text, name }, this.chatPeers());
  }

  /** Who a chat line goes to: teammates, and friends online. */
  chatPeers(): string[] {
    const ids = new Set(this.net.members.map((m) => m.id).filter((id) => id !== this.net.id));
    for (const [pk, r] of onlineById(this)) if (this.game.isFriend(pk)) ids.add(r.id);
    return [...ids];
  }

  /** Connect once an account is chosen; join the team in the link, or go back to the one this account was in. */
  start(name: string): void {
    const saved = loadTeam();
    const link = (new URLSearchParams(location.search).get("team") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    const code = link.length >= 4 ? link : saved?.code;
    if (code) this.setTeam(code, code === saved?.code ? saved.joined : undefined);
    this.net.connect(name);
    if (code) this.game.ui.toast(t("team.joined", { code }), t(code === saved?.code ? "team.back.sub" : "team.joined.sub"), 3);
  }

  // ---- Where am I, who is with me ------------------------------------------

  areaKey(): string {
    const a = this.game.area;
    if (!a) return "";
    if (a.kind === "floor") return `floor:${this.game.currentFloor}`;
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
    if (!s || performance.now() - r.lastSeen > 5000) return false;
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
    let best = { since: this.since, id: this.net.id };
    for (const r of this.floorMates()) {
      const s = r.state!;
      if (s.since < best.since || (s.since === best.since && r.id < best.id)) best = { since: s.since, id: r.id };
    }
    return best.id === this.net.id;
  }

  /** The level the team plays: the leader's. */
  teamFloor(own: number): number {
    const n = this.net;
    if (!n.team || !n.leaderId || n.leaderId === n.id) return own;
    return this.remotes.get(n.leaderId)?.state?.tf ?? own;
  }

  /** Monsters' targets: me, and teammates on this floor who are still standing. */
  targets(meAlive: boolean, mePos: Vector3): Target[] {
    const list: Target[] = meAlive ? [{ id: this.net.id || "me", pos: mePos }] : [];
    for (const r of this.floorMates()) if (r.state!.hp > 0) list.push({ id: r.id, pos: r.pos });
    return list;
  }

  teamList(): { name: string; hp: number; me: boolean }[] {
    return this.net.members.map((m) => {
      const me = m.id === this.net.id;
      const s = this.remotes.get(m.id)?.state;
      const hp = me ? (this.game.player ? this.game.player.hp / this.game.maxHp : 1) : s ? s.hp / s.mhp : 1;
      return { name: m.name, hp, me };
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
      : r.pos.distanceTo(p.position) * (this.shown.has(r.id) ? 0.8 : 1);
    const list = g.isPlaying() ? [...this.remotes.values()].filter((r) => this.visible(r)) : [];
    if (list.length > MAX_SHOWN) list.sort((a, b) => rank(a) - rank(b));
    this.shown = new Set(list.slice(0, MAX_SHOWN).map((r) => r.id));
    for (const r of this.remotes.values()) r.update(dt, this.shown.has(r.id), g.stage.camera);

    this.sendAllIn -= dt;
    if ((this.sendIn -= dt) <= 0 && this.net.connected) {
      this.sendIn = 0.1;
      const s: PlayerState = {
        area: this.areaKey(), x: +p.position.x.toFixed(2), y: +p.position.y.toFixed(2), z: +p.position.z.toFixed(2),
        yaw: +p.yaw.toFixed(2), m: p.motion, atk: p.attackCount, st: p.style, cast: p.castCount, cr: p.ducking, ro: p.rollCount,
        name: g.playerName, skin: g.save.skin, w: p.weaponId, g: p.gear, hp: Math.round(p.hp), mhp: g.maxHp,
        since: this.since, tf: g.teamTarget,
      };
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
          +m.group.rotation.y.toFixed(2), Math.max(0, Math.round(m.hp)), m.alive ? 1 : 0, m.winding ? 1 : 0]),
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
    let r = this.remotes.get(id);
    if (!r) {
      r = new RemotePlayer(id, this.game.stage.scene, this.game.ui.layer);
      this.remotes.set(id, r);
    }
    r.apply(cleanState(m));
  }

  private onMonsters(m: NetMsg): void {
    const g = this.game;
    if (m.area !== this.areaKey() || this.arriving || this.isAuthority() || !g.area) return;
    const list = cleanMonsters(m.list);
    const seen = new Set<number>();
    for (const { id, kind, boss, x, z, yaw, hp, alive, wind } of list) {
      seen.add(id);
      let mon = g.monsters.find((mm) => mm.mirror && mm.netId === id);
      if (!mon) {
        if (!alive) continue;
        mon = g.spawnMirror(kind, boss, id, x, z);
      }
      mon.applySnapshot(x, z, yaw, hp, alive, wind);
    }
    for (const mon of g.monsters) if (mon.mirror && !seen.has(mon.netId) && mon.alive) mon.applySnapshot(mon.position.x, mon.position.z, 0, 0, false, false);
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
    return `${location.origin}${location.pathname}?team=${code}`;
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

/** Online players by account id (to show which friends are on, and where). */
export function onlineById(mp: Multiplayer): Map<string, RemotePlayer> {
  const map = new Map<string, RemotePlayer>();
  for (const r of mp.remotes.values()) {
    const pk = mp.net.accountOf(r.id);
    if (pk && r.state && performance.now() - r.lastSeen < 6000) map.set(pk, r);
  }
  return map;
}
