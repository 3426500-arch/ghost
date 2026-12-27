import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

type GhostDemoState = 'Idle' | 'Move' | 'Attack';

const MODEL_FILENAME = 'shroud_ghost.glb';
const MODEL_URLS = [`./${MODEL_FILENAME}`, `/${MODEL_FILENAME}`, `./public/${MODEL_FILENAME}`];

function isGlbBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength <= 4) return false;
  return new TextDecoder().decode(buf.slice(0, 4)) === 'glTF';
}

class DemoShroudGhost {
  public readonly root: THREE.Object3D;
  public readonly mixer: THREE.AnimationMixer;
  public readonly actions: Partial<Record<GhostDemoState, THREE.AnimationAction>> = {};
  public current: THREE.AnimationAction | null = null;
  public state: GhostDemoState = 'Idle';
  public speed = 3.2;
  public detect = 12;
  public reach = 1.4;
  public chase = true;
  public attackTime = 0;
  public cooldown = 0;
  public hit = false;
  public onCatch: () => void = () => {};

  constructor(gltf: GLTF) {
    this.root = gltf.scene;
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

  public play(name: GhostDemoState): void {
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
    this.play('Attack');
    this.attackTime = atk.getClip().duration;
    this.hit = false;
  }

  public update(dt: number, target: THREE.Vector3): void {
    this.mixer.update(dt);
    this.cooldown -= dt;
    const dx = target.x - this.root.position.x;
    const dz = target.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);
    if (this.attackTime > 0) {
      this.attackTime -= dt;
      const duration = this.actions.Attack?.getClip().duration ?? 0;
      const passed = duration - this.attackTime;
      if (!this.hit && passed > 0.55) {
        this.hit = true;
        if (dist < this.reach + 0.4) this.onCatch();
      }
      if (this.attackTime <= 0) {
        this.cooldown = 0.6;
        this.play('Idle');
      }
      return;
    }
    if (!this.chase) return;
    if (dist < this.detect) {
      const want = Math.atan2(dx, dz);
      let d = want - this.root.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.root.rotation.y += d * Math.min(1, dt * 8);
      if (dist > this.reach) {
        this.play('Move');
        const step = Math.min(this.speed * dt, dist - this.reach);
        this.root.position.x += (dx / dist) * step;
        this.root.position.z += (dz / dist) * step;
      } else if (this.cooldown <= 0) {
        this.attack();
      } else {
        this.play('Idle');
      }
    } else {
      this.play('Idle');
    }
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}

export function ShroudGhostDemoPage() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateTextRef = useRef<HTMLElement | null>(null);
  const catchMsgRef = useRef<HTMLDivElement | null>(null);
  const [needsFile, setNeedsFile] = useState(false);
  const loadFileRef = useRef<((file: File) => void) | null>(null);

  useEffect(() => {
    document.title = '鬼抓人 - 怨靈展示';
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07090d);
    scene.fog = new THREE.Fog(0x07090d, 14, 40);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 4, 10);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.2, 0);
    controls.update();

    scene.add(new THREE.HemisphereLight(0xaabbdd, 0x221a1a, 1.8));
    const key = new THREE.DirectionalLight(0xfff0e0, 2.5);
    key.position.set(3, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x66aaff, 2.0);
    rim.position.set(-4, 3, -5);
    scene.add(rim);

    const groundGeo = new THREE.CircleGeometry(20, 64);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 1 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const grid = new THREE.GridHelper(40, 40, 0x223040, 0x18202a);
    scene.add(grid);

    const playerGeo = new THREE.CapsuleGeometry(0.3, 0.9, 4, 12);
    const playerMat = new THREE.MeshStandardMaterial({ color: 0xffaa33 });
    const player = new THREE.Mesh(playerGeo, playerMat);
    player.position.set(0, 0.75, 4);
    scene.add(player);

    const keys: Record<string, boolean> = {};
    let wraith: DemoShroudGhost | null = null;
    let caught = 0;
    let disposed = false;
    let frameId = 0;
    let lastStateLabel = '';

    const setStatusText = (text: string) => {
      if (stateTextRef.current && text !== lastStateLabel) {
        lastStateLabel = text;
        stateTextRef.current.textContent = text;
      }
    };

    const setCatchVisible = (visible: boolean) => {
      if (catchMsgRef.current) {
        catchMsgRef.current.style.display = visible ? 'grid' : 'none';
      }
    };

    const onModel = (gltf: GLTF) => {
      if (disposed || wraith) return;
      const instance = new DemoShroudGhost(gltf);
      instance.root.position.set(0, 0, -4);
      instance.onCatch = () => {
        setCatchVisible(true);
        caught = 1.2;
      };
      wraith = instance;
      scene.add(instance.root);
      setNeedsFile(false);
    };

    const parseBuffer = (buf: ArrayBuffer) => {
      new GLTFLoader().parse(buf, '', onModel, (err) => {
        const message = err instanceof Error ? err.message : String(err);
        setStatusText(`載入失敗：${message}`);
      });
    };

    loadFileRef.current = async (file: File) => {
      if (!file || wraith || disposed) return;
      parseBuffer(await file.arrayBuffer());
    };

    const onDragOver = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (file) void loadFileRef.current?.(file);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      if (!wraith) return;
      if (e.code === 'KeyC') {
        wraith.chase = !wraith.chase;
        wraith.play('Idle');
      }
      const pickMap: Record<string, GhostDemoState> = {
        Digit1: 'Idle',
        Digit2: 'Move',
        Digit3: 'Attack',
      };
      const pick = pickMap[e.code];
      if (pick) {
        wraith.chase = false;
        if (pick === 'Attack') {
          wraith.current = null;
          wraith.mixer.stopAllAction();
          wraith.attack();
        } else {
          wraith.attackTime = 0;
          wraith.play(pick);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);

    (async () => {
      for (const url of MODEL_URLS) {
        if (disposed) return;
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          if (isGlbBuffer(buf)) {
            if (!disposed) parseBuffer(buf);
            return;
          }
        } catch {
          // Try next fallback URL
        }
      }
      if (!disposed) {
        setStatusText(`找不到 ${MODEL_FILENAME}，請選擇檔案或拖曳到畫面上`);
        setNeedsFile(true);
      }
    })();

    const clock = new THREE.Clock();
    const fwd = new THREE.Vector3();
    const side = new THREE.Vector3();
    const mv = new THREE.Vector3();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() > 0) fwd.normalize();
      side.crossVectors(fwd, camera.up);
      mv.set(0, 0, 0);
      if (keys.KeyW || keys.ArrowUp) mv.add(fwd);
      if (keys.KeyS || keys.ArrowDown) mv.sub(fwd);
      if (keys.KeyD || keys.ArrowRight) mv.add(side);
      if (keys.KeyA || keys.ArrowLeft) mv.sub(side);
      if (mv.lengthSq()) {
        const speed = keys.ShiftLeft || keys.ShiftRight ? 6 : 4;
        player.position.addScaledVector(mv.normalize(), speed * dt);
      }
      if (player.position.length() > 19) player.position.setLength(19);
      player.position.y = 0.75;

      if (wraith) {
        wraith.update(dt, player.position);
        setStatusText(`狀態：${wraith.state}（${wraith.chase ? '追逐中' : '預覽'}）`);
        if (caught > 0) {
          caught -= dt;
          if (caught <= 0) {
            setCatchVisible(false);
            player.position.set(0, 0.75, 4);
            wraith.root.position.set(0, 0, -6);
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    }

    frameId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
      controls.dispose();
      wraith?.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      playerGeo.dispose();
      playerMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#07090d] text-[#cfe] text-[14px] font-sans">
      <div ref={mountRef} className="w-full h-full" />
      <div className="fixed left-3 top-3 leading-[1.7] bg-black/55 px-3.5 py-2.5 rounded-lg">
        WASD / 方向鍵：移動玩家（Shift 衝刺）
        <br />
        拖曳：旋轉視角　滾輪：縮放
        <br />
        C：開關追逐　1 / 2 / 3：Idle / Move / Attack
        <br />
        <b ref={stateTextRef}>載入中…</b>
        {needsFile && (
          <div className="mt-1.5">
            <input
              type="file"
              accept=".glb"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadFileRef.current?.(file);
              }}
            />
          </div>
        )}
      </div>
      <div
        ref={catchMsgRef}
        className="fixed inset-0 hidden place-items-center text-[56px] text-[#f55] pointer-events-none select-none"
      >
        被抓到了！
      </div>
    </div>
  );
}
