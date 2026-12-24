// The controls page: what to do, and the keys (or the buttons, on a touch screen) that do it.
import { t, type Key } from "./i18n";
import { icon, type IconName } from "./icons";

type Row = [does: Key, keys: string[]];

const KEYS: [Key, Row[]][] = [
  ["ctl.move", [
    ["ctl.walk", ["{wasd}"]], ["ctl.look", ["{mouse}"]], ["ctl.jump", ["{space}"]], ["ctl.crouch", ["C"]], ["ctl.slow", ["{shift}"]], ["ctl.view", ["V"]], ["ctl.zoom", ["+", "−"]],
  ]],
  ["ctl.fight", [
    ["ctl.attack", ["J", "{left}"]], ["ctl.spell", ["K", "{right}"]], ["ctl.pick", ["1–9"]], ["ctl.throw", ["H"]], ["ctl.hp", ["R"]], ["ctl.mana", ["T"]], ["ctl.bomb", ["B", "N"]], ["ctl.whistle", ["U"]],
  ]],
  ["ctl.rest", [
    ["ctl.use", ["E"]], ["ctl.bag", ["I"]], ["ctl.together", ["P"]], ["ctl.menu", ["M"]], ["ctl.chat", ["{enter}"]], ["ctl.dance", ["G"]], ["ctl.danceN", ["{shift}", "1–9"]],
  ]],
];

const TOUCH: [Key, Row[]][] = [
  ["ctl.move", [["ctl.walk.t", ["{leftT}"]], ["ctl.look.t", ["{rightT}"]], ["ctl.zoom.t", ["{two}"]], ["ctl.jump", ["⤒"]], ["ctl.crouch", ["⤓"]]]],
  ["ctl.fight", [["ctl.attack", ["⚔"]], ["ctl.spell", ["✦"]], ["ctl.throw", ["➶"]], ["ctl.slots.t", ["{slots}"]]]],
  ["ctl.rest", [["ctl.use", ["E"]], ["ctl.bag", ["@bag"]], ["ctl.together", ["@friends"]], ["ctl.menu", ["@menu"]], ["ctl.chat", ["@chat"]], ["ctl.dance", ["@dance"]]]],
];

export function controlsHtml(touch: boolean): string {
  const key = (k: string) => k[0] === "@" ? `<kbd class="pic">${icon(k.slice(1) as IconName)}</kbd>` : `<kbd>${k.replace(/\{(\w+)\}/, (_, n: string) => t(`key.${n}` as Key))}</kbd>`;
  return `<div class="controls">${(touch ? TOUCH : KEYS).map(([title, rows]) => `<section><h3>${t(title)}</h3>${rows.map(([does, keys]) => `<div><span>${keys.map(key).join(" ")}</span>${t(does)}</div>`).join("")}</section>`).join("")}</div>`;
}
