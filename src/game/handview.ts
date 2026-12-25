import { Group, MathUtils, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import type { WeaponDef } from "./catalog";
import { look } from "./look";
import { box, keepMaterial } from "./voxel";
import { buildWeapon } from "./weapons";
import type { Player } from "./player";

// What you see of yourself in first person: a gloved hand and your weapon, placed in front of the
// camera with movements of their own. (The real body bends and leans as it runs: seen from inside,
// that puts hair, chest and blade across the view.)

/** Built small and held close, so it looks the right size but doesn't poke into walls. */
const SCALE = 0.42;

interface Hold {
  pos: [number, number, number];
  /** tilt up from pointing forward, turn, roll (radians) */
  rot: [number, number, number];
}
const HOLD: Record<WeaponDef["style"], Hold> = {
  sword: { pos: [0.42, -0.42, -0.82], rot: [0.95, 0.12, 0.28] },
  crystal: { pos: [0.42, -0.42, -0.82], rot: [0.95, 0.12, 0.28] },
  earth: { pos: [0.42, -0.42, -0.86], rot: [0.95, 0.12, 0.28] },
  axe: { pos: [0.44, -0.46, -0.85], rot: [0.95, 0.1, 0.22] },
  hammer: { pos: [0.46, -0.5, -0.9], rot: [0.9, 0.1, 0.2] },
  spear: { pos: [0.42, -0.4, -0.5], rot: [0.22, 0.12, 0.1] },
  bow: { pos: [0.3, -0.16, -0.95], rot: [Math.PI / 2, 0.25, -0.18] },
};

const smooth = (t: number) => {
  t = MathUtils.clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

export class HandView {
  private readonly root = new Group();
  private readonly right = new Group();
  private readonly left = new Group();
  private readonly spark: Mesh;
  private readonly sparkMat = keepMaterial(new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 }));
  private weapon: WeaponDef | null = null;
  private place = "earth";
  private walk = 0;
  private walkW = 0;
  private readonly last = new Vector3();
  private lastYaw = 0;
  private lastPitch = 0;
  private awayW = 0;
  private swayX = 0;
  private swayY = 0;

  constructor(scene: Scene) {
    this.root.visible = false;
    this.root.add(this.right, this.left);
    this.root.scale.setScalar(SCALE);
    scene.add(this.root);
    // Left hand: only comes up to cast a spell.
    glove(this.left);
    this.spark = box(this.left, 0.16, 0.16, 0.16, 0xffffff, 0, 0.08, -0.26, { shadow: false, material: this.sparkMat });
    this.left.visible = false;
  }

  hide(): void {
    this.root.visible = false;
  }

  /** How much the head bobs (metres), to add to the eye's height. */
  get bob(): number {
    return Math.sin(this.walk * 2) * 0.016 * this.walkW;
  }

  update(dt: number, p: Player, w: WeaponDef, spellColor: number, cam: PerspectiveCamera, pitch: number): void {
    if (w !== this.weapon || look() !== this.place) {
      this.weapon = w;
      this.place = look();
      this.right.clear();
      const held = buildWeapon(w);
      if (w.style === "bow") held.rotation.z = Math.PI; // the belly away from the archer
      this.right.add(held);
      const hand = new Group();
      glove(hand);
      // The forearm comes back towards you, whatever way the weapon points.
      if (w.style === "bow") hand.rotation.x = -2.2;
      else hand.rotation.set(-HOLD[w.style].rot[0] * 0.55, Math.PI, 0, "YXZ");
      this.right.add(hand);
      this.right.traverse((o) => ((o as Mesh).castShadow = false));
    }
    if (!this.root.visible) {
      this.root.visible = true;
      this.last.copy(p.position);
      this.lastYaw = p.yaw;
      this.lastPitch = pitch;
    }

    // Steps: a gentle figure of eight, only while moving on the ground.
    const moved = Math.min(0.5, Math.hypot(p.position.x - this.last.x, p.position.z - this.last.z));
    this.last.copy(p.position);
    this.walk += moved * 1.9;
    const speed = dt > 0 ? moved / dt : 0;
    this.walkW += (MathUtils.clamp(speed / 4, 0, 1) * (p.inAir ? 0 : 1) - this.walkW) * Math.min(1, dt * 8);
    // Turning: the weapon trails a little behind the eyes.
    const turn = MathUtils.euclideanModulo(p.yaw - this.lastYaw + Math.PI, Math.PI * 2) - Math.PI;
    this.swayX = MathUtils.clamp(this.swayX + turn * 0.25, -0.09, 0.09) * Math.exp(-dt * 9);
    this.swayY = MathUtils.clamp(this.swayY - (pitch - this.lastPitch) * 0.25, -0.07, 0.07) * Math.exp(-dt * 9);
    this.lastYaw = p.yaw;
    this.lastPitch = pitch;

    const h = HOLD[w.style];
    let [x, y, z] = h.pos;
    let [tilt, yaw, roll] = h.rot;
    x += Math.sin(this.walk) * 0.03 * this.walkW + this.swayX;
    y += -Math.abs(Math.cos(this.walk)) * 0.035 * this.walkW + this.swayY + (p.inAir ? 0.03 : 0);

    const a = p.attackProgress;
    if (a >= 0) {
      if (w.style === "bow") {
        const pull = a < 0.45 ? smooth(a / 0.45) : 1 - smooth((a - 0.45) / 0.12);
        z += 0.12 * pull;
        x -= 0.1 * pull;
      } else if (w.style === "spear") {
        const back = a < 0.35 ? smooth(a / 0.35) : 1 - smooth((a - 0.35) / 0.12);
        const out = a < 0.35 ? 0 : a < 0.5 ? smooth((a - 0.35) / 0.15) : 1 - smooth((a - 0.5) / 0.5);
        z += 0.2 * back - 0.55 * out;
        x -= 0.2 * out;
      } else {
        // Up and back over the shoulder, then a cut down across the view.
        const up = a < 0.35 ? smooth(a / 0.35) : 1 - smooth((a - 0.35) / 0.2);
        const cut = a < 0.35 ? 0 : a < 0.55 ? smooth((a - 0.35) / 0.2) : 1 - smooth((a - 0.55) / 0.45);
        tilt += 0.75 * up - 1.25 * cut;
        roll += 0.25 * up + 0.75 * cut;
        yaw += 0.35 * cut;
        x += 0.05 * up - 0.42 * cut;
        y += 0.22 * up - 0.02 * cut;
        z += 0.05 * up - 0.18 * cut;
      }
    }
    // A thrown spear: the empty hand drops out of view, then comes back up with it.
    this.awayW += ((p.weaponAway ? 1 : 0) - this.awayW) * Math.min(1, dt * (p.weaponAway ? 40 : 10));
    y -= this.awayW * 1.2;
    this.right.position.set(x, y, z);
    // Weapons point along +Z and the camera looks along -Z: turn round first, then tilt up.
    this.right.rotation.set(-tilt, yaw + Math.PI, roll, "YXZ");

    const c = p.castProgress;
    this.left.visible = c >= 0;
    if (c >= 0) {
      const lift = c < 0.35 ? smooth(c / 0.35) : 1 - smooth((c - 0.6) / 0.4);
      this.left.position.set(-0.34 + 0.1 * lift, -0.85 + 0.55 * lift, -0.8 - 0.12 * lift);
      this.left.rotation.set(0.35, -0.15, 0.1);
      this.sparkMat.color.set(spellColor);
      this.sparkMat.emissive.set(spellColor);
      this.spark.visible = c < 0.45;
      this.spark.scale.setScalar(0.06 + 0.14 * lift);
      this.spark.rotation.set(c * 9, c * 7, 0);
    }

    this.root.position.copy(cam.position);
    this.root.quaternion.copy(cam.quaternion);
  }
}

/** A blocky gloved fist with a bit of sleeve, forearm running back along +Z. */
function glove(g: Group): void {
  const at = new Group();
  const sleeve = { earth: [0x6b4a2b, 0x8a6538, 0x4a4a58], moon: [0xf2f4f8, 0xff8a2a, 0xd8dbe4], mars: [0x43201a, 0xf2cfa4, 0xc4552c], saturn: [0x5a3d9a, 0xe8b84a, 0x231a45], sun: [0xff8a1a, 0xfff0b0, 0x8a2c10], meteor: [0x37323d, 0xff5a10, 0x1c1920] }[look()];
  box(at, 0.13, 0.13, 0.15, sleeve[0], 0, -0.01, 0, { shadow: false });
  box(at, 0.15, 0.15, 0.06, sleeve[1], 0, -0.03, 0.1, { shadow: false });
  box(at, 0.13, 0.13, 0.9, sleeve[2], 0, -0.06, 0.56, { shadow: false });
  g.add(at);
}
