// Between Saturn and the Sun: a round metal platform with rings turning round it, like Saturn's. Its film: it
// comes down, the Meebit steps on, up they go; on the Sun, shards of fire whirl round the Meebit and leave
// a pair of boots on its feet. It has the same use as RocketFilm.

import { BoxGeometry, Color, Group, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Object3D, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Effects } from "./effects";
import { mergeStatic } from "./merge";
import type { Player } from "./player";
import type { Film } from "./saucer";
import { box } from "./voxel";

const STEEL = 0xaab4c4, DARK = 0x3a4252, LIGHT = 0xdfe6f0, AMBER = 0xffb52e;
/** The top of the platform, and how wide it is. */
export const DECK = 0.42, DECK_R = 2.3;

export class Platform {
  readonly group = new Group();
  private readonly rings: Group[] = [];
  private time = 0;
  /** not there: only its landing place is, until it comes for someone */
  away = false;

  constructor(parent: Object3D, readonly x = 0, readonly z = 0, readonly yaw = 0) {
    const g = this.group, deck = new Group();
    // Round, in blocks: a square and two crossed bars.
    const disc = (r: number, high: number, at: number, color: number, opts = {}) => {
      box(deck, r * 2, high, r * 0.84, color, 0, at, 0, opts);
      box(deck, r * 0.84, high - 0.012, r * 2, color, 0, at, 0, opts);
      box(deck, r * 1.5, high - 0.024, r * 1.5, color, 0, at, 0, opts);
    };
    disc(1.5, 0.12, 0.06, AMBER, { emissive: 0xff8a1a, glow: 1.6, shadow: false });
    disc(DECK_R, 0.2, 0.2, DARK);
    disc(DECK_R - 0.14, 0.1, DECK - 0.06, STEEL);
    disc(1.2, 0.05, DECK - 0.01, LIGHT);
    disc(0.6, 0.05, DECK + 0.004, AMBER, { emissive: 0xff8a1a, glow: 0.8 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.13, c = i % 2 ? AMBER : 0xffffff;
      box(deck, 0.16, 0.14, 0.16, c, Math.cos(a) * 1.72, DECK + 0.03, Math.sin(a) * 1.72, { emissive: c, glow: 1.3, shadow: false }).rotation.y = -a;
    }
    mergeStatic(deck);
    g.add(deck);
    for (const [r, n, tilt, colors] of [[3.05, 26, 0.24, [LIGHT, STEEL, AMBER]], [3.75, 34, -0.17, [0xffe9b8, 0xe8b8d8, 0xc8a0e8]]] as const) {
      const lean = new Group(), ring = new Group();
      lean.rotation.set(tilt, 0, tilt * 0.8);
      lean.position.y = 1.2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, c = colors[i % 3], s = 0.22 + ((i * 7) % 5) * 0.045;
        box(ring, s, s * 0.45, s * 1.7, c, Math.cos(a) * r, 0, Math.sin(a) * r, { emissive: c, glow: 0.25 }).rotation.y = -a;
      }
      mergeStatic(ring);
      lean.add(ring);
      g.add(lean);
      this.rings.push(ring);
    }
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    parent.add(g);
  }

  update(dt: number, speed = 1): void {
    this.group.visible = !this.away;
    this.time += dt * speed;
    this.rings.forEach((r, i) => (r.rotation.y = this.time * (i ? -0.8 : 1.1)));
  }
}

const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3(), _up = new Vector3(0, 1, 0);

/** A whirlwind of fire: blocks going round and up, wider and wider. */
export class Whirl {
  readonly mesh: InstancedMesh;
  private time = Math.random() * 5;
  /** how far out of the ground, 0 to 1 */
  rise = 1;

  constructor(parent: Object3D, private readonly high = 5, private readonly wide = 1.1, private readonly count = 70) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ emissive: 0xff5a08, emissiveIntensity: 0.25, roughness: 1, toneMapped: false }), count);
    const c = new Color(), colors = [0xffe45a, 0xff9a1a, 0xff5a10, 0xffc02a, 0xe83a10];
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, c.set(colors[i % colors.length]));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.update(0);
  }

  update(dt: number): void {
    const t = (this.time += dt);
    this.mesh.visible = this.rise > 0.01;
    if (!this.mesh.visible) return;
    for (let i = 0; i < this.count; i++) {
      const k = (i / this.count + t * 0.22) % 1, a = k * 15 + (i % 3) * 2.094 - t * 7, r = (0.15 + k * k * 0.85 + 0.12 * k) * this.wide;
      const s = (0.1 + 0.16 * k) * (k > 0.86 ? (1 - k) / 0.14 : 1) * (0.5 + 0.5 * this.rise) * Math.sqrt(this.wide);
      _p.set(Math.cos(a) * r + Math.sin(t * 2 + k * 4) * 0.2 * k, k * this.high * this.rise, Math.sin(a) * r);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(_up, -a), _s.set(s, s, s * 1.8)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.dispose();
  }
}

/** Shards of fire and light whirling close round a Meebit, from its feet to over its head. */
class Shards {
  readonly mesh: InstancedMesh;
  private time = 0;
  /** how high they are, 0 to 1; how far out (1: just round the body); how big */
  rise = 0;
  out = 1;
  size = 1;

  constructor(parent: Object3D, private readonly count = 150) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ emissive: 0xff7a10, emissiveIntensity: 0.35, roughness: 1, toneMapped: false }), count);
    const c = new Color(), colors = [0xfff2a0, 0xffc02a, 0xff8a1a, 0xffe45a, 0xff4a10, 0xffffff];
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, c.set(colors[i % colors.length]));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
    this.update(0);
  }

  update(dt: number): void {
    const t = (this.time += dt);
    this.mesh.visible = this.size > 0.01;
    for (let i = 0; i < this.count; i++) {
      // Three ribbons winding up, each shard at its own distance.
      const k = (i / this.count + t * 0.35) % 1, a = k * 9 + (i % 3) * 2.094 - t * 8, r = (0.62 + ((i * 37) % 10) * 0.045 + Math.sin(k * 7 + t * 3) * 0.08) * this.out;
      const s = (0.045 + ((i * 13) % 7) * 0.012) * Math.min(1, k * 8, (1 - k) * 6) * this.size;
      _p.set(Math.cos(a) * r, 0.05 + k * 2.1 * this.rise, Math.sin(a) * r);
      _q.setFromAxisAngle(_up, -a);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(s * 0.7, s * 1.5, s * 3.4)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
    this.mesh.dispose();
  }
}

/** What the boots given on the Sun are called among the things worn (see gear.ts). */
export const SUN_BOOTS = "sun-boots";

/** One of the boots that can walk on the Sun, its sole on the ground. */
export function buildSunBoot(): Group {
  const g = new Group();
  box(g, 0.19, 0.24, 0.2, 0xff8a1a, 0, 0.16, -0.05);
  box(g, 0.196, 0.11, 0.34, 0xe8481a, 0, 0.1, 0.02);
  box(g, 0.23, 0.05, 0.24, 0xfff4d0, 0, 0.27, -0.05, { emissive: 0xffd86a, glow: 0.6 });
  box(g, 0.23, 0.05, 0.4, 0xffe45a, 0, 0.025, 0.02, { emissive: 0xffc020, glow: 1.5 });
  for (const s of [-1, 1]) for (const [y, z, h] of [[0.2, -0.17, 0.16], [0.17, -0.22, 0.1]]) { // little wings of fire
    box(g, 0.03, h, 0.06, 0xfff2a0, s * 0.11, y, z, { emissive: 0xffb020, glow: 1.4, shadow: false });
  }
  return g;
}

/** Both boots, on a Meebit's feet. */
export function putOnSunBoots(rig: MeebitRig): Group[] {
  return ["foot_l", "foot_r"].map((bone) => {
    const boot = buildSunBoot(), at = new Vector3().setFromMatrixPosition(rig.restOf(bone));
    rig.attach(boot, bone, new Vector3(0, -at.y - 0.012, 0.05 - at.z));
    return boot;
  });
}

const HIGH = 46;
const v = new Vector3();

/**
 * `leave`: it comes down, the Meebit steps on, and up. `arrive`: it lands; with `boots` (on the Sun), the
 * whirl of fire and the boots; anywhere else, it goes away again.
 */
export class PlatformFilm implements Film {
  readonly done: Promise<void>;
  readonly at: { x: number; z: number };
  private finish!: () => void;
  private phase: string;
  private t = 0;
  private shot = "";
  private given = false;
  private readonly look = new Vector3();
  private readonly shards: Shards | null = null;

  constructor(private readonly leg: "leave" | "arrive", private readonly p: Player, private readonly ship: Platform, private readonly fx: Effects,
    private readonly on: { boots?: () => void; sound(name: "saucer" | "beam" | "land" | "boom" | "levelup"): void }) {
    this.done = new Promise((r) => (this.finish = r));
    this.at = ship;
    ship.away = false;
    if (leg === "arrive" && on.boots) {
      this.shards = new Shards(ship.group.parent!);
      this.shards.size = 0;
    }
    this.phase = leg === "leave" ? "come" : "down";
    ship.group.position.y = HIGH;
    p.place(leg === "leave" ? this.spot(0, 0, 6) : this.spot(0, HIGH + DECK, 0), ship.yaw + (leg === "leave" ? Math.PI : 0));
    this.play("idle1");
    on.sound("saucer");
  }

  /** A point from the middle of its landing place: to the side, height, in front. */
  private spot(side: number, y: number, front: number): Vector3 {
    const { x, z, yaw } = this.ship, c = Math.cos(yaw), s = Math.sin(yaw);
    return new Vector3(x + side * c + front * s, y, z - side * s + front * c);
  }
  private play(m: MotionName): void {
    this.p.puppet = m;
  }
  private go(phase: string): void {
    this.phase = phase;
    this.t = 0;
  }
  private give(): void {
    if (this.given) return;
    this.given = true;
    this.on.boots?.();
  }
  /** Walk towards a point, up or down the edge of the platform. True once there. */
  private walk(to: Vector3, dt: number): boolean {
    const p = this.p;
    this.play("walk1");
    v.copy(to).sub(p.position).setY(0);
    const far = v.length(), step = Math.max(1.5, p.meebit.animator.current?.speed ?? 0) * dt;
    if (far > 0.01) p.yaw = Math.atan2(v.x, v.z);
    if (far > step) p.position.addScaledVector(v, step / far);
    else p.position.set(to.x, p.position.y, to.z);
    const r = Math.hypot(p.position.x - this.ship.x, p.position.z - this.ship.z);
    p.position.y = DECK * (1 - MathUtils.smoothstep(r, DECK_R - 0.1, DECK_R + 0.45));
    return far <= step;
  }

  step(dt: number): void {
    const ship = this.ship, g = ship.group, t = (this.t += dt), p = this.p;
    ship.update(dt, 1.5); // on top of the place's own
    this.shards?.update(dt);
    switch (this.phase) {
      case "come":
      case "down": {
        const k = Math.min(1, t / 3.2), u = 1 - MathUtils.smootherstep(k, 0, 1);
        g.position.y = HIGH * u * u;
        if (this.phase === "down") {
          p.position.copy(this.spot(0, g.position.y + DECK, 0));
          p.yaw = ship.yaw;
        }
        if (k < 1) break;
        this.on.sound("land");
        this.fx.ring(this.spot(0, 0, 0), this.on.boots ? 0xff8a1a : 0xdfe6f0, 5, 0.8);
        this.fx.burst(this.spot(0, 0.2, 0), 0xfff0c0, 26, 5, 0.18);
        this.go(this.leg === "leave" ? "walk" : this.on.boots ? "whirl" : "out");
        if (this.shards) this.on.sound("boom");
        break;
      }
      case "walk":
        if (t < 0.5 || !this.walk(this.spot(0, 0, 0), dt)) break;
        this.play("idle1");
        this.on.sound("saucer");
        this.go("rise");
        break;
      case "rise": {
        // The Meebit turns round to see the place one last time.
        const u = Math.max(0, t - 0.7);
        p.yaw = ship.yaw + Math.PI * (1 - MathUtils.smoothstep(t, 0, 0.8));
        g.position.y = u * u * u * 1.9;
        p.position.copy(this.spot(0, g.position.y + DECK, 0));
        if (t > 3.2) this.finish();
        break;
      }
      case "whirl": {
        // Up from the feet and round the body, down to the feet where they turn into the boots, then away.
        const w = this.shards!, down = MathUtils.smoothstep(t, 2, 2.7), gone = MathUtils.smoothstep(t, 2.75, 3.7);
        w.mesh.position.copy(this.spot(0, DECK, 0));
        w.size = MathUtils.smoothstep(t, 0, 0.5) * (1 - gone);
        w.rise = MathUtils.smoothstep(t, 0.1, 1.2) * (1 - 0.88 * down) + gone * 0.5;
        w.out = 1 - 0.45 * down + gone * 1.6;
        if (t >= 1.4 && t - dt < 1.4) this.on.sound("beam");
        if (t >= 2.7 && !this.given) {
          this.give();
          this.on.sound("levelup");
          const feet = this.spot(0, DECK + 0.1, 0);
          this.fx.burst(feet, 0xfff2a0, 34, 3.4, 0.12, true);
          this.fx.ring(feet, 0xff8a1a, 2.6, 0.7);
        }
        if (t > 3.6) this.play("greet2");
        if (t > 5.3) this.go("out");
        break;
      }
      case "out":
        if (!this.walk(this.spot(0, 0, 5.2), dt)) break;
        this.play("idle1");
        p.position.y = 0;
        if (this.on.boots) this.finish();
        else {
          this.on.sound("saucer");
          this.go("bye");
        }
        break;
      case "bye":
        g.position.y = t * t * t * 2;
        if (t > 2.4) this.finish();
        break;
    }
  }

  shoot(cam: PerspectiveCamera, dt: number): void {
    const y = this.ship.group.position.y, tall = cam.aspect < 1 ? 1.45 : 1, t = this.t;
    let from: Vector3, look: Vector3, name = this.phase;
    const side = this.ship.x < 0 ? -1 : 1; // on Saturn, the other side: the way to Earth is in between
    if (name === "come") {
      from = this.spot(1.6, 1.5, 11.5 * tall);
      look = this.spot(0, 1.6 + Math.min(y, 26) * 0.6, 0);
    } else if (name === "walk" || name === "rise") {
      name = "walk";
      from = this.spot(6.6 * tall * side, 2, 7.6 * tall);
      look = this.spot(0, 1.2 + Math.min(y, 60), 0.4);
    } else if (name === "down") {
      from = this.spot(-4.6 * tall, 1.6, 12 * tall);
      look = this.spot(0, 1.4 + Math.min(y, 26) * 0.6, 0);
    } else if (name === "whirl" && t > 2.3 && t < 3.6) {
      name = "boots"; // close to the feet
      from = this.spot(-0.75, DECK + 0.62, 2.3 * tall);
      look = this.spot(0, DECK + 0.26, 0);
    } else if (name === "whirl") {
      const a = 0.5 + t * 0.12;
      name = t < 3 ? "whirl" : "whirl2";
      from = this.spot(Math.sin(a) * 6 * tall, 2.5, Math.cos(a) * 6 * tall);
      look = this.spot(0, 1.45, 0);
    } else {
      name = "out";
      from = this.spot(-4.4 * tall, 1.9, 11 * tall);
      look = this.spot(0, 1.3 + Math.min(y, 30) * 0.6, 1.6);
    }
    if (this.shot !== name) {
      this.shot = name;
      this.look.copy(look);
    } else this.look.lerp(look, Math.min(1, dt * 8));
    cam.position.copy(from);
    cam.lookAt(this.look);
  }

  skip(): void {
    if (this.leg === "arrive") this.p.place(this.spot(0, 0, 5.2), this.ship.yaw);
    this.finish();
  }

  end(): void {
    if (this.leg === "arrive") this.give();
    this.p.puppet = null;
    this.ship.away = this.leg === "arrive" && !this.on.boots;
    this.ship.group.position.y = 0;
    this.shards?.dispose();
  }
}
