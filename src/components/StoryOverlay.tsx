import { useState } from 'react';
import { BookOpen, Camera, Compass, Flame, Ghost, Play, ShieldAlert, User, X } from 'lucide-react';
import {
  CASE_FRAGMENTS,
  CHARACTER_DOSSIER,
  OPENING_PROLOGUE_LINES,
  STORY_ACTS,
  WORLDVIEW_LORE,
} from '../shared/storyContent';
import {
  BrassCompassRose,
  BrassCornerClasps,
  CrimsonWaxSeal,
  MEDIEVAL_CLOSE_BTN_CLASS,
} from './MedievalMotifs';

interface StoryOverlayProps {
  mode: 'prologue' | 'dossier';
  currentAct?: 1 | 2 | 3 | 4;
  unlockedFragments?: number;
  totalBreaches?: number;
  onContinuePrologue?: () => void;
  onClose: () => void;
}

type DossierTab = 'overview' | 'characters' | 'fragments';

const CHAR_INK_COLOR: Record<string, string> = {
  investigator: '#7a4416',
  ghostA: '#7a4211',
  ghostB: '#2d4a5e',
  ghostC: '#7b201a',
  ghostP: '#4f3d2f',
};

export function StoryOverlay({
  mode,
  currentAct = 1,
  unlockedFragments = 0,
  totalBreaches = 5,
  onContinuePrologue,
  onClose,
}: StoryOverlayProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('overview');

  if (mode === 'prologue') {
    const act1 = STORY_ACTS[1];
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="尋跡異度開場劇情"
        data-testid="story-prologue"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#070504]/90"
      >
        <div className="medieval-leather-panel relative w-full max-w-[680px] max-h-[92dvh] flex flex-col rounded-[8px] p-3 sm:p-4">
          <BrassCornerClasps size="lg" />

          {/* Header stamp on leather */}
          <div className="relative z-10 flex items-start justify-between gap-4 px-2.5 pt-1 pb-3 shrink-0">
            <div className="flex items-center gap-3">
              <BrassCompassRose className="w-11 h-11 shrink-0" />
              <div>
                <div className="flex items-center gap-2 text-xs font-mono-num tracking-[0.16em] text-[#e6c07b]">
                  <span>CASE FILE · 尋跡異度</span>
                  <span aria-hidden="true">/</span>
                  <span className="text-[#f5d5b0] font-semibold">
                    {act1.roman} · {act1.title}
                  </span>
                </div>
                <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-[0.16em] text-[#f6e8ce]">
                  異度觸發 · 舊案重演
                </h2>
                <p className="text-xs text-[#d1b991] tracking-wider">{act1.subtitle}</p>
              </div>
            </div>
            <span className="medieval-wax-badge px-2.5 py-1 text-[11px] font-display font-bold tracking-[0.2em] rounded-[3px] shrink-0">
              已結案？
            </span>
          </div>

          {/* Parchment inner sheet */}
          <div className="medieval-parchment-page medieval-scroll relative z-10 rounded-[4px] p-4 sm:p-6 space-y-5 overflow-y-auto">
            {/* Verbatim opening narrative copy */}
            <div
              data-testid="prologue-narrative"
              className="relative space-y-4 px-4 sm:px-5 py-5 medieval-card-parchment rounded-[4px]"
            >
              <CrimsonWaxSeal className="w-8 h-8 absolute -top-3 -right-2.5 pointer-events-none" />
              {OPENING_PROLOGUE_LINES.map((line, idx) => (
                <p
                  key={idx}
                  className="font-display text-base sm:text-[18px] leading-[1.9] tracking-[0.06em] text-[#2b1c10]"
                >
                  {line}
                </p>
              ))}
            </div>

            {/* Concise core rules reminder */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="medieval-card-parchment p-3 rounded-[4px] space-y-1">
                <div className="flex items-center gap-1.5 font-display font-bold text-[#7a4416]">
                  <Camera className="w-3.5 h-3.5" />
                  <span>拍照攝取殘念</span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#4f3720]">
                  靠近鬼魂按 [R / 右鍵] 拍照取 1 份殘念（每隻鬼全場限拍一次，冷卻 10 秒）。
                </p>
              </div>
              <div className="medieval-card-parchment p-3 rounded-[4px] space-y-1">
                <div className="flex items-center gap-1.5 font-display font-bold text-[#8b241b]">
                  <Flame className="w-3.5 h-3.5" />
                  <span>消解惡念缺口</span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#4f3720]">
                  持殘念靠近裂口按 [F] 消解。未消解的缺口會隨時間強化所有鬼魂。
                </p>
              </div>
              <div className="medieval-card-parchment p-3 rounded-[4px] space-y-1">
                <div className="flex items-center gap-1.5 font-display font-bold text-[#2d4a5e]">
                  <Compass className="w-3.5 h-3.5" />
                  <span>五分鐘內破局</span>
                </div>
                <p className="text-[11px] leading-relaxed text-[#4f3720]">
                  清光缺口後出口開啟（古村為三道村門，工廠為現實裂隙），限時內逃出即勝，超時即敗。
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="medieval-parchment-btn px-4 py-2.5 text-xs font-display font-bold rounded-[4px] cursor-pointer"
              >
                返回準備畫面
              </button>
              <button
                type="button"
                data-testid="prologue-continue"
                onClick={() => (onContinuePrologue ? onContinuePrologue() : onClose())}
                className="medieval-leather-btn flex items-center justify-center gap-2 px-6 py-3 font-display text-sm sm:text-base font-bold tracking-[0.2em] rounded-[5px] cursor-pointer"
              >
                <BrassCornerClasps size="sm" />
                <Play className="w-4 h-4 fill-current" />
                <span>踏入異度空間</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Full Case Dossier mode (Worldview + Character Lore Analysis + Case Fragments)
  const acts = [STORY_ACTS[1], STORY_ACTS[2], STORY_ACTS[3], STORY_ACTS[4]];
  const tabs: Array<{ id: DossierTab; label: string }> = [
    { id: 'overview', label: '劇情回顧與分幕' },
    { id: 'characters', label: '角色劇情解析' },
    { id: 'fragments', label: '跡象碎片與規則' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="回顧舊檔 案件卷宗"
      data-testid="story-dossier"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#070504]/82"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="medieval-leather-panel relative w-full max-w-[860px] max-h-[90dvh] flex flex-col rounded-[8px] p-3 sm:p-4">
        <BrassCornerClasps size="lg" />

        {/* Leather Header */}
        <div className="relative z-10 flex items-center justify-between gap-3 px-2.5 pt-1 pb-2.5 shrink-0">
          <div className="flex items-center gap-3">
            <div className="medieval-icon-btn w-9 h-9 rounded-[4px] flex items-center justify-center text-[#f1d39b] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f6e8ce]">
                回顧舊檔 · {WORLDVIEW_LORE.title}
              </h2>
              <p className="text-[11px] text-[#d1b991]">
                劇情回顧 · 角色背景與執念解析 · 尋跡破局規則
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-dossier"
            aria-label="關閉回顧舊檔"
            onClick={onClose}
            className={MEDIEVAL_CLOSE_BTN_CLASS}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Folder Tabs */}
        <div className="relative z-10 flex items-center gap-1.5 px-2.5 pt-1 pb-2 shrink-0 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`dossier-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-display font-bold tracking-[0.12em] rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'medieval-parchment-btn text-[#2b1c10]'
                    : 'bg-[#2a1b10]/75 text-[#d4bc94] border border-[#8b6a3e]/40 hover:bg-[#3f2918]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable Parchment Body */}
        <div className="medieval-parchment-page medieval-scroll relative z-10 flex-1 overflow-y-auto rounded-[4px] p-4 sm:p-6 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Opening Copy Quote */}
              <section className="medieval-card-parchment relative space-y-2.5 p-4 rounded-[4px]">
                <CrimsonWaxSeal className="w-7 h-7 absolute -top-2.5 -right-2 pointer-events-none" />
                <div className="text-[11px] font-mono-num font-bold tracking-[0.16em] text-[#7a4416]">
                  帶入式開場文案 · 勘查筆錄節錄
                </div>
                {OPENING_PROLOGUE_LINES.map((line, idx) => (
                  <p
                    key={idx}
                    className="font-display text-sm sm:text-[15px] leading-relaxed text-[#2b1c10]"
                  >
                    {line}
                  </p>
                ))}
              </section>

              {/* Core Worldview */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#3e2915] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#7a4416] inline-block" />
                  一、核心概念與世界觀定位
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    { title: WORLDVIEW_LORE.essenceTitle, body: WORLDVIEW_LORE.essence },
                    { title: WORLDVIEW_LORE.investigatorTitle, body: WORLDVIEW_LORE.investigator },
                    { title: WORLDVIEW_LORE.escapeTitle, body: WORLDVIEW_LORE.escape },
                  ].map((card) => (
                    <div
                      key={card.title}
                      className="medieval-card-parchment p-3.5 rounded-[4px] space-y-1.5"
                    >
                      <div className="font-display text-xs font-bold tracking-wider text-[#2b1c10]">
                        {card.title}
                      </div>
                      <p className="text-xs leading-relaxed text-[#4f3720]">{card.body}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Four Acts */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#6d231c] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#8b241b] inline-block" />
                  二、分幕劇情大綱
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {acts.map((act) => {
                    const isActive = currentAct === act.act;
                    const isDone = currentAct > act.act;
                    return (
                      <div
                        key={act.act}
                        className={`p-3.5 rounded-[4px] space-y-1.5 ${
                          isActive
                            ? 'medieval-card-active'
                            : 'medieval-card-parchment'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold tracking-wider text-[#2b1c10]">
                            {act.roman}：{act.title}
                          </span>
                          {isActive && (
                            <span className="medieval-wax-badge px-1.5 py-0.5 text-[10px] font-bold rounded-[2px]">
                              當前進度
                            </span>
                          )}
                          {isDone && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#1f5e3b] text-[#edf7f0] rounded-[2px]">
                              已完成
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-[#7a4416]">{act.subtitle}</div>
                        <p className="text-xs leading-relaxed text-[#4f3720]">{act.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'characters' && (
            <section className="space-y-4">
              <p className="text-xs text-[#5a4027] leading-relaxed">
                以下為目前檔案室已收錄的調查員與異度煞靈背景紀錄，彙整自現場筆錄與殘留執念波段。
              </p>
              <div className="space-y-3.5">
                {CHARACTER_DOSSIER.map((entry) => {
                  const ink = CHAR_INK_COLOR[entry.id] ?? '#5a3a1a';
                  return (
                    <article
                      key={entry.id}
                      className="medieval-card-parchment relative overflow-hidden p-4 sm:p-5 rounded-[4px] space-y-3"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[4px]"
                        style={{ backgroundColor: ink }}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 pl-2">
                        <div className="flex items-center gap-2">
                          {entry.id === 'investigator' ? (
                            <User className="w-4 h-4 shrink-0" style={{ color: ink }} />
                          ) : (
                            <Ghost className="w-4 h-4 shrink-0" style={{ color: ink }} />
                          )}
                          <h3
                            className="font-display text-base font-bold tracking-[0.14em]"
                            style={{ color: ink }}
                          >
                            {entry.name}
                          </h3>
                        </div>
                        <span className="text-[11px] font-semibold text-[#694d30]">{entry.roleTag}</span>
                      </div>

                      <p className="pl-2 font-display text-xs sm:text-sm italic text-[#3d2916]">
                        {entry.quote}
                      </p>

                      <div className="pl-2 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs leading-relaxed">
                        <div className="p-2.5 bg-[#f4e8cd]/65 border border-[#9a7648]/40 rounded-[3px] space-y-1">
                          <div className="font-bold text-[#3e2915]">身世與執念</div>
                          <p className="text-[#4f3720]">{entry.origin}</p>
                        </div>
                        <div className="p-2.5 bg-[#f4e8cd]/65 border border-[#9a7648]/40 rounded-[3px] space-y-1">
                          <div className="font-bold text-[#3e2915]">行為特徵</div>
                          <p className="text-[#4f3720]">{entry.behavior}</p>
                        </div>
                        <div className="p-2.5 bg-[#f4e8cd]/65 border border-[#9a7648]/40 rounded-[3px] space-y-1">
                          <div className="font-bold text-[#3e2915]">應對與破局線索</div>
                          <p className="text-[#4f3720]">{entry.counterplay}</p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'fragments' && (
            <>
              {/* Malice Breach & Camera Rules */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#2d4a5e] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#2d4a5e] inline-block" />
                  惡念缺口與殘念機制
                </h3>
                <div className="medieval-card-parchment p-3.5 rounded-[4px] text-xs leading-relaxed text-[#3e2915] space-y-1.5">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#8b241b] shrink-0 mt-0.5" />
                    <span>
                      每局至少生成 3 隻鬼魂，地圖上隨機出現與鬼魂數量{' '}
                      <strong className="text-[#2b1c10]">1:1 對應</strong> 的「惡念缺口」（如 5
                      隻鬼即 5 個缺口）。缺口存在期間會隨時間持續增幅所有鬼魂移速與感知。
                    </span>
                  </div>
                  <div className="pl-6 space-y-1 text-[#4f3720]">
                    <div>
                      · 靠近鬼魂並將鏡頭對準按 <strong className="text-[#7a4416]">R 或滑鼠右鍵</strong>{' '}
                      拍照，獲得 1 份「殘念」並短暫震懾鬼魂；
                      <strong className="text-[#8b241b]">每隻鬼整局僅可被拍攝一次</strong>
                      ，每次快門後皆需等待 <strong className="text-[#7a4416]">10 秒冷卻</strong>。
                    </div>
                    <div>
                      · 持「殘念」的調查員若耗盡生命死亡，所攜帶的殘念將全數掉落於案發點，供存活隊友撿取接力。
                    </div>
                    <div>
                      · 攜帶殘念靠近惡念缺口按 <strong className="text-[#7a4416]">F</strong>{' '}
                      即可消解缺口；消解全部缺口後，出口隨即開啟（古村為三道村門，工廠為「回歸現實裂隙」），在 5 分鐘結束前抵達出口即獲得勝利，超時未逃脫則判定失敗。
                    </div>
                  </div>
                </div>
              </section>

              {/* Collected Case Fragments */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#3e2915]">
                    已回收跡象碎片
                  </h3>
                  <span className="font-mono-num text-xs font-bold text-[#6e3f19]">
                    已解鎖 {Math.min(unlockedFragments, CASE_FRAGMENTS.length)} /{' '}
                    {Math.min(Math.max(totalBreaches, 3), CASE_FRAGMENTS.length)}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {CASE_FRAGMENTS.slice(0, Math.max(5, totalBreaches)).map((frag, idx) => {
                    const unlocked = idx < unlockedFragments;
                    return (
                      <div
                        key={idx}
                        className={`px-3.5 py-2.5 rounded-[4px] border text-xs leading-relaxed ${
                          unlocked
                            ? 'medieval-card-parchment border-[#7b5228] text-[#2b1c10]'
                            : 'bg-[#d4bb8a]/40 border-[#9a7648]/35 text-[#6d5234]'
                        }`}
                      >
                        {unlocked
                          ? frag
                          : `【跡象碎片 0${idx + 1}】尚未歸位——消解對應數量的惡念缺口以還原此段真相。`}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {/* Footer inside parchment */}
          <div className="pt-3 border-t border-[#8b663a]/30 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="medieval-leather-btn px-6 py-2 font-display text-xs sm:text-sm font-bold tracking-[0.16em] rounded-[4px] cursor-pointer"
            >
              <BrassCornerClasps size="sm" />
              <span>闔上卷宗</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
