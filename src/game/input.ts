/**
 * Keyboard state by physical key (KeyboardEvent.code), so WASD on QWERTY
 * is the same keys as ZQSD on AZERTY.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();

  private mouse = new Set<number>();
  private clicked = new Set<number>();
  private dx = 0;
  private dy = 0;
  private wheel = 0;
  /** turn the mouse into a camera control on click (pointer lock) */
  lockOnClick = false;

  constructor(target: Window = window, private readonly canvas?: HTMLElement) {
    if (canvas) {
      canvas.addEventListener("pointerdown", (e) => {
        if (this.lockOnClick && !this.locked) canvas.requestPointerLock?.();
        this.mouse.add(e.button);
        this.clicked.add(e.button);
      });
      canvas.addEventListener("contextmenu", (e) => e.preventDefault());
      document.addEventListener("mousemove", (e) => {
        if (!this.locked) return;
        this.dx += e.movementX;
        this.dy += e.movementY;
      });
      canvas.addEventListener("wheel", (e) => {
        this.wheel += Math.sign(e.deltaY);
        e.preventDefault();
      }, { passive: false });
    }
    target.addEventListener("pointerup", (e) => this.mouse.delete(e.button));
    target.addEventListener("keydown", (e) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    target.addEventListener("keyup", (e) => this.down.delete(e.code));
    target.addEventListener("blur", () => {
      this.down.clear();
      this.mouse.clear();
    });
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** True once per key press. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** The mouse is captured and moves the camera. */
  get locked(): boolean {
    return !!this.canvas && document.pointerLockElement === this.canvas;
  }

  release(): void {
    if (this.locked) document.exitPointerLock();
  }

  /** Mouse movement and wheel notches since the last call. */
  takeMouse(): { dx: number; dy: number; wheel: number } {
    const r = { dx: this.dx, dy: this.dy, wheel: this.wheel };
    this.dx = this.dy = this.wheel = 0;
    return r;
  }

  /** Mouse button held: 0 left, 2 right. */
  isMouseDown(button: number): boolean {
    return this.mouse.has(button);
  }

  wasClicked(button: number): boolean {
    return this.clicked.has(button);
  }

  /** Forget everything held, e.g. when a menu opens. */
  reset(): void {
    this.down.clear();
    this.mouse.clear();
    this.endFrame();
  }

  /** Call at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.clicked.clear();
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
