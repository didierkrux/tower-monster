// The look of everything on Saturn (see look.ts): gold, violet and turquoise light, with a ring round all that can wear one.
import { Group } from "three";
import type { ClothesId, GearId, WeaponDef } from "./catalog";
import { glass } from "./lunar";
import { box } from "./voxel";

const GOLD = 0xe8b84a, CREAM = 0xffe9b8, VIOLET = 0x5a3d9a, NIGHT = 0x231a45, TEAL = 0x3affd8, ROSE = 0xff7ad8, SUN = 0xffc030, RED = 0xff1a3a;
const lit = (color: number, glow = 1.1) => ({ emissive: color, glow });

/** Turquoise for the plain one, sunlight for iron and steel, rose for crystal. */
const heartOf = (w: WeaponDef): number => (w.id.includes("crystal") || w.style === "crystal" ? ROSE : /iron|steel/.test(w.id) ? SUN : TEAL);

/** A ring of eight small blocks round the z axis (a blade, a shaft) or the y axis (a pot, a helmet). */
function halo(g: Group, r: number, at: number, color: number, axis: "y" | "z", size = 0.06, y = 0): void {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3, u = Math.cos(a) * r, v = Math.sin(a) * r;
    if (axis === "z") box(g, size, size, size * 0.6, color, u, y + v, at, lit(color, 0.9)).rotation.z = a;
    else box(g, size, size * 0.5, size * 1.5, color, u, at, v, lit(color, 0.9)).rotation.y = -a;
  }
}

/** Same grip and length as the weapon on Earth (see weapons.ts), so it is held and swung the same. */
export function saturnianWeapon(w: WeaponDef): Group {
  const g = new Group(), c = heartOf(w), glow = lit(c);
  switch (w.style) {
    case "sword":
    case "crystal":
      // a gold blade split in two by light, and its ring
      box(g, 0.07, 0.07, 0.26, NIGHT, 0, 0, -0.03);
      box(g, 0.11, 0.11, 0.07, GOLD, 0, 0, -0.18);
      box(g, 0.2, 0.1, 0.07, GOLD, 0, 0, 0.12);
      for (const s of [-1, 1]) {
        box(g, 0.045, 0.04, 0.68, s < 0 ? GOLD : CREAM, s * 0.055, 0, 0.51);
        box(g, 0.035, 0.036, 0.12, s < 0 ? GOLD : CREAM, s * 0.04, 0, 0.9);
      }
      box(g, 0.05, 0.05, 0.76, c, 0, 0, 0.55, glow);
      halo(g, 0.17, 0.27, w.style === "crystal" ? ROSE : VIOLET, "z");
      if (w.style === "crystal") halo(g, 0.13, 0.5, TEAL, "z", 0.045);
      break;
    case "void":
      box(g, 0.07, 0.07, 0.28, 0x0c0a10, 0, 0, -0.03);
      box(g, 0.3, 0.1, 0.1, NIGHT, 0, 0, 0.13);
      for (const s of [-1, 1]) box(g, 0.07, 0.05, 0.94, 0x120c1c, s * 0.07, 0, 0.65);
      box(g, 0.075, 0.06, 1.06, RED, 0, 0, 0.72, lit(RED, 1.5));
      halo(g, 0.22, 0.3, RED, "z", 0.07);
      halo(g, 0.17, 0.62, 0x120c1c, "z", 0.06);
      halo(g, 0.13, 0.92, RED, "z", 0.045);
      break;
    case "spear":
      box(g, 0.05, 0.05, 1.7, VIOLET, 0, 0, 0.45);
      for (const z of [-0.2, 0.25, 0.9]) box(g, 0.08, 0.08, 0.08, GOLD, 0, 0, z);
      box(g, 0.13, 0.08, 0.16, GOLD, 0, 0, 1.33);
      box(g, 0.07, 0.07, 0.36, c, 0, 0, 1.58, glow);
      halo(g, 0.15, 1.36, CREAM, "z", 0.05);
      break;
    case "axe":
      // two crescents
      box(g, 0.06, 0.06, 0.95, NIGHT, 0, 0, 0.3);
      for (const z of [-0.05, 0.12, 0.29]) box(g, 0.08, 0.08, 0.05, GOLD, 0, 0, z);
      box(g, 0.1, 0.22, 0.2, VIOLET, 0, 0.04, 0.66);
      box(g, 0.07, 0.14, 0.3, GOLD, 0, 0.2, 0.66);
      box(g, 0.045, 0.1, 0.36, c, 0, 0.3, 0.66, glow);
      for (const s of [-1, 1]) box(g, 0.046, 0.09, 0.12, c, 0, 0.36, 0.66 + s * 0.2, glow);
      box(g, 0.06, 0.1, 0.16, GOLD, 0, -0.11, 0.66);
      break;
    case "hammer":
      // a little Saturn at the end of a stick
      box(g, 0.07, 0.07, 0.95, NIGHT, 0, 0, 0.3);
      box(g, 0.09, 0.09, 0.2, VIOLET, 0, 0, 0.05);
      box(g, 0.4, 0.29, 0.31, GOLD, 0, 0, 0.82);
      box(g, 0.3, 0.38, 0.29, CREAM, 0, 0, 0.82);
      box(g, 0.31, 0.3, 0.38, SUN, 0, 0, 0.82);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        box(g, 0.05, 0.08, 0.15, i % 2 ? c : ROSE, Math.cos(a) * 0.31, Math.sin(a) * 0.12, 0.82 + Math.sin(a) * 0.3, lit(i % 2 ? c : ROSE, 0.8)).rotation.y = -a;
      }
      break;
    case "bow":
      box(g, 0.09, 0.09, 0.2, NIGHT, 0, -0.06, 0);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.07, 0.22, GOLD, 0, -0.04, s * 0.2);
        box(g, 0.065, 0.065, 0.2, CREAM, 0, 0.02, s * 0.4);
        box(g, 0.1, 0.12, 0.1, c, 0, 0.09, s * 0.54, glow);
      }
      box(g, 0.02, 0.02, 1.1, c, 0, 0.12, 0, glow);
      halo(g, 0.13, 0, VIOLET, "z", 0.045, -0.06);
      break;
  }
  return g;
}

/** Same place on the body as the armour on Earth (see gear.ts). */
export function saturnianGear(id: GearId): Group {
  const g = new Group(), crystal = id.startsWith("crystal"), main = crystal ? 0xffb8ec : GOLD, trim = crystal ? 0x8a5ad8 : VIOLET, c = crystal ? ROSE : TEAL;
  switch (id) {
    case "vest":
    case "crystal-vest":
      for (const z of [0.17, -0.17]) box(g, 0.48, 0.46, 0.07, main, 0, 0.1, z);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.46, 0.34, main, s * 0.235, 0.1, 0);
        box(g, 0.16, 0.1, 0.42, trim, s * 0.21, 0.355, 0); // shoulders
      }
      box(g, 0.2, 0.2, 0.05, trim, 0, 0.12, 0.2);
      box(g, 0.1, 0.1, 0.05, c, 0, 0.12, 0.225, lit(c, 1.6));
      box(g, 0.58, 0.07, 0.45, trim, 0, -0.07, 0);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.2;
        box(g, 0.07, 0.05, 0.13, i % 2 ? CREAM : c, Math.cos(a) * 0.42, 0.01, Math.sin(a) * 0.35, lit(i % 2 ? CREAM : c, 0.7)).rotation.y = -a; // its ring
      }
      break;
    case "helmet":
    case "crystal-helmet":
      glass(g, 0.43, 0.3, crystal ? "ice" : "amber");
      box(g, 0.62, 0.11, 0.58, main, 0, -0.03, 0);
      box(g, 0.66, 0.04, 0.62, trim, 0, 0, 0);
      for (const s of [-1, 1]) { // antennas, like the locals
        box(g, 0.04, 0.24, 0.04, trim, s * 0.16, 0.8, 0);
        box(g, 0.1, 0.1, 0.1, c, s * 0.16, 0.95, 0, lit(c, 1.6));
      }
      halo(g, 0.52, 0.42, crystal ? TEAL : ROSE, "y", 0.09);
      break;
    case "shield":
    case "crystal-shield":
      box(g, 0.56, 0.05, 0.34, main, 0, 0, 0);
      box(g, 0.34, 0.05, 0.56, main, 0, 0.0055, 0);
      box(g, 0.4, 0.05, 0.4, trim, 0, 0.018, 0);
      box(g, 0.2, 0.06, 0.2, c, 0, 0.034, 0, lit(c, 1.1));
      break;
    case "nuke":
      box(g, 0.3, 0.3, 0.46, VIOLET, 0, 0, 0);
      for (const z of [-0.19, 0.19]) box(g, 0.36, 0.36, 0.06, GOLD, 0, 0, z);
      box(g, 0.34, 0.34, 0.12, TEAL, 0, 0, 0, lit(TEAL, 1.4));
      box(g, 0.2, 0.2, 0.12, ROSE, 0, 0, 0.29, lit(ROSE, 1.2));
      box(g, 0.54, 0.05, 0.16, GOLD, 0, 0, -0.29);
      box(g, 0.05, 0.54, 0.16, GOLD, 0, 0, -0.29);
      break;
    case "bomb":
      // a tiny planet about to burst
      box(g, 0.38, 0.25, 0.27, VIOLET, 0, 0, 0);
      box(g, 0.26, 0.38, 0.25, NIGHT, 0, 0, 0);
      box(g, 0.27, 0.26, 0.38, 0x7a55c8, 0, 0, 0);
      box(g, 0.08, 0.14, 0.08, TEAL, 0, 0.24, 0, lit(TEAL, 2));
      halo(g, 0.29, 0.01, SUN, "y", 0.08);
      break;
    case "boots":
      for (const x of [-0.15, 0.15]) {
        box(g, 0.21, 0.3, 0.23, VIOLET, x, 0.2, 0);
        box(g, 0.21, 0.14, 0.38, VIOLET, x, 0.12, 0.08);
        box(g, 0.24, 0.05, 0.27, GOLD, x, 0.3, 0);
        box(g, 0.25, 0.08, 0.43, GOLD, x, 0.03, 0.08);
        box(g, 0.255, 0.04, 0.3, TEAL, x, -0.02, 0.08, lit(TEAL, 1.6)); // they float a little
      }
      break;
    case "clover":
      box(g, 0.42, 0.1, 0.42, GOLD, 0, -0.01, 0);
      box(g, 0.34, 0.06, 0.34, NIGHT, 0, 0.04, 0);
      box(g, 0.04, 0.24, 0.04, 0x2a8a7a, 0, 0.16, 0);
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) box(g, 0.15, 0.15, 0.06, TEAL, x, 0.34 + y, 0, lit(0x1a9a80, 0.8));
      glass(g, 0.32, 0.3, "ice");
      break;
  }
  return g;
}

/** Little planets full of light, each with its ring, and a golden heart. */
export function saturnianItem(id: string): Group {
  const g = new Group();
  if (id === "heart") {
    for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
      const hot = (x + y) % 2 !== 0;
      box(g, 0.13, 0.13, 0.13, hot ? ROSE : GOLD, x * 0.13, 0.4 + y * 0.13, 0, { ...lit(hot ? ROSE : 0xb07a10, hot ? 1 : 0.4), shadow: false });
    }
    halo(g, 0.46, 0.46, TEAL, "y", 0.08);
    return g;
  }
  const c = id === "hp-potion" ? 0xff5a7a : 0x4a9aff;
  for (const [x, z, k] of [[0, 0, 1], [0.5, 0.22, 0.7], [-0.48, -0.17, 0.7]]) {
    const p = new Group();
    p.position.set(x, 0.28 * k, z);
    p.scale.setScalar(k);
    box(p, 0.38, 0.26, 0.26, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.26, 0.38, 0.26, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.26, 0.26, 0.38, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.14, 0.1, 0.14, GOLD, 0, 0.23, 0);
    halo(p, 0.3, 0, CREAM, "y", 0.07);
    g.add(p);
  }
  return g;
}

/** Colours the clothes swap for (see clothes.ts). */
export const SATURNIAN_CLOTHES: Record<ClothesId, Record<number, number>> = {
  "monster-tee": { 0xffc93a: 0x5a3d9a, 0xf7bd2c: 0x4f3590, 0x54c45e: 0x3affd8 },
  "summer-shirt": { 0x25b5c9: 0x4a3590, 0xffe14d: 0xe8b84a, 0x1c8f6a: 0x3affd8, 0xff9a3c: 0xff7ad8, 0xfff3d6: 0xffe9b8, 0x8a5a30: 0x231a45 },
  sweater: { 0xc8323c: 0xe8b84a, 0xb82a34: 0xd8a63a, 0x2f8f5a: 0x5a3d9a, 0xe9dcc8: 0x3affd8 },
  "ripped-jeans": { 0x3f6ea8: 0x4a3590, 0x4a7ab4: 0x55409c, 0x38649c: 0x412e82, 0x2a4c78: 0x231a45, 0x6b4a2b: 0xe8b84a, 0xd9a53a: 0x3affd8, 0x32588a: 0x382870, 0x8fb4dc: 0xb09aea, 0xb9d2ee: 0xffe9b8 },
  shorts: { 0xff7a2f: 0x231a45, 0xf56e24: 0x2c2252, 0xffffff: 0x3affd8 },
  "high-tops": { 0xd8222e: 0xe8b84a, 0x1a1a20: 0x231a45 },
  cap: { 0x2a4fb0: 0xe8b84a, 0x2546a0: 0xd8a63a, 0x1d3a86: 0x5a3d9a, 0x173070: 0x412e82, 0xf6f6f6: 0x231a45, 0x54c45e: 0x3affd8 },
  beanie: { 0x7a4bd0: 0x2a9a90, 0x6c40bc: 0x228880, 0xfff6ea: 0xe8b84a, 0xe6dccb: 0xc99a34, 0xffffff: 0xffe9b8 },
};
