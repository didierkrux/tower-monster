// The game's own pictures (public/icons, drawn by `npm run icons`), used wherever the interface needs one.
import { ICON_NAMES } from "./iconNames";

export type IconName = (typeof ICON_NAMES)[number];

export const iconUrl = (name: IconName): string => `/icons/${name}.webp`;
export const icon = (name: IconName): string => `<img class="ic" alt="" src="${iconUrl(name)}" />`;
