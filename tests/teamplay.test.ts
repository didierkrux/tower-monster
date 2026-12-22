import { expect, test } from "vitest";
import { nextLevel, teamLevel } from "../src/game/teamplay";

const mate = (name: string, best: number, at = 0) => ({ name, best, at });

// Levels are stored five apart: 1, 6, 11… (see LEVEL_STEP).
test("a team plays the level of whoever is least far", () => {
  expect(teamLevel(36, [mate("Lou", 26), mate("Sam", 31)])).toEqual({ floor: 26, name: "Lou" });
  expect(teamLevel(11, [mate("Lou", 26)])).toEqual({ floor: 11, name: "" });
  expect(teamLevel(16, [])).toEqual({ floor: 16, name: "" });
  expect(teamLevel(16, [mate("Old version", 0)])).toEqual({ floor: 16, name: "" });
});

test("a cleared level's portal takes the whole team to the same next one", () => {
  // Mimi (8), Lou (6) and Sam (7) cleared level 6. Whatever each knows of the others' progress, they all go to 7.
  expect(nextLevel(26, 36, [mate("Lou", 26), mate("Sam", 31)])).toBe(31);
  expect(nextLevel(26, 31, [mate("Mimi", 36), mate("Sam", 31)])).toBe(31);
  expect(nextLevel(26, 31, [mate("Mimi", 36), mate("Lou", 31)])).toBe(31);
  expect(nextLevel(6, 41, [])).toBe(11);
  // They helped on a level too high for Lou: back to Lou's.
  expect(nextLevel(36, 41, [mate("Lou", 26)])).toBe(26);
  expect(nextLevel(36, 26, [mate("Mimi", 41)])).toBe(26);
});
