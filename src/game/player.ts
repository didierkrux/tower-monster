import { MathUtils, Vector3 } from "three";
import type { Meebit, Motion, MotionName } from "../meebits";
import type { Input } from "./input";

type State = "idle" | "walk" | "run" | "greet";

const CLIPS: Record<State, MotionName> = { idle: "idle1", walk: "walk1", run: "run1", greet: "greet1" };

/**
 * A Meebit driven by the keyboard. Walks and runs are baked in place, so the Meebit
 * moves at the clip's own ground speed to keep its feet from sliding.
 */
export class Player {
  state: State | null = null;
  private motion: Motion | null = null;
  private readonly dir = new Vector3();

  constructor(readonly meebit: Meebit) {
    this.setState("idle");
  }

  get position(): Vector3 {
    return this.meebit.object.position;
  }

  private setState(next: State): void {
    if (next === this.state) return;
    this.state = next;
    this.motion = null;
    void this.meebit.play(CLIPS[next], { fade: 0.2 }).then((m) => {
      if (this.state === next) this.motion = m;
    });
  }

  update(dt: number, input: Input): void {
    const { x, z } = input.moveAxes();
    const moving = x !== 0 || z !== 0;

    if (input.wasPressed("KeyE") && this.state !== "greet") this.setState("greet");

    if (this.state === "greet") {
      // A greeting plays once; moving interrupts it.
      if (moving || (this.motion && this.meebit.animator.finished)) this.setState("idle");
    } else {
      this.setState(moving ? (input.isDown("ShiftLeft") || input.isDown("ShiftRight") ? "run" : "walk") : "idle");
    }

    if (moving && this.state !== "greet") {
      this.dir.set(x, 0, z).normalize();
      // The model faces +Z, so its yaw is atan2(x, z). Turn smoothly towards the input.
      const target = Math.atan2(this.dir.x, this.dir.z);
      const obj = this.meebit.object;
      const delta = MathUtils.euclideanModulo(target - obj.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      obj.rotation.y += delta * Math.min(1, dt * 12);
      const speed = this.motion?.travel ? this.motion.speed : 0;
      this.position.addScaledVector(this.dir, speed * dt);
    }

    this.meebit.update(dt);
  }
}
