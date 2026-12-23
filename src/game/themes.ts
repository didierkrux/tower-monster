// The look of every level. Earth and the Moon have ten levels each, and each level has its own theme: a name, colours, what
// stands in the room, what lies along the walls and what floats in the air. (Mars uses its first ten for now: it has 50
// themes, which then come round again.)
import type { Text } from "./i18n";
import type { Air, Prop } from "./scenery";

export type Planet = "earth" | "moon" | "mars";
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
Le Palais rouge|The Red Palace|knight|candle|petal|a03028|641a1c|ffcf4a|d84a3a
Le Canyon|The Canyon|pillar|cactus|sand|c86a3a|984824|ffe04a|b85a30
Les Martiens verts|The Green Martians|totem|mushroom|fly|6a7a3e|46502c|8aff3a|5aa83a
La Station de forage|The Drill Station|pipes|drill|ember|7a5a50|483632|ffb03a|b88a5a
Les Fossiles|The Fossils|bones|spire|dust|b87a58|74462f|fff0c0|f0dcc0
Le Volcan Olympe|Mount Olympus|spire|candle|ember|50281f|301512|ff3a1a|3e2018
La Cité martienne|Mars City|neon|lantern|data|4a2430|2e1620|ff8a3a|ff8a3a
Les Dunes noires|The Black Dunes|desert|spire|sand|54403c|342624|ffb86a|6a504a
Le Jardin de roses|The Rose Garden|flower|flower|petal|a85a5a|6e3640|ffb0d0|ff3a5a
Les Tubes de culture|The Growing Tubes|tank|flower|bubble|6e6a5a|44443a|5affb0|3ad88a
Le Marché rouge|The Red Market|lantern|barrels|petal|b05038|742a2a|ffd84a|ff5a3a
Le Lac souterrain|The Underground Lake|deep|crystal|bubble|3a5a78|4a2c3a|4affea|ff8a5a
Les Champignons rouges|The Red Mushrooms|mushroom|mushroom|fly|7e4a44|4c2a2c|ffe07a|ff3a3a
L'Usine de robots|The Robot Factory|gears|gears|data|66585a|403438|4affff|b0a0a0
La Bibliothèque martienne|The Martian Library|books|lantern|dust|7a4a34|4a2a22|ffc86a|8a3a28
Le Cratère du météore|The Meteor Crater|crystal|spire|ember|683a34|3a201e|b46aff|8a4aff
La Forêt pétrifiée|The Petrified Forest|tree|bones|dust|a87050|6c4232|ffd8a0|b8846a
Les Vents violets|The Purple Winds|bare|crystal|petal|8a5070|543048|f08aff|40263a
Le Grand Barrage|The Great Dam|pipes|tank|rain|80706c|50403e|5ac8ff|7a8a9a
Le Parc des fusées|The Rocket Park|rocket|lantern|ember|a8685a|64403a|ffe04a|ff5a3a
Le Totem géant|The Giant Totem|totem|candle|ember|94482e|5c281c|5affd0|c8602e
La Pluie rouge|The Red Rain|mushroom|flower|rain|7a4038|4c2424|ff9a8a|c86a7a
La Ville sous dôme|The Domed Town|house|dome|fly|b88a6a|745040|aaff8a|e0b890
Les Geysers rouges|The Red Geysers|pipes|crystal|bubble|a45a44|683428|ffe8c0|a86a5a
Le Musée de la Terre|The Museum of Earth|chess|tree|dust|b8a898|74605a|5ad87a|e8dcc8
Le Trou noir|The Black Hole|pillar|neon|data|28161c|160a10|ff5a2a|2e1a22
La Fête martienne|The Martian Party|speaker|gift|sprinkle|a03a5a|64223e|7affff|50303c
Le Champ de cactus|The Cactus Field|cactus|cactus|sand|d0804a|94522e|ff6ad0|6a9a3a
Les Antennes perdues|The Lost Antennas|dish|bones|rain|946050|5a3a34|ff4a4a|c8a898
La Glace noire|The Black Ice|ice|spire|snow|50505e|32303c|ff8a5a|7a8aa8
Le Château de sable|The Sandcastle|chess|barrels|sand|e0a868|b07a44|ff7a5a|f0c888
Le Verger rouge|The Red Orchard|fruit|barrels|petal|9a6a3e|62422a|ffd05a|ff5a2a
Le Palais des miroirs|The Mirror Palace|ice|crystal|data|c89890|84585c|ffffff|f0c8c8
Les Jouets martiens|The Martian Toys|blocks|gift|sprinkle|d87a5a|944436|7ae0ff|ffb83a
L'Arcade rouge|The Red Arcade|arcade|speaker|data|5a1a2a|38101c|ffe03a|e83a3a
La Ruche rouge|The Red Hive|hive|hive|fly|c06a2a|803c1a|ffe88a|e8782a
Les Nuages de poussière|The Dust Clouds|cloud|spire|sand|d09a78|986048|fff0b0|f0c8a8
La Bambouseraie rouge|The Red Bamboo|bamboo|lantern|petal|8a4a3c|582c28|ffd08a|c84a3a
La Salle du trésor|The Treasure Room|gift|chess|dust|a8762e|6c3a22|ffe05a|ffb02a
La Forge des dieux|The Forge of the Gods|gears|crystal|ember|4e2c26|2e1816|ffd03a|d8883a
Le Cœur de Mars|The Heart of Mars|crystal|candle|ember|6a1a1a|3c0c10|ff2a2a|ff2a3a`;

const parse = (rows: string): Theme[] => rows.trim().split("\n").map((row) => {
  const [fr, en, stands, edges, air, ...colors] = row.split("|"), [floor, wall, accent, tint] = colors.map((c) => parseInt(c, 16));
  return { name: { fr, en }, stands: stands as Prop, edges: edges as Prop, air: air as Air, floor, wall, accent, tint };
});

export const THEMES: Record<Planet, Theme[]> = { earth: parse(EARTH), moon: parse(MOON), mars: parse(MARS) };
