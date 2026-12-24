import { collapse, limp, Soul } from "./dying";
import { Camera, MathUtils, Object3D, Vector3 } from "three";
import { Meebit, MotionName } from "../meebits";
import { WEAPONS } from "./catalog";
import { placeOnScreen } from "./effects";
import { attachGear } from "./gear";
import { look } from "./look";
import { LEFT_ARM, RIGHT_ARM, ROLL_TIME, smooth, rollOver, swingArm, tuck, leanOver } from "./player";
import { LAP, RideKind, TRACK_R } from "./race";
import { Ride } from "./rides";
import { STANDIN_HEIGHT, StandIn } from "./standin";
import { buildWeapon } from "./weapons";

/** What each player sends about themselves, about ten times a second. */
export interface PlayerState {
  /** where: village, lobby, shop:<kind> or floor:<n> */
  area: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  m: MotionName | null;
  /** attack / cast counters: when they go up, play the move */
  atk: number;
  st: "swing" | "shoot";
  cast: number;
  /** crouching or rolling: shots fly over */
  cr: boolean;
  /** counts rolls (missing from older versions) */
  ro?: number;
  name: string;
  skin: number;
  w: string;
  g: string[];
  hp: number;
  mhp: number;
  /** when they arrived in `area` (who arrived first runs a floor's monsters) */
  since: number;
  /** the next level they have to beat (0: an older version of the game) */
  bf: number;
  /** on Saturn's ring: who they are in races, metres since the start, what they ride ("" on foot). Missing from older versions */
  rr?: string;
  rp?: number;
  rd?: RideKind | "";
  /** the race's clock (ms) when they were at `rp`, their speed then, and their time once home */
  rt?: number;
  rv?: number;
  rf?: number;
  /** the team's level, for older versions, which follow the first player's */
  tf: number;
}

/** Another player, as seen on this screen. */
export class RemotePlayer {
  state: PlayerState | null = null;
  /** seconds since last shown; the model is let go after a while */
  private hiddenFor = 0;
  lastSeen = performance.now();
  readonly pos = new Vector3();
  private meebit: Meebit | null = null;
  private loading = 0;
  private yaw = 0;
  private motion: MotionName | null = null;
  private weaponKey = "";
  private gearKey = "";
  private rolls = 0;
  private rollT = -1;
  private parts: Object3D[] = [];
  private atk = -1;
  private cast = -1;
  private atkT = -1;
  private castT = -1;
  private undress: (() => void) | null = null;
  private ride: Ride | null = null;
  private lean = 0;
  /** in a race: metres along the track, and across it, as drawn */
  track: { s: number; x: number } | null = null;
  /** the clock of the race we are both in, in ms: shows them where they are now, not where they were when they said it */
  raceClock: number | null = null;
  private standIn: StandIn | null = null;
  /** heard through the relays, less often: glide more slowly */
  relayed = false;
  /** seconds since they died, -1 while alive */
  private deadT = -1;
  private soul: Soul | null = null;
  private readonly tag = document.createElement("div");

  constructor(public id: string, private readonly parent: Object3D, layer: HTMLElement) {
    this.tag.className = "nametag";
    layer.appendChild(this.tag);
  }

  apply(s: PlayerState): void {
    const first = !this.state;
    this.lastSeen = performance.now();
    if (first || this.state!.area !== s.area) this.pos.set(s.x, s.y, s.z); // appeared: no sliding in
    if (!first) {
      if (s.atk > this.atk && this.atk >= 0) this.atkT = 0;
      if (s.cast > this.cast && this.cast >= 0) this.castT = 0;
    }
    if (!first && (s.ro ?? 0) > this.rolls) this.rollT = 0;
    this.rolls = s.ro ?? 0;
    this.atk = s.atk;
    this.cast = s.cast;
    this.state = s;
  }

  private async loadSkin(token: number): Promise<void> {
    if (this.loading === token) return;
    this.loading = token;
    try {
      const m = await Meebit.load(token);
      if (this.loading !== token || !this.state) return m.dispose();
      this.meebit?.dispose();
      this.meebit = m;
      this.motion = null;
      this.weaponKey = this.gearKey = "";
      this.parts = [];
      this.undress = null;
      this.ride = null; // went with the old Meebit
      m.animator.overlay = (f) => {
        if (this.ride) return this.ride.pose(f);
        if (this.deadT >= 0) return limp(f, this.deadT);
        if (this.rollT >= 0) tuck(f, this.rollT);
        if (this.atkT >= 0) {
          const p = this.atkT / 0.45;
          if (this.state?.st === "shoot") {
            const w = p < 0.25 ? smooth(p / 0.25) : 1 - smooth(Math.max(0, (p - 0.6) / 0.4));
            swingArm(f, RIGHT_ARM, -1.45, w);
            swingArm(f, LEFT_ARM, -1.6, w);
          } else {
            const angle = p < 0.4 ? MathUtils.lerp(-0.3, -2.7, smooth(p / 0.4)) : p < 0.6 ? MathUtils.lerp(-2.7, -0.35, smooth((p - 0.4) / 0.2)) : -0.35;
            const w = p < 0.12 ? p / 0.12 : p < 0.6 ? 1 : 1 - smooth((p - 0.6) / 0.4);
            swingArm(f, RIGHT_ARM, angle, w);
          }
        }
        if (this.castT >= 0) {
          const p = this.castT / 0.45;
          const w = p < 0.3 ? smooth(p / 0.3) : 1 - smooth(Math.max(0, (p - 0.55) / 0.45));
          swingArm(f, RIGHT_ARM, -1.45, w);
          swingArm(f, LEFT_ARM, -1.45, w);
        }
      };
      this.parent.add(m.object);
    } catch {
      // No model: the stand-in stays; try again a little later.
      setTimeout(() => this.loading === token && (this.loading = 0), 15_000);
    }
  }

  /** `full`: with their Meebit; otherwise a simple figure (this device draws enough Meebits already). */
  update(dt: number, visible: boolean, full: boolean, camera: Camera): void {
    const s = this.state;
    let m = this.meebit;
    this.tag.style.display = visible && s ? "" : "none";
    // Only the players on screen are downloaded and kept in memory: a phone can't hold a crowd.
    if (visible && full && s) {
      this.hiddenFor = 0;
      if (m?.token !== s.skin) void this.loadSkin(s.skin);
    } else if ((this.hiddenFor += dt) > 8 && (m || this.loading)) {
      this.loading = 0;
      m?.dispose();
      this.meebit = m = null;
    }
    if (m) m.object.visible = visible;
    if (this.standIn) this.standIn.object.visible = visible && !m;
    if (!visible || !s) return this.revive();
    // Glide to the latest position and heading.
    const pull = !this.relayed ? 12 : s.area.startsWith("floor") ? 7 : 3;
    const k = Math.min(1, dt * pull), goal = new Vector3(s.x, s.y, s.z), speed = this.pos.distanceTo(goal) * pull;
    if (s.rd) this.follow(dt, s);
    else {
      this.track = null;
      this.pos.lerp(goal, k);
    }
    this.yaw += (MathUtils.euclideanModulo(s.yaw - this.yaw + Math.PI, Math.PI * 2) - Math.PI) * k;
    this.tag.textContent = s.name;
    placeOnScreen(this.tag, this.pos.clone().setY(this.pos.y + (m?.height ?? STANDIN_HEIGHT) + 0.35), camera);
    if (!m) {
      if (!this.standIn) this.parent.add((this.standIn = new StandIn(this.id)).object);
      this.standIn.object.position.copy(this.pos);
      this.standIn.object.rotation.y = this.yaw;
      this.standIn.update(dt, speed);
      return;
    }
    m.object.position.copy(this.pos);
    m.object.rotation.set(0, this.yaw, 0);
    if ((s.rd || "") !== (this.ride?.kind ?? "")) {
      this.ride?.dispose();
      this.ride = s.rd ? new Ride(m, s.rd) : null;
      this.weaponKey = "";
    }
    if (this.ride) {
      m.object.position.y += this.ride.lift;
      m.object.rotation.y += this.ride.turn;
      leanOver(m.object, this.yaw, this.lean);
      this.ride.update(dt, this.speed, this.lean, this.pos.y);
    }
    if (this.rollT >= 0 && (this.rollT += dt) >= ROLL_TIME) this.rollT = -1;
    if (this.rollT >= 0) rollOver(m.object, this.yaw, this.rollT, m.height);
    if (s.hp <= 0) {
      this.deadT = this.deadT < 0 ? 0 : this.deadT + dt;
      collapse(m.object, this.yaw, this.deadT, m.height);
      (this.soul ??= new Soul(this.parent)).update(this.deadT, this.pos, camera.position);
    } else if (this.deadT >= 0) this.revive();
    if (s.m && s.m !== this.motion) {
      this.motion = s.m;
      void m.play(s.m, { fade: 0.2 });
    }
    // Their things take the look of the place, like yours.
    const place = `@${look()}`, wk = s.rd ? "riding" : s.w + place;
    if (wk !== this.weaponKey) {
      this.weaponKey = wk;
      this.parts.find((p) => p.userData.weapon)?.removeFromParent();
      const def = WEAPONS.find((w) => w.id === s.w);
      if (def && !s.rd) { // hands free on wheels
        const mesh = buildWeapon(def);
        mesh.userData.weapon = true;
        m.rig.attach(mesh, "hand_r", new Vector3(-0.08, -0.02, 0.02));
        this.parts.push(mesh);
      }
    }
    const gk = s.g.join(",") + place;
    if (gk !== this.gearKey) {
      this.gearKey = gk;
      this.undress?.();
      this.undress = attachGear(m.rig, s.g).off;
    }
    if (this.atkT >= 0 && (this.atkT += dt) > 0.45) this.atkT = -1;
    if (this.castT >= 0 && (this.castT += dt) > 0.45) this.castT = -1;
    m.update(dt);
  }

  /** A shove, seen from here. */
  shove(way: number): void {
    this.ride?.shove(way);
  }

  private speed = 0;
  /** In a race: they keep rolling between two messages, round the bend, instead of cutting across it. */
  private follow(dt: number, s: PlayerState): void {
    const target = { s: s.rp ?? 0, x: Math.hypot(s.x, s.z) - TRACK_R }, at = (this.track ??= { ...target });
    const age = Math.min(1.2, (performance.now() - this.lastSeen) / 1000);
    if (target.s !== this.heard.s) {
      const gap = (performance.now() - this.heard.at) / 1000;
      if (gap < 3) this.speed += (Math.max(0, Math.min(24, (target.s - this.heard.s) / Math.max(0.05, gap))) - this.speed) * 0.4;
      this.heard = { s: target.s, at: performance.now() };
    } else if (age > 0.4 && !this.relayed) this.speed *= 1 - Math.min(1, dt * 4);
    let ahead = target.s + this.speed * age;
    if (this.raceClock !== null && s.rt !== undefined) {
      this.speed = s.rv ?? 0;
      ahead = target.s + this.speed * MathUtils.clamp((this.raceClock - s.rt) / 1000, 0, 3);
    }
    if (Math.abs(ahead - at.s) > LAP / 4) at.s = ahead;
    at.s += this.speed * dt + (ahead - at.s) * Math.min(1, dt * 5);
    const was = at.x;
    at.x += (target.x - at.x) * Math.min(1, dt * 8);
    this.lean += (Math.max(-1, Math.min(1, (at.x - was) / Math.max(dt, 0.001) / 6)) - this.lean) * Math.min(1, dt * 8);
    const a = at.s / TRACK_R;
    this.pos.set(Math.sin(a) * (TRACK_R + at.x), MathUtils.lerp(this.pos.y, s.y, Math.min(1, dt * 14)), Math.cos(a) * (TRACK_R + at.x));
  }
  private heard = { s: -1, at: 0 };

  private revive(): void {
    this.deadT = -1;
    this.soul?.dispose();
    this.soul = null;
  }

  dispose(): void {
    this.revive();
    this.meebit?.dispose();
    this.meebit = null;
    this.standIn?.object.removeFromParent();
    this.tag.remove();
  }
}
