import {
  BookOpen,
  CloudCheck,
  CloudOff,
  Loader2,
  LogOut,
  Play,
  RotateCcw,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import { AFTERMATH_EPILOGUE } from '../shared/storyContent';
import {
  MAP_CATALOG,
  type GhostConfig,
  type GhostState,
  type ItemType,
  type MapId,
  type PlayerState,
} from '../shared/types';
import { GHOST_META, ITEM_META, ItemSvgIcon } from './ItemIcons';

interface PauseModalProps {
  roomCode: string | null;
  isSolo: boolean;
  isGhost: boolean;
  onResume: () => void;
  onOpenSettings?: () => void;
  onOpenDossier: () => void;
  onLeave: () => void;
}

export function PauseModal({
  roomCode,
  isSolo,
  isGhost,
  onResume,
  onOpenSettings,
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
              <div>· 你目前扮演獨立第四種「異度遊魂」，不具備任何特殊能力</div>
              <div>· 你無法看見地圖上的惡念缺口，請靠巡邏與追蹤阻止調查員逃脫</div>
              <div>· 靠近調查員即可直接捕獲；注意調查員仍可對你拍照攝取一次殘念</div>
            </>
          ) : (
            <>
              <div>· 靠近鬼魂按 [R / 右鍵] 拍照攝取「殘念」（每隻鬼整局僅限拍一次）</div>
              <div>· 攜帶殘念靠近紅黑色「惡念缺口」按 [F] 消解，全部消解後衝入出口處的現實裂隙脫逃</div>
              <div>· 攜帶殘念若不幸耗盡生命死亡，殘念將掉落原地供存活隊友撿取</div>
              <div>· 倒數計時歸零前未消解並逃出異度即判定失敗；空白鍵 Space 可跳躍</div>
              <div>· 地圖道具被撿取後約 30 秒將於隨機空地重新刷新；按 C / Z 可切換靜步潛行</div>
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
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-medium text-[#f5e3c3] bg-[#161c28] hover:bg-[#20293b] border border-[#d6c6ae]/25 rounded-lg cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#e5a446]" />
              音效與燈光設定
            </button>
          )}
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
  mapId: MapId;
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

export type CloudSaveState = 'idle' | 'saving' | 'saved' | 'guest' | 'error';

interface ResultModalProps {
  snapshot: FrozenResultSnapshot;
  isHost: boolean;
  cloudSaveState: CloudSaveState;
  onRetryCloudSave?: () => void;
  onOpenAccountModal?: () => void;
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
  cloudSaveState,
  onRetryCloudSave,
  onOpenAccountModal,
  onPlayAgain,
  onReturnToTitle,
}: ResultModalProps) {
  const humansWon = snapshot.outcome === 'victory';
  const iWon = snapshot.localIsGhost ? !humansWon : humansWon;
  const me = snapshot.players.find((p) => p.id === snapshot.localPlayerId);
  const myGhost = snapshot.ghosts.find((g) => g.controllerId === snapshot.localPlayerId);
  const playerGhosts = snapshot.ghosts.filter((g) => Boolean(g.controllerId));
  const aiGhostsCount = snapshot.ghosts.length - playerGhosts.length;
  const mapName = MAP_CATALOG[snapshot.mapId]?.name ?? '廢棄工廠';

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

  const breakdownEntries: Array<[ItemType, number]> = me?.itemUsageBreakdown
    ? (Object.entries(me.itemUsageBreakdown) as Array<[ItemType, number]>)
        .filter(([, count]) => typeof count === 'number' && count > 0)
        .sort((a, b) => b[1] - a[1])
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={iWon ? '挑戰勝利結算' : '挑戰失敗結算'}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a0f]/88"
    >
      <div className="w-full max-w-[640px] p-5 sm:p-6 bg-[#0e141e] border border-[#d6c6ae]/28 rounded-xl space-y-4 max-h-[92vh] overflow-y-auto">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div
              className={`text-xs font-semibold tracking-wider ${
                iWon ? 'text-[#e5a446]' : 'text-[#e05263]'
              }`}
            >
              尋跡異度 · {mapName} · {snapshot.isSolo ? '單人模擬結算' : '多人對局結算'}
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#f5efe2]">
              {headline}
            </h2>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#9b917e]">對局總耗時</div>
            <div className="font-mono-num text-xl font-bold text-[#f5efe2]">
              {formatDuration(snapshot.elapsed)}
            </div>
          </div>
        </div>

        {/* Act 4 / Epilogue Story Card */}
        <div
          className={`p-3 rounded-lg border space-y-1 ${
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

        {/* Personal Match Statistics Grid */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-[#9b917e]">
            <span className="font-display font-bold tracking-wider text-[#ebe5d9]">
              {snapshot.localIsGhost ? '個人遊魂戰績統計' : '個人調查員數據結算'}
            </span>
            <span className="font-mono-num text-[#b8ae99]">
              缺口進度 {snapshot.breachesSealed} / {snapshot.totalBreaches}
            </span>
          </div>

          {snapshot.localIsGhost ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">扮演鬼種</div>
                <div className="mt-0.5 font-display text-base font-bold text-[#cbd5e1]">
                  {myGhost ? GHOST_META[myGhost.type].name : '異度遊魂'}
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">捕獲次數</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#e5a446]">
                  {myGhost?.caughtCount ?? 0} 次
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">近距追擊時間</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#fb7185]">
                  {formatDuration(myGhost?.huntingTime ?? 0)}
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">移動距離</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#ebe5d9]">
                  {Math.round(myGhost?.distanceTraveled ?? 0)} m
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">被攝取殘念狀態</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#fbbf24]">
                  {myGhost?.photographed ? '已被拍攝' : '未被拍中'}
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">調查員消解缺口</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#fb7185]">
                  {snapshot.breachesSealed} / {snapshot.totalBreaches}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">存活時間</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#86efac]">
                  {formatDuration(me?.survivalTime ?? snapshot.elapsed)}
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">被鬼追的時間</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#fb7185]">
                  {formatDuration(me?.chasedTime ?? 0)}
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">使用道具數</div>
                <div className="mt-0.5 font-mono-num text-lg font-bold text-[#e5a446]">
                  {me?.itemsUsed ?? 0} 次
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">拾取道具數</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#ebe5d9]">
                  {me?.itemsPicked ?? 0} 個
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">攝取殘念 / 消解缺口</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#fbbf24]">
                  {me?.photosTaken ?? 0} 拍 · {me?.breachesSealed ?? 0} 封
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">被捕次數</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#fda4af]">
                  {me?.timesCaught ?? 0} 次
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">啟動地形機關</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#38bdf8]">
                  {me?.propsActivated ?? 0} 次
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">移動距離</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#ebe5d9]">
                  {Math.round(me?.distanceTraveled ?? 0)} m
                </div>
              </div>
              <div className="p-2.5 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg">
                <div className="text-[11px] text-[#9b917e]">最終生命</div>
                <div className="mt-0.5 font-mono-num text-base font-bold text-[#ebe5d9]">
                  {me?.alive ? `存活（餘 ${me.lives} 命）` : '已淘汰'}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Item Usage Breakdown (Investigator) */}
        {!snapshot.localIsGhost && (
          <div className="p-3 bg-[#090d14] border border-[#d6c6ae]/15 rounded-lg space-y-2">
            <div className="flex items-center justify-between text-xs text-[#9b917e]">
              <span>本局道具使用明細</span>
              <span className="font-mono-num text-[#d8ccb8]">共使用 {me?.itemsUsed ?? 0} 次</span>
            </div>
            {breakdownEntries.length === 0 ? (
              <div className="text-xs text-[#7e776a]">本局未使用任何消耗道具</div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {breakdownEntries.map(([itemType, count]) => (
                  <div
                    key={itemType}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#111824] border border-[#d6c6ae]/12 rounded"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ItemSvgIcon type={itemType} className="w-4 h-4 shrink-0" />
                      <span className="text-xs text-[#ebe5d9] truncate">
                        {ITEM_META[itemType]?.name ?? itemType}
                      </span>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-[#e5a446] shrink-0">
                      ×{count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Investigators & Player Ghosts Scoreboard */}
        <div className="border-t border-[#d6c6ae]/15 pt-3 space-y-2">
          <div className="flex justify-between text-xs text-[#9b917e]">
            <span>調查員戰績（{snapshot.players.length} 人）</span>
            <span>
              AI 鬼 {aiGhostsCount} · 玩家遊魂 {playerGhosts.length}
            </span>
          </div>
          <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
            {snapshot.players.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-1 text-xs py-1.5 px-2.5 bg-[#090d14] rounded"
              >
                <span className="font-medium text-[#ebe5d9] truncate">
                  {p.name}
                  {p.id === snapshot.localPlayerId ? '（你）' : ''}
                </span>
                <span className="font-mono-num text-[11px] text-[#b8ae99] shrink-0">
                  {p.alive ? `存活 ${formatDuration(p.survivalTime)}` : `淘汰 ${formatDuration(p.survivalTime)}`} · 被追{' '}
                  {formatDuration(p.chasedTime ?? 0)} · 道具 {p.itemsUsed ?? 0} · 封 {p.breachesSealed ?? 0}
                </span>
              </div>
            ))}
          </div>

          {playerGhosts.length > 0 && (
            <div className="pt-1.5 space-y-1">
              <div className="text-xs text-[#9b917e]">玩家鬼魂戰績</div>
              {playerGhosts.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-1 text-xs py-1.5 px-2.5 bg-[#170c14] rounded"
                >
                  <span className="font-medium" style={{ color: GHOST_META[g.type].accent }}>
                    {g.controllerName ?? '玩家遊魂'} · {GHOST_META[g.type].name}
                    {g.controllerId === snapshot.localPlayerId ? '（你）' : ''}
                  </span>
                  <span className="font-mono-num text-[11px] text-[#fda4af] shrink-0">
                    捕獲 {g.caughtCount ?? 0} 次 · 追擊 {formatDuration(g.huntingTime ?? 0)} ·{' '}
                    {Math.round(g.distanceTraveled ?? 0)}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cloud Career Sync Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0a1019] border border-[#d6c6ae]/16 rounded-lg text-xs">
          {cloudSaveState === 'saving' && (
            <span className="flex items-center gap-1.5 text-[#c7bda8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#e5a446]" />
              正在將本局數據同步至永久帳號生涯統計…
            </span>
          )}
          {cloudSaveState === 'saved' && (
            <span className="flex items-center gap-1.5 text-[#86efac]">
              <CloudCheck className="w-3.5 h-3.5" />
              已自動累計至永久帳號生涯統計與對局紀錄
            </span>
          )}
          {cloudSaveState === 'guest' && (
            <>
              <span className="flex items-center gap-1.5 text-[#b8ae99]">
                <CloudOff className="w-3.5 h-3.5 text-[#9b917e]" />
                目前為訪客模式，本局數據未寫入雲端生涯紀錄
              </span>
              {onOpenAccountModal && (
                <button
                  type="button"
                  onClick={onOpenAccountModal}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3 h-3" />
                  登入 / 註冊永久保存
                </button>
              )}
            </>
          )}
          {cloudSaveState === 'error' && (
            <>
              <span className="flex items-center gap-1.5 text-[#fda4af]">
                <CloudOff className="w-3.5 h-3.5" />
                雲端生涯紀錄寫入失敗，請檢查網路狀態
              </span>
              {onRetryCloudSave && (
                <button
                  type="button"
                  onClick={onRetryCloudSave}
                  className="px-2.5 py-1 text-[11px] font-semibold text-[#fff1f2] bg-[#881337] hover:bg-[#9f1239] rounded whitespace-nowrap cursor-pointer"
                >
                  重試同步
                </button>
              )}
            </>
          )}
          {cloudSaveState === 'idle' && (
            <span className="text-[#9b917e]">結算完成</span>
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


