import { joinRoom } from "trystero";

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
/** Messages only a team needs: sent to teammates alone. */
const TEAM_ONLY = new Set(["mon", "hit", "kill", "hurt", "shot", "chat"]);

export interface NetMsg {
  t: string;
  from?: string;
  team?: string;
  [key: string]: unknown;
}

export interface Member {
  id: string;
  name: string;
}

interface PeerInfo {
  name: string;
  team: string;
  /** when they joined their team: the earliest leads */
  tj: number;
  seen: number;
}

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

  on(t: string, f: (m: NetMsg) => void): void {
    this.handlers.set(t, [...(this.handlers.get(t) ?? []), f]);
  }

  private emit(m: NetMsg): void {
    for (const f of this.handlers.get(m.t) ?? []) f(m);
  }

  connect(name: string): void {
    this.name = name;
    let room: ReturnType<typeof joinRoom>;
    try {
      room = joinRoom({ appId: APP_ID, relayConfig: { urls: RELAYS, redundancy: 3 } }, WORLD);
    } catch (e) {
      console.warn("Multiplayer unavailable:", e);
      return;
    }
    const action = room.makeAction<string>("m");
    this.sendRaw = (m, target) => void action.send(JSON.stringify(m), target ? { target } : undefined).catch(() => {});
    action.onMessage((data, ctx) => {
      let m: NetMsg;
      try {
        m = JSON.parse(data);
      } catch {
        return;
      }
      if (typeof m !== "object" || !m || typeof m.t !== "string") return;
      m.from = ctx.peerId;
      if (m.to && m.to !== this.id) return;
      if (m.t === "state") this.notePeer(ctx.peerId, m);
      this.emit(m);
    });
    room.onPeerLeave(({ peerId }) => {
      this.peers.delete(peerId);
      this.refreshMembers();
      this.emit({ t: "bye", from: peerId });
    });
    void room.getSelf().then((self) => {
      this.id = self.peerId;
      this.refreshMembers();
    });
    void room.ready.then(() => {
      this.connected = true;
      this.emit({ t: "online" });
    }).catch(() => {});
    // Forget players we stopped hearing from (closed laptop, lost connection).
    setInterval(() => {
      const now = Date.now();
      for (const [id, p] of this.peers) {
        if (now - p.seen > 8000) {
          this.peers.delete(id);
          this.emit({ t: "bye", from: id });
        }
      }
      this.refreshMembers();
    }, 2000);
  }

  private notePeer(id: string, m: NetMsg): void {
    this.peers.set(id, { name: String(m.name ?? "?"), team: String(m.team ?? ""), tj: Number(m.tj) || 0, seen: Date.now() });
    this.refreshMembers();
  }

  private refreshMembers(): void {
    if (!this.team) {
      this.members = [];
    } else {
      const list = [...this.peers.entries()]
        .filter(([, p]) => p.team === this.team)
        .map(([id, p]) => ({ id, name: p.name, tj: p.tj }));
      list.push({ id: this.id, name: this.name, tj: this.teamJoined });
      list.sort((a, b) => a.tj - b.tj || a.id.localeCompare(b.id));
      this.members = list.map(({ id, name }) => ({ id, name }));
    }
    const key = this.members.map((m) => m.id).join(",");
    if (key !== this.membersKey) {
      this.membersKey = key;
      this.emit({ t: "team-info", team: this.team });
    }
  }

  /** Send to everyone (or the `to` player; team messages only to teammates). Adds who we are. */
  send(m: NetMsg): void {
    if (!this.sendRaw) return;
    const msg = { ...m, team: this.team, tj: this.teamJoined };
    if (typeof m.to === "string") return this.sendRaw(msg, m.to);
    if (TEAM_ONLY.has(m.t)) {
      const mates = this.members.map((x) => x.id).filter((id) => id !== this.id);
      if (mates.length) this.sendRaw(msg, mates);
      return;
    }
    this.sendRaw(msg);
  }

  /** Send to these players only (e.g. chat: teammates and friends online). */
  sendTo(m: NetMsg, ids: string[]): void {
    if (!this.sendRaw || !ids.length) return;
    this.sendRaw({ ...m, team: this.team, tj: this.teamJoined }, ids);
  }

  setTeam(code: string): void {
    this.team = code;
    this.teamJoined = Date.now();
    this.refreshMembers();
  }

  get leaderId(): string | null {
    return this.members[0]?.id ?? null;
  }

  inMyTeam(team: unknown): boolean {
    return !!this.team && team === this.team;
  }
}

/** A short code anyone can read out loud: no 0/O or 1/I. */
export function newTeamCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 5 }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
}
