import { type Group, type Mesh, MeshStandardMaterial, SkinnedMesh, type Texture } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// Same files the MeebCo site uses (see meebits-kit core.py):
//   https://cdn.meebco.com/meebco-site/glb/<token as 5 digits>.glb
// They use meshopt geometry and WebP textures, both handled by GLTFLoader.
// The CDN sends Access-Control-Allow-Origin: *, so browsers can load them directly.
const CDN_BASE: string = import.meta.env.VITE_MEEBITS_CDN ?? "https://cdn.meebco.com/meebco-site/glb";

export const FIRST_TOKEN = 1;
export const LAST_TOKEN = 20000;

export class MeebitError extends Error {}

export function checkToken(token: number): number {
  if (!Number.isInteger(token) || token < FIRST_TOKEN || token > LAST_TOKEN) {
    throw new MeebitError(`Meebits run from ${FIRST_TOKEN} to ${LAST_TOKEN}, so there is no Meebit ${token}`);
  }
  return token;
}

export function modelUrl(token: number): string {
  return `${CDN_BASE}/${String(checkToken(token)).padStart(5, "0")}.glb`;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

/**
 * How much graphics memory each Meebit may use. As shipped, one Meebit is 24 textures (most of them
 * 1024²): about 100 MB once on the GPU, far too much for a phone showing ten of them. Textures are
 * scaled down to `maxSize`, and with `detailMaps: false` the normal and metal/roughness maps
 * (barely visible on voxels) are dropped, leaving only the colours.
 */
export const textureBudget = { maxSize: 1024, detailMaps: true };

function shrink(tex: Texture, max: number): void {
  const img = tex.image as (CanvasImageSource & { width: number; height: number; close?: () => void }) | undefined;
  if (!img || !img.width || (img.width <= max && img.height <= max)) return;
  const k = max / Math.max(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close?.(); // free the full-size ImageBitmap
  tex.image = canvas;
  tex.needsUpdate = true;
}

function fitBudget(scene: Group): void {
  const { maxSize, detailMaps } = textureBudget;
  scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    for (const mat of ([] as MeshStandardMaterial[]).concat(mesh.material as MeshStandardMaterial)) {
      if (!detailMaps) {
        for (const key of ["normalMap", "metalnessMap", "roughnessMap", "aoMap"] as const) {
          mat[key]?.dispose();
          mat[key] = null;
        }
        mat.metalness = 0;
        mat.roughness = 0.8;
        mat.needsUpdate = true;
      }
      for (const key of ["map", "normalMap", "metalnessMap", "roughnessMap", "aoMap", "emissiveMap"] as const) {
        const tex = mat[key];
        if (tex) shrink(tex, maxSize);
      }
    }
  });
}

/** The plain grey of a dissected Meebit's skin in its textures. */
const SKIN_GREY = 114;

/**
 * Dissected Meebits have see-through skin, but the models ship it as opaque grey, hiding the anatomy
 * inside. Cut the grey out of the textures, and draw a glassy shell over what's left.
 */
function glassSkin(scene: Group): void {
  const skins: SkinnedMesh[] = [];
  scene.traverse((o) => {
    if ((o as SkinnedMesh).isSkinnedMesh && o.name.includes("dissected")) skins.push(o as SkinnedMesh);
  });
  for (const mesh of skins) {
    const mat = mesh.material as MeshStandardMaterial;
    const img = mat.map?.image as (CanvasImageSource & { width: number; height: number; close?: () => void }) | undefined;
    if (!mat.map || !img?.width) continue;
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const g = canvas.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, canvas.width, canvas.height), d = px.data;
    for (let i = 0; i < d.length; i += 4) {
      if (Math.abs(d[i] - SKIN_GREY) < 10 && Math.abs(d[i + 1] - SKIN_GREY) < 10 && Math.abs(d[i + 2] - SKIN_GREY) < 10) d[i + 3] = 0;
    }
    g.putImageData(px, 0, 0);
    img.close?.();
    mat.map.image = canvas;
    mat.map.needsUpdate = true;
    mat.alphaTest = 0.5;
    const glass = new SkinnedMesh(mesh.geometry, new MeshStandardMaterial({
      color: 0xbfe6ff, transparent: true, opacity: 0.22, roughness: 0.2, metalness: 0, depthWrite: false,
    }));
    glass.name = `${mesh.name}_glass`;
    glass.position.copy(mesh.position);
    glass.quaternion.copy(mesh.quaternion);
    glass.scale.copy(mesh.scale);
    glass.bind(mesh.skeleton, mesh.bindMatrix);
    mesh.parent!.add(glass);
  }
}

/** Download a Meebit's GLB and return its scene, in the T-pose it ships in. */
export async function fetchMeebitScene(token: number): Promise<Group> {
  const url = modelUrl(token);
  try {
    const gltf = await loader.loadAsync(url);
    fitBudget(gltf.scene);
    glassSkin(gltf.scene);
    return gltf.scene;
  } catch (e) {
    throw new MeebitError(`Could not load Meebit ${token} from ${url}: ${(e as Error).message ?? e}`);
  }
}
