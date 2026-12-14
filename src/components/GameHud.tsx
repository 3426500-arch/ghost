import { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Pause } from 'lucide-react';
import { ARENA_HALF } from '../shared/mapGen';
import type {
  DecoyBell,
  GhostState,
  MapItem,
  Obstacle,
  PlayerState,
} from '../shared/types';
import { PLAYER_COLORS } from '../game/models';
import { ITEM_META, ItemSvgIcon, LifeHeartIcon } from './ItemIcons';

interface GameHudProps {
  timeRemaining: number;
  localPlayer: PlayerState | null;
  players: PlayerState[];
  ghosts: GhostState[];
  items: MapItem[];
  decoys: DecoyBell[];
  obstacles: Obstacle[];
  localPose: { x: number; z: number; yaw: number };
  nearestDangerDist: number;
  anyBerserk: boolean;
  pointerLocked: boolean;
  muted: boolean;
  alertBanner: { text: string; tone: 'danger' | 'info' | 'berserk' } | null;
  onUseItem: (slotIndex: number) => void;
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
  timeRemaining,
  localPlayer,
  players,
  ghosts,
  items,
  decoys,
  obstacles,
  localPose,
  nearestDangerDist,
  anyBerserk,
  pointerLocked,
  muted,
  alertBanner,
  onUseItem,
  onToggleMute,
  onTogglePause,
  onRequestLock,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw tactical 2D courtyard minimap
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const pad = 8;
    const inner = size - pad * 2;
    const toPx = (worldVal: number) => pad + ((worldVal + ARENA_HALF) / (ARENA_HALF * 2)) * inner;
    const toScale = (len: number) => (len / (ARENA_HALF * 2)) * inner;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
    ctx.fillRect(0, 0, size, size);

    // Distinct glowing perimeter boundary line on minimap
    ctx.strokeStyle = '#e5a446';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, inner, inner);

    // Cross pathways
    ctx.fillStyle = 'rgba(214, 198, 174, 0.08)';
    const mid = toPx(0);
    ctx.fillRect(mid - 3, pad, 6, inner);
    ctx.fillRect(pad, mid - 3, inner, 6);

    // Obstacles
    ctx.fillStyle = 'rgba(148, 163, 184, 0.42)';
    for (const obs of obstacles) {
      const ox = toPx(obs.x - obs.w * 0.5);
      const oz = toPx(obs.z - obs.d * 0.5);
      ctx.fillRect(ox, oz, Math.max(2, toScale(obs.w)), Math.max(2, toScale(obs.d)));
    }

    // Active Map Items
    for (const it of items) {
      if (!it.active) continue;
      ctx.fillStyle = ITEM_META[it.type].accent;
      ctx.beginPath();
      ctx.arc(toPx(it.x), toPx(it.z), 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active Decoy Bells
    for (const dec of decoys) {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(toPx(dec.x), toPx(dec.z), 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ghosts (show nearby ghosts within 36m or any berserk ghost!)
    for (const g of ghosts) {
      const dist = Math.hypot(g.x - localPose.x, g.z - localPose.z);
      if (dist > 40 && !(g.type === 'C' && g.berserk)) continue;
      const gx = toPx(g.x);
      const gz = toPx(g.z);
      ctx.fillStyle =
        g.catchCooldown > 0
          ? '#facc15'
          : g.type === 'C' && g.berserk
            ? '#ff4500'
            : g.type === 'A'
              ? '#a78bfa'
              : g.type === 'B'
                ? '#f43f5e'
                : '#2dd4bf';
      ctx.beginPath();
      ctx.arc(gx, gz, g.type === 'C' && g.berserk ? 4.8 : 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Teammates
    for (const p of players) {
      if (!p.alive || p.id === localPlayer?.id) continue;
      ctx.fillStyle = PLAYER_COLORS[p.colorIndex % PLAYER_COLORS.length];
      ctx.beginPath();
      ctx.arc(toPx(p.x), toPx(p.z), 3.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Local player directional arrow
    if (localPlayer?.alive) {
      const px = toPx(localPose.x);
      const pz = toPx(localPose.z);
      ctx.save();
      ctx.translate(px, pz);
      // Forward vector in world is (-sin(yaw), -cos(yaw)); on 2D canvas X right, Y down (Z+)
      const heading = Math.atan2(-Math.cos(localPose.yaw), -Math.sin(localPose.yaw));
      ctx.rotate(heading);
      ctx.fillStyle = '#fff7e6';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -3.8);
      ctx.lineTo(-2.2, 0);
      ctx.lineTo(-4, 3.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }, [obstacles, items, decoys, ghosts, players, localPlayer, localPose]);

  const aliveCount = players.filter((p) => p.alive).length;
  const dangerIntensity =
    nearestDangerDist < 18 ? Math.max(0, Math.min(1, (18 - nearestDangerDist) / 14)) : 0;

  const noiseStatus = !localPlayer?.alive
    ? '觀戰視角'
    : localPlayer.stealthTimer > 0
      ? `隱匿無聲 ${localPlayer.stealthTimer.toFixed(1)}s`
      : localPlayer.isCrouching
        ? '潛行靜音（鬼A無法聽見）'
        : localPlayer.makingNoise
          ? localPlayer.isSprinting
            ? '奔跑腳步聲（高）'
            : '移動腳步聲'
          : '靜止無聲';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral danger proximity vignette */}
      {(dangerIntensity > 0.05 || anyBerserk) && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            boxShadow: anyBerserk
              ? `inset 0 0 110px rgba(255, 68, 0, ${0.22 + dangerIntensity * 0.35})`
              : `inset 0 0 95px rgba(224, 82, 99, ${dangerIntensity * 0.48})`,
          }}
        />
      )}

      {/* TOP BAR CLUSTER: Top-Left Vitality, Top-Center Timer, Top-Right Utility & Minimap */}
      <div className="fixed top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Lives + Stamina + Acoustic Status */}
        <div className="space-y-2 max-w-[148px] sm:max-w-[260px] shrink">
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
              <div className="flex justify-between text-[11px] text-[#a59b87] mb-1">
                <span>體力</span>
                <span className="font-mono-num">{Math.round(localPlayer?.stamina ?? 100)}%</span>
              </div>
              <div className="h-1.5 w-full bg-[#1a2230] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#e5a446] transition-transform duration-100 origin-left"
                  style={{ transform: `scaleX(${Math.max(0, Math.min(1, (localPlayer?.stamina ?? 100) / 100))})` }}
                />
              </div>
            </div>

            {/* Acoustic / Buff state (unboxed clean text) */}
            <div className="mt-2 text-[11px] sm:text-xs text-[#d8ccb8] flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{noiseStatus}</span>
              {localPlayer && localPlayer.speedBoostTimer > 0 && (
                <span className="font-mono-num text-[#fbbf24]">
                  · 疾風 {localPlayer.speedBoostTimer.toFixed(1)}s
                </span>
              )}
              {localPlayer && localPlayer.respawnInvulnTimer > 0 && (
                <span className="font-mono-num text-[#93c5fd]">
                  · 復活護盾 {localPlayer.respawnInvulnTimer.toFixed(1)}s
                </span>
              )}
            </div>
          </div>

          {!localPlayer?.alive && (
            <div className="px-3 py-2 bg-[#2b1018]/90 border border-[#e05263]/50 rounded-lg text-xs text-[#fecdd3]">
              你已失去全部生命，正在觀戰存活隊友…
            </div>
          )}
        </div>

        {/* Top-Center: 5:00 Survival Countdown + Match Stats */}
        <div className="flex flex-col items-center shrink-0">
          <div className="px-3 py-1.5 sm:px-5 sm:py-2 bg-[#0c111a]/88 border border-[#d6c6ae]/22 rounded-lg text-center">
            <div
              data-testid="match-timer"
              className={`font-mono-num text-xl sm:text-3xl font-bold tracking-wider hud-text-shadow ${
                timeRemaining <= 30 ? 'text-[#fbbf24]' : 'text-[#f8f3e8]'
              }`}
            >
              {formatClock(timeRemaining)}
            </div>
            <div className="mt-0.5 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-[#b8ae99] whitespace-nowrap">
              <span>存活 {aliveCount}/{players.length}</span>
              <span aria-hidden="true">·</span>
              <span>鬼魂 {ghosts.length}</span>
            </div>
          </div>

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

          <div className="p-1.5 bg-[#0c111a]/88 border border-[#d6c6ae]/22 rounded-lg hidden sm:block">
            <canvas
              ref={minimapRef}
              width={148}
              height={148}
              aria-label="庭院雷達地圖"
              className="block rounded"
            />
            <div className="mt-1 px-1 flex items-center justify-between text-[10px] text-[#9c927f] font-mono-num">
              <span>邊界 ±60m</span>
              <span>
                {Math.round(localPose.x)}, {Math.round(localPose.z)}
              </span>
            </div>
            <div className="mt-0.5 px-1 flex items-center justify-between text-[10px]">
              <span className="text-[#a78bfa]">紫·鬼A</span>
              <span className="text-[#f43f5e]">紅·鬼B</span>
              <span className="text-[#2dd4bf]">青/橘·鬼C</span>
            </div>
          </div>
        </div>
      </div>

      {/* Center Minimal First-Person Reticle */}
      {localPlayer?.alive && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className="w-2 h-2 rounded-full border border-[#f5efe2]/80 bg-[#0b0f16]/40" />
        </div>
      )}

      {/* Subtle Pointer Lock Re-capture Hint when unlocked during gameplay */}
      {!pointerLocked && localPlayer?.alive && (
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

      {/* Bottom-Center: 3-Slot Tactical Item Belt + Single-Line Control Hint */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-[94vw]">
        <div className="flex items-center gap-2 pointer-events-auto">
          {[0, 1, 2].map((slotIdx) => {
            const itemType = localPlayer?.inventory[slotIdx];
            const meta = itemType ? ITEM_META[itemType] : null;
            return (
              <button
                key={slotIdx}
                type="button"
                tabIndex={-1}
                disabled={!itemType || !localPlayer?.alive}
                aria-label={meta ? `使用欄位 ${slotIdx + 1} ${meta.name}` : `道具欄位 ${slotIdx + 1} 空`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (itemType) onUseItem(slotIdx);
                }}
                className={`min-w-[112px] sm:min-w-[136px] px-3 py-2 rounded-lg border text-left transition-colors ${
                  meta
                    ? 'bg-[#0c111a]/92 border-[#e5a446]/55 hover:bg-[#182130] cursor-pointer'
                    : 'bg-[#0c111a]/75 border-[#d6c6ae]/15 opacity-70 cursor-default'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] text-[#a59b87]">
                    [{slotIdx === 0 ? 'E/1' : slotIdx + 1}]
                  </span>
                  {itemType && <ItemSvgIcon type={itemType} className="w-5 h-5" />}
                </div>
                <div className="mt-1 text-xs font-semibold text-[#f5efe2] truncate">
                  {meta ? meta.name : '空道具格'}
                </div>
                <div className="text-[10px] text-[#9b917e] truncate">
                  {meta ? meta.clue : '拾取地圖符具'}
                </div>
              </button>
            );
          })}
        </div>

        <div className="text-[11px] text-[#b8ae99] hud-text-shadow whitespace-nowrap hidden md:block">
          WASD 移動 · Shift 衝刺 · C 靜音潛行 · E / 1-3 道具 · 鬼抓人後定身 5 秒 · 存活至 00:00 獲勝
        </div>
      </div>
    </div>
  );
}
