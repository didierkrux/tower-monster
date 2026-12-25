// Which planet the player is on. Everything a Meebit wears, holds or buys takes the look of the place
// (lunar.ts, martian.ts, saturnian.ts, solar.ts, meteoric.ts). It is only a look: the same things, owned and paid for once.
import type { Planet } from "./catalog";

let here: Planet = "earth";
/** Follows where the player is (game.ts); models built from then on have that look. */
export function setLook(planet: Planet): void {
  here = planet;
}
export function look(): Planet {
  return here;
}
