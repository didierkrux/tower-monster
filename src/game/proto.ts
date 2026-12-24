// What other players' games send can be out of date, broken or made up. Everything is checked here
// before the game uses it, so a bad message can never freeze or cheat this one.

import { CLOTHES, GEAR, MonsterKind, WEAPONS } from "./catalog";
import { MOTION_NAMES, MotionName } from "../meebits/names";
import { FINISH, RideKind, RIDES } from "./race";
import type { PlayerState } from "./remote";

export type Raw = Record<string, unknown>;

/** A finite number kept between lo and hi, or `def`. */
export function num(v: unknown, lo: number, hi: number, def = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def;
}
/** Text without control characters, at most `max` long. */
export function text(v: unknown, max: number): string {
  // eslint-disable-next-line no-control-regex
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "";
}

const GEAR_IDS = new Set<string>([...GEAR, ...CLOTHES].map((g) => g.id));
const WEAPON_IDS = new Set(WEAPONS.map((w) => w.id));
const MOTIONS = new Set<string>(MOTION_NAMES);
const RIDE_IDS = new Set<string>(RIDES.map((r) => r.id));
const KINDS = new Set<string>(["slime", "goblin", "bat", "golem", "shaman"]);

/** The level and the room (0: the first) in a place's name, "floor:6" or "floor:6/2". Level 0: not in the levels. */
export function floorIn(area: string): { floor: number; room: number } {
  const m = /^floor:(\d{1,5})(?:\/(\d))?$/.exec(area);
  return { floor: Number(m?.[1] ?? 0), room: Number(m?.[2] ?? 0) };
}

export function cleanState(m: Raw): PlayerState {
  return {
    area: text(m.area, 40),
    x: num(m.x, -100, 100), y: num(m.y, 0, 100), z: num(m.z, -100, 100), yaw: num(m.yaw, -1e4, 1e4),
    m: MOTIONS.has(m.m as string) ? (m.m as MotionName) : null,
    atk: num(m.atk, 0, 1e9), st: m.st === "shoot" ? "shoot" : "swing", cast: num(m.cast, 0, 1e9), cr: m.cr === true, ro: num(m.ro, 0, 1e9),
    name: text(m.name, 16) || "?",
    skin: Math.round(num(m.skin, 1, 20000, 2000)),
    w: WEAPON_IDS.has(m.w as string) ? (m.w as string) : WEAPONS[0].id,
    g: Array.isArray(m.g) ? m.g.filter((x): x is string => GEAR_IDS.has(x)).slice(0, 14) : [],
    hp: num(m.hp, 0, 1000, 100), mhp: num(m.mhp, 1, 1000, 100),
    rr: text(m.rr, 16), rp: num(m.rp, 0, FINISH + 50), rt: m.rt === undefined ? undefined : num(m.rt, -10_000, 1_200_000), rv: num(m.rv, 0, 30), rf: num(m.rf, 0, 1_200_000), rd: RIDE_IDS.has(m.rd as string) ? (m.rd as RideKind) : "",
    since: num(m.since, 0, 1e14), tf: Math.round(num(m.tf, 1, 9999, 1)), bf: Math.round(num(m.bf, 0, 9999)),
  };
}

export interface MonsterSnap {
  id: number;
  kind: MonsterKind;
  boss: boolean;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  alive: boolean;
  wind: number;
}

export function cleanMonsters(list: unknown): MonsterSnap[] {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 20).filter((r): r is unknown[] => Array.isArray(r) && KINDS.has(r[1] as string)).map((r) => ({
    id: num(r[0], 0, 1e9), kind: r[1] as MonsterKind, boss: !!r[2], x: num(r[3], -100, 100), z: num(r[4], -100, 100),
    yaw: num(r[5], -1e4, 1e4), hp: num(r[6], 0, 1e9), alive: !!r[7], wind: Math.round(num(Number(r[8]), 0, 9)),
  }));
}
