import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { LanternSpiritController } from './lanternSpirit';

export const SHROUD_GHOST_SCALE = 1.5;

const MODEL_URLS = ['/shroud_ghost.glb', './shroud_ghost.glb'];

let cachedGltfPromise: Promise<GLTF> | null = null;

function isGlbBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength <= 4) return false;
  return new TextDecoder().decode(buf.slice(0, 4)) === 'glTF';
}

export function loadShroudGhostGltf(): Promise<GLTF> {
  if (cachedGltfPromise) return cachedGltfPromise;

  cachedGltfPromise = (async () => {
    const loader = new GLTFLoader();
    let lastError: unknown = null;

    for (const url of MODEL_URLS) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const buf = await res.arrayBuffer();
        if (!isGlbBuffer(buf)) continue;
        return await new Promise<GLTF>((resolve, reject) => {
          loader.parse(buf, '', resolve, reject);
        });
      } catch (err) {
        lastError = err;
      }
    }

    cachedGltfPromise = null;
    throw lastError ?? new Error('Unable to load shroud_ghost.glb');
  })();

  return cachedGltfPromise;
}

/**
 * Instantiates an unmodified clone of shroud_ghost.glb scaled uniformly by 1.5x,
 * mirroring shroud_ghost_demo.html (no extra lights, no material or geometry edits).
 */
export function instantiateShroudGhost(gltf: GLTF): LanternSpiritController {
  const clonedRoot = SkeletonUtils.clone(gltf.scene);
  clonedRoot.scale.setScalar(SHROUD_GHOST_SCALE);
  return new LanternSpiritController(gltf, clonedRoot);
}
