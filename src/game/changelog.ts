// What changed in the game, newest first, in words players understand: shown in ☰ > What's new, after an
// update, and in CHANGELOG.md (`npm test -- -u` writes it). Add an entry with each new version that players notice.
import type { Text } from "./i18n";

export interface Release { version: string; date: string; title: Text; items: Text[] }

export const RELEASES: Release[] = [
  { version: "0.68.2", date: "2026-12-31", title: { fr: "L'épée terrienne", en: "A new name in French" }, items: [
    { fr: "L'épée de la Terre s'appelle maintenant l'épée terrienne", en: "The Sword of the Earth has a new name in French" },
  ] },
  { version: "0.68.1", date: "2026-12-29", title: { fr: "Classement corrigé", en: "Leaderboard fixed" }, items: [
    { fr: "Le classement montre enfin les joueurs arrivés sur le Soleil et la Météorite, au lieu de les bloquer sur Saturne", en: "The leaderboard now shows players who reached the Sun and the Meteorite, instead of leaving them on Saturn" },
  ] },
  { version: "0.68.0", date: "2026-12-25", title: { fr: "La Météorite !", en: "The Meteorite!" }, items: [
    { fr: "Après les 10 niveaux du Soleil, une météorite géante arrive, détruit le Soleil et prend sa place", en: "After the Sun's 10 levels, a giant meteorite arrives, destroys the Sun and takes its place" },
    { fr: "Le choc te propulse au-dessus de la Tour, et tu retombes sur un nouveau monde noir et gris, plein de lave et de volcans", en: "The blast throws you above the Tower, and you fall back onto a new black and grey world, full of lava and volcanoes" },
    { fr: "10 nouveaux niveaux, toutes les boutiques, et un look de roche et de lave pour tes affaires", en: "10 new levels, all the shops, and a look of rock and lava for your things" },
    { fr: "L'épée météorite, 5 % plus forte que le marteau solaire, a son autel dans l'armurerie", en: "The Meteorite sword, 5% stronger than the Solar hammer, has its altar in the armory" },
    { fr: "Sur le Soleil, on voit enfin les grands rayons dans le ciel", en: "On the Sun, the great rays in the sky can be seen at last" },
  ] },
  { version: "0.67.0", date: "2026-12-25", title: { fr: "Une arme par planète, et des monstres plus forts", en: "A weapon for each planet, and stronger monsters" }, items: [
    { fr: "L'épée du Néant devient l'épée de la Terre, verte et bleue. Aussi forte qu'avant, et tu la gardes si tu l'avais", en: "The Sword of the Void becomes the Sword of the Earth, green and blue. As strong as before, and yours still if you had it" },
    { fr: "Chaque planète débloque une arme 5 % plus forte que la précédente : la lance lunaire, l'arc martien, la hache saturnienne et le marteau solaire", en: "Each planet unlocks a weapon 5% stronger than the one before: the Lunar spear, the Martian bow, the Saturnian axe and the Solar hammer" },
    { fr: "Elles gardent les étoiles de ta meilleure arme de cette série", en: "They keep the stars of your best weapon in that line" },
    { fr: "L'armurerie est plus large, avec un autel par arme, tous en ligne à droite", en: "The armory is wider, with an altar for each of them, all in a line on the right" },
    { fr: "Les monstres sont beaucoup plus résistants, surtout à partir de la Lune", en: "Monsters are much tougher, above all from the Moon on" },
  ] },
  { version: "0.66.1", date: "2026-12-24", title: { fr: "Un portail pour toutes les planètes", en: "One portal for every planet" }, items: [
    { fr: "Le portail bleu te laisse choisir : la Terre, la Lune, Mars, Saturne ou le Soleil, si tu y es déjà allé", en: "The blue portal lets you choose: Earth, the Moon, Mars, Saturn or the Sun, if you have already been there" },
    { fr: "Sur le Soleil, la plateforme repart après t'avoir déposé : il y a plus de place", en: "On the Sun, the platform flies off once it has set you down: there is more room" },
  ] },
  { version: "0.66.0", date: "2026-12-24", title: { fr: "Le Soleil !", en: "The Sun!" }, items: [
    { fr: "Après les 10 niveaux de Saturne, une nouvelle planète : le Soleil, tout jaune, avec ses rayons de lumière et ses arches de feu", en: "After Saturn's 10 levels, a new planet: the Sun, all yellow, with its rays of light and arches of fire" },
    { fr: "Une plateforme en métal entourée d'anneaux vient te chercher sur Saturne", en: "A metal platform with rings around it comes to fetch you on Saturn" },
    { fr: "À l'arrivée, des éclats de feu tourbillonnent autour de toi et t'offrent les bottes du Soleil, pour marcher dessus sans te brûler", en: "When you land, shards of fire whirl round you and give you the Sun boots, to walk on it without getting burnt" },
    { fr: "10 niveaux, des boutiques, des monstres, des armes et des tenues aux couleurs du Soleil", en: "10 levels, shops, monsters, weapons and outfits in the Sun's colors" },
    { fr: "Le sifflet des extraterrestres est maintenant un simple objet de ton sac. Plus tard, il servira à les rappeler", en: "The aliens' whistle is now simply an object in your bag. Later on, it will call them back" },
  ] },
  { version: "0.65.3", date: "2026-12-24", title: { fr: "Les vrais temps, et un bouton par planète", en: "Real times, and a button for each planet" }, items: [
    { fr: "Course contre les extraterrestres : quand tu gagnes, leur temps s'affiche aussi", en: "Racing the aliens: when you win, their times are shown too" },
    { fr: "Choisis ton niveau : chaque planète a son bouton « Y aller », juste à côté de son nom", en: "Pick your level: each planet has its own \"Go there\" button, right beside its name" },
  ] },
  { version: "0.65.2", date: "2026-12-24", title: { fr: "Les extraterrestres repartent", en: "The aliens fly off again" }, items: [
    { fr: "Sur Saturne, après t'avoir déposé, les extraterrestres te saluent et repartent avec leur soucoupe", en: "On Saturn, once they have set you down, the aliens wave and fly off in their saucer" },
    { fr: "Pour retourner sur Mars, va sur leur piste et appuie sur E : ils reviennent te chercher", en: "To go back to Mars, stand on their landing place and press E: they come and fetch you" },
  ] },
  { version: "0.65.1", date: "2026-12-24", title: { fr: "Le sifflet est un objet", en: "The whistle is an object" }, items: [
    { fr: "Le sifflet des extraterrestres n'est plus un sort : il est dans les objets de ton sac et a sa propre case en bas", en: "The aliens' whistle is no longer a spell: it's among the items in your bag and has its own slot at the bottom" },
    { fr: "Touche U (ou sa case) pour siffler, sans dépenser de mana", en: "Press U (or its slot) to whistle, without spending mana" },
    { fr: "Si tu avais amélioré le sifflet, tes pièces te sont rendues", en: "If you had upgraded the whistle, your coins are given back" },
  ] },
  { version: "0.65.0", date: "2026-12-24", title: { fr: "Des courses plus justes, et on se pousse", en: "Fairer races, with pushing" }, items: [
    { fr: "Pousse un adversaire à côté de toi : touche E, ou le bouton main sur téléphone. Les extraterrestres poussent aussi !", en: "Push a rival beside you: the E key, or the hand button on a phone. The aliens push too!" },
    { fr: "Plus de faux départs : tout le monde part au même instant, même avec une connexion lente", en: "No more false starts: everyone leaves at the same instant, even on a slow connection" },
    { fr: "Le premier qui passe la ligne est le vainqueur, sur tous les écrans", en: "The first over the line is the winner, on every screen" },
    { fr: "Un téléphone lent roule aussi vite qu'un ordinateur", en: "A slow phone rolls as fast as a computer" },
    { fr: "Sur l'anneau, E lance ou rejoint une course de n'importe où, et la fenêtre ne bouge plus quand tu choisis", en: "On the ring, E starts or joins a race from anywhere, and the window no longer jumps while you choose" },
  ] },
  { version: "0.64.0", date: "2026-12-24", title: { fr: "Courses sur l'anneau de Saturne", en: "Races on Saturn's ring" }, items: [
    { fr: "Sur Saturne, le portail « Courses » mène à une piste de glace sur l'anneau : deux tours, jusqu'à 8 joueurs", en: "On Saturn, the “Races” portal leads to an ice track on the ring: two laps, up to 8 players" },
    { fr: "Choisis ton équipement : rollers (virages), vélo (vitesse) ou skate (sauts)", en: "Choose your ride: rollers (turns), bike (speed) or skateboard (jumps)" },
    { fr: "Obstacles à éviter ou à sauter, et des surprises : météores, cristaux qui jaillissent, extraterrestres qui traversent", en: "Obstacles to dodge or jump, and surprises: meteors, crystals shooting up, aliens crossing" },
    { fr: "Entre amis, chacun mise 0, 10, 25 ou 50 pièces, et le gagnant prend tout", en: "With friends, everyone bets 0, 10, 25 or 50 coins, and the winner takes it all" },
    { fr: "Personne en ligne ? Trois extraterrestres t'attendent : 15 pièces si tu gagnes", en: "Nobody online? Three aliens are waiting: 15 coins if you win" },
  ] },
  { version: "0.63.0", date: "2026-12-24", title: { fr: "Cap sur Saturne", en: "Off to Saturn" }, items: [
    { fr: "Un nouveau monde après Mars : Saturne, ses nuages d'or, son grand anneau dans le ciel, et 10 niveaux", en: "A new world after Mars: Saturn, its golden clouds, its great ring across the sky, and 10 levels" },
    { fr: "Des extraterrestres viennent te chercher sur Mars en soucoupe volante", en: "Aliens come to fetch you on Mars in their flying saucer" },
    { fr: "Ils t'offrent un sifflet à antennes : si tu as un problème, siffle, et la soucoupe vient te soigner et frapper les monstres", en: "They give you a whistle with antennas: in trouble, whistle, and the saucer comes to heal you and zap the monsters" },
    { fr: "Armes, armures, habits et pièces ont leur version de Saturne", en: "Weapons, armour, clothes and coins have their Saturn version" },
  ] },
  { version: "0.62.1", date: "2026-12-23", title: { fr: "Nouvelle image de partage", en: "New share picture" }, items: [
    { fr: "L'image affichée quand on partage le jeu : au crépuscule, plus contrastée", en: "The picture shown when the game is shared: at dusk, with more contrast" },
  ] },
  { version: "0.62.0", date: "2026-12-23", title: { fr: "Touche l'écran d'accueil", en: "Poke the home screen" }, items: [
    { fr: "Touche un Meebit de l'écran d'accueil : il saute et change de danse", en: "Poke a Meebit on the home screen: it jumps and switches dance" },
    { fr: "Touche un monstre : il bondit et tourne sur lui-même… et gonfle à la cinquième fois", en: "Poke a monster: it leaps and spins… and puffs up the fifth time" },
    { fr: "Sur les écrans moins larges, personne n'est coupé sur les côtés", en: "On narrower screens, nobody is cut off at the sides" },
  ] },
  { version: "0.61.1", date: "2026-12-23", title: { fr: "Rangement", en: "Tidying up" }, items: [
    { fr: "Du ménage dans le code, rien ne change dans le jeu", en: "A tidier code base; nothing changes in the game" },
  ] },
  { version: "0.61.0", date: "2026-12-23", title: { fr: "Un écran d'accueil vivant", en: "A living home screen" }, items: [
    { fr: "Derrière le logo, c'est le vrai village : ton Meebit danse avec deux amis devant la Tour, face aux monstres", en: "Behind the logo is the real village: your Meebit dances with two friends in front of the Tower, facing the monsters" },
    { fr: "Le décor suit la saison (neige et décorations à Noël)", en: "The scenery follows the season (snow and decorations at Christmas)" },
    { fr: "Les avatars ont un peu d'air autour de la tête", en: "Avatars have a little air around the head" },
  ] },
  { version: "0.60.1", date: "2026-12-23", title: { fr: "Des avatars bien centrés", en: "Well-centred avatars" }, items: [
    { fr: "Chaque avatar est centré sur la tête du Meebit, avec ses cheveux ou son chapeau en entier", en: "Each avatar is centred on the Meebit's head, with its whole hair or hat" },
    { fr: "Quand tout est fini, le classement dit « Mars · Terminé »", en: "When everything is beaten, the leaderboard says \"Mars · Finished\"" },
  ] },
  { version: "0.60.0", date: "2026-12-23", title: { fr: "Ton Meebit, ton avatar", en: "Your Meebit, your avatar" }, items: [
    { fr: "Le visage de ton Meebit devient ton avatar : écran d'accueil, menu, équipe, amis et classement", en: "Your Meebit's face becomes your avatar: home screen, menu, team, friends and leaderboard" },
    { fr: "Change de skin : ton avatar suit tout seul", en: "Change skin: your avatar follows by itself" },
  ] },
  { version: "0.59.1", date: "2026-12-23", title: { fr: "Le monstre du logo s'anime", en: "The logo's monster comes alive" }, items: [
    { fr: "Sur l'écran d'accueil, le monstre du logo respire, regarde autour de lui et sautille : essaie de le toucher", en: "On the home screen, the logo's monster breathes, looks around and hops: try touching it" },
  ] },
  { version: "0.59.0", date: "2026-12-23", title: { fr: "Bilan de difficulté", en: "Difficulty report" }, items: [
    { fr: "Réglages → Bilan de difficulté : les niveaux, salles et monstres où l'on perd le plus", en: "Settings → Difficulty report: the levels, rooms and monsters where players lose most" },
    { fr: "Tout reste sur l'appareil : rien n'est envoyé", en: "Everything stays on the device: nothing is sent" },
  ] },
  { version: "0.58.0", date: "2026-12-23", title: { fr: "Jouer ensemble, en un seul endroit", en: "Play together, in one place" }, items: [
    { fr: "Un bouton « Jouer ensemble » toujours visible en haut de l'écran (touche P)", en: "A \"Play together\" button always visible at the top of the screen (key P)" },
    { fr: "Invite qui tu veux avec un lien : l'équipe se crée toute seule", en: "Invite anyone with a link: the team makes itself" },
    { fr: "Deux onglets simples : Jouer (qui est en ligne) et Mes amis (codes et demandes)", en: "Two simple tabs: Play (who is online) and My friends (codes and requests)" },
  ] },
  { version: "0.57.2", date: "2026-12-23", title: { fr: "Menus plus confortables sur téléphone", en: "Comfier menus on phones" }, items: [
    { fr: "Dans les boutiques, le bouton pour acheter se voit sans faire défiler", en: "In shops, the buy button shows without scrolling" },
    { fr: "Les listes qui défilent s'estompent en bas : on voit qu'il y a une suite", en: "Lists that scroll fade out at the bottom: you can tell there is more" },
    { fr: "Des titres plus compacts, pour laisser la place au contenu", en: "More compact headings, to leave room for the content" },
  ] },
  { version: "0.57.1", date: "2026-12-23", title: { fr: "Meilleure vue en sortant", en: "Better view on the way out" }, items: [
    { fr: "En sortant d'un magasin ou de la Tour, la caméra reste près de ton épaule au lieu de se retrouver dans le mur, puis recule quand tu avances", en: "Coming out of a shop or the Tower, the camera stays by your shoulder instead of ending up inside the wall, then backs away as you walk" },
  ] },
  { version: "0.57.0", date: "2026-12-23", title: { fr: "Une vraie tour", en: "A real tower" }, items: [
    { fr: "Les salles sont carrées, comme la Tour vue de dehors, avec des piliers et des fenêtres : plus tu montes, plus tu vois les nuages", en: "Rooms are square, like the Tower from outside, with pillars and windows: the higher you climb, the more clouds you see" },
    { fr: "Entre deux salles, tu montes un escalier", en: "Between two rooms, you climb a staircase" },
    { fr: "En haut de l'écran, une petite tour se remplit de bas en haut, avec le gardien au sommet", en: "At the top of the screen, a little tower fills from the bottom up, with the guardian on top" },
  ] },
  { version: "0.56.0", date: "2026-12-23", title: { fr: "Mars a une fin", en: "Mars has an ending" }, items: [
    { fr: "Mars a 10 niveaux, comme la Terre et la Lune. Bats le dernier gardien : la prochaine planète arrive bientôt !", en: "Mars has 10 levels, like Earth and the Moon. Beat the last guardian: the next planet is coming soon!" },
    { fr: "Sur téléphone : les boutons d'action sont mieux rangés et mieux espacés", en: "On phones: the action buttons are tidier and better spaced" },
  ] },
  { version: "0.55.1", date: "2026-12-23", title: { fr: "Barre du bas plus nette", en: "Cleaner bottom bar" }, items: [
    { fr: "Sur téléphone : le cadre doré du sort n'est plus coupé par la case d'à côté", en: "On phones: the spell's gold frame is no longer cut off by the next slot" },
  ] },
  { version: "0.55.0", date: "2026-12-23", title: { fr: "Grande révision", en: "Big check-up" }, items: [
    { fr: "En équipe : celui qui a combattu dans les premières salles reçoit bien sa récompense, et personne n'arrive seul dans la dernière salle", en: "In a team: whoever fought in the first rooms does get their reward, and nobody lands alone in the last room" },
    { fr: "Temps de jeu : on peut finir son niveau en entier, pas seulement la salle en cours", en: "Play time: you can finish your whole level, not just the current room" },
    { fr: "Les dégâts affichés des monstres sont ceux qu'ils font vraiment", en: "Monsters' damage is shown as what they really deal" },
    { fr: "Amis : « vu pour la dernière fois » est plus juste", en: "Friends: \"last seen\" is more accurate" },
    { fr: "Sur téléphone : des boutons plus grands et des textes moins petits", en: "On phones: bigger buttons and less tiny text" },
    { fr: "Les mêmes mots partout : ton sac, ton pseudo, l'accueil de la Tour", en: "The same words everywhere: your bag, your nickname, the Tower's reception" },
  ] },
  { version: "0.54.5", date: "2026-12-23", title: { fr: "Un logo plus léger", en: "A lighter logo" }, items: [
    { fr: "Le nom du jeu n'a plus de fond sombre derrière ses lettres", en: "The game's name no longer has a dark background behind its letters" },
  ] },
  { version: "0.54.4", date: "2026-12-23", title: { fr: "Un secret", en: "A secret" }, items: [
    { fr: "Un secret se cache sur l'écran d'accueil. À toi de le trouver !", en: "A secret is hiding on the home screen. Can you find it?" },
  ] },
  { version: "0.54.3", date: "2026-12-23", title: { fr: "Un logo plus lisible", en: "A clearer logo" }, items: [
    { fr: "Les lettres du nom sont séparées et plus nettes", en: "The letters of the name are separate and cleaner" },
    { fr: "L'image de partage montre la Tour, ses monstres et trois Meebits", en: "The share picture shows the Tower, its monsters and three Meebits" },
  ] },
  { version: "0.54.2", date: "2026-12-23", title: { fr: "Accueil sur téléphone", en: "Home screen on phones" }, items: [
    { fr: "Les boutons de langue ne cachent plus le logo", en: "The language buttons no longer cover the logo" },
  ] },
  { version: "0.54.1", date: "2026-12-23", title: { fr: "Retour au menu", en: "Back to the menu" }, items: [
    { fr: "Une flèche ← en haut de chaque fenêtre ouverte depuis le menu y ramène", en: "An arrow ← at the top of every window opened from the menu takes you back to it" },
    { fr: "Une nouvelle image quand on partage le jeu", en: "A new picture when the game is shared" },
  ] },
  { version: "0.54.0", date: "2026-12-23", title: { fr: "Nouvel accueil et nouveau logo", en: "New home screen and new logo" }, items: [
    { fr: "Un logo en grosses lettres carrées bien lisibles, entre une tour et un monstre", en: "A logo in big, clear, square letters, between a tower and a monster" },
    { fr: "La page d'accueil montre le vrai village du jeu", en: "The home screen shows the game's real village" },
    { fr: "Ton compte est juste là : un seul bouton pour jouer", en: "Your account is right there: one button to play" },
    { fr: "Une nouvelle icône pour l'appli", en: "A new icon for the app" },
    { fr: "Des menus plus lisibles : un fond uni dans les couleurs du village à la place du bois, et des textes plus grands", en: "Menus that are easier to read: a plain background in the village's colours instead of wood, and bigger text" },
  ] },
  { version: "0.53.0", date: "2026-12-23", title: { fr: "Une interface dans le style du jeu", en: "An interface in the style of the game" }, items: [
    { fr: "Des menus en pierre et en or, comme la Tour, et de vrais dessins en blocs à la place des emojis", en: "Menus of stone and gold, like the Tower, and real block drawings instead of emoji" },
    { fr: "Les pièces, les panneaux du village et les boutons du téléphone ont le même style", en: "Coins, village signs and the phone's buttons share the same style" },
    { fr: "Une flèche dorée montre le chemin", en: "A golden arrow shows the way" },
  ] },
  { version: "0.52.3", date: "2026-12-23", title: { fr: "Quand tes amis ont joué", en: "When your friends last played" }, items: [
    { fr: "La liste d'amis montre quand chacun a été en ligne pour la dernière fois", en: "The friends list shows when each one was last online" },
  ] },
  { version: "0.52.2", date: "2026-12-23", title: { fr: "Des mises à jour plus discrètes", en: "Quieter updates" }, items: [
    { fr: "Plus de bandeau pendant que tu joues : un petit bouton « Mettre à jour » près du menu, jamais pendant un combat", en: "No more banner while you play: a small \"Update\" button by the menu, never during a fight" },
    { fr: "Les nouveautés sont dans ☰ > Nouveautés, avec un point quand il y a quelque chose à lire", en: "News is in ☰ > What's new, with a dot when there is something to read" },
  ] },
  { version: "0.52.1", date: "2026-12-23", title: { fr: "Lève les yeux vers la Tour", en: "Look up at the Tower" }, items: [
    { fr: "Dehors, tourne la vue vers le haut pour voir la Tour monter jusque dans les nuages, sur les trois planètes", en: "Outside, turn the view upwards to see the Tower rise into the clouds, on all three planets" },
    { fr: "La vue redescend toute seule quand tu repars", en: "The view comes back down by itself when you walk off" },
  ] },
  { version: "0.52.0", date: "2026-12-23", title: { fr: "Trois salles par niveau", en: "Three rooms per level" }, items: [
    { fr: "Chaque niveau a maintenant trois salles, de plus en plus difficiles : bats tous les monstres et la porte s'ouvre", en: "Every level now has three rooms, each harder than the last: beat every monster and the door opens" },
    { fr: "Trois points sous le nom du niveau montrent où tu en es", en: "Three dots under the level's name show how far you are" },
    { fr: "Aux niveaux 5 et 10, le Gardien t'attend dans la dernière salle", en: "On levels 5 and 10, the Guardian is waiting in the last room" },
    { fr: "En équipe, tout le monde passe à la salle suivante ensemble", en: "In a team, everybody moves on to the next room together" },
    { fr: "Le Sorcier s'essouffle : il ne s'enfuit plus sans fin", en: "The Sorcerer runs out of breath: it no longer flees for ever" },
  ] },
  { version: "0.51.0", date: "2026-12-22", title: { fr: "Une carte des planètes, et « Aller à… »", en: "A planet map, and \"Go to…\"" }, items: [
    { fr: "☰ > Aller à… t'emmène d'un geste au village, dans une boutique, à la Tour ou sur une autre planète", en: "☰ > Go to… takes you in one tap to the village, a shop, the Tower or another planet" },
    { fr: "Le choix du niveau est une carte : la Terre, la Lune et Mars, avec ta progression", en: "Picking a level is now a map: Earth, the Moon and Mars, with your progress" },
    { fr: "Les commandes sont dans un tableau clair, avec les touches ou les boutons du téléphone", en: "The controls are in a clear table, with the keys or the phone's buttons" },
    { fr: "Mes Meebits montre d'abord tes skins, puis le wallet", en: "My Meebits shows your skins first, then the wallet" },
    { fr: "Le compte et le classement s'ouvrent tout de suite", en: "Your account and the leaderboard open at once" },
  ] },
  { version: "0.50.0", date: "2026-12-22", title: { fr: "Des boutiques qui te conseillent", en: "Shops that give advice" }, items: [
    { fr: "« Le mieux pour toi » montre le meilleur achat avec tes pièces, ou ton prochain but s'il en manque", en: "\"Best for you\" shows the best buy with your coins, or your next goal if you're short" },
    { fr: "Ce que tu peux acheter est en premier, et on voit combien de pièces il manque pour le reste", en: "What you can afford comes first, and you see how many coins are missing for the rest" },
    { fr: "Force et vitesse des armes sur deux barres, le reste derrière « Détails »", en: "Weapon power and speed on two bars, the rest behind \"Details\"" },
    { fr: "Les armes et les sorts s'améliorent en étoiles ★★☆ : les niveaux, c'est pour la Tour", en: "Weapons and spells are upgraded in stars ★★☆: levels are for the Tower" },
  ] },
  { version: "0.49.0", date: "2026-12-22", title: { fr: "Tu sais toujours où aller", en: "You always know where to go" }, items: [
    { fr: "Une flèche verte guide les nouveaux joueurs vers la Tour, puis vers l'armurerie après la première victoire", en: "A green arrow leads new players to the Tower, then to the armory after the first win" },
    { fr: "Des petits conseils au bon moment, au lieu d'un long texte au début", en: "Short tips at the right moment, instead of a long text at the start" },
    { fr: "Niveau réussi : une carte montre tes pièces et tes danses, avec un bouton « Niveau suivant »", en: "Level cleared: one card shows your coins and dances, with a \"Next level\" button" },
    { fr: "Après une défaite : quel monstre t'a eu, comment le battre, et un bouton pour aller aux boutiques", en: "After a defeat: which monster got you, how to beat it, and a button to go to the shops" },
    { fr: "Sur téléphone, le jeu parle des boutons à toucher, plus des touches du clavier", en: "On phones, the game talks about the buttons to tap, not keyboard keys" },
  ] },
  { version: "0.48.0", date: "2026-12-22", title: { fr: "Des gardiens avec leurs propres attaques", en: "Guardians with their own attacks" }, items: [
    { fr: "Le saut qui fait trembler le sol, la charge et la rafale : une forme rouge par terre te prévient, à toi d'esquiver", en: "The ground slam, the charge and the barrage: a red shape on the ground warns you, so dodge!" },
    { fr: "La difficulté monte plus doucement d'un niveau à l'autre", en: "The difficulty climbs more gently from level to level" },
    { fr: "Trois défaites de suite au même niveau ? La Tour te donne un coup de pouce", en: "Lost three times in a row on a level? The Tower gives you a helping hand" },
  ] },
  { version: "0.47.0", date: "2026-12-22", title: { fr: "10 niveaux par planète", en: "10 levels per planet" }, items: [
    { fr: "La Terre et la Lune ont maintenant 10 niveaux chacune au lieu de 50 : la Lune et Mars arrivent bien plus vite", en: "Earth and the Moon now have 10 levels each instead of 50, so you reach the Moon and Mars much sooner" },
    { fr: "Ta progression est convertie : 5 anciens niveaux font 1 nouveau niveau, et tu gardes pièces, objets et danses", en: "Your progress is converted: 5 old levels make 1 new level, and you keep your coins, items and dances" },
    { fr: "Un gardien aux niveaux 5 et 10", en: "A guardian on levels 5 and 10" },
    { fr: "Chaque nouveau niveau rapporte plus de pièces et 2 danses au lieu d'une", en: "Each new level gives more coins, and 2 dances instead of one" },
    { fr: "La liste des niveaux a un onglet par planète", en: "The level list has one tab per planet" },
  ] },
  { version: "0.46.1", date: "2026-12-22", title: { fr: "Tous tes niveaux dans une seule liste", en: "All your levels in one list" }, items: [
    { fr: "Depuis la Terre, la Lune ou Mars, tu peux rejouer les niveaux de toutes les planètes où tu es déjà allé", en: "From Earth, the Moon or Mars, you can replay the levels of every planet you've been to" },
    { fr: "Un bouton « Rentrer sur Terre » dans cette liste, en plus du portail bleu dehors", en: "A \"Go back to Earth\" button in that list, as well as the blue portal outside" },
  ] },
  { version: "0.46.0", date: "2026-12-22", title: { fr: "Une danse à gagner à chaque niveau", en: "A dance to win on every level" }, items: [
    { fr: "41 nouvelles danses, 53 en tout : floss, dab, robot, moonwalk, breakdance, danse des canards…", en: "41 new dances, 53 in all: floss, dab, robot, moonwalk, breakdance, chicken dance…" },
    { fr: "Chaque niveau de la Terre a la sienne, et le choix du niveau te dit laquelle tu peux gagner", en: "Every level on Earth has its own, and the level list tells you which one you can win" },
    { fr: "Tu as déjà réussi des niveaux ? Leurs danses t'attendent dans ton sac", en: "Already beaten some levels? Their dances are waiting in your bag" },
  ] },
  { version: "0.45.0", date: "2026-12-22", title: { fr: "Un décor différent à chaque niveau", en: "A different theme on every level" }, items: [
    { fr: "Chaque niveau a son nom et son décor : 50 sur la Terre, 50 sur la Lune et 50 sur Mars", en: "Every level has its own name and look: 50 on Earth, 50 on the Moon and 50 on Mars" },
    { fr: "Fini les numéros de monde : on lit maintenant « Terre · Niveau 12 », « Lune · Niveau 3 » ou « Mars · Niveau 1 »", en: "No more world numbers: levels now read \"Earth · Level 12\", \"Moon · Level 3\" or \"Mars · Level 1\"" },
    { fr: "Ta progression ne change pas", en: "Your progress stays the same" },
  ] },
  { version: "0.44.2", date: "2026-12-22", title: { fr: "Reprends là où tu en es", en: "Pick up where you are" }, items: [
    { fr: "Le jeu redémarre sur la planète que tu as atteinte : la Terre, la Lune, ou Mars où tu te poses en fusée", en: "The game starts again on the planet you have reached: Earth, the moon, or Mars, where you land in your rocket" },
  ] },
  { version: "0.44.1", date: "2026-12-22", title: { fr: "Un classement sans doublons", en: "A leaderboard without doubles" }, items: [
    { fr: "Un compte jamais joué ne s'affiche plus s'il porte le même nom qu'un joueur plus avancé", en: "An account that never played no longer shows when it has the same name as a player further on" },
  ] },
  { version: "0.44.0", date: "2026-12-22", title: { fr: "En fusée vers Mars", en: "By rocket to Mars" }, items: [
    { fr: "Bats le dernier gardien de la Lune (monde 20, niveau 5) : ton Meebit monte tout seul dans une fusée et décolle pour Mars", en: "Beat the moon's last guardian (world 20, level 5): your Meebit walks into a rocket by itself and takes off for Mars" },
    { fr: "Le monde martien : tout est rouge, avec des robots NASA qui explorent, une serre et parfois quelques gouttes de pluie", en: "The Mars World: everything is red, with exploring NASA robots, a greenhouse and sometimes a few drops of rain" },
    { fr: "Des armes, armures, habits, boutiques et monstres martiens. Là-bas, tu frappes 6 fois plus fort", en: "Martian weapons, armour, clothes, shops and monsters. You hit 6 times harder there" },
  ] },
  { version: "0.43.1", date: "2026-12-22", title: { fr: "Des lunes comme monnaie", en: "Moons for money" }, items: [
    { fr: "Sur la Lune, les pièces deviennent des petites lunes. C'est le même argent : tout ce que tu gagnes compte partout", en: "On the moon, coins become little moons. It's the same money: whatever you earn counts everywhere" },
  ] },
  { version: "0.43.0", date: "2026-12-22", title: { fr: "Équipé pour la Lune", en: "Geared up for the moon" }, items: [
    { fr: "Sur la Lune, tout prend un look spatial : sabres laser, combinaison d'astronaute, vêtements argentés, potions en capsule", en: "On the moon everything takes a space look: laser blades, astronaut suit, silver clothes, potions in capsules" },
    { fr: "Là-haut, tes armes, tes sorts et tes bombes frappent 3 fois plus fort", en: "Up there your weapons, spells and bombs hit 3 times harder" },
    { fr: "Le drapeau français flotte sur la Lune", en: "The French flag flies on the moon" },
  ] },
  { version: "0.42.0", date: "2026-12-22", title: { fr: "Cinq nouveaux mondes", en: "Five new worlds" }, items: [
    { fr: "Les mondes 6 à 10 ont chacun leur décor : jungle géante, désert doré, abysses, pays des bonbons et cité des robots", en: "Worlds 6 to 10 each have their own look: giant jungle, golden desert, deep sea, candy land and robot city" },
    { fr: "Essaie les vêtements et les skins sur toi avant de les acheter", en: "Try clothes and skins on before you buy them" },
    { fr: "Les portails tourbillonnent, comme dans la vidéo", en: "Portals swirl, like in the video" },
  ] },
  { version: "0.41.0", date: "2026-12-22", title: { fr: "On s'y retrouve mieux", en: "Easier to find your way" }, items: [
    { fr: "Le sac est rangé en onglets : armes, sorts, objets, tenue et danses", en: "The bag has tabs: weapons, spells, items, outfit and dances" },
    { fr: "Les niveaux sont rangés par monde, avec un grand bouton Continuer", en: "Levels are sorted by world, with a big Continue button" },
    { fr: "Une flèche montre le portail quand le niveau est terminé", en: "An arrow points to the portal once the level is cleared" },
    { fr: "Le classement et les amis s'ouvrent tout de suite, avec le Meebit de tes amis", en: "The leaderboard and friends open at once, with your friends' Meebits" },
  ] },
  { version: "0.40.0", date: "2026-12-22", title: { fr: "Plus confortable", en: "More comfortable" }, items: [
    { fr: "Sur téléphone : des boutons plus grands, et des cartes où l'on achète sans faire défiler", en: "On phones: bigger buttons, and cards you can buy from without scrolling" },
    { fr: "Une aide pour jouer avec les doigts, dans ☰ > Commandes", en: "Help for playing with your fingers, in ☰ > Controls" },
    { fr: "Échap ferme toutes les fenêtres, et sauter ne valide plus rien par erreur", en: "Esc closes every window, and jumping no longer answers a message by mistake" },
    { fr: "Le nom des monstres ne s'affiche que pour les 3 plus proches", en: "Monster names only show for the 3 closest" },
    { fr: "Une nouvelle animation quand on meurt : le Meebit est projeté et son âme s'envole", en: "A new animation when you die: the Meebit is thrown back and its soul flies off" },
  ] },
  { version: "0.39.0", date: "2026-12-22", title: { fr: "Journal des nouveautés", en: "What's new" }, items: [
    { fr: "Tout ce qui a changé depuis le début, dans ☰ > Nouveautés", en: "Everything that changed since the start, in ☰ > What's new" },
    { fr: "Après une mise à jour, le jeu te dit ce qui est nouveau", en: "After an update, the game tells you what's new" },
  ] },
  { version: "0.38.0", date: "2026-12-22", title: { fr: "Une image pour chaque objet", en: "A picture for every item" }, items: [
    { fr: "Dans le sac, les boutiques et la barre d'action", en: "In the bag, the shops and the action bar" },
  ] },
  { version: "0.37.0", date: "2026-12-22", title: { fr: "Boutique de vêtements", en: "Clothes shop" }, items: [
    { fr: "Casquette, bonnet, t-shirt, chemise d'été, pull, short, jean à trous et baskets montantes", en: "Cap, beanie, t-shirt, summer shirt, sweater, shorts, ripped jeans and high-tops" },
    { fr: "Ils vont à tous les Meebits, et l'armure protège toujours dessous", en: "They fit every Meebit, and armour still protects underneath" },
  ] },
  { version: "0.36.0", date: "2026-12-22", title: { fr: "Les niveaux en équipe", en: "Team levels" }, items: [
    { fr: "L'équipe joue le niveau du joueur le moins avancé, et tout le monde monte ensemble", en: "The team plays the least advanced player's level, and everyone goes up together" },
    { fr: "Le niveau de chacun s'affiche à côté de son nom", en: "Everyone's level shows next to their name" },
    { fr: "Le casque, le bouclier et les bottes ne clignotent plus", en: "Helmet, shield and boots no longer flicker" },
  ] },
  { version: "0.35.0", date: "2026-12-22", title: { fr: "Le monde lunaire", en: "The Moon World" }, items: [
    { fr: "Après le monde 10 : un vortex, la Lune, des sauts géants et une nouvelle Tour", en: "After world 10: a vortex, the Moon, giant jumps and a new Tower" },
    { fr: "Une base lunaire avec toutes les boutiques", en: "A moon base with all the shops" },
  ] },
  { version: "0.33.0", date: "2026-12-22", title: { fr: "Amis et équipes plus simples", en: "Easier friends and teams" }, items: [
    { fr: "Un nom d'équipe à taper, et on joue à 4 ou plus", en: "Type a team name, and play with 4 or more" },
    { fr: "Ajoute quelqu'un en ami en allant le voir (E)", en: "Walk up to someone and press E to add them as a friend" },
    { fr: "Tout le monde se voit au village, même avec une connexion difficile", en: "Everyone sees everyone in the village, even on a difficult connection" },
  ] },
  { version: "0.31.0", date: "2026-12-22", title: { fr: "Un menu plus clair", en: "A clearer menu" }, items: [
    { fr: "Six grands boutons, et les réglages sur leur propre page", en: "Six big buttons, and settings on their own page" },
    { fr: "Rejoins un ami avec un seul bouton", en: "Join a friend with a single button" },
  ] },
  { version: "0.30.0", date: "2026-12-22", title: { fr: "La roulade", en: "The roll" }, items: [
    { fr: "Accroupis-toi deux fois vite pour rouler et esquiver les tirs", en: "Crouch twice quickly to roll and dodge shots" },
    { fr: "Ton équipe et tes amis restent en mémoire", en: "Your team and friends are remembered" },
  ] },
  { version: "0.29.0", date: "2026-12-22", title: { fr: "Noël au village", en: "Christmas in the village" }, items: [
    { fr: "Neige, Pères Noël, traîneau et grand sapin jusqu'au 6 janvier", en: "Snow, Santas, a sleigh and a big tree until January 6" },
    { fr: "Épée du Néant, équipement en cristal et bombe nucléaire", en: "Sword of the Void, crystal gear and nuclear bomb" },
    { fr: "Quatre nouveaux sorts mélangés", en: "Four new mixed spells" },
    { fr: "Toute ta vie revient après chaque niveau, et l'entraînement rapporte des pièces", en: "Full health after every level, and training earns coins" },
  ] },
  { version: "0.27.0", date: "2026-12-22", title: { fr: "Le village des monstres", en: "Monster Village" }, items: [
    { fr: "Une carte plus grande, avec 17 maisons de plus", en: "A bigger map, with 17 more houses" },
    { fr: "La salle des lances, et des lances qui se lancent", en: "The spear hall, and spears you can throw" },
    { fr: "Des Meebits filles et garçons plus stylés", en: "More stylish girl and boy Meebits" },
  ] },
  { version: "0.26.0", date: "2026-12-22", title: { fr: "Temps de jeu", en: "Play time" }, items: [
    { fr: "Un âge par compte, des pauses et un code parent", en: "An age per account, breaks and a parent code" },
    { fr: "Un bouton pour se déconnecter", en: "A log out button" },
  ] },
  { version: "0.24.0", date: "2026-12-22", title: { fr: "Les raretés", en: "Rarity ranks" }, items: [
    { fr: "De Commun à Divin, pour les skins et les armes", en: "From Common to Divine, for skins and weapons" },
    { fr: "On ne sort plus d'un niveau par erreur : il faut appuyer sur E", en: "No more leaving a level by mistake: press E" },
  ] },
  { version: "0.23.0", date: "2026-12-22", title: { fr: "Tous les types de Meebits", en: "Every type of Meebit" }, items: [
    { fr: "Cochons, éléphants, robots, squelettes, visiteurs et disséqués", en: "Pigs, elephants, robots, skeletons, visitors and dissected" },
  ] },
  { version: "0.22.0", date: "2026-12-22", title: { fr: "Le guide des monstres", en: "The monster guide" }, items: [
    { fr: "Les PV des monstres, et les détails de chaque arme", en: "Monster health, and every weapon's details" },
  ] },
  { version: "0.21.0", date: "2026-12-21", title: { fr: "Grande révision", en: "The big review" }, items: [
    { fr: "21 corrections : sécurité, blocages, équilibre et téléphone", en: "21 fixes: safety, freezes, balance and phones" },
  ] },
  { version: "0.20.0", date: "2026-12-21", title: { fr: "Vraie vue première personne", en: "Real first-person view" }, items: [
    { fr: "On voit sa main et son arme", en: "You see your hand and weapon" },
    { fr: "Les portes et les murs ne clignotent plus", en: "Doors and walls no longer flicker" },
  ] },
  { version: "0.18.0", date: "2026-12-21", title: { fr: "Tes propres Meebits", en: "Your own Meebits" }, items: [
    { fr: "Connecte ton wallet pour les porter, même délégués", en: "Connect your wallet to wear them, delegated ones too" },
    { fr: "Les achats ne se perdent plus d'un appareil à l'autre", en: "Purchases no longer get lost between devices" },
  ] },
  { version: "0.16.0", date: "2026-12-21", title: { fr: "Les danses", en: "Dances" }, items: [
    { fr: "12 danses, une nouvelle à chaque niveau réussi", en: "12 dances, a new one for each level cleared" },
    { fr: "Danse quand tu veux avec G ou Maj+1 à 9", en: "Dance any time with G or Shift+1 to 9" },
    { fr: "Le chat garde ses messages", en: "The chat keeps its messages" },
  ] },
  { version: "0.15.0", date: "2026-12-21", title: { fr: "Nouvelle adresse", en: "New address" }, items: [
    { fr: "Le jeu habite sur tower.meebits.studio, avec tes comptes", en: "The game lives at tower.meebits.studio, with your accounts" },
    { fr: "Change de nom et discute avec tes amis", en: "Change your name and chat with friends" },
  ] },
  { version: "0.14.0", date: "2026-12-21", title: { fr: "Sons, musique et entraînement", en: "Sound, music and training" }, items: [
    { fr: "La musique Meebits Turn On et des bruitages partout", en: "Meebits Turn On music and sound effects everywhere" },
    { fr: "Salles de tir à l'arc et d'épée", en: "Archery and sword training rooms" },
  ] },
  { version: "0.13.0", date: "2026-12-21", title: { fr: "Amis et double saut", en: "Friends and double jump" }, items: [
    { fr: "Demandes d'ami, double saut et code d'équipe", en: "Friend requests, double jump and team code" },
  ] },
  { version: "0.12.0", date: "2026-12-21", title: { fr: "Plus de sorts", en: "More spells" }, items: [
    { fr: "Six nouveaux sorts, et un écran plus dégagé", en: "Six new spells, and a tidier screen" },
    { fr: "Armes jusqu'au niveau 3, sorts jusqu'au niveau 5", en: "Weapons up to level 3, spells up to level 5" },
  ] },
  { version: "0.10.0", date: "2026-12-21", title: { fr: "Le classement", en: "The leaderboard" }, items: [
    { fr: "Les joueurs les plus forts et leur niveau", en: "The strongest players and their level" },
    { fr: "Une grande armurerie avec des présentoirs en or", en: "A big armory with golden stands" },
  ] },
  { version: "0.9.0", date: "2026-12-21", title: { fr: "Fer, acier et cristal", en: "Iron, steel and crystal" }, items: [
    { fr: "Haches, arcs, lances et marteaux du Titan", en: "Axes, bows, spears and Titan's hammers" },
  ] },
  { version: "0.8.0", date: "2026-12-21", title: { fr: "Jouer en ligne", en: "Online play" }, items: [
    { fr: "Le multijoueur marche partout, sans réglage", en: "Multiplayer works everywhere, with nothing to set up" },
    { fr: "Un sac pour changer d'arme", en: "A bag to switch weapons" },
    { fr: "Le même compte sur tous tes appareils", en: "The same account on all your devices" },
  ] },
  { version: "0.6.0", date: "2026-12-21", title: { fr: "Les équipes", en: "Teams" }, items: [
    { fr: "Rejoins une équipe avec un lien et combats à plusieurs", en: "Join a team with a link and fight together" },
    { fr: "Choisis ton niveau depuis l'accueil", en: "Pick your level from the hall" },
  ] },
  { version: "0.1.0", date: "2026-12-21", title: { fr: "La naissance du jeu", en: "The game is born" }, items: [
    { fr: "Un village, une Tour, des monstres et des Meebits, en français et en anglais", en: "A village, a Tower, monsters and Meebits, in French and English" },
    { fr: "Des boutiques où l'on entre, un arc et de l'équipement", en: "Shops you walk into, a bow and gear" },
    { fr: "Sur ordinateur, téléphone et tablette", en: "On computers, phones and tablets" },
  ] },
];

/** Is version `a` later than `b`? ("0.10.0" is later than "0.9.0") */
export function isLater(a: string, b: string): boolean {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}

/** What came out after the version last played here. */
export function newsSince(seen: string): Release[] {
  return RELEASES.filter((r) => isLater(r.version, seen));
}

/** CHANGELOG.md */
export function changelogMarkdown(): string {
  return `# What's new in Tower Monster\n\nWritten from \`src/game/changelog.ts\`; players see the same list in the game (☰ > What's new).\n\n${
    RELEASES.map((r) => `## ${r.version} · ${r.title.en}\n\n_${r.date}_\n\n${r.items.map((i) => `- ${i.en}`).join("\n")}\n`).join("\n")}`;
}
