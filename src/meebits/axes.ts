import { Quaternion, Vector3 } from "three";

// meebits-kit data (motions, poses) uses Blender's axes: Z up, the Meebit faces -Y,
// its left side is +X. glTF and Three.js use Y up, so the same Meebit faces +Z here.
// Blender (x, y, z) -> Three (x, z, -y). This is a rotation, so it maps quaternions
// and products of quaternions consistently.

/** A meebits-kit quaternion [w, x, y, z] in Blender axes, as a Three.js quaternion. */
export function quatFromKit(q: ArrayLike<number>, out = new Quaternion()): Quaternion {
  return out.set(q[1], q[3], -q[2], q[0]);
}

/** A meebits-kit vector [x, y, z] in Blender axes, as a Three.js vector. */
export function vecFromKit(v: ArrayLike<number>, out = new Vector3()): Vector3 {
  return out.set(v[0], v[2], -v[1]);
}

/** A rotation of `deg` degrees about an axis given in Blender axes. */
export function axisAngleFromKit(axis: [number, number, number], deg: number): Quaternion {
  return new Quaternion().setFromAxisAngle(vecFromKit(axis).normalize(), (deg * Math.PI) / 180);
}
