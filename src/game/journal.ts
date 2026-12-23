// Where players get beaten, kept on this device only (never sent anywhere): tries, wins and defeats per level,
// the room and the monster. It is there to tune the difficulty from facts: ☰ > Settings > Difficulty report.

export interface LevelLog { tries: number; wins: number; deaths: number; rooms: number[]; by: Record<string, number> }
export type Journal = Record<string, LevelLog>;

const KEY = "tower-monster-journal";
const store = (): Storage | null => (typeof localStorage === "undefined" ? null : localStorage);

const count = (v: unknown): number => (typeof v === "number" && isFinite(v) && v > 0 ? Math.floor(v) : 0);

/** Whatever is stored, as a clean journal (unknown shapes are dropped). */
export function readJournal(raw: string | null = store()?.getItem(KEY) ?? null): Journal {
  const out: Journal = {};
  let data: unknown;
  try {
    data = JSON.parse(raw ?? "{}");
  } catch {
    return out;
  }
  if (!data || typeof data !== "object") return out;
  for (const [floor, v] of Object.entries(data as Record<string, Partial<LevelLog>>)) {
    if (!/^\d{1,4}$/.test(floor) || !v || typeof v !== "object") continue;
    const by: Record<string, number> = {};
    for (const [k, n] of Object.entries(v.by ?? {})) if (/^[a-z!]{1,20}$/.test(k) && count(n)) by[k] = count(n);
    out[floor] = { tries: count(v.tries), wins: count(v.wins), deaths: count(v.deaths), rooms: [0, 1, 2].map((i) => count(v.rooms?.[i])), by };
  }
  return out;
}

function change(floor: number, edit: (log: LevelLog) => void): void {
  const all = readJournal();
  const log = (all[floor] ??= { tries: 0, wins: 0, deaths: 0, rooms: [0, 0, 0], by: {} });
  edit(log);
  try {
    store()?.setItem(KEY, JSON.stringify(all));
  } catch { /* storage full or blocked: the report just misses this one */ }
}

export const noteTry = (floor: number): void => change(floor, (l) => void l.tries++);
export const noteWin = (floor: number): void => change(floor, (l) => void l.wins++);
/** `by`: the kind of monster that struck last ("!" after it for a guardian), if known. */
export function noteDeath(floor: number, room: number, by?: string): void {
  change(floor, (l) => {
    l.deaths++;
    l.rooms[Math.min(Math.max(room, 0), 2)]++;
    if (by) l.by[by] = (l.by[by] ?? 0) + 1;
  });
}

export function clearJournal(): void {
  store()?.removeItem(KEY);
}

export interface LevelReport { floor: number; tries: number; wins: number; deaths: number; winRate: number | null; room: number | null; by: string | null; byCount: number }

/** One line per level played, the deadliest first. */
export function report(j: Journal = readJournal()): LevelReport[] {
  return Object.entries(j).map(([floor, l]) => {
    const worst = Math.max(...l.rooms), top = Object.entries(l.by).sort((a, b) => b[1] - a[1])[0];
    return {
      floor: Number(floor), tries: l.tries, wins: l.wins, deaths: l.deaths,
      winRate: l.tries ? Math.min(1, l.wins / l.tries) : null,
      room: worst ? l.rooms.indexOf(worst) : null, by: top?.[0] ?? null, byCount: top?.[1] ?? 0,
    };
  }).filter((r) => r.tries || r.deaths || r.wins).sort((a, b) => b.deaths - a.deaths || a.floor - b.floor);
}
