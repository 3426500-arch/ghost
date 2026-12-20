import { Play, RotateCcw, LogOut } from 'lucide-react';
import type { GhostConfig, GhostState, PlayerState } from '../shared/types';
import { GHOST_META } from './ItemIcons';

interface PauseModalProps {
  roomCode: string | null;
  isSolo: boolean;
  isGhost: boolean;
  onResume: () => void;
  onLeave: () => void;
}

export function PauseModal({ roomCode, isSolo, isGhost, onResume, onLeave }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="遊戲暫停"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/75"
    >
      <div className="w-full max-w-[420px] p-6 bg-[#0e141e] border border-[#d6c6ae]/25 rounded-xl space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f5efe2]">已暫停操作</h2>
          <p className="mt-1 text-xs text-[#a59b87]">
            {isSolo
              ? '尋跡異度 · 單人離線模擬（不連網）'
              : roomCode
                ? `房間代碼 ${roomCode} · 多人對局仍由伺服器即時推進`
                : '尋跡異度'}
          </p>
        </div>

        <div className="space-y-2 text-xs text-[#c7bda8] border-y border-[#d6c6ae]/15 py-3 leading-relaxed">
          {isGhost ? (
            <>
              <div>· 你目前扮演鬼魂，靠近倖存者即可捕獲（捕獲後冷卻 5 秒）</div>
              <div>· 鬼 A 雷達可聽見移動中的倖存者；鬼 B 視野直接追蹤</div>
              <div>· 鬼 C 平常可穿牆但無法捕獲，按 F / E 進入狂暴追擊</div>
            </>
          ) : (
            <>
              <div>· 潛行鍵已設為 C / Z（避免 Ctrl+W 誤觸關閉網頁）</div>
              <div>· 鬼 A（聽音鬼）：停止移動或按住 C 潛行即可躲避追蹤</div>
              <div>· 鬼 B（凝視鬼）：利用建築遮擋視線滿 3 秒脫離追擊</div>
              <div>· 鬼 C（穿牆狂暴鬼）：狂暴化紅時無法穿牆，善用轉角與道具</div>
              <div>· 地形機關（F 鍵）：封門鐵閘、鎮邪火盆、鎮魂銅鑼</div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            繼續遊戲
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-[#d8ccb8] bg-[#1a2434] hover:bg-[#243248] border border-[#d6c6ae]/20 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {isSolo ? '結束模擬並返回封面' : '離開房間並返回封面'}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface FrozenResultSnapshot {
  outcome: 'victory' | 'defeat';
  elapsed: number;
  players: PlayerState[];
  ghosts: GhostState[];
  localPlayerId: string | null;
  localIsGhost: boolean;
  isSolo: boolean;
  ghostConfig: GhostConfig;
}

interface ResultModalProps {
  snapshot: FrozenResultSnapshot;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function ResultModal({
  snapshot,
  isHost,
  onPlayAgain,
  onReturnToTitle,
}: ResultModalProps) {
  const humansWon = snapshot.outcome === 'victory';
  const iWon = snapshot.localIsGhost ? !humansWon : humansWon;
  const me = snapshot.players.find((p) => p.id === snapshot.localPlayerId);
  const myGhost = snapshot.ghosts.find((g) => g.controllerId === snapshot.localPlayerId);
  const playerGhosts = snapshot.ghosts.filter((g) => Boolean(g.controllerId));
  const aiGhostsCount = snapshot.ghosts.length - playerGhosts.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={iWon ? '挑戰勝利' : '挑戰失敗'}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/82"
    >
      <div className="w-full max-w-[480px] p-6 bg-[#0e141e] border border-[#d6c6ae]/28 rounded-xl space-y-5 max-h-[90vh] overflow-y-auto">
        <div>
          <div
            className={`text-xs font-semibold tracking-wider ${
              iWon ? 'text-[#e5a446]' : 'text-[#e05263]'
            }`}
          >
            {snapshot.isSolo ? '尋跡異度 · 單人模擬結算' : '尋跡異度 · 多人模擬結算'}
          </div>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#f5efe2]">
            {humansWon
              ? snapshot.localIsGhost
                ? '倖存者成功撐到天明'
                : '成功存活 5 分鐘'
              : snapshot.localIsGhost
                ? '獵殺完成 · 全員捕獲'
                : '全員已被幽靈捕獲'}
          </h2>
          <p className="mt-1 text-sm text-[#a59b87]">
            {humansWon
              ? '倖存者陣營在尋跡異度的追獵中堅持到了最後一刻。'
              : '所有倖存者皆已耗盡兩次生命機會。'}
          </p>
        </div>

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
            <div className="text-[11px] text-[#9b917e]">對局時間</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f5efe2]">
              {formatDuration(snapshot.elapsed)}
            </div>
          </div>
          {snapshot.localIsGhost ? (
            <>
              <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">捕獲次數</div>
                <div className="mt-1 font-mono-num text-xl font-bold text-[#e5a446]">
                  {myGhost?.caughtCount ?? 0}
                </div>
              </div>
              <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">扮演鬼魂</div>
                <div className="mt-1 text-sm font-bold text-[#f5efe2]">
                  {myGhost ? GHOST_META[myGhost.type].name.split('·')[1]?.trim() ?? myGhost.type : '—'}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">剩餘生命</div>
                <div className="mt-1 font-mono-num text-xl font-bold text-[#e5a446]">
                  {me?.lives ?? 0} / {me?.maxLives ?? 2}
                </div>
              </div>
              <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">使用道具</div>
                <div className="mt-1 font-mono-num text-xl font-bold text-[#f5efe2]">
                  {me?.itemsUsed ?? 0}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Survivors & Player Ghosts Summary */}
        <div className="border-t border-[#d6c6ae]/15 pt-3 space-y-2">
          <div className="flex justify-between text-xs text-[#9b917e]">
            <span>倖存者戰績（{snapshot.players.length} 人）</span>
            <span>
              AI 鬼 {aiGhostsCount} · 玩家鬼 {playerGhosts.length}
            </span>
          </div>
          <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
            {snapshot.players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs py-1.5 px-2.5 bg-[#090d14] rounded"
              >
                <span className="font-medium text-[#ebe5d9] truncate">
                  {p.name}
                  {p.id === snapshot.localPlayerId ? '（你）' : ''}
                </span>
                <span className="font-mono-num text-[#b8ae99] shrink-0">
                  {p.alive ? `存活 · 餘 ${p.lives} 命` : '已淘汰'} · 被抓 {p.timesCaught} 次
                </span>
              </div>
            ))}
          </div>

          {playerGhosts.length > 0 && (
            <div className="pt-2 space-y-1">
              <div className="text-xs text-[#9b917e]">玩家鬼魂戰績</div>
              {playerGhosts.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between text-xs py-1.5 px-2.5 bg-[#170c14] rounded"
                >
                  <span className="font-medium" style={{ color: GHOST_META[g.type].accent }}>
                    {g.controllerName ?? '玩家鬼魂'} · {GHOST_META[g.type].name}
                    {g.controllerId === snapshot.localPlayerId ? '（你）' : ''}
                  </span>
                  <span className="font-mono-num text-[#fda4af] shrink-0">
                    捕獲 {g.caughtCount ?? 0} 次
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          {isHost ? (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              再來一局
            </button>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#c7bda8] py-2">
              等待房主重新開始…
            </div>
          )}
          <button
            type="button"
            onClick={onReturnToTitle}
            className="flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#ebe5d9] bg-[#1a2434] hover:bg-[#243248] border border-[#d6c6ae]/20 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            返回封面
          </button>
        </div>
      </div>
    </div>
  );
}
