import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  PLAYER_CROUCH_SPEED,
  PLAYER_SPEED_BOOST_MULT,
  PLAYER_SPRINT_SPEED,
  PLAYER_WALK_SPEED,
} from '../shared/gameSimulation';
import {
  PLAYER_RADIUS,
  generateMapObstacles,
  resolveCircleObstacles,
} from '../shared/mapGen';
import type {
  DecoyBell,
  GameMatchState,
  GhostState,
  MapItem,
  Obstacle,
  PlayerInput,
  PlayerState,
} from '../shared/types';
import {
  PLAYER_COLORS,
  buildCourtyardEnvironment,
  createActiveDecoyMesh,
  createGhostMesh,
  createItemMesh,
  createRemotePlayerMesh,
  updatePlayerLabelSprite,
  type GhostMeshRig,
  type PlayerMeshRig,
} from './models';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';

export interface EngineCallbacks {
  onSendInput: (input: PlayerInput) => void;
  onPointerLockChange: (locked: boolean) => void;
  onUseItemShortcut: (slotIndex: number) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onFootstep: (sprinting: boolean) => void;
  onProximityUpdate: (nearestDangerDist: number, anyBerserk: boolean, localX: number, localZ: number, localYaw: number) => void;
}

const EYE_HEIGHT_STAND = 1.68;
const EYE_HEIGHT_CROUCH = 1.15;
const PARTICLE_COUNT = 80;

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: THREE.Color;
}

export class ThreeGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTexturePack;
  private isSoftwareGl: boolean;
  private callbacks: EngineCallbacks;

  private envGroup: THREE.Group | null = null;
  private obstacles: Obstacle[] = [];
  private currentSeed = -1;

  private ghostRigs = new Map<string, GhostMeshRig>();
  private playerRigs = new Map<string, PlayerMeshRig>();
  private itemMeshes = new Map<string, { mesh: THREE.Group; type: string }>();
  private decoyMeshes = new Map<string, THREE.Group>();

  // Pooled InstancedMesh particles (zero GC in loop)
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  // Ambient dust motes
  private dustPoints: THREE.Points;

  // Player lantern light following camera
  private playerLanternLight: THREE.PointLight;
  private dirLight: THREE.DirectionalLight;

  // Authoritative state mirror
  private mode: 'tour' | 'playing' | 'paused' | 'gameover' = 'tour';
  private localPlayerId: string | null = null;
  private serverPlayers: PlayerState[] = [];
  private serverGhosts: GhostState[] = [];
  private serverItems: MapItem[] = [];
  private serverDecoys: DecoyBell[] = [];

  // Local player predicted state
  private localX = 0;
  private localZ = 14;
  private localYaw = 0;
  private localPitch = 0;
  private localEyeY = EYE_HEIGHT_STAND;
  private localAlive = true;
  private localSpeedBoost = false;
  private localWalkPhase = 0;
  private trauma = 0;
  private tourAngle = 0;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private isMouseDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private lastInputSend = 0;
  private lastHudNotify = 0;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Detect software WebGL (SwiftShader/llvmpipe) strictly from renderer string
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = 0x101826;
    this.scene.background = new THREE.Color(skyColor);
    this.scene.fog = new THREE.FogExp2(skyColor, 0.0155);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(74, w / h, 0.12, 220);
    this.renderer.setSize(w, h, false);

    // Studio RoomEnvironment PMREM for PBR metallic bronze/stone reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/cool contrast lighting rig (Moonlit courtyard with warm lantern core)
    const hemi = new THREE.HemisphereLight(0x6e8cb8, 0x26201a, 1.05);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xc2d8ff, 1.35);
    this.dirLight.position.set(36, 58, 28);
    this.dirLight.castShadow = !this.isSoftwareGl;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 160;
    const sd = 64;
    this.dirLight.shadow.camera.left = -sd;
    this.dirLight.shadow.camera.right = sd;
    this.dirLight.shadow.camera.top = sd;
    this.dirLight.shadow.camera.bottom = -sd;
    this.dirLight.shadow.bias = -0.0005;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    // Warm central Bell Tower beacon light
    const bellLight = new THREE.PointLight(0xf59e0b, 38, 42, 1.5);
    bellLight.position.set(0, 8.2, 0);
    this.scene.add(bellLight);

    // Player personal handheld warm lantern (follows first-person camera)
    this.playerLanternLight = new THREE.PointLight(0xffcf87, 14, 24, 1.6);
    this.playerLanternLight.position.set(0, 2, 14);
    this.scene.add(this.playerLanternLight);

    // Procedural textures
    this.textures = createProceduralTextures(this.renderer);

    // Pooled particle InstancedMesh
    const pGeo = new THREE.OctahedronGeometry(0.14, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        color: new THREE.Color(0xffffff),
      });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // Subtle moonlit floating mist motes
    const moteCount = 160;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() * 2 - 1) * 56;
      motePos[i * 3 + 1] = 0.6 + Math.random() * 9;
      motePos[i * 3 + 2] = (Math.random() * 2 - 1) * 56;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xdbeafe,
      size: 0.16,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.dustPoints);

    // Build initial preview sanctuary map for the Title Screen live flyover
    this.rebuildMap(4242, generateMapObstacles(4242));

    // Pre-warm shaders on hardware GPUs
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Render first frame immediately so the 3D scene paints at t=0ms
    this.updateTourCamera(0);
    this.renderer.render(this.scene, this.camera);

    // Start loop
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private rebuildMap(seed: number, obstacles: Obstacle[]): void {
    if (this.currentSeed === seed && this.envGroup) return;
    this.currentSeed = seed;
    this.obstacles = obstacles;

    if (this.envGroup) {
      this.scene.remove(this.envGroup);
      this.envGroup = null;
    }
    this.envGroup = buildCourtyardEnvironment(this.scene, obstacles, this.textures);
  }

  public setMode(mode: 'tour' | 'playing' | 'paused' | 'gameover'): void {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      this.isMouseDragging = false;
      this.exitPointerLock();
    }
  }

  public loadMatchState(match: GameMatchState, localPlayerId: string): void {
    this.localPlayerId = localPlayerId;
    this.rebuildMap(match.seed, match.obstacles);
    this.clearDynamicEntities();

    const me = match.players.find((p) => p.id === localPlayerId);
    if (me) {
      this.localX = me.x;
      this.localZ = me.z;
      this.localYaw = me.yaw;
      this.localPitch = 0;
      this.localAlive = me.alive;
      this.localEyeY = EYE_HEIGHT_STAND;
    }

    this.applySnapshot(match.players, match.ghosts, match.items, match.decoys);
  }

  public applySnapshot(
    players: PlayerState[],
    ghosts: GhostState[],
    items: MapItem[],
    decoys: DecoyBell[],
  ): void {
    this.serverPlayers = players;
    this.serverGhosts = ghosts;
    this.serverItems = items;
    this.serverDecoys = decoys;

    // Reconcile local player gently (snap on respawn teleport > 5m, damp minor drift)
    const me = players.find((p) => p.id === this.localPlayerId);
    if (me) {
      this.localAlive = me.alive;
      this.localSpeedBoost = me.speedBoostTimer > 0;
      const err = Math.hypot(me.x - this.localX, me.z - this.localZ);
      if (err > 5.0 || !me.alive) {
        this.localX = me.x;
        this.localZ = me.z;
      } else if (err > 0.35) {
        this.localX += (me.x - this.localX) * 0.28;
        this.localZ += (me.z - this.localZ) * 0.28;
      }
    }

    // Sync Remote Player meshes
    const activePlayerIds = new Set<string>();
    for (const p of players) {
      if (p.id === this.localPlayerId || !p.alive) continue;
      activePlayerIds.add(p.id);
      let rig = this.playerRigs.get(p.id);
      if (!rig) {
        rig = createRemotePlayerMesh(p.name, p.colorIndex, this.textures.contactShadow);
        rig.group.position.set(p.x, 0, p.z);
        this.scene.add(rig.group);
        this.playerRigs.set(p.id, rig);
      }
      updatePlayerLabelSprite(rig, p.name, p.lives, PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length]);
      rig.group.visible = p.stealthTimer <= 0;
    }
    for (const [id, rig] of this.playerRigs.entries()) {
      if (!activePlayerIds.has(id)) {
        this.scene.remove(rig.group);
        this.playerRigs.delete(id);
      }
    }

    // Sync Ghost meshes
    const activeGhostIds = new Set<string>();
    for (const g of ghosts) {
      activeGhostIds.add(g.id);
      let rig = this.ghostRigs.get(g.id);
      if (!rig) {
        rig = createGhostMesh(g.type, this.textures.contactShadow);
        rig.group.position.set(g.x, 0, g.z);
        this.scene.add(rig.group);
        this.ghostRigs.set(g.id, rig);
      }
    }
    for (const [id, rig] of this.ghostRigs.entries()) {
      if (!activeGhostIds.has(id)) {
        this.scene.remove(rig.group);
        this.ghostRigs.delete(id);
      }
    }

    // Sync Map Items
    const activeItemIds = new Set<string>();
    for (const it of items) {
      if (!it.active) continue;
      activeItemIds.add(it.id);
      const existing = this.itemMeshes.get(it.id);
      if (!existing || existing.type !== it.type) {
        if (existing) this.scene.remove(existing.mesh);
        const mesh = createItemMesh(it.type, this.textures.contactShadow);
        mesh.position.set(it.x, 0, it.z);
        this.scene.add(mesh);
        this.itemMeshes.set(it.id, { mesh, type: it.type });
      } else {
        existing.mesh.position.set(it.x, 0, it.z);
      }
    }
    for (const [id, entry] of this.itemMeshes.entries()) {
      if (!activeItemIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.itemMeshes.delete(id);
      }
    }

    // Sync Active Decoy Bells
    const activeDecoyIds = new Set<string>();
    for (const dec of decoys) {
      activeDecoyIds.add(dec.id);
      if (!this.decoyMeshes.has(dec.id)) {
        const mesh = createActiveDecoyMesh();
        mesh.position.set(dec.x, 0, dec.z);
        this.scene.add(mesh);
        this.decoyMeshes.set(dec.id, mesh);
      }
    }
    for (const [id, mesh] of this.decoyMeshes.entries()) {
      if (!activeDecoyIds.has(id)) {
        this.scene.remove(mesh);
        this.decoyMeshes.delete(id);
      }
    }
  }

  public spawnBurst(x: number, y: number, z: number, hexColor: number, count = 16): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      slot.active = true;
      slot.maxLife = 0.45 + Math.random() * 0.4;
      slot.life = slot.maxLife;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 5.0;
      slot.vx = Math.cos(a) * spd;
      slot.vy = 1.6 + Math.random() * 3.8;
      slot.vz = Math.sin(a) * spd;
      slot.color.setHex(hexColor);
    }
  }

  public addCameraTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  public requestPointerLock(): void {
    if (this.mode !== 'playing') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // Fallback drag-look works if browser blocks pointer lock
    }
  }

  public exitPointerLock(): void {
    try {
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    } catch {
      // Ignore
    }
  }

  private clearDynamicEntities(): void {
    for (const rig of this.ghostRigs.values()) this.scene.remove(rig.group);
    this.ghostRigs.clear();
    for (const rig of this.playerRigs.values()) this.scene.remove(rig.group);
    this.playerRigs.clear();
    for (const entry of this.itemMeshes.values()) this.scene.remove(entry.mesh);
    this.itemMeshes.clear();
    for (const mesh of this.decoyMeshes.values()) this.scene.remove(mesh);
    this.decoyMeshes.clear();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // Ignore typing in input boxes
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.code === 'KeyM' && !e.repeat) {
      this.callbacks.onToggleMute();
      return;
    }

    if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
      if (this.mode === 'playing' || this.mode === 'paused') {
        if (e.code === 'Escape' && this.pointerLocked) {
          // Browser unlocks pointer on Escape; let pointerlockchange or second Escape open pause
          return;
        }
        this.callbacks.onTogglePause();
        return;
      }
    }

    if (this.mode !== 'playing') return;

    if (!e.repeat) {
      if (e.code === 'Digit1' || e.code === 'KeyE') this.callbacks.onUseItemShortcut(0);
      else if (e.code === 'Digit2') this.callbacks.onUseItemShortcut(1);
      else if (e.code === 'Digit3') this.callbacks.onUseItemShortcut(2);
    }

    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'ShiftLeft' ||
      e.code === 'ShiftRight' ||
      e.code === 'KeyC' ||
      e.code === 'ControlLeft'
    ) {
      this.keys.add(e.code);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    if (this.pointerLocked) {
      const sens = 0.0023;
      this.localYaw -= e.movementX * sens;
      this.localPitch = THREE.MathUtils.clamp(
        this.localPitch - e.movementY * sens,
        -Math.PI * 0.44,
        Math.PI * 0.44,
      );
    } else if (this.isMouseDragging) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sens = 0.0042;
      this.localYaw -= dx * sens;
      this.localPitch = THREE.MathUtils.clamp(
        this.localPitch - dy * sens,
        -Math.PI * 0.44,
        Math.PI * 0.44,
      );
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    if (!this.pointerLocked) {
      this.isMouseDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.requestPointerLock();
    }
  };

  private onMouseUp = () => {
    this.isMouseDragging = false;
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.isMouseDragging = false;
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.mode === 'tour') {
      this.updateTourCamera(dt);
    } else if (this.mode === 'playing') {
      this.updatePlaying(dt, now);
    }

    this.updateSceneVisuals(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updateTourCamera(dt: number): void {
    this.tourAngle += dt * 0.14;
    const radius = 34;
    const camX = Math.cos(this.tourAngle) * radius;
    const camZ = Math.sin(this.tourAngle) * radius;
    const camY = 14.5 + Math.sin(this.tourAngle * 2) * 2.2;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, 5.2, 0);
    this.playerLanternLight.position.set(camX * 0.4, 7, camZ * 0.4);
  }

  private updatePlaying(dt: number, now: number): void {
    // Allow keyboard ArrowLeft / ArrowRight camera turning as accessibility/trackpad fallback
    const turnSpeed = 2.0;
    if (this.keys.has('ArrowLeft')) this.localYaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.localYaw -= turnSpeed * dt;

    const fwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const right = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const crouch = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const sprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !crouch;

    if (this.localAlive) {
      const mag = Math.hypot(fwd, right);
      let speed = PLAYER_WALK_SPEED;
      if (crouch) speed = PLAYER_CROUCH_SPEED;
      else if (sprint) speed = PLAYER_SPRINT_SPEED;
      if (this.localSpeedBoost) speed *= PLAYER_SPEED_BOOST_MULT;

      if (mag > 0.05) {
        const nf = fwd / mag;
        const nr = right / mag;
        const sinY = Math.sin(this.localYaw);
        const cosY = Math.cos(this.localYaw);
        const vx = (-sinY * nf + cosY * nr) * speed;
        const vz = (-cosY * nf - sinY * nr) * speed;
        const res = resolveCircleObstacles(
          this.localX + vx * dt,
          this.localZ + vz * dt,
          PLAYER_RADIUS,
          this.obstacles,
          false,
        );
        const moved = Math.hypot(res.x - this.localX, res.z - this.localZ);
        this.localX = res.x;
        this.localZ = res.z;
        this.localWalkPhase += moved * 2.1;
        if (moved > 0.01 && !crouch) {
          this.callbacks.onFootstep(sprint);
        }
      }

      const targetEyeY = crouch ? EYE_HEIGHT_CROUCH : EYE_HEIGHT_STAND;
      this.localEyeY = THREE.MathUtils.damp(this.localEyeY, targetEyeY, 10, dt);

      // Subtle dynamic FOV boost when sprinting or speed talisman active
      const targetFov = this.localSpeedBoost ? 84 : sprint && mag > 0.05 ? 79 : 74;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
        this.camera.updateProjectionMatrix();
      }

      // First-person camera with distance-synced subtle head-bob & decaying trauma shake
      const bobY = mag > 0.05 ? Math.sin(this.localWalkPhase) * (crouch ? 0.025 : 0.055) : 0;
      const shake = this.trauma * this.trauma;
      const shakeYaw = (Math.random() * 2 - 1) * 0.06 * shake;
      const shakePitch = (Math.random() * 2 - 1) * 0.06 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);

      this.camera.position.set(this.localX, this.localEyeY + bobY, this.localZ);
      this._euler.set(this.localPitch + shakePitch, this.localYaw + shakeYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(this._euler);
      this.playerLanternLight.position.set(this.localX, this.localEyeY + 0.3, this.localZ);
    } else {
      // Spectator mode: smoothly orbit above a surviving teammate (or Bell Tower)
      const aliveMate = this.serverPlayers.find((p) => p.alive);
      const tx = aliveMate ? aliveMate.x : 0;
      const tz = aliveMate ? aliveMate.z : 0;
      this.tourAngle += dt * 0.35;
      const sx = tx + Math.cos(this.tourAngle) * 10;
      const sz = tz + Math.sin(this.tourAngle) * 10;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, sx, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 7.5, 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, sz, 4, dt);
      this.camera.lookAt(tx, 1.4, tz);
    }

    // Throttle input packets to 20Hz
    if (now - this.lastInputSend >= 48) {
      this.lastInputSend = now;
      this.callbacks.onSendInput({
        moveForward: fwd,
        moveRight: right,
        yaw: this.localYaw,
        pitch: this.localPitch,
        sprint,
        crouch,
      });
    }

    // Throttled proximity & local pose notification to HUD (10Hz)
    if (now - this.lastHudNotify >= 100) {
      this.lastHudNotify = now;
      let nearestDanger = 999;
      let anyBerserk = false;
      for (const g of this.serverGhosts) {
        if (g.type === 'C' && g.berserk) anyBerserk = true;
        const canHurt = g.catchCooldown <= 0 && g.stunTimer <= 0 && (g.type !== 'C' || g.berserk);
        if (canHurt) {
          const d = Math.hypot(g.x - this.localX, g.z - this.localZ);
          if (d < nearestDanger) nearestDanger = d;
        }
      }
      this.callbacks.onProximityUpdate(nearestDanger, anyBerserk, this.localX, this.localZ, this.localYaw);
    }
  }

  private updateSceneVisuals(dt: number, elapsedSec: number): void {
    const smoothK = 12;

    // Interpolate Remote Players
    for (const p of this.serverPlayers) {
      const rig = this.playerRigs.get(p.id);
      if (!rig) continue;
      rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, p.x, smoothK, dt);
      rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, p.z, smoothK, dt);
      rig.group.rotation.y = p.yaw;
      rig.lanternGlow.position.y = 1.12 + Math.sin(elapsedSec * 4 + p.colorIndex) * 0.05;
    }

    // Interpolate & animate Ghosts (A, B, C)
    for (const g of this.serverGhosts) {
      const rig = this.ghostRigs.get(g.id);
      if (!rig) continue;
      rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, g.x, smoothK, dt);
      rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, g.z, smoothK, dt);
      rig.group.rotation.y = g.yaw;

      const isPaused = g.catchCooldown > 0 || g.stunTimer > 0;
      const floatY = isPaused ? -0.18 : Math.sin(elapsedSec * 3.4 + g.x) * 0.16;
      rig.bodyMesh.position.y = floatY;

      // Cooldown / stun ground halo
      const haloMat = rig.cooldownHalo.material as THREE.MeshBasicMaterial;
      if (g.catchCooldown > 0) {
        haloMat.color.setHex(0xfacc15); // amber 5s catch pause ring
        haloMat.opacity = 0.72;
        rig.cooldownHalo.rotation.z += dt * 1.4;
      } else if (g.stunTimer > 0) {
        haloMat.color.setHex(0xc084fc); // violet flash stun ring
        haloMat.opacity = 0.85;
        rig.cooldownHalo.rotation.z -= dt * 3.2;
      } else {
        haloMat.opacity = 0;
      }

      // Ghost A: acoustic rings expand & pulse when actively chasing footsteps
      if (rig.type === 'A' && rig.ringA && rig.ringB) {
        const active = g.state === 'chasing';
        const pulse = active ? 1 + ((elapsedSec * 2.2) % 1) * 0.9 : 0.85 + Math.sin(elapsedSec * 2) * 0.05;
        rig.ringA.scale.setScalar(pulse);
        rig.ringB.scale.setScalar(active ? 1 + (((elapsedSec * 2.2) + 0.5) % 1) * 0.9 : 0.9);
        (rig.ringA.material as THREE.MeshBasicMaterial).opacity = active ? 0.75 : 0.22;
        (rig.ringB.material as THREE.MeshBasicMaterial).opacity = active ? 0.55 : 0.14;
      }

      // Ghost B: gaze cone brightens crimson when locking sight on a player
      if (rig.type === 'B' && rig.gazeCone) {
        const coneMat = rig.gazeCone.material as THREE.MeshBasicMaterial;
        const chasing = g.state === 'chasing';
        coneMat.opacity = isPaused ? 0.03 : chasing ? 0.28 : 0.11;
        coneMat.color.setHex(chasing ? 0xff2244 : 0xe05263);
      }

      // Ghost C: ethereal translucent teal -> burning solid crimson-orange horned demon in Berserk!
      if (rig.type === 'C') {
        const bodyMat = rig.bodyMesh.material as THREE.MeshStandardMaterial;
        const coreMat = rig.coreMesh.material as THREE.MeshStandardMaterial;
        if (g.berserk) {
          bodyMat.color.setHex(0xdc2626);
          bodyMat.emissive.setHex(0xff3b00);
          bodyMat.emissiveIntensity = 1.65;
          bodyMat.opacity = 0.95;
          coreMat.color.setHex(0xfef08a);
          coreMat.emissive.setHex(0xff5500);
          if (rig.berserkHorns) rig.berserkHorns.visible = true;
          rig.coreMesh.rotation.y += dt * 7;
        } else {
          bodyMat.color.setHex(0x5eead4);
          bodyMat.emissive.setHex(0x0d9488);
          bodyMat.emissiveIntensity = 0.9;
          bodyMat.opacity = 0.48;
          coreMat.color.setHex(0x99f6e4);
          coreMat.emissive.setHex(0x2dd4bf);
          if (rig.berserkHorns) rig.berserkHorns.visible = false;
          rig.coreMesh.rotation.y += dt * 1.4;
        }
      }
    }

    // Animate floating items
    for (const entry of this.itemMeshes.values()) {
      const bob = entry.mesh.getObjectByName('bob');
      if (bob) {
        bob.rotation.y += dt * 1.8;
        bob.position.y = 0.95 + Math.sin(elapsedSec * 3.0 + entry.mesh.position.x) * 0.16;
      }
    }

    // Animate active Decoy Bells sound waves
    for (const dec of this.decoyMeshes.values()) {
      const wave = dec.getObjectByName('wave') as THREE.Mesh | undefined;
      if (wave) {
        const s = 1 + ((elapsedSec * 2.5) % 1) * 3.2;
        wave.scale.setScalar(s);
        (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - ((elapsedSec * 2.5) % 1) * 0.8);
      }
    }

    // Update pooled particles
    let anyParticleUpdated = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyParticleUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.set(0, 0, 0);
      } else {
        p.vy -= 7.5 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.08, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const frac = p.life / p.maxLife;
        this._dummy.position.set(p.x, p.y, p.z);
        this._dummy.scale.setScalar(frac * 1.15);
        this._dummy.rotation.set(elapsedSec * 4, elapsedSec * 3, 0);
      }
      this._dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this._dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyParticleUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Subtle mist rotation
    this.dustPoints.rotation.y = elapsedSec * 0.015;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.exitPointerLock();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
