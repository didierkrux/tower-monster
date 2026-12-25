// The look of everything on the Meteorite (see look.ts): black and grey rock, cracked, with lava glowing in the cracks.
import { Group } from "three";
import type { ClothesId, GearId, WeaponDef } from "./catalog";
import { glass } from "./lunar";
import { box } from "./voxel";

const COAL = 0x26222b, ROCK = 0x3f3a46, GREY = 0x6e6976, ASH = 0xa8a3ae, LAVA = 0xff5a10, HOT = 0xffc020, RED = 0xe02a08, ICE = 0x8fe8ff;
const lit = (color: number, glow = 1.1) => ({ emissive: color, glow });

/** Lava for the plain one, yellow-hot for iron and steel, the blue ice of comets for crystal. */
const heartOf = (w: WeaponDef): number => (w.planet ? w.color : w.id.includes("crystal") || w.style === "crystal" ? ICE : /iron|steel/.test(w.id) ? HOT : LAVA);

/** Same grip and length as the weapon on Earth (see weapons.ts), so it is held and swung the same. */
export function meteoricWeapon(w: WeaponDef): Group {
  const g = new Group(), c = heartOf(w), glow = lit(c);
  switch (w.style) {
    case "sword":
    case "crystal": {
      // Broken slabs of rock held together by the lava between them; the planet's own is bigger, with fire along its back.
      const own = !!w.planet, wide = own ? 0.17 : 0.13;
      box(g, 0.07, 0.07, 0.26, COAL, 0, 0, -0.03);
      for (const z of [-0.1, 0, 0.07]) box(g, 0.082, 0.082, 0.025, RED, 0, 0, z, lit(RED, 0.7));
      box(g, 0.12, 0.12, 0.09, ROCK, 0, 0, -0.19);
      box(g, 0.32, 0.1, 0.1, ROCK, 0, 0, 0.13);
      for (const s of [-1, 1]) box(g, 0.09, 0.13, 0.13, COAL, s * 0.19, 0, 0.16);
      box(g, wide * 0.48, 0.05, 0.86, c, 0, 0, 0.6, glow);
      for (let i = 0; i < 6; i++) box(g, wide - i * 0.007, 0.074 - i * 0.003, 0.105, i % 2 ? COAL : ROCK, i % 2 ? 0.012 : -0.012, 0, 0.26 + i * 0.137);
      box(g, 0.05, 0.036, 0.12, own ? HOT : c, 0, 0, 1.08, lit(own ? HOT : c, 1.2));
      if (own) for (let i = 0; i < 5; i++) box(g, 0.05, 0.03, 0.09, i % 2 ? HOT : RED, 0.1, 0, 0.32 + i * 0.137, lit(i % 2 ? HOT : RED, 1.1));
      break;
    }
    case "spear":
      box(g, 0.05, 0.05, 1.7, COAL, 0, 0, 0.45);
      for (const z of [-0.25, 0.1, 0.5, 0.95]) box(g, 0.066, 0.066, 0.05, c, 0, 0, z, glow);
      box(g, 0.17, 0.13, 0.17, ROCK, 0, 0, 1.3);
      box(g, 0.12, 0.08, 0.17, COAL, 0.01, 0, 1.45);
      box(g, 0.07, 0.05, 0.2, c, 0, 0, 1.6, glow);
      for (const s of [-1, 1]) box(g, 0.05, 0.05, 0.16, ROCK, s * 0.1, 0, 1.38).rotation.y = s * 0.5;
      break;
    case "axe":
      box(g, 0.06, 0.06, 0.95, COAL, 0, 0, 0.3);
      for (const z of [-0.05, 0.12, 0.29]) box(g, 0.078, 0.078, 0.04, c, 0, 0, z, glow);
      box(g, 0.13, 0.24, 0.24, ROCK, 0, 0.04, 0.66);
      box(g, 0.09, 0.15, 0.4, COAL, 0, 0.21, 0.66);
      box(g, 0.05, 0.07, 0.48, c, 0, 0.3, 0.66, glow);
      box(g, 0.145, 0.05, 0.08, c, 0, 0.09, 0.66, glow);
      box(g, 0.08, 0.13, 0.14, COAL, 0, -0.13, 0.66);
      break;
    case "hammer":
      // a small meteorite on a stick, its tail of fire behind it
      box(g, 0.07, 0.07, 0.95, COAL, 0, 0, 0.3);
      for (const z of [-0.05, 0.15, 0.35]) box(g, 0.088, 0.088, 0.04, c, 0, 0, z, glow);
      box(g, 0.44, 0.3, 0.32, ROCK, 0, 0, 0.82);
      box(g, 0.33, 0.42, 0.3, COAL, 0, 0, 0.82);
      box(g, 0.31, 0.32, 0.43, GREY, 0, 0, 0.82);
      box(g, 0.462, 0.07, 0.12, c, 0, 0.03, 0.8, glow);
      box(g, 0.1, 0.438, 0.08, c, 0.05, 0, 0.85, glow);
      box(g, 0.08, 0.06, 0.447, c, -0.06, 0.05, 0.82, glow);
      break;
    case "bow":
      box(g, 0.1, 0.1, 0.2, COAL, 0, -0.06, 0);
      for (const s of [-1, 1]) {
        box(g, 0.08, 0.08, 0.2, ROCK, 0, -0.035, s * 0.2);
        box(g, 0.05, 0.05, 0.07, c, 0, -0.01, s * 0.315, glow);
        box(g, 0.07, 0.07, 0.17, COAL, 0, 0.025, s * 0.42);
        box(g, 0.1, 0.13, 0.1, ROCK, 0, 0.09, s * 0.54);
        box(g, 0.04, 0.06, 0.08, HOT, 0, 0.02, s * 0.62, lit(HOT));
      }
      box(g, 0.02, 0.02, 1.1, c, 0, 0.12, 0, glow);
      break;
  }
  return g;
}

/** Same place on the body as the armour on Earth (see gear.ts). */
export function meteoricGear(id: GearId): Group {
  const g = new Group(), crystal = id.startsWith("crystal"), main = crystal ? GREY : ROCK, trim = crystal ? 0x2c4a60 : COAL, c = crystal ? ICE : LAVA;
  switch (id) {
    case "vest":
    case "crystal-vest":
      for (const z of [0.17, -0.17]) box(g, 0.48, 0.46, 0.07, main, 0, 0.1, z);
      for (const s of [-1, 1]) {
        box(g, 0.07, 0.46, 0.34, main, s * 0.235, 0.1, 0);
        box(g, 0.18, 0.13, 0.42, trim, s * 0.215, 0.36, 0);
        box(g, 0.09, 0.1, 0.12, main, s * 0.24, 0.46, 0); // rocks on the shoulders
      }
      // a crack running down the chest
      for (const [x, y, w, h] of [[-0.09, 0.26, 0.05, 0.12], [-0.03, 0.19, 0.12, 0.045], [0.03, 0.11, 0.05, 0.13], [0.09, 0.04, 0.11, 0.045], [-0.07, 0.09, 0.1, 0.035]]) box(g, w, h, 0.05, c, x, y, 0.187, lit(c, 1.3));
      box(g, 0.57, 0.07, 0.44, trim, 0, -0.07, 0);
      break;
    case "helmet":
    case "crystal-helmet":
      glass(g, 0.43, 0.3, crystal ? "ice" : "amber");
      box(g, 0.62, 0.11, 0.58, main, 0, -0.03, 0);
      box(g, 0.66, 0.04, 0.62, c, 0, 0, 0, lit(c, 0.7));
      for (const s of [-1, 1]) { // horns of rock, their tips on fire
        box(g, 0.2, 0.14, 0.14, trim, s * 0.46, 0.42, 0);
        box(g, 0.13, 0.2, 0.12, main, s * 0.55, 0.56, 0);
        box(g, 0.08, 0.14, 0.08, c, s * 0.555, 0.71, 0, lit(c, 1.2));
      }
      break;
    case "shield":
    case "crystal-shield":
      box(g, 0.5, 0.05, 0.34, main, 0, 0, 0);
      box(g, 0.32, 0.06, 0.52, trim, 0, 0.002, 0);
      box(g, 0.42, 0.05, 0.42, GREY, 0, 0.014, 0);
      for (const [x, z, w, d] of [[-0.1, -0.1, 0.05, 0.16], [-0.02, -0.03, 0.18, 0.045], [0.07, 0.07, 0.05, 0.18], [0.14, 0.02, 0.11, 0.04], [-0.1, 0.09, 0.14, 0.04]]) box(g, w, 0.05, d, c, x, 0.024 + (w > d ? 0.004 : 0), z, lit(c, 1.2));
      break;
    case "nuke":
      box(g, 0.3, 0.3, 0.46, COAL, 0, 0, 0);
      for (const z of [-0.19, 0.19]) box(g, 0.36, 0.36, 0.06, GREY, 0, 0, z);
      box(g, 0.34, 0.34, 0.12, LAVA, 0, 0, 0, lit(LAVA, 1.4));
      box(g, 0.2, 0.2, 0.12, HOT, 0, 0, 0.29, lit(HOT, 1.2));
      box(g, 0.54, 0.05, 0.16, ROCK, 0, 0, -0.29);
      box(g, 0.05, 0.54, 0.16, ROCK, 0, 0, -0.29);
      break;
    case "bomb":
      // a lump of rock about to crack open
      box(g, 0.38, 0.25, 0.27, ROCK, 0, 0, 0);
      box(g, 0.26, 0.38, 0.25, COAL, 0, 0, 0);
      box(g, 0.27, 0.26, 0.38, GREY, 0, 0, 0);
      box(g, 0.396, 0.05, 0.1, LAVA, 0, 0.02, 0, lit(LAVA, 1.4));
      box(g, 0.08, 0.05, 0.396, LAVA, 0.03, 0.03, 0, lit(LAVA, 1.4));
      box(g, 0.08, 0.14, 0.08, HOT, 0, 0.24, 0, lit(HOT, 2));
      break;
    case "boots":
      for (const x of [-0.15, 0.15]) {
        box(g, 0.21, 0.28, 0.23, ROCK, x, 0.215, 0);
        box(g, 0.214, 0.14, 0.38, COAL, x, 0.12, 0.08);
        box(g, 0.24, 0.05, 0.27, GREY, x, 0.345, 0);
        box(g, 0.25, 0.08, 0.43, LAVA, x, 0.03, 0.08, lit(LAVA, 1.1));
        box(g, 0.08, 0.16, 0.12, HOT, x, 0.24, -0.16, lit(HOT, 1.4));
      }
      break;
    case "clover":
      box(g, 0.42, 0.1, 0.42, COAL, 0, -0.01, 0);
      box(g, 0.34, 0.06, 0.34, GREY, 0, 0.04, 0);
      box(g, 0.04, 0.24, 0.04, RED, 0, 0.16, 0);
      for (const [x, y] of [[-0.09, 0.09], [0.09, 0.09], [-0.09, -0.09], [0.09, -0.09]]) box(g, 0.15, 0.15, 0.06, LAVA, x, 0.34 + y, 0, lit(LAVA, 0.8));
      glass(g, 0.32, 0.3, "ice");
      break;
  }
  return g;
}

/** Potions in cups of rock, and a heart of lava with a black crust. */
export function meteoricItem(id: string): Group {
  const g = new Group();
  if (id === "heart") {
    for (const [x, y] of [[-1, 2], [1, 2], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [-1, 0], [0, 0], [1, 0], [0, -1]]) {
      const hot = (x + y) % 2 !== 0;
      box(g, 0.13, 0.13, 0.13, hot ? 0xff3a2a : COAL, x * 0.13, 0.4 + y * 0.13, 0, { ...(hot ? lit(0xff3a1a, 1) : {}), shadow: false });
    }
    return g;
  }
  const c = id === "hp-potion" ? 0xff3a4a : 0x3a9aff;
  for (const [x, z, k] of [[0, 0, 1], [0.5, 0.22, 0.7], [-0.48, -0.17, 0.7]]) {
    const p = new Group();
    p.position.set(x, 0.28 * k, z);
    p.scale.setScalar(k);
    box(p, 0.4, 0.3, 0.4, COAL, 0, -0.03, 0);
    box(p, 0.42, 0.06, 0.42, GREY, 0, 0.13, 0);
    box(p, 0.3, 0.12, 0.3, c, 0, 0.15, 0, lit(c, 1));
    for (const s of [-1, 1]) {
      box(p, 0.14, 0.12, 0.02, c, s * 0.06, -0.02, s * 0.2, lit(c, 1));
      box(p, 0.02, 0.12, 0.14, c, s * 0.2, -0.02, s * 0.06, lit(c, 1));
    }
    box(p, 0.12, 0.18, 0.12, ASH, 0.05, 0.28, 0); // steam
    g.add(p);
  }
  return g;
}

/** Colours the clothes swap for (see clothes.ts). */
export const METEORIC_CLOTHES: Record<ClothesId, Record<number, number>> = {
  "monster-tee": { 0xffc93a: 0x3f3a46, 0xf7bd2c: 0x36313d, 0x54c45e: 0xff5a10 },
  "summer-shirt": { 0x25b5c9: 0x26222b, 0xffe14d: 0xffc020, 0x1c8f6a: 0xe02a08, 0xff9a3c: 0xff5a10, 0xfff3d6: 0xa8a3ae, 0x8a5a30: 0x15121a },
  sweater: { 0xc8323c: 0x4a4552, 0xb82a34: 0x3f3a46, 0x2f8f5a: 0xff5a10, 0xe9dcc8: 0xffc020 },
  "ripped-jeans": { 0x3f6ea8: 0x35303c, 0x4a7ab4: 0x3f3a46, 0x38649c: 0x2c2833, 0x2a4c78: 0x1e1a24, 0x6b4a2b: 0xe02a08, 0xd9a53a: 0xffc020, 0x32588a: 0x26222b, 0x8fb4dc: 0xff5a10, 0xb9d2ee: 0xffa030 },
  shorts: { 0xff7a2f: 0x35303c, 0xf56e24: 0x2c2833, 0xffffff: 0xff5a10 },
  "high-tops": { 0xd8222e: 0xff5a10, 0x1a1a20: 0x15121a },
  cap: { 0x2a4fb0: 0x35303c, 0x2546a0: 0x2c2833, 0x1d3a86: 0xe02a08, 0x173070: 0xc02206, 0xf6f6f6: 0xa8a3ae, 0x54c45e: 0xff5a10 },
  beanie: { 0x7a4bd0: 0x35303c, 0x6c40bc: 0x2c2833, 0xfff6ea: 0xff5a10, 0xe6dccb: 0xe02a08, 0xffffff: 0xffc020 },
};
