import { Box3, Mesh, MeshStandardMaterial, Object3D } from "three";
import { expect, test } from "vitest";
import { GEAR, WEAPONS } from "../src/game/catalog";
import { buildGear } from "../src/game/gear";
import { buildWeapon } from "../src/game/weapons";

/** Pairs of faces of different colours lying in the same plane, facing the same way: they flicker. */
function flickers(o: Object3D): string[] {
  o.updateMatrixWorld(true);
  const parts: { b: Box3; c: string }[] = [];
  o.traverse((m) => {
    if (!(m instanceof Mesh) || Math.abs(m.rotation.x) + Math.abs(m.rotation.y) + Math.abs(m.rotation.z) > 1e-6) return;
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
