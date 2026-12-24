import { describe, expect, test } from "vitest";
import { clock, FINISH, gridX, HALF_W, isSurprise, LAP, LAPS, makeCourse, onTrack, Pilot, Racer, RIDES, WAKE_AT } from "../src/game/race";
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

/** Players on the ring, each seeing the others under ids of their own. */
class World {
  t = 1000;
  rooms: Record<string, { room: RaceRoom; log: string[]; here: boolean }> = {};
  drop = false;
  constructor(names: string[]) {
    for (const me of names) {
      const log: string[] = [];
      const room = new RaceRoom({
        me, name: () => me.toUpperCase(), now: () => this.t,
        whereIs: (u) => (this.rooms[u]?.here ? `net-${me}-${u}` : ""),
        send: (m: RaceMsg) => {
          if (this.drop) return;
          const copy = JSON.stringify(m);
          for (const [other, r] of Object.entries(this.rooms)) if (other !== me && r.here && this.rooms[me].here) r.room.receive(`net-${other}-${me}`, JSON.parse(copy));
        },
      }, { start: () => log.push("start"), end: () => log.push("end"), gone: () => log.push("gone"), change: () => {} });
      this.rooms[me] = { room, log, here: true };
    }
  }
  run(ms: number): void {
    for (let i = 0; i < ms; i += 100) {
      this.t += 100;
      for (const r of Object.values(this.rooms)) if (r.here) r.room.update();
    }
  }
  of(n: string): RaceRoom {
    return this.rooms[n].room;
  }
}

describe("racing with friends", () => {
  const started = (stake = 25) => {
    const w = new World(["ana", "ben", "cleo"]);
    w.of("ana").ride = "bike";
    w.of("ana").open(stake);
    const id = w.of("ana").id;
    w.of("ben").join(id);
    w.of("cleo").join(id);
    w.run(500);
    return w;
  };
  test("everyone sees who joined, and starts on the same course", () => {
    const w = started();
    for (const n of ["ana", "ben", "cleo"]) expect(w.of(n).racers.map((r) => r.u).sort()).toEqual(["ana", "ben", "cleo"]);
    w.of("cleo").setRide("skate");
    expect(w.of("ana").racers.find((r) => r.u === "cleo")!.ride).toBe("skate");
    w.of("ben").go(); // not the one who opened it
    expect(w.of("ben").state).toBe("open");
    w.of("ana").go();
    for (const n of ["ana", "ben", "cleo"]) {
      expect(w.of(n).state).toBe("run");
      expect(w.of(n).seed).toBe(w.of("ana").seed);
      expect(w.of(n).pot).toBe(75);
    }
    expect(w.of("ana").offers.size + w.of("ben").offers.size).toBe(0);
  });
  test("the best time takes the pot, on every screen", () => {
    const w = started();
    w.of("ana").go();
    w.run(52_000);
    w.of("ana").finished(52_000);
    w.run(400);
    w.of("ben").finished(51_900); // started a little later, was faster
    w.run(4000);
    for (const n of ["ana", "ben", "cleo"]) {
      expect(w.of(n).winner?.u).toBe("ben");
      expect(w.rooms[n].log.filter((x) => x === "end")).toHaveLength(1);
    }
    w.of("cleo").finished(56_000);
    w.run(1500);
    expect(w.of("ana").ranking().map((r) => r.u)).toEqual(["ben", "ana", "cleo"]);
  });
  test("a time lost on the way is said again", () => {
    const w = started();
    w.of("ana").go();
    w.run(50_000);
    w.drop = true;
    w.of("cleo").finished(50_000);
    w.run(1000);
    w.drop = false;
    w.run(5000);
    expect(w.of("ben").winner?.u).toBe("cleo");
  });
  test("made-up times are ignored", () => {
    const w = started();
    w.of("ana").go();
    w.run(10_000);
    w.of("ben").finished(5000);
    w.of("cleo").finished(300_000);
    w.run(200);
    expect(w.of("ana").times.size).toBe(0);
  });
  test("nobody can change the stake after someone joined, or start another player's race", () => {
    const w = started(10), ben = w.of("ben"), host = "net-ben-ana", id = ben.id, racers = ben.racers;
    ben.receive(host, { t: "race", op: "go", id, seed: 5, stake: 50, racers });
    expect(ben.state).toBe("open");
    ben.receive("net-ben-cleo", { t: "race", op: "go", id, seed: 5, stake: 10, racers });
    expect(ben.state).toBe("open");
    ben.receive(host, { t: "race", op: "go", id, seed: 5, stake: 10, racers: racers.filter((r) => r.u !== "ben") });
    expect(ben.state).toBe("open");
    ben.receive(host, { t: "race", op: "offer", id: "x", stake: 999, racers });
    expect(ben.offers.has("x")).toBe(false);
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
    w.of("ben").leave();
    w.run(50_000);
    w.of("ana").finished(50_000);
    w.run(4000);
    expect(w.of("ana").winner?.u).toBe("ana");
    expect(w.of("ana").pot).toBe(50);
  });
});

test("shows who gave up, last, and their stake stays in the pot", () => {
  let now = 0;
  const sent: any[] = [], room = new RaceRoom({ me: "me", name: () => "Me", now: () => now, send: (m) => sent.push(m), whereIs: (u) => (u === "me" ? "" : `net-${u}`) },
    { start() {}, end() {}, gone() {}, change() {} });
  room.open(25);
  for (const u of ["a", "b"]) room.receive(`net-${u}`, { op: "join", id: room.id, me: { u, name: u, ride: "bike" } });
  room.go();
  room.receive("net-a", { op: "leave", id: room.id });
  now = 60_000;
  room.finished(55_000);
  expect(room.pot).toBe(75);
  expect(room.quit.has("a")).toBe(true);
  expect(room.ranking().map((r) => r.u)).toEqual(["me", "b", "a"]);
});
