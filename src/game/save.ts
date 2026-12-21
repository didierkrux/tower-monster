import { DANCE_LIST, heartPrice, MAX_HEARTS, SKINS, SPELL_MAX_LEVEL, SPELLS, upgradeCost, WEAPON_MAX_LEVEL, WEAPONS } from "./catalog";
import { getCopy, putCopy } from "./cloud";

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
  /** secret key of the copy kept on the server: the account's link carries it */
  token?: string;
}

export interface SaveData {
  coins: number;
  /** owned weapons -> upgrade level (1..WEAPON_MAX_LEVEL) */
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
  /** best scores in the training rooms */
  training?: { archery?: number; sword?: number };
  /** dances unlocked (motion names), in the order they were unlocked */
  dances: string[];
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
    dances: [DANCE_LIST[0].id],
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

const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => (b % 36).toString(36)).join("");

export function listAccounts(): Account[] {
  const list = read<Account[]>(ACCOUNTS) ?? [];
  // Accounts made before links existed get a token now.
  if (list.some((a) => !a.token)) {
    for (const a of list) a.token ??= newToken();
    write(ACCOUNTS, list);
  }
  return list;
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
  const account: Account = { id: Math.random().toString(36).slice(2, 10), name, created: Date.now(), token: newToken() };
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

/** Rename an account: the same rules as a new one (1 to 16 characters, unique on this computer). */
export function renameAccount(id: string, rawName: string): Account | AccountError {
  const name = rawName.trim().replace(/\s+/g, " ").slice(0, 16);
  if (!name) return "empty";
  const accounts = listAccounts();
  if (accounts.some((a) => a.id !== id && a.name.toLowerCase() === name.toLowerCase())) return "taken";
  const acc = accounts.find((a) => a.id === id);
  if (!acc) return "empty";
  acc.name = name;
  write(ACCOUNTS, accounts);
  if (id === current) scheduleUpload(); // the online copy carries the name too
  return acc;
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

/** Coins given back the last time a save was brought up to date (shown once by the game). */
export let lastRefund = 0;

/** The account's saved game (or a fresh one), with any fields added since filled in. */
export function loadSave(id = current): SaveData {
  const saved = id ? read<Partial<SaveData>>(saveKey(id)) : null;
  const data = { ...newSave(), ...saved };
  // Weapons used to go up to level 10; now 3. Bring them down and pay back the extra upgrades.
  lastRefund = 0;
  for (const [wid, level] of Object.entries(data.weapons)) {
    if (level <= WEAPON_MAX_LEVEL) continue;
    const w = WEAPONS.find((x) => x.id === wid);
    for (let l = WEAPON_MAX_LEVEL; l < level; l++) lastRefund += w ? upgradeCost(w.price, l) : 0;
    data.weapons[wid] = WEAPON_MAX_LEVEL;
  }
  // Spells too: up to 10 before, 5 now (the magic shop prices upgrades from at least 60).
  for (const [sid, level] of Object.entries(data.spells)) {
    if (level <= SPELL_MAX_LEVEL) continue;
    const sp = SPELLS.find((x) => x.id === sid);
    for (let l = SPELL_MAX_LEVEL; l < level; l++) lastRefund += sp ? upgradeCost(sp.price || 60, l) : 0;
    data.spells[sid] = SPELL_MAX_LEVEL;
  }
  // Giant's hearts: at most 5 now (200 health). Pay back the ones above.
  for (let h = MAX_HEARTS; h < data.hearts; h++) lastRefund += heartPrice(h);
  data.hearts = Math.min(data.hearts, MAX_HEARTS);
  data.coins += lastRefund;
  // Dances came later: a game from before gets one for each level already cleared.
  if (!saved?.dances) data.dances = DANCE_LIST.slice(0, Math.min(DANCE_LIST.length, Math.max(1, data.bestFloor - 1))).map((d) => d.id);
  return data;
}

/** A peek at an account's progress, for the account list. */
export function peekFloor(id: string): number {
  return read<SaveData>(saveKey(id))?.floor ?? 1;
}

export function writeSave(data: SaveData): void {
  if (!current) return;
  write(saveKey(current), data);
  write(`${saveKey(current)}:t`, Date.now());
  scheduleUpload();
}

// ---- The copy online (see cloud.ts), for playing on another device -----------------------

let uploadTimer = 0;

/** Put the game online a moment after it changes. */
function scheduleUpload(): void {
  clearTimeout(uploadTimer);
  uploadTimer = window.setTimeout(() => void uploadNow(), 3000);
}

export async function uploadNow(): Promise<boolean> {
  const acc = currentAccount();
  if (!acc?.token) return false;
  const save = read<SaveData>(saveKey(acc.id));
  if (!save) return false;
  return putCopy(acc.token, { name: acc.name, save, updated: read<number>(`${saveKey(acc.id)}:t`) ?? Date.now() });
}

// Leaving the page (or the phone going to sleep): make sure the latest game is online.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") void uploadNow();
});

interface Remote {
  name: string;
  save: SaveData;
  updated: number;
}

async function download(token: string): Promise<Remote | null> {
  return (await getCopy(token)) as Remote | null;
}

/** If the online copy is newer of this account's game (played on another device), take it. */
export async function pullNewer(id: string): Promise<void> {
  const acc = listAccounts().find((a) => a.id === id);
  if (!acc?.token) return;
  const remote = await download(acc.token);
  const local = read<number>(`${saveKey(id)}:t`) ?? 0;
  if (remote && remote.updated > local) {
    write(saveKey(id), remote.save);
    write(`${saveKey(id)}:t`, remote.updated);
  }
}

/** Open an account from its link on this device. Returns its local id, or null if unknown. */
export async function importAccount(token: string): Promise<string | null> {
  if (!/^[a-z0-9]{16,40}$/.test(token)) return null;
  const existing = listAccounts().find((a) => a.token === token);
  if (existing) {
    await pullNewer(existing.id);
    return existing.id;
  }
  const remote = await download(token);
  if (!remote) return null;
  const accounts = listAccounts();
  let name = remote.name;
  for (let n = 2; accounts.some((a) => a.name.toLowerCase() === name.toLowerCase()); n++) name = `${remote.name} ${n}`;
  const account: Account = { id: Math.random().toString(36).slice(2, 10), name, created: Date.now(), token };
  write(ACCOUNTS, [...accounts, account]);
  write(saveKey(account.id), remote.save);
  write(`${saveKey(account.id)}:t`, remote.updated);
  return account.id;
}

/** The link that opens this account on another device. */
export function accountLink(acc: Account): string {
  return `${location.origin}${location.pathname}?account=${acc.token}`;
}
