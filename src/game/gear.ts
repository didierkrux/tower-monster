import { Group, Object3D, Vector3 } from "three";
import type { MeebitRig } from "../meebits";
import type { GearId } from "./catalog";
import { box } from "./voxel";

// Blocky models of the gear shop's goods. Armour is also worn: attachGear puts it on the Meebit's
// bones (offsets measured on the T-pose: chest bone at ~0.79 m, head bone at ~1.18 m, head ~0.5 m cube).

const VEST = 0x4a5a3a, STRAP = 0x2a2a22, STEEL = 0xb8c0c8, GOLD = 0xffc93a, RED = 0xd8434a;

export function buildGear(id: GearId): Group {
  const g = new Group();
  switch (id) {
    case "vest":
      box(g, 0.46, 0.44, 0.06, VEST, 0, 0.1, 0.16);
      box(g, 0.46, 0.44, 0.06, VEST, 0, 0.1, -0.16);
      for (const s of [-1, 1]) box(g, 0.06, 0.44, 0.32, VEST, s * 0.23, 0.1, 0);
      box(g, 0.48, 0.06, 0.36, STRAP, 0, -0.05, 0);
      for (const x of [-0.12, 0.12]) box(g, 0.1, 0.12, 0.07, STRAP, x, 0.05, 0.19); // pockets
      break;
    case "helmet":
      box(g, 0.6, 0.14, 0.6, STEEL, 0, 0.52, 0);
      box(g, 0.6, 0.3, 0.06, STEEL, 0, 0.38, -0.3);
      for (const s of [-1, 1]) box(g, 0.06, 0.3, 0.6, STEEL, s * 0.3, 0.38, 0);
      box(g, 0.08, 0.14, 0.46, RED, 0, 0.64, 0);
      break;
    case "shield":
      box(g, 0.46, 0.05, 0.5, 0x6b4a2b, 0, 0, 0);
      box(g, 0.5, 0.06, 0.06, STEEL, 0, 0.01, 0.24);
      box(g, 0.5, 0.06, 0.06, STEEL, 0, 0.01, -0.24);
      box(g, 0.14, 0.07, 0.14, GOLD, 0, 0.02, 0);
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
        box(g, 0.06, 0.12, 0.06, GOLD, x + 0.1, 0.24, -0.02, { emissive: GOLD, glow: 0.6 }); // little wings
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

/** Put the armour the player owns on their Meebit. Returns what was attached (to hide the helmet in first person). */
export function attachGear(rig: MeebitRig, owned: string[]): { helmet?: Object3D; parts: Object3D[] } {
  const parts: Object3D[] = [];
  let helmet: Object3D | undefined;
  if (owned.includes("vest")) {
    const v = buildGear("vest");
    rig.attach(v, "spine_03");
    parts.push(v);
  }
  if (owned.includes("helmet")) {
    helmet = buildGear("helmet");
    rig.attach(helmet, "head", new Vector3(0, 0, 0.02));
    parts.push(helmet);
  }
  if (owned.includes("shield")) {
    // On the outer side of the left forearm (the top of the arm in the T-pose).
    const s = buildGear("shield");
    rig.attach(s, "lowerarm_l", new Vector3(0.08, 0.1, 0));
    parts.push(s);
  }
  return { helmet, parts };
}
