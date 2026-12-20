import { useState } from 'react';
import { Check, Copy, RefreshCw, Send, Trash2, UserPlus, Users } from 'lucide-react';
import type { FriendPresenceStatus, FriendStatusInfo } from '../shared/types';

interface FriendsPanelProps {
  myUid: string;
  friends: FriendStatusInfo[];
  inRoomCode?: string | null;
  onAddFriend: (targetUid: string) => void;
  onRemoveFriend: (targetUid: string) => void;
  onRefreshFriends: () => void;
  onInviteFriend?: (targetUid: string) => void;
  compact?: boolean;
}

const STATUS_META: Record<FriendPresenceStatus, { label: string; color: string }> = {
  online: { label: '線上', color: '#86efac' },
  lobby: { label: '等待室', color: '#e5a446' },
  playing: { label: '對局中', color: '#fb7185' },
  offline: { label: '離線', color: '#786d64' },
};

export function FriendsPanel({
  myUid,
  friends,
  inRoomCode = null,
  onAddFriend,
  onRemoveFriend,
  onRefreshFriends,
  onInviteFriend,
  compact = false,
}: FriendsPanelProps) {
  const [targetUid, setTargetUid] = useState('');
  const [copiedUid, setCopiedUid] = useState(false);
  const [invitedUid, setInvitedUid] = useState<string | null>(null);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(myUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      // Ignore clipboard denial in restricted iframe
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = targetUid.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 6) return;
    onAddFriend(cleaned);
    setTargetUid('');
  };

  const handleInvite = (uid: string) => {
    if (!onInviteFriend) return;
    onInviteFriend(uid);
    setInvitedUid(uid);
    window.setTimeout(() => {
      setInvitedUid((prev) => (prev === uid ? null : prev));
    }, 2200);
  };

  return (
    <div
      className={`horror-ink-well rounded-[4px] border-[#9a6a5e]/28 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
    >
      {/* Header & Own UID */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#8a5d52]/20">
        <div className="flex items-center gap-2 text-xs font-display font-bold tracking-wider text-[#e2b483]">
          <Users className="w-3.5 h-3.5 text-[#be123c]" />
          <span>同行名冊 · 好友 UID</span>
          <span className="font-mono-num text-[#988a7c] font-normal">({friends.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[#8f8275]">我的 UID</span>
          <code
            data-testid="my-player-uid"
            className="px-2 py-0.5 text-xs font-mono-num font-bold tracking-wider text-[#f3e8d6] bg-[#160e10] border border-[#9c6d56]/32 rounded-[3px]"
          >
            {myUid || '--------'}
          </code>
          <button
            type="button"
            onClick={handleCopyUid}
            disabled={!myUid}
            aria-label="複製我的 UID"
            title="複製我的 UID"
            className="p-1.5 text-[#c7b7a4] hover:text-[#fdf4e3] bg-[#1a1113] hover:bg-[#2a191d] border border-[#8f6659]/30 rounded-[3px] transition-colors cursor-pointer disabled:opacity-40"
          >
            {copiedUid ? <Check className="w-3.5 h-3.5 text-[#86efac]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onRefreshFriends}
            aria-label="重新整理好友狀態"
            title="重新整理好友狀態"
            className="p-1.5 text-[#c7b7a4] hover:text-[#fdf4e3] bg-[#1a1113] hover:bg-[#2a191d] border border-[#8f6659]/30 rounded-[3px] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Add Friend by UID Form */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <label htmlFor="add-friend-uid" className="sr-only">
          輸入好友 UID
        </label>
        <input
          id="add-friend-uid"
          type="text"
          maxLength={10}
          value={targetUid}
          onChange={(e) => setTargetUid(e.target.value.toUpperCase())}
          placeholder="輸入好友 8 碼 UID 新增"
          className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-num uppercase tracking-wider bg-[#070506] text-[#f3e8d6] placeholder:text-[#6f645c] border border-[#8a6554]/30 rounded-[3px] focus:border-[#be123c] outline-none"
        />
        <button
          type="submit"
          disabled={targetUid.trim().length < 6}
          className="flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-[#fff3e0] bg-[#7c2d12] hover:bg-[#9a3412] border border-[#d97706]/45 disabled:opacity-40 rounded-[3px] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          新增
        </button>
      </form>

      {/* Friends List */}
      {friends.length === 0 ? (
        <p className="text-xs text-[#887c71] leading-relaxed py-1">
          尚未登錄同行者。將上方你的 UID 交給同伴，或輸入對方的 UID 即可互加好友並一鍵召喚進房。
        </p>
      ) : (
        <div className={`space-y-1.5 overflow-y-auto pr-1 ${compact ? 'max-h-32' : 'max-h-48'}`}>
          {friends.map((f) => {
            const meta = STATUS_META[f.status];
            const canInvite =
              Boolean(inRoomCode) &&
              Boolean(onInviteFriend) &&
              f.status !== 'offline' &&
              f.roomCode !== inRoomCode;
            const alreadyHere = Boolean(inRoomCode) && f.roomCode === inRoomCode;
            const justInvited = invitedUid === f.uid;

            return (
              <div
                key={f.uid}
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#120b0d] border border-[#8c5d56]/24 rounded-[3px] text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#f3e8d6] truncate">{f.name}</span>
                    <span aria-hidden="true" className="text-[#5e4d48]">·</span>
                    <span
                      className="text-[11px] font-medium shrink-0"
                      style={{ color: meta.color }}
                    >
                      {alreadyHere ? '同房間' : meta.label}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[#83766c] tracking-wider">
                    UID: {f.uid}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canInvite && (
                    <button
                      type="button"
                      onClick={() => handleInvite(f.uid)}
                      disabled={justInvited}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#fff1f2] bg-[#881337] hover:bg-[#9f1239] border border-[#e11d48]/45 disabled:bg-[#2e1218] disabled:text-[#fda4af] rounded-[3px] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      {justInvited ? '已送出' : '邀請'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveFriend(f.uid)}
                    aria-label={`移除好友 ${f.name}`}
                    title={`移除好友 ${f.name}`}
                    className="p-1.5 text-[#8f8075] hover:text-[#fb7185] hover:bg-[#2c1117] rounded-[3px] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
