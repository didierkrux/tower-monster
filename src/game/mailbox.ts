// Friends reach each other through the public relays when their devices can't connect directly
// (firewall, VPN, blocked WebRTC). Only small things go this way: who is online, chat, invitations.
// Every message is signed by the sender's account and encrypted for one friend; relays pass it on
// without keeping it (an "ephemeral" event kind).

import * as nip44 from "nostr-tools/nip44";
import { SimplePool } from "nostr-tools/pool";
import { finalizeEvent, getPublicKey } from "nostr-tools/pure";
import { NetMsg, RELAYS } from "./net";

const KIND = 20079;
const TAG = import.meta.env.DEV ? "tower-monster-mail-dev" : "tower-monster-mail";

/** One set of connections to the relays, shared by the friends' mailbox and the public places. */
export const relayPool = new SimplePool({ enablePing: true, enableReconnect: true });

export class Mailbox {
  private readonly pool = relayPool;
  private sk: Uint8Array | null = null;
  private readonly keys = new Map<string, Uint8Array>();
  private sub: { close(): void } | null = null;

  /** `accepts` says who may write (friends); `receive` gets their messages. */
  constructor(private readonly accepts: (from: string) => boolean, private readonly receive: (from: string, m: NetMsg) => void) {}

  open(sk: Uint8Array): void {
    this.sk = sk;
    const me = getPublicKey(sk);
    this.sub?.close();
    // No "since": it would miss everything on a device whose clock is off.
    this.sub = this.pool.subscribe(RELAYS, { kinds: [KIND], "#p": [me], "#t": [TAG], limit: 0 }, {
      onevent: (ev) => {
        if (!this.accepts(ev.pubkey) || ev.content.length > 4000) return;
        try {
          const m = JSON.parse(nip44.decrypt(ev.content, this.key(ev.pubkey))) as NetMsg;
          if (m && typeof m === "object" && typeof m.t === "string") this.receive(ev.pubkey, m);
        } catch {
          /* not for us, or damaged */
        }
      },
    });
  }

  send(to: string, m: NetMsg): void {
    if (!this.sk) return;
    const content = nip44.encrypt(JSON.stringify(m), this.key(to));
    const event = finalizeEvent({ kind: KIND, created_at: Math.floor(Date.now() / 1000), tags: [["p", to], ["t", TAG]], content }, this.sk);
    void Promise.allSettled(this.pool.publish(RELAYS, event));
  }

  private key(other: string): Uint8Array {
    let k = this.keys.get(other);
    if (!k) this.keys.set(other, (k = nip44.getConversationKey(this.sk!, other)));
    return k;
  }
}
