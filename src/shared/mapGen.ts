import type { ElevatedDeck, InteractableProp, Obstacle, ObstacleKind, RampZone } from './types';

export const ARENA_HALF = 120; // 240m x 240m enclosed indoor factory & warehouse (4x previous area)
export const PLAYABLE_HALF = 117.2;
export const FLOOR_2_Y = 5.4; // 2nd-floor steel mezzanine & catwalk surface height
export const CEILING_Y = 12.6; // Completely enclosed indoor roof deck
export const PLAYER_RADIUS = 0.45;
export const GHOST_RADIUS = 0.55;

/** Deterministic Mulberry32 PRNG */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Point2D {
  x: number;
  z: number;
}

/**
 * 2nd-floor elevated steel decks & overhead gantry catwalks inside the 240x240m factory.
 * Large central atrium stays open so players can see threats moving overhead or below.
 */
export const ELEVATED_DECKS: ElevatedDeck[] = [
  // Four spacious corner mezzanine galleries (each 64m x 64m)
  { id: 'deck_nw', x: -72, z: -72, w: 64, d: 64, y: FLOOR_2_Y, label: '化工監控夾層' },
  { id: 'deck_ne', x: 72, z: -72, w: 64, d: 64, y: FLOOR_2_Y, label: '北區高架倉儲' },
  { id: 'deck_se', x: 72, z: 72, w: 64, d: 64, y: FLOOR_2_Y, label: '貨運調度二層' },
  { id: 'deck_sw', x: -72, z: 72, w: 64, d: 64, y: FLOOR_2_Y, label: '鍋爐檢修平台' },
  // Four wide gantry catwalk bridges linking the 4 corner galleries into a giant 2F loop
  { id: 'catwalk_n', x: 0, z: -56, w: 80, d: 10, y: FLOOR_2_Y, label: '北側天橋' },
  { id: 'catwalk_s', x: 0, z: 56, w: 80, d: 10, y: FLOOR_2_Y, label: '南側天橋' },
  { id: 'catwalk_w', x: -56, z: 0, w: 10, d: 80, y: FLOOR_2_Y, label: '西側天橋' },
  { id: 'catwalk_e', x: 56, z: 0, w: 10, d: 80, y: FLOOR_2_Y, label: '東側天橋' },
  // Central observation command platform suspended at center of the atrium (linked by 2 cross bridges)
  { id: 'deck_center', x: 0, z: 0, w: 16, d: 16, y: FLOOR_2_Y, label: '中央監控台' },
  { id: 'bridge_ew_mid', x: 0, z: 0, w: 102, d: 6.5, y: FLOOR_2_Y, label: '中央東西懸橋' },
];

/**
 * 8 wide industrial steel staircases / cargo ramps connecting 1F (y=0) <-> 2F (y=5.4m).
 * Each ramp is 5.8m wide and 16m long for smooth, snag-free panic escapes.
 */
export const RAMP_ZONES: RampZone[] = [
  // Inner atrium stairs leading up to the 4 catwalks
  { id: 'ramp_n_l', x: -24, z: -43, w: 5.8, d: 16, axis: 'z', dir: -1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_n_r', x: 24, z: -43, w: 5.8, d: 16, axis: 'z', dir: -1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_s_l', x: -24, z: 43, w: 5.8, d: 16, axis: 'z', dir: 1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_s_r', x: 24, z: 43, w: 5.8, d: 16, axis: 'z', dir: 1, yLow: 0, yHigh: FLOOR_2_Y },
  // Outer warehouse cargo ramps leading up to the 4 corner mezzanine galleries
  { id: 'ramp_nw', x: -72, z: -32, w: 6.4, d: 16, axis: 'z', dir: -1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_ne', x: 72, z: -32, w: 6.4, d: 16, axis: 'z', dir: -1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_se', x: 72, z: 32, w: 6.4, d: 16, axis: 'z', dir: 1, yLow: 0, yHigh: FLOOR_2_Y },
  { id: 'ramp_sw', x: -72, z: 32, w: 6.4, d: 16, axis: 'z', dir: 1, yLow: 0, yHigh: FLOOR_2_Y },
];

// 16 open starting zones in the Central Factory Assembly Hall (1F)
export const PLAYER_SPAWN_ZONES: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: 22, yaw: 0 },
  { x: 0, z: -22, yaw: Math.PI },
  { x: 22, z: 0, yaw: Math.PI / 2 },
  { x: -22, z: 0, yaw: -Math.PI / 2 },
  { x: 16, z: 16, yaw: Math.PI / 4 },
  { x: -16, z: 16, yaw: -Math.PI / 4 },
  { x: 16, z: -16, yaw: (3 * Math.PI) / 4 },
  { x: -16, z: -16, yaw: (-3 * Math.PI) / 4 },
  { x: 8, z: 24, yaw: 0.2 },
  { x: -8, z: 24, yaw: -0.2 },
  { x: 8, z: -24, yaw: Math.PI - 0.2 },
  { x: -8, z: -24, yaw: -Math.PI + 0.2 },
  { x: 24, z: 8, yaw: Math.PI / 2 - 0.2 },
  { x: 24, z: -8, yaw: Math.PI / 2 + 0.2 },
  { x: -24, z: 8, yaw: -Math.PI / 2 + 0.2 },
  { x: -24, z: -8, yaw: -Math.PI / 2 - 0.2 },
];

// Ghost spawn anchors spread across outer factory/warehouse wings (1F & far corners)
export const GHOST_SPAWN_ANCHORS: Point2D[] = [
  { x: -96, z: -96 },
  { x: 96, z: -96 },
  { x: 96, z: 96 },
  { x: -96, z: 96 },
  { x: 0, z: -98 },
  { x: 0, z: 98 },
  { x: -98, z: 0 },
  { x: 98, z: 0 },
  { x: -84, z: 48 },
  { x: 84, z: -48 },
  { x: 48, z: 84 },
  { x: -48, z: -84 },
  { x: -102, z: -44 },
  { x: 102, z: 44 },
  { x: 44, z: -102 },
  { x: -44, z: 102 },
];

export function getFloorIndex(y = 0): 0 | 1 {
  return y >= FLOOR_2_Y * 0.5 ? 1 : 0;
}

/** Check if (x, z) is physically over any 2nd-floor deck */
export function isPointOnAnyDeck(x: number, z: number): boolean {
  for (let i = 0; i < ELEVATED_DECKS.length; i++) {
    const dk = ELEVATED_DECKS[i];
    if (Math.abs(x - dk.x) <= dk.w * 0.5 && Math.abs(z - dk.z) <= dk.d * 0.5) {
      return true;
    }
  }
  return false;
}

/** Compute authoritative ground elevation at (x, z) given current entity elevation */
export function getElevationAt(x: number, z: number, currentY = 0): number {
  // 1. Check ramps first — smooth linear interpolation from yLow to yHigh
  for (let i = 0; i < RAMP_ZONES.length; i++) {
    const r = RAMP_ZONES[i];
    if (Math.abs(x - r.x) <= r.w * 0.5 + 0.15 && Math.abs(z - r.z) <= r.d * 0.5 + 0.15) {
      const halfSpan = (r.axis === 'z' ? r.d : r.w) * 0.5;
      const local = r.axis === 'z' ? z - r.z : x - r.x;
      const t = Math.max(0, Math.min(1, ((local * r.dir) + halfSpan) / (halfSpan * 2)));
      const rampY = r.yLow + t * (r.yHigh - r.yLow);
      // Allow smooth entry from either ground floor or upper deck
      if (Math.abs(currentY - rampY) <= 2.4 || currentY <= rampY + 0.5) {
        return rampY;
      }
    }
  }

  // 2. If entity is already near 2F height and standing on a deck, stay on 2F
  if (currentY >= FLOOR_2_Y - 1.75 && isPointOnAnyDeck(x, z)) {
    return FLOOR_2_Y;
  }

  // 3. Otherwise ground floor (1F)
  return 0;
}

export function aabbOverlap(
  ax: number,
  az: number,
  aw: number,
  ad: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
  margin = 0,
): boolean {
  return (
    Math.abs(ax - bx) < (aw + bw) * 0.5 + margin &&
    Math.abs(az - bz) < (ad + bd) * 0.5 + margin
  );
}

/** Generate a dense, chaotic, 240m x 240m 2-floor abandoned factory & warehouse map */
export function generateMapObstacles(seed: number): Obstacle[] {
  const rng = createRng(seed);
  const obstacles: Obstacle[] = [];
  let idx = 0;

  const pushObstacle = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    kind: ObstacleKind,
    variant = 0,
    floor: 0 | 1 = 0,
  ) => {
    obstacles.push({ id: `obs_${idx++}`, x, z, w, d, h, kind, variant, floor });
  };

  // 1. Massive Central Atrium Structural Columns supporting the 2F observation platform
  const coreCols = [
    [-10, -10],
    [10, -10],
    [10, 10],
    [-10, 10],
  ];
  for (const [cx, cz] of coreCols) {
    pushObstacle(cx, cz, 2.4, 2.4, CEILING_Y, 'bell_tower_pillar', 0, 0);
  }

  // 2. Heavy Structural Factory Pillars Grid supporting the 2F Mezzanine Decks
  const supportCoords = [-92, -52, 52, 92];
  for (const sx of supportCoords) {
    for (const sz of supportCoords) {
      // Skip spots too close to spawn ring or ramps
      if (Math.hypot(sx, sz) < 34) continue;
      pushObstacle(sx, sz, 2.2, 2.2, FLOOR_2_Y, 'pillar', 1, 0);
    }
  }

  // 3. Four Quadrant Industrial Blast-Gate Frames (matching the 4 barricade interactables)
  const quadCenters: Point2D[] = [
    { x: -46, z: -46 },
    { x: 46, z: -46 },
    { x: 46, z: 46 },
    { x: -46, z: 46 },
  ];
  for (let q = 0; q < quadCenters.length; q++) {
    const qc = quadCenters[q];
    const horiz = q % 2 === 0;
    if (horiz) {
      pushObstacle(qc.x - 4.2, qc.z, 2.2, 2.4, FLOOR_2_Y, 'arch_pillar', q, 0);
      pushObstacle(qc.x + 4.2, qc.z, 2.2, 2.4, FLOOR_2_Y, 'arch_pillar', q, 0);
    } else {
      pushObstacle(qc.x, qc.z - 4.2, 2.4, 2.2, FLOOR_2_Y, 'arch_pillar', q, 0);
      pushObstacle(qc.x, qc.z + 4.2, 2.4, 2.2, FLOOR_2_Y, 'arch_pillar', q, 0);
    }
  }

  // 4. Structured Warehouse Cargo Aisles in NE & SE wings (dramatic shelving rows!)
  const warehouseRowsZ = [-96, -84, -72, -60];
  for (let i = 0; i < warehouseRowsZ.length; i++) {
    const rz = warehouseRowsZ[i];
    if (Math.abs(rz - -72) < 4) continue;
    pushObstacle(68, rz, 20, 2.4, 4.4, 'crates', i % 4, 0);
    pushObstacle(98, rz, 18, 2.4, 4.4, 'crates', (i + 2) % 4, 0);
  }
  const dockRowsX = [60, 74, 88, 102];
  for (let i = 0; i < dockRowsX.length; i++) {
    const rx = dockRowsX[i];
    pushObstacle(rx, 68, 2.4, 18, 4.2, 'crates', i % 4, 0);
    pushObstacle(rx, 96, 2.4, 16, 4.0, 'ruin_wall', (i + 1) % 4, 0);
  }

  // 5. Chaotic Factory Assembly Walls & Pipe Blocks in NW & SW wings
  const factoryWalls: Array<[number, number, number, number, number, ObstacleKind]> = [
    [-86, -86, 18, 2.0, 4.2, 'ruin_wall'],
    [-64, -74, 2.2, 16, 4.6, 'ruin_wall'],
    [-96, -60, 16, 2.2, 4.0, 'shrine'],
    [-62, 68, 2.0, 18, 4.4, 'ruin_wall'],
    [-88, 76, 18, 2.4, 4.6, 'well'],
    [-102, 92, 14, 2.4, 4.2, 'ruin_wall'],
    [-68, 98, 20, 2.2, 3.8, 'hedge'],
  ];
  factoryWalls.forEach(([x, z, w, d, h, kind], i) => {
    pushObstacle(x, z, w, d, h, kind, i % 4, 0);
  });

  // Helper checking ramp clearance so stairs are NEVER blocked
  const overlapsAnyRamp = (x: number, z: number, w: number, d: number, pad = 2.8) => {
    for (const r of RAMP_ZONES) {
      if (aabbOverlap(x, z, w, d, r.x, r.z, r.w, r.d, pad)) return true;
    }
    return false;
  };

  // 6. Dense Procedural 1F Chaos Obstacles (wrecked machinery, collapsed walls, crates, barrels, debris)
  const canPlace1F = (x: number, z: number, w: number, d: number): boolean => {
    const marginFromBoundary = 5.0;
    if (
      Math.abs(x) + w * 0.5 > PLAYABLE_HALF - marginFromBoundary ||
      Math.abs(z) + d * 0.5 > PLAYABLE_HALF - marginFromBoundary
    ) {
      return false;
    }
    // Keep central atrium spawn area walkable
    if (Math.abs(x) < 15 && Math.abs(z) < 15) return false;

    for (const sp of PLAYER_SPAWN_ZONES) {
      if (Math.hypot(x - sp.x, z - sp.z) < Math.max(w, d) * 0.5 + 5.0) return false;
    }
    for (const gp of GHOST_SPAWN_ANCHORS) {
      if (Math.hypot(x - gp.x, z - gp.z) < Math.max(w, d) * 0.5 + 4.2) return false;
    }
    if (overlapsAnyRamp(x, z, w, d, 3.4)) return false;

    // Keep interactable prop zones clear
    const propZones: Point2D[] = [
      { x: -28, z: -28 },
      { x: 28, z: -28 },
      { x: 28, z: 28 },
      { x: -28, z: 28 },
      { x: -34, z: 4 },
      { x: 34, z: -4 },
      { x: 4, z: 34 },
      { x: -4, z: -34 },
      { x: -46, z: -46 },
      { x: 46, z: -46 },
      { x: 46, z: 46 },
      { x: -46, z: 46 },
    ];
    for (const pz of propZones) {
      if (Math.hypot(x - pz.x, z - pz.z) < Math.max(w, d) * 0.5 + 4.0) return false;
    }

    // Tighter, more chaotic factory corridors (min 3.3m clearance for players & ghosts)
    for (const existing of obstacles) {
      if ((existing.floor ?? 0) !== 0) continue;
      if (aabbOverlap(x, z, w, d, existing.x, existing.z, existing.w, existing.d, 3.3)) {
        return false;
      }
    }
    return true;
  };

  let attempts = 0;
  let placed1F = 0;
  const target1F = 115;
  while (placed1F < target1F && attempts < 2800) {
    attempts++;
    const x = (rng() * 2 - 1) * (PLAYABLE_HALF - 7);
    const z = (rng() * 2 - 1) * (PLAYABLE_HALF - 7);
    const roll = rng();

    let kind: ObstacleKind;
    let w: number;
    let d: number;
    let h: number;

    if (roll < 0.28) {
      kind = 'ruin_wall';
      const horizontal = rng() < 0.5;
      const len = 5.5 + rng() * 9.0;
      w = horizontal ? len : 1.7;
      d = horizontal ? 1.7 : len;
      h = 3.2 + rng() * 1.8;
    } else if (roll < 0.56) {
      kind = 'crates';
      w = 3.0 + rng() * 3.4;
      d = 2.6 + rng() * 2.8;
      h = 2.4 + rng() * 1.8;
    } else if (roll < 0.70) {
      kind = 'hedge'; // repurposed visually as twisted steel rubble / ruined tarp racks
      const horizontal = rng() < 0.5;
      const len = 5.0 + rng() * 6.5;
      w = horizontal ? len : 2.1;
      d = horizontal ? 2.1 : len;
      h = 2.6 + rng() * 1.0;
    } else if (roll < 0.82) {
      kind = 'gravestone_cluster'; // repurposed as toppled industrial drums & debris piles
      w = 3.6 + rng() * 1.8;
      d = 3.0 + rng() * 1.6;
      h = 2.0 + rng() * 0.9;
    } else if (roll < 0.91) {
      kind = 'well'; // repurposed as rusted chemical vats / silos
      w = 3.2;
      d = 3.2;
      h = 3.8 + rng() * 1.2;
    } else {
      kind = 'statue'; // repurposed as abandoned forklift / broken boiler machinery
      w = 2.8;
      d = 3.4;
      h = 3.6 + rng() * 1.0;
    }

    const rx = Math.round(x * 10) / 10;
    const rz = Math.round(z * 10) / 10;
    const rw = Math.round(w * 10) / 10;
    const rd = Math.round(d * 10) / 10;
    const rh = Math.round(h * 10) / 10;

    if (canPlace1F(rx, rz, rw, rd)) {
      pushObstacle(rx, rz, rw, rd, rh, kind, Math.floor(rng() * 4), 0);
      placed1F++;
    }
  }

  // 7. 2nd-Floor Mezzanine Obstacles (placed on the 4 large corner galleries — control rooms, upper crates, broken shelves)
  const cornerDecks = ELEVATED_DECKS.slice(0, 4);
  for (const dk of cornerDecks) {
    let placed2F = 0;
    let tries2F = 0;
    while (placed2F < 11 && tries2F < 260) {
      tries2F++;
      const x = dk.x + (rng() * 2 - 1) * (dk.w * 0.5 - 6);
      const z = dk.z + (rng() * 2 - 1) * (dk.d * 0.5 - 6);
      const horiz = rng() < 0.5;
      const isCrate = rng() < 0.55;
      const w = isCrate ? 3.2 + rng() * 2.8 : horiz ? 6.0 + rng() * 5.0 : 1.5;
      const d = isCrate ? 2.6 + rng() * 2.2 : horiz ? 1.5 : 6.0 + rng() * 5.0;
      const h = isCrate ? 2.4 + rng() * 1.2 : 3.4 + rng() * 1.1;

      if (overlapsAnyRamp(x, z, w, d, 4.2)) continue;
      let blocked = false;
      for (const existing of obstacles) {
        if ((existing.floor ?? 0) !== 1) continue;
        if (aabbOverlap(x, z, w, d, existing.x, existing.z, existing.w, existing.d, 3.6)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      pushObstacle(
        Math.round(x * 10) / 10,
        Math.round(z * 10) / 10,
        Math.round(w * 10) / 10,
        Math.round(d * 10) / 10,
        Math.round(h * 10) / 10,
        isCrate ? 'crates' : 'ruin_wall',
        Math.floor(rng() * 4),
        1,
      );
      placed2F++;
    }
  }

  return obstacles;
}

/** Generate 12 interactive factory/warehouse props (4 blast shutters, 4 oil braziers, 4 alarm gongs) */
export function generateMapInteractables(_seed: number): InteractableProp[] {
  const props: InteractableProp[] = [];
  let idx = 0;

  // 1. 4 Heavy Steel Blast-Gate Barricades matching quadrant arch frames
  const quadCenters: Point2D[] = [
    { x: -46, z: -46 },
    { x: 46, z: -46 },
    { x: 46, z: 46 },
    { x: -46, z: 46 },
  ];
  quadCenters.forEach((qc, q) => {
    const horiz = q % 2 === 0;
    props.push({
      id: `prop_${idx++}`,
      kind: 'barricade',
      x: qc.x,
      z: qc.z,
      w: horiz ? 6.2 : 1.4,
      d: horiz ? 1.4 : 6.2,
      yaw: horiz ? 0 : Math.PI / 2,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
      floor: 0,
    });
  });

  // 2. 4 Fuel-Oil Burn Drums (press F to erupt searing flame)
  const braziers: Point2D[] = [
    { x: -28, z: -28 },
    { x: 28, z: -28 },
    { x: 28, z: 28 },
    { x: -28, z: 28 },
  ];
  braziers.forEach((b, i) => {
    props.push({
      id: `prop_${idx++}`,
      kind: 'brazier',
      x: b.x,
      z: b.z,
      w: 1.5,
      d: 1.5,
      yaw: (i * Math.PI) / 4,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
      floor: 0,
    });
  });

  // 3. 4 Industrial Emergency Bronze Gongs (press F to shockwave-stun & slow nearby ghosts)
  const gongs: Array<{ x: number; z: number; yaw: number }> = [
    { x: -34, z: 4, yaw: Math.PI / 2 },
    { x: 34, z: -4, yaw: -Math.PI / 2 },
    { x: 4, z: 34, yaw: 0 },
    { x: -4, z: -34, yaw: Math.PI },
  ];
  gongs.forEach((g) => {
    props.push({
      id: `prop_${idx++}`,
      kind: 'ward_gong',
      x: g.x,
      z: g.z,
      w: 1.6,
      d: 1.2,
      yaw: g.yaw,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
      floor: 0,
    });
  });

  return props;
}

/** Combine static obstacles with active closed barricades and fixed prop pedestals */
export function buildEffectiveObstacles(
  obstacles: Obstacle[],
  interactables: InteractableProp[] = [],
): Obstacle[] {
  if (interactables.length === 0) return obstacles;
  const combined = obstacles.slice();
  for (let i = 0; i < interactables.length; i++) {
    const p = interactables[i];
    const floor = p.floor ?? 0;
    if (p.kind === 'barricade') {
      if (p.activeTimer > 0) {
        combined.push({
          id: p.id,
          x: p.x,
          z: p.z,
          w: p.w,
          d: p.d,
          h: 3.4,
          kind: 'crates',
          variant: 0,
          floor,
        });
      }
    } else {
      combined.push({
        id: p.id,
        x: p.x,
        z: p.z,
        w: p.w,
        d: p.d,
        h: 2.4,
        kind: 'pillar',
        variant: 0,
        floor,
      });
    }
  }
  return combined;
}

/** Resolve circle-vs-AABB and outer boundary collisions on the matching floor */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: Obstacle[],
  ignoreObstacles = false,
  entityY = 0,
): Point2D {
  let rx = x;
  let rz = z;
  const maxPos = PLAYABLE_HALF - radius;
  const myFloor = getFloorIndex(entityY);

  if (!ignoreObstacles) {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const obsFloor = obs.floor ?? 0;
        // Skip obstacles strictly on a different floor (unless tall atrium column extending upward)
        if (obsFloor !== myFloor && !(obsFloor === 0 && myFloor === 1 && obs.h > FLOOR_2_Y + 0.8)) {
          continue;
        }
        const halfW = obs.w * 0.5;
        const halfD = obs.d * 0.5;
        const closestX = Math.max(obs.x - halfW, Math.min(rx, obs.x + halfW));
        const closestZ = Math.max(obs.z - halfD, Math.min(rz, obs.z + halfD));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            const penLeft = Math.abs(rx - (obs.x - halfW));
            const penRight = Math.abs(obs.x + halfW - rx);
            const penTop = Math.abs(rz - (obs.z - halfD));
            const penBottom = Math.abs(obs.z + halfD - rz);
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) rx = obs.x - halfW - radius - 0.05;
            else if (minPen === penRight) rx = obs.x + halfW + radius + 0.05;
            else if (minPen === penTop) rz = obs.z - halfD - radius - 0.05;
            else rz = obs.z + halfD + radius + 0.05;
          }
        }
      }
    }
  }

  rx = Math.max(-maxPos, Math.min(maxPos, rx));
  rz = Math.max(-maxPos, Math.min(maxPos, rz));
  return { x: rx, z: rz };
}

/** Check whether a circle overlaps any obstacle on the given elevation */
export function isPositionClear(
  x: number,
  z: number,
  radius: number,
  obstacles: Obstacle[],
  entityY = 0,
): boolean {
  const maxPos = PLAYABLE_HALF - radius;
  if (Math.abs(x) > maxPos || Math.abs(z) > maxPos) return false;
  const myFloor = getFloorIndex(entityY);
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const obsFloor = obs.floor ?? 0;
    if (obsFloor !== myFloor && !(obsFloor === 0 && myFloor === 1 && obs.h > FLOOR_2_Y + 0.8)) {
      continue;
    }
    const halfW = obs.w * 0.5 + radius;
    const halfD = obs.d * 0.5 + radius;
    if (Math.abs(x - obs.x) < halfW && Math.abs(z - obs.z) < halfD) {
      return false;
    }
  }
  return true;
}

/** Find a random clear point on the map (1F by default for guaranteed pathing) */
export function findRandomClearPoint(
  obstacles: Obstacle[],
  rng: () => number,
  radius: number,
  avoidPoints: Array<{ x: number; z: number; minDist: number }> = [],
): Point2D {
  const bound = PLAYABLE_HALF - radius - 2.0;
  for (let attempt = 0; attempt < 260; attempt++) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
    if (!isPositionClear(x, z, radius + 0.5, obstacles, 0)) continue;
    let safe = true;
    for (let i = 0; i < avoidPoints.length; i++) {
      const ap = avoidPoints[i];
      if (Math.hypot(x - ap.x, z - ap.z) < ap.minDist) {
        safe = false;
        break;
      }
    }
    if (safe) return { x, z };
  }
  for (let attempt = 0; attempt < 150; attempt++) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
    if (!isPositionClear(x, z, radius + 0.4, obstacles, 0)) continue;
    let safe = true;
    for (let i = 0; i < avoidPoints.length; i++) {
      const ap = avoidPoints[i];
      if (Math.hypot(x - ap.x, z - ap.z) < ap.minDist * 0.45) {
        safe = false;
        break;
      }
    }
    if (safe) return { x, z };
  }
  return { x: 0, z: 22 };
}

/** Slab-method 2D segment-vs-AABB intersection for Line-of-Sight (Ghost B vision) */
function segmentIntersectsAABB(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obs: Obstacle,
): boolean {
  const minX = obs.x - obs.w * 0.5;
  const maxX = obs.x + obs.w * 0.5;
  const minZ = obs.z - obs.d * 0.5;
  const maxZ = obs.z + obs.d * 0.5;

  const dx = x2 - x1;
  const dz = z2 - z1;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    let t1 = (minX - x1) / dx;
    let t2 = (maxX - x1) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    let t1 = (minZ - z1) / dz;
    let t2 = (maxZ - z1) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return tmax >= 0 && tmin <= 1;
}

/** Returns true if straight line from (x1,z1) to (x2,z2) is not blocked by any obstacle on that floor */
export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obstacles: Obstacle[],
  floor: 0 | 1 = 0,
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const obsFloor = obs.floor ?? 0;
    if (obsFloor !== floor && !(obsFloor === 0 && floor === 1 && obs.h > FLOOR_2_Y + 0.8)) {
      continue;
    }
    if (segmentIntersectsAABB(x1, z1, x2, z2, obs)) {
      return false;
    }
  }
  return true;
}
