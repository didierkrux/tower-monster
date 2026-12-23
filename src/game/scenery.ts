// What furnishes a level (see themes.ts): tall things standing in the room, smaller ones along the walls and
// something floating in the air. Everything comes from the level's number, so a team sees the same room.
import { BufferAttribute, BufferGeometry, Color, Group, Points, PointsMaterial } from "three";
import type { Collider } from "./physics";
import { box, vary } from "./voxel";

/** What can stand in a room, or (smaller) along its walls. */
export const PROPS = [
  "pillar", "tree", "pine", "palm", "bare", "crystal", "mushroom", "spire", "ruin", "totem", "books", "gears", "barrels", "lantern",
  "candle", "ice", "bones", "pipes", "flower", "cactus", "cloud", "knight", "blocks", "bamboo", "hive", "chess", "drill", "dish",
  "rocket", "dome", "tank", "arcade", "gift", "house", "speaker", "fruit", "jungle", "desert", "deep", "candy", "neon",
] as const;
export type Prop = (typeof PROPS)[number];
export type Air = "fly" | "sand" | "bubble" | "sprinkle" | "data" | "snow" | "ember" | "petal" | "dust" | "rain";

type Rand = () => number;
const pick = <T>(list: readonly T[], rand: Rand): T => list[Math.floor(rand() * list.length)];

const CORAL = [0xff7a6a, 0xff5fa8, 0xffb347, 0xb47aff];
const CANDY = [0xff5f9e, 0x5fc8ff, 0xffd84a, 0x7be08a, 0xb98aff];
const NEON = [0x2af0ff, 0xff3ad0, 0xa8ff3a];

/** Lit by itself. */
const lit = (color: number, glow = 1.6) => ({ emissive: color, glow, shadow: false });
const shade = (color: number, l: number): number => new Color(color).offsetHSL(0, 0, l).getHex();

/** One piece of furniture, around 4 m tall and within 1 m of its middle at the floor, facing +Z. `c`: its main colour, `a`: the level's glow. */
type Piece = (g: Group, rand: Rand, c: number, a: number) => void;
const PIECES: Partial<Record<Prop, Piece>> = {
  pillar(g, _, c, a) {
    box(g, 1.8, 0.4, 1.8, shade(c, -0.05), 0, 0.2, 0);
    box(g, 1.4, 4.0, 1.4, shade(c, 0.08), 0, 2.4, 0);
    box(g, 1.7, 0.3, 1.7, c, 0, 4.5, 0);
    box(g, 0.4, 0.4, 0.4, a, 0, 4.85, 0, lit(a, 2));
  },
  tree(g, rand, c) {
    box(g, 0.6, 2.6, 0.6, 0x7a5230, 0, 1.3, 0);
    box(g, 2.3, 1.2, 2.3, vary(c, 0.2, rand), 0, 3.1, 0);
    box(g, 1.6, 0.9, 1.6, vary(shade(c, 0.06), 0.2, rand), 0, 4.1, 0);
    box(g, 0.9, 0.7, 0.9, shade(c, 0.03), 1.1, 2.7, 0.5);
  },
  pine(g, _, c) {
    box(g, 0.45, 1.0, 0.45, 0x5e4026, 0, 0.5, 0);
    for (let i = 0; i < 5; i++) box(g, 2.2 - i * 0.42, 0.75, 2.2 - i * 0.42, shade(c, i % 2 ? 0.05 : 0), 0, 1.3 + i * 0.7, 0);
  },
  palm(g, _, c) {
    for (let i = 0; i < 6; i++) box(g, 0.5 - i * 0.03, 0.62, 0.5 - i * 0.03, i % 2 ? 0x9a7040 : 0x86602f, i * 0.07, 0.3 + i * 0.6, 0);
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      box(g, x ? 1.2 : 0.5, 0.16, z ? 1.2 : 0.5, c, 0.4 + x * 0.65, 3.85, z * 0.65);
      box(g, x ? 0.6 : 0.42, 0.15, z ? 0.6 : 0.42, shade(c, -0.05), 0.4 + x * 1.4, 3.6, z * 1.4);
    }
    box(g, 0.62, 0.35, 0.62, 0x6a4424, 0.4, 3.55, 0);
  },
  bare(g, rand, c) {
    box(g, 0.7, 2.6, 0.7, c, 0, 1.3, 0);
    box(g, 0.45, 1.6, 0.45, shade(c, 0.03), 0.1, 3.3, 0);
    for (const [s, y] of [[1, 2.2], [-1, 2.9], [1, 3.5]]) {
      const l = 0.8 + rand() * 0.4;
      box(g, l, 0.24, 0.24, shade(c, 0.05), s * (0.2 + l / 2), y, 0);
      box(g, 0.2, 0.8, 0.2, shade(c, 0.05), s * (0.15 + l), y + 0.45, 0.01);
    }
  },
  crystal(g, rand, c) {
    for (const [x, z, w, h] of [[0, 0, 0.8, 3.6], [0.62, 0.2, 0.5, 2.2], [-0.55, 0.35, 0.45, 1.7], [-0.2, -0.65, 0.5, 2.6]]) {
      const y = h * (0.9 + rand() * 0.2);
      box(g, w, y, w, c, x, y / 2, z, { emissive: c, glow: 0.55 });
      box(g, w * 0.55, 0.4, w * 0.55, shade(c, 0.15), x, y + 0.15, z, lit(c, 1.1));
    }
  },
  mushroom(g, _, c) {
    box(g, 0.7, 2.6, 0.7, 0xf0e4cc, 0, 1.3, 0);
    box(g, 2.6, 0.7, 2.6, c, 0, 2.9, 0);
    box(g, 1.8, 0.6, 1.8, c, 0, 3.5, 0);
    box(g, 2.0, 0.14, 2.0, 0xffe8c8, 0, 2.52, 0);
    for (const [x, z] of [[0.95, 0.9], [-0.95, 0.5], [0.3, -1.0]]) box(g, 0.45, 0.12, 0.45, 0xffffff, x, 3.29, z, { shadow: false });
    box(g, 0.5, 0.12, 0.5, 0xffffff, 0.2, 3.84, 0.2, { shadow: false });
  },
  spire(g, rand, c, a) {
    let y = 0;
    for (let i = 0; i < 4; i++) {
      const w = 1.7 - i * 0.38, h = 0.95 + rand() * 0.4;
      box(g, w, h, w, vary(c, 0.18, rand), (rand() - 0.5) * 0.2, y + h / 2, (rand() - 0.5) * 0.2);
      if (i < 3) box(g, w * 0.86, 0.1, w * 0.86, a, 0, y + h, 0, lit(a, 1.3));
      y += h + 0.03;
    }
  },
  ruin(g, rand, c) {
    const h = 2 + rand() * 1.8;
    box(g, 1.8, 0.35, 1.8, shade(c, -0.08), 0, 0.17, 0);
    box(g, 1.1, h, 1.1, c, 0, 0.35 + h / 2, 0);
    for (const x of [-0.35, 0, 0.35]) box(g, 0.14, h - 0.2, 1.18, shade(c, -0.1), x, 0.4 + h / 2, 0, { shadow: false });
    box(g, 0.6, 0.5, 0.7, shade(c, 0.04), -0.2, h + 0.55, 0.12);
    box(g, 0.24, h * 0.7, 0.2, 0x5a9a4a, 0.36, h * 0.6, 0.62, { shadow: false });
  },
  totem(g, _, c, a) {
    const colors = [c, shade(c, 0.12), shade(c, -0.08)];
    for (let i = 0; i < 3; i++) {
      const y = 0.7 + i * 1.35;
      box(g, 1.4 - i * 0.1, 1.3, 1.3 - i * 0.1, colors[i], 0, y, 0);
      for (const x of [-0.32, 0.32]) box(g, 0.3, 0.26, 0.14, a, x, y + 0.2, 0.67 - i * 0.05, lit(a, 1.5));
      box(g, 0.8, 0.2, 0.13, 0x2a2024, 0, y - 0.3, 0.66 - i * 0.05, { shadow: false });
    }
    for (const x of [-1, 1]) box(g, 0.8, 0.3, 0.3, a, x * 0.95, 3.5, 0);
  },
  books(g, rand, c) {
    box(g, 1.6, 4.2, 1.1, c, 0, 2.1, 0);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 5; i++) {
      const h = 0.55 + rand() * 0.25, col = pick([0xc83a3a, 0x3a6ac8, 0x3a9a5a, 0xd8a83a, 0x8a4ab8, 0xe8dcc0], rand);
      box(g, 0.24, h, 1.24 + (i % 2) * 0.06, col, -0.56 + i * 0.28, 0.3 + s + h / 2, 0, { shadow: false });
    }
  },
  gears(g, _, c, a) {
    box(g, 1.7, 0.5, 1.2, 0x4a4a52, 0, 0.25, 0);
    box(g, 0.5, 3.4, 0.5, 0x5e6068, 0, 2.1, -0.2);
    for (const [x, y, r] of [[0, 3.1, 1.1], [0.35, 1.45, 0.75]]) {
      box(g, r * 1.5, r * 1.5, 0.3, c, x, y, 0.3);
      box(g, r * 2, r * 0.45, 0.26, shade(c, -0.04), x, y, 0.3);
      box(g, r * 0.45, r * 2, 0.24, shade(c, -0.04), x, y, 0.3);
      box(g, r * 0.5, r * 0.5, 0.42, a, x, y, 0.3, lit(a, 1.2));
    }
  },
  barrels(g, _, c) {
    for (const [x, y, z] of [[-0.5, 0, 0.35], [0.5, 0, 0.3], [0, 0, -0.55], [0, 1.25, 0.05]]) {
      box(g, 0.86, 1.2, 0.86, c, x, y + 0.6, z);
      for (const b of [0.25, 0.95]) box(g, 0.92, 0.12, 0.92, 0x4a4a52, x, y + b, z, { shadow: false });
    }
  },
  lantern(g, _, c, a) {
    box(g, 0.9, 0.3, 0.9, 0x3a3038, 0, 0.15, 0);
    box(g, 0.22, 3.6, 0.22, 0x4a3c40, 0, 2.0, 0);
    box(g, 2.0, 0.18, 0.2, 0x4a3c40, 0, 3.8, 0);
    for (const x of [-0.85, 0.85]) {
      box(g, 0.62, 0.75, 0.62, c, x, 3.2, 0, { emissive: a, glow: 0.8 });
      box(g, 0.44, 1.0, 0.44, a, x, 3.2, 0, lit(a, 1.4));
    }
  },
  candle(g, _, c) {
    for (const [x, z, h] of [[0, 0, 2.8], [0.65, 0.35, 1.6], [-0.55, 0.5, 1.1]]) {
      const w = h > 2 ? 0.9 : 0.55;
      box(g, w, h, w, c, x, h / 2, z);
      box(g, w * 0.35, 0.6, w * 1.12, shade(c, 0.05), x + w * 0.15, h - 0.2, z, { shadow: false });
      box(g, 0.08, 0.2, 0.08, 0x2a2024, x, h + 0.15, z);
      box(g, 0.24, 0.42, 0.24, 0xffb03a, x, h + 0.42, z, lit(0xff8a1a, 2.2));
    }
  },
  ice(g, rand, c) {
    for (const [x, z, w, h] of [[0, 0, 1.0, 3.4], [0.6, -0.4, 0.6, 2.3], [-0.6, 0.3, 0.6, 1.8]]) {
      const y = h + rand() * 0.5;
      box(g, w, y, w, c, x, y / 2, z, { emissive: c, glow: 0.18 });
      box(g, w * 1.12, 0.22, w * 1.12, 0xffffff, x, y + 0.05, z);
    }
    box(g, 1.9, 0.24, 1.7, 0xf4faff, 0, 0.12, 0);
  },
  bones(g, _, c) {
    box(g, 1.7, 1.2, 1.4, c, 0, 1.6, 0);
    box(g, 1.2, 0.5, 1.1, c, 0, 0.8, 0.1);
    for (const x of [-0.42, 0.42]) box(g, 0.44, 0.46, 0.2, 0x201820, x, 1.65, 0.64);
    for (const x of [-0.4, -0.13, 0.14, 0.41]) box(g, 0.18, 0.28, 0.16, 0xffffff, x, 0.52, 0.6, { shadow: false });
    for (const x of [-1, 1]) {
      box(g, 0.3, 1.0, 0.3, shade(c, -0.05), x * 0.95, 2.4, -0.1);
      box(g, 0.24, 0.6, 0.24, shade(c, -0.1), x * 1.12, 3.0, -0.1);
    }
    box(g, 1.0, 0.55, 0.8, shade(c, -0.12), 0, 0.27, -0.1);
  },
  pipes(g, _, c, a) {
    for (const [x, z, h] of [[-0.5, 0, 4.2], [0.45, -0.3, 3.2], [0.3, 0.55, 2.0]]) {
      box(g, 0.55, h, 0.55, c, x, h / 2, z);
      for (const y of [0.4, h - 0.3]) box(g, 0.72, 0.22, 0.72, shade(c, -0.12), x, y, z);
    }
    box(g, 1.0, 0.36, 0.36, shade(c, 0.05), 0, 2.6, -0.12);
    box(g, 0.4, 0.4, 0.12, 0xf0f0f0, 0.3, 1.35, 0.86);
    box(g, 0.24, 0.24, 0.2, a, 0.3, 1.35, 0.86, lit(a, 1.6));
  },
  flower(g, rand, c) {
    box(g, 0.24, 3.0, 0.24, 0x3f8a3a, 0, 1.5, 0);
    for (const s of [-1, 1]) box(g, 0.9, 0.16, 0.4, 0x4fae45, s * 0.5, 1.0 + s * 0.25, 0);
    const p = vary(c, 0.25, rand);
    box(g, 2.3, 0.75, 0.3, p, 0, 3.4, 0.1);
    box(g, 0.75, 2.3, 0.28, p, 0, 3.4, 0.1);
    box(g, 1.6, 1.6, 0.2, shade(p, 0.08), 0, 3.4, 0.1);
    box(g, 0.8, 0.8, 0.46, 0xffd84a, 0, 3.4, 0.14);
  },
  cactus(g, _, c, a) {
    box(g, 0.9, 3.6, 0.9, c, 0, 1.8, 0);
    for (const [s, y] of [[1, 1.5], [-1, 2.1]]) {
      box(g, 0.7, 0.5, 0.5, c, s * 0.75, y, 0);
      box(g, 0.48, 1.2, 0.48, shade(c, 0.03), s * 0.98, y + 0.75, 0);
    }
    box(g, 0.5, 0.3, 0.5, a, 0, 3.72, 0);
    for (const x of [-0.25, 0.05, 0.3]) box(g, 0.06, 3.2, 0.96, shade(c, 0.14), x, 1.75, 0, { shadow: false });
  },
  cloud(g, _, c) {
    box(g, 1.5, 0.5, 1.5, c, 0, 0.25, 0);
    box(g, 0.8, 2.0, 0.8, shade(c, -0.04), 0, 1.3, 0);
    box(g, 2.6, 0.8, 1.7, c, 0, 2.8, 0);
    box(g, 1.5, 0.8, 1.3, c, 0.2, 3.45, 0);
    box(g, 0.9, 0.6, 1.2, shade(c, -0.03), -1.2, 2.6, 0.1);
  },
  knight(g, _, c, a) {
    box(g, 1.7, 0.5, 1.7, 0x6a6670, 0, 0.25, 0);
    for (const x of [-0.3, 0.3]) box(g, 0.42, 1.1, 0.5, shade(c, -0.08), x, 1.05, 0);
    box(g, 1.3, 1.3, 0.8, c, 0, 2.2, 0);
    for (const x of [-0.85, 0.85]) box(g, 0.42, 1.2, 0.5, shade(c, -0.05), x, 2.2, 0.05);
    box(g, 0.8, 0.8, 0.75, c, 0, 3.3, 0);
    box(g, 0.6, 0.14, 0.12, 0x18141c, 0, 3.35, 0.36);
    box(g, 0.2, 0.5, 0.85, a, 0, 3.8, 0);
    box(g, 0.16, 2.6, 0.12, 0xd8dce4, 0.85, 2.0, 0.55);
    box(g, 0.6, 0.14, 0.18, a, 0.85, 1.45, 0.55);
  },
  blocks(g, rand, c) {
    const colors = [c, 0xff5a5a, 0xffd23a, 0x5ac86a];
    for (let i = 0; i < 4; i++) {
      const p = new Group(), w = 1.35 - i * 0.12;
      p.position.set((rand() - 0.5) * 0.25, 0.68 + i * 1.12, 0);
      p.rotation.y = (rand() - 0.5) * 0.7;
      box(p, w, 1.1, w, colors[i], 0, 0, 0);
      box(p, w * 0.6, 0.6, w + 0.06, 0xffffff, 0, 0, 0, { shadow: false });
      box(p, w * 0.3, 0.3, w + 0.12, colors[(i + 1) % 4], 0, 0, 0, { shadow: false });
      g.add(p);
    }
  },
  bamboo(g, rand, c) {
    for (const [x, z] of [[0, 0], [0.55, 0.3], [-0.5, 0.35], [0.2, -0.6], [-0.45, -0.4]]) {
      const n = 4 + Math.floor(rand() * 3);
      for (let i = 0; i < n; i++) {
        box(g, 0.24, 0.72, 0.24, i % 2 ? c : shade(c, 0.05), x, 0.36 + i * 0.76, z);
        box(g, 0.3, 0.06, 0.3, shade(c, -0.12), x, 0.75 + i * 0.76, z, { shadow: false });
      }
      box(g, 0.8, 0.08, 0.26, shade(c, 0.08), x + 0.3, n * 0.76 - 0.4, z, { shadow: false });
    }
  },
  hive(g, _, c) {
    const w = [1.3, 1.8, 2.0, 1.7, 1.1];
    w.forEach((s, i) => box(g, s, 0.72, s, i % 2 ? shade(c, -0.07) : c, 0, 0.5 + i * 0.74, 0));
    box(g, 0.6, 0.6, 0.3, 0x3a2410, 0, 1.75, 0.92);
    for (const [x, y] of [[0.5, 2.6], [-0.6, 1.2]]) box(g, 0.24, 0.7, 0.24, 0xffc020, x, y, 0.91, lit(0xffa000, 0.9));
  },
  chess(g, rand, c) {
    const col = rand() < 0.5 ? c : 0x2e2830;
    box(g, 1.8, 0.4, 1.8, col, 0, 0.2, 0);
    box(g, 1.35, 0.35, 1.35, col, 0, 0.55, 0);
    box(g, 0.8, 2.2, 0.8, col, 0, 1.8, 0);
    box(g, 1.3, 0.3, 1.3, col, 0, 2.95, 0);
    if (rand() < 0.5) {
      box(g, 1.1, 0.8, 1.1, col, 0, 3.5, 0);
      for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) box(g, 0.32, 0.4, 0.32, col, x, 4.08, z);
    } else {
      box(g, 0.9, 0.9, 0.9, col, 0, 3.55, 0);
      box(g, 0.22, 0.8, 0.22, 0xffd04a, 0, 4.35, 0);
      box(g, 0.6, 0.2, 0.2, 0xffd04a, 0, 4.4, 0);
    }
  },
  drill(g, _, c, a) {
    for (const x of [-0.8, 0.8]) box(g, 0.24, 4.0, 0.3, 0x7a5a34, x, 2.0, 0);
    box(g, 2.0, 0.3, 0.42, 0x8a683e, 0, 4.0, 0);
    box(g, 0.9, 0.9, 0.9, c, 0, 3.0, 0);
    for (let i = 0; i < 4; i++) box(g, 0.75 - i * 0.16, 0.45, 0.75 - i * 0.16, i % 2 ? 0x9aa0aa : 0xc4cad4, 0, 2.35 - i * 0.46, 0);
    for (const [x, z, s] of [[-0.35, 0.5, 0.5], [0.45, 0.35, 0.4], [0.1, -0.55, 0.45]]) box(g, s, s, s, a, x, s / 2, z, { emissive: a, glow: 0.5 });
  },
  dish(g, _, c, a) {
    box(g, 1.4, 0.5, 1.4, 0x5a5c68, 0, 0.25, 0);
    box(g, 0.36, 2.4, 0.36, 0x8a8c98, 0, 1.6, 0);
    const d = new Group();
    d.position.set(0, 3.1, 0.1);
    d.rotation.x = -0.6;
    box(d, 2.2, 1.5, 0.16, c, 0, 0, 0);
    box(d, 1.5, 2.2, 0.14, c, 0, 0, 0);
    box(d, 1.3, 1.3, 0.24, shade(c, -0.1), 0, 0, 0);
    box(d, 0.12, 0.12, 1.0, 0x8a8c98, 0, 0, 0.5);
    box(d, 0.3, 0.3, 0.3, a, 0, 0, 1.0, lit(a, 2));
    g.add(d);
  },
  rocket(g, _, c, a) {
    for (const [x, z] of [[0.75, 0], [-0.75, 0], [0, 0.75], [0, -0.75]]) box(g, x ? 0.5 : 0.2, 1.1, z ? 0.5 : 0.2, a, x, 0.55, z);
    box(g, 1.2, 2.8, 1.2, c, 0, 1.8, 0);
    box(g, 1.28, 0.3, 1.28, a, 0, 2.7, 0);
    box(g, 0.9, 0.6, 0.9, a, 0, 3.5, 0);
    box(g, 0.5, 0.5, 0.5, a, 0, 4.0, 0);
    box(g, 0.5, 0.5, 0.2, 0x7ad8ff, 0, 2.1, 0.56, lit(0x3aa8ff, 0.8));
  },
  dome(g, rand, c) {
    box(g, 2.0, 0.5, 2.0, 0xd8dce4, 0, 0.25, 0);
    box(g, 1.7, 0.2, 1.7, 0x5a3a22, 0, 0.56, 0);
    for (const [x, z] of [[-0.45, 0.4], [0.45, 0.35], [0, -0.4]]) {
      const h = 1.2 + rand() * 1.1;
      box(g, 0.14, h, 0.14, 0x3f8a3a, x, 0.6 + h / 2, z);
      box(g, 0.7, 0.55, 0.7, vary(c, 0.25, rand), x, 0.7 + h, z);
    }
    for (const x of [-0.93, 0.93]) for (const z of [-0.93, 0.93]) box(g, 0.12, 3.2, 0.12, 0xeef4ff, x, 2.0, z);
    box(g, 2.04, 0.16, 2.04, 0xeef4ff, 0, 3.65, 0);
    box(g, 1.2, 0.3, 1.2, 0xbfeaff, 0, 3.86, 0, lit(0x8ad8ff, 0.7));
  },
  tank(g, _, c) {
    box(g, 1.6, 0.6, 1.6, 0x4a505c, 0, 0.3, 0);
    box(g, 1.1, 2.8, 1.1, c, 0, 2.0, 0, { emissive: c, glow: 0.7 });
    box(g, 0.44, 0.5, 1.2, 0xffffff, 0.12, 2.5, 0, lit(c, 0.8));
    box(g, 0.22, 0.26, 1.28, 0x201820, 0.15, 2.5, 0, { shadow: false });
    for (const x of [-0.62, 0.62]) for (const z of [-0.62, 0.62]) box(g, 0.14, 2.9, 0.14, 0x9aa4b0, x, 2.0, z);
    box(g, 1.6, 0.5, 1.6, 0x4a505c, 0, 3.65, 0);
  },
  arcade(g, rand, c, a) {
    box(g, 1.5, 2.2, 1.2, c, 0, 1.1, 0);
    box(g, 1.4, 1.7, 0.8, shade(c, -0.05), 0, 3.0, -0.15);
    const s = pick(NEON, rand);
    box(g, 1.1, 0.9, 0.2, s, 0, 2.95, 0.2, lit(s, 1.1));
    box(g, 0.4, 0.4, 0.3, 0x18141c, 0, 2.95, 0.2, { shadow: false });
    box(g, 1.52, 0.44, 0.96, a, 0, 4.0, -0.1, lit(a, 1.4));
    box(g, 0.12, 0.4, 0.12, 0x20202a, -0.35, 2.35, 0.42);
    box(g, 0.24, 0.2, 0.24, 0xff3a3a, -0.35, 2.6, 0.42);
    for (const x of [0.15, 0.42]) box(g, 0.18, 0.1, 0.18, 0xffe03a, x, 2.24, 0.42, lit(0xffc000, 1));
  },
  gift(g, rand, c, a) {
    let y = 0;
    for (const [w, h, col, rib] of [[1.7, 1.4, c, a], [1.25, 1.1, a, 0xffffff], [0.85, 0.8, pick(CANDY, rand), c]] as const) {
      box(g, w, h, w, col, 0, y + h / 2, 0);
      box(g, 0.24, h - 0.02, w + 0.08, rib, 0, y + h / 2, 0, { shadow: false });
      box(g, w + 0.06, h - 0.05, 0.22, rib, 0, y + h / 2, 0, { shadow: false });
      y += h;
    }
    for (const x of [-0.25, 0.25]) box(g, 0.4, 0.34, 0.2, a, x, y + 0.2, 0);
  },
  house(g, _, c, a) {
    box(g, 1.9, 2.0, 1.7, c, 0, 1.0, 0);
    for (let i = 0; i < 4; i++) box(g, 2.3 - i * 0.55, 0.4, 2.0 - i * 0.04, i % 2 ? 0xa8442e : 0xb8543a, 0, 2.2 + i * 0.39, 0);
    box(g, 0.6, 1.2, 0.2, 0x5a3a20, -0.4, 0.6, 0.8);
    box(g, 0.5, 0.5, 0.2, a, 0.45, 1.2, 0.8, lit(a, 1.2));
    box(g, 0.35, 0.9, 0.35, 0x7a6a66, 0.6, 3.2, -0.4);
  },
  speaker(g, rand, c, a) {
    box(g, 1.7, 0.3, 1.4, 0x1c1822, 0, 0.15, 0);
    for (const y of [1.25, 3.05]) {
      const s = pick(NEON, rand);
      box(g, 1.6, 1.7, 1.3, c, 0, y, 0);
      box(g, 1.15, 1.15, 0.2, 0x14101a, 0, y, 0.62);
      box(g, 0.8, 0.8, 0.28, s, 0, y, 0.62, lit(s, 1.2));
      box(g, 0.35, 0.35, 0.36, 0x14101a, 0, y, 0.62, { shadow: false });
    }
    box(g, 1.3, 0.2, 0.9, a, 0, 4.0, 0, lit(a, 1.8));
  },
  fruit(g, _, c) {
    box(g, 1.7, 0.7, 1.5, 0x9a6a38, 0, 0.35, 0);
    box(g, 1.8, 0.14, 1.6, 0x7a5028, 0, 0.6, 0);
    box(g, 1.9, 1.9, 1.7, c, 0, 1.75, 0);
    box(g, 1.4, 0.4, 1.3, shade(c, 0.05), 0, 2.85, 0);
    for (const x of [-0.6, 0.6]) box(g, 0.2, 1.7, 1.78, shade(c, -0.12), x, 1.75, 0, { shadow: false });
    box(g, 0.2, 0.7, 0.2, 0x5a3a20, 0, 3.35, 0);
    box(g, 0.8, 0.14, 0.4, 0x4fae45, 0.42, 3.5, 0);
  },
};

/** A tall thing standing in the room (within 1 m of its middle at the floor). */
export function column(kind: Prop, g: Group, x: number, z: number, rand: Rand, tint: number, accent: number): void {
  const prop = PIECES[kind];
  if (prop) {
    const p = new Group();
    p.position.set(x, 0, z);
    prop(p, rand, tint, accent);
    g.add(p);
  } else if (kind === "jungle") {
    box(g, 0.95, 4.2, 0.95, 0x6b4a2b, x, 2.1, z);
    for (const [dx, dz] of [[0.6, 0.1], [-0.6, -0.15], [0.1, -0.6], [-0.1, 0.6]]) box(g, 0.5, 0.5, 0.5, 0x5a3d22, x + dx, 0.25, z + dz);
    box(g, 2.7, 0.75, 2.7, vary(0x2f8a3a, 0.2, rand), x, 4.3, z);
    box(g, 1.8, 0.6, 1.8, vary(0x4fae45, 0.2, rand), x, 4.95, z);
    for (let i = 0; i < 4; i++) {
      const h = 0.8 + rand() * 1.4, a = rand() * 6.28;
      box(g, 0.09, h, 0.09, 0x6fc04a, x + Math.cos(a) * 1.15, 3.95 - h / 2, z + Math.sin(a) * 1.15, { shadow: false });
    }
  } else if (kind === "desert") {
    box(g, 1.8, 0.45, 1.8, 0xa87a3e, x, 0.22, z);
    box(g, 1.25, 2.4, 1.25, 0xd8a860, x, 1.6, z);
    box(g, 1.0, 1.4, 1.0, 0xe2b670, x, 3.45, z);
    box(g, 0.6, 0.5, 0.6, 0xffcf3a, x, 4.35, z, { emissive: 0xa86a00, glow: 0.9 });
    for (const y of [1.1, 1.75, 2.4]) box(g, 0.5, 0.28, 1.31, 0x2aa8b0, x, y, z, { emissive: 0x0a6a70, glow: 0.8, shadow: false });
  } else if (kind === "deep") {
    const c = pick(CORAL, rand);
    box(g, 1.5, 0.5, 1.5, 0x3a5a6a, x, 0.25, z);
    box(g, 0.6, 3.2, 0.6, c, x, 1.9, z);
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1, y = 1.2 + i * 0.5, up = 0.7 + rand() * 0.6, l = 0.95 - i * 0.07, dx = i % 4 < 2 ? s : 0, dz = i % 4 < 2 ? 0 : s;
      box(g, dx ? l : 0.34, 0.34, dz ? l : 0.34, c, x + dx * l * 0.65, y, z + dz * l * 0.65);
      box(g, 0.32, up, 0.32, c, x + dx * l * 1.05, y + up / 2, z + dz * l * 1.05);
      box(g, 0.2, 0.2, 0.2, 0xfff0d0, x + dx * l * 1.05, y + up + 0.1, z + dz * l * 1.05, { emissive: 0xffc89a, glow: 1.6, shadow: false });
    }
  } else if (kind === "candy") {
    const c = pick(CANDY, rand);
    box(g, 1.5, 0.6, 1.5, pick(CANDY, rand), x, 0.3, z);
    box(g, 1.0, 0.4, 1.0, 0xffffff, x, 0.78, z);
    box(g, 0.28, 2.4, 0.28, 0xffffff, x, 2.1, z);
    // the lollipop, facing the middle of the room
    const top = new Group();
    top.position.set(x, 3.9, z);
    top.rotation.y = Math.atan2(-x, -z);
    box(top, 2.0, 1.4, 0.34, c, 0, 0, 0);
    box(top, 1.4, 2.0, 0.32, c, 0, 0, 0);
    box(top, 1.3, 1.3, 0.42, 0xffffff, 0, 0, 0);
    box(top, 0.85, 0.85, 0.5, c, 0, 0, 0);
    box(top, 0.4, 0.4, 0.58, 0xffffff, 0, 0, 0);
    g.add(top);
  } else {
    const c = pick(NEON, rand);
    box(g, 1.7, 0.4, 1.7, 0x343c50, x, 0.2, z);
    box(g, 1.3, 4.0, 1.3, 0x20273a, x, 2.4, z);
    for (const y of [1.0, 1.9, 2.8, 3.7]) box(g, 1.38, 0.12, 1.38, c, x, y, z, { emissive: c, glow: 1.6, shadow: false });
    box(g, 0.12, 0.9, 0.12, 0x9aa4b8, x, 4.85, z);
    box(g, 0.26, 0.2, 0.26, 0xff4a4a, x, 5.24, z, { emissive: 0xff2a2a, glow: 2, shadow: false });
  }
}

/** Something low by the wall. */
function small(kind: Prop, g: Group, x: number, z: number, rand: Rand, tint: number, accent: number): void {
  const prop = PIECES[kind];
  if (prop) {
    const p = new Group();
    p.position.set(x, 0, z);
    p.rotation.y = Math.atan2(-x, -z);
    p.scale.setScalar(0.3 + rand() * 0.12);
    prop(p, rand, tint, accent);
    g.add(p);
    return;
  }
  const b = new Group(), first = rand() < 0.5;
  b.position.set(x, 0, z);
  b.rotation.y = rand() * 6.28;
  if (kind === "jungle") {
    if (first) {
      box(b, 0.24, 0.6, 0.24, 0xf0e2c8, 0, 0.3, 0);
      box(b, 0.95, 0.35, 0.95, pick([0xd8434a, 0xb060d8, 0xf08a2a], rand), 0, 0.75, 0);
      box(b, 0.2, 0.06, 0.2, 0xffffff, 0.2, 0.95, 0.15, { shadow: false });
    } else for (let i = 0; i < 5; i++) {
      const a = i * 1.257, h = 0.5 + rand() * 0.6;
      box(b, 0.16, h, 0.16, vary(0x4fae45, 0.25, rand), Math.cos(a) * 0.32, h / 2, Math.sin(a) * 0.32);
    }
  } else if (kind === "desert") {
    if (first) {
      box(b, 0.42, 1.3, 0.42, 0x4a9a4a, 0, 0.65, 0);
      box(b, 0.9, 0.24, 0.24, 0x4a9a4a, 0.15, 0.6, 0);
      box(b, 0.23, 0.5, 0.23, 0x4a9a4a, 0.5, 0.9, 0);
      box(b, 0.22, 0.14, 0.22, 0xff6aa8, 0, 1.36, 0);
    } else {
      box(b, 0.75, 0.6, 0.55, 0xb8602e, 0, 0.3, 0);
      box(b, 0.4, 0.22, 0.32, 0x8a4420, 0, 0.7, 0);
      box(b, 0.6, 0.14, 0.6, 0xffcf3a, 0, 0.42, 0);
    }
  } else if (kind === "deep") {
    if (first) for (let i = 0; i < 4; i++) {
      const h = 0.6 + rand() * 0.8;
      box(b, 0.14, h, 0.14, pick([0x2a9a6a, 0x4ac88a, 0x1f7a5a], rand), (i - 1.5) * 0.24, h / 2, (i % 2) * 0.25);
    } else {
      box(b, 0.9, 0.35, 0.6, 0xe8c8a0, 0, 0.17, 0);
      box(b, 0.7, 0.3, 0.3, 0xffe2c0, 0, 0.45, -0.25);
      box(b, 0.24, 0.24, 0.24, 0xffffff, 0, 0.46, 0.08, { emissive: 0xbfeaff, glow: 1.2, shadow: false });
    }
  } else if (kind === "candy") {
    if (first) {
      for (let i = 0; i < 5; i++) box(b, 0.22, 0.24, 0.22, i % 2 ? 0xffffff : 0xe8323c, 0, 0.12 + i * 0.24, 0);
      box(b, 0.5, 0.2, 0.22, 0xe8323c, 0.14, 1.3, 0);
      box(b, 0.2, 0.22, 0.22, 0xffffff, 0.3, 1.09, 0);
    } else {
      const c = pick(CANDY, rand);
      box(b, 0.85, 0.4, 0.85, c, 0, 0.2, 0);
      box(b, 0.6, 0.3, 0.6, c, 0, 0.53, 0);
    }
  } else {
    const c = pick(NEON, rand);
    if (first) {
      box(b, 0.9, 0.7, 0.7, 0x3a4358, 0, 0.35, 0);
      box(b, 0.7, 0.36, 0.76, c, 0, 0.4, 0, { emissive: c, glow: 1.2, shadow: false });
    } else {
      box(b, 0.36, 1.1, 0.36, 0x8a94a8, 0, 0.55, 0);
      box(b, 0.95, 0.2, 0.2, 0x8a94a8, 0, 0.75, 0);
      box(b, 0.3, 0.2, 0.3, c, 0, 1.2, 0, { emissive: c, glow: 2, shadow: false });
    }
  }
  g.add(b);
}

/** Things along the wall, except where `free` says no. */
export function edges(kind: Prop, g: Group, radius: number, rand: Rand, tint: number, accent: number, free: (x: number, z: number) => boolean, colliders: Collider[], square = false): void {
  const n = square ? 22 : 18;
  for (let i = 0; i < n; i++) {
    const a = ((i + rand() * 0.7) / n) * Math.PI * 2;
    // Along the walls of a square room: the same turn round, pushed out to the sides.
    const r = (radius - 1 - rand() * 0.6) / (square ? Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) : 1), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    small(kind, g, x, z, rand, tint, accent);
    colliders.push({ kind: "circle", x, z, r: 0.45 });
  }
}

/** Colours, size, how fast it rises (or falls) and how much it sways. */
const AIR: Record<Air, { colors: readonly number[]; size: number; rise: number; sway: number }> = {
  fly: { colors: [0xe8ff7a, 0x9dff4a], size: 0.09, rise: 0.12, sway: 0.7 },
  sand: { colors: [0xffe2a0, 0xe8c07a], size: 0.06, rise: -0.1, sway: 1.6 },
  bubble: { colors: [0xd8f6ff, 0x8ae0ff], size: 0.12, rise: 0.8, sway: 0.25 },
  sprinkle: { colors: CANDY, size: 0.1, rise: -0.5, sway: 0.35 },
  data: { colors: [], size: 0.08, rise: 1.3, sway: 0.05 },
  snow: { colors: [0xffffff, 0xe0f2ff], size: 0.1, rise: -0.6, sway: 0.4 },
  ember: { colors: [0xff8a3a, 0xffc85a, 0xff4a2a], size: 0.08, rise: 0.9, sway: 0.4 },
  petal: { colors: [0xffb0d0, 0xffffff, 0xff7aa8], size: 0.1, rise: -0.35, sway: 1 },
  dust: { colors: [0xfff0d0, 0xc8c0d8], size: 0.05, rise: 0.05, sway: 0.5 },
  rain: { colors: [0x9ad0ff, 0xc8e8ff], size: 0.07, rise: -4, sway: 0.02 },
};

/** What floats in the air. Add it after the scenery is merged, and dispose of it with the place. */
export function air(kind: Air, g: Group, radius: number, rand: Rand, accent: number): { update(time: number): void; dispose(): void } {
  const { size, rise, sway } = AIR[kind], colors = kind === "data" ? [accent, 0xffffff] : AIR[kind].colors, n = 110, H = 5, c = new Color();
  const home = new Float32Array(n * 3), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * (radius - 1);
    home.set([Math.cos(a) * r, rand() * H, Math.sin(a) * r], i * 3);
    c.set(pick(colors, rand)).toArray(col, i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("color", new BufferAttribute(col, 3));
  const points = new Points(geo, new PointsMaterial({ size, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
  points.frustumCulled = false;
  g.add(points);
  return {
    update(time) {
      for (let i = 0; i < n; i++) {
        const y = (((home[i * 3 + 1] + time * rise * (0.7 + (i % 7) * 0.1)) % H) + H) % H;
        pos[i * 3] = home[i * 3] + Math.sin(time * 0.7 + i) * sway;
        pos[i * 3 + 1] = y + 0.1;
        pos[i * 3 + 2] = home[i * 3 + 2] + Math.cos(time * 0.6 + i * 1.7) * sway;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      points.material.dispose();
    },
  };
}
