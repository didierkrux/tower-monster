// The picture shown when the game is shared: a few big characters in front of the Tower, seen level through a long
// lens, with a plain sky on the left for the name. Runs inside the game (scripts/make-title.mjs).
import * as T from "three";
import { Meebit } from "/src/meebits/index.ts";
import { Monster } from "/src/game/monsters.ts";
import { buildWeapon } from "/src/game/weapons.ts";
import { WEAPONS } from "/src/game/catalog.ts";

export default async function stageShare(game) {
  const st = game.stage, scene = st.scene, cam = st.camera, Z = 42;
  game.mode = "busy";
  game.player.position.set(0, 0, -30);
  game.player.meebit.object.visible = false;
  const shade = (g) => g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const hero = async (id, weapon, x, z, yaw, motion, at) => {
    const m = await Meebit.load(id);
    await m.play(motion, { fade: 0 });
    m.update(at);
    m.rig.attach(buildWeapon(WEAPONS.find((w) => w.id === weapon)), "hand_r", new T.Vector3(-0.08, -0.02, 0.02));
    m.object.position.set(x, 0, Z + z);
    m.object.rotation.y = yaw;
    shade(m.object);
    m.object.userData.share = true;
    scene.add(m.object);
  };
  const monster = (kind, x, z, yaw, scale = 1, y = 0, tint = 0xffffff) => {
    const g = new Monster(kind, 1, false, document.createElement("div"), 0x8a5cff, 0).portrait();
    g.position.set(x, y, Z + z);
    g.rotation.y = yaw;
    g.scale.multiplyScalar(scale);
    shade(g);
    g.traverse((o) => { if (o.isMesh && tint !== 0xffffff && !o.material.emissive?.getHex()) (o.material = o.material.clone()).color.multiply(new T.Color(tint)).multiplyScalar(1.5); });
    g.userData.share = true;
    scene.add(g);
  };
  await Promise.all([hero(2000, "crystal", -0.75, 1.2, 0.5, "idle1", 0.5), hero(17128, "hammer", -2.25, 0.5, 0.45, "idle1", 1.3), hero(8506, "axe", -3.8, 1.1, 0.55, "idle1", 2)]);
  monster("golem", 4.2, -0.4, -0.35, 0.72, 0, 0x8f86c8);
  monster("goblin", 1.35, 1, -0.45, 1.05);
  monster("slime", 2.45, 1.9, -0.3, 0.8);

  // Nothing of the village: a paved square at dusk and the sky, so that the characters and the name stand out.
  const keep = new Set();
  scene.traverse((o) => o.userData.share && o.traverse((x) => keep.add(x)));
  scene.traverse((o) => { if ((o.isMesh || o.isPoints) && !keep.has(o)) o.visible = false; });
  const block = (w, h, d, x, y, z, color, basic) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), basic ? new T.MeshBasicMaterial({ color, fog: false }) : new T.MeshStandardMaterial({ color, roughness: 1 }));
    m.position.set(x, y, Z + z);
    m.receiveShadow = !basic;
    scene.add(m);
  };
  block(60, 1, 14, 0, -0.5, 2, 0x6a6c8c);
  for (let i = 0; i < 46; i++) block(0.5 + (i % 3) * 0.3, 0.02, 0.3 + (i % 4) * 0.1, ((i * 7.31) % 15) - 7.5, 0.01, ((i * 3.17) % 8) - 3.5, i % 2 ? 0x7a7c9d : 0x5b5d7b);
  // Stars, and a moon rising beside the Tower.
  for (let i = 0; i < 60; i++) { const k = 0.03 + (i % 3) * 0.015; block(k, k, 0.02, ((i * 5.77) % 11) - 5.5, 2.2 + ((i * 2.39) % 3), -9, 0xfff4d6, true); }
  block(0.62, 0.62, 0.05, -4.05, 2.3, -9, 0xfff1c9, true);
  for (const [x, y, k] of [[-4.2, 2.4, 0.16], [-3.92, 2.16, 0.12], [-4.0, 2.46, 0.08]]) block(k, k, 0.05, x, y, -8.9, 0xe6d3a3, true);
  // The Tower: square, of pale stone, rising out of the picture.
  const X = 3.2, STONE = 0xd8cdbd, EDGE = 0xb5a897, DARK = 0x8f8378;
  block(3, 12, 3, X, 5, -4, STONE);
  for (const side of [-1, 1]) block(0.5, 12, 0.5, X + side * 1.5, 5, -2.5, EDGE);
  for (const y of [0.15, 2.45, 4.5]) block(3.7, 0.24, 0.6, X, y, -2.45, EDGE);
  for (const [x, y, w] of [[-0.85, 0.9, 0.42], [0.95, 1.75, 0.36], [-0.95, 1.95, 0.3], [0.2, 2.95, 0.4], [-0.25, 4.05, 0.36], [0.9, 4.85, 0.3], [-0.7, 5, 0.4]]) block(w, 0.18, 0.1, X + x, y, -2.49, EDGE);
  block(1.5, 2, 0.3, X, 1, -2.45, DARK);
  block(1.16, 1.8, 0.1, X, 0.9, -2.28, 0x8a4f2a);
  for (const x of [-0.29, 0, 0.29]) block(0.04, 1.8, 0.02, X + x, 0.9, -2.22, 0x5f3318);
  for (const y of [0.5, 1.45]) block(1.16, 0.1, 0.04, X, y, -2.2, 0x3d3640);
  for (const x of [-0.75, 0.75]) { block(0.42, 0.66, 0.1, X + x, 3.5, -2.46, DARK); block(0.28, 0.5, 0.12, X + x, 3.5, -2.44, 0xffd873, true); }
  for (const [x, color] of [[-1.5, 0xd2473f], [1.5, 0x3a78cf]]) { block(0.44, 1.1, 0.06, X + x, 3.65, -2.2, color); block(0.24, 0.16, 0.06, X + x, 3.04, -2.2, color); block(0.2, 0.2, 0.08, X + x, 3.85, -2.19, 0xffd873); }
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#1d1a4a");
  sky.addColorStop(0.45, "#4a3a8e");
  sky.addColorStop(0.72, "#c7669a");
  sky.addColorStop(0.86, "#ffb070");
  g.fillStyle = sky;
  g.fillRect(0, 0, 4, 512);
  scene.background = new T.CanvasTexture(c);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = null;
  st.renderer.toneMapping = T.NoToneMapping; // clear, bright colours
  scene.traverse((o) => {
    if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true));
  });
  const s = st.sun.shadow.camera;
  s.left = s.bottom = -9;
  s.right = s.top = 9;
  s.near = 0.1;
  s.far = 60;
  s.updateProjectionMatrix();
  st.sun.shadow.mapSize.setScalar(4096);
  st.sun.shadow.map?.dispose();
  st.sun.shadow.map = null;
  const render = st.render.bind(st);
  st.render = () => {
    cam.fov = 9;
    cam.near = 20; // whatever stands between the camera and the characters is cut away
    cam.far = 300;
    cam.updateProjectionMatrix();
    cam.position.set(0, 2.42, Z + 33);
    cam.lookAt(0, 2.42, Z);
    cam.updateMatrixWorld();
    st.sun.target.position.set(0, 0, Z);
    st.sun.position.set(-5, 11, Z + 18);
    render();
  };
  st.render();
}
