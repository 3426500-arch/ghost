import * as THREE from 'three';
import {
  ARENA_HALF,
  CEILING_Y,
  ELEVATED_DECKS,
  FLOOR_2_Y,
  RAMP_ZONES,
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
  const chainL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 6), darkIronMat);
  chainL.position.set(2.8, 7.6, -1.6);
  const chainR = chainL.clone();
  chainR.position.set(5.2, 7.6, 1.6);
  const hookBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 3.8), hazardYellowMat);
  hookBar.position.set(4, 5.0, 0);
  craneGroup.add(craneGirderA, craneGirderB, craneTrolley, chainL, chainR, hookBar);
  envGroup.add(craneGroup);

  // 6. SECOND FLOOR: Elevated Mezzanine Decks & Catwalk Bridges (FLOOR_2_Y = 5.4m)
  const deckSlabThickness = 0.42;
  const supportPositions: Array<{ x: number; z: number }> = [];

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

    // Support columns underneath large corner mezzanines & central command platform
    if (deck.id.startsWith('deck_')) {
      const colStepX = deckW > 20 ? 3 : 2;
      const colStepZ = deckD > 20 ? 3 : 2;
      for (let ix = 0; ix < colStepX; ix++) {
        for (let iz = 0; iz < colStepZ; iz++) {
          const sx = minX + 1.8 + ((deckW - 3.6) * ix) / Math.max(1, colStepX - 1);
          const sz = minZ + 1.8 + ((deckD - 3.6) * iz) / Math.max(1, colStepZ - 1);
          if (ix > 0 && ix < colStepX - 1 && iz > 0 && iz < colStepZ - 1) continue;
          supportPositions.push({ x: sx, z: sz });
        }
      }
    }
  }

  if (supportPositions.length > 0) {
    const supInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.85, FLOOR_2_Y - deckSlabThickness, 0.85),
      rustedSteelMat,
      supportPositions.length,
    );
    supportPositions.forEach((sp, idx) => {
      dummy.position.set(sp.x, (FLOOR_2_Y - deckSlabThickness) * 0.5, sp.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      supInst.setMatrixAt(idx, dummy.matrix);
    });
    supInst.computeBoundingSphere();
    envGroup.add(supInst);
  }

  // Low visual railing stanchions along interior atrium edges of the 4 corner mezzanines (±40m), leaving gaps for ramps & catwalks
  const railHeight = 0.92;
  const railSpecs: Array<{ x1: number; z1: number; x2: number; z2: number }> = [
    // NW inner edges (ramp_nw lands at x=-72, z=-40, w=6.4)
    { x1: -104, z1: -40, x2: -76, z2: -40 },
    { x1: -68, z1: -40, x2: -40, z2: -40 },
    { x1: -40, z1: -104, x2: -40, z2: -62 },
    // NE inner edges
    { x1: 40, z1: -40, x2: 68, z2: -40 },
    { x1: 76, z1: -40, x2: 104, z2: -40 },
    { x1: 40, z1: -104, x2: 40, z2: -62 },
    // SW inner edges
    { x1: -104, z1: 40, x2: -76, z2: 40 },
    { x1: -68, z1: 40, x2: -40, z2: 40 },
    { x1: -40, z1: 62, x2: -40, z2: 104 },
    // SE inner edges
    { x1: 40, z1: 40, x2: 68, z2: 40 },
    { x1: 76, z1: 40, x2: 104, z2: 40 },
    { x1: 40, z1: 62, x2: 40, z2: 104 },
  ];
  for (const r of railSpecs) {
    const len = Math.hypot(r.x2 - r.x1, r.z2 - r.z1);
    const angle = Math.atan2(r.z2 - r.z1, r.x2 - r.x1);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.1), hazardYellowMat);
    bar.position.set((r.x1 + r.x2) * 0.5, FLOOR_2_Y + railHeight, (r.z1 + r.z2) * 0.5);
    bar.rotation.y = -angle;
    const midBar = bar.clone();
    midBar.position.y = FLOOR_2_Y + railHeight * 0.5;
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

  // Scattered toppled steel drums & concrete chunks (zero collision, atmospheric tragedy clutter)
  const clutterCount = 96;
  const drumInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.36, 0.38, 1.05, 10),
    rustDrumMat,
    clutterCount,
  );
  const rubbleInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.65, 0.14, 0.48),
    wallConcreteMat,
    clutterCount,
  );
  for (let i = 0; i < clutterCount; i++) {
    const ang = i * 1.97;
    const dist = 14 + ((i * 27.3) % 98);
    const cx = Math.cos(ang) * dist;
    const cz = Math.sin(ang) * dist;
    const on2F = i % 5 === 0 && Math.abs(cx) > 56 && Math.abs(cz) > 56;
    const baseY = on2F ? FLOOR_2_Y : 0;
    const toppled = i % 3 === 0;
    dummy.position.set(cx, baseY + (toppled ? 0.36 : 0.52), cz);
    dummy.rotation.set(toppled ? Math.PI / 2 : 0, ang, toppled ? ang * 0.4 : 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    drumInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx + 0.9, baseY + 0.07, cz - 0.6);
    dummy.rotation.set(0, ang * 1.3, 0);
    dummy.scale.set(0.7 + (i % 4) * 0.25, 0.8 + (i % 3) * 0.3, 0.7 + (i % 3) * 0.25);
    dummy.updateMatrix();
    rubbleInst.setMatrixAt(i, dummy.matrix);
  }
  drumInst.computeBoundingSphere();
  rubbleInst.computeBoundingSphere();
  envGroup.add(drumInst, rubbleInst);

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

  // 1. Extended Outdoor Earthen Village Valley Ground (480m x 480m — never ends in a void!)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(480, 480), earthGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  envGroup.add(ground);

  // Mossy Cracked Stone Flagstone Cross-Roads (N-S & E-W main village roads)
  const roadNS = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.04, ARENA_HALF * 2.05), flagstoneMat);
  roadNS.position.set(0, 0.02, 0);
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 2.05, 0.04, 8.8), flagstoneMat);
  roadEW.position.set(0, 0.022, 0);
  roadEW.receiveShadow = true;
  envGroup.add(roadNS, roadEW);

  // Central Octagonal Ancestral Stone Plaza (y = 0.03, clear spawn courtyard)
  const plazaDisc = new THREE.Mesh(new THREE.CylinderGeometry(16.2, 16.8, 0.06, 8), flagstoneMat);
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

  // 2. Haunting Moonlit Night Sky: Pale Full Moon with Soft Radial Glow Sprite high above Northern Ancestral Hall
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-18, 118, -210);
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(11.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xedf2fc, fog: false, depthWrite: false }),
  );
  // Soft radial canvas halo texture (smooth atmospheric moonlight falloff, zero hard ring edge)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 128;
  haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  if (hctx) {
    const grad = hctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(220, 234, 255, 0.58)');
    grad.addColorStop(0.32, 'rgba(154, 182, 224, 0.24)');
    grad.addColorStop(0.68, 'rgba(92, 120, 168, 0.07)');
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
  moonHaloSprite.scale.set(66, 66, 1);
  moonHaloSprite.position.z = -0.5;
  moonGroup.add(moonHaloSprite, moonDisc);
  moonGroup.lookAt(0, 14, 20);
  envGroup.add(moonGroup);

  // 3. Natural & Thematic Village Outer Perimeter (±120m):
  //    Low crumbling grey-brick village boundary walls + paper talisman strips + 4 Village Paifang Archways
  const wallLen = ARENA_HALF * 2 + 2;
  const perimH = 3.2;
  const perimSpecs = [
    { x: 0, z: -ARENA_HALF, w: wallLen, d: 2.0 },
    { x: 0, z: ARENA_HALF, w: wallLen, d: 2.0 },
    { x: -ARENA_HALF, z: 0, w: 2.0, d: wallLen },
    { x: ARENA_HALF, z: 0, w: 2.0, d: wallLen },
  ];
  for (const ps of perimSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ps.w, perimH, ps.d), brickWallMat);
    wall.position.set(ps.x, perimH * 0.5, ps.z);
    wall.receiveShadow = true;
    const coping = new THREE.Mesh(new THREE.BoxGeometry(ps.w + 0.3, 0.34, ps.d + 0.45), roofTileMat);
    coping.position.set(ps.x, perimH + 0.14, ps.z);
    envGroup.add(wall, coping);
  }

  // Four Monumental Village Entrance Paifang Archways (村口牌坊) at N/S/E/W road ends
  const paifangLocs: Array<{ x: number; z: number; rotY: number }> = [
    { x: 0, z: -ARENA_HALF + 2.6, rotY: 0 },
    { x: 0, z: ARENA_HALF - 2.6, rotY: Math.PI },
    { x: -ARENA_HALF + 2.6, z: 0, rotY: Math.PI / 2 },
    { x: ARENA_HALF - 2.6, z: 0, rotY: -Math.PI / 2 },
  ];
  for (const pf of paifangLocs) {
    const arch = new THREE.Group();
    arch.position.set(pf.x, 0, pf.z);
    arch.rotation.y = pf.rotY;
    for (const sx of [-5.2, 5.2]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.4), stonePlinthMat);
      base.position.set(sx, 0.55, 0);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 7.2, 8), fadedVermilionMat);
      col.position.set(sx, 4.1, 0);
      arch.add(base, col);
    }
    const lintelMain = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 0.8), weatheredWoodMat);
    lintelMain.position.set(0, 6.9, 0);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.35, 0.28), darkWoodMat);
    plaque.position.set(0, 7.6, 0.25);
    const roofCap = buildChinesePitchedRoof(12.6, 2.2, 7.8, 1.45, roofTileMat, roofRidgeMat, darkWoodMat, 0);
    const lanL = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.15);
    lanL.position.set(-4.2, 6.5, 0.6);
    const lanR = buildRedLantern(crimsonLanternMat, darkWoodMat, 1.15);
    lanR.position.set(4.2, 6.5, 0.6);
    arch.add(lintelMain, plaque, roofCap, lanL, lanR);
    envGroup.add(arch);
  }

  // Dense Outer Wilderness Ring beyond ±120m: Withered Dead Trees + Bamboo Stalks + Misty Mountain Crags
  const dummy = new THREE.Object3D();
  const outerTrees: Array<{ x: number; z: number; h: number; lean: number; rot: number }> = [];
  for (let i = 0; i < 160; i++) {
    const side = i % 4;
    const t = ((i * 37.3) % 256) - 128;
    const depth = ARENA_HALF + 4 + ((i * 19.7) % 44);
    const x = side === 0 ? t : side === 1 ? t : side === 2 ? -depth : depth;
    const z = side === 0 ? -depth : side === 1 ? depth : t;
    outerTrees.push({
      x,
      z,
      h: 7.5 + (i % 7) * 1.4,
      lean: ((i % 5) - 2) * 0.06,
      rot: i * 1.17,
    });
  }
  const treeTrunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.22, 0.48, 1, 7),
    deadBarkMat,
    outerTrees.length,
  );
  const treeBranchInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.18, 1, 5),
    deadBarkMat,
    outerTrees.length,
  );
  outerTrees.forEach((tr, idx) => {
    dummy.position.set(tr.x, tr.h * 0.5, tr.z);
    dummy.rotation.set(tr.lean, tr.rot, tr.lean * 0.7);
    dummy.scale.set(1, tr.h, 1);
    dummy.updateMatrix();
    treeTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tr.x + Math.cos(tr.rot) * 0.9, tr.h * 0.76, tr.z + Math.sin(tr.rot) * 0.9);
    dummy.rotation.set(0.7, tr.rot, 0.55);
    dummy.scale.set(1, tr.h * 0.42, 1);
    dummy.updateMatrix();
    treeBranchInst.setMatrixAt(idx, dummy.matrix);
  });
  treeTrunkInst.computeBoundingSphere();
  treeBranchInst.computeBoundingSphere();
  envGroup.add(treeTrunkInst, treeBranchInst);

  // Outer Silhouetted Craggy Mountain Mounds fading into the moonlit fog
  const cragCount = 32;
  const cragInst = new THREE.InstancedMesh(
    new THREE.ConeGeometry(18, 32, 6),
    cragRockMat,
    cragCount,
  );
  for (let i = 0; i < cragCount; i++) {
    const ang = (i / cragCount) * Math.PI * 2;
    const rad = 166 + (i % 4) * 14;
    const hScale = 0.85 + (i % 5) * 0.38;
    const rScale = 1.0 + (i % 3) * 0.45;
    dummy.position.set(Math.cos(ang) * rad, 14 * hScale, Math.sin(ang) * rad);
    dummy.rotation.set(0, ang * 1.7, 0);
    dummy.scale.set(rScale, hScale, rScale);
    dummy.updateMatrix();
    cragInst.setMatrixAt(i, dummy.matrix);
  }
  cragInst.computeBoundingSphere();
  envGroup.add(cragInst);

  // 4. Roadside Weathered Wooden Lantern Posts along the Central Village Crossroads
  const lanternPosts: Array<[number, number]> = [
    [-7.5, -24],
    [7.5, -24],
    [-7.5, 24],
    [7.5, 24],
    [-30, -7.2],
    [30, -7.2],
    [-30, 7.2],
    [30, 7.2],
    [-7.5, -64],
    [7.5, 64],
    [-64, 7.2],
    [64, -7.2],
  ];
  for (const [lx, lz] of lanternPosts) {
    const post = new THREE.Group();
    post.position.set(lx, 0, lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 7), darkWoodMat);
    pole.position.y = 2.2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.12), darkWoodMat);
    arm.position.set(lx < 0 ? 0.45 : -0.45, 4.2, 0);
    const lan = buildRedLantern(crimsonLanternMat, darkWoodMat, 0.9);
    lan.position.set(lx < 0 ? 0.9 : -0.9, 4.18, 0);
    post.add(pole, arm, lan);
    envGroup.add(post);
  }

  // Strategic Low-Count Atmospheric Crimson/Amber PointLights (fast shader budget, glowing village mood)
  const villageLights: Array<[number, number, number, number, number, number]> = [
    [0, 5.8, -31, 0xe11d48, 34, 62], // Ancestral Hall entrance crimson glow
    [0, 5.0, 14, 0xd97706, 22, 54],  // Central plaza warm lantern wash
  ];
  for (const [lx, ly, lz, color, intensity, dist] of villageLights) {
    const pt = new THREE.PointLight(color, intensity, dist, 1.35);
    pt.position.set(lx, ly, lz);
    envGroup.add(pt);
  }

  // 5. Drifting Ghostly Will-o'-the-Wisps (荒村鬼火) floating across alleys & graveyards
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
  for (let w = 0; w < 28; w++) {
    const ang = (w / 28) * Math.PI * 2;
    const dist = 16 + (w % 5) * 20;
    const wisp = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 7, 7),
      w % 3 === 0 ? amberWispMat : jadeWispMat,
    );
    wisp.position.set(Math.cos(ang) * dist, 1.5 + (w % 4) * 1.1, Math.sin(ang) * dist);
    wisp.userData = { baseY: wisp.position.y, phase: w * 0.92 };
    wispGroup.add(wisp);
  }
  envGroup.add(wispGroup);

  // 6. Scattered Ruined Courtyard Clutter (fallen roof tiles & weathered stone debris, zero collision)
  const debrisCount = 84;
  const tileDebrisInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.1, 0.42),
    roofTileMat,
    debrisCount,
  );
  for (let i = 0; i < debrisCount; i++) {
    const ang = i * 2.13;
    const rad = 18 + ((i * 29.1) % 94);
    const dx = Math.cos(ang) * rad;
    const dz = Math.sin(ang) * rad;
    dummy.position.set(dx, 0.05, dz);
    dummy.rotation.set((i % 3) * 0.14, ang, (i % 2) * 0.12);
    dummy.scale.set(0.8 + (i % 3) * 0.35, 1, 0.8 + (i % 4) * 0.25);
    dummy.updateMatrix();
    tileDebrisInst.setMatrixAt(i, dummy.matrix);
  }
  tileDebrisInst.computeBoundingSphere();
  envGroup.add(tileDebrisInst);

  // 7. Composite 3D Dilapidated Chinese Village Structures (1:1 matched to collision boxes)
  for (const obs of obstacles) {
    const group = buildVillageObstacleGroup(
      obs,
      brickWallMat,
      roofTileMat,
      roofRidgeMat,
      weatheredWoodMat,
      fadedVermilionMat,
      darkWoodMat,
      stonePlinthMat,
      bambooMat,
      deadBarkMat,
      crimsonLanternMat,
      amberEmberMat,
      wardPaperMat,
    );
    group.position.set(obs.x, 0, obs.z);
    envGroup.add(group);
  }

  scene.add(envGroup);
  return envGroup;
}

/** Build composite multi-part dilapidated ancient Chinese village obstacle grounded at y=0 */
function buildVillageObstacleGroup(
  obs: Obstacle,
  brickMat: THREE.Material,
  roofMat: THREE.Material,
  ridgeMat: THREE.Material,
  woodMat: THREE.Material,
  vermilionMat: THREE.Material,
  darkWoodMat: THREE.Material,
  stoneMat: THREE.Material,
  bambooMat: THREE.Material,
  barkMat: THREE.Material,
  lanternMat: THREE.Material,
  emberMat: THREE.Material,
  wardMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (obs.kind === 'ancestral_hall') {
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

    // 6 Faded Vermilion Timber Columns across the front & back colonnade
    for (let i = -2; i <= 2; i++) {
      const cx = (i / 2) * (obs.w * 0.44);
      const colF = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, wallH + 0.2, 8), vermilionMat);
      colF.position.set(cx, 0.72 + wallH * 0.5, obs.d * 0.44);
      const colB = colF.clone();
      colB.position.z = -obs.d * 0.44;
      g.add(colF, colB);
    }

    // Cracked Dark Double Doors + Weathered Ancestral Clan Plaque (牌匾) on the South (+Z) facade
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 0.25), darkWoodMat);
    door.position.set(0, 2.32, obs.d * 0.415);
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 0.24), darkWoodMat);
    plaque.position.set(0, 0.72 + wallH - 0.55, obs.d * 0.46);
    const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.76, 0.26), wardMat);
    plaqueTrim.position.set(0, 0.72 + wallH - 0.55, obs.d * 0.47);

    // Double-Tier Upturned Clay-Tile Roofs (重檐飛簷)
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

    // Hanging Crimson Paper Lanterns flanking the ancestral doors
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

    // 4 Corner Dark Timber Columns
    const colGeo = new THREE.BoxGeometry(0.32, wallH + 0.1, 0.32);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(colGeo, woodMat);
        col.position.set(sx * (obs.w * 0.46), baseH + wallH * 0.5, sz * (obs.d * 0.45));
        g.add(col);
      }
    }

    // Broken dark timber doorway & lattice windows on the longer facade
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

    // Traditional Pitched Dark Clay-Tile Roof with upturned eaves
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

    // Every 2nd house hangs a dim eerie red paper lantern under its eave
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
    // Cracked Grey-Brick Courtyard Wall with clay tile coping (青磚殘垣)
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
    // Weathered Stone & Vermilion Timber Gate Pier with small upturned tile cap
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
    // Withered Dark Bamboo & Dead Gnarled Tree Cluster
    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(obs.w, obs.d) * 0.44, Math.min(obs.w, obs.d) * 0.5, 0.36, 9),
      barkMat,
    );
    mound.position.y = 0.18;
    g.add(mound);

    const stalks = 9;
    for (let i = 0; i < stalks; i++) {
      const a = (i / stalks) * Math.PI * 2 + obs.variant;
      const r = (0.18 + (i % 3) * 0.13) * Math.min(obs.w, obs.d);
      const h = obs.h * (0.72 + (i % 4) * 0.12);
      const stalk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.13, h, 6),
        i % 3 === 0 ? barkMat : bambooMat,
      );
      stalk.position.set(Math.cos(a) * r, h * 0.5, Math.sin(a) * r);
      stalk.rotation.set(((i % 3) - 1) * 0.08, a, ((i % 2) - 0.5) * 0.09);
      stalk.castShadow = true;
      g.add(stalk);
    }
  } else if (obs.kind === 'well') {
    // Ancient Mossy Village Stone Well (枯井) with timber wellhead & broken tile canopy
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
    // Roadside Earth-God Mini Shrine (荒村土地廟)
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
    // Overgrown Ancestral Grave Mound & Tilted Weathered Stone Steles (荒塚殘碑)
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
    // Ancient Carved Stone Lantern / Guardian Pedestal (石燈籠)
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
    // Abandoned Wooden Cart & Supply Crates (廢棄木車)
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
    return { group, type, bodyMesh, coreMesh, headGroup, armL, armR, ringA, ringB, cooldownHalo, slowRing };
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
export function createInteractableMesh(prop: InteractableProp): InteractableMeshRig {
  const group = new THREE.Group();
  group.position.set(prop.x, 0, prop.z);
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
