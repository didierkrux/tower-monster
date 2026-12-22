import { beforeEach, expect, test, vi } from "vitest";

const store = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
vi.stubGlobal("document", { addEventListener() {}, visibilityState: "hidden" });
vi.stubGlobal("window", { setTimeout: () => 1 });
vi.mock("../src/game/cloud", () => ({ getCopy: async () => null, putCopy: async () => true }));
const { createAccount, deleteAccount, loadSave, loadTeam, mergeSaves, newSave, renameAccount, saveTeam, useAccount, writeSave } = await import("../src/game/save");

beforeEach(() => store.clear());

test("two devices: every purchase is kept, coins add up", () => {
  const base = { ...newSave(), coins: 500 };
  const pc = { ...base, coins: 240, weapons: { ...base.weapons, axe: 1 } };
  const phone = { ...base, coins: 650, gear: ["vest"], bestFloor: 4 };
  const m = mergeSaves(phone, pc, { coins: 500, bombs: 0, potions: base.potions });
  expect(m.coins).toBe(390);
  expect(m.weapons).toHaveProperty("axe");
  expect(m.gear).toContain("vest");
  expect(m.bestFloor).toBe(4);
});

test("accounts: saved, renamed, unique", () => {
  const a = createAccount("Mimi");
  if (typeof a === "string") throw new Error(a);
  expect(createAccount("mimi")).toBe("taken");
  expect(createAccount("  ")).toBe("empty");
  useAccount(a.id);
  writeSave({ ...loadSave(), coins: 77 });
  expect(loadSave().coins).toBe(77);
  expect(renameAccount(a.id, "Lou")).toMatchObject({ name: "Lou" });
});

test("opening the game without playing doesn't make the save look newer", () => {
  const a = createAccount("Bo");
  if (typeof a === "string") throw new Error(a);
  useAccount(a.id);
  writeSave(loadSave());
  const key = [...store.keys()].find((k) => k.endsWith(":t"))!;
  store.set(key, "123");
  writeSave(loadSave());
  expect(store.get(key)).toBe("123");
});

test("each account keeps its own team, until it leaves", () => {
  const a = createAccount("Mimi"), b = createAccount("Lou");
  if (typeof a === "string" || typeof b === "string") throw new Error("account");
  useAccount(a.id);
  expect(loadTeam()).toBeNull();
  saveTeam({ code: "K7MQ2XRA", joined: 123 });
  useAccount(b.id);
  expect(loadTeam()).toBeNull();
  useAccount(a.id);
  expect(loadTeam()).toEqual({ code: "K7MQ2XRA", joined: 123 });
  saveTeam(null);
  expect(loadTeam()).toBeNull();
  saveTeam({ code: "K7MQ2XRA", joined: 123 });
  deleteAccount(a.id);
  expect(loadTeam(a.id)).toBeNull();
});
