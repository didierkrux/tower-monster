// The look of every level. Each planet has 50 levels and each level has its own theme: a name, colours, what
// stands in the room, what lies along the walls and what floats in the air. (Mars never ends: past its 50th
// level the themes come round again.)
import type { Text } from "./i18n";
import type { Air, Prop } from "./scenery";

export type Planet = "earth" | "moon" | "mars";
export interface Theme { name: Text; stands: Prop; edges: Prop; air: Air; floor: number; wall: number; accent: number; tint: number }

// French | English | standing | along the walls | in the air | floor | wall | glow | main colour of what stands there
const EARTH = `
La Prairie fleurie|Flower Meadow|tree|flower|petal|7fae5a|8a8f7a|ffe066|5fae4a
Le Verger|The Orchard|fruit|barrels|fly|8fb45a|9a7a52|ff7a4a|e8434a
Le Village abandonné|The Lost Village|house|barrels|dust|9a8f6a|7a6a55|ffb04a|c8a878
La Forêt de pins|Pine Forest|pine|mushroom|fly|4f7a45|4a5a3e|c8ff6a|2f6a3a
Les Ruines du roi|The King's Ruins|ruin|knight|petal|a8b08a|8f927f|ffd84a|d8d4c4
La Grotte aux cristaux|Crystal Cave|crystal|spire|dust|5d4f73|3e3550|b48cff|9a6aff
Les Champignons géants|Giant Mushrooms|mushroom|mushroom|fly|4a5a5e|39424e|6affd0|d8434a
La Mine d'or|The Gold Mine|drill|barrels|dust|6a5540|4a3a2c|ffc83a|c8963a
L'Antre des os|The Bone Den|bones|candle|ember|6a5a5a|40353a|ff9a5a|e8dcc4
Le Trésor du dragon|The Dragon's Hoard|gift|barrels|dust|8a6a3a|55302a|ffd23a|c83a3a
La Coulée de lave|Lava Flow|spire|spire|ember|5a3a32|3a2420|ff6a2a|3a2a2a
La Forge|The Forge|gears|barrels|ember|54463f|3c3230|ff8a3a|8a6a4a
La Forêt brûlée|The Burnt Forest|bare|candle|ember|4e4440|352c2a|ff5a2a|2e2624
Le Temple du feu|Temple of Fire|totem|candle|ember|7a4030|58261c|ffb03a|b8482e
Le Cœur du volcan|Heart of the Volcano|crystal|spire|ember|4a2420|2c1412|ff3a1a|ff5a2a
Le Lac gelé|The Frozen Lake|ice|crystal|snow|cfe6f2|9fc0d4|5ad1ff|a8e0ff
Les Sapins enneigés|Snowy Firs|pine|gift|snow|e4eef4|a8b8c4|ff6a6a|dcecf0
Le Village de glace|Ice Village|house|ice|snow|d4e4f0|8fa8c4|ffc86a|b8d8f0
Le Cimetière de mammouths|Mammoth Graveyard|bones|ice|snow|c4d4de|8a9cae|7ae0ff|f0ead8
Le Palais de cristal|The Ice Palace|chess|crystal|snow|dceaff|a4b8e8|7a9aff|f0f6ff
La Bibliothèque hantée|The Haunted Library|books|candle|dust|4e3a30|3a2a30|ffa84a|6a4028
Le Manoir|The Old Manor|candle|knight|dust|5a3040|3a2030|ffcf7a|e8e0cc
Le Cimetière|The Graveyard|bare|ruin|fly|4a5248|363c42|8affb0|4a4038
Le Laboratoire|The Laboratory|tank|pipes|bubble|52605e|3a4648|7aff5a|4ae07a
Le Néant|The Void|pillar|crystal|data|22202e|14121c|ff4fd8|2a2438
La Jungle géante|The Giant Jungle|jungle|jungle|fly|4a7a3a|4e6238|b8ff5a|2f8a3a
La Bambouseraie|Bamboo Grove|bamboo|lantern|petal|8aa860|6a7a4a|ff8a5a|7ab84a
Le Temple perdu|The Lost Temple|totem|jungle|fly|7a7a50|5a5e40|3affc0|8a8a68
La Ruche géante|The Giant Hive|hive|flower|fly|d8a03a|a86a1e|ffe05a|f0b030
Les Fleurs géantes|Giant Flowers|flower|mushroom|petal|6aa850|5a8a5a|ff7ac8|ff5fa8
Le Désert doré|The Golden Desert|desert|desert|sand|d9b36a|b98a4e|ffc83a|d8a860
L'Oasis|The Oasis|palm|flower|fly|d8c07a|8aa87a|3ae0d0|4aa84a
La Vallée des cactus|Cactus Valley|cactus|bones|sand|d89a5a|b0683a|ff6aa8|4a9a4a
Le Tombeau du pharaon|The Pharaoh's Tomb|pillar|desert|dust|b8924e|8a6432|4ae0e8|d0a050
Le Bazar|The Bazaar|lantern|barrels|petal|b8604a|8a3a5a|ffd84a|d83a5a
La Plage|The Beach|palm|fruit|bubble|f0d8a0|6ac0d8|ff8a5a|5ab84a
Le Récif de corail|The Coral Reef|deep|deep|bubble|2c6a86|1d4a6c|3affd8|ff7a6a
Le Navire pirate|The Pirate Ship|barrels|gift|rain|7a5432|54381f|ffb84a|8a5a30
La Cité engloutie|The Sunken City|ruin|deep|bubble|3a7a84|26566a|6affea|9ac8c0
Le Sous-marin|The Submarine|pipes|tank|bubble|4a5a68|34424e|ffe04a|c8a03a
Le Pays des bonbons|Candy Land|candy|candy|sprinkle|ffc2de|e88abc|fff0a0|ff5f9e
La Salle de jeux|The Playroom|blocks|gift|sprinkle|ffe0a0|7ab8e8|ff5a5a|3a8aff
Le Royaume des nuages|Cloud Kingdom|cloud|flower|petal|d8ecff|a8c8f4|fff08a|ffffff
L'Échiquier géant|The Giant Chessboard|chess|knight|dust|c8c0b0|5a5058|ffc84a|f4f0e4
La Fête foraine|The Funfair|gift|lantern|sprinkle|f0c070|c84a6a|5affea|ff4a7a
La Cité des robots|Robot City|neon|neon|data|2a3146|262d42|2af0ff|2af0ff
La Salle d'arcade|The Arcade|arcade|blocks|data|3a2456|2a1a44|ff3ad0|5a3aff
L'Usine|The Factory|gears|pipes|dust|6a6e74|4a4e56|ffa03a|9aa4ae
Le Concert|The Concert|speaker|lantern|sprinkle|2e2440|221a34|ffe03a|3a3a4a
La Base de lancement|The Launch Base|rocket|dish|dust|8a929e|5a6474|ff6a3a|f0f0f4`;

const MOON = `
La Mer de la Tranquillité|Sea of Tranquility|spire|spire|dust|a9a7b8|4a4470|ff5fb0|8a88a0
Les Cristaux roses|Pink Crystals|crystal|crystal|dust|9a90b0|54406e|ff7ad0|ff6ac0
La Serre lunaire|The Lunar Greenhouse|dome|flower|fly|8aa890|4a6458|8aff9a|4ac86a
Le Garage à rovers|The Rover Garage|gears|barrels|dust|8a8c98|50545e|ffb03a|b0b4c0
Le Centre de contrôle|Mission Control|arcade|dish|data|5a6480|343c58|4ae0ff|3a5a8a
Le Champ d'antennes|The Antenna Field|dish|lantern|data|b0b0be|5a5870|ff4a5a|e8e8f0
La Forêt argentée|The Silver Forest|tree|crystal|dust|a0a8b4|566070|c8f0ff|c0ccd8
Les Os de l'espace|Space Bones|bones|spire|dust|9a94a0|48424e|a0ff7a|e8e4f0
Les Champignons lumineux|Glowing Mushrooms|mushroom|mushroom|fly|5a5480|38305a|5affd8|6a5aff
Le Vaisseau échoué|The Crashed Ship|rocket|pipes|ember|8a8490|4a4450|ff6a3a|c8c8d4
Le Glacier lunaire|The Moon Glacier|ice|ice|snow|d0d8ec|7a88b0|7ad8ff|b8d8ff
Le Laboratoire des slimes|The Slime Lab|tank|tank|bubble|6a7488|3e4860|8aff4a|6aff6a
Le Fromage géant|The Giant Cheese|hive|barrels|sprinkle|f0cc5a|c8963a|fff08a|ffd84a
La Bibliothèque des étoiles|Library of Stars|books|lantern|data|4a4270|302a54|ffe07a|5a4a8a
Le Trône lunaire|The Moon Throne|knight|candle|dust|8078a0|443c68|ffd04a|c0b8e0
La Face cachée|The Dark Side|pillar|crystal|dust|34303e|1c1826|b46aff|2e2a3a
Les Geysers|The Geysers|pipes|ice|snow|8a9aa8|4a5a6a|5affff|7a8a9a
Le Jardin zen|The Zen Garden|bamboo|spire|petal|c8c4d0|6a607a|ff9ac8|a8d8b0
Les Nuages roses|The Pink Clouds|cloud|candy|sprinkle|f0c0e0|a878b8|fff0ff|ffc8ec
La Tour de l'horloge|The Clock Tower|gears|candle|data|746a7e|463e54|ffc85a|c8a05a
Le Cratère de lave|The Lava Crater|spire|crystal|ember|5a4650|34242e|ff4a4a|3e3038
Les Totems aliens|The Alien Totems|totem|mushroom|fly|6a8078|3a4e4c|5aff8a|5a9a7a
Le Marché des aliens|The Alien Market|lantern|fruit|sprinkle|8a608a|4e3458|7affea|e05ac8
Le Village des astronautes|Astronaut Village|house|dish|dust|b4b4c0|62627a|ffa04a|e8e8f0
L'Œil de la Lune|The Eye of the Moon|chess|crystal|data|a09ac0|3a3460|ffea5a|e0dcff
Les Mines de quartz|The Quartz Mines|drill|crystal|dust|a098a8|544c5c|ffd0f0|d0c8dc
La Pluie d'étoiles|The Starfall|crystal|lantern|ember|4a4a78|2a2a50|ffe88a|ffd86a
Le Désert gris|The Grey Desert|desert|bones|sand|b0aca4|6e6a64|ffcf8a|a8a49c
Le Corail spatial|Space Coral|deep|crystal|bubble|5a6a9a|34406c|ff8ad0|b47aff
La Salle des machines|The Engine Room|pipes|gears|ember|5e6470|3a3e4a|ff9a3a|8a92a0
La Fête lunaire|The Moon Party|speaker|gift|sprinkle|5a3a7a|382252|5affff|4a3a6a
Le Cimetière de satellites|Satellite Graveyard|dish|pipes|dust|78788a|3e3e50|ff5a5a|9a9aac
Les Fleurs de lune|Moonflowers|flower|flower|petal|7a84a8|464e74|d8e8ff|c8d8ff
Le Palais de verre|The Glass Palace|ice|knight|dust|c0d4e8|6a7aa0|ffb8f0|d8f0ff
La Prison spatiale|The Space Jail|pillar|barrels|rain|5a5c68|32343e|ff3a3a|6a6c7a
Les Toiles géantes|The Giant Webs|bare|bones|dust|686070|38323e|e0ffe0|d8d4e0
La Base secrète|The Secret Base|neon|tank|data|2e3448|1e2234|7aff4a|7aff4a
La Forêt de glace|The Ice Forest|pine|ice|snow|c8d4e4|7888a8|8affea|a8c8e8
Le Casino des étoiles|The Star Casino|arcade|chess|sprinkle|7a2a4a|4a1a34|ffd84a|c83a5a
Le Portail cassé|The Broken Portal|ruin|crystal|data|6a6090|3a3260|ff5aff|a89ad0
Les Bulles de verre|Glass Bubbles|dome|deep|bubble|6a98a8|3a5a70|b8ffff|5ab8c8
Le Champ de cactus blancs|White Cactus Field|cactus|flower|sand|bab4c4|6a6078|ff9a6a|e0e4e8
Les Jouets perdus|The Lost Toys|blocks|gears|dust|b8a8c8|6a5480|ffe04a|ff6a9a
Le Ballet des fusées|The Rocket Yard|rocket|barrels|ember|9a9ca8|545866|4ab8ff|4a8aff
Le Temple de la Terre|The Temple of Earth|totem|tree|petal|6a8aa8|3a5478|6affa0|4a8ac8
La Cuisine spatiale|The Space Kitchen|fruit|tank|bubble|d8d0c8|8a7a8a|ff6a4a|7ad84a
Les Bougies éternelles|The Eternal Candles|candle|candle|ember|4e4460|2c2440|ffb85a|d8d0e8
Le Labyrinthe de néon|The Neon Maze|neon|neon|data|241c38|181028|ff3ad0|ff3ad0
Les Palmiers violets|The Purple Palms|palm|mushroom|fly|8a78a8|50406c|ffb0ff|9a5ae0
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
