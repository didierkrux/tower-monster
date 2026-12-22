/** Two presses closer than this are a double press. */
const DOUBLE_PRESS_MS = 350;

/**
 * Keyboard state by physical key (KeyboardEvent.code), so WASD on QWERTY
 * is the same keys as ZQSD on AZERTY.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  /** when each key was last pressed, and the keys just pressed twice in a row */
  private pressedAt = new Map<string, number>();
  private doubled = new Set<string>();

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
        if (e.pointerType === "touch") return; // fingers use the touch controls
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
      if (!this.down.has(e.code)) {
        this.pressed.add(e.code);
        this.countPress(e.code, e.timeStamp);
        // The letter too, for keys named after it that move between keyboards (M: AZERTY has it elsewhere).
        if (e.key?.length === 1) this.pressed.add(`char:${e.key.toLowerCase()}`);
      }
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

  /** True once when a key is pressed twice quickly (timed by the presses, so slow frames don't matter). */
  wasDoublePressed(code: string): boolean {
    return this.doubled.has(code);
  }

  private countPress(code: string, at: number): void {
    const twice = at - (this.pressedAt.get(code) ?? -Infinity) < DOUBLE_PRESS_MS;
    if (twice) this.doubled.add(code);
    this.pressedAt.set(code, twice ? -Infinity : at);
  }

  // ---- Virtual input, for the touch controls ---------------------------

  private stick = { x: 0, z: 0 };

  /** Joystick direction (x right, z towards the camera), each -1..1. */
  setStick(x: number, z: number): void {
    this.stick.x = x;
    this.stick.z = z;
  }

  /** Hold a key down, as if pressed on a keyboard. */
  press(code: string, at = performance.now()): void {
    if (!this.down.has(code)) {
      this.pressed.add(code);
      this.countPress(code, at);
    }
    this.down.add(code);
  }

  releaseKey(code: string): void {
    this.down.delete(code);
  }

  /** A quick press and release. */
  tap(code: string): void {
    this.press(code);
    setTimeout(() => this.releaseKey(code), 80);
  }

  /** Turn the camera / zoom, as the mouse would. */
  addLook(dx: number, dy: number): void {
    this.dx += dx;
    this.dy += dy;
  }

  addWheel(steps: number): void {
    this.wheel += steps;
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
    this.stick.x = this.stick.z = 0;
    this.endFrame();
  }

  /** Call at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.doubled.clear();
    this.clicked.clear();
  }

  /** Movement axes from WASD / arrows: x = right, z = towards the camera. */
  moveAxes(): { x: number; z: number } {
    const k = (...codes: string[]) => (codes.some((c) => this.down.has(c)) ? 1 : 0);
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    return {
      x: clamp(k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft") + this.stick.x),
      z: clamp(k("KeyS", "ArrowDown") - k("KeyW", "ArrowUp") + this.stick.z),
    };
  }
}
