import { Group, Object3D, Vector3 } from "three";
import type { MeebitRig } from "../meebits";
import { wornArmor, wornClothes, type GearId } from "./catalog";
import { dress } from "./clothes";
import { look } from "./look";
import { lunarGear } from "./lunar";
import { martianGear } from "./martian";
import { saturnianGear } from "./saturnian";
import { meteoricGear } from "./meteoric";
import { solarGear } from "./solar";
import { putOnSunBoots, SUN_BOOTS } from "./platform";
import { box } from "./voxel";

// Blocky models of the gear shop's goods. Armour is also worn: attachGear puts it on the Meebit's
// bones (offsets measured on the T-pose: chest bone at ~0.79 m, head bone at ~1.18 m, head ~0.5 m cube).

const VEST = 0x4a5a3a, STRAP = 0x2a2a22, STEEL = 0xb8c0c8, GOLD = 0xffc93a, RED = 0xd8434a, CRYSTAL = 0x7de3ff, VIOLET = 0x5a4a9a;
const SHINE = { emissive: 0x3ab8e8, glow: 0.7 };

export function buildGear(id: GearId): Group {
  if (look() !== "earth") return { moon: lunarGear, mars: martianGear, saturn: saturnianGear, sun: solarGear, meteor: meteoricGear }[look() as "moon"](id);
  const g = new Group();
  switch (id) {
    case "vest":
      box(g, 0.46, 0.44, 0.06, VEST, 0, 0.1, 0.16);
      box(g, 0.46, 0.44, 0.06, VEST, 0, 0.1, -0.16);
      for (const s of [-1, 1]) box(g, 0.06, 0.44, 0.32, VEST, s * 0.23, 0.1, 0);
      box(g, 0.55, 0.06, 0.41, STRAP, 0, -0.05, 0);
      for (const x of [-0.12, 0.12]) box(g, 0.1, 0.12, 0.07, STRAP, x, 0.05, 0.19); // pockets
      break;
    case "helmet":
      box(g, 0.6, 0.14, 0.6, STEEL, 0, 0.52, 0);
      box(g, 0.66, 0.3, 0.06, STEEL, 0, 0.38, -0.3);
      for (const s of [-1, 1]) box(g, 0.06, 0.3, 0.57, STEEL, s * 0.3, 0.38, 0.015);
      box(g, 0.08, 0.14, 0.46, RED, 0, 0.64, 0);
      break;
    case "shield":
      box(g, 0.46, 0.05, 0.5, 0x6b4a2b, 0, 0, 0);
      box(g, 0.5, 0.06, 0.06, STEEL, 0, 0.01, 0.24);
      box(g, 0.5, 0.06, 0.06, STEEL, 0, 0.01, -0.24);
      box(g, 0.14, 0.07, 0.14, GOLD, 0, 0.02, 0);
      break;
    case "crystal-vest":
      for (const z of [0.16, -0.16]) {
        box(g, 0.46, 0.44, 0.06, VIOLET, 0, 0.1, z);
        for (const x of [-0.12, 0.12]) box(g, 0.2, 0.36, 0.05, CRYSTAL, x, 0.12, z * 1.25, SHINE);
      }
      for (const s of [-1, 1]) {
        box(g, 0.06, 0.44, 0.32, VIOLET, s * 0.23, 0.1, 0);
        box(g, 0.14, 0.12, 0.3, CRYSTAL, s * 0.2, 0.35, 0, SHINE); // shoulder shards
      }
      box(g, 0.56, 0.06, 0.42, GOLD, 0, -0.1, 0);
      break;
    case "crystal-helmet":
      box(g, 0.62, 0.14, 0.62, CRYSTAL, 0, 0.52, 0, SHINE);
      box(g, 0.66, 0.3, 0.06, CRYSTAL, 0, 0.38, -0.3, SHINE);
      for (const s of [-1, 1]) box(g, 0.06, 0.3, 0.57, CRYSTAL, s * 0.3, 0.38, 0.015, SHINE);
      box(g, 0.7, 0.06, 0.7, GOLD, 0, 0.45, 0); // stands out from the sides: level with them, the two would flicker
      for (const [x, z, h] of [[0, 0.1, 0.34], [-0.17, 0, 0.22], [0.17, 0, 0.22], [0, -0.17, 0.22]]) {
        box(g, 0.1, h, 0.1, 0xc8f6ff, x, 0.58 + h / 2, z, SHINE); // a crown of shards
      }
      break;
    case "crystal-shield":
      box(g, 0.5, 0.05, 0.54, CRYSTAL, 0, 0, 0, SHINE);
      for (const s of [-1, 1]) {
        box(g, 0.56, 0.08, 0.06, GOLD, 0, 0.01, s * 0.27);
        box(g, 0.06, 0.08, 0.56, GOLD, s * 0.27, 0.01, 0);
      }
      box(g, 0.2, 0.1, 0.2, VIOLET, 0, 0.03, 0).rotation.y = Math.PI / 4;
      box(g, 0.1, 0.14, 0.1, 0xc8f6ff, 0, 0.05, 0, SHINE);
      break;
    case "nuke":
      box(g, 0.34, 0.34, 0.56, 0x4a6a3a, 0, 0, 0);
      box(g, 0.24, 0.24, 0.14, 0xffd23f, 0, 0, 0.34);
      box(g, 0.36, 0.36, 0.08, 0xffd23f, 0, 0, 0.12);
      box(g, 0.36, 0.36, 0.08, 0x1d1a26, 0, 0, 0.02);
      box(g, 0.56, 0.05, 0.18, 0x3a4a2a, 0, 0, -0.32);
      box(g, 0.05, 0.56, 0.18, 0x3a4a2a, 0, 0, -0.32);
      box(g, 0.1, 0.1, 0.1, 0x8aff3a, 0, 0.2, -0.12, { emissive: 0x6aff1a, glow: 2.2, shadow: false });
      break;
    case "bomb":
      box(g, 0.34, 0.34, 0.34, 0x1d1a26, 0, 0, 0);
      box(g, 0.12, 0.1, 0.12, 0x5a5a62, 0, 0.21, 0);
      box(g, 0.04, 0.14, 0.04, 0xc9a24a, 0.03, 0.31, 0);
      box(g, 0.07, 0.07, 0.07, 0xffb347, 0.05, 0.4, 0, { emissive: 0xff8a00, glow: 2, shadow: false });
      break;
    case "boots":
      for (const x of [-0.14, 0.14]) {
        box(g, 0.18, 0.3, 0.2, 0x8a4a2a, x, 0.15, 0);
        box(g, 0.18, 0.1, 0.34, 0x8a4a2a, x, 0.05, 0.07);
        box(g, 0.2, 0.05, 0.36, 0xffffff, x, 0.0, 0.07);
        box(g, 0.06, 0.12, 0.06, GOLD, x + 0.1, 0.26, -0.02, { emissive: GOLD, glow: 0.6 }); // little wings
      }
      break;
    case "clover":
      for (const [x, y] of [[-0.11, 0.11], [0.11, 0.11], [-0.11, -0.11], [0.11, -0.11]]) {
        box(g, 0.18, 0.18, 0.06, 0x3aa84a, x, 0.3 + y, 0, { emissive: 0x1a6a2a, glow: 0.4 });
      }
      box(g, 0.04, 0.26, 0.04, 0x2a7a3a, 0.02, 0.06, 0);
      break;
  }
  return g;
}

/**
 * Put armour and clothes on a Meebit. Clothes show rather than the armour on the same part, which protects all
 * the same. Returns what was attached (first person hides it), and how to take it all off.
 */
export function attachGear(rig: MeebitRig, owned: string[]): { parts: Object3D[]; off: () => void } {
  const boots = owned.includes(SUN_BOOTS);
  if (boots) owned = owned.filter((id) => id !== SUN_BOOTS && id !== "high-tops"); // over any other shoes
  const clothes = dress(rig, owned), parts: Object3D[] = [], covered = wornClothes(owned).map((c) => c.part);
  for (const { id, part } of wornArmor(owned)) {
    if ((part === "head" && covered.includes("head")) || (part === "body" && covered.includes("top"))) continue;
    const g = buildGear(id);
    if (part === "body") rig.attach(g, "spine_03");
    else if (part === "head") rig.attach(g, "head", new Vector3(0, 0, 0.02));
    else rig.attach(g, "lowerarm_l", new Vector3(0.08, 0.1, 0)); // outer side of the left forearm (the top of the arm in the T-pose)
    parts.push(g);
  }
  if (boots) parts.push(...putOnSunBoots(rig));
  return {
    parts: [...parts, ...clothes.parts],
    off: () => {
      for (const p of parts) p.removeFromParent();
      clothes.off();
    },
  };
}
