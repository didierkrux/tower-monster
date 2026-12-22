import { expect, test, vi } from "vitest";

vi.stubGlobal("document", { addEventListener() {}, visibilityState: "hidden" });
const { mergeLinks, sortFriends } = await import("../src/game/cloud");
type L = Parameters<typeof mergeLinks>[0][number];
const link = (from: string, to: string, at: number, state: L["state"] = "request"): L => ({ from, to, at, state, name: from, toName: to });

test("friends stay when the relays don't answer, or lost some notes", () => {
  const known = [link("me", "lou", 10), link("lou", "me", 11), link("me", "sam", 12), link("sam", "me", 13)];
  const ids = (l: L[]) => sortFriends(l, "me").friends.map((f) => f.id).sort();
  expect(ids(mergeLinks(known, []))).toEqual(["lou", "sam"]);
  expect(ids(mergeLinks(known, [link("lou", "me", 11)]))).toEqual(["lou", "sam"]);
});

test("the newest note wins: removed stays removed, whatever an old copy says", () => {
  const known = [link("me", "lou", 10), link("lou", "me", 11)];
  const gone = mergeLinks(known, [link("lou", "me", 20, "remove")]);
  expect(sortFriends(gone, "me").friends).toEqual([]);
  expect(sortFriends(mergeLinks(gone, known), "me").friends).toEqual([]);
});
