import { Camera, Group, MathUtils, Material, Mesh, MeshStandardMaterial, Object3D, Vector3 } from "three";
import { damageScale, difficulty, MonsterKind, worldOf } from "./catalog";
import { placeOnScreen } from "./effects";
import { t, Text, tr } from "./i18n";
import { Collider, resolve } from "./physics";
import { box, keepMaterial } from "./voxel";

interface Stats {
  name: Text;
  hp: number;
  damage: number;
  speed: number;
  /** attack reach (melee) or shooting distance (ranged) */
  range: number;
  radius: number;
  coins: number;
  cooldown: number;
  windup: number;
  height: number;
  flying?: boolean;
  ranged?: boolean;
}

const STATS: Record<MonsterKind, Stats> = {
  slime: { name: { fr: "Slime", en: "Slime" }, hp: 30, damage: 8, speed: 2.2, range: 1.2, radius: 0.5, coins: 3, cooldown: 1.2, windup: 0.35, height: 0.8 },
  goblin: { name: { fr: "Gobelin", en: "Goblin" }, hp: 45, damage: 10, speed: 3.0, range: 1.4, radius: 0.45, coins: 5, cooldown: 1.0, windup: 0.35, height: 1.3 },
  bat: { name: { fr: "Chauve-souris", en: "Bat" }, hp: 25, damage: 7, speed: 4.2, range: 1.3, radius: 0.4, coins: 4, cooldown: 0.9, windup: 0.3, height: 1.9, flying: true },
  golem: { name: { fr: "Golem", en: "Golem" }, hp: 140, damage: 22, speed: 1.6, range: 2.0, radius: 0.9, coins: 12, cooldown: 1.8, windup: 0.55, height: 2.4 },
  shaman: { name: { fr: "Sorcier", en: "Sorcerer" }, hp: 40, damage: 12, speed: 2.0, range: 9, radius: 0.45, coins: 7, cooldown: 2.2, windup: 0.5, height: 1.5, ranged: true },
};

/** Colours per kind, one per world, so each world's monsters look different. */
const COLORS: Record<MonsterKind, number[]> = {
  slime: [0x5ad65a, 0x9b6bff, 0xff7a3a, 0x7fd8ff, 0xff4fd8],
  goblin: [0x6fa83a, 0x6a7a4a, 0xa8452e, 0x8aa8b8, 0x4a3a6a],
  bat: [0x5a4a6a, 0x3a2a4a, 0x5a1a1a, 0x6a8aa8, 0x2a1a3a],
  golem: [0x8a8a7a, 0x5a5a6a, 0x3a2a2a, 0xb8d8e8, 0x2a2a3a],
  shaman: [0x6a4a8a, 0x4a3a7a, 0x7a2a2a, 0x3a6a9a, 0x1a1a2a],
};

const WHITE = keepMaterial(new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }));

/** Someone a monster can go after: this player, or a teammate on the same floor. */
export interface Target {
  id: string;
  pos: Vector3;
}

export interface MonsterContext {
  /** players it can attack; the nearest is chased */
  targets: Target[];
  playerAlive: boolean;
  others: Monster[];
  colliders: Collider[];
  bound: number;
  hitPlayer(damage: number, from: Vector3, target: string): void;
  shoot(from: Vector3, dir: Vector3, damage: number, color: number): void;
}

export class Monster {
  readonly group = new Group();
  readonly stats: Stats;
  hp: number;
  readonly maxHp: number;
  readonly damage: number;
  readonly coins: number;
  readonly radius: number;
  readonly scale: number;
  alive = true;
  /** finished dying and can be removed */
  gone = false;
  /** the same monster on every teammate's screen */
  netId = 0;
  /** driven by snapshots from the teammate who runs this floor, instead of its own AI */
  mirror = false;
  /** its coins were already given (a teammate runs it and said it was beaten) */
  paid = false;
  private net = { x: 0, z: 0, yaw: 0, wind: false };

  private readonly body = new Group();
  private readonly parts: Record<string, Object3D> = {};
  private readonly bar: HTMLDivElement;
  private readonly barFill: HTMLDivElement;
  private t = Math.random() * 10;
  private cooldown = 1 + Math.random();
  private windup = -1;
  private spawnIn = 0.6;
  private slowFor = 0;
  private flashFor = 0;
  private dieFor = 0.5;
  private knock = new Vector3();
  private originals = new Map<Mesh, Material>();
  private readonly accent: number;

  constructor(readonly kind: MonsterKind, floor: number, readonly boss: boolean, layer: HTMLElement, accent: number) {
    this.stats = STATS[kind];
    const world = worldOf(floor);
    const k = difficulty(floor);
    this.scale = boss ? 1.9 : 1;
    this.maxHp = this.hp = Math.round(this.stats.hp * k * (boss ? 6 : 1));
    this.damage = Math.round(this.stats.damage * damageScale(floor) * (boss ? 1.6 : 1));
    this.coins = Math.round(this.stats.coins * (1 + 0.6 * (world - 1)) * (boss ? 8 : 1));
    this.radius = this.stats.radius * this.scale;
    this.accent = accent;

    this.build(COLORS[kind][(world - 1) % 5], accent);
    this.body.scale.setScalar(0.01);
    this.group.add(this.body);
    this.group.traverse((o) => {
      if ((o as Mesh).isMesh) this.originals.set(o as Mesh, (o as Mesh).material as Material);
    });

    this.bar = document.createElement("div");
    this.bar.className = boss ? "hpbar boss" : "hpbar";
    this.barFill = document.createElement("div");
    this.bar.appendChild(this.barFill);
    layer.appendChild(this.bar);
  }

  /** In the current language. */
  get name(): string {
    const n = tr(this.stats.name);
    return this.boss ? t("monster.guardian", { name: n }) : n;
  }

  get position(): Vector3 {
    return this.group.position;
  }

  /** Point to aim at / hit effects. */
  center(out = new Vector3()): Vector3 {
    return out.copy(this.position).setY(this.stats.height * this.scale * 0.5 + (this.stats.flying ? 0.4 : 0));
  }

  private build(c: number, accent: number): void {
    const b = this.body, P = this.parts;
    const eye = 0x111111;
    switch (this.kind) {
      case "slime":
        box(b, 0.9, 0.7, 0.9, c, 0, 0.35, 0);
        box(b, 0.7, 0.12, 0.7, c, 0, 0.76, 0);
        box(b, 0.12, 0.16, 0.05, eye, -0.18, 0.45, 0.46);
        box(b, 0.12, 0.16, 0.05, eye, 0.18, 0.45, 0.46);
        box(b, 0.15, 0.1, 0.05, 0xffffff, -0.25, 0.62, 0.46);
        break;
      case "goblin": {
        for (const s of [-1, 1]) {
          const leg = new Group();
          leg.position.set(0.14 * s, 0.45, 0);
          box(leg, 0.18, 0.45, 0.2, 0x4a3520, 0, -0.22, 0);
          b.add(leg);
          P[`leg${s}`] = leg;
          const arm = new Group();
          arm.position.set(0.34 * s, 0.85, 0);
          box(arm, 0.14, 0.4, 0.14, c, 0, -0.2, 0);
          if (s === 1) box(arm, 0.1, 0.1, 0.55, 0x6b4a2b, 0, -0.38, 0.2);
          b.add(arm);
          P[`arm${s}`] = arm;
          box(b, 0.25, 0.12, 0.08, c, 0.38 * s, 1.2, 0); // ears
        }
        box(b, 0.5, 0.45, 0.3, 0x7a5a3a, 0, 0.68, 0);
        box(b, 0.5, 0.42, 0.45, c, 0, 1.12, 0.02);
        box(b, 0.1, 0.08, 0.04, 0xffe066, -0.12, 1.16, 0.26);
        box(b, 0.1, 0.08, 0.04, 0xffe066, 0.12, 1.16, 0.26);
        box(b, 0.24, 0.05, 0.04, eye, 0, 1.0, 0.26);
        break;
      }
      case "bat":
        box(b, 0.4, 0.4, 0.4, c, 0, 1.4, 0);
        box(b, 0.08, 0.08, 0.04, 0xff3a3a, -0.1, 1.45, 0.21, { emissive: 0xff3a3a });
        box(b, 0.08, 0.08, 0.04, 0xff3a3a, 0.1, 1.45, 0.21, { emissive: 0xff3a3a });
        box(b, 0.1, 0.15, 0.08, c, -0.14, 1.66, 0);
        box(b, 0.1, 0.15, 0.08, c, 0.14, 1.66, 0);
        for (const s of [-1, 1]) {
          const wing = new Group();
          wing.position.set(0.2 * s, 1.45, 0);
          box(wing, 0.6, 0.04, 0.35, c, 0.3 * s, 0, 0);
          box(wing, 0.3, 0.04, 0.2, c, 0.65 * s, 0, -0.05);
          b.add(wing);
          P[`wing${s}`] = wing;
        }
        break;
      case "golem":
        for (const s of [-1, 1]) {
          const leg = new Group();
          leg.position.set(0.35 * s, 0.8, 0);
          box(leg, 0.45, 0.8, 0.5, c, 0, -0.4, 0);
          b.add(leg);
          P[`leg${s}`] = leg;
          const arm = new Group();
          arm.position.set(0.85 * s, 1.85, 0);
          box(arm, 0.4, 1.1, 0.45, c, 0, -0.55, 0);
          box(arm, 0.5, 0.35, 0.55, c, 0, -1.15, 0.05);
          b.add(arm);
          P[`arm${s}`] = arm;
        }
        box(b, 1.3, 1.0, 0.8, c, 0, 1.45, 0);
        box(b, 0.5, 0.25, 0.1, accent, 0, 1.5, 0.41, { emissive: accent, glow: 1.2 });
        box(b, 0.6, 0.45, 0.55, c, 0, 2.15, 0.05);
        box(b, 0.12, 0.08, 0.05, accent, -0.14, 2.18, 0.33, { emissive: accent, glow: 2 });
        box(b, 0.12, 0.08, 0.05, accent, 0.14, 2.18, 0.33, { emissive: accent, glow: 2 });
        break;
      case "shaman":
        box(b, 0.7, 0.5, 0.6, c, 0, 0.25, 0);
        box(b, 0.55, 0.55, 0.45, c, 0, 0.75, 0);
        box(b, 0.45, 0.4, 0.42, c, 0, 1.2, 0);
        box(b, 0.3, 0.2, 0.05, 0x111111, 0, 1.17, 0.21);
        box(b, 0.07, 0.07, 0.03, accent, -0.07, 1.19, 0.24, { emissive: accent, glow: 2 });
        box(b, 0.07, 0.07, 0.03, accent, 0.07, 1.19, 0.24, { emissive: accent, glow: 2 });
        box(b, 0.22, 0.22, 0.2, c, 0, 1.47, -0.05);
        {
          const staff = new Group();
          staff.position.set(0.42, 0.7, 0.1);
          box(staff, 0.06, 1.4, 0.06, 0x5a3b22, 0, 0, 0);
          box(staff, 0.18, 0.18, 0.18, accent, 0, 0.78, 0, { emissive: accent, glow: 2 });
          b.add(staff);
          P.staff = staff;
        }
        break;
    }
  }

  /** Take a hit. Returns true if it killed the monster. */
  hit(damage: number, from: Vector3, knockback: number, slow = 0): boolean {
    if (!this.alive) return false;
    this.hp -= damage;
    this.flashFor = 0.12;
    if (slow) this.slowFor = Math.max(this.slowFor, slow);
    const push = knockback / (this.boss ? 4 : this.kind === "golem" ? 2.5 : 1);
    this.knock.subVectors(this.position, from).setY(0).normalize().multiplyScalar(push * 4);
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      this.bar.remove();
      return true;
    }
    return false;
  }

  /** A snapshot from the teammate running the floor. */
  applySnapshot(x: number, z: number, yaw: number, hp: number, alive: boolean, wind: boolean): void {
    this.net = { x, z, yaw, wind };
    if (!this.mirror) return;
    if (hp < this.hp) this.flashFor = 0.12;
    this.hp = hp;
    if (!alive && this.alive) {
      this.alive = false;
      this.bar.remove();
    }
  }

  /** Stop mirroring and think for itself (the teammate running the floor left). */
  takeOver(): void {
    this.mirror = false;
    this.spawnIn = 0;
  }

  update(dt: number, ctx: MonsterContext, camera: Camera): void {
    this.t += dt;
    const s = this.stats;
    if (this.mirror && this.alive) return this.updateMirror(dt, camera);

    if (!this.alive) {
      this.dieFor -= dt;
      this.body.scale.setScalar(this.scale * Math.max(0.01, this.dieFor / 0.5));
      this.body.rotation.y += dt * 12;
      if (this.dieFor <= 0) this.gone = true;
      return;
    }

    // Grow in when spawned.
    if (this.spawnIn > 0) {
      this.spawnIn = Math.max(0, this.spawnIn - dt);
      this.body.scale.setScalar(this.scale * (1 - this.spawnIn / 0.6) + 0.01);
    }

    // Go after the nearest player.
    let target = ctx.targets[0];
    for (const tg of ctx.targets) {
      if (tg.pos.distanceToSquared(this.position) < target.pos.distanceToSquared(this.position)) target = tg;
    }
    const goal = target ? target.pos : this.position;
    const toPlayer = new Vector3().subVectors(goal, this.position).setY(0);
    const dist = toPlayer.length();
    const dir = dist > 1e-4 ? toPlayer.clone().divideScalar(dist) : new Vector3(0, 0, 1);
    const speed = s.speed * (this.slowFor > 0 ? 0.45 : 1) * (this.boss ? 0.85 : 1);
    this.slowFor = Math.max(0, this.slowFor - dt);
    this.cooldown -= dt;
    let moving = false;

    if (this.spawnIn <= 0 && ctx.playerAlive && target) {
      const reach = s.range * (s.ranged ? 1 : this.scale) + (s.ranged ? 0 : 0.35);
      if (this.windup >= 0) {
        this.windup -= dt;
        if (this.windup < 0) {
          this.cooldown = s.cooldown;
          if (s.ranged) {
            // From the staff, chest high: crouching ducks under it.
            const from = this.position.clone().setY(1.25 * this.scale);
            ctx.shoot(from, dir, this.damage, this.accent);
          } else if (dist < reach + 0.5) {
            ctx.hitPlayer(this.damage, this.position, target.id);
          }
        }
      } else {
        let want = 0; // -1 back off, 1 approach
        if (s.ranged) want = dist > s.range ? 1 : dist < 5 ? -1 : 0;
        else want = dist > reach ? 1 : 0;
        if (want !== 0) {
          this.position.addScaledVector(dir, want * speed * dt);
          moving = true;
        }
        if (this.cooldown <= 0 && (s.ranged ? dist < s.range + 1 : dist <= reach)) {
          this.windup = s.windup * (this.boss ? 1.3 : 1);
        }
      }
      this.group.rotation.y = Math.atan2(dir.x, dir.z);
    }

    // Knockback, keep apart from each other, stay out of walls.
    this.position.addScaledVector(this.knock, dt);
    this.knock.multiplyScalar(Math.max(0, 1 - dt * 8));
    for (const o of ctx.others) {
      if (o === this || !o.alive) continue;
      const dx = this.position.x - o.position.x, dz = this.position.z - o.position.z;
      const d = Math.hypot(dx, dz), min = this.radius + o.radius;
      if (d < min && d > 1e-4) {
        this.position.x += (dx / d) * (min - d) * 0.5;
        this.position.z += (dz / d) * (min - d) * 0.5;
      }
    }
    resolve(this.position, this.radius, ctx.colliders, ctx.bound);

    this.animate(moving);

    // Flash white when hit.
    this.flashFor -= dt;
    const flash = this.flashFor > 0;
    for (const [m, orig] of this.originals) m.material = flash ? WHITE : orig;

    const top = this.position.clone().setY((s.height + 0.35) * this.scale + (s.flying ? 0.2 : 0));
    placeOnScreen(this.bar, top, camera);
    this.barFill.style.width = `${(100 * this.hp) / this.maxHp}%`;
  }

  get winding(): boolean {
    return this.windup >= 0;
  }

  private updateMirror(dt: number, camera: Camera): void {
    if (this.spawnIn > 0) {
      this.spawnIn = Math.max(0, this.spawnIn - dt);
      this.body.scale.setScalar(this.scale * (1 - this.spawnIn / 0.6) + 0.01);
    }
    const k = Math.min(1, dt * 10);
    const dx = this.net.x - this.position.x, dz = this.net.z - this.position.z;
    const moving = Math.hypot(dx, dz) > 0.02;
    this.position.x += dx * k;
    this.position.z += dz * k;
    const dy = MathUtils.euclideanModulo(this.net.yaw - this.group.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
    this.group.rotation.y += dy * k;
    this.windup = this.net.wind ? Math.max(0.01, this.windup >= 0 ? this.windup - dt : this.stats.windup) : -1;
    this.animate(moving);
    this.flashFor -= dt;
    const flash = this.flashFor > 0;
    for (const [m, orig] of this.originals) m.material = flash ? WHITE : orig;
    const top = this.position.clone().setY((this.stats.height + 0.35) * this.scale + (this.stats.flying ? 0.2 : 0));
    placeOnScreen(this.bar, top, camera);
    this.barFill.style.width = `${(100 * this.hp) / this.maxHp}%`;
  }

  private animate(moving: boolean): void {
    const t = this.t, P = this.parts;
    const wind = this.windup >= 0 ? 1 - this.windup / (this.stats.windup * (this.boss ? 1.3 : 1)) : 0;
    const sc = this.scale;
    switch (this.kind) {
      case "slime": {
        const hop = moving ? Math.abs(Math.sin(t * 7)) : 0.1 * Math.abs(Math.sin(t * 2));
        this.body.position.y = hop * 0.35 * sc;
        const squash = 1 - 0.15 * (1 - hop) - 0.25 * wind;
        if (this.spawnIn <= 0) this.body.scale.set(sc * (2 - squash), sc * squash, sc * (2 - squash));
        break;
      }
      case "goblin":
      case "golem": {
        const swing = moving ? Math.sin(t * (this.kind === "golem" ? 5 : 10)) * 0.6 : 0;
        P["leg-1"].rotation.x = swing;
        P["leg1"].rotation.x = -swing;
        P["arm-1"].rotation.x = -swing * 0.6;
        P["arm1"].rotation.x = this.windup >= 0 ? -2.6 * wind : swing * 0.6;
        if (this.kind === "golem") P["arm-1"].rotation.x = this.windup >= 0 ? -2.6 * wind : -swing * 0.6;
        this.body.position.y = moving ? Math.abs(Math.sin(t * 10)) * 0.05 : 0;
        break;
      }
      case "bat": {
        const flap = Math.sin(t * 18) * 0.7;
        P["wing-1"].rotation.z = flap;
        P["wing1"].rotation.z = -flap;
        this.body.position.y = Math.sin(t * 3) * 0.15 - wind * 0.4;
        break;
      }
      case "shaman":
        this.body.position.y = 0.1 + Math.sin(t * 2.5) * 0.08;
        P.staff.rotation.x = -1.2 * wind;
        break;
    }
  }

  dispose(): void {
    this.bar.remove();
    this.group.removeFromParent();
  }
}

/** Monsters for a floor: more each level, and a guardian on every world's last level. */
export function monstersFor(floor: number, kinds: MonsterKind[], level: number, lastLevel: boolean): { kind: MonsterKind; boss: boolean }[] {
  if (lastLevel) {
    const bossKind: MonsterKind = kinds.includes("golem") ? "golem" : kinds[kinds.length - 1];
    return [{ kind: bossKind, boss: true }, ...[0, 1].map(() => ({ kind: kinds[Math.floor(Math.random() * kinds.length)], boss: false }))];
  }
  const count = Math.min(9, 2 + level + Math.floor(worldOf(floor) / 2));
  return Array.from({ length: count }, () => ({ kind: kinds[Math.floor(Math.random() * kinds.length)], boss: false }));
}
