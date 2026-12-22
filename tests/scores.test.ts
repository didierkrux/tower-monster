import { expect, test } from "vitest";
import { withoutDoubles } from "../src/game/cloud";

const s = (id: string, name: string, floor: number) => ({ id, name, floor });
const ids = (list: { id: string }[]) => list.map((x) => x.id).join("");

test("the leaderboard hides empty accounts that double someone's name", () => {
  const list = [s("a", "Mimi-7.0", 100), s("b", "Leo", 12), s("c", "leo", 5), s("d", "SC", 1), s("e", "mimi-7.0 ", 1), s("f", "SC", 1)];
  expect(ids(withoutDoubles(list, ""))).toBe("abcd"); // two Leos who both played stay
  expect(ids(withoutDoubles(list, "e"))).toBe("abcde"); // you always see yourself
  expect(ids(withoutDoubles(list, "f"))).toBe("abcf");
});
