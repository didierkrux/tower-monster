import { Group, Vector3 } from "three";
import type { Bound, Collider } from "./physics";
import type { Rocket } from "./rocket";

export interface Interactable {
  x: number;
  z: number;
  r: number;
  /** shown as "E : <label>" when the player is close */
  label: string;
  /** more about it, shown under the label: a sentence, then numbers */
  detail?(): { desc?: string; stats?: string[]; tier?: { label: string; color: string } } | null;
  action(): void;
  /** hidden when this returns false */
  enabled?(): boolean;
  /** a portal: walking into it is enough, no key */
  auto?: boolean;
  /** what it leads to, for the arrow that guides players: "tower", "portal" or a shop */
  goal?: string;
}

/** Targets in a training room. Each returns true when something was hit. */
export interface Training {
  /** a shot moved from a to b this frame */
  shot(a: Vector3, b: Vector3): boolean;
  swing(from: Vector3, fwd: Vector3, range: number, arc: number, damage: number): boolean;
  /** something to strike within reach? */
  near(from: Vector3, range: number): boolean;
}

/** A place the player can be: the village, the tower's hall, or a tower floor. */
export interface Area {
  readonly kind: "village" | "moon" | "mars" | "saturn" | "sun" | "meteor" | "ring" | "lobby" | "floor" | "shop" | "training";
  /** a training room's targets */
  readonly training?: Training;
  /** the aliens' saucer, where it waits */
  readonly saucer?: import("./saucer").Saucer;
  /** the ringed platform between Saturn and the Sun */
  readonly platform?: import("./platform").Platform;
  /** the rocket between the moon and Mars */
  readonly rocket?: Rocket;
  readonly group: Group;
  readonly colliders: Collider[];
  /** the player stays within this distance of the origin (or within a square room) */
  readonly bound: Bound;
  /** 1 on Earth (the default); lower: long, slow jumps */
  readonly gravity?: number;
  readonly interactables: Interactable[];
  readonly spawn: Vector3;
  /** yaw the player faces on arrival */
  readonly spawnYaw: number;
  readonly sky: number;
  readonly fog: [number, number];
  readonly name: string;
  update(dt: number, player: Vector3, camera: Vector3): void;
  dispose(): void;
}
