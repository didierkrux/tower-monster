// How long a child can play in one go, by age, before taking a break. Pure rules: save.ts stores
// them with the account, game.ts counts and shows the time.

/** What the player (or a parent) set. Saved with the account, never shown to other players. */
export interface Guard {
  /** age when it was typed in; null: not given */
  age: number | null;
  /** when it was typed in: the age grows by itself from there */
  at: number;
  /** 4 digits, asked to change the age, add time or make another account on this device */
  code?: string;
}

/** The session being played: it starts again from zero after a break. */
export interface Session {
  /** seconds played */
  sec: number;
  /** seconds added by a parent */
  extra: number;
  /** last moment played */
  at: number;
}

export const BREAK_MIN = 30;
const BREAK_MS = BREAK_MIN * 60_000;
export const EXTRA_MIN = 15;
/** time to finish a fight once the time is up */
export const GRACE_SEC = 180;
const YEAR_MS = 365.25 * 86_400_000;

/** Minutes in one go, up to (not including) each age. From 18, or without an age: no limit. */
export const LIMITS: readonly { under: number; min: number }[] = [
  { under: 6, min: 20 }, { under: 9, min: 30 }, { under: 12, min: 45 }, { under: 15, min: 60 }, { under: 18, min: 90 },
];

export function ageNow(g: Guard | null | undefined, now: number): number | null {
  if (!g || typeof g.age !== "number") return null;
  return g.age + Math.max(0, Math.floor((now - g.at) / YEAR_MS));
}

/** Seconds in one go, or null without a limit. */
export function limitOf(g: Guard | null | undefined, now: number): number | null {
  const age = ageNow(g, now);
  const l = age === null ? undefined : LIMITS.find((x) => age < x.under);
  return l ? l.min * 60 : null;
}

/** An age typed in a form: a number, null when left empty, "bad" when it makes no sense. */
export function parseAge(raw: string): number | null | "bad" {
  if (!raw.trim()) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 120 ? n : "bad";
}

/** The session seen by two devices: the same one (then the longest), or the latest. */
export function mergeSessions(a?: Session | null, b?: Session | null): Session | undefined {
  if (!a || !b) return a ?? b ?? undefined;
  const [late, early] = a.at >= b.at ? [a, b] : [b, a];
  if (late.at - early.at >= BREAK_MS) return late;
  return { at: late.at, sec: Math.max(a.sec, b.sec), extra: Math.max(a.extra, b.extra) };
}

/** The session still running at `now`: a fresh one after a long enough break. */
export function runningSession(s: Session | null | undefined, now: number): Session {
  // (more than a minute in the future: the device's clock was wrong)
  if (!s || now - s.at >= BREAK_MS || s.at > now + 60_000) return { sec: 0, extra: 0, at: now };
  return s;
}

/** Seconds of break left before playing again. */
export const breakLeft = (s: Session, now: number): number => Math.max(0, Math.ceil((s.at + BREAK_MS - now) / 1000));

export const clock = (sec: number): string => {
  const s = Math.max(0, Math.ceil(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
};
