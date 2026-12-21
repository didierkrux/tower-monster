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
    const frames = [], offs = [];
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
      frames.push(row);
    }
    // In place: the hips wander around the spot instead of travelling away.
    const mean = offs.reduce((a, p) => a.add(p), new Vector3()).divideScalar(offs.length).setY(0);
    frames.forEach((row, i) => (row.pelvis_offset = toKitV(offs[i].sub(mean))));
    done({ name, fps: FPS, category: "dance", loop: true, travel: false, by: "Mixamo (Adobe), via didierkrux.com",
      types: { all: { speed: 0, frames } }, _check: { arm: arm.toArray().map(r3), seconds: r3(clip.duration) } });
  }, fail));
}

// Usage: node scripts/convert-dances.mjs <path to a didierkrux checkout>
const SRC = process.argv[2] ?? "../didierkrux";
const cat = JSON.parse(readFileSync(`${SRC}/src/lib/animations.json`, "utf8")).animations;
const PICK = ["boogie", "gangnam-style", "macarena", "shuffling", "thriller", "salsa", "silly", "wave-hip-hop", "two-step", "pump-it-up", "cancan", "belly-dance"];
for (const id of PICK) {
  const a = cat.find((x) => x.id === id);
  const out = await convert(`${SRC}/public/anims/${a.file}`, `dance-${id}`);
  const check = out._check; delete out._check;
  const json = JSON.stringify(out);
  writeFileSync(`public/motions/dance-${id}.json`, json);
  console.log(id, a.file, "frames", out.types.all.frames.length, "s", check.seconds, "armRest", check.arm, Math.round(json.length / 1024) + "KB");
}
