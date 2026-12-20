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
  online: { label: '線上', color: '#4ade80' },
  lobby: { label: '等待室', color: '#fbbf24' },
  playing: { label: '對局中', color: '#f87171' },
  offline: { label: '離線', color: '#7c7465' },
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
    <div className={`bg-[#090d14]/88 border border-[#d6c6ae]/20 rounded-xl ${compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'}`}>
      {/* Header & Own UID */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#e5a446]">
          <Users className="w-3.5 h-3.5" />
          <span>好友系統（UID）</span>
          <span className="font-mono-num text-[#a59b87] font-normal">({friends.length})</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-[#8d8575]">我的 UID</span>
          <code
            data-testid="my-player-uid"
            className="px-2 py-0.5 text-xs font-mono-num font-bold tracking-wider text-[#f5efe2] bg-[#141c29] border border-[#d6c6ae]/18 rounded"
          >
            {myUid || '--------'}
          </code>
          <button
            type="button"
            onClick={handleCopyUid}
            disabled={!myUid}
            title="複製我的 UID"
            className="p-1 text-[#c7bda8] hover:text-[#f5efe2] bg-[#182232] hover:bg-[#243248] border border-[#d6c6ae]/18 rounded transition-colors cursor-pointer disabled:opacity-40"
          >
            {copiedUid ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onRefreshFriends}
            title="重新整理好友狀態"
            className="p-1 text-[#c7bda8] hover:text-[#f5efe2] bg-[#182232] hover:bg-[#243248] border border-[#d6c6ae]/18 rounded transition-colors cursor-pointer"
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
          className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono-num uppercase tracking-wider bg-[#0d131d] text-[#f5efe2] border border-[#d6c6ae]/22 rounded-lg focus:border-[#e5a446] outline-none"
        />
        <button
          type="submit"
          disabled={targetUid.trim().length < 6}
          className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] disabled:opacity-40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          新增
        </button>
      </form>

      {/* Friends List */}
      {friends.length === 0 ? (
        <p className="text-xs text-[#7c7465] py-1">
          尚未新增好友。將上方你的 UID 分享給同伴，或輸入對方的 UID 即可互加好友並一鍵邀請進房。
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
                className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0e1522] border border-[#d6c6ae]/14 rounded-lg text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#f5efe2] truncate">{f.name}</span>
                    <span
                      className="text-[11px] font-medium shrink-0"
                      style={{ color: meta.color }}
                    >
                      {alreadyHere ? '同房間' : meta.label}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] text-[#7f7767] tracking-wider">
                    UID: {f.uid}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canInvite && (
                    <button
                      type="button"
                      onClick={() => handleInvite(f.uid)}
                      disabled={justInvited}
                      className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#091220] bg-[#60a5fa] hover:bg-[#7cb8fc] disabled:bg-[#23415f] disabled:text-[#bae6fd] rounded transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      {justInvited ? '已送出' : '邀請'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRemoveFriend(f.uid)}
                    title={`移除好友 ${f.name}`}
                    className="p-1 text-[#8d8575] hover:text-[#f87171] hover:bg-[#2b1419] rounded transition-colors cursor-pointer"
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
