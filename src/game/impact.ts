// From the Sun to the Meteorite. First on the Sun (ImpactFilm): the ground shakes, a huge rock grows in the sky and
// strikes; the blast throws the Meebit straight up, higher than the Tower. Then from space (SunStrike): the rock
// goes through the Sun, which bursts, and stays in its place; the Meebit falls towards it. After that the game
// drops the player from the sky, as on the first day.

import {
  AdditiveBlending, AmbientLight, BackSide, BoxGeometry, Color, DoubleSide, Group, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial,
  Object3D, PerspectiveCamera, Quaternion, RingGeometry, Scene, SphereGeometry, Vector3,
} from "three";
import type { Effects } from "./effects";
import type { Player } from "./player";
import type { Film } from "./saucer";
import { disposeAll, planet, spaceSky } from "./space";
import { seeded } from "./voxel";

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4(), _p = new Vector3(), _q = new Quaternion(), _s = new Vector3();

/** The meteorite on its way: the rock, a halo of fire and a long tail of blocks behind it. */
class Comet {
  readonly group = new Group();
  readonly globe: Mesh;
  private readonly tail: InstancedMesh;
  private readonly halo = new Group();
  private readonly bits;
  private time = 0;
  /** how much fire is left round it, 0 to 1 */
  fire = 1;

  constructor(parent: Object3D, private readonly r: number) {
    this.globe = planet("meteor", r, false);
    for (let i = 1; i <= 3; i++) {
      this.halo.add(new Mesh(new SphereGeometry(r * (1 + i * 0.08), 28, 18), new MeshBasicMaterial({ color: i < 2 ? 0xffb040 : 0xff4a10, side: BackSide, transparent: true, opacity: 0.24, blending: AdditiveBlending, depthWrite: false, fog: false })));
    }
    const rand = seeded(19), n = 170, c = new Color();
    this.bits = Array.from({ length: n }, () => ({ k: rand(), a: rand() * 6.283, out: 0.35 + rand() * 0.75, s: 0.1 + rand() * 0.2 }));
    this.tail = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ fog: false, toneMapped: false }), n);
    this.bits.forEach((b, i) => this.tail.setColorAt(i, c.set(b.out < 0.6 ? 0xffe08a : b.out < 0.85 ? 0xff9a20 : 0xf0380c)));
    this.tail.frustumCulled = false;
    this.group.add(this.globe, this.halo, this.tail);
    parent.add(this.group);
  }

  /** `way`: where it is going; the tail points the other way. */
  update(dt: number, way: Vector3): void {
    this.time += dt;
    this.globe.rotation.y += dt * 0.7;
    this.tail.quaternion.setFromUnitVectors(UP, _p.copy(way).normalize().negate());
    this.halo.children.forEach((h) => (((h as Mesh).material as MeshBasicMaterial).opacity = 0.4 * this.fire));
    this.tail.visible = this.fire > 0.02;
    this.bits.forEach((b, i) => {
      const k = (b.k + this.time * 0.9) % 1, out = this.r * b.out * (1.05 - k * 0.75), s = this.r * b.s * (1 - k * 0.8) * this.fire;
      _p.set(Math.cos(b.a) * out, this.r * (0.1 + k * 5), Math.sin(b.a) * out);
      this.tail.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(UP, b.a + k * 4), _s.set(s, s * 2.4, s)));
    });
    this.tail.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.tail.dispose();
    disposeAll(this.group);
  }
}

/** When it strikes, and how long the flight up lasts. */
const HIT = 4.4, THROWN = 3.1, TOP = 175;
// (The camera sees 200 m away: the rock starts nearer than it looks, and smaller.)
const FROM = new Vector3(-48, 100, 140), TO = new Vector3(2, 6, 74);

export class ImpactFilm implements Film {
  readonly done: Promise<void>;
  readonly at = { x: 0, z: 15 };
  fov = 58;
  private finish!: () => void;
  private t = 0;
  private struck = false;
  private readonly comet: Comet;
  private readonly look = new Vector3(0, 3, 30);
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private readonly p: Player, parent: Object3D, private readonly fx: Effects, private readonly on: { flash(): void; sound(name: "boom" | "rocket" | "vortex"): void }) {
    this.done = new Promise((r) => (this.finish = r));
    this.comet = new Comet(parent, 24);
    this.comet.group.position.copy(FROM);
    p.place(new Vector3(0, 0, 15), Math.PI);
    p.puppet = "idle1";
    on.sound("rocket");
  }

  step(dt: number): void {
    const t = (this.t += dt), p = this.p, k = Math.min(1, t / HIT);
    if (!this.struck) {
      // Slow far away, faster and faster near the ground.
      this.comet.group.position.lerpVectors(FROM, TO, k * k * (0.35 + 0.65 * k));
      this.comet.group.scale.setScalar(0.16 + 0.84 * k * k);
      p.yaw = Math.PI * (1 - MathUtils.smoothstep(t, 0.7, 1.3)); // turns round to look
      if (t > 2.2) p.puppet = "greet3";
      if (Math.floor(t * 2.2) !== Math.floor((t - dt) * 2.2)) {
        const a = t * 5;
        this.fx.burst(_p.set(Math.cos(a) * 5, 0.1, 15 + Math.sin(a) * 5).clone(), 0xffb020, 7, 2 + t, 0.14, true);
      }
      if (k >= 1) {
        this.struck = true;
        this.on.flash();
        this.on.sound("boom");
        this.on.sound("vortex");
        const at = p.position.clone();
        this.fx.ring(at, 0xffffff, 26, 1.3);
        this.fx.ring(at, 0xff5a10, 16, 1);
        this.fx.burst(at.setY(0.5), 0xff7a1a, 50, 15, 0.45, true);
        p.puppet = "idle3";
        p.falling = true; // arms and legs spread; as a puppet, it doesn't fall
      }
    } else {
      const u = Math.min(1, (t - HIT) / THROWN);
      p.position.y = TOP * (1 - (1 - u) ** 2.2);
      p.yaw += dt * (this.calm ? 1.5 : 5 - 3 * u);
      if (u >= 1) this.finish();
    }
    this.comet.update(dt, _s.subVectors(TO, FROM).clone());
  }

  shoot(cam: PerspectiveCamera, dt: number): void {
    const tall = cam.aspect < 1 ? 1.4 : 1, p = this.p.position, t = this.t;
    this.fov = cam.aspect < 1 ? 70 : 58;
    if (!this.struck) {
      const c = this.comet.group.position, up = MathUtils.smoothstep(t, 0.5, 1.8);
      cam.position.set(1.5, 0.75, 15 - 4.6 * tall);
      _p.set(c.x, c.y, c.z).sub(cam.position).normalize().multiplyScalar(20).add(cam.position);
      this.look.set(0, 2.2, 30).lerp(_p, up * 0.72);
      const quake = this.calm ? 0 : 0.015 + 0.09 * (t / HIT) ** 3;
      cam.position.x += Math.sin(t * 47) * quake;
      cam.position.y += Math.sin(t * 61) * quake;
    } else {
      // Above the Meebit as it comes up, the ground shrinking under it.
      const a = 0.5 + (t - HIT) * (this.calm ? 0.05 : 0.22);
      cam.position.set(p.x + Math.sin(a) * 4.6 * tall, p.y + 4.4 * tall, p.z + Math.cos(a) * 4.6 * tall);
      this.look.set(p.x, p.y + 0.8, p.z);
    }
    cam.lookAt(this.look);
    void dt;
  }

  skip(): void {
    this.finish();
  }

  end(): void {
    this.p.puppet = null;
    this.p.falling = false;
    this.comet.dispose();
  }
}

const BLOW = 2.3, STRIKE_S = 7;
const SUN_AT = new Vector3(0, 6, -190);

/** Seen from high above: the same use as SpaceTrip. */
export class SunStrike {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(50, 1, 0.1, 1500);
  readonly done: Promise<void>;
  private finish!: () => void;
  private t = 0;
  private struck = false;
  private readonly sun = planet("sun", 46, true);
  private readonly comet: Comet;
  private readonly pieces: InstancedMesh;
  private readonly bits;
  private readonly light: Mesh<SphereGeometry, MeshBasicMaterial>;
  private readonly waves: Mesh<RingGeometry, MeshBasicMaterial>[];
  private readonly from = new Vector3(190, 120, 20);
  private readonly calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** `flyer` (the player's Meebit) is lent for the trip; the game puts it back in its own scene after. */
  constructor(private readonly flyer: Object3D, private readonly height: number, private readonly on: { flash(): void; sound(name: "boom"): void }) {
    this.done = new Promise((r) => (this.finish = r));
    this.scene.background = new Color(0x05020a);
    this.scene.add(new AmbientLight(0xffe0c0, 2.6), spaceSky(800, 0.7), this.sun, flyer);
    this.sun.position.copy(SUN_AT);
    this.comet = new Comet(this.scene, 46);
    const rand = seeded(23), n = 260, c = new Color();
    this.bits = Array.from({ length: n }, () => {
      const y = rand() * 2 - 1, a = rand() * 6.283, r = Math.sqrt(1 - y * y);
      return { dir: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r), v: 26 + rand() * 75, s: 2 + rand() * 7, a: rand() * 6 };
    });
    this.pieces = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ toneMapped: false }), n);
    for (let i = 0; i < n; i++) this.pieces.setColorAt(i, c.set([0xffe45a, 0xffb01a, 0xfff2a0, 0xff7a10][i % 4]));
    this.pieces.frustumCulled = false;
    this.pieces.visible = false;
    this.light = new Mesh(new SphereGeometry(1, 32, 20), new MeshBasicMaterial({ color: 0xfff0b0, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.light.visible = false;
    this.light.position.copy(SUN_AT);
    this.waves = [0xffd060, 0xff5a10].map((color, i) => {
      const w = new Mesh(new RingGeometry(0.88, 1, 72), new MeshBasicMaterial({ color, transparent: true, side: DoubleSide, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      w.position.copy(SUN_AT);
      w.rotation.set(1.25, i ? -0.3 : 0.25, 0);
      w.visible = false;
      return w;
    });
    this.scene.add(this.pieces, this.light, ...this.waves);
  }

  skip(): void {
    this.finish();
  }

  update(dt: number): void {
    const t = (this.t += dt), u = Math.min(1, t / BLOW), after = t - BLOW;
    this.sun.rotation.y = t * 0.1;
    const at = this.comet.group.position.lerpVectors(this.from, SUN_AT, u * u * 0.4 + u * 0.6);
    if (after >= 0 && !this.struck) {
      this.struck = true;
      this.on.flash();
      this.on.sound("boom");
      this.sun.visible = false;
      this.pieces.visible = this.light.visible = true;
      for (const w of this.waves) w.visible = true;
    }
    this.comet.fire = after < 0 ? 1 : Math.max(0, 1 - after / 1.4);
    // Small on its way (a rock against a star), it has the Sun's size once in its place.
    this.comet.group.scale.setScalar(after < 0 ? 0.42 : 0.42 + 0.58 * MathUtils.smootherstep(after, 0, 1.1));
    this.comet.update(dt, _s.subVectors(SUN_AT, this.from).clone());
    if (after >= 0) {
      const fly = 1 - Math.exp(-after * 0.9);
      this.bits.forEach((b, i) => {
        const s = b.s * Math.max(0, 1 - after / 4.4);
        _p.copy(b.dir).multiplyScalar(34 + b.v * 2.6 * fly).add(SUN_AT);
        this.pieces.setMatrixAt(i, _m.compose(_p, _q.setFromAxisAngle(b.dir, b.a + after * 2), _s.setScalar(s)));
      });
      this.pieces.instanceMatrix.needsUpdate = true;
      this.light.scale.setScalar(48 + after * 70);
      this.light.material.opacity = Math.max(0, 0.95 - after * 1.1);
      this.waves.forEach((w, i) => {
        w.scale.setScalar(50 + after * (i ? 85 : 130));
        w.material.opacity = Math.max(0, 0.9 - after * 0.33);
      });
    }
    // The Meebit tumbles in front, pushed back by the blast, then falls head first towards the rock.
    const f = this.flyer, dive = MathUtils.smoothstep(t, BLOW + 1.9, STRIKE_S), kick = after < 0 ? 0 : Math.sin(Math.min(1, after / 1.6) * Math.PI), sway = this.calm ? 0.3 : 1;
    f.rotation.order = "ZXY";
    f.rotation.set(MathUtils.lerp(Math.sin(t * 0.9) * 0.5 - 0.2, -1.35, dive), Math.PI, (Math.sin(t * 0.7) * 0.5 + kick * 1.2) * sway * (1 - dive));
    f.position.set(MathUtils.lerp(-1.5, 0, dive) + Math.sin(t) * 0.12, -0.55 - this.height * 0.5 + Math.sin(t * 1.3) * 0.12 + dive * 0.5, -4.6 + kick * 0.9 - dive * 16);
    const cam = this.camera, shake = this.calm || after < 0 ? 0 : Math.max(0, 0.16 - after * 0.14);
    cam.position.set(Math.sin(t * 53) * shake, 0.4 + Math.sin(t * 67) * shake, 2.6 - dive * dive * 62);
    f.position.z -= dive * dive * 62;
    cam.fov = (cam.aspect < 1 ? 72 : 52) + dive * 10;
    cam.lookAt(at.x * 0.05, 1 + dive * 2, -60 - dive * 60);
    if (t >= STRIKE_S) this.finish();
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  dispose(): void {
    this.flyer.removeFromParent();
    this.flyer.rotation.set(0, 0, 0, "XYZ");
    this.pieces.dispose();
    this.comet.dispose();
    disposeAll(this.scene);
  }
}
