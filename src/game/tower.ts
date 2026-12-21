import {
  CircleGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, TorusGeometry, Vector3,
} from "three";
import type { Area, Interactable } from "./area";
import { WorldDef } from "./catalog";
import { t, tr } from "./i18n";
import { Npc } from "./npc";
import { Collider } from "./physics";
import { box, seeded, sign, vary } from "./voxel";

/** A round stone room: floor, wall of blocks with torches, exit door at +Z. */
function room(group: Group, radius: number, floorColor: number, wallColor: number, accent: number, seed: number) {
  const rand = seeded(seed);
  const floor = new Mesh(new CircleGeometry(radius + 1, 48), new MeshStandardMaterial({ color: floorColor, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = rand() * radius;
    box(group, 0.9, 0.03, 0.9, vary(floorColor, 0.25, rand), Math.cos(a) * r, 0.015, Math.sin(a) * r, { shadow: false });
  }
  const n = 44;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    // Leave a gap for the door at +Z (a = PI/2).
    if (Math.abs(a - Math.PI / 2) < 0.13) continue;
    const r = radius + 0.6;
    // Cutaway: the half of the wall nearest the camera (+Z) stays low, like a diorama.
    const front = Math.sin(a) > 0.2;
    const h = front ? 0.9 : 4 + rand() * 0.6;
    const w = box(group, 1.2, h, (2 * Math.PI * r) / n + 0.05, vary(wallColor, 0.25, rand), Math.cos(a) * r, h / 2, Math.sin(a) * r);
    w.rotation.y = -a;
    if (i % 6 === 3 && !front) {
      box(group, 0.2, 0.5, 0.2, accent, Math.cos(a) * (r - 0.65), 2.6, Math.sin(a) * (r - 0.65), { emissive: accent, glow: 2, shadow: false });
    }
  }
  // Way out: a glowing mat in the gap of the wall.
  box(group, 2.4, 0.06, 1.6, 0x0d0b14, 0, 0.03, radius + 0.4, { shadow: false });
  box(group, 2.6, 0.05, 0.12, accent, 0, 0.05, radius - 0.4, { emissive: accent, glow: 1.5, shadow: false });
}

/** A glowing ring standing on a step. `size` scales it (1 = just taller than a Meebit). */
function portal(color: number, size = 1): Group {
  const g = new Group();
  const r = 1.15 * size, y = r + 0.25;
  const ring = new Mesh(new TorusGeometry(r, 0.16 * Math.sqrt(size), 8, 40), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }));
  ring.position.y = y;
  g.add(ring);
  const inner = new Mesh(new CircleGeometry(r - 0.1, 40), new MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: DoubleSide, depthWrite: false }));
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
  climb(): void;
  leave(): void;
  nextFloorLabel(): string;
}

/** The tower's ground floor: a welcome desk, the way up and the way out. */
/** People in the hall: Meebits chatting round the tables (token, position, facing, motion). */
const GUESTS: [number, number, number, number, "chat1" | "chat2" | "chat3" | "idle2" | "idle4" | "greet2"][] = [
  [21, -6.1, 3.4, 2.8, "chat1"], [22, -4.5, 1.6, -1.6, "chat2"],
  [23, 3.9, 5.7, 2.4, "chat3"], [24, 5.8, 3.8, -0.8, "chat1"],
  [25, -7.6, -3.4, 1.2, "idle4"], [26, -3.2, -6.3, 0.3, "idle2"],
];

/** The tower's ground floor: a welcome desk, tables with people, the way up and the way out. */
export function buildLobby(actions: LobbyActions): Area {
  const group = new Group();
  const R = 11;
  room(group, R, 0x8a7a6a, 0x6a6258, 0xffb347, 3);
  // Carpet to the desk.
  box(group, 2.4, 0.04, 14, 0x8a2a3a, 0, 0.03, 2, { shadow: false });
  // Reception desk.
  box(group, 4.4, 1.1, 1.2, 0x6b4a2b, 0, 0.55, -4.5);
  box(group, 4.6, 0.12, 1.4, 0x8a6538, 0, 1.15, -4.5);
  box(group, 0.4, 0.3, 0.3, 0xffd27a, 1.6, 1.36, -4.5, { emissive: 0xffb347, glow: 1.2 }); // bell
  const s = sign(t("sign.reception"), 2.6);
  s.position.set(0, 3.4, -6.4);
  group.add(s);
  const receptionist = new Npc(group, 5, new Vector3(0, 0, -5.8), 0, "idle1");

  // The way up: a big portal at the back right.
  const stairs = portal(0x9b6bff, 2.2);
  stairs.position.set(6.4, 0, -5.4);
  stairs.rotation.y = -0.7;
  group.add(stairs);
  const up = sign(t("sign.floors"), 2.6);
  up.position.set(6.4, 6.6, -5.4);
  up.rotation.y = -0.7;
  group.add(up);

  // Tables, plants and benches so the hall feels lived in.
  const colliders: Collider[] = [{ kind: "box", minX: -2.3, maxX: 2.3, minZ: -6.6, maxZ: -3.9 }];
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
  // Banners on the back wall.
  for (const [a, c] of [[-2.3, 0xd8434a], [-1.95, 0x3a6ab8], [-1.2, 0x3a7a4a], [-0.85, 0x9b6bff]] as const) {
    const bn = box(group, 1.0, 2.2, 0.08, c, Math.cos(a) * (R - 0.15), 3.0, Math.sin(a) * (R - 0.15), { shadow: false });
    bn.rotation.y = -a - Math.PI / 2;
  }

  const npcs = [receptionist];
  for (const [token, x, z, yaw, motion] of GUESTS) {
    npcs.push(new Npc(group, token, new Vector3(x, 0, z), yaw, motion));
    colliders.push({ kind: "circle", x, z, r: 0.4 });
  }

  const interactables: Interactable[] = [
    { x: 0, z: -3, r: 2.2, label: "", action: actions.talk },
    { x: 4.6, z: -3.3, r: 2.8, label: "", action: actions.climb },
    { x: 0, z: R - 0.5, r: 2.0, label: "", action: actions.leave },
  ];
  Object.defineProperty(interactables[0], "label", { get: () => t("prompt.talk") });
  Object.defineProperty(interactables[1], "label", { get: actions.nextFloorLabel });
  Object.defineProperty(interactables[2], "label", { get: () => t("prompt.leaveLobby") });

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
    sky: 0x1a1620,
    fog: [30, 60],
    update(dt, player) {
      time += dt;
      stairs.children[0].rotation.z = time;
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      group.removeFromParent();
    },
  };
}

export interface FloorActions {
  climb(): void;
  leave(): void;
  nextFloorLabel(): string;
  isCleared(): boolean;
}

export const FLOOR_RADIUS = 13;

/** One level of the tower, themed by its world. Monsters are added by the game. */
export function buildFloor(world: WorldDef, title: () => string, actions: FloorActions, seed: number): Area & { portal: Group } {
  const group = new Group();
  const R = FLOOR_RADIUS;
  room(group, R, world.floor, world.wall, world.accent, seed);
  const colliders: Collider[] = [];
  const rand = seeded(seed * 31 + 1);
  // Pillars.
  const count = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand();
    const r = 6 + rand() * 3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 6 && Math.abs(x) < 3) continue; // keep the entrance clear
    const c = new Color(world.wall).offsetHSL(0, 0, 0.08).getHex();
    box(group, 1.4, 4.5, 1.4, c, x, 2.25, z);
    box(group, 1.8, 0.4, 1.8, world.wall, x, 0.2, z);
    box(group, 0.3, 0.3, 0.3, world.accent, x, 4.6, z, { emissive: world.accent, glow: 2 });
    colliders.push({ kind: "circle", x, z, r: 1.0 });
  }

  const up = portal(world.accent);
  up.visible = false;
  group.add(up);
  const label = sign(`${title()} · ${tr(world.name)}`, 5);
  label.position.set(0, 4.8, -R - 0.05);
  group.add(label);

  const interactables: Interactable[] = [
    { x: 0, z: 1.2, r: 2.2, label: "", action: actions.climb, enabled: actions.isCleared },
    { x: 0, z: R - 0.5, r: 2.0, label: "", action: actions.leave },
  ];
  Object.defineProperty(interactables[0], "label", { get: actions.nextFloorLabel });
  Object.defineProperty(interactables[1], "label", { get: () => t("prompt.leaveFloor") });

  let time = 0;
  return {
    kind: "floor",
    get name() {
      return title();
    },
    group, colliders, interactables,
    bound: R,
    spawn: new Vector3(0, 0, R - 2.5),
    spawnYaw: Math.PI,
    sky: world.sky,
    fog: [28, 60],
    portal: up,
    update(dt) {
      time += dt;
      up.visible = actions.isCleared();
      up.children[0].rotation.z = time;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
