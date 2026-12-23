import { icon, iconUrl } from "./icons";
import { levelShort, levelTitle } from "./levels";
import { Group, MathUtils, Mesh, MeshBasicMaterial, Object3D, SphereGeometry, Timer, Vector3 } from "three";
import { checkToken, loadMotion, Meebit, MotionName } from "../meebits";
import type { Area, Interactable } from "./area";
import { ago } from "./ago";
import { controlsHtml } from "./controls";
import { floorIn } from "./proto";
import {
  skinPrice, DANCE_LIST, dancesFor, danceLevel, trainingCoins, wornArmor, difficulty, GEAR, WEAPON_MAX_LEVEL, ITEMS, GUARDIAN_EVERY, guardianMoves, helpAfter, LEVEL_STEP, floorId, heartPrice, MAX_HEARTS, SKINS, SPELL_KEYS, SPELL_MAX_LEVEL, blinkDistance, nextUnlocked, spellPower, SPELLS, SpellDef,
  spellDamage, stars, upgradeCost, WeaponDef, WEAPONS, weaponDamage, weaponTier, worldOf, levelOn, themeOf, monsterKinds, hasGuardian, MOON_FLOOR, MARS_FLOOR, LAST_FLOOR, END_FLOOR, floorsOn, planetOf, startPlanet, visitedPlanets, Planet, POWER, skinLabel, THROW_POWER, changeClothes, CLOTHES, ClothesDef
} from "./catalog";
import { Effects } from "./effects";
import { Input } from "./input";
import { meebitType, type Tier, TIER_COLOR, TYPE_COUNT, TYPE_TIER } from "./meebitTypes";
import { guardianOf, Monster, ROOMS, firstWinCoins, monsterCount, MonsterInfo, monsterInfo, monstersFor, topHit } from "./monsters";
import { keepIn, leap, reach, resolve } from "./physics";
import { Dance, Player } from "./player";
import QRCode from "qrcode";
import { addPlay, keepPlay, playSession, accountLink, currentAccount, importAccount, renameAccount, lastAccountId, loadSave, newSave, peekSkin, pullNewer, SaveData, uploadNow, useAccount, writeSave, onRemoteSave, loadFriends, saveFriends } from "./save";
import { ageNow, BREAK_MIN, breakLeft, clock, EXTRA_MIN, GRACE_SEC, LIMITS, limitOf, parseAge } from "./playtime";
import { HomeScene } from "./homeScene";
import { faceImg, fillFaces, meebitFace, setFaceMaker } from "./faces";
import { clearJournal, LevelReport, noteDeath, noteTry, noteWin, report } from "./journal";
import type { MonsterKind } from "./catalog";
import { placeOnScreen } from "./effects";
import { Stage } from "./stage";
import { look, setLook } from "./look";
import { drawFace, itemThumb, meebitThumb, monsterThumb } from "./thumbs";
import { buildFloor, buildLobby } from "./tower";
import { isLater, newsSince, RELEASES } from "./changelog";
import { getLang, onLangChange, t, tr, setMoney } from "./i18n";
import { buildGear } from "./gear";
import { isInstalled, isIOS, toggleFullscreen } from "./fullscreen";
import { knownSkin, lastSeen, Multiplayer } from "./multiplayer";
import { TouchControls } from "./touch";
import { audio } from "./audio";
import { HandView } from "./handview";
import { askAddress, readMeebits } from "./wallet";
import { buildTraining, TrainingKind } from "./training";
import { accountCode, Card, Slot, Ui } from "./ui";
import { lastRefund } from "./save";
import { findByCode, friendCode, getFriendLinks, getMyScore, getScores, savedScores, saveScores, type Score, mergeLinks, putScore, scoreId, withoutDoubles, setFriend, signingKey, sortFriends } from "./cloud";
import { cleanTeam, sameTeam } from "./identity";
import type { FriendState, FriendsView } from "./cloud";
import { box, keepMaterial } from "./voxel";
import { buildWeapon } from "./weapons";
import { buildShopRoom } from "./shopRoom";
import { DEATH_TIME, Soul } from "./dying";
import { currentSeason } from "./season";
import { baseShopDoor, buildMoon, MOON_SHOPS } from "./moon";
import { buildMars, MARS_SHOPS } from "./mars";
import { RocketFilm, RocketFlight } from "./rocket";
import { SpaceTrip } from "./space";
import { nextLevel, teamLevel } from "./teamplay";
import { buildVillage, LANDING, ShopKind, shopDoor, trainingDoor } from "./village";

/** Camera position relative to what it looks at: further out in the village, steeper in the tower. */
/** Each view: distance from the player and how steeply the camera looks down (radians). */
const VIEW_CFG: Record<View, { village: [number, number]; tower: [number, number] }> = {
  classic: { village: [15.4, 0.62], tower: [14.2, 0.88] },
  behind: { village: [8, 0.38], tower: [7, 0.42] },
  first: { village: [0, 0], tower: [0, 0] }, // the camera is in the head; see updateCamera
  top: { village: [20, 1.4], tower: [19, 1.4] },
  far: { village: [28, 0.66], tower: [24, 0.9] },
};
/** as low as the camera goes: just above the ground */
const LOW_PITCH = 0.08;
const OUTDOORS = ["village", "moon", "mars"];
/** How close the camera starts behind a player who has just come out of a door. */
const DOORWAY_DIST = 3;
const FALL_CFG: [number, number] = [15, 0.2];
/** Looking at the body, and at the soul above it. */
const DEATH_CFG: [number, number] = [7.5, 0.62];
/** Trying something on: close, at eye level. */
const TRY_CFG: [number, number] = [5, 0.16];
/** Camera round the player after landing: off to one side, so the tower doesn't fill the view. */
const LANDING_CAM_YAW = -0.75;
const FALL_HEIGHT = 45;
const PRELOAD: MotionName[] = ["idle1", "idle3", "idle5", "run1", "walk1"];
const DEFAULT_TOKEN = SKINS[0].token;

export type View = "classic" | "behind" | "first" | "top" | "far";
const VIEWS: View[] = ["classic", "behind", "first", "top", "far"];
/** v2: everyone starts once in the view from behind (the new default), then their choice is kept. */
const _guide = new Vector3();
const VIEW_KEY = "tower-monster-view-v2";
const RELOAD_KEY = "tower-monster-reloaded-for";
/** The version last played here, to say what came since. */
const NEWS_KEY = "tower-monster-news-seen";
function loadView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY) as View | null;
    return v && VIEWS.includes(v) ? v : "behind";
  } catch {
    return "behind";
  }
}

/** For a projectile whose shape is what it carries. */
const NOTHING = keepMaterial(new MeshBasicMaterial({ visible: false }));

interface Projectile {
  mesh: Mesh;
  vel: Vector3;
  damage: number;
  fromPlayer: boolean;
  pierce: boolean;
  slow: number;
  color: number;
  life: number;
  hit: Set<Monster>;
  /** the monster that shot it */
  by?: Monster | null;
  /** a teammate's monster's shot, shown here but harmless */
  visual?: boolean;
  /** share of the damage that heals the player (Life drain) */
  lifesteal?: number;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

/** share of the health and mana given back when a room is beaten */
const ROOM_HEAL = 0.4;

export class Game {
  readonly stage: Stage;
  readonly input: Input;
  readonly ui = new Ui();
  readonly effects: Effects;
  save: SaveData = newSave();
  playerName = "";
  private readonly nameTag = document.createElement("div");
  player!: Player;
  area: Area | null = null;
  monsters: Monster[] = [];

  private projectiles: Projectile[] = [];
  private mode: "title" | "play" | "busy" = "title";
  private cooldowns: Record<string, number> = {};
  /** the floor being fought on, when in a floor */
  private floor = 0;
  private cleared = false;
  readonly mp: Multiplayer;
  /** seconds since dying */
  private deadFor = 0;
  private soul: Soul | null = null;
  private readonly timer = new Timer();
  private readonly camLook = new Vector3();
  /** camera position round the player (radians, 0 = on the +Z side), steered by the mouse */
  private camYaw = LANDING_CAM_YAW;
  private camDist = FALL_CFG[0];
  private camPitch = FALL_CFG[1];
  /** the player's own tilt (mouse up/down) and zoom (wheel) on top of the view */
  private pitchAdjust = 0;
  /** how far the view tilts up from the player, towards the top of the Tower */
  private lookUp = 0;
  private zoom = 1;
  /** looking up/down in first person */
  private fpsPitch = 0;
  private mouseIdle = 0;
  /** zoom steps asked for with the on-screen buttons */
  /** portals only fire once the player has stepped out of every portal */
  private portalArmed = true;
  private readonly lookShift = new Vector3();
  view: View = loadView();

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.hand = new HandView(this.stage.scene);
    this.input = new Input(window, canvas);
    this.effects = new Effects(this.stage.scene, this.stage.camera, this.ui.layer);
    this.stage.camera.position.set(0, 20, 40);
    this.stage.camera.lookAt(0, 10, 0);
    this.setArea(buildVillage({ openShop: () => {}, enterTower: () => {} })); // scenery behind the title
    // The home screen is this village, alive (the still picture for people who prefer less motion).
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const last = lastAccountId();
      this.homeScene = new HomeScene(this.stage, (last && peekSkin(last)) || DEFAULT_TOKEN, () => this.ui.liveHome(true), () => (this.ui.liveHome(false), (this.homeScene = null)));
    }
    this.stage.renderer.setAnimationLoop((t) => this.tick(t));
    this.ui.applyLanguage();
    this.ui.onViewButton(() => (this.cycleView(), this.settingLabels()));
    this.ui.onMenu(() => {
      if (this.mode !== "play") return false;
      this.mode = "busy";
      this.input.reset();
      this.settingLabels();
      return true;
    }, () => {
      this.mode = "play";
      this.input.reset();
      if (this.signsStale) this.languageChanged();
    });
    this.ui.onHelpButton(() => void this.showHelp());
    this.ui.onWalletButton(() => void this.openWallet());
    this.ui.onFriendsButton(() => void this.openFriends());
    this.ui.onAccountButton(() => void this.switchAccount());
    setFaceMaker(drawFace);
    this.mp = new Multiplayer(this);
    this.ui.onSoundButtons(() => (audio.setMusic(!audio.musicOn), this.settingLabels()), () => (audio.setSfx(!audio.sfxOn), this.settingLabels()));
    this.openChat = this.ui.onChat((text) => {
      if (!this.mp.canChat) {
        this.ui.toast(t("chat.nobody"), "", 2.5);
        return;
      }
      this.mp.sendChat(text, this.playerName);
      this.ui.chatLine(this.playerName, text, true);
    }, () => this.mode === "play" && document.body.classList.contains("can-chat"));
    // The chat button shows when someone can read it: a teammate, or a friend online.
    // (or to read the history kept on this device).
    setInterval(() => document.body.classList.toggle("can-chat", !!this.player && (this.mp.canChat || this.ui.hasChatHistory)), 1000);
    setInterval(() => this.ui.setTeamCount(this.mp.net.members.length), 1000);
    // Sound may only start after the player touches, clicks or presses a key.
    const unlock = () => audio.unlock();
    for (const ev of ["pointerdown", "keydown", "touchend"]) window.addEventListener(ev, unlock, { once: true, capture: true });
    document.addEventListener("visibilitychange", () => audio.pauseForHidden(document.hidden));
    // A newer version online? Check now and then (the server also says so when we connect).
    const check = () => void fetch(`${import.meta.env.BASE_URL}version.json`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null)).then((v) => v && this.checkVersion(String(v.id), v.title)).catch(() => {});
    setTimeout(check, 15_000);
    setInterval(check, 120_000);
    this.nameTag.className = "nametag me";
    this.ui.layer.appendChild(this.nameTag);
    new TouchControls(this.input);
    this.ui.onPromptTap(() => this.input.tap("KeyE"));
    // Tapping the weapon opens the bag (to switch weapons); other slots act like their key.
    this.ui.onSlotTap((key) => (key === "J" ? this.openInventory() : key === "K" ? this.nextSpell() : this.input.tap(`Key${key}`)));
    this.ui.onInventoryButton(() => this.openInventory());
    this.ui.onLeaderboardButton(() => void this.showLeaderboard());
    document.getElementById("btn-news")!.onclick = () => void this.showNews();
    document.getElementById("btn-travel")!.onclick = () => this.openTravel();
    document.getElementById("btn-monsters")!.onclick = () => this.showMonsters();
    document.getElementById("btn-time")!.onclick = () => void this.openPlayTime();
    document.getElementById("btn-report")!.onclick = () => this.showReport();
    document.getElementById("btn-logout")!.onclick = () => void this.logOut();
    this.ui.onFullscreenButton(() => void this.fullscreen());
    if (isInstalled()) document.body.classList.add("installed"); // home-screen app: already full screen
    onLangChange(() => this.languageChanged());
  }

  /** the cast of the home screen, until the game starts */
  private homeScene: HomeScene | null = null;
  private signsStale = false;

  /** Redraw text: the HTML at once, and signs by rebuilding the village or hall around the player. */
  private languageChanged(): void {
    this.ui.applyLanguage();
    this.settingLabels();
    this.signsStale = this.mode === "busy"; // the menu is open: the signs follow when it closes
    const area = this.area;
    if (!area || area.kind === "floor" || this.mode === "busy") return;
    const p = this.player;
    const keep = p ? { at: p.position.clone(), yaw: p.yaw } : null;
    const fresh = this.mode === "title"
      ? buildVillage({ openShop: () => {}, enterTower: () => {} })
      : area.kind === "village" ? this.makeVillage() : area.kind === "moon" ? this.makeMoon() : area.kind === "mars" ? this.makeMars() : area.kind === "shop" ? this.makeShopRoom(this.shopKind)
      : area.kind === "training" ? this.makeTraining(this.trainingKind) : this.makeLobby();
    this.setArea(fresh);
    if (p && keep) {
      p.position.copy(keep.at);
      p.yaw = keep.yaw;
      this.camLook.copy(keep.at);
    }
  }

  get maxHp(): number {
    return 100 + 20 * Math.min(this.save.hearts, MAX_HEARTS);
  }

  // ---- Start ---------------------------------------------------------------

  async boot(): Promise<void> {
    // The logo shows "loading" while the player's Meebit downloads, then the buttons.
    // Preload the Meebit of whoever played last; then pick (or create) the account.
    const last = lastAccountId();
    const firstSkin = last ? loadSave(last).skin : DEFAULT_TOKEN;
    const preload = this.loadMeebit(firstSkin);
    await Promise.race([preload.catch(() => undefined), new Promise((r) => setTimeout(r, 6000))]); // slow or down: accounts first
    // An account link (?account=...) opens that account straight away, on any device.
    const url = new URL(location.href);
    const token = url.searchParams.get("account");
    let id: string | null = null;
    if (token) {
      id = await importAccount(token);
      url.searchParams.delete("account");
      history.replaceState(null, "", url);
      if (!id) this.ui.toast(t("acc.linkBad"), t("acc.linkBad.sub"), 4);
    }
    if (!id) {
      id = await this.ui.chooseAccount();
      await pullNewer(id); // played on another device since? take the newer game
    }
    useAccount(id);
    void uploadNow(); // keep the account findable from other devices (older accounts were never online)
    this.save = loadSave();
    onRemoteSave((save, name) => this.takeRemoteSave(save, name));
    const refund = lastRefund; // coins given back for weapon levels above the new maximum
    writeSave(this.save);
    this.playerName = currentAccount()?.name ?? "";
    if (currentAccount()) this.ui.loadChat(currentAccount()!.id);
    void this.publishScore(); // only now: the game and the nickname are loaded
    const accToken = currentAccount()?.token;
    if (accToken) {
      this.myId = await scoreId(accToken);
      this.knownFriends();
      const key = await signingKey(accToken);
      this.mp.net.setIdentity(key);
      this.mp.openMail(key);
      // Friend requests that arrived while away (and every minute after).
      setTimeout(() => void this.checkFriendRequests(), 2000);
      setInterval(() => void this.checkFriendRequests(), 60_000);
    }
    this.ui.setPlayerName(this.playerName, this.save.skin);
    this.mp.start(this.playerName);
    if (this.save.skin !== firstSkin) void preload.then((m) => m.dispose(), () => {});
    const meebit = await this.firstMeebit(this.save.skin === firstSkin ? preload : this.loadMeebit(this.save.skin));
    this.ui.hideTitle();
    this.homeScene?.dispose();
    this.homeScene = null;

    const weapon = WEAPONS.find((w) => w.id === this.save.weapon) ?? WEAPONS[0];
    this.player = new Player(meebit, weapon, {
      onSwing: () => this.swingHits(),
      onCast: () => this.releaseSpell(),
      onLand: () => this.landed(),
      onJumpLand: () => (audio.play("land", 0.7), this.effects.burst(this.player.position.clone().setY(0.05), 0xd9c49a, 6, 1.5, 0.1)),
    });
    this.skinShown = this.save.skin;
    this.player.setGear(this.dressed());
    this.player.hp = this.maxHp;
    // Meebits bought, sold or delegated since last time.
    if (this.save.wallet) void this.refreshWallet(this.save.wallet.address).catch(() => {});
    // Back on the planet you were up to: from the sky, or in the rocket on Mars.
    const start = startPlanet(this.unlockedFloors(), this.save);
    this.stage.scene.add(meebit.object);
    if (start !== "mars") {
      this.setArea(start === "moon" ? this.makeMoon() : this.makeVillage());
      if (start === "earth") this.player.place(LANDING, 0);
      this.camYaw = start === "moon" ? 0.2 : 0;
      this.player.dropFrom(start === "moon" ? 38 : FALL_HEIGHT);
      this.camLook.copy(this.player.position);
    }
    this.ui.showHud(true);
    this.mouseHintUntil = performance.now() + 12000;
    this.pendingRefund = refund; // shown after the landing, so the welcome message doesn't cover it
    this.input.lockOnClick = true;
    this.mode = "play";
    if (start === "mars") void this.landOnMars();
    this.checkPlayTime(0);
    let lastTick = performance.now();
    setInterval(() => {
      const now = performance.now(), sec = Math.min(2, (now - lastTick) / 1000);
      lastTick = now;
      this.checkPlayTime(document.visibilityState === "visible" ? sec : 0);
    }, 1000);
  }

  // ---- Play time (under 18) ------------------------------------------------------

  /** the time is up: a break */
  private timeUp = false;
  /** seconds counted but not written yet */
  private playedSec = 0;
  private lastFight = -Infinity;
  private leftBefore = Infinity;

  /** Every second: count the time, warn, and stop the game for the break. */
  private checkPlayTime(sec: number): void {
    const now = Date.now(), limit = limitOf(this.save.guard, now);
    const badge = document.getElementById("playtime")!;
    badge.classList.toggle("hidden", limit === null);
    if (limit === null) {
      this.playedSec = 0;
      this.leftBefore = Infinity;
      if (this.timeUp) this.endBreak();
      return;
    }
    if (!this.timeUp) {
      this.playedSec += sec;
      if (this.playedSec >= 5) {
        addPlay(this.playedSec);
        this.playedSec = 0;
      }
    }
    const s = playSession();
    const left = limit + s.extra - s.sec - this.playedSec;
    badge.innerHTML = `${icon("hourglass")}${clock(left)}`;
    badge.classList.toggle("low", left < 300);

    if (left > 0) {
      if (this.timeUp) this.endBreak();
      const mark = [1, 5, 10].find((m) => left <= m * 60 && this.leftBefore > m * 60);
      if (mark && this.leftBefore !== Infinity) this.ui.toast(t("pt.warn", { n: mark }), t("pt.warn.sub"), 4);
      this.leftBefore = left;
      return;
    }
    if (this.timeUp) return this.ui.breakClock(clock(breakLeft(s, now)));
    // In the middle of a fight: a few minutes to finish it, then a moment to enjoy the victory.
    if (this.area?.kind === "floor" && !this.cleared && !this.player.dead) this.lastFight = performance.now();
    if (left > -GRACE_SEC && performance.now() - this.lastFight < 8000) {
      if (this.leftBefore > 0) this.ui.toast(t("pt.finish"), t("pt.finish.sub"), 5);
      this.leftBefore = left;
      return;
    }
    this.startBreak();
  }

  private startBreak(): void {
    this.timeUp = true;
    if (this.playedSec > 0) addPlay(this.playedSec);
    this.playedSec = 0;
    keepPlay();
    void uploadNow();
    this.input.reset();
    if (this.area?.kind === "floor" && !this.player.dead) this.goOut();
    this.ui.showBreak(clock(breakLeft(playSession(), Date.now())), !!this.save.guard?.code, (code) => {
      if (code !== this.save.guard?.code) return false;
      this.addTime();
      return true;
    });
  }

  private endBreak(): void {
    this.timeUp = false;
    this.leftBefore = Infinity;
    this.lastFight = -Infinity;
    this.ui.hideBreak();
    this.input.reset();
  }

  /** A parent gives more time, counted from now even when the grace time was used. */
  private addTime(): void {
    const s = playSession(), limit = limitOf(this.save.guard, Date.now()) ?? 0;
    addPlay(this.playedSec, EXTRA_MIN * 60 + Math.max(0, Math.ceil(s.sec + this.playedSec - limit - s.extra)));
    this.playedSec = 0;
    this.leftBefore = Infinity;
    keepPlay();
    this.checkPlayTime(0);
  }

  /** ☰ > Log out: back to the account list. The game is saved; its latest state goes online first. */
  private async logOut(): Promise<void> {
    if (this.mode !== "play" || this.ui.isPanelOpen) return;
    this.mode = "busy";
    const c = await this.ui.dialog(t("out.ask", { name: this.playerName }), [t("out.text")], [t("menu.logout"), t("acc.no")], undefined, "", { careful: true });
    if (c === 0) {
      this.ui.loading(t("out.saving"));
      writeSave(this.save);
      keepPlay();
      await Promise.race([uploadNow(), new Promise((r) => setTimeout(r, 2500))]); // no answer: it is saved here anyway
      location.href = location.pathname;
      return;
    }
    this.mode = "play";
    this.input.reset();
  }

  /** ☰ > Play time: the age, the parent code, more time. */
  private async openPlayTime(): Promise<void> {
    if (this.mode !== "play" || this.ui.isPanelOpen) return;
    this.mode = "busy";
    const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
    const field = (label: string, attrs: string) => `<label>${esc(label)}<input ${attrs} inputmode="numeric" autocomplete="off"></label>`;
    let error = "";
    const err = () => (error ? `<p class="error">${esc(error)}</p>` : "");
    const done = () => {
      this.mode = "play";
      this.input.reset();
      this.checkPlayTime(0);
    };
    while (this.save.guard?.code) {
      const c = await this.ui.dialog(t("pt.button"), [], [t("pt.ok"), t("team.close")], undefined,
        `<form class="pt-form" onsubmit="return false">${field(t("pt.codeAsk"), 'data-enter="0" type="password" maxlength="4"')}</form>${err()}`);
      if (c !== 0) return done();
      if (this.ui.dialogValue === this.save.guard.code) break;
      error = t("pt.codeBad");
    }
    error = "";
    let typed: string[] | null = null;
    for (;;) {
      const g = this.save.guard, now = Date.now(), limit = limitOf(g, now), s = playSession();
      const [age, code] = typed ?? [String(ageNow(g, now) ?? ""), g?.code ?? ""];
      const buttons = [t("pt.save"), ...(limit !== null ? [t("pt.more", { n: EXTRA_MIN })] : []), t("team.close")];
      const table = LIMITS.map((l) => `<span>${esc(t("pt.under", { a: l.under }))} <b>${l.min} min</b></span>`).join("");
      const c = await this.ui.dialog(t("pt.button"), [t("pt.intro", { b: BREAK_MIN }),
        limit === null ? t("pt.none") : t("pt.now", { n: limit / 60, left: clock(limit + s.extra - s.sec) })], buttons, undefined,
        `<div class="pt-table">${table}</div><form class="pt-form" onsubmit="return false">
          ${field(t("pt.ageLabel"), `data-enter="0" type="number" min="1" max="120" value="${esc(age)}"`)}
          ${field(t("pt.codeLabel"), `data-enter="0" type="text" maxlength="4" value="${esc(code)}"`)}</form>
          <p class="pt-why">${esc(t("pt.codeWhy"))}</p>${err()}`);
      if (c === buttons.length - 1) return done();
      if (c === 1) {
        this.addTime();
        return done();
      }
      typed = this.ui.dialogValues;
      const newAge = parseAge(typed[0]), newCode = typed[1].trim();
      if (newAge === "bad") error = t("pt.ageBad");
      else if (newCode && !/^\d{4}$/.test(newCode)) error = t("pt.codeFormat");
      else {
        // The same age saved again keeps its date, so birthdays aren't pushed back.
        const same = g && newAge === ageNow(g, now) && newCode === (g.code ?? "");
        if (!same) this.save.guard = { age: newAge, at: now, ...(newCode ? { code: newCode } : {}) };
        writeSave(this.save);
        this.leftBefore = Infinity;
        this.ui.toast(t("pt.saved"), "", 2.5);
        return done();
      }
    }
  }

  /** The Meebit to start with; if the Meebits server doesn't answer, offer to try again. */
  private async firstMeebit(job: Promise<Meebit>): Promise<Meebit> {
    for (;;) {
      let late = false;
      const slow = new Promise<never>((_, no) => setTimeout(() => ((late = true), no(new Error("too slow"))), 45_000));
      slow.catch(() => {});
      try {
        return await Promise.race([job, slow]);
      } catch (e) {
        console.warn("Could not start:", e);
        if (late) void job.then((m) => m.dispose(), () => {});
        await this.ui.startFailed();
        job = this.loadMeebit(this.save.skin);
      }
    }
  }

  /** The full-screen button. On iPhone (no full screen for web pages) explain how to install the game. */
  private async fullscreen(): Promise<void> {
    if (await toggleFullscreen()) return;
    if (this.mode !== "play" && this.mode !== "title") return;
    const was = this.mode;
    this.mode = "busy";
    const steps = isIOS()
      ? [t("fs.ios1"), t("fs.ios2"), t("fs.ios3"), t("fs.iosAccount")]
      : [t("fs.other")];
    await this.ui.dialog(t("fs.title"), steps, ["OK"]);
    this.mode = was;
    this.input.reset();
  }

  /** The account button: the link to carry on on another device, or switch account. */
  private async switchAccount(): Promise<void> {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    writeSave(this.save);
    const acc = currentAccount(), link = acc?.token ? accountLink(acc) : "";
    // The window opens at once; the QR code and the news from the relays come into it when ready.
    const html = link
      ? `<p class="link">${link.replace(/[&<>"]/g, "")}</p><div class="qr-box"><img class="qr" id="acc-qr" alt="QR" hidden /></div>
         <p class="code-label">${t("acc.codeLabel")}</p><p class="code">${accountCode(acc!.token!)}</p><p id="acc-state" class="acc-state">${t("acc.saving")}</p>`
      : "";
    void uploadNow().then((ok) => {
      const el = document.getElementById("acc-state");
      if (el) el.textContent = t(ok ? "acc.saved" : "acc.linkOffline");
    });
    if (link) {
      void QRCode.toDataURL(link, { margin: 1, width: 220 }).then((src) => {
        const img = document.getElementById("acc-qr") as HTMLImageElement | null;
        if (img) [img.src, img.hidden] = [src, false];
      }).catch(() => {});
    }
    const c = await this.ui.dialog(t("acc.menuTitle", { name: this.playerName }),
      [link ? t("acc.linkText") : t("acc.linkOffline"), t("acc.linkSecret")],
      link ? [t("team.copy"), t("acc.rename"), t("team.close")] : [t("acc.rename"), t("team.close")], undefined, html);
    const choice = link ? c : c + 1;
    if (choice === 0) {
      await navigator.clipboard?.writeText(link).catch(() => {});
      this.ui.toast(t("team.copied"), "", 2);
    } else if (choice === 1) {
      await this.renameMe();
    }
    this.mode = "play";
    this.input.reset();
  }

  // ---- The player's own Meebits (wallet) ---------------------------------------

  /** Put on Meebit `token` (already owned). */
  private wear(token: number): void {
    this.save.skin = this.skinShown = token;
    this.ui.setPlayerName(this.playerName, token);
    void this.publishScore(); // the new face, for the leaderboard and friends
    writeSave(this.save);
    void this.showSkin(token);
  }

  /** Turn into this Meebit; false when it can't be shown. */
  private showSkin(token: number): Promise<boolean> {
    this.ui.loading(t("loading.skin", { n: token }));
    const turn = ++this.wearing;
    return this.loadMeebit(token).then((m) => {
      if (turn !== this.wearing) {
        m.dispose(); // another one was picked meanwhile
        return false;
      }
      this.stage.scene.add(m.object);
      this.player.setMeebit(m);
      return true;
    }).catch(() => {
      if (turn === this.wearing) this.ui.toast(t("skin.failed"), "", 3);
      return false;
    }).finally(() => {
      if (turn === this.wearing) this.ui.loading(null);
    });
  }
  /** counts skin changes, so the last one picked wins whatever order they load in */
  private wearing = 0;
  private skinShown = 0;

  private walletTokens(): number[] {
    const w = this.save.wallet;
    return w ? [...w.own, ...w.delegated] : [];
  }

  /** Read the wallet's Meebits again; a borrowed look that left the wallet goes back too. */
  private async refreshWallet(address: string): Promise<void> {
    this.save.wallet = await readMeebits(address);
    writeSave(this.save);
    this.checkSkin();
  }

  private checkSkin(): void {
    const s = this.save;
    if (!s.skins.includes(s.skin) && !this.walletTokens().includes(s.skin)) this.wear(s.skins[0] ?? DEFAULT_TOKEN);
  }

  /** ☰ → My Meebits: connect a wallet, then wear the Meebits it holds or has delegated to it. */
  async openWallet(): Promise<void> {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    const s = this.save;
    const again = (job: () => unknown) => () => {
      this.ui.closePanel(true);
      this.mode = "busy";
      void Promise.resolve(job()).then(() => {
        this.mode = "play";
        return this.openWallet();
      });
    };
    // The skins bought in the game first, then the wallet's Meebits, then the wallet itself.
    const cards = (): Card[] => {
      const w = s.wallet, theirs = w ? [...w.own, ...w.delegated] : [];
      const all = [...new Set([s.skin, ...s.skins, ...theirs])];
      const list = all.slice(0, 60).map((token, i): Card => ({
        title: `${t(skinLabel(token))} #${token}`, icon: "#f0b040", image: i < 12 ? meebitThumb(token) : undefined,
        badge: s.skin === token ? t("shop.worn") : w?.delegated.includes(token) ? t("wal.delegated") : undefined,
        actions: [{ label: s.skin === token ? t("shop.worn") : t("shop.wear"), primary: true, disabled: s.skin === token, onClick: () => this.wear(token) }],
      }));
      if (theirs.length > 12) {
        list.unshift({ title: t("wal.pick"), desc: t("wal.pick.desc", { n: theirs.length }), input: { placeholder: t("shop.number"), min: 1, max: 20000 },
          actions: [{ label: t("shop.wear"), primary: true, onClick: (v) => {
            const n = Number(v);
            if (all.includes(n)) this.wear(n);
            else this.ui.toast(t("wal.notYours", { n: v || "?" }), "", 2.5);
          } }] });
      }
      list.push({ title: t("wal.more"), desc: t("wal.more.desc"), thumb: iconUrl("shop"), icon: "#4a9aff", actions: [{ label: t("go.go"), onClick: () => {
        this.ui.closePanel();
        this.enterShop("skins");
      } }] });
      if (!w) {
        list.push({ title: t("wal.wallet"), desc: t("wal.intro"), thumb: iconUrl("wallet"), icon: "#f0b040", actions: [{ label: t("wal.connect"), onClick: again(() => this.connectWallet()) }] });
        return list;
      }
      if (!theirs.length) list.push({ title: t("wal.empty"), desc: t("wal.empty.desc"), actions: [] });
      list.push({ title: t("wal.wallet"), desc: `${t("wal.sub", { address: `${w.address.slice(0, 6)}…${w.address.slice(-4)}`, own: w.own.length, del: w.delegated.length })} ${t("wal.safe")}`, actions: [
        { label: t("wal.refresh"), onClick: again(async () => {
          this.ui.loading(t("wal.loading"));
          await this.refreshWallet(w.address).catch(() => this.ui.toast(t("wal.error"), "", 3));
          this.ui.loading(null);
        }) },
        { label: t("wal.disconnect"), onClick: () => {
          s.wallet = null;
          writeSave(s);
          this.checkSkin();
        } },
      ] });
      return list;
    };
    this.player.frozen = true;
    this.ui.panel(t("wal.skins"), t("wal.mine"), cards, () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
    }, () => s.coins);
  }

  /** the wallet window covers the game: no need to draw it */
  private walletOpen = false;

  private async connectWallet(): Promise<boolean> {
    if ((await this.ui.dialog(t("wal.title"), [t("wal.intro"), t("wal.safe")], [t("wal.connect"), t("team.close")])) !== 0) return false;
    if (document.pointerLockElement) document.exitPointerLock();
    this.ui.loading(t("wal.opening"));
    let address: string | null;
    this.walletOpen = true;
    try {
      address = await askAddress(() => this.ui.loading(null));
    } catch (e) {
      console.warn("Could not open the wallet window:", e);
      this.ui.loading(null);
      this.ui.toast(t("wal.noWindow"), "", 3.5);
      return false;
    } finally {
      this.walletOpen = false;
    }
    if (!address) {
      this.ui.toast(t("wal.refused"), "", 2.5);
      return false;
    }
    this.ui.loading(t("wal.loading"));
    try {
      await this.refreshWallet(address);
      return true;
    } catch (e) {
      console.warn("Could not read the wallet's Meebits:", e);
      this.ui.toast(t("wal.error"), "", 3.5);
      return false;
    } finally {
      this.ui.loading(null);
    }
  }

  /** Another device played this account: use its purchases and progress here, without a restart. */
  private takeRemoteSave(save: SaveData, name: string): void {
    if (!this.save) return;
    const before = JSON.stringify([this.save.weapons, this.save.spells, this.save.gear, this.save.skins, this.save.clothes]);
    Object.assign(this.save, save); // same object: open shops and menus hold on to it
    if (name && name !== this.playerName) {
      this.playerName = name;
      this.ui.setPlayerName(name, this.save.skin);
      this.mp.net.name = name;
    }
    if (!this.player) return;
    this.player.setGear(this.dressed());
    this.player.setWeapon(this.weaponInHand());
    if (this.save.skin !== this.skinShown) this.wear(this.save.skin);
    if (JSON.stringify([this.save.weapons, this.save.spells, this.save.gear, this.save.skins, this.save.clothes]) !== before) {
      this.ui.toast(t("sync.got"), t("sync.got.sub"), 3);
    }
  }

  /** Change this account's nickname: on screen, for other players, on the leaderboard and online. */
  private async renameMe(): Promise<void> {
    const acc = currentAccount();
    if (!acc) return;
    let error = "";
    for (;;) {
      const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
      const field = `<form class="team-code name-field" onsubmit="return false"><label>${esc(t("acc.renameLabel"))}</label>
        <input data-enter="0" maxlength="16" value="${esc(acc.name)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></form>
        ${error ? `<p class="error">${esc(error)}</p>` : ""}`;
      const c = await this.ui.dialog(t("acc.rename"), [], [t("acc.renameSave"), t("team.close")], undefined, field);
      if (c !== 0) return;
      const r = renameAccount(acc.id, this.ui.dialogValue);
      if (r === "empty") error = t("acc.errEmpty");
      else if (r === "taken") error = t("acc.errTaken");
      else {
        this.playerName = r.name;
        this.ui.setPlayerName(r.name, this.save.skin);
        this.mp.net.name = r.name;
        void uploadNow();
        void this.publishScore();
        this.ui.toast(t("acc.renamed", { name: r.name }), "", 2.5);
        return;
      }
    }
  }

  private async loadMeebit(token: number): Promise<Meebit> {
    let m: Meebit;
    try {
      m = await Meebit.load(token);
    } catch (e) {
      console.warn(e);
      m = await Meebit.load(DEFAULT_TOKEN);
    }
    await Promise.all(PRELOAD.map((n) => loadMotion(n, m.bodyType)));
    return m;
  }

  private pendingRefund = 0;
  private mouseKnown = (() => {
    try {
      return localStorage.getItem("tower-monster-mouse-ok") === "1";
    } catch {
      return false;
    }
  })();
  private mouseHintUntil = 0;

  /** Everything that changed since the start; what came after `seen` is marked as new. */
  private async showNews(): Promise<void> {
    if (this.mode !== "play") return;
    const seen = this.newsSeen;
    this.newsSeen = __APP_VERSION__;
    this.ui.setNewsDot(false);
    try {
      localStorage.setItem(NEWS_KEY, __APP_VERSION__);
    } catch { /* storage off */ }
    this.mode = "busy";
    this.input.reset();
    const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(getLang(), { day: "numeric", month: "long" });
    const entry = (r: (typeof RELEASES)[number]) => `<li class="${isLater(r.version, seen) ? "fresh" : ""}"><div>
      <h3>${tr(r.title)}${isLater(r.version, seen) ? ` <b>${t("news.fresh")}</b>` : ""}</h3><small>${r.version} · ${day(r.date)}</small>
      <ul>${r.items.map((x) => `<li>${tr(x)}</li>`).join("")}</ul></div></li>`;
    // What's new for this player, or the last few; the rest is folded.
    const n = Math.max(3, Math.min(newsSince(seen).length, 8)), older = RELEASES.slice(n);
    await this.ui.dialog(t("menu.news"), [t("news.sub", { v: __APP_VERSION__ })], ["OK"], undefined, `<ul class="news">${RELEASES.slice(0, n).map(entry).join("")}</ul><details class="older"><summary>${t("news.older")}</summary><ul class="news">${older.map(entry).join("")}</ul></details>`);
    this.mode = "play";
    this.input.reset();
  }

  /** After an update: a dot on the menu until the list is opened. Nothing pops up over the game. */
  private announceNews(): void {
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(NEWS_KEY);
      // No version kept: someone who played before there was a list, or a new player (nothing to announce).
      if (seen === null) localStorage.setItem(NEWS_KEY, seen = this.save.seenWelcome ? "0.38.0" : __APP_VERSION__);
    } catch { /* storage off */ }
    this.newsSeen = seen ?? __APP_VERSION__;
    this.ui.setNewsDot(newsSince(this.newsSeen).length > 0);
  }
  /** the last version whose news were read */
  private newsSeen = __APP_VERSION__;

  private async showHelp(): Promise<void> {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    await this.ui.dialog(t("menu.help"), [], ["OK"], undefined, `${controlsHtml(document.body.classList.contains("touch"))}<p class="credits-small">${t("title.credits")} · v${__APP_VERSION__}</p>`);
    this.mode = "play";
    this.input.reset();
  }

  // ---- Friends ------------------------------------------------------------------------------------

  /** This account's id (public key): what friends know it by. */
  myId = "";
  private seenRequests = new Set<string>();

  private friendsView: FriendsView = { friends: [], incoming: [], outgoing: [] };

  /** The friends known on this device, without asking the relays. */
  private knownFriends(): FriendsView {
    const view = sortFriends(loadFriends(), this.myId);
    this.friendIds = new Set(view.friends.map((f) => f.id));
    return (this.friendsView = view);
  }

  /** Ask the relays for news. What they no longer have is kept here, and my own notes are given back to them. */
  private async fetchFriends(): Promise<FriendsView> {
    const got = await getFriendLinks(this.myId);
    const links = mergeLinks(loadFriends(), got);
    saveFriends(links);
    const token = currentAccount()?.token;
    for (const l of links) {
      if (!token || l.from !== this.myId || this.restored.has(l.to) || got.some((g) => g.from === l.from && g.to === l.to && g.at >= l.at)) continue;
      this.restored.add(l.to);
      void setFriend(token, l.to, l.name, l.state, l.toName, l.at);
    }
    return this.knownFriends();
  }
  private readonly restored = new Set<string>();

  /** Ask someone to be friends (or accept), or stop being friends. */
  private async changeFriend(to: string, state: FriendState, toName: string): Promise<boolean> {
    const token = currentAccount()?.token;
    if (!token) return false;
    // Always newer than the last note, even if a clock is off or the button is pressed twice in a second.
    const last = loadFriends().find((l) => l.from === this.myId && l.to === to)?.at ?? 0;
    const link = await setFriend(token, to, this.playerName, state, toName, Math.max(Math.floor(Date.now() / 1000), last + 1));
    if (link) saveFriends(mergeLinks(loadFriends(), [link]));
    else this.ui.toast(t("fr.failed"), "", 3);
    const view = this.knownFriends();
    if (link) this.mp.tellFriendNews(to); // playing right now? their game looks at once
    if (link && state === "request") {
      this.asked.add(to);
      if (view.friends.some((f) => f.id === to)) this.nowFriends(to, toName);
      else this.ui.toast(t("fr.sent", { name: toName }), "", 3);
    }
    return !!link;
  }
  /** people this player asked to be friends since the game started */
  private readonly asked = new Set<string>();

  private nowFriends(id: string, name: string): void {
    this.asked.delete(id);
    this.ui.toast(t("fr.now", { name }), t("fr.now.sub"), 4);
  }

  /** Someone playing now says there is news between us. */
  friendNews(): void {
    if (this.newsTimer) return;
    this.newsTimer = window.setTimeout(() => {
      this.newsTimer = 0;
      void this.checkFriendRequests();
    }, 700);
  }
  private newsTimer = 0;

  /** Someone standing next to the player: what E does with them (add, accept, or play together). */
  private personNear(at: Vector3): Interactable | null {
    const who = this.mp.nearest(at, 2.4);
    if (!who || who.id === this.myId || who.mate) return null;
    const { id, name } = who, view = this.friendsView;
    const use = (label: string, action: () => void): Interactable => ({ x: at.x, z: at.z, r: 1, label, action });
    if (this.isFriend(id)) {
      const bring = this.bringsFriend(who.otherTeam);
      return use(t(bring ? "fr.inviteThem" : "fr.playWith", { name }), () => this.playWith(id, name, bring));
    }
    if (view.outgoing.some((p) => p.id === id)) return null;
    return use(t(view.incoming.some((p) => p.id === id) ? "fr.acceptThem" : "fr.addName", { name }), () => {
      if (this.adding) return;
      this.adding = true;
      void this.changeFriend(id, "request", name).finally(() => (this.adding = false));
    });
  }
  private adding = false;

  /** Send or copy a link that brings whoever opens it into this team (made now if there is none). */
  private inviteByLink(): void {
    const made = !this.mp.net.team;
    const url = this.mp.link(made ? this.mp.createTeam() : this.mp.net.team);
    if (made) this.ui.redrawPanel();
    const copy = () => void (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(
      () => this.ui.toast(t("team.copied"), "", 2), () => this.ui.toast(url, t("fr.copyByHand"), 6));
    if (typeof navigator.share === "function" && document.body.classList.contains("touch")) {
      void navigator.share({ title: "Tower Monster", text: t("team.shareText", { url }) }).catch((e) => (e as Error)?.name === "AbortError" || copy());
    } else copy();
  }

  /** The team: who is in it, or how to make one (a link to send, or a name everyone types). */
  private teamCardsFor(tab: string): Card[] {
    const n = this.mp.net;
    const touch = typeof navigator.share === "function" && document.body.classList.contains("touch");
    const invite = { label: t(touch ? "team.share" : "team.invite.go"), primary: true, onClick: () => this.inviteByLink() };
    if (!n.team) return [
      { tab, title: t("team.invite"), icon: "#7d5cff", thumb: iconUrl("team"), desc: t("team.invite.desc"), actions: [invite] },
      { tab, title: t("team.name"), icon: "#7d5cff", thumb: iconUrl("key"), desc: t("team.card.desc"),
        input: { placeholder: t("team.placeholder"), min: 0, max: 0 },
        actions: [{ label: t("team.go"), primary: true, onClick: (v) => {
          const code = cleanTeam((v ?? "").match(/[?&]team=([^&\s]+)/)?.[1].replace(/%20|\+/g, " ") ?? v);
          if (!code) return this.ui.toast(t("team.short"), "", 3);
          this.ui.closePanel();
          this.mp.setTeam(code);
          this.ui.toast(t("team.joined", { code }), t("team.told", { code }), 5);
        } }] },
    ];
    const names = n.members.map((m) => (m.id === n.id ? `${m.name} (${t("team.you")})` : m.name));
    return [{
      tab, title: t("team.code", { code: n.team }), icon: "#7d5cff", thumb: iconUrl("team"), desc: names.length > 1 ? names.join(", ") : t("team.alone", { code: n.team }),
      badge: names.length > 1 ? t("team.count", { n: names.length }) : undefined,
      actions: [{ ...invite, primary: names.length < 2 }, { label: t("team.leave"), onClick: () => this.mp.setTeam("") }],
    }];
  }

  /** Playing with others already, and this friend is alone: they come here rather than the other way round. */
  private bringsFriend(theyHaveTeam: boolean): boolean {
    return this.mp.net.members.length > 1 && !theyHaveTeam;
  }

  /** One button to play with a friend: go to them, or invite them here. */
  private playWith(id: string, name: string, bring: boolean): void {
    if (!bring) return this.joinFriend(id, name);
    this.mp.sendFriend(id, { t: "invite", code: this.mp.net.team, name: this.playerName });
    this.ui.toast(t("fr.invited", { name }), "", 2.5);
  }

  /** New friend requests? Say so once, and put a dot on the menu. */
  private async checkFriendRequests(): Promise<void> {
    if (!this.myId) return;
    const view = await this.fetchFriends();
    this.ui.setFriendBadge(view.incoming.length);
    for (const p of view.friends) if (this.asked.has(p.id)) this.nowFriends(p.id, p.name);
    const fresh = view.incoming.filter((p) => !this.seenRequests.has(p.id));
    for (const p of fresh) this.seenRequests.add(p.id);
    // Playing right now: ask straight away. Otherwise just say so.
    const here = this.mp.online();
    const live = fresh.filter((p) => here.has(p.id));
    for (const p of live) this.pending.push({ kind: "friend", name: p.name, code: "", from: p.id, until: Date.now() + 120_000 });
    if (fresh.length && !live.length && this.mode === "play") this.ui.toast(t("fr.newRequest", { name: fresh[0].name }), t("fr.newRequest.sub"), 4);
  }

  /** What each setting is on, in the menu. */
  private settingLabels(): void {
    this.ui.setViewLabel(t(`view.${this.view}`));
    this.ui.setSoundLabels(audio.musicOn, audio.sfxOn);
  }

  /** ☰ → Friends: requests received, friends (online or not), requests sent, and adding someone. */
  async openFriends(): Promise<void> {
    const token = currentAccount()?.token;
    if (this.mode !== "play" || !token || !this.myId) return;
    this.mode = "busy";
    this.input.reset();
    // What this device knows at once, then what the relays answer.
    this.knownFriends();
    this.ui.setFriendBadge(0);
    let level = new Map(savedScores().map((x) => [x.id, x.floor])), scoreAt = new Map(savedScores().map((x) => [x.id, x.at ?? 0]));
    const face = (id: string): Card["thumb"] => {
      const skin = online.get(id)?.skin || knownSkin(id);
      return skin ? () => meebitFace(skin) : () => iconUrl("person");
    };
    let online = this.mp.online();
    // Act, then reopen the list so it shows the change.
    const act = (job: () => Promise<unknown>) => async () => {
      this.ui.closePanel(true);
      this.ui.loading(t("fr.loading"));
      await job();
      this.ui.loading(null);
      void this.openFriends();
    };
    const where = (id: string) => {
      const r = online.get(id);
      if (!r) {
        // Seen from here, or the last time their game put their level online.
        const at = Math.max(lastSeen(id), scoreAt.get(id) ?? 0);
        return at ? t("fr.lastSeen", { when: ago(at, getLang()) }) : t("fr.offline");
      }
      const a = r.area;
      return t("fr.online", { where: a.startsWith("floor:") ? this.floorTitle(floorIn(a).floor) : a.startsWith("shop") ? t("fr.inShop") : a === "lobby" ? t("lobby.name") : a === "moon" ? t("moon.name") : a === "mars" ? t("mars.name") : t("village.name") }) + (r.cutOff ? ` ${t("fr.far")}` : "");
    };
    const myCode = friendCode(this.myId);
    const cards = (): Card[] => {
      online = this.mp.online();
      const view = this.friendsView;
      const list: Card[] = [];
      // My code (after the friends), big, with one tap to copy (or share, on phones).
      const shareText = t("fr.shareText", { code: myCode, url: location.origin });
      const mine: Card = { title: t("fr.myCodeTitle"), thumb: iconUrl("key"), badge: myCode, bigBadge: true, icon: "#ffd23f", desc: t("fr.myCodeDesc"), actions: [
        { label: t("fr.copyCode"), primary: true, onClick: () => {
          const byHand = () => this.ui.toast(myCode, t("fr.copyByHand"), 4);
          if (!navigator.clipboard) return byHand();
          navigator.clipboard.writeText(myCode).then(() => this.ui.toast(t("fr.codeCopied", { code: myCode }), "", 2), byHand);
        } },
      ] };
      if (typeof navigator.share === "function") {
        mine.actions.push({ label: t("fr.shareCode"), onClick: () => void navigator.share({ title: "Tower Monster", text: shareText }).catch(() => {}) });
      }
      const play = t("fr.tab.play"), mine2 = t("fr.tab.friends");
      const team = this.teamCardsFor(play);
      if (this.mp.net.team) list.push(...team); // who you're with, first
      for (const p of view.incoming) {
        list.push({ title: p.name, thumb: face(p.id), badge: t("fr.wants"), icon: "#ffb347", actions: [
          { label: t("fr.accept"), primary: true, onClick: act(() => this.changeFriend(p.id, "request", p.name)) },
          { label: t("fr.refuse"), onClick: act(() => this.changeFriend(p.id, "remove", p.name)) },
        ] });
      }
      const friendCard = (p: { id: string; name: string }) => {
        const r = online.get(p.id);
        const actions: Card["actions"] = [];
        if (r) {
          // One button to play together.
          const bring = this.bringsFriend(r.otherTeam);
          if (!r.mate && !r.cutOff) actions.push({ label: t(bring ? "fr.invite" : r.otherTeam ? "fr.joinTeam" : "fr.play"), primary: true, onClick: () => {
            this.ui.closePanel();
            this.playWith(p.id, p.name, bring);
          } });
          actions.push({ label: t("fr.message"), onClick: () => {
            this.ui.closePanel();
            this.mode = "play";
            document.body.classList.add("can-chat");
            setTimeout(() => this.openChat(), 50);
          } });
        }
        actions.push({ label: t("fr.remove"), onClick: act(() => this.changeFriend(p.id, "remove", p.name)) });
        const f = level.get(p.id);
        list.push({ tab: r ? play : mine2, title: p.name, state: r ? "online" : "offline", thumb: face(p.id), desc: where(p.id), stats: f ? [this.floorTitle(f)] : [], icon: r ? "#3dff7a" : "#5d5a70", badge: r?.mate ? t("fr.mate") : undefined, actions });
      };
      const friends = [...view.friends].sort((a, b) => a.name.localeCompare(b.name));
      friends.filter((p) => online.has(p.id)).forEach(friendCard);
      if (!friends.some((p) => online.has(p.id)) && !this.mp.net.team) list.push({ tab: play, title: t("fr.nobody"), thumb: iconUrl("person"), icon: "#5d5a70", desc: t("fr.nobody.desc"), actions: [] });
      if (!this.mp.net.team) list.push(...team);
      // Anyone playing now can be added with one button; those in the same place first.
      const known = new Set([...view.friends, ...view.outgoing, ...view.incoming].map((p) => p.id)), here = this.mp.areaKey();
      [...online].filter(([id]) => !known.has(id) && id !== this.myId).sort(([, a], [, b]) => Number(b.area === here) - Number(a.area === here)).slice(0, 8)
        .forEach(([id, r]) => list.push({ tab: play, title: r.name, thumb: face(id), desc: t("fr.nearby"), icon: "#5ab0ff", actions: [
          { label: t("fr.addThem"), primary: true, onClick: () => void this.changeFriend(id, "request", r.name).then(() => this.ui.redrawPanel()) },
        ] }));
      friends.filter((p) => !online.has(p.id)).forEach(friendCard);
      for (const p of view.outgoing) {
        list.push({ tab: mine2, title: p.name, thumb: face(p.id), badge: t("fr.pending"), icon: "#8a8aa8", actions: [
          { label: t("fr.cancel"), onClick: act(() => this.changeFriend(p.id, "remove", p.name)) },
        ] });
      }
      mine.tab = mine2;
      list.push(mine);
      // Add a friend: by code, or someone playing nearby.
      list.push({
        tab: mine2, title: t("fr.add"), desc: t("fr.typeTheirs"),
        input: { placeholder: t("fr.codePlaceholder"), min: 0, max: 0 },
        actions: [{ label: t("fr.send"), primary: true, onClick: (v) => void (async () => {
          this.ui.closePanel(true);
          this.ui.loading(t("fr.loading"));
          const who = await findByCode(v ?? "");
          const other = who && who.id !== this.myId ? who : null;
          if (other) await this.changeFriend(other.id, "request", other.name);
          this.ui.loading(null);
          if (!other) this.ui.toast(t("fr.notFound"), "", 3);
          void this.openFriends();
        })() }],
      });
      return list;
    };
    this.ui.panel(t("fr.title"), t("fr.sub"), cards, () => {
      clearInterval(live);
      this.mode = "play";
      this.input.reset();
    }, () => this.save.coins);
    // Who is online, and where, stays true while the list is open.
    const now = () => [...this.mp.online()].map(([id, r]) => `${id}${r.area}${r.otherTeam}${r.mate}${r.cutOff}`).sort().join() + this.mp.net.team + this.mp.net.members.map((m) => m.name).join() + JSON.stringify(this.friendsView);
    let shown = now();
    const live = setInterval(() => {
      const next = now();
      if (next !== shown && this.ui.redrawPanel()) shown = next;
    }, 1000);
    void Promise.all([this.fetchFriends(), getScores(200)]).then(([, scores]) => {
      if (!scores.length) return;
      saveScores(scores);
      level = new Map(scores.map((x) => [x.id, x.floor]));
      scoreAt = new Map(scores.map((x) => [x.id, x.at ?? 0]));
      shown = ""; // draw again with everybody's level
    });
  }

  /** Invitations and friend requests, waiting for the player to be free (not in a menu or a shop). */
  private readonly pending: { kind: "invite" | "friend"; name: string; code: string; from: string; until: number }[] = [];
  /** the friend (account) this player is joining */
  private joining: { id: string; name: string } | null = null;

  /** Join a friend: their game answers by itself with their team's code (making a team if they had none). */
  private joinFriend(id: string, name: string): void {
    const j = (this.joining = { id, name });
    this.mp.sendFriend(id, { t: "ask", name: this.playerName });
    this.ui.toast(t("fr.joining", { name }), "", 8);
    setTimeout(() => {
      if (this.joining !== j) return;
      this.joining = null;
      this.ui.toast(t("fr.noAnswer", { name }), t("fr.noAnswer.sub"), 4);
    }, 10_000);
  }

  /** A friend invites this player into their team, or is joining this player's (friends need no permission). */
  invited(kind: "invite" | "ask", name: string, code: string, from: string): void {
    if (kind === "ask") {
      const already = this.mp.online().get(from)?.mate;
      this.mp.sendFriend(from, { t: "invite", code: this.mp.net.team || this.mp.createTeam(), name: this.playerName });
      if (!already) this.ui.toast(t("fr.joinedYou", { name }), t("team.joined.sub2"), 3);
      return;
    }
    if (!code) return;
    if (this.joining?.id === from) {
      this.joining = null;
      this.joinTeam(code, name);
    } else if (!sameTeam(code, this.mp.net.team)) this.pending.push({ kind: "invite", name, code, from, until: Date.now() + 120_000 });
  }

  private joinTeam(code: string, name: string): void {
    if (!sameTeam(code, this.mp.net.team)) this.mp.setTeam(code);
    this.ui.toast(t("fr.withThem", { name }), t("team.joined.sub"), 3);
  }

  private async showPending(): Promise<void> {
    const p = this.pending.shift()!;
    this.ui.noBack();
    const friend = p.kind === "friend";
    if (Date.now() > p.until || (friend && this.isFriend(p.from))) return;
    this.mode = "busy";
    this.input.reset();
    const yes = (await this.ui.dialog(t(friend ? "fr.askTitle" : "fr.inviteTitle", { name: p.name }), [t(friend ? "fr.askText" : "fr.inviteText")],
      [t(friend ? "fr.accept" : "fr.inviteYes"), t(friend ? "fr.later" : "fr.inviteNo")], undefined, "", { careful: true })) === 0;
    this.mode = "play";
    this.input.reset();
    if (!yes) return;
    if (friend) void this.changeFriend(p.from, "request", p.name);
    else this.joinTeam(p.code, p.name);
  }

  // ---- Dances on demand ------------------------------------------------------

  private danceIndex = -1;

  /** G: the next unlocked dance, in turn. */
  private danceNext(): void {
    const list = this.save.dances;
    if (!list.length) return;
    this.danceIndex = (this.danceIndex + 1) % list.length;
    this.danceNumber(this.danceIndex);
  }

  /** Shift + 1..9 (or the bag): unlocked dance number i. */
  private danceNumber(i: number): void {
    const id = this.save.dances[i];
    if (!id) return this.effects.text(this.player.position.clone().setY(2.3), t("dance.locked"), "mana");
    if (this.player.dancing === id) return this.player.stopDance();
    this.danceIndex = i;
    this.player.dance(id as Dance);
    const d = DANCE_LIST.find((x) => x.id === id);
    if (d) this.effects.text(this.player.position.clone().setY(2.4), tr(d.name), "gold");
  }

  /** How to pick the spell in this slot: number keys reach the first nine, L goes through them all. */
  private spellKey(slot: number): string {
    return t("shop.key", { k: slot < SPELL_KEYS ? slot + 1 : "L" });
  }

  /** L, or tapping the spell slot: the next spell you own. */
  private nextSpell(): void {
    const list = this.save.spellSlots;
    if (list.length < 2) return;
    this.save.spell = list[(list.indexOf(this.save.spell) + 1) % list.length];
    const sp = SPELLS.find((x) => x.id === this.save.spell);
    if (sp) this.effects.text(this.player.position.clone().setY(this.player.position.y + 2.3), tr(sp.name), "mana");
  }

  private landed(): void {
    this.announceNews();
    if (this.pendingRefund) {
      const n = this.pendingRefund;
      this.pendingRefund = 0;
      setTimeout(() => this.ui.toast(t("shop.refund", { n }), "", 5), 3800);
    }
    // Accounts from before ages existed. (Left empty when making the account: asked next time.)
    if (!this.save.guard && Date.now() - (currentAccount()?.created ?? 0) > 60_000) setTimeout(() => void this.askAge(), 1500);
    const at = this.player.position;
    if (this.area?.kind === "moon") {
      this.effects.ring(at, 0xff5fb0, 5, 0.8);
      this.effects.ring(at, 0xff9a3a, 3.2, 0.6);
      this.effects.burst(at, 0xc9c7d2, 40, 5, 0.2);
      this.ui.toast(t("moon.landed"), t("moon.landed.sub"), 4.5);
      return;
    }
    if (this.area?.kind === "mars") return this.ui.toast(t("mars.landed"), t("mars.landed.sub"), 5);
    this.effects.ring(at, 0xffffff, 4, 0.6);
    this.effects.burst(at, 0xd9c49a, 24, 5, 0.18);
    this.ui.toast(t("landed.title"), t(currentSeason() === "christmas" ? "landed.christmas" : "landed.sub"), 3.5);
  }

  /** Ask an account's age, once per visit until it is given. */
  private async askAge(): Promise<void> {
    if (this.save.guard) return; // given meanwhile, here or on another device
    if (this.mode !== "play" || this.ui.isPanelOpen || this.area?.kind === "floor") {
      setTimeout(() => void this.askAge(), 3000); // busy: a bit later
      return;
    }
    this.mode = "busy";
    let error = "";
    for (;;) {
      const c = await this.ui.dialog(t("pt.ask"), [t("pt.askText", { b: BREAK_MIN }), t("pt.askWhere")], [t("pt.save"), t("pt.later")], undefined,
        `<form class="pt-form" onsubmit="return false"><label>${t("pt.askLabel")}<input data-enter="0" type="number" min="1" max="120" inputmode="numeric" autocomplete="off"></label></form>
        ${error ? `<p class="error">${error}</p>` : ""}`);
      if (c !== 0) break;
      const age = parseAge(this.ui.dialogValue);
      if (typeof age === "number") {
        this.save.guard = { age, at: Date.now() };
        writeSave(this.save);
        this.ui.toast(t("pt.saved"), "", 2.5);
        break;
      }
      error = t("pt.askBad");
    }
    this.mode = "play";
    this.input.reset();
    this.checkPlayTime(0);
  }

  // ---- Places --------------------------------------------------------------

  private setArea(area: Area): void {
    this.mp?.arrived();
    this.area?.dispose();
    this.area = area;
    this.ui.reward(null);
    this.ui.hideTip(); // it was about the place we left
    if (area.kind === "shop") this.shopTrip = false;
    this.stage.scene.add(area.group);
    this.stage.setSky(area.sky, area.fog[0], area.fog[1]);
    if (this.player) {
      this.player.gravity = area.gravity ?? 1;
      this.player.place(area.spawn, area.spawnYaw);
      if (this.player.meebit) this.player.setWeapon(this.weaponInHand()); // a training room may lend another one
      if (this.player.meebit && this.player.gearLook !== look()) this.player.setGear(this.dressed());
    }
    this.camLook.copy(area.spawn);
  }

  private clearCombat(): void {
    for (const m of this.monsters) m.dispose();
    this.monsters = [];
    for (const p of this.projectiles) p.mesh.removeFromParent();
    this.projectiles = [];
    this.meteors = [];
    this.regen = null;
    for (const b of this.bombs) b.mesh.removeFromParent();
    this.bombs = [];
    this.effects.clear();
    this.ui.setBoss(null);
  }

  /** Fade out, change place, fade in. */
  /** just out of a building: where, and which way the camera looked */
  private doorway: { at: Vector3; yaw: number } | null = null;

  private go(build: () => Area, after?: () => void, up = false): void {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    audio.play(up ? "step" : "portal");
    void this.ui.fade(() => {
      this.clearCombat(); // before build(): a floor spawns its monsters while building
      this.setArea(build());
      this.camYaw = this.player.yaw + Math.PI; // look the way the player comes in
      // Out of a door: the wall is right behind, so the camera starts close and high, and backs away with the player.
      this.doorway = OUTDOORS.includes(this.area!.kind) ? { at: this.area!.spawn.clone(), yaw: this.camYaw } : null;
      if (this.doorway) this.camDist = Math.min(this.camDist, DOORWAY_DIST);
    }, up).then(() => {
      this.mode = "play";
      after?.();
    });
  }

  private makeVillage(): Area {
    this.home = "earth";
    return buildVillage({
      openShop: (kind) => this.enterShop(kind),
      enterTraining: (kind) => this.go(() => this.makeTraining(kind)),
      enterTower: () => {
        this.save.seenWelcome = true;
        this.go(() => this.makeLobby());
      },
    });
  }

  /** the planet: where the tower's doors lead out */
  private homeNow: Planet = "earth";
  private get home(): Planet {
    return this.homeNow;
  }
  /** Moving there also changes the look and the strength of everything you own. */
  private set home(h: Planet) {
    this.homeNow = h;
    setLook(h);
    setMoney(h === "moon" ? { fr: "lunes", en: "moons" } : null);
    document.body.dataset.planet = h; // the coins' picture (style.css)
  }
  /** how much harder everything hits here */
  private get power(): number {
    return POWER[this.home];
  }
  private weaponHit(w: WeaponDef, level: number): number {
    return weaponDamage(w, level) * this.power;
  }
  private spellHit(s: SpellDef, level: number): number {
    return spellDamage(s, level) * this.power;
  }

  private makeMoon(launch = false): Area {
    this.home = "moon";
    return buildMoon({
      openShop: (kind) => this.enterShop(kind),
      enterTower: () => this.go(() => this.makeLobby()),
      backToEarth: () => this.fly("earth"),
      toMars: () => this.fly("mars"),
      canGoToMars: () => this.unlockedFloors() >= MARS_FLOOR,
    }, launch);
  }

  private makeMars(): Area {
    this.home = "mars";
    return buildMars({
      openShop: (kind) => this.enterShop(kind),
      enterTower: () => this.go(() => this.makeLobby()),
      backToEarth: () => this.fly("earth"),
      backToMoon: () => this.fly("moon"),
    });
  }

  /** Out of the tower. */
  private goOut(): void {
    if (this.home === "earth") return this.goVillage();
    this.goBase(new Vector3(0, 0, 8.4), 0);
  }

  /** On the moon or Mars, at a door. */
  private goBase(at: Vector3, yaw: number): void {
    this.go(() => {
      const m = this.home === "mars" ? this.makeMars() : this.makeMoon();
      m.spawn.copy(at);
      (m as { spawnYaw: number }).spawnYaw = yaw;
      return m;
    });
  }

  private trip: SpaceTrip | RocketFlight | null = null;
  private film: RocketFilm | null = null;

  /** Through the vortex to the moon (or back), then down from the sky. */
  private async fly(to: Planet): Promise<void> {
    if (this.mode !== "play") return;
    if (to === "mars" || (to === "moon" && this.home === "mars")) return this.ride(to);
    this.mode = "busy";
    this.input.reset();
    const p = this.player, body = document.body;
    audio.play("portal");
    await this.ui.fade(() => {
      this.clearCombat();
      p.setFirstPerson(false);
      this.hand.hide();
      p.place(p.position.clone().setY(0), 0);
      p.falling = true; // arms and legs spread, as when falling from the sky
      this.trip = new SpaceTrip(to, p.meebit.object, p.meebit.height);
      body.classList.add("in-space");
    });
    audio.play("vortex");
    const trip = this.trip!;
    // Once seen, it can be skipped.
    const skip = document.createElement("button");
    skip.id = "skip-trip";
    skip.textContent = t("moon.skip");
    skip.onclick = () => trip.skip();
    if (this.save.moon) body.append(skip);
    await trip.done;
    skip.remove();
    await this.ui.fade(() => {
      this.trip = null;
      trip.dispose();
      this.stage.scene.add(p.meebit.object);
      body.classList.remove("in-space");
      this.setArea(to === "moon" ? this.makeMoon() : this.makeVillage());
      this.camYaw = to === "moon" ? 0.2 : 0;
      p.dropFrom(to === "moon" ? 38 : FALL_HEIGHT);
      if (to === "moon") {
        if (!this.save.moon) {
          this.save.moon = true;
          writeSave(this.save);
        }
      }
    });
    this.mode = "play";
  }

  /** Between the moon and Mars: the Meebit walks into the rocket by itself, and out of it over there. */
  private async ride(to: "mars" | "moon"): Promise<void> {
    this.mode = "busy";
    this.input.reset();
    const p = this.player, body = document.body, from = to === "mars" ? "moon" : "mars";
    let skipped = false;
    // Once seen, it can be skipped.
    const skip = this.skipButton(() => (skipped = true));
    if (this.save.mars) body.append(skip);
    audio.play("portal");
    await this.ui.fade(() => {
      this.clearCombat();
      p.setFirstPerson(false);
      this.hand.hide();
      p.falling = false;
      body.classList.add("film");
      this.startFilm("leave", from === "moon" ? this.makeMoon(true) : this.makeMars());
    });
    await this.film!.done;
    if (!skipped) {
      await this.ui.fade(() => {
        this.film!.end();
        this.film = null;
        this.trip = new RocketFlight(from, to);
        body.classList.add("in-space");
      });
      await this.trip!.done;
    }
    await this.ui.fade(() => {
      this.trip?.dispose();
      this.trip = null;
      this.film?.end();
      body.classList.remove("in-space");
      this.startFilm("arrive", to === "mars" ? this.makeMars() : this.makeMoon(true));
      if (skipped) this.film!.skip();
      if (to === "mars" && !this.save.mars) {
        this.save.mars = true;
        writeSave(this.save);
      }
    });
    await this.endFilm(skip);
    if (to === "mars") this.landed();
    else this.ui.toast(t("moon.back"), "", 3);
  }

  private startFilm(leg: "leave" | "arrive", area: Area): void {
    this.setArea(area);
    this.film = new RocketFilm(leg, this.player, area.rocket!, this.effects, {
      count: (n) => {
        this.ui.toast(`${n}`, "", 0.7);
        audio.play("click");
      },
      sound: (s) => audio.play(s),
    });
  }

  private skipButton(also?: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.id = "skip-trip";
    b.textContent = t("moon.skip");
    b.onclick = () => {
      also?.();
      b.remove();
      this.film?.skip();
      this.trip?.skip();
    };
    return b;
  }

  /** The film's last part, then the player takes over. */
  private async endFilm(skip: HTMLElement): Promise<void> {
    await this.film!.done;
    this.film!.end();
    this.film = null;
    skip.remove();
    document.body.classList.remove("film");
    this.camYaw = this.player.yaw + Math.PI + 0.9; // beside the rocket, not through it
    this.camLook.copy(this.player.position).setY(1);
    this.mode = "play";
  }

  /** Starting the game on Mars: straight to the landing. */
  private async landOnMars(): Promise<void> {
    this.mode = "busy";
    const skip = this.skipButton();
    document.body.append(skip);
    document.body.classList.add("film");
    this.startFilm("arrive", this.makeMars());
    await this.endFilm(skip);
    this.landed();
  }

  /** Back to the village: by default out of the tower door, or at `at` (a shop's door). */
  private goVillage(at?: Vector3, yaw = 0): void {
    this.go(() => {
      const v = this.makeVillage();
      if (at) {
        v.spawn.copy(at);
        (v as { spawnYaw: number }).spawnYaw = yaw;
      } else v.spawn.set(0, 0, 8.2);
      return v;
    });
  }

  private makeLobby(): Area {
    return buildLobby({
      talk: () => void this.welcome(),
      leaderboard: () => void this.showLeaderboard(),
      climb: () => this.chooseFloor(),
      leave: () => this.goOut(),
      leaveLabel: () => t(this.home === "moon" ? "moon.outside" : this.home === "mars" ? "mars.outside" : "prompt.leaveLobby"),
      nextFloorLabel: () => (this.picksLevel() ? t("prompt.chooseLevel") : this.nextFloorLabel(1)),
    }, this.home);
  }

  private nextFloorLabel(floor: number): string {
    return t("prompt.climb", { l: levelOn(floor), theme: tr(themeOf(floor).name) });
  }

  private floorTitle(floor: number): string {
    return levelTitle(floor);
  }

  private climbOn(): void {
    if (this.mode !== "play" || this.area?.kind !== "floor" || !this.cleared) return;
    if (this.floor >= LAST_FLOOR) return void this.go(() => this.makeLobby(), () => this.ui.toast(t("soon.title"), t("soon.sub"), 6)); // nothing higher yet
    const next = this.nextFloor();
    if (next > this.floor && planetOf(next) !== planetOf(this.floor)) return void this.fly(planetOf(next)); // a planet's last level is beaten
    this.go(() => this.makeFloor(next), () => this.announceFloor());
  }

  /** Out to the shops of this planet, with an arrow to the armory. */
  private toShops(): void {
    if (this.mode !== "play") return;
    this.shopTrip = true;
    this.goOut();
  }

  /** which room of the level (0: the first), and whether its monsters are beaten */
  private room = 0;
  private roomDone = false;
  get currentRoom(): number {
    return this.room;
  }

  /** On to the next room, or to the one the team is in. */
  private enterRoom(room: number): void {
    const fought = this.fought; // having fought in an earlier room counts for the level's reward
    this.go(() => {
      const area = this.makeFloor(this.floor, room);
      this.fought = fought;
      return area;
    }, () => this.announceRoom(), true);
  }

  /** A level, from its first room or from the one where the team is fighting. */
  private makeFloor(level: number, room = 0): Area {
    const floor = floorId(level);
    this.room = room = Math.max(room, this.mp.mateRoom(floor));
    if (!room) noteTry(floor);
    this.roomDone = false;
    this.floor = floor;
    this.home = planetOf(floor);
    this.cleared = false;
    this.fought = false;
    const theme = themeOf(floor);
    const area = buildFloor(theme, () => this.floorTitle(floor), {
      // Up from here: the next level after this one (even when replaying an old level), the same for the whole team.
      climb: () => this.climbOn(),
      leave: () => this.goOut(),
      hall: () => this.go(() => this.makeLobby()),
      nextFloorLabel: () => (this.floor >= LAST_FLOOR ? t("win.hall") : this.nextFloor() === MOON_FLOOR ? t("moon.go") : this.nextFloor() === MARS_FLOOR ? t("mars.go") : this.nextFloorLabel(this.nextFloor())),
      isCleared: () => this.cleared,
      nextRoom: () => this.enterRoom(this.room + 1),
      isRoomDone: () => this.roomDone,
    }, floor, room);
    this.spawnRoom(area);
    return area;
  }

  /** The monsters of the room the player is in. Also when a teammate who ran the room left before sharing them. */
  spawnRoom(area: Area): void {
    const floor = this.floor, room = this.room, theme = themeOf(floor);
    for (const spec of monstersFor(floor, monsterKinds(floor), room)) {
      const m = new Monster(spec.kind, floor, spec.boss, this.ui.layer, theme.accent, room);
      const a = Math.random() * Math.PI * 2;
      const r = spec.boss ? 2 : 3 + Math.random() * (reach(area.bound) - 6);
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - (spec.boss ? 3 : 2));
      if (m.position.z > 4) m.position.z = 4 - Math.random() * 3;
      resolve(m.position, m.radius, area.colliders, area.bound);
      this.mp.tag(m);
      area.group.add(m.group);
      this.monsters.push(m);
    }
  }

  private announceFloor(): void {
    const l = levelOn(this.floor), theme = tr(themeOf(this.floor).name);
    if (this.room) this.announceRoom(); // joined the team further in
    else this.ui.toast(t("toast.level", { l, theme }), hasGuardian(this.floor) ? t("room.guardian") : this.floorSummary(), 3);
    const help = this.help;
    if (help.hit > 1) setTimeout(() => this.ui.toast(t("help.title"), t("help.sub", { a: Math.round((help.hit - 1) * 100), b: Math.round((1 - help.hurt) * 100) }), 3.5), 3400);
  }

  private announceRoom(): void {
    if (this.room === ROOMS - 1 && hasGuardian(this.floor)) this.ui.toast(t("toast.boss"), guardianMoves(this.floor).map((m) => t(`boss.${m}`)).join(" "), 6);
    else this.ui.toast(t("room.at", { n: this.room + 1, max: ROOMS }), "", 2);
  }

  /** The health of the monsters met on this floor. */
  private floorSummary(): string {
    return this.monstersOn(this.floor).map((m) => `${m.name} ${t("stat.hp", { n: m.hp })}`).join(" · ");
  }

  /** The monsters that can be met on a floor, its guardian first. */
  private monstersOn(floor: number): MonsterInfo[] {
    const kinds = monsterKinds(floor);
    const list = kinds.map((k) => monsterInfo(k, floor));
    if (hasGuardian(floor)) list.unshift(monsterInfo(guardianOf(kinds), floor, true));
    return list;
  }

  /** The monster guide: each kind, with its numbers at the level this player is up to. */
  /** ☰ > Settings > Difficulty report: where players got beaten on this device, to tune the game from facts. */
  showReport(): void {
    if (this.mode !== "play" || this.ui.isPanelOpen) return;
    this.mode = "busy";
    this.input.reset();
    const line = (r: LevelReport) => {
      const who = r.by ? monsterInfo(r.by.replace("!", "") as MonsterKind, r.floor, r.by.endsWith("!")).name : "";
      return [
        t("rep.line", { tries: r.tries, wins: r.wins, deaths: r.deaths }),
        r.room === null ? "" : t("rep.room", { n: r.room + 1 }),
        who ? t("rep.by", { name: who, n: r.byCount }) : "",
      ].filter(Boolean);
    };
    const text = () => report().map((r) => `${levelShort(r.floor)}: ${line(r).join(" · ")}`).join("\n");
    const cards = (): Card[] => {
      const rows = report();
      if (!rows.length) return [{ title: t("rep.empty"), desc: t("rep.empty.desc"), thumb: iconUrl("tip"), actions: [] }];
      return [
        { title: t("rep.share"), desc: t("rep.share.desc"), thumb: iconUrl("tip"), actions: [
          { label: t("rep.copy"), primary: true, onClick: () => void (navigator.clipboard?.writeText(text()) ?? Promise.reject()).then(
            () => this.ui.toast(t("rep.copied"), "", 2), () => this.ui.toast(t("fr.copyByHand"), "", 3)) },
          { label: t("rep.reset"), onClick: () => (clearJournal(), void this.ui.redrawPanel()) },
        ] },
        ...rows.map((r): Card => ({
          title: this.floorTitle(r.floor), thumb: iconUrl(r.deaths ? "skull" : "star"), stats: line(r),
          badge: r.winRate === null ? undefined : t("rep.rate", { n: Math.round(r.winRate * 100) }), actions: [],
        })),
      ];
    };
    this.ui.panel(t("rep.title"), t("rep.sub"), cards, () => {
      this.mode = "play";
      this.input.reset();
    }, () => this.save.coins);
  }

  showMonsters(): void {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    const f = this.area?.kind === "floor" ? this.floor : this.save.floor;
    this.ui.panel(t("mon.title"), t("mon.sub", { floor: this.floorTitle(f) }), () => (["slime", "goblin", "bat", "golem", "shaman"] as const).map((k): Card => {
      const m = monsterInfo(k, f);
      return {
        title: m.name, desc: m.desc, image: monsterThumb(k, f), actions: [],
        stats: [t("stat.hp", { n: m.hp }), t("stat.damage", { n: topHit(m) }), t("mon.speed", { n: m.speed }), t(m.ranged ? "mon.ranged" : "mon.melee"), t("mon.coins", { n: m.coins })],
      };
    }), () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
    }, () => this.save.coins);
  }

  /** sent to the shops after a defeat or a win: show the way */
  private shopTrip = false;

  /** Where a new player should go next, if anywhere: shown under the place's name, with an arrow. */
  private goal(): Interactable | null {
    const area = this.area!, find = (g: string) => area.interactables.find((i) => i.goal === g) ?? null;
    if (area.kind === "floor" || area.kind === "shop" || area.kind === "training") return null;
    if (this.shopTrip) return find("armory");
    const up = this.unlockedFloors(), s = this.save;
    if (up === 1) return find("tower") ?? find("portal");
    const bare = Object.keys(s.weapons).length === 1 && s.weapons["wood-sword"] === 1;
    return bare && s.coins >= 80 ? find("armory") : null;
  }

  /** The first steps: a short piece of advice when it's useful, once each. */
  private coach(): void {
    const s = this.save, p = this.player;
    if (this.unlockedFloors() > 2 * LEVEL_STEP + 1) return;
    const tell = (id: "move" | "attack" | "spell" | "dodge" | "duck" | "potion") => {
      if (s.tips?.includes(id)) return false;
      (s.tips ??= []).push(id);
      writeSave(s);
      this.ui.tip(t(`tip.${id}`));
      return true;
    };
    // The potion can't wait for the tip on screen to go away.
    const fighting = this.area!.kind === "floor" && !this.roomDone;
    if (fighting && p.hp < this.maxHp * 0.6 && s.potions.hp && tell("potion")) return;
    if (this.ui.tipShown || document.body.classList.contains("toasting")) return;
    if (this.area!.kind === "village") return void tell("move");
    if (!fighting) return;
    const near = this.monsters.filter((m) => m.alive && m.position.distanceTo(p.position) < 7);
    if (near.length && tell("attack")) return;
    if (near.some((m) => m.stats.ranged) && tell("duck")) return;
    if (this.fought && near.some((m) => m.winding && !m.stats.ranged) && tell("dodge")) return;
    if (this.fought && p.mana >= 12) tell("spell");
  }

  private async welcome(): Promise<void> {
    this.input.reset();
    await this.ui.dialog(t("reception.title"), [
      t("reception.p1"), t("reception.p2", { n: GUARDIAN_EVERY }), t("reception.p3"), t("reception.p4"),
    ], [t("reception.ok")], t("reception.speaker"));
  }

  // ---- Combat --------------------------------------------------------------

  private nearestMonster(maxDist: number): Monster | null {
    let best: Monster | null = null, bestD = maxDist;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = m.position.distanceTo(this.player.position) - m.radius;
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  /** The weapon in hand: in a training room, one that suits it is lent if yours doesn't. */
  private weaponInHand(): WeaponDef {
    const own = WEAPONS.find((x) => x.id === this.save.weapon)!;
    if (this.area?.kind !== "training") return own;
    const kind = this.trainingKind;
    const suits = (w: WeaponDef) => (kind === "archery" ? !!w.ranged : kind === "spear" ? w.style === "spear" : !w.ranged);
    if (suits(own)) return own;
    const owned = WEAPONS.filter((w) => suits(w) && this.save.weapons[w.id]);
    return owned[owned.length - 1] ?? WEAPONS.find((x) => x.id === { archery: "bow", spear: "spear", sword: "wood-sword" }[kind])!;
  }

  private tryAttack(): void {
    const w = this.weaponInHand();
    const target = this.nearestMonster(w.range + 1.5);
    // A spear stabs what is close, and flies when nothing is.
    if (w.style === "spear" && !target && !this.area?.training?.near(this.player.position, w.range)) return this.throwSpear();
    if (!this.player.attack(w.cooldown, w.ranged ? "shoot" : "swing")) return;
    if (target) this.player.face(target.position);
    else if (w.ranged) this.player.yaw = this.camYaw + Math.PI; // no monster to aim at: where the camera looks
  }

  /** H, or an attack with nothing close: throw the spear far. A new one is in the hand a moment later. */
  private throwSpear(): void {
    const w = this.weaponInHand();
    if (w.style !== "spear") return;
    const target = this.nearestMonster(16);
    if (!this.player.attack(w.cooldown, "throw")) return;
    if (target) this.player.face(target.position);
    else this.player.yaw = this.camYaw + Math.PI;
  }

  private swingHits(): void {
    const w = this.weaponInHand();
    if (this.player.throwing) {
      const dir = this.player.forward(), from = this.player.position.clone().addScaledVector(dir, 0.7);
      from.y += 1.15;
      audio.play("swing");
      this.shoot(from, dir.multiplyScalar(22), this.weaponHit(w, this.save.weapons[w.id] ?? 1) * THROW_POWER, true, undefined, w.color, true, false, buildWeapon(w));
      this.player.letGo(0.8);
      return;
    }
    const level = this.save.weapons[w.id] ?? 1;
    const fwd = this.player.forward();
    const me = this.player.position;
    audio.play(w.ranged ? "bow" : "swing");
    if (w.ranged) {
      // An arrow, from chest height along the way the player faces.
      const from = me.clone().addScaledVector(fwd, 0.6).setY(me.y + 1.15);
      this.shoot(from, fwd.clone().multiplyScalar(26), this.weaponHit(w, level), true, undefined, 0xd8c8a0, true);
      return;
    }
    const tip = me.clone().addScaledVector(fwd, w.range * 0.7).setY(0.9);
    this.effects.burst(tip, w.color, 5, 2, 0.08);
    if (this.area?.training?.swing(me, fwd, w.range, w.arc, this.weaponHit(w, level))) audio.play("hit");
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const to = new Vector3().subVectors(m.position, me).setY(0);
      const d = to.length() - m.radius;
      if (d > w.range) continue;
      if (d > 0.5 && to.normalize().dot(fwd) < Math.cos(w.arc)) continue;
      this.damageMonster(m, this.weaponHit(w, level), me, w.knockback, 0, w.color);
    }
  }

  private damageMonster(m: Monster, base: number, from: Vector3, knockback: number, slow: number, color: number): void {
    const dmg = Math.max(1, Math.round(base * this.help.hit * (0.9 + Math.random() * 0.2)));
    const at = m.center();
    this.fought = true;
    this.effects.text(at.clone().setY(at.y + 0.8), String(dmg), slow ? "frost" : "");
    this.effects.burst(at, color, 6, 3, 0.1);
    audio.play("hit");
    // A teammate runs this monster: send them the hit.
    if (m.mirror) return this.mp.sendHit(m, dmg, from, knockback, slow);
    if (m.hit(dmg, from, knockback, slow)) this.killed(m);
  }

  /** A teammate's hit on a monster this player runs. */
  applyHit(m: Monster, dmg: number, from: Vector3, knockback: number, slow: number): void {
    this.effects.burst(m.center(), 0xffffff, 5, 3, 0.1);
    if (m.hit(dmg, from, knockback, slow)) this.killed(m);
  }

  private killed(m: Monster): void {
    this.rewardKill(m.coins, m.center(), m.boss);
    this.mp.sendKill(m);
    if (this.monsters.every((x) => !x.alive)) this.roomCleared();
  }

  /** Coins for a monster beaten (by this player or a teammate). */
  rewardKill(base: number, at: Vector3, boss: boolean): void {
    const coins = this.save.gear.includes("clover") ? Math.round(base * 1.5) : base;
    this.save.coins += coins;
    audio.play("kill");
    setTimeout(() => audio.play("coin"), 180);
    this.effects.burst(at, this.home === "moon" ? 0xe4e2f2 : 0xffd23f, boss ? 40 : 14, boss ? 7 : 4, 0.14, true);
    this.effects.text(at.clone().setY(at.y + 1.4), t("fx.coins", { n: coins }), "gold");
    writeSave(this.save);
  }

  /** did this player see any of this floor's fight? (no reward for walking into a level already cleared) */
  private fought = false;

  /** This room's monsters are beaten: the gate opens, or the level is won. */
  private roomCleared(): void {
    this.roomDone = true;
    if (this.room >= ROOMS - 1) return this.floorCleared();
    if (this.fought && !this.player.dead) {
      this.healPlayer(Math.min(this.maxHp * ROOM_HEAL, this.maxHp - this.player.hp));
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + this.player.maxMana * ROOM_HEAL);
    }
    audio.play("levelup");
    this.ui.toast(t("room.open"), "", 2);
  }

  /** The teammate running the room says it's cleared. */
  teamCleared(): void {
    if (this.room < ROOMS - 1) return this.roomCleared();
    this.roomDone = true;
    if (!this.fought) {
      // Just too late for the fight: no coins, but the level counts, so the team stays together.
      this.cleared = true;
      this.unlockAfter(this.floor);
      writeSave(this.save);
      return;
    }
    this.roomCleared();
  }

  get currentFloor(): number {
    return this.floor;
  }

  get currentTraining(): TrainingKind {
    return this.trainingKind;
  }

  get currentShop(): ShopKind {
    return this.shopKind;
  }

  /** Is the room this player is in beaten? */
  isCleared(): boolean {
    return this.roomDone;
  }

  isPlaying(): boolean {
    return this.mode !== "title" && !!this.player;
  }

  /** A monster run by a teammate, shown here. */
  spawnMirror(kind: Monster["kind"], boss: boolean, id: number, x: number, z: number): Monster {
    const m = new Monster(kind, this.floor, boss, this.ui.layer, themeOf(this.floor).accent, this.room);
    m.mirror = true;
    this.fought = true;
    m.netId = id;
    m.position.set(x, 0, z);
    this.area!.group.add(m.group);
    this.monsters.push(m);
    return m;
  }

  /** A teammate's monster hit this player. */
  hurtByTeamMonster(dmg: number, from: Vector3, shot: boolean): void {
    const p = this.player;
    if (p.dead || this.area?.kind !== "floor") return;
    if (!shot && p.dodging) return this.effects.text(p.position.clone().setY(p.position.y + 2.2), t("fx.dodge"), "heal");
    if (shot && p.ducking) return;
    p.hurt(this.armored(dmg), from);
  }

  /** A sorcerer's shot fired on a teammate's screen: just for show here. */
  spawnShot(from: Vector3, vel: Vector3, color: number): void {
    this.shoot(from, vel, 0, false, undefined, color, false, true);
  }

  private versionWarned = false;

  checkVersion(id: string, title?: { fr: string; en: string }): void {
    if (this.versionWarned || !id || id === "dev" || __BUILD_ID__ === "dev" || id === __BUILD_ID__) return;
    this.versionWarned = true;
    // Still on the start screen: just load it (once, in case the old one is still being served).
    const typing = [...document.querySelectorAll<HTMLInputElement>("#title input")].some((i) => i.value);
    try {
      if (this.mode === "title" && !typing && sessionStorage.getItem(RELOAD_KEY) !== id) {
        sessionStorage.setItem(RELOAD_KEY, id);
        return location.reload();
      }
    } catch { /* storage off */ }
    this.ui.offerUpdate(() => {
      writeSave(this.save);
      location.reload();
    }, title?.fr && title.en ? tr(title) : "");
  }

  /** Where this floor's portal leads: the same level for everyone in the team here. */
  private nextFloor(): number {
    return Math.min(LAST_FLOOR, nextLevel(this.floor, this.unlockedFloors(), this.mp.teamLevels(true)));
  }

  /** Is there a choice at the hall's portal? A beginner, alone or with others, goes straight to the first level. */
  private picksLevel(): boolean {
    return this.unlockedFloors() > 1 || this.mp.teamLevels().some((m) => m.at > 1);
  }

  /** A teammate just went up into the Tower. */
  mateWentUp(name: string, floor: number): void {
    if (this.area?.kind === "floor" || !this.isPlaying()) return;
    this.ui.toast(t("tl.wentUp", { name, floor: this.floorTitle(floor) }), t("tl.wentUp.sub"), 5);
  }

  /** How many levels this player can pick: every one up to the next to beat. */
  unlockedFloors(): number {
    return Math.max(this.save.floor, this.save.bestFloor);
  }

  /** The big portal in the hall: straight up for a beginner, otherwise pick a level (the team's comes first). */
  private chooseFloor(): void {
    if (this.mode !== "play") return;
    const n = this.unlockedFloors();
    if (!this.picksLevel()) {
      this.go(() => this.makeFloor(1), () => this.announceFloor());
      return;
    }
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    let pick = 0, fly: Planet | null = null;
    // The levels of every planet already visited, wherever the player is, and the way to the planets further on.
    const open = visitedPlanets(n, { moon: this.save.moon || this.home === "moon", mars: this.save.mars || this.home === "mars" });
    const here = floorsOn(this.home)[0];
    const away: Card[] = ([["mars", MARS_FLOOR], ["moon", MOON_FLOOR]] as const).filter(([, from]) => n >= from && here < from).map(([to]) => ({
      title: t(to === "moon" ? "moon.go" : "mars.go"), desc: t(to === "moon" ? "moon.card" : "mars.card"), icon: to === "moon" ? "#ff5fb0" : "#d2592e",
      badge: planetOf(this.save.floor) === to ? t("levels.next") : undefined,
      wide: !open.includes(to), thumb: iconUrl(to),
      actions: [{ label: t("moon.start"), primary: !open.includes(to), onClick: () => {
        fly = to;
        this.ui.closePanel();
      } }],
    }));
    if (this.home !== "earth") {
      away.push({
        title: t("prompt.earth"), desc: t("earth.card"), icon: "#4aa8ff", thumb: iconUrl("earth"),
        actions: [{ label: t("earth.go"), onClick: () => {
          fly = "earth";
          this.ui.closePanel();
        } }],
      });
    }
    const team = this.teamCards((f) => {
      const to = planetOf(f);
      if (n >= floorsOn(to)[0] && !open.includes(to)) fly = to; // the first trip isn't to be missed
      else pick = f;
      this.ui.closePanel();
    });
    // One suggestion at a time: in a team, it's the team's level.
    const alone = !team.length;
    const level = (f: number): Card => {
      const kinds = monsterKinds(f), theme = themeOf(f), boss = hasGuardian(f), dances = dancesFor(f).filter((d) => !this.save.dances.includes(d.id));
      return {
        thumb: () => monsterThumb(boss ? guardianOf(kinds) : kinds[f % kinds.length], f),
        title: this.floorTitle(f), desc: `${tr(theme.name)} · ${t("levels.count", { r: ROOMS, n: monsterCount(f) })}`, icon: hex(theme.accent),
        stats: [
          ...this.monstersOn(f).map((m) => t("levels.monster", { name: m.name, hp: m.hp, dmg: topHit(m) })),
          ...(dances.length ? [t("levels.dance", { name: dances.map((d) => tr(d.name)).join(", ") })] : []),
        ],
        badge: f === this.save.floor && n < END_FLOOR ? t("levels.next") : boss ? t("levels.boss") : undefined,
        actions: [{ label: t(f === this.save.floor && n < END_FLOOR ? "levels.continue" : "levels.go"), primary: alone, onClick: () => {
          pick = f;
          this.ui.closePanel();
        } }],
      };
    };
    // The map: the three planets with their levels; touching one shows it underneath.
    let chosen = open.includes(planetOf(this.save.floor)) ? Math.min(this.save.floor, LAST_FLOOR) : Math.min(n, floorsOn(open[0])[1]);
    const map = (): Card => ({
      title: "", actions: [], custom: {
        html: `<div class="map">${(["earth", "moon", "mars"] as const).map((p) => {
          const [first, last] = floorsOn(p), seen = open.includes(p), beaten = Math.max(0, Math.min(n, last + LEVEL_STEP) - first) / LEVEL_STEP;
          const count = (last - first) / LEVEL_STEP + 1;
          const state = seen ? t("map.done", { n: beaten, max: count }) : n >= first ? t("map.ready") : p === "earth" ? "" : `${icon("lock")}${t(`map.locked.${p}`)}`;
          return `<section class="${p}${seen ? "" : " shut"}"><div class="globe"></div><div class="who"><b>${t(`planet.${p}`)}</b><small>${state}</small></div><div class="dots">${Array.from({ length: count }, (_, i) => {
            const f = first + i * LEVEL_STEP, can = seen && f <= n;
            return `<button data-f="${f}" class="${f < n ? "won" : f === n ? "next" : ""}${f === chosen ? " on" : ""}${hasGuardian(f) ? " boss" : ""}" ${can ? "" : "disabled"} title="${this.floorTitle(f)}">${i + 1}</button>`;
          }).join("")}</div></section>`;
        }).join("")}</div>`,
        bind: (el) => el.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) => (b.onclick = () => {
          chosen = Number(b.dataset.f);
          this.ui.redrawPanel();
        })),
      },
    });
    this.ui.panel(t("levels.title"), t("levels.sub"), () => [
      // A planet just opened: the trip there comes before the levels already beaten.
      ...team, map(), ...away.filter((c) => c.wide), { ...level(chosen), wide: true }, ...away.filter((c) => !c.wide),
    ], () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
      if (fly) void this.fly(fly);
      else if (pick) this.go(() => this.makeFloor(pick), () => this.announceFloor());
    }, () => this.save.coins);
  }

  /** Straight to anywhere on this planet, or to another one already reached. */
  private openTravel(): void {
    if (this.mode !== "play" || this.player.dead) return;
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    let then: (() => void) | null = null;
    const card = (title: string, pic: string, act: () => void) => ({ title, pic, act });
    const h = this.home, inside = this.area!.kind, base = h === "moon" ? t("go.moonBase") : h === "mars" ? t("go.marsBase") : t("village.name");
    const n = this.unlockedFloors(), reached = (["earth", "moon", "mars"] as const).filter((p) => p !== h && n >= floorsOn(p)[0]);
    const shops: [ShopKind, string][] = [["armory", iconUrl("sword")], ["magic", iconUrl("fireball")], ["heal", iconUrl("heart")], ["gear", itemThumb("vest")], ["clothes", itemThumb("cap")], ["skins", iconUrl("person")]];
    const out = inside === "village" || inside === "moon" || inside === "mars";
    const places = [
      card(t("go.level"), iconUrl("tower"), () => this.chooseFloor()),
      ...(inside === "lobby" ? [] : [card(t("go.hall"), iconUrl("hall"), () => this.go(() => this.makeLobby()))]),
      ...(out ? [] : [card(base, iconUrl(h), () => this.goOut())]),
      ...shops.filter(([k]) => inside !== "shop" || k !== this.shopKind).map(([k, pic]) => card(this.shopInfo(k, false).title, pic, () => this.enterShop(k))),
      ...(h === "earth" ? ([["archery", "bow"], ["sword", "wood-sword"], ["spear", "spear"]] as const).map(([k, item]) => card(t(`train.${k}`), itemThumb(item), () => this.go(() => this.makeTraining(k)))) : []),
      ...reached.map((p) => card(t(`planet.${p}`), iconUrl(p), () => void this.fly(p))),
    ];
    this.ui.panel(t("menu.travel"), t("go.sub"), () => [{ title: "", actions: [], custom: {
      html: `<div class="places">${places.map((x, i) => `<button data-p="${i}"><img alt="" src="${x.pic}" />${x.title}</button>`).join("")}</div>`,
      bind: (el) => el.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => (b.onclick = () => {
        then = places[Number(b.dataset.p)].act;
        this.ui.closePanel();
      })),
    } }], () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
      if (!then) return;
      this.challenge = null; // a training challenge ends when leaving
      setTimeout(then, 0); // once this panel is done closing: it may open another one
    }, () => this.save.coins);
  }

  /** In a team: its level (the least advanced player's), then any other level where teammates are right now. */
  private teamCards(go: (floor: number) => void): Card[] {
    const mates = this.mp.teamLevels(), own = this.unlockedFloors();
    if (!mates.length) return [];
    const low = teamLevel(own, mates);
    low.floor = Math.min(low.floor, LAST_FLOOR);
    const at = (f: number) => mates.filter((m) => m.at === f).map((m) => m.name).join(", ");
    const color = (f: number) => hex(themeOf(f).accent);
    const cards: Card[] = [{
      title: t("tl.title"), badge: this.floorTitle(low.floor), icon: color(low.floor),
      desc: at(low.floor) ? t("tl.there", { name: at(low.floor) }) : low.name ? t("tl.low", { name: low.name }) : t("tl.mine"),
      stats: [{ name: t("tl.you"), best: own }, ...mates.filter((m) => m.best)].map((m) => `${m.name} ${levelShort(m.best)}`),
      actions: [{ label: t("tl.go"), primary: true, onClick: () => go(low.floor) }],
    }];
    for (const f of new Set(mates.map((m) => m.at))) {
      if (!f || f === low.floor) continue;
      cards.push({
        title: t("tl.join", { name: at(f) }), icon: color(f), badge: this.floorTitle(f),
        desc: f > own ? t("tl.tooHigh") : t("tl.now"), actions: [{ label: t("tl.joinGo"), onClick: () => {
          go(f);
        } }],
      });
    }
    return cards;
  }

  /** Open the next level, if `floor` was the one this player was up to. */
  private unlockAfter(floor: number): boolean {
    const was = this.unlockedFloors(), now = nextUnlocked(was, floor);
    if (now === was) return false;
    this.save.bestFloor = now;
    this.save.floor = Math.min(now, LAST_FLOOR);
    void this.publishScore();
    return true;
  }

  private floorCleared(): void {
    this.cleared = true;
    const floor = this.floor;
    if (floor === this.lostOn) this.losses = 0;
    noteWin(floor);
    const was = this.unlockedFloors(), isNew = this.unlockAfter(floor);
    const bonus = isNew ? firstWinCoins(floor, monsterKinds(floor)) : Math.round(10 * difficulty(floor));
    this.save.coins += bonus;
    writeSave(this.save);
    this.healPlayer(this.maxHp - this.player.hp); // level won: all your health back
    audio.play("levelup");
    // Every level has its own dances to win; the Meebit dances one at once.
    const won = isNew ? dancesFor(floor).filter((d) => !this.save.dances.includes(d.id)) : [], fresh = won[0];
    if (fresh) {
      this.save.dances.push(...won.map((d) => d.id));
      writeSave(this.save);
    }
    this.player.dance(((fresh && fresh.id) || this.save.dances[Math.floor(Math.random() * this.save.dances.length)]) as Dance);
    const next = this.nextFloor(), toMars = floor === MARS_FLOOR - LEVEL_STEP && (isNew || next === MARS_FLOOR);
    this.ui.reward({
      title: floor === floorsOn(planetOf(floor))[1] ? t("toast.planetDone", { planet: t(`planet.${planetOf(floor)}`) }) : hasGuardian(floor) ? t("toast.guardianDone") : t("toast.cleared", { l: levelOn(floor) }),
      lines: [t("fx.coins", { n: bonus }), ...(won.length ? [t(won.length > 1 ? "dance.unlockedMany" : "dance.unlocked", { name: won.map((d) => tr(d.name)).join(" + ") })] : []),
        ...(floor > was ? [t("toast.helped", { floor: this.floorTitle(was) })] : []), ...(floor >= LAST_FLOOR ? [t("soon.title")] : [])],
      next: toMars ? undefined : floor >= LAST_FLOOR ? t("win.hall") : next === MOON_FLOOR && floor < MOON_FLOOR ? t("win.moon") : next === MARS_FLOOR && floor < MARS_FLOOR ? t("win.mars") : next === floor + LEVEL_STEP ? t("win.next") : t("win.go", { floor: this.floorTitle(next) }),
      shops: toMars ? undefined : t("dead.shops"),
      onNext: () => this.climbOn(), onShops: () => this.toShops(),
    });
    // The moon's last guardian: after the dance, off to Mars, without looking for the portal.
    if (toMars) this.leaveForMars(5500);
  }

  private leaveForMars(ms: number): void {
    setTimeout(() => {
      if (this.area?.kind !== "floor" || this.floor !== MARS_FLOOR - LEVEL_STEP || !this.cleared) return; // already gone
      if (this.mode !== "play" || this.ui.isPanelOpen || this.player.dead) return this.leaveForMars(700); // busy: a bit later
      void this.fly("mars");
    }, ms);
  }

  private trySpell(): void {
    const spell = SPELLS.find((s) => s.id === this.save.spell)!;
    if ((this.cooldowns[spell.id] ?? 0) > 0) return;
    if (this.player.mana < spell.mana) {
      this.effects.text(this.player.position.clone().setY(2.3), t("fx.noMana"), "mana");
      return;
    }
    if (spell.kind === "heal" && this.player.hp >= this.maxHp) return;
    const target = spell.kind === "projectile" || spell.kind === "meteor" ? this.nearestMonster(spell.kind === "meteor" ? 20 : 16) : null;
    if (!this.player.startCast()) return;
    if (target) this.player.face(target.position);
    this.player.mana -= spell.mana;
    this.cooldowns[spell.id] = spell.cooldown;
  }

  private openChat: () => void = () => {};

  /** Friends' account ids, refreshed with the friend requests. */
  private friendIds = new Set<string>();

  friendList(): string[] {
    return [...this.friendIds];
  }

  isFriend(pk: string): boolean {
    return this.friendIds.has(pk);
  }

  /** A teammate or a friend wrote in the chat. */
  chatReceived(name: string, text: string): void {
    if (!text) return;
    this.ui.chatLine(name, text);
    audio.play("chat");
  }

  private soundHp = -1;
  private stepFrom = new Vector3();

  /** Footsteps on the ground, and a cry when hit. */
  private playerSounds(p: Player): void {
    if (this.soundHp >= 0 && p.hp < this.soundHp - 0.5 && !p.dead) audio.play("hurt", 0.8);
    this.soundHp = p.hp;
    if (p.inAir || p.falling || p.dead) {
      this.stepFrom.copy(p.position);
      return;
    }
    const dx = p.position.x - this.stepFrom.x, dz = p.position.z - this.stepFrom.z;
    const d = Math.hypot(dx, dz);
    if (d > 3) this.stepFrom.copy(p.position); // teleported
    else if (d > 0.85) {
      audio.play("step");
      this.stepFrom.copy(p.position);
    }
  }

  private releaseSpell(): void {
    const spell = SPELLS.find((s) => s.id === this.save.spell)!;
    audio.play("cast");
    const level = this.save.spells[spell.id] ?? 1;
    const me = this.player.position;
    switch (spell.kind) {
      case "projectile": {
        // One or several (fanned out), from chest height.
        const n = spell.count ?? 1, spread = spell.spread ?? 0;
        for (let i = 0; i < n; i++) {
          const a = n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0;
          const dir = this.player.forward().applyAxisAngle(new Vector3(0, 1, 0), a);
          this.shoot(me.clone().addScaledVector(dir, 0.7).setY(1.1), dir.multiplyScalar(spell.speed!), this.spellHit(spell, level), true, spell);
        }
        break;
      }
      case "nova":
        this.effects.ring(me, spell.color, spell.radius!, 0.5);
        this.effects.burst(me.clone().setY(1), spell.color, 30, spell.push ? 10 : 7, 0.14, true);
        for (const m of this.monsters) {
          if (m.alive && m.position.distanceTo(me) - m.radius < spell.radius!) {
            if (spell.bolts) this.strike(m.position, spell.color);
            this.damageMonster(m, this.spellHit(spell, level), me, spell.push ?? 4, spell.slow ?? 0, spell.color);
          }
        }
        break;
      case "shield":
        this.shieldFor = (spell.duration ?? 5) * spellPower(level) ** 0.5;
        this.shieldBlock = spell.block ?? 0.7;
        this.effects.ring(me, spell.color, 2, 0.5);
        break;
      case "blink": {
        // Leap ahead (walls and houses stop you), with a puff at both ends.
        const from = me.clone();
        this.effects.burst(from.clone().setY(1), spell.color, 18, 3, 0.12, true);
        leap(me, this.player.forward(), blinkDistance(spell, level), 0.4, this.area!.colliders, this.area!.bound);
        this.effects.burst(me.clone().setY(1), spell.color, 18, 3, 0.12, true);
        this.effects.ring(me, spell.color, 1.6, 0.4);
        this.camLook.copy(me).setY(me.y + 1);
        if (spell.block) {
          this.shieldFor = spell.duration ?? 5;
          this.shieldBlock = spell.block;
        }
        break;
      }
      case "meteor": {
        const target = this.nearestMonster(20);
        const at = target ? target.position.clone() : me.clone().addScaledVector(this.player.forward(), 7);
        for (let i = 0; i < (spell.count ?? 6); i++) {
          const a = Math.random() * Math.PI * 2, r = i === 0 ? 0 : 0.8 + Math.random() * 2.4;
          const spot = at.clone().add(new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
          const mesh = box(this.area!.group, 0.7, 0.7, 0.7, spell.color, spot.x + 3, 16 + i * 1.2, spot.z - 2, { emissive: spell.color, glow: 2.2, shadow: false });
          this.meteors.push({ mesh, spot, damage: this.spellHit(spell, level), radius: spell.radius ?? 1.8, color: spell.color });
        }
        break;
      }
      case "heal": {
        const heal = Math.round(spell.heal! * spellPower(level));
        this.player.hp = Math.min(this.maxHp, this.player.hp + heal);
        this.effects.ring(me, spell.color, 2.2, 0.6);
        this.effects.burst(me.clone().setY(1), spell.color, 16, 2, 0.1, true);
        this.effects.text(me.clone().setY(2.4), `+${heal}`, "heal");
        if (spell.regen) this.regen = { each: Math.round(spell.regen * spellPower(level)), left: spell.duration ?? 5, next: 1 };
        break;
      }
    }
  }

  /** A bolt of lightning from the sky, for the eyes only. */
  private strike(at: Vector3, color: number): void {
    const g = new Group();
    g.position.set(at.x, 0, at.z);
    let x = 0, z = 0;
    for (let y = 0; y < 6; y += 0.8) {
      const s = box(g, 0.14, 0.95, 0.14, color, x, y + 0.4, z, { emissive: color, glow: 3, shadow: false });
      s.rotation.z = (Math.random() - 0.5) * 0.9;
      x += (Math.random() - 0.5) * 0.7;
      z += (Math.random() - 0.5) * 0.5;
    }
    this.area!.group.add(g);
    setTimeout(() => g.removeFromParent(), 180);
  }

  private shoot(from: Vector3, vel: Vector3, damage: number, fromPlayer: boolean, spell?: SpellDef, color = 0xff4fd8, arrow = false, visual = false, thrown?: Object3D): void {
    if (!fromPlayer && !visual) this.mp.sendShot(from, vel, color);
    const c = spell?.color ?? color;
    const size = fromPlayer ? 0.35 : 0.3;
    const mesh = arrow
      ? box(this.area!.group, 0.06, 0.06, 0.75, c, from.x, from.y, from.z, { shadow: false })
      : box(this.area!.group, size, size, size, c, from.x, from.y, from.z, { emissive: c, glow: 2.5, shadow: false });
    if (arrow) {
      mesh.lookAt(from.clone().add(vel));
      mesh.userData.arrow = true;
      if (thrown) {
        // The weapon itself flies, in place of the arrow.
        mesh.scale.setScalar(1);
        mesh.material = NOTHING;
        mesh.castShadow = false;
        thrown.position.z = -0.6;
        mesh.add(thrown);
      }
    }
    this.projectiles.push({
      mesh, vel, damage, fromPlayer, color: c,
      pierce: !!spell?.pierce, slow: spell?.slow ?? 0, life: 2, hit: new Set(), visual, lifesteal: spell?.lifesteal,
    });
  }

  private updateProjectiles(dt: number): void {
    const bound = this.area!.bound;
    this.projectiles = this.projectiles.filter((p) => {
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (!p.mesh.userData.arrow) {
        p.mesh.rotation.x += dt * 10;
        p.mesh.rotation.y += dt * 7;
      }
      const pos = p.mesh.position;
      let done = p.life <= 0 || !keepIn({ x: pos.x, z: pos.z }, bound);
      const tr = this.area?.training;
      if (!done && p.fromPlayer && tr && tr.shot(pos.clone().addScaledVector(p.vel, -dt), pos)) {
        audio.play("hit");
        done = true;
      }
      if (!done && p.fromPlayer) {
        for (const m of this.monsters) {
          if (!m.alive || p.hit.has(m)) continue;
          if (Math.hypot(pos.x - m.position.x, pos.z - m.position.z) < m.radius + 0.35) {
            p.hit.add(m);
            this.damageMonster(m, p.damage, pos.clone().sub(p.vel), 1.5, p.slow, p.color);
            if (p.lifesteal) this.healPlayer(Math.round(p.damage * p.lifesteal));
            if (!p.pierce) {
              done = true;
              break;
            }
          }
        }
      } else if (!done && !p.visual) {
        // A shot at a teammate on this floor? Tell them.
        for (const r of this.mp.floorMates()) {
          const dodged = (r.state!.cr && pos.y > 0.8) || pos.y < r.pos.y + 0.2;
          if (!dodged && Math.hypot(pos.x - r.pos.x, pos.z - r.pos.z) < 0.6) {
            this.mp.sendHurt(r.id, p.damage, pos, "shot");
            done = true;
            break;
          }
        }
      }
      if (!done && !p.fromPlayer && !p.visual && this.player && !this.player.dead) {
        const pp = this.player.position;
        // Ducking lets chest-high shots fly over; a jump lets them pass under.
        const near = Math.hypot(pos.x - pp.x, pos.z - pp.z) < 0.6;
        const dodged = this.player.rolling || (this.player.crouching && pos.y > 0.8) || pos.y < pp.y + 0.2;
        if (near && this.player.rolling && !p.mesh.userData.dodged) {
          p.mesh.userData.dodged = true; // say it once a shot
          this.effects.text(pp.clone().setY(pp.y + 2.2), t("fx.dodge"), "heal");
        }
        if (!dodged && near) {
          this.foe = p.by ?? null;
          this.player.hurt(this.armored(p.damage), pos);
          done = true;
        }
      }
      if (done) {
        this.effects.burst(pos, p.color, 8, 2.5, 0.1, true);
        p.mesh.removeFromParent();
      }
      return !done;
    });
  }

  /** Damage after the armour the player wears, and the magic shield if it's up. */
  /** the monster that hit this player last */
  private foe: Monster | null = null;
  /** times lost in a row on the level `lostOn` */
  private losses = 0;
  private lostOn = 0;
  private get help(): { hit: number; hurt: number } {
    return helpAfter(this.area?.kind === "floor" && this.floor === this.lostOn ? this.losses : 0);
  }

  private armored(dmg: number): number {
    const cut = wornArmor(this.save.gear).reduce((a, g) => a + g.armor!, 0);
    const shield = this.shieldFor > 0 ? 1 - this.shieldBlock : 1;
    return Math.max(1, Math.round(dmg * (1 - Math.min(0.6, cut)) * shield * this.help.hurt));
  }

  private healPlayer(n: number): void {
    if (n <= 0 || this.player.dead) return;
    this.player.hp = Math.min(this.maxHp, this.player.hp + n);
    this.effects.text(this.player.position.clone().setY(this.player.position.y + 2.4), `+${Math.round(n)}`, "heal");
  }

  // ---- Lasting spell effects: the magic shield's bubble, falling meteors ----------------------------

  private shieldFor = 0;
  private shieldBlock = 0.7;
  /** health still coming from Intensive care */
  private regen: { each: number; left: number; next: number } | null = null;
  private bubble: Mesh | null = null;
  private meteors: { mesh: Mesh; spot: Vector3; damage: number; radius: number; color: number }[] = [];

  private updateSpellEffects(dt: number): void {
    const p = this.player;
    this.shieldFor = Math.max(0, this.shieldFor - dt);
    if (this.regen && (this.regen.next -= dt) <= 0) {
      this.regen.next += 1;
      if (this.player.hp < this.maxHp) this.healPlayer(this.regen.each);
      if (--this.regen.left <= 0 || this.player.dead) this.regen = null;
    }
    if (this.shieldFor > 0 && !p.dead) {
      if (!this.bubble) {
        this.bubble = new Mesh(new SphereGeometry(1.15, 20, 14), new MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: 0.25, depthWrite: false }));
        this.stage.scene.add(this.bubble);
      }
      this.bubble.position.copy(p.position).setY(p.position.y + 0.95);
      // Blink in the last second, so you know it's about to go.
      (this.bubble.material as MeshBasicMaterial).opacity = this.shieldFor < 1 ? 0.12 + 0.13 * Math.abs(Math.sin(this.shieldFor * 12)) : 0.25;
      this.bubble.rotation.y += dt;
    } else if (this.bubble) {
      this.bubble.removeFromParent();
      this.bubble.geometry.dispose();
      (this.bubble.material as MeshBasicMaterial).dispose();
      this.bubble = null;
    }
    this.meteors = this.meteors.filter((m) => {
      // Fall diagonally onto the spot.
      const to = m.spot.clone().sub(m.mesh.position);
      const step = 24 * dt;
      if (to.length() > step) {
        m.mesh.position.addScaledVector(to.normalize(), step);
        m.mesh.rotation.x += dt * 6;
        if (Math.random() < 0.5) this.effects.burst(m.mesh.position, 0x5a5a5a, 1, 0.5, 0.15);
        return true;
      }
      m.mesh.removeFromParent();
      this.effects.ring(m.spot, m.color, m.radius * 1.6, 0.4);
      this.effects.burst(m.spot.clone().setY(0.5), m.color, 14, 5, 0.14, true);
      for (const mon of this.monsters) {
        if (mon.alive && mon.position.distanceTo(m.spot) - mon.radius < m.radius) this.damageMonster(mon, m.damage, m.spot, 3, 0, m.color);
      }
      return false;
    });
  }

  private bombs: { mesh: Object3D; vel: Vector3; fuse: number; damage: number; blast: number; nuke: boolean }[] = [];

  /** Throw a bomb ahead: it bounces once and blows up everything round it. */
  private throwBomb(id: "bomb" | "nuke" = "bomb"): void {
    const p = this.player, stock = id === "nuke" ? "nukes" : "bombs", def = GEAR.find((g) => g.id === id)!;
    if (this.save[stock] <= 0 || p.falling || p.dead) return;
    this.save[stock]--;
    writeSave(this.save);
    const target = this.nearestMonster(10);
    if (target) p.face(target.position);
    const fwd = p.forward();
    const mesh = buildGear(id);
    mesh.position.copy(p.position).addScaledVector(fwd, 0.6).setY(p.position.y + 1.4);
    this.area!.group.add(mesh);
    const dist = target ? Math.min(10, target.position.distanceTo(p.position)) : 6;
    this.bombs.push({ mesh, vel: fwd.multiplyScalar(dist / 0.9).setY(5), fuse: 0.9, damage: def.damage! * this.power, blast: def.blast!, nuke: id === "nuke" });
  }

  private updateBombs(dt: number): void {
    const world = this.area?.kind === "floor" ? worldOf(this.floor) : 1;
    this.bombs = this.bombs.filter((b) => {
      b.fuse -= dt;
      b.vel.y -= 14 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += dt * 8;
      if (b.mesh.position.y < 0.2) {
        b.mesh.position.y = 0.2;
        b.vel.multiplyScalar(0.3);
        b.vel.y = Math.abs(b.vel.y);
      }
      if (b.fuse > 0) return true;
      const at = b.mesh.position.clone().setY(0);
      b.mesh.removeFromParent();
      this.effects.ring(at, b.nuke ? 0x8aff3a : 0xffb347, b.blast + 0.2, 0.5);
      if (b.nuke) {
        // The mushroom: a stem, then a wide cap.
        this.effects.ring(at, 0xffe066, b.blast * 0.6, 0.8);
        for (let k = 0; k < 4; k++) this.effects.burst(at.clone().setY(1 + k), k % 2 ? 0xffb347 : 0x5a5a5a, 10, 1.5, 0.3, true);
        this.effects.burst(at.clone().setY(5), 0xff6a2a, 40, 6, 0.32, true);
      }
      this.effects.burst(at.clone().setY(0.6), 0xff6a2a, 30, 7, 0.16, true);
      this.effects.burst(at.clone().setY(0.6), 0x3a3a3a, 16, 4, 0.2);
      this.player.shake = b.nuke ? 0.8 : 0.3;
      for (const m of this.monsters) {
        if (m.alive && m.position.distanceTo(at) - m.radius < b.blast) this.damageMonster(m, b.damage * (1 + 0.6 * (world - 1)), at, 5, 0, 0xff6a2a);
      }
      return false;
    });
  }

  private usePotion(kind: "hp" | "mana"): void {
    const p = this.player;
    if (this.save.potions[kind] <= 0) return;
    if (kind === "hp" ? p.hp >= this.maxHp : p.mana >= p.maxMana) return;
    this.save.potions[kind]--;
    if (kind === "hp") p.hp = Math.min(this.maxHp, p.hp + 50);
    else p.mana = Math.min(p.maxMana, p.mana + 40);
    this.effects.burst(p.position.clone().setY(1), kind === "hp" ? 0xff5a5a : 0x5a8aff, 12, 2, 0.1, true);
    writeSave(this.save);
  }

  private endDying(): void {
    this.deadFor = 0;
    this.soul?.dispose();
    this.soul = null;
    document.body.classList.remove("dying");
  }

  private async died(): Promise<void> {
    this.mode = "busy";
    writeSave(this.save);
    const floor = this.floor;
    this.losses = this.lostOn === floor ? this.losses + 1 : 1;
    this.lostOn = floor;
    noteDeath(floor, this.room, this.foe ? this.foe.kind + (this.foe.boss ? "!" : "") : undefined);
    const foe = this.foe && { name: this.foe.name, advice: this.foe.boss ? guardianMoves(floor).map((m) => t(`boss.${m}`)).join(" ") : tr(this.foe.stats.desc) };
    this.foe = null;
    const buy = this.picked(this.shopInfo("armory", false).cards()).find((c) => c.pick && c.cost! <= this.save.coins);
    const choice = await this.ui.dialog(t("dead.title"), [foe ? t("dead.by", { name: foe.name }) : t("dead.p1"), t("dead.p2")], [t("dead.retry"), t("dead.shops")], undefined,
      (foe ? `<p class="advice">${icon("tip")}<span>${foe.advice}</span></p>` : "") + (buy ? `<p class="advice">${icon("shop")}<span>${t("dead.buy", { name: buy.title })}</span></p>` : ""), { careful: true, choose: true });
    this.endDying();
    this.player.revive();
    this.player.hp = this.maxHp;
    this.player.mana = this.player.maxMana;
    this.mode = "play";
    if (choice === 0) this.go(() => this.makeFloor(floor), () => this.announceFloor());
    else this.toShops();
  }


  // ---- Shops ---------------------------------------------------------------

  private spend(price: number): boolean {
    if (this.save.coins < price) return false;
    this.save.coins -= price;
    writeSave(this.save);
    audio.play("buy");
    return true;
  }

  private tierTag(tier: Tier): Card["tier"] {
    return { label: t(`tier.${tier}`), color: TIER_COLOR[tier] };
  }

  /** A weapon at a glance: how hard and how fast it hits, on bars. `next`: also after the next upgrade. */
  private weaponBars(w: WeaponDef, level: number, next = false): Card["bars"] {
    const top = Math.max(...WEAPONS.map((x) => weaponDamage(x, WEAPON_MAX_LEVEL))), quick = Math.max(...WEAPONS.map((x) => 1 / x.cooldown));
    // Square roots, so the first weapons don't all look like nothing next to the last ones.
    const share = (l: number) => Math.sqrt(weaponDamage(w, l) / top);
    const up = next && level < WEAPON_MAX_LEVEL;
    return [
      { label: t("bar.damage"), value: share(level), next: up ? share(level + 1) : undefined, text: up ? `${this.weaponHit(w, level)} ➜ ${this.weaponHit(w, level + 1)}` : `${this.weaponHit(w, level)}` },
      { label: t("bar.speed"), value: 1 / w.cooldown / quick, text: t("bar.rate", { n: (1 / w.cooldown).toFixed(1) }) },
    ];
  }

  /** The rest about a weapon: damage per second, reach, width, push. */
  private weaponStats(w: WeaponDef, level: number): string[] {
    const n = this.weaponHit(w, level);
    const width = w.arc <= 0.7 ? "narrow" : w.arc <= 1.2 ? "front" : w.arc <= 1.6 ? "wide" : "around";
    return [
      t("stat.dps", { n: Math.round(n / w.cooldown) }),
      t("stat.range", { n: w.range }), t(w.ranged ? "width.arrow" : `width.${width}`), t("stat.push", { n: w.knockback }),
      ...(w.style === "spear" ? [t("stat.throw", { n: Math.round(n * THROW_POWER) })] : []),
      ...(this.home === "earth" ? [] : [t(this.home === "moon" ? "stat.moon" : "stat.mars", { n: this.power })]),
    ];
  }

  /** Damage per second of a weapon at a level. */
  private dps(w: WeaponDef, level: number): number {
    return weaponDamage(w, level) / w.cooldown;
  }

  private priceLabel(verb: string, price: number): string {
    const short = price - this.save.coins;
    return !price ? verb : short > 0 ? t("shop.short", { n: price, m: short }) : t("shop.price", { verb, n: price });
  }

  /** What a shop sells, as cards: shown in the shopkeeper's list and on the displays inside. */
  /** Everything this player wears: armour owned, and clothes put on. */
  private dressed(): string[] {
    return [...this.save.gear, ...this.save.outfit];
  }

  /** A garment to buy, put on or take off. */
  private tryAction(onClick: () => void): Card["actions"][number] {
    return { label: t("shop.try"), look: true, onClick };
  }

  /** wearing something from a shop to see how it looks: the Meebit turns in front of the camera */
  private trying = false;

  /** Look at something on yourself before buying it. From a shop's list, the list opens again after. */
  private async tryOn(kind: ShopKind, title: string, price: number, show: () => boolean | Promise<boolean>, back: () => void, buy: () => void): Promise<void> {
    if (this.trying) return;
    const listed = this.ui.isPanelOpen;
    if (listed) this.ui.closePanel();
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    this.trying = this.player.frozen = true;
    const p = this.player, yaw = p.yaw, cam = this.camYaw;
    p.yaw = cam; // face the camera, which already has a clear view
    const shown = await show();
    const bought = shown && (await this.ui.tryBar(title, this.priceLabel(t("shop.buy"), price), this.save.coins >= price));
    if (bought) buy();
    else back();
    this.trying = p.frozen = false;
    p.yaw = yaw;
    this.camYaw = cam;
    this.mode = "play";
    this.input.reset();
    if (listed) this.openShop(kind);
  }

  private clothesCard(c: ClothesDef, images = true): Card {
    const s = this.save, owned = s.clothes.includes(c.id), worn = s.outfit.includes(c.id);
    const change = () => {
      s.outfit = changeClothes(s.outfit, c.id);
      this.player.setGear(this.dressed());
      writeSave(s);
    };
    return {
      cost: owned ? undefined : c.price, title: tr(c.name), desc: tr(c.desc), icon: c.color, thumb: images ? itemThumb(c.id) : undefined, badge: worn ? t("shop.worn") : owned ? t("shop.owned") : undefined,
      actions: [owned ? { label: t(worn ? "shop.takeOff" : "shop.wear"), primary: !worn, onClick: change }
        : { label: this.priceLabel(t("shop.buy"), c.price), primary: true, disabled: s.coins < c.price, onClick: () => {
          if (!this.spend(c.price)) return;
          s.clothes.push(c.id);
          change();
        } }, ...(owned ? [] : [this.tryAction(() => this.tryOn("clothes", tr(c.name), c.price, () => {
          this.player.setGear([...s.gear, ...changeClothes(s.outfit, c.id)]);
          return true;
        }, () => this.player.setGear(this.dressed()), () => {
          if (!this.spend(c.price)) return;
          s.clothes.push(c.id);
          change();
        }))])],
    };
  }

  shopInfo(kind: ShopKind, images = true): { title: string; sub: string; cards: () => Card[] } {
    const s = this.save;
    switch (kind) {
      case "armory":
        return { title: t("armory.title"), sub: t("armory.sub"), cards: () => WEAPONS.map((w): Card => {
          const level = s.weapons[w.id];
          const owned = level !== undefined;
          const cost = owned ? upgradeCost(w.price, level) : w.price;
          const actions: Card["actions"] = [];
          if (!owned) {
            actions.push({ label: this.priceLabel(t("shop.buy"), w.price), primary: true, disabled: s.coins < w.price, onClick: () => {
              if (!this.spend(w.price)) return;
              s.weapons[w.id] = 1;
              s.weapon = w.id;
              this.player.setWeapon(w);
              writeSave(s);
            } });
          } else {
            if (s.weapon !== w.id) actions.push({ label: t("shop.equip"), primary: true, onClick: () => {
              s.weapon = w.id;
              this.player.setWeapon(w);
              writeSave(s);
            } });
            actions.push(level >= WEAPON_MAX_LEVEL
              ? { label: t("shop.max"), disabled: true, onClick: () => {} }
              : { label: this.priceLabel(t("shop.upgrade", { l: "★".repeat(level + 1) }), cost), disabled: s.coins < cost, onClick: () => {
                if (!this.spend(cost)) return;
                s.weapons[w.id] = level + 1;
                writeSave(s);
              } });
          }
          return {
            title: tr(w.name), desc: tr(w.desc), icon: hex(w.color), thumb: images ? itemThumb(w.id) : undefined,
            badge: owned ? stars(level, WEAPON_MAX_LEVEL) + (s.weapon === w.id ? " · " + t("shop.equipped") : "") : undefined,
            tier: this.tierTag(weaponTier(w)), bars: this.weaponBars(w, level ?? 1, owned), more: this.weaponStats(w, level ?? 1),
            cost: level === WEAPON_MAX_LEVEL ? undefined : cost,
            gain: this.dps(w, owned ? Math.min(level + 1, WEAPON_MAX_LEVEL) : 1), beats: Math.max(...WEAPONS.map((x) => (s.weapons[x.id] === undefined ? 0 : this.dps(x, s.weapons[x.id])))),
            actions,
          };
        }) };
      case "magic":
        return { title: t("magic.title"), sub: t("magic.sub"), cards: () => SPELLS.map((sp): Card => {
          const level = s.spells[sp.id];
          const owned = level !== undefined;
          const cost = owned ? upgradeCost(sp.price || 60, level) : sp.price;
          const actions: Card["actions"] = [];
          if (!owned) {
            actions.push({ label: this.priceLabel(t("shop.learn"), sp.price), primary: true, disabled: s.coins < sp.price, onClick: () => {
              if (!this.spend(sp.price)) return;
              s.spells[sp.id] = 1;
              s.spellSlots.push(sp.id);
              s.spell = sp.id;
              writeSave(s);
            } });
          } else {
            if (s.spell !== sp.id) actions.push({ label: t("shop.choose"), primary: true, onClick: () => {
              s.spell = sp.id;
              writeSave(s);
            } });
            actions.push(level >= SPELL_MAX_LEVEL
              ? { label: t("shop.max"), disabled: true, onClick: () => {} }
              : { label: this.priceLabel(t("shop.upgrade", { l: `${level + 1}★` }), cost), disabled: s.coins < cost, onClick: () => {
                if (!this.spend(cost)) return;
                s.spells[sp.id] = level + 1;
                writeSave(s);
              } });
          }
          const stats = sp.kind === "heal"
            ? [t("stat.heals", { n: Math.round(sp.heal! * spellPower(level ?? 1)) }), ...(sp.regen ? [t("stat.regen", { n: Math.round(sp.regen * spellPower(level ?? 1)), s: sp.duration ?? 5 })] : [])]
            : sp.kind === "shield" ? [t("stat.shield", { n: Math.round((sp.block ?? 0.7) * 100), s: sp.duration ?? 5 })]
            : sp.kind === "blink" ? [t("stat.blink", { n: +blinkDistance(sp, level ?? 1).toFixed(1) }), ...(sp.block ? [t("stat.shield", { n: Math.round(sp.block * 100), s: sp.duration ?? 5 })] : [])]
            : [t("stat.damage", { n: this.spellHit(sp, level ?? 1) + (sp.count && sp.count > 1 ? ` ×${sp.count}` : "") })];
          stats.push(t("stat.mana", { n: sp.mana }), t("stat.cooldown", { n: sp.cooldown }));
          const slot = s.spellSlots.indexOf(sp.id);
          return {
            title: tr(sp.name), desc: tr(sp.desc), icon: hex(sp.color), thumb: images ? itemThumb(sp.id) : undefined, stats, actions,
            cost: level === SPELL_MAX_LEVEL ? undefined : cost, gain: owned ? undefined : sp.price,
            badge: owned ? `${stars(level, SPELL_MAX_LEVEL)} · ${this.spellKey(slot)}${s.spell === sp.id ? t("shop.selected") : ""}` : undefined,
          };
        }) };
      case "heal":
        return { title: t("heal.title"), sub: t("heal.sub"), cards: () => ITEMS.map((it): Card => {
          const price = it.id === "heart" ? heartPrice(s.hearts) : it.price;
          const full = it.id === "heart" && s.hearts >= MAX_HEARTS;
          const have = it.id === "hp-potion" ? s.potions.hp : it.id === "mana-potion" ? s.potions.mana : s.hearts;
          return {
            title: tr(it.name), desc: tr(it.desc), thumb: images ? itemThumb(it.id) : undefined,
            icon: it.id === "hp-potion" ? "#ff5a5a" : it.id === "mana-potion" ? "#5a8aff" : "#ff4f8a",
            cost: full ? undefined : price,
            badge: it.id === "heart" ? t("shop.maxHp", { n: this.maxHp }) : t("shop.have", { n: have }),
            actions: [full ? { label: t("shop.hpFull"), disabled: true, onClick: () => {} } : { label: this.priceLabel(t("shop.buy"), price), primary: true, disabled: s.coins < price, onClick: () => {
              if (!this.spend(price)) return;
              if (it.id === "hp-potion") s.potions.hp++;
              else if (it.id === "mana-potion") s.potions.mana++;
              else {
                s.hearts++;
                this.player.hp = this.maxHp;
              }
              writeSave(s);
            } }],
          };
        }) };
      case "gear":
        return { title: t("gear.title"), sub: t("gear.sub"), cards: () => GEAR.map((g): Card => {
          const owned = g.kind !== "bomb" && s.gear.includes(g.id);
          return {
            title: tr(g.name), desc: tr(g.desc), thumb: images ? itemThumb(g.id) : undefined, icon: g.id.startsWith("crystal") ? "#7de3ff" : g.kind === "armor" ? "#b8c0c8" : g.id === "nuke" ? "#6a9a3a" : g.id === "bomb" ? "#1d1a26" : g.id === "boots" ? "#8a4a2a" : "#3aa84a",
            cost: owned ? undefined : g.price,
            gain: g.armor && !owned ? g.armor - Math.max(0, ...GEAR.filter((x) => x.part === g.part && s.gear.includes(x.id)).map((x) => x.armor ?? 0)) : undefined,
            stats: g.damage ? [t("stat.damage", { n: g.damage * this.power }), t("stat.blast", { n: g.blast! })] : undefined,
            badge: g.id === "nuke" ? t("shop.have", { n: s.nukes }) : g.id === "bomb" ? t("shop.have", { n: s.bombs }) : owned ? t("shop.owned") : undefined,
            actions: [owned
              ? { label: "✓ " + t("shop.owned"), disabled: true, onClick: () => {} }
              : { label: this.priceLabel(t("shop.buy"), g.price), primary: true, disabled: s.coins < g.price, onClick: () => {
                if (!this.spend(g.price)) return;
                if (g.id === "bomb") s.bombs++;
                else if (g.id === "nuke") s.nukes++;
                else {
                  s.gear.push(g.id);
                  this.player.setGear(this.dressed());
                }
                writeSave(s);
              } }],
          };
        }) };
      case "clothes":
        return { title: t("clothes.title"), sub: t("clothes.sub"), cards: () => CLOTHES.map((c) => this.clothesCard(c, images)) };
      case "skins": {
        const wear = (token: number) => this.wear(token);
        let found = 0; // the number typed in "any Meebit", shown with its type and price before buying
        return { title: t("skins.title"), sub: t("skins.sub"), cards: () => {
          const wallet = this.walletTokens();
          const skinCard = (token: number): Card => {
            const price = skinPrice(token), type = meebitType(token);
            const owned = s.skins.includes(token) || wallet.includes(token);
            return {
              title: `${t(skinLabel(token))} #${token}`, image: images ? meebitThumb(token, token === found) : undefined,
              badge: s.skin === token ? t("shop.worn") : owned ? t("shop.yours") : undefined,
              cost: owned ? undefined : price, tier: this.tierTag(TYPE_TIER[type]), desc: t(`type.${type}.desc`),
              stats: [t(type === "human" ? "type.common" : "type.rarity", { n: TYPE_COUNT[type].toLocaleString(getLang()) })],
              actions: [owned
                ? { label: s.skin === token ? t("shop.worn") : t("shop.wear"), primary: true, disabled: s.skin === token, onClick: () => wear(token) }
                : { label: this.priceLabel(t("shop.buy"), price), primary: true, disabled: s.coins < price, onClick: () => {
                  if (!this.spend(price)) return;
                  s.skins.push(token);
                  wear(token);
                } }, ...(owned ? [] : [this.tryAction(() => this.tryOn("skins", `${t(skinLabel(token))} #${token}`, price,
                  () => this.showSkin(token), () => void this.showSkin(s.skin), () => {
                    if (!this.spend(price)) return void this.showSkin(s.skin);
                    s.skins.push(token);
                    wear(token);
                  }))])],
            };
          };
          const cards = [...SKINS.map((k) => k.token), ...s.skins.filter((t) => !SKINS.some((k) => k.token === t))].map(skinCard);
          cards.push({ title: t("wal.title"), desc: t("wal.intro"), icon: "#f0b040", actions: [{
            label: t(s.wallet ? "wal.button" : "wal.connect"), primary: true, onClick: () => {
              this.ui.closePanel();
              void this.openWallet();
            },
          }] });
          cards.push({
            title: t("shop.any"), desc: t("shop.any.desc"),
            input: { placeholder: t("shop.number"), min: 1, max: 20000 },
            actions: [{ label: t("shop.see"), primary: true, onClick: (v) => {
              try {
                found = checkToken(Number(v));
                setTimeout(() => document.querySelector("#panel .cards")?.scrollTo({ top: 1e6, behavior: "smooth" })); // its card comes last
              } catch {
                this.ui.toast(t("shop.badNumber"), t("shop.badNumber.sub"));
              }
            } }],
          });
          if (found) cards.push(skinCard(found));
          return cards;
        } };
      }
    }
  }
  /** Walk into a shop. */
  // ---- Training rooms --------------------------------------------------------

  private trainingKind: TrainingKind = "archery";
  /** a 30-second challenge under way */
  private challenge: { score: number; left: number } | null = null;

  private makeTraining(kind: TrainingKind): Area {
    this.trainingKind = kind;
    this.challenge = null;
    return buildTraining(kind, {
      leave: () => {
        this.challenge = null;
        const d = trainingDoor(kind);
        this.goVillage(d.at, d.yaw);
      },
      talk: () => void this.talkToCoach(kind),
      start: () => this.startChallenge(),
      score: (points, at) => {
        this.effects.text(at.clone().setY(at.y + 0.5), `+${points}`, "gold");
        this.effects.burst(at, 0xffd23f, 8, 2.5, 0.1, true);
        if (this.challenge) this.challenge.score += points;
      },
    });
  }

  private async talkToCoach(kind: TrainingKind): Promise<void> {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    const best = this.save.training?.[kind] ?? 0;
    await this.ui.dialog(t(`train.${kind}`), [t(`train.${kind}.p1`), t("train.p2"), t("train.best", { n: best })], ["OK"], t(`train.${kind}.coach`));
    this.mode = "play";
    this.input.reset();
  }

  private startChallenge(): void {
    if (this.challenge) return;
    this.challenge = { score: 0, left: 30 };
    audio.play("portal");
    this.ui.toast(t("train.go"), t("train.go.sub"), 2.5);
  }

  /** Count the challenge down; at the end, keep the best score (and dance for a record). */
  private updateChallenge(dt: number): void {
    const c = this.challenge;
    if (!c || this.area?.kind !== "training") return;
    c.left -= dt;
    if (c.left > 0) return;
    this.challenge = null;
    const kind = this.trainingKind;
    const best = this.save.training?.[kind] ?? 0;
    // A few coins for the effort, a few more for a record.
    const coins = trainingCoins(c.score, c.score > best);
    this.save.coins += coins;
    if (coins) writeSave(this.save);
    const won = coins ? t("train.coins", { n: coins }) + " " : "";
    if (c.score > best) {
      this.save.training = { ...this.save.training, [kind]: c.score };
      writeSave(this.save);
      audio.play("levelup");
      this.player.dance();
      this.ui.toast(t("train.record", { n: c.score }), won + t("train.record.sub", { old: best }), 4);
    } else {
      audio.play("coin");
      this.ui.toast(t("train.over", { n: c.score }), won + t("train.best", { n: best }), 3.5);
    }
  }

  private enterShop(kind: ShopKind): void {
    this.go(() => this.makeShopRoom(kind));
  }

  private shopKind: ShopKind = "armory";

  private makeShopRoom(kind: ShopKind): Area {
    this.shopKind = kind;
    const info = this.shopInfo(kind, false);
    return buildShopRoom(kind, info.title, {
      talk: () => void this.talkToKeeper(kind),
      leave: () => {
        const base = this.home !== "earth", d = base ? baseShopDoor(this.home === "moon" ? MOON_SHOPS : MARS_SHOPS, kind) : shopDoor(kind);
        if (base) this.goBase(d.at, d.yaw);
        else this.goVillage(d.at, d.yaw);
      },
      card: (i) => this.picked(this.shopInfo(kind, false).cards())[i] ?? null,
      use: (i) => {
        const card = this.shopInfo(kind, false).cards()[i];
        const act = card?.actions.find((a) => a.look) ?? card?.actions.find((a) => !a.disabled);
        const at = this.player.position.clone().setY(2.3);
        if (!act) {
          this.effects.text(at, t("shop.cannot"), "mana");
          return;
        }
        act.onClick();
        if (act.look) return;
        this.effects.burst(at.setY(1.2), 0xffd23f, 16, 3, 0.1, true);
        this.effects.text(at.setY(2.4), "✓", "gold");
      },
    });
  }

  /** The shopkeeper explains what they sell and how it works, then can show the full list. */
  private async talkToKeeper(kind: ShopKind): Promise<void> {
    if (this.mode !== "play") return;
    this.input.reset();
    const k = `keeper.${kind}` as const;
    const choice = await this.ui.dialog(t(`${k}.title`), [t(`${k}.p1`), t(`${k}.p2`)],
      [t("keeper.list"), t("keeper.thanks")], t(`${k}.name`));
    this.input.reset();
    if (choice === 0) this.openShop(kind);
  }

  /** Put this account's best level on the shared leaderboard. */
  private async publishScore(): Promise<void> {
    const acc = currentAccount();
    if (!acc?.token || !this.playerName) return; // never publish a nameless line
    const best = Math.max(this.save.bestFloor, this.save.floor);
    // A device with an older game must not lower what another device already reached.
    const online = await getMyScore(acc.token);
    await putScore(acc.token, this.playerName, Math.max(best, online?.floor ?? 1), this.save.skin);
  }


  /** The strongest players, with the level each has reached. */
  async showLeaderboard(): Promise<void> {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    // The list from last time at once, then the latest when the relays have answered.
    const me = this.myId;
    const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
    const table = (all: Score[], fresh: boolean) => {
      const list = withoutDoubles(all, me);
      const mine = Math.max(this.save.bestFloor, this.save.floor), at = list.find((x) => x.id === me);
      if (at) at.floor = Math.max(at.floor, mine);
      else if (me && list.length) list.push({ id: me, name: this.playerName, floor: mine });
      list.sort((a, b) => b.floor - a.floor || a.name.localeCompare(b.name));
      // The first twenty, and yourself with your rank when you're further down.
      const rank = list.findIndex((x) => x.id === me), top = list.slice(0, 20);
      if (rank >= 20) top.push(list[rank]);
      return `<div id="lb-list">${fresh ? "" : `<p class="lb-wait">${esc(t(top.length ? "lb.updating" : "lb.loading"))}</p>`}${top.length ? `<table class="lb">${top.map((sc, i) => `<tr class="${sc.id === me ? "me" : ""}"><td class="rank"><b class="${i < 3 ? `m${i + 1}` : ""}">${(sc.id === me ? rank : i) + 1}</b></td>
        <td class="who">${faceImg(sc.id === me ? this.save.skin : sc.skin || knownSkin(sc.id))}${esc(sc.name)}</td><td class="lvl">${esc(this.floorTitle(sc.floor))}</td></tr>`).join("")}</table>` : fresh ? `<p>${esc(t("lb.empty"))}</p>` : ""}</div>`;
    };
    void Promise.all([getScores(200), this.publishScore()]).then(([list]) => {
      if (list.length) saveScores(list);
      const el = document.getElementById("lb-list");
      if (el) el.outerHTML = table(list.length ? list : savedScores(), true);
      fillFaces();
    });
    const shown = this.ui.dialog(t("lb.title"), [t("lb.sub")], ["OK"], undefined, table(savedScores(), false));
    fillFaces();
    await shown;
    this.mode = "play";
    this.input.reset();
  }

  /** The bag: switch to any weapon or spell you own, drink a potion, see your gear. */
  openInventory(): void {
    if (this.mode !== "play" || this.player.dead) return;
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    const s = this.save;
    this.ui.panel(t("inv.title"), t("inv.sub"), () => {
      const cards: Card[] = [];
      for (const w of WEAPONS.filter((w) => s.weapons[w.id] !== undefined)) {
        const level = s.weapons[w.id];
        const on = s.weapon === w.id;
        cards.push({
          tab: t("inv.weapons"), title: tr(w.name), icon: hex(w.color), thumb: () => itemThumb(w.id), badge: stars(level, WEAPON_MAX_LEVEL) + (on ? " · " + t("shop.equipped") : ""),
          desc: tr(w.desc), tier: this.tierTag(weaponTier(w)), bars: this.weaponBars(w, level), more: this.weaponStats(w, level),
          actions: [{ label: on ? "✓ " + t("shop.equipped") : t("shop.equip"), primary: !on, disabled: on, onClick: () => {
            s.weapon = w.id;
            this.player.setWeapon(w);
            writeSave(s);
          } }],
        });
      }
      s.spellSlots.forEach((id, i) => {
        const sp = SPELLS.find((x) => x.id === id);
        if (!sp) return;
        const on = s.spell === id;
        cards.push({
          tab: t("inv.spells"), title: tr(sp.name), icon: hex(sp.color), thumb: () => itemThumb(sp.id), badge: this.spellKey(i) + (on ? t("shop.selected") : ""),
          stats: [t("stat.mana", { n: sp.mana })],
          actions: [{ label: on ? "✓" : t("shop.choose"), primary: !on, disabled: on, onClick: () => {
            s.spell = id;
            writeSave(s);
          } }],
        });
      });
      cards.push(
        { tab: t("inv.items"), title: tr(ITEMS[0].name), thumb: itemThumb(ITEMS[0].id), icon: "#ff5a5a", badge: `×${s.potions.hp}`,
          actions: [{ label: t("inv.drink"), primary: true, disabled: !s.potions.hp || this.player.hp >= this.maxHp, onClick: () => this.usePotion("hp") }] },
        { tab: t("inv.items"), title: tr(ITEMS[1].name), thumb: itemThumb(ITEMS[1].id), icon: "#5a8aff", badge: `×${s.potions.mana}`,
          actions: [{ label: t("inv.drink"), primary: true, disabled: !s.potions.mana || this.player.mana >= this.player.maxMana, onClick: () => this.usePotion("mana") }] },
        { tab: t("inv.items"), title: tr(GEAR.find((g) => g.id === "bomb")!.name), thumb: itemThumb("bomb"), icon: "#1d1a26", badge: `×${s.bombs}`, desc: t("inv.bombHint"), actions: [] },
        ...(s.nukes ? [{ tab: t("inv.items"), title: tr(GEAR.find((g) => g.id === "nuke")!.name), thumb: itemThumb("nuke"), icon: "#6a9a3a", badge: `×${s.nukes}`, desc: t("inv.nukeHint"), actions: [] }] : []),
      );
      const worn = wornArmor(s.gear);
      for (const g of GEAR.filter((g) => g.kind !== "bomb" && s.gear.includes(g.id))) {
        cards.push({ tab: t("inv.outfit"), title: tr(g.name), desc: tr(g.desc), thumb: itemThumb(g.id), icon: g.id.startsWith("crystal") ? "#7de3ff" : "#b8c0c8", badge: g.kind === "armor" && !worn.includes(g) ? undefined : t("inv.worn"), actions: [] });
      }
      for (const c of CLOTHES) if (s.clothes.includes(c.id)) cards.push({ ...this.clothesCard(c), tab: t("inv.outfit") });
      // Dances: unlocked ones to play (G, Shift + number), the rest still to win.
      DANCE_LIST.forEach((d) => {
        const at = s.dances.indexOf(d.id);
        if (at < 0) {
          cards.push({ tab: t("inv.dances"), title: tr(d.name), state: "locked", thumb: iconUrl("dance"), desc: t("dance.lockedDesc", { floor: this.floorTitle(danceLevel(d.id)) }), icon: "#3a3450", actions: [] });
          return;
        }
        cards.push({ tab: t("inv.dances"), title: tr(d.name), thumb: iconUrl("dance"), icon: "#ff6fd8", badge: at < 9 ? t("dance.key", { n: at + 1 }) : undefined,
          actions: [{ label: t("dance.play"), primary: true, onClick: () => {
            this.ui.closePanel();
            setTimeout(() => this.danceNumber(at), 50);
          } }] });
      });
      return cards;
    }, () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
    }, () => s.coins);
  }

  /** Marks the best thing to buy with the coins there are or, if there is none, the next one to save up for. */
  private picked(cards: Card[]): Card[] {
    const better = cards.filter((c) => c.cost !== undefined && c.gain !== undefined && c.gain > (c.beats ?? 0) * 1.02);
    const now = better.filter((c) => c.cost! <= this.save.coins).sort((a, b) => b.gain! - a.gain!)[0];
    const later = now ? undefined : better.sort((a, b) => a.cost! - b.cost!)[0];
    return cards.map((c) => (c === now ? { ...c, pick: t("shop.best") } : c === later ? { ...c, pick: t("shop.goal") } : c));
  }

  /** A shop's cards in the order that helps: the best buy, what can be paid for, what's owned, then the rest by
   *  price. The order is set once, so that nothing moves under the finger after buying. */
  private shelves(cards: () => Card[]): () => Card[] {
    const rank = (c: Card) => (c.pick ? 0 : c.cost === undefined ? (c.badge ? 2 : 4) : c.cost <= this.save.coins ? 1 : 3);
    const first = this.picked(cards());
    const order = first.map((_, i) => i).sort((a, b) => rank(first[a]) - rank(first[b]) || (rank(first[a]) === 3 ? first[a].cost! - first[b].cost! : 0) || a - b);
    return () => {
      const now = this.picked(cards());
      return now.length === order.length ? order.map((i) => now[i]) : now;
    };
  }

  /** The full list, with everything the shop sells. */
  openShop(kind: ShopKind): void {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    const info = this.shopInfo(kind), sorted = this.shelves(info.cards);
    this.ui.panel(info.title, info.sub, sorted, () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
    }, () => this.save.coins);
  }


  // ---- Frame ---------------------------------------------------------------

  private tick(time: number): void {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const area = this.area!;
    const p = this.player;
    if (this.trip && p) {
      p.meebit.update(dt);
      this.trip.update(dt);
      this.trip.resize(this.stage.camera.aspect);
      this.mp.update(dt);
      this.input.endFrame();
      this.stage.renderer.render(this.trip.scene, this.trip.camera);
      return;
    }

    if (p) {
      this.playerSounds(p);
      const playing = this.mode === "play" && !this.ui.isPanelOpen && !this.timeUp;
      const input = this.input;
      p.frozen = !playing || p.dead;
      if (playing && !p.falling && !p.dead) {
        if (input.isDown("KeyJ") || input.isMouseDown(0)) this.tryAttack();
        if (input.wasPressed("KeyK") || input.wasPressed("KeyF") || input.wasClicked(2)) this.trySpell();
        // Crouch twice in a row: a roll.
        if ((input.wasDoublePressed("KeyC") || input.wasDoublePressed("ControlLeft")) && this.player.roll()) audio.play("jump2");
        if (input.wasPressed("Space") && this.player.jump()) audio.play(this.player.inAir && this.player.flipping ? "jump2" : "jump");
        const shift = input.isDown("ShiftLeft") || input.isDown("ShiftRight");
        for (let i = 0; i < SPELL_KEYS; i++) {
          if (!input.wasPressed(`Digit${i + 1}`)) continue;
          if (shift) this.danceNumber(i); // Shift + 1..9: that dance
          else if (this.save.spellSlots[i]) this.save.spell = this.save.spellSlots[i];
        }
        if (input.wasPressed("KeyH")) this.throwSpear();
        if (input.wasPressed("KeyL")) this.nextSpell();
        if (input.wasPressed("KeyG")) this.danceNext();
        if (input.wasPressed("KeyB")) this.throwBomb();
        if (input.wasPressed("KeyN")) this.throwBomb("nuke");
        if (input.wasPressed("KeyI")) this.openInventory();
        if (input.wasPressed("KeyP")) void this.openFriends();
        if (input.wasPressed("Enter")) this.openChat();
        if (input.wasPressed("KeyR")) this.usePotion("hp");
        if (input.wasPressed("KeyT")) this.usePotion("mana");
      }
      if (this.mode !== "title" && !this.ui.isPanelOpen && input.wasPressed("KeyV")) this.cycleView();
      this.steerCamera(dt, playing);
      const first = this.inFirst;
      this.film?.step(dt);
      p.update(dt, input, area.colliders, area.bound, this.camYaw, first ? this.camYaw + Math.PI : undefined);
      p.setFirstPerson(first);
      if (!first) this.hand.hide();

      // Rest in the village and the hall; mana always comes back.
      if (area.kind !== "floor" && !p.dead) p.hp = Math.min(this.maxHp, p.hp + 30 * dt);
      p.mana = Math.min(p.maxMana, p.mana + (area.kind === "floor" ? 5 : 30) * dt);
      for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);

      // What can be used from here?
      // Doors and people need E; portals take the player as soon as they step in.
      let near: Interactable | null = null;
      let inPortal = false;
      if (playing && !p.falling && !p.dead) {
        for (const it of area.interactables) {
          if (it.enabled && !it.enabled()) continue;
          const d = Math.hypot(p.position.x - it.x, p.position.z - it.z);
          if (it.auto) {
            if (d < it.r) {
              inPortal = true;
              // Only when walking in: a monster's hit knocking you into a door doesn't count.
              if (this.portalArmed && p.walking) {
                this.portalArmed = false;
                it.action();
              }
            } else if (d < it.r + 2.5 && !near) near = it;
          } else if (d < it.r) near = it;
        }
        if (!inPortal) this.portalArmed = true;
        if (!near && area.kind !== "floor") near = this.personNear(p.position);
      }
      if (playing && this.pending.length && !p.falling && !p.dead) void this.showPending();
      this.ui.prompt(near?.label ?? null, !near?.auto, near?.detail?.());
      // The mouse hint: only for a few seconds, and only until the mouse has been used once.
      if (input.locked && !this.mouseKnown) {
        this.mouseKnown = true;
        try {
          localStorage.setItem("tower-monster-mouse-ok", "1");
        } catch {
          /* ignore */
        }
      }
      this.ui.mouseHint(playing && !this.mouseKnown && performance.now() < this.mouseHintUntil && !document.body.classList.contains("touch"));
      if (playing && input.wasPressed("char:m")) document.getElementById("btn-menu")?.click();
      document.body.classList.toggle("playing", playing && !p.dead);
      if (near && !near.auto && input.wasPressed("KeyE")) near.action();
      else if (playing && this.cleared && area.kind === "floor" && !p.dead && input.wasPressed("KeyE")) this.climbOn();
      if (playing && !p.dead && !p.falling) this.coach();

      // Monsters.
      const targets = this.mp.targets(!p.dead && this.mode === "play" && !this.timeUp, p.position);
      let acting: Monster | null = null;
      const ctx = {
        targets, playerAlive: targets.length > 0,
        others: this.monsters, colliders: area.colliders, bound: area.bound,
        hitPlayer: (dmg: number, from: Vector3, target: string) => {
          if (target !== targets[0]?.id || p.dead) return this.mp.sendHurt(target, dmg, from, "melee");
          if (p.dodging) this.effects.text(p.position.clone().setY(p.position.y + 2.2), t("fx.dodge"), "heal");
          else {
            this.foe = acting;
            p.hurt(this.armored(dmg), from);
          }
        },
        shoot: (from: Vector3, dir: Vector3, dmg: number, color: number) => {
          this.shoot(from, dir.clone().multiplyScalar(9), dmg, false, undefined, color);
          this.projectiles[this.projectiles.length - 1].by = acting;
        },
        boom: (at: Vector3, radius: number, color: number) => {
          this.effects.ring(at, color, radius);
          this.effects.burst(at.clone().setY(0.2), 0x9a8a78, 16, 5, 0.16);
          audio.play("boom");
        },
      };
      for (const m of this.monsters) {
        acting = m;
        m.update(dt, ctx, this.stage.camera);
      }
      if (this.monsters.length > 3) this.monsters.map((m) => ({ m, d: m.position.distanceToSquared(p.position) })).sort((a, b) => a.d - b.d).forEach(({ m }, i) => (m.labelled = i < 3));
      else for (const m of this.monsters) m.labelled = true;
      this.monsters = this.monsters.filter((m) => {
        if (m.gone) m.dispose();
        return !m.gone;
      });
      this.updateProjectiles(dt);
      this.updateBombs(dt);
      this.updateSpellEffects(dt);
      this.mp.update(dt);
      // The team moves on together: when one goes through the gate, everybody follows.
      if (playing && !p.dead && area.kind === "floor" && this.mp.mateRoom(this.floor) > this.room) this.enterRoom(this.room + 1);

      if (p.dead && this.mode === "play") {
        if (!this.soul) {
          this.soul = new Soul(this.stage.scene);
          audio.play("death");
          this.effects.burst(p.position.clone().setY(1), 0xff5a5a, 22, 4, 0.14);
          document.body.classList.add("dying");
        }
        this.deadFor += dt;
        if (this.deadFor > DEATH_TIME) void this.died(); // once the soul has left
      }
      if (this.soul) {
        if (this.mode !== "play") this.deadFor += dt;
        this.soul.update(this.deadFor, p.position, this.stage.camera.position);
      }

      this.updateHud();
      this.updateCamera(dt);
      const away = Math.hypot(p.position.x, p.position.z);
      const goal = playing && !p.dead && !p.falling ? this.goal() : null;
      this.ui.guide(area.kind === "floor" && this.cleared && playing && !p.dead && away > 2.5 ? _guide.set(0, away > 7 ? 3 : 2.2, 0)
        : area.kind === "floor" && this.roomDone && !this.cleared && playing && !p.dead ? (Math.hypot(p.position.x, p.position.z + reach(area.bound)) > 6 ? _guide.set(0, 3, 0.6 - reach(area.bound)) : null)
        : goal && Math.hypot(p.position.x - goal.x, p.position.z - goal.z) > 2.5 ? _guide.set(goal.x, 3, goal.z) : null, this.stage.camera);
    }

    if (!p) this.homeScene?.update(dt);
    area.update(dt, p ? p.position : new Vector3(0, 0, 30), this.stage.camera.position);
    this.effects.update(dt);
    this.updateChallenge(dt);
    this.input.endFrame();
    if (!this.walletOpen) this.stage.render(); // else the last image stays, behind the wallet window
  }

  private updateHud(): void {
    const p = this.player, s = this.save, area = this.area!;
    this.ui.setBars(p.hp, this.maxHp, p.mana, p.maxMana);
    this.ui.setCoins(s.coins);
    document.body.classList.toggle("has-spear", this.weaponInHand().style === "spear");
    const alive = this.monsters.filter((m) => m.alive).length;
    this.ui.setRooms(area.kind === "floor" ? { at: this.room, of: ROOMS, done: this.roomDone, guardian: hasGuardian(this.floor) } : null);
    if (area.kind === "floor") {
      this.ui.setLocation(`${area.name} · ${tr(themeOf(this.floor).name)}`,
        this.cleared ? t("floor.done") : this.roomDone ? t("room.go") : t("floor.left", { n: alive }));
    } else if (area.kind === "shop") {
      this.ui.setLocation(area.name, t("shop.inside"));
    } else if (area.kind === "training") {
      const best = this.save.training?.[this.trainingKind] ?? 0;
      this.ui.setLocation(area.name, this.challenge
        ? t("train.running", { n: this.challenge.score, s: Math.ceil(this.challenge.left) })
        : t("train.best", { n: best }));
    } else if (area.kind === "lobby") {
      this.ui.setLocation(area.name, this.unlockedFloors() === 1 ? t("goal.portal") : this.unlockedFloors() >= END_FLOOR ? t("soon.title") : t("lobby.goal", { floor: this.floorTitle(s.floor) }));
    } else {
      const goal = this.goal()?.goal;
      this.ui.setLocation(area.name, goal === "tower" || goal === "armory" ? t(`goal.${goal}`) : "");
    }
    const boss = this.monsters.find((m) => m.boss && m.alive);
    this.ui.setBoss(boss?.name ?? null, boss?.hp, boss?.maxHp);
    const w = this.weaponInHand();
    // A short bar: the weapon, the spell in hand, and only the items you have.
    const sp = SPELLS.find((x) => x.id === s.spell);
    const slots: Slot[] = [{ key: "J", label: `${tr(w.name)} ${"★".repeat(s.weapons[w.id] ?? 0)}`.trim(), color: hex(w.color), thumb: itemThumb(w.id) }];
    if (sp) {
      const n = s.spellSlots.length;
      slots.push({ key: "K", label: n > 1 ? `${tr(sp.name)} ⇄` : tr(sp.name), color: hex(sp.color), thumb: itemThumb(sp.id), selected: true,
        cooldown: (this.cooldowns[sp.id] ?? 0) / sp.cooldown });
    }
    if (s.potions.hp) slots.push({ key: "R", label: t("slot.health"), color: "#ff5a5a", thumb: itemThumb("hp-potion"), count: s.potions.hp });
    if (s.potions.mana) slots.push({ key: "T", label: t("slot.mana"), color: "#5a8aff", thumb: itemThumb("mana-potion"), count: s.potions.mana });
    if (s.bombs) slots.push({ key: "B", label: t("slot.bomb"), color: "#ffb347", thumb: itemThumb("bomb"), count: s.bombs });
    if (s.nukes) slots.push({ key: "N", label: t("slot.nuke"), color: "#8aff3a", thumb: itemThumb("nuke"), count: s.nukes });
    this.ui.setSlots(slots);
  }

  cycleView(): void {
    this.view = VIEWS[(VIEWS.indexOf(this.view) + 1) % VIEWS.length];
    // Into first person: look the way the Meebit faces.
    if (this.view === "first" && this.player) {
      this.camYaw = this.player.yaw + Math.PI;
      this.fpsPitch = -0.1;
    }
    try {
      localStorage.setItem(VIEW_KEY, this.view);
    } catch {
      /* no storage */
    }
    this.ui.toast(t("view.label", { v: t(`view.${this.view}`) }), "", 1.2);
    this.ui.setViewLabel(t(`view.${this.view}`));
  }

  private setFov(fov: number): void {
    const cam = this.stage.camera;
    if (Math.abs(cam.fov - fov) < 0.01) return;
    cam.fov += (fov - cam.fov) * 0.25;
    cam.updateProjectionMatrix();
  }

  /** Mouse turns the camera round the player (when captured), the wheel zooms. */
  private steerCamera(dt: number, playing: boolean): void {
    const { dx, dy, wheel } = this.input.takeMouse();
    if (!playing) return;
    if (dx || dy) this.mouseIdle = 0;
    else this.mouseIdle += dt;
    this.camYaw -= dx * 0.0035;
    if (this.view === "first") this.fpsPitch = MathUtils.clamp(this.fpsPitch - dy * 0.003, -1.2, 1.2);
    else {
      // Outdoors, once the camera is down at the player's feet, dragging on looks up at the sky.
      const base = VIEW_CFG[this.view].village[1], level = LOW_PITCH - base;
      const sky = OUTDOORS.includes(this.area!.kind) && this.view !== "top";
      this.pitchAdjust = MathUtils.clamp(this.pitchAdjust + dy * 0.003, sky ? level - 0.95 : -0.5, 0.6);
      // Walking off brings the view back down to the way ahead.
      if (sky && this.pitchAdjust < level && this.mouseIdle > 0.8 && this.player.meebit.animator.current?.travel) {
        this.pitchAdjust = Math.min(level, this.pitchAdjust + dt * 0.9);
      }
    }
    // Zoom in every view: wheel, +/- keys or the on-screen buttons.
    const k = this.input;
    let steps = wheel;
    if (k.wasPressed("Equal") || k.wasPressed("NumpadAdd")) steps -= 1;
    if (k.wasPressed("Minus") || k.wasPressed("NumpadSubtract")) steps += 1;
    if (steps) this.zoom = MathUtils.clamp(this.zoom * Math.pow(1.15, steps), 0.35, 2.2);
    // Behind the player without the mouse: swing round behind them as they run.
    const p = this.player;
    if (this.view === "behind" && this.mouseIdle > 1.5 && p.meebit.animator.current?.travel) {
      const target = p.yaw + Math.PI;
      const d = MathUtils.euclideanModulo(target - this.camYaw + Math.PI, Math.PI * 2) - Math.PI;
      this.camYaw += d * Math.min(1, dt * 1.5);
    }
  }

  private readonly hand: HandView;

  /** Looking through the Meebit's eyes right now. */
  private get inFirst(): boolean {
    const p = this.player;
    return this.view === "first" && !!p && !this.film && !this.trying && !p.falling && !p.dead && !p.motion?.startsWith("dance-");
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const cam = this.stage.camera;
    const area = this.area!;
    if (this.film) {
      this.film.shoot(cam, dt);
      this.setFov(cam.aspect < 1 ? 58 : 44);
      this.stage.followWithSun(area.rocket!.x, area.rocket!.z);
      this.placeNameTag();
      return;
    }
    const inTower = !OUTDOORS.includes(area.kind);
    const look = p.position.clone().setY(p.position.y + (p.dead ? 0.9 : 1));
    this.camLook.lerp(look, p.falling ? 1 : Math.min(1, dt * 8));
    if (this.trying) p.yaw += dt * 0.8;
    if (this.inFirst) {
      // In the Meebit's head, looking where it faces. Zoom narrows the field of view.
      const fwd = p.forward();
      const eye = p.position.clone().addScaledVector(fwd, 0.1).setY(p.position.y + p.meebit.height * 0.86 - (p.ducking ? (p.rolling ? 0.7 : 0.3) : 0) + this.hand.bob);
      cam.position.copy(eye);
      const c = Math.cos(this.fpsPitch);
      cam.lookAt(eye.clone().add(new Vector3(fwd.x * c, Math.sin(this.fpsPitch), fwd.z * c)));
      this.setFov(MathUtils.clamp(72 * this.zoom, 20, 100));
      cam.updateMatrixWorld();
      this.hand.update(dt, p, this.weaponInHand(), SPELLS.find((s) => s.id === this.save.spell)?.color ?? 0xffffff, cam, this.fpsPitch);
      this.camLook.copy(look);
      this.camDist = 0.5;
      this.stage.followWithSun(p.position.x, p.position.z);
      this.placeNameTag();
      return;
    }
    this.setFov(40);
    // First person steps out of the body to watch it fall, dance or die.
    const view = this.view === "first" ? "behind" : this.view;
    const [dist, pitch] = p.dead ? DEATH_CFG : this.trying ? TRY_CFG : p.falling && p.position.y > 6 ? FALL_CFG : VIEW_CFG[view][inTower ? "tower" : "village"];
    const k = Math.min(1, dt * 3);
    if (p.dead) this.camYaw += dt * 0.22; // turn slowly round the body
    this.camDist += ((p.dead || this.trying ? dist : dist * this.zoom) - this.camDist) * k;
    const free = !p.dead && !this.trying;
    const wanted = pitch + (free ? this.pitchAdjust : 0);
    this.camPitch += (MathUtils.clamp(wanted, LOW_PITCH, 1.48) - this.camPitch) * k;
    const door = this.doorway;
    if (door) {
      const moved = Math.hypot(p.position.x - door.at.x, p.position.z - door.at.z);
      const turned = Math.abs(MathUtils.euclideanModulo(this.camYaw - door.yaw + Math.PI, Math.PI * 2) - Math.PI);
      // Far enough from the wall, or looking another way: the camera is free again (and eases back out).
      if (moved > 7 || turned > 1.1 || inTower || p.dead) this.doorway = null;
      else {
        this.camDist = Math.min(this.camDist, DOORWAY_DIST + moved * 1.15);
      }
    }
    this.lookUp += ((free && !inTower && !p.falling ? Math.max(0, LOW_PITCH - wanted) : 0) - this.lookUp) * Math.min(1, dt * 8);
    const flat = Math.cos(this.camPitch) * this.camDist;
    const offset = new Vector3(Math.sin(this.camYaw) * flat, Math.sin(this.camPitch) * this.camDist, Math.cos(this.camYaw) * flat);
    // Close behind the player, look a little ahead of them.
    const shift = view === "behind" && !p.falling && !p.dead && !this.trying
      ? new Vector3(-Math.sin(this.camYaw) * 2.5, 0.3, -Math.cos(this.camYaw) * 2.5).multiplyScalar(MathUtils.clamp((this.camDist - 1.5) / 4, 0.15, 1)) // close up: look at the player
      : new Vector3();
    this.lookShift.lerp(shift, Math.min(1, dt * 6));
    cam.position.copy(this.camLook).add(offset);
    // Close to the player inside the tower: stay under the ceiling and within the walls.
    if (inTower && this.camDist < 9) {
      cam.position.y = Math.min(cam.position.y, 5.2);
      keepIn(cam.position, area.bound, 0.4);
    }
    const shake = p.shakeAmount;
    if (shake > 0) cam.position.add(new Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    cam.lookAt(this.camLook.clone().add(this.lookShift));
    if (this.lookUp > 0.001) cam.rotateX(this.lookUp);
    this.stage.followWithSun(p.position.x, p.position.z);
    this.placeNameTag();
  }

  private placeNameTag(): void {
    const p = this.player;
    const show = !!this.playerName && !p.dead && this.view !== "first" && this.mode !== "title";
    this.nameTag.style.display = show ? "" : "none";
    if (!show) return;
    this.nameTag.textContent = this.playerName;
    placeOnScreen(this.nameTag, p.position.clone().setY(p.position.y + p.meebit.height + 0.35), this.stage.camera);
  }


}
