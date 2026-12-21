import { Timer, Vector3 } from "three";
import { Meebit } from "../meebits";
import { Input } from "./input";
import { Player } from "./player";
import { Stage } from "./stage";

/** Camera position relative to the point it looks at (the player's chest). */
const CAMERA_OFFSET = new Vector3(0, 0.9, 5.5);

/** Owns the loop. The actual game will grow from here. */
export class Game {
  readonly stage: Stage;
  readonly input = new Input();
  player: Player | null = null;

  private readonly timer = new Timer();
  private readonly camTarget = new Vector3();
  private readonly focus = new Vector3();
  private loadTicket = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.stage.camera.position.copy(CAMERA_OFFSET);
    this.stage.renderer.setAnimationLoop((t) => this.tick(t));
  }

  /** Load a Meebit by token and make it the player, replacing the previous one. */
  async loadPlayer(token: number): Promise<Meebit> {
    const ticket = ++this.loadTicket;
    const meebit = await Meebit.load(token);
    if (ticket !== this.loadTicket) {
      meebit.dispose();
      throw new Error("superseded");
    }
    const old = this.player;
    if (old) {
      meebit.object.position.copy(old.position);
      meebit.object.rotation.copy(old.meebit.object.rotation);
      old.meebit.dispose();
    }
    this.stage.scene.add(meebit.object);
    this.player = new Player(meebit);
    return meebit;
  }

  private tick(time: number): void {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    const p = this.player;
    if (p) {
      p.update(dt, this.input);
      // Third-person camera, looking at chest height.
      const h = p.meebit.height;
      this.focus.set(p.position.x, h * 0.6, p.position.z);
      this.camTarget.lerp(this.focus, Math.min(1, dt * 6));
      this.stage.camera.position.copy(this.camTarget).add(CAMERA_OFFSET);
      this.stage.camera.lookAt(this.camTarget);
      this.stage.followWithSun(p.position.x, p.position.z);
    }
    this.input.endFrame();
    this.stage.render();
  }
}
