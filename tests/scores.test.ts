import { expect, test } from "vitest";
import { END_FLOOR, LAST_FLOOR } from "../src/game/catalog";
import { MAX_SCORE, withoutDoubles } from "../src/game/cloud";

const s = (id: string, name: string, floor: number) => ({ id, name, floor });
const ids = (list: { id: string }[]) => list.map((x) => x.id).join("");

test("the leaderboard hides empty accounts that double someone's name", () => {
  const list = [s("a", "Mimi-7.0", 100), s("b", "Leo", 12), s("c", "leo", 5), s("d", "SC", 1), s("e", "mimi-7.0 ", 1), s("f", "SC", 1)];
  expect(ids(withoutDoubles(list, ""))).toBe("abcd"); // two Leos who both played stay
  expect(ids(withoutDoubles(list, "e"))).toBe("abcde"); // you always see yourself
  expect(ids(withoutDoubles(list, "f"))).toBe("abcf");
});

test("how long ago a friend was online, in both languages", async () => {
  const { ago } = await import("../src/game/ago");
  const now = 1_800_000_000;
  expect(ago(now - 20, "en", now)).toBe("1 minute ago");
  expect(ago(now - 300, "fr", now)).toBe("il y a 5 minutes");
  expect(ago(now - 7200, "en", now)).toBe("2 hours ago");
  expect(ago(now - 86400, "fr", now)).toBe("hier");
  expect(ago(now - 86400 * 65, "en", now)).toBe("2 months ago");
  expect(ago(now + 50, "en", now)).toBe("1 minute ago"); // a friend's clock slightly ahead
});

test("the leaderboard takes every level, up to the end of the last planet", () => {
  expect(MAX_SCORE).toBeGreaterThanOrEqual(LAST_FLOOR);
  expect(MAX_SCORE).toBeGreaterThanOrEqual(END_FLOOR);
});
