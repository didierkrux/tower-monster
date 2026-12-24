// Players meeting for a race on Saturn's ring: one opens it with a stake, the others join, it starts, and the
// winner takes the pot. No server: each game works the result out from the times everybody sends, the same way.
// One clock for all: the player who opened the race gives the hour of the start, and every game works out how its own
// clock differs from theirs, so everybody starts at the same instant and the first over the line is the winner.
// Rules only (no drawing, no direct use of the network), so they can be tested. Nothing is ever paid without
// this player's own press: joining accepts the stake shown, and a race that starts with another one is refused.

import { FINISH, MAX_RACERS, RideKind, RIDES, STAKES } from "./race";

export interface Entry {
  /** the player's name for this visit to the ring, the same for everyone (network ids differ from one game to the next) */
  u: string;
  name: string;
  ride: RideKind;
}
export interface Offer {
  id: string;
  /** the player who opened it: always the first racer */
  host: string;
  stake: number;
  racers: Entry[];
  seen: number;
}
export type RaceMsg = { t: "race"; op: string; [k: string]: unknown };
export interface RoomLink {
  me: string;
  name(): string;
  now(): number;
  /** to every player on the ring */
  send(m: RaceMsg): void;
  /** the network id under which the player `u` is seen here, or "" when they aren't on the ring */
  whereIs(u: string): string;
  /** what `u` last said about themselves: how far the race's clock was (ms), and their time if they finished */
  progress(u: string): { clock: number; result: number } | null;
}

/** An offer not repeated for this long is gone. */
const OFFER_EVERY = 1500, OFFER_GONE = 7000;
/** From "go" to the start: long enough for the slowest link, and for the countdown. */
export const LEAD = 5000;
/** Without news of someone still racing, the pot is decided this long after the first finish is known. */
const DECIDE_AFTER = 9000;
/** Games that count the start differently (older versions) don't race together. */
const VERSION = 2;
/** Nobody can be faster than this. */
export const FASTEST_MS = Math.floor((FINISH / 22) * 1000);

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const rideKind = (v: unknown): RideKind => RIDES.find((r) => r.id === v)?.id ?? "rollers";
export function cleanEntries(v: unknown): Entry[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>(), out: Entry[] = [];
  for (const e of v.slice(0, MAX_RACERS)) {
    const u = str(e?.u, 16);
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push({ u, name: str(e.name, 16) || "?", ride: rideKind(e.ride) });
  }
  return out;
}

export class RaceRoom {
  /** open: waiting for players; run: from the countdown until the pot is decided; over: result shown */
  state: "none" | "open" | "run" | "over" = "none";
  id = "";
  stake = 0;
  seed = 0;
  host = "";
  racers: Entry[] = [];
  /** finish times in ms, by player */
  readonly times = new Map<string, number>();
  /** those who gave up (their stake stays in the pot) */
  readonly quit = new Set<string>();
  readonly offers = new Map<string, Offer>();
  winner: Entry | null = null;
  ride: RideKind = "rollers";
  private sentAt = 0;
  private startedAt = 0;
  private firstAt = 0;
  private endAt = 0;
  private mineAt = 0;
  private hostSeen = 0;
  /** how far ahead the host's clock is of this one: at least, at most. Every question and answer narrows it down */
  private sync: { lo: number; hi: number } | null = null;
  private asks = 0;
  private askedAt = 0;

  /** `start`: the race begins (the stake is paid now); `end`: the winner is known; `gone`: it was called off. */
  constructor(private readonly link: RoomLink, private readonly on: { start(): void; end(): void; gone(): void; change(): void; push(by: string, to: string, way: number): void }) {}

  /** The race's clock, in ms: the same for everyone, negative before the start. */
  get clock(): number {
    return this.link.now() - this.startedAt;
  }

  get hosting(): boolean {
    return this.host === this.link.me;
  }
  get pot(): number {
    return this.stake * this.racers.length;
  }
  private get mine(): Entry {
    return { u: this.link.me, name: this.link.name(), ride: this.ride };
  }

  open(stake: number): void {
    this.reset();
    this.state = "open";
    this.id = this.link.me + Math.floor(Math.random() * 1e6).toString(36);
    this.stake = STAKES.includes(stake) ? stake : 0;
    this.host = this.link.me;
    this.racers = [this.mine];
    this.offer();
    this.on.change();
  }

  join(id: string): void {
    const o = this.offers.get(id);
    if (!o || o.racers.length >= MAX_RACERS) return;
    this.reset();
    this.state = "open";
    [this.id, this.stake, this.host] = [o.id, o.stake, o.host];
    this.racers = [...o.racers.filter((r) => r.u !== this.link.me), this.mine];
    this.hostSeen = this.link.now();
    this.say("join", { me: this.mine });
    this.on.change();
  }

  setRide(k: RideKind): void {
    this.ride = k;
    if (this.state !== "open") return;
    this.racers = this.racers.map((r) => (r.u === this.link.me ? this.mine : r));
    if (this.hosting) this.offer();
    else this.say("join", { me: this.mine });
  }

  /** Out of the race: before it starts it costs nothing; after, the stake stays in the pot. */
  leave(): void {
    if (this.state === "open" || this.state === "run") this.say("leave", {});
    this.reset();
    this.on.change();
  }

  /** The host starts, once there are two or more. */
  go(): void {
    if (this.state !== "open" || !this.hosting || this.racers.length < 2) return;
    this.seed = 1 + Math.floor(Math.random() * 1e9);
    this.begin(this.link.now() + LEAD);
    this.sayGo();
  }

  private sayGo(): void {
    this.sentAt = this.link.now();
    this.say("go", { seed: this.seed, stake: this.stake, racers: this.racers, at: this.startedAt, now: this.link.now() });
  }

  /** Shove `to` aside. */
  push(to: string, way: number): void {
    if (this.state === "run") this.say("push", { to, way: way < 0 ? -1 : 1 });
  }

  private begin(at: number): void {
    this.state = "run";
    this.startedAt = at;
    this.on.start();
  }

  /** This player crossed the line. */
  finished(ms: number): void {
    if (this.state !== "run" && this.state !== "over") return; // after the winner is known, the time still counts for the ranking
    this.times.set(this.link.me, ms);
    this.firstAt ||= this.link.now();
    this.mineAt = this.link.now();
    this.endAt = 0;
    this.update();
  }

  /** Called every frame. */
  update(): void {
    const now = this.link.now();
    for (const [id, o] of this.offers) if (now - o.seen > OFFER_GONE) {
      this.offers.delete(id);
      this.on.change();
    }
    if (this.state === "open") {
      if (this.hosting) {
        const here = this.racers.filter((r) => r.u === this.link.me || this.link.whereIs(r.u));
        const left = here.length !== this.racers.length;
        this.racers = here;
        if (left || now - this.sentAt > OFFER_EVERY) this.offer();
        if (left) this.on.change();
      } else if (now - this.hostSeen > OFFER_GONE) {
        this.reset();
        this.on.gone();
      } else if (now - this.askedAt > (this.asks < 5 ? 600 : 3000)) {
        this.asks++;
        this.askedAt = now;
        this.say("ask", { me: this.link.me, a: now });
      }
    } else if (this.state === "run" || this.state === "over") {
      // Say my time several times: a message can get lost.
      const ms = this.times.get(this.link.me);
      if (ms && now - this.endAt > 900 && now - this.mineAt < 12_000) {
        this.endAt = now;
        this.say("end", { ms });
      }
      if (this.state === "run") {
        if (this.hosting && this.clock < 1000 && now - this.sentAt > 500) this.sayGo(); // again: a message can get lost
        for (const r of this.racers) { // their own state says it too
          const p = r.u === this.link.me ? null : this.link.progress(r.u);
          if (p?.result) this.heardTime(r.u, p.result);
        }
        if (this.firstAt && (now - this.firstAt > DECIDE_AFTER || this.settled())) this.decide();
      }
    }
  }

  /** Can nobody still beat the best time? Everyone else is home, has given up or gone, or was still racing after it. */
  private settled(): boolean {
    const best = Math.min(...this.times.values());
    return this.racers.every((r) => {
      if (this.times.has(r.u) || this.quit.has(r.u)) return true;
      if (r.u === this.link.me) return this.clock > best;
      return !this.link.whereIs(r.u) || (this.link.progress(r.u)?.clock ?? 0) > best;
    });
  }

  private heardTime(u: string, ms: number): void {
    if (this.times.has(u) || !Number.isFinite(ms) || ms < FASTEST_MS || ms > this.clock + 2000) return;
    this.times.set(u, Math.round(ms));
    this.firstAt ||= this.link.now();
    this.on.change();
  }

  /** The best time wins; the same for everyone, whatever order the messages came in. */
  private decide(): void {
    const best = [...this.times].sort(([a, x], [b, y]) => x - y || (a < b ? -1 : 1))[0];
    this.winner = this.racers.find((r) => r.u === best[0]) ?? null;
    this.state = "over";
    this.on.end();
  }

  /** Everybody in order: those who finished by time, then the others. */
  ranking(): (Entry & { ms: number })[] {
    return this.racers.map((r) => ({ ...r, ms: this.times.get(r.u) ?? 0 })).sort((a, b) => (a.ms || 1e12) - (b.ms || 1e12) || Number(this.quit.has(a.u)) - Number(this.quit.has(b.u)) || (a.u < b.u ? -1 : 1));
  }

  receive(from: string, m: Record<string, unknown>): void {
    const id = str(m.id, 32), now = this.link.now();
    if (!id || m.v !== VERSION) return;
    if (m.op === "offer") {
      const racers = cleanEntries(m.racers), stake = STAKES.includes(m.stake as number) ? (m.stake as number) : -1;
      const old = this.offers.get(id);
      // Only the player who opened it can speak for a race.
      if (!racers.length || stake < 0 || this.link.whereIs(racers[0].u) !== from || (old && old.host !== racers[0].u)) return;
      if (this.offers.size >= 20 && !old) return;
      this.offers.set(id, { id, host: racers[0].u, stake, racers, seen: now });
      if (this.state === "open" && this.id === id && !this.hosting && this.link.whereIs(this.host) === from && stake === this.stake) {
        this.hostSeen = now;
        const known = racers.some((r) => r.u === this.link.me);
        this.racers = known ? racers : [...racers, this.mine];
        if (!known && racers.length < MAX_RACERS) this.say("join", { me: this.mine }); // my first message got lost
      }
      return this.on.change();
    }
    if ((m.op === "go" || m.op === "leave") && this.link.whereIs(this.offers.get(id)?.host ?? "") === from) this.offers.delete(id); // too late to join, or called off
    if (id !== this.id) return;
    if (m.op === "join" && this.hosting && this.state === "open") {
      const [e] = cleanEntries([m.me]);
      if (!e || this.link.whereIs(e.u) !== from) return;
      if (this.racers.some((r) => r.u === e.u)) this.racers = this.racers.map((r) => (r.u === e.u ? e : r));
      else if (this.racers.length < MAX_RACERS) this.racers.push(e);
      this.offer();
      this.on.change();
    } else if (m.op === "leave") {
      const who = this.racers.find((r) => r.u !== this.link.me && this.link.whereIs(r.u) === from);
      if (who && (this.state === "run" || this.state === "over") && !this.times.has(who.u)) {
        this.quit.add(who.u);
        return this.on.change();
      }
      if (!who || this.state !== "open") return;
      if (who.u === this.host) {
        this.offers.delete(id);
        this.reset();
        return this.on.gone();
      }
      this.racers = this.racers.filter((r) => r !== who);
      if (this.hosting) this.offer();
      this.on.change();
    } else if (m.op === "go" && this.state === "open" && !this.hosting && this.link.whereIs(this.host) === from) {
      const racers = cleanEntries(m.racers), seed = Number(m.seed), at = Number(m.at), said = Number(m.now);
      if (!Number.isFinite(at) || !(at - said <= LEAD && at - said > -2000)) return;
      // Only for the stake this player agreed to, and only if they are in it.
      if (m.stake !== this.stake || !Number.isInteger(seed) || seed < 1 || racers.length < 2 || !racers.some((r) => r.u === this.link.me)) return;
      this.racers = racers;
      this.seed = seed;
      this.begin(at - (this.sync ? (this.sync.lo + this.sync.hi) / 2 : said - now));
    } else if (m.op === "end" && this.state !== "open") {
      const who = this.racers.find((r) => r.u !== this.link.me && this.link.whereIs(r.u) === from);
      if (who) this.heardTime(who.u, Number(m.ms));
    } else if (m.op === "ask" && this.hosting) {
      this.say("tell", { to: str(m.me, 16), a: Number(m.a), b: now });
    } else if (m.op === "tell" && m.to === this.link.me && !this.hosting && this.link.whereIs(this.host) === from) {
      const a = Number(m.a), b = Number(m.b);
      if (!(now - a >= 0 && now - a < 8000) || !Number.isFinite(b)) return;
      // They answered after I asked, and before I heard it.
      const lo = Math.max(b - now, this.sync?.lo ?? -Infinity), hi = Math.min(b - a, this.sync?.hi ?? Infinity);
      this.sync = lo <= hi ? { lo, hi } : { lo: b - now, hi: b - a }; // no longer fits (a clock jumped): start again
    } else if (m.op === "push" && this.state === "run") {
      const by = this.racers.find((r) => r.u !== this.link.me && this.link.whereIs(r.u) === from), to = str(m.to, 16);
      if (by && by.u !== to && this.racers.some((r) => r.u === to)) this.on.push(by.u, to, Number(m.way) < 0 ? -1 : 1);
    }
  }

  private offer(): void {
    this.sentAt = this.link.now();
    this.say("offer", { stake: this.stake, racers: this.racers });
  }
  private say(op: string, m: object): void {
    this.link.send({ t: "race", v: VERSION, op, id: this.id, ...m });
  }
  private reset(): void {
    this.state = "none";
    this.id = this.host = "";
    this.stake = this.seed = this.firstAt = this.startedAt = this.endAt = this.mineAt = this.asks = this.askedAt = 0;
    this.sync = null;
    this.racers = [];
    this.winner = null;
    this.times.clear();
    this.quit.clear();
  }
}
