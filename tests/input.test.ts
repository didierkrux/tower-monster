import { expect, test } from "vitest";
import { Input } from "../src/game/input";

const input = () => new Input({ addEventListener() {} } as unknown as Window);
const press = (i: Input, at: number) => { i.press("KeyC", at); i.releaseKey("KeyC"); };

test("two quick presses are a double press, even within one frame", () => {
  const i = input();
  press(i, 1000);
  expect(i.wasDoublePressed("KeyC")).toBe(false);
  press(i, 1180);
  expect(i.wasDoublePressed("KeyC")).toBe(true);
  i.endFrame();
  expect(i.wasDoublePressed("KeyC")).toBe(false);
  press(i, 1300); // a third press starts over
  expect(i.wasDoublePressed("KeyC")).toBe(false);
});

test("slow presses, or holding the key, are not", () => {
  const i = input();
  press(i, 1000);
  press(i, 1600);
  expect(i.wasDoublePressed("KeyC")).toBe(false);
  const held = input();
  held.press("KeyC", 1000);
  held.press("KeyC", 1100);
  expect(held.wasDoublePressed("KeyC")).toBe(false);
});
