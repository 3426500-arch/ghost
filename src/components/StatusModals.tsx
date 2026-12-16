import { Play, RotateCcw, LogOut } from 'lucide-react';
import type { GhostConfig, PlayerState } from '../shared/types';

interface PauseModalProps {
  roomCode: string | null;
  onResume: () => void;
  onLeave: () => void;
}

export function PauseModal({ roomCode, onResume, onLeave }: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="遊戲暫停"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/75"
    >
      <div className="w-full max-w-[400px] p-6 bg-[#0e141e] border border-[#d6c6ae]/25 rounded-xl space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f5efe2]">已暫停操作</h2>
          <p className="mt-1 text-xs text-[#a59b87]">
            {roomCode ? `房間代碼 ${roomCode} · 多人對局仍由伺服器即時推進` : '隨時可返回幽冥庭院繼續生存'}
          </p>
        </div>

        <div className="space-y-2.5 text-xs text-[#c7bda8] border-y border-[#d6c6ae]/15 py-3">
          <div>· 鬼 A（聽音鬼）：停止移動或按住 C 潛行即可躲避追蹤</div>
          <div>· 鬼 B（凝視鬼）：利用建築遮擋視線滿 3 秒脫離追擊</div>
          <div>· 鬼 C（穿牆狂暴鬼）：狂暴化紅時無法穿牆，善用轉角與道具</div>
          <div>· 地形機關（F 鍵）：封門鐵閘、鎮邪火盆、鎮魂銅鑼可阻擋或緩速鬼魂</div>
          <div>· 陷害道具：嫁禍陰鈴、移形換位、縛足鬼陣、迷魂瘴氣可陷害隊友</div>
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
            離開房間並返回主畫面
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
  localPlayerId: string | null;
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
  const isWin = snapshot.outcome === 'victory';
  const me = snapshot.players.find((p) => p.id === snapshot.localPlayerId);
  const totalGhosts =
    snapshot.ghostConfig.countA + snapshot.ghostConfig.countB + snapshot.ghostConfig.countC;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isWin ? '生存勝利' : '全員淘汰'}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/82"
    >
      <div className="w-full max-w-[460px] p-6 bg-[#0e141e] border border-[#d6c6ae]/28 rounded-xl space-y-5">
        <div>
          <div
            className={`text-xs font-semibold tracking-wider ${
              isWin ? 'text-[#e5a446]' : 'text-[#e05263]'
            }`}
          >
            {isWin ? '黎明將至 · 挑戰成功' : '暗夜吞噬 · 挑戰失敗'}
          </div>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#f5efe2]">
            {isWin ? '成功存活 5 分鐘' : '全員已被幽靈捕獲'}
          </h2>
          <p className="mt-1 text-sm text-[#a59b87]">
            {isWin
              ? '你在幽冥迴廊的追獵中堅持到了最後一刻。'
              : '所有探險者皆已耗盡兩次生命機會。'}
          </p>
        </div>

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
            <div className="text-[11px] text-[#9b917e]">生存時間</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f5efe2]">
              {formatDuration(snapshot.elapsed)}
            </div>
          </div>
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
        </div>

        {/* Player Summary List */}
        <div className="border-t border-[#d6c6ae]/15 pt-3 space-y-1.5">
          <div className="flex justify-between text-xs text-[#9b917e]">
            <span>隊伍戰績</span>
            <span>
              本局鬼魂 {totalGhosts} 隻（A:{snapshot.ghostConfig.countA} / B:{snapshot.ghostConfig.countB} / C:{snapshot.ghostConfig.countC}）
            </span>
          </div>
          {snapshot.players.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between text-xs py-1.5 px-2.5 bg-[#090d14] rounded"
            >
              <span className="font-medium text-[#ebe5d9]">
                {p.name}
                {p.id === snapshot.localPlayerId ? '（你）' : ''}
              </span>
              <span className="font-mono-num text-[#b8ae99]">
                {p.alive ? `存活 · 餘 ${p.lives} 命` : '已淘汰'} · 被抓 {p.timesCaught} 次
                {p.sabotagedCount > 0 ? ` · 陷害 ${p.sabotagedCount} 次` : ''}
              </span>
            </div>
          ))}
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
            返回主畫面
          </button>
        </div>
      </div>
    </div>
  );
}
