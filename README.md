# Tower Monster

A tower-fighting game with Meebits, in English and French, to play alone or as a team.
Vite + TypeScript + Three.js in the browser, online at https://tower.meebits.studio (part of https://meebits.studio).

![Tower Monster](public/og.jpg)

## The game

- **Account**: on the start screen, pick your nickname or make a new one. Each account has its own
  game, kept on the device and online (encrypted). The 👤 button gives the **account link** (and a QR
  code): opened on a phone or another computer, it picks up the same game. Copies are merged: nothing bought or unlocked on any device is lost. The 👤
  button also changes your nickname and switches accounts.
- **The village**: your Meebit falls from the sky through the clouds, next to a big square tower whose top
  no one has ever seen. Around it are homes, villagers, and six shops you walk into. Inside, the
  shopkeeper explains what they sell and the goods are on display: walk up and press E.
  - Every weapon upgrades up to **level 3** and every spell up to **level 5** (+30% a level).
  - **Armory** (16 weapons, in aisles on gold stands, ranked from Common to Divine): wooden and iron swords, crystal blade; bow, spear,
    war axe and Titan's hammer, each plain, iron/steel and crystal (which glows).
  - **Spells** (15, four of them mixes of two others): fireball, frost, heal, lightning, storm, blink, triple fire, magic shield, tornado,
    life drain, meteor shower.
  - **Healing**: health and mana potions, giant's heart (+20 max health, up to 200).
  - **Gear**: vest, helmet and shield (really worn; they cut damage), in plain or crystal, bombs, nuclear bombs, running boots, lucky clover.
  - **Clothes**: cap, beanie, t-shirt, summer shirt, sweater, shorts, ripped jeans, high-tops. They replace the Meebit's own
    layers and bend with its body, whichever Meebit it is (`clothes.ts`); armour under them still protects.
  - **Skins**: other Meebits to wear (you start as Meebit #2000): humans, pigs, elephants, robots, skeletons,
    visitors and dissected. Each type has a rank, from Common to Divine; the rarer, the more it costs; type any number to see its type and price.
    The list of types comes from the traits on meebits.app, compiled by
    [find-the-meebits](https://github.com/shoheitanahara/find-the-meebits).
  - **Training rooms**, in three homes, with a **spear hall** (dummies to stab, targets to throw at) (sign over the door): **archery** (targets at several distances, two
    of them moving; the centre scores most) and the **sword hall** (straw dummies). A bow or sword is lent
    if needed. The glowing circle starts a 30-second challenge, and your record is kept.
- **The Tower**: closed, you can't see outside. In the hall, the receptionist explains the rules and the
  big violet portal takes you to any level you have reached. Each floor is full of monsters; once they
  are all beaten, a green portal leads to the next level. The blue portal takes you back to the hall (E
  key). Every 5 levels there is a Guardian, and behind it a new world (Plains, Caves, Volcano, Glacier,
  Void) with stronger monsters. If you fall, you retry the level or go back to the hall, losing nothing.
- **My Meebits** (☰ menu, or the Skins shop): connect an Ethereum wallet and wear the Meebits it holds,
  plus those delegated to it on delegate.xyz (v2 and v1; whole vault, Meebits contract or single token).
  Wallets connect through Reown AppKit (WalletConnect): browser extensions, wallet apps on phones, or a QR
  code. The project ID is public and set in `src/game/wallet.ts` (or `VITE_WALLET_CONNECT_PROJECT_ID`); new
  domains must be allowed in the Reown dashboard.
  Read only: the game asks for the address, never for a signature or a transaction. The list is kept with
  the account, so it works on every device, and is checked again each time the game starts
  (`src/game/wallet.ts`).
- **Dances**: after each level you clear, your Meebit dances one of 12 dances (boogie, Gangnam style,
  macarena, shuffle, thriller, salsa, cancan...). Each level cleared unlocks a new one (and the Meebit
  dances it); dance any unlocked one with G (the next one) or Shift + 1 to 9, or from the bag.
  Moving or attacking stops the dance.
- **Seasons**: the village and the hall dress up by the date (Christmas from 1 December to 6 January, in
  `src/game/season.ts`). Add `?season=christmas` or `?season=none` to the address to try one.
- **Sound**: effects for blows, the bow, spells, jumps, footsteps, coins and portals (made by the game,
  no files), and WarpSound's album *Meebits Turn On* in the background, streamed from IPFS. The ☰ menu turns
  the music and the sounds off.
- **Play time**: an optional age per account (start screen, or ☰ menu > Settings > Play time; accounts without one are asked when they start). Under 18, the game
  stops for a 10-minute break after 15 to 60 minutes in one go, depending on the age
  (`src/game/playtime.ts`). A 4-digit parent code protects the setting. The age stays in the encrypted save.
- **Friends**: walk up to someone and press E to ask them; they can accept at once. Every account also has a friend
  code. ☰ menu > Friends & team: people playing now, requests, who is
  online and where (live), and join their team with one button (no permission needed between friends). The list is also kept on the device, in case a relay loses it.
  A friend this device hears nothing from is still reached through the relays, encrypted (`mailbox.ts`).
- **The moon**: once the tenth world is beaten, the hall's portal (or the green one of the last level) flies you through a
  pink and orange vortex to the moon (`space.ts`, `moon.ts`): low gravity, a base with
  the same six shops, and a lunar Tower with the levels from world 11 on.
- **Numbers**: walk up to a weapon to read its description, damage, speed, reach and push. Monsters show their
  name and health; the level picker lists who you will meet, and ☰ > 👾 Monsters explains each one.
- **Teams**: E next to a friend, or the button on their card, joins them. Or everyone types the same **team name** in ☰ > Friends & team (any number of players), or opens the team's link. Each account stays in its team
  on that device, even after closing the game, until it leaves.
  💬 or Enter: **chat** with your team and your friends online (☰ > Friends > 💬 Message too). In the village, the hall and the shops everyone sees everyone; on
  the floors, only your team: you fight the same monsters, and every monster beaten gives coins to all.
  Nobody leads (`teamplay.ts`): the hall's portal offers the level of the least advanced player online, so it counts for
  everyone, and a level's portal takes the whole team to the same next one. Everybody's level is shown under the coins
  (W2-3: world 2, level 3). Joining a friend beyond your own level gives coins, but doesn't unlock yours.
  Games prove to each other that they know the team's name or code (it is never sent), so
  only teammates can affect your fight, and only teammates and friends can write to you or invite you.
- **Leaderboard** (🏆 button, or the big board in the tower hall): the strongest players and the highest
  level each has reached, shared by all players.
- **Versions**: the version number shows on the start screen (from `package.json`; raise it with every
  update). When a new version is online, a banner offers to refresh.

**Controls** (physical keys, the same on AZERTY and QWERTY):

| | |
|---|---|
| WASD / ZQSD, arrows | move (Shift: walk) |
| Space / C | jump (twice: double jump with a flip) / crouch (dodges spells; twice: a roll, spells miss all the way). A jump dodges a blow if you were on the ground for a moment before it |
| J or left click | attack (with a bow: shoot) |
| H | throw the spear, far (with a spear in hand) |
| K, F or right click | cast the spell (1-9 to pick one, L or a tap on the spell slot for the next) |
| R / T / B / N | health potion / mana potion / bomb / nuclear bomb |
| I (or 🎒, or tap the weapon slot) | bag: switch weapon or spell, drink a potion |
| E | buy, talk, the hall portal and the exit on a floor (other doors and portals: automatic) |
| G, Shift + 1-9 (or 💃) | dance an unlocked dance |
| Enter or 💬 | chat with your team and friends |
| mouse | click in the game: the mouse turns the camera (Esc frees it) |
| wheel, + / − | zoom, in every view |
| V | view: Behind (default), Classic, First person (your hand and weapon in front of you), Top, Far |
| M or ☰ | menu: account, friends, team, leaderboard, monsters, My Meebits, controls, log out, and settings (view, music, sounds, language, full screen, play time) |

**Phones and tablets**: joystick on the left, drag on the right to turn, pinch to zoom, action buttons
on the right; all at the same time. ⛶ button for full screen (on iPhone: add the game to the home screen).

**Moving address**: the game used to live at tower-monster.vercel.app. That address now sends players
to tower.meebits.studio and takes the accounts and settings saved in the browser along (in the part of
the link after `#`, which is never sent to a server); the new address merges them in, keeping the newest
game of each account (`src/game/move.ts`).

## Running it

```bash
npm install
npm run dev        # http://localhost:5173 (multiplayer works locally too)
npm test           # automatic tests (saves, balance, walls, network)
npm run build      # checks + tests + the online build in dist/ (a failing test stops the deploy)
```

## Online: https://tower.meebits.studio

The game is a static site hosted on **Vercel**: every `git push` to `main` rebuilds and publishes it,
nothing to set up. There is **no server to run**:

- **Multiplayer**: browsers find each other through a few public Nostr relays (listed in
  `src/game/net.ts`), then talk directly (WebRTC, encrypted). The relays only see encrypted
  introductions. When two devices can't connect directly (firewall, VPN), the whole game between them goes
  through the relays instead, a few times a second (`src/game/relay.ts`): moves and monsters are readable there,
  chat and invitations are encrypted. Library: [Trystero](https://github.com/dmotz/trystero).
- **Accounts on several devices**: each account's game is kept encrypted on the same relays
  (`src/game/cloud.ts`). The account link holds the only key that can read and change it.
- **Leaderboard and friends**: also on the relays, signed with each account's key.
- **Share image**: `public/og.jpg`, with the Vercel address (or `SITE_URL` for another one).

`npm run dev` uses a separate world and leaderboard: local tests never mix with real players. On iPhone,
the app added to the home screen has its own storage: "I already have an account" on the start screen
lets you paste the account link (or type its code). The game needs iOS 15 or later.

Limits: through the relays, moves are a little less smooth than with a direct connection; and if every public relay in the list went down, others can be put in `net.ts`.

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

Balance (prices, damage, monsters per world) is all in `src/game/catalog.ts`. The Tower is endless: after
world 5 the monsters' health keeps growing slowly, and their blows stop growing, so a fully equipped player
always survives one hit. Monsters, buildings and
weapons are original blocky models built in code; the only external art is the Meebits themselves.

## Rights

The meebits-kit code, Bailey's motions and the code ported from them are MIT
(`public/motions/LICENSE-meebits-kit.txt`). **The Meebit models and artwork are not**: they remain
under the [Meebits NFT License Terms](https://meebits.com/legal/license). Commercial use of a Meebit
requires owning it or a licence from its holder; public use is noncommercial only (no ads,
sponsorships, paid work, merch or monetized content). Check this for every Meebit the game shows.

The background music is WarpSound's album *Meebits Turn On* (the same tracks as meebit-world),
streamed from public IPFS gateways; it is not copied into this repository. Check that the game may play
it before any public release. The sound effects are original, made in code. The 12 dances are Mixamo clips (Adobe; royalty-free
inside a finished project), taken from didierkrux.com's packaging and converted to the meebits-kit motion
format by `scripts/convert-dances.mjs` (world-space rotation from the T-pose per bone, hips kept in
place, 10 seconds at most).
