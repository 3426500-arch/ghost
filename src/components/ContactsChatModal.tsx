import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  MessageSquare,
  Search,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  type CloudChatMessage,
  type CloudFriendRequest,
  type CloudFriendship,
  type DirectoryUser,
  sanitizeSearchUid,
} from '../services/socialService';
import type {
  FriendStatusInfo,
  WsChatMessage,
  WsFriendRequestItem,
  WsLookupUserResult,
} from '../shared/types';

type ContactsTab = 'friends' | 'search' | 'requests';

export interface ContactsChatModalProps {
  isOpen: boolean;
  myUid: string;
  myName: string;
  myAuthUid: string | null;
  isCloudLinked: boolean;
  activeRoomCode: string | null;
  // Cloud Firestore social state (used when isCloudLinked)
  cloudFriendships: CloudFriendship[];
  cloudIncomingRequests: CloudFriendRequest[];
  cloudOutgoingRequests: CloudFriendRequest[];
  cloudActiveMessages: CloudChatMessage[];
  activeCloudPairId: string | null;
  onSelectCloudPair: (pairId: string | null) => void;
  onCloudLookupUid: (uid: string) => Promise<DirectoryUser | null>;
  onCloudSendRequest: (target: DirectoryUser) => Promise<void>;
  onCloudRespondRequest: (req: CloudFriendRequest, accept: boolean) => Promise<void>;
  onCloudRemoveFriendship: (pairId: string) => Promise<void>;
  onCloudSendMessage: (pairId: string, text: string) => Promise<void>;
  // WebSocket live relay fallback (used for nickname-only unlinked users)
  wsFriends: FriendStatusInfo[];
  wsIncomingRequests: WsFriendRequestItem[];
  wsOutgoingRequests: WsFriendRequestItem[];
  wsLookupResult: WsLookupUserResult | null;
  wsChatMessagesByUid: Record<string, WsChatMessage[]>;
  onWsLookupUid: (uid: string) => void;
  onWsSendRequest: (targetUid: string) => void;
  onWsRespondRequest: (requestId: string, accept: boolean) => void;
  onWsRemoveFriend: (targetUid: string) => void;
  onWsOpenChat: (targetUid: string) => void;
  onWsSendMessage: (targetUid: string, text: string) => void;
  // Shared actions
  onInviteFriend: (targetUid: string) => void;
  onOpenAccountModal: () => void;
  onClose: () => void;
}

const STATUS_DOT: Record<FriendStatusInfo['status'], { color: string; label: string }> = {
  online: { color: '#34d399', label: '在線' },
  lobby: { color: '#fbbf24', label: '等待室' },
  playing: { color: '#fb7185', label: '對局中' },
  offline: { color: '#6b7280', label: '離線' },
};

function formatTime(tsMs: number): string {
  const d = new Date(tsMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function ContactsChatModal({
  isOpen,
  myUid,
  myName,
  myAuthUid,
  isCloudLinked,
  activeRoomCode,
  cloudFriendships,
  cloudIncomingRequests,
  cloudOutgoingRequests,
  cloudActiveMessages,
  activeCloudPairId,
  onSelectCloudPair,
  onCloudLookupUid,
  onCloudSendRequest,
  onCloudRespondRequest,
  onCloudRemoveFriendship,
  onCloudSendMessage,
  wsFriends,
  wsIncomingRequests,
  wsOutgoingRequests,
  wsLookupResult,
  wsChatMessagesByUid,
  onWsLookupUid,
  onWsSendRequest,
  onWsRespondRequest,
  onWsRemoveFriend,
  onWsOpenChat,
  onWsSendMessage,
  onInviteFriend,
  onOpenAccountModal,
  onClose,
}: ContactsChatModalProps) {
  const [tab, setTab] = useState<ContactsTab>('friends');
  const [copiedUid, setCopiedUid] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [cloudSearchDone, setCloudSearchDone] = useState(false);
  const [cloudSearchResult, setCloudSearchResult] = useState<DirectoryUser | null>(null);
  const [wsSearchDone, setWsSearchDone] = useState(false);
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);
  const [activeWsFriendUid, setActiveWsFriendUid] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const pendingCount = isCloudLinked
    ? cloudIncomingRequests.length
    : wsIncomingRequests.length;

  const wsFriendMap = useMemo(() => {
    const map = new Map<string, FriendStatusInfo>();
    for (const f of wsFriends) map.set(f.uid, f);
    return map;
  }, [wsFriends]);

  const activeCloudFriendship = useMemo(
    () => cloudFriendships.find((f) => f.pairId === activeCloudPairId) ?? null,
    [cloudFriendships, activeCloudPairId],
  );

  const activeWsFriend = useMemo(
    () => (activeWsFriendUid ? wsFriendMap.get(activeWsFriendUid) ?? null : null),
    [wsFriendMap, activeWsFriendUid],
  );

  const currentMessages = useMemo(() => {
    if (isCloudLinked) {
      return cloudActiveMessages.map((m) => ({
        id: m.id,
        mine: m.senderAuthUid === myAuthUid,
        senderName: m.senderName,
        text: m.text,
        createdAtMs: m.createdAtMs,
      }));
    }
    if (!activeWsFriendUid) return [];
    return (wsChatMessagesByUid[activeWsFriendUid] ?? []).map((m) => ({
      id: m.id,
      mine: m.fromUid === myUid,
      senderName: m.fromName,
      text: m.text,
      createdAtMs: m.createdAt,
    }));
  }, [isCloudLinked, cloudActiveMessages, myAuthUid, activeWsFriendUid, wsChatMessagesByUid, myUid]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages.length, activeCloudPairId, activeWsFriendUid]);

  if (!isOpen) return null;

  const showNotice = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setNotice({ text, tone });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(myUid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 1800);
    } catch {
      showNotice('無法自動複製，請手動選取 UID', 'err');
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeSearchUid(searchInput);
    if (cleaned.length < 6) {
      showNotice('請輸入 6 至 10 碼有效 UID', 'err');
      return;
    }
    setNotice(null);
    if (isCloudLinked) {
      setSearching(true);
      setCloudSearchDone(false);
      try {
        const res = await onCloudLookupUid(cleaned);
        setCloudSearchResult(res);
        setCloudSearchDone(true);
      } catch (err) {
        showNotice(err instanceof Error ? err.message : '搜尋失敗，請稍後再試', 'err');
      } finally {
        setSearching(false);
      }
    } else {
      setWsSearchDone(true);
      onWsLookupUid(cleaned);
    }
  };

  const handleSelectCloudFriend = (pairId: string) => {
    onSelectCloudPair(pairId);
    setChatDraft('');
  };

  const handleSelectWsFriend = (uid: string) => {
    setActiveWsFriendUid(uid);
    setChatDraft('');
    onWsOpenChat(uid);
  };

  const handleSendChat = async () => {
    const trimmed = chatDraft.trim();
    if (!trimmed || sending) return;
    if (isCloudLinked) {
      if (!activeCloudPairId) return;
      setSending(true);
      try {
        await onCloudSendMessage(activeCloudPairId, trimmed);
        setChatDraft('');
      } catch (err) {
        showNotice(err instanceof Error ? err.message : '傳送訊息失敗', 'err');
      } finally {
        setSending(false);
      }
    } else {
      if (!activeWsFriendUid) return;
      onWsSendMessage(activeWsFriendUid, trimmed);
      setChatDraft('');
    }
  };

  const handleChatKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSendChat();
    }
  };

  const getCloudSearchRelation = (target: DirectoryUser) => {
    if (target.ownerUid === myAuthUid || target.playerUid === myUid) return 'self';
    if (cloudFriendships.some((f) => f.friendAuthUid === target.ownerUid)) return 'friend';
    if (cloudOutgoingRequests.some((r) => r.toAuthUid === target.ownerUid)) return 'outgoing';
    if (cloudIncomingRequests.some((r) => r.fromAuthUid === target.ownerUid)) return 'incoming';
    return 'none';
  };

  const getWsSearchRelation = (target: WsLookupUserResult) => {
    if (target.uid === myUid) return 'self';
    if (wsFriends.some((f) => f.uid === target.uid)) return 'friend';
    if (wsOutgoingRequests.some((r) => r.toUid === target.uid && r.status === 'pending')) {
      return 'outgoing';
    }
    if (wsIncomingRequests.some((r) => r.fromUid === target.uid && r.status === 'pending')) {
      return 'incoming';
    }
    return 'none';
  };

  const hasActiveChat = isCloudLinked ? Boolean(activeCloudFriendship) : Boolean(activeWsFriend);
  const activeChatTitle = isCloudLinked
    ? activeCloudFriendship?.friendName ?? ''
    : activeWsFriend?.name ?? '';
  const activeChatUid = isCloudLinked
    ? activeCloudFriendship?.friendPlayerUid ?? ''
    : activeWsFriend?.uid ?? '';
  const activeChatStatus: FriendStatusInfo['status'] = activeChatUid
    ? wsFriendMap.get(activeChatUid)?.status ?? 'offline'
    : 'offline';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="聯繫人 好友與聊天室"
      data-testid="contacts-chat-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#050407]/84"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-[880px] h-[min(86dvh,640px)] flex flex-col horror-chamber-panel rounded-[4px] border border-[#9c6c30]/45 shadow-[0_28px_72px_rgba(0,0,0,0.92)]">
        {/* Header + Own UID */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#8a6554]/30 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-[3px] bg-[#1a0e0b] border border-[#c98236]/45 flex items-center justify-center text-[#e5a446] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f5ebd9]">
                聯繫人
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#a59583]">
                <span>{myName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-[#e5a446]" data-testid="contacts-my-uid">
                  UID: {myUid}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] rounded-[2px] bg-[#1d140f] hover:bg-[#312116] border border-[#9c6c30]/35 text-[#dfd0b8] cursor-pointer"
                >
                  {copiedUid ? (
                    <Check className="w-3 h-3 text-[#86efac]" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {copiedUid ? '已複製' : '複製'}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-contacts"
            aria-label="關閉聯繫人"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-[#170f11] hover:bg-[#2a171b] border border-[#8a6554]/35 text-[#d4c4ae] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cloud sync mode hint for nickname-only users */}
        {!isCloudLinked && (
          <div className="px-5 py-2 bg-[#1e120b] border-b border-[#c98236]/28 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#d9c39e] shrink-0">
            <span>
              目前為即時連線模式（雙方皆在線時可搜尋與聊天）。若要跨裝置永久保存好友與離線收信，請連結雲端帳號。
            </span>
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#7c2d12] hover:bg-[#9a3412] text-[#fff6e6] border border-[#e5a446]/40 rounded-[3px] cursor-pointer shrink-0"
            >
              <KeyRound className="w-3 h-3" />
              連結雲端帳號
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-5 pt-2.5 border-b border-[#8a6554]/22 shrink-0">
          {(
            [
              { id: 'friends', label: '好友與聊天', icon: MessageSquare, count: 0 },
              { id: 'search', label: 'UID 搜尋', icon: Search, count: 0 },
              { id: 'requests', label: '好友申請', icon: UserPlus, count: pendingCount },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`contacts-tab-${item.id}`}
                onClick={() => {
                  setTab(item.id);
                  setNotice(null);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-display font-semibold tracking-[0.1em] border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'text-[#fef3c7] border-[#e5a446] bg-[#24160e]'
                    : 'text-[#a59583] border-transparent hover:text-[#f5ebd9] hover:bg-[#19100e]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-mono-num rounded-[2px] bg-[#9f1239] text-[#ffe4e6]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Notice Bar */}
        {notice && (
          <div
            role="status"
            className={`px-5 py-2 text-xs border-b shrink-0 ${
              notice.tone === 'ok'
                ? 'bg-[#0e2019] border-[#34d399]/35 text-[#a7f3d0]'
                : 'bg-[#2c0d14] border-[#fb7185]/35 text-[#fecdd3]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Main Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* TAB 1: FRIENDS LIST + 1-TO-1 CHAT */}
          {tab === 'friends' && (
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[270px_1fr]">
              {/* Left Sidebar: Friends list */}
              <div className="border-b md:border-b-0 md:border-r border-[#8a6554]/24 flex flex-col min-h-0 bg-[#0c0809]/70">
                <div className="px-4 py-2.5 text-[11px] font-medium text-[#a59583] border-b border-[#8a6554]/18 shrink-0">
                  好友列表（{isCloudLinked ? cloudFriendships.length : wsFriends.length}）
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {isCloudLinked ? (
                    cloudFriendships.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[#7c6f63] space-y-2">
                        <p>尚未有互加好友</p>
                        <button
                          type="button"
                          onClick={() => setTab('search')}
                          className="text-[#e5a446] hover:underline cursor-pointer"
                        >
                          前往搜尋 UID 新增好友
                        </button>
                      </div>
                    ) : (
                      cloudFriendships.map((f) => {
                        const selected = activeCloudPairId === f.pairId;
                        const liveStatus = wsFriendMap.get(f.friendPlayerUid)?.status ?? 'offline';
                        const dot = STATUS_DOT[liveStatus];
                        return (
                          <div
                            key={f.pairId}
                            className={`flex items-center gap-2 p-2.5 rounded-[3px] border transition-colors ${
                              selected
                                ? 'bg-[#261810] border-[#e5a446]/60'
                                : 'bg-[#120c0d]/85 border-transparent hover:bg-[#1c1312]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectCloudFriend(f.pairId)}
                              className="flex-1 min-w-0 text-left cursor-pointer"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: dot.color }}
                                  title={dot.label}
                                />
                                <span className="text-xs font-semibold text-[#f3e8d6] truncate">
                                  {f.friendName}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10px] font-mono-num text-[#8f8072] truncate">
                                {f.lastMessagePreview || `UID: ${f.friendPlayerUid}`}
                              </div>
                            </button>
                            <button
                              type="button"
                              title="移除好友"
                              aria-label={`移除好友 ${f.friendName}`}
                              onClick={() => {
                                void onCloudRemoveFriendship(f.pairId)
                                  .then(() => {
                                    if (activeCloudPairId === f.pairId) onSelectCloudPair(null);
                                    showNotice(`已移除好友「${f.friendName}」`);
                                  })
                                  .catch((err) =>
                                    showNotice(err instanceof Error ? err.message : '移除失敗', 'err'),
                                  );
                              }}
                              className="p-1 text-[#7d6c60] hover:text-[#fb7185] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )
                  ) : wsFriends.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#7c6f63] space-y-2">
                      <p>尚未有互加好友</p>
                      <button
                        type="button"
                        onClick={() => setTab('search')}
                        className="text-[#e5a446] hover:underline cursor-pointer"
                      >
                        前往搜尋 UID 提出申請
                      </button>
                    </div>
                  ) : (
                    wsFriends.map((f) => {
                      const selected = activeWsFriendUid === f.uid;
                      const dot = STATUS_DOT[f.status];
                      const lastMsg = (wsChatMessagesByUid[f.uid] ?? []).slice(-1)[0];
                      return (
                        <div
                          key={f.uid}
                          className={`flex items-center gap-2 p-2.5 rounded-[3px] border transition-colors ${
                            selected
                              ? 'bg-[#261810] border-[#e5a446]/60'
                              : 'bg-[#120c0d]/85 border-transparent hover:bg-[#1c1312]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectWsFriend(f.uid)}
                            className="flex-1 min-w-0 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: dot.color }}
                                title={dot.label}
                              />
                              <span className="text-xs font-semibold text-[#f3e8d6] truncate">
                                {f.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] font-mono-num text-[#8f8072] truncate">
                              {lastMsg ? lastMsg.text : `UID: ${f.uid} · ${dot.label}`}
                            </div>
                          </button>
                          <button
                            type="button"
                            title="移除好友"
                            aria-label={`移除好友 ${f.name}`}
                            onClick={() => {
                              onWsRemoveFriend(f.uid);
                              if (activeWsFriendUid === f.uid) setActiveWsFriendUid(null);
                            }}
                            className="p-1 text-[#7d6c60] hover:text-[#fb7185] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Panel: 1-to-1 Text Chat Room */}
              <div className="flex flex-col min-h-0 bg-[#0a0708]/85">
                {!hasActiveChat ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[#7d6f62] space-y-2">
                    <MessageSquare className="w-8 h-8 opacity-40" />
                    <div className="font-display text-sm text-[#bba892]">
                      選擇左側好友以開啟聊天室
                    </div>
                    <p className="text-xs max-w-xs leading-relaxed">
                      互加為好友後，即可透過文字訊息互相聯繫、相約開房探索異度。
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Chat Header */}
                    <div className="px-4 py-2.5 border-b border-[#8a6554]/22 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: STATUS_DOT[activeChatStatus].color }}
                        />
                        <span className="font-display text-sm font-bold text-[#f5ebd9] truncate">
                          {activeChatTitle}
                        </span>
                        <span className="text-[11px] font-mono-num text-[#918274]">
                          {activeChatUid}
                        </span>
                      </div>
                      {activeRoomCode && activeChatUid && (
                        <button
                          type="button"
                          onClick={() => {
                            onInviteFriend(activeChatUid);
                            showNotice(`已向「${activeChatTitle}」發送房間 ${activeRoomCode} 邀請`);
                          }}
                          className="px-2.5 py-1 text-[11px] font-medium bg-[#3b151e] hover:bg-[#571d2c] text-[#fecdd3] border border-[#be123c]/45 rounded-[3px] cursor-pointer shrink-0"
                        >
                          邀請進房
                        </button>
                      )}
                    </div>

                    {/* Messages Scroll Area */}
                    <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 min-h-0">
                      {currentMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-[#7a6d61]">
                          尚無訊息紀錄，打聲招呼吧。
                        </div>
                      ) : (
                        currentMessages.map((m) => (
                          <div
                            key={m.id}
                            className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex items-center gap-1.5 text-[10px] text-[#8d7f72] mb-0.5 px-1">
                              <span>{m.mine ? '你' : m.senderName}</span>
                              <span className="font-mono-num">{formatTime(m.createdAtMs)}</span>
                            </div>
                            <div
                              className={`max-w-[78%] px-3 py-2 text-xs sm:text-sm leading-relaxed rounded-[4px] whitespace-pre-wrap break-words ${
                                m.mine
                                  ? 'bg-[#3b2210] border border-[#c98236]/45 text-[#fef3d6]'
                                  : 'bg-[#1a1314] border border-[#8a6554]/30 text-[#efe4d1]'
                              }`}
                            >
                              {m.text}
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Message Composer */}
                    <div className="p-3 border-t border-[#8a6554]/24 flex items-end gap-2 shrink-0 bg-[#110b0c]">
                      <textarea
                        rows={1}
                        maxLength={400}
                        data-testid="chat-input"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        onKeyDown={handleChatKeyDown}
                        placeholder="輸入文字訊息（Enter 傳送，Shift+Enter 換行）"
                        className="flex-1 resize-none px-3 py-2 text-xs sm:text-sm text-[#f5ebd9] placeholder-[#6e6054] bg-[#090607] border border-[#8a6554]/35 rounded-[3px] focus:border-[#e5a446] outline-none max-h-24"
                      />
                      <button
                        type="button"
                        data-testid="chat-send-btn"
                        disabled={!chatDraft.trim() || sending}
                        onClick={() => void handleSendChat()}
                        className="px-3.5 py-2 flex items-center gap-1.5 text-xs font-bold bg-[#e5a446] hover:bg-[#f2b85f] disabled:opacity-40 text-[#180f07] rounded-[3px] cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        傳送
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: UID SEARCH */}
          {tab === 'search' && (
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <form onSubmit={(e) => void handleSearch(e)} className="flex gap-2">
                <input
                  type="text"
                  data-testid="contacts-search-input"
                  maxLength={10}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value.toUpperCase())}
                  placeholder="輸入好友的 8 碼 UID（例如 AB3K9P2Q）"
                  className="flex-1 px-3.5 py-2.5 text-sm font-mono-num uppercase tracking-wider text-[#f5ebd9] placeholder-[#6f6256] bg-[#0b0709] border border-[#9c6c30]/40 rounded-[3px] focus:border-[#e5a446] outline-none"
                />
                <button
                  type="submit"
                  data-testid="contacts-search-btn"
                  disabled={searching}
                  className="px-5 py-2.5 flex items-center gap-1.5 text-xs sm:text-sm font-bold bg-[#e5a446] hover:bg-[#f2b85f] disabled:opacity-50 text-[#180f07] rounded-[3px] cursor-pointer shrink-0"
                >
                  <Search className="w-4 h-4" />
                  {searching ? '搜尋中…' : '搜尋 UID'}
                </button>
              </form>

              {isCloudLinked ? (
                cloudSearchDone &&
                (cloudSearchResult ? (
                  <div className="p-4 horror-ink-well rounded-[4px] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold text-[#f5ebd9]">
                        {cloudSearchResult.displayName}
                      </div>
                      <div className="text-xs font-mono-num text-[#c98236]">
                        UID: {cloudSearchResult.playerUid}
                      </div>
                    </div>
                    {(() => {
                      const rel = getCloudSearchRelation(cloudSearchResult);
                      if (rel === 'self') {
                        return <span className="text-xs text-[#9c8c7f]">這是你自己的 UID</span>;
                      }
                      if (rel === 'friend') {
                        return (
                          <span className="inline-flex items-center gap-1 text-xs text-[#86efac]">
                            <UserCheck className="w-4 h-4" /> 已是好友
                          </span>
                        );
                      }
                      if (rel === 'outgoing') {
                        return <span className="text-xs text-[#fbbf24]">已送出申請，等待確認</span>;
                      }
                      if (rel === 'incoming') {
                        return (
                          <button
                            type="button"
                            onClick={() => setTab('requests')}
                            className="px-3.5 py-2 text-xs font-bold bg-[#7c2d12] text-[#fff6e6] rounded-[3px] cursor-pointer"
                          >
                            前往同意對方申請
                          </button>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            void onCloudSendRequest(cloudSearchResult)
                              .then(() =>
                                showNotice(`已向「${cloudSearchResult.displayName}」送出好友申請`),
                              )
                              .catch((err) =>
                                showNotice(err instanceof Error ? err.message : '送出失敗', 'err'),
                              );
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#e5a446] hover:bg-[#f2b85f] text-[#180f07] rounded-[3px] cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          送出好友申請
                        </button>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-[#8e7f72] border border-dashed border-[#8a6554]/28 rounded-[4px]">
                    查無此 UID。請確認對方是否已連結雲端帳號並輸入正確的 UID。
                  </div>
                ))
              ) : (
                wsSearchDone &&
                wsLookupResult &&
                (wsLookupResult.found ? (
                  <div className="p-4 horror-ink-well rounded-[4px] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold text-[#f5ebd9]">
                        {wsLookupResult.name}
                      </div>
                      <div className="text-xs font-mono-num text-[#c98236]">
                        UID: {wsLookupResult.uid} · {STATUS_DOT[wsLookupResult.status].label}
                      </div>
                    </div>
                    {(() => {
                      const rel = getWsSearchRelation(wsLookupResult);
                      if (rel === 'self') {
                        return <span className="text-xs text-[#9c8c7f]">這是你自己的 UID</span>;
                      }
                      if (rel === 'friend') {
                        return (
                          <span className="inline-flex items-center gap-1 text-xs text-[#86efac]">
                            <UserCheck className="w-4 h-4" /> 已是好友
                          </span>
                        );
                      }
                      if (rel === 'outgoing') {
                        return <span className="text-xs text-[#fbbf24]">已送出申請，等待確認</span>;
                      }
                      if (rel === 'incoming') {
                        return (
                          <button
                            type="button"
                            onClick={() => setTab('requests')}
                            className="px-3.5 py-2 text-xs font-bold bg-[#7c2d12] text-[#fff6e6] rounded-[3px] cursor-pointer"
                          >
                            前往同意對方申請
                          </button>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            onWsSendRequest(wsLookupResult.uid);
                            showNotice(`已向「${wsLookupResult.name}」送出即時好友申請`);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#e5a446] hover:bg-[#f2b85f] text-[#180f07] rounded-[3px] cursor-pointer"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          送出好友申請
                        </button>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-[#8e7f72] border border-dashed border-[#8a6554]/28 rounded-[4px]">
                    目前在線名單查無此 UID。未連結雲端帳號時，僅能搜尋目前或近期連線的玩家。
                  </div>
                ))
              )}

              <div className="p-4 bg-[#100a0b] border border-[#8a6554]/22 rounded-[3px] text-xs text-[#a39484] leading-relaxed">
                將本視窗上方的 <strong className="text-[#e5a446]">UID</strong> 交給朋友，對方即可在此搜尋並提出好友申請。雙方確認互加後，即可在「好友與聊天」頁籤開啟即時文字聊天室。
              </div>
            </div>
          )}

          {/* TAB 3: FRIEND REQUESTS */}
          {tab === 'requests' && (
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[#e5a446]">
                  收到的好友申請（{pendingCount}）
                </h3>
                {isCloudLinked ? (
                  cloudIncomingRequests.length === 0 ? (
                    <div className="p-4 text-xs text-[#7c6f63] border border-dashed border-[#8a6554]/24 rounded-[3px]">
                      目前沒有待確認的好友申請。
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cloudIncomingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="p-3.5 horror-ink-well rounded-[4px] flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-semibold text-[#f5ebd9]">
                              {req.fromName}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#9f8f7f]">
                              UID: {req.fromPlayerUid}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyReqId === req.id}
                              onClick={() => {
                                setBusyReqId(req.id);
                                void onCloudRespondRequest(req, false)
                                  .then(() => showNotice('已拒絕申請'))
                                  .catch((err) =>
                                    showNotice(err instanceof Error ? err.message : '操作失敗', 'err'),
                                  )
                                  .finally(() => setBusyReqId(null));
                              }}
                              className="px-3 py-1.5 text-xs text-[#c7b8a8] bg-[#1a1112] hover:bg-[#2a171b] border border-[#8a6554]/30 rounded-[3px] cursor-pointer"
                            >
                              拒絕
                            </button>
                            <button
                              type="button"
                              disabled={busyReqId === req.id}
                              onClick={() => {
                                setBusyReqId(req.id);
                                void onCloudRespondRequest(req, true)
                                  .then(() => {
                                    showNotice(`已與「${req.fromName}」互加好友！`);
                                    setTab('friends');
                                  })
                                  .catch((err) =>
                                    showNotice(err instanceof Error ? err.message : '操作失敗', 'err'),
                                  )
                                  .finally(() => setBusyReqId(null));
                              }}
                              className="px-3.5 py-1.5 text-xs font-bold bg-[#e5a446] hover:bg-[#f2b85f] text-[#180f07] rounded-[3px] cursor-pointer"
                            >
                              同意互加
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : wsIncomingRequests.length === 0 ? (
                  <div className="p-4 text-xs text-[#7c6f63] border border-dashed border-[#8a6554]/24 rounded-[3px]">
                    目前沒有待確認的好友申請。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {wsIncomingRequests.map((req) => (
                      <div
                        key={req.requestId}
                        className="p-3.5 horror-ink-well rounded-[4px] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-[#f5ebd9]">
                            {req.fromName}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#9f8f7f]">
                            UID: {req.fromUid}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onWsRespondRequest(req.requestId, false)}
                            className="px-3 py-1.5 text-xs text-[#c7b8a8] bg-[#1a1112] hover:bg-[#2a171b] border border-[#8a6554]/30 rounded-[3px] cursor-pointer"
                          >
                            拒絕
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onWsRespondRequest(req.requestId, true);
                              showNotice(`已與「${req.fromName}」互加好友！`);
                              setTab('friends');
                            }}
                            className="px-3.5 py-1.5 text-xs font-bold bg-[#e5a446] hover:bg-[#f2b85f] text-[#180f07] rounded-[3px] cursor-pointer"
                          >
                            同意互加
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[#b5a490]">
                  已送出的申請（
                  {isCloudLinked ? cloudOutgoingRequests.length : wsOutgoingRequests.length}）
                </h3>
                {isCloudLinked ? (
                  cloudOutgoingRequests.length === 0 ? (
                    <div className="p-4 text-xs text-[#7c6f63] border border-dashed border-[#8a6554]/24 rounded-[3px]">
                      沒有等待對方確認的申請。
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cloudOutgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="p-3 horror-ink-well rounded-[3px] flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-[#f3e8d6]">{req.toName}</span>
                            <span className="ml-2 font-mono-num text-[#9a8b7b]">
                              UID: {req.toPlayerUid}
                            </span>
                          </div>
                          <span className="text-[#fbbf24]">等待確認中</span>
                        </div>
                      ))}
                    </div>
                  )
                ) : wsOutgoingRequests.length === 0 ? (
                  <div className="p-4 text-xs text-[#7c6f63] border border-dashed border-[#8a6554]/24 rounded-[3px]">
                    沒有等待對方確認的申請。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {wsOutgoingRequests.map((req) => (
                      <div
                        key={req.requestId}
                        className="p-3 horror-ink-well rounded-[3px] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#f3e8d6]">{req.toName}</span>
                          <span className="ml-2 font-mono-num text-[#9a8b7b]">
                            UID: {req.toUid}
                          </span>
                        </div>
                        <span className="text-[#fbbf24]">等待確認中</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
