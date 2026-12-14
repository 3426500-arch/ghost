import * as THREE from 'three';
import { ARENA_HALF } from '../shared/mapGen';
import type { GhostType, ItemType, Obstacle } from '../shared/types';
import type { ProceduralTexturePack } from './textures';

export const PLAYER_COLORS = ['#f5b95b', '#60a5fa', '#4ade80', '#f472b6'];

export interface GhostMeshRig {
  group: THREE.Group;
  type: GhostType;
  bodyMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  ringA?: THREE.Mesh;
  ringB?: THREE.Mesh;
  gazeCone?: THREE.Mesh;
  berserkHorns?: THREE.Group;
  cooldownHalo: THREE.Mesh;
}

export interface PlayerMeshRig {
  group: THREE.Group;
  lanternGlow: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  lastLabelText: string;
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
  const flameGeo = new THREE.OctahedronGeometry(0.45, 0);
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

  // 3. Central Bell Tower Roof & Hanging Bronze Bell (sits atop the 4 bell_tower_pillar obstacles at ±5.4)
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

  bellCanopy.add(beamN, beamS, beamE, beamW, lowerRoof, roofCollar, upperSpire, bell, lanternOrb);
  envGroup.add(bellCanopy);

  // 4. Composite 3D Architectural Obstacles (matched 1:1 to server collision boxes!)
  for (const obs of obstacles) {
    const group = buildObstacleGroup(obs, wallStoneMat, darkTrimMat, bronzeMat, hedgeMat, woodMat, emberGlowMat);
    group.position.set(obs.x, 0, obs.z);
    envGroup.add(group);
  }

  // 5. Archway Lintels connecting the 4 quadrant twin arch pillars
  const quadCenters = [
    { x: -28, z: -28, horiz: true },
    { x: 28, z: -28, horiz: false },
    { x: 28, z: 28, horiz: true },
    { x: -28, z: 28, horiz: false },
  ];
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
  }

  // 6. Outer Misty Pine Groves beyond the perimeter fortress walls (for natural horizon depth)
  const treeCount = 64;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.55, 5.0, 6);
  const canopyGeo = new THREE.ConeGeometry(2.6, 9.5, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.95 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x16261f, roughness: 0.9 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const ring = ARENA_HALF + 14 + (i % 4) * 9;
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
    // Stacked composite timber cargo barricade
    const mainCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.85, obs.h * 0.62, obs.d * 0.85), woodMat);
    mainCrate.position.set(0, obs.h * 0.31, 0);
    mainCrate.castShadow = true;
    mainCrate.receiveShadow = true;
    const upperCrate = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.52, obs.h * 0.44, obs.d * 0.52), woodMat);
    upperCrate.position.set(obs.w * 0.12, obs.h * 0.62 + obs.h * 0.22, -obs.d * 0.1);
    upperCrate.rotation.y = 0.22;
    const sideBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, obs.h * 0.52, 10), trimMat);
    sideBarrel.position.set(-obs.w * 0.26, obs.h * 0.26, obs.d * 0.22);
    g.add(mainCrate, upperCrate, sideBarrel);
  } else if (obs.kind === 'shrine') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(obs.w, 0.55, obs.d), stoneMat);
    base.position.y = 0.275;
    const body = new THREE.Mesh(new THREE.BoxGeometry(obs.w * 0.72, obs.h * 0.62, obs.d * 0.72), stoneMat);
    body.position.y = 0.55 + obs.h * 0.31;
    body.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(obs.w, obs.d) * 0.72, 1.35, 4), trimMat);
    roof.position.y = 0.55 + obs.h * 0.62 + 0.67;
    roof.rotation.y = Math.PI / 4;
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), glowMat);
    lantern.position.y = 0.55 + obs.h * 0.35;
    lantern.position.z = obs.d * 0.38;
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 0.55, 8), bronzeMat);
    finial.position.y = 0.55 + obs.h * 0.62 + 1.5;
    g.add(base, body, roof, lantern, finial);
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
 * Create composite 6-10 part procedural 3D Ghost models with completely distinct silhouettes:
 * - Ghost A (聽音鬼): Violet hooded acoustic stalker with bronze parabolic ear-crest & pulsing sound rings
 * - Ghost B (凝視鬼): Crimson cyclopean lantern-bearer wraith with sweeping volumetric gaze cone
 * - Ghost C (穿牆狂暴鬼): Ethereal ice-teal phase phantom that transforms into fiery horned Berserk demon
 */
export function createGhostMesh(type: GhostType, shadowTex: THREE.CanvasTexture): GhostMeshRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 1.05));

  // Cooldown / stun halo on the ground (visible when ghost is in 5s catch pause or stunned)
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

  if (type === 'A') {
    // 鬼A: Acoustic Stalker (Indigo shroud + bronze resonant ear-dish + dual acoustic rings)
    const cloakPts = [
      new THREE.Vector2(0.75, 0.15),
      new THREE.Vector2(0.58, 0.9),
      new THREE.Vector2(0.42, 1.75),
      new THREE.Vector2(0.52, 2.05),
      new THREE.Vector2(0.0, 2.2),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x3b2f7f,
      emissive: 0x261a66,
      emissiveIntensity: 0.7,
      roughness: 0.7,
      metalness: 0.15,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 16), bodyMat);
    bodyMesh.castShadow = true;

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xd9d2f5,
      roughness: 0.35,
      metalness: 0.2,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 14), headMat);
    head.position.y = 2.02;

    // Resonant bronze acoustic ear-dish crest
    const earMat = new THREE.MeshStandardMaterial({
      color: 0xc29b57,
      roughness: 0.25,
      metalness: 0.85,
    });
    const earDishL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 8, 18, Math.PI * 1.4), earMat);
    earDishL.position.set(-0.36, 2.08, 0.05);
    earDishL.rotation.set(0, 0.4, 0.6);
    const earDishR = earDishL.clone();
    earDishR.position.x = 0.36;
    earDishR.rotation.set(0, -0.4, -0.6);

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xa78bfa,
      emissive: 0x8b5cf6,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), coreMat);
    coreMesh.position.set(0, 1.45, 0.42);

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

    group.add(bodyMesh, head, earDishL, earDishR, coreMesh, ringA, ringB);
    return { group, type, bodyMesh, coreMesh, ringA, ringB, cooldownHalo };
  }

  if (type === 'B') {
    // 鬼B: Sight Pursuer (Crimson hooded wraith + cyclopean lantern eye + sweeping gaze cone!)
    const cloakPts = [
      new THREE.Vector2(0.82, 0.1),
      new THREE.Vector2(0.55, 1.15),
      new THREE.Vector2(0.46, 1.95),
      new THREE.Vector2(0.32, 2.45),
      new THREE.Vector2(0.0, 2.65),
    ];
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x451520,
      emissive: 0x2b0a12,
      emissiveIntensity: 0.6,
      roughness: 0.75,
      metalness: 0.12,
    });
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 16), bodyMat);
    bodyMesh.castShadow = true;

    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.45,
      metalness: 0.45,
    });
    const shoulders = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.42, 0.45, 8), shoulderMat);
    shoulders.position.y = 1.88;

    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xff6b81,
      emissive: 0xf43f5e,
      emissiveIntensity: 2.6,
      roughness: 0.15,
    });
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 14), coreMat);
    coreMesh.position.set(0, 2.08, 0.36);

    // Sweeping translucent vision cone pointing along +Z (ghost's forward direction)
    const coneGeo = new THREE.ConeGeometry(4.4, 12.0, 20, 1, true);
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
    gazeCone.position.set(0, 1.95, 0.4);

    // Skeletal claws reaching forward
    const clawGeo = new THREE.ConeGeometry(0.11, 0.72, 6);
    const clawL = new THREE.Mesh(clawGeo, shoulderMat);
    clawL.position.set(-0.52, 1.48, 0.45);
    clawL.rotation.x = Math.PI * 0.42;
    const clawR = clawL.clone();
    clawR.position.x = 0.52;

    group.add(bodyMesh, shoulders, coreMesh, gazeCone, clawL, clawR);
    return { group, type, bodyMesh, coreMesh, gazeCone, cooldownHalo };
  }

  // 鬼C: Phase Berserker (Translucent Ice-Teal ghost that transforms into Burning Crimson Horned Demon!)
  const cloakPts = [
    new THREE.Vector2(0.18, 0.25),
    new THREE.Vector2(0.62, 0.9),
    new THREE.Vector2(0.48, 1.78),
    new THREE.Vector2(0.36, 2.25),
    new THREE.Vector2(0.0, 2.48),
  ];
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x5eead4,
    emissive: 0x0d9488,
    emissiveIntensity: 1.0,
    transparent: true,
    opacity: 0.52,
    roughness: 0.28,
    metalness: 0.25,
  });
  const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(cloakPts, 16), bodyMat);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x99f6e4,
    emissive: 0x2dd4bf,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
  coreMesh.position.set(0, 1.98, 0.18);

  // Berserk crown horns & shoulder spikes (hidden in normal phase, blaze bright in berserk!)
  const berserkHorns = new THREE.Group();
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xff5522,
    emissive: 0xff3b00,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const hornGeo = new THREE.ConeGeometry(0.14, 0.85, 6);
  const hornL = new THREE.Mesh(hornGeo, hornMat);
  hornL.position.set(-0.34, 2.48, 0.05);
  hornL.rotation.z = 0.45;
  const hornR = hornL.clone();
  hornR.position.x = 0.34;
  hornR.rotation.z = -0.45;
  const spikeL = new THREE.Mesh(hornGeo, hornMat);
  spikeL.position.set(-0.68, 1.72, 0.1);
  spikeL.rotation.z = 1.05;
  const spikeR = spikeL.clone();
  spikeR.position.x = 0.68;
  spikeR.rotation.z = -1.05;
  berserkHorns.add(hornL, hornR, spikeL, spikeR);
  berserkHorns.visible = false;

  group.add(bodyMesh, coreMesh, berserkHorns);
  return { group, type, bodyMesh, coreMesh, berserkHorns, cooldownHalo };
}

/** Create a composite 3D survivor avatar for remote multiplayer teammates */
export function createRemotePlayerMesh(
  name: string,
  colorIndex: number,
  shadowTex: THREE.CanvasTexture,
): PlayerMeshRig {
  const group = new THREE.Group();
  group.add(createContactShadow(shadowTex, 0.72));

  const accentHex = PLAYER_COLORS[colorIndex % PLAYER_COLORS.length];
  const cloakMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.68,
    metalness: 0.1,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.75,
    metalness: 0.18,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdcc4a6,
    roughness: 0.62,
  });

  // Boots/legs base
  const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.75, 10), darkMat);
  lower.position.y = 0.38;
  // Explorer tunic/cloak torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.78, 10), cloakMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  // Head + hood
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), skinMat);
  head.position.y = 1.66;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.34, 10), cloakMat);
  hood.position.set(0, 1.82, -0.04);
  // Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.22), darkMat);
  pack.position.set(0, 1.15, 0.32);
  // Handheld warm lantern so teammates are easily spotted in the courtyard
  const lanternGlow = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
    }),
  );
  lanternGlow.position.set(0.38, 1.12, -0.38);

  // Floating Name Sprite
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 64;
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false }),
  );
  labelSprite.position.y = 2.38;
  labelSprite.scale.set(2.1, 0.52, 1);

  const rig: PlayerMeshRig = {
    group,
    lanternGlow,
    labelSprite,
    labelCanvas,
    lastLabelText: '',
  };
  updatePlayerLabelSprite(rig, name, 2, accentHex);

  group.add(lower, torso, head, hood, pack, lanternGlow, labelSprite);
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

/** Create composite 3D pickup models for the 4 tactical items */
export function createItemMesh(type: ItemType, shadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  g.add(createContactShadow(shadowTex, 0.65));

  const colors: Record<ItemType, { main: number; emissive: number }> = {
    speed: { main: 0xfbbf24, emissive: 0xd97706 },
    stealth: { main: 0x38bdf8, emissive: 0x0284c7 },
    flash: { main: 0xc084fc, emissive: 0x9333ea },
    decoy: { main: 0x34d399, emissive: 0x059669 },
  };
  const pal = colors[type];

  // Ground beacon ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.6, 20),
    new THREE.MeshBasicMaterial({
      color: pal.main,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  const bobGroup = new THREE.Group();
  bobGroup.name = 'bob';
  bobGroup.position.y = 0.95;

  const relicMat = new THREE.MeshStandardMaterial({
    color: pal.main,
    emissive: pal.emissive,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.5,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xe2d4ba,
    roughness: 0.35,
    metalness: 0.75,
  });

  if (type === 'speed') {
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), relicMat);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.06), frameMat);
    wingL.position.set(-0.34, 0.08, 0);
    wingL.rotation.z = 0.4;
    const wingR = wingL.clone();
    wingR.position.x = 0.34;
    wingR.rotation.z = -0.4;
    bobGroup.add(core, wingL, wingR);
  } else if (type === 'stealth') {
    const outer = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.07, 8, 18), frameMat);
    const crystal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), relicMat);
    bobGroup.add(outer, crystal);
  } else if (type === 'flash') {
    const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), relicMat);
    const bandA = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 20), frameMat);
    const bandB = bandA.clone();
    bandB.rotation.x = Math.PI / 2;
    bobGroup.add(prism, bandA, bandB);
  } else {
    // Decoy Bell
    const bell = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.48, 12), relicMat);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 12), frameMat);
    handle.position.y = 0.26;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), frameMat);
    clapper.position.y = -0.24;
    bobGroup.add(bell, handle, clapper);
  }

  g.add(bobGroup);
  return g;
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
