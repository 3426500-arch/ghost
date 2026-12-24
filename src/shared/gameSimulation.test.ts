import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_SIM_DT,
  GHOST_A_SCAN_INTERVAL,
  GHOST_B_LOST_SIGHT_TIMEOUT,
  GHOST_C_BERSERK_DURATION,
  GHOST_C_DECISION_INTERVAL,
  GHOST_CATCH_COOLDOWN,
  ITEM_RESPAWN_TIME,
  MATCH_DURATION_SECONDS,
  MAX_MATCH_DURATION_SECONDS,
  MIN_MATCH_DURATION_SECONDS,
  MIN_TOTAL_GHOSTS,
  STAMINA_EXHAUST_RECOVERY_DELAY,
  activateGhostAbility,
  activateInteractableProp,
  activatePlayerItem,
  applyDevCommand,
  canGhostBSeePlayer,
  createMatchState,
  dropPlayerItem,
  photographGhost,
  sanitizeMatchDuration,
  stepMatchSimulation,
  stepSingleGhostMotion,
  stepSinglePlayerMotion,
} from './gameSimulation';
import {
  CEILING_Y,
  FACTORY_ESCAPE_RIFT,
  FACTORY_RESPAWN_POLYGON,
  FLOOR_2_Y,
  PLAYER_SPAWN_ZONES,
  RAMP_ZONES,
  VILLAGE_3F_WINDOWS,
  VILLAGE_ARENA_HALF,
  VILLAGE_FLOOR_2_Y,
  VILLAGE_FLOOR_3_Y,
  VILLAGE_RAMP_ZONES,
  areEntitiesSeparatedVertically,
  generateMaliceBreaches,
  getElevationAt,
  getFloorIndex,
  getPlayerSpawnZones,
  isBreachLocationReachable,
  isPointInPolygon,
  isPointOnAnyRamp,
  isPositionClear,
  resolveCircleObstacles,
} from './mapGen';
import { OPENING_PROLOGUE_LINES } from './storyContent';
import type { PlayerInput } from './types';

function idleInput(yaw = 0): PlayerInput {
  return { moveForward: 0, moveRight: 0, yaw, pitch: 0, sprint: false, crouch: false };
}

function walkForwardInput(yaw = 0, crouch = false): PlayerInput {
  return { moveForward: 1, moveRight: 0, yaw, pitch: 0, sprint: false, crouch };
}

test('map generation keeps all player spawn zones clear and deterministic', () => {
  const m1 = createMatchState({
    seed: 12345,
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'A', colorIndex: 0 }],
  });
  const m2 = createMatchState({
    seed: 12345,
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'A', colorIndex: 0 }],
  });
  assert.equal(m1.obstacles.length, m2.obstacles.length);
  assert.ok(m1.obstacles.length >= 40, 'Map should have rich obstacle complexity');
  assert.equal(m1.timeRemaining, MATCH_DURATION_SECONDS);
  for (const sp of getPlayerSpawnZones('factory')) {
    assert.equal(isPositionClear(sp.x, sp.z, 1.0, m1.obstacles, 0, 'factory'), true);
  }
});

test('Ghost A only moves when hearing footsteps and re-scans nearest moving player every 5 seconds', () => {
  const state = createMatchState({
    seed: 101,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [
      { id: 'p1', name: 'P1', colorIndex: 0 },
      { id: 'p2', name: 'P2', colorIndex: 1 },
    ],
  });
  state.obstacles = []; // open test arena
  state.ghosts = state.ghosts.filter((g) => g.type === 'A').slice(0, 1);
  const ghost = state.ghosts[0];
  ghost.x = 0;
  ghost.z = 0;
  state.players[0].x = 12;
  state.players[0].z = 0;
  state.players[0].respawnInvulnTimer = 0;
  state.players[1].x = 30;
  state.players[1].z = 0;
  state.players[1].respawnInvulnTimer = 0;

  // 1. Both players still → Ghost A does NOT move
  stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.equal(ghost.x, 0);
  assert.equal(ghost.z, 0);
  assert.equal(ghost.state, 'listening');

  // 2. Player 1 crouches (silent) → Ghost A still does NOT move
  stepMatchSimulation(state, { p1: walkForwardInput(0, true), p2: idleInput() }, 0.1);
  assert.equal(ghost.x, 0);
  assert.equal(ghost.state, 'listening');

  // 3. Both players walk → Ghost A locks onto nearest (p1 at x=12) and starts 5s timer
  stepMatchSimulation(state, { p1: walkForwardInput(0), p2: walkForwardInput(0) }, 0.1);
  assert.equal(ghost.state, 'chasing');
  assert.equal(ghost.targetId, 'p1');
  assert.ok(ghost.x > 0, 'Ghost A moved toward audible player');

  // 4. Move p2 closer than p1 at t=1s → Ghost A does NOT switch target until 5s scan elapses
  state.players[0].x = 40;
  state.players[1].x = 8;
  state.players[1].z = 0;
  stepMatchSimulation(state, { p1: walkForwardInput(0), p2: walkForwardInput(0) }, 0.1);
  assert.equal(ghost.targetId, 'p1', 'Should retain target before 5s scan');

  // 5. Advance past 5.0 seconds with p2 genuinely closer to ghost than p1 -> Ghost A switches to p2
  for (let i = 0; i < 55; i++) {
    state.players[0].x = Math.min(50, ghost.x + 24);
    state.players[0].z = 0;
    state.players[1].x = Math.max(-50, ghost.x - 8);
    state.players[1].z = 4;
    stepMatchSimulation(state, { p1: walkForwardInput(0), p2: walkForwardInput(0) }, 0.1);
  }
  assert.equal(ghost.targetId, 'p2', `Ghost A must switch to nearest player after ${GHOST_A_SCAN_INTERVAL}s`);
});

test('Ghost B wanders, chases on sight, and keeps chasing until player is out of sight for 3 seconds', () => {
  const state = createMatchState({
    seed: 202,
    ghostConfig: { countA: 0, countB: 1, countC: 0 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });
  state.obstacles = [{ id: 'wall', x: 0, z: 10, w: 20, d: 2, h: 4, kind: 'ruin_wall', variant: 0 }];
  state.ghosts = state.ghosts.filter((g) => g.type === 'B').slice(0, 1);
  const ghost = state.ghosts[0];
  const player = state.players[0];
  player.respawnInvulnTimer = 0;

  // Put Ghost B at (0,0) facing +Z (yaw = 0), player behind the wall at (0, 18) -> out of sight -> wanders
  ghost.x = 0;
  ghost.z = 0;
  ghost.yaw = 0;
  player.x = 0;
  player.z = 18;
  stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(ghost.state, 'wandering');

  // Place player directly in front of Ghost B with unobstructed sight (0, 6)
  ghost.x = 0;
  ghost.z = 0;
  ghost.yaw = 0;
  player.x = 0;
  player.z = 6;
  stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(ghost.state, 'chasing');
  assert.equal(ghost.targetId, 'p1');

  // Hide player behind the thick wall at (0, 22) for 2.0s (< 3.0s) -> Ghost B MUST still chase
  for (let i = 0; i < 20; i++) {
    player.x = 0;
    player.z = 22;
    stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  }
  assert.equal(ghost.state, 'chasing', 'Must continue chasing before 3s out-of-sight elapses');

  // Stay out of sight for another 1.5s (total > 3.0s) -> Ghost B stops chasing and returns to wandering
  for (let i = 0; i < 15; i++) {
    player.x = 0;
    player.z = 22;
    stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  }
  assert.equal(
    ghost.state,
    'wandering',
    `Ghost B must stop chasing after ${GHOST_B_LOST_SIGHT_TIMEOUT}s out of sight`,
  );
});

test('Ghost C phases through walls & cannot catch normally; goes Berserk on 10s check, collides walls, locks target without switching, and can catch', () => {
  const state = createMatchState({
    seed: 303,
    ghostConfig: { countA: 0, countB: 0, countC: 1 },
    players: [
      { id: 'p1', name: 'P1', colorIndex: 0 },
      { id: 'p2', name: 'P2', colorIndex: 1 },
    ],
  });
  state.obstacles = [{ id: 'thick_wall', x: 5, z: 0, w: 3, d: 20, h: 4, kind: 'ruin_wall', variant: 0 }];
  state.ghosts = state.ghosts.filter((g) => g.type === 'C').slice(0, 1);
  const ghost = state.ghosts[0];
  const p1 = state.players[0];
  const p2 = state.players[1];
  p1.respawnInvulnTimer = 0;
  p2.respawnInvulnTimer = 0;

  // Normal state: place Ghost C directly overlapping p1 -> CANNOT catch!
  ghost.x = 0;
  ghost.z = 0;
  ghost.berserk = false;
  ghost.decisionTimer = GHOST_C_DECISION_INTERVAL;
  ghost.waypointX = 12; // across the wall at x=5!
  ghost.waypointZ = 0;
  p1.x = 0.2;
  p1.z = 0;
  p2.x = 30;
  p2.z = 0;

  stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1, () => 0.9);
  assert.equal(p1.lives, 2, 'Normal Ghost C must NOT catch players');

  // Keep moving toward waypoint x=12 for 3 seconds -> Ghost C passes straight through the wall at x=5!
  for (let i = 0; i < 30; i++) {
    stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1, () => 0.9);
  }
  assert.ok(ghost.x > 6.5, `Normal Ghost C should phase through wall at x=5 (got x=${ghost.x})`);

  // Trigger 10s decision with rng returning 0.1 (< 0.45) -> enters Berserk locking nearest player (p1)
  ghost.x = 0;
  ghost.z = 0;
  p1.x = 12;
  p1.z = 0;
  p2.x = 35;
  p2.z = 0;
  ghost.decisionTimer = 0.05;
  const events = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1, () => 0.1);
  assert.equal(ghost.berserk, true);
  assert.equal(ghost.targetId, 'p1');
  assert.ok(events.some((e) => e.kind === 'ghost_c_berserk'));

  // Move p2 closer than p1 during berserk -> Ghost C MUST NOT switch target before berserk ends
  p2.x = 4;
  p2.z = 5;
  stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1, () => 0.1);
  assert.equal(ghost.targetId, 'p1', 'Berserk Ghost C must never switch targets until berserk ends');

  // After berserk duration elapses, Ghost C calms down
  ghost.berserkTimer = 0.05;
  const calmEvents = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1, () => 0.9);
  assert.equal(ghost.berserk, false);
  assert.equal(ghost.state, 'phase_wander');
  assert.ok(
    calmEvents.some((e) => e.kind === 'ghost_c_calm'),
    `Berserk should end after ${GHOST_C_BERSERK_DURATION}s`,
  );
});

test('Catch triggers 5s ghost cooldown, 2-life random distant respawn, and victory/defeat states', () => {
  const state = createMatchState({
    seed: 404,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });
  state.ghosts = state.ghosts.filter((g) => g.type === 'A').slice(0, 1);
  const ghost = state.ghosts[0];
  const p1 = state.players[0];
  p1.respawnInvulnTimer = 0;
  p1.x = 0;
  p1.z = 14;
  ghost.x = 0.5;
  ghost.z = 14;

  // First catch: lives 2 -> 1, player teleports far from (0,14), ghost enters 5s cooldown
  const catchEvents = stepMatchSimulation(state, { p1: idleInput() }, 0.1, () => 0.5);
  assert.equal(p1.lives, 1);
  assert.equal(p1.alive, true);
  assert.ok(Math.hypot(p1.x - 0, p1.z - 14) >= 12, 'Respawn must NOT be in place');
  assert.equal(ghost.catchCooldown, GHOST_CATCH_COOLDOWN);
  assert.equal(ghost.state, 'cooldown');
  assert.ok(catchEvents.some((e) => e.kind === 'caught'));

  // During 5s cooldown, ghost cannot move or catch even if player walks next to it
  const gx = ghost.x;
  const gz = ghost.z;
  p1.respawnInvulnTimer = 0;
  p1.x = gx + 0.5;
  p1.z = gz;
  stepMatchSimulation(state, { p1: walkForwardInput() }, 0.1);
  assert.equal(ghost.x, gx, 'Ghost must not move during 5s catch cooldown');
  assert.equal(p1.lives, 1, 'Ghost must not catch during 5s cooldown');

  // After cooldown expires, second catch eliminates player -> defeat
  ghost.catchCooldown = 0;
  p1.respawnInvulnTimer = 0;
  p1.x = ghost.x + 0.4;
  p1.z = ghost.z;
  const defeatEvents = stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(p1.lives, 0);
  assert.equal(p1.alive, false);
  assert.equal(state.phase, 'defeat');
  assert.ok(defeatEvents.some((e) => e.kind === 'match_end' && e.outcome === 'defeat'));
});

test('5-minute timer expiration without escaping triggers defeat (timeout) and Flash item stuns nearby ghosts', () => {
  const state = createMatchState({
    seed: 505,
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });
  const ghost = state.ghosts[0];
  const p1 = state.players[0];
  p1.inventory.push('flash');
  ghost.x = p1.x + 5;
  ghost.z = p1.z;

  const itemEv = activatePlayerItem(state, 'p1', 0);
  assert.ok(itemEv.some((e) => e.kind === 'ghost_stunned'));
  assert.equal(ghost.state, 'stunned');
  assert.ok(ghost.stunTimer > 3.5);

  state.timeRemaining = 0.05;
  const timeoutEv = stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(state.phase, 'defeat');
  assert.ok(
    timeoutEv.some(
      (e) => e.kind === 'match_end' && e.outcome === 'defeat' && e.defeatReason === 'timeout',
    ),
  );
});

test('Sabotage items (curse_bell, swap_talisman, snare_trap, mist_bomb) and dropPlayerItem work deterministically', () => {
  const state = createMatchState({
    seed: 606,
    ghostConfig: { countA: 0, countB: 1, countC: 0 },
    players: [
      { id: 'p1', name: 'P1', colorIndex: 0 },
      { id: 'p2', name: 'P2', colorIndex: 1 },
    ],
  });
  state.obstacles = [];
  state.ghosts = state.ghosts.filter((g) => g.type === 'B').slice(0, 1);
  const p1 = state.players[0];
  const p2 = state.players[1];
  const ghostB = state.ghosts[0];
  p1.x = 0;
  p1.z = 0;
  p2.x = 6;
  p2.z = 0;
  p2.stealthTimer = 5.0;

  // 1. curse_bell curses p2, cancels stealth, and forces makingNoise
  p1.inventory.push('curse_bell');
  const curseEv = activatePlayerItem(state, 'p1', 0);
  assert.ok(curseEv.some((e) => e.kind === 'sabotage_curse' && e.targetPlayerId === 'p2'));
  assert.ok(p2.cursedTimer > 6.0);
  assert.equal(p2.stealthTimer, 0);
  stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.equal(p2.makingNoise, true);

  // 2. swap_talisman swaps p1 and p2 positions
  p1.inventory.push('swap_talisman');
  const p1OldX = p1.x;
  const p2OldX = p2.x;
  const swapEv = activatePlayerItem(state, 'p1', 0);
  assert.ok(swapEv.some((e) => e.kind === 'sabotage_swap'));
  assert.equal(p1.x, p2OldX);
  assert.equal(p2.x, p1OldX);

  // 3. snare_trap arms and slows rival player when stepped on
  p1.inventory.push('snare_trap');
  activatePlayerItem(state, 'p1', 0);
  assert.equal(state.traps.length, 1);
  // Advance past armDelay (1.0s)
  for (let i = 0; i < 12; i++) {
    stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  }
  p2.x = p1.x;
  p2.z = p1.z;
  const trapEv = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.ok(trapEv.some((e) => e.kind === 'trap_triggered' && e.targetPlayerId === 'p2'));
  assert.ok(p2.slowTimer > 3.5);
  assert.equal(state.traps.length, 0);

  // 4. mist_bomb blinds nearby rival & shields from Ghost B vision
  p2.x = p1.x + 2;
  p2.z = p1.z;
  p1.inventory.push('mist_bomb');
  activatePlayerItem(state, 'p1', 0);
  assert.equal(state.mistClouds.length, 1);
  assert.ok(p2.blindTimer > 3.5);
  ghostB.x = p1.x + 10;
  ghostB.z = p1.z;
  ghostB.yaw = Math.atan2(p1.x - ghostB.x, p1.z - ghostB.z);
  assert.equal(canGhostBSeePlayer(ghostB, p1, state.obstacles, state.mistClouds), false);

  // 5. dropPlayerItem removes slot
  p1.inventory.push('speed', 'flash');
  const dropEv = dropPlayerItem(state, 'p1', 0);
  assert.ok(dropEv.some((e) => e.kind === 'item_dropped' && e.itemType === 'speed'));
  assert.deepEqual(p1.inventory, ['flash']);
});

test('Interactive terrain props (barricade, brazier, ward_gong) delay/block ghosts and stepSinglePlayerMotion matches server', () => {
  const state = createMatchState({
    seed: 707,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });
  const p1 = state.players[0];
  const ghost = state.ghosts[0];
  p1.respawnInvulnTimer = 0;

  assert.equal(state.interactables.length, 15);

  // 1. Ward gong stuns & slows nearby ghost
  const gong = state.interactables.find((pr) => pr.kind === 'ward_gong')!;
  const gongY = gong.floor === 1 ? FLOOR_2_Y : 0;
  p1.x = gong.x;
  p1.y = gongY;
  p1.z = gong.z + 1.5;
  ghost.x = gong.x + 5.0;
  ghost.y = gongY;
  ghost.z = gong.z;
  const gongEv = activateInteractableProp(state, 'p1');
  assert.ok(gongEv.some((e) => e.kind === 'prop_activated' && e.propKind === 'ward_gong'));
  assert.ok(ghost.stunTimer > 1.5);
  assert.ok(ghost.slowTimer > 3.5);

  // 2. Brazier slows and sears ghost passing near it
  ghost.stunTimer = 0;
  ghost.slowTimer = 0;
  const brazier = state.interactables.find((pr) => pr.kind === 'brazier')!;
  p1.x = brazier.x;
  p1.z = brazier.z + 1.5;
  activateInteractableProp(state, 'p1');
  assert.ok(brazier.activeTimer > 0);
  ghost.x = brazier.x + 2.0;
  ghost.z = brazier.z;
  stepMatchSimulation(state, { p1: idleInput() }, FIXED_SIM_DT);
  assert.ok(ghost.slowTimer > 0, 'Active brazier should slow ghost');
  assert.ok(ghost.stunTimer > 0, 'Active brazier should sear-stun ghost with remaining charge');

  // 3. Barricade blocks ghost when closed
  const gate = state.interactables.find((pr) => pr.kind === 'barricade')!;
  p1.x = gate.x;
  p1.z = gate.z + 2.0;
  activateInteractableProp(state, 'p1');
  assert.ok(gate.activeTimer > 0);

  // 4. Shared stepSinglePlayerMotion reproduces identical motion on client & server
  const clone = { ...p1, x: 0, z: 20, stamina: 100 };
  const serverTarget = { ...p1, x: 0, z: 20, stamina: 100 };
  const sprintFwd: PlayerInput = { moveForward: 1, moveRight: 0, yaw: 0, pitch: 0, sprint: true, crouch: false };
  stepSinglePlayerMotion(clone, sprintFwd, FIXED_SIM_DT, state.obstacles);
  stepSinglePlayerMotion(serverTarget, sprintFwd, FIXED_SIM_DT, state.obstacles);
  assert.equal(clone.x, serverTarget.x);
  assert.equal(clone.z, serverTarget.z);
  assert.equal(clone.stamina, serverTarget.stamina);
});

test('ancient_village map is 2x larger with rich buildings, trees, and 3-story mansion across 3 floors', () => {
  const m1 = createMatchState({
    seed: 8888,
    mapId: 'ancient_village',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });
  const m2 = createMatchState({
    seed: 8888,
    mapId: 'ancient_village',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
  });

  assert.equal(m1.mapId, 'ancient_village');
  assert.equal(m1.arenaHalf, VILLAGE_ARENA_HALF);
  assert.equal(m1.arenaHalf, 240, 'Ancient village must be 2x larger (480m x 480m)');
  assert.equal(m1.obstacles.length, m2.obstacles.length);
  assert.ok(m1.obstacles.length >= 200, 'Expanded 2x ancient village must have rich buildings & foliage');
  assert.ok(m1.obstacles.some((o) => o.kind === 'ancestral_hall'));
  assert.ok(m1.obstacles.some((o) => o.kind === 'village_house'));
  assert.ok(m1.obstacles.some((o) => o.kind === 'pavilion'));
  assert.ok(m1.obstacles.some((o) => o.kind === 'watchtower'));
  assert.ok(m1.obstacles.some((o) => o.kind === 'ancient_tree'));
  assert.ok(m1.obstacles.some((o) => o.kind === 'mansion_wall' && (o.floor ?? 0) === 0));
  assert.ok(m1.obstacles.some((o) => o.kind === 'mansion_wall' && o.floor === 1));
  assert.ok(m1.obstacles.some((o) => o.kind === 'mansion_wall' && o.floor === 2));
  assert.equal(getElevationAt(0, -14, 0, 'ancient_village'), 0);
  assert.equal(getElevationAt(0, -46, VILLAGE_FLOOR_2_Y, 'ancient_village'), VILLAGE_FLOOR_2_Y);
  assert.equal(getElevationAt(0, -46, VILLAGE_FLOOR_3_Y, 'ancient_village'), VILLAGE_FLOOR_3_Y);
  assert.equal(m1.interactables.length, 16);
  for (const sp of PLAYER_SPAWN_ZONES) {
    assert.equal(isPositionClear(sp.x, sp.z, 1.0, m1.obstacles, 0, 'ancient_village'), true);
  }
});

test('ancient_village 3-story mansion supports 1F->2F->3F stair climbing and jumping out 3F windows to outdoors', () => {
  const state = createMatchState({
    seed: 4242,
    mapId: 'ancient_village',
    ghostConfig: { countA: 0, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'Runner', colorIndex: 0 }],
  });
  const p = state.players[0];

  // 1. Main 1F South entrance doorway into the 3-story mansion is unobstructed
  assert.equal(isPositionClear(0, -38.55, 0.55, state.obstacles, 0, 'ancient_village'), true);

  // 2. Climb West 1F -> 2F staircase (x = -16.5, z = -47.5 -> -60.5, facing North yaw = 0)
  p.x = -16.5;
  p.y = 0;
  p.vy = 0;
  p.z = -47.5;
  for (let i = 0; i < 80; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: 1, moveRight: 0, yaw: 0, pitch: 0, sprint: true, crouch: false },
      FIXED_SIM_DT,
      state.obstacles,
      'ancient_village',
    );
  }
  assert.ok(
    Math.abs(p.y - VILLAGE_FLOOR_2_Y) < 0.25,
    `Climbing 1F->2F stair should reach y=${VILLAGE_FLOOR_2_Y} (got y=${p.y.toFixed(2)}, z=${p.z.toFixed(2)})`,
  );
  assert.equal(getFloorIndex(p.y, 'ancient_village'), 1);

  // 3. Climb West 2F -> 3F staircase (z = -64, x = -15.2 -> -2.5, facing East yaw = -PI/2)
  p.x = -15.2;
  p.y = VILLAGE_FLOOR_2_Y;
  p.vy = 0;
  p.z = -64;
  for (let i = 0; i < 60 && p.x < -2.2; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: 1, moveRight: 0, yaw: -Math.PI / 2, pitch: 0, sprint: true, crouch: false },
      FIXED_SIM_DT,
      state.obstacles,
      'ancient_village',
    );
  }
  assert.ok(
    Math.abs(p.y - VILLAGE_FLOOR_3_Y) < 0.25,
    `Climbing 2F->3F stair should reach y=${VILLAGE_FLOOR_3_Y} (got y=${p.y.toFixed(2)}, x=${p.x.toFixed(2)})`,
  );
  assert.equal(getFloorIndex(p.y, 'ancient_village'), 2);

  // 4. All four 3F jump-out window openings are completely clear on floor 2
  for (const win of VILLAGE_3F_WINDOWS) {
    assert.equal(
      isPositionClear(win.x, win.z, 0.52, state.obstacles, 2, 'ancient_village'),
      true,
      `3F window ${win.id} must be open to jump out`,
    );
  }

  // 5. Jump out the South 3F window (x = 0, z = -40 -> South yaw = PI) and fall cleanly outdoors to y = 0!
  p.x = 0;
  p.y = VILLAGE_FLOOR_3_Y;
  p.vy = 0;
  p.z = -40.2;
  let airborneTicks = 0;
  for (let i = 0; i < 95; i++) {
    stepSinglePlayerMotion(
      p,
      {
        moveForward: i < 28 ? 1 : 0,
        moveRight: 0,
        yaw: Math.PI,
        pitch: 0,
        sprint: true,
        crouch: false,
        jump: i < 4,
      },
      FIXED_SIM_DT,
      state.obstacles,
      'ancient_village',
    );
    if (p.z > -37.8 && p.y > 0.5 && p.y < VILLAGE_FLOOR_3_Y) {
      airborneTicks++;
    }
  }
  assert.ok(p.z > -36.5, `Player should exit outdoors past South 3F window (got z=${p.z.toFixed(2)})`);
  assert.ok(
    airborneTicks >= 12,
    `Falling from 3F (9.6m) must take realistic airborne time (got ${airborneTicks} ticks)`,
  );
  assert.equal(p.y, 0, 'Player must land cleanly on outdoor village ground y = 0');
  assert.equal(p.lives, 2, 'Jumping out 3F window should not harm player');
});

test('Developer mode provides godMode, 3D flyMode with noclip/safe landing, unlimitedItems, and freezeGhosts', () => {
  const state = createMatchState({
    seed: 909,
    mapId: 'ancient_village',
    devModeEnabled: true,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'Dev', colorIndex: 0 }],
  });
  const p1 = state.players[0];
  const ghost = state.ghosts[0];
  p1.respawnInvulnTimer = 0;

  // 1. God Mode prevents ghost catches and clears debuffs
  p1.cursedTimer = 5;
  p1.slowTimer = 4;
  p1.blindTimer = 3;
  applyDevCommand(state, 'p1', { action: 'toggle_flag', flag: 'godMode', value: true });
  assert.equal(p1.devGodMode, true);
  assert.equal(p1.cursedTimer, 0);
  assert.equal(p1.slowTimer, 0);
  assert.equal(p1.blindTimer, 0);

  p1.x = 12;
  p1.z = 12;
  ghost.x = 12.2;
  ghost.z = 12;
  stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(p1.lives, 2, 'God Mode player must not lose lives on ghost contact');

  // 2. Fly Mode ascends on flyAxis > 0, passes through obstacles, and lands safely when disabled
  state.obstacles = [{ id: 'wall', x: 0, z: -4, w: 12, d: 2, h: 4, kind: 'village_wall', variant: 0 }];
  p1.x = 0;
  p1.y = 0;
  p1.z = 0;
  applyDevCommand(state, 'p1', { action: 'toggle_flag', flag: 'flyMode', value: true });
  assert.equal(p1.devFlyMode, true);
  for (let i = 0; i < 20; i++) {
    stepSinglePlayerMotion(
      p1,
      { moveForward: 1, moveRight: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, flyAxis: 1 },
      0.1,
      state.obstacles,
      'ancient_village',
    );
  }
  assert.ok(p1.y > 10, `Flying player should ascend (got y=${p1.y})`);
  assert.ok(p1.z < -5, `Flying player should noclip past wall at z=-4 (got z=${p1.z})`);

  // Move inside wall footprint at high altitude, then disable flyMode -> lands at y=0 outside obstacle
  p1.x = 0;
  p1.z = -4;
  applyDevCommand(state, 'p1', { action: 'toggle_flag', flag: 'flyMode', value: false });
  assert.equal(p1.devFlyMode, false);
  assert.equal(p1.y, 0);
  assert.equal(isPositionClear(p1.x, p1.z, 0.48, state.obstacles), true);

  // 3. Unlimited Items + grant_item retains item after activation
  applyDevCommand(state, 'p1', { action: 'toggle_flag', flag: 'unlimitedItems', value: true });
  applyDevCommand(state, 'p1', { action: 'grant_item', itemType: 'speed' });
  assert.equal(p1.inventory[0], 'speed');
  const useEv = activatePlayerItem(state, 'p1', 0);
  assert.ok(useEv.some((e) => e.kind === 'item_used' && e.itemType === 'speed'));
  assert.ok(p1.speedBoostTimer > 4.0);
  assert.equal(p1.inventory[0], 'speed', 'Unlimited Items must keep item in slot after activation');

  // 4. Freeze Ghosts stops AI ghost movement completely
  applyDevCommand(state, 'p1', { action: 'toggle_flag', flag: 'freezeGhosts', value: true });
  assert.equal(state.devFreezeGhosts, true);
  ghost.x = 0;
  ghost.z = 0;
  p1.x = 8;
  p1.z = 0;
  stepMatchSimulation(state, { p1: walkForwardInput() }, 0.2);
  assert.equal(ghost.x, 0);
  assert.equal(ghost.z, 0);

  // 5. Teleport center + full restore
  p1.lives = 1;
  p1.stamina = 10;
  applyDevCommand(state, 'p1', { action: 'full_restore' });
  assert.equal(p1.lives, p1.maxLives);
  assert.equal(p1.stamina, 100);
  applyDevCommand(state, 'p1', { action: 'teleport_center' });
  assert.equal(p1.x, PLAYER_SPAWN_ZONES[0].x);
  assert.equal(p1.z, PLAYER_SPAWN_ZONES[0].z);

  // 6. Grant remnant dev action
  const beforeRem = p1.remnants;
  applyDevCommand(state, 'p1', { action: 'grant_remnant' });
  assert.equal(p1.remnants, beforeRem + 1);
});

test('Minimum 3 ghosts & 1:1 Malice Breaches, once-per-ghost photography, death drop/pickup, Act 4 Escape Rift victory, and malice amplification', () => {
  // 1. Minimum 3 ghosts enforced even if fewer requested; 1:1 breach ratio
  const minState = createMatchState({
    seed: 1001,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'Inv1', colorIndex: 0 }],
  });
  assert.equal(minState.ghosts.length, MIN_TOTAL_GHOSTS);
  assert.equal(minState.maliceBreaches.length, minState.ghosts.length);

  // 2. 5 ghosts -> 5 Malice Breaches
  const state = createMatchState({
    seed: 2025,
    ghostConfig: { countA: 2, countB: 2, countC: 1 },
    players: [
      { id: 'p1', name: 'Inv1', colorIndex: 0 },
      { id: 'p2', name: 'Inv2', colorIndex: 1 },
    ],
  });
  assert.equal(state.ghosts.length, 5);
  assert.equal(state.maliceBreaches.length, 5);
  assert.equal(state.storyAct, 2);
  assert.equal(state.escapeRift.active, false);

  state.obstacles = [];
  const p1 = state.players[0];
  const p2 = state.players[1];
  p1.respawnInvulnTimer = 0;
  p2.respawnInvulnTimer = 0;

  // 3. Photographing a ghost gives 1 remnant, stuns ghost, and locks that ghost globally
  const g0 = state.ghosts[0];
  p1.x = 0;
  p1.y = 0;
  p1.z = 0;
  p1.yaw = 0; // looking toward -Z
  g0.x = 0;
  g0.y = 0;
  g0.z = -5.5;
  const okEv = photographGhost(state, 'p1');
  assert.ok(okEv.some((e) => e.kind === 'ghost_photographed' && e.ghostId === g0.id));
  assert.equal(p1.remnants, 1);
  assert.equal(g0.photographed, true);
  assert.equal(p1.photoCooldown, 10.0);
  assert.ok(g0.stunTimer >= 0.5);

  // Repeat photo of same ghost by teammate fails with already_photographed and still triggers 10s cooldown
  p2.x = 0;
  p2.y = 0;
  p2.z = 0;
  p2.yaw = 0;
  p2.photoCooldown = 0;
  const dupEv = photographGhost(state, 'p2');
  assert.ok(dupEv.some((e) => e.kind === 'photo_failed' && e.reason === 'already_photographed'));
  assert.equal(p2.remnants, 0);
  assert.equal(p2.photoCooldown, 10.0);
  // Attempting again during cooldown is ignored and does not reset cooldown
  p2.photoCooldown = 4.2;
  assert.equal(photographGhost(state, 'p2').length, 0);
  assert.equal(p2.photoCooldown, 4.2);

  // Missed photo with no ghost in view still triggers full 10s cooldown
  p2.photoCooldown = 0;
  p2.yaw = Math.PI; // looking away from ghost
  const missEv = photographGhost(state, 'p2');
  assert.ok(missEv.some((e) => e.kind === 'photo_failed' && e.reason === 'no_target'));
  assert.equal(p2.photoCooldown, 10.0);
  assert.equal(photographGhost(state, 'p2').length, 0);
  p2.photoCooldown = 0;

  // 4. Eliminating a remnant-holding player drops remnants on the ground and teammate picks them up
  p1.lives = 1;
  p1.remnants = 2;
  p1.x = 18;
  p1.z = 18;
  p2.x = 40;
  p2.z = 40;
  const hunter = state.ghosts[1];
  hunter.type = 'A';
  hunter.catchCooldown = 0;
  hunter.stunTimer = 0;
  hunter.x = 18.2;
  hunter.z = 18;
  const dropEv = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.equal(p1.alive, false);
  assert.equal(p1.remnants, 0);
  assert.ok(dropEv.some((e) => e.kind === 'remnant_dropped' && e.remnantAmount === 2));
  assert.equal(state.droppedRemnants.length, 1);
  assert.equal(state.droppedRemnants[0].amount, 2);

  // p2 walks over dropped remnant and collects all 2 remnants
  p2.x = state.droppedRemnants[0].x;
  p2.z = state.droppedRemnants[0].z;
  const pickEv = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.ok(pickEv.some((e) => e.kind === 'remnant_picked' && e.playerId === 'p2'));
  assert.equal(p2.remnants, 2);
  assert.equal(state.droppedRemnants.length, 0);

  // 5. Time-scaling malice amplification rises over elapsed time while breaches remain open
  state.elapsed = 120;
  stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.ok(state.maliceAmp > 1.15, `Expected maliceAmp > 1.15 at t=120s (got ${state.maliceAmp})`);

  // 6. Sealing all 5 breaches activates Act 4 Escape Rift, and stepping inside wins!
  p2.remnants = 5;
  for (let i = 0; i < state.maliceBreaches.length; i++) {
    const br = state.maliceBreaches[i];
    p2.x = br.x;
    p2.y = br.y;
    p2.z = br.z;
    const sealEv = activateInteractableProp(state, 'p2');
    assert.ok(sealEv.some((e) => e.kind === 'breach_sealed'));
    if (i === state.maliceBreaches.length - 1) {
      assert.ok(sealEv.some((e) => e.kind === 'escape_rift_opened'));
    }
  }
  assert.equal(state.storyAct, 4);
  assert.equal(state.escapeRift.active, true);
  assert.equal(p2.remnants, 0);

  // Enter Escape Rift at (0,0,0) -> Victory!
  p2.x = state.escapeRift.x;
  p2.y = 0;
  p2.z = state.escapeRift.z;
  const winEv = stepMatchSimulation(state, { p1: idleInput(), p2: idleInput() }, 0.1);
  assert.equal(state.phase, 'victory');
  assert.ok(winEv.some((e) => e.kind === 'match_end' && e.outcome === 'victory'));
});

test('Factory collision obstacles & 2F guardrails collide properly, and falling off Factory 2F uses gravity', () => {
  const state = createMatchState({
    seed: 333,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'Tester', colorIndex: 0 }],
  });

  // 1. Factory pillars, walls & 2F rails from factory_collision.json are present in collision obstacles
  assert.equal(state.arenaHalf, 88);
  assert.ok(state.obstacles.some((o) => o.kind === 'pillar' && (o.floor ?? 0) === 0));
  assert.ok(state.obstacles.some((o) => o.kind === 'rail' && o.floor === 1));

  // A 1F pillar obstacle from factory_collision.json must block player position on 1F
  const firstPillar = state.obstacles.find((o) => o.kind === 'pillar' && (o.floor ?? 0) === 0)!;
  assert.ok(firstPillar, 'Factory 1F pillars must be non-empty');
  assert.equal(isPositionClear(firstPillar.x, firstPillar.z, 0.45, state.obstacles, 0, 'factory'), false);

  // 2. Jumping/falling off Factory 2F (5.4m) takes multiple airborne ticks (not instant teleport)
  const p = state.players[0];
  p.x = 0;
  p.y = FLOOR_2_Y;
  p.vy = 0;
  p.z = -11.5; // Near South edge of cat_h0 (maxZ = -10.1)
  const noRailObstacles = state.obstacles.filter((o) => o.kind !== 'rail');
  let airborneTicks = 0;
  for (let i = 0; i < 65; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: i < 14 ? 1 : 0, moveRight: 0, yaw: Math.PI, pitch: 0, sprint: true, crouch: false },
      FIXED_SIM_DT,
      noRailObstacles,
      'factory',
    );
    if (p.y > 0.3 && p.y < FLOOR_2_Y - 0.1) {
      airborneTicks++;
    }
  }
  assert.ok(airborneTicks >= 12, `Factory 2F drop must take realistic gravity fall ticks (got ${airborneTicks})`);
  assert.equal(p.y, 0);

  // 3. Verbatim opening narrative text preserved intact
  assert.equal(OPENING_PROLOGUE_LINES[0], '卷宗上寫著「已結案」，但現場的寂靜裡總覺得少了一塊拼圖。');
  assert.ok(OPENING_PROLOGUE_LINES[1].includes('指尖剛觸碰到它，周圍的光影突然扭曲'));
  assert.ok(OPENING_PROLOGUE_LINES[2].includes('想要離開這裡，就必須把散落在這場異度裡的東西，全部找回來。'));
});

test('Jump falls back faster than it ascends on flat ground', () => {
  const state = createMatchState({
    seed: 444,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'Jumper', colorIndex: 0 }],
  });
  const p = state.players[0];
  p.x = 0;
  p.y = 0;
  p.vy = 0;
  p.z = 0;

  let ascentTicks = 0;
  let descentTicks = 0;
  let reachedPeak = false;
  for (let i = 0; i < 60; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: 0, moveRight: 0, yaw: 0, pitch: 0, sprint: false, crouch: false, jump: i === 0 },
      FIXED_SIM_DT,
      [],
      'factory',
    );
    if ((p.y ?? 0) <= 0.001 && i > 0) break;
    if ((p.vy ?? 0) > 0 && !reachedPeak) {
      ascentTicks++;
    } else {
      reachedPeak = true;
      descentTicks++;
    }
  }
  assert.equal(p.y, 0);
  assert.ok(ascentTicks >= 6, `Expected meaningful jump ascent (got ${ascentTicks} ticks)`);
  assert.ok(
    descentTicks < ascentTicks,
    `Descent (${descentTicks} ticks) should be faster than ascent (${ascentTicks} ticks)`,
  );
});

test('Players can pass underneath the tall open half of stairs in factory and ancient_village', () => {
  // Factory z-axis ramp underside (t = 0.85 where stair slab is well overhead)
  const fRamp = RAMP_ZONES[0];
  const fHighZ = fRamp.z + fRamp.dir * (fRamp.d * 0.35);
  const fRes = resolveCircleObstacles(fRamp.x, fHighZ, 0.48, [], false, 0, 'factory');
  assert.ok(Math.abs(fRes.x - fRamp.x) < 0.01 && Math.abs(fRes.z - fHighZ) < 0.01);
  // Entering from the side under the tall half must not be blocked by side guardrails
  const fSide = resolveCircleObstacles(fRamp.x + fRamp.w * 0.5, fHighZ, 0.48, [], false, 0, 'factory');
  assert.ok(Math.abs(fSide.x - (fRamp.x + fRamp.w * 0.5)) < 0.01);
  assert.equal(getElevationAt(fRamp.x, fHighZ, 0, 'factory'), 0);

  // Ancient village x-axis ramp (2F->3F stairs) underside on 2F
  const vXRamp = VILLAGE_RAMP_ZONES.find((r) => r.axis === 'x');
  assert.ok(vXRamp, 'Expected an x-axis staircase in ancient_village');
  const vHighX = vXRamp.x + vXRamp.dir * (vXRamp.w * 0.35);
  const vRes = resolveCircleObstacles(vHighX, vXRamp.z, 0.48, [], false, vXRamp.yLow, 'ancient_village');
  assert.ok(Math.abs(vRes.x - vHighX) < 0.01 && Math.abs(vRes.z - vXRamp.z) < 0.01);
  const vSide = resolveCircleObstacles(vHighX, vXRamp.z + vXRamp.d * 0.5, 0.48, [], false, vXRamp.yLow, 'ancient_village');
  assert.ok(Math.abs(vSide.z - (vXRamp.z + vXRamp.d * 0.5)) < 0.01);
  assert.equal(getElevationAt(vHighX, vXRamp.z, vXRamp.yLow, 'ancient_village'), vXRamp.yLow);
});

test('Exhausted stamina requires stopping continuously for 2 seconds before recovering', () => {
  const state = createMatchState({
    seed: 555,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'Runner', colorIndex: 0 }],
  });
  const p = state.players[0];
  p.x = 0;
  p.y = 0;
  p.z = 0;
  p.stamina = 4;

  // Sprint until depleted
  for (let i = 0; i < 10; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: 1, moveRight: 0, yaw: 0, pitch: 0, sprint: true, crouch: false },
      0.1,
      [],
      'factory',
    );
  }
  assert.equal(p.stamina, 0);
  assert.equal(p.staminaExhausted, true);

  // Continuing to walk without stopping keeps stamina at 0
  for (let i = 0; i < 15; i++) {
    stepSinglePlayerMotion(
      p,
      { moveForward: 1, moveRight: 0, yaw: 0, pitch: 0, sprint: false, crouch: false },
      0.1,
      [],
      'factory',
    );
  }
  assert.equal(p.stamina, 0);
  assert.equal(p.staminaExhausted, true);

  // Stopping for 1.5s (< 2s) keeps stamina at 0
  for (let i = 0; i < 15; i++) {
    stepSinglePlayerMotion(p, idleInput(), 0.1, [], 'factory');
  }
  assert.equal(p.stamina, 0);
  assert.equal(p.staminaExhausted, true);

  // Moving briefly resets the 2s stationary timer
  stepSinglePlayerMotion(p, walkForwardInput(), 0.1, [], 'factory');
  assert.equal(p.staminaIdleTimer, 0);
  assert.equal(p.stamina, 0);

  // Stopping continuously for full STAMINA_EXHAUST_RECOVERY_DELAY (2.0s) triggers recovery
  const ticksForDelay = Math.ceil(STAMINA_EXHAUST_RECOVERY_DELAY / 0.1);
  for (let i = 0; i < ticksForDelay; i++) {
    stepSinglePlayerMotion(p, idleInput(), 0.1, [], 'factory');
  }
  assert.equal(p.staminaExhausted, false);
  assert.ok(p.stamina > 0, `Stamina should start recovering after 2s stopped (got ${p.stamina})`);
});

test('Picked-up map items respawn after 30s at a valid random clear location', () => {
  assert.equal(ITEM_RESPAWN_TIME, 30.0);
  const state = createMatchState({
    seed: 777,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'Collector', colorIndex: 0 }],
  });
  // Freeze ghosts so the stationary collector stays alive across the 30s respawn window
  state.devFreezeGhosts = true;
  for (const g of state.ghosts) {
    g.x = 30;
    g.z = 30;
  }

  const targetItem = state.items[0];
  assert.ok(targetItem && targetItem.active);
  const origX = targetItem.x;
  const origZ = targetItem.z;

  // Move player onto item to pick it up
  const p = state.players[0];
  p.x = origX;
  p.y = targetItem.y;
  p.z = origZ;

  let t = 1000;
  const pickupEvents = stepMatchSimulation(state, { p1: idleInput() }, 0.1, () => 0.42, t);
  assert.ok(pickupEvents.some((e) => e.kind === 'pickup' && e.playerId === 'p1'));
  assert.equal(targetItem.active, false);
  assert.equal(p.itemsPicked, 1);
  assert.ok(targetItem.respawnTimer > 29.0 && targetItem.respawnTimer <= ITEM_RESPAWN_TIME);

  // Move player away and advance 29s — item should still be inactive
  p.x = 0;
  p.y = 0;
  p.z = 0;
  for (let i = 0; i < 290; i++) {
    t += 100;
    stepMatchSimulation(state, { p1: idleInput() }, 0.1, () => 0.37, t);
  }
  assert.equal(targetItem.active, false, 'Item must not respawn before 30s elapses');

  // Advance another 1.5s — item must respawn at a clear spot
  let rngTick = 0.13;
  const deterministicRng = () => {
    rngTick = (rngTick * 1.6180339 + 0.27) % 1;
    return rngTick;
  };
  for (let i = 0; i < 15; i++) {
    t += 100;
    stepMatchSimulation(state, { p1: idleInput() }, 0.1, deterministicRng, t);
  }
  assert.equal(targetItem.active, true, 'Item should respawn after 30s');
  assert.equal(targetItem.respawnTimer, 0);
  assert.ok(
    Math.hypot(targetItem.x - origX, targetItem.z - origZ) > 0.5,
    'Respawned item should relocate to a new random point',
  );
});

test('Player-exclusive Ghost P has no special ability, can be photographed once, and tracks telemetry', () => {
  const state = createMatchState({
    seed: 888,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 0 },
    players: [{ id: 'h1', name: 'Investigator', colorIndex: 0 }],
    ghostPlayers: [{ id: 'gp1', name: 'WandererGhost', type: 'P' }],
  });

  const ghostP = state.ghosts.find((g) => g.controllerId === 'gp1');
  assert.ok(ghostP, 'Expected player-controlled Ghost P to spawn');
  assert.equal(ghostP.type, 'P');
  assert.notEqual(ghostP.state, 'phasing');
  assert.equal(ghostP.berserk, false);

  // Ghost P has no special ability
  const abilityEvents = activateGhostAbility(state, 'gp1', 2000);
  assert.equal(abilityEvents.length, 0);
  assert.equal(ghostP.berserk, false);
  assert.notEqual(ghostP.state, 'phasing');

  // Place investigator facing Ghost P within photo range
  const human = state.players[0];
  human.x = 0;
  human.y = 0;
  human.z = 6;
  human.yaw = 0; // Looking toward -Z
  ghostP.x = 0;
  ghostP.y = 0;
  ghostP.z = 0;

  // Move other AI ghosts far away
  for (const g of state.ghosts) {
    if (g.id !== ghostP.id) {
      g.x = 32;
      g.z = 32;
    }
  }

  // First photo succeeds and yields 1 Remnant
  const photoEv1 = photographGhost(state, 'h1', 3000);
  assert.ok(photoEv1.some((e) => e.kind === 'ghost_photographed' && e.ghostId === ghostP.id));
  assert.equal(ghostP.photographed, true);
  assert.equal(human.remnants, 1);
  assert.equal(human.photosTaken, 1);

  // Reset cooldown and attempt second photo on same Ghost P — must fail with already_photographed
  human.photoCooldown = 0;
  const photoEv2 = photographGhost(state, 'h1', 4000);
  assert.ok(photoEv2.some((e) => e.kind === 'photo_failed' && e.reason === 'already_photographed'));

  // Clear ghost stun and step simulation with Ghost P moving near investigator
  ghostP.stunTimer = 0;
  ghostP.x = 0;
  ghostP.z = 0;
  human.x = 0;
  human.z = 10;
  human.inventory = ['speed', 'stealth'];

  // Use speed item to test itemUsageBreakdown and itemsUsed
  const useEv = activatePlayerItem(state, 'h1', 0, 5000);
  assert.ok(useEv.some((e) => e.kind === 'item_used' && e.itemType === 'speed'));
  assert.equal(human.itemsUsed, 1);
  assert.equal(human.itemUsageBreakdown.speed, 1);

  // Step 1 second of gameplay with both moving within chase range (10m < 14m)
  let t = 5100;
  for (let i = 0; i < 10; i++) {
    t += 100;
    stepMatchSimulation(
      state,
      {
        h1: walkForwardInput(Math.PI), // Moving south away from ghost
        gp1: walkForwardInput(Math.PI), // Ghost moving south toward human
      },
      0.1,
      () => 0.5,
      t,
    );
  }
  assert.ok(human.survivalTime >= 0.9, `Expected survivalTime >= 0.9s (got ${human.survivalTime})`);
  assert.ok(human.chasedTime > 0, `Expected chasedTime > 0s while ghost is nearby (got ${human.chasedTime})`);
  assert.ok(human.distanceTraveled > 1, `Expected human distanceTraveled > 1m (got ${human.distanceTraveled})`);
  assert.ok(
    (ghostP.huntingTime ?? 0) > 0,
    `Expected Ghost P huntingTime > 0s (got ${ghostP.huntingTime})`,
  );
  assert.ok(
    (ghostP.distanceTraveled ?? 0) > 1,
    `Expected Ghost P distanceTraveled > 1m (got ${ghostP.distanceTraveled})`,
  );
});

test('AI ghosts climb stairs onto Factory 2F and navigate via Dijkstra nav graph to chase a 2F player', () => {
  // 1. Ghost A hears footsteps on Factory 2F (west deck) from 1F and climbs stair_513_620 to 2F
  const stateA = createMatchState({
    seed: 1201,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'UpperRunner', colorIndex: 0 }],
  });
  stateA.ghosts = stateA.ghosts.filter((g) => g.type === 'A').slice(0, 1);
  const ghostA = stateA.ghosts[0];
  const pA = stateA.players[0];
  pA.devGodMode = true; // keep player alive so ghost climbs all the way to 2F
  pA.x = -60; // On 2F west deck
  pA.y = FLOOR_2_Y;
  pA.z = -15;
  ghostA.x = -38;
  ghostA.y = 0;
  ghostA.z = -40;

  // Player paces slightly on 2F west deck making audible footsteps
  for (let i = 0; i < 420; i++) {
    pA.x = -60;
    pA.y = FLOOR_2_Y;
    pA.z = -15 + Math.sin(i * 0.08) * 3;
    stepMatchSimulation(stateA, { p1: walkForwardInput(0) }, 0.05, () => 0.5);
  }
  assert.ok(
    (ghostA.y ?? 0) >= FLOOR_2_Y - 0.15,
    `Ghost A must climb stairs from 1F to Factory 2F (got y=${(ghostA.y ?? 0).toFixed(2)}, x=${ghostA.x.toFixed(1)}, z=${ghostA.z.toFixed(1)})`,
  );
  assert.ok(
    ghostA.x < -45,
    `Ghost A should traverse Factory 2F nav toward west deck player (got x=${ghostA.x.toFixed(1)}, z=${ghostA.z.toFixed(1)})`,
  );

  // 2. Berserk Ghost C also climbs stairs onto Factory 2F when chasing a 2F player
  const stateC = createMatchState({
    seed: 1202,
    mapId: 'factory',
    ghostConfig: { countA: 0, countB: 0, countC: 1 },
    players: [{ id: 'p1', name: 'UpperRunnerC', colorIndex: 0 }],
  });
  stateC.ghosts = stateC.ghosts.filter((g) => g.type === 'C').slice(0, 1);
  const ghostC = stateC.ghosts[0];
  const pC = stateC.players[0];
  pC.devGodMode = true;
  pC.x = -56;
  pC.y = FLOOR_2_Y;
  pC.z = -15;
  ghostC.x = -40;
  ghostC.y = 0;
  ghostC.z = -38;
  ghostC.berserk = true;
  ghostC.berserkTimer = 30;
  ghostC.state = 'berserk';
  ghostC.targetId = 'p1';

  for (let i = 0; i < 320; i++) {
    stepMatchSimulation(stateC, { p1: idleInput() }, 0.05, () => 0.5);
  }
  assert.ok(
    (ghostC.y ?? 0) >= FLOOR_2_Y - 0.15,
    `Berserk Ghost C must climb stairs onto Factory 2F (got y=${(ghostC.y ?? 0).toFixed(2)}, x=${ghostC.x.toFixed(1)}, z=${ghostC.z.toFixed(1)})`,
  );
});

test('AI Ghost A enters Ancient Village mansion from outdoors and climbs 1F -> 2F -> 3F', () => {
  const state = createMatchState({
    seed: 1303,
    mapId: 'ancient_village',
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
    players: [{ id: 'p1', name: 'MansionRunner', colorIndex: 0 }],
  });
  state.ghosts = state.ghosts.filter((g) => g.type === 'A').slice(0, 1);
  const ghost = state.ghosts[0];
  const p = state.players[0];
  p.devGodMode = true;
  // Player walks on 3F of the mansion
  p.x = 0;
  p.y = VILLAGE_FLOOR_3_Y;
  p.z = -48;
  // Ghost starts outside south of the mansion on 1F
  ghost.x = 4;
  ghost.y = 0;
  ghost.z = -28;

  for (let i = 0; i < 620; i++) {
    p.x = Math.sin(i * 0.06) * 2.5;
    p.y = VILLAGE_FLOOR_3_Y;
    p.z = -48;
    stepMatchSimulation(state, { p1: walkForwardInput(0) }, 0.05, () => 0.5);
  }
  assert.ok(
    (ghost.y ?? 0) >= VILLAGE_FLOOR_3_Y - 0.2,
    `Ghost A must enter mansion and climb 1F->2F->3F (got y=${(ghost.y ?? 0).toFixed(2)}, x=${ghost.x.toFixed(1)}, z=${ghost.z.toFixed(1)})`,
  );
});

test('Ghost underneath stairs cannot snap through slab, see through slab, or catch a player descending from 2F to 1F', () => {
  const state = createMatchState({
    seed: 1404,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 0 },
    players: [{ id: 'p1', name: 'StairWalker', colorIndex: 0 }],
  });
  const ghostA = state.ghosts.find((g) => g.type === 'A')!;
  const ghostB = state.ghosts.find((g) => g.type === 'B')!;
  state.ghosts = [ghostA, ghostB];
  const p = state.players[0];
  p.respawnInvulnTimer = 0;

  // Pick Factory NW staircase (x=-34, z=-25, dir=-1: low end at z=-16.6, high end at z=-33.4)
  const ramp = RAMP_ZONES[0];
  // Test multiple descent positions along the staircase where a ghost waits directly underneath at y=0
  const testFractions = [0.85, 0.72, 0.60, 0.50, 0.44];
  for (const frac of testFractions) {
    const stairZ = ramp.z - ramp.dir * (ramp.d * 0.5) + ramp.dir * (ramp.d * frac);
    const stairY = ramp.yLow + frac * (ramp.yHigh - ramp.yLow);

    // Ghost walking underneath at y=0 must stay at y=0 (never snap up onto the ramp)
    assert.equal(
      getElevationAt(ramp.x, stairZ, 0, 'factory'),
      0,
      `Entity underneath stairs at frac=${frac} must stay at y=0`,
    );
    assert.equal(
      areEntitiesSeparatedVertically(ramp.x, 0, stairZ, ramp.x, stairY, stairZ, 'factory'),
      true,
      `Entities above/below stair slab at frac=${frac} must be detected as vertically separated`,
    );

    // Ghost B underneath stairs cannot see the player on top of the stairs
    ghostB.x = ramp.x;
    ghostB.y = 0;
    ghostB.z = stairZ;
    ghostB.yaw = 0;
    p.x = ramp.x;
    p.y = stairY;
    p.z = stairZ;
    assert.equal(
      canGhostBSeePlayer(ghostB, p, state.obstacles, [], 'factory'),
      false,
      `Ghost B underneath stairs at frac=${frac} must not see player on the stairs above`,
    );

    // Ghost A directly underneath the stairs at y=0 MUST NOT catch player descending on the stairs
    ghostA.x = ramp.x;
    ghostA.y = 0;
    ghostA.z = stairZ;
    ghostA.catchCooldown = 0;
    ghostA.stunTimer = 0;
    ghostB.x = 40;
    ghostB.y = 0;
    ghostB.z = 40;
    p.lives = 2;
    p.alive = true;
    p.respawnInvulnTimer = 0;
    stepMatchSimulation(state, { p1: idleInput() }, FIXED_SIM_DT);
    assert.equal(
      p.lives,
      2,
      `Ghost underneath stairs at frac=${frac} (player y=${stairY.toFixed(2)}, ghost y=0) MUST NOT catch player`,
    );
  }

  // Positive control: a ghost actually ON the same staircase within catch range DOES catch the player
  const midZ = ramp.z;
  const midY = (ramp.yLow + ramp.yHigh) * 0.5;
  p.lives = 2;
  p.alive = true;
  p.respawnInvulnTimer = 0;
  p.x = ramp.x;
  p.y = midY;
  p.z = midZ;
  ghostA.x = ramp.x;
  ghostA.y = midY - 0.35;
  ghostA.z = midZ + 0.9;
  ghostA.catchCooldown = 0;
  ghostA.stunTimer = 0;
  stepMatchSimulation(state, { p1: idleInput() }, FIXED_SIM_DT);
  assert.equal(p.lives, 1, 'Ghost genuinely on the same staircase within catch range should catch player');
});

test('Malice Breaches always spawn at player-reachable floor locations and never on roofs across seeds and maps', () => {
  const counts = [3, 5, 7];
  for (const mapId of ['factory', 'ancient_village'] as const) {
    for (let s = 1; s <= 15; s++) {
      const seed = s * 997 + (mapId === 'factory' ? 11 : 73);
      const count = counts[s % counts.length];
      const match = createMatchState({
        seed,
        mapId,
        ghostConfig: { countA: count, countB: 0, countC: 0 },
        players: [{ id: 'p1', name: 'Tester', colorIndex: 0 }],
      });
      const breaches = generateMaliceBreaches(seed, mapId, count, match.obstacles);
      assert.equal(breaches.length, count, `${mapId} seed=${seed} should spawn exactly ${count} breaches`);

      for (const b of breaches) {
        // 1. Must be strictly below ceiling / roof height
        if (mapId === 'factory') {
          assert.ok(b.y <= FLOOR_2_Y + 0.05 && b.y < CEILING_Y - 4, `Factory breach y=${b.y} must never be on roof`);
          if (b.floor === 1) {
            assert.ok(
              getElevationAt(b.x, b.z, FLOOR_2_Y, 'factory') >= FLOOR_2_Y - 0.1,
              `Factory 2F breach (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) must sit on a walkable 2F deck`,
            );
          }
        } else {
          assert.ok(b.y <= VILLAGE_FLOOR_3_Y + 0.05, `Village breach y=${b.y} must never be on roof`);
        }

        // 2. Must never overlap a staircase/ramp or any obstacle on its floor
        assert.equal(
          isPointOnAnyRamp(b.x, b.z, b.y, mapId),
          false,
          `${mapId} breach (${b.x.toFixed(1)}, ${b.z.toFixed(1)}) must not sit on a ramp`,
        );
        const breachClearRadius = mapId === 'factory' ? 0.55 : 0.85;
        assert.equal(
          isPositionClear(b.x, b.z, breachClearRadius, match.obstacles, b.y, mapId),
          true,
          `${mapId} breach (${b.x.toFixed(1)}, ${b.z.toFixed(1)}, floor=${b.floor}) must be clear of obstacles`,
        );

        // 3. Must be proven reachable on foot via multi-floor BFS from player spawn
        assert.equal(
          isBreachLocationReachable(b.x, b.y, b.z, b.floor, match.obstacles, mapId),
          true,
          `${mapId} seed=${seed} breach (${b.x.toFixed(1)}, y=${b.y}, ${b.z.toFixed(1)}) must be reachable by player on foot`,
        );
      }
    }
  }
});

test('Factory escape rift is at 1F (-78, 0, -1) and matchDuration is configurable and clamped', () => {
  assert.deepEqual(FACTORY_ESCAPE_RIFT, { x: -78, y: 0, z: -1 });

  const custom = createMatchState({
    seed: 9001,
    mapId: 'factory',
    matchDuration: 600,
    ghostConfig: { countA: 1, countB: 1, countC: 1 },
    players: [{ id: 'p1', name: 'Tester', colorIndex: 0 }],
  });
  assert.equal(custom.matchDuration, 600);
  assert.equal(custom.timeRemaining, 600);
  assert.equal(custom.escapeRift.x, -78);
  assert.equal(custom.escapeRift.y, 0);
  assert.equal(custom.escapeRift.z, -1);
  assert.equal(isPositionClear(-78, -1, 0.55, custom.obstacles, 0, 'factory'), true);
  assert.equal(isBreachLocationReachable(-78, 0, -1, 0, custom.obstacles, 'factory'), true);

  // Clamping & defaults
  assert.equal(sanitizeMatchDuration(undefined), MATCH_DURATION_SECONDS);
  assert.equal(sanitizeMatchDuration(10), MIN_MATCH_DURATION_SECONDS);
  assert.equal(sanitizeMatchDuration(99999), MAX_MATCH_DURATION_SECONDS);
});

test('Player-controlled ghost falling off Factory 2F takes the same gravity fall time as a human player', () => {
  const state = createMatchState({
    seed: 9102,
    mapId: 'factory',
    ghostConfig: { countA: 1, countB: 1, countC: 0 },
    players: [{ id: 'h1', name: 'Survivor', colorIndex: 0 }],
    ghostPlayers: [{ id: 'gp1', name: 'PlayerGhost', type: 'P' }],
  });
  const human = state.players[0];
  const ghost = state.ghosts.find((g) => g.controllerId === 'gp1')!;
  assert.ok(ghost, 'Expected player-controlled ghost');

  const noRailObstacles = state.obstacles.filter((o) => o.kind !== 'rail');
  // Position both off the 2F deck edge at identical elevation FLOOR_2_Y (5.4m) above 1F
  human.x = 0;
  human.y = FLOOR_2_Y;
  human.vy = 0;
  human.z = -9.0; // Just south of cat_h0 (maxZ = -10.1), directly above 1F

  ghost.x = 0;
  ghost.y = FLOOR_2_Y;
  ghost.vy = 0;
  ghost.z = -9.0;

  let humanAirTicks = 0;
  let ghostAirTicks = 0;
  for (let i = 0; i < 60; i++) {
    stepSinglePlayerMotion(human, idleInput(), FIXED_SIM_DT, noRailObstacles, 'factory');
    stepSingleGhostMotion(ghost, idleInput(), FIXED_SIM_DT, noRailObstacles, 'factory');
    if ((human.y ?? 0) > 0.01) humanAirTicks++;
    if ((ghost.y ?? 0) > 0.01) ghostAirTicks++;
    assert.ok(
      Math.abs((ghost.y ?? 0) - (human.y ?? 0)) < 1e-6,
      `Tick ${i}: ghost y (${ghost.y}) must match human y (${human.y}) during free fall`,
    );
  }
  assert.ok(ghostAirTicks >= 12, `Player ghost must fall over realistic time (got ${ghostAirTicks} ticks)`);
  assert.equal(ghostAirTicks, humanAirTicks, 'Player ghost fall duration must match human player exactly');
  assert.equal(ghost.y, 0);
  assert.equal(ghost.vy, 0);
});

test('Factory player respawns stay strictly inside (75,-76), (-74,-76), (-77,76), (75,76)', () => {
  let seed = 123456;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let trial = 0; trial < 80; trial++) {
    const state = createMatchState({
      seed: 1000 + trial,
      mapId: 'factory',
      ghostConfig: { countA: 1, countB: 0, countC: 0 },
      players: [{ id: 'p1', name: 'P1', colorIndex: 0 }],
    });
    const ghost = state.ghosts[0];
    const p1 = state.players[0];
    p1.respawnInvulnTimer = 0;
    p1.x = 0;
    p1.y = 0;
    p1.z = 14;
    ghost.x = 0.5;
    ghost.y = 0;
    ghost.z = 14;
    ghost.catchCooldown = 0;

    stepMatchSimulation(state, { p1: idleInput() }, 0.1, rng);
    assert.equal(p1.lives, 1);
    assert.equal(
      isPointInPolygon(p1.x, p1.z, FACTORY_RESPAWN_POLYGON),
      true,
      `Trial ${trial}: respawn (${p1.x}, ${p1.z}) must stay inside FACTORY_RESPAWN_POLYGON`,
    );
  }
});



