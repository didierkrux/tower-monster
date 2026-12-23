// Draws the icons of icons.txt as real blocks, with the game's light, on one sheet. Run by scripts/make-icons.mjs.
import {
  BoxGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";
import source from "./icons.txt?raw";

export const COLORS: Record<string, number> = {
  k: 0x1d1a26, w: 0xf6f2e6, s: 0xc4c4c8, d: 0x77748a, n: 0x9a6636, N: 0x5a3a20, f: 0xe2ab80,
  g: 0xffc020, G: 0xc98210, y: 0xffe98a, o: 0xff8420, r: 0xe03a40, R: 0x8f2030, m: 0xff72b4,
  b: 0x2f6ad8, B: 0x86c8ff, c: 0x3fd8ea, v: 0x3fb558, V: 0x1f7a3c, l: 0xb4ffb0, p: 0x7d50f0, P: 0x4326a0,
};

export function parse(text: string): Map<string, string[]> {
  const icons = new Map<string, string[]>();
  let rows: string[] | null = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("#") || !line.trim()) rows = null;
    else if (!rows) icons.set(line.trim(), (rows = []));
    else rows.push(line.replace(/ /g, "."));
  }
  return icons;
}

const cube = new BoxGeometry(1, 1, 1), materials = new Map<string, MeshStandardMaterial>();

/** `flat`: seen from the front (the arrow, which turns), instead of a little from the side. */
function build(rows: string[], flat: boolean): { group: Group; size: number } {
  const cells = rows.flatMap((r, y) => [...r].map((c, x) => ({ c, x, y }))).filter(({ c }) => COLORS[c] !== undefined);
  const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const group = new Group(), inner = new Group();
  for (const { c, x, y } of cells) {
    let m = materials.get(c);
    if (!m) materials.set(c, (m = new MeshStandardMaterial({ color: COLORS[c], roughness: 0.75, emissive: COLORS[c], emissiveIntensity: 0.12 })));
    const b = new Mesh(cube, m);
    b.position.set(x - (x0 + x1) / 2, (y0 + y1) / 2 - y, 0);
    b.scale.z = c === "k" ? 2 : 2.6; // eyes and slots are sunk in
    inner.add(b);
  }
  inner.rotation.set(flat ? 0.12 : 0.3, flat ? 0 : -0.42, 0, "XYZ");
  group.add(inner);
  return { group, size: Math.max(x1 - x0 + 1 + (flat ? 0 : 0.8), y1 - y0 + 1 + (flat ? 0 : 0.8)) };
}

/** One icon on its own canvas, `px` wide, with a dark edge so that it reads on any background. */
export function draw(rows: string[], px: number, edge = px / 40, flat = false): HTMLCanvasElement {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(px * 2, px * 2, false);
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(), { group, size } = build(rows, flat), h = (size / 2) * 1.1;
  const sun = new DirectionalLight(0xfff4e4, 2.1);
  sun.position.set(-3, 5, 6);
  scene.add(new HemisphereLight(0xffffff, 0x5a4a6a, 1.15), sun, group);
  const cam = new OrthographicCamera(-h, h, h, -h, 0.1, 100);
  cam.position.z = 40;
  renderer.render(scene, cam);
  const shape = document.createElement("canvas"), out = document.createElement("canvas");
  shape.width = shape.height = out.width = out.height = px;
  const s = shape.getContext("2d")!, o = out.getContext("2d")!;
  s.imageSmoothingQuality = o.imageSmoothingQuality = "high";
  s.drawImage(renderer.domElement, 0, 0, px, px);
  s.globalCompositeOperation = "source-in";
  s.fillStyle = "#1d1a26";
  s.fillRect(0, 0, px, px);
  for (let i = 0; i < 24; i++) o.drawImage(shape, Math.cos((i / 24) * Math.PI * 2) * edge, Math.sin((i / 24) * Math.PI * 2) * edge);
  o.drawImage(renderer.domElement, 0, 0, px, px);
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

const icons = parse(source), CELL = 128, COLS = 8, names = [...icons.keys()];
const sheet = document.createElement("canvas");
sheet.width = COLS * CELL;
sheet.height = Math.ceil(names.length / COLS) * CELL;
const g = sheet.getContext("2d")!;
names.forEach((n, i) => g.drawImage(draw(icons.get(n)!, CELL, 3, n === "arrow"), (i % COLS) * CELL, Math.floor(i / COLS) * CELL));
document.body.append(sheet);
const single = (n: string, px: number, type = "image/png") => draw(icons.get(n)!, px, 3, n === "arrow").toDataURL(type, 0.92);
(window as unknown as { result: unknown }).result = {
  names, icons: Object.fromEntries(names.map((n) => [n, single(n, 128, "image/webp")])), coins: Object.fromEntries(["coin", "coin-moon", "coin-mars"].map((n) => [n, single(n, 128)])),
};
