import { LEVEL_STEP } from "./catalog";
// Which level a team plays. Nobody leads: by default it's the level of whoever is least far, so that every
// level cleared together counts for everyone, and the portal out of a level takes them all to the same one.

export interface MateLevel {
  name: string;
  /** the next level they have to beat (0: unknown, an older version of the game) */
  best: number;
  /** the level they are in right now, 0 when they are somewhere else */
  at: number;
}

/** The team's level, and whose it is ("" when it's this player's). */
export function teamLevel(own: number, mates: MateLevel[]): { floor: number; name: string } {
  let low = { floor: own, name: "" };
  for (const m of mates) if (m.best > 0 && m.best < low.floor) low = { floor: m.best, name: m.name };
  return low;
}

/**
 * Where the portal of a cleared `floor` leads, with the teammates who are on it: one level up, or back to the
 * level of someone less far. News of a teammate's progress may be a moment late: whoever was up to this
 * very level has just cleared it too.
 */
export function nextLevel(floor: number, own: number, here: MateLevel[]): number {
  const up = (best: number) => (best === floor ? floor + LEVEL_STEP : best);
  return Math.min(floor + LEVEL_STEP, up(own), ...here.filter((m) => m.best > 0).map((m) => up(m.best)));
}
