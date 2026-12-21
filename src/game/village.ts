import {
  CircleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, Vector3,
} from "three";
import type { Area, Interactable } from "./area";
import { Npc } from "./npc";
import { boxCollider, Collider } from "./physics";
import { box, seeded, sign, vary } from "./voxel";

export type ShopKind = "armory" | "magic" | "shop" | "skins";

export interface VillageActions {
  openShop(kind: ShopKind): void;
  enterTower(): void;
}

interface HouseDef {
  kind: ShopKind;
  title: string;
  x: number;
  z: number;
  /** 0: door faces +Z, PI/2: door faces +X, -PI/2: door faces -X */
  yaw: number;
  wall: number;
  roof: number;
  keeper: number;
}

const HOUSES: HouseDef[] = [
  { kind: "armory", title: "ARMURERIE", x: -16, z: 3, yaw: Math.PI / 2, wall: 0x9a948a, roof: 0xa8402e, keeper: 1 },
  { kind: "magic", title: "SORTS", x: -11, z: -13, yaw: 0, wall: 0x6c5a8e, roof: 0x3a2a6a, keeper: 6 },
  { kind: "shop", title: "BOUTIQUE", x: 11, z: -13, yaw: 0, wall: 0xd8b98a, roof: 0x3a7a4a, keeper: 2 },
  { kind: "skins", title: "SKINS", x: 16, z: 3, yaw: -Math.PI / 2, wall: 0xe8d8e8, roof: 0x3a6ab8, keeper: 4 },
];

export const VILLAGE_RADIUS = 24;
export const TOWER_RADIUS = 4.5;
/** Where the player lands after falling from the sky: right in front of the tower. */
export const LANDING = new Vector3(0, 0, 9);

export function buildVillage(actions: VillageActions): Area {
  const group = new Group();
  const colliders: Collider[] = [];
  const interactables: Interactable[] = [];
  const npcs: Npc[] = [];
  const rand = seeded(7);

  // Ground: grass all around, the village plaza in a big circle.
  const grass = new Mesh(new CircleGeometry(90, 64), new MeshStandardMaterial({ color: 0x86b45e, roughness: 1 }));
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);
  const plaza = new Mesh(new CircleGeometry(VILLAGE_RADIUS + 1, 64), new MeshStandardMaterial({ color: 0xd9c49a, roughness: 1 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.01;
  plaza.receiveShadow = true;
  group.add(plaza);
  // Cobbles on the plaza.
  for (let i = 0; i < 140; i++) {
    const a = rand() * Math.PI * 2, r = 6 + rand() * (VILLAGE_RADIUS - 6);
    box(group, 0.6 + rand() * 0.6, 0.04, 0.6 + rand() * 0.6, vary(0xc4ae84, 0.15, rand), Math.cos(a) * r, 0.03, Math.sin(a) * r, { shadow: false });
  }

  // Fence round the village.
  const posts = 72;
  for (let i = 0; i < posts; i++) {
    const a = (i / posts) * Math.PI * 2;
    const r = VILLAGE_RADIUS + 0.6;
    box(group, 0.22, 1.0, 0.22, 0x7a5530, Math.cos(a) * r, 0.5, Math.sin(a) * r);
    const a2 = ((i + 0.5) / posts) * Math.PI * 2;
    const rail = box(group, 0.1, 0.12, (2 * Math.PI * r) / posts, 0x8a6538, Math.cos(a2) * r, 0.75, Math.sin(a2) * r);
    rail.rotation.y = -a2;
  }

  // The tower.
  const tower = buildTower(group);
  colliders.push({ kind: "circle", x: 0, z: 0, r: TOWER_RADIUS + 0.2 });
  interactables.push({ x: 0, z: TOWER_RADIUS + 1.4, r: 2.4, label: "Entrer dans la Tour", action: actions.enterTower });

  // Shops.
  for (const h of HOUSES) {
    buildHouse(group, h, rand);
    colliders.push(boxCollider(h.x, h.z, 6.4, 5.4, h.yaw));
    const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    interactables.push({ x: h.x + fx * 4, z: h.z + fz * 4, r: 2.2, label: `Entrer : ${h.title.toLowerCase()}`, action: () => actions.openShop(h.kind) });
    // Shopkeeper beside the door.
    const side = new Vector3(Math.cos(h.yaw), 0, -Math.sin(h.yaw)).multiplyScalar(2.2);
    const at = new Vector3(h.x + fx * 3.4, 0, h.z + fz * 3.4).add(side);
    npcs.push(new Npc(group, h.keeper, at, h.yaw, "idle2"));
    colliders.push({ kind: "circle", x: at.x, z: at.z, r: 0.45 });
  }

  // Trees outside the fence, a few lanterns and flowers inside.
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, r = VILLAGE_RADIUS + 4 + rand() * 40;
    tree(group, Math.cos(a) * r, Math.sin(a) * r, 0.8 + rand() * 0.8, rand);
  }
  for (const [x, z] of [[-6, 9], [6, 9], [-9, -4], [9, -4], [-4, -10], [4, -10]]) {
    box(group, 0.15, 2.4, 0.15, 0x3a3a3a, x, 1.2, z);
    box(group, 0.4, 0.4, 0.4, 0xffd27a, x, 2.5, z, { emissive: 0xffb347, glow: 1.5 });
    colliders.push({ kind: "circle", x, z, r: 0.25 });
  }
  for (let i = 0; i < 60; i++) {
    const a = rand() * Math.PI * 2, r = 7 + rand() * (VILLAGE_RADIUS - 8);
    const c = [0xff6b8a, 0xffe066, 0xffffff, 0x9b7bff][Math.floor(rand() * 4)];
    box(group, 0.14, 0.14, 0.14, c, Math.cos(a) * r, 0.1, Math.sin(a) * r, { shadow: false });
  }

  let t = 0;
  return {
    kind: "village",
    name: "Utopia",
    group,
    colliders,
    bound: VILLAGE_RADIUS,
    interactables,
    spawn: LANDING.clone(),
    spawnYaw: 0,
    sky: 0xbfe3ff,
    fog: [45, 120],
    update(dt, player) {
      t += dt;
      tower.crystal.rotation.y += dt;
      tower.crystal.position.y = tower.crystalY + Math.sin(t * 1.5) * 0.4;
      // See through the tower when the player walks behind it.
      const hidden = player.z < -1 && Math.abs(player.x) < 9;
      const target = hidden ? 0.25 : 1;
      for (const m of tower.materials) {
        m.opacity += (target - m.opacity) * Math.min(1, dt * 8);
        m.transparent = m.opacity < 0.99;
        m.depthWrite = !m.transparent;
      }
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      group.removeFromParent();
    },
  };
}

function buildTower(parent: Group) {
  const g = new Group();
  parent.add(g);
  const stone = new MeshStandardMaterial({ color: 0xb8b0a0, roughness: 0.9 });
  const band = new MeshStandardMaterial({ color: 0x8a8270, roughness: 0.9 });
  const trim = new MeshStandardMaterial({ color: 0x5a5a72, roughness: 0.8 });
  const H = 46;
  const body = new Mesh(new CylinderGeometry(TOWER_RADIUS, TOWER_RADIUS + 0.4, H, 8), stone);
  body.position.y = H / 2;
  body.rotation.y = Math.PI / 8;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  for (let y = 4; y < H; y += 6) {
    const ring = new Mesh(new CylinderGeometry(TOWER_RADIUS + 0.25, TOWER_RADIUS + 0.25, 0.5, 8), band);
    ring.position.y = y;
    ring.rotation.y = Math.PI / 8;
    g.add(ring);
  }
  // Crown and battlements.
  const crown = new Mesh(new CylinderGeometry(TOWER_RADIUS + 1, TOWER_RADIUS, 1.5, 8), trim);
  crown.position.y = H + 0.7;
  crown.rotation.y = Math.PI / 8;
  g.add(crown);
  const materials = [stone, band, trim];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const m = box(g, 0.8, 1, 0.8, 0, Math.cos(a) * (TOWER_RADIUS + 0.6), H + 2, Math.sin(a) * (TOWER_RADIUS + 0.6), { material: trim });
    m.rotation.y = -a;
  }
  // Glowing windows climbing round the tower.
  const glow = new MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 1.4 });
  materials.push(glow);
  for (let i = 0; i < 18; i++) {
    const a = i * 1.9 + 0.6, y = 6 + i * 2.2;
    const w = box(g, 0.6, 1.1, 0.3, 0, Math.sin(a) * (TOWER_RADIUS + 0.05), y, Math.cos(a) * (TOWER_RADIUS + 0.05), { material: glow, shadow: false });
    w.rotation.y = a;
  }
  // The door, facing the landing spot.
  const doorFrame = new MeshStandardMaterial({ color: 0x6a5a8a, emissive: 0x7a4aff, emissiveIntensity: 0.6 });
  const dark = new MeshStandardMaterial({ color: 0x15121f });
  materials.push(doorFrame, dark);
  box(g, 2.8, 3.8, 0.6, 0, 0, 1.9, TOWER_RADIUS + 0.1, { material: doorFrame });
  box(g, 2.0, 3.2, 0.62, 0, 0, 1.6, TOWER_RADIUS + 0.12, { material: dark });
  box(g, 3.6, 0.3, 1.6, 0x8a8270, 0, 0.15, TOWER_RADIUS + 0.9);
  const s = sign("LA TOUR", 3);
  s.position.set(0, 4.4, TOWER_RADIUS + 0.45);
  g.add(s);
  // A crystal floating over the top.
  const crystal = new Mesh(new OctahedronGeometry(1.6, 0), new MeshStandardMaterial({ color: 0xb48cff, emissive: 0x9b6bff, emissiveIntensity: 1.5, flatShading: true }));
  const crystalY = H + 5;
  crystal.position.y = crystalY;
  g.add(crystal);
  return { crystal, crystalY, materials };
}

function buildHouse(parent: Group, h: HouseDef, rand: () => number): void {
  const g = new Group();
  g.position.set(h.x, 0, h.z);
  g.rotation.y = h.yaw;
  parent.add(g);
  const W = 6, D = 5, Hh = 3.6;
  box(g, W, Hh, D, h.wall, 0, Hh / 2, 0);
  box(g, W + 0.3, 0.3, D + 0.3, vary(h.wall, 0.3, rand), 0, 0.15, 0);
  // Stepped voxel roof.
  for (let i = 0; i < 5; i++) {
    box(g, W + 0.8 - i * 1.3, 0.5, D + 0.8 - i * 1.0, i % 2 ? vary(h.roof, 0.2, rand) : h.roof, 0, Hh + 0.25 + i * 0.5, 0);
  }
  box(g, 0.6, 1.6, 0.6, 0x7a6a5a, W / 2 - 1.2, Hh + 2, -0.8); // chimney
  // Door, windows, sign.
  box(g, 1.3, 2.3, 0.15, 0x5a3b22, 0, 1.15, D / 2 + 0.05);
  box(g, 0.12, 0.12, 0.1, 0xffd27a, 0.45, 1.15, D / 2 + 0.15);
  for (const x of [-1.9, 1.9]) {
    box(g, 1.0, 0.9, 0.12, 0xffe9a8, x, 2.0, D / 2 + 0.03, { emissive: 0xffc56a, glow: 0.6 });
    box(g, 1.2, 0.12, 0.2, 0x5a3b22, x, 1.5, D / 2 + 0.08);
  }
  const s = sign(h.title, 3.4);
  s.position.set(0, 3.0, D / 2 + 0.08);
  g.add(s);
  // A prop that says what the shop sells.
  const fx = W / 2 + 0.2;
  switch (h.kind) {
    case "armory":
      box(g, 0.9, 0.5, 0.5, 0x3a3a42, -fx + 0.2, 0.6, D / 2 + 1.2); // anvil
      box(g, 0.5, 0.4, 0.4, 0x2a2a32, -fx + 0.2, 0.2, D / 2 + 1.2);
      for (let i = 0; i < 3; i++) box(g, 0.08, 1.4, 0.05, 0xc9d0d8, -1.9 + i * 0.25, 0.9, D / 2 + 0.4);
      break;
    case "magic":
      box(g, 0.5, 0.9, 0.5, 0x4a3a6a, -fx + 0.4, 0.45, D / 2 + 1.0);
      box(g, 0.5, 0.5, 0.5, 0xb48cff, -fx + 0.4, 1.25, D / 2 + 1.0, { emissive: 0x9b6bff, glow: 2 });
      break;
    case "shop":
      box(g, 0.8, 0.8, 0.8, 0x9a6a3a, -fx + 0.4, 0.4, D / 2 + 1.0);
      box(g, 0.6, 0.6, 0.6, 0xb07a40, -fx + 0.6, 1.1, D / 2 + 1.0);
      box(g, 0.25, 0.3, 0.25, 0xff5a5a, -fx + 0.6, 1.55, D / 2 + 1.0, { emissive: 0xff3a3a, glow: 0.6 });
      break;
    case "skins":
      box(g, 1.2, 2.0, 0.15, 0xd8c8a0, -fx + 0.4, 1.1, D / 2 + 0.6); // mirror frame
      box(g, 1.0, 1.8, 0.16, 0xcfefff, -fx + 0.4, 1.1, D / 2 + 0.61, { emissive: 0x8fd8ff, glow: 0.4 });
      break;
  }
}

function tree(parent: Group, x: number, z: number, s: number, rand: () => number): void {
  box(parent, 0.5 * s, 2 * s, 0.5 * s, 0x6b4a2b, x, s, z);
  const leaf = vary(0x4f8f3a, 0.35, rand);
  box(parent, 2.2 * s, 1.6 * s, 2.2 * s, leaf, x, 2.6 * s, z);
  box(parent, 1.4 * s, 1.0 * s, 1.4 * s, vary(leaf, 0.2, rand), x, 3.8 * s, z);
}
