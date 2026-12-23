// How a level is written for players: its planet and its number there. The one place that decides it.
import { levelOn, planetOf } from "./catalog";
import { t } from "./i18n";

/** "Moon · Level 12" */
export const levelTitle = (floor: number): string => t("floor.title", { planet: t(`planet.${planetOf(floor)}`), l: levelOn(floor) });
/** "Moon 12", where there is little room */
export const levelShort = (floor: number): string => t("tl.short", { planet: t(`planet.${planetOf(floor)}`), l: levelOn(floor) });
