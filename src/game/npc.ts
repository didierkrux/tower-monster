import { MathUtils, Object3D, Vector3 } from "three";
import { Meebit, MeebitRig, MotionName } from "../meebits";

/**
 * A Meebit standing somewhere (shopkeeper, receptionist). Loads in the background,
 * idles, and turns to look at the player when they come close.
 */
export class Npc {
  meebit: Meebit | null = null;
  private disposed = false;

  constructor(parent: Object3D, readonly token: number, readonly at: Vector3, readonly yaw: number, motion: MotionName = "idle2", outfit?: (rig: MeebitRig) => void) {
    Meebit.load(token)
      .then(async (m) => {
        if (this.disposed) return m.dispose();
        m.object.position.copy(at);
        m.object.rotation.y = yaw;
        parent.add(m.object);
        this.meebit = m;
        outfit?.(m.rig);
        await m.play(motion, { fade: 0 });
        m.animator.time = Math.random() * 10; // don't all move in step
      })
      .catch((e) => console.warn(`NPC Meebit ${token}:`, e));
  }

  update(dt: number, player: Vector3): void {
    const m = this.meebit;
    if (!m) return;
    const near = player.distanceTo(this.at) < 6;
    const target = near ? Math.atan2(player.x - this.at.x, player.z - this.at.z) : this.yaw;
    const obj = m.object;
    const delta = MathUtils.euclideanModulo(target - obj.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    obj.rotation.y += delta * Math.min(1, dt * 4);
    m.update(dt);
  }

  dispose(): void {
    this.disposed = true;
    this.meebit?.dispose();
  }
}
