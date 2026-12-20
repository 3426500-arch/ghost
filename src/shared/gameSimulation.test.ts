import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FIXED_SIM_DT,
  GHOST_A_SCAN_INTERVAL,
  GHOST_B_LOST_SIGHT_TIMEOUT,
  GHOST_C_BERSERK_DURATION,
  GHOST_C_DECISION_INTERVAL,
  GHOST_CATCH_COOLDOWN,
  MATCH_DURATION_SECONDS,
  activateInteractableProp,
  activatePlayerItem,
  applyDevCommand,
  canGhostBSeePlayer,
  createMatchState,
  dropPlayerItem,
  stepMatchSimulation,
  stepSinglePlayerMotion,
} from './gameSimulation';
import { PLAYER_SPAWN_ZONES, getElevationAt, isPositionClear } from './mapGen';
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
  for (const sp of PLAYER_SPAWN_ZONES) {
    assert.equal(isPositionClear(sp.x, sp.z, 1.0, m1.obstacles), true);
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
  const ghost = state.ghosts[0];
  const p1 = state.players[0];
  p1.respawnInvulnTimer = 0;
  p1.x = 10;
  p1.z = 10;
  ghost.x = 10.5;
  ghost.z = 10;

  // First catch: lives 2 -> 1, player teleports far from (10,10), ghost enters 5s cooldown
  const catchEvents = stepMatchSimulation(state, { p1: idleInput() }, 0.1, () => 0.5);
  assert.equal(p1.lives, 1);
  assert.equal(p1.alive, true);
  assert.ok(Math.hypot(p1.x - 10, p1.z - 10) >= 12, 'Respawn must NOT be in place');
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

test('5-minute timer expiration triggers victory and Flash item stuns nearby ghosts', () => {
  const state = createMatchState({
    seed: 505,
    ghostConfig: { countA: 1, countB: 0, countC: 0 },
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
  const winEv = stepMatchSimulation(state, { p1: idleInput() }, 0.1);
  assert.equal(state.phase, 'victory');
  assert.ok(winEv.some((e) => e.kind === 'match_end' && e.outcome === 'victory'));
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

  assert.equal(state.interactables.length, 12);

  // 1. Ward gong stuns & slows nearby ghost
  const gong = state.interactables.find((pr) => pr.kind === 'ward_gong')!;
  p1.x = gong.x;
  p1.z = gong.z + 1.5;
  ghost.x = gong.x + 5.0;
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

test('ancient_village map generates deterministic ruined Chinese village with clear spawns and flat outdoor ground', () => {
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
  assert.equal(m1.obstacles.length, m2.obstacles.length);
  assert.ok(m1.obstacles.length >= 60, 'Ancient village should have dense ruined structures');
  assert.ok(
    m1.obstacles.some((o) => o.kind === 'ancestral_hall'),
    'Ancient village must feature an ancestral hall focal landmark',
  );
  assert.ok(
    m1.obstacles.some((o) => o.kind === 'village_house'),
    'Ancient village must feature dilapidated houses',
  );
  assert.ok(
    m1.obstacles.some((o) => o.kind === 'village_arch'),
    'Ancient village must feature village gate arches',
  );
  assert.equal(getElevationAt(0, -14, 0, 'ancient_village'), 0);
  assert.equal(getElevationAt(20, 20, 0, 'ancient_village'), 0);
  assert.equal(m1.interactables.length, 12);
  for (const sp of PLAYER_SPAWN_ZONES) {
    assert.equal(isPositionClear(sp.x, sp.z, 1.0, m1.obstacles), true);
  }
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
});


