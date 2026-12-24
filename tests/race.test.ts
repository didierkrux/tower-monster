import { describe, expect, test } from "vitest";
import { clock, FINISH, gridX, HALF_W, inReach, isSurprise, LAP, LAPS, makeCourse, onTrack, Pilot, pushWay, Racer, RIDES, WAKE_AT } from "../src/game/race";
import { FASTEST_MS, RaceMsg, RaceRoom } from "../src/game/raceRoom";
import { seeded } from "../src/game/voxel";

describe("the course", () => {
  const courses = Array.from({ length: 40 }, (_, i) => makeCourse(i + 1));
  test("is the same for the same seed, and different for another", () => {
    expect(makeCourse(7)).toEqual(makeCourse(7));
    expect(makeCourse(7)).not.toEqual(makeCourse(8));
  });
  test("has obstacles, jumps, boosts and all three surprises", () => {
    const kinds = new Set(courses.flat().map((t) => t.kind));
    expect([...kinds].sort()).toEqual(["bar", "boost", "meteor", "pop", "rock", "walker", "wall"]);
    for (const c of courses) expect(c.filter((t) => isSurprise(t.kind)).length).toBeGreaterThan(8);
  });
  test("leaves the start clear and a way through every row", () => {
    for (const c of courses) {
      expect(c[0].s).toBeGreaterThan(40);
      expect(c.at(-1)!.s).toBeLessThan(FINISH);
      for (const t of c) {
        if (t.kind === "bar" || t.kind === "boost" || t.kind === "walker") continue;
        const row = c.filter((o) => Math.abs(o.s - t.s) < 3 && o.kind !== "boost");
        const free = Array.from({ length: 37 }, (_, i) => -4.5 + i * 0.25).some((x) => row.every((o) => Math.abs(x - o.x) > o.w + 0.45));
        expect(free).toBe(true);
      }
    }
  });
});

describe("riding", () => {
  const race = (ride: number, seed: number, care: number, dt = 1 / 30) => {
    const course = makeCourse(seed), r = new Racer(RIDES[ride], 0, course), p = new Pilot(r, course, seeded(seed * 7 + ride), care);
    let hits = 0, woke = 0, laps = 0;
    for (let i = 0; i < 9000 && !r.result; i++) for (const e of r.step(dt, p.steer())) {
      if (e === "hit") hits++;
      if (e === "surprise") woke++;
      if (e === "lap") laps++;
    }
    return { ms: r.result, hits, woke, laps };
  };
  test("a careful rider gets round with few bumps, whatever the ride", () => {
    const all = RIDES.map((_, k) => Array.from({ length: 24 }, (_, i) => race(k, i + 1, 1)));
    const mean = all.map((l) => l.reduce((a, r) => a + r.ms, 0) / l.length);
    for (const l of all) for (const r of l) {
      expect(r.laps).toBe(LAPS - 1);
      expect(r.woke).toBeGreaterThan(8);
      expect(r.ms).toBeGreaterThan(FASTEST_MS);
      expect(r.hits).toBeLessThan(8);
    }
    // No ride is the obvious best.
    expect(Math.max(...mean) / Math.min(...mean)).toBeLessThan(1.06);
  });
  test("careless riders lose time", () => {
    const sum = (care: number) => Array.from({ length: 12 }, (_, i) => race(0, i + 1, care).ms).reduce((a, b) => a + b);
    expect(sum(0.5)).toBeGreaterThan(sum(1) * 1.05);
  });
  test("a slower screen gives about the same time", () => {
    expect(Math.abs(race(1, 3, 1, 1 / 60).ms - race(1, 3, 1, 1 / 20).ms)).toBeLessThan(4000);
  });
  test("a bump is followed by a moment without another", () => {
    const course = makeCourse(5).filter((t) => t.kind === "bar").slice(0, 1), r = new Racer(RIDES[0], 0, course);
    const seen: string[] = [];
    for (let i = 0; i < 600; i++) seen.push(...r.step(1 / 60, { x: 0, brake: false, jump: false }));
    expect(seen.filter((e) => e === "hit")).toHaveLength(1);
  });
  test("a surprise only comes when a racer is near, and lets them react", () => {
    const course = makeCourse(9), r = new Racer(RIDES[1], 0, course), first = course.find((t) => isSurprise(t.kind))!;
    while (!r.woke.has(first)) r.step(1 / 60, { x: 0, brake: false, jump: true });
    expect(first.s - r.s).toBeGreaterThan(WAKE_AT - 1);
    expect(first.s - r.s).toBeLessThanOrEqual(WAKE_AT);
  });
});

test("the track is a circle, ridden facing forward", () => {
  const a = onTrack(0, 0), b = onTrack(0.5, 0), c = onTrack(LAP, 0);
  expect(c.x).toBeCloseTo(a.x);
  expect(Math.sin(a.yaw)).toBeCloseTo((b.x - a.x) / 0.5, 1);
  expect(Math.hypot(onTrack(30, 2).x, onTrack(30, 2).z)).toBeCloseTo(Math.hypot(a.x, a.z) + 2);
  expect(Math.max(...Array.from({ length: 8 }, (_, i) => Math.abs(gridX(i, 8))))).toBeLessThan(HALF_W);
  expect(clock(83456)).toBe("1:23.4");
});

/** Players on the ring, each seeing the others under ids of their own, with their own clock and a slow link. */
class World {
  t = 1000;
  rooms: Record<string, { room: RaceRoom; log: string[]; here: boolean; skew: number; says: { clock: number; result: number } }> = {};
  drop = false;
  private post: { at: number; go: () => void }[] = [];
  constructor(names: string[], private readonly delay: () => number = () => 0) {
    names.forEach((me, i) => {
      const log: string[] = [], skew = i * 71_234;
      const room = new RaceRoom({
        me, name: () => me.toUpperCase(), now: () => this.t + skew,
        whereIs: (u) => (this.rooms[u]?.here ? `net-${me}-${u}` : ""),
        progress: (u) => this.rooms[u]?.says ?? null,
        send: (m: RaceMsg) => {
          if (this.drop) return;
          const copy = JSON.stringify(m);
          for (const [other, r] of Object.entries(this.rooms)) if (other !== me && r.here && this.rooms[me].here) {
            const go = () => r.room.receive(`net-${other}-${me}`, JSON.parse(copy)), wait = this.delay();
            if (wait) this.post.push({ at: this.t + wait, go });
            else go();
          }
        },
      }, { start: () => log.push("start"), end: () => log.push("end"), gone: () => log.push("gone"), change: () => {}, push: (by, to, way) => log.push(`push ${by} ${to} ${way}`) });
      this.rooms[me] = { room, log, here: true, skew, says: { clock: 0, result: 0 } };
    });
  }
  run(ms: number): void {
    for (let i = 0; i < ms; i += 20) {
      this.t += 20;
      const due = this.post.filter((x) => x.at <= this.t);
      this.post = this.post.filter((x) => x.at > this.t);
      for (const x of due) x.go();
      for (const [n, r] of Object.entries(this.rooms)) if (r.here) {
        r.room.update();
        // Twice a second, their state says how far the race is for them.
        if (this.t % 500 < 20) r.says = { clock: ["run", "over"].includes(r.room.state) ? r.room.clock : 0, result: r.room.times.get(n) ?? 0 };
      }
    }
  }
  /** Until the race's clock is at `ms` for `n`. */
  until(n: string, ms: number): void {
    while (this.of(n).clock < ms) this.run(20);
  }
  /** `n` crosses the line now. */
  home(n: string): void {
    this.of(n).finished(Math.round(this.of(n).clock));
  }
  of(n: string): RaceRoom {
    return this.rooms[n].room;
  }
  logs(n: string, what: string): number {
    return this.rooms[n].log.filter((x) => x === what).length;
  }
}

describe("racing with friends", () => {
  const ALL = ["ana", "ben", "cleo"];
  const started = (stake = 25, delay?: () => number) => {
    const w = new World(ALL, delay);
    w.of("ana").ride = "bike";
    w.of("ana").open(stake);
    w.run(2500);
    const id = w.of("ana").id;
    w.of("ben").join(id);
    w.of("cleo").join(id);
    w.run(4000);
    return w;
  };
  /** A slow, uneven link: 0.1 to 0.7 s each way. */
  const slow = (seed: number) => {
    const rand = seeded(seed);
    return () => 100 + rand() * 600;
  };
  test("everyone sees who joined, and starts on the same course", () => {
    const w = started();
    for (const n of ALL) expect(w.of(n).racers.map((r) => r.u).sort()).toEqual(ALL);
    w.of("cleo").setRide("skate");
    expect(w.of("ana").racers.find((r) => r.u === "cleo")!.ride).toBe("skate");
    w.of("ben").go(); // not the one who opened it
    expect(w.of("ben").state).toBe("open");
    w.of("ana").go();
    for (const n of ALL) {
      expect(w.of(n).state).toBe("run");
      expect(w.of(n).seed).toBe(w.of("ana").seed);
      expect(w.of(n).pot).toBe(75);
    }
    expect(w.of("ana").offers.size + w.of("ben").offers.size).toBe(0);
  });
  test("no false starts: everyone's clock says the same, whatever their device and their connection", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const w = started(10, slow(seed));
      w.of("ana").go();
      w.run(3500);
      const clocks = ALL.map((n) => w.of(n).clock);
      for (const n of ALL) expect(w.logs(n, "start")).toBe(1);
      expect(Math.max(...clocks)).toBeLessThan(0); // nobody has left yet
      expect(Math.max(...clocks) - Math.min(...clocks)).toBeLessThan(250);
    }
  });
  test("the first over the line wins, on every screen, even on slow connections", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const w = started(25, slow(seed));
      w.of("ana").go();
      w.run(3000);
      w.until("ana", 50_000);
      w.home("cleo");
      w.run(400);
      w.home("ana");
      w.run(900);
      w.home("ben");
      w.run(5000);
      for (const n of ALL) {
        expect(w.of(n).winner?.u).toBe("cleo");
        expect(w.logs(n, "end")).toBe(1);
        expect(w.of(n).ranking().map((r) => r.u)).toEqual(["cleo", "ana", "ben"]);
      }
    }
  });
  test("the winner is only named once nobody can have been faster", () => {
    const w = started();
    w.of("ana").go();
    w.until("ana", 52_000);
    w.drop = true; // ben is home first, but nobody hears it yet
    w.rooms.ben.says = { clock: 51_000, result: 0 };
    const says = w.rooms.ben.says;
    w.of("ben").finished(51_500);
    w.of("ana").finished(52_000);
    for (let i = 0; i < 100; i++) {
      w.t += 20;
      w.rooms.ben.says = says;
      w.of("ana").update();
    }
    expect(w.of("ana").state).toBe("run");
    w.drop = false;
    w.run(2000);
    for (const n of ALL) expect(w.of(n).winner?.u).toBe("ben");
  });
  test("someone who vanishes doesn't hold up the result", () => {
    const w = started();
    w.of("ana").go();
    w.until("ana", 50_000);
    w.rooms.cleo.here = false;
    w.home("ana");
    w.run(1500);
    expect(w.of("ana").winner?.u).toBe("ana");
    expect(w.of("ben").winner?.u).toBe("ana");
  });
  test("a start lost on the way is said again", () => {
    const w = started();
    w.drop = true;
    w.of("ana").go();
    w.run(1500);
    expect(w.of("ben").state).toBe("open");
    w.drop = false;
    w.run(1000);
    expect(w.of("ben").state).toBe("run");
    expect(Math.abs(w.of("ben").clock - w.of("ana").clock)).toBeLessThan(5);
    expect(w.logs("ben", "start")).toBe(1);
  });
  test("made-up times are ignored", () => {
    const w = started();
    w.of("ana").go();
    w.run(15_000);
    w.of("ben").finished(5000);
    w.of("cleo").finished(300_000);
    w.run(200);
    expect(w.of("ana").times.size).toBe(0);
  });
  test("nobody can change the stake after someone joined, or start another player's race", () => {
    const w = started(10), ben = w.of("ben"), host = "net-ben-ana", id = ben.id, racers = ben.racers;
    const go = { t: "race", v: 2, op: "go", id, seed: 5, at: 5000, now: 0 };
    ben.receive(host, { ...go, stake: 50, racers });
    expect(ben.state).toBe("open");
    ben.receive("net-ben-cleo", { ...go, stake: 10, racers });
    expect(ben.state).toBe("open");
    ben.receive(host, { ...go, stake: 10, racers: racers.filter((r) => r.u !== "ben") });
    expect(ben.state).toBe("open");
    ben.receive(host, { ...go, stake: 10, racers, at: 9e9 });
    expect(ben.state).toBe("open");
    ben.receive(host, { t: "race", v: 2, op: "offer", id: "x", stake: 999, racers });
    ben.receive(host, { t: "race", op: "offer", id: "y", stake: 10, racers }); // an older version of the game
    expect(ben.offers.has("x") || ben.offers.has("y")).toBe(false);
  });
  test("if the one who opened it goes, it's called off and nothing is paid", () => {
    const w = started();
    w.rooms.ana.here = false;
    w.run(9000);
    expect(w.of("ben").state).toBe("none");
    expect(w.rooms.ben.log).toEqual(["gone"]);
    const v = started();
    v.of("ana").leave();
    expect(v.rooms.cleo.log).toEqual(["gone"]);
  });
  test("someone who leaves before the start is taken off the list; during it, their stake stays", () => {
    const w = started();
    w.rooms.cleo.here = false;
    w.run(2000);
    expect(w.of("ben").racers).toHaveLength(2);
    w.of("ana").go();
    w.run(6000);
    w.of("ben").leave();
    expect(w.of("ana").quit.has("ben")).toBe(true);
    w.until("ana", 50_000);
    w.home("ana");
    w.run(500);
    expect(w.of("ana").winner?.u).toBe("ana");
    expect(w.of("ana").pot).toBe(50);
    expect(w.of("ana").ranking().map((r) => r.u)).toEqual(["ana", "ben"]);
  });
  test("a shove reaches everyone in the race, and only names racers", () => {
    const w = started();
    w.of("ana").push("ben", 1);
    expect(w.logs("ben", "push ana ben 1")).toBe(0); // not before the race
    w.of("ana").go();
    w.of("ana").push("ben", 1);
    w.of("ana").push("zoe", 1);
    expect(w.rooms.ben.log.filter((x) => x.startsWith("push"))).toEqual(["push ana ben 1"]);
    expect(w.logs("cleo", "push ana ben 1")).toBe(1);
  });
});

test("a shove moves a racer aside once, then not again for a moment", () => {
  const r = new Racer(RIDES[0], 0, []), steer = { x: 0, brake: false, jump: false };
  for (let i = 0; i < 120; i++) r.step(1 / 60, steer);
  const v = r.v;
  expect(r.shove(1)).toBe(true);
  expect(r.shove(1)).toBe(false);
  for (let i = 0; i < 60; i++) r.step(1 / 60, steer);
  expect(r.x).toBeGreaterThan(1.8);
  expect(r.x).toBeLessThan(3.2);
  expect(r.v).toBeGreaterThan(v * 0.9); // back up to speed within a second
  expect(pushWay({ x: 0 }, { x: 2 })).toBe(1);
  expect(pushWay({ x: 3 }, { x: 3 })).toBe(-1); // from right behind: to the side with more room
  expect(inReach({ s: 10, x: 0 }, { s: 12, x: 1 })).toBe(true);
  expect(inReach({ s: 10, x: 0 }, { s: 16, x: 0 })).toBe(false);
});

test("a slow phone rolls exactly as far as a quick one in the same time", () => {
  const far = (fps: number) => {
    const r = new Racer(RIDES[1], 0, []);
    for (let i = 1; i <= 20 * fps; i++) r.advance(i / fps, { x: 0, brake: false, jump: false });
    return r;
  };
  const quick = far(60), slow = far(8);
  expect(Math.abs(quick.s - slow.s)).toBeLessThan(1);
  expect(slow.time).toBeCloseTo(20);
  const hidden = new Racer(RIDES[1], 0, []);
  hidden.advance(1, { x: 0, brake: false, jump: false });
  hidden.advance(31, { x: 0, brake: false, jump: false });
  expect(hidden.time).toBe(31);
  expect(hidden.s).toBeLessThan(25); // the race went on without them
});
