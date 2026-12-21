import { Group } from "three";
import type { WeaponDef } from "./catalog";
import { box } from "./voxel";

/** A blocky weapon, held at the origin with its business end along +Z. */
export function buildWeapon(w: WeaponDef): Group {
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
      box(g, 0.5, 0.06, 0.34, 0xc9a24a, 0, 0, 0.82);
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
