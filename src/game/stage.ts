import { textureBudget } from "../meebits";
import {
  AgXToneMapping, Color, DirectionalLight, Fog, HemisphereLight,
  PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";

/**
 * Renderer, camera and a plain world loosely after the kit's "house look":
 * AgX tone mapping and a warm low sun. Each place brings its own ground.
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.05, 200);
  readonly sun = new DirectionalLight(0xffe2c4, 3.2);

  constructor(canvas: HTMLCanvasElement) {
    // Phones and tablets: fewer pixels and a smaller shadow map keep the game smooth.
    const mobile = matchMedia("(pointer: coarse)").matches;
    // Meebits' textures: colours only at 512 on phones (~11 MB each instead of ~100), all maps at 512 elsewhere.
    textureBudget.maxSize = 512;
    textureBudget.detailMaps = !mobile;
    this.renderer = new WebGLRenderer({ canvas, antialias: !mobile || devicePixelRatio < 2, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const sky = new Color(0xd9d4cc);
    this.scene.background = sky;
    this.scene.fog = new Fog(sky, 25, 80);

    this.scene.add(new HemisphereLight(0xf2f0ff, 0x8a7a68, 1.3));
    this.sun.position.set(6, 5, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 8;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.sun.target);


    this.resize();
    window.addEventListener("resize", () => this.resize());
    // If the browser takes the graphics away (out of memory, often on iPhone), say so instead of freezing.
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      document.getElementById("gl-lost")?.classList.remove("hidden");
    });
    // iPhones report the new size a moment after turning, and when Safari's bars show or hide.
    window.addEventListener("orientationchange", () => setTimeout(() => this.resize(), 300));
    window.visualViewport?.addEventListener("resize", () => this.resize());
  }

  /** Background colour and fog for the current place. */
  setSky(color: number, near: number, far: number): void {
    const c = new Color(color);
    this.scene.background = c;
    this.scene.fog = new Fog(c, near, far);
  }

  /** Keep the sun's shadow box centred on what matters (the player). */
  followWithSun(x: number, z: number): void {
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x + 6, 5, z + 8);
  }

  resize(): void {
    const { innerWidth: w, innerHeight: h } = window;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }
}
