// Saturn: the place after Mars's 10 levels. Golden clouds under the feet, the great ring across the sky, floating
// islands, and the aliens who live there: the Tower wears a ring of its own.

import { BoxGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Vector3, Color } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { BaseShop, dressAsAstronaut, module, shopColliders, shopYaw } from "./moon";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { Platform } from "./platform";
import { Alien, Saucer } from "./saucer";
import { disposeAll, planet, planetRing, spaceSky } from "./space";
import { portal } from "./tower";
import { buildTower, fadeTower, ShopKind, TOWER_RADIUS } from "./village";
import { box, seeded, sign, vary } from "./voxel";

export interface SaturnActions {
  enterTower(): void;
  openShop(kind: ShopKind): void;
  /** the portal: any planet already visited */
  choosePlanet(): void;
  backToMars(): void;
  /** once Saturn is beaten */
  toSun: (() => void) | null;
  /** up to the race track, on the ring */
  toRing(): void;
}

const RADIUS = 32;
const CLOUD = 0xf7b23e, PALE = 0xffe39a, VIOLET = 0x5a3d9a, TEAL = 0x3affd8, PINK = 0xff7ad8;
const SAUCER = { x: 8, z: 18 };
/** The way up to the races on the ring. */
export const RING_GATE = { x: 17.5, z: 17.5, yaw: -1.98 };
/** Where the platform to the Sun comes down. */
const PLATFORM = { x: -1.5, z: 26 };
const PORTAL = { x: -7, z: 20 };

export const SATURN_SHOPS: BaseShop[] = [
  { kind: "armory", x: -18.5, z: 3, color: 0xffa02a },
  { kind: "magic", x: -15, z: -13, color: 0xb07aff },
  { kind: "heal", x: 0, z: -21, color: 0xff5a7a },
  { kind: "gear", x: 15, z: -13, color: 0x3affa0 },
  { kind: "skins", x: 18.5, z: 3, color: 0x4aa8ff },
  { kind: "clothes", x: -19, z: 18, color: PINK },
];
const GOLDEN_BASE = { wall: 0xf6e4b8, edge: 0x5a4488, dome: 0xd8c8ff, door: 0x1e1440, sign: ["#24164a", "#ffeec0"] };

const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName }[] = [
  { token: 17128, x: -9.6, z: 8.6, yaw: 0.8, motion: "chat1" },
  { token: 7487, x: -8.2, z: 9.8, yaw: 3.7, motion: "chat2" },
  { token: 11219, x: 15.6, z: 10.4, yaw: -1.2, motion: "greet2" },
];
/** The aliens who live here (those of the saucer leave again after each trip). */
const LOCALS: { x: number; z: number; yaw: number; skin: number; suit: number }[] = [
  { x: -8.4, z: -8.6, yaw: 2.4, skin: 0xa8e84a, suit: 0x2a7ab8 },
  { x: 8.6, z: -8.2, yaw: -2.4, skin: 0x5ae078, suit: 0xc87a1a },
  { x: -10.4, z: 21.4, yaw: 1.2, skin: 0x7ae04a, suit: 0x2a9a80 },
];

/** Blocks going round and round in one flat ring: the Tower's own, up in the air. */
class Belt {
  readonly mesh: InstancedMesh;
  private time = 0;
  constructor(parent: Group, private readonly rocks: { r: number; y: number; a: number; s: number }[], private readonly height: number) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.6, emissive: 0x6a3a8a, emissiveIntensity: 0.25 }), rocks.length);
    const c = new Color(), colors = [PALE, 0xe8b8d8, 0xc8a0e8, 0xfff4d8, CLOUD];
    rocks.forEach((_, i) => this.mesh.setColorAt(i, c.set(colors[i % colors.length])));
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(dt: number): void {
    this.time += dt;
    const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0);
    this.rocks.forEach((o, i) => {
      const a = o.a + this.time * (1.6 / o.r);
      p.set(Math.cos(a) * o.r, this.height + o.y + Math.cos(a) * o.r * 0.16, Math.sin(a) * o.r); // it leans, like Saturn's
      this.mesh.setMatrixAt(i, m.compose(p, q.setFromAxisAngle(up, -a), s.set(o.s, o.s * 0.5, o.s * 1.3)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The six-sided storm of Saturn's pole, laid out in light round the Tower. */
function hexagon(group: Group, r: number, color: number, glow: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6, b = a + Math.PI / 6 * 2, x = (Math.cos(a) + Math.cos(b)) / 2, z = (Math.sin(a) + Math.sin(b)) / 2;
    box(group, r + 0.2, 0.05, 0.3, color, x * r, 0.05, z * r, { emissive: color, glow, shadow: false }).rotation.y = -Math.atan2(Math.sin(b) - Math.sin(a), Math.cos(b) - Math.cos(a));
  }
}

export function buildSaturn(actions: SaturnActions): Area {
  const group = new Group(), colliders: Collider[] = [], rand = seeded(34);
  const disc = (x: number, y: number, z: number, r: number, m: MeshStandardMaterial) => {
    const d = new Mesh(new CircleGeometry(r, r > 50 ? 64 : 28), m);
    d.rotation.x = -Math.PI / 2;
    d.position.set(x, y, z);
    d.receiveShadow = true;
    group.add(d);
  };
  disc(0, 0, 0, 120, new MeshStandardMaterial({ color: CLOUD, roughness: 1, emissive: 0xc86a10, emissiveIntensity: 0.32 }));
  // Bands of cloud, as seen from space, all running the same way.
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.283, r = 7 + rand() * 46, w = 1.4 + rand() * 4.2;
    box(group, w, 0.04, 0.3 + rand() * 0.5, [PALE, 0xffb86a, 0xffa8b0, 0xfff0c0, 0xf09a5a][i % 5], Math.cos(a) * r, 0.02, Math.sin(a) * r, { shadow: false, emissive: 0xb8703a, glow: 0.25 });
  }
  hexagon(group, 9.5, TEAL, 0.9);
  hexagon(group, 10.4, VIOLET, 0.5);

  const tower = buildTower(group, "saturn");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Puffs of cloud standing up from the ground.
  const puff = (x: number, z: number, s: number, shadow = true) => {
    for (const [dx, dy, dz, k] of [[0, 0.3, 0, 1], [0.7, 0.2, 0.15, 0.7], [-0.65, 0.22, -0.1, 0.75], [0.1, 0.72, 0, 0.62], [0.05, 0.2, 0.55, 0.65]]) {
      box(group, s * k * 1.2, s * k * 0.8, s * k, vary(k === 1 ? PALE : dy > 0.5 ? 0xffd0d8 : 0xfff0c8, 0.05, rand), x + dx * s, dy * s, z + dz * s, { shadow, emissive: 0xc87838, glow: 0.3 });
    }
  };
  for (const [x, z, s] of [[-26, -4, 2.2], [27, -7, 2.3], [25, 14, 2], [-27, 11, 2], [-7, -28, 2], [9, -28.5, 2.2], [18, 24, 2.1], [-9, 29, 1.8]]) {
    puff(x, z, s);
    colliders.push({ kind: "circle", x, z, r: s * 1.15 });
  }
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * 6.283;
    puff(Math.cos(a) * (RADIUS + 2 + rand() * 1.5), Math.sin(a) * (RADIUS + 2 + rand() * 1.5), 1 + rand() * 1.1, false);
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * 6.283 + rand() * 0.2, r = 62 + rand() * 26;
    puff(Math.cos(a) * r, Math.sin(a) * r, 8 + rand() * 9, false);
  }
  // Pieces of the ring that fell here: ice in every colour of the sky.
  for (const [x, z, s] of [[7.4, 7.6, 0.8], [-7.4, 7.6, 0.8], [24, -19, 1.4], [-24, -18, 1.5], [-25, 25, 1.2], [26, 21, 1.2], [6, -14.5, 0.9], [-6, -14.5, 0.9], [8.5, 27.5, 1]]) {
    for (let i = 0; i < 5; i++) {
      const c = [TEAL, PINK, 0xb07aff][i % 3], h = s * (0.9 + rand() * 1.5);
      box(group, 0.34 * s, h, 0.34 * s, c, x + (rand() - 0.5) * s, h * 0.42, z + (rand() - 0.5) * s, { emissive: c, glow: 0.5, shadow: false }).rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    colliders.push({ kind: "circle", x, z, r: 0.55 * s + 0.25 });
  }

  // Where the platform to the Sun lands, once it can come: a small sun on the ground.
  if (actions.toSun) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = i % 2 ? 2.75 : 2.6;
    box(group, i % 2 ? 0.5 : 0.8, 0.06, 0.24, i % 2 ? 0xff8a1a : 0xffe45a, PLATFORM.x + Math.cos(a) * r, 0.09, PLATFORM.z + Math.sin(a) * r, { shadow: false, emissive: 0xffa81a, glow: 1 }).rotation.y = -a;
  }
  // Where the saucer lands: a circle drawn in the clouds.
  disc(SAUCER.x, 0.065, SAUCER.z, 2.6, new MeshStandardMaterial({ color: 0x3a2c60, roughness: 1 }));
  for (const [r, c, n] of [[2.6, TEAL, 18], [1.5, PINK, 10]] as const) for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    box(group, 0.36, 0.1, 0.16, c, SAUCER.x + Math.cos(a) * r, 0.09, SAUCER.z + Math.sin(a) * r, { emissive: c, glow: 1.2, shadow: false }).rotation.y = -a + Math.PI / 2;
  }

  // The monster's flag, planted here too.
  box(group, 0.1, 3.2, 0.1, 0xe4e6ee, 3.6, 1.6, 23.6);
  box(group, 1.7, 1.1, 0.07, VIOLET, 4.5, 2.6, 23.6);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, 4.5 + dx, 2.6 + dy, 23.6, { shadow: false });
  }
  colliders.push({ kind: "circle", x: 3.6, z: 23.6, r: 0.25 });

  for (const s of SATURN_SHOPS) {
    module(group, s, GOLDEN_BASE);
    colliders.push(...shopColliders(s));
  }

  // Islands in the air, each going up and down in its own time.
  const isles: { o: Object3D; y: number; k: number }[] = [];
  for (const [x, y, z, s] of [[-11, 7.5, -21, 1.3], [22, 9, -21, 1.8], [-25, 10, 20, 1.7], [27, 7.5, 9, 1.4], [-29, 8, -12, 1.6], [13, 10.5, 29, 1.7], [-14, 12, 31, 1.5]]) {
    const g = new Group();
    box(g, 2.4 * s, 0.5 * s, 2 * s, 0xf0cc80, 0, 0, 0);
    box(g, 1.7 * s, 0.6 * s, 1.4 * s, 0x8a6ab8, 0, -0.5 * s, 0);
    box(g, 0.9 * s, 0.6 * s, 0.8 * s, VIOLET, 0.1 * s, -1.0 * s, 0);
    for (let i = 0; i < 4; i++) {
      const c = i % 2 ? TEAL : PINK, h = s * (0.5 + rand() * 0.9);
      box(g, 0.24 * s, h, 0.24 * s, c, (rand() - 0.5) * 1.6 * s, 0.25 * s + h * 0.4, (rand() - 0.5) * 1.2 * s, { emissive: c, glow: 0.8, shadow: false }).rotation.z = (rand() - 0.5) * 0.5;
    }
    mergeStatic(g);
    g.position.set(x, y, z);
    isles.push({ o: g, y, k: rand() * 6 });
  }
  mergeStatic(group);
  group.add(...isles.map((i) => i.o));

  const rocks = Array.from({ length: 110 }, () => ({ r: 8.2 + rand() * 2.6, y: (rand() - 0.5) * 0.35, a: rand() * 6.283, s: 0.22 + rand() * 0.42 }));
  const belt = new Belt(group, rocks, 11);

  const saucer = new Saucer(group, SAUCER.x, SAUCER.z, Math.atan2(-SAUCER.x, 9 - SAUCER.z));
  const platform = actions.toSun ? new Platform(group, PLATFORM.x, PLATFORM.z, Math.PI) : undefined;
  if (platform) platform.away = true;
  saucer.away = true; // it comes when called

  const home = portal(0x4aa8ff, 1.5);
  home.position.set(PORTAL.x, 0, PORTAL.z);
  home.rotation.y = Math.atan2(-PORTAL.x, 9 - PORTAL.z);
  const homeSign = sign(t("sign.planets"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);

  // The sky: stars, two moons, and the ring, from one horizon to the other.
  const sky = new Group();
  sky.add(spaceSky(420, 0.28));
  // One arch low behind the Tower, where the eye goes, and the same ring closing the circle behind the player.
  for (const [z, turn] of [[-170, 0.16], [190, -0.12]]) {
    const ring = planetRing(150, 232, 160);
    ring.position.set(z < 0 ? -30 : 30, -128, z);
    ring.rotation.set(0, 0, turn);
    sky.add(ring);
  }
  for (const [kind, r, x, y, z] of [["moon", 13, -120, 74, -170], ["moon", 6, 92, 112, -190]] as const) {
    const m = planet(kind, r, false);
    (m.material as MeshBasicMaterial).color.set(r > 8 ? 0xffd8a8 : 0xc8b0ff);
    m.position.set(x, y, z);
    sky.add(m);
  }
  group.add(sky);

  const gate = portal(0xffb52e, 1.5);
  gate.position.set(RING_GATE.x, 0, RING_GATE.z);
  gate.rotation.y = RING_GATE.yaw;
  const gateSign = sign(t("sign.race"), 3, "#24164a", "#ffeec0");
  gateSign.position.set(0, 4.7, 0);
  gate.add(gateSign);
  group.add(gate);

  const suit = (rig: MeebitRig) => dressAsAstronaut(rig, "saturn");
  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, suit);
  });
  const locals = LOCALS.map((a) => {
    colliders.push({ kind: "circle", x: a.x, z: a.z, r: 0.4 });
    return new Alien(group, a.x, a.z, a.yaw, a.skin, a.suit);
  });

  const at = (x: number, z: number, r: number, label: () => string, action: () => void, auto = true): Interactable => ({ x, z, r, get label() { return label(); }, action, auto });
  let time = 0;
  return {
    kind: "saturn",
    get name() {
      return t("saturn.name");
    },
    group, colliders, saucer, platform,
    bound: RADIUS,
    gravity: 0.7,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      ...SATURN_SHOPS.map((s) => Object.assign(at(s.x + Math.sin(shopYaw(s)) * 3.3, s.z + Math.cos(shopYaw(s)) * 3.3, 1, () => t(`prompt.${s.kind}` as Key), () => actions.openShop(s.kind)), { goal: s.kind })),
      at(PORTAL.x, PORTAL.z, 1.2, () => t("prompt.planets"), actions.choosePlanet),
      Object.assign(at(RING_GATE.x, RING_GATE.z, 1.2, () => t("race.goto"), actions.toRing), { goal: "ring" }),
      at(SAUCER.x, SAUCER.z, 1.7, () => t("saturn.leave"), actions.backToMars, false),
      ...(actions.toSun ? [at(PLATFORM.x, PLATFORM.z, 3.2, () => t("sun.go"), actions.toSun, false)] : []),
    ],
    spawn: new Vector3(0, 0, 12),
    spawnYaw: Math.PI,
    sky: 0x4a3f86,
    fog: [48, 150],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      home.children[0].rotation.z = time;
      sky.position.set(camera.x, 0, camera.z);
      for (const i of isles) i.o.position.y = i.y + Math.sin(time * 0.7 + i.k) * 0.5;
      for (const n of npcs) n.update(dt, player);
      for (const a of locals) a.update(dt, player);
      belt.update(dt);
      saucer.update(dt);
      platform?.update(dt);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      belt.mesh.dispose();
      sky.removeFromParent();
      disposeAll(sky);
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
