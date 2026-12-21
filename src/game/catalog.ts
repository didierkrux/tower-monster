// Everything the player can own, and the worlds of the tower. All game balance lives here.

export type WeaponStyle = "sword" | "axe" | "hammer" | "crystal" | "spear";

export interface WeaponDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  damage: number;
  /** reach in metres from the player */
  range: number;
  /** half-angle of the swing, radians */
  arc: number;
  /** seconds per swing */
  cooldown: number;
  knockback: number;
  style: WeaponStyle;
  color: number;
  handle: number;
}

export const WEAPONS: WeaponDef[] = [
  { id: "wood-sword", name: "Épée en bois", desc: "L'arme de départ. Légère et rapide.", price: 0,
    damage: 10, range: 2.0, arc: 1.0, cooldown: 0.45, knockback: 1.5, style: "sword", color: 0xb98a55, handle: 0x6b4a2b },
  { id: "iron-sword", name: "Épée en fer", desc: "Une vraie lame de chevalier.", price: 80,
    damage: 18, range: 2.1, arc: 1.0, cooldown: 0.45, knockback: 2, style: "sword", color: 0xc9d0d8, handle: 0x5a3b22 },
  { id: "spear", name: "Lance", desc: "Touche les monstres de loin.", price: 160,
    damage: 22, range: 3.0, arc: 0.55, cooldown: 0.5, knockback: 2.5, style: "spear", color: 0xd8d8d8, handle: 0x7a5530 },
  { id: "axe", name: "Hache de guerre", desc: "Lente, mais frappe large et fort.", price: 260,
    damage: 34, range: 2.2, arc: 1.5, cooldown: 0.7, knockback: 3, style: "axe", color: 0x9aa3ad, handle: 0x4e3420 },
  { id: "hammer", name: "Marteau du Titan", desc: "Écrase tout autour de toi.", price: 520,
    damage: 55, range: 2.4, arc: 2.2, cooldown: 0.95, knockback: 5, style: "hammer", color: 0x6e7781, handle: 0x3b2a1c },
  { id: "crystal", name: "Lame de cristal", desc: "Forgée dans la tour. Rapide et terrible.", price: 1000,
    damage: 48, range: 2.4, arc: 1.2, cooldown: 0.38, knockback: 2.5, style: "crystal", color: 0x7de3ff, handle: 0x3a2a5a },
];

export type SpellKind = "projectile" | "nova" | "heal";

export interface SpellDef {
  id: string;
  name: string;
  desc: string;
  price: number;
  kind: SpellKind;
  mana: number;
  cooldown: number;
  damage: number;
  color: number;
  /** projectile speed, m/s */
  speed?: number;
  /** projectiles: go through monsters */
  pierce?: boolean;
  /** seconds the target is slowed */
  slow?: number;
  /** nova radius / heal amount */
  radius?: number;
  heal?: number;
}

export const SPELLS: SpellDef[] = [
  { id: "fireball", name: "Boule de feu", desc: "Le sort de départ. Une boule de feu droit devant.", price: 0,
    kind: "projectile", mana: 12, cooldown: 0.6, damage: 20, color: 0xff7a1a, speed: 16 },
  { id: "frost", name: "Éclat de givre", desc: "Ralentit les monstres touchés.", price: 120,
    kind: "projectile", mana: 14, cooldown: 0.7, damage: 16, color: 0x8fd8ff, speed: 18, slow: 3 },
  { id: "heal", name: "Soin", desc: "Te rend de la vie.", price: 200,
    kind: "heal", mana: 30, cooldown: 6, damage: 0, color: 0x6dff8a, heal: 40 },
  { id: "lightning", name: "Éclair", desc: "Très rapide, traverse tous les monstres.", price: 350,
    kind: "projectile", mana: 20, cooldown: 0.8, damage: 32, color: 0xfff27a, speed: 34, pierce: true },
  { id: "storm", name: "Tempête", desc: "Une explosion autour de toi.", price: 600,
    kind: "nova", mana: 35, cooldown: 4, damage: 45, color: 0xc77dff, radius: 5 },
];

export interface ItemDef {
  id: "hp-potion" | "mana-potion" | "heart";
  name: string;
  desc: string;
  price: number;
}

export const ITEMS: ItemDef[] = [
  { id: "hp-potion", name: "Potion de vie", desc: "Rend 50 points de vie. Touche H.", price: 20 },
  { id: "mana-potion", name: "Potion de mana", desc: "Rend 40 points de mana. Touche J.", price: 15 },
  { id: "heart", name: "Cœur de géant", desc: "+20 points de vie maximum, pour toujours.", price: 120 },
];

/** Meebits the player can wear. The first one is free. */
export const SKINS: { token: number; price: number }[] = [
  { token: 8506, price: 0 },
  { token: 3, price: 60 },
  { token: 2785, price: 100 },
  { token: 10, price: 150 },
  { token: 9999, price: 250 },
  { token: 15000, price: 400 },
  { token: 7000, price: 600 },
  { token: 20000, price: 900 },
];
/** Price to wear any Meebit by number. */
export const CUSTOM_SKIN_PRICE = 1500;

export const LEVELS_PER_WORLD = 5;

export type MonsterKind = "slime" | "goblin" | "bat" | "golem" | "shaman";

export interface WorldDef {
  name: string;
  floor: number;
  wall: number;
  sky: number;
  accent: number;
  monsters: MonsterKind[];
}

export const WORLDS: WorldDef[] = [
  { name: "Les Plaines", floor: 0x7fae5a, wall: 0x8a8f7a, sky: 0xbfe3ff, accent: 0xffe066, monsters: ["slime", "goblin"] },
  { name: "Les Cavernes", floor: 0x5d4f73, wall: 0x3e3550, sky: 0x2a2238, accent: 0xb48cff, monsters: ["slime", "bat", "goblin"] },
  { name: "Le Volcan", floor: 0x5a3a32, wall: 0x3a2420, sky: 0x40130c, accent: 0xff6a2a, monsters: ["goblin", "bat", "golem", "shaman"] },
  { name: "Le Glacier", floor: 0xcfe6f2, wall: 0x9fc0d4, sky: 0xe6f5ff, accent: 0x5ad1ff, monsters: ["slime", "golem", "shaman", "bat"] },
  { name: "Le Néant", floor: 0x22202e, wall: 0x14121c, sky: 0x07060c, accent: 0xff4fd8, monsters: ["goblin", "bat", "golem", "shaman"] },
];

export function worldOf(floor: number): number {
  return Math.floor((floor - 1) / LEVELS_PER_WORLD) + 1;
}
export function levelInWorld(floor: number): number {
  return ((floor - 1) % LEVELS_PER_WORLD) + 1;
}
/** Past the last world, the last one repeats and keeps getting harder. */
export function worldDef(world: number): WorldDef {
  return WORLDS[Math.min(world, WORLDS.length) - 1];
}
/** How much tougher monsters are on a floor. Each world is a big step up. */
export function difficulty(floor: number): number {
  return Math.pow(1.7, worldOf(floor) - 1) * (1 + 0.15 * (levelInWorld(floor) - 1));
}

export function weaponDamage(w: WeaponDef, level: number): number {
  return Math.round(w.damage * (1 + 0.25 * (level - 1)));
}
export function spellDamage(s: SpellDef, level: number): number {
  return Math.round(s.damage * (1 + 0.25 * (level - 1)));
}
export const MAX_UPGRADE = 10;
export function upgradeCost(price: number, level: number): number {
  return Math.round(Math.max(30, price * 0.5) * level);
}
