import { Mesh, Timer, Vector3 } from "three";
import { checkToken, loadMotion, Meebit, MotionName } from "../meebits";
import type { Area } from "./area";
import {
  CUSTOM_SKIN_PRICE, difficulty, ITEMS, LEVELS_PER_WORLD, levelInWorld, MAX_UPGRADE, SKINS, SPELLS, SpellDef,
  spellDamage, upgradeCost, WEAPONS, weaponDamage, worldDef, worldOf,
} from "./catalog";
import { Effects } from "./effects";
import { Input } from "./input";
import { Monster, monstersFor } from "./monsters";
import { resolve } from "./physics";
import { Player } from "./player";
import { loadSave, newSave, SaveData, writeSave } from "./save";
import { Stage } from "./stage";
import { meebitThumb } from "./thumbs";
import { buildFloor, buildLobby, FLOOR_RADIUS } from "./tower";
import { Card, Ui } from "./ui";
import { box } from "./voxel";
import { buildVillage, LANDING, ShopKind } from "./village";

/** Camera position relative to what it looks at: further out in the village, steeper in the tower. */
const CAMERA_VILLAGE = new Vector3(0, 9, 12.5);
const CAMERA_TOWER = new Vector3(0, 11, 9);
const CAMERA_FALL = new Vector3(0, 3, 15);
const FALL_HEIGHT = 45;
const PRELOAD: MotionName[] = ["idle1", "idle3", "idle5", "run1", "walk1"];
const DEFAULT_TOKEN = SKINS[0].token;

interface Projectile {
  mesh: Mesh;
  vel: Vector3;
  damage: number;
  fromPlayer: boolean;
  pierce: boolean;
  slow: number;
  color: number;
  life: number;
  hit: Set<Monster>;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

export class Game {
  readonly stage: Stage;
  readonly input: Input;
  readonly ui = new Ui();
  readonly effects: Effects;
  save: SaveData = newSave();
  player!: Player;
  area: Area | null = null;
  monsters: Monster[] = [];

  private projectiles: Projectile[] = [];
  private mode: "title" | "play" | "busy" = "title";
  private cooldowns: Record<string, number> = {};
  /** the floor being fought on, when in a floor */
  private floor = 0;
  private cleared = false;
  private deadFor = 0;
  private readonly timer = new Timer();
  private readonly camLook = new Vector3();
  private readonly camOffset = CAMERA_FALL.clone();

  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas);
    this.input = new Input(window, canvas);
    this.effects = new Effects(this.stage.scene, this.stage.camera, this.ui.layer);
    this.stage.camera.position.set(0, 20, 40);
    this.stage.camera.lookAt(0, 10, 0);
    this.setArea(buildVillage({ openShop: () => {}, enterTower: () => {} })); // scenery behind the title
    this.stage.renderer.setAnimationLoop((t) => this.tick(t));
  }

  get maxHp(): number {
    return 100 + 20 * this.save.hearts;
  }

  // ---- Start ---------------------------------------------------------------

  async boot(): Promise<void> {
    const saved = loadSave();
    const choice = await this.ui.title(!!saved);
    this.save = choice === "continue" && saved ? saved : newSave();
    writeSave(this.save);

    this.ui.loading("Ton Meebit arrive…");
    const meebit = await this.loadMeebit(this.save.skin);
    this.ui.loading(null);

    const weapon = WEAPONS.find((w) => w.id === this.save.weapon) ?? WEAPONS[0];
    this.player = new Player(meebit, weapon, {
      onSwing: () => this.swingHits(),
      onCast: () => this.releaseSpell(),
      onLand: () => this.landed(),
    });
    this.player.hp = this.maxHp;
    this.setArea(this.makeVillage());
    this.stage.scene.add(meebit.object);
    this.player.place(LANDING, 0);
    this.player.dropFrom(FALL_HEIGHT);
    this.camLook.copy(this.player.position);
    this.ui.showHud(true);
    this.mode = "play";
  }

  private async loadMeebit(token: number): Promise<Meebit> {
    let m: Meebit;
    try {
      m = await Meebit.load(token);
    } catch (e) {
      console.warn(e);
      m = await Meebit.load(DEFAULT_TOKEN);
    }
    await Promise.all(PRELOAD.map((n) => loadMotion(n, m.bodyType)));
    return m;
  }

  private landed(): void {
    const at = this.player.position;
    this.effects.ring(at, 0xffffff, 4, 0.6);
    this.effects.burst(at, 0xd9c49a, 24, 5, 0.18);
    this.ui.toast("Bienvenue à Utopia !", "Entre dans la Tour pour combattre les monstres.", 3.5);
  }

  // ---- Places --------------------------------------------------------------

  private setArea(area: Area): void {
    this.area?.dispose();
    this.area = area;
    this.stage.scene.add(area.group);
    this.stage.setSky(area.sky, area.fog[0], area.fog[1]);
    if (this.player) this.player.place(area.spawn, area.spawnYaw);
    this.camLook.copy(area.spawn);
  }

  private clearCombat(): void {
    for (const m of this.monsters) m.dispose();
    this.monsters = [];
    for (const p of this.projectiles) p.mesh.removeFromParent();
    this.projectiles = [];
    this.effects.clear();
    this.ui.setBoss(null);
  }

  /** Fade out, change place, fade in. */
  private go(build: () => Area, after?: () => void): void {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    void this.ui.fade(() => {
      this.clearCombat(); // before build(): a floor spawns its monsters while building
      this.setArea(build());
    }).then(() => {
      this.mode = "play";
      after?.();
    });
  }

  private makeVillage(): Area {
    return buildVillage({
      openShop: (kind) => this.openShop(kind),
      enterTower: () => this.go(() => this.makeLobby(), () => {
        if (!this.save.seenWelcome) {
          this.save.seenWelcome = true;
          writeSave(this.save);
          void this.welcome();
        }
      }),
    });
  }

  private goVillage(): void {
    this.go(() => {
      const v = this.makeVillage();
      // Come out of the tower door rather than falling again.
      v.spawn.set(0, 0, 7.5);
      return v;
    });
  }

  private makeLobby(): Area {
    return buildLobby({
      talk: () => void this.welcome(),
      climb: () => this.go(() => this.makeFloor(this.save.floor), () => this.announceFloor()),
      leave: () => this.goVillage(),
      nextFloorLabel: () => this.nextFloorLabel(this.save.floor),
    });
  }

  private nextFloorLabel(floor: number): string {
    const w = worldOf(floor);
    return levelInWorld(floor) === 1 && floor > 1
      ? `Nouveau monde : ${worldDef(w).name}`
      : `Monter au niveau ${levelInWorld(floor)} (${worldDef(w).name})`;
  }

  private floorTitle(floor: number): string {
    return `Monde ${worldOf(floor)} · Niveau ${levelInWorld(floor)}`;
  }

  private makeFloor(floor: number): Area {
    this.floor = floor;
    this.cleared = false;
    const world = worldDef(worldOf(floor));
    const area = buildFloor(world, this.floorTitle(floor), {
      climb: () => this.go(() => this.makeFloor(this.save.floor), () => this.announceFloor()),
      leave: () => this.goVillage(),
      nextFloorLabel: () => this.nextFloorLabel(this.save.floor),
      isCleared: () => this.cleared,
    }, floor);
    const level = levelInWorld(floor);
    for (const spec of monstersFor(floor, world.monsters, level, level === LEVELS_PER_WORLD)) {
      const m = new Monster(spec.kind, floor, spec.boss, this.ui.layer, world.accent);
      const a = Math.random() * Math.PI * 2;
      const r = spec.boss ? 2 : 3 + Math.random() * (FLOOR_RADIUS - 6);
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - (spec.boss ? 3 : 2));
      if (m.position.z > 4) m.position.z = 4 - Math.random() * 3;
      resolve(m.position, m.radius, area.colliders, FLOOR_RADIUS);
      area.group.add(m.group);
      this.monsters.push(m);
    }
    return area;
  }

  private announceFloor(): void {
    const level = levelInWorld(this.floor);
    const world = worldDef(worldOf(this.floor));
    if (level === 1) this.ui.toast(`Monde ${worldOf(this.floor)} : ${world.name}`, `Niveau 1 · Bats tous les monstres !`, 3);
    else if (level === LEVELS_PER_WORLD) this.ui.toast(`Niveau ${level} : le Gardien !`, "Bats le gardien pour finir ce monde.", 3);
    else this.ui.toast(`Niveau ${level}`, world.name, 2);
  }

  private async welcome(): Promise<void> {
    this.input.reset();
    await this.ui.dialog("Bienvenue dans la Tour !", [
      "Chaque étage de la Tour est rempli de monstres. Bats-les tous et un portail s'ouvre vers le niveau suivant.",
      `Tous les ${LEVELS_PER_WORLD} niveaux, un Gardien t'attend. Bats-le et tu passes dans un nouveau monde, où les monstres sont de plus en plus forts.`,
      "Chaque monstre vaincu te donne des pièces. Retourne au village pour les dépenser : améliorer tes armes, en acheter de nouvelles, apprendre des sorts ou changer de skin.",
      "Tu commences avec une épée et un sort. Espace pour frapper, F pour lancer ton sort. Bonne chance !",
    ], ["C'est parti !"], "L'accueil");
  }

  // ---- Combat --------------------------------------------------------------

  private nearestMonster(maxDist: number): Monster | null {
    let best: Monster | null = null, bestD = maxDist;
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const d = m.position.distanceTo(this.player.position) - m.radius;
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    return best;
  }

  private tryAttack(): void {
    const w = WEAPONS.find((x) => x.id === this.save.weapon)!;
    const target = this.nearestMonster(w.range + 1.5);
    if (this.player.attack(w.cooldown) && target) this.player.face(target.position);
  }

  private swingHits(): void {
    const w = WEAPONS.find((x) => x.id === this.save.weapon)!;
    const level = this.save.weapons[w.id] ?? 1;
    const fwd = this.player.forward();
    const me = this.player.position;
    const tip = me.clone().addScaledVector(fwd, w.range * 0.7).setY(0.9);
    this.effects.burst(tip, w.color, 5, 2, 0.08);
    for (const m of this.monsters) {
      if (!m.alive) continue;
      const to = new Vector3().subVectors(m.position, me).setY(0);
      const d = to.length() - m.radius;
      if (d > w.range) continue;
      if (d > 0.5 && to.normalize().dot(fwd) < Math.cos(w.arc)) continue;
      this.damageMonster(m, weaponDamage(w, level), me, w.knockback, 0, w.color);
    }
  }

  private damageMonster(m: Monster, base: number, from: Vector3, knockback: number, slow: number, color: number): void {
    const dmg = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2)));
    const died = m.hit(dmg, from, knockback, slow);
    const at = m.center();
    this.effects.text(at.clone().setY(at.y + 0.8), String(dmg), slow ? "frost" : "");
    this.effects.burst(at, color, 6, 3, 0.1);
    if (died) this.killed(m);
  }

  private killed(m: Monster): void {
    const at = m.center();
    this.save.coins += m.coins;
    this.effects.burst(at, 0xffd23f, m.boss ? 40 : 14, m.boss ? 7 : 4, 0.14, true);
    this.effects.text(at.clone().setY(at.y + 1.4), `+${m.coins} pièces`, "gold");
    if (this.monsters.every((x) => !x.alive)) this.floorCleared();
    writeSave(this.save);
  }

  private floorCleared(): void {
    this.cleared = true;
    const floor = this.floor;
    const bonus = Math.round(10 * difficulty(floor));
    this.save.coins += bonus;
    this.save.floor = Math.max(this.save.floor, floor + 1);
    this.save.bestFloor = Math.max(this.save.bestFloor, this.save.floor);
    writeSave(this.save);
    this.player.hp = Math.min(this.maxHp, this.player.hp + 20);
    if (levelInWorld(floor) === LEVELS_PER_WORLD) {
      this.ui.toast("Monde terminé !", `+${bonus} pièces · Prochain monde : ${worldDef(worldOf(floor + 1)).name}. Les monstres y sont plus forts !`, 4);
    } else {
      this.ui.toast(`Niveau ${levelInWorld(floor)} terminé !`, `+${bonus} pièces · Prends le portail pour monter.`, 3);
    }
  }

  private trySpell(): void {
    const spell = SPELLS.find((s) => s.id === this.save.spell)!;
    if ((this.cooldowns[spell.id] ?? 0) > 0) return;
    if (this.player.mana < spell.mana) {
      this.effects.text(this.player.position.clone().setY(2.3), "Pas assez de mana", "mana");
      return;
    }
    if (spell.kind === "heal" && this.player.hp >= this.maxHp) return;
    const target = spell.kind === "projectile" ? this.nearestMonster(16) : null;
    if (!this.player.startCast()) return;
    if (target) this.player.face(target.position);
    this.player.mana -= spell.mana;
    this.cooldowns[spell.id] = spell.cooldown;
  }

  private releaseSpell(): void {
    const spell = SPELLS.find((s) => s.id === this.save.spell)!;
    const level = this.save.spells[spell.id] ?? 1;
    const me = this.player.position;
    switch (spell.kind) {
      case "projectile": {
        const fwd = this.player.forward();
        this.shoot(me.clone().addScaledVector(fwd, 0.7).setY(1.1), fwd.multiplyScalar(spell.speed!), spellDamage(spell, level), true, spell);
        break;
      }
      case "nova":
        this.effects.ring(me, spell.color, spell.radius!, 0.5);
        this.effects.burst(me.clone().setY(1), spell.color, 30, 7, 0.14, true);
        for (const m of this.monsters) {
          if (m.alive && m.position.distanceTo(me) - m.radius < spell.radius!) {
            this.damageMonster(m, spellDamage(spell, level), me, 4, 0, spell.color);
          }
        }
        break;
      case "heal": {
        const heal = Math.round(spell.heal! * (1 + 0.25 * (level - 1)));
        this.player.hp = Math.min(this.maxHp, this.player.hp + heal);
        this.effects.ring(me, spell.color, 2.2, 0.6);
        this.effects.burst(me.clone().setY(1), spell.color, 16, 2, 0.1, true);
        this.effects.text(me.clone().setY(2.4), `+${heal}`, "heal");
        break;
      }
    }
  }

  private shoot(from: Vector3, vel: Vector3, damage: number, fromPlayer: boolean, spell?: SpellDef, color = 0xff4fd8): void {
    const c = spell?.color ?? color;
    const size = fromPlayer ? 0.35 : 0.3;
    const mesh = box(this.area!.group, size, size, size, c, from.x, from.y, from.z, { emissive: c, glow: 2.5, shadow: false });
    this.projectiles.push({
      mesh, vel, damage, fromPlayer, color: c,
      pierce: !!spell?.pierce, slow: spell?.slow ?? 0, life: 2, hit: new Set(),
    });
  }

  private updateProjectiles(dt: number): void {
    const bound = this.area!.bound;
    this.projectiles = this.projectiles.filter((p) => {
      p.life -= dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 10;
      p.mesh.rotation.y += dt * 7;
      const pos = p.mesh.position;
      let done = p.life <= 0 || Math.hypot(pos.x, pos.z) > bound;
      if (!done && p.fromPlayer) {
        for (const m of this.monsters) {
          if (!m.alive || p.hit.has(m)) continue;
          if (Math.hypot(pos.x - m.position.x, pos.z - m.position.z) < m.radius + 0.35) {
            p.hit.add(m);
            this.damageMonster(m, p.damage, pos.clone().sub(p.vel), 1.5, p.slow, p.color);
            if (!p.pierce) {
              done = true;
              break;
            }
          }
        }
      } else if (!done && this.player && !this.player.dead) {
        const pp = this.player.position;
        if (Math.hypot(pos.x - pp.x, pos.z - pp.z) < 0.6) {
          this.player.hurt(p.damage, pos);
          done = true;
        }
      }
      if (done) {
        this.effects.burst(pos, p.color, 8, 2.5, 0.1, true);
        p.mesh.removeFromParent();
      }
      return !done;
    });
  }

  private usePotion(kind: "hp" | "mana"): void {
    const p = this.player;
    if (this.save.potions[kind] <= 0) return;
    if (kind === "hp" ? p.hp >= this.maxHp : p.mana >= p.maxMana) return;
    this.save.potions[kind]--;
    if (kind === "hp") p.hp = Math.min(this.maxHp, p.hp + 50);
    else p.mana = Math.min(p.maxMana, p.mana + 40);
    this.effects.burst(p.position.clone().setY(1), kind === "hp" ? 0xff5a5a : 0x5a8aff, 12, 2, 0.1, true);
    writeSave(this.save);
  }

  private async died(): Promise<void> {
    this.mode = "busy";
    const start = (worldOf(this.floor) - 1) * LEVELS_PER_WORLD + 1;
    this.save.floor = Math.min(this.save.floor, start);
    writeSave(this.save);
    await this.ui.dialog("Oh non, tu es tombé !", [
      "Les monstres ont été plus forts cette fois.",
      `Tu retournes au village et tu recommences au début de ${worldDef(worldOf(start)).name}. Tu gardes toutes tes pièces : profites-en pour t'améliorer !`,
    ], ["Retour au village"]);
    this.player.dead = false;
    this.player.frozen = false;
    this.player.hp = this.maxHp;
    this.player.mana = this.player.maxMana;
    this.mode = "play";
    this.goVillage();
  }

  // ---- Shops ---------------------------------------------------------------

  private spend(price: number): boolean {
    if (this.save.coins < price) return false;
    this.save.coins -= price;
    writeSave(this.save);
    return true;
  }

  private priceLabel(verb: string, price: number): string {
    return price ? `${verb} · ${price} pièces` : verb;
  }

  openShop(kind: ShopKind): void {
    if (this.mode !== "play") return;
    this.mode = "busy";
    this.input.reset();
    this.player.frozen = true;
    const close = () => {
      this.player.frozen = false;
      this.mode = "play";
      this.input.reset();
    };
    const coins = () => this.save.coins;
    const s = this.save;
    switch (kind) {
      case "armory":
        this.ui.panel("Armurerie", "Achète de nouvelles armes et améliore-les.", () => WEAPONS.map((w): Card => {
          const level = s.weapons[w.id];
          const owned = level !== undefined;
          const cost = owned ? upgradeCost(w.price, level) : w.price;
          const actions: Card["actions"] = [];
          if (!owned) {
            actions.push({ label: this.priceLabel("Acheter", w.price), primary: true, disabled: s.coins < w.price, onClick: () => {
              if (!this.spend(w.price)) return;
              s.weapons[w.id] = 1;
              s.weapon = w.id;
              this.player.setWeapon(w);
              writeSave(s);
            } });
          } else {
            if (s.weapon !== w.id) actions.push({ label: "Équiper", primary: true, onClick: () => {
              s.weapon = w.id;
              this.player.setWeapon(w);
              writeSave(s);
            } });
            actions.push(level >= MAX_UPGRADE
              ? { label: "Niveau max", disabled: true, onClick: () => {} }
              : { label: this.priceLabel(`Améliorer (niv. ${level + 1})`, cost), disabled: s.coins < cost, onClick: () => {
                if (!this.spend(cost)) return;
                s.weapons[w.id] = level + 1;
                writeSave(s);
              } });
          }
          return {
            title: w.name, desc: w.desc, icon: hex(w.color),
            badge: s.weapon === w.id ? "Équipée" : owned ? `Niv. ${level}` : undefined,
            stats: [`Dégâts ${weaponDamage(w, level ?? 1)}`, `Portée ${w.range} m`, `${(1 / w.cooldown).toFixed(1)} coups/s`],
            actions,
          };
        }), close, coins);
        break;
      case "magic":
        this.ui.panel("Maison des sorts", "Apprends des sorts et rends-les plus puissants. Touches 1 à 5 pour choisir.", () => SPELLS.map((sp): Card => {
          const level = s.spells[sp.id];
          const owned = level !== undefined;
          const cost = owned ? upgradeCost(sp.price || 60, level) : sp.price;
          const actions: Card["actions"] = [];
          if (!owned) {
            actions.push({ label: this.priceLabel("Apprendre", sp.price), primary: true, disabled: s.coins < sp.price, onClick: () => {
              if (!this.spend(sp.price)) return;
              s.spells[sp.id] = 1;
              s.spellSlots.push(sp.id);
              s.spell = sp.id;
              writeSave(s);
            } });
          } else {
            if (s.spell !== sp.id) actions.push({ label: "Choisir", primary: true, onClick: () => {
              s.spell = sp.id;
              writeSave(s);
            } });
            actions.push(level >= MAX_UPGRADE
              ? { label: "Niveau max", disabled: true, onClick: () => {} }
              : { label: this.priceLabel(`Améliorer (niv. ${level + 1})`, cost), disabled: s.coins < cost, onClick: () => {
                if (!this.spend(cost)) return;
                s.spells[sp.id] = level + 1;
                writeSave(s);
              } });
          }
          const stats = sp.kind === "heal"
            ? [`Soigne ${Math.round(sp.heal! * (1 + 0.25 * ((level ?? 1) - 1)))}`]
            : [`Dégâts ${spellDamage(sp, level ?? 1)}`];
          stats.push(`Mana ${sp.mana}`, `Recharge ${sp.cooldown} s`);
          const slot = s.spellSlots.indexOf(sp.id);
          return {
            title: sp.name, desc: sp.desc, icon: hex(sp.color), stats, actions,
            badge: owned ? `Touche ${slot + 1}${s.spell === sp.id ? " · choisi" : ""}` : undefined,
          };
        }), close, coins);
        break;
      case "shop":
        this.ui.panel("Boutique", "Des potions pour tenir plus longtemps dans la Tour.", () => ITEMS.map((it): Card => {
          const price = it.id === "heart" ? it.price * (1 + s.hearts) : it.price;
          const have = it.id === "hp-potion" ? s.potions.hp : it.id === "mana-potion" ? s.potions.mana : s.hearts;
          return {
            title: it.name, desc: it.desc,
            icon: it.id === "hp-potion" ? "#ff5a5a" : it.id === "mana-potion" ? "#5a8aff" : "#ff4f8a",
            badge: it.id === "heart" ? `Vie max ${this.maxHp}` : `Tu en as ${have}`,
            actions: [{ label: this.priceLabel("Acheter", price), primary: true, disabled: s.coins < price, onClick: () => {
              if (!this.spend(price)) return;
              if (it.id === "hp-potion") s.potions.hp++;
              else if (it.id === "mana-potion") s.potions.mana++;
              else {
                s.hearts++;
                this.player.hp = this.maxHp;
              }
              writeSave(s);
            } }],
          };
        }), close, coins);
        break;
      case "skins": {
        const wear = (token: number) => {
          s.skin = token;
          writeSave(s);
          this.ui.loading(`Meebit #${token} arrive…`);
          void this.loadMeebit(token).then((m) => {
            this.stage.scene.add(m.object);
            this.player.setMeebit(m);
          }).finally(() => this.ui.loading(null));
        };
        this.ui.panel("Skins", "Change de Meebit ! Chaque skin est un vrai Meebit.", () => {
          const tokens = [...SKINS.map((k) => k.token), ...s.skins.filter((t) => !SKINS.some((k) => k.token === t))];
          const cards = tokens.map((token): Card => {
            const price = SKINS.find((k) => k.token === token)?.price ?? 0;
            const owned = s.skins.includes(token);
            return {
              title: `Meebit #${token}`, image: meebitThumb(token),
              badge: s.skin === token ? "Porté" : owned ? "À toi" : undefined,
              actions: [owned
                ? { label: s.skin === token ? "Porté" : "Porter", primary: true, disabled: s.skin === token, onClick: () => wear(token) }
                : { label: this.priceLabel("Acheter", price), primary: true, disabled: s.coins < price, onClick: () => {
                  if (!this.spend(price)) return;
                  s.skins.push(token);
                  wear(token);
                } }],
            };
          });
          cards.push({
            title: "N'importe quel Meebit", desc: "Choisis un numéro de 1 à 20000.",
            input: { placeholder: "Numéro", min: 1, max: 20000 },
            actions: [{ label: this.priceLabel("Acheter", CUSTOM_SKIN_PRICE), primary: true, disabled: s.coins < CUSTOM_SKIN_PRICE, onClick: (v) => {
              let token: number;
              try {
                token = checkToken(Number(v));
              } catch {
                this.ui.toast("Numéro invalide", "Les Meebits vont de 1 à 20000.");
                return;
              }
              if (s.skins.includes(token)) return wear(token);
              if (!this.spend(CUSTOM_SKIN_PRICE)) return;
              s.skins.push(token);
              wear(token);
            } }],
          });
          return cards;
        }, close, coins);
        break;
      }
    }
  }

  // ---- Frame ---------------------------------------------------------------

  private tick(time: number): void {
    this.timer.update(time);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const area = this.area!;
    const p = this.player;

    if (p) {
      const playing = this.mode === "play" && !this.ui.isPanelOpen;
      const input = this.input;
      p.frozen = !playing || p.dead;
      if (playing && !p.falling && !p.dead) {
        if (input.isDown("Space") || input.isMouseDown(0)) this.tryAttack();
        if (input.wasPressed("KeyF") || input.wasClicked(2)) this.trySpell();
        for (let i = 0; i < 5; i++) {
          if (input.wasPressed(`Digit${i + 1}`) && this.save.spellSlots[i]) this.save.spell = this.save.spellSlots[i];
        }
        if (input.wasPressed("KeyH")) this.usePotion("hp");
        if (input.wasPressed("KeyJ")) this.usePotion("mana");
      }
      p.update(dt, input, area.colliders, area.bound);

      // Rest in the village and the hall; mana always comes back.
      if (area.kind !== "floor" && !p.dead) p.hp = Math.min(this.maxHp, p.hp + 30 * dt);
      p.mana = Math.min(p.maxMana, p.mana + (area.kind === "floor" ? 5 : 30) * dt);
      for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);

      // What can be used from here?
      let near = null;
      if (playing && !p.falling && !p.dead) {
        for (const it of area.interactables) {
          if (it.enabled && !it.enabled()) continue;
          if (Math.hypot(p.position.x - it.x, p.position.z - it.z) < it.r) near = it;
        }
      }
      this.ui.prompt(near?.label ?? null);
      if (near && input.wasPressed("KeyE")) near.action();

      // Monsters.
      const ctx = {
        player: p.position, playerAlive: !p.dead && this.mode === "play",
        others: this.monsters, colliders: area.colliders, bound: area.bound,
        hitPlayer: (dmg: number, from: Vector3) => p.hurt(dmg, from),
        shoot: (from: Vector3, dir: Vector3, dmg: number, color: number) =>
          this.shoot(from, dir.clone().multiplyScalar(9), dmg, false, undefined, color),
      };
      for (const m of this.monsters) m.update(dt, ctx, this.stage.camera);
      this.monsters = this.monsters.filter((m) => {
        if (m.gone) m.dispose();
        return !m.gone;
      });
      this.updateProjectiles(dt);

      if (p.dead && this.mode === "play") {
        this.deadFor += dt;
        if (this.deadFor > 1.2) {
          this.deadFor = 0;
          void this.died();
        }
      }

      this.updateHud();
      this.updateCamera(dt);
    }

    area.update(dt, p ? p.position : new Vector3(0, 0, 30));
    this.effects.update(dt);
    this.input.endFrame();
    this.stage.render();
  }

  private updateHud(): void {
    const p = this.player, s = this.save, area = this.area!;
    this.ui.setBars(p.hp, this.maxHp, p.mana, p.maxMana);
    this.ui.setCoins(s.coins);
    const alive = this.monsters.filter((m) => m.alive).length;
    if (area.kind === "floor") {
      this.ui.setLocation(`${area.name} · ${worldDef(worldOf(this.floor)).name}`,
        this.cleared ? "Étage terminé ! Prends le portail au centre." : `Monstres restants : ${alive}`);
    } else if (area.kind === "lobby") {
      this.ui.setLocation(area.name, `Prochain : ${this.floorTitle(s.floor)}`);
    } else {
      this.ui.setLocation("Village d'Utopia", "Entre dans la Tour, ou dépense tes pièces dans les boutiques.");
    }
    const boss = this.monsters.find((m) => m.boss && m.alive);
    this.ui.setBoss(boss ? boss.name : null, boss ? boss.hp / boss.maxHp : 0);
    const w = WEAPONS.find((x) => x.id === s.weapon)!;
    this.ui.setSlots([
      { key: "Espace", label: `${w.name} ${s.weapons[w.id]}`, color: hex(w.color) },
      ...[0, 1, 2, 3, 4].map((i) => {
        const sp = SPELLS.find((x) => x.id === s.spellSlots[i]);
        return sp
          ? { key: String(i + 1), label: sp.name, color: hex(sp.color), selected: s.spell === sp.id,
              cooldown: (this.cooldowns[sp.id] ?? 0) / sp.cooldown }
          : { key: String(i + 1), label: "", color: "#555", empty: true };
      }),
      { key: "H", label: "Vie", color: "#ff5a5a", count: s.potions.hp },
      { key: "J", label: "Mana", color: "#5a8aff", count: s.potions.mana },
    ]);
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const cam = this.stage.camera;
    const look = p.position.clone().setY(p.position.y + 1);
    this.camLook.lerp(look, p.falling ? 1 : Math.min(1, dt * 8));
    const want = p.falling && p.position.y > 6 ? CAMERA_FALL : this.area!.kind === "village" ? CAMERA_VILLAGE : CAMERA_TOWER;
    this.camOffset.lerp(want, Math.min(1, dt * 2.5));
    cam.position.copy(this.camLook).add(this.camOffset);
    const shake = p.shakeAmount;
    if (shake > 0) cam.position.add(new Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    cam.lookAt(this.camLook);
    this.stage.followWithSun(p.position.x, p.position.z);
  }
}
