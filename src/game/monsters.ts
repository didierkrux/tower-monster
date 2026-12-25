import { Camera, CircleGeometry, DoubleSide, Group, MathUtils, Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from "three";
import { damageScale, difficulty, pay, GUARDIAN_MOVES, GuardianMove, guardianMoves, hasGuardian, MonsterKind, paletteOf, worldOf } from "./catalog";
import { placeOnScreen } from "./effects";
import { t, Text, tr } from "./i18n";
import { Bound, Collider, resolve } from "./physics";
import { box, keepMaterial } from "./voxel";

interface Stats {
  name: Text;
  /** what it does and how to beat it */
  desc: Text;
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
  slime: { name: { fr: "Slime", en: "Slime" }, desc: { fr: "Une gelée qui avance en sautillant. Lente : frappe, recule, recommence.", en: "A hopping jelly. It's slow: strike, step back, repeat." }, hp: 30, damage: 8, speed: 2.2, range: 1.2, radius: 0.5, coins: 3, cooldown: 1.2, windup: 0.35, height: 0.8 },
  goblin: { name: { fr: "Gobelin", en: "Goblin" }, desc: { fr: "Il court vers toi avec son gourdin. Garde-le devant toi et frappe avant lui.", en: "It runs at you with its club. Keep it in front of you and strike first." }, hp: 45, damage: 10, speed: 3.0, range: 1.4, radius: 0.45, coins: 5, cooldown: 1.0, windup: 0.35, height: 1.3 },
  bat: { name: { fr: "Chauve-souris", en: "Bat" }, desc: { fr: "La plus rapide de toutes, mais c'est elle qui a le moins de PV. Laisse-la venir et frappe.", en: "The fastest of them all, but it has the least health. Let it come to you, then strike." }, hp: 25, damage: 7, speed: 4.2, range: 1.3, radius: 0.4, coins: 4, cooldown: 0.9, windup: 0.3, height: 1.9, flying: true },
  golem: { name: { fr: "Golem", en: "Golem" }, desc: { fr: "Un géant de pierre très solide, qui frappe fort. Quand il lève les bras, saute ou éloigne-toi !", en: "A very tough stone giant that hits hard. When it raises its arms, jump or get away!" }, hp: 140, damage: 22, speed: 1.6, range: 2.0, radius: 0.9, coins: 12, cooldown: 1.8, windup: 0.55, height: 2.4 },
  shaman: { name: { fr: "Sorcier", en: "Sorcerer" }, desc: { fr: "Il tire de loin et recule quand tu approches. Accroupis-toi : ses tirs passent au-dessus.", en: "It shoots from afar and backs away when you come close. Crouch: its shots fly over you." }, hp: 40, damage: 12, speed: 2.0, range: 9, radius: 0.45, coins: 7, cooldown: 2.7, windup: 0.5, height: 1.5, ranged: true },
};

export interface MonsterInfo {
  kind: MonsterKind;
  boss: boolean;
  name: string;
  desc: string;
  hp: number;
  damage: number;
  coins: number;
  speed: number;
  ranged: boolean;
}

/** A monster's numbers on a floor (the ones it fights with), with its name in the current language. */
/** The hardest blow of a monster in a level, as shown to players: the one it deals in the last room. */
export function topHit(m: MonsterInfo): number {
  return Math.max(1, Math.round(m.damage * ROOM_HIT[ROOM_HIT.length - 1]));
}

export function monsterInfo(kind: MonsterKind, floor: number, boss = false): MonsterInfo {
  const s = STATS[kind], name = tr(s.name);
  return {
    kind, boss, name: boss ? t("monster.guardian", { name }) : name, desc: tr(s.desc),
    hp: Math.round(s.hp * difficulty(floor) * (boss ? 5 : 1)),
    damage: Math.round(s.damage * damageScale(floor) * (boss ? 1.6 : 1)),
    coins: Math.round(s.coins * (1 + 0.6 * (worldOf(floor) - 1)) * (boss ? 8 : 1)),
    speed: s.speed * (boss ? 0.85 : 1), ranged: !!s.ranged,
  };
}

/** Colours per kind, one per world, so each world's monsters look different. */
const COLORS: Record<MonsterKind, number[]> = {
  slime: [0x5ad65a, 0x9b6bff, 0xff7a3a, 0x7fd8ff, 0xff4fd8, 0xff6ab8, 0x3fc84a, 0xe8a83a, 0x2ad8c8, 0xff8ac8, 0x3ac8ff, 0xff7a4a, 0xffc040, 0xff6a1a, 0xff3a2a],
  goblin: [0x6fa83a, 0x6a7a4a, 0xa8452e, 0x8aa8b8, 0x4a3a6a, 0x5ad8c8, 0x3f8a3a, 0xc8843a, 0x3a9a9a, 0xb06ad8, 0x8a98b0, 0xd86a3a, 0x7a5ad8, 0xd83a2a, 0x8a7f92],
  bat: [0x5a4a6a, 0x3a2a4a, 0x5a1a1a, 0x6a8aa8, 0x2a1a3a, 0xff8a2a, 0x3a5a2a, 0x8a5a2a, 0x2a5a9a, 0xff6a9a, 0x5a6a8a, 0x8a2a1a, 0x2a9a9a, 0x7a1a4a, 0xff8a1a],
  golem: [0x8a8a7a, 0x5a5a6a, 0x3a2a2a, 0xb8d8e8, 0x2a2a3a, 0xc8c6d6, 0x5a6a3a, 0xd8b06a, 0x3a6a7a, 0x9a5a3a, 0x7a869c, 0xb0492c, 0xd8b060, 0xf0e0b0, 0x4a4452],
  shaman: [0x6a4a8a, 0x4a3a7a, 0x7a2a2a, 0x3a6a9a, 0x1a1a2a, 0x8a3ad8, 0x2a7a4a, 0xe0c890, 0x1a4a8a, 0x5fb8f0, 0x2a3450, 0xe0a060, 0x5a2a9a, 0xa82a6a, 0xd8480c],
};

const WHITE = keepMaterial(new MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.8 }));

/** Someone a monster can go after: this player, or a teammate on the same floor. */
export interface Target {
  id: string;
  pos: Vector3;
}

/** A guardian's big moves: how long each is announced, and how far it reaches. */
const SLAM_RADIUS = 4.6, CHARGE_LENGTH = 9, CHARGE_SPEED = 15, SHOTS = 10;
const MOVE_WINDUP: Record<GuardianMove, number> = { slam: 1.3, charge: 1.1, barrage: 1.1 };
const MOVE_EVERY = 6;

export interface MonsterContext {
  /** players it can attack; the nearest is chased */
  targets: Target[];
  playerAlive: boolean;
  others: Monster[];
  colliders: Collider[];
  bound: Bound;
  hitPlayer(damage: number, from: Vector3, target: string): void;
  shoot(from: Vector3, dir: Vector3, damage: number, color: number): void;
  /** a guardian hits the ground */
  boom(at: Vector3, radius: number, color: number): void;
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
  private net = { x: 0, z: 0, yaw: 0, wind: 0 };

  private readonly body = new Group();
  private readonly parts: Record<string, Object3D> = {};
  private readonly bar: HTMLDivElement;
  private readonly barFill: HTMLDivElement;
  private readonly barName: HTMLElement;
  private readonly barHp: HTMLSpanElement;
  private shownHp = -1;
  private t = Math.random() * 10;
  private cooldown = 1 + Math.random();
  private windup = -1;
  /** how long the blow being prepared takes in all */
  private windMax = 1;
  /** the guardian's big move being prepared, and those it knows */
  private move: GuardianMove | null = null;
  private readonly moves: GuardianMove[];
  private moveIn = 4;
  private moveAt = 0;
  /** charging: metres left, which way, and who was already hit */
  private dash: { left: number; dir: Vector3; hit: Set<string> } | null = null;
  private readonly marks: Partial<Record<GuardianMove, Mesh>> = {};
  private spawnIn = 0.6;
  private slowFor = 0;
  private flashFor = 0;
  private dieFor = 0.5;
  private knock = new Vector3();
  private originals = new Map<Mesh, Material>();
  private readonly accent: number;

  /** seconds a shooter can still back away, then stands still */
  private breath = 2;
  private rest = 0;

  constructor(readonly kind: MonsterKind, floor: number, readonly boss: boolean, layer: HTMLElement, accent: number, room: number) {
    this.stats = STATS[kind];
    const world = worldOf(floor);
    const info = monsterInfo(kind, floor, boss);
    this.scale = boss ? 1.9 : 1;
    this.maxHp = this.hp = info.hp;
    this.damage = Math.max(1, Math.round(info.damage * ROOM_HIT[room]));
    this.coins = info.coins;
    this.radius = this.stats.radius * this.scale;
    this.accent = accent;
    this.moves = boss ? guardianMoves(floor) : [];

    this.build(COLORS[kind][paletteOf(world)], accent);
    this.body.scale.setScalar(0.01);
    this.group.add(this.body);
    this.group.traverse((o) => {
      if ((o as Mesh).isMesh) this.originals.set(o as Mesh, (o as Mesh).material as Material);
    });

    this.bar = document.createElement("div");
    this.bar.className = boss ? "hpbar boss" : "hpbar";
    this.barFill = document.createElement("div");
    this.barName = document.createElement("b");
    this.barName.textContent = info.name;
    this.barHp = document.createElement("span");
    this.bar.append(this.barFill, this.barHp, this.barName);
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
  applySnapshot(x: number, z: number, yaw: number, hp: number, alive: boolean, wind: number): void {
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
    if (this.mirror && this.alive) return this.updateMirror(dt, camera, ctx);

    if (!this.alive) {
      this.showMark(null, 0);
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

    this.moveIn -= dt;
    if (this.dash) {
      moving = true;
      this.charge(dt, ctx);
    } else if (this.spawnIn <= 0 && ctx.playerAlive && target) {
      const reach = s.range * (s.ranged ? 1 : this.scale) + (s.ranged ? 0 : 0.35);
      if (this.windup >= 0) {
        this.windup -= dt;
        if (this.windup < 0) {
          this.cooldown = s.cooldown;
          if (this.move) this.bigMove(this.move, ctx);
          else if (s.ranged) {
            // From the staff, chest high: crouching ducks under it.
            const from = this.position.clone().setY(1.25 * this.scale);
            ctx.shoot(from, dir, this.damage, this.accent);
          } else if (dist < reach + 0.5) {
            ctx.hitPlayer(this.damage, this.position, target.id);
          }
        }
      } else {
        let want = 0; // -1 back off, 1 approach
        if (s.ranged) {
          // It backs away, but not for ever: out of breath, it stands its ground for a while.
          if (this.breath <= 0) {
            this.breath = 2;
            this.rest = 3;
          }
          this.rest -= dt;
          want = dist > s.range ? 1 : dist < 5 && this.rest <= 0 ? -1 : 0;
          if (want < 0) this.breath -= dt;
        }
        else want = dist > reach ? 1 : 0;
        if (want !== 0) {
          this.position.addScaledVector(dir, want * speed * dt);
          moving = true;
        }
        if (this.moves.length && this.moveIn <= 0 && dist < CHARGE_LENGTH + 2) {
          this.move = this.moves[this.moveAt++ % this.moves.length];
          this.windup = this.windMax = MOVE_WINDUP[this.move];
          this.moveIn = MOVE_EVERY;
        } else if (this.cooldown <= 0 && (s.ranged ? dist < s.range + 1 : dist <= reach)) {
          this.windup = this.windMax = s.windup * (this.boss ? 1.3 : 1);
        }
      }
      if (this.move !== "charge" || this.windup > MOVE_WINDUP.charge * 0.5) this.group.rotation.y = Math.atan2(dir.x, dir.z); // a charge's lane stops following you halfway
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
    this.drawBar();
  }

  /** Only the closest ones carry their name and numbers: in a crowd they would cover each other. */
  set labelled(on: boolean) {
    this.bar.classList.toggle("plain", !on);
  }

  /** The health bar, with the health left in numbers. */
  private drawBar(): void {
    const hp = Math.ceil(this.hp);
    if (hp === this.shownHp) return;
    this.shownHp = hp;
    this.barFill.style.width = `${(100 * this.hp) / this.maxHp}%`;
    this.barHp.textContent = `${hp}/${this.maxHp}`;
  }

  /** Full size at once, to draw its picture. */
  portrait(): Group {
    this.body.scale.setScalar(this.scale);
    return this.group;
  }

  get winding(): boolean {
    return this.windup >= 0;
  }
  /** What it is preparing, as sent to the team: 0 nothing, 1 a blow, 2 and up a guardian's big move. */
  get windCode(): number {
    return this.dash ? 2 + GUARDIAN_MOVES.indexOf("charge") : !this.winding ? 0 : this.move ? 2 + GUARDIAN_MOVES.indexOf(this.move) : 1;
  }

  /** The red shape on the ground that says where the big move will land; it fills up as the moment comes. */
  private showMark(move: GuardianMove | null, wind: number): void {
    for (const k of GUARDIAN_MOVES) {
      const m = this.marks[k];
      if (m && k !== move) m.visible = false;
    }
    if (!move) return;
    let m = this.marks[move];
    if (!m) {
      const geo = move === "charge" ? new PlaneGeometry(this.radius * 2 + 0.6, CHARGE_LENGTH).translate(0, -CHARGE_LENGTH / 2, 0)
        : new CircleGeometry(move === "slam" ? SLAM_RADIUS : 2.2, 40);
      m = this.marks[move] = new Mesh(geo, new MeshBasicMaterial({ color: 0xff2a2a, transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.07;
      this.group.add(m);
    }
    m.visible = true;
    (m.material as MeshBasicMaterial).opacity = 0.18 + 0.4 * wind;
  }

  private bigMove(move: GuardianMove, ctx: MonsterContext): void {
    this.move = null;
    if (move === "slam") {
      ctx.boom(this.position, SLAM_RADIUS, 0xff5a3a);
      for (const tg of ctx.targets) if (tg.pos.clone().sub(this.position).setY(0).length() < SLAM_RADIUS) ctx.hitPlayer(Math.round(this.damage * 1.2), this.position, tg.id);
    } else if (move === "charge") {
      const y = this.group.rotation.y;
      this.dash = { left: CHARGE_LENGTH, dir: new Vector3(Math.sin(y), 0, Math.cos(y)), hit: new Set() };
    } else {
      const off = this.group.rotation.y, from = this.position.clone().setY(1.25); // chest high: duck, jump or roll
      for (let i = 0; i < SHOTS; i++) ctx.shoot(from, new Vector3(Math.sin(off + (i / SHOTS) * Math.PI * 2), 0, Math.cos(off + (i / SHOTS) * Math.PI * 2)), Math.round(this.damage * 0.7), this.accent);
    }
  }

  private charge(dt: number, ctx: MonsterContext): void {
    const d = this.dash!, step = Math.min(d.left, CHARGE_SPEED * dt);
    this.position.addScaledVector(d.dir, step);
    d.left -= step;
    for (const tg of ctx.targets) {
      if (d.hit.has(tg.id) || tg.pos.clone().sub(this.position).setY(0).length() > this.radius + 0.7) continue;
      d.hit.add(tg.id);
      ctx.hitPlayer(Math.round(this.damage * 1.1), this.position, tg.id);
    }
    if (d.left <= 0) {
      this.dash = null;
      this.cooldown = this.stats.cooldown; // out of breath: the time to strike back
    }
  }

  private updateMirror(dt: number, camera: Camera, ctx: MonsterContext): void {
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
    const move = GUARDIAN_MOVES[this.net.wind - 2] ?? null;
    if (this.move === "slam" && !move) ctx.boom(this.position, SLAM_RADIUS, 0xff5a3a);
    if (move !== this.move) this.windup = -1;
    this.move = move;
    if (this.net.wind && this.windup < 0) this.windMax = this.windup = move ? MOVE_WINDUP[move] : this.stats.windup * (this.boss ? 1.3 : 1);
    this.windup = this.net.wind ? Math.max(0.01, this.windup - dt) : -1;
    this.animate(moving);
    this.flashFor -= dt;
    const flash = this.flashFor > 0;
    for (const [m, orig] of this.originals) m.material = flash ? WHITE : orig;
    const top = this.position.clone().setY((this.stats.height + 0.35) * this.scale + (this.stats.flying ? 0.2 : 0));
    placeOnScreen(this.bar, top, camera);
    this.drawBar();
  }

  private animate(moving: boolean): void {
    const t = this.t, P = this.parts;
    const wind = this.windup >= 0 ? 1 - this.windup / this.windMax : 0;
    this.showMark(this.windup >= 0 ? this.move : null, wind);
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
    if (this.move === "slam") this.body.position.y += Math.sin(Math.min(1, wind * 1.02) * Math.PI) * 1.8; // it leaps, and lands as the circle fills
  }

  dispose(): void {
    for (const m of Object.values(this.marks)) {
      m.geometry.dispose();
      (m.material as Material).dispose();
    }
    this.bar.remove();
    this.group.removeFromParent();
  }
}

/** The kind of a world's guardian. */
export function guardianOf(kinds: MonsterKind[]): MonsterKind {
  return kinds.includes("golem") ? "golem" : kinds[kinds.length - 1];
}
/** A level is a few rooms in a row, each a bit fuller than the one before; the guardian is in the last one. */
export const ROOMS = 3;
/** A level is one long fight: the monsters of the first rooms hit softer, so there is health left for the last one. */
export const ROOM_HIT = [0.5, 0.65, 0.85];
const lastRoom = (room: number) => room === ROOMS - 1;

/** How many monsters wait in a room (0: the first), or in the whole level. */
export function monsterCount(floor: number, room?: number): number {
  if (room === undefined) return Array.from({ length: ROOMS }, (_, r) => monsterCount(floor, r)).reduce((a, b) => a + b, 0);
  if (lastRoom(room) && hasGuardian(floor)) return 3;
  return Math.min(8, 2 + room + Math.floor(worldOf(floor) / 2));
}
/** Coins for beating a level the first time: enough to get ready for the next one, which is a good deal harder. */
export function firstWinCoins(floor: number, kinds: MonsterKind[]): number {
  const each = kinds.reduce((sum, k) => sum + monsterInfo(k, floor).coins, 0) / kinds.length;
  // A level used to be a single fight, worth `once` monsters. The ones added since pay on their own: take them off
  // the bonus, so a level still pays the same.
  const once = hasGuardian(floor) ? 3 : Math.min(8, 3 + Math.floor(worldOf(floor) / 2));
  return Math.round(each * Math.max(4, 16 + 5 * once - monsterCount(floor)) + 40 * pay(floor));
}

/** The monsters of one room of a level. */
export function monstersFor(floor: number, kinds: MonsterKind[], room: number): { kind: MonsterKind; boss: boolean }[] {
  const any = () => ({ kind: kinds[Math.floor(Math.random() * kinds.length)], boss: false });
  const list = Array.from({ length: monsterCount(floor, room) }, any);
  if (lastRoom(room) && hasGuardian(floor)) list[0] = { kind: guardianOf(kinds), boss: true };
  return list;
}
