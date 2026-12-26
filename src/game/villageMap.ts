import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { createFlowingWater } from './villageWater';
import type { MapEnvironmentHandle } from './models';

/** 永夜屠村地圖：載入 village.glb、燈籠、流水與三道村門 */
export function buildNightVillage(scene: THREE.Scene, url = '/models/village.glb'): MapEnvironmentHandle {
  const group = new THREE.Group();
  group.name = 'night_village';
  scene.add(group);

  const water = createFlowingWater(group);
  const lamps: THREE.Vector3[] = [];
  const doors: Array<{ obj: THREE.Object3D; base: number; dir: number }> = [];
  const pool = Array.from({ length: 6 }, () => {
    const light = new THREE.PointLight(0xff6a22, 0, 22, 1.8);
    group.add(light);
    return light;
  });

  let disposed = false;
  let open = false;
  let flickerOff = false;
  let last = performance.now();
  let model: THREE.Group | null = null;

  const free = (root: THREE.Object3D) => {
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        (m as THREE.MeshStandardMaterial).map?.dispose();
        (m as THREE.MeshStandardMaterial).normalMap?.dispose();
        m.dispose();
      }
    });
  };

  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  new GLTFLoader().setDRACOLoader(draco).load(
    url,
    (gltf) => {
      draco.dispose();
      if (disposed) return free(gltf.scene);
      model = gltf.scene;
      model.updateMatrixWorld(true);
      const hidden: THREE.Object3D[] = [];
      model.traverse((o) => {
        if (o.name.startsWith('COL_')) hidden.push(o);
        if (o.name.startsWith('LIGHT_')) lamps.push(o.getWorldPosition(new THREE.Vector3()));
        const door = o.name.match(/^Gate.+_Door_([LR])$/);
        if (door) doors.push({ obj: o, base: o.rotation.y, dir: door[1] === 'L' ? 1 : -1 });
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          const decal = o.name.startsWith('Decals') || Boolean(o.parent?.name.startsWith('Decals'));
          mesh.receiveShadow = true;
          mesh.castShadow = !decal && !o.name.startsWith('Terrain');
          if (decal) {
            const m = mesh.material as THREE.Material;
            m.depthWrite = false;
            m.polygonOffset = true;
            m.polygonOffsetFactor = -2;
          }
        }
      });
      // 碰撞由 village_layout.json 處理，模型內的碰撞體不需要
      hidden.forEach((o) => {
        o.removeFromParent();
        free(o);
      });
      createFlowingWater(new THREE.Group(), model).dispose(); // 隱藏模型內的靜態溪水
      group.add(model);
    },
    undefined,
    (err) => console.error('古村地圖載入失敗', err),
  );

  return {
    group,
    update: (_seconds, player) => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      water.update(dt);
      for (const d of doors) {
        const goal = d.base + (open ? d.dir * 1.75 : 0);
        d.obj.rotation.y += (goal - d.obj.rotation.y) * Math.min(1, dt * 1.2);
      }
      lamps.sort((a, b) => a.distanceToSquared(player) - b.distanceToSquared(player));
      const t = now / 1000;
      pool.forEach((light, i) => {
        const p = lamps[i];
        if (!p) return;
        light.position.copy(p);
        light.intensity = flickerOff ? 36 : 36 + Math.sin(t * 9 + p.x) * 6 + Math.sin(t * 23 + p.z) * 4;
      });
    },
    setDisableFlicker: (disabled) => {
      flickerOff = disabled;
    },
    setExitsOpen: (value) => {
      open = value;
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      water.dispose();
      if (model) free(model);
      scene.remove(group);
    },
  };
}
