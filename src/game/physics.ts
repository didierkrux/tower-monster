import type { Vector3 } from "three";

export type Collider =
  | { kind: "circle"; x: number; z: number; r: number }
  | { kind: "box"; minX: number; maxX: number; minZ: number; maxZ: number };

/** How far a place goes from its middle: a circle's radius, or half the side of a square room. */
export type Bound = number | { half: number };
/** The distance from the middle to the nearest wall. */
export const reach = (b: Bound): number => (typeof b === "number" ? b : b.half);
/** Bring a point back within `margin` of the walls. Returns false when it was outside. */
export function keepIn(pos: { x: number; z: number }, bound: Bound, margin = 0): boolean {
  const max = reach(bound) - margin;
  if (typeof bound !== "number") {
    const ok = Math.abs(pos.x) <= max && Math.abs(pos.z) <= max;
    pos.x = Math.max(-max, Math.min(max, pos.x));
    pos.z = Math.max(-max, Math.min(max, pos.z));
    return ok;
  }
  const d = Math.hypot(pos.x, pos.z);
  if (d <= max) return true;
  pos.x *= max / d;
  pos.z *= max / d;
  return false;
}

/** Push a circle of `radius` at `pos` (x, z) out of every collider and keep it within the walls. */
export function resolve(pos: Vector3, radius: number, colliders: Collider[], bound: Bound): void {
  for (const c of colliders) {
    if (c.kind === "circle") {
      const dx = pos.x - c.x, dz = pos.z - c.z;
      const d = Math.hypot(dx, dz), min = c.r + radius;
      if (d < min && d > 1e-6) {
        pos.x = c.x + (dx / d) * min;
        pos.z = c.z + (dz / d) * min;
      }
    } else {
      const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - cx, dz = pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d < radius) {
        if (d > 1e-6) {
          pos.x = cx + (dx / d) * radius;
          pos.z = cz + (dz / d) * radius;
        } else {
          // Centre inside the box: leave by the nearest side.
          const exits = [pos.x - c.minX, c.maxX - pos.x, pos.z - c.minZ, c.maxZ - pos.z];
          const i = exits.indexOf(Math.min(...exits));
          if (i === 0) pos.x = c.minX - radius;
          else if (i === 1) pos.x = c.maxX + radius;
          else if (i === 2) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }
  }
  keepIn(pos, bound, radius);
}

/** Axis-aligned box collider for a w x d footprint centred at (x, z), turned by yaw (multiples of 90° only). */
export function boxCollider(x: number, z: number, w: number, d: number, yaw = 0): Collider {
  const quarter = Math.round(yaw / (Math.PI / 2)) % 2 !== 0;
  const hw = (quarter ? d : w) / 2, hd = (quarter ? w : d) / 2;
  return { kind: "box", minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
}

/** Move `dist` along `dir` in small steps, stopped by walls: a single leap could land on the far side of one. */
export function leap(pos: Vector3, dir: { x: number; z: number }, dist: number, radius: number, colliders: Collider[], bound: Bound): void {
  const steps = Math.ceil(dist / 0.2);
  for (let i = 0; i < steps; i++) {
    pos.x += (dir.x * dist) / steps;
    pos.z += (dir.z * dist) / steps;
    resolve(pos, radius, colliders, bound);
  }
}
