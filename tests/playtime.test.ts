import { beforeEach, expect, test, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
vi.stubGlobal("document", { addEventListener() {}, visibilityState: "hidden" });
vi.stubGlobal("window", { setTimeout: () => 1 });
vi.mock("../src/game/cloud", () => ({ getCopy: async () => null, putCopy: async () => true }));
const { addPlay, createAccount, deleteAccount, keepPlay, loadSave, mergeSaves, newSave, parentCodes, playSession, useAccount, writeSave } = await import("../src/game/save");
const { ageNow, breakLeft, clock, limitOf, mergeSessions, parseAge } = await import("../src/game/playtime");

const MIN = 60_000, now = Date.now();
beforeEach(() => store.clear());

test("limits by age; none from 18 or without an age", () => {
  const min = (age: number | null) => (limitOf({ age, at: now }, now) ?? 0) / 60;
  expect([5, 6, 8, 9, 11, 12, 14, 15, 17, 18, 40, null].map(min)).toEqual([20, 30, 30, 45, 45, 60, 60, 90, 90, 0, 0, 0]);
  expect(ageNow({ age: 8, at: now }, now + 366 * 86_400_000)).toBe(9);
  expect([parseAge(""), parseAge("10"), parseAge("0"), parseAge("9.5")]).toEqual([null, 10, "bad", "bad"]);
  expect(clock(65)).toBe("1:05");
});

test("a session goes on after a short pause and starts again after a break", () => {
  const a = createAccount("Kid", { age: 10, at: now, code: "1234" });
  if (typeof a === "string") throw new Error(a);
  useAccount(a.id);
  addPlay(600, 0, now);
  addPlay(60, 0, now + 10 * MIN);
  expect(playSession(a.id, now + 20 * MIN).sec).toBe(660);
  expect(breakLeft(playSession(a.id, now + 20 * MIN), now + 20 * MIN)).toBe(20 * 60);
  expect(playSession(a.id, now + 40 * MIN).sec).toBe(0);
  expect(parentCodes()).toEqual(["1234"]);
  deleteAccount(a.id);
  expect([...store.keys()].some((k) => k.includes(a.id))).toBe(false);
});

test("the session and the latest age follow the account", () => {
  const s = (sec: number, at: number) => ({ sec, extra: 0, at });
  expect(mergeSessions(s(900, now), s(300, now + 5 * MIN))).toMatchObject({ sec: 900, at: now + 5 * MIN });
  expect(mergeSessions(s(900, now), s(5, now + 31 * MIN))!.sec).toBe(5);
  const old = { ...newSave(), guard: { age: 40, at: 1 } }, set = { ...newSave(), guard: { age: 9, at: 2 } };
  expect(mergeSaves(old, set).guard!.age).toBe(9);
  expect(mergeSaves(set, old).guard!.age).toBe(9);
});

test("time played is saved for other devices, but an idle game never looks newer", () => {
  const a = createAccount("Kid", { age: 10, at: now });
  if (typeof a === "string") throw new Error(a);
  useAccount(a.id);
  const key = [...store.keys()].find((k) => k.endsWith(":t"))!;
  store.set(key, "123");
  writeSave(loadSave());
  keepPlay();
  expect(store.get(key)).toBe("123");
  addPlay(100);
  keepPlay();
  expect(loadSave().play!.sec).toBe(100);
  expect(store.get(key)).not.toBe("123");
});
