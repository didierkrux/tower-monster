import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { changelogMarkdown, isLater, newsSince, RELEASES } from "../src/game/changelog";

test("releases are in order, in both languages, and none is ahead of the game", () => {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  expect(isLater(RELEASES[0].version, version)).toBe(false);
  for (let i = 1; i < RELEASES.length; i++) expect(isLater(RELEASES[i - 1].version, RELEASES[i].version)).toBe(true);
  for (const r of RELEASES) for (const x of [r.title, ...r.items]) expect(x.fr && x.en).toBeTruthy();
});

test("a returning player sees only what they missed", () => {
  expect(isLater("0.10.0", "0.9.0")).toBe(true);
  expect(newsSince(RELEASES[0].version)).toEqual([]);
  expect(newsSince(RELEASES[2].version)).toEqual(RELEASES.slice(0, 2));
});

test("CHANGELOG.md is up to date (npm test -- -u writes it)", async () => {
  await expect(changelogMarkdown()).toMatchFileSnapshot("../CHANGELOG.md");
});
