import { expect, test } from "vitest";
import { setMoney, t } from "../src/game/i18n";

test("amounts of money are moons on the moon, and coins again after", () => {
  const before = t("fx.coins", { n: 12 });
  setMoney({ fr: "lunes", en: "moons" });
  expect(t("fx.coins", { n: 12 })).toMatch(/^\+12 (lunes|moons)$/);
  setMoney(null);
  expect(t("fx.coins", { n: 12 })).toBe(before);
});
