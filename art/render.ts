// Draws the icons of icons.txt as blocks, on one sheet and one by one. Run by scripts/make-icons.mjs.
import { parse } from "./blocks";
import { draw } from "./draw";
import source from "./icons.txt?raw";

const icons = parse(source), CELL = 128, COLS = 8, names = [...icons.keys()];
const sheet = document.createElement("canvas");
sheet.width = COLS * CELL;
sheet.height = Math.ceil(names.length / COLS) * CELL;
const g = sheet.getContext("2d")!;
names.forEach((n, i) => g.drawImage(draw(icons.get(n)!, CELL, 3, n === "arrow"), (i % COLS) * CELL, Math.floor(i / COLS) * CELL));
document.body.append(sheet);
const single = (n: string, px: number, type = "image/png") => draw(icons.get(n)!, px, 3, n === "arrow").toDataURL(type, 0.92);
(window as unknown as { result: unknown }).result = {
  names, icons: Object.fromEntries(names.map((n) => [n, single(n, 128, "image/webp")])), coins: Object.fromEntries(["coin", "coin-moon", "coin-mars", "coin-saturn", "coin-sun", "coin-meteor"].map((n) => [n, single(n, 128)])),
};
