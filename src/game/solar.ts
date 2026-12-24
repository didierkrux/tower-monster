// The look of everything on the Sun (see look.ts): white gold and live fire, with rays round all that can wear some.
import { Group } from "three";
import type { ClothesId, GearId, WeaponDef } from "./catalog";
import { glass } from "./lunar";
import { box } from "./voxel";

const WHITE = 0xfff4d0, GOLD = 0xffc02a, ORANGE = 0xff8a1a, RED = 0xe8481a, BROWN = 0x5a1e08, BLUE = 0xb8f0ff, VOID = 0xff1a3a;
const lit = (color: number, glow = 1.1) => ({ emissive: color, glow });

/** Yellow fire for the plain one, orange for iron and steel, blue (the hottest) for crystal. */
const heartOf = (w: WeaponDef): number => (w.id.includes("crystal") || w.style === "crystal" ? BLUE : /iron|steel/.test(w.id) ? ORANGE : 0xffe45a);

/** Rays pointing out all round, across the z axis (a blade, a shaft) or lying flat (a pot, a helmet). */
function rays(g: Group, r: number, at: number, color: number, axis: "y" | "z", long = 0.1, y = 0, n = 8): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2, l = i % 2 ? long : long * 0.6, u = Math.cos(a) * (r + l / 2), v = Math.sin(a) * (r + l / 2);
    if (axis === "z") box(g, l, 0.04, 0.036, color, u, y + v, at, lit(color, 0.9)).rotation.z = a;
    else box(g, l, 0.036, 0.05, color, u, at, v, lit(color, 0.9)).rotation.y = -a;
  }
}

/** Same grip and length as the weapon on Earth (see weapons.ts), so it is held and swung the same. */
export function solarWeapon(w: WeaponDef): Group {
  const g = new Group(), c = heartOf(w), glow = lit(c);
  switch (w.style) {
    case "sword":
    case "crystal":
      // a blade of fire, wavy, round a white heart
      box(g, 0.07, 0.07, 0.26, BROWN, 0, 0, -0.03);
      box(g, 0.12, 0.12, 0.08, GOLD, 0, 0, -0.18);
      box(g, 0.2, 0.1, 0.08, GOLD, 0, 0, 0.12);
      box(g, 0.06, 0.056, 0.82, WHITE, 0, 0, 0.56, lit(0xffe9a0, 0.7));
      for (let i = 0; i < 6; i++) box(g, 0.13 - i * 0.008, 0.042, 0.15, c, i % 2 ? 0.025 : -0.025, 0, 0.24 + i * 0.13, glow);
      box(g, 0.05, 0.036, 0.12, c, 0, 0, 1.0, glow);
      rays(g, 0.1, 0.125, w.style === "crystal" ? WHITE : ORANGE, "z", 0.12);
      break;
    case "void":
      // an eclipse
      box(g, 0.07, 0.07, 0.28, 0x0c0a10, 0, 0, -0.03);
      box(g, 0.28, 0.28, 0.08, 0x120c1c, 0, 0, 0.14);
      rays(g, 0.15, 0.142, GOLD, "z", 0.15, 0, 12);
      for (const s of [-1, 1]) box(g, 0.07, 0.05, 0.94, 0x120c1c, s * 0.075, 0, 0.67);
      box(g, 0.085, 0.06, 1.04, VOID, 0, 0, 0.73, lit(VOID, 1.5));
      break;
    case "spear":
      box(g, 0.05, 0.05, 1.7, RED, 0, 0, 0.45);
      for (const z of [-0.2, 0.25, 0.9]) box(g, 0.08, 0.08, 0.08, GOLD, 0, 0, z);
      box(g, 0.14, 0.1, 0.14, WHITE, 0, 0, 1.32);
      box(g, 0.1, 0.06, 0.2, c, 0, 0, 1.48, glow);
      box(g, 0.05, 0.05, 0.18, c, 0, 0, 1.66, glow);
      rays(g, 0.08, 1.32, ORANGE, "z", 0.11);
      break;
    case "axe":
      // half a sun
      box(g, 0.06, 0.06, 0.95, BROWN, 0, 0, 0.3);
      for (const z of [-0.05, 0.12, 0.29]) box(g, 0.08, 0.08, 0.05, GOLD, 0, 0, z);
      box(g, 0.1, 0.22, 0.2, RED, 0, 0.04, 0.66);
      box(g, 0.075, 0.16, 0.34, GOLD, 0, 0.19, 0.66);
      for (let i = 0; i < 5; i++) {
        const a = (i / 4) * Math.PI;
        box(g, 0.05, 0.07, i % 2 ? 0.13 : 0.18, c, 0, 0.2 + Math.sin(a) * 0.15, 0.66 + Math.cos(a) * 0.23, glow).rotation.x = -a;
      }
      box(g, 0.064, 0.1, 0.16, GOLD, 0, -0.11, 0.66);
      break;
    case "hammer":
      // the Sun itself at the end of a stick
      box(g, 0.07, 0.07, 0.95, BROWN, 0, 0, 0.3);
      box(g, 0.09, 0.09, 0.2, RED, 0, 0, 0.05);
      box(g, 0.44, 0.31, 0.32, GOLD, 0, 0, 0.82, lit(0xff9a10, 0.5));
      box(g, 0.32, 0.42, 0.3, 0xffe45a, 0, 0, 0.82, lit(0xffb020, 0.5));
      box(g, 0.33, 0.32, 0.42, ORANGE, 0, 0, 0.82, lit(0xff6a10, 0.5));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + 0.31;
        box(g, 0.06, 0.06, 0.14, c, 0, Math.sin(a) * 0.29, 0.82 + Math.cos(a) * 0.29, glow).rotation.x = -a;
      }
      break;
    case "bow":
      box(g, 0.09, 0.09, 0.2, BROWN, 0, -0.06, 0);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.07, 0.22, GOLD, 0, -0.04, s * 0.2);
        box(g, 0.065, 0.065, 0.2, RED, 0, 0.02, s * 0.4);
        box(g, 0.1, 0.13, 0.1, c, 0, 0.09, s * 0.54, glow);
      }
      box(g, 0.02, 0.02, 1.1, c, 0, 0.12, 0, glow);
      rays(g, 0.07, 0, ORANGE, "z", 0.1, -0.06);
      break;
  }
  return g;
}

/** Same place on the body as the armour on Earth (see gear.ts). */
export function solarGear(id: GearId): Group {
  const g = new Group(), crystal = id.startsWith("crystal"), main = crystal ? WHITE : ORANGE, trim = crystal ? GOLD : BROWN, c = crystal ? BLUE : 0xffe45a;
  switch (id) {
    case "vest":
    case "crystal-vest":
      for (const z of [0.17, -0.17]) box(g, 0.48, 0.46, 0.07, main, 0, 0.1, z);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.46, 0.34, main, s * 0.235, 0.1, 0);
        box(g, 0.17, 0.1, 0.42, trim, s * 0.215, 0.355, 0); // shoulders
        box(g, 0.08, 0.14, 0.1, c, s * 0.25, 0.44, 0, lit(c, 1));
      }
      // a sun on the chest
      box(g, 0.13, 0.13, 0.05, c, 0, 0.13, 0.213, lit(c, 1.5));
      rays(g, 0.08, 0.212, crystal ? GOLD : WHITE, "z", 0.08, 0.13);
      box(g, 0.57, 0.07, 0.44, trim, 0, -0.07, 0);
      break;
    case "helmet":
    case "crystal-helmet":
      glass(g, 0.43, 0.3, crystal ? "ice" : "amber");
      box(g, 0.62, 0.11, 0.58, main, 0, -0.03, 0);
      box(g, 0.66, 0.04, 0.62, trim, 0, 0, 0);
      for (let i = 0; i < 7; i++) { // a crown of rays, from one ear to the other
        const a = (i / 6) * Math.PI, l = i % 2 ? 0.14 : 0.22;
        box(g, l, 0.06, 0.06, i % 2 ? c : GOLD, Math.cos(a) * (0.44 + l / 2), 0.31 + Math.sin(a) * (0.44 + l / 2), 0, lit(i % 2 ? c : 0xff9a10, 1)).rotation.z = a;
      }
      break;
    case "shield":
    case "crystal-shield":
      box(g, 0.5, 0.05, 0.3, main, 0, 0, 0);
      box(g, 0.3, 0.05, 0.5, main, 0, 0.0055, 0);
      box(g, 0.36, 0.05, 0.36, trim, 0, 0.018, 0);
      box(g, 0.2, 0.06, 0.2, c, 0, 0.034, 0, lit(c, 1.2));
      rays(g, 0.26, 0.012, GOLD, "y", 0.12, 0, 12);
      break;
    case "nuke":
      box(g, 0.3, 0.3, 0.46, RED, 0, 0, 0);
      for (const z of [-0.19, 0.19]) box(g, 0.36, 0.36, 0.06, GOLD, 0, 0, z);
      box(g, 0.34, 0.34, 0.12, 0xffe45a, 0, 0, 0, lit(0xffb020, 1.4));
      box(g, 0.2, 0.2, 0.12, WHITE, 0, 0, 0.29, lit(0xffe070, 1.2));
      box(g, 0.54, 0.05, 0.16, BROWN, 0, 0, -0.29);
      box(g, 0.05, 0.54, 0.16, BROWN, 0, 0, -0.29);
      break;
    case "bomb":
      // a tiny star about to burst
      box(g, 0.38, 0.25, 0.27, ORANGE, 0, 0, 0, lit(0xff5a10, 0.5));
      box(g, 0.26, 0.38, 0.25, RED, 0, 0, 0, lit(0xc82a08, 0.5));
      box(g, 0.27, 0.26, 0.38, GOLD, 0, 0, 0, lit(0xff9a10, 0.5));
      box(g, 0.08, 0.14, 0.08, WHITE, 0, 0.24, 0, lit(0xffe070, 2));
      rays(g, 0.21, 0.01, 0xffe45a, "y", 0.12);
      break;
    case "boots":
      for (const x of [-0.15, 0.15]) {
        box(g, 0.21, 0.28, 0.23, ORANGE, x, 0.215, 0);
        box(g, 0.214, 0.14, 0.38, RED, x, 0.12, 0.08);
        box(g, 0.24, 0.05, 0.27, WHITE, x, 0.345, 0);
        box(g, 0.25, 0.08, 0.43, GOLD, x, 0.03, 0.08);
        box(g, 0.08, 0.16, 0.12, 0xffe45a, x, 0.24, -0.16, lit(0xffb020, 1.5)); // a flame at the heel
      }
      break;
    case "clover":
      box(g, 0.42, 0.1, 0.42, GOLD, 0, -0.01, 0);
      box(g, 0.34, 0.06, 0.34, BROWN, 0, 0.04, 0);
      box(g, 0.04, 0.24, 0.04, 0x4a8a1a, 0, 0.16, 0);
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) box(g, 0.15, 0.15, 0.06, 0xffe45a, x, 0.34 + y, 0, lit(0xffa010, 0.8));
      glass(g, 0.32, 0.3, "ice");
      break;
  }
  return g;
}

/** Little suns, each with its rays, and a heart of fire. */
export function solarItem(id: string): Group {
  const g = new Group();
  if (id === "heart") {
    for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
      const hot = (x + y) % 2 !== 0;
      box(g, 0.13, 0.13, 0.13, hot ? 0xff3a4a : ORANGE, x * 0.13, 0.4 + y * 0.13, 0, { ...lit(hot ? 0xff3a4a : 0xff6a10, 0.8), shadow: false });
    }
    rays(g, 0.4, 0.46, 0xffe45a, "y", 0.14);
    return g;
  }
  const c = id === "hp-potion" ? 0xff3a5a : 0x2a8aff;
  for (const [x, z, k] of [[0, 0, 1], [0.5, 0.22, 0.7], [-0.48, -0.17, 0.7]]) {
    const p = new Group();
    p.position.set(x, 0.28 * k, z);
    p.scale.setScalar(k);
    box(p, 0.38, 0.26, 0.26, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.26, 0.38, 0.26, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.26, 0.26, 0.38, c, 0, 0, 0, lit(c, 0.9));
    box(p, 0.14, 0.1, 0.14, WHITE, 0, 0.23, 0);
    rays(p, 0.22, 0, GOLD, "y", 0.13);
    g.add(p);
  }
  return g;
}

/** Colours the clothes swap for (see clothes.ts). */
export const SOLAR_CLOTHES: Record<ClothesId, Record<number, number>> = {
  "monster-tee": { 0xffc93a: 0xff8a1a, 0xf7bd2c: 0xf07c10, 0x54c45e: 0xfff4d0 },
  "summer-shirt": { 0x25b5c9: 0xe8481a, 0xffe14d: 0xfff4d0, 0x1c8f6a: 0xffc02a, 0xff9a3c: 0xffe45a, 0xfff3d6: 0xfff4d0, 0x8a5a30: 0x5a1e08 },
  sweater: { 0xc8323c: 0xff8a1a, 0xb82a34: 0xf07c10, 0x2f8f5a: 0xe8481a, 0xe9dcc8: 0xfff4d0 },
  "ripped-jeans": { 0x3f6ea8: 0x8a3410, 0x4a7ab4: 0x9a4018, 0x38649c: 0x7c2c0c, 0x2a4c78: 0x5a1e08, 0x6b4a2b: 0xffc02a, 0xd9a53a: 0xffe45a, 0x32588a: 0x6c260a, 0x8fb4dc: 0xffb86a, 0xb9d2ee: 0xfff4d0 },
  shorts: { 0xff7a2f: 0xe8481a, 0xf56e24: 0xd83c10, 0xffffff: 0xffe45a },
  "high-tops": { 0xd8222e: 0xffc02a, 0x1a1a20: 0x5a1e08 },
  cap: { 0x2a4fb0: 0xff8a1a, 0x2546a0: 0xf07c10, 0x1d3a86: 0xe8481a, 0x173070: 0xc83808, 0xf6f6f6: 0xfff4d0, 0x54c45e: 0xffe45a },
  beanie: { 0x7a4bd0: 0xe8481a, 0x6c40bc: 0xd83c10, 0xfff6ea: 0xffe45a, 0xe6dccb: 0xffc02a, 0xffffff: 0xfff4d0 },
};
