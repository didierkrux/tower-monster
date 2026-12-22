// How a level is written for players: its planet and its number there. The one place that decides it.
import { levelOn, planetOf, type Planet } from "./catalog";
import { t } from "./i18n";

export const PLANET_ICON: Record<Planet, string> = { earth: "🌍", moon: "🌙", mars: "🔴" };

/** "Moon · Level 12" */
export const levelTitle = (floor: number): string => t("floor.title", { planet: t(`planet.${planetOf(floor)}`), l: levelOn(floor) });
/** "🌙 12", where there is little room */
export const levelShort = (floor: number): string => t("tl.short", { icon: PLANET_ICON[planetOf(floor)], l: levelOn(floor) });
