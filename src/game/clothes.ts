import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, SkinnedMesh, Vector2, Vector3,
} from "three";
import type { BodyType, MeebitRig } from "../meebits";
import { CLOTHES, ClothesDef, ClothesId, wornClothes } from "./catalog";
import { look } from "./look";
import { LUNAR_CLOTHES } from "./lunar";
import { MARTIAN_CLOTHES } from "./martian";
import { SATURNIAN_CLOTHES } from "./saturnian";
import { METEORIC_CLOTHES } from "./meteoric";
import { SOLAR_CLOTHES } from "./solar";

// Clothes for Meebits. The models come in layers (body, legs, head under upper, lower, shoes, hair, hat), and
// every Meebit has one of three bodies. So a garment is a thin shell of small coloured squares cut to that body:
// it takes the bones' pull of the nearest skin, bends like it, and the Meebit's own garment is hidden under it.
// A square left out (null) is a hole: the skin really shows.

type Box = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number];
/** Skin measurements in the T-pose, metres (left side; the right one mirrors it). */
interface Fit { torso: Box; arm: Box; elbow: number; hips: Box; leg: Box; foot: Box; head: Box }

const MALE: Fit = {
  torso: [-0.175, 0.59, -0.08, 0.175, 1.17, 0.03], arm: [0.12, 1.07, -0.08, 0.61, 1.18, 0.03], elbow: 0.41,
  hips: [-0.18, 0.5, -0.08, 0.18, 0.66, 0.035], leg: [0.08, 0.08, -0.05, 0.18, 0.56, 0.03],
  foot: [0.08, 0, -0.05, 0.18, 0.1, 0.17], head: [-0.28, 1.2, -0.23, 0.28, 1.65, 0.18],
};
export const FITS: Record<BodyType, Fit> = {
  male: MALE,
  visitor: { ...MALE, arm: [0.12, 1.08, -0.075, 0.86, 1.175, 0.025], elbow: 0.5, head: [-0.3, 1.2, -0.23, 0.3, 1.65, 0.18] },
  female: {
    torso: [-0.15, 0.58, -0.08, 0.15, 1.12, 0.05], arm: [0.12, 1.02, -0.05, 0.54, 1.1, 0.025], elbow: 0.36,
    hips: [-0.15, 0.5, -0.08, 0.15, 0.68, 0.05], leg: [0.08, 0.06, -0.03, 0.15, 0.56, 0.05],
    foot: [0.08, 0, -0.03, 0.15, 0.08, 0.15], head: [-0.23, 1.18, -0.2, 0.23, 1.63, 0.2],
  },
};

type Side = "front" | "back" | "left" | "right" | "top" | "bottom";
/** One square: the side it's on, its centre, and its column and row counted from the left and the bottom. */
interface Cell { side: Side; x: number; y: number; z: number; i: number; j: number; cols: number; rows: number }
type Paint = (c: Cell) => number | null;

const CELL = 0.025;

class Shell {
  readonly pos: number[] = [];
  readonly col: number[] = [];
  readonly nor: number[] = [];
  readonly idx: number[] = [];
  private readonly c = new Color();
  /** colours painted as another one */
  dye: Record<number, number> = {};

  /** The six sides of a box, `grow` metres off the skin, cut in squares and painted. */
  box([x0, y0, z0, x1, y1, z1]: Box, grow: number, paint: Paint): void {
    const lo = [x0 - grow, y0, z0 - grow], hi = [x1 + grow, y1, z1 + grow];
    const sides: [Side, number, number, number, number][] = [ // name, axis it faces, which way, column axis, row axis
      ["front", 2, 1, 0, 1], ["back", 2, -1, 0, 1], ["left", 0, 1, 2, 1], ["right", 0, -1, 2, 1], ["top", 1, 1, 0, 2], ["bottom", 1, -1, 0, 2],
    ];
    for (const [side, axis, way, u, v] of sides) {
      const cols = Math.max(1, Math.round((hi[u] - lo[u]) / CELL)), rows = Math.max(1, Math.round((hi[v] - lo[v]) / CELL));
      const du = (hi[u] - lo[u]) / cols, dv = (hi[v] - lo[v]) / rows;
      const flip = (axis === 2 ? way < 0 : way > 0); // keeps every square facing out
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const p = [0, 0, 0];
        p[axis] = way > 0 ? hi[axis] : lo[axis];
        p[u] = lo[u] + (i + 0.5) * du;
        p[v] = lo[v] + (j + 0.5) * dv;
        const color = paint({ side, x: p[0], y: p[1], z: p[2], i, j, cols, rows });
        if (color === null) continue;
        const n = this.pos.length / 3;
        this.c.set(this.dye[color] ?? color);
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const q = [...p];
          q[u] = lo[u] + (i + a) * du;
          q[v] = lo[v] + (j + b) * dv;
          this.pos.push(...q);
          this.col.push(this.c.r, this.c.g, this.c.b);
          this.nor.push(...[0, 1, 2].map((k) => (k === axis ? way : 0)));
        }
        this.idx.push(...(flip ? [n, n + 2, n + 1, n, n + 3, n + 2] : [n, n + 1, n + 2, n, n + 2, n + 3]));
      }
    }
  }

  /** The same on both sides of the body. The paint sees the left one; `m` is 1 for left, -1 for right. */
  pair([x0, y0, z0, x1, y1, z1]: Box, grow: number, paint: (c: Cell, m: number) => number | null): void {
    this.box([x0, y0, z0, x1, y1, z1], grow, (c) => paint(c, 1));
    this.box([-x1, y0, z0, -x0, y1, z1], grow, (c) => paint({
      ...c, x: -c.x, side: c.side === "left" ? "right" : c.side === "right" ? "left" : c.side,
      i: c.side === "left" || c.side === "right" ? c.i : c.cols - 1 - c.i,
    }, -1));
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.idx);
    return g;
  }
}

/** A number in 0..1 that is always the same for the same square. */
function noise(a: number, b: number, c = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
const pick = (list: number[], c: Cell, seed = 0) => list[Math.floor(noise(c.i, c.j, seed + c.side.length * 7 + c.side.charCodeAt(0)) * list.length)];
const SEED = { front: 0, back: 5, left: 11, right: 17, top: 3, bottom: 9 };

/** The game's little monster, for the t-shirt and the cap. */
const FACE = [
  "g......g",
  "gg....gg",
  "gggggggg",
  "gwwggwwg",
  "gwkggkwg",
  "gggggggg",
  "gkwkwkwg",
  "gkkkkkkg",
  ".gggggg.",
];
const INK: Record<string, number> = { g: 0x54c45e, w: 0xffffff, k: 0x1d1a26 };
/** The face's colour on this square, when its bottom row is `row` and it sits in the middle of the side. */
function face(c: Cell, row: number): number | null {
  const i = c.i - Math.round((c.cols - 8) / 2), line = FACE[FACE.length - 1 - (c.j - row)];
  return INK[line?.[i] ?? "."] ?? null;
}

/** Flowers and leaves over a summer shirt, repeating without lining up. */
const FLOWER = [".pp.....", "ppppl...", "pyypll..", "pyyp.l..", ".pp...o.", "l....ooo", "ll....o.", ".l......"];
function hawaii(c: Cell): number {
  const s = SEED[c.side], j = c.j + s, i = c.i + s + (Math.floor(j / 8) % 2) * 4;
  const k = FLOWER[7 - (((j % 8) + 8) % 8)][((i % 8) + 8) % 8];
  return { p: 0xff6fa8, y: 0xffe14d, l: 0x1c8f6a, o: 0xff9a3c }[k] ?? 0x25b5c9;
}

/** `skin`: its colour, to draw the arms or legs too. The models leave out the skin their own clothes cover. */
function build(id: ClothesId, f: Fit, skin: number | null = null): BufferGeometry {
  const s = new Shell();
  if (skin !== null) {
    const bare = () => skin, part = CLOTHES.find((c) => c.id === id)!.part;
    if (part === "top") {
      s.box([f.torso[0], f.torso[4] - 0.22, f.torso[2], f.torso[3], f.torso[4] - 0.01, f.torso[5]], 0.003, bare);
      s.pair([...f.arm.slice(0, 3), f.arm[3] - 0.03, f.arm[4], f.arm[5]] as unknown as Box, 0.003, bare);
    }
    if (part === "legs") s.pair(f.leg, 0.003, bare);
  }
  if (look() !== "earth") s.dye = { moon: LUNAR_CLOTHES, mars: MARTIAN_CLOTHES, saturn: SATURNIAN_CLOTHES, sun: SOLAR_CLOTHES, meteor: METEORIC_CLOTHES }[look() as "moon"][id]; // after the skin, which keeps its colour
  const [, ty0, , , ty1] = f.torso;
  /** Sleeves from the shoulder to `end`; `cuff` is the colour of the last squares. */
  const sleeves = (end: number, grow: number, paint: Paint) => {
    const [ax0, ay0, az0, , ay1, az1] = f.arm;
    s.pair([ax0 + grow, ay0 - grow, az0, end - grow, ay1 + grow, az1], grow, (c) => (c.side === "left" || c.side === "right" ? null : paint(c)));
  };
  const collar = (c: Cell, w: number, deep: number) => c.side === "top" && Math.abs(c.x) < w && c.z > f.torso[2] + deep;
  switch (id) {
    case "monster-tee": {
      const paint: Paint = (c) => (c.side === "bottom" ? null
        : c.side === "front" ? face(c, Math.round(c.rows * 0.38)) ?? pick([0xffc93a, 0xffc93a, 0xf7bd2c], c)
        : collar(c, 0.09, -1) ? 0x1d1a26 : pick([0xffc93a, 0xffc93a, 0xf7bd2c], c));
      s.box(f.torso, 0.026, paint);
      const end = f.arm[0] + (f.elbow - f.arm[0]) * 0.72;
      sleeves(end, 0.02, (c) => (c.i >= c.cols - 1 ? 0x1d1a26 : pick([0xffc93a, 0xffc93a, 0xf7bd2c], c)));
      break;
    }
    case "summer-shirt":
      s.box(f.torso, 0.028, (c) => {
        if (c.side === "bottom") return null;
        if (c.side === "front") {
          const up = ty1 - c.y, off = Math.abs(c.x);
          if (up < 0.15 && off < 0.075 - up * 0.45) return null; // open collar, on the skin
          if (up < 0.19 && off < 0.1 - up * 0.42) return 0xfff3d6;
          if (off < CELL * 0.6) return c.j % 4 === 1 ? 0x8a5a30 : 0xfff3d6; // buttons
        }
        return collar(c, 0.1, -1) ? 0xfff3d6 : hawaii(c);
      });
      sleeves(f.elbow - 0.02, 0.026, hawaii);
      break;
    case "sweater": {
      const knit = (c: Cell, along: number) => {
        const red = (c.i + c.j) % 2 ? 0xc8323c : 0xb82a34, k = Math.round(along / CELL), zig = Math.abs(((c.i % 6) + 6) % 6 - 3);
        if (k === 9 || k === 17) return 0xfff6ea;
        if (k - 11 === zig) return 0xfff6ea;
        if (k - 13 === zig) return 0x2f8f5a;
        return red;
      };
      s.box(f.torso, 0.034, (c) => (c.side === "bottom" ? null : c.side === "top" ? (collar(c, 0.12, -1) ? 0xfff6ea : 0xb82a34)
        : c.y < ty0 + 0.05 ? (c.i % 2 ? 0xfff6ea : 0xe9dcc8) : knit(c, c.y - ty0)));
      sleeves(f.arm[3] - 0.03, 0.028, (c) => (c.i >= c.cols - 2 ? 0xfff6ea : c.i % 8 === 3 ? 0xfff6ea : c.i % 8 === 5 ? 0x2f8f5a : (c.i + c.j) % 2 ? 0xc8323c : 0xb82a34));
      break;
    }
    case "ripped-jeans": {
      const blue = [0x3f6ea8, 0x3f6ea8, 0x4a7ab4, 0x38649c];
      s.box(f.hips, 0.018, (c) => (c.side === "top" || (c.side === "bottom" && Math.abs(c.x) > 0.06) ? null
        : c.j >= c.rows - 1 ? (c.i % 4 === 1 ? 0x2a4c78 : 0x6b4a2b)
        : c.side === "back" && Math.abs(Math.abs(c.x) - 0.1) < 0.05 && c.j > 1 ? (c.j === c.rows - 2 ? 0xd9a53a : 0x32588a) : pick(blue, c)));
      s.pair(f.leg, 0.018, (c, m) => {
        if (c.side === "top" || c.side === "bottom") return null;
        if (c.j < 1) return 0x8fb4dc; // turned-up hem
        const h = c.y - f.leg[1];
        if (c.side === "front") {
          // Holes: the left knee and right thigh wide open, with white threads across.
          for (const [at, half] of m > 0 ? [[0.23, 0.05], [0.37, 0.025]] : [[0.16, 0.025], [0.33, 0.05]]) {
            const d = Math.abs(h - at);
            if (d < half && c.i > 0 && c.i < c.cols - 1) return half > 0.03 && d < 0.013 ? 0xe8f0fa : null;
            if (d < half + CELL && noise(c.i, c.j, m) > 0.3) return 0xb9d2ee;
          }
        }
        if (c.side === "left" && Math.abs(c.i - (c.cols - 1) / 2) < 0.6) return 0xd9a53a; // stitched seam
        return pick(blue, c, m);
      });
      break;
    }
    case "shorts": {
      const cloth = (c: Cell) => (c.side === "left" || (c.side === "right" && Math.abs(c.x) > 0.12) ? (c.i % 3 === 1 ? 0xffffff : 0xff7a2f) : pick([0xff7a2f, 0xff7a2f, 0xf56e24], c));
      s.box(f.hips, 0.024, (c) => (c.side === "top" || (c.side === "bottom" && Math.abs(c.x) > 0.06) ? null
        : c.j >= c.rows - 1 ? 0xffffff : c.side === "front" && Math.abs(c.x) < 0.03 && c.j >= c.rows - 3 ? 0x1d1a26 : cloth(c)));
      s.pair([f.leg[0], 0.36, f.leg[2] - 0.012, f.leg[3], f.leg[4], f.leg[5] + 0.004], 0.026, (c) => (c.side === "top" || c.side === "bottom" ? null : c.j < 1 ? 0xffffff : cloth(c)));
      break;
    }
    case "high-tops": {
      const RED = 0xd8222e, INKY = 0x1a1a20, WHITE = 0xf6f6f6;
      const [x0, , z0, x1, y1, z1] = f.foot;
      s.pair([x0, 0.004, z0, x1, y1 + 0.022, z1], 0.026, (c) => {
        if (c.side === "bottom") return RED;
        const front = c.z > z1 - 0.05;
        if (c.side === "top") return c.z < f.leg[5] + 0.03 ? null : front ? WHITE : c.i % 2 ? WHITE : INKY; // laces
        if (c.j < 1) return WHITE; // sole
        if (front) return c.j < 2 ? RED : WHITE;
        if (c.side === "back") return RED;
        return c.z < z0 + 0.03 || (c.j === 1 && c.z > 0.02) ? RED : WHITE;
      });
      s.pair([x0, y1 - 0.01, z0, x1, y1 + 0.115, f.leg[5] + 0.006], 0.03, (c) => (c.side === "top" || c.side === "bottom" ? null
        : c.j >= c.rows - 1 ? INKY : c.side === "front" ? (c.j % 2 ? WHITE : INKY) : c.j === c.rows - 2 ? RED : INKY));
      break;
    }
    case "cap": {
      const [x0, , z0, x1, y1, z1] = f.head, BLUE = [0x2a4fb0, 0x2a4fb0, 0x2546a0];
      s.box([x0, BRIM, z0, x1, y1 + 0.07, z1], 0.026, (c) => {
        if (c.side === "bottom") return null;
        if (c.side === "front") return face(c, 0) ?? 0xf6f6f6;
        if (c.side === "back" && Math.abs(c.x) < 0.07 && c.j < 2) return null; // the gap over the strap
        return c.side !== "top" && c.j < 1 ? 0x1d3a86 : pick(BLUE, c);
      });
      s.box([x0 + 0.03, y1 + 0.06, z0 + 0.03, x1 - 0.03, y1 + 0.12, z1 - 0.03], 0, (c) => (c.side === "bottom" ? null
        : c.side === "top" && Math.abs(c.x) < 0.03 && Math.abs(c.z - (z0 + z1) / 2) < 0.03 ? 0xf6f6f6 : pick(BLUE, c)));
      s.box([x0 + 0.02, BRIM - 0.004, z1 + 0.02, x1 - 0.02, BRIM + 0.026, z1 + 0.2], 0, (c) => (c.side === "bottom" ? 0x173070 : 0x1d3a86));
      if (look() !== "earth") {
        // An aerial, to call the Earth.
        s.box([-0.012, y1 + 0.12, -0.04, 0.012, y1 + 0.26, -0.016], 0, () => 0x9aa0b4);
        s.box([-0.04, y1 + 0.25, -0.068, 0.04, y1 + 0.33, 0.012], 0, () => 0xffc93a);
      }
      break;
    }
    case "beanie": {
      const [x0, , z0, x1, y1, z1] = f.head, knit: Paint = (c) => (c.side === "bottom" ? null : (c.i + c.j) % 2 ? 0x7a4bd0 : 0x6c40bc);
      s.box([x0, BRIM, z0, x1, y1 + 0.07, z1], 0.026, (c) => (c.side !== "top" && c.side !== "bottom" && c.j === c.rows - 2 ? 0xfff6ea : knit(c)));
      s.box([x0, BRIM - 0.01, z0, x1, BRIM + 0.065, z1], 0.042, (c) => (c.side === "bottom" ? null : c.i % 2 ? 0xfff6ea : 0xe6dccb)); // the fold
      s.box([x0 + 0.03, y1 + 0.06, z0 + 0.03, x1 - 0.03, y1 + 0.13, z1 - 0.03], 0, knit);
      s.box([x0 + 0.1, y1 + 0.12, z0 + 0.09, x1 - 0.1, y1 + 0.17, z1 - 0.09], 0, knit);
      const z = (z0 + z1) / 2;
      s.box([-0.075, y1 + 0.16, z - 0.075, 0.075, y1 + 0.3, z + 0.075], 0, (c) => pick([0xffffff, 0xfff6ea, 0xe6dccb], c)); // pompom
      break;
    }
  }
  return s.geometry();
}

/** Hats start here, just over the eyes. */
const BRIM = 1.53;
const cloth = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide });

/** A garment by itself, for the shop: centred, arms out. */
export function buildClothes(id: ClothesId): Mesh {
  const g = build(id, MALE);
  g.center();
  const m = new Mesh(g, cloth());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** What each garment replaces on the Meebit, and the skin it hangs on. */
const LAYERS: Record<ClothesDef["part"], { skin: string; hides: string[] }> = {
  head: { skin: "head", hides: ["hat"] },
  top: { skin: "body", hides: ["upper", "coat"] },
  legs: { skin: "legs", hides: ["lower"] },
  feet: { skin: "legs", hides: ["shoes"] },
};

/** A skinned mesh's layer: "body", "upper"... (some models number them: "body.001"). */
const layerOf = (m: SkinnedMesh) => (m.material as MeshStandardMaterial).name?.split(".")[0] ?? "";

/** Put the garments among `owned` on this Meebit. Returns how to take them off. */
export function dress(rig: MeebitRig, owned: string[]): { parts: SkinnedMesh[]; off: () => void } {
  const layers: SkinnedMesh[] = [], parts: SkinnedMesh[] = [], undo: (() => void)[] = [];
  rig.model.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh) layers.push(o as SkinnedMesh);
  });
  for (const { id, part } of wornClothes(owned)) {
    const { skin, hides } = LAYERS[part], on = layers.find((m) => layerOf(m) === skin);
    if (!on) continue;
    const mesh = tailor(build(id, FITS[rig.bodyType], skinColor(layers)), on, rig);
    parts.push(mesh);
    undo.push(() => {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
    });
    for (const m of layers) {
      if (!hides.includes(layerOf(m))) continue;
      m.visible = false;
      undo.push(() => (m.visible = true));
    }
    if (part === "head") for (const m of layers) if (["hair", "upper", "coat"].includes(layerOf(m))) undo.push(tuckUnder(m, rig));
  }
  return { parts, off: () => undo.splice(0).forEach((f) => f()) };
}

/** The commonest colour of a layer's corners that follow `bone`. Null when they are see-through. */
function colorAt(m: SkinnedMesh | undefined, bone: string): number | null {
  const map = (m?.material as MeshStandardMaterial | undefined)?.map;
  if (!m || !map?.image) return null;
  const at = m.skeleton.bones.findIndex((b) => b.name === bone), { skinIndex, skinWeight, uv } = m.geometry.attributes;
  const img = map.image as CanvasImageSource & { width: number; height: number }, p = new Vector2(), found = new Map<number, number>();
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const { data } = g.getImageData(0, 0, img.width, img.height);
  map.updateMatrix();
  for (let i = 0; i < uv.count; i++) {
    if (skinIndex.getX(i) !== at || skinWeight.getX(i) < 0.6) continue;
    p.fromBufferAttribute(uv as BufferAttribute, i).applyMatrix3(map.matrix);
    const k = 4 * (Math.min(img.height - 1, Math.floor(p.y * img.height)) * img.width + Math.min(img.width - 1, Math.floor(p.x * img.width)));
    const rgb = (data[k] << 16) | (data[k + 1] << 8) | data[k + 2];
    if (data[k + 3] > 200) found.set(rgb, (found.get(rgb) ?? 0) + 1);
  }
  return [...found].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

/** This Meebit's skin colour, from its hands, or its face under long sleeves. Null for see-through skin. */
function skinColor(layers: SkinnedMesh[]): number | null {
  const layer = (n: string) => layers.find((m) => layerOf(m) === n);
  if (layer("body")?.name.includes("dissected")) return null;
  return colorAt(layer("body"), "hand_l") ?? colorAt(layer("head"), "head");
}

/** Takes a mesh's stored positions to metres in the T-pose (they are packed, and the same for all its bones). */
function toRest(m: SkinnedMesh, rig: MeebitRig): Matrix4 {
  const s = m.skeleton;
  return rig.restOf(s.bones[0].name).multiply(s.boneInverses[0]).multiply(m.bindMatrix);
}

/** Sew a garment on: each corner follows the bones that move the nearest point of the skin. */
function tailor(g: BufferGeometry, skin: SkinnedMesh, rig: MeebitRig): SkinnedMesh {
  const rest = toRest(skin, rig), v = new Vector3(), from = skin.geometry.attributes, pos = g.attributes.position as BufferAttribute;
  const n = from.position.count, at = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) v.fromBufferAttribute(from.position as BufferAttribute, i).applyMatrix4(rest).toArray(at, i * 3);
  const bones = new Uint16Array(pos.count * 4), weights = new Float32Array(pos.count * 4), back = rest.clone().invert();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    let best = 0, d = Infinity;
    for (let k = 0; k < n; k++) {
      const e = (at[k * 3] - v.x) ** 2 + (at[k * 3 + 1] - v.y) ** 2 + (at[k * 3 + 2] - v.z) ** 2;
      if (e < d) (d = e), (best = k);
    }
    for (let q = 0; q < 4; q++) {
      bones[i * 4 + q] = from.skinIndex.getComponent(best, q);
      weights[i * 4 + q] = from.skinWeight.getComponent(best, q);
    }
    v.applyMatrix4(back);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute("skinIndex", new BufferAttribute(bones, 4));
  g.setAttribute("skinWeight", new BufferAttribute(weights, 4));
  const mesh = new SkinnedMesh(g, cloth());
  mesh.name = "clothes";
  mesh.position.copy(skin.position);
  mesh.quaternion.copy(skin.quaternion);
  mesh.scale.copy(skin.scale);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false; // like the Meebit's own layers
  skin.parent!.add(mesh);
  mesh.bind(skin.skeleton, skin.bindMatrix);
  return mesh;
}

/** Press the hair (or a hood) that would stick out of a hat inside it. Returns how to let it out again. */
function tuckUnder(m: SkinnedMesh, rig: MeebitRig): () => void {
  const rest = toRest(m, rig), back = rest.clone().invert(), v = new Vector3(), old = m.geometry.attributes.position as BufferAttribute;
  const [x0, , z0, x1, y1, z1] = FITS[rig.bodyType].head;
  const out = new Float32Array(old.count * 3);
  for (let i = 0; i < old.count; i++) {
    v.fromBufferAttribute(old, i).applyMatrix4(rest);
    if (v.y > BRIM - 0.03) v.set(Math.max(x0 - 0.01, Math.min(x1 + 0.01, v.x)), Math.min(y1 + 0.01, v.y), Math.max(z0 - 0.01, Math.min(z1 + 0.01, v.z)));
    v.applyMatrix4(back).toArray(out, i * 3);
  }
  m.geometry.setAttribute("position", new BufferAttribute(out, 3));
  return () => void m.geometry.setAttribute("position", old);
}

