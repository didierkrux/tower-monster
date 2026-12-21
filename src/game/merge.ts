import { BufferGeometry, Material, Matrix4, Mesh, Object3D, Texture } from "three";
import { isShared } from "./voxel";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Merge every still mesh under `root` into one mesh per material (and shadow setting).
 * Places are built from thousands of little boxes; drawing them one by one is what makes
 * phones struggle, so this turns e.g. the village into a few dozen draw calls.
 * Anything under an object in `keep` (moving or changing things) is left alone.
 */
export function mergeStatic(root: Object3D, keep: Set<Object3D> = new Set()): void {
  root.updateMatrixWorld(true);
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
