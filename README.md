# Tower Monster

A tower-fighting game with Meebits, in English and French, to play alone or as a team.
Vite + TypeScript + Three.js in the browser, online at https://tower.meebits.studio (part of https://meebits.studio).

![Tower Monster](public/og.jpg)

**[Play it](https://tower.meebits.studio)**, free, on a computer, phone or tablet. **[What's new](CHANGELOG.md)**

Kids imagined the game over the Christmas holidays, describing it out loud in French; Claude Code built it.

## The game

Your Meebit lands in Monster Village, gears up in its shops, then climbs a square tower whose top no one has
ever seen, one floor of monsters at a time.

### Places

- **Monster Village**: homes, villagers, six shops and three training rooms, all of which you walk into. It dresses up by
  the date (Christmas from 1 December to 6 January, `season.ts`); `?season=christmas` or `?season=none` tries one.
- **The Tower**: the violet portal of the reception leads to any level you have reached. A level is three
  square rooms one above the other, each harder: beat every monster and the bars lift on the stairs up to the next room (windows show the view getting higher), and in the last one a green
  portal opens to the next level. The blue one (E) goes back to the reception. Every 5 levels a Guardian is waiting in the last room,
  with its own big attacks (ground slam, charge, barrage) announced by a red shape on the ground. If you die, you lose nothing: the
  game says what beat you and how to beat it, and after three defeats in a row on a level it helps a little.
- **First steps**: a green arrow leads new players to the Tower, then to the armory; short tips come up when they are useful.
- **Levels** are picked on a map of the six planets, each with a button to go there, and shown as a planet and a number (`levels.ts`): Earth 1 to 10, the Moon 1 to 10, Mars 1 to 10, Saturn 1 to 10, the Sun 1 to 10, then the Meteorite 1 to 10. Beating Meteorite 10 ends the Tower for now ("the next planet is coming soon"). Each
  has its own theme: a name, colours, scenery and something in the air (`themes.ts`, drawn by `scenery.ts`).
- **The Moon**: after Earth's 10 levels, the portal flies you through a vortex (`space.ts`, `moon.ts`) to low gravity, space versions of
  everything you own that hit 3 times harder (`lunar.ts`), a base with the same shops, and a lunar Tower.
- **Mars**: beating the moon's last guardian (level 10) starts a film (`rocket.ts`): the Meebit walks into a rocket by
  itself, takes off, and lands in front of the Tower of Mars (`mars.ts`). Red ground, robots
  marked NASA, a little rain, the same shops, and a Martian look for everything (`martian.ts`, chosen by `look.ts`), 6 times stronger.
- **Saturn**: beating Mars 10 brings the aliens (`saucer.ts`): their flying saucer comes down in front of the Tower, they wave the Meebit into
  the beam, and fly it to Saturn (`saturn.ts`): golden clouds, floating islands, the great ring across the sky, the same shops, and an alien
  look for everything (`saturnian.ts`), 9 times stronger. They give a **whistle with antennas**, an object kept in the bag; it does nothing yet,
  and is meant to call them back later.
- **The Sun**: beating Saturn 10 brings a round metal platform with rings turning round it (`platform.ts`). It lifts the Meebit to the Sun
  (`sun.ts`): boiling yellow ground, rays of light, arches of fire, the same shops, a look of fire for everything (`solar.ts`), 12 times stronger.
  On landing, shards of fire whirl round the Meebit and leave the **Sun boots** on its feet, worn on the Sun from then on. The platform then flies off.
- **The Meteorite**: beating Sun 10 brings a giant meteorite (`impact.ts`): it strikes the Sun, the blast throws the Meebit higher than the Tower,
  the Sun bursts and the rock takes its place, then the Meebit falls onto it (`meteor.ts`): black and grey rock, streaks of lava, volcanoes, the
  same shops, a look of rock and lava for everything (`meteoric.ts`), 15 times stronger. The burning stone on the Sun plays the trip again.
- **The blue portal** outside on every planet but Earth leads to any planet already visited, through the vortex.
- **Races on Saturn's ring** (`ring.ts`, `racing.ts`): through the golden "Races" portal. Two laps on an ice track, on **rollers, a bike or a
  skateboard** (`rides.ts`), with obstacles to dodge or jump, surprises that appear in front of you, and
  rivals to push aside (E). Up to 8 players; everyone bets the same
  coins (0, 10, 25 or 50) and the winner takes it all. No server: the games agree on one clock before the start, so everyone leaves at the same instant and
  the first over the line wins on every screen (`raceRoom.ts`), on the same course (`race.ts`). Alone, three aliens are there to race. Friends online can be invited from wherever they are.
- **Training rooms**: archery, sword hall and spear hall. Weapons are lent; the glowing circle starts a 30-second
  challenge that pays a few coins and keeps your record.

### Shops

Goods are on display: walk up to read about one, press E to buy it, or talk to the shopkeeper for the whole list. The list starts
with the best buy for your coins (or the next one to save up for), and says how many coins are missing for the rest.

| Shop | What it sells |
|---|---|
| Armory | 21 weapons: swords, bows, spears, axes and Titan's hammers, up to crystal, then the Sword of the Earth and one weapon unlocked by each planet reached, 5% stronger than the one before. Upgraded up to three stars |
| Spells | 15 spells, four of them mixes of two others. Upgraded up to five stars |
| Healing | health and mana potions, giant's hearts (+20 max health, up to 200) |
| Gear | vest, helmet and shield (plain or crystal, really worn), running boots, lucky clover, bombs and nuclear bombs |
| Clothes | cap, beanie, t-shirt, summer shirt, sweater, shorts, ripped jeans, high-tops. They fit any Meebit (`clothes.ts`); armour under them still protects |
| Skins | other Meebits, of every type, from humans to dissected; the rarer, the dearer. Any number can be typed |

Skins and weapons have a rank, from Common to Divine. Meebit types come from the traits on meebits.app, compiled by
[find-the-meebits](https://github.com/shoheitanahara/find-the-meebits).

### Playing together

- **Everyone sees everyone** in the village, on the Moon, on Mars, on Saturn and its ring, on the Sun, on the Meteorite, in the reception and in the shops. On the floors, only your team: you
  fight the same monsters, and each one beaten pays everybody.
- **Teams**: the **Play together** button (top of the screen, key P, also first in the menu) is the one place for it: send an invitation link (a team is made by itself), press the button on a friend's card, or all type the same **team name**. Any
  number of players. Each account stays in its team on that device until it leaves.
- **Home screen** (`homeScene.ts`): the game itself runs behind the logo: the real village in its season, the last player's Meebit dancing with two others by the Tower door, monsters opposite, a slowly drifting camera. Poke a dancer to change its dance, or a monster to make it leap and spin. The still picture (`npm run title`) shows until the cast has loaded, for people who prefer less motion, and again on a device that runs it under 20 frames a second.
- **Avatars** (`faces.ts`): the face of the Meebit a player wears, drawn once by the offscreen renderer and kept on the device. It shows on the home screen, the account button, the team list, friends and the leaderboard (each score now carries its Meebit's number).
- **Difficulty report** (`journal.ts`): tries, wins and defeats per level, with the room and the monster, kept in this device's
  storage only and shown in ☰ > Settings > Difficulty report. Nothing is sent; "Copy the report" is how it reaches whoever tunes the game.
- **Levels** (`teamplay.ts`): nobody leads. The portal offers the level of the least advanced player online, so it counts for
  everyone, and the whole team goes up together, from room to room too. Helping a friend beyond your own level pays coins but doesn't unlock yours.
- **Friends**: walk up to someone and press E, or use a friend code. The list shows who is online and where, live.
- **Chat** (the chat button, or Enter): with your team and your friends online. The last 100 messages stay on the device.
- **Leaderboard** (☰ menu, or the board in the reception): the highest level each player has reached.
- **Safety**: only teammates can affect your fight, and only teammates and friends can write to you or invite you. Games prove
  to each other that they know the team's name or code; it is never sent.

### Your account

- **Accounts**: pick a nickname; several can share a device. The game is kept on the device and online, encrypted. The
  **account link** (☰ > your name) opens the same game anywhere, and copies are merged so nothing bought is lost.
- **My Meebits**: the skins you own; connect an Ethereum wallet (Reown AppKit: extensions, phone wallets or a QR code) to wear the Meebits it
  holds, and those delegated to it on delegate.xyz (v2 and v1). Read only: never a signature or a transaction. The public
  project ID is in `wallet.ts` (or `VITE_WALLET_CONNECT_PROJECT_ID`); new domains must be allowed in the Reown dashboard.
- **Dances**: 53, two different ones to win on each level, up to Mars level 6.
- **Play time**: an optional age per account. Under 18, the game stops for a 10-minute break after 15 to 60 minutes in one go
  (`playtime.ts`). A 4-digit parent code protects the setting; the age stays in the encrypted save.
- **Sound**: effects made in code, and WarpSound's *Meebits Turn On*, streamed from IPFS. Both can be turned off.

### Controls

Physical keys, the same on AZERTY and QWERTY:

| | |
|---|---|
| WASD / ZQSD, arrows | move (Shift: walk) |
| Space / C | jump (twice: double jump with a flip) / crouch (dodges spells; twice: a roll, spells miss all the way). A jump dodges a blow if you were on the ground for a moment before it |
| J or left click | attack (with a bow: shoot) |
| H | throw the spear, far (with a spear in hand) |
| K, F or right click | cast the spell (1-9 to pick one, L or a tap on the spell slot for the next) |
| R / T / B / N | health potion / mana potion / bomb / nuclear bomb |
| I (or the bag button, or tap the weapon slot) | bag: switch weapon or spell, drink a potion |
| E | buy, talk, the reception portal and the exit on a floor (other doors and portals: automatic) |
| G, Shift + 1-9 (or the dance button) | dance an unlocked dance |
| Enter or the chat button | chat with your team and friends |
| mouse | click in the game: the mouse turns the camera (Esc frees it) |
| wheel, + / − | zoom, in every view |
| V | view: Behind (default), Classic, First person (your hand and weapon in front of you), Top, Far |
| M or ☰ | menu: go to… (any place or planet you have reached), account, friends, team, leaderboard, monsters, My Meebits, controls, what's new, log out, and settings (view, music, sounds, language, full screen, play time) |

**Phones and tablets**: joystick on the left, drag on the right to turn, pinch to zoom, action buttons
on the right; all at the same time. Full screen is in ☰ > Settings (on iPhone: add the game to the home screen).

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

### Publishing a new version

1. Raise `version` in `package.json`. Once it is online, open games offer to update.
2. If players will notice the change, add it to `src/game/changelog.ts` (French and English) and run `npm test -- -u` to
   rewrite `CHANGELOG.md`. The game lists it in ☰ > What's new and a dot on the menu says so after an update.
3. Push to `main`.

### Good to know

The interface has one style, taken from the game's world: plain slabs in the soft colours of the village,
with gold edges (`src/style.css`), with
the Bungee font for big titles only. Its pictures are drawn as grids of letters in `art/icons.txt` and turned into blocks by
`npm run icons` (needs Playwright); the logo, the start screen's picture, the app icons and the share picture
are made by `npm run title` (`art/logo.ts`, `art/title-scene.js`, `art/share-scene.js`); the small signs inside texts come from `art/glyphs.txt` (`npm run glyphs`, needs
Python with fonttools). No emoji: add an icon instead.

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
src/game/game.ts  the game: places, combat, levels, saving
src/game/panels/  the windows: shops and bag, travel and level list, play together and leaderboard, account
src/style.css     every style, in one sheet: layout first, then the look
src/game/         catalog (balance), changelog (what's new), thumbs (item pictures), shopRoom (shop interiors), gear, clothes, touch (phone controls), merge (fewer draw calls),
                  multiplayer + net + relay + remote + teamplay (playing together), save + cloud (accounts), fullscreen, i18n (FR/EN texts), player, monsters, village, tower, ui, effects, voxel helpers
src/main.ts       boot
tests/            automatic tests, run before every build
public/motions    Bailey's motions from meebits-kit
```

Balance (prices, damage, kinds of monsters) is all in `src/game/catalog.ts`. The Tower is endless:
`TOUGHNESS` sets how strong monsters are on the first ten levels and grows steadily after them, `damageScale` does the same for
their blows and stops growing, and `helpAfter` is the helping hand after several defeats. `ROOMS`, `ROOM_HIT` and `monsterCount` (`monsters.ts`) set
how many rooms a level has, how hard each one hits and how full it is. Monsters, buildings and
weapons are original blocky models built in code; the only external art is the Meebits themselves.

## Rights

The meebits-kit code, Bailey's motions and the code ported from them are MIT
(`public/motions/LICENSE-meebits-kit.txt`). **The Meebit models and artwork are not**: they remain
under the [Meebits NFT License Terms](https://meebits.com/legal/license). Commercial use of a Meebit
requires owning it or a licence from its holder; public use is noncommercial only (no ads,
sponsorships, paid work, merch or monetized content). Check this for every Meebit the game shows.

The background music is WarpSound's album *Meebits Turn On* (the same tracks as meebit-world),
streamed from public IPFS gateways; it is not copied into this repository. Check that the game may play
it before any public release. The sound effects are original, made in code. 37 of the 53 dances are Mixamo clips (Adobe; royalty-free
inside a finished project), taken from didierkrux.com's packaging and converted to the meebits-kit motion
format by `scripts/convert-dances.mjs` (world-space rotation from the T-pose per bone, hips kept in
place, 10 seconds at most). The other 16 are our own, written as poses in `scripts/make-dances.mjs`.

## Checking on real devices

[CHECKLIST.md](CHECKLIST.md): sixteen steps to run on a real phone, tablet and computer after a big update (in English and French).
