# Meebits Game

Base project for a browser game starring Meebits: Vite + TypeScript + Three.js.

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
npm run dev        # http://localhost:5173/?token=8506
npm run build      # typecheck + production build in dist/
```

Controls in the demo scene: WASD / ZQSD (by physical key) or arrows to move, Shift to run,
E to greet. The box in the top left loads any token from 1 to 20000.

### Where models come from

In dev, the browser fetches `/meebits-cdn/<token>.glb` and Vite proxies it to the MeebCo CDN
(`vite.config.ts`), so CORS never gets in the way. For a deployed build, set `VITE_MEEBITS_CDN`
(see `.env.example`) to a URL that serves the same files with CORS allowed: the MeebCo CDN
directly if it allows your origin, or your own proxy / mirror.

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
src/meebits/   the Meebits integration (engine-level, no game logic)
src/game/      stage (renderer, lights, floor), input, player controller, game loop
src/main.ts    boot + HUD
public/motions Bailey's motions from meebits-kit
```

## Rights

The meebits-kit code, Bailey's motions and the code ported from them are MIT
(`public/motions/LICENSE-meebits-kit.txt`). **The Meebit models and artwork are not**: they remain
under the [Meebits NFT License Terms](https://meebits.com/legal/license). Commercial use of a Meebit
requires owning it or a licence from its holder; public use is noncommercial only (no ads,
sponsorships, paid work, merch or monetized content). Check this for every Meebit the game shows.
