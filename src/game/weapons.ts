import { Group } from "three";
import type { WeaponDef } from "./catalog";
import { look } from "./look";
import { lunarWeapon } from "./lunar";
import { martianWeapon } from "./martian";
import { saturnianWeapon } from "./saturnian";
import { solarWeapon } from "./solar";
import { box } from "./voxel";

/** A blocky weapon, held at the origin with its business end along +Z. */
export function buildWeapon(w: WeaponDef): Group {
  if (look() !== "earth") return { moon: lunarWeapon, mars: martianWeapon, saturn: saturnianWeapon, sun: solarWeapon }[look() as "moon"](w);
  const g = new Group();
  const glow = w.glow ? { emissive: w.color, glow: 0.8 } : {};
  switch (w.style) {
    case "sword":
    case "crystal":
      box(g, 0.05, 0.05, 0.22, w.handle, 0, 0, -0.02);
      box(g, 0.07, 0.07, 0.06, w.color, 0, 0, -0.15);
      box(g, 0.28, 0.06, 0.06, w.style === "crystal" ? 0x8a6cff : 0x8a6a3a, 0, 0, 0.11);
      box(g, 0.1, 0.03, 0.78, w.color, 0, 0, 0.53, glow);
      box(g, 0.05, 0.03, 0.08, w.color, 0, 0, 0.96, glow);
      break;
    case "void": {
      // A jagged black blade with a burning red heart.
      const red = { emissive: 0xe00010, glow: 0.3 }, BLACK = 0x0c0a10, IRON = 0x241a24;
      box(g, 0.055, 0.055, 0.26, w.handle, 0, 0, -0.03);
      box(g, 0.06, 0.06, 0.03, 0x9a0008, 0, 0, -0.03, red);
      box(g, 0.1, 0.1, 0.08, IRON, 0, 0, -0.19);
      box(g, 0.05, 0.12, 0.05, 0x9a0008, 0, 0, -0.19, red);
      box(g, 0.38, 0.08, 0.08, IRON, 0, 0, 0.12);
      box(g, 0.1, 0.1, 0.1, 0x9a0008, 0, 0, 0.12, red);
      for (const s of [-1, 1]) box(g, 0.05, 0.07, 0.18, IRON, s * 0.18, 0, 0.2); // horns
      box(g, 0.16, 0.035, 0.88, BLACK, 0, 0, 0.59);
      box(g, 0.045, 0.045, 0.8, 0x9a0008, 0, 0, 0.57, red);
      for (const [x, z] of [[0.1, 0.34], [-0.1, 0.5], [0.1, 0.68], [-0.1, 0.84]]) box(g, 0.08, 0.03, 0.1, BLACK, x, 0, z); // teeth
      box(g, 0.1, 0.03, 0.12, BLACK, 0, 0, 1.08);
      box(g, 0.04, 0.035, 0.1, 0x9a0008, 0, 0, 1.17, red);
      break;
    }
    case "spear":
      box(g, 0.045, 0.045, 1.7, w.handle, 0, 0, 0.45);
      box(g, 0.08, 0.08, 0.06, 0xb08a3a, 0, 0, 1.3);
      box(g, 0.1, 0.03, 0.3, w.color, 0, 0, 1.47, glow);
      box(g, 0.05, 0.03, 0.08, w.color, 0, 0, 1.65, glow);
      break;
    case "axe":
      box(g, 0.05, 0.05, 0.95, w.handle, 0, 0, 0.3);
      box(g, 0.06, 0.42, 0.3, w.color, 0, 0.12, 0.66, glow);
      box(g, 0.06, 0.12, 0.12, w.color, 0, -0.12, 0.66, glow);
      break;
    case "hammer":
      box(g, 0.06, 0.06, 0.95, w.handle, 0, 0, 0.3);
      box(g, 0.46, 0.28, 0.3, w.color, 0, 0, 0.82, glow);
      box(g, 0.5, 0.07, 0.34, 0xc9a24a, 0, 0, 0.82);
      break;
    case "bow": {
      // Limbs run along +Z (they stand upright when the arms come up to shoot); the belly bulges to -Y.
      box(g, 0.07, 0.07, 0.2, 0x5a3b22, 0, -0.06, 0);
      for (const s of [-1, 1]) {
        box(g, 0.06, 0.06, 0.22, w.color, 0, -0.04, s * 0.2, glow);
        box(g, 0.06, 0.06, 0.2, w.color, 0, 0.02, s * 0.4, glow);
        box(g, 0.05, 0.08, 0.1, w.color, 0, 0.08, s * 0.54, glow);
      }
      box(g, 0.015, 0.015, 1.12, w.handle, 0, 0.12, 0);
      break;
    }
  }
  return g;
}
