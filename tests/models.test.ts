import { Box3, Group, Mesh, MeshStandardMaterial, Object3D, Quaternion } from "three";
import { expect, test } from "vitest";
import { changeClothes, CLOTHES, GEAR, WEAPONS, wornClothes } from "../src/game/catalog";
import { buildClothes } from "../src/game/clothes";
import { buildGear } from "../src/game/gear";
import { column, PROPS } from "../src/game/scenery";
import { setLook } from "../src/game/look";
import { seeded } from "../src/game/voxel";
import { buildWeapon } from "../src/game/weapons";

/** Pairs of faces of different colours lying in the same plane, facing the same way: they flicker. */
function flickers(o: Object3D): string[] {
  o.updateMatrixWorld(true);
  const parts: { b: Box3; c: string }[] = [];
  o.traverse((m) => {
    if (!(m instanceof Mesh) || Math.abs(m.getWorldQuaternion(new Quaternion()).w) < 0.999999) return;
    parts.push({ b: new Box3().setFromObject(m), c: (m.material as MeshStandardMaterial).color.getHexString() });
  });
  const out: string[] = [], axes = ["x", "y", "z"] as const;
  parts.forEach((p, i) => parts.slice(i + 1).forEach((q) => {
    if (p.c === q.c) return;
    for (const a of axes) for (const side of ["min", "max"] as const) {
      if (Math.abs(p.b[side][a] - q.b[side][a]) > 0.0015) continue;
      const share = axes.filter((b) => b !== a).every((b) => Math.min(p.b.max[b], q.b.max[b]) - Math.max(p.b.min[b], q.b.min[b]) > 0.004);
      if (share) out.push(`${p.c}/${q.c} ${side} ${a}=${p.b[side][a].toFixed(3)}`);
    }
  }));
  return out;
}

test.each(GEAR.map((g) => g.id))("no flickering faces on %s", (id) => expect(flickers(buildGear(id))).toEqual([]));
test.each(WEAPONS.map((w) => [w.id, w] as const))("no flickering faces on %s", (_, w) => {
  const model = buildWeapon(w);
  expect(model.children.length).toBeGreaterThan(0);
  expect(flickers(model)).toEqual([]);
});

test.each((["moon", "mars", "saturn", "sun", "meteor"] as const).flatMap((p) => [...GEAR.map((g) => [p, g.id, () => buildGear(g.id)] as const), ...WEAPONS.map((w) => [p, w.id, () => buildWeapon(w)] as const)]))("no flickering faces on %s, on %s", (planet, _, build) => {
  const onEarth = build().children.length;
  setLook(planet);
  try {
    const model = build();
    expect(model.children.length).not.toBe(0);
    expect(onEarth).toBeGreaterThan(0);
    expect(flickers(model)).toEqual([]);
  } finally {
    setLook("earth");
  }
});

test.each(CLOTHES.map((c) => c.id))("%s is made of a reasonable number of squares, all with a real place", (id) => {
  const g = buildClothes(id).geometry, squares = g.index!.count / 6;
  expect(squares).toBeGreaterThan(100);
  expect(squares).toBeLessThan(4000);
  expect([...g.attributes.position.array].every(Number.isFinite)).toBe(true);
});

test("one garment on each part of the body; picking it again takes it off", () => {
  let outfit = changeClothes([], "cap");
  outfit = changeClothes(outfit, "shorts");
  outfit = changeClothes(outfit, "beanie");
  expect(outfit.sort()).toEqual(["beanie", "shorts"]);
  expect(changeClothes(outfit, "beanie")).toEqual(["shorts"]);
  expect(wornClothes(["vest", "cap", "nonsense"]).map((c) => c.id)).toEqual(["cap"]);
});

test.each(PROPS.map((p) => [p]))("%s, standing in a level, doesn't flicker and leaves room to walk", (kind) => {
  for (let seed = 1; seed < 6; seed++) {
    const g = new Group();
    column(kind, g, 0, 0, seeded(seed), 0x4488cc, 0xffaa33);
    expect(flickers(g).filter((f) => !f.endsWith("min y=0.000"))).toEqual([]); // nobody sees what rests on the floor
    const size = new Box3().setFromObject(g);
    expect(size.max.y).toBeGreaterThan(2);
    expect(size.max.y).toBeLessThan(5.8);
    expect(size.min.y).toBeGreaterThan(-0.05);
  }
});
