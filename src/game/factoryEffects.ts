import * as THREE from 'three';

export interface FactoryLampDef {
  name: string;
  x: number;
  y: number;
  z: number;
  floor?: number;
  color: string;
  intensity: number;
  distance: number;
  phase: number;
}

export interface FactoryEffectsHandle {
  update: (time: number, viewer: THREE.Vector3) => void;
  setDisableFlicker: (disabled: boolean) => void;
  dispose: () => void;
}

/** Call once after factory.glb is added to the scene; call update(seconds, playerPosition) every frame. */
export function setupFactoryEffects(
  scene: THREE.Scene,
  map: THREE.Object3D,
  lamps: FactoryLampDef[],
  initialDisableFlicker = false,
): FactoryEffectsHandle {
  scene.background = new THREE.Color(0x000000);
  scene.environment = null;
  scene.fog = new THREE.Fog(0x000000, 6, 55);

  const voidMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.DoubleSide,
    fog: false,
  });
  const tubes = new Map<string, THREE.MeshStandardMaterial[]>();
  const clonedMaterials: THREE.Material[] = [];

  map.traverse((obj) => {
    // Keep roof and all structural meshes always visible
    obj.visible = true;
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.name.startsWith('Void')) {
      mesh.material = voidMat;
    }
    const lamp = lamps.find((l) => mesh.name.startsWith(l.name) || mesh.parent?.name === l.name);
    if (lamp && mesh.material && !Array.isArray(mesh.material)) {
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mesh.material = mat;
      clonedMaterials.push(mat);
      const bucket = tubes.get(lamp.name);
      if (bucket) {
        bucket.push(mat);
      } else {
        tubes.set(lamp.name, [mat]);
      }
    }
  });

  // Fixed pool of lights, moved to the nearest lamps (keeps shader count and frame rate stable).
  const pool = Array.from({ length: 6 }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 13, 1.6);
    scene.add(light);
    return light;
  });

  let disableFlicker = initialDisableFlicker;

  // Mostly steady and dim; now and then a short stutter or a brief blackout (unless flicker is disabled).
  const level = (t: number, phase: number): number => {
    if (disableFlicker) return 0.85;
    const c = (t + phase * 3.1) % (7 + phase);
    if (c < 0.6) return Math.floor(c * 5) % 2 === 0 ? 0.15 : 0.9;
    if (c < 1.1 && phase > 6) return 0.03;
    return 0.85 + Math.sin(t * 2 + phase) * 0.08;
  };

  // Pre-allocated copy for zero-allocation per-frame sorting
  const sortedLamps = lamps.slice();

  const update = (time: number, viewer: THREE.Vector3) => {
    for (let i = 0; i < lamps.length; i++) {
      const lamp = lamps[i];
      const mats = tubes.get(lamp.name);
      if (mats) {
        const em = 1.4 * level(time, lamp.phase);
        for (let m = 0; m < mats.length; m++) {
          mats[m].emissiveIntensity = em;
        }
      }
    }
    sortedLamps.sort(
      (a, b) =>
        (a.x - viewer.x) ** 2 +
        (a.y - viewer.y) ** 2 * 4 +
        (a.z - viewer.z) ** 2 -
        ((b.x - viewer.x) ** 2 + (b.y - viewer.y) ** 2 * 4 + (b.z - viewer.z) ** 2),
    );
    for (let i = 0; i < pool.length; i++) {
      const light = pool[i];
      const lamp = sortedLamps[i];
      if (!lamp) {
        light.intensity = 0;
        continue;
      }
      light.position.set(lamp.x, lamp.y, lamp.z);
      light.color.set(lamp.color);
      light.distance = lamp.distance;
      light.intensity = lamp.intensity * level(time, lamp.phase);
    }
  };

  const dispose = () => {
    for (const light of pool) {
      scene.remove(light);
    }
    voidMat.dispose();
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
    clonedMaterials.length = 0;
    tubes.clear();
  };

  return {
    update,
    setDisableFlicker: (disabled: boolean) => {
      disableFlicker = disabled;
    },
    dispose,
  };
}
