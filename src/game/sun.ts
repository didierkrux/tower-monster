// The Sun: the place after Saturn's 10 levels. Everything is yellow: a ground of boiling light, great rays across
// the sky, arches of fire, whirlwinds in the distance. Only the boots given on arriving can walk on it.

import { AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector3 } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { Key, t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { BaseShop, dressAsAstronaut, module, shopColliders, shopYaw } from "./moon";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { Platform, putOnSunBoots, Whirl } from "./platform";
import { disposeAll } from "./space";
import { portal } from "./tower";
import { buildTower, fadeTower, ShopKind, TOWER_RADIUS } from "./village";
import { box, isShared, seeded, sign, vary } from "./voxel";

export interface SunActions {
  enterTower(): void;
  openShop(kind: ShopKind): void;
  /** the portal: any planet already visited */
  choosePlanet(): void;
  /** the meteorite (null: not yet) */
  toMeteor: (() => void) | null;
}

const RADIUS = 32;
const LIGHT = 0xfff2a0, YELLOW = 0xffd21e, ORANGE = 0xff8a1a, RED = 0xe8481a, BROWN = 0x8a3410;
/** Where the platform comes down; it flies off again. */
const PAD = { x: 9, z: 18 };
const PORTAL = { x: -9, z: 18.5 };
/** A piece of the meteorite, fallen ahead of it. */
const STONE = { x: 16.5, z: 18 };

export const SUN_SHOPS: BaseShop[] = [
  { kind: "armory", x: 18.5, z: -3, color: RED },
  { kind: "magic", x: 14, z: -16, color: 0x9b4bff },
  { kind: "heal", x: 0, z: -21.5, color: 0xff4a6a },
  { kind: "gear", x: -14, z: -16, color: 0x1ab884 },
  { kind: "skins", x: -18.5, z: -3, color: 0x2a8aff },
  { kind: "clothes", x: -20, z: 10, color: 0xff5ab8 },
];
const SUNNY_BASE = { wall: 0xfff4d8, edge: BROWN, dome: 0xffe08a, door: 0x4a1a08, sign: ["#5a1e08", "#fff0c0"] };

const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName }[] = [
  { token: 17128, x: -7.6, z: 8.8, yaw: 0.8, motion: "chat1" },
  { token: 7487, x: -6.2, z: 10, yaw: 3.7, motion: "chat2" },
  { token: 11219, x: 15.4, z: 8.6, yaw: -1.2, motion: "greet2" },
];

/** The sky: light everywhere, and long rays turning slowly from behind the Tower. */
function sunSky(): Mesh<SphereGeometry, ShaderMaterial> {
  const m = new Mesh(new SphereGeometry(180, 32, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false, uniforms: { t: { value: 0 } },
    vertexShader: "varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 d; uniform float t;
      void main() {
        vec3 n = normalize(d), c = normalize(vec3(0.0, 0.42, -1.0)), side = vec3(1.0, 0.0, 0.0), up = cross(side, c);
        vec3 col = mix(vec3(1.0, 0.72, 0.16), vec3(1.0, 0.6, 0.08), smoothstep(0.0, 0.9, n.y));
        float a = atan(dot(n, up), dot(n, side)), r = acos(clamp(dot(n, c), -1.0, 1.0));
        float wide = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(a * 11.0 + t * 0.12)), thin = smoothstep(0.7, 0.95, 0.5 + 0.5 * sin(a * 23.0 - t * 0.2));
        col += vec3(0.16, 0.26, 0.24) * wide * exp(-r * 0.55) + vec3(0.1, 0.18, 0.2) * thin * exp(-r * 0.8);
        col = mix(col, vec3(1.0, 0.98, 0.8), exp(-r * 3.2) * 0.9);
        gl_FragColor = vec4(col, 1.0);
      }`,
  }));
  m.renderOrder = -10;
  return m;
}

/**
 * The game's film-like colours turn bright yellow into beige: here the scenery keeps its colours pure. Its
 * materials are shared with the rest of the game, so it gets its own. With `fire`, only what glows is changed, and
 * glows by that much of what it did (the colours no longer soften the light).
 */
export function vivid(group: Group, fire?: number): void {
  const own = new Map<Material, Material>();
  group.traverse((o) => {
    const m = o as Mesh<BufferGeometry, Material>;
    if (!m.isMesh) return;
    const lit = m.material as MeshStandardMaterial;
    if (fire && !(lit.emissive?.getHex() && lit.emissiveIntensity > 0)) return;
    if (!isShared(m.material)) {
      m.material.toneMapped = false;
      if (fire && !own.has(m.material)) {
        own.set(m.material, m.material);
        lit.emissiveIntensity *= fire;
      }
      return;
    }
    let c = own.get(m.material);
    if (!c) {
      own.set(m.material, (c = m.material.clone()));
      c.toneMapped = false;
      if (fire) (c as MeshStandardMaterial).emissiveIntensity *= fire;
    }
    m.material = c;
  });
}

/** Cubes of light rising from the ground, all over the place. */
class Sparks {
  readonly mesh: InstancedMesh;
  private readonly all = Array.from({ length: 90 }, () => ({ x: (Math.random() - 0.5) * 60, z: (Math.random() - 0.5) * 60, y: Math.random() * 14, v: 0.8 + Math.random() * 1.8, s: 0.06 + Math.random() * 0.13 }));
  private readonly m = new Matrix4();
  constructor(parent: Group) {
    this.mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: LIGHT, emissive: 0xffc83a, emissiveIntensity: 1.6 }), this.all.length);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  update(dt: number): void {
    this.all.forEach((o, i) => {
      o.y += o.v * dt;
      if (o.y > 14) o.y = 0;
      const s = o.s * Math.min(1, (14 - o.y) / 3, o.y * 2 + 0.05);
      this.mesh.setMatrixAt(i, this.m.makeScale(s, s, s).setPosition(o.x + Math.sin(o.y + i) * 0.4, o.y, o.z));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function buildSun(actions: SunActions): Area {
  const group = new Group(), colliders: Collider[] = [], rand = seeded(41);
  const disc = (x: number, y: number, z: number, r: number, color: number, emissive: number, glow: number) => {
    const d = new Mesh(new CircleGeometry(r, r > 50 ? 64 : 28), new MeshStandardMaterial({ color, roughness: 1, emissive, emissiveIntensity: glow, toneMapped: false }));
    d.rotation.x = -Math.PI / 2;
    d.position.set(x, y, z);
    d.receiveShadow = true;
    group.add(d);
  };
  disc(0, 0, 0, 120, 0xffcc10, 0xffa800, 0.12);
  // The surface boils: patches of light, lighter and darker.
  for (let i = 0; i < 330; i++) {
    const a = rand() * 6.283, r = 7 + rand() * 48, s = 0.5 + rand() * 1.9;
    box(group, s, 0.03, s * (0.6 + rand() * 0.6), [0xffe45a, 0xffb81a, LIGHT, 0xffae1a, 0xffdc3f][i % 5], Math.cos(a) * r, 0.012 + (i % 5) * 0.003, Math.sin(a) * r, { shadow: false, emissive: 0xff9a10, glow: 0.1 }).rotation.y = rand() * 3;
  }
  // Rays drawn on the ground, out from the Tower.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13, long = i % 2 ? 9 : 16, r = 8.4 + long / 2;
    box(group, long, 0.05, i % 2 ? 0.28 : 0.5, i % 2 ? ORANGE : 0xfff8d0, Math.cos(a) * r, 0.045, Math.sin(a) * r, { shadow: false, emissive: i % 2 ? 0xff6a10 : 0xffe070, glow: 0.7 }).rotation.y = -a;
  }
  // Dark spots, as on the real Sun.
  for (const [x, z, r] of [[-26, 22, 3.4], [27, 13, 3], [-4, -29, 2.6]]) {
    disc(x, 0.078, z, r, ORANGE, 0xe85a10, 0.4);
    disc(x, 0.095, z, r * 0.6, BROWN, 0x5a1a04, 0.4);
  }

  const tower = buildTower(group, "sun");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Arches of fire, from the ground to the ground.
  const arch = (x: number, z: number, yaw: number, size: number, shadow: boolean) => {
    const n = 15;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI, k = size * (0.17 + 0.05 * Math.sin(i * 2.3)), c = [RED, ORANGE, YELLOW, LIGHT][Math.min(3, Math.floor(Math.sin(a) * 2.6 + rand() * 1.4))];
      const m = box(group, k, k, k, c, x + Math.cos(a) * size * Math.cos(yaw), Math.sin(a) * size * 1.15, z - Math.cos(a) * size * Math.sin(yaw), { emissive: c, glow: 0.7, shadow });
      m.rotation.set(rand() * 0.6, yaw, a);
    }
  };
  for (const [x, z, yaw, s] of [[-26, -14, 0.9, 3], [26.5, -14.5, -0.9, 3.2], [24, 22, 0.8, 2.8], [-23, 24, -0.8, 2.6], [7, 28.5, 0.1, 2.4]]) {
    arch(x, z, yaw, s, true);
    for (const e of [-1, 1]) colliders.push({ kind: "circle", x: x + e * s * Math.cos(yaw), z: z - e * s * Math.sin(yaw), r: 0.6 });
  }
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.283 + rand() * 0.3, r = 50 + rand() * 28;
    arch(Math.cos(a) * r, Math.sin(a) * r, Math.PI / 2 - a + (rand() - 0.5), 8 + rand() * 10, false);
  }
  // Flames all round the place.
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * 6.283, r = RADIUS + 1.6 + rand() * 2, h = 1.2 + rand() * 2.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
    box(group, 1.1, h, 1.1, vary(ORANGE, 0.1, rand), x, h / 2, z, { emissive: 0xff5a10, glow: 0.5, shadow: false }).rotation.y = rand() * 3;
    box(group, 0.65, h * 1.45, 0.65, i % 2 ? YELLOW : LIGHT, x, h * 0.72, z, { emissive: 0xffa81a, glow: 0.7, shadow: false }).rotation.y = rand() * 3;
  }
  // Crystals of light.
  for (const [x, z, s] of [[7.4, 7.4, 0.8], [-7.4, 6.8, 0.8], [7.4, -13.5, 0.9], [-7.4, -13.5, 0.9], [0, 27, 1.1]]) {
    for (let i = 0; i < 5; i++) {
      const c = [0xffffff, ORANGE, LIGHT][i % 3], h = s * (0.9 + rand() * 1.6);
      box(group, 0.34 * s, h, 0.34 * s, c, x + (rand() - 0.5) * s, h * 0.42, z + (rand() - 0.5) * s, { emissive: c === ORANGE ? 0xff5a10 : 0xffd86a, glow: 0.7 }).rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    colliders.push({ kind: "circle", x, z, r: 0.55 * s + 0.25 });
  }

  // The monster's flag, planted here too.
  box(group, 0.1, 3.2, 0.1, BROWN, 3, 1.6, 23.6);
  box(group, 1.7, 1.1, 0.07, RED, 3.9, 2.6, 23.6);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, 3.9 + dx, 2.6 + dy, 23.6, { shadow: false });
  }
  colliders.push({ kind: "circle", x: 3, z: 23.6, r: 0.25 });

  if (actions.toMeteor) {
    disc(STONE.x, 0.09, STONE.z, 1.9, BROWN, 0x3a1204, 0.4);
    for (let i = 0; i < 7; i++) {
      const c = [0x26222b, 0x3f3a46, 0x5c5764][i % 3], s = 0.7 + rand() * 0.7;
      box(group, s, s * 1.2, s, c, STONE.x + (rand() - 0.5) * 1.1, 0.35 + rand() * 0.6, STONE.z + (rand() - 0.5) * 1.1).rotation.set(rand(), rand() * 3, rand());
    }
    for (let i = 0; i < 4; i++) box(group, 0.13, 1.1 + rand() * 0.7, 0.13, i % 2 ? RED : ORANGE, STONE.x + (rand() - 0.5) * 1.3, 0.75, STONE.z + (rand() - 0.5) * 1.3, { emissive: 0xff4a10, glow: 1, shadow: false }).rotation.set(rand() - 0.5, rand() * 3, rand() - 0.5);
    colliders.push({ kind: "circle", x: STONE.x, z: STONE.z, r: 1.1 });
  }

  for (const s of SUN_SHOPS) {
    module(group, s, SUNNY_BASE);
    colliders.push(...shopColliders(s));
  }
  mergeStatic(group);
  vivid(group);

  const platform = new Platform(group, PAD.x, PAD.z, Math.atan2(-PAD.x, 7 - PAD.z));
  platform.away = true;
  const sparks = new Sparks(group);
  const whirls = [[-29, 2, 9, 2.2], [29, 4, 8, 2], [10, -31, 10, 2.4], [-13, 31, 7, 1.7]].map(([x, z, high, wide]) => {
    const w = new Whirl(group, high, wide, 80);
    w.mesh.position.set(x, 0, z);
    return { w, x, z };
  });

  const home = portal(0x2a8aff, 1.5);
  home.position.set(PORTAL.x, 0, PORTAL.z);
  home.rotation.y = Math.atan2(-PORTAL.x, 7 - PORTAL.z);
  const homeSign = sign(t("sign.planets"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);

  // The sky, and shafts of light coming down here and there.
  const sky = sunSky(), light = new Group();
  const shafts = [[-13, 4, 2.2], [12, 13, 2], [-22, -9, 2.8], [23, 5, 2.6], [6, -27, 3], [-13, 25, 2.4], [20, 27, 3], [-31, 15, 3.4], [33, -20, 3.6], [-8, -36, 3.6]].map(([x, z, r], i) => {
    const m = new Mesh(new CylinderGeometry(r * 0.5, r, 60, 20, 1, true), new MeshBasicMaterial({ color: 0xffe88a, transparent: true, opacity: 0.1, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
    m.position.set(x, 29, z);
    m.rotation.set(Math.sin(i * 2.1) * 0.16, 0, Math.cos(i * 1.7) * 0.16);
    light.add(m);
    return m;
  });
  group.add(sky, light);

  const suit = (rig: MeebitRig) => {
    dressAsAstronaut(rig, "sun");
    putOnSunBoots(rig);
  };
  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, suit);
  });

  const at = (x: number, z: number, r: number, label: () => string, action: () => void, auto = true): Interactable => ({ x, z, r, get label() { return label(); }, action, auto });
  let time = 0;
  return {
    kind: "sun",
    get name() {
      return t("sun.name");
    },
    group, colliders, platform,
    bound: RADIUS,
    gravity: 0.85,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      ...SUN_SHOPS.map((s) => Object.assign(at(s.x + Math.sin(shopYaw(s)) * 3.3, s.z + Math.cos(shopYaw(s)) * 3.3, 1, () => t(`prompt.${s.kind}` as Key), () => actions.openShop(s.kind)), { goal: s.kind })),
      at(PORTAL.x, PORTAL.z, 1.2, () => t("prompt.planets"), actions.choosePlanet),
      ...(actions.toMeteor ? [at(STONE.x, STONE.z, 2.7, () => t("meteor.stone"), actions.toMeteor, false)] : []),
    ],
    spawn: new Vector3(0, 0, 12),
    spawnYaw: Math.PI,
    sky: 0xffc83a,
    fog: [55, 170],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      home.children[0].rotation.z = time;
      sky.position.set(camera.x, 0, camera.z);
      sky.material.uniforms.t.value = time;
      shafts.forEach((m, i) => (m.material.opacity = 0.09 + Math.sin(time * 0.7 + i * 1.9) * 0.05));
      for (const { w, x, z } of whirls) {
        w.mesh.position.set(x + Math.sin(time * 0.3 + z) * 2, 0, z + Math.cos(time * 0.24 + x) * 2);
        w.update(dt);
      }
      for (const n of npcs) n.update(dt, player);
      sparks.update(dt);
      platform.update(dt);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      for (const { w } of whirls) w.dispose();
      sparks.mesh.dispose();
      for (const o of [sky, light]) {
        o.removeFromParent();
        disposeAll(o);
      }
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
