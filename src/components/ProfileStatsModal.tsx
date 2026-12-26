import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  History,
  Save,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  computeCareerStats,
  type LocalMatchRecord,
} from '../services/localStats';
import { MAP_CATALOG } from '../shared/types';
import { BrassCornerClasps, MEDIEVAL_CLOSE_BTN_CLASS } from './MedievalMotifs';

interface ProfileStatsModalProps {
  isOpen: boolean;
  playerUid: string;
  playerName: string;
  recentMatches: LocalMatchRecord[];
  onSaveName: (nextName: string) => void;
  onClearHistory: () => void;
  onClose: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatDate(tsMs: number): string {
  const d = new Date(tsMs);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${min}`;
}

export function ProfileStatsModal({
  isOpen,
  playerUid,
  playerName,
  recentMatches,
  onSaveName,
  onClearHistory,
  onClose,
}: ProfileStatsModalProps) {
  const [nameDraft, setNameDraft] = useState(playerName);
  const [copiedUid, setCopiedUid] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setNameDraft(playerName);
      setConfirmClear(false);
      setNotice(null);
    }
  }, [isOpen, playerName]);

  const career = useMemo(() => computeCareerStats(recentMatches), [recentMatches]);
  const winRate =
    career.matchesPlayed > 0
      ? Math.round((career.wins / career.matchesPlayed) * 100)
      : 0;

  if (!isOpen) return null;

  const showNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(playerUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      showNotice('無法自動複製，請手動選取 UID', 'err');
    }
  };

  const handleSubmitName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 14);
    if (!cleaned) {
      showNotice('暱稱不可為空白（1 至 14 個字元）', 'err');
      return;
    }
    onSaveName(cleaned);
    setNameDraft(cleaned);
    showNotice(`已更新遊戲暱稱為「${cleaned}」`);
  };

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    onClearHistory();
    setConfirmClear(false);
    showNotice('已清除本機對局紀錄');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="帳號與戰績"
      data-testid="profile-stats-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#070504]/82"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="medieval-leather-panel relative w-full max-w-[780px] max-h-[min(88dvh,720px)] flex flex-col rounded-[8px] p-3 sm:p-3.5">
        <BrassCornerClasps size="lg" />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-2.5 pt-1 pb-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="medieval-icon-btn w-9 h-9 rounded-[4px] flex items-center justify-center text-[#f1d39b] shrink-0">
              <User className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f6e8ce]">
                帳號與戰績
              </h2>
              <div className="text-[11px] text-[#d1b991]">本機暫存身分 · 暱稱、UID 與對局紀錄</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="medieval-input-well rounded-[4px] px-2.5 py-1 flex items-center gap-1.5">
              <span className="text-[10px] tracking-wider text-[#b89b6e]">UID</span>
              <span
                className="font-mono-num text-xs font-bold tracking-widest text-[#f7ead0]"
                data-testid="profile-my-uid"
              >
                {playerUid}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyUid}
              aria-label="複製我的 UID"
              className="medieval-icon-btn h-8 px-2.5 rounded-[4px] inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
            >
              {copiedUid ? (
                <Check className="w-3.5 h-3.5 text-[#a7e3b6]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedUid ? '已複製' : '複製'}</span>
            </button>
            <button
              type="button"
              data-testid="close-profile-stats"
              aria-label="關閉帳號與戰績"
              onClick={onClose}
              className={MEDIEVAL_CLOSE_BTN_CLASS}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Parchment Body */}
        <div className="medieval-parchment-page relative z-10 flex-1 min-h-0 flex flex-col rounded-[4px] overflow-hidden">
          {notice && (
            <div
              role="status"
              className={`px-4 py-2 text-xs font-semibold border-b shrink-0 ${
                notice.tone === 'ok'
                  ? 'bg-[#d4e2ce] border-[#3d6b4b]/40 text-[#1b4628]'
                  : 'bg-[#ebd1c9] border-[#8b241b]/45 text-[#6d1811]'
              }`}
            >
              {notice.text}
            </div>
          )}

          <div className="medieval-scroll flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* Nickname Editor */}
            <section className="space-y-2.5">
              <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[#3e2915]">
                玩家暱稱設定
              </h3>
              <form onSubmit={handleSubmitName} className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  maxLength={14}
                  data-testid="profile-nickname-input"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="輸入 1 至 14 字暱稱"
                  className="medieval-input-parchment flex-1 min-w-[180px] px-3.5 py-2 text-sm font-medium rounded-[3px] outline-none"
                />
                <button
                  type="submit"
                  data-testid="profile-nickname-save"
                  className="medieval-leather-btn px-4 py-2 flex items-center gap-1.5 text-xs font-display font-bold rounded-[4px] cursor-pointer shrink-0"
                >
                  <BrassCornerClasps size="sm" />
                  <Save className="w-3.5 h-3.5" />
                  <span>儲存暱稱</span>
                </button>
              </form>
              <p className="text-[11px] text-[#694d30]">
                本機資料僅儲存於目前瀏覽器，無需登入或註冊正式帳號即可遊玩與查看戰績。
              </p>
            </section>

            {/* Career Stats Summary */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-[#3e2915]">
                <Trophy className="w-4 h-4 text-[#8a5210]" />
                <h3 className="font-display text-sm font-bold tracking-[0.12em]">
                  本機累計戰績
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: '總場次', value: `${career.matchesPlayed} 場` },
                  { label: '勝 / 敗', value: `${career.wins} / ${career.losses}` },
                  { label: '勝率', value: `${winRate}%` },
                  { label: '累計存活', value: formatDuration(career.totalSurvivalTime) },
                  { label: '被追時間', value: formatDuration(career.totalChasedTime) },
                  { label: '使用道具', value: `${career.totalItemsUsed} 次` },
                  { label: '消解缺口', value: `${career.totalBreachesSealed} 個` },
                  { label: '移動距離', value: `${Math.round(career.totalDistanceTraveled)} m` },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="medieval-card-parchment p-3 rounded-[4px]"
                  >
                    <div className="text-[11px] text-[#694d30]">{stat.label}</div>
                    <div className="mt-0.5 font-mono-num text-base font-bold text-[#2b1c10]">
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent Match History */}
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[#3e2915]">
                  <History className="w-4 h-4 text-[#8a5210]" />
                  <h3 className="font-display text-sm font-bold tracking-[0.12em]">
                    近期對局紀錄（{recentMatches.length}）
                  </h3>
                </div>
                {recentMatches.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearClick}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer transition-colors ${
                      confirmClear
                        ? 'bg-[#8b241b] text-[#fff6e5]'
                        : 'medieval-parchment-btn text-[#6d1811]'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{confirmClear ? '再次點擊確認清除' : '清除紀錄'}</span>
                  </button>
                )}
              </div>

              {recentMatches.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                  尚未有對局紀錄。完成單人或多人對局後，戰績會自動記錄於此。
                </div>
              ) : (
                <div className="space-y-2">
                  {recentMatches.map((m) => {
                    const mapName = MAP_CATALOG[m.mapId]?.name ?? m.mapId;
                    const roleLabel = m.role === 'ghost_P' ? '異度遊魂' : '調查員';
                    const modeLabel = m.mode === 'solo' ? '單人模擬' : '多人連線';
                    return (
                      <div
                        key={m.id}
                        className="medieval-card-parchment p-3 rounded-[4px] flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`px-2 py-0.5 text-[11px] font-display font-bold rounded-[3px] shrink-0 ${
                              m.iWon
                                ? 'bg-[#1f5e3b] text-[#f3f8f4]'
                                : 'bg-[#7b201a] text-[#fff3ef]'
                            }`}
                          >
                            {m.iWon ? '勝利' : '失敗'}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-display font-bold text-[#2b1c10] truncate">
                              {mapName} · {modeLabel} · {roleLabel}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#6a4e32]">
                              {formatDate(m.createdAtMs)} · 耗時 {formatDuration(m.elapsed)}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#4f3720] shrink-0">
                          {m.role === 'ghost_P'
                            ? `捕獲 ${m.ghostCaptures} · 追擊 ${formatDuration(m.chasedTime)}`
                            : `缺口 ${m.breachesSealed}/${m.totalBreaches} · 道具 ${m.itemsUsed} · 拍 ${m.photosTaken}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
