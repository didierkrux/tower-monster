// What makes worlds 6 to 10 look like nowhere else: their own columns, things along the walls and
// something floating in the air. Everything comes from the level's number, so a team sees the same room.
import { BufferAttribute, BufferGeometry, Color, Group, Points, PointsMaterial } from "three";
import type { Scenery } from "./catalog";
import type { Collider } from "./physics";
import { box, vary } from "./voxel";

type Rand = () => number;
const pick = <T>(list: readonly T[], rand: Rand): T => list[Math.floor(rand() * list.length)];

const CORAL = [0xff7a6a, 0xff5fa8, 0xffb347, 0xb47aff];
const CANDY = [0xff5f9e, 0x5fc8ff, 0xffd84a, 0x7be08a, 0xb98aff];
const NEON = [0x2af0ff, 0xff3ad0, 0xa8ff3a];

/** A tall thing standing in the room, in place of a stone pillar (within 1 m of its middle at the floor). */
export function column(kind: Scenery, g: Group, x: number, z: number, rand: Rand): void {
  if (kind === "jungle") {
    box(g, 0.95, 4.2, 0.95, 0x6b4a2b, x, 2.1, z);
    for (const [dx, dz] of [[0.6, 0.1], [-0.6, -0.15], [0.1, -0.6], [-0.1, 0.6]]) box(g, 0.5, 0.5, 0.5, 0x5a3d22, x + dx, 0.25, z + dz);
    box(g, 2.7, 0.75, 2.7, vary(0x2f8a3a, 0.2, rand), x, 4.3, z);
    box(g, 1.8, 0.6, 1.8, vary(0x4fae45, 0.2, rand), x, 4.95, z);
    for (let i = 0; i < 4; i++) {
      const h = 0.8 + rand() * 1.4, a = rand() * 6.28;
      box(g, 0.09, h, 0.09, 0x6fc04a, x + Math.cos(a) * 1.15, 3.95 - h / 2, z + Math.sin(a) * 1.15, { shadow: false });
    }
  } else if (kind === "desert") {
    box(g, 1.8, 0.45, 1.8, 0xa87a3e, x, 0.22, z);
    box(g, 1.25, 2.4, 1.25, 0xd8a860, x, 1.6, z);
    box(g, 1.0, 1.4, 1.0, 0xe2b670, x, 3.45, z);
    box(g, 0.6, 0.5, 0.6, 0xffcf3a, x, 4.35, z, { emissive: 0xa86a00, glow: 0.9 });
    for (const y of [1.1, 1.75, 2.4]) box(g, 0.5, 0.28, 1.31, 0x2aa8b0, x, y, z, { emissive: 0x0a6a70, glow: 0.8, shadow: false });
  } else if (kind === "deep") {
    const c = pick(CORAL, rand);
    box(g, 1.5, 0.5, 1.5, 0x3a5a6a, x, 0.25, z);
    box(g, 0.6, 3.2, 0.6, c, x, 1.9, z);
    for (let i = 0; i < 5; i++) {
      const s = i % 2 ? 1 : -1, y = 1.2 + i * 0.5, up = 0.7 + rand() * 0.6, l = 0.95 - i * 0.07, dx = i % 4 < 2 ? s : 0, dz = i % 4 < 2 ? 0 : s;
      box(g, dx ? l : 0.34, 0.34, dz ? l : 0.34, c, x + dx * l * 0.65, y, z + dz * l * 0.65);
      box(g, 0.32, up, 0.32, c, x + dx * l * 1.05, y + up / 2, z + dz * l * 1.05);
      box(g, 0.2, 0.2, 0.2, 0xfff0d0, x + dx * l * 1.05, y + up + 0.1, z + dz * l * 1.05, { emissive: 0xffc89a, glow: 1.6, shadow: false });
    }
  } else if (kind === "candy") {
    const c = pick(CANDY, rand);
    box(g, 1.5, 0.6, 1.5, pick(CANDY, rand), x, 0.3, z);
    box(g, 1.0, 0.4, 1.0, 0xffffff, x, 0.78, z);
    box(g, 0.28, 2.4, 0.28, 0xffffff, x, 2.1, z);
    // the lollipop, facing the middle of the room
    const top = new Group();
    top.position.set(x, 3.9, z);
    top.rotation.y = Math.atan2(-x, -z);
    box(top, 2.0, 1.4, 0.34, c, 0, 0, 0);
    box(top, 1.4, 2.0, 0.32, c, 0, 0, 0);
    box(top, 1.3, 1.3, 0.42, 0xffffff, 0, 0, 0);
    box(top, 0.85, 0.85, 0.5, c, 0, 0, 0);
    box(top, 0.4, 0.4, 0.58, 0xffffff, 0, 0, 0);
    g.add(top);
  } else {
    const c = pick(NEON, rand);
    box(g, 1.7, 0.4, 1.7, 0x343c50, x, 0.2, z);
    box(g, 1.3, 4.0, 1.3, 0x20273a, x, 2.4, z);
    for (const y of [1.0, 1.9, 2.8, 3.7]) box(g, 1.38, 0.12, 1.38, c, x, y, z, { emissive: c, glow: 1.6, shadow: false });
    box(g, 0.12, 0.9, 0.12, 0x9aa4b8, x, 4.85, z);
    box(g, 0.26, 0.2, 0.26, 0xff4a4a, x, 5.2, z, { emissive: 0xff2a2a, glow: 2, shadow: false });
  }
}

/** Something low by the wall. */
function small(kind: Scenery, g: Group, x: number, z: number, rand: Rand): void {
  const b = new Group(), first = rand() < 0.5;
  b.position.set(x, 0, z);
  b.rotation.y = rand() * 6.28;
  if (kind === "jungle") {
    if (first) {
      box(b, 0.24, 0.6, 0.24, 0xf0e2c8, 0, 0.3, 0);
      box(b, 0.95, 0.35, 0.95, pick([0xd8434a, 0xb060d8, 0xf08a2a], rand), 0, 0.75, 0);
      box(b, 0.2, 0.06, 0.2, 0xffffff, 0.2, 0.95, 0.15, { shadow: false });
    } else for (let i = 0; i < 5; i++) {
      const a = i * 1.257, h = 0.5 + rand() * 0.6;
      box(b, 0.16, h, 0.16, vary(0x4fae45, 0.25, rand), Math.cos(a) * 0.32, h / 2, Math.sin(a) * 0.32);
    }
  } else if (kind === "desert") {
    if (first) {
      box(b, 0.42, 1.3, 0.42, 0x4a9a4a, 0, 0.65, 0);
      box(b, 0.9, 0.24, 0.24, 0x4a9a4a, 0.15, 0.6, 0);
      box(b, 0.23, 0.5, 0.23, 0x4a9a4a, 0.5, 0.9, 0);
      box(b, 0.22, 0.14, 0.22, 0xff6aa8, 0, 1.36, 0);
    } else {
      box(b, 0.75, 0.6, 0.55, 0xb8602e, 0, 0.3, 0);
      box(b, 0.4, 0.22, 0.32, 0x8a4420, 0, 0.7, 0);
      box(b, 0.6, 0.14, 0.6, 0xffcf3a, 0, 0.42, 0);
    }
  } else if (kind === "deep") {
    if (first) for (let i = 0; i < 4; i++) {
      const h = 0.6 + rand() * 0.8;
      box(b, 0.14, h, 0.14, pick([0x2a9a6a, 0x4ac88a, 0x1f7a5a], rand), (i - 1.5) * 0.24, h / 2, (i % 2) * 0.25);
    } else {
      box(b, 0.9, 0.35, 0.6, 0xe8c8a0, 0, 0.17, 0);
      box(b, 0.7, 0.3, 0.3, 0xffe2c0, 0, 0.45, -0.25);
      box(b, 0.24, 0.24, 0.24, 0xffffff, 0, 0.46, 0.08, { emissive: 0xbfeaff, glow: 1.2, shadow: false });
    }
  } else if (kind === "candy") {
    if (first) {
      for (let i = 0; i < 5; i++) box(b, 0.22, 0.24, 0.22, i % 2 ? 0xffffff : 0xe8323c, 0, 0.12 + i * 0.24, 0);
      box(b, 0.5, 0.2, 0.22, 0xe8323c, 0.14, 1.3, 0);
      box(b, 0.2, 0.22, 0.22, 0xffffff, 0.3, 1.09, 0);
    } else {
      const c = pick(CANDY, rand);
      box(b, 0.85, 0.4, 0.85, c, 0, 0.2, 0);
      box(b, 0.6, 0.3, 0.6, c, 0, 0.53, 0);
    }
  } else {
    const c = pick(NEON, rand);
    if (first) {
      box(b, 0.9, 0.7, 0.7, 0x3a4358, 0, 0.35, 0);
      box(b, 0.7, 0.36, 0.76, c, 0, 0.4, 0, { emissive: c, glow: 1.2, shadow: false });
    } else {
      box(b, 0.36, 1.1, 0.36, 0x8a94a8, 0, 0.55, 0);
      box(b, 0.95, 0.2, 0.2, 0x8a94a8, 0, 0.75, 0);
      box(b, 0.3, 0.2, 0.3, c, 0, 1.2, 0, { emissive: c, glow: 2, shadow: false });
    }
  }
  g.add(b);
}

/** Things along the wall, except where `free` says no. */
export function edges(kind: Scenery, g: Group, radius: number, rand: Rand, free: (x: number, z: number) => boolean, colliders: Collider[]): void {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = ((i + rand() * 0.7) / n) * Math.PI * 2, r = radius - 1 - rand() * 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z)) continue;
    small(kind, g, x, z, rand);
    colliders.push({ kind: "circle", x, z, r: 0.45 });
  }
}

/** Colours, size, how fast it rises (or falls) and how much it sways. */
const AIR: Record<Scenery, { colors: readonly number[]; size: number; rise: number; sway: number }> = {
  jungle: { colors: [0xe8ff7a, 0x9dff4a], size: 0.09, rise: 0.12, sway: 0.7 }, // fireflies
  desert: { colors: [0xffe2a0, 0xe8c07a], size: 0.06, rise: -0.1, sway: 1.6 }, // sand
  deep: { colors: [0xd8f6ff, 0x8ae0ff], size: 0.12, rise: 0.8, sway: 0.25 }, // bubbles
  candy: { colors: CANDY, size: 0.1, rise: -0.5, sway: 0.35 }, // sprinkles
  neon: { colors: NEON, size: 0.08, rise: 1.3, sway: 0.05 }, // data
};

/** What floats in the air. Add it after the scenery is merged, and dispose of it with the place. */
export function air(kind: Scenery, g: Group, radius: number, rand: Rand): { update(time: number): void; dispose(): void } {
  const { colors, size, rise, sway } = AIR[kind], n = 110, H = 5, c = new Color();
  const home = new Float32Array(n * 3), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand() * 6.28, r = Math.sqrt(rand()) * (radius - 1);
    home.set([Math.cos(a) * r, rand() * H, Math.sin(a) * r], i * 3);
    c.set(pick(colors, rand)).toArray(col, i * 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(pos, 3));
  geo.setAttribute("color", new BufferAttribute(col, 3));
  const points = new Points(geo, new PointsMaterial({ size, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
  points.frustumCulled = false;
  g.add(points);
  return {
    update(time) {
      for (let i = 0; i < n; i++) {
        const y = (((home[i * 3 + 1] + time * rise * (0.7 + (i % 7) * 0.1)) % H) + H) % H;
        pos[i * 3] = home[i * 3] + Math.sin(time * 0.7 + i) * sway;
        pos[i * 3 + 1] = y + 0.1;
        pos[i * 3 + 2] = home[i * 3 + 2] + Math.cos(time * 0.6 + i * 1.7) * sway;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      points.material.dispose();
    },
  };
}
