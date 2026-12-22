// Mixamo dance (skeleton-only glTF) -> meebits-kit motion JSON (world-space rotation from the T-pose,
// Blender axes), the format Tower Monster's motion loader reads.
import { readFileSync, writeFileSync } from "node:fs";
import { AnimationMixer, Quaternion, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const MAP = {
  pelvis: "Hips", spine_01: "Spine", spine_02: "Spine", spine_03: "Spine1", spine_04: "Spine2", spine_05: "Spine2",
  neck_01: "Neck", neck_02: "Neck", head: "Head",
  clavicle_l: "LeftShoulder", upperarm_l: "LeftArm", lowerarm_l: "LeftForeArm", hand_l: "LeftHand",
  clavicle_r: "RightShoulder", upperarm_r: "RightArm", lowerarm_r: "RightForeArm", hand_r: "RightHand",
  thigh_l: "LeftUpLeg", calf_l: "LeftLeg", foot_l: "LeftFoot", ball_l: "LeftToeBase",
  thigh_r: "RightUpLeg", calf_r: "RightLeg", foot_r: "RightFoot", ball_r: "RightToeBase",
};
const MEEBIT_HIP = 0.95; // metres, a Meebit's pelvis height (scales the hip bounce)
const FPS = 20;
const r3 = (x) => Math.round(x * 1000) / 1000;
// Three (Y up) -> kit (Blender, Z up): b = (x, -z, y)
const toKitQ = (q) => [r3(q.w), r3(q.x), r3(-q.z), r3(q.y)];
const toKitV = (v) => [r3(v.x), r3(-v.z), r3(v.y)];

/** The dances the game started with, kept exactly as they are. */
const FIRST = new Set(["boogie", "gangnam-style", "macarena", "shuffling", "thriller", "salsa", "silly", "wave-hip-hop", "two-step", "pump-it-up", "cancan", "belly-dance"].map((x) => `dance-${x}`));

/** How far under the middle of its hips a Meebit reaches in a pose (its head is big, and it has to stay above the floor). */
function lowest(turned) {
  const ys = [-0.12], chest = turned("Spine2", [0, 0.45, 0]);
  for (const x of [-0.24, 0.24]) for (const y of [0.05, 0.6]) for (const z of [-0.22, 0.22]) ys.push(chest.y + turned("Head", [x, y, z]).y);
  for (const [s, k] of [["Left", 1], ["Right", -1]]) {
    ys.push(chest.y + turned("Spine2", [0.2 * k, -0.05, 0]).y + turned(`${s}Arm`, [0.2 * k, 0, 0]).y + turned(`${s}ForeArm`, [0.28 * k, 0, 0]).y - 0.04);
    const knee = turned(`${s}UpLeg`, [0, -0.45, 0]).y - 0.05;
    ys.push(knee, knee + turned(`${s}Leg`, [0, -0.42, 0]).y);
  }
  return Math.min(...ys);
}
/** Lift the hips wherever the body would go through the floor, and bring down a clip that never touches it. */
function ground(offs, spots) {
  const height = offs.map((o, i) => MEEBIT_HIP + o.y + spots[i]), over = Math.max(0, Math.min(...height));
  const need = height.map((h) => Math.max(0, -h)), n = need.length;
  offs.forEach((o, i) => {
    let sum = 0;
    for (let k = -2; k <= 2; k++) sum += Math.max(...[-2, -1, 0, 1, 2].map((j) => need[Math.min(n - 1, Math.max(0, i + k + j))]));
    o.y += sum / 5 - over;
  });
}

function convert(file, name) {
  const buf = readFileSync(file);
  return new Promise((done, fail) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), "", (g) => {
    const scene = g.scene, bone = (n) => scene.getObjectByName(`mixamorig${n}`);
    scene.updateMatrixWorld(true);
    const rest = {}, restPos = new Vector3();
    for (const n of new Set(Object.values(MAP))) rest[n] = bone(n).getWorldQuaternion(new Quaternion());
    bone("Hips").getWorldPosition(restPos);
    const hipH = restPos.y - Math.min(bone("LeftToeBase").getWorldPosition(new Vector3()).y, bone("RightToeBase").getWorldPosition(new Vector3()).y);
    const scale = MEEBIT_HIP / hipH;
    // sanity: in the rest pose the left arm points along +X (a T-pose)
    const arm = bone("LeftForeArm").getWorldPosition(new Vector3()).sub(bone("LeftArm").getWorldPosition(new Vector3())).normalize();
    const mixer = new AnimationMixer(scene);
    const clip = g.animations[0];
    mixer.clipAction(clip).play();
    const frames = [], offs = [], spots = [];
    const n = Math.floor(Math.min(clip.duration, 10) * FPS); // the game dances a few seconds: 10 s is plenty
    for (let i = 0; i < n; i++) {
      mixer.setTime(i / FPS);
      scene.updateMatrixWorld(true);
      const row = {};
      for (const [kit, mx] of Object.entries(MAP)) {
        const w = bone(mx).getWorldQuaternion(new Quaternion());
        row[kit] = toKitQ(w.multiply(rest[mx].clone().invert()));
      }
      const p = bone("Hips").getWorldPosition(new Vector3()).sub(restPos).multiplyScalar(scale);
      offs.push(p);
      const turned = (mx, v) => new Vector3(...v).applyQuaternion(bone(mx).getWorldQuaternion(new Quaternion()).multiply(rest[mx].clone().invert()));
      spots.push(lowest(turned));
      frames.push(row);
    }
    // In place: the hips wander around the spot instead of travelling away.
    const gone = offs.at(-1).clone().sub(offs[0]).setY(0);
    if (gone.length() / (n / FPS) > 0.4) offs.forEach((o, i) => o.addScaledVector(gone, -i / (offs.length - 1)));
    if (!FIRST.has(name)) ground(offs, spots);
    const mean = offs.reduce((a, p) => a.add(p), new Vector3()).divideScalar(offs.length).setY(0);
    frames.forEach((row, i) => (row.pelvis_offset = toKitV(offs[i].sub(mean))));
    done({ name, fps: FPS, category: "dance", loop: true, travel: false, by: "Mixamo (Adobe), via didierkrux.com",
      types: { all: { speed: 0, frames } }, _check: { arm: arm.toArray().map(r3), seconds: r3(clip.duration) } });
  }, fail));
}

// Usage: node scripts/convert-dances.mjs <path to a didierkrux checkout>
const SRC = process.argv[2] ?? "../didierkrux";
const cat = JSON.parse(readFileSync(`${SRC}/src/lib/animations.json`, "utf8")).animations;
const PICK = ["boogie", "gangnam-style", "macarena", "shuffling", "thriller", "salsa", "silly", "wave-hip-hop", "two-step", "pump-it-up", "cancan", "belly-dance",
  "belly-dance-2", "break-toprock", "break-2", "break-3", "break-4", "break-flare", "break-6", "break-10", "break-wave", "rumba", "thriller-2", "thriller-3", "bottom-g", "capoeira", "ninja", "kamehameha", "piano", "spin", "taunt", "excited", "laughing", "combo-2", "combo-3", "floating", "run-ninja"];
for (const id of PICK) {
  const a = cat.find((x) => x.id === id);
  const out = await convert(`${SRC}/public/anims/${a.file}`, `dance-${id}`);
  const check = out._check; delete out._check;
  const json = JSON.stringify(out);
  writeFileSync(`public/motions/dance-${id}.json`, json);
  console.log(id, a.file, "frames", out.types.all.frames.length, "s", check.seconds, "armRest", check.arm, Math.round(json.length / 1024) + "KB");
}
