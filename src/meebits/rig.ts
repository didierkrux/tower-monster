import { Bone, Matrix3, Matrix4, Object3D, Quaternion, Vector3 } from "three";
import { axisAngleFromKit } from "./axes";

/** The 25 bones the motions drive (Unreal mannequin names). Others follow their parents. */
export const MOTION_BONES = [
  "pelvis", "spine_01", "spine_02", "spine_03", "spine_04", "spine_05",
  "neck_01", "neck_02", "head",
  "clavicle_l", "upperarm_l", "lowerarm_l", "hand_l",
  "clavicle_r", "upperarm_r", "lowerarm_r", "hand_r",
  "thigh_l", "calf_l", "foot_l", "ball_l",
  "thigh_r", "calf_r", "foot_r", "ball_r",
] as const;
export type MotionBone = (typeof MOTION_BONES)[number];

export type BodyType = "male" | "female" | "visitor";
/** Shoulder to wrist, metres. male also covers Pigs, Elephants, Robots, Skeletons, Dissected. */
const ARM_LENGTH: Record<BodyType, number> = { female: 0.336, male: 0.37, visitor: 0.652 };

/**
 * One pose of the 25 motion bones. Each rotation is how far the bone has turned from the
 * T-pose, in the Meebit's own space (not the bone's), already converted to Three.js axes.
 * `pelvis` is how far the pelvis has moved from its T-pose place, in metres.
 */
export interface Frame {
  rot: Quaternion[]; // indexed like MOTION_BONES
  pelvis: Vector3;
}

export function identityFrame(): Frame {
  return { rot: MOTION_BONES.map(() => new Quaternion()), pelvis: new Vector3() };
}

export function copyFrame(src: Frame, out: Frame): Frame {
  for (let i = 0; i < src.rot.length; i++) out.rot[i].copy(src.rot[i]);
  out.pelvis.copy(src.pelvis);
  return out;
}

/** out = a blended towards b by t (slerp / lerp). `out` may be `a`. */
export function blendFrames(a: Frame, b: Frame, t: number, out: Frame): Frame {
  for (let i = 0; i < out.rot.length; i++) out.rot[i].slerpQuaternions(a.rot[i], b.rot[i], t);
  out.pelvis.lerpVectors(a.pelvis, b.pelvis, t);
  return out;
}

/**
 * The kit's standard "arms down" pose (core.pose ARMS_DOWN): each upper arm turns 84° down
 * about the world front-back axis, and each elbow bends 10°. Hands follow the forearms.
 */
export function armsDownFrame(): Frame {
  const f = identityFrame();
  const set = (name: MotionBone, q: Quaternion) => f.rot[MOTION_BONES.indexOf(name)].copy(q);
  for (const [side, outward] of [["l", 1], ["r", -1]] as const) {
    const upper = axisAngleFromKit([0, 1, 0], 84 * outward);
    const lower = axisAngleFromKit([1, 0, 0], -10).multiply(upper);
    set(`upperarm_${side}`, upper);
    set(`lowerarm_${side}`, lower);
    set(`hand_${side}`, lower);
  }
  return f;
}

/** Rotation part of a matrix that may also scale. */
function rotationOf(m: Matrix4): Quaternion {
  const q = new Quaternion();
  m.decompose(new Vector3(), q, new Vector3());
  return q;
}

const _q = new Quaternion();
const _v = new Vector3();

/**
 * Wraps a loaded Meebit's skeleton and poses it from Frames.
 * Port of meebits-kit motion.apply(), done per frame at runtime instead of baked into an action.
 */
export class MeebitRig {
  readonly bones = new Map<string, Bone>();
  readonly bodyType: BodyType;

  private readonly order: Bone[] = [];               // parents before children
  private readonly slot = new Map<Bone, number>();    // index into MOTION_BONES
  private readonly restLocal = new Map<Bone, Quaternion>();
  private readonly restModel = new Map<Bone, Quaternion>();   // orientation in the Meebit's space
  private readonly fixedParent = new Map<Bone, Quaternion>(); // model-space rot of a non-bone parent
  private readonly restMatrix = new Map<Bone, Matrix4>();     // T-pose transform in the Meebit's space
  private readonly posed = new Map<Bone, Quaternion>();
  private pelvis?: Bone;
  private pelvisRestPos = new Vector3();
  private pelvisParentInv = new Matrix3();

  /** `model` must be the GLB scene, untouched (identity transform, T-pose). */
  constructor(readonly model: Object3D) {
    model.updateMatrixWorld(true);
    const modelInv = model.matrixWorld.clone().invert();
    const toModel = (o: Object3D): Matrix4 => modelInv.clone().multiply(o.matrixWorld);

    model.traverse((o) => {
      if (!(o as Bone).isBone) return;
      const b = o as Bone;
      this.bones.set(b.name, b);
      this.order.push(b);
      this.restLocal.set(b, b.quaternion.clone());
      this.restMatrix.set(b, toModel(b));
      this.restModel.set(b, rotationOf(this.restMatrix.get(b)!));
      this.posed.set(b, new Quaternion());
      if (!(b.parent as Bone | null)?.isBone) {
        this.fixedParent.set(b, b.parent ? rotationOf(toModel(b.parent)) : new Quaternion());
      }
      const i = MOTION_BONES.indexOf(b.name as MotionBone);
      if (i >= 0) this.slot.set(b, i);
    });

    const missing = MOTION_BONES.filter((n) => !this.bones.has(n));
    if (missing.length) throw new Error(`This model is not a Meebit rig (missing ${missing.join(", ")})`);

    this.pelvis = this.bones.get("pelvis")!;
    this.pelvisRestPos.copy(this.pelvis.position);
    this.pelvisParentInv.setFromMatrix4(toModel(this.pelvis.parent!)).invert();
    this.bodyType = this.measureBodyType(toModel);
  }

  private measureBodyType(toModel: (o: Object3D) => Matrix4): BodyType {
    const pos = (name: string) => new Vector3().setFromMatrixPosition(toModel(this.bones.get(name)!));
    const arm = pos("hand_l").distanceTo(pos("upperarm_l"));
    return (Object.keys(ARM_LENGTH) as BodyType[]).reduce((best, t) =>
      Math.abs(ARM_LENGTH[t] - arm) < Math.abs(ARM_LENGTH[best] - arm) ? t : best,
    );
  }

  /** Put the skeleton in `frame`. Bones not in the frame keep their rest pose relative to their parent. */
  apply(frame: Frame): void {
    for (const b of this.order) {
      const parentPosed = this.fixedParent.get(b) ?? this.posed.get(b.parent as Bone)!;
      const world = this.posed.get(b)!;
      const i = this.slot.get(b);
      if (i !== undefined) world.multiplyQuaternions(frame.rot[i], this.restModel.get(b)!);
      else world.multiplyQuaternions(parentPosed, this.restLocal.get(b)!);
      b.quaternion.copy(_q.copy(parentPosed).invert().multiply(world));
    }
    if (this.pelvis) {
      _v.copy(frame.pelvis).applyMatrix3(this.pelvisParentInv);
      this.pelvis.position.copy(this.pelvisRestPos).add(_v);
    }
  }

  /**
   * Parent `obj` to a bone so that, with the Meebit in its T-pose, it sits `offset` metres from the
   * bone in the Meebit's space with orientation `orientation` (also in the Meebit's space, +Z = facing).
   * It then follows the bone through every pose. The bone's own axes and scale don't matter.
   */
  attach(obj: Object3D, boneName: string, offset = new Vector3(), orientation = new Quaternion()): void {
    const bone = this.bones.get(boneName);
    if (!bone) throw new Error(`No bone called ${boneName}`);
    const rest = this.restMatrix.get(bone)!;
    const at = new Vector3().setFromMatrixPosition(rest).add(offset);
    const want = new Matrix4().compose(at, orientation, new Vector3(1, 1, 1));
    rest.clone().invert().multiply(want).decompose(obj.position, obj.quaternion, obj.scale);
    bone.add(obj);
  }

  /** A bone's place in the T-pose, in the Meebit's space. */
  restOf(boneName: string): Matrix4 {
    return this.restMatrix.get(this.bones.get(boneName)!)!.clone();
  }

  /** Back to the T-pose the model ships in. */
  reset(): void {
    for (const b of this.order) b.quaternion.copy(this.restLocal.get(b)!);
    this.pelvis?.position.copy(this.pelvisRestPos);
  }
}
