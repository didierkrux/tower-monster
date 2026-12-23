import {
  AgXToneMapping, Box3, DirectionalLight, HemisphereLight, Mesh, Object3D, NoToneMapping, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from "three";
import { Meebit } from "../meebits";
import { CLOTHES, GEAR, ITEMS, MonsterKind, SPELLS, WEAPONS, paletteOf, themeOf, worldOf } from "./catalog";
import { iconUrl } from "./icons";
import { look } from "./look";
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
function shoot(object: Object3D, h: number, w = 200, tall = 240, far = 2.7, vivid = false): string {
  renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, tall, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = vivid ? NoToneMapping : AgXToneMapping; // things in full colour, like the icons beside them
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
  const key = `${id}@${look()}`; // each planet has its own look
  let url = items.get(key);
  if (url === undefined) {
    const spell = SPELLS.find((s) => s.id === id);
    url = spell ? iconUrl(spell.icon) : modelThumb(id);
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
  return shoot(object, h, 160, 160, 2.15, true);
}

const monsters = new Map<string, string>();
/** A monster's picture, in the colours it has on a level. */
export function monsterThumb(kind: MonsterKind, floor: number): string {
  const world = worldOf(floor), key = `${kind}${world > 5 ? `x${paletteOf(world)}` : world}`;
  let url = monsters.get(key);
  if (!url) {
    const m = new Monster(kind, floor, false, document.createElement("div"), themeOf(floor).accent, 0);
    const g = m.portrait();
    g.rotation.y = 0.45;
    url = shoot(g, Math.max(1.5, m.stats.height * 1.15), 200, 240, 2.7, true);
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

/** A Meebit's face, close up and square: everyone's avatar (kept by faces.ts). */
export function drawFace(token: number): Promise<string> {
  return new Promise((ok, no) => {
    waiting.unshift(async () => {
      try {
        const m = await Meebit.load(token);
        await m.play("idle1", { fade: 0 });
        m.update(0.5);
        // A square centred on the head itself, from the skeleton: from the base of the skull to the top of the
        // hair or hat, which make every Meebit's head a different size.
        renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setSize(128, 128, false);
        renderer.outputColorSpace = SRGBColorSpace;
        renderer.toneMapping = AgXToneMapping;
        const scene = new Scene(), h = m.height;
        scene.add(new HemisphereLight(0xffffff, 0x8a7a68, 1.7));
        const sun = new DirectionalLight(0xffe2c4, 2.4);
        sun.position.set(1.2, 3, 4);
        scene.add(sun, m.object);
        scene.updateMatrixWorld(true);
        const skull = m.object.getObjectByName("head")?.getWorldPosition(new Vector3()) ?? new Vector3(0, h * 0.72, 0);
        const chin = skull.y - h * 0.05, side = Math.max(h - chin, h * 0.22) * 1.42; // some air around the head
        const cam = new PerspectiveCamera(20, 1, 0.05, 30), far = side / (2 * Math.tan((10 * Math.PI) / 180));
        cam.position.set(skull.x, (chin + h) / 2, skull.z + far);
        cam.lookAt(skull.x, (chin + h) / 2, skull.z);
        renderer.render(scene, cam);
        const url = renderer.domElement.toDataURL("image/png");
        m.dispose();
        ok(url);
      } catch (e) {
        no(e);
      }
    });
    void work();
  });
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
