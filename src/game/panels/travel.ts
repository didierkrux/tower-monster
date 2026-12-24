import { hex } from "../hex";
import { icon, iconUrl } from "../icons";
import { dancesFor, LEVEL_STEP, themeOf, monsterKinds, hasGuardian, LAST_FLOOR, PLANETS, END_FLOOR, floorsOn, planetOf, visitedPlanets, Planet } from "../catalog";
import { guardianOf, ROOMS, monsterCount, topHit } from "../monsters";
import { itemThumb, monsterThumb } from "../thumbs";
import { t, tr } from "../i18n";
import { Card } from "../ui";
import { ShopKind } from "../village";
import type { Game } from "../game";

/** The big portal in the hall: straight up for a beginner, otherwise pick a level (the team's comes first). */
export function chooseFloor(game: Game): void {
  if (game.mode !== "play") return;
  const n = game.unlockedFloors();
  if (!game.picksLevel()) {
    game.go(() => game.makeFloor(1), () => game.announceFloor());
    return;
  }
  game.mode = "busy";
  game.input.reset();
  game.player.frozen = true;
  let pick = 0, fly: Planet | null = null;
  // The levels of every planet already visited, wherever the player is; each planet has its own way there.
  const open = visitedPlanets(n, { ...game.save, [game.home]: true });
  const team = game.teamCards((f) => {
    const to = planetOf(f);
    if (n >= floorsOn(to)[0] && !open.includes(to)) fly = to; // the first trip isn't to be missed
    else pick = f;
    game.ui.closePanel();
  });
  // One suggestion at a time: in a team, it's the team's level.
  const alone = !team.length;
  const level = (f: number): Card => {
    const kinds = monsterKinds(f), theme = themeOf(f), boss = hasGuardian(f), dances = dancesFor(f).filter((d) => !game.save.dances.includes(d.id));
    return {
      thumb: () => monsterThumb(boss ? guardianOf(kinds) : kinds[f % kinds.length], f),
      title: game.floorTitle(f), desc: `${tr(theme.name)} · ${t("levels.count", { r: ROOMS, n: monsterCount(f) })}`, icon: hex(theme.accent),
      stats: [
        ...game.monstersOn(f).map((m) => t("levels.monster", { name: m.name, hp: m.hp, dmg: topHit(m) })),
        ...(dances.length ? [t("levels.dance", { name: dances.map((d) => tr(d.name)).join(", ") })] : []),
      ],
      badge: f === game.save.floor && n < END_FLOOR ? t("levels.next") : boss ? t("levels.boss") : undefined,
      actions: [{ label: t(f === game.save.floor && n < END_FLOOR ? "levels.continue" : "levels.go"), primary: alone, onClick: () => {
        pick = f;
        game.ui.closePanel();
      } }],
    };
  };
  // The map: the planets with their levels; touching one shows it underneath.
  let chosen = open.includes(planetOf(game.save.floor)) ? Math.min(game.save.floor, LAST_FLOOR) : Math.min(n, floorsOn(open[0])[1]);
  const map = (): Card => ({
    title: "", actions: [], custom: {
      html: `<div class="map">${[game.home, ...PLANETS.filter((p) => p !== game.home)].map((p) => {
        const [first, last] = floorsOn(p), seen = open.includes(p), beaten = Math.max(0, Math.min(n, last + LEVEL_STEP) - first) / LEVEL_STEP;
        const count = (last - first) / LEVEL_STEP + 1;
        const state = seen ? t("map.done", { n: beaten, max: count }) : n >= first ? t("map.ready") : p === "earth" ? "" : `${icon("lock")}${t(`map.locked.${p}`)}`;
        return `<section class="${p}${seen ? "" : " shut"}"><div class="globe"></div><div class="who"><b>${t(`planet.${p}`)}</b><small>${state}</small></div>${p === game.home ? `<span class="here">${t("map.here")}</span>` : n >= first ? `<button data-fly="${p}" class="go${seen ? "" : " primary"}" aria-label="${t(`planet.${p}`)} : ${t("map.go")}">${t(seen ? "map.go" : "moon.start")}</button>` : ""}<div class="dots">${Array.from({ length: count }, (_, i) => {
          const f = first + i * LEVEL_STEP, can = seen && f <= n;
          return `<button data-f="${f}" class="${f < n ? "won" : f === n ? "next" : ""}${f === chosen ? " on" : ""}${hasGuardian(f) ? " boss" : ""}" ${can ? "" : "disabled"} title="${game.floorTitle(f)}">${i + 1}</button>`;
        }).join("")}</div></section>`;
      }).join("")}</div>`,
      bind: (el) => {
        el.querySelectorAll<HTMLButtonElement>("[data-f]").forEach((b) => (b.onclick = () => {
          chosen = Number(b.dataset.f);
          game.ui.redrawPanel();
          document.querySelector("#panel .card.wide")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); // what was picked
        }));
        el.querySelectorAll<HTMLButtonElement>("[data-fly]").forEach((b) => (b.onclick = () => {
          fly = b.dataset.fly as Planet;
          game.ui.closePanel();
        }));
      },
    },
  });
  game.ui.panel(t("levels.title"), t("levels.sub"), () => [
    ...team, map(), { ...level(chosen), wide: true },
  ], () => {
    game.player.frozen = false;
    game.mode = "play";
    game.input.reset();
    if (fly) void game.fly(fly);
    else if (pick) game.go(() => game.makeFloor(pick), () => game.announceFloor());
  }, () => game.save.coins);
}

/** Straight to anywhere on this planet, or to another one already reached. */
export function openTravel(game: Game): void {
  if (game.mode !== "play" || game.player.dead) return;
  game.mode = "busy";
  game.input.reset();
  game.player.frozen = true;
  let then: (() => void) | null = null;
  const card = (title: string, pic: string, act: () => void) => ({ title, pic, act });
  const h = game.home, inside = game.area!.kind, base = h === "earth" ? t("village.name") : t(`go.${h}Base`);
  const n = game.unlockedFloors(), reached = PLANETS.filter((p) => p !== h && n >= floorsOn(p)[0]);
  const shops: [ShopKind, string][] = [["armory", iconUrl("sword")], ["magic", iconUrl("fireball")], ["heal", iconUrl("heart")], ["gear", itemThumb("vest")], ["clothes", itemThumb("cap")], ["skins", iconUrl("person")]];
  const out = inside === "village" || inside === h;
  const places = [
    card(t("go.level"), iconUrl("tower"), () => game.chooseFloor()),
    ...(inside === "lobby" ? [] : [card(t("go.hall"), iconUrl("hall"), () => game.go(() => game.makeLobby()))]),
    ...(out ? [] : [card(base, iconUrl(h), () => game.goOut())]),
    ...shops.filter(([k]) => inside !== "shop" || k !== game.shopKind).map(([k, pic]) => card(game.shopInfo(k, false).title, pic, () => game.enterShop(k))),
    ...(h === "earth" ? ([["archery", "bow"], ["sword", "wood-sword"], ["spear", "spear"]] as const).map(([k, item]) => card(t(`train.${k}`), itemThumb(item), () => game.go(() => game.makeTraining(k)))) : []),
    ...(inside !== "ring" && (game.save.saturn || h === "saturn" || Date.now() < game.racing.invitedUntil) ? [card(t("race.title"), iconUrl("rollers"), () => game.goRing())] : []),
    ...reached.map((p) => card(t(`planet.${p}`), iconUrl(p), () => void game.fly(p))),
  ];
  game.ui.panel(t("menu.travel"), t("go.sub"), () => [{ title: "", actions: [], custom: {
    html: `<div class="places">${places.map((x, i) => `<button data-p="${i}"><img alt="" src="${x.pic}" />${x.title}</button>`).join("")}</div>`,
    bind: (el) => el.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => (b.onclick = () => {
      then = places[Number(b.dataset.p)].act;
      game.ui.closePanel();
    })),
  } }], () => {
    game.player.frozen = false;
    game.mode = "play";
    game.input.reset();
    if (!then) return;
    game.challenge = null; // a training challenge ends when leaving
    setTimeout(then, 0); // once game panel is done closing: it may open another one
  }, () => game.save.coins);
}

/** The portal outdoors: any planet already visited, through the vortex. */
export function openPortal(game: Game): void {
  if (game.mode !== "play" || game.player.dead) return;
  const to = PLANETS.filter((p) => p !== game.home && visitedPlanets(game.unlockedFloors(), game.save).includes(p));
  if (to.length < 2) return void game.fly("earth", true);
  game.mode = "busy";
  game.input.reset();
  game.player.frozen = true;
  let pick: Planet | null = null;
  game.ui.panel(t("portal.title"), t("portal.sub"), () => [{ title: "", actions: [], custom: {
    html: `<div class="places">${to.map((p) => `<button data-p="${p}"><img alt="" src="${iconUrl(p)}" />${t(`planet.${p}`)}</button>`).join("")}</div>`,
    bind: (el) => el.querySelectorAll<HTMLButtonElement>("[data-p]").forEach((b) => (b.onclick = () => {
      pick = b.dataset.p as Planet;
      game.ui.closePanel();
    })),
  } }], () => {
    game.player.frozen = false;
    game.mode = "play";
    game.input.reset();
    if (pick) void game.fly(pick, true);
  }, () => game.save.coins);
}
