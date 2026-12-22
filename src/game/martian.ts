// The look of everything on Mars (see look.ts): rust and copper, burning rock, and ice from under the ground.
import { Group } from "three";
import type { ClothesId, GearId, WeaponDef } from "./catalog";
import { glass } from "./lunar";
import { box } from "./voxel";

const RUST = 0xc4552c, DARK = 0x43201a, SAND = 0xf2cfa4, STEEL = 0x94827a, COPPER = 0xe08a4a, AMBER = 0xffb03a, LAVA = 0xff4326, ICE = 0x5affe6, PANEL = 0x2f4aa8, ROCK = 0x8a3f2a;
const lit = (color: number, glow = 1.1) => ({ emissive: color, glow });

/** Amber for the plain one, lava for iron and steel, ice for crystal. */
const heartOf = (w: WeaponDef): number => (w.id.includes("crystal") || w.style === "crystal" ? ICE : /iron|steel/.test(w.id) ? LAVA : AMBER);

/** Same grip and length as the weapon on Earth (see weapons.ts), so it is held and swung the same. */
export function martianWeapon(w: WeaponDef): Group {
  const g = new Group(), c = heartOf(w), glow = lit(c);
  switch (w.style) {
    case "sword":
    case "crystal":
      // a blade of red rock in steps, with a burning (or frozen) heart
      box(g, 0.07, 0.07, 0.26, DARK, 0, 0, -0.03);
      box(g, 0.1, 0.1, 0.06, COPPER, 0, 0, -0.17);
      box(g, 0.34, 0.09, 0.08, COPPER, 0, 0, 0.13);
      for (const s of [-1, 1]) box(g, 0.07, 0.07, 0.12, RUST, s * 0.17, 0, 0.18);
      box(g, 0.15, 0.05, 0.28, RUST, 0, 0, 0.31);
      box(g, 0.12, 0.045, 0.26, ROCK, 0, 0, 0.57);
      box(g, 0.08, 0.04, 0.2, RUST, 0, 0, 0.79);
      box(g, 0.045, 0.07, 0.68, c, 0, 0, 0.52, glow);
      if (w.style === "crystal") for (const s of [-1, 1]) for (const z of [0.36, 0.6]) box(g, 0.07, 0.06, 0.12, ICE, s * 0.1, 0, z, glow);
      break;
    case "void":
      box(g, 0.07, 0.07, 0.28, 0x0c0a10, 0, 0, -0.03);
      box(g, 0.44, 0.1, 0.1, 0x2a0c0c, 0, 0, 0.13);
      box(g, 0.19, 0.05, 0.96, 0x140a0c, 0, 0, 0.65);
      box(g, 0.11, 0.045, 0.14, 0x140a0c, 0, 0, 1.19);
      // cracked with lava
      for (const [x, z, l] of [[0, 0.34, 0.3], [0.05, 0.62, 0.2], [-0.04, 0.84, 0.18], [0.02, 1.05, 0.14]]) box(g, 0.035, 0.07, l, 0xff2a10, x, 0, z, lit(0xff2a10, 1.6));
      for (const s of [-1, 1]) box(g, 0.08, 0.12, 0.16, 0xff2a10, s * 0.2, 0, 0.22, lit(0xff2a10, 1.3));
      break;
    case "spear":
      // a drill
      box(g, 0.05, 0.05, 1.7, STEEL, 0, 0, 0.45);
      for (const z of [-0.2, 0.25, 0.9]) box(g, 0.08, 0.08, 0.1, RUST, 0, 0, z);
      box(g, 0.17, 0.17, 0.1, COPPER, 0, 0, 1.27);
      box(g, 0.13, 0.13, 0.12, c, 0, 0, 1.37, glow);
      box(g, 0.1, 0.1, 0.12, COPPER, 0, 0, 1.48);
      box(g, 0.065, 0.065, 0.12, c, 0, 0, 1.59, glow);
      box(g, 0.035, 0.035, 0.1, COPPER, 0, 0, 1.68);
      break;
    case "axe":
      box(g, 0.06, 0.06, 0.95, DARK, 0, 0, 0.3);
      for (const z of [-0.05, 0.12, 0.29]) box(g, 0.08, 0.08, 0.05, COPPER, 0, 0, z);
      box(g, 0.1, 0.2, 0.22, STEEL, 0, 0.05, 0.66);
      box(g, 0.07, 0.16, 0.34, RUST, 0, 0.2, 0.66);
      box(g, 0.045, 0.1, 0.48, c, 0, 0.31, 0.66, glow);
      box(g, 0.06, 0.1, 0.1, COPPER, 0, -0.1, 0.66);
      box(g, 0.04, 0.1, 0.05, c, 0, -0.18, 0.66, glow);
      break;
    case "hammer":
      // a rover's wheel at each end
      box(g, 0.07, 0.07, 0.95, STEEL, 0, 0, 0.3);
      box(g, 0.09, 0.09, 0.2, RUST, 0, 0, 0.05);
      box(g, 0.5, 0.16, 0.16, COPPER, 0, 0, 0.82);
      for (const s of [-1, 1]) {
        box(g, 0.16, 0.42, 0.28, DARK, s * 0.2, 0, 0.82);
        box(g, 0.15, 0.28, 0.42, DARK, s * 0.2, 0, 0.82);
        box(g, 0.05, 0.2, 0.2, c, s * 0.275, 0, 0.82, glow);
      }
      break;
    case "bow":
      box(g, 0.09, 0.09, 0.2, DARK, 0, -0.06, 0);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.07, 0.22, RUST, 0, -0.04, s * 0.2);
        box(g, 0.065, 0.065, 0.2, COPPER, 0, 0.02, s * 0.4);
        box(g, 0.24, 0.03, 0.16, PANEL, 0, -0.085, s * 0.24, lit(0x1a2a78, 0.5)); // solar panels
        box(g, 0.08, 0.1, 0.1, c, 0, 0.08, s * 0.54, glow);
      }
      box(g, 0.02, 0.02, 1.1, c, 0, 0.12, 0, glow);
      break;
  }
  return g;
}

/** Same place on the body as the armour on Earth (see gear.ts). */
export function martianGear(id: GearId): Group {
  const g = new Group(), crystal = id.startsWith("crystal"), main = crystal ? 0x9af0e4 : RUST, trim = crystal ? 0xffd9a0 : SAND, c = crystal ? ICE : AMBER;
  switch (id) {
    case "vest":
    case "crystal-vest":
      // an explorer's suit, with its water tank
      for (const z of [0.17, -0.17]) box(g, 0.48, 0.46, 0.07, main, 0, 0.1, z);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.46, 0.34, main, s * 0.235, 0.1, 0);
        box(g, 0.08, 0.44, 0.05, trim, s * 0.15, 0.1, 0.193); // straps
        box(g, 0.1, 0.09, 0.07, DARK, s * 0.15, 0.02, 0.215);
      }
      box(g, 0.58, 0.07, 0.45, DARK, 0, -0.07, 0);
      box(g, 0.12, 0.05, 0.05, c, 0, -0.07, 0.215, lit(c));
      box(g, 0.38, 0.4, 0.12, trim, 0, 0.1, -0.26);
      box(g, 0.22, 0.44, 0.18, 0x3aa8ff, 0, 0.1, -0.37, lit(0x1a6ad8, 0.7));
      for (const y of [-0.08, 0.28]) box(g, 0.26, 0.05, 0.22, STEEL, 0, y, -0.37);
      break;
    case "helmet":
    case "crystal-helmet":
      glass(g, 0.43, 0.3, crystal ? "ice" : "amber");
      box(g, 0.62, 0.11, 0.58, main, 0, -0.03, 0);
      box(g, 0.66, 0.04, 0.62, trim, 0, 0, 0);
      box(g, 0.14, 0.09, 0.5, main, 0, 0.72, -0.04); // a crest with a lamp
      box(g, 0.12, 0.11, 0.08, c, 0, 0.7, 0.23, lit(c, 1.8));
      for (const s of [-1, 1]) box(g, 0.07, 0.2, 0.18, main, s * 0.42, 0.28, 0);
      if (crystal) for (const [x, y] of [[-0.12, 0.8], [0, 0.86], [0.12, 0.8]]) box(g, 0.07, 0.2, 0.07, ICE, x, y, -0.12, lit(ICE, 0.7));
      break;
    case "shield":
    case "crystal-shield":
      // a solar panel, or a slab of ice
      box(g, 0.56, 0.05, 0.56, main, 0, 0, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.22, 0.05, 0.22, crystal ? ICE : PANEL, sx * 0.13, 0.015, sz * 0.13, crystal ? lit(ICE, 0.7) : lit(0x1a2a78, 0.6));
      box(g, 0.13, 0.09, 0.13, trim, 0, 0.026, 0);
      break;
    case "nuke":
      // a bomb of lava in its cage
      box(g, 0.3, 0.3, 0.46, LAVA, 0, 0, 0, lit(LAVA, 1.2));
      for (const z of [-0.19, 0, 0.19]) box(g, 0.37, 0.37, 0.06, DARK, 0, 0, z);
      for (const s of [-1, 1]) box(g, 0.06, 0.34, 0.5, DARK, s * 0.14, 0, 0);
      box(g, 0.2, 0.2, 0.12, COPPER, 0, 0, 0.29);
      box(g, 0.54, 0.05, 0.16, COPPER, 0, 0, -0.29);
      box(g, 0.05, 0.54, 0.16, COPPER, 0, 0, -0.29);
      break;
    case "bomb":
      // a piece of volcano
      box(g, 0.38, 0.24, 0.38, ROCK, 0, -0.08, 0);
      box(g, 0.28, 0.24, 0.28, RUST, 0, 0.06, 0);
      box(g, 0.18, 0.12, 0.18, DARK, 0, 0.2, 0);
      box(g, 0.1, 0.14, 0.1, AMBER, 0, 0.23, 0, lit(AMBER, 2));
      for (const [x, z] of [[0.12, 0.1], [-0.1, 0.12], [0.02, -0.13]]) box(g, 0.07, 0.3, 0.09, LAVA, x, 0.01, z, lit(LAVA, 1.6));
      break;
    case "boots":
      for (const x of [-0.15, 0.15]) {
        box(g, 0.21, 0.3, 0.23, RUST, x, 0.2, 0);
        box(g, 0.21, 0.14, 0.38, RUST, x, 0.12, 0.08);
        box(g, 0.24, 0.05, 0.27, SAND, x, 0.3, 0);
        box(g, 0.25, 0.08, 0.43, DARK, x, 0.03, 0.08);
        box(g, 0.13, 0.05, 0.1, AMBER, x, 0.17, 0.23, lit(AMBER));
      }
      break;
    case "clover":
      // the first plant of Mars, under its dome
      box(g, 0.42, 0.1, 0.42, RUST, 0, -0.01, 0);
      box(g, 0.34, 0.06, 0.34, 0x5a2a1a, 0, 0.04, 0);
      box(g, 0.04, 0.24, 0.04, 0x3a8a3a, 0, 0.16, 0);
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) box(g, 0.15, 0.15, 0.06, 0x6adf4a, x, 0.34 + y, 0, lit(0x2a8a1a, 0.6));
      glass(g, 0.32, 0.3, "ice");
      break;
  }
  return g;
}

/** Flasks of lava and of melted ice, and a heart of glowing rock. */
export function martianItem(id: string): Group {
  const g = new Group();
  if (id === "heart") {
    for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
      const hot = (x + y) % 2 !== 0;
      box(g, 0.13, 0.13, 0.13, hot ? LAVA : RUST, x * 0.13, 0.4 + y * 0.13, 0, { ...lit(LAVA, hot ? 1.3 : 0.25), shadow: false });
    }
    return g;
  }
  const c = id === "hp-potion" ? LAVA : 0x3ab8ff;
  for (const [x, z, k] of [[0, 0, 1], [0.44, 0.2, 0.75], [-0.42, -0.15, 0.75]]) {
    box(g, 0.34 * k, 0.24 * k, 0.34 * k, c, x, 0.2 * k, z, lit(c, 0.9));
    box(g, 0.4 * k, 0.1 * k, 0.4 * k, RUST, x, 0.06 * k, z);
    box(g, 0.22 * k, 0.18 * k, 0.22 * k, c, x, 0.4 * k, z, lit(c, 0.9));
    box(g, 0.26 * k, 0.08 * k, 0.26 * k, COPPER, x, 0.52 * k, z);
  }
  return g;
}

/** Colours the clothes swap for (see clothes.ts). */
export const MARTIAN_CLOTHES: Record<ClothesId, Record<number, number>> = {
  "monster-tee": { 0xffc93a: 0xd2592e, 0xf7bd2c: 0xc44f26, 0x54c45e: 0x5affe6 },
  "summer-shirt": { 0x25b5c9: 0x7a2a1c, 0xffe14d: 0xffb03a, 0x1c8f6a: 0xd2592e, 0xff9a3c: 0x5affe6, 0xfff3d6: 0xf2cfa4, 0x8a5a30: 0x43201a },
  sweater: { 0xc8323c: 0xb8472a, 0xb82a34: 0xa83e24, 0x2f8f5a: 0xf2cfa4, 0xe9dcc8: 0xffb03a },
  "ripped-jeans": { 0x3f6ea8: 0x8a4a34, 0x4a7ab4: 0x985440, 0x38649c: 0x7c412e, 0x2a4c78: 0x43201a, 0x6b4a2b: 0xf2cfa4, 0xd9a53a: 0x5affe6, 0x32588a: 0x6a3626, 0x8fb4dc: 0xe0a07a, 0xb9d2ee: 0xf2cfa4 },
  shorts: { 0xff7a2f: 0x43201a, 0xf56e24: 0x4e2820, 0xffffff: 0xffb03a },
  "high-tops": { 0xd8222e: 0xe08a4a, 0x1a1a20: 0x43201a },
  cap: { 0x2a4fb0: 0xc4552c, 0x2546a0: 0xb64c26, 0x1d3a86: 0xf2cfa4, 0x173070: 0xc89a6a, 0xf6f6f6: 0x43201a, 0x54c45e: 0x5affe6 },
  beanie: { 0x7a4bd0: 0xa83e24, 0x6c40bc: 0x98361e, 0xfff6ea: 0xffb03a, 0xe6dccb: 0xe89a2a, 0xffffff: 0xffd27a },
};
