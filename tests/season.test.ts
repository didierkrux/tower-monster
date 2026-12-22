import { expect, test } from "vitest";
import { seasonOf } from "../src/game/season";

test("Christmas runs from 1 December to 6 January, then everything goes back to normal", () => {
  const on = (m: number, d: number) => seasonOf(new Date(2026, m - 1, d));
  for (const [m, d] of [[12, 1], [12, 25], [12, 31], [1, 1], [1, 6]]) expect(on(m, d)).toBe("christmas");
  for (const [m, d] of [[11, 30], [1, 7], [7, 14], [10, 31]]) expect(on(m, d)).toBeNull();
});
