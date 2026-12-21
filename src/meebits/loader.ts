import type { Group, Mesh, MeshStandardMaterial, Texture } from "three";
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

/** Download a Meebit's GLB and return its scene, in the T-pose it ships in. */
export async function fetchMeebitScene(token: number): Promise<Group> {
  const url = modelUrl(token);
  try {
    const gltf = await loader.loadAsync(url);
    fitBudget(gltf.scene);
    return gltf.scene;
  } catch (e) {
    throw new MeebitError(`Could not load Meebit ${token} from ${url}: ${(e as Error).message ?? e}`);
  }
}
