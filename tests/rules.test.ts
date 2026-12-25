import { PROPS } from "../src/game/scenery";
import { describe, expect, test } from "vitest";
import { DANCE_LIST, damageScale, difficulty, MAX_HEARTS, GEAR, trainingCoins, wornArmor, nextUnlocked, SPELLS, WEAPONS, boughtLevel, floorsOn, forged, weaponDamage } from "../src/game/catalog";
import { leap, type Collider } from "../src/game/physics";
import { MOTION_NAMES } from "../src/meebits/names";

describe("balance", () => {
  test("a guardian never beats a fully equipped player in one blow, however high the floor", () => {
    const hp = 100 + 20 * MAX_HEARTS;
    const armor = wornArmor(GEAR.map((g) => g.id)).reduce((a, g) => a + g.armor!, 0);
    expect(armor).toBeCloseTo(0.6);
    for (let f = 1; f <= 250; f++) expect(22 * 1.6 * damageScale(f) * (1 - armor)).toBeLessThan(hp);
  });
  test("each level is harder than the last", () => {
    for (let f = 1; f <= 241; f++) expect(difficulty(f + 5)).toBeGreaterThan(difficulty(f));
  });
  test("ids are unique and every dance has its motion", () => {
    for (const list of [WEAPONS, SPELLS, GEAR, DANCE_LIST]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
    for (const d of DANCE_LIST) expect(MOTION_NAMES).toContain(d.id);
  });
});

test("crystal armour replaces the plain one instead of adding up", () => {
  expect(wornArmor(["vest", "crystal-vest", "helmet", "bomb"]).map((g) => g.id)).toEqual(["crystal-vest", "helmet"]);
});

test("the nuclear bomb: 3 times the damage, 5 times the price", () => {
  const [b, n] = ["bomb", "nuke"].map((id) => GEAR.find((g) => g.id === id)!);
  expect([n.damage! / b.damage!, n.price / b.price]).toEqual([3, 5]);
});

test("training pays a little, never much", () => {
  expect(trainingCoins(0, false)).toBe(0);
  expect(trainingCoins(8, false)).toBe(1);
  expect(trainingCoins(99999, true)).toBe(15);
});

describe("progress", () => {
  test("clearing your own level opens the next", () => expect(nextUnlocked(16, 16)).toBe(21));
  test("replaying an old level opens nothing", () => expect(nextUnlocked(16, 1)).toBe(16));
  test("helping a friend higher up skips nothing", () => expect(nextUnlocked(6, 96)).toBe(6));
});

test("Blink never crosses a wall", () => {
  const wall: Collider[] = [
    { kind: "box", minX: 8, maxX: 9, minZ: -9, maxZ: 9 }, { kind: "box", minX: -9, maxX: -8, minZ: -9, maxZ: 9 },
    { kind: "box", minX: -9, maxX: 9, minZ: 7, maxZ: 8 }, { kind: "box", minX: -9, maxX: 9, minZ: -8, maxZ: -7 },
  ];
  for (let a = 0; a < 72; a++) for (const x of [-7, 0, 5, 7.5]) for (const dist of [6, 9.6]) {
    const pos = { x, y: 0, z: 3 } as Parameters<typeof leap>[0];
    leap(pos, { x: Math.sin(a * Math.PI / 36), z: Math.cos(a * Math.PI / 36) }, dist, 0.4, wall, 30);
    expect(Math.abs(pos.x)).toBeLessThanOrEqual(7.601);
    expect(Math.abs(pos.z)).toBeLessThanOrEqual(6.601);
  }
});

test("guardians: every one has a big move of its own to dodge, and none beats a fully equipped player in two blows", async () => {
  const { guardianMoves, hasGuardian, helpAfter } = await import("../src/game/catalog");
  const { guardianOf, monsterInfo } = await import("../src/game/monsters");
  const { monsterKinds } = await import("../src/game/catalog");
  const floors = Array.from({ length: 50 }, (_, i) => i * 5 + 1).filter(hasGuardian);
  expect(floors.slice(0, 4).map((f) => guardianMoves(f).join())).toEqual(["slam", "slam,barrage", "charge,slam", "charge,barrage,slam"]);
  for (const f of floors) {
    expect(guardianMoves(f).length).toBeGreaterThan(0);
    expect(monsterInfo(guardianOf(monsterKinds(f)), f, true).damage * 1.2 * 0.4 * 2).toBeLessThan(200);
  }
  expect([0, 2, 3, 5].map((n) => helpAfter(n).hit)).toEqual([1, 1, 1.3, 1.6]);
});

test("the numbers shown for a level match the monsters that really come", async () => {
  const { guardianOf, monsterCount, monstersFor, ROOMS } = await import("../src/game/monsters");
  const { hasGuardian, monsterKinds } = await import("../src/game/catalog");
  expect([1, 16, 21, 26, 46, 51, 71, 96, 121].map(hasGuardian)).toEqual([false, false, true, false, true, false, true, true, true]); // levels 5 and 10
  for (let f = 1; f <= 200; f++) {
    const kinds = monsterKinds(f), rooms = Array.from({ length: ROOMS }, (_, r) => monstersFor(f, kinds, r));
    expect(rooms.flat()).toHaveLength(monsterCount(f));
    rooms.forEach((list, r) => {
      expect(list).toHaveLength(monsterCount(f, r));
      expect(list.filter((m) => m.boss)).toEqual(hasGuardian(f) && r === ROOMS - 1 ? [{ kind: guardianOf(kinds), boss: true }] : []);
      for (const m of list) expect(kinds).toContain(m.kind);
    });
  }
});

test("weapons: every rank is used, and within a family a stronger weapon ranks higher", async () => {
  const { weaponTier } = await import("../src/game/catalog");
  const { TIER_COLOR } = await import("../src/game/meebitTypes");
  const order = Object.keys(TIER_COLOR);
  expect(new Set(WEAPONS.map(weaponTier)).size).toBe(order.length);
  for (let i = 1; i < 15; i++) {
    if (i % 3) expect(order.indexOf(weaponTier(WEAPONS[i]))).toBeGreaterThan(order.indexOf(weaponTier(WEAPONS[i - 1])));
  }
});

test("each planet's weapon is 5% stronger than the one before, comes out on arrival and keeps the stars", () => {
  const line = WEAPONS.filter((w) => w.style === "earth" || w.planet);
  expect(line.map((w) => w.id)).toEqual(["void-sword", "moon-spear", "mars-bow", "saturn-axe", "sun-hammer", "meteor-sword"]);
  for (let i = 1; i < line.length; i++) {
    const [was, w] = [line[i - 1], line[i]], from = floorsOn(w.planet!)[0];
    expect(w.damage / was.damage).toBeCloseTo(1.05);
    expect(w.cooldown).toBe(was.cooldown);
    expect(w.price).toBeGreaterThan(was.price);
    for (const l of [1, 2, 3]) expect(weaponDamage(w, l)).toBeGreaterThan(weaponDamage(was, l));
    expect([forged(w, from - 5), forged(w, from)]).toEqual([false, true]);
    expect(boughtLevel(w, { [was.id]: 3 })).toBe(3);
    expect(boughtLevel(w, { "wood-sword": 3 })).toBe(1);
  }
});

test("ten levels on Earth, on the Moon, on Mars, on Saturn, on the Sun, then on the Meteorite", async () => {
  const { floorId, floorsOn, MARS_FLOOR, MOON_FLOOR, paletteOf, planetOf, POWER, SATURN_FLOOR, SUN_FLOOR, METEOR_FLOOR, levelOn, themeOf, worldOf } = await import("../src/game/catalog");
  expect([worldOf(MOON_FLOOR - 1), worldOf(MOON_FLOOR), worldOf(MARS_FLOOR - 1), worldOf(MARS_FLOOR)]).toEqual([10, 11, 20, 21]);
  expect([1, 50, 51, 100, 101, 150, 151, 200, 201, 250, 251, 500].map(planetOf)).toEqual(["earth", "earth", "moon", "moon", "mars", "mars", "saturn", "saturn", "sun", "sun", "meteor", "meteor"]);
  expect([floorsOn("earth"), floorsOn("moon"), floorsOn("mars"), floorsOn("saturn"), floorsOn("sun"), floorsOn("meteor")]).toEqual([[1, 46], [51, 96], [101, 146], [151, 196], [201, 246], [251, 296]]);
  // Every number of the old count (five times as many levels) lands on its new level: Moon 9 (59) is now Moon 2.
  expect([1, 5, 6, 46, 50, 51, 59, 100, 101, 105, 180].map(levelOn)).toEqual([1, 1, 2, 10, 10, 1, 2, 10, 1, 1, 6]);
  expect([0, 1, 5, 6, 50, 59, 101, 146, 151, 196, 201, 251, 301, 400].map(floorId)).toEqual([1, 1, 1, 6, 46, 56, 101, 146, 151, 196, 201, 251, 301, 301]);
  expect(new Set([1, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 101, 151, 201, 251].map((f) => paletteOf(worldOf(f)))).size).toBe(15);
  // Every level has a theme of its own, really furnished in its own way, never like the level before.
  const themes = Array.from({ length: 60 }, (_, i) => themeOf(i * 5 + 1));
  expect(new Set(themes.map((x) => x.name.en)).size).toBe(60);
  expect(new Set(themes.map((x) => x.name.fr)).size).toBe(60);
  for (const [a, b] of [[0, 10], [10, 20], [20, 30], [30, 40], [40, 50], [50, 60]]) expect(new Set(themes.slice(a, b).map((x) => `${x.stands} ${x.edges} ${x.air}`)).size).toBe(b - a);
  themes.forEach((x, i) => {
    expect([x.floor, x.wall, x.accent, x.tint].every((c) => c >= 0 && c <= 0xffffff)).toBe(true);
    expect(PROPS).toContain(x.stands);
    expect(PROPS).toContain(x.edges);
    if (i) expect(x.stands).not.toBe(themes[i - 1].stands);
  });
  expect(themeOf(500)).toBeDefined();
  // Things hit harder in step with the monsters' health: arriving on a planet is somewhat harder than arriving on the one before.
  const { difficulty } = await import("../src/game/catalog");
  // … and a little harder each time, on every planet.
  const hits = (f: number) => difficulty(f) / POWER[planetOf(f)];
  for (const f of [MOON_FLOOR, MARS_FLOOR, SATURN_FLOOR, SUN_FLOOR, METEOR_FLOOR]) expect(hits(f + 45)).toBeGreaterThan(hits(f - 5));
  expect(hits(MARS_FLOOR) / hits(MOON_FLOOR)).toBeGreaterThan(1);
  expect(hits(MARS_FLOOR) / hits(MOON_FLOOR)).toBeLessThan(1.3);
  expect(hits(SATURN_FLOOR) / hits(MARS_FLOOR)).toBeGreaterThan(0.8);
  expect(hits(SATURN_FLOOR) / hits(MARS_FLOOR)).toBeLessThan(1.2);
  expect(hits(SUN_FLOOR) / hits(SATURN_FLOOR)).toBeGreaterThan(0.8);
  expect(hits(SUN_FLOOR) / hits(SATURN_FLOOR)).toBeLessThan(1.2);
});

test("the game starts again on the furthest planet reached, without missing the first trip", async () => {
  const { startPlanet } = await import("../src/game/catalog");
  expect([1, 46, 51, 56, 96, 101, 106].map((n) => startPlanet(n, {}))).toEqual(["earth", "earth", "earth", "moon", "moon", "moon", "mars"]);
  expect([startPlanet(51, { moon: true }), startPlanet(101, { moon: true, mars: true })]).toEqual(["moon", "mars"]);
  expect([startPlanet(151, { mars: true }), startPlanet(151, { saturn: true }), startPlanet(156, {})]).toEqual(["mars", "saturn", "saturn"]);
  expect([startPlanet(201, { saturn: true }), startPlanet(201, { sun: true }), startPlanet(251, { sun: true }), startPlanet(251, { meteor: true }), startPlanet(301, {})]).toEqual(["saturn", "sun", "sun", "meteor", "meteor"]);
});

test("each level has its own dances to win, and everyone has the dances of the levels already beaten", async () => {
  const { dancesFor, danceLevel, dancesAt } = await import("../src/game/catalog");
  const { existsSync } = await import("node:fs");
  const all = Array.from({ length: 26 }, (_, i) => dancesFor(i * 5 + 1));
  expect(all.every((l) => l.length === 2)).toBe(true);
  expect(all.flat().map((d) => d.id)).toEqual(DANCE_LIST.slice(1).map((d) => d.id));
  expect(dancesFor(26 * 5 + 1)).toEqual([]);
  all.forEach((l, i) => l.forEach((d) => expect(danceLevel(d.id)).toBe(i * 5 + 1)));
  expect(dancesAt(1)).toEqual([DANCE_LIST[0].id]);
  expect(dancesAt(6)).toEqual([DANCE_LIST[0], ...all[0]].map((d) => d.id));
  expect(dancesAt(6, ["dance-thriller"])[0]).toBe("dance-thriller");
  expect(dancesAt(201)).toHaveLength(DANCE_LIST.length);
  for (const d of DANCE_LIST) expect(existsSync(`public/motions/${d.id}.json`)).toBe(true);
});

test("levels of every planet visited can be picked, but the first trip to one isn't skipped", async () => {
  const { visitedPlanets } = await import("../src/game/catalog");
  expect(visitedPlanets(30, {})).toEqual(["earth"]);
  expect(visitedPlanets(51, {})).toEqual(["earth"]);
  expect(visitedPlanets(51, { moon: true })).toEqual(["moon", "earth"]);
  expect(visitedPlanets(56, {})).toEqual(["moon", "earth"]);
  expect(visitedPlanets(101, { moon: true })).toEqual(["moon", "earth"]);
  expect(visitedPlanets(131, {})).toEqual(["mars", "moon", "earth"]);
  expect(visitedPlanets(201, {})).toEqual(["saturn", "mars", "moon", "earth"]);
  expect(visitedPlanets(251, {})).toEqual(["sun", "saturn", "mars", "moon", "earth"]);
  expect(visitedPlanets(251, { meteor: true })).toEqual(["meteor", "sun", "saturn", "mars", "moon", "earth"]);
});

test("a place in the levels says which level and which room", async () => {
  const { floorIn } = await import("../src/game/proto");
  expect(floorIn("floor:6")).toEqual({ floor: 6, room: 0 });
  expect(floorIn("floor:101/2")).toEqual({ floor: 101, room: 2 });
  for (const a of ["village", "floor:", "floor:6/22", "floor:x"]) expect(floorIn(a)).toEqual({ floor: 0, room: 0 });
});

test("the aliens' whistle is an object, not a spell", async () => {
  const { SPELLS } = await import("../src/game/catalog");
  expect(SPELLS.some((s) => s.id === "whistle")).toBe(false);
});
