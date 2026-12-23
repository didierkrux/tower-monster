import { iconUrl } from "../icons";
import { skinLabel } from "../catalog";
import QRCode from "qrcode";
import { playSession, accountLink, currentAccount, uploadNow, writeSave } from "../save";
import { ageNow, BREAK_MIN, clock, EXTRA_MIN, LIMITS, limitOf, parseAge } from "../playtime";
import { meebitThumb } from "../thumbs";
import { t } from "../i18n";
import { askAddress } from "../wallet";
import { accountCode, Card } from "../ui";
import type { Game } from "../game";

/** ☰ → My Meebits: connect a wallet, then wear the Meebits it holds or has delegated to it. */
export async function openWallet(game: Game): Promise<void> {
  if (game.mode !== "play") return;
  game.mode = "busy";
  game.input.reset();
  const s = game.save;
  const again = (job: () => unknown) => () => {
    game.ui.closePanel(true);
    game.mode = "busy";
    void Promise.resolve(job()).then(() => {
      game.mode = "play";
      return game.openWallet();
    });
  };
  // The skins bought in the game first, then the wallet's Meebits, then the wallet itself.
  const cards = (): Card[] => {
    const w = s.wallet, theirs = w ? [...w.own, ...w.delegated] : [];
    const all = [...new Set([s.skin, ...s.skins, ...theirs])];
    const list = all.slice(0, 60).map((token, i): Card => ({
      title: `${t(skinLabel(token))} #${token}`, icon: "#f0b040", image: i < 12 ? meebitThumb(token) : undefined,
      badge: s.skin === token ? t("shop.worn") : w?.delegated.includes(token) ? t("wal.delegated") : undefined,
      actions: [{ label: s.skin === token ? t("shop.worn") : t("shop.wear"), primary: true, disabled: s.skin === token, onClick: () => game.wear(token) }],
    }));
    if (theirs.length > 12) {
      list.unshift({ title: t("wal.pick"), desc: t("wal.pick.desc", { n: theirs.length }), input: { placeholder: t("shop.number"), min: 1, max: 20000 },
        actions: [{ label: t("shop.wear"), primary: true, onClick: (v) => {
          const n = Number(v);
          if (all.includes(n)) game.wear(n);
          else game.ui.toast(t("wal.notYours", { n: v || "?" }), "", 2.5);
        } }] });
    }
    list.push({ title: t("wal.more"), desc: t("wal.more.desc"), thumb: iconUrl("shop"), icon: "#4a9aff", actions: [{ label: t("go.go"), onClick: () => {
      game.ui.closePanel();
      game.enterShop("skins");
    } }] });
    if (!w) {
      list.push({ title: t("wal.wallet"), desc: t("wal.intro"), thumb: iconUrl("wallet"), icon: "#f0b040", actions: [{ label: t("wal.connect"), onClick: again(() => game.connectWallet()) }] });
      return list;
    }
    if (!theirs.length) list.push({ title: t("wal.empty"), desc: t("wal.empty.desc"), actions: [] });
    list.push({ title: t("wal.wallet"), desc: `${t("wal.sub", { address: `${w.address.slice(0, 6)}…${w.address.slice(-4)}`, own: w.own.length, del: w.delegated.length })} ${t("wal.safe")}`, actions: [
      { label: t("wal.refresh"), onClick: again(async () => {
        game.ui.loading(t("wal.loading"));
        await game.refreshWallet(w.address).catch(() => game.ui.toast(t("wal.error"), "", 3));
        game.ui.loading(null);
      }) },
      { label: t("wal.disconnect"), onClick: () => {
        s.wallet = null;
        writeSave(s);
        game.checkSkin();
      } },
    ] });
    return list;
  };
  game.player.frozen = true;
  game.ui.panel(t("wal.skins"), t("wal.mine"), cards, () => {
    game.player.frozen = false;
    game.mode = "play";
    game.input.reset();
  }, () => s.coins);
}

export async function connectWallet(game: Game): Promise<boolean> {
  if ((await game.ui.dialog(t("wal.title"), [t("wal.intro"), t("wal.safe")], [t("wal.connect"), t("team.close")])) !== 0) return false;
  if (document.pointerLockElement) document.exitPointerLock();
  game.ui.loading(t("wal.opening"));
  let address: string | null;
  game.walletOpen = true;
  try {
    address = await askAddress(() => game.ui.loading(null));
  } catch (e) {
    console.warn("Could not open the wallet window:", e);
    game.ui.loading(null);
    game.ui.toast(t("wal.noWindow"), "", 3.5);
    return false;
  } finally {
    game.walletOpen = false;
  }
  if (!address) {
    game.ui.toast(t("wal.refused"), "", 2.5);
    return false;
  }
  game.ui.loading(t("wal.loading"));
  try {
    await game.refreshWallet(address);
    return true;
  } catch (e) {
    console.warn("Could not read the wallet's Meebits:", e);
    game.ui.toast(t("wal.error"), "", 3.5);
    return false;
  } finally {
    game.ui.loading(null);
  }
}

/** ☰ > Play time: the age, the parent code, more time. */
export async function openPlayTime(game: Game): Promise<void> {
  if (game.mode !== "play" || game.ui.isPanelOpen) return;
  game.mode = "busy";
  const esc = (x: string) => x.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
  const field = (label: string, attrs: string) => `<label>${esc(label)}<input ${attrs} inputmode="numeric" autocomplete="off"></label>`;
  let error = "";
  const err = () => (error ? `<p class="error">${esc(error)}</p>` : "");
  const done = () => {
    game.mode = "play";
    game.input.reset();
    game.checkPlayTime(0);
  };
  while (game.save.guard?.code) {
    const c = await game.ui.dialog(t("pt.button"), [], [t("pt.ok"), t("team.close")], undefined,
      `<form class="pt-form" onsubmit="return false">${field(t("pt.codeAsk"), 'data-enter="0" type="password" maxlength="4"')}</form>${err()}`);
    if (c !== 0) return done();
    if (game.ui.dialogValue === game.save.guard.code) break;
    error = t("pt.codeBad");
  }
  error = "";
  let typed: string[] | null = null;
  for (;;) {
    const g = game.save.guard, now = Date.now(), limit = limitOf(g, now), s = playSession();
    const [age, code] = typed ?? [String(ageNow(g, now) ?? ""), g?.code ?? ""];
    const buttons = [t("pt.save"), ...(limit !== null ? [t("pt.more", { n: EXTRA_MIN })] : []), t("team.close")];
    const table = LIMITS.map((l) => `<span>${esc(t("pt.under", { a: l.under }))} <b>${l.min} min</b></span>`).join("");
    const c = await game.ui.dialog(t("pt.button"), [t("pt.intro", { b: BREAK_MIN }),
      limit === null ? t("pt.none") : t("pt.now", { n: limit / 60, left: clock(limit + s.extra - s.sec) })], buttons, undefined,
      `<div class="pt-table">${table}</div><form class="pt-form" onsubmit="return false">
        ${field(t("pt.ageLabel"), `data-enter="0" type="number" min="1" max="120" value="${esc(age)}"`)}
        ${field(t("pt.codeLabel"), `data-enter="0" type="text" maxlength="4" value="${esc(code)}"`)}</form>
        <p class="pt-why">${esc(t("pt.codeWhy"))}</p>${err()}`);
    if (c === buttons.length - 1) return done();
    if (c === 1) {
      game.addTime();
      return done();
    }
    typed = game.ui.dialogValues;
    const newAge = parseAge(typed[0]), newCode = typed[1].trim();
    if (newAge === "bad") error = t("pt.ageBad");
    else if (newCode && !/^\d{4}$/.test(newCode)) error = t("pt.codeFormat");
    else {
      // The same age saved again keeps its date, so birthdays aren't pushed back.
      const same = g && newAge === ageNow(g, now) && newCode === (g.code ?? "");
      if (!same) game.save.guard = { age: newAge, at: now, ...(newCode ? { code: newCode } : {}) };
      writeSave(game.save);
      game.leftBefore = Infinity;
      game.ui.toast(t("pt.saved"), "", 2.5);
      return done();
    }
  }
}

/** The account button: the link to carry on on another device, or switch account. */
export async function switchAccount(game: Game): Promise<void> {
  if (game.mode !== "play") return;
  game.mode = "busy";
  game.input.reset();
  writeSave(game.save);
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
  const c = await game.ui.dialog(t("acc.menuTitle", { name: game.playerName }),
    [link ? t("acc.linkText") : t("acc.linkOffline"), t("acc.linkSecret")],
    link ? [t("team.copy"), t("acc.rename"), t("team.close")] : [t("acc.rename"), t("team.close")], undefined, html);
  const choice = link ? c : c + 1;
  if (choice === 0) {
    await navigator.clipboard?.writeText(link).catch(() => {});
    game.ui.toast(t("team.copied"), "", 2);
  } else if (choice === 1) {
    await game.renameMe();
  }
  game.mode = "play";
  game.input.reset();
}
