// The dances made for Tower Monster, written as poses and turned into the kit's motion format, like the Mixamo
// ones (convert-dances.mjs). Run: node scripts/make-dances.mjs
// Three axes, in the Meebit's own space: it faces +Z, its left is +X, up is +Y. Feet are placed on the floor
// and the knees follow (two-bone IK), so nobody slides.
import { writeFileSync } from "node:fs";
import { Euler, Quaternion, Vector3 } from "three";

const FPS = 20, BEAT = 0.5; // seconds
const HIP = 0.9, THIGH = 0.43, CALF = 0.41, HIP_W = 0.11;
const V = (a) => new Vector3(...a), D = Math.PI / 180;
const r3 = (x) => Math.round(x * 1000) / 1000;
const toKitQ = (q) => [r3(q.w), r3(q.x), r3(-q.z), r3(q.y)], toKitV = (v) => [r3(v.x), r3(-v.z), r3(v.y)];

/** Standing, arms down. up/low: directions of the upper and lower arm; body/head: degrees [lean forward, turn left, tilt right]. */
const REST = {
  hip: [0, 0, 0], turn: 0, body: [0, 0, 0], head: [0, 0, 0],
  upL: [0.25, -1, 0], lowL: [0.12, -1, 0.15], upR: [-0.25, -1, 0], lowR: [-0.12, -1, 0.15],
  footL: [0.14, 0, 0], footR: [-0.14, 0, 0],
};
const P = (o) => ({ ...REST, ...o });
const flip = ([x, y, z]) => [-x, y, z], back = ([a, b, c]) => [a, -b, -c];
const mirror = (p) => ({ hip: flip(p.hip), turn: -p.turn, body: back(p.body), head: back(p.head), upL: flip(p.upR), lowL: flip(p.lowR), upR: flip(p.upL), lowR: flip(p.lowL), footL: flip(p.footR), footR: flip(p.footL) });
const ease = (x) => x * x * (3 - 2 * x), snap = (x) => ease(Math.min(1, x * 2.6));
const blend = (a, b, k) => Object.fromEntries(Object.keys(REST).map((n) => [n, Array.isArray(a[n]) ? a[n].map((v, i) => v + (b[n][i] - v) * k) : a[n] + (b[n] - a[n]) * k]));
/** Poses one after the other, `beats` each, and round again. */
const steps = (poses, beats = 1, how = ease) => ({ beats: poses.length * beats, at: (t) => {
  const i = Math.floor(t / beats) % poses.length;
  return blend(poses[i], poses[(i + 1) % poses.length], how((t / beats) % 1));
} });
const sin = (t, per = 1) => Math.sin((t / per) * Math.PI * 2), up = (t, per = 1) => Math.abs(Math.sin((t / per) * Math.PI));

const guitar = { upR: [-0.6, -0.8, 0.2], upL: [0.7, -0.35, 0.5], lowL: [0.35, 0.35, 0.9] };
const DANCES = {
  floss: steps((() => {
    const a = P({ hip: [0.12, -0.05, 0], body: [0, 0, -5], upL: [-0.35, -1, 0.35], lowL: [-0.6, -1, 0.35], upR: [-0.75, -1, 0.3], lowR: [-0.7, -1, 0.3] });
    const b = P({ hip: [-0.12, -0.05, 0], body: [0, 0, 5], upL: [0.75, -1, -0.35], lowL: [0.7, -1, -0.35], upR: [0.35, -1, -0.45], lowR: [0.6, -1, -0.4] });
    return [a, b, a, mirror(a), mirror(b), mirror(a)];
  })(), 0.5),
  dab: steps((() => {
    const d = P({ body: [14, 15, 12], head: [28, 25, 10], hip: [0.05, -0.08, 0], upL: [1, 0.55, 0], lowL: [1, 0.55, 0], upR: [0.35, 0.25, 1], lowR: [1, 0.5, 0.25], footL: [0.26, 0, 0.05], footR: [-0.2, 0, 0] });
    const b = P({ hip: [0, -0.06, 0], upL: [0.5, -0.8, 0.3], lowL: [0, 0.2, 1], upR: [-0.5, -0.8, 0.3], lowR: [0, 0.2, 1] });
    return [b, d, d, b, mirror(d), mirror(d)];
  })(), 1, snap),
  disco: steps((() => {
    const u = P({ hip: [-0.08, -0.02, 0], body: [0, -12, 8], head: [-10, -20, 0], upR: [-0.75, 1, 0.15], lowR: [-0.7, 1, 0.1], upL: [0.8, -0.5, 0], lowL: [-0.8, -0.35, 0.3], footL: [0.3, 0, 0.06], footR: [-0.18, 0, 0] });
    const d = P({ hip: [0.08, -0.09, 0], body: [8, 22, -6], head: [8, 20, 0], upR: [0.35, -0.8, 0.6], lowR: [0.7, -0.8, 0.35], upL: [0.8, -0.5, 0], lowL: [-0.8, -0.35, 0.3], footL: [0.3, 0, 0.06], footR: [-0.18, 0, 0] });
    return [u, d, u, d, mirror(u), mirror(d), mirror(u), mirror(d)];
  })()),
  robot: steps([
    P({ upL: [1, 0, 0], lowL: [0, 1, 0], upR: [-1, 0, 0], lowR: [0, -1, 0] }),
    P({ body: [0, 30, 0], head: [0, -30, 0], upL: [1, 0, 0], lowL: [0, -1, 0], upR: [-1, 0, 0], lowR: [0, 1, 0] }),
    P({ body: [25, 0, 0], head: [0, 35, 0], upL: [0.3, -0.6, 0.8], lowL: [0, 0, 1], upR: [-0.3, -0.6, 0.8], lowR: [0, 0, 1] }),
    P({ hip: [0, -0.1, 0], body: [0, -30, 0], head: [0, 30, 0], upL: [0.2, 0, 1], lowL: [0, 1, 0.1], upR: [-0.3, -1, 0], lowR: [0, 0, 1] }),
    P({ body: [0, 0, 15], head: [0, 0, -20], upL: [1, 0, 0], lowL: [1, 0, 0], upR: [-1, 0, 0], lowR: [-1, 0, 0] }),
    P({ body: [0, 0, -15], head: [0, 0, 20], upL: [0.2, 0, 1], lowL: [-1, 0, 0.1], upR: [-0.2, 0, 1], lowR: [1, 0, 0.1] }),
  ], 1, (x) => Math.min(1, x * 5)),
  chicken: { beats: 8, at: (t) => {
    if (t < 4) {
      const f = up(t, 0.5);
      return P({ hip: [0, -0.12 - 0.05 * up(t), 0], body: [18, 0, 0], head: [-14 + 22 * up(t), 0, 0], upL: [1, -0.5 + 0.8 * f, -0.2], lowL: [-0.75, -0.25, 0.25], upR: [-1, -0.5 + 0.8 * f, -0.2], lowR: [0.75, -0.25, 0.25], footL: [0.2, 0, 0], footR: [-0.2, 0, 0] });
    }
    return P({ hip: [0.12 * sin(t, 0.5), -0.15, -0.05], body: [35, 0, -9 * sin(t, 0.5)], head: [-25, 0, 0], upL: [0.8, -0.3, -0.3], lowL: [-0.7, -0.4, 0.2], upR: [-0.8, -0.3, -0.3], lowR: [0.7, -0.4, 0.2], footL: [0.2, 0, 0.05], footR: [-0.2, 0, 0.05] });
  } },
  headbang: { beats: 4, at: (t) => P({ hip: [0, -0.1 - 0.04 * up(t), 0], body: [8 + 26 * up(t), 0, 0], head: [-12 + 42 * up(t), 0, 0], upR: [-0.5, 0.9, 0.2], lowR: [-0.1, 1, 0.1], upL: [0.6, -0.8, 0.1], lowL: [0.2, 0.2, 1], footL: [0.28, 0, 0.1], footR: [-0.28, 0, -0.1] }) },
  moonwalk: { beats: 4, at: (t) => {
    const s = (p) => { const x = (((t + p) / 2) % 1); return x < 0.5 ? { z: 0.2 - 0.8 * x, y: 0 } : { z: -0.2 + 0.8 * (x - 0.5), y: 0.05 * Math.sin((x - 0.5) * 2 * Math.PI) }; };
    const l = s(0), r = s(1), w = sin(t, 2);
    return P({ turn: 90, hip: [0, -0.05, 0], body: [6, 0, 0], head: [-8 * up(t), 0, 0], upL: [0.2, -1, 0.35 * w], lowL: [0.1, -0.9, 0.35 * w + 0.35], upR: [-0.2, -1, -0.35 * w], lowR: [-0.1, -0.9, -0.35 * w + 0.35], footL: [0.12, l.y, l.z], footR: [-0.12, r.y, r.z] });
  } },
  swim: { beats: 8, at: (t) => {
    const a = (t / 2) * Math.PI * 2, arm = (k, s) => [0.35 * s, Math.cos(a + k), Math.sin(a + k)];
    return P({ hip: [0.05 * sin(t, 2), -0.1 - 0.04 * up(t), 0], body: [20, 16 * sin(t, 2), 0], head: [-10, -10 * sin(t, 2), 0], upL: arm(0, 1), lowL: arm(0.3, 0.5), upR: arm(Math.PI, -1), lowR: arm(Math.PI + 0.3, -0.5), footL: [0.18, 0, 0.05], footR: [-0.18, 0, -0.05] });
  } },
  sprinkler: { beats: 8, at: (t) => {
    const x = t % 4, turn = x < 3 ? -45 + 30 * (Math.floor(x * 2) / 2 + Math.min(0.5, (x * 2 % 1) * 1.2)) : 45 - 90 * ease(x - 3);
    return P({ hip: [0, -0.08 - 0.03 * up(t, 0.5), 0], body: [6, turn, 0], head: [0, turn * 0.2, 0], upR: [-0.35, 0.1, 1], lowR: [-0.05, 0.05, 1], upL: [1, 0.4, 0], lowL: [-0.75, 0.7, -0.1], footL: [0.22, 0, 0], footR: [-0.22, 0, 0] });
  } },
  twist: { beats: 8, at: (t) => {
    const w = sin(t, 1), low = 0.1 + 0.16 * (0.5 - 0.5 * Math.cos((t / 8) * Math.PI * 2));
    return P({ hip: [0.05 * w, -low, 0], turn: 24 * w, body: [10, -48 * w, 0], head: [0, 24 * w, 0], upL: [0.7, -0.7, 0.3 + 0.4 * w], lowL: [0.2, 0.05, 1], upR: [-0.7, -0.7, 0.3 - 0.4 * w], lowR: [-0.2, 0.05, 1], footL: [0.15, 0, 0.06 * w], footR: [-0.15, 0, -0.06 * w] });
  } },
  egyptian: steps((() => {
    const a = P({ turn: 75, hip: [0, -0.07, 0], body: [0, -60, 0], head: [0, 45, 0], upL: [1, 0, 0], lowL: [0.1, 1, 0], upR: [-1, -0.1, 0], lowR: [-0.1, -1, 0], footL: [0.1, 0, 0.2], footR: [-0.1, 0, -0.2] });
    const b = { ...a, hip: [0, -0.02, 0.12], head: [6, 45, 0], footL: [0.1, 0.1, 0.24] };
    return [a, b, a, b, mirror(a), mirror(b), mirror(a), mirror(b)];
  })()),
  dj: { beats: 8, at: (t) => {
    const hype = t % 8 >= 4, s = sin(t, 0.5);
    return P({ hip: [0, -0.06 - 0.04 * up(t), 0], body: [16, 10 * sin(t, 4), 0], head: [6 + 14 * up(t), 25, 0], upR: [-0.35, -0.7, 0.6], lowR: [0.12 * s, -0.1, 1], ...(hype ? { upL: [0.5, 1, 0.1], lowL: [0.15, 1, 0.35 * up(t)] } : { upL: [0.9, 0.2, 0.1], lowL: [-0.75, 0.9, 0] }), footL: [0.2, 0, 0], footR: [-0.2, 0, 0] });
  } },
  "star-jump": { beats: 4, at: (t) => {
    const x = up(t, 2), air = 0.22 * up(t, 1), w = 0.12 + 0.3 * x;
    return P({ hip: [0, air - 0.08 * (1 - up(t, 1)), 0], upL: [1 - 0.6 * x, -1 + 2 * x, 0], lowL: [0.8 - 0.4 * x, -1 + 2.1 * x, 0], upR: [-1 + 0.6 * x, -1 + 2 * x, 0], lowR: [-0.8 + 0.4 * x, -1 + 2.1 * x, 0], footL: [w, air, 0], footR: [-w, air, 0] });
  } },
  hula: { beats: 4, at: (t) => {
    const a = (t / 2) * Math.PI * 2, w = sin(t, 4);
    return P({ hip: [0.13 * Math.cos(a), -0.1, 0.1 * Math.sin(a)], body: [-8 * Math.sin(a), 0, 9 * Math.cos(a)], head: [0, 14 * w, -6 * Math.cos(a)], upL: [1, 0.05 + 0.2 * w, 0.2], lowL: [1, 0.25 * sin(t, 1), 0.3], upR: [-1, 0.05 - 0.2 * w, 0.2], lowR: [-1, -0.25 * sin(t, 1), 0.3], footL: [0.17, 0, 0], footR: [-0.17, 0, 0] });
  } },
  "air-guitar": { beats: 8, at: (t) => {
    const s = sin(t, 0.5), k = t % 8 >= 6 ? up(t - 6, 2) : 0;
    return P({ ...guitar, hip: [0, -0.1 - 0.03 * up(t), 0], body: [-6 - 14 * k + 10 * up(t) * (1 - k), 12, 0], head: [16 * up(t) - 20 * k, 10, 0], lowR: [0.75, -0.25 + 0.4 * s, 0.6], footL: [0.32, 0.25 * k, 0.12 + 0.2 * k], footR: [-0.28, 0, -0.08] });
  } },
  "lasso": { beats: 8, at: (t) => {
    const a = t * Math.PI * 2;
    return P({ hip: [0.04 * sin(t, 2), -0.1 + 0.07 * up(t), 0], body: [8, 8 * sin(t, 2), 0], head: [-6, 0, 0], upR: [-0.35, 1, 0.1], lowR: [0.55 * Math.cos(a), 0.9, 0.55 * Math.sin(a)], upL: [0.4, -0.6, 0.6], lowL: [-0.3, 0.1, 1], footL: [0.24, 0.08 * up(t, 2), 0.05], footR: [-0.24, 0.08 * up(t + 1, 2), -0.05] });
  } },
};

/** The rotation that takes a limb from its T-pose direction to `dir`. */
const aim = (from, dir) => new Quaternion().setFromUnitVectors(from, V(dir).normalize());
const LEFT = new Vector3(1, 0, 0), RIGHT = new Vector3(-1, 0, 0), DOWN = new Vector3(0, -1, 0);
const euler = ([x, y, z], k = 1) => new Quaternion().setFromEuler(new Euler(x * D * k, y * D * k, -z * D * k, "YXZ"));

function frame(p) {
  const hips = euler([0, p.turn, 0]), row = {}, set = (n, q) => (row[n] = toKitQ(q));
  const at = (k) => hips.clone().multiply(euler(p.body, k));
  const chest = at(1), head = chest.clone().multiply(euler(p.head));
  set("pelvis", hips);
  ["spine_01", "spine_02", "spine_03", "spine_04", "spine_05"].forEach((n, i) => set(n, at((i + 1) / 5)));
  set("neck_01", chest.clone().slerp(head, 0.4)); set("neck_02", chest.clone().slerp(head, 0.7)); set("head", head);
  for (const [s, from, u, l] of [["l", LEFT, p.upL, p.lowL], ["r", RIGHT, p.upR, p.lowR]]) {
    set(`clavicle_${s}`, chest);
    set(`upperarm_${s}`, chest.clone().multiply(aim(from, u)));
    const low = chest.clone().multiply(aim(from, l));
    set(`lowerarm_${s}`, low); set(`hand_${s}`, low);
  }
  const hip = V(p.hip).applyQuaternion(hips), fwd = new Vector3(0, 0, 1).applyQuaternion(hips);
  for (const [s, side, foot] of [["l", 1, p.footL], ["r", -1, p.footR]]) {
    const joint = new Vector3(side * HIP_W, 0, 0).applyQuaternion(hips).add(hip).setY(hip.y + HIP);
    const to = V(foot).applyQuaternion(hips).setY(foot[1] + HIP - THIGH - CALF + 0.005).sub(joint);
    const len = Math.min(to.length(), THIGH + CALF - 0.002), dir = to.normalize();
    const a = Math.acos((THIGH ** 2 + len ** 2 - CALF ** 2) / (2 * THIGH * len));
    const knee = fwd.clone().addScaledVector(dir, -fwd.dot(dir)).normalize();
    const thigh = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(knee, Math.sin(a));
    const calf = dir.clone().multiplyScalar(len).addScaledVector(thigh, -THIGH).normalize();
    // Turned with the hips, then swung.
    const swing = (d) => new Quaternion().setFromUnitVectors(DOWN, d).multiply(hips);
    set(`thigh_${s}`, swing(thigh)); set(`calf_${s}`, swing(calf));
    set(`foot_${s}`, hips); set(`ball_${s}`, hips);
  }
  row.pelvis_offset = toKitV(hip);
  return row;
}

for (const [id, { beats, at }] of Object.entries(DANCES)) {
  const n = Math.round(beats * BEAT * FPS), rounds = Math.max(1, Math.round(4 / (beats * BEAT)));
  const frames = Array.from({ length: n * rounds }, (_, i) => frame(at((i / FPS / BEAT) % beats)));
  writeFileSync(new URL(`../public/motions/dance-${id}.json`, import.meta.url), JSON.stringify({ name: `dance-${id}`, fps: FPS, category: "dance", loop: true, travel: false, by: "Tower Monster", types: { all: { speed: 0, frames } } }));
}
console.log(Object.keys(DANCES).length, "dances:", Object.keys(DANCES).join(" "));
