import { expect, test } from "vitest";
import { BOYS, GIRLS, SKINS, SKINS_ON_SHOW, skinPrice, TYPE_PRICE } from "../src/game/catalog";
import { meebitType, TYPE_COUNT, type MeebitType } from "../src/game/meebitTypes";

test("the type list matches the official totals", () => {
  expect(TYPE_COUNT).toEqual({ human: 18881, pig: 711, elephant: 256, robot: 72, skeleton: 57, visitor: 18, dissected: 5 });
  expect([6863, 8369, 10761, 16192, 19421].map(meebitType)).toEqual(Array(5).fill("dissected"));
  expect([7, 45, 517, 155, 776, 2000].map(meebitType)).toEqual(["elephant", "pig", "robot", "skeleton", "visitor", "human"]);
});

test("the rarer, the dearer", () => {
  const types = (Object.keys(TYPE_COUNT) as MeebitType[]).sort((a, b) => TYPE_COUNT[b] - TYPE_COUNT[a]);
  for (let i = 1; i < types.length; i++) expect(TYPE_PRICE[types[i]]).toBeGreaterThan(TYPE_PRICE[types[i - 1]]);
  for (const s of SKINS) expect(s.price).toBeLessThanOrEqual(TYPE_PRICE[meebitType(s.token)]);
  expect(skinPrice(16192)).toBe(20000);
});

test("every type stands in the shop, and no Meebit is listed twice", () => {
  expect(new Set(SKINS.slice(0, SKINS_ON_SHOW).map((s) => meebitType(s.token))).size).toBe(7);
  expect(new Set(SKINS.map((s) => s.token)).size).toBe(SKINS.length);
});

test("as many girls as boys, in the shop and on show, and all of them human", () => {
  const count = (list: typeof SKINS, set: Set<number>) => list.filter((s) => set.has(s.token)).length;
  for (const list of [SKINS, SKINS.slice(0, SKINS_ON_SHOW)]) expect(count(list, GIRLS)).toBe(count(list, BOYS));
  expect(count(SKINS, GIRLS)).toBe(GIRLS.size);
  for (const s of SKINS) expect(GIRLS.has(s.token) || BOYS.has(s.token)).toBe(meebitType(s.token) === "human");
});
