// Proving who you are to the other players, without telling them any secret.
// - Team: the code turns (slowly, so it can't be guessed by trying them all) into a key. Players only
//   show a tag of the key and a proof tied to their own connection, which nobody else can reuse.
// - Account: the account's key signs the player's connection id. Friends know each other's public key.

import { finalizeEvent, NostrEvent, verifyEvent } from "nostr-tools/pure";

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

/**
 * A team is a name (or a random code): everyone who types the same one is together. Capitals, without
 * accents or signs, so small spelling differences don't matter. "" if too short.
 */
export function cleanTeam(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.slice(0, 200).normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().slice(0, 20).trim();
  return s.replace(/ /g, "").length >= 3 ? s : "";
}
/** Spaces don't count either. */
const bare = (code: string) => code.replace(/ /g, "");
export const sameTeam = (a: string, b: string) => bare(a) === bare(b);

export async function teamKey(code: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(bare(code)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode("tower-monster-team"), iterations: 200_000 },
    base, { name: "HMAC", hash: "SHA-256", length: 256 }, false, ["sign"]);
}
const mac = async (key: CryptoKey, text: string) => hex(await crypto.subtle.sign("HMAC", key, enc.encode(text))).slice(0, 40);
export const teamTag = (key: CryptoKey) => mac(key, "tag");
export const teamProof = (key: CryptoKey, peerId: string) => mac(key, `peer:${peerId}`);

const KIND = 20078; // never sent to a relay, only from player to player
const line = (peerId: string) => `tower-monster player ${peerId}`;

export function signPeer(sk: Uint8Array, peerId: string): NostrEvent {
  return finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [], content: line(peerId) }, sk);
}
/** The account (public key) that signed for this connection, or "". */
export function signerOf(ev: unknown, peerId: string): string {
  try {
    const e = ev as NostrEvent;
    return e && e.kind === KIND && e.content === line(peerId) && verifyEvent({ ...e }) ? e.pubkey : "";
  } catch {
    return "";
  }
}

/** An 8-character code anyone can read out loud: no 0/O or 1/I. */
export function newTeamCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => abc[b % 32]).join("");
}
