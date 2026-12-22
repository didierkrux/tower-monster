import { expect, test } from "vitest";
import { nextLevel, teamLevel } from "../src/game/teamplay";

const mate = (name: string, best: number, at = 0) => ({ name, best, at });

test("a team plays the level of whoever is least far", () => {
  expect(teamLevel(8, [mate("Lou", 6), mate("Sam", 7)])).toEqual({ floor: 6, name: "Lou" });
  expect(teamLevel(3, [mate("Lou", 6)])).toEqual({ floor: 3, name: "" });
  expect(teamLevel(4, [])).toEqual({ floor: 4, name: "" });
  expect(teamLevel(4, [mate("Old version", 0)])).toEqual({ floor: 4, name: "" });
});

test("a cleared level's portal takes the whole team to the same next one", () => {
  // Mimi (8), Lou (6) and Sam (7) cleared level 6. Whatever each knows of the others' progress, they all go to 7.
  expect(nextLevel(6, 8, [mate("Lou", 6), mate("Sam", 7)])).toBe(7);
  expect(nextLevel(6, 7, [mate("Mimi", 8), mate("Sam", 7)])).toBe(7);
  expect(nextLevel(6, 7, [mate("Mimi", 8), mate("Lou", 7)])).toBe(7);
  expect(nextLevel(2, 9, [])).toBe(3);
  // They helped on a level too high for Lou: back to Lou's.
  expect(nextLevel(8, 9, [mate("Lou", 6)])).toBe(6);
  expect(nextLevel(8, 6, [mate("Mimi", 9)])).toBe(6);
});
