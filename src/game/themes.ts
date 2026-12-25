// The look of every level. Each planet has ten levels, and each level has its own theme: a name, colours, what
// stands in the room, what lies along the walls and what floats in the air.
import type { Text } from "./i18n";
import type { Air, Prop } from "./scenery";

/** The planets, in the order they are reached. */
export const PLANETS = ["earth", "moon", "mars", "saturn", "sun", "meteor"] as const;
export type Planet = (typeof PLANETS)[number];
export interface Theme { name: Text; stands: Prop; edges: Prop; air: Air; floor: number; wall: number; accent: number; tint: number }

// French | English | standing | along the walls | in the air | floor | wall | glow | main colour of what stands there
const EARTH = `
La Prairie fleurie|Flower Meadow|tree|flower|petal|7fae5a|8a8f7a|ffe066|5fae4a
La Grotte aux cristaux|Crystal Cave|crystal|spire|dust|5d4f73|3e3550|b48cff|9a6aff
Le Cœur du volcan|Heart of the Volcano|spire|candle|ember|4a2420|2c1412|ff3a1a|ff5a2a
Le Palais de cristal|The Ice Palace|chess|crystal|snow|dceaff|a4b8e8|7a9aff|f0f6ff
Le Néant|The Void|pillar|crystal|data|22202e|14121c|ff4fd8|2a2438
La Jungle géante|The Giant Jungle|jungle|jungle|fly|4a7a3a|4e6238|b8ff5a|2f8a3a
Le Désert doré|The Golden Desert|desert|desert|sand|d9b36a|b98a4e|ffc83a|d8a860
Le Récif de corail|The Coral Reef|deep|deep|bubble|2c6a86|1d4a6c|3affd8|ff7a6a
Le Pays des bonbons|Candy Land|candy|candy|sprinkle|ffc2de|e88abc|fff0a0|ff5f9e
La Cité des robots|Robot City|neon|neon|data|2a3146|262d42|2af0ff|2af0ff`;

const MOON = `
La Mer de la Tranquillité|Sea of Tranquility|spire|spire|dust|a9a7b8|4a4470|ff5fb0|8a88a0
Les Cristaux roses|Pink Crystals|crystal|crystal|dust|9a90b0|54406e|ff7ad0|ff6ac0
Les Champignons lumineux|Glowing Mushrooms|mushroom|mushroom|fly|5a5480|38305a|5affd8|6a5aff
Le Laboratoire des slimes|The Slime Lab|tank|tank|bubble|6a7488|3e4860|8aff4a|6aff6a
Le Trône lunaire|The Moon Throne|knight|candle|dust|8078a0|443c68|ffd04a|c0b8e0
Le Fromage géant|The Giant Cheese|hive|barrels|sprinkle|f0cc5a|c8963a|fff08a|ffd84a
Le Vaisseau échoué|The Crashed Ship|rocket|pipes|ember|8a8490|4a4450|ff6a3a|c8c8d4
Le Casino des étoiles|The Star Casino|arcade|chess|sprinkle|7a2a4a|4a1a34|ffd84a|c83a5a
Le Labyrinthe de néon|The Neon Maze|neon|neon|data|241c38|181028|ff3ad0|ff3ad0
La Rampe vers Mars|The Road to Mars|dish|rocket|ember|a8788a|5c3448|ff6a3a|e8c8c0`;

const MARS = `
Le Sable rouge|The Red Sand|spire|spire|sand|b8532f|7c3826|ff7a3a|8a3e28
Le Camp des robots|The Robot Camp|gears|dish|dust|a85a3e|6a3a2e|4ae0ff|c8b8a8
La Serre martienne|The Martian Greenhouse|dome|fruit|fly|8a7a4a|5a5236|9aff5a|5ab84a
Les Cristaux de feu|The Fire Crystals|crystal|crystal|ember|7a3428|4e2019|ff4a2a|ff6a3a
Les Ruines martiennes|The Martian Ruins|ruin|totem|sand|c0704a|80442e|ffd06a|d89a78
La Calotte glaciaire|The Polar Ice|ice|ice|snow|e0c8c4|a87e80|7ae8ff|c8e8f4
La Tempête de sable|The Sandstorm|bare|bones|sand|c88848|8a5428|ffe08a|6a4030
La Mine de fer|The Iron Mine|drill|barrels|dust|84483a|502a24|ffa04a|a86a50
Les Lacs salés|The Salt Lakes|crystal|ice|bubble|e8d0c0|a87864|ff9ad0|fff0e8
Le Palais rouge|The Red Palace|knight|candle|petal|a03028|641a1c|ffcf4a|d84a3a`;

const SATURN = `
Les Nuages d'or|The Golden Clouds|cloud|flower|petal|e8c07a|a8824a|fff0b0|fff0c8
La Pluie de diamants|The Diamond Rain|crystal|ice|rain|4a5a8a|2e3866|9af0ff|d8f4ff
Le Marché des extraterrestres|The Alien Market|lantern|barrels|fly|6a5a8c|44365f|3affd8|ff9ad0
L'Hexagone géant|The Giant Hexagon|hive|gears|dust|c89a4a|8a6230|ffe07a|e0a83a
La Tempête violette|The Purple Storm|pillar|neon|rain|4a3a7a|2c2150|c77dff|6a4ab0
Le Jardin en apesanteur|The Floating Garden|mushroom|jungle|petal|4a8a7c|2e5a56|ffb0e8|ff8ad0
L'Observatoire|The Observatory|dish|books|data|3a4a72|232e4c|ffd86a|c8d4ea
La Glace des anneaux|The Ice of the Rings|ice|crystal|snow|d8e4f4|8a9cc4|ffb8f0|f0f8ff
La Disco des soucoupes|The Saucer Disco|speaker|neon|sprinkle|2c2448|1a1430|ff3ad0|4a3a7a
Le Trône des anneaux|The Throne of the Rings|knight|candle|ember|a8803a|5a3d7a|3affd8|ffd86a`;

const SUN = `
La Plaine de lumière|The Plain of Light|pillar|flower|petal|ffc83a|e8981a|fff8d0|fff0a0
La Forêt de flammes|The Forest of Flames|spire|candle|ember|c8501a|8a2c10|ffd23f|ff8a1a
Les Taches solaires|The Sunspots|dome|pipes|dust|7a3410|5a2008|ffb02a|c8641a
L'Oasis de l'été|The Summer Oasis|palm|fruit|petal|f0d080|d8a040|4ad8a0|7ac84a
La Forge du Soleil|The Sun's Forge|drill|gears|ember|8a4a2a|6a2c18|ff9a1a|ffc83a
Le Temple des rayons|The Temple of Rays|totem|lantern|fly|e8b850|b87828|ff5a2a|ffe9a0
La Ruche de lumière|The Hive of Light|hive|crystal|fly|e0a020|a86a10|fff4c0|ffd23f
La Pluie d'étoiles|The Star Rain|crystal|neon|rain|5a2a4a|3e1a38|ffe45a|ffb8e0
L'Aurore|The Aurora|ice|cloud|sprinkle|f0b8a0|c87a8a|fff0b0|ffd8e0
La Couronne du Soleil|The Sun's Crown|chess|candle|sprinkle|d89a2a|9a3a1a|fff4d0|ffe07a`;

const METEOR = `
La Plaine de cendres|The Ash Plain|spire|bones|dust|3f3a46|2a2630|ff6a1a|5c5764
Les Fissures de lave|The Lava Cracks|pillar|crystal|ember|2e282e|1e1a20|ff4a10|6a3a30
Le Cimetière des comètes|The Comet Graveyard|ice|ruin|snow|4a5060|2a2e3a|8ad8ff|c8e0f0
La Carrière de fer cosmique|The Cosmic Iron Quarry|drill|barrels|dust|5a4a40|3a2c28|ffb02a|8a7a70
La Forge noire|The Black Forge|gears|pipes|ember|332c34|221c24|ff8a1a|7a7480
La Forêt calcinée|The Burnt Forest|bare|mushroom|ember|3a2e2e|241c1e|ff7a2a|2a2228
La Vallée des dinosaures|The Valley of the Dinosaurs|bones|jungle|fly|5a5a3a|3e3a2a|ffd84a|e8dcc0
L'Averse de feu|The Shower of Fire|crystal|rocket|rain|2c2434|1c1626|ff5a3a|ff9a3a
Le Lac de magma|The Magma Lake|totem|candle|sprinkle|5a2418|2c1412|ffc83a|3f3a46
Le Cœur de la météorite|The Heart of the Meteorite|knight|lantern|ember|2a2228|18141c|ff4a10|4a4552`;

const parse = (rows: string): Theme[] => rows.trim().split("\n").map((row) => {
  const [fr, en, stands, edges, air, ...colors] = row.split("|"), [floor, wall, accent, tint] = colors.map((c) => parseInt(c, 16));
  return { name: { fr, en }, stands: stands as Prop, edges: edges as Prop, air: air as Air, floor, wall, accent, tint };
});

export const THEMES: Record<Planet, Theme[]> = { earth: parse(EARTH), moon: parse(MOON), mars: parse(MARS), saturn: parse(SATURN), sun: parse(SUN), meteor: parse(METEOR) };
