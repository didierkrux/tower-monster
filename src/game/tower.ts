import {
  CircleGeometry, Color, DoubleSide, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, ShaderMaterial, TorusGeometry,
  Vector3, PlaneGeometry, MeshBasicMaterial,
} from "three";
import { ROOMS } from "./monsters";
import type { Area, Interactable } from "./area";
import type { Theme } from "./themes";
import { t, tr } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import { Collider } from "./physics";
import { air, column, edges } from "./scenery";
import { christmasTree, currentSeason, FairyLights, wearSantaHat } from "./season";
import { box, seeded, sign, vary } from "./voxel";

const WALL_H = 5.2;
const CEILING_H = 5.6;

/**
 * A closed round stone room: floor, a full wall of blocks with torches, a ceiling, and a wooden
 * door at +Z. Returns `walls(camera)`: call it every frame to lower the stretch of wall between
 * the camera and the room (and only that), so the player is always in view.
 */
function room(group: Group, radius: number, floorColor: number, wallColor: number, accent: number, seed: number, keep: Set<Object3D>, way: "door" | "gate" = "door", torches = 6) {
  const rand = seeded(seed);
  const floor = new Mesh(new CircleGeometry(radius + 1, 48), new MeshStandardMaterial({ color: floorColor, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = rand() * radius;
    box(group, 0.9, 0.03, 0.9, vary(floorColor, 0.25, rand), Math.cos(a) * r, 0.015, Math.sin(a) * r, { shadow: false });
  }
  // Ceiling: only seen from below (from above, it is culled), and it casts no shadow.
  const ceiling = new Mesh(new CircleGeometry(radius + 1.3, 48), new MeshStandardMaterial({ color: new Color(wallColor).multiplyScalar(0.55) }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = CEILING_H;
  group.add(ceiling);

  const segs: { g: Group; a: number; torch?: Object3D; cur: number }[] = [];
  const n = 44;
  const r = radius + 0.6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const g = new Group();
    g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    g.rotation.y = -a;
    const h = WALL_H + rand() * 0.6;
    box(g, 1.2, h, (2 * Math.PI * r) / n + 0.06, vary(wallColor, 0.25, rand), 0, h / 2, 0);
    let torch: Object3D | undefined;
    if (i % torches === (torches >> 1)) torch = box(g, 0.2, 0.5, 0.2, accent, -0.65, 2.6, 0, { emissive: accent, glow: 2, shadow: false });
    group.add(g);
    keep.add(g);
    segs.push({ g, a, torch, cur: 1 });
  }
  // The way in: the wooden door out of the tower or, further inside, the gate that closed behind you.
  const entry = way === "door" ? woodenDoor(accent) : gate();
  entry.group.position.set(0, 0, radius - 0.02);
  if (way === "gate") entry.group.rotation.y = Math.PI;
  group.add(entry.group);
  keep.add(entry.group);

  return (camera: Vector3, dt: number) => {
    const camAz = Math.atan2(camera.z, camera.x);
    const outside = Math.hypot(camera.x, camera.z) > radius * 0.45;
    for (const s of segs) {
      const diff = Math.abs(MathUtils.euclideanModulo(s.a - camAz + Math.PI, Math.PI * 2) - Math.PI);
      const target = outside && diff < 1.15 ? 0.2 : 1;
      s.cur += (target - s.cur) * Math.min(1, dt * 8);
      s.g.scale.y = s.cur;
      if (s.torch) s.torch.visible = s.cur > 0.7;
    }
    fadeWay(entry.mats, Math.PI / 2, camAz, outside, dt);
  };
}

/** Doors turn see-through when the camera is behind them, instead of being cut down like the wall. */
function fadeWay(mats: MeshStandardMaterial[], at: number, camAz: number, outside: boolean, dt: number): void {
  const off = Math.abs(MathUtils.euclideanModulo(at - camAz + Math.PI, Math.PI * 2) - Math.PI);
  const op = outside && off < 1.15 ? 0.3 : 1;
  for (const m of mats) {
    m.opacity += (op - m.opacity) * Math.min(1, dt * 8);
    m.depthWrite = m.opacity > 0.95;
  }
}

const wayMats = (...colors: number[]) => colors.map((c) => new MeshStandardMaterial({ color: c, roughness: 0.9, transparent: true }));

function woodenDoor(accent: number): { group: Group; mats: MeshStandardMaterial[] } {
  const door = new Group(), mats = wayMats(0x8a5a30, 0x5a3a20, 0x4a4a52);
  box(door, 2.2, 3.2, 0.2, 0, 0, 1.6, 0, { material: mats[0] });
  for (const x of [-0.55, 0, 0.55]) box(door, 0.08, 3.2, 0.24, 0, x, 1.6, 0, { material: mats[1] });
  for (const y of [0.8, 2.4]) box(door, 2.2, 0.14, 0.26, 0, 0, y, 0, { material: mats[2] });
  box(door, 2.6, 0.05, 0.12, accent, 0, 0.05, -0.5, { emissive: accent, glow: 1.5, shadow: false });
  return { group: door, mats };
}

/** A big stone gate with bars, facing +Z. `open` lifts the bars and lights it up. */
function gate(): { group: Group; mats: MeshStandardMaterial[]; open(on: boolean, dt: number): void } {
  const g = new Group(), [stone, trim, dark, iron] = wayMats(0x8d8798, 0x6b6577, 0x0d0b14, 0x3c3f4a), mats = [stone, trim, dark, iron];
  for (const x of [-1.85, 1.85]) {
    box(g, 0.7, 3.9, 0.8, 0, x, 1.95, 0.1, { material: stone });
    box(g, 0.9, 0.35, 1.0, 0, x, 0.17, 0.1, { material: trim });
  }
  box(g, 4.7, 0.65, 0.95, 0, 0, 4.2, 0.1, { material: trim });
  box(g, 3.0, 3.88, 0.1, 0, 0, 1.94, 0, { material: dark });
  const light = new Mesh(new PlaneGeometry(3, 3.84), new MeshBasicMaterial({ color: PORTAL_UP, transparent: true, opacity: 0, depthWrite: false }));
  light.position.set(0, 1.93, 0.08);
  g.add(light);
  const bars = new Group();
  bars.position.set(0, 3.86, 0.28); // hung from the top: they go up into the stone
  for (let i = 0; i < 6; i++) box(bars, 0.13, 3.8, 0.13, 0, -1.25 + i * 0.5, -1.91, 0, { material: iron });
  for (const y of [-0.9, -2.7]) box(bars, 2.96, 0.14, 0.1, 0, 0, y, 0, { material: iron });
  g.add(bars);
  let up = 0;
  return {
    group: g, mats,
    open(on, dt) {
      up = Math.max(0, Math.min(1, up + (on ? dt : -dt) * 1.4));
      bars.scale.y = 1 - 0.94 * up;
      (light.material as MeshBasicMaterial).opacity = up * 0.75;
    },
  };
}

/** Background and fog inside: dark, so nothing of the outside shows. */
function inside(wallColor: number): number {
  return new Color(wallColor).multiplyScalar(0.18).getHex();
}

/** Light spinning into the middle of a portal. It turns by itself, whoever shows it. */
function swirl(color: number, radius: number): Mesh {
  const m = new ShaderMaterial({
    transparent: true, side: DoubleSide, depthWrite: false, uniforms: { t: { value: 0 }, color: { value: new Color(color) } },
    vertexShader: "varying vec2 p; void main() { p = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 p; uniform float t; uniform vec3 color;
      void main() {
        float r = length(p), a = atan(p.y, p.x), w = log(r + 0.06);
        float arms = 0.5 + 0.5 * sin(a * 3.0 + w * 5.0 + t * 2.6);
        float fine = 0.5 + 0.5 * sin(a * 7.0 + w * 11.0 + t * 4.1 + arms * 1.5);
        float v = arms * 0.7 + fine * 0.3;
        vec3 c = mix(color * 0.12, color, smoothstep(0.2, 0.7, v));
        c = mix(c, vec3(1.0), smoothstep(0.75, 1.0, v) * 0.6 + smoothstep(0.32, 0.0, r) * 0.85);
        gl_FragColor = vec4(c, 0.92);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new CircleGeometry(radius, 40), m);
  mesh.onBeforeRender = () => (m.uniforms.t.value = (performance.now() / 1000) % 6283.18);
  return mesh;
}

/** A glowing ring standing on a step. `size` scales it (1 = just taller than a Meebit). */
export function portal(color: number, size = 1): Group {
  const g = new Group();
  const r = 1.15 * size, y = r + 0.25;
  const ring = new Mesh(new TorusGeometry(r, 0.16 * Math.sqrt(size), 8, 40), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }));
  ring.position.y = y;
  g.add(ring);
  const inner = swirl(color, r - 0.1);
  inner.position.y = y;
  g.add(inner);
  box(g, 2.6 * size, 0.2, 1.0 * Math.sqrt(size), 0x3a3a48, 0, 0.1, 0);
  if (size > 1.5) {
    // Stone pillars either side of a big portal.
    for (const s of [-1, 1]) {
      box(g, 0.6, y * 2 + 0.3, 0.6, 0x4a4458, s * (r + 0.45), y + 0.15 - 0.25, 0);
      box(g, 0.4, 0.4, 0.4, color, s * (r + 0.45), y * 2 + 0.2, 0, { emissive: color, glow: 2 });
    }
  }
  return g;
}

/** A round table with stools, voxel style. */
function table(group: Group, x: number, z: number, cloth: number): void {
  box(group, 1.6, 0.12, 1.6, 0x8a6538, x, 0.9, z);
  box(group, 1.3, 0.04, 1.3, cloth, x, 0.97, z, { shadow: false });
  box(group, 0.25, 0.85, 0.25, 0x5a3b22, x, 0.43, z);
  box(group, 0.2, 0.3, 0.2, 0xffd27a, x + 0.3, 1.13, z - 0.2, { emissive: 0xffb347, glow: 1.4, shadow: false }); // candle
  box(group, 0.22, 0.25, 0.22, 0xc9d0d8, x - 0.35, 1.11, z + 0.25); // cup
  for (const [dx, dz] of [[1.3, 0], [-1.3, 0], [0, 1.3]]) {
    box(group, 0.55, 0.5, 0.55, 0x6b4a2b, x + dx, 0.25, z + dz);
  }
}

export interface LobbyActions {
  talk(): void;
  leaderboard(): void;
  climb(): void;
  leave(): void;
  nextFloorLabel(): string;
  leaveLabel(): string;
}

/** The tower's ground floor: a welcome desk, the way up and the way out. */
/** People in the hall: Meebits chatting round the tables (token, position, facing, motion). */
const GUESTS: [number, number, number, number, "chat1" | "chat2" | "chat3" | "idle2" | "idle4" | "greet2"][] = [
  // at opposite corners of their table, clear of its edge and of the stools, facing each other
  [21, -6.45, 3.75, 2.36, "chat1"], [22, -4.15, 1.45, -0.79, "chat2"],
  [23, 3.65, 5.95, 2.36, "chat3"], [24, 5.95, 3.65, -0.79, "chat1"],
  [25, -7.75, -3.35, 0.79, "idle4"], [26, -3.2, -6.3, 0.3, "idle2"],
];

/** The tower's ground floor: a welcome desk, tables with people, the way up and the way out. */
export function buildLobby(actions: LobbyActions): Area {
  const group = new Group();
  const R = 11;
  const keep = new Set<Object3D>();
  const walls = room(group, R, 0x8a7a6a, 0x6a6258, 0xffb347, 3, keep);
  // Carpet to the desk.
  box(group, 2.4, 0.04, 14, 0x8a2a3a, 0, 0.03, 2, { shadow: false });
  // Reception desk.
  box(group, 4.4, 1.1, 1.2, 0x6b4a2b, 0, 0.55, -4.5);
  box(group, 4.6, 0.12, 1.4, 0x8a6538, 0, 1.15, -4.5);
  box(group, 0.4, 0.3, 0.3, 0xffd27a, 1.6, 1.36, -4.5, { emissive: 0xffb347, glow: 1.2 }); // bell
  const s = sign(t("sign.reception"), 2.6);
  s.position.set(0, 3.4, -6.4);
  group.add(s);
  const hat = currentSeason() === "christmas" ? wearSantaHat : undefined;
  const receptionist = new Npc(group, 5, new Vector3(0, 0, -5.8), 0, "idle1", hat);

  // The way up: a big portal at the back right.
  const stairs = portal(PORTAL_FLOORS, 2.2);
  stairs.position.set(6.4, 0, -5.4);
  stairs.rotation.y = -0.7;
  group.add(stairs);
  keep.add(stairs);
  const up = sign(t("sign.floors"), 2.6, "#3a1f6a", "#eadcff");
  up.position.set(6.4, 6.6, -5.4);
  up.rotation.y = -0.7;
  group.add(up);

  // Tables, plants and benches so the hall feels lived in.
  const colliders: Collider[] = [{ kind: "box", minX: -2.3, maxX: 2.3, minZ: -6.6, maxZ: -3.9 }];
  // The big portal's pillars (the ring itself can be walked through).
  for (const k of [-1, 1]) {
    colliders.push({ kind: "circle", x: 6.4 + k * 2.98 * Math.cos(0.7), z: -5.4 + k * 2.98 * Math.sin(0.7), r: 0.45 });
  }
  for (const [x, z, c] of [[-5.3, 2.6, 0xd8434a], [4.8, 4.8, 0x3a6ab8], [-6.6, -2.2, 0x3a7a4a]] as const) {
    table(group, x, z, c);
    colliders.push({ kind: "circle", x, z, r: 1.0 });
  }
  for (const [x, z] of [[-9, 5.5], [9, 1], [-2.8, -8.6], [2.8, -8.6], [-9.5, -5]]) {
    box(group, 0.7, 0.6, 0.7, 0x9a5a3a, x, 0.3, z);
    box(group, 0.9, 1.0, 0.9, 0x4f8f3a, x, 1.1, z);
    box(group, 0.5, 0.5, 0.5, 0x5f9f4a, x, 1.8, z);
    colliders.push({ kind: "circle", x, z, r: 0.5 });
  }
  for (const [x, z, yaw] of [[8.5, 5.5, -1.0], [-9.2, 0.8, 1.5]] as const) {
    const b = new Group();
    b.position.set(x, 0, z);
    b.rotation.y = yaw;
    box(b, 2.2, 0.15, 0.6, 0x8a6538, 0, 0.5, 0);
    for (const k of [-1, 1]) box(b, 0.15, 0.5, 0.5, 0x5a3b22, k * 0.9, 0.25, 0);
    group.add(b);
    colliders.push({ kind: "circle", x, z, r: 0.9 });
  }
  const lights = currentSeason() === "christmas" ? new FairyLights() : null;
  if (lights) {
    // Two decorated trees at the back, and garlands of lights over the desk.
    const r = seeded(24);
    for (const [x, z, s] of [[8.3, 7.6, 0.85], [-8.2, 6.9, 0.85]] as const) christmasTree(group, x, z, s, lights, r);
    colliders.push({ kind: "circle", x: 8.3, z: 7.6, r: 1.2 }, { kind: "circle", x: -8.2, z: 6.9, r: 1.2 });
    lights.string(group, new Vector3(-2.3, 1.12, -3.78), new Vector3(2.3, 1.12, -3.78), 14, 0.2, 0.11);
  }
  // Banners on the back wall.
  for (const [a, c] of [[-2.3, 0xd8434a], [-1.95, 0x3a6ab8], [-1.2, 0x3a7a4a], [-0.85, 0x9b6bff]] as const) {
    const bn = box(group, 1.0, 2.2, 0.08, c, Math.cos(a) * (R - 0.15), 3.0, Math.sin(a) * (R - 0.15), { shadow: false });
    bn.rotation.y = -a - Math.PI / 2;
  }

  mergeStatic(group, keep);
  // The leaderboard on the back-left wall.
  const board = new Group();
  board.position.set(-6.4, 0, -7.4);
  board.rotation.y = Math.atan2(6.4, 7.4);
  box(board, 3.4, 2.3, 0.2, 0x5a3b22, 0, 2.1, 0);
  box(board, 3.6, 0.2, 0.3, 0xffb81c, 0, 3.3, 0, { emissive: 0xa86a00, glow: 0.8 });
  box(board, 3.6, 0.2, 0.3, 0xffb81c, 0, 0.9, 0, { emissive: 0xa86a00, glow: 0.8 });
  for (const k of [-1, 1]) box(board, 0.2, 3.4, 0.25, 0xffb81c, k * 1.7, 1.7, 0, { emissive: 0xa86a00, glow: 0.8 });
  const lbSign = sign(t("sign.leaderboard"), 3, "#6a4300", "#ffe58a");
  lbSign.position.set(0, 2.55, 0.12);
  board.add(lbSign);
  for (let i = 0; i < 3; i++) box(board, 2.4 - i * 0.4, 0.12, 0.05, [0xffd23f, 0xd8d8e0, 0xcd7f32][i], 0, 1.95 - i * 0.3, 0.12, { emissive: [0xa86a00, 0x6a6a72, 0x6a3a10][i], glow: 0.6 });
  group.add(board);
  colliders.push({ kind: "circle", x: -6.4, z: -7.4, r: 1.2 });

  const npcs = [receptionist];
  for (const [token, x, z, yaw, motion] of GUESTS) {
    npcs.push(new Npc(group, token, new Vector3(x, 0, z), yaw, motion, hat));
    colliders.push({ kind: "circle", x, z, r: 0.4 });
  }

  const interactables: Interactable[] = [
    { x: 0, z: -3, r: 2.2, label: "", action: actions.talk },
    { x: -5.4, z: -6.2, r: 1.6, label: "", action: actions.leaderboard },
    { x: 6.4, z: -5.4, r: 1.5, label: "", action: actions.climb, auto: true, goal: "portal" },
    { x: 0, z: R - 0.5, r: 1.1, label: "", action: actions.leave, auto: true },
  ];
  Object.defineProperty(interactables[0], "label", { get: () => t("prompt.talk") });
  Object.defineProperty(interactables[1], "label", { get: () => t("prompt.leaderboard") });
  Object.defineProperty(interactables[2], "label", { get: actions.nextFloorLabel });
  Object.defineProperty(interactables[3], "label", { get: actions.leaveLabel });

  let time = 0;
  return {
    kind: "lobby",
    get name() {
      return t("lobby.name");
    },
    group, colliders, interactables,
    bound: R,
    spawn: new Vector3(0, 0, R - 2.5),
    spawnYaw: Math.PI,
    sky: inside(0x6a6258),
    fog: [26, 50],
    update(dt, player, camera) {
      time += dt;
      stairs.children[0].rotation.z = time;
      walls(camera, dt);
      lights?.update(dt);
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}

export interface FloorActions {
  climb(): void;
  leave(): void;
  /** back to the tower's hall */
  hall(): void;
  nextFloorLabel(): string;
  /** the whole level is beaten */
  isCleared(): boolean;
  /** through the open gate, to the next room */
  nextRoom(): void;
  /** this room's monsters are beaten */
  isRoomDone(): boolean;
}

/** Each room of a level is wider than the one before. */
const ROOM_RADIUS = [12, 13, 15];
const PORTAL_UP = 0x3dff7a;
const PORTAL_HALL = 0x4aa8ff;
const PORTAL_FLOORS = 0x9b6bff;
/** Where the portal back to the hall stands on every floor. */
const HALL_PORTAL = { x: -8, z: 6.5 };

/** One room of a level, dressed in the level's theme: a gate leads on to the next, the last one has the portal up. Monsters are added by the game. */
export function buildFloor(theme: Theme, title: () => string, actions: FloorActions, floor: number, at: number): Area & { portal: Group } {
  const group = new Group();
  const R = ROOM_RADIUS[Math.min(at, ROOM_RADIUS.length - 1)], last = at === ROOMS - 1, seed = floor + at * 1009;
  const keep = new Set<Object3D>();
  // The last room is darker, with twice the torches.
  const wall = last ? new Color(theme.wall).multiplyScalar(0.72).getHex() : theme.wall;
  const walls = room(group, R, theme.floor, wall, theme.accent, seed, keep, at ? "gate" : "door", last ? 3 : 6);
  const exit = last ? null : gate();
  if (exit) {
    exit.group.position.set(0, 0, -R + 0.02);
    group.add(exit.group);
    keep.add(exit.group);
  }
  const colliders: Collider[] = [];
  const rand = seeded(seed * 31 + 1);
  // What stands in the room.
  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand();
    const r = 6 + rand() * 3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 6 && Math.abs(x) < 3) continue; // keep the entrance clear
    if (Math.hypot(x - HALL_PORTAL.x, z - HALL_PORTAL.z) < 3.2) continue; // and the way to the hall
    if (exit && z < -5 && Math.abs(x) < 3) continue; // and the gate
    colliders.push({ kind: "circle", x, z, r: 1.0 });
    column(theme.stands, group, x, z, rand, theme.tint, theme.accent);
  }
  edges(theme.edges, group, R, rand, theme.edges === theme.stands ? theme.tint : theme.accent, theme.accent,
    (x, z) => !(z > 8 && Math.abs(x) < 3.4) && !(exit && z < -8 && Math.abs(x) < 3.4) && Math.hypot(x - HALL_PORTAL.x, z - HALL_PORTAL.z) > 3.6, colliders);

  // Green goes up, blue goes back to the hall, violet (in the hall) goes to the floors.
  const up = portal(PORTAL_UP);
  up.visible = false;
  group.add(up);
  const upSign = sign(t("sign.next"), 2.4, "#14502a", "#d8ffe0");
  upSign.position.set(0, 3.3, 0);
  up.add(upSign);
  const hall = portal(PORTAL_HALL, 1.1);
  hall.position.set(HALL_PORTAL.x, 0, HALL_PORTAL.z);
  hall.rotation.y = Math.atan2(-HALL_PORTAL.x, -HALL_PORTAL.z);
  group.add(hall);
  const hallSign = sign(t("sign.reception"), 2.2, "#123a6a", "#d8ecff");
  hallSign.position.set(HALL_PORTAL.x, 3.5, HALL_PORTAL.z);
  hallSign.rotation.y = hall.rotation.y;
  group.add(hallSign);
  keep.add(up).add(hall);
  mergeStatic(group, keep);
  const floating = air(theme.air, group, R, rand, theme.accent);
  const label = sign(`${title()} · ${tr(theme.name)}`, 6.5);
  label.position.set(0, 4.8, -R - 0.05);
  group.add(label);

  const interactables: Interactable[] = [
    { x: 0, z: 0, r: 1.0, label: "", action: actions.climb, enabled: actions.isCleared, auto: true },
    // Not automatic: running past them in a fight shouldn't take you out of the floor.
    { x: HALL_PORTAL.x, z: HALL_PORTAL.z, r: 1.4, label: "", action: actions.hall },
  ];
  Object.defineProperty(interactables[1], "label", { get: () => t("prompt.hall") });
  Object.defineProperty(interactables[0], "label", { get: actions.nextFloorLabel });
  const add = (it: Interactable, label: () => string) => interactables.push(Object.defineProperty(it, "label", { get: label }));
  if (!at) add({ x: 0, z: R - 0.5, r: 1.6, label: "", action: actions.leave }, () => t("prompt.leaveFloor"));
  if (exit) add({ x: 0, z: -R + 1, r: 1.6, label: "", action: actions.nextRoom, enabled: actions.isRoomDone, auto: true }, () => t("room.next"));

  let time = 0;
  return {
    kind: "floor",
    get name() {
      return title();
    },
    group, colliders, interactables,
    bound: R,
    spawn: new Vector3(0, 0, R - 3.5),
    spawnYaw: Math.PI,
    sky: inside(wall),
    fog: [26, 50],
    portal: up,
    update(dt, _player, camera) {
      time += dt;
      up.visible = actions.isCleared();
      up.children[0].rotation.z = time;
      hall.children[0].rotation.z = -time;
      floating.update(time);
      walls(camera, dt);
      if (exit) {
        exit.open(actions.isRoomDone(), dt);
        fadeWay(exit.mats, -Math.PI / 2, Math.atan2(camera.z, camera.x), Math.hypot(camera.x, camera.z) > R * 0.45, dt);
      }
    },
    dispose() {
      floating.dispose();
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
