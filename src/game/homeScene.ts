// The home screen is the game itself: the real village (snowy in season) with the Tower behind, the player's own
// Meebit dancing with two friends, monsters fidgeting around them, and the camera drifting slowly from side to side.
// The still picture stays underneath until this is ready, and comes back on a device too slow to run it smoothly.
import { Group, Vector3 } from "three";
import { Meebit, MotionName } from "../meebits";
import { MonsterKind } from "./catalog";
import { Monster } from "./monsters";
import type { Stage } from "./stage";

// Meebits on the left, monsters on the right, face to face: the middle is behind the panel that picks who plays.
const CAST: { x: number; z: number; yaw: number; dance: MotionName }[] = [
  { x: -2.9, z: 17.6, yaw: 0.45, dance: "dance-two-step" },
  { x: -4.6, z: 16.6, yaw: 0.55, dance: "dance-floss" },
  { x: -2.4, z: 15.4, yaw: 0.35, dance: "dance-disco" },
];
const FRIENDS = [10, 17128, 7487, 3133, 1414, 11219];
const FOES: { kind: MonsterKind; x: number; z: number; yaw: number; y?: number; hop: number }[] = [
  { kind: "slime", x: 2.7, z: 17.7, yaw: -0.5, hop: 0.34 },
  { kind: "goblin", x: 4.2, z: 16.7, yaw: -0.6, hop: 0.12 },
  { kind: "golem", x: 6.0, z: 14.6, yaw: -0.6, hop: 0.05 },
  { kind: "bat", x: 2.4, z: 15.2, yaw: -0.4, y: 2.0, hop: 0.3 },
];
// Close to the Tower door, where the square is clear in every season (the Christmas tree stands just behind the camera).
const BACK = -5.6;
const CENTRE = new Vector3(0, 0, 11.2), LOOK = new Vector3(0, 3.3, 2);

export class HomeScene {
  private readonly meebits: Meebit[] = [];
  private readonly foes: { m: Monster; g: Group; y: number; hop: number; at: number }[] = [];
  time = 0;
  private gone = false;
  private frames = 0;
  private watched = 0;
  /** the cast is in place */
  ready = false;

  /** `mine`: the Meebit of whoever played last, in front. `onReady`/`onSlow`: show the live scene, or go back to the picture. */
  constructor(private readonly stage: Stage, mine: number, private readonly onReady: () => void, private readonly onSlow: () => void) {
    const others = FRIENDS.filter((t) => t !== mine);
    const start = Math.floor(Math.random() * others.length);
    const tokens = [mine, others[start], others[(start + 1) % others.length]];
    void Promise.all(CAST.map(async (c, i) => {
      const m = await Meebit.load(tokens[i]);
      await m.play(c.dance, { fade: 0 });
      if (this.gone) return m.dispose();
      m.object.position.set(c.x, 0, c.z + BACK);
      m.object.rotation.y = c.yaw;
      m.object.traverse((o) => void ((o as { isMesh?: boolean }).isMesh && (o.castShadow = true)));
      stage.scene.add(m.object);
      this.meebits.push(m);
    })).then(() => {
      if (this.gone) return;
      this.ready = true;
      this.onReady();
    }, () => undefined); // no network for the Meebits: the picture stays
    const label = document.createElement("div"); // never shown: these monsters have no name tag
    FOES.forEach((f, i) => {
      const m = new Monster(f.kind, 1, false, label, 0x8a5cff, 0), g = m.portrait();
      g.position.set(f.x, f.y ?? 0, f.z + BACK);
      g.rotation.y = f.yaw;
      g.traverse((o) => void ((o as { isMesh?: boolean }).isMesh && (o.castShadow = true)));
      stage.scene.add(g);
      this.foes.push({ m, g, y: f.y ?? 0, hop: f.hop, at: i * 1.7 });
    });
  }

  update(dt: number): void {
    if (this.gone) return;
    this.time += dt;
    const t = this.time, cam = this.stage.camera;
    for (const m of this.meebits) m.update(dt);
    for (const f of this.foes) {
      const beat = Math.abs(Math.sin((t + f.at) * 2.4));
      f.g.position.y = f.y + beat * f.hop;
      f.g.scale.y = 1 + (0.5 - beat) * 0.08; // a little squash on landing
    }
    // From side to side in front of the Tower, rising and falling a little.
    const a = 0.24 * Math.sin(t * 0.13), r = 6.6 + 0.4 * Math.sin(t * 0.09);
    cam.position.set(CENTRE.x + Math.sin(a) * r, 2.0 + 0.3 * Math.sin(t * 0.21), CENTRE.z + Math.cos(a) * r);
    cam.lookAt(LOOK);
    this.stage.followWithSun(CENTRE.x, CENTRE.z);
    // Too slow here (the first frames don't count: things are still loading)? The picture is kinder.
    if (this.ready && this.watched < 4) {
      this.watched += dt;
      this.frames++;
      if (this.watched >= 4 && this.frames / this.watched < 20) {
        this.onSlow();
        this.dispose();
      }
    }
  }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    for (const m of this.meebits) {
      m.object.removeFromParent();
      m.dispose();
    }
    for (const f of this.foes) {
      f.g.removeFromParent();
      f.m.dispose();
    }
  }
}
