import type { IconName } from "./icons";
import { PLANETS, THEMES, type Planet, type Theme } from "./themes";
import { meebitType, type MeebitType, type Tier } from "./meebitTypes";
import type { Text } from "./i18n";

// Everything the player can own, and the worlds of the tower. All game balance lives here.

export type WeaponStyle = "sword" | "axe" | "hammer" | "crystal" | "spear" | "bow" | "earth";

export interface WeaponDef {
  id: string;
  name: Text;
  desc: Text;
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
  /** shoots arrows instead of striking: `range` is how far it aims */
  ranged?: boolean;
  /** crystal: the head glows */
  glow?: boolean;
  /** forged on that planet: sold once you have reached it, and always in its look */
  planet?: Exclude<Planet, "earth">;
}

const STEEL = 0xaab4c0, CRYSTAL = 0x7de3ff, CRYSTAL_HANDLE = 0x3a2a5a;

/** How much stronger each planet's weapon is than the best one before it. */
export const STEP = 1.05;

/** Grouped by kind, each a step stronger: wood or plain, then iron/steel, then crystal. */
export const WEAPONS: WeaponDef[] = [
  { id: "wood-sword", name: { fr: "Épée en bois", en: "Wooden sword" }, desc: { fr: "L'arme de départ. Légère et rapide.", en: "Your first weapon. Light and quick." }, price: 0,
    damage: 10, range: 2.0, arc: 1.0, cooldown: 0.45, knockback: 1.5, style: "sword", color: 0xb98a55, handle: 0x6b4a2b },
  { id: "iron-sword", name: { fr: "Épée en fer", en: "Iron sword" }, desc: { fr: "Une vraie lame de chevalier.", en: "A real knight's blade." }, price: 80,
    damage: 18, range: 2.1, arc: 1.0, cooldown: 0.45, knockback: 2, style: "sword", color: 0xc9d0d8, handle: 0x5a3b22 },
  { id: "crystal", name: { fr: "Lame de cristal", en: "Crystal blade" }, desc: { fr: "Forgée dans la Tour. Rapide et terrible.", en: "Forged in the Tower. Fast and fearsome." }, price: 1000,
    damage: 48, range: 2.4, arc: 1.2, cooldown: 0.38, knockback: 2.5, style: "crystal", color: CRYSTAL, handle: CRYSTAL_HANDLE, glow: true },

  { id: "bow", name: { fr: "Arc", en: "Bow" }, desc: { fr: "Tire des flèches de loin. Vise tout seul le monstre le plus proche.", en: "Shoots arrows from afar. Aims at the nearest monster by itself." }, price: 140,
    damage: 15, range: 18, arc: 0, cooldown: 0.55, knockback: 1, style: "bow", color: 0x8a5a30, handle: 0xd8c8a0, ranged: true },
  { id: "iron-bow", name: { fr: "Arc en fer", en: "Iron bow" }, desc: { fr: "Plus solide, il tire plus fort et plus vite.", en: "Sturdier: shoots harder and faster." }, price: 380,
    damage: 24, range: 19, arc: 0, cooldown: 0.5, knockback: 1.2, style: "bow", color: STEEL, handle: 0xe8e8e8, ranged: true },
  { id: "crystal-bow", name: { fr: "Arc de cristal", en: "Crystal bow" }, desc: { fr: "Ses flèches de lumière partent en rafale.", en: "Its arrows of light fly in quick bursts." }, price: 950,
    damage: 38, range: 21, arc: 0, cooldown: 0.42, knockback: 1.5, style: "bow", color: CRYSTAL, handle: 0xeafaff, ranged: true, glow: true },

  { id: "spear", name: { fr: "Lance", en: "Spear" }, desc: { fr: "Touche les monstres de loin.", en: "Hits monsters from further away." }, price: 160,
    damage: 22, range: 3.0, arc: 0.55, cooldown: 0.5, knockback: 2.5, style: "spear", color: 0xd8d8d8, handle: 0x7a5530 },
  { id: "iron-spear", name: { fr: "Lance en fer", en: "Iron spear" }, desc: { fr: "Toute en fer : elle pique bien plus fort.", en: "All iron: it stabs much harder." }, price: 420,
    damage: 34, range: 3.1, arc: 0.55, cooldown: 0.48, knockback: 3, style: "spear", color: STEEL, handle: 0x5a5a62 },
  { id: "crystal-spear", name: { fr: "Lance de cristal", en: "Crystal spear" }, desc: { fr: "Longue, rapide et brillante.", en: "Long, fast and shining." }, price: 1000,
    damage: 52, range: 3.3, arc: 0.6, cooldown: 0.42, knockback: 3, style: "spear", color: CRYSTAL, handle: CRYSTAL_HANDLE, glow: true },

  { id: "axe", name: { fr: "Hache de guerre", en: "War axe" }, desc: { fr: "Lente, mais frappe large et fort.", en: "Slow, but hits wide and hard." }, price: 260,
    damage: 34, range: 2.2, arc: 1.5, cooldown: 0.7, knockback: 3, style: "axe", color: 0x9aa3ad, handle: 0x4e3420 },
  { id: "steel-axe", name: { fr: "Hache de guerre en acier", en: "Steel war axe" }, desc: { fr: "Une lame d'acier qui fend tout.", en: "A steel blade that cleaves through anything." }, price: 600,
    damage: 52, range: 2.3, arc: 1.5, cooldown: 0.66, knockback: 3.5, style: "axe", color: STEEL, handle: 0x3a2a1c },
  { id: "crystal-axe", name: { fr: "Hache de guerre en cristal", en: "Crystal war axe" }, desc: { fr: "Énorme et pourtant légère.", en: "Huge, and yet light." }, price: 1300,
    damage: 80, range: 2.4, arc: 1.6, cooldown: 0.6, knockback: 4, style: "axe", color: CRYSTAL, handle: CRYSTAL_HANDLE, glow: true },

  { id: "hammer", name: { fr: "Marteau du Titan", en: "Titan's hammer" }, desc: { fr: "Écrase tout autour de toi.", en: "Smashes everything around you." }, price: 520,
    damage: 55, range: 2.4, arc: 2.2, cooldown: 0.95, knockback: 5, style: "hammer", color: 0x6e7781, handle: 0x3b2a1c },
  { id: "steel-hammer", name: { fr: "Marteau du Titan en acier", en: "Steel Titan's hammer" }, desc: { fr: "Chaque coup fait trembler le sol.", en: "Every blow shakes the ground." }, price: 1100,
    damage: 85, range: 2.5, arc: 2.2, cooldown: 0.9, knockback: 5.5, style: "hammer", color: STEEL, handle: 0x2a2a32 },
  { id: "crystal-hammer", name: { fr: "Marteau du Titan en cristal", en: "Crystal Titan's hammer" }, desc: { fr: "Aucune arme ne frappe aussi fort en un seul coup.", en: "No weapon hits this hard in a single blow." }, price: 2200,
    damage: 130, range: 2.6, arc: 2.3, cooldown: 0.8, knockback: 6, style: "hammer", color: CRYSTAL, handle: CRYSTAL_HANDLE, glow: true },

  // On its own, on the altar at the side of the armory. (Its id is the one saved games have known it by since it was red and black.)
  { id: "void-sword", name: { fr: "Épée de la Terre", en: "Sword of the Earth" }, desc: { fr: "Verte comme les forêts, bleue comme les océans. La plus forte des armes de la Terre.", en: "Green as the forests, blue as the oceans. The strongest weapon on Earth." }, price: 5000,
    damage: 95, range: 2.7, arc: 1.4, cooldown: 0.4, knockback: 4, style: "earth", color: 0x35d07a, handle: 0x1c4a8a, glow: true },

  // One comes out with each new planet: as fast as the Sword of the Earth, and 5% stronger than the one before.
  { id: "moon-spear", name: { fr: "Lance lunaire", en: "Lunar spear" }, desc: { fr: "5 % plus forte que l'épée de la Terre, et elle garde ses étoiles.", en: "5% stronger than the Sword of the Earth, and it keeps its stars." }, price: 6000,
    damage: 95 * STEP, range: 3.4, arc: 0.7, cooldown: 0.4, knockback: 4, style: "spear", color: 0xc9b0ff, handle: 0xf2f4f8, glow: true, planet: "moon" },
  { id: "mars-bow", name: { fr: "Arc martien", en: "Martian bow" }, desc: { fr: "5 % plus fort que la lance lunaire, et il garde ses étoiles.", en: "5% stronger than the Lunar spear, and it keeps its stars." }, price: 8000,
    damage: 95 * STEP ** 2, range: 22, arc: 0, cooldown: 0.4, knockback: 2, style: "bow", color: 0xff5a2a, handle: 0xf2cfa4, ranged: true, glow: true, planet: "mars" },
  { id: "saturn-axe", name: { fr: "Hache saturnienne", en: "Saturnian axe" }, desc: { fr: "5 % plus forte que l'arc martien, et elle garde ses étoiles.", en: "5% stronger than the Martian bow, and it keeps its stars." }, price: 10000,
    damage: 95 * STEP ** 3, range: 2.7, arc: 1.7, cooldown: 0.4, knockback: 4.5, style: "axe", color: 0xffd98a, handle: 0x5a3d9a, glow: true, planet: "saturn" },
  { id: "sun-hammer", name: { fr: "Marteau solaire", en: "Solar hammer" }, desc: { fr: "5 % plus fort que la hache saturnienne, et il garde ses étoiles.", en: "5% stronger than the Saturnian axe, and it keeps its stars." }, price: 12000,
    damage: 95 * STEP ** 4, range: 2.8, arc: 2.3, cooldown: 0.4, knockback: 6, style: "hammer", color: 0xfff06a, handle: 0x5a1e08, glow: true, planet: "sun" },
  { id: "meteor-sword", name: { fr: "Épée météorite", en: "Meteorite sword" }, desc: { fr: "5 % plus forte que le marteau solaire, et elle garde ses étoiles.", en: "5% stronger than the Solar hammer, and it keeps its stars." }, price: 15000,
    damage: 95 * STEP ** 5, range: 2.9, arc: 2, cooldown: 0.4, knockback: 4.5, style: "sword", color: 0xff5a10, handle: 0x26222b, glow: true, planet: "meteor" },
];

/** Can it be bought yet? A planet's weapon comes out when you reach that planet. */
export function forged(w: WeaponDef, unlocked: number): boolean {
  return !w.planet || unlocked >= floorsOn(w.planet)[0];
}
/** The level a weapon has when bought: a planet's weapon keeps the stars of the ones it improves on. */
export function boughtLevel(w: WeaponDef, owned: Record<string, number>): number {
  return w.planet ? Math.max(1, ...WEAPONS.filter((x) => x.planet || x.style === "earth").map((x) => owned[x.id] ?? 0)) : 1;
}

/** A weapon's rarity rank follows its price. */
export function weaponTier(w: WeaponDef): Tier {
  const steps: [number, Tier][] = [[0, "common"], [160, "uncommon"], [420, "rare"], [600, "epic"], [1100, "legendary"], [1300, "mythic"]];
  return steps.find(([max]) => w.price <= max)?.[1] ?? "divine";
}

export type SpellKind = "projectile" | "nova" | "heal" | "shield" | "blink" | "meteor";

export interface SpellDef {
  id: string;
  /** its picture, in public/icons */
  icon: IconName;
  name: Text;
  desc: Text;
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
  /** projectiles: how many, fanned out over `spread` radians */
  count?: number;
  spread?: number;
  /** projectiles: share of the damage that heals you */
  lifesteal?: number;
  /** nova: how hard monsters are blown away */
  push?: number;
  /** shield: seconds, and the share of damage it stops */
  duration?: number;
  block?: number;
  /** heal: more health, a little every second, for `duration` seconds */
  regen?: number;
  /** nova: lightning strikes the monsters it hits */
  bolts?: boolean;
  /** blink: metres jumped forward (with `block`: a bubble goes up on arrival) */
  distance?: number;
}

/** The aliens' present, on arriving on Saturn. Only kept in the bag for now: one day it will call them back. */
export const WHISTLE = {
  name: { fr: "Sifflet à antennes", en: "Whistle with antennas" } as Text,
  desc: { fr: "Le cadeau des extraterrestres. Garde-le bien : plus tard, il servira à les rappeler.", en: "The aliens' present. Keep it safe: later on, it will call them back." } as Text,
  color: 0x3affd8,
};

export const SPELLS: SpellDef[] = [
  { id: "fireball", icon: "fireball", name: { fr: "Boule de feu", en: "Fireball" }, desc: { fr: "Le sort de départ. Une boule de feu droit devant.", en: "Your first spell. A ball of fire straight ahead." }, price: 0,
    kind: "projectile", mana: 12, cooldown: 0.6, damage: 20, color: 0xff7a1a, speed: 16 },
  { id: "frost", icon: "frost", name: { fr: "Éclat de givre", en: "Frost shard" }, desc: { fr: "Ralentit les monstres touchés.", en: "Slows the monsters it hits." }, price: 120,
    kind: "projectile", mana: 14, cooldown: 0.7, damage: 16, color: 0x8fd8ff, speed: 18, slow: 3 },
  { id: "heal", icon: "heal", name: { fr: "Soin", en: "Heal" }, desc: { fr: "Te rend de la vie.", en: "Gives you back health." }, price: 200,
    kind: "heal", mana: 30, cooldown: 6, damage: 0, color: 0x6dff8a, heal: 40 },
  { id: "lightning", icon: "lightning", name: { fr: "Éclair", en: "Lightning" }, desc: { fr: "Très rapide, traverse tous les monstres.", en: "Very fast, goes through every monster." }, price: 350,
    kind: "projectile", mana: 20, cooldown: 0.8, damage: 32, color: 0xfff27a, speed: 34, pierce: true },
  { id: "storm", icon: "storm", name: { fr: "Tempête", en: "Storm" }, desc: { fr: "Une explosion autour de toi.", en: "An explosion all around you." }, price: 600,
    kind: "nova", mana: 35, cooldown: 4, damage: 45, color: 0xc77dff, radius: 5 },
  { id: "blink", icon: "blink", name: { fr: "Téléportation", en: "Blink" }, desc: { fr: "Un bond de 6 mètres droit devant, pour échapper aux monstres.", en: "A 6-metre leap straight ahead, to get away from monsters." }, price: 180,
    kind: "blink", mana: 15, cooldown: 2.5, damage: 0, color: 0x7affff, distance: 6 },
  { id: "triple", icon: "triple", name: { fr: "Triple feu", en: "Triple fire" }, desc: { fr: "Trois boules de feu en éventail.", en: "Three fireballs in a fan." }, price: 260,
    kind: "projectile", mana: 22, cooldown: 0.9, damage: 18, color: 0xff4a1a, speed: 16, count: 3, spread: 0.5 },
  { id: "shield", icon: "shield", name: { fr: "Bouclier magique", en: "Magic shield" }, desc: { fr: "Une bulle qui arrête 70 % des dégâts pendant 5 secondes.", en: "A bubble that stops 70% of damage for 5 seconds." }, price: 300,
    kind: "shield", mana: 30, cooldown: 12, damage: 0, color: 0x5ab0ff, duration: 5, block: 0.7 },
  { id: "tornado", icon: "tornado", name: { fr: "Tornade", en: "Tornado" }, desc: { fr: "Souffle tous les monstres autour de toi, très loin.", en: "Blows every monster around you far away." }, price: 380,
    kind: "nova", mana: 28, cooldown: 3.5, damage: 15, color: 0xd8f0ff, radius: 6, push: 14 },
  { id: "drain", icon: "drain", name: { fr: "Vol de vie", en: "Life drain" }, desc: { fr: "Un rayon qui te soigne de la moitié des dégâts qu'il fait.", en: "A bolt that heals you for half the damage it deals." }, price: 450,
    kind: "projectile", mana: 18, cooldown: 0.8, damage: 26, color: 0xff3a7a, speed: 20, lifesteal: 0.5 },
  { id: "meteor", icon: "meteor-spell", name: { fr: "Pluie de météores", en: "Meteor shower" }, desc: { fr: "Des météores tombent du ciel sur les monstres.", en: "Meteors fall from the sky onto the monsters." }, price: 800,
    kind: "meteor", mana: 40, cooldown: 5, damage: 40, color: 0xff8a2a, radius: 1.8, count: 6 },
  // Mixes of two spells.
  { id: "frost-storm", icon: "blizzard", name: { fr: "Tempête givrée", en: "Frost storm" }, desc: { fr: "Tempête + givre : une explosion glacée qui ralentit tous les monstres autour de toi.", en: "Storm + frost: an icy explosion that slows every monster around you." }, price: 900,
    kind: "nova", mana: 40, cooldown: 4.5, damage: 55, color: 0x7ac8ff, radius: 6, slow: 4 },
  { id: "intensive-heal", icon: "bigheal", name: { fr: "Soin intensif", en: "Intensive care" }, desc: { fr: "Un gros soin tout de suite, puis encore un peu de vie chaque seconde pendant 5 secondes.", en: "A big heal at once, then a little more health every second for 5 seconds." }, price: 700,
    kind: "heal", mana: 45, cooldown: 9, damage: 0, color: 0x2affa0, heal: 60, regen: 8, duration: 5 },
  { id: "thunder-tornado", icon: "thunder", name: { fr: "Tornade d'éclairs", en: "Lightning tornado" }, desc: { fr: "Tornade + éclair : la foudre frappe les monstres et le vent les emporte.", en: "Tornado + lightning: thunder strikes the monsters and the wind sweeps them away." }, price: 1100,
    kind: "nova", mana: 45, cooldown: 5, damage: 65, color: 0xfff27a, radius: 7, push: 13, bolts: true },
  { id: "magic-blink", icon: "portal", name: { fr: "Téléportation magique", en: "Magic blink" }, desc: { fr: "Téléportation + bouclier : tu bondis, et une bulle arrête 50 % des dégâts pendant 5 secondes.", en: "Blink + shield: you leap, and a bubble stops 50% of damage for 5 seconds." }, price: 650,
    kind: "blink", mana: 35, cooldown: 8, damage: 0, color: 0xb07aff, distance: 6, duration: 5, block: 0.5 },
];

/** How many spells can be on number keys (1-9); the rest stay in the bag. */
export const SPELL_KEYS = 9;

export interface ItemDef {
  id: "hp-potion" | "mana-potion" | "heart";
  name: Text;
  desc: Text;
  price: number;
}

export const ITEMS: ItemDef[] = [
  { id: "hp-potion", name: { fr: "Potion de vie", en: "Health potion" }, desc: { fr: "Rend 50 points de vie.", en: "Restores 50 health." }, price: 20 },
  { id: "mana-potion", name: { fr: "Potion de mana", en: "Mana potion" }, desc: { fr: "Rend 40 points de mana.", en: "Restores 40 mana." }, price: 15 },
  { id: "heart", name: { fr: "Cœur de géant", en: "Giant's heart" }, desc: { fr: "+20 points de vie maximum, pour toujours (jusqu'à 200).", en: "+20 max health, forever (up to 200)." }, price: 120 },
];

export type GearId = "vest" | "helmet" | "shield" | "crystal-vest" | "crystal-helmet" | "crystal-shield" | "bomb" | "nuke" | "boots" | "clover";

export interface GearDef {
  id: GearId;
  name: Text;
  desc: Text;
  price: number;
  /** armour: share of damage taken away; bomb: bought by the piece; perk: bought once */
  kind: "armor" | "bomb" | "perk";
  armor?: number;
  /** armour: where it's worn (only the best one on each part counts, and shows) */
  part?: "body" | "head" | "arm";
  /** bombs: damage in the first world, and reach of the blast in metres */
  damage?: number;
  blast?: number;
}

/** The gear shop: protections you wear, and useful things. */
export const GEAR: GearDef[] = [
  { id: "vest", kind: "armor", part: "body", armor: 0.15, price: 150,
    name: { fr: "Gilet de protection", en: "Protective vest" },
    desc: { fr: "Les monstres te font 15 % de dégâts en moins. Tu le portes pour de vrai !", en: "Monsters do 15% less damage to you. You really wear it!" } },
  { id: "helmet", kind: "armor", part: "head", armor: 0.1, price: 110,
    name: { fr: "Casque", en: "Helmet" },
    desc: { fr: "10 % de dégâts en moins, et il a la classe.", en: "10% less damage, and it looks great." } },
  { id: "shield", kind: "armor", part: "arm", armor: 0.2, price: 260,
    name: { fr: "Bouclier", en: "Shield" },
    desc: { fr: "20 % de dégâts en moins. Il se porte au bras gauche.", en: "20% less damage. Worn on the left arm." } },
  { id: "crystal-vest", kind: "armor", part: "body", armor: 0.2, price: 700,
    name: { fr: "Gilet de cristal", en: "Crystal vest" },
    desc: { fr: "20 % de dégâts en moins. Il remplace le gilet simple.", en: "20% less damage. Replaces the plain vest." } },
  { id: "crystal-helmet", kind: "armor", part: "head", armor: 0.15, price: 550,
    name: { fr: "Casque de cristal", en: "Crystal helmet" },
    desc: { fr: "15 % de dégâts en moins. Il remplace le casque simple.", en: "15% less damage. Replaces the plain helmet." } },
  { id: "crystal-shield", kind: "armor", part: "arm", armor: 0.25, price: 1100,
    name: { fr: "Bouclier de cristal", en: "Crystal shield" },
    desc: { fr: "25 % de dégâts en moins. Il remplace le bouclier simple.", en: "25% less damage. Replaces the plain shield." } },
  { id: "bomb", kind: "bomb", price: 30, damage: 45, blast: 3.8,
    name: { fr: "Bombe", en: "Bomb" },
    desc: { fr: "Lance-la : elle explose sur tous les monstres autour.", en: "Throw it: it blows up every monster around." } },
  { id: "nuke", kind: "bomb", price: 150, damage: 135, blast: 6.5,
    name: { fr: "Bombe nucléaire", en: "Nuclear bomb" },
    desc: { fr: "3 fois plus de dégâts que la bombe, et elle explose bien plus loin.", en: "3 times the bomb's damage, and a much bigger blast." } },
  { id: "boots", kind: "perk", price: 220,
    name: { fr: "Bottes de course", en: "Running boots" },
    desc: { fr: "Tu cours 25 % plus vite, pour toujours.", en: "You run 25% faster, forever." } },
  { id: "clover", kind: "perk", price: 300,
    name: { fr: "Trèfle porte-bonheur", en: "Lucky clover" },
    desc: { fr: "Les monstres te donnent 50 % de pièces en plus.", en: "Monsters give you 50% more coins." } },
];

/** The armour that counts: the best owned for each part of the body. */
export function wornArmor(owned: string[]): GearDef[] {
  return (["body", "head", "arm"] as const).flatMap((part) => {
    const all = GEAR.filter((g) => g.part === part && owned.includes(g.id));
    return all.length ? [all.reduce((a, b) => (b.armor! > a.armor! ? b : a))] : [];
  });
}

export type ClothesId = "ripped-jeans" | "summer-shirt" | "cap" | "beanie" | "shorts" | "high-tops" | "monster-tee" | "sweater";

export interface ClothesDef {
  id: ClothesId;
  /** one garment at a time on each part */
  part: "head" | "top" | "legs" | "feet";
  name: Text;
  desc: Text;
  price: number;
  color: string;
}

/** The clothes shop: just for style, worn over the Meebit's own clothes (see clothes.ts). */
export const CLOTHES: ClothesDef[] = [
  { id: "cap", part: "head", price: 80, color: "#2a4fb0", name: { fr: "Casquette", en: "Cap" },
    desc: { fr: "Bleue, avec le petit monstre devant.", en: "Blue, with the little monster on the front." } },
  { id: "beanie", part: "head", price: 90, color: "#7a4bd0", name: { fr: "Bonnet", en: "Beanie" },
    desc: { fr: "Violet et bien chaud, avec un gros pompon.", en: "Purple and warm, with a big pompom." } },
  { id: "monster-tee", part: "top", price: 100, color: "#ffc93a", name: { fr: "T-shirt monstre", en: "Monster t-shirt" },
    desc: { fr: "Jaune, avec une tête de monstre qui sourit.", en: "Yellow, with a grinning monster's face." } },
  { id: "summer-shirt", part: "top", price: 140, color: "#25b5c9", name: { fr: "Chemise d'été", en: "Summer shirt" },
    desc: { fr: "Des fleurs, des feuilles et le col ouvert : c'est les vacances.", en: "Flowers, leaves and an open collar: holidays!" } },
  { id: "sweater", part: "top", price: 200, color: "#c8323c", name: { fr: "Pull", en: "Sweater" },
    desc: { fr: "En grosse laine rouge, avec des motifs d'hiver.", en: "Thick red wool with a winter pattern." } },
  { id: "shorts", part: "legs", price: 110, color: "#ff7a2f", name: { fr: "Short", en: "Shorts" },
    desc: { fr: "Orange avec des bandes blanches, pour courir.", en: "Orange with white stripes, made for running." } },
  { id: "ripped-jeans", part: "legs", price: 180, color: "#3f6ea8", name: { fr: "Jean à trous", en: "Ripped jeans" },
    desc: { fr: "De vrais trous : on voit les genoux.", en: "Real holes: your knees show." } },
  { id: "high-tops", part: "feet", price: 350, color: "#d8222e", name: { fr: "Baskets montantes", en: "High-tops" },
    desc: { fr: "Rouge, blanc et noir, comme les stars du basket.", en: "Red, white and black, like basketball stars wear." } },
];

/** The garments among `ids`, one for each part of the body (the last one put on). */
export function wornClothes(ids: string[]): ClothesDef[] {
  return (["head", "top", "legs", "feet"] as const).flatMap((part) => {
    const id = ids.filter((x) => CLOTHES.some((c) => c.id === x && c.part === part)).pop();
    return id ? [CLOTHES.find((c) => c.id === id)!] : [];
  });
}

/** What's worn after picking garment `id`: it replaces the one on the same part, or comes off if it was on. */
export function changeClothes(outfit: string[], id: ClothesId): string[] {
  if (outfit.includes(id)) return outfit.filter((x) => x !== id);
  return wornClothes([...outfit, id]).map((c) => c.id);
}

/** Coins for a training challenge: a little something, much less than fighting monsters. */
export function trainingCoins(score: number, record: boolean): number {
  return score > 0 ? Math.min(10, 1 + Math.floor(score / 25)) + (record ? 5 : 0) : 0;
}

/** Giant's hearts: +20 max health each, up to 5 (200 health in all). */
export const MAX_HEARTS = 5;
export const heartPrice = (owned: number) => 120 * (1 + owned);

/** What a Meebit costs, by type: the rarer, the dearer. */
export const TYPE_PRICE: Record<MeebitType, number> = {
  human: 500, pig: 800, elephant: 1500, robot: 3000, skeleton: 5000, visitor: 10000, dissected: 20000,
};
export const skinPrice = (token: number): number => SKINS.find((s) => s.token === token)?.price ?? TYPE_PRICE[meebitType(token)];

const rare = (...tokens: number[]) => tokens.map((token) => ({ token, price: TYPE_PRICE[meebitType(token)] }));
/** A thrown spear hits a little harder than a stab. */
export const THROW_POWER = 1.3;
/** The girls and the boys among the human skins (by the Meebit's skeleton): as many of each. */
export const GIRLS = new Set([2000, 17128, 3133, 11219, 8878, 8256, 12610, 956, 16506, 15573, 1725, 3, 9999]);
export const BOYS = new Set([10, 7487, 1414, 18519, 14951, 9975, 16195, 12152, 4688, 5457, 18830, 15000, 7000]);
/** Meebits the player can wear. The first one is free; the first SKINS_ON_SHOW stand in the shop, the rest are in its list. */
export const SKINS: { token: number; price: number }[] = [
  // The four rows of stands, front to back: girls and boys in turn, and one of each rarer type.
  { token: 2000, price: 0 }, { token: 10, price: 150 }, ...rare(8506, 105),
  { token: 17128, price: 400 }, { token: 7487, price: 400 }, { token: 3133, price: 350 }, ...rare(564),
  { token: 1414, price: 350 }, { token: 11219, price: 300 }, { token: 18519, price: 300 }, ...rare(155),
  { token: 14951, price: 280 }, { token: 8878, price: 280 }, ...rare(1990, 8369),
  // The rest is in the list only.
  { token: 3, price: 60 }, { token: 9999, price: 250 }, { token: 15000, price: 350 }, { token: 7000, price: 450 },
  { token: 8256, price: 320 }, { token: 9975, price: 320 }, { token: 12610, price: 320 }, { token: 16195, price: 320 },
  { token: 956, price: 300 }, { token: 12152, price: 300 }, { token: 16506, price: 260 }, { token: 4688, price: 260 },
  { token: 15573, price: 240 }, { token: 5457, price: 240 }, { token: 1725, price: 220 }, { token: 18830, price: 220 },
  ...rare(45, 178, 2785, 108, 7, 1445, 517, 256, 776, 10761),
];
export const SKINS_ON_SHOW = 16;
/** Which name to show for a Meebit: girl, boy, or its type (an i18n key). */
export function skinLabel(token: number): `type.${MeebitType | "girl" | "boy"}` {
  return `type.${GIRLS.has(token) ? "girl" : BOYS.has(token) ? "boy" : meebitType(token)}`;
}


export type MonsterKind = "slime" | "goblin" | "bat" | "golem" | "shaman";

/**
 * Players see a planet and a level on it: Earth 1 to 10, the Moon 1 to 10, Mars, Saturn, the Sun, then the Meteorite. There used to be five times
 * as many levels, and games saved then (here, online, on the leaderboard) still count that way. So the number
 * stored and shared, the "floor", goes up five at a time: 1, 6, 11… Any number in between means the same level.
 */
export const LEVEL_STEP = 5;
const LEVELS_PER_PLANET = 10;
const startOf = (planet: Planet): number => PLANETS.indexOf(planet) * LEVELS_PER_PLANET * LEVEL_STEP + 1;
export const MOON_FLOOR = startOf("moon"), MARS_FLOOR = startOf("mars"), SATURN_FLOOR = startOf("saturn"), SUN_FLOOR = startOf("sun"), METEOR_FLOOR = startOf("meteor");
/** The number kept by whoever has beaten every level there is, for now, and the last of these levels. */
export const END_FLOOR = PLANETS.length * LEVELS_PER_PLANET * LEVEL_STEP + 1, LAST_FLOOR = END_FLOOR - LEVEL_STEP;
/** A guardian waits every so many levels. */
export const GUARDIAN_EVERY = 5;

const EARTH_MONSTERS: MonsterKind[][] = [
  ["slime", "goblin"], ["slime", "bat", "goblin"], ["goblin", "bat", "shaman"], ["slime", "golem", "shaman", "bat"],
  ["goblin", "bat", "golem", "shaman"], ["slime", "bat", "goblin", "shaman"], ["goblin", "golem", "bat"], ["slime", "goblin", "bat", "golem"],
  ["slime", "goblin", "golem", "shaman"], ["golem", "bat", "shaman", "goblin"],
];
/** The kinds of monsters living on a level. */
export function monsterKinds(floor: number): MonsterKind[] {
  return EARTH_MONSTERS[worldOf(floor) - 1] ?? ["slime", "goblin", "bat", "golem", "shaman"];
}

export { PLANETS };
export type { Planet };
/** The planet whose Tower holds a level. */
export function planetOf(floor: number): Planet {
  return PLANETS[Math.min(PLANETS.length - 1, Math.floor((floor - 1) / (LEVELS_PER_PLANET * LEVEL_STEP)))];
}
/** The planets a game has already travelled to. */
export type Been = { [p in Planet]?: boolean };
/** The planets whose levels can be picked, the furthest first: reached, and the trip there already made (the first one isn't to be missed). */
export function visitedPlanets(unlocked: number, been: Been): Planet[] {
  return [...PLANETS].reverse().filter((p) => p === "earth" || unlocked > startOf(p) || (unlocked === startOf(p) && !!been[p]));
}
/** Where a game starts again: the furthest of them. */
export function startPlanet(unlocked: number, been: Been): Planet {
  return visitedPlanets(unlocked, been)[0];
}
/** The levels of a planet's Tower, from its first to its last. */
export function floorsOn(planet: Planet): [number, number] {
  return [startOf(planet), startOf(planet) + (LEVELS_PER_PLANET - 1) * LEVEL_STEP];
}

/** A level's number on its planet, from 1. */
export function levelOn(floor: number): number {
  return worldOf(floor) - worldOf(floorsOn(planetOf(floor))[0]) + 1;
}
/** Every level has its own look. */
export function themeOf(floor: number): Theme {
  const list = THEMES[planetOf(floor)];
  return list[(levelOn(floor) - 1) % list.length];
}
/** Is a guardian waiting there? */
export function hasGuardian(floor: number): boolean {
  return worldOf(floor) % GUARDIAN_EVERY === 0;
}

/** A level's number counted from the very first one on Earth (the Moon starts at 11, Mars at 21, Saturn at 31, the Sun at 41, the Meteorite at 51). */
export function worldOf(floor: number): number {
  return Math.floor((floor - 1) / LEVEL_STEP) + 1;
}
/** The number a level is stored under, from any number that means it. */
export function floorId(floor: number): number {
  return Math.min(END_FLOOR, (worldOf(Math.max(1, floor)) - 1) * LEVEL_STEP + 1);
}
/** Which of the monsters' colours a level uses (the sixth set is the moon's, then come Earth's levels 6 to 10, Mars, Saturn, the Sun and the Meteorite). */
export function paletteOf(world: number): number {
  const planet = planetOf((world - 1) * LEVEL_STEP + 1);
  return planet === "earth" ? (world <= 5 ? world - 1 : world) : { moon: 5, mars: 11, saturn: 12, sun: 13, meteor: 14 }[planet];
}
/**
 * How much tougher monsters are on a floor (their health). Earth's ten levels follow what a player can have bought by
 * then. On each planet after it things hit harder (POWER), and the monsters take ever more blows all the same.
 */
const TOUGHNESS = [1, 1.7, 2.7, 4, 5.6, 7.5, 9.5, 11, 12.5, 14];
export function difficulty(floor: number): number {
  const w = worldOf(floor), planet = PLANETS.indexOf(planetOf(floor));
  return TOUGHNESS[w - 1] ?? POWER[planetOf(floor)] * (10 + 0.5 * Math.min(planet, 4) + 0.1 * Math.max(0, planet - 4) + 0.4 * (levelOn(floor) - 1));
}
/** What a level pays follows its number, not the monsters' health: coins would lose their worth. */
export function pay(floor: number): number {
  const w = worldOf(floor);
  return [1, 1.6, 2.4, 3.4, 4.6, 6, 7.5, 9, 10.5][w - 1] ?? 12 + 1.5 * (w - 10);
}
/**
 * How much harder monsters hit. It grows more slowly than their health, and stops: with full health and all
 * the armour (200, 60% less damage), even a guardian never beats you in one blow.
 */
export function damageScale(floor: number): number {
  const w = worldOf(floor);
  return w <= 10 ? 1 + 0.25 * (w - 1) : Math.min(5.6, 3.25 + 0.06 * (w - 10));
}

/** Lost several times in a row on the same level? You hit harder there and take less, until you win or go elsewhere. */
export function helpAfter(losses: number): { hit: number; hurt: number } {
  return losses < 3 ? { hit: 1, hurt: 1 } : losses < 5 ? { hit: 1.3, hurt: 0.7 } : { hit: 1.6, hurt: 0.5 };
}

/** A guardian's big moves, on top of its blows. Each one is announced on the ground first. */
export type GuardianMove = "slam" | "charge" | "barrage";
export const GUARDIAN_MOVES: GuardianMove[] = ["slam", "charge", "barrage"];
export function guardianMoves(floor: number): GuardianMove[] {
  return ([["slam"], ["slam", "barrage"], ["charge", "slam"]] as GuardianMove[][])[Math.floor(worldOf(floor) / GUARDIAN_EVERY) - 1] ?? ["charge", "barrage", "slam"];
}

/**
 * Progress after clearing `floor`: only the level a player was up to opens the next one, so helping (or
 * being helped by) a friend higher up gives coins but skips nothing.
 */
export function nextUnlocked(unlocked: number, floor: number): number {
  return floor === unlocked ? floor + LEVEL_STEP : unlocked;
}

/** How much harder things hit on each planet, where monsters have more and more health. */
export const POWER: Record<Planet, number> = { earth: 1, moon: 3, mars: 6, saturn: 9, sun: 12, meteor: 15 };

/** Weapons go up to level 3; each level adds 30% damage (so level 3 hits 60% harder). */
export const WEAPON_MAX_LEVEL = 3;
export function weaponDamage(w: WeaponDef, level: number): number {
  return Math.round(w.damage * (1 + 0.3 * (Math.min(level, WEAPON_MAX_LEVEL) - 1)));
}
/** How far Blink goes at a level, in metres. */
export function blinkDistance(s: SpellDef, level: number): number {
  return (s.distance ?? 6) * (0.85 + 0.15 * level);
}
/** Spells go up to level 5; each level adds 30% (damage, or healing for the Heal spell). */
export const SPELL_MAX_LEVEL = 5;
export function spellPower(level: number): number {
  return 1 + 0.3 * (Math.min(level, SPELL_MAX_LEVEL) - 1);
}
export function spellDamage(s: SpellDef, level: number): number {
  return Math.round(s.damage * spellPower(level));
}
/** How far an item is upgraded, in stars: levels are for the Tower. */
export const stars = (level: number, max: number): string => "★".repeat(level) + "☆".repeat(Math.max(0, max - level));

export function upgradeCost(price: number, level: number): number {
  return Math.round(Math.max(30, price * 0.5) * level);
}

/** Dances, in the order they unlock: one new dance for each level cleared. Ids are motion names. */
export const DANCE_LIST: { id: string; name: Text }[] = [
  { id: "dance-boogie", name: { fr: "Boogie", en: "Boogie" } },
  { id: "dance-macarena", name: { fr: "Macarena", en: "Macarena" } },
  { id: "dance-salsa", name: { fr: "Salsa", en: "Salsa" } },
  { id: "dance-two-step", name: { fr: "Two-step", en: "Two-step" } },
  { id: "dance-silly", name: { fr: "Danse rigolote", en: "Silly dance" } },
  { id: "dance-pump-it-up", name: { fr: "Pump it up", en: "Pump it up" } },
  { id: "dance-cancan", name: { fr: "French cancan", en: "Cancan" } },
  { id: "dance-shuffling", name: { fr: "Shuffle", en: "Shuffle" } },
  { id: "dance-wave-hip-hop", name: { fr: "Vague hip-hop", en: "Hip-hop wave" } },
  { id: "dance-belly-dance", name: { fr: "Danse du ventre", en: "Belly dance" } },
  { id: "dance-gangnam-style", name: { fr: "Gangnam style", en: "Gangnam style" } },
  { id: "dance-thriller", name: { fr: "Thriller", en: "Thriller" } },
  { id: "dance-floss", name: { fr: "Floss", en: "Floss" } },
  { id: "dance-dab", name: { fr: "Le dab", en: "Dab" } },
  { id: "dance-break-toprock", name: { fr: "Pas de breakdance", en: "Break toprock" } },
  { id: "dance-disco", name: { fr: "Disco", en: "Disco" } },
  { id: "dance-robot", name: { fr: "Le robot", en: "The robot" } },
  { id: "dance-rumba", name: { fr: "Rumba", en: "Rumba" } },
  { id: "dance-break-2", name: { fr: "Breakdance au sol", en: "Break footwork" } },
  { id: "dance-chicken", name: { fr: "La danse des canards", en: "Chicken dance" } },
  { id: "dance-moonwalk", name: { fr: "Moonwalk", en: "Moonwalk" } },
  { id: "dance-headbang", name: { fr: "Tête de rockeur", en: "Headbang" } },
  { id: "dance-capoeira", name: { fr: "Capoeira", en: "Capoeira" } },
  { id: "dance-break-wave", name: { fr: "La vague", en: "The arm wave" } },
  { id: "dance-twist", name: { fr: "Le twist", en: "The twist" } },
  { id: "dance-break-flare", name: { fr: "Le moulin", en: "Break flare" } },
  { id: "dance-swim", name: { fr: "La nage", en: "The swim" } },
  { id: "dance-egyptian", name: { fr: "La danse du pharaon", en: "Pharaoh's dance" } },
  { id: "dance-thriller-2", name: { fr: "Thriller 2", en: "Thriller 2" } },
  { id: "dance-dj", name: { fr: "Le DJ", en: "The DJ" } },
  { id: "dance-break-6", name: { fr: "Le grand gel", en: "Break freeze" } },
  { id: "dance-hula", name: { fr: "Hula", en: "Hula" } },
  { id: "dance-air-guitar", name: { fr: "Guitare de l'air", en: "Air guitar" } },
  { id: "dance-bottom-g", name: { fr: "Le groove", en: "The groove" } },
  { id: "dance-sprinkler", name: { fr: "L'arroseur", en: "The sprinkler" } },
  { id: "dance-break-3", name: { fr: "Le ver de terre", en: "Break ground moves" } },
  { id: "dance-lasso", name: { fr: "Le cow-boy", en: "The cowboy" } },
  { id: "dance-star-jump", name: { fr: "Sauts en étoile", en: "Star jumps" } },
  { id: "dance-piano", name: { fr: "Le pianiste", en: "The pianist" } },
  { id: "dance-belly-dance-2", name: { fr: "Danse orientale", en: "Eastern dance" } },
  { id: "dance-break-10", name: { fr: "Le grand break", en: "The big break" } },
  { id: "dance-excited", name: { fr: "Trop content", en: "So happy" } },
  { id: "dance-ninja", name: { fr: "Le ninja", en: "The ninja" } },
  { id: "dance-floating", name: { fr: "En apesanteur", en: "Weightless" } },
  { id: "dance-combo-2", name: { fr: "Kung-fu", en: "Kung fu" } },
  { id: "dance-laughing", name: { fr: "Mort de rire", en: "Laughing" } },
  { id: "dance-break-4", name: { fr: "Le b-boy", en: "The b-boy" } },
  { id: "dance-spin", name: { fr: "La toupie", en: "The spin" } },
  { id: "dance-thriller-3", name: { fr: "Thriller 3", en: "Thriller 3" } },
  { id: "dance-taunt", name: { fr: "La provoc", en: "The tease" } },
  { id: "dance-combo-3", name: { fr: "Le dragon", en: "The dragon" } },
  { id: "dance-run-ninja", name: { fr: "La course ninja", en: "Ninja run" } },
  { id: "dance-kamehameha", name: { fr: "La boule d'énergie", en: "Energy blast" } },
];
const DANCES_PER_LEVEL = 2;
/** The dances won by beating a level for the first time, as long as there are some left (the first one is there from the start). */
export const dancesFor = (floor: number) => DANCE_LIST.slice(1 + (worldOf(floor) - 1) * DANCES_PER_LEVEL, 1 + worldOf(floor) * DANCES_PER_LEVEL);
/** The level that unlocks a dance. */
export const danceLevel = (id: string): number => Math.floor((DANCE_LIST.findIndex((d) => d.id === id) - 1) / DANCES_PER_LEVEL) * LEVEL_STEP + 1;
/** The dances of someone whose next level to beat is `next`, with any they already had. */
export function dancesAt(next: number, had: readonly string[] = []): string[] {
  const won = DANCE_LIST.slice(0, 1 + (worldOf(next) - 1) * DANCES_PER_LEVEL).map((d) => d.id);
  return [...had, ...won.filter((id) => !had.includes(id))];
}
