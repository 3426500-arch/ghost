import * as THREE from 'three';
import {
  ARENA_HALF,
  CEILING_Y,
  ELEVATED_DECKS,
  FACTORY_2F_RAILS,
  FACTORY_SUPPORT_COLUMNS,
  FLOOR_2_Y,
  RAMP_ZONES,
  VILLAGE_3F_WINDOWS,
  VILLAGE_ARENA_HALF,
  VILLAGE_ELEVATED_DECKS,
  VILLAGE_FLOOR_2_Y,
  VILLAGE_FLOOR_3_Y,
  VILLAGE_MANSION_BOUNDS,
  VILLAGE_MANSION_ROOF_Y,
  VILLAGE_RAMP_ZONES,
  getFloorSurfaceY,
} from '../shared/mapGen';
import type { GhostType, InteractableProp, ItemType, MapId, Obstacle } from '../shared/types';
import type { ProceduralTexturePack } from './textures';

export const PLAYER_COLORS = [
  '#f5b95b',
  '#60a5fa',
  '#4ade80',
  '#f472b6',
  '#a78bfa',
  '#2dd4bf',
  '#fb923c',
  '#f87171',
  '#facc15',
  '#38bdf8',
  '#a3e635',
  '#e879f9',
  '#34d399',
  '#fda4af',
  '#93c5fd',
  '#fdba74',
];

export interface GhostMeshRig {
  group: THREE.Group;
  type: GhostType;
  bodyMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  headGroup?: THREE.Group;
  armL?: THREE.Group;
  armR?: THREE.Group;
  lanternPivot?: THREE.Group;
  shackleRing?: THREE.Group;
  ringA?: THREE.Mesh;
  ringB?: THREE.Mesh;
  gazeCone?: THREE.Mesh;
  berserkHorns?: THREE.Group;
  cooldownHalo: THREE.Mesh;
  slowRing: THREE.Mesh;
  remnantAura?: THREE.Mesh;
}

export interface PlayerMeshRig {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  lanternGlow: THREE.Mesh;
  statusRing: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  lastLabelText: string;
}

export interface InteractableMeshRig {
  group: THREE.Group;
  prop: InteractableProp;
  gateLeaf?: THREE.Group;
  flameGroup?: THREE.Group;
  gongDisc?: THREE.Mesh;
  waveRing?: THREE.Mesh;
  readyRing: THREE.Mesh;
}

/** Build a soft ground contact shadow disc */
export function createContactShadow(
  tex: THREE.CanvasTexture,
  radius: number,
): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.02;
  return mesh;
}

/**
 * Build the 240m x 240m fully enclosed 2-floor Abandoned Factory & Warehouse:
 * concrete floor, sealed steel-truss roof ceiling (100% indoor), perimeter walls,
 * 4 corner mezzanines + catwalk bridges (FLOOR_2_Y = 5.4m), 8 sloped industrial ramps,
 * overhead gantry crane, blood/oil tragedy decals, and industrial obstacles.
 */
export function buildCourtyardEnvironment(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  textures: ProceduralTexturePack,
): THREE.Group {
  const envGroup = new THREE.Group();

  // Shared Industrial Horror Materials
  const concreteFloorMat = new THREE.MeshStandardMaterial({
    color: 0x363a40,
    map: textures.groundColor,
    bumpMap: textures.groundBump,
    bumpScale: 0.12,
    roughness: 0.88,
    metalness: 0.14,
  });
  const wallConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x4b4e54,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.16,
    roughness: 0.86,
    metalness: 0.12,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.96,
    metalness: 0.3,
  });
  const rustedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2d2420,
    roughness: 0.62,
    metalness: 0.68,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1f242c,
    roughness: 0.48,
    metalness: 0.78,
  });
  const deckSteelMat = new THREE.MeshStandardMaterial({
    color: 0x2f353d,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
    roughness: 0.56,
    metalness: 0.72,
  });
  const hazardYellowMat = new THREE.MeshStandardMaterial({
    color: 0x8f6b1c,
    roughness: 0.72,
    metalness: 0.18,
  });
  const woodCrateMat = new THREE.MeshStandardMaterial({
    color: 0x6b5239,
    map: textures.woodColor,
    roughness: 0.84,
    metalness: 0.06,
  });
  const rackingCargoMat = new THREE.MeshStandardMaterial({
    color: 0x3d3833,
    map: textures.hedgeColor,
    roughness: 0.88,
    metalness: 0.18,
  });
  const rustDrumMat = new THREE.MeshStandardMaterial({
    color: 0x5c2c24,
    roughness: 0.58,
    metalness: 0.52,
  });
  const bloodOilMat = new THREE.MeshBasicMaterial({
    color: 0x29070a,
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
  });
  const oilMat = new THREE.MeshBasicMaterial({
    color: 0x0b0d10,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const emergencyRedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xb91c1c,
    emissiveIntensity: 2.3,
    roughness: 0.28,
  });
  const dyingTubeMat = new THREE.MeshStandardMaterial({
    color: 0xa5b4b0,
    emissive: 0x4b635e,
    emissiveIntensity: 1.05,
    roughness: 0.35,
  });
  const wardStripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.boundaryWard,
    emissive: 0x991b1b,
    emissiveMap: textures.boundaryWard,
    emissiveIntensity: 0.9,
    roughness: 0.45,
    metalness: 0.25,
  });

  // 1. Ground Concrete Slab (240x240m) & Faded Factory Aisle Stripes
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2 + 2, ARENA_HALF * 2 + 2),
    concreteFloorMat,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  envGroup.add(floor);

  const aisleMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    roughness: 0.82,
    metalness: 0.16,
  });
  const aisleNS = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.04, ARENA_HALF * 1.96), aisleMat);
  aisleNS.position.set(0, 0.02, 0);
  aisleNS.receiveShadow = true;
  const aisleEW = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 1.96, 0.04, 10.5), aisleMat);
  aisleEW.position.set(0, 0.022, 0);
  aisleEW.receiveShadow = true;
  envGroup.add(aisleNS, aisleEW);

  // Subtle yellow industrial lane guide lines flanking main hall
  for (const side of [-5.4, 5.4]) {
    const lineNS = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, ARENA_HALF * 1.92), hazardYellowMat);
    lineNS.position.set(side, 0.025, 0);
    const lineEW = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 1.92, 0.045, 0.28), hazardYellowMat);
    lineEW.position.set(0, 0.026, side);
    envGroup.add(lineNS, lineEW);
  }

  // Central Assembly Pit Floor Plate & Warning Circle
  const pitPlate = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 13.0, 0.08, 28), darkIronMat);
  pitPlate.position.set(0, 0.04, 0);
  pitPlate.receiveShadow = true;
  const pitRing = new THREE.Mesh(
    new THREE.RingGeometry(12.6, 13.5, 36),
    new THREE.MeshBasicMaterial({
      color: 0x9c6f19,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    }),
  );
  pitRing.rotation.x = -Math.PI / 2;
  pitRing.position.y = 0.055;
  envGroup.add(pitPlate, pitRing);

  // 2. Sealed Indoor Factory Ceiling (y = CEILING_Y = 12.6m) — ZERO open sky!
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(ARENA_HALF * 2 + 4, ARENA_HALF * 2 + 4),
    ceilingMat,
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = CEILING_Y;
  envGroup.add(ceiling);

  // Steel Roof Trusses spanning X across the factory ceiling every 30m
  const trussGeo = new THREE.BoxGeometry(ARENA_HALF * 2, 0.9, 0.75);
  const trussCoords = [-90, -60, -30, 0, 30, 60, 90];
  const trussInst = new THREE.InstancedMesh(trussGeo, rustedSteelMat, trussCoords.length);
  const dummy = new THREE.Object3D();
  trussCoords.forEach((tz, idx) => {
    dummy.position.set(0, CEILING_Y - 0.55, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trussInst.setMatrixAt(idx, dummy.matrix);
  });
  trussInst.computeBoundingSphere();
  envGroup.add(trussInst);

  // Overhead Ventilation Ducts running North-South
  const ductGeo = new THREE.BoxGeometry(2.6, 1.35, ARENA_HALF * 1.98);
  const ductXPositions = [-68, -22, 22, 68];
  const ductInst = new THREE.InstancedMesh(ductGeo, darkIronMat, ductXPositions.length);
  ductXPositions.forEach((dx, idx) => {
    dummy.position.set(dx, CEILING_Y - 1.55, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ductInst.setMatrixAt(idx, dummy.matrix);
  });
  ductInst.computeBoundingSphere();
  envGroup.add(ductInst);

  // 3. Enclosed Reinforced Concrete Perimeter Walls (±120m, full height to ceiling)
  const wallLen = ARENA_HALF * 2 + 4;
  const wallH = CEILING_Y + 0.6;
  const wallT = 3.2;
  const wallSpecs = [
    { x: 0, z: -ARENA_HALF, w: wallLen, d: wallT, inX: 0, inZ: 1.66 },
    { x: 0, z: ARENA_HALF, w: wallLen, d: wallT, inX: 0, inZ: -1.66 },
    { x: -ARENA_HALF, z: 0, w: wallT, d: wallLen, inX: 1.66, inZ: 0 },
    { x: ARENA_HALF, z: 0, w: wallT, d: wallLen, inX: -1.66, inZ: 0 },
  ];
  for (const ws of wallSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ws.w, wallH, ws.d), wallConcreteMat);
    wall.position.set(ws.x, wallH * 0.5, ws.z);
    wall.receiveShadow = true;
    envGroup.add(wall);

    // Dim crimson warning strip at eye level on both 1F and 2F
    const stripW = ws.w > ws.d ? ARENA_HALF * 2 - 3.2 : 0.16;
    const stripD = ws.w > ws.d ? 0.16 : ARENA_HALF * 2 - 3.2;
    const strip1 = new THREE.Mesh(new THREE.BoxGeometry(stripW, 0.36, stripD), wardStripMat);
    strip1.position.set(ws.x + ws.inX, 1.35, ws.z + ws.inZ);
    const strip2 = strip1.clone();
    strip2.position.y = FLOOR_2_Y + 1.35;
    envGroup.add(strip1, strip2);
  }

  // Instanced Perimeter Steel I-Beam Columns & Red Emergency Bulkhead Lamps
  const colPositions: Array<{ x: number; z: number; wallNormal: 'n' | 's' | 'w' | 'e' }> = [];
  for (let p = -96; p <= 96; p += 24) {
    colPositions.push({ x: p, z: -ARENA_HALF + 1.8, wallNormal: 's' });
    colPositions.push({ x: p, z: ARENA_HALF - 1.8, wallNormal: 'n' });
    colPositions.push({ x: -ARENA_HALF + 1.8, z: p, wallNormal: 'e' });
    colPositions.push({ x: ARENA_HALF - 1.8, z: p, wallNormal: 'w' });
  }
  const perimColInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.5, CEILING_Y, 1.5),
    rustedSteelMat,
    colPositions.length,
  );
  const perimLampInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.45, 0.9, 0.45),
    emergencyRedMat,
    colPositions.length,
  );
  colPositions.forEach((cp, idx) => {
    dummy.position.set(cp.x, CEILING_Y * 0.5, cp.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    perimColInst.setMatrixAt(idx, dummy.matrix);

    const lx = cp.x + (cp.wallNormal === 'e' ? 0.9 : cp.wallNormal === 'w' ? -0.9 : 0);
    const lz = cp.z + (cp.wallNormal === 's' ? 0.9 : cp.wallNormal === 'n' ? -0.9 : 0);
    dummy.position.set(lx, 3.6, lz);
    dummy.updateMatrix();
    perimLampInst.setMatrixAt(idx, dummy.matrix);
  });
  perimColInst.computeBoundingSphere();
  perimLampInst.computeBoundingSphere();
  envGroup.add(perimColInst, perimLampInst);

  // 4. Overhead Flickering/Dead Fluorescent Tube Grid & Emergency Red Interior Beacons
  const tubeCoords: Array<{ x: number; z: number; y: number }> = [];
  for (let x = -90; x <= 90; x += 30) {
    for (let z = -90; z <= 90; z += 30) {
      if ((Math.abs(x) + Math.abs(z)) % 60 === 0) {
        tubeCoords.push({ x, z, y: CEILING_Y - 1.15 });
      }
    }
  }
  const tubeInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(4.2, 0.16, 0.34),
    dyingTubeMat,
    tubeCoords.length,
  );
  tubeCoords.forEach((tc, idx) => {
    dummy.position.set(tc.x, tc.y, tc.z);
    dummy.rotation.set(0, (idx % 2) * (Math.PI / 2), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    tubeInst.setMatrixAt(idx, dummy.matrix);
  });
  tubeInst.computeBoundingSphere();
  envGroup.add(tubeInst);

  // Strategic Low-Count Local Emergency PointLights (fast WebGL, atmospheric red/amber pools)
  const emergencySpots: Array<[number, number, number, number, number, number]> = [
    [-70, 9.2, -70, 0xb91c1c, 22, 56],
    [70, 9.2, -70, 0xb91c1c, 22, 56],
    [70, 9.2, 70, 0x991b1b, 22, 56],
    [-70, 9.2, 70, 0x991b1b, 22, 56],
    [0, 3.8, -50, 0xd97706, 18, 48],
    [0, 3.8, 50, 0xd97706, 18, 48],
  ];
  for (const [lx, ly, lz, color, intensity, dist] of emergencySpots) {
    const pt = new THREE.PointLight(color, intensity, dist, 1.45);
    pt.position.set(lx, ly, lz);
    envGroup.add(pt);
  }

  // 5. Overhead Abandoned Gantry Crane spanning the Central Assembly Hall
  const craneGroup = new THREE.Group();
  const craneGirderA = new THREE.Mesh(new THREE.BoxGeometry(58, 1.4, 1.2), hazardYellowMat);
  craneGirderA.position.set(0, 10.6, -6);
  const craneGirderB = craneGirderA.clone();
  craneGirderB.position.z = 6;
  const craneTrolley = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.2, 13.5), rustedSteelMat);
  craneTrolley.position.set(4, 10.8, 0);
  const chainL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 6), darkIronMat);
  chainL.position.set(2.8, 9.6, -1.6);
  const chainR = chainL.clone();
  chainR.position.set(5.2, 9.6, 1.6);
  const hookBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 3.8), hazardYellowMat);
  hookBar.position.set(4, 8.6, 0);
  craneGroup.add(craneGirderA, craneGirderB, craneTrolley, chainL, chainR, hookBar);
  envGroup.add(craneGroup);

  // 6. SECOND FLOOR: Elevated Mezzanine Decks & Catwalk Bridges (FLOOR_2_Y = 5.4m)
  const deckSlabThickness = 0.42;

  for (const deck of ELEVATED_DECKS) {
    const deckW = deck.w;
    const deckD = deck.d;
    const cx = deck.x;
    const cz = deck.z;
    const minX = cx - deckW * 0.5;
    const maxX = cx + deckW * 0.5;
    const minZ = cz - deckD * 0.5;
    const maxZ = cz + deckD * 0.5;

    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(deckW, deckSlabThickness, deckD),
      deckSteelMat,
    );
    slab.position.set(cx, deck.y - deckSlabThickness * 0.5, cz);
    slab.receiveShadow = true;
    slab.castShadow = false;
    envGroup.add(slab);

    // Subtle yellow safety fascia band around deck rim so 2F edges pop clearly in flashlight beam
    const rimH = 0.24;
    const rimN = new THREE.Mesh(new THREE.BoxGeometry(deckW, rimH, 0.22), hazardYellowMat);
    rimN.position.set(cx, deck.y - rimH * 0.5, minZ);
    const rimS = rimN.clone();
    rimS.position.z = maxZ;
    const rimW = new THREE.Mesh(new THREE.BoxGeometry(0.22, rimH, deckD), hazardYellowMat);
    rimW.position.set(minX, deck.y - rimH * 0.5, cz);
    const rimE = rimW.clone();
    rimE.position.x = maxX;
    envGroup.add(rimN, rimS, rimW, rimE);
  }

  // 1:1 collision-synced 1F mezzanine support columns (matching FACTORY_SUPPORT_COLUMNS)
  if (FACTORY_SUPPORT_COLUMNS.length > 0) {
    const supInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.92, FLOOR_2_Y - deckSlabThickness, 0.92),
      rustedSteelMat,
      FACTORY_SUPPORT_COLUMNS.length,
    );
    FACTORY_SUPPORT_COLUMNS.forEach((sp, idx) => {
      dummy.position.set(sp.x, (FLOOR_2_Y - deckSlabThickness) * 0.5, sp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      supInst.setMatrixAt(idx, dummy.matrix);
    });
    supInst.computeBoundingSphere();
    envGroup.add(supInst);
  }

  // 1:1 collision-synced 2F safety guardrails (matching FACTORY_2F_RAILS)
  const railHeight = 0.96;
  for (const r of FACTORY_2F_RAILS) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const angle = Math.atan2(r.z2 - r.z1, r.x2 - r.x1);
    const cx = (r.x1 + r.x2) * 0.5;
    const cz = (r.z1 + r.z2) * 0.5;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.14), hazardYellowMat);
    bar.position.set(cx, FLOOR_2_Y + railHeight, cz);
    bar.rotation.y = -angle;
    const midBar = bar.clone();
    midBar.position.y = FLOOR_2_Y + railHeight * 0.5;
    const postCount = Math.max(2, Math.floor(len / 8) + 1);
    for (let pi = 0; pi < postCount; pi++) {
      const f = pi / (postCount - 1);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, railHeight, 0.14), rustedSteelMat);
      post.position.set(
        r.x1 + (r.x2 - r.x1) * f,
        FLOOR_2_Y + railHeight * 0.5,
        r.z1 + (r.z2 - r.z1) * f,
      );
      envGroup.add(post);
    }
    envGroup.add(bar, midBar);
  }

  // 7. EIGHT WIDE INDUSTRIAL STEEL RAMPS (1F y=0 <-> 2F y=5.4m)
  for (const ramp of RAMP_ZONES) {
    const rx = ramp.x;
    const rz = ramp.z;
    const isX = ramp.axis === 'x';
    const horizLen = isX ? ramp.w : ramp.d;
    const width = isX ? ramp.d : ramp.w;
    const rise = ramp.yHigh - ramp.yLow;
    const slopeLen = Math.hypot(horizLen, rise);
    const slopeAngle = Math.atan2(rise, horizLen);
    const dir = ramp.dir; // +1 means y rises toward +axis

    const rampGroup = new THREE.Group();
    rampGroup.position.set(rx, (ramp.yLow + ramp.yHigh) * 0.5, rz);

    // Build slab aligned along local X, then rotate if Z axis
    const slab = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.34, width), deckSteelMat);
    const railL = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, 0.16), hazardYellowMat);
    railL.position.set(0, 0.92, -width * 0.48);
    const railR = railL.clone();
    railR.position.z = width * 0.48;
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.52, 0.16), rustedSteelMat);
    cheekL.position.set(0, 0.12, -width * 0.48);
    const cheekR = cheekL.clone();
    cheekR.position.z = width * 0.48;

    const tiltGroup = new THREE.Group();
    tiltGroup.add(slab, railL, railR, cheekL, cheekR);
    if (isX) {
      tiltGroup.rotation.z = dir > 0 ? slopeAngle : -slopeAngle;
    } else {
      rampGroup.rotation.y = -Math.PI / 2;
      tiltGroup.rotation.z = dir > 0 ? slopeAngle : -slopeAngle;
    }
    rampGroup.add(tiltGroup);
    envGroup.add(rampGroup);

    // Red beacon marker at bottom mouth of each ramp so players spot 2F access immediately
    const halfSpan = horizLen * 0.5;
    const lowX = isX ? rx - dir * halfSpan : rx;
    const lowZ = isX ? rz : rz - dir * halfSpan;
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), emergencyRedMat);
    marker.position.set(lowX, 2.2, lowZ);
    envGroup.add(marker);
  }

  // 8. Tragedy Storytelling Decals: Blood & Oil Stains + Toppled Drums + Debris
  const stainCount = 54;
  const stainGeo = new THREE.CircleGeometry(1, 14);
  for (let i = 0; i < stainCount; i++) {
    const angle = i * 2.39996;
    const rad = 6 + ((i * 31.7) % 102);
    const sx = Math.cos(angle) * rad;
    const sz = Math.sin(angle) * rad;
    const isBlood = i % 2 === 0;
    const decal = new THREE.Mesh(stainGeo, isBlood ? bloodOilMat : oilMat);
    const scale = 1.6 + (i % 5) * 0.72;
    decal.rotation.x = -Math.PI / 2;
    decal.scale.set(scale, scale * (0.7 + (i % 3) * 0.25), 1);
    decal.position.set(sx, 0.052, sz);
    envGroup.add(decal);
  }

  // Flat concrete floor debris chunks (ankle-low <0.12m so players never pass through solid-looking barrels!)
  const clutterCount = 72;
  const rubbleInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.58, 0.1, 0.44),
    wallConcreteMat,
    clutterCount,
  );
  for (let i = 0; i < clutterCount; i++) {
    const ang = i * 1.97;
    const dist = 16 + ((i * 27.3) % 94);
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    const on2F = i % 5 === 0 && Math.abs(cx) > 56 && Math.abs(cz) > 56;
    const baseY = on2F ? FLOOR_2_Y : 0;
    dummy.position.set(cx, baseY + 0.05, cz);
    dummy.rotation.set(0, ang * 1.3, 0);
    dummy.scale.set(0.65 + (i % 4) * 0.22, 0.75 + (i % 3) * 0.2, 0.65 + (i % 3) * 0.22);
    dummy.updateMatrix();
    rubbleInst.setMatrixAt(i, dummy.matrix);
  }
  rubbleInst.computeBoundingSphere();
  envGroup.add(rubbleInst);

  // Subtle eerie dust wisps floating in the indoor air
  const wispGroup = new THREE.Group();
  wispGroup.name = 'wisps';
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x99a3a4,
    transparent: true,
    opacity: 0.32,
  });
  for (let w = 0; w < 24; w++) {
    const ang = (w / 24) * Math.PI * 2;
    const dist = 18 + (w % 5) * 18;
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), wispMat);
    wisp.position.set(Math.cos(ang) * dist, 2.2 + (w % 4) * 1.8, Math.sin(ang) * dist);
    wisp.userData = { baseY: wisp.position.y, phase: w * 0.85 };
    wispGroup.add(wisp);
  }
  envGroup.add(wispGroup);

  // 9. Composite 3D Industrial Obstacles (1F and 2F matched 1:1 to server collision boxes!)
  for (const obs of obstacles) {
    // Support columns and 2F guardrails are already rendered cleanly above with exact 1:1 geometry
    if (obs.kind === 'factory_support' || obs.kind === 'factory_rail') continue;
    const group = buildObstacleGroup(
      obs,
      wallConcreteMat,
      darkIronMat,
      rustedSteelMat,
      rackingCargoMat,
      woodCrateMat,
      rustDrumMat,
      hazardYellowMat,
      emergencyRedMat,
    );
    group.position.set(obs.x, obs.floor === 1 ? FLOOR_2_Y : 0, obs.z);
    envGroup.add(group);
  }

  scene.add(envGroup);
  return envGroup;
}

/** Build composite industrial factory/warehouse obstacle grounded at y=0 (relative to its floor) */
function buildObstacleGroup(
  obs: Obstacle,
  concreteMat: THREE.Material,
  ironMat: THREE.Material,
  rustMat: THREE.Material,
  cargoMat: THREE.Material,
  woodMat: THREE.Material,
  drumMat: THREE.Material,
  hazardMat: THREE.Material,
  alarmMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (obs.kind === 'ruin_wall') {
    // Cracked concrete factory partition wall with yellow base kickplate & rusted steel coping
    const kick = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.55, obs.d), hazardMat);
    kick.position.y = 0.275;
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.96, obs.h - 0.8, obs.d * 0.94), concreteMat);
    body.position.y = 0.55 + (obs.h - 0.8) * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 1.01, 0.28, obs.d * 1.02), ironMat);
    cap.position.y = obs.h - 0.14;
    g.add(kick, body, cap);
  } else if (obs.kind === 'hedge') {
    // Heavy Warehouse Steel Pallet Rack loaded with cargo pallets
    const frameW = obs.w;
    const frameD = obs.d;
    const postGeo = new THREE.BoxGeometry(0.24, obs.h, 0.24);
    const corners = [
      [-frameW * 0.45, -frameD * 0.45],
      [frameW * 0.45, -frameD * 0.45],
      [-frameW * 0.45, frameD * 0.45],
      [frameW * 0.45, frameD * 0.45],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(postGeo, hazardMat);
      post.position.set(cx, obs.h * 0.5, cz);
      g.add(post);
    }
    const lowerCargo = new THREE.Mesh(
      new THREE.BoxGeometry(frameW * 0.86, obs.h * 0.36, frameD * 0.84),
      cargoMat,
    );
    lowerCargo.position.y = obs.h * 0.24;
    lowerCargo.castShadow = true;
    const shelfMid = new THREE.Mesh(new THREE.BoxGeometry(frameW * 0.98, 0.16, frameD * 0.98), rustMat);
    shelfMid.position.y = obs.h * 0.52;
    const upperCargo = new THREE.Mesh(
      new THREE.BoxGeometry(frameW * 0.8, obs.h * 0.3, frameD * 0.78),
      woodMat,
    );
    upperCargo.position.set(frameW * 0.04, obs.h * 0.72, 0);
    g.add(lowerCargo, shelfMid, upperCargo);
  } else if (obs.kind === 'crates') {
    // Stacked industrial shipping crates + rusted hazard drum
    const mainCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.84, obs.h * 0.58, obs.d * 0.84), woodMat);
    mainCrate.position.set(0, obs.h * 0.29, 0);
    mainCrate.castShadow = true;
    mainCrate.receiveShadow = true;
    const upperCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.54, obs.h * 0.42, obs.d * 0.54), cargoMat);
    upperCrate.position.set(obs.w * 0.11, obs.h * 0.58 + obs.h * 0.21, -obs.d * 0.09);
    upperCrate.rotation.y = 0.26;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.46, obs.h * 0.56, 10), drumMat);
    drum.position.set(-obs.w * 0.28, obs.h * 0.28, obs.d * 0.24);
    g.add(mainCrate, upperCrate, drum);
  } else if (obs.kind === 'shrine') {
    // Abandoned High-Voltage Electrical Control Cabinet with cracked red alarm bulb
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.36, obs.d), concreteMat);
    plinth.position.y = 0.18;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.86, obs.h * 0.84, obs.d * 0.78), ironMat);
    cab.position.y = 0.36 + obs.h * 0.42;
    cab.castShadow = true;
    const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.88, 0.28, obs.d * 0.82), hazardMat);
    hazardBar.position.y = 1.2;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), alarmMat);
    lamp.position.set(0, obs.h * 0.84 + 0.46, 0);
    g.add(plinth, cab, hazardBar, lamp);
  } else if (obs.kind === 'statue') {
    // Heavy Abandoned Factory Turbine / Hydraulic Press Machinery
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.96, 0.68, obs.d * 0.96), concreteMat);
    base.position.y = 0.34;
    const drumBody = new THREE.Mesh(
      new THREE.CylinderGeometry(obs.w * 0.38, obs.w * 0.42, obs.h * 0.62, 12),
      rustMat,
    );
    drumBody.position.y = 0.68 + obs.h * 0.31;
    drumBody.castShadow = true;
    const headUnit = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.76, obs.h * 0.3, obs.d * 0.76), ironMat);
    headUnit.position.y = 0.68 + obs.h * 0.66;
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, obs.h * 0.9, 8), rustMat);
    pipe.position.set(obs.w * 0.28, obs.h * 0.55, obs.d * 0.24);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.14), alarmMat);
    gauge.position.set(0, obs.h * 0.52, obs.d * 0.4);
    g.add(base, drumBody, headUnit, pipe, gauge);
  } else if (obs.kind === 'well') {
    // Leaking Industrial Chemical / Oil Vat Tank
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 1.25, 14), rustMat);
    rim.position.y = 0.625;
    rim.castShadow = true;
    const sludge = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 14),
      new THREE.MeshBasicMaterial({ color: 0x162e23 }),
    );
    sludge.rotation.x = -Math.PI / 2;
    sludge.position.y = 1.18;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.24, 1.24, 0.26, 14), hazardMat);
    band.position.y = 0.85;
    g.add(rim, sludge, band);
  } else if (obs.kind === 'gravestone_cluster') {
    // Collapsed Chemical Drum & Twisted Beam Wreckage Cluster
    const slab = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.92, 0.2, obs.d * 0.92), concreteMat);
    slab.position.y = 0.1;
    const d1 = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.15, 10), drumMat);
    d1.position.set(-obs.w * 0.22, 0.72, -0.15);
    d1.rotation.z = 0.12;
    const d2 = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), rustMat);
    d2.position.set(obs.w * 0.24, 0.46, 0.22);
    d2.rotation.set(Math.PI / 2, 0.4, 0.2);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.9, 0.24, 0.24), ironMat);
    beam.position.set(0, 0.95, 0.15);
    beam.rotation.z = -0.35;
    g.add(slab, d1, d2, beam);
  } else {
    // Structural Concrete Factory Column with chipped yellow/black hazard band
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.65, obs.d), ironMat);
    base.position.y = 0.325;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.9, obs.h - 0.95, obs.d * 0.9), concreteMat);
    shaft.position.y = 0.65 + (obs.h - 0.95) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const hazardBand = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.94, 0.42, obs.d * 0.94), hazardMat);
    hazardBand.position.y = 1.6;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 1.05, 0.32, obs.d * 1.05), ironMat);
    cap.position.y = obs.h - 0.16;
    g.add(base, shaft, hazardBand, cap);
  }

  return g;
}

/** Unified map environment dispatcher */
export function buildMapEnvironment(
  scene: THREE.Scene,
  mapId: MapId,
  obstacles: Obstacle[],
  textures: ProceduralTexturePack,
): THREE.Group {
  if (mapId === 'ancient_village') {
    return buildAncientVillageEnvironment(scene, obstacles, textures);
  }
  return buildCourtyardEnvironment(scene, obstacles, textures);
}

/**
 * Helper to build a traditional Chinese dual-sloped clay-tile pitched roof with upturned corner eaves (飛簷)
 */
function buildChinesePitchedRoof(
  w: number,
  d: number,
  roofBaseY: number,
  ridgeHeight: number,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  woodMat: THREE.Material,
  damagedVariant = 0,
): THREE.Group {
  const roof = new THREE.Group();
  const alongX = w >= d;
  const spanLen = (alongX ? w : d) + 1.35;
  const halfDepth = (alongX ? d : w) * 0.5 + 0.72;
  const slopeLen = Math.hypot(halfDepth, ridgeHeight);
  const slopeAngle = Math.atan2(ridgeHeight, halfDepth);

  const orientGroup = new THREE.Group();
  if (!alongX) orientGroup.rotation.y = Math.PI / 2;

  // Front & back sloped clay-tile planes
  const slopeGeo = new THREE.BoxGeometry(spanLen, 0.22, slopeLen);
  const slopeF = new THREE.Mesh(slopeGeo, roofMat);
  slopeF.position.set(0, roofBaseY + ridgeHeight * 0.5, halfDepth * 0.5);
  slopeF.rotation.x = slopeAngle;
  slopeF.castShadow = true;
  slopeF.receiveShadow = true;

  const slopeB = new THREE.Mesh(slopeGeo, roofMat);
  slopeB.position.set(0, roofBaseY + ridgeHeight * 0.5, -halfDepth * 0.5);
  slopeB.rotation.x = -slopeAngle;
  slopeB.castShadow = true;
  slopeB.receiveShadow = true;

  // Exposed dark timber fascia & roof ridge beam (正脊)
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(spanLen + 0.45, 0.34, 0.38), ridgeMat);
  ridge.position.set(0, roofBaseY + ridgeHeight + 0.14, 0);

  // Sculpted ridge end finials (吻獸 / 翹脊)
  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), ridgeMat);
    finial.position.set(sx * (spanLen * 0.5 + 0.18), roofBaseY + ridgeHeight + 0.42, 0);
    finial.rotation.z = sx * -0.32;
    orientGroup.add(finial);
  }

  // Four upturned flying eave corner tips (飛簷翹角)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const eaveTip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.72), roofMat);
      eaveTip.position.set(sx * (spanLen * 0.5 + 0.12), roofBaseY + 0.22, sz * (halfDepth + 0.06));
      eaveTip.rotation.z = sx * 0.34;
      eaveTip.rotation.x = sz * -0.22;
      orientGroup.add(eaveTip);
    }
  }

  // Dilapidated touch: broken/tilted exposed timber rafter poking through on damaged variants
  if (damagedVariant % 2 === 1) {
    const brokenRafter = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, slopeLen * 0.9), woodMat);
    brokenRafter.position.set(spanLen * 0.24, roofBaseY + ridgeHeight * 0.58, halfDepth * 0.45);
    brokenRafter.rotation.set(slopeAngle + 0.16, 0.12, 0.18);
    orientGroup.add(brokenRafter);
  }

  // Triangular gable end wall fill (山牆) using dark timber beam frame
  const gableBeamF = new THREE.Mesh(new THREE.BoxGeometry(0.26, ridgeHeight * 0.75, halfDepth * 1.4), woodMat);
  gableBeamF.position.set(spanLen * 0.5 - 0.65, roofBaseY + ridgeHeight * 0.36, 0);
  const gableBeamB = gableBeamF.clone();
  gableBeamB.position.x = -(spanLen * 0.5 - 0.65);

  orientGroup.add(slopeF, slopeB, ridge, gableBeamF, gableBeamB);
  roof.add(orientGroup);
  return roof;
}

/** Helper to create a glowing tattered red Chinese paper lantern hanging from eaves */
function buildRedLantern(
  lanternMat: THREE.Material,
  darkWoodMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), darkWoodMat);
  cord.position.y = -0.21;
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.2 * scale, 0.08 * scale, 8), darkWoodMat);
  capTop.position.y = -0.44;
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 8), lanternMat);
  body.scale.set(1, 1.25, 1);
  body.position.y = -0.72 * scale;
  const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * scale, 0.12 * scale, 0.08 * scale, 8), darkWoodMat);
  capBot.position.y = -1.04 * scale;
  const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.06 * scale, 0.32 * scale, 6), lanternMat);
  tassel.position.y = -1.24 * scale;
  g.add(cord, capTop, body, capBot, tassel);
  return g;
}

/**
 * Build the 240m x 240m Moonlit Dilapidated Ancient Chinese Village (荒村古宅):
 * - Extended 460m outdoor muddy/mossy earthen terrain blending into misty mountain horizon (no indoor box!)
 * - Mossy flagstone village cross-roads & central octagonal ancestral plaza
 * - Pale haunted full moon & misty craggy wilderness ridge outside village boundary
 * - Natural outer perimeter: crumbling village stone boundary walls, withered cypress/dead tree forest,
 *   dark bamboo groves (InstancedMesh), and 4 monumental Village Entrance Paifang Archways (村口牌坊)
 * - Composite 3-12 part Chinese ancestral hall, decaying tile-roofed dwellings, courtyard walls,
 *   ancient stone wells, earth-god shrines, weathered gravestones, and flickering crimson paper lanterns.
 */
export function buildAncientVillageEnvironment(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  textures: ProceduralTexturePack,
): THREE.Group {
  const envGroup = new THREE.Group();

  // Shared Dilapidated Chinese Village Materials
  const earthGroundMat = new THREE.MeshStandardMaterial({
    color: 0x5c574d,
    map: textures.villageGroundColor,
    bumpMap: textures.groundBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.04,
  });
  const flagstoneMat = new THREE.MeshStandardMaterial({
    color: 0x4d5258,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.88,
    metalness: 0.08,
  });
  const brickWallMat = new THREE.MeshStandardMaterial({
    color: 0x8e8a81,
    map: textures.villageWallColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.18,
    roughness: 0.9,
    metalness: 0.05,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    color: 0x555e6d,
    map: textures.villageRoofColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.1,
    roughness: 0.78,
    metalness: 0.14,
  });
  const roofRidgeMat = new THREE.MeshStandardMaterial({
    color: 0x262a32,
    roughness: 0.82,
    metalness: 0.12,
  });
  const weatheredWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4b3526,
    map: textures.woodColor,
    roughness: 0.88,
    metalness: 0.04,
  });
  const fadedVermilionMat = new THREE.MeshStandardMaterial({
    color: 0x6b2220,
    map: textures.woodColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x221712,
    roughness: 0.9,
    metalness: 0.06,
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0x5d6065,
    map: textures.stoneColor,
    roughness: 0.86,
    metalness: 0.06,
  });
  const deadBarkMat = new THREE.MeshStandardMaterial({
    color: 0x2b241f,
    roughness: 0.95,
    metalness: 0.03,
  });
  const bambooMat = new THREE.MeshStandardMaterial({
    color: 0x2a3b2a,
    roughness: 0.76,
    metalness: 0.05,
  });
  const cragRockMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.95,
    metalness: 0.05,
  });
  const crimsonLanternMat = new THREE.MeshStandardMaterial({
    color: 0xff5a3c,
    emissive: 0xdc2626,
    emissiveIntensity: 2.1,
    roughness: 0.4,
  });
  const amberEmberMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 1.9,
    roughness: 0.35,
  });
  const wardPaperMat = new THREE.MeshStandardMaterial({
    color: 0xebd29a,
    map: textures.boundaryWard,
    emissive: 0x92400e,
    emissiveIntensity: 0.55,
    roughness: 0.82,
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
  });
  const grassBladeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const treeCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x203223,
    roughness: 0.9,
    metalness: 0.03,
  });
  const mansionFloorMat = new THREE.MeshStandardMaterial({
    color: 0x3a281d,
    map: textures.woodColor,
    bumpMap: textures.groundBump,
    bumpScale: 0.08,
    roughness: 0.84,
    metalness: 0.05,
  });
  const mansionWallMat = new THREE.MeshStandardMaterial({
    color: 0x7e7568,
    map: textures.villageWallColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.14,
    roughness: 0.88,
    metalness: 0.05,
  });
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0x6b141a,
    emissive: 0x240508,
    emissiveIntensity: 0.35,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const antiqueLacquerMat = new THREE.MeshStandardMaterial({
    color: 0x4a1618,
    map: textures.woodColor,
    emissive: 0x1c0708,
    emissiveIntensity: 0.45,
    roughness: 0.62,
    metalness: 0.14,
  });
  const antiqueGoldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb68d4c,
    emissive: 0x452d0d,
    emissiveIntensity: 0.38,
    roughness: 0.42,
    metalness: 0.65,
  });
  const dimLatticeWinMat = new THREE.MeshStandardMaterial({
    color: 0xb89660,
    emissive: 0x7c4a1a,
    emissiveIntensity: 0.58,
    roughness: 0.78,
  });

  const V_HALF = VILLAGE_ARENA_HALF; // 240m -> 480m x 480m arena (2x original!)

  // 1. Extended Outdoor Earthen Village Valley Ground (960m x 960m — never ends in a void!)
  const groundGeo = new THREE.PlaneGeometry(960, 960);
  const gUv = groundGeo.attributes.uv;
  for (let i = 0; i < gUv.count; i++) {
    gUv.setXY(i, gUv.getX(i) * 2.2, gUv.getY(i) * 2.2);
  }
  const ground = new THREE.Mesh(groundGeo, earthGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Mossy Cracked Stone Flagstone Cross-Roads (N-S & E-W main village avenues across 480m)
  // Split North-South road around the Hero 3-Story Mansion at z ∈ [-70, -38] so it leads into the front/back gates
  const roadNS_South = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.04, V_HALF + 38), flagstoneMat);
  roadNS_South.position.set(0, 0.02, (V_HALF - 38) * 0.5);
  roadNS_South.receiveShadow = true;
  const roadNS_North = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.04, V_HALF - 70), flagstoneMat);
  roadNS_North.position.set(0, 0.02, -(V_HALF + 70) * 0.5);
  roadNS_North.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.BoxGeometry(V_HALF * 2.04, 0.04, 9.2), flagstoneMat);
  roadEW.position.set(0, 0.022, 0);
  roadEW.receiveShadow = true;
  // Secondary village stone ring lanes at ±120m
  const laneN = new THREE.Mesh(new THREE.BoxGeometry(V_HALF * 1.6, 0.03, 5.2), flagstoneMat);
  laneN.position.set(0, 0.016, -120);
  const laneS = new THREE.Mesh(new THREE.BoxGeometry(V_HALF * 1.6, 0.03, 5.2), flagstoneMat);
  laneS.position.set(0, 0.016, 120);
  const laneW = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.03, V_HALF * 1.6), flagstoneMat);
  laneW.position.set(-120, 0.016, 0);
  const laneE = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.03, V_HALF * 1.6), flagstoneMat);
  laneE.position.set(120, 0.016, 0);
  envGroup.add(roadNS_South, roadNS_North, roadEW, laneN, laneS, laneW, laneE);

  // Central Octagonal Ancestral Stone Plaza (y = 0.03, clear spawn courtyard)
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(16.6, 17.4, 0.06, 8), flagstoneMat);
  plazaDisc.position.set(0, 0.03, 0);
  plazaDisc.receiveShadow = true;
  const ritualRing = new THREE.Mesh(
    new THREE.RingGeometry(11.6, 12.2, 8),
    new THREE.MeshBasicMaterial({
      color: 0x7f1d1d,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    }),
  );
  ritualRing.rotation.x = -Math.PI / 2;
  ritualRing.position.y = 0.065;
  envGroup.add(plazaDisc, ritualRing);

  // 2. Haunting Moonlit Night Sky: Pale Full Moon with Soft Radial Glow Sprite high above the 3-Story Mansion
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-28, 178, -360);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(13.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xdce8fa, fog: false, depthWrite: false }),
  );
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    const grad = hctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(220, 234, 255, 0.52)');
    grad.addColorStop(0.32, 'rgba(154, 182, 224, 0.22)');
    grad.addColorStop(0.68, 'rgba(92, 120, 168, 0.06)');
    grad.addColorStop(1, 'rgba(40, 56, 86, 0)');
    hctx.fillStyle = grad;
    hctx.fillRect(0, 0, 128, 128);
  }
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;
  const moonHaloSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  moonHaloSprite.scale.set(126, 126, 1);
  moonHaloSprite.position.z = -0.6;
  moonGroup.add(moonHaloSprite, moonDisc);
  moonGroup.lookAt(0, 14, 20);
  envGroup.add(moonGroup);

  // ═══════════════════════════════════════════════════════════════════════════
  // 2B. HERO ENTERABLE 3-STORY ANCIENT CHINESE MANSION (陰宅三層古樓)
  //     Footprint: x ∈ [-22, 22], z ∈ [-70, -38] (44m × 32m)
  //     1F (y=0) -> 2F (y=4.8) -> 3F (y=9.6) -> Triple-tier upturned roof (14.4+)
  //     4 interior wooden staircases + 4 open 3F jump-out windows!
  // ═══════════════════════════════════════════════════════════════════════════
  const mansionGroup = new THREE.Group();
  const MB = VILLAGE_MANSION_BOUNDS;

  // Ground stone foundation terrace & interior stone floor (flush 0.04m height so doorway steps feel seamless)
  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(MB.w + 3.2, 0.05, MB.d + 3.2),
    stonePlinthMat,
  );
  terrace.position.set(MB.cx, 0.025, MB.cz);
  terrace.receiveShadow = true;
  const interiorFloor1F = new THREE.Mesh(
    new THREE.BoxGeometry(MB.w - 0.6, 0.04, MB.d - 0.6),
    flagstoneMat,
  );
  interiorFloor1F.position.set(MB.cx, 0.045, MB.cz);
  interiorFloor1F.receiveShadow = true;
  mansionGroup.add(terrace, interiorFloor1F);

  // Exterior corner & facade vermilion structural columns spanning all 3 stories
  const cornerXs = [MB.minX + 0.4, -10.5, 10.5, MB.maxX - 0.4];
  const cornerZs = [MB.minZ + 0.4, -54, MB.maxZ - 0.4];
  for (const cx of cornerXs) {
    for (const cz of cornerZs) {
      const isEdge =
        cx === MB.minX + 0.4 ||
        cx === MB.maxX - 0.4 ||
        cz === MB.minZ + 0.4 ||
        cz === MB.maxZ - 0.4;
      if (!isEdge) continue;
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, VILLAGE_MANSION_ROOF_Y, 8),
        fadedVermilionMat,
      );
      col.position.set(cx, VILLAGE_MANSION_ROOF_Y * 0.5, cz);
      col.castShadow = true;
      mansionGroup.add(col);
    }
  }

  // Grand South Entrance Portico & Clan Plaque framing the open 6m 1F doorway (z = -38)
  const portico = new THREE.Group();
  portico.position.set(0, 0, MB.maxZ + 1.4);
  for (const sx of [-3.7, 3.7]) {
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.1), stonePlinthMat);
    pBase.position.set(sx, 0.325, 0);
    const pCol = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.4, 8), fadedVermilionMat);
    pCol.position.set(sx, 2.55, 0);
    portico.add(pBase, pCol);
  }
  const porticoLintel = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.65, 0.8), darkWoodMat);
  porticoLintel.position.set(0, 4.45, 0);
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.25, 0.28), antiqueGoldTrimMat);
  plaqueFrame.position.set(0, 4.55, 0.34);
  const plaqueFace = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.88, 0.32), antiqueLacquerMat);
  plaqueFace.position.set(0, 4.55, 0.36);
  const porticoRoof = buildChinesePitchedRoof(
    10.4,
    3.2,
    4.75,
    1.15,
    roofTileMat,
    roofRidgeMat,
    darkWoodMat,
    0,
  );
  const entLanL = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.2);
  entLanL.position.set(-3.1, 4.15, 0.75);
  const entLanR = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.2);
  entLanR.position.set(3.1, 4.15, 0.75);
  portico.add(porticoLintel, plaqueFrame, plaqueFace, porticoRoof, entLanL, entLanR);
  mansionGroup.add(portico);

  // Walkable 2F (y = 4.8) & 3F (y = 9.6) wooden plank floor decks (1:1 synced with VILLAGE_ELEVATED_DECKS)
  const deckThickness = 0.36;
  for (const deck of VILLAGE_ELEVATED_DECKS) {
    const floorY = deck.y ?? VILLAGE_FLOOR_2_Y;
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(deck.w, deckThickness, deck.d),
      mansionFloorMat,
    );
    slab.position.set(deck.x, floorY - deckThickness * 0.5, deck.z);
    slab.receiveShadow = true;
    slab.castShadow = true;
    mansionGroup.add(slab);

    // Underside timber joist trim beams for authentic ancient wood hall look
    const joist = new THREE.Mesh(
      new THREE.BoxGeometry(deck.w - 0.2, 0.22, 0.32),
      darkWoodMat,
    );
    joist.position.set(deck.x, floorY - deckThickness - 0.08, deck.z);
    mansionGroup.add(joist);
  }

  // 4 Interior Wooden Staircases (1:1 synced with VILLAGE_RAMP_ZONES: 1F↔2F & 2F↔3F)
  for (const ramp of VILLAGE_RAMP_ZONES) {
    const startY = ramp.yLow ?? 0;
    const endY = ramp.yHigh ?? VILLAGE_FLOOR_2_Y;
    const steps = 14;
    const stairGroup = new THREE.Group();
    const rise = endY - startY;
    const alongZ = ramp.axis === 'z';
    const runLen = alongZ ? ramp.d : ramp.w;
    const stairWidth = alongZ ? ramp.w : ramp.d;
    const stepDepth = runLen / steps;
    const stepThick = Math.max(0.18, rise / steps + 0.06);

    for (let s = 0; s < steps; s++) {
      const frac = (s + 0.5) / steps;
      const y = startY + frac * rise;
      const offset = (frac - 0.5) * runLen * ramp.dir;
      const tread = new THREE.Mesh(
        new THREE.BoxGeometry(
          alongZ ? stairWidth - 0.2 : stepDepth + 0.12,
          stepThick,
          alongZ ? stepDepth + 0.12 : stairWidth - 0.2,
        ),
        mansionFloorMat,
      );
      tread.position.set(
        ramp.x + (alongZ ? 0 : offset),
        y - stepThick * 0.5,
        ramp.z + (alongZ ? offset : 0),
      );
      tread.receiveShadow = true;
      tread.castShadow = true;
      stairGroup.add(tread);
    }

    // Slanted dark timber side stringers & crimson handrails
    const diagLen = Math.hypot(runLen, rise);
    const slopeAngle = Math.atan2(rise, runLen);
    for (const side of [-1, 1]) {
      const sideOff = side * (stairWidth * 0.5 - 0.14);
      const stringer = new THREE.Mesh(
        new THREE.BoxGeometry(alongZ ? 0.22 : diagLen, 0.34, alongZ ? diagLen : 0.22),
        darkWoodMat,
      );
      const handrail = new THREE.Mesh(
        new THREE.BoxGeometry(alongZ ? 0.16 : diagLen, 0.14, alongZ ? diagLen : 0.16),
        fadedVermilionMat,
      );
      stringer.position.set(
        ramp.x + (alongZ ? sideOff : 0),
        (startY + endY) * 0.5 - 0.1,
        ramp.z + (alongZ ? 0 : sideOff),
      );
      handrail.position.set(
        ramp.x + (alongZ ? sideOff : 0),
        (startY + endY) * 0.5 + 0.95,
        ramp.z + (alongZ ? 0 : sideOff),
      );
      if (alongZ) {
        stringer.rotation.x = -slopeAngle * ramp.dir;
        handrail.rotation.x = -slopeAngle * ramp.dir;
      } else {
        stringer.rotation.z = slopeAngle * ramp.dir;
        handrail.rotation.z = slopeAngle * ramp.dir;
      }
      stairGroup.add(stringer, handrail);
    }

    // Glowing lantern beacon at top of each staircase so players find stairs fast during chases!
    const topX = ramp.x + (alongZ ? 0 : (runLen * 0.45) * ramp.dir);
    const topZ = ramp.z + (alongZ ? (runLen * 0.45) * ramp.dir : 0);
    const stairLantern = buildRedLantern(crimsonLanternMat, darkWoodMat, 0.88);
    stairLantern.position.set(topX, endY + 3.4, topZ);
    stairGroup.add(stairLantern);

    mansionGroup.add(stairGroup);
  }

  // 4 Open 3F Jump-Out Window Frames (1:1 synced with VILLAGE_3F_WINDOWS!)
  // Clear vermilion frames, low sill (0.14m), torn crimson side curtains & glowing exit lanterns!
  for (const win of VILLAGE_3F_WINDOWS) {
    const wg = new THREE.Group();
    wg.position.set(win.x, VILLAGE_FLOOR_3_Y, win.z);
    const alongX = win.side === 'south' || win.side === 'north';
    if (!alongX) wg.rotation.y = Math.PI / 2;
    const outSign = win.side === 'south' || win.side === 'east' ? 1 : -1;

    // Low wooden sill (purely visual — walkable straight out!)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(win.width + 0.4, 0.16, 1.05), darkWoodMat);
    sill.position.set(0, 0.08, 0);
    // Left & right carved vermilion jambs
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.8, 0.92), fadedVermilionMat);
    jambL.position.set(-win.width * 0.5, 1.9, 0);
    const jambR = jambL.clone();
    jambR.position.x = win.width * 0.5;
    // Upper lintel beam & decorative wooden transom bar (at y = 3.55m — well above head height!)
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(win.width + 0.9, 0.52, 1.15), darkWoodMat);
    lintel.position.set(0, 3.75, 0);
    // Torn crimson silk curtains framing the window edges (leaving wide center open to leap through!)
    const drapeL = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.8), curtainMat);
    drapeL.position.set(-win.width * 0.5 + 0.55, 2.2, 0.3 * outSign);
    drapeL.rotation.y = 0.25;
    const drapeR = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.8), curtainMat);
    drapeR.position.set(win.width * 0.5 - 0.55, 2.2, 0.3 * outSign);
    drapeR.rotation.y = -0.25;
    // Small exterior wooden escape ledge & bright twin lanterns marking the jump-out window
    const outLedge = new THREE.Mesh(new THREE.BoxGeometry(win.width + 0.6, 0.2, 0.95), weatheredWoodMat);
    outLedge.position.set(0, -0.05, 0.72 * outSign);
    const lanInside = buildRedLantern(amberEmberMat, darkWoodMat, 0.85);
    lanInside.position.set(0, 3.45, -0.65 * outSign);
    const lanOutside = buildRedLantern(crimsonLanternMat, darkWoodMat, 0.95);
    lanOutside.position.set(0, 3.45, 0.95 * outSign);

    wg.add(sill, jambL, jambR, lintel, drapeL, drapeR, outLedge, lanInside, lanOutside);
    mansionGroup.add(wg);
  }

  // Subtle Dim Paper-Lattice Decorative Windows on 2F South & North Facades (visually distinguishes 2F vs open 3F escape windows)
  for (const fx of [-13.5, -5.5, 5.5, 13.5]) {
    for (const fz of [MB.maxZ + 0.08, MB.minZ - 0.08]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 0.14), darkWoodMat);
      wf.position.set(fx, VILLAGE_FLOOR_2_Y + 2.35, fz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 0.18), dimLatticeWinMat);
      pane.position.set(fx, VILLAGE_FLOOR_2_Y + 2.35, fz);
      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.22), darkWoodMat);
      mullionV.position.set(fx, VILLAGE_FLOOR_2_Y + 2.35, fz);
      const mullionH = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.22), darkWoodMat);
      mullionH.position.set(fx, VILLAGE_FLOOR_2_Y + 2.35, fz);
      mansionGroup.add(wf, pane, mullionV, mullionH);
    }
  }

  // Interior Attic Ceiling Beams at y = 14.2m (sheltering 3F) & Triple-Tier Upturned Chinese Eaves
  const ceilingSlab = new THREE.Mesh(
    new THREE.BoxGeometry(MB.w + 0.4, 0.34, MB.d + 0.4),
    darkWoodMat,
  );
  ceilingSlab.position.set(MB.cx, VILLAGE_MANSION_ROOF_Y - 0.15, MB.cz);
  mansionGroup.add(ceilingSlab);

  // Helper to wrap an upturned perimeter tile skirt eave around a floor tier
  const addWrapEave = (eaveY: number, spanW: number, spanD: number, overhang: number) => {
    const skirtThick = 0.22;
    const eFront = new THREE.Mesh(new THREE.BoxGeometry(spanW + overhang * 2, skirtThick, overhang), roofTileMat);
    eFront.position.set(MB.cx, eaveY, MB.cz + spanD * 0.5 + overhang * 0.42);
    eFront.rotation.x = 0.26;
    const eBack = eFront.clone();
    eBack.position.z = MB.cz - spanD * 0.5 - overhang * 0.42;
    eBack.rotation.x = -0.26;
    const eLeft = new THREE.Mesh(new THREE.BoxGeometry(overhang, skirtThick, spanD + overhang * 2), roofTileMat);
    eLeft.position.set(MB.cx - spanW * 0.5 - overhang * 0.42, eaveY, MB.cz);
    eLeft.rotation.z = 0.26;
    const eRight = eLeft.clone();
    eRight.position.x = MB.cx + spanW * 0.5 + overhang * 0.42;
    eRight.rotation.z = -0.26;
    mansionGroup.add(eFront, eBack, eLeft, eRight);

    // 4 Corner flying eaves (飛簷翹角)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 1.75), roofRidgeMat);
        wing.position.set(
          MB.cx + sx * (spanW * 0.5 + overhang * 0.85),
          eaveY + 0.18,
          MB.cz + sz * (spanD * 0.5 + overhang * 0.85),
        );
        wing.rotation.set(-sz * 0.22, 0, sx * 0.22);
        mansionGroup.add(wing);
      }
    }
  };
  // Tier 1 eave (between 1F and 2F) & Tier 2 eave (between 2F and 3F)
  addWrapEave(VILLAGE_FLOOR_2_Y + 0.05, MB.w, MB.d, 2.2);
  addWrapEave(VILLAGE_FLOOR_3_Y + 0.05, MB.w, MB.d, 2.1);

  // Grand Crowning Double-Tier Hip-and-Gable Clay-Tile Roof above 3F (y = 14.4m -> 21.5m)
  const mainRoof = buildChinesePitchedRoof(
    MB.w + 2.8,
    MB.d + 2.8,
    VILLAGE_MANSION_ROOF_Y,
    4.6,
    roofTileMat,
    roofRidgeMat,
    darkWoodMat,
    0,
  );
  mainRoof.position.set(MB.cx, 0, MB.cz);
  const roofCupola = new THREE.Mesh(new THREE.BoxGeometry(18, 2.1, 10), fadedVermilionMat);
  roofCupola.position.set(MB.cx, VILLAGE_MANSION_ROOF_Y + 4.8, MB.cz);
  const topRoof = buildChinesePitchedRoof(
    20,
    12,
    VILLAGE_MANSION_ROOF_Y + 5.75,
    2.8,
    roofTileMat,
    roofRidgeMat,
    darkWoodMat,
    1,
  );
  topRoof.position.set(MB.cx, 0, MB.cz);
  mansionGroup.add(mainRoof, roofCupola, topRoof);

  // Hanging Atmospheric Interior Lanterns on 1F, 2F & 3F (zero extra shader cost, high visual readability)
  const interiorLanterns: Array<[number, number, number]> = [
    [0, 3.85, -46],
    [-9, 3.85, -54],
    [9, 3.85, -54],
    [0, VILLAGE_FLOOR_2_Y + 3.85, -46],
    [0, VILLAGE_FLOOR_2_Y + 3.85, -59],
    [0, VILLAGE_FLOOR_3_Y + 3.85, -48],
    [-11, VILLAGE_FLOOR_3_Y + 3.85, -54],
    [11, VILLAGE_FLOOR_3_Y + 3.85, -54],
  ];
  for (const [lx, ly, lz] of interiorLanterns) {
    const lan = buildRedLantern(crimsonLanternMat, darkWoodMat, 0.92);
    lan.position.set(lx, ly, lz);
    mansionGroup.add(lan);
  }
  envGroup.add(mansionGroup);

  // 3. Natural & Thematic Village Outer Perimeter (±240m):
  //    Low crumbling grey-brick village boundary walls + 4 Village Paifang Archways
  const wallLen = V_HALF * 2 + 2;
  const perimH = 3.6;
  const perimSpecs = [
    { x: 0, z: -V_HALF, w: wallLen, d: 2.2 },
    { x: 0, z: V_HALF, w: wallLen, d: 2.2 },
    { x: -V_HALF, z: 0, w: 2.2, d: wallLen },
    { x: V_HALF, z: 0, w: 2.2, d: wallLen },
  ];
  for (const ps of perimSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ps.w, perimH, ps.d), brickWallMat);
    wall.position.set(ps.x, perimH * 0.5, ps.z);
    wall.receiveShadow = true;
    const coping = new THREE.Mesh(new THREE.BoxGeometry(ps.w + 0.3, 0.36, ps.d + 0.45), roofTileMat);
    coping.position.set(ps.x, perimH + 0.15, ps.z);
    envGroup.add(wall, coping);
  }

  // Four Monumental Village Entrance Paifang Archways (村口牌坊) at N/S/E/W road ends (±240m)
  const paifangLocs: Array<{ x: number; z: number; rotY: number }> = [
    { x: 0, z: -V_HALF + 2.8, rotY: 0 },
    { x: 0, z: V_HALF - 2.8, rotY: Math.PI },
    { x: -V_HALF + 2.8, z: 0, rotY: Math.PI / 2 },
    { x: V_HALF - 2.8, z: 0, rotY: -Math.PI / 2 },
  ];
  for (const pf of paifangLocs) {
    const arch = new THREE.Group();
    arch.position.set(pf.x, 0, pf.z);
    arch.rotation.y = pf.rotY;
    for (const sx of [-5.4, 5.4]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.5), stonePlinthMat);
      base.position.set(sx, 0.575, 0);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 7.6, 8), fadedVermilionMat);
      col.position.set(sx, 4.3, 0);
      arch.add(base, col);
    }
    const lintelMain = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.92, 0.85), weatheredWoodMat);
    lintelMain.position.set(0, 7.2, 0);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 0.28), darkWoodMat);
    plaque.position.set(0, 7.9, 0.25);
    const roofCap = buildChinesePitchedRoof(13.2, 2.3, 8.1, 1.55, roofTileMat, roofRidgeMat, darkWoodMat, 0);
    const lanL = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.2);
    lanL.position.set(-4.4, 6.8, 0.6);
    const lanR = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.2);
    lanR.position.set(4.4, 6.8, 0.6);
    arch.add(lintelMain, plaque, roofCap, lanL, lanR);
    envGroup.add(arch);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. LUSH INSTANCED VEGETATION: Wild Weeds & Tall Grass (荒草), Overgrown Shrubs,
  //    Village & Wilderness Trees with Canopies, Wild Bamboo & Mountain Crags
  // ═══════════════════════════════════════════════════════════════════════════
  const dummy = new THREE.Object3D();
  const instColor = new THREE.Color();

  // Deterministic fast PRNG for foliage scattering (pure, consistent across multiplayer clients)
  let fSeed = 918273;
  const fRand = () => {
    fSeed = (fSeed * 1664525 + 1013904223) >>> 0;
    return fSeed / 4294967296;
  };

  // Helper: check if (x, z) is clear of main roads, plaza & Mansion interior so weeds don't poke through indoor floors
  const isOutdoorFoliageAllowed = (x: number, z: number, margin = 0): boolean => {
    if (Math.hypot(x, z) < 17.5 + margin) return false;
    if (Math.abs(x) < 5.6 + margin || Math.abs(z) < 5.6 + margin) return false;
    if (
      x > MB.minX - 2.2 - margin &&
      x < MB.maxX + 2.2 + margin &&
      z > MB.minZ - 2.2 - margin &&
      z < MB.maxZ + 2.2 + margin
    ) {
      return false;
    }
    return true;
  };

  // Build reusable crossed 3-blade wild grass tuft BufferGeometry (zero texture alpha cost, crisp silhouette!)
  const buildGrassTuftGeo = (bladeW: number, bladeH: number): THREE.BufferGeometry => {
    const positions: number[] = [];
    const normals: number[] = [];
    const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    for (const a of angles) {
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const hw = bladeW * 0.5;
      // Slightly tapered wild grass blade quad split into 2 triangles (base wide -> tip narrow + slight sway)
      const tipShift = bladeW * 0.28;
      const x0 = -hw * ca;
      const z0 = -hw * sa;
      const x1 = hw * ca;
      const z1 = hw * sa;
      const x2 = tipShift * ca;
      const z2 = tipShift * sa;
      positions.push(
        x0, 0, z0,
        x1, 0, z1,
        x2, bladeH, z2,
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      // Secondary slightly shorter offset blade for fuller wild clump
      const x3 = (-hw * 0.85) * ca - sa * 0.16;
      const z3 = (-hw * 0.85) * sa + ca * 0.16;
      const x4 = (hw * 0.85) * ca - sa * 0.16;
      const z4 = (hw * 0.85) * sa + ca * 0.16;
      const x5 = (-tipShift * 1.1) * ca - sa * 0.22;
      const z5 = (-tipShift * 1.1) * sa + ca * 0.22;
      positions.push(
        x3, 0, z3,
        x4, 0, z4,
        x5, bladeH * 0.78, z5,
      );
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    return geo;
  };

  // 4A. Wild Grass & Overgrown Weeds (荒草 — 2 InstancedMesh layers: 2,400 short + 1,300 tall reeds)
  const grassPalette = [0x445832, 0x526137, 0x36492b, 0x686239, 0x3d4f2e, 0x6e663f];
  const shortGrassCount = 2400;
  const shortGrassInst = new THREE.InstancedMesh(
    buildGrassTuftGeo(0.76, 0.84),
    grassBladeMat,
    shortGrassCount,
  );
  let placedShort = 0;
  for (let tries = 0; tries < shortGrassCount * 4 && placedShort < shortGrassCount; tries++) {
    // Cluster 68% around village yards, plaza outskirts & mansion perimeter, 32% across wider 480m fields
    const spread = fRand() < 0.68 ? 132 : V_HALF - 4;
    const gx = (fRand() * 2 - 1) * spread;
    const gz = (fRand() * 2 - 1) * spread;
    if (!isOutdoorFoliageAllowed(gx, gz, 0)) continue;
    const sc = 0.78 + fRand() * 0.98;
    dummy.position.set(gx, 0.0, gz);
    dummy.rotation.set((fRand() - 0.5) * 0.16, fRand() * Math.PI * 2, (fRand() - 0.5) * 0.16);
    dummy.scale.set(sc, sc * (0.85 + fRand() * 0.5), sc);
    dummy.updateMatrix();
    shortGrassInst.setMatrixAt(placedShort, dummy.matrix);
    instColor.setHex(grassPalette[Math.floor(fRand() * grassPalette.length)]);
    shortGrassInst.setColorAt(placedShort, instColor);
    placedShort++;
  }
  shortGrassInst.count = placedShort;
  shortGrassInst.computeBoundingSphere();
  envGroup.add(shortGrassInst);

  const tallWeedCount = 1300;
  const tallWeedInst = new THREE.InstancedMesh(
    buildGrassTuftGeo(1.02, 1.56),
    grassBladeMat,
    tallWeedCount,
  );
  let placedTall = 0;
  for (let tries = 0; tries < tallWeedCount * 4 && placedTall < tallWeedCount; tries++) {
    const spread = fRand() < 0.65 ? 142 : V_HALF - 5;
    const gx = (fRand() * 2 - 1) * spread;
    const gz = (fRand() * 2 - 1) * spread;
    if (!isOutdoorFoliageAllowed(gx, gz, 0.35)) continue;
    const sc = 0.84 + fRand() * 0.88;
    dummy.position.set(gx, 0.0, gz);
    dummy.rotation.set((fRand() - 0.5) * 0.22, fRand() * Math.PI * 2, (fRand() - 0.5) * 0.22);
    dummy.scale.set(sc, sc * (0.88 + fRand() * 0.45), sc);
    dummy.updateMatrix();
    tallWeedInst.setMatrixAt(placedTall, dummy.matrix);
    instColor.setHex(grassPalette[Math.floor(fRand() * grassPalette.length)]);
    tallWeedInst.setColorAt(placedTall, instColor);
    placedTall++;
  }
  tallWeedInst.count = placedTall;
  tallWeedInst.computeBoundingSphere();
  envGroup.add(tallWeedInst);

  // 4B. Overgrown Shrubs & Wild Bushes (灌木叢 — 420 InstancedMesh bushes across courtyards & roadsides)
  const bushPalette = [0x263824, 0x304229, 0x1e2e1f, 0x3b482c, 0x2b3b28];
  const bushCount = 420;
  const bushInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.85, 0),
    foliageMat,
    bushCount,
  );
  let placedBushes = 0;
  for (let tries = 0; tries < bushCount * 4 && placedBushes < bushCount; tries++) {
    const spread = fRand() < 0.62 ? 155 : V_HALF - 6;
    const bx = (fRand() * 2 - 1) * spread;
    const bz = (fRand() * 2 - 1) * spread;
    if (!isOutdoorFoliageAllowed(bx, bz, 1.4)) continue;
    // Skip right on top of solid building interiors so bushes cluster organically around yards
    let insideHouse = false;
    for (const o of obstacles) {
      if ((o.floor ?? 0) !== 0) continue;
      if (Math.abs(bx - o.x) < o.w * 0.46 && Math.abs(bz - o.z) < o.d * 0.46) {
        insideHouse = true;
        break;
      }
    }
    if (insideHouse) continue;
    const sx = 0.85 + fRand() * 1.15;
    const sy = 0.55 + fRand() * 0.65;
    const sz = 0.85 + fRand() * 1.15;
    dummy.position.set(bx, sy * 0.46, bz);
    dummy.rotation.set((fRand() - 0.5) * 0.25, fRand() * Math.PI * 2, (fRand() - 0.5) * 0.25);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    bushInst.setMatrixAt(placedBushes, dummy.matrix);
    instColor.setHex(bushPalette[Math.floor(fRand() * bushPalette.length)]);
    bushInst.setColorAt(placedBushes, instColor);
    placedBushes++;
  }
  bushInst.count = placedBushes;
  bushInst.computeBoundingSphere();
  envGroup.add(bushInst);

  // 4C. Dense Outer Forest & Roadside Village Trees (340 trees: trunk + forked branch + dark moonlit canopy)
  const outerTrees: Array<{ x: number; z: number; h: number; lean: number; rot: number; hasCanopy: boolean }> = [];
  // 260 outer wilderness trees surrounding the expanded ±240m village walls
  for (let i = 0; i < 260; i++) {
    const side = i % 4;
    const t = ((i * 53.7) % (V_HALF * 2 + 40)) - (V_HALF + 20);
    const depth = V_HALF + 5 + ((i * 23.3) % 68);
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? -depth : depth;
    const z = side === 0 ? -depth : side === 1 ? depth : t;
    outerTrees.push({
      x,
      z,
      h: 8.5 + (i % 8) * 1.65,
      lean: ((i % 5) - 2) * 0.055,
      rot: i * 1.17,
      hasCanopy: i % 3 !== 0,
    });
  }
  // 80 decorative scenic trees along outer village greenbelts (well outside playable obstacle cores)
  for (let i = 0; i < 80; i++) {
    const ang = (i / 80) * Math.PI * 2 + 0.13;
    const rad = 185 + (i % 5) * 11;
    const tx = Math.cos(ang) * rad;
    const tz = Math.sin(ang) * rad;
    if (Math.abs(tx) < 12 || Math.abs(tz) < 12) continue;
    outerTrees.push({
      x: tx,
      z: tz,
      h: 7.4 + (i % 6) * 1.4,
      lean: ((i % 5) - 2) * 0.05,
      rot: i * 1.9,
      hasCanopy: true,
    });
  }
  const treeTrunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.54, 1, 7),
    deadBarkMat,
    outerTrees.length,
  );
  const treeBranchInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.2, 1, 5),
    deadBarkMat,
    outerTrees.length,
  );
  const canopyTrees = outerTrees.filter((t) => t.hasCanopy);
  const treeCanopyInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(3.1, 0),
    foliageMat,
    canopyTrees.length,
  );
  let canopyIdx = 0;
  outerTrees.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.h * 0.5, tr.z);
    dummy.rotation.set(tr.lean, tr.rot, tr.lean * 0.7);
    dummy.scale.set(1, tr.h, 1);
    dummy.updateMatrix();
    treeTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tr.x + Math.cos(tr.rot) * 1.0, tr.h * 0.74, tr.z + Math.sin(tr.rot) * 1.0);
    dummy.rotation.set(0.7, tr.rot, 0.55);
    dummy.scale.set(1, tr.h * 0.44, 1);
    dummy.updateMatrix();
    treeBranchInst.setMatrixAt(idx, dummy.matrix);

    if (tr.hasCanopy) {
      const cScale = 0.85 + (idx % 4) * 0.22;
      dummy.position.set(tr.x, tr.h * 0.92, tr.z);
      dummy.rotation.set(0, tr.rot, 0);
      dummy.scale.set(cScale * 1.15, cScale * 0.72, cScale * 1.15);
      dummy.updateMatrix();
      treeCanopyInst.setMatrixAt(canopyIdx, dummy.matrix);
      instColor.setHex(bushPalette[idx % bushPalette.length]);
      treeCanopyInst.setColorAt(canopyIdx, instColor);
      canopyIdx++;
    }
  });
  treeTrunkInst.computeBoundingSphere();
  treeBranchInst.computeBoundingSphere();
  treeCanopyInst.computeBoundingSphere();
  envGroup.add(treeTrunkInst, treeBranchInst, treeCanopyInst);

  // 4D. Wild Bamboo Stands scattered near perimeter walls & streams (220 stalks)
  const wildBambooCount = 220;
  const wildBambooInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.12, 1, 6),
    bambooMat,
    wildBambooCount,
  );
  for (let i = 0; i < wildBambooCount; i++) {
    const clusterIdx = Math.floor(i / 8);
    const ca = clusterIdx * 1.618 * Math.PI * 2;
    const cr = 72 + ((clusterIdx * 41) % 156);
    const bx = Math.cos(ca) * cr + (fRand() - 0.5) * 4.2;
    const bz = Math.sin(ca) * cr + (fRand() - 0.5) * 4.2;
    const bh = 4.6 + fRand() * 4.5;
    if (!isOutdoorFoliageAllowed(bx, bz, 2.0)) {
      dummy.position.set(0, -40, 0);
      dummy.scale.set(0, 0, 0);
    } else {
      dummy.position.set(bx, bh * 0.5, bz);
      dummy.rotation.set((fRand() - 0.5) * 0.14, fRand() * Math.PI * 2, (fRand() - 0.5) * 0.14);
      dummy.scale.set(1, bh, 1);
    }
    dummy.updateMatrix();
    wildBambooInst.setMatrixAt(i, dummy.matrix);
  }
  wildBambooInst.computeBoundingSphere();
  envGroup.add(wildBambooInst);

  // Outer Silhouetted Craggy Mountain Mounds framing the expanded 480m valley
  const cragCount = 44;
  const cragInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(28, 52, 6),
    cragRockMat,
    cragCount,
  );
  for (let i = 0; i < cragCount; i++) {
    const ang = (i / cragCount) * Math.PI * 2;
    const rad = 310 + (i % 5) * 18;
    const hScale = 0.9 + (i % 5) * 0.42;
    const rScale = 1.1 + (i % 3) * 0.5;
    dummy.position.set(Math.cos(ang) * rad, 22 * hScale, Math.sin(ang) * rad);
    dummy.rotation.set(0, ang * 1.7, 0);
    dummy.scale.set(rScale, hScale, rScale);
    dummy.updateMatrix();
    cragInst.setMatrixAt(i, dummy.matrix);
  }
  cragInst.computeBoundingSphere();
  envGroup.add(cragInst);

  // 5. Roadside Weathered Wooden Lantern Posts along the Expanded Crossroads
  const lanternPosts: Array<[number, number]> = [
    [-7.5, -24],
    [7.5, -24],
    [-7.5, 24],
    [7.5, 24],
    [-30, -7.2],
    [30, -7.2],
    [-30, 7.2],
    [30, 7.2],
    [-7.5, -92],
    [7.5, -92],
    [-7.5, 76],
    [7.5, 76],
    [-7.5, -156],
    [7.5, 156],
    [-86, 7.2],
    [86, -7.2],
    [-162, 7.2],
    [162, -7.2],
  ];
  for (const [lx, lz] of lanternPosts) {
    const post = new THREE.Group();
    post.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.5, 7), darkWoodMat);
    pole.position.y = 2.25;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), darkWoodMat);
    arm.position.set(lx < 0 ? 0.45 : -0.45, 4.3, 0);
    const lan = buildRedLantern(crimsonLanternMat, darkWoodMat, 0.92);
    lan.position.set(lx < 0 ? 0.9 : -0.9, 4.28, 0);
    post.add(pole, arm, lan);
    envGroup.add(post);
  }

  // Strategic Low-Count Atmospheric Crimson/Amber PointLights (3 max — fast shader budget, vivid mansion & plaza glow)
  const villageLights: Array<[number, number, number, number, number, number]> = [
    [0, 5.4, -34, 0xe11d48, 38, 68],                        // Mansion grand portico crimson glow
    [0, 3.6, -54, 0xf59e0b, 32, 48],                        // Mansion 1F interior hall lantern light
    [0, VILLAGE_FLOOR_3_Y + 3.4, -54, 0xfb7185, 34, 52],    // Mansion 3F upper chamber eerie red glow
  ];
  for (const [lx, ly, lz, color, intensity, dist] of villageLights) {
    const pt = new THREE.PointLight(color, intensity, dist, 1.35);
    pt.position.set(lx, ly, lz);
    envGroup.add(pt);
  }

  // 6. Drifting Ghostly Will-o'-the-Wisps (荒村鬼火) floating across expanded alleys & graveyards
  const wispGroup = new THREE.Group();
  wispGroup.name = 'wisps';
  const jadeWispMat = new THREE.MeshBasicMaterial({
    color: 0x6ee7b7,
    transparent: true,
    opacity: 0.46,
  });
  const amberWispMat = new THREE.MeshBasicMaterial({
    color: 0xfb923c,
    transparent: true,
    opacity: 0.38,
  });
  for (let w = 0; w < 44; w++) {
    const ang = (w / 44) * Math.PI * 2;
    const dist = 22 + (w % 7) * 30;
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 7, 7),
      w % 3 === 0 ? amberWispMat : jadeWispMat,
    );
    wisp.position.set(Math.cos(ang) * dist, 1.5 + (w % 4) * 1.15, Math.sin(ang) * dist);
    wisp.userData = { baseY: wisp.position.y, phase: w * 0.92 };
    wispGroup.add(wisp);
  }
  envGroup.add(wispGroup);

  // 7. Scattered Ruined Courtyard Clutter (fallen roof tiles & mossy rocks, zero collision)
  const debrisCount = 180;
  const tileDebrisInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.58, 0.11, 0.44),
    roofTileMat,
    debrisCount,
  );
  for (let i = 0; i < debrisCount; i++) {
    const ang = i * 2.13;
    const rad = 20 + ((i * 37.9) % 205);
    const dx = Math.cos(ang) * rad;
    const dz = Math.sin(ang) * rad;
    if (!isOutdoorFoliageAllowed(dx, dz, 0)) {
      dummy.position.set(0, -40, 0);
      dummy.scale.set(0, 0, 0);
    } else {
      dummy.position.set(dx, 0.05, dz);
      dummy.rotation.set((i % 3) * 0.14, ang, (i % 2) * 0.12);
      dummy.scale.set(0.8 + (i % 3) * 0.38, 1, 0.8 + (i % 4) * 0.28);
    }
    dummy.updateMatrix();
    tileDebrisInst.setMatrixAt(i, dummy.matrix);
  }
  tileDebrisInst.computeBoundingSphere();
  envGroup.add(tileDebrisInst);

  // 8. Composite 3D Dilapidated Chinese Village & 3-Story Mansion Structures (1:1 matched to collision boxes)
  for (const obs of obstacles) {
    const group = buildVillageObstacleGroup(
      obs,
      brickWallMat,
      mansionWallMat,
      roofTileMat,
      roofRidgeMat,
      weatheredWoodMat,
      fadedVermilionMat,
      darkWoodMat,
      stonePlinthMat,
      bambooMat,
      deadBarkMat,
      treeCanopyMat,
      crimsonLanternMat,
      amberEmberMat,
      wardPaperMat,
    );
    group.position.set(obs.x, getFloorSurfaceY(obs.floor ?? 0, 'ancient_village'), obs.z);
    envGroup.add(group);
  }

  scene.add(envGroup);
  return envGroup;
}

/** Build composite multi-part dilapidated ancient Chinese village & mansion obstacle grounded at local y=0 */
function buildVillageObstacleGroup(
  obs: Obstacle,
  brickMat: THREE.Material,
  mansionWallMat: THREE.Material,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  woodMat: THREE.Material,
  vermilionMat: THREE.Material,
  darkWoodMat: THREE.Material,
  stoneMat: THREE.Material,
  bambooMat: THREE.Material,
  barkMat: THREE.Material,
  canopyMat: THREE.Material,
  lanternMat: THREE.Material,
  emberMat: THREE.Material,
  wardMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (obs.kind === 'mansion_wall') {
    // Architectural Mansion Wall / Partition / Stairwell Guardrail (古樓青磚木構牆體)
    if (obs.h <= 1.6) {
      // Stairwell wooden balustrade / railing
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.2, obs.d), darkWoodMat);
      railBot.position.y = 0.1;
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.18, obs.d + 0.08), vermilionMat);
      railTop.position.y = obs.h - 0.09;
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w * 0.96, obs.h - 0.3, obs.d * 0.65),
        woodMat,
      );
      panel.position.y = obs.h * 0.5;
      g.add(railBot, panel, railTop);
    } else {
      const dadoH = Math.min(1.25, obs.h * 0.28);
      const dado = new THREE.Mesh(new THREE.BoxGeometry(obs.w, dadoH, obs.d), stoneMat);
      dado.position.y = dadoH * 0.5;
      dado.receiveShadow = true;

      const upperH = obs.h - dadoH - 0.28;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w * 0.98, upperH, obs.d * 0.96),
        obs.variant === 0 ? brickMat : mansionWallMat,
      );
      body.position.y = dadoH + upperH * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;

      const crownBeam = new THREE.Mesh(
        new THREE.BoxGeometry(obs.w + 0.06, 0.28, obs.d + 0.12),
        darkWoodMat,
      );
      crownBeam.position.y = obs.h - 0.14;
      g.add(dado, body, crownBeam);

      // Decorative vertical timber studs along wide mansion walls
      const alongX = obs.w >= obs.d;
      const span = alongX ? obs.w : obs.d;
      if (span >= 5.5) {
        const studCount = Math.min(4, Math.floor(span / 4.2));
        for (let i = 1; i <= studCount; i++) {
          const offset = -span * 0.5 + (i / (studCount + 1)) * span;
          const stud = new THREE.Mesh(
            new THREE.BoxGeometry(alongX ? 0.22 : obs.w + 0.08, obs.h, alongX ? obs.d + 0.08 : 0.22),
            vermilionMat,
          );
          stud.position.set(alongX ? offset : 0, obs.h * 0.5, alongX ? 0 : offset);
          g.add(stud);
        }
      }
    }
  } else if (obs.kind === 'mansion_pillar') {
    // Carved Stone Drum Base + Vermilion Timber Column + Dougong Capital
    const r = Math.min(obs.w, obs.d) * 0.44;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 1.24, 0.55, 8), stoneMat);
    base.position.y = 0.275;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.78, r * 0.88, obs.h - 0.95, 10), vermilionMat);
    shaft.position.y = 0.55 + (obs.h - 0.95) * 0.5;
    shaft.castShadow = true;
    const capital = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 1.12, 0.42, obs.d * 1.12), darkWoodMat);
    capital.position.y = obs.h - 0.21;
    g.add(base, shaft, capital);
  } else if (obs.kind === 'mansion_screen') {
    // Carved Antique Folding Lacquer Room Divider Screen (古宅雕花紅木屏風)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.26, obs.d + 0.28), darkWoodMat);
    foot.position.y = 0.13;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(obs.w, obs.h - 0.26, obs.d), darkWoodMat);
    frame.position.y = 0.26 + (obs.h - 0.26) * 0.5;
    frame.castShadow = true;
    const panels = 4;
    const pw = (obs.w - 0.42) / panels;
    for (let i = 0; i < panels; i++) {
      const px = -obs.w * 0.5 + 0.21 + (i + 0.5) * pw;
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(pw - 0.09, obs.h * 0.72, obs.d + 0.04),
        vermilionMat,
      );
      leaf.position.set(px, obs.h * 0.54, 0);
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(pw - 0.22, obs.h * 0.58, obs.d + 0.07),
        woodMat,
      );
      border.position.set(px, obs.h * 0.54, 0);
      g.add(leaf, border);
    }
    g.add(foot, frame);
  } else if (obs.kind === 'pavilion') {
    // Hexagonal Ancient Chinese Courtyard Pavilion (荒村六角涼亭)
    const rad = Math.min(obs.w, obs.d) * 0.48;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, 0.65, 6), stoneMat);
    plinth.position.y = 0.325;
    plinth.receiveShadow = true;
    const colH = Math.max(3.2, obs.h * 0.52);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, colH, 8), vermilionMat);
      col.position.set(Math.cos(a) * rad * 0.78, 0.65 + colH * 0.5, Math.sin(a) * rad * 0.78);
      col.castShadow = true;
      g.add(col);
    }
    const benchRing = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad * 0.82, 0.55, 6, 1, true), woodMat);
    benchRing.position.y = 0.95;
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(rad * 1.32, 1.9, 6), roofMat);
    lowerRoof.position.y = 0.65 + colH + 0.85;
    lowerRoof.castShadow = true;
    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.82, 1.65, 6), roofMat);
    upperRoof.position.y = 0.65 + colH + 2.3;
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), ridgeMat);
    finial.position.y = 0.65 + colH + 3.25;
    const lan = buildRedLantern(lanternMat, darkWoodMat, 1.05);
    lan.position.set(0, 0.65 + colH - 0.15, 0);
    g.add(plinth, benchRing, lowerRoof, upperRoof, finial, lan);
  } else if (obs.kind === 'watchtower') {
    // Tall 2-Story Village Brick & Timber Watchtower (古村更樓/碉樓)
    const baseH = obs.h * 0.55;
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.94, baseH, obs.d * 0.94), brickMat);
    base.position.y = baseH * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;

    const balcony = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 1.0, 0.42, obs.d + 1.0), darkWoodMat);
    balcony.position.y = baseH + 0.21;

    const upperH = obs.h * 0.28;
    const upper = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.78, upperH, obs.d * 0.78), vermilionMat);
    upper.position.y = baseH + 0.42 + upperH * 0.5;
    upper.castShadow = true;

    // 4 upper corner wooden posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, upperH + 0.4, 0.24), darkWoodMat);
        post.position.set(sx * (obs.w * 0.46), baseH + 0.42 + upperH * 0.5, sz * (obs.d * 0.46));
        g.add(post);
      }
    }

    // Glowing watch slit window + top pitched roof + warning red lantern
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, obs.d * 0.84), emberMat);
    slit.position.set(0, baseH + 0.42 + upperH * 0.52, 0);
    const roof = buildChinesePitchedRoof(
      obs.w + 1.2,
      obs.d + 1.2,
      baseH + 0.42 + upperH,
      2.2,
      roofMat,
      ridgeMat,
      darkWoodMat,
      0,
    );
    const lan = buildRedLantern(lanternMat, darkWoodMat, 1.1);
    lan.position.set(0, baseH + 0.1, obs.d * 0.5 + 0.55);
    g.add(base, balcony, upper, slit, roof, lan);
  } else if (obs.kind === 'ancient_tree') {
    // Gnarled Ancient Chinese Pagoda / Banyan Tree (百年古槐樹) with root mound, branches, canopy & red prayer ribbons
    const r = Math.min(obs.w, obs.d) * 0.46;
    const rootMound = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 1.1, 0.65, 9), barkMat);
    rootMound.position.y = 0.325;
    const trunkH = obs.h * 0.56;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.28, r * 0.52, trunkH, 8), barkMat);
    trunk.position.y = 0.45 + trunkH * 0.5;
    trunk.rotation.z = (obs.variant % 2 === 0 ? 1 : -1) * 0.08;
    trunk.castShadow = true;

    // 3 Gnarled forked limbs + multi-tier lush dark foliage crowns
    const limbDirs = [
      [0.85, 0.4, 0.55],
      [-0.75, 0.5, 0.6],
      [0.15, -0.85, -0.5],
    ];
    for (let i = 0; i < limbDirs.length; i++) {
      const [dx, dz, tilt] = limbDirs[i];
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, trunkH * 0.65, 6), barkMat);
      limb.position.set(dx * r * 0.45, trunkH * 0.85, dz * r * 0.45);
      limb.rotation.set(dz * 0.6, i * 1.2, tilt * -0.7);
      const crown = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r * (0.78 + i * 0.08), 0),
        canopyMat,
      );
      crown.scale.set(1.25, 0.68, 1.25);
      crown.position.set(dx * r * 0.85, trunkH + 1.1 + i * 0.45, dz * r * 0.85);
      crown.castShadow = true;
      g.add(limb, crown);
    }
    const centerCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 1.02, 0), canopyMat);
    centerCrown.scale.set(1.3, 0.76, 1.3);
    centerCrown.position.y = trunkH + 2.05;
    centerCrown.castShadow = true;

    // Hanging crimson prayer ribbons / talisman lantern on the ancient tree
    const prayerRibbon = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.45, 0.06), lanternMat);
    prayerRibbon.position.set(r * 0.72, trunkH * 0.78, 0.35);
    g.add(rootMound, trunk, centerCrown, prayerRibbon);
  } else if (obs.kind === 'ancestral_hall') {
    // Grand Ruined Ancestral Hall (荒村宗祠): stepped plinth, vermilion pillars, double-tier pitched roof & red lanterns
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.8, 0.72, obs.d + 0.8), stoneMat);
    plinth.position.y = 0.36;
    plinth.receiveShadow = true;

    const wallH = obs.h * 0.56;
    const hallBody = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.88, wallH, obs.d * 0.82),
      brickMat,
    );
    hallBody.position.y = 0.72 + wallH * 0.5;
    hallBody.castShadow = true;
    hallBody.receiveShadow = true;

    for (let i = -2; i <= 2; i++) {
      const cx = (i / 2) * (obs.w * 0.44);
      const colF = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, wallH + 0.2, 8), vermilionMat);
      colF.position.set(cx, 0.72 + wallH * 0.5, obs.d * 0.44);
      const colB = colF.clone();
      colB.position.z = -obs.d * 0.44;
      g.add(colF, colB);
    }

    const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 0.25), darkWoodMat);
    door.position.set(0, 2.32, obs.d * 0.415);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 0.24), darkWoodMat);
    plaque.position.set(0, 0.72 + wallH - 0.55, obs.d * 0.46);
    const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.76, 0.26), wardMat);
    plaqueTrim.position.set(0, 0.72 + wallH - 0.55, obs.d * 0.47);

    const lowerRoof = buildChinesePitchedRoof(
      obs.w + 0.4,
      obs.d + 0.4,
      0.72 + wallH - 0.1,
      1.85,
      roofMat,
      ridgeMat,
      darkWoodMat,
      0,
    );
    const upperTier = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.62, 1.35, obs.d * 0.54),
      vermilionMat,
    );
    upperTier.position.y = 0.72 + wallH + 1.5;
    const upperRoof = buildChinesePitchedRoof(
      obs.w * 0.68,
      obs.d * 0.6,
      0.72 + wallH + 2.1,
      2.1,
      roofMat,
      ridgeMat,
      darkWoodMat,
      1,
    );

    const lanL = buildRedLantern(lanternMat, darkWoodMat, 1.15);
    lanL.position.set(-3.2, 0.72 + wallH - 0.1, obs.d * 0.5 + 0.35);
    const lanR = buildRedLantern(lanternMat, darkWoodMat, 1.15);
    lanR.position.set(3.2, 0.72 + wallH - 0.1, obs.d * 0.5 + 0.35);

    g.add(plinth, hallBody, door, plaque, plaqueTrim, lowerRoof, upperTier, upperRoof, lanL, lanR);
  } else if (obs.kind === 'village_house') {
    // Dilapidated Ancient Chinese Village Dwelling (破敗青磚瓦房)
    const baseH = 0.42;
    const wallH = Math.max(2.6, obs.h * 0.62);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(obs.w + 0.2, baseH, obs.d + 0.2), stoneMat);
    plinth.position.y = baseH * 0.5;
    plinth.receiveShadow = true;

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.94, wallH, obs.d * 0.92),
      brickMat,
    );
    walls.position.y = baseH + wallH * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;

    const colGeo = new THREE.BoxGeometry(0.32, wallH + 0.1, 0.32);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, woodMat);
        col.position.set(sx * (obs.w * 0.46), baseH + wallH * 0.5, sz * (obs.d * 0.45));
        g.add(col);
      }
    }

    const alongX = obs.w >= obs.d;
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? 1.55 : 0.18, 2.25, alongX ? 0.18 : 1.55),
      darkWoodMat,
    );
    door.position.set(
      alongX ? 0 : obs.w * 0.47,
      baseH + 1.12,
      alongX ? obs.d * 0.465 : 0,
    );
    const winMat = obs.variant % 3 === 0 ? wardMat : darkWoodMat;
    const winA = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? 1.25 : 0.16, 1.05, alongX ? 0.16 : 1.25),
      winMat,
    );
    winA.position.set(
      alongX ? -obs.w * 0.27 : obs.w * 0.47,
      baseH + 1.75,
      alongX ? obs.d * 0.465 : -obs.d * 0.26,
    );
    const winB = winA.clone();
    if (alongX) winB.position.x = obs.w * 0.27;
    else winB.position.z = obs.d * 0.26;

    const roof = buildChinesePitchedRoof(
      obs.w,
      obs.d,
      baseH + wallH - 0.08,
      Math.min(2.3, obs.h * 0.38),
      roofMat,
      ridgeMat,
      woodMat,
      obs.variant,
    );

    g.add(plinth, walls, door, winA, winB, roof);

    if (obs.variant % 2 === 0) {
      const lan = buildRedLantern(lanternMat, darkWoodMat, 0.85);
      lan.position.set(
        alongX ? 1.15 : obs.w * 0.5 + 0.35,
        baseH + wallH - 0.08,
        alongX ? obs.d * 0.5 + 0.35 : 1.15,
      );
      g.add(lan);
    }
  } else if (obs.kind === 'village_wall') {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.45, obs.d), stoneMat);
    foot.position.y = 0.225;
    const bodyH = obs.h - 0.72;
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.97, bodyH, obs.d * 0.94), brickMat);
    body.position.y = 0.45 + bodyH * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;

    const coping = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w + 0.26, 0.32, obs.d + 0.38),
      roofMat,
    );
    coping.position.y = obs.h - 0.14;
    const ridgeCap = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w >= obs.d ? obs.w + 0.3 : 0.28, 0.18, obs.w >= obs.d ? 0.28 : obs.d + 0.3),
      ridgeMat,
    );
    ridgeCap.position.y = obs.h + 0.08;
    g.add(foot, body, coping, ridgeCap);
  } else if (obs.kind === 'village_arch') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.85, obs.d), stoneMat);
    base.position.y = 0.425;
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.68, obs.h - 1.5, obs.d * 0.68),
      obs.variant % 2 === 0 ? brickMat : vermilionMat,
    );
    shaft.position.y = 0.85 + (obs.h - 1.5) * 0.5;
    shaft.castShadow = true;
    const cap = buildChinesePitchedRoof(
      obs.w * 1.15,
      obs.d * 1.15,
      obs.h - 0.75,
      0.8,
      roofMat,
      ridgeMat,
      darkWoodMat,
      0,
    );
    g.add(base, shaft, cap);
  } else if (obs.kind === 'bamboo_grove') {
    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(obs.w, obs.d) * 0.44, Math.min(obs.w, obs.d) * 0.5, 0.36, 9),
      barkMat,
    );
    mound.position.y = 0.18;
    g.add(mound);

    const stalks = 11;
    for (let i = 0; i < stalks; i++) {
      const a = (i / stalks) * Math.PI * 2 + obs.variant;
      const r = (0.16 + (i % 3) * 0.14) * Math.min(obs.w, obs.d);
      const h = obs.h * (0.72 + (i % 4) * 0.12);
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, h, 6),
        i % 4 === 0 ? barkMat : bambooMat,
      );
      stalk.position.set(Math.cos(a) * r, h * 0.5, Math.sin(a) * r);
      stalk.rotation.set(((i % 3) - 1) * 0.08, a, ((i % 2) - 0.5) * 0.09);
      stalk.castShadow = true;
      g.add(stalk);
    }
    const leafCrown = new THREE.Mesh(
      new THREE.DodecahedronGeometry(Math.min(obs.w, obs.d) * 0.38, 0),
      canopyMat,
    );
    leafCrown.scale.set(1.2, 0.5, 1.2);
    leafCrown.position.y = obs.h * 0.92;
    g.add(leafCrown);
  } else if (obs.kind === 'well') {
    const curb = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 1.05, 8), stoneMat);
    curb.position.y = 0.525;
    curb.castShadow = true;
    const darkWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.92, 8),
      new THREE.MeshBasicMaterial({ color: 0x05090d }),
    );
    darkWater.rotation.x = -Math.PI / 2;
    darkWater.position.y = 0.92;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.55, 6), woodMat);
    postL.position.set(-1.12, 1.28, 0);
    const postR = postL.clone();
    postR.position.x = 1.12;
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.3, 8), darkWoodMat);
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 2.05, 0);
    const roof = buildChinesePitchedRoof(2.5, 1.6, 2.45, 0.72, roofMat, ridgeMat, darkWoodMat, 1);
    g.add(curb, darkWater, postL, postR, roller, roof);
  } else if (obs.kind === 'shrine') {
    const altar = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.96, 0.78, obs.d * 0.96), stoneMat);
    altar.position.y = 0.39;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(obs.w * 0.76, obs.h * 0.52, obs.d * 0.74),
      brickMat,
    );
    body.position.y = 0.78 + obs.h * 0.26;
    body.castShadow = true;
    const niche = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.44, 1.25, 0.22), darkWoodMat);
    niche.position.set(0, 1.5, obs.d * 0.37);
    const incenseGlow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), emberMat);
    incenseGlow.position.set(0, 1.05, obs.d * 0.46);
    const roof = buildChinesePitchedRoof(
      obs.w * 0.96,
      obs.d * 0.96,
      0.78 + obs.h * 0.52,
      0.95,
      roofMat,
      ridgeMat,
      darkWoodMat,
      0,
    );
    g.add(altar, body, niche, incenseGlow, roof);
  } else if (obs.kind === 'gravestone_cluster') {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(Math.min(obs.w, obs.d) * 0.48, 10, 7),
      barkMat,
    );
    mound.scale.set(1.15, 0.36, 1.0);
    mound.position.y = 0.25;
    const stele1 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.85, 0.24), stoneMat);
    stele1.position.set(-0.55, 1.0, 0.2);
    stele1.rotation.set(-0.08, 0.14, 0.12);
    stele1.castShadow = true;
    const stele2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.45, 0.22), stoneMat);
    stele2.position.set(0.68, 0.82, -0.25);
    stele2.rotation.set(0.1, -0.24, -0.18);
    const talisman = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.04), wardMat);
    talisman.position.set(-0.55, 1.15, 0.34);
    talisman.rotation.z = 0.12;
    g.add(mound, stele1, stele2, talisman);
  } else if (obs.kind === 'statue') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.98, 0.55, 6), stoneMat);
    base.position.y = 0.275;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.45, 6), stoneMat);
    shaft.position.y = 1.25;
    shaft.castShadow = true;
    const chamber = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.68, 0.76), stoneMat);
    chamber.position.y = 2.25;
    const wick = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), emberMat);
    wick.position.y = 2.25;
    const roofCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.72, 6), roofMat);
    roofCap.position.y = 2.92;
    g.add(base, shaft, chamber, wick, roofCap);
  } else {
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.78, obs.h * 0.55, obs.d * 0.75), woodMat);
    mainBox.position.set(0, obs.h * 0.28, 0);
    mainBox.castShadow = true;
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.46, obs.h * 0.38, obs.d * 0.48), darkWoodMat);
    topBox.position.set(obs.w * 0.12, obs.h * 0.72, -0.1);
    topBox.rotation.y = 0.32;
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 6, 12), woodMat);
    wheel.position.set(-obs.w * 0.36, 0.7, obs.d * 0.36);
    wheel.rotation.y = 0.25;
    wheel.rotation.z = 0.18;
    g.add(mainBox, topBox, wheel);
  }

  return g;
}

/**
 * Refined multi-part procedural 3D Ghost models with articulated limbs, anatomical details & clear silhouettes:
 * - Ghost A (聽音鬼): Blindfolded acoustic wraith with exposed ribcage, bronze ear-horns & pulsing sonic rings
 * - Ghost B (凝視鬼): Towering crimson cyclops lantern-bearer wraith with swinging soul-lantern & gaze cone
 * - Ghost C (穿牆狂暴鬼): Ethereal cyan chained phantom -> fiery obsidian-horned Berserk demon
 */
export function createGhostMesh(type: GhostType, shadowTex: THREE.CanvasTexture): GhostMeshRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 1.12));

  // Cooldown / stun halo on the ground
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cooldownHalo = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.28, 28), haloMat);
  cooldownHalo.rotation.x = -Math.PI / 2;
  cooldownHalo.position.y = 0.08;
  group.add(cooldownHalo);

  // Slowed ground aura (orange-amber when hindered by brazier/gong)
  const slowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.32, 1.54, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  slowRing.rotation.x = -Math.PI / 2;
  slowRing.position.y = 0.07;
  group.add(slowRing);

  // Unphotographed Remnant Halo (visible above ghost until photographed once)
  const remnantAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.038, 8, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  remnantAura.rotation.x = Math.PI / 2;
  remnantAura.position.y = 2.88;
  group.add(remnantAura);

  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xd8d0c2,
    roughness: 0.65,
    metalness: 0.08,
  });

  if (type === 'A') {
    // 鬼A: Blindfolded Acoustic Stalker
    const cloakPts = [
      new THREE.Vector2(0.76, 0.14),
      new THREE.Vector2(0.56, 0.72),
      new THREE.Vector2(0.36, 1.38),
      new THREE.Vector2(0.46, 1.84),
      new THREE.Vector2(0.24, 2.02),
      new THREE.Vector2(0.0, 2.06),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x35296e,
      emissive: 0x1d134d,
      emissiveIntensity: 0.65,
      roughness: 0.72,
      metalness: 0.15,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 18), bodyMat);
    bodyMesh.castShadow = true;

    // Exposed ribcage & spine crests
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(0.34 - r * 0.03, 0.032, 6, 14, Math.PI * 1.1),
        boneMat,
      );
      rib.position.set(0, 1.56 - r * 0.14, 0.12);
      rib.rotation.set(Math.PI / 2 + 0.18, 0, Math.PI * 0.95);
      bodyMesh.add(rib);
    }

    // Resonant chest heart-crystal
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 1), coreMat);
    coreMesh.position.set(0, 1.48, 0.41);

    // Gaunt skull head wrapped in tattered blindfold + bronze acoustic ear-horns
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.06, 0.08);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.29, 14, 14), boneMat);
    skull.scale.set(0.92, 1.12, 1.0);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.24), boneMat);
    jaw.position.set(0, -0.22, 0.08);
    const maw = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.15, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x090510 }),
    );
    maw.position.set(0, -0.18, 0.21);
    const blindfold = new THREE.Mesh(
      new THREE.CylinderGeometry(0.305, 0.305, 0.15, 14),
      new THREE.MeshStandardMaterial({ color: 0x2a1f47, roughness: 0.9 }),
    );
    blindfold.position.set(0, 0.05, 0.01);

    const earMat = new THREE.MeshStandardMaterial({
      color: 0xc29b57,
      roughness: 0.26,
      metalness: 0.86,
    });
    const earDishL = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.052, 8, 18, Math.PI * 1.35), earMat);
    earDishL.position.set(-0.34, 0.06, -0.02);
    earDishL.rotation.set(0, 0.45, 0.55);
    const earDishR = earDishL.clone();
    earDishR.position.x = 0.34;
    earDishR.rotation.set(0, -0.45, -0.55);
    headGroup.add(skull, jaw, maw, blindfold, earDishL, earDishR);

    // Articulated elongated clawed arms
    const makeArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.48, 1.78, 0.04);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.58, 8), bodyMat);
      upper.position.set(side * 0.06, -0.22, 0.15);
      upper.rotation.set(-0.55, 0, side * -0.15);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.62, 8), boneMat);
      fore.position.set(side * 0.08, -0.44, 0.52);
      fore.rotation.set(-1.1, 0, 0);
      arm.add(upper, fore);
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.28, 5), boneMat);
        claw.position.set(side * 0.08 + c * 0.045, -0.55, 0.85);
        claw.rotation.x = Math.PI * 0.52;
        arm.add(claw);
      }
      return arm;
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const ringA = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.76, 28), ringMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.y = 1.45;
    const ringB = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.04, 28), ringMat.clone());
    ringB.rotation.x = Math.PI / 2;
    ringB.position.y = 1.9;

    group.add(bodyMesh, headGroup, armL, armR, coreMesh, ringA, ringB);
    return {
      group,
      type,
      bodyMesh,
      coreMesh,
      headGroup,
      armL,
      armR,
      ringA,
      ringB,
      cooldownHalo,
      slowRing,
      remnantAura,
    };
  }

  if (type === 'B') {
    // 鬼B: Towering Crimson Cyclops Lantern-Bearer Wraith
    const cloakPts = [
      new THREE.Vector2(0.84, 0.1),
      new THREE.Vector2(0.56, 0.95),
      new THREE.Vector2(0.42, 1.72),
      new THREE.Vector2(0.5, 2.02),
      new THREE.Vector2(0.28, 2.48),
      new THREE.Vector2(0.0, 2.72),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b1019,
      emissive: 0x24060d,
      emissiveIntensity: 0.6,
      roughness: 0.74,
      metalness: 0.14,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 18), bodyMat);
    bodyMesh.castShadow = true;

    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x6b1622,
      roughness: 0.42,
      metalness: 0.55,
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.44, 0.36, 10), armorMat);
    collar.position.y = 1.9;
    bodyMesh.add(collar);

    // Jagged shoulder pauldrons with minor watching eyes
    const eyeEmissive = new THREE.MeshStandardMaterial({
      color: 0xff6b81,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.6,
      roughness: 0.15,
    });
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.58, 6), armorMat);
      pauldron.position.set(side * 0.56, 2.02, 0);
      pauldron.rotation.z = side * -0.65;
      const smallEye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeEmissive);
      smallEye.position.set(side * 0.58, 1.98, 0.18);
      bodyMesh.add(pauldron, smallEye);
    }

    // Hooded visage & detailed giant Cyclops Eye
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.18, 0.24);
    const sclera = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xfef2f2, emissive: 0x7f1d1d, emissiveIntensity: 0.6 }),
    );
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 14), eyeEmissive);
    coreMesh.position.set(0, 0, 0.13);
    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.22, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x090204 }),
    );
    pupil.position.set(0, 0, 0.24);
    headGroup.add(sclera, coreMesh, pupil);

    // Sweeping translucent vision cone pointing along +Z
    const coneGeo = new THREE.ConeGeometry(4.4, 12.0, 22, 1, true);
    coneGeo.translate(0, -6.0, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const gazeCone = new THREE.Mesh(coneGeo, coneMat);
    gazeCone.position.set(0, 2.04, 0.42);

    // Left clawed arm + Right lantern-bearing arm with swinging iron soul-lantern
    const armL = new THREE.Group();
    armL.position.set(-0.52, 1.82, 0.05);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.045, 0.82, 8), boneMat);
    armLMesh.position.set(0, -0.22, 0.34);
    armLMesh.rotation.x = -1.0;
    armL.add(armLMesh);
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.3, 5), armorMat);
      claw.position.set(c * 0.05, -0.44, 0.72);
      claw.rotation.x = Math.PI * 0.48;
      armL.add(claw);
    }

    const armR = new THREE.Group();
    armR.position.set(0.54, 1.82, 0.08);
    const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.78, 8), boneMat);
    armRMesh.position.set(0.04, -0.14, 0.36);
    armRMesh.rotation.x = -1.25;
    const lanternPivot = new THREE.Group();
    lanternPivot.position.set(0.06, -0.26, 0.72);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), armorMat);
    chain.position.y = -0.14;
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6, 1, true), armorMat);
    cage.position.y = -0.42;
    const soulFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eyeEmissive);
    soulFlame.position.y = -0.42;
    lanternPivot.add(chain, cage, soulFlame);
    armR.add(armRMesh, lanternPivot);

    group.add(bodyMesh, headGroup, gazeCone, armL, armR);
    return {
      group,
      type,
      bodyMesh,
      coreMesh,
      headGroup,
      armL,
      armR,
      lanternPivot,
      gazeCone,
      cooldownHalo,
      slowRing,
      remnantAura,
    };
  }

  if (type === 'P') {
    // 第四種玩家專屬遊魂 (異度遊魂): Pale ash-slate shroud, cracked porcelain mask & hollow eyes, no special aura
    const cloakPts = [
      new THREE.Vector2(0.72, 0.12),
      new THREE.Vector2(0.54, 0.66),
      new THREE.Vector2(0.38, 1.24),
      new THREE.Vector2(0.44, 1.54),
      new THREE.Vector2(0.24, 1.66),
      new THREE.Vector2(0.0, 1.72),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x333a45,
      emissive: 0x1e242d,
      emissiveIntensity: 0.45,
      roughness: 0.84,
      metalness: 0.08,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 18), bodyMat);
    bodyMesh.castShadow = true;

    const mantleMat = new THREE.MeshStandardMaterial({
      color: 0x1e232b,
      roughness: 0.9,
      metalness: 0.06,
    });
    const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.28, 12), mantleMat);
    mantle.position.y = 1.46;
    bodyMesh.add(mantle);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x94a3b8,
      emissiveIntensity: 1.35,
      roughness: 0.3,
    });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 1), coreMat);
    coreMesh.position.set(0, 1.26, 0.36);

    // Cracked pale porcelain blank mask with hollow eye sockets
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0.08);
    const hood = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 14, 14),
      mantleMat,
    );
    hood.scale.set(0.98, 1.15, 1.02);
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0xe5e0d5,
      emissive: 0x64748b,
      emissiveIntensity: 0.22,
      roughness: 0.42,
      metalness: 0.06,
    });
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 14), maskMat);
    mask.scale.set(0.86, 1.14, 0.48);
    mask.position.set(0, 0.0, 0.2);

    const hollowMat = new THREE.MeshBasicMaterial({ color: 0x07090d });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), hollowMat);
    eyeL.scale.set(1.25, 0.72, 0.6);
    eyeL.position.set(-0.085, 0.03, 0.3);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.085;
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.04), hollowMat);
    mouth.position.set(0, -0.11, 0.3);
    headGroup.add(hood, mask, eyeL, eyeR, mouth);

    const makePaleArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.46, 1.48, 0.04);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.56, 8), bodyMat);
      sleeve.position.set(side * 0.04, -0.22, 0.16);
      sleeve.rotation.set(-0.55, 0, side * -0.1);
      const hand = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.035, 0.44, 8), boneMat);
      hand.position.set(side * 0.05, -0.38, 0.46);
      hand.rotation.set(-1.12, 0, 0);
      arm.add(sleeve, hand);
      return arm;
    };
    const armL = makePaleArm(-1);
    const armR = makePaleArm(1);

    group.add(bodyMesh, headGroup, armL, armR, coreMesh);
    return {
      group,
      type,
      bodyMesh,
      coreMesh,
      headGroup,
      armL,
      armR,
      cooldownHalo,
      slowRing,
      remnantAura,
    };
  }

  // 鬼C: Phase Shackled Phantom / Horned Berserk Demon
  const cloakPts = [
    new THREE.Vector2(0.16, 0.24),
    new THREE.Vector2(0.64, 0.86),
    new THREE.Vector2(0.46, 1.66),
    new THREE.Vector2(0.36, 2.18),
    new THREE.Vector2(0.0, 2.46),
  ];
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x0d9488,
    emissiveIntensity: 0.95,
    transparent: true,
    opacity: 0.5,
    roughness: 0.28,
    metalness: 0.25,
  });
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 18), bodyMat);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
  coreMesh.position.set(0, 1.65, 0.24);

  // Orbiting broken iron shackles around Ghost C
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c3440,
    roughness: 0.45,
    metalness: 0.85,
  });
  const shackleRing = new THREE.Group();
  shackleRing.position.set(0, 1.32, 0);
  const waistChain = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.045, 6, 18), ironMat);
  waistChain.rotation.x = Math.PI / 2;
  shackleRing.add(waistChain);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 6, 10), ironMat);
    cuff.position.set(Math.cos(a) * 0.68, -0.12, Math.sin(a) * 0.68);
    shackleRing.add(cuff);
  }

  // Head + calm mask + trailing spectral arms
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.2, 0.12);
  const mask = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xcffafe, emissive: 0x0f766e, emissiveIntensity: 0.55 }),
  );
  headGroup.add(mask);

  const armL = new THREE.Group();
  armL.position.set(-0.46, 1.82, 0);
  const aLMesh = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.78, 8), bodyMat);
  aLMesh.position.set(0, -0.22, 0.24);
  aLMesh.rotation.x = -0.9;
  armL.add(aLMesh);

  const armR = new THREE.Group();
  armR.position.set(0.46, 1.82, 0);
  const aRMesh = aLMesh.clone();
  armR.add(aRMesh);

  // Berserk crown horns, dorsal spikes & furnace eyes (blazes when Berserk!)
  const berserkHorns = new THREE.Group();
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xff5522,
    emissive: 0xff3b00,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const hornGeo = new THREE.ConeGeometry(0.13, 0.92, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.32, 2.58, 0.05);
  hornL.rotation.z = 0.48;
  const hornR = hornL.clone();
  hornR.position.x = 0.32;
  hornR.rotation.z = -0.48;
  const spikeL = new THREE.Mesh(hornGeo, hornMat);
  spikeL.position.set(-0.66, 1.82, 0.08);
  spikeL.rotation.z = 1.05;
  const spikeR = spikeL.clone();
  spikeR.position.x = 0.66;
  spikeR.rotation.z = -1.05;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), hornMat);
  eyeL.position.set(-0.1, 2.22, 0.36);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.1;
  berserkHorns.add(hornL, hornR, spikeL, spikeR, eyeL, eyeR);
  berserkHorns.visible = false;

  group.add(bodyMesh, headGroup, armL, armR, coreMesh, shackleRing, berserkHorns);
  return {
    group,
    type,
    bodyMesh,
    coreMesh,
    headGroup,
    armL,
    armR,
    shackleRing,
    berserkHorns,
    cooldownHalo,
    slowRing,
    remnantAura,
  };
}

/** Create a refined articulated 3D survivor avatar for remote multiplayer teammates */
export function createRemotePlayerMesh(
  name: string,
  colorIndex: number,
  shadowTex: THREE.CanvasTexture,
): PlayerMeshRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 0.72));

  const statusRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 20),
    new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.05;
  group.add(statusRing);

  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const accentHex = PLAYER_COLORS[colorIndex % PLAYER_COLORS.length];
  const coatMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.64,
    metalness: 0.12,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a202b,
    roughness: 0.78,
    metalness: 0.18,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x452c1e,
    roughness: 0.72,
    metalness: 0.15,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29b57,
    roughness: 0.3,
    metalness: 0.82,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9bfa0,
    roughness: 0.62,
  });

  // Articulated legs + boots
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.74, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.42, 8), darkMat);
    thigh.position.y = -0.21;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.25), leatherMat);
    boot.position.set(0, -0.56, -0.03);
    leg.add(thigh, boot);
    return leg;
  };
  const legL = makeLeg(-0.14);
  const legR = makeLeg(0.14);

  // Tapered explorer trench/cloak torso + waist belt + buckle + collar
  const coatPts = [
    new THREE.Vector2(0.36, 0.56),
    new THREE.Vector2(0.28, 0.96),
    new THREE.Vector2(0.31, 1.46),
    new THREE.Vector2(0.18, 1.56),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 12), coatMat);
  torso.castShadow = true;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.305, 0.1, 12), leatherMat);
  belt.position.y = 0.95;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.06), brassMat);
  buckle.position.set(0, 0.95, -0.28);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.06, 6, 12), darkMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.52;

  // Sculpted head + hood + scarf + subtle eye gleam
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), skinMat);
  head.position.set(0, 1.72, 0);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.36, 10), coatMat);
  hood.position.set(0, 1.84, 0.05);
  hood.rotation.x = 0.22;
  const scarf = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.12, 10), darkMat);
  scarf.position.set(0, 1.62, -0.02);

  // Expedition Backpack with rolled bedroll
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.48, 0.22), leatherMat);
  pack.position.set(0, 1.24, 0.31);
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 8), darkMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.52, 0.31);

  // Articulated Left Arm
  const armL = new THREE.Group();
  armL.position.set(-0.34, 1.44, 0);
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.56, 8), coatMat);
  sleeveL.position.y = -0.24;
  const gloveL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), leatherMat);
  gloveL.position.y = -0.54;
  armL.add(sleeveL, gloveL);

  // Articulated Right Arm + Detailed Brass Oil Lantern
  const armR = new THREE.Group();
  armR.position.set(0.34, 1.44, 0);
  const sleeveR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.52, 8), coatMat);
  sleeveR.position.set(0, -0.2, -0.14);
  sleeveR.rotation.x = 0.55;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 8), brassMat);
  lanternCap.position.set(0, -0.44, -0.34);
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.05, 8), brassMat);
  lanternBase.position.set(0, -0.66, -0.34);
  const lanternGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.09, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
    }),
  );
  lanternGlow.position.set(0, -0.55, -0.34);
  armR.add(sleeveR, lanternCap, lanternBase, lanternGlow);

  bodyRoot.add(legL, legR, torso, belt, buckle, collar, head, hood, scarf, pack, bedroll, armL, armR);

  // Floating Name Sprite
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
  );
  labelSprite.position.y = 2.42;
  labelSprite.scale.set(2.1, 0.52, 1);

  const rig: PlayerMeshRig = {
    group,
    bodyRoot,
    legL,
    legR,
    armL,
    armR,
    lanternGlow,
    statusRing,
    labelSprite,
    labelCanvas,
    lastLabelText: '',
  };
  updatePlayerLabelSprite(rig, name, 2, accentHex);

  group.add(labelSprite);
  return rig;
}

export function updatePlayerLabelSprite(
  rig: PlayerMeshRig,
  name: string,
  lives: number,
  accentHex: string,
): void {
  const key = `${name}:${lives}`;
  if (rig.lastLabelText === key) return;
  rig.lastLabelText = key;

  const ctx = rig.labelCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(11, 15, 22, 0.82)';
  ctx.fillRect(16, 10, 224, 44);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 10, 224, 44);

  ctx.fillStyle = '#f8f4ec';
  ctx.font = '600 22px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const hearts = '♥'.repeat(Math.max(0, lives));
  ctx.fillText(`${name} ${hearts}`, 128, 33);
  (rig.labelSprite.material.map as THREE.CanvasTexture).needsUpdate = true;
}

/**
 * Refined unified Mystery Sealed Spirit Casket for ALL map pickups!
 * Identical neutral antique lacquer, tarnished bronze & parchment seal colors so players
 * CANNOT judge what item they will receive by color or silhouette prior to pickup.
 */
export function createItemMesh(_type: ItemType, shadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(shadowTex, 0.56));

  // Neutral subtle warm-ivory ground circle (same for every item type)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.46, 18),
    new THREE.MeshBasicMaterial({
      color: 0xd6c6ae,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);

  const bobGroup = new THREE.Group();
  bobGroup.name = 'bob';
  bobGroup.position.y = 0.86;

  const lacquerMat = new THREE.MeshStandardMaterial({
    color: 0x2a1815,
    emissive: 0x160a06,
    emissiveIntensity: 0.35,
    roughness: 0.34,
    metalness: 0.22,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xb68d4c,
    roughness: 0.3,
    metalness: 0.82,
  });
  const paperSealMat = new THREE.MeshStandardMaterial({
    color: 0xe6dac3,
    emissive: 0x5c4728,
    emissiveIntensity: 0.42,
    roughness: 0.85,
  });
  const waxStampMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0x450a0a,
    emissiveIntensity: 0.45,
    roughness: 0.5,
  });

  // Stepped base + beveled octagonal spirit casket + arched lid
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.42), bronzeMat);
  basePlate.position.y = -0.17;
  const bodyBox = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.36), lacquerMat);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.53, 0.09, 0.39), lacquerMat);
  lid.position.y = 0.16;
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.48, 6), bronzeMat);
  ridge.rotation.z = Math.PI / 2;
  ridge.position.y = 0.22;

  // 4 Bronze corner clasps
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), bronzeMat);
      clasp.position.set(sx * 0.24, 0.0, sz * 0.17);
      bobGroup.add(clasp);
    }
  }

  // Crisscrossed antique parchment talisman seal ribbons + crimson wax seal
  const stripA = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.08), paperSealMat);
  stripA.position.y = 0.04;
  const stripB = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.42), paperSealMat);
  stripB.position.y = 0.04;
  const frontSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 12), waxStampMat);
  frontSeal.rotation.x = Math.PI / 2;
  frontSeal.position.set(0, 0.04, 0.2);
  const haloOrb = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.022, 6, 20),
    new THREE.MeshBasicMaterial({ color: 0xe5c384, transparent: true, opacity: 0.42 }),
  );
  haloOrb.rotation.x = Math.PI / 2;
  haloOrb.position.y = -0.02;

  bobGroup.add(basePlate, bodyBox, lid, ridge, stripA, stripB, frontSeal, haloOrb);
  g.add(bobGroup);
  return g;
}

/** Create composite 3D interactive terrain props (barricade gate, consecrated oil brazier, ward gong) */
export function createInteractableMesh(
  prop: InteractableProp,
  mapId: MapId = 'factory',
): InteractableMeshRig {
  const group = new THREE.Group();
  group.position.set(prop.x, getFloorSurfaceY(prop.floor ?? 0, mapId), prop.z);
  group.rotation.y = prop.yaw;

  const readyRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  readyRing.rotation.x = -Math.PI / 2;
  readyRing.position.y = 0.04;
  group.add(readyRing);

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3120, roughness: 0.84, metalness: 0.1 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a323d, roughness: 0.45, metalness: 0.78 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b424f, roughness: 0.88, metalness: 0.06 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb68d4c, roughness: 0.28, metalness: 0.85 });

  if (prop.kind === 'barricade') {
    // Twin side anchor posts inside archway + sliding drop-gate leaf
    for (const sx of [-2.55, 2.55]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.1, 0.56), ironMat);
      post.position.set(sx, 2.05, 0);
      group.add(post);
    }
    const gateLeaf = new THREE.Group();
    gateLeaf.position.y = 3.6; // Raised when open
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.34, 0.34), ironMat);
    railTop.position.y = 2.15;
    const railMid = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.28, 0.28), woodMat);
    railMid.position.y = 1.25;
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.32, 0.34), ironMat);
    railBot.position.y = 0.35;
    const wardBar = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.16, 0.38),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    wardBar.position.y = 1.25;
    gateLeaf.add(railTop, railMid, railBot, wardBar);
    for (let b = -4; b <= 4; b++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.35, 0.22), woodMat);
      bar.position.set(b * 0.54, 1.25, 0);
      gateLeaf.add(bar);
    }
    group.add(gateLeaf);
    return { group, prop, gateLeaf, readyRing };
  }

  if (prop.kind === 'brazier') {
    // Stone tripod pedestal + iron oil cauldron + erupting flame dome
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.88, 0.55, 8), stoneMat);
    plinth.position.y = 0.275;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.46, 0.62, 12), ironMat);
    bowl.position.y = 0.86;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.08, 6, 16), bronzeMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.16;
    const unlitEmber = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, emissive: 0xd97706, emissiveIntensity: 0.7 }),
    );
    unlitEmber.position.y = 1.15;

    const flameGroup = new THREE.Group();
    flameGroup.visible = false;
    const fireCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 2.2, 10),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 }),
    );
    fireCore.position.y = 2.05;
    const fireField = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 5.0, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    fireField.rotation.x = -Math.PI / 2;
    fireField.position.y = 0.06;
    flameGroup.add(fireCore, fireField);

    group.add(plinth, bowl, rim, unlitEmber, flameGroup);
    return { group, prop, flameGroup, readyRing };
  }

  // ward_gong: Timber & stone frame + embossed bronze temple gong + shockwave ring
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.75, 0.24), woodMat);
  postL.position.set(-0.82, 1.375, 0);
  const postR = postL.clone();
  postR.position.x = 0.82;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.34), ironMat);
  beam.position.set(0, 2.75, 0);
  const gongDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 20), bronzeMat);
  gongDisc.rotation.x = Math.PI / 2;
  gongDisc.position.set(0, 1.65, 0);
  const boss = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xb45309, emissiveIntensity: 0.6, metalness: 0.8 }),
  );
  boss.position.set(0, 0, 0.06);
  gongDisc.add(boss);

  const waveRing = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.25, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.y = 0.08;

  group.add(postL, postR, beam, gongDisc, waveRing);
  return { group, prop, gongDisc, waveRing, readyRing };
}

/** Create active dropped Decoy Bell mesh on the courtyard floor */
export function createActiveDecoyMesh(): THREE.Group {
  const g = new THREE.Group();
  const bell = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.42, 12),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 1.8,
      metalness: 0.7,
      roughness: 0.25,
    }),
  );
  bell.position.y = 0.25;
  const wave = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 0.85, 24),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  wave.name = 'wave';
  wave.rotation.x = -Math.PI / 2;
  wave.position.y = 0.08;
  g.add(bell, wave);
  return g;
}

/** Create subtle armed Snare Trap mesh on the dark courtyard floor */
export function createActiveTrapMesh(): THREE.Group {
  const g = new THREE.Group();
  const sigil = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.18, 18),
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  sigil.name = 'sigil';
  sigil.rotation.x = -Math.PI / 2;
  sigil.position.y = 0.05;

  const spikeMat = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    emissive: 0x7c2d12,
    emissiveIntensity: 0.6,
    metalness: 0.7,
    roughness: 0.35,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 5), spikeMat);
    spike.position.set(Math.cos(a) * 0.72, 0.16, Math.sin(a) * 0.72);
    g.add(spike);
  }
  g.add(sigil);
  return g;
}

/** Create billowing Miasma Mist Cloud mesh */
export function createMistCloudMesh(radius: number): THREE.Group {
  const g = new THREE.Group();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.88, 18, 12),
    new THREE.MeshBasicMaterial({
      color: 0x581c87,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  dome.name = 'dome';
  dome.scale.set(1, 0.45, 1);
  dome.position.y = 1.2;

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.78, radius, 28),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;

  g.add(dome, groundRing);
  return g;
}

/** Create 3D Malice Breach spatial rift (惡念缺口) — crimson/obsidian when active, faded jade when sealed */
export function createMaliceBreachMesh(): THREE.Group {
  const g = new THREE.Group();

  // Outer floor containment sigil ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 1.92, 32),
    new THREE.MeshBasicMaterial({
      color: 0xe11d48,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.name = 'ring';
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  // Inner dark fracture pool
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 24),
    new THREE.MeshBasicMaterial({
      color: 0x1a0308,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  pool.name = 'pool';
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.04;

  // Vertical spatial tear core (tall floating diamond slit)
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.68, 0),
    new THREE.MeshStandardMaterial({
      color: 0x160309,
      emissive: 0xe11d48,
      emissiveIntensity: 2.3,
      roughness: 0.15,
      metalness: 0.35,
    }),
  );
  core.name = 'core';
  core.scale.set(0.75, 2.35, 0.36);
  core.position.y = 1.9;

  // Tall translucent crimson beacon pillar so players spot breaches through heavy fog
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.92, 6.2, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xbe123c,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pillar.name = 'pillar';
  pillar.position.y = 3.1;

  // Orbiting jagged obsidian-crimson spatial shards
  const shards = new THREE.Group();
  shards.name = 'shards';
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0x2a0812,
    emissive: 0x9f1239,
    emissiveIntensity: 1.4,
    roughness: 0.3,
    metalness: 0.5,
  });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 4), shardMat);
    shard.position.set(Math.cos(a) * 1.18, 1.35 + (i % 3) * 0.52, Math.sin(a) * 1.18);
    shard.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.38;
    shards.add(shard);
  }

  g.add(pool, ring, core, pillar, shards);
  return g;
}

/** Create 3D Dropped Remnant pickup orb (陣亡調查員掉落的殘念) */
export function createDroppedRemnantMesh(): THREE.Group {
  const g = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 22),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.name = 'ring';
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.36, 1),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.5,
      roughness: 0.15,
    }),
  );
  orb.name = 'orb';
  orb.position.y = 1.05;

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.04, 8, 22),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    }),
  );
  halo.name = 'halo';
  halo.position.y = 1.05;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.42, 4.2, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 2.1;

  g.add(ring, orb, halo, beam);
  return g;
}

/** Create Act 4 monumental Escape Rift (回歸現實之裂隙) at Central Plaza */
export function createEscapeRiftMesh(): THREE.Group {
  const g = new THREE.Group();

  const groundRing = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.6, 36),
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  groundRing.name = 'groundRing';
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.08;

  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.16, 12, 36),
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.8,
      roughness: 0.1,
    }),
  );
  portalRing.name = 'portalRing';
  portalRing.position.y = 2.55;

  const innerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.08, 10, 30),
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  innerRing.name = 'innerRing';
  innerRing.position.y = 2.55;

  const vortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.88, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  vortex.name = 'vortex';
  vortex.position.y = 2.55;

  const skyBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 2.2, 16, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  skyBeam.position.y = 8.0;

  g.add(groundRing, portalRing, innerRing, vortex, skyBeam);
  return g;
}
