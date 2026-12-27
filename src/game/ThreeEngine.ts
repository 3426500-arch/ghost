import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BREACH_SEAL_RADIUS,
  FIXED_SIM_DT,
  INTERACT_RADIUS,
  PHOTO_HALF_FOV,
  PHOTO_RANGE,
  stepSingleGhostMotion,
  stepSinglePlayerMotion,
} from '../shared/gameSimulation';
import {
  buildEffectiveObstacles,
  generateMapInteractables,
  generateMapObstacles,
  getFloorIndex,
  getFloorSurfaceY,
  hasLineOfSight,
} from '../shared/mapGen';
import type {
  DecoyBell,
  DroppedRemnant,
  EscapeRift,
  GameMatchState,
  GhostState,
  GhostType,
  InteractableKind,
  InteractableProp,
  InteractableStateSync,
  MaliceBreach,
  MapId,
  MapItem,
  MistCloud,
  Obstacle,
  PlayerInput,
  PlayerState,
  TrapHazard,
} from '../shared/types';
import {
  PLAYER_COLORS,
  buildMapEnvironment,
  createActiveDecoyMesh,
  createActiveTrapMesh,
  createDroppedRemnantMesh,
  createEscapeRiftMesh,
  createGhostMesh,
  createInteractableMesh,
  createItemMesh,
  createMaliceBreachMesh,
  createMistCloudMesh,
  createRemotePlayerMesh,
  updatePlayerLabelSprite,
  type GhostMeshRig,
  type InteractableMeshRig,
  type MapEnvironmentHandle,
  type PlayerMeshRig,
} from './models';
import { loadBrideGhostGltf } from './brideGhost';
import { loadLanternSpiritGltf } from './lanternSpirit';
import { loadShroudGhostGltf } from './shroudGhost';
import { loadWraithGltf } from './wraith';
import { createProceduralTextures, type ProceduralTexturePack } from './textures';

export interface NearbyInteractableInfo {
  kind: InteractableKind;
  ready: boolean;
  cooldown: number;
  activeTimer: number;
}

export interface NearbyBreachInfo {
  id: string;
  sealed: boolean;
  dist: number;
  floor: number;
}

export interface AimedGhostInfo {
  id: string;
  type: GhostType;
  photographed: boolean;
  dist: number;
}

export interface EngineCallbacks {
  onSendInput: (input: PlayerInput) => number;
  onInteract: () => void;
  onPhotograph?: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onUseItemShortcut: (slotIndex: number) => void;
  onDropItemShortcut: (slotIndex: number) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleDevPanel?: () => void;
  onToggleThirdPerson?: () => void;
  onFootstep: (sprinting: boolean) => void;
  onProximityUpdate: (
    nearestDangerDist: number,
    anyBerserk: boolean,
    localX: number,
    localY: number,
    localZ: number,
    localYaw: number,
    nearbyInteractable: NearbyInteractableInfo | null,
    nearbyBreach?: NearbyBreachInfo | null,
    aimedGhost?: AimedGhostInfo | null,
  ) => void;
  onAudioSpatialUpdate?: (
    localX: number,
    localZ: number,
    localYaw: number,
    ghosts: GhostState[],
    isLocalGhost: boolean,
  ) => void;
}

const EYE_HEIGHT_STAND = 1.68;
const EYE_HEIGHT_CROUCH = 1.15;
const THIRD_PERSON_DIST_SURVIVOR = 4.2;
const THIRD_PERSON_DIST_GHOST = 5.2;
const NAMEPLATE_FULL_DIST = 6.0;
const NAMEPLATE_FADE_END_DIST = 18.0;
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

  private envHandle: MapEnvironmentHandle | null = null;
  private envGroup: THREE.Group | null = null;
  private disableLightFlicker = false;
  private obstacles: Obstacle[] = [];
  private cachedEffectiveObstacles: Obstacle[] = [];
  private cachedEffectiveBase: Obstacle[] | null = null;
  private cachedBarricadeSig = '';
  private currentSeed = -1;
  private currentMapId: MapId = 'factory';

  private ghostRigs = new Map<string, GhostMeshRig>();
  private ghostAnimState = new Map<string, { prevX: number; prevZ: number; prevCatchCd: number }>();
  private playerRigs = new Map<string, PlayerMeshRig>();
  private interactableRigs = new Map<string, InteractableMeshRig>();
  private remoteMotion = new Map<string, { prevX: number; prevZ: number; stride: number }>();
  private itemMeshes = new Map<string, { mesh: THREE.Group; type: string; bob: THREE.Object3D | null }>();
  private decoyMeshes = new Map<string, { mesh: THREE.Group; wave: THREE.Mesh | null }>();
  private trapMeshes = new Map<string, { mesh: THREE.Group; sigil: THREE.Object3D | null }>();
  private mistMeshes = new Map<string, { mesh: THREE.Group; dome: THREE.Object3D | null }>();
  private breachMeshes = new Map<
    string,
    {
      mesh: THREE.Group;
      core: THREE.Mesh | null;
      ring: THREE.Mesh | null;
      pillar: THREE.Mesh | null;
      shards: THREE.Group | null;
    }
  >();
  private remnantMeshes = new Map<
    string,
    { mesh: THREE.Group; orb: THREE.Object3D | null; halo: THREE.Object3D | null }
  >();
  private escapeRiftMesh: THREE.Group | null = null;
  private escapeRiftParts: {
    portalRing: THREE.Object3D | null;
    innerRing: THREE.Object3D | null;
    vortex: THREE.Object3D | null;
  } | null = null;
  private wispGroup: THREE.Object3D | null = null;
  private readonly _activeIds = new Set<string>();

  // Pooled InstancedMesh particles (zero GC in loop)
  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _lookDir = new THREE.Vector3();
  private readonly _viewerPos = new THREE.Vector3();
  private readonly _tpQuat = new THREE.Quaternion();
  private readonly _tpOffset = new THREE.Vector3();
  private readonly _tpPivot = new THREE.Vector3();

  // Third-person developer camera & local avatar rigs
  private thirdPersonMode = false;
  private localPlayerRig: PlayerMeshRig | null = null;
  private localGhostRig: GhostMeshRig | null = null;
  private localGhostRigType: GhostType | null = null;
  private localPlayerName = '';
  private localPlayerColorIndex = 0;
  private localPlayerLives = 2;
  private localStride = 0;
  private localGhostAnimState = { prevX: 0, prevZ: 0, prevCatchCd: 0 };

  // Ambient dust motes
  private dustPoints: THREE.Points;

  // Atmospheric darkness, handheld lantern & ghost vision rig
  private roomEnvTexture: THREE.Texture;
  private fog: THREE.FogExp2;
  private factoryFog: THREE.Fog;
  private factoryAmbientLight: THREE.AmbientLight;
  private hemiLight: THREE.HemisphereLight;
  private bellLight: THREE.PointLight;
  private playerLanternLight: THREE.PointLight;
  private playerFlashlight: THREE.SpotLight;
  private playerFlashlightTarget: THREE.Object3D;
  private dirLight: THREE.DirectionalLight;

  // First-person left-hand lantern viewmodel (rendered in second pass so it never clips walls)
  private viewmodelScene: THREE.Scene;
  private viewmodelCamera: THREE.PerspectiveCamera;
  private lanternRoot: THREE.Group;
  private lanternBodyPivot: THREE.Group;
  private lanternFlameCore!: THREE.Mesh;
  private lanternFlameInner!: THREE.Mesh;
  private lanternGlassMat!: THREE.MeshStandardMaterial;
  private lanternFlameMat!: THREE.MeshBasicMaterial;
  private lanternVmLight!: THREE.PointLight;
  private lanternGeometries: THREE.BufferGeometry[] = [];
  private lanternMaterials: THREE.Material[] = [];
  private lanternFactor = 1.0;
  private lanternTargetFactor = 1.0;
  private lanternNextDipAt = 4.2;
  private lanternDipUntil = 0;
  private lanternSwayX = 0;
  private lanternSwayY = 0;
  private lanternLastYaw = 0;
  private lanternLastPitch = 0;
  private _vmHasPrevAngles = false;

  // Authoritative state mirror
  private mode: 'tour' | 'playing' | 'paused' | 'gameover' = 'tour';
  private localPlayerId: string | null = null;
  private serverPlayers: PlayerState[] = [];
  private serverGhosts: GhostState[] = [];
  private serverItems: MapItem[] = [];
  private serverDecoys: DecoyBell[] = [];
  private serverTraps: TrapHazard[] = [];
  private serverMistClouds: MistCloud[] = [];
  private serverInteractables: InteractableProp[] = [];
  private serverBreaches: MaliceBreach[] = [];
  private serverDroppedRemnants: DroppedRemnant[] = [];
  private serverEscapeRift: EscapeRift | null = null;

  // Fixed-step client prediction & sequence reconciliation state
  private simAccumulator = 0;
  private prevSimX = 0;
  private prevSimY = 0;
  private prevSimZ = 14;
  private currSimX = 0;
  private currSimY = 0;
  private currSimZ = 14;
  private jumpQueued = false;
  private photoFlashTimer = 0;
  private visualOffsetX = 0;
  private visualOffsetZ = 0;
  private lastTeleportSeq = 0;
  private localMotion = {
    x: 0,
    y: 0,
    z: 14,
    vy: 0,
    yaw: 0,
    pitch: 0,
    stamina: 100,
    staminaExhausted: false,
    staminaIdleTimer: 0,
    speedBoostTimer: 0,
    slowTimer: 0,
    stealthTimer: 0,
    cursedTimer: 0,
    isMoving: false,
    isSprinting: false,
    isCrouching: false,
    makingNoise: false,
    devFlyMode: false,
    devSuperSpeed: false,
  };
  private pendingInputs: Array<{
    seq: number;
    input: PlayerInput;
    x: number;
    y: number;
    z: number;
  }> = [];

  // Local rendered pose & effects
  private localIsGhost = false;
  private localGhostType: GhostType | null = null;
  private localGhostMotion = {
    type: 'A' as GhostType,
    x: 0,
    y: 0,
    vy: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    berserk: false,
    catchCooldown: 0,
    stunTimer: 0,
    slowTimer: 0,
    state: 'listening' as GhostState['state'],
  };
  private localX = 0;
  private localY = 0;
  private localZ = 14;
  private localYaw = 0;
  private localPitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private localEyeY = EYE_HEIGHT_STAND;
  private localAlive = true;
  private localSpeedBoost = false;
  private localSlow = false;
  private localNearestDanger = 999;
  private localAnyBerserk = false;
  private localWalkPhase = 0;
  private trauma = 0;
  private tourAngle = 0;

  // Input state
  private keys = new Set<string>();
  private crouchToggled = false;
  private pointerLocked = false;
  private pointerLockChangedAt = 0;
  private pointerLockExitedAt = 0;
  private isMouseDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private lastHudNotify = 0;

  // Loop management
  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private renderingPaused = false;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    // Preload GLB ghost models so Ghost A, B, C & P appear immediately when spawned
    void loadBrideGhostGltf().catch(() => {});
    void loadLanternSpiritGltf().catch(() => {});
    void loadWraithGltf().catch(() => {});
    void loadShroudGhostGltf().catch(() => {});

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
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'game-canvas');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = 0x05070c;
    this.scene.background = new THREE.Color(skyColor);
    this.fog = new THREE.FogExp2(skyColor, 0.044);
    this.factoryFog = new THREE.Fog(0x000000, 6, 55);
    this.scene.fog = this.fog;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(74, w / h, 0.12, 420);
    this.renderer.setSize(w, h, false);

    // Studio RoomEnvironment PMREM (used for ancient_village; disabled on factory)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.roomEnvTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.roomEnvTexture;
    this.scene.environmentIntensity = 0.2;
    pmrem.dispose();

    // Very weak ambient light reserved exclusively for factory (no sky/sun/environment reflection)
    this.factoryAmbientLight = new THREE.AmbientLight(0xffffff, 0.08);
    this.factoryAmbientLight.visible = false;
    this.scene.add(this.factoryAmbientLight);

    // Dark oppressive midnight lighting rig (ancient_village)
    this.hemiLight = new THREE.HemisphereLight(0x283852, 0x0d0b0a, 0.16);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0x6b86b3, 0.24);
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

    // Dim flickering central Bell Tower beacon light (ancient_village)
    this.bellLight = new THREE.PointLight(0xd97706, 15, 22, 1.7);
    this.bellLight.position.set(0, 8.2, 0);
    this.scene.add(this.bellLight);

    this.renderer.autoClear = false;
    // Handheld omnidirectional warm lantern centered on player with physical outward decay
    this.playerLanternLight = new THREE.PointLight(0xffc980, 74, 52, 1.65);
    this.playerLanternLight.position.set(0, 2, 14);
    this.scene.add(this.playerLanternLight);

    this.playerFlashlightTarget = new THREE.Object3D();
    this.playerFlashlightTarget.position.set(0, 1.5, 0);
    this.scene.add(this.playerFlashlightTarget);

    this.playerFlashlight = new THREE.SpotLight(0xffe9c4, 0, 24, Math.PI / 5.4, 0.65, 1.55);
    this.playerFlashlight.position.set(0, 2, 14);
    this.playerFlashlight.target = this.playerFlashlightTarget;
    this.scene.add(this.playerFlashlight);

    // Build first-person left-hand handheld lantern viewmodel scene
    this.viewmodelScene = new THREE.Scene();
    this.viewmodelCamera = new THREE.PerspectiveCamera(58, w / h, 0.05, 12);
    this.lanternRoot = new THREE.Group();
    this.lanternBodyPivot = new THREE.Group();
    this.buildLanternViewmodel();
    this.viewmodelScene.add(this.lanternRoot);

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

    // Build initial preview map for the Title Screen live flyover
    this.rebuildMap(4242, 'factory', generateMapObstacles(4242, 'factory'), generateMapInteractables(4242, 'factory'));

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
    this.renderFrame();

    // Start loop
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private applyMapAtmosphere(mapId: MapId): void {
    if (mapId === 'ancient_village') {
      const sky = 0x070c14;
      this.scene.background = new THREE.Color(sky);
      this.fog.color.setHex(sky);
      this.fog.density = 0.028;
      this.scene.fog = this.fog;
      this.scene.environment = this.roomEnvTexture;
      this.scene.environmentIntensity = 0.24;
      this.factoryAmbientLight.visible = false;
      this.hemiLight.visible = true;
      this.hemiLight.color.setHex(0x4b688f);
      this.hemiLight.groundColor.setHex(0x16120e);
      this.hemiLight.intensity = 0.54;
      this.dirLight.visible = true;
      this.dirLight.castShadow = !this.isSoftwareGl;
      this.renderer.shadowMap.enabled = !this.isSoftwareGl;
      this.dirLight.color.setHex(0x8fa9cc);
      this.dirLight.intensity = 0.68;
      this.dirLight.position.set(-36, 78, -72);
      this.bellLight.visible = true;
      this.bellLight.color.setHex(0xd97706);
      this.bellLight.position.set(0, 5.2, 12);
      this.bellLight.distance = 26;
      this.dustPoints.visible = true;
    } else {
      // Factory: remove sky, sunlight, hemisphere light, bell light, and environment reflection; keep only very weak ambient light
      this.scene.background = new THREE.Color(0x000000);
      this.scene.environment = null;
      this.scene.environmentIntensity = 0;
      this.scene.fog = this.factoryFog;
      this.hemiLight.intensity = 0;
      this.hemiLight.visible = false;
      this.dirLight.intensity = 0;
      this.dirLight.visible = false;
      this.dirLight.castShadow = false;
      this.renderer.shadowMap.enabled = false;
      this.bellLight.intensity = 0;
      this.bellLight.visible = false;
      this.factoryAmbientLight.visible = true;
      this.factoryAmbientLight.intensity = 0.08;
      this.dustPoints.visible = false;
    }
  }

  private buildLanternViewmodel(): void {
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.lanternGeometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.lanternMaterials.push(m);
      return m;
    };

    // Soft ambient + cool moonlight rim + warm core light inside viewmodel scene
    const vmAmb = new THREE.AmbientLight(0x4d5d73, 0.72);
    this.viewmodelScene.add(vmAmb);
    const vmRim = new THREE.DirectionalLight(0x7d99c2, 0.65);
    vmRim.position.set(-1.6, 1.8, 1.2);
    this.viewmodelScene.add(vmRim);

    const brassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb0894c,
        metalness: 0.78,
        roughness: 0.34,
      }),
    );
    const darkIronMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        metalness: 0.68,
        roughness: 0.48,
      }),
    );
    const sleeveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x23262e,
        metalness: 0.05,
        roughness: 0.9,
      }),
    );
    const cuffMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b3530,
        metalness: 0.08,
        roughness: 0.85,
      }),
    );
    const gloveMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1918,
        metalness: 0.08,
        roughness: 0.72,
      }),
    );
    this.lanternGlassMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffd594,
        emissive: 0xff9f38,
        emissiveIntensity: 1.55,
        roughness: 0.16,
        metalness: 0.05,
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.lanternFlameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
      }),
    );
    const flameOuterMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff9d2e,
        transparent: true,
        opacity: 0.86,
      }),
    );

    // Position the lantern rig on the right edge of the first-person viewport
    this.lanternRoot.position.set(0.56, -0.42, -0.92);
    this.lanternRoot.rotation.set(0.05, -0.24, 0.04);

    // Right forearm coat sleeve entering from bottom-right
    const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.072, 0.095, 0.56, 12)), sleeveMat);
    sleeve.position.set(0.18, -0.14, 0.14);
    sleeve.rotation.set(0.55, -0.22, 0.98);
    this.lanternRoot.add(sleeve);

    const cuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.078, 0.076, 0.055, 12)), cuffMat);
    cuff.position.set(0.02, 0.01, 0.05);
    cuff.rotation.set(0.55, -0.22, 0.98);
    this.lanternRoot.add(cuff);

    // Gloved hand gripping the lantern bail handle
    const palm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.09)), gloveMat);
    palm.position.set(-0.03, 0.055, 0.0);
    palm.rotation.set(0.1, -0.15, 0.18);
    this.lanternRoot.add(palm);

    const gripBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 10)), brassMat);
    gripBar.rotation.z = Math.PI * 0.5;
    gripBar.position.set(-0.025, 0.055, 0.0);
    this.lanternRoot.add(gripBar);

    // Swinging lantern body hangs directly beneath the gloved grip pivot
    this.lanternBodyPivot.position.set(-0.025, 0.048, 0.0);
    this.lanternRoot.add(this.lanternBodyPivot);

    // Bail wire handle arc
    const bail = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.115, 0.0085, 8, 20, Math.PI)),
      darkIronMat,
    );
    bail.position.set(0, -0.105, 0);
    this.lanternBodyPivot.add(bail);

    // Top hanging loop & vented chimney cap
    const topRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.024, 0.006, 8, 14)), brassMat);
    topRing.position.set(0, -0.095, 0);
    topRing.rotation.y = Math.PI * 0.5;
    this.lanternBodyPivot.add(topRing);

    const chimney = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.068, 0.095, 12)), darkIronMat);
    chimney.position.set(0, -0.155, 0);
    this.lanternBodyPivot.add(chimney);

    const hood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.145, 0.068, 14)), brassMat);
    hood.position.set(0, -0.215, 0);
    this.lanternBodyPivot.add(hood);

    const capRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.132, 0.136, 0.02, 14)), darkIronMat);
    capRim.position.set(0, -0.252, 0);
    this.lanternBodyPivot.add(capRim);

    // Amber glowing glass globe
    const globe = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.098, 0.088, 0.21, 16, 1, false)),
      this.lanternGlassMat,
    );
    globe.position.set(0, -0.365, 0);
    this.lanternBodyPivot.add(globe);

    // Flame outer glow + inner bright wick core
    this.lanternFlameCore = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.095, 8)), flameOuterMat);
    this.lanternFlameCore.position.set(0, -0.375, 0);
    this.lanternBodyPivot.add(this.lanternFlameCore);

    this.lanternFlameInner = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.018, 8, 8)),
      this.lanternFlameMat,
    );
    this.lanternFlameInner.scale.set(0.85, 1.5, 0.85);
    this.lanternFlameInner.position.set(0, -0.392, 0);
    this.lanternBodyPivot.add(this.lanternFlameInner);

    // Four thin iron protective cage struts
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const strut = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0065, 0.0065, 0.23, 6)), darkIronMat);
      strut.position.set(Math.cos(ang) * 0.114, -0.365, Math.sin(ang) * 0.114);
      this.lanternBodyPivot.add(strut);
    }

    // Middle brass guard band
    const midRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.114, 0.0055, 6, 18)), brassMat);
    midRing.rotation.x = Math.PI * 0.5;
    midRing.position.set(0, -0.365, 0);
    this.lanternBodyPivot.add(midRing);

    // Oil reservoir base & bottom flange
    const baseTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.132, 0.045, 14)), brassMat);
    baseTop.position.set(0, -0.49, 0);
    this.lanternBodyPivot.add(baseTop);

    const reservoir = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.132, 0.145, 0.068, 14)),
      darkIronMat,
    );
    reservoir.position.set(0, -0.542, 0);
    this.lanternBodyPivot.add(reservoir);

    const baseFoot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.154, 0.018, 14)), brassMat);
    baseFoot.position.set(0, -0.582, 0);
    this.lanternBodyPivot.add(baseFoot);

    // Warm local light illuminating the sleeve, iron cage, and brass rim
    this.lanternVmLight = new THREE.PointLight(0xffb55a, 1.8, 1.8, 1.6);
    this.lanternVmLight.position.set(0, -0.36, 0.04);
    this.lanternBodyPivot.add(this.lanternVmLight);
  }

  private renderFrame(): void {
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    const showLantern =
      (this.mode === 'playing' || this.mode === 'paused') &&
      !this.localIsGhost &&
      this.localAlive &&
      !this.thirdPersonMode;
    if (showLantern) {
      this.renderer.clearDepth();
      this.renderer.render(this.viewmodelScene, this.viewmodelCamera);
    }
  }

  private rebuildMap(
    seed: number,
    mapId: MapId,
    obstacles: Obstacle[],
    interactables: InteractableProp[],
  ): void {
    // Factory uses a static GLB model: reuse loaded model + lights when staying on factory across seeds
    if (
      this.envHandle &&
      this.currentMapId === mapId &&
      (mapId === 'factory' || this.currentSeed === seed)
    ) {
      this.currentSeed = seed;
      this.obstacles = obstacles;
      this.cachedEffectiveBase = null;
      this.applyMapAtmosphere(mapId);
      this.syncInteractableMeshes(interactables);
      return;
    }

    this.currentSeed = seed;
    this.currentMapId = mapId;
    this.obstacles = obstacles;
    this.cachedEffectiveBase = null;

    // Remove previous map model and lights cleanly before building/loading the new map
    if (this.envHandle) {
      this.envHandle.dispose();
      this.envHandle = null;
      this.envGroup = null;
    } else if (this.envGroup) {
      this.scene.remove(this.envGroup);
      this.envGroup = null;
    }

    this.applyMapAtmosphere(mapId);
    this.envHandle = buildMapEnvironment(this.scene, mapId, obstacles, this.textures, {
      disableLightFlicker: this.disableLightFlicker,
      onLoaded: () => {
        if (this.disposed || this.currentMapId !== mapId) return;
        this.envGroup = this.envHandle?.group ?? null;
        this.wispGroup = this.envGroup?.getObjectByName('wisps') ?? null;
        this.applyMapAtmosphere(mapId);
        if (!this.renderingPaused) {
          this.renderFrame();
        }
      },
    });
    this.envGroup = this.envHandle.group;
    this.wispGroup = this.envGroup?.getObjectByName('wisps') ?? null;
    this.syncInteractableMeshes(interactables);
  }

  public setRenderingPaused(paused: boolean): void {
    if (this.renderingPaused === paused) return;
    this.renderingPaused = paused;
    if (paused) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    } else if (!this.disposed) {
      this.lastTime = performance.now();
      this.renderFrame();
      this.scheduleNextTick();
    }
  }

  public setDisableLightFlicker(disabled: boolean): void {
    this.disableLightFlicker = disabled;
    this.envHandle?.setDisableFlicker?.(disabled);
    if (disabled) {
      this.lanternTargetFactor = 1.0;
      this.lanternDipUntil = 0;
    }
  }

  private syncInteractableMeshes(interactables: InteractableProp[]): void {
    for (const rig of this.interactableRigs.values()) {
      this.scene.remove(rig.group);
    }
    this.interactableRigs.clear();
    this.serverInteractables = interactables.map((p) => ({ ...p }));
    for (const prop of this.serverInteractables) {
      const rig = createInteractableMesh(prop, this.currentMapId);
      this.scene.add(rig.group);
      this.interactableRigs.set(prop.id, rig);
    }
  }

  public setMode(mode: 'tour' | 'playing' | 'paused' | 'gameover'): void {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      this.isMouseDragging = false;
      this.exitPointerLock();
      if (mode !== 'paused') {
        this.crouchToggled = false;
      }
    }
  }

  public setLocalDevFlags(flyMode: boolean, superSpeed: boolean): void {
    this.localMotion.devFlyMode = flyMode;
    this.localMotion.devSuperSpeed = superSpeed;
    if (flyMode) {
      this.crouchToggled = false;
    }
  }

  public setThirdPersonMode(enabled: boolean): void {
    this.thirdPersonMode = enabled;
    if (!enabled) {
      if (this.localPlayerRig) this.localPlayerRig.group.visible = false;
      if (this.localGhostRig) this.localGhostRig.group.visible = false;
    }
  }

  public isThirdPersonMode(): boolean {
    return this.thirdPersonMode;
  }

  private clearLocalAvatarRigs(): void {
    if (this.localPlayerRig) {
      this.scene.remove(this.localPlayerRig.group);
      this.localPlayerRig = null;
    }
    if (this.localGhostRig) {
      this.localGhostRig.disposeGlb?.();
      this.scene.remove(this.localGhostRig.group);
      this.localGhostRig = null;
      this.localGhostRigType = null;
    }
  }

  private ensureLocalAvatarRig(): void {
    if (this.localIsGhost) {
      if (!this.localGhostType) return;
      if (!this.localGhostRig || this.localGhostRigType !== this.localGhostType) {
        if (this.localGhostRig) {
          this.localGhostRig.disposeGlb?.();
          this.scene.remove(this.localGhostRig.group);
        }
        this.localGhostRig = createGhostMesh(this.localGhostType, this.textures.contactShadow);
        this.localGhostRigType = this.localGhostType;
        this.localGhostRig.group.position.set(this.localX, this.localY, this.localZ);
        this.localGhostRig.group.rotation.y = this.localYaw + Math.PI;
        this.localGhostAnimState = {
          prevX: this.localX,
          prevZ: this.localZ,
          prevCatchCd: this.localGhostMotion.catchCooldown,
        };
        this.scene.add(this.localGhostRig.group);
      }
      if (this.localPlayerRig) this.localPlayerRig.group.visible = false;
    } else if (this.localAlive) {
      if (!this.localPlayerRig) {
        this.localPlayerRig = createRemotePlayerMesh(
          this.localPlayerName || '調查員',
          this.localPlayerColorIndex,
          this.textures.contactShadow,
        );
        this.localPlayerRig.labelSprite.visible = false;
        this.localPlayerRig.group.position.set(this.localX, this.localY, this.localZ);
        this.localPlayerRig.group.rotation.y = this.localYaw;
        this.scene.add(this.localPlayerRig.group);
      }
      if (this.localGhostRig) this.localGhostRig.group.visible = false;
    }
  }

  public loadMatchState(match: GameMatchState, localPlayerId: string): void {
    this.localPlayerId = localPlayerId;
    this.clearDynamicEntities();
    this.rebuildMap(
      match.seed,
      match.mapId ?? 'factory',
      match.obstacles,
      match.interactables ?? [],
    );

    const me = match.players.find((p) => p.id === localPlayerId);
    const myGhost = match.ghosts.find((g) => g.controllerId === localPlayerId);
    this.localIsGhost = Boolean(myGhost && !me);
    this.localGhostType = myGhost ? myGhost.type : null;

    if (myGhost && this.localIsGhost) {
      this.localX = myGhost.x;
      this.localY = myGhost.y ?? 0;
      this.localZ = myGhost.z;
      this.prevSimX = myGhost.x;
      this.prevSimY = myGhost.y ?? 0;
      this.prevSimZ = myGhost.z;
      this.currSimX = myGhost.x;
      this.currSimY = myGhost.y ?? 0;
      this.currSimZ = myGhost.z;
      this.jumpQueued = false;
      this.visualOffsetX = 0;
      this.visualOffsetZ = 0;
      this.simAccumulator = 0;
      this.pendingInputs = [];
      this.lastTeleportSeq = myGhost.teleportSeq ?? 0;
      this.localGhostMotion = {
        type: myGhost.type,
        x: myGhost.x,
        y: myGhost.y ?? 0,
        vy: myGhost.vy ?? 0,
        z: myGhost.z,
        yaw: myGhost.yaw,
        pitch: 0,
        berserk: myGhost.berserk,
        catchCooldown: myGhost.catchCooldown,
        stunTimer: myGhost.stunTimer,
        slowTimer: myGhost.slowTimer,
        state: myGhost.state,
      };
      this.localYaw = myGhost.yaw;
      this.localPitch = 0;
      this.targetYaw = myGhost.yaw;
      this.targetPitch = 0;
      this.localAlive = true;
      this.localEyeY = 1.88;
      // Distinct eerie ghost hunt lighting
      const gColor =
        myGhost.type === 'P'
          ? 0xcbd5e1
          : myGhost.type === 'A'
            ? 0xc4b5fd
            : myGhost.type === 'B'
              ? 0xfda4af
              : 0x5eead4;
      this.playerFlashlight.color.setHex(gColor);
      this.playerLanternLight.color.setHex(gColor);
    } else if (me) {
      this.playerFlashlight.color.setHex(0xffe9c4);
      this.playerLanternLight.color.setHex(0xffc980);
      this.localPlayerName = me.name;
      this.localPlayerColorIndex = me.colorIndex;
      this.localPlayerLives = me.lives;
      this.localStride = 0;
      this.localX = me.x;
      this.localY = me.y ?? 0;
      this.localZ = me.z;
      this.prevSimX = me.x;
      this.prevSimY = me.y ?? 0;
      this.prevSimZ = me.z;
      this.currSimX = me.x;
      this.currSimY = me.y ?? 0;
      this.currSimZ = me.z;
      this.jumpQueued = false;
      this.crouchToggled = false;
      this.visualOffsetX = 0;
      this.visualOffsetZ = 0;
      this.simAccumulator = 0;
      this.pendingInputs = [];
      this.lastTeleportSeq = me.teleportSeq ?? 0;
      this.localMotion = {
        x: me.x,
        y: me.y ?? 0,
        z: me.z,
        vy: me.vy ?? 0,
        yaw: me.yaw,
        pitch: 0,
        stamina: me.stamina,
        staminaExhausted: Boolean(me.staminaExhausted),
        staminaIdleTimer: me.staminaIdleTimer ?? 0,
        speedBoostTimer: me.speedBoostTimer,
        slowTimer: me.slowTimer,
        stealthTimer: me.stealthTimer,
        cursedTimer: me.cursedTimer,
        isMoving: false,
        isSprinting: false,
        isCrouching: false,
        makingNoise: false,
        devFlyMode: Boolean(me.devFlyMode),
        devSuperSpeed: Boolean(me.devSuperSpeed),
      };
      this.localYaw = me.yaw;
      this.localPitch = 0;
      this.targetYaw = me.yaw;
      this.targetPitch = 0;
      this.localAlive = me.alive;
      this.localEyeY = EYE_HEIGHT_STAND;
      this.lanternFactor = 1.0;
      this.lanternTargetFactor = 1.0;
      this.lanternDipUntil = 0;
      this.lanternNextDipAt = performance.now() * 0.001 + 4.2 + Math.random() * 3.0;
      this._vmHasPrevAngles = false;
    }

    this.applySnapshot(
      match.players,
      match.ghosts,
      match.items,
      match.decoys,
      match.traps ?? [],
      match.mistClouds ?? [],
      undefined,
      match.maliceBreaches ?? [],
      match.droppedRemnants ?? [],
      match.escapeRift ?? null,
    );

    // Immediately snap camera & lantern/ghost light to local spawn pose and render first frame of the new map
    const camY = this.localY + this.localEyeY;
    this.camera.position.set(this.localX, camY, this.localZ);
    this._euler.set(this.localPitch, this.localYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);
    this.camera.getWorldDirection(this._lookDir);
    if (this.localIsGhost) {
      this.playerLanternLight.position.set(this.localX, camY + 0.15, this.localZ);
      this.playerFlashlight.position.set(this.localX, camY - 0.08, this.localZ);
      this.playerFlashlightTarget.position
        .copy(this.playerFlashlight.position)
        .addScaledVector(this._lookDir, 12);
    } else {
      // Lantern light centered directly on the player, radiating outward with smooth distance falloff
      this.playerLanternLight.position.set(this.localX, camY - 0.05, this.localZ);
      this.playerFlashlight.intensity = 0;
    }
    this.renderFrame();
  }

  public applySnapshot(
    players: PlayerState[],
    ghosts: GhostState[],
    items: MapItem[],
    decoys: DecoyBell[],
    traps: TrapHazard[] = [],
    mistClouds: MistCloud[] = [],
    interactableStates?: InteractableStateSync[],
    maliceBreaches?: MaliceBreach[],
    droppedRemnants?: DroppedRemnant[],
    escapeRift?: EscapeRift | null,
  ): void {
    this.serverPlayers = players;
    this.serverGhosts = ghosts;
    this.serverItems = items;
    this.serverDecoys = decoys;
    this.serverTraps = traps;
    this.serverMistClouds = mistClouds;
    if (maliceBreaches !== undefined) this.serverBreaches = maliceBreaches;
    if (droppedRemnants !== undefined) this.serverDroppedRemnants = droppedRemnants;
    if (escapeRift !== undefined) this.serverEscapeRift = escapeRift;

    if (interactableStates) {
      const stateMap = new Map(interactableStates.map((s) => [s.id, s]));
      for (const prop of this.serverInteractables) {
        const s = stateMap.get(prop.id);
        if (s) {
          prop.activeTimer = s.activeTimer;
          prop.cooldownTimer = s.cooldownTimer;
        }
      }
    }

    // Reconcile local player (human survivor OR player-controlled ghost)
    const myGhost = this.localIsGhost
      ? ghosts.find((g) => g.controllerId === this.localPlayerId)
      : undefined;
    const me = !this.localIsGhost ? players.find((p) => p.id === this.localPlayerId) : undefined;

    if (myGhost) {
      this.localAlive = true;
      this.localSpeedBoost = myGhost.type === 'C' && myGhost.berserk;
      this.localSlow = myGhost.slowTimer > 0;
      this.localGhostMotion.type = myGhost.type;
      this.localGhostMotion.berserk = myGhost.berserk;
      this.localGhostMotion.catchCooldown = myGhost.catchCooldown;
      this.localGhostMotion.stunTimer = myGhost.stunTimer;
      this.localGhostMotion.slowTimer = myGhost.slowTimer;

      const tSeq = myGhost.teleportSeq ?? 0;
      if (tSeq !== this.lastTeleportSeq) {
        this.lastTeleportSeq = tSeq;
        this.pendingInputs = [];
        this.localGhostMotion.x = myGhost.x;
        this.localGhostMotion.y = myGhost.y ?? 0;
        this.localGhostMotion.vy = myGhost.vy ?? 0;
        this.localGhostMotion.z = myGhost.z;
        this.prevSimX = myGhost.x;
        this.prevSimY = myGhost.y ?? 0;
        this.prevSimZ = myGhost.z;
        this.currSimX = myGhost.x;
        this.currSimY = myGhost.y ?? 0;
        this.currSimZ = myGhost.z;
        this.localX = myGhost.x;
        this.localY = myGhost.y ?? 0;
        this.localZ = myGhost.z;
        this.visualOffsetX = 0;
        this.visualOffsetZ = 0;
      } else {
        const ackSeq = myGhost.lastInputSeq ?? 0;
        const acked = this.pendingInputs.find((e) => e.seq === ackSeq);
        this.pendingInputs = this.pendingInputs.filter((e) => e.seq > ackSeq);
        const compareX = acked ? acked.x : this.currSimX;
        const compareY = acked ? acked.y : this.currSimY;
        const compareZ = acked ? acked.z : this.currSimZ;
        const err = Math.hypot(
          myGhost.x - compareX,
          (myGhost.y ?? 0) - compareY,
          myGhost.z - compareZ,
        );
        if (err > 0.18) {
          const oldRenderX = this.currSimX + this.visualOffsetX;
          const oldRenderZ = this.currSimZ + this.visualOffsetZ;
          const replayState = {
            ...this.localGhostMotion,
            x: myGhost.x,
            y: myGhost.y ?? 0,
            vy: myGhost.vy ?? 0,
            z: myGhost.z,
          };
          const effObs = this.getEffectiveObstacles();
          for (const entry of this.pendingInputs) {
            stepSingleGhostMotion(
              replayState,
              entry.input,
              FIXED_SIM_DT,
              effObs,
              this.currentMapId,
            );
            entry.x = replayState.x;
            entry.y = replayState.y;
            entry.z = replayState.z;
          }
          this.localGhostMotion.x = replayState.x;
          this.localGhostMotion.y = replayState.y;
          this.localGhostMotion.vy = replayState.vy ?? 0;
          this.localGhostMotion.z = replayState.z;
          this.prevSimX = replayState.x;
          this.prevSimY = replayState.y;
          this.prevSimZ = replayState.z;
          this.currSimX = replayState.x;
          this.currSimY = replayState.y;
          this.currSimZ = replayState.z;
          this.visualOffsetX = THREE.MathUtils.clamp(oldRenderX - replayState.x, -2.8, 2.8);
          this.visualOffsetZ = THREE.MathUtils.clamp(oldRenderZ - replayState.z, -2.8, 2.8);
        }
      }
    }

    if (me) {
      this.localAlive = me.alive;
      this.localPlayerName = me.name;
      this.localPlayerColorIndex = me.colorIndex;
      this.localPlayerLives = me.lives;
      this.localSpeedBoost = me.speedBoostTimer > 0 || Boolean(me.devSuperSpeed);
      this.localSlow = me.slowTimer > 0 && !me.devSuperSpeed;
      this.localMotion.speedBoostTimer = me.speedBoostTimer;
      this.localMotion.slowTimer = me.slowTimer;
      this.localMotion.stealthTimer = me.stealthTimer;
      this.localMotion.cursedTimer = me.cursedTimer;
      this.localMotion.devFlyMode = Boolean(me.devFlyMode);
      this.localMotion.devSuperSpeed = Boolean(me.devSuperSpeed);

      const tSeq = me.teleportSeq ?? 0;
      if (!me.alive || tSeq !== this.lastTeleportSeq) {
        this.lastTeleportSeq = tSeq;
        this.crouchToggled = false;
        this.pendingInputs = [];
        this.localMotion.x = me.x;
        this.localMotion.y = me.y ?? 0;
        this.localMotion.z = me.z;
        this.localMotion.vy = me.vy ?? 0;
        this.localMotion.stamina = me.stamina;
        this.localMotion.staminaExhausted = Boolean(me.staminaExhausted);
        this.localMotion.staminaIdleTimer = me.staminaIdleTimer ?? 0;
        this.prevSimX = me.x;
        this.prevSimY = me.y ?? 0;
        this.prevSimZ = me.z;
        this.currSimX = me.x;
        this.currSimY = me.y ?? 0;
        this.currSimZ = me.z;
        this.localX = me.x;
        this.localY = me.y ?? 0;
        this.localZ = me.z;
        this.visualOffsetX = 0;
        this.visualOffsetZ = 0;
      } else {
        const ackSeq = me.lastInputSeq ?? 0;
        const acked = this.pendingInputs.find((e) => e.seq === ackSeq);
        this.pendingInputs = this.pendingInputs.filter((e) => e.seq > ackSeq);

        const compareX = acked ? acked.x : this.currSimX;
        const compareY = acked ? acked.y : this.currSimY;
        const compareZ = acked ? acked.z : this.currSimZ;
        const err = Math.hypot(me.x - compareX, (me.y ?? 0) - compareY, me.z - compareZ);

        if (err > 0.18) {
          const oldRenderX = this.currSimX + this.visualOffsetX;
          const oldRenderZ = this.currSimZ + this.visualOffsetZ;
          const replayState = {
            ...this.localMotion,
            x: me.x,
            y: me.y ?? 0,
            z: me.z,
            vy: me.vy ?? 0,
            stamina: me.stamina,
            staminaExhausted: Boolean(me.staminaExhausted),
            staminaIdleTimer: me.staminaIdleTimer ?? 0,
          };
          const effObs = this.getEffectiveObstacles();
          for (const entry of this.pendingInputs) {
            stepSinglePlayerMotion(
              replayState,
              entry.input,
              FIXED_SIM_DT,
              effObs,
              this.currentMapId,
            );
            entry.x = replayState.x;
            entry.y = replayState.y;
            entry.z = replayState.z;
          }
          this.localMotion.x = replayState.x;
          this.localMotion.y = replayState.y;
          this.localMotion.z = replayState.z;
          this.localMotion.vy = replayState.vy ?? 0;
          this.localMotion.stamina = replayState.stamina;
          this.localMotion.staminaExhausted = Boolean(replayState.staminaExhausted);
          this.localMotion.staminaIdleTimer = replayState.staminaIdleTimer ?? 0;
          this.prevSimX = replayState.x;
          this.prevSimY = replayState.y;
          this.prevSimZ = replayState.z;
          this.currSimX = replayState.x;
          this.currSimY = replayState.y;
          this.currSimZ = replayState.z;

          const offX = oldRenderX - replayState.x;
          const offZ = oldRenderZ - replayState.z;
          const offMag = Math.hypot(offX, offZ);
          if (offMag > 2.8) {
            this.visualOffsetX = (offX / offMag) * 2.8;
            this.visualOffsetZ = (offZ / offMag) * 2.8;
          } else {
            this.visualOffsetX = offX;
            this.visualOffsetZ = offZ;
          }
        } else {
          this.localMotion.stamina = me.stamina;
          this.localMotion.staminaExhausted = Boolean(me.staminaExhausted);
          this.localMotion.staminaIdleTimer = me.staminaIdleTimer ?? 0;
        }
      }
    }

    // Sync Remote Player meshes
    this._activeIds.clear();
    for (const p of players) {
      if (p.id === this.localPlayerId || !p.alive) continue;
      this._activeIds.add(p.id);
      let rig = this.playerRigs.get(p.id);
      if (!rig) {
        rig = createRemotePlayerMesh(p.name, p.colorIndex, this.textures.contactShadow);
        rig.group.position.set(p.x, p.y ?? 0, p.z);
        this.scene.add(rig.group);
        this.playerRigs.set(p.id, rig);
      }
      updatePlayerLabelSprite(rig, p.name, p.lives, PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length]);
      rig.group.visible = p.stealthTimer <= 0;
    }
    for (const [id, rig] of this.playerRigs.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(rig.group);
        this.playerRigs.delete(id);
      }
    }

    // Sync Ghost meshes (hide own body if playing as ghost in first-person)
    this._activeIds.clear();
    for (const g of ghosts) {
      if (this.localIsGhost && g.controllerId === this.localPlayerId) continue;
      this._activeIds.add(g.id);
      let rig = this.ghostRigs.get(g.id);
      if (!rig) {
        rig = createGhostMesh(g.type, this.textures.contactShadow);
        rig.group.position.set(g.x, g.y ?? 0, g.z);
        this.scene.add(rig.group);
        this.ghostRigs.set(g.id, rig);
      }
    }
    for (const [id, rig] of this.ghostRigs.entries()) {
      if (!this._activeIds.has(id)) {
        rig.disposeGlb?.();
        this.scene.remove(rig.group);
        this.ghostRigs.delete(id);
        this.ghostAnimState.delete(id);
      }
    }

    // Sync Map Items
    this._activeIds.clear();
    for (const it of items) {
      if (!it.active) continue;
      this._activeIds.add(it.id);
      const existing = this.itemMeshes.get(it.id);
      if (!existing || existing.type !== it.type) {
        if (existing) this.scene.remove(existing.mesh);
        const mesh = createItemMesh(it.type, this.textures.contactShadow);
        mesh.position.set(it.x, it.y ?? 0, it.z);
        this.scene.add(mesh);
        this.itemMeshes.set(it.id, {
          mesh,
          type: it.type,
          bob: mesh.getObjectByName('bob') ?? null,
        });
      } else {
        existing.mesh.position.set(it.x, it.y ?? 0, it.z);
      }
    }
    for (const [id, entry] of this.itemMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.itemMeshes.delete(id);
      }
    }

    // Sync Active Decoy Bells
    this._activeIds.clear();
    for (const dec of decoys) {
      this._activeIds.add(dec.id);
      if (!this.decoyMeshes.has(dec.id)) {
        const mesh = createActiveDecoyMesh();
        mesh.position.set(dec.x, 0, dec.z);
        this.scene.add(mesh);
        this.decoyMeshes.set(dec.id, {
          mesh,
          wave: (mesh.getObjectByName('wave') as THREE.Mesh | undefined) ?? null,
        });
      }
    }
    for (const [id, entry] of this.decoyMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.decoyMeshes.delete(id);
      }
    }

    // Sync Active Snare Traps
    this._activeIds.clear();
    for (const trap of traps) {
      this._activeIds.add(trap.id);
      if (!this.trapMeshes.has(trap.id)) {
        const mesh = createActiveTrapMesh();
        mesh.position.set(trap.x, 0, trap.z);
        this.scene.add(mesh);
        this.trapMeshes.set(trap.id, {
          mesh,
          sigil: mesh.getObjectByName('sigil') ?? null,
        });
      }
    }
    for (const [id, entry] of this.trapMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.trapMeshes.delete(id);
      }
    }

    // Sync Active Miasma Mist Clouds
    this._activeIds.clear();
    for (const mc of mistClouds) {
      this._activeIds.add(mc.id);
      if (!this.mistMeshes.has(mc.id)) {
        const mesh = createMistCloudMesh(mc.radius);
        mesh.position.set(mc.x, 0, mc.z);
        this.scene.add(mesh);
        this.mistMeshes.set(mc.id, {
          mesh,
          dome: mesh.getObjectByName('dome') ?? null,
        });
      }
    }
    for (const [id, entry] of this.mistMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.mistMeshes.delete(id);
      }
    }

    // Sync Malice Breaches (惡念缺口) — player-controlled ghosts NEVER see Malice Breaches!
    this._activeIds.clear();
    if (!this.localIsGhost) {
      for (const b of this.serverBreaches) {
        if (b.sealed) continue;
        this._activeIds.add(b.id);
        let entry = this.breachMeshes.get(b.id);
        if (!entry) {
          const mesh = createMaliceBreachMesh();
          mesh.position.set(b.x, b.y, b.z);
          this.scene.add(mesh);
          entry = {
            mesh,
            core: (mesh.getObjectByName('core') as THREE.Mesh | undefined) ?? null,
            ring: (mesh.getObjectByName('ring') as THREE.Mesh | undefined) ?? null,
            pillar: (mesh.getObjectByName('pillar') as THREE.Mesh | undefined) ?? null,
            shards: (mesh.getObjectByName('shards') as THREE.Group | undefined) ?? null,
          };
          this.breachMeshes.set(b.id, entry);
        }
        entry.mesh.userData.sealed = false;
      }
    }
    for (const [id, entry] of this.breachMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.breachMeshes.delete(id);
      }
    }

    // Sync Dropped Remnants (死亡掉落殘念)
    this._activeIds.clear();
    for (const rem of this.serverDroppedRemnants) {
      this._activeIds.add(rem.id);
      if (!this.remnantMeshes.has(rem.id)) {
        const mesh = createDroppedRemnantMesh();
        mesh.position.set(rem.x, rem.y, rem.z);
        this.scene.add(mesh);
        this.remnantMeshes.set(rem.id, {
          mesh,
          orb: mesh.getObjectByName('orb') ?? null,
          halo: mesh.getObjectByName('halo') ?? null,
        });
      }
    }
    for (const [id, entry] of this.remnantMeshes.entries()) {
      if (!this._activeIds.has(id)) {
        this.scene.remove(entry.mesh);
        this.remnantMeshes.delete(id);
      }
    }

    // 古村：裂隙開啟時三道大門敞開
    this.envHandle?.setExitsOpen?.(Boolean(this.serverEscapeRift?.active));

    // Sync Act 4 Escape Rift (回歸現實之裂隙)
    if (this.serverEscapeRift?.active && this.currentMapId !== 'ancient_village') {
      if (!this.escapeRiftMesh) {
        this.escapeRiftMesh = createEscapeRiftMesh();
        this.escapeRiftParts = {
          portalRing: this.escapeRiftMesh.getObjectByName('portalRing') ?? null,
          innerRing: this.escapeRiftMesh.getObjectByName('innerRing') ?? null,
          vortex: this.escapeRiftMesh.getObjectByName('vortex') ?? null,
        };
        this.scene.add(this.escapeRiftMesh);
      }
      this.escapeRiftMesh.position.set(
        this.serverEscapeRift.x,
        this.serverEscapeRift.y,
        this.serverEscapeRift.z,
      );
      this.escapeRiftMesh.visible = true;
    } else if (this.escapeRiftMesh) {
      this.escapeRiftMesh.visible = false;
    }
  }

  public triggerPhotoFlash(): void {
    this.photoFlashTimer = 0.22;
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
    const el = this.renderer.domElement as HTMLElement & {
      requestPointerLock?: (options?: { unadjustedMovement?: boolean }) => Promise<void> | void;
    };
    if (!el.requestPointerLock) return;
    if (document.pointerLockElement === el || this.pointerLocked) return;
    // Respect browser cooldown (~1.25s) immediately after exiting pointer lock
    if (this.pointerLockExitedAt > 0 && performance.now() - this.pointerLockExitedAt < 1300) {
      return;
    }

    const requestBasicLock = () => {
      try {
        const res = el.requestPointerLock?.();
        if (res && typeof (res as Promise<void>).catch === 'function') {
          (res as Promise<void>).catch(() => {
            // Fallback drag-look works if browser blocks pointer lock
          });
        }
      } catch {
        // Fallback drag-look works if browser blocks pointer lock
      }
    };

    try {
      const maybePromise = el.requestPointerLock({ unadjustedMovement: true });
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch((err: unknown) => {
          const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
          // Only retry without options when unadjustedMovement is unsupported
          if (name === 'NotSupportedError') {
            requestBasicLock();
          }
        });
      }
    } catch (err: unknown) {
      const name = err && typeof err === 'object' && 'name' in err ? String(err.name) : '';
      if (name === 'TypeError' || name === 'NotSupportedError') {
        requestBasicLock();
      }
    }
  }

  private getEffectiveObstacles(): Obstacle[] {
    let sig = '';
    for (let i = 0; i < this.serverInteractables.length; i++) {
      const p = this.serverInteractables[i];
      if (p.kind === 'barricade' && p.activeTimer > 0) {
        sig += `${p.id}|`;
      }
    }
    if (this.cachedEffectiveBase !== this.obstacles || this.cachedBarricadeSig !== sig) {
      this.cachedEffectiveBase = this.obstacles;
      this.cachedBarricadeSig = sig;
      this.cachedEffectiveObstacles = buildEffectiveObstacles(
        this.obstacles,
        this.serverInteractables,
      );
    }
    return this.cachedEffectiveObstacles;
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
    for (const rig of this.ghostRigs.values()) {
      rig.disposeGlb?.();
      this.scene.remove(rig.group);
    }
    this.ghostRigs.clear();
    this.ghostAnimState.clear();
    for (const rig of this.playerRigs.values()) this.scene.remove(rig.group);
    this.playerRigs.clear();
    this.remoteMotion.clear();
    this.clearLocalAvatarRigs();
    for (const entry of this.itemMeshes.values()) this.scene.remove(entry.mesh);
    this.itemMeshes.clear();
    for (const entry of this.decoyMeshes.values()) this.scene.remove(entry.mesh);
    this.decoyMeshes.clear();
    for (const entry of this.trapMeshes.values()) this.scene.remove(entry.mesh);
    this.trapMeshes.clear();
    for (const entry of this.mistMeshes.values()) this.scene.remove(entry.mesh);
    this.mistMeshes.clear();
    for (const entry of this.breachMeshes.values()) this.scene.remove(entry.mesh);
    this.breachMeshes.clear();
    for (const entry of this.remnantMeshes.values()) this.scene.remove(entry.mesh);
    this.remnantMeshes.clear();
    if (this.escapeRiftMesh) {
      this.scene.remove(this.escapeRiftMesh);
      this.escapeRiftMesh = null;
      this.escapeRiftParts = null;
    }
    this.serverBreaches = [];
    this.serverDroppedRemnants = [];
    this.serverEscapeRift = null;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    // Ignore typing in input boxes
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    // During active gameplay, block browser shortcuts that disrupt or close the tab
    if (this.mode === 'playing') {
      const code = e.code;
      const isCtrlOrMeta = e.ctrlKey || e.metaKey;
      if (
        isCtrlOrMeta ||
        e.altKey ||
        code === 'Tab' ||
        code === 'Space' ||
        code === 'Backspace' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'KeyC' ||
        code === 'KeyZ' ||
        code === 'KeyE' ||
        code === 'KeyF' ||
        code === 'KeyR' ||
        code === 'KeyQ'
      ) {
        e.preventDefault();
      }
    }

    if (e.code === 'F9' && !e.repeat) {
      if (this.mode === 'playing') {
        e.preventDefault();
        this.callbacks.onToggleDevPanel?.();
      }
      return;
    }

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
      if (e.code === 'KeyV') {
        this.callbacks.onToggleThirdPerson?.();
        return;
      }
      if (this.localIsGhost) {
        if (e.code === 'KeyF' || e.code === 'KeyE' || e.code === 'Digit1') {
          this.callbacks.onInteract();
        }
      } else {
        if (e.code === 'Digit1' || e.code === 'KeyE') this.callbacks.onUseItemShortcut(0);
        else if (e.code === 'Digit2') this.callbacks.onUseItemShortcut(1);
        else if (e.code === 'Digit3') this.callbacks.onUseItemShortcut(2);
        else if (e.code === 'KeyQ') this.callbacks.onDropItemShortcut(0);
        else if (e.code === 'KeyF') this.callbacks.onInteract();
        else if (e.code === 'KeyR') this.callbacks.onPhotograph?.();
        else if ((e.code === 'KeyC' || e.code === 'KeyZ') && !this.localMotion.devFlyMode) {
          this.crouchToggled = !this.crouchToggled;
        } else if (
          (e.code === 'ShiftLeft' || e.code === 'ShiftRight') &&
          this.crouchToggled &&
          !this.localMotion.devFlyMode
        ) {
          this.crouchToggled = false;
        } else if (e.code === 'Space' && !this.localMotion.devFlyMode) {
          // Latch quick Space taps so 30Hz step never drops a jump!
          this.jumpQueued = true;
        }
      }
    }

    // NOTE: Do NOT bind ControlLeft/Right to crouch so holding crouch + W never triggers Ctrl+W (close tab)!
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
      e.code === 'Space' ||
      e.code === 'KeyC' ||
      e.code === 'KeyZ'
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
      const rawDx = e.movementX;
      const rawDy = e.movementY;
      // Ignore Chromium pointer-lock transition spikes & sudden OS cursor warp glitches
      const sinceLock = performance.now() - this.pointerLockChangedAt;
      if (sinceLock < 50 && (Math.abs(rawDx) > 80 || Math.abs(rawDy) > 80)) {
        return;
      }
      if (Math.abs(rawDx) > 500 || Math.abs(rawDy) > 500) {
        return;
      }
      const dx = THREE.MathUtils.clamp(rawDx, -220, 220);
      const dy = THREE.MathUtils.clamp(rawDy, -220, 220);
      const sens = 0.0023;
      this.targetYaw -= dx * sens;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * sens,
        -Math.PI * 0.44,
        Math.PI * 0.44,
      );
    } else if (this.isMouseDragging) {
      const dx = THREE.MathUtils.clamp(e.clientX - this.lastDragX, -120, 120);
      const dy = THREE.MathUtils.clamp(e.clientY - this.lastDragY, -120, 120);
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sens = 0.0042;
      this.targetYaw -= dx * sens;
      this.targetPitch = THREE.MathUtils.clamp(
        this.targetPitch - dy * sens,
        -Math.PI * 0.44,
        Math.PI * 0.44,
      );
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    // Right-click triggers investigator ghost camera shutter
    if (e.button === 2 && !this.localIsGhost) {
      e.preventDefault();
      this.callbacks.onPhotograph?.();
      return;
    }
    if (!this.pointerLocked && e.button === 0) {
      this.isMouseDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.requestPointerLock();
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing') {
      e.preventDefault();
    }
  };

  private onMouseUp = () => {
    this.isMouseDragging = false;
  };

  private onPointerLockChange = () => {
    const locked = document.pointerLockElement === this.renderer.domElement;
    const now = performance.now();
    if (this.pointerLocked && !locked) {
      this.pointerLockExitedAt = now;
    }
    this.pointerLocked = locked;
    this.pointerLockChangedAt = now;
    this.isMouseDragging = false;
    this.targetYaw = this.localYaw;
    this.targetPitch = this.localPitch;
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.jumpQueued = false;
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
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.viewmodelCamera.aspect = w / h;
    this.viewmodelCamera.updateProjectionMatrix();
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
    if (this.disposed || this.renderingPaused) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed || this.renderingPaused) return;
    if (document.hidden) {
      this.lastTime = performance.now();
      this.scheduleNextTick();
      return;
    }
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.mode === 'tour') {
      this.updateTourCamera(dt);
    } else if (this.mode === 'playing') {
      this.updatePlaying(dt, now);
    }

    this.updateSceneVisuals(dt, now * 0.001);
    this.renderFrame();
    this.scheduleNextTick();
  };

  private updateTourCamera(dt: number): void {
    this.tourAngle += dt * 0.14;
    if (this.currentMapId === 'factory') {
      // Stay inside the factory below the always-visible roof
      const radius = 15;
      const camX = Math.cos(this.tourAngle) * radius;
      const camZ = Math.sin(this.tourAngle) * radius;
      const camY = 3.2 + Math.sin(this.tourAngle * 2) * 0.45;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 2.2, 0);
      this.playerLanternLight.position.set(camX * 0.5, 3.0, camZ * 0.5);
      this.playerFlashlight.position.set(camX, camY, camZ);
      this.playerFlashlightTarget.position.set(0, 2.2, 0);
      return;
    }
    const radius = 34;
    const camX = Math.cos(this.tourAngle) * radius;
    const camZ = Math.sin(this.tourAngle) * radius;
    const camY = 14.5 + Math.sin(this.tourAngle * 2) * 2.2;
    this.camera.position.set(camX, camY, camZ);
    this.camera.lookAt(0, 5.2, 0);
    this.playerLanternLight.position.set(camX * 0.4, 7, camZ * 0.4);
    this.playerFlashlight.position.set(camX, camY, camZ);
    this.playerFlashlightTarget.position.set(0, 4.5, 0);
  }

  private updatePlaying(dt: number, now: number): void {
    // Allow keyboard ArrowLeft / ArrowRight camera turning as accessibility/trackpad fallback
    const turnSpeed = 2.0;
    if (this.keys.has('ArrowLeft')) this.targetYaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.targetYaw -= turnSpeed * dt;

    // Frame-rate-independent look damping removes mouse-polling vs display refresh stutter
    if (this.isSoftwareGl) {
      this.localYaw = this.targetYaw;
      this.localPitch = this.targetPitch;
    } else {
      this.localYaw = THREE.MathUtils.damp(this.localYaw, this.targetYaw, 55, dt);
      this.localPitch = THREE.MathUtils.damp(this.localPitch, this.targetPitch, 55, dt);
    }

    const fwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const right = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const isFlying = !this.localIsGhost && this.localMotion.devFlyMode;
    const flyAxis = isFlying
      ? (this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyC') || this.keys.has('KeyZ') ? 1 : 0)
      : 0;
    const jump = !this.localIsGhost && !isFlying && this.keys.has('Space');
    const crouch = !this.localIsGhost && !isFlying && this.crouchToggled;
    const sprint =
      !this.localIsGhost &&
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      !crouch &&
      (this.localMotion.devSuperSpeed || !this.localSlow) &&
      (this.localMotion.devSuperSpeed || (!this.localMotion.staminaExhausted && this.localMotion.stamina > 0));

    // Smoothly decay any minor reconciliation offset so camera never snaps backward
    this.visualOffsetX = THREE.MathUtils.damp(this.visualOffsetX, 0, 14, dt);
    this.visualOffsetZ = THREE.MathUtils.damp(this.visualOffsetZ, 0, 14, dt);

    const effObs = this.getEffectiveObstacles();

    // Fixed 30Hz simulation & network send loop matching server tick rate
    this.simAccumulator = Math.min(this.simAccumulator + dt, FIXED_SIM_DT * 4);
    while (this.simAccumulator >= FIXED_SIM_DT) {
      this.simAccumulator -= FIXED_SIM_DT;
      const stepJump = !this.localIsGhost && !isFlying && (this.jumpQueued || jump);
      this.jumpQueued = false;
      const input: PlayerInput = {
        moveForward: fwd,
        moveRight: right,
        yaw: this.localYaw,
        pitch: this.localPitch,
        sprint,
        crouch,
        flyAxis,
        jump: stepJump,
      };
      if (this.localIsGhost) {
        this.prevSimX = this.currSimX;
        this.prevSimY = this.currSimY;
        this.prevSimZ = this.currSimZ;
        const prevGhostVy = this.localGhostMotion.vy ?? 0;
        stepSingleGhostMotion(
          this.localGhostMotion,
          input,
          FIXED_SIM_DT,
          effObs,
          this.currentMapId,
        );
        if (prevGhostVy < -7.5 && (this.localGhostMotion.vy ?? 0) === 0) {
          this.addCameraTrauma(0.24);
        }
        this.currSimX = this.localGhostMotion.x;
        this.currSimY = this.localGhostMotion.y;
        this.currSimZ = this.localGhostMotion.z;
        const moved = Math.hypot(this.currSimX - this.prevSimX, this.currSimZ - this.prevSimZ);
        this.localWalkPhase += moved * 1.4;
      } else if (this.localAlive) {
        this.prevSimX = this.currSimX;
        this.prevSimY = this.currSimY;
        this.prevSimZ = this.currSimZ;
        const prevVy = this.localMotion.vy ?? 0;
        stepSinglePlayerMotion(
          this.localMotion,
          input,
          FIXED_SIM_DT,
          effObs,
          this.currentMapId,
        );
        // Subtle landing camera impact dip when dropping out of elevated decks or 3F Mansion windows!
        if (prevVy < -7.5 && (this.localMotion.vy ?? 0) === 0 && !isFlying) {
          this.addCameraTrauma(0.3);
          this.callbacks.onFootstep(true);
        }
        this.currSimX = this.localMotion.x;
        this.currSimY = this.localMotion.y;
        this.currSimZ = this.localMotion.z;
        const moved = Math.hypot(this.currSimX - this.prevSimX, this.currSimZ - this.prevSimZ);
        this.localWalkPhase += moved * 2.1;
        if (moved > 0.01 && !crouch && !isFlying && Math.abs(this.localMotion.vy ?? 0) < 0.2) {
          this.callbacks.onFootstep(this.localMotion.isSprinting);
        }
      }
      const seq = this.callbacks.onSendInput(input);
      if (seq > 0 && (this.localAlive || this.localIsGhost)) {
        this.pendingInputs.push({
          seq,
          input,
          x: this.currSimX,
          y: this.currSimY,
          z: this.currSimZ,
        });
        if (this.pendingInputs.length > 90) {
          this.pendingInputs.shift();
        }
      }
    }

    if (this.localAlive || this.localIsGhost) {
      const alpha = this.simAccumulator / FIXED_SIM_DT;
      this.localX = THREE.MathUtils.lerp(this.prevSimX, this.currSimX, alpha) + this.visualOffsetX;
      this.localZ = THREE.MathUtils.lerp(this.prevSimZ, this.currSimZ, alpha) + this.visualOffsetZ;
      // Direct fixed-step Y interpolation preserves true parabolic jump & realistic gravity fall curves!
      this.localY = THREE.MathUtils.lerp(this.prevSimY, this.currSimY, alpha);

      const targetEyeY = this.localIsGhost ? 1.88 : crouch ? EYE_HEIGHT_CROUCH : EYE_HEIGHT_STAND;
      this.localEyeY = THREE.MathUtils.damp(this.localEyeY, targetEyeY, 10, dt);

      const mag = Math.hypot(fwd, right);
      // Subtle dynamic FOV boost when sprinting, speed talisman, or Ghost C berserk
      const targetFov = this.localSpeedBoost
        ? 84
        : this.localIsGhost && this.localGhostType === 'C' && this.localGhostMotion.berserk
          ? 84
          : !this.localIsGhost && this.localMotion.isSprinting && mag > 0.05
            ? 79
            : 74;
      if (Math.abs(this.camera.fov - targetFov) > 0.08) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
        this.camera.updateProjectionMatrix();
      }

      // First-person camera with distance-synced subtle head-bob & decaying trauma shake
      const bobY = this.localIsGhost
        ? Math.sin(now * 0.0028) * 0.08
        : mag > 0.05
          ? Math.sin(this.localWalkPhase) * (crouch ? 0.025 : 0.055)
          : 0;
      const shake = this.trauma * this.trauma;
      const shakeYaw = (Math.random() * 2 - 1) * 0.06 * shake;
      const shakePitch = (Math.random() * 2 - 1) * 0.06 * shake;
      this.trauma = Math.max(0, this.trauma - dt * 1.9);

      const camY = this.localY + this.localEyeY + (this.thirdPersonMode ? 0 : bobY);
      this._euler.set(this.localPitch + shakePitch, this.localYaw + shakeYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(this._euler);

      if (this.thirdPersonMode) {
        const desiredDist = this.localIsGhost
          ? THIRD_PERSON_DIST_GHOST
          : THIRD_PERSON_DIST_SURVIVOR;
        const pivotY = this.localY + (this.localIsGhost ? 1.85 : crouch ? 1.2 : 1.58);
        this._tpPivot.set(this.localX, pivotY, this.localZ);
        this._tpQuat.setFromEuler(this._euler);
        this._tpOffset.set(0, 0.35, desiredDist).applyQuaternion(this._tpQuat);

        let targetCamX = this._tpPivot.x + this._tpOffset.x;
        let targetCamY = this._tpPivot.y + this._tpOffset.y;
        let targetCamZ = this._tpPivot.z + this._tpOffset.z;

        // Pull camera forward if a solid wall blocks sightline to the character
        const pFloor = getFloorIndex(this.localY, this.currentMapId);
        if (
          !hasLineOfSight(
            this._tpPivot.x,
            this._tpPivot.z,
            targetCamX,
            targetCamZ,
            effObs,
            pFloor,
            this.currentMapId,
          )
        ) {
          let lo = 0.0;
          let hi = 1.0;
          for (let iter = 0; iter < 5; iter++) {
            const mid = (lo + hi) * 0.5;
            const testX = this._tpPivot.x + this._tpOffset.x * mid;
            const testZ = this._tpPivot.z + this._tpOffset.z * mid;
            if (
              hasLineOfSight(
                this._tpPivot.x,
                this._tpPivot.z,
                testX,
                testZ,
                effObs,
                pFloor,
                this.currentMapId,
              )
            ) {
              lo = mid;
            } else {
              hi = mid;
            }
          }
          const safeT = Math.max(0.18, lo * 0.85);
          targetCamX = this._tpPivot.x + this._tpOffset.x * safeT;
          targetCamY = this._tpPivot.y + this._tpOffset.y * safeT;
          targetCamZ = this._tpPivot.z + this._tpOffset.z * safeT;
        }

        // Prevent clipping below ground or above factory roof ceiling
        targetCamY = Math.max(this.localY + 0.45, targetCamY);
        if (this.currentMapId === 'factory' && !isFlying) {
          targetCamY = Math.min(11.2, targetCamY);
        }
        this.camera.position.set(targetCamX, targetCamY, targetCamZ);
      } else {
        this.camera.position.set(this.localX, camY, this.localZ);
      }

      if (this.localIsGhost) {
        this.playerLanternLight.position.set(this.localX, this.localY + this.localEyeY + 0.15, this.localZ);
        this.camera.getWorldDirection(this._lookDir);
        this.playerFlashlight.position.set(this.localX, this.localY + this.localEyeY - 0.08, this.localZ);
        this.playerFlashlightTarget.position
          .copy(this.playerFlashlight.position)
          .addScaledVector(this._lookDir, 12);
      } else {
        // Omnidirectional handheld lantern centered on the player, brightness decaying smoothly outward
        this.playerLanternLight.position.set(
          this.localX,
          this.thirdPersonMode ? this.localY + 1.48 : camY - 0.05,
          this.localZ,
        );
      }
    } else {
      // Spectator mode: smoothly orbit above a surviving teammate (or central hall)
      const aliveMate = this.serverPlayers.find((p) => p.alive);
      const tx = aliveMate ? aliveMate.x : 0;
      const ty = aliveMate ? aliveMate.y ?? 0 : 0;
      const tz = aliveMate ? aliveMate.z : 0;
      this.tourAngle += dt * 0.35;
      const sx = tx + Math.cos(this.tourAngle) * 10;
      const sz = tz + Math.sin(this.tourAngle) * 10;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, sx, 4, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.min(11.2, ty + 6.5), 4, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, sz, 4, dt);
      this.camera.lookAt(tx, ty + 1.4, tz);
      this.playerLanternLight.position.copy(this.camera.position);
      this.playerFlashlight.position.copy(this.camera.position);
      this.playerFlashlightTarget.position.set(tx, ty + 1.4, tz);
    }

    // Throttled proximity, interactable prompt & local pose notification to HUD (10Hz)
    if (now - this.lastHudNotify >= 100) {
      this.lastHudNotify = now;
      let nearestDanger = 999;
      let anyBerserk = false;
      for (const g of this.serverGhosts) {
        if (g.type === 'C' && g.berserk) anyBerserk = true;
        if (this.localIsGhost) continue;
        const canHurt = g.catchCooldown <= 0 && g.stunTimer <= 0 && (g.type !== 'C' || g.berserk);
        if (canHurt) {
          const d = Math.hypot(g.x - this.localX, (g.y ?? 0) - this.localY, g.z - this.localZ);
          if (d < nearestDanger) nearestDanger = d;
        }
      }
      this.localNearestDanger = nearestDanger;
      this.localAnyBerserk = anyBerserk;

      let nearbyProp: NearbyInteractableInfo | null = null;
      if (this.localAlive && !this.localIsGhost) {
        let bestDist = INTERACT_RADIUS;
        for (const prop of this.serverInteractables) {
          const propY = getFloorSurfaceY(prop.floor ?? 0, this.currentMapId);
          if (Math.abs(propY - this.localY) > 2.4) continue;
          const d = Math.hypot(prop.x - this.localX, prop.z - this.localZ);
          if (d <= bestDist) {
            bestDist = d;
            nearbyProp = {
              kind: prop.kind,
              ready: prop.activeTimer <= 0 && prop.cooldownTimer <= 0,
              cooldown: prop.cooldownTimer,
              activeTimer: prop.activeTimer,
            };
          }
        }
      }

      let nearbyBreach: NearbyBreachInfo | null = null;
      let aimedGhost: AimedGhostInfo | null = null;
      if (this.localAlive && !this.localIsGhost) {
        let bestBreachDist = BREACH_SEAL_RADIUS + 0.5;
        for (const b of this.serverBreaches) {
          if (b.sealed) continue;
          if (Math.abs(b.y - this.localY) > 2.6) continue;
          const d = Math.hypot(b.x - this.localX, b.z - this.localZ);
          if (d <= bestBreachDist) {
            bestBreachDist = d;
            nearbyBreach = { id: b.id, sealed: b.sealed, dist: d, floor: b.floor };
          }
        }

        // Detect ghost currently framed inside investigator's camera lens
        const lookX = -Math.sin(this.localYaw);
        const lookZ = -Math.cos(this.localYaw);
        const minDot = Math.cos(PHOTO_HALF_FOV);
        let bestScore = Infinity;
        for (const g of this.serverGhosts) {
          const gy = g.y ?? 0;
          if (Math.abs(gy - this.localY) > 3.6) continue;
          const dx = g.x - this.localX;
          const dz = g.z - this.localZ;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.4 || dist > PHOTO_RANGE) continue;
          const dot = (dx * lookX + dz * lookZ) / dist;
          if (dot < minDot) continue;
          if (
            !hasLineOfSight(
              this.localX,
              this.localZ,
              g.x,
              g.z,
              effObs,
              getFloorIndex((this.localY + gy) * 0.5, this.currentMapId),
              this.currentMapId,
            )
          ) {
            continue;
          }
          const score = dist + (g.photographed ? 12 : 0);
          if (score < bestScore) {
            bestScore = score;
            aimedGhost = { id: g.id, type: g.type, photographed: Boolean(g.photographed), dist };
          }
        }
      }

      this.callbacks.onProximityUpdate(
        nearestDanger,
        anyBerserk,
        this.localX,
        this.localY,
        this.localZ,
        this.localYaw,
        nearbyProp,
        nearbyBreach,
        aimedGhost,
      );
      this.callbacks.onAudioSpatialUpdate?.(
        this.localX,
        this.localZ,
        this.localYaw,
        this.serverGhosts,
        this.localIsGhost,
      );
    }
  }

  private updateSceneVisuals(dt: number, elapsedSec: number): void {
    const smoothK = 14;

    // Interpolate & animate Remote Survivors (articulated limbs, crouch & status ring)
    for (const p of this.serverPlayers) {
      const rig = this.playerRigs.get(p.id);
      if (!rig) continue;
      const nx = THREE.MathUtils.damp(rig.group.position.x, p.x, smoothK, dt);
      const nz = THREE.MathUtils.damp(rig.group.position.z, p.z, smoothK, dt);
      const mot = this.remoteMotion.get(p.id) ?? { prevX: nx, prevZ: nz, stride: 0 };
      const stepDist = Math.hypot(nx - mot.prevX, nz - mot.prevZ);
      mot.prevX = nx;
      mot.prevZ = nz;
      if (p.isMoving || stepDist > 0.004) {
        mot.stride += (p.isSprinting ? 14 : 9.5) * dt;
      } else {
        mot.stride = THREE.MathUtils.damp(mot.stride, Math.round(mot.stride / Math.PI) * Math.PI, 8, dt);
      }
      this.remoteMotion.set(p.id, mot);

      rig.group.position.x = nx;
      rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, p.y ?? 0, smoothK, dt);
      rig.group.position.z = nz;
      rig.group.rotation.y = p.yaw;

      const swingAmp = p.isMoving ? (p.isSprinting ? 0.62 : 0.42) : 0;
      const s = Math.sin(mot.stride) * swingAmp;
      rig.legL.rotation.x = s;
      rig.legR.rotation.x = -s;
      rig.armL.rotation.x = -s * 0.7;
      rig.armR.rotation.x = s * 0.45 - 0.35; // Holds brass lantern forward
      rig.bodyRoot.position.y = THREE.MathUtils.damp(rig.bodyRoot.position.y, p.isCrouching ? -0.26 : 0, 10, dt);
      rig.lanternGlow.position.y = 0.0 + Math.sin(elapsedSec * 5 + p.colorIndex) * 0.015;

      const statusMat = rig.statusRing.material as THREE.MeshBasicMaterial;
      if (p.cursedTimer > 0) {
        statusMat.color.setHex(0xf43f5e);
        statusMat.opacity = 0.72 + Math.sin(elapsedSec * 8) * 0.2;
      } else if (p.slowTimer > 0) {
        statusMat.color.setHex(0xfb923c);
        statusMat.opacity = 0.72;
      } else {
        statusMat.opacity = 0;
      }

      // Ghost players cannot see survivor nameplates; survivors see teammate nameplates fade out with distance
      const labelMat = rig.labelSprite.material as THREE.SpriteMaterial;
      if (this.localIsGhost) {
        labelMat.opacity = 0;
        rig.labelSprite.visible = false;
      } else {
        const labelDist = Math.hypot(
          nx - this.localX,
          rig.group.position.y - this.localY,
          nz - this.localZ,
        );
        if (labelDist >= NAMEPLATE_FADE_END_DIST) {
          labelMat.opacity = 0;
          rig.labelSprite.visible = false;
        } else {
          const t = THREE.MathUtils.clamp(
            (labelDist - NAMEPLATE_FULL_DIST) / (NAMEPLATE_FADE_END_DIST - NAMEPLATE_FULL_DIST),
            0,
            1,
          );
          const opacity = 1 - t * t * (3 - 2 * t);
          labelMat.opacity = opacity;
          rig.labelSprite.visible = opacity > 0.01;
          rig.labelSprite.scale.set(2.0, 0.5, 1);
          rig.labelSprite.position.y = 2.42;
        }
      }
    }

    // Update local player avatar rig when developer third-person camera is active
    if (this.thirdPersonMode && (this.mode === 'playing' || this.mode === 'paused') && (this.localAlive || this.localIsGhost)) {
      this.ensureLocalAvatarRig();
      if (this.localIsGhost && this.localGhostRig) {
        const gRig = this.localGhostRig;
        gRig.group.visible = true;
        gRig.group.position.set(this.localX, this.localY, this.localZ);
        gRig.group.rotation.y = this.localYaw + Math.PI;
        const isPaused = this.localGhostMotion.catchCooldown > 0 || this.localGhostMotion.stunTimer > 0;
        const isSlowed = this.localGhostMotion.slowTimer > 0;
        if (gRig.type === 'A' || gRig.type === 'B' || gRig.type === 'C' || gRig.type === 'P') {
          const moved = Math.hypot(
            this.localX - this.localGhostAnimState.prevX,
            this.localZ - this.localGhostAnimState.prevZ,
          );
          const justAttacked =
            this.localGhostMotion.catchCooldown > 0.2 && this.localGhostAnimState.prevCatchCd <= 0.01;
          this.localGhostAnimState.prevX = this.localX;
          this.localGhostAnimState.prevZ = this.localZ;
          this.localGhostAnimState.prevCatchCd = this.localGhostMotion.catchCooldown;
          gRig.glbController?.update(dt, { isMoving: moved > 0.004, isPaused, justAttacked });
        } else {
          const floatY = isPaused ? -0.18 : Math.sin(elapsedSec * 3.4 + this.localX) * 0.16;
          gRig.bodyMesh.position.y = floatY;
          const sway = isPaused ? 0.08 : Math.sin(elapsedSec * 3.4) * 0.22;
          if (gRig.armL) gRig.armL.rotation.x = -0.55 + sway;
          if (gRig.armR) gRig.armR.rotation.x = -0.55 - sway;
          if (gRig.headGroup) {
            gRig.headGroup.position.y = 1.66 + floatY * 0.6;
            gRig.headGroup.rotation.z = isPaused ? 0.22 : Math.sin(elapsedSec * 2.1 + this.localZ) * 0.09;
          }
          if (gRig.lanternPivot) gRig.lanternPivot.rotation.z = Math.sin(elapsedSec * 3.8) * 0.24;
          if (gRig.shackleRing) gRig.shackleRing.rotation.y += dt * (this.localGhostMotion.berserk ? 3.5 : 1.1);
        }
        const haloMat = gRig.cooldownHalo.material as THREE.MeshBasicMaterial;
        if (this.localGhostMotion.catchCooldown > 0) {
          haloMat.color.setHex(0xfacc15);
          haloMat.opacity = 0.72;
          gRig.cooldownHalo.rotation.z += dt * 1.4;
        } else if (this.localGhostMotion.stunTimer > 0) {
          haloMat.color.setHex(0xc084fc);
          haloMat.opacity = 0.85;
          gRig.cooldownHalo.rotation.z -= dt * 3.2;
        } else {
          haloMat.opacity = 0;
        }
        const slowMat = gRig.slowRing.material as THREE.MeshBasicMaterial;
        if (isSlowed && !isPaused) {
          slowMat.opacity = 0.62 + Math.sin(elapsedSec * 7) * 0.18;
          gRig.slowRing.rotation.z -= dt * 2.2;
        } else {
          slowMat.opacity = 0;
        }
      } else if (!this.localIsGhost && this.localPlayerRig) {
        const pRig = this.localPlayerRig;
        pRig.group.visible = true;
        pRig.labelSprite.visible = false;
        pRig.group.position.set(this.localX, this.localY, this.localZ);
        pRig.group.rotation.y = this.localYaw;
        const moving = this.localMotion.isMoving;
        if (moving) {
          this.localStride += (this.localMotion.isSprinting ? 14 : 9.5) * dt;
        } else {
          this.localStride = THREE.MathUtils.damp(
            this.localStride,
            Math.round(this.localStride / Math.PI) * Math.PI,
            8,
            dt,
          );
        }
        const swingAmp = moving ? (this.localMotion.isSprinting ? 0.62 : 0.42) : 0;
        const s = Math.sin(this.localStride) * swingAmp;
        pRig.legL.rotation.x = s;
        pRig.legR.rotation.x = -s;
        pRig.armL.rotation.x = -s * 0.7;
        pRig.armR.rotation.x = s * 0.45 - 0.35;
        pRig.bodyRoot.position.y = THREE.MathUtils.damp(
          pRig.bodyRoot.position.y,
          this.localMotion.isCrouching ? -0.26 : 0,
          10,
          dt,
        );
        pRig.lanternGlow.position.y = -0.55 + Math.sin(elapsedSec * 5 + this.localPlayerColorIndex) * 0.015;
        const statusMat = pRig.statusRing.material as THREE.MeshBasicMaterial;
        if (this.localMotion.cursedTimer > 0) {
          statusMat.color.setHex(0xf43f5e);
          statusMat.opacity = 0.72 + Math.sin(elapsedSec * 8) * 0.2;
        } else if (this.localMotion.slowTimer > 0) {
          statusMat.color.setHex(0xfb923c);
          statusMat.opacity = 0.72;
        } else {
          statusMat.opacity = 0;
        }
      }
    } else {
      if (this.localPlayerRig) this.localPlayerRig.group.visible = false;
      if (this.localGhostRig) this.localGhostRig.group.visible = false;
    }

    // Interpolate & animate Ghosts (A, B, C)
    for (const g of this.serverGhosts) {
      const rig = this.ghostRigs.get(g.id);
      if (!rig) continue;
      rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, g.x, smoothK, dt);
      rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, g.y ?? 0, smoothK, dt);
      rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, g.z, smoothK, dt);
      rig.group.rotation.y = g.controllerId ? g.yaw + Math.PI : g.yaw;

      const isPaused = g.catchCooldown > 0 || g.stunTimer > 0;
      const isSlowed = g.slowTimer > 0;
      if (rig.type === 'A' || rig.type === 'B' || rig.type === 'C' || rig.type === 'P') {
        const anim = this.ghostAnimState.get(g.id) ?? {
          prevX: rig.group.position.x,
          prevZ: rig.group.position.z,
          prevCatchCd: g.catchCooldown,
        };
        const moved = Math.hypot(
          rig.group.position.x - anim.prevX,
          rig.group.position.z - anim.prevZ,
        );
        const justAttacked = g.catchCooldown > 0.2 && anim.prevCatchCd <= 0.01;
        anim.prevX = rig.group.position.x;
        anim.prevZ = rig.group.position.z;
        anim.prevCatchCd = g.catchCooldown;
        this.ghostAnimState.set(g.id, anim);

        const isMoving =
          moved > 0.004 ||
          g.state === 'chasing' ||
          g.state === 'wandering' ||
          g.state === 'phase_wander' ||
          g.state === 'berserk';
        rig.glbController?.update(dt, { isMoving, isPaused, justAttacked });
      } else {
        const floatY = isPaused ? -0.18 : Math.sin(elapsedSec * 3.4 + g.x) * 0.16;
        rig.bodyMesh.position.y = floatY;

        // Limb & head haunt motion
        const sway = isPaused ? 0.08 : Math.sin(elapsedSec * (g.state === 'chasing' ? 6.2 : 2.6)) * 0.22;
        if (rig.armL) rig.armL.rotation.x = -0.55 + sway;
        if (rig.armR) rig.armR.rotation.x = -0.55 - sway;
        if (rig.headGroup) {
          rig.headGroup.position.y = 1.66 + floatY * 0.6;
          rig.headGroup.rotation.z = isPaused ? 0.22 : Math.sin(elapsedSec * 2.1 + g.z) * 0.09;
        }
        if (rig.lanternPivot) {
          rig.lanternPivot.rotation.z = Math.sin(elapsedSec * 3.8) * 0.24;
        }
        if (rig.shackleRing) {
          rig.shackleRing.rotation.y += dt * (g.berserk ? 3.5 : 1.1);
        }
      }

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

      // Terrain slow ring (oil brazier / ward gong)
      const slowMat = rig.slowRing.material as THREE.MeshBasicMaterial;
      if (isSlowed && !isPaused) {
        slowMat.opacity = 0.62 + Math.sin(elapsedSec * 7) * 0.18;
        rig.slowRing.rotation.z -= dt * 2.2;
      } else {
        slowMat.opacity = 0;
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

      if (rig.remnantAura) {
        rig.remnantAura.visible = !g.photographed;
        if (!g.photographed) {
          rig.remnantAura.rotation.z += dt * 1.9;
          const auraBaseY =
            rig.type === 'A'
              ? 2.45 * 1.5
              : rig.type === 'B'
                ? 2.86 * 1.5
                : rig.type === 'C'
                  ? 2.75 * 1.5
                  : rig.type === 'P'
                    ? 2.65 * 1.5
                    : 2.86;
          rig.remnantAura.position.y = auraBaseY + Math.sin(elapsedSec * 4 + g.x) * 0.1;
          const auraMat = rig.remnantAura.material as THREE.MeshBasicMaterial;
          auraMat.opacity = 0.62 + Math.sin(elapsedSec * 5.2) * 0.22;
        }
      }
    }

    // Animate Interactive Terrain Props (barricades, oil braziers, ward gongs)
    for (const prop of this.serverInteractables) {
      const rig = this.interactableRigs.get(prop.id);
      if (!rig) continue;
      // Local countdown fallback for smooth 60fps animation between snapshots
      if (this.mode === 'playing') {
        prop.activeTimer = Math.max(0, prop.activeTimer - dt);
        prop.cooldownTimer = Math.max(0, prop.cooldownTimer - dt);
      }
      const isReady = prop.activeTimer <= 0 && prop.cooldownTimer <= 0;
      const readyMat = rig.readyRing.material as THREE.MeshBasicMaterial;
      readyMat.opacity = isReady ? 0.34 + Math.sin(elapsedSec * 3.5) * 0.12 : 0.06;

      if (prop.kind === 'barricade' && rig.gateLeaf) {
        const targetY = prop.activeTimer > 0 ? 0.02 : 3.6;
        rig.gateLeaf.position.y = THREE.MathUtils.damp(rig.gateLeaf.position.y, targetY, 14, dt);
      } else if (prop.kind === 'brazier' && rig.flameGroup) {
        rig.flameGroup.visible = prop.activeTimer > 0;
        if (prop.activeTimer > 0) {
          rig.flameGroup.rotation.y += dt * 2.4;
          const sc = 0.94 + Math.sin(elapsedSec * 15) * 0.08;
          rig.flameGroup.scale.set(1, sc, 1);
        }
      } else if (prop.kind === 'ward_gong') {
        if (rig.gongDisc) {
          rig.gongDisc.rotation.z =
            prop.activeTimer > 0 ? Math.sin(elapsedSec * 18) * (prop.activeTimer / 3.5) * 0.25 : 0;
        }
        if (rig.waveRing) {
          const wMat = rig.waveRing.material as THREE.MeshBasicMaterial;
          if (prop.activeTimer > 0) {
            const frac = 1 - prop.activeTimer / 3.5;
            const scale = 1 + frac * 9.5;
            rig.waveRing.scale.setScalar(scale);
            wMat.opacity = Math.max(0, (1 - frac) * 0.72);
          } else {
            wMat.opacity = 0;
          }
        }
      }
    }

    // Animate floating items
    for (const entry of this.itemMeshes.values()) {
      const bob = entry.bob;
      if (bob) {
        bob.rotation.y += dt * 1.8;
        bob.position.y = 0.95 + Math.sin(elapsedSec * 3.0 + entry.mesh.position.x) * 0.16;
      }
    }

    // Animate active Decoy Bells sound waves
    for (const entry of this.decoyMeshes.values()) {
      const wave = entry.wave;
      if (wave) {
        const s = 1 + ((elapsedSec * 2.5) % 1) * 3.2;
        wave.scale.setScalar(s);
        (wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 - ((elapsedSec * 2.5) % 1) * 0.8);
      }
    }

    // Animate armed Snare Traps & Mist Clouds
    for (const entry of this.trapMeshes.values()) {
      if (entry.sigil) entry.sigil.rotation.z += dt * 1.4;
    }
    for (const entry of this.mistMeshes.values()) {
      const dome = entry.dome;
      if (dome) {
        dome.rotation.y += dt * 0.65;
        const pulse = 0.94 + Math.sin(elapsedSec * 2.8) * 0.06;
        dome.scale.set(pulse, 0.45, pulse);
      }
    }

    // Animate Malice Breaches (惡念缺口)
    for (const entry of this.breachMeshes.values()) {
      const { mesh, core, ring, pillar, shards } = entry;
      const sealed = Boolean(mesh.userData.sealed);
      if (core) {
        core.rotation.y += dt * (sealed ? 0.5 : 2.3);
        core.position.y = (sealed ? 1.25 : 1.9) + Math.sin(elapsedSec * 3.1 + mesh.position.x) * 0.16;
        const cMat = core.material as THREE.MeshStandardMaterial;
        if (sealed) {
          cMat.emissive.setHex(0x10b981);
          cMat.emissiveIntensity = 0.65;
          core.scale.set(0.45, 1.15, 0.25);
        } else {
          cMat.emissive.setHex(0xe11d48);
          cMat.emissiveIntensity = 2.0 + Math.sin(elapsedSec * 5.4) * 0.5;
          core.scale.set(0.75, 2.35, 0.36);
        }
      }
      if (ring) {
        ring.rotation.z += dt * (sealed ? 0.4 : -1.8);
        const rMat = ring.material as THREE.MeshBasicMaterial;
        rMat.color.setHex(sealed ? 0x34d399 : 0xe11d48);
        rMat.opacity = sealed ? 0.24 : 0.65 + Math.sin(elapsedSec * 4.2) * 0.18;
      }
      if (pillar) {
        const pMat = pillar.material as THREE.MeshBasicMaterial;
        pMat.color.setHex(sealed ? 0x10b981 : 0xbe123c);
        pMat.opacity = sealed ? 0.05 : 0.24 + Math.sin(elapsedSec * 3.8) * 0.06;
      }
      if (shards) {
        shards.visible = !sealed;
        if (!sealed) {
          shards.rotation.y -= dt * 1.45;
        }
      }
    }

    // Animate Dropped Remnants (掉落殘念)
    for (const entry of this.remnantMeshes.values()) {
      const { mesh, orb, halo } = entry;
      const yBob = 1.05 + Math.sin(elapsedSec * 3.6 + mesh.position.x) * 0.18;
      if (orb) {
        orb.rotation.y += dt * 2.6;
        orb.position.y = yBob;
      }
      if (halo) {
        halo.rotation.x += dt * 1.8;
        halo.rotation.y -= dt * 2.1;
        halo.position.y = yBob;
      }
    }

    // Animate Act 4 Escape Rift (回歸現實之裂隙)
    if (this.escapeRiftMesh && this.escapeRiftMesh.visible && this.escapeRiftParts) {
      const { portalRing, innerRing, vortex } = this.escapeRiftParts;
      if (portalRing) portalRing.rotation.y += dt * 1.1;
      if (innerRing) {
        innerRing.rotation.y -= dt * 2.1;
        innerRing.rotation.z += dt * 1.6;
      }
      if (vortex) {
        const s = 0.94 + Math.sin(elapsedSec * 4.5) * 0.07;
        vortex.scale.setScalar(s);
        vortex.rotation.y += dt * 1.1;
      }
    }

    // Update Factory GLB lamp pool & flicker effects every frame using player/camera position
    if (this.envHandle?.update) {
      if (this.mode === 'tour') {
        this._viewerPos.copy(this.camera.position);
      } else {
        this._viewerPos.set(this.localX, this.localY + this.localEyeY, this.localZ);
      }
      this.envHandle.update(elapsedSec, this._viewerPos);
    }

    // Animate floating Will-o'-the-Wisps & flickering bell tower light (ancient_village only)
    if (this.currentMapId === 'ancient_village') {
      if (this.wispGroup) {
        const children = this.wispGroup.children;
        for (let i = 0; i < children.length; i++) {
          const child = children[i];
          const ud = child.userData as { baseY?: number; phase?: number };
          if (ud.baseY !== undefined && ud.phase !== undefined) {
            child.position.y = ud.baseY + Math.sin(elapsedSec * 1.6 + ud.phase) * 0.45;
          }
        }
      }
      this.bellLight.intensity = this.disableLightFlicker
        ? 15
        : 15 + Math.sin(elapsedSec * 7.3) * 2.2 + Math.cos(elapsedSec * 13.1) * 1.1;
    }

    // Handheld lantern lighting, occasional sudden dimming, dynamic visibility range & viewmodel sway
    const danger = this.mode === 'playing' ? this.localNearestDanger : 999;
    const berserk = this.mode === 'playing' && this.localAnyBerserk;
    const villageOutdoor = this.currentMapId === 'ancient_village';
    let flashBoost = 0;
    if (this.photoFlashTimer > 0) {
      this.photoFlashTimer = Math.max(0, this.photoFlashTimer - dt);
      flashBoost = this.photoFlashTimer / 0.22;
    }

    if (this.localIsGhost) {
      const ghostFlashBase = 58;
      this.playerFlashlight.intensity = ghostFlashBase + flashBoost * 120;
      this.playerLanternLight.intensity = 14;
      this.playerLanternLight.distance = 22;
      if (villageOutdoor) {
        const baseFog = this.localMotion.devFlyMode && this.localY > 4 ? 0.011 : 0.028;
        const targetFog =
          this.localGhostType === 'C' && !this.localGhostMotion.berserk ? baseFog * 0.72 : baseFog * 0.9;
        this.fog.density = THREE.MathUtils.damp(this.fog.density, targetFog, 3, dt);
      }
    } else if (this.mode === 'playing' && this.localAlive) {
      // No forward flashlight beam for human survivors — all light comes from the left-hand lantern
      this.playerFlashlight.intensity = 0;

      if (this.disableLightFlicker) {
        this.lanternTargetFactor = 1.0;
        this.lanternDipUntil = 0;
        this.lanternFactor = THREE.MathUtils.damp(this.lanternFactor, 1.0, 8, dt);
      } else {
        // Occasional sudden lantern dips even with no ghost nearby; never drops to pitch black
        if (elapsedSec >= this.lanternDipUntil && elapsedSec >= this.lanternNextDipAt) {
          const highDanger = danger < 11 || berserk;
          const dipMin = highDanger ? 0.34 : 0.4;
          this.lanternTargetFactor = dipMin + Math.random() * 0.14;
          this.lanternDipUntil = elapsedSec + (highDanger ? 0.26 + Math.random() * 0.65 : 0.3 + Math.random() * 0.55);
          this.lanternNextDipAt =
            this.lanternDipUntil + (highDanger ? 1.8 + Math.random() * 2.5 : 4.2 + Math.random() * 5.0);
        } else if (elapsedSec >= this.lanternDipUntil) {
          this.lanternTargetFactor = 1.0;
        }

        const breath = Math.sin(elapsedSec * 5.4) * 0.032 + Math.sin(elapsedSec * 12.1) * 0.018;
        const dipJitter =
          elapsedSec < this.lanternDipUntil ? Math.sin(elapsedSec * 39) * Math.sin(elapsedSec * 17.3) * 0.07 : 0;
        const desiredFactor = THREE.MathUtils.clamp(this.lanternTargetFactor + breath + dipJitter, 0.34, 1.06);
        const dampRate = desiredFactor < this.lanternFactor ? 16 : 7.5;
        this.lanternFactor = THREE.MathUtils.damp(this.lanternFactor, desiredFactor, dampRate, dt);
      }

      const norm = THREE.MathUtils.clamp((this.lanternFactor - 0.34) / 0.66, 0, 1);
      // Expanded, brighter player-centered lantern with smooth physical outward attenuation (decay = 1.65)
      const minInt = villageOutdoor ? 38.0 : 40.0;
      const maxInt = villageOutdoor ? 74.0 : 80.0;
      const minDist = villageOutdoor ? 32.0 : 28.0;
      const maxDist = villageOutdoor ? 56.0 : 50.0;

      this.playerLanternLight.decay = 1.65;
      this.playerLanternLight.intensity = THREE.MathUtils.lerp(minInt, maxInt, norm) + flashBoost * 105;
      this.playerLanternLight.distance = THREE.MathUtils.lerp(minDist, maxDist, norm) + flashBoost * 16;
      this.playerLanternLight.color.setHex(norm < 0.35 ? 0xf8b058 : 0xffd08c);

      // Calibrated fog density so center illumination is bright & wide while tapering naturally into darkness
      const flyClear = villageOutdoor && this.localMotion.devFlyMode && this.localY > 4;
      const brightFog = flyClear ? 0.009 : villageOutdoor ? 0.015 : 0.020;
      const dimFog = flyClear ? 0.014 : villageOutdoor ? 0.027 : 0.035;
      let targetFogDensity = THREE.MathUtils.lerp(dimFog, brightFog, norm);
      if (berserk) targetFogDensity += 0.007;
      else if (danger < 12) targetFogDensity += 0.004;
      this.fog.density = THREE.MathUtils.damp(this.fog.density, targetFogDensity, 4.5, dt);

      // Animate right-hand handheld lantern viewmodel (sway, walk bob, pendulum inertia, flame sync)
      if (!this._vmHasPrevAngles) {
        this.lanternLastYaw = this.localYaw;
        this.lanternLastPitch = this.localPitch;
        this._vmHasPrevAngles = true;
      }
      const dYaw = THREE.MathUtils.clamp(this.localYaw - this.lanternLastYaw, -0.25, 0.25);
      const dPitch = THREE.MathUtils.clamp(this.localPitch - this.lanternLastPitch, -0.25, 0.25);
      this.lanternLastYaw = this.localYaw;
      this.lanternLastPitch = this.localPitch;
      this.lanternSwayX = THREE.MathUtils.damp(this.lanternSwayX + dYaw * 0.45, 0, 7, dt);
      this.lanternSwayY = THREE.MathUtils.damp(this.lanternSwayY + dPitch * 0.35, 0, 7, dt);

      const moveAmt = this.localMotion.isMoving ? (this.localMotion.isSprinting ? 1.0 : 0.6) : 0;
      const bobX = Math.cos(this.localWalkPhase * 0.5) * 0.022 * moveAmt;
      const bobY = Math.abs(Math.sin(this.localWalkPhase * 0.5)) * 0.028 * moveAmt;
      const idleBreathY = Math.sin(elapsedSec * 1.9) * 0.008;

      this.lanternRoot.position.set(
        0.56 + bobX + THREE.MathUtils.clamp(this.lanternSwayX * 0.08, -0.05, 0.05),
        -0.42 - bobY + idleBreathY + THREE.MathUtils.clamp(this.lanternSwayY * 0.06, -0.04, 0.04),
        -0.92,
      );
      this.lanternBodyPivot.rotation.z =
        THREE.MathUtils.clamp(-this.lanternSwayX * 0.9, -0.28, 0.28) +
        Math.sin(elapsedSec * 2.1) * 0.025 +
        Math.sin(this.localWalkPhase * 0.5) * 0.065 * moveAmt;
      this.lanternBodyPivot.rotation.x =
        THREE.MathUtils.clamp(this.lanternSwayY * 0.7, -0.2, 0.2) + 0.04 * moveAmt;

      const flameScale = 0.58 + norm * 0.58 + Math.sin(elapsedSec * 16.5) * 0.08;
      this.lanternFlameCore.scale.set(0.78 + norm * 0.32, flameScale, 0.78 + norm * 0.32);
      this.lanternFlameInner.scale.set(0.72 + norm * 0.28, 1.2 + norm * 0.58, 0.72 + norm * 0.28);
      this.lanternGlassMat.emissiveIntensity = 0.72 + norm * 1.65 + flashBoost * 1.8;
      this.lanternVmLight.intensity = 0.85 + norm * 2.15 + flashBoost * 2.0;
    } else {
      // Tour or spectator mode: keep gentle warm ambient lantern without narrow flashlight beam
      this.playerFlashlight.intensity = 0;
      this.playerLanternLight.intensity = 14;
      this.playerLanternLight.distance = 28;
      const baseFog = villageOutdoor ? 0.028 : 0.038;
      this.fog.density = THREE.MathUtils.damp(this.fog.density, baseFog, 3, dt);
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
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.exitPointerLock();
    if (this.envHandle) {
      this.envHandle.dispose();
      this.envHandle = null;
      this.envGroup = null;
    }
    this.roomEnvTexture.dispose();
    for (const rig of this.ghostRigs.values()) rig.disposeGlb?.();
    this.ghostRigs.clear();
    this.ghostAnimState.clear();
    this.clearLocalAvatarRigs();
    for (const g of this.lanternGeometries) g.dispose();
    for (const m of this.lanternMaterials) m.dispose();
    this.lanternGeometries = [];
    this.lanternMaterials = [];
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
