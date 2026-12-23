// The home screen is the game itself: the real village (snowy in season) with the Tower behind, the player's own
// Meebit dancing with two friends, monsters fidgeting around them, and the camera drifting slowly from side to side.
// The still picture stays underneath until this is ready, and comes back on a device too slow to run it smoothly.
import { Box3, Group, Raycaster, Vector2, Vector3 } from "three";
import { Meebit, MotionName } from "../meebits";
import { audio } from "./audio";
import { MonsterKind } from "./catalog";
import { Monster } from "./monsters";
import type { Stage } from "./stage";

// Meebits on the left, monsters on the right, face to face: the middle is behind the panel that picks who plays.
const CAST: { x: number; z: number; yaw: number; dance: MotionName }[] = [
  { x: -2.9, z: 17.6, yaw: 0.45, dance: "dance-two-step" },
  { x: -4.6, z: 16.6, yaw: 0.55, dance: "dance-floss" },
  { x: -2.4, z: 15.4, yaw: 0.35, dance: "dance-disco" },
];
/** What a poked Meebit can switch to. */
const DANCES: MotionName[] = [
  "dance-floss", "dance-disco", "dance-two-step", "dance-robot", "dance-dab", "dance-chicken", "dance-macarena", "dance-moonwalk",
  "dance-gangnam-style", "dance-air-guitar", "dance-break-flare", "dance-thriller", "dance-twist", "dance-hula", "dance-shuffling",
  "dance-headbang", "dance-cancan", "dance-star-jump", "dance-sprinkler", "dance-silly",
];
const FRIENDS = [10, 17128, 7487, 3133, 1414, 11219];
const FOES: { kind: MonsterKind; x: number; z: number; yaw: number; y?: number; hop: number }[] = [
  { kind: "slime", x: 2.7, z: 17.7, yaw: -0.5, hop: 0.34 },
  { kind: "goblin", x: 4.2, z: 16.7, yaw: -0.6, hop: 0.12 },
  { kind: "golem", x: 6.0, z: 14.6, yaw: -0.6, hop: 0.05 },
  { kind: "bat", x: 1.9, z: 15.2, yaw: -0.4, y: 0.5, hop: 0.3 },
];
// Close to the Tower door, where the square is clear in every season (the Christmas tree stands just behind the camera).
const BACK = -5.6;
const CENTRE = new Vector3(0, 0, 11.2), LOOK = new Vector3(0, 2.7, 2);

export class HomeScene {
  private readonly meebits: Meebit[] = [];
  private readonly dancers: { m: Meebit; dance: MotionName; jump: number }[] = [];
  private readonly foes: { m: Monster; g: Group; y: number; hop: number; at: number; yaw: number; poke: number; pokes: number; big: number }[] = [];
  private readonly ray = new Raycaster();
  private readonly box = new Box3();
  private readonly title = document.getElementById("title");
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
      this.dancers.push({ m, dance: c.dance, jump: 0 });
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
      this.foes.push({ m, g, y: f.y ?? 0, hop: f.hop, at: i * 1.7, yaw: f.yaw, poke: 0, pokes: 0, big: 0 });
    });
    this.title?.addEventListener("pointerdown", this.onDown);
    this.title?.addEventListener("pointermove", this.onMove);
  }

  /** Who is under the pointer: a dancer (0…), a monster (100…), or nobody (-1). Only on the scene itself, not on the panel or the logo. */
  private under(e: PointerEvent): number {
    if (!this.ready || this.gone || e.target !== this.title) return -1;
    this.ray.setFromCamera(new Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), this.stage.camera);
    let best = -1, near = Infinity;
    const hit = new Vector3();
    const tryBox = (id: number) => {
      if (!this.ray.ray.intersectBox(this.box, hit)) return;
      const d = hit.distanceTo(this.ray.ray.origin);
      if (d < near) (near = d), (best = id);
    };
    this.dancers.forEach((d, i) => {
      const p = d.m.object.position;
      this.box.min.set(p.x - 0.55, 0, p.z - 0.55);
      this.box.max.set(p.x + 0.55, 2.1, p.z + 0.55);
      tryBox(i);
    });
    this.foes.forEach((f, i) => {
      this.box.setFromObject(f.g).expandByScalar(0.15);
      tryBox(100 + i);
    });
    return best;
  }

  private readonly onMove = (e: PointerEvent): void => {
    if (this.title) this.title.style.cursor = this.under(e) >= 0 ? "pointer" : "";
  };

  /** A poke: a dancer jumps into another dance; a monster leaps and spins, and puffs up for a moment every fifth time. */
  private readonly onDown = (e: PointerEvent): void => {
    const id = this.under(e);
    if (id < 0) return;
    if (id < 100) {
      const d = this.dancers[id];
      const taken = new Set(this.dancers.map((x) => x.dance));
      const free = DANCES.filter((n) => !taken.has(n));
      d.dance = free[Math.floor(Math.random() * free.length)];
      d.jump = 0.5;
      void d.m.play(d.dance, { fade: 0.25 });
      audio.play("jump");
    } else {
      const f = this.foes[id - 100];
      f.poke = 0.7;
      if (++f.pokes % 5 === 0) {
        f.big = 2.4;
        audio.play("levelup");
      } else audio.play(f.pokes % 2 ? "jump2" : "hurt", 0.7);
    }
  };

  update(dt: number): void {
    if (this.gone) return;
    this.time += dt;
    const t = this.time, cam = this.stage.camera;
    for (const m of this.meebits) m.update(dt);
    for (const d of this.dancers) {
      d.jump = Math.max(0, d.jump - dt);
      d.m.object.position.y = Math.sin((1 - d.jump / 0.5) * Math.PI) * 0.55 * (d.jump > 0 ? 1 : 0);
    }
    for (const f of this.foes) {
      const beat = Math.abs(Math.sin((t + f.at) * 2.4));
      f.poke = Math.max(0, f.poke - dt);
      f.big = Math.max(0, f.big - dt);
      const k = 1 - f.poke / 0.7; // 0 → 1 through a poke
      const leap = f.poke > 0 ? Math.sin(k * Math.PI) * 1.3 : 0;
      const size = 1 + 0.6 * Math.max(0, Math.min(1, f.big / 0.4, (2.4 - f.big) / 0.3)); // puffs up, holds, shrinks back
      f.g.position.y = f.y + beat * f.hop + leap;
      f.g.rotation.y = f.yaw + (f.poke > 0 ? k * Math.PI * 2 : 0);
      f.g.scale.set(size, size * (1 + (0.5 - beat) * 0.08), size); // a little squash on landing
    }
    // From side to side in front of the Tower, rising and falling a little.
    // Narrower screens stand further back, so nobody is cut off at the sides.
    const fit = Math.min(1.7, Math.max(1, 2.2 / cam.aspect));
    const a = 0.24 * Math.sin(t * 0.13), r = (6.6 + 0.4 * Math.sin(t * 0.09)) * fit;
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
    this.title?.removeEventListener("pointerdown", this.onDown);
    this.title?.removeEventListener("pointermove", this.onMove);
    if (this.title) this.title.style.cursor = "";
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
