import {
  ARENA_HALF,
  GHOST_RADIUS,
  GHOST_SPAWN_ANCHORS,
  PLAYER_RADIUS,
  PLAYER_SPAWN_ZONES,
  createRng,
  findRandomClearPoint,
  generateMapObstacles,
  hasLineOfSight,
  resolveCircleObstacles,
} from './mapGen';
import type {
  GameMatchState,
  GhostConfig,
  GhostState,
  GhostType,
  ItemType,
  MapItem,
  PlayerInput,
  PlayerState,
  SimEvent,
} from './types';

export const MATCH_DURATION_SECONDS = 300; // 5 minutes
export const PLAYER_MAX_LIVES = 2;
export const GHOST_CATCH_COOLDOWN = 5.0; // 5s pause after catching a player
export const GHOST_CATCH_DISTANCE = 1.45;
export const PLAYER_RESPAWN_INVULN = 3.0;

// Movement speeds (m/s)
export const PLAYER_WALK_SPEED = 5.8;
export const PLAYER_SPRINT_SPEED = 8.9;
export const PLAYER_CROUCH_SPEED = 3.2;
export const PLAYER_SPEED_BOOST_MULT = 1.5;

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
export const ITEM_RESPAWN_TIME = 18.0;
export const SPEED_ITEM_DURATION = 6.0;
export const STEALTH_ITEM_DURATION = 7.0;
export const FLASH_ITEM_RADIUS = 15.0;
export const FLASH_STUN_DURATION = 4.0;
export const DECOY_BELL_DURATION = 8.0;

const ITEM_POOL: ItemType[] = ['speed', 'stealth', 'flash', 'decoy'];

export function sanitizeGhostConfig(cfg?: Partial<GhostConfig>): GhostConfig {
  const clamp = (v: unknown, def: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.floor(v) : def;
    return Math.max(0, Math.min(4, n));
  };
  let countA = clamp(cfg?.countA, 1);
  let countB = clamp(cfg?.countB, 1);
  let countC = clamp(cfg?.countC, 1);
  if (countA + countB + countC === 0) {
    countA = 1;
  }
  return { countA, countB, countC };
}

export function createMatchState(params: {
  seed: number;
  ghostConfig: GhostConfig;
  players: Array<{ id: string; name: string; colorIndex: number }>;
}): GameMatchState {
  const rng = createRng(params.seed);
  const ghostConfig = sanitizeGhostConfig(params.ghostConfig);
  const obstacles = generateMapObstacles(params.seed);

  const players: PlayerState[] = params.players.map((p, idx) => {
    const spawn = PLAYER_SPAWN_ZONES[idx % PLAYER_SPAWN_ZONES.length];
    return {
      id: p.id,
      name: p.name,
      colorIndex: p.colorIndex,
      x: spawn.x,
      z: spawn.z,
      yaw: spawn.yaw,
      pitch: 0,
      lives: PLAYER_MAX_LIVES,
      maxLives: PLAYER_MAX_LIVES,
      alive: true,
      connected: true,
      stamina: 100,
      isMoving: false,
      isSprinting: false,
      isCrouching: false,
      makingNoise: false,
      speedBoostTimer: 0,
      stealthTimer: 0,
      respawnInvulnTimer: 2.0,
      inventory: [],
      itemsUsed: 0,
      timesCaught: 0,
    };
  });

  const ghostTypes: GhostType[] = [
    ...Array<GhostType>(ghostConfig.countA).fill('A'),
    ...Array<GhostType>(ghostConfig.countB).fill('B'),
    ...Array<GhostType>(ghostConfig.countC).fill('C'),
  ];

  const ghosts: GhostState[] = ghostTypes.map((type, idx) => {
    const anchor = GHOST_SPAWN_ANCHORS[idx % GHOST_SPAWN_ANCHORS.length];
    const clearPos = resolveCircleObstacles(anchor.x, anchor.z, GHOST_RADIUS, obstacles, false);
    const wp = findRandomClearPoint(obstacles, rng, GHOST_RADIUS);
    return {
      id: `ghost_${type}_${idx}`,
      type,
      x: clearPos.x,
      z: clearPos.z,
      yaw: Math.atan2(-clearPos.x, -clearPos.z),
      state: type === 'A' ? 'listening' : type === 'B' ? 'wandering' : 'phase_wander',
      targetId: null,
      catchCooldown: 0,
      stunTimer: 0,
      scanTimer: 0,
      lostSightTimer: 0,
      lastKnownX: clearPos.x,
      lastKnownZ: clearPos.z,
      berserk: false,
      berserkTimer: 0,
      decisionTimer: GHOST_C_DECISION_INTERVAL,
      waypointX: wp.x,
      waypointZ: wp.z,
      stuckTimer: 0,
      lastCheckX: clearPos.x,
      lastCheckZ: clearPos.z,
    };
  });

  // Spawn 16 tactical items distributed across the 120x120m arena
  const items: MapItem[] = [];
  const itemAvoid: Array<{ x: number; z: number; minDist: number }> = [];
  for (let i = 0; i < 16; i++) {
    const pos = findRandomClearPoint(obstacles, rng, 0.7, itemAvoid);
    itemAvoid.push({ x: pos.x, z: pos.z, minDist: 10.0 });
    items.push({
      id: `item_${i}`,
      type: ITEM_POOL[i % ITEM_POOL.length],
      x: pos.x,
      z: pos.z,
      active: true,
      respawnTimer: 0,
    });
  }

  return {
    seed: params.seed,
    arenaHalf: ARENA_HALF,
    phase: 'playing',
    matchDuration: MATCH_DURATION_SECONDS,
    timeRemaining: MATCH_DURATION_SECONDS,
    elapsed: 0,
    ghostConfig,
    obstacles,
    players,
    ghosts,
    items,
    decoys: [],
  };
}

function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Smart obstacle-avoidance steering for ghosts that cannot pass through walls */
function moveGhostWithObstacles(
  ghost: GhostState,
  targetX: number,
  targetZ: number,
  speed: number,
  dt: number,
  obstacles: GameMatchState['obstacles'],
  ignoreObstacles: boolean,
): void {
  const dx = targetX - ghost.x;
  const dz = targetZ - ghost.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) return;

  const step = Math.min(dist, speed * dt);
  const desiredYaw = Math.atan2(dx, dz);

  if (ignoreObstacles) {
    const nx = ghost.x + (dx / dist) * step;
    const nz = ghost.z + (dz / dist) * step;
    const resolved = resolveCircleObstacles(nx, nz, GHOST_RADIUS, obstacles, true);
    ghost.x = resolved.x;
    ghost.z = resolved.z;
    ghost.yaw = desiredYaw;
    return;
  }

  // Try direct movement first
  const directX = ghost.x + (dx / dist) * step;
  const directZ = ghost.z + (dz / dist) * step;
  const directResolved = resolveCircleObstacles(directX, directZ, GHOST_RADIUS, obstacles, false);
  const directProgress = Math.hypot(directResolved.x - ghost.x, directResolved.z - ghost.z);

  if (directProgress >= step * 0.65) {
    ghost.x = directResolved.x;
    ghost.z = directResolved.z;
    ghost.yaw = desiredYaw;
    return;
  }

  // If blocked by an obstacle, probe angled steering directions (±35°, ±70°, ±105°)
  const probeAngles = [0.6, -0.6, 1.2, -1.2, 1.85, -1.85];
  let bestX = directResolved.x;
  let bestZ = directResolved.z;
  let bestScore = -Infinity;
  let bestYaw = desiredYaw;

  for (const offset of probeAngles) {
    const yaw = desiredYaw + offset;
    const tx = ghost.x + Math.sin(yaw) * step;
    const tz = ghost.z + Math.cos(yaw) * step;
    const res = resolveCircleObstacles(tx, tz, GHOST_RADIUS, obstacles, false);
    const moved = Math.hypot(res.x - ghost.x, res.z - ghost.z);
    if (moved < step * 0.35) continue;
    const newDist = Math.hypot(targetX - res.x, targetZ - res.z);
    // Prefer directions that make forward movement AND minimize distance to target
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
  ghost.yaw = bestYaw;
}

/** Check if Ghost B sees a specific player */
export function canGhostBSeePlayer(
  ghost: GhostState,
  player: PlayerState,
  obstacles: GameMatchState['obstacles'],
): boolean {
  if (!player.alive || player.stealthTimer > 0) return false;
  const dx = player.x - ghost.x;
  const dz = player.z - ghost.z;
  const dist = Math.hypot(dx, dz);
  if (dist > GHOST_B_VISION_RANGE) return false;
  if (dist > 4.2) {
    const angleToPlayer = Math.atan2(dx, dz);
    const diff = Math.abs(normalizeAngle(angleToPlayer - ghost.yaw));
    if (diff > GHOST_B_HALF_FOV) return false;
  }
  return hasLineOfSight(ghost.x, ghost.z, player.x, player.z, obstacles);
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

  const itemType = player.inventory.splice(slotIndex, 1)[0];
  player.itemsUsed += 1;

  if (itemType === 'speed') {
    player.speedBoostTimer = SPEED_ITEM_DURATION;
  } else if (itemType === 'stealth') {
    player.stealthTimer = STEALTH_ITEM_DURATION;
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
      z: player.z,
      remaining: DECOY_BELL_DURATION,
      ownerId: player.id,
    });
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

/** Advance the entire authoritative match simulation by dt seconds */
export function stepMatchSimulation(
  state: GameMatchState,
  inputs: Record<string, PlayerInput>,
  dt: number,
  rng: () => number = Math.random,
  now = Date.now(),
): SimEvent[] {
  const events: SimEvent[] = [];
  if (state.phase !== 'playing') return events;

  const clampedDt = Math.min(Math.max(dt, 0), 0.1);
  state.elapsed += clampedDt;
  state.timeRemaining = Math.max(0, state.timeRemaining - clampedDt);

  // 1. Update active Decoy Bells
  for (let i = state.decoys.length - 1; i >= 0; i--) {
    state.decoys[i].remaining -= clampedDt;
    if (state.decoys[i].remaining <= 0) {
      state.decoys.splice(i, 1);
    }
  }

  // 2. Update Players
  for (const player of state.players) {
    if (player.speedBoostTimer > 0) player.speedBoostTimer = Math.max(0, player.speedBoostTimer - clampedDt);
    if (player.stealthTimer > 0) player.stealthTimer = Math.max(0, player.stealthTimer - clampedDt);
    if (player.respawnInvulnTimer > 0) {
      player.respawnInvulnTimer = Math.max(0, player.respawnInvulnTimer - clampedDt);
    }

    if (!player.alive) {
      player.isMoving = false;
      player.isSprinting = false;
      player.isCrouching = false;
      player.makingNoise = false;
      continue;
    }

    const inp = inputs[player.id];
    const moveFwd = inp ? Math.max(-1, Math.min(1, inp.moveForward)) : 0;
    const moveRight = inp ? Math.max(-1, Math.min(1, inp.moveRight)) : 0;
    if (inp) {
      player.yaw = inp.yaw;
      player.pitch = Math.max(-Math.PI * 0.46, Math.min(Math.PI * 0.46, inp.pitch));
    }

    const inputMag = Math.hypot(moveFwd, moveRight);
    const wantsMove = inputMag > 0.05;
    const isCrouching = Boolean(inp?.crouch);
    const wantsSprint = Boolean(inp?.sprint) && !isCrouching && wantsMove && player.stamina > 3;

    if (wantsSprint && player.speedBoostTimer <= 0) {
      player.stamina = Math.max(0, player.stamina - 24 * clampedDt);
    } else {
      player.stamina = Math.min(100, player.stamina + (wantsMove ? 11 : 20) * clampedDt);
    }

    let speed = PLAYER_WALK_SPEED;
    if (isCrouching) speed = PLAYER_CROUCH_SPEED;
    else if (wantsSprint) speed = PLAYER_SPRINT_SPEED;
    if (player.speedBoostTimer > 0) speed *= PLAYER_SPEED_BOOST_MULT;

    const prevX = player.x;
    const prevZ = player.z;

    if (wantsMove) {
      const nf = moveFwd / inputMag;
      const nr = moveRight / inputMag;
      // Camera forward in Three.js with yaw = 0 faces -Z: forward = (-sin(yaw), -cos(yaw)), right = (cos(yaw), -sin(yaw))
      const sinY = Math.sin(player.yaw);
      const cosY = Math.cos(player.yaw);
      const vx = (-sinY * nf + cosY * nr) * speed;
      const vz = (-cosY * nf - sinY * nr) * speed;

      const next = resolveCircleObstacles(
        player.x + vx * clampedDt,
        player.z + vz * clampedDt,
        PLAYER_RADIUS,
        state.obstacles,
        false,
      );
      player.x = next.x;
      player.z = next.z;
    }

    const movedDist = Math.hypot(player.x - prevX, player.z - prevZ);
    player.isMoving = movedDist > 0.005;
    player.isSprinting = wantsSprint && player.isMoving;
    player.isCrouching = isCrouching;
    // Footstep sound is emitted whenever moving, NOT crouching, and NOT stealthed
    player.makingNoise = player.isMoving && !player.isCrouching && player.stealthTimer <= 0;

    // 3. Item pickup check
    if (player.inventory.length < 3) {
      for (const item of state.items) {
        if (!item.active) continue;
        if (Math.hypot(item.x - player.x, item.z - player.z) <= ITEM_PICKUP_RADIUS) {
          item.active = false;
          item.respawnTimer = ITEM_RESPAWN_TIME;
          player.inventory.push(item.type);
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

  // 4. Respawn inactive items
  for (const item of state.items) {
    if (!item.active) {
      item.respawnTimer -= clampedDt;
      if (item.respawnTimer <= 0) {
        const pos = findRandomClearPoint(state.obstacles, rng, 0.7);
        item.x = pos.x;
        item.z = pos.z;
        item.type = ITEM_POOL[Math.floor(rng() * ITEM_POOL.length)];
        item.active = true;
        item.respawnTimer = 0;
      }
    }
  }

  // 5. Update Ghosts (A, B, C)
  const alivePlayers = state.players.filter((p) => p.alive);

  for (const ghost of state.ghosts) {
    // Handle catch 5-second cooldown first
    if (ghost.catchCooldown > 0) {
      ghost.catchCooldown = Math.max(0, ghost.catchCooldown - clampedDt);
      ghost.state = 'cooldown';
      continue;
    }

    // Handle Soul Flash stun
    if (ghost.stunTimer > 0) {
      ghost.stunTimer = Math.max(0, ghost.stunTimer - clampedDt);
      ghost.state = 'stunned';
      continue;
    }

    if (ghost.type === 'A') {
      updateGhostA(ghost, alivePlayers, state, clampedDt);
    } else if (ghost.type === 'B') {
      updateGhostB(ghost, alivePlayers, state, clampedDt, rng);
    } else {
      updateGhostC(ghost, alivePlayers, state, clampedDt, rng, events, now);
    }

    // 6. Catch detection (Ghost C can ONLY catch when berserk!)
    const canCatchNow =
      ghost.catchCooldown <= 0 &&
      ghost.stunTimer <= 0 &&
      (ghost.type !== 'C' || ghost.berserk);

    if (canCatchNow) {
      for (const player of alivePlayers) {
        if (!player.alive || player.respawnInvulnTimer > 0) continue;
        const dist = Math.hypot(player.x - ghost.x, player.z - ghost.z);
        if (dist <= GHOST_CATCH_DISTANCE) {
          // Catch!
          player.lives = Math.max(0, player.lives - 1);
          player.timesCaught += 1;
          ghost.catchCooldown = GHOST_CATCH_COOLDOWN; // 5.0 seconds pause!
          ghost.state = 'cooldown';
          ghost.targetId = null;

          if (player.lives > 0) {
            // Respawn at a random distant safe location (never in place!)
            const avoid: Array<{ x: number; z: number; minDist: number }> = [
              { x: player.x, z: player.z, minDist: 18.0 },
              ...state.ghosts.map((g) => ({ x: g.x, z: g.z, minDist: 20.0 })),
            ];
            const respawnPos = findRandomClearPoint(state.obstacles, rng, PLAYER_RADIUS, avoid);
            player.x = respawnPos.x;
            player.z = respawnPos.z;
            player.stamina = 100;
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

  // 7. Check Match Win / Loss conditions
  const anyAlive = state.players.some((p) => p.alive);
  if (!anyAlive && state.players.length > 0) {
    state.phase = 'defeat';
    events.push({ kind: 'match_end', outcome: 'defeat', timestamp: now });
  } else if (state.timeRemaining <= 0) {
    state.phase = 'victory';
    events.push({ kind: 'match_end', outcome: 'victory', timestamp: now });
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

  // Detect nearest audible source every 5 seconds (or immediately when waking from silence)
  const needsScan = ghost.scanTimer <= 0 || ghost.targetId === null;
  if (needsScan) {
    let bestId: string | null = null;
    let bestDist = Infinity;

    // Decoy bells act as loud footsteps that lure Ghost A
    for (const decoy of state.decoys) {
      const d = Math.hypot(decoy.x - ghost.x, decoy.z - ghost.z) * 0.7; // slight acoustic attraction bias
      if (d < bestDist) {
        bestDist = d;
        bestId = `decoy:${decoy.id}`;
      }
    }
    for (const p of audiblePlayers) {
      const d = Math.hypot(p.x - ghost.x, p.z - ghost.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = p.id;
      }
    }
    ghost.targetId = bestId;
    ghost.scanTimer = GHOST_A_SCAN_INTERVAL;
  }

  // Resolve target position
  let tx: number | null = null;
  let tz: number | null = null;

  if (ghost.targetId?.startsWith('decoy:')) {
    const decoyId = ghost.targetId.slice(6);
    const decoy = state.decoys.find((d) => d.id === decoyId);
    if (decoy) {
      tx = decoy.x;
      tz = decoy.z;
    }
  } else if (ghost.targetId) {
    const targetPlayer = audiblePlayers.find((p) => p.id === ghost.targetId);
    if (targetPlayer) {
      tx = targetPlayer.x;
      tz = targetPlayer.z;
      ghost.lastKnownX = tx;
      ghost.lastKnownZ = tz;
    } else {
      // Locked player stopped moving, but another sound exists; keep heading to last heard point until 5s scan
      tx = ghost.lastKnownX;
      tz = ghost.lastKnownZ;
    }
  }

  if (tx !== null && tz !== null) {
    ghost.state = 'chasing';
    moveGhostWithObstacles(ghost, tx, tz, GHOST_A_SPEED, dt, state.obstacles, false);
  } else {
    ghost.state = 'listening';
  }
}

/**
 * 鬼B (凝視鬼):
 * 看到人才追，但會隨機在地圖上遊蕩。玩家必須脫離鬼的視野三秒才停止追。
 */
function updateGhostB(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  rng: () => number,
): void {
  // Check visible players
  let nearestVisible: PlayerState | null = null;
  let nearestVisDist = Infinity;
  for (const p of alivePlayers) {
    if (canGhostBSeePlayer(ghost, p, state.obstacles)) {
      const d = Math.hypot(p.x - ghost.x, p.z - ghost.z);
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
      const seesTarget = canGhostBSeePlayer(ghost, target, state.obstacles);
      if (seesTarget) {
        ghost.lostSightTimer = 0;
        ghost.lastKnownX = target.x;
        ghost.lastKnownZ = target.z;
      } else if (nearestVisible) {
        // Switched to another visible player in sight
        ghost.targetId = nearestVisible.id;
        ghost.lostSightTimer = 0;
        ghost.lastKnownX = nearestVisible.x;
        ghost.lastKnownZ = nearestVisible.z;
      } else {
        ghost.lostSightTimer += dt;
        // Continues chasing until player has been out of sight for 3 full seconds!
        if (ghost.lostSightTimer >= GHOST_B_LOST_SIGHT_TIMEOUT) {
          ghost.targetId = null;
          ghost.lostSightTimer = 0;
          ghost.state = 'wandering';
          const wp = findRandomClearPoint(state.obstacles, rng, GHOST_RADIUS);
          ghost.waypointX = wp.x;
          ghost.waypointZ = wp.z;
        }
      }

      if (ghost.state === 'chasing') {
        const destX = seesTarget ? target.x : ghost.lastKnownX;
        const destZ = seesTarget ? target.z : ghost.lastKnownZ;
        // If reached lastKnown while still within the 3s grace window, track target's general heading
        const distToDest = Math.hypot(destX - ghost.x, destZ - ghost.z);
        const chaseX = distToDest < 1.2 ? target.x : destX;
        const chaseZ = distToDest < 1.2 ? target.z : destZ;
        moveGhostWithObstacles(ghost, chaseX, chaseZ, GHOST_B_CHASE_SPEED, dt, state.obstacles, false);
        return;
      }
    }
  } else if (nearestVisible) {
    ghost.state = 'chasing';
    ghost.targetId = nearestVisible.id;
    ghost.lostSightTimer = 0;
    ghost.lastKnownX = nearestVisible.x;
    ghost.lastKnownZ = nearestVisible.z;
    moveGhostWithObstacles(
      ghost,
      nearestVisible.x,
      nearestVisible.z,
      GHOST_B_CHASE_SPEED,
      dt,
      state.obstacles,
      false,
    );
    return;
  }

  // Random wandering across the map
  ghost.state = 'wandering';
  const distToWp = Math.hypot(ghost.waypointX - ghost.x, ghost.waypointZ - ghost.z);
  ghost.stuckTimer += dt;
  if (ghost.stuckTimer >= 2.0) {
    const moved = Math.hypot(ghost.x - ghost.lastCheckX, ghost.z - ghost.lastCheckZ);
    ghost.lastCheckX = ghost.x;
    ghost.lastCheckZ = ghost.z;
    ghost.stuckTimer = 0;
    if (moved < 1.0) {
      const wp = findRandomClearPoint(state.obstacles, rng, GHOST_RADIUS);
      ghost.waypointX = wp.x;
      ghost.waypointZ = wp.z;
    }
  }
  if (distToWp < 2.2) {
    const wp = findRandomClearPoint(state.obstacles, rng, GHOST_RADIUS);
    ghost.waypointX = wp.x;
    ghost.waypointZ = wp.z;
  }
  moveGhostWithObstacles(
    ghost,
    ghost.waypointX,
    ghost.waypointZ,
    GHOST_B_WANDER_SPEED,
    dt,
    state.obstacles,
    false,
  );
}

/**
 * 鬼C (穿牆狂暴鬼):
 * 一般情況下無法抓人，但可以穿牆；每十秒隨機標記一點慢慢飄過去。
 * 每十秒進行判定，有機會進入狂暴狀態：不可穿牆，鎖定最近玩家高速追擊，直到狂暴結束前不轉移目標。
 */
function updateGhostC(
  ghost: GhostState,
  alivePlayers: PlayerState[],
  state: GameMatchState,
  dt: number,
  rng: () => number,
  events: SimEvent[],
  now: number,
): void {
  if (ghost.berserk) {
    ghost.berserkTimer -= dt;
    if (ghost.berserkTimer <= 0) {
      // Berserk ends → return to normal wall-phasing slow wander
      ghost.berserk = false;
      ghost.berserkTimer = 0;
      ghost.targetId = null;
      ghost.state = 'phase_wander';
      ghost.decisionTimer = GHOST_C_DECISION_INTERVAL;
      const bound = ARENA_HALF - 4;
      ghost.waypointX = (rng() * 2 - 1) * bound;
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
          GHOST_C_BERSERK_SPEED,
          dt,
          state.obstacles,
          false, // CANNOT pass through walls during berserk!
        );
      } else {
        // Locked target died during berserk; keep running toward last waypoint without switching targets
        moveGhostWithObstacles(
          ghost,
          ghost.waypointX,
          ghost.waypointZ,
          GHOST_C_BERSERK_SPEED,
          dt,
          state.obstacles,
          false,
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
    const bound = ARENA_HALF - 4;
    ghost.waypointX = (rng() * 2 - 1) * bound;
    ghost.waypointZ = (rng() * 2 - 1) * bound;

    // Roll for Berserk (if at least 1 alive player exists)
    if (alivePlayers.length > 0 && rng() < GHOST_C_BERSERK_CHANCE) {
      // Lock onto nearest alive player
      let nearest = alivePlayers[0];
      let bestDist = Math.hypot(nearest.x - ghost.x, nearest.z - ghost.z);
      for (let i = 1; i < alivePlayers.length; i++) {
        const d = Math.hypot(alivePlayers[i].x - ghost.x, alivePlayers[i].z - ghost.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = alivePlayers[i];
        }
      }
      ghost.berserk = true;
      ghost.berserkTimer = GHOST_C_BERSERK_DURATION;
      ghost.targetId = nearest.id;
      ghost.state = 'berserk';
      // Push out of any obstacle immediately since berserk Ghost C cannot phase through walls
      const pushed = resolveCircleObstacles(ghost.x, ghost.z, GHOST_RADIUS, state.obstacles, false);
      ghost.x = pushed.x;
      ghost.z = pushed.z;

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
    GHOST_C_DRIFT_SPEED,
    dt,
    state.obstacles,
    true, // CAN pass through walls in normal state!
  );
}
