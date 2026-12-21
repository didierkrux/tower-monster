import {
  AgXToneMapping, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";
import { Meebit } from "../meebits";

// Small portraits of Meebits for the skins shop, drawn by a second, offscreen renderer.

let renderer: WebGLRenderer | null = null;
const cache = new Map<number, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

function draw(token: number): Promise<string> {
  // One at a time: they share the renderer.
  const job = queue.then(async () => {
    renderer ??= new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(200, 240, false);
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = AgXToneMapping;
    const m = await Meebit.load(token);
    await m.play("idle1", { fade: 0 });
    m.update(0.5);
    const scene = new Scene();
    scene.add(new HemisphereLight(0xffffff, 0x8a7a68, 1.6));
    const sun = new DirectionalLight(0xffe2c4, 2.6);
    sun.position.set(2, 3, 4);
    scene.add(sun, m.object);
    m.object.rotation.y = 0.35;
    const cam = new PerspectiveCamera(30, 200 / 240, 0.1, 20);
    const h = m.height;
    cam.position.set(0, h * 0.55, h * 2.7);
    cam.lookAt(0, h * 0.5, 0);
    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL("image/png");
    m.dispose();
    return url;
  });
  queue = job.catch(() => undefined);
  return job;
}

export function meebitThumb(token: number): Promise<string> {
  let p = cache.get(token);
  if (!p) {
    p = draw(token);
    p.catch(() => cache.delete(token));
    cache.set(token, p);
  }
  return p;
}
