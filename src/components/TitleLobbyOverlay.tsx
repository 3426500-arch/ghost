import { useState } from 'react';
import { Copy, Check, RefreshCw, Users, Play, Plus, Minus, LogOut, DoorOpen } from 'lucide-react';
import type { GhostConfig, RoomInfo, RoomSummary } from '../shared/types';
import type { NetConnectionStatus } from '../game/netClient';
import { PLAYER_COLORS } from '../game/models';
import { GHOST_META, TitleEmblemSvg } from './ItemIcons';

interface TitleLobbyOverlayProps {
  mode: 'title' | 'lobby';
  connectionStatus: NetConnectionStatus;
  rttMs: number;
  playerName: string;
  onChangeName: (name: string) => void;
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
  onStartMatch: () => void;
  onLeaveRoom: () => void;
}

export function TitleLobbyOverlay({
  mode,
  connectionStatus,
  rttMs,
  playerName,
  onChangeName,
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
  onStartMatch,
  onLeaveRoom,
}: TitleLobbyOverlayProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [localGhostConfig, setLocalGhostConfig] = useState<GhostConfig>({
    countA: 1,
    countB: 1,
    countC: 1,
  });

  const activeConfig = mode === 'lobby' && room ? room.ghostConfig : localGhostConfig;
  const isHost = mode === 'lobby' && room ? room.hostId === playerId : true;
  const totalGhosts = activeConfig.countA + activeConfig.countB + activeConfig.countC;

  const adjustGhost = (key: keyof GhostConfig, delta: number) => {
    const next: GhostConfig = {
      ...activeConfig,
      [key]: Math.max(0, Math.min(4, activeConfig[key] + delta)),
    };
    if (next.countA + next.countB + next.countC < 1) return;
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

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Subtle dark atmospheric scrim on left side so 3D Bell Tower shines on right */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(9, 13, 20, 0.86) 0%, rgba(9, 13, 20, 0.62) 44%, rgba(9, 13, 20, 0.14) 100%)',
        }}
      />

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 flex items-center overflow-y-auto py-2">
        {mode === 'title' ? (
          <div className="w-full max-w-[520px] pointer-events-auto space-y-5">
            <div>
              <TitleEmblemSvg />
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#b8ae99]">
                <span>存活 5 分鐘獲勝</span>
                <span aria-hidden="true">·</span>
                <span>最多 4 人連線</span>
                <span aria-hidden="true">·</span>
                <span>2 條命隨機復活</span>
                <span aria-hidden="true">·</span>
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

            {errorMsg && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm text-[#fecdd3] bg-[#3b121b] border border-[#e05263]/60 rounded-lg"
              >
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={onClearError}
                  className="text-xs text-[#fda4af] hover:text-white underline shrink-0"
                >
                  關閉
                </button>
              </div>
            )}

            {/* Player Identity & Primary Actions */}
            <div className="p-5 bg-[#0e141e]/92 border border-[#d6c6ae]/20 rounded-xl space-y-4">
              <div>
                <label htmlFor="player-name-input" className="block text-xs text-[#b8ae99] mb-1.5">
                  玩家暱稱
                </label>
                <input
                  id="player-name-input"
                  type="text"
                  maxLength={14}
                  value={playerName}
                  onChange={(e) => onChangeName(e.target.value)}
                  placeholder="輸入你的稱號"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#090d14] text-[#f5efe2] border border-[#d6c6ae]/25 rounded-lg focus:border-[#e5a446] outline-none"
                />
              </div>

              {/* Quick Ghost Count Config before Solo or Room Create */}
              <div className="pt-1 border-t border-[#d6c6ae]/12">
                <div className="flex items-center justify-between text-xs text-[#b8ae99] mb-2">
                  <span>開局鬼魂配置（可於房間內調整）</span>
                  <span className="font-mono-num text-[#e5a446]">共 {totalGhosts} 隻</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['A', 'B', 'C'] as const).map((gType) => {
                    const key = `count${gType}` as keyof GhostConfig;
                    const meta = GHOST_META[gType];
                    return (
                      <div
                        key={gType}
                        className="px-2.5 py-2 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg flex flex-col gap-1.5"
                      >
                        <div className="text-xs font-medium truncate" style={{ color: meta.accent }}>
                          {meta.name}
                        </div>
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            aria-label={`減少${meta.name}`}
                            onClick={() => adjustGhost(key, -1)}
                            disabled={activeConfig[key] <= 0 || totalGhosts <= 1}
                            className="w-7 h-7 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#243146] disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="font-mono-num text-sm font-bold text-[#f5efe2]">
                            {activeConfig[key]}
                          </span>
                          <button
                            type="button"
                            aria-label={`增加${meta.name}`}
                            onClick={() => adjustGhost(key, 1)}
                            disabled={activeConfig[key] >= 4}
                            className="w-7 h-7 flex items-center justify-center rounded bg-[#192231] text-[#ebe5d9] hover:bg-[#243146] disabled:opacity-35 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary & Secondary CTAs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => onQuickSoloStart(localGhostConfig)}
                  className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  立即開始遊玩
                </button>
                <button
                  type="button"
                  onClick={() => onCreateRoom(localGhostConfig)}
                  className="flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-[#f5efe2] bg-[#1a2434] hover:bg-[#233147] border border-[#d6c6ae]/25 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  建立多人房間
                </button>
              </div>
            </div>

            {/* Join Friend's Room + Active Rooms */}
            <div className="p-4 bg-[#0e141e]/92 border border-[#d6c6ae]/20 rounded-xl space-y-3">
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
                  placeholder="輸入 6 碼房間代碼加入好友"
                  className="flex-1 px-3.5 py-2 text-sm font-mono-num uppercase tracking-wider bg-[#090d14] text-[#f5efe2] border border-[#d6c6ae]/25 rounded-lg focus:border-[#e5a446] outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#f5efe2] bg-[#1f2b3d] hover:bg-[#2a3a52] border border-[#d6c6ae]/25 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  加入房間
                </button>
              </form>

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
                <p className="text-xs text-[#7c7465] py-1">
                  目前尚無等待中的房間，建立房間並將代碼分享給好友即可聯機。
                </p>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                  {publicRooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg text-xs"
                    >
                      <div className="min-w-0 truncate">
                        <span className="font-mono-num font-bold text-[#e5a446] mr-2">{r.code}</span>
                        <span className="text-[#ebe5d9]">{r.hostName}</span>
                        <span className="text-[#8d8575] ml-2">
                          {r.playerCount}/{r.maxPlayers} 人 · 鬼 {r.ghostConfig.countA + r.ghostConfig.countB + r.ghostConfig.countC}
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
        ) : (
          /* ROOM LOBBY VIEW */
          room && (
            <div className="w-full max-w-[660px] pointer-events-auto p-6 bg-[#0e141e]/94 border border-[#d6c6ae]/24 rounded-xl space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d6c6ae]/15 pb-4">
                <div>
                  <div className="text-xs text-[#a59b87]">多人連線等待室 · 最多 4 人</div>
                  <div className="mt-1 flex items-center gap-3">
                    <h1 className="font-display text-2xl font-bold text-[#f5efe2]">
                      房間代碼 <span className="font-mono-num text-[#e5a446] tracking-widest">{room.code}</span>
                    </h1>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(room.code, 'code')}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#ebe5d9] bg-[#1a2434] hover:bg-[#25334a] border border-[#d6c6ae]/20 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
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
                    {copiedType === 'link' ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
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

              {/* Player Roster (1..4 slots) */}
              <div>
                <div className="flex items-center justify-between text-xs text-[#b8ae99] mb-2">
                  <span>房間成員</span>
                  <span className="font-mono-num">
                    {room.members.length} / {room.maxPlayers} 人
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {Array.from({ length: room.maxPlayers }).map((_, idx) => {
                    const member = room.members[idx];
                    if (!member) {
                      return (
                        <div
                          key={idx}
                          className="px-3 py-3 bg-[#090d14]/70 border border-dashed border-[#d6c6ae]/15 rounded-lg text-xs text-[#696256] flex items-center justify-center"
                        >
                          等待好友加入
                        </div>
                      );
                    }
                    const color = PLAYER_COLORS[member.colorIndex % PLAYER_COLORS.length];
                    return (
                      <div
                        key={member.id}
                        className="px-3 py-2.5 bg-[#090d14] border border-[#d6c6ae]/20 rounded-lg"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold text-[#f5efe2] truncate">
                            {member.name}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#9b917e]">
                          {member.isHost ? '房主' : '隊友'}
                          {member.id === playerId ? ' · 你' : ''}
                          {!member.connected ? ' · 斷線重連中' : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Ghost Configuration Panel */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs text-[#b8ae99]">
                  <span>鬼魂數量設定{isHost ? '（房主可自由調整）' : '（由房主調整）'}</span>
                  <span className="font-mono-num text-[#e5a446]">共 {totalGhosts} 隻鬼魂</span>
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
                            disabled={!isHost || room.ghostConfig[key] <= 0 || totalGhosts <= 1}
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
                            disabled={!isHost || room.ghostConfig[key] >= 4}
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
                    onClick={onStartMatch}
                    className="flex items-center gap-2 px-6 py-2.5 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    開始 5 分鐘生存賽
                  </button>
                ) : (
                  <div className="text-sm text-[#c7bda8]">等待房主開始遊戲…</div>
                )}
              </div>
            </div>
          )
        )}
      </div>

      {/* Bottom flat borderless control hint */}
      <div className="relative z-10 text-xs text-[#a59b87] hud-text-shadow flex flex-wrap items-center gap-x-3 gap-y-1">
        <span>WASD / 方向鍵 移動</span>
        <span aria-hidden="true">·</span>
        <span>滑鼠移動視角</span>
        <span aria-hidden="true">·</span>
        <span>Shift 衝刺</span>
        <span aria-hidden="true">·</span>
        <span>C / Ctrl 靜音潛行（防鬼A）</span>
        <span aria-hidden="true">·</span>
        <span>F 互動地形機關</span>
        <span aria-hidden="true">·</span>
        <span>E / 1-3 使用道具（Q 捨棄）</span>
        <span aria-hidden="true">·</span>
        <span>P 暫停</span>
      </div>
    </div>
  );
}
