import * as THREE from 'three';
import { ARENA_HALF } from '../shared/mapGen';
import type { GhostType, InteractableProp, ItemType, Obstacle } from '../shared/types';
import type { ProceduralTexturePack } from './textures';

export const PLAYER_COLORS = ['#f5b95b', '#60a5fa', '#4ade80', '#f472b6'];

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
 * Build the entire 120m x 120m Haunted Sanctuary Courtyard perimeter,
 * Central Bell Tower, outer pine silhouette horizon, and random obstacles.
 */
export function buildCourtyardEnvironment(
  scene: THREE.Scene,
  obstacles: Obstacle[],
  textures: ProceduralTexturePack,
): THREE.Group {
  const envGroup = new THREE.Group();

  // 1. Main Courtyard Flagstone Ground (120x120) + Extended Outer Moor Ground (340x340 so no void edge!)
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: 0x10161e,
    roughness: 0.96,
    metalness: 0.04,
  });
  const outerGround = new THREE.Mesh(new THREE.PlaneGeometry(360, 360), outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  envGroup.add(outerGround);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.groundColor,
    bumpMap: textures.groundBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.06,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_HALF * 2, ARENA_HALF * 2), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  envGroup.add(floor);

  // Courtyard radial stone plaza paths (elevated 0.025m to prevent Z-fighting)
  const pathMat = new THREE.MeshStandardMaterial({
    color: 0x353e4d,
    roughness: 0.78,
    metalness: 0.08,
  });
  const pathNS = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, ARENA_HALF * 1.92), pathMat);
  pathNS.position.set(0, 0.025, 0);
  pathNS.receiveShadow = true;
  envGroup.add(pathNS);
  const pathEW = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 1.92, 0.05, 5.6), pathMat);
  pathEW.position.set(0, 0.026, 0);
  pathEW.receiveShadow = true;
  envGroup.add(pathEW);

  // Central Plaza circular stone dais
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.0, 0.09, 28), pathMat);
  dais.position.set(0, 0.045, 0);
  dais.receiveShadow = true;
  envGroup.add(dais);

  // Shared Architectural Materials
  const wallStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.12,
    roughness: 0.84,
    metalness: 0.08,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2a313e,
    roughness: 0.55,
    metalness: 0.35,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x9b7440,
    roughness: 0.32,
    metalness: 0.82,
  });
  const wardStripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.boundaryWard,
    emissive: 0xd97706,
    emissiveMap: textures.boundaryWard,
    emissiveIntensity: 1.45,
    roughness: 0.4,
    metalness: 0.2,
  });
  const emberGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffc66d,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hedgeColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodColor,
    roughness: 0.78,
    metalness: 0.12,
  });

  // 2. UNMISTAKABLE PERIMETER FORTRESS BOUNDARY (±60m)
  // Thick stone walls + upper battlements + glowing amber boundary ward strips + flaming ward braziers every 12m
  const wallLen = ARENA_HALF * 2 + 2;
  const wallH = 6.5;
  const wallT = 2.4;
  const wallSpecs = [
    { x: 0, z: -ARENA_HALF, w: wallLen, d: wallT, rotY: 0, innerOffsetZ: 1.24, innerOffsetX: 0 },
    { x: 0, z: ARENA_HALF, w: wallLen, d: wallT, rotY: 0, innerOffsetZ: -1.24, innerOffsetX: 0 },
    { x: -ARENA_HALF, z: 0, w: wallT, d: wallLen, rotY: Math.PI / 2, innerOffsetZ: 0, innerOffsetX: 1.24 },
    { x: ARENA_HALF, z: 0, w: wallT, d: wallLen, rotY: Math.PI / 2, innerOffsetZ: 0, innerOffsetX: -1.24 },
  ];

  for (const ws of wallSpecs) {
    // Main fortress curtain wall
    const wall = new THREE.Mesh(new THREE.BoxGeometry(ws.w, wallH, ws.d), wallStoneMat);
    wall.position.set(ws.x, wallH * 0.5, ws.z);
    wall.receiveShadow = true;
    envGroup.add(wall);

    // Stone coping cap along top
    const cap = new THREE.Mesh(new THREE.BoxGeometry(ws.w + 0.3, 0.45, ws.d + 0.3), darkTrimMat);
    cap.position.set(ws.x, wallH + 0.22, ws.z);
    envGroup.add(cap);

    // Continuous glowing boundary ward band along the inner face at eye-level (y=1.15m) so boundary is unmistakable!
    const stripW = ws.w > ws.d ? ARENA_HALF * 2 - 2.4 : 0.14;
    const stripD = ws.w > ws.d ? 0.14 : ARENA_HALF * 2 - 2.4;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(stripW, 0.34, stripD), wardStripMat);
    strip.position.set(ws.x + ws.innerOffsetX, 1.1, ws.z + ws.innerOffsetZ);
    envGroup.add(strip);
  }

  const graveMat = new THREE.MeshStandardMaterial({
    color: 0x3a414d,
    roughness: 0.92,
    metalness: 0.05,
  });
  const wispMat = new THREE.MeshBasicMaterial({
    color: 0x5eead4,
    transparent: true,
    opacity: 0.65,
  });

  // Instanced Perimeter Buttress Pillars + Flame Braziers along all 4 walls
  const brazierCoords: Array<{ x: number; z: number }> = [];
  for (let pos = -48; pos <= 48; pos += 12) {
    brazierCoords.push({ x: pos, z: -ARENA_HALF + 1.5 });
    brazierCoords.push({ x: pos, z: ARENA_HALF - 1.5 });
    brazierCoords.push({ x: -ARENA_HALF + 1.5, z: pos });
    brazierCoords.push({ x: ARENA_HALF - 1.5, z: pos });
  }
  const pillarGeo = new THREE.BoxGeometry(1.4, 7.6, 1.4);
  const pillarInst = new THREE.InstancedMesh(pillarGeo, darkTrimMat, brazierCoords.length);
  const flameGeo = new THREE.OctahedronGeometry(0.42, 0);
  const flameInst = new THREE.InstancedMesh(flameGeo, emberGlowMat, brazierCoords.length);
  const dummy = new THREE.Object3D();

  brazierCoords.forEach((bc, idx) => {
    dummy.position.set(bc.x, 3.8, bc.z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    pillarInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(bc.x, 8.15, bc.z);
    dummy.rotation.set(0, idx * 0.5, 0);
    dummy.updateMatrix();
    flameInst.setMatrixAt(idx, dummy.matrix);
  });
  pillarInst.computeBoundingSphere();
  flameInst.computeBoundingSphere();
  envGroup.add(pillarInst, flameInst);

  // Perimeter Wall Clutter (barrels, rubble boulders, stone benches tucked safely in the 58.1m border strip)
  const skirtClutterCount = 44;
  const barrelGeo = new THREE.CylinderGeometry(0.42, 0.46, 1.05, 10);
  const boulderGeo = new THREE.DodecahedronGeometry(0.65, 0);
  const barrelInst = new THREE.InstancedMesh(barrelGeo, woodMat, skirtClutterCount);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, graveMat, skirtClutterCount);
  for (let i = 0; i < skirtClutterCount; i++) {
    const side = i % 4;
    const along = -50 + ((i * 23) % 100);
    const offset = 58.15;
    const bx = side === 0 ? along : side === 1 ? along : side === 2 ? -offset : offset;
    const bz = side === 0 ? -offset : side === 1 ? offset : along;
    dummy.position.set(bx, 0.52, bz);
    dummy.scale.set(1, 0.9 + (i % 3) * 0.14, 1);
    dummy.rotation.set(0, i * 0.8, 0);
    dummy.updateMatrix();
    barrelInst.setMatrixAt(i, dummy.matrix);

    const rx = side === 0 ? along + 2.2 : side === 1 ? along - 2.2 : side === 2 ? -offset + 0.15 : offset - 0.15;
    const rz = side === 0 ? -offset + 0.15 : side === 1 ? offset - 0.15 : along + 2.2;
    dummy.position.set(rx, 0.34, rz);
    dummy.scale.set(0.8 + (i % 4) * 0.25, 0.65 + (i % 3) * 0.2, 0.8 + (i % 3) * 0.2);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
    dummy.updateMatrix();
    boulderInst.setMatrixAt(i, dummy.matrix);
  }
  barrelInst.computeBoundingSphere();
  boulderInst.computeBoundingSphere();
  envGroup.add(barrelInst, boulderInst);

  // Scattered low ground debris (cracked stone slabs & rubble flecks flush with ground, zero collision)
  const debrisCount = 140;
  const debrisGeo = new THREE.BoxGeometry(0.45, 0.06, 0.32);
  const debrisInst = new THREE.InstancedMesh(debrisGeo, graveMat, debrisCount);
  for (let i = 0; i < debrisCount; i++) {
    const angle = i * 2.39996;
    const rad = 10 + ((i * 19.7) % 46);
    const dx = Math.cos(angle) * rad;
    const dz = Math.sin(angle) * rad;
    dummy.position.set(dx, 0.03, dz);
    dummy.scale.set(0.6 + (i % 5) * 0.22, 0.7 + (i % 3) * 0.3, 0.6 + (i % 4) * 0.2);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    debrisInst.setMatrixAt(i, dummy.matrix);
  }
  debrisInst.computeBoundingSphere();
  envGroup.add(debrisInst);

  // 4 Tall Corner Watchtowers (14.5m tall landmark anchors at the 4 corners)
  const corners = [
    [-ARENA_HALF, -ARENA_HALF],
    [ARENA_HALF, -ARENA_HALF],
    [ARENA_HALF, ARENA_HALF],
    [-ARENA_HALF, ARENA_HALF],
  ];
  for (const [cx, cz] of corners) {
    const tower = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.2, 11.5, 6.2), wallStoneMat);
    base.position.y = 5.75;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.2, 7.0), darkTrimMat);
    crown.position.y = 12.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 3.8, 4), darkTrimMat);
    roof.position.y = 14.6;
    roof.rotation.y = Math.PI / 4;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 12), emberGlowMat);
    beacon.position.y = 12.9;
    tower.add(base, crown, roof, beacon);
    tower.position.set(cx, 0, cz);
    envGroup.add(tower);
  }

  // 3. Central Bell Tower Roof, Hanging Bronze Bell, Ritual Floor Ring & Overhead Prayer Talismans
  const bellCanopy = new THREE.Group();
  const beamN = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.1, 1.6), darkTrimMat);
  beamN.position.set(0, 12.5, -5.4);
  const beamS = beamN.clone();
  beamS.position.set(0, 12.5, 5.4);
  const beamE = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 12.8), darkTrimMat);
  beamE.position.set(5.4, 12.5, 0);
  const beamW = beamE.clone();
  beamW.position.set(-5.4, 12.5, 0);

  const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 4.0, 4), darkTrimMat);
  lowerRoof.position.set(0, 14.9, 0);
  lowerRoof.rotation.y = Math.PI / 4;

  const roofCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.3, 1.8, 8), darkTrimMat);
  roofCollar.position.set(0, 16.5, 0);

  const upperSpire = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.2, 4), bronzeMat);
  upperSpire.position.set(0, 19.6, 0);
  upperSpire.rotation.y = Math.PI / 4;

  // Hanging Bronze Bell in center
  const bellPoints = [
    new THREE.Vector2(0.0, 0),
    new THREE.Vector2(1.4, 0.05),
    new THREE.Vector2(1.15, 0.7),
    new THREE.Vector2(0.85, 1.7),
    new THREE.Vector2(0.55, 2.3),
    new THREE.Vector2(0.0, 2.5),
  ];
  const bellGeo = new THREE.LatheGeometry(bellPoints, 16);
  const bell = new THREE.Mesh(bellGeo, bronzeMat);
  bell.position.set(0, 9.2, 0);
  const lanternOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), emberGlowMat);
  lanternOrb.position.set(0, 8.6, 0);

  // Subtle bronze ritual ring inlaid on the central dais floor
  const daisRing = new THREE.Mesh(
    new THREE.RingGeometry(4.2, 4.55, 36),
    new THREE.MeshBasicMaterial({
      color: 0xb45309,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  daisRing.rotation.x = -Math.PI / 2;
  daisRing.position.y = 0.095;

  // Hanging talisman banners under bell tower canopy (high overhead y > 6.5m)
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0x7c2d12,
    emissive: 0x450a0a,
    emissiveIntensity: 0.4,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  for (let b = 0; b < 8; b++) {
    const ba = (b / 8) * Math.PI * 2;
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 0.04), bannerMat);
    banner.position.set(Math.cos(ba) * 4.2, 10.6, Math.sin(ba) * 4.2);
    banner.rotation.y = -ba + Math.PI / 2;
    bellCanopy.add(banner);
  }

  bellCanopy.add(beamN, beamS, beamE, beamW, lowerRoof, roofCollar, upperSpire, bell, lanternOrb, daisRing);
  envGroup.add(bellCanopy);

  // Floating eerie Will-o'-the-Wisps orbiting in the night mist (high enough to not clutter ground)
  const wispGroup = new THREE.Group();
  wispGroup.name = 'wisps';
  for (let w = 0; w < 18; w++) {
    const ang = (w / 18) * Math.PI * 2;
    const dist = 16 + (w % 4) * 11;
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), wispMat);
    wisp.position.set(Math.cos(ang) * dist, 2.6 + (w % 3) * 0.9, Math.sin(ang) * dist);
    wisp.userData = { baseY: wisp.position.y, phase: w * 0.9 };
    wispGroup.add(wisp);
  }
  envGroup.add(wispGroup);

  // 4. Composite 3D Architectural Obstacles (matched 1:1 to server collision boxes!)
  for (const obs of obstacles) {
    const group = buildObstacleGroup(obs, wallStoneMat, darkTrimMat, bronzeMat, hedgeMat, woodMat, emberGlowMat);
    group.position.set(obs.x, 0, obs.z);
    envGroup.add(group);
  }

  // 5. Archway Lintels + Hanging Paper Talismans connecting the 4 quadrant twin arch pillars
  const quadCenters = [
    { x: -28, z: -28, horiz: true },
    { x: 28, z: -28, horiz: false },
    { x: 28, z: 28, horiz: true },
    { x: -28, z: 28, horiz: false },
  ];
  const talismanMat = new THREE.MeshStandardMaterial({
    color: 0xd6c6ae,
    emissive: 0x3b1f0e,
    emissiveIntensity: 0.35,
    roughness: 0.85,
  });
  for (const qc of quadCenters) {
    const lintel = new THREE.Mesh(
      new THREE.BoxGeometry(qc.horiz ? 9.8 : 2.3, 1.0, qc.horiz ? 2.3 : 9.8),
      darkTrimMat,
    );
    lintel.position.set(qc.x, 5.5, qc.z);
    const roofBar = new THREE.Mesh(
      new THREE.BoxGeometry(qc.horiz ? 10.6 : 2.9, 0.45, qc.horiz ? 2.9 : 10.6),
      bronzeMat,
    );
    roofBar.position.set(qc.x, 6.2, qc.z);
    envGroup.add(lintel, roofBar);

    for (let t = -2; t <= 2; t += 2) {
      const tal = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.04), talismanMat);
      tal.position.set(qc.x + (qc.horiz ? t * 1.1 : 0), 4.5, qc.z + (qc.horiz ? 0 : t * 1.1));
      tal.rotation.y = qc.horiz ? 0 : Math.PI / 2;
      envGroup.add(tal);
    }
  }

  // 6. Outer Misty Pine Groves beyond the perimeter fortress walls (for natural horizon depth)
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 5.0, 6);
  const canopyGeo = new THREE.ConeGeometry(2.6, 9.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e1712, roughness: 0.96 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x101d17, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const ring = ARENA_HALF + 8 + (i % 4) * 8;
    const tx = Math.cos(angle) * ring;
    const tz = Math.sin(angle) * ring;
    const scale = 0.85 + (i % 5) * 0.14;
    dummy.position.set(tx, 2.5 * scale, tz);
    dummy.scale.set(scale, scale, scale);
    dummy.rotation.set(0, angle, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 8.2 * scale, tz);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
  }
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  envGroup.add(trunks, canopies);

  scene.add(envGroup);
  return envGroup;
}

/** Build composite 3-6 part obstacle model grounded at y=0 */
function buildObstacleGroup(
  obs: Obstacle,
  stoneMat: THREE.Material,
  trimMat: THREE.Material,
  bronzeMat: THREE.Material,
  hedgeMat: THREE.Material,
  woodMat: THREE.Material,
  glowMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  if (obs.kind === 'ruin_wall') {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.45, obs.d), trimMat);
    plinth.position.y = 0.225;
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.96, obs.h - 0.7, obs.d * 0.92), stoneMat);
    body.position.y = 0.45 + (obs.h - 0.7) * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 1.02, 0.28, obs.d * 1.04), trimMat);
    cap.position.y = obs.h - 0.14;
    g.add(plinth, body, cap);
  } else if (obs.kind === 'hedge') {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.4, obs.d), stoneMat);
    curb.position.y = 0.2;
    const bush = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.94, obs.h - 0.4, obs.d * 0.94), hedgeMat);
    bush.position.y = 0.4 + (obs.h - 0.4) * 0.5;
    bush.castShadow = true;
    bush.receiveShadow = true;
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.84, 0.35, obs.d * 0.84), hedgeMat);
    topTrim.position.y = obs.h + 0.12;
    g.add(curb, bush, topTrim);
  } else if (obs.kind === 'crates') {
    // Stacked composite timber cargo barricade + iron barrel + dim lantern
    const mainCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.85, obs.h * 0.62, obs.d * 0.85), woodMat);
    mainCrate.position.set(0, obs.h * 0.31, 0);
    mainCrate.castShadow = true;
    mainCrate.receiveShadow = true;
    const upperCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.52, obs.h * 0.44, obs.d * 0.52), woodMat);
    upperCrate.position.set(obs.w * 0.12, obs.h * 0.62 + obs.h * 0.22, -obs.d * 0.1);
    upperCrate.rotation.y = 0.22;
    const sideBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, obs.h * 0.52, 10), trimMat);
    sideBarrel.position.set(-obs.w * 0.26, obs.h * 0.26, obs.d * 0.22);
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 6, 12), bronzeMat);
    ropeCoil.rotation.x = Math.PI / 2;
    ropeCoil.position.set(-obs.w * 0.26, obs.h * 0.54, obs.d * 0.22);
    g.add(mainCrate, upperCrate, sideBarrel, ropeCoil);
  } else if (obs.kind === 'shrine') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.55, obs.d), stoneMat);
    base.position.y = 0.275;
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.72, obs.h * 0.62, obs.d * 0.72), stoneMat);
    body.position.y = 0.55 + obs.h * 0.31;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(obs.w, obs.d) * 0.72, 1.35, 4), trimMat);
    roof.position.y = 0.55 + obs.h * 0.62 + 0.67;
    roof.rotation.y = Math.PI / 4;
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), glowMat);
    lantern.position.y = 0.55 + obs.h * 0.35;
    lantern.position.z = obs.d * 0.38;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.55, 8), bronzeMat);
    finial.position.y = 0.55 + obs.h * 0.62 + 1.5;
    g.add(base, body, roof, lantern, finial);
  } else if (obs.kind === 'statue') {
    // Weathered Stone Guardian Statue on tiered plinth with bronze halo
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.92, 0.75, obs.d * 0.92), trimMat);
    plinth.position.y = 0.375;
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.78, obs.h * 0.5, 8), stoneMat);
    robe.position.y = 0.75 + obs.h * 0.25;
    robe.castShadow = true;
    const shoulders = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.48, 0.68), stoneMat);
    shoulders.position.y = 0.75 + obs.h * 0.48;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 10), stoneMat);
    head.position.y = 0.75 + obs.h * 0.62;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 6, 18), bronzeMat);
    halo.position.set(0, 0.75 + obs.h * 0.6, -0.22);
    const wardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glowMat);
    wardGem.position.set(0, 0.75 + obs.h * 0.45, 0.38);
    g.add(plinth, robe, shoulders, head, halo, wardGem);
  } else if (obs.kind === 'well') {
    // Ancient Haunted Stone Well with wooden A-frame roof & eerie glow inside
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.22, 0.95, 14), stoneMat);
    rim.position.y = 0.475;
    rim.castShadow = true;
    const darkWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.88, 14),
      new THREE.MeshBasicMaterial({ color: 0x0f3b36 }),
    );
    darkWater.rotation.x = -Math.PI / 2;
    darkWater.position.y = 0.82;
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.18), woodMat);
    postL.position.set(-0.95, 1.5, 0);
    const postR = postL.clone();
    postR.position.x = 0.95;
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 8), woodMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.y = 2.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.15, 4), trimMat);
    roof.position.y = 2.9;
    roof.rotation.y = Math.PI / 4;
    g.add(rim, darkWater, postL, postR, crossbar, roof);
  } else if (obs.kind === 'gravestone_cluster') {
    // Haunted Graveyard Cluster (stone curb + 3 tilted weathered tombstones + candle)
    const curb = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.92, 0.28, obs.d * 0.9), trimMat);
    curb.position.y = 0.14;
    curb.receiveShadow = true;
    const stoneA = new THREE.Mesh(new THREE.BoxGeometry(0.75, obs.h * 0.78, 0.28), stoneMat);
    stoneA.position.set(0, obs.h * 0.39 + 0.25, -0.2);
    stoneA.rotation.z = 0.06;
    stoneA.castShadow = true;
    const stoneB = new THREE.Mesh(new THREE.BoxGeometry(0.58, obs.h * 0.56, 0.24), stoneMat);
    stoneB.position.set(-obs.w * 0.26, obs.h * 0.28 + 0.25, 0.24);
    stoneB.rotation.set(0.08, 0.3, -0.1);
    const stoneC = new THREE.Mesh(new THREE.BoxGeometry(0.62, obs.h * 0.64, 0.24), stoneMat);
    stoneC.position.set(obs.w * 0.26, obs.h * 0.32 + 0.25, 0.22);
    stoneC.rotation.set(-0.05, -0.25, 0.08);
    const candle = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), glowMat);
    candle.position.set(0, 0.42, 0.45);
    g.add(curb, stoneA, stoneB, stoneC, candle);
  } else {
    // Pillar / Arch Pillar / Bell Tower Pillar
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.65, obs.d), trimMat);
    base.position.y = 0.325;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.82, obs.h - 1.25, obs.d * 0.82), stoneMat);
    shaft.position.y = 0.65 + (obs.h - 1.25) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const capital = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 1.06, 0.6, obs.d * 1.06), trimMat);
    capital.position.y = obs.h - 0.3;
    const bronzeBand = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.88, 0.22, obs.d * 0.88), bronzeMat);
    bronzeBand.position.y = obs.h * 0.55;
    g.add(base, shaft, capital, bronzeBand);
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
