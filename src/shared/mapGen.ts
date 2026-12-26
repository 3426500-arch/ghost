import factoryCollision from './factory_collision.json';
import villageLayout from './village_layout.json';
import type {
  ElevatedDeck,
  InteractableProp,
  MaliceBreach,
  MapId,
  Obstacle,
  ObstacleKind,
  RampZone,
} from './types';

export const ARENA_HALF = factoryCollision.playableHalf; // 88m playable half-extent from factory_collision.json
export const PLAYABLE_HALF = factoryCollision.playableHalf;
export const VILLAGE_ARENA_HALF = 224; // 永夜屠村地圖約 353m x 443m
export const VILLAGE_PLAYABLE_HALF = 222.0;
export const VILLAGE_EXITS: ReadonlyArray<{ id: string; x: number; z: number }> = villageLayout.exits;
export const VILLAGE_ITEM_SPOTS: ReadonlyArray<{ x: number; z: number }> = villageLayout.items;
export const FLOOR_2_Y = factoryCollision.floorHeight; // 5.4m Factory 2nd-floor surface height
export const CEILING_Y = 12.6; // Factory enclosed indoor roof deck
export const FACTORY_ESCAPE_RIFT = {
  x: factoryCollision.escapeRift.x,
  y: factoryCollision.escapeRift.y,
  z: factoryCollision.escapeRift.z,
} as const;
export const VILLAGE_FLOOR_2_Y = 4.8; // Ancient Mansion 2nd floor surface height
export const VILLAGE_FLOOR_3_Y = 9.6; // Ancient Mansion 3rd floor surface height
export const VILLAGE_MANSION_ROOF_Y = 14.4; // Ancient Mansion crowning roof eave height
export const PLAYER_RADIUS = 0.45;
export const GHOST_RADIUS = 0.55;

export function getArenaHalf(mapId: MapId = 'factory'): number {
  return mapId === 'ancient_village' ? VILLAGE_ARENA_HALF : ARENA_HALF;
}

export function getPlayableHalf(mapId: MapId = 'factory'): number {
  return mapId === 'ancient_village' ? VILLAGE_PLAYABLE_HALF : PLAYABLE_HALF;
}

export interface MansionWindowDef {
  id: string;
  x: number;
  z: number;
  width: number;
  side: 'south' | 'north' | 'west' | 'east';
  yaw: number;
}

/** Grand 3-Story Enterable Ancient Mansion (陰宅三層古樓) centered North of Central Plaza */
export const VILLAGE_MANSION_BOUNDS = {
  cx: 0,
  cz: -54,
  w: 44,
  d: 32,
  minX: -22,
  maxX: 22,
  minZ: -70,
  maxZ: -38,
} as const;

/** 4 Wide 3rd-Floor Open Windows players can jump straight out of to escape outdoors! */
export const VILLAGE_3F_WINDOWS: MansionWindowDef[] = []; // 新古村為平面地圖，沒有樓層

/** 2F & 3F Walkable Wooden Floor Decks inside the 3-Story Mansion (with exact stairwell cutouts) */
export const VILLAGE_ELEVATED_DECKS: ElevatedDeck[] = []; // 新古村為平面地圖，沒有樓層

/** 4 Wide Interior Wooden Staircases inside the 3-Story Mansion (2x 1F<->2F, 2x 2F<->3F) */
export const VILLAGE_RAMP_ZONES: RampZone[] = []; // 新古村為平面地圖，沒有樓層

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
 * 2nd-floor elevated steel decks & overhead gantry catwalks loaded from factory_collision.json.
 */
export const ELEVATED_DECKS: ElevatedDeck[] = factoryCollision.elevatedDecks.map((deck) => ({
  id: deck.name,
  x: (deck.minX + deck.maxX) * 0.5,
  z: (deck.minZ + deck.maxZ) * 0.5,
  w: deck.maxX - deck.minX,
  d: deck.maxZ - deck.minZ,
  y: deck.y,
}));

/**
 * Factory staircases / ramps loaded from factory_collision.json (interpolated along Z using yAtMinZ -> yAtMaxZ).
 */
export const RAMP_ZONES: RampZone[] = factoryCollision.rampZones.map((r) => ({
  id: r.name,
  x: (r.minX + r.maxX) * 0.5,
  z: (r.minZ + r.maxZ) * 0.5,
  w: r.maxX - r.minX,
  d: r.maxZ - r.minZ,
  axis: r.axis === 'x' ? 'x' : 'z',
  dir: r.yAtMaxZ >= r.yAtMinZ ? 1 : -1,
  yLow: Math.min(r.yAtMinZ, r.yAtMaxZ),
  yHigh: Math.max(r.yAtMinZ, r.yAtMaxZ),
  minX: r.minX,
  maxX: r.maxX,
  minZ: r.minZ,
  maxZ: r.maxZ,
  yAtMinZ: r.yAtMinZ,
  yAtMaxZ: r.yAtMaxZ,
}));

// Factory static obstacles mapped from factory_collision.json
const FACTORY_STATIC_OBSTACLES: Obstacle[] = factoryCollision.obstacles.map((o, idx) => ({
  id: `obs_${idx}`,
  x: o.x,
  z: o.z,
  w: o.w,
  d: o.d,
  h: o.h,
  kind: o.kind as ObstacleKind,
  variant: 0,
  floor: (o.floor === 1 ? 1 : 0) as 0 | 1,
}));

// 16 starting zones for Factory loaded from factory_collision.json
export const FACTORY_PLAYER_SPAWN_ZONES: Array<{ x: number; y: number; z: number; floor: 0 | 1; yaw: number }> =
  factoryCollision.playerSpawns.map((sp) => ({
    x: sp.x,
    y: sp.y,
    z: sp.z,
    floor: (sp.floor === 1 ? 1 : 0) as 0 | 1,
    yaw: sp.yaw,
  }));

/**
 * Interior polygon bounding player respawn points on the Factory map.
 * Perimeter vertices: (75, -76), (-74, -76), (-77, 76), (75, 76).
 */
export const FACTORY_RESPAWN_POLYGON: ReadonlyArray<Point2D> = [
  { x: 75, z: -76 },
  { x: -74, z: -76 },
  { x: -77, z: 76 },
  { x: 75, z: 76 },
];

/** Exact point-in-polygon check (ray casting) on the horizontal (x, z) plane */
export function isPointInPolygon(x: number, z: number, polygon: ReadonlyArray<Point2D>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const zi = polygon[i].z;
    const xj = polygon[j].x;
    const zj = polygon[j].z;
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// 16 starting zones for Ancient Village (kept unchanged)
export const PLAYER_SPAWN_ZONES: Array<{ x: number; z: number; yaw: number }> = villageLayout.spawns;

export function getPlayerSpawnZones(
  mapId: MapId = 'factory',
): Array<{ x: number; z: number; yaw: number; y?: number }> {
  return mapId === 'ancient_village' ? PLAYER_SPAWN_ZONES : FACTORY_PLAYER_SPAWN_ZONES;
}

// Item spawn spots for Factory loaded from factory_collision.json
export const FACTORY_ITEM_SPOTS: Array<{ x: number; y: number; z: number; floor: 0 | 1 }> =
  factoryCollision.itemSpots.map((spot) => ({
    x: spot.x,
    y: spot.y,
    z: spot.z,
    floor: (spot.floor === 1 ? 1 : 0) as 0 | 1,
  }));

// Ghost spawn anchors for Factory loaded from factory_collision.json
export const GHOST_SPAWN_ANCHORS: Point2D[] = factoryCollision.ghostSpawns.map((s) => ({
  x: s.x,
  z: s.z,
}));

// Ghost spawn anchors spread across the 2x expanded 480x480m ancient village (plus mid-ring patrols)
export const VILLAGE_GHOST_SPAWN_ANCHORS: Point2D[] = villageLayout.ghosts;

export function getGhostSpawnAnchors(mapId: MapId = 'factory'): Point2D[] {
  return mapId === 'ancient_village' ? VILLAGE_GHOST_SPAWN_ANCHORS : GHOST_SPAWN_ANCHORS;
}

export function getFloorIndex(y = 0, mapId: MapId = 'factory'): 0 | 1 | 2 {
  if (mapId === 'ancient_village') {
    if (y >= (VILLAGE_FLOOR_2_Y + VILLAGE_FLOOR_3_Y) * 0.5) return 2;
    if (y >= VILLAGE_FLOOR_2_Y * 0.5) return 1;
    return 0;
  }
  return y >= FLOOR_2_Y * 0.5 ? 1 : 0;
}

export function getFloorSurfaceY(floor: 0 | 1 | 2, mapId: MapId = 'factory'): number {
  if (mapId === 'ancient_village') {
    return floor === 2 ? VILLAGE_FLOOR_3_Y : floor === 1 ? VILLAGE_FLOOR_2_Y : 0;
  }
  return floor >= 1 ? FLOOR_2_Y : 0;
}

/** Check if (x, z) is physically over any elevated deck at a specific target elevation */
export function isPointOnAnyDeck(x: number, z: number, mapId: MapId = 'factory', targetY?: number): boolean {
  const decks = mapId === 'ancient_village' ? VILLAGE_ELEVATED_DECKS : ELEVATED_DECKS;
  for (let i = 0; i < decks.length; i++) {
    const dk = decks[i];
    if (targetY !== undefined && Math.abs(dk.y - targetY) > 0.25) continue;
    if (Math.abs(x - dk.x) <= dk.w * 0.5 && Math.abs(z - dk.z) <= dk.d * 0.5) {
      return true;
    }
  }
  return false;
}

/** Compute normalized progress t ∈ [0,1] and slab surface height along a ramp */
function getRampProgressAndHeight(
  x: number,
  z: number,
  r: RampZone,
  pad = 0.16,
): { inBounds: boolean; t: number; rampY: number } {
  if (
    r.axis === 'z' &&
    r.minX !== undefined &&
    r.maxX !== undefined &&
    r.minZ !== undefined &&
    r.maxZ !== undefined &&
    r.yAtMinZ !== undefined &&
    r.yAtMaxZ !== undefined
  ) {
    if (x < r.minX - pad || x > r.maxX + pad || z < r.minZ - pad || z > r.maxZ + pad) {
      return { inBounds: false, t: 0, rampY: r.yLow };
    }
    const span = Math.max(1e-6, r.maxZ - r.minZ);
    const u = Math.max(0, Math.min(1, (z - r.minZ) / span));
    const rampY = r.yAtMinZ + u * (r.yAtMaxZ - r.yAtMinZ);
    const t = r.yAtMaxZ >= r.yAtMinZ ? u : 1 - u;
    return { inBounds: true, t, rampY };
  }
  if (Math.abs(x - r.x) > r.w * 0.5 + pad || Math.abs(z - r.z) > r.d * 0.5 + pad) {
    return { inBounds: false, t: 0, rampY: r.yLow };
  }
  const halfSpan = (r.axis === 'z' ? r.d : r.w) * 0.5;
  const local = r.axis === 'z' ? z - r.z : x - r.x;
  const t = Math.max(0, Math.min(1, (local * r.dir + halfSpan) / (halfSpan * 2)));
  const rampY = r.yLow + t * (r.yHigh - r.yLow);
  return { inBounds: true, t, rampY };
}

/** Asymmetric vertical engagement: tight upward step-up (0.78m) prevents snapping through stair slabs from below */
function isHeightEngagedWithRamp(currentY: number, rampY: number): boolean {
  const diff = rampY - currentY;
  return diff <= 0.78 && diff >= -1.55;
}

/** Check if (x, z, currentY) is currently engaged on a staircase / ramp */
export function isPointOnAnyRamp(x: number, z: number, currentY = 0, mapId: MapId = 'factory'): boolean {
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  for (let i = 0; i < ramps.length; i++) {
    const res = getRampProgressAndHeight(x, z, ramps[i]);
    if (res.inBounds && isHeightEngagedWithRamp(currentY, res.rampY)) {
      return true;
    }
  }
  return false;
}

/** Compute authoritative ground elevation at (x, z) given current entity elevation */
/** 古村地面高度：枯水溪河床、石橋與東門石台 */
export function getVillageGroundHeight(x: number, z: number, currentY = 0): number {
  if (currentY > -0.8) {
    for (const [cx, cz, ux, uz, halfLen, halfW] of villageLayout.bridges) {
      const along = (x - cx) * ux + (z - cz) * uz;
      if (Math.abs(along) <= halfLen && Math.abs((x - cx) * -uz + (z - cz) * ux) <= halfW) {
        return -0.02 + 0.75 * Math.sin(Math.PI * (along / (halfLen * 2) + 0.5));
      }
    }
  }
  const [dx, dz, ax, az, halfA, halfB] = villageLayout.deck;
  if (Math.abs((x - dx) * ax + (z - dz) * az) <= halfA && Math.abs((x - dx) * -az + (z - dz) * ax) <= halfB) return 0;
  const creek = villageLayout.creek;
  let best = Infinity;
  for (let i = 1; i < creek.length; i++) {
    const [x1, z1] = creek[i - 1];
    const [x2, z2] = creek[i];
    if (Math.abs(x - x1) > 16 || Math.abs(z - z1) > 16) continue;
    const vx = x2 - x1;
    const vz = z2 - z1;
    const t = Math.max(0, Math.min(1, ((x - x1) * vx + (z - z1) * vz) / (vx * vx + vz * vz || 1)));
    best = Math.min(best, Math.hypot(x - x1 - vx * t, z - z1 - vz * t));
  }
  if (best >= 8.5) return 0;
  const s = Math.max(0, Math.min(1, (best - 3.2) / 5.3));
  return -2 + 2 * s * s * (3 - 2 * s);
}

export function getElevationAt(x: number, z: number, currentY = 0, mapId: MapId = 'factory'): number {
  if (mapId === 'ancient_village') return getVillageGroundHeight(x, z, currentY);
  const ramps = RAMP_ZONES;

  // 1. Check ramps/staircases first — smooth linear interpolation from yLow to yHigh.
  //    Tight 0.78m upward engagement prevents entities walking underneath stairs from snapping upward through the slab.
  for (let i = 0; i < ramps.length; i++) {
    const res = getRampProgressAndHeight(x, z, ramps[i]);
    if (res.inBounds && isHeightEngagedWithRamp(currentY, res.rampY)) {
      return res.rampY;
    }
  }


  // Factory 2F check
  if (currentY >= FLOOR_2_Y - 1.5 && isPointOnAnyDeck(x, z, 'factory', FLOOR_2_Y)) {
    return FLOOR_2_Y;
  }

  return 0;
}

/**
 * Returns true if two entities are physically separated by a solid staircase slab or elevated floor deck.
 * Prevents ghosts underneath stairs or beneath a 2F deck from catching or seeing players through solid structure.
 */
export function areEntitiesSeparatedVertically(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  mapId: MapId = 'factory',
): boolean {
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const ra = getRampProgressAndHeight(ax, az, r, 0.35);
    const rb = getRampProgressAndHeight(bx, bz, r, 0.35);

    const aOnRamp = ra.inBounds && Math.abs(ay - ra.rampY) <= 0.78 && ay > r.yLow + 0.45;
    const bOnRamp = rb.inBounds && Math.abs(by - rb.rampY) <= 0.78 && by > r.yLow + 0.45;

    if (aOnRamp && !bOnRamp) {
      // Entity A is elevated on the ramp; if B is below the slab height (on lower floor or underneath), slab separates them
      if (by < ra.rampY - 0.65 && (by <= r.yLow + 0.7 || (rb.inBounds && by < rb.rampY - 0.65))) {
        return true;
      }
    }
    if (bOnRamp && !aOnRamp) {
      if (ay < rb.rampY - 0.65 && (ay <= r.yLow + 0.7 || (ra.inBounds && ay < ra.rampY - 0.65))) {
        return true;
      }
    }
  }

  // Check solid elevated floor slabs separating upper-floor and lower-floor entities
  const decks = mapId === 'ancient_village' ? VILLAGE_ELEVATED_DECKS : ELEVATED_DECKS;
  const highY = Math.max(ay, by);
  const lowY = Math.min(ay, by);
  if (highY - lowY >= 1.2) {
    const hx = ay >= by ? ax : bx;
    const hz = ay >= by ? az : bz;
    for (let i = 0; i < decks.length; i++) {
      const dk = decks[i];
      if (highY >= dk.y - 0.35 && lowY < dk.y - 1.15) {
        if (Math.abs(hx - dk.x) <= dk.w * 0.5 + 0.3 && Math.abs(hz - dk.z) <= dk.d * 0.5 + 0.3) {
          return true;
        }
      }
    }
  }

  return false;
}

interface FactoryNavGraph {
  hubs: Array<{ x: number; z: number }>;
  adj: Array<Array<{ to: number; dist: number }>>;
}

function buildFactoryNavGraph(raw: { hubs: Array<{ x: number; z: number }>; edges: number[][] }): FactoryNavGraph {
  const hubs = raw.hubs.map((h) => ({ x: h.x, z: h.z }));
  const adj: Array<Array<{ to: number; dist: number }>> = Array.from({ length: hubs.length }, () => []);
  for (let i = 0; i < raw.edges.length; i++) {
    const edge = raw.edges[i];
    const u = edge[0];
    const v = edge[1];
    if (u < 0 || u >= hubs.length || v < 0 || v >= hubs.length || u === v) continue;
    const dist = Math.hypot(hubs[v].x - hubs[u].x, hubs[v].z - hubs[u].z);
    adj[u].push({ to: v, dist });
    adj[v].push({ to: u, dist });
  }
  return { hubs, adj };
}

/** Factory 1F & 2F navigation graphs built from factory_collision.json nav.floor0 / nav.floor1 */
const FACTORY_NAV_GRAPHS: Record<0 | 1, FactoryNavGraph> = {
  0: buildFactoryNavGraph(factoryCollision.nav.floor0),
  1: buildFactoryNavGraph(factoryCollision.nav.floor1),
};

const FACTORY_OBSTACLES_BY_FLOOR: Record<0 | 1, Obstacle[]> = {
  0: FACTORY_STATIC_OBSTACLES.filter((o) => (o.floor ?? 0) === 0),
  1: FACTORY_STATIC_OBSTACLES.filter((o) => (o.floor ?? 0) === 1),
};

function isSegmentOverFactory2F(x1: number, z1: number, x2: number, z2: number): boolean {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(dist / 2.2));
  for (let i = 1; i < steps; i++) {
    const f = i / steps;
    const sx = x1 + (x2 - x1) * f;
    const sz = z1 + (z2 - z1) * f;
    if (!isPointOnAnyDeck(sx, sz, 'factory', FLOOR_2_Y)) return false;
  }
  return true;
}

function isFactoryNavSegmentClear(
  floor: 0 | 1,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): boolean {
  if (floor === 1 && !isSegmentOverFactory2F(x1, z1, x2, z2)) {
    return false;
  }
  const obsList = FACTORY_OBSTACLES_BY_FLOOR[floor];
  for (let i = 0; i < obsList.length; i++) {
    const obs = obsList[i];
    // Expand obstacle slightly so wide ghosts don't clip corners when cutting directly
    const pad = 0.45;
    const minX = obs.x - obs.w * 0.5 - pad;
    const maxX = obs.x + obs.w * 0.5 + pad;
    const minZ = obs.z - obs.d * 0.5 - pad;
    const maxZ = obs.z + obs.d * 0.5 + pad;
    const dx = x2 - x1;
    const dz = z2 - z1;
    let tmin = 0;
    let tmax = 1;
    if (Math.abs(dx) < 1e-8) {
      if (x1 < minX || x1 > maxX) continue;
    } else {
      let t1 = (minX - x1) / dx;
      let t2 = (maxX - x1) / dx;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dz) < 1e-8) {
      if (z1 < minZ || z1 > maxZ) continue;
    } else {
      let t1 = (minZ - z1) / dz;
      let t2 = (maxZ - z1) / dz;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (tmax >= 0 && tmin <= 1) {
      return false;
    }
  }
  return true;
}

function findNextFactoryNavHub(
  floor: 0 | 1,
  gx: number,
  gz: number,
  tx: number,
  tz: number,
): Point2D {
  const directDist = Math.hypot(tx - gx, tz - gz);
  if (directDist <= 2.4 || isFactoryNavSegmentClear(floor, gx, gz, tx, tz)) {
    return { x: tx, z: tz };
  }

  const graph = FACTORY_NAV_GRAPHS[floor];
  const { hubs, adj } = graph;
  const n = hubs.length;
  if (n === 0) return { x: tx, z: tz };

  // Find best start hub and end hub (preferring unobstructed hubs on the same floor)
  let startIdx = 0;
  let bestStartScore = Infinity;
  let endIdx = 0;
  let bestEndScore = Infinity;
  for (let i = 0; i < n; i++) {
    const h = hubs[i];
    const dg = Math.hypot(h.x - gx, h.z - gz);
    const startPenalty = dg < bestStartScore && !isFactoryNavSegmentClear(floor, gx, gz, h.x, h.z) ? 90 : 0;
    const ds = dg + startPenalty;
    if (ds < bestStartScore) {
      bestStartScore = ds;
      startIdx = i;
    }
    const dt = Math.hypot(h.x - tx, h.z - tz);
    const endPenalty = dt < bestEndScore && !isFactoryNavSegmentClear(floor, h.x, h.z, tx, tz) ? 90 : 0;
    const de = dt + endPenalty;
    if (de < bestEndScore) {
      bestEndScore = de;
      endIdx = i;
    }
  }

  if (startIdx === endIdx) {
    const h = hubs[startIdx];
    return Math.hypot(h.x - gx, h.z - gz) < 2.6 ? { x: tx, z: tz } : { x: h.x, z: h.z };
  }

  // Dijkstra across nav.floor0 / nav.floor1 using a lightweight binary min-heap
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const visited = new Uint8Array(n);
  dist[startIdx] = 0;

  const heapNodes: number[] = [startIdx];
  const heapDists: number[] = [0];

  const heapPush = (node: number, d: number) => {
    heapNodes.push(node);
    heapDists.push(d);
    let idx = heapNodes.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (heapDists[parent] <= heapDists[idx]) break;
      [heapNodes[parent], heapNodes[idx]] = [heapNodes[idx], heapNodes[parent]];
      [heapDists[parent], heapDists[idx]] = [heapDists[idx], heapDists[parent]];
      idx = parent;
    }
  };

  const heapPop = (): number => {
    const top = heapNodes[0];
    const lastNode = heapNodes.pop()!;
    const lastDist = heapDists.pop()!;
    if (heapNodes.length > 0) {
      heapNodes[0] = lastNode;
      heapDists[0] = lastDist;
      let idx = 0;
      const len = heapNodes.length;
      while (true) {
        const l = idx * 2 + 1;
        const r = l + 1;
        let smallest = idx;
        if (l < len && heapDists[l] < heapDists[smallest]) smallest = l;
        if (r < len && heapDists[r] < heapDists[smallest]) smallest = r;
        if (smallest === idx) break;
        [heapNodes[idx], heapNodes[smallest]] = [heapNodes[smallest], heapNodes[idx]];
        [heapDists[idx], heapDists[smallest]] = [heapDists[smallest], heapDists[idx]];
        idx = smallest;
      }
    }
    return top;
  };

  while (heapNodes.length > 0) {
    const u = heapPop();
    if (visited[u]) continue;
    visited[u] = 1;
    if (u === endIdx) break;
    const du = dist[u];
    const edges = adj[u];
    for (let i = 0; i < edges.length; i++) {
      const e = edges[i];
      if (visited[e.to]) continue;
      const nd = du + e.dist;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prev[e.to] = u;
        heapPush(e.to, nd);
      }
    }
  }

  if (!visited[endIdx]) {
    const first = hubs[startIdx];
    return Math.hypot(first.x - gx, first.z - gz) < 2.6 ? { x: tx, z: tz } : { x: first.x, z: first.z };
  }

  // Reconstruct shortest path startIdx -> endIdx
  const path: number[] = [];
  let cur = endIdx;
  while (cur !== -1) {
    path.push(cur);
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  path.reverse();
  if (path.length === 0) return { x: tx, z: tz };

  // Smooth lookahead: advance past hubs already reached or directly visible without obstacles
  let pick = 0;
  const maxLookahead = Math.min(path.length - 1, 3);
  for (let k = maxLookahead; k >= 1; k--) {
    const hk = hubs[path[k]];
    if (isFactoryNavSegmentClear(floor, gx, gz, hk.x, hk.z)) {
      pick = k;
      break;
    }
  }
  if (pick === 0 && path.length >= 2) {
    const h0 = hubs[path[0]];
    if (Math.hypot(h0.x - gx, h0.z - gz) < 2.4) {
      pick = 1;
    }
  }
  const chosen = hubs[path[pick]];
  return { x: chosen.x, z: chosen.z };
}

function getRampEndpoints(r: RampZone, margin = 2.0): { lowX: number; lowZ: number; highX: number; highZ: number } {
  const halfSpan = (r.axis === 'z' ? r.d : r.w) * 0.5;
  if (r.axis === 'z') {
    return {
      lowX: r.x,
      lowZ: r.z - r.dir * (halfSpan + margin),
      highX: r.x,
      highZ: r.z + r.dir * (halfSpan + margin),
    };
  }
  return {
    lowX: r.x - r.dir * (halfSpan + margin),
    lowZ: r.z,
    highX: r.x + r.dir * (halfSpan + margin),
    highZ: r.z,
  };
}

export interface GhostNavWaypoint {
  x: number;
  z: number;
  stayOnFloor: boolean;
  onRamp: boolean;
}

/**
 * Resolve the immediate 2D steering waypoint for an AI ghost chasing/wandering toward (tx, ty, tz).
 * Automatically routes across 1F <-> 2F <-> 3F staircases, Ancient Mansion doorways, and Factory nav graphs.
 */
export function resolveGhostNavigationWaypoint(
  gx: number,
  gy: number,
  gz: number,
  tx: number,
  ty: number,
  tz: number,
  mapId: MapId = 'factory',
): GhostNavWaypoint {
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  const gFloor = getFloorIndex(gy, mapId);
  const tFloor = getFloorIndex(ty, mapId);

  // 1. If ghost is actively mid-staircase, commit cleanly along the ramp centerline
  //    (unless the target is right here on the exact same staircase!).
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    const rg = getRampProgressAndHeight(gx, gz, r, 0.2);
    if (rg.inBounds && isHeightEngagedWithRamp(gy, rg.rampY) && gy > r.yLow + 0.25 && gy < r.yHigh - 0.25) {
      const rt = getRampProgressAndHeight(tx, tz, r, 0.6);
      if (rt.inBounds && Math.abs(ty - rt.rampY) <= 1.2) {
        return { x: tx, z: tz, stayOnFloor: false, onRamp: true };
      }
      const ep = getRampEndpoints(r, mapId === 'factory' ? 2.0 : 2.6);
      const lowFloor = getFloorIndex(r.yLow, mapId);
      const highFloor = getFloorIndex(r.yHigh, mapId);
      if (tFloor >= highFloor || ty > gy + 0.6) {
        return { x: ep.highX, z: ep.highZ, stayOnFloor: false, onRamp: true };
      }
      if (tFloor <= lowFloor || ty < gy - 0.6) {
        return { x: ep.lowX, z: ep.lowZ, stayOnFloor: false, onRamp: true };
      }
    }
  }

  // 2. Different floors: route to the best staircase connecting gFloor -> nextFloor
  if (tFloor !== gFloor) {
    const ascending = tFloor > gFloor;
    const nextFloor = (ascending ? gFloor + 1 : gFloor - 1) as 0 | 1 | 2;

    // Ancient Village special case: 1F->2F stairs are inside the 3-story mansion; enter through wide N/S doorways first
    if (mapId === 'ancient_village' && gFloor === 0 && ascending) {
      const mb = VILLAGE_MANSION_BOUNDS;
      const insideMansion =
        gx > mb.minX + 1.5 && gx < mb.maxX - 1.5 && gz > mb.minZ + 1.5 && gz < mb.maxZ - 1.5;
      if (!insideMansion) {
        const southDist = Math.hypot(gx - 0, gz - (mb.maxZ + 2.5));
        const northDist = Math.hypot(gx - 0, gz - (mb.minZ - 2.5));
        if (southDist <= northDist) {
          const atSouthDoor = Math.abs(gx) < 3.4 && gz < mb.maxZ + 3.8 && gz > mb.maxZ - 3.0;
          return {
            x: 0,
            z: atSouthDoor ? mb.maxZ - 4.2 : mb.maxZ + 2.8,
            stayOnFloor: false,
            onRamp: false,
          };
        } else {
          const atNorthDoor = Math.abs(gx) < 3.0 && gz > mb.minZ - 3.8 && gz < mb.minZ + 3.0;
          return {
            x: 0,
            z: atNorthDoor ? mb.minZ + 4.2 : mb.minZ - 2.8,
            stayOnFloor: false,
            onRamp: false,
          };
        }
      }
    }

    const rampMargin = mapId === 'factory' ? 2.0 : 2.4;
    let bestRamp: RampZone | null = null;
    let bestCost = Infinity;
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const rLow = getFloorIndex(r.yLow, mapId);
      const rHigh = getFloorIndex(r.yHigh, mapId);
      const matches = ascending
        ? rLow === gFloor && rHigh === nextFloor
        : rHigh === gFloor && rLow === nextFloor;
      if (!matches) continue;
      const ep = getRampEndpoints(r, rampMargin);
      const startX = ascending ? ep.lowX : ep.highX;
      const startZ = ascending ? ep.lowZ : ep.highZ;
      const endX = ascending ? ep.highX : ep.lowX;
      const endZ = ascending ? ep.highZ : ep.lowZ;
      const cost = Math.hypot(startX - gx, startZ - gz) + Math.hypot(tx - endX, tz - endZ);
      if (cost < bestCost) {
        bestCost = cost;
        bestRamp = r;
      }
    }

    if (bestRamp) {
      const ep = getRampEndpoints(bestRamp, rampMargin);
      const startX = ascending ? ep.lowX : ep.highX;
      const startZ = ascending ? ep.lowZ : ep.highZ;
      const endX = ascending ? ep.highX : ep.lowX;
      const endZ = ascending ? ep.highZ : ep.lowZ;

      const lateralDist =
        bestRamp.axis === 'z' ? Math.abs(gx - bestRamp.x) : Math.abs(gz - bestRamp.z);
      const halfLane = (bestRamp.axis === 'z' ? bestRamp.w : bestRamp.d) * 0.5 - 0.45;
      const distToStart = Math.hypot(startX - gx, startZ - gz);

      // Once aligned at the ramp entrance mouth (or already inside its lane), drive straight through the ramp!
      if (distToStart < 2.6 || (lateralDist <= halfLane && distToStart < 4.5)) {
        return { x: endX, z: endZ, stayOnFloor: false, onRamp: true };
      }

      // On Factory, route cleanly along nav.floor0 / nav.floor1 Dijkstra graph to reach the ramp mouth
      if (mapId === 'factory') {
        const fl: 0 | 1 = gFloor >= 1 ? 1 : 0;
        const nextHub = findNextFactoryNavHub(fl, gx, gz, startX, startZ);
        return { x: nextHub.x, z: nextHub.z, stayOnFloor: fl === 1, onRamp: false };
      }

      return { x: startX, z: startZ, stayOnFloor: gFloor > 0, onRamp: false };
    }
  }

  // 3. Same floor on Factory (both 1F & 2F): route via Dijkstra over nav.floor0 / nav.floor1
  if (mapId === 'factory') {
    const fl: 0 | 1 = gFloor >= 1 ? 1 : 0;
    const nextHub = findNextFactoryNavHub(fl, gx, gz, tx, tz);
    return { x: nextHub.x, z: nextHub.z, stayOnFloor: fl === 1, onRamp: false };
  }

  // 4. Same floor on Ancient Village 2F/3F: stay inside mansion floor decks
  if (mapId === 'ancient_village' && gFloor > 0) {
    return { x: tx, z: tz, stayOnFloor: true, onRamp: false };
  }

  return { x: tx, z: tz, stayOnFloor: false, onRamp: false };
}

/** Pick a random clear navigable waypoint across 1F and (optionally) upper floors for patrolling ghosts */
export function pickRandomNavigablePoint(
  obstacles: Obstacle[],
  rng: () => number,
  radius: number,
  mapId: MapId = 'factory',
  allowUpperFloors = true,
): { x: number; y: number; z: number } {
  if (mapId !== 'ancient_village' && allowUpperFloors && rng() < 0.28) {
    const decks = ELEVATED_DECKS;
    for (let attempt = 0; attempt < 24; attempt++) {
      const dk = decks[Math.floor(rng() * decks.length)];
      if (dk.w < 4.5 || dk.d < 4.5) continue;
      const x = dk.x + (rng() * 2 - 1) * Math.max(0.5, dk.w * 0.5 - 2.0);
      const z = dk.z + (rng() * 2 - 1) * Math.max(0.5, dk.d * 0.5 - 2.0);
      if (isPositionClear(x, z, radius + 0.5, obstacles, dk.y, mapId)) {
        return { x, y: dk.y, z };
      }
    }
  }
  const p = findRandomClearPoint(obstacles, rng, radius, [], mapId);
  return { x: p.x, y: 0, z: p.z };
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

/** Generate obstacles for the chosen map ('factory' or 'ancient_village') */
export function generateMapObstacles(seed: number, mapId: MapId = 'factory'): Obstacle[] {
  if (mapId === 'ancient_village') {
    return generateAncientVillageObstacles(seed);
  }
  return FACTORY_STATIC_OBSTACLES.map((obs) => ({ ...obs }));
}

/**
 * Generate a 2x-expanded 480m x 480m dilapidated Ancient Chinese Village (荒村古宅):
 * - Grand Enterable 3-Story Ancient Mansion (陰宅三層古樓) centered at (0, -54) with 1F/2F/3F chase rooms,
 *   4 interior staircases, and 4 open 3F escape windows players can jump straight out of!
 * - Rich traditional Chinese village architecture across all 4 quadrants: ancestral halls, octagonal pavilions,
 *   brick watchtowers, multi-wing courtyard dwellings, crumbling grey-brick walls, stone archways, ancient trees,
 *   bamboo groves, wells, earth-god shrines, graveyards & wooden ox-carts.
 */
function generateAncientVillageObstacles(_seed: number): Obstacle[] {
  // 由 3D 地圖實際的牆面與物件切面產生，看得到的牆就撞得到
  return villageLayout.obstacles.map(([x, z, w, d], i) => ({
    id: `v_obs_${i}`, x, z, w, d, h: 4.2, kind: 'village_wall' as const, variant: 0, floor: 0 as const,
  }));
}

/** Generate interactive props tailored to the chosen map */
export function generateMapInteractables(_seed: number, mapId: MapId = 'factory'): InteractableProp[] {
  const props: InteractableProp[] = [];
  let idx = 0;

  if (mapId === 'ancient_village') {
    villageLayout.barricades.forEach((b) => {
      const horiz = b.w >= b.d;
      props.push({ id: `prop_${idx++}`, kind: 'barricade', x: b.x, z: b.z, w: b.w, d: b.d, yaw: horiz ? 0 : Math.PI / 2,
        activeTimer: 0, cooldownTimer: 0, stunCharges: 0, floor: 0 });
    });
    villageLayout.braziers.forEach((b, i) => {
      props.push({ id: `prop_${idx++}`, kind: 'brazier', x: b.x, z: b.z, w: 1.5, d: 1.5, yaw: (i * Math.PI) / 4,
        activeTimer: 0, cooldownTimer: 0, stunCharges: 0, floor: 0 });
    });
    villageLayout.gongs.forEach((o, i) => {
      props.push({ id: `prop_${idx++}`, kind: 'ward_gong', x: o.x, z: o.z, w: 1.6, d: 1.2, yaw: (i * Math.PI) / 2,
        activeTimer: 0, cooldownTimer: 0, stunCharges: 0, floor: 0 });
    });

    return props;
  }

  // Factory interactables loaded from factory_collision.json (barricades, braziers, wardGongs)
  factoryCollision.barricades.forEach((b) => {
    const horiz = b.w >= b.d;
    props.push({
      id: `prop_${idx++}`,
      kind: 'barricade',
      x: b.x,
      z: b.z,
      w: b.w,
      d: b.d,
      yaw: horiz ? 0 : Math.PI / 2,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
      floor: (b.floor === 1 ? 1 : 0) as 0 | 1,
    });
  });

  factoryCollision.braziers.forEach((b, i) => {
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
      floor: (b.floor === 1 ? 1 : 0) as 0 | 1,
    });
  });

  factoryCollision.wardGongs.forEach((g, i) => {
    props.push({
      id: `prop_${idx++}`,
      kind: 'ward_gong',
      x: g.x,
      z: g.z,
      w: 1.6,
      d: 1.2,
      yaw: (i * Math.PI) / 2,
      activeTimer: 0,
      cooldownTimer: 0,
      stunCharges: 0,
      floor: (g.floor === 1 ? 1 : 0) as 0 | 1,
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

/** Push circle (rx, rz, radius) out of a single AABB centered at (bx, bz) with size (bw, bd) */
function pushCircleOutOfBox(
  rx: number,
  rz: number,
  radius: number,
  bx: number,
  bz: number,
  bw: number,
  bd: number,
): Point2D {
  const halfW = bw * 0.5;
  const halfD = bd * 0.5;
  const closestX = Math.max(bx - halfW, Math.min(rx, bx + halfW));
  const closestZ = Math.max(bz - halfD, Math.min(rz, bz + halfD));
  const dx = rx - closestX;
  const dz = rz - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x: rx, z: rz };

  if (distSq > 1e-6) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return { x: rx + (dx / dist) * push, z: rz + (dz / dist) * push };
  }
  const penLeft = Math.abs(rx - (bx - halfW));
  const penRight = Math.abs(bx + halfW - rx);
  const penTop = Math.abs(rz - (bz - halfD));
  const penBottom = Math.abs(bz + halfD - rz);
  const minPen = Math.min(penLeft, penRight, penTop, penBottom);
  if (minPen === penLeft) return { x: bx - halfW - radius - 0.04, z: rz };
  if (minPen === penRight) return { x: bx + halfW + radius + 0.04, z: rz };
  if (minPen === penTop) return { x: rx, z: bz - halfD - radius - 0.04 };
  return { x: rx, z: bz + halfD + radius + 0.04 };
}

/** Resolve circle-vs-AABB, staircase side-rail/underside containment, and outer boundary collisions */
export function resolveCircleObstacles(
  x: number,
  z: number,
  radius: number,
  obstacles: Obstacle[],
  ignoreObstacles = false,
  entityY = 0,
  mapId: MapId = 'factory',
): Point2D {
  let rx = x;
  let rz = z;
  const maxPos = getPlayableHalf(mapId) - radius;
  const myFloor = getFloorIndex(entityY, mapId);
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;

  if (!ignoreObstacles) {
    for (let pass = 0; pass < 2; pass++) {
      // 1. Static & dynamic obstacles on the matching floor
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        const obsFloor = obs.floor ?? 0;
        // Skip obstacles strictly on a different floor (unless tall factory atrium column extending upward)
        const tallFactoryCol =
          mapId === 'factory' && obsFloor === 0 && myFloor === 1 && obs.h > FLOOR_2_Y + 0.8;
        if (obsFloor !== myFloor && !tallFactoryCol) {
          continue;
        }
        const pushed = pushCircleOutOfBox(rx, rz, radius, obs.x, obs.z, obs.w, obs.d);
        rx = pushed.x;
        rz = pushed.z;
      }

      // 2. Staircase / Ramp side-guardrails & low-headroom underside blocker
      //    (keeps tall open underside t >= 0.44 fully walkable while blocking cramped wedge t ∈ [0.20, 0.42])
      const railThick = 0.24;
      for (let i = 0; i < ramps.length; i++) {
        const r = ramps[i];
        if (entityY < r.yLow - 0.4 || entityY > r.yHigh + 1.5) continue;
        const onLowerFloor = entityY < r.yLow + 1.25;
        const strictlyUnderneath = entityY < r.yLow + 0.42;

        if (r.axis === 'z') {
          const leftRailX = r.x - r.w * 0.5 - railThick * 0.5;
          const rightRailX = r.x + r.w * 0.5 + railThick * 0.5;
          const railLen = onLowerFloor ? Math.max(0.4, r.d * 0.42) : r.d - 0.25;
          const railCenterZ = onLowerFloor
            ? r.z - r.dir * (r.d * 0.5 - railLen * 0.5)
            : r.z;
          let p = pushCircleOutOfBox(rx, rz, radius, leftRailX, railCenterZ, railThick, railLen);
          p = pushCircleOutOfBox(p.x, p.z, radius, rightRailX, railCenterZ, railThick, railLen);
          if (strictlyUnderneath) {
            // Low-headroom underside wedge (t ∈ [0.20, 0.42]): blocks entities walking from tall side into low wedge
            const wedgeLen = r.d * 0.22;
            const wedgeCenterZ = r.z + r.dir * (r.d * (0.31 - 0.5));
            p = pushCircleOutOfBox(p.x, p.z, radius, r.x, wedgeCenterZ, r.w, wedgeLen);
          }
          rx = p.x;
          rz = p.z;
        } else {
          const northRailZ = r.z - r.d * 0.5 - railThick * 0.5;
          const southRailZ = r.z + r.d * 0.5 + railThick * 0.5;
          const railLen = onLowerFloor ? Math.max(0.4, r.w * 0.42) : r.w - 0.25;
          const railCenterX = onLowerFloor
            ? r.x - r.dir * (r.w * 0.5 - railLen * 0.5)
            : r.x;
          let p = pushCircleOutOfBox(rx, rz, radius, railCenterX, northRailZ, railLen, railThick);
          p = pushCircleOutOfBox(p.x, p.z, radius, railCenterX, southRailZ, railLen, railThick);
          if (strictlyUnderneath) {
            const wedgeLen = r.w * 0.22;
            const wedgeCenterX = r.x + r.dir * (r.w * (0.31 - 0.5));
            p = pushCircleOutOfBox(p.x, p.z, radius, wedgeCenterX, r.z, wedgeLen, r.d);
          }
          rx = p.x;
          rz = p.z;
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
  mapId: MapId = 'factory',
): boolean {
  const maxPos = getPlayableHalf(mapId) - radius;
  if (Math.abs(x) > maxPos || Math.abs(z) > maxPos) return false;
  const myFloor = getFloorIndex(entityY, mapId);
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const obsFloor = obs.floor ?? 0;
    const tallFactoryCol =
      mapId === 'factory' && obsFloor === 0 && myFloor === 1 && obs.h > FLOOR_2_Y + 0.8;
    if (obsFloor !== myFloor && !tallFactoryCol) {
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
  mapId: MapId = 'factory',
  boundsPolygon?: ReadonlyArray<Point2D>,
): Point2D {
  if (!boundsPolygon && mapId === 'ancient_village') boundsPolygon = villageLayout.boundary;
  const bound = getPlayableHalf(mapId) - radius - 2.5;
  let minX = -bound;
  let maxX = bound;
  let minZ = -bound;
  let maxZ = bound;
  if (boundsPolygon && boundsPolygon.length >= 3) {
    minX = Infinity;
    maxX = -Infinity;
    minZ = Infinity;
    maxZ = -Infinity;
    for (let i = 0; i < boundsPolygon.length; i++) {
      const p = boundsPolygon[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
  }
  const hasPolygon = Boolean(boundsPolygon && boundsPolygon.length >= 3);
  const samplePoint = (): Point2D => ({
    x: minX + rng() * (maxX - minX),
    z: minZ + rng() * (maxZ - minZ),
  });

  for (let attempt = 0; attempt < 260; attempt++) {
    const { x, z } = samplePoint();
    if (hasPolygon && !isPointInPolygon(x, z, boundsPolygon!)) continue;
    if (mapId === 'ancient_village' && getVillageGroundHeight(x, z) < -0.2) continue;
    if (!isPositionClear(x, z, radius + 0.5, obstacles, 0, mapId)) continue;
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
    const { x, z } = samplePoint();
    if (hasPolygon && !isPointInPolygon(x, z, boundsPolygon!)) continue;
    if (!isPositionClear(x, z, radius + 0.4, obstacles, 0, mapId)) continue;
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
  if (hasPolygon) {
    for (let attempt = 0; attempt < 120; attempt++) {
      const { x, z } = samplePoint();
      if (!isPointInPolygon(x, z, boundsPolygon!)) continue;
      if (isPositionClear(x, z, radius + 0.4, obstacles, 0, mapId)) {
        return { x, z };
      }
    }
    const spawn = getPlayerSpawnZones(mapId)[0];
    if (spawn && isPointInPolygon(spawn.x, spawn.z, boundsPolygon!)) {
      return { x: spawn.x, z: spawn.z };
    }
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

/** Returns true if straight line from (x1,z1) to (x2,z2) is not blocked by any tall obstacle on that floor */
export function hasLineOfSight(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  obstacles: Obstacle[],
  floor: 0 | 1 | 2 = 0,
  mapId: MapId = 'factory',
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    // Waist-high guardrails do not block visual line-of-sight
    if (obs.h <= 1.4 || obs.kind === 'factory_rail' || obs.kind === 'rail') continue;
    const obsFloor = obs.floor ?? 0;
    const tallFactoryCol =
      mapId === 'factory' && obsFloor === 0 && floor === 1 && obs.h > FLOOR_2_Y + 0.8;
    if (obsFloor !== floor && !tallFactoryCol) {
      continue;
    }
    if (segmentIntersectsAABB(x1, z1, x2, z2, obs)) {
      return false;
    }
  }
  return true;
}

interface ReachabilityGrid {
  cellSize: number;
  halfExtent: number;
  cols: number;
  floors: number;
  visited: Uint8Array;
}

/**
 * Multi-floor BFS flood-fill from PLAYER_SPAWN_ZONES[0] across walkable 1F ground, ramps, and 2F/3F decks.
 * Guarantees every point marked visited is physically reachable on foot by a normal human player (never on a roof or sealed behind obstacles).
 */
function computeReachableFloorGrid(obstacles: Obstacle[], mapId: MapId): ReachabilityGrid {
  const cellSize = mapId === 'factory' ? 2.0 : 3.0;
  const playableHalf = getPlayableHalf(mapId);
  const halfExtent = Math.ceil(playableHalf / cellSize) * cellSize;
  const cols = Math.round((halfExtent * 2) / cellSize) + 1;
  const floors = mapId === 'ancient_village' ? 3 : 2;
  const layerSize = cols * cols;
  const visited = new Uint8Array(floors * layerSize);
  const walkRadius = PLAYER_RADIUS + 0.05;

  const toGrid = (v: number) => Math.max(0, Math.min(cols - 1, Math.round((v + halfExtent) / cellSize)));
  const toWorld = (i: number) => i * cellSize - halfExtent;
  const idxOf = (fl: number, gx: number, gz: number) => fl * layerSize + gz * cols + gx;

  const isCellWalkable = (fl: 0 | 1 | 2, wx: number, wz: number): boolean => {
    if (Math.abs(wx) > playableHalf - 1.5 || Math.abs(wz) > playableHalf - 1.5) return false;
    const y = getFloorSurfaceY(fl, mapId);
    if (fl > 0 && !isPointOnAnyDeck(wx, wz, mapId, y)) return false;
    return isPositionClear(wx, wz, walkRadius, obstacles, y, mapId);
  };

  const canStepBetween = (fl: 0 | 1 | 2, x1: number, z1: number, x2: number, z2: number): boolean => {
    const y = getFloorSurfaceY(fl, mapId);
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    if (fl > 0 && !isPointOnAnyDeck(mx, mz, mapId, y)) return false;
    return isPositionClear(mx, mz, walkRadius * 0.85, obstacles, y, mapId);
  };

  const queue: number[] = [];
  const enqueue = (fl: 0 | 1 | 2, gx: number, gz: number) => {
    const id = idxOf(fl, gx, gz);
    if (visited[id]) return;
    const wx = toWorld(gx);
    const wz = toWorld(gz);
    if (!isCellWalkable(fl, wx, wz)) return;
    visited[id] = 1;
    queue.push(id);
  };

  const spawn = getPlayerSpawnZones(mapId)[0];
  enqueue(0, toGrid(spawn.x), toGrid(spawn.z));

  // Precompute ramp portal connections between floors
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  const rampPortals = ramps.map((r) => {
    const ep = getRampEndpoints(r, mapId === 'factory' ? 2.0 : 2.2);
    return {
      lowFloor: getFloorIndex(r.yLow, mapId),
      highFloor: getFloorIndex(r.yHigh, mapId),
      lowGx: toGrid(ep.lowX),
      lowGz: toGrid(ep.lowZ),
      highGx: toGrid(ep.highX),
      highGz: toGrid(ep.highZ),
    };
  });

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let head = 0;
  while (head < queue.length) {
    const id = queue[head++];
    const fl = Math.floor(id / layerSize) as 0 | 1 | 2;
    const rem = id % layerSize;
    const gz = Math.floor(rem / cols);
    const gx = rem % cols;
    const wx = toWorld(gx);
    const wz = toWorld(gz);

    for (let d = 0; d < 4; d++) {
      const ngx = gx + dirs[d][0];
      const ngz = gz + dirs[d][1];
      if (ngx < 0 || ngx >= cols || ngz < 0 || ngz >= cols) continue;
      const nid = idxOf(fl, ngx, ngz);
      if (visited[nid]) continue;
      const nwx = toWorld(ngx);
      const nwz = toWorld(ngz);
      if (isCellWalkable(fl, nwx, nwz) && canStepBetween(fl, wx, wz, nwx, nwz)) {
        visited[nid] = 1;
        queue.push(nid);
      }
    }

    // Traverse staircases when reaching a ramp mouth
    for (let i = 0; i < rampPortals.length; i++) {
      const rp = rampPortals[i];
      if (fl === rp.lowFloor && Math.abs(gx - rp.lowGx) <= 1 && Math.abs(gz - rp.lowGz) <= 1) {
        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const tx = rp.highGx + ox;
            const tz = rp.highGz + oz;
            if (tx >= 0 && tx < cols && tz >= 0 && tz < cols) {
              enqueue(rp.highFloor, tx, tz);
            }
          }
        }
      } else if (fl === rp.highFloor && Math.abs(gx - rp.highGx) <= 1 && Math.abs(gz - rp.highGz) <= 1) {
        for (let ox = -1; ox <= 1; ox++) {
          for (let oz = -1; oz <= 1; oz++) {
            const tx = rp.lowGx + ox;
            const tz = rp.lowGz + oz;
            if (tx >= 0 && tx < cols && tz >= 0 && tz < cols) {
              enqueue(rp.lowFloor, tx, tz);
            }
          }
        }
      }
    }
  }

  return { cellSize, halfExtent, cols, floors, visited };
}

function isGridSpotReachable(grid: ReachabilityGrid, x: number, z: number, floor: 0 | 1 | 2): boolean {
  if (floor < 0 || floor >= grid.floors) return false;
  const gx = Math.max(0, Math.min(grid.cols - 1, Math.round((x + grid.halfExtent) / grid.cellSize)));
  const gz = Math.max(0, Math.min(grid.cols - 1, Math.round((z + grid.halfExtent) / grid.cellSize)));
  const layerSize = grid.cols * grid.cols;
  // Require the cell itself (or immediately adjacent valid cell within half a cell) to be reachable
  if (grid.visited[floor * layerSize + gz * grid.cols + gx] === 1) return true;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oz = -1; oz <= 1; oz++) {
      const nx = gx + ox;
      const nz = gz + oz;
      if (nx < 0 || nx >= grid.cols || nz < 0 || nz >= grid.cols) continue;
      if (grid.visited[floor * layerSize + nz * grid.cols + nx] === 1) {
        const wx = nx * grid.cellSize - grid.halfExtent;
        const wz = nz * grid.cellSize - grid.halfExtent;
        if (Math.hypot(wx - x, wz - z) <= grid.cellSize * 0.9) return true;
      }
    }
  }
  return false;
}

/** Validate that a Malice Breach location is strictly walkable, clear of roofs/obstacles/ramps, and reachable on foot */
export function isBreachLocationReachable(
  x: number,
  y: number,
  z: number,
  floor: 0 | 1 | 2,
  obstacles: Obstacle[],
  mapId: MapId = 'factory',
  cachedGrid?: ReachabilityGrid,
): boolean {
  const expectedY = getFloorSurfaceY(floor, mapId);
  if (Math.abs(y - expectedY) > 0.05) return false;

  // Never allow a breach at or near ceiling/roof height
  const maxAllowedY = mapId === 'ancient_village' ? VILLAGE_MANSION_ROOF_Y - 3.0 : CEILING_Y - 3.0;
  if (y >= maxAllowedY) return false;

  const playableHalf = getPlayableHalf(mapId);
  if (Math.abs(x) > playableHalf - 3.0 || Math.abs(z) > playableHalf - 3.0) return false;

  // Elevated breaches must sit firmly inside a walkable elevated floor deck (with edge margin)
  if (floor > 0) {
    const edgePad = 1.2;
    if (
      !isPointOnAnyDeck(x, z, mapId, expectedY) ||
      !isPointOnAnyDeck(x + edgePad, z, mapId, expectedY) ||
      !isPointOnAnyDeck(x - edgePad, z, mapId, expectedY) ||
      !isPointOnAnyDeck(x, z + edgePad, mapId, expectedY) ||
      !isPointOnAnyDeck(x, z - edgePad, mapId, expectedY)
    ) {
      return false;
    }
  }

  // Must never overlap any staircase / ramp footprint
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (Math.abs(x - r.x) < r.w * 0.5 + 2.2 && Math.abs(z - r.z) < r.d * 0.5 + 2.2) {
      return false;
    }
  }

  // Generous clearance from all obstacles on this floor (and pitched-roof overhangs in ancient_village)
  const clearanceRadius = mapId === 'factory' ? 0.55 : 1.5;
  if (!isPositionClear(x, z, clearanceRadius, obstacles, expectedY, mapId)) return false;
  if (mapId === 'ancient_village' && floor === 0) {
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if ((obs.floor ?? 0) !== 0) continue;
      if (
        obs.kind === 'village_house' ||
        obs.kind === 'ancestral_hall' ||
        obs.kind === 'pavilion' ||
        obs.kind === 'watchtower'
      ) {
        if (Math.abs(x - obs.x) < obs.w * 0.5 + 2.2 && Math.abs(z - obs.z) < obs.d * 0.5 + 2.2) {
          return false;
        }
      }
    }
  }

  const grid = cachedGrid ?? computeReachableFloorGrid(obstacles, mapId);
  return isGridSpotReachable(grid, x, z, floor);
}

/**
 * Generate randomized Malice Breaches (惡念缺口) matched 1:1 to total ghost count (min 3).
 * Every single breach is strictly verified via multi-floor BFS reachability from player spawn so it can NEVER
 * spawn on a roof, floating in midair, inside obstacles, or in any unreachable area.
 */
export function generateMaliceBreaches(
  seed: number,
  mapId: MapId,
  count: number,
  obstacles: Obstacle[],
): MaliceBreach[] {
  const rng = createRng(seed ^ 0x7b3e91);
  const total = Math.max(3, count);
  const breaches: MaliceBreach[] = [];
  const reachGrid = computeReachableFloorGrid(obstacles, mapId);
  const spawnList = getPlayerSpawnZones(mapId);
  const avoid: Array<{ x: number; z: number; minDist: number }> = [
    { x: 0, z: 0, minDist: 22 }, // Keep central plaza escape rift clean
    ...spawnList.slice(0, 4).map((s) => ({ x: s.x, z: s.z, minDist: 16 })),
  ];

  // Curated elevated candidate spots (strictly on walkable 2F/3F floor decks, NEVER on roofs!)
  const elevatedPool: Array<{ x: number; y: number; z: number; floor: 0 | 1 | 2 }> =
    mapId === 'ancient_village'
      ? []
      : factoryCollision.breachElevated.map((b) => ({
          x: b.x,
          y: b.y,
          z: b.z,
          floor: (b.floor === 1 ? 1 : 0) as 0 | 1 | 2,
        }));

  // Shuffle elevated pool deterministically
  for (let i = elevatedPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [elevatedPool[i], elevatedPool[j]] = [elevatedPool[j], elevatedPool[i]];
  }

  const minSpacing = mapId === 'ancient_village' ? 38 : 26;
  // Place 1-2 breaches on elevated walkable floors (when count >= 3) so players explore multi-level architecture
  const elevatedQuota = Math.min(elevatedPool.length, total >= 5 ? 2 : 1);
  let placedElevated = 0;
  const usedElevated = new Set<number>();

  for (let i = 0; i < elevatedPool.length && placedElevated < elevatedQuota && breaches.length < total; i++) {
    const cand = elevatedPool[i];
    if (!isBreachLocationReachable(cand.x, cand.y, cand.z, cand.floor, obstacles, mapId, reachGrid)) {
      continue;
    }
    const tooClose = avoid.some((ap) => Math.hypot(cand.x - ap.x, cand.z - ap.z) < ap.minDist * 0.75);
    if (tooClose) continue;
    breaches.push({
      id: `breach_${breaches.length}`,
      x: cand.x,
      y: cand.y,
      z: cand.z,
      floor: cand.floor,
      sealed: false,
      sealedBy: null,
      sealedByName: null,
      fragmentIndex: breaches.length,
    });
    avoid.push({ x: cand.x, z: cand.z, minDist: minSpacing * 0.75 });
    usedElevated.add(i);
    placedElevated++;
  }

  // For Factory, fill remaining breaches from factory_collision.json breachGround (and leftover breachElevated if needed)
  if (mapId === 'factory') {
    const groundPool = factoryCollision.breachGround.map((b) => ({
      x: b.x,
      y: b.y,
      z: b.z,
      floor: (b.floor === 1 ? 1 : 0) as 0 | 1 | 2,
    }));
    for (let i = groundPool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [groundPool[i], groundPool[j]] = [groundPool[j], groundPool[i]];
    }
    for (const cand of groundPool) {
      if (breaches.length >= total) break;
      if (!isBreachLocationReachable(cand.x, cand.y, cand.z, cand.floor, obstacles, mapId, reachGrid)) {
        continue;
      }
      breaches.push({
        id: `breach_${breaches.length}`,
        x: cand.x,
        y: cand.y,
        z: cand.z,
        floor: cand.floor,
        sealed: false,
        sealedBy: null,
        sealedByName: null,
        fragmentIndex: breaches.length,
      });
      avoid.push({ x: cand.x, z: cand.z, minDist: minSpacing * 0.75 });
    }
    // If more breaches are requested than breachGround + initial elevatedQuota, use remaining elevated spots
    for (let i = 0; i < elevatedPool.length && breaches.length < total; i++) {
      if (usedElevated.has(i)) continue;
      const cand = elevatedPool[i];
      if (!isBreachLocationReachable(cand.x, cand.y, cand.z, cand.floor, obstacles, mapId, reachGrid)) {
        continue;
      }
      breaches.push({
        id: `breach_${breaches.length}`,
        x: cand.x,
        y: cand.y,
        z: cand.z,
        floor: cand.floor,
        sealed: false,
        sealedBy: null,
        sealedByName: null,
        fragmentIndex: breaches.length,
      });
      avoid.push({ x: cand.x, z: cand.z, minDist: minSpacing * 0.75 });
    }
  }

  // Place remaining breaches randomly across strictly reachable 1F coordinates (excluding ramps & overhead roof overhangs)
  while (breaches.length < total) {
    let chosen: Point2D | null = null;
    for (let attempt = 0; attempt < 80; attempt++) {
      const pos = findRandomClearPoint(obstacles, rng, 1.5, avoid, mapId);
      const rx = Math.round(pos.x * 10) / 10;
      const rz = Math.round(pos.z * 10) / 10;
      if (!isBreachLocationReachable(rx, 0, rz, 0, obstacles, mapId, reachGrid)) continue;
      chosen = { x: rx, z: rz };
      break;
    }
    if (!chosen) {
      // Relax spacing slightly while STILL strictly enforcing BFS reachability & clearance
      for (let attempt = 0; attempt < 80; attempt++) {
        const relaxedAvoid = avoid.map((a) => ({ ...a, minDist: a.minDist * 0.45 }));
        const pos = findRandomClearPoint(obstacles, rng, 1.5, relaxedAvoid, mapId);
        const rx = Math.round(pos.x * 10) / 10;
        const rz = Math.round(pos.z * 10) / 10;
        if (!isBreachLocationReachable(rx, 0, rz, 0, obstacles, mapId, reachGrid)) continue;
        chosen = { x: rx, z: rz };
        break;
      }
    }
    const finalPos = chosen ?? { x: spawnList[0].x, z: spawnList[0].z };
    breaches.push({
      id: `breach_${breaches.length}`,
      x: finalPos.x,
      y: 0,
      z: finalPos.z,
      floor: 0,
      sealed: false,
      sealedBy: null,
      sealedByName: null,
      fragmentIndex: breaches.length,
    });
    avoid.push({ x: finalPos.x, z: finalPos.z, minDist: minSpacing });
  }

  return breaches;
}
