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
