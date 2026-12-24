import { hex } from "../hex";
import { iconUrl } from "../icons";
import { checkToken } from "../../meebits";
import { skinPrice, DANCE_LIST, danceLevel, wornArmor, GEAR, WEAPON_MAX_LEVEL, ITEMS, heartPrice, MAX_HEARTS, SKINS, SPELL_MAX_LEVEL, blinkDistance, spellPower, SPELLS, stars, upgradeCost, WEAPONS, weaponTier, skinLabel, CLOTHES, WHISTLE } from "../catalog";
import { meebitType, TYPE_COUNT, TYPE_TIER } from "../meebitTypes";
import { writeSave } from "../save";
import { itemThumb, meebitThumb } from "../thumbs";
import { getLang, t, tr } from "../i18n";
import { Card } from "../ui";
import { ShopKind } from "../village";
import type { Game } from "../game";

export function shopInfo(game: Game, kind: ShopKind, images = true): { title: string; sub: string; cards: () => Card[] } {
  const s = game.save;
  switch (kind) {
    case "armory":
      return { title: t("armory.title"), sub: t("armory.sub"), cards: () => WEAPONS.map((w): Card => {
        const level = s.weapons[w.id];
        const owned = level !== undefined;
        const cost = owned ? upgradeCost(w.price, level) : w.price;
        const actions: Card["actions"] = [];
        if (!owned) {
          actions.push({ label: game.priceLabel(t("shop.buy"), w.price), primary: true, disabled: s.coins < w.price, onClick: () => {
            if (!game.spend(w.price)) return;
            s.weapons[w.id] = 1;
            s.weapon = w.id;
            game.player.setWeapon(w);
            writeSave(s);
          } });
        } else {
          if (s.weapon !== w.id) actions.push({ label: t("shop.equip"), primary: true, onClick: () => {
            s.weapon = w.id;
            game.player.setWeapon(w);
            writeSave(s);
          } });
          actions.push(level >= WEAPON_MAX_LEVEL
            ? { label: t("shop.max"), disabled: true, onClick: () => {} }
            : { label: game.priceLabel(t("shop.upgrade", { l: "★".repeat(level + 1) }), cost), disabled: s.coins < cost, onClick: () => {
              if (!game.spend(cost)) return;
              s.weapons[w.id] = level + 1;
              writeSave(s);
            } });
        }
        return {
          title: tr(w.name), desc: tr(w.desc), icon: hex(w.color), thumb: images ? itemThumb(w.id) : undefined,
          badge: owned ? stars(level, WEAPON_MAX_LEVEL) + (s.weapon === w.id ? " · " + t("shop.equipped") : "") : undefined,
          tier: game.tierTag(weaponTier(w)), bars: game.weaponBars(w, level ?? 1, owned), more: game.weaponStats(w, level ?? 1),
          cost: level === WEAPON_MAX_LEVEL ? undefined : cost,
          gain: game.dps(w, owned ? Math.min(level + 1, WEAPON_MAX_LEVEL) : 1), beats: Math.max(...WEAPONS.map((x) => (s.weapons[x.id] === undefined ? 0 : game.dps(x, s.weapons[x.id])))),
          actions,
        };
      }) };
    case "magic":
      return { title: t("magic.title"), sub: t("magic.sub"), cards: () => SPELLS.map((sp): Card => {
        const level = s.spells[sp.id];
        const owned = level !== undefined;
        const cost = owned ? upgradeCost(sp.price || 60, level) : sp.price;
        const actions: Card["actions"] = [];
        if (!owned) {
          actions.push({ label: game.priceLabel(t("shop.learn"), sp.price), primary: true, disabled: s.coins < sp.price, onClick: () => {
            if (!game.spend(sp.price)) return;
            s.spells[sp.id] = 1;
            s.spellSlots.push(sp.id);
            s.spell = sp.id;
            writeSave(s);
          } });
        } else {
          if (s.spell !== sp.id) actions.push({ label: t("shop.choose"), primary: true, onClick: () => {
            s.spell = sp.id;
            writeSave(s);
          } });
          actions.push(level >= SPELL_MAX_LEVEL
            ? { label: t("shop.max"), disabled: true, onClick: () => {} }
            : { label: game.priceLabel(t("shop.upgrade", { l: `${level + 1}★` }), cost), disabled: s.coins < cost, onClick: () => {
              if (!game.spend(cost)) return;
              s.spells[sp.id] = level + 1;
              writeSave(s);
            } });
        }
        const stats = sp.kind === "heal"
          ? [t("stat.heals", { n: Math.round(sp.heal! * spellPower(level ?? 1)) }), ...(sp.regen ? [t("stat.regen", { n: Math.round(sp.regen * spellPower(level ?? 1)), s: sp.duration ?? 5 })] : [])]
          : sp.kind === "shield" ? [t("stat.shield", { n: Math.round((sp.block ?? 0.7) * 100), s: sp.duration ?? 5 })]
          : sp.kind === "blink" ? [t("stat.blink", { n: +blinkDistance(sp, level ?? 1).toFixed(1) }), ...(sp.block ? [t("stat.shield", { n: Math.round(sp.block * 100), s: sp.duration ?? 5 })] : [])]
          : [t("stat.damage", { n: game.spellHit(sp, level ?? 1) + (sp.count && sp.count > 1 ? ` ×${sp.count}` : "") })];
        stats.push(t("stat.mana", { n: sp.mana }), t("stat.cooldown", { n: sp.cooldown }));
        const slot = s.spellSlots.indexOf(sp.id);
        return {
          title: tr(sp.name), desc: tr(sp.desc), icon: hex(sp.color), thumb: images ? itemThumb(sp.id) : undefined, stats, actions,
          cost: level === SPELL_MAX_LEVEL ? undefined : cost, gain: owned ? undefined : sp.price,
          badge: owned ? `${stars(level, SPELL_MAX_LEVEL)} · ${game.spellKey(slot)}${s.spell === sp.id ? t("shop.selected") : ""}` : undefined,
        };
      }) };
    case "heal":
      return { title: t("heal.title"), sub: t("heal.sub"), cards: () => ITEMS.map((it): Card => {
        const price = it.id === "heart" ? heartPrice(s.hearts) : it.price;
        const full = it.id === "heart" && s.hearts >= MAX_HEARTS;
        const have = it.id === "hp-potion" ? s.potions.hp : it.id === "mana-potion" ? s.potions.mana : s.hearts;
        return {
          title: tr(it.name), desc: tr(it.desc), thumb: images ? itemThumb(it.id) : undefined,
          icon: it.id === "hp-potion" ? "#ff5a5a" : it.id === "mana-potion" ? "#5a8aff" : "#ff4f8a",
          cost: full ? undefined : price,
          badge: it.id === "heart" ? t("shop.maxHp", { n: game.maxHp }) : t("shop.have", { n: have }),
          actions: [full ? { label: t("shop.hpFull"), disabled: true, onClick: () => {} } : { label: game.priceLabel(t("shop.buy"), price), primary: true, disabled: s.coins < price, onClick: () => {
            if (!game.spend(price)) return;
            if (it.id === "hp-potion") s.potions.hp++;
            else if (it.id === "mana-potion") s.potions.mana++;
            else {
              s.hearts++;
              game.player.hp = game.maxHp;
            }
            writeSave(s);
          } }],
        };
      }) };
    case "gear":
      return { title: t("gear.title"), sub: t("gear.sub"), cards: () => GEAR.map((g): Card => {
        const owned = g.kind !== "bomb" && s.gear.includes(g.id);
        return {
          title: tr(g.name), desc: tr(g.desc), thumb: images ? itemThumb(g.id) : undefined, icon: g.id.startsWith("crystal") ? "#7de3ff" : g.kind === "armor" ? "#b8c0c8" : g.id === "nuke" ? "#6a9a3a" : g.id === "bomb" ? "#1d1a26" : g.id === "boots" ? "#8a4a2a" : "#3aa84a",
          cost: owned ? undefined : g.price,
          gain: g.armor && !owned ? g.armor - Math.max(0, ...GEAR.filter((x) => x.part === g.part && s.gear.includes(x.id)).map((x) => x.armor ?? 0)) : undefined,
          stats: g.damage ? [t("stat.damage", { n: g.damage * game.power }), t("stat.blast", { n: g.blast! })] : undefined,
          badge: g.id === "nuke" ? t("shop.have", { n: s.nukes }) : g.id === "bomb" ? t("shop.have", { n: s.bombs }) : owned ? t("shop.owned") : undefined,
          actions: [owned
            ? { label: "✓ " + t("shop.owned"), disabled: true, onClick: () => {} }
            : { label: game.priceLabel(t("shop.buy"), g.price), primary: true, disabled: s.coins < g.price, onClick: () => {
              if (!game.spend(g.price)) return;
              if (g.id === "bomb") s.bombs++;
              else if (g.id === "nuke") s.nukes++;
              else {
                s.gear.push(g.id);
                game.player.setGear(game.dressed());
              }
              writeSave(s);
            } }],
        };
      }) };
    case "clothes":
      return { title: t("clothes.title"), sub: t("clothes.sub"), cards: () => CLOTHES.map((c) => game.clothesCard(c, images)) };
    case "skins": {
      const wear = (token: number) => game.wear(token);
      let found = 0; // the number typed in "any Meebit", shown with its type and price before buying
      return { title: t("skins.title"), sub: t("skins.sub"), cards: () => {
        const wallet = game.walletTokens();
        const skinCard = (token: number): Card => {
          const price = skinPrice(token), type = meebitType(token);
          const owned = s.skins.includes(token) || wallet.includes(token);
          return {
            title: `${t(skinLabel(token))} #${token}`, image: images ? meebitThumb(token, token === found) : undefined,
            badge: s.skin === token ? t("shop.worn") : owned ? t("shop.yours") : undefined,
            cost: owned ? undefined : price, tier: game.tierTag(TYPE_TIER[type]), desc: t(`type.${type}.desc`),
            stats: [t(type === "human" ? "type.common" : "type.rarity", { n: TYPE_COUNT[type].toLocaleString(getLang()) })],
            actions: [owned
              ? { label: s.skin === token ? t("shop.worn") : t("shop.wear"), primary: true, disabled: s.skin === token, onClick: () => wear(token) }
              : { label: game.priceLabel(t("shop.buy"), price), primary: true, disabled: s.coins < price, onClick: () => {
                if (!game.spend(price)) return;
                s.skins.push(token);
                wear(token);
              } }, ...(owned ? [] : [game.tryAction(() => game.tryOn("skins", `${t(skinLabel(token))} #${token}`, price,
                () => game.showSkin(token), () => void game.showSkin(s.skin), () => {
                  if (!game.spend(price)) return void game.showSkin(s.skin);
                  s.skins.push(token);
                  wear(token);
                }))])],
          };
        };
        const cards = [...SKINS.map((k) => k.token), ...s.skins.filter((t) => !SKINS.some((k) => k.token === t))].map(skinCard);
        cards.push({ title: t("wal.title"), desc: t("wal.intro"), icon: "#f0b040", actions: [{
          label: t(s.wallet ? "wal.button" : "wal.connect"), primary: true, onClick: () => {
            game.ui.closePanel();
            void game.openWallet();
          },
        }] });
        cards.push({
          title: t("shop.any"), desc: t("shop.any.desc"),
          input: { placeholder: t("shop.number"), min: 1, max: 20000 },
          actions: [{ label: t("shop.see"), primary: true, onClick: (v) => {
            try {
              found = checkToken(Number(v));
              setTimeout(() => document.querySelector("#panel .cards")?.scrollTo({ top: 1e6, behavior: "smooth" })); // its card comes last
            } catch {
              game.ui.toast(t("shop.badNumber"), t("shop.badNumber.sub"));
            }
          } }],
        });
        if (found) cards.push(skinCard(found));
        return cards;
      } };
    }
  }
}

/** The bag: switch to any weapon or spell you own, drink a potion, see your gear. */
export function openInventory(game: Game): void {
  if (game.mode !== "play" || game.player.dead) return;
  game.mode = "busy";
  game.input.reset();
  game.player.frozen = true;
  const s = game.save;
  game.ui.panel(t("inv.title"), t("inv.sub"), () => {
    const cards: Card[] = [];
    for (const w of WEAPONS.filter((w) => s.weapons[w.id] !== undefined)) {
      const level = s.weapons[w.id];
      const on = s.weapon === w.id;
      cards.push({
        tab: t("inv.weapons"), title: tr(w.name), icon: hex(w.color), thumb: () => itemThumb(w.id), badge: stars(level, WEAPON_MAX_LEVEL) + (on ? " · " + t("shop.equipped") : ""),
        desc: tr(w.desc), tier: game.tierTag(weaponTier(w)), bars: game.weaponBars(w, level), more: game.weaponStats(w, level),
        actions: [{ label: on ? "✓ " + t("shop.equipped") : t("shop.equip"), primary: !on, disabled: on, onClick: () => {
          s.weapon = w.id;
          game.player.setWeapon(w);
          writeSave(s);
        } }],
      });
    }
    s.spellSlots.forEach((id, i) => {
      const sp = SPELLS.find((x) => x.id === id);
      if (!sp) return;
      const on = s.spell === id;
      cards.push({
        tab: t("inv.spells"), title: tr(sp.name), icon: hex(sp.color), thumb: () => itemThumb(sp.id), badge: game.spellKey(i) + (on ? t("shop.selected") : ""),
        stats: [t("stat.mana", { n: sp.mana })],
        actions: [{ label: on ? "✓" : t("shop.choose"), primary: !on, disabled: on, onClick: () => {
          s.spell = id;
          writeSave(s);
        } }],
      });
    });
    cards.push(
      { tab: t("inv.items"), title: tr(ITEMS[0].name), thumb: itemThumb(ITEMS[0].id), icon: "#ff5a5a", badge: `×${s.potions.hp}`,
        actions: [{ label: t("inv.drink"), primary: true, disabled: !s.potions.hp || game.player.hp >= game.maxHp, onClick: () => game.usePotion("hp") }] },
      { tab: t("inv.items"), title: tr(ITEMS[1].name), thumb: itemThumb(ITEMS[1].id), icon: "#5a8aff", badge: `×${s.potions.mana}`,
        actions: [{ label: t("inv.drink"), primary: true, disabled: !s.potions.mana || game.player.mana >= game.player.maxMana, onClick: () => game.usePotion("mana") }] },
      { tab: t("inv.items"), title: tr(GEAR.find((g) => g.id === "bomb")!.name), thumb: itemThumb("bomb"), icon: "#1d1a26", badge: `×${s.bombs}`, desc: t("inv.bombHint"), actions: [] },
      ...(s.nukes ? [{ tab: t("inv.items"), title: tr(GEAR.find((g) => g.id === "nuke")!.name), thumb: itemThumb("nuke"), icon: "#6a9a3a", badge: `×${s.nukes}`, desc: t("inv.nukeHint"), actions: [] }] : []),
      ...(s.whistle ? [{ tab: t("inv.items"), title: tr(WHISTLE.name), thumb: iconUrl("whistle"), icon: hex(WHISTLE.color), badge: t("inv.gift"), desc: `${tr(WHISTLE.desc)} ${t("inv.whistleHint")}`,
        stats: [t("stat.heals", { n: WHISTLE.heal }), t("stat.zaps", { n: WHISTLE.zaps, dmg: game.whistleHit }), t("stat.cooldown", { n: WHISTLE.cooldown })],
        actions: [{ label: game.whistleIn ? t("inv.whistleIn", { n: game.whistleIn }) : t("inv.whistle"), primary: true, disabled: game.whistleIn > 0, onClick: () => {
          game.ui.closePanel();
          setTimeout(() => game.whistle(), 50);
        } }] }] : []),
    );
    if (s.sunBoots) cards.push({ tab: t("inv.outfit"), title: t("sun.boots"), thumb: iconUrl("sunboots"), icon: "#ff8a1a", badge: t("inv.gift"), desc: t("sun.boots.desc"), actions: [] });
    const worn = wornArmor(s.gear);
    for (const g of GEAR.filter((g) => g.kind !== "bomb" && s.gear.includes(g.id))) {
      cards.push({ tab: t("inv.outfit"), title: tr(g.name), desc: tr(g.desc), thumb: itemThumb(g.id), icon: g.id.startsWith("crystal") ? "#7de3ff" : "#b8c0c8", badge: g.kind === "armor" && !worn.includes(g) ? undefined : t("inv.worn"), actions: [] });
    }
    for (const c of CLOTHES) if (s.clothes.includes(c.id)) cards.push({ ...game.clothesCard(c), tab: t("inv.outfit") });
    // Dances: unlocked ones to play (G, Shift + number), the rest still to win.
    DANCE_LIST.forEach((d) => {
      const at = s.dances.indexOf(d.id);
      if (at < 0) {
        cards.push({ tab: t("inv.dances"), title: tr(d.name), state: "locked", thumb: iconUrl("dance"), desc: t("dance.lockedDesc", { floor: game.floorTitle(danceLevel(d.id)) }), icon: "#3a3450", actions: [] });
        return;
      }
      cards.push({ tab: t("inv.dances"), title: tr(d.name), thumb: iconUrl("dance"), icon: "#ff6fd8", badge: at < 9 ? t("dance.key", { n: at + 1 }) : undefined,
        actions: [{ label: t("dance.play"), primary: true, onClick: () => {
          game.ui.closePanel();
          setTimeout(() => game.danceNumber(at), 50);
        } }] });
    });
    return cards;
  }, () => {
    game.player.frozen = false;
    game.mode = "play";
    game.input.reset();
  }, () => s.coins);
}
