import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export interface DirectoryUser {
  playerUid: string;
  ownerUid: string;
  displayName: string;
}

export type FriendRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface CloudFriendRequest {
  id: string;
  fromAuthUid: string;
  toAuthUid: string;
  fromPlayerUid: string;
  toPlayerUid: string;
  fromName: string;
  toName: string;
  status: FriendRequestStatus;
  createdAtMs: number;
}

export interface CloudFriendship {
  pairId: string;
  memberA: string;
  memberB: string;
  playerUidA: string;
  playerUidB: string;
  nameA: string;
  nameB: string;
  friendAuthUid: string;
  friendPlayerUid: string;
  friendName: string;
  lastMessagePreview: string;
  lastMessageSenderUid: string;
  lastMessageAtMs: number;
  createdAtMs: number;
}

export interface CloudChatMessage {
  id: string;
  senderAuthUid: string;
  senderName: string;
  text: string;
  createdAtMs: number;
}

export function sanitizeSearchUid(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

function sanitizeNick(raw: string): string {
  const cleaned = raw.trim().replace(/[<>]/g, '').slice(0, 14);
  return cleaned.length > 0 ? cleaned : '夜行探險者';
}

export function buildPairId(uid1: string, uid2: string): string {
  return uid1 < uid2 ? `${uid1}_${uid2}` : `${uid2}_${uid1}`;
}

function tsToMs(raw: unknown): number {
  const ts = raw as Timestamp | undefined;
  return ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
}

export async function syncPlayerDirectoryEntry(
  ownerUid: string,
  playerUid: string,
  displayName: string,
): Promise<void> {
  const cleanPlayerUid = sanitizeSearchUid(playerUid);
  if (cleanPlayerUid.length < 6) return;
  const cleanName = sanitizeNick(displayName);
  const path = `playerDirectory/${cleanPlayerUid}`;
  const ref = doc(db, 'playerDirectory', cleanPlayerUid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existing = snap.data();
      if (existing.ownerUid === ownerUid) {
        if (existing.displayName !== cleanName) {
          await updateDoc(ref, {
            displayName: cleanName,
            updatedAt: serverTimestamp(),
          });
        }
      }
      return;
    }
    await setDoc(ref, {
      playerUid: cleanPlayerUid,
      ownerUid,
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // Non-fatal during initial account hydration if directory collides or offline
    console.warn('Directory sync warning:', err);
  }
}

export async function lookupPlayerByUid(rawUid: string): Promise<DirectoryUser | null> {
  const cleanUid = sanitizeSearchUid(rawUid);
  if (cleanUid.length < 6) return null;
  const path = `playerDirectory/${cleanUid}`;
  try {
    const snap = await getDoc(doc(db, 'playerDirectory', cleanUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (typeof data.ownerUid !== 'string' || typeof data.playerUid !== 'string') return null;
    return {
      playerUid: data.playerUid,
      ownerUid: data.ownerUid,
      displayName: sanitizeNick(typeof data.displayName === 'string' ? data.displayName : '探險者'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function sendCloudFriendRequest(params: {
  fromAuthUid: string;
  fromPlayerUid: string;
  fromName: string;
  target: DirectoryUser;
}): Promise<void> {
  if (params.fromAuthUid === params.target.ownerUid) {
    throw new Error('無法將自己加為好友');
  }
  const requestId = `${params.fromAuthUid}_${params.target.ownerUid}`;
  const path = `friendRequests/${requestId}`;
  const ref = doc(db, 'friendRequests', requestId);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const data = existing.data();
      if (data.status === 'pending') {
        throw new Error('已送出過好友申請，請等待對方確認');
      }
      if (data.status === 'accepted') {
        throw new Error('你們已經是好友了');
      }
      await updateDoc(ref, {
        status: 'pending',
        fromName: sanitizeNick(params.fromName),
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await setDoc(ref, {
      fromAuthUid: params.fromAuthUid,
      toAuthUid: params.target.ownerUid,
      fromPlayerUid: sanitizeSearchUid(params.fromPlayerUid),
      toPlayerUid: sanitizeSearchUid(params.target.playerUid),
      fromName: sanitizeNick(params.fromName),
      toName: sanitizeNick(params.target.displayName),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('已送出') || error.message.includes('已經是好友'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function respondCloudFriendRequest(params: {
  request: CloudFriendRequest;
  accept: boolean;
  myAuthUid: string;
  myName: string;
}): Promise<void> {
  const reqRef = doc(db, 'friendRequests', params.request.id);
  const path = `friendRequests/${params.request.id}`;
  const cleanMyName = sanitizeNick(params.myName);
  try {
    if (!params.accept) {
      await updateDoc(reqRef, {
        status: 'rejected',
        toName: cleanMyName,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: 'accepted',
      toName: cleanMyName,
      updatedAt: serverTimestamp(),
    });

    const isFromSmaller = params.request.fromAuthUid < params.request.toAuthUid;
    const memberA = isFromSmaller ? params.request.fromAuthUid : params.request.toAuthUid;
    const memberB = isFromSmaller ? params.request.toAuthUid : params.request.fromAuthUid;
    const pairId = `${memberA}_${memberB}`;
    const friendRef = doc(db, 'friendships', pairId);

    const existingFriend = await getDoc(friendRef);
    if (!existingFriend.exists()) {
      batch.set(friendRef, {
        memberA,
        memberB,
        playerUidA: isFromSmaller ? params.request.fromPlayerUid : params.request.toPlayerUid,
        playerUidB: isFromSmaller ? params.request.toPlayerUid : params.request.fromPlayerUid,
        nameA: isFromSmaller ? params.request.fromName : cleanMyName,
        nameB: isFromSmaller ? cleanMyName : params.request.fromName,
        lastMessagePreview: '',
        lastMessageSenderUid: '',
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeCloudFriendship(pairId: string): Promise<void> {
  const path = `friendships/${pairId}`;
  try {
    await deleteDoc(doc(db, 'friendships', pairId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeIncomingFriendRequests(
  myAuthUid: string,
  onChange: (items: CloudFriendRequest[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const path = 'friendRequests';
  const q = query(
    collection(db, 'friendRequests'),
    where('toAuthUid', '==', myAuthUid),
    where('status', '==', 'pending'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudFriendRequest[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fromAuthUid: String(data.fromAuthUid || ''),
            toAuthUid: String(data.toAuthUid || ''),
            fromPlayerUid: String(data.fromPlayerUid || ''),
            toPlayerUid: String(data.toPlayerUid || ''),
            fromName: sanitizeNick(String(data.fromName || '探險者')),
            toName: sanitizeNick(String(data.toName || '探險者')),
            status: 'pending' as const,
            createdAtMs: tsToMs(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Incoming requests subscription error:', err);
    },
  );
}

export function subscribeOutgoingFriendRequests(
  myAuthUid: string,
  onChange: (items: CloudFriendRequest[]) => void,
): () => void {
  const q = query(
    collection(db, 'friendRequests'),
    where('fromAuthUid', '==', myAuthUid),
    where('status', '==', 'pending'),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudFriendRequest[] = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fromAuthUid: String(data.fromAuthUid || ''),
            toAuthUid: String(data.toAuthUid || ''),
            fromPlayerUid: String(data.fromPlayerUid || ''),
            toPlayerUid: String(data.toPlayerUid || ''),
            fromName: sanitizeNick(String(data.fromName || '探險者')),
            toName: sanitizeNick(String(data.toName || '探險者')),
            status: 'pending' as const,
            createdAtMs: tsToMs(data.createdAt),
          };
        })
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onChange(list);
    },
    (err) => {
      console.error('Outgoing requests subscription error:', err);
    },
  );
}

export function subscribeCloudFriendships(
  myAuthUid: string,
  onChange: (items: CloudFriendship[]) => void,
): () => void {
  let listA: CloudFriendship[] = [];
  let listB: CloudFriendship[] = [];

  const mapDoc = (d: { id: string; data: () => Record<string, unknown> }): CloudFriendship => {
    const data = d.data();
    const memberA = String(data.memberA || '');
    const memberB = String(data.memberB || '');
    const amA = memberA === myAuthUid;
    return {
      pairId: d.id,
      memberA,
      memberB,
      playerUidA: String(data.playerUidA || ''),
      playerUidB: String(data.playerUidB || ''),
      nameA: sanitizeNick(String(data.nameA || '探險者')),
      nameB: sanitizeNick(String(data.nameB || '探險者')),
      friendAuthUid: amA ? memberB : memberA,
      friendPlayerUid: amA ? String(data.playerUidB || '') : String(data.playerUidA || ''),
      friendName: amA
        ? sanitizeNick(String(data.nameB || '探險者'))
        : sanitizeNick(String(data.nameA || '探險者')),
      lastMessagePreview: String(data.lastMessagePreview || ''),
      lastMessageSenderUid: String(data.lastMessageSenderUid || ''),
      lastMessageAtMs: tsToMs(data.lastMessageAt),
      createdAtMs: tsToMs(data.createdAt),
    };
  };

  const emitMerged = () => {
    const merged = new Map<string, CloudFriendship>();
    for (const item of [...listA, ...listB]) {
      merged.set(item.pairId, item);
    }
    onChange(Array.from(merged.values()).sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs));
  };

  const unsubA = onSnapshot(
    query(collection(db, 'friendships'), where('memberA', '==', myAuthUid), limit(60)),
    (snap) => {
      listA = snap.docs.map((d) => mapDoc(d));
      emitMerged();
    },
    (err) => console.error('Friendships A subscription error:', err),
  );

  const unsubB = onSnapshot(
    query(collection(db, 'friendships'), where('memberB', '==', myAuthUid), limit(60)),
    (snap) => {
      listB = snap.docs.map((d) => mapDoc(d));
      emitMerged();
    },
    (err) => console.error('Friendships B subscription error:', err),
  );

  return () => {
    unsubA();
    unsubB();
  };
}

export function subscribeChatMessages(
  pairId: string,
  onChange: (messages: CloudChatMessage[]) => void,
  onError?: (err: unknown) => void,
): () => void {
  const q = query(
    collection(db, 'friendships', pairId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            senderAuthUid: String(data.senderAuthUid || ''),
            senderName: sanitizeNick(String(data.senderName || '探險者')),
            text: String(data.text || ''),
            createdAtMs: tsToMs(data.createdAt),
          };
        })
        .reverse();
      onChange(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.error('Chat messages subscription error:', err);
    },
  );
}

export async function sendCloudChatMessage(params: {
  pairId: string;
  senderAuthUid: string;
  senderName: string;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 400);
  if (!cleanText) return;
  const msgId = `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `friendships/${params.pairId}/messages/${msgId}`;
  const msgRef = doc(db, 'friendships', params.pairId, 'messages', msgId);
  const pairRef = doc(db, 'friendships', params.pairId);
  const preview = cleanText.slice(0, 80);

  try {
    const batch = writeBatch(db);
    batch.set(msgRef, {
      senderAuthUid: params.senderAuthUid,
      senderName: sanitizeNick(params.senderName),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
    batch.update(pairRef, {
      lastMessagePreview: preview,
      lastMessageSenderUid: params.senderAuthUid,
      lastMessageAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
