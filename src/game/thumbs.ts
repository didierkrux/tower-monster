import {
  AgXToneMapping, Box3, DirectionalLight, HemisphereLight, Mesh, Object3D, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { Meebit } from "../meebits";
import { CLOTHES, GEAR, ITEMS, MonsterKind, SPELLS, WEAPONS, paletteOf, worldDef, worldOf } from "./catalog";
import { isLunar } from "./lunar";
import { Monster } from "./monsters";
import { showpiece } from "./shopRoom";

// Small portraits of Meebits (skins shop) and monsters (monster guide), drawn by a second, offscreen renderer.

let renderer: WebGLRenderer | null = null;
const cache = new Map<number, Promise<string>>();
const waiting: (() => Promise<unknown>)[] = [];
let busy = false;

/** One picture at a time (they share the renderer). */
async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  for (let job = waiting.shift(); job; job = waiting.shift()) await job().catch(() => undefined);
  busy = false;
}

/** A picture of an object standing on the ground, `h` metres tall. */
function shoot(object: Object3D, h: number, w = 200, tall = 240, far = 2.7): string {
  renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, tall, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = AgXToneMapping;
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x8a7a68, 1.6));
  const sun = new DirectionalLight(0xffe2c4, 2.6);
  sun.position.set(2, 3, 4);
  scene.add(sun, object);
  const cam = new PerspectiveCamera(30, w / tall, 0.1, 40);
  cam.position.set(0, h * 0.55, h * far);
  cam.lookAt(0, h * 0.5, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL("image/png");
}

const items = new Map<string, string>();

/** A picture of anything sold in the shops, by its id. Drawn once, the first time it's asked for. */
export function itemThumb(id: string): string {
  const key = isLunar() ? `${id}@moon` : id; // the moon's own look
  let url = items.get(key);
  if (url === undefined) {
    const spell = SPELLS.find((s) => s.id === id);
    url = spell ? emojiThumb(spell.emoji, `#${spell.color.toString(16).padStart(6, "0")}`) : modelThumb(id);
    items.set(key, url);
  }
  return url;
}

/** The same object as on the shop's stands, seen from a little above and to the side, filling the picture. */
function modelThumb(id: string): string {
  const [kind, i] = ([["armory", WEAPONS], ["gear", GEAR], ["clothes", CLOTHES], ["heal", ITEMS]] as const)
    .map(([k, list]) => [k, (list as { id: string }[]).findIndex((x) => x.id === id)] as const).find(([, n]) => n >= 0) ?? [];
  if (!kind || i === undefined) return "";
  const object = showpiece(kind, i);
  // Long weapons lean across the square; the rest turns a little.
  if (kind === "armory") object.rotation.set(0, WEAPONS[i].style === "bow" ? 1.1 : 0.5, -0.75, "ZYX");
  else object.rotation.set(0.3, -0.5, 0);
  const url = shootFitted(object);
  object.traverse((o) => {
    if (kind === "clothes" && o instanceof Mesh) o.geometry.dispose(); // made to measure; boxes are shared
  });
  return url;
}

/** A picture with the object filling it, whatever its size. */
function shootFitted(object: Object3D): string {
  const b = new Box3().setFromObject(object, true), size = b.getSize(new Vector3()), mid = b.getCenter(new Vector3());
  object.position.sub(mid);
  const h = Math.max(size.y, size.x) + size.z * 0.3;
  object.position.y += h * 0.5;
  return shoot(object, h, 160, 160, 2.15);
}

/** A big emoji on a glow of `color`: spells and dances, which have no shape of their own. */
export function emojiThumb(emoji: string, color: string): string {
  const key = emoji + color;
  let url = items.get(key);
  if (!url) {
    const c = document.createElement("canvas");
    c.width = c.height = 160;
    const g = c.getContext("2d")!, glow = g.createRadialGradient(80, 80, 10, 80, 80, 78);
    glow.addColorStop(0, "#ffffff");
    glow.addColorStop(0.35, color);
    glow.addColorStop(1, `${color}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, 160, 160);
    g.font = "84px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(emoji, 80, 86);
    items.set(key, (url = c.toDataURL("image/png")));
  }
  return url;
}

const monsters = new Map<string, string>();
/** A monster's picture, in the colours of a floor's world. */
export function monsterThumb(kind: MonsterKind, floor: number): string {
  const world = worldOf(floor), key = `${kind}${world > 5 ? `x${paletteOf(world)}` : world}`;
  let url = monsters.get(key);
  if (!url) {
    const m = new Monster(kind, floor, false, document.createElement("div"), worldDef(world).accent);
    const g = m.portrait();
    g.rotation.y = 0.45;
    url = shoot(g, Math.max(1.5, m.stats.height * 1.15));
    m.dispose();
    monsters.set(key, url);
  }
  return url;
}

async function draw(token: number): Promise<string> {
  const m = await Meebit.load(token);
  await m.play("idle1", { fade: 0 });
  m.update(0.5);
  m.object.rotation.y = 0.35;
  const url = shoot(m.object, m.height);
  m.dispose();
  return url;
}

/** A Meebit's picture; `now` puts it before the ones already waiting. */
export function meebitThumb(token: number, now = false): Promise<string> {
  let p = cache.get(token);
  if (!p) {
    p = new Promise((ok, no) => {
      const job = () => draw(token).then(ok, no);
      if (now) waiting.unshift(job);
      else waiting.push(job);
    });
    p.catch(() => cache.delete(token));
    cache.set(token, p);
    void work();
  }
  return p;
}
