// The Meteorite: the place after the Sun's 10 levels, once it has struck and taken the Sun's place (impact.ts).
// Black and grey rock everywhere, with streaks of orange, red and yellow lava, volcanoes, embers and falling stones.

import { BackSide, BoxGeometry, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { BaseShop, dressAsAstronaut, module, shopColliders, shopYaw } from "./moon";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { disposeAll } from "./space";
import { vivid } from "./sun";
import { portal } from "./tower";
import { buildTower, fadeTower, ShopKind, TOWER_RADIUS } from "./village";
import { box, seeded, sign, vary } from "./voxel";

export interface MeteorActions {
  enterTower(): void;
  openShop(kind: ShopKind): void;
  /** the portal: any planet already visited */
  choosePlanet(): void;
}

const RADIUS = 32;
const COAL = 0x1c1920, ROCK = 0x37323d, GREY = 0x5c5764, ASH = 0x8a8592, RED = 0xd82808, LAVA = 0xff5a10, HOT = 0xffc83a;
const PORTAL = { x: -9, z: 18.5 };

export const METEOR_SHOPS: BaseShop[] = [
  { kind: "armory", x: 18.5, z: -3, color: LAVA },
  { kind: "magic", x: 14, z: -16, color: 0x9b4bff },
  { kind: "heal", x: 0, z: -21.5, color: 0xff3a5a },
  { kind: "gear", x: -14, z: -16, color: 0x1ab884 },
  { kind: "skins", x: -18.5, z: -3, color: 0x2a8aff },
  { kind: "clothes", x: -20, z: 10, color: 0xff5ab8 },
];
const CHARRED_BASE = { wall: 0x6a6572, edge: COAL, dome: 0xff9a4a, door: 0x120e16, sign: ["#1c1016", "#ffc88a"] };

const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName }[] = [
  { token: 17128, x: -7.6, z: 8.8, yaw: 0.8, motion: "chat1" },
  { token: 7487, x: -6.2, z: 10, yaw: 3.7, motion: "chat2" },
  { token: 11219, x: 15.4, z: 8.6, yaw: -1.2, motion: "greet2" },
];

/** The sky: soot and smoke lit from below by the lava, a few stars, and stones on fire falling far away. */
function smokySky(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 d; uniform float t;
      float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main() {
        vec3 n = normalize(d);
        vec3 col = mix(vec3(0.34, 0.07, 0.02), vec3(0.028, 0.022, 0.035), smoothstep(-0.02, 0.5, n.y));
        float smoke = noise(n * 4.0 + vec3(t * 0.03, -t * 0.02, 0.0)) * 0.6 + noise(n * 9.0 + vec3(0.0, -t * 0.05, t * 0.02)) * 0.4;
        col = mix(col, vec3(0.1, 0.085, 0.1), smoothstep(0.42, 0.75, smoke) * 0.8);
        col += vec3(0.75, 0.2, 0.03) * exp(-max(n.y, 0.0) * 9.0) * (0.45 + 0.4 * smoke);
        vec3 g = floor(n * 150.0);
        col += step(0.9985, hash(g)) * smoothstep(0.15, 0.4, n.y) * (1.0 - smoothstep(0.4, 0.6, smoke)) * vec3(0.9, 0.85, 0.8);
        for (int i = 0; i < 5; i++) {                               // the falling stones
          float k = float(i), u = fract(t * (0.09 + k * 0.013) + k * 0.37), a = k * 1.3 + floor(t * (0.09 + k * 0.013) + k * 0.37) * 2.1;
          vec3 from = normalize(vec3(cos(a), 1.1, sin(a))), to = normalize(vec3(cos(a + 0.45), 0.02, sin(a + 0.45)));
          vec3 head = normalize(mix(from, to, u)), dir = normalize(to - from);
          vec3 q = n - head; float back = -dot(q, dir), side = length(q + dir * back);
          float tail = smoothstep(0.0, 0.004, back) * exp(-back * 16.0) * smoothstep(0.007, 0.0, side);
          col += (vec3(1.0, 0.45, 0.1) * tail + vec3(1.0, 0.85, 0.5) * smoothstep(0.009, 0.0, length(q))) * smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.85, 1.0, u));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  m.renderOrder = -10;
  return m;
}

/** Embers going up all over the place, some red, some yellow. */
class Embers {
  readonly mesh: InstancedMesh;
  private readonly all = Array.from({ length: 110 }, () => ({ x: (Math.random() - 0.5) * 62, z: (Math.random() - 0.5) * 62, y: Math.random() * 12, v: 0.6 + Math.random() * 1.5, s: 0.04 + Math.random() * 0.09 }));
  private readonly m = new Matrix4();
  constructor(parent: Group) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xffa040, emissive: 0xff5a10, emissiveIntensity: 2 }), this.all.length);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(dt: number): void {
    this.all.forEach((o, i) => {
      o.y += o.v * dt;
      if (o.y > 12) o.y = 0;
      const s = o.s * Math.min(1, (12 - o.y) / 3, o.y * 2 + 0.05);
      this.mesh.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(o.x + Math.sin(o.y * 1.3 + i) * 0.6, o.y, o.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildMeteor(actions: MeteorActions): Area {
  const group = new Group(), colliders: Collider[] = [], rand = seeded(53);
  const disc = (x: number, y: number, z: number, r: number, color: number, emissive = 0, glow = 1) => {
    const d = new Mesh(new CircleGeometry(r, r > 50 ? 64 : 20), new MeshStandardMaterial({ color, roughness: 1, emissive, emissiveIntensity: glow }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(x, y, z);
    d.receiveShadow = true;
    group.add(d);
  };
  disc(0, 0, 0, 130, 0x2e2a33);
  // Slabs of rock, black and grey, never quite level.
  for (let i = 0; i < 420; i++) {
    const a = rand() * 6.283, r = 7 + rand() * 52, s = 0.6 + rand() * 2.4;
    box(group, s, 0.03, s * (0.6 + rand() * 0.6), vary([COAL, 0x413c48, ROCK, 0x4c4753, 0x25212a][i % 5], 0.12, rand), Math.cos(a) * r, 0.008 + (i % 5) * 0.003, Math.sin(a) * r, { shadow: false }).rotation.y = rand() * 3;
  }
  // Streaks of lava: cracks running out from the Tower in zigzags, red at the edges, orange, then yellow in the middle.
  let crack = 0;
  const streak = (x: number, z: number, dir: number, steps: number, wide: number, branch: boolean) => {
    const y = 0.034 + (crack++ % 12) * 0.0012;
    let a = dir;
    for (let i = 0; i < steps; i++) {
      const l = 1.2 + rand() * 1.8, k = wide * (1 - (i / steps) * 0.6), mx = x + (Math.cos(a) * l) / 2, mz = z + (Math.sin(a) * l) / 2;
      const bar = (w: number, h: number, c: number, glow: number) => (box(group, l + w * 0.7, 0.02, w, c, mx, y + h, mz, { shadow: false, emissive: c, glow }).rotation.y = -a);
      bar(k * 1.7, 0, RED, 0.5);
      bar(k, 0.015, LAVA, 1);
      if (k > 0.13) bar(k * 0.4, 0.03, HOT, 1.2);
      x += Math.cos(a) * l;
      z += Math.sin(a) * l;
      if (branch && rand() < 0.28) streak(x, z, a + (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 0.5), 3 + Math.floor(rand() * 3), k * 0.6, false);
      a = dir + (rand() - 0.5) * 1.5;
    }
  };
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.283 + 0.25;
    streak(Math.cos(a) * 7.6, Math.sin(a) * 7.6, a, 13 + Math.floor(rand() * 6), 0.26 + rand() * 0.2, true);
  }
  // Pools of lava, with a crust round them.
  for (const [x, z, r] of [[-26, 20, 3.2], [26, 12, 3], [-6, -29, 2.6], [8, 27, 2.2]]) {
    disc(x, 0.09, z, r, RED, RED, 0.7);
    disc(x, 0.105, z, r * 0.86, LAVA, LAVA, 0.9);
    disc(x + r * 0.1, 0.12, z, r * 0.45, HOT, HOT, 0.9);
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283 + rand() * 0.2, s = 0.5 + rand() * 0.6;
      box(group, s, s * 0.8, s, vary(i % 2 ? COAL : ROCK, 0.15, rand), x + Math.cos(a) * (r + 0.15), s * 0.2, z + Math.sin(a) * (r + 0.15)).rotation.set(rand(), rand() * 3, rand());
    }
    colliders.push({ kind: "circle", x, z, r: r + 0.4 });
  }

  const tower = buildTower(group, "meteor");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Big jagged rocks with fire in their cracks.
  const boulder = (x: number, z: number, s: number, solid: boolean) => {
    for (let i = 0; i < 6; i++) {
      const h = s * (0.8 + rand() * 1.3), w = s * (0.55 + rand() * 0.5);
      box(group, w, h, w, vary([COAL, ROCK, GREY][i % 3], 0.14, rand), x + (rand() - 0.5) * s * 1.2, h * 0.38, z + (rand() - 0.5) * s * 1.2, { shadow: solid }).rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    for (let i = 0; i < 3; i++) box(group, 0.12 * s, s * (0.7 + rand() * 0.6), 0.12 * s, i ? LAVA : HOT, x + (rand() - 0.5) * s * 1.5, s * 0.4, z + (rand() - 0.5) * s * 1.5, { emissive: i ? LAVA : HOT, glow: 1, shadow: false }).rotation.set((rand() - 0.5) * 0.9, rand() * 3, (rand() - 0.5) * 0.9);
    if (solid) colliders.push({ kind: "circle", x, z, r: s * 0.95 });
  };
  for (const [x, z, s] of [[-26, -13, 2], [26.5, -14.5, 2.1], [24, 22, 1.8], [-22, 25, 1.7], [7.4, 7.4, 0.7], [-7.4, 6.6, 0.7], [7.4, -13.5, 0.9], [-7.4, -13.5, 0.9], [16.5, 18.5, 1]]) boulder(x, z, s, true);
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * 6.283, r = RADIUS + 2.4 + rand() * 2.4;
    boulder(Math.cos(a) * r, Math.sin(a) * r, 1.3 + rand() * 1.6, false);
  }
  // Volcanoes far off, lava running down their sides.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + rand() * 0.35, r = 62 + rand() * 24, x = Math.cos(a) * r, z = Math.sin(a) * r, s = 7 + rand() * 6, turn = rand() * 1.5, n = 6;
    for (let k = 0; k < n; k++) {
      const w = s * 2 * (1 - k * 0.13);
      box(group, w, s * 0.26, w, vary(k % 2 ? 0x2a2630 : ROCK, 0.12, rand), x, s * 0.26 * (k + 0.5), z, { shadow: false }).rotation.y = turn + k * 0.09;
    }
    const top = s * 0.26 * n;
    box(group, s * 0.5, 0.5, s * 0.5, HOT, x, top + 0.1, z, { emissive: LAVA, glow: 1.4, shadow: false }).rotation.y = turn;
    // towards the Tower, so it is seen
    for (let k = 0; k < n; k++) {
      const out = s * (1 - k * 0.13) + 0.12, side = Math.sin(k * 1.7) * s * 0.14, q = a + Math.PI;
      box(group, s * 0.12, s * 0.27, s * 0.16, k % 2 ? LAVA : RED, x + Math.cos(q) * out - Math.sin(q) * side, s * 0.26 * (k + 0.5), z + Math.sin(q) * out + Math.cos(q) * side, { emissive: k % 2 ? LAVA : RED, glow: 1, shadow: false }).rotation.y = -q;
    }
  }

  // The monster's flag, planted here too.
  box(group, 0.1, 3.2, 0.1, ASH, 3, 1.6, 23.6);
  box(group, 1.7, 1.1, 0.07, LAVA, 3.9, 2.6, 23.6);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, 3.9 + dx, 2.6 + dy, 23.6, { shadow: false });
  }
  colliders.push({ kind: "circle", x: 3, z: 23.6, r: 0.25 });

  for (const s of METEOR_SHOPS) {
    module(group, s, CHARRED_BASE);
    colliders.push(...shopColliders(s));
  }
  mergeStatic(group);
  vivid(group, 0.45);

  // Stones held in the air, turning slowly.
  const stones = [[-12, 9, -24, 1.5], [23, 11, -20, 2], [-26, 12, 16, 1.9], [27, 9, 6, 1.4], [14, 13, 28, 1.8], [-15, 14, 29, 1.4], [-29, 9, -8, 1.6]].map(([x, y, z, s], i) => {
    const g = new Group();
    for (let k = 0; k < 4; k++) box(g, s * (0.8 + rand() * 0.5), s * (0.7 + rand() * 0.5), s * (0.8 + rand() * 0.5), vary([COAL, ROCK, GREY][k % 3], 0.15, rand), (rand() - 0.5) * s * 0.7, (rand() - 0.5) * s * 0.7, (rand() - 0.5) * s * 0.7, { shadow: false }).rotation.set(rand(), rand(), rand());
    box(g, s * 1.25, s * 0.2, s * 0.2, LAVA, 0, 0, 0, { emissive: LAVA, glow: 1.2, shadow: false }).rotation.set(0.4, 0.3, 0.6);
    g.position.set(x, y, z);
    mergeStatic(g);
    vivid(g, 0.45);
    group.add(g);
    return { g, y, i };
  });
  const embers = new Embers(group);

  const home = portal(0x2a8aff, 1.5);
  home.position.set(PORTAL.x, 0, PORTAL.z);
  home.rotation.y = Math.atan2(-PORTAL.x, 7 - PORTAL.z);
  const homeSign = sign(t("sign.planets"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);
  const sky = smokySky();
  group.add(sky);

  const suit = (rig: MeebitRig) => dressAsAstronaut(rig, "meteor");
  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, suit);
  });

  const at = (x: number, z: number, r: number, label: () => string, action: () => void, auto = true): Interactable => ({ x, z, r, get label() { return label(); }, action, auto });
  let time = 0;
  return {
    kind: "meteor",
    get name() {
      return t("meteor.name");
    },
    group, colliders,
    bound: RADIUS,
    gravity: 0.85,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      ...METEOR_SHOPS.map((s) => Object.assign(at(s.x + Math.sin(shopYaw(s)) * 3.3, s.z + Math.cos(shopYaw(s)) * 3.3, 1, () => t(`prompt.${s.kind}` as Key), () => actions.openShop(s.kind)), { goal: s.kind })),
      at(PORTAL.x, PORTAL.z, 1.2, () => t("prompt.planets"), actions.choosePlanet),
    ],
    spawn: new Vector3(3, 0, 14),
    spawnYaw: Math.PI,
    sky: 0x2a1210,
    fog: [50, 165],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      home.children[0].rotation.z = time;
      sky.position.set(camera.x, 0, camera.z);
      sky.material.uniforms.t.value = time;
      for (const { g, y, i } of stones) {
        g.position.y = y + Math.sin(time * 0.6 + i * 1.8) * 0.5;
        g.rotation.set(time * 0.11 + i, time * 0.17 + i, 0);
      }
      for (const n of npcs) n.update(dt, player);
      embers.update(dt);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      embers.mesh.dispose();
      sky.removeFromParent();
      disposeAll(sky);
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
