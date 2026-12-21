import { BookOpen, Play, RotateCcw, LogOut } from 'lucide-react';
import { AFTERMATH_EPILOGUE } from '../shared/storyContent';
import type { GhostConfig, GhostState, PlayerState } from '../shared/types';
import { GHOST_META } from './ItemIcons';

interface PauseModalProps {
  roomCode: string | null;
  isSolo: boolean;
  isGhost: boolean;
  onResume: () => void;
  onOpenDossier: () => void;
  onLeave: () => void;
}

export function PauseModal({
  roomCode,
  isSolo,
  isGhost,
  onResume,
  onOpenDossier,
  onLeave,
}: PauseModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="遊戲暫停"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/75"
    >
      <div className="w-full max-w-[440px] p-6 bg-[#0e141e] border border-[#d6c6ae]/25 rounded-xl space-y-5">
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
              <div>· 你目前扮演鬼魂，阻止調查員消解惡念缺口並在 5 分鐘內逃出異度</div>
              <div>· 惡念缺口存在時間越久，你的移速與壓迫力會持續強化</div>
              <div>· 鬼 C 平常可穿牆但無法捕獲，按 F / E 進入狂暴追擊</div>
            </>
          ) : (
            <>
              <div>· 靠近鬼魂按 [R / 右鍵] 拍照攝取「殘念」（每隻鬼整局僅限拍一次）</div>
              <div>· 攜帶殘念靠近紅黑色「惡念缺口」按 [F] 消解，全部消解後衝回中央廣場裂隙脫逃</div>
              <div>· 攜帶殘念若不幸耗盡生命死亡，殘念將掉落原地供存活隊友撿取</div>
              <div>· 五分鐘倒數歸零前未消解並逃出異度即判定失敗；空白鍵 Space 可跳躍</div>
              <div>· 潛行鍵為 C / Z，地形機關亦由 F 鍵觸發（鐵閘、火盆、銅鑼）</div>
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
            onClick={onOpenDossier}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-[#f5e3c3] bg-[#1b1412] hover:bg-[#2a1d17] border border-[#c98236]/45 rounded-lg cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#e5a446]" />
            檢視案件卷宗（劇情與規則）
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-[#d8ccb8] bg-[#1a2434] hover:bg-[#243248] border border-[#d6c6ae]/20 rounded-lg cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            {isSolo ? '結束模擬並返回準備畫面' : '離開房間並返回準備畫面'}
          </button>
        </div>
      </div>
    </div>
  );
}

export interface FrozenResultSnapshot {
  outcome: 'victory' | 'defeat';
  defeatReason?: 'eliminated' | 'timeout';
  elapsed: number;
  breachesSealed: number;
  totalBreaches: number;
  unlockedFragments: number;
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

  const isTimeoutDefeat = !humansWon && snapshot.defeatReason === 'timeout';

  const headline = humansWon
    ? snapshot.localIsGhost
      ? '調查員已破局逃出異度'
      : '成功脫離異度空間'
    : isTimeoutDefeat
      ? snapshot.localIsGhost
        ? '異度崩塌 · 封鎖完成'
        : '時限已過 · 墜留異度'
      : snapshot.localIsGhost
        ? '獵殺完成 · 全員捕獲'
        : '執念吞噬 · 全員陣亡';

  const epilogueTitle = humansWon
    ? AFTERMATH_EPILOGUE.victoryTitle
    : isTimeoutDefeat
      ? AFTERMATH_EPILOGUE.defeatTimeoutTitle
      : AFTERMATH_EPILOGUE.defeatEliminatedTitle;

  const epilogueBody = humansWon
    ? AFTERMATH_EPILOGUE.victoryBody
    : isTimeoutDefeat
      ? AFTERMATH_EPILOGUE.defeatTimeoutBody
      : AFTERMATH_EPILOGUE.defeatEliminatedBody;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={iWon ? '挑戰勝利' : '挑戰失敗'}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/85"
    >
      <div className="w-full max-w-[500px] p-6 bg-[#0e141e] border border-[#d6c6ae]/28 rounded-xl space-y-5 max-h-[92vh] overflow-y-auto">
        <div>
          <div
            className={`text-xs font-semibold tracking-wider ${
              iWon ? 'text-[#e5a446]' : 'text-[#e05263]'
            }`}
          >
            {snapshot.isSolo ? '尋跡異度 · 單人模擬結算' : '尋跡異度 · 多人模擬結算'}
          </div>
          <h2 className="mt-1 font-display text-3xl font-bold text-[#f5efe2]">{headline}</h2>
        </div>

        {/* Act 4 / Epilogue Story Card */}
        <div
          className={`p-3.5 rounded-lg border space-y-1 ${
            humansWon
              ? 'bg-[#17120a] border-[#e5a446]/45'
              : 'bg-[#1a0b10] border-[#be123c]/45'
          }`}
        >
          <div
            className={`font-display text-xs font-bold tracking-wider ${
              humansWon ? 'text-[#fbbf24]' : 'text-[#fb7185]'
            }`}
          >
            {epilogueTitle}
          </div>
          <p className="text-xs leading-relaxed text-[#d9cebe]">{epilogueBody}</p>
        </div>

        {/* 3 Tabular Stat Tiles */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
            <div className="text-[11px] text-[#9b917e]">耗時</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#f5efe2]">
              {formatDuration(snapshot.elapsed)}
            </div>
          </div>
          <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
            <div className="text-[11px] text-[#9b917e]">消解缺口</div>
            <div className="mt-1 font-mono-num text-xl font-bold text-[#fb7185]">
              {snapshot.breachesSealed} / {snapshot.totalBreaches}
            </div>
          </div>
          {snapshot.localIsGhost ? (
            <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
              <div className="text-[11px] text-[#9b917e]">捕獲次數</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-[#e5a446]">
                {myGhost?.caughtCount ?? 0}
              </div>
            </div>
          ) : (
            <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
              <div className="text-[11px] text-[#9b917e]">攝取殘念</div>
              <div className="mt-1 font-mono-num text-xl font-bold text-[#e5a446]">
                {me?.photosTaken ?? 0} 次
              </div>
            </div>
          )}
        </div>

        {/* Investigators & Player Ghosts Summary */}
        <div className="border-t border-[#d6c6ae]/15 pt-3 space-y-2">
          <div className="flex justify-between text-xs text-[#9b917e]">
            <span>調查員戰績（{snapshot.players.length} 人）</span>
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
                  {p.alive ? `存活 · 餘 ${p.lives} 命` : '已淘汰'} · 拍 {p.photosTaken ?? 0} · 封{' '}
                  {p.breachesSealed ?? 0}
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
            返回準備畫面
          </button>
        </div>
      </div>
    </div>
  );
}

