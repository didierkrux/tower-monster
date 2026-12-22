import { generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { newTeamCode, signerOf, signPeer, teamKey, teamProof, teamTag } from "../src/game/identity";
import { Net } from "../src/game/net";
import { cleanMonsters, cleanState } from "../src/game/proto";

vi.mock("trystero", () => ({ joinRoom: () => { throw new Error("no network in tests"); } }));

const hello = async (code: string, peer: string, who: unknown = null) => {
  const k = await teamKey(code);
  return JSON.stringify({ t: "hello", tag: await teamTag(k), proof: await teamProof(k, peer), tj: 1, who });
};

describe("only teammates and friends are believed", () => {
  let net: Net;
  const got: string[] = [];
  beforeEach(async () => {
    got.length = 0;
    net = new Net();
    net.id = "me";
    for (const k of ["hurt", "kill", "mon", "state"]) net.on(k, (m) => got.push(`${k}:${m.from}`));
    net.setTeam("ABCDEFGH");
    await vi.waitFor(async () => {
      net.receive("probe", await hello("ABCDEFGH", "probe"));
      await new Promise((r) => setTimeout(r, 20));
      expect(net.isMate("probe")).toBe(true);
    });
  });
  test("a stranger's blows and kills are ignored", () => {
    net.receive("stranger", JSON.stringify({ t: "hurt", team: "ABCDEFGH", dmg: 99 }));
    net.receive("stranger", JSON.stringify({ t: "kill", team: "ABCDEFGH", coins: 1e9 }));
    expect(got).toEqual([]);
    net.receive("probe", JSON.stringify({ t: "hurt", dmg: 5 }));
    expect(got).toEqual(["hurt:probe"]);
  });
  test("a teammate's proof can't be reused by someone else", async () => {
    net.receive("thief", await hello("ABCDEFGH", "probe"));
    await new Promise((r) => setTimeout(r, 50));
    expect(net.isMate("thief")).toBe(false);
  });
  test("another team, or leaving mine, is not my team", async () => {
    net.receive("other", await hello("ZZZZZZZZ", "other"));
    await new Promise((r) => setTimeout(r, 150));
    expect(net.isMate("other")).toBe(false);
    expect(net.inOtherTeam("other")).toBe(true);
    net.setTeam("");
    expect(net.isMate("probe")).toBe(false);
  });
  test("an account must be signed for this very connection", async () => {
    const sk = generateSecretKey(), pk = getPublicKey(sk);
    // As it arrives from the network: nostr-tools marks events it has checked, which JSON drops.
    const wire = (e: object) => JSON.parse(JSON.stringify(e));
    expect(signerOf(wire(signPeer(sk, "ann")), "ann")).toBe(pk);
    expect(signerOf(wire(signPeer(sk, "ann")), "eve")).toBe("");
    expect(signerOf({ ...wire(signPeer(sk, "eve")), pubkey: getPublicKey(generateSecretKey()) }, "eve")).toBe("");
  });
  test("rubbish and unknown messages are dropped, and a failing handler doesn't stop the rest", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    net.on("state", () => { throw new Error("boom"); });
    for (const d of ["", "{", "null", "[]", '{"t":"bye"}', '{"t":"team-info"}', 5, null, "x".repeat(30000)]) net.receive("a", d);
    expect(got).toEqual([]);
    expect(() => net.receive("a", '{"t":"state"}')).not.toThrow();
  });
});

test("any player state becomes a safe one", () => {
  for (const bad of [{}, { x: "a", g: 5, skin: -3, m: "nope", w: null, name: {} }, { x: NaN, y: 1e99, g: [1, null, "vest"], name: "x".repeat(99) }]) {
    const s = cleanState(bad as never);
    for (const v of [s.x, s.y, s.z, s.yaw, s.hp, s.mhp, s.since, s.tf]) expect(Number.isFinite(v)).toBe(true);
    expect(Array.isArray(s.g)).toBe(true);
    expect(s.name.length).toBeLessThanOrEqual(16);
    expect(s.skin).toBeGreaterThanOrEqual(1);
  }
  expect(cleanMonsters([[1, "slime", 0, 1, 2, 0, 5, 1, 0], [2, "dragon"], null, 7])).toHaveLength(1);
  expect(cleanMonsters("x")).toEqual([]);
});

test("team codes are 8 easy characters", () => expect(newTeamCode()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/));

test("teammates who lost track of each other meet again at the first sign of life", async () => {
  const a = new Net(), b = new Net();
  a.id = "a";
  b.id = "b";
  const wire = (from: Net, to: Net) => ((from as unknown as { sendRaw: unknown }).sendRaw = (m: object) => to.receive(from.id, JSON.stringify(m)));
  wire(a, b);
  wire(b, a);
  a.setTeam("ABCDEFGH");
  b.setTeam("ABCDEFGH");
  await vi.waitFor(() => expect(a.isMate("b") && b.isMate("a")).toBe(true));
  for (const n of [a, b]) (n as unknown as { peers: Map<string, unknown> }).peers.clear(); // a phone slept for a while
  expect(a.isMate("b")).toBe(false);
  a.send({ t: "state", name: "Mimi", area: "village" });
  await vi.waitFor(() => expect(a.isMate("b") && b.isMate("a")).toBe(true));
});
