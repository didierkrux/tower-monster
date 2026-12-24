// Roller skates, bike and skateboard for the ring races: the models, and how a Meebit stands on them.
// Used for the player, for the other players and for the aliens.

import { disposeMerged, mergeStatic } from "./merge";
import { CylinderGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3 } from "three";
import type { Frame, Meebit } from "../meebits";
import { bendLeg, LEFT_ARM, LEFT_LEG, RIGHT_ARM, RIGHT_LEG, swingArm } from "./player";
import type { RideKind } from "./race";
import { box, keepMaterial } from "./voxel";

const DARK = 0x231d33, METAL = 0xd8d4e8, TEAL = 0x3affd8, PINK = 0xff7ad8, GOLD = 0xffb52e;
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), q = new Quaternion();
/** How far the feet are lifted, and how much a skateboarder stands sideways. */
const LIFT: Record<RideKind, number> = { rollers: 0.13, bike: 0.2, skate: 0.2 }, SIDEWAYS = 1.05;

const rubber = keepMaterial(new MeshStandardMaterial({ color: DARK, roughness: 0.9 }));
const tyre = new CylinderGeometry(0.36, 0.36, 0.09, 18);
keepMaterial(tyre);

/** A bike wheel: tyre, rim and spokes, turning about its x axis. */
function wheel(): Group {
  const g = new Group(), t = new Mesh(tyre, rubber);
  t.rotation.z = Math.PI / 2;
  t.castShadow = true;
  g.add(t);
  for (let i = 0; i < 3; i++) box(g, 0.11, 0.54, 0.07, METAL, 0, 0, 0, { shadow: false }).rotation.x = (i / 3) * Math.PI;
  box(g, 0.14, 0.12, 0.12, PINK, 0, 0, 0, { shadow: false });
  return g;
}

/** What stays under the rider, facing +Z, wheels on the ground at y = 0. */
function model(kind: RideKind): { body: Group; wheels: Object3D[] } {
  const g = new Group(), wheels: Object3D[] = [];
  if (kind === "bike") {
    const bar = (y: number, z: number, len: number, tilt: number, c = TEAL, w = 0.08) => (box(g, w, len, w, c, 0, y, z).rotation.x = tilt);
    bar(0.72, 0.02, 0.62, 1.42);          // top tube
    bar(0.52, 0.16, 0.6, 0.72);           // down tube
    bar(0.6, -0.23, 0.55, -0.22);         // seat tube
    bar(0.35, -0.3, 0.46, 1.62);          // to the back wheel
    bar(0.62, 0.49, 0.66, -0.3);          // fork
    box(g, 0.2, 0.08, 0.3, DARK, 0, 0.88, -0.3);
    box(g, 0.6, 0.06, 0.06, DARK, 0, 1.0, 0.36);
    for (const s of [-1, 1]) box(g, 0.13, 0.08, 0.09, PINK, s * 0.3, 1.0, 0.35);
    box(g, 0.14, 0.12, 0.08, GOLD, 0, 0.9, 0.45, { emissive: GOLD, glow: 1.5 });
    box(g, 0.1, 0.08, 0.06, PINK, 0, 0.76, -0.48, { emissive: PINK, glow: 1.5 });
    mergeStatic(g);
    for (const z of [0.6, -0.55]) {
      const w = wheel();
      w.position.set(0, 0.36, z);
      g.add(w);
      wheels.push(w);
    }
  } else if (kind === "skate") {
    box(g, 0.36, 0.06, 0.92, 0x7a4ad8, 0, 0.16, 0);
    box(g, 0.3, 0.02, 0.84, DARK, 0, 0.2, 0);
    for (const s of [-1, 1]) {
      box(g, 0.36, 0.06, 0.2, PINK, 0, 0.2, s * 0.53).rotation.x = -s * 0.45;
      box(g, 0.3, 0.05, 0.08, METAL, 0, 0.1, s * 0.32);
      for (const x of [-1, 1]) box(g, 0.08, 0.13, 0.13, TEAL, x * 0.16, 0.065, s * 0.32, { emissive: TEAL, glow: 0.8 });
    }
    mergeStatic(g);
  }
  return { body: g, wheels };
}

/** One roller skate, to hang from a foot. */
function rollerSkate(): Group {
  const g = new Group();
  box(g, 0.17, 0.13, 0.33, 0xf4f0ff, 0, 0.0, 0.04);
  box(g, 0.175, 0.05, 0.34, PINK, 0, -0.06, 0.04);
  for (const z of [-0.08, 0.16]) for (const x of [-1, 1]) box(g, 0.05, 0.09, 0.09, TEAL, x * 0.06, -0.12, z, { emissive: TEAL, glow: 0.8 });
  mergeStatic(g);
  return g;
}

/** Turn a limb sideways, on top of where it is. */
function spread(f: Frame, chain: number[], angle: number): void {
  q.setFromAxisAngle(Z, angle);
  for (const i of chain) f.rot[i].premultiply(q);
}
/** Bend the back (spine to head) forward; `head`: how much of it the head follows. */
function bow(f: Frame, angle: number, head = 0.3): void {
  q.setFromAxisAngle(X, angle);
  for (let i = 1; i <= 7; i++) f.rot[i].premultiply(q);
  q.setFromAxisAngle(X, angle * head);
  f.rot[8].premultiply(q);
}

/** A Meebit on wheels. */
export class Ride {
  /** metres between the ground and the Meebit's feet */
  readonly lift: number;
  /** turn of the body away from the way it goes */
  readonly turn: number;
  private readonly body: Group;
  private readonly wheels: Object3D[];
  private readonly shoes: Object3D[] = [];
  private phase = 0;
  private lean = 0;
  private air = 0;
  /** seconds since the last shove, and which way */
  private pushT = 9;
  private pushWay = 1;

  constructor(private readonly meebit: Meebit, readonly kind: RideKind) {
    this.lift = LIFT[kind];
    this.turn = kind === "skate" ? SIDEWAYS : 0;
    ({ body: this.body, wheels: this.wheels } = model(kind));
    this.body.position.y = -this.lift;
    this.body.rotation.y = -this.turn;
    meebit.object.add(this.body);
    if (kind === "rollers") for (const b of ["foot_l", "foot_r"]) {
      const shoe = rollerSkate();
      meebit.rig.attach(shoe, b, new Vector3(0, -0.03, 0.02));
      this.shoes.push(shoe);
    }
  }

  /** An arm shoots out to the right (1) or the left (-1). */
  shove(way: number): void {
    this.pushT = 0;
    this.pushWay = way;
  }

  /** `lean` -1..1, `air` metres off the ground. */
  update(dt: number, speed: number, lean: number, air: number): void {
    this.pushT += dt;
    this.phase += dt * (this.kind === "bike" ? Math.min(speed, 16) * 0.62 : 4.2 * Math.min(1, speed / 8));
    this.lean = lean;
    this.air += ((air > 0.05 ? 1 : 0) - this.air) * Math.min(1, dt * 12);
    for (const w of this.wheels) w.rotation.x += (speed * dt) / 0.36;
  }

  /** The Meebit's pose, over its standing motion. */
  pose(f: Frame): void {
    this.stand(f);
    if (this.pushT > 0.5) return;
    // Out at once, back more slowly; both arms for a good shove.
    const w = Math.min(1, this.pushT / 0.08) * Math.min(1, (0.5 - this.pushT) / 0.25), near = this.pushWay > 0 ? RIGHT_ARM : LEFT_ARM;
    swingArm(f, near, -1.45, w);
    q.setFromAxisAngle(new Vector3(0, 1, 0), -this.pushWay * 1.3 * w);
    for (const i of near) f.rot[i].premultiply(q);
  }

  private stand(f: Frame): void {
    const s = Math.sin(this.phase), c = Math.cos(this.phase), k = this.meebit.height / 1.7, a = this.air;
    if (this.kind === "bike") {
      bow(f, 0.42);
      bendLeg(f, LEFT_LEG, -0.95 - 0.38 * s, 1.15 + 0.4 * c, false, 1);
      bendLeg(f, RIGHT_LEG, -0.95 + 0.38 * s, 1.15 - 0.4 * c, false, 1);
      swingArm(f, LEFT_ARM, -1.05, 1);
      swingArm(f, RIGHT_ARM, -1.05, 1);
    } else if (this.kind === "rollers") {
      // Long pushes, one leg after the other.
      const w = 1 - a;
      bow(f, 0.38);
      f.pelvis.y -= (0.12 + a * 0.05) * k;
      bendLeg(f, LEFT_LEG, MathUtils.lerp(-0.55 + 0.5 * s, -1.1, a), MathUtils.lerp(0.95 + 0.25 * s, 1.7, a), true, 1);
      bendLeg(f, RIGHT_LEG, MathUtils.lerp(-0.55 - 0.5 * s, -1.0, a), MathUtils.lerp(0.95 - 0.25 * s, 1.6, a), true, 1);
      spread(f, LEFT_LEG, 0.12 + Math.max(0, s) * 0.32 * w);
      spread(f, RIGHT_LEG, -0.12 - Math.max(0, -s) * 0.32 * w);
      swingArm(f, LEFT_ARM, -0.3 - 0.9 * s * w - a * 1.6, 1);
      swingArm(f, RIGHT_ARM, -0.3 + 0.9 * s * w - a * 1.6, 1);
    } else {
      // Sideways on the board, knees bent, arms out for balance.
      f.pelvis.y -= (0.17 + a * 0.12) * k;
      bendLeg(f, LEFT_LEG, -0.5 - a * 0.35, 0.95 + a * 0.6, false, 1);
      bendLeg(f, RIGHT_LEG, -0.5 - a * 0.35, 0.95 + a * 0.6, false, 1);
      spread(f, LEFT_LEG, 0.34);
      spread(f, RIGHT_LEG, -0.34);
      spread(f, LEFT_ARM, 0.95 + this.lean * 0.35 + 0.08 * s + a * 0.5);
      spread(f, RIGHT_ARM, -0.95 + this.lean * 0.35 - 0.08 * s - a * 0.5);
      // Look where the board goes.
      q.setFromAxisAngle(new Vector3(0, 1, 0), -0.75);
      f.rot[8].premultiply(q);
    }
  }

  dispose(): void {
    for (const o of [this.body, ...this.shoes]) {
      o.removeFromParent();
      disposeMerged(o);
    }
  }
}

/** The bare model, under an alien. */
export function rideModel(kind: RideKind): Group {
  const { body } = model(kind);
  if (kind === "rollers") for (const s of [-1, 1]) {
    const shoe = rollerSkate();
    shoe.position.set(s * 0.12, 0.165, 0);
    body.add(shoe);
  }
  return body;
}
/** How high an alien stands on it. */
export const alienLift = (kind: RideKind): number => ({ rollers: 0.18, bike: 0.72, skate: 0.21 })[kind];
