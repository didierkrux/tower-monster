// Mars: the place after the moon's 10 levels. Everything is red. The rocket that brought the player stays in
// front of the Tower, robots marked NASA explore, and now and then a few drops of water fall.

import {
  BoxGeometry, CircleGeometry, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { BaseShop, dressAsAstronaut, module, MOON_SHOPS, shopColliders, shopYaw } from "./moon";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { Rocket } from "./rocket";
import { Saucer } from "./saucer";
import { disposeAll, planet } from "./space";
import { portal } from "./tower";
import { buildTower, fadeTower, ShopKind, TOWER_RADIUS } from "./village";
import { box, seeded, sign, vary } from "./voxel";

export interface MarsActions {
  enterTower(): void;
  openShop(kind: ShopKind): void;
  /** the portal: any planet already visited */
  choosePlanet(): void;
  backToMoon(): void;
  /** the aliens, once their levels are reached: null before */
  toSaturn: (() => void) | null;
}

const RADIUS = 32;
const SAND = 0xb54f2c, RUST = 0x8f3d24, ORANGE = 0xff8a3a, ICE = 0x9fe8ff, WATER = 0x3f9fe0;
const ROCKET = { x: 7, z: 18 };
const PORTAL = { x: -9, z: 18 };
/** where the aliens come down */
const SAUCER = { x: 1, z: 19.6 };
const GREENHOUSE = { x: -2.5, z: 26 };

/** The same shops, laid out the other way round from the moon's. */
export const MARS_SHOPS: BaseShop[] = MOON_SHOPS.map((s) => ({ ...s, x: -s.x }));
const MARTIAN_BASE = { wall: 0xe6b48a, edge: 0x7c3f2c, dome: 0xffd0a0, door: 0x3a1810, sign: ["#3a1408", "#ffe0b8"] };

const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName }[] = [
  { token: 1414, x: 10.6, z: 14.6, yaw: 0.3, motion: "chat1" },
  { token: 14951, x: 11, z: 16.6, yaw: 3.4, motion: "chat2" },
  { token: 18519, x: -5.2, z: 23.4, yaw: 0.6, motion: "greet2" },
  { token: 8878, x: -9, z: -8.6, yaw: 0.4, motion: "idle4" },
];

/** The ways the robots go round, clear of everything else. */
export const ROBOT_PATHS: [number, number][][] = [
  [[11.5, 5], [22, 6.5], [22.5, 12.5], [14, 11.5]],
  [[-9.5, 4], [-8.5, 10], [-16, 11.5], [-23.5, 7.5]],
  [[-5, -10], [6, -10], [5.5, -17], [1, -22]],
];

/** An exploring robot on six wheels, NASA written on its sides. */
class Robot {
  private readonly g = new Group();
  private readonly head = new Group();
  private readonly wheels: Mesh[] = [];
  private readonly beam: Mesh;
  private next = 1;
  private rest = 0;
  private time = Math.random() * 9;
  readonly spot: { kind: "circle"; x: number; z: number; r: number };

  constructor(parent: Group, private readonly path: [number, number][], color: number) {
    const body = new Group(), WHITE = 0xf4f1ea, DARK = 0x33343e;
    box(body, 1.25, 0.5, 1.9, WHITE, 0, 0.95, 0);
    box(body, 1.32, 0.12, 1.97, color, 0, 0.78, 0);
    box(body, 1.5, 0.07, 1.1, 0x2a3f9a, 0, 1.26, -0.45, { emissive: 0x1a2a78, glow: 0.5 }); // solar panel
    box(body, 0.08, 0.5, 0.08, DARK, -0.45, 1.5, -0.85);
    box(body, 0.14, 0.14, 0.14, 0xff3a2a, -0.45, 1.8, -0.85, { emissive: 0xff3a2a, glow: 1.8 });
    box(body, 0.12, 0.8, 0.12, DARK, 0.2, 1.55, 0.6);
    box(body, 0.12, 0.12, 0.7, DARK, -0.42, 0.95, 1.2); // its arm
    box(body, 0.24, 0.24, 0.16, color, -0.42, 0.95, 1.58);
    for (const s of [-1, 1]) {
      box(body, 0.1, 0.12, 1.7, DARK, s * 0.72, 0.52, 0);
      const name = sign("NASA", 1.35, "#f4f1ea", "#1c3f9a");
      name.position.set(s * 0.672, 0.99, 0);
      name.rotation.y = (s * Math.PI) / 2;
      this.g.add(name);
    }
    mergeStatic(body);
    // Two big round eyes on a neck, looking about.
    box(this.head, 0.72, 0.36, 0.3, WHITE, 0, 0, 0);
    for (const s of [-1, 1]) {
      box(this.head, 0.26, 0.26, 0.08, DARK, s * 0.18, 0, 0.15);
      box(this.head, 0.14, 0.14, 0.06, 0x7adfff, s * 0.18, 0, 0.19, { emissive: 0x3ab8ff, glow: 1.6 });
    }
    this.head.position.set(0.2, 2.05, 0.6);
    for (const s of [-1, 1]) for (const dz of [-0.75, 0, 0.75]) {
      const w = box(this.g, 0.26, 0.5, 0.5, DARK, s * 0.86, 0.3, dz);
      box(w, 1.1, 0.4, 0.4, 0x9a9aa6, 0, 0, 0);
      this.wheels.push(w);
    }
    // The light it studies the ground with.
    this.beam = box(this.g, 0.06, 0.8, 0.06, 0xff4a3a, -0.42, 0.42, 1.58, { emissive: 0xff2a1a, glow: 2, shadow: false });
    this.g.add(body, this.head);
    this.g.position.set(path[0][0], 0, path[0][1]);
    this.g.rotation.y = Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1]);
    this.spot = { kind: "circle", x: path[0][0], z: path[0][1], r: 1.15 };
    parent.add(this.g);
  }

  update(dt: number, player: Vector3): void {
    this.time += dt;
    const at = this.g.position, [tx, tz] = this.path[this.next], dx = tx - at.x, dz = tz - at.z;
    this.rest -= dt;
    this.beam.visible = this.rest > 0 && Math.sin(this.time * 14) > -0.3;
    this.head.rotation.y = Math.sin(this.time * (this.rest > 0 ? 1.4 : 0.5)) * 0.8;
    this.head.rotation.x = this.rest > 0 ? 0.3 : 0;
    if (this.rest > 0) return;
    if (Math.hypot(dx, dz) < 0.3) {
      this.next = (this.next + 1) % this.path.length;
      this.rest = 2.5; // something interesting here
      return;
    }
    const turn = MathUtils.euclideanModulo(Math.atan2(dx, dz) - this.g.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    this.g.rotation.y += MathUtils.clamp(turn, -dt * 1.2, dt * 1.2);
    // It turns on the spot, then goes; and waits for whoever stands in its way.
    const px = player.x - at.x, pz = player.z - at.z, yaw = this.g.rotation.y;
    const blocked = Math.hypot(px, pz) < 2.6 && px * Math.sin(yaw) + pz * Math.cos(yaw) > 0;
    if (Math.abs(turn) > 0.25 || blocked) return;
    const step = Math.min(dt * 1.3, Math.hypot(dx, dz));
    at.x += Math.sin(yaw) * step;
    at.z += Math.cos(yaw) * step;
    this.spot.x = at.x;
    this.spot.z = at.z;
    for (const w of this.wheels) w.rotation.x += step / 0.3;
  }
}

/** A little helicopter, NASA too, flying round above the base. */
class Drone {
  private readonly g = new Group();
  private readonly blades: Mesh[] = [];
  private time = 0;
  constructor(parent: Group) {
    box(this.g, 0.7, 0.5, 0.7, 0xf4f1ea, 0, 0, 0);
    box(this.g, 0.1, 0.7, 0.1, 0x33343e, 0, 0.5, 0);
    box(this.g, 0.5, 0.05, 0.5, 0x2a3f9a, 0, 1.0, 0, { emissive: 0x1a2a78, glow: 0.5 });
    for (const y of [0.55, 0.78]) this.blades.push(box(this.g, 2.6, 0.03, 0.16, 0x33343e, 0, y, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(this.g, 0.06, 0.6, 0.06, 0x9a9aa6, sx * 0.42, -0.4, sz * 0.42).rotation.set(-sz * 0.4, 0, sx * 0.4);
    for (let i = 0; i < 4; i++) {
      const s = sign("NASA", 0.66, "#f4f1ea", "#1c3f9a"), a = (i * Math.PI) / 2;
      s.position.set(Math.sin(a) * 0.36, 0, Math.cos(a) * 0.36);
      s.rotation.y = a;
      this.g.add(s);
    }
    parent.add(this.g);
  }
  update(dt: number): void {
    const a = (this.time += dt) * 0.22;
    this.g.position.set(Math.cos(a) * 14, 5 + Math.sin(this.time * 0.9) * 0.6, 3 + Math.sin(a) * 15);
    this.g.rotation.set(0.12, -a, 0);
    this.blades.forEach((b, i) => (b.rotation.y = this.time * (i ? -24 : 24)));
  }
}

const DROPS = 46;
const _m = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3();

/** Now and then, a few drops of water, splashing where they land. */
class Drizzle {
  readonly mesh: InstancedMesh;
  private readonly drops = Array.from({ length: DROPS }, () => ({ x: 0, y: -1, z: 0, splash: 1, wait: 0 }));
  private time = 0;
  constructor(parent: Group) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x4ab4ff, emissiveIntensity: 0.9, roughness: 0.2, transparent: true, opacity: 0.9 }), DROPS);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  /** Rain for 7 seconds out of 22, starting 4 seconds after arriving. */
  get raining(): boolean {
    return (this.time + 18) % 22 < 7;
  }
  update(dt: number, player: Vector3): void {
    this.time += dt;
    this.drops.forEach((d, i) => {
      if (d.splash >= 1) {
        // waiting for its turn to fall again
        d.wait -= dt;
        if (this.raining && d.wait <= 0) {
          const a = Math.random() * 6.283, r = 1.5 + Math.sqrt(Math.random()) * 13;
          Object.assign(d, { x: player.x + Math.cos(a) * r, y: 9 + Math.random() * 5, z: player.z + Math.sin(a) * r, splash: 0, wait: Math.random() * 1.2 });
          if (Math.hypot(d.x, d.z) < TOWER_RADIUS + 1.5) d.splash = 1; // not through the Tower
        }
        _s.setScalar(0);
      } else if (d.y > 0.05) {
        d.y -= 6.5 * dt; // slowly: Mars pulls less
        _s.set(0.075, 0.24, 0.075);
      } else {
        d.y = 0.05;
        d.splash += dt * 2.2;
        const k = 0.12 + d.splash * 0.5;
        _s.set(k, 0.03 * (1 - d.splash), k);
      }
      this.mesh.setMatrixAt(i, _m.compose(_p.set(d.x, Math.max(0.05, d.y), d.z), _q, _s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildMars(actions: MarsActions): Area {
  const group = new Group(), colliders: Collider[] = [], rand = seeded(21);
  const disc = (x: number, y: number, z: number, r: number, m: MeshStandardMaterial) => {
    const d = new Mesh(new CircleGeometry(r, r > 50 ? 64 : 22), m);
    d.rotation.x = -Math.PI / 2;
    d.position.set(x, y, z);
    d.receiveShadow = true;
    group.add(d);
  };
  disc(0, 0, 0, 95, new MeshStandardMaterial({ color: SAND, roughness: 1 }));
  for (let i = 0; i < 280; i++) {
    const a = rand() * 6.283, r = 6 + rand() * 42;
    box(group, 0.5 + rand() * 1.4, 0.04, 0.4 + rand() * 0.8, vary(SAND, 0.24, rand), Math.cos(a) * r, 0.02, Math.sin(a) * r, { shadow: false });
  }

  const tower = buildTower(group, "mars");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Puddles, with ice round them.
  const water = new MeshStandardMaterial({ color: WATER, emissive: 0x1a5aa8, emissiveIntensity: 0.45, roughness: 0.15 });
  for (const [x, z, r] of [[2.4, 13.2, 1.1], [-14.5, 15, 1.4], [15.5, 14.8, 1.2], [9.5, -9.5, 1.3], [-6, 13, 0.8], [25, -9, 1.6]]) {
    disc(x, 0.055, z, r, water);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283 + rand(), h = 0.12 + rand() * 0.16;
      box(group, 0.3, h, 0.24, i % 2 ? ICE : 0xe4fbff, x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r, { shadow: false }).rotation.y = -a;
    }
  }
  // Craters, rocks in layers, ice coming out of the ground.
  const pit = new MeshStandardMaterial({ color: 0x74301c, roughness: 1 });
  for (const [x, z, r] of [[25, -13, 2.6], [-25, -12, 2.5], [22, 21, 2.7], [-27, 14, 2.3], [15, 26, 2.2], [3, -27, 2.4]]) {
    disc(x, 0.06, z, r, pit);
    for (let i = 0, n = Math.round(r * 7); i < n; i++) {
      const a = (i / n) * 6.283, h = 0.25 + rand() * 0.4;
      box(group, 1.05, h, 0.95, vary(0xc9683f, 0.18, rand), x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r).rotation.y = -a;
    }
    colliders.push({ kind: "circle", x, z, r: r + 0.5 });
  }
  const mesa = (x: number, z: number, w: number, layers: number, shadow = true) => {
    let y = 0;
    for (let k = 0; k < layers; k++) {
      const h = w * (0.22 + rand() * 0.14), s = w * (1 - k * 0.17);
      box(group, s, h, s * 0.86, vary(k % 2 ? 0xd98050 : RUST, 0.14, rand), x + (rand() - 0.5) * w * 0.1, y + h / 2, z, { shadow }).rotation.y = rand() * 0.5;
      y += h * 0.98;
    }
  };
  for (const [x, z, w] of [[28, 3, 3.4], [-28, -2, 3.2], [9, -27.5, 3], [-16, 26, 3], [27, 15, 2.6]]) {
    mesa(x, z, w, 4);
    colliders.push({ kind: "circle", x, z, r: w * 0.62 });
  }
  for (const [x, z, s] of [[7, 7.4, 0.8], [-7, 7.4, 0.8], [20, -10, 1.2], [-22, -19, 1.4], [-24, 21, 1.1], [18, 27, 1.1]]) {
    for (let i = 0; i < 5; i++) {
      const h = s * (0.8 + rand() * 1.4);
      box(group, 0.32 * s, h, 0.32 * s, i % 2 ? ICE : 0xd8f8ff, x + (rand() - 0.5) * s, h * 0.42, z + (rand() - 0.5) * s, { emissive: 0x3ab0e0, glow: 0.35, shadow: false }).rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    colliders.push({ kind: "circle", x, z, r: 0.55 * s + 0.25 });
  }
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * 6.283, r = RADIUS + 1.2 + rand() * 1.4, s = 0.6 + rand() * 1.1;
    box(group, s * 1.3, s, s, vary(RUST, 0.25, rand), Math.cos(a) * r, s * 0.4, Math.sin(a) * r).rotation.y = rand() * 3;
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * 6.283 + rand() * 0.2, r = 66 + rand() * 18;
    mesa(Math.cos(a) * r, Math.sin(a) * r, 9 + rand() * 10, 3 + (i % 3), false);
  }

  // Where the rocket lands: a burnt circle, with lights round it.
  disc(ROCKET.x, 0.065, ROCKET.z, 3.4, new MeshStandardMaterial({ color: 0x5a2a1c, roughness: 1 }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283;
    box(group, 0.24, 0.14, 0.24, i % 2 ? 0xfff0d0 : ORANGE, ROCKET.x + Math.cos(a) * 3.5, 0.08, ROCKET.z + Math.sin(a) * 3.5, { emissive: i % 2 ? 0xffd090 : ORANGE, glow: 1.6, shadow: false });
  }

  // Someone has been drawing circles in the sand...
  for (const [r, n] of [[2.3, 16], [1.2, 9]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    box(group, 0.62, 0.05, 0.2, 0x7a3420, SAUCER.x + Math.cos(a) * r, 0.07, SAUCER.z + Math.sin(a) * r, { shadow: false, ...(actions.toSaturn ? { emissive: 0x3affd8, glow: 0.9 } : {}) }).rotation.y = -a + Math.PI / 2;
  }

  // A greenhouse: the first garden of Mars.
  const { x: hx, z: hz } = GREENHOUSE;
  box(group, 5, 0.3, 3.4, 0x7c3f2c, hx, 0.15, hz);
  for (let i = 0; i < 3; i++) {
    box(group, 4.2, 0.25, 0.7, 0x4a2418, hx, 0.4, hz - 1 + i);
    for (let k = 0; k < 7; k++) {
      const h = 0.3 + rand() * 0.45, px = hx - 1.8 + k * 0.6;
      box(group, 0.28, h, 0.28, vary(0x4fbf3a, 0.3, rand), px, 0.5 + h / 2, hz - 1 + i, { shadow: false });
      if ((k + i) % 3 === 0) box(group, 0.16, 0.16, 0.16, 0xff5a3a, px, 0.6 + h, hz - 1 + i, { shadow: false });
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(group, 0.14, 2.1, 0.14, 0xe6b48a, hx + sx * 2.4, 1.2, hz + sz * 1.6);
  for (const sz of [-1, 1]) box(group, 4.94, 0.14, 0.14, 0xe6b48a, hx, 2.2, hz + sz * 1.6);
  colliders.push({ kind: "box", minX: hx - 2.6, maxX: hx + 2.6, minZ: hz - 1.8, maxZ: hz + 1.8 });

  // The monster's flag, planted here too.
  box(group, 0.1, 3.2, 0.1, 0xe4e6ee, 10.4, 1.6, 24);
  box(group, 1.7, 1.1, 0.07, ORANGE, 11.3, 2.6, 24);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, 11.3 + dx, 2.6 + dy, 24, { shadow: false });
  }
  colliders.push({ kind: "circle", x: 10.4, z: 24, r: 0.25 });

  for (const s of MARS_SHOPS) {
    module(group, s, MARTIAN_BASE);
    colliders.push(...shopColliders(s));
  }
  mergeStatic(group);

  const glass = new Mesh(new BoxGeometry(4.8, 1.9, 3.2), new MeshStandardMaterial({ color: 0xd0f4ff, transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false }));
  glass.position.set(hx, 1.22, hz);
  group.add(glass);

  const rocket = new Rocket(group, ROCKET.x, ROCKET.z, Math.atan2(-ROCKET.x, 8 - ROCKET.z));
  rocket.open(1);
  colliders.push(...rocket.colliders());
  const boarding = rocket.at(0, 0, 4.7);

  const saucer = actions.toSaturn ? new Saucer(group, SAUCER.x, SAUCER.z, Math.PI) : undefined;

  const home = portal(0x4aa8ff, 1.5);
  home.position.set(PORTAL.x, 0, PORTAL.z);
  home.rotation.y = Math.atan2(-PORTAL.x, 10 - PORTAL.z);
  const homeSign = sign(t("sign.planets"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);

  // Its two little moons, and a pale sun far away.
  const sky = new Group();
  for (const [r, x, y, z] of [[5.5, -60, 58, -110], [3, 48, 74, -100]]) {
    const m = planet("moon", r, false);
    (m.material as MeshBasicMaterial).color.set(0xffc8a0);
    m.position.set(x, y, z);
    m.scale.set(1.15, 0.9, 1);
    sky.add(m);
  }
  const sun = new Mesh(new SphereGeometry(4, 16, 12), new MeshBasicMaterial({ color: 0xf4fbff, fog: false }));
  sun.position.set(74, 48, -96);
  const halo = new Mesh(new CircleGeometry(10, 32), new MeshBasicMaterial({ color: 0xd8ecff, transparent: true, opacity: 0.25, fog: false, depthWrite: false }));
  halo.position.copy(sun.position).multiplyScalar(1.05);
  halo.lookAt(0, 0, 0);
  sky.add(sun, halo);
  group.add(sky);

  const suit = (rig: MeebitRig) => dressAsAstronaut(rig, "mars");
  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, suit);
  });
  const robots = ROBOT_PATHS.map((p, i) => new Robot(group, p, [0xff7a3a, 0x3a8aff, 0xffc93a][i]));
  colliders.push(...robots.map((r) => r.spot)); // they move, and so do these
  const drone = new Drone(group), drizzle = new Drizzle(group);

  const at = (x: number, z: number, r: number, label: () => string, action: () => void, auto = true): Interactable => ({ x, z, r, get label() { return label(); }, action, auto });
  let time = 0;
  return {
    kind: "mars",
    get name() {
      return t("mars.name");
    },
    group, colliders, rocket, saucer,
    bound: RADIUS,
    gravity: 0.55,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      ...MARS_SHOPS.map((s) => Object.assign(at(s.x + Math.sin(shopYaw(s)) * 3.3, s.z + Math.cos(shopYaw(s)) * 3.3, 1, () => t(`prompt.${s.kind}` as Key), () => actions.openShop(s.kind)), { goal: s.kind })),
      at(PORTAL.x, PORTAL.z, 1.2, () => t("prompt.planets"), actions.choosePlanet),
      at(boarding.x, boarding.z, 1.5, () => t("mars.leave"), actions.backToMoon, false),
      ...(actions.toSaturn ? [at(SAUCER.x, SAUCER.z, 1.6, () => t("saturn.go"), actions.toSaturn, false)] : []),
    ],
    spawn: new Vector3(0, 0, 12),
    spawnYaw: Math.PI,
    sky: 0xd98258,
    fog: [45, 135],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      rocket.fade(dt, player, camera);
      home.children[0].rotation.z = time;
      sky.position.set(camera.x, 0, camera.z); // as far away wherever you walk
      for (const n of npcs) n.update(dt, player);
      for (const r of robots) r.update(dt, player);
      drone.update(dt);
      saucer?.update(dt);
      drizzle.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      drizzle.mesh.dispose();
      sky.removeFromParent();
      disposeAll(sky);
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
