import {
  FACTORY_ESCAPE_RIFT,
  FACTORY_ITEM_SPOTS,
  FACTORY_RESPAWN_POLYGON,
  GHOST_RADIUS,
  PLAYER_RADIUS,
  VILLAGE_FLOOR_2_Y,
  VILLAGE_FLOOR_3_Y,
  areEntitiesSeparatedVertically,
  buildEffectiveObstacles,
  createRng,
  findRandomClearPoint,
  generateMaliceBreaches,
  generateMapInteractables,
  generateMapObstacles,
  getArenaHalf,
  getElevationAt,
  getFloorIndex,
  getFloorSurfaceY,
  getGhostSpawnAnchors,
  getPlayerSpawnZones,
  hasLineOfSight,
  isPointOnAnyRamp,
  pickRandomNavigablePoint,
  resolveCircleObstacles,
  resolveGhostNavigationWaypoint,
} from './mapGen';
import {
  MAP_CATALOG,
  type DevCommand,
  type GameMatchState,
  type GhostConfig,
  type GhostState,
  type GhostType,
  type InteractableProp,
  type ItemType,
  type MaliceBreach,
  type MapId,
  type MapItem,
  type Obstacle,
  type PlayerInput,
  type PlayerState,
  type SimEvent,
} from './types';

export const FIXED_SIM_DT = 1 / 30; // 30Hz authoritative tick & client prediction step

export const MATCH_DURATION_SECONDS = 300; // Default 5 minutes
export const MIN_MATCH_DURATION_SECONDS = 60; // 1 minute minimum
export const MAX_MATCH_DURATION_SECONDS = 1800; // 30 minutes maximum
export const MATCH_DURATION_STEP_SECONDS = 60; // 1 minute step
export const MIN_TOTAL_GHOSTS = 3; // At least 3 ghosts & 3 Malice Breaches per match

export function sanitizeMatchDuration(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return MATCH_DURATION_SECONDS;
  }
  const rounded = Math.round(raw);
  return Math.max(MIN_MATCH_DURATION_SECONDS, Math.min(MAX_MATCH_DURATION_SECONDS, rounded));
}
export const PLAYER_MAX_LIVES = 2;
export const GHOST_CATCH_COOLDOWN = 5.0; // 5s pause after catching a player
export const GHOST_CATCH_DISTANCE = 1.45;
export const PLAYER_RESPAWN_INVULN = 3.0;

// Jump & Falling Gravity Physics (snappy apex with faster downward fall back to ground)
export const PLAYER_JUMP_VELOCITY = 7.4;
export const PLAYER_GRAVITY = 19.5;
export const PLAYER_FALL_GRAVITY_MULT = 1.85;
export const PLAYER_TERMINAL_FALL = -28.0;

// Stamina recovery delay after full depletion (must stop moving for 2 seconds)
export const STAMINA_EXHAUST_RECOVERY_DELAY = 2.0;

// Photography & Malice Breach Constants
export const PHOTO_RANGE = 13.0;
export const PHOTO_HALF_FOV = Math.PI / 4.2; // ~43 deg half cone
export const PHOTO_COOLDOWN = 10.0;
export const PHOTO_FLINCH_STUN = 1.0;
export const BREACH_SEAL_RADIUS = 3.6;
export const REMNANT_PICKUP_RADIUS = 1.9;
export const ESCAPE_RIFT_RADIUS = 3.8;

// Movement speeds (m/s)
export const PLAYER_WALK_SPEED = 5.8;
export const PLAYER_SPRINT_SPEED = 8.9;
export const PLAYER_CROUCH_SPEED = 3.2;
export const PLAYER_SPEED_BOOST_MULT = 1.5;
export const PLAYER_SLOW_MULT = 0.45;

// Ghost A (聽音鬼) constants
export const GHOST_A_SPEED = 6.7;
export const GHOST_A_SCAN_INTERVAL = 5.0; // Every 5s detects nearest moving player

// Ghost B (凝視鬼) constants
export const GHOST_B_WANDER_SPEED = 4.2;
export const GHOST_B_CHASE_SPEED = 6.9;
export const GHOST_B_VISION_RANGE = 28.0;
export const GHOST_B_HALF_FOV = Math.PI / 3; // 120 deg full cone
export const GHOST_B_LOST_SIGHT_TIMEOUT = 3.0; // Must leave sight for 3s to stop chase

// Ghost C (穿牆狂暴鬼) constants
export const GHOST_C_DRIFT_SPEED = 2.6; // Slow drift while phasing through walls
export const GHOST_C_BERSERK_SPEED = 7.5; // Fast chase during berserk (cannot phase walls)
export const GHOST_C_DECISION_INTERVAL = 10.0; // Every 10s pick new point & roll berserk
export const GHOST_C_BERSERK_CHANCE = 0.45;
export const GHOST_C_BERSERK_DURATION = 10.0;

// Item constants
export const ITEM_PICKUP_RADIUS = 1.4;
export const ITEM_RESPAWN_TIME = 30.0;
export const SPEED_ITEM_DURATION = 6.0;
export const STEALTH_ITEM_DURATION = 7.0;
export const FLASH_ITEM_RADIUS = 15.0;
export const FLASH_STUN_DURATION = 4.0;
export const DECOY_BELL_DURATION = 8.0;
export const CURSE_BELL_DURATION = 7.0;
export const SWAP_SHIELD_DURATION = 1.8;
export const SNARE_TRAP_DURATION = 35.0;
export const SNARE_TRAP_ARM_DELAY = 1.0;
export const SNARE_TRAP_TRIGGER_RADIUS = 1.65;
export const SNARE_TRAP_SLOW_DURATION = 4.5;
export const SNARE_TRAP_GHOST_STUN = 2.5;
export const MIST_CLOUD_DURATION = 8.5;
export const MIST_CLOUD_RADIUS = 7.5;
export const MIST_BLIND_DURATION = 4.5;

// Interactive terrain prop constants
export const INTERACT_RADIUS = 3.5;
export const BARRICADE_ACTIVE_DURATION = 6.5;
export const BARRICADE_COOLDOWN = 20.5;
export const BRAZIER_ACTIVE_DURATION = 6.0;
export const BRAZIER_COOLDOWN = 20.0;
export const BRAZIER_RADIUS = 5.0;
export const BRAZIER_SEAR_STUN = 1.6;
export const GONG_ACTIVE_DURATION = 3.5;
export const GONG_COOLDOWN = 18.0;
export const GONG_STUN_RADIUS = 11.5;
export const GONG_STUN_DURATION = 2.2;
export const GONG_SLOW_DURATION = 4.5;
export const GHOST_SLOW_MULT = 0.45;

const ITEM_POOL: ItemType[] = [
  'speed',
  'stealth',
  'flash',
  'decoy',
  'curse_bell',
  'swap_talisman',
  'snare_trap',
  'mist_bomb',
];

export const MAX_AI_GHOST_PER_TYPE = 6;
export const GHOST_PLAYER_A_SPEED = 7.2;
export const GHOST_PLAYER_B_SPEED = 6.9;
export const GHOST_PLAYER_P_SPEED = 6.9;
export const GHOST_PLAYER_C_DRIFT_SPEED = 5.4;
export const GHOST_PLAYER_C_BERSERK_SPEED = 8.4;
export const GHOST_C_ABILITY_COOLDOWN = 12.0;

export const DEV_FLY_VERTICAL_SPEED = 11.5;
export const DEV_SUPER_SPEED_MULT = 2.15;

export function sanitizeMapId(raw: unknown): MapId {
  return raw === 'ancient_village' ? 'ancient_village' : 'factory';
}

export function sanitizeGhostConfig(
  cfg?: Partial<GhostConfig>,
  playerGhostCountOrAllowZero: number | boolean = 0,
): GhostConfig {
  const clamp = (v: unknown, def: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : def;
    return Math.max(0, Math.min(MAX_AI_GHOST_PER_TYPE, n));
  };
  let countA = clamp(cfg?.countA, 1);
  let countB = clamp(cfg?.countB, 1);
  let countC = clamp(cfg?.countC, 1);

  const playerGhosts =
    typeof playerGhostCountOrAllowZero === 'number'
      ? Math.max(0, Math.floor(playerGhostCountOrAllowZero))
      : playerGhostCountOrAllowZero
        ? 1
        : 0;
  const minAiRequired = Math.max(0, MIN_TOTAL_GHOSTS - playerGhosts);

  // Enforce at least MIN_TOTAL_GHOSTS (3) total ghosts in every match!
  while (countA + countB + countC < minAiRequired) {
    if (countA <= countB && countA <= countC && countA < MAX_AI_GHOST_PER_TYPE) {
      countA++;
    } else if (countB <= countC && countB < MAX_AI_GHOST_PER_TYPE) {
      countB++;
    } else if (countC < MAX_AI_GHOST_PER_TYPE) {
      countC++;
    } else {
      break;
    }
  }
  return { countA, countB, countC };
}

export function createMatchState(params: {
  seed: number;
  mapId?: MapId;
  matchDuration?: number;
  ghostConfig: GhostConfig;
  players: Array<{ id: string; name: string; colorIndex: number }>;
  ghostPlayers?: Array<{ id: string; name: string; type: GhostType }>;
  isSolo?: boolean;
  devModeEnabled?: boolean;
}): GameMatchState {
  const rng = createRng(params.seed);
  const mapId = sanitizeMapId(params.mapId);
  const matchDuration = sanitizeMatchDuration(params.matchDuration);
  const ghostPlayers = params.ghostPlayers ?? [];
  const ghostConfig = sanitizeGhostConfig(params.ghostConfig, ghostPlayers.length);
  const obstacles = generateMapObstacles(params.seed, mapId);
  const interactables = generateMapInteractables(params.seed, mapId);

  const spawnZones = getPlayerSpawnZones(mapId);
  const players: PlayerState[] = params.players.map((p, idx) => {
    const spawn = spawnZones[idx % spawnZones.length];
    return {
      id: p.id,
      name: p.name,
      colorIndex: p.colorIndex,
      x: spawn.x,
      y: spawn.y ?? 0,
      vy: 0,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      lives: PLAYER_MAX_LIVES,
      maxLives: PLAYER_MAX_LIVES,
      alive: true,
      connected: true,
      stamina: 100,
      staminaExhausted: false,
      staminaIdleTimer: 0,
      isMoving: false,
      isSprinting: false,
      isCrouching: false,
      makingNoise: false,
      speedBoostTimer: 0,
      stealthTimer: 0,
      respawnInvulnTimer: 2.0,
      cursedTimer: 0,
      slowTimer: 0,
      blindTimer: 0,
      inventory: [],
      remnants: 0,
      photoCooldown: 0,
      photosTaken: 0,
      breachesSealed: 0,
      itemsUsed: 0,
      itemsPicked: 0,
      itemUsageBreakdown: {},
      survivalTime: 0,
      chasedTime: 0,
      propsActivated: 0,
      distanceTraveled: 0,
      timesCaught: 0,
      sabotagedCount: 0,
      lastInputSeq: 0,
      teleportSeq: 0,
    };
  });

  const ghostTypes: GhostType[] = [
    ...Array<GhostType>(ghostConfig.countA).fill('A'),
    ...Array<GhostType>(ghostConfig.countB).fill('B'),
    ...Array<GhostType>(ghostConfig.countC).fill('C'),
  ];

  const ghosts: GhostState[] = [];
  const ghostAnchors = getGhostSpawnAnchors(mapId);
  let ghostSpawnIdx = 0;

  // Player-controlled ghosts (optional in multiplayer)
  for (const gp of ghostPlayers) {
    const anchor = ghostAnchors[ghostSpawnIdx % ghostAnchors.length];
    ghostSpawnIdx += 1;
    const clearPos = resolveCircleObstacles(anchor.x, anchor.z, GHOST_RADIUS, obstacles, false, 0, mapId);
    ghosts.push({
      id: `ghost_p_${gp.id}`,
      type: gp.type,
      x: clearPos.x,
      y: 0,
      vy: 0,
      z: clearPos.z,
      yaw: Math.atan2(clearPos.x, clearPos.z), // facing inward toward plaza
      state:
        gp.type === 'P'
          ? 'wandering'
          : gp.type === 'A'
            ? 'listening'
            : gp.type === 'B'
              ? 'chasing'
              : 'phase_wander',
      targetId: null,
      catchCooldown: 0,
      stunTimer: 0,
      slowTimer: 0,
      photographed: false,
      photographedBy: null,
      scanTimer: 0,
      lostSightTimer: 0,
      lastKnownX: clearPos.x,
      lastKnownY: 0,
      lastKnownZ: clearPos.z,
      berserk: false,
      berserkTimer: 0,
      decisionTimer: GHOST_C_DECISION_INTERVAL,
      waypointX: 0,
      waypointY: 0,
      waypointZ: 0,
      stuckTimer: 0,
      lastCheckX: clearPos.x,
      lastCheckZ: clearPos.z,
      controllerId: gp.id,
      controllerName: gp.name,
      pitch: 0,
      lastInputSeq: 0,
      teleportSeq: 0,
      abilityCooldown: 0,
      caughtCount: 0,
      huntingTime: 0,
      distanceTraveled: 0,
    });
  }

  // AI system-controlled ghosts
  ghostTypes.forEach((type, idx) => {
    const anchor = ghostAnchors[ghostSpawnIdx % ghostAnchors.length];
    ghostSpawnIdx += 1;
    const clearPos = resolveCircleObstacles(anchor.x, anchor.z, GHOST_RADIUS, obstacles, false, 0, mapId);
    const wp = findRandomClearPoint(obstacles, rng, GHOST_RADIUS, [], mapId);
    ghosts.push({
      id: `ghost_${type}_${idx}`,
      type,
      x: clearPos.x,
      y: 0,
      vy: 0,
      z: clearPos.z,
      yaw: Math.atan2(-clearPos.x, -clearPos.z),
      state: type === 'A' ? 'listening' : type === 'B' ? 'wandering' : 'phase_wander',
      targetId: null,
      catchCooldown: 0,
      stunTimer: 0,
      slowTimer: 0,
      photographed: false,
      photographedBy: null,
      scanTimer: 0,
      lostSightTimer: 0,
      lastKnownX: clearPos.x,
      lastKnownY: 0,
      lastKnownZ: clearPos.z,
      berserk: false,
      berserkTimer: 0,
      decisionTimer: GHOST_C_DECISION_INTERVAL,
      waypointX: wp.x,
      waypointY: 0,
      waypointZ: wp.z,
      stuckTimer: 0,
      lastCheckX: clearPos.x,
      lastCheckZ: clearPos.z,
      controllerId: null,
      controllerName: null,
      caughtCount: 0,
      huntingTime: 0,
      distanceTraveled: 0,
    });
  });

  // Spawn mystery tactical & sabotage items across the map (48 on 2x expanded ancient_village + mansion floors, 32 on factory)
  const items: MapItem[] = [];
  const itemAvoid: Array<{ x: number; z: number; minDist: number }> = [];
  let itemIdx = 0;

  if (mapId === 'ancient_village') {
    // Guaranteed tactical loot inside all 3 floors of the Grand Ancient Mansion!
    const mansionLoot: Array<{ x: number; y: number; z: number; type: ItemType }> = [
      { x: -11, y: 0, z: -55, type: 'speed' },
      { x: 11, y: 0, z: -55, type: 'flash' },
      { x: -10, y: VILLAGE_FLOOR_2_Y, z: -48, type: 'stealth' },
      { x: 10, y: VILLAGE_FLOOR_2_Y, z: -48, type: 'decoy' },
      { x: -7, y: VILLAGE_FLOOR_3_Y, z: -42, type: 'flash' },
      { x: 7, y: VILLAGE_FLOOR_3_Y, z: -42, type: 'speed' },
    ];
    for (const ml of mansionLoot) {
      items.push({
        id: `item_${itemIdx++}`,
        type: ml.type,
        x: ml.x,
        y: ml.y,
        z: ml.z,
        active: true,
        respawnTimer: 0,
      });
    }
  }

  if (mapId === 'factory') {
    // Use curated 1F/2F itemSpots from factory_collision.json (shuffled deterministically)
    const spots = FACTORY_ITEM_SPOTS.slice();
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const factoryItemCount = Math.min(32, spots.length);
    for (let i = 0; i < factoryItemCount; i++) {
      const spot = spots[i];
      items.push({
        id: `item_${itemIdx++}`,
        type: ITEM_POOL[i % ITEM_POOL.length],
        x: spot.x,
        y: spot.y,
        z: spot.z,
        active: true,
        respawnTimer: 0,
      });
    }
  } else {
    const totalGroundItems = 42;
    const minSpacing = 18.0;
    for (let i = 0; i < totalGroundItems; i++) {
      const pos = findRandomClearPoint(obstacles, rng, 0.7, itemAvoid, mapId);
      itemAvoid.push({ x: pos.x, z: pos.z, minDist: minSpacing });
      items.push({
        id: `item_${itemIdx++}`,
        type: ITEM_POOL[i % ITEM_POOL.length],
        x: pos.x,
        y: 0,
        z: pos.z,
        active: true,
        respawnTimer: 0,
      });
    }
  }

  // Generate Malice Breaches (惡念缺口) strictly 1:1 with total ghost count (min 3)!
  const maliceBreaches = generateMaliceBreaches(params.seed, mapId, ghosts.length, obstacles);
  const initialEscapeRift =
    mapId === 'factory'
      ? { active: false, x: FACTORY_ESCAPE_RIFT.x, y: FACTORY_ESCAPE_RIFT.y, z: FACTORY_ESCAPE_RIFT.z }
      : { active: false, x: 0, y: 0, z: 0 };

  return {
    seed: params.seed,
    mapId,
    arenaHalf: getArenaHalf(mapId),
    phase: 'playing',
    matchDuration,
    timeRemaining: matchDuration,
    elapsed: 0,
    ghostConfig,
    devModeEnabled: Boolean(params.devModeEnabled),
    devFreezeGhosts: false,
    obstacles,
    interactables,
    maliceBreaches,
    droppedRemnants: [],
    escapeRift: initialEscapeRift,
    maliceAmp: 1.0,
    storyAct: 2,
    players,
    ghosts,
    items,
    decoys: [],
    traps: [],
    mistClouds: [],
    isSolo: Boolean(params.isSolo),
  };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Smart 3D multi-floor obstacle-avoidance steering for ghosts (supports 1F <-> 2F <-> 3F ramps & catwalks) */
function moveGhostWithObstacles(
  ghost: GhostState,
  targetX: number,
  targetZ: number,
  speed: number,
  dt: number,
  obstacles: GameMatchState['obstacles'],
  ignoreObstacles: boolean,
  mapId: MapId = 'factory',
  targetY = 0,
): void {
  const gy = ghost.y ?? 0;

  if (ignoreObstacles) {
    const dx = targetX - ghost.x;
    const dz = targetZ - ghost.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return;
    const step = Math.min(dist, speed * dt);
    const desiredYaw = Math.atan2(dx, dz);
    const nx = ghost.x + (dx / dist) * step;
    const nz = ghost.z + (dz / dist) * step;
    const resolved = resolveCircleObstacles(nx, nz, GHOST_RADIUS, obstacles, true, gy, mapId);
    ghost.x = resolved.x;
    ghost.z = resolved.z;
    ghost.y = getElevationAt(ghost.x, ghost.z, gy, mapId);
    ghost.yaw = desiredYaw;
    return;
  }

  // Route across staircases, mansion doorways, and Factory 2F catwalks when target is on another floor or across an atrium
  const nav = resolveGhostNavigationWaypoint(ghost.x, gy, ghost.z, targetX, targetY, targetZ, mapId);
  const steerX = nav.x;
  const steerZ = nav.z;

  const dx = steerX - ghost.x;
  const dz = steerZ - ghost.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return;

  const step = Math.min(dist, speed * dt);
  const desiredYaw = Math.atan2(dx, dz);

  const isStepSafeElevation = (nx: number, nz: number): boolean => {
    if (!nav.stayOnFloor) return true;
    const nextY = getElevationAt(nx, nz, gy, mapId);
    return nextY >= gy - 1.15;
  };

  // Try direct movement first
  const directX = ghost.x + (dx / dist) * step;
  const directZ = ghost.z + (dz / dist) * step;
  const directResolved = resolveCircleObstacles(directX, directZ, GHOST_RADIUS, obstacles, false, gy, mapId);
  const directProgress = Math.hypot(directResolved.x - ghost.x, directResolved.z - ghost.z);

  if (directProgress >= step * 0.65 && isStepSafeElevation(directResolved.x, directResolved.z)) {
    ghost.x = directResolved.x;
    ghost.z = directResolved.z;
    ghost.y = getElevationAt(ghost.x, ghost.z, gy, mapId);
    ghost.yaw = desiredYaw;
    return;
  }

  // If blocked by an obstacle or catwalk edge, probe angled steering directions
  const probeAngles = [0.55, -0.55, 1.1, -1.1, 1.65, -1.65, 2.2, -2.2];
  let bestX = ghost.x;
  let bestZ = ghost.z;
  let bestScore = -Infinity;
  let bestYaw = desiredYaw;

  if (isStepSafeElevation(directResolved.x, directResolved.z) && directProgress >= step * 0.2) {
    const newDist = Math.hypot(steerX - directResolved.x, steerZ - directResolved.z);
    bestScore = directProgress * 1.4 - (newDist - dist);
    bestX = directResolved.x;
    bestZ = directResolved.z;
  }

  for (const offset of probeAngles) {
    const yaw = desiredYaw + offset;
    const tx = ghost.x + Math.sin(yaw) * step;
    const tz = ghost.z + Math.cos(yaw) * step;
    const res = resolveCircleObstacles(tx, tz, GHOST_RADIUS, obstacles, false, gy, mapId);
    if (!isStepSafeElevation(res.x, res.z)) continue;
    const moved = Math.hypot(res.x - ghost.x, res.z - ghost.z);
    if (moved < step * 0.3) continue;
    const newDist = Math.hypot(steerX - res.x, steerZ - res.z);
    const score = moved * 1.4 - (newDist - dist);
    if (score > bestScore) {
      bestScore = score;
      bestX = res.x;
      bestZ = res.z;
      bestYaw = yaw;
    }
  }

  ghost.x = bestX;
  ghost.z = bestZ;
  ghost.y = getElevationAt(ghost.x, ghost.z, gy, mapId);
  ghost.yaw = bestYaw;
}

/** Check if Ghost B sees a specific player */
export function canGhostBSeePlayer(
  ghost: GhostState,
  player: PlayerState,
  obstacles: GameMatchState['obstacles'],
  mistClouds: GameMatchState['mistClouds'] = [],
  mapId: MapId = 'factory',
  maliceAmp = 1.0,
): boolean {
  if (!player.alive || player.stealthTimer > 0) return false;
  const py = player.y ?? 0;
  const gy = ghost.y ?? 0;
  if (Math.abs(py - gy) > 3.6) return false;
  // Cannot see straight through solid staircase slabs or floor decks
  if (areEntitiesSeparatedVertically(ghost.x, gy, ghost.z, player.x, py, player.z, mapId)) {
    return false;
  }
  // Miasma mist cloud hides players inside it from Ghost B's sight
  for (let i = 0; i < mistClouds.length; i++) {
    const mc = mistClouds[i];
    if (Math.hypot(player.x - mc.x, player.z - mc.z) <= mc.radius) {
      return false;
    }
  }
  const dx = player.x - ghost.x;
  const dz = player.z - ghost.z;
  const dist = Math.hypot(dx, dz);
  const effectiveRange = GHOST_B_VISION_RANGE * (1 + (maliceAmp - 1) * 0.45);
  if (dist > effectiveRange) return false;
  if (dist > 4.2) {
    const angleToPlayer = Math.atan2(dx, dz);
    const diff = Math.abs(normalizeAngle(angleToPlayer - ghost.yaw));
    if (diff > GHOST_B_HALF_FOV) return false;
  }
  return hasLineOfSight(
    ghost.x,
    ghost.z,
    player.x,
    player.z,
    obstacles,
    getFloorIndex((gy + py) * 0.5, mapId),
    mapId,
  );
}

/** Find nearest other alive player for sabotage items */
function findNearestOtherAlivePlayer(state: GameMatchState, caster: PlayerState): PlayerState | null {
  let nearest: PlayerState | null = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (!p.alive || p.id === caster.id) continue;
    const d = Math.hypot(p.x - caster.x, p.z - caster.z);
    if (d < bestDist) {
      bestDist = d;
      nearest = p;
    }
  }
  return nearest;
}

/** Discard an item from a player's inventory slot */
export function dropPlayerItem(
  state: GameMatchState,
  playerId: string,
  slotIndex: number,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return events;
  if (slotIndex < 0 || slotIndex >= player.inventory.length) return events;

  const itemType = player.inventory.splice(slotIndex, 1)[0];
  events.push({
    kind: 'item_dropped',
    playerId: player.id,
    playerName: player.name,
    itemType,
    x: player.x,
    z: player.z,
    timestamp: now,
  });
  return events;
}

/** Activate an item from a player's inventory slot */
export function activatePlayerItem(
  state: GameMatchState,
  playerId: string,
  slotIndex: number,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return events;
  if (slotIndex < 0 || slotIndex >= player.inventory.length) return events;

  const itemType = player.devUnlimitedItems
    ? player.inventory[slotIndex]
    : player.inventory.splice(slotIndex, 1)[0];
  player.itemsUsed += 1;
  if (!player.itemUsageBreakdown) player.itemUsageBreakdown = {};
  player.itemUsageBreakdown[itemType] = (player.itemUsageBreakdown[itemType] ?? 0) + 1;

  if (itemType === 'speed') {
    player.speedBoostTimer = SPEED_ITEM_DURATION;
    player.stamina = Math.min(100, player.stamina + 40);
    if (player.stamina > 0) {
      player.staminaExhausted = false;
      player.staminaIdleTimer = 0;
    }
  } else if (itemType === 'stealth') {
    player.stealthTimer = STEALTH_ITEM_DURATION;
    player.cursedTimer = 0; // Stealth talisman cleanses acoustic curse
    player.makingNoise = false;
  } else if (itemType === 'flash') {
    for (const ghost of state.ghosts) {
      const dist = Math.hypot(ghost.x - player.x, ghost.z - player.z);
      if (dist <= FLASH_ITEM_RADIUS) {
        ghost.stunTimer = Math.max(ghost.stunTimer, FLASH_STUN_DURATION);
        ghost.state = 'stunned';
        events.push({
          kind: 'ghost_stunned',
          ghostId: ghost.id,
          ghostType: ghost.type,
          playerId: player.id,
          x: ghost.x,
          z: ghost.z,
          timestamp: now,
        });
      }
    }
  } else if (itemType === 'decoy') {
    state.decoys.push({
      id: `decoy_${now}_${Math.floor(Math.random() * 1000)}`,
      x: player.x,
      y: player.y ?? 0,
      z: player.z,
      remaining: DECOY_BELL_DURATION,
      ownerId: player.id,
    });
  } else if (itemType === 'curse_bell') {
    const victim = findNearestOtherAlivePlayer(state, player);
    if (victim) {
      victim.cursedTimer = CURSE_BELL_DURATION;
      victim.stealthTimer = 0;
      victim.makingNoise = true;
      player.sabotagedCount += 1;
      events.push({
        kind: 'sabotage_curse',
        playerId: player.id,
        playerName: player.name,
        targetPlayerId: victim.id,
        targetPlayerName: victim.name,
        x: victim.x,
        z: victim.z,
        timestamp: now,
      });
    } else {
      // Solo fallback: throw an acoustic distraction bell away from player
      const farPos = findRandomClearPoint(
        state.obstacles,
        Math.random,
        0.7,
        [{ x: player.x, z: player.z, minDist: 18 }],
        state.mapId,
      );
      state.decoys.push({
        id: `decoy_${now}_${Math.floor(Math.random() * 1000)}`,
        x: farPos.x,
        z: farPos.z,
        remaining: DECOY_BELL_DURATION + 2,
        ownerId: player.id,
      });
    }
  } else if (itemType === 'swap_talisman') {
    const victim = findNearestOtherAlivePlayer(state, player);
    if (victim) {
      const oldX = player.x;
      const oldY = player.y ?? 0;
      const oldZ = player.z;
      const newX = victim.x;
      const newY = victim.y ?? 0;
      const newZ = victim.z;
      player.x = newX;
      player.y = newY;
      player.vy = 0;
      player.z = newZ;
      victim.x = oldX;
      victim.y = oldY;
      victim.vy = 0;
      victim.z = oldZ;
      player.teleportSeq += 1;
      victim.teleportSeq += 1;
      player.respawnInvulnTimer = Math.max(player.respawnInvulnTimer, SWAP_SHIELD_DURATION);
      player.sabotagedCount += 1;
      events.push({
        kind: 'sabotage_swap',
        playerId: player.id,
        playerName: player.name,
        targetPlayerId: victim.id,
        targetPlayerName: victim.name,
        fromX: oldX,
        fromZ: oldZ,
        x: newX,
        z: newZ,
        timestamp: now,
      });
    } else {
      // Solo fallback: emergency teleport to a distant safe point
      const oldX = player.x;
      const oldZ = player.z;
      const avoid = [
        { x: oldX, z: oldZ, minDist: 16 },
        ...state.ghosts.map((g) => ({ x: g.x, z: g.z, minDist: 18 })),
      ];
      const tp = findRandomClearPoint(
        state.obstacles,
        Math.random,
        PLAYER_RADIUS,
        avoid,
        state.mapId,
        state.mapId === 'factory' ? FACTORY_RESPAWN_POLYGON : undefined,
      );
      player.x = tp.x;
      player.y = 0;
      player.vy = 0;
      player.z = tp.z;
      player.teleportSeq += 1;
      player.respawnInvulnTimer = Math.max(player.respawnInvulnTimer, SWAP_SHIELD_DURATION);
      events.push({
        kind: 'sabotage_swap',
        playerId: player.id,
        playerName: player.name,
        fromX: oldX,
        fromZ: oldZ,
        x: tp.x,
        z: tp.z,
        timestamp: now,
      });
    }
  } else if (itemType === 'snare_trap') {
    state.traps.push({
      id: `trap_${now}_${Math.floor(Math.random() * 1000)}`,
      x: player.x,
      z: player.z,
      ownerId: player.id,
      remaining: SNARE_TRAP_DURATION,
      armDelay: SNARE_TRAP_ARM_DELAY,
    });
  } else if (itemType === 'mist_bomb') {
    state.mistClouds.push({
      id: `mist_${now}_${Math.floor(Math.random() * 1000)}`,
      x: player.x,
      z: player.z,
      ownerId: player.id,
      radius: MIST_CLOUD_RADIUS,
      remaining: MIST_CLOUD_DURATION,
    });
    for (const other of state.players) {
      if (!other.alive || other.id === player.id) continue;
      if (Math.hypot(other.x - player.x, other.z - player.z) <= MIST_CLOUD_RADIUS) {
        other.blindTimer = Math.max(other.blindTimer, MIST_BLIND_DURATION);
        player.sabotagedCount += 1;
        events.push({
          kind: 'mist_blinded',
          playerId: player.id,
          playerName: player.name,
          targetPlayerId: other.id,
          targetPlayerName: other.name,
          x: other.x,
          z: other.z,
          timestamp: now,
        });
      }
    }
  }

  events.push({
    kind: 'item_used',
    playerId: player.id,
    playerName: player.name,
    itemType,
    x: player.x,
    z: player.z,
    timestamp: now,
  });

  return events;
}

/**
 * Investigator camera shutter: photograph a nearby ghost in front of the player to capture 1 Remnant (殘念).
 * Each ghost can ONLY be photographed ONCE per match across all investigators!
 */
export function photographGhost(
  state: GameMatchState,
  playerId: string,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return events;
  if ((player.photoCooldown ?? 0) > 0) return events;

  // Player forward horizontal unit vector matching Three.js camera (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(player.yaw);
  const fwdZ = -Math.cos(player.yaw);
  const minDot = Math.cos(PHOTO_HALF_FOV);
  const effObs = buildEffectiveObstacles(state.obstacles, state.interactables ?? []);

  let bestFresh: GhostState | null = null;
  let bestFreshDist = PHOTO_RANGE + 0.01;
  let sawAlreadyPhotographed = false;

  for (const ghost of state.ghosts) {
    const dy = Math.abs((ghost.y ?? 0) - (player.y ?? 0));
    if (dy > 3.6) continue;
    const dx = ghost.x - player.x;
    const dz = ghost.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > PHOTO_RANGE) continue;

    // Must be inside camera viewfinder cone (or point-blank < 2.2m)
    if (dist > 2.2) {
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot < minDot) continue;
    }

    // Must have clear line of sight (unless Ghost C phasing)
    const phasing = ghost.type === 'C' && !ghost.berserk;
    if (
      !phasing &&
      !hasLineOfSight(
        player.x,
        player.z,
        ghost.x,
        ghost.z,
        effObs,
        getFloorIndex(player.y ?? 0, state.mapId),
        state.mapId,
      )
    ) {
      continue;
    }

    if (ghost.photographed) {
      sawAlreadyPhotographed = true;
      continue;
    }

    if (dist < bestFreshDist) {
      bestFreshDist = dist;
      bestFresh = ghost;
    }
  }

  if (bestFresh) {
    bestFresh.photographed = true;
    bestFresh.photographedBy = player.id;
    player.remnants = (player.remnants ?? 0) + 1;
    player.photosTaken = (player.photosTaken ?? 0) + 1;
    player.photoCooldown = PHOTO_COOLDOWN;
    // Brief camera flash flinch so investigator has a split-second escape window
    bestFresh.stunTimer = Math.max(bestFresh.stunTimer, PHOTO_FLINCH_STUN);
    if (bestFresh.catchCooldown <= 0) {
      bestFresh.state = 'stunned';
    }
    events.push({
      kind: 'ghost_photographed',
      playerId: player.id,
      playerName: player.name,
      ghostId: bestFresh.id,
      ghostType: bestFresh.type,
      x: bestFresh.x,
      y: bestFresh.y ?? 0,
      z: bestFresh.z,
      timestamp: now,
    });
    return events;
  }

  player.photoCooldown = PHOTO_COOLDOWN;
  events.push({
    kind: 'photo_failed',
    playerId: player.id,
    playerName: player.name,
    reason: sawAlreadyPhotographed ? 'already_photographed' : 'no_target',
    x: player.x,
    z: player.z,
    timestamp: now,
  });
  return events;
}

/** Seal a nearby Malice Breach (惡念缺口) or trigger the nearest ready interactive terrain prop */
export function activateInteractableProp(
  state: GameMatchState,
  playerId: string,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !player.alive) return events;

  // Priority 1: Check nearby unsealed Malice Breach!
  let nearestBreach: MaliceBreach | null = null;
  let bestBreachDist = BREACH_SEAL_RADIUS;
  for (const breach of state.maliceBreaches ?? []) {
    if (breach.sealed) continue;
    if (Math.abs(breach.y - (player.y ?? 0)) > 2.6) continue;
    const d = Math.hypot(breach.x - player.x, breach.z - player.z);
    if (d <= bestBreachDist) {
      bestBreachDist = d;
      nearestBreach = breach;
    }
  }

  if (nearestBreach) {
    if ((player.remnants ?? 0) <= 0) {
      events.push({
        kind: 'photo_failed',
        playerId: player.id,
        playerName: player.name,
        reason: 'no_remnant',
        x: nearestBreach.x,
        y: nearestBreach.y,
        z: nearestBreach.z,
        timestamp: now,
      });
      return events;
    }

    player.remnants -= 1;
    player.breachesSealed = (player.breachesSealed ?? 0) + 1;
    nearestBreach.sealed = true;
    nearestBreach.sealedBy = player.id;
    nearestBreach.sealedByName = player.name;

    const sealedCount = state.maliceBreaches.filter((b) => b.sealed).length;
    events.push({
      kind: 'breach_sealed',
      playerId: player.id,
      playerName: player.name,
      breachId: nearestBreach.id,
      fragmentIndex: nearestBreach.fragmentIndex,
      sealedCount,
      totalBreaches: state.maliceBreaches.length,
      x: nearestBreach.x,
      y: nearestBreach.y,
      z: nearestBreach.z,
      timestamp: now,
    });

    const remainingUnsealed = state.maliceBreaches.filter((b) => !b.sealed).length;
    if (remainingUnsealed === 0) {
      const rx = state.mapId === 'factory' ? FACTORY_ESCAPE_RIFT.x : 0;
      const ry = state.mapId === 'factory' ? FACTORY_ESCAPE_RIFT.y : 0;
      const rz = state.mapId === 'factory' ? FACTORY_ESCAPE_RIFT.z : 0;
      state.escapeRift = { active: true, x: rx, y: ry, z: rz };
      state.storyAct = 4;
      events.push({
        kind: 'escape_rift_opened',
        playerId: player.id,
        playerName: player.name,
        x: rx,
        y: ry,
        z: rz,
        timestamp: now,
      });
    } else if (state.storyAct < 3) {
      state.storyAct = 3;
    }
    return events;
  }

  // Priority 2: Standard interactive terrain props (barricade, brazier, ward_gong)
  let nearest: InteractableProp | null = null;
  let bestDist = INTERACT_RADIUS;
  for (const prop of state.interactables) {
    if (prop.activeTimer > 0 || prop.cooldownTimer > 0) continue;
    const propY = getFloorSurfaceY(prop.floor ?? 0, state.mapId);
    if (Math.abs(propY - (player.y ?? 0)) > 2.4) continue;
    const d = Math.hypot(prop.x - player.x, prop.z - player.z);
    if (d <= bestDist) {
      bestDist = d;
      nearest = prop;
    }
  }
  if (!nearest) return events;

  if (nearest.kind === 'barricade') {
    nearest.activeTimer = BARRICADE_ACTIVE_DURATION;
    nearest.cooldownTimer = BARRICADE_COOLDOWN;
    const eff = buildEffectiveObstacles(state.obstacles, state.interactables);
    // Push any overlapping players & non-phasing ghosts smoothly clear of the slammed gate
    for (const p of state.players) {
      if (!p.alive) continue;
      const pushed = resolveCircleObstacles(p.x, p.z, PLAYER_RADIUS, eff, false, p.y ?? 0, state.mapId);
      if (Math.hypot(pushed.x - p.x, pushed.z - p.z) > 0.05) {
        p.x = pushed.x;
        p.z = pushed.z;
        p.teleportSeq += 1;
      }
    }
    for (const g of state.ghosts) {
      if (g.type === 'C' && !g.berserk) continue;
      const pushed = resolveCircleObstacles(g.x, g.z, GHOST_RADIUS, eff, false, g.y ?? 0, state.mapId);
      g.x = pushed.x;
      g.z = pushed.z;
    }
  } else if (nearest.kind === 'brazier') {
    nearest.activeTimer = BRAZIER_ACTIVE_DURATION;
    nearest.cooldownTimer = BRAZIER_COOLDOWN;
    nearest.stunCharges = 2;
  } else if (nearest.kind === 'ward_gong') {
    nearest.activeTimer = GONG_ACTIVE_DURATION;
    nearest.cooldownTimer = GONG_COOLDOWN;
    // Booming resonance stuns & slows nearby ghosts, and lures Ghost A briefly
    for (const g of state.ghosts) {
      if (Math.hypot(g.x - nearest.x, g.z - nearest.z) <= GONG_STUN_RADIUS) {
        g.stunTimer = Math.max(g.stunTimer, GONG_STUN_DURATION);
        g.slowTimer = Math.max(g.slowTimer, GONG_SLOW_DURATION);
        g.state = 'stunned';
        events.push({
          kind: 'ghost_stunned',
          ghostId: g.id,
          ghostType: g.type,
          playerId: player.id,
          x: g.x,
          z: g.z,
          timestamp: now,
        });
      }
    }
    state.decoys.push({
      id: `gong_decoy_${now}_${Math.floor(Math.random() * 1000)}`,
      x: nearest.x,
      y: getFloorSurfaceY(nearest.floor ?? 0, state.mapId),
      z: nearest.z,
      remaining: 4.0,
      ownerId: player.id,
    });
  }

  player.propsActivated = (player.propsActivated ?? 0) + 1;

  events.push({
    kind: 'prop_activated',
    playerId: player.id,
    playerName: player.name,
    propKind: nearest.kind,
    x: nearest.x,
    z: nearest.z,
    timestamp: now,
  });

  return events;
}

/** Apply a Developer Mode command cleanly to authoritative match state */
export function applyDevCommand(
  state: GameMatchState,
  playerId: string,
  command: DevCommand,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const player = state.players.find((p) => p.id === playerId);

  if (command.action === 'toggle_flag') {
    if (command.flag === 'freezeGhosts') {
      state.devFreezeGhosts = Boolean(command.value);
      return events;
    }
    if (!player) return events;
    if (command.flag === 'godMode') {
      player.devGodMode = Boolean(command.value);
      if (player.devGodMode) {
        player.cursedTimer = 0;
        player.slowTimer = 0;
        player.blindTimer = 0;
      }
    } else if (command.flag === 'flyMode') {
      player.devFlyMode = Boolean(command.value);
      player.vy = 0;
      if (!player.devFlyMode) {
        const eff = buildEffectiveObstacles(state.obstacles, state.interactables ?? []);
        const groundY = getElevationAt(player.x, player.z, player.y ?? 0, state.mapId);
        const safe = resolveCircleObstacles(
          player.x,
          player.z,
          PLAYER_RADIUS,
          eff,
          false,
          groundY,
          state.mapId,
        );
        player.x = safe.x;
        player.z = safe.z;
        player.y = getElevationAt(safe.x, safe.z, groundY, state.mapId);
        player.vy = 0;
        player.teleportSeq += 1;
      }
    } else if (command.flag === 'unlimitedItems') {
      player.devUnlimitedItems = Boolean(command.value);
    } else if (command.flag === 'superSpeed') {
      player.devSuperSpeed = Boolean(command.value);
      if (player.devSuperSpeed) {
        player.stamina = 100;
        player.staminaExhausted = false;
        player.staminaIdleTimer = 0;
      }
    }
    return events;
  }

  if (!player) return events;

  if (command.action === 'grant_item') {
    if (!ITEM_POOL.includes(command.itemType)) return events;
    if (player.inventory.length < 3) {
      player.inventory.push(command.itemType);
    } else {
      player.inventory[0] = command.itemType;
    }
    events.push({
      kind: 'pickup',
      playerId: player.id,
      playerName: player.name,
      itemType: command.itemType,
      x: player.x,
      z: player.z,
      timestamp: now,
    });
    return events;
  }

  if (command.action === 'grant_remnant') {
    player.remnants = (player.remnants ?? 0) + 1;
    events.push({
      kind: 'remnant_picked',
      playerId: player.id,
      playerName: player.name,
      remnantAmount: 1,
      x: player.x,
      y: player.y ?? 0,
      z: player.z,
      timestamp: now,
    });
    return events;
  }

  if (command.action === 'full_restore') {
    player.alive = true;
    player.lives = player.maxLives;
    player.stamina = 100;
    player.staminaExhausted = false;
    player.staminaIdleTimer = 0;
    player.cursedTimer = 0;
    player.slowTimer = 0;
    player.blindTimer = 0;
    return events;
  }

  if (command.action === 'teleport_center') {
    const spawn = getPlayerSpawnZones(state.mapId)[0];
    player.x = spawn.x;
    player.y = spawn.y ?? 0;
    player.vy = 0;
    player.z = spawn.z;
    player.yaw = spawn.yaw;
    player.teleportSeq += 1;
    return events;
  }

  return events;
}

/** Shared deterministic player motion, jump/gravity fall & stamina step (used by both server & client prediction) */
export function stepSinglePlayerMotion(
  player: Pick<
    PlayerState,
    | 'x'
    | 'y'
    | 'vy'
    | 'z'
    | 'yaw'
    | 'pitch'
    | 'stamina'
    | 'staminaExhausted'
    | 'staminaIdleTimer'
    | 'speedBoostTimer'
    | 'slowTimer'
    | 'stealthTimer'
    | 'cursedTimer'
    | 'isMoving'
    | 'isSprinting'
    | 'isCrouching'
    | 'makingNoise'
    | 'devFlyMode'
    | 'devSuperSpeed'
  > & { distanceTraveled?: number },
  inp: PlayerInput | undefined,
  dt: number,
  effectiveObstacles: Obstacle[],
  mapId: MapId = 'factory',
): void {
  const moveFwd = inp ? Math.max(-1, Math.min(1, inp.moveForward)) : 0;
  const moveRight = inp ? Math.max(-1, Math.min(1, inp.moveRight)) : 0;
  const flyAxis = inp?.flyAxis ? Math.max(-1, Math.min(1, inp.flyAxis)) : 0;
  if (inp) {
    player.yaw = inp.yaw;
    player.pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, inp.pitch));
  }

  const inputMag = Math.hypot(moveFwd, moveRight);
  const wantsMove = inputMag > 0.05;
  const isFlying = Boolean(player.devFlyMode);
  const isSuper = Boolean(player.devSuperSpeed);
  const isCrouching = !isFlying && Boolean(inp?.crouch);
  const isExhausted = Boolean(player.staminaExhausted) && !isSuper;
  const wantsSprint =
    Boolean(inp?.sprint) &&
    !isCrouching &&
    (isSuper || player.slowTimer <= 0) &&
    wantsMove &&
    (isSuper || (!isExhausted && player.stamina > 0));

  if (isSuper) {
    player.stamina = 100;
    player.staminaExhausted = false;
    player.staminaIdleTimer = 0;
  } else if (wantsSprint && player.speedBoostTimer <= 0 && !isFlying) {
    player.stamina = Math.max(0, player.stamina - 24 * dt);
    if (player.stamina <= 0) {
      player.stamina = 0;
      player.staminaExhausted = true;
      player.staminaIdleTimer = 0;
    }
  } else if (player.staminaExhausted) {
    if (!wantsMove) {
      const nextIdle = (player.staminaIdleTimer ?? 0) + dt;
      if (nextIdle >= STAMINA_EXHAUST_RECOVERY_DELAY) {
        player.staminaExhausted = false;
        player.staminaIdleTimer = 0;
        player.stamina = Math.min(100, player.stamina + 20 * dt);
      } else {
        player.staminaIdleTimer = nextIdle;
        player.stamina = 0;
      }
    } else {
      player.staminaIdleTimer = 0;
      player.stamina = 0;
    }
  } else {
    player.staminaIdleTimer = 0;
    player.stamina = Math.min(100, player.stamina + (wantsMove ? 11 : 20) * dt);
  }

  let speed = PLAYER_WALK_SPEED;
  if (isFlying) {
    speed = wantsSprint ? PLAYER_SPRINT_SPEED * 1.85 : PLAYER_WALK_SPEED * 1.55;
  } else if (isCrouching) {
    speed = PLAYER_CROUCH_SPEED;
  } else if (wantsSprint) {
    speed = PLAYER_SPRINT_SPEED;
  }
  if (player.speedBoostTimer > 0) speed *= PLAYER_SPEED_BOOST_MULT;
  if (isSuper) speed *= DEV_SUPER_SPEED_MULT;
  if (!isSuper && !isFlying && player.slowTimer > 0) speed *= PLAYER_SLOW_MULT;

  const prevX = player.x;
  const prevZ = player.z;
  const prevY = player.y ?? 0;

  if (isFlying) {
    // 3D free-flight: pass through walls, ascend/descend smoothly within map altitude bounds
    if (wantsMove) {
      const nf = moveFwd / inputMag;
      const nr = moveRight / inputMag;
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const vx = (-sinY * nf + cosY * nr) * speed;
      const vz = (-cosY * nf - sinY * nr) * speed;
      const next = resolveCircleObstacles(
        player.x + vx * dt,
        player.z + vz * dt,
        PLAYER_RADIUS,
        effectiveObstacles,
        true,
        prevY,
        mapId,
      );
      player.x = next.x;
      player.z = next.z;
    }
    const maxFlyY = MAP_CATALOG[mapId]?.maxFlyY ?? 10.2;
    const vertSpeed = DEV_FLY_VERTICAL_SPEED * (isSuper ? 1.5 : 1);
    player.y = Math.max(0, Math.min(maxFlyY, prevY + flyAxis * vertSpeed * dt));
    player.vy = 0;
  } else {
    if (wantsMove) {
      const nf = moveFwd / inputMag;
      const nr = moveRight / inputMag;
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const vx = (-sinY * nf + cosY * nr) * speed;
      const vz = (-cosY * nf - sinY * nr) * speed;

      const next = resolveCircleObstacles(
        player.x + vx * dt,
        player.z + vz * dt,
        PLAYER_RADIUS,
        effectiveObstacles,
        false,
        prevY,
        mapId,
      );
      player.x = next.x;
      player.z = next.z;
    }

    // Smooth staircase tracking + realistic gravity falling (NEVER instant landing off ledges/windows!)
    const groundY = getElevationAt(player.x, player.z, prevY, mapId);
    const onRamp = isPointOnAnyRamp(player.x, player.z, prevY, mapId);
    let vy = player.vy ?? 0;
    const isGrounded = prevY <= groundY + 0.16 && vy <= 0.05;
    if (isGrounded && inp?.jump && !isCrouching) {
      vy = PLAYER_JUMP_VELOCITY;
    }

    // Only snap downward smoothly onto stairs when actively walking down a ramp;
    // stepping off ANY elevated floor, catwalk, or 3F window MUST obey true gravity acceleration!
    const snapDownRamp = onRamp && vy <= 0 && prevY > groundY && prevY - groundY <= 0.65;
    if (vy > 0 || (!snapDownRamp && prevY > groundY + 0.18)) {
      const gravity = vy > 0 ? PLAYER_GRAVITY : PLAYER_GRAVITY * PLAYER_FALL_GRAVITY_MULT;
      vy = Math.max(PLAYER_TERMINAL_FALL, vy - gravity * dt);
      let nextY = prevY + vy * dt;
      const landGroundY = getElevationAt(player.x, player.z, nextY, mapId);
      if (nextY <= landGroundY) {
        nextY = landGroundY;
        vy = 0;
      }
      player.y = nextY;
      player.vy = vy;
    } else {
      player.y = groundY;
      player.vy = 0;
    }
  }

  const horizDist = Math.hypot(player.x - prevX, player.z - prevZ);
  if (typeof player.distanceTraveled === 'number' && horizDist > 0.0001) {
    player.distanceTraveled += horizDist;
  }
  const movedDist = Math.hypot(player.x - prevX, player.z - prevZ, (player.y ?? 0) - prevY);
  player.isMoving = movedDist > 0.004;
  player.isSprinting = wantsSprint && player.isMoving;
  player.isCrouching = isCrouching;
  if (player.cursedTimer > 0) {
    player.stealthTimer = 0;
  }
  player.makingNoise =
    !isFlying &&
    (player.cursedTimer > 0 || (player.isMoving && !player.isCrouching && player.stealthTimer <= 0));
}

/** Shared deterministic motion step for player-controlled ghosts (multiplayer ghost role) */
export function stepSingleGhostMotion(
  ghost: Pick<
    GhostState,
    'type' | 'x' | 'y' | 'vy' | 'z' | 'yaw' | 'pitch' | 'berserk' | 'catchCooldown' | 'stunTimer' | 'slowTimer' | 'state'
  > & { distanceTraveled?: number },
  inp: PlayerInput | undefined,
  dt: number,
  effectiveObstacles: Obstacle[],
  mapId: MapId = 'factory',
  maliceAmp = 1.0,
): void {
  if (inp) {
    ghost.yaw = inp.yaw;
    ghost.pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, inp.pitch));
  }

  const prevX = ghost.x;
  const prevZ = ghost.z;
  const prevY = ghost.y ?? 0;

  if (ghost.catchCooldown > 0) {
    ghost.state = 'cooldown';
  } else if (ghost.stunTimer > 0) {
    ghost.state = 'stunned';
  } else {
    const moveFwd = inp ? Math.max(-1, Math.min(1, inp.moveForward)) : 0;
    const moveRight = inp ? Math.max(-1, Math.min(1, inp.moveRight)) : 0;
    const inputMag = Math.hypot(moveFwd, moveRight);
    const canPhase = ghost.type === 'C' && !ghost.berserk;

    let baseSpeed = GHOST_PLAYER_P_SPEED;
    if (ghost.type === 'A') baseSpeed = GHOST_PLAYER_A_SPEED;
    else if (ghost.type === 'B') baseSpeed = GHOST_PLAYER_B_SPEED;
    else if (ghost.type === 'C') baseSpeed = ghost.berserk ? GHOST_PLAYER_C_BERSERK_SPEED : GHOST_PLAYER_C_DRIFT_SPEED;
    else if (ghost.type === 'P') baseSpeed = GHOST_PLAYER_P_SPEED;

    baseSpeed *= 1 + (maliceAmp - 1) * 0.6;
    if (ghost.slowTimer > 0) baseSpeed *= GHOST_SLOW_MULT;

    if (ghost.type === 'C') {
      ghost.state = ghost.berserk ? 'berserk' : 'phase_wander';
    } else if (ghost.type === 'P') {
      ghost.state = inputMag > 0.05 ? 'chasing' : 'wandering';
    } else {
      ghost.state = inputMag > 0.05 ? 'chasing' : ghost.type === 'A' ? 'listening' : 'wandering';
    }

    if (inputMag > 0.05) {
      const nf = moveFwd / inputMag;
      const nr = moveRight / inputMag;
      const sinY = Math.sin(ghost.yaw);
      const cosY = Math.cos(ghost.yaw);
      const vx = (-sinY * nf + cosY * nr) * baseSpeed;
      const vz = (-cosY * nf - sinY * nr) * baseSpeed;
      const next = resolveCircleObstacles(
        ghost.x + vx * dt,
        ghost.z + vz * dt,
        GHOST_RADIUS,
        effectiveObstacles,
        canPhase,
        prevY,
        mapId,
      );
      ghost.x = next.x;
      ghost.z = next.z;
      const moved = Math.hypot(ghost.x - prevX, ghost.z - prevZ);
      if (typeof ghost.distanceTraveled === 'number' && moved > 0.0001) {
        ghost.distanceTraveled += moved;
      }
    }
  }

  // Smooth staircase tracking + realistic gravity falling identical to human players (NEVER instant drop from 2F/3F!)
  const groundY = getElevationAt(ghost.x, ghost.z, prevY, mapId);
  const onRamp = isPointOnAnyRamp(ghost.x, ghost.z, prevY, mapId);
  let vy = ghost.vy ?? 0;

  const snapDownRamp = onRamp && vy <= 0 && prevY > groundY && prevY - groundY <= 0.65;
  if (vy > 0 || (!snapDownRamp && prevY > groundY + 0.18)) {
    const gravity = vy > 0 ? PLAYER_GRAVITY : PLAYER_GRAVITY * PLAYER_FALL_GRAVITY_MULT;
    vy = Math.max(PLAYER_TERMINAL_FALL, vy - gravity * dt);
    let nextY = prevY + vy * dt;
    const landGroundY = getElevationAt(ghost.x, ghost.z, nextY, mapId);
    if (nextY <= landGroundY) {
      nextY = landGroundY;
      vy = 0;
    }
    ghost.y = nextY;
    ghost.vy = vy;
  } else {
    ghost.y = groundY;
    ghost.vy = 0;
  }
}

/** Trigger player-controlled ghost special ability (Ghost C manual berserk frenzy) */
export function activateGhostAbility(
  state: GameMatchState,
  controllerId: string,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;
  const ghost = state.ghosts.find((g) => g.controllerId === controllerId);
  if (!ghost) return events;
  // Player-exclusive 4th ghost ('P') has no special abilities
  if (ghost.type !== 'C') return events;
  if (ghost.berserk || ghost.catchCooldown > 0 || ghost.stunTimer > 0) return events;
  if ((ghost.abilityCooldown ?? 0) > 0) return events;

  const effectiveObstacles = buildEffectiveObstacles(state.obstacles, state.interactables ?? []);
  ghost.berserk = true;
  ghost.berserkTimer = GHOST_C_BERSERK_DURATION;
  ghost.abilityCooldown = GHOST_C_BERSERK_DURATION + GHOST_C_ABILITY_COOLDOWN;
  ghost.state = 'berserk';
  const pushed = resolveCircleObstacles(
    ghost.x,
    ghost.z,
    GHOST_RADIUS,
    effectiveObstacles,
    false,
    ghost.y ?? 0,
    state.mapId,
  );
  ghost.x = pushed.x;
  ghost.z = pushed.z;
  ghost.teleportSeq = (ghost.teleportSeq ?? 0) + 1;

  events.push({
    kind: 'ghost_c_berserk',
    ghostId: ghost.id,
    ghostType: 'C',
    playerName: ghost.controllerName ?? '玩家鬼魂',
    x: ghost.x,
    z: ghost.z,
    timestamp: now,
  });
  return events;
}

/** Advance the entire authoritative match simulation by dt seconds */
export function stepMatchSimulation(
  state: GameMatchState,
  inputs: Record<string, PlayerInput>,
  dt: number,
  rng: () => number = Math.random,
  now = Date.now(),
  skipMotionPlayerIds?: Set<string>,
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;

  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  state.elapsed += clampedDt;
  state.timeRemaining = Math.max(0, state.timeRemaining - clampedDt);

  // Compute time-scaling Malice Breach amplification (unsealed breaches continuously empower ghosts over time!)
  const breaches = state.maliceBreaches ?? [];
  const totalBreaches = Math.max(1, breaches.length);
  const unsealedCount = breaches.filter((b) => !b.sealed).length;
  const timeRatio = Math.min(1, state.elapsed / Math.max(1, state.matchDuration));
  const breachPressure = unsealedCount / totalBreaches;
  state.maliceAmp = Number((1 + timeRatio * 0.42 * (0.35 + 0.65 * breachPressure)).toFixed(3));

  const interactables = state.interactables ?? [];
  for (const prop of interactables) {
    if (prop.activeTimer > 0) prop.activeTimer = Math.max(0, prop.activeTimer - clampedDt);
    if (prop.cooldownTimer > 0) prop.cooldownTimer = Math.max(0, prop.cooldownTimer - clampedDt);

    // Active consecrated brazier slows & sears ghosts inside its flame radius
    if (prop.kind === 'brazier' && prop.activeTimer > 0) {
      for (const g of state.ghosts) {
        if (g.catchCooldown > 0) continue;
        const d = Math.hypot(g.x - prop.x, g.z - prop.z);
        if (d <= BRAZIER_RADIUS) {
          g.slowTimer = Math.max(g.slowTimer, 1.4);
          if (prop.stunCharges > 0 && g.stunTimer <= 0 && d <= BRAZIER_RADIUS * 0.72) {
            prop.stunCharges -= 1;
            g.stunTimer = Math.max(g.stunTimer, BRAZIER_SEAR_STUN);
            g.state = 'stunned';
            events.push({
              kind: 'ghost_stunned',
              ghostId: g.id,
              ghostType: g.type,
              x: g.x,
              z: g.z,
              timestamp: now,
            });
          }
        }
      }
    }
  }

  const effectiveObstacles = buildEffectiveObstacles(state.obstacles, interactables);

  // 1. Update active Decoy Bells, Traps & Mist Clouds
  for (let i = state.decoys.length - 1; i >= 0; i--) {
    state.decoys[i].remaining -= clampedDt;
    if (state.decoys[i].remaining <= 0) {
      state.decoys.splice(i, 1);
    }
  }
  for (let i = state.mistClouds.length - 1; i >= 0; i--) {
    const mc = state.mistClouds[i];
    mc.remaining -= clampedDt;
    if (mc.remaining <= 0) {
      state.mistClouds.splice(i, 1);
      continue;
    }
    for (const p of state.players) {
      if (!p.alive || p.id === mc.ownerId || p.devGodMode) continue;
      if (Math.hypot(p.x - mc.x, p.z - mc.z) <= mc.radius) {
        const wasBlind = p.blindTimer > 0.2;
        p.blindTimer = Math.max(p.blindTimer, 2.2);
        if (!wasBlind) {
          events.push({
            kind: 'mist_blinded',
            playerId: mc.ownerId,
            targetPlayerId: p.id,
            targetPlayerName: p.name,
            x: p.x,
            z: p.z,
            timestamp: now,
          });
        }
      }
    }
  }
  for (let i = state.traps.length - 1; i >= 0; i--) {
    const trap = state.traps[i];
    trap.remaining -= clampedDt;
    if (trap.armDelay > 0) trap.armDelay = Math.max(0, trap.armDelay - clampedDt);
    if (trap.remaining <= 0) {
      state.traps.splice(i, 1);
      continue;
    }
    if (trap.armDelay > 0) continue;

    let triggered = false;
    // Check rival players stepping on trap
    for (const p of state.players) {
      if (!p.alive || p.id === trap.ownerId || p.devGodMode) continue;
      if (Math.hypot(p.x - trap.x, p.z - trap.z) <= SNARE_TRAP_TRIGGER_RADIUS) {
        p.slowTimer = Math.max(p.slowTimer, SNARE_TRAP_SLOW_DURATION);
        p.cursedTimer = Math.max(p.cursedTimer, 3.5);
        p.stealthTimer = 0;
        p.makingNoise = true;
        const owner = state.players.find((pl) => pl.id === trap.ownerId);
        if (owner) owner.sabotagedCount += 1;
        events.push({
          kind: 'trap_triggered',
          playerId: trap.ownerId,
          playerName: owner?.name,
          targetPlayerId: p.id,
          targetPlayerName: p.name,
          x: trap.x,
          z: trap.z,
          timestamp: now,
        });
        triggered = true;
        break;
      }
    }
    if (!triggered) {
      // Ghosts can also trigger trap if no rival stepped on it
      for (const g of state.ghosts) {
        if (g.catchCooldown > 0 || g.stunTimer > 0) continue;
        if (Math.hypot(g.x - trap.x, g.z - trap.z) <= SNARE_TRAP_TRIGGER_RADIUS) {
          g.stunTimer = Math.max(g.stunTimer, SNARE_TRAP_GHOST_STUN);
          g.state = 'stunned';
          events.push({
            kind: 'ghost_stunned',
            ghostId: g.id,
            ghostType: g.type,
            playerId: trap.ownerId,
            x: g.x,
            z: g.z,
            timestamp: now,
          });
          triggered = true;
          break;
        }
      }
    }
    if (triggered) {
      state.traps.splice(i, 1);
    }
  }

  // 2. Update Players
  for (const player of state.players) {
    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - clampedDt);
    if (player.stealthTimer > 0) player.stealthTimer = Math.max(0, player.stealthTimer - clampedDt);
    if ((player.photoCooldown ?? 0) > 0) {
      player.photoCooldown = Math.max(0, (player.photoCooldown ?? 0) - clampedDt);
    }
    if (player.respawnInvulnTimer > 0) {
      player.respawnInvulnTimer = Math.max(0, player.respawnInvulnTimer - clampedDt);
    }
    if (player.devGodMode) {
      player.cursedTimer = 0;
      player.slowTimer = 0;
      player.blindTimer = 0;
    } else {
      if (player.cursedTimer > 0) player.cursedTimer = Math.max(0, player.cursedTimer - clampedDt);
      if (player.slowTimer > 0) player.slowTimer = Math.max(0, player.slowTimer - clampedDt);
      if (player.blindTimer > 0) player.blindTimer = Math.max(0, player.blindTimer - clampedDt);
    }

    if (!player.alive) {
      player.isMoving = false;
      player.isSprinting = false;
      player.isCrouching = false;
      player.makingNoise = false;
      continue;
    }

    player.survivalTime = (player.survivalTime ?? 0) + clampedDt;

    if (!skipMotionPlayerIds?.has(player.id)) {
      stepSinglePlayerMotion(player, inputs[player.id], clampedDt, effectiveObstacles, state.mapId);
    }

    // 2B. Pick up Dropped Remnants (殘念) left behind by eliminated teammates
    const dropped = state.droppedRemnants ?? [];
    for (let i = dropped.length - 1; i >= 0; i--) {
      const rem = dropped[i];
      if (Math.abs(rem.y - (player.y ?? 0)) > 2.4) continue;
      if (Math.hypot(rem.x - player.x, rem.z - player.z) <= REMNANT_PICKUP_RADIUS) {
        player.remnants = (player.remnants ?? 0) + rem.amount;
        dropped.splice(i, 1);
        events.push({
          kind: 'remnant_picked',
          playerId: player.id,
          playerName: player.name,
          remnantAmount: rem.amount,
          x: rem.x,
          y: rem.y,
          z: rem.z,
          timestamp: now,
        });
      }
    }

    // 3. Item pickup check (floor-aware)
    if (player.inventory.length < 3) {
      for (const item of state.items) {
        if (!item.active) continue;
        if (Math.abs((item.y ?? 0) - (player.y ?? 0)) > 2.2) continue;
        if (Math.hypot(item.x - player.x, item.z - player.z) <= ITEM_PICKUP_RADIUS) {
          item.active = false;
          item.respawnTimer = ITEM_RESPAWN_TIME;
          player.inventory.push(item.type);
          player.itemsPicked = (player.itemsPicked ?? 0) + 1;
          events.push({
            kind: 'pickup',
            playerId: player.id,
            playerName: player.name,
            itemType: item.type,
            x: item.x,
            z: item.z,
            timestamp: now,
          });
          if (player.inventory.length >= 3) break;
        }
      }
    }
  }

  // 4. Respawn picked-up items after ~30 seconds at a random clear point with a newly rolled type
  for (const item of state.items) {
    if (!item.active) {
      item.respawnTimer -= clampedDt;
      if (item.respawnTimer <= 0) {
        if (state.mapId === 'factory' && FACTORY_ITEM_SPOTS.length > 0) {
          const candidates = FACTORY_ITEM_SPOTS.filter((spot) => {
            const nearPlayer = state.players.some(
              (p) =>
                p.alive &&
                Math.abs((p.y ?? 0) - spot.y) < 2.5 &&
                Math.hypot(p.x - spot.x, p.z - spot.z) < 8.0,
            );
            if (nearPlayer) return false;
            const occupied = state.items.some(
              (it) =>
                it.active &&
                it.id !== item.id &&
                Math.abs((it.y ?? 0) - spot.y) < 2.0 &&
                Math.hypot(it.x - spot.x, it.z - spot.z) < 2.0,
            );
            return !occupied;
          });
          const pool = candidates.length > 0 ? candidates : FACTORY_ITEM_SPOTS;
          const chosen = pool[Math.floor(rng() * pool.length)];
          item.x = chosen.x;
          item.y = chosen.y;
          item.z = chosen.z;
        } else {
          const respawnAvoid: Array<{ x: number; z: number; minDist: number }> = [
            ...state.players.filter((p) => p.alive).map((p) => ({ x: p.x, z: p.z, minDist: 8.0 })),
            ...state.items
              .filter((it) => it.active && it.id !== item.id && (it.y ?? 0) <= 0.5)
              .map((it) => ({ x: it.x, z: it.z, minDist: 8.0 })),
          ];
          const pos = findRandomClearPoint(state.obstacles, rng, 0.7, respawnAvoid, state.mapId);
          item.x = pos.x;
          item.y = 0;
          item.z = pos.z;
        }
        item.type = ITEM_POOL[Math.floor(rng() * ITEM_POOL.length)];
        item.active = true;
        item.respawnTimer = 0;
      }
    }
  }

  // 5. Update Ghosts (A, B, C)
  const alivePlayers = state.players.filter((p) => p.alive);

  for (const ghost of state.ghosts) {
    if (ghost.slowTimer > 0) {
      ghost.slowTimer = Math.max(0, ghost.slowTimer - clampedDt);
    }
    if ((ghost.abilityCooldown ?? 0) > 0) {
      ghost.abilityCooldown = Math.max(0, (ghost.abilityCooldown ?? 0) - clampedDt);
    }

    // Handle catch 5-second cooldown first
    if (ghost.catchCooldown > 0) {
      ghost.catchCooldown = Math.max(0, ghost.catchCooldown - clampedDt);
      ghost.state = 'cooldown';
      continue;
    }

    // Handle Soul Flash / trap / gong stun
    if (ghost.stunTimer > 0) {
      ghost.stunTimer = Math.max(0, ghost.stunTimer - clampedDt);
      ghost.state = 'stunned';
      continue;
    }

    if (ghost.controllerId) {
      // Player-controlled ghost
      if (ghost.type === 'C' && ghost.berserk) {
        ghost.berserkTimer -= clampedDt;
        if (ghost.berserkTimer <= 0) {
          ghost.berserk = false;
          ghost.berserkTimer = 0;
          ghost.state = 'phase_wander';
          events.push({
            kind: 'ghost_c_calm',
            ghostId: ghost.id,
            ghostType: 'C',
            x: ghost.x,
            z: ghost.z,
            timestamp: now,
          });
        }
      }
      if (!skipMotionPlayerIds?.has(ghost.controllerId)) {
        stepSingleGhostMotion(
          ghost,
          inputs[ghost.controllerId],
          clampedDt,
          effectiveObstacles,
          state.mapId,
          state.maliceAmp ?? 1.0,
        );
      }
    } else if (state.devFreezeGhosts) {
      // Developer Mode: all AI ghosts frozen in place
      continue;
    } else if (ghost.type === 'A') {
      updateGhostA(ghost, alivePlayers, state, clampedDt, effectiveObstacles);
    } else if (ghost.type === 'B') {
      updateGhostB(ghost, alivePlayers, state, clampedDt, rng, effectiveObstacles);
    } else if (ghost.type === 'P') {
      updateGhostP(ghost, alivePlayers, state, clampedDt, rng, effectiveObstacles);
    } else {
      updateGhostC(ghost, alivePlayers, state, clampedDt, rng, events, now, effectiveObstacles);
    }

    // 6. Catch detection (Ghost C can ONLY catch when berserk! Players in devGodMode are immune!)
    const canCatchNow =
      ghost.catchCooldown <= 0 &&
      ghost.stunTimer <= 0 &&
      (ghost.type !== 'C' || ghost.berserk);

    if (canCatchNow) {
      for (const player of alivePlayers) {
        if (!player.alive || player.respawnInvulnTimer > 0 || player.devGodMode) continue;
        const py = player.y ?? 0;
        const gy = ghost.y ?? 0;
        const dy = Math.abs(py - gy);
        if (dy > 1.65) continue;
        const dist = Math.hypot(player.x - ghost.x, player.z - ghost.z);
        if (dist <= GHOST_CATCH_DISTANCE) {
          // Never allow grabbing a player through a solid staircase slab, floor deck, or wall!
          if (areEntitiesSeparatedVertically(ghost.x, gy, ghost.z, player.x, py, player.z, state.mapId)) {
            continue;
          }
          const catchFloor = getFloorIndex((py + gy) * 0.5, state.mapId);
          if (!hasLineOfSight(ghost.x, ghost.z, player.x, player.z, effectiveObstacles, catchFloor, state.mapId)) {
            continue;
          }
          // Catch!
          player.lives = Math.max(0, player.lives - 1);
          player.timesCaught += 1;
          ghost.caughtCount = (ghost.caughtCount ?? 0) + 1;
          ghost.catchCooldown = GHOST_CATCH_COOLDOWN; // 5.0 seconds pause!
          ghost.state = 'cooldown';
          ghost.targetId = null;

          if (player.lives > 0) {
            // Respawn at a random distant safe location (never in place!)
            const avoid: Array<{ x: number; z: number; minDist: number }> = [
              { x: player.x, z: player.z, minDist: 22.0 },
              ...state.ghosts.map((g) => ({ x: g.x, z: g.z, minDist: 24.0 })),
            ];
            const respawnPos = findRandomClearPoint(
              effectiveObstacles,
              rng,
              PLAYER_RADIUS,
              avoid,
              state.mapId,
              state.mapId === 'factory' ? FACTORY_RESPAWN_POLYGON : undefined,
            );
            player.x = respawnPos.x;
            player.y = 0;
            player.vy = 0;
            player.z = respawnPos.z;
            player.teleportSeq += 1;
            player.stamina = 100;
            player.staminaExhausted = false;
            player.staminaIdleTimer = 0;
            player.respawnInvulnTimer = PLAYER_RESPAWN_INVULN;
            events.push({
              kind: 'caught',
              playerId: player.id,
              playerName: player.name,
              ghostId: ghost.id,
              ghostType: ghost.type,
              livesRemaining: player.lives,
              x: respawnPos.x,
              z: respawnPos.z,
              timestamp: now,
            });
          } else {
            player.alive = false;
            player.isMoving = false;
            player.makingNoise = false;
            // Drop all held Remnants (殘念) on the ground so surviving investigators can recover them!
            if ((player.remnants ?? 0) > 0) {
              const dropAmount = player.remnants;
              player.remnants = 0;
              if (!state.droppedRemnants) state.droppedRemnants = [];
              state.droppedRemnants.push({
                id: `rem_${now}_${Math.floor(rng() * 10000)}`,
                x: player.x,
                y: player.y ?? 0,
                z: player.z,
                amount: dropAmount,
                droppedByName: player.name,
              });
              events.push({
                kind: 'remnant_dropped',
                playerId: player.id,
                playerName: player.name,
                remnantAmount: dropAmount,
                x: player.x,
                y: player.y ?? 0,
                z: player.z,
                timestamp: now,
              });
            }
            events.push({
              kind: 'eliminated',
              playerId: player.id,
              playerName: player.name,
              ghostId: ghost.id,
              ghostType: ghost.type,
              livesRemaining: 0,
              x: player.x,
              z: player.z,
              timestamp: now,
            });
          }
          break; // Ghost enters 5s cooldown immediately after catching 1 player
        }
      }
    }
  }

  // 6B. Accumulate chase telemetry (chasedTime for investigators, huntingTime for player-controlled ghosts)
  for (const player of alivePlayers) {
    if (!player.alive) continue;
    let isBeingChased = false;
    for (const g of state.ghosts) {
      if (g.catchCooldown > 0 || g.stunTimer > 0) continue;
      if ((g.type === 'A' || g.type === 'B') && g.state === 'chasing' && g.targetId === player.id) {
        isBeingChased = true;
        break;
      }
      if (g.type === 'C' && g.berserk && g.targetId === player.id) {
        isBeingChased = true;
        break;
      }
      if (g.type === 'P') {
        const dy = Math.abs((g.y ?? 0) - (player.y ?? 0));
        if (dy <= 2.8) {
          const dist = Math.hypot(g.x - player.x, g.z - player.z);
          if (
            dist <= 7.0 ||
            (dist <= 16.0 &&
              hasLineOfSight(
                g.x,
                g.z,
                player.x,
                player.z,
                effectiveObstacles,
                getFloorIndex(g.y ?? 0, state.mapId),
                state.mapId,
              ))
          ) {
            isBeingChased = true;
            break;
          }
        }
      }
    }
    if (isBeingChased) {
      player.chasedTime = (player.chasedTime ?? 0) + clampedDt;
    }
  }

  for (const g of state.ghosts) {
    if (!g.controllerId || g.catchCooldown > 0 || g.stunTimer > 0) continue;
    const huntingSomeone = alivePlayers.some(
      (p) =>
        p.alive &&
        Math.abs((p.y ?? 0) - (g.y ?? 0)) <= 2.8 &&
        Math.hypot(p.x - g.x, p.z - g.z) <= 16.0,
    );
    if (huntingSomeone) {
      g.huntingTime = (g.huntingTime ?? 0) + clampedDt;
    }
  }

  // 7. Check Match Win / Loss conditions
  //    - Act 4 Escape Rift Victory: all Malice Breaches sealed AND any surviving investigator reaches Central Rift
  //    - Defeat (Eliminated): all investigators eliminated
  //    - Defeat (Timeout): 5:00 runs out before completing all Malice Breaches & escaping!
  const sealedSummary = breaches.filter((b) => b.sealed).length;
  const totalSummary = breaches.length;
  const anyAlive = state.players.some((p) => p.alive);
  if (state.escapeRift?.active) {
    const escaped = state.players.some(
      (p) =>
        p.alive &&
        Math.abs((p.y ?? 0) - state.escapeRift.y) <= 2.8 &&
        Math.hypot(p.x - state.escapeRift.x, p.z - state.escapeRift.z) <= ESCAPE_RIFT_RADIUS,
    );
    if (escaped) {
      state.phase = 'victory';
      events.push({
        kind: 'match_end',
        outcome: 'victory',
        sealedCount: sealedSummary,
        totalBreaches: totalSummary,
        timestamp: now,
      });
      return events;
    }
  }

  if (!anyAlive && state.players.length > 0) {
    state.phase = 'defeat';
    events.push({
      kind: 'match_end',
      outcome: 'defeat',
      defeatReason: 'eliminated',
      sealedCount: sealedSummary,
      totalBreaches: totalSummary,
      timestamp: now,
    });
  } else if (state.timeRemaining <= 0) {
    state.phase = 'defeat';
    events.push({
      kind: 'match_end',
      outcome: 'defeat',
      defeatReason: 'timeout',
      sealedCount: sealedSummary,
      totalBreaches: totalSummary,
      timestamp: now,
    });
  }

  return events;
}

/**
 * 鬼A (聽音鬼):
 * 聽到玩家腳步聲才移動，如果有多個玩家在移動則追蹤最近的玩家。每五秒偵測一次最近的玩家。
 */
function updateGhostA(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  effectiveObstacles: Obstacle[],
): void {
  const audiblePlayers = alivePlayers.filter((p) => p.makingNoise);
  const hasAnySound = audiblePlayers.length > 0 || state.decoys.length > 0;

  // Countdown 5-second detection timer
  if (ghost.scanTimer > 0) {
    ghost.scanTimer = Math.max(0, ghost.scanTimer - dt);
  }

  if (!hasAnySound) {
    // No footsteps or decoy bell: stops completely and listens
    ghost.state = 'listening';
    ghost.targetId = null;
    return;
  }

  const gy = ghost.y ?? 0;

  // Detect nearest audible source every 5 seconds (or immediately when waking from silence)
  const needsScan = ghost.scanTimer <= 0 || ghost.targetId === null;
  if (needsScan) {
    let bestId: string | null = null;
    let bestDist = Infinity;

    // Decoy bells act as loud footsteps that lure Ghost A
    for (const decoy of state.decoys) {
      const d = Math.hypot(decoy.x - ghost.x, (decoy.y ?? 0) - gy, decoy.z - ghost.z) * 0.7;
      if (d < bestDist) {
        bestDist = d;
        bestId = `decoy:${decoy.id}`;
      }
    }
    for (const p of audiblePlayers) {
      const d = Math.hypot(p.x - ghost.x, (p.y ?? 0) - gy, p.z - ghost.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = p.id;
      }
    }
    ghost.targetId = bestId;
    ghost.scanTimer = GHOST_A_SCAN_INTERVAL;
  }

  // Resolve target 3D position
  let tx: number | null = null;
  let ty = 0;
  let tz: number | null = null;

  if (ghost.targetId?.startsWith('decoy:')) {
    const decoyId = ghost.targetId.slice(6);
    const decoy = state.decoys.find((d) => d.id === decoyId);
    if (decoy) {
      tx = decoy.x;
      ty = decoy.y ?? 0;
      tz = decoy.z;
    }
  } else if (ghost.targetId) {
    const targetPlayer = audiblePlayers.find((p) => p.id === ghost.targetId);
    if (targetPlayer) {
      tx = targetPlayer.x;
      ty = targetPlayer.y ?? 0;
      tz = targetPlayer.z;
      ghost.lastKnownX = tx;
      ghost.lastKnownY = ty;
      ghost.lastKnownZ = tz;
    } else {
      // Locked player stopped moving, but another sound exists; keep heading to last heard point until 5s scan
      tx = ghost.lastKnownX;
      ty = ghost.lastKnownY ?? 0;
      tz = ghost.lastKnownZ;
    }
  }

  if (tx !== null && tz !== null) {
    ghost.state = 'chasing';
    const amp = state.maliceAmp ?? 1.0;
    const spd = GHOST_A_SPEED * amp * (ghost.slowTimer > 0 ? GHOST_SLOW_MULT : 1);
    moveGhostWithObstacles(ghost, tx, tz, spd, dt, effectiveObstacles, false, state.mapId, ty);
  } else {
    ghost.state = 'listening';
  }
}

/**
 * 鬼B (凝視鬼):
 * 看到人才追，但會隨機在地圖上遊蕩（包含二樓與三樓）。玩家必須脫離鬼的視野三秒才停止追。
 */
function updateGhostB(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  rng: () => number,
  effectiveObstacles: Obstacle[],
): void {
  const amp = state.maliceAmp ?? 1.0;
  const slowMult = (ghost.slowTimer > 0 ? GHOST_SLOW_MULT : 1) * amp;
  const gy = ghost.y ?? 0;
  // Check visible players
  let nearestVisible: PlayerState | null = null;
  let nearestVisDist = Infinity;
  for (const p of alivePlayers) {
    if (canGhostBSeePlayer(ghost, p, effectiveObstacles, state.mistClouds, state.mapId, amp)) {
      const d = Math.hypot(p.x - ghost.x, (p.y ?? 0) - gy, p.z - ghost.z);
      if (d < nearestVisDist) {
        nearestVisDist = d;
        nearestVisible = p;
      }
    }
  }

  if (ghost.state === 'chasing' && ghost.targetId) {
    const target = alivePlayers.find((p) => p.id === ghost.targetId);
    if (!target) {
      ghost.targetId = null;
      ghost.lostSightTimer = 0;
      ghost.state = 'wandering';
    } else {
      const seesTarget = canGhostBSeePlayer(
        ghost,
        target,
        effectiveObstacles,
        state.mistClouds,
        state.mapId,
        amp,
      );
      if (seesTarget) {
        ghost.lostSightTimer = 0;
        ghost.lastKnownX = target.x;
        ghost.lastKnownY = target.y ?? 0;
        ghost.lastKnownZ = target.z;
      } else if (nearestVisible) {
        // Switched to another visible player in sight
        ghost.targetId = nearestVisible.id;
        ghost.lostSightTimer = 0;
        ghost.lastKnownX = nearestVisible.x;
        ghost.lastKnownY = nearestVisible.y ?? 0;
        ghost.lastKnownZ = nearestVisible.z;
      } else {
        ghost.lostSightTimer += dt;
        // Continues chasing until player has been out of sight for 3 full seconds!
        if (ghost.lostSightTimer >= GHOST_B_LOST_SIGHT_TIMEOUT) {
          ghost.targetId = null;
          ghost.lostSightTimer = 0;
          ghost.state = 'wandering';
          const wp = pickRandomNavigablePoint(effectiveObstacles, rng, GHOST_RADIUS, state.mapId);
          ghost.waypointX = wp.x;
          ghost.waypointY = wp.y;
          ghost.waypointZ = wp.z;
        }
      }

      if (ghost.state === 'chasing') {
        const destX = seesTarget ? target.x : ghost.lastKnownX;
        const destY = seesTarget ? (target.y ?? 0) : (ghost.lastKnownY ?? 0);
        const destZ = seesTarget ? target.z : ghost.lastKnownZ;
        // If reached lastKnown while still within the 3s grace window, track target's general heading
        const distToDest = Math.hypot(destX - ghost.x, destY - gy, destZ - ghost.z);
        const chaseX = distToDest < 1.5 ? target.x : destX;
        const chaseY = distToDest < 1.5 ? (target.y ?? 0) : destY;
        const chaseZ = distToDest < 1.5 ? target.z : destZ;
        moveGhostWithObstacles(
          ghost,
          chaseX,
          chaseZ,
          GHOST_B_CHASE_SPEED * slowMult,
          dt,
          effectiveObstacles,
          false,
          state.mapId,
          chaseY,
        );
        return;
      }
    }
  } else if (nearestVisible) {
    ghost.state = 'chasing';
    ghost.targetId = nearestVisible.id;
    ghost.lostSightTimer = 0;
    ghost.lastKnownX = nearestVisible.x;
    ghost.lastKnownY = nearestVisible.y ?? 0;
    ghost.lastKnownZ = nearestVisible.z;
    moveGhostWithObstacles(
      ghost,
      nearestVisible.x,
      nearestVisible.z,
      GHOST_B_CHASE_SPEED * slowMult,
      dt,
      effectiveObstacles,
      false,
      state.mapId,
      nearestVisible.y ?? 0,
    );
    return;
  }

  // Random wandering across 1F & upper floors
  ghost.state = 'wandering';
  const wpY = ghost.waypointY ?? 0;
  const distToWp = Math.hypot(ghost.waypointX - ghost.x, wpY - gy, ghost.waypointZ - ghost.z);
  ghost.stuckTimer += dt;
  if (ghost.stuckTimer >= 2.4) {
    const moved = Math.hypot(ghost.x - ghost.lastCheckX, ghost.z - ghost.lastCheckZ);
    ghost.lastCheckX = ghost.x;
    ghost.lastCheckZ = ghost.z;
    ghost.stuckTimer = 0;
    if (moved < 1.0) {
      const wp = pickRandomNavigablePoint(effectiveObstacles, rng, GHOST_RADIUS, state.mapId);
      ghost.waypointX = wp.x;
      ghost.waypointY = wp.y;
      ghost.waypointZ = wp.z;
    }
  }
  if (distToWp < 2.2) {
    const wp = pickRandomNavigablePoint(effectiveObstacles, rng, GHOST_RADIUS, state.mapId);
    ghost.waypointX = wp.x;
    ghost.waypointY = wp.y;
    ghost.waypointZ = wp.z;
  }
  moveGhostWithObstacles(
    ghost,
    ghost.waypointX,
    ghost.waypointZ,
    GHOST_B_WANDER_SPEED * slowMult,
    dt,
    effectiveObstacles,
    false,
    state.mapId,
    ghost.waypointY ?? 0,
  );
}

/**
 * 鬼C (穿牆狂暴鬼):
 * 一般情況下無法抓人，但可以穿牆；每十秒隨機標記一點慢慢飄過去。
 * 每十秒進行判定，有機會進入狂暴狀態：不可穿牆，鎖定最近玩家高速追擊（包含上樓追殺），直到狂暴結束前不轉移目標。
 */
function updateGhostC(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  rng: () => number,
  events: SimEvent[],
  now: number,
  effectiveObstacles: Obstacle[],
): void {
  const amp = state.maliceAmp ?? 1.0;
  const slowMult = (ghost.slowTimer > 0 ? GHOST_SLOW_MULT : 1) * amp;
  const bound = getArenaHalf(state.mapId) - 6;
  const gy = ghost.y ?? 0;
  if (ghost.berserk) {
    ghost.berserkTimer -= dt;
    if (ghost.berserkTimer <= 0) {
      // Berserk ends → return to normal wall-phasing slow wander
      ghost.berserk = false;
      ghost.berserkTimer = 0;
      ghost.targetId = null;
      ghost.state = 'phase_wander';
      ghost.decisionTimer = GHOST_C_DECISION_INTERVAL;
      ghost.waypointX = (rng() * 2 - 1) * bound;
      ghost.waypointY = 0;
      ghost.waypointZ = (rng() * 2 - 1) * bound;
      events.push({
        kind: 'ghost_c_calm',
        ghostId: ghost.id,
        ghostType: 'C',
        x: ghost.x,
        z: ghost.z,
        timestamp: now,
      });
    } else {
      // Stay locked on the EXACT same target until berserk ends!
      ghost.state = 'berserk';
      const lockedTarget = alivePlayers.find((p) => p.id === ghost.targetId);
      if (lockedTarget) {
        moveGhostWithObstacles(
          ghost,
          lockedTarget.x,
          lockedTarget.z,
          GHOST_C_BERSERK_SPEED * slowMult,
          dt,
          effectiveObstacles,
          false, // CANNOT pass through walls during berserk!
          state.mapId,
          lockedTarget.y ?? 0,
        );
      } else {
        // Locked target died during berserk; keep running toward last waypoint without switching targets
        moveGhostWithObstacles(
          ghost,
          ghost.waypointX,
          ghost.waypointZ,
          GHOST_C_BERSERK_SPEED * slowMult,
          dt,
          effectiveObstacles,
          false,
          state.mapId,
          ghost.waypointY ?? 0,
        );
      }
      return;
    }
  }

  // Normal phase-wander state: every 10 seconds mark a random point AND roll for Berserk
  ghost.state = 'phase_wander';
  ghost.decisionTimer -= dt;
  if (ghost.decisionTimer <= 0) {
    ghost.decisionTimer = GHOST_C_DECISION_INTERVAL;
    ghost.waypointX = (rng() * 2 - 1) * bound;
    ghost.waypointY = 0;
    ghost.waypointZ = (rng() * 2 - 1) * bound;

    // Roll for Berserk (chance escalates with Malice Breach amplification!)
    const effectiveBerserkChance = Math.min(0.72, GHOST_C_BERSERK_CHANCE + (amp - 1) * 0.5);
    if (alivePlayers.length > 0 && rng() < effectiveBerserkChance) {
      // Lock onto nearest cursed player if any exist, otherwise nearest alive player
      const cursedPool = alivePlayers.filter((p) => p.cursedTimer > 0);
      const pool = cursedPool.length > 0 ? cursedPool : alivePlayers;
      let nearest = pool[0];
      let bestDist = Math.hypot(nearest.x - ghost.x, (nearest.y ?? 0) - gy, nearest.z - ghost.z);
      for (let i = 1; i < pool.length; i++) {
        const d = Math.hypot(pool[i].x - ghost.x, (pool[i].y ?? 0) - gy, pool[i].z - ghost.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = pool[i];
        }
      }
      ghost.berserk = true;
      ghost.berserkTimer = GHOST_C_BERSERK_DURATION;
      ghost.targetId = nearest.id;
      ghost.state = 'berserk';
      // Ensure Ghost C stands on a valid floor and is pushed out of obstacles when materializing into berserk
      const groundedY = getElevationAt(ghost.x, ghost.z, gy, state.mapId);
      const pushed = resolveCircleObstacles(
        ghost.x,
        ghost.z,
        GHOST_RADIUS,
        effectiveObstacles,
        false,
        groundedY,
        state.mapId,
      );
      ghost.x = pushed.x;
      ghost.z = pushed.z;
      ghost.y = getElevationAt(ghost.x, ghost.z, groundedY, state.mapId);

      events.push({
        kind: 'ghost_c_berserk',
        ghostId: ghost.id,
        ghostType: 'C',
        playerId: nearest.id,
        playerName: nearest.name,
        x: ghost.x,
        z: ghost.z,
        timestamp: now,
      });
      return;
    }
  }

  // Slow drift directly through walls toward random waypoint
  moveGhostWithObstacles(
    ghost,
    ghost.waypointX,
    ghost.waypointZ,
    GHOST_C_DRIFT_SPEED * slowMult,
    dt,
    effectiveObstacles,
    true, // CAN pass through walls in normal state!
    state.mapId,
    ghost.waypointY ?? 0,
  );
}

/**
 * 異度遊魂 (Ghost P) 斷線接管備援：無特殊能力，僅以標準速度隨機遊蕩並追逐近距離無遮蔽玩家。
 */
function updateGhostP(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  rng: () => number,
  effectiveObstacles: Obstacle[],
): void {
  const slowMult = ghost.slowTimer > 0 ? GHOST_SLOW_MULT : 1;
  const gy = ghost.y ?? 0;
  let nearest: PlayerState | null = null;
  let nearestDist = 14.0;
  for (const p of alivePlayers) {
    if (!p.alive || p.stealthTimer > 0) continue;
    const py = p.y ?? 0;
    if (Math.abs(py - gy) > 3.2) continue;
    if (areEntitiesSeparatedVertically(ghost.x, gy, ghost.z, p.x, py, p.z, state.mapId)) continue;
    const d = Math.hypot(p.x - ghost.x, p.z - ghost.z);
    if (
      d < nearestDist &&
      hasLineOfSight(
        ghost.x,
        ghost.z,
        p.x,
        p.z,
        effectiveObstacles,
        getFloorIndex((gy + py) * 0.5, state.mapId),
        state.mapId,
      )
    ) {
      nearestDist = d;
      nearest = p;
    }
  }

  if (nearest) {
    ghost.state = 'chasing';
    ghost.targetId = nearest.id;
    moveGhostWithObstacles(
      ghost,
      nearest.x,
      nearest.z,
      GHOST_PLAYER_P_SPEED * slowMult,
      dt,
      effectiveObstacles,
      false,
      state.mapId,
      nearest.y ?? 0,
    );
    return;
  }

  ghost.state = 'wandering';
  ghost.targetId = null;
  const wpY = ghost.waypointY ?? 0;
  const distToWp = Math.hypot(ghost.waypointX - ghost.x, wpY - gy, ghost.waypointZ - ghost.z);
  ghost.stuckTimer += dt;
  if (ghost.stuckTimer >= 2.4) {
    const moved = Math.hypot(ghost.x - ghost.lastCheckX, ghost.z - ghost.lastCheckZ);
    ghost.lastCheckX = ghost.x;
    ghost.lastCheckZ = ghost.z;
    ghost.stuckTimer = 0;
    if (moved < 1.0) {
      const wp = pickRandomNavigablePoint(effectiveObstacles, rng, GHOST_RADIUS, state.mapId);
      ghost.waypointX = wp.x;
      ghost.waypointY = wp.y;
      ghost.waypointZ = wp.z;
    }
  }
  if (distToWp < 2.2) {
    const wp = pickRandomNavigablePoint(effectiveObstacles, rng, GHOST_RADIUS, state.mapId);
    ghost.waypointX = wp.x;
    ghost.waypointY = wp.y;
    ghost.waypointZ = wp.z;
  }
  moveGhostWithObstacles(
    ghost,
    ghost.waypointX,
    ghost.waypointZ,
    GHOST_B_WANDER_SPEED * slowMult,
    dt,
    effectiveObstacles,
    false,
    state.mapId,
    ghost.waypointY ?? 0,
  );
}
