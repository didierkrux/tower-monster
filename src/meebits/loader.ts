import type { Group } from "three";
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

/** Download a Meebit's GLB and return its scene, in the T-pose it ships in. */
export async function fetchMeebitScene(token: number): Promise<Group> {
  const url = modelUrl(token);
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } catch (e) {
    throw new MeebitError(`Could not load Meebit ${token} from ${url}: ${(e as Error).message ?? e}`);
  }
}
