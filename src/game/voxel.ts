import {
  BoxGeometry, CanvasTexture, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PlaneGeometry, SRGBColorSpace,
} from "three";

// Blocky building pieces that match the Meebits' voxel look. Geometry and materials are
// shared, so areas can be built and thrown away freely.

const unitBox = new BoxGeometry(1, 1, 1);
const mats = new Map<string, MeshStandardMaterial>();
/** Materials shared by many things (never freed with a place). */
const shared = new WeakSet<object>();

/** Mark a material as shared, so disposing a place leaves it alone. */
export function keepMaterial<T extends object>(m: T): T {
  shared.add(m);
  return m;
}

/** Is this one of the boxes made by `box()`? */
export function isBox(m: Mesh): boolean {
  return m.geometry === unitBox;
}

export function isShared(o: object): boolean {
  return o === unitBox || shared.has(o);
}

export function mat(color: number, emissive = 0, emissiveIntensity = 1): MeshStandardMaterial {
  const key = `${color}/${emissive}/${emissiveIntensity}`;
  let m = mats.get(key);
  if (!m) {
    m = new MeshStandardMaterial({ color, roughness: 0.85, emissive, emissiveIntensity });
    mats.set(key, m);
    shared.add(m);
  }
  return m;
}

export interface BoxOpts {
  emissive?: number;
  glow?: number;
  shadow?: boolean;
  material?: MeshStandardMaterial | MeshBasicMaterial;
}

/** A w x h x d box centred at (x, y, z), added to `parent`. */
export function box(
  parent: Object3D, w: number, h: number, d: number, color: number,
  x = 0, y = 0, z = 0, opts: BoxOpts = {},
): Mesh {
  const m = new Mesh(unitBox, opts.material ?? mat(color, opts.emissive ?? 0, opts.glow ?? 1));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  const shadow = opts.shadow ?? true;
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Slightly vary a colour, so walls of many boxes don't look flat. */
export function vary(color: number, amount: number, rand: () => number): number {
  const c = new Color(color);
  const k = 1 + (rand() - 0.5) * amount;
  return c.setRGB(Math.min(1, c.r * k), Math.min(1, c.g * k), Math.min(1, c.b * k)).getHex();
}

/** Deterministic random numbers, so the village is the same every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A flat sign with text, facing +Z. */
export function sign(text: string, width: number, bg = "#3b2a1c", fg = "#ffe9b3"): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const g = canvas.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg;
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  let size = 72;
  do g.font = `${size}px Bungee, system-ui, sans-serif`; while (g.measureText(text).width > 460 && (size -= 4) > 20);
  g.fillText(text, 256, 68);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  return new Mesh(new PlaneGeometry(width, width / 4), new MeshBasicMaterial({ map: tex, toneMapped: false }));
}
