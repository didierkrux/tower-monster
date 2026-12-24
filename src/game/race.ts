// The races on Saturn's ring: the rules alone (no drawing, no network), so they can be tested.
// The track is a circle. A racer is `s` metres from the start line along it, `x` metres right of its middle.
// Racers roll forward by themselves: steer round the obstacles, or jump over the low ones.

import type { Text } from "./i18n";
import { seeded } from "./voxel";

/** Radius of the middle of the track, half its width, one lap, and how many laps make a race. */
export const TRACK_R = 62, HALF_W = 5, LAP = Math.PI * 2 * TRACK_R, LAPS = 2, FINISH = LAP * LAPS;
/** The most players in a race, and what they can bet each. */
export const MAX_RACERS = 8, STAKES = [0, 10, 25, 50];
/** What beating the aliens pays. */
export const ALIEN_PRIZE = 15;
/** A shove: how near the other must be (metres along and across the track), and seconds before the next one. */
export const PUSH_S = 3, PUSH_X = 3, PUSH_EVERY = 2.5;
const GRAVITY = 20;
/** Half a racer's width. */
const BODY = 0.42;

export type RideKind = "rollers" | "bike" | "skate";
export interface RideDef {
  id: RideKind;
  name: Text;
  desc: Text;
  /** metres per second */
  speed: number;
  accel: number;
  /** metres per second sideways */
  side: number;
  /** take-off speed */
  jump: number;
}
export const RIDES: RideDef[] = [
  { id: "rollers", name: { fr: "Rollers", en: "Roller skates" }, desc: { fr: "Les plus agiles : tu changes de côté en un clin d'œil.", en: "The nimblest: you change sides in a blink." }, speed: 14.6, accel: 11, side: 9, jump: 7 },
  { id: "bike", name: { fr: "Vélo", en: "Bike" }, desc: { fr: "Le plus rapide, mais il tourne et saute moins bien.", en: "The fastest, but it turns and jumps less well." }, speed: 15.6, accel: 7, side: 6.6, jump: 6.1 },
  { id: "skate", name: { fr: "Skate", en: "Skateboard" }, desc: { fr: "Le roi du saut : il passe par-dessus presque tout.", en: "King of the jump: it clears almost everything." }, speed: 14.9, accel: 9, side: 7.6, jump: 8.8 },
];
export const rideOf = (id: string): RideDef => RIDES.find((r) => r.id === id) ?? RIDES[0];

/**
 * Obstacles: `rock` and `wall` (go round; a rock can be jumped), `bar` (right across: jump), `boost` (a push).
 * Surprises, not there until a racer comes near: a `meteor` falls (its shadow warns), a `pop` crystal bursts out
 * of the ground, an alien (`walker`) crosses.
 */
export type ThingKind = "rock" | "wall" | "bar" | "boost" | "meteor" | "pop" | "walker";
export interface Thing {
  kind: ThingKind;
  s: number;
  x: number;
  /** half its width, and its height (0: flat on the ground) */
  w: number;
  h: number;
  /** a walker's speed sideways */
  vx: number;
}
export const isSurprise = (k: ThingKind): boolean => k === "meteor" || k === "pop" || k === "walker";
/** A surprise shows its warning this far ahead, and is solid this long after. */
export const WAKE_AT = 27, WAKE_FOR = 1;

/** The same obstacles for everyone in the race: they only depend on its seed. */
export function makeCourse(seed: number): Thing[] {
  const rand = seeded(seed), list: Thing[] = [];
  const add = (kind: ThingKind, s: number, x: number, w: number, h: number, vx = 0) => list.push({ kind, s, x, w, h, vx });
  const EDGE = HALF_W - 0.9;
  let last = "";
  for (let s = 48, row = 0; s < FINISH - 22; row++) {
    // A surprise one row in three; never the same kind of row twice.
    let kind: string;
    do kind = row % 3 === 2 ? ["meteor", "pop", "walker"][Math.floor(rand() * 3)] : ["rocks", "rocks", "wall", "bar", "boost"][Math.floor(rand() * 5)];
    while (kind === last);
    last = kind;
    if (kind === "rocks") {
      // Two or three in four places: a way through is always left.
      const spots = [-3.6, -1.2, 1.2, 3.6].sort(() => rand() - 0.5).slice(0, 2 + Math.floor(rand() * 2));
      for (const x of spots) add("rock", s + (rand() - 0.5) * 1.5, x, 0.75, 0.7);
    } else if (kind === "wall") {
      const left = rand() < 0.5 ? -1 : 1;
      add("wall", s, left * 2.35, 2.4, 2.6);
    } else if (kind === "bar") add("bar", s, 0, HALF_W, 0.5);
    else if (kind === "boost") add("boost", s, (rand() * 2 - 1) * (EDGE - 0.6), 1.1, 0);
    else if (kind === "meteor") {
      const x = (rand() * 2 - 1) * 2.2;
      add("meteor", s, x, 1.3, 1.6);
      if (rand() < 0.5) add("meteor", s + 6, x > 0 ? -2.6 : 2.6, 1.1, 1.6);
    } else if (kind === "pop") {
      const x = (rand() * 2 - 1) * 2.6;
      add("pop", s, x, 1.1, 1.5);
      add("pop", s + 1, x > 0 ? x - 3.9 : x + 3.9, 0.8, 1.2);
    } else {
      const from = rand() < 0.5 ? -1 : 1;
      add("walker", s, from * (HALF_W + 0.5), 0.45, 1.25, -from * (2.4 + rand() * 1.4));
    }
    s += 15 + rand() * 7;
  }
  return list.sort((a, b) => a.s - b.s);
}

export type RaceEvent = "jump" | "land" | "hit" | "boost" | "surprise" | "lap" | "finish";
export interface Steer {
  /** -1 left, 1 right */
  x: number;
  brake: boolean;
  jump: boolean;
}

export const inReach = (a: { s: number; x: number }, b: { s: number; x: number }): boolean => Math.abs(a.s - b.s) < PUSH_S && Math.abs(a.x - b.x) < PUSH_X;
/** Which way a shove sends the other: away; from right behind, to the side with more room. */
export const pushWay = (a: { x: number }, b: { x: number }): 1 | -1 => (Math.abs(b.x - a.x) > 0.25 ? (b.x > a.x ? 1 : -1) : b.x > 0 ? -1 : 1);

/** One racer: a player, or an alien. */
export class Racer {
  s = 0;
  y = 0;
  v = 0;
  time = 0;
  /** milliseconds for the whole race, once over the line */
  result = 0;
  /** -1..1, leaning into a turn */
  lean = 0;
  boost = 0;
  /** seconds left on the ground after a hit, and seconds without another one */
  stun = 0;
  safe = 0;
  /** surprises this racer has woken, and for how long */
  readonly woke = new Map<Thing, number>();
  private vy = 0;
  /** sideways speed left from a shove, and seconds before another can count */
  private slide = 0;
  private steady = 0;

  constructor(public ride: RideDef, public x: number, private readonly course: Thing[]) {}

  get airborne(): boolean {
    return this.y > 0 || this.vy > 0;
  }

  /** Where a thing is across the track for this racer. */
  at(t: Thing): number {
    return t.vx ? t.x + t.vx * (this.woke.get(t) ?? 0) : t.x;
  }
  /** Can it be bumped into yet? */
  solid(t: Thing): boolean {
    return !isSurprise(t.kind) || t.kind === "walker" ? !t.vx || this.woke.has(t) : (this.woke.get(t) ?? 0) >= WAKE_FOR;
  }

  /** Pushed to the side by another racer. False when it doesn't count: just pushed, on the ground, or already home. */
  shove(way: number): boolean {
    if (this.steady > 0 || this.stun > 0 || this.result) return false;
    this.slide = Math.sign(way) * 13;
    this.steady = 1.6;
    this.boost = 0;
    this.v *= 0.72;
    return true;
  }

  /**
   * Move on to `to` seconds of the race's own clock, in small steps, so a slow phone rolls exactly as fast as a
   * quick one. After a long pause (the game was hidden) the time goes on without the racer.
   */
  advance(to: number, steer: Steer): RaceEvent[] {
    const out: RaceEvent[] = [], gap = to - this.time;
    if (gap <= 0) return out;
    const move = Math.min(gap, 1), n = Math.ceil(move / 0.034);
    this.time = to - move;
    for (let i = 0; i < n; i++) out.push(...this.step(move / n, i ? { ...steer, jump: false } : steer));
    this.time = to;
    return out;
  }

  step(dt: number, steer: Steer): RaceEvent[] {
    const out: RaceEvent[] = [], r = this.ride, was = this.s, done = this.result > 0;
    this.time += dt;
    this.boost = Math.max(0, this.boost - dt);
    this.stun = Math.max(0, this.stun - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.steady = Math.max(0, this.steady - dt);
    this.slide *= Math.exp(-dt * 5);
    const top = done ? 0 : this.stun > 0 ? 2.5 : r.speed * (this.boost > 0 ? 1.4 : 1) * (steer.brake ? 0.55 : 1);
    if (this.v < top) this.v = Math.min(top, this.v + r.accel * (this.boost > 0 ? 3 : 1) * dt);
    else this.v = Math.max(top, this.v - 9 * dt);
    this.s += this.v * dt;

    const turn = this.stun > 0 || done ? 0 : Math.max(-1, Math.min(1, steer.x));
    this.lean += (turn - this.lean) * Math.min(1, dt * 9);
    this.x = Math.max(-HALF_W + 0.5, Math.min(HALF_W - 0.5, this.x + (this.lean * r.side * Math.min(1, this.v / 6) + this.slide) * dt));

    if (steer.jump && !this.airborne && !this.stun && !done) {
      this.vy = r.jump;
      out.push("jump");
    }
    if (this.airborne) {
      this.y += this.vy * dt - (GRAVITY * dt * dt) / 2;
      this.vy -= GRAVITY * dt;
      if (this.y <= 0) {
        this.y = this.vy = 0;
        out.push("land");
      }
    }

    for (const [t, age] of this.woke) this.woke.set(t, age + dt);
    for (const t of this.course) {
      if (t.s > this.s + WAKE_AT) break;
      if (t.s < was - 1) continue;
      if (isSurprise(t.kind) && !this.woke.has(t)) {
        this.woke.set(t, 0);
        out.push("surprise");
      }
      if (t.s <= was || t.s > this.s || done) continue;
      const near = Math.abs(this.x - this.at(t)) < t.w + BODY;
      if (!near) continue;
      if (t.kind === "boost") {
        if (this.y > 0.4) continue;
        this.boost = 1.3;
        out.push("boost");
      } else if (this.y < t.h && this.solid(t) && !this.safe) {
        this.v *= 0.2;
        this.boost = 0;
        this.stun = 0.55;
        this.safe = 1.5;
        out.push("hit");
      }
    }
    if (!done) {
      if (Math.floor(this.s / LAP) > Math.floor(was / LAP) && this.s < FINISH) out.push("lap");
      if (this.s >= FINISH) {
        this.result = Math.max(1, Math.round((this.time - (this.s - FINISH) / Math.max(1, this.v)) * 1000));
        out.push("finish");
      }
    }
    return out;
  }
}

/** An alien at the handlebars: sees what's ahead, picks a free way, and gets it wrong now and then. */
export class Pilot {
  private readonly missed = new Map<Thing, boolean>();
  private want = 0;
  constructor(readonly racer: Racer, private readonly course: Thing[], private readonly rand: () => number, private readonly care: number) {
    this.want = racer.x;
  }

  steer(): Steer {
    const r = this.racer;
    const seen = this.course.filter((t) => t.s > r.s && t.s < r.s + 17 && (!isSurprise(t.kind) || (r.woke.get(t) ?? 0) > 0.25));
    let jump = false;
    const block = seen.filter((t) => t.kind !== "boost" && this.sees(t));
    const first = block[0];
    if (first) {
      const eta = (first.s - r.s) / Math.max(4, r.v);
      const row = block.filter((t) => t.s < first.s + 3.5);
      if (first.kind === "bar") jump = eta < 0.3;
      else {
        const x = (t: Thing) => r.at(t) + t.vx * eta;
        const free = (at: number) => Math.min(...row.map((t) => Math.abs(at - x(t)) - t.w - BODY));
        if (free(this.want) < 0.25) {
          const spots = Array.from({ length: 19 }, (_, i) => -4.5 + i * 0.5).filter((at) => free(at) >= 0.25);
          if (spots.length) this.want = spots.reduce((a, b) => (Math.abs(b - r.x) < Math.abs(a - r.x) ? b : a));
        }
      }
    } else {
      const push = seen.find((t) => t.kind === "boost" && this.sees(t));
      if (push) this.want = push.x;
    }
    const d = this.want - r.x;
    return { x: Math.abs(d) < 0.15 ? 0 : Math.max(-1, Math.min(1, d * 1.2)), brake: false, jump };
  }

  private sees(t: Thing): boolean {
    if (!this.missed.has(t)) this.missed.set(t, this.rand() > this.care);
    return !this.missed.get(t);
  }
}

/** Where a place on the track is in the world, and the way it faces there. */
export function onTrack(s: number, x: number): { x: number; z: number; yaw: number } {
  const a = s / TRACK_R, r = TRACK_R + x;
  return { x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a + Math.PI / 2 };
}
/** Side by side at the start, `i` of `n`. */
export const gridX = (i: number, n: number): number => (n < 2 ? 0 : -HALF_W + 1 + (i / (n - 1)) * (HALF_W - 1) * 2);

/** 83456 -> "1:23.5" */
export function clock(ms: number): string {
  const s = Math.floor(ms / 100) / 10, m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
}
