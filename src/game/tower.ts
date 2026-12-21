import {
  CircleGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, TorusGeometry, Vector3,
} from "three";
import type { Area, Interactable } from "./area";
import { WorldDef } from "./catalog";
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

function portal(color: number): Group {
  const g = new Group();
  const ring = new Mesh(new TorusGeometry(1.15, 0.16, 8, 32), new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2 }));
  ring.position.y = 1.4;
  g.add(ring);
  const inner = new Mesh(new CircleGeometry(1.05, 32), new MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: DoubleSide, depthWrite: false }));
  inner.position.y = 1.4;
  g.add(inner);
  box(g, 2.8, 0.2, 1.0, 0x3a3a48, 0, 0.1, 0);
  return g;
}

export interface LobbyActions {
  talk(): void;
  climb(): void;
  leave(): void;
  nextFloorLabel(): string;
}

/** The tower's ground floor: a welcome desk, the way up and the way out. */
export function buildLobby(actions: LobbyActions): Area {
  const group = new Group();
  const R = 11;
  room(group, R, 0x8a7a6a, 0x6a6258, 0xffb347, 3);
  // Carpet to the desk.
  box(group, 2.4, 0.04, 14, 0x8a2a3a, 0, 0.03, 2, { shadow: false });
  // Reception desk.
  box(group, 4.4, 1.1, 1.2, 0x6b4a2b, 0, 0.55, -4.5);
  box(group, 4.6, 0.12, 1.4, 0x8a6538, 0, 1.15, -4.5);
  const s = sign("ACCUEIL", 2.6);
  s.position.set(0, 3.4, -6.4);
  group.add(s);
  const npc = new Npc(group, 5, new Vector3(0, 0, -5.8), 0, "idle1");

  const stairs = portal(0x9b6bff);
  stairs.position.set(7, 0, -3);
  stairs.rotation.y = -Math.PI / 3;
  group.add(stairs);
  const up = sign("ÉTAGES", 2.2);
  up.position.set(7, 3.2, -3);
  up.rotation.y = -Math.PI / 3;
  group.add(up);

  const colliders: Collider[] = [
    { kind: "box", minX: -2.3, maxX: 2.3, minZ: -6.6, maxZ: -3.9 },
  ];
  const interactables: Interactable[] = [
    { x: 0, z: -3, r: 2.2, label: "Parler à l'accueil", action: actions.talk },
    { x: 7 - 1.2, z: -3 + 0.7, r: 2.2, label: "", action: actions.climb },
    { x: 0, z: R - 0.5, r: 2.0, label: "Sortir au village", action: actions.leave },
  ];
  Object.defineProperty(interactables[1], "label", { get: actions.nextFloorLabel });

  let t = 0;
  return {
    kind: "lobby",
    name: "La Tour · Accueil",
    group, colliders, interactables,
    bound: R,
    spawn: new Vector3(0, 0, R - 2.5),
    spawnYaw: Math.PI,
    sky: 0x1a1620,
    fog: [30, 60],
    update(dt, player) {
      t += dt;
      stairs.children[0].rotation.z = t;
      npc.update(dt, player);
    },
    dispose() {
      npc.dispose();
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
export function buildFloor(world: WorldDef, title: string, actions: FloorActions, seed: number): Area & { portal: Group } {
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
  const label = sign(title, 4);
  label.position.set(0, 4.8, -R - 0.05);
  group.add(label);

  const interactables: Interactable[] = [
    { x: 0, z: 1.2, r: 2.2, label: "", action: actions.climb, enabled: actions.isCleared },
    { x: 0, z: R - 0.5, r: 2.0, label: "Retour au village", action: actions.leave },
  ];
  Object.defineProperty(interactables[0], "label", { get: actions.nextFloorLabel });

  let t = 0;
  return {
    kind: "floor",
    name: title,
    group, colliders, interactables,
    bound: R,
    spawn: new Vector3(0, 0, R - 2.5),
    spawnYaw: Math.PI,
    sky: world.sky,
    fog: [28, 60],
    portal: up,
    update(dt) {
      t += dt;
      up.visible = actions.isCleared();
      up.children[0].rotation.z = t;
    },
    dispose() {
      group.removeFromParent();
    },
  };
}
