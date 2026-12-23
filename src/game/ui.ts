import type { Camera, Vector3 } from "three";
// All the HTML on top of the 3D view, in French or English.

/** The account token in a pasted link, or a typed code (dashes, spaces and capitals allowed). */
export function accountTokenFrom(raw: string): string {
  const fromLink = raw.match(/account=([a-z0-9]+)/i)?.[1];
  const token = (fromLink ?? raw).toLowerCase().replace(/[^a-z0-9]/g, "");
  return /^[a-z0-9]{16,40}$/.test(token) ? token : "";
}

/** A token written in groups of four, easier to read and type: abcd-efgh-... */
export function accountCode(token: string): string {
  return token.match(/.{1,4}/g)!.join("-").toUpperCase();
}
import { pokeTheMonster } from "./egg";
import { getLang, Lang, setLang, t } from "./i18n";
import { createAccount, deleteAccount, importAccount, lastAccountId, listAccounts, peekFloor, peekSkin, parentCodeOf, parentCodes } from "./save";
import { faceImg, fillFaces } from "./faces";
import { EXTRA_MIN, parseAge } from "./playtime";
import { icon } from "./icons";
import { levelShort, levelTitle } from "./levels";

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;

/** chat lines kept per account */
const CHAT_KEEP = 100;

const tierTag = (r: Card["tier"]): string => (r ? `<div class="tier" style="--t:${r.color}">${esc(r.label)}</div>` : "");

function barsHtml(bars?: Card["bars"]): string {
  if (!bars?.length) return "";
  const w = (n: number) => `${Math.round(100 * Math.min(1, Math.max(0.04, n)))}%`;
  return `<div class="bars">${bars.map((b) => `<div class="stat-bar"><span>${esc(b.label)}</span><i>${b.next ? `<u style="width:${w(b.next)}"></u>` : ""}<b style="width:${w(b.value)}"></b></i><em>${esc(b.text)}</em></div>`).join("")}</div>`;
}

export interface CardAction {
  /** only shows it on you: nothing is bought */
  look?: boolean;
  label: string;
  disabled?: boolean;
  primary?: boolean;
  onClick(input?: string): void;
}

export interface Card {
  title: string;
  desc?: string;
  stats?: string[];
  /** the figures that matter, 0..1 on a bar; `next`: after the upgrade */
  bars?: { label: string; value: number; next?: number; text: string }[];
  /** the other figures, behind a "Details" button */
  more?: string[];
  /** its own content instead of a card's: takes the whole width */
  custom?: { html: string; bind(el: HTMLElement): void };
  /** what the next buy or upgrade costs, if there is one */
  cost?: number;
  /** how good that would be, compared with `beats`: what the player has now */
  gain?: number;
  beats?: number;
  /** a ribbon on the card: the one to buy now, or to save up for */
  pick?: string;
  /** how rare it is, on a coloured tag */
  tier?: { label: string; color: string };
  badge?: string;
  /** a sign before the title */
  state?: "online" | "offline" | "locked";
  /** show the badge large and selectable (e.g. a code to copy) */
  bigBadge?: boolean;
  /** image URL, or a promise of one (filled in when ready) */
  image?: string | Promise<string>;
  icon?: string;
  /** a small picture of an item, on a glow of the icon's colour */
  thumb?: string | (() => string | Promise<string>);
  /** the page of the panel it is on; with several, buttons switch between them */
  tab?: string;
  /** the one to go for: across the whole panel */
  wide?: boolean;
  /** a number field, its value is passed to the actions */
  input?: { placeholder: string; min: number; max: number };
  actions: CardAction[];
}

export interface Slot {
  key: string;
  label: string;
  color: string;
  /** picture of what's in it */
  thumb?: string;
  selected?: boolean;
  /** 0..1 of cooldown left */
  cooldown?: number;
  count?: number;
  empty?: boolean;
}

/** Text for the page; ◎ becomes a coin. */
const rich = (s: string): string => esc(s).replace(/◎/g, `<span class="coin"></span>`);

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export class Ui {
  readonly layer = $("#world-layer");
  private panelOpen = false;
  private toastTimer = 0;
  private slotsKey = "";

  constructor() {
    pokeTheMonster($("#logo"), $("#title"));
    const noFocus = (el: HTMLElement) => el.addEventListener("mousedown", (e) => e.preventDefault());
    const langBtn = $("#btn-lang");
    noFocus(langBtn);
    langBtn.onclick = () => setLang(getLang() === "fr" ? "en" : "fr");
    document.querySelectorAll<HTMLButtonElement>("#lang-switch button").forEach((b) => {
      noFocus(b);
      b.onclick = () => setLang(b.dataset.lang as Lang);
    });
    noFocus($("#btn-view"));
  }

  /** A slot (spell, potion, weapon) was tapped or clicked. */
  onSlotTap(f: (key: string) => void): void {
    $("#slots").addEventListener("pointerdown", (e) => {
      const slot = (e.target as HTMLElement).closest<HTMLElement>(".slot");
      if (!slot?.dataset.key) return;
      e.preventDefault();
      f(slot.dataset.key);
    });
  }

  /** The "E: ..." prompt was tapped. */
  onPromptTap(f: () => void): void {
    $("#prompt").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      f();
    });
  }

  onFullscreenButton(f: () => void): void {
    const b = $("#btn-full");
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.onclick = f;
  }

  onLeaderboardButton(f: () => void): void {
    const b = $("#btn-lb");
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.onclick = f;
  }

  onInventoryButton(f: () => void): void {
    const b = $("#btn-bag");
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.onclick = f;
  }

  /** Teammates and their health, under the coins. */
  /** The team's code, and everyone's health once somebody else is there. */
  setTeamList(list: { name: string; hp: number; me: boolean; level: number; skin?: number }[], code: string): void {
    const el = $("#team");
    el.classList.toggle("hidden", !code);
    document.body.classList.toggle("in-team", list.length >= 2);
    const alone = list.length < 2;
    el.innerHTML = `<div class="code">${icon("team")}${esc(code)}</div>` + (alone ? [] : list).map((m) => `<div class="mate${m.me ? " me" : ""}"><span>${faceImg(m.skin, "ic")}${esc(m.name)}</span>
      <div class="bar"><div style="width:${Math.round(100 * Math.max(0, Math.min(1, m.hp)))}%"></div></div><i>${m.level ? levelShort(m.level) : ""}</i></div>`).join("");
    fillFaces(el);
  }

  // ---- Team chat ------------------------------------------------------------

  /** Wire the chat: `send` gets each line typed. Returns a function that opens the box. */
  onChat(send: (text: string) => void, canOpen: () => boolean): () => void {
    const form = $("#chat-form") as HTMLFormElement, input = $("#chat-input") as HTMLInputElement;
    input.placeholder = t("chat.placeholder");
    const close = () => {
      form.classList.add("hidden");
      $("#chat").classList.remove("open");
      input.blur();
      this.chatOpen = false;
    };
    const open = () => {
      if (!canOpen() || this.chatOpen) return;
      if (document.pointerLockElement) document.exitPointerLock();
      this.chatOpen = true;
      form.classList.remove("hidden");
      $("#chat").classList.add("open"); // the whole history, scrollable
      const log = $("#chat-log");
      log.scrollTop = log.scrollHeight;
      input.placeholder = t("chat.placeholder");
      setTimeout(() => input.focus(), 0);
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim();
      input.value = "";
      if (text) send(text);
      close();
    };
    input.addEventListener("keydown", (e) => {
      if (e.code === "Escape") {
        e.stopPropagation();
        input.value = "";
        close();
      }
    });
    input.addEventListener("blur", () => setTimeout(() => { if (!input.value.trim()) close(); }, 150));
    const btn = $("#btn-chat");
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    btn.onclick = open;
    return open;
  }
  chatOpen = false;

  /** Show a line in the chat; it fades after a while. */
  chatLine(name: string, text: string, me = false): void {
    const at = Date.now();
    this.addChatLine(name, text, me, at, false);
    this.chatHistory.push({ n: name, x: text, me, at });
    this.chatHistory = this.chatHistory.slice(-CHAT_KEEP);
    if (this.chatKey) {
      try {
        localStorage.setItem(this.chatKey, JSON.stringify(this.chatHistory));
      } catch {
        /* storage full: keep it for this visit only */
      }
    }
  }

  private chatHistory: { n: string; x: string; me: boolean; at: number }[] = [];

  get hasChatHistory(): boolean {
    return this.chatHistory.length > 0;
  }
  private chatKey = "";

  /** Bring back this account's chat history (kept on the device). Shown when the chat is opened. */
  loadChat(accountId: string): void {
    this.chatKey = `tower-monster-chat:${accountId}`;
    $("#chat-log").innerHTML = "";
    try {
      this.chatHistory = (JSON.parse(localStorage.getItem(this.chatKey) ?? "[]") as typeof this.chatHistory).slice(-CHAT_KEEP);
    } catch {
      this.chatHistory = [];
    }
    for (const m of this.chatHistory) this.addChatLine(m.n, m.x, m.me, m.at, true);
  }

  /** A line in the log: new ones show over the game for a while; all stay in the history. */
  private addChatLine(name: string, text: string, me: boolean, at: number, old: boolean): void {
    const log = $("#chat-log");
    const line = document.createElement("div");
    line.className = "line" + (me ? " me" : "") + (old ? " old" : "");
    const time = new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    line.innerHTML = `<i>${esc(time)}</i><b>${esc(name)}</b> ${esc(text)}`;
    log.appendChild(line);
    while (log.children.length > CHAT_KEEP) log.firstElementChild!.remove();
    log.scrollTop = log.scrollHeight;
    if (!old) {
      setTimeout(() => line.classList.add("fading"), 12000);
      setTimeout(() => line.classList.add("old"), 14000);
    }
  }

  setSoundLabels(music: boolean, sfx: boolean): void {
    for (const [id, on] of [["#btn-music", music], ["#btn-sfx", sfx]] as const) {
      $(`${id} b`).textContent = t(on ? "menu.on" : "menu.off");
      $(id).classList.toggle("off", !on);
    }
  }

  onSoundButtons(music: () => void, sfx: () => void): void {
    $("#btn-music").onclick = music;
    $("#btn-sfx").onclick = sfx;
  }

  /** A newer version is online: a small button by the menu, out of sight during fights (see style.css). */
  offerUpdate(refresh: () => void, title = ""): void {
    const el = $("#update");
    el.dataset.i18n = "update.button"; // follows the language
    el.textContent = t("update.button");
    el.title = title ? t("news.new", { title }) : t("update.text");
    el.onclick = refresh;
    el.classList.remove("hidden");
  }

  /** Something unread in What's new. */
  setNewsDot(on: boolean): void {
    $("#btn-news").classList.toggle("dot", on);
    this.menuDot();
  }

  private menuDot(): void {
    $("#btn-menu").classList.toggle("dot", !!document.querySelector("#btn-news.dot, #btn-friends.dot"));
  }

  /** `reopening`: the same window comes back in a moment (after asking the network), with its arrow back to the menu. */
  closePanel(reopening = false): void {
    const from = this.backTo;
    this.closeCurrentPanel?.();
    if (reopening && from) {
      this.backTo = from;
      setTimeout(() => !this.panelOpen && this.backTo === from && (this.backTo = null), 9000); // it never came back
    }
  }
  /** What opens next comes from the game, not from the menu: no arrow back. */
  noBack(): void {
    this.backTo = null;
  }
  private closeCurrentPanel: (() => void) | null = null;

  onAccountButton(f: () => void): void {
    const b = $("#btn-account");
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.onclick = f;
  }

  setPlayerName(name: string, skin = 0): void {
    $("#btn-account").innerHTML = `${faceImg(skin)}<span>${esc(name)}</span>`;
    fillFaces($("#btn-account"));
  }

  setViewLabel(name: string): void {
    $("#btn-view b").textContent = name;
  }

  /** The ☰ menu: opening it calls `onOpen`; a button inside closes it first (then does its job), unless it has `data-stay`. */
  onMenu(onOpen: () => boolean, onClose: () => void): void {
    const menu = $("#menu");
    const close = () => {
      if (menu.classList.contains("hidden")) return;
      menu.classList.add("hidden");
      this.panelOpen = false;
      onClose();
    };
    const page = (name: string) => menu.querySelectorAll<HTMLElement>(".page").forEach((p) => p.classList.toggle("hidden", p.dataset.page !== name));
    menu.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => (b.onclick = () => page(b.dataset.go!)));
    const btn = $("#btn-menu");
    btn.addEventListener("mousedown", (e) => e.preventDefault());
    this.openMenu = (at) => {
      if (this.panelOpen || !onOpen()) return false;
      if (document.pointerLockElement) document.exitPointerLock();
      this.backTo = null;
      this.panelOpen = true;
      page(at);
      menu.classList.remove("hidden");
      return true;
    };
    btn.onclick = () => this.openMenu("main");
    // Capture: close the menu before the button's own action runs.
    menu.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button");
      if (e.target === menu || (b && !b.hasAttribute("data-stay"))) close();
      if (b && !b.hasAttribute("data-stay") && !b.classList.contains("close")) {
        this.backTo = b.closest<HTMLElement>(".page")!.dataset.page!;
        this.forgetBack(1500);
      }
    }, true);
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape" && !menu.classList.contains("hidden")) close();
    });
    this.closeMenu = close;
  }
  closeMenu: () => void = () => {};
  private openMenu: (page: string) => boolean = () => false;

  /** The menu page the open window was reached from: the window then has an arrow back to it. */
  private backTo: string | null = null;
  /** Back in the game: windows opened from now on don't come from the menu. */
  private forgetBack(ms = 400): void {
    const from = this.backTo;
    if (from) setTimeout(() => !this.panelOpen && this.backTo === from && (this.backTo = null), ms);
  }
  private backButton(): string {
    return this.backTo ? `<button class="back" title="${esc(t("menu.back"))}" aria-label="${esc(t("menu.back"))}">←</button>` : "";
  }
  /** Closes the window with `close`, then opens the menu where it was, once the game is ready for it. */
  private goBack(close: () => void): void {
    const page = this.backTo ?? "main";
    close();
    let tries = 0;
    const open = () => !this.openMenu(page) && ++tries < 10 && setTimeout(open, 30);
    setTimeout(open, 0);
  }

  onFriendsButton(f: () => void): void {
    $("#btn-friends").onclick = f;
    const b = $("#btn-together");
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.onclick = f;
  }

  onWalletButton(f: () => void): void {
    $("#btn-wallet").onclick = f;
  }

  /** A red dot on the menu (and its Friends button) while friend requests wait. */
  /** How many play with you, on the "Play together" button (nothing when alone). */
  setTeamCount(n: number): void {
    $("#btn-together b").textContent = n > 1 ? String(n) : "";
  }

  setFriendBadge(n: number): void {
    $("#btn-friends").classList.toggle("dot", n > 0);
    $("#btn-together").classList.toggle("dot", n > 0);
    this.menuDot();
  }

  onHelpButton(f: () => void): void {
    $("#btn-help").onclick = f;
  }

  onViewButton(f: () => void): void {
    $("#btn-view").onclick = f;
  }

  /** Put every fixed text on the page in the current language. */
  applyLanguage(): void {
    const lang = getLang();
    document.documentElement.lang = lang;
    document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
      el.innerHTML = t(el.dataset.i18n as Parameters<typeof t>[0]);
    });
    // Buttons that are only a picture: their name, for screen readers.
    document.querySelectorAll<HTMLElement>("[data-label]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.label as Parameters<typeof t>[0])));
    document.querySelectorAll<HTMLButtonElement>("#lang-switch button").forEach((b) => b.classList.toggle("on", b.dataset.lang === lang));
    $("#btn-lang b").textContent = lang === "fr" ? "Français" : "English";
    $("#version").textContent = `v${__APP_VERSION__}`;
    if (this.accountPick) this.drawAccounts();
  }

  get isPanelOpen(): boolean {
    return this.panelOpen;
  }

  // ---- HUD -------------------------------------------------------------

  showHud(on: boolean): void {
    $("#hud").classList.toggle("hidden", !on);
  }

  setBars(hp: number, maxHp: number, mana: number, maxMana: number): void {
    $("#hp-fill").style.width = `${(100 * Math.max(0, hp)) / maxHp}%`;
    $("#hp-text").textContent = `${Math.ceil(Math.max(0, hp))} / ${maxHp}`;
    $("#mana-fill").style.width = `${(100 * mana) / maxMana}%`;
    $("#mana-text").textContent = `${Math.floor(mana)} / ${maxMana}`;
  }

  setCoins(n: number): void {
    $("#coins-text").textContent = String(n);
  }

  setLocation(name: string, objective = ""): void {
    $("#location").textContent = name;
    $("#objective").textContent = objective;
  }

  /** The rooms of the level, as dots under its name: beaten, current, still to come. */
  setRooms(r: { at: number; of: number; done: boolean; guardian: boolean } | null): void {
    const el = $("#rooms"), key = r ? `${r.at}/${r.of}/${r.done}/${r.guardian}` : "";
    if (el.dataset.k === key) return;
    el.dataset.k = key;
    document.body.classList.toggle("in-level", !!r);
    el.title = r ? t("room.at", { n: r.at + 1, max: r.of }) : "";
    el.innerHTML = r ? Array.from({ length: r.of }, (_, i) => `<i class="${i < r.at || (i === r.at && r.done) ? "done" : i === r.at ? "now" : ""}">${r.guardian && i === r.of - 1 ? icon("guardian") : ""}</i>`).join("") : "";
  }

  setBoss(name: string | null, hp = 0, maxHp = 1): void {
    const el = $("#bossbar");
    el.classList.toggle("hidden", !name);
    document.body.classList.toggle("has-boss", !!name);
    if (name) {
      $("#boss-name").textContent = name;
      $("#boss-fill").style.width = `${(100 * Math.max(0, hp)) / maxHp}%`;
      $("#boss-hp").textContent = `${Math.ceil(hp)} / ${maxHp}`;
    }
  }

  setSlots(slots: Slot[]): void {
    // Rebuild only when something other than cooldowns changed.
    const key = JSON.stringify(slots.map((s) => [s.key, s.label, s.selected, s.count, s.empty, s.thumb?.length]));
    const bar = $("#slots");
    if (key !== this.slotsKey) {
      this.slotsKey = key;
      bar.innerHTML = slots
        .map((s) => `<div class="slot${s.selected ? " selected" : ""}${s.empty ? " empty" : ""}" style="--c:${s.color}" data-key="${esc(s.key)}">
            <span class="key">${esc(s.key)}</span>${s.thumb ? `<img alt="" src="${s.thumb}" />` : ""}<span class="name">${esc(s.label)}</span>
            ${s.count !== undefined ? `<span class="count">×${s.count}</span>` : ""}<div class="cd"></div></div>`)
        .join("");
    }
    bar.querySelectorAll<HTMLDivElement>(".cd").forEach((el, i) => {
      el.style.height = `${100 * (slots[i].cooldown ?? 0)}%`;
    });
  }

  /** What can be done here. `key`: show the E key (doors, people); portals just need walking in. */
  prompt(text: string | null, key = true, detail?: Pick<Card, "desc" | "stats" | "tier" | "bars" | "pick"> | null): void {
    const el = $("#prompt");
    el.classList.toggle("hidden", !text);
    document.body.classList.toggle("can-use", !!text && key);
    el.classList.toggle("soft", !key);
    const more = text && detail ? `${detail.pick ? `<div class="pick">${esc(detail.pick)}</div>` : ""}${tierTag(detail.tier)}${barsHtml(detail.bars)}${detail.desc ? `<div class="desc">${esc(detail.desc)}</div>` : ""}${detail.stats?.length ? `<div class="stats">${detail.stats.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : ""}` : "";
    el.classList.toggle("detailed", !!more);
    if (text) el.innerHTML = (key ? `<kbd>E</kbd> ${rich(text)}` : `➜ ${rich(text)}`) + more;
  }

  /** The hint about the mouse, shown while it isn't captured. */
  mouseHint(show: boolean): void {
    $("#mouse-hint").classList.toggle("hidden", !show);
  }

  /**
   * An arrow over a place to go to; at the edge of the screen, turned towards it, when it's out of view.
   * null: no arrow.
   */
  guide(at: Vector3 | null, camera: Camera): void {
    const el = $("#guide");
    el.classList.toggle("hidden", !at);
    if (!at) return;
    const v = at.clone().project(camera), behind = v.z > 1;
    let x = behind ? -v.x : v.x, y = behind ? -v.y : v.y;
    const mx = 1 - 130 / innerWidth, top = 1 - 190 / innerHeight, low = -1 + 240 / innerHeight;
    const seen = !behind && Math.abs(x) < mx && y < top && y > low;
    let turn = 0;
    if (!seen) {
      // Behind the camera, up and down mean nothing: point left or right, low down.
      if (behind) y = -0.35;
      turn = Math.atan2(-y * innerHeight, x * innerWidth) - Math.PI / 2;
      const k = Math.min(mx / Math.max(1e-3, Math.abs(x)), (y > 0 ? top : -low) / Math.max(1e-3, Math.abs(y)));
      if (k < 1 || behind) {
        x *= k;
        y *= k;
      }
      // On a phone, above the thumb buttons and the Meebit.
      if (document.body.classList.contains("touch")) y = Math.max(y, 0.3);
    }
    el.style.transform = `translate(-50%, -50%) translate(${((x + 1) / 2) * innerWidth}px, ${((1 - y) / 2) * innerHeight}px) rotate(${turn}rad)`;
  }

  private tipTimer = 0;
  get tipShown(): boolean {
    return !$("#tip").classList.contains("hidden");
  }
  /** One short piece of advice at the right moment, above the bottom slots. */
  tip(text: string, seconds = 6): void {
    const el = $("#tip");
    el.innerHTML = `${icon("tip")}<span>${rich(text)}</span>`;
    el.classList.remove("hidden");
    clearTimeout(this.tipTimer);
    this.tipTimer = window.setTimeout(() => el.classList.add("hidden"), seconds * 1000);
  }

  hideTip(): void {
    $("#tip").classList.add("hidden");
  }

  /** The level is won: what was earned, and the way on. The game goes on behind. null: put it away. */
  reward(r: { title: string; lines: string[]; next?: string; shops?: string; onNext(): void; onShops(): void } | null): void {
    const el = $("#reward");
    el.classList.toggle("hidden", !r);
    document.body.classList.toggle("rewarding", !!r);
    if (!r) return;
    const e = document.body.classList.contains("touch") ? "" : " <kbd>E</kbd>";
    el.innerHTML = `<h3>${esc(r.title)}</h3>${r.lines.map((l) => `<p>${esc(l)}</p>`).join("")}<div class="buttons">
      ${r.shops ? `<button data-b="shops">${esc(r.shops)}</button>` : ""}${r.next ? `<button class="primary" data-b="next">${esc(r.next)}${e}</button>` : ""}</div>`;
    el.querySelector<HTMLButtonElement>("[data-b=next]")?.addEventListener("click", r.onNext);
    el.querySelector<HTMLButtonElement>("[data-b=shops]")?.addEventListener("click", r.onShops);
  }

  /** A big message in the middle of the screen for a few seconds. */
  toast(title: string, sub = "", seconds = 2.6): void {
    const el = $("#toast");
    el.innerHTML = `<div class="t">${esc(title)}</div>${sub ? `<div class="s">${esc(sub)}</div>` : ""}`;
    el.classList.remove("hidden");
    el.classList.remove("show");
    void el.offsetWidth;
    el.classList.add("show");
    document.body.classList.add("toasting");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.classList.add("hidden");
      document.body.classList.remove("toasting");
    }, seconds * 1000);
  }

  // ---- Modals ----------------------------------------------------------

  /** What was typed in the last dialog's text field, if it had one. */
  dialogValue = "";

  /** what was typed in each field of the last dialog */
  dialogValues: string[] = [];

  /**
   * A message box. Resolves with the index of the button pressed. `html`: extra trusted markup under the text
   * (e.g. a QR code). Enter or E presses the first button, Escape the last (the one that closes or changes nothing).
   * `careful`: the first button does something that can't be undone at once, so no key pressed while playing sets it off.
   * `choose`: every button matters, so Escape does nothing.
   */
  dialog(title: string, paragraphs: string[], buttons: string[] = ["OK"], speaker?: string, html = "", keys: { careful?: boolean; choose?: boolean } = {}): Promise<number> {
    this.panelOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    const el = $("#dialog");
    const back = keys.choose || !$("#panel").classList.contains("hidden") ? "" : this.backButton(); // not over another window
    el.innerHTML = `<div class="box" tabindex="-1">
      ${speaker ? `<div class="speaker">${esc(speaker)}</div>` : ""}
      ${back ? `<div class="back-head">${back}<h2>${esc(title)}</h2></div>` : `<h2>${esc(title)}</h2>`}${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}${html}
      <div class="buttons">${buttons.map((b, i) => `<button data-i="${i}" class="${i === 0 ? "primary" : ""}">${esc(b)}</button>`).join("")}</div>
    </div>`;
    el.classList.remove("hidden");
    return new Promise((done) => {
      const close = (i: number) => {
        this.dialogValues = [...el.querySelectorAll<HTMLInputElement>("input")].map((i) => i.value);
        this.dialogValue = this.dialogValues[0] ?? "";
        el.classList.add("hidden");
        clearTimeout(listen); // closed at once: the listener must not arrive afterwards and stay
        window.removeEventListener("keydown", onKey, true);
        this.panelOpen = false;
        this.forgetBack();
        done(i);
      };
      const onKey = (e: KeyboardEvent) => {
        const field = e.target instanceof HTMLInputElement ? e.target : null;
        if (e.code === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          if (!keys.choose) close(buttons.length - 1);
          return;
        }
        if (e.target instanceof HTMLButtonElement && el.contains(e.target)) return; // reached with Tab: its own keys
        if (field) {
          // typing in a text field: only Enter does something (the field says which button)
          if (e.code === "Enter" && field.value.trim()) {
            e.preventDefault();
            e.stopPropagation();
            close(Number(field.dataset.enter ?? 0));
          }
          return;
        }
        // Space jumps: someone hopping about when a message comes up must not answer it.
        if (e.code === "Enter" || e.code === "Space" || e.code === "KeyE") {
          e.preventDefault();
          e.stopPropagation();
          if (e.code === "Enter" || (e.code === "KeyE" && !keys.careful)) close(0);
        }
      };
      const listen = setTimeout(() => window.addEventListener("keydown", onKey, true), 150);
      el.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => close(Number(b.dataset.i))));
      if (back) el.querySelector<HTMLButtonElement>(".back")!.onclick = () => this.goBack(() => close(buttons.length - 1));
      // Open at the top (focusing a button would scroll down to it).
      const box = el.querySelector<HTMLElement>(".box")!;
      box.focus({ preventScroll: true });
      box.scrollTop = 0;
    });
  }

  /** The break screen, over everything. `more` checks the parent code and gives extra time. */
  showBreak(left: string, hasCode: boolean, more: (code: string) => boolean): void {
    if (document.pointerLockElement) document.exitPointerLock();
    (document.activeElement as HTMLElement | null)?.blur?.();
    const el = $("#timeup");
    el.innerHTML = `<div class="box"><div class="moon">${icon("hourglass")}</div><h2>${esc(t("pt.up"))}</h2><p>${esc(t("pt.upText"))}</p>
      <p class="again">${esc(t("pt.again"))}<b id="break-clock">${left}</b></p>
      ${hasCode ? `<form><input type="password" inputmode="numeric" maxlength="4" placeholder="${esc(t("pt.codePh"))}" autocomplete="off">
        <button type="submit">${esc(t("pt.parentMore", { n: EXTRA_MIN }))}</button></form><div class="error"></div>` : ""}
      <button type="button" class="switch">${esc(t("acc.switch"))}</button></div>`;
    el.classList.remove("hidden");
    window.addEventListener("keydown", this.breakKeys, true);
    el.querySelector<HTMLButtonElement>(".switch")!.onclick = () => (location.href = location.pathname);
    const form = el.querySelector("form");
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      if (!more(form.querySelector("input")!.value)) el.querySelector(".error")!.textContent = t("pt.codeBad");
    };
  }

  /** During the break, keys only type in the break screen. */
  private breakKeys = (e: KeyboardEvent) => {
    e.stopImmediatePropagation();
  };

  breakClock(left: string): void {
    $("#break-clock").textContent = left;
  }

  hideBreak(): void {
    $("#timeup").classList.add("hidden");
    window.removeEventListener("keydown", this.breakKeys, true);
  }

  /** the page last looked at, for each panel */
  private readonly panelTab = new Map<string, string>();

  /** Draw the open panel again with fresh content. False if it had to wait. */
  redrawPanel: () => boolean = () => true;

  /** A shop. `render` is called again after every click, so cards show the new state. */
  /** cards whose details are open */
  private detailed = new Set<string>();

  panel(title: string, subtitle: string, render: () => Card[], onClose: () => void, coins: () => number): void {
    this.panelOpen = true;
    if (document.pointerLockElement) document.exitPointerLock();
    const el = $("#panel");
    let drawn = false;
    const draw = () => {
      const all = render(), tabs = [...new Set(all.flatMap((c) => c.tab ?? []))];
      let tab = this.panelTab.get(title);
      if (!tab || !tabs.includes(tab)) tab = tabs[0];
      const cards = all.filter((c) => c.tab === undefined || c.tab === tab);
      const scroll = el.querySelector(".cards")?.scrollTop ?? 0;
      el.innerHTML = `<div class="box">
        <div class="head">${this.backButton()}<div class="names"><h2>${esc(title)}</h2><div class="sub">${esc(subtitle)}</div></div>
          <div class="coins"><span class="coin"></span>${coins()}</div>
          <button class="close" title="${esc(t("close"))}">✕</button></div>
        ${tabs.length > 1 ? `<div class="tabs">${tabs.map((x, i) => `<button data-t="${i}" class="${x === tab ? "on" : ""}">${esc(x)}</button>`).join("")}</div>` : ""}
        <div class="cards">${cards.map((c, i) => c.custom ? `<div class="card custom" data-i="${i}">${c.custom.html}</div>` : `<div class="card${c.wide ? " wide" : ""}${c.pick ? " picked" : ""}" data-i="${i}">
          ${c.pick ? `<div class="pick">${esc(c.pick)}</div>` : ""}
          ${c.image ? `<div class="img"><img alt="" /></div>` : c.thumb ? `<div class="thumb" style="--c:${c.icon ?? "#8a8aa8"}"><img alt="" ${typeof c.thumb === "string" ? `src="${c.thumb}"` : ""} /></div>` : c.icon ? `<div class="icon" style="--c:${c.icon}"></div>` : ""}
          <div class="body"><div class="title">${c.state ? (c.state === "locked" ? icon("lock") : `<i class="dot ${c.state}"></i>`) : ""}${esc(c.title)}${c.badge && !c.bigBadge ? `<span class="badge">${esc(c.badge)}</span>` : ""}</div>${c.badge && c.bigBadge ? `<div class="big-badge">${esc(c.badge)}</div>` : ""}
          ${tierTag(c.tier)}${c.desc ? `<div class="desc">${esc(c.desc)}</div>` : ""}
          ${barsHtml(c.bars)}
          ${c.stats?.length ? `<div class="stats">${c.stats.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : ""}
          ${c.more?.length ? `<button class="more" aria-expanded="${this.detailed.has(c.title)}">${esc(t("shop.details"))} ${this.detailed.has(c.title) ? "▴" : "▾"}</button>${this.detailed.has(c.title) ? `<div class="stats">${c.more.map((s) => `<span>${esc(s)}</span>`).join("")}</div>` : ""}` : ""}
          ${c.input ? (c.input.max ? `<input type="number" min="${c.input.min}" max="${c.input.max}" placeholder="${esc(c.input.placeholder)}" />` : `<input type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="${esc(c.input.placeholder)}" />`) : ""}
          <div class="actions">${c.actions.map((a, j) => `<button data-j="${j}" class="${a.primary ? "primary" : ""}" ${a.disabled ? "disabled" : ""}>${rich(a.label)}</button>`).join("")}</div>
          </div></div>`).join("")}</div></div>`;
      if (drawn) el.querySelector(".cards")!.scrollTop = scroll; // stay where we were
      drawn = true;
      el.querySelector<HTMLButtonElement>(".close")!.onclick = close;
      const back = el.querySelector<HTMLButtonElement>(".head .back");
      if (back) back.onclick = () => this.goBack(close);
      el.querySelectorAll<HTMLButtonElement>(".tabs button").forEach((b) => (b.onclick = () => {
        this.panelTab.set(title, tabs[Number(b.dataset.t)]);
        drawn = false; // a new page starts at the top
        const x = b.parentElement!.scrollLeft;
        draw();
        el.querySelector(".tabs")!.scrollLeft = x;
      }));
      if (tabs.length > 1) el.querySelector(".tabs .on")!.scrollIntoView({ block: "nearest", inline: "nearest" });
      el.querySelectorAll<HTMLDivElement>(".card").forEach((cardEl) => {
        const c = cards[Number(cardEl.dataset.i)];
        if (c.custom) return c.custom.bind(cardEl);
        const img = cardEl.querySelector("img");
        if (img && c.image) {
          if (typeof c.image === "string") img.src = c.image;
          else c.image.then((src) => (img.src = src)).catch(() => img.remove());
        } else if (img && typeof c.thumb === "function") {
          const got = c.thumb();
          if (typeof got === "string") img.src = got;
          else got.then((src) => (img.src = src)).catch(() => img.remove());
        }
        cardEl.querySelector<HTMLButtonElement>("button.more")?.addEventListener("click", () => {
          if (!this.detailed.delete(c.title)) this.detailed.add(c.title);
          draw();
        });
        cardEl.querySelectorAll<HTMLButtonElement>(".actions button").forEach((b) => {
          b.onclick = () => {
            const value = cardEl.querySelector("input")?.value;
            c.actions[Number(b.dataset.j)].onClick(value);
            if (this.panelOpen) draw();
          };
        });
      });
    };
    const close = () => {
      this.closeCurrentPanel = null;
      el.classList.add("hidden");
      window.removeEventListener("keydown", onKey, true);
      this.panelOpen = false;
      this.forgetBack();
      onClose();
    };
    this.closeCurrentPanel = close;
    this.redrawPanel = () => {
      if (!this.panelOpen) return true;
      // Not while something is being typed: drawing again would erase it.
      if ([...el.querySelectorAll("input")].some((i) => i.value || i === document.activeElement)) return false;
      draw();
      return true;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Escape") {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener("keydown", onKey, true);
    draw();
    el.classList.remove("hidden");
  }

  /** Under the Meebit trying something on: buy it (true) or go back (false). */
  tryBar(title: string, buy: string, affordable: boolean): Promise<boolean> {
    if (document.pointerLockElement) document.exitPointerLock();
    this.panelOpen = true;
    const el = $("#trying");
    el.innerHTML = `<b>${esc(title)}</b><div><button class="back">${esc(t("shop.back"))}</button><button class="primary" ${affordable ? "" : "disabled"}>${rich(buy)}</button></div>`;
    el.classList.remove("hidden");
    document.body.classList.add("trying");
    return new Promise((done) => {
      const end = (bought: boolean) => {
        window.removeEventListener("keydown", onKey, true);
        el.classList.add("hidden");
        document.body.classList.remove("trying");
        this.panelOpen = false;
        done(bought);
      };
      const onKey = (e: KeyboardEvent) => {
        if (e.code === "Space" || e.code === "Enter") e.preventDefault(); // never buys by mistake
        if (e.code === "Escape") {
          e.preventDefault();
          end(false);
        }
      };
      window.addEventListener("keydown", onKey, true);
      el.querySelector<HTMLButtonElement>(".back")!.onclick = () => end(false);
      el.querySelector<HTMLButtonElement>(".primary")!.onclick = () => end(true);
    });
  }

  // ---- Screens ---------------------------------------------------------

  private accountPick: ((id: string) => void) | null = null;
  private accountError = "";
  private recovering = false;
  /** the form for a new account is open; it always is when there is no account yet */
  private adding = false;

  /** Draw the account chooser in the title screen's button area. */
  private drawAccounts(): void {
    const el = $("#title-buttons");
    const accounts = listAccounts();
    const last = lastAccountId(), creating = this.adding || !accounts.length;
    accounts.sort((a, b) => (a.id === last ? -1 : b.id === last ? 1 : b.created - a.created));
    el.innerHTML = `<div id="accounts">
      <div class="acc-title">${esc(t(this.recovering ? "acc.recover" : creating ? "acc.create" : "acc.choose"))}</div>
      ${accounts.length && !creating && !this.recovering ? `<div class="acc-list">${accounts.map((a) => {
        const f = peekFloor(a.id);
        return `<div class="acc-row"><button class="acc${a.id === last || accounts.length === 1 ? " primary" : ""}" data-id="${a.id}">${faceImg(peekSkin(a.id))}<span class="who">${esc(a.name)}
          <small>${esc(levelTitle(f))}</small></span></button>
          <button class="acc-del" data-del="${a.id}" title="${esc(t("acc.deleteBtn"))}">✕</button></div>`;
      }).join("")}</div>` : ""}
      ${this.recovering
        ? `<form class="acc-link"><div class="acc-help">${esc(t("acc.recoverHelp"))}</div>
            <input placeholder="${esc(t("acc.paste"))}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />
            <div class="row"><button type="button" class="paste">${esc(t("acc.pasteClip"))}</button>
            <button type="submit" class="primary">${esc(t("acc.pasteBtn"))}</button>
            <button type="button" class="cancel">✕</button></div></form>`
        : creating ? `<form class="acc-new"><input maxlength="16" placeholder="${esc(t("acc.placeholder"))}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" />
        <input class="age" type="number" inputmode="numeric" min="1" max="120" placeholder="${esc(t("pt.agePh"))}" title="${esc(t("pt.ageWhy"))}" />
        ${parentCodes().length ? `<input class="code" type="password" inputmode="numeric" maxlength="4" placeholder="${esc(t("pt.codePh"))}" autocomplete="off" />` : ""}
        <button type="submit" class="primary">${esc(t("acc.createBtn"))}</button></form>` : ""}
      ${this.recovering ? "" : `<div class="links">${!creating ? `<button type="button" class="acc-add">${esc(t("acc.new"))}</button>` : accounts.length ? `<button type="button" class="acc-back">← ${esc(t("acc.mine"))}</button>` : ""}<button type="button" class="acc-recover">${esc(t("acc.recover"))}</button></div>`}
      <div class="acc-error">${esc(this.accountError)}</div>
    </div>`;
    fillFaces(el);
    el.querySelectorAll<HTMLButtonElement>("button[data-id]").forEach((b) => (b.onclick = () => this.accountPick?.(b.dataset.id!)));
    el.querySelectorAll<HTMLButtonElement>("button[data-del]").forEach((b) => (b.onclick = () => {
      const acc = accounts.find((a) => a.id === b.dataset.del);
      const code = acc && parentCodeOf(acc.id);
      if (code && prompt(t("pt.codeAsk")) !== code) {
        this.accountError = t("pt.codeBad");
        this.drawAccounts();
        return;
      }
      if (acc && confirm(t("acc.deleteQ", { name: acc.name }))) {
        deleteAccount(acc.id);
        this.drawAccounts();
      }
    }));
    // An account link (or just its code), e.g. pasted into the iPhone home-screen app.
    // Recovering an account made on another device (e.g. in the iPhone home-screen app, which
    // can't open links): paste the account link, or type its code.
    el.querySelector<HTMLButtonElement>(".acc-add")?.addEventListener("click", () => {
      this.adding = true;
      this.accountError = "";
      this.drawAccounts();
      el.querySelector<HTMLInputElement>("form.acc-new input")?.focus();
    });
    el.querySelector<HTMLButtonElement>(".acc-back")?.addEventListener("click", () => {
      this.adding = false;
      this.accountError = "";
      this.drawAccounts();
    });
    el.querySelector<HTMLButtonElement>(".acc-recover")?.addEventListener("click", () => {
      this.recovering = true;
      this.accountError = "";
      this.drawAccounts();
      el.querySelector<HTMLInputElement>("form.acc-link input")?.focus();
    });
    const linkForm = el.querySelector<HTMLFormElement>("form.acc-link");
    if (linkForm) {
      const input = linkForm.querySelector("input")!;
      const errorEl = el.querySelector<HTMLDivElement>(".acc-error")!;
      const open = async () => {
        const token = accountTokenFrom(input.value);
        if (!token) {
          errorEl.textContent = t("acc.recoverEmpty");
          return;
        }
        errorEl.textContent = t("acc.recoverSearching");
        const id = await importAccount(token);
        if (!id) {
          this.accountError = t("acc.recoverNotFound");
          const keep = input.value;
          this.drawAccounts();
          el.querySelector<HTMLInputElement>("form.acc-link input")!.value = keep;
          return;
        }
        this.accountError = "";
        this.recovering = false;
        this.accountPick?.(id);
      };
      linkForm.onsubmit = (e) => {
        e.preventDefault();
        void open();
      };
      linkForm.querySelector<HTMLButtonElement>(".paste")!.onclick = async () => {
        try {
          input.value = await navigator.clipboard.readText();
          void open();
        } catch {
          errorEl.textContent = t("acc.pasteDenied");
          input.focus();
        }
      };
      linkForm.querySelector<HTMLButtonElement>(".cancel")!.onclick = () => {
        this.recovering = false;
        this.accountError = "";
        this.drawAccounts();
      };
    }
    const form = el.querySelector<HTMLFormElement>("form.acc-new");
    if (!form) return;
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = form.querySelector("input")!.value, rawAge = form.querySelector<HTMLInputElement>(".age")!.value;
      const fail = (error: string) => {
        this.accountError = error;
        this.drawAccounts();
        const f = el.querySelector<HTMLFormElement>("form.acc-new")!; // keep what was typed
        f.querySelector("input")!.value = name;
        f.querySelector<HTMLInputElement>(".age")!.value = rawAge;
      };
      const age = parseAge(rawAge);
      const codes = parentCodes(), code = form.querySelector<HTMLInputElement>(".code")?.value;
      if (codes.length && !codes.includes(code ?? "")) return fail(t("pt.codeBad"));
      if (age === "bad") return fail(t("pt.ageBad"));
      // Made with the parent code: the new account is kept by the same one.
      const made = createAccount(name, age !== null || code ? { age, at: Date.now(), ...(code ? { code } : {}) } : undefined);
      if (typeof made === "string") return fail(t(made === "empty" ? "acc.errEmpty" : "acc.errTaken"));
      this.accountError = "";
      this.accountPick?.(made.id);
    };
  }

  /** The logo screen: shows "loading" until called, then the accounts to play with. */
  chooseAccount(): Promise<string> {
    $("#title").classList.remove("hidden");
    $("#title-loading").classList.add("hidden");
    return new Promise((done) => {
      this.accountPick = (id) => {
        this.accountPick = null;
        $("#title-buttons").innerHTML = "";
        $("#title-loading").classList.remove("hidden");
        done(id);
      };
      this.drawAccounts();
    });
  }

  /** The start screen could not load the game's Meebit: say so, and wait for "Try again". */
  startFailed(): Promise<void> {
    const wait = $("#title-loading"), el = $("#title-buttons");
    wait.classList.add("hidden");
    el.innerHTML = `<div id="accounts"><div class="acc-title">${esc(t("start.failed"))}</div><div class="acc-help">${esc(t("start.failed.sub"))}</div>
      <button type="button" class="primary retry">${esc(t("start.retry"))}</button></div>`;
    return new Promise((done) => (el.querySelector<HTMLButtonElement>(".retry")!.onclick = () => {
      el.innerHTML = "";
      wait.classList.remove("hidden");
      done();
    }));
  }

  /** The game itself shows behind the logo (or the still picture again). */
  liveHome(on: boolean): void {
    $("#title").classList.toggle("live", on);
  }

  hideTitle(): void {
    $("#title").classList.add("hidden");
  }

  loading(text: string | null): void {
    const el = $("#loading");
    el.classList.toggle("hidden", !text);
    if (text) el.textContent = text;
  }

  /** Fade to black, run `during`, fade back. */
  /** `up`: climbing the stairs, the dark comes down from the top and leaves by the bottom. */
  async fade(during: () => Promise<void> | void, up = false): Promise<void> {
    const el = $("#fade");
    el.classList.toggle("up", up);
    el.classList.add("on");
    await new Promise((r) => setTimeout(r, 350));
    await during();
    el.classList.remove("on");
  }
}
