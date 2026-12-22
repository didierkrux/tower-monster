import { joinRoom } from "trystero";
import { signerOf, signPeer, teamKey, teamProof, teamTag } from "./identity";
import { num, text } from "./proto";
import type { RelayLink } from "./relay";

// Playing together without a server of our own (the game is a static site on Vercel).
// Browsers find each other through a few public Nostr relays, then talk directly over
// WebRTC; the relays only carry the (encrypted) introductions, never the game.

/** Public relays used to meet. Also where account copies are kept (see cloud.ts). */
export const RELAYS = [
  "wss://relay.primal.net",
  "wss://relay.snort.social",
  "wss://relay.nostr.net",
  "wss://relay.ditto.pub",
];

// The name of the shared world, not an address: it stays the same on every domain so all players meet.
const APP_ID = "tower-monster.vercel.app";
/** Everyone meets in one room; teams are a field in each player's state. Under `npm run dev` the room
 *  is a separate one, so local tests never meet real players. */
const WORLD = import.meta.env.DEV ? "world-dev" : "world-v1";
/** Messages only a team needs: sent to teammates alone, and only believed from teammates. */
const TEAM_ONLY = new Set(["mon", "hit", "kill", "hurt", "shot"]);
/** Everything another player may send. */
const ALLOWED = new Set([...TEAM_ONLY, "state", "hello", "chat", "invite", "ask", "friend"]);

export interface NetMsg {
  t: string;
  from?: string;
  [key: string]: unknown;
}

export interface Member {
  id: string;
  name: string;
}

interface PeerInfo {
  name: string;
  area: string;
  /** the tag of the team they say they're in ("" for none) */
  tag: string;
  proof: string;
  /** checked: they know my team's code */
  mate: boolean;
  /** checked: the account they play with ("" until proven) */
  pk: string;
  /** when they joined their team: the earliest leads */
  tj: number;
  seen: number;
  /** no direct link: their messages come through the relays (see relay.ts) */
  relay: boolean;
  /** for those: the id a direct link to them would have */
  direct: string;
}

/** How long a player reached through the relays may be silent: in my team or near me, or just known of. */
const RELAY_MATE_MS = 12_000, RELAY_GONE_MS = 50_000;

export class Net {
  id = "";
  connected = false;
  team = "";
  /** when this player joined the current team */
  teamJoined = 0;
  /** team members in the order they joined; the first leads (picks the level) */
  members: Member[] = [];
  /** this player's nickname, as others see it (changes when the account is renamed) */
  name = "";
  private handlers = new Map<string, ((m: NetMsg) => void)[]>();
  private peers = new Map<string, PeerInfo>();
  private sendRaw: ((m: NetMsg, target?: string | string[]) => void) | null = null;
  private membersKey = "";
  private helloKey = "";
  private key: CryptoKey | null = null;
  private tag = "";
  /** my team's public tag ("" for none) */
  get teamTag(): string {
    return this.tag;
  }
  private secret: Uint8Array | null = null;
  /** the way round for players without a direct link */
  relay: RelayLink | null = null;

  on(t: string, f: (m: NetMsg) => void): void {
    this.handlers.set(t, [...(this.handlers.get(t) ?? []), f]);
  }

  private emit(m: NetMsg): void {
    for (const f of this.handlers.get(m.t) ?? []) {
      try {
        f(m);
      } catch (e) {
        console.warn("Ignored a bad message:", m.t, e);
      }
    }
  }

  /** The account's signing key, to prove to friends who this is. */
  setIdentity(secret: Uint8Array): void {
    this.secret = secret;
    void this.hello();
  }

  /** A message straight from another player's game: check it's one we know, from someone allowed to send it. */
  receive(from: string, data: unknown): void {
    if (typeof data !== "string" || data.length > 20_000) return;
    let m: NetMsg;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    this.receiveMsg(from, m);
  }

  receiveMsg(from: string, m: NetMsg): void {
    if (typeof m !== "object" || !m || !ALLOWED.has(m.t)) return;
    m.from = from;
    if (m.t === "hello") return void this.onHello(from, m);
    if (TEAM_ONLY.has(m.t) && !this.isMate(from)) return;
    if (m.t === "state") this.notePeer(from, m);
    this.emit(m);
  }

  private peer(id: string): PeerInfo {
    let p = this.peers.get(id);
    if (!p) this.peers.set(id, (p = { name: "?", area: "", tag: "", proof: "", mate: false, pk: "", tj: 0, seen: Date.now(), relay: false, direct: "" }));
    return p;
  }

  private async onHello(from: string, m: NetMsg): Promise<void> {
    const p = this.peer(from);
    p.seen = Date.now();
    p.tag = text(m.tag, 40);
    p.proof = text(m.proof, 40);
    p.tj = num(m.tj, 0, 1e14);
    if (m.who && !p.pk) p.pk = signerOf(m.who, from);
    if (m.ask) void this.hello(from);
    await this.checkMate(from, p);
  }

  /** Do they know my team's code? Their proof is tied to their connection, so it can't be borrowed. */
  private async checkMate(id: string, p: PeerInfo): Promise<void> {
    const key = this.key;
    const ok = !!key && !!p.tag && p.tag === this.tag && p.proof === (await teamProof(key, id));
    if (key === this.key) p.mate = ok;
    this.refreshMembers();
  }

  /** Tell the others (or one of them) which team and account this is, with proof; `ask` them to say the same. */
  private async hello(to?: string, ask = false): Promise<void> {
    if (to && this.peers.get(to)?.relay) return this.relay?.greet(to);
    const key = this.key, relay = this.relay;
    if (relay && !to && this.helloKey !== `${this.tag} ${this.teamJoined} ${!!this.secret}`) {
      // The same on the other path, where this player has another id.
      const m: NetMsg = { t: "hello", tag: this.tag, proof: key ? await teamProof(key, relay.me) : "", tj: this.teamJoined,
        who: this.secret ? signPeer(this.secret, relay.me) : null };
      if (key !== this.key) return;
      this.helloKey = `${this.tag} ${this.teamJoined} ${!!this.secret}`;
      relay.setHello(m);
    }
    if (!this.sendRaw || !this.id) return;
    const msg: NetMsg = { t: "hello", tag: this.tag, proof: key ? await teamProof(key, this.id) : "", tj: this.teamJoined,
      ask, who: this.secret ? signPeer(this.secret, this.id) : null };
    if (key === this.key) this.sendRaw(msg, to);
  }

  connect(name: string): void {
    this.name = name;
    void this.hello();
    // Forget players we stopped hearing from (closed laptop, lost connection).
    setInterval(() => {
      const now = Date.now();
      for (const [id, p] of this.peers) {
        if (now - p.seen > (!p.relay ? 8000 : p.mate ? RELAY_MATE_MS : RELAY_GONE_MS)) this.forget(id);
      }
      this.refreshMembers();
    }, 2000);
    let room: ReturnType<typeof joinRoom>;
    try {
      room = joinRoom({ appId: APP_ID, relayConfig: { urls: RELAYS, redundancy: 3 } }, WORLD);
    } catch (e) {
      console.warn("No direct links on this device:", e);
      this.id ||= this.relay?.me ?? "";
      return;
    }
    const action = room.makeAction<string>("m");
    this.sendRaw = (m, target) => void action.send(JSON.stringify(m), target ? { target } : undefined).catch(() => {});
    action.onMessage((data, ctx) => {
      this.receive(ctx.peerId, data);
    });
    room.onPeerJoin(({ peerId }) => void this.hello(peerId));
    setInterval(() => void this.hello(), 10_000); // in case one got lost
    room.onPeerLeave(({ peerId }) => {
      this.peers.delete(peerId);
      this.refreshMembers();
      this.emit({ t: "bye", from: peerId });
    });
    void room.getSelf().then((self) => {
      this.id = self.peerId;
      void this.hello();
      this.refreshMembers();
    });
    void room.ready.then(() => {
      this.connected = true;
      this.emit({ t: "online" });
    }).catch(() => {});
  }

  private forget(id: string): void {
    this.peers.delete(id);
    this.emit({ t: "bye", from: id });
  }

  // ---- Players reached through the relays ----------------------------------

  /** Heard through the relays: false when there is a direct link to them already. */
  viaRelay(id: string, direct: string): boolean {
    if (direct && this.linked(direct)) {
      if (this.peers.get(id)?.relay) this.forget(id);
      return false;
    }
    if (!this.peers.has(id)) {
      if ([...this.peers.values()].filter((p) => p.relay).length >= 200) return false;
      this.relay?.greet(id); // they may not know of me yet
    }
    const p = this.peer(id);
    if (!p.relay) p.relay = true;
    if (direct) p.direct = direct;
    return true;
  }

  /** A direct link that has carried this player's moves. */
  private linked(id: string): boolean {
    const p = this.peers.get(id);
    return !!p && !p.relay && !!p.area;
  }

  isRelayed(id: string): boolean {
    return !!this.peers.get(id)?.relay;
  }

  /** Who needs my moves through the relays, and is a teammate among them on my floor? */
  relayed(area: string, open: boolean): { near: string[]; together: boolean } {
    const now = Date.now();
    const list = [...this.peers].filter(([, p]) => p.relay && now - p.seen < RELAY_GONE_MS && (p.mate || (open && p.area === area)));
    list.sort(([, a], [, b]) => Number(b.mate) - Number(a.mate));
    return { near: list.slice(0, 40).map(([id]) => id), together: !open && list.some(([, p]) => p.mate && p.area === area) };
  }

  private notePeer(id: string, m: NetMsg): void {
    // Someone we'd lost track of (a phone waking up): meet again at once.
    if (!this.peers.has(id)) void this.hello(id, true);
    const p = this.peer(id);
    if (!p.relay && !p.area) {
      // The direct link works: it takes over from the relays.
      const old = [...this.peers].find(([, o]) => o.relay && o.direct === id)?.[0];
      if (old) {
        this.emit({ t: "linked", from: id, old });
        this.forget(old);
      }
    }
    p.name = text(m.name, 16) || "?";
    p.area = text(m.area, 40);
    p.seen = Date.now();
    this.refreshMembers();
  }

  /** Is this player in my team (proven)? */
  isMate(id: string): boolean {
    return !!this.team && !!this.peers.get(id)?.mate;
  }
  /** The account this player proved to be, or "". */
  accountOf(id: string): string {
    return this.peers.get(id)?.pk ?? "";
  }
  /** How many players are in this player's team, as far as I can see (1 = alone in it, or no team). */
  teamSize(id: string): number {
    const tag = this.peers.get(id)?.tag;
    return tag ? [...this.peers.values()].filter((p) => p.tag === tag).length : 1;
  }
  /** In a team that isn't mine. */
  inOtherTeam(id: string): boolean {
    return !!this.peers.get(id)?.tag && !this.isMate(id);
  }

  private refreshMembers(): void {
    if (!this.team) {
      this.members = [];
    } else {
      const list = [...this.peers.entries()]
        .filter(([, p]) => p.mate)
        .map(([id, p]) => ({ id, name: p.name, tj: p.tj }));
      list.push({ id: this.id, name: this.name, tj: this.teamJoined });
      list.sort((a, b) => a.tj - b.tj || a.id.localeCompare(b.id));
      this.members = list.map(({ id, name }) => ({ id, name }));
    }
    const key = this.members.map((m) => m.id).join(",");
    if (key !== this.membersKey) {
      this.membersKey = key;
      this.emit({ t: "team-info" });
    }
  }

  /** Send to everyone (or the `to` player; team messages only to teammates). */
  send(m: NetMsg): void {
    if (typeof m.to === "string") return this.sendTo(m, [m.to]);
    if (TEAM_ONLY.has(m.t)) return this.sendTo(m, this.members.map((x) => x.id).filter((id) => id !== this.id));
    this.sendRaw?.(m);
  }

  /** Send to these players only (e.g. chat: teammates and friends online). */
  sendTo(m: NetMsg, ids: string[]): void {
    const far = ids.filter((id) => this.isRelayed(id)), direct = ids.filter((id) => !far.includes(id));
    if (far.length) this.relay?.send(m, far);
    if (direct.length) this.sendRaw?.(m, direct);
  }

  /** Players in this place. */
  peersIn(area: string): string[] {
    return [...this.peers].filter(([, p]) => p.area === area).map(([id]) => id);
  }

  setTeam(code: string, joined = Date.now()): void {
    this.team = code;
    this.teamJoined = joined;
    this.key = null;
    this.tag = "";
    for (const p of this.peers.values()) p.mate = false;
    this.refreshMembers();
    if (!code) return void this.hello();
    void (async () => {
      const key = await teamKey(code), tag = await teamTag(key);
      if (this.team !== code) return; // changed again meanwhile
      this.key = key;
      this.tag = tag;
      await this.hello();
      for (const [id, p] of this.peers) await this.checkMate(id, p);
    })();
  }

  get leaderId(): string | null {
    return this.members[0]?.id ?? null;
  }
}
