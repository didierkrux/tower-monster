// Training rooms, in three of the village's houses: the archery range, the sword hall and the spear
// hall (straw dummies to stab up close, and targets to throw at).
// Hits always show points; walking onto the glowing circle starts a 30-second challenge.

import { Color, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from "three";
import type { Area, Interactable, Training } from "./area";
import { t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import { Npc } from "./npc";
import type { Collider } from "./physics";
import { box, seeded, sign, vary } from "./voxel";

export type TrainingKind = "archery" | "sword" | "spear";
export const TRAINING_KINDS: TrainingKind[] = ["archery", "sword", "spear"];

export interface TrainingActions {
  leave(): void;
  talk(): void;
  start(): void;
  /** a target was hit: `points` scored at `at` */
  score(points: number, at: Vector3): void;
}

const H = 4.4;

interface Disc {
  obj: Group;
  base: Vector3;
  slide: number;
  speed: number;
  wobble: number;
}

interface Dummy {
  obj: Group;
  at: Vector3;
  wobble: number;
  dir: Vector3;
}

const DISC_R = 0.75;
const DISC_Y = 1.15; // arrows fly at chest height
const DUMMY_R = 0.45;

export function buildTraining(kind: TrainingKind, actions: TrainingActions): Area & { training: Training } {
  const [W, D] = { archery: [14, 26], sword: [16, 14], spear: [18, 26] }[kind];
  const range = kind !== "sword"; // has targets to shoot or throw at
  const group = new Group();
  const keep = new Set<Object3D>();
  const rand = seeded({ archery: 41, sword: 43, spear: 47 }[kind]);
  const colliders: Collider[] = [];
  const npcs: Npc[] = [];
  const wallColor = { archery: 0x7a8a5a, sword: 0x8a7060, spear: 0x5f7688 }[kind];
  const trim = { archery: 0xd8b04a, sword: 0xb83a3a, spear: 0x3aa0c8 }[kind];

  // Floor: grass on the range, planks in the hall.
  for (let x = -W / 2; x < W / 2; x += 1) {
    box(group, 1, 0.1, D, vary(kind === "archery" ? 0x6a9a4a : 0x6b4a2b, 0.15, rand), x + 0.5, -0.05, 0, { shadow: false });
  }
  const ceiling = new Mesh(new PlaneGeometry(W + 1, D + 1), new MeshStandardMaterial({ color: new Color(wallColor).multiplyScalar(0.55) }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H + 0.2;
  group.add(ceiling);

  // Walls in segments; the ones the camera is behind are lowered.
  const segs: { g: Group; n: Vector3; p: Vector3; cur: number }[] = [];
  const wall = (x: number, z: number, nx: number, nz: number, len: number, door = false) => {
    const g = new Group();
    g.position.set(x, 0, z);
    if (!door) {
      box(g, nz ? len : 0.5, H, nz ? 0.5 : len, vary(wallColor, 0.12, rand), 0, H / 2, 0);
      box(g, nz ? len : 0.52, 0.3, nz ? 0.52 : len, trim, 0, 0.15, 0);
    } else {
      box(g, len, H - 3.2, 0.5, wallColor, 0, 3.2 + (H - 3.2) / 2, 0);
      box(g, 2.0, 3.0, 0.2, 0x8a5a30, 0, 1.5, nz * 0.1);
      box(g, 2.2, 0.05, 0.12, trim, 0, 0.05, -nz * 0.6, { emissive: trim, glow: 1.2, shadow: false });
    }
    group.add(g);
    keep.add(g);
    segs.push({ g, n: new Vector3(nx, 0, nz), p: new Vector3(x, 0, z), cur: 1 });
  };
  const L = 1.4;
  for (let x = -W / 2 + L / 2; x < W / 2; x += L) {
    wall(x, -D / 2 - 0.25, 0, -1, L);
    wall(x, D / 2 + 0.25, 0, 1, L, Math.abs(x) < 1);
  }
  for (let z = -D / 2 + L / 2; z < D / 2; z += L) {
    wall(-W / 2 - 0.25, z, -1, 0, L);
    wall(W / 2 + 0.25, z, 1, 0, L);
  }
  colliders.push(
    { kind: "box", minX: -W / 2 - 1, maxX: W / 2 + 1, minZ: -D / 2 - 1, maxZ: -D / 2 },
    { kind: "box", minX: -W / 2 - 1, maxX: W / 2 + 1, minZ: D / 2, maxZ: D / 2 + 1 },
    { kind: "box", minX: -W / 2 - 1, maxX: -W / 2, minZ: -D / 2 - 1, maxZ: D / 2 + 1 },
    { kind: "box", minX: W / 2, maxX: W / 2 + 1, minZ: -D / 2 - 1, maxZ: D / 2 + 1 },
  );
  for (const [x, z] of range ? [[-3, 6], [3, 6], [-3, -4], [3, -4]] : [[-4, -2], [4, -2], [0, 3]]) {
    box(group, 0.08, 0.8, 0.08, 0x3a3a3a, x, H - 0.2, z, { shadow: false });
    box(group, 0.45, 0.35, 0.45, 0xffe9a8, x, H - 0.75, z, { emissive: 0xffc56a, glow: 1.6, shadow: false });
  }
  const title = t(`train.${kind}`);
  const banner = sign(title.toUpperCase(), 3.8);
  banner.position.set(0, 3.5, -D / 2 + 0.02);
  group.add(banner);

  // The coach, by the door, and the glowing circle that starts a challenge.
  const coachAt = new Vector3(W / 2 - 1.6, 0, D / 2 - 2.4);
  npcs.push(new Npc(group, { archery: 21, sword: 22, spear: 13518 }[kind], coachAt, -Math.PI / 2 - 0.4, "idle2"));
  colliders.push({ kind: "circle", x: coachAt.x, z: coachAt.z, r: 0.5 });
  const padAt = new Vector3(0, 0, range ? D / 2 - 4 : 3.2);
  const pad = new Mesh(new CylinderGeometry(1.1, 1.1, 0.06, 32), new MeshStandardMaterial({ color: trim, emissive: trim, emissiveIntensity: 0.8 }));
  pad.position.set(padAt.x, 0.03, padAt.z);
  group.add(pad);
  keep.add(pad);

  const discs: Disc[] = [];
  const dummies: Dummy[] = [];
  let time = 0;

  const dummy = (at: Vector3) => {
    const g = new Group();
    box(g, 0.14, 0.9, 0.14, 0x6b4a2b, 0, 0.45, 0);
    box(g, 0.75, 0.95, 0.55, 0xd8b85a, 0, 1.3, 0);
    box(g, 1.3, 0.18, 0.18, 0x6b4a2b, 0, 1.55, 0);
    box(g, 0.5, 0.5, 0.5, 0xe0c878, 0, 2.05, 0);
    box(g, 0.08, 0.08, 0.02, 0x2a2a2a, -0.12, 2.1, 0.26);
    box(g, 0.08, 0.08, 0.02, 0x2a2a2a, 0.12, 2.1, 0.26);
    g.position.copy(at);
    g.rotation.y = Math.atan2(padAt.x - at.x, padAt.z - at.z);
    group.add(g);
    keep.add(g);
    dummies.push({ obj: g, at, wobble: 0, dir: new Vector3() });
    colliders.push({ kind: "circle", x: at.x, z: at.z, r: DUMMY_R });
  };

  if (range) {
    // A shooting line on the floor, and targets further and further away; two slide side to side.
    if (kind === "archery") box(group, W - 1, 0.02, 0.15, 0xffffff, 0, 0.01, D / 2 - 5.6, { shadow: false });
    else box(group, 10, 0.02, 0.15, 0xffffff, 3.5, 0.01, D / 2 - 5.6, { shadow: false });
    const spots: [number, number, number, number][] = kind === "spear" ? [
      [1.5, 1, 0, 0], [6, -1, 0, 0], [3.5, -4.5, 2.5, 0.8], [0, -8, 0, 0], [4, -10, 3.5, 1.1],
    ] : [
      [-3.5, -1, 0, 0], [3.5, -3, 0, 0], [0, -6, 3.5, 0.9], [-3, -9.5, 0, 0], [3, -10.5, 4, 1.3],
    ];
    for (const [x, z, slide, speed] of spots) {
      const g = new Group();
      // Stand and straw boss.
      box(g, 0.12, DISC_Y, 0.12, 0x6b4a2b, -0.5, DISC_Y / 2, -0.25);
      box(g, 0.12, DISC_Y, 0.12, 0x6b4a2b, 0.5, DISC_Y / 2, -0.25);
      const rings: [number, number][] = [[DISC_R, 0xf2ece0], [DISC_R * 0.75, 0x2a2a2a], [DISC_R * 0.52, 0x3a6ab8], [DISC_R * 0.32, 0xd8434a], [DISC_R * 0.14, 0xffd23f]];
      rings.forEach(([r, c], i) => {
        const m = new Mesh(new CylinderGeometry(r, r, 0.12 + i * 0.01, 24), new MeshStandardMaterial({ color: c, roughness: 0.9 }));
        m.rotation.x = Math.PI / 2;
        m.position.set(0, DISC_Y, i * 0.012);
        m.castShadow = true;
        g.add(m);
      });
      g.position.set(x, 0, z);
      group.add(g);
      keep.add(g);
      discs.push({ obj: g, base: new Vector3(x, 0, z), slide, speed, wobble: 0 });
      if (!slide) colliders.push({ kind: "box", minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.4, maxZ: z + 0.2 });
    }
    // Haystacks along the walls.
    if (kind === "spear") {
      // On the left, close combat: dummies in front of a fence, and spears on the wall.
      for (const [x, z] of [[-6.6, 8.6], [-6.4, 6], [-4, 4.8]]) dummy(new Vector3(x, 0, z));
      box(group, 6.2, 0.14, 0.14, 0x8a6538, -5.9, 0.95, 2.9);
      box(group, 6.2, 0.14, 0.14, 0x8a6538, -5.9, 0.5, 2.9);
      for (const x of [-8.6, -5.9, -3]) box(group, 0.2, 2.9, 0.2, 0x6b4a2b, x, 1.45, 2.9);
      colliders.push({ kind: "box", minX: -9, maxX: -2.8, minZ: 2.7, maxZ: 3.1 });
      const near = sign(t("train.spear.near"), 3.6, "#1a3a4a", "#ffe58a");
      near.position.set(-5.9, 2.5, 3.05);
      group.add(near);
      for (let i = 0; i < 5; i++) {
        box(group, 0.06, 2.6, 0.06, 0x7a5530, -W / 2 + 0.2, 1.4, 5 + i * 0.6);
        box(group, 0.05, 0.4, 0.14, 0xc9d0d8, -W / 2 + 0.2, 2.85, 5 + i * 0.6);
      }
      // On the right, the throwing range.
      for (const x of [6.7, 8.6]) box(group, 0.16, 2.9, 0.16, 0x6b4a2b, x, 1.45, 4.6);
      const far = sign(t("train.spear.far"), 2.4, "#1a3a4a", "#ffe58a");
      far.position.set(7.65, 2.5, 4.72);
      group.add(far);
      colliders.push({ kind: "box", minX: 6.6, maxX: 8.7, minZ: 4.5, maxZ: 4.7 });
    }
    for (const [x, z] of [[-W / 2 + 1, -2], [W / 2 - 1, -7], [-W / 2 + 1, -11]]) box(group, 1.4, 1, 1.2, 0xd8b85a, x, 0.5, z);
  } else {
    // Straw dummies in a half circle round the challenge circle, and weapon racks on the walls.
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (0.15 + 0.175 * i);
      const at = new Vector3(Math.cos(a) * 3.4, 0, 3.2 - Math.sin(a) * 3.4);
      dummy(at);
    }
    for (const x of [-5, -2, 2, 5]) {
      box(group, 2, 0.12, 0.3, 0x6b4a2b, x, 1.8, -D / 2 + 0.3);
      for (const k of [-0.6, 0, 0.6]) box(group, 0.1, 1.2, 0.06, 0xb8c0c8, x + k, 1.9, -D / 2 + 0.4);
    }
  }

  const interactables: Interactable[] = [];
  const talk: Interactable = { x: coachAt.x - 1.1, z: coachAt.z - 0.3, r: 1.2, label: "", action: actions.talk };
  Object.defineProperty(talk, "label", { get: () => t("train.talk") });
  const go: Interactable = { x: padAt.x, z: padAt.z, r: 1.0, label: "", action: actions.start, auto: true };
  Object.defineProperty(go, "label", { get: () => t("train.start") });
  const out: Interactable = { x: 0, z: D / 2 - 0.5, r: 0.9, label: "", action: actions.leave, auto: true };
  Object.defineProperty(out, "label", { get: () => t("prompt.leaveShop") });
  interactables.push(talk, go, out);

  mergeStatic(group, keep);

  const training: Training = {
    // An arrow (or spell) moved from a to b this frame.
    shot(a, b) {
      for (const d of discs) {
        const p = d.obj.position;
        if ((a.z - p.z) * (b.z - p.z) > 0) continue; // did not cross the target's face
        const k = (p.z - a.z) / (b.z - a.z || 1e-6);
        const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
        const off = Math.hypot(x - p.x, y - DISC_Y);
        if (off > DISC_R) continue;
        const ring = off < DISC_R * 0.14 ? 10 : off < DISC_R * 0.32 ? 7 : off < DISC_R * 0.52 ? 5 : off < DISC_R * 0.75 ? 3 : 1;
        const far = Math.max(0, padAt.z - p.z) / 6;
        const points = Math.round(ring * (1 + far * 0.5) * (d.slide ? 1.5 : 1));
        d.wobble = 1;
        actions.score(points, new Vector3(x, y, p.z));
        return true;
      }
      for (const d of dummies) {
        if (Math.hypot(b.x - d.at.x, b.z - d.at.z) < DUMMY_R + 0.2 && b.y < 2.4) {
          d.wobble = 1;
          d.dir.subVectors(d.at, a).setY(0).normalize();
          actions.score(5, b.clone());
          return true;
        }
      }
      return false;
    },
    near: (from, range) => dummies.some((d) => Math.hypot(d.at.x - from.x, d.at.z - from.z) - DUMMY_R < range + 0.6),
    // A sword swing: hit every dummy in reach and in front.
    swing(from, fwd, range, arc, damage) {
      let hit = false;
      for (const d of dummies) {
        const to = new Vector3().subVectors(d.at, from).setY(0);
        const dist = to.length() - DUMMY_R;
        if (dist > range) continue;
        if (dist > 0.5 && to.normalize().dot(fwd) < Math.cos(arc)) continue;
        d.wobble = 1;
        d.dir.copy(to).setY(0).normalize();
        actions.score(kind === "spear" ? 8 : damage, d.at.clone().setY(1.6));
        hit = true;
      }
      return hit;
    },
  };

  return {
    kind: "training",
    get name() {
      return t(`train.${kind}`);
    },
    group, colliders, interactables, training,
    bound: 30,
    spawn: new Vector3(0, 0, D / 2 - 2),
    spawnYaw: Math.PI,
    sky: new Color(wallColor).multiplyScalar(0.15).getHex(),
    fog: [30, 55],
    update(dt, player, camera) {
      time += dt;
      for (const d of discs) {
        d.obj.position.x = d.base.x + Math.sin(time * d.speed) * d.slide;
        d.wobble = Math.max(0, d.wobble - dt * 2.5);
        d.obj.rotation.x = -Math.sin(d.wobble * 18) * 0.12 * d.wobble;
      }
      for (const d of dummies) {
        d.wobble = Math.max(0, d.wobble - dt * 2);
        const tilt = Math.sin(d.wobble * 16) * 0.3 * d.wobble;
        d.obj.rotation.x = d.dir.z * tilt;
        d.obj.rotation.z = -d.dir.x * tilt;
      }
      (pad.material as MeshStandardMaterial).emissiveIntensity = 0.5 + 0.4 * Math.sin(time * 3);
      for (const s of segs) {
        const outside = (camera.x - s.p.x) * s.n.x + (camera.z - s.p.z) * s.n.z > 0.3;
        s.cur += ((outside ? 0.12 : 1) - s.cur) * Math.min(1, dt * 8);
        s.g.scale.y = s.cur;
      }
      for (const n of npcs) n.update(dt, player);
    },
    dispose() {
      for (const n of npcs) n.dispose();
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}
