import { useEffect, useRef } from 'react';
import { Volume2, VolumeX, Pause, X } from 'lucide-react';
import { ARENA_HALF } from '../shared/mapGen';
import { PLAYER_COLORS } from '../game/models';
import type { NetConnectionStatus } from '../game/netClient';
import type { NearbyInteractableInfo } from '../game/ThreeEngine';
import type {
  DecoyBell,
  GhostState,
  InteractableKind,
  InteractableProp,
  Obstacle,
  PlayerState,
  TrapHazard,
} from '../shared/types';
import { ITEM_META, ItemSvgIcon, LifeHeartIcon } from './ItemIcons';

const PROP_META: Record<InteractableKind, { name: string; action: string }> = {
  barricade: { name: '封門鐵閘', action: '落下鐵閘阻擋鬼魂 (6.5s)' },
  brazier: { name: '鎮邪火盆', action: '點燃火油灼燒並緩速鬼魂' },
  ward_gong: { name: '鎮魂銅鑼', action: '敲響震暈並緩速周圍鬼魂' },
};

interface GameHudProps {
  timeRemaining: number;
  localPlayer: PlayerState | null;
  players: PlayerState[];
  ghosts: GhostState[];
  decoys: DecoyBell[];
  traps: TrapHazard[];
  obstacles: Obstacle[];
  interactables: InteractableProp[];
  nearbyProp: NearbyInteractableInfo | null;
  connectionStatus: NetConnectionStatus;
  localPose: { x: number; z: number; yaw: number };
  nearestDangerDist: number;
  anyBerserk: boolean;
  pointerLocked: boolean;
  muted: boolean;
  alertBanner: { text: string; tone: 'danger' | 'info' | 'berserk' } | null;
  onUseItem: (slotIndex: number) => void;
  onDropItem: (slotIndex: number) => void;
  onInteract: () => void;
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
  timeRemaining,
  localPlayer,
  players,
  ghosts,
  decoys,
  traps,
  obstacles,
  interactables,
  nearbyProp,
  connectionStatus,
  localPose,
  nearestDangerDist,
  anyBerserk,
  pointerLocked,
  muted,
  alertBanner,
  onUseItem,
  onDropItem,
  onInteract,
  onReconnectNow,
  onToggleMute,
  onTogglePause,
  onRequestLock,
}: GameHudProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Draw tactical 2D courtyard minimap (items are hidden from the map!)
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
    ctx.fillStyle = 'rgba(6, 9, 15, 0.92)';
    ctx.fillRect(0, 0, size, size);

    // If blinded by miasma, scramble minimap radar
    if (localPlayer && localPlayer.blindTimer > 0) {
      ctx.fillStyle = 'rgba(88, 28, 135, 0.48)';
      ctx.fillRect(pad, pad, inner, inner);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = '600 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('瘴氣干擾中', size / 2, size / 2);
      return;
    }

    // Distinct glowing perimeter boundary line on minimap
    ctx.strokeStyle = '#e5a446';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, inner, inner);

    // Cross pathways
    ctx.fillStyle = 'rgba(214, 198, 174, 0.07)';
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

    // Interactive terrain props (barricades, oil braziers, ward gongs)
    for (const prop of interactables) {
      const ready = prop.activeTimer <= 0 && prop.cooldownTimer <= 0;
      ctx.fillStyle =
        prop.activeTimer > 0
          ? '#f97316'
          : ready
            ? '#fbbf24'
            : 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(toPx(prop.x) - 2, toPx(prop.z) - 2, 4, 4);
    }

    // Own placed traps only
    for (const tr of traps) {
      if (tr.ownerId !== localPlayer?.id) continue;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(toPx(tr.x), toPx(tr.z), 3.6, 0, Math.PI * 2);
      ctx.stroke();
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
  }, [obstacles, interactables, traps, decoys, ghosts, players, localPlayer, localPose]);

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
          ? '潛行靜音（鬼A無法聽見）'
          : localPlayer.makingNoise
            ? localPlayer.isSprinting
              ? '奔跑腳步聲（高）'
              : '移動腳步聲'
            : '靜止無聲';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Permanent atmospheric dark horror vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at center, transparent 42%, rgba(3, 5, 10, 0.58) 80%, rgba(2, 3, 7, 0.88) 100%)',
        }}
      />

      {/* Miasma Blindness Sabotage Overlay */}
      {isBlinded && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle at center, rgba(46, 16, 101, 0.35) 14%, rgba(28, 7, 56, 0.88) 54%, rgba(8, 3, 18, 0.97) 100%)',
            backdropFilter: 'blur(3px)',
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

          {/* Disconnected / Reconnecting Banner */}
          {connectionStatus !== 'connected' && (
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

      {/* Nearby Interactive Terrain Prop Prompt */}
      {localPlayer?.alive && nearbyProp && (
        <div className="fixed left-1/2 top-[56%] -translate-x-1/2 pointer-events-auto">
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

      {/* Bottom-Center: 3-Slot Tactical & Sabotage Item Belt + Single-Line Control Hint */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 max-w-[96vw]">
        <div className="flex items-center gap-2 pointer-events-auto">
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
                  className={`min-w-[116px] sm:min-w-[148px] px-3 py-2 rounded-lg border text-left transition-colors ${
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
          WASD 移動 · Shift 衝刺 · C 潛行 · F 互動機關 · E / 1-3 使用道具 · Q 捨棄 · 存活至 00:00 獲勝
        </div>
      </div>
    </div>
  );
}
