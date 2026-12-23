import { useEffect, useRef } from 'react';
import {
  BookOpen,
  Camera,
  Compass,
  Eye,
  Feather,
  Flame,
  HeartPulse,
  Infinity as InfinityIcon,
  Pause,
  Shield,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  FLOOR_2_Y,
  RAMP_ZONES,
  VILLAGE_3F_WINDOWS,
  VILLAGE_RAMP_ZONES,
  getFloorIndex,
} from '../shared/mapGen';
import { STORY_ACTS } from '../shared/storyContent';
import { PLAYER_COLORS } from '../game/models';
import type { NetConnectionStatus } from '../game/netClient';
import type {
  AimedGhostInfo,
  NearbyBreachInfo,
  NearbyInteractableInfo,
} from '../game/ThreeEngine';
import {
  MAP_CATALOG,
  type DecoyBell,
  type DevCommand,
  type DroppedRemnant,
  type EscapeRift,
  type GhostState,
  type InteractableKind,
  type InteractableProp,
  type ItemType,
  type MaliceBreach,
  type MapId,
  type Obstacle,
  type PlayerState,
  type TrapHazard,
} from '../shared/types';
import { GHOST_META, ITEM_META, ItemSvgIcon, LifeHeartIcon } from './ItemIcons';

const ALL_ITEM_TYPES: ItemType[] = [
  'speed',
  'stealth',
  'flash',
  'decoy',
  'curse_bell',
  'swap_talisman',
  'snare_trap',
  'mist_bomb',
];

const PROP_META: Record<InteractableKind, { name: string; action: string }> = {
  barricade: { name: '封門鐵閘', action: '落下鐵閘阻擋鬼魂 (6.5s)' },
  brazier: { name: '鎮邪火盆', action: '點燃火油灼燒並緩速鬼魂' },
  ward_gong: { name: '鎮魂銅鑼', action: '敲響震暈並緩速周圍鬼魂' },
};

interface GameHudProps {
  mapId: MapId;
  timeRemaining: number;
  storyAct: 1 | 2 | 3 | 4;
  maliceAmp: number;
  maliceBreaches: MaliceBreach[];
  droppedRemnants: DroppedRemnant[];
  escapeRift: EscapeRift | null;
  localPlayer: PlayerState | null;
  localGhost: GhostState | null;
  isSolo: boolean;
  players: PlayerState[];
  ghosts: GhostState[];
  decoys: DecoyBell[];
  traps: TrapHazard[];
  obstacles: Obstacle[];
  interactables: InteractableProp[];
  nearbyProp: NearbyInteractableInfo | null;
  nearbyBreach: NearbyBreachInfo | null;
  aimedGhost: AimedGhostInfo | null;
  photoFlashActive: boolean;
  connectionStatus: NetConnectionStatus;
  localPose: { x: number; y?: number; z: number; yaw: number };
  nearestDangerDist: number;
  anyBerserk: boolean;
  pointerLocked: boolean;
  muted: boolean;
  alertBanner: { text: string; tone: 'danger' | 'info' | 'berserk' } | null;
  canUseDevTools: boolean;
  devPanelOpen: boolean;
  devFreezeGhosts: boolean;
  thirdPersonMode: boolean;
  onToggleDevPanel: () => void;
  onToggleThirdPerson: () => void;
  onSendDevCommand: (cmd: DevCommand) => void;
  onUseItem: (slotIndex: number) => void;
  onDropItem: (slotIndex: number) => void;
  onInteract: () => void;
  onPhotograph: () => void;
  onOpenDossier: () => void;
  onReconnectNow: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRequestLock: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function GameHud({
  mapId,
  timeRemaining,
  storyAct,
  maliceAmp,
  maliceBreaches,
  droppedRemnants,
  escapeRift,
  localPlayer,
  localGhost,
  isSolo,
  players,
  ghosts,
  decoys,
  traps,
  obstacles,
  interactables,
  nearbyProp,
  nearbyBreach,
  aimedGhost,
  photoFlashActive,
  connectionStatus,
  localPose,
  nearestDangerDist,
  anyBerserk,
  pointerLocked,
  muted,
  alertBanner,
  canUseDevTools,
  devPanelOpen,
  devFreezeGhosts,
  thirdPersonMode,
  onToggleDevPanel,
  onToggleThirdPerson,
  onSendDevCommand,
  onUseItem,
  onDropItem,
  onInteract,
  onPhotograph,
  onOpenDossier,
  onReconnectNow,
  onToggleMute,
  onTogglePause,
  onRequestLock,
}: GameHudProps) {
  const radarRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    mapId,
    obstacles,
    interactables,
    maliceBreaches,
    droppedRemnants,
    escapeRift,
    traps,
    decoys,
    ghosts,
    players,
    localPlayer,
    localGhost,
    localPose,
  });
  stateRef.current = {
    mapId,
    obstacles,
    interactables,
    maliceBreaches,
    droppedRemnants,
    escapeRift,
    traps,
    decoys,
    ghosts,
    players,
    localPlayer,
    localGhost,
    localPose,
  };

  // Persistent radar blips: only recorded when the 3-second sweep crosses a ghost within 42m
  const blipsRef = useRef<Map<string, { x: number; z: number; detectedAt: number }>>(new Map());
  const prevSweepRef = useRef<number>(0);

  // Circular 3-second sweeping radar (limited 42m range, uniform ghost blips lasting 1s, no type info)
  useEffect(() => {
    const canvas = radarRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const RADAR_RANGE = 42;
    const SWEEP_PERIOD_MS = 3000;
    const BLIP_LIFE_MS = 1000;
    const CSS_SIZE = 152;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(CSS_SIZE * dpr);
    canvas.height = Math.round(CSS_SIZE * dpr);

    let rafId = 0;
    let lastDrawAt = 0;

    // Check whether angle theta lies inside the angular arc swept from prev -> curr (clockwise)
    const angleInSweepArc = (theta: number, prev: number, curr: number) => {
      const TWO_PI = Math.PI * 2;
      const norm = (a: number) => ((a % TWO_PI) + TWO_PI) % TWO_PI;
      const t = norm(theta);
      const p = norm(prev);
      const c = norm(curr);
      if (p <= c) return t >= p && t <= c;
      return t >= p || t <= c;
    };

    const drawRadar = (now: number) => {
      rafId = requestAnimationFrame(drawRadar);
      if (document.hidden || now - lastDrawAt < 66) return;
      lastDrawAt = now;
      const s = stateRef.current;
      const px = s.localPose.x;
      const py = s.localPose.y ?? 0;
      const pz = s.localPose.z;
      const yaw = s.localPose.yaw;
      const myFloor = getFloorIndex(py, s.mapId);

      // World -> heading-up radar coordinates (forward look = UP / -Y on canvas)
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const radius = CSS_SIZE * 0.5 - 5;
      const scale = radius / RADAR_RANGE;
      const cx = CSS_SIZE * 0.5;
      const cy = CSS_SIZE * 0.5;

      const worldToRadar = (wx: number, wz: number) => {
        const dx = wx - px;
        const dz = wz - pz;
        // Three.js camera forward is (-sin(yaw), -cos(yaw)), right is (cos(yaw), -sin(yaw))
        const right = dx * cosY - dz * sinY;
        const forward = -dx * sinY - dz * cosY;
        return { rx: right * scale, ry: -forward * scale };
      };

      // 1 revolution every 3000ms (0 = straight up, increasing clockwise)
      const sweepAngle = ((now % SWEEP_PERIOD_MS) / SWEEP_PERIOD_MS) * Math.PI * 2;
      const prevSweep = prevSweepRef.current;
      prevSweepRef.current = sweepAngle;

      // Record ghost blips when sweep passes over them inside RADAR_RANGE (NO ghost type stored!)
      const blips = blipsRef.current;
      for (const g of s.ghosts) {
        if (s.localGhost && g.id === s.localGhost.id) continue;
        const dx = g.x - px;
        const dz = g.z - pz;
        const dist = Math.hypot(dx, dz);
        if (dist > RADAR_RANGE) continue;
        const pt = worldToRadar(g.x, g.z);
        // Clockwise angle starting from 12 o'clock (-Y)
        const blipAngle = Math.atan2(pt.rx, -pt.ry);
        if (angleInSweepArc(blipAngle, prevSweep, sweepAngle)) {
          blips.set(g.id, { x: g.x, z: g.z, detectedAt: now });
        }
      }
      // Prune expired blips after 1 second
      for (const [id, b] of blips.entries()) {
        if (now - b.detectedAt >= BLIP_LIFE_MS) {
          blips.delete(id);
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, CSS_SIZE, CSS_SIZE);

      // Clip entire radar to a true circle
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.clip();

      // Dark gritty radar dial background
      const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, radius);
      bgGrad.addColorStop(0, 'rgba(18, 22, 20, 0.96)');
      bgGrad.addColorStop(0.75, 'rgba(9, 12, 11, 0.97)');
      bgGrad.addColorStop(1, 'rgba(4, 6, 6, 0.99)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CSS_SIZE, CSS_SIZE);

      // Scrambled if blinded by miasma
      if (s.localPlayer && s.localPlayer.blindTimer > 0) {
        ctx.fillStyle = 'rgba(88, 28, 135, 0.55)';
        ctx.fillRect(0, 0, CSS_SIZE, CSS_SIZE);
        ctx.fillStyle = '#e9d5ff';
        ctx.font = '600 11px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('訊號干擾', cx, cy + 4);
        ctx.restore();
        return;
      }

      // Concentric range rings (14m / 28m / 42m) & crosshairs
      ctx.strokeStyle = 'rgba(186, 152, 92, 0.16)';
      ctx.lineWidth = 1;
      for (const frac of [0.33, 0.66, 1]) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * frac, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - radius, cy);
      ctx.lineTo(cx + radius, cy);
      ctx.moveTo(cx, cy - radius);
      ctx.lineTo(cx, cy + radius);
      ctx.stroke();

      // Draw rotated local floor obstacles & ramps within radar range
      ctx.save();
      ctx.translate(cx, cy);

      // Ramps / staircases highlighted in amber so players can locate multi-floor stairs quickly
      const activeRamps = s.mapId === 'ancient_village' ? VILLAGE_RAMP_ZONES : RAMP_ZONES;
      for (const r of activeRamps) {
        if (Math.hypot(r.x - px, r.z - pz) > RADAR_RANGE + 14) continue;
        const connectsMyFloor =
          s.mapId === 'factory' ||
          getFloorIndex(r.yLow ?? 0, s.mapId) === myFloor ||
          getFloorIndex(r.yHigh ?? 4.8, s.mapId) === myFloor;
        ctx.fillStyle = connectsMyFloor
          ? 'rgba(217, 159, 64, 0.42)'
          : 'rgba(217, 159, 64, 0.14)';
        const hw = r.w * 0.5;
        const hd = r.d * 0.5;
        const p1 = worldToRadar(r.x - hw, r.z - hd);
        const p2 = worldToRadar(r.x + hw, r.z - hd);
        const p3 = worldToRadar(r.x + hw, r.z + hd);
        const p4 = worldToRadar(r.x - hw, r.z + hd);
        ctx.beginPath();
        ctx.moveTo(p1.rx, p1.ry);
        ctx.lineTo(p2.rx, p2.ry);
        ctx.lineTo(p3.rx, p3.ry);
        ctx.lineTo(p4.rx, p4.ry);
        ctx.closePath();
        ctx.fill();
      }

      // 3F Jump-Out Escape Windows highlighted in glowing cyan when player is on Mansion 3F
      if (s.mapId === 'ancient_village' && myFloor === 2) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
        ctx.lineWidth = 2.4;
        for (const win of VILLAGE_3F_WINDOWS) {
          if (Math.hypot(win.x - px, win.z - pz) > RADAR_RANGE + 6) continue;
          const alongX = win.side === 'south' || win.side === 'north';
          const half = win.width * 0.5;
          const a = worldToRadar(win.x - (alongX ? half : 0), win.z - (alongX ? 0 : half));
          const b = worldToRadar(win.x + (alongX ? half : 0), win.z + (alongX ? 0 : half));
          ctx.beginPath();
          ctx.moveTo(a.rx, a.ry);
          ctx.lineTo(b.rx, b.ry);
          ctx.stroke();
        }
      }

      // Obstacles on current floor only (dimmer if wrong floor so layout reads clearly)
      for (const obs of s.obstacles) {
        if (Math.hypot(obs.x - px, obs.z - pz) > RADAR_RANGE + 10) continue;
        const sameFloor = (obs.floor ?? 0) === myFloor;
        ctx.fillStyle = sameFloor ? 'rgba(155, 163, 174, 0.34)' : 'rgba(100, 108, 118, 0.1)';
        const hw = obs.w * 0.5;
        const hd = obs.d * 0.5;
        const p1 = worldToRadar(obs.x - hw, obs.z - hd);
        const p2 = worldToRadar(obs.x + hw, obs.z - hd);
        const p3 = worldToRadar(obs.x + hw, obs.z + hd);
        const p4 = worldToRadar(obs.x - hw, obs.z + hd);
        ctx.beginPath();
        ctx.moveTo(p1.rx, p1.ry);
        ctx.lineTo(p2.rx, p2.ry);
        ctx.lineTo(p3.rx, p3.ry);
        ctx.lineTo(p4.rx, p4.ry);
        ctx.closePath();
        ctx.fill();
      }

      // Active interactables on same floor
      for (const prop of s.interactables) {
        if ((prop.floor ?? 0) !== myFloor) continue;
        if (Math.hypot(prop.x - px, prop.z - pz) > RADAR_RANGE) continue;
        const pt = worldToRadar(prop.x, prop.z);
        const ready = prop.activeTimer <= 0 && prop.cooldownTimer <= 0;
        ctx.fillStyle =
          prop.activeTimer > 0
            ? '#f97316'
            : ready
              ? 'rgba(251, 191, 36, 0.8)'
              : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(pt.rx - 2, pt.ry - 2, 4, 4);
      }

      // Malice Breaches (only visible to investigators — NEVER shown to player-controlled ghosts!)
      if (!s.localGhost) {
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.006);
        for (const br of s.maliceBreaches) {
          if (br.sealed) continue;
          const pt = worldToRadar(br.x, br.z);
          const rDist = Math.hypot(pt.rx, pt.ry);
          if (rDist <= radius - 5) {
            ctx.fillStyle = `rgba(244, 63, 94, ${pulse})`;
            ctx.strokeStyle = 'rgba(255, 228, 230, 0.9)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(pt.rx, pt.ry - 4.8);
            ctx.lineTo(pt.rx + 4.2, pt.ry);
            ctx.lineTo(pt.rx, pt.ry + 4.8);
            ctx.lineTo(pt.rx - 4.2, pt.ry);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            // Rim directional blip so investigators can always track distant unsealed breaches
            const edgeR = radius - 4.5;
            const nx = pt.rx / rDist;
            const ny = pt.ry / rDist;
            ctx.fillStyle = `rgba(244, 63, 94, ${0.7 + 0.3 * pulse})`;
            ctx.beginPath();
            ctx.arc(nx * edgeR, ny * edgeR, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Dropped Remnants (bright amber beacon, also shown on rim)
      for (const rem of s.droppedRemnants) {
        const pt = worldToRadar(rem.x, rem.z);
        const rDist = Math.hypot(pt.rx, pt.ry);
        if (rDist <= radius - 4) {
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(pt.rx, pt.ry, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          const edgeR = radius - 5;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc((pt.rx / rDist) * edgeR, (pt.ry / rDist) * edgeR, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Act 4 Escape Rift Beacon (golden star + rim chevron)
      if (s.escapeRift && s.escapeRift.active) {
        const pt = worldToRadar(s.escapeRift.x, s.escapeRift.z);
        const rDist = Math.hypot(pt.rx, pt.ry);
        if (rDist <= radius - 5) {
          ctx.fillStyle = '#fde047';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(pt.rx, pt.ry, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const edgeR = radius - 6;
          const nx = pt.rx / rDist;
          const ny = pt.ry / rDist;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(nx * edgeR, ny * edgeR, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Active Decoy Bells
      for (const dec of s.decoys) {
        if (Math.hypot(dec.x - px, dec.z - pz) > RADAR_RANGE) continue;
        const pt = worldToRadar(dec.x, dec.z);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.8)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pt.rx, pt.ry, 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Teammates / Survivors (uniformly visible in range)
      for (const p of s.players) {
        if (!p.alive || p.id === s.localPlayer?.id) continue;
        const dist = Math.hypot(p.x - px, p.z - pz);
        if (dist > RADAR_RANGE) continue;
        if (s.localGhost) {
          if (p.stealthTimer > 0) continue;
          const audible =
            s.localGhost.type === 'P'
              ? p.cursedTimer > 0 || p.makingNoise || dist < 24
              : s.localGhost.type === 'A'
                ? p.makingNoise || dist < 12
                : s.localGhost.type === 'B'
                  ? dist < 34
                  : p.cursedTimer > 0 || dist < 42 || s.localGhost.berserk;
          if (!audible) continue;
        }
        const pt = worldToRadar(p.x, p.z);
        const otherFloor = getFloorIndex(p.y ?? 0, s.mapId) !== myFloor;
        ctx.globalAlpha = otherFloor ? 0.45 : 0.92;
        ctx.fillStyle = PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length];
        ctx.beginPath();
        ctx.arc(pt.rx, pt.ry, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // Rotating trailing sweep wedge (1 revolution per 3s)
      const canvasSweep = sweepAngle - Math.PI * 0.5;
      const trailArc = 0.62;
      const steps = 12;
      for (let i = 0; i < steps; i++) {
        const a0 = canvasSweep - trailArc * ((i + 1) / steps);
        const a1 = canvasSweep - trailArc * (i / steps);
        const alpha = (1 - i / steps) * 0.24;
        ctx.fillStyle = `rgba(218, 165, 72, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      // Crisp leading sweep beam
      ctx.strokeStyle = 'rgba(244, 198, 108, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(canvasSweep) * radius, Math.sin(canvasSweep) * radius);
      ctx.stroke();

      // UNIFORM Ghost Blips (no ghost type color/shape, 1-second persistence fade)
      for (const b of blips.values()) {
        const age = now - b.detectedAt;
        if (age >= BLIP_LIFE_MS) continue;
        const dist = Math.hypot(b.x - px, b.z - pz);
        if (dist > RADAR_RANGE) continue;
        const fade = Math.max(0, 1 - age / BLIP_LIFE_MS);
        const pt = worldToRadar(b.x, b.z);

        // Outer fading ping ring
        ctx.strokeStyle = `rgba(239, 68, 68, ${fade * 0.7})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pt.rx, pt.ry, 3.5 + (1 - fade) * 7, 0, Math.PI * 2);
        ctx.stroke();

        // Uniform crimson contact dot (hides ghost type completely)
        ctx.fillStyle = `rgba(248, 113, 113, ${fade})`;
        ctx.beginPath();
        ctx.arc(pt.rx, pt.ry, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player center forward chevron
      ctx.fillStyle = '#f5efe2';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-4.2, 4.2);
      ctx.lineTo(0, 2);
      ctx.lineTo(4.2, 4.2);
      ctx.closePath();
      ctx.fill();

      ctx.restore(); // translate
      ctx.restore(); // clip & dpr

      // Outer antique brass/iron bezel ring
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = 'rgba(186, 138, 68, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    rafId = requestAnimationFrame(drawRadar);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const currentFloorIdx = getFloorIndex(localPose.y ?? 0, mapId);
  const currentFloorLabel =
    mapId === 'ancient_village'
      ? localPlayer?.devFlyMode
        ? `高空 ${(localPose.y ?? 0).toFixed(1)}m`
        : currentFloorIdx === 2
          ? '3F 古樓'
          : currentFloorIdx === 1
            ? '2F 古樓'
            : '1F 荒村'
      : (localPose.y ?? 0) >= FLOOR_2_Y * 0.5
        ? '2F'
        : '1F';
  const mapName = MAP_CATALOG[mapId]?.name ?? '廢棄工廠';
  const anyDevCheatActive = Boolean(
    localPlayer?.devGodMode ||
      localPlayer?.devFlyMode ||
      localPlayer?.devUnlimitedItems ||
      localPlayer?.devSuperSpeed ||
      devFreezeGhosts ||
      thirdPersonMode,
  );

  const aliveCount = players.filter((p) => p.alive).length;
  const dangerIntensity =
    nearestDangerDist < 18 ? Math.max(0, Math.min(1, (18 - nearestDangerDist) / 14)) : 0;

  const isBlinded = (localPlayer?.blindTimer ?? 0) > 0;
  const isCursed = (localPlayer?.cursedTimer ?? 0) > 0;
  const isSlowed = (localPlayer?.slowTimer ?? 0) > 0;

  const noiseStatus = !localPlayer?.alive
    ? '觀戰視角'
    : isCursed
      ? `陰鈴詛咒 ${localPlayer!.cursedTimer.toFixed(1)}s（強制作響）`
      : localPlayer.stealthTimer > 0
        ? `隱匿無聲 ${localPlayer.stealthTimer.toFixed(1)}s`
        : localPlayer.isCrouching
          ? '靜步潛行中（鬼A無法聽見）'
          : localPlayer.makingNoise
            ? localPlayer.isSprinting
              ? '奔跑腳步聲（高）'
              : '移動腳步聲'
            : '靜止無聲';

  const sealedBreachCount = maliceBreaches.filter((b) => b.sealed).length;
  const totalBreachCount = maliceBreaches.length;
  const ampPercent = Math.max(0, Math.round((maliceAmp - 1) * 100));
  const actMeta = STORY_ACTS[storyAct] ?? STORY_ACTS[2];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Permanent atmospheric dark horror vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, transparent 36%, rgba(3, 5, 10, 0.64) 76%, rgba(2, 3, 7, 0.92) 100%)',
        }}
      />

      {/* Camera Shutter Flash Feedback */}
      {photoFlashActive && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none bg-[#fffbeb]/70 transition-opacity duration-150"
        />
      )}

      {/* Miasma Blindness Sabotage Overlay (no backdrop-filter over WebGL canvas) */}
      {isBlinded && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle at center, rgba(46, 16, 101, 0.52) 12%, rgba(24, 5, 48, 0.92) 52%, rgba(6, 2, 14, 0.98) 100%)',
          }}
        />
      )}

      {/* Peripheral danger / curse / snare proximity vignette */}
      {(dangerIntensity > 0.05 || anyBerserk || isCursed || isSlowed) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: anyBerserk
              ? `inset 0 0 130px rgba(255, 56, 0, ${0.28 + dangerIntensity * 0.42})`
              : isCursed
                ? `inset 0 0 115px rgba(244, 63, 94, ${0.32 + dangerIntensity * 0.3})`
                : isSlowed
                  ? 'inset 0 0 105px rgba(251, 146, 60, 0.42)'
                  : `inset 0 0 110px rgba(224, 52, 79, ${dangerIntensity * 0.58})`,
          }}
        />
      )}

      {/* TOP BAR CLUSTER: Top-Left Vitality, Top-Center Timer, Top-Right Utility & Minimap */}
      <div className="fixed top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Lives + Stamina (Human) OR Ghost Hunter Status (Ghost) */}
        <div className="space-y-2 max-w-[168px] sm:max-w-[270px] shrink">
          {localGhost ? (
            <div className="px-3 py-2.5 bg-[#120b14]/90 border border-[#94a3b8]/40 rounded-lg space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold" style={{ color: GHOST_META[localGhost.type].accent }}>
                  {GHOST_META[localGhost.type].name}
                </span>
                <span className="font-mono-num text-[11px] text-[#fda4af]">
                  捕獲 {localGhost.caughtCount ?? 0}
                </span>
              </div>
              <div className="text-xs text-[#f5efe2]">
                {localGhost.catchCooldown > 0
                  ? `捕獲冷卻 ${localGhost.catchCooldown.toFixed(1)}s`
                  : localGhost.stunTimer > 0
                    ? `受到震懾 ${localGhost.stunTimer.toFixed(1)}s`
                    : localGhost.type === 'P'
                      ? '標準移速搜捕 · 靠近調查員即可捕獲'
                      : localGhost.type === 'C'
                        ? localGhost.berserk
                          ? `狂暴追擊中 ${localGhost.berserkTimer.toFixed(1)}s（不可穿牆）`
                          : '穿牆潛行中（無法捕獲）'
                        : '獵殺中 · 靠近倖存者即可捕獲'}
              </div>
              {localGhost.type === 'P' && (
                <div className="text-[11px] text-[#a7b0be]">
                  無特殊能力 · 無法看見惡念缺口
                  {localGhost.photographed ? ' · 已被攝取殘念' : ''}
                </div>
              )}
              {localGhost.type === 'C' && (
                <div className="text-[11px] text-[#c7bda8] font-mono-num">
                  {(localGhost.abilityCooldown ?? 0) > 0 && !localGhost.berserk
                    ? `狂暴冷卻 ${Math.ceil(localGhost.abilityCooldown ?? 0)}s`
                    : !localGhost.berserk
                      ? '按 F / E 進入狂暴追擊'
                      : '狂暴期間可捕獲倖存者'}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="px-2.5 py-2 sm:px-3.5 sm:py-2.5 bg-[#0c111a]/88 border border-[#d6c6ae]/20 rounded-lg">
                <div className="flex items-center justify-between gap-2 sm:gap-4">
                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0" aria-label={`剩餘生命 ${localPlayer?.lives ?? 0} 條`}>
                    {Array.from({ length: localPlayer?.maxLives ?? 2 }).map((_, idx) => (
                      <LifeHeartIcon key={idx} filled={idx < (localPlayer?.lives ?? 0)} />
                    ))}
                  </div>
                  <span className="font-mono-num text-[11px] sm:text-xs text-[#c7bda8] whitespace-nowrap shrink-0">
                    生命 {localPlayer?.lives ?? 0}/{localPlayer?.maxLives ?? 2}
                  </span>
                </div>

                {/* Stamina bar */}
                <div className="mt-2">
                  <div className="flex justify-between gap-2 text-[11px] text-[#a59b87] mb-1">
                    <span>
                      體力
                      {localPlayer?.staminaExhausted && (
                        <span className="ml-1.5 text-[#fda4af] font-mono-num">
                          {!localPlayer.isMoving
                            ? `力竭 · 靜止 ${Math.max(0, 2 - (localPlayer.staminaIdleTimer ?? 0)).toFixed(1)}s`
                            : '力竭 · 需靜止 2s'}
                        </span>
                      )}
                    </span>
                    <span className="font-mono-num">{Math.round(localPlayer?.stamina ?? 100)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#1a2230] rounded-sm overflow-hidden">
                    <div
                      className={`h-full transition-transform duration-100 origin-left ${
                        localPlayer?.staminaExhausted ? 'bg-[#e11d48]' : 'bg-[#e5a446]'
                      }`}
                      style={{ transform: `scaleX(${Math.max(0, Math.min(1, (localPlayer?.stamina ?? 100) / 100))})` }}
                    />
                  </div>
                </div>

                {/* Acoustic / Buff & Sabotage Debuff state */}
                <div className="mt-2 text-[11px] sm:text-xs text-[#d8ccb8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className={isCursed ? 'text-[#fda4af] font-semibold' : ''}>{noiseStatus}</span>
                  {localPlayer && localPlayer.speedBoostTimer > 0 && (
                    <span className="font-mono-num text-[#fbbf24]">
                      · 疾風 {localPlayer.speedBoostTimer.toFixed(1)}s
                    </span>
                  )}
                  {localPlayer && localPlayer.respawnInvulnTimer > 0 && (
                    <span className="font-mono-num text-[#93c5fd]">
                      · 護盾 {localPlayer.respawnInvulnTimer.toFixed(1)}s
                    </span>
                  )}
                  {localPlayer && localPlayer.slowTimer > 0 && (
                    <span className="font-mono-num text-[#fb923c] font-semibold">
                      · 縛足緩速 {localPlayer.slowTimer.toFixed(1)}s
                    </span>
                  )}
                  {localPlayer && localPlayer.blindTimer > 0 && (
                    <span className="font-mono-num text-[#d8b4fe] font-semibold">
                      · 瘴氣致盲 {localPlayer.blindTimer.toFixed(1)}s
                    </span>
                  )}
                </div>
              </div>

              {!localPlayer?.alive && (
                <div className="px-3 py-2 bg-[#2b1018]/90 border border-[#e05263]/50 rounded-lg text-xs text-[#fecdd3]">
                  你已失去全部生命，正在觀戰存活隊友…
                </div>
              )}
            </>
          )}
        </div>

        {/* Top-Center: 5:00 Survival Countdown + Act & Malice Breach Tracker */}
        <div className="flex flex-col items-center shrink-0">
          <div className="px-3 py-1.5 sm:px-5 sm:py-2 bg-[#0c111a]/90 border border-[#d6c6ae]/22 rounded-lg text-center">
            <div
              data-testid="match-timer"
              className={`font-mono-num text-xl sm:text-3xl font-bold tracking-wider hud-text-shadow ${
                timeRemaining <= 45 ? 'text-[#fb7185]' : 'text-[#f8f3e8]'
              }`}
            >
              {formatClock(timeRemaining)}
            </div>
            <div className="mt-0.5 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#b8ae99] whitespace-nowrap">
              <span className="text-[#e5a446] font-medium">{mapName}</span>
              <span aria-hidden="true">·</span>
              <span>存活 {aliveCount}/{players.length}</span>
              <span aria-hidden="true">·</span>
              <span>鬼魂 {ghosts.length}</span>
            </div>
          </div>

          {/* Story Act + Malice Breach Objective Strip (HIDDEN for player ghosts!) */}
          {localGhost ? (
            <div
              data-testid="ghost-hunter-objective"
              className="mt-1.5 px-3 py-1.5 rounded-lg border bg-[#120b12]/92 border-[#94a3b8]/40 text-[#e2e8f0] text-center max-w-[340px] sm:max-w-[460px]"
            >
              <div className="text-[11px] font-semibold text-[#e2e8f0]">
                異度遊魂 · 攔截並淘汰所有調查員
              </div>
              <div className="mt-0.5 text-[10px] sm:text-[11px] text-[#a7b0be] leading-snug">
                無任何特殊能力，亦無法看見惡念缺口；請在倒數歸零前阻止調查員逃脫。
              </div>
            </div>
          ) : totalBreachCount > 0 ? (
            <div
              data-testid="mission-tracker"
              className={`mt-1.5 px-3 py-1.5 rounded-lg border text-center max-w-[340px] sm:max-w-[480px] ${
                storyAct === 4
                  ? 'bg-[#2a1f08]/95 border-[#fde047]/80 text-[#fef9c3]'
                  : 'bg-[#120b0f]/92 border-[#be123c]/45 text-[#f3e6d6]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold">
                <span className={storyAct === 4 ? 'text-[#fde047] font-display' : 'text-[#fb7185] font-display'}>
                  {actMeta.roman} · {actMeta.title}
                </span>
                <span aria-hidden="true" className="text-[#786a66]">
                  |
                </span>
                <span data-testid="breach-progress" className="font-mono-num text-[#fda4af]">
                  惡念缺口 {sealedBreachCount}/{totalBreachCount}
                </span>
                <span aria-hidden="true" className="text-[#786a66]">
                  ·
                </span>
                <span data-testid="remnant-count" className="font-mono-num text-[#fbbf24]">
                  持有殘念 {localPlayer?.remnants ?? 0}
                </span>
                {ampPercent > 0 && storyAct < 4 && (
                  <>
                    <span aria-hidden="true" className="text-[#786a66]">
                      ·
                    </span>
                    <span className="font-mono-num text-[#fb923c]">
                      惡念增幅 +{ampPercent}%
                    </span>
                  </>
                )}
              </div>
              <div className="mt-0.5 text-[10px] sm:text-[11px] text-[#d5c8b6] leading-snug">
                {storyAct === 4 && mapId === 'factory'
                  ? '1F 西側出口「現實裂隙」已開啟！立刻衝入裂隙脫離異度！'
                  : actMeta.hudDirective}
              </div>
            </div>
          ) : null}

          {/* Active Developer Cheats Status Strip */}
          {anyDevCheatActive && (
            <div
              data-testid="dev-active-strip"
              className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1 bg-[#1b0910]/92 border border-[#be123c]/55 rounded text-[10px] font-semibold tracking-wider text-[#fecdd3]"
            >
              {localPlayer?.devGodMode && <span className="text-[#fbbf24]">無敵</span>}
              {localPlayer?.devFlyMode && (
                <span className="text-[#7dd3fc] font-mono-num">
                  飛行 {(localPose.y ?? 0).toFixed(1)}m
                </span>
              )}
              {localPlayer?.devUnlimitedItems && <span className="text-[#86efac]">無限道具</span>}
              {localPlayer?.devSuperSpeed && <span className="text-[#fdba74]">極速</span>}
              {devFreezeGhosts && <span className="text-[#c4b5fd]">鬼魂凍結</span>}
              {thirdPersonMode && <span className="text-[#67e8f9]">第三人稱</span>}
            </div>
          )}

          {/* Disconnected / Reconnecting Banner (only in multiplayer) */}
          {!isSolo && connectionStatus !== 'connected' && (
            <div className="mt-2 flex items-center gap-2 px-3 py-1.5 bg-[#3b121b]/95 border border-[#e05263] text-[#fecdd3] text-xs font-semibold rounded-lg pointer-events-auto">
              <span>連線中斷，正在嘗試重連…</span>
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onReconnectNow();
                }}
                className="px-2 py-0.5 rounded bg-[#e5a446] text-[#14100a] font-bold hover:bg-[#f0b459] cursor-pointer"
              >
                立即重連
              </button>
            </div>
          )}

          {/* Transient Tactical Alert Banner */}
          {alertBanner && (
            <div
              role="status"
              className={`mt-2 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold rounded-lg border max-w-[260px] sm:max-w-[460px] text-center ${
                alertBanner.tone === 'berserk'
                  ? 'bg-[#3f1408]/94 border-[#ff5522] text-[#fed7aa]'
                  : alertBanner.tone === 'danger'
                    ? 'bg-[#3b121b]/94 border-[#e05263] text-[#fecdd3]'
                    : 'bg-[#0e1b29]/94 border-[#38bdf8]/60 text-[#e0f2fe]'
              }`}
            >
              {alertBanner.text}
            </div>
          )}
        </div>

        {/* Top-Right: Utility Icon Buttons + Minimap */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
            {canUseDevTools && (
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-dev-toggle"
                aria-label="切換開發者模式面板"
                aria-expanded={devPanelOpen}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleDevPanel();
                }}
                className={`h-9 sm:h-10 px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-mono-num font-bold tracking-wider transition-colors cursor-pointer ${
                  devPanelOpen || anyDevCheatActive
                    ? 'bg-[#450d1c]/95 border-[#fb7185]/70 text-[#ffe4e6] hover:bg-[#5e1227]'
                    : 'bg-[#0c111a]/88 border-[#d6c6ae]/22 text-[#e2d5be] hover:bg-[#1a2434]'
                }`}
              >
                <Wrench className="w-3.5 h-3.5 text-[#fb7185]" />
                <span>DEV</span>
              </button>
            )}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-dossier-btn"
              aria-label="檢視案件卷宗"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenDossier();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#0c111a]/88 hover:bg-[#1a2434] text-[#e5a446] border border-[#d6c6ae]/22 rounded-lg cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? '取消靜音' : '靜音'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#0c111a]/88 hover:bg-[#1a2434] text-[#ebe5d9] border border-[#d6c6ae]/22 rounded-lg cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="暫停遊戲"
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center bg-[#0c111a]/88 hover:bg-[#1a2434] text-[#ebe5d9] border border-[#d6c6ae]/22 rounded-lg cursor-pointer"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-col items-center gap-1 hidden sm:flex">
            <div className="p-1 rounded-full bg-[#090c10]/90 shadow-[0_10px_28px_rgba(0,0,0,0.75)]">
              <canvas
                ref={radarRef}
                width={152}
                height={152}
                aria-label="扇形掃描雷達"
                className="block w-[152px] h-[152px] rounded-full"
              />
            </div>
            <div className="px-2 py-0.5 rounded bg-[#0c111a]/82 border border-[#d6c6ae]/16 flex items-center gap-2 text-[10px] text-[#b4a68e] font-mono-num">
              <span className="text-[#e5a446] font-bold">{currentFloorLabel}</span>
              <span aria-hidden="true">·</span>
              <span>雷達 42m</span>
              <span aria-hidden="true">·</span>
              <span>
                {Math.round(localPose.x)}, {Math.round(localPose.z)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Developer Mode Drawer (Left edge below vitality card — unobstructed viewport, zero backdrop-blur) */}
      {canUseDevTools && devPanelOpen && (
        <aside
          data-testid="dev-panel"
          aria-label="開發者模式控制面板"
          className="fixed left-3 sm:left-4 top-[148px] sm:top-[158px] z-20 w-[264px] max-h-[calc(100dvh-258px)] overflow-y-auto pointer-events-auto rounded-[5px] bg-[#0d080b]/95 border border-[#be123c]/50 shadow-[0_18px_42px_rgba(0,0,0,0.85)] p-3 space-y-3"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#9f1239]/35">
            <div className="flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[#fb7185]" />
              <span className="font-display text-xs font-bold tracking-[0.14em] text-[#fce7ea]">
                開發者模式
              </span>
              <span className="font-mono-num text-[10px] text-[#b89fa4]">[F9]</span>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="收合開發者面板"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleDevPanel();
              }}
              className="w-6 h-6 flex items-center justify-center rounded text-[#bfa8ac] hover:text-white hover:bg-[#33101a] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Core Cheat Toggles */}
          <div className="space-y-1.5">
            {[
              {
                flag: 'godMode' as const,
                label: '無敵模式',
                sub: '免疫鬼魂捕獲、陷阱與異常',
                active: Boolean(localPlayer?.devGodMode),
                icon: Shield,
                accent: '#fbbf24',
              },
              {
                flag: 'flyMode' as const,
                label: '自由飛行',
                sub: 'Space 上升 / C 下降 · 穿牆',
                active: Boolean(localPlayer?.devFlyMode),
                icon: Feather,
                accent: '#38bdf8',
              },
              {
                flag: 'unlimitedItems' as const,
                label: '無限道具',
                sub: '使用道具不消耗欄位',
                active: Boolean(localPlayer?.devUnlimitedItems),
                icon: InfinityIcon,
                accent: '#4ade80',
              },
              {
                flag: 'superSpeed' as const,
                label: '極速 / 無限體力',
                sub: '移速翻倍且衝刺不扣體力',
                active: Boolean(localPlayer?.devSuperSpeed),
                icon: Zap,
                accent: '#fb923c',
              },
              {
                flag: 'freezeGhosts' as const,
                label: '凍結 AI 鬼魂',
                sub: '暫停所有系統鬼魂行動',
                active: devFreezeGhosts,
                icon: Snowflake,
                accent: '#c084fc',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.flag}
                  type="button"
                  tabIndex={-1}
                  data-testid={`dev-toggle-${item.flag}`}
                  aria-pressed={item.active}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSendDevCommand({ action: 'toggle_flag', flag: item.flag, value: !item.active });
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] border text-left transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#250f16] border-[#e11d48]/65 text-[#fff1f2]'
                      : 'bg-[#120b0e] border-[#7a585e]/28 text-[#d4c3c6] hover:bg-[#1c1015]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: item.active ? item.accent : '#8e7d80' }}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold leading-tight">{item.label}</div>
                      <div className="text-[10px] text-[#9b898c] truncate">{item.sub}</div>
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] shrink-0 ${
                      item.active
                        ? 'bg-[#9f1239] text-[#ffe4e6]'
                        : 'bg-[#1c1317] text-[#8d7d80]'
                    }`}
                  >
                    {item.active ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}

            {/* Client-side Third-Person Camera Toggle */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="dev-toggle-thirdPerson"
              aria-pressed={thirdPersonMode}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleThirdPerson();
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[3px] border text-left transition-colors cursor-pointer ${
                thirdPersonMode
                  ? 'bg-[#250f16] border-[#e11d48]/65 text-[#fff1f2]'
                  : 'bg-[#120b0e] border-[#7a585e]/28 text-[#d4c3c6] hover:bg-[#1c1015]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Eye
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: thirdPersonMode ? '#22d3ee' : '#8e7d80' }}
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-bold leading-tight">第三人稱視角</div>
                  <div className="text-[10px] text-[#9b898c] truncate">從後方觀察角色（快捷鍵 V）</div>
                </div>
              </div>
              <span
                className={`font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] shrink-0 ${
                  thirdPersonMode
                    ? 'bg-[#9f1239] text-[#ffe4e6]'
                    : 'bg-[#1c1317] text-[#8d7d80]'
                }`}
              >
                {thirdPersonMode ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="dev-action-restore"
              onClick={(e) => {
                e.currentTarget.blur();
                onSendDevCommand({ action: 'full_restore' });
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-[3px] bg-[#1a1014] hover:bg-[#2c161e] border border-[#9f1239]/38 text-[10px] font-semibold text-[#f3e4d6] cursor-pointer"
            >
              <HeartPulse className="w-3 h-3 text-[#fb7185]" />
              回血
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="dev-action-teleport"
              onClick={(e) => {
                e.currentTarget.blur();
                onSendDevCommand({ action: 'teleport_center' });
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-[3px] bg-[#1a1014] hover:bg-[#2c161e] border border-[#9f1239]/38 text-[10px] font-semibold text-[#f3e4d6] cursor-pointer"
            >
              <Compass className="w-3 h-3 text-[#e5a446]" />
              廣場
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="dev-action-remnant"
              onClick={(e) => {
                e.currentTarget.blur();
                onSendDevCommand({ action: 'grant_remnant' });
              }}
              className="flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-[3px] bg-[#1d130b] hover:bg-[#312011] border border-[#d97706]/50 text-[10px] font-semibold text-[#fef3c7] cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#fbbf24]" />
              +1 殘念
            </button>
          </div>

          {/* 1-Click Item Spawner */}
          <div className="pt-2 border-t border-[#9f1239]/30 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] text-[#b49fa3]">
              <span className="font-display tracking-wider">一鍵派發道具</span>
              <span className="font-mono-num">點擊填入道具欄</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_ITEM_TYPES.map((itemType) => {
                const meta = ITEM_META[itemType];
                return (
                  <button
                    key={itemType}
                    type="button"
                    tabIndex={-1}
                    data-testid={`dev-grant-${itemType}`}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSendDevCommand({ action: 'grant_item', itemType });
                    }}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-[3px] bg-[#130c10] hover:bg-[#24131a] border border-[#8a5d58]/30 text-left transition-colors cursor-pointer"
                  >
                    <ItemSvgIcon type={itemType} className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] font-medium text-[#ede2d2] truncate">
                      {meta.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      )}

      {/* Center Minimal First-Person Reticle + Camera Viewfinder Lock-on */}
      {localPlayer?.alive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
          {aimedGhost && (
            <div
              className={`relative w-20 h-14 flex items-center justify-center ${
                aimedGhost.photographed ? 'opacity-55' : 'opacity-95'
              }`}
            >
              <span
                className={`absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 ${
                  aimedGhost.photographed ? 'border-[#94a3b8]' : 'border-[#fbbf24]'
                }`}
              />
              <span
                className={`absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 ${
                  aimedGhost.photographed ? 'border-[#94a3b8]' : 'border-[#fbbf24]'
                }`}
              />
              <span
                className={`absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 ${
                  aimedGhost.photographed ? 'border-[#94a3b8]' : 'border-[#fbbf24]'
                }`}
              />
              <span
                className={`absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 ${
                  aimedGhost.photographed ? 'border-[#94a3b8]' : 'border-[#fbbf24]'
                }`}
              />
              <div className="w-2 h-2 rounded-full border border-[#f5efe2]/85 bg-[#0b0f16]/40" />
            </div>
          )}
          {!aimedGhost && (
            <div className="w-2 h-2 rounded-full border border-[#f5efe2]/80 bg-[#0b0f16]/40" />
          )}
          {aimedGhost && (
            <div
              className={`mt-2 px-2.5 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                aimedGhost.photographed
                  ? 'bg-[#11151f]/88 border border-[#64748b]/50 text-[#cbd5e1]'
                  : 'bg-[#2a1907]/92 border border-[#fbbf24]/75 text-[#fef3c7]'
              }`}
            >
              {aimedGhost.photographed
                ? `此鬼魂已攝取過殘念 (${aimedGhost.dist.toFixed(1)}m)`
                : `[R / 右鍵] 拍照攝取殘念 (${aimedGhost.dist.toFixed(1)}m)`}
            </div>
          )}
        </div>
      )}

      {/* Nearby Malice Breach Prompt (prioritized over terrain props) */}
      {localPlayer?.alive && nearbyBreach ? (
        <div className="fixed left-1/2 top-[58%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            disabled={nearbyBreach.sealed || (localPlayer.remnants ?? 0) <= 0}
            onClick={(e) => {
              e.currentTarget.blur();
              if (!nearbyBreach.sealed && (localPlayer.remnants ?? 0) > 0) onInteract();
            }}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors ${
              nearbyBreach.sealed
                ? 'bg-[#081d18]/85 border-[#34d399]/40 text-[#a7f3d0] cursor-default'
                : (localPlayer.remnants ?? 0) > 0
                  ? 'bg-[#2a0c15]/95 border-[#fb7185]/80 text-[#ffe4e6] hover:bg-[#3f111f] cursor-pointer'
                  : 'bg-[#1a1012]/90 border-[#f59e0b]/45 text-[#fde68a] cursor-default'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            {nearbyBreach.sealed ? (
              <span>此「惡念缺口」已消解</span>
            ) : (localPlayer.remnants ?? 0) > 0 ? (
              <>
                <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#e11d48]/35 text-[#ffe4e6] border border-[#fb7185]/55">
                  F
                </span>
                <span>消解惡念缺口（消耗 1 份殘念）</span>
              </>
            ) : (
              <span>惡念缺口：請先靠近鬼魂按 [R / 右鍵] 拍照取得「殘念」</span>
            )}
          </button>
        </div>
      ) : localPlayer?.alive && nearbyProp ? (
        <div className="fixed left-1/2 top-[58%] -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            disabled={!nearbyProp.ready}
            onClick={(e) => {
              e.currentTarget.blur();
              if (nearbyProp.ready) onInteract();
            }}
            className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors ${
              nearbyProp.ready
                ? 'bg-[#0c111a]/92 border-[#fbbf24]/75 text-[#fef3c7] hover:bg-[#1a2232] cursor-pointer'
                : 'bg-[#0c111a]/82 border-[#d6c6ae]/20 text-[#9b917e] cursor-default'
            }`}
          >
            <span className="font-mono-num px-1.5 py-0.5 rounded bg-[#e5a446]/20 text-[#fbbf24] border border-[#e5a446]/45">
              F
            </span>
            <span>
              {PROP_META[nearbyProp.kind].name}：
              {nearbyProp.activeTimer > 0
                ? `啟動中 ${nearbyProp.activeTimer.toFixed(1)}s`
                : nearbyProp.ready
                  ? PROP_META[nearbyProp.kind].action
                  : `冷卻中 ${Math.ceil(nearbyProp.cooldown)}s`}
            </span>
          </button>
        </div>
      ) : null}

      {/* Subtle Pointer Lock Re-capture Hint when unlocked during gameplay */}
      {!pointerLocked && (localPlayer?.alive || localGhost) && (
        <div className="fixed left-1/2 bottom-28 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRequestLock();
            }}
            className="px-4 py-1.5 text-xs font-medium text-[#f5efe2] bg-[#0c111a]/90 hover:bg-[#1b2434] border border-[#e5a446]/55 rounded-lg cursor-pointer"
          >
            點擊畫面鎖定滑鼠視角（或按住拖曳／左右鍵轉向）
          </button>
        </div>
      )}

      {/* Bottom-Center: Ghost Action Bar OR 3-Slot Human Item Belt */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-[96vw]">
        {localGhost ? (
          <div className="flex flex-col items-center gap-2 pointer-events-auto">
            {localGhost.type === 'C' && (
              <button
                type="button"
                tabIndex={-1}
                disabled={localGhost.berserk || (localGhost.abilityCooldown ?? 0) > 0 || localGhost.catchCooldown > 0 || localGhost.stunTimer > 0}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onInteract();
                }}
                className="px-5 py-2.5 rounded-lg border text-sm font-bold transition-colors bg-[#2a1014]/94 border-[#ff5522]/75 text-[#fed7aa] hover:bg-[#3f161b] disabled:opacity-50 cursor-pointer"
              >
                {localGhost.berserk
                  ? `狂暴追擊中 · 剩餘 ${localGhost.berserkTimer.toFixed(1)}s`
                  : (localGhost.abilityCooldown ?? 0) > 0
                    ? `狂暴冷卻中 · ${Math.ceil(localGhost.abilityCooldown ?? 0)}s`
                    : '[F / E] 進入狂暴追擊（鎖定實體並捕獲）'}
              </button>
            )}
            <div className="text-[11px] text-[#d8ccb8] hud-text-shadow whitespace-nowrap">
              WASD 移動 · 滑鼠轉向 ·{' '}
              {localGhost.type === 'P'
                ? '無特殊能力（靠近調查員即可捕獲）'
                : localGhost.type === 'C'
                  ? 'F / E 狂暴化'
                  : '靠近倖存者即可捕獲'}{' '}
              · P 暫停
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-stretch gap-2 pointer-events-auto">
              {/* Investigator Spirit Camera Shutter Button */}
              <button
                type="button"
                tabIndex={-1}
                data-testid="hud-photo-btn"
                disabled={!localPlayer?.alive || (localPlayer?.photoCooldown ?? 0) > 0}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPhotograph();
                }}
                className={`min-w-[114px] sm:min-w-[136px] px-3 py-2 rounded-lg border text-left transition-colors ${
                  aimedGhost && !aimedGhost.photographed && (localPlayer?.photoCooldown ?? 0) <= 0
                    ? 'bg-[#2a1908]/95 border-[#fbbf24] hover:bg-[#3b230b] cursor-pointer'
                    : 'bg-[#110d14]/92 border-[#fbbf24]/45 hover:bg-[#1c1522] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-mono-num text-[11px] text-[#fbbf24]">[R/右鍵]</span>
                  <Camera className="w-4 h-4 text-[#fbbf24]" />
                </div>
                <div className="mt-1 text-xs font-semibold text-[#fef3c7] truncate">
                  {(localPlayer?.photoCooldown ?? 0) > 0
                    ? `冷卻 ${(localPlayer?.photoCooldown ?? 0).toFixed(1)}s`
                    : '靈異相機'}
                </div>
                <div className="text-[10px] font-mono-num text-[#e5c27b] truncate">
                  殘念 ×{localPlayer?.remnants ?? 0} · 拍 {localPlayer?.photosTaken ?? 0}
                </div>
              </button>

              {[0, 1, 2].map((slotIdx) => {
                const itemType = localPlayer?.inventory[slotIdx];
                const meta = itemType ? ITEM_META[itemType] : null;
                return (
                  <div key={slotIdx} className="relative">
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={!itemType || !localPlayer?.alive}
                      aria-label={meta ? `使用欄位 ${slotIdx + 1} ${meta.name}` : `道具欄位 ${slotIdx + 1} 空`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (itemType) onUseItem(slotIdx);
                      }}
                      className={`min-w-[110px] sm:min-w-[144px] h-full px-3 py-2 rounded-lg border text-left transition-colors ${
                        meta
                          ? meta.isSabotage
                            ? 'bg-[#170c14]/94 border-[#f43f5e]/55 hover:bg-[#27121f] cursor-pointer'
                            : 'bg-[#0c111a]/92 border-[#e5a446]/55 hover:bg-[#182130] cursor-pointer'
                          : 'bg-[#0c111a]/75 border-[#d6c6ae]/15 opacity-70 cursor-default'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 pr-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono-num text-[11px] text-[#a59b87]">
                            [{slotIdx === 0 ? 'E/1' : slotIdx + 1}]
                          </span>
                          {meta && localPlayer?.devUnlimitedItems && (
                            <span
                              title="無限道具已啟用"
                              className="font-mono-num text-[11px] font-bold text-[#86efac]"
                            >
                              ∞
                            </span>
                          )}
                          {meta && (
                            <span
                              className="text-[10px] font-semibold px-1 py-0.2 rounded"
                              style={{
                                color: meta.accent,
                                backgroundColor: 'rgba(255,255,255,0.06)',
                              }}
                            >
                              {meta.category}
                            </span>
                          )}
                        </div>
                        {itemType && <ItemSvgIcon type={itemType} className="w-5 h-5" />}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[#f5efe2] truncate">
                        {meta ? meta.name : '空道具格'}
                      </div>
                      <div className="text-[10px] text-[#9b917e] truncate">
                        {meta ? meta.clue : '探索暗處尋找符具'}
                      </div>
                    </button>

                    {itemType && localPlayer?.alive && (
                      <button
                        type="button"
                        tabIndex={-1}
                        title={slotIdx === 0 ? '捨棄此道具 (Q)' : '捨棄此道具'}
                        aria-label={`捨棄欄位 ${slotIdx + 1} 道具`}
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onDropItem(slotIdx);
                        }}
                        className="absolute top-1.5 right-1.5 w-4 h-4 flex items-center justify-center rounded text-[#9b917e] hover:text-[#fecdd3] hover:bg-[#3b121b] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="text-[11px] text-[#b8ae99] hud-text-shadow whitespace-nowrap hidden md:block">
              {localPlayer?.devFlyMode
                ? '飛行中：Space 上升 · C / Z 下降 · WASD 飛行 · Shift 加速 · F9 開發者面板'
                : 'WASD 移動 · Space 跳躍 · R / 右鍵 拍照取殘念 · F 消解缺口 / 機關 · C / Z 切換靜步 · E / 1-3 道具'}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
