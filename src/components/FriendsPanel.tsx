import { useState } from 'react';
import { Check, Copy, RefreshCw, Send, Trash2, UserPlus, Users } from 'lucide-react';
import type { FriendPresenceStatus, FriendStatusInfo } from '../shared/types';
import { BrassCornerClasps } from './MedievalMotifs';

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
  online: { label: '線上', color: '#1f5e3b' },
  lobby: { label: '等待室', color: '#8a5210' },
  playing: { label: '對局中', color: '#8b241b' },
  offline: { label: '離線', color: '#6f5841' },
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
    <div className="medieval-leather-panel rounded-[6px] p-2.5 sm:p-3 flex flex-col h-full">
      <BrassCornerClasps size="md" />

      {/* Leather Header Strip: People Icon + UID Well + Copy/Refresh Square Bronze Buttons */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-2 pb-2.5 pt-0.5">
        <div className="flex items-center gap-2 text-xs font-display font-bold tracking-[0.12em] text-[#f4e6cb]">
          <Users className="w-4 h-4 text-[#e0bc7e] shrink-0" />
          <span>同行名冊</span>
          <span className="font-mono-num text-[11px] text-[#cbb289] font-normal">
            ({friends.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="medieval-input-well rounded-[4px] px-2.5 py-1 flex items-center gap-1.5">
            <span className="text-[10px] tracking-wider text-[#b89b6e]">UID</span>
            <code
              data-testid="my-player-uid"
              className="text-xs font-mono-num font-bold tracking-widest text-[#f7ead0]"
            >
              {myUid || '--------'}
            </code>
          </div>
          <button
            type="button"
            onClick={handleCopyUid}
            disabled={!myUid}
            aria-label="複製我的 UID"
            title="複製我的 UID"
            className="medieval-icon-btn w-7 h-7 rounded-[4px] flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            {copiedUid ? (
              <Check className="w-3.5 h-3.5 text-[#a7e3b6]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onRefreshFriends}
            aria-label="重新整理好友狀態"
            title="重新整理好友狀態"
            className="medieval-icon-btn w-7 h-7 rounded-[4px] flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Aged Parchment Inner Page */}
      <div
        className={`relative z-10 flex-1 medieval-parchment-page rounded-[4px] flex flex-col ${
          compact ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-4 space-y-3'
        }`}
      >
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
            className="medieval-input-parchment flex-1 min-w-0 px-3 py-2 text-xs font-mono-num uppercase tracking-wider rounded-[3px] outline-none"
          />
          <button
            type="submit"
            disabled={targetUid.trim().length < 6}
            className="medieval-leather-btn flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-bold tracking-[0.1em] rounded-[4px] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrassCornerClasps size="sm" />
            <UserPlus className="w-3.5 h-3.5" />
            <span>新增</span>
          </button>
        </form>

        <div className="medieval-divider" aria-hidden="true" />

        {/* Friends List */}
        {friends.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-4 px-2 text-center">
            <p className="text-xs leading-relaxed text-[#5c432a]">
              尚未登錄同行者。將上方你的 UID 交給同伴，或輸入對方的 UID 即可互加好友並一鍵召喚進房。
            </p>
          </div>
        ) : (
          <div
            className={`medieval-scroll divide-y divide-[#8b663a]/28 overflow-y-auto pr-1 ${
              compact ? 'max-h-36' : 'max-h-56'
            }`}
          >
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
                  className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-1 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display font-bold text-[#2b1c10] truncate">
                        {f.name}
                      </span>
                      <span aria-hidden="true" className="text-[#8d6e48]">
                        ·
                      </span>
                      <span
                        className="text-[11px] font-semibold shrink-0"
                        style={{ color: meta.color }}
                      >
                        {alreadyHere ? '同房間' : meta.label}
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] text-[#6d5236] tracking-wider">
                      UID: {f.uid}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canInvite && (
                      <button
                        type="button"
                        onClick={() => handleInvite(f.uid)}
                        disabled={justInvited}
                        className="medieval-wax-badge flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-[3px] transition-opacity disabled:opacity-65 whitespace-nowrap cursor-pointer"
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
                      className="p-1.5 text-[#7a5b3b] hover:text-[#8b241b] hover:bg-[#b58c55]/25 rounded-[3px] transition-colors cursor-pointer"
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
    </div>
  );
}
