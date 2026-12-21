import { SKINS } from "./catalog";

const KEY = "tower-monster-save-v1";

export interface SaveData {
  coins: number;
  /** owned weapons -> upgrade level (1..MAX_UPGRADE) */
  weapons: Record<string, number>;
  weapon: string;
  spells: Record<string, number>;
  /** owned spells in slot order (keys 1-5) */
  spellSlots: string[];
  spell: string;
  potions: { hp: number; mana: number };
  hearts: number;
  skins: number[];
  skin: number;
  /** tower floor to play next, 1-based across worlds */
  floor: number;
  bestFloor: number;
  seenWelcome: boolean;
}

export function newSave(): SaveData {
  return {
    coins: 0,
    weapons: { "wood-sword": 1 },
    weapon: "wood-sword",
    spells: { fireball: 1 },
    spellSlots: ["fireball"],
    spell: "fireball",
    potions: { hp: 1, mana: 1 },
    hearts: 0,
    skins: [SKINS[0].token],
    skin: SKINS[0].token,
    floor: 1,
    bestFloor: 1,
    seenWelcome: false,
  };
}

export function loadSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...newSave(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* private mode: play without saving */
  }
}
