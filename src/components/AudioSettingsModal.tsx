import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import {
  DEFAULT_AUDIO_PREFS,
  type AudioPreferences,
} from '../game/audio';

interface AudioSettingsModalProps {
  prefs: AudioPreferences;
  onChange: (next: AudioPreferences) => void;
  onTestSfx: () => void;
  onClose: () => void;
}

const SOUND_TOGGLES: Array<{
  key: keyof Pick<
    AudioPreferences,
    'enableAmbient' | 'enableHeartbeat' | 'enableFootsteps' | 'enableAlerts'
  >;
  label: string;
  desc: string;
}> = [
  {
    key: 'enableAmbient',
    label: '環境背景音（風聲、木頭聲、空間殘響）',
    desc: '書桌微光與異度場域的低頻風聲、結構吱嘎聲及空間回響。',
  },
  {
    key: 'enableHeartbeat',
    label: '心跳與壓迫感音效',
    desc: '鬼魂接近時的緊張心跳脈動、耳鳴與空間低頻壓迫濾波。',
  },
  {
    key: 'enableFootsteps',
    label: '腳步聲與互動音效',
    desc: '移動踏步、拾取道具、啟動機關、拍照快門與書桌物品操作聲。',
  },
  {
    key: 'enableAlerts',
    label: '鬼魂警報與突襲音效',
    desc: '鬼魂發現蹤跡、進入狂暴狀態、惡念缺口警報與受擊驚嚇音效。',
  },
];

export function AudioSettingsModal({
  prefs,
  onChange,
  onTestSfx,
  onClose,
}: AudioSettingsModalProps) {
  const sfxPercent = Math.round(prefs.sfxVolume * 100);
  const bgmPercent = Math.round(prefs.bgmVolume * 100);

  const update = (patch: Partial<AudioPreferences>) => {
    onChange({ ...prefs, ...patch });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="降燥除煩 音效設定"
      data-testid="audio-settings-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050407]/82"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[540px] max-h-[90dvh] flex flex-col horror-chamber-panel rounded-[4px] border border-[#9c6c30]/45">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-[#8a6554]/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[3px] bg-[#1a0e0b] border border-[#c98236]/45 flex items-center justify-center text-[#e5a446] shrink-0">
              {sfxPercent === 0 && bgmPercent === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-[0.16em] text-[#f5ebd9]">
                降燥除煩
              </h2>
              <p className="text-[11px] text-[#9b8d7e]">
                調節遊戲音效、背景音效與細部聽覺開關
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉降燥除煩"
            data-testid="close-audio-settings"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#170f11] hover:bg-[#2a171b] border border-[#8a6554]/35 text-[#d4c4ae] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Volume Sliders */}
          <div className="space-y-4">
            <div className="p-4 horror-ink-well rounded-[3px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-sfx-volume"
                  className="font-display text-sm font-bold tracking-[0.1em] text-[#f2e7d4]"
                >
                  遊戲音效
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs text-[#e5a446] min-w-[3.25rem] text-right">
                    {sfxPercent}%
                  </span>
                  <button
                    type="button"
                    onClick={onTestSfx}
                    className="px-2 py-1 text-[11px] text-[#d8c8b2] hover:text-[#fff6e6] bg-[#1e1410] hover:bg-[#312018] border border-[#c98236]/40 rounded-[2px] cursor-pointer"
                  >
                    試聽
                  </button>
                </div>
              </div>
              <input
                id="slider-sfx-volume"
                data-testid="slider-sfx-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={sfxPercent}
                onChange={(e) => update({ sfxVolume: Number(e.target.value) / 100 })}
                className="w-full h-2 accent-[#c98236] cursor-pointer bg-[#2a1f1b] rounded-full"
              />
              <p className="text-[11px] text-[#8f8274]">
                腳步聲、快門、道具互動、鬼魂警報與心跳聲之主音量。
              </p>
            </div>

            <div className="p-4 horror-ink-well rounded-[3px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-bgm-volume"
                  className="font-display text-sm font-bold tracking-[0.1em] text-[#f2e7d4]"
                >
                  背景音效
                </label>
                <span className="font-mono-num text-xs text-[#e5a446] min-w-[3.25rem] text-right">
                  {bgmPercent}%
                </span>
              </div>
              <input
                id="slider-bgm-volume"
                data-testid="slider-bgm-volume"
                type="range"
                min={0}
                max={100}
                step={1}
                value={bgmPercent}
                onChange={(e) => update({ bgmVolume: Number(e.target.value) / 100 })}
                className="w-full h-2 accent-[#c98236] cursor-pointer bg-[#2a1f1b] rounded-full"
              />
              <p className="text-[11px] text-[#8f8274]">
                異度空間配樂、風聲、木構回響與環境氛圍音量。
              </p>
            </div>
          </div>

          <div className="horror-blood-rule" />

          {/* Checkboxes */}
          <div className="space-y-2.5">
            <div className="font-display text-xs font-bold tracking-[0.16em] text-[#c98236]">
              聲音細節開關
            </div>
            <div className="space-y-2">
              {SOUND_TOGGLES.map((item) => {
                const checked = prefs[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-[3px] border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#19110e] border-[#c98236]/45 text-[#f5ebd9]'
                        : 'bg-[#0e0a0b] border-[#8a6554]/22 text-[#8f8274]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => update({ [item.key]: e.target.checked })}
                      data-testid={`toggle-${item.key}`}
                      className="mt-0.5 w-4 h-4 accent-[#c98236] shrink-0 cursor-pointer"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs sm:text-sm font-medium leading-snug">
                        {item.label}
                      </div>
                      <div className="text-[11px] leading-relaxed text-[#948678]">
                        {item.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#8a6554]/28 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_AUDIO_PREFS })}
            className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#b8a998] hover:text-[#f5ebd9] bg-[#160f11] hover:bg-[#24161a] border border-[#8a6554]/30 rounded-[3px] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢復預設值
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-display text-xs sm:text-sm font-bold tracking-[0.16em] text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-[3px] cursor-pointer"
          >
            確定
          </button>
        </div>
      </div>
    </div>
  );
}
