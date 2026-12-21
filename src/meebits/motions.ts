import { Vector3 } from "three";
import { quatFromKit, vecFromKit } from "./axes";
import type { MotionName } from "./names";
import { BodyType, Frame, MOTION_BONES } from "./rig";

/** Bailey's 23 motions for MeebCo (MIT, from meebits-kit), served from public/motions. */
export { MOTION_NAMES } from "./names";
export type { MotionName } from "./names";

export interface Motion {
  name: MotionName;
  category: string;
  fps: number;
  /** false for greet and present, which play once */
  loop: boolean;
  /** walks and runs: baked in place, move the Meebit at `speed` yourself */
  travel: boolean;
  /** metres per second over the ground */
  speed: number;
  frames: Frame[];
  /** seconds for one cycle (loop) or the whole clip */
  duration: number;
}

interface RawMotion {
  name: string;
  fps: number;
  category: string;
  loop: boolean;
  travel: boolean;
  /** one version per skeleton, or a single "all" (the dances) */
  types: Partial<Record<BodyType | "all", { speed: number; frames: Record<string, number[]>[] }>>;
}

const raw = new Map<MotionName, Promise<RawMotion>>();
const converted = new Map<string, Promise<Motion>>();

function fetchRaw(name: MotionName): Promise<RawMotion> {
  let p = raw.get(name);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}motions/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load motion ${name}: HTTP ${r.status}`);
      return r.json();
    });
    p.catch(() => raw.delete(name));
    raw.set(name, p);
  }
  return p;
}

/** A motion in the version made for `body`, converted to Three.js axes. Cached. */
export function loadMotion(name: MotionName, body: BodyType): Promise<Motion> {
  const key = `${name}/${body}`;
  let p = converted.get(key);
  if (!p) {
    p = fetchRaw(name).then((m) => {
      const data = (m.types[body] ?? m.types.all)!;
      const frames: Frame[] = data.frames.map((row) => ({
        rot: MOTION_BONES.map((b) => quatFromKit(row[b] ?? [1, 0, 0, 0])),
        pelvis: row.pelvis_offset ? vecFromKit(row.pelvis_offset) : new Vector3(),
      }));
      // Keep neighbouring keys on the same hemisphere so interpolation takes the short way.
      for (let i = 1; i < frames.length; i++) {
        frames[i].rot.forEach((q, j) => {
          if (q.dot(frames[i - 1].rot[j]) < 0) q.set(-q.x, -q.y, -q.z, -q.w);
        });
      }
      return {
        name,
        category: m.category,
        fps: m.fps,
        loop: m.loop,
        travel: m.travel,
        speed: data.speed ?? 0,
        frames,
        duration: Math.max(frames.length - 1, 1) / m.fps,
      };
    });
    p.catch(() => converted.delete(key));
    converted.set(key, p);
  }
  return p;
}
