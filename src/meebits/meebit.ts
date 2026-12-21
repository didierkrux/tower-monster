import { Box3, Color, Group, Material, Mesh, MeshStandardMaterial, Object3D, Texture } from "three";
import { MeebitAnimator, PlayOptions } from "./animator";
import { checkToken, fetchMeebitScene } from "./loader";
import { loadMotion, MotionName } from "./motions";
import { BodyType, MeebitRig } from "./rig";

/**
 * A Meebit ready for a game: loaded by token, standing arms down with its feet at y = 0,
 * facing +Z. Move and turn `object`; never transform `model` (the rig measures in its space).
 */
export class Meebit {
  readonly object = new Group();
  readonly animator: MeebitAnimator;
  readonly height: number;
  private playTicket = 0;
  private readonly tintable: { mat: MeshStandardMaterial; base: Color }[] = [];

  private constructor(
    readonly token: number,
    readonly model: Object3D,
    readonly rig: MeebitRig,
  ) {
    this.animator = new MeebitAnimator(rig); // poses arms down
    model.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false; // bounds don't follow the animated skeleton
      for (const m of ([] as Material[]).concat(mesh.material)) {
        const std = m as MeshStandardMaterial;
        if (std.emissive) this.tintable.push({ mat: std, base: std.emissive.clone() });
      }
    });

    // Feet on the floor, as core.load() does: drop by the lowest point of the posed mesh.
    model.updateMatrixWorld(true);
    const box = new Box3().setFromObject(model, true);
    this.height = box.max.y - box.min.y;
    const holder = new Group(); // keeps `model` itself untransformed
    holder.position.y = -box.min.y;
    holder.add(model);
    this.object.add(holder);
    this.object.name = `Meebit ${String(token).padStart(5, "0")}`;
  }

  static async load(token: number): Promise<Meebit> {
    checkToken(token);
    const model = await fetchMeebitScene(token);
    return new Meebit(token, model, new MeebitRig(model));
  }

  get bodyType(): BodyType {
    return this.rig.bodyType;
  }

  /** Play one of Bailey's motions (in this Meebit's skeleton version), or null to stand. */
  async play(name: MotionName | null, opts?: PlayOptions) {
    const ticket = ++this.playTicket;
    const motion = name ? await loadMotion(name, this.bodyType) : null;
    if (ticket === this.playTicket) this.animator.play(motion, opts); // a later play() wins
    return motion;
  }

  update(dt: number): void {
    this.animator.update(dt);
  }

  /** Not drawn, but still casting its shadow: for a camera placed in this Meebit's head. */
  setGhost(ghost: boolean): void {
    this.model.traverse((o) => {
      // Only the body itself: things held or worn hang from its bones, with materials shared by others.
      if (!(o as Mesh & { isSkinnedMesh?: boolean }).isSkinnedMesh) return;
      for (const m of ([] as Material[]).concat((o as Mesh).material)) m.colorWrite = m.depthWrite = !ghost;
    });
  }

  /** Make the whole Meebit glow `color` by `amount` (0 = normal), e.g. to flash when hit. */
  tint(color: Color | number, amount: number): void {
    const c = new Color(color);
    for (const { mat, base } of this.tintable) mat.emissive.copy(base).lerp(c, amount);
  }

  dispose(): void {
    this.object.removeFromParent();
    this.object.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      // Skinned parts keep their bones in a texture on the GPU: free it too.
      (mesh as Mesh & { skeleton?: { dispose(): void } }).skeleton?.dispose();
      mesh.geometry.dispose();
      for (const mat of ([] as Material[]).concat(mesh.material)) {
        for (const v of Object.values(mat)) if ((v as Texture)?.isTexture) (v as Texture).dispose();
        mat.dispose();
      }
    });
  }
}
