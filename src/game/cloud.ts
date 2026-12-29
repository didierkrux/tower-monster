import { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, getPublicKey } from "nostr-tools/pure";
import { END_FLOOR } from "./catalog";
import { RELAYS } from "./net";

// An account's copy for other devices, kept on the same public relays the players meet on, so
// there is no server to run. The account link's token is the only key: it derives both the
// signing key (only the link's holder can update the copy) and the encryption key (only the
// link's holder can read it). Relays just store an encrypted, replaceable note.

const KIND = 30078; // "app data", replaceable per (author, d tag)
const D_TAG = "tower-monster-save";

export interface CloudCopy {
  name: string;
  save: unknown;
  updated: number;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

async function digest(text: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

async function keysFor(token: string) {
  const sk = await digest(`tower-monster:sign:${token}`);
  const aes = await crypto.subtle.importKey("raw", await digest(`tower-monster:aes:${token}`), "AES-GCM", false, ["encrypt", "decrypt"]);
  return { sk, pk: getPublicKey(sk), aes };
}

const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const unb64 = (s: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

let pool: SimplePool | null = null;
const getPool = () => (pool ??= new SimplePool());

/** The account's signing key (see identity.ts). */
export async function signingKey(token: string): Promise<Uint8Array> {
  return (await keysFor(token)).sk;
}

/** Store the account's game. Resolves true if at least one relay took it. */
export async function putCopy(token: string, copy: CloudCopy): Promise<boolean> {
  try {
    const { sk, aes } = await keysFor(token);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, enc.encode(JSON.stringify(copy))));
    const event = finalizeEvent({
      kind: KIND,
      created_at: Math.floor(copy.updated / 1000),
      tags: [["d", D_TAG]],
      content: `${b64(iv)}.${b64(data)}`,
    }, sk);
    const results = await Promise.allSettled(getPool().publish(RELAYS, event));
    return results.some((r) => r.status === "fulfilled");
  } catch (e) {
    console.warn("Could not store the account online:", e);
    return false;
  }
}

/** The newest stored copy of the account's game, or null. */
export async function getCopy(token: string): Promise<CloudCopy | null> {
  try {
    const { pk, aes } = await keysFor(token);
    const events = await getPool().querySync(RELAYS, { kinds: [KIND], authors: [pk], "#d": [D_TAG] }, { maxWait: 4000 });
    events.sort((a, b) => b.created_at - a.created_at);
    for (const ev of events) {
      try {
        const [iv, data] = ev.content.split(".").map(unb64);
        const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aes, data);
        return JSON.parse(dec.decode(plain)) as CloudCopy;
      } catch {
        /* not ours or damaged: try the next */
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ---- Leaderboard: every account publishes its best level, in the clear and signed ----------

/** The live leaderboard, or a separate one under `npm run dev`, so tests never show up for real players
 *  (v1 got test scores during development, hence v2). */
const SCORE_TAG = import.meta.env.DEV ? "tower-monster-score-dev" : "tower-monster-score-v2";

export interface Score {
  name: string;
  /** the highest floor reached (1-based, across worlds) */
  floor: number;
  /** who (the account's public key), to spot "me" */
  id: string;
  /** the Meebit they play as (their avatar), when their game says so */
  skin?: number;
  /** when they last put it online: each time they start playing (seconds) */
  at?: number;
}

/** Higher than this is not a real score. Scores can't be verified without a server: this only hides the absurd ones. */
export const MAX_SCORE = END_FLOOR; // follows the last planet by itself

/** Publish this account's best. Cheap to repeat: relays keep only the latest per account. */
export async function putScore(token: string, name: string, floor: number, skin = 0): Promise<void> {
  if (!name.trim()) return;
  try {
    const { sk } = await keysFor(token);
    const event = finalizeEvent({
      kind: KIND,
      created_at: Math.floor(Date.now() / 1000),
      // The code tag lets friends find this account by its short friend code.
      tags: [["d", SCORE_TAG], ["t", CODE_TAG + getPublicKey(sk).slice(0, 8)]],
      content: JSON.stringify({ n: name.slice(0, 16), f: Math.max(1, Math.min(MAX_SCORE, Math.floor(floor))), ...(skin >= 1 && skin <= 20000 ? { s: Math.floor(skin) } : {}) }),
    }, sk);
    await Promise.allSettled(getPool().publish(RELAYS, event));
  } catch {
    /* offline: next time */
  }
}

/** The best players, strongest first (one line per account). */
export async function getScores(limit = 20): Promise<Score[]> {
  try {
    const events = await getPool().querySync(RELAYS, { kinds: [KIND], "#d": [SCORE_TAG], limit: 500 }, { maxWait: 4000 });
    const latest = new Map<string, { at: number; s: Score }>();
    for (const ev of events) {
      try {
        const c = JSON.parse(ev.content) as { n?: unknown; f?: unknown; s?: unknown };
        const skin = Number.isInteger(c.s) && (c.s as number) >= 1 && (c.s as number) <= 20000 ? (c.s as number) : undefined;
        const name = String(c.n ?? "").slice(0, 16).trim();
        const floor = Math.floor(Number(c.f));
        if (!name || !(floor >= 1 && floor <= MAX_SCORE) || ev.created_at > Date.now() / 1000 + 3600) continue;
        const old = latest.get(ev.pubkey);
        if (!old || ev.created_at > old.at) latest.set(ev.pubkey, { at: ev.created_at, s: { name, floor, id: ev.pubkey, at: ev.created_at, ...(skin ? { skin } : {}) } });
      } catch {
        /* skip */
      }
    }
    return [...latest.values()].map((v) => v.s).sort((a, b) => b.floor - a.floor || a.name.localeCompare(b.name)).slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * Without the empty doubles: an account that never cleared a level, under the same name as someone further on
 * (often the same person, who started again on another device). Your own line (`me`) always stays.
 */
export function withoutDoubles(list: Score[], me: string): Score[] {
  const key = (s: Score) => s.name.trim().toLowerCase();
  const played = new Set(list.filter((s) => s.floor > 1).map(key)), seen = new Set(list.filter((s) => s.id === me).map(key));
  return list.filter((s) => {
    if (s.floor > 1 || s.id === me) return true;
    if (played.has(key(s)) || seen.has(key(s))) return false;
    seen.add(key(s));
    return true;
  });
}

const SCORES_KEY = "tower-monster-scores";
/** The leaderboard as last seen on this device, to show while the relays answer. */
export function savedScores(): Score[] {
  try {
    const list = JSON.parse(localStorage.getItem(SCORES_KEY) ?? "[]") as Score[];
    return Array.isArray(list) ? list.filter((s) => typeof s?.id === "string" && typeof s.name === "string" && Number(s.floor) >= 1 && Number(s.floor) <= MAX_SCORE) : [];
  } catch {
    return [];
  }
}
export function saveScores(list: Score[]): void {
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(list.slice(0, 200)));
  } catch { /* storage off or full */ }
}

/** What the leaderboard has for this account (its newest line), or null. */
export async function getMyScore(token: string): Promise<Score | null> {
  try {
    const { pk } = await keysFor(token);
    const events = await getPool().querySync(RELAYS, { kinds: [KIND], authors: [pk], "#d": [SCORE_TAG] }, { maxWait: 4000 });
    events.sort((a, b) => b.created_at - a.created_at);
    const c = events[0] ? (JSON.parse(events[0].content) as { n?: unknown; f?: unknown }) : null;
    return c ? { name: String(c.n ?? ""), floor: Math.floor(Number(c.f)) || 1, id: pk } : null;
  } catch {
    return null;
  }
}

/** This account's id on the leaderboard. */
export async function scoreId(token: string): Promise<string> {
  return (await keysFor(token)).pk;
}

// ---- Friends -------------------------------------------------------------------------------------
// Each player signs a note per other player: "I want to be friends" (request) or "not any more"
// (remove). Two players are friends when each has a request out to the other. Notes are addressed
// with a p tag, so a player finds the requests sent to them even after being offline.

const CODE_TAG = import.meta.env.DEV ? "tm-code-dev:" : "tm-code:";
const FRIEND_D = import.meta.env.DEV ? "tm-friend-dev:" : "tm-friend:";
const FRIEND_T = import.meta.env.DEV ? "tower-monster-friend-dev" : "tower-monster-friend";

export type FriendState = "request" | "remove";

export interface FriendLink {
  from: string;
  to: string;
  /** the sender's nickname, and the receiver's as the sender knew it */
  name: string;
  toName: string;
  state: FriendState;
  at: number;
}

/** A short code to give friends: the start of the account's public key. */
export function friendCode(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/** Find a player by friend code (they must have played at least once since codes existed). */
export async function findByCode(code: string): Promise<{ id: string; name: string } | null> {
  const c = code.trim().toLowerCase().replace(/[^0-9a-f]/g, "");
  if (c.length !== 8) return null;
  try {
    const events = await getPool().querySync(RELAYS, { kinds: [KIND], "#t": [CODE_TAG + c] }, { maxWait: 4000 });
    const ev = events.filter((e) => e.pubkey.startsWith(c)).sort((a, b) => b.created_at - a.created_at)[0];
    if (!ev) return null;
    const n = String((JSON.parse(ev.content) as { n?: unknown }).n ?? "").slice(0, 16);
    return n ? { id: ev.pubkey, name: n } : null;
  } catch {
    return null;
  }
}

/** Send (or take back) a friend request to `to`, dated `at` (seconds). The note, or null if no relay took it. */
export async function setFriend(token: string, to: string, myName: string, state: FriendState, toName = "", at = Math.floor(Date.now() / 1000)): Promise<FriendLink | null> {
  try {
    const { sk, pk } = await keysFor(token);
    const event = finalizeEvent({
      kind: KIND,
      created_at: at,
      tags: [["d", FRIEND_D + to], ["p", to], ["t", FRIEND_T]],
      content: JSON.stringify({ n: myName.slice(0, 16), s: state, tn: toName.slice(0, 16) }),
    }, sk);
    const r = await Promise.allSettled(getPool().publish(RELAYS, event));
    if (!r.some((x) => x.status === "fulfilled")) return null;
    return { from: pk, to, name: myName.slice(0, 16), toName: toName.slice(0, 16), state, at };
  } catch {
    return null;
  }
}

/** The newest note of each pair, from several lists. */
export function mergeLinks(...lists: FriendLink[][]): FriendLink[] {
  const latest = new Map<string, FriendLink>();
  for (const l of lists.flat()) {
    const key = `${l.from}>${l.to}`, old = latest.get(key);
    if (!old || l.at >= old.at) latest.set(key, l);
  }
  return [...latest.values()];
}

/** The friend notes the relays have for this player, sent or received. They may have lost some, or not answer. */
export async function getFriendLinks(me: string): Promise<FriendLink[]> {
  try {
    const [sent, got] = await Promise.all([
      getPool().querySync(RELAYS, { kinds: [KIND], authors: [me], "#t": [FRIEND_T] }, { maxWait: 4000 }),
      getPool().querySync(RELAYS, { kinds: [KIND], "#p": [me], "#t": [FRIEND_T] }, { maxWait: 4000 }),
    ]);
    const links: FriendLink[] = [];
    for (const ev of [...sent, ...got]) {
      const d = ev.tags.find((tg) => tg[0] === "d")?.[1] ?? "";
      if (!d.startsWith(FRIEND_D)) continue;
      const to = d.slice(FRIEND_D.length);
      let c: { n?: unknown; s?: unknown; tn?: unknown };
      try {
        c = JSON.parse(ev.content);
      } catch {
        continue;
      }
      links.push({ from: ev.pubkey, to, name: String(c.n ?? "?").slice(0, 16), toName: String(c.tn ?? "?").slice(0, 16), state: c.s === "remove" ? "remove" : "request", at: ev.created_at });
    }
    return mergeLinks(links);
  } catch {
    return [];
  }
}

export interface FriendsView {
  friends: { id: string; name: string }[];
  /** asked to be my friend; not answered */
  incoming: { id: string; name: string }[];
  /** I asked; not answered yet */
  outgoing: { id: string; name: string }[];
}

/** Sort the notes into friends (both asked), requests received and requests sent. */
export function sortFriends(links: FriendLink[], me: string): FriendsView {
  const out = new Map<string, FriendLink>(), inn = new Map<string, FriendLink>();
  for (const l of links) {
    if (l.state !== "request") continue;
    if (l.from === me && l.to !== me) out.set(l.to, l);
    else if (l.to === me && l.from !== me) inn.set(l.from, l);
  }
  const view: FriendsView = { friends: [], incoming: [], outgoing: [] };
  for (const [id, l] of inn) (out.has(id) ? view.friends : view.incoming).push({ id, name: l.name });
  for (const [id, l] of out) if (!inn.has(id)) view.outgoing.push({ id, name: l.toName });
  return view;
}
