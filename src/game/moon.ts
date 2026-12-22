// The moon: the place after the tenth world. Black sky, stars and the Earth above, craters, crystals, a
// rocket and its crew, and the Tower again, with its own levels. Jumps are long and slow here.

import { CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3 } from "three";
import type { MeebitRig, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { disposeAll, planet, spaceSky } from "./space";
import { portal } from "./tower";
import { buildTower, fadeTower, TOWER_RADIUS } from "./village";
import { box, seeded, sign, vary } from "./voxel";

export interface MoonActions {
  enterTower(): void;
  backToEarth(): void;
}

export const MOON_RADIUS = 32;
/** Where the player comes down, facing the tower. */
export const MOON_LANDING = new Vector3(3, 0, 15);
const DUST = 0x8a86a6, PINK = 0xff3f9f, ORANGE = 0xff7d1a;
const EARTH_PORTAL = { x: -13, z: 9 };

/** Crew and moon people (green visitors among them), by Meebit token. */
const CREW: { token: number; x: number; z: number; yaw: number; motion: MotionName; suit: boolean }[] = [
  { token: 2000, x: 12.2, z: 9.4, yaw: -0.5, motion: "chat1", suit: true },
  { token: 4387, x: 11.4, z: 11.2, yaw: 2.6, motion: "chat2", suit: true },
  { token: 17091, x: -7.4, z: 13.2, yaw: 1.1, motion: "greet2", suit: true },
  { token: 10761, x: 7.2, z: -10.5, yaw: 0.7, motion: "idle4", suit: false },
];

/** A white suit with a round glass helmet and a pack on the back. */
function dressAsAstronaut(rig: MeebitRig): void {
  const helmet = new Group();
  const glass = new Mesh(new SphereGeometry(0.42, 18, 14), new MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false }));
  glass.position.y = 0.16;
  helmet.add(glass);
  box(helmet, 0.6, 0.1, 0.56, 0xe9ecf2, 0, -0.16, 0);
  rig.attach(helmet, "head", new Vector3(0, 0, 0.02));
  const coat = new Group();
  box(coat, 0.52, 0.5, 0.4, 0xf2f4f8, 0, 0.05, 0);
  box(coat, 0.42, 0.52, 0.22, 0xc8ccd8, 0, 0.08, -0.3);
  box(coat, 0.2, 0.14, 0.05, ORANGE, 0, 0.1, 0.21, { emissive: ORANGE, glow: 0.6 });
  box(coat, 0.54, 0.08, 0.42, PINK, 0, -0.16, 0);
  rig.attach(coat, "spine_03");
}

function rocket(g: Group, x: number, z: number): void {
  const r = new Group();
  r.position.set(x, 0, z);
  for (const [w, h, y, c] of [[2.6, 1, 1.6, 0xd8dbe4], [2.8, 3.4, 3.6, 0xf4f5f9], [2.4, 1.4, 6, 0xf4f5f9], [1.8, 1, 7.2, PINK], [1.1, 0.9, 8.1, PINK], [0.4, 0.9, 8.9, ORANGE]] as const) box(r, w, h, w, c, 0, y, 0);
  box(r, 1.1, 1.1, 0.1, 0x7ad8ff, 0, 4.4, 1.42, { emissive: 0x3aa8e8, glow: 0.8 });
  box(r, 1.4, 1.4, 0.08, 0x8a90a4, 0, 4.4, 1.38);
  box(r, 1.0, 1.7, 0.1, 0x9aa0b4, 0, 2.2, 1.42);
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (dz !== 1) box(r, dx ? 1.1 : 0.35, 2, dz ? 1.1 : 0.35, ORANGE, dx * 1.8, 1.4, dz * 1.8);
    box(r, 0.3, 1.2, 0.3, 0x6a7084, dx * 1.7, 0.6, dz * 1.7);
  }
  box(r, 1.4, 0.6, 1.4, 0x4a4f60, 0, 0.9, 0);
  g.add(r);
}

function rover(g: Group, x: number, z: number, yaw: number): void {
  const r = new Group();
  r.position.set(x, 0, z);
  r.rotation.y = yaw;
  box(r, 1.7, 0.35, 2.8, 0xe4e6ee, 0, 0.8, 0);
  for (const sx of [-1, 1]) {
    box(r, 0.6, 0.6, 0.5, 0x3a4a8a, sx * 0.4, 1.2, -0.3);
    for (const dz of [-1, 0, 1]) box(r, 0.35, 0.7, 0.7, 0x3a3c48, sx * 0.95, 0.38, dz);
  }
  box(r, 0.1, 1.5, 0.1, 0x8a90a4, 0.5, 1.7, -1.1);
  box(r, 0.9, 0.15, 0.9, 0xf4f5f9, 0.5, 2.5, -1.1);
  box(r, 0.2, 0.2, 0.2, ORANGE, 0.5, 2.7, -1.1, { emissive: ORANGE, glow: 1.4 });
  box(r, 1.5, 0.25, 0.1, 0xffe9a8, 0, 0.85, 1.43, { emissive: 0xffd27a, glow: 1.2 });
  g.add(r);
}

export function buildMoon(actions: MoonActions): Area {
  const group = new Group();
  const colliders: Collider[] = [];
  const rand = seeded(11);
  const soil = (c: number, r: number, y: number) => {
    const m = new Mesh(new CircleGeometry(r, 64), new MeshStandardMaterial({ color: c, roughness: 1, emissive: 0x4a1a5a, emissiveIntensity: 0.3 }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    group.add(m);
  };
  soil(DUST, 95, 0);
  for (let i = 0; i < 260; i++) {
    const a = rand() * 6.283, r = 6 + rand() * 40;
    box(group, 0.5 + rand() * 1.1, 0.04, 0.5 + rand() * 1.1, vary(DUST, 0.16, rand), Math.cos(a) * r, 0.02, Math.sin(a) * r, { shadow: false });
  }

  const tower = buildTower(group, "moon");
  const T = TOWER_RADIUS + 0.7;
  colliders.push({ kind: "box", minX: -T, maxX: T, minZ: -T, maxZ: T });

  // Craters: a dark hollow in a ring of blocks low enough to be walked round.
  const crater = (x: number, z: number, r: number, solid: boolean) => {
    const pit = new Mesh(new CircleGeometry(r, 26), new MeshStandardMaterial({ color: 0x4c4868, roughness: 1 }));
    pit.rotation.x = -Math.PI / 2;
    pit.position.set(x, 0.06, z);
    pit.receiveShadow = true;
    group.add(pit);
    const n = Math.round(r * 7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283, h = 0.25 + rand() * 0.35;
      const b = box(group, 1.05, h, 0.95, vary(0xa8a4c4, 0.14, rand), x + Math.cos(a) * r, h / 2, z + Math.sin(a) * r);
      b.rotation.y = -a;
    }
    if (solid) colliders.push({ kind: "circle", x, z, r: r + 0.5 });
  };
  for (const [x, z, r] of [[-20, -6, 3.4], [16, -17, 3], [21, 3, 2.4], [-9, -21, 2.6], [-22, 18, 2.8], [9, 25, 2.2]]) crater(x, z, r, true);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283 + rand() * 0.4, r = MOON_RADIUS + 8 + rand() * 24;
    crater(Math.cos(a) * r, Math.sin(a) * r, 3 + rand() * 4, false);
  }
  // Rocks round the edge, and hills behind them.
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * 6.283, r = MOON_RADIUS + 1.2 + rand() * 1.4, s = 0.6 + rand() * 1.0;
    const b = box(group, s * 1.2, s, s, vary(0x6e6a8c, 0.2, rand), Math.cos(a) * r, s * 0.4, Math.sin(a) * r);
    b.rotation.y = rand() * 3;
  }
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283 + rand() * 0.2, r = 78 + rand() * 12, w = 10 + rand() * 9;
    for (let k = 0, h = 1.4 + rand() * 2.6; k < 3; k++) box(group, w * (1 - k * 0.3), h, w * (1 - k * 0.3), vary(0x524c74, 0.12, rand), Math.cos(a) * r, h * (0.5 + k * 0.8), Math.sin(a) * r, { shadow: false });
  }
  // Glowing crystals, pink and orange like the vortex.
  for (const [x, z, s] of [[-6.8, 6.6, 0.8], [6.8, 6.6, 0.8], [-15.5, -14, 1.5], [22, -8, 1.3], [-25, 6, 1.4], [15, 20, 1.2], [-14, 23, 1.1], [1, -17, 1.4], [25, 13, 1.1], [-4, 26, 1]]) {
    for (let i = 0; i < 5; i++) {
      const c = i % 2 ? ORANGE : PINK, h = s * (0.9 + rand() * 1.5);
      const b = box(group, 0.34 * s, h, 0.34 * s, c, x + (rand() - 0.5) * s, h * 0.42, z + (rand() - 0.5) * s, { emissive: c, glow: 0.55, shadow: false });
      b.rotation.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
    }
    colliders.push({ kind: "circle", x, z, r: 0.55 * s + 0.25 });
  }
  rocket(group, 15.5, 7);
  colliders.push({ kind: "circle", x: 15.5, z: 7, r: 2.3 });
  rover(group, 8.5, 17.5, -0.7);
  colliders.push({ kind: "circle", x: 8.5, z: 17.5, r: 1.6 });
  // A flag with a monster's face, planted where the first ones landed.
  box(group, 0.1, 3.2, 0.1, 0xe4e6ee, -3.6, 1.6, 17);
  box(group, 1.7, 1.1, 0.07, PINK, -2.7, 2.6, 17);
  for (const [dx, dy, w, h, c] of [[-0.35, 0.12, 0.26, 0.3, 0xffffff], [0.35, 0.12, 0.26, 0.3, 0xffffff], [-0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0.35, 0.1, 0.12, 0.16, 0x1d1a26], [0, -0.28, 0.8, 0.14, 0x1d1a26]] as const) {
    box(group, w, h, c === 0x1d1a26 ? 0.13 : 0.1, c, -2.7 + dx, 2.6 + dy, 17, { shadow: false });
  }
  colliders.push({ kind: "circle", x: -3.6, z: 17, r: 0.25 });

  mergeStatic(group);

  const home = portal(0x4aa8ff, 1.5);
  home.position.set(EARTH_PORTAL.x, 0, EARTH_PORTAL.z);
  home.rotation.y = Math.atan2(-EARTH_PORTAL.x, 14 - EARTH_PORTAL.z);
  const homeSign = sign(t("sign.earth"), 2.6, "#123a6a", "#d8ecff");
  homeSign.position.set(0, 4.7, 0);
  home.add(homeSign);
  group.add(home);

  const space = new Group();
  space.add(spaceSky(170));
  const earth = planet("earth", 15, false);
  earth.position.set(-52, 62, -118);
  space.add(earth);
  const halo = new Mesh(new CircleGeometry(17.5, 40), new MeshBasicMaterial({ color: new Color(0x6ab8ff), transparent: true, opacity: 0.22, fog: false, depthWrite: false }));
  halo.position.copy(earth.position).multiplyScalar(1.03);
  halo.lookAt(0, 0, 0);
  space.add(halo);
  group.add(space);

  const npcs = CREW.map((c) => {
    colliders.push({ kind: "circle", x: c.x, z: c.z, r: 0.5 });
    return new Npc(group, c.token, new Vector3(c.x, 0, c.z), c.yaw, c.motion, c.suit ? dressAsAstronaut : undefined);
  });

  const at = (x: number, z: number, r: number, label: () => string, action: () => void): Interactable => ({ x, z, r, get label() { return label(); }, action, auto: true });
  let time = 0;
  return {
    kind: "moon",
    get name() {
      return t("moon.name");
    },
    group, colliders,
    bound: MOON_RADIUS,
    gravity: 0.35,
    interactables: [
      at(0, TOWER_RADIUS + 1.3, 1.1, () => t("prompt.tower"), actions.enterTower),
      at(EARTH_PORTAL.x, EARTH_PORTAL.z, 1.2, () => t("prompt.earth"), actions.backToEarth),
    ],
    spawn: MOON_LANDING.clone(),
    spawnYaw: 0,
    sky: 0x120a1e,
    fog: [60, 150],
    update(dt, player, camera) {
      time += dt;
      fadeTower(tower, dt, player, camera);
      home.children[0].rotation.z = time;
      earth.rotation.y = time * 0.02;
      space.position.set(camera.x, 0, camera.z); // as far away wherever you walk
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      space.removeFromParent();
      disposeAll(space);
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
