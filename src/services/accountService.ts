import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, FIREBASE_PROJECT_ID, handleFirestoreError, OperationType } from '../firebase';
import type { FriendEntry, MapId } from '../shared/types';
import { syncPlayerDirectoryEntry } from './socialService';

export interface CareerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  totalSurvivalTime: number;
  totalChasedTime: number;
  totalItemsUsed: number;
  totalPhotosTaken: number;
  totalBreachesSealed: number;
  totalTimesCaught: number;
  totalGhostCaptures: number;
  totalDistanceTraveled: number;
}

export const EMPTY_CAREER_STATS: CareerStats = {
  matchesPlayed: 0,
  wins: 0,
  losses: 0,
  totalSurvivalTime: 0,
  totalChasedTime: 0,
  totalItemsUsed: 0,
  totalPhotosTaken: 0,
  totalBreachesSealed: 0,
  totalTimesCaught: 0,
  totalGhostCaptures: 0,
  totalDistanceTraveled: 0,
};

export interface UserAccountProfile {
  uid: string;
  playerUid: string;
  displayName: string;
  email: string;
  friends: FriendEntry[];
  careerStats: CareerStats;
  createdAtMs?: number;
}

export interface SavedMatchRecord {
  id: string;
  userId: string;
  mapId: MapId;
  mode: 'solo' | 'multi';
  role: 'human' | 'ghost_P';
  outcome: 'victory' | 'defeat';
  iWon: boolean;
  elapsed: number;
  survivalTime: number;
  chasedTime: number;
  itemsUsed: number;
  itemsPicked: number;
  photosTaken: number;
  breachesSealed: number;
  totalBreaches: number;
  timesCaught: number;
  propsActivated: number;
  distanceTraveled: number;
  ghostCaptures: number;
  createdAtMs: number;
}

const UID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generatePermanentPlayerUid(): string {
  let uid = '';
  for (let i = 0; i < 8; i++) {
    uid += UID_CHARS[Math.floor(Math.random() * UID_CHARS.length)];
  }
  return uid;
}

function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/[<>]/g, '').slice(0, 14);
  return cleaned.length > 0 ? cleaned : '夜行探險者';
}

function sanitizePlayerUid(raw?: string): string {
  if (!raw) return generatePermanentPlayerUid();
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  return cleaned.length >= 6 ? cleaned : generatePermanentPlayerUid();
}

function sanitizeFriends(list: FriendEntry[]): FriendEntry[] {
  const seen = new Set<string>();
  const out: FriendEntry[] = [];
  for (const f of list) {
    if (!f || typeof f.uid !== 'string') continue;
    const uid = f.uid.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
    if (uid.length < 6 || seen.has(uid)) continue;
    seen.add(uid);
    const name = (typeof f.name === 'string' ? f.name.trim().replace(/[<>]/g, '').slice(0, 24) : '') || `旅人_${uid.slice(0, 4)}`;
    const addedAt = typeof f.addedAt === 'number' && Number.isFinite(f.addedAt) && f.addedAt >= 0 ? Math.floor(f.addedAt) : Date.now();
    out.push({ uid, name, addedAt });
    if (out.length >= 60) break;
  }
  return out;
}

function normalizeCareerStats(raw: unknown): CareerStats {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<CareerStats>;
  return {
    matchesPlayed: Math.max(0, Math.floor(Number(s.matchesPlayed) || 0)),
    wins: Math.max(0, Math.floor(Number(s.wins) || 0)),
    losses: Math.max(0, Math.floor(Number(s.losses) || 0)),
    totalSurvivalTime: Math.max(0, Number(s.totalSurvivalTime) || 0),
    totalChasedTime: Math.max(0, Number(s.totalChasedTime) || 0),
    totalItemsUsed: Math.max(0, Math.floor(Number(s.totalItemsUsed) || 0)),
    totalPhotosTaken: Math.max(0, Math.floor(Number(s.totalPhotosTaken) || 0)),
    totalBreachesSealed: Math.max(0, Math.floor(Number(s.totalBreachesSealed) || 0)),
    totalTimesCaught: Math.max(0, Math.floor(Number(s.totalTimesCaught) || 0)),
    totalGhostCaptures: Math.max(0, Math.floor(Number(s.totalGhostCaptures) || 0)),
    totalDistanceTraveled: Math.max(0, Number(s.totalDistanceTraveled) || 0),
  };
}

export function formatAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return '此電子郵件已註冊過帳號，請直接登入或更換信箱。';
    case 'auth/invalid-email':
      return '電子郵件格式不正確，請確認後重試。';
    case 'auth/weak-password':
      return '密碼強度不足，請輸入至少 6 碼以上的密碼。';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return '帳號或密碼錯誤，請重新確認後再試。';
    case 'auth/too-many-requests':
      return '嘗試次數過多，請稍候片刻再重新登入。';
    case 'auth/operation-not-allowed':
      return `專案尚未啟用電子郵件／密碼登入，請至 Firebase Console（專案 ${FIREBASE_PROJECT_ID}）的 Authentication → Sign-in method 開啟「電子郵件／密碼」提供者。`;
    case 'auth/network-request-failed':
      return '連線雲端驗證失敗，請檢查網路狀態後重試。';
    default:
      return err instanceof Error ? err.message : '帳號驗證發生未知錯誤，請稍後再試。';
  }
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function loadOrInitUserProfile(
  user: User,
  fallback?: { displayName?: string; playerUid?: string; friends?: FriendEntry[] },
): Promise<UserAccountProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      const createdTs = data.createdAt as Timestamp | undefined;
      const profile: UserAccountProfile = {
        uid: user.uid,
        playerUid: sanitizePlayerUid(typeof data.playerUid === 'string' ? data.playerUid : fallback?.playerUid),
        displayName: sanitizeDisplayName(
          typeof data.displayName === 'string' ? data.displayName : user.displayName || fallback?.displayName || '夜行探險者',
        ),
        email: typeof data.email === 'string' ? data.email : user.email || '',
        friends: Array.isArray(data.friends) ? sanitizeFriends(data.friends as FriendEntry[]) : [],
        careerStats: normalizeCareerStats(data.careerStats),
        createdAtMs: createdTs && typeof createdTs.toMillis === 'function' ? createdTs.toMillis() : undefined,
      };
      void syncPlayerDirectoryEntry(user.uid, profile.playerUid, profile.displayName);
      return profile;
    }

    const displayName = sanitizeDisplayName(fallback?.displayName || user.displayName || '夜行探險者');
    const playerUid = sanitizePlayerUid(fallback?.playerUid);
    const email = (user.email || '').trim().slice(0, 120);
    const friends = sanitizeFriends(fallback?.friends ?? []);
    const payload = {
      uid: user.uid,
      playerUid,
      displayName,
      email,
      friends,
      careerStats: { ...EMPTY_CAREER_STATS },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    void syncPlayerDirectoryEntry(user.uid, playerUid, displayName);
    return {
      uid: user.uid,
      playerUid,
      displayName,
      email,
      friends,
      careerStats: { ...EMPTY_CAREER_STATS },
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function registerWithEmailPassword(params: {
  email: string;
  password: string;
  displayName: string;
  inheritPlayerUid?: string;
  inheritFriends?: FriendEntry[];
}): Promise<UserAccountProfile> {
  const cleanEmail = params.email.trim().toLowerCase().slice(0, 120);
  const cleanName = sanitizeDisplayName(params.displayName);
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
  try {
    await updateProfile(cred.user, { displayName: cleanName });
  } catch {
    // Non-fatal; Firestore profile is authoritative
  }
  return loadOrInitUserProfile(cred.user, {
    displayName: cleanName,
    playerUid: params.inheritPlayerUid,
    friends: params.inheritFriends,
  });
}

export async function loginWithEmailPassword(email: string, password: string): Promise<UserAccountProfile> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return loadOrInitUserProfile(cred.user);
}

export async function logoutAccount(): Promise<void> {
  await signOut(auth);
}

export async function saveCloudDisplayName(userId: string, displayName: string): Promise<string> {
  const cleanName = sanitizeDisplayName(displayName);
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      const pUid = snap.exists() && typeof snap.data().playerUid === 'string' ? snap.data().playerUid : '';
      if (pUid) {
        void syncPlayerDirectoryEntry(userId, pUid, cleanName);
      }
    } catch {
      // Non-fatal
    }
    return cleanName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudFriends(userId: string, friends: FriendEntry[]): Promise<FriendEntry[]> {
  const cleanFriends = sanitizeFriends(friends);
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      friends: cleanFriends,
      updatedAt: serverTimestamp(),
    });
    return cleanFriends;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface RecordMatchPayload {
  mapId: MapId;
  mode: 'solo' | 'multi';
  role: 'human' | 'ghost_P';
  outcome: 'victory' | 'defeat';
  iWon: boolean;
  elapsed: number;
  survivalTime: number;
  chasedTime: number;
  itemsUsed: number;
  itemsPicked: number;
  photosTaken: number;
  breachesSealed: number;
  totalBreaches: number;
  timesCaught: number;
  propsActivated: number;
  distanceTraveled: number;
  ghostCaptures: number;
}

export async function recordMatchToCloud(
  userId: string,
  payload: RecordMatchPayload,
): Promise<SavedMatchRecord> {
  const matchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const matchPath = `users/${userId}/matches/${matchId}`;
  const userRef = doc(db, 'users', userId);
  const matchRef = doc(db, 'users', userId, 'matches', matchId);

  const safeElapsed = Math.max(0, Math.min(3600, Math.round(payload.elapsed * 10) / 10));
  const safeSurvival = Math.max(0, Math.min(3600, Math.round(payload.survivalTime * 10) / 10));
  const safeChased = Math.max(0, Math.min(3600, Math.round(payload.chasedTime * 10) / 10));
  const safeItemsUsed = Math.max(0, Math.min(500, Math.floor(payload.itemsUsed)));
  const safeItemsPicked = Math.max(0, Math.min(500, Math.floor(payload.itemsPicked)));
  const safePhotos = Math.max(0, Math.min(100, Math.floor(payload.photosTaken)));
  const safeSealed = Math.max(0, Math.min(100, Math.floor(payload.breachesSealed)));
  const safeTotalBreaches = Math.max(0, Math.min(100, Math.floor(payload.totalBreaches)));
  const safeCaught = Math.max(0, Math.min(100, Math.floor(payload.timesCaught)));
  const safeProps = Math.max(0, Math.min(500, Math.floor(payload.propsActivated)));
  const safeDist = Math.max(0, Math.min(100000, Math.round(payload.distanceTraveled * 10) / 10));
  const safeCaptures = Math.max(0, Math.min(500, Math.floor(payload.ghostCaptures)));

  const docBody = {
    userId,
    mapId: payload.mapId,
    mode: payload.mode,
    role: payload.role,
    outcome: payload.outcome,
    iWon: Boolean(payload.iWon),
    elapsed: safeElapsed,
    survivalTime: safeSurvival,
    chasedTime: safeChased,
    itemsUsed: safeItemsUsed,
    itemsPicked: safeItemsPicked,
    photosTaken: safePhotos,
    breachesSealed: safeSealed,
    totalBreaches: safeTotalBreaches,
    timesCaught: safeCaught,
    propsActivated: safeProps,
    distanceTraveled: safeDist,
    ghostCaptures: safeCaptures,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(matchRef, docBody);
    batch.update(userRef, {
      'careerStats.matchesPlayed': increment(1),
      'careerStats.wins': increment(payload.iWon ? 1 : 0),
      'careerStats.losses': increment(payload.iWon ? 0 : 1),
      'careerStats.totalSurvivalTime': increment(safeSurvival),
      'careerStats.totalChasedTime': increment(safeChased),
      'careerStats.totalItemsUsed': increment(safeItemsUsed),
      'careerStats.totalPhotosTaken': increment(safePhotos),
      'careerStats.totalBreachesSealed': increment(safeSealed),
      'careerStats.totalTimesCaught': increment(safeCaught),
      'careerStats.totalGhostCaptures': increment(safeCaptures),
      'careerStats.totalDistanceTraveled': increment(safeDist),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      id: matchId,
      ...docBody,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, matchPath);
  }
}

export async function fetchRecentMatches(userId: string): Promise<SavedMatchRecord[]> {
  const path = `users/${userId}/matches`;
  try {
    const q = query(
      collection(db, 'users', userId, 'matches'),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt as Timestamp | undefined;
      return {
        id: d.id,
        userId: String(data.userId || userId),
        mapId: data.mapId === 'ancient_village' ? 'ancient_village' : 'factory',
        mode: data.mode === 'multi' ? 'multi' : 'solo',
        role: data.role === 'ghost_P' ? 'ghost_P' : 'human',
        outcome: data.outcome === 'victory' ? 'victory' : 'defeat',
        iWon: Boolean(data.iWon),
        elapsed: Number(data.elapsed) || 0,
        survivalTime: Number(data.survivalTime) || 0,
        chasedTime: Number(data.chasedTime) || 0,
        itemsUsed: Number(data.itemsUsed) || 0,
        itemsPicked: Number(data.itemsPicked) || 0,
        photosTaken: Number(data.photosTaken) || 0,
        breachesSealed: Number(data.breachesSealed) || 0,
        totalBreaches: Number(data.totalBreaches) || 0,
        timesCaught: Number(data.timesCaught) || 0,
        propsActivated: Number(data.propsActivated) || 0,
        distanceTraveled: Number(data.distanceTraveled) || 0,
        ghostCaptures: Number(data.ghostCaptures) || 0,
        createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
