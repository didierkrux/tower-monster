import { BufferAttribute, BufferGeometry, Group, MeshStandardMaterial, Object3D, Points, PointsMaterial, Vector3 } from "three";
import type { MeebitRig } from "../meebits";
import { box, vary } from "./voxel";

// Seasons dress up the village and the tower's hall by themselves, by the date. To add one (Halloween...),
// give it its dates in seasonOf() and its scenery where the village and the hall ask for the season.

export type Season = "christmas";

/** The season on a date, if there is something to celebrate. */
export function seasonOf(d: Date): Season | null {
  const m = d.getMonth() + 1, day = d.getDate();
  if (m === 12 || (m === 1 && day <= 6)) return "christmas";
  return null;
}

/** Today's season. (?season=christmas or ?season=none in the address shows another one, to try it.) */
export function currentSeason(): Season | null {
  const asked = new URLSearchParams(location.search).get("season");
  if (asked === "christmas") return asked;
  return asked ? null : seasonOf(new Date());
}

// ---- Christmas --------------------------------------------------------------------------------

const SNOW = 0xf7fbff;
const RED = 0xd8232f, GREEN = 0x1f8a3f, GOLD = 0xffc93a, BLUE = 0x3a7ae0, WHITE = 0xffffff;

/** Coloured bulbs that glow in turn. One set per place: update() makes them twinkle. */
export class FairyLights {
  readonly mats = [0xff3a3a, 0x3adf5a, 0xffd23a, 0x4a9aff].map((c) => new MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.2, roughness: 0.4 }));
  private t = 0;

  update(dt: number): void {
    this.t += dt;
    this.mats.forEach((m, i) => (m.emissiveIntensity = 0.7 + 1.5 * Math.max(0, Math.sin(this.t * 2.2 + (i * Math.PI) / 2))));
  }

  /** A string of bulbs from a to b, hanging a little in the middle. */
  string(parent: Object3D, a: Vector3, b: Vector3, n: number, sag = 0.25, size = 0.13): void {
    for (let i = 0; i <= n; i++) {
      const k = i / n, p = new Vector3().lerpVectors(a, b, k);
      box(parent, size, size, size, 0, p.x, p.y - Math.sin(k * Math.PI) * sag, p.z, { material: this.mats[i % 4], shadow: false });
    }
  }
}

/** A fir with snow on every tier. */
export function fir(parent: Object3D, x: number, z: number, s: number, rand: () => number, y = 0): void {
  const green = vary(0x2f6e3a, 0.25, rand);
  box(parent, 0.4 * s, 0.9 * s, 0.4 * s, 0x5a3b22, x, y + 0.45 * s, z);
  [2.4, 1.85, 1.3, 0.75].forEach((w, i) => {
    const h = y + (1.05 + i * 0.75) * s;
    box(parent, w * s, 0.55 * s, w * s, green, x, h, z);
    box(parent, w * 0.94 * s, 0.14 * s, w * 0.94 * s, SNOW, x, h + 0.32 * s, z);
  });
}

/** A tree that lost its leaves, with snow lying along its branches. */
export function bareTree(parent: Object3D, x: number, z: number, s: number, rand: () => number): void {
  const bark = vary(0x5e4633, 0.25, rand);
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = rand() * Math.PI;
  g.scale.setScalar(s);
  parent.add(g);
  box(g, 0.42, 2.2, 0.42, bark, 0, 1.1, 0);
  box(g, 0.28, 1.5, 0.28, bark, 0.04, 2.9, 0);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const b = new Group();
    const len = 1.5 - i * 0.12 + rand() * 0.3;
    b.position.set(0, 1.5 + i * 0.32, 0);
    b.rotation.set(0, i * 2.4 + rand() * 0.5, 0.45 + rand() * 0.35, "YXZ");
    box(b, len, 0.16, 0.16, bark, len / 2, 0, 0);
    box(b, len * 0.9, 0.09, 0.2, SNOW, len / 2 + 0.05, 0.12, 0);
    const twig = new Group();
    twig.position.set(len * 0.6, 0.05, 0);
    twig.rotation.set(0, i % 2 ? 0.8 : -0.8, 0.4, "YXZ");
    box(twig, 0.65, 0.1, 0.1, bark, 0.32, 0, 0);
    box(twig, 0.58, 0.07, 0.13, SNOW, 0.34, 0.08, 0);
    b.add(twig);
    g.add(b);
  }
  box(g, 0.34, 0.12, 0.34, SNOW, 0.04, 3.7, 0);
  box(g, 1.5, 0.14, 1.4, SNOW, 0, 0.07, 0, { shadow: false }); // drift at its foot
}

/** A decorated Christmas tree with a star, `s` times 4 m tall, and presents round it. */
export function christmasTree(parent: Object3D, x: number, z: number, s: number, lights: FairyLights, rand: () => number): void {
  const g = new Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(s);
  parent.add(g);
  fir(g, 0, 0, 1, rand);
  [2.4, 1.85, 1.3, 0.75].forEach((w, i) => {
    const y = 0.8 + i * 0.75, half = w / 2 + 0.05;
    for (let side = 0; side < 4; side++) {
      const a = (side * Math.PI) / 2, c = Math.cos(a), n = Math.sin(a);
      const count = 4 - i;
      for (let k = 0; k < count; k++) {
        const u = count === 1 ? 0 : (k / (count - 1) - 0.5) * w * 0.85;
        const bx = n * half + c * u, bz = c * half - n * u;
        const ball = [RED, GOLD, BLUE][(k + i + side) % 3];
        if ((k + side) % 2) box(g, 0.17, 0.17, 0.17, 0, bx, y + 0.08, bz, { material: lights.mats[(k + i * 2 + side) % 4], shadow: false });
        else box(g, 0.24, 0.24, 0.24, ball, bx, y, bz, { emissive: ball, glow: 0.35 });
      }
    }
  });
  // Star.
  const star = { emissive: 0xffc020, glow: 1.6, shadow: false };
  box(g, 0.16, 0.62, 0.12, GOLD, 0, 4.0, 0, star);
  box(g, 0.62, 0.16, 0.12, GOLD, 0, 4.04, 0, star);
  box(g, 0.34, 0.34, 0.14, GOLD, 0, 4.02, 0, star);
  const wraps: [number, number][] = [[RED, WHITE], [GREEN, GOLD], [BLUE, WHITE], [GOLD, RED], [0x9b5bd8, WHITE], [WHITE, RED]];
  wraps.forEach(([paper, ribbon], i) => {
    const a = (i / wraps.length) * Math.PI * 2 + 0.4, r = 1.35 + rand() * 0.2;
    present(g, Math.sin(a) * r, Math.cos(a) * r, 0.36 + rand() * 0.2, paper, ribbon);
  });
}

export function present(parent: Object3D, x: number, z: number, size: number, paper: number, ribbon: number, y = 0): void {
  box(parent, size, size * 0.8, size, paper, x, y + size * 0.4, z);
  box(parent, size * 1.03, size * 0.82, size * 0.2, ribbon, x, y + size * 0.41, z);
  box(parent, size * 0.2, size * 0.83, size * 1.03, ribbon, x, y + size * 0.415, z);
  box(parent, size * 0.45, size * 0.16, size * 0.2, ribbon, x, y + size * 0.9, z);
}

export function snowman(parent: Object3D, x: number, z: number, yaw: number): void {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  parent.add(g);
  box(g, 1.0, 0.8, 1.0, SNOW, 0, 0.4, 0);
  box(g, 0.76, 0.65, 0.76, SNOW, 0, 1.1, 0);
  box(g, 0.56, 0.52, 0.56, SNOW, 0, 1.68, 0);
  for (const ex of [-0.13, 0.13]) box(g, 0.08, 0.1, 0.04, 0x1d1a26, ex, 1.76, 0.29, { shadow: false });
  box(g, 0.1, 0.1, 0.34, 0xf08a2a, 0, 1.64, 0.42);
  for (const by of [0.95, 1.2]) box(g, 0.09, 0.09, 0.04, 0x1d1a26, 0, by, 0.39, { shadow: false });
  box(g, 0.66, 0.14, 0.66, RED, 0, 1.4, 0); // scarf
  box(g, 0.16, 0.42, 0.08, RED, 0.2, 1.2, 0.4);
  for (const s of [-1, 1]) box(g, 0.7, 0.07, 0.07, 0x5a3b22, s * 0.65, 1.25, 0).rotation.z = s * 0.5;
  box(g, 0.76, 0.07, 0.76, 0x1d1a26, 0, 1.97, 0);
  box(g, 0.5, 0.4, 0.5, 0x1d1a26, 0, 2.18, 0);
  box(g, 0.52, 0.09, 0.52, RED, 0, 2.05, 0);
}

/** Santa's sleigh full of presents and a reindeer pulling it towards +Z. About 1.8 x 5 m. */
export function sleigh(parent: Object3D, x: number, z: number, yaw: number): void {
  const g = new Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  parent.add(g);
  for (const s of [-0.6, 0.6]) {
    box(g, 0.1, 0.1, 2.7, GOLD, s, 0.08, -1);
    box(g, 0.1, 0.5, 0.1, GOLD, s, 0.3, 0.35);
    for (const p of [-1.7, -0.5]) box(g, 0.08, 0.35, 0.08, GOLD, s, 0.28, p);
  }
  box(g, 1.4, 0.16, 2.2, RED, 0, 0.5, -1.1);
  for (const s of [-0.7, 0.7]) box(g, 0.12, 0.6, 2.2, RED, s, 0.8, -1.1);
  box(g, 1.5, 0.95, 0.14, RED, 0, 0.95, -2.2);
  box(g, 1.5, 0.5, 0.14, RED, 0, 0.75, 0);
  for (const s of [-0.7, 0.7]) box(g, 0.16, 0.08, 2.3, GOLD, s, 1.12, -1.1);
  box(g, 0.9, 0.9, 0.8, 0x7a4a2a, 0, 1.0, -1.6); // the sack
  present(g, -0.3, -0.7, 0.45, GREEN, GOLD, 0.58);
  present(g, 0.3, -0.6, 0.4, BLUE, WHITE, 0.58);
  present(g, 0.05, -1.55, 0.4, GOLD, RED, 1.45);
  // Reindeer.
  const fur = 0x8a5a36;
  box(g, 0.55, 0.6, 1.2, fur, 0, 1.05, 1.7);
  for (const lx of [-0.18, 0.18]) for (const lz of [1.25, 2.15]) box(g, 0.14, 0.8, 0.14, 0x6b4428, lx, 0.4, lz);
  box(g, 0.32, 0.6, 0.3, fur, 0, 1.5, 2.3);
  box(g, 0.4, 0.4, 0.6, fur, 0, 1.85, 2.5);
  box(g, 0.16, 0.16, 0.12, 0xff2a2a, 0, 1.85, 2.85, { emissive: 0xff2020, glow: 2, shadow: false });
  for (const s of [-1, 1]) {
    box(g, 0.05, 0.08, 0.04, 0x1d1a26, s * 0.2, 1.95, 2.62, { shadow: false });
    box(g, 0.07, 0.5, 0.07, 0xc8a878, s * 0.16, 2.25, 2.35);
    box(g, 0.3, 0.07, 0.07, 0xc8a878, s * 0.3, 2.35, 2.35);
    box(g, 0.07, 0.25, 0.07, 0xc8a878, s * 0.43, 2.48, 2.35);
    box(g, 0.03, 0.03, 1.4, 0x3a2a1a, s * 0.3, 1.0, 0.75, { shadow: false }); // reins
  }
  box(g, 0.59, 0.16, 0.2, RED, 0, 1.1, 1.4);
}

// ---- Clothes (attached to a Meebit's bones; offsets measured on the T-pose, like gear.ts) ------------

function santaHat(): Group {
  const g = new Group();
  box(g, 0.62, 0.13, 0.62, WHITE, 0, 0.5, 0);
  box(g, 0.54, 0.2, 0.54, RED, 0, 0.66, 0);
  box(g, 0.38, 0.18, 0.4, RED, 0.04, 0.84, 0);
  box(g, 0.24, 0.14, 0.24, RED, 0.14, 0.98, 0);
  box(g, 0.16, 0.16, 0.16, WHITE, 0.29, 0.96, 0);
  return g;
}

export function wearSantaHat(rig: MeebitRig): void {
  rig.attach(santaHat(), "head", new Vector3(0, 0, 0.02));
}

/** The whole outfit: hat, beard, red coat with white fur, belt. */
export function dressAsSanta(rig: MeebitRig): void {
  wearSantaHat(rig);
  const beard = new Group();
  box(beard, 0.46, 0.2, 0.1, WHITE, 0, 0.08, 0.27);
  box(beard, 0.34, 0.16, 0.1, WHITE, 0, -0.08, 0.27);
  box(beard, 0.18, 0.1, 0.08, WHITE, 0, -0.19, 0.27);
  rig.attach(beard, "head", new Vector3(0, 0, 0.02));
  const coat = new Group();
  box(coat, 0.52, 0.5, 0.4, RED, 0, 0.05, 0);
  box(coat, 0.1, 0.5, 0.42, WHITE, 0, 0.05, 0.005);
  box(coat, 0.54, 0.1, 0.42, 0x1d1a26, 0, -0.17, 0);
  box(coat, 0.16, 0.14, 0.44, GOLD, 0, -0.17, 0.005);
  rig.attach(coat, "spine_03");
  const skirt = new Group();
  box(skirt, 0.53, 0.2, 0.41, RED, 0, -0.02, 0);
  box(skirt, 0.56, 0.08, 0.44, WHITE, 0, -0.14, 0);
  rig.attach(skirt, "pelvis");
  for (const [side, s] of [["l", 1], ["r", -1]] as const) {
    const up = new Group(), low = new Group();
    box(up, 0.24, 0.19, 0.19, RED, s * 0.1, 0, 0);
    rig.attach(up, `upperarm_${side}`);
    box(low, 0.18, 0.19, 0.19, RED, s * 0.06, 0, 0);
    box(low, 0.07, 0.21, 0.21, WHITE, s * 0.17, 0, 0);
    rig.attach(low, `lowerarm_${side}`);
  }
}

// ---- Falling snow ------------------------------------------------------------------------------

/** Snowflakes falling in a box that follows the player. */
export class Snowfall {
  private static readonly SPAN = 36;
  private static readonly TOP = 16;
  private readonly geo = new BufferGeometry();
  private readonly mat = new PointsMaterial({ color: 0xffffff, size: 0.13, transparent: true, opacity: 0.9, depthWrite: false });
  private readonly points: Points;
  private readonly drift: Float32Array;
  private t = 0;

  constructor(parent: Object3D, private readonly n = matchMedia("(pointer: coarse)").matches ? 350 : 900) {
    const pos = new Float32Array(n * 3);
    this.drift = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * Snowfall.SPAN;
      pos[i * 3 + 1] = Math.random() * Snowfall.TOP;
      pos[i * 3 + 2] = (Math.random() - 0.5) * Snowfall.SPAN;
      this.drift[i] = Math.random() * 6.28;
    }
    this.geo.setAttribute("position", new BufferAttribute(pos, 3));
    this.points = new Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    parent.add(this.points);
  }

  update(dt: number, around: Vector3): void {
    this.t += dt;
    const p = this.geo.attributes.position as BufferAttribute, a = p.array as Float32Array, S = Snowfall.SPAN;
    for (let i = 0; i < this.n; i++) {
      const j = i * 3, d = this.drift[i];
      a[j] += Math.sin(this.t + d) * 0.35 * dt;
      a[j + 1] -= (1.1 + (d % 1) * 0.8) * dt;
      a[j + 2] += Math.cos(this.t * 0.7 + d) * 0.25 * dt;
      if (a[j + 1] < 0) a[j + 1] += Snowfall.TOP;
      // Stay round the player: a flake left behind comes back on the other side.
      a[j] -= Math.round((a[j] - around.x) / S) * S;
      a[j + 2] -= Math.round((a[j + 2] - around.z) / S) * S;
    }
    p.needsUpdate = true;
  }

  dispose(): void {
    this.points.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}
