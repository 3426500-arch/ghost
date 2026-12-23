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

  // Pre-parse lamp colors & tube material list for zero-allocation per-frame updates
  const lampEntries = lamps.map((lamp) => ({
    lamp,
    color: new THREE.Color(lamp.color),
    mats: tubes.get(lamp.name) ?? null,
  }));

  // Fixed pool of lights, moved to the nearest lamps (keeps shader count and frame rate stable).
  const POOL_SIZE = 6;
  const pool = Array.from({ length: POOL_SIZE }, () => {
    const light = new THREE.PointLight(0xffffff, 0, 13, 1.6);
    scene.add(light);
    return light;
  });

  let disableFlicker = initialDisableFlicker;
  let staticTubesApplied = false;

  // Mostly steady and dim; now and then a short stutter or a brief blackout (unless flicker is disabled).
  const level = (t: number, phase: number): number => {
    if (disableFlicker) return 0.85;
    const c = (t + phase * 3.1) % (7 + phase);
    if (c < 0.6) return Math.floor(c * 5) % 2 === 0 ? 0.15 : 0.9;
    if (c < 1.1 && phase > 6) return 0.03;
    return 0.85 + Math.sin(t * 2 + phase) * 0.08;
  };

  // Pre-allocated nearest-6 selection buffers (re-evaluated only when viewer moves > 0.25m)
  const nearestIndices = new Int32Array(POOL_SIZE).fill(-1);
  const nearestDists = new Float64Array(POOL_SIZE);
  let lastSelectX = Number.NaN;
  let lastSelectY = Number.NaN;
  let lastSelectZ = Number.NaN;

  const selectNearestLamps = (vx: number, vy: number, vz: number) => {
    nearestIndices.fill(-1);
    nearestDists.fill(Infinity);
    for (let i = 0; i < lampEntries.length; i++) {
      const l = lampEntries[i].lamp;
      const dx = l.x - vx;
      const dy = l.y - vy;
      const dz = l.z - vz;
      const dSq = dx * dx + dy * dy * 4 + dz * dz;
      if (dSq >= nearestDists[POOL_SIZE - 1]) continue;
      let pos = POOL_SIZE - 1;
      while (pos > 0 && dSq < nearestDists[pos - 1]) {
        nearestDists[pos] = nearestDists[pos - 1];
        nearestIndices[pos] = nearestIndices[pos - 1];
        pos--;
      }
      nearestDists[pos] = dSq;
      nearestIndices[pos] = i;
    }
    for (let i = 0; i < POOL_SIZE; i++) {
      const idx = nearestIndices[i];
      const light = pool[i];
      if (idx < 0) {
        light.intensity = 0;
        continue;
      }
      const entry = lampEntries[idx];
      light.position.set(entry.lamp.x, entry.lamp.y, entry.lamp.z);
      light.color.copy(entry.color);
      light.distance = entry.lamp.distance;
    }
  };

  const update = (time: number, viewer: THREE.Vector3) => {
    if (!disableFlicker || !staticTubesApplied) {
      for (let i = 0; i < lampEntries.length; i++) {
        const entry = lampEntries[i];
        const mats = entry.mats;
        if (mats) {
          const em = 1.4 * level(time, entry.lamp.phase);
          for (let m = 0; m < mats.length; m++) {
            mats[m].emissiveIntensity = em;
          }
        }
      }
      staticTubesApplied = disableFlicker;
    }

    const movedSq =
      Number.isNaN(lastSelectX)
        ? Infinity
        : (viewer.x - lastSelectX) ** 2 +
          (viewer.y - lastSelectY) ** 2 +
          (viewer.z - lastSelectZ) ** 2;
    if (movedSq > 0.0625) {
      lastSelectX = viewer.x;
      lastSelectY = viewer.y;
      lastSelectZ = viewer.z;
      selectNearestLamps(viewer.x, viewer.y, viewer.z);
    }

    for (let i = 0; i < POOL_SIZE; i++) {
      const idx = nearestIndices[i];
      if (idx < 0) continue;
      const lamp = lampEntries[idx].lamp;
      pool[i].intensity = lamp.intensity * level(time, lamp.phase);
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
      staticTubesApplied = false;
    },
    dispose,
  };
}
