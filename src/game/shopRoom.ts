import { hex } from "./hex";
import {
  CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, RingGeometry, Vector3,
} from "three";
import type { Area, Interactable } from "./area";
import { CLOTHES, GEAR, ITEMS, skinLabel, SKINS, SKINS_ON_SHOW, SPELLS, WEAPONS, weaponTier, type Planet } from "./catalog";
import { TIER_COLOR } from "./meebitTypes";
import { buildClothes, dress } from "./clothes";
import { buildGear } from "./gear";
import { getLang, t, tr } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import { Collider } from "./physics";
import type { Card } from "./ui";
import { dressAsAstronaut } from "./moon";
import type { ShopKind } from "./village";
import { box as plainBox, seeded, sign, vary } from "./voxel";
import { look } from "./look";
import { lunarItem } from "./lunar";
import { martianItem } from "./martian";
import { saturnianItem } from "./saturnian";
import { meteoricItem } from "./meteoric";
import { solarItem } from "./solar";
import { buildWeapon } from "./weapons";

export interface ShopRoomActions {
  /** talk to the shopkeeper: the full list */
  talk(): void;
  leave(): void;
  /** what display `i` currently offers (its first action is used) */
  card(i: number): Card | null;
  /** buy / equip / upgrade what display `i` offers */
  use(i: number): void;
}

/** On the moon, wood and iron become a space base's white panels, and lamps burn cold; on Mars, clay and copper;
 * on Saturn, gold and violet; on the Sun, white gold and fire; on the Meteorite, black rock and lava. */
const CLAY: Record<number, number> = {
  0x8a5a30: 0xd98a5a, 0x5a3a20: 0x6a3022, 0x6b4a2b: 0xe8b88a, 0x8a6538: 0xf6d8b0, 0x7a5530: 0xd98a5a, 0x4a3020: 0x8a4a34,
  0x3a3a42: 0x8a4a34, 0x2a2a32: 0x5a2a1e, 0xd8c8a0: 0xf6d8b0,
};
const GILT: Record<number, number> = {
  0x8a5a30: 0xe8c078, 0x5a3a20: 0x4a3578, 0x6b4a2b: 0xf4dca0, 0x8a6538: 0xffe9b8, 0x7a5530: 0xe8c078, 0x4a3020: 0x5a4488,
  0x3a3a42: 0x5a4488, 0x2a2a32: 0x3a2c60, 0xffe9a8: 0xc8fff4, 0xd8c8a0: 0xffe9b8,
};
const SUNLIT: Record<number, number> = {
  0x8a5a30: 0xffc83a, 0x5a3a20: 0x8a3410, 0x6b4a2b: 0xffe9a8, 0x8a6538: 0xfff4d0, 0x7a5530: 0xffc83a, 0x4a3020: 0xa8481a,
  0x3a3a42: 0xa8481a, 0x2a2a32: 0x5a1e08, 0xffe9a8: 0xffffff, 0xd8c8a0: 0xfff4d0,
};
const CHARRED: Record<number, number> = {
  0x8a5a30: 0x6e6976, 0x5a3a20: 0x26222b, 0x6b4a2b: 0x5c5764, 0x8a6538: 0xa8a3ae, 0x7a5530: 0x5c5764, 0x4a3020: 0x37323d,
  0x3a3a42: 0x37323d, 0x2a2a32: 0x15121a, 0xffe9a8: 0xffa040, 0xd8c8a0: 0xa8a3ae,
};
const BASE: Record<number, number> = {
  0x8a5a30: 0xc4c9d8, 0x5a3a20: 0x7d84a0, 0x6b4a2b: 0xd8dbe4, 0x8a6538: 0xf2f4f8, 0x7a5530: 0xd8dbe4, 0x4a3020: 0x9aa0b4,
  0x3a3a42: 0x9aa0b4, 0x2a2a32: 0x6a7084, 0xffe9a8: 0xdff6ff, 0xd8c8a0: 0xf2f4f8,
};
const box: typeof plainBox = (parent, w, h, d, color, x, y, z, opts) => {
  if (look() !== "moon") return plainBox(parent, w, h, d, { earth: undefined, mars: CLAY, saturn: GILT, sun: SUNLIT, meteor: CHARRED }[look() as "mars"]?.[color] ?? color, x, y, z, opts);
  return plainBox(parent, w, h, d, BASE[color] ?? color, x, y, z, color === 0xffe9a8 ? { ...opts, emissive: 0x8fd8ff } : opts);
};

const GOLD_TRIM = 0xd4a017;

interface Theme {
  wall: number;
  floor: number;
  trim: number;
  keeper: number;
}

const THEMES: Record<ShopKind, Theme> = {
  armory: { wall: 0x8a8580, floor: 0x4a2e22, trim: GOLD_TRIM, keeper: 1 },
  magic: { wall: 0x4e3f6e, floor: 0x2e2442, trim: 0xb48cff, keeper: 6 },
  heal: { wall: 0xece6da, floor: 0xb89a74, trim: 0xd8434a, keeper: 2 },
  skins: { wall: 0xe8d8ee, floor: 0x8a8ab8, trim: 0x3a6ab8, keeper: 4 },
  gear: { wall: 0xa89070, floor: 0x5a4a3a, trim: 0x4a5a3a, keeper: 7 },
  clothes: { wall: 0xf0dccb, floor: 0xa8825a, trim: 0xff7a5a, keeper: 12610 },
};

/** Room size: the armory is bigger, to stand all its weapons. Set by buildShopRoom. */
let W = 14, D = 11;
const H = 4.4;

type Slot = { at: [number, number]; use: [number, number] };

/** Where the displays stand, and where to stand to use them. */
const SLOTS: Slot[] = [
  { at: [-5.6, -2.4], use: [-4.2, -2.4] }, { at: [5.6, -2.4], use: [4.2, -2.4] },
  { at: [-5.6, 0.4], use: [-4.2, 0.4] }, { at: [5.6, 0.4], use: [4.2, 0.4] },
  { at: [-5.6, 3.0], use: [-4.2, 3.0] }, { at: [5.6, 3.0], use: [4.2, 3.0] },
  { at: [-2.6, 1.0], use: [-2.6, 2.4] }, { at: [2.6, 1.0], use: [2.6, 2.4] },
];

/**
 * Inside a shop: the shopkeeper behind the counter and the goods on display, for real.
 * Walls are whole; the ones between the camera and the shop lower themselves.
 */
/** The armory's aisles, one per family of weapons (listed in catalog order, which is the stands'
 *  order). Swords, bows and axes on the left; spears and, next to them, hammers on the right; the
 *  middle stays clear from the door to the armorer. Three gold stands per aisle, front to back. */
const ARMORY_AISLES: { x: number; family: "swords" | "bows" | "spears" | "axes" | "hammers" }[] = [
  { x: -13.4, family: "swords" }, { x: -9.2, family: "bows" }, { x: 5, family: "spears" },
  { x: -5, family: "axes" }, { x: 9.2, family: "hammers" },
];
/** The strongest weapons stand on altars, in a line along the right-hand wall, from the door: the Sword of the Earth, then each planet's. */
const ALTAR_X = 14.3;
const ALTARS = WEAPONS.filter((w) => w.style === "earth" || w.planet).map((w, i) => ({ id: w.id, look: w.planet ?? ("earth" as const), z: 7.4 - i * 3.1 }));
const ARMORY_ROWS = [1.2, -1.6, -4.4];
const rowsFor = (_x: number) => ARMORY_ROWS;

function bigSlots(): Slot[] {
  const out: Slot[] = [];
  for (const { x } of ARMORY_AISLES) {
    for (const z of rowsFor(x)) out.push({ at: [x, z], use: [x + (x > 0 ? -1.4 : 1.4), z] });
  }
  // Then the altars (their weapons come last in the catalog).
  for (const { z } of ALTARS) out.push({ at: [ALTAR_X, z], use: [ALTAR_X - 1.75, z] });
  return out;
}

/** A bigger shop's stands: two columns on each side, the middle left clear. */
function gridSlots(rows = [2.2, -0.6, -3.4]): Slot[] {
  const out: Slot[] = [];
  for (const x of [-(W / 2 - 1.6), -(W / 2 - 5.4), W / 2 - 5.4, W / 2 - 1.6]) {
    for (const z of rows) out.push({ at: [x, z], use: [x + (x > 0 ? -1.4 : 1.4), z] });
  }
  return out;
}

const GOLD = 0xffb81c, GOLD_DARK = 0xc98a00, VELVET = 0x5a1a2a;

/** A gold pedestal with red velvet and a glowing ring on the floor, in the colour of the weapon's rarity. Returns its height. */
function goldStand(group: Group, x: number, z: number, glow: string): number {
  box(group, 1.4, 0.2, 1.4, GOLD_DARK, x, 0.1, z, { emissive: 0x8a5a00, glow: 0.7 });
  box(group, 1.0, 0.75, 1.0, VELVET, x, 0.55, z);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    box(group, 0.12, 0.85, 0.12, GOLD, x + dx * 0.5, 0.6, z + dz * 0.5, { emissive: 0xa86a00, glow: 0.8 });
  }
  box(group, 1.2, 0.1, 1.2, GOLD, x, 1.0, z, { emissive: 0xa86a00, glow: 0.9 });
  const halo = new Mesh(new RingGeometry(0.85, 1.15, 32), new MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.75, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(x, 0.03, z);
  group.add(halo);
  return 1.05;
}

export function buildShopRoom(kind: ShopKind, title: string, actions: ShopRoomActions): Area {
  const place = look(), moon = place === "moon", mars = place === "mars", saturn = place === "saturn", sun = place === "sun", meteor = place === "meteor";
  [W, D] = kind === "armory" ? [32.2, 21] : kind === "skins" || kind === "magic" ? [22, 18] : kind === "gear" ? [22, 15] : [14, 11];
  const counterZ = -D / 2 + 2.2;
  const slots = kind === "armory" ? bigSlots() : kind === "skins" || kind === "magic" ? gridSlots([3.9, 1.1, -1.7, -4.5]) : kind === "gear" ? gridSlots() : SLOTS;
  const group = new Group();
  const keep = new Set<Object3D>();
  // On the moon: the base's dark violet walls, and a shopkeeper in a space suit.
  const theme = moon ? { ...THEMES[kind], wall: 0x5a5488, floor: 0x3a3658 } : mars ? { ...THEMES[kind], wall: 0xa85c40, floor: 0x5e2c20 } : saturn ? { ...THEMES[kind], wall: 0x6a5aa8, floor: 0x3a2f68 } : sun ? { ...THEMES[kind], wall: 0xd8742a, floor: 0x6a2c10 } : meteor ? { ...THEMES[kind], wall: 0x4a4552, floor: 0x26222b } : THEMES[kind];
  const rand = seeded(kind.length * 17 + 3);
  const colliders: Collider[] = [];
  const npcs: Npc[] = [];
  const spinners: { obj: Object3D; bob: number; spin: number; y: number }[] = [];

  // Floor of planks, ceiling seen only from below.
  for (let x = -W / 2; x < W / 2; x += 1) {
    box(group, 1, 0.1, D, vary(theme.floor, 0.18, rand), x + 0.5, -0.05, 0, { shadow: false });
  }
  const ceiling = new Mesh(new PlaneGeometry(W + 1, D + 1), new MeshStandardMaterial({ color: new Color(theme.wall).multiplyScalar(0.6) }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H + 0.2;
  group.add(ceiling);
  const rug = new Mesh(new CircleGeometry(2.2, 24), new MeshStandardMaterial({ color: theme.trim, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.02, kind === "armory" ? D / 2 - 2.2 : 1.2);
  rug.receiveShadow = true;
  group.add(rug);

  // Walls in segments, each knowing which way is out.
  const segs: { g: Group; n: Vector3; p: Vector3; cur: number }[] = [];
  const wall = (x: number, z: number, nx: number, nz: number, len: number, door = false) => {
    const g = new Group();
    g.position.set(x, 0, z);
    if (!door) {
      box(g, nz ? len : 0.5, H, nz ? 0.5 : len, vary(theme.wall, 0.12, rand), 0, H / 2, 0);
      box(g, nz ? len : 0.52, 0.3, nz ? 0.52 : len, theme.trim, 0, 0.15, 0);
    } else {
      box(g, len, H - 3.2, 0.5, theme.wall, 0, 3.2 + (H - 3.2) / 2, 0);
      box(g, 2.0, 3.0, 0.2, 0x8a5a30, 0, 1.5, nz * 0.1);
      for (const k of [-0.5, 0, 0.5]) box(g, 0.08, 3.0, 0.24, 0x5a3a20, k, 1.5, nz * 0.1);
      box(g, 2.2, 0.05, 0.12, theme.trim, 0, 0.05, -nz * 0.6, { emissive: theme.trim, glow: 1.2, shadow: false });
    }
    group.add(g);
    keep.add(g);
    segs.push({ g, n: new Vector3(nx, 0, nz), p: new Vector3(x, 0, z), cur: 1 });
  };
  const L = 1.4;
  for (let x = -W / 2 + L / 2; x < W / 2; x += L) {
    wall(x, -D / 2 - 0.25, 0, -1, L);
    wall(x, D / 2 + 0.25, 0, 1, L, Math.abs(x) < 1);
  }
  for (let z = -D / 2 + L / 2 - 0.15; z < D / 2; z += L) {
    wall(-W / 2 - 0.25, z, -1, 0, L);
    wall(W / 2 + 0.25, z, 1, 0, L);
  }
  colliders.push(
    { kind: "box", minX: -W / 2 - 1, maxX: W / 2 + 1, minZ: -D / 2 - 1, maxZ: -D / 2 },
    { kind: "box", minX: -W / 2 - 1, maxX: W / 2 + 1, minZ: D / 2, maxZ: D / 2 + 1 },
    { kind: "box", minX: -W / 2 - 1, maxX: -W / 2, minZ: -D / 2 - 1, maxZ: D / 2 + 1 },
    { kind: "box", minX: W / 2, maxX: W / 2 + 1, minZ: -D / 2 - 1, maxZ: D / 2 + 1 },
  );

  // Counter and shopkeeper.
  box(group, 5, 1.1, 1, vary(moon ? 0xd8dbe4 : mars ? 0xd98a5a : saturn ? 0xe8c078 : sun ? 0xffd86a : meteor ? 0x6e6976 : 0x6b4a2b, 0.1, rand), 0, 0.55, counterZ);
  box(group, 5.2, 0.12, 1.2, 0x8a6538, 0, 1.16, counterZ);
  if (moon) for (const [x, y, z] of [[1.75, 1.31, 0.1], [2.05, 1.31, 0], [1.9, 1.48, 0.05]]) box(group, 0.19, 0.19, 0.19, 0xe4e2f2, x, y, counterZ + z, { emissive: 0x8a86b0, glow: 0.5 }); // little moons
  else box(group, 0.3, 0.3, 0.3, 0xffd23f, 1.9, 1.37, counterZ, { emissive: 0xc98a00, glow: 0.6 }); // a little pile of coins
  colliders.push({ kind: "box", minX: -2.6, maxX: 2.6, minZ: counterZ - 0.6, maxZ: counterZ + 0.6 });
  npcs.push(new Npc(group, theme.keeper, new Vector3(0, 0, counterZ - 1.1), 0, "idle1", place !== "earth" ? (rig) => dressAsAstronaut(rig, place)
    : kind === "clothes" ? (rig) => dress(rig, ["summer-shirt", "ripped-jeans", "high-tops"]) : undefined));
  const banner = sign(title.toUpperCase(), 3.4);
  banner.position.set(0, 3.3, -D / 2 + 0.02);
  group.add(banner);
  // Lamps.
  const lamps = kind === "armory"
    ? [[-11.3, -3], [-7.1, 1], [7.1, -3], [11.7, 5.8], [11.7, -0.4], [0, -4], [0, 3]]
    : [[-3.4, -1], [3.4, -1], [-3.4, 3], [3.4, 3]]; // never in front of the sign, seen from the door
  for (const [x, z] of lamps) {
    box(group, 0.08, 0.8, 0.08, 0x3a3a3a, x, H - 0.2, z, { shadow: false });
    box(group, 0.45, 0.35, 0.45, 0xffe9a8, x, H - 0.75, z, { emissive: 0xffc56a, glow: 1.6, shadow: false });
  }
  decorate(group, kind, rand);
  if (kind === "armory") {
    for (const { z } of ALTARS) colliders.push({ kind: "box", minX: ALTAR_X - 1.1, maxX: ALTAR_X + 1.1, minZ: z - 1.1, maxZ: z + 1.1 });
    // A golden sign at the back of each aisle.
    for (const { x, family } of ARMORY_AISLES) {
      // Side aisles: sign at the back. The hammers' (middle) aisle: at the front, facing the door, so it
      // never hides the shop's own sign on the back wall.
      const z = ARMORY_ROWS[ARMORY_ROWS.length - 1] - 1.6;
      const plate = sign(t(`family.${family}`), 2.6, "#6a4300", "#ffe58a");
      const y = 2.9;
      plate.position.set(x, y, z);
      group.add(plate);
      for (const k of [-1, 1]) box(group, 0.12, y, 0.12, GOLD, x + k * 1.25, y / 2, z, { emissive: 0x8a5a00, glow: 0.5 });
    }
  }

  // The goods.
  const interactables: Interactable[] = [];
  const count = { armory: WEAPONS.length, magic: SPELLS.length, heal: ITEMS.length, skins: SKINS_ON_SHOW, gear: GEAR.length, clothes: CLOTHES.length }[kind];
  for (let i = 0; i < Math.min(count, slots.length); i++) {
    const [x, z] = slots[i].at;
    let ped = kind === "skins" ? 0.35 : 1.0;
    const altar = kind === "armory" && ALTARS.some((a) => a.id === WEAPONS[i].id);
    if (altar) ped = 0.95;
    else if (kind === "armory") ped = goldStand(group, x, z, TIER_COLOR[weaponTier(WEAPONS[i])]) - 0.12;
    else {
      box(group, 1.1, ped, 1.1, vary(theme.wall, 0.3, rand), x, ped / 2, z);
      box(group, 1.25, 0.12, 1.25, theme.trim, x, ped + 0.06, z);
    }
    if (!altar) colliders.push({ kind: "circle", x, z, r: 0.75 });
    const name = itemName(kind, i);
    const tag = altar ? sign(name, 3, "#14182c", hex(WEAPONS[i].color)) : sign(name, 1.8, "#1d1a26", "#ffe9b3");
    const aisles = kind === "armory" || kind === "magic" || kind === "skins" || kind === "gear";
    const face = aisles ? (x > 0 ? -1 : 1) : Math.sign(-x) || 1;
    // Middle rows: label faces the door; the armory's aisles: the side you buy from.
    const inner = !aisles && Math.abs(x) < W / 2 - 2;
    tag.position.set(x + (inner ? 0 : face * (altar ? 1.13 : 0.58)), ped * 0.55, z + (inner ? 0.58 : 0));
    tag.rotation.y = inner ? 0 : face * Math.PI / 2;
    tag.scale.setScalar(0.5);
    group.add(tag);

    const top = ped + 0.12;
    if (kind === "skins") {
      npcs.push(new Npc(group, SKINS[i].token, new Vector3(x, top, z), Math.atan2(-x, 2 - z), i % 2 ? "idle2" : "idle4"));
    } else {
      const item = showpiece(kind, i);
      item.position.set(x, top + 0.2, z);
      group.add(item);
      keep.add(item);
      spinners.push({ obj: item, bob: rand() * 6, spin: 0.8 + rand() * 0.4, y: top + 0.2 });
    }
    const [ux, uz] = slots[i].use;
    const it: Interactable = { x: ux, z: uz, r: altar ? 1.2 : 1.0, label: "", detail: () => actions.card(i), action: () => actions.use(i) };
    Object.defineProperty(it, "label", {
      get: () => {
        const card = actions.card(i);
        if (!card) return "";
        const act = card.actions.find((a) => a.look) ?? card.actions.find((a) => !a.disabled) ?? card.actions[0];
        return `${card.title}${getLang() === "fr" ? "\u00a0: " : ": "}${act.label}`;
      },
    });
    interactables.push(it);
  }

  // Just in front of the counter (the armory's counter sits further back than the other shops').
  const talk: Interactable = { x: 0, z: counterZ + 1.3, r: 1.2, label: "", action: actions.talk };
  Object.defineProperty(talk, "label", { get: () => t("prompt.keeper") });
  const out: Interactable = { x: 0, z: D / 2 - 0.5, r: 0.9, label: "", action: actions.leave, auto: true };
  Object.defineProperty(out, "label", { get: () => t("prompt.leaveShop") });
  interactables.push(talk, out);

  mergeStatic(group, keep);

  let time = 0;
  return {
    kind: "shop",
    get name() {
      return title;
    },
    group, colliders, interactables,
    bound: 20,
    spawn: new Vector3(0, 0, D / 2 - 2),
    spawnYaw: Math.PI,
    sky: new Color(theme.wall).multiplyScalar(0.15).getHex(),
    fog: [24, 45],
    update(dt, player, camera) {
      time += dt;
      for (const s of spinners) {
        s.obj.rotation.y += dt * s.spin;
        s.obj.position.y = s.y + Math.sin(time * 2 + s.bob) * 0.08;
      }
      // Lower the walls the camera is behind.
      for (const s of segs) {
        const outside = (camera.x - s.p.x) * s.n.x + (camera.z - s.p.z) * s.n.z > 0.3;
        s.cur += ((outside ? 0.12 : 1) - s.cur) * Math.min(1, dt * 8);
        s.g.scale.y = s.cur;
      }
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}

function itemName(kind: ShopKind, i: number): string {
  switch (kind) {
    case "armory": return tr(WEAPONS[i].name);
    case "magic": return tr(SPELLS[i].name);
    case "heal": return tr(ITEMS[i].name);
    case "skins": return `${t(skinLabel(SKINS[i].token))} #${SKINS[i].token}`;
    case "gear": return tr(GEAR[i].name);
    case "clothes": return tr(CLOTHES[i].name);
  }
}

/** The thing on a pedestal: a weapon standing up, a glowing spell orb, a potion or a heart. */
export function showpiece(kind: ShopKind, i: number): Object3D {
  const g = new Group();
  switch (kind) {
    case "armory": {
      const w = buildWeapon(WEAPONS[i]);
      w.rotation.x = -Math.PI / 2; // blade up
      w.position.y = 0.25;
      w.scale.setScalar(WEAPONS[i].style === "spear" ? 0.75 : WEAPONS[i].style === "earth" ? 1.35 : 1.1);
      g.add(w);
      break;
    }
    case "magic": {
      const c = SPELLS[i].color;
      const orb = box(g, 0.45, 0.45, 0.45, c, 0, 0.5, 0, { emissive: c, glow: 1.8, shadow: false });
      orb.rotation.set(Math.PI / 4, 0, Math.PI / 4);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        box(g, 0.1, 0.1, 0.1, c, Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45, { emissive: c, glow: 2, shadow: false });
      }
      // On the moon each spell is a little planet, with its ring.
      if (look() !== "earth") for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        box(g, 0.13, 0.04, 0.26, k % 2 ? 0xffd9a8 : 0xff9ad8, Math.cos(a) * 0.62, 0.5 + Math.cos(a) * 0.18, Math.sin(a) * 0.62, { emissive: 0xff7ab8, glow: 0.5, shadow: false }).rotation.y = -a;
      }
      break;
    }
    case "gear": {
      const item = buildGear(GEAR[i].id);
      // Armour on a stand at a nice angle; the rest just sits there.
      if (GEAR[i].part === "arm") item.rotation.x = -Math.PI / 2;
      item.position.y = GEAR[i].part === "head" ? -0.3 : 0.25;
      g.add(item);
      break;
    }
    case "clothes": {
      const item = buildClothes(CLOTHES[i].id);
      item.scale.setScalar(1.15);
      item.position.y = 0.4;
      g.add(item);
      break;
    }
    case "heal": {
      const id = ITEMS[i].id;
      if (look() !== "earth") {
        g.add({ moon: lunarItem, mars: martianItem, saturn: saturnianItem, sun: solarItem, meteor: meteoricItem }[look() as "moon"](id));
        break;
      }
      if (id === "heart") {
        const red = 0xff3a5a;
        for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
          box(g, 0.13, 0.13, 0.13, red, x * 0.13, 0.4 + y * 0.13, 0, { emissive: red, glow: 0.8, shadow: false });
        }
      } else {
        const c = id === "hp-potion" ? 0xff4a4a : 0x4a7aff;
        box(g, 0.36, 0.42, 0.36, c, 0, 0.25, 0, { emissive: c, glow: 0.9 });
        box(g, 0.16, 0.18, 0.16, 0xdde8f0, 0, 0.55, 0);
        box(g, 0.18, 0.1, 0.18, 0x8a5a30, 0, 0.68, 0);
        box(g, 0.3, 0.32, 0.3, c, 0.5, 0.17, 0.25, { emissive: c, glow: 0.9 });
        box(g, 0.3, 0.32, 0.3, c, -0.45, 0.17, -0.2, { emissive: c, glow: 0.9 });
      }
      break;
    }
  }
  return g;
}

/** What each altar is made of: foot, block, light, the four pillars from bottom to top, the drape and the planet on the wall. */
const ALTAR_STYLE: Record<Planet, { foot: number; block: number; light: number; low: number; mid: number; crown: number; tip: number; drape: number; disc: number; spots: number }> = {
  earth: { foot: 0x6b4a2b, block: 0x3f9a45, light: 0x2f8af0, low: 0x6b4a2b, mid: 0x6b4a2b, crown: 0x3f9a45, tip: 0x5fc24a, drape: 0x1c5a9a, disc: 0x2f8af0, spots: 0x5fc24a },
  moon: { foot: 0x7c7a90, block: 0xc8c6d6, light: 0xb490ff, low: 0xa9a7b8, mid: 0xf2f4f8, crown: 0x7c7a90, tip: 0xc9b0ff, drape: 0x3a3658, disc: 0xe4e2f2, spots: 0xa9a7b8 },
  mars: { foot: 0x43201a, block: 0xa8482a, light: 0xff5a2a, low: 0x8a3f2a, mid: 0xc4552c, crown: 0x8a3f2a, tip: 0xff5a2a, drape: 0x5e1c14, disc: 0xd8603a, spots: 0x8a3f2a },
  saturn: { foot: 0x231a45, block: 0x5a3d9a, light: 0x3affd8, low: 0xe8b84a, mid: 0x5a3d9a, crown: 0xe8b84a, tip: 0x3affd8, drape: 0x2f2360, disc: 0xf0d090, spots: 0xc89a50 },
  sun: { foot: 0x5a1e08, block: 0xe8641a, light: 0xffd23a, low: 0x8a2f10, mid: 0xff8a1a, crown: 0xffc02a, tip: 0xfff06a, drape: 0x8a2410, disc: 0xffc02a, spots: 0xffee9a },
  meteor: { foot: 0x15121a, block: 0x37323d, light: 0xff5a10, low: 0x26222b, mid: 0x5c5764, crown: 0x26222b, tip: 0xffc020, drape: 0x4a1408, disc: 0x4a4552, spots: 0xff5a10 },
};

/** The altar of a planet's strongest weapon: a glowing block of that planet, four pillars leaning in over the weapon, and the planet on the wall. */
function altar(group: Group, planet: Planet, z: number): void {
  const x = ALTAR_X, c = ALTAR_STYLE[planet], light = { emissive: c.light, glow: 0.8, shadow: false };
  box(group, 2.2, 0.35, 2.2, c.foot, x, 0.17, z);
  box(group, 1.8, 0.6, 1.8, c.block, x, 0.6, z);
  box(group, 1.0, 0.07, 1.0, c.light, x, 0.93, z, light);
  for (const s of [-1, 1]) {
    box(group, 1.84, 0.05, 0.06, c.light, x, 0.4, z + s * 0.91, light); // streams of light at the foot
    box(group, 0.06, 0.05, 1.84, c.light, x + s * 0.91, 0.4, z, light);
  }
  // Pillars: trees on Earth, masts on the Moon, rocks full of lava on Mars, ringed columns on Saturn, torches on the Sun, black rocks on fire on the Meteorite.
  const leafy = planet === "earth" || planet === "sun", tip = planet === "earth" ? { shadow: false } : { emissive: c.tip, glow: 0.9, shadow: false };
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    box(group, 0.32, 1.5, 0.32, c.low, x + sx * 0.95, 0.75, z + sz * 0.95);
    box(group, 0.26, 1.1, 0.26, c.mid, x + sx * 0.88, 2.0, z + sz * 0.88);
    if (planet === "saturn") box(group, 0.62, 0.07, 0.62, c.crown, x + sx * 0.88, 2.1, z + sz * 0.88);
    if (planet === "mars" || planet === "meteor") box(group, 0.34, 0.1, 0.34, c.light, x + sx * 0.88, 1.75, z + sz * 0.88, light);
    box(group, leafy ? 0.6 : 0.34, leafy ? 0.55 : 0.7, leafy ? 0.6 : 0.34, c.crown, x + sx * 0.74, 2.9, z + sz * 0.74);
    box(group, leafy ? 0.36 : 0.2, 0.34, leafy ? 0.36 : 0.2, c.tip, x + sx * 0.66, 3.36, z + sz * 0.66, tip);
  }
  // The planet, on a drape on the wall behind.
  const w = W / 2, disc = { emissive: c.disc, glow: 0.35, shadow: false };
  box(group, 0.1, 3.4, 2.7, c.drape, w - 0.12, 2.2, z);
  box(group, 0.1, 0.9, 1.3, c.disc, w - 0.2, 3.0, z, disc);
  box(group, 0.1, 1.3, 0.9, c.disc, w - 0.21, 3.0, z, disc);
  for (const [y, dz, h, l] of [[3.2, -0.25, 0.5, 0.5], [2.8, 0.3, 0.5, 0.4], [3.4, 0.3, 0.25, 0.3]]) box(group, 0.12, h, l, c.spots, w - 0.26, y, z + dz, { shadow: false });
  if (planet === "saturn") box(group, 0.08, 0.14, 2.3, c.light, w - 0.34, 3.0, z, light).rotation.x = 0.35;
  if (planet === "sun") for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.39;
    box(group, 0.07, 0.12, 0.3, c.light, w - 0.19, 3.0 + Math.sin(a) * 0.92, z + Math.cos(a) * 0.92, light).rotation.x = -a;
  }
  const halo = new Mesh(new RingGeometry(1.3, 1.5, 40), new MeshBasicMaterial({ color: c.light, transparent: true, opacity: 0.6, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(x - 0.35, 0.03, z);
  group.add(halo);
}

/** Things on the walls and in the corners that say what the shop is. */
function decorate(group: Group, kind: ShopKind, rand: () => number): void {
  const back = -D / 2 + 0.3;
  switch (kind) {
    case "armory":
      for (const x of [-4.5, -3.3, 3.3, 4.5]) {
        const c = [0xa8402e, 0x2f6ad8, 0xffc93a][Math.floor(rand() * 3)];
        box(group, 0.9, 1.1, 0.1, c, x, 2.4, back);
        box(group, 0.3, 0.3, 0.12, 0xc9d0d8, x, 2.45, back + 0.02);
      }
      for (const a of ALTARS) altar(group, a.look, a.z);
      // Anvil and barrel in the back left corner, out of the aisles.
      box(group, 1.0, 0.5, 0.6, 0x3a3a42, -W / 2 + 3.6, 0.65, back + 1.2);
      box(group, 0.6, 0.4, 0.4, 0x2a2a32, -W / 2 + 3.6, 0.2, back + 1.2);
      box(group, 0.8, 1.0, 0.8, 0x7a5530, -W / 2 + 1.6, 0.5, back + 1.2);
      break;
    case "magic":
      for (const x of [-4.6, -3.2, 3.2, 4.6]) {
        box(group, 1.3, 3, 0.5, 0x4a3020, x, 1.5, back);
        for (let y = 0; y < 4; y++) for (let k = 0; k < 5; k++) {
          box(group, 0.18, 0.45, 0.35, [0xa8402e, 0x2f6ad8, 0x3a7a4a, 0xffc93a][(k + y) % 4], x - 0.45 + k * 0.22, 0.45 + y * 0.7, back + 0.05, { shadow: false });
        }
      }
      // The cauldron, in the back corner, clear of the spell stands.
      box(group, 1.1, 0.7, 1.1, 0x2a2a2a, -W / 2 + 1.6, 0.35, back + 1.4);
      box(group, 0.9, 0.1, 0.9, 0x6dff8a, -W / 2 + 1.6, 0.72, back + 1.4, { emissive: 0x3aff6a, glow: 1.2, shadow: false });
      break;
    case "heal":
      for (const x of [-4.2, 4.2]) {
        box(group, 2.4, 0.1, 0.5, 0x8a6538, x, 1.6, back);
        box(group, 2.4, 0.1, 0.5, 0x8a6538, x, 2.4, back);
        for (let k = 0; k < 6; k++) {
          const c = k % 2 ? 0xff4a4a : 0x4a7aff;
          box(group, 0.22, 0.3, 0.22, c, x - 1 + k * 0.4, 1.8 + (k % 3 === 0 ? 0.8 : 0), back + 0.05, { emissive: c, glow: 0.6, shadow: false });
        }
      }
      box(group, 0.9, 0.25, 0.1, 0xd8434a, 0, 2.6, back, { emissive: 0xd8434a, glow: 0.5 });
      box(group, 0.25, 0.9, 0.1, 0xd8434a, 0, 2.6, back, { emissive: 0xd8434a, glow: 0.5 });
      break;
    case "gear":
      for (const x of [-4.6, -3.4, 3.4, 4.6]) {
        box(group, 0.9, 1.0, 0.1, 0x6b4a2b, x, 2.4, back);
        box(group, 0.26, 0.26, 0.12, 0xffc93a, x, 2.4, back + 0.02);
      }
      for (let k = 0; k < 4; k++) box(group, 0.34, 0.34, 0.34, 0x1d1a26, -4.8 + (k % 2) * 0.4, 0.17 + Math.floor(k / 2) * 0.34, back + 0.9);
      box(group, 1.2, 0.8, 0.8, 0x7a5530, 4.8, 0.4, back + 0.9);
      break;
    case "clothes":
      // Mirrors, and rails of clothes on the back wall.
      for (const x of [-6.1, 6.1]) {
        box(group, 1.2, 2.6, 0.12, 0xd8c8a0, x, 1.5, back);
        box(group, 1.0, 2.4, 0.14, 0xcfefff, x, 1.5, back + 0.02, { emissive: 0x8fd8ff, glow: 0.35 });
      }
      for (const x of [-4, 4]) {
        box(group, 2.4, 0.08, 0.08, 0x8a8a8a, x, 2.5, back + 0.25);
        for (let k = 0; k < 7; k++) box(group, 0.16, 1, 0.5, [0xffc93a, 0x25b5c9, 0xc8323c, 0x3f6ea8, 0xff7a2f, 0x7a4bd0, 0x54c45e][(k + (x > 0 ? 3 : 0)) % 7], x - 0.96 + k * 0.32, 1.95, back + 0.27, { shadow: false });
      }
      break;
    case "skins":
      for (const x of [-4.4, 4.4]) {
        box(group, 1.4, 2.6, 0.12, 0xd8c8a0, x, 1.5, back);
        box(group, 1.2, 2.4, 0.14, 0xcfefff, x, 1.5, back + 0.02, { emissive: 0x8fd8ff, glow: 0.35 });
      }
      for (let k = 0; k < 7; k++) {
        box(group, 0.12, 0.9, 0.5, [0xff6b8a, 0xffe066, 0x9b7bff, 0x6dd8ff][k % 4], -2.4 + k * 0.25, 2.6, back + 0.2, { shadow: false });
      }
      box(group, 3.6, 0.08, 0.08, 0x8a8a8a, -1.6, 3.1, back + 0.2);
      break;
  }
}
