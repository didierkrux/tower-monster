import type { Motion } from "./motions";
import { armsDownFrame, blendFrames, copyFrame, Frame, identityFrame, MeebitRig } from "./rig";

const ARMS_DOWN = armsDownFrame();

export interface PlayOptions {
  /** cross-fade time in seconds from whatever was playing */
  fade?: number;
  /** override the clip's own loop setting */
  loop?: boolean;
  /** playback speed multiplier */
  rate?: number;
}

/** Plays motions on a MeebitRig, with cross-fades. `null` means the standing arms-down pose. */
export class MeebitAnimator {
  current: Motion | null = null;
  time = 0;
  /** true once a non-looping motion has reached its last frame (it then holds it) */
  finished = false;
  /**
   * Called every frame with the pose about to be shown; change it in place to layer
   * procedural movement (an attack swing, arms out while falling) over the motion.
   */
  overlay: ((frame: Frame) => void) | null = null;

  private loop = true;
  private rate = 1;
  private fade = 0;
  private fadeLeft = 0;
  private from = copyFrame(ARMS_DOWN, identityFrame());
  private sampleBuf = identityFrame();
  private out = copyFrame(ARMS_DOWN, identityFrame());
  private layered = identityFrame();

  constructor(private readonly rig: MeebitRig) {
    rig.apply(this.out);
  }

  play(motion: Motion | null, { fade = 0.25, loop, rate = 1 }: PlayOptions = {}): void {
    copyFrame(this.out, this.from); // fade from exactly what is on screen now
    this.current = motion;
    this.loop = loop ?? motion?.loop ?? true;
    this.rate = rate;
    this.time = 0;
    this.finished = false;
    this.fade = this.fadeLeft = fade;
  }

  update(dt: number): void {
    const target = this.sample(this.sampleBuf);
    if (this.fadeLeft > 0) {
      this.fadeLeft = Math.max(0, this.fadeLeft - dt);
      const t = 1 - this.fadeLeft / this.fade;
      blendFrames(this.from, target, t * t * (3 - 2 * t), this.out);
    } else {
      copyFrame(target, this.out);
    }
    if (this.overlay) {
      copyFrame(this.out, this.layered);
      this.overlay(this.layered);
      this.rig.apply(this.layered);
    } else {
      this.rig.apply(this.out);
    }
    this.time += dt * this.rate;
  }

  private sample(out: Frame): Frame {
    const m = this.current;
    if (!m) return copyFrame(ARMS_DOWN, out);
    const last = m.frames.length - 1;
    let f = this.time * m.fps;
    if (this.loop && last > 0) {
      f %= last; // the last frame closes the cycle, as in the kit's Blender actions
    } else if (f >= last) {
      f = last;
      this.finished = true;
    }
    const i = Math.floor(f);
    const j = Math.min(i + 1, last);
    return blendFrames(m.frames[i], m.frames[j], f - i, out);
  }
}
