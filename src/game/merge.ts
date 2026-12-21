import { BufferGeometry, Material, Matrix4, Mesh, Object3D, Texture, Vector3 } from "three";
import { isBox, isShared } from "./voxel";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Merge every still mesh under `root` into one mesh per material (and shadow setting).
 * Places are built from thousands of little boxes; drawing them one by one is what makes
 * phones struggle, so this turns e.g. the village into a few dozen draw calls.
 * Anything under an object in `keep` (moving or changing things) is left alone.
 */
export function mergeStatic(root: Object3D, keep: Set<Object3D> = new Set()): void {
  root.updateMatrixWorld(true);
  // Moving one face can bring it level with another: repeat until nothing overlaps.
  for (let pass = 0; pass < 5 && separateFaces(root); pass++);
  const toRoot = new Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map<string, { material: Material; cast: boolean; receive: boolean; parts: BufferGeometry[]; meshes: Mesh[] }>();

  const visit = (o: Object3D) => {
    if (keep.has(o)) return;
    const m = o as Mesh;
    if (m.isMesh && !Array.isArray(m.material) && o.visible) {
      const key = `${m.material.uuid}/${m.castShadow}/${m.receiveShadow}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { material: m.material, cast: m.castShadow, receive: m.receiveShadow, parts: [], meshes: [] }));
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
      g.applyMatrix4(new Matrix4().multiplyMatrices(toRoot, m.matrixWorld));
      b.parts.push(g);
      b.meshes.push(m);
    }
    for (const c of o.children) visit(c);
  };
  visit(root);

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue; // nothing to gain
    const merged = mergeGeometries(b.parts, false);
    if (!merged) continue;
    for (const m of b.meshes) m.removeFromParent();
    const mesh = new Mesh(merged, b.material);
    mesh.userData.merged = true;
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    root.add(mesh);
  }
}

/** How far apart faces that would share a plane are moved (metres). */
const GAP = 0.004;

interface Face {
  n: Vector3;
  d: number;
  corners: Vector3[];
  color: string;
  box: number;
}

/**
 * Stop flickering ("z-fighting"): two boxes whose faces lie in exactly the same plane fight over every
 * pixel. Where that happens, the box added later (a door on its wall, a trim, a paving slab) grows by a
 * hair so it sits cleanly in front. True if anything had to move.
 */
function separateFaces(root: Object3D): boolean {
  const boxes: Mesh[] = [];
  root.traverse((o) => {
    const m = o as Mesh;
    if (m.isMesh && isBox(m) && !m.children.length) boxes.push(m);
  });
  const levels: number[] = [];
  const planes = new Map<string, Face[]>();
  const size = new Vector3();
  boxes.forEach((m, i) => {
    const color = (m.material as Material).uuid;
    const faces: Face[] = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const side of [-0.5, 0.5]) {
        const at = (u: number, v: number) => {
          const p = [0, 0, 0];
          p[axis] = side;
          p[(axis + 1) % 3] = u;
          p[(axis + 2) % 3] = v;
          return new Vector3(p[0], p[1], p[2]).applyMatrix4(m.matrixWorld);
        };
        const corners = [at(-0.5, -0.5), at(0.5, -0.5), at(0.5, 0.5), at(-0.5, 0.5)];
        const n = new Vector3().subVectors(corners[1], corners[0]).cross(new Vector3().subVectors(corners[3], corners[0]));
        if (n.lengthSq() < 1e-10) continue;
        n.normalize().multiplyScalar(Math.sign(side));
        if (n.y < -0.9) continue; // undersides are never seen
        faces.push({ n, d: n.dot(corners[0]), corners, color, box: i });
      }
    }
    let level = 0;
    for (const f of faces) {
      const k = [f.n.x, f.n.y, f.n.z].map((x) => Math.round(x * 100) + 0).join();
      const slot = Math.round(f.d / 0.004);
      for (const near of [slot - 1, slot, slot + 1]) {
        for (const g of planes.get(`${k}/${near}`) ?? []) {
          if (g.box !== i && g.color !== f.color && Math.abs(g.d - f.d) < 0.002 && overlap(f, g)) level = Math.max(level, levels[g.box] + 1);
        }
      }
      const key = `${k}/${slot}`;
      const list = planes.get(key);
      if (list) list.push(f);
      else planes.set(key, [f]);
    }
    levels.push(level);
  });
  if (!levels.some(Boolean)) return false;
  boxes.forEach((m, i) => {
    if (!levels[i]) return;
    m.getWorldScale(size);
    const grow = 2 * GAP * levels[i];
    m.scale.set(m.scale.x * (1 + grow / Math.abs(size.x)), m.scale.y * (1 + grow / Math.abs(size.y)), m.scale.z * (1 + grow / Math.abs(size.z)));
  });
  root.updateMatrixWorld(true);
  return true;
}

/** Do two faces in the same plane overlap? (Rectangles: separated only along one of their own edges.) */
function overlap(a: Face, b: Face): boolean {
  const e = new Vector3();
  for (const f of [a, b]) {
    for (const k of [1, 3]) {
      e.subVectors(f.corners[k], f.corners[0]).normalize();
      const range = (c: Vector3[]) => {
        const v = c.map((p) => p.dot(e));
        return [Math.min(...v), Math.max(...v)];
      };
      const [a0, a1] = range(a.corners), [b0, b1] = range(b.corners);
      if (a1 - b0 < 0.003 || b1 - a0 < 0.003) return false;
    }
  }
  return true;
}

/**
 * Free everything a place made for itself when it goes away: its geometry (merged or not), and
 * its own materials and their textures (signs, walls...). Shared voxel materials and the shared
 * box stay. Without this, every trip between places left a little more on the GPU.
 */
export function disposeMerged(root: Object3D): void {
  const done = new Set<object>();
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    if (!isShared(mesh.geometry) && !done.has(mesh.geometry)) {
      done.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    for (const m of ([] as Material[]).concat(mesh.material)) {
      if (isShared(m) || done.has(m)) continue;
      done.add(m);
      for (const v of Object.values(m)) if ((v as Texture)?.isTexture) (v as Texture).dispose();
      m.dispose();
    }
  });
}
