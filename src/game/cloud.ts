import { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, getPublicKey } from "nostr-tools/pure";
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
}

/** Publish this account's best. Cheap to repeat: relays keep only the latest per account. */
export async function putScore(token: string, name: string, floor: number): Promise<void> {
  if (!name.trim()) return;
  try {
    const { sk } = await keysFor(token);
    const event = finalizeEvent({
      kind: KIND,
      created_at: Math.floor(Date.now() / 1000),
      tags: [["d", SCORE_TAG]],
      content: JSON.stringify({ n: name.slice(0, 16), f: Math.max(1, Math.min(9999, Math.floor(floor))) }),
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
        const c = JSON.parse(ev.content) as { n?: unknown; f?: unknown };
        const name = String(c.n ?? "").slice(0, 16).trim();
        const floor = Math.floor(Number(c.f));
        if (!name || !(floor >= 1 && floor <= 9999)) continue;
        const old = latest.get(ev.pubkey);
        if (!old || ev.created_at > old.at) latest.set(ev.pubkey, { at: ev.created_at, s: { name, floor, id: ev.pubkey } });
      } catch {
        /* skip */
      }
    }
    return [...latest.values()].map((v) => v.s).sort((a, b) => b.floor - a.floor || a.name.localeCompare(b.name)).slice(0, limit);
  } catch {
    return [];
  }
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
