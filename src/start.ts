import { Game } from "./game/game";
import { t } from "./game/i18n";

// Tower Monster needs WebGL 2 (iPhone/iPad on iOS 15 or newer, any recent browser).
// On older devices, say so on the start screen instead of leaving it blank.
export function start(): void {
  const gl2 = (() => {
    try {
      return !!document.createElement("canvas").getContext("webgl2");
    } catch {
      return false;
    }
  })();

  if (!gl2) {
    const el = document.querySelector<HTMLElement>("#title-loading");
    if (el) {
      el.textContent = t("tooOld");
      el.classList.add("too-old");
    }
    return;
  }
  // The village signs are painted with this font: it has to be there first.
  void document.fonts?.load("72px Bungee");
  const game = new Game(document.querySelector<HTMLCanvasElement>("#game")!);
  void game.boot();
  // Handy in the browser console while building the game.
  Object.assign(window, { game });
}
