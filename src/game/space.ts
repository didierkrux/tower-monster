// The trip through space, between the village and the moon: a vortex of pink, orange and black, then the
// stars and the moon (or the Earth, on the way back) growing until the player falls onto it. It is drawn on
// its own, instead of the game's scene, with the player's Meebit flying in the middle.

import {
  AdditiveBlending, AmbientLight, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide,
  Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, Object3D, PerspectiveCamera, Points, PointsMaterial, RingGeometry,
  Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace,
} from "three";
import type { Planet } from "./catalog";
import { seeded } from "./voxel";

const NOISE = /* glsl */ `
  float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.0) + 0.15 * noise(p * 4.3 + 3.0); }
  /** black, then violet, pink, orange and a hot yellow heart */
  vec3 flame(float v) {
    vec3 c = mix(vec3(0.015, 0.0, 0.03), vec3(0.32, 0.03, 0.42), smoothstep(0.25, 0.42, v));
    c = mix(c, vec3(1.0, 0.16, 0.6), smoothstep(0.4, 0.56, v));
    c = mix(c, vec3(1.0, 0.48, 0.12), smoothstep(0.54, 0.7, v));
    return mix(c, vec3(1.0, 0.88, 0.55), smoothstep(0.7, 0.86, v));
  }`;

/** A sky of stars, with pink and orange clouds of gas. `glow` 0..1. */
export function spaceSky(radius: number, glow = 1): Group {
  const g = new Group();
  const gas = new Mesh(new SphereGeometry(radius, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { glow: { value: glow } },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 d; uniform float glow; ${NOISE}
      void main() {
        vec3 n = normalize(d);
        float band = exp(-pow((n.y - 0.35 - 0.3 * n.x) * 2.6, 2.0));
        float v = fbm(n * 3.2) * 0.75 + band * 0.32 - 0.1;
        gl_FragColor = vec4(mix(vec3(0.012, 0.01, 0.035), flame(v) * 0.75, glow * smoothstep(0.3, 0.75, v)), 1.0);
      }`,
  }));
  gas.renderOrder = -10;
  g.add(gas);
  const rand = seeded(77), n = 1100, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new Color();
  for (let i = 0; i < n; i++) {
    const y = rand() * 2 - 1, a = rand() * Math.PI * 2, r = Math.sqrt(1 - y * y) * radius * 0.97;
    pos.set([Math.cos(a) * r, y * radius * 0.97, Math.sin(a) * r], i * 3);
    c.set([0xffffff, 0xffffff, 0xffc8ea, 0xffd9a8, 0xbcd4ff][Math.floor(rand() * 5)]).multiplyScalar(0.4 + rand() * 0.6);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("color", new BufferAttribute(col, 3));
  const stars = new Points(geo, new PointsMaterial({ size: 2.6, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false, toneMapped: false }));
  stars.renderOrder = -9;
  g.add(stars);
  return g;
}

/** A planet in big pixels, to go with the blocky world. */
export function planet(kind: Planet, radius: number, lit: boolean): Mesh {
  const W = 96, H = 48, cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!, rand = seeded(kind === "moon" ? 12 : kind === "mars" ? 8 : kind === "saturn" ? 6 : kind === "sun" ? 9 : kind === "meteor" ? 14 : 5);
  const dot = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    for (const k of [-W, 0, W]) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (i * i + j * j <= r * r) c.fillRect(Math.round(x + k + i), Math.round(y + j), 1, 1);
  };
  c.fillStyle = kind === "moon" ? "#c9c7d2" : kind === "mars" ? "#c4532c" : kind === "saturn" ? "#e8c078" : kind === "sun" ? "#ffc21a" : kind === "meteor" ? "#37323d" : "#2f78d8";
  c.fillRect(0, 0, W, H);
  if (kind === "moon") {
    for (let i = 0; i < 700; i++) dot(rand() * W, rand() * H, 0, rand() > 0.5 ? "#bbb9c6" : "#d8d6df");
    for (let i = 0; i < 9; i++) dot(rand() * W, 10 + rand() * 28, 4 + rand() * 4, "#aeacbc");
    for (let i = 0; i < 42; i++) {
      const x = rand() * W, y = 5 + rand() * 38, r = 1 + Math.floor(rand() * 3);
      dot(x, y, r + 1, "#e4e2ea");
      dot(x, y, r, "#8f8da2");
    }
  } else if (kind === "mars") {
    for (let i = 0; i < 700; i++) dot(rand() * W, rand() * H, 0, rand() > 0.5 ? "#b54a26" : "#d2683c");
    for (let i = 0; i < 8; i++) {
      let x = rand() * W, y = 12 + rand() * 24;
      for (let k = 0; k < 10; k++) dot((x += rand() * 7 - 2), (y += rand() * 3 - 1.5), 1 + rand() * 2, k % 3 ? "#8f3a22" : "#e08a58");
    }
    for (let i = 0; i < 16; i++) dot(rand() * W, 8 + rand() * 32, 1, "#7a3020");
    // The great canyon, and ice at the poles.
    for (let i = 0; i < 30; i++) dot(30 + i, 24 + Math.sin(i * 0.5) * 1.5, i % 4 ? 0 : 1, "#5f2418");
    for (let x = 0; x < W; x++) {
      c.fillStyle = "#fff4ea";
      c.fillRect(x, 0, 1, 3 + Math.round(Math.sin(x * 0.4) + rand()));
      c.fillRect(x, H - 2, 1, 2);
    }
  } else if (kind === "saturn") {
    // Bands of cloud, and the six-sided storm at the top.
    const bands = ["#f4d898", "#e8c078", "#d8a860", "#f8e4b0", "#c8945a", "#eccb88", "#dcb070"];
    for (let y = 0; y < H; ) {
      const h = 2 + Math.floor(rand() * 5);
      c.fillStyle = bands[Math.floor(rand() * bands.length)];
      c.fillRect(0, y, W, h);
      y += h;
    }
    for (let i = 0; i < 90; i++) {
      c.fillStyle = bands[Math.floor(rand() * bands.length)];
      c.fillRect(rand() * W, Math.floor(rand() * H), 6 + rand() * 14, 1);
    }
    c.fillStyle = "#7a5aa8";
    c.fillRect(0, 0, W, 3);
  } else if (kind === "sun") {
    // It boils, with a few dark spots.
    for (let i = 0; i < 900; i++) dot(rand() * W, rand() * H, rand() > 0.8 ? 1 : 0, ["#ffe45a", "#ff9a10", "#fff2a0", "#ffae1a"][Math.floor(rand() * 4)]);
    for (let i = 0; i < 6; i++) {
      const x = rand() * W, y = 12 + rand() * 24;
      dot(x, y, 2, "#ff7a10");
      dot(x, y, 1, "#a83a08");
    }
  } else if (kind === "meteor") {
    // Black and grey rock with craters, and cracks full of lava.
    for (let i = 0; i < 900; i++) dot(rand() * W, rand() * H, rand() > 0.75 ? 1 : 0, ["#26222b", "#4a4552", "#2e2a34", "#5c5764"][Math.floor(rand() * 4)]);
    for (let i = 0; i < 16; i++) {
      const x = rand() * W, y = 6 + rand() * 36, r = 1 + Math.floor(rand() * 3);
      dot(x, y, r + 1, "#6e6976");
      dot(x, y, r, "#1c1920");
    }
    for (let i = 0; i < 15; i++) {
      let x = rand() * W, y = 5 + rand() * 38, way = rand() * 6.283;
      const path: [number, number][] = [];
      for (let k = 0; k < 14; k++) path.push([(x += Math.cos(way) * 1.1), (y += Math.sin(way) * 0.9)]), (way += (rand() - 0.5) * 1.5);
      for (const [a, b] of path) dot(a, b, 1, "#d82808");
      path.forEach(([a, b], k) => dot(a, b, 0, k % 4 ? "#ff7a14" : "#ffd050"));
    }
  } else {
    for (let i = 0; i < 9; i++) {
      let x = rand() * W, y = 9 + rand() * 30;
      for (let k = 0; k < 12; k++) dot((x += rand() * 6 - 3), (y += rand() * 4 - 2), 1 + rand() * 2.5, k % 4 ? "#4fae4a" : "#c9b46a");
    }
    c.fillStyle = "#f4f8ff";
    c.fillRect(0, 0, W, 4);
    c.fillRect(0, H - 4, W, 4);
    for (let i = 0; i < 26; i++) c.fillRect(rand() * W, 5 + rand() * 38, 4 + rand() * 8, 1);
  }
  const map = new CanvasTexture(cv);
  map.magFilter = map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.colorSpace = SRGBColorSpace;
  const globe = new Mesh(new SphereGeometry(radius, 40, 28), lit && kind !== "sun" && kind !== "meteor" ? new MeshStandardMaterial({ map, roughness: 1, fog: false }) : new MeshBasicMaterial({ map, fog: false }));
  if (kind === "saturn") {
    const ring = planetRing(radius * 1.3, radius * 2.25);
    ring.rotation.x = Math.PI / 2 - 0.12;
    globe.add(ring);
    globe.rotation.order = "ZXY"; // turns on its own axis, however it leans
    globe.rotation.z = 0.35;
    globe.rotation.x = 0.22;
  }
  if (kind === "sun") for (let i = 1; i <= 4; i++) { // the light around it
    const halo = new Mesh(new SphereGeometry(radius * (1 + i * 0.09), 32, 20), new MeshBasicMaterial({ color: i < 3 ? 0xffb020 : 0xff7a10, transparent: true, opacity: 0.2 - i * 0.03, blending: AdditiveBlending, depthWrite: false, fog: false }));
    globe.add(halo);
  }
  return globe;
}

/** Saturn's ring: bands of ice, flat in the x-y plane. */
export function planetRing(inner: number, outer: number, segments = 128): Mesh<RingGeometry, MeshBasicMaterial> {
  const N = 64, cv = document.createElement("canvas"), rand = seeded(4);
  cv.width = N;
  cv.height = 1;
  const c = cv.getContext("2d")!, colors = ["#ffe9b8", "#e8b8d8", "#c8a0e8", "#fff4d8", "#e8c078", "#a88ad8"];
  for (let x = 0; x < N; x++) {
    const gap = x < 2 || (x > 37 && x < 42) || x > 61;
    c.globalAlpha = gap ? 0.05 : 0.5 + rand() * 0.45;
    c.fillStyle = colors[Math.floor(rand() * colors.length)];
    c.fillRect(x, 0, 1, 1);
  }
  const map = new CanvasTexture(cv);
  map.magFilter = map.minFilter = NearestFilter;
  map.generateMipmaps = false;
  map.colorSpace = SRGBColorSpace;
  const geo = new RingGeometry(inner, outer, segments, 1), at = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, (Math.hypot(at.getX(i), at.getY(i)) - inner) / (outer - inner), 0.5);
  return new Mesh(geo, new MeshBasicMaterial({ map, transparent: true, side: DoubleSide, fog: false, depthWrite: false }));
}

/** Free everything drawn here (nothing in space is shared with the rest of the game). */
export function disposeAll(o: Object3D): void {
  o.traverse((x) => {
    const m = x as Mesh;
    m.geometry?.dispose();
    for (const mat of m.material ? [m.material].flat() : []) {
      (mat as MeshBasicMaterial).map?.dispose();
      mat.dispose();
    }
  });
}

const TUNNEL_S = 5.4, SPACE_S = 4.6;
const LENGTH = 150;

export class SpaceTrip {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(62, 1, 0.1, 1200);
  /** resolves when the ship, so to speak, has arrived */
  readonly done: Promise<void>;
  private finish!: () => void;
  private t = 0;
  private way = 0;
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly tunnel: Mesh<CylinderGeometry, ShaderMaterial>;
  private readonly sparks: Points<BufferGeometry, PointsMaterial>;
  private readonly sky: Group;
  private readonly goal: Mesh;
  private readonly cubes = new Group();

  /** `flyer` (the player's Meebit) is lent for the trip; the game puts it back in its own scene after. */
  constructor(to: Planet, private readonly flyer: Object3D, private readonly height: number) {
    this.done = new Promise((r) => (this.finish = r));
    this.scene.background = new Color(0x05020a);
    const sun = new DirectionalLight(0xfff0e0, 3);
    sun.position.set(-3, 3, 4);
    this.scene.add(new AmbientLight(0xffb0e0, 1.3), sun);
    this.tunnel = new Mesh(new CylinderGeometry(7, 7, LENGTH, 48, 1, true), new ShaderMaterial({
      side: BackSide, transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, open: { value: 0 } },
      vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `varying vec2 v; uniform float t, open; ${NOISE}
        void main() {
          float z = v.y * ${LENGTH.toFixed(1)}, far = v.y;             // 0 behind the camera, 1 at the far end
          float a = v.x * 6.28318 + z * 0.07 - t * 0.02;               // twisted
          vec3 p = vec3(cos(a) * 1.6, sin(a) * 1.6, z * 0.085 + t * 0.11);
          float arms = 0.5 + 0.5 * sin(a * 3.0 + z * 0.16 + t * 0.2);
          float n = fbm(p * 1.7) * 0.78 + arms * 0.26;
          vec3 c = flame(n);
          c = mix(c, vec3(1.0, 0.75, 0.62), smoothstep(0.55, 1.0, far) * 0.85 * (1.0 - open));
          float hole = smoothstep(1.0 - open * 1.25, 1.12 - open * 1.25, far); // it opens onto space from the far end
          gl_FragColor = vec4(c, 1.0 - hole);
        }`,
    }));
    this.tunnel.rotation.x = -Math.PI / 2;
    this.tunnel.position.z = -LENGTH / 2 + 12;
    this.scene.add(this.tunnel);

    const n = 420, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, r = 1.8 + Math.random() * 4.6;
      pos.set([Math.cos(a) * r, Math.sin(a) * r, 8 - Math.random() * 110], i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    this.sparks = new Points(geo, new PointsMaterial({ color: 0xffe0c0, size: 0.09, transparent: true, blending: AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false;
    this.scene.add(this.sparks);
    // Bits of the village swept along.
    const rand = seeded(3), cube = new CylinderGeometry(0.34, 0.34, 0.48, 4);
    for (let i = 0; i < 16; i++) {
      const m = new Mesh(cube, new MeshStandardMaterial({ color: [0xff4f9a, 0xff9a2a, 0x2a1236, 0x9b6bff][i % 4], emissive: [0xff4f9a, 0xff7a1a, 0x100418, 0x5a2ad8][i % 4], emissiveIntensity: 0.5 }));
      const a = rand() * 6.283, r = 2.6 + rand() * 2.6;
      m.position.set(Math.cos(a) * r, Math.sin(a) * r, -rand() * 90);
      m.scale.setScalar(0.6 + rand());
      this.cubes.add(m);
    }
    this.scene.add(this.cubes);

    this.sky = spaceSky(700, 0.9);
    this.goal = planet(to, 60, true);
    this.goal.position.set(0, 6, -620);
    this.sky.visible = this.goal.visible = false;
    this.scene.add(this.sky, this.goal);
    this.scene.add(flyer);
  }

  /** Go straight to the end. */
  skip(): void {
    this.finish();
  }

  update(dt: number): void {
    const t = (this.t += dt), slow = this.calm ? 0.45 : 1;
    const cruise = MathUtils.smoothstep(t, 0, 2.2), open = MathUtils.smoothstep(t, TUNNEL_S - 1.3, TUNNEL_S + 0.5);
    const inSpace = MathUtils.clamp((t - TUNNEL_S + 0.6) / SPACE_S, 0, 1);
    const speed = (14 + 46 * cruise) * slow * (1 - 0.75 * open);
    this.way += speed * dt;
    this.tunnel.material.uniforms.t.value = this.way;
    this.tunnel.material.uniforms.open.value = open;
    this.tunnel.visible = open < 1;
    this.sky.visible = this.goal.visible = open > 0;
    // Faster and faster towards it.
    const near = Math.pow(inSpace, 2.2);
    this.goal.position.z = MathUtils.lerp(-620, -92, near);
    this.goal.position.y = MathUtils.lerp(10, -14, near);
    this.goal.rotation.y = t * 0.1;

    const a = this.sparks.geometry.attributes.position as BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      let z = a.getZ(i) + speed * 1.3 * dt;
      if (z > 8) z -= 112;
      a.setZ(i, z);
    }
    a.needsUpdate = true;
    this.sparks.material.opacity = 0.9 - 0.5 * open;
    this.cubes.visible = open < 0.6;
    this.cubes.children.forEach((c, i) => {
      c.position.z += speed * 0.7 * dt;
      if (c.position.z > 6) c.position.z -= 96;
      c.rotation.x += dt * (0.6 + (i % 5) * 0.25);
      c.rotation.y += dt * 0.7;
    });

    // The Meebit flies head first, on its belly, drifting and rolling gently.
    const f = this.flyer, sway = slow;
    f.rotation.order = "ZXY";
    f.rotation.set(-1.25 + Math.sin(t * 1.1) * 0.1, Math.PI, Math.sin(t * 0.8) * 0.45 * sway);
    f.position.set(Math.sin(t * 0.9) * 0.5 * sway, -0.75 + Math.sin(t * 1.3) * 0.2 * sway, -3.4 + this.height * 0.5 - near * 2.5);

    const cam = this.camera;
    cam.position.set(Math.sin(t * 0.5) * 0.35 * sway, 0.35, 3.2);
    cam.fov = 62 + 16 * cruise * (1 - open) * slow;
    cam.up.set(Math.sin(Math.sin(t * 0.35) * 0.3 * sway), 1, 0);
    cam.lookAt(0, 0.2, -12);
    if (inSpace >= 1) this.finish();
  }

  resize(aspect: number): void {
    if (this.camera.aspect !== aspect) this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.flyer.removeFromParent();
    this.flyer.rotation.set(0, 0, 0, "XYZ");
    disposeAll(this.scene);
  }
}
