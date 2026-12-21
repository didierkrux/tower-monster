// French and English. Catalog entries carry both texts inline ({ fr, en }); everything else is here.

export type Lang = "fr" | "en";
export interface Text {
  fr: string;
  en: string;
}

const KEY = "tower-monster-lang";
let lang: Lang = detect();
const listeners: (() => void)[] = [];

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "fr" || saved === "en") return saved;
  } catch {
    /* no storage */
  }
  return navigator.language?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

export function getLang(): Lang {
  return lang;
}

export function setLang(l: Lang): void {
  if (l === lang) return;
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* no storage */
  }
  document.documentElement.lang = l;
  for (const f of listeners) f();
}

export function onLangChange(f: () => void): void {
  listeners.push(f);
}

/** Pick the current language from a { fr, en } pair. */
export function tr(text: Text): string {
  return text[lang];
}

const STRINGS = {
  "title.tagline": { fr: "Tombe du ciel, entre dans la Tour, bats les monstres.", en: "Fall from the sky, enter the Tower, beat the monsters." },
  "title.loading": { fr: "Chargement…", en: "Loading…" },
  "title.play": { fr: "Jouer", en: "Play" },
  "title.continue": { fr: "Continuer", en: "Continue" },
  "title.new": { fr: "Nouvelle partie", en: "New game" },
  "title.credits": {
    fr: "Personnages : Meebits (Larva Labs) · Animations : Bailey, MeebCo · Kit : meebits-kit",
    en: "Characters: Meebits (Larva Labs) · Animations: Bailey, MeebCo · Kit: meebits-kit",
  },
  help: {
    fr: "<b>ZQSD</b> bouger · <b>Maj</b> marcher · <b>Espace</b> sauter · <b>C</b> s'accroupir<br /><b>J</b> / clic gauche : attaque · <b>K</b> / <b>F</b> / clic droit : sort · <b>1-5</b> choisir le sort<br /><b>R</b> / <b>T</b> potions · <b>E</b> interagir · <b>V</b> changer de vue · <b>souris</b> tourner · <b>molette</b> / <b>+ −</b> zoom",
    en: "<b>WASD</b> move · <b>Shift</b> walk · <b>Space</b> jump · <b>C</b> crouch<br /><b>J</b> / left click: attack · <b>K</b> / <b>F</b> / right click: spell · <b>1-5</b> choose spell<br /><b>R</b> / <b>T</b> potions · <b>E</b> interact · <b>V</b> change view · <b>mouse</b> turn · <b>wheel</b> / <b>+ −</b> zoom",
  },
  close: { fr: "Fermer (Échap)", en: "Close (Esc)" },
  "key.space": { fr: "Espace", en: "Space" },
  "slot.health": { fr: "Vie", en: "Health" },
  "slot.mana": { fr: "Mana", en: "Mana" },

  "loading.meebit": { fr: "Ton Meebit arrive…", en: "Your Meebit is on its way…" },
  "loading.skin": { fr: "Le Meebit #{n} arrive…", en: "Meebit #{n} is on its way…" },
  "landed.title": { fr: "Bienvenue au village !", en: "Welcome to the village!" },
  "landed.sub": { fr: "Entre dans la Tour pour combattre les monstres.", en: "Enter the Tower to fight the monsters." },

  "village.name": { fr: "Le village", en: "The village" },
  "village.goal": { fr: "Entre dans la Tour, ou dépense tes pièces dans les boutiques.", en: "Enter the Tower, or spend your coins in the shops." },
  "lobby.name": { fr: "La Tour · Accueil", en: "The Tower · Reception" },
  "lobby.goal": { fr: "Prochain : {floor}", en: "Next: {floor}" },
  "floor.title": { fr: "Monde {w} · Niveau {l}", en: "World {w} · Level {l}" },
  "floor.left": { fr: "Monstres restants : {n}", en: "Monsters left: {n}" },
  "floor.done": { fr: "Étage terminé ! Prends le portail au centre.", en: "Floor cleared! Take the portal in the middle." },

  "prompt.tower": { fr: "Entrer dans la Tour", en: "Enter the Tower" },
  "prompt.armory": { fr: "Entrer dans l'armurerie", en: "Enter the armory" },
  "prompt.magic": { fr: "Entrer dans la maison des sorts", en: "Enter the House of Spells" },
  "prompt.heal": { fr: "Entrer dans la maison des soins", en: "Enter the Healing House" },
  "prompt.skins": { fr: "Entrer dans la boutique de skins", en: "Enter the skin shop" },
  "prompt.talk": { fr: "Parler à l'accueil", en: "Talk to reception" },
  "prompt.leaveLobby": { fr: "Sortir au village", en: "Go out to the village" },
  "prompt.leaveFloor": { fr: "Retour au village", en: "Back to the village" },
  "prompt.hall": { fr: "Portail vers l'accueil", en: "Portal to reception" },
  "prompt.keeper": { fr: "Parler au vendeur (tout voir)", en: "Talk to the shopkeeper (see everything)" },
  "prompt.leaveShop": { fr: "Sortir", en: "Go out" },
  "shop.inside": { fr: "Approche-toi d'un objet pour l'acheter, ou parle au vendeur.", en: "Walk up to an item to buy it, or talk to the shopkeeper." },
  "shop.cannot": { fr: "Pas possible", en: "Can't do that" },
  "prompt.climb": { fr: "Monter au niveau {l} ({world})", en: "Go up to level {l} ({world})" },
  "prompt.newWorld": { fr: "Nouveau monde : {world}", en: "New world: {world}" },

  "toast.world": { fr: "Monde {w} : {world}", en: "World {w}: {world}" },
  "toast.world.sub": { fr: "Niveau 1 · Bats tous les monstres !", en: "Level 1 · Beat all the monsters!" },
  "toast.boss": { fr: "Niveau {l} : le Gardien !", en: "Level {l}: the Guardian!" },
  "toast.boss.sub": { fr: "Bats le Gardien pour finir ce monde.", en: "Beat the Guardian to finish this world." },
  "toast.level": { fr: "Niveau {l}", en: "Level {l}" },
  "toast.cleared": { fr: "Niveau {l} terminé !", en: "Level {l} cleared!" },
  "toast.cleared.sub": { fr: "+{n} pièces · Prends le portail pour monter.", en: "+{n} coins · Take the portal to go up." },
  "toast.worldDone": { fr: "Monde terminé !", en: "World complete!" },
  "toast.worldDone.sub": {
    fr: "+{n} pièces · Prochain monde : {world}. Les monstres y sont plus forts !",
    en: "+{n} coins · Next world: {world}. The monsters there are stronger!",
  },

  "reception.speaker": { fr: "L'accueil", en: "Reception" },
  "reception.title": { fr: "Bienvenue dans la Tour !", en: "Welcome to the Tower!" },
  "reception.p1": {
    fr: "Chaque étage de la Tour est rempli de monstres. Bats-les tous et un portail s'ouvre vers le niveau suivant.",
    en: "Every floor of the Tower is full of monsters. Beat them all and a portal opens to the next level.",
  },
  "reception.p2": {
    fr: "Tous les {n} niveaux, un Gardien t'attend. Bats-le et tu passes dans un nouveau monde, où les monstres sont de plus en plus forts.",
    en: "Every {n} levels, a Guardian is waiting. Beat it and you move on to a new world, where the monsters get stronger and stronger.",
  },
  "reception.p3": {
    fr: "Chaque monstre vaincu te donne des pièces. Retourne au village pour les dépenser : améliorer tes armes, en acheter de nouvelles, apprendre des sorts, te soigner ou changer de skin.",
    en: "Every monster you beat gives you coins. Go back to the village to spend them: upgrade your weapons, buy new ones, learn spells, heal up or change your skin.",
  },
  "reception.p4": {
    fr: "Tu commences avec une épée et un sort. J pour frapper, K pour lancer ton sort, Espace pour sauter par-dessus les coups, C pour te baisser sous les sorts. Bonne chance !",
    en: "You start with a sword and a spell. J to strike, K to cast your spell, Space to jump over blows, C to duck under spells. Good luck!",
  },
  "reception.ok": { fr: "C'est parti !", en: "Let's go!" },

  "dead.title": { fr: "Oh non, tu es tombé !", en: "Oh no, you fell!" },
  "dead.p1": { fr: "Les monstres ont été plus forts cette fois.", en: "The monsters were stronger this time." },
  "dead.p2": {
    fr: "Tu retournes au village et tu recommences au début de {world}. Tu gardes toutes tes pièces : profites-en pour t'améliorer !",
    en: "You go back to the village and start again at the beginning of {world}. You keep all your coins: use them to get stronger!",
  },
  "dead.ok": { fr: "Retour au village", en: "Back to the village" },

  "fx.noMana": { fr: "Pas assez de mana", en: "Not enough mana" },
  "fx.coins": { fr: "+{n} pièces", en: "+{n} coins" },

  "shop.buy": { fr: "Acheter", en: "Buy" },
  "shop.learn": { fr: "Apprendre", en: "Learn" },
  "shop.equip": { fr: "Équiper", en: "Equip" },
  "shop.choose": { fr: "Choisir", en: "Choose" },
  "shop.upgrade": { fr: "Améliorer (niv. {l})", en: "Upgrade (lv. {l})" },
  "shop.max": { fr: "Niveau max", en: "Max level" },
  "shop.price": { fr: "{verb} · {n} pièces", en: "{verb} · {n} coins" },
  "shop.equipped": { fr: "Équipée", en: "Equipped" },
  "shop.level": { fr: "Niv. {l}", en: "Lv. {l}" },
  "shop.key": { fr: "Touche {k}", en: "Key {k}" },
  "shop.selected": { fr: " · choisi", en: " · selected" },
  "shop.have": { fr: "Tu en as {n}", en: "You have {n}" },
  "shop.maxHp": { fr: "Vie max {n}", en: "Max health {n}" },
  "shop.worn": { fr: "Porté", en: "Worn" },
  "shop.wear": { fr: "Porter", en: "Wear" },
  "shop.yours": { fr: "À toi", en: "Yours" },
  "shop.any": { fr: "N'importe quel Meebit", en: "Any Meebit" },
  "shop.any.desc": { fr: "Choisis un numéro de 1 à 20000.", en: "Pick a number from 1 to 20000." },
  "shop.number": { fr: "Numéro", en: "Number" },
  "shop.badNumber": { fr: "Numéro invalide", en: "Invalid number" },
  "shop.badNumber.sub": { fr: "Les Meebits vont de 1 à 20000.", en: "Meebits go from 1 to 20000." },
  "stat.damage": { fr: "Dégâts {n}", en: "Damage {n}" },
  "stat.range": { fr: "Portée {n} m", en: "Reach {n} m" },
  "stat.rate": { fr: "{n} coups/s", en: "{n} hits/s" },
  "stat.heals": { fr: "Soigne {n}", en: "Heals {n}" },
  "stat.mana": { fr: "Mana {n}", en: "Mana {n}" },
  "stat.cooldown": { fr: "Recharge {n} s", en: "Cooldown {n} s" },

  "armory.title": { fr: "Armurerie", en: "Armory" },
  "armory.sub": { fr: "Achète de nouvelles armes et améliore-les.", en: "Buy new weapons and upgrade them." },
  "magic.title": { fr: "Maison des sorts", en: "House of Spells" },
  "magic.sub": { fr: "Apprends des sorts et rends-les plus puissants. Touches 1 à 5 pour choisir.", en: "Learn spells and make them stronger. Keys 1 to 5 to choose." },
  "heal.title": { fr: "Maison des soins", en: "Healing House" },
  "heal.sub": { fr: "Des potions et des cœurs pour tenir plus longtemps dans la Tour.", en: "Potions and hearts to last longer in the Tower." },
  "skins.title": { fr: "Skins", en: "Skins" },
  "skins.sub": { fr: "Change de Meebit ! Chaque skin est un vrai Meebit.", en: "Change your Meebit! Every skin is a real Meebit." },

  "sign.armory": { fr: "ARMURERIE", en: "ARMORY" },
  "sign.magic": { fr: "SORTS", en: "SPELLS" },
  "sign.heal": { fr: "SOINS", en: "HEALING" },
  "sign.skins": { fr: "SKINS", en: "SKINS" },
  "sign.tower": { fr: "LA TOUR", en: "THE TOWER" },
  "sign.reception": { fr: "ACCUEIL", en: "RECEPTION" },
  "sign.floors": { fr: "ÉTAGES", en: "FLOORS" },

  "mouse.hint": { fr: "🖱 Clique dans le jeu pour tourner la caméra avec la souris (Échap pour la libérer)", en: "🖱 Click in the game to turn the camera with the mouse (Esc to free it)" },
  rotate: { fr: "📱↻ Tourne ton téléphone pour jouer en paysage", en: "📱↻ Turn your phone sideways to play" },
  "view.label": { fr: "Vue : {v}", en: "View: {v}" },
  "view.classic": { fr: "Classique", en: "Classic" },
  "view.behind": { fr: "Derrière", en: "Behind" },
  "view.first": { fr: "Première personne", en: "First person" },
  "view.top": { fr: "Dessus", en: "Top" },
  "view.far": { fr: "Loin", en: "Far" },
  "view.button": { fr: "Vue (V)", en: "View (V)" },
  "fx.dodge": { fr: "Esquivé !", en: "Dodged!" },
  "monster.guardian": { fr: "{name} Gardien", en: "{name} Guardian" },
} satisfies Record<string, Text>;

export type Key = keyof typeof STRINGS;

/** A translated string, with {placeholders} filled in. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  return STRINGS[key][lang].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
