import { Game } from "./game/game";

const game = new Game(document.querySelector<HTMLCanvasElement>("#game")!);
void game.boot();

// Handy in the browser console while building the game.
Object.assign(window, { game });
