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
  return "en"; // English unless the player picks French (then it's remembered)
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
  "acc.choose": { fr: "Choisis ton compte", en: "Choose your account" },
  "acc.create": { fr: "Crée ton compte pour jouer", en: "Create your account to play" },
  "acc.placeholder": { fr: "Ton pseudo", en: "Your nickname" },
  "acc.createBtn": { fr: "Créer et jouer", en: "Create and play" },
  "acc.new": { fr: "+ Nouveau compte", en: "+ New account" },
  "acc.errEmpty": { fr: "Écris ton pseudo d'abord.", en: "Type your nickname first." },
  "acc.errTaken": { fr: "Ce pseudo existe déjà sur cet ordinateur.", en: "That nickname is already on this computer." },
  "acc.level": { fr: "Monde {w} · Niveau {l}", en: "World {w} · Level {l}" },
  "acc.deleteBtn": { fr: "Supprimer ce compte", en: "Delete this account" },
  "acc.deleteQ": { fr: "Supprimer le compte {name} ? Sa partie sera perdue.", en: "Delete the account {name}? Its game will be lost." },
  "acc.menuTitle": { fr: "Ton compte : {name}", en: "Your account: {name}" },
  "acc.linkText": {
    fr: "Pour continuer ta partie sur un téléphone, une tablette ou un autre ordinateur, ouvre ce lien là-bas (ou scanne le code avec le téléphone) :",
    en: "To carry on your game on a phone, a tablet or another computer, open this link there (or scan the code with the phone):",
  },
  "acc.linkOffline": {
    fr: "Ta partie n'a pas pu être mise en ligne pour l'instant (pas d'internet ?). Elle reste enregistrée sur cet appareil ; réessaie dans un moment.",
    en: "Your game couldn't be put online right now (no internet?). It stays saved on this device; try again in a moment.",
  },
  "acc.linkSecret": { fr: "Garde ce lien pour toi : il ouvre ton compte.", en: "Keep this link to yourself: it opens your account." },
  "acc.switch": { fr: "Changer de compte", en: "Switch account" },
  "acc.linkBad": { fr: "Lien de compte inconnu", en: "Unknown account link" },
  "acc.linkBad.sub": { fr: "Choisis ou crée ton compte ici.", en: "Pick or create your account here." },
  "acc.switchQ": { fr: "Changer de compte ?", en: "Switch account?" },
  "acc.switchP": { fr: "Ta partie est enregistrée. Tu pourras la reprendre en choisissant ton pseudo.", en: "Your game is saved. Pick your nickname to carry on later." },
  "acc.yes": { fr: "Changer", en: "Switch" },
  "acc.no": { fr: "Rester", en: "Stay" },
  "title.play": { fr: "Jouer", en: "Play" },
  "title.continue": { fr: "Continuer", en: "Continue" },
  "title.new": { fr: "Nouvelle partie", en: "New game" },
  "title.credits": {
    fr: "Personnages : Meebits (Larva Labs) · Animations : Bailey, MeebCo · Kit : meebits-kit",
    en: "Characters: Meebits (Larva Labs) · Animations: Bailey, MeebCo · Kit: meebits-kit",
  },
  help: {
    fr: "<b>ZQSD</b> bouger · <b>Maj</b> marcher · <b>Espace</b> sauter · <b>C</b> s'accroupir<br /><b>J</b> / clic gauche : attaque · <b>K</b> / <b>F</b> / clic droit : sort · <b>1-9</b> choisir le sort<br /><b>R</b> / <b>T</b> potions · <b>B</b> bombe · <b>G</b> / <b>Maj+1-9</b> danser · <b>Entrée</b> chat · <b>I</b> sac · <b>M</b> menu · <b>E</b> interagir · <b>V</b> changer de vue · <b>souris</b> tourner · <b>molette</b> / <b>+ −</b> zoom",
    en: "<b>WASD</b> move · <b>Shift</b> walk · <b>Space</b> jump · <b>C</b> crouch<br /><b>J</b> / left click: attack · <b>K</b> / <b>F</b> / right click: spell · <b>1-9</b> choose spell<br /><b>R</b> / <b>T</b> potions · <b>B</b> bomb · <b>G</b> / <b>Shift+1-9</b> dance · <b>Enter</b> chat · <b>I</b> bag · <b>M</b> menu · <b>E</b> interact · <b>V</b> change view · <b>mouse</b> turn · <b>wheel</b> / <b>+ −</b> zoom",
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
  "prompt.gear": { fr: "Entrer dans l'équipement", en: "Enter the gear shop" },
  "prompt.skins": { fr: "Entrer dans la boutique de skins", en: "Enter the skin shop" },
  "prompt.talk": { fr: "Parler à l'accueil", en: "Talk to reception" },
  "prompt.leaveLobby": { fr: "Sortir au village", en: "Go out to the village" },
  "prompt.leaveFloor": { fr: "Retour au village", en: "Back to the village" },
  "prompt.hall": { fr: "Retourner à l'accueil", en: "Go back to reception" },
  "prompt.keeper": { fr: "Parler au vendeur (tout voir)", en: "Talk to the shopkeeper (see everything)" },
  "prompt.leaveShop": { fr: "Sortir", en: "Go out" },
  "keeper.armory.name": { fr: "L'armurier", en: "The armorer" },
  "keeper.armory.title": { fr: "Bienvenue à l'armurerie !", en: "Welcome to the armory!" },
  "keeper.armory.p1": {
    fr: "Ici, il y a des armes pour combattre les monstres de la Tour. Approche-toi d'une arme et appuie sur E pour l'acheter. Plus elle coûte cher, plus elle fait mal !",
    en: "Here you'll find weapons to fight the monsters in the Tower. Walk up to one and press E to buy it. The more it costs, the harder it hits!",
  },
  "keeper.armory.p2": {
    fr: "Une arme que tu as déjà, je peux l'améliorer jusqu'au niveau 3 : chaque niveau lui ajoute 30 % de dégâts. Tu frappes avec J, le clic gauche ou le bouton ⚔.",
    en: "A weapon you already own, I can upgrade up to level 3: every level adds 30% damage. You strike with J, left click or the ⚔ button.",
  },
  "keeper.magic.name": { fr: "Le mage", en: "The mage" },
  "keeper.magic.title": { fr: "Bienvenue dans la maison des sorts !", en: "Welcome to the House of Spells!" },
  "keeper.magic.p1": {
    fr: "Chaque orbe qui brille est un sort. Approche-toi et appuie sur E pour l'apprendre, puis choisis-le avec les touches 1 à 9 (ou dans ton sac) et lance-le avec K.",
    en: "Every glowing orb is a spell. Walk up and press E to learn it, then pick it with keys 1 to 9 (or in your bag) and cast it with K.",
  },
  "keeper.magic.p2": {
    fr: "Les sorts utilisent du mana, la barre bleue. Il revient tout seul, plus vite au village. Je peux aussi rendre tes sorts plus puissants, jusqu'au niveau 5.",
    en: "Spells use mana, the blue bar. It comes back by itself, faster in the village. I can also make your spells stronger, up to level 5.",
  },
  "keeper.heal.name": { fr: "Le soigneur", en: "The healer" },
  "keeper.heal.title": { fr: "Bienvenue chez le soigneur !", en: "Welcome to the healer!" },
  "keeper.heal.p1": {
    fr: "Les potions rouges rendent de la vie (touche R), les bleues du mana (touche T). Garde-en toujours dans ton sac avant de monter dans la Tour !",
    en: "Red potions give back health (key R), blue ones mana (key T). Always keep some in your bag before going up the Tower!",
  },
  "keeper.heal.p2": {
    fr: "Le cœur de géant augmente ta vie maximum, pour toujours. Il coûte un peu plus cher à chaque fois.",
    en: "The giant's heart raises your maximum health, forever. It costs a bit more each time.",
  },
  "keeper.skins.name": { fr: "Le styliste", en: "The stylist" },
  "keeper.skins.title": { fr: "Bienvenue dans la boutique de skins !", en: "Welcome to the skin shop!" },
  "keeper.skins.p1": {
    fr: "Chaque personnage ici est un vrai Meebit. Approche-toi et appuie sur E pour l'acheter : tu deviens lui ! Un skin que tu as déjà, tu peux le remettre quand tu veux.",
    en: "Every character here is a real Meebit. Walk up and press E to buy one: you become them! A skin you already own, you can put back on any time.",
  },
  "keeper.skins.p2": {
    fr: "Et si tu connais le numéro d'un Meebit (de 1 à 20000), regarde la liste complète : je peux te le trouver.",
    en: "And if you know a Meebit's number (1 to 20000), look at the full list: I can find it for you.",
  },
  "keeper.gear.name": { fr: "La marchande", en: "The trader" },
  "keeper.gear.title": { fr: "Bienvenue à l'équipement !", en: "Welcome to the gear shop!" },
  "keeper.gear.p1": {
    fr: "Ici, il y a des protections : le gilet, le casque et le bouclier. Tu les portes pour de vrai, et chacun fait baisser les dégâts que les monstres te font. Tu peux porter les trois !",
    en: "Here are protections: the vest, the helmet and the shield. You really wear them, and each one cuts the damage monsters do to you. You can wear all three!",
  },
  "keeper.gear.p2": {
    fr: "Et des trucs utiles : des bombes à lancer avec B, des bottes pour courir plus vite, et un trèfle qui te fait gagner plus de pièces. Approche-toi d'un objet et appuie sur E.",
    en: "And useful things: bombs to throw with B, boots to run faster, and a clover that wins you more coins. Walk up to an item and press E.",
  },
  "keeper.list": { fr: "Voir tout", en: "See everything" },
  "keeper.thanks": { fr: "Merci !", en: "Thanks!" },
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
    fr: "Tu gardes toutes tes pièces. Recommence le niveau, ou retourne à l'accueil pour t'équiper au village.",
    en: "You keep all your coins. Try the level again, or go back to reception to gear up in the village.",
  },
  "dead.retry": { fr: "Recommencer", en: "Try again" },
  "dead.hall": { fr: "Retour à l'accueil", en: "Back to reception" },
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
  "shop.levelOf": { fr: "Niv. {l}/{max}", en: "Lv. {l}/{max}" },
  "shop.refund": { fr: "Nouvelles limites (armes niv. 3, sorts niv. 5, vie 200) : +{n} pièces rendues !", en: "New limits (weapons lv. 3, spells lv. 5, health 200): {n} coins given back!" },
  "shop.key": { fr: "Touche {k}", en: "Key {k}" },
  "shop.selected": { fr: " · choisi", en: " · selected" },
  "shop.have": { fr: "Tu en as {n}", en: "You have {n}" },
  "shop.hpFull": { fr: "Vie max atteinte (200)", en: "Max health reached (200)" },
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
  "stat.shield": { fr: "Bloque {n} % · {s} s", en: "Blocks {n}% · {s} s" },
  "stat.blink": { fr: "Bond de {n} m", en: "{n} m leap" },
  "stat.mana": { fr: "Mana {n}", en: "Mana {n}" },
  "stat.cooldown": { fr: "Recharge {n} s", en: "Cooldown {n} s" },

  "armory.title": { fr: "Armurerie", en: "Armory" },
  "armory.sub": { fr: "Achète de nouvelles armes et améliore-les.", en: "Buy new weapons and upgrade them." },
  "magic.title": { fr: "Maison des sorts", en: "House of Spells" },
  "magic.sub": { fr: "Apprends des sorts et rends-les plus puissants. Touches 1 à 9 pour choisir.", en: "Learn spells and make them stronger. Keys 1 to 9 to choose." },
  "heal.title": { fr: "Maison des soins", en: "Healing House" },
  "heal.sub": { fr: "Des potions et des cœurs pour tenir plus longtemps dans la Tour.", en: "Potions and hearts to last longer in the Tower." },
  "gear.title": { fr: "Équipement", en: "Gear" },
  "gear.sub": { fr: "Des protections à porter et des objets utiles.", en: "Protections to wear and useful things." },
  "shop.owned": { fr: "À toi", en: "Yours" },
  "slot.bomb": { fr: "Bombe", en: "Bomb" },
  "skins.title": { fr: "Skins", en: "Skins" },
  "skins.sub": { fr: "Change de Meebit ! Chaque skin est un vrai Meebit.", en: "Change your Meebit! Every skin is a real Meebit." },

  "sign.armory": { fr: "ARMURERIE", en: "ARMORY" },
  "sign.magic": { fr: "SORTS", en: "SPELLS" },
  "sign.heal": { fr: "SOINS", en: "HEALING" },
  "sign.skins": { fr: "SKINS", en: "SKINS" },
  "sign.gear": { fr: "ÉQUIPEMENT", en: "GEAR" },
  "sign.tower": { fr: "LA TOUR", en: "THE TOWER" },
  "sign.reception": { fr: "ACCUEIL", en: "RECEPTION" },
  "sign.next": { fr: "NIVEAU SUIVANT", en: "NEXT LEVEL" },
  "sign.floors": { fr: "ÉTAGES", en: "FLOORS" },

  "mouse.hint": { fr: "🖱 Clique dans le jeu pour tourner la caméra avec la souris (Échap pour la libérer)", en: "🖱 Click in the game to turn the camera with the mouse (Esc to free it)" },
  rotate: { fr: "📱↻ Tourne ton téléphone pour jouer en paysage", en: "📱↻ Turn your phone sideways to play" },
  "team.button": { fr: "👥 Équipe", en: "👥 Team" },
  "team.title": { fr: "Jouer en équipe", en: "Play as a team" },
  "team.intro": {
    fr: "Crée une équipe et envoie le lien à tes amis : en l'ouvrant, ils te rejoignent. Dans la Tour, vous combattez les mêmes monstres ensemble, et chaque monstre vaincu donne des pièces à tout le monde !",
    en: "Make a team and send the link to your friends: opening it, they join you. In the Tower you fight the same monsters together, and every monster beaten gives coins to everyone!",
  },
  "team.everyone": {
    fr: "Dans le village, l'accueil et les boutiques, tu vois déjà tous les joueurs. Dans les niveaux, seulement ton équipe. C'est le premier de l'équipe qui choisit le niveau.",
    en: "In the village, the hall and the shops you already see every player. In the levels, only your team. The team's first player picks the level.",
  },
  "team.create": { fr: "Créer une équipe", en: "Make a team" },
  "team.join": { fr: "Rejoindre", en: "Join" },
  "team.typeCode": { fr: "Tu as le code d'une équipe ? Tape-le ici :", en: "Got a team code? Type it here:" },
  "team.codePlaceholder": { fr: "Code de l'équipe (ex. K7MQ2)", en: "Team code (e.g. K7MQ2)" },
  "team.badCode": { fr: "Ce code n'est pas valide. Un code d'équipe a 5 lettres ou chiffres, par exemple K7MQ2.", en: "That code isn't valid. A team code has 5 letters or digits, like K7MQ2." },
  "team.close": { fr: "Fermer", en: "Close" },
  "team.code": { fr: "Équipe {code}", en: "Team {code}" },
  "team.share": { fr: "Envoie ce lien à tes amis pour qu'ils te rejoignent :", en: "Send this link to your friends so they can join you:" },
  "team.members": { fr: "Dans l'équipe : {names}", en: "In the team: {names}" },
  "team.you": { fr: "toi", en: "you" },
  "team.copy": { fr: "Copier le lien", en: "Copy the link" },
  "team.copied": { fr: "Lien copié !", en: "Link copied!" },
  "team.leave": { fr: "Quitter l'équipe", en: "Leave the team" },
  "team.joined": { fr: "Équipe {code}", en: "Team {code}" },
  "team.joined.sub": { fr: "Tu as rejoint l'équipe : retrouvez-vous dans la Tour !", en: "You joined the team: meet up in the Tower!" },
  "team.offline": {
    fr: "Impossible de rejoindre les autres joueurs pour l'instant (pas d'internet ?). Réessaie dans un moment.",
    en: "Can't reach the other players right now (no internet?). Try again in a moment.",
  },
  "update.text": { fr: "🎉 Une nouvelle version du jeu est arrivée !", en: "🎉 A new version of the game is here!" },
  "update.textVersion": { fr: "🎉 La version {v} du jeu est arrivée !", en: "🎉 Version {v} of the game is here!" },
  version: { fr: "Version {v}", en: "Version {v}" },
  "update.button": { fr: "Rafraîchir", en: "Refresh" },
  "levels.title": { fr: "Choisis ton niveau", en: "Pick your level" },
  "levels.sub": { fr: "Tu peux rejouer tous les niveaux que tu as déjà atteints.", en: "You can replay every level you've reached." },
  "levels.go": { fr: "Y aller", en: "Go" },
  "levels.next": { fr: "À battre", en: "To beat" },
  "levels.boss": { fr: "Gardien", en: "Guardian" },
  "prompt.chooseLevel": { fr: "Choisir un niveau", en: "Pick a level" },
  "fs.title": { fr: "Plein écran", en: "Full screen" },
  "fs.ios1": {
    fr: "Sur iPhone, Safari ne laisse pas les jeux se mettre en plein écran. Mais tu peux installer Tower Monster comme une appli, et là il est en plein écran :",
    en: "On iPhone, Safari doesn't let games go full screen. But you can install Tower Monster like an app, and then it is full screen:",
  },
  "fs.ios2": {
    fr: "1. Appuie sur le bouton Partager de Safari (le carré avec une flèche vers le haut ⬆), puis sur « Sur l'écran d'accueil » et « Ajouter ».",
    en: "1. Tap Safari's Share button (the square with an arrow pointing up ⬆), then \"Add to Home Screen\" and \"Add\".",
  },
  "fs.ios3": {
    fr: "2. Ouvre Tower Monster depuis ton écran d'accueil : il s'affiche en plein écran, sans les barres de Safari.",
    en: "2. Open Tower Monster from your home screen: it fills the screen, without Safari's bars.",
  },
  "fs.iosAccount": {
    fr: "Pour retrouver ta partie dans l'appli, copie d'abord le lien de ton compte (bouton 👤), puis colle-le sur l'écran de départ de l'appli.",
    en: "To find your game in the app, first copy your account link (👤 button), then paste it on the app's start screen.",
  },
  "fs.other": {
    fr: "Ce navigateur ne permet pas le plein écran. Essaie avec Chrome, Firefox ou Safari, ou ajoute le jeu à ton écran d'accueil.",
    en: "This browser doesn't allow full screen. Try Chrome, Firefox or Safari, or add the game to your home screen.",
  },
  "acc.recover": { fr: "J'ai déjà un compte", en: "I already have an account" },
  "acc.recoverHelp": {
    fr: "Sur l'appareil où tu joues déjà, touche 👤 et copie le lien de ton compte (ou note son code). Puis colle-le ici.",
    en: "On the device where you already play, tap 👤 and copy your account link (or note its code). Then paste it here.",
  },
  "acc.paste": { fr: "Lien ou code du compte", en: "Account link or code" },
  "acc.pasteClip": { fr: "Coller", en: "Paste" },
  "acc.pasteBtn": { fr: "Ouvrir", en: "Open" },
  "acc.pasteDenied": { fr: "Je n'ai pas pu lire le presse-papiers : colle le lien dans la case (appui long puis Coller).", en: "Couldn't read the clipboard: paste the link in the box (long press, then Paste)." },
  "acc.recoverEmpty": { fr: "Colle d'abord le lien (ou tape le code) de ton compte.", en: "First paste your account link (or type its code)." },
  "acc.recoverSearching": { fr: "Je cherche ton compte…", en: "Looking for your account…" },
  "acc.recoverNotFound": {
    fr: "Compte introuvable. Ouvre le jeu sur l'appareil où tu as ton compte (ça le met en ligne), puis réessaie.",
    en: "Account not found. Open the game on the device that has your account (that puts it online), then try again.",
  },
  "acc.codeLabel": { fr: "Ou tape ce code dans « J'ai déjà un compte » :", en: "Or type this code in \"I already have an account\":" },
  "inv.button": { fr: "🎒 Sac", en: "🎒 Bag" },
  "inv.title": { fr: "Ton inventaire", en: "Your inventory" },
  "inv.sub": { fr: "Change d'arme ou de sort, bois une potion. Touche I pour l'ouvrir.", en: "Switch weapon or spell, drink a potion. Key I opens it." },
  "inv.drink": { fr: "Boire", en: "Drink" },
  "inv.worn": { fr: "Porté", en: "Worn" },
  "inv.bombHint": { fr: "Touche B (ou 💣) pour en lancer une.", en: "Key B (or 💣) to throw one." },
  "gl.title": { fr: "Oups, l'écran s'est arrêté", en: "Oops, the screen stopped" },
  "gl.text": { fr: "L'appareil a manqué de mémoire pour les images du jeu. Ta partie est enregistrée : recharge pour continuer.", en: "The device ran out of memory for the game's pictures. Your game is saved: reload to carry on." },
  "gl.reload": { fr: "Recharger", en: "Reload" },
  tooOld: {
    fr: "Cet appareil est trop ancien pour Tower Monster : il faut un iPhone ou iPad avec iOS 15 ou plus récent, ou un navigateur à jour.",
    en: "This device is too old for Tower Monster: it needs an iPhone or iPad on iOS 15 or newer, or an up-to-date browser.",
  },
  "family.swords": { fr: "ÉPÉES", en: "SWORDS" },
  "family.bows": { fr: "ARCS", en: "BOWS" },
  "family.spears": { fr: "LANCES", en: "SPEARS" },
  "family.axes": { fr: "HACHES", en: "AXES" },
  "family.hammers": { fr: "MARTEAUX", en: "HAMMERS" },
  "lb.title": { fr: "🏆 Classement", en: "🏆 Leaderboard" },
  "lb.sub": { fr: "Les joueurs les plus forts et le plus haut niveau atteint dans la Tour.", en: "The strongest players and the highest level each reached in the Tower." },
  "lb.loading": { fr: "Chargement du classement…", en: "Loading the leaderboard…" },
  "lb.empty": { fr: "Personne encore… Monte dans la Tour pour être le premier !", en: "Nobody yet… Climb the Tower to be the first!" },
  "prompt.leaderboard": { fr: "Voir le classement", en: "See the leaderboard" },
  "sign.leaderboard": { fr: "CLASSEMENT", en: "LEADERBOARD" },
  "train.archery": { fr: "Tir à l'arc", en: "Archery" },
  "train.sword": { fr: "Salle d'épée", en: "Sword hall" },
  "train.archery.coach": { fr: "La maîtresse archère", en: "The archery master" },
  "train.sword.coach": { fr: "Le maître d'armes", en: "The sword master" },
  "train.archery.p1": {
    fr: "Bienvenue au tir à l'arc ! Vise les cibles : le centre jaune vaut le plus de points. Les cibles loin et celles qui bougent rapportent plus. Pas d'arc ? Je t'en prête un ici.",
    en: "Welcome to the archery range! Aim at the targets: the yellow centre is worth the most. Far targets and moving ones score more. No bow? I'll lend you one here.",
  },
  "train.sword.p1": {
    fr: "Bienvenue dans la salle d'épée ! Frappe les mannequins de paille : chaque coup compte autant que ses dégâts. Une meilleure arme, ou plus améliorée, fait plus de points. Tu tiens un arc ? Je te prête une épée ici.",
    en: "Welcome to the sword hall! Strike the straw dummies: every blow scores its damage. A better or more upgraded weapon scores more. Holding a bow? I'll lend you a sword here.",
  },
  "train.p2": { fr: "Marche sur le cercle lumineux pour lancer un défi de 30 secondes. Bats ton record !", en: "Step onto the glowing circle to start a 30-second challenge. Beat your record!" },
  "train.best": { fr: "Record : {n} points", en: "Record: {n} points" },
  "train.running": { fr: "Score : {n} · {s} s", en: "Score: {n} · {s} s" },
  "train.talk": { fr: "Parler au maître", en: "Talk to the master" },
  "train.start": { fr: "Lancer le défi", en: "Start the challenge" },
  "train.go": { fr: "C'est parti ! 30 secondes", en: "Go! 30 seconds" },
  "train.go.sub": { fr: "Touche le plus de cibles possible.", en: "Hit as many targets as you can." },
  "train.over": { fr: "Terminé : {n} points", en: "Time's up: {n} points" },
  "train.record": { fr: "Nouveau record : {n} points !", en: "New record: {n} points!" },
  "train.record.sub": { fr: "L'ancien était {old}.", en: "The old one was {old}." },
  "acc.rename": { fr: "✏️ Changer de nom", en: "✏️ Change name" },
  "acc.renameLabel": { fr: "Ton nouveau pseudo (16 caractères au plus) :", en: "Your new nickname (16 characters at most):" },
  "acc.renameSave": { fr: "Enregistrer", en: "Save" },
  "acc.renamed": { fr: "Tu t'appelles maintenant {name}", en: "You are now {name}" },
  "dance.unlocked": { fr: "Nouvelle danse : {name} !", en: "New dance: {name}!" },
  "dance.unlocked.sub": { fr: "G pour danser, ou Maj + 1 à 9. La liste est dans le sac.", en: "G to dance, or Shift + 1 to 9. The list is in your bag." },
  "dance.locked": { fr: "Danse pas encore débloquée", en: "Dance not unlocked yet" },
  "dance.lockedDesc": { fr: "Réussis un niveau de plus pour la débloquer.", en: "Clear one more level to unlock it." },
  "dance.key": { fr: "Maj+{n}", en: "Shift+{n}" },
  "dance.play": { fr: "Danser", en: "Dance" },
  "sync.got": { fr: "Partie synchronisée", en: "Game synced" },
  "sync.got.sub": { fr: "Tes achats faits sur un autre appareil sont là.", en: "What you got on another device is here." },
  "wal.button": { fr: "👛 Mes Meebits", en: "👛 My Meebits" },
  "wal.title": { fr: "👛 Mes Meebits", en: "👛 My Meebits" },
  "wal.intro": { fr: "Connecte ton wallet Ethereum pour jouer avec tes propres Meebits, y compris ceux délégués avec delegate.xyz.", en: "Connect your Ethereum wallet to play as your own Meebits, including those delegated through delegate.xyz." },
  "wal.safe": { fr: "Le jeu lit seulement ton adresse. Il ne te demandera jamais de signature, de transaction ni de phrase secrète.", en: "The game only reads your address. It will never ask for a signature, a transaction or your secret phrase." },
  "wal.connect": { fr: "Connecter", en: "Connect" },
  "wal.which": { fr: "Quel wallet ?", en: "Which wallet?" },
  "wal.none": { fr: "Pas de wallet dans ce navigateur. Sur téléphone, ouvre le jeu dans le navigateur de ton appli wallet, puis ton compte avec « J'ai déjà un compte » et son code. Tes Meebits te suivront ensuite partout.", en: "No wallet in this browser. On a phone, open the game in your wallet app's browser, then your account with “I already have an account” and its code. Your Meebits will then follow you everywhere." },
  "wal.loading": { fr: "Recherche de tes Meebits…", en: "Looking for your Meebits…" },
  "wal.refused": { fr: "Wallet non connecté", en: "Wallet not connected" },
  "wal.error": { fr: "Ethereum ne répond pas. Réessaie dans un instant.", en: "Ethereum isn't answering. Try again in a moment." },
  "wal.sub": { fr: "{address} · {own} à toi · {del} délégués", en: "{address} · {own} yours · {del} delegated" },
  "wal.empty": { fr: "Aucun Meebit ici", en: "No Meebit here" },
  "wal.empty.desc": { fr: "Cette adresse n'a pas de Meebit et aucun ne lui est délégué. S'ils sont dans un autre wallet, connecte celui-là, ou délègue-les à cette adresse sur delegate.xyz.", en: "This address holds no Meebit and none is delegated to it. If they are in another wallet, connect that one, or delegate them to this address on delegate.xyz." },
  "wal.delegated": { fr: "Délégué", en: "Delegated" },
  "wal.pick": { fr: "Choisir par numéro", en: "Pick by number" },
  "wal.pick.desc": { fr: "Un de tes {n} Meebits :", en: "One of your {n} Meebits:" },
  "wal.notYours": { fr: "Le Meebit #{n} n'est pas dans ce wallet", en: "Meebit #{n} isn't in this wallet" },
  "wal.refresh": { fr: "🔄 Actualiser", en: "🔄 Refresh" },
  "wal.disconnect": { fr: "Déconnecter", en: "Disconnect" },
  "wal.wallet": { fr: "Wallet", en: "Wallet" },
  "menu.musicOn": { fr: "🎵 Musique : oui", en: "🎵 Music: on" },
  "menu.musicOff": { fr: "🎵 Musique : non", en: "🎵 Music: off" },
  "menu.sfxOn": { fr: "🔊 Sons : oui", en: "🔊 Sounds: on" },
  "menu.sfxOff": { fr: "🔇 Sons : non", en: "🔇 Sounds: off" },
  "chat.nobody": { fr: "Personne n'est en ligne pour lire ton message (ni équipe, ni ami).", en: "Nobody is online to read it (no teammate or friend)." },
  "chat.placeholder": { fr: "Message à ton équipe et tes amis…", en: "Message your team and friends…" },
  "menu.title": { fr: "Menu", en: "Menu" },
  "menu.lb": { fr: "🏆 Classement", en: "🏆 Leaderboard" },
  "menu.zoomIn": { fr: "🔍 Zoom +", en: "🔍 Zoom in" },
  "menu.zoomOut": { fr: "🔍 Zoom −", en: "🔍 Zoom out" },
  "menu.full": { fr: "⛶ Plein écran", en: "⛶ Full screen" },
  "menu.help": { fr: "❔ Commandes", en: "❔ Controls" },
  "menu.hint": { fr: "☰ = menu (compte, équipe, classement, vue, commandes…)", en: "☰ = menu (account, team, leaderboard, view, controls…)" },
  "fr.button": { fr: "🤝 Amis", en: "🤝 Friends" },
  "fr.title": { fr: "🤝 Amis", en: "🤝 Friends" },
  "fr.sub": { fr: "Tes amis, et les demandes en attente.", en: "Your friends, and requests waiting." },
  "fr.subEmpty": { fr: "Pas encore d'amis : envoie une demande avec un code ami, ou à un joueur autour de toi.", en: "No friends yet: send a request with a friend code, or to a player near you." },
  "fr.loading": { fr: "Je regarde tes amis…", en: "Looking at your friends…" },
  "fr.wants": { fr: "Veut être ton ami", en: "Wants to be friends" },
  "fr.accept": { fr: "Accepter", en: "Accept" },
  "fr.refuse": { fr: "Refuser", en: "Refuse" },
  "fr.friend": { fr: "Ami", en: "Friend" },
  "fr.pending": { fr: "Demande envoyée", en: "Request sent" },
  "fr.cancel": { fr: "Annuler", en: "Cancel" },
  "fr.remove": { fr: "Retirer", en: "Remove" },
  "fr.online": { fr: "En ligne · {where}", en: "Online · {where}" },
  "fr.offline": { fr: "Hors ligne", en: "Offline" },
  "fr.inShop": { fr: "dans une boutique", en: "in a shop" },
  "fr.message": { fr: "💬 Message", en: "💬 Message" },
  "fr.joinTeam": { fr: "Rejoindre son équipe", en: "Join their team" },
  "fr.invite": { fr: "Inviter dans mon équipe", en: "Invite to my team" },
  "fr.invited": { fr: "Invitation envoyée à {name}", en: "Invitation sent to {name}" },
  "fr.add": { fr: "Ajouter un ami", en: "Add a friend" },
  "fr.myCodeTitle": { fr: "Ton code ami", en: "Your friend code" },
  "fr.myCodeDesc": { fr: "Donne-le à tes amis : avec ce code, ils t'envoient une demande d'ami.", en: "Give it to your friends: with this code they can send you a friend request." },
  "fr.copyCode": { fr: "📋 Copier le code", en: "📋 Copy the code" },
  "fr.shareCode": { fr: "📤 Partager", en: "📤 Share" },
  "fr.codeCopied": { fr: "Code {code} copié !", en: "Code {code} copied!" },
  "fr.copyByHand": { fr: "Copie-le à la main : la copie automatique est bloquée ici.", en: "Copy it by hand: automatic copying is blocked here." },
  "fr.shareText": { fr: "Ajoute-moi en ami sur Tower Monster, mon code : {code} — {url}", en: "Add me as a friend on Tower Monster, my code: {code} — {url}" },
  "fr.typeTheirs": { fr: "Tape le code ami de quelqu'un pour lui envoyer une demande :", en: "Type someone's friend code to send them a request:" },
  "fr.myCode": { fr: "Ton code ami : {code}. Donne-le à tes amis, ou tape le leur :", en: "Your friend code: {code}. Give it to your friends, or type theirs:" },
  "fr.codePlaceholder": { fr: "Code ami (8 caractères)", en: "Friend code (8 characters)" },
  "fr.send": { fr: "Envoyer la demande", en: "Send the request" },
  "fr.sent": { fr: "Demande envoyée à {name} !", en: "Request sent to {name}!" },
  "fr.notFound": { fr: "Aucun joueur avec ce code.", en: "No player with that code." },
  "fr.nearby": { fr: "Joue en ce moment près de toi", en: "Playing near you right now" },
  "fr.addThem": { fr: "Demander en ami", en: "Add as friend" },
  "fr.newRequest": { fr: "📩 {name} veut être ton ami !", en: "📩 {name} wants to be your friend!" },
  "fr.newRequest.sub": { fr: "Ouvre ☰ puis 🤝 Amis pour répondre.", en: "Open ☰ then 🤝 Friends to answer." },
  "fr.inviteTitle": { fr: "{name} t'invite dans son équipe", en: "{name} invites you to their team" },
  "fr.inviteText": { fr: "Vous combattrez les mêmes monstres dans la Tour, et partagerez les pièces.", en: "You'll fight the same monsters in the Tower and share the coins." },
  "fr.inviteYes": { fr: "Rejoindre", en: "Join" },
  "fr.inviteNo": { fr: "Non merci", en: "No thanks" },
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
