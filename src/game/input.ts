/**
 * Keyboard state by physical key (KeyboardEvent.code), so WASD on QWERTY
 * is the same keys as ZQSD on AZERTY.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();

  constructor(target: Window = window) {
    target.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => this.down.clear());
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** True once per key press. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Call at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
  }

  /** Movement axes from WASD / arrows: x = right, z = towards the camera. */
  moveAxes(): { x: number; z: number } {
    const k = (...codes: string[]) => (codes.some((c) => this.down.has(c)) ? 1 : 0);
    return {
      x: k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"),
      z: k("KeyS", "ArrowDown") - k("KeyW", "ArrowUp"),
    };
  }
}
