// The way round when two devices can't connect directly (firewall, VPN, blocked WebRTC): the game's
// messages go through the public relays instead, a few times a second. Each game says now and then
// where its player is; players in the same public place, and teammates anywhere, who have no direct link
// then follow each other here. Net uses it like any other link, with the same checks.
//
// Every packet is signed by a key made for this visit (the player's id on this path). Moves and monsters
// are as public as the village itself; what is meant for someone (chat, invitations) is encrypted for them.
// Relays don't keep any of it (an "ephemeral" event kind).

import * as nip44 from "nostr-tools/nip44";
import type { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { type Net, type NetMsg, RELAYS } from "./net";
import { num, text } from "./proto";

const KIND = 20079;
const TAG = import.meta.env.DEV ? "tower-monster-plaza-dev" : "tower-monster-plaza";
/** Relays that take several messages a second from one player (nostr.net allows one a second). */
const FAST = RELAYS.filter((r) => !r.includes("nostr.net"));
/** How often to tell the whole world, to say again who I am, and to send moves: on a floor together, moving, standing still. */
const WORLD_MS = 20_000, HELLO_MS = 5000, FLOOR_MS = 220, MOVE_MS = 700, STILL_MS = 3000;
/** Messages anyone may read; the rest is encrypted for the player it's for. */
const OPEN = new Set(["state", "hello", "mon", "hit", "kill", "hurt", "shot", "friend", "race"]);

export const isPublic = (area: string) => !!area && !area.startsWith("floor");

export class RelayLink {
  /** a key for this visit only; the account signs it, so friends recognise each other */
  private readonly sk = generateSecretKey();
  readonly me = getPublicKey(this.sk);
  private opened = false;
  private n = 0;
  private readonly heard = new Map<string, Set<number>>();
  private readonly last = new Map<string, number>();
  private readonly fresh = new Set<string>();
  /** waiting for the next packet, by who it's for */
  private readonly events = new Map<string, NetMsg[]>();
  private monsters: { m: NetMsg; to: string[] } | null = null;
  private hello: NetMsg | null = null;
  private helloAt = 0;
  private worldAt = -1e9;
  private sentAt = 0;
  private shown = "";
  private area = "";

  constructor(private readonly net: Net, private readonly pool: SimplePool) {
    net.relay = this;
  }

  open(): void {
    if (this.opened) return;
    this.opened = true;
    const onevent = (ev: { pubkey: string; content: string }) => this.receive(ev.pubkey, ev.content);
    this.pool.subscribe(RELAYS, { kinds: [KIND], "#t": [TAG], limit: 0 }, { onevent });
    this.pool.subscribe(RELAYS, { kinds: [KIND], "#p": [this.me], limit: 0 }, { onevent });
  }

  receive(from: string, content: string): void {
    if (from === this.me || content.length > 30_000) return;
    let p: { n?: unknown; peer?: unknown; q?: unknown; box?: unknown };
    try {
      p = JSON.parse(content);
      if (typeof p?.box === "string") p = { ...JSON.parse(nip44.decrypt(p.box, this.key(from))), n: p.n };
    } catch {
      return;
    }
    if (!p || typeof p !== "object" || !Array.isArray(p.q)) return;
    // The same packet comes from several relays; an old one must not move anyone back.
    const n = num(p.n, 0, 1e9);
    let seen = this.heard.get(from);
    if (!seen) {
      if (this.heard.size > 500) this.heard.clear();
      this.heard.set(from, (seen = new Set()));
    }
    if (seen.has(n)) return;
    seen.add(n);
    if (seen.size > 200) seen.delete(seen.values().next().value!);
    const late = n < (this.last.get(from) ?? 0);
    if (!late) this.last.set(from, n);
    if (!this.net.viaRelay(from, text(p.peer, 60))) return; // a direct link works: better
    for (const m of p.q.slice(0, 40) as NetMsg[]) if (!(late && (m?.t === "state" || m?.t === "mon"))) this.net.receiveMsg(from, m);
  }

  /** Someone just heard of, or who lost track of me: tell them who I am at once. */
  greet(id: string): void {
    this.fresh.add(id);
  }

  /** My team or account changed: tell everyone. */
  setHello(m: NetMsg): void {
    this.hello = m;
    this.helloAt = 0;
    this.worldAt = Math.min(this.worldAt, performance.now() - WORLD_MS + 500);
  }

  /** From Net, for players without a direct link. */
  send(m: NetMsg, to: string[]): void {
    if (m.t === "state" || m.t === "hello") return; // tick() says these
    if (m.t === "mon") return void (this.monsters = { m, to });
    if (!OPEN.has(m.t)) {
      for (const id of to) this.publish([["p", id]], { box: nip44.encrypt(JSON.stringify({ q: [m] }), this.key(id)) }, FAST);
      return;
    }
    for (const id of to) this.events.set(id, [...(this.events.get(id) ?? []), m].slice(-30));
  }

  /** Ten times a second, with what the others should see. */
  tick(state: NetMsg, peer: string, quick = false): void {
    if (!this.opened || !this.hello) return;
    const now = performance.now(), area = String(state.area);
    if (area !== this.area || now - this.worldAt > WORLD_MS) {
      this.publish([["t", TAG]], { peer, q: [this.hello, state] }, RELAYS);
      this.area = area;
      this.worldAt = now;
    }
    const { near, together } = this.net.relayed(area, isPublic(area));
    if (!near.length) {
      this.events.clear();
      this.monsters = null;
      return this.fresh.clear();
    }
    const { since: _, ...look } = state, shown = JSON.stringify(look);
    const greet = near.some((id) => this.fresh.has(id)) || this.helloAt === 0;
    const wait = together || quick ? FLOOR_MS : greet || shown !== this.shown || this.events.size ? MOVE_MS : STILL_MS;
    if (now - this.sentAt < wait) return;
    this.sentAt = now;
    this.shown = shown;
    const q: NetMsg[] = [];
    if (greet || now - this.helloAt > HELLO_MS) {
      q.push(this.hello);
      this.helloAt = now;
      this.fresh.clear();
    }
    q.push(state);
    if (this.monsters) q.push(this.monsters.m);
    this.monsters = null;
    // What is for one player goes in their own packet, so nobody takes a hit meant for someone else.
    for (const [id, list] of this.events) if (near.includes(id)) this.publish([["p", id]], { peer, q: list }, FAST);
    this.events.clear();
    this.publish(near.map((id) => ["p", id]), { peer, q }, FAST);
  }

  private key(other: string): Uint8Array {
    return nip44.getConversationKey(this.sk, other);
  }

  private publish(tags: string[][], m: object, relays: string[]): void {
    const event = finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags, content: JSON.stringify({ n: ++this.n, ...m }) }, this.sk);
    void Promise.allSettled(this.pool.publish(relays, event));
  }
}
