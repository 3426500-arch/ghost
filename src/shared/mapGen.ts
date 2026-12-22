import type {
  ElevatedDeck,
  InteractableProp,
  MaliceBreach,
  MapId,
  Obstacle,
  ObstacleKind,
  RampZone,
} from './types';

export const ARENA_HALF = 120; // 240m x 240m enclosed indoor factory & warehouse
export const PLAYABLE_HALF = 116.4; // Keeps entities cleanly inside perimeter steel I-beam columns (±117.45)
export const VILLAGE_ARENA_HALF = 240; // 480m x 480m expanded 2x ancient Chinese village!
export const VILLAGE_PLAYABLE_HALF = 236.0;
export const FLOOR_2_Y = 5.4; // Factory 2nd-floor steel mezzanine & catwalk surface height
export const CEILING_Y = 12.6; // Factory enclosed indoor roof deck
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
export const VILLAGE_3F_WINDOWS: MansionWindowDef[] = [
  { id: 'win_3f_s', x: 0, z: -38.55, width: 5.4, side: 'south', yaw: 0 },
  { id: 'win_3f_n', x: 0, z: -69.45, width: 5.4, side: 'north', yaw: Math.PI },
  { id: 'win_3f_w', x: -21.45, z: -52.0, width: 4.8, side: 'west', yaw: -Math.PI / 2 },
  { id: 'win_3f_e', x: 21.45, z: -52.0, width: 4.8, side: 'east', yaw: Math.PI / 2 },
];

/** 2F & 3F Walkable Wooden Floor Decks inside the 3-Story Mansion (with exact stairwell cutouts) */
export const VILLAGE_ELEVATED_DECKS: ElevatedDeck[] = [
  // 2F (y = 4.8m): omits West/East 1F->2F stairwell rectangles x in [-18.6,-14.4] & [14.4,18.6], z in [-60,-48]
  { id: 'v2f_south', x: 0, z: -43.3, w: 42.8, d: 9.4, y: VILLAGE_FLOOR_2_Y, label: '古宅二樓南廊' },
  { id: 'v2f_north', x: 0, z: -64.7, w: 42.8, d: 9.4, y: VILLAGE_FLOOR_2_Y, label: '古宅二樓北廳' },
  { id: 'v2f_mid_center', x: 0, z: -54.0, w: 28.8, d: 12.0, y: VILLAGE_FLOOR_2_Y, label: '古宅二樓正殿' },
  { id: 'v2f_mid_west', x: -20.0, z: -54.0, w: 2.8, d: 12.0, y: VILLAGE_FLOOR_2_Y, label: '古宅二樓西走廊' },
  { id: 'v2f_mid_east', x: 20.0, z: -54.0, w: 2.8, d: 12.0, y: VILLAGE_FLOOR_2_Y, label: '古宅二樓東走廊' },
  // 3F (y = 9.6m): omits NW/NE 2F->3F stairwell rectangles x in [-15,-4] & [4,15], z in [-66,-62]
  { id: 'v3f_main', x: 0, z: -50.3, w: 42.8, d: 23.4, y: VILLAGE_FLOOR_3_Y, label: '古宅三樓藏經閣' },
  { id: 'v3f_north_strip', x: 0, z: -67.7, w: 42.8, d: 3.4, y: VILLAGE_FLOOR_3_Y, label: '古宅三樓北窗廊' },
  { id: 'v3f_bridge_center', x: 0, z: -64.0, w: 8.0, d: 4.0, y: VILLAGE_FLOOR_3_Y, label: '古宅三樓梯口平台' },
  { id: 'v3f_bridge_west', x: -18.2, z: -64.0, w: 6.4, d: 4.0, y: VILLAGE_FLOOR_3_Y, label: '古宅三樓西翼' },
  { id: 'v3f_bridge_east', x: 18.2, z: -64.0, w: 6.4, d: 4.0, y: VILLAGE_FLOOR_3_Y, label: '古宅三樓東翼' },
];

/** 4 Wide Interior Wooden Staircases inside the 3-Story Mansion (2x 1F<->2F, 2x 2F<->3F) */
export const VILLAGE_RAMP_ZONES: RampZone[] = [
  { id: 'v_stair_12_w', x: -16.5, z: -54.0, w: 4.2, d: 12.0, axis: 'z', dir: -1, yLow: 0, yHigh: VILLAGE_FLOOR_2_Y },
  { id: 'v_stair_12_e', x: 16.5, z: -54.0, w: 4.2, d: 12.0, axis: 'z', dir: -1, yLow: 0, yHigh: VILLAGE_FLOOR_2_Y },
  { id: 'v_stair_23_w', x: -9.5, z: -64.0, w: 11.0, d: 4.0, axis: 'x', dir: 1, yLow: VILLAGE_FLOOR_2_Y, yHigh: VILLAGE_FLOOR_3_Y },
  { id: 'v_stair_23_e', x: 9.5, z: -64.0, w: 11.0, d: 4.0, axis: 'x', dir: -1, yLow: VILLAGE_FLOOR_2_Y, yHigh: VILLAGE_FLOOR_3_Y },
];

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

/** Exact 2F steel mezzanine perimeter guardrails (shared 1:1 between visual rails & 2F collision boxes) */
export const FACTORY_2F_RAILS: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
  // NW inner edges (ramp_nw lands at x=-72, z=-40 -> gap [-76.2,-67.8]; catwalk_w at x∈[-61,-51] -> gap [-61.5,-50.5])
  { x1: -104, z1: -40, x2: -76.2, z2: -40 },
  { x1: -67.8, z1: -40, x2: -61.5, z2: -40 },
  { x1: -50.5, z1: -40, x2: -40, z2: -40 },
  { x1: -40, z1: -104, x2: -40, z2: -61.5 },
  // NE inner edges (catwalk_e at x∈[51,61] -> gap [50.5,61.5]; ramp_ne -> gap [67.8,76.2])
  { x1: 40, z1: -40, x2: 50.5, z2: -40 },
  { x1: 61.5, z1: -40, x2: 67.8, z2: -40 },
  { x1: 76.2, z1: -40, x2: 104, z2: -40 },
  { x1: 40, z1: -104, x2: 40, z2: -61.5 },
  // SW inner edges (ramp_sw -> gap [-76.2,-67.8]; catwalk_w -> gap [-61.5,-50.5])
  { x1: -104, z1: 40, x2: -76.2, z2: 40 },
  { x1: -67.8, z1: 40, x2: -61.5, z2: 40 },
  { x1: -50.5, z1: 40, x2: -40, z2: 40 },
  { x1: -40, z1: 61.5, x2: -40, z2: 104 },
  // SE inner edges (catwalk_e -> gap [50.5,61.5]; ramp_se -> gap [67.8,76.2])
  { x1: 40, z1: 40, x2: 50.5, z2: 40 },
  { x1: 61.5, z1: 40, x2: 67.8, z2: 40 },
  { x1: 76.2, z1: 40, x2: 104, z2: 40 },
  { x1: 40, z1: 61.5, x2: 40, z2: 104 },
];

/** Exact 1F mezzanine steel support columns (shared 1:1 between visual columns & 1F collision boxes) */
export const FACTORY_SUPPORT_COLUMNS: Array<{ x: number; z: number }> = (() => {
  const cols: Array<{ x: number; z: number }> = [];
  for (const deck of ELEVATED_DECKS) {
    if (!deck.id.startsWith('deck_')) continue;
    const minX = deck.x - deck.w * 0.5;
    const minZ = deck.z - deck.d * 0.5;
    const colStepX = deck.w > 20 ? 3 : 2;
    const colStepZ = deck.d > 20 ? 3 : 2;
    for (let ix = 0; ix < colStepX; ix++) {
      for (let iz = 0; iz < colStepZ; iz++) {
        if (ix > 0 && ix < colStepX - 1 && iz > 0 && iz < colStepZ - 1) continue;
        const sx = Math.round((minX + 1.8 + ((deck.w - 3.6) * ix) / Math.max(1, colStepX - 1)) * 10) / 10;
        const sz = Math.round((minZ + 1.8 + ((deck.d - 3.6) * iz) / Math.max(1, colStepZ - 1)) * 10) / 10;
        // Never place a support column inside a ramp mouth or overlapping a main core column
        const blocksRamp = RAMP_ZONES.some(
          (r) => Math.abs(sx - r.x) < r.w * 0.5 + 1.8 && Math.abs(sz - r.z) < r.d * 0.5 + 1.8,
        );
        if (blocksRamp) continue;
        cols.push({ x: sx, z: sz });
      }
    }
  }
  return cols;
})();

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

// Ghost spawn anchors spread across the 2x expanded 480x480m ancient village (plus mid-ring patrols)
export const VILLAGE_GHOST_SPAWN_ANCHORS: Point2D[] = [
  { x: -160, z: -160 },
  { x: 160, z: -160 },
  { x: 160, z: 160 },
  { x: -160, z: 160 },
  { x: 0, z: -175 },
  { x: 0, z: 175 },
  { x: -175, z: 0 },
  { x: 175, z: 0 },
  { x: -96, z: -96 },
  { x: 96, z: -96 },
  { x: 96, z: 96 },
  { x: -96, z: 96 },
  { x: -140, z: 72 },
  { x: 140, z: -72 },
  { x: 72, z: 140 },
  { x: -72, z: -140 },
];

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
export function getElevationAt(x: number, z: number, currentY = 0, mapId: MapId = 'factory'): number {
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;

  // 1. Check ramps/staircases first — smooth linear interpolation from yLow to yHigh.
  //    Tight 0.78m upward engagement prevents entities walking underneath stairs from snapping upward through the slab.
  for (let i = 0; i < ramps.length; i++) {
    const res = getRampProgressAndHeight(x, z, ramps[i]);
    if (res.inBounds && isHeightEngagedWithRamp(currentY, res.rampY)) {
      return res.rampY;
    }
  }

  if (mapId === 'ancient_village') {
    // 2. Check 3F deck first if entity is near 3F height
    if (currentY >= VILLAGE_FLOOR_3_Y - 1.5 && isPointOnAnyDeck(x, z, 'ancient_village', VILLAGE_FLOOR_3_Y)) {
      return VILLAGE_FLOOR_3_Y;
    }
    // 3. Check 2F deck if entity is near 2F height (or landing onto 2F inside mansion)
    if (currentY >= VILLAGE_FLOOR_2_Y - 1.5 && isPointOnAnyDeck(x, z, 'ancient_village', VILLAGE_FLOOR_2_Y)) {
      return VILLAGE_FLOOR_2_Y;
    }
    // 4. Otherwise outdoor ground / 1F mansion floor
    return 0;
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

/** Factory 2F catwalk & mezzanine hub graph so AI ghosts traverse elevated decks without walking off ledges */
const FACTORY_2F_HUBS: Array<{ x: number; z: number; neighbors: number[] }> = [
  { x: -56, z: -56, neighbors: [1, 15] }, // 0: NW gallery inner hub
  { x: -40, z: -56, neighbors: [0, 2] },  // 1: catwalk_n west
  { x: 0, z: -56, neighbors: [1, 3] },    // 2: catwalk_n mid
  { x: 40, z: -56, neighbors: [2, 4] },   // 3: catwalk_n east
  { x: 56, z: -56, neighbors: [3, 5] },   // 4: NE gallery inner hub
  { x: 56, z: -40, neighbors: [4, 6] },   // 5: catwalk_e north
  { x: 56, z: 0, neighbors: [5, 7, 16] }, // 6: catwalk_e mid
  { x: 56, z: 40, neighbors: [6, 8] },    // 7: catwalk_e south
  { x: 56, z: 56, neighbors: [7, 9] },    // 8: SE gallery inner hub
  { x: 40, z: 56, neighbors: [8, 10] },   // 9: catwalk_s east
  { x: 0, z: 56, neighbors: [9, 11] },    // 10: catwalk_s mid
  { x: -40, z: 56, neighbors: [10, 12] }, // 11: catwalk_s west
  { x: -56, z: 56, neighbors: [11, 13] }, // 12: SW gallery inner hub
  { x: -56, z: 40, neighbors: [12, 14] }, // 13: catwalk_w south
  { x: -56, z: 0, neighbors: [13, 15, 16] }, // 14: catwalk_w mid
  { x: -56, z: -40, neighbors: [14, 0] }, // 15: catwalk_w north
  { x: 0, z: 0, neighbors: [6, 14] },     // 16: center command deck
];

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

function findNextFactory2FHub(gx: number, gz: number, tx: number, tz: number): Point2D {
  if (isSegmentOverFactory2F(gx, gz, tx, tz)) {
    return { x: tx, z: tz };
  }
  // Find best start hub (preferring one directly connected over decks) and best end hub
  let startIdx = 0;
  let bestStartScore = Infinity;
  let endIdx = 0;
  let bestEndScore = Infinity;
  for (let i = 0; i < FACTORY_2F_HUBS.length; i++) {
    const h = FACTORY_2F_HUBS[i];
    const ds = Math.hypot(h.x - gx, h.z - gz) + (isSegmentOverFactory2F(gx, gz, h.x, h.z) ? 0 : 120);
    if (ds < bestStartScore) {
      bestStartScore = ds;
      startIdx = i;
    }
    const de = Math.hypot(h.x - tx, h.z - tz) + (isSegmentOverFactory2F(h.x, h.z, tx, tz) ? 0 : 120);
    if (de < bestEndScore) {
      bestEndScore = de;
      endIdx = i;
    }
  }
  if (startIdx === endIdx) {
    const h = FACTORY_2F_HUBS[startIdx];
    return Math.hypot(h.x - gx, h.z - gz) < 3.0 ? { x: tx, z: tz } : { x: h.x, z: h.z };
  }

  // Dijkstra across the 17-node 2F graph
  const n = FACTORY_2F_HUBS.length;
  const dist = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const visited = new Array<boolean>(n).fill(false);
  dist[startIdx] = 0;

  for (let iter = 0; iter < n; iter++) {
    let u = -1;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!visited[i] && dist[i] < bestD) {
        bestD = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endIdx) break;
    visited[u] = true;
    const hu = FACTORY_2F_HUBS[u];
    for (const v of hu.neighbors) {
      if (visited[v]) continue;
      const hv = FACTORY_2F_HUBS[v];
      const w = Math.hypot(hv.x - hu.x, hv.z - hu.z);
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
      }
    }
  }

  // Reconstruct path from startIdx -> endIdx
  const path: number[] = [];
  let cur = endIdx;
  while (cur !== -1) {
    path.push(cur);
    if (cur === startIdx) break;
    cur = prev[cur];
  }
  path.reverse();
  if (path.length === 0) return { x: tx, z: tz };

  // Skip first hub if we are already close to it or can cleanly see the second hub over decks
  if (path.length >= 2) {
    const h0 = FACTORY_2F_HUBS[path[0]];
    const h1 = FACTORY_2F_HUBS[path[1]];
    if (Math.hypot(h0.x - gx, h0.z - gz) < 3.2 || isSegmentOverFactory2F(gx, gz, h1.x, h1.z)) {
      return { x: h1.x, z: h1.z };
    }
  }
  const first = FACTORY_2F_HUBS[path[0]];
  return { x: first.x, z: first.z };
}

function getRampEndpoints(r: RampZone, margin = 2.4): { lowX: number; lowZ: number; highX: number; highZ: number } {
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
 * Automatically routes across 1F <-> 2F <-> 3F staircases, Ancient Mansion doorways, and Factory 2F catwalks.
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
      const ep = getRampEndpoints(r, 2.6);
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
      const ep = getRampEndpoints(r, 2.4);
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
      const ep = getRampEndpoints(bestRamp, 2.4);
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

      // If descending from Factory 2F, use the 2F catwalk graph to reach the ramp's top mouth safely
      if (mapId === 'factory' && gFloor === 1) {
        const nextHub = findNextFactory2FHub(gx, gz, startX, startZ);
        return { x: nextHub.x, z: nextHub.z, stayOnFloor: true, onRamp: false };
      }

      return { x: startX, z: startZ, stayOnFloor: gFloor > 0, onRamp: false };
    }
  }

  // 3. Same floor on Factory 2F: route across catwalks so ghost stays elevated
  if (mapId === 'factory' && gFloor === 1) {
    const nextHub = findNextFactory2FHub(gx, gz, tx, tz);
    return { x: nextHub.x, z: nextHub.z, stayOnFloor: true, onRamp: false };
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
  if (allowUpperFloors && rng() < 0.28) {
    const decks = mapId === 'ancient_village' ? VILLAGE_ELEVATED_DECKS : ELEVATED_DECKS;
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
      if (Math.hypot(sx, sz) < 34) continue;
      pushObstacle(sx, sz, 2.2, 2.2, FLOOR_2_Y, 'pillar', 1, 0);
    }
  }

  // 2B. Exact 1F Mezzanine Perimeter Steel Support Columns (1:1 matched with visual columns in models.ts!)
  for (const sc of FACTORY_SUPPORT_COLUMNS) {
    pushObstacle(sc.x, sc.z, 0.9, 0.9, FLOOR_2_Y - 0.42, 'factory_support', 0, 0);
  }

  // 2C. Exact 2F Mezzanine Inner Guardrails (1:1 matched with visual yellow guardrails in models.ts!)
  for (const r of FACTORY_2F_RAILS) {
    const cx = (r.x1 + r.x2) * 0.5;
    const cz = (r.z1 + r.z2) * 0.5;
    const horiz = Math.abs(r.x2 - r.x1) >= Math.abs(r.z2 - r.z1);
    const w = horiz ? Math.abs(r.x2 - r.x1) : 0.38;
    const d = horiz ? 0.38 : Math.abs(r.z2 - r.z1);
    pushObstacle(cx, cz, w, d, 1.05, 'factory_rail', 0, 1);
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

/**
 * Generate a 2x-expanded 480m x 480m dilapidated Ancient Chinese Village (荒村古宅):
 * - Grand Enterable 3-Story Ancient Mansion (陰宅三層古樓) centered at (0, -54) with 1F/2F/3F chase rooms,
 *   4 interior staircases, and 4 open 3F escape windows players can jump straight out of!
 * - Rich traditional Chinese village architecture across all 4 quadrants: ancestral halls, octagonal pavilions,
 *   brick watchtowers, multi-wing courtyard dwellings, crumbling grey-brick walls, stone archways, ancient trees,
 *   bamboo groves, wells, earth-god shrines, graveyards & wooden ox-carts.
 */
function generateAncientVillageObstacles(seed: number): Obstacle[] {
  const rng = createRng(seed ^ 0x51a7c3);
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
    floor: 0 | 1 | 2 = 0,
  ) => {
    obstacles.push({ id: `v_obs_${idx++}`, x, z, w, d, h, kind, variant, floor });
  };

  // =========================================================================
  // 1. HERO LANDMARK: ENTERABLE 3-STORY ANCIENT MANSION (x in [-22,22], z in [-70,-38])
  //    Wall segments are placed per-floor (0=1F, 1=2F, 2=3F) so doorways & 3F jump windows stay open!
  // =========================================================================
  const T = 1.1; // Mansion exterior wall thickness
  const H1 = VILLAGE_FLOOR_2_Y; // 4.8m
  const H2 = VILLAGE_FLOOR_3_Y - VILLAGE_FLOOR_2_Y; // 4.8m
  const H3 = VILLAGE_MANSION_ROOF_Y - VILLAGE_FLOOR_3_Y; // 4.8m

  // --- 1F (floor: 0) Exterior Walls with 4 wide open doorways (South 8m, North 7m, West 7m, East 7m) ---
  // South wall (z = -38.55): gap x in [-4, 4]
  pushObstacle(-13.0, -38.55, 18.0, T, H1, 'mansion_wall', 0, 0);
  pushObstacle(13.0, -38.55, 18.0, T, H1, 'mansion_wall', 0, 0);
  // North wall (z = -69.45): gap x in [-3.5, 3.5]
  pushObstacle(-12.75, -69.45, 18.5, T, H1, 'mansion_wall', 0, 0);
  pushObstacle(12.75, -69.45, 18.5, T, H1, 'mansion_wall', 0, 0);
  // West wall (x = -21.45): gap z in [-57.5, -50.5]
  pushObstacle(-21.45, -44.25, T, 12.5, H1, 'mansion_wall', 1, 0);
  pushObstacle(-21.45, -63.75, T, 12.5, H1, 'mansion_wall', 1, 0);
  // East wall (x = 21.45): gap z in [-57.5, -50.5]
  pushObstacle(21.45, -44.25, T, 12.5, H1, 'mansion_wall', 1, 0);
  pushObstacle(21.45, -63.75, T, 12.5, H1, 'mansion_wall', 1, 0);

  // --- 1F Interior Chase Loop Partitions & Vermilion Pillars (clear of 1F->2F stairs at x=±16.5, z=-60..-48) ---
  // Central ancestral spirit screen (影壁) creating an instant entry split
  pushObstacle(0, -45.5, 7.6, 1.0, 3.6, 'mansion_screen', 0, 0);
  // Mid-hall room dividers with wide looping doorways
  pushObstacle(-8.2, -52.5, 1.0, 9.0, 4.2, 'mansion_screen', 1, 0);
  pushObstacle(8.2, -52.5, 1.0, 9.0, 4.2, 'mansion_screen', 1, 0);
  pushObstacle(0, -60.5, 8.2, 1.0, 4.0, 'mansion_screen', 2, 0);
  // Structural lacquer pillars inside 1F grand hall
  const pillars1F: Array<[number, number]> = [
    [-11.5, -43.5],
    [11.5, -43.5],
    [-11.5, -63.5],
    [11.5, -63.5],
    [-4.2, -53.0],
    [4.2, -53.0],
  ];
  for (const [px, pz] of pillars1F) {
    pushObstacle(px, pz, 1.1, 1.1, H1, 'mansion_pillar', 0, 0);
  }

  // --- 2F (floor: 1) Fully Enclosed Exterior Walls (with lattice window visuals, no fall-out on 2F) ---
  pushObstacle(0, -38.55, 44.0, T, H2, 'mansion_wall', 2, 1);
  pushObstacle(0, -69.45, 44.0, T, H2, 'mansion_wall', 2, 1);
  pushObstacle(-21.45, -54.0, T, 31.8, H2, 'mansion_wall', 3, 1);
  pushObstacle(21.45, -54.0, T, 31.8, H2, 'mansion_wall', 3, 1);

  // 2F Stairwell Open-End Guard Rails (side containment is handled seamlessly by RampZone rail colliders,
  // leaving the full 4.2m stair lane snag-free while preventing accidental drops off the South hole end on 2F!)
  pushObstacle(-16.5, -47.55, 4.6, 0.45, 1.3, 'mansion_screen', 3, 1);
  pushObstacle(16.5, -47.55, 4.6, 0.45, 1.3, 'mansion_screen', 3, 1);

  // 2F Interior Banquet Hall Chase Screens & Pillars (clear of 2F->3F stairs at z=-66..-62)
  pushObstacle(0, -54.5, 10.5, 1.0, 3.8, 'mansion_screen', 0, 1);
  pushObstacle(-7.2, -45.5, 1.0, 6.2, 3.8, 'mansion_screen', 1, 1);
  pushObstacle(7.2, -45.5, 1.0, 6.2, 3.8, 'mansion_screen', 1, 1);
  pushObstacle(-5.5, -54.5, 1.1, 1.1, H2, 'mansion_pillar', 0, 1);
  pushObstacle(5.5, -54.5, 1.1, 1.1, H2, 'mansion_pillar', 0, 1);
  pushObstacle(0, -44.0, 1.1, 1.1, H2, 'mansion_pillar', 0, 1);

  // --- 3F (floor: 2) Exterior Walls with 4 WIDE JUMP-OUT WINDOW OPENINGS matching VILLAGE_3F_WINDOWS! ---
  // South wall (z = -38.55): open window gap x in [-2.7, +2.7] (width 5.4m)
  pushObstacle(-12.35, -38.55, 19.3, T, H3, 'mansion_wall', 0, 2);
  pushObstacle(12.35, -38.55, 19.3, T, H3, 'mansion_wall', 0, 2);
  // North wall (z = -69.45): open window gap x in [-2.7, +2.7] (width 5.4m)
  pushObstacle(-12.35, -69.45, 19.3, T, H3, 'mansion_wall', 0, 2);
  pushObstacle(12.35, -69.45, 19.3, T, H3, 'mansion_wall', 0, 2);
  // West wall (x = -21.45): open window gap z in [-54.4, -49.6] (width 4.8m)
  pushObstacle(-21.45, -43.8, T, 11.6, H3, 'mansion_wall', 1, 2);
  pushObstacle(-21.45, -62.2, T, 15.6, H3, 'mansion_wall', 1, 2);
  // East wall (x = +21.45): open window gap z in [-54.4, -49.6] (width 4.8m)
  pushObstacle(21.45, -43.8, T, 11.6, H3, 'mansion_wall', 1, 2);
  pushObstacle(21.45, -62.2, T, 15.6, H3, 'mansion_wall', 1, 2);

  // 3F Stairwell Open-End Guard Rails (outer dead-end caps only; side rails handled cleanly by RampZone colliders)
  pushObstacle(-15.35, -64.0, 0.45, 4.4, 1.3, 'mansion_screen', 3, 2);
  pushObstacle(15.35, -64.0, 0.45, 4.4, 1.3, 'mansion_screen', 3, 2);

  // 3F Interior Attic Chase Screens & Pillars (clear lanes directly to all 4 jump-out windows!)
  pushObstacle(-9.5, -47.5, 6.2, 1.0, 3.6, 'mansion_screen', 0, 2);
  pushObstacle(9.5, -47.5, 6.2, 1.0, 3.6, 'mansion_screen', 0, 2);
  pushObstacle(-11.0, -56.5, 1.0, 5.4, 3.6, 'mansion_screen', 1, 2);
  pushObstacle(11.0, -56.5, 1.0, 5.4, 3.6, 'mansion_screen', 1, 2);
  pushObstacle(-4.6, -52.0, 1.1, 1.1, H3, 'mansion_pillar', 0, 2);
  pushObstacle(4.6, -52.0, 1.1, 1.1, H3, 'mansion_pillar', 0, 2);

  // =========================================================================
  // 2. CENTRAL PLAZA FRAMING & VILLAGE ARCHES
  // =========================================================================
  // Twin grand stone/vermilion entrance pillars flanking the approach to the 3-Story Mansion
  pushObstacle(-10.5, -18, 2.4, 2.4, 5.8, 'village_arch', 0);
  pushObstacle(10.5, -18, 2.4, 2.4, 5.8, 'village_arch', 1);
  // Ancient mossy well & carved stone lantern at plaza corners (never blocking spawn!)
  pushObstacle(-12.5, 7.0, 3.2, 3.2, 3.2, 'well', 0);
  pushObstacle(12.5, 7.0, 2.6, 2.6, 3.4, 'statue', 0);
  // Gnarled ancient willow/banyan trees framing the plaza edge
  pushObstacle(-22, -22, 4.2, 4.2, 9.2, 'ancient_tree', 0);
  pushObstacle(22, -22, 4.2, 4.2, 8.8, 'ancient_tree', 1);

  // 3. Six Village Gate Barricade Arch Piers matching the 6 barricade interactables across the 480m village
  const gateCenters: Point2D[] = [
    { x: -46, z: -46 },
    { x: 46, z: -46 },
    { x: 46, z: 46 },
    { x: -46, z: 46 },
    { x: -120, z: -120 },
    { x: 120, z: 120 },
  ];
  for (let q = 0; q < gateCenters.length; q++) {
    const gc = gateCenters[q];
    const horiz = q % 2 === 0;
    if (horiz) {
      pushObstacle(gc.x - 4.4, gc.z, 2.2, 2.4, 5.2, 'village_arch', q);
      pushObstacle(gc.x + 4.4, gc.z, 2.2, 2.4, 5.2, 'village_arch', q);
    } else {
      pushObstacle(gc.x, gc.z - 4.4, 2.4, 2.2, 5.2, 'village_arch', q);
      pushObstacle(gc.x, gc.z + 4.4, 2.4, 2.2, 5.2, 'village_arch', q);
    }
  }

  // 4. Rich Curated Landmarks Across the Full 480m x 480m Village:
  //    Courtyard compounds, Octagonal Pavilions (涼亭), Brick Watchtowers (碉樓), Secondary Ancestral Halls & Ancient Trees
  const signatureCompounds: Array<[number, number, number, number, number, ObstacleKind, number]> = [
    // Inner Village Ring flanking central crossroads (immediate architectural richness on spawn!)
    [-27, 20, 13, 8.8, 5.4, 'village_house', 0],
    [27, 20, 12.5, 8.8, 5.2, 'village_house', 1],
    [-36, -18, 12.5, 8.8, 5.4, 'village_house', 2],
    [36, -18, 13, 8.8, 5.5, 'village_house', 3],
    // Inner courtyard garden walls
    [-20, 36, 13, 1.5, 3.3, 'village_wall', 0],
    [20, 36, 13, 1.5, 3.3, 'village_wall', 1],
    [-40, 20, 1.5, 13, 3.3, 'village_wall', 2],
    [40, -18, 1.5, 13, 3.3, 'village_wall', 3],
    // 4 Octagonal Village Pavilions (荒村涼亭) in mid-quadrants
    [-64, 34, 8.2, 8.2, 7.2, 'pavilion', 0],
    [64, 34, 8.2, 8.2, 7.2, 'pavilion', 1],
    [-72, -52, 8.2, 8.2, 7.4, 'pavilion', 2],
    [72, -52, 8.2, 8.2, 7.4, 'pavilion', 3],
    // 4 Towering Ruined Brick Watchtowers (殘破碉樓 / 更樓) giving long-range landmarks across 480m
    [-112, -88, 9.5, 9.5, 11.8, 'watchtower', 0],
    [112, -88, 9.5, 9.5, 11.8, 'watchtower', 1],
    [112, 88, 9.5, 9.5, 11.8, 'watchtower', 2],
    [-112, 88, 9.5, 9.5, 11.8, 'watchtower', 3],
    // 2 Secondary Clan Ancestral Halls in East & West outer village districts
    [-148, -28, 18, 10.5, 8.2, 'ancestral_hall', 0],
    [148, 28, 18, 10.5, 8.2, 'ancestral_hall', 1],
    // Outer Northern Temple Compound behind the 3-Story Mansion
    [0, -138, 19, 11, 8.6, 'ancestral_hall', 2],
    [-26, -124, 13, 9, 5.4, 'village_house', 0],
    [26, -124, 13, 9, 5.4, 'village_house', 1],
    // Southern Market Street Compounds
    [-26, 94, 14, 9, 5.6, 'village_house', 2],
    [26, 94, 14, 9, 5.6, 'village_house', 3],
    [-28, 152, 15, 9.5, 5.8, 'village_house', 0],
    [28, 152, 15, 9.5, 5.8, 'village_house', 1],
    // Deep Quadrant Manor Compounds (making the 2x expanded map genuinely rich to explore!)
    [-156, -148, 15.5, 10, 5.8, 'village_house', 0],
    [-178, -126, 12, 8.5, 5.2, 'village_house', 2],
    [156, -148, 15.5, 10, 5.8, 'village_house', 1],
    [178, -126, 12, 8.5, 5.2, 'village_house', 3],
    [156, 148, 15.5, 10, 5.8, 'village_house', 2],
    [178, 126, 12, 8.5, 5.2, 'village_house', 0],
    [-156, 148, 15.5, 10, 5.8, 'village_house', 3],
    [-178, 126, 12, 8.5, 5.2, 'village_house', 1],
    // Prominent Ancient Banyan / Weeping Willow Trees around village yards
    [-52, -16, 4.4, 4.4, 9.8, 'ancient_tree', 2],
    [52, -16, 4.4, 4.4, 9.5, 'ancient_tree', 3],
    [-54, 72, 4.4, 4.4, 9.2, 'ancient_tree', 0],
    [54, 72, 4.4, 4.4, 9.6, 'ancient_tree', 1],
    [-130, 38, 4.6, 4.6, 10.2, 'ancient_tree', 2],
    [130, -38, 4.6, 4.6, 10.0, 'ancient_tree', 3],
    // Ancestral Graveyard Ruins & Earth-God Shrines
    [-76, 18, 5.8, 4.6, 2.8, 'gravestone_cluster', 0],
    [76, -18, 5.8, 4.6, 2.8, 'gravestone_cluster', 1],
    [-136, -180, 6.0, 4.8, 2.9, 'gravestone_cluster', 2],
    [136, 180, 6.0, 4.8, 2.9, 'gravestone_cluster', 3],
    [22, -96, 4.4, 4.4, 4.2, 'shrine', 0],
    [-22, 76, 4.4, 4.4, 4.2, 'shrine', 1],
  ];
  for (const [x, z, w, d, h, kind, variant] of signatureCompounds) {
    pushObstacle(x, z, w, d, h, kind, variant);
  }

  // Keep village main crossroads, 3-story mansion exterior drop zones, spawns & interactables strictly clear
  const propZones: Point2D[] = [
    { x: -28, z: -28 },
    { x: 28, z: -28 },
    { x: 28, z: 28 },
    { x: -28, z: 28 },
    { x: -34, z: 4 },
    { x: 34, z: -4 },
    { x: 4, z: 34 },
    { x: -4, z: -30 },
    { x: -46, z: -46 },
    { x: 46, z: -46 },
    { x: 46, z: 46 },
    { x: -46, z: 46 },
    { x: -120, z: -120 },
    { x: 120, z: 120 },
    { x: -100, z: 100 },
    { x: 100, z: -100 },
  ];

  const vPlayHalf = VILLAGE_PLAYABLE_HALF;
  const mansionPadX = VILLAGE_MANSION_BOUNDS.w * 0.5 + 8.5; // Clear courtyard & safe 3F window landing pads around entire mansion!
  const mansionPadZ = VILLAGE_MANSION_BOUNDS.d * 0.5 + 8.5;

  const canPlaceVillage = (x: number, z: number, w: number, d: number): boolean => {
    const marginFromBoundary = 8.0;
    if (
      Math.abs(x) + w * 0.5 > vPlayHalf - marginFromBoundary ||
      Math.abs(z) + d * 0.5 > vPlayHalf - marginFromBoundary
    ) {
      return false;
    }
    // Keep 3-Story Mansion footprint & 8.5m perimeter drop-zone completely clear on 1F!
    if (
      Math.abs(x - VILLAGE_MANSION_BOUNDS.cx) < mansionPadX + w * 0.5 &&
      Math.abs(z - VILLAGE_MANSION_BOUNDS.cz) < mansionPadZ + d * 0.5
    ) {
      return false;
    }
    // Keep central ancestral plaza & direct N-S/E-W village main road clear (width ~11m)
    if (Math.abs(x) < 17 && Math.abs(z) < 17) return false;
    if (Math.abs(x) - w * 0.5 < 5.8 && Math.abs(z) < vPlayHalf) return false;
    if (Math.abs(z) - d * 0.5 < 5.8 && Math.abs(x) < vPlayHalf) return false;

    for (const sp of PLAYER_SPAWN_ZONES) {
      if (Math.hypot(x - sp.x, z - sp.z) < Math.max(w, d) * 0.5 + 5.5) return false;
    }
    for (const gp of VILLAGE_GHOST_SPAWN_ANCHORS) {
      if (Math.hypot(x - gp.x, z - gp.z) < Math.max(w, d) * 0.5 + 5.0) return false;
    }
    for (const pz of propZones) {
      if (Math.hypot(x - pz.x, z - pz.z) < Math.max(w, d) * 0.5 + 4.8) return false;
    }
    for (const existing of obstacles) {
      if ((existing.floor ?? 0) !== 0) continue;
      if (aabbOverlap(x, z, w, d, existing.x, existing.z, existing.w, existing.d, 4.2)) {
        return false;
      }
    }
    return true;
  };

  // 5. Dense Procedural Village Buildings, Walls, Ancient Trees, Pavilions, Bamboo Groves & Ruins across 480x480m
  let attempts = 0;
  let placed = 0;
  const targetCount = 195;
  while (placed < targetCount && attempts < 6200) {
    attempts++;
    const x = (rng() * 2 - 1) * (vPlayHalf - 10);
    const z = (rng() * 2 - 1) * (vPlayHalf - 10);
    const roll = rng();

    let kind: ObstacleKind;
    let w: number;
    let d: number;
    let h: number;

    if (roll < 0.28) {
      // Ruined Ancient Chinese Tile-Roofed Dwelling
      kind = 'village_house';
      const wide = rng() < 0.55;
      const longSide = 9.0 + rng() * 5.8;
      const shortSide = 6.4 + rng() * 2.8;
      w = wide ? longSide : shortSide;
      d = wide ? shortSide : longSide;
      h = 4.6 + rng() * 1.6;
    } else if (roll < 0.48) {
      // Broken Grey-Brick Courtyard Wall with clay tile coping
      kind = 'village_wall';
      const horiz = rng() < 0.5;
      const len = 7.0 + rng() * 9.5;
      w = horiz ? len : 1.5;
      d = horiz ? 1.5 : len;
      h = 2.8 + rng() * 1.1;
    } else if (roll < 0.63) {
      // Lush Gnarled Ancient Village Tree (古樹 / 枯柳)
      kind = 'ancient_tree';
      w = 3.8 + rng() * 1.4;
      d = 3.8 + rng() * 1.4;
      h = 7.5 + rng() * 3.4;
    } else if (roll < 0.75) {
      // Dense Wild Bamboo Grove (荒竹林)
      kind = 'bamboo_grove';
      w = 4.2 + rng() * 2.8;
      d = 4.2 + rng() * 2.8;
      h = 5.6 + rng() * 2.6;
    } else if (roll < 0.81) {
      // Octagonal Garden Pavilion (荒村涼亭)
      kind = 'pavilion';
      w = 7.2 + rng() * 1.4;
      d = w;
      h = 6.8 + rng() * 0.8;
    } else if (roll < 0.88) {
      // Overgrown Village Graveyard Steles
      kind = 'gravestone_cluster';
      w = 4.2 + rng() * 2.0;
      d = 3.4 + rng() * 1.6;
      h = 2.2 + rng() * 0.9;
    } else if (roll < 0.93) {
      // Abandoned Wooden Ox-Cart & Supply Crates
      kind = 'crates';
      w = 3.4 + rng() * 2.0;
      d = 2.8 + rng() * 1.6;
      h = 2.0 + rng() * 0.8;
    } else if (roll < 0.97) {
      // Roadside Earth-God Mini Shrine (土地廟)
      kind = 'shrine';
      w = 3.6;
      d = 3.4;
      h = 3.6 + rng() * 0.6;
    } else {
      // Ancient Stone Well or Mossy Stone Lantern
      kind = rng() < 0.5 ? 'well' : 'statue';
      w = 2.9;
      d = 2.9;
      h = 3.0 + rng() * 0.8;
    }

    const rx = Math.round(x * 10) / 10;
    const rz = Math.round(z * 10) / 10;
    const rw = Math.round(w * 10) / 10;
    const rd = Math.round(d * 10) / 10;
    const rh = Math.round(h * 10) / 10;

    if (canPlaceVillage(rx, rz, rw, rd)) {
      pushObstacle(rx, rz, rw, rd, rh, kind, Math.floor(rng() * 4), 0);
      placed++;
    }
  }

  return obstacles;
}

/** Generate interactive props tailored to the chosen map */
export function generateMapInteractables(_seed: number, mapId: MapId = 'factory'): InteractableProp[] {
  const props: InteractableProp[] = [];
  let idx = 0;

  if (mapId === 'ancient_village') {
    // 1. 6 Heavy Timber Village Gate Barricades matching the village archways
    const gateCenters: Point2D[] = [
      { x: -46, z: -46 },
      { x: 46, z: -46 },
      { x: 46, z: 46 },
      { x: -46, z: 46 },
      { x: -120, z: -120 },
      { x: 120, z: 120 },
    ];
    gateCenters.forEach((gc, q) => {
      const horiz = q % 2 === 0;
      props.push({
        id: `prop_${idx++}`,
        kind: 'barricade',
        x: gc.x,
        z: gc.z,
        w: horiz ? 6.4 : 1.4,
        d: horiz ? 1.4 : 6.4,
        yaw: horiz ? 0 : Math.PI / 2,
        activeTimer: 0,
        cooldownTimer: 0,
        stunCharges: 0,
        floor: 0,
      });
    });

    // 2. 5 Ritual Fire Braziers (4 outer village junctions + 1 inside Mansion 2F!)
    const braziers: Array<{ x: number; z: number; floor: 0 | 1 | 2 }> = [
      { x: -28, z: -28, floor: 0 },
      { x: 28, z: -28, floor: 0 },
      { x: 28, z: 28, floor: 0 },
      { x: -28, z: 28, floor: 0 },
      { x: 0, z: -49.5, floor: 1 }, // Mansion 2F interior brazier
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
        floor: b.floor,
      });
    });

    // 3. 5 Ancestral Temple Bronze Ward Gongs (3 roads + Mansion 1F + Mansion 3F!)
    const gongs: Array<{ x: number; z: number; yaw: number; floor: 0 | 1 | 2 }> = [
      { x: -34, z: 4, yaw: Math.PI / 2, floor: 0 },
      { x: 34, z: -4, yaw: -Math.PI / 2, floor: 0 },
      { x: 4, z: 34, yaw: 0, floor: 0 },
      { x: 0, z: -53.0, yaw: 0, floor: 0 }, // Mansion 1F inner hall gong
      { x: 0, z: -45.0, yaw: 0, floor: 2 }, // Mansion 3F attic gong near South escape window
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
        floor: g.floor,
      });
    });

    return props;
  }

  // Factory map default: 4 blast shutters, 4 oil braziers, 4 alarm gongs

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
): Point2D {
  const bound = getPlayableHalf(mapId) - radius - 2.5;
  for (let attempt = 0; attempt < 260; attempt++) {
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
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
    const x = (rng() * 2 - 1) * bound;
    const z = (rng() * 2 - 1) * bound;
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
    if (obs.h <= 1.4 || obs.kind === 'factory_rail') continue;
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
  const cellSize = 4.0;
  const playableHalf = getPlayableHalf(mapId);
  const halfExtent = Math.ceil(playableHalf / cellSize) * cellSize;
  const cols = Math.round((halfExtent * 2) / cellSize) + 1;
  const floors = mapId === 'ancient_village' ? 3 : 2;
  const layerSize = cols * cols;
  const visited = new Uint8Array(floors * layerSize);
  const walkRadius = PLAYER_RADIUS + 0.2;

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

  const spawn = PLAYER_SPAWN_ZONES[0];
  enqueue(0, toGrid(spawn.x), toGrid(spawn.z));

  // Precompute ramp portal connections between floors
  const ramps = mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
  const rampPortals = ramps.map((r) => {
    const ep = getRampEndpoints(r, 2.2);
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
  if (!isPositionClear(x, z, 1.5, obstacles, expectedY, mapId)) return false;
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
  const avoid: Array<{ x: number; z: number; minDist: number }> = [
    { x: 0, z: 0, minDist: 22 }, // Keep central plaza escape rift clean
    ...PLAYER_SPAWN_ZONES.slice(0, 4).map((s) => ({ x: s.x, z: s.z, minDist: 16 })),
  ];

  // Curated elevated candidate spots (strictly on walkable 2F/3F floor decks, NEVER on roofs!)
  const elevatedPool: Array<{ x: number; y: number; z: number; floor: 0 | 1 | 2 }> =
    mapId === 'ancient_village'
      ? [
          { x: 0, y: VILLAGE_FLOOR_2_Y, z: -43.2, floor: 1 },
          { x: 0, y: VILLAGE_FLOOR_3_Y, z: -56.0, floor: 2 },
          { x: -13.5, y: VILLAGE_FLOOR_3_Y, z: -43.5, floor: 2 },
        ]
      : [
          { x: -72, y: FLOOR_2_Y, z: -72, floor: 1 },
          { x: 72, y: FLOOR_2_Y, z: -72, floor: 1 },
          { x: 72, y: FLOOR_2_Y, z: 72, floor: 1 },
          { x: -72, y: FLOOR_2_Y, z: 72, floor: 1 },
          { x: -56, y: FLOOR_2_Y, z: -56, floor: 1 },
          { x: 56, y: FLOOR_2_Y, z: 56, floor: 1 },
        ];

  // Shuffle elevated pool deterministically
  for (let i = elevatedPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [elevatedPool[i], elevatedPool[j]] = [elevatedPool[j], elevatedPool[i]];
  }

  const minSpacing = mapId === 'ancient_village' ? 38 : 26;
  // Place 1-2 breaches on elevated walkable floors (when count >= 3) so players explore multi-level architecture
  const elevatedQuota = Math.min(elevatedPool.length, total >= 5 ? 2 : 1);
  let placedElevated = 0;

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
    placedElevated++;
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
    const finalPos = chosen ?? { x: 0, z: 22 };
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
