// The rocket between the moon and Mars, and its film: the Meebit walks up the ramp by itself, the rocket
// takes off, crosses space, then lands on the other side and lets it out.

import {
  AdditiveBlending, AmbientLight, BufferAttribute, BufferGeometry, Color, DirectionalLight, Group, MathUtils, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, Vector3, Object3D } from "three";
import type { MotionName } from "../meebits";
import type { Effects } from "./effects";
import { disposeMerged, mergeStatic } from "./merge";
import type { Collider } from "./physics";
import type { Planet } from "./catalog";
import { DECK, Platform } from "./platform";
import type { Player } from "./player";
import { Saucer, type Film } from "./saucer";
import { disposeAll, planet, spaceSky } from "./space";
import { box } from "./voxel";

const SILL = 1.2, HULL = 1.68, LEAF = 2.4;
/** how far the open ramp comes down, from the rocket's middle */
const FOOT = HULL + Math.sqrt(LEAF * LEAF - SILL * SILL);
const WINDOW = 0x7ad8ff;

export class Rocket {
  readonly group = new Group();
  private readonly ramp = new Group();
  private readonly flame = new Group();
  private readonly materials: MeshStandardMaterial[] = [];
  private faded = 1;
  /** during its film it is always solid */
  filming = false;

  /** Its door faces `yaw`. `trim` is the colour of its nose and fins. */
  constructor(parent: Group | Scene, readonly x: number, readonly z: number, readonly yaw: number, trim = 0xff5a3a) {
    const g = this.group, body = new Group(), made = new Map<string, MeshStandardMaterial>();
    const paint = (color: number, glow = 0) => {
      const key = `${color}/${glow}`;
      let m = made.get(key);
      if (!m) {
        made.set(key, (m = new MeshStandardMaterial({ color, roughness: 0.6, emissive: glow ? color : 0, emissiveIntensity: glow })));
        this.materials.push(m);
      }
      return m;
    };
    const part = (to: Group, w: number, h: number, d: number, x: number, y: number, z: number, color: number, glow = 0) => box(to, w, h, d, 0, x, y, z, { material: paint(color, glow) });
    const WHITE = 0xf4f5f9, GREY = 0x9aa0b4, DARK = 0x3a3f50;
    // Hull, rounded by crossing three boxes.
    part(body, 2.8, 5.7, 2.8, 0, 3.95, 0, WHITE);
    part(body, 3.2, 5.3, 1.9, 0, 3.95, 0, WHITE);
    part(body, 1.9, 5.3, 3.2, 0, 3.95, 0, WHITE);
    for (const [y, h, c] of [[5.95, 0.42, trim], [1.4, 0.2, GREY]] as const) {
      part(body, 2.88, h, 2.88, 0, y, 0, c);
      part(body, 3.28, h - 0.04, 1.98, 0, y, 0, c);
      part(body, 1.98, h - 0.04, 3.28, 0, y, 0, c);
    }
    part(body, 2.5, 0.9, 2.5, 0, 7.2, 0, WHITE);
    part(body, 1.9, 1, 1.9, 0, 8.1, 0, trim);
    part(body, 1.2, 0.9, 1.2, 0, 9, 0, trim);
    part(body, 0.5, 0.8, 0.5, 0, 9.8, 0, trim);
    part(body, 0.1, 0.8, 0.1, 0, 10.5, 0, GREY);
    // Engine, legs and fins.
    part(body, 1.7, 0.5, 1.7, 0, 0.9, 0, DARK);
    part(body, 1.2, 0.3, 1.2, 0, 0.55, 0, 0x22252f);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      part(body, 0.32, 1.7, 0.32, sx * 1.5, 0.9, sz * 1.5, GREY);
      part(body, 0.75, 0.14, 0.75, sx * 1.5, 0.08, sz * 1.5, DARK);
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, -1]]) {
      part(body, dx ? 1 : 0.3, 1.9, dz ? 1 : 0.3, dx * 2, 2.2, dz * 2, trim);
      part(body, dx ? 0.5 : 0.28, 0.8, dz ? 0.5 : 0.28, dx * 1.8, 3.5, dz * 1.8, trim);
    }
    // Portholes, and the lit doorway.
    for (const [px, pz] of [[0, 1], [1, 0], [-1, 0]]) {
      part(body, px ? 0.1 : 1.15, 1.15, pz ? 0.1 : 1.15, px * 1.6, 4.95, pz * 1.6, GREY);
      part(body, px ? 0.12 : 0.85, 0.85, pz ? 0.12 : 0.85, px * 1.62, 4.95, pz * 1.62, WINDOW, 0.8);
    }
    part(body, 1.66, 2.7, 0.1, 0, SILL + 1.28, 1.58, GREY);
    part(body, 1.3, 2.4, 0.1, 0, SILL + 1.2, 1.6, 0x2a2030);
    part(body, 0.9, 0.12, 0.1, 0, SILL + 2.25, 1.63, 0xffd98a, 1.6);
    // Up the side: a ladder of little lights.
    for (let i = 0; i < 4; i++) part(body, 0.14, 0.14, 0.1, 1.2, 2.6 + i * 0.8, 1.38, trim, 0.9);
    mergeStatic(body);

    // The door is also the ramp: it hangs from its foot.
    this.ramp.position.set(0, SILL, HULL);
    part(this.ramp, 1.3, LEAF, 0.09, 0, LEAF / 2, 0, WHITE);
    for (let i = 0; i < 5; i++) part(this.ramp, 1.1, 0.08, 0.06, 0, 0.3 + i * 0.45, -0.05, GREY);

    const fire = (w: number, h: number, color: number, opacity: number) => {
      const m = new MeshBasicMaterial({ color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false });
      box(this.flame, w, h, w, 0, 0, -h / 2, 0, { material: m, shadow: false });
    };
    fire(1.5, 2.4, 0xff4a1a, 0.55);
    fire(1.1, 3.4, 0xff9a2a, 0.65);
    fire(0.6, 4.2, 0xfff0b0, 0.9);
    this.flame.position.y = 0.5;

    g.add(body, this.ramp, this.flame);
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    parent.add(g);
    this.open(0);
    this.burn(0);
  }

  /** 0: shut. 1: the ramp is down. */
  open(k: number): void {
    this.ramp.rotation.x = MathUtils.smoothstep(k, 0, 1) * (Math.PI / 2 + Math.asin(SILL / LEAF));
  }

  /** The engine, from 0 (off) to 1. */
  burn(k: number): void {
    this.flame.visible = k > 0.01;
    this.flame.scale.set(0.85 + Math.random() * 0.25, k * (0.8 + Math.random() * 0.4), 0.85 + Math.random() * 0.25);
  }

  /** A point of the ground plan, from the rocket: `side`, height, and distance in front of the door. */
  at(side: number, y: number, front: number): Vector3 {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return new Vector3(this.x + side * c + front * s, y, this.z - side * s + front * c);
  }

  /** What to walk round, ramp included. */
  colliders(): Collider[] {
    const ramp = this.at(0, 0, 2.9);
    return [{ kind: "circle", x: this.x, z: this.z, r: 2.25 }, { kind: "circle", x: ramp.x, z: ramp.z, r: 0.85 }];
  }

  /** See-through when it stands between the camera and the player. */
  fade(dt: number, player: Vector3, camera: Vector3): void {
    const dx = player.x - camera.x, dz = player.z - camera.z, len = dx * dx + dz * dz || 1;
    const k = MathUtils.clamp(((this.x - camera.x) * dx + (this.z - camera.z) * dz) / len, 0, 1);
    const hidden = !this.filming && Math.hypot(camera.x + dx * k - this.x, camera.z + dz * k - this.z) < 2.3;
    this.faded += ((hidden ? 0.2 : 1) - this.faded) * Math.min(1, dt * 8);
    for (const m of this.materials) {
      m.opacity = this.faded;
      if (m.transparent !== this.faded < 0.99) {
        m.transparent = this.faded < 0.99;
        m.depthWrite = !m.transparent;
        m.needsUpdate = true;
      }
    }
  }
}

const HIGH = 46;
const v = new Vector3();

/** Leaving or arriving, seen from outside. The game runs it instead of the player's controls. */
export class RocketFilm implements Film {
  readonly done: Promise<void>;
  readonly at: { x: number; z: number };
  private finish!: () => void;
  private phase: string;
  private t = 0;
  private readonly look = new Vector3();
  private readonly walkTo: Vector3[];
  private counted = 0;
  private puff = 0;

  constructor(private readonly leg: "leave" | "arrive", private readonly p: Player, private readonly rocket: Rocket, private readonly fx: Effects,
    private readonly on: { count(n: number): void; sound(name: "rocket" | "door" | "land"): void }) {
    this.done = new Promise((r) => (this.finish = r));
    this.at = rocket;
    rocket.filming = true;
    rocket.open(0);
    const inside = rocket.at(0, SILL, 0.6), sill = rocket.at(0, SILL, HULL), foot = rocket.at(0, 0, FOOT), out = rocket.at(0, 0, FOOT + 2.6);
    this.walkTo = leg === "leave" ? [foot, sill, inside] : [sill, foot, out];
    if (leg === "leave") {
      this.phase = "see";
      p.place(rocket.at(0, 0, 9.6), rocket.yaw + Math.PI);
      this.play("idle1");
      this.look.copy(rocket.at(0, 3.2, 3));
    } else {
      this.phase = "down";
      p.place(inside, rocket.yaw);
      this.play("idle1");
      this.hide(true);
      rocket.group.position.y = HIGH;
      on.sound("rocket");
    }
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

  /** Walk along the points, no faster than the feet. True once there. */
  private walk(dt: number): boolean {
    const p = this.p, to = this.walkTo[0];
    if (!to) return true;
    this.play("walk1");
    const step = Math.max(1.5, p.meebit.animator.current?.speed ?? 0) * dt;
    v.copy(to).sub(p.position);
    const far = v.length();
    if (Math.hypot(v.x, v.z) > 0.05) p.yaw = Math.atan2(v.x, v.z);
    if (far <= step) {
      p.position.copy(to);
      this.walkTo.shift();
    } else p.position.addScaledVector(v, step / far);
    return !this.walkTo.length;
  }

  /** Dust thrown out all round, while the engine is close to the ground. */
  private dust(dt: number, strength: number): void {
    this.puff -= dt;
    if (this.puff > 0 || strength < 0.1) return;
    this.puff = 0.07;
    const a = Math.random() * 6.283, r = 1.2 + Math.random() * 1.6;
    this.fx.burst(v.set(this.rocket.x + Math.cos(a) * r, 0.25, this.rocket.z + Math.sin(a) * r), Math.random() > 0.4 ? 0xd8c8c0 : 0xff9a4a, Math.round(7 * strength), 7 * strength, 0.34);
  }

  step(dt: number): void {
    const r = this.rocket, t = (this.t += dt);
    switch (this.phase) {
      case "see":
        r.open((t - 0.5) / 0.9);
        if (t - dt < 0.5 && t >= 0.5) this.on.sound("door");
        if (t > 1.7) this.go("in");
        break;
      case "in":
        if (this.walk(dt)) {
          this.hide(true);
          this.play("idle1");
          this.on.sound("door");
          this.go("shut");
        }
        break;
      case "shut":
        r.open(1 - t / 0.8);
        if (t > 0.9) this.go("count");
        break;
      case "count": {
        const n = Math.floor(t / 0.75);
        if (n >= this.counted && this.counted < 3) this.on.count(3 - this.counted++);
        if (t > 1.5) r.burn((t - 1.5) * 0.5);
        if (t > 1.5) this.dust(dt, 0.5);
        if (t > 2.25) {
          this.on.sound("rocket");
          this.go("up");
        }
        break;
      }
      case "up": {
        const y = 0.6 * t * t * t;
        r.group.position.y = y;
        r.burn(1);
        this.dust(dt, 1 - y / 14);
        if (t > 4) this.finish();
        break;
      }
      case "down": {
        // Fast, then held back by the engine.
        const k = Math.min(1, t / 4.2), y = HIGH * (1 - k) * (1 - k) * (1 - 0.25 * k);
        r.group.position.y = y;
        r.burn(k < 1 ? 0.55 + 0.45 * k : 0);
        this.dust(dt, k < 1 ? 1 - y / 9 : 0);
        if (k === 1) {
          this.on.sound("land");
          this.fx.ring(r.at(0, 0, 0), 0xffb060, 6, 0.8);
          this.go("open");
        }
        break;
      }
      case "open":
        r.open((t - 0.5) / 0.9);
        if (t - dt < 0.5 && t >= 0.5) this.on.sound("door");
        if (t > 1.5) {
          this.hide(false);
          this.go("out");
        }
        break;
      case "out":
        if (this.walk(dt)) {
          this.play("idle1");
          this.finish();
        }
        break;
    }
  }

  /** Where the film is seen from. */
  shoot(cam: PerspectiveCamera, dt: number): void {
    const r = this.rocket, p = this.p.position, y = r.group.position.y, tall = cam.aspect < 1 ? 1.5 : 1;
    let from: Vector3, look: Vector3;
    const cut = { shut: "in" }[this.phase];
    if (this.phase === "see") {
      // Over the Meebit's shoulder: there it is.
      from = r.at(1.3, 2.4 - this.t * 0.12, 14.6 * tall - this.t * 0.3);
      look = r.at(0, 4.4, 0);
    } else if (this.phase === "in" || cut) {
      from = r.at(-5.2, 2, 7.6 * tall);
      look = v.set((p.x + r.x) / 2, 1.9, (p.z + r.z) / 2);
    } else if (this.phase === "open" || this.phase === "out") {
      from = r.at(-3.6 * tall, 1.9, 9.5 * tall);
      look = r.at(0, 1.8, 2.2);
    } else {
      from = r.at(12 * tall, 1.6, 8.5 * tall);
      look = v.set(r.x, Math.max(5, y + 4), r.z);
    }
    if (this.last !== this.shotOf()) {
      this.last = this.shotOf();
      this.look.copy(look); // a new shot: straight there
    } else this.look.lerp(look, Math.min(1, dt * 7));
    cam.position.copy(from);
    const shake = this.phase === "up" ? 0.16 * Math.max(0, 1 - y / 40) : this.phase === "count" && this.t > 1.5 ? 0.06 : this.phase === "down" ? 0.12 * Math.max(0, 1 - y / 30) : 0;
    if (shake) cam.position.add(v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(shake));
    cam.lookAt(this.look);
  }
  private last = "";
  private shotOf(): string {
    return ({ in: "board", shut: "board", count: "wide", up: "wide", open: "door", out: "door" } as Record<string, string>)[this.phase] ?? this.phase;
  }

  /** Straight to the end, as it would have been. */
  skip(): void {
    if (this.leg === "arrive") {
      const r = this.rocket;
      r.group.position.y = 0;
      r.burn(0);
      r.open(1);
      this.p.place(r.at(0, 0, FOOT + 2.6), r.yaw);
    }
    this.finish();
  }

  /** Give the Meebit back to the player. */
  end(): void {
    this.p.puppet = null;
    this.rocket.filming = false;
    this.hide(false);
  }
}

const FLIGHT_S = 7.5;

/** Across space in the rocket or the saucer, from one planet to the other. Same use as SpaceTrip. */
export type Vehicle = "rocket" | "saucer" | "platform";

export class Flight {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 0.1, 1500);
  readonly done: Promise<void>;
  private finish!: () => void;
  private t = 0;
  private readonly ship = new Group();
  private readonly rocket: Rocket | null = null;
  private readonly saucer: Saucer | null = null;
  private readonly platform: Platform | null = null;
  private readonly home;
  private readonly goal;
  private readonly dust: Points<BufferGeometry, PointsMaterial>;

  /** `rider` (the player's Meebit) stands on the platform; the game puts it back in its own scene after. */
  constructor(from: Planet, to: Planet, by: Vehicle, private readonly rider?: Object3D) {
    this.done = new Promise((r) => (this.finish = r));
    this.scene.background = new Color(0x05020a);
    const sun = new DirectionalLight(0xfff0e0, 3.2);
    sun.position.set(4, 3, 5);
    this.scene.add(new AmbientLight(0xc8b0ff, 0.9), sun, spaceSky(800, 0.8));
    // Nose forward: up the model is away from the camera.
    const hull = new Group();
    if (by === "rocket") {
      this.rocket = new Rocket(hull, 0, 0, 0);
      this.rocket.group.position.y = -4.5;
      hull.rotation.x = -Math.PI / 2;
    } else if (by === "platform") {
      this.platform = new Platform(hull);
      this.platform.group.position.y = -1.6;
      if (rider) {
        rider.position.set(0, DECK, 0);
        rider.rotation.set(0, Math.PI, 0);
        this.platform.group.add(rider);
      }
      hull.rotation.x = 0.12;
    } else {
      this.saucer = new Saucer(hull);
      this.saucer.led = true;
      this.saucer.group.position.y = -1;
      hull.rotation.x = -0.3;
    }
    this.ship.add(hull);
    this.home = planet(from, 60, true);
    this.goal = planet(to, 60, true);
    this.scene.add(this.ship, this.home, this.goal);
    const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = 5 + Math.random() * 26;
      pos.set([Math.cos(a) * r, Math.sin(a) * r, 40 - Math.random() * 200], i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    this.dust = new Points(geo, new PointsMaterial({ color: 0xffe8d8, size: 0.16, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  skip(): void {
    this.finish();
  }

  update(dt: number): void {
    const t = (this.t += dt), k = Math.min(1, t / FLIGHT_S), first = k < 0.4, cam = this.camera;
    this.rocket?.burn(0.75);
    this.saucer?.update(dt);
    this.platform?.update(dt, 2);
    this.ship.rotation.z = Math.sin(t * 0.7) * 0.35;
    this.ship.position.set(Math.sin(t * 0.9) * 0.4, Math.sin(t * 1.3) * 0.3, 0);
    this.home.visible = first;
    this.goal.visible = !first;
    this.home.rotation.y = this.goal.rotation.y = t * 0.06;
    if (first) {
      // From the front: the planet left behind shrinks.
      const u = k / 0.4;
      this.home.position.set(-22, -14, 110 + u * 150);
      cam.position.set(8 - u * 2, 2.5, -19 + u * 2);
      cam.lookAt(-1, 0, 6);
    } else {
      // From behind: the other one grows.
      const u = MathUtils.smootherstep((k - 0.4) / 0.6, 0, 1);
      this.goal.position.set(MathUtils.lerp(34, 6, u), MathUtils.lerp(22, 2, u), MathUtils.lerp(-520, -110, u * u));
      cam.position.set(-6 + u * 3, 4.2, 19);
      cam.lookAt(1.5, 1.6, -20);
    }
    const a = this.dust.geometry.attributes.position as BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      const z = a.getZ(i) + 75 * dt;
      a.setZ(i, z > 40 ? z - 200 : z);
    }
    a.needsUpdate = true;
    if (k >= 1) this.finish();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 72 : 50;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.rider?.removeFromParent();
    disposeMerged(this.ship); // leaves alone what the whole game shares
    this.ship.removeFromParent();
    disposeAll(this.scene);
  }
}
