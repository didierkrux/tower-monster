// Draws the logo: plain, solid letters built from squares, thick as blocks, between a tower and a monster.
// Run by scripts/make-title.mjs.
import { parse } from "./blocks";
import { draw } from "./draw";
import source from "./icons.txt?raw";

const INK = "#2a2430", W = 1600, H = 640, DEPTH = 20, EDGE = 13;
const icons = parse(source), icon = (name: string, px: number) => draw(icons.get(name)!, px, px / 45);

/** The letters of the name, built from squares like everything in the game. */
const LETTERS: Record<string, string> = {
  T: "###### ###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##..",
  O: "###### ###### ##..## ##..## ##..## ##..## ##..## ##..## ###### ######",
  W: "##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ########## ##########",
  E: "###### ###### ##.... ##.... #####. #####. ##.... ##.... ###### ######",
  R: "###### ###### ##..## ##..## #####. #####. ##..## ##..## ##..## ##..##",
  M: "########## ########## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..## ##..##..##",
  N: "###...## ###...## ####..## ####..## ##.##.## ##.##.## ##..#### ##..#### ##...### ##...###",
  S: "###### ###### ##.... ##.... ###### ###### ....## ....## ###### ######",
};
const CELL_W = 26, CELL_H = 23;

/** Writes `text` centred, its top at `y`; returns its width. */
function word(g: CanvasRenderingContext2D, text: string, y: number, top: string, bottom: string, side: string): number {
  const glyphs = [...text].map((c) => LETTERS[c].split(" "));
  const w = (glyphs.reduce((n, r) => n + r[0].length + 1, 0) - 1) * CELL_W;
  let x = Math.round((W - w) / 2);
  const cells: [number, number][] = [];
  for (const rows of glyphs) {
    rows.forEach((row, j) => [...row].forEach((c, i) => c === "#" && cells.push([x + i * CELL_W, y + j * CELL_H])));
    x += (rows[0].length + 1) * CELL_W;
  }
  const paint = (color: string | CanvasGradient, dy: number, grow = 0) => {
    g.fillStyle = color;
    for (const [cx, cy] of cells) g.fillRect(cx - grow, cy + dy - grow, CELL_W + grow * 2, CELL_H + grow * 2);
  };
  // from the back: the dark edge, the thickness, the face
  for (let d = 0; d <= DEPTH; d += 2) paint(INK, d, EDGE);
  for (let d = DEPTH; d > 0; d--) paint(side, d);
  const face = g.createLinearGradient(0, y, 0, y + CELL_H * 10);
  face.addColorStop(0.5, top);
  face.addColorStop(0.5, bottom);
  paint(face, 0);
  return w;
}

/** Without the empty margins. */
function trim(c: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = c, d = c.getContext("2d")!.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(c, -x0, -y0);
  return out;
}

function run(): void {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const w = word(g, "TOWER", 40, "#ffffff", "#f3e9dc", "#a39484");
  g.drawImage(icon("tower", 230), (W - w) / 2 - 268, 42);
  g.drawImage(icon("monster", 230), (W + w) / 2 + 38, 42);
  word(g, "MONSTER", 328, "#f8d27a", "#ecb04e", "#a9683a");
  const done = trim(c);
  document.body.append(done);
  Object.assign(window, { monster: icon("monster", 720), logo: done.toDataURL("image/webp", 0.94) });
}
run();
