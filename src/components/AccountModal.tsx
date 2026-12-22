import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  History,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  formatAuthErrorMessage,
  loginWithEmailPassword,
  registerWithEmailPassword,
  type SavedMatchRecord,
  type UserAccountProfile,
} from '../services/accountService';
import { MAP_CATALOG, type FriendEntry } from '../shared/types';
import { BrassCornerClasps, MEDIEVAL_CLOSE_BTN_CLASS } from './MedievalMotifs';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  authLoading: boolean;
  profile: UserAccountProfile | null;
  recentMatches: SavedMatchRecord[];
  matchesLoading: boolean;
  guestUid: string;
  guestName: string;
  guestFriends: FriendEntry[];
  onAuthSuccess: (profile: UserAccountProfile) => void;
  onLogout: () => Promise<void>;
  onUpdateCloudName: (name: string) => Promise<void>;
  onRefreshHistory: () => Promise<void>;
}

function formatDurationCompact(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function formatDateShort(ms: number): string {
  try {
    const d = new Date(ms);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${mm}/${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}

export function AccountModal({
  isOpen,
  onClose,
  authLoading,
  profile,
  recentMatches,
  matchesLoading,
  guestUid,
  guestName,
  guestFriends,
  onAuthSuccess,
  onLogout,
  onUpdateCloudName,
  onRefreshHistory,
}: AccountModalProps) {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [registerName, setRegisterName] = useState(guestName);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [editName, setEditName] = useState(profile?.displayName ?? guestName);
  const [savingName, setSavingName] = useState(false);
  const [savedNameFlash, setSavedNameFlash] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setFormError(null);
      setRegisterName(guestName);
      setEditName(profile?.displayName ?? guestName);
    }
  }, [isOpen, guestName, profile?.displayName]);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('請輸入電子郵件與密碼。');
      return;
    }
    setSubmitting(true);
    try {
      const loaded = await loginWithEmailPassword(email, password);
      setPassword('');
      setConfirmPassword('');
      onAuthSuccess(loaded);
    } catch (err) {
      setFormError(formatAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email.trim()) {
      setFormError('請輸入電子郵件信箱。');
      return;
    }
    if (password.length < 6) {
      setFormError('密碼長度需至少 6 碼以上。');
      return;
    }
    if (password !== confirmPassword) {
      setFormError('兩次輸入的密碼不一致，請重新確認。');
      return;
    }
    setSubmitting(true);
    try {
      const created = await registerWithEmailPassword({
        email,
        password,
        displayName: registerName || guestName,
        inheritPlayerUid: guestUid,
        inheritFriends: guestFriends,
      });
      setPassword('');
      setConfirmPassword('');
      onAuthSuccess(created);
    } catch (err) {
      setFormError(formatAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !editName.trim() || savingName) return;
    setSavingName(true);
    setFormError(null);
    try {
      await onUpdateCloudName(editName.trim());
      setSavedNameFlash(true);
      window.setTimeout(() => setSavedNameFlash(false), 1800);
    } catch (err) {
      setFormError(formatAuthErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const handleCopyUid = async (uid: string) => {
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setFormError(null);
    try {
      await onLogout();
    } catch (err) {
      setFormError(formatAuthErrorMessage(err));
    } finally {
      setLoggingOut(false);
    }
  };

  const stats = profile?.careerStats;
  const winRate =
    stats && stats.matchesPlayed > 0 ? Math.round((stats.wins / stats.matchesPlayed) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={profile ? '永久帳號與生涯檔案' : '帳號登入與註冊'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#070504]/82"
    >
      <div className="medieval-leather-panel relative w-full max-w-[620px] max-h-[90vh] flex flex-col rounded-[8px] p-3 sm:p-3.5">
        <BrassCornerClasps size="lg" />

        {/* Leather Header */}
        <div className="relative z-10 flex items-start justify-between gap-3 px-2.5 pt-1 pb-3 shrink-0">
          <div>
            <div className="flex items-center gap-2 text-xs font-display tracking-[0.14em] text-[#e6c07b]">
              {profile ? (
                <>
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>永久雲端檔案 · 跨版本保留</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>尋跡異度 · 帳號與密碼驗證</span>
                </>
              )}
            </div>
            <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold text-[#f6e8ce]">
              {profile ? '調查員永久帳號' : '登入或註冊永久帳號'}
            </h2>
            <p className="mt-0.5 text-xs text-[#d1b991]">
              {profile
                ? '你的永久 UID、好友清單與生涯統計均同步保存於雲端資料庫，遊戲更新不會遺失。'
                : '註冊後將自動保留固定 UID、好友名單與所有對局生涯數據；亦可直接以訪客身分試玩。'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉帳號視窗"
            className={MEDIEVAL_CLOSE_BTN_CLASS}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Parchment Body */}
        <div className="medieval-parchment-page medieval-scroll relative z-10 flex-1 overflow-y-auto rounded-[4px] p-4 sm:p-5 space-y-5">
          {formError && (
            <div
              role="alert"
              className="medieval-wax-badge px-3.5 py-2.5 text-xs leading-relaxed rounded-[4px]"
            >
              {formError}
            </div>
          )}

          {authLoading ? (
            <div className="py-10 text-center text-sm font-semibold text-[#5a4027]">
              正在驗證雲端帳號狀態…
            </div>
          ) : profile ? (
            /* === LOGGED-IN PROFILE & CAREER STATS === */
            <div className="space-y-5">
              {/* Account Identity Card */}
              <div className="medieval-card-parchment p-4 rounded-[4px] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-[#6a4e32]">登入信箱</div>
                    <div className="text-sm font-bold text-[#2b1c10] truncate">{profile.email}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="medieval-input-well rounded-[4px] px-2.5 py-1 text-right">
                      <div className="text-[10px] text-[#b89b6e]">永久固定 UID</div>
                      <div className="font-mono-num text-sm font-bold tracking-wider text-[#f7ead0]">
                        {profile.playerUid}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyUid(profile.playerUid)}
                      className="medieval-icon-btn flex items-center gap-1 px-2.5 py-2 text-xs font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                    >
                      {copiedUid ? (
                        <Check className="w-3.5 h-3.5 text-[#a7e3b6]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedUid ? '已複製' : '複製'}
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={handleSaveName}
                  className="flex flex-wrap items-end gap-2 pt-2.5 border-t border-[#8b663a]/30"
                >
                  <div className="flex-1 min-w-[160px]">
                    <label htmlFor="cloud-nickname" className="block text-[11px] font-semibold text-[#5a4027] mb-1">
                      帳號顯示名稱（雲端同步）
                    </label>
                    <input
                      id="cloud-nickname"
                      type="text"
                      maxLength={14}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="medieval-input-parchment w-full px-3 py-1.5 text-sm font-medium rounded-[3px] outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingName || !editName.trim() || editName.trim() === profile.displayName}
                    className="medieval-leather-btn flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-display font-bold disabled:opacity-40 rounded-[4px] whitespace-nowrap cursor-pointer"
                  >
                    {savedNameFlash ? <Check className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    {savingName ? '儲存中…' : savedNameFlash ? '已同步' : '更新暱稱'}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    disabled={loggingOut}
                    className="medieval-wax-badge flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {loggingOut ? '登出中…' : '登出切換訪客'}
                  </button>
                </form>
              </div>

              {/* Career Stats Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#5a4027]">
                  <span className="font-display font-bold tracking-wider text-[#2b1c10]">
                    生涯累計統計
                  </span>
                  <span className="font-mono-num font-bold text-[#6e3f19]">
                    總勝率 {winRate}%（{stats?.wins ?? 0} 勝 / {stats?.losses ?? 0} 敗）
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">總對局數</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#2b1c10]">
                      {stats?.matchesPlayed ?? 0} 場
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計存活時間</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#1f5e3b]">
                      {formatDurationCompact(stats?.totalSurvivalTime ?? 0)}
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計被鬼追時間</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#8b241b]">
                      {formatDurationCompact(stats?.totalChasedTime ?? 0)}
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計使用道具</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#7a4416]">
                      {stats?.totalItemsUsed ?? 0} 次
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計攝取殘念</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#8a5210]">
                      {stats?.totalPhotosTaken ?? 0} 次
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計消解缺口</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#1f5e3b]">
                      {stats?.totalBreachesSealed ?? 0} 個
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">遊魂捕獲次數</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#2d4a5e]">
                      {stats?.totalGhostCaptures ?? 0} 次
                    </div>
                  </div>
                  <div className="medieval-card-parchment p-2.5 rounded-[4px]">
                    <div className="text-[11px] text-[#694d30]">累計移動距離</div>
                    <div className="mt-0.5 font-mono-num text-lg font-bold text-[#3e2915]">
                      {Math.round(stats?.totalDistanceTraveled ?? 0)} m
                    </div>
                  </div>
                </div>
              </div>

              {/* Recent Matches */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-display font-bold tracking-wider text-[#2b1c10]">
                    <History className="w-3.5 h-3.5 text-[#7a4416]" />
                    <span>近期對局紀錄（最近 {recentMatches.length} 場）</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshHistory}
                    disabled={matchesLoading}
                    className="medieval-parchment-btn flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-[3px] whitespace-nowrap cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${matchesLoading ? 'animate-spin' : ''}`} />
                    重新整理
                  </button>
                </div>
                <div className="medieval-scroll space-y-1.5 max-h-52 overflow-y-auto pr-1">
                  {matchesLoading && recentMatches.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#694d30]">載入雲端對局紀錄中…</div>
                  ) : recentMatches.length === 0 ? (
                    <div className="py-6 text-center text-xs text-[#694d30] medieval-card-parchment rounded-[4px]">
                      尚無雲端對局紀錄，完成一場單人或多人遊戲後將自動寫入。
                    </div>
                  ) : (
                    recentMatches.map((m) => (
                      <div
                        key={m.id}
                        className="medieval-card-parchment flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[4px] text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-display font-bold shrink-0 ${
                              m.iWon ? 'text-[#1f5e3b]' : 'text-[#8b241b]'
                            }`}
                          >
                            {m.iWon ? '勝' : '敗'}
                          </span>
                          <span className="text-[#2b1c10] font-bold truncate">
                            {MAP_CATALOG[m.mapId]?.name ?? m.mapId}
                          </span>
                          <span className="text-[#5c432a] shrink-0">
                            {m.mode === 'solo' ? '單人' : '多人'} · {m.role === 'ghost_P' ? '異度遊魂' : '調查員'}
                          </span>
                        </div>
                        <div className="font-mono-num text-[11px] text-[#4f3720] flex items-center gap-2.5 shrink-0">
                          {m.role === 'ghost_P' ? (
                            <span>捕獲 {m.ghostCaptures} · 追擊 {formatDurationCompact(m.chasedTime)}</span>
                          ) : (
                            <span>
                              存活 {formatDurationCompact(m.survivalTime)} · 被追 {formatDurationCompact(m.chasedTime)} · 道具 {m.itemsUsed}
                            </span>
                          )}
                          <span className="text-[#6d5236]">{formatDateShort(m.createdAtMs)}</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            /* === GUEST VIEW: LOGIN / REGISTER TABS === */
            <div className="space-y-4">
              {/* Current Guest Status Strip */}
              <div className="medieval-card-parchment flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[4px] text-xs">
                <span className="text-[#4f3720]">
                  目前為訪客試玩 · 暫時 UID：
                  <span className="font-mono-num text-[#7a4211] font-bold ml-1">{guestUid}</span>
                </span>
                <span className="text-[11px] text-[#6d5236]">註冊後自動繼承此 UID 與好友</span>
              </div>

              {/* Tab Bar */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab('login');
                    setFormError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs font-display font-bold tracking-wider rounded-[4px] cursor-pointer transition-colors ${
                    tab === 'login'
                      ? 'medieval-leather-btn'
                      : 'medieval-parchment-btn'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  登入永久帳號
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setFormError(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs font-display font-bold tracking-wider rounded-[4px] cursor-pointer transition-colors ${
                    tab === 'register'
                      ? 'medieval-leather-btn'
                      : 'medieval-parchment-btn'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  註冊新帳號
                </button>
              </div>

              {tab === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-3.5">
                  <div>
                    <label htmlFor="auth-login-email" className="block text-xs font-semibold text-[#3e2915] mb-1">
                      電子郵件信箱
                    </label>
                    <input
                      id="auth-login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="medieval-input-parchment w-full px-3 py-2 text-sm rounded-[3px] outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-login-password" className="block text-xs font-semibold text-[#3e2915] mb-1">
                      登入密碼
                    </label>
                    <div className="relative">
                      <input
                        id="auth-login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="請輸入密碼"
                        className="medieval-input-parchment w-full pl-3 pr-10 py-2 text-sm rounded-[3px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? '隱藏密碼' : '顯示密碼'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6d5236] hover:text-[#2b1c10] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="medieval-leather-btn flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-display font-bold disabled:opacity-50 rounded-[4px] cursor-pointer"
                    >
                      <BrassCornerClasps size="sm" />
                      <LogIn className="w-4 h-4" />
                      <span>{submitting ? '登入驗證中…' : '登入並同步帳號資料'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="medieval-parchment-btn px-4 py-2.5 text-xs font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                    >
                      繼續以訪客試玩
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label htmlFor="auth-reg-name" className="block text-xs font-semibold text-[#3e2915] mb-1">
                      調查員暱稱（最多 14 字）
                    </label>
                    <input
                      id="auth-reg-name"
                      type="text"
                      maxLength={14}
                      value={registerName}
                      onChange={(e) => setRegisterName(e.target.value)}
                      placeholder="夜行探險者"
                      className="medieval-input-parchment w-full px-3 py-2 text-sm rounded-[3px] outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-reg-email" className="block text-xs font-semibold text-[#3e2915] mb-1">
                      電子郵件信箱
                    </label>
                    <input
                      id="auth-reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="medieval-input-parchment w-full px-3 py-2 text-sm rounded-[3px] outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-reg-pass" className="block text-xs font-semibold text-[#3e2915] mb-1">
                        設定密碼（至少 6 碼）
                      </label>
                      <input
                        id="auth-reg-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="輸入密碼"
                        className="medieval-input-parchment w-full px-3 py-2 text-sm rounded-[3px] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-reg-pass2" className="block text-xs font-semibold text-[#3e2915] mb-1">
                        確認密碼
                      </label>
                      <input
                        id="auth-reg-pass2"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="再次輸入密碼"
                        className="medieval-input-parchment w-full px-3 py-2 text-sm rounded-[3px] outline-none"
                      />
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-[#5a4027] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPassword}
                      onChange={(e) => setShowPassword(e.target.checked)}
                      className="accent-[#7a4211]"
                    />
                    顯示密碼
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="medieval-leather-btn flex-1 flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-display font-bold disabled:opacity-50 rounded-[4px] cursor-pointer"
                    >
                      <BrassCornerClasps size="sm" />
                      <UserPlus className="w-4 h-4" />
                      <span>{submitting ? '建立帳號中…' : '建立永久帳號並保存資料'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="medieval-parchment-btn px-4 py-2.5 text-xs font-bold rounded-[4px] whitespace-nowrap cursor-pointer"
                    >
                      繼續以訪客試玩
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
