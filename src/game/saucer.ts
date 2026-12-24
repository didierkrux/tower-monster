// The aliens of Saturn: small, green, with antennas; their flying saucer; and the film of the trip with them
// (they come down to fetch the Meebit, which floats up the beam by itself). It has the same use as RocketFilm.

import {
  AdditiveBlending, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, SphereGeometry, Vector3,
} from "three";
import type { MotionName } from "../meebits";
import type { Effects } from "./effects";
import { mergeStatic } from "./merge";
import type { Player } from "./player";
import { box } from "./voxel";

const TEAL = 0x3affd8, PINK = 0xff7ad8;

/** A little green person, about as high as a Meebit's chest. */
export class Alien {
  readonly group = new Group();
  private readonly head = new Group();
  private readonly arms: Group[] = [];
  private time = Math.random() * 9;
  /** both hands up */
  waving = false;
  /** hanging in the beam: arms and legs drift */
  floating = false;

  constructor(parent: Object3D, x = 0, z = 0, public yaw = 0, skin = 0x7ae04a, suit = 0x5a3d9a) {
    const g = this.group, dark = 0x16121f, body = new Group();
    for (const s of [-1, 1]) {
      box(body, 0.15, 0.26, 0.17, suit, s * 0.11, 0.17, 0);
      box(body, 0.18, 0.09, 0.27, 0xe8b84a, s * 0.11, 0.045, 0.04);
    }
    box(body, 0.42, 0.36, 0.28, suit, 0, 0.47, 0);
    box(body, 0.44, 0.07, 0.3, 0xe8b84a, 0, 0.33, 0);
    box(body, 0.12, 0.1, 0.03, TEAL, 0, 0.52, 0.145, { emissive: TEAL, glow: 1.4 });
    mergeStatic(body);
    const h = this.head;
    box(h, 0.62, 0.44, 0.5, skin, 0, 0.26, 0);
    box(h, 0.5, 0.12, 0.4, skin, 0, 0.53, 0);
    box(h, 0.4, 0.1, 0.38, skin, 0, 0.01, 0.02);
    for (const s of [-1, 1]) {
      box(h, 0.2, 0.25, 0.05, dark, s * 0.15, 0.27, 0.245);
      box(h, 0.07, 0.08, 0.05, 0xffffff, s * 0.15 + 0.04, 0.33, 0.258, { emissive: 0xffffff, glow: 0.7 });
      box(h, 0.04, 0.24, 0.04, skin, s * 0.17, 0.69, 0);
      box(h, 0.11, 0.11, 0.11, PINK, s * 0.17, 0.85, 0, { emissive: PINK, glow: 1.4 });
    }
    box(h, 0.2, 0.045, 0.05, dark, 0, 0.075, 0.24);
    mergeStatic(h);
    h.position.y = 0.65;
    for (const s of [-1, 1]) {
      const a = new Group();
      a.position.set(s * 0.25, 0.6, 0);
      box(a, 0.1, 0.32, 0.12, suit, 0, -0.15, 0);
      box(a, 0.12, 0.12, 0.13, skin, 0, -0.35, 0);
      this.arms.push(a);
      g.add(a);
    }
    g.add(body, h);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    parent.add(g);
  }

  update(dt: number, player?: Vector3): void {
    const t = (this.time += dt), g = this.group, near = player && g.position.distanceTo(player) < 6;
    const want = near ? Math.atan2(player.x - g.position.x, player.z - g.position.z) : this.yaw;
    if (!this.floating) g.rotation.y += (MathUtils.euclideanModulo(want - g.rotation.y + Math.PI, Math.PI * 2) - Math.PI) * Math.min(1, dt * 5);
    this.head.rotation.z = Math.sin(t * 1.7) * 0.1;
    this.head.position.y = 0.65 + Math.sin(t * 3.4) * 0.012;
    const up = this.waving || near;
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1, raised = this.waving || (up && i === 1);
      const to = this.floating ? s * (1.3 + Math.sin(t * 2 + i) * 0.35) : raised ? s * (2.5 + Math.sin(t * 9) * 0.35) : s * (0.12 + Math.sin(t * 1.7) * 0.05);
      a.rotation.z += (to - a.rotation.z) * Math.min(1, dt * 10);
    });
  }
}

/** How high it hovers over the ground. */
export const HOVER = 5.4;

export class Saucer {
  readonly group = new Group();
  private readonly hull = new Group();
  private readonly lights: MeshStandardMaterial[];
  private readonly beamMat = new MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
  private readonly cone: Mesh;
  private readonly hoops: Mesh[] = [];
  private readonly pilot: Alien;
  private time = Math.random() * 6;
  private glow = 0;
  /** 0: no beam, 1: full */
  beam = 0;
  /** moved by a film or by the whistle: it doesn't hover on its own */
  led = false;
  /** gone: only its landing place is left, until it is called back */
  away = false;

  constructor(parent: Object3D, readonly x = 0, readonly z = 0, readonly yaw = 0, y = HOVER) {
    const h = this.hull, VIOLET = 0x5a3d9a, GOLD = 0xe8b84a, SILVER = 0xe4e2f2;
    // Round, in blocks: a square and two crossed bars.
    const disc = (r: number, high: number, at: number, color: number, opts = {}) => {
      box(h, r * 2, high, r * 0.84, color, 0, at, 0, opts);
      box(h, r * 0.84, high - 0.01, r * 2, color, 0, at, 0, opts);
      box(h, r * 1.5, high - 0.02, r * 1.5, color, 0, at, 0, opts);
    };
    disc(1.1, 0.24, 0.02, TEAL, { emissive: TEAL, glow: 1.6, shadow: false });
    disc(1.7, 0.34, 0.26, VIOLET);
    disc(2.6, 0.34, 0.54, GOLD);
    disc(3.3, 0.36, 0.86, SILVER);
    disc(2.5, 0.32, 1.18, GOLD);
    disc(1.6, 0.26, 1.44, VIOLET);
    box(h, 0.08, 0.7, 0.08, SILVER, 0, 3.05, 0);
    box(h, 0.24, 0.24, 0.24, PINK, 0, 3.45, 0, { emissive: PINK, glow: 1.6 });
    mergeStatic(h);
    this.lights = [TEAL, PINK].map((c) => new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.5 }));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, r = i % 3 ? 2.92 : 3.24;
      box(h, 0.34, 0.26, 0.34, 0, Math.cos(a) * r, 0.86, Math.sin(a) * r, { material: this.lights[i % 2], shadow: false });
    }
    this.pilot = new Alien(this.group, 0, 0.1, 0, 0x9af05a, 0xe8b84a);
    this.pilot.group.position.y = 1.35;
    this.pilot.group.scale.setScalar(1.05);
    const dome = new Mesh(new SphereGeometry(1.35, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: 0xc8f4ff, transparent: true, opacity: 0.3, roughness: 0.1, depthWrite: false }));
    dome.position.y = 1.5;
    this.group.add(h, dome);
    this.cone = new Mesh(new CylinderGeometry(0.8, 1.7, 1, 28, 1, true), this.beamMat);
    this.group.add(this.cone);
    for (let i = 0; i < 3; i++) {
      const hoop = new Mesh(new CylinderGeometry(1, 1, 0.12, 28, 1, true), this.beamMat);
      this.hoops.push(hoop);
      this.group.add(hoop);
    }
    this.group.position.set(x, y, z);
    this.group.rotation.y = yaw;
    parent.add(this.group);
    this.update(0);
  }

  update(dt: number): void {
    const t = (this.time += dt), g = this.group;
    g.visible = !this.away;
    this.hull.rotation.y = t * 0.9;
    this.pilot.update(dt);
    this.lights.forEach((m, i) => (m.emissiveIntensity = Math.sin(t * 5 + i * Math.PI) > 0 ? 2.2 : 0.5));
    if (!this.led) {
      g.position.y = HOVER + Math.sin(t * 1.3) * 0.22;
      g.rotation.x = Math.sin(t * 0.9) * 0.04;
      g.rotation.z = Math.cos(t * 1.1) * 0.04;
    }
    this.glow += (this.beam - this.glow) * Math.min(1, dt * 7);
    const on = this.glow > 0.02, high = Math.max(0.1, g.position.y);
    this.cone.visible = on;
    this.beamMat.opacity = this.glow * (0.26 + Math.sin(t * 11) * 0.03);
    this.cone.scale.y = high;
    this.cone.position.y = -high / 2;
    this.hoops.forEach((hoop, i) => {
      const k = (t * 0.55 + i / 3) % 1; // up the beam, narrower and narrower
      hoop.visible = on;
      hoop.scale.set(1.66 - 0.86 * k, 1, 1.66 - 0.86 * k);
      hoop.position.y = -high * (1 - k);
    });
  }
}

export interface Film {
  /** what it turns round, for the light */
  readonly at: { x: number; z: number };
  readonly done: Promise<void>;
  /** how wide the camera sees, in degrees (44 if not said) */
  readonly fov?: number;
  step(dt: number): void;
  shoot(cam: PerspectiveCamera, dt: number): void;
  skip(): void;
  end(): void;
}

const HIGH = 60;
const v = new Vector3();

/**
 * `leave`: the aliens come, wave, and take the Meebit up. `arrive`: they set it down on the other side. With
 * `goodbye` (what they have to say first), they then fly off, and stay away until they are called.
 */
export class SaucerFilm implements Film {
  readonly done: Promise<void>;
  readonly at: { x: number; z: number };
  private finish!: () => void;
  private phase: string;
  private t = 0;
  private shot = "";
  private readonly look = new Vector3();
  private readonly crew: Alien[];

  constructor(private readonly leg: "leave" | "arrive", private readonly p: Player, private readonly ship: Saucer, private readonly fx: Effects,
    private readonly on: { say(): void; goodbye?: () => Promise<void>; sound(name: "saucer" | "beam" | "land"): void }) {
    this.done = new Promise((r) => (this.finish = r));
    this.at = ship;
    ship.led = true;
    ship.away = false;
    ship.beam = 0;
    this.crew = [-1, 1].map((s) => {
      const at = this.spot(s * 1.5, 0, 0.7);
      const a = new Alien(ship.group.parent!, at.x, at.z, ship.yaw, s < 0 ? 0x7ae04a : 0x4ad8a0, s < 0 ? 0x5a3d9a : 0xd8508a);
      a.group.visible = false;
      return a;
    });
    this.phase = leg === "leave" ? "come" : "down";
    p.place(leg === "leave" ? this.spot(0, 0, 6.2) : this.spot(0, 0, 0), ship.yaw + (leg === "leave" ? Math.PI : 0));
    this.play("idle1");
    if (leg === "arrive") this.hide(true);
    ship.group.position.y = HIGH;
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
  private hide(yes: boolean): void {
    this.p.meebit.object.visible = !yes;
  }
  private go(phase: string): void {
    this.phase = phase;
    this.t = 0;
  }
  /** Someone in the beam, `k` of the way up. */
  private lift(k: number): void {
    const top = HOVER - 0.4;
    this.p.position.copy(this.spot(0, k * top, 0));
    this.p.yaw = this.ship.yaw + (this.leg === "leave" ? Math.PI : 0) + k * 2.4;
    this.crew.forEach((a, i) => {
      const s = i ? 1 : -1, w = 1.5 - 0.7 * Math.min(1, k * 1.5);
      a.group.position.copy(this.spot(s * w, Math.max(0, k * 1.15 - 0.15) * top, 0.7 * (1 - k)));
      a.floating = k > 0.02 && k < 1;
      if (a.floating) a.group.rotation.y = a.yaw + k * 3 * s;
    });
  }

  step(dt: number): void {
    const ship = this.ship, g = ship.group, t = (this.t += dt);
    for (const a of this.crew) a.update(dt);
    const hover = () => {
      g.position.set(ship.x, HOVER + Math.sin(t * 1.6) * 0.15, ship.z);
      g.rotation.set(0, ship.yaw, 0);
    };
    switch (this.phase) {
      case "come":
      case "down": {
        // In from far off, in one long curve, and it stops dead.
        const k = Math.min(1, t / 2.8), u = 1 - MathUtils.smootherstep(k, 0, 1);
        const from = this.spot((this.leg === "leave" ? 46 : -46) * u, 0, -34 * u * u);
        g.position.set(from.x, HOVER + 26 * u + Math.sin(k * 9) * u * 3, from.z);
        g.rotation.set(0, ship.yaw, (this.leg === "leave" ? 0.55 : -0.55) * u);
        if (this.phase === "come") this.p.yaw = ship.yaw + Math.PI;
        if (k < 1) break;
        this.on.sound("beam");
        ship.beam = 1;
        this.fx.ring(this.spot(0, 0, 0), TEAL, 4, 0.8);
        if (this.leg === "arrive") {
          this.hide(false);
          this.lift(1);
        }
        for (const a of this.crew) a.group.visible = true;
        this.go(this.leg === "leave" ? "meet" : "set");
        break;
      }
      case "meet": {
        // The two of them float down, and wave.
        hover();
        const k = MathUtils.smoothstep(t, 0.2, 1.7);
        this.crew.forEach((a, i) => {
          a.group.position.copy(this.spot((i ? 1 : -1) * 1.5, (1 - k) * (HOVER - 0.4), 0.7));
          a.floating = k < 1;
          a.waving = k === 1;
          if (k < 1) a.group.rotation.y = ship.yaw;
        });
        if (t >= 1.7 && t - dt < 1.7) this.on.say();
        if (t > 2 && this.p.puppet !== "greet2") this.play("greet2");
        if (t > 4) this.go("walk");
        break;
      }
      case "walk": {
        hover();
        const p = this.p, to = this.spot(0, 0, 0);
        this.play("walk1");
        const step = Math.max(1.5, p.meebit.animator.current?.speed ?? 0) * dt, far = v.copy(to).sub(p.position).length();
        p.yaw = Math.atan2(v.x, v.z);
        if (far > step) {
          p.position.addScaledVector(v, step / far);
          break;
        }
        this.play("idle1");
        this.on.sound("beam");
        for (const a of this.crew) a.waving = false;
        this.go("lift");
        break;
      }
      case "lift":
      case "set": {
        hover();
        const up = this.phase === "lift", k = MathUtils.smootherstep(t / 2.6, 0, 1);
        this.lift(up ? k : 1 - k);
        if (k < 1) break;
        if (!up) {
          this.p.position.copy(this.spot(0, 0, 0));
          this.p.yaw = ship.yaw;
          this.on.sound("land");
          for (const a of this.crew) a.waving = true;
          this.go("out");
          break;
        }
        this.hide(true);
        for (const a of this.crew) a.group.visible = false;
        ship.beam = 0;
        this.on.sound("saucer");
        this.go("away");
        break;
      }
      case "away": {
        // A dip, as if taking a breath, then gone.
        const u = Math.max(0, t - 0.7), k = u * u * u;
        g.position.copy(this.spot(k * 14, HOVER - Math.sin(Math.min(1, t / 0.7) * Math.PI) * 0.6 + k * 16, -k * 10));
        g.rotation.set(0, ship.yaw, -Math.min(0.5, u * 0.6));
        if (t > 2.3) this.finish();
        break;
      }
      case "out": {
        hover();
        const p = this.p, to = this.spot(0, 0, 4.4);
        this.play("walk1");
        const step = Math.max(1.5, p.meebit.animator.current?.speed ?? 0) * dt, far = v.copy(to).sub(p.position).length();
        if (far > step) p.position.addScaledVector(v, step / far);
        else {
          p.position.copy(to);
          this.play("idle1");
          if (!this.on.goodbye) {
            this.finish();
            break;
          }
          p.yaw = ship.yaw + Math.PI; // back to them
          this.go("talk");
          void this.on.goodbye().then(() => {
            if (this.phase !== "talk") return;
            this.on.sound("beam");
            this.play("greet2");
            this.go("bye");
          });
        }
        break;
      }
      case "talk":
        hover();
        break;
      case "bye": {
        // Up the beam, the two of them, then off they go.
        const k = MathUtils.smootherstep(t / 1.6, 0, 1), u = Math.max(0, t - 2), far = u * u * u;
        this.crew.forEach((a, i) => {
          const s = i ? 1 : -1;
          a.waving = k < 0.05;
          a.floating = k > 0.02;
          a.group.visible = k < 1;
          a.group.position.copy(this.spot(s * (1.5 - 0.8 * k), k * (HOVER - 0.4), 0.7 * (1 - k)));
        });
        hover();
        if (k === 1) ship.beam = 0;
        if (t >= 1.7 && t - dt < 1.7) this.on.sound("saucer");
        if (u > 0) {
          g.position.copy(this.spot(-far * 12, HOVER + far * 15, -far * 12));
          g.rotation.set(0, ship.yaw, Math.min(0.5, u * 0.6));
        }
        if (t > 4) this.finish();
        break;
      }
    }
  }

  shoot(cam: PerspectiveCamera, dt: number): void {
    const y = this.ship.group.position, tall = cam.aspect < 1 ? 1.45 : 1;
    let from: Vector3, look: Vector3, name = this.phase === "talk" ? "out" : this.phase;
    if (name === "come") {
      // Behind the Meebit, looking up at what is coming.
      from = this.spot(1.4, 1.5, 11.5 * tall);
      look = v.copy(this.spot(0, 4, 0)).lerp(y, 0.55);
    } else if (name === "meet") {
      from = this.spot(-3.4, 1.7, 9 * tall);
      look = this.spot(0, 2.3, 1.5);
    } else if (name === "walk" || name === "lift") {
      name = "lift";
      from = this.spot(6.4 * tall, 1.5, 7.2 * tall);
      look = this.spot(0, 2.9, 0.8);
    } else if (name === "away") {
      from = this.spot(6.4 * tall, 1.5, 7.2 * tall);
      look = v.copy(y).clampLength(0, 90);
      name = "lift"; // the same place, following it up
    } else if (name === "bye") {
      from = this.spot(-4.6 * tall, 1.8, 10.5 * tall);
      look = this.spot(0, 2.6, 1).lerp(y, MathUtils.smoothstep(this.t, 1.9, 2.8) * 0.8);
      name = "out";
    } else if (name === "down") {
      from = this.spot(4.5 * tall, 1.4, 13 * tall);
      look = v.copy(this.spot(0, 4, 0)).lerp(y, 0.6);
    } else {
      from = this.spot(-4.6 * tall, 1.8, 10.5 * tall);
      look = this.spot(0, 2.6, 1);
    }
    if (this.shot !== name) {
      this.shot = name;
      this.look.copy(look);
    } else this.look.lerp(look, Math.min(1, dt * 6));
    cam.position.copy(from);
    cam.lookAt(this.look);
  }

  skip(): void {
    if (this.leg === "arrive") this.p.place(this.spot(0, 0, 4.4), this.ship.yaw);
    this.finish();
  }

  end(): void {
    this.p.puppet = null;
    this.hide(false);
    this.ship.led = false;
    this.ship.beam = 0;
    this.ship.away = this.leg === "arrive" && !!this.on.goodbye;
    this.ship.group.position.set(this.ship.x, HOVER, this.ship.z);
    this.ship.group.rotation.set(0, this.ship.yaw, 0);
    for (const a of this.crew) a.group.removeFromParent();
  }
}
