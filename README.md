# Tower Monster

Un jeu de combat dans une tour, avec des Meebits, en français et en anglais. Vite + TypeScript + Three.js,
dans le navigateur. *A tower-fighting game with Meebits, in French and English.*

Ton Meebit tombe du ciel, à travers les nuages, à côté d'une grande tour carrée dont personne n'a vu le
haut. Autour, un village : des maisons d'habitants, des villageois, un puits, et quatre boutiques :
**Armurerie** (armes et améliorations), **Sorts**, **Soins** (potions, cœurs) et **Skins** (porter un autre
Meebit). Dans la Tour, qui est fermée (on ne voit pas dehors), l'accueil (avec des tables et des gens) explique les règles : chaque étage est
rempli de monstres, il faut tous les battre pour que le portail s'ouvre ; un portail doré ramène à l'accueil à tout moment. Tous les 5 niveaux, un Gardien garde la sortie
vers un nouveau monde (Plaines, Cavernes, Volcan, Glacier, Néant), où les monstres sont plus forts.
Chaque monstre rapporte des pièces à dépenser au village. La partie est sauvegardée dans le navigateur.

**Commandes** (touches physiques, pareil en AZERTY et QWERTY) :

| | |
|---|---|
| ZQSD / WASD, flèches | bouger (Maj : marcher) |
| Espace | sauter (on esquive les coups au corps à corps) |
| C ou Ctrl | s'accroupir (on esquive les sorts des sorciers) |
| J ou clic gauche | attaquer |
| K, F ou clic droit | lancer le sort (1-5 pour choisir) |
| R / T | potion de vie / de mana |
| E | acheter un objet exposé, parler (les portes et portails sont automatiques) |
| souris | clic dans le jeu : la souris tourne la caméra (Échap pour la libérer) |
| molette, + / − | zoomer / dézoomer, dans toutes les vues |
| V | changer de vue : Classique, Derrière, Première personne, Dessus, Loin |

**Sur téléphone et tablette** : joystick à gauche pour marcher (pousser un peu = marcher, à fond = courir),
glisser à droite pour tourner la caméra, pincer pour zoomer, et des boutons Attaque, Sort, Saut, Accroupi
et E. Tout marche en même temps (plusieurs doigts). On touche une case de sort ou de potion pour la
choisir / la boire. Le bouton ⛶ met en plein écran.

**Boutiques** : on entre en marchant dans la porte. Dedans, le vendeur est derrière son comptoir et les
objets sont exposés : on s'approche d'un objet et on appuie sur E pour l'acheter, l'équiper ou l'améliorer,
ou on parle au vendeur pour voir toute la liste. Les portes et les portails sont automatiques.

Le bouton FR/EN en haut à droite (ou sur l'écran titre) change la langue. Le logo est dans
`public/logo.jpg`.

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

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build in dist/
```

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
src/game/         catalog (balance), shopRoom (shop interiors), touch (phone controls), merge (fewer draw calls), i18n (FR/EN texts), player, monsters, village, tower, ui, effects, voxel helpers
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
