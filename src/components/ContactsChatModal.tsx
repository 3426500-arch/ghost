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
import { BrassCornerClasps, MEDIEVAL_CLOSE_BTN_CLASS } from './MedievalMotifs';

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
  online: { color: '#1f5e3b', label: '在線' },
  lobby: { color: '#9a5b12', label: '等待室' },
  playing: { color: '#8b241b', label: '對局中' },
  offline: { color: '#78624a', label: '離線' },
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
      aria-label="被害名冊 好友與聊天室"
      data-testid="contacts-chat-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#070504]/82"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="medieval-leather-panel relative w-full max-w-[900px] h-[min(86dvh,650px)] flex flex-col rounded-[8px] p-3 sm:p-3.5">
        <BrassCornerClasps size="lg" />

        {/* Leather Header Strip + Recessed UID Well + Bronze Square Buttons */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-2.5 pt-1 pb-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="medieval-icon-btn w-9 h-9 rounded-[4px] flex items-center justify-center text-[#f1d39b] shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#f6e8ce]">
                被害名冊
              </h2>
              <div className="text-[11px] text-[#d1b991] truncate">{myName}</div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="medieval-input-well rounded-[4px] px-2.5 py-1 flex items-center gap-1.5">
              <span className="text-[10px] tracking-wider text-[#b89b6e]">UID</span>
              <span
                className="font-mono-num text-xs font-bold tracking-widest text-[#f7ead0]"
                data-testid="contacts-my-uid"
              >
                {myUid}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyUid}
              aria-label="複製我的 UID"
              title="複製我的 UID"
              className="medieval-icon-btn h-8 px-2.5 rounded-[4px] inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
            >
              {copiedUid ? (
                <Check className="w-3.5 h-3.5 text-[#a7e3b6]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedUid ? '已複製' : '複製'}</span>
            </button>
            <button
              type="button"
              data-testid="close-contacts"
              aria-label="關閉被害名冊"
              onClick={onClose}
              className={MEDIEVAL_CLOSE_BTN_CLASS}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Cloud sync mode hint for nickname-only users */}
        {!isCloudLinked && (
          <div className="relative z-10 mx-2 mb-2 px-3.5 py-2 bg-[#2b1a0e]/85 border border-[#a07941]/45 rounded-[4px] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#e7cfa2] shrink-0">
            <span>
              目前為即時連線模式（雙方皆在線時可搜尋與聊天）。若要跨裝置永久保存好友與離線收信，請連結雲端帳號。
            </span>
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="medieval-leather-btn inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-[3px] cursor-pointer shrink-0"
            >
              <KeyRound className="w-3 h-3" />
              連結雲端帳號
            </button>
          </div>
        )}

        {/* Navigation Tabs on Leather */}
        <div className="relative z-10 flex items-center gap-1.5 px-2 pb-2 shrink-0">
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
                className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-display font-bold tracking-[0.1em] rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'medieval-parchment-btn text-[#2b1c10]'
                    : 'bg-[#2a1b10]/75 text-[#d4bc94] border border-[#8b6a3e]/40 hover:bg-[#3f2918]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span className="medieval-wax-badge px-1.5 py-0.2 text-[10px] font-mono-num rounded-[2px]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Parchment Main Content Container */}
        <div className="medieval-parchment-page relative z-10 flex-1 min-h-0 flex flex-col rounded-[4px] overflow-hidden">
          {/* Notice Bar */}
          {notice && (
            <div
              role="status"
              className={`px-4 py-2 text-xs font-semibold border-b shrink-0 ${
                notice.tone === 'ok'
                  ? 'bg-[#d4e2ce] border-[#3d6b4b]/40 text-[#1b4628]'
                  : 'bg-[#ebd1c9] border-[#8b241b]/45 text-[#6d1811]'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* TAB 1: FRIENDS LIST + 1-TO-1 CHAT */}
          {tab === 'friends' && (
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[260px_1fr]">
              {/* Left Sidebar: Friends list */}
              <div className="border-b md:border-b-0 md:border-r border-[#8b663a]/35 flex flex-col min-h-0 bg-[#dfc899]/40">
                <div className="px-4 py-2.5 text-[11px] font-display font-bold text-[#4a321b] border-b border-[#8b663a]/28 shrink-0">
                  好友列表（{isCloudLinked ? cloudFriendships.length : wsFriends.length}）
                </div>
                <div className="medieval-scroll flex-1 overflow-y-auto p-2 space-y-1.5">
                  {isCloudLinked ? (
                    cloudFriendships.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[#694d30] space-y-2">
                        <p>尚未有互加好友</p>
                        <button
                          type="button"
                          onClick={() => setTab('search')}
                          className="font-bold text-[#7a4211] underline cursor-pointer"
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
                            className={`flex items-center gap-2 p-2.5 rounded-[4px] border transition-colors ${
                              selected
                                ? 'medieval-card-active'
                                : 'bg-[#f1e3c4]/70 border-[#9a7648]/35 hover:bg-[#f4e8cd]'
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
                                <span className="text-xs font-display font-bold text-[#2b1c10] truncate">
                                  {f.friendName}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[10px] font-mono-num text-[#6a4e32] truncate">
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
                              className="p-1 text-[#7a5b3b] hover:text-[#8b241b] cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )
                  ) : wsFriends.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#694d30] space-y-2">
                      <p>尚未有互加好友</p>
                      <button
                        type="button"
                        onClick={() => setTab('search')}
                        className="font-bold text-[#7a4211] underline cursor-pointer"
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
                          className={`flex items-center gap-2 p-2.5 rounded-[4px] border transition-colors ${
                            selected
                              ? 'medieval-card-active'
                              : 'bg-[#f1e3c4]/70 border-[#9a7648]/35 hover:bg-[#f4e8cd]'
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
                              <span className="text-xs font-display font-bold text-[#2b1c10] truncate">
                                {f.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] font-mono-num text-[#6a4e32] truncate">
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
                            className="p-1 text-[#7a5b3b] hover:text-[#8b241b] cursor-pointer shrink-0"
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
              <div className="flex flex-col min-h-0">
                {!hasActiveChat ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-[#694d30] space-y-2">
                    <MessageSquare className="w-8 h-8 opacity-45" />
                    <div className="font-display font-bold text-sm text-[#3e2915]">
                      選擇左側好友以開啟聊天室
                    </div>
                    <p className="text-xs max-w-xs leading-relaxed">
                      互加為好友後，即可透過文字訊息互相聯繫、相約開房探索異度。
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Chat Header */}
                    <div className="px-4 py-2.5 border-b border-[#8b663a]/30 bg-[#e6d1a4]/55 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: STATUS_DOT[activeChatStatus].color }}
                        />
                        <span className="font-display text-sm font-bold text-[#2b1c10] truncate">
                          {activeChatTitle}
                        </span>
                        <span className="text-[11px] font-mono-num text-[#6a4e32]">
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
                          className="medieval-wax-badge px-2.5 py-1 text-[11px] font-semibold rounded-[3px] cursor-pointer shrink-0"
                        >
                          邀請進房
                        </button>
                      )}
                    </div>

                    {/* Messages Scroll Area */}
                    <div className="medieval-scroll flex-1 overflow-y-auto px-4 py-3 space-y-2.5 min-h-0">
                      {currentMessages.length === 0 ? (
                        <div className="h-full flex items-center justify-center text-xs text-[#6e5236]">
                          尚無訊息紀錄，打聲招呼吧。
                        </div>
                      ) : (
                        currentMessages.map((m) => (
                          <div
                            key={m.id}
                            className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}
                          >
                            <div className="flex items-center gap-1.5 text-[10px] text-[#6d5236] mb-0.5 px-1">
                              <span>{m.mine ? '你' : m.senderName}</span>
                              <span className="font-mono-num">{formatTime(m.createdAtMs)}</span>
                            </div>
                            <div
                              className={`max-w-[78%] px-3 py-2 text-xs sm:text-sm leading-relaxed rounded-[4px] whitespace-pre-wrap break-words ${
                                m.mine
                                  ? 'bg-[#6b3c1b] border border-[#45240d] text-[#f7ead0]'
                                  : 'bg-[#f6ecd4] border border-[#9a7648]/55 text-[#2b1c10]'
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
                    <div className="p-3 border-t border-[#8b663a]/30 flex items-end gap-2 shrink-0 bg-[#dfc899]/55">
                      <textarea
                        rows={1}
                        maxLength={400}
                        data-testid="chat-input"
                        value={chatDraft}
                        onChange={(e) => setChatDraft(e.target.value)}
                        onKeyDown={handleChatKeyDown}
                        placeholder="輸入文字訊息（Enter 傳送，Shift+Enter 換行）"
                        className="medieval-input-parchment flex-1 resize-none px-3 py-2 text-xs sm:text-sm rounded-[3px] outline-none max-h-24"
                      />
                      <button
                        type="button"
                        data-testid="chat-send-btn"
                        disabled={!chatDraft.trim() || sending}
                        onClick={() => void handleSendChat()}
                        className="medieval-leather-btn px-3.5 py-2 flex items-center gap-1.5 text-xs font-display font-bold disabled:opacity-40 rounded-[4px] cursor-pointer shrink-0"
                      >
                        <BrassCornerClasps size="sm" />
                        <Send className="w-3.5 h-3.5" />
                        <span>傳送</span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: UID SEARCH */}
          {tab === 'search' && (
            <div className="medieval-scroll flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <form onSubmit={(e) => void handleSearch(e)} className="flex gap-2">
                <input
                  type="text"
                  data-testid="contacts-search-input"
                  maxLength={10}
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value.toUpperCase())}
                  placeholder="輸入好友的 8 碼 UID（例如 AB3K9P2Q）"
                  className="medieval-input-parchment flex-1 px-3.5 py-2.5 text-sm font-mono-num uppercase tracking-wider rounded-[3px] outline-none"
                />
                <button
                  type="submit"
                  data-testid="contacts-search-btn"
                  disabled={searching}
                  className="medieval-leather-btn px-5 py-2.5 flex items-center gap-1.5 text-xs sm:text-sm font-display font-bold disabled:opacity-50 rounded-[4px] cursor-pointer shrink-0"
                >
                  <BrassCornerClasps size="sm" />
                  <Search className="w-4 h-4" />
                  <span>{searching ? '搜尋中…' : '搜尋 UID'}</span>
                </button>
              </form>

              {isCloudLinked ? (
                cloudSearchDone &&
                (cloudSearchResult ? (
                  <div className="medieval-card-parchment p-4 rounded-[4px] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold text-[#2b1c10]">
                        {cloudSearchResult.displayName}
                      </div>
                      <div className="text-xs font-mono-num text-[#6e3f19]">
                        UID: {cloudSearchResult.playerUid}
                      </div>
                    </div>
                    {(() => {
                      const rel = getCloudSearchRelation(cloudSearchResult);
                      if (rel === 'self') {
                        return <span className="text-xs font-semibold text-[#5a4027]">這是你自己的 UID</span>;
                      }
                      if (rel === 'friend') {
                        return (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1f5e3b]">
                            <UserCheck className="w-4 h-4" /> 已是好友
                          </span>
                        );
                      }
                      if (rel === 'outgoing') {
                        return <span className="text-xs font-semibold text-[#8a5210]">已送出申請，等待確認</span>;
                      }
                      if (rel === 'incoming') {
                        return (
                          <button
                            type="button"
                            onClick={() => setTab('requests')}
                            className="medieval-wax-badge px-3.5 py-2 text-xs font-bold rounded-[3px] cursor-pointer"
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
                          className="medieval-leather-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-bold rounded-[4px] cursor-pointer"
                        >
                          <BrassCornerClasps size="sm" />
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>送出好友申請</span>
                        </button>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                    查無此 UID。請確認對方是否已連結雲端帳號並輸入正確的 UID。
                  </div>
                ))
              ) : (
                wsSearchDone &&
                wsLookupResult &&
                (wsLookupResult.found ? (
                  <div className="medieval-card-parchment p-4 rounded-[4px] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-display text-base font-bold text-[#2b1c10]">
                        {wsLookupResult.name}
                      </div>
                      <div className="text-xs font-mono-num text-[#6e3f19]">
                        UID: {wsLookupResult.uid} · {STATUS_DOT[wsLookupResult.status].label}
                      </div>
                    </div>
                    {(() => {
                      const rel = getWsSearchRelation(wsLookupResult);
                      if (rel === 'self') {
                        return <span className="text-xs font-semibold text-[#5a4027]">這是你自己的 UID</span>;
                      }
                      if (rel === 'friend') {
                        return (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1f5e3b]">
                            <UserCheck className="w-4 h-4" /> 已是好友
                          </span>
                        );
                      }
                      if (rel === 'outgoing') {
                        return <span className="text-xs font-semibold text-[#8a5210]">已送出申請，等待確認</span>;
                      }
                      if (rel === 'incoming') {
                        return (
                          <button
                            type="button"
                            onClick={() => setTab('requests')}
                            className="medieval-wax-badge px-3.5 py-2 text-xs font-bold rounded-[3px] cursor-pointer"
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
                          className="medieval-leather-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-display font-bold rounded-[4px] cursor-pointer"
                        >
                          <BrassCornerClasps size="sm" />
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>送出好友申請</span>
                        </button>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                    目前在線名單查無此 UID。未連結雲端帳號時，僅能搜尋目前或近期連線的玩家。
                  </div>
                ))
              )}

              <div className="p-4 bg-[#dfc899]/50 border border-[#9a7648]/40 rounded-[4px] text-xs text-[#4f3720] leading-relaxed">
                將本視窗上方的 <strong className="text-[#7a4211]">UID</strong> 交給朋友，對方即可在此搜尋並提出好友申請。雙方確認互加後，即可在「好友與聊天」頁籤開啟即時文字聊天室。
              </div>
            </div>
          )}

          {/* TAB 3: FRIEND REQUESTS */}
          {tab === 'requests' && (
            <div className="medieval-scroll flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
              <section className="space-y-2.5">
                <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[#3e2915]">
                  收到的好友申請（{pendingCount}）
                </h3>
                {isCloudLinked ? (
                  cloudIncomingRequests.length === 0 ? (
                    <div className="p-4 text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                      目前沒有待確認的好友申請。
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cloudIncomingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="medieval-card-parchment p-3.5 rounded-[4px] flex flex-wrap items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-display font-bold text-[#2b1c10]">
                              {req.fromName}
                            </div>
                            <div className="text-[11px] font-mono-num text-[#6a4e32]">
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
                              className="medieval-parchment-btn px-3 py-1.5 text-xs font-bold rounded-[3px] cursor-pointer"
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
                              className="medieval-leather-btn px-3.5 py-1.5 text-xs font-display font-bold rounded-[3px] cursor-pointer"
                            >
                              同意互加
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : wsIncomingRequests.length === 0 ? (
                  <div className="p-4 text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                    目前沒有待確認的好友申請。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {wsIncomingRequests.map((req) => (
                      <div
                        key={req.requestId}
                        className="medieval-card-parchment p-3.5 rounded-[4px] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-display font-bold text-[#2b1c10]">
                            {req.fromName}
                          </div>
                          <div className="text-[11px] font-mono-num text-[#6a4e32]">
                            UID: {req.fromUid}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onWsRespondRequest(req.requestId, false)}
                            className="medieval-parchment-btn px-3 py-1.5 text-xs font-bold rounded-[3px] cursor-pointer"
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
                            className="medieval-leather-btn px-3.5 py-1.5 text-xs font-display font-bold rounded-[3px] cursor-pointer"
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
                <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[#5a4027]">
                  已送出的申請（
                  {isCloudLinked ? cloudOutgoingRequests.length : wsOutgoingRequests.length}）
                </h3>
                {isCloudLinked ? (
                  cloudOutgoingRequests.length === 0 ? (
                    <div className="p-4 text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                      沒有等待對方確認的申請。
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cloudOutgoingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="medieval-card-parchment p-3 rounded-[4px] flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <span className="font-display font-bold text-[#2b1c10]">{req.toName}</span>
                            <span className="ml-2 font-mono-num text-[#6a4e32]">
                              UID: {req.toPlayerUid}
                            </span>
                          </div>
                          <span className="font-semibold text-[#8a5210]">等待確認中</span>
                        </div>
                      ))}
                    </div>
                  )
                ) : wsOutgoingRequests.length === 0 ? (
                  <div className="p-4 text-xs text-[#694d30] border border-dashed border-[#8a663b]/45 rounded-[4px]">
                    沒有等待對方確認的申請。
                  </div>
                ) : (
                  <div className="space-y-2">
                    {wsOutgoingRequests.map((req) => (
                      <div
                        key={req.requestId}
                        className="medieval-card-parchment p-3 rounded-[4px] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-display font-bold text-[#2b1c10]">{req.toName}</span>
                          <span className="ml-2 font-mono-num text-[#6a4e32]">
                            UID: {req.toUid}
                          </span>
                        </div>
                        <span className="font-semibold text-[#8a5210]">等待確認中</span>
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
