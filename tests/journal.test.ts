import { beforeEach, expect, test } from "vitest";
import { clearJournal, noteDeath, noteTry, noteWin, readJournal, report } from "../src/game/journal";

const data = new Map<string, string>();
beforeEach(() => {
  data.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k),
  };
});

test("the journal counts tries, wins and defeats per level", () => {
  noteTry(6); noteTry(6); noteTry(6); noteWin(6);
  noteDeath(6, 1, "goblin"); noteDeath(6, 1, "goblin"); noteDeath(6, 2, "golem!");
  noteTry(1); noteWin(1);
  const r = report();
  expect(r.map((x) => x.floor)).toEqual([6, 1]); // the deadliest first
  expect(r[0]).toMatchObject({ tries: 3, wins: 1, deaths: 3, room: 1, by: "goblin", byCount: 2 });
  expect(r[0].winRate).toBeCloseTo(1 / 3);
  expect(r[1]).toMatchObject({ deaths: 0, room: null, by: null, winRate: 1 });
});

test("a broken or foreign journal is read as empty, and clearing empties it", () => {
  expect(readJournal("not json")).toEqual({});
  expect(readJournal('{"6":{"tries":"many","by":{"<b>":3,"bat":2},"rooms":[1]},"x":{"tries":1}}')).toEqual({ "6": { tries: 0, wins: 0, deaths: 0, rooms: [1, 0, 0], by: { bat: 2 } } });
  noteTry(11);
  clearJournal();
  expect(report()).toEqual([]);
});
