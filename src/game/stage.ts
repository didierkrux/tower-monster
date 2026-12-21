import {
  AgXToneMapping, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshStandardMaterial,
  PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer,
} from "three";

/**
 * Renderer, camera and a plain world loosely after the kit's "house look":
 * AgX tone mapping, a warm low sun, a plain floor, camera near the Meebits' eye level.
 */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.05, 200);
  readonly sun = new DirectionalLight(0xffe2c4, 3.2);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;

    const sky = new Color(0xd9d4cc);
    this.scene.background = sky;
    this.scene.fog = new Fog(sky, 25, 80);

    this.scene.add(new HemisphereLight(0xf2f0ff, 0x8a7a68, 1.3));
    this.sun.position.set(6, 5, 8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 8;
    this.sun.shadow.bias = -0.0005;
    this.scene.add(this.sun, this.sun.target);

    const floor = new Mesh(new PlaneGeometry(400, 400), new MeshStandardMaterial({ color: 0xcfc8bd, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.resize();
    window.addEventListener("resize", () => this.resize());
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
