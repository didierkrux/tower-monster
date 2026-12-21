# Tower Monster

Un jeu de combat dans une tour, avec des Meebits, en français et en anglais, à jouer seul ou en équipe.
Vite + TypeScript + Three.js dans le navigateur, en ligne sur https://tower-monster.vercel.app.
*A tower-fighting game with Meebits, in French and English, alone or as a team.*

![Tower Monster](public/og.jpg)

## Le jeu

- **Compte** : sur l'écran titre, choisis ton pseudo ou crée-en un. Chaque compte a sa partie, gardée
  sur l'appareil et en ligne (chiffrée). Le bouton 👤 donne le **lien du compte**
  (et un QR code) : ouvert sur un téléphone ou un autre ordinateur, il reprend la même partie. La copie
  la plus récente gagne. Le bouton 👤 sert aussi à changer de compte.
- **Le village** : ton Meebit tombe du ciel à travers les nuages, à côté d'une grande tour carrée dont
  personne n'a vu le haut. Autour, des maisons, des villageois, et cinq boutiques où l'on entre en marchant.
  Dedans, le vendeur explique ce qu'il vend et les objets sont exposés : on s'approche et on appuie sur E.
  - Chaque arme s'améliore jusqu'au **niveau 3**, chaque sort jusqu'au **niveau 5** (+30 % par niveau).
  - **Armurerie** (15 armes, rangées par allée sur des socles en or) : épées en bois et en fer, lame de cristal ; arc, lance, hache de guerre et
    marteau du Titan, chacun en version simple, en fer/acier et en cristal (qui brille).
  - **Sorts** (11) : boule de feu, givre, soin, éclair, tempête, téléportation, triple feu, bouclier
    magique, tornade, vol de vie, pluie de météores.
  - **Soins** : potions de vie et de mana, cœur de géant (+20 de vie, jusqu'à 200).
  - **Équipement** : gilet de protection, casque et bouclier (portés pour de vrai, ils réduisent les
    dégâts), bombes, bottes de course, trèfle porte-bonheur.
  - **Skins** : d'autres Meebits à porter (on commence avec le Meebit #2000).
  - **Salles d'entraînement**, dans deux maisons (panneau au-dessus de la porte) : **tir à l'arc** (cibles
    à différentes distances, dont deux qui bougent ; le centre vaut le plus) et **salle d'épée** (mannequins
    de paille). Un arc ou une épée est prêté si besoin. Le cercle lumineux lance un défi de 30 secondes, et
    le record est gardé.
- **La Tour** : fermée, on ne voit pas dehors. À l'accueil, la réceptionniste explique les règles et le
  grand portail violet emmène au niveau choisi (tous ceux déjà atteints). Chaque étage est plein de
  monstres ; quand ils sont tous battus, un portail vert mène au niveau suivant. Le portail bleu ramène
  à l'accueil (touche E). Tous les 5 niveaux, un Gardien ; derrière, un nouveau monde (Plaines, Cavernes,
  Volcan, Glacier, Néant) aux monstres plus forts. Si tu tombes, tu recommences le niveau ou tu
  retournes à l'accueil, sans rien perdre.
- **Danses** : après chaque niveau réussi, ton Meebit danse (4 danses : bras en l'air, disco, robot,
  toupie). Bouger ou attaquer arrête la danse.
- **Son** : bruitages pour les coups, l'arc, les sorts, les sauts, les pas, les pièces et les portails (faits
  par le jeu, sans fichiers), et la musique WarpSound en fond, lue depuis le site de WarpSound. Le menu ☰
  permet de couper la musique et les sons.
- **Amis** : chaque compte a un code ami. Menu ☰ > Amis : envoyer une demande, accepter, voir qui est en
  ligne et où, inviter dans son équipe.
- **En équipe** : le bouton 👥 crée une équipe et donne un lien à envoyer, ou permet de **taper le code**
  d'une équipe. 💬 ou Entrée : **chat** avec ton équipe. Dans le village, l'accueil et
  les boutiques, tout le monde se voit. Dans les niveaux, seulement ton équipe : vous combattez les mêmes
  monstres, et chaque monstre vaincu donne des pièces à tous. Le premier de l'équipe choisit le niveau.
- **Classement** (bouton 🏆, ou le grand panneau à l'accueil de la tour) : les joueurs les plus forts
  et le plus haut niveau atteint, partagé entre tous les joueurs.
- **Versions** : le numéro de version s'affiche sur l'écran de démarrage (il vient de `package.json`, à
  augmenter à chaque mise à jour). Quand une nouvelle version est en ligne, un bandeau propose de rafraîchir.

**Commandes** (touches physiques, pareil en AZERTY et QWERTY) :

| | |
|---|---|
| ZQSD / WASD, flèches | bouger (Maj : marcher) |
| Espace / C | sauter (deux fois : double saut avec salto) / s'accroupir (esquive les sorts) |
| J ou clic gauche | attaquer (avec l'arc : tirer) |
| K, F ou clic droit | lancer le sort (1-9 pour choisir, ou toucher la case du sort) |
| R / T / B | potion de vie / de mana / bombe |
| I (ou 🎒, ou toucher la case de l'arme) | inventaire : changer d'arme ou de sort, boire une potion |
| E | acheter, parler, portail de l'accueil (portes et autres portails : automatiques) |
| souris | clic dans le jeu : la souris tourne la caméra (Échap pour la libérer) |
| molette, + / − | zoom, dans toutes les vues |
| V | vue : Derrière (par défaut), Classique, Première personne, Dessus, Loin |
| Entrée ou 💬 | chat avec ton équipe |
| M ou ☰ | menu : compte, amis, équipe, classement, vue, zoom, plein écran, musique, sons, langue, commandes |

**Téléphone et tablette** : joystick à gauche, glisser à droite pour tourner, pincer pour zoomer, boutons
d'action à droite ; tout marche en même temps. Bouton ⛶ pour le plein écran.

## Lancer le jeu

```bash
npm install
npm run dev        # http://localhost:5173 (le multijoueur marche aussi en local)
npm run build      # vérification + version en ligne dans dist/
```

## En ligne : https://tower-monster.vercel.app

Le jeu est un site statique hébergé sur **Vercel** : chaque `git push` sur `main` le reconstruit et le
met en ligne, sans rien à configurer. Il n'y a **pas de serveur à faire tourner** :

- **Multijoueur** : les navigateurs se trouvent grâce à quelques relais publics Nostr (liste dans
  `src/game/net.ts`), puis se parlent directement (WebRTC, chiffré). Les relais ne voient que les
  présentations chiffrées, jamais la partie. Bibliothèque : [Trystero](https://github.com/dmotz/trystero).
- **Comptes sur plusieurs appareils** : la partie de chaque compte est gardée chiffrée sur ces mêmes
  relais (`src/game/cloud.ts`). Le lien du compte contient la seule clé qui permet de la lire et de la
  modifier.
- **Classement** (bouton 🏆, ou le grand panneau à l'accueil de la tour) : les joueurs les plus forts
  et le plus haut niveau atteint, partagé entre tous les joueurs.
- **Versions** : augmente `version` dans `package.json` à chaque mise à jour ; les joueurs voient le
  numéro sur l'écran de démarrage, et un bandeau leur propose de rafraîchir quand une nouvelle version
  est en ligne.
- **Image de partage** : `public/og.jpg`, avec l'adresse Vercel (ou `SITE_URL` pour une autre).

`npm run dev` utilise un monde et un classement séparés : les tests en local ne se mélangent jamais aux
vrais joueurs. Sur iPhone, l'appli ajoutée à l'écran d'accueil a sa propre mémoire : « J'ai déjà un
compte » sur l'écran de départ permet d'y coller le lien (ou de taper le code) du compte. Le jeu a besoin
d'iOS 15 ou plus récent.

Limites à connaître : la connexion directe passe presque partout, mais certains réseaux très fermés
(écoles, entreprises) peuvent la bloquer ; et si tous les relais publics de la liste tombaient, on
pourrait en mettre d'autres dans `net.ts`.

## Meebits integration

The Meebits integration ports [MeebCo/meebits-kit](https://github.com/MeebCo/meebits-kit)
(commit `6de1277`) from Blender to the web:

| meebits-kit (Blender) | here |
|---|---|
| `core.fetch` — GLB from `cdn.meebco.com/meebco-site/glb/<00000>.glb` | `src/meebits/loader.ts` (GLTFLoader + meshopt decoder; WebP textures) |
| `core.pose("ARMS_DOWN")`, feet on the floor | `src/meebits/rig.ts` `armsDownFrame()`, `src/meebits/meebit.ts` |
| `motion.body_type` — male / female / visitor from arm length | `MeebitRig.bodyType` |
| `motion.apply` — Bailey's 23 motions | `src/meebits/motions.ts` + `animator.ts`, sampled at runtime with cross-fades |
| `motions/*.json` | `public/motions/` (minified copies, MIT) |

### Where models come from

The browser loads `https://cdn.meebco.com/meebco-site/glb/<00000>.glb` directly (the CDN allows
any origin). To use a mirror instead, set `VITE_MEEBITS_CDN` (see `.env.example`).

## Using Meebits in game code

```ts
import { Meebit } from "./meebits";

const m = await Meebit.load(8506);   // standing arms down, feet at y = 0, facing +Z
scene.add(m.object);                 // move / rotate m.object, never m.model
await m.play("walk1");               // any of MOTION_NAMES; null = stand arms down
m.play("greet1", { fade: 0.3 });     // greet / present play once: check m.animator.finished

// every frame
m.update(dt);
```

Walks and runs are baked in place. Move the Meebit yourself at `motion.speed` (metres per second,
returned by `play()`) so its feet don't slide; `src/game/player.ts` does this.

## Layout

```
src/meebits/      the Meebits integration (engine-level, no game logic)
src/game/game.ts  the game: places, combat, levels, shops, saving
src/game/         catalog (balance), shopRoom (shop interiors), gear, touch (phone controls), merge (fewer draw calls),
                  multiplayer + net + remote (playing together, peer to peer), save + cloud (accounts), fullscreen, i18n (FR/EN texts), player, monsters, village, tower, ui, effects, voxel helpers
src/main.ts       boot
public/motions    Bailey's motions from meebits-kit
```

Balance (prices, damage, monsters per world) is all in `src/game/catalog.ts`. Monsters, buildings and
weapons are original blocky models built in code; the only external art is the Meebits themselves.

## Rights

The meebits-kit code, Bailey's motions and the code ported from them are MIT
(`public/motions/LICENSE-meebits-kit.txt`). **The Meebit models and artwork are not**: they remain
under the [Meebits NFT License Terms](https://meebits.com/legal/license). Commercial use of a Meebit
requires owning it or a licence from its holder; public use is noncommercial only (no ads,
sponsorships, paid work, merch or monetized content). Check this for every Meebit the game shows.

The background music is WarpSound's, streamed from where WarpSound hosts it (the tracks listed on
cdn.warpsound.ai); it is not copied into this repository. Check that the game may play it before any
public release. The dances and sound effects are original, made in code.
