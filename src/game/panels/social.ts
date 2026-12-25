import { iconUrl } from "../icons";
import { levelShort } from "../levels";
import { ago } from "../ago";
import { floorIn } from "../proto";
import { monsterInfo } from "../monsters";
import { currentAccount } from "../save";
import { faceImg, fillFaces, meebitFace } from "../faces";
import { clearJournal, LevelReport, report } from "../journal";
import type { MonsterKind } from "../catalog";
import { getLang, t } from "../i18n";
import { knownSkin, lastSeen } from "../multiplayer";
import { Card } from "../ui";
import { findByCode, friendCode, getScores, savedScores, saveScores, type Score, withoutDoubles } from "../cloud";
import { cleanTeam } from "../identity";
import type { Game } from "../game";

/** ☰ → Friends: requests received, friends (online or not), requests sent, and adding someone. */
export async function openFriends(game: Game): Promise<void> {
  const token = currentAccount()?.token;
  if (game.mode !== "play" || !token || !game.myId) return;
  game.mode = "busy";
  game.input.reset();
  // What game device knows at once, then what the relays answer.
  game.knownFriends();
  game.ui.setFriendBadge(0);
  let level = new Map(savedScores().map((x) => [x.id, x.floor])), scoreAt = new Map(savedScores().map((x) => [x.id, x.at ?? 0]));
  const face = (id: string): Card["thumb"] => {
    const skin = online.get(id)?.skin || knownSkin(id);
    return skin ? () => meebitFace(skin) : () => iconUrl("person");
  };
  let online = game.mp.online();
  // Act, then reopen the list so it shows the change.
  const act = (job: () => Promise<unknown>) => async () => {
    game.ui.closePanel(true);
    game.ui.loading(t("fr.loading"));
    await job();
    game.ui.loading(null);
    void game.openFriends();
  };
  const where = (id: string) => {
    const r = online.get(id);
    if (!r) {
      // Seen from here, or the last time their game put their level online.
      const at = Math.max(lastSeen(id), scoreAt.get(id) ?? 0);
      return at ? t("fr.lastSeen", { when: ago(at, getLang()) }) : t("fr.offline");
    }
    const a = r.area;
    return t("fr.online", { where: a.startsWith("floor:") ? game.floorTitle(floorIn(a).floor) : a.startsWith("shop") ? t("fr.inShop") : a === "lobby" ? t("lobby.name") : a === "moon" ? t("moon.name") : a === "mars" ? t("mars.name") : a === "saturn" ? t("saturn.name") : a === "sun" ? t("sun.name") : a === "meteor" ? t("meteor.name") : a === "ring" ? t("race.place") : t("village.name") }) + (r.cutOff ? ` ${t("fr.far")}` : "");
  };
  const myCode = friendCode(game.myId);
  const cards = (): Card[] => {
    online = game.mp.online();
    const view = game.friendsView;
    const list: Card[] = [];
    // My code (after the friends), big, with one tap to copy (or share, on phones).
    const shareText = t("fr.shareText", { code: myCode, url: location.origin });
    const mine: Card = { title: t("fr.myCodeTitle"), thumb: iconUrl("key"), badge: myCode, bigBadge: true, icon: "#ffd23f", desc: t("fr.myCodeDesc"), actions: [
      { label: t("fr.copyCode"), primary: true, onClick: () => {
        const byHand = () => game.ui.toast(myCode, t("fr.copyByHand"), 4);
        if (!navigator.clipboard) return byHand();
        navigator.clipboard.writeText(myCode).then(() => game.ui.toast(t("fr.codeCopied", { code: myCode }), "", 2), byHand);
      } },
    ] };
    if (typeof navigator.share === "function") {
      mine.actions.push({ label: t("fr.shareCode"), onClick: () => void navigator.share({ title: "Tower Monster", text: shareText }).catch(() => {}) });
    }
    const play = t("fr.tab.play"), mine2 = t("fr.tab.friends");
    const team = game.teamCardsFor(play);
    if (game.mp.net.team) list.push(...team); // who you're with, first
    for (const p of view.incoming) {
      list.push({ title: p.name, thumb: face(p.id), badge: t("fr.wants"), icon: "#ffb347", actions: [
        { label: t("fr.accept"), primary: true, onClick: act(() => game.changeFriend(p.id, "request", p.name)) },
        { label: t("fr.refuse"), onClick: act(() => game.changeFriend(p.id, "remove", p.name)) },
      ] });
    }
    const friendCard = (p: { id: string; name: string }) => {
      const r = online.get(p.id);
      const actions: Card["actions"] = [];
      if (r) {
        // One button to play together.
        const bring = game.bringsFriend(r.otherTeam);
        if (!r.mate && !r.cutOff) actions.push({ label: t(bring ? "fr.invite" : r.otherTeam ? "fr.joinTeam" : "fr.play"), primary: true, onClick: () => {
          game.ui.closePanel();
          game.playWith(p.id, p.name, bring);
        } });
        actions.push({ label: t("fr.message"), onClick: () => {
          game.ui.closePanel();
          game.mode = "play";
          document.body.classList.add("can-chat");
          setTimeout(() => game.openChat(), 50);
        } });
      }
      actions.push({ label: t("fr.remove"), onClick: act(() => game.changeFriend(p.id, "remove", p.name)) });
      const f = level.get(p.id);
      list.push({ tab: r ? play : mine2, title: p.name, state: r ? "online" : "offline", thumb: face(p.id), desc: where(p.id), stats: f ? [game.floorTitle(f)] : [], icon: r ? "#3dff7a" : "#5d5a70", badge: r?.mate ? t("fr.mate") : undefined, actions });
    };
    const friends = [...view.friends].sort((a, b) => a.name.localeCompare(b.name));
    friends.filter((p) => online.has(p.id)).forEach(friendCard);
    if (!friends.some((p) => online.has(p.id)) && !game.mp.net.team) list.push({ tab: play, title: t("fr.nobody"), thumb: iconUrl("person"), icon: "#5d5a70", desc: t("fr.nobody.desc"), actions: [] });
    if (!game.mp.net.team) list.push(...team);
    // Anyone playing now can be added with one button; those in the same place first.
    const known = new Set([...view.friends, ...view.outgoing, ...view.incoming].map((p) => p.id)), here = game.mp.areaKey();
    [...online].filter(([id]) => !known.has(id) && id !== game.myId).sort(([, a], [, b]) => Number(b.area === here) - Number(a.area === here)).slice(0, 8)
      .forEach(([id, r]) => list.push({ tab: play, title: r.name, thumb: face(id), desc: t("fr.nearby"), icon: "#5ab0ff", actions: [
        { label: t("fr.addThem"), primary: true, onClick: () => void game.changeFriend(id, "request", r.name).then(() => game.ui.redrawPanel()) },
      ] }));
    friends.filter((p) => !online.has(p.id)).forEach(friendCard);
    for (const p of view.outgoing) {
      list.push({ tab: mine2, title: p.name, thumb: face(p.id), badge: t("fr.pending"), icon: "#8a8aa8", actions: [
        { label: t("fr.cancel"), onClick: act(() => game.changeFriend(p.id, "remove", p.name)) },
      ] });
    }
    mine.tab = mine2;
    list.push(mine);
    // Add a friend: by code, or someone playing nearby.
    list.push({
      tab: mine2, title: t("fr.add"), desc: t("fr.typeTheirs"),
      input: { placeholder: t("fr.codePlaceholder"), min: 0, max: 0 },
      actions: [{ label: t("fr.send"), primary: true, onClick: (v) => void (async () => {
        game.ui.closePanel(true);
        game.ui.loading(t("fr.loading"));
        const who = await findByCode(v ?? "");
        const other = who && who.id !== game.myId ? who : null;
        if (other) await game.changeFriend(other.id, "request", other.name);
        game.ui.loading(null);
        if (!other) game.ui.toast(t("fr.notFound"), "", 3);
        void game.openFriends();
      })() }],
    });
    return list;
  };
  game.ui.panel(t("fr.title"), t("fr.sub"), cards, () => {
    clearInterval(live);
    game.mode = "play";
    game.input.reset();
  }, () => game.save.coins);
  // Who is online, and where, stays true while the list is open.
  const now = () => [...game.mp.online()].map(([id, r]) => `${id}${r.area}${r.otherTeam}${r.mate}${r.cutOff}`).sort().join() + game.mp.net.team + game.mp.net.members.map((m) => m.name).join() + JSON.stringify(game.friendsView);
  let shown = now();
  const live = setInterval(() => {
    const next = now();
    if (next !== shown && game.ui.redrawPanel()) shown = next;
  }, 1000);
  void Promise.all([game.fetchFriends(), getScores(200)]).then(([, scores]) => {
    if (!scores.length) return;
    saveScores(scores);
    level = new Map(scores.map((x) => [x.id, x.floor]));
    scoreAt = new Map(scores.map((x) => [x.id, x.at ?? 0]));
    shown = ""; // draw again with everybody's level
  });
}

/** The team: who is in it, or how to make one (a link to send, or a name everyone types). */
export function teamCardsFor(game: Game, tab: string): Card[] {
  const n = game.mp.net;
  const touch = typeof navigator.share === "function" && document.body.classList.contains("touch");
  const invite = { label: t(touch ? "team.share" : "team.invite.go"), primary: true, onClick: () => game.inviteByLink() };
  if (!n.team) return [
    { tab, title: t("team.invite"), icon: "#7d5cff", thumb: iconUrl("team"), desc: t("team.invite.desc"), actions: [invite] },
    { tab, title: t("team.name"), icon: "#7d5cff", thumb: iconUrl("key"), desc: t("team.card.desc"),
      input: { placeholder: t("team.placeholder"), min: 0, max: 0 },
      actions: [{ label: t("team.go"), primary: true, onClick: (v) => {
        const code = cleanTeam((v ?? "").match(/[?&]team=([^&\s]+)/)?.[1].replace(/%20|\+/g, " ") ?? v);
        if (!code) return game.ui.toast(t("team.short"), "", 3);
        game.ui.closePanel();
        game.mp.setTeam(code);
        game.ui.toast(t("team.joined", { code }), t("team.told", { code }), 5);
      } }] },
  ];
  const names = n.members.map((m) => (m.id === n.id ? `${m.name} (${t("team.you")})` : m.name));
  return [{
    tab, title: t("team.code", { code: n.team }), icon: "#7d5cff", thumb: iconUrl("team"), desc: names.length > 1 ? names.join(", ") : t("team.alone", { code: n.team }),
    badge: names.length > 1 ? t("team.count", { n: names.length }) : undefined,
    actions: [{ ...invite, primary: names.length < 2 }, { label: t("team.leave"), onClick: () => game.mp.setTeam("") }],
  }];
}

/** Send or copy a link that brings whoever opens it into this team (made now if there is none). */
export function inviteByLink(game: Game): void {
  const made = !game.mp.net.team;
  const url = game.mp.link(made ? game.mp.createTeam() : game.mp.net.team);
  if (made) game.ui.redrawPanel();
  const copy = () => void (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(
    () => game.ui.toast(t("team.copied"), "", 2), () => game.ui.toast(url, t("fr.copyByHand"), 6));
  if (typeof navigator.share === "function" && document.body.classList.contains("touch")) {
    void navigator.share({ title: "Tower Monster", text: t("team.shareText", { url }) }).catch((e) => (e as Error)?.name === "AbortError" || copy());
  } else copy();
}

/** The strongest players, with the level each has reached. */
export async function showLeaderboard(game: Game): Promise<void> {
  if (game.mode !== "play") return;
  game.mode = "busy";
  game.input.reset();
  // The list from last time at once, then the latest when the relays have answered.
  const me = game.myId;
  const esc = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const table = (all: Score[], fresh: boolean) => {
    const list = withoutDoubles(all, me);
    const mine = Math.max(game.save.bestFloor, game.save.floor), at = list.find((x) => x.id === me);
    if (at) at.floor = Math.max(at.floor, mine);
    else if (me && list.length) list.push({ id: me, name: game.playerName, floor: mine });
    list.sort((a, b) => b.floor - a.floor || a.name.localeCompare(b.name));
    // The first twenty, and yourself with your rank when you're further down.
    const rank = list.findIndex((x) => x.id === me), top = list.slice(0, 20);
    if (rank >= 20) top.push(list[rank]);
    return `<div id="lb-list">${fresh ? "" : `<p class="lb-wait">${esc(t(top.length ? "lb.updating" : "lb.loading"))}</p>`}${top.length ? `<table class="lb">${top.map((sc, i) => `<tr class="${sc.id === me ? "me" : ""}"><td class="rank"><b class="${i < 3 ? `m${i + 1}` : ""}">${(sc.id === me ? rank : i) + 1}</b></td>
      <td class="who">${faceImg(sc.id === me ? game.save.skin : sc.skin || knownSkin(sc.id))}${esc(sc.name)}</td><td class="lvl">${esc(game.floorTitle(sc.floor))}</td></tr>`).join("")}</table>` : fresh ? `<p>${esc(t("lb.empty"))}</p>` : ""}</div>`;
  };
  void Promise.all([getScores(200), game.publishScore()]).then(([list]) => {
    if (list.length) saveScores(list);
    const el = document.getElementById("lb-list");
    if (el) el.outerHTML = table(list.length ? list : savedScores(), true);
    fillFaces();
  });
  const shown = game.ui.dialog(t("lb.title"), [t("lb.sub")], ["OK"], undefined, table(savedScores(), false));
  fillFaces();
  await shown;
  game.mode = "play";
  game.input.reset();
}

/** The monster guide: each kind, with its numbers at the level this player is up to. */
/** ☰ > Settings > Difficulty report: where players got beaten on this device, to tune the game from facts. */
export function showReport(game: Game): void {
  if (game.mode !== "play" || game.ui.isPanelOpen) return;
  game.mode = "busy";
  game.input.reset();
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
          () => game.ui.toast(t("rep.copied"), "", 2), () => game.ui.toast(t("fr.copyByHand"), "", 3)) },
        { label: t("rep.reset"), onClick: () => (clearJournal(), void game.ui.redrawPanel()) },
      ] },
      ...rows.map((r): Card => ({
        title: game.floorTitle(r.floor), thumb: iconUrl(r.deaths ? "skull" : "star"), stats: line(r),
        badge: r.winRate === null ? undefined : t("rep.rate", { n: Math.round(r.winRate * 100) }), actions: [],
      })),
    ];
  };
  game.ui.panel(t("rep.title"), t("rep.sub"), cards, () => {
    game.mode = "play";
    game.input.reset();
  }, () => game.save.coins);
}
