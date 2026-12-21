import {
  Camera, DoubleSide, Mesh, MeshBasicMaterial, Object3D, RingGeometry, Scene, Vector3,
} from "three";
import { box } from "./voxel";

interface Particle { mesh: Mesh; vel: Vector3; life: number; max: number; size: number }
interface Ring { mesh: Mesh; life: number; max: number; radius: number }
interface Floater { el: HTMLDivElement; pos: Vector3; life: number; max: number }

const ringGeo = new RingGeometry(0.85, 1, 48);
const _v = new Vector3();

/** Short-lived eye candy: bursts of cubes, shock rings and floating numbers. */
export class Effects {
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private floaters: Floater[] = [];
  private readonly root = new Object3D();

  constructor(scene: Scene, private readonly camera: Camera, private readonly layer: HTMLElement) {
    scene.add(this.root);
  }

  burst(at: Vector3, color: number, count = 10, speed = 3, size = 0.12, glow = false): void {
    for (let i = 0; i < count; i++) {
      const mesh = box(this.root, size, size, size, color, at.x, at.y, at.z,
        { shadow: false, ...(glow ? { emissive: color, glow: 1.5 } : {}) });
      const a = Math.random() * Math.PI * 2;
      const up = 0.5 + Math.random();
      const vel = new Vector3(Math.cos(a), up, Math.sin(a)).multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      const max = 0.5 + Math.random() * 0.4;
      this.particles.push({ mesh, vel, life: max, max, size });
    }
  }

  ring(at: Vector3, color: number, radius: number, duration = 0.45): void {
    const mesh = new Mesh(ringGeo, new MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, side: DoubleSide, depthWrite: false, toneMapped: false,
    }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, at.y + 0.05, at.z);
    this.root.add(mesh);
    this.rings.push({ mesh, life: duration, max: duration, radius });
  }

  text(at: Vector3, text: string, cls = ""): void {
    const el = document.createElement("div");
    el.className = `floater ${cls}`;
    el.textContent = text;
    this.layer.appendChild(el);
    this.floaters.push({ el, pos: at.clone(), life: 1, max: 1 });
  }

  update(dt: number): void {
    this.particles = this.particles.filter((p) => {
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.removeFromParent();
        return false;
      }
      p.vel.y -= 9 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.multiplyScalar(0.5);
      }
      p.mesh.scale.setScalar(p.size * (p.life / p.max));
      p.mesh.rotation.x += dt * 6;
      return true;
    });
    this.rings = this.rings.filter((r) => {
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.removeFromParent();
        (r.mesh.material as MeshBasicMaterial).dispose();
        return false;
      }
      const t = 1 - r.life / r.max;
      r.mesh.scale.setScalar(r.radius * (0.2 + 0.8 * Math.sqrt(t)));
      (r.mesh.material as MeshBasicMaterial).opacity = 0.9 * (1 - t);
      return true;
    });
    this.floaters = this.floaters.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        return false;
      }
      f.pos.y += dt * 1.2;
      placeOnScreen(f.el, f.pos, this.camera);
      f.el.style.opacity = String(Math.min(1, f.life * 2.5));
      return true;
    });
  }

  clear(): void {
    for (const p of this.particles) p.mesh.removeFromParent();
    for (const r of this.rings) r.mesh.removeFromParent();
    for (const f of this.floaters) f.el.remove();
    this.particles = [];
    this.rings = [];
    this.floaters = [];
  }
}

/** Position an absolutely placed element over a 3D point. Hides it when the point is behind the camera. */
export function placeOnScreen(el: HTMLElement, at: Vector3, camera: Camera): void {
  _v.copy(at).project(camera);
  if (_v.z > 1) {
    el.style.display = "none";
    return;
  }
  el.style.display = "";
  el.style.transform = `translate(-50%, -50%) translate(${((_v.x + 1) / 2) * innerWidth}px, ${((1 - _v.y) / 2) * innerHeight}px)`;
}
