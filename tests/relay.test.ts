import { generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { afterEach, expect, test, vi } from "vitest";
import { Net, type NetMsg } from "../src/game/net";
import { RelayLink } from "../src/game/relay";

afterEach(() => vi.useRealTimers());

/** Relays that give every packet twice, as several real ones do. */
function world(names: string[]) {
  const subs: { f: { [k: string]: unknown }; h: { onevent(e: unknown): void } }[] = [], texts: string[] = [];
  const pool = {
    subscribe: (_: unknown, f: never, h: never) => subs.push({ f, h }),
    publish: (_: unknown, ev: { tags: string[][]; content: string }) => {
      texts.push(ev.content);
      for (const { f, h } of subs) for (const k of ["p", "t"]) {
        if ((f[`#${k}`] as string[] | undefined)?.some((v) => ev.tags.some((t) => t[0] === k && t[1] === v))) h.onevent(ev), h.onevent(ev);
      }
      return [];
    },
  };
  const players = names.map((name) => {
    const net = new Net(), link = new RelayLink(net, pool as never), account = generateSecretKey(), got: NetMsg[] = [];
    net.name = name;
    for (const t of ["hit", "chat", "mon", "bye"]) net.on(t, (m) => got.push(m));
    net.setIdentity(account);
    link.open();
    return { net, link, got, pk: getPublicKey(account), area: "village", say() { link.tick({ t: "state", name, area: this.area, x: Math.random() }, `peer-${name}`); } };
  });
  return { players, texts, go: async (ms: number) => { for (let i = 0; i < ms / 100; i++) { players.forEach((p) => p.say()); await new Promise((r) => setTimeout(r, 0)); vi.advanceTimersByTime(100); } } };
}

test("without direct links, everyone is seen, teams play together and private words stay private", async () => {
  vi.useFakeTimers({ toFake: ["Date", "performance"] });
  const { players: [a, b, c], texts, go } = world(["Mimi", "Lou", "Zoe"]);
  await go(2500);
  const id = (o: typeof a) => o.link.me;
  for (const [x, y] of [[a, b], [b, c], [c, a]]) expect(x.net.accountOf(id(y))).toBe(y.pk);
  a.net.setTeam("COUSINS", 1);
  b.net.setTeam("COUSINS", 2);
  await new Promise((r) => setTimeout(r, 400));
  a.area = b.area = "floor:3";
  await go(4000);
  expect(a.net.members.map((m) => m.name)).toEqual(["Mimi", "Lou"]);
  expect(b.net.members.map((m) => m.name)).toEqual(["Mimi", "Lou"]);
  expect(a.net.isMate(id(c))).toBe(false);
  expect(a.net.relayed("floor:3", false)).toEqual({ near: [id(b)], together: true });
  b.net.send({ t: "hit", id: 1 });
  b.net.send({ t: "hit", id: 1 });
  a.net.send({ t: "mon", list: [] });
  a.net.sendTo({ t: "chat", text: "secret words" }, [id(b)]);
  await go(1000);
  expect(a.got.filter((m) => m.t === "hit")).toHaveLength(2);
  expect(b.got.filter((m) => m.t === "mon")).toHaveLength(1);
  expect(b.got.filter((m) => m.t === "chat")).toHaveLength(1);
  expect(c.got.filter((m) => m.t !== "bye")).toEqual([]);
  expect(texts.join()).not.toContain("secret words");
});

test("a direct link takes over, and broken packets are ignored", async () => {
  vi.useFakeTimers({ toFake: ["Date", "performance"] });
  const { players: [a, b], go } = world(["Mimi", "Lou"]);
  await go(2500);
  const linked: NetMsg[] = [];
  a.net.on("linked", (m) => linked.push(m));
  a.net.receive("peer-Lou", JSON.stringify({ t: "state", name: "Lou", area: "village" }));
  expect(linked).toMatchObject([{ from: "peer-Lou", old: b.link.me }]);
  await go(2000);
  expect(a.net.relayed("village", true).near).toEqual([]);
  for (const bad of ["", "null", "3", "{", "[]", '{"q":3}', '{"n":1,"q":[null,5,{"t":"bye"}]}', '{"box":"x"}']) expect(() => a.link.receive("x", bad)).not.toThrow();
});
