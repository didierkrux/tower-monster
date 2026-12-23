// The picture shown when the game is shared: a few big characters face to face, seen through a long lens, with the
// village pale behind them so that the name stands out. Runs inside the game (scripts/make-title.mjs).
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
  const monster = (kind, x, z, yaw, scale = 1, y = 0) => {
    const g = new Monster(kind, 1, false, document.createElement("div"), 0x8a5cff, 0).portrait();
    g.position.set(x, y, Z + z);
    g.rotation.y = yaw;
    g.scale.multiplyScalar(scale);
    shade(g);
    g.userData.share = true;
    scene.add(g);
  };
  await Promise.all([hero(2000, "crystal", -1.2, 1.2, 0.5, "idle1", 0.5), hero(17128, "hammer", -2.65, 0.5, 0.45, "idle1", 1.3), hero(8506, "axe", -4, 1.1, 0.55, "idle1", 2)]);
  monster("golem", 3.95, -0.6, -0.4, 0.9);
  monster("goblin", 1.05, 1, -0.45, 1.1);
  monster("slime", 2.45, 1.7, -0.35);

  // Only the ground is kept between the characters and the Tower: houses and fences there are cut away.
  const cut = [new T.Plane(new T.Vector3(0, 0, -1), 9), new T.Plane(new T.Vector3(0, -1, 0), 0.03)], keep = new Set();
  st.renderer.localClippingEnabled = true;
  scene.traverse((o) => o.userData.share && o.traverse((x) => keep.add(x)));
  scene.traverse((o) => {
    if (!o.material) return;
    const own = (m) => Object.assign(m.clone(), keep.has(o) ? {} : { clippingPlanes: cut, clipIntersection: true, clipShadows: true });
    o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material);
  });
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, "#6fb4ea");
  sky.addColorStop(0.75, "#cfe8fb");
  g.fillStyle = sky;
  g.fillRect(0, 0, 4, 512);
  scene.background = new T.CanvasTexture(c);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = new T.Fog(0xb9dcf6, 24, 72); // clear at the characters, pale at the Tower
  scene.traverse((o) => {
    if (o.isPoints) o.visible = false;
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
    cam.fov = 17;
    cam.near = 12; // whatever stands between the camera and the characters is cut away
    cam.far = 300;
    cam.updateProjectionMatrix();
    cam.position.set(0, 2.6, Z + 17.5);
    cam.lookAt(0, 2.25, Z);
    cam.updateMatrixWorld();
    st.sun.target.position.set(0, 0, Z);
    st.sun.position.set(-5, 11, Z + 18);
    render();
  };
  st.render();
}
