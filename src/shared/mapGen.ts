import type { InteractableProp, Obstacle, ObstacleKind } from './types';

export const ARENA_HALF = 60; // 120m x 120m courtyard
export const PLAYABLE_HALF = 57.8; // Inside the thick perimeter fortress walls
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

// 4 open starting zones around the Central Bell Tower Plaza (always kept obstacle-free, facing the tower)
export const PLAYER_SPAWN_ZONES: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: 14, yaw: 0 },           // South looking North toward Bell Tower
  { x: 0, z: -14, yaw: Math.PI },    // North looking South toward Bell Tower
  { x: 14, z: 0, yaw: Math.PI / 2 }, // East looking West toward Bell Tower
  { x: -14, z: 0, yaw: -Math.PI / 2 }, // West looking East toward Bell Tower
];

// Ghost spawn anchors near outer quadrants (far from initial player spawns)
export const GHOST_SPAWN_ANCHORS: Point2D[] = [
  { x: -42, z: -42 },
  { x: 42, z: -42 },
  { x: 42, z: 42 },
  { x: -42, z: 42 },
  { x: 0, z: -46 },
  { x: 0, z: 46 },
  { x: -46, z: 0 },
  { x: 46, z: 0 },
  { x: -34, z: 24 },
  { x: 34, z: -24 },
];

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

/** Generate a rich, complex, 120m x 120m haunted courtyard map with random obstacles */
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
  ) => {
    obstacles.push({ id: `obs_${idx++}`, x, z, w, d, h, kind, variant });
  };

  // 1. Central Bell Tower Plaza (4 sturdy corner columns so players can run through the plaza!)
  const btOffset = 5.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushObstacle(sx * btOffset, sz * btOffset, 1.8, 1.8, 12.5, 'bell_tower_pillar', 0);
    }
  }

  // 2. Four Quadrant Landmark Archways / Ruined Colonnades (adds structural complexity & sightline breaks)
  const quadCenters: Point2D[] = [
    { x: -28, z: -28 },
    { x: 28, z: -28 },
    { x: 28, z: 28 },
    { x: -28, z: 28 },
  ];
  for (let q = 0; q < quadCenters.length; q++) {
    const qc = quadCenters[q];
    // Twin archway piers with wide 5.6m open passage between them
    const horiz = q % 2 === 0;
    if (horiz) {
      pushObstacle(qc.x - 3.8, qc.z, 2.0, 2.2, 5.4, 'arch_pillar', q);
      pushObstacle(qc.x + 3.8, qc.z, 2.0, 2.2, 5.4, 'arch_pillar', q);
      // Flanking wing walls creating tactical loops
      pushObstacle(qc.x - 8.5, qc.z + (q < 2 ? -5.5 : 5.5), 6.5, 1.5, 3.6, 'ruin_wall', q);
      pushObstacle(qc.x + 8.5, qc.z + (q < 2 ? 5.5 : -5.5), 6.5, 1.5, 3.6, 'ruin_wall', q);
    } else {
      pushObstacle(qc.x, qc.z - 3.8, 2.2, 2.0, 5.4, 'arch_pillar', q);
      pushObstacle(qc.x, qc.z + 3.8, 2.2, 2.0, 5.4, 'arch_pillar', q);
      pushObstacle(qc.x + (q === 1 ? 5.5 : -5.5), qc.z - 8.5, 1.5, 6.5, 3.6, 'ruin_wall', q);
      pushObstacle(qc.x + (q === 1 ? -5.5 : 5.5), qc.z + 8.5, 1.5, 6.5, 3.6, 'ruin_wall', q);
    }
  }

  // 3. Cardinal Gatehouse Shrines (N, S, E, W mid-corridors)
  const shrines: Array<{ x: number; z: number; rot: boolean }> = [
    { x: 0, z: -34, rot: false },
    { x: 0, z: 34, rot: false },
    { x: -34, z: 0, rot: true },
    { x: 34, z: 0, rot: true },
  ];
  for (let i = 0; i < shrines.length; i++) {
    const s = shrines[i];
    pushObstacle(s.x, s.z, s.rot ? 2.6 : 4.2, s.rot ? 4.2 : 2.6, 4.2, 'shrine', i);
  }

  // 4. Procedurally randomized obstacles scattered across the 120m x 120m courtyard
  // Keep clear corridors (>= 3.4m gap between obstacles) and keep spawn points unobstructed
  const canPlace = (x: number, z: number, w: number, d: number): boolean => {
    const marginFromBoundary = 4.2;
    if (
      Math.abs(x) + w * 0.5 > PLAYABLE_HALF - marginFromBoundary ||
      Math.abs(z) + d * 0.5 > PLAYABLE_HALF - marginFromBoundary
    ) {
      return false;
    }
    // Keep central bell tower plaza clear
    if (Math.abs(x) < 10.5 && Math.abs(z) < 10.5) return false;

    // Keep player spawns clear (radius >= 5.5m)
    for (const sp of PLAYER_SPAWN_ZONES) {
      if (Math.hypot(x - sp.x, z - sp.z) < Math.max(w, d) * 0.5 + 5.5) return false;
    }
    // Keep ghost spawn anchors clear (radius >= 4.0m)
    for (const gp of GHOST_SPAWN_ANCHORS) {
      if (Math.hypot(x - gp.x, z - gp.z) < Math.max(w, d) * 0.5 + 4.0) return false;
    }
    // Keep interactive terrain prop zones clear (>= 3.6m)
    const propZones: Point2D[] = [
      { x: -17.5, z: -17.5 },
      { x: 17.5, z: -17.5 },
      { x: 17.5, z: 17.5 },
      { x: -17.5, z: 17.5 },
      { x: -22, z: 4 },
      { x: 22, z: -4 },
      { x: 4, z: 22 },
      { x: -4, z: -22 },
    ];
    for (const pz of propZones) {
      if (Math.hypot(x - pz.x, z - pz.z) < Math.max(w, d) * 0.5 + 3.6) return false;
    }
    // Keep guaranteed corridor width >= 3.4m between all obstacles
    for (const existing of obstacles) {
      if (aabbOverlap(x, z, w, d, existing.x, existing.z, existing.w, existing.d, 3.4)) {
        return false;
      }
    }
    return true;
  };

  const targetRandomCount = 62;
  let attempts = 0;
  let placed = 0;

  while (placed < targetRandomCount && attempts < 1400) {
    attempts++;
    const x = (rng() * 2 - 1) * (PLAYABLE_HALF - 6);
    const z = (rng() * 2 - 1) * (PLAYABLE_HALF - 6);
    const roll = rng();

    let kind: ObstacleKind;
    let w: number;
    let d: number;
    let h: number;

    if (roll < 0.22) {
      kind = 'ruin_wall';
      const horizontal = rng() < 0.5;
      const len = 4.6 + rng() * 5.8;
      w = horizontal ? len : 1.5;
      d = horizontal ? 1.5 : len;
      h = 3.0 + rng() * 1.3;
    } else if (roll < 0.40) {
      kind = 'hedge';
      const horizontal = rng() < 0.5;
      const len = 4.2 + rng() * 5.0;
      w = horizontal ? len : 1.9;
      d = horizontal ? 1.9 : len;
      h = 2.6 + rng() * 0.7;
    } else if (roll < 0.56) {
      kind = 'crates';
      w = 2.5 + rng() * 1.4;
      d = 2.3 + rng() * 1.3;
      h = 2.1 + rng() * 0.8;
    } else if (roll < 0.69) {
      kind = 'gravestone_cluster';
      w = 3.2 + rng() * 1.2;
      d = 2.6 + rng() * 1.0;
      h = 2.2 + rng() * 0.6;
    } else if (roll < 0.80) {
      kind = 'statue';
      w = 2.4;
      d = 2.4;
      h = 3.8 + rng() * 0.8;
    } else if (roll < 0.89) {
      kind = 'well';
      w = 2.6;
      d = 2.6;
      h = 3.2;
    } else if (roll < 0.95) {
      kind = 'pillar';
      w = 2.1;
      d = 2.1;
      h = 4.8 + rng() * 2.0;
    } else {
      kind = 'shrine';
      w = 3.2;
      d = 3.2;
      h = 3.8 + rng() * 1.0;
    }

    const rx = Math.round(x * 10) / 10;
    const rz = Math.round(z * 10) / 10;
    const rw = Math.round(w * 10) / 10;
    const rd = Math.round(d * 10) / 10;
    const rh = Math.round(h * 10) / 10;

    if (canPlace(rx, rz, rw, rd)) {
      pushObstacle(rx, rz, rw, rd, rh, kind, Math.floor(rng() * 4));
      placed++;
    }
  }

  return obstacles;
}

/** Generate interactive terrain props (4 archway barricades, 4 oil braziers, 4 ward gongs) */
export function generateMapInteractables(_seed: number): InteractableProp[] {
  const props: InteractableProp[] = [];
  let idx = 0;

  // 1. 4 Quadrant Archway Barricade Gates (open by default; press F to slam shut for 6.5s)
  const quadCenters: Point2D[] = [
    { x: -28, z: -28 },
    { x: 28, z: -28 },
    { x: 28, z: 28 },
    { x: -28, z: 28 },
  ];
  quadCenters.forEach((qc, q) => {
    const horiz = q % 2 === 0;
    props.push({
      id: `prop_${idx++}`,
      kind: 'barricade',
      x: qc.x,
      z: qc.z,
      w: horiz ? 5.6 : 1.3,
      d: horiz ? 1.3 : 5.6,
      yaw: horiz ? 0 : Math.PI / 2,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
    });
  });

  // 2. 4 Diagonal Consecrated Oil Braziers (press F to erupt slowing/searing holy fire)
  const braziers: Point2D[] = [
    { x: -17.5, z: -17.5 },
    { x: 17.5, z: -17.5 },
    { x: 17.5, z: 17.5 },
    { x: -17.5, z: 17.5 },
  ];
  braziers.forEach((b, i) => {
    props.push({
      id: `prop_${idx++}`,
      kind: 'brazier',
      x: b.x,
      z: b.z,
      w: 1.4,
      d: 1.4,
      yaw: (i * Math.PI) / 4,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
    });
  });

  // 3. 4 Cardinal Bronze Ward Gongs (press F to shockwave-stun & slow nearby ghosts)
  const gongs: Array<{ x: number; z: number; yaw: number }> = [
    { x: -22, z: 4, yaw: Math.PI / 2 },
    { x: 22, z: -4, yaw: -Math.PI / 2 },
    { x: 4, z: 22, yaw: 0 },
    { x: -4, z: -22, yaw: Math.PI },
  ];
  gongs.forEach((g) => {
    props.push({
      id: `prop_${idx++}`,
      kind: 'ward_gong',
      x: g.x,
      z: g.z,
      w: 1.5,
      d: 1.1,
      yaw: g.yaw,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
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
    if (p.kind === 'barricade') {
      if (p.activeTimer > 0) {
        combined.push({
          id: p.id,
          x: p.x,
          z: p.z,
          w: p.w,
          d: p.d,
          h: 3.2,
          kind: 'crates',
          variant: 0,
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
      });
    }
  }
  return combined;
}

/** Resolve circle-vs-AABB and outer boundary collisions, returning clamped position */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: Obstacle[],
  ignoreObstacles = false,
): Point2D {
  let rx = x;
  let rz = z;
  const maxPos = PLAYABLE_HALF - radius;

  if (!ignoreObstacles) {
    // Two relaxation passes handle corner intersections cleanly
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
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
            // Center is strictly inside the AABB (e.g., Ghost C exiting wall when going berserk)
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

/** Check whether a circle overlaps any obstacle */
export function isPositionClear(
  x: number,
  z: number,
  radius: number,
  obstacles: Obstacle[],
): boolean {
  const maxPos = PLAYABLE_HALF - radius;
  if (Math.abs(x) > maxPos || Math.abs(z) > maxPos) return false;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const halfW = obs.w * 0.5 + radius;
    const halfD = obs.d * 0.5 + radius;
    if (Math.abs(x - obs.x) < halfW && Math.abs(z - obs.z) < halfD) {
      return false;
    }
  }
  return true;
}

/** Find a random clear point on the map, optionally respecting distance constraints */
export function findRandomClearPoint(
  obstacles: Obstacle[],
  rng: () => number,
  radius: number,
  avoidPoints: Array<{ x: number; z: number; minDist: number }> = [],
): Point2D {
  const bound = PLAYABLE_HALF - radius - 1.5;
  for (let attempt = 0; attempt < 220; attempt++) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
    if (!isPositionClear(x, z, radius + 0.4, obstacles)) continue;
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
  // Fallback: relax distance constraint by half if map is super crowded
  for (let attempt = 0; attempt < 150; attempt++) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
    if (!isPositionClear(x, z, radius + 0.3, obstacles)) continue;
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
  return { x: 0, z: 14 };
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

/** Returns true if straight line from (x1,z1) to (x2,z2) is not blocked by any obstacle */
export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obstacles: Obstacle[],
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    if (segmentIntersectsAABB(x1, z1, x2, z2, obstacles[i])) {
      return false;
    }
  }
  return true;
}
