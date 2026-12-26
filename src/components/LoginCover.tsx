import { useEffect, useRef, useState, type FormEvent } from 'react';
import coverCorridorBg from '../assets/images/cover_corridor_bg_1797756052360.jpg';

interface LoginCoverProps {
  isRegistered: boolean;
  defaultNickname: string;
  isTransitioning?: boolean;
  onEnterDesk: () => void;
  onRegisterNickname: (nickname: string) => void;
}

export function LoginCover({
  isRegistered,
  defaultNickname,
  isTransitioning = false,
  onEnterDesk,
  onRegisterNickname,
}: LoginCoverProps) {
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [nickname, setNickname] = useState(defaultNickname);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setNickname(defaultNickname);
  }, [defaultNickname]);

  useEffect(() => {
    if (showRegisterModal) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 60);
      return () => clearTimeout(id);
    }
  }, [showRegisterModal]);

  const handleCoverClick = () => {
    if (showRegisterModal || isTransitioning) return;
    if (isRegistered) {
      onEnterDesk();
    } else {
      setError(null);
      setShowRegisterModal(true);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = nickname.trim().slice(0, 14);
    if (!cleaned) {
      setError('請先輸入遊戲暱稱（1 至 14 個字元）');
      return;
    }
    setError(null);
    setShowRegisterModal(false);
    onRegisterNickname(cleaned);
  };

  return (
    <div
      data-testid="login-cover"
      role="button"
      tabIndex={0}
      aria-label="點擊任意空白處繼續遊戲"
      onClick={handleCoverClick}
      onKeyDown={(e) => {
        if (showRegisterModal || isTransitioning) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleCoverClick();
        }
      }}
      className={`fixed inset-0 z-30 flex flex-col items-center justify-between overflow-hidden select-none bg-[#070608] transition-opacity duration-500 ${
        isTransitioning ? 'opacity-0 pointer-events-none' : 'opacity-100 cursor-pointer'
      }`}
    >
      {/* Existing game cover corridor background */}
      <img
        src={coverCorridorBg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-[1.02]"
      />

      {/* Atmospheric vignette & warm-dark scrim so ONLY title and bottom prompt stand out */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 44%, rgba(18, 12, 10, 0.24) 0%, rgba(7, 5, 8, 0.72) 64%, rgba(4, 3, 5, 0.94) 100%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 eerie-mist-pulse"
        style={{
          background:
            'linear-gradient(180deg, rgba(6, 4, 6, 0.65) 0%, transparent 28%, transparent 66%, rgba(5, 4, 6, 0.92) 100%)',
        }}
      />

      {/* Subtle warm lantern halo behind center title */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-[44%] h-[360px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full ${
          isTransitioning ? 'lantern-snuff-glow' : 'lantern-ambient-glow'
        }`}
        style={{
          background:
            'radial-gradient(circle, rgba(229, 148, 56, 0.19) 0%, rgba(145, 36, 36, 0.08) 48%, transparent 74%)',
        }}
      />

      {/* Spacer for optical vertical centering */}
      <div className="h-12 shrink-0" aria-hidden="true" />

      {/* Center ONLY Title */}
      <div className="relative z-10 px-6 text-center pointer-events-none">
        <h1
          className="font-display text-5xl sm:text-7xl md:text-[84px] font-black tracking-[0.28em] text-[#f5ebd6] pl-[0.28em]"
          style={{
            textShadow:
              '0 6px 32px rgba(0, 0, 0, 0.92), 0 0 42px rgba(196, 118, 40, 0.28), 0 2px 4px rgba(0, 0, 0, 0.95)',
          }}
        >
          尋跡異度
        </h1>
      </div>

      {/* Bottom ONLY Prompt Text */}
      <div className="relative z-10 pb-8 sm:pb-10 px-6 text-center pointer-events-none">
        <p
          className="text-xs sm:text-sm tracking-[0.22em] text-[#d8cbb5]/88 pl-[0.22em]"
          style={{ textShadow: '0 2px 10px rgba(0, 0, 0, 0.95)' }}
        >
          點擊任意空白處繼續遊戲。
        </p>
      </div>

      {/* First-time Nickname Registration Dialog (Medieval Folio, Local Only) */}
      {showRegisterModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="首次設定遊戲暱稱"
          data-testid="first-login-modal"
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070504]/80 cursor-default"
        >
          <form
            onSubmit={handleSubmit}
            className="medieval-leather-panel relative w-full max-w-[440px] p-3 rounded-[8px]"
          >
            <div className="medieval-parchment-page rounded-[4px] p-5 sm:p-6 space-y-5">
              <div className="space-y-1.5 text-center">
                <h2 className="font-display text-2xl font-bold tracking-[0.2em] text-[#2b1c10]">
                  尋跡異度
                </h2>
                <p className="text-xs text-[#5c4228] leading-relaxed">
                  初次進入異度檔案室，請先輸入你的遊戲暱稱。
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="first-login-nickname"
                  className="block font-display text-xs font-bold tracking-[0.14em] text-[#3e2915]"
                >
                  遊戲暱稱
                </label>
                <div className="medieval-banner-frame rounded-[5px]">
                  <input
                    ref={inputRef}
                    id="first-login-nickname"
                    data-testid="first-login-nickname"
                    type="text"
                    maxLength={14}
                    value={nickname}
                    onChange={(e) => {
                      setNickname(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="輸入 1 至 14 字暱稱"
                    className="medieval-input-parchment w-full px-3.5 py-2.5 text-sm font-medium rounded-[3px] outline-none"
                  />
                </div>
                {error && (
                  <p className="text-xs font-semibold text-[#8b241b]" role="alert">
                    {error}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="medieval-parchment-btn px-4 py-2 text-xs font-display font-bold rounded-[4px] cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="submit"
                  data-testid="first-login-confirm"
                  className="medieval-leather-btn px-6 py-2 font-display text-sm font-bold tracking-[0.2em] rounded-[4px] cursor-pointer"
                >
                  確定
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
