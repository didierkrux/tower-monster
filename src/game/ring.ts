// Saturn's ring, up close: a race track of ice going right round the planet (see race.ts for the rules, racing.ts
// for the race itself). Players meet by the start line; the obstacles are laid out for each race.

import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, RingGeometry, Vector3 } from "three";
import type { Area } from "./area";
import { t } from "./i18n";
import { disposeMerged, mergeStatic } from "./merge";
import type { Collider } from "./physics";
import { HALF_W, isSurprise, onTrack, type Racer, Thing, TRACK_R, WAKE_FOR } from "./race";
import { Alien } from "./saucer";
import { disposeAll, planet, planetRing, spaceSky } from "./space";
import { portal } from "./tower";
import { box, keepMaterial, seeded, sign } from "./voxel";

const TEAL = 0x3affd8, PINK = 0xff7ad8, GOLD = 0xffb52e, VIOLET = 0x5a3d9a, RED = 0xff4a4a;

export interface RingActions {
  /** what E does here */
  prompt(): string;
  race(): void;
  leave(): void;
}

/** Put something on the track, turned the way racers go (its +Z). */
function put(o: Object3D, s: number, x: number, y = 0): Object3D {
  const p = onTrack(s, x);
  o.position.set(p.x, y, p.z);
  o.rotation.y = p.yaw;
  return o;
}

/** The track: blocks of ice in bands of colour, glowing rails on both sides. */
function track(group: Group): InstancedMesh[] {
  const ROWS = 190, LANES = 5, w = (HALF_W * 2) / LANES, rand = seeded(12);
  const step = (Math.PI * 2) / ROWS, m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), size = new Vector3(), c = new Color();
  const ice = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.75, emissive: 0x4a3a80, emissiveIntensity: 0.25 }), ROWS * LANES);
  const bands = [0xc8b0e8, 0xf0dcb8, 0xe8c8e0, 0xf6e8cc, 0xb8a4dc];
  let i = 0;
  for (let r = 0; r < ROWS; r++) for (let l = 0; l < LANES; l++) {
    const x = -HALF_W + (l + 0.5) * w, p = onTrack((r * step + step / 2) * TRACK_R, x), long = (TRACK_R + x) * step;
    ice.setMatrixAt(i, m.compose(at.set(p.x, -0.25 - rand() * 0.015, p.z), q.setFromAxisAngle(up, p.yaw), size.set(w, 0.5, long + 0.12)));
    // Chequered at the start line; every tenth of a lap a paler strip gives a feeling of speed.
    const k = 0.9 + rand() * 0.14 + (r % 19 === 0 ? 0.12 : 0);
    ice.setColorAt(i++, c.set(bands[l]).multiplyScalar(k));
  }
  ice.receiveShadow = true;
  const rails = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0xffffff, emissiveIntensity: 0.1 }), ROWS * 2);
  i = 0;
  for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) {
    const x = side * (HALF_W + 0.2), p = onTrack((r * step + step / 2) * TRACK_R, x);
    rails.setMatrixAt(i, m.compose(at.set(p.x, 0.12, p.z), q.setFromAxisAngle(up, p.yaw), size.set(0.34, 0.4, (TRACK_R + x) * step * 0.82)));
    rails.setColorAt(i++, c.set(r % 2 ? PINK : TEAL));
  }
  // Loose ice floating on either side, all round.
  const rocks = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ roughness: 0.8, emissive: 0x4a3a80, emissiveIntensity: 0.3 }), 420);
  for (let k = 0; k < 420; k++) {
    const side = rand() < 0.45 ? -1 : 1, d = HALF_W + 1.6 + rand() * rand() * 22, p = onTrack(rand() * Math.PI * 2 * TRACK_R, side * (side < 0 ? Math.min(d, 20) : d)), s = 0.3 + rand() * 1.5;
    q.setFromAxisAngle(at.set(rand() - 0.5, 1, rand() - 0.5).normalize(), rand() * 6);
    rocks.setMatrixAt(k, m.compose(at.set(p.x, -0.9 + (rand() - 0.5) * 1.6, p.z), q, size.set(s, s * 0.7, s * 1.2)));
    rocks.setColorAt(k, c.set(bands[k % 5]).multiplyScalar(0.75 + rand() * 0.3));
  }
  const all = [ice, rails, rocks];
  for (const x of all) {
    x.frustumCulled = false;
    group.add(x);
  }
  return all;
}

export function buildRing(actions: RingActions): Area {
  const group = new Group(), still = new Group();
  const blocks = track(group);
  group.add(still);

  // The start line, and the arch over it.
  for (let i = 0; i < 20; i++) for (let j = 0; j < 2; j++) {
    const b = box(still, 0.5, 0.03, 0.5, (i + j) % 2 ? 0x1d1a26 : 0xffffff, 0, 0, 0, { shadow: false });
    put(b, j * 0.5 - 0.25, -HALF_W + 0.25 + i * 0.5, 0.012);
  }
  const arch = put(new Group(), 1.4, 0) as Group;
  for (const s of [-1, 1]) {
    box(arch, 0.5, 5.2, 0.5, VIOLET, s * (HALF_W + 0.75), 2.6, 0);
    for (let i = 0; i < 5; i++) box(arch, 0.54, 0.24, 0.54, i % 2 ? PINK : TEAL, s * (HALF_W + 0.75), 0.6 + i, 0, { emissive: i % 2 ? PINK : TEAL, glow: 0.9, shadow: false });
  }
  box(arch, HALF_W * 2 + 2, 1.5, 0.4, 0x241a4a, 0, 5.4, 0);
  still.add(arch);
  mergeStatic(still);
  // Its sign, on both faces.
  for (const back of [0, 1]) {
    const s = sign(t("race.sign"), 6, "#241a4a", "#ffe9b3");
    s.position.set(0, 5.4, back ? 0.22 : -0.22);
    s.rotation.y = back ? 0 : Math.PI;
    arch.add(s);
  }

  // The planet in the middle, its rings going on inside and outside the track.
  const sky = new Group();
  sky.add(spaceSky(420, 0.28));
  const globe = planet("saturn", 36, false);
  globe.children[0]?.removeFromParent(); // its own small ring: the track takes its place
  globe.rotation.set(0.1, 0, 0.12);
  group.add(globe);
  const rings: Mesh<RingGeometry, MeshBasicMaterial>[] = [];
  for (const [a, b] of [[41, TRACK_R - HALF_W - 0.8], [TRACK_R + HALF_W + 0.8, 104]]) {
    const r = planetRing(a, b, 160);
    r.rotation.x = -Math.PI / 2;
    r.position.y = -1.5;
    group.add(r);
    rings.push(r);
  }
  for (const [kind, r, x, y, z] of [["moon", 14, -190, 70, -170], ["moon", 7, 210, 50, 90], ["mars", 5, 60, 90, 260]] as const) {
    const m = planet(kind, r, false);
    m.position.set(x, y, z);
    sky.add(m);
  }
  group.add(sky);

  // Aliens who came to watch, on floating stands, and the one who runs the races.
  const colliders: Collider[] = [];
  const crowd: Alien[] = [], stands = new Group(), rand = seeded(5), skins = [0x7ae04a, 0x4ad8a0, 0xa8e84a, 0x5ae078], suits = [VIOLET, 0xd8508a, 0x2a7ab8, 0xc87a1a];
  for (const [s, side] of [[9, 1], [18, 1], [9, -1], [-16, 1], [150, 1], [290, 1]]) {
    const p = onTrack(s, side * (HALF_W + 3.2)), stand = put(new Group(), s, side * (HALF_W + 3.2), 0.25);
    box(stand, 2.6, 0.5, 5, 0x8a6ab8, 0, -0.1, 0);
    box(stand, 2.2, 0.06, 4.6, GOLD, 0, 0.17, 0, { shadow: false });
    stands.add(stand);
    for (let i = 0; i < 3; i++) {
      const k = Math.floor(rand() * 4), a = new Alien(group, p.x + Math.sin(p.yaw) * (i - 1) * 1.5, p.z + Math.cos(p.yaw) * (i - 1) * 1.5, p.yaw + (side > 0 ? Math.PI / 2 : -Math.PI / 2) * -1, skins[k], suits[(k + i) % 4]);
      a.group.position.y = 0.45;
      a.waving = i !== 1;
      crowd.push(a);
    }
  }
  mergeStatic(stands);
  group.add(stands);
  const boss = onTrack(-3.2, HALF_W - 1.2), chief = new Alien(group, boss.x, boss.z, boss.yaw - Math.PI / 2 - 0.5, 0x7ae04a, GOLD);
  colliders.push({ kind: "circle", x: boss.x, z: boss.z, r: 0.45 });

  const home = portal(GOLD, 1.3), homeAt = onTrack(-11, 0);
  home.position.set(homeAt.x, 0, homeAt.z);
  home.rotation.y = homeAt.yaw;
  const homeSign = sign(t("planet.saturn").toUpperCase(), 2.4, "#24164a", "#ffeec0");
  homeSign.position.set(0, 4.2, 0);
  home.add(homeSign);
  group.add(home);

  // On foot, players stay by the start line.
  const Z0 = TRACK_R - HALF_W + 0.4, Z1 = TRACK_R + HALF_W - 0.4;
  colliders.push(
    { kind: "box", minX: -30, maxX: -12.5, minZ: 40, maxZ: 90 }, { kind: "box", minX: 0.2, maxX: 30, minZ: 40, maxZ: 90 },
    { kind: "box", minX: -30, maxX: 30, minZ: 40, maxZ: Z0 }, { kind: "box", minX: -30, maxX: 30, minZ: Z1, maxZ: 90 },
  );
  const spawn = onTrack(-7, 0);
  return {
    kind: "ring",
    get name() {
      return t("race.place");
    },
    group, colliders, bound: TRACK_R + HALF_W, gravity: 0.7,
    interactables: [
      // The race is one key away from anywhere on the ring.
      { x: boss.x, z: boss.z, r: 60, get label() { return actions.prompt(); }, action: actions.race },
      { x: homeAt.x, z: homeAt.z, r: 1.1, get label() { return t("saturn.outside"); }, action: actions.leave, auto: true },
    ],
    spawn: new Vector3(spawn.x, 0, spawn.z), spawnYaw: spawn.yaw,
    sky: 0x0d0a22, fog: [70, 230],
    update(dt, player, camera) {
      sky.position.set(camera.x, 0, camera.z);
      globe.rotation.y += dt * 0.015;
      for (const a of crowd) a.update(dt);
      chief.update(dt, player);
    },
    dispose() {
      for (const b of blocks) {
        b.geometry.dispose();
        (b.material as MeshStandardMaterial).dispose();
        b.dispose();
      }
      for (const o of [sky, globe, ...rings]) {
        o.removeFromParent();
        disposeAll(o);
      }
      disposeMerged(group);
      group.removeFromParent();
    },
  };
}

const warnGeo = keepMaterial(new RingGeometry(0.72, 1, 28)), warnRed = keepMaterial(new MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.95, depthWrite: false }));

/** The obstacles of one race, as seen by one racer: only those around are drawn, and surprises when they come. */
export class CourseView {
  private readonly group = new Group();
  private readonly items: { t: Thing; o: Group; part: Object3D | null; warn: Mesh | null; alien: Alien | null; down: boolean }[];

  constructor(parent: Object3D, things: Thing[], private readonly onCrash: (at: Vector3, color: number) => void) {
    parent.add(this.group);
    this.items = things.map((t, i) => this.build(t, seeded(i + 3)));
  }

  private build(t: Thing, rand: () => number) {
    const o = put(new Group(), t.s, t.vx ? 0 : t.x) as Group, part = new Group();
    let warn: Mesh | null = null, alien: Alien | null = null;
    // Facing +Z is the way racers go: they see the -Z side.
    if (t.kind === "rock") {
      box(part, t.w * 2, t.h * 0.8, 1.2, 0x7ac8f0, 0, t.h * 0.4, 0, { emissive: 0x2a7ac8, glow: 0.35 });
      box(part, t.w * 1.2, t.h * 0.5, 0.8, 0xc8f0ff, (rand() - 0.5) * 0.4, t.h * 0.78, 0, { emissive: 0x4aa8e8, glow: 0.3 });
    } else if (t.kind === "wall") {
      const c = VIOLET, way = t.x < 0 ? 1 : -1; // arrows point to the free side: racers' left is +X here
      box(part, t.w * 2, t.h, 0.6, c, 0, t.h / 2, 0);
      box(part, t.w * 2 + 0.1, 0.2, 0.7, PINK, 0, t.h, 0, { emissive: PINK, glow: 1, shadow: false });
      for (let i = -1; i <= 1; i++) for (const y of [-1, 1]) {
        const b = box(part, 0.75, 0.2, 0.1, GOLD, i * 1.4, t.h * 0.5 + y * 0.22, -0.33, { emissive: GOLD, glow: 1.2, shadow: false });
        b.rotation.z = way * y * 0.8;
      }
    } else if (t.kind === "bar") {
      for (let i = 0; i < 10; i++) box(part, 1, 0.26, 0.26, i % 2 ? 0x1d1a26 : GOLD, -4.5 + i, t.h - 0.13, 0, { emissive: i % 2 ? 0 : GOLD, glow: 0.6 });
      for (const x of [-4.8, 0, 4.8]) box(part, 0.22, t.h, 0.22, 0xd8d4e8, x, t.h / 2, 0);
    } else if (t.kind === "boost") {
      for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
        box(part, 1.25, 0.04, 0.34, 0x5aff7a, s * 0.5, 0.03, -0.9 + i * 0.85, { emissive: 0x3aff6a, glow: 1.5, shadow: false }).rotation.y = s * 0.7;
      }
    } else if (t.kind === "meteor") {
      box(part, t.w * 1.8, 1.5, 1.7, 0x6a4a5a, 0, 0.6, 0, { emissive: 0xc83a1a, glow: 0.35 }).rotation.set(0.3, 0.5, 0.2);
      box(part, t.w * 1.2, 1.3, 1.2, 0xff8a3a, 0.2, 0.85, 0, { emissive: 0xff5a1a, glow: 0.9 }).rotation.set(0.7, 0.2, 0.5);
    } else if (t.kind === "pop") {
      for (let i = 0; i < 7; i++) {
        const c = i % 2 ? TEAL : 0xb07aff, h = t.h * (0.7 + rand() * 0.6);
        box(part, 0.42, h, 0.42, c, (i / 6 - 0.5) * t.w * 1.7, h * 0.42, (rand() - 0.5) * 0.7, { emissive: c, glow: 0.7 }).rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
      }
    } else alien = new Alien(o, 0, 0, t.vx > 0 ? -Math.PI / 2 : Math.PI / 2, 0x7ae04a, 0xd8508a);
    if (!alien) mergeStatic(part);
    o.add(part);
    if (t.kind === "meteor" || t.kind === "pop") {
      warn = new Mesh(warnGeo, warnRed);
      warn.rotation.x = -Math.PI / 2;
      warn.position.y = 0.04;
      warn.scale.setScalar(t.w * 1.25);
      o.add(warn);
    }
    o.visible = false;
    this.group.add(o);
    return { t, o, part: alien ? null : part, warn, alien, down: false };
  }

  update(dt: number, me: Racer): void {
    for (const it of this.items) {
      const { t, o } = it, ahead = t.s - me.s, age = me.woke.get(t) ?? -1;
      // Tall things vanish once passed: they would stand between the camera and the racer.
      o.visible = ahead > (t.h > 1 && !t.vx ? -0.8 : -14) && ahead < 95 && (!isSurprise(t.kind) || age >= 0 || t.kind === "walker");
      if (!o.visible) continue;
      if (it.alien) {
        // Across the track, to the racers' right is -X here.
        it.alien.group.position.x = -me.at(t);
        it.alien.group.position.y = age > 0 ? Math.abs(Math.sin(age * 11)) * 0.12 : 0;
        it.alien.waving = age >= 0;
        it.alien.update(dt);
      } else if (it.warn && it.part) {
        const k = Math.min(1, age / WAKE_FOR);
        it.warn.visible = k < 1 && Math.sin(age * 22) > -0.5;
        if (t.kind === "meteor") {
          it.part.position.set((1 - k) * 6, (1 - k) * 26, (1 - k) * 8);
          it.part.rotation.set(0, (1 - k) * 5, (1 - k) * 4);
          it.part.visible = age > 0.15;
        } else {
          const up = Math.max(0, (k - 0.72) / 0.28);
          it.part.position.y = -t.h * 1.3 * (1 - up);
          it.part.visible = up > 0;
        }
        if (k >= 1 && !it.down) {
          it.down = true;
          this.onCrash(o.position, t.kind === "meteor" ? 0xff8a3a : TEAL);
        }
      }
    }
  }

  dispose(): void {
    disposeMerged(this.group);
    this.group.removeFromParent();
  }
}
