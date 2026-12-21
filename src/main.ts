import { Game } from "./game/game";
import { checkToken } from "./meebits";

const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const status = document.querySelector<HTMLDivElement>("#status")!;
const form = document.querySelector<HTMLFormElement>("#token-form")!;
const input = document.querySelector<HTMLInputElement>("#token")!;

const game = new Game(canvas);

async function load(token: number) {
  try {
    checkToken(token);
    status.textContent = `Chargement du Meebit #${token}…`;
    const m = await game.loadPlayer(token);
    status.textContent = `Meebit #${token} · squelette ${m.bodyType}`;
    const url = new URL(location.href);
    url.searchParams.set("token", String(token));
    history.replaceState(null, "", url);
  } catch (e) {
    if ((e as Error).message === "superseded") return;
    console.error(e);
    status.textContent = (e as Error).message;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  input.blur();
  void load(Number(input.value));
});

const initial = Number(new URLSearchParams(location.search).get("token") ?? input.value);
input.value = String(initial);
void load(initial);

// Handy in the browser console while building the game.
Object.assign(window, { game });
