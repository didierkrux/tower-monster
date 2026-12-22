import { AdditiveBlending, BoxGeometry, Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, Vector3 } from "three";
import type { Frame } from "../meebits";
import { bendLeg, LEFT_ARM, LEFT_LEG, RIGHT_ARM, RIGHT_LEG, smooth, swingArm, tumble } from "./player";

// Dying, for the player and for teammates: thrown on their back, a little bounce, then their soul floats away.

/** Seconds in the air, and until the message comes up. */
const FLIGHT = 0.7;
export const DEATH_TIME = 3.2;
const SOUL_FROM = 1.15, SOUL_TIME = 2.6;

const step = (t: number, from: number, to: number) => smooth(MathUtils.clamp((t - from) / (to - from), 0, 1));

/** Where the body is `t` seconds after the last blow. `o` stands on the ground, facing `yaw`. */
export function collapse(o: Object3D, yaw: number, t: number, height: number): void {
  const waist = height * 0.5, down = step(t, 0.05, FLIGHT);
  tumble(o, yaw, -down * Math.PI * 0.5, waist);
  // `tumble` leaves the waist where it was: bring it down to the back's thickness, after a leap and with a bounce.
  o.position.y -= down * (waist - 0.2);
  const air = MathUtils.clamp(t / FLIGHT, 0, 1), bounce = MathUtils.clamp((t - FLIGHT) / 0.32, 0, 1);
  o.position.y += Math.sin(air * Math.PI) * 0.75 + Math.sin(bounce * Math.PI) * 0.16;
}

/** Arms and legs: flung forward in the air, then limp on the ground, one knee up. */
export function limp(f: Frame, t: number): void {
  const w = step(t, 0, 0.18), rest = step(t, FLIGHT - 0.1, FLIGHT + 0.35);
  swingArm(f, RIGHT_ARM, MathUtils.lerp(-1.5, -2.75, rest), w);
  swingArm(f, LEFT_ARM, MathUtils.lerp(-1.3, -0.25, rest), w);
  bendLeg(f, RIGHT_LEG, MathUtils.lerp(-0.9, -0.75, rest), MathUtils.lerp(0.7, 1.35, rest), true, w);
  bendLeg(f, LEFT_LEG, MathUtils.lerp(-0.7, 0, rest), MathUtils.lerp(0.5, 0, rest), true, w);
}

const CUBE = new BoxGeometry(1, 1, 1);

/** A small friendly ghost, with a halo and wings, that rises from the body and fades. */
export class Soul {
  readonly object = new Group();
  private readonly white = new MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, depthWrite: false });
  private readonly dark = new MeshBasicMaterial({ color: 0x2a2440, transparent: true, depthWrite: false });
  private readonly gold = new MeshBasicMaterial({ color: 0xffd23f, transparent: true, depthWrite: false, blending: AdditiveBlending });
  private readonly wings: Group[] = [];
  private readonly tail: Mesh[] = [];

  constructor(parent: Object3D) {
    const part = (m: MeshBasicMaterial, w: number, h: number, d: number, x: number, y: number, z: number, to: Object3D = this.object) => {
      const mesh = new Mesh(CUBE, m);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, y, z);
      to.add(mesh);
      return mesh;
    };
    part(this.white, 0.5, 0.52, 0.36, 0, 0.42, 0);
    for (const x of [-0.17, 0, 0.17]) this.tail.push(part(this.white, 0.15, 0.2, 0.34, x, 0.06, 0));
    for (const x of [-0.12, 0.12]) part(this.dark, 0.08, 0.13, 0.02, x, 0.48, 0.19);
    part(this.dark, 0.1, 0.05, 0.02, 0, 0.32, 0.19);
    for (const [w, d, x, z] of [[0.42, 0.06, 0, 0.18], [0.42, 0.06, 0, -0.18], [0.06, 0.3, 0.18, 0], [0.06, 0.3, -0.18, 0]]) part(this.gold, w, 0.05, d, x, 0.88, z);
    for (const side of [-1, 1]) {
      const wing = new Group();
      wing.position.set(side * 0.25, 0.5, -0.1);
      part(this.white, 0.3, 0.2, 0.05, side * 0.16, 0.04, 0, wing);
      part(this.white, 0.18, 0.14, 0.05, side * 0.36, 0.13, 0, wing);
      this.wings.push(wing);
      this.object.add(wing);
    }
    this.object.visible = false;
    parent.add(this.object);
  }

  /** `t`: seconds since dying; `body`: where it lies; `camera`: the ghost looks that way. */
  update(t: number, body: Vector3, camera: Vector3): void {
    const k = (t - SOUL_FROM) / SOUL_TIME;
    this.object.visible = k > 0 && k < 1;
    if (!this.object.visible) return;
    const s = t - SOUL_FROM;
    this.object.position.set(body.x + Math.sin(s * 2.6) * 0.18 * Math.min(1, s), body.y + 0.2 + 2.5 * smooth(k), body.z);
    this.object.rotation.y = Math.atan2(camera.x - body.x, camera.z - body.z) + Math.sin(s * 1.7) * 0.25;
    this.object.scale.setScalar(Math.min(1, 0.3 + s * 1.6));
    this.wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(s * 13) * 0.55));
    this.tail.forEach((m, i) => (m.position.y = 0.06 + Math.sin(s * 7 + i * 1.4) * 0.035));
    const fade = Math.min(1, s * 3) * Math.min(1, (1 - k) * 3);
    this.white.opacity = 0.82 * fade;
    this.dark.opacity = this.gold.opacity = fade;
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const m of [this.white, this.dark, this.gold]) m.dispose();
  }
}
