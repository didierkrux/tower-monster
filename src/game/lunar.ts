// On the moon, and in its Tower, everything a Meebit wears, holds or buys takes a space look: laser blades,
// astronaut suits, capsules... It is only a look: the same things, with the same strength and price.
import { Group, Mesh, MeshStandardMaterial, SphereGeometry } from "three";
import type { ClothesId, GearId, WeaponDef } from "./catalog";
import { box, keepMaterial } from "./voxel";

let on = false;
/** Follows where the player is (game.ts); models built from then on have that look. */
export function setLunar(moon: boolean): void {
  on = moon;
}
export function isLunar(): boolean {
  return on;
}

const WHITE = 0xf2f4f8, GREY = 0xb4bac8, DARK = 0x2a2f3e, ORANGE = 0xff8a2a, PINK = 0xff5fb0, CYAN = 0x5ae0ff, ROCK = 0xa9a7b8, PIT = 0x7c7a90, GOLD = 0xffc93a;
const lit = (color: number, glow = 1.2) => ({ emissive: color, glow });

/** Blue for the plain one, orange for iron and steel, pink for crystal. */
const beamOf = (w: WeaponDef): number => (w.id.includes("crystal") || w.style === "crystal" ? PINK : /iron|steel/.test(w.id) ? ORANGE : CYAN);

/** Same grip and length as the weapon on Earth (see weapons.ts), so it is held and swung the same. */
export function lunarWeapon(w: WeaponDef): Group {
  const g = new Group(), c = beamOf(w), glow = lit(c);
  switch (w.style) {
    case "sword":
    case "crystal":
      box(g, 0.07, 0.07, 0.26, WHITE, 0, 0, -0.03);
      box(g, 0.085, 0.085, 0.04, DARK, 0, 0, -0.08);
      box(g, 0.085, 0.085, 0.04, DARK, 0, 0, 0.0);
      box(g, 0.1, 0.1, 0.05, GREY, 0, 0, 0.12);
      if (w.style === "crystal") for (const s of [-1, 1]) box(g, 0.05, 0.05, 0.2, c, s * 0.13, 0, 0.2, glow); // side beams
      box(g, 0.065, 0.055, 0.82, c, 0, 0, 0.55, glow);
      break;
    case "void": {
      const red = lit(0xff1028, 1.3), BLACK = 0x0c0a10;
      box(g, 0.07, 0.07, 0.28, BLACK, 0, 0, -0.03);
      box(g, 0.09, 0.09, 0.04, 0x9a0008, 0, 0, -0.1, red);
      box(g, 0.4, 0.09, 0.09, 0x2c2436, 0, 0, 0.13);
      for (const s of [-1, 1]) box(g, 0.055, 0.055, 0.3, 0xff1028, s * 0.18, 0, 0.32, red);
      box(g, 0.07, 0.06, 1.0, 0xff1028, 0, 0, 0.67, red);
      // splinters of night floating round the beam
      for (const [x, z] of [[0.09, 0.42], [-0.09, 0.58], [0.09, 0.76], [-0.09, 0.92], [0.09, 1.08]]) box(g, 0.06, 0.09, 0.09, BLACK, x, 0, z);
      break;
    }
    case "spear":
      box(g, 0.05, 0.05, 1.7, WHITE, 0, 0, 0.45);
      for (const z of [-0.2, 0.25, 0.9]) box(g, 0.075, 0.075, 0.07, DARK, 0, 0, z);
      for (const s of [-1, 1]) box(g, 0.08, 0.03, 0.18, ORANGE, s * 0.06, 0, -0.3); // rocket fins
      box(g, 0.12, 0.12, 0.08, GREY, 0, 0, 1.3);
      box(g, 0.075, 0.075, 0.3, c, 0, 0, 1.47, glow);
      box(g, 0.04, 0.04, 0.1, c, 0, 0, 1.66, glow);
      break;
    case "axe":
      box(g, 0.06, 0.06, 0.95, WHITE, 0, 0, 0.3);
      box(g, 0.08, 0.08, 0.07, DARK, 0, 0, 0.1);
      box(g, 0.1, 0.2, 0.26, GREY, 0, 0.06, 0.66);
      box(g, 0.06, 0.12, 0.42, c, 0, 0.27, 0.66, glow); // a blade of light
      box(g, 0.07, 0.12, 0.12, ORANGE, 0, -0.1, 0.66);
      break;
    case "hammer":
      // a piece of the moon on a stick, cracked with light
      box(g, 0.07, 0.07, 0.95, WHITE, 0, 0, 0.3);
      box(g, 0.09, 0.09, 0.07, DARK, 0, 0, 0.1);
      box(g, 0.5, 0.32, 0.32, ROCK, 0, 0, 0.82);
      box(g, 0.36, 0.38, 0.38, ROCK, 0, 0, 0.82);
      for (const [x, z] of [[-0.09, 0.76], [0.08, 0.9]]) box(g, 0.11, 0.4, 0.09, PIT, x, 0, z);
      for (const s of [-1, 1]) box(g, 0.05, 0.22, 0.22, c, s * 0.245, 0, 0.82, glow);
      break;
    case "bow":
      box(g, 0.08, 0.08, 0.2, DARK, 0, -0.06, 0);
      box(g, 0.05, 0.04, 0.1, c, 0, -0.1, 0, glow);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.07, 0.22, WHITE, 0, -0.04, s * 0.2);
        box(g, 0.065, 0.065, 0.2, WHITE, 0, 0.02, s * 0.4);
        box(g, 0.075, 0.1, 0.1, c, 0, 0.08, s * 0.54, glow);
      }
      box(g, 0.02, 0.02, 1.1, c, 0, 0.12, 0, glow); // a string of light
      break;
  }
  return g;
}

const ball = keepMaterial(new SphereGeometry(1, 18, 14));
const glasses = [0xcfe8ff, 0xff9ad8].map((color) => keepMaterial(new MeshStandardMaterial({ color, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false })));
/** A bubble of clear (or pink) glass. */
function glass(g: Group, r: number, y: number, pink = false): void {
  const m = new Mesh(ball, glasses[pink ? 1 : 0]);
  m.scale.setScalar(r);
  m.position.y = y;
  g.add(m);
}

/** Same place on the body as the armour on Earth (see gear.ts). */
export function lunarGear(id: GearId): Group {
  const g = new Group(), crystal = id.startsWith("crystal"), main = crystal ? 0xc9b8ff : WHITE, trim = crystal ? GOLD : GREY, c = crystal ? PINK : CYAN;
  switch (id) {
    case "vest":
    case "crystal-vest":
      // a space suit's chest, with its control panel and air pack
      for (const z of [0.17, -0.17]) box(g, 0.48, 0.46, 0.07, main, 0, 0.1, z);
      for (const s of [-1, 1]) box(g, 0.07, 0.46, 0.34, main, s * 0.235, 0.1, 0);
      box(g, 0.58, 0.07, 0.45, crystal ? GOLD : ORANGE, 0, -0.07, 0);
      box(g, 0.24, 0.16, 0.05, DARK, 0, 0.12, 0.215);
      box(g, 0.07, 0.07, 0.04, c, -0.06, 0.13, 0.235, lit(c));
      box(g, 0.05, 0.05, 0.04, ORANGE, 0.06, 0.14, 0.235, lit(ORANGE));
      box(g, 0.36, 0.42, 0.16, trim, 0, 0.1, -0.28);
      for (const s of [-1, 1]) {
        box(g, 0.13, 0.48, 0.13, main, s * 0.13, 0.1, -0.38);
        box(g, 0.09, 0.07, 0.09, c, s * 0.13, -0.16, -0.38, lit(c, 1.6)); // jets
      }
      break;
    case "helmet":
    case "crystal-helmet":
      glass(g, 0.43, 0.3, crystal);
      box(g, 0.6, 0.1, 0.56, main, 0, -0.03, 0);
      box(g, 0.64, 0.04, 0.6, trim, 0, -0.01, 0);
      for (const s of [-1, 1]) {
        box(g, 0.08, 0.2, 0.2, main, s * 0.42, 0.28, 0); // earphones
        box(g, 0.03, 0.1, 0.1, c, s * 0.465, 0.28, 0, lit(c));
      }
      box(g, 0.03, 0.26, 0.03, trim, 0.42, 0.5, 0);
      box(g, 0.08, 0.08, 0.08, crystal ? GOLD : ORANGE, 0.42, 0.66, 0, lit(crystal ? GOLD : ORANGE));
      if (crystal) for (const x of [-0.14, 0, 0.14]) box(g, 0.08, x ? 0.14 : 0.22, 0.08, PINK, x, x ? 0.76 : 0.81, 0, lit(PINK, 0.8));
      break;
    case "shield":
    case "crystal-shield":
      // a dish, or a panel of light
      box(g, 0.5, 0.05, 0.36, main, 0, 0, 0);
      box(g, 0.36, 0.06, 0.5, main, 0, 0, 0);
      box(g, 0.3, 0.09, 0.3, trim, 0, 0.01, 0);
      box(g, 0.14, 0.15, 0.14, c, 0, 0.02, 0, lit(c));
      if (crystal) for (const s of [-1, 1]) {
        box(g, 0.06, 0.09, 0.4, PINK, s * 0.27, 0, 0, lit(PINK));
        box(g, 0.4, 0.09, 0.06, PINK, 0, 0, s * 0.27, lit(PINK));
      }
      break;
    case "nuke":
      // a little rocket
      box(g, 0.32, 0.32, 0.5, WHITE, 0, 0, 0);
      box(g, 0.24, 0.24, 0.16, PINK, 0, 0, 0.32);
      box(g, 0.12, 0.12, 0.12, PINK, 0, 0, 0.45);
      box(g, 0.34, 0.34, 0.07, DARK, 0, 0, 0.1);
      box(g, 0.56, 0.06, 0.2, ORANGE, 0, 0, -0.22);
      box(g, 0.06, 0.56, 0.2, ORANGE, 0, 0, -0.22);
      box(g, 0.2, 0.2, 0.1, 0xffd86a, 0, 0, -0.32, lit(0xff9a2a, 2));
      break;
    case "bomb":
      // a meteorite about to burst
      box(g, 0.36, 0.28, 0.28, ROCK, 0, 0, 0);
      box(g, 0.28, 0.36, 0.3, ROCK, 0, 0, 0);
      box(g, 0.3, 0.3, 0.36, ROCK, 0, 0, 0);
      box(g, 0.1, 0.1, 0.4, ORANGE, 0.05, 0.05, 0, lit(ORANGE, 1.8));
      box(g, 0.4, 0.09, 0.09, ORANGE, 0, -0.05, 0.03, lit(ORANGE, 1.8));
      box(g, 0.09, 0.4, 0.09, ORANGE, -0.05, 0, -0.04, lit(ORANGE, 1.8));
      break;
    case "boots":
      for (const x of [-0.15, 0.15]) {
        box(g, 0.21, 0.3, 0.23, WHITE, x, 0.2, 0);
        box(g, 0.21, 0.14, 0.38, WHITE, x, 0.12, 0.08);
        box(g, 0.24, 0.05, 0.27, ORANGE, x, 0.3, 0);
        box(g, 0.24, 0.07, 0.42, DARK, x, 0.03, 0.08);
        box(g, 0.14, 0.05, 0.24, CYAN, x, -0.03, 0.08, lit(CYAN, 1.8)); // floating on light
      }
      break;
    case "clover":
      // grown under glass
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) box(g, 0.15, 0.15, 0.06, 0x4affa0, x, 0.32 + y, 0, lit(0x1ab86a, 0.8));
      box(g, 0.04, 0.2, 0.04, 0x2a9a6a, 0.02, 0.12, 0);
      box(g, 0.42, 0.1, 0.42, WHITE, 0, -0.01, 0);
      box(g, 0.46, 0.04, 0.46, ORANGE, 0, -0.03, 0);
      glass(g, 0.3, 0.3);
      break;
  }
  return g;
}

/** Potions in capsules, and a heart with moons round it. */
export function lunarItem(id: string): Group {
  const g = new Group();
  if (id === "heart") {
    for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
      box(g, 0.13, 0.13, 0.13, PINK, x * 0.13, 0.4 + y * 0.13, 0, { ...lit(PINK, 0.9), shadow: false });
    }
    for (const [x, y] of [[-0.45, 0.72], [0.46, 0.3], [-0.38, 0.22]]) box(g, 0.1, 0.1, 0.1, 0xffe9a8, x, y, 0.1, { ...lit(0xffc56a), shadow: false });
    return g;
  }
  const c = id === "hp-potion" ? 0xff4a6a : 0x4a9aff;
  for (const [x, z, k] of [[0, 0, 1], [0.44, 0.2, 0.75], [-0.42, -0.15, 0.75]]) {
    box(g, 0.24 * k, 0.4 * k, 0.24 * k, c, x, 0.32 * k, z, lit(c, 0.9));
    for (const y of [0.07, 0.57]) box(g, 0.32 * k, 0.12 * k, 0.32 * k, WHITE, x, y * k, z);
    box(g, 0.14 * k, 0.08 * k, 0.14 * k, ORANGE, x, 0.66 * k, z);
  }
  return g;
}

/** Colours the clothes swap for (see clothes.ts). */
export const LUNAR_CLOTHES: Record<ClothesId, Record<number, number>> = {
  "monster-tee": { 0xffc93a: 0xeef0f7, 0xf7bd2c: 0xdfe3ee, 0x54c45e: 0xff5fb0 },
  "summer-shirt": { 0x25b5c9: 0x1d1848, 0xffe14d: 0xfff0a0, 0x1c8f6a: 0x7d5cff, 0xff9a3c: 0x5ae0ff, 0xfff3d6: 0xcfd4e6, 0x8a5a30: 0xff8a2a },
  sweater: { 0xc8323c: 0x37307c, 0xb82a34: 0x2d2768, 0x2f8f5a: 0xff5fb0, 0xe9dcc8: 0xcfd4e6 },
  "ripped-jeans": { 0x3f6ea8: 0xc4c9d8, 0x4a7ab4: 0xd6dae6, 0x38649c: 0xb2b8ca, 0x2a4c78: 0x6a7084, 0x6b4a2b: 0xff8a2a, 0xd9a53a: 0xff8a2a, 0x32588a: 0x9aa0b4, 0x8fb4dc: 0xeef0f7, 0xb9d2ee: 0xffffff },
  shorts: { 0xff7a2f: 0x6a4ae0, 0xf56e24: 0x5f40d0, 0xffffff: 0x5ae0ff },
  "high-tops": { 0xd8222e: 0xff8a2a, 0x1a1a20: 0x9aa0b4 },
  cap: { 0x2a4fb0: 0xeef0f7, 0x2546a0: 0xdfe3ee, 0x1d3a86: 0xff8a2a, 0x173070: 0xc8641a, 0xf6f6f6: 0x5f40d0, 0x54c45e: 0xff5fb0 },
  beanie: { 0x7a4bd0: 0xc4c9d8, 0x6c40bc: 0xb2b8ca, 0xfff6ea: 0xff5fb0, 0xe6dccb: 0xe64a9a, 0xffffff: 0xff8ac8 },
};
