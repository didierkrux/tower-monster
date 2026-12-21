// The connection to the multiplayer server. Without a server the game simply stays single-player.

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

export class Net {
  id = "";
  connected = false;
  /** the build the server is running, to spot updates */
  serverVersion = "";
  serverLabel = "";
  team = "";
  /** team members in the order they joined; the first leads (picks the level) */
  members: Member[] = [];
  private ws: WebSocket | null = null;
  private name = "";
  private handlers = new Map<string, ((m: NetMsg) => void)[]>();
  private retry = 0;

  on(t: string, f: (m: NetMsg) => void): void {
    this.handlers.set(t, [...(this.handlers.get(t) ?? []), f]);
  }

  connect(name: string): void {
    this.name = name;
    const url = import.meta.env.VITE_SERVER_URL ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.connected = true;
      this.retry = 0;
      this.send({ t: "hello", name: this.name, team: this.team });
    };
    ws.onmessage = (e) => {
      let m: NetMsg;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.t === "welcome") {
        this.id = String(m.id);
        this.serverVersion = String(m.version ?? "");
        this.serverLabel = String(m.label ?? "");
      } else if (m.t === "team-info") {
        if (m.team === this.team) this.members = (m.members as Member[]) ?? [];
      }
      for (const f of this.handlers.get(m.t) ?? []) f(m);
    };
    ws.onclose = () => {
      this.connected = false;
      this.ws = null;
      for (const f of this.handlers.get("offline") ?? []) f({ t: "offline" });
      // Try again, slower and slower (a server may simply not be running).
      this.retry = Math.min(this.retry + 1, 6);
      setTimeout(() => this.connect(this.name), 2000 * this.retry);
    };
  }

  send(m: NetMsg): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  setTeam(code: string): void {
    this.team = code;
    this.members = code ? [{ id: this.id, name: this.name }] : [];
    this.send({ t: "team", name: this.name, team: code });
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
