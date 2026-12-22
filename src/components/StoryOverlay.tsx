import { useState } from 'react';
import { BookOpen, Camera, Compass, Flame, Ghost, Play, ShieldAlert, User, X } from 'lucide-react';
import {
  CASE_FRAGMENTS,
  CHARACTER_DOSSIER,
  OPENING_PROLOGUE_LINES,
  STORY_ACTS,
  WORLDVIEW_LORE,
} from '../shared/storyContent';

interface StoryOverlayProps {
  mode: 'prologue' | 'dossier';
  currentAct?: 1 | 2 | 3 | 4;
  unlockedFragments?: number;
  totalBreaches?: number;
  onContinuePrologue?: () => void;
  onClose: () => void;
}

type DossierTab = 'overview' | 'characters' | 'fragments';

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
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#050407]/94"
      >
        <div
          className="relative w-full max-w-[660px] p-6 sm:p-9 horror-chamber-panel rounded-[4px] space-y-6 max-h-[92dvh] overflow-y-auto"
          style={{
            boxShadow:
              '0 28px 80px rgba(0,0,0,0.9), inset 0 0 40px rgba(136,19,55,0.16), 0 0 0 1px rgba(186,134,72,0.42)',
          }}
        >
          {/* Header stamp */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#8a6554]/30">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono-num tracking-[0.2em] text-[#e5a446]">
                <span>CASE FILE · 尋跡異度</span>
                <span aria-hidden="true">/</span>
                <span className="text-[#fb7185] font-semibold">
                  {act1.roman} · {act1.title}
                </span>
              </div>
              <h2 className="mt-2 font-display text-2xl sm:text-[28px] font-bold tracking-[0.16em] text-[#f5ebd9]">
                異度觸發 · 舊案重演
              </h2>
              <p className="mt-1 text-xs text-[#9c8e7d] tracking-wider">{act1.subtitle}</p>
            </div>
            <span className="px-2.5 py-1 text-[11px] font-display font-bold tracking-[0.2em] text-[#fecdd3] bg-[#3f0e1b] border border-[#be123c]/60 rounded-[2px] shrink-0">
              已結案？
            </span>
          </div>

          {/* Exact verbatim opening narrative copy */}
          <div
            data-testid="prologue-narrative"
            className="space-y-4 px-4 sm:px-5 py-5 bg-[#0b0709]/92 border-l-2 border-[#e5a446]/75 rounded-r-[3px]"
          >
            {OPENING_PROLOGUE_LINES.map((line, idx) => (
              <p
                key={idx}
                className="font-display text-base sm:text-[18px] leading-[1.9] tracking-[0.06em] text-[#f2e7d4]"
              >
                {line}
              </p>
            ))}
          </div>

          {/* Concise core rules reminder */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 bg-[#120b0d]/90 border border-[#8a6554]/28 rounded-[3px] space-y-1">
              <div className="flex items-center gap-1.5 font-display font-bold text-[#fbbf24]">
                <Camera className="w-3.5 h-3.5" />
                <span>拍照攝取殘念</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#a89a89]">
                靠近鬼魂按 [R / 右鍵] 拍照取 1 份殘念（每隻鬼全場限拍一次，冷卻 10 秒）。
              </p>
            </div>
            <div className="p-3 bg-[#120b0d]/90 border border-[#be123c]/35 rounded-[3px] space-y-1">
              <div className="flex items-center gap-1.5 font-display font-bold text-[#fb7185]">
                <Flame className="w-3.5 h-3.5" />
                <span>消解惡念缺口</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#a89a89]">
                持殘念靠近裂口按 [F] 消解。未消解的缺口會隨時間強化所有鬼魂。
              </p>
            </div>
            <div className="p-3 bg-[#120b0d]/90 border border-[#38bdf8]/35 rounded-[3px] space-y-1">
              <div className="flex items-center gap-1.5 font-display font-bold text-[#7dd3fc]">
                <Compass className="w-3.5 h-3.5" />
                <span>五分鐘內破局</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#a89a89]">
                清光缺口後中央廣場將開啟現實裂隙，限時內逃出即勝，超時即敗。
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-medium text-[#b8a998] hover:text-[#f5ebd9] bg-[#160f11] hover:bg-[#24161a] border border-[#8a6554]/30 rounded-[3px] cursor-pointer"
            >
              返回準備畫面
            </button>
            <button
              type="button"
              data-testid="prologue-continue"
              onClick={() => (onContinuePrologue ? onContinuePrologue() : onClose())}
              className="flex items-center justify-center gap-2 px-6 py-3 font-display text-sm sm:text-base font-bold tracking-[0.2em] text-[#fff6e6] rounded-[3px] cursor-pointer hover:brightness-110 transition-all"
              style={{
                background: 'linear-gradient(180deg, #9a4a18 0%, #632410 100%)',
                boxShadow:
                  'inset 0 1px 0 rgba(251, 191, 36, 0.42), 0 10px 26px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(217, 119, 6, 0.5)',
              }}
            >
              <Play className="w-4 h-4 fill-current" />
              踏入異度空間
            </button>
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050407]/86"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[820px] max-h-[90dvh] flex flex-col horror-chamber-panel rounded-[4px] border border-[#9c6c30]/45 shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-[#8a6554]/30 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[3px] bg-[#1a0e0b] border border-[#c98236]/45 flex items-center justify-center text-[#e5a446] shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f5ebd9]">
                回顧舊檔 · {WORLDVIEW_LORE.title}
              </h2>
              <p className="text-[11px] text-[#9b8d7e]">
                劇情回顧 · 角色背景與執念解析 · 尋跡破局規則
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-dossier"
            aria-label="關閉回顧舊檔"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#170f11] hover:bg-[#2a171b] border border-[#8a6554]/35 text-[#d4c4ae] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Folder Tabs */}
        <div className="flex items-center gap-1.5 px-5 sm:px-7 pt-3 pb-2 border-b border-[#8a6554]/22 shrink-0 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`dossier-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-display font-semibold tracking-[0.12em] rounded-t-[3px] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#fef3c7] bg-[#24160e] border-[#e5a446]'
                    : 'text-[#a59583] hover:text-[#f5ebd9] bg-transparent border-transparent hover:bg-[#19100e]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Opening Copy Quote */}
              <section className="space-y-2.5 p-4 bg-[#0b0709]/92 border-l-2 border-[#e5a446]/80 rounded-r-[3px]">
                <div className="text-[11px] font-mono-num tracking-[0.16em] text-[#e5a446]">
                  帶入式開場文案 · 勘查筆錄節錄
                </div>
                {OPENING_PROLOGUE_LINES.map((line, idx) => (
                  <p
                    key={idx}
                    className="font-display text-sm sm:text-[15px] leading-relaxed text-[#efe4d1]"
                  >
                    {line}
                  </p>
                ))}
              </section>

              {/* Core Worldview */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#e5a446] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#e5a446] inline-block" />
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
                      className="p-3.5 bg-[#100a0c]/92 border border-[#8a6554]/28 rounded-[3px] space-y-1.5"
                    >
                      <div className="font-display text-xs font-bold tracking-wider text-[#f3e7d4]">
                        {card.title}
                      </div>
                      <p className="text-xs leading-relaxed text-[#b2a493]">{card.body}</p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Four Acts */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#fb7185] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#e11d48] inline-block" />
                  二、分幕劇情大綱
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {acts.map((act) => {
                    const isActive = currentAct === act.act;
                    const isDone = currentAct > act.act;
                    return (
                      <div
                        key={act.act}
                        className={`p-3.5 rounded-[3px] border space-y-1.5 ${
                          isActive
                            ? 'bg-[#1e0e13] border-[#e11d48]/65'
                            : isDone
                              ? 'bg-[#0e1513] border-[#34d399]/35'
                              : 'bg-[#0f0a0c]/90 border-[#8a6554]/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold tracking-wider text-[#f5ebd9]">
                            {act.roman}：{act.title}
                          </span>
                          {isActive && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#881337] text-[#ffe4e6] rounded-[2px]">
                              當前進度
                            </span>
                          )}
                          {isDone && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-[#065f46] text-[#d1fae5] rounded-[2px]">
                              已完成
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#c98236]">{act.subtitle}</div>
                        <p className="text-xs leading-relaxed text-[#a89a89]">{act.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'characters' && (
            <section className="space-y-4">
              <p className="text-xs text-[#b5a592] leading-relaxed">
                以下為目前檔案室已收錄的調查員與異度煞靈背景紀錄，彙整自現場筆錄與殘留執念波段。
              </p>
              <div className="space-y-3.5">
                {CHARACTER_DOSSIER.map((entry) => (
                  <article
                    key={entry.id}
                    className="relative overflow-hidden p-4 sm:p-5 bg-[#110b0c]/94 border border-[#8a6554]/30 rounded-[3px] space-y-3"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-0 left-0 w-[3px]"
                      style={{ backgroundColor: entry.accent }}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 pl-1">
                      <div className="flex items-center gap-2">
                        {entry.id === 'investigator' ? (
                          <User className="w-4 h-4 shrink-0" style={{ color: entry.accent }} />
                        ) : (
                          <Ghost className="w-4 h-4 shrink-0" style={{ color: entry.accent }} />
                        )}
                        <h3
                          className="font-display text-base font-bold tracking-[0.14em]"
                          style={{ color: entry.accent }}
                        >
                          {entry.name}
                        </h3>
                      </div>
                      <span className="text-[11px] text-[#a89886]">{entry.roleTag}</span>
                    </div>

                    <p className="pl-1 font-display text-xs sm:text-sm italic text-[#efe3cd]/90">
                      {entry.quote}
                    </p>

                    <div className="pl-1 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs leading-relaxed">
                      <div className="p-2.5 bg-[#0b0708]/88 border border-[#8a6554]/18 rounded-[2px] space-y-1">
                        <div className="font-semibold text-[#e2cfa9]">身世與執念</div>
                        <p className="text-[#aba092]">{entry.origin}</p>
                      </div>
                      <div className="p-2.5 bg-[#0b0708]/88 border border-[#8a6554]/18 rounded-[2px] space-y-1">
                        <div className="font-semibold text-[#e2cfa9]">行為特徵</div>
                        <p className="text-[#aba092]">{entry.behavior}</p>
                      </div>
                      <div className="p-2.5 bg-[#0b0708]/88 border border-[#8a6554]/18 rounded-[2px] space-y-1">
                        <div className="font-semibold text-[#e2cfa9]">應對與破局線索</div>
                        <p className="text-[#aba092]">{entry.counterplay}</p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'fragments' && (
            <>
              {/* Malice Breach & Camera Rules */}
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#7dd3fc] flex items-center gap-2">
                  <span className="w-1.5 h-4 bg-[#38bdf8] inline-block" />
                  惡念缺口與殘念機制
                </h3>
                <div className="p-3.5 bg-[#0c0d14]/92 border border-[#38bdf8]/28 rounded-[3px] text-xs leading-relaxed text-[#c6bfb2] space-y-1.5">
                  <div className="flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-[#fb7185] shrink-0 mt-0.5" />
                    <span>
                      每局至少生成 3 隻鬼魂，地圖上隨機出現與鬼魂數量{' '}
                      <strong className="text-[#f5ebd9]">1:1 對應</strong> 的「惡念缺口」（如 5
                      隻鬼即 5 個缺口）。缺口存在期間會隨時間持續增幅所有鬼魂移速與感知。
                    </span>
                  </div>
                  <div className="pl-6 space-y-1 text-[#b2a493]">
                    <div>
                      · 靠近鬼魂並將鏡頭對準按 <strong className="text-[#fbbf24]">R 或滑鼠右鍵</strong>{' '}
                      拍照，獲得 1 份「殘念」並短暫震懾鬼魂；
                      <strong className="text-[#fda4af]">每隻鬼整局僅可被拍攝一次</strong>
                      ，每次快門後皆需等待 <strong className="text-[#fbbf24]">10 秒冷卻</strong>。
                    </div>
                    <div>
                      · 持「殘念」的調查員若耗盡生命死亡，所攜帶的殘念將全數掉落於案發點，供存活隊友撿取接力。
                    </div>
                    <div>
                      · 攜帶殘念靠近惡念缺口按 <strong className="text-[#fbbf24]">F</strong>{' '}
                      即可消解缺口；消解全部缺口後，中央廣場開啟「回歸現實裂隙」，在 5 分鐘結束前衝入裂隙即獲得勝利，超時未逃脫則判定失敗。
                    </div>
                  </div>
                </div>
              </section>

              {/* Collected Case Fragments */}
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold tracking-[0.16em] text-[#d8ccb8]">
                    已回收跡象碎片
                  </h3>
                  <span className="font-mono-num text-xs text-[#e5a446]">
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
                        className={`px-3 py-2 rounded-[3px] border text-xs leading-relaxed ${
                          unlocked
                            ? 'bg-[#14100d] border-[#c98236]/45 text-[#efe4d1]'
                            : 'bg-[#0b080a] border-[#8a6554]/18 text-[#6f645b]'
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
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-7 py-3.5 border-t border-[#8a6554]/28 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-display text-xs sm:text-sm font-bold tracking-[0.16em] text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-[3px] cursor-pointer"
          >
            闔上卷宗
          </button>
        </div>
      </div>
    </div>
  );
}

