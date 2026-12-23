import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Compass,
  Copy,
  DoorOpen,
  Ghost,
  KeyRound,
  LogOut,
  Minus,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import type { UserAccountProfile } from '../services/accountService';
import {
  MATCH_DURATION_STEP_SECONDS,
  MAX_AI_GHOST_PER_TYPE,
  MAX_MATCH_DURATION_SECONDS,
  MIN_MATCH_DURATION_SECONDS,
  MIN_TOTAL_GHOSTS,
} from '../shared/gameSimulation';
import {
  MAP_CATALOG,
  type FriendStatusInfo,
  type GhostConfig,
  type MapId,
  type PlayerRole,
  type RoomInfo,
  type RoomSummary,
} from '../shared/types';
import type { NetConnectionStatus } from '../game/netClient';
import { PLAYER_COLORS } from '../game/models';
import { FriendsPanel } from './FriendsPanel';
import { GHOST_META, MultiMasksIcon, SoloLanternIcon, TitleEmblemSvg } from './ItemIcons';
import {
  ActiveCardCornerSeal,
  BrassCompassRose,
  BrassCornerClasps,
  CrimsonWaxSeal,
  InkCompassRose,
  PostmarkSealStamp,
  VintageFactorySketch,
  VintageManorSketch,
} from './MedievalMotifs';

export type OverlayScreenMode = 'title' | 'solo_setup' | 'multi_setup' | 'lobby';
export type LanternTransitionPhase = 'idle' | 'snuffing' | 'dark' | 'revealing';

const COVER_BG_URL = '/src/assets/images/cover_corridor_bg_1797756052360.jpg';

const ROLE_OPTIONS: Array<{ role: PlayerRole; label: string; short: string; accent: string }> = [
  { role: 'human', label: '調查員（人）', short: '調查員', accent: '#7a4416' },
  { role: 'ghost_P', label: '異度遊魂（玩家鬼 · 無特殊能力）', short: '異度遊魂', accent: '#6d231c' },
];

function getRoleMeta(role: PlayerRole) {
  return ROLE_OPTIONS.find((r) => r.role === role) ?? ROLE_OPTIONS[0];
}

// High-contrast ink accents for ghost cards on warm parchment surfaces
const GHOST_INK_ACCENT: Record<'A' | 'B' | 'C', string> = {
  A: '#7a4211',
  B: '#2d4a5e',
  C: '#7b201a',
};

interface TitleLobbyOverlayProps {
  mode: OverlayScreenMode;
  lanternPhase: LanternTransitionPhase;
  onNavigateWithLantern: (target: 'title' | 'solo_setup' | 'multi_setup') => void;
  connectionStatus: NetConnectionStatus;
  rttMs: number;
  playerName: string;
  playerUid: string;
  onChangeName: (name: string) => void;
  accountProfile: UserAccountProfile | null;
  authLoading: boolean;
  onOpenAccountModal: () => void;
  friends: FriendStatusInfo[];
  onAddFriend: (targetUid: string) => void;
  onRemoveFriend: (targetUid: string) => void;
  onRefreshFriends: () => void;
  onInviteFriend: (targetUid: string) => void;
  room: RoomInfo | null;
  playerId: string | null;
  publicRooms: RoomSummary[];
  errorMsg: string | null;
  onClearError: () => void;
  selectedMapId: MapId;
  onSelectMap: (mapId: MapId) => void;
  matchDuration: number;
  onChangeMatchDuration: (seconds: number) => void;
  devModeEnabled: boolean;
  onToggleDevMode: (enabled: boolean) => void;
  onQuickSoloStart: (
    ghostConfig: GhostConfig,
    mapId: MapId,
    devModeEnabled: boolean,
    matchDuration: number,
  ) => void;
  onCreateRoom: (
    ghostConfig: GhostConfig,
    mapId: MapId,
    devModeEnabled: boolean,
    matchDuration: number,
  ) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onReconnectNow: () => void;
  onUpdateConfig: (
    cfg: GhostConfig,
    mapId?: MapId,
    devModeEnabled?: boolean,
    matchDuration?: number,
  ) => void;
  onSetRole: (role: PlayerRole) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onOpenDossier: () => void;
  deskOverlayMode?: boolean;
  onCloseToDesk?: () => void;
}

const MAP_IDS: MapId[] = ['factory', 'ancient_village'];

function MapSelectorGrid({
  selectedMapId,
  onSelect,
  disabled = false,
  compact = false,
}: {
  selectedMapId: MapId;
  onSelect: (id: MapId) => void;
  disabled?: boolean;
  tone?: 'amber' | 'crimson';
  compact?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-[#5a4027]">
        <span className="font-display font-bold tracking-[0.12em] flex items-center gap-1.5 text-[#3e2915]">
          <Compass className="w-3.5 h-3.5 text-[#7c4d21]" />
          選擇禁地地圖{disabled ? '（由房主切換）' : ''}
        </span>
        <span className="font-display font-bold text-[#6e3f19]">
          {MAP_CATALOG[selectedMapId].name}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {MAP_IDS.map((id) => {
          const meta = MAP_CATALOG[id];
          const active = selectedMapId === id;
          return (
            <button
              key={id}
              type="button"
              data-testid={`map-card-${id}`}
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onSelect(id)}
              className={`relative overflow-hidden text-left rounded-[4px] ${
                compact ? 'p-3' : 'p-3.5'
              } ${active ? 'medieval-card-active' : 'medieval-card-parchment'} ${
                disabled ? 'cursor-default opacity-85' : 'cursor-pointer'
              }`}
            >
              {active && <BrassCornerClasps size="sm" />}
              {active && (
                <ActiveCardCornerSeal className="pointer-events-none absolute -bottom-2 -right-2 w-12 h-12 opacity-90" />
              )}
              {id === 'ancient_village' && (
                <span className="medieval-wax-badge absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-bold tracking-wider rounded-[2px] z-10">
                  新地圖
                </span>
              )}

              <div className="relative z-10 flex items-start gap-3">
                <div className="shrink-0 mt-0.5">
                  {id === 'ancient_village' ? (
                    <VintageManorSketch className={compact ? 'w-12 h-10' : 'w-14 h-11'} />
                  ) : (
                    <VintageFactorySketch className={compact ? 'w-12 h-10' : 'w-14 h-11'} />
                  )}
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <div className="font-display font-bold tracking-[0.12em] text-[#2b1c10] text-sm sm:text-[15px]">
                    {meta.name}
                  </div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#7a4416]">
                    {meta.subtitle}
                  </div>
                  {!compact && (
                    <p className="mt-1 text-[11px] leading-relaxed text-[#5c4228]">
                      {meta.desc}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DevModeToggleRow({
  enabled,
  onToggle,
  disabled = false,
}: {
  enabled: boolean;
  onToggle: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      data-testid="dev-mode-toggle"
      aria-pressed={enabled}
      disabled={disabled}
      onClick={() => onToggle(!enabled)}
      className={`medieval-brass-bar ${
        enabled ? 'medieval-brass-bar-active' : ''
      } w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-[5px] text-left transition-all duration-200 ${
        disabled ? 'cursor-default opacity-80' : 'cursor-pointer hover:brightness-105'
      }`}
    >
      <BrassCornerClasps size="sm" />
      <div className="relative z-10 flex items-center gap-3 min-w-0">
        <div
          className={`w-8 h-8 rounded-[4px] flex items-center justify-center shrink-0 border ${
            enabled
              ? 'bg-[#6e241b] border-[#d6b06f] text-[#f9ebd0] shadow-[inset_0_1px_0_rgba(255,220,170,0.4)]'
              : 'medieval-icon-btn border-[#2f1a0a] text-[#e0bc7e]'
          }`}
        >
          <Wrench className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] text-[#f6e8ce]">
              開發者模式
            </span>
            <span
              className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded-[2px] border ${
                enabled
                  ? 'bg-[#8b241b] border-[#e0b878]/65 text-[#fdf0dc]'
                  : 'bg-[#2a1b10] border-[#8b6b3e]/45 text-[#cfb68c]'
              }`}
            >
              {enabled ? '已啟用' : '未啟用'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#d0b892] truncate">
            無敵 · 3D 飛行 · 無限道具 · 極速 · 凍結鬼魂（局內按 F9 切換面板）
          </p>
        </div>
      </div>

      {/* Recessed pill-shaped antique brass toggle knob */}
      <span
        aria-hidden="true"
        className={`relative z-10 w-12 h-6 rounded-full border-2 transition-colors shrink-0 shadow-[inset_0_2px_5px_rgba(0,0,0,0.65)] ${
          enabled
            ? 'bg-[#6f2018] border-[#cfa867]'
            : 'bg-[#25170d] border-[#8d6a3c]'
        }`}
      >
        <span
          className={`absolute top-0.5 w-4 h-4 rounded-full border border-[#3a2310] transition-transform duration-200 shadow-md ${
            enabled
              ? 'translate-x-[26px] bg-gradient-to-br from-[#f2d699] to-[#a97f3c]'
              : 'translate-x-0.5 bg-gradient-to-br from-[#cfb07a] to-[#7d5a2b]'
          }`}
        />
      </span>
    </button>
  );
}

const DURATION_PRESET_MINUTES = [3, 5, 8, 10, 15];

function MatchDurationSelector({
  durationSec,
  onChange,
  disabled = false,
  compact = false,
}: {
  durationSec: number;
  onChange: (nextSec: number) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  const minutes = Math.max(1, Math.round(durationSec / 60));
  const minMinutes = Math.round(MIN_MATCH_DURATION_SECONDS / 60);
  const maxMinutes = Math.round(MAX_MATCH_DURATION_SECONDS / 60);

  const stepDuration = (deltaSec: number) => {
    const next = Math.max(
      MIN_MATCH_DURATION_SECONDS,
      Math.min(MAX_MATCH_DURATION_SECONDS, durationSec + deltaSec),
    );
    onChange(next);
  };

  return (
    <div
      className={`medieval-card-parchment rounded-[4px] ${compact ? 'p-3' : 'p-3.5'} space-y-2.5`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5a4027]">
        <span className="font-display font-bold tracking-[0.12em] flex items-center gap-1.5 text-[#3e2915]">
          <Clock className="w-3.5 h-3.5 text-[#7c4d21]" />
          對局時長{disabled ? '（由房主調整）' : `（${minMinutes}–${maxMinutes} 分鐘）`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="減少遊戲時長"
            data-testid="duration-minus"
            disabled={disabled || durationSec <= MIN_MATCH_DURATION_SECONDS}
            onClick={() => stepDuration(-MATCH_DURATION_STEP_SECONDS)}
            className="medieval-icon-btn w-7 h-7 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <span
            data-testid="duration-value"
            className="font-mono-num text-sm font-bold text-[#2b1c10] min-w-[4.5rem] text-center"
          >
            {minutes} 分鐘
          </span>
          <button
            type="button"
            aria-label="增加遊戲時長"
            data-testid="duration-plus"
            disabled={disabled || durationSec >= MAX_MATCH_DURATION_SECONDS}
            onClick={() => stepDuration(MATCH_DURATION_STEP_SECONDS)}
            className="medieval-icon-btn w-7 h-7 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {DURATION_PRESET_MINUTES.map((m) => {
          const sec = m * 60;
          const active = durationSec === sec;
          return (
            <button
              key={m}
              type="button"
              disabled={disabled}
              data-testid={`duration-preset-${m}`}
              onClick={() => onChange(sec)}
              className={`px-2.5 py-1 text-[11px] font-mono-num font-bold rounded-[3px] border transition-colors ${
                active
                  ? 'medieval-wax-badge'
                  : 'bg-[#e9d5ab]/80 border-[#8f6a3c]/55 text-[#3e2915] hover:bg-[#dec38d]'
              } ${disabled ? 'cursor-default opacity-75' : 'cursor-pointer'}`}
            >
              {m} 分鐘
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TitleLobbyOverlay({
  mode,
  lanternPhase,
  onNavigateWithLantern,
  connectionStatus,
  rttMs,
  playerName,
  playerUid,
  onChangeName,
  accountProfile,
  authLoading,
  onOpenAccountModal,
  friends,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriends,
  onInviteFriend,
  room,
  playerId,
  publicRooms,
  errorMsg,
  onClearError,
  selectedMapId,
  onSelectMap,
  matchDuration,
  onChangeMatchDuration,
  devModeEnabled,
  onToggleDevMode,
  onQuickSoloStart,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onReconnectNow,
  onUpdateConfig,
  onSetRole,
  onStartMatch,
  onLeaveRoom,
  onOpenDossier,
  deskOverlayMode = false,
  onCloseToDesk,
}: TitleLobbyOverlayProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [coverImgFailed, setCoverImgFailed] = useState(false);
  const [localGhostConfig, setLocalGhostConfig] = useState<GhostConfig>({
    countA: 2,
    countB: 2,
    countC: 1,
  });

  const activeConfig = mode === 'lobby' && room ? room.ghostConfig : localGhostConfig;
  const activeMapId: MapId = mode === 'lobby' && room ? room.mapId : selectedMapId;
  const activeMatchDuration = mode === 'lobby' && room ? room.matchDuration : matchDuration;
  const activeDevMode = mode === 'lobby' && room ? room.devModeEnabled : devModeEnabled;
  const isHost = mode === 'lobby' && room ? room.hostId === playerId : true;
  const totalAiGhosts = activeConfig.countA + activeConfig.countB + activeConfig.countC;

  const lobbyHumans = room ? room.members.filter((m) => m.role === 'human').length : 0;
  const lobbyPlayerGhosts = room ? room.members.filter((m) => m.role !== 'human').length : 0;
  const totalGhostsInMatch = totalAiGhosts + (mode === 'lobby' ? lobbyPlayerGhosts : 0);
  const myMember = room?.members.find((m) => m.id === playerId) ?? null;
  const isTransitioning = lanternPhase !== 'idle';

  const handleSelectMap = (nextMap: MapId) => {
    onSelectMap(nextMap);
    if (mode === 'lobby' && room && isHost) {
      onUpdateConfig(room.ghostConfig, nextMap, room.devModeEnabled, room.matchDuration);
    }
  };

  const handleChangeDuration = (nextDuration: number) => {
    onChangeMatchDuration(nextDuration);
    if (mode === 'lobby' && room && isHost) {
      onUpdateConfig(room.ghostConfig, room.mapId, room.devModeEnabled, nextDuration);
    }
  };

  const handleToggleDev = (nextDev: boolean) => {
    onToggleDevMode(nextDev);
    if (mode === 'lobby' && room && isHost) {
      onUpdateConfig(room.ghostConfig, room.mapId, nextDev, room.matchDuration);
    }
  };

  const applyGhostPreset = (preset: GhostConfig) => {
    if (mode === 'lobby' && room) {
      if (!isHost) return;
      onUpdateConfig(preset, room.mapId, room.devModeEnabled, room.matchDuration);
    } else {
      setLocalGhostConfig(preset);
    }
  };

  const adjustGhost = (key: keyof GhostConfig, delta: number) => {
    const playerGhosts = mode === 'lobby' ? lobbyPlayerGhosts : 0;
    const next: GhostConfig = {
      ...activeConfig,
      [key]: Math.max(0, Math.min(MAX_AI_GHOST_PER_TYPE, activeConfig[key] + delta)),
    };
    const nextTotal = next.countA + next.countB + next.countC + playerGhosts;
    if (nextTotal < MIN_TOTAL_GHOSTS) return;
    if (mode === 'lobby' && room) {
      onUpdateConfig(next, room.mapId, room.devModeEnabled, room.matchDuration);
    } else {
      setLocalGhostConfig(next);
    }
  };

  const handleCopy = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Ignore clipboard denial in restricted iframe
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    onClearError();
    onJoinRoom(cleaned);
  };

  const connLabel =
    connectionStatus === 'connected'
      ? `已連線 · ${rttMs > 0 ? `${rttMs}ms` : '即時同步'}`
      : connectionStatus === 'reconnecting'
        ? '重新連線中…'
        : '連線伺服器中…';

  const blackoutOpacity =
    lanternPhase === 'dark' ? 1 : lanternPhase === 'snuffing' ? 0.35 : 0;
  const blackoutTransition =
    lanternPhase === 'dark'
      ? 'opacity 480ms cubic-bezier(0.4, 0, 0.2, 1)'
      : lanternPhase === 'revealing'
        ? 'opacity 560ms cubic-bezier(0.16, 1, 0.3, 1)'
        : lanternPhase === 'snuffing'
          ? 'opacity 380ms ease-in'
          : 'opacity 180ms ease-out';

  return (
    <div
      className={`fixed inset-0 ${
        deskOverlayMode ? 'z-40' : 'z-20'
      } flex flex-col justify-between p-4 sm:p-8 pointer-events-none`}
    >
      {/* Full-bleed Game Cover Artwork on Title Cover (with dynamic right-side hanging lantern overlay) */}
      {mode === 'title' && (
        <div className="fixed inset-0 pointer-events-none bg-[#070608] overflow-hidden">
          {!coverImgFailed && (
            <img
              src={COVER_BG_URL}
              alt="尋跡異度 — 幽暗鐘樓迴廊封面"
              referrerPolicy="no-referrer"
              onError={() => setCoverImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-92"
            />
          )}

          {/* Warm flickering lantern aura aligned with the hanging brass lantern on the right (~84.8%, 34.8%) */}
          {!coverImgFailed && (
            <>
              <div
                aria-hidden="true"
                className={`absolute rounded-full pointer-events-none ${
                  lanternPhase === 'snuffing' || lanternPhase === 'dark'
                    ? 'lantern-snuff-glow'
                    : 'lantern-ambient-glow'
                }`}
                style={{
                  left: '84.8%',
                  top: '34.8%',
                  width: '26vw',
                  height: '26vw',
                  minWidth: '220px',
                  minHeight: '220px',
                  background:
                    'radial-gradient(circle, rgba(255, 198, 102, 0.34) 0%, rgba(229, 132, 42, 0.16) 28%, transparent 66%)',
                  mixBlendMode: 'screen',
                }}
              />
              {/* Localized dark shadow that blooms directly over the lantern glass when extinguished */}
              <div
                aria-hidden="true"
                className="absolute rounded-full pointer-events-none"
                style={{
                  left: '84.8%',
                  top: '34.8%',
                  width: '44vw',
                  height: '44vw',
                  minWidth: '340px',
                  minHeight: '340px',
                  transform: 'translate(-50%, -50%)',
                  background:
                    'radial-gradient(circle, rgba(3, 5, 9, 0.99) 0%, rgba(3, 5, 9, 0.94) 18%, rgba(4, 6, 11, 0.65) 45%, transparent 72%)',
                  opacity: lanternPhase === 'snuffing' ? 0.95 : lanternPhase === 'dark' ? 1 : 0,
                  transition:
                    lanternPhase === 'snuffing'
                      ? 'opacity 420ms cubic-bezier(0.55, 0, 0.9, 0.4)'
                      : 'opacity 300ms ease-out',
                }}
              />
            </>
          )}

          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(8, 6, 9, 0.94) 0%, rgba(8, 6, 9, 0.72) 40%, rgba(8, 6, 9, 0.18) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8, 6, 9, 0.44) 0%, transparent 28%, transparent 72%, rgba(8, 6, 9, 0.88) 100%)',
            }}
          />
        </div>
      )}

      {/* Haunted Corridors & Blood-Mist Atmospheric Scrim on Setup Pages and Lobby */}
      {mode !== 'title' && !deskOverlayMode && (
        <div className="fixed inset-0 pointer-events-none bg-[#060507] overflow-hidden">
          {!coverImgFailed && (
            <img
              src={COVER_BG_URL}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              onError={() => setCoverImgFailed(true)}
              className="w-full h-full object-cover object-center opacity-[0.22] grayscale-[55%] contrast-125 scale-105"
            />
          )}
          {/* Deep obsidian radial vignette */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                mode === 'solo_setup'
                  ? 'radial-gradient(ellipse at 50% 42%, rgba(28, 15, 11, 0.56) 0%, rgba(7, 5, 7, 0.9) 58%, rgba(3, 2, 4, 0.98) 100%)'
                  : 'radial-gradient(ellipse at 50% 42%, rgba(36, 9, 16, 0.58) 0%, rgba(7, 5, 7, 0.91) 58%, rgba(3, 2, 4, 0.98) 100%)',
            }}
          />
          {/* Faint eerie breathing mist glow along top & lower edges */}
          <div
            aria-hidden="true"
            className="absolute inset-0 eerie-mist-pulse"
            style={{
              background:
                mode === 'solo_setup'
                  ? 'radial-gradient(ellipse at 18% 12%, rgba(180, 83, 9, 0.16) 0%, transparent 45%), radial-gradient(ellipse at 85% 88%, rgba(127, 29, 29, 0.18) 0%, transparent 48%)'
                  : 'radial-gradient(ellipse at 16% 14%, rgba(159, 18, 57, 0.22) 0%, transparent 46%), radial-gradient(ellipse at 84% 86%, rgba(127, 29, 29, 0.22) 0%, transparent 48%)',
            }}
          />
        </div>
      )}

      {mode !== 'title' && deskOverlayMode && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-auto bg-[#050407]/78"
          onClick={() => {
            if (mode !== 'lobby' && onCloseToDesk) onCloseToDesk();
          }}
        />
      )}

      {/* Top-Right Persistent Account Trigger (hidden over desk since quill opens account modal) */}
      {!deskOverlayMode && (
        <div className="fixed top-4 right-4 z-30 pointer-events-auto">
          <button
            type="button"
            data-testid="account-trigger-btn"
            onClick={onOpenAccountModal}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f3e8d6] bg-[#120d0e]/92 hover:bg-[#1e1514] border border-[#b47432]/45 hover:border-[#e5a446]/70 rounded-[4px] shadow-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {accountProfile ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 text-[#86efac] shrink-0" />
                <span className="max-w-[110px] truncate font-semibold">{accountProfile.displayName}</span>
                <span className="font-mono-num text-[11px] text-[#e5a446]">{accountProfile.playerUid}</span>
              </>
            ) : (
              <>
                <KeyRound className="w-3.5 h-3.5 text-[#e5a446] shrink-0" />
                <span>{authLoading ? '驗證帳號中…' : '訪客模式 · 登入 / 註冊'}</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Main Content */}
      <div
        className={`relative z-10 flex-1 flex overflow-y-auto py-2 ${
          mode === 'title' ? 'items-center justify-start' : 'items-center justify-center'
        }`}
      >
        {/* === 1. CLEAN ATMOSPHERIC GAME COVER (UNIFIED NOTO SERIF TC TYPOGRAPHY) === */}
        {mode === 'title' && (
          <div className="w-full max-w-[490px] pointer-events-auto space-y-9 sm:pl-4">
            <TitleEmblemSvg />

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#310d14] border border-[#be123c]/60 rounded-[4px]"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={onClearError}
                  className="text-xs text-[#fda4af] hover:text-white underline shrink-0 cursor-pointer"
                >
                  關閉
                </button>
              </div>
            )}

            {/* Two Weathered Ritual Horror Mode Plaques (Unified Noto Serif TC font) */}
            <div className="space-y-4 max-w-[356px]" role="group" aria-label="遊戲模式選擇">
              <button
                type="button"
                data-testid="switch-solo"
                disabled={isTransitioning}
                onClick={() => {
                  onClearError();
                  onNavigateWithLantern('solo_setup');
                }}
                className="group relative w-full overflow-hidden flex items-center gap-4 px-5 py-4 text-[#efe5d0] transition-all duration-300 cursor-pointer disabled:pointer-events-none hover:-translate-y-0.5 active:translate-y-0"
                style={{
                  background:
                    'linear-gradient(110deg, rgba(24, 15, 10, 0.94) 0%, rgba(16, 12, 11, 0.90) 58%, rgba(44, 24, 12, 0.86) 100%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(229, 164, 70, 0.34), inset 0 -10px 22px rgba(0, 0, 0, 0.72), 0 14px 32px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(156, 108, 48, 0.42)',
                  clipPath:
                    'polygon(0 7px, 7px 0, calc(100% - 10px) 0, 100% 9px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 10px 100%, 0 calc(100% - 8px))',
                }}
              >
                {/* Weathered crimson/amber inner stain glow */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                  style={{
                    background:
                      'radial-gradient(ellipse at 18% 50%, rgba(217, 119, 6, 0.24) 0%, transparent 62%), linear-gradient(90deg, transparent 78%, rgba(124, 45, 18, 0.28) 100%)',
                  }}
                />
                {/* Antique iron corner rivets */}
                <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#6d5232] shadow-inner" />
                <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#523d26] shadow-inner" />
                <div className="relative z-10 w-12 h-12 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <SoloLanternIcon className="w-10 h-10 drop-shadow-[0_0_10px_rgba(245,158,11,0.45)]" />
                </div>
                <span
                  className="relative z-10 font-display font-bold text-[24px] leading-none tracking-[0.26em] text-[#efe3cd] group-hover:text-[#ffd894] transition-colors whitespace-nowrap"
                  style={{
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.92), 0 0 18px rgba(180, 83, 9, 0.3)',
                  }}
                >
                  單人模擬
                </span>
              </button>

              <button
                type="button"
                data-testid="switch-multi"
                disabled={isTransitioning}
                onClick={() => {
                  onClearError();
                  onNavigateWithLantern('multi_setup');
                }}
                className="group relative w-full overflow-hidden flex items-center gap-4 px-5 py-4 text-[#efe5d0] transition-all duration-300 cursor-pointer disabled:pointer-events-none hover:-translate-y-0.5 active:translate-y-0"
                style={{
                  background:
                    'linear-gradient(110deg, rgba(26, 10, 14, 0.94) 0%, rgba(14, 9, 12, 0.90) 58%, rgba(46, 12, 22, 0.86) 100%)',
                  boxShadow:
                    'inset 0 1px 0 rgba(225, 29, 72, 0.34), inset 0 -10px 22px rgba(0, 0, 0, 0.76), 0 14px 32px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(159, 18, 57, 0.44)',
                  clipPath:
                    'polygon(0 7px, 7px 0, calc(100% - 10px) 0, 100% 9px, 100% calc(100% - 7px), calc(100% - 7px) 100%, 10px 100%, 0 calc(100% - 8px))',
                }}
              >
                {/* Dried-blood mist stain glow */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-60 group-hover:opacity-100 transition-opacity duration-300"
                  style={{
                    background:
                      'radial-gradient(ellipse at 18% 50%, rgba(190, 18, 60, 0.28) 0%, transparent 62%), linear-gradient(90deg, transparent 74%, rgba(136, 19, 55, 0.32) 100%)',
                  }}
                />
                {/* Antique iron corner rivets */}
                <span aria-hidden="true" className="absolute top-1.5 left-1.5 w-1.5 h-1.5 rounded-full bg-[#6e353f] shadow-inner" />
                <span aria-hidden="true" className="absolute bottom-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#572831] shadow-inner" />
                <div className="relative z-10 w-12 h-12 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <MultiMasksIcon className="w-10 h-10 drop-shadow-[0_0_10px_rgba(225,29,72,0.42)]" />
                </div>
                <span
                  className="relative z-10 font-display font-bold text-[24px] leading-none tracking-[0.26em] text-[#f0e0dd] group-hover:text-[#fecdd3] transition-colors whitespace-nowrap"
                  style={{
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.94), 0 0 18px rgba(159, 18, 57, 0.38)',
                  }}
                >
                  多人模擬
                </span>
              </button>

              <button
                type="button"
                data-testid="open-dossier-btn"
                onClick={onOpenDossier}
                className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs sm:text-sm font-display font-semibold tracking-[0.2em] text-[#d6c4ab] hover:text-[#fff3da] bg-[#120c0e]/88 hover:bg-[#1e1316]/95 border border-[#9c6c30]/42 hover:border-[#e5a446]/70 rounded-[3px] transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#e5a446]" />
                <span>案件卷宗 · 世界觀與劇情</span>
              </button>
            </div>
          </div>
        )}

        {/* === 2. DEDICATED SOLO SIMULATION SETUP PAGE (MEDIEVAL EXPLORER FOLIO) === */}
        {mode === 'solo_setup' && (
          <div className="medieval-leather-panel relative mx-auto my-auto w-full max-w-[min(94vw,720px)] pointer-events-auto p-3 sm:p-4 rounded-[8px] max-h-[calc(100dvh-5.5rem)] flex flex-col">
            <BrassCornerClasps size="lg" />

            {/* Leather Header Strip with Brass Compass Emblem & Parchment Tablet Buttons */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-2 sm:px-3 pt-1 pb-3">
              <div className="flex items-center gap-3">
                <BrassCompassRose className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]" />
                <div>
                  <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-[0.18em] text-[#f6e8ce]">
                    {deskOverlayMode ? '初步還原' : '單人模擬'}
                  </h1>
                  <p className="text-xs text-[#d1b991] mt-0.5 tracking-wide">
                    單人模擬 · 孤燈入廊，本機離線演練並自由調遣煞靈數量
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenDossier}
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold tracking-[0.08em] rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <BookOpen className="w-3.5 h-3.5 text-[#3e2915]" />
                  <span>回顧舊檔</span>
                </button>
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() =>
                    deskOverlayMode && onCloseToDesk
                      ? onCloseToDesk()
                      : onNavigateWithLantern('title')
                  }
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold tracking-[0.08em] rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <ArrowLeft className="w-3.5 h-3.5 text-[#3e2915]" />
                  <span>{deskOverlayMode ? '返回書桌' : '返回封面'}</span>
                </button>
              </div>
            </div>

            {/* Inner Aged Parchment Page */}
            <div className="medieval-parchment-page medieval-scroll relative z-10 rounded-[4px] p-4 sm:p-6 space-y-5 overflow-y-auto">
              {errorMsg && (
                <div
                  role="alert"
                  className="medieval-wax-badge px-3.5 py-2.5 text-sm rounded-[3px]"
                >
                  {errorMsg}
                </div>
              )}

              {/* Nickname Banner with Postmark Rings & Crimson Wax Seal */}
              <div>
                <label
                  htmlFor="solo-name-input"
                  className="block font-display text-xs font-bold tracking-[0.12em] text-[#3e2915] mb-1.5"
                >
                  探險者名稱
                </label>
                <div className="medieval-banner-frame rounded-[5px]">
                  <div className="medieval-input-parchment rounded-[3px] flex items-center pr-2 gap-2">
                    <input
                      id="solo-name-input"
                      type="text"
                      maxLength={14}
                      value={playerName}
                      onChange={(e) => onChangeName(e.target.value)}
                      placeholder="輸入你的稱號"
                      className="flex-1 min-w-0 px-3.5 py-2 text-sm font-medium bg-transparent text-[#2b1c10] placeholder:text-[#7c6040] outline-none"
                    />
                    <PostmarkSealStamp className="hidden sm:block h-7 w-20 shrink-0 pointer-events-none" />
                    <CrimsonWaxSeal className="w-7 h-7 shrink-0 pointer-events-none" />
                  </div>
                </div>
              </div>

              <MapSelectorGrid
                selectedMapId={selectedMapId}
                onSelect={handleSelectMap}
                tone="amber"
              />

              <MatchDurationSelector
                durationSec={matchDuration}
                onChange={handleChangeDuration}
              />

              <DevModeToggleRow enabled={devModeEnabled} onToggle={handleToggleDev} />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5a4027]">
                  <span className="font-display font-bold tracking-wider text-[#3e2915]">
                    鎮廊煞靈編制（總計至少 {MIN_TOTAL_GHOSTS} 隻，與惡念缺口 1:1 對應）
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => applyGhostPreset({ countA: 1, countB: 1, countC: 1 })}
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-[3px] border cursor-pointer transition-colors ${
                        totalAiGhosts === 3
                          ? 'medieval-wax-badge'
                          : 'bg-[#e9d5ab]/80 border-[#8f6a3c]/55 text-[#3e2915] hover:bg-[#dec38d]'
                      }`}
                    >
                      3 鬼 / 3 缺口
                    </button>
                    <button
                      type="button"
                      onClick={() => applyGhostPreset({ countA: 2, countB: 2, countC: 1 })}
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-[3px] border cursor-pointer transition-colors ${
                        totalAiGhosts === 5
                          ? 'medieval-wax-badge'
                          : 'bg-[#e9d5ab]/80 border-[#8f6a3c]/55 text-[#3e2915] hover:bg-[#dec38d]'
                      }`}
                    >
                      5 鬼 / 5 缺口
                    </button>
                    <span className="font-mono-num text-[#6f3d16] font-bold">
                      {totalAiGhosts} 鬼 · {totalAiGhosts} 缺口
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['A', 'B', 'C'] as const).map((gType) => {
                    const key = `count${gType}` as keyof GhostConfig;
                    const meta = GHOST_META[gType];
                    const inkAccent = GHOST_INK_ACCENT[gType];
                    return (
                      <div
                        key={gType}
                        className="medieval-card-parchment relative overflow-hidden p-3.5 rounded-[4px] flex flex-col justify-between gap-3"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-[3px] opacity-80"
                          style={{ backgroundColor: inkAccent }}
                        />
                        <div>
                          <div
                            className="font-display text-sm font-bold tracking-wider"
                            style={{ color: inkAccent }}
                          >
                            {meta.name}
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#4f3720]">{meta.desc}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2.5 border-t border-[#8b663a]/30">
                          <button
                            type="button"
                            aria-label={`減少${meta.name}`}
                            onClick={() => adjustGhost(key, -1)}
                            disabled={localGhostConfig[key] <= 0 || totalAiGhosts <= MIN_TOTAL_GHOSTS}
                            className="medieval-icon-btn w-8 h-8 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span
                            data-testid={`solo-ghost-${gType}`}
                            className="font-mono-num text-lg font-bold text-[#2b1c10]"
                          >
                            {localGhostConfig[key]}
                          </span>
                          <button
                            type="button"
                            aria-label={`增加${meta.name}`}
                            onClick={() => adjustGhost(key, 1)}
                            disabled={localGhostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                            className="medieval-icon-btn w-8 h-8 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative pt-1 flex items-center gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={() =>
                    onQuickSoloStart(
                      localGhostConfig,
                      selectedMapId,
                      devModeEnabled,
                      matchDuration,
                    )
                  }
                  className="medieval-leather-btn flex-1 flex items-center justify-center gap-2.5 px-5 py-3.5 font-display text-base font-bold tracking-[0.2em] rounded-[5px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <Play className="w-4 h-4 fill-current" />
                  <span>開始單人模擬</span>
                </button>
                <InkCompassRose className="hidden sm:block w-11 h-11 opacity-55 shrink-0 pointer-events-none" />
              </div>
            </div>
          </div>
        )}

        {/* === 3. DEDICATED MULTIPLAYER SETUP PAGE (MEDIEVAL FOLIO + LEATHER FRIENDS PANEL) === */}
        {mode === 'multi_setup' && (
          <div className="medieval-leather-panel relative mx-auto my-auto w-full max-w-[min(95vw,980px)] pointer-events-auto p-3 sm:p-4 rounded-[8px] max-h-[calc(100dvh-5.5rem)] flex flex-col">
            <BrassCornerClasps size="lg" />

            {/* Leather Header Strip */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-2 sm:px-3 pt-1 pb-3">
              <div className="flex items-center gap-3">
                <BrassCompassRose className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]" />
                <div>
                  <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-[0.18em] text-[#f6e8ce]">
                    {deskOverlayMode ? '線索拼湊' : '多人模擬'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#d1b991]">
                    <span>多人模擬</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[#f0dab2]">{connLabel}</span>
                    {connectionStatus !== 'connected' && (
                      <button
                        type="button"
                        onClick={onReconnectNow}
                        className="medieval-wax-badge px-2 py-0.5 text-[11px] font-semibold rounded-[3px] cursor-pointer"
                      >
                        立即重連
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenDossier}
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold tracking-[0.08em] rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <BookOpen className="w-3.5 h-3.5 text-[#3e2915]" />
                  <span>回顧舊檔</span>
                </button>
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() =>
                    deskOverlayMode && onCloseToDesk
                      ? onCloseToDesk()
                      : onNavigateWithLantern('title')
                  }
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold tracking-[0.08em] rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <ArrowLeft className="w-3.5 h-3.5 text-[#3e2915]" />
                  <span>{deskOverlayMode ? '返回書桌' : '返回封面'}</span>
                </button>
              </div>
            </div>

            {/* Inner Parchment Sheet + Right Stitched Leather Friends Folio */}
            <div className="relative z-10 medieval-scroll overflow-y-auto grid grid-cols-1 lg:grid-cols-[1.12fr_0.92fr] gap-4 pt-1">
              {/* Left Parchment Setup Page */}
              <div className="medieval-parchment-page rounded-[4px] p-4 sm:p-5 space-y-4">
                {errorMsg && (
                  <div
                    role="alert"
                    className="medieval-wax-badge flex items-center justify-between gap-3 px-3.5 py-2 text-xs sm:text-sm rounded-[3px]"
                  >
                    <span>{errorMsg}</span>
                    <button
                      type="button"
                      onClick={onClearError}
                      className="text-xs text-[#fde7cf] hover:text-white underline shrink-0 cursor-pointer"
                    >
                      關閉
                    </button>
                  </div>
                )}

                {/* Framed Nickname Banner with Postmark & Crimson Wax Seal */}
                <div>
                  <label
                    htmlFor="multi-name-input"
                    className="block font-display text-xs font-bold tracking-[0.12em] text-[#3e2915] mb-1.5"
                  >
                    玩家暱稱
                  </label>
                  <div className="medieval-banner-frame rounded-[5px]">
                    <div className="medieval-input-parchment rounded-[3px] flex items-center pr-2 gap-1.5">
                      <input
                        id="multi-name-input"
                        type="text"
                        maxLength={14}
                        value={playerName}
                        onChange={(e) => onChangeName(e.target.value)}
                        placeholder="輸入你的稱號"
                        className="flex-1 min-w-0 px-3 py-2 text-sm font-medium bg-transparent text-[#2b1c10] placeholder:text-[#7c6040] outline-none"
                      />
                      <PostmarkSealStamp className="hidden sm:block h-7 w-20 shrink-0 pointer-events-none" />
                      <CrimsonWaxSeal className="w-7 h-7 shrink-0 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <MapSelectorGrid
                  selectedMapId={selectedMapId}
                  onSelect={handleSelectMap}
                  tone="crimson"
                  compact
                />

                <MatchDurationSelector
                  durationSec={matchDuration}
                  onChange={handleChangeDuration}
                  compact
                />

                <DevModeToggleRow enabled={devModeEnabled} onToggle={handleToggleDev} />

                <button
                  type="button"
                  onClick={() =>
                    onCreateRoom(localGhostConfig, selectedMapId, devModeEnabled, matchDuration)
                  }
                  className="medieval-leather-btn w-full flex items-center justify-center gap-2 px-4 py-3 font-display text-sm font-bold tracking-[0.16em] rounded-[5px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <Users className="w-4 h-4" />
                  <span>建立多人房間（上限 16 人）</span>
                </button>

                {/* Join Room Row: Parchment Input + Burnished Leather Door Button */}
                <form onSubmit={handleJoinSubmit} className="flex gap-2">
                  <label htmlFor="room-code-input" className="sr-only">
                    輸入房間代碼
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="輸入 6 碼房間代碼加入"
                    className="medieval-input-parchment flex-1 min-w-0 px-3.5 py-2 text-sm font-mono-num uppercase tracking-wider rounded-[3px] outline-none"
                  />
                  <button
                    type="submit"
                    className="medieval-leather-btn flex items-center gap-1.5 px-4 py-2 text-sm font-display font-bold tracking-[0.1em] rounded-[4px] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BrassCornerClasps size="sm" />
                    <DoorOpen className="w-4 h-4 text-[#f1d299]" />
                    <span>加入</span>
                  </button>
                </form>

                <div className="medieval-divider" aria-hidden="true" />

                {/* Public Rooms List */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#5a4027]">
                    <span className="font-display font-bold tracking-wider text-[#3e2915]">
                      線上公開房間
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="flex items-center gap-1 text-[#5e3e1f] hover:text-[#2b1c10] font-semibold cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      重新整理
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs text-[#5c432a] leading-relaxed">
                        目前尚無等待中的房間，建立房間後即可透過好友 UID 或邀請連結召集同伴。
                      </p>
                      <InkCompassRose className="w-10 h-10 opacity-50 shrink-0 hidden sm:block pointer-events-none" />
                    </div>
                  ) : (
                    <div className="medieval-scroll space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {publicRooms.map((r) => (
                        <div
                          key={r.code}
                          className="medieval-card-parchment flex items-center justify-between gap-2 px-3 py-2 rounded-[3px] text-xs"
                        >
                          <div className="min-w-0 truncate text-[#2b1c10]">
                            <span className="font-mono-num font-bold text-[#7c3d12] mr-2">
                              {r.code}
                            </span>
                            <span className="font-semibold">{r.hostName}</span>
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded-[2px] bg-[#d4b680]/65 border border-[#8f6a3c]/45 text-[#3e2915]">
                              {MAP_CATALOG[r.mapId]?.name ?? '廢棄工廠'}
                            </span>
                            {r.matchDuration ? (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-mono-num rounded-[2px] bg-[#e5cfa3]/70 border border-[#8f6a3c]/40 text-[#5a3b1b]">
                                {Math.round(r.matchDuration / 60)}分
                              </span>
                            ) : null}
                            <span className="text-[#694d30] ml-2 font-mono-num">
                              {r.playerCount}/{r.maxPlayers} 人
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={r.phase === 'playing' || r.playerCount >= r.maxPlayers}
                            onClick={() => onJoinRoom(r.code)}
                            className="medieval-leather-btn px-2.5 py-1 text-[11px] font-bold rounded-[3px] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {r.phase === 'playing' ? '進行中' : '加入'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Stitched Leather Friends Folio */}
              <div className="min-h-0">
                <FriendsPanel
                  myUid={playerUid}
                  friends={friends}
                  onAddFriend={onAddFriend}
                  onRemoveFriend={onRemoveFriend}
                  onRefreshFriends={onRefreshFriends}
                />
              </div>
            </div>
          </div>
        )}

        {/* === 4. MULTIPLAYER ROOM LOBBY (MEDIEVAL ASSEMBLY FOLIO) === */}
        {mode === 'lobby' && room && (
          <div className="medieval-leather-panel relative mx-auto my-auto w-full max-w-[min(95vw,980px)] pointer-events-auto p-3 sm:p-4 rounded-[8px] max-h-[calc(100dvh-5.5rem)] flex flex-col">
            <BrassCornerClasps size="lg" />

            {/* Leather Header Strip */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-2 sm:px-3 pt-1 pb-3">
              <div className="flex items-center gap-3">
                <BrassCompassRose className="w-11 h-11 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]" />
                <div>
                  <div className="text-[11px] text-[#d1b991] tracking-wider">
                    尋跡異度 · 多人模擬等待室 · 上限 {room.maxPlayers} 人
                  </div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[0.14em] text-[#f6e8ce]">
                    房間代碼{' '}
                    <span className="font-mono-num text-[#e6c07b] tracking-widest">{room.code}</span>
                  </h1>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(room.code, 'code')}
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3 py-2 text-xs font-display font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5 text-[#1f5e3b]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#3e2915]" />
                  )}
                  {copiedType === 'code' ? '已複製代碼' : '複製代碼'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
                    handleCopy(url, 'link');
                  }}
                  className="medieval-parchment-btn flex items-center gap-1.5 px-3 py-2 text-xs font-display font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  {copiedType === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-[#1f5e3b]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#3e2915]" />
                  )}
                  {copiedType === 'link' ? '已複製邀請連結' : '邀請連結'}
                </button>
              </div>
            </div>

            {/* Inner Parchment Sheet */}
            <div className="medieval-parchment-page medieval-scroll relative z-10 rounded-[4px] p-4 sm:p-5 space-y-5 overflow-y-auto">
              {errorMsg && (
                <div
                  role="alert"
                  className="medieval-wax-badge px-3.5 py-2.5 text-sm rounded-[3px]"
                >
                  {errorMsg}
                </div>
              )}

              {/* Local Player Role Selector */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5a4027]">
                  <span className="font-display font-bold tracking-wider text-[#3e2915]">
                    選擇你的身份（鬼不必強求玩家擔任，可全部交由系統 AI）
                  </span>
                  <span className="font-mono-num font-semibold text-[#6e3f19]">
                    調查員 {lobbyHumans} · 玩家鬼 {lobbyPlayerGhosts} · AI 鬼 {totalAiGhosts} · 惡念缺口{' '}
                    {Math.max(MIN_TOTAL_GHOSTS, totalGhostsInMatch)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ROLE_OPTIONS.map((opt) => {
                    const active = myMember?.role === opt.role;
                    const isGhostRole = opt.role !== 'human';
                    return (
                      <button
                        key={opt.role}
                        type="button"
                        data-testid={`role-btn-${opt.role}`}
                        onClick={() => onSetRole(opt.role)}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-display font-bold rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'medieval-leather-btn'
                            : 'medieval-card-parchment text-[#3e2915] hover:brightness-105'
                        }`}
                      >
                        {active && <BrassCornerClasps size="sm" />}
                        {isGhostRole ? (
                          <Ghost className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <User className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#5c432a]">
                  玩家扮演鬼魂時將使用獨立第四種「異度遊魂」：無任何特殊能力、看不到惡念缺口，以標準移速追捕並可被調查員拍照一次。
                </p>
              </div>

              {/* Roster + Friends Invite Side by Side on Desktop */}
              <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-4">
                {/* Player Roster */}
                <div>
                  <div className="flex items-center justify-between text-xs text-[#3e2915] mb-2">
                    <span className="font-display font-bold tracking-wider">房間成員</span>
                    <span className="font-mono-num font-semibold">
                      {room.members.length} / {room.maxPlayers} 人
                    </span>
                  </div>
                  <div className="medieval-scroll grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                    {room.members.map((member) => {
                      const color = PLAYER_COLORS[member.colorIndex % PLAYER_COLORS.length];
                      const rMeta = getRoleMeta(member.role);
                      return (
                        <div
                          key={member.id}
                          className="medieval-card-parchment px-3 py-2 rounded-[3px]"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-[2px] border border-[#3a2310]/45 shrink-0"
                              style={{ backgroundColor: color }}
                              aria-hidden="true"
                            />
                            <span className="text-xs font-display font-bold text-[#2b1c10] truncate">
                              {member.name}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px]">
                            <span className="font-semibold" style={{ color: rMeta.accent }}>
                              {rMeta.short}
                            </span>
                            <span className="text-[#694d30]">
                              {member.isHost ? '房主' : member.id === playerId ? '你' : ''}
                              {!member.connected ? ' 斷線' : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    {room.members.length < room.maxPlayers && (
                      <div className="px-3 py-3 border border-dashed border-[#8a663b]/45 bg-[#dfc899]/35 rounded-[3px] text-[11px] text-[#6d5234] flex items-center justify-center">
                        還可加入 {room.maxPlayers - room.members.length} 人
                      </div>
                    )}
                  </div>
                </div>

                {/* Friends Invite Panel */}
                <FriendsPanel
                  myUid={playerUid}
                  friends={friends}
                  inRoomCode={room.code}
                  onAddFriend={onAddFriend}
                  onRemoveFriend={onRemoveFriend}
                  onRefreshFriends={onRefreshFriends}
                  onInviteFriend={onInviteFriend}
                  compact
                />
              </div>

              {/* Map Selection, Match Duration & Developer Mode */}
              <div className="space-y-3">
                <MapSelectorGrid
                  selectedMapId={activeMapId}
                  onSelect={handleSelectMap}
                  disabled={!isHost}
                  tone="crimson"
                  compact
                />
                <MatchDurationSelector
                  durationSec={activeMatchDuration}
                  onChange={handleChangeDuration}
                  disabled={!isHost}
                  compact
                />
                <DevModeToggleRow
                  enabled={activeDevMode}
                  onToggle={handleToggleDev}
                  disabled={!isHost}
                />
              </div>

              {/* AI Ghost Configuration Panel */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5a4027]">
                  <span className="font-display font-bold tracking-wider text-[#3e2915]">
                    系統 AI 鬼魂數量{isHost ? `（全場總鬼數至少 ${MIN_TOTAL_GHOSTS} 隻，與惡念缺口 1:1 對應）` : '（由房主調整）'}
                  </span>
                  <div className="flex items-center gap-2">
                    {isHost && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            applyGhostPreset({
                              countA: Math.max(0, 1 - Math.max(0, lobbyPlayerGhosts - 2)),
                              countB: Math.max(0, 1 - Math.max(0, lobbyPlayerGhosts - 1)),
                              countC: Math.max(0, 1 - Math.min(1, lobbyPlayerGhosts)),
                            })
                          }
                          className="px-2 py-0.5 text-[11px] font-semibold rounded-[3px] border bg-[#e9d5ab]/80 border-[#8f6a3c]/55 text-[#3e2915] hover:bg-[#dec38d] cursor-pointer"
                        >
                          3 鬼 / 3 缺口
                        </button>
                        <button
                          type="button"
                          onClick={() => applyGhostPreset({ countA: 2, countB: 2, countC: 1 })}
                          className="px-2 py-0.5 text-[11px] font-semibold rounded-[3px] border bg-[#e9d5ab]/80 border-[#8f6a3c]/55 text-[#3e2915] hover:bg-[#dec38d] cursor-pointer"
                        >
                          5 鬼 / 5 缺口
                        </button>
                      </>
                    )}
                    <span className="font-mono-num font-bold text-[#6f3d16]">
                      總計 {totalGhostsInMatch} 鬼 · {Math.max(MIN_TOTAL_GHOSTS, totalGhostsInMatch)} 缺口
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(['A', 'B', 'C'] as const).map((gType) => {
                    const key = `count${gType}` as keyof GhostConfig;
                    const meta = GHOST_META[gType];
                    const inkAccent = GHOST_INK_ACCENT[gType];
                    return (
                      <div
                        key={gType}
                        className="medieval-card-parchment relative overflow-hidden p-3 rounded-[4px] flex flex-col justify-between gap-2.5"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 top-0 h-[3px] opacity-80"
                          style={{ backgroundColor: inkAccent }}
                        />
                        <div>
                          <div
                            className="font-display text-sm font-bold tracking-wider"
                            style={{ color: inkAccent }}
                          >
                            {meta.name}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#4f3720]">{meta.desc}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[#8b663a]/30">
                          <button
                            type="button"
                            aria-label={`減少${meta.name}數量`}
                            disabled={
                              !isHost ||
                              room.ghostConfig[key] <= 0 ||
                              totalGhostsInMatch <= MIN_TOTAL_GHOSTS
                            }
                            onClick={() => adjustGhost(key, -1)}
                            className="medieval-icon-btn w-8 h-8 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span
                            data-testid={`ghost-count-${gType}`}
                            className="font-mono-num text-base font-bold text-[#2b1c10]"
                          >
                            {room.ghostConfig[key]}
                          </span>
                          <button
                            type="button"
                            aria-label={`增加${meta.name}數量`}
                            disabled={!isHost || room.ghostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                            onClick={() => adjustGhost(key, 1)}
                            className="medieval-icon-btn w-8 h-8 flex items-center justify-center rounded-[4px] disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="medieval-divider" aria-hidden="true" />

              {/* Lobby Actions */}
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="medieval-parchment-btn flex items-center gap-1.5 px-4 py-2.5 text-sm font-display font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                >
                  <BrassCornerClasps size="sm" />
                  <LogOut className="w-4 h-4 text-[#3e2915]" />
                  <span>離開房間</span>
                </button>

                {isHost ? (
                  <button
                    type="button"
                    data-start="true"
                    disabled={lobbyHumans === 0}
                    onClick={onStartMatch}
                    className="medieval-leather-btn flex items-center gap-2 px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] disabled:opacity-45 rounded-[5px] whitespace-nowrap cursor-pointer"
                  >
                    <BrassCornerClasps size="sm" />
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {lobbyHumans === 0
                        ? '至少需 1 名調查員'
                        : `開始 ${Math.max(1, Math.round(activeMatchDuration / 60))} 分鐘尋跡對局`}
                    </span>
                  </button>
                ) : (
                  <div className="text-sm font-display font-semibold text-[#5a4027]">
                    等待房主開始遊戲…
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom flat borderless control hint (hidden on pure cover so artwork breathes) */}
      {mode !== 'title' && (
        <div className="relative z-10 text-xs text-[#d1ba92] hud-text-shadow flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>WASD / 方向鍵 移動</span>
          <span aria-hidden="true">·</span>
          <span>Space 跳躍</span>
          <span aria-hidden="true">·</span>
          <span>R / 右鍵 拍照取殘念</span>
          <span aria-hidden="true">·</span>
          <span>F 消解惡念缺口 / 機關</span>
          <span aria-hidden="true">·</span>
          <span>C / Z 切換靜步</span>
          <span aria-hidden="true">·</span>
          <span>E / 1-3 使用道具（Q 捨棄）</span>
          <span aria-hidden="true">·</span>
          <span>P 暫停</span>
        </div>
      )}

      {/* Full-screen Lantern-Extinguish Blackout Transition Curtain */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-50 bg-[#020306] pointer-events-none"
        style={{
          opacity: blackoutOpacity,
          transition: blackoutTransition,
        }}
      />
    </div>
  );
}
