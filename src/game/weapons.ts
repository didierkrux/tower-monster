import { Group } from "three";
import type { WeaponDef } from "./catalog";
import { look } from "./look";
import { lunarWeapon } from "./lunar";
import { martianWeapon } from "./martian";
import { saturnianWeapon } from "./saturnian";
import { meteoricWeapon } from "./meteoric";
import { solarWeapon } from "./solar";
import { box } from "./voxel";

/** The little planet that marks a weapon forged there: at the end of the handle, or in front of a bow's grip. */
function emblem(g: Group, w: WeaponDef): void {
  const [y, z] = w.style === "bow" ? [-0.17, 0] : [0, w.style === "spear" ? -0.5 : -0.28];
  const glow = { emissive: w.color, glow: 0.7 };
  for (const [a, b, c] of [[0.18, 0.11, 0.115], [0.112, 0.18, 0.108], [0.106, 0.114, 0.18]]) box(g, a, b, c, w.color, 0, y, z, glow);
  if (w.planet === "saturn") box(g, 0.32, 0.02, 0.32, 0xb48cff, 0, y, z, { emissive: 0xb48cff, glow: 0.7 }); // its ring
}

/** A blocky weapon, held at the origin with its business end along +Z. */
export function buildWeapon(w: WeaponDef): Group {
  // The Sword of the Earth and the planets' own weapons keep their look everywhere.
  const place = w.style === "earth" ? "earth" : w.planet ?? look();
  if (place !== "earth") {
    const g = { moon: lunarWeapon, mars: martianWeapon, saturn: saturnianWeapon, sun: solarWeapon, meteor: meteoricWeapon }[place](w);
    if (w.planet) emblem(g, w);
    return g;
  }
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
    case "earth": {
      // An ocean-blue blade with a heart of light, land along its edges, a little Earth in the guard and leaves at the hilt.
      const GREEN = 0x2fbf5a, LEAF = 0x7be04a, SEA = 0x1f6fe0, SKY = 0x6fe0ff, DEEP = 0x174a9a;
      const lit = (c: number, k = 0.5) => ({ emissive: c, glow: k });
      box(g, 0.055, 0.055, 0.26, DEEP, 0, 0, -0.03);
      for (const z of [-0.1, -0.02, 0.05]) box(g, 0.066, 0.066, 0.025, GREEN, 0, 0, z);
      box(g, 0.1, 0.1, 0.08, SEA, 0, 0, -0.19, lit(SEA));
      box(g, 0.05, 0.12, 0.05, LEAF, 0, 0, -0.19, lit(LEAF));
      box(g, 0.17, 0.15, 0.16, SEA, 0, 0, 0.14, lit(SEA)); // the planet
      box(g, 0.08, 0.17, 0.09, GREEN, -0.03, 0, 0.16, lit(GREEN));
      box(g, 0.19, 0.06, 0.07, GREEN, 0, 0.02, 0.11, lit(GREEN));
      for (const s of [-1, 1]) {
        box(g, 0.13, 0.06, 0.07, GREEN, s * 0.15, 0, 0.13);
        box(g, 0.06, 0.05, 0.17, LEAF, s * 0.22, 0, 0.21, lit(LEAF, 0.4)); // leaves
      }
      box(g, 0.15, 0.035, 0.84, SEA, 0, 0, 0.62, lit(SEA, 0.6));
      box(g, 0.045, 0.05, 0.78, SKY, 0, 0, 0.6, lit(SKY, 1));
      for (const [x, z, l] of [[0.085, 0.36, 0.16], [-0.085, 0.5, 0.2], [0.085, 0.68, 0.18], [-0.085, 0.84, 0.14]]) box(g, 0.06, 0.042, l, GREEN, x, 0, z, lit(GREEN, 0.6)); // coasts
      box(g, 0.1, 0.03, 0.12, SEA, 0, 0, 1.09, lit(SEA, 0.6));
      box(g, 0.05, 0.02, 0.1, SKY, 0, 0, 1.19, lit(SKY, 1));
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
