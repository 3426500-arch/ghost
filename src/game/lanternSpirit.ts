import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export type LanternSpiritClip = 'Idle' | 'Move' | 'Attack';

export interface LanternSpiritAnimInput {
  isMoving: boolean;
  isPaused: boolean;
  justAttacked: boolean;
}

/**
 * Pure animation state resolver mirroring lantern_spirit_demo.html's Wraith states.
 */
export function selectLanternSpiritClip(
  input: LanternSpiritAnimInput,
  attackTimeRemaining: number,
): LanternSpiritClip {
  if (input.justAttacked || attackTimeRemaining > 0) return 'Attack';
  if (input.isPaused) return 'Idle';
  return input.isMoving ? 'Move' : 'Idle';
}

/**
 * Controller adapted directly from lantern_spirit_demo.html's Wraith class.
 * Drives Idle / Move / Attack clips on lantern_spirit.glb without modifying its appearance.
 */
export class LanternSpiritController {
  public readonly root: THREE.Object3D;
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions: Partial<Record<LanternSpiritClip, THREE.AnimationAction>> = {};
  public current: THREE.AnimationAction | null = null;
  public state: LanternSpiritClip = 'Idle';
  public attackTime = 0;
  private disposed = false;

  constructor(gltf: GLTF, clonedRoot: THREE.Object3D) {
    this.root = clonedRoot;
    this.root.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
        o.frustumCulled = false;
      }
    });

    this.mixer = new THREE.AnimationMixer(this.root);
    for (const clip of gltf.animations) {
      if (clip.name === 'Idle' || clip.name === 'Move' || clip.name === 'Attack') {
        this.actions[clip.name] = this.mixer.clipAction(clip);
      }
    }

    const atk = this.actions.Attack;
    if (atk) {
      atk.setLoop(THREE.LoopOnce, 1);
      atk.clampWhenFinished = true;
    }

    this.play('Idle');
  }

  public play(name: LanternSpiritClip): void {
    const next = this.actions[name];
    if (!next || next === this.current) return;
    next.reset().play();
    if (this.current) {
      this.current.crossFadeTo(next, 0.2, false);
    }
    this.current = next;
    this.state = name;
  }

  public attack(): void {
    const atk = this.actions.Attack;
    if (!atk) return;
    this.current = null;
    this.mixer.stopAllAction();
    this.play('Attack');
    this.attackTime = atk.getClip().duration;
  }

  public update(dt: number, input: LanternSpiritAnimInput): void {
    if (this.disposed) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    this.mixer.update(safeDt);

    if (input.justAttacked) {
      this.attack();
      return;
    }

    if (this.attackTime > 0) {
      this.attackTime -= safeDt;
      if (this.attackTime <= 0) {
        this.attackTime = 0;
        const next = selectLanternSpiritClip({ ...input, justAttacked: false }, 0);
        this.play(next);
      }
      return;
    }

    const next = selectLanternSpiritClip(input, 0);
    this.play(next);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}

const MODEL_URLS = ['/lantern_spirit.glb', './lantern_spirit.glb'];

let cachedGltfPromise: Promise<GLTF> | null = null;

function isGlbBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength <= 4) return false;
  return new TextDecoder().decode(buf.slice(0, 4)) === 'glTF';
}

export function loadLanternSpiritGltf(): Promise<GLTF> {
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
    throw lastError ?? new Error('Unable to load lantern_spirit.glb');
  })();

  return cachedGltfPromise;
}

export const LANTERN_SPIRIT_SCALE = 1.5;

/**
 * Instantiates an unmodified clone of lantern_spirit.glb scaled uniformly by 1.5x,
 * with its head PointLight matching lantern_spirit_demo.html.
 */
export function instantiateLanternSpirit(gltf: GLTF): LanternSpiritController {
  const clonedRoot = SkeletonUtils.clone(gltf.scene);
  clonedRoot.scale.setScalar(LANTERN_SPIRIT_SCALE);
  const controller = new LanternSpiritController(gltf, clonedRoot);

  // Exact cyan lantern PointLight attached to the head bone from lantern_spirit_demo.html
  const lamp = new THREE.PointLight(0x44ccff, 6, 8, 2);
  lamp.position.set(0, 0.15, 0.25);
  const head = clonedRoot.getObjectByName('head');
  if (head) {
    head.add(lamp);
  } else {
    lamp.position.set(0, 1.55, 0.25);
    clonedRoot.add(lamp);
  }

  return controller;
}
