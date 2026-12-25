// The moon: the place after Earth's 10 levels. Black sky, stars and the Earth above, craters, crystals, a
// rocket and its crew, and the Tower again, with its own levels. Jumps are long and slow here.

import { CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { disposeAll, planet, spaceSky } from "./space";
import { portal } from "./tower";
import { Rocket } from "./rocket";
import { buildTower, fadeTower, ShopKind, TOWER_RADIUS } from "./village";
import { box, seeded, sign, vary } from "./voxel";

export interface MoonActions {
  enterTower(): void;
  openShop(kind: ShopKind): void;
  /** the portal: any planet already visited */
  choosePlanet(): void;
  /** the rocket to Mars, once its levels are reached */
  toMars(): void;
  canGoToMars(): boolean;
}

export const MOON_RADIUS = 32;
/** Where the player comes down, facing the tower. */
export const MOON_LANDING = new Vector3(3, 0, 15);
const DUST = 0x8a86a6, PINK = 0xff3f9f, ORANGE = 0xff7d1a;
const PORTAL = { x: -13, z: 9 };

/** The same shops as in the village, in the moon base's own buildings. Their doors face the tower. */
export type BaseShop = { kind: ShopKind; x: number; z: number; color: number };
export const MOON_SHOPS: BaseShop[] = [
  { kind: "armory", x: -18, z: -2, color: ORANGE },
  { kind: "magic", x: -13, z: -16, color: 0x9b6bff },
  { kind: "heal", x: 13, z: -15, color: 0xff4a5a },
  { kind: "skins", x: 19, z: -4, color: 0x3aa8ff },
  { kind: "gear", x: 18.5, z: 18, color: 0x3fd890 },
  { kind: "clothes", x: 7, z: -24, color: 0xffd23f },
];
export const shopYaw = (s: { x: number; z: number }): number => Math.atan2(-s.x, -s.z);

/** Where one stands coming out of a shop, and the way one faces. */
export function baseShopDoor(shops: BaseShop[], kind: ShopKind): { at: Vector3; yaw: number } {
  const s = shops.find((x) => x.kind === kind)!, yaw = shopYaw(s);
  return { at: new Vector3(s.x + Math.sin(yaw) * 6.5, 0, s.z + Math.cos(yaw) * 6.5), yaw };
}

/** Crew and moon people (green visitors among them), by Meebit token. */
const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName; suit: boolean }[] = [
  { token: 2000, x: 12.2, z: 9.4, yaw: -0.5, motion: "chat1", suit: true },
  { token: 4387, x: 11.4, z: 11.2, yaw: 2.6, motion: "chat2", suit: true },
  { token: 17091, x: -7.4, z: 13.2, yaw: 1.1, motion: "greet2", suit: true },
  { token: 10761, x: 3.4, z: -12.5, yaw: 0.5, motion: "idle4", suit: false },
];

/** the colours of a space suit: glass, collar, coat, pack, light, belt */
const SUITS = {
  moon: [0xcfe8ff, 0xe9ecf2, 0xf2f4f8, 0xc8ccd8, ORANGE, PINK],
  mars: [0xffc890, 0xe9ecf2, 0xc4552c, 0xf2cfa4, ORANGE, 0x43201a],
  saturn: [0xd8c8ff, 0xffe9b8, 0x5a3d9a, 0xe8b84a, 0x3affd8, 0x231a45],
  sun: [0xffe08a, 0xfff4d8, 0xff8a1a, 0xd8481a, 0xffffff, 0x5a1e08],
  meteor: [0xffb070, 0xa8a3ae, 0x4a4552, 0x26222b, 0xff5a10, 0x15121a],
};
/** A space suit with a round glass helmet and a pack on the back. */
export function dressAsAstronaut(rig: MeebitRig, place: keyof typeof SUITS = "moon"): void {
  const [visor, collar, main, pack, light, belt] = SUITS[place];
  const helmet = new Group();
  const glass = new Mesh(new SphereGeometry(0.42, 18, 14), new MeshStandardMaterial({ color: visor, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false }));
  glass.position.y = 0.16;
  helmet.add(glass);
  box(helmet, 0.6, 0.1, 0.56, collar, 0, -0.16, 0);
  rig.attach(helmet, "head", new Vector3(0, 0, 0.02));
  const coat = new Group();
  box(coat, 0.52, 0.5, 0.4, main, 0, 0.05, 0);
  box(coat, 0.42, 0.52, 0.22, pack, 0, 0.08, -0.3);
  box(coat, 0.2, 0.14, 0.05, light, 0, 0.1, 0.21, { emissive: light, glow: 0.6 });
  box(coat, 0.54, 0.08, 0.42, belt, 0, -0.16, 0);
  rig.attach(coat, "spine_03");
}

function rover(g: Group, x: number, z: number, yaw: number): void {
  const r = new Group();
  r.position.set(x, 0, z);
  r.rotation.y = yaw;
  box(r, 1.7, 0.35, 2.8, 0xe4e6ee, 0, 0.8, 0);
  for (const sx of [-1, 1]) {
    box(r, 0.6, 0.6, 0.5, 0x3a4a8a, sx * 0.4, 1.2, -0.3);
    for (const dz of [-1, 0, 1]) box(r, 0.35, 0.7, 0.7, 0x3a3c48, sx * 0.95, 0.38, dz);
  }
  box(r, 0.1, 1.5, 0.1, 0x8a90a4, 0.5, 1.7, -1.1);
  box(r, 0.9, 0.15, 0.9, 0xf4f5f9, 0.5, 2.5, -1.1);
  box(r, 0.2, 0.2, 0.2, ORANGE, 0.5, 2.7, -1.1, { emissive: ORANGE, glow: 1.4 });
  box(r, 1.5, 0.25, 0.1, 0xffe9a8, 0, 0.85, 1.43, { emissive: 0xffd27a, glow: 1.2 });
  g.add(r);
}

/** A shop's shape on the ground. Box colliders can't stand at an angle: circles fill it instead. */
export function shopColliders(s: BaseShop): Collider[] {
  const c = Math.cos(shopYaw(s)), n = Math.sin(shopYaw(s));
  return [[0, 0, 2.7], [-1.75, -1.2, 1.6], [1.75, -1.2, 1.6], [-1.75, 1.2, 1.6], [1.75, 1.2, 1.6]]
    .map(([u, v, r]) => ({ kind: "circle", x: s.x + u * c + v * n, z: s.z - u * n + v * c, r }));
}

const LUNAR_BASE = { wall: 0xe9ebf2, edge: 0x8a90a4, dome: 0xbfe4ff, door: 0x2a1e4a, sign: ["#1a1030", "#ffd6ec"] };
/** A module of a space base: white walls, a coloured stripe, a glass dome with a light in it, and an airlock. */
export function module(parent: Group, s: BaseShop, style = LUNAR_BASE): void {
  const g = new Group(), WHITE = style.wall, GREY = style.edge;
  g.position.set(s.x, 0, s.z);
  g.rotation.y = shopYaw(s);
  box(g, 6.4, 0.5, 5.4, GREY, 0, 0.25, 0);
  box(g, 6, 2.9, 5, WHITE, 0, 1.95, 0);
  box(g, 6.12, 0.3, 5.12, s.color, 0, 3.05, 0, { emissive: s.color, glow: 0.5 });
  box(g, 6.3, 0.3, 5.3, GREY, 0, 3.5, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.5, 3.4, 0.5, GREY, sx * 2.95, 1.7, sz * 2.45);
  const dome = new Mesh(new SphereGeometry(1.75, 20, 10, 0, 6.2832, 0, Math.PI / 2), new MeshStandardMaterial({ color: style.dome, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  dome.position.y = 3.65;
  g.add(dome);
  box(g, 0.7, 0.9, 0.7, s.color, 0, 4.1, 0, { emissive: s.color, glow: 1.4, shadow: false });
  // The airlock, open and lit.
  box(g, 2.5, 2.75, 0.7, GREY, 0, 1.37, 2.65);
  box(g, 1.7, 2.2, 0.1, style.door, 0, 1.12, 3.0, { emissive: s.color, glow: 0.55 });
  for (const sx of [-1, 1]) {
    box(g, 0.16, 2.4, 0.14, s.color, sx * 0.98, 1.2, 3.02, { emissive: s.color, glow: 1.6, shadow: false });
    box(g, 1.1, 0.8, 0.1, 0x7ad8ff, sx * 2.05, 1.9, 2.53, { emissive: 0x3aa8e8, glow: 0.8 });
  }
  box(g, 2.2, 0.06, 1.1, s.color, 0, 0.05, 3.6, { emissive: s.color, glow: 0.8, shadow: false });
  // An antenna, and a solar panel on the side.
  box(g, 0.1, 1.8, 0.1, GREY, -2.4, 4.5, -1.8);
  box(g, 0.24, 0.24, 0.24, s.color, -2.4, 5.45, -1.8, { emissive: s.color, glow: 1.6, shadow: false });
  box(g, 1.7, 0.1, 1.3, 0x2f3f96, 2.1, 3.95, -1.6).rotation.x = 0.5;
  const name = sign(t(`sign.${s.kind}` as Key), 3.4, style.sign[0], style.sign[1]);
  name.position.set(0, 4.0, 2.72);
  g.add(name);
  parent.add(g);
}

/** `launch`: the rocket stands right in front of the Tower, for its film. */
export function buildMoon(actions: MoonActions, launch = false): Area {
  const group = new Group();
  const colliders: Collider[] = [];
  const rand = seeded(11);
  const soil = (c: number, r: number, y: number) => {
    const m = new Mesh(new CircleGeometry(r, 64), new MeshStandardMaterial({ color: c, roughness: 1, emissive: 0x4a1a5a, emissiveIntensity: 0.3 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    group.add(m);
  };
  soil(DUST, 95, 0);
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.283, r = 6 + rand() * 40;
    box(group, 0.5 + rand() * 1.1, 0.04, 0.5 + rand() * 1.1, vary(DUST, 0.16, rand), Math.cos(a) * r, 0.02, Math.sin(a) * r, { shadow: false });
  }

  const tower = buildTower(group, "moon");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Craters: a dark hollow in a ring of blocks low enough to be walked round.
  const crater = (x: number, z: number, r: number, solid: boolean) => {
    const pit = new Mesh(new CircleGeometry(r, 26), new MeshStandardMaterial({ color: 0x4c4868, roughness: 1 }));
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(x, 0.06, z);
    pit.receiveShadow = true;
    group.add(pit);
    const n = Math.round(r * 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, h = 0.25 + rand() * 0.35;
      const b = box(group, 1.05, h, 0.95, vary(0xa8a4c4, 0.14, rand), x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r);
      b.rotation.y = -a;
    }
    if (solid) colliders.push({ kind: "circle", x, z, r: r + 0.5 });
  };
  for (const [x, z, r] of [[-25, -10, 2.6], [23, -18, 2.6], [26, 4, 2.4], [-3, -24, 2.6], [-22, 18, 2.8], [6, 26, 2.2]]) crater(x, z, r, true);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + rand() * 0.4, r = MOON_RADIUS + 8 + rand() * 24;
    crater(Math.cos(a) * r, Math.sin(a) * r, 3 + rand() * 4, false);
  }
  // Rocks round the edge, and hills behind them.
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * 6.283, r = MOON_RADIUS + 1.2 + rand() * 1.4, s = 0.6 + rand() * 1.0;
    const b = box(group, s * 1.2, s, s, vary(0x6e6a8c, 0.2, rand), Math.cos(a) * r, s * 0.4, Math.sin(a) * r);
    b.rotation.y = rand() * 3;
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + rand() * 0.2, r = 78 + rand() * 12, w = 10 + rand() * 9;
    for (let k = 0, h = 1.4 + rand() * 2.6; k < 3; k++) box(group, w * (1 - k * 0.3), h, w * (1 - k * 0.3), vary(0x524c74, 0.12, rand), Math.cos(a) * r, h * (0.5 + k * 0.8), Math.sin(a) * r, { shadow: false });
  }
  // Glowing crystals, pink and orange like the vortex.
  for (const [x, z, s] of [[-6.8, 6.6, 0.8], [6.8, 6.6, 0.8], [-20, -17, 1.5], [26, -9, 1.3], [-25, 6, 1.4], [11.5, 26, 1.2], [-14, 23, 1.1], [1, -17, 1.4], [27, 12, 1.1], [-4, 26, 1]]) {
    for (let i = 0; i < 5; i++) {
      const c = i % 2 ? ORANGE : PINK, h = s * (0.9 + rand() * 1.5);
      const b = box(group, 0.34 * s, h, 0.34 * s, c, x + (rand() - 0.5) * s, h * 0.42, z + (rand() - 0.5) * s, { emissive: c, glow: 0.55, shadow: false });
      b.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    colliders.push({ kind: "circle", x, z, r: 0.55 * s + 0.25 });
  }
  rover(group, 8.5, 17.5, -0.7);
  colliders.push({ kind: "circle", x: 8.5, z: 17.5, r: 1.6 });
  // A flag with a monster's face, planted where the first ones landed.
  box(group, 0.1, 3.2, 0.1, 0xe4e6ee, -3.6, 1.6, 17);
  box(group, 1.7, 1.1, 0.07, PINK, -2.7, 2.6, 17);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, -2.7 + dx, 2.6 + dy, 17, { shadow: false });
  }
  colliders.push({ kind: "circle", x: -3.6, z: 17, r: 0.25 });
  // And a small French flag, off to the side by the rocks: blue by the pole.
  box(group, 0.28, 0.14, 0.28, 0x8a90a4, -19, 0.07, 11.5);
  box(group, 0.07, 2.2, 0.07, 0xe4e6ee, -19, 1.1, 11.5);
  for (const [i, c] of [0x1a3fb8, 0xffffff, 0xe8202e].entries()) box(group, 0.32, 0.64, 0.05, c, -18.8 + i * 0.32, 1.85, 11.5);
  colliders.push({ kind: "circle", x: -19, z: 11.5, r: 0.25 });

  for (const s of MOON_SHOPS) {
    module(group, s);
    colliders.push(...shopColliders(s));
  }

  mergeStatic(group);

  const rocket = launch ? new Rocket(group, 0, 21.5, Math.PI, PINK) : new Rocket(group, 15.5, 7, Math.atan2(-15.5, 7), PINK);
  colliders.push(...rocket.colliders().slice(0, 1)); // its ramp is up
  const boarding = rocket.at(0, 0, 3.4);

  const home = portal(0x4aa8ff, 1.5);
  home.position.set(PORTAL.x, 0, PORTAL.z);
  home.rotation.y = Math.atan2(-PORTAL.x, 14 - PORTAL.z);
  const homeSign = sign(t("sign.planets"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);

  const space = new Group();
  space.add(spaceSky(170));
  const earth = planet("earth", 15, false);
  earth.position.set(-52, 62, -118);
  space.add(earth);
  const halo = new Mesh(new CircleGeometry(17.5, 40), new MeshBasicMaterial({ color: new Color(0x6ab8ff), transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
  halo.position.copy(earth.position).multiplyScalar(1.03);
  halo.lookAt(0, 0, 0);
  space.add(halo);
  group.add(space);

  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, c.suit ? dressAsAstronaut : undefined);
  });

  const at = (x: number, z: number, r: number, label: () => string, action: () => void): Interactable => ({ x, z, r, get label() { return label(); }, action, auto: true });
  let time = 0;
  return {
    kind: "moon",
    get name() {
      return t("moon.name");
    },
    group, colliders, rocket,
    bound: MOON_RADIUS,
    gravity: 0.35,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      ...MOON_SHOPS.map((s) => Object.assign(at(s.x + Math.sin(shopYaw(s)) * 3.3, s.z + Math.cos(shopYaw(s)) * 3.3, 1, () => t(`prompt.${s.kind}` as Key), () => actions.openShop(s.kind)), { goal: s.kind })),
      at(PORTAL.x, PORTAL.z, 1.2, () => t("prompt.planets"), actions.choosePlanet),
      { x: boarding.x, z: boarding.z, r: 1.9, get label() { return t("mars.go"); }, action: actions.toMars, enabled: actions.canGoToMars },
    ],
    spawn: MOON_LANDING.clone(),
    spawnYaw: 0,
    sky: 0x120a1e,
    fog: [60, 150],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      rocket.fade(dt, player, camera);
      home.children[0].rotation.z = time;
      earth.rotation.y = time * 0.02;
      space.position.set(camera.x, 0, camera.z); // as far away wherever you walk
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      space.removeFromParent();
      disposeAll(space);
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
