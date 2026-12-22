import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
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
import { MAX_AI_GHOST_PER_TYPE, MIN_TOTAL_GHOSTS } from '../shared/gameSimulation';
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

export type OverlayScreenMode = 'title' | 'solo_setup' | 'multi_setup' | 'lobby';
export type LanternTransitionPhase = 'idle' | 'snuffing' | 'dark' | 'revealing';

const COVER_BG_URL = '/src/assets/images/cover_corridor_bg_1797756052360.jpg';

const ROLE_OPTIONS: Array<{ role: PlayerRole; label: string; short: string; accent: string }> = [
  { role: 'human', label: '調查員（人）', short: '調查員', accent: '#e5a446' },
  { role: 'ghost_P', label: '異度遊魂（玩家鬼 · 無特殊能力）', short: '異度遊魂', accent: '#cbd5e1' },
];

function getRoleMeta(role: PlayerRole) {
  return ROLE_OPTIONS.find((r) => r.role === role) ?? ROLE_OPTIONS[0];
}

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
  devModeEnabled: boolean;
  onToggleDevMode: (enabled: boolean) => void;
  onQuickSoloStart: (ghostConfig: GhostConfig, mapId: MapId, devModeEnabled: boolean) => void;
  onCreateRoom: (ghostConfig: GhostConfig, mapId: MapId, devModeEnabled: boolean) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onReconnectNow: () => void;
  onUpdateConfig: (cfg: GhostConfig, mapId?: MapId, devModeEnabled?: boolean) => void;
  onSetRole: (role: PlayerRole) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onOpenDossier: () => void;
  deskOverlayMode?: boolean;
  onCloseToDesk?: () => void;
}

function HorrorCornerClasps({ tone = 'amber' }: { tone?: 'amber' | 'crimson' }) {
  const stroke = tone === 'crimson' ? 'rgba(190, 18, 60, 0.55)' : 'rgba(186, 134, 72, 0.52)';
  const rivet = tone === 'crimson' ? '#6b2030' : '#6c4d2e';
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute top-1.5 left-1.5 w-5 h-5"
        fill="none"
      >
        <path d="M1 16V1H16" stroke={stroke} strokeWidth="1.4" />
        <circle cx="5.5" cy="5.5" r="1.4" fill={rivet} />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute top-1.5 right-1.5 w-5 h-5"
        fill="none"
      >
        <path d="M23 16V1H8" stroke={stroke} strokeWidth="1.4" />
        <circle cx="18.5" cy="5.5" r="1.4" fill={rivet} />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute bottom-1.5 left-1.5 w-5 h-5"
        fill="none"
      >
        <path d="M1 8V23H16" stroke={stroke} strokeWidth="1.4" />
        <circle cx="5.5" cy="18.5" r="1.4" fill={rivet} />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5"
        fill="none"
      >
        <path d="M23 8V23H8" stroke={stroke} strokeWidth="1.4" />
        <circle cx="18.5" cy="18.5" r="1.4" fill={rivet} />
      </svg>
    </>
  );
}

const MAP_IDS: MapId[] = ['factory', 'ancient_village'];

function MapSilhouetteSvg({ mapId, active }: { mapId: MapId; active: boolean }) {
  if (mapId === 'ancient_village') {
    return (
      <svg viewBox="0 0 64 44" className="w-12 h-9 shrink-0" fill="none" aria-hidden="true">
        {/* Pale moon */}
        <circle
          cx="50"
          cy="11"
          r="5"
          fill={active ? 'rgba(235, 224, 198, 0.34)' : 'rgba(180, 170, 152, 0.16)'}
        />
        {/* Swept Chinese ancestral hall eaves */}
        <path
          d="M8 22 Q18 19 32 10 Q46 19 56 22 L52 25 H12 Z"
          fill={active ? '#581c28' : '#2a1c20'}
          stroke={active ? '#e5a446' : '#7b685a'}
          strokeWidth="1.2"
        />
        <path
          d="M15 17 Q24 14 32 7 Q40 14 49 17"
          stroke={active ? '#f59e0b' : '#6c5a4e'}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        {/* Pillars & red lanterns */}
        <path
          d="M16 25 V39 M26 25 V39 M38 25 V39 M48 25 V39 M8 39 H56"
          stroke={active ? '#c98236' : '#65564d'}
          strokeWidth="1.4"
        />
        <circle cx="21" cy="29" r="2.2" fill={active ? '#e11d48' : '#7f1d1d'} />
        <circle cx="43" cy="29" r="2.2" fill={active ? '#e11d48' : '#7f1d1d'} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 44" className="w-12 h-9 shrink-0" fill="none" aria-hidden="true">
      {/* Factory sawtooth roof & chimney */}
      <path
        d="M8 39 V18 L20 12 V18 L32 12 V18 L44 12 V39 H8 Z"
        fill={active ? '#231d19' : '#181415'}
        stroke={active ? '#d98c3e' : '#6e6258'}
        strokeWidth="1.2"
      />
      <rect
        x="48"
        y="9"
        width="6"
        height="30"
        fill={active ? '#2b221c' : '#1a1516'}
        stroke={active ? '#c98236' : '#665b52'}
        strokeWidth="1.2"
      />
      {/* Lit industrial windows */}
      <rect x="13" y="24" width="5" height="6" fill={active ? '#e5a446' : '#574a3e'} opacity="0.7" />
      <rect x="24" y="24" width="5" height="6" fill={active ? '#e5a446' : '#574a3e'} opacity="0.55" />
      <rect x="35" y="24" width="5" height="6" fill={active ? '#e5a446' : '#574a3e'} opacity="0.7" />
    </svg>
  );
}

function MapSelectorGrid({
  selectedMapId,
  onSelect,
  disabled = false,
  tone = 'amber',
  compact = false,
}: {
  selectedMapId: MapId;
  onSelect: (id: MapId) => void;
  disabled?: boolean;
  tone?: 'amber' | 'crimson';
  compact?: boolean;
}) {
  const activeBorder = tone === 'crimson' ? 'border-[#e11d48]/75' : 'border-[#d98c3e]/75';
  const activeGlow =
    tone === 'crimson'
      ? 'inset 0 0 22px rgba(190, 18, 60, 0.22), 0 0 0 1px rgba(225, 29, 72, 0.32)'
      : 'inset 0 0 22px rgba(217, 119, 6, 0.2), 0 0 0 1px rgba(229, 164, 70, 0.3)';
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-[#b5a48f]">
        <span className="font-display tracking-wider flex items-center gap-1.5">
          <Compass className="w-3.5 h-3.5 text-[#c98236]" />
          選擇禁地地圖{disabled ? '（由房主切換）' : ''}
        </span>
        <span className="font-mono-num text-[#e5a446]">
          {MAP_CATALOG[selectedMapId].name}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
              className={`relative text-left rounded-[4px] border transition-all duration-200 ${
                compact ? 'p-2.5' : 'p-3.5'
              } ${
                active
                  ? `bg-[#1c1013] ${activeBorder}`
                  : 'bg-[#0b0709]/92 border-[#8a6554]/28 hover:border-[#b58458]/50 hover:bg-[#140d10]'
              } ${disabled ? 'cursor-default opacity-85' : 'cursor-pointer'}`}
              style={active ? { boxShadow: activeGlow } : undefined}
            >
              <div className="flex items-start gap-3">
                <MapSilhouetteSvg mapId={id} active={active} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display font-bold tracking-[0.12em] ${
                        compact ? 'text-sm' : 'text-[15px]'
                      } ${active ? 'text-[#fdf2dc]' : 'text-[#d8cab6]'}`}
                    >
                      {meta.name}
                    </span>
                    {id === 'ancient_village' && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-[#ffe4e6] bg-[#881337] border border-[#e11d48]/55 rounded-[2px]">
                        新地圖
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] font-medium text-[#c98236]">
                    {meta.subtitle}
                  </div>
                  {!compact && (
                    <p className="mt-1 text-[11px] leading-relaxed text-[#9b8d7e]">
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
      className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[4px] border text-left transition-all duration-200 ${
        enabled
          ? 'bg-[#220e14] border-[#e11d48]/65 shadow-[inset_0_0_18px_rgba(190,18,60,0.22)]'
          : 'bg-[#0c080a] border-[#8a6554]/28 hover:border-[#b58458]/48 hover:bg-[#150e11]'
      } ${disabled ? 'cursor-default opacity-80' : 'cursor-pointer'}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-[3px] flex items-center justify-center border shrink-0 ${
            enabled
              ? 'bg-[#4c1020] border-[#fb7185]/55 text-[#fecdd3]'
              : 'bg-[#170f11] border-[#8a6554]/30 text-[#a59284]'
          }`}
        >
          <Wrench className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-xs sm:text-sm font-bold tracking-[0.12em] text-[#f3e7d4]">
              開發者模式
            </span>
            <span
              className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded-[2px] border ${
                enabled
                  ? 'bg-[#881337]/75 border-[#fb7185]/50 text-[#ffe4e6]'
                  : 'bg-[#171012] border-[#786258]/30 text-[#9c8c80]'
              }`}
            >
              {enabled ? '已啟用' : '未啟用'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[#9b8c7f] truncate">
            無敵 · 3D 飛行 · 無限道具 · 極速 · 凍結鬼魂（局內按 F9 切換面板）
          </p>
        </div>
      </div>

      {/* Crisp mechanical toggle */}
      <span
        aria-hidden="true"
        className={`relative w-10 h-5 rounded-[3px] border transition-colors shrink-0 ${
          enabled
            ? 'bg-[#9f1239] border-[#fb7185]/60'
            : 'bg-[#1a1315] border-[#786258]/40'
        }`}
      >
        <span
          className={`absolute top-0.5 w-3.5 h-3.5 rounded-[2px] transition-transform duration-200 ${
            enabled ? 'translate-x-5 bg-[#ffe4e6]' : 'translate-x-0.5 bg-[#8a7c72]'
          }`}
        />
      </span>
    </button>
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
      onUpdateConfig(room.ghostConfig, nextMap, room.devModeEnabled);
    }
  };

  const handleToggleDev = (nextDev: boolean) => {
    onToggleDevMode(nextDev);
    if (mode === 'lobby' && room && isHost) {
      onUpdateConfig(room.ghostConfig, room.mapId, nextDev);
    }
  };

  const applyGhostPreset = (preset: GhostConfig) => {
    if (mode === 'lobby' && room) {
      if (!isHost) return;
      onUpdateConfig(preset, room.mapId, room.devModeEnabled);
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
      onUpdateConfig(next, room.mapId, room.devModeEnabled);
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

        {/* === 2. DEDICATED SOLO SIMULATION SETUP PAGE (EERIE HORROR RITUAL CHAMBER) === */}
        {mode === 'solo_setup' && (
          <div className="relative mx-auto my-auto w-full max-w-[min(94vw,700px)] pointer-events-auto p-5 sm:p-7 horror-chamber-panel rounded-[4px] space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto">
            <HorrorCornerClasps tone="amber" />

            <div className="relative flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-[4px] bg-[#160d09] border border-[#9c6c30]/45 shadow-inner flex items-center justify-center shrink-0">
                  <SoloLanternIcon className="w-7 h-7 drop-shadow-[0_0_8px_rgba(245,158,11,0.35)]" />
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-[0.18em] text-[#f2e7d3]">
                    {deskOverlayMode ? '初步還原' : '單人模擬'}
                  </h1>
                  <p className="text-xs text-[#9c8e7c] mt-0.5 tracking-wide">
                    單人模擬 · 孤燈入廊，本機離線演練並自由調遣煞靈數量
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenDossier}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#e5c89b] hover:text-[#fff5e4] bg-[#19110e] hover:bg-[#2a1b14] border border-[#9c6c30]/40 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#e5a446]" />
                  回顧舊檔
                </button>
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() =>
                    deskOverlayMode && onCloseToDesk
                      ? onCloseToDesk()
                      : onNavigateWithLantern('title')
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#d4c4ae] hover:text-[#fff5e4] bg-[#170f10] hover:bg-[#261618] border border-[#8c644c]/35 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {deskOverlayMode ? '返回書桌' : '返回封面'}
                </button>
              </div>
            </div>

            <div className="horror-blood-rule" aria-hidden="true" />

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#310d14] border border-[#be123c]/60 rounded-[3px]"
              >
                {errorMsg}
              </div>
            )}

            <div>
              <label
                htmlFor="solo-name-input"
                className="block font-display text-xs font-semibold tracking-[0.12em] text-[#c4b299] mb-1.5"
              >
                探險者名稱
              </label>
              <input
                id="solo-name-input"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="輸入你的稱號"
                className="w-full px-3.5 py-2.5 text-sm horror-ink-well text-[#f3e8d6] placeholder:text-[#6f645c] rounded-[3px] focus:border-[#c98236] outline-none"
              />
            </div>

            <MapSelectorGrid
              selectedMapId={selectedMapId}
              onSelect={handleSelectMap}
              tone="amber"
            />

            <DevModeToggleRow enabled={devModeEnabled} onToggle={handleToggleDev} />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#b5a48f]">
                <span className="font-display tracking-wider">
                  鎮廊煞靈編制（總計至少 {MIN_TOTAL_GHOSTS} 隻，與惡念缺口 1:1 對應）
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => applyGhostPreset({ countA: 1, countB: 1, countC: 1 })}
                    className={`px-2 py-0.5 text-[11px] rounded-[2px] border cursor-pointer ${
                      totalAiGhosts === 3
                        ? 'bg-[#3b1c0e] border-[#e5a446]/65 text-[#fef3c7]'
                        : 'bg-[#140d0e] border-[#8a6554]/30 text-[#b5a48f] hover:text-[#f5ebd9]'
                    }`}
                  >
                    3 鬼 / 3 缺口
                  </button>
                  <button
                    type="button"
                    onClick={() => applyGhostPreset({ countA: 2, countB: 2, countC: 1 })}
                    className={`px-2 py-0.5 text-[11px] rounded-[2px] border cursor-pointer ${
                      totalAiGhosts === 5
                        ? 'bg-[#3b1c0e] border-[#e5a446]/65 text-[#fef3c7]'
                        : 'bg-[#140d0e] border-[#8a6554]/30 text-[#b5a48f] hover:text-[#f5ebd9]'
                    }`}
                  >
                    5 鬼 / 5 缺口
                  </button>
                  <span className="font-mono-num text-[#e5a446] font-semibold">
                    {totalAiGhosts} 鬼 · {totalAiGhosts} 缺口
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['A', 'B', 'C'] as const).map((gType) => {
                  const key = `count${gType}` as keyof GhostConfig;
                  const meta = GHOST_META[gType];
                  return (
                    <div
                      key={gType}
                      className="relative overflow-hidden p-3.5 horror-ink-well rounded-[4px] flex flex-col justify-between gap-3"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] opacity-65"
                        style={{ backgroundColor: meta.accent }}
                      />
                      <div>
                        <div
                          className="font-display text-sm font-bold tracking-wider"
                          style={{ color: meta.accent }}
                        >
                          {meta.name}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#9e9080]">{meta.desc}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2.5 border-t border-[#8a6554]/20">
                        <button
                          type="button"
                          aria-label={`減少${meta.name}`}
                          onClick={() => adjustGhost(key, -1)}
                          disabled={localGhostConfig[key] <= 0 || totalAiGhosts <= MIN_TOTAL_GHOSTS}
                          className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#1a1112] text-[#ede2cf] border border-[#8a6554]/30 hover:bg-[#2c1a1c] hover:border-[#c98236]/55 disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          data-testid={`solo-ghost-${gType}`}
                          className="font-mono-num text-lg font-bold text-[#f5ebda]"
                        >
                          {localGhostConfig[key]}
                        </span>
                        <button
                          type="button"
                          aria-label={`增加${meta.name}`}
                          onClick={() => adjustGhost(key, 1)}
                          disabled={localGhostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                          className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#1a1112] text-[#ede2cf] border border-[#8a6554]/30 hover:bg-[#2c1a1c] hover:border-[#c98236]/55 disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-start="true"
              onClick={() => onQuickSoloStart(localGhostConfig, selectedMapId, devModeEnabled)}
              className="w-full flex items-center justify-center gap-2.5 px-5 py-3.5 font-display text-base font-bold tracking-[0.2em] text-[#fff6e6] rounded-[3px] transition-all duration-200 whitespace-nowrap cursor-pointer hover:brightness-110 active:translate-y-px"
              style={{
                background: 'linear-gradient(180deg, #9a4a18 0%, #632410 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(251, 191, 36, 0.42), 0 10px 26px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(217, 119, 6, 0.5)',
              }}
            >
              <Play className="w-4 h-4 fill-current" />
              開始單人模擬
            </button>
          </div>
        )}

        {/* === 3. DEDICATED MULTIPLAYER SETUP PAGE (CRIMSON FUNERAL CHAMBER + UID REGISTRY) === */}
        {mode === 'multi_setup' && (
          <div className="relative mx-auto my-auto w-full max-w-[min(94vw,920px)] pointer-events-auto p-5 sm:p-7 horror-chamber-panel-crimson rounded-[4px] space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto">
            <HorrorCornerClasps tone="crimson" />

            <div className="relative flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-[4px] bg-[#1a0b10] border border-[#be123c]/45 shadow-inner flex items-center justify-center shrink-0">
                  <MultiMasksIcon className="w-7 h-7 drop-shadow-[0_0_8px_rgba(225,29,72,0.4)]" />
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-[0.18em] text-[#f5e7e4]">
                    {deskOverlayMode ? '線索拼湊' : '多人模擬'}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#9c8c88]">
                    <span>多人模擬</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[#d8c4bc]">{connLabel}</span>
                    {connectionStatus !== 'connected' && (
                      <button
                        type="button"
                        onClick={onReconnectNow}
                        className="px-2 py-0.5 text-[11px] font-semibold bg-[#7c2d12]/45 hover:bg-[#9a3412]/65 text-[#fdba74] border border-[#d97706]/45 rounded-[3px] cursor-pointer"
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
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#e5c89b] hover:text-[#fff5e4] bg-[#191012] hover:bg-[#2a171b] border border-[#9c6c30]/40 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#e5a446]" />
                  回顧舊檔
                </button>
                <button
                  type="button"
                  disabled={isTransitioning}
                  onClick={() =>
                    deskOverlayMode && onCloseToDesk
                      ? onCloseToDesk()
                      : onNavigateWithLantern('title')
                  }
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#d4c4ae] hover:text-[#fff5e4] bg-[#170f10] hover:bg-[#281519] border border-[#9a5c65]/35 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {deskOverlayMode ? '返回書桌' : '返回封面'}
                </button>
              </div>
            </div>

            <div className="horror-blood-rule" aria-hidden="true" />

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#310d14] border border-[#be123c]/60 rounded-[3px]"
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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Left column: Room creation / join / public rooms */}
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="multi-name-input"
                    className="block font-display text-xs font-semibold tracking-[0.12em] text-[#c7b3a8] mb-1.5"
                  >
                    玩家暱稱
                  </label>
                  <input
                    id="multi-name-input"
                    type="text"
                    maxLength={14}
                    value={playerName}
                    onChange={(e) => onChangeName(e.target.value)}
                    placeholder="輸入你的稱號"
                    className="w-full px-3.5 py-2.5 text-sm horror-ink-well text-[#f3e8d6] placeholder:text-[#6f645c] rounded-[3px] focus:border-[#be123c] outline-none"
                  />
                </div>

                <MapSelectorGrid
                  selectedMapId={selectedMapId}
                  onSelect={handleSelectMap}
                  tone="crimson"
                  compact
                />

                <DevModeToggleRow enabled={devModeEnabled} onToggle={handleToggleDev} />

                <button
                  type="button"
                  onClick={() => onCreateRoom(localGhostConfig, selectedMapId, devModeEnabled)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 font-display text-sm font-bold tracking-[0.14em] text-[#fff1f2] rounded-[3px] transition-all duration-200 whitespace-nowrap cursor-pointer hover:brightness-110 active:translate-y-px"
                  style={{
                    background: 'linear-gradient(180deg, #93162f 0%, #590c1c 100%)',
                    boxShadow:
                      'inset 0 1px 0 rgba(251, 113, 133, 0.36), 0 10px 24px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(190, 18, 60, 0.55)',
                  }}
                >
                  <Users className="w-4 h-4" />
                  建立多人房間（上限 16 人）
                </button>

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
                    className="flex-1 px-3.5 py-2 text-sm font-mono-num uppercase tracking-wider horror-ink-well text-[#f3e8d6] placeholder:text-[#6f645c] rounded-[3px] focus:border-[#be123c] outline-none"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#f3e8d6] bg-[#1f1215] hover:bg-[#311a1f] border border-[#9a5c65]/38 rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DoorOpen className="w-4 h-4 text-[#fb7185]" />
                    加入
                  </button>
                </form>

                <div className="pt-3 border-t border-[#8a585c]/24 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#a5928b]">
                    <span className="font-display tracking-wider text-[#d4beb4]">線上公開房間</span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="flex items-center gap-1 text-[#cbb6a6] hover:text-[#fff1f2] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      重新整理
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <p className="text-xs text-[#80736d] leading-relaxed">
                      目前尚無等待中的房間，建立房間後即可透過好友 UID 或邀請連結召集同伴。
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {publicRooms.map((r) => (
                        <div
                          key={r.code}
                          className="flex items-center justify-between gap-2 px-3 py-2 horror-ink-well rounded-[3px] text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono-num font-bold text-[#e5a446] mr-2">
                              {r.code}
                            </span>
                            <span className="text-[#f0e4d4]">{r.hostName}</span>
                            <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded-[2px] bg-[#1e1114] border border-[#8a5d58]/35 text-[#d7c0b0]">
                              {MAP_CATALOG[r.mapId]?.name ?? '廢棄工廠'}
                            </span>
                            <span className="text-[#8e8078] ml-2 font-mono-num">
                              {r.playerCount}/{r.maxPlayers} 人
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={r.phase === 'playing' || r.playerCount >= r.maxPlayers}
                            onClick={() => onJoinRoom(r.code)}
                            className="px-2.5 py-1 font-medium text-[#fff1f2] bg-[#5c1623] hover:bg-[#7d1c2f] border border-[#be123c]/45 rounded-[3px] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {r.phase === 'playing' ? '進行中' : '加入'}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Right column: UID Friends Panel */}
              <div className="space-y-3">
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

        {/* === 4. MULTIPLAYER ROOM LOBBY (HAUNTED ASSEMBLY HALL — 16 PLAYERS, ROLES, INVITE) === */}
        {mode === 'lobby' && room && (
          <div className="relative mx-auto my-auto w-full max-w-[min(94vw,950px)] pointer-events-auto p-5 sm:p-7 horror-chamber-panel-crimson rounded-[4px] space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto">
            <HorrorCornerClasps tone="crimson" />

            <div className="relative flex flex-wrap items-start justify-between gap-4 pb-4">
              <div>
                <div className="text-xs text-[#a59088] tracking-wider">
                  尋跡異度 · 多人模擬等待室 · 上限 {room.maxPlayers} 人
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold tracking-[0.14em] text-[#f5e7e4]">
                  房間代碼{' '}
                  <span className="font-mono-num text-[#e5a446] tracking-widest">{room.code}</span>
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(room.code, 'code')}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#efe3d2] bg-[#1a1013] hover:bg-[#2a171c] border border-[#9a5c65]/35 rounded-[3px] whitespace-nowrap cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5 text-[#86efac]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedType === 'code' ? '已複製代碼' : '複製代碼'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
                    handleCopy(url, 'link');
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#efe3d2] bg-[#1a1013] hover:bg-[#2a171c] border border-[#9a5c65]/35 rounded-[3px] whitespace-nowrap cursor-pointer"
                >
                  {copiedType === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-[#86efac]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedType === 'link' ? '已複製邀請連結' : '邀請連結'}
                </button>
              </div>
            </div>

            <div className="horror-blood-rule" aria-hidden="true" />

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#310d14] border border-[#be123c]/60 rounded-[3px]"
              >
                {errorMsg}
              </div>
            )}

            {/* Local Player Role Selector */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#b5a398]">
                <span className="font-display tracking-wider">
                  選擇你的身份（鬼不必強求玩家擔任，可全部交由系統 AI）
                </span>
                <span className="font-mono-num text-[#d8c4b8]">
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
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-[3px] border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#211116] text-[#f5efe2]'
                          : 'bg-[#0b0709] text-[#9b8c82] border-[#8a5d58]/26 hover:text-[#f5efe2] hover:bg-[#170e11]'
                      }`}
                      style={
                        active
                          ? {
                              borderColor: opt.accent,
                              color: opt.accent,
                              boxShadow: `inset 0 0 18px ${opt.accent}22`,
                            }
                          : undefined
                      }
                    >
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
              <p className="text-[11px] text-[#9b8c82]">
                玩家扮演鬼魂時將使用獨立第四種「異度遊魂」：無任何特殊能力、看不到惡念缺口，以標準移速追捕並可被調查員拍照一次。
              </p>
            </div>

            {/* Roster + Friends Invite Side by Side on Desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
              {/* Player Roster */}
              <div>
                <div className="flex items-center justify-between text-xs text-[#b5a398] mb-2">
                  <span className="font-display tracking-wider">房間成員</span>
                  <span className="font-mono-num">
                    {room.members.length} / {room.maxPlayers} 人
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                  {room.members.map((member) => {
                    const color = PLAYER_COLORS[member.colorIndex % PLAYER_COLORS.length];
                    const rMeta = getRoleMeta(member.role);
                    return (
                      <div
                        key={member.id}
                        className="px-3 py-2 horror-ink-well rounded-[3px]"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-[#f3e8d6] truncate">
                            {member.name}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px]">
                          <span style={{ color: rMeta.accent }}>{rMeta.short}</span>
                          <span className="text-[#8e8076]">
                            {member.isHost ? '房主' : member.id === playerId ? '你' : ''}
                            {!member.connected ? ' 斷線' : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {room.members.length < room.maxPlayers && (
                    <div className="px-3 py-3 bg-[#0a0608]/65 border border-dashed border-[#8a5d58]/24 rounded-[3px] text-[11px] text-[#756860] flex items-center justify-center">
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

            {/* Map Selection & Developer Mode */}
            <div className="space-y-3">
              <MapSelectorGrid
                selectedMapId={activeMapId}
                onSelect={handleSelectMap}
                disabled={!isHost}
                tone="crimson"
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
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#b5a398]">
                <span className="font-display tracking-wider">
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
                        className="px-2 py-0.5 text-[11px] rounded-[2px] border bg-[#160d10] border-[#9a5c65]/35 text-[#d4beb4] hover:text-white cursor-pointer"
                      >
                        3 鬼 / 3 缺口
                      </button>
                      <button
                        type="button"
                        onClick={() => applyGhostPreset({ countA: 2, countB: 2, countC: 1 })}
                        className="px-2 py-0.5 text-[11px] rounded-[2px] border bg-[#160d10] border-[#9a5c65]/35 text-[#d4beb4] hover:text-white cursor-pointer"
                      >
                        5 鬼 / 5 缺口
                      </button>
                    </>
                  )}
                  <span className="font-mono-num text-[#e5a446]">
                    總計 {totalGhostsInMatch} 鬼 · {Math.max(MIN_TOTAL_GHOSTS, totalGhostsInMatch)} 缺口
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['A', 'B', 'C'] as const).map((gType) => {
                  const key = `count${gType}` as keyof GhostConfig;
                  const meta = GHOST_META[gType];
                  return (
                    <div
                      key={gType}
                      className="relative overflow-hidden p-3 horror-ink-well rounded-[4px] flex flex-col justify-between gap-2.5"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 top-0 h-[2px] opacity-65"
                        style={{ backgroundColor: meta.accent }}
                      />
                      <div>
                        <div
                          className="font-display text-sm font-bold tracking-wider"
                          style={{ color: meta.accent }}
                        >
                          {meta.name}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#9e9080]">{meta.desc}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#8a5d58]/20">
                        <button
                          type="button"
                          aria-label={`減少${meta.name}數量`}
                          disabled={
                            !isHost ||
                            room.ghostConfig[key] <= 0 ||
                            totalGhostsInMatch <= MIN_TOTAL_GHOSTS
                          }
                          onClick={() => adjustGhost(key, -1)}
                          className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#1a1113] text-[#ede2cf] border border-[#8a5d58]/30 hover:bg-[#2d181c] disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          data-testid={`ghost-count-${gType}`}
                          className="font-mono-num text-base font-bold text-[#f5ebda]"
                        >
                          {room.ghostConfig[key]}
                        </span>
                        <button
                          type="button"
                          aria-label={`增加${meta.name}數量`}
                          disabled={!isHost || room.ghostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                          onClick={() => adjustGhost(key, 1)}
                          className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#1a1113] text-[#ede2cf] border border-[#8a5d58]/30 hover:bg-[#2d181c] disabled:opacity-30 cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Lobby Actions */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#8a585c]/26">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#cbb9ab] hover:text-[#fff1f2] bg-[#1a1013] hover:bg-[#2a171c] border border-[#9a5c65]/32 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                離開房間
              </button>

              {isHost ? (
                <button
                  type="button"
                  data-start="true"
                  disabled={lobbyHumans === 0}
                  onClick={onStartMatch}
                  className="flex items-center gap-2 px-6 py-2.5 font-display text-sm font-bold tracking-[0.14em] text-[#fff1f2] disabled:opacity-40 rounded-[3px] transition-all duration-200 whitespace-nowrap cursor-pointer hover:brightness-110"
                  style={{
                    background: 'linear-gradient(180deg, #93162f 0%, #590c1c 100%)',
                    boxShadow:
                      'inset 0 1px 0 rgba(251, 113, 133, 0.36), 0 8px 22px rgba(0, 0, 0, 0.58), 0 0 0 1px rgba(190, 18, 60, 0.55)',
                  }}
                >
                  <Play className="w-4 h-4 fill-current" />
                  {lobbyHumans === 0 ? '至少需 1 名調查員' : '開始 5 分鐘尋跡對局'}
                </button>
              ) : (
                <div className="text-sm text-[#c7b5a8]">等待房主開始遊戲…</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom flat borderless control hint (hidden on pure cover so artwork breathes) */}
      {mode !== 'title' && (
        <div className="relative z-10 text-xs text-[#9c8c80] hud-text-shadow flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>WASD / 方向鍵 移動</span>
          <span aria-hidden="true">·</span>
          <span>Space 跳躍</span>
          <span aria-hidden="true">·</span>
          <span>R / 右鍵 拍照取殘念</span>
          <span aria-hidden="true">·</span>
          <span>F 消解惡念缺口 / 機關</span>
          <span aria-hidden="true">·</span>
          <span>C / Z 潛行</span>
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
