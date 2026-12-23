// The home picture: the real village, with players and monsters face to face. Runs inside the game (scripts/make-title.mjs).
import * as T from "three";
import { Meebit } from "/src/meebits/index.ts";
import { Monster } from "/src/game/monsters.ts";

export default async function stageTitle(game) {
  const st = game.stage, scene = st.scene, cam = st.camera;
  game.mode = 'busy'; game.player.position.set(0, 0, -30);
  const put = async (id, x, z, yaw, motion, t, y = 0) => { const m = await Meebit.load(id); await m.play(motion, { fade: 0 }); m.update(t); m.object.position.set(x, y, z); m.object.rotation.y = yaw; scene.add(m.object); m.object.traverse(o => { if (o.isMesh) o.castShadow = true; }); };
  await Promise.all([put(2000, -2.9, 18.4, .5, 'idle1', .5), put(10, -4.4, 17.2, .6, 'idle1', 1.3), put(8506, -6.2, 18, .8, 'idle1', 2)]);
  const mon = (kind, x, z, yaw, s = 1, y = 0, f = 1) => { const m = new Monster(kind, f, false, document.createElement('div'), 0x8a5cff, 0), g = m.portrait(); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.multiplyScalar(s); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); scene.add(g); };
  mon('slime', 2.6, 18.8, -.5); mon('goblin', 4.2, 17.4, -.6); mon('golem', 6.8, 15.4, -.6); mon('bat', 5.2, 18.4, -.5, .8, 1.1);
  // clouds of blocks round the Tower and far behind
  const white = new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), soft = new T.MeshBasicMaterial({ color: 0xe3f3ff, fog: false }), box = new T.BoxGeometry(1, 1, 1);
  const cloud = (x, y, z, s) => [[0, 0, 7, 1.6], [-2.2, .9, 3.4, 1.5], [1.2, 1.2, 4, 2], [3.4, .3, 3, 1.2]].forEach(([dx, dy, w, h]) => { const a = new T.Mesh(box, white); a.scale.set(w * s, h * s, 2 * s); a.position.set(x + dx * s, y + dy * s, z); scene.add(a); const u = new T.Mesh(box, soft); u.scale.set(w * s, .4 * s, 2.02 * s); u.position.set(x + dx * s, y + dy * s - h * s / 2, z); scene.add(u); });
  cloud(-15, 21, -6, 1.1); cloud(16, 17, -8, 1); cloud(-6, 25, 7, .9); cloud(7.5, 27.5, 6.5, .8); cloud(-27, 14, -20, 1.3); cloud(29, 24, -20, 1.4);
  const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#8cc6f2'); gr.addColorStop(.55, '#bfe2ff'); gr.addColorStop(.8, '#e6f3fd'); g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const sky = new T.CanvasTexture(c); sky.colorSpace = T.SRGBColorSpace; scene.background = sky; scene.fog = new T.Fog(0xd3eafc, 50, 130);
  scene.traverse(o => { if (o.isPoints) o.visible = false; if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  const s = st.sun.shadow.camera; s.left = s.bottom = -24; s.right = s.top = 24; s.near = .1; s.far = 90; s.updateProjectionMatrix(); st.sun.shadow.mapSize.setScalar(4096); st.sun.shadow.map?.dispose(); st.sun.shadow.map = null;
  const lights = () => { st.sun.target.position.set(0, 0, 10); st.sun.position.set(-16, 24, 34); };
  game.player.meebit.object.visible = false;
  const r = st.render.bind(st), V = { fov: 58, at: [0, 2.6, 26], to: [0, 7.4, 0] };
  st.render = () => { cam.fov = V.fov; cam.near = .05; cam.far = 300; cam.updateProjectionMatrix(); cam.position.set(...V.at); cam.lookAt(...V.to); cam.updateMatrixWorld(); lights(); r(); };
  st.render();
}