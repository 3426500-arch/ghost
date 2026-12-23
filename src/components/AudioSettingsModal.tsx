import { RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import {
  DEFAULT_AUDIO_PREFS,
  type AudioPreferences,
} from '../game/audio';
import {
  BrassCornerClasps,
  InkCompassRose,
  MEDIEVAL_CLOSE_BTN_CLASS,
} from './MedievalMotifs';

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#070504]/80"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="medieval-leather-panel relative w-full max-w-[560px] max-h-[90dvh] flex flex-col rounded-[8px] p-3 sm:p-3.5">
        <BrassCornerClasps size="lg" />

        {/* Leather Header */}
        <div className="relative z-10 flex items-center justify-between gap-3 px-2.5 pt-1 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="medieval-icon-btn w-9 h-9 rounded-[4px] flex items-center justify-center text-[#f1d39b] shrink-0">
              {sfxPercent === 0 && bgmPercent === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-[0.16em] text-[#f6e8ce]">
                降燥除煩
              </h2>
              <p className="text-[11px] text-[#d1b991]">
                調節遊戲音效、背景音效與燈光視覺開關
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="關閉降燥除煩"
            data-testid="close-audio-settings"
            onClick={onClose}
            className={MEDIEVAL_CLOSE_BTN_CLASS}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Parchment Body */}
        <div className="medieval-parchment-page medieval-scroll relative z-10 flex-1 overflow-y-auto rounded-[4px] p-4 sm:p-5 space-y-5">
          {/* Volume Sliders */}
          <div className="space-y-3.5">
            <div className="medieval-card-parchment p-4 rounded-[4px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-sfx-volume"
                  className="font-display text-sm font-bold tracking-[0.1em] text-[#2b1c10]"
                >
                  遊戲音效
                </label>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xs font-bold text-[#6e3f19] min-w-[3.25rem] text-right">
                    {sfxPercent}%
                  </span>
                  <button
                    type="button"
                    onClick={onTestSfx}
                    className="medieval-parchment-btn px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer"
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
                className="medieval-range"
              />
              <p className="text-[11px] text-[#5c4228]">
                腳步聲、快門、道具互動、鬼魂警報與心跳聲之主音量。
              </p>
            </div>

            <div className="medieval-card-parchment p-4 rounded-[4px] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="slider-bgm-volume"
                  className="font-display text-sm font-bold tracking-[0.1em] text-[#2b1c10]"
                >
                  背景音效
                </label>
                <span className="font-mono-num text-xs font-bold text-[#6e3f19] min-w-[3.25rem] text-right">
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
                className="medieval-range"
              />
              <p className="text-[11px] text-[#5c4228]">
                異度空間配樂、風聲、木構回響與環境氛圍音量。
              </p>
            </div>
          </div>

          <div className="medieval-divider" aria-hidden="true" />

          {/* Checkboxes */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold tracking-[0.16em] text-[#3e2915]">
                聲音細節開關
              </span>
              <InkCompassRose className="w-7 h-7 opacity-45 pointer-events-none" />
            </div>
            <div className="space-y-2">
              {SOUND_TOGGLES.map((item) => {
                const checked = prefs[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-[4px] border cursor-pointer transition-colors ${
                      checked
                        ? 'medieval-card-parchment border-[#7b5228] text-[#2b1c10]'
                        : 'bg-[#d9c192]/45 border-[#9a7648]/40 text-[#6e5438]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => update({ [item.key]: e.target.checked })}
                      data-testid={`toggle-${item.key}`}
                      className="mt-0.5 w-4 h-4 accent-[#7a4211] shrink-0 cursor-pointer"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-xs sm:text-sm font-semibold leading-snug">
                        {item.label}
                      </div>
                      <div className="text-[11px] leading-relaxed opacity-85">
                        {item.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="medieval-divider" aria-hidden="true" />

          {/* Visual / Lighting Comfort Toggle */}
          <div className="space-y-2.5">
            <span className="font-display text-xs font-bold tracking-[0.16em] text-[#3e2915]">
              畫面與燈光開關
            </span>
            <label
              className={`flex items-start gap-3 p-3 rounded-[4px] border cursor-pointer transition-colors ${
                prefs.disableLightFlicker
                  ? 'medieval-card-parchment border-[#7b5228] text-[#2b1c10]'
                  : 'bg-[#d9c192]/45 border-[#9a7648]/40 text-[#6e5438]'
              }`}
            >
              <input
                type="checkbox"
                checked={prefs.disableLightFlicker}
                onChange={(e) => update({ disableLightFlicker: e.target.checked })}
                data-testid="toggle-disableLightFlicker"
                className="mt-0.5 w-4 h-4 accent-[#7a4211] shrink-0 cursor-pointer"
              />
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs sm:text-sm font-semibold leading-snug">
                  關閉燈光閃爍
                </div>
                <div className="text-[11px] leading-relaxed opacity-85">
                  將廢棄工廠燈管與手提油燈改為穩定常亮，避免高頻閃爍造成視覺不適。
                </div>
              </div>
            </label>
          </div>

          {/* Footer inside parchment */}
          <div className="pt-2 border-t border-[#8b663a]/30 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_AUDIO_PREFS })}
              className="medieval-parchment-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold rounded-[4px] cursor-pointer"
            >
              <BrassCornerClasps size="sm" />
              <RotateCcw className="w-3.5 h-3.5" />
              <span>恢復預設值</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="medieval-leather-btn px-6 py-2 font-display text-xs sm:text-sm font-bold tracking-[0.16em] rounded-[4px] cursor-pointer"
            >
              <BrassCornerClasps size="sm" />
              <span>確定</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
