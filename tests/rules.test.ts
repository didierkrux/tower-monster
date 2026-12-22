import { PROPS } from "../src/game/scenery";
import { describe, expect, test } from "vitest";
import { DANCE_LIST, damageScale, difficulty, MAX_HEARTS, GEAR, trainingCoins, wornArmor, nextUnlocked, SPELLS, WEAPONS } from "../src/game/catalog";
import { leap, type Collider } from "../src/game/physics";
import { MOTION_NAMES } from "../src/meebits/names";

describe("balance", () => {
  test("a guardian never beats a fully equipped player in one blow, however high the floor", () => {
    const hp = 100 + 20 * MAX_HEARTS;
    const armor = wornArmor(GEAR.map((g) => g.id)).reduce((a, g) => a + g.armor!, 0);
    expect(armor).toBeCloseTo(0.6);
    for (let f = 1; f <= 200; f++) expect(22 * 1.6 * damageScale(f) * (1 - armor)).toBeLessThan(hp);
  });
  test("each level of a world, and each world, is harder than the last", () => {
    for (let f = 1; f <= 195; f++) expect(difficulty(f + 5)).toBeGreaterThan(difficulty(f));
    for (const w of [0, 1, 4, 9]) for (let l = 1; l < 5; l++) expect(difficulty(w * 5 + l + 1)).toBeGreaterThan(difficulty(w * 5 + l));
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
  test("clearing your own level opens the next", () => expect(nextUnlocked(4, 4)).toBe(5));
  test("replaying an old level opens nothing", () => expect(nextUnlocked(4, 1)).toBe(4));
  test("helping a friend higher up skips nothing", () => expect(nextUnlocked(2, 20)).toBe(2));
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

test("the numbers shown for a level match the monsters that really come", async () => {
  const { guardianOf, monsterCount, monstersFor } = await import("../src/game/monsters");
  const { monsterKinds } = await import("../src/game/catalog");
  for (let f = 1; f <= 40; f++) {
    const kinds = monsterKinds(f), list = monstersFor(f, kinds, f % 5 === 0);
    expect(list).toHaveLength(monsterCount(f));
    if (f % 5 === 0) expect(list[0]).toEqual({ kind: guardianOf(kinds), boss: true });
    for (const m of list) expect(kinds).toContain(m.kind);
  }
});

test("weapons: every rank is used, and within a family a stronger weapon ranks higher", async () => {
  const { weaponTier } = await import("../src/game/catalog");
  const { TIER_COLOR } = await import("../src/game/meebitTypes");
  const order = Object.keys(TIER_COLOR);
  expect(new Set(WEAPONS.map(weaponTier)).size).toBe(order.length);
  for (let i = 1; i < WEAPONS.length; i++) {
    if (i % 3) expect(order.indexOf(weaponTier(WEAPONS[i]))).toBeGreaterThan(order.indexOf(weaponTier(WEAPONS[i - 1])));
  }
});

test("fifty levels on Earth, fifty on the Moon, then Mars", async () => {
  const { floorsOn, MARS_FLOOR, MOON_FLOOR, paletteOf, planetOf, POWER, levelOn, themeOf, worldOf } = await import("../src/game/catalog");
  expect([worldOf(MOON_FLOOR - 1), worldOf(MOON_FLOOR), worldOf(MARS_FLOOR - 1), worldOf(MARS_FLOOR)]).toEqual([10, 11, 20, 21]);
  expect([1, 50, 51, 100, 101, 500].map(planetOf)).toEqual(["earth", "earth", "moon", "moon", "mars", "mars"]);
  expect([floorsOn("earth"), floorsOn("moon"), floorsOn("mars")]).toEqual([[1, 50], [51, 100], [101, Infinity]]);
  expect([1, 50, 51, 100, 101, 180].map(levelOn)).toEqual([1, 50, 1, 50, 1, 80]);
  expect(new Set([1, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 101].map((f) => paletteOf(worldOf(f)))).size).toBe(12);
  // Every level has a theme of its own, really furnished in its own way, never like the level before.
  const themes = Array.from({ length: 150 }, (_, i) => themeOf(i + 1));
  expect(new Set(themes.map((x) => x.name.en)).size).toBe(150);
  expect(new Set(themes.map((x) => x.name.fr)).size).toBe(150);
  for (const from of [0, 50, 100]) expect(new Set(themes.slice(from, from + 50).map((x) => `${x.stands} ${x.edges} ${x.air}`)).size).toBe(50);
  themes.forEach((x, i) => {
    expect([x.floor, x.wall, x.accent, x.tint].every((c) => c >= 0 && c <= 0xffffff)).toBe(true);
    expect(PROPS).toContain(x.stands);
    expect(PROPS).toContain(x.edges);
    if (i) expect(x.stands).not.toBe(themes[i - 1].stands);
  });
  expect(themeOf(151)).toBe(themeOf(101));
  // Things hit harder in step with the monsters' health: arriving on Mars is about as hard as arriving on the moon.
  const { difficulty } = await import("../src/game/catalog");
  const hits = (f: number) => difficulty(f) / POWER[planetOf(f)];
  expect(hits(MARS_FLOOR) / hits(MOON_FLOOR)).toBeGreaterThan(0.8);
  expect(hits(MARS_FLOOR) / hits(MOON_FLOOR)).toBeLessThan(1.1);
});

test("the game starts again on the furthest planet reached, without missing the first trip", async () => {
  const { startPlanet } = await import("../src/game/catalog");
  expect([1, 50, 51, 52, 100, 101, 102].map((n) => startPlanet(n, {}))).toEqual(["earth", "earth", "earth", "moon", "moon", "moon", "mars"]);
  expect([startPlanet(51, { moon: true }), startPlanet(101, { moon: true, mars: true })]).toEqual(["moon", "mars"]);
});

test("each level has its own dance to win, and everyone has the dances of the levels already beaten", async () => {
  const { danceFor, danceLevel, dancesAt } = await import("../src/game/catalog");
  const { existsSync } = await import("node:fs");
  expect(new Set(Array.from({ length: 50 }, (_, i) => danceFor(i + 1)!.id)).size).toBe(50);
  expect(danceFor(DANCE_LIST.length)).toBeUndefined();
  expect(danceLevel(danceFor(17)!.id)).toBe(17);
  expect(dancesAt(1)).toEqual([DANCE_LIST[0].id]);
  expect(dancesAt(2)).toContain(danceFor(1)!.id);
  expect(dancesAt(2)).not.toContain(danceFor(2)!.id);
  expect(dancesAt(3, ["dance-thriller"])[0]).toBe("dance-thriller");
  expect(dancesAt(101)).toHaveLength(DANCE_LIST.length);
  for (const d of DANCE_LIST) expect(existsSync(`public/motions/${d.id}.json`)).toBe(true);
});

test("levels of every planet visited can be picked, but the first trip to one isn't skipped", async () => {
  const { visitedPlanets } = await import("../src/game/catalog");
  expect(visitedPlanets(30, {})).toEqual(["earth"]);
  expect(visitedPlanets(51, {})).toEqual(["earth"]);
  expect(visitedPlanets(51, { moon: true })).toEqual(["moon", "earth"]);
  expect(visitedPlanets(59, {})).toEqual(["moon", "earth"]);
  expect(visitedPlanets(101, { moon: true })).toEqual(["moon", "earth"]);
  expect(visitedPlanets(130, {})).toEqual(["mars", "moon", "earth"]);
});
