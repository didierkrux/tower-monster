import {
  CircleGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3,
} from "three";
import type { MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import { boxCollider, Collider } from "./physics";
import type { TrainingKind } from "./training";
import { bareTree, christmasTree, currentSeason, dressAsSanta, FairyLights, fir, sleigh, snowman, Snowfall, wearSantaHat } from "./season";
import { box, seeded, sign, vary } from "./voxel";

export type ShopKind = "armory" | "magic" | "heal" | "skins" | "gear" | "clothes";

export interface VillageActions {
  openShop(kind: ShopKind): void;
  enterTraining?(kind: TrainingKind): void;
  enterTower(): void;
}

interface ShopDef {
  kind: ShopKind;
  x: number;
  z: number;
  /** 0: door faces +Z, PI/2: door faces +X, -PI/2: door faces -X, PI: door faces -Z */
  yaw: number;
  wall: number;
  roof: number;
}

const R90 = Math.PI / 2;

const SHOPS: ShopDef[] = [
  { kind: "armory", x: -17, z: 3, yaw: R90, wall: 0x9a948a, roof: 0xa8402e },
  { kind: "magic", x: -11, z: -15, yaw: 0, wall: 0x6c5a8e, roof: 0x3a2a6a },
  { kind: "heal", x: 11, z: -15, yaw: 0, wall: 0xf2ece0, roof: 0xd8434a },
  { kind: "skins", x: 17, z: 3, yaw: -R90, wall: 0xe8d8e8, roof: 0x3a6ab8 },
  // The fifth house, next to the armory: protections and useful things.
  { kind: "gear", x: -19.5, z: -6, yaw: R90, wall: 0xb89a6a, roof: 0x4a5a3a },
  // The sixth, next to the skins: clothes.
  { kind: "clothes", x: 19.5, z: -6, yaw: -R90, wall: 0xf4d6c0, roof: 0xff7a5a },
];

/** Where the villagers live: plain houses between the shops. */
const HOMES: { x: number; z: number; yaw: number }[] = [
  { x: -18, z: 12.5, yaw: R90 }, { x: 18, z: 12.5, yaw: -R90 },
  { x: -3.6, z: -20, yaw: 0 }, { x: 3.6, z: -20, yaw: 0 },
  { x: -9, z: 20.5, yaw: Math.PI }, { x: 9, z: 20.5, yaw: Math.PI },
  // The outer streets. Every house turns its door to the middle (colliders need quarter turns).
  { x: 0, z: 31, yaw: Math.PI }, { x: -14, z: 30.5, yaw: Math.PI }, { x: 14, z: 30.5, yaw: Math.PI },
  { x: -14, z: -30, yaw: 0 }, { x: -5, z: -31.5, yaw: 0 }, { x: 5, z: -31.5, yaw: 0 }, { x: 14, z: -30, yaw: 0 },
  { x: -31, z: -9, yaw: R90 }, { x: -32, z: 1, yaw: R90 }, { x: -31, z: 10.5, yaw: R90 }, { x: -27, z: -19, yaw: R90 }, { x: -26.5, z: 20, yaw: R90 },
  { x: 31, z: -9, yaw: -R90 }, { x: 32, z: 1, yaw: -R90 }, { x: 31, z: 10.5, yaw: -R90 }, { x: 27, z: -19, yaw: -R90 }, { x: 26.5, z: 20, yaw: -R90 },
];
/** Three of the homes are training rooms (by HOMES index); the others have no sign. */
const TRAINING_HOMES: Record<number, TrainingKind> = { 0: "archery", 1: "sword", 6: "spear" };

/** Where you come back out of a training room: in front of its door. */
export function trainingDoor(kind: TrainingKind): { at: Vector3; yaw: number } {
  const i = Number(Object.keys(TRAINING_HOMES).find((k) => TRAINING_HOMES[Number(k)] === kind));
  const h = HOMES[i];
  return { at: homePoint(h, -0.8, 4.2), yaw: h.yaw };
}

/** A point given in a home's own frame (door side is +Z), in the village. */
function homePoint(h: { x: number; z: number; yaw: number }, lx: number, lz: number): Vector3 {
  const c = Math.cos(h.yaw), s = Math.sin(h.yaw);
  return new Vector3(h.x + lx * c + lz * s, 0, h.z - lx * s + lz * c);
}

const HOME_COLORS: [number, number][] = [
  [0xe8d2a8, 0x8a4a2e], [0xcfe0e8, 0x3a5a7a], [0xf0d8d0, 0x6a3a5a], [0xd8e8c8, 0x4a6a3a],
  [0xe0c8a0, 0x5a3a2a], [0xf2e6c8, 0x2e6a6a], [0xd8cfe8, 0x5a4a8a], [0xe8e0d0, 0x9a5a2a],
];

/** Villagers standing about, by Meebit token. */
const VILLAGERS: { token: number; x: number; z: number; yaw: number; motion: MotionName }[] = [
  { token: 11, x: -8.2, z: 10.7, yaw: 1.82, motion: "chat1" },
  { token: 12, x: -6.6, z: 10.3, yaw: -1.33, motion: "chat2" },
  { token: 13, x: 8, z: -6.5, yaw: -0.6, motion: "idle4" },
  { token: 14, x: 12.5, z: 8.5, yaw: -2.2, motion: "idle2" },
  { token: 11136, x: -23.5, z: 13.5, yaw: 1.2, motion: "idle4" },
  { token: 17091, x: 5.2, z: 25.4, yaw: -1.9, motion: "chat1" },
  { token: 4387, x: 3.6, z: 24.9, yaw: 1.25, motion: "chat2" },
];

/** At Christmas: Santas, one by the sleigh, one by the big tree, one between the shops. */
const SANTAS: typeof VILLAGERS = [
  { token: 7000, x: 10.9, z: 15.6, yaw: -2.3, motion: "greet2" },
  { token: 15000, x: 3.6, z: 20.2, yaw: 3.0, motion: "idle2" },
  { token: 10, x: -13, z: -7.5, yaw: 1.2, motion: "chat3" },
];

const SNOW = 0xf7fbff;
/** Is snow lying on the roofs? Set by buildVillage. */
let snowy = false;

/** Fairy lights along the front and side eaves of a house (w x d, walls h high). */
function eaves(g: Group, lights: FairyLights, w: number, d: number, h: number): void {
  const x = w / 2 + 0.45, z = d / 2 + 0.47, y = h + 0.02;
  lights.string(g, new Vector3(-x, y, z), new Vector3(x, y, z), 12, 0.12);
  for (const s of [-1, 1]) lights.string(g, new Vector3(s * x, y, z), new Vector3(s * x, y, -z), 8, 0.12);
}

/** Where you come back out of a shop: a few steps in front of its door (room for the camera behind), facing away from it. */
export function shopDoor(kind: ShopKind): { at: Vector3; yaw: number } {
  const h = SHOPS.find((x) => x.kind === kind)!;
  return { at: new Vector3(h.x + Math.sin(h.yaw) * 6.5, 0, h.z + Math.cos(h.yaw) * 6.5), yaw: h.yaw };
}

export const VILLAGE_RADIUS = 38;
export const TOWER_RADIUS = 4.5;
/** Where the player lands after falling from the sky: right in front of the tower. */
export const LANDING = new Vector3(4, 0, 12);

export function buildVillage(actions: VillageActions): Area {
  const group = new Group();
  const colliders: Collider[] = [];
  const interactables: Interactable[] = [];
  const npcs: Npc[] = [];
  const rand = seeded(7);
  const xmas = currentSeason() === "christmas";
  snowy = xmas;
  const lights = xmas ? new FairyLights() : null;

  // Ground: grass all around, the village plaza in a big circle.
  const grass = new Mesh(new CircleGeometry(90, 64), new MeshStandardMaterial({ color: xmas ? 0xf2f6fb : 0x86b45e, roughness: 1, ...(xmas ? { emissive: 0xbcd0e8, emissiveIntensity: 0.28 } : {}) }));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);
  const plaza = new Mesh(new CircleGeometry(VILLAGE_RADIUS + 1, 64), new MeshStandardMaterial({ color: xmas ? 0xeef3fa : 0xd9c49a, roughness: 1, ...(xmas ? { emissive: 0xbcd0e8, emissiveIntensity: 0.28 } : {}) }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.01;
  plaza.receiveShadow = true;
  group.add(plaza);
  for (let i = 0; i < 320; i++) {
    const a = rand() * Math.PI * 2, r = 6 + rand() * (VILLAGE_RADIUS - 6);
    box(group, 0.6 + rand() * 0.6, 0.04, 0.6 + rand() * 0.6, vary(xmas ? 0xcdd5df : 0xc4ae84, 0.15, rand), Math.cos(a) * r, 0.03, Math.sin(a) * r, { shadow: false });
  }

  // Fence round the village.
  const posts = 118;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const r = VILLAGE_RADIUS + 0.6;
    box(group, 0.22, 1.0, 0.22, 0x7a5530, Math.cos(a) * r, 0.5, Math.sin(a) * r);
    if (xmas) box(group, 0.3, 0.12, 0.3, SNOW, Math.cos(a) * r, 1.05, Math.sin(a) * r, { shadow: false });
    const a2 = ((i + 0.5) / posts) * Math.PI * 2;
    const rail = box(group, 0.1, 0.12, (2 * Math.PI * r) / posts, 0x8a6538, Math.cos(a2) * r, 0.75, Math.sin(a2) * r);
    rail.rotation.y = -a2;
  }

  // The tower.
  const tower = buildTower(group, xmas ? "christmas" : "");
  colliders.push({ kind: "box", minX: -TOWER_RADIUS - 0.7, maxX: TOWER_RADIUS + 0.7, minZ: -TOWER_RADIUS - 0.7, maxZ: TOWER_RADIUS + 0.7 });
  interactables.push({ x: 0, z: TOWER_RADIUS + 1.3, r: 1.1, label: "", action: actions.enterTower, auto: true, goal: "tower" });
  Object.defineProperty(interactables[0], "label", { get: () => t("prompt.tower") });

  // Shops.
  for (const h of SHOPS) {
    const house = buildShop(group, h, rand);
    if (lights) eaves(house, lights, 6, 5, 3.6);
    colliders.push(boxCollider(h.x, h.z, 6.4, 5.4, h.yaw));
    const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    // Walking up to the door is enough to go in.
    const it: Interactable = { x: h.x + fx * 3.3, z: h.z + fz * 3.3, r: 1.0, label: "", action: () => actions.openShop(h.kind), auto: true, goal: h.kind };
    Object.defineProperty(it, "label", { get: () => t(`prompt.${h.kind}` as Key) });
    interactables.push(it);
  }

  // Homes.
  HOMES.forEach((h, i) => {
    const [wall, roof] = HOME_COLORS[i % HOME_COLORS.length];
    const g = buildHome(group, h.x, h.z, h.yaw, wall, roof, rand);
    colliders.push(boxCollider(h.x, h.z, 4.8, 4.2, h.yaw));
    if (lights && i % 2 === 0) eaves(g, lights, 4.6, 4, 2.75);
    const tk = TRAINING_HOMES[i];
    if (tk && actions.enterTraining) {
      const plate = sign(t(`train.${tk}`).toUpperCase(), 2.6, "#5a1a1a", "#ffe58a");
      plate.position.set(0, 2.45, 2.09);
      plate.scale.setScalar(0.85);
      g.add(plate);
      box(g, 1.2, 0.05, 0.4, 0xffd23f, -0.8, 0.03, 2.4, { emissive: 0xffb020, glow: 1.2, shadow: false });
      const d = homePoint(h, -0.8, 2.6);
      const it: Interactable = { x: d.x, z: d.z, r: 0.9, label: "", action: () => actions.enterTraining!(tk), auto: true };
      Object.defineProperty(it, "label", { get: () => t(`train.${tk}`) });
      interactables.push(it);
    }
  });

  // A well in the plaza, benches, lanterns, flowers.
  box(group, 2.2, 0.9, 2.2, 0x8a8a8a, -7, 0.45, 12.5);
  box(group, 1.6, 0.1, 1.6, 0x3a6ab8, -7, 0.92, 12.5, { emissive: 0x2a4a8a, glow: 0.3 });
  for (const s of [-1, 1]) box(group, 0.2, 1.6, 0.2, 0x6b4a2b, -7 + s * 0.9, 1.6, 12.5);
  box(group, 2.4, 0.5, 1.4, 0xa8402e, -7, 2.6, 12.5);
  colliders.push({ kind: "circle", x: -7, z: 12.5, r: 1.3 });
  for (const [x, z, yaw] of [[6.5, 13, 0], [10, -9, R90], [-10, -9, R90], [0, 15.5, 0]] as const) {
    const b = new Group();
    b.position.set(x, 0, z);
    b.rotation.y = yaw;
    box(b, 2.2, 0.15, 0.6, 0x8a6538, 0, 0.5, 0);
    box(b, 2.2, 0.5, 0.12, 0x8a6538, 0, 0.8, -0.26);
    for (const s of [-1, 1]) box(b, 0.15, 0.5, 0.5, 0x5a3b22, s * 0.9, 0.25, 0);
    group.add(b);
    colliders.push(boxCollider(x, z, 2.2, 0.7, yaw));
  }
  for (const [x, z] of [[-6, 8.5], [6, 8.5], [-9, -4], [9, -4], [-4, -10], [4, -10], [-14, 8], [14, -9], [-25, 5.5], [25, 5.5], [-24, -13], [24, -13], [-6.5, 27], [8.5, 27], [-9.5, -26], [9.5, -26]]) {
    box(group, 0.15, 2.4, 0.15, 0x3a3a3a, x, 1.2, z);
    box(group, 0.4, 0.4, 0.4, 0xffd27a, x, 2.5, z, { emissive: 0xffb347, glow: 1.5 });
    colliders.push({ kind: "circle", x, z, r: 0.25 });
  }
  for (let i = 0; i < (xmas ? 0 : 150); i++) {
    const a = rand() * Math.PI * 2, r = 7 + rand() * (VILLAGE_RADIUS - 8);
    const c = [0xff6b8a, 0xffe066, 0xffffff, 0x9b7bff][Math.floor(rand() * 4)];
    box(group, 0.14, 0.14, 0.14, c, Math.cos(a) * r, 0.1, Math.sin(a) * r, { shadow: false });
  }
  // A pond with lily pads, and a vegetable garden.
  const pond = new Mesh(new CircleGeometry(2.8, 28), new MeshStandardMaterial({ color: xmas ? 0xcfeaf8 : 0x3f8fd0, roughness: 0.25, emissive: xmas ? 0x3a6a8a : 0x1a4a7a, emissiveIntensity: 0.35 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(20.5, 0.09, -25);
  group.add(pond);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    box(group, 0.8, 0.3 + rand() * 0.2, 0.7, vary(0x9a9a94, 0.2, rand), 20.5 + Math.cos(a) * 2.9, 0.15, -25 + Math.sin(a) * 2.9);
  }
  if (!xmas) for (const [x, z] of [[19.6, -25.8], [21.4, -24.4], [20.9, -26.3]]) box(group, 0.5, 0.04, 0.5, 0x4fa04a, x, 0.13, z, { shadow: false });
  colliders.push({ kind: "circle", x: 20.5, z: -25, r: 3.2 });
  for (let row = 0; row < 4; row++) {
    if (xmas) box(group, 5.1, 0.06, 0.4, SNOW, -20.5, 0.18, -26.6 + row * 1.2, { shadow: false });
    box(group, 5, 0.16, 0.7, 0x6b4a2b, -20.5, 0.08, -26.6 + row * 1.2);
    for (let i = 0; i < 6; i++) {
      const x = -22.6 + i * 0.85, z = -26.6 + row * 1.2;
      box(group, 0.28, 0.24, 0.28, [0xf08a2a, 0xd8434a, 0x7ac04a, 0xf0b040][row], x, 0.26, z);
      box(group, 0.1, 0.22, 0.1, 0x3f8a3a, x, 0.45, z, { shadow: false });
    }
  }
  // A few trees inside, many outside. At Christmas: snowy firs, and bare trees with snow on their branches.
  const plant = (x: number, z: number, s: number) => {
    if (!xmas) tree(group, x, z, s, rand);
    else if (rand() < 0.5) fir(group, x, z, s, rand);
    else bareTree(group, x, z, s, rand);
  };
  for (const [x, z] of [[-23, 1], [23, 1], [-14, -22], [14, -22], [-13, 22], [13, 22], [-20.5, 27.5], [20.5, 27.5], [-33.5, -14.5], [33.5, -14.5], [0, -26], [-25.5, -6], [25.5, -5]]) {
    plant(x, z, 0.9);
    colliders.push({ kind: "circle", x, z, r: 0.5 });
  }
  for (let i = 0; i < 80; i++) {
    const a = rand() * Math.PI * 2, r = VILLAGE_RADIUS + 4 + rand() * 40;
    plant(Math.cos(a) * r, Math.sin(a) * r, 0.8 + rand() * 0.8);
  }
  if (lights) {
    // The big tree straight ahead of where you land, Santa's sleigh, and snowmen.
    christmasTree(group, 0, 21.5, 1.75, lights, rand);
    colliders.push({ kind: "circle", x: 0, z: 21.5, r: 2.4 });
    sleigh(group, 13, 17, Math.PI);
    colliders.push({ kind: "box", minX: 12, maxX: 14, minZ: 14, maxZ: 19.4 });
    for (const [x, z, yaw] of [[-3.5, 12.5, 0.4], [6.2, -12.6, 0.3], [23.5, 8.5, -1.4], [-23, -9.5, 1.2]] as const) {
      snowman(group, x, z, yaw);
      colliders.push({ kind: "circle", x, z, r: 0.6 });
    }
    // Firs on both sides of the tower's door.
    for (const s of [-1, 1]) {
      fir(group, s * 3.6, 6.9, 0.75, rand);
      colliders.push({ kind: "circle", x: s * 3.6, z: 6.9, r: 0.8 });
    }
  }

  mergeStatic(group);

  for (const v of VILLAGERS) {
    npcs.push(new Npc(group, v.token, new Vector3(v.x, 0, v.z), v.yaw, v.motion, xmas ? wearSantaHat : undefined));
    colliders.push({ kind: "circle", x: v.x, z: v.z, r: 0.45 });
  }
  if (xmas) for (const v of SANTAS) {
    npcs.push(new Npc(group, v.token, new Vector3(v.x, 0, v.z), v.yaw, v.motion, dressAsSanta));
    colliders.push({ kind: "circle", x: v.x, z: v.z, r: 0.5 });
  }
  const snow = xmas ? new Snowfall(group) : null;

  return {
    kind: "village",
    get name() {
      return t("village.name");
    },
    group,
    colliders,
    bound: VILLAGE_RADIUS,
    interactables,
    spawn: LANDING.clone(),
    spawnYaw: 0,
    sky: xmas ? 0xdce8f2 : 0xbfe3ff,
    fog: xmas ? [35, 95] : [50, 130],
    update(dt, player, camera) {
      fadeTower(tower, dt, player, camera);
      for (const n of npcs) n.update(dt, player);
      lights?.update(dt);
      snow?.update(dt, player);
    },
    dispose() {
      snow?.dispose();
      for (const n of npcs) n.dispose();
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}

/** See through the tower whenever it stands between the camera and the player. */
export function fadeTower(tower: { materials: MeshStandardMaterial[] }, dt: number, player: Vector3, camera: Vector3): void {
  const target = crossesBox(camera, player, TOWER_RADIUS + 1.2) ? 0.25 : 1;
  for (const m of tower.materials) {
    m.opacity += (target - m.opacity) * Math.min(1, dt * 8);
    m.transparent = m.opacity < 0.99;
    m.depthWrite = !m.transparent;
  }
}

/** Does the line from a to b (seen from above) pass through the square of half-size h at the origin? */
function crossesBox(a: Vector3, b: Vector3, h: number): boolean {
  let t0 = 0, t1 = 1;
  for (const [p, d] of [[a.x, b.x - a.x], [a.z, b.z - a.z]]) {
    if (Math.abs(d) < 1e-6) {
      if (p < -h || p > h) return false;
      continue;
    }
    let ta = (-h - p) / d, tb = (h - p) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta);
    t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

/** A square stone tower that disappears into a ring of clouds: nobody has seen the top. */
export function buildTower(parent: Group, look: "" | "christmas" | "moon" | "mars" | "saturn" | "sun" | "meteor" = "") {
  const xmas = look === "christmas";
  const c = look === "moon" ? { stone: 0x7d78a0, dark: 0x4a4470, light: 0xff8ac8, glow: 0xff4f9a, shine: 1.8, banners: [0xff5fb0, 0xff8a2a], cloud: 0xc46ad8, thick: 0.22 }
    : look === "mars" ? { stone: 0xb5603e, dark: 0x6e3324, light: 0xffd08a, glow: 0xff9a2a, shine: 1.7, banners: [0xf2cfa4, 0x43201a], cloud: 0xf0a878, thick: 0.5 }
    : look === "saturn" ? { stone: 0xdcb870, dark: 0x5a4488, light: 0xa8fff0, glow: 0x2affd0, shine: 1.6, banners: [0x5a3d9a, 0xff7ad8], cloud: 0xffe0a8, thick: 0.6 }
    : look === "sun" ? { stone: 0xfff0c0, dark: 0xd8701a, light: 0xffffff, glow: 0xffb020, shine: 1.8, banners: [0xff4a1a, 0xffd23f], cloud: 0xfff0a0, thick: 0.6 }
    : look === "meteor" ? { stone: 0x5a5562, dark: 0x26222b, light: 0xffc070, glow: 0xff5a10, shine: 2, banners: [0xff5a10, 0xd82808], cloud: 0x6a5a60, thick: 0.6 }
    : { stone: 0xc4c4c0, dark: 0x8f8f8c, light: 0xffd27a, glow: 0xffb347, shine: 1.4, banners: [0xd8434a, 0x2f6ad8], cloud: 0xffffff, thick: 0.88 };
  const g = new Group();
  parent.add(g);
  const rand = seeded(99);
  const stone = new MeshStandardMaterial({ color: c.stone, roughness: 0.9 });
  const dark = new MeshStandardMaterial({ color: c.dark, roughness: 0.9 });
  const glow = new MeshStandardMaterial({ color: c.light, emissive: c.glow, emissiveIntensity: c.shine });
  const materials = [stone, dark, glow];
  const S = TOWER_RADIUS * 2, H = 190; // so high that it fades into the haze
  // Body, a wider plinth, ledges every few metres and thick corner pillars.
  box(g, S, H, S, 0, 0, H / 2, 0, { material: stone });
  box(g, S + 1.2, 1.4, S + 1.2, 0, 0, 0.7, 0, { material: dark });
  for (let y = 6; y < 120; y += 7) box(g, S + 0.5, 0.45, S + 0.5, 0, 0, y, 0, { material: dark });
  for (const cx of [-1, 1]) for (const cz of [-1, 1]) {
    box(g, 1.3, H, 1.3, 0, cx * (S / 2), H / 2, cz * (S / 2), { material: dark });
  }
  // Odd stones sticking out, so the walls look built from blocks.
  for (let i = 0; i < 70; i++) {
    const side = Math.floor(rand() * 4), u = (rand() - 0.5) * (S - 2), y = 2 + rand() * 30;
    const [x, z] = [[u, S / 2], [u, -S / 2], [S / 2, u], [-S / 2, u]][side];
    box(g, side < 2 ? 1.1 : 0.2, 0.55, side < 2 ? 0.2 : 1.1, 0, x, y, z, { material: rand() > 0.5 ? dark : stone, shadow: false });
  }
  // Lit windows up every face.
  for (let i = 0; i < 56; i++) {
    const side = i % 4, y = 8 + Math.floor(i / 4) * 4.5 + (side % 2) * 2, u = side % 2 ? -1.6 : 1.6;
    const [x, z] = [[u, S / 2], [S / 2, u], [u, -S / 2], [-S / 2, u]][side];
    box(g, side % 2 ? 0.25 : 0.8, 1.3, side % 2 ? 0.8 : 0.25, 0, x, y, z, { material: glow, shadow: false });
  }
  // A wooden door with studs and an arch, like the castle in the logo.
  const wood = new MeshStandardMaterial({ color: 0x8a5a30, roughness: 0.9 });
  const woodDark = new MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.9 });
  const metal = new MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.5, metalness: 0.4 });
  materials.push(wood, woodDark, metal);
  // The door stands proud of the plinth (which sticks out 0.6 m), so nothing cuts it.
  const front = S / 2 + 0.6;
  box(g, 3.6, 4.6, 0.5, 0, 0, 2.3, front + 0.05, { material: dark });           // arch stones
  box(g, 2.6, 0.5, 0.55, 0, 0, 4.2, front + 0.08, { material: dark });
  box(g, 2.2, 3.4, 0.55, 0, 0, 1.7, front + 0.1, { material: wood });
  box(g, 1.6, 0.4, 0.56, 0, 0, 3.55, front + 0.1, { material: wood });
  for (const x of [-0.55, 0, 0.55]) box(g, 0.08, 3.4, 0.6, 0, x, 1.7, front + 0.1, { material: woodDark });
  for (const y of [0.8, 2.6]) box(g, 2.2, 0.16, 0.62, 0, 0, y, front + 0.1, { material: metal });
  for (const x of [-0.8, -0.27, 0.27, 0.8]) for (const y of [0.8, 2.6]) box(g, 0.12, 0.12, 0.66, 0, x, y, front + 0.1, { material: metal });
  box(g, 0.2, 0.2, 0.7, 0, 0.6, 1.7, front + 0.1, { material: metal });
  box(g, 3.8, 0.3, 1.8, 0x8a8270, 0, 0.15, front + 1.0);
  const s = sign(t("sign.tower"), 3);
  s.position.set(0, 5.3, front + 0.35);
  box(g, 4.4, 4.8, 0.62, 0, 0, 2.4, S / 2 + 0.3, { material: dark }); // the wall round the door, joining it to the tower
  g.add(s);
  // Banners: red and blue cloth with a yellow pointed edge, hung on every face.
  const bannerColors = c.banners;
  for (let side = 0; side < 4; side++) {
    for (const [u, y, ci] of [[-2.9, 12, 0], [2.9, 12, 1], [-2.9, 26, 1], [2.9, 26, 0]] as const) {
      const b = new Group();
      const ang = (side * Math.PI) / 2;
      b.position.set(Math.sin(ang) * (front + 0.3) + Math.cos(ang) * u, y, Math.cos(ang) * (front + 0.3) - Math.sin(ang) * u);
      b.rotation.y = ang;
      box(b, 0.15, 0.15, 0.3, 0x5a3b22, 0, 1.6, -0.1);
      box(b, 1.4, 0.12, 0.12, 0x5a3b22, 0, 1.6, 0);
      box(b, 1.2, 3, 0.08, bannerColors[ci], 0, 0, 0);
      box(b, 1.2, 0.3, 0.1, 0xffc93a, 0, -1.4, 0);
      box(b, 0.6, 0.3, 0.1, 0xffc93a, 0, -1.7, 0);
      box(b, 0.36, 0.36, 0.1, 0xffc93a, 0, 0.5, 0.01);
      g.add(b);
    }
  }
  // Little crenellated balconies jutting out between the ledges.
  for (const y of [13.6, 27.6]) {
    for (let i = -2; i <= 2; i++) box(g, 0.7, 0.8, 0.7, 0, i * 1.8, y, front + 0.6, { material: stone });
    box(g, S + 0.4, 0.4, 1.2, 0, 0, y - 0.55, front + 0.4, { material: dark });
  }
  if (xmas) {
    // Snow on the ledges; garlands with big shiny balls hung on every face. Their materials fade with the tower.
    const own = (c: number, glow: number) => {
      const m = new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: glow, roughness: 0.35 });
      materials.push(m);
      return m;
    };
    const snow = own(SNOW, 0.05), pine = own(0x1f6a35, 0.1);
    const balls = [0xe0202c, 0xffc020, 0x2f7ae8, 0x9b4bd8].map((c) => own(c, 0.35));
    box(g, S + 1.3, 0.14, S + 1.3, 0, 0, 1.45, 0, { material: snow });
    for (let y = 6; y < 30; y += 7) box(g, S + 0.6, 0.16, S + 0.6, 0, 0, y + 0.3, 0, { material: snow });
    for (const y of [13.6, 27.6]) for (let i = -2; i <= 2; i++) box(g, 0.76, 0.14, 0.76, 0, i * 1.8, y + 0.46, front + 0.6, { material: snow });
    for (let side = 0; side < 4; side++) {
      const face = new Group();
      face.rotation.y = (side * Math.PI) / 2;
      g.add(face);
      [7.6, 18.2, 23].forEach((y, row) => {
        for (let i = 0; i <= 16; i++) {
          // Two swags from corner to corner.
          const u = (i / 16 - 0.5) * (S + 1), dip = Math.abs(Math.sin((i / 8) * Math.PI)) * 1.3;
          box(face, 0.62, 0.34, 0.3, 0, u, y - dip, S / 2 + 0.75, { material: pine, shadow: false });
          if (i % 2 === 0) box(face, 0.55, 0.55, 0.55, 0, u, y - dip - 0.45, S / 2 + 0.85, { material: balls[(i / 2 + row + side) % 4], shadow: false });
        }
      });
    }
    // A wreath with a red bow over the door.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      box(g, 0.3, 0.3, 0.2, 0, Math.cos(a) * 0.6, 3.1 + Math.sin(a) * 0.6, front + 0.5, { material: i % 3 ? pine : balls[0], shadow: false });
    }
    for (const s of [-1, 1]) box(g, 0.34, 0.24, 0.16, 0, s * 0.2, 2.5, front + 0.62, { material: balls[0], shadow: false });
  }
  // A ring of voxel clouds hides the top.
  // Unlit white with a little transparency, so they read as clouds and not grey blocks.
  const cloud = new MeshBasicMaterial({ color: c.cloud, transparent: true, opacity: c.thick, depthWrite: false });
  for (let i = 0; i < 66; i++) {
    // A thick ring, and wisps further up.
    const high = i >= 46, a = rand() * Math.PI * 2, r = 2 + rand() * (high ? 12 : 16), y = high ? 58 + rand() * 40 : 30 + rand() * 14;
    const puff = new Group();
    puff.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const n = 3 + Math.floor(rand() * 4);
    for (let j = 0; j < n; j++) {
      const w = 2.5 + rand() * 4;
      const c = box(puff, w, 1.2 + rand() * 1.6, w * (0.6 + rand() * 0.6), 0, (rand() - 0.5) * 6, rand() * 1.5, (rand() - 0.5) * 6, { material: cloud, shadow: false });
      c.castShadow = c.receiveShadow = false;
    }
    g.add(puff);
  }
  return { materials };
}

/** Stepped voxel roof over a w x d box of height h. */
function roof(g: Group, w: number, d: number, h: number, color: number, rand: () => number, steps = 5): void {
  for (let i = 0; i < steps; i++) {
    box(g, w + 0.8 - i * (w / steps), 0.5, d + 0.8 - i * (d / (steps + 1)), i % 2 ? vary(color, 0.2, rand) : color, 0, h + 0.25 + i * 0.5, 0);
    if (snowy) box(g, w + 0.74 - i * (w / steps), 0.14, d + 0.74 - i * (d / (steps + 1)), SNOW, 0, h + 0.55 + i * 0.5, 0, { shadow: false });
  }
}

function buildShop(parent: Group, h: ShopDef, rand: () => number): Group {
  const g = new Group();
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.yaw;
  parent.add(g);
  const W = 6, D = 5, Hh = 3.6;
  box(g, W, Hh, D, h.wall, 0, Hh / 2, 0);
  box(g, W + 0.3, 0.3, D + 0.3, vary(h.wall, 0.3, rand), 0, 0.15, 0);
  roof(g, W, D, Hh, h.roof, rand);
  box(g, 0.6, 1.6, 0.6, 0x7a6a5a, W / 2 - 1.2, Hh + 2, -0.8);
  box(g, 1.3, 2.3, 0.15, 0x5a3b22, 0, 1.15, D / 2 + 0.05);
  box(g, 0.12, 0.12, 0.1, 0xffd27a, 0.45, 1.15, D / 2 + 0.15);
  for (const x of [-1.9, 1.9]) {
    box(g, 1.0, 0.9, 0.12, 0xffe9a8, x, 2.0, D / 2 + 0.03, { emissive: 0xffc56a, glow: 0.6 });
    box(g, 1.2, 0.12, 0.2, 0x5a3b22, x, 1.5, D / 2 + 0.08);
  }
  const s = sign(t(`sign.${h.kind}` as Key), 3.4);
  s.position.set(0, 3.0, D / 2 + 0.08);
  g.add(s);
  const fx = W / 2 + 0.2;
  switch (h.kind) {
    case "armory":
      box(g, 0.9, 0.5, 0.5, 0x3a3a42, -fx + 0.2, 0.6, D / 2 + 1.2);
      box(g, 0.5, 0.4, 0.4, 0x2a2a32, -fx + 0.2, 0.2, D / 2 + 1.2);
      for (let i = 0; i < 3; i++) box(g, 0.08, 1.4, 0.05, 0xc9d0d8, -1.9 + i * 0.25, 0.9, D / 2 + 0.4);
      break;
    case "magic":
      box(g, 0.5, 0.9, 0.5, 0x4a3a6a, -fx + 0.4, 0.45, D / 2 + 1.0);
      box(g, 0.5, 0.5, 0.5, 0xb48cff, -fx + 0.4, 1.25, D / 2 + 1.0, { emissive: 0x9b6bff, glow: 2 });
      break;
    case "heal":
      // A big red cross on the wall, and potions by the door.
      box(g, 0.9, 0.25, 0.1, 0xe02c2c, 0, Hh + 0.0, D / 2 + 0.12, { emissive: 0xe02c2c, glow: 0.5 });
      box(g, 0.25, 0.9, 0.1, 0xe02c2c, 0, Hh + 0.0, D / 2 + 0.12, { emissive: 0xe02c2c, glow: 0.5 });
      box(g, 0.8, 0.8, 0.8, 0x9a6a3a, -fx + 0.4, 0.4, D / 2 + 1.0);
      box(g, 0.25, 0.35, 0.25, 0xff5a5a, -fx + 0.25, 0.98, D / 2 + 1.0, { emissive: 0xff3a3a, glow: 0.8 });
      box(g, 0.25, 0.35, 0.25, 0x5a8aff, -fx + 0.6, 0.98, D / 2 + 1.0, { emissive: 0x3a6aff, glow: 0.8 });
      break;
    case "gear":
      // A shield and a bomb by the door.
      box(g, 1.0, 1.1, 0.12, 0x6b4a2b, -fx + 0.4, 1.3, D / 2 + 0.3);
      box(g, 0.3, 0.3, 0.14, 0xffc93a, -fx + 0.4, 1.3, D / 2 + 0.32);
      box(g, 0.5, 0.5, 0.5, 0x1d1a26, -fx + 0.6, 0.25, D / 2 + 1.0);
      break;
    case "clothes": {
      // A rail of clothes by the door.
      for (const x of [-fx - 0.1, -fx + 1.5]) box(g, 0.08, 1.7, 0.08, 0x8a8a8a, x, 0.85, D / 2 + 0.7);
      box(g, 1.7, 0.08, 0.08, 0x8a8a8a, -fx + 0.7, 1.7, D / 2 + 0.7);
      [0xffc93a, 0x25b5c9, 0xc8323c, 0x3f6ea8, 0xff7a2f].forEach((c, i) => box(g, 0.16, 0.95, 0.5, c, -fx + 0.1 + i * 0.3, 1.18, D / 2 + 0.7));
      break;
    }
    case "skins":
      box(g, 1.2, 2.0, 0.15, 0xd8c8a0, -fx + 0.4, 1.1, D / 2 + 0.6);
      box(g, 1.0, 1.8, 0.16, 0xcfefff, -fx + 0.4, 1.1, D / 2 + 0.61, { emissive: 0x8fd8ff, glow: 0.4 });
      break;
  }
  return g;
}

function buildHome(parent: Group, x: number, z: number, yaw: number, wall: number, roofColor: number, rand: () => number): Group {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  parent.add(g);
  const W = 4.6, D = 4, Hh = 2.8 + Math.floor(rand() * 2) * 0.6;
  box(g, W, Hh, D, wall, 0, Hh / 2, 0);
  box(g, W + 0.2, 0.25, D + 0.2, vary(wall, 0.35, rand), 0, 0.12, 0);
  roof(g, W, D, Hh, roofColor, rand, 4);
  box(g, 1.0, 1.9, 0.12, vary(0x6b4a2b, 0.3, rand), -0.8, 0.95, D / 2 + 0.04);
  box(g, 0.9, 0.8, 0.1, 0xffe9a8, 1.1, 1.6, D / 2 + 0.03, { emissive: 0xffc56a, glow: 0.5 });
  // Flower box under the window.
  box(g, 1.1, 0.25, 0.3, 0x6b4a2b, 1.1, 1.08, D / 2 + 0.18);
  for (let i = 0; i < 3; i++) box(g, 0.16, 0.16, 0.16, [0xff6b8a, 0xffe066, 0x9b7bff][i], 0.75 + i * 0.35, 1.28, D / 2 + 0.2, { shadow: false });
  if (rand() > 0.4) box(g, 0.5, 1.3, 0.5, 0x7a6a5a, W / 2 - 0.9, Hh + 1.4, -0.6);
  // Side window.
  box(g, 0.1, 0.8, 0.9, 0xffe9a8, W / 2 + 0.03, 1.6, 0, { emissive: 0xffc56a, glow: 0.5 });
  return g;
}

function tree(parent: Group, x: number, z: number, s: number, rand: () => number): void {
  box(parent, 0.5 * s, 2 * s, 0.5 * s, 0x6b4a2b, x, s, z);
  const leaf = vary(0x4f8f3a, 0.35, rand);
  box(parent, 2.2 * s, 1.6 * s, 2.2 * s, leaf, x, 2.6 * s, z);
  box(parent, 1.4 * s, 1.0 * s, 1.4 * s, vary(leaf, 0.2, rand), x, 3.8 * s, z);
}
