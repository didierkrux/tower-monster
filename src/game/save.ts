import { SKINS } from "./catalog";

// Accounts live on this computer (localStorage): a nickname each, and a saved game each.

const ACCOUNTS = "tower-monster-accounts";
const LAST = "tower-monster-last-account";
/** The single save from before accounts existed: it goes to the first account created. */
const OLD_SAVE = "tower-monster-save-v1";
const saveKey = (id: string) => `tower-monster-save-v1:${id}`;

export interface Account {
  id: string;
  name: string;
  created: number;
}

export interface SaveData {
  coins: number;
  /** owned weapons -> upgrade level (1..MAX_UPGRADE) */
  weapons: Record<string, number>;
  weapon: string;
  spells: Record<string, number>;
  /** owned spells in slot order (keys 1-5) */
  spellSlots: string[];
  spell: string;
  potions: { hp: number; mana: number };
  hearts: number;
  /** armour and perks owned, by GearId */
  gear: string[];
  bombs: number;
  skins: number[];
  skin: number;
  /** tower floor to play next, 1-based across worlds */
  floor: number;
  bestFloor: number;
  seenWelcome: boolean;
}

export function newSave(): SaveData {
  return {
    coins: 0,
    weapons: { "wood-sword": 1 },
    weapon: "wood-sword",
    spells: { fireball: 1 },
    spellSlots: ["fireball"],
    spell: "fireball",
    potions: { hp: 1, mana: 1 },
    hearts: 0,
    gear: [],
    bombs: 0,
    skins: [SKINS[0].token],
    skin: SKINS[0].token,
    floor: 1,
    bestFloor: 1,
    seenWelcome: false,
  };
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode or full: play without saving */
  }
}

export function listAccounts(): Account[] {
  return read<Account[]>(ACCOUNTS) ?? [];
}

export function lastAccountId(): string | null {
  return read<string>(LAST);
}

export type AccountError = "empty" | "taken";

/** Make an account. Nicknames are 1 to 16 characters and unique on this computer. */
export function createAccount(rawName: string): Account | AccountError {
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 16);
  if (!name) return "empty";
  const accounts = listAccounts();
  if (accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) return "taken";
  const account: Account = { id: Math.random().toString(36).slice(2, 10), name, created: Date.now() };
  // The first account inherits the game played before accounts existed.
  const old = read<SaveData>(OLD_SAVE);
  if (!accounts.length && old) {
    write(saveKey(account.id), old);
    try {
      localStorage.removeItem(OLD_SAVE);
    } catch {
      /* ignore */
    }
  }
  write(ACCOUNTS, [...accounts, account]);
  return account;
}

export function deleteAccount(id: string): void {
  write(ACCOUNTS, listAccounts().filter((a) => a.id !== id));
  try {
    localStorage.removeItem(saveKey(id));
  } catch {
    /* ignore */
  }
}

let current: string | null = null;

/** Play as this account from now on: loadSave and writeSave use its game. */
export function useAccount(id: string): void {
  current = id;
  write(LAST, id);
}

export function currentAccount(): Account | null {
  return listAccounts().find((a) => a.id === current) ?? null;
}

/** The account's saved game (or a fresh one), with any fields added since filled in. */
export function loadSave(id = current): SaveData {
  const saved = id ? read<Partial<SaveData>>(saveKey(id)) : null;
  return { ...newSave(), ...saved };
}

/** A peek at an account's progress, for the account list. */
export function peekFloor(id: string): number {
  return read<SaveData>(saveKey(id))?.floor ?? 1;
}

export function writeSave(data: SaveData): void {
  if (current) write(saveKey(current), data);
}
