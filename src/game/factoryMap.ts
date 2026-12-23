import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import collision from '../shared/factory_collision.json';
import { setupFactoryEffects } from './factoryEffects';

export interface LoadedFactoryMap {
  map: THREE.Group;
  update: (seconds: number, playerPosition: THREE.Vector3) => void;
  setDisableFlicker: (disabled: boolean) => void;
  dispose: () => void;
}

/** Loads the factory GLB map. Returns the model, per-frame update(seconds, playerPosition), and cleanup dispose(). */
export async function loadFactoryMap(
  scene: THREE.Scene,
  url = '/models/factory.glb',
  initialDisableFlicker = false,
  isCancelled?: () => boolean,
): Promise<LoadedFactoryMap> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder); // required: the file is meshopt-compressed
  const gltf = await loader.loadAsync(url);
  const map = gltf.scene;

  const disposeSceneMeshResources = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    map.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        disposedGeos.add(mesh.geometry);
        mesh.geometry.dispose();
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (m && !disposedMats.has(m)) {
          disposedMats.add(m);
          m.dispose();
        }
      }
    });
  };

  if (isCancelled?.()) {
    disposeSceneMeshResources();
    return {
      map,
      update: () => {},
      setDisableFlicker: () => {},
      dispose: () => {},
    };
  }

  scene.add(map);

  const effects = setupFactoryEffects(scene, map, collision.lamps, initialDisableFlicker);

  // Freeze static GLB hierarchy matrices so Three.js skips redundant per-frame matrix recomputation
  map.updateMatrixWorld(true);
  map.traverse((obj) => {
    obj.matrixAutoUpdate = false;
  });

  const dispose = () => {
    effects.dispose();
    scene.remove(map);
    disposeSceneMeshResources();
  };

  return {
    map,
    update: effects.update,
    setDisableFlicker: effects.setDisableFlicker,
    dispose,
  };
}
