# Tower Monster

Un jeu de combat dans une tour, avec des Meebits, en français et en anglais, à jouer seul ou en équipe.
Vite + TypeScript + Three.js dans le navigateur, et un petit serveur Node pour le multijoueur.
*A tower-fighting game with Meebits, in French and English, alone or as a team.*

![Tower Monster](public/og.jpg)

## Le jeu

- **Compte** : sur l'écran titre, choisis ton pseudo ou crée-en un. Chaque compte a sa partie, gardée
  sur l'ordinateur et (quand le serveur tourne) sur le serveur. Le bouton 👤 donne le **lien du compte**
  (et un QR code) : ouvert sur un téléphone ou un autre ordinateur, il reprend la même partie. La copie
  la plus récente gagne. Le bouton 👤 sert aussi à changer de compte.
- **Le village** : ton Meebit tombe du ciel à travers les nuages, à côté d'une grande tour carrée dont
  personne n'a vu le haut. Autour, des maisons, des villageois, et cinq boutiques où l'on entre en marchant.
  Dedans, le vendeur explique ce qu'il vend et les objets sont exposés : on s'approche et on appuie sur E.
  - **Armurerie** : épées, lance, hache, marteau, lame de cristal et **arc** (flèches de loin).
  - **Sorts** : boule de feu, givre, soin, éclair, tempête.
  - **Soins** : potions de vie et de mana, cœur de géant.
  - **Équipement** : gilet de protection, casque et bouclier (portés pour de vrai, ils réduisent les
    dégâts), bombes, bottes de course, trèfle porte-bonheur.
  - **Skins** : d'autres Meebits à porter (on commence avec le Meebit #2000).
- **La Tour** : fermée, on ne voit pas dehors. À l'accueil, la réceptionniste explique les règles et le
  grand portail violet emmène au niveau choisi (tous ceux déjà atteints). Chaque étage est plein de
  monstres ; quand ils sont tous battus, un portail vert mène au niveau suivant. Le portail bleu ramène
  à l'accueil (touche E). Tous les 5 niveaux, un Gardien ; derrière, un nouveau monde (Plaines, Cavernes,
  Volcan, Glacier, Néant) aux monstres plus forts. Si tu tombes, tu recommences le niveau ou tu
  retournes à l'accueil, sans rien perdre.
- **En équipe** : le bouton 👥 crée une équipe et donne un lien à envoyer. Dans le village, l'accueil et
  les boutiques, tout le monde se voit. Dans les niveaux, seulement ton équipe : vous combattez les mêmes
  monstres, et chaque monstre vaincu donne des pièces à tous. Le premier de l'équipe choisit le niveau.
- **Versions** : le numéro de version s'affiche sur l'écran de démarrage (il vient de `package.json`, à
  augmenter à chaque mise à jour). Quand une nouvelle version est en ligne, un bandeau propose de rafraîchir.

**Commandes** (touches physiques, pareil en AZERTY et QWERTY) :

| | |
|---|---|
| ZQSD / WASD, flèches | bouger (Maj : marcher) |
| Espace / C | sauter (esquive les coups) / s'accroupir (esquive les sorts) |
| J ou clic gauche | attaquer (avec l'arc : tirer) |
| K, F ou clic droit | lancer le sort (1-5 pour choisir) |
| R / T / B | potion de vie / de mana / bombe |
| E | acheter, parler, portail de l'accueil (portes et autres portails : automatiques) |
| souris | clic dans le jeu : la souris tourne la caméra (Échap pour la libérer) |
| molette, + / − | zoom, dans toutes les vues |
| V | vue : Classique, Derrière, Première personne, Dessus, Loin |

**Téléphone et tablette** : joystick à gauche, glisser à droite pour tourner, pincer pour zoomer, boutons
d'action à droite ; tout marche en même temps. Bouton ⛶ pour le plein écran.

## Lancer le jeu

```bash
npm install
npm run dev:mp     # le jeu + le serveur multijoueur : http://localhost:5173
npm run dev        # le jeu seul (sans multijoueur)
```

Pour jouer à plusieurs **sur le même Wi-Fi** : `npm run dev:mp -- --host`, puis ouvrir l'adresse
« Network » affichée sur les autres appareils.

## Mettre le jeu en ligne

Le serveur sert le jeu et le multijoueur sur un seul port. N'importe quel hébergeur Node fait l'affaire
(Render, Railway, Fly.io, un VPS…) :

```bash
npm install
SITE_URL=https://ton-domaine.example npm run build   # SITE_URL : pour l'image de partage
PORT=8787 npm start
```

Les comptes sont gardés dans `data/accounts.json` (ou le dossier `DATA_DIR`) : garde ce dossier entre
deux mises à jour. Chaque `npm run build` donne un nouveau numéro de build : les joueurs déjà connectés voient le bandeau
« Une nouvelle version du jeu est arrivée ! ».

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
                  multiplayer + net + remote (playing together), save (accounts), i18n (FR/EN texts), player, monsters, village, tower, ui, effects, voxel helpers
src/main.ts       boot
server/index.mjs  serves dist/ and relays players (WebSocket /ws)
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
