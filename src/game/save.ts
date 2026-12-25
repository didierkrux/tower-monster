import { DANCE_LIST, dancesAt, floorId, heartPrice, MAX_HEARTS, SKINS, SPELL_MAX_LEVEL, SPELLS, upgradeCost, WEAPON_MAX_LEVEL, WEAPONS } from "./catalog";
import { getCopy, putCopy } from "./cloud";
import type { FriendLink } from "./cloud";
import type { RideKind } from "./race";
import { cleanTeam } from "./identity";
import { Guard, limitOf, mergeSessions, runningSession, Session } from "./playtime";
import type { WalletMeebits } from "./wallet";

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
  /** clothes owned, and those worn now, by ClothesId */
  clothes: string[];
  outfit: string[];
  bombs: number;
  nukes: number;
  skins: number[];
  skin: number;
  /** tower floor to play next, 1-based across worlds */
  floor: number;
  bestFloor: number;
  seenWelcome: boolean;
  /** what the player rides in the ring races, and how they went (`best`: ms) */
  ride?: RideKind;
  races?: { run: number; won: number; best: number };
  /** the first-steps advice already given */
  tips?: string[];
  /** has been to the moon */
  moon?: boolean;
  /** has been to Mars */
  mars?: boolean;
  /** has been to Saturn */
  saturn?: boolean;
  /** has been to the Sun */
  sun?: boolean;
  /** has been to the Meteorite */
  meteor?: boolean;
  /** the boots given there, to walk on it */
  sunBoots?: boolean;
  /** the aliens' whistle, their present on Saturn */
  whistle?: boolean;
  /** best scores in the training rooms */
  training?: { archery?: number; sword?: number; spear?: number };
  /** the Meebits of the player's own wallet, wearable for free (null: disconnected) */
  wallet?: WalletMeebits | null;
  /** dances unlocked (motion names), in the order they were unlocked */
  dances: string[];
  /** age and parent code, for the play time */
  guard?: Guard;
  /** the session being played, so it follows the account to other devices */
  play?: Session;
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
    clothes: [],
    outfit: [],
    bombs: 0,
    nukes: 0,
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
export function createAccount(rawName: string, guard?: Guard): Account | AccountError {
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
  if (guard) {
    write(saveKey(account.id), { ...loadSave(account.id), guard });
    write(`${saveKey(account.id)}:t`, Date.now());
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
  write(`${saveKey(id)}:t`, Date.now()); // the online copy carries the name too
  if (id === current) scheduleSync();
  return acc;
}

export function deleteAccount(id: string): void {
  write(ACCOUNTS, listAccounts().filter((a) => a.id !== id));
  try {
    for (const k of ["", ":t", ":base", ":common", ":play", ":team", ":friends"]) localStorage.removeItem(saveKey(id) + k);
  } catch {
    /* ignore */
  }
}

let current: string | null = null;

/** The team an account is in on this device, kept until it leaves; `joined` is when (the earliest leads). */
export interface SavedTeam {
  code: string;
  joined: number;
}

export function loadTeam(id = current): SavedTeam | null {
  const s = id ? read<Partial<SavedTeam>>(`${saveKey(id)}:team`) : null;
  return s && cleanTeam(s.code) ? { code: cleanTeam(s.code), joined: Number(s.joined) || Date.now() } : null;
}

export function saveTeam(team: SavedTeam | null, id = current): void {
  if (id) write(`${saveKey(id)}:team`, team);
}

/** The friend notes this account has seen, so friends stay when the relays don't answer or lose them. */
export function loadFriends(id = current): FriendLink[] {
  const l = id ? read<FriendLink[]>(`${saveKey(id)}:friends`) : null;
  return Array.isArray(l) ? l.filter((x) => x && typeof x.from === "string" && typeof x.to === "string" && typeof x.at === "number") : [];
}

export function saveFriends(links: FriendLink[], id = current): void {
  if (id) write(`${saveKey(id)}:friends`, links);
}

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
  // The aliens' whistle was a spell at first; it's an object now. Its upgrades are paid back, once.
  if (data.spells.whistle) {
    if (!data.whistle) for (let l = 1; l < data.spells.whistle; l++) lastRefund += upgradeCost(900, l);
    data.whistle = true;
    data.spells = { ...data.spells };
    delete data.spells.whistle;
  }
  data.spellSlots = data.spellSlots.filter((s) => s !== "whistle");
  if (data.spell === "whistle") data.spell = data.spellSlots[0] ?? "fireball";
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
  data.floor = floorId(data.floor);
  data.bestFloor = floorId(data.bestFloor);
  // Each level beaten gives its dances, also those beaten before these dances existed.
  data.dances = dancesAt(data.bestFloor, saved?.dances ?? []);
  return data;
}

// ---- Play time (see playtime.ts) -----------------------------------------------------------
//
// The seconds played are kept beside the save (":play") and copied into it when it is written
// anyway, or when leaving: an open game with nobody playing never looks newer than it is.

/** Parent codes of the accounts on this device. */
export const parentCodes = (): string[] =>
  listAccounts().map((a) => read<SaveData>(saveKey(a.id))?.guard?.code).filter((c): c is string => !!c);

export const parentCodeOf = (id: string): string | undefined => read<SaveData>(saveKey(id))?.guard?.code;

export function playSession(id = current, now = Date.now()): Session {
  if (!id) return runningSession(null, now);
  return runningSession(mergeSessions(read<Session>(`${saveKey(id)}:play`), read<SaveData>(saveKey(id))?.play), now);
}

/** Count `sec` more seconds played, or `extra` ones offered by a parent. */
export function addPlay(sec: number, extra = 0, now = Date.now()): void {
  if (!current) return;
  const s = playSession(current, now);
  // Extra time doesn't count as playing, but it ends the break: the session goes on from here.
  write(`${saveKey(current)}:play`, { sec: s.sec + sec, extra: s.extra + extra, at: now });
}

/** Put the time played in the save, for the account's other devices. */
export function keepPlay(): void {
  if (!current) return;
  const key = saveKey(current);
  const save = read<SaveData>(key);
  if (!save || limitOf(save.guard, Date.now()) === null) return;
  const s = playSession();
  if (s.sec === 0 || (save.play && save.play.extra === s.extra && Math.abs(s.sec - save.play.sec) < 20)) return;
  write(key, { ...save, play: s });
  write(`${key}:t`, Date.now());
  scheduleSync();
}

/** A peek at an account's progress, for the account list. */
/** The Meebit an account plays as (its avatar), without opening it. */
export function peekSkin(id: string): number {
  return Number(read<SaveData>(saveKey(id))?.skin) || 0;
}

export function peekFloor(id: string): number {
  return read<SaveData>(saveKey(id))?.floor ?? 1;
}

export function writeSave(data: SaveData): void {
  if (!current) return;
  const key = saveKey(current);
  // Nothing changed (e.g. the game was just opened): don't make this copy look newer than it is.
  const old = read<SaveData>(key);
  if (canon({ ...old, play: 0 }) === canon({ ...data, play: 0 }) && old) return;
  const play = limitOf(data.guard, Date.now()) === null ? old?.play : playSession();
  write(key, { ...data, play });
  write(`${key}:t`, Date.now());
  scheduleSync();
}

// ---- The copy online (see cloud.ts), for playing on several devices ------------------------
//
// Each device remembers the online copy it last matched (":base"). If the online copy has moved on
// since, another device played: take it, or merge it with what changed here. Nothing bought or
// unlocked on either side is ever lost.

/** The same text for the same content, whatever the order of the fields. */
const canon = (v: unknown) => JSON.stringify(v, (_k, x) =>
  x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x);

const stamp = (id: string) => read<number>(`${saveKey(id)}:t`) ?? 0;
const baseOf = (id: string) => read<number>(`${saveKey(id)}:base`) ?? 0;

/** What comes and goes. Kept from the last common copy, to add up what each device earned and spent since. */
type Counts = Pick<SaveData, "coins" | "bombs" | "potions"> & { nukes?: number };
const countsOf = (s: SaveData): Counts => ({ coins: s.coins ?? 0, bombs: s.bombs ?? 0, nukes: s.nukes ?? 0, potions: { hp: s.potions?.hp ?? 0, mana: s.potions?.mana ?? 0 } });

/** Both games in one: everything owned on either side, and coins, bombs and potions added up since `common`. */
export function mergeSaves(newer: SaveData, older: SaveData, common: Counts | null = null): SaveData {
  const n = countsOf(newer), o = countsOf(older);
  const sum = (a: number, b: number, c: number) => Math.max(0, a + b - c);
  const counts: Counts = !common ? n : {
    coins: sum(n.coins, o.coins, common.coins),
    bombs: sum(n.bombs, o.bombs, common.bombs),
    nukes: sum(n.nukes ?? 0, o.nukes ?? 0, common.nukes ?? 0),
    potions: { hp: sum(n.potions.hp, o.potions.hp, common.potions.hp), mana: sum(n.potions.mana, o.potions.mana, common.potions.mana) },
  };
  const best = (a: Record<string, number> = {}, b: Record<string, number> = {}) => {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
    return out;
  };
  const union = <T>(a: T[] = [], b: T[] = []) => [...new Set([...a, ...b])];
  return {
    ...older,
    ...newer,
    ...counts,
    weapons: best(newer.weapons, older.weapons),
    spells: best(newer.spells, older.spells),
    spellSlots: union(newer.spellSlots, older.spellSlots),
    gear: union(newer.gear, older.gear),
    clothes: union(newer.clothes, older.clothes),
    skins: union(newer.skins, older.skins),
    // left out when neither game has any yet, so loadSave gives the ones already earned
    ...(newer.dances || older.dances ? { dances: union(newer.dances, older.dances) } : {}),
    hearts: Math.max(newer.hearts ?? 0, older.hearts ?? 0),
    bestFloor: Math.max(newer.bestFloor ?? 1, older.bestFloor ?? 1),
    // the age and code typed in last, whichever game is newer
    ...(newer.guard || older.guard ? { guard: (older.guard?.at ?? 0) > (newer.guard?.at ?? 0) ? older.guard : newer.guard } : {}),
    ...(newer.play || older.play ? { play: mergeSessions(newer.play, older.play) } : {}),
    ...(newer.tips || older.tips ? { tips: union(newer.tips, older.tips) } : {}),
    seenWelcome: !!(newer.seenWelcome || older.seenWelcome),
    ...(newer.whistle || older.whistle ? { whistle: true } : {}),
    ...(newer.moon || older.moon ? { moon: true } : {}),
    ...(newer.mars || older.mars ? { mars: true } : {}),
    ...(newer.saturn || older.saturn ? { saturn: true } : {}),
    ...(newer.sun || older.sun ? { sun: true } : {}),
    ...(newer.meteor || older.meteor ? { meteor: true } : {}),
    ...(newer.sunBoots || older.sunBoots ? { sunBoots: true } : {}),
    training: best(newer.training as Record<string, number>, older.training as Record<string, number>),
  } as SaveData;
}

let onRemote: ((save: SaveData, name: string) => void) | null = null;
/** Called when another device's changes arrive while playing. */
export function onRemoteSave(fn: (save: SaveData, name: string) => void): void {
  onRemote = fn;
}

let syncTimer = 0;
function scheduleSync(): void {
  if (!syncTimer) syncTimer = window.setTimeout(() => void uploadNow(), 3000);
}

let queue: Promise<unknown> = Promise.resolve();

/** Match this device's copy of an account with the one online, one at a time. True if the two now agree. */
export function syncAccount(id: string): Promise<boolean> {
  const job = queue.then(() => doSync(id)).catch(() => false);
  queue = job;
  return job;
}

async function doSync(id: string): Promise<boolean> {
  const token = listAccounts().find((a) => a.id === id)?.token;
  if (!token) return false;
  const remote = await download(token);
  const acc = listAccounts().find((a) => a.id === id);
  if (!acc) return false;
  const base = baseOf(id);
  // Matched before, yet nothing found now: the relays didn't answer. Don't risk covering a newer copy.
  if (!remote && base) return false;

  if (remote && remote.updated !== base) {
    const local = read<SaveData>(saveKey(id));
    const t = stamp(id);
    const common = read<Counts>(`${saveKey(id)}:common`);
    const save = !local ? remote.save : remote.updated > t || t <= base ? mergeSaves(remote.save, local, common) : mergeSaves(local, remote.save, common);
    if (remote.name && remote.name !== acc.name && remote.updated > t) {
      const list = listAccounts();
      if (!list.some((a) => a.id !== id && a.name.toLowerCase() === remote.name.toLowerCase())) {
        list.find((a) => a.id === id)!.name = acc.name = remote.name;
        write(ACCOUNTS, list);
      }
    }
    write(saveKey(id), save);
    write(`${saveKey(id)}:base`, remote.updated);
    write(`${saveKey(id)}:common`, countsOf(remote.save));
    // Only a merge that adds something needs to go back online.
    const same = canon(save) === canon(remote.save);
    write(`${saveKey(id)}:t`, same ? remote.updated : Math.max(Date.now(), remote.updated + 1000));
    if (id === current) onRemote?.(loadSave(id), acc.name);
  }

  const save = read<SaveData>(saveKey(id));
  if (!save) return false;
  if (remote && stamp(id) <= baseOf(id)) return true; // nothing new here
  // Relays keep the newest note, to the second: always be at least a second past the last one.
  const updated = Math.max(stamp(id), baseOf(id) + 1000);
  if (!(await putCopy(token, { name: acc.name, save, updated }))) return false;
  write(`${saveKey(id)}:base`, updated);
  write(`${saveKey(id)}:common`, countsOf(save));
  if (stamp(id) < updated) write(`${saveKey(id)}:t`, updated);
  return true;
}

/** Match the account being played with its online copy, now. */
export async function uploadNow(): Promise<boolean> {
  clearTimeout(syncTimer);
  syncTimer = 0;
  if (!current) return false;
  const id = current;
  const ok = await syncAccount(id);
  if (id === current && stamp(id) > baseOf(id)) scheduleRetry(); // changed meanwhile, or no answer
  return ok;
}

let retryTimer = 0;
function scheduleRetry(): void {
  clearTimeout(retryTimer);
  retryTimer = window.setTimeout(() => void uploadNow(), 10_000);
}

// Leaving the page (or the phone going to sleep): send the latest. Coming back, and every minute
// while playing: fetch what another device did.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") keepPlay();
  void uploadNow();
});
setInterval(() => {
  if (document.visibilityState === "visible") void uploadNow();
}, 60_000);

interface Remote {
  name: string;
  save: SaveData;
  updated: number;
}

async function download(token: string): Promise<Remote | null> {
  return (await getCopy(token)) as Remote | null;
}

/** Before playing an account: bring in what another device did. */
export async function pullNewer(id: string): Promise<void> {
  await syncAccount(id);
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
  write(`${saveKey(account.id)}:base`, remote.updated);
  write(`${saveKey(account.id)}:common`, countsOf(remote.save));
  return account.id;
}

/** The link that opens this account on another device. */
export function accountLink(acc: Account): string {
  return `${location.origin}${location.pathname}?account=${acc.token}`;
}
