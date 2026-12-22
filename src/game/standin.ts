import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D } from "three";
import { keepMaterial } from "./voxel";

// A simple blocky figure for a player whose Meebit isn't there: still downloading, failed, or one too
// many for this device's memory. Nobody is invisible. Shapes and colours are shared by all of them.

const COLORS = [0x7d5cff, 0xff7a59, 0x2fb58c, 0x3d9be9, 0xf2b632, 0xe45c9c];
const cube = new BoxGeometry(1, 1, 1);
const mats = new Map<number, MeshStandardMaterial>();
const mat = (c: number) => mats.get(c) ?? (mats.set(c, keepMaterial(new MeshStandardMaterial({ color: c, roughness: 0.9 }))), mats.get(c)!);

export const STANDIN_HEIGHT = 1.7;

export class StandIn {
  readonly object = new Group();
  private readonly limbs: Object3D[] = [];
  private walk = 0;

  constructor(id: string) {
    let h = 0;
    for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const shirt = mat(COLORS[h % COLORS.length]), skin = mat(0xe8b48c), dark = mat(0x2d2a3a);
    const part = (parent: Object3D, m: MeshStandardMaterial, w: number, hh: number, d: number, x: number, y: number, z = 0) => {
      const b = new Mesh(cube, m);
      b.scale.set(w, hh, d);
      b.position.set(x, y, z);
      b.castShadow = true;
      parent.add(b);
    };
    part(this.object, shirt, 0.5, 0.6, 0.28, 0, 0.95);
    part(this.object, skin, 0.42, 0.42, 0.42, 0, 1.47);
    part(this.object, dark, 0.46, 0.12, 0.46, 0, 1.7);
    for (const x of [-0.09, 0.09]) part(this.object, dark, 0.06, 0.08, 0.02, x, 1.48, 0.215);
    for (const [x, top, len, w, m] of [[-0.13, 0.66, 0.66, 0.2, dark], [0.13, 0.66, 0.66, 0.2, dark], [0.33, 1.22, 0.55, 0.14, shirt], [-0.33, 1.22, 0.55, 0.14, shirt]] as const) {
      const limb = new Group();
      limb.position.set(x, top, 0);
      part(limb, m, w, len, w, 0, -len / 2);
      this.object.add(limb);
      this.limbs.push(limb);
    }
  }

  /** `speed` in metres per second. */
  update(dt: number, speed: number): void {
    this.walk += dt * Math.min(speed, 6) * 2.6;
    const swing = Math.sin(this.walk) * Math.min(1, speed / 2) * 0.7;
    this.limbs.forEach((l, i) => (l.rotation.x = i % 2 ? -swing : swing));
  }
}
