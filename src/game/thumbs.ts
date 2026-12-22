import {
  AgXToneMapping, DirectionalLight, HemisphereLight, Object3D, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";
import { Meebit } from "../meebits";
import { MonsterKind, paletteOf, worldDef, worldOf } from "./catalog";
import { Monster } from "./monsters";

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
function shoot(object: Object3D, h: number): string {
  renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(200, 240, false);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = AgXToneMapping;
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, 0x8a7a68, 1.6));
  const sun = new DirectionalLight(0xffe2c4, 2.6);
  sun.position.set(2, 3, 4);
  scene.add(sun, object);
  const cam = new PerspectiveCamera(30, 200 / 240, 0.1, 40);
  cam.position.set(0, h * 0.55, h * 2.7);
  cam.lookAt(0, h * 0.5, 0);
  renderer.render(scene, cam);
  return renderer.domElement.toDataURL("image/png");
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
