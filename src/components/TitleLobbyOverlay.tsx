import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  DoorOpen,
  Ghost,
  LogOut,
  Minus,
  Play,
  Plus,
  RefreshCw,
  User,
  Users,
} from 'lucide-react';
import { MAX_AI_GHOST_PER_TYPE } from '../shared/gameSimulation';
import type {
  FriendStatusInfo,
  GhostConfig,
  PlayerRole,
  RoomInfo,
  RoomSummary,
} from '../shared/types';
import type { NetConnectionStatus } from '../game/netClient';
import { PLAYER_COLORS } from '../game/models';
import { FriendsPanel } from './FriendsPanel';
import { GHOST_META, MultiMasksIcon, SoloLanternIcon, TitleEmblemSvg } from './ItemIcons';

export type OverlayScreenMode = 'title' | 'solo_setup' | 'multi_setup' | 'lobby';
export type LanternTransitionPhase = 'idle' | 'snuffing' | 'dark' | 'revealing';

const COVER_BG_URL = '/src/assets/images/cover_corridor_bg_1797756052360.jpg';

const ROLE_OPTIONS: Array<{ role: PlayerRole; label: string; short: string; accent: string }> = [
  { role: 'human', label: '倖存者（人）', short: '倖存者', accent: '#e5a446' },
  { role: 'ghost_A', label: '鬼 A · 聽音鬼', short: '聽音鬼', accent: '#a78bfa' },
  { role: 'ghost_B', label: '鬼 B · 凝視鬼', short: '凝視鬼', accent: '#f43f5e' },
  { role: 'ghost_C', label: '鬼 C · 穿牆狂暴鬼', short: '狂暴鬼', accent: '#2dd4bf' },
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
  onQuickSoloStart: (ghostConfig: GhostConfig) => void;
  onCreateRoom: (ghostConfig: GhostConfig) => void;
  onJoinRoom: (code: string) => void;
  onRefreshRooms: () => void;
  onReconnectNow: () => void;
  onUpdateConfig: (cfg: GhostConfig) => void;
  onSetRole: (role: PlayerRole) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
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
  onQuickSoloStart,
  onCreateRoom,
  onJoinRoom,
  onRefreshRooms,
  onReconnectNow,
  onUpdateConfig,
  onSetRole,
  onStartMatch,
  onLeaveRoom,
}: TitleLobbyOverlayProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [coverImgFailed, setCoverImgFailed] = useState(false);
  const [localGhostConfig, setLocalGhostConfig] = useState<GhostConfig>({
    countA: 1,
    countB: 1,
    countC: 1,
  });

  const activeConfig = mode === 'lobby' && room ? room.ghostConfig : localGhostConfig;
  const isHost = mode === 'lobby' && room ? room.hostId === playerId : true;
  const totalAiGhosts = activeConfig.countA + activeConfig.countB + activeConfig.countC;

  const lobbyHumans = room ? room.members.filter((m) => m.role === 'human').length : 0;
  const lobbyPlayerGhosts = room ? room.members.filter((m) => m.role !== 'human').length : 0;
  const myMember = room?.members.find((m) => m.id === playerId) ?? null;
  const isTransitioning = lanternPhase !== 'idle';

  const adjustGhost = (key: keyof GhostConfig, delta: number) => {
    const allowZero = mode === 'lobby' && lobbyPlayerGhosts > 0;
    const next: GhostConfig = {
      ...activeConfig,
      [key]: Math.max(0, Math.min(MAX_AI_GHOST_PER_TYPE, activeConfig[key] + delta)),
    };
    const nextTotal = next.countA + next.countB + next.countC;
    if (!allowZero && nextTotal < 1) return;
    if (mode === 'lobby' && room) {
      onUpdateConfig(next);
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
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Full-bleed Game Cover Artwork on Title Cover (with dynamic right-side hanging lantern overlay) */}
      {mode === 'title' && (
        <div className="fixed inset-0 pointer-events-none bg-[#0b0f16] overflow-hidden">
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
                'linear-gradient(90deg, rgba(8, 11, 18, 0.93) 0%, rgba(8, 11, 18, 0.72) 40%, rgba(8, 11, 18, 0.18) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8, 11, 18, 0.42) 0%, transparent 28%, transparent 72%, rgba(8, 11, 18, 0.85) 100%)',
            }}
          />
        </div>
      )}

      {/* Atmospheric scrim on dedicated setup pages and lobby */}
      {mode !== 'title' && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              mode === 'lobby'
                ? 'linear-gradient(90deg, rgba(9, 13, 20, 0.89) 0%, rgba(9, 13, 20, 0.68) 54%, rgba(9, 13, 20, 0.22) 100%)'
                : 'linear-gradient(135deg, rgba(7, 10, 16, 0.94) 0%, rgba(10, 14, 22, 0.82) 55%, rgba(9, 12, 20, 0.62) 100%)',
          }}
        />
      )}

      {/* Main Content */}
      <div
        className={`relative z-10 flex-1 flex overflow-y-auto py-2 ${
          mode === 'title' ? 'items-center justify-start' : 'items-center justify-center'
        }`}
      >
        {/* === 1. CLEAN ATMOSPHERIC GAME COVER === */}
        {mode === 'title' && (
          <div className="w-full max-w-[490px] pointer-events-auto space-y-9 sm:pl-4">
            <TitleEmblemSvg />

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#3b121b] border border-[#e05263]/60 rounded-lg"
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

            {/* Two Weathered Ritual Horror Mode Plaques (no subtext descriptions) */}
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
                {/* Left vertical blood-amber talisman bar */}
                <span
                  aria-hidden="true"
                  className="relative z-10 w-1 h-10 shrink-0 transition-all duration-300 group-hover:h-12"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(229, 164, 70, 0.15) 0%, #d97706 48%, rgba(127, 29, 29, 0.7) 100%)',
                  }}
                />
                <div className="relative z-10 w-12 h-12 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <SoloLanternIcon className="w-10 h-10 drop-shadow-[0_0_10px_rgba(245,158,11,0.45)]" />
                </div>
                <span
                  className="relative z-10 text-[28px] leading-none tracking-[0.22em] text-[#efe3cd] group-hover:text-[#ffd894] transition-colors"
                  style={{
                    fontFamily: "'Ma Shan Zheng', 'Noto Serif TC', serif",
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
                {/* Left vertical crimson talisman bar */}
                <span
                  aria-hidden="true"
                  className="relative z-10 w-1 h-10 shrink-0 transition-all duration-300 group-hover:h-12"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(244, 63, 94, 0.15) 0%, #be123c 50%, rgba(69, 10, 10, 0.85) 100%)',
                  }}
                />
                <div className="relative z-10 w-12 h-12 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                  <MultiMasksIcon className="w-10 h-10 drop-shadow-[0_0_10px_rgba(225,29,72,0.42)]" />
                </div>
                <span
                  className="relative z-10 text-[28px] leading-none tracking-[0.22em] text-[#f0e0dd] group-hover:text-[#fecdd3] transition-colors"
                  style={{
                    fontFamily: "'Ma Shan Zheng', 'Noto Serif TC', serif",
                    textShadow: '0 2px 10px rgba(0, 0, 0, 0.94), 0 0 18px rgba(159, 18, 57, 0.38)',
                  }}
                >
                  多人模擬
                </span>
              </button>
            </div>
          </div>
        )}

        {/* === 2. DEDICATED SOLO SIMULATION SETUP PAGE === */}
        {mode === 'solo_setup' && (
          <div className="mx-auto my-auto w-full max-w-[min(94vw,680px)] pointer-events-auto p-4 sm:p-7 bg-[#0d121b]/92 border border-[#e5a446]/28 rounded-xl space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.68)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6c6ae]/15 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#1d170f] border border-[#e5a446]/35 flex items-center justify-center shrink-0">
                  <SoloLanternIcon className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-wider text-[#f5efe2]">
                    單人模擬
                  </h1>
                  <p className="text-xs text-[#a59b87] mt-0.5">
                    本機離線演練，不連線伺服器，可自由調整鬼魂數量
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => onNavigateWithLantern('title')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d8ccb4] hover:text-white bg-[#171f2d] hover:bg-[#222d40] border border-[#d6c6ae]/18 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回封面
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2 text-sm text-[#fecdd3] bg-[#3b121b] border border-[#e05263]/60 rounded-lg"
              >
                {errorMsg}
              </div>
            )}

            <div>
              <label htmlFor="solo-name-input" className="block text-xs text-[#b8ae99] mb-1.5">
                探險者名稱
              </label>
              <input
                id="solo-name-input"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => onChangeName(e.target.value)}
                placeholder="輸入你的稱號"
                className="w-full px-3.5 py-2.5 text-sm bg-[#090d14] text-[#f5efe2] border border-[#d6c6ae]/25 rounded-lg focus:border-[#e5a446] outline-none"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#b8ae99]">
                <span>調整三種系統鬼魂數量（每種 0–{MAX_AI_GHOST_PER_TYPE} 隻）</span>
                <span className="font-mono-num text-[#e5a446] font-semibold">
                  共 {totalAiGhosts} 隻鬼魂
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(['A', 'B', 'C'] as const).map((gType) => {
                  const key = `count${gType}` as keyof GhostConfig;
                  const meta = GHOST_META[gType];
                  return (
                    <div
                      key={gType}
                      className="p-3.5 bg-[#090d14] border border-[#d6c6ae]/18 rounded-lg flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-bold" style={{ color: meta.accent }}>
                          {meta.name}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#a59b87]">{meta.desc}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#d6c6ae]/10">
                        <button
                          type="button"
                          aria-label={`減少${meta.name}`}
                          onClick={() => adjustGhost(key, -1)}
                          disabled={localGhostConfig[key] <= 0 || totalAiGhosts <= 1}
                          className="w-8 h-8 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#243146] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          data-testid={`solo-ghost-${gType}`}
                          className="font-mono-num text-lg font-bold text-[#f5efe2]"
                        >
                          {localGhostConfig[key]}
                        </span>
                        <button
                          type="button"
                          aria-label={`增加${meta.name}`}
                          onClick={() => adjustGhost(key, 1)}
                          disabled={localGhostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                          className="w-8 h-8 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#243146] disabled:opacity-35 cursor-pointer"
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
              onClick={() => onQuickSoloStart(localGhostConfig)}
              className="w-full flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              開始單人模擬
            </button>
          </div>
        )}

        {/* === 3. DEDICATED MULTIPLAYER SETUP PAGE (WITH UID FRIENDS PANEL) === */}
        {mode === 'multi_setup' && (
          <div className="mx-auto my-auto w-full max-w-[min(94vw,900px)] pointer-events-auto p-4 sm:p-6 bg-[#0d121b]/92 border border-[#d6c6ae]/24 rounded-xl space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.68)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#d6c6ae]/15 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-[#201218] border border-[#f43f5e]/35 flex items-center justify-center shrink-0">
                  <MultiMasksIcon className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-wider text-[#f5efe2]">
                    多人模擬
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 mt-0.5 text-xs text-[#a59b87]">
                    <span className="font-mono-num text-[#d8ccb8]">{connLabel}</span>
                    {connectionStatus !== 'connected' && (
                      <button
                        type="button"
                        onClick={onReconnectNow}
                        className="px-2 py-0.5 text-[11px] font-semibold bg-[#e5a446]/20 hover:bg-[#e5a446]/35 text-[#fbbf24] border border-[#e5a446]/45 rounded cursor-pointer"
                      >
                        立即重連
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={isTransitioning}
                onClick={() => onNavigateWithLantern('title')}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#d8ccb4] hover:text-white bg-[#171f2d] hover:bg-[#222d40] border border-[#d6c6ae]/18 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                返回封面
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm text-[#fecdd3] bg-[#3b121b] border border-[#e05263]/60 rounded-lg"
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
                  <label htmlFor="multi-name-input" className="block text-xs text-[#b8ae99] mb-1.5">
                    玩家暱稱
                  </label>
                  <input
                    id="multi-name-input"
                    type="text"
                    maxLength={14}
                    value={playerName}
                    onChange={(e) => onChangeName(e.target.value)}
                    placeholder="輸入你的稱號"
                    className="w-full px-3.5 py-2 text-sm bg-[#090d14] text-[#f5efe2] border border-[#d6c6ae]/25 rounded-lg focus:border-[#60a5fa] outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onCreateRoom(localGhostConfig)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#091220] bg-[#60a5fa] hover:bg-[#7cb8fc] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
                    className="flex-1 px-3.5 py-2 text-sm font-mono-num uppercase tracking-wider bg-[#090d14] text-[#f5efe2] border border-[#d6c6ae]/25 rounded-lg focus:border-[#60a5fa] outline-none"
                  />
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#f5efe2] bg-[#1f2b3d] hover:bg-[#2a3a52] border border-[#d6c6ae]/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DoorOpen className="w-4 h-4" />
                    加入
                  </button>
                </form>

                <div className="pt-2 border-t border-[#d6c6ae]/12 space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#a59b87]">
                    <span>線上公開房間</span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="flex items-center gap-1 text-[#d6c6ae] hover:text-white cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      重新整理
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <p className="text-xs text-[#7c7465]">
                      目前尚無等待中的房間，建立房間後即可透過好友 UID 或邀請連結召集同伴。
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {publicRooms.map((r) => (
                        <div
                          key={r.code}
                          className="flex items-center justify-between gap-2 px-3 py-2 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono-num font-bold text-[#e5a446] mr-2">
                              {r.code}
                            </span>
                            <span className="text-[#ebe5d9]">{r.hostName}</span>
                            <span className="text-[#8d8575] ml-2 font-mono-num">
                              {r.playerCount}/{r.maxPlayers} 人
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={r.phase === 'playing' || r.playerCount >= r.maxPlayers}
                            onClick={() => onJoinRoom(r.code)}
                            className="px-2.5 py-1 font-medium text-[#f5efe2] bg-[#223045] hover:bg-[#2e405c] rounded disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* === 4. MULTIPLAYER ROOM LOBBY (16 players, Role Selection, Friend Invite) === */}
        {mode === 'lobby' && room && (
          <div className="mx-auto my-auto w-full max-w-[min(94vw,940px)] pointer-events-auto p-4 sm:p-6 bg-[#0e141e]/94 border border-[#d6c6ae]/24 rounded-xl space-y-5 max-h-[calc(100dvh-5.5rem)] overflow-y-auto shadow-[0_24px_60px_rgba(0,0,0,0.68)]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d6c6ae]/15 pb-4">
              <div>
                <div className="text-xs text-[#a59b87]">
                  尋跡異度 · 多人模擬等待室 · 上限 {room.maxPlayers} 人
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#f5efe2]">
                  房間代碼{' '}
                  <span className="font-mono-num text-[#e5a446] tracking-widest">{room.code}</span>
                </h1>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(room.code, 'code')}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ebe5d9] bg-[#1a2434] hover:bg-[#25334a] border border-[#d6c6ae]/20 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <Check className="w-3.5 h-3.5 text-[#4ade80]" />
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
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ebe5d9] bg-[#1a2434] hover:bg-[#25334a] border border-[#d6c6ae]/20 rounded-lg whitespace-nowrap cursor-pointer"
                >
                  {copiedType === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-[#4ade80]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedType === 'link' ? '已複製邀請連結' : '邀請連結'}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="px-3.5 py-2 text-sm text-[#fecdd3] bg-[#3b121b] border border-[#e05263]/60 rounded-lg"
              >
                {errorMsg}
              </div>
            )}

            {/* Local Player Role Selector */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#b8ae99]">
                <span>選擇你的身份（鬼不必強求玩家擔任，可全部交由系統 AI）</span>
                <span className="font-mono-num text-[#d8ccb8]">
                  倖存者 {lobbyHumans} · 玩家鬼 {lobbyPlayerGhosts} · AI 鬼 {totalAiGhosts}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const active = myMember?.role === opt.role;
                  const isGhostRole = opt.role !== 'human';
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      data-testid={`role-btn-${opt.role}`}
                      onClick={() => onSetRole(opt.role)}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#1a2434] text-[#f5efe2]'
                          : 'bg-[#090d14] text-[#9b917e] border-[#d6c6ae]/16 hover:text-[#f5efe2]'
                      }`}
                      style={active ? { borderColor: opt.accent, color: opt.accent } : undefined}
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
            </div>

            {/* Roster + Friends Invite Side by Side on Desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
              {/* Player Roster */}
              <div>
                <div className="flex items-center justify-between text-xs text-[#b8ae99] mb-2">
                  <span>房間成員</span>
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
                        className="px-3 py-2 bg-[#090d14] border border-[#d6c6ae]/18 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span className="text-xs font-semibold text-[#f5efe2] truncate">
                            {member.name}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px]">
                          <span style={{ color: rMeta.accent }}>{rMeta.short}</span>
                          <span className="text-[#8d8575]">
                            {member.isHost ? '房主' : member.id === playerId ? '你' : ''}
                            {!member.connected ? ' 斷線' : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {room.members.length < room.maxPlayers && (
                    <div className="px-3 py-3 bg-[#090d14]/60 border border-dashed border-[#d6c6ae]/15 rounded-lg text-[11px] text-[#696256] flex items-center justify-center">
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

            {/* AI Ghost Configuration Panel */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#b8ae99]">
                <span>
                  系統 AI 鬼魂數量{isHost ? '（房主可自由調整，有玩家當鬼時可設為 0）' : '（由房主調整）'}
                </span>
                <span className="font-mono-num text-[#e5a446]">AI 共 {totalAiGhosts} 隻</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {(['A', 'B', 'C'] as const).map((gType) => {
                  const key = `count${gType}` as keyof GhostConfig;
                  const meta = GHOST_META[gType];
                  return (
                    <div
                      key={gType}
                      className="p-3 bg-[#090d14] border border-[#d6c6ae]/18 rounded-lg flex flex-col justify-between gap-2.5"
                    >
                      <div>
                        <div className="text-sm font-bold" style={{ color: meta.accent }}>
                          {meta.name}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#a59b87]">{meta.desc}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-[#d6c6ae]/10">
                        <button
                          type="button"
                          aria-label={`減少${meta.name}數量`}
                          disabled={
                            !isHost ||
                            room.ghostConfig[key] <= 0 ||
                            (lobbyPlayerGhosts === 0 && totalAiGhosts <= 1)
                          }
                          onClick={() => adjustGhost(key, -1)}
                          className="w-8 h-8 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#26344a] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span
                          data-testid={`ghost-count-${gType}`}
                          className="font-mono-num text-base font-bold text-[#f5efe2]"
                        >
                          {room.ghostConfig[key]}
                        </span>
                        <button
                          type="button"
                          aria-label={`增加${meta.name}數量`}
                          disabled={!isHost || room.ghostConfig[key] >= MAX_AI_GHOST_PER_TYPE}
                          onClick={() => adjustGhost(key, 1)}
                          className="w-8 h-8 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#26344a] disabled:opacity-35 cursor-pointer"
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
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#d6c6ae]/15">
              <button
                type="button"
                onClick={onLeaveRoom}
                className="flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#c7bda8] hover:text-white bg-[#171f2d] hover:bg-[#222d40] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
                  className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {lobbyHumans === 0 ? '至少需 1 名倖存者' : '開始 5 分鐘對局'}
                </button>
              ) : (
                <div className="text-sm text-[#c7bda8]">等待房主開始遊戲…</div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom flat borderless control hint (hidden on pure cover so artwork breathes) */}
      {mode !== 'title' && (
        <div className="relative z-10 text-xs text-[#a59b87] hud-text-shadow flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>WASD / 方向鍵 移動</span>
          <span aria-hidden="true">·</span>
          <span>滑鼠移動視角</span>
          <span aria-hidden="true">·</span>
          <span>Shift 衝刺</span>
          <span aria-hidden="true">·</span>
          <span>C / Z 潛行</span>
          <span aria-hidden="true">·</span>
          <span>F 互動機關 / 鬼魂狂暴</span>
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
