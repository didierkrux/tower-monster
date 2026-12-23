// A secret on the start screen: the monster of the logo can be poked. It hops and grumbles, loses its temper at the
// fifth poke, and at the tenth bursts into a rain of little monsters and coins, then comes back golden.
import { audio } from "./audio";
import { t } from "./i18n";
import { iconUrl } from "./icons";

const LINES = 4, ANGRY = 5, BURST = 10;

export function pokeTheMonster(logo: HTMLElement, screen: HTMLElement): void {
  // Both are in index.html, so that the logo is whole from the first moment.
  const btn = logo.querySelector<HTMLButtonElement>(".poke")!, say = logo.querySelector<HTMLElement>(".say")!;
  let pokes = 0, hide = 0;
  const speak = (text: string, ms = 1400) => {
    say.textContent = text;
    say.classList.remove("hidden");
    clearTimeout(hide);
    hide = window.setTimeout(() => say.classList.add("hidden"), ms);
  };
  const move = (name: string) => {
    btn.classList.remove("hop", "shake", "pop");
    void btn.offsetWidth; // start the movement again
    btn.classList.add(name);
  };
  // Back to its idle fidgeting once a movement is over.
  btn.addEventListener("animationend", () => btn.classList.remove("hop", "shake", "pop"));
  btn.onclick = () => {
    audio.unlock();
    pokes++;
    if (pokes < ANGRY) {
      move("hop");
      audio.play("jump");
      speak(t(`egg.${(pokes % LINES) as 0 | 1 | 2 | 3}`));
    } else if (pokes < BURST) {
      btn.classList.add("angry");
      move("shake");
      audio.play("hurt");
      speak(t(pokes === BURST - 1 ? "egg.last" : "egg.angry"));
    } else {
      pokes = 0;
      btn.classList.remove("angry");
      btn.classList.add("gold");
      move("pop");
      audio.play("levelup");
      speak(t("egg.found"), 3200);
      rain(screen);
    }
  };
}

function rain(screen: HTMLElement): void {
  const sky = document.createElement("div");
  sky.className = "egg-rain";
  for (let i = 0; i < 28; i++) {
    const drop = document.createElement("img");
    drop.alt = "";
    drop.src = i % 3 ? "/logo-monster.webp" : iconUrl("coin");
    const size = 26 + ((i * 37) % 34);
    drop.style.cssText = `left:${(i * 61.8) % 100}%;width:${size}px;animation-delay:${(i * 0.09).toFixed(2)}s;animation-duration:${(1.6 + ((i * 13) % 10) / 10).toFixed(1)}s;--turn:${i % 2 ? "" : "-"}${200 + i * 20}deg`;
    sky.append(drop);
  }
  screen.append(sky);
  setTimeout(() => {
    if (!screen.classList.contains("hidden")) audio.play("coin");
    sky.remove();
  }, 4400);
}
