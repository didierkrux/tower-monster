import { Vector3 } from "three";
import type { Game } from "./game";
import { t } from "./i18n";
import { Monster, Target } from "./monsters";
import { Net, NetMsg, newTeamCode } from "./net";
import { PlayerState, RemotePlayer } from "./remote";

/**
 * Playing together. Everyone on the server sees everyone else in the village, the hall and the
 * shops. In the tower's levels you only see your team, and you all fight the same monsters:
 * the teammate who reached the floor first runs them and sends snapshots; the others mirror
 * them and send their hits back. Coins for a kill go to every teammate on the floor.
 */
export class Multiplayer {
  readonly net = new Net();
  readonly remotes = new Map<string, RemotePlayer>();
  /** when this player arrived in the current place */
  since = Date.now();
  private sendIn = 0;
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
    n.on("team-info", () => this.game.ui.setTeamList(this.teamList()));
    n.on("mon", (m) => this.onMonsters(m));
    n.on("hit", (m) => this.onHit(m));
    n.on("kill", (m) => this.onKill(m));
    n.on("hurt", (m) => this.onHurt(m));
    n.on("invite", (m) => void this.game.invited(String(m.name ?? "?"), String(m.code ?? ""), String(m.from)));
    n.on("chat", (m) => {
      // From a teammate, or from a friend (wherever they are).
      const pk = this.remotes.get(String(m.from))?.state?.pk;
      const mate = n.inMyTeam(m.team), friend = !!pk && this.game.isFriend(pk);
      if (!mate && !friend) return;
      const who = n.members.find((x) => x.id === m.from)?.name ?? String(m.name ?? "?");
      this.game.chatReceived(who.slice(0, 20), String(m.text ?? "").slice(0, 140), !mate);
    });
    n.on("shot", (m) => {
      if (m.area !== this.areaKey() || !n.inMyTeam(m.team)) return;
      const v = (k: string) => Number(m[k]);
      this.game.spawnShot(new Vector3(v("x"), v("y"), v("z")), new Vector3(v("vx"), v("vy"), v("vz")), v("c"));
    });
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

  /** Connect once an account is chosen; join the team in the link, if any. */
  start(name: string): void {
    const code = new URLSearchParams(location.search).get("team");
    if (code) this.net.setTeam(code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8));
    this.net.connect(name);
    if (this.net.team) this.game.ui.toast(t("team.joined", { code: this.net.team }), t("team.joined.sub"), 3);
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
    this.since = Date.now();
    this.wasAuthority = true;
  }

  /** Other players to show here: anyone outside the levels; only teammates inside. */
  private visible(r: RemotePlayer): boolean {
    const s = r.state;
    if (!s || performance.now() - r.lastSeen > 5000) return false;
    const here = this.areaKey();
    if (s.area !== here) return false;
    return !here.startsWith("floor") || this.net.inMyTeam(r.team);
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
      const hp = me ? this.game.player.hp / this.game.maxHp : s ? s.hp / s.mhp : 1;
      return { name: m.name, hp, me };
    });
  }

  // ---- Every frame -----------------------------------------------------------

  update(dt: number): void {
    const g = this.game, p = g.player;
    if (!p) return;
    for (const r of this.remotes.values()) r.update(dt, g.isPlaying() && this.visible(r), g.stage.camera);

    if ((this.sendIn -= dt) <= 0 && this.net.connected) {
      this.sendIn = 0.1;
      const s: PlayerState = {
        area: this.areaKey(), x: +p.position.x.toFixed(2), y: +p.position.y.toFixed(2), z: +p.position.z.toFixed(2),
        yaw: +p.yaw.toFixed(2), m: p.motion, atk: p.attackCount, st: p.style, cast: p.castCount, cr: p.crouching,
        name: g.playerName, skin: g.save.skin, w: p.weaponId, g: p.gear, hp: Math.round(p.hp), mhp: g.maxHp,
        since: this.since, tf: g.teamTarget, pk: g.myId,
      };
      this.net.send({ t: "state", ...s });
      if (this.net.team) g.ui.setTeamList(this.teamList());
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
    r.apply(m as unknown as PlayerState, String(m.team ?? ""));
  }

  private onMonsters(m: NetMsg): void {
    const g = this.game;
    if (m.area !== this.areaKey() || !this.net.inMyTeam(m.team) || this.isAuthority() || !g.area) return;
    const list = m.list as [number, Monster["kind"], number, number, number, number, number, number, number][];
    const seen = new Set<number>();
    for (const [id, kind, boss, x, z, yaw, hp, alive, wind] of list) {
      seen.add(id);
      let mon = g.monsters.find((mm) => mm.mirror && mm.netId === id);
      if (!mon) {
        if (!alive) continue;
        mon = g.spawnMirror(kind, !!boss, id, x, z);
      }
      mon.applySnapshot(x, z, yaw, hp, !!alive, !!wind);
    }
    for (const mon of g.monsters) if (mon.mirror && !seen.has(mon.netId) && mon.alive) mon.applySnapshot(mon.position.x, mon.position.z, 0, 0, false, false);
    if (m.cl && !g.isCleared()) g.teamCleared();
  }

  /** A teammate hit one of the monsters this player runs. */
  private onHit(m: NetMsg): void {
    const g = this.game;
    if (m.area !== this.areaKey() || !this.net.inMyTeam(m.team) || !this.isAuthority()) return;
    const mon = g.monsters.find((mm) => mm.netId === Number(m.id) && mm.alive && !mm.mirror);
    if (mon) g.applyHit(mon, Number(m.dmg), new Vector3(Number(m.x), 0, Number(m.z)), Number(m.kb), Number(m.slow));
  }

  /** Tell the team; each teammate on the floor gets the coins too. */
  sendKill(mon: Monster): void {
    if (this.floorMates().length) this.net.send({ t: "kill", area: this.areaKey(), id: mon.netId, coins: mon.coins });
  }

  private onKill(m: NetMsg): void {
    if (m.area !== this.areaKey() || !this.net.inMyTeam(m.team)) return;
    const mon = this.game.monsters.find((mm) => mm.netId === Number(m.id));
    this.game.rewardKill(Number(m.coins), mon?.center() ?? this.game.player.position.clone().setY(1.5), !!mon?.boss);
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
    if (m.to !== this.net.id) return;
    this.game.hurtByTeamMonster(Number(m.dmg), new Vector3(Number(m.x), 0, Number(m.z)), m.kind === "shot");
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

  setTeam(code: string): void {
    this.net.setTeam(code);
    const url = new URL(location.href);
    if (code) url.searchParams.set("team", code);
    else url.searchParams.delete("team");
    history.replaceState(null, "", url);
    this.game.ui.setTeamList(this.teamList());
  }
}

/** Online players by account id (to show which friends are on, and where). */
export function onlineById(mp: Multiplayer): Map<string, RemotePlayer> {
  const map = new Map<string, RemotePlayer>();
  for (const r of mp.remotes.values()) {
    if (r.state?.pk && performance.now() - r.lastSeen < 6000) map.set(r.state.pk, r);
  }
  return map;
}
