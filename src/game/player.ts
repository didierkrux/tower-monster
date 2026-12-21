import { MathUtils, Object3D, Quaternion, Vector3 } from "three";
import { armsDownFrame, Frame, Meebit, MOTION_BONES, MotionBone, MotionName } from "../meebits";
import type { WeaponDef } from "./catalog";
import type { Input } from "./input";
import { Collider, resolve } from "./physics";
import { attachGear } from "./gear";
import { buildWeapon } from "./weapons";

const ARMS_DOWN = armsDownFrame();
const idx = (b: MotionBone) => MOTION_BONES.indexOf(b);
export const RIGHT_ARM = [idx("upperarm_r"), idx("lowerarm_r"), idx("hand_r")];
export const LEFT_ARM = [idx("upperarm_l"), idx("lowerarm_l"), idx("hand_l")];
const LEFT_LEG = [idx("thigh_l"), idx("calf_l"), idx("foot_l"), idx("ball_l")];
const RIGHT_LEG = [idx("thigh_r"), idx("calf_r"), idx("foot_r"), idx("ball_r")];
const X_AXIS = new Vector3(1, 0, 0);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);
const UPPER = (["spine_01", "spine_02", "spine_03", "spine_04", "spine_05", "neck_01", "neck_02", "head",
  "clavicle_l", "clavicle_r", "upperarm_l", "lowerarm_l", "hand_l", "upperarm_r", "lowerarm_r", "hand_r"] as MotionBone[]).map(idx);
const HEAD = (["neck_02", "head"] as MotionBone[]).map(idx);
const _a = new Quaternion();
const _b = new Quaternion();

/** The dances a Meebit does after clearing a level (original moves, made in code). */
export const DANCES = ["cheer", "disco", "robot", "spin"] as const;
export type Dance = (typeof DANCES)[number];
const DANCE_TIME = 4.2;

/**
 * Put a whole arm in a pose: `raise` lifts it to the side (0 down, PI/2 straight out, PI up),
 * `fwd` swings it forward, `elbow` bends the forearm. `side` is 1 for the left arm, -1 for the right.
 */
function armPose(f: Frame, chain: number[], side: number, raise: number, fwd: number, elbow: number, w: number): void {
  _a.setFromAxisAngle(Z_AXIS, raise * side);
  _b.setFromAxisAngle(X_AXIS, -fwd);
  _a.premultiply(_b);
  chain.forEach((i, n) => {
    _t.multiplyQuaternions(_a, ARMS_DOWN.rot[i]);
    if (n > 0 && elbow) {
      _k.setFromAxisAngle(X_AXIS, -elbow);
      _t.premultiply(_k);
    }
    f.rot[i].slerp(_t, w);
  });
}

/** Turn bones (upper body, head) about an axis, on top of their pose. */
function turn(f: Frame, bones: number[], axis: Vector3, angle: number, w: number): void {
  _q.setFromAxisAngle(axis, angle * w);
  for (const i of bones) f.rot[i].premultiply(_q);
}
const _k = new Quaternion();
const _q = new Quaternion();
const _t = new Quaternion();

/** Turn an arm chain to `angle` about the Meebit's side-to-side axis (negative = forward/up), blended by `w`. */
export function swingArm(frame: Frame, chain: number[], angle: number, w: number): void {
  _q.setFromAxisAngle(X_AXIS, angle);
  for (const i of chain) frame.rot[i].slerp(_t.multiplyQuaternions(_q, ARMS_DOWN.rot[i]), w);
}

/**
 * Bend a leg on top of whatever the motion does: the thigh turns `hip` about the side-to-side axis
 * (negative = knee forward), the shin a further `knee` back. Feet stay flat unless `footFollows`.
 */
function bendLeg(frame: Frame, chain: number[], hip: number, knee: number, footFollows: boolean, w: number): void {
  _q.setFromAxisAngle(X_AXIS, hip);
  _k.setFromAxisAngle(X_AXIS, hip + knee);
  chain.forEach((i, n) => {
    if (n >= 2 && !footFollows) return;
    frame.rot[i].slerp(_t.multiplyQuaternions(n === 0 ? _q : _k, frame.rot[i]), w);
  });
}

export const smooth = (t: number) => t * t * (3 - 2 * t);
const GRAVITY = 22;
const JUMP_SPEED = 7.5;
export const PLAYER_RADIUS = 0.4;

export interface PlayerHooks {
  /** the moment the swing should land */
  onSwing(): void;
  /** the moment the spell leaves the hands */
  onCast(): void;
  onLand(): void;
  onJumpLand?(): void;
}

/** The Meebit the player controls. Game rules (damage, mana costs) live in Game. */
export class Player {
  meebit!: Meebit;
  readonly position = new Vector3();
  yaw = 0;
  hp = 100;
  mana = 100;
  maxMana = 100;
  falling = false;
  /** can't move or act (menus, transitions, dead) */
  frozen = false;
  dead = false;

  private vy = 0;
  private motionName: MotionName | null = null;
  /** counts attacks and casts, so other players' screens can show them */
  attackCount = 0;
  castCount = 0;
  private weaponMesh: Object3D | null = null;
  private gearOwned: string[] = [];
  private gearParts: Object3D[] = [];
  private helmet?: Object3D;
  /** running boots: faster legs */
  speedBoost = 1;
  private weapon!: WeaponDef;
  private attackT = -1;
  private attackDur = 0.45;
  private swung = false;
  /** "shoot": both arms forward (bow); otherwise an overhead swing */
  private attackStyle: "swing" | "shoot" = "swing";
  private castT = -1;
  private readonly castDur = 0.45;
  private cast = false;
  private hurtFor = 0;
  private invulnFor = 0;
  private knock = new Vector3();
  shake = 0;
  /** vertical speed while jumping (not the opening fall) */
  private jumpVy = 0;
  private airborne = false;
  private doubleJumped = false;
  /** seconds into the double jump's flip, or -1 */
  private flipT = -1;
  crouching = false;
  /** walking or running by the player's own will (not pushed): doors and portals need this */
  walking = false;
  /** 0..1, eased, so crouching and jumping blend in and out */
  private crouchW = 0;
  private airW = 0;
  /** seconds since dying, for the fall */
  private deadT = 0;

  constructor(meebit: Meebit, weapon: WeaponDef, private readonly hooks: PlayerHooks) {
    this.setMeebit(meebit);
    this.setWeapon(weapon);
  }

  get attacking(): boolean {
    return this.attackT >= 0;
  }
  get casting(): boolean {
    return this.castT >= 0;
  }
  get invulnerable(): boolean {
    return this.invulnFor > 0;
  }
  get motion(): MotionName | null {
    return this.motionName;
  }

  get style(): "swing" | "shoot" {
    return this.attackStyle;
  }

  get gear(): string[] {
    return this.gearOwned;
  }

  get weaponId(): string {
    return this.weapon.id;
  }

  /** off the ground from a jump (dodges melee blows) */
  /** the second jump of a double jump has started */
  get flipping(): boolean {
    return this.doubleJumped;
  }

  get inAir(): boolean {
    return this.airborne && this.position.y > 0.3;
  }

  /** for a camera shake, decays by itself */
  get shakeAmount(): number {
    return this.shake;
  }

  forward(out = new Vector3()): Vector3 {
    return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  /** Swap the Meebit (a new skin). Keeps position, weapon and stats. */
  setMeebit(m: Meebit): void {
    const old = this.meebit;
    if (old) {
      m.object.position.copy(old.object.position);
      old.dispose();
    }
    this.meebit = m;
    m.animator.overlay = (f) => this.overlay(f);
    this.motionName = null;
    if (this.weapon) this.setWeapon(this.weapon);
    this.setGear(this.gearOwned);
  }

  /** Wear the armour in `owned` (vest, helmet, shield). */
  setGear(owned: string[]): void {
    this.gearOwned = [...owned];
    for (const g of this.gearParts) g.removeFromParent();
    const { helmet, parts } = attachGear(this.meebit.rig, owned);
    this.gearParts = parts;
    this.helmet = helmet;
    this.speedBoost = owned.includes("boots") ? 1.25 : 1;
    this.motionName = null; // replay at the new pace
  }

  /** First person hides the head (and the helmet on it). */
  setHeadVisible(visible: boolean): void {
    this.meebit.setHeadVisible(visible);
    if (this.helmet) this.helmet.visible = visible;
  }

  setWeapon(w: WeaponDef): void {
    this.weapon = w;
    this.weaponMesh?.removeFromParent();
    this.weaponMesh = buildWeapon(w);
    // In the T-pose the right hand points to -X; grip just past the wrist, blade facing forward.
    this.meebit.rig.attach(this.weaponMesh, "hand_r", new Vector3(-0.08, -0.02, 0.02));
  }

  /** Start falling from `height` above where the player stands. */
  dropFrom(height: number): void {
    this.position.y = height;
    this.vy = -2;
    this.falling = true;
  }

  /** Back on your feet (after the death screen). */
  revive(): void {
    this.dead = false;
    this.frozen = false;
    this.deadT = 0;
    this.crouchW = 0;
    this.meebit.object.rotation.x = 0;
  }

  place(at: Vector3, yaw: number): void {
    this.airborne = false;
    this.position.copy(at);
    this.yaw = yaw;
    this.knock.set(0, 0, 0);
    this.attackT = this.castT = -1;
  }

  attack(duration: number, style: "swing" | "shoot" = "swing"): boolean {
    if (this.attackT >= 0 || this.castT >= 0 || this.falling || this.frozen) return false;
    this.attackStyle = style;
    this.attackCount++;
    this.attackT = 0;
    this.attackDur = duration;
    this.swung = false;
    return true;
  }

  startCast(): boolean {
    if (this.attackT >= 0 || this.castT >= 0 || this.falling || this.frozen) return false;
    this.castT = 0;
    this.castCount++;
    this.cast = false;
    return true;
  }

  /** Jump; pressed again in the air, a second jump with a front flip (once per jump). */
  jump(): boolean {
    if (this.falling || this.frozen || this.dead) return false;
    if (this.airborne) {
      if (this.doubleJumped) return false;
      this.doubleJumped = true;
      this.jumpVy = JUMP_SPEED * 0.95;
      this.flipT = 0;
      return true;
    }
    this.airborne = true;
    this.doubleJumped = false;
    this.jumpVy = JUMP_SPEED;
    this.crouching = false;
    return true;
  }

  /** Face a point (auto-aim). */
  face(target: Vector3): void {
    this.yaw = Math.atan2(target.x - this.position.x, target.z - this.position.z);
  }

  hurt(damage: number, from: Vector3): boolean {
    if (this.invulnFor > 0 || this.dead) return false;
    this.hp -= damage;
    this.hurtFor = 0.25;
    this.invulnFor = 0.6;
    this.shake = 0.35;
    this.knock.subVectors(this.position, from).setY(0).normalize().multiplyScalar(6);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.frozen = true;
    }
    return true;
  }

  private play(name: MotionName): void {
    if (this.motionName === name) return;
    this.motionName = name;
    const rate = name.startsWith("run") || name.startsWith("walk") ? this.speedBoost : 1;
    void this.meebit.play(name, { fade: 0.18, rate });
  }

  /**
   * `camYaw`: where the camera is round the player (0 = on the +Z side, looking towards -Z).
   * Keys move the player relative to the screen, so "up" always goes away from the camera.
   */
  update(dt: number, input: Input, colliders: Collider[], bound: number, camYaw = 0, lockYaw?: number): void {
    if (lockYaw !== undefined && !this.falling) this.yaw = lockYaw; // first person: face where we look
    const m = this.meebit;
    this.shake = Math.max(0, this.shake - dt);
    this.invulnFor = Math.max(0, this.invulnFor - dt);
    this.hurtFor = Math.max(0, this.hurtFor - dt);
    m.tint(0xff2020, this.hurtFor > 0 ? 0.8 : 0);

    if (this.falling) {
      this.vy = Math.max(this.vy - GRAVITY * dt, -30);
      this.position.y += this.vy * dt;
      this.yaw += dt * 1.5;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.falling = false;
        this.shake = 0.5;
        this.yaw = 0;
        this.hooks.onLand();
      }
      this.play("idle3");
    } else {
      let { x, z } = this.frozen ? { x: 0, z: 0 } : input.moveAxes();
      if (camYaw) {
        const c = Math.cos(camYaw), sn = Math.sin(camYaw);
        [x, z] = [x * c + z * sn, -x * sn + z * c];
      }
      const moving = Math.abs(x) > 1e-3 || Math.abs(z) > 1e-3;
      this.walking = moving;
      this.crouching = !this.frozen && !this.airborne && (input.isDown("KeyC") || input.isDown("ControlLeft"));
      const walk = input.isDown("ShiftLeft") || input.isDown("ShiftRight") || this.crouching;
      if (this.dead) this.play("idle5");
      else if (!moving) this.play("idle1");
      else this.play(walk ? "walk1" : "run1");

      if (this.airborne) {
        this.jumpVy -= GRAVITY * dt;
        this.position.y += this.jumpVy * dt;
        if (this.position.y <= 0) {
          this.position.y = 0;
          this.airborne = false;
          this.hooks.onJumpLand?.();
        }
      }

      if (moving) {
        const len = Math.max(1, Math.hypot(x, z));
        x /= len;
        z /= len;
        if (this.attackT < 0 && this.castT < 0 && lockYaw === undefined) {
          const target = Math.atan2(x, z);
          const delta = MathUtils.euclideanModulo(target - this.yaw + Math.PI, Math.PI * 2) - Math.PI;
          this.yaw += delta * Math.min(1, dt * 14);
        }
        const clip = m.animator.current;
        const speed = (clip?.travel ? clip.speed * this.speedBoost : 0) * (this.attackT >= 0 || this.castT >= 0 ? 0.45 : 1) * (this.crouching ? 0.8 : 1);
        this.position.x += x * speed * dt;
        this.position.z += z * speed * dt;
      }
      this.position.addScaledVector(this.knock, dt);
      this.knock.multiplyScalar(Math.max(0, 1 - dt * 10));
      resolve(this.position, PLAYER_RADIUS, colliders, bound);
    }

    if (this.attackT >= 0) {
      this.attackT += dt;
      if (!this.swung && this.attackT >= this.attackDur * 0.45) {
        this.swung = true;
        this.hooks.onSwing();
      }
      if (this.attackT >= this.attackDur) this.attackT = -1;
    }
    if (this.castT >= 0) {
      this.castT += dt;
      if (!this.cast && this.castT >= this.castDur * 0.4) {
        this.cast = true;
        this.hooks.onCast();
      }
      if (this.castT >= this.castDur) this.castT = -1;
    }

    this.crouchW += ((this.crouching || this.dead ? 1 : 0) - this.crouchW) * Math.min(1, dt * (this.dead ? 6 : 12));
    this.deadT = this.dead ? this.deadT + dt : 0;
    this.airW += ((this.airborne ? 1 : 0) - this.airW) * Math.min(1, dt * 14);
    this.updateDance(dt);
    m.object.position.copy(this.position);
    m.object.rotation.y = this.yaw + this.danceYaw;
    // Dying: the knees give way (the crouch above), then the Meebit topples over backwards.
    const fall = smooth(Math.min(1, Math.max(0, (this.deadT - 0.35) / 0.55)));
    // Double jump: one forward somersault (the Meebit faces +Z, so a forward flip is +X rotation).
    let flip = 0;
    if (this.flipT >= 0) {
      this.flipT += dt;
      const k = Math.min(1, this.flipT / 0.55);
      flip = smooth(k) * Math.PI * 2;
      if (k >= 1 || !this.airborne) this.flipT = -1;
    }
    m.object.rotation.order = "YXZ"; // turn to face first, then tip/flip about the Meebit's own side axis
    m.object.rotation.x = -fall * Math.PI * 0.5 + flip;
    if (flip) {
      // Flip around the waist rather than the feet.
      const c = m.height * 0.5;
      const back = -c * Math.sin(flip);
      m.object.position.x += Math.sin(this.yaw) * back;
      m.object.position.z += Math.cos(this.yaw) * back;
      m.object.position.y += c * (1 - Math.cos(flip));
    }
    m.object.position.y = this.position.y + fall * 0.12;
    m.update(dt);
  }

  /** Dance (after clearing a level). Moving or attacking stops it. */
  dance(which?: Dance): void {
    if (this.dead || this.falling) return;
    this.danceKind = which ?? DANCES[Math.floor(Math.random() * DANCES.length)];
    // The last blow is usually still being swung, and the player may still be running: wait for
    // both to end (for a few seconds at most), then dance.
    this.danceWait = 6;
    this.danceT = -1;
  }

  /** seconds a queued dance still waits for the player to be still */
  private danceWait = 0;

  get dancing(): Dance | null {
    return this.danceT >= 0 || this.danceWait > 0 ? this.danceKind : null;
  }

  private danceT = -1;
  private danceKind: Dance = "cheer";
  /** extra turn of the body while dancing (the spin) */
  private danceYaw = 0;

  private updateDance(dt: number): void {
    if (this.danceWait > 0) {
      this.danceWait -= dt;
      const busy = this.walking || this.attackT >= 0 || this.castT >= 0 || this.airborne || this.dead || this.falling;
      if (!busy) {
        this.danceWait = 0;
        this.danceT = 0;
      }
    }
    if (this.danceT < 0) {
      this.danceYaw = 0;
      return;
    }
    const stop = this.walking || this.attackT >= 0 || this.castT >= 0 || this.dead || this.falling || (this.airborne && this.danceKind !== "spin");
    if (stop || this.danceT >= DANCE_TIME) {
      this.danceT = -1;
      this.danceYaw = 0;
      return;
    }
    const before = this.danceT;
    this.danceT += dt;
    if (this.danceKind === "spin") {
      const endAt = DANCE_TIME - 1.1;
      if (this.danceT < endAt) {
        this.danceYaw += dt * (4 + 6 * (this.danceT / endAt)); // faster and faster
      } else {
        if (before < endAt && !this.airborne) {
          this.airborne = true; // a little hop to finish
          this.doubleJumped = true;
          this.jumpVy = JUMP_SPEED * 0.75;
        }
        const full = Math.round(this.danceYaw / (Math.PI * 2)) * Math.PI * 2;
        this.danceYaw += (full - this.danceYaw) * Math.min(1, dt * 8);
      }
    }
  }

  private danceOverlay(f: Frame): void {
    const T = this.danceT;
    const w = Math.min(1, T / 0.25, (DANCE_TIME - T) / 0.35);
    if (w <= 0) return;
    const beat = T * Math.PI * 2 * 2; // two beats a second
    const s = Math.sin(beat), c = Math.cos(beat);
    const bounce = Math.abs(Math.sin(beat / 2 * 2)); // once a beat
    const h = this.meebit.height / 1.7;
    switch (this.danceKind) {
      case "cheer": {
        // Arms pumping up in the air, one then the other; knees bouncing.
        const up = (k: number) => 2.5 + 0.45 * k;
        armPose(f, LEFT_ARM, 1, up(s), 0.2, 0.5 - 0.5 * s, w);
        armPose(f, RIGHT_ARM, -1, up(-s), 0.2, 0.5 + 0.5 * s, w);
        bendLeg(f, LEFT_LEG, -0.35 * bounce, 0.6 * bounce, false, w);
        bendLeg(f, RIGHT_LEG, -0.35 * bounce, 0.6 * bounce, false, w);
        f.pelvis.y -= 0.08 * h * bounce * w;
        turn(f, HEAD, X_AXIS, 0.25 * bounce, w);
        break;
      }
      case "disco": {
        // Right arm points up across the body, then down to the other side; hips sway.
        const p = (Math.sin(beat / 2) + 1) / 2; // 0..1, once every two beats
        armPose(f, RIGHT_ARM, -1, MathUtils.lerp(0.5, 2.6, p), MathUtils.lerp(0.6, -0.1, p), 0, w);
        armPose(f, LEFT_ARM, 1, 0.35, 0.5, 1.6, w);
        turn(f, UPPER, Z_AXIS, 0.18 * s, w);
        turn(f, UPPER, Y_AXIS, 0.25 * Math.sin(beat / 2), w);
        f.pelvis.x += 0.06 * h * s * w;
        bendLeg(f, s > 0 ? LEFT_LEG : RIGHT_LEG, -0.3, 0.55, false, Math.abs(s) * w);
        break;
      }
      case "robot": {
        // Stiff arms bent at the elbow, ticking up and down on the beat; head turns in steps.
        const step = Math.floor(T * 4) % 4;
        const lUp = step === 0 || step === 3, rUp = step === 1 || step === 2;
        armPose(f, LEFT_ARM, 1, 0.25, lUp ? 1.55 : 0.4, lUp ? 1.5 : 1.55, w);
        armPose(f, RIGHT_ARM, -1, 0.25, rUp ? 1.55 : 0.4, rUp ? 1.5 : 1.55, w);
        turn(f, HEAD, Y_AXIS, [0.5, 0, -0.5, 0][step], w);
        turn(f, UPPER, Y_AXIS, [0.15, 0.05, -0.15, -0.05][step], w);
        const dip = step % 2 ? 1 : 0;
        bendLeg(f, LEFT_LEG, -0.25 * dip, 0.5 * dip, false, w);
        bendLeg(f, RIGHT_LEG, -0.25 * dip, 0.5 * dip, false, w);
        f.pelvis.y -= 0.05 * h * dip * w;
        break;
      }
      case "spin": {
        // Arms out like a top, spinning faster, then a jump with arms up to finish.
        const end = T > DANCE_TIME - 1.1;
        armPose(f, LEFT_ARM, 1, end ? 2.9 : 1.5, 0, 0.2, w);
        armPose(f, RIGHT_ARM, -1, end ? 2.9 : 1.5, 0, 0.2, w);
        turn(f, HEAD, X_AXIS, -0.2, w);
        if (!end) {
          bendLeg(f, LEFT_LEG, -0.15, 0.3, false, w);
          bendLeg(f, RIGHT_LEG, -0.6, 1.2, true, w); // one foot up, spinning on the other
        }
        void c;
        break;
      }
    }
  }

  /** Procedural arms over the motion: star shape while falling, sword swing, casting. */
  private overlay(f: Frame): void {
    if (this.danceT >= 0) this.danceOverlay(f);
    if (this.falling) {
      for (const i of [...RIGHT_ARM, ...LEFT_ARM]) f.rot[i].slerp(_t.set(0, 0, 0, 1), 0.85);
      return;
    }
    if (this.crouchW > 0.01) {
      const w = this.crouchW;
      bendLeg(f, LEFT_LEG, -1.25, 1.65, false, w);
      bendLeg(f, RIGHT_LEG, -1.25, 1.65, false, w);
      f.pelvis.y -= 0.3 * (this.meebit.height / 1.7) * w;
    }
    if (this.airW > 0.01) {
      bendLeg(f, LEFT_LEG, -1.0, 1.5, true, this.airW);
      bendLeg(f, RIGHT_LEG, -0.6, 1.2, true, this.airW);
    }
    if (this.attackT >= 0 && this.attackStyle === "shoot") {
      // Bow up: both arms out in front, the left a little higher, then back down.
      const p = this.attackT / this.attackDur;
      const w = p < 0.25 ? smooth(p / 0.25) : 1 - smooth(Math.max(0, (p - 0.6) / 0.4));
      swingArm(f, RIGHT_ARM, -1.45, w);
      swingArm(f, LEFT_ARM, -1.6, w);
    } else if (this.attackT >= 0) {
      const p = this.attackT / this.attackDur;
      let angle: number, w: number;
      if (p < 0.4) {
        angle = MathUtils.lerp(-0.3, -2.7, smooth(p / 0.4)); // raise the weapon up and back
        w = Math.min(1, p / 0.12);
      } else if (p < 0.6) {
        angle = MathUtils.lerp(-2.7, -0.35, smooth((p - 0.4) / 0.2)); // bring it down hard
        w = 1;
      } else {
        angle = -0.35;
        w = 1 - smooth((p - 0.6) / 0.4);
      }
      swingArm(f, RIGHT_ARM, angle, w);
    }
    if (this.castT >= 0) {
      const p = this.castT / this.castDur;
      const w = p < 0.3 ? smooth(p / 0.3) : 1 - smooth(Math.max(0, (p - 0.55) / 0.45));
      swingArm(f, RIGHT_ARM, -1.45, w);
      swingArm(f, LEFT_ARM, -1.45, w);
    }
  }
}
