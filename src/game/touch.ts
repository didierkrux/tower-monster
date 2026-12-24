import { icon } from "./icons";
import type { Input } from "./input";

/**
 * On-screen controls for phones and tablets. Every control follows its own finger, so you can
 * walk with the joystick, turn the camera and press buttons all at the same time.
 *
 * - left side: a joystick that appears where the thumb lands (a light push walks, further runs)
 * - right side: drag to turn the camera, pinch with two fingers to zoom
 * - buttons: attack, spell, jump, crouch, throw (with a spear), and E (shown when there is something to use)
 */
export class TouchControls {
  readonly root = document.createElement("div");

  constructor(private readonly input: Input) {
    this.root.id = "touch";
    this.root.innerHTML = `
      <div class="zone look"></div>
      <div class="zone stick"><div class="base"><div class="knob"></div></div></div>
      <button class="tb attack" data-code="KeyJ" data-hold="1">⚔</button>
      <button class="tb spell" data-code="KeyK">✦</button>
      <button class="tb jump" data-code="Space">⤒</button>
      <button class="tb crouch" data-code="KeyC" data-hold="1">⤓</button>
      <button class="tb use" data-code="KeyE">E</button>
      <button class="tb throw" data-code="KeyH">➶</button>
      <button class="tb push" data-code="KeyE">${icon("push")}</button>
      <button class="tb dance" data-code="KeyG">${icon("dance")}</button>`;
    document.body.appendChild(this.root);
    this.stick(this.root.querySelector(".zone.stick")!);
    this.look(this.root.querySelector(".zone.look")!);
    this.root.querySelectorAll<HTMLButtonElement>(".tb").forEach((b) => this.button(b));

    // Show the controls once a finger touches the screen (and on touch-first devices).
    const on = () => document.body.classList.add("touch");
    if (matchMedia("(pointer: coarse)").matches) on();
    window.addEventListener("touchstart", on, { passive: true, once: true });
    // No browser zooming, scrolling or long-press menus while playing.
    document.addEventListener("gesturestart", (e) => e.preventDefault());
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private button(b: HTMLButtonElement): void {
    const code = b.dataset.code!;
    const hold = !!b.dataset.hold;
    let id: number | null = null;
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      id = e.pointerId;
      b.setPointerCapture(e.pointerId);
      b.classList.add("on");
      if (hold) this.input.press(code, e.timeStamp);
      else this.input.tap(code);
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      b.classList.remove("on");
      if (hold) this.input.releaseKey(code);
    };
    b.addEventListener("pointerup", up);
    b.addEventListener("pointercancel", up);
  }

  private stick(zone: HTMLElement): void {
    const base = zone.querySelector<HTMLDivElement>(".base")!;
    const knob = zone.querySelector<HTMLDivElement>(".knob")!;
    const R = 56;
    let id: number | null = null;
    let ox = 0, oy = 0;
    const set = (dx: number, dy: number) => {
      const len = Math.hypot(dx, dy);
      const k = len > R ? R / len : 1;
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      const m = Math.min(1, len / R);
      if (m < 0.18) {
        this.input.setStick(0, 0);
        this.input.releaseKey("ShiftLeft");
        return;
      }
      // Direction at full strength; how far the thumb goes picks walking or running.
      this.input.setStick(dx / len, dy / len);
      if (m < 0.6) this.input.press("ShiftLeft");
      else this.input.releaseKey("ShiftLeft");
    };
    zone.addEventListener("pointerdown", (e) => {
      if (id !== null) return;
      e.preventDefault();
      id = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      ox = e.clientX;
      oy = e.clientY;
      base.style.left = `${ox - r.left}px`;
      base.style.top = `${oy - r.top}px`;
      base.classList.add("on");
      set(0, 0);
    });
    zone.addEventListener("pointermove", (e) => {
      if (e.pointerId === id) set(e.clientX - ox, e.clientY - oy);
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = null;
      base.classList.remove("on");
      knob.style.transform = "";
      this.input.setStick(0, 0);
      this.input.releaseKey("ShiftLeft");
    };
    zone.addEventListener("pointerup", up);
    zone.addEventListener("pointercancel", up);
  }

  private look(zone: HTMLElement): void {
    const fingers = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    zone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      zone.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      pinch = 0;
    });
    zone.addEventListener("pointermove", (e) => {
      const f = fingers.get(e.pointerId);
      if (!f) return;
      if (fingers.size === 1) {
        this.input.addLook((e.clientX - f.x) * 1.6, (e.clientY - f.y) * 1.6);
      } else {
        // Two fingers: spread to zoom in, pinch to zoom out.
        const [a, b] = [...fingers.values()];
        const before = Math.hypot(a.x - b.x, a.y - b.y);
        f.x = e.clientX;
        f.y = e.clientY;
        const after = Math.hypot(a.x - b.x, a.y - b.y);
        pinch += Math.log(after / Math.max(1, before));
        while (pinch > 0.14) {
          this.input.addWheel(-1);
          pinch -= 0.14;
        }
        while (pinch < -0.14) {
          this.input.addWheel(1);
          pinch += 0.14;
        }
        return;
      }
      f.x = e.clientX;
      f.y = e.clientY;
    });
    const up = (e: PointerEvent) => {
      fingers.delete(e.pointerId);
      pinch = 0;
    };
    zone.addEventListener("pointerup", up);
    zone.addEventListener("pointercancel", up);
  }
}
