/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GameAudio,
  loadAudioPreferences,
  saveAudioPreferences,
  type AudioPreferences,
} from './game/audio';
import { NetClient, type NetConnectionStatus } from './game/netClient';
import {
  ThreeGameEngine,
  type AimedGhostInfo,
  type NearbyBreachInfo,
  type NearbyInteractableInfo,
} from './game/ThreeEngine';
import {
  FIXED_SIM_DT,
  MATCH_DURATION_SECONDS,
  activateInteractableProp,
  activatePlayerItem,
  applyDevCommand,
  createMatchState,
  dropPlayerItem,
  photographGhost,
  stepMatchSimulation,
} from './shared/gameSimulation';
import { CASE_FRAGMENTS } from './shared/storyContent';
import {
  MAP_CATALOG,
  type DecoyBell,
  type DevCommand,
  type DroppedRemnant,
  type EscapeRift,
  type FriendEntry,
  type FriendStatusInfo,
  type GameMatchState,
  type GhostConfig,
  type GhostState,
  type InteractableKind,
  type InteractableProp,
  type MaliceBreach,
  type MapId,
  type Obstacle,
  type PlayerInput,
  type PlayerRole,
  type PlayerState,
  type RoomInfo,
  type RoomInvitePayload,
  type RoomSummary,
  type ServerMessage,
  type SimEvent,
  type TrapHazard,
  type WsChatMessage,
  type WsFriendRequestItem,
  type WsLookupUserResult,
} from './shared/types';
import { AccountModal } from './components/AccountModal';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { ContactsChatModal } from './components/ContactsChatModal';
import { GameHud } from './components/GameHud';
import { ITEM_META } from './components/ItemIcons';
import { LoginCover } from './components/LoginCover';
import {
  PauseModal,
  ResultModal,
  type CloudSaveState,
  type FrozenResultSnapshot,
} from './components/StatusModals';
import { StoryOverlay } from './components/StoryOverlay';
import { StudyDeskMenu, type DeskMenuItemId } from './components/StudyDeskMenu';
import {
  TitleLobbyOverlay,
  type LanternTransitionPhase,
} from './components/TitleLobbyOverlay';
import {
  fetchRecentMatches,
  loadOrInitUserProfile,
  logoutAccount,
  recordMatchToCloud,
  saveCloudDisplayName,
  saveCloudFriends,
  subscribeAuthState,
  type RecordMatchPayload,
  type SavedMatchRecord,
  type UserAccountProfile,
} from './services/accountService';
import {
  lookupPlayerByUid,
  removeCloudFriendship,
  respondCloudFriendRequest,
  sendCloudChatMessage,
  sendCloudFriendRequest,
  subscribeChatMessages,
  subscribeCloudFriendships,
  subscribeIncomingFriendRequests,
  subscribeOutgoingFriendRequests,
  type CloudChatMessage,
  type CloudFriendRequest,
  type CloudFriendship,
} from './services/socialService';

type AppScreenState =
  | 'title'
  | 'desk'
  | 'solo_setup'
  | 'multi_setup'
  | 'lobby'
  | 'playing'
  | 'paused'
  | 'gameover';

const SOLO_PLAYER_ID = 'solo_local_player';
const UID_STORAGE_KEY = 'xunji_player_uid';
const FRIENDS_STORAGE_KEY = 'xunji_friends_v1';
const REGISTERED_FLAG_KEY = 'xunji_nickname_registered_v1';
const UID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function loadOrCreateUid(): string {
  try {
    const saved = localStorage.getItem(UID_STORAGE_KEY);
    if (saved && /^[A-Z0-9]{6,10}$/.test(saved)) return saved;
    let uid = '';
    for (let i = 0; i < 8; i++) {
      uid += UID_CHARS[Math.floor(Math.random() * UID_CHARS.length)];
    }
    localStorage.setItem(UID_STORAGE_KEY, uid);
    return uid;
  } catch {
    return `U${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
  }
}

function loadSavedFriends(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(FRIENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (f): f is FriendEntry =>
          Boolean(f) &&
          typeof f.uid === 'string' &&
          f.uid.length >= 6 &&
          typeof f.name === 'string',
      )
      .slice(0, 60);
  } catch {
    return [];
  }
}

function persistFriends(list: FriendEntry[]): void {
  try {
    localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage denial
  }
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeGameEngine | null>(null);
  const netRef = useRef<NetClient | null>(null);
  const audioRef = useRef<GameAudio | null>(null);

  const [screen, setScreen] = useState<AppScreenState>('title');
  const screenRef = useRef<AppScreenState>('title');
  const [lanternPhase, setLanternPhase] = useState<LanternTransitionPhase>('idle');
  const lanternTimersRef = useRef<number[]>([]);

  // Offline local solo simulation state
  const [isSolo, setIsSolo] = useState(false);
  const isSoloRef = useRef(false);
  const soloMatchRef = useRef<GameMatchState | null>(null);
  const soloInputRef = useRef<PlayerInput>({
    moveForward: 0,
    moveRight: 0,
    yaw: 0,
    pitch: 0,
    sprint: false,
    crouch: false,
  });
  const soloInputSeqRef = useRef(0);
  const soloInputQueueRef = useRef<Array<{ seq: number; input: PlayerInput }>>([]);
  const soloTimerRef = useRef<number | null>(null);
  const soloLastTickRef = useRef<number>(0);
  const lastHudSyncRef = useRef<number>(0);

  const [connectionStatus, setConnectionStatus] = useState<NetConnectionStatus>('connecting');
  const [rttMs, setRttMs] = useState(0);
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('phantom_corridor_name') || '夜行探險者';
    } catch {
      return '夜行探險者';
    }
  });
  const playerNameRef = useRef(playerName);

  const [playerUid, setPlayerUid] = useState<string>(() => loadOrCreateUid());
  const playerUidRef = useRef(playerUid);
  const [savedFriends, setSavedFriends] = useState<FriendEntry[]>(() => loadSavedFriends());
  const savedFriendsRef = useRef<FriendEntry[]>(savedFriends);
  const [friendStatuses, setFriendStatuses] = useState<Record<string, FriendStatusInfo>>({});
  const [incomingInvite, setIncomingInvite] = useState<RoomInvitePayload | null>(null);
  const [incomingFriendNotice, setIncomingFriendNotice] = useState<{
    fromUid: string;
    fromName: string;
  } | null>(null);

  const [playerId, setPlayerId] = useState<string | null>(null);
  const playerIdRef = useRef<string | null>(null);
  const [room, setRoom] = useState<RoomInfo | null>(null);
  const roomRef = useRef<RoomInfo | null>(null);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Persistent cloud account state (Email/Password + Guest fallback)
  const [authLoading, setAuthLoading] = useState(true);
  const [accountProfile, setAccountProfile] = useState<UserAccountProfile | null>(null);
  const accountProfileRef = useRef<UserAccountProfile | null>(null);
  const [recentMatches, setRecentMatches] = useState<SavedMatchRecord[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [audioModalOpen, setAudioModalOpen] = useState(false);
  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [audioPrefs, setAudioPrefs] = useState<AudioPreferences>(() => loadAudioPreferences());
  const [hasRegisteredNickname, setHasRegisteredNickname] = useState<boolean>(() => {
    try {
      return localStorage.getItem(REGISTERED_FLAG_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [coverTransitioning, setCoverTransitioning] = useState(false);

  // Cloud Firestore friends & chat state
  const [cloudFriendships, setCloudFriendships] = useState<CloudFriendship[]>([]);
  const [cloudIncomingRequests, setCloudIncomingRequests] = useState<CloudFriendRequest[]>([]);
  const [cloudOutgoingRequests, setCloudOutgoingRequests] = useState<CloudFriendRequest[]>([]);
  const [activeCloudPairId, setActiveCloudPairId] = useState<string | null>(null);
  const [cloudActiveMessages, setCloudActiveMessages] = useState<CloudChatMessage[]>([]);

  // WebSocket live relay fallback state for nickname-only unlinked players
  const [wsLookupResult, setWsLookupResult] = useState<WsLookupUserResult | null>(null);
  const [wsIncomingRequests, setWsIncomingRequests] = useState<WsFriendRequestItem[]>([]);
  const [wsOutgoingRequests, setWsOutgoingRequests] = useState<WsFriendRequestItem[]>([]);
  const [wsChatMessagesByUid, setWsChatMessagesByUid] = useState<Record<string, WsChatMessage[]>>({});

  const [cloudSaveState, setCloudSaveState] = useState<CloudSaveState>('idle');
  const matchRecordedRef = useRef(false);
  const lastMatchPayloadRef = useRef<RecordMatchPayload | null>(null);
  const nameSaveTimerRef = useRef<number | null>(null);

  // Active match HUD state
  const [timeRemaining, setTimeRemaining] = useState(300);
  const timeRemainingRef = useRef(300);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const playersRef = useRef<PlayerState[]>([]);
  playersRef.current = players;
  const [ghosts, setGhosts] = useState<GhostState[]>([]);
  const ghostsRef = useRef<GhostState[]>([]);
  const [decoys, setDecoys] = useState<DecoyBell[]>([]);
  const [traps, setTraps] = useState<TrapHazard[]>([]);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [interactables, setInteractables] = useState<InteractableProp[]>([]);
  const [maliceBreaches, setMaliceBreaches] = useState<MaliceBreach[]>([]);
  const maliceBreachesRef = useRef<MaliceBreach[]>([]);
  const [droppedRemnants, setDroppedRemnants] = useState<DroppedRemnant[]>([]);
  const [escapeRift, setEscapeRift] = useState<EscapeRift | null>(null);
  const [maliceAmp, setMaliceAmp] = useState(1);
  const [storyAct, setStoryAct] = useState<1 | 2 | 3 | 4>(2);
  const [unlockedFragments, setUnlockedFragments] = useState(0);
  const unlockedFragmentsRef = useRef(0);
  const [nearbyProp, setNearbyProp] = useState<NearbyInteractableInfo | null>(null);
  const [nearbyBreach, setNearbyBreach] = useState<NearbyBreachInfo | null>(null);
  const [aimedGhost, setAimedGhost] = useState<AimedGhostInfo | null>(null);
  const [photoFlashActive, setPhotoFlashActive] = useState(false);
  const photoFlashTimerRef = useRef<number | null>(null);
  const [storyModalMode, setStoryModalMode] = useState<'prologue' | 'dossier' | null>(null);
  const seenPrologueRef = useRef(false);
  const pendingSoloStartRef = useRef<{
    cfg: GhostConfig;
    mapId: MapId;
    enableDev: boolean;
    durationSec: number;
  } | null>(null);
  const [localPose, setLocalPose] = useState({ x: 0, y: 0, z: 14, yaw: 0 });
  const [nearestDangerDist, setNearestDangerDist] = useState(999);
  const [anyBerserk, setAnyBerserk] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [muted, setMuted] = useState(false);
  const [alertBanner, setAlertBanner] = useState<{
    text: string;
    tone: 'danger' | 'info' | 'berserk';
  } | null>(null);
  const alertTimerRef = useRef<number | null>(null);
  const [frozenResult, setFrozenResult] = useState<FrozenResultSnapshot | null>(null);
  const [selectedMapId, setSelectedMapId] = useState<MapId>('factory');
  const [activeMapId, setActiveMapId] = useState<MapId>('factory');
  const [selectedMatchDuration, setSelectedMatchDuration] = useState<number>(MATCH_DURATION_SECONDS);
  const [devModeEnabled, setDevModeEnabled] = useState(false);
  const [devPanelOpen, setDevPanelOpen] = useState(false);
  const [devFreezeGhosts, setDevFreezeGhosts] = useState(false);
  const [thirdPersonMode, setThirdPersonMode] = useState(false);

  const autoRoomParamRef = useRef<string | null>(null);
  const matchGhostConfigRef = useRef<GhostConfig>({ countA: 2, countB: 2, countC: 1 });
  const matchMapIdRef = useRef<MapId>('factory');
  const matchDurationRef = useRef<number>(MATCH_DURATION_SECONDS);
  const matchDevModeRef = useRef<boolean>(false);
  const canUseDevToolsRef = useRef<boolean>(false);

  const stopSoloLoop = useCallback(() => {
    if (soloTimerRef.current !== null) {
      clearInterval(soloTimerRef.current);
      soloTimerRef.current = null;
    }
    soloMatchRef.current = null;
  }, []);

  const showBanner = useCallback((text: string, tone: 'danger' | 'info' | 'berserk', ms = 3600) => {
    setAlertBanner({ text, tone });
    if (alertTimerRef.current !== null) clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => {
      setAlertBanner(null);
      alertTimerRef.current = null;
    }, ms);
  }, []);

  const syncScreen = useCallback((next: AppScreenState) => {
    screenRef.current = next;
    setScreen(next);
    document.body.dataset.state =
      next === 'desk' || next === 'lobby' || next === 'solo_setup' || next === 'multi_setup'
        ? 'title'
        : next;
    if (next === 'playing') {
      engineRef.current?.setMode('playing');
    } else if (next === 'paused') {
      engineRef.current?.setMode('paused');
    } else if (next === 'gameover') {
      engineRef.current?.setMode('gameover');
    } else {
      engineRef.current?.setMode('tour');
    }
  }, []);

  const clearLanternTimers = useCallback(() => {
    for (const id of lanternTimersRef.current) {
      clearTimeout(id);
    }
    lanternTimersRef.current = [];
  }, []);

  const loadAccountHistory = useCallback(async (userId: string) => {
    setMatchesLoading(true);
    try {
      const list = await fetchRecentMatches(userId);
      setRecentMatches(list);
    } catch (err) {
      console.error('Failed to fetch recent matches:', err);
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  const persistMatchPayloadToCloud = useCallback(
    async (userId: string, payload: RecordMatchPayload) => {
      setCloudSaveState('saving');
      try {
        const saved = await recordMatchToCloud(userId, payload);
        matchRecordedRef.current = true;
        setCloudSaveState('saved');
        setRecentMatches((prev) => [saved, ...prev.filter((m) => m.id !== saved.id)].slice(0, 20));
        setAccountProfile((prev) => {
          if (!prev || prev.uid !== userId) return prev;
          const next: UserAccountProfile = {
            ...prev,
            careerStats: {
              matchesPlayed: prev.careerStats.matchesPlayed + 1,
              wins: prev.careerStats.wins + (payload.iWon ? 1 : 0),
              losses: prev.careerStats.losses + (payload.iWon ? 0 : 1),
              totalSurvivalTime: prev.careerStats.totalSurvivalTime + saved.survivalTime,
              totalChasedTime: prev.careerStats.totalChasedTime + saved.chasedTime,
              totalItemsUsed: prev.careerStats.totalItemsUsed + saved.itemsUsed,
              totalPhotosTaken: prev.careerStats.totalPhotosTaken + saved.photosTaken,
              totalBreachesSealed: prev.careerStats.totalBreachesSealed + saved.breachesSealed,
              totalTimesCaught: prev.careerStats.totalTimesCaught + saved.timesCaught,
              totalGhostCaptures: prev.careerStats.totalGhostCaptures + saved.ghostCaptures,
              totalDistanceTraveled: prev.careerStats.totalDistanceTraveled + saved.distanceTraveled,
            },
          };
          accountProfileRef.current = next;
          return next;
        });
      } catch (err) {
        console.error('Failed to record match to cloud:', err);
        setCloudSaveState('error');
      }
    },
    [],
  );

  const applySignedInProfile = useCallback(
    (profile: UserAccountProfile) => {
      accountProfileRef.current = profile;
      setAccountProfile(profile);

      playerUidRef.current = profile.playerUid;
      setPlayerUid(profile.playerUid);
      playerNameRef.current = profile.displayName;
      setPlayerName(profile.displayName);
      savedFriendsRef.current = profile.friends;
      setSavedFriends(profile.friends);

      setHasRegisteredNickname(true);
      try {
        localStorage.setItem(UID_STORAGE_KEY, profile.playerUid);
        localStorage.setItem('phantom_corridor_name', profile.displayName);
        localStorage.setItem(REGISTERED_FLAG_KEY, '1');
      } catch {
        // Ignore storage denial
      }
      persistFriends(profile.friends);

      if (netRef.current) {
        netRef.current.syncIdentity(profile.playerUid, profile.displayName);
        if (profile.friends.length > 0) {
          netRef.current.queryFriends(profile.friends.map((f) => f.uid));
        }
      }

      void loadAccountHistory(profile.uid);

      // If user just logged in from the post-match settlement modal, sync the completed match now
      if (
        screenRef.current === 'gameover' &&
        !matchRecordedRef.current &&
        lastMatchPayloadRef.current
      ) {
        void persistMatchPayloadToCloud(profile.uid, lastMatchPayloadRef.current);
      }
    },
    [loadAccountHistory, persistMatchPayloadToCloud],
  );

  const handleSimEvents = useCallback(
    (
      events: SimEvent[],
      currentPlayers: PlayerState[],
      currentGhosts: GhostState[],
      elapsed: number,
    ) => {
      const myId = playerIdRef.current;
      const myIsGhost = currentGhosts.some((g) => g.controllerId === myId);
      for (const ev of events) {
        if (ev.kind === 'pickup' && ev.playerId === myId && ev.itemType) {
          audioRef.current?.playPickup();
          showBanner(`獲得道具：${ITEM_META[ev.itemType].name}（按 E 或 1-3 使用）`, 'info', 2500);
        } else if (ev.kind === 'item_used' && ev.itemType) {
          if (ev.playerId === myId) {
            audioRef.current?.playItemUse(ev.itemType);
          }
          if (ev.itemType === 'flash' && ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.4, ev.z, 0xc084fc, 24);
          } else if (ev.itemType === 'mist_bomb' && ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.2, ev.z, 0xa855f7, 22);
          }
        } else if (ev.kind === 'item_dropped' && ev.playerId === myId && ev.itemType) {
          audioRef.current?.playDropItem();
          showBanner(`已捨棄道具：${ITEM_META[ev.itemType].name}`, 'info', 2000);
        } else if (ev.kind === 'sabotage_curse') {
          if (ev.targetPlayerId === myId) {
            audioRef.current?.playSabotageHit();
            engineRef.current?.addCameraTrauma(0.5);
            showBanner(
              `陷害警告：「${ev.playerName ?? '隊友'}」對你施放『嫁禍陰鈴』！7 秒內強制發聲引鬼！`,
              'danger',
              4200,
            );
          } else if (ev.playerId === myId) {
            showBanner(`嫁禍成功！「${ev.targetPlayerName ?? '隊友'}」正持續發出巨響！`, 'info', 3000);
          }
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.2, ev.z, 0xf43f5e, 18);
          }
        } else if (ev.kind === 'sabotage_swap') {
          if (ev.targetPlayerId === myId) {
            audioRef.current?.playSabotageHit();
            engineRef.current?.addCameraTrauma(0.75);
            showBanner(
              `陷害警告：「${ev.playerName ?? '隊友'}」發動『移形換位符』將你換到他的位置！`,
              'danger',
              4200,
            );
          } else if (ev.playerId === myId) {
            engineRef.current?.addCameraTrauma(0.35);
            showBanner(
              ev.targetPlayerName
                ? `換位成功！已與「${ev.targetPlayerName}」互換位置並獲得短暫護盾！`
                : '空間瞬移成功！已傳送至安全區域！',
              'info',
              3200,
            );
          }
          if (ev.fromX !== undefined && ev.fromZ !== undefined) {
            engineRef.current?.spawnBurst(ev.fromX, 1.1, ev.fromZ, 0x22d3ee, 18);
          }
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.1, ev.z, 0xfbbf24, 18);
          }
        } else if (ev.kind === 'trap_triggered') {
          if (ev.targetPlayerId === myId) {
            audioRef.current?.playSabotageHit();
            engineRef.current?.addCameraTrauma(0.65);
            showBanner(
              `踩中「${ev.playerName ?? '隊友'}」的『縛足鬼陣』！移速劇減且尖嘯引鬼！`,
              'danger',
              4000,
            );
          } else if (ev.playerId === myId) {
            showBanner(`陷阱觸發！「${ev.targetPlayerName ?? '隊友'}」踩中你的縛足鬼陣！`, 'info', 3200);
          }
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 0.8, ev.z, 0xfb923c, 22);
          }
        } else if (ev.kind === 'mist_blinded') {
          if (ev.targetPlayerId === myId) {
            audioRef.current?.playSabotageHit();
            engineRef.current?.addCameraTrauma(0.35);
            showBanner('踏入『迷魂瘴氣』！視野遮蔽且雷達失效！', 'danger', 3200);
          }
        } else if (ev.kind === 'prop_activated' && ev.propKind) {
          audioRef.current?.playPropActivate(ev.propKind);
          const colorMap: Record<InteractableKind, number> = {
            barricade: 0xf59e0b,
            brazier: 0xf97316,
            ward_gong: 0xfbbf24,
          };
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.4, ev.z, colorMap[ev.propKind], 20);
          }
          const labelMap: Record<InteractableKind, string> = {
            barricade: `${ev.playerName ?? '探險者'} 落下『封門鐵閘』阻擋通道！`,
            brazier: `${ev.playerName ?? '探險者'} 點燃『鎮邪火盆』灼傷並緩速鬼魂！`,
            ward_gong: `${ev.playerName ?? '探險者'} 敲響『鎮魂銅鑼』震暈並緩速周圍鬼魂！`,
          };
          showBanner(labelMap[ev.propKind], 'info', 3000);
        } else if (ev.kind === 'ghost_c_berserk') {
          audioRef.current?.playBerserkAlert();
          engineRef.current?.addCameraTrauma(0.45);
          showBanner(
            `警告：鬼 C 進入狂暴狀態！無法穿牆但可極速捕獲倖存者！`,
            'berserk',
            4200,
          );
        } else if (ev.kind === 'caught') {
          if (ev.playerId === myId) {
            audioRef.current?.playCaught();
            engineRef.current?.addCameraTrauma(0.9);
            showBanner(
              `被鬼 ${ev.ghostType ?? ''} 捕獲！剩餘 ${ev.livesRemaining ?? 1} 條命，已於隨機安全點復活！`,
              'danger',
              4200,
            );
          } else {
            showBanner(`${ev.playerName ?? '隊友'} 被鬼 ${ev.ghostType ?? ''} 抓到並觸發復活！`, 'danger', 3000);
          }
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.2, ev.z, 0x60a5fa, 18);
          }
        } else if (ev.kind === 'ghost_photographed') {
          if (ev.playerId === myId) {
            audioRef.current?.playCameraShutter(true);
            showBanner('拍攝成功！攝取 1 份「殘念」（此鬼魂整局僅可拍攝一次 · 相機冷卻 10 秒）', 'info', 3400);
          } else {
            showBanner(`${ev.playerName ?? '調查員'} 拍下鬼魂影像，取得 1 份殘念！`, 'info', 2800);
          }
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.5, ev.z, 0xfbbf24, 24);
          }
        } else if (ev.kind === 'photo_failed' && ev.playerId === myId) {
          audioRef.current?.playCameraShutter(false);
          const msgMap: Record<string, string> = {
            no_target: '鏡頭未對準可拍攝的鬼魂（需靠近並正對鬼魂），相機冷卻 10 秒',
            already_photographed: '此鬼魂已攝取過殘念，無法重複拍攝！（相機冷卻 10 秒）',
            cooldown: '相機快門冷卻中（需等待 10 秒）…',
            no_remnant: '尚未持有「殘念」！請先靠近鬼魂按 R / 右鍵拍照攝取',
          };
          showBanner(msgMap[ev.reason ?? 'no_target'] ?? '拍攝失敗', 'danger', 2400);
        } else if (ev.kind === 'breach_sealed') {
          audioRef.current?.playBreachSealed();
          const sealedNow = ev.sealedCount ?? 1;
          const totalNow = ev.totalBreaches ?? Math.max(3, maliceBreachesRef.current.length);
          unlockedFragmentsRef.current = Math.max(unlockedFragmentsRef.current, sealedNow);
          setUnlockedFragments(unlockedFragmentsRef.current);
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.4, ev.z, 0x34d399, 28);
          }
          const fragText = CASE_FRAGMENTS[(ev.fragmentIndex ?? sealedNow - 1) % CASE_FRAGMENTS.length];
          showBanner(
            `惡念缺口已消解 (${sealedNow}/${totalNow})！${fragText}`,
            'info',
            5200,
          );
        } else if (ev.kind === 'remnant_dropped') {
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.0, ev.z, 0xf59e0b, 20);
          }
          showBanner(
            `${ev.playerName ?? '調查員'} 倒下並掉落 ${ev.remnantAmount ?? 1} 份「殘念」，存活隊友可前往撿取！`,
            'danger',
            4400,
          );
        } else if (ev.kind === 'remnant_picked') {
          if (ev.playerId === myId) {
            audioRef.current?.playPickup();
            showBanner(`撿起隊友遺留的 ${ev.remnantAmount ?? 1} 份「殘念」！`, 'info', 3000);
          }
        } else if (ev.kind === 'escape_rift_opened') {
          audioRef.current?.playEscapeRiftOpened();
          engineRef.current?.addCameraTrauma(0.5);
          engineRef.current?.spawnBurst(ev.x ?? 0, 1.6, ev.z ?? 0, 0xfde047, 36);
          const riftLoc = matchMapIdRef.current === 'factory' ? '1F 西側出口' : '中央廣場';
          showBanner(
            `【第四幕：脫離異度】所有惡念缺口已歸位！${riftLoc}開啟「回歸現實裂隙」，立刻衝入逃脫！`,
            'berserk',
            6000,
          );
        } else if (ev.kind === 'eliminated') {
          if (ev.playerId === myId) {
            audioRef.current?.playCaught();
            engineRef.current?.addCameraTrauma(1.0);
            showBanner('生命耗盡！進入隊友觀戰視角', 'danger', 4500);
          } else {
            showBanner(`${ev.playerName ?? '調查員'} 已被淘汰！`, 'danger', 3200);
          }
        } else if (ev.kind === 'match_end' && ev.outcome) {
          audioRef.current?.stopMusic();
          stopSoloLoop();
          const iWon = myIsGhost ? ev.outcome !== 'victory' : ev.outcome === 'victory';
          audioRef.current?.playMatchEnd(iWon);
          const curBreaches = maliceBreachesRef.current;
          const sealedCount = ev.sealedCount ?? curBreaches.filter((b) => b.sealed).length;
          const totalBreaches = ev.totalBreaches ?? curBreaches.length;

          setFrozenResult({
            outcome: ev.outcome,
            defeatReason: ev.defeatReason,
            mapId: matchMapIdRef.current,
            elapsed,
            breachesSealed: sealedCount,
            totalBreaches,
            unlockedFragments: unlockedFragmentsRef.current,
            players: currentPlayers,
            ghosts: currentGhosts,
            localPlayerId: myId,
            localIsGhost: myIsGhost,
            isSolo: isSoloRef.current,
            ghostConfig: matchGhostConfigRef.current,
          });

          if (!matchRecordedRef.current) {
            const me = currentPlayers.find((p) => p.id === myId);
            const myGhost = currentGhosts.find((g) => g.controllerId === myId);
            const payload: RecordMatchPayload = {
              mapId: matchMapIdRef.current,
              mode: isSoloRef.current ? 'solo' : 'multi',
              role: myIsGhost ? 'ghost_P' : 'human',
              outcome: ev.outcome,
              iWon,
              elapsed,
              survivalTime: myIsGhost ? elapsed : (me?.survivalTime ?? elapsed),
              chasedTime: myIsGhost ? (myGhost?.huntingTime ?? 0) : (me?.chasedTime ?? 0),
              itemsUsed: myIsGhost ? 0 : (me?.itemsUsed ?? 0),
              itemsPicked: myIsGhost ? 0 : (me?.itemsPicked ?? 0),
              photosTaken: myIsGhost ? 0 : (me?.photosTaken ?? 0),
              breachesSealed: myIsGhost ? 0 : (me?.breachesSealed ?? 0),
              totalBreaches,
              timesCaught: myIsGhost ? 0 : (me?.timesCaught ?? 0),
              propsActivated: myIsGhost ? 0 : (me?.propsActivated ?? 0),
              distanceTraveled: myIsGhost
                ? (myGhost?.distanceTraveled ?? 0)
                : (me?.distanceTraveled ?? 0),
              ghostCaptures: myIsGhost ? (myGhost?.caughtCount ?? 0) : 0,
            };
            lastMatchPayloadRef.current = payload;
            const activeProfile = accountProfileRef.current;
            if (activeProfile) {
              void persistMatchPayloadToCloud(activeProfile.uid, payload);
            } else {
              setCloudSaveState('guest');
            }
          }

          syncScreen('gameover');
        }
      }
    },
    [persistMatchPayloadToCloud, showBanner, stopSoloLoop, syncScreen],
  );

  const applyLocalMatchStart = useCallback(
    (st: GameMatchState, myId: string, bannerText: string) => {
      matchGhostConfigRef.current = st.ghostConfig;
      matchMapIdRef.current = st.mapId;
      matchDurationRef.current = st.matchDuration;
      matchDevModeRef.current = Boolean(st.devModeEnabled);
      matchRecordedRef.current = false;
      lastMatchPayloadRef.current = null;
      setCloudSaveState('idle');
      playerIdRef.current = myId;
      setPlayerId(myId);
      setActiveMapId(st.mapId);
      setDevFreezeGhosts(Boolean(st.devFreezeGhosts));
      setDevPanelOpen(Boolean(st.devModeEnabled));
      setThirdPersonMode(false);
      engineRef.current?.setThirdPersonMode(false);
      setFrozenResult(null);
      setObstacles(st.obstacles);
      setInteractables(st.interactables ?? []);
      const initialBreaches = st.maliceBreaches ?? [];
      maliceBreachesRef.current = initialBreaches;
      setMaliceBreaches(initialBreaches);
      setDroppedRemnants(st.droppedRemnants ?? []);
      setEscapeRift(st.escapeRift ?? null);
      setMaliceAmp(st.maliceAmp ?? 1);
      setStoryAct(st.storyAct ?? 2);
      unlockedFragmentsRef.current = 0;
      setUnlockedFragments(0);
      setNearbyProp(null);
      setNearbyBreach(null);
      setAimedGhost(null);
      timeRemainingRef.current = st.timeRemaining;
      setTimeRemaining(st.timeRemaining);
      setPlayers(st.players);
      setGhosts(st.ghosts);
      ghostsRef.current = st.ghosts;
      setDecoys(st.decoys);
      setTraps(st.traps ?? []);
      engineRef.current?.setLocalDevFlags(false, false);
      engineRef.current?.loadMatchState(st, myId);
      audioRef.current?.startMusic();
      syncScreen('playing');
      (document.activeElement as HTMLElement | null)?.blur?.();
      showBanner(bannerText, 'info', 4600);
    },
    [showBanner, syncScreen],
  );

  const startSoloMatch = useCallback(
    (
      cfg: GhostConfig,
      mapId: MapId = matchMapIdRef.current,
      enableDev: boolean = matchDevModeRef.current,
      durationSec: number = matchDurationRef.current,
    ) => {
      stopSoloLoop();
      // Disconnect any active multiplayer session cleanly so solo is strictly offline
      if (roomRef.current) {
        netRef.current?.leaveRoom();
        roomRef.current = null;
        setRoom(null);
      }
      isSoloRef.current = true;
      setIsSolo(true);
      setErrorMsg(null);

      const cleanName = playerNameRef.current.trim().slice(0, 14) || '夜行探險者';
      const match = createMatchState({
        seed: Math.floor(Math.random() * 1_000_000) + 1,
        mapId,
        matchDuration: durationSec,
        devModeEnabled: enableDev,
        ghostConfig: cfg,
        players: [{ id: SOLO_PLAYER_ID, name: cleanName, colorIndex: 0 }],
        isSolo: true,
      });
      soloMatchRef.current = match;
      soloInputSeqRef.current = 0;
      soloInputQueueRef.current = [];
      soloLastTickRef.current = performance.now();
      lastHudSyncRef.current = 0;

      const mapTitle = MAP_CATALOG[mapId]?.name ?? '廢棄工廠';
      applyLocalMatchStart(
        match,
        SOLO_PLAYER_ID,
        `${mapTitle} · 【第二幕】共 ${match.maliceBreaches.length} 個惡念缺口！靠近鬼魂按 R/右鍵拍照取殘念，再按 F 消解缺口${
          enableDev ? '（開發者模式已啟用 · F9）' : ''
        }`,
      );

      soloTimerRef.current = window.setInterval(() => {
        const m = soloMatchRef.current;
        if (!m || m.phase !== 'playing') return;
        const now = performance.now();
        // Pause simulation while pause modal is open in offline solo mode
        if (screenRef.current !== 'playing') {
          soloLastTickRef.current = now;
          soloInputQueueRef.current = [];
          return;
        }

        const me = m.players[0];
        const prevAct = m.storyAct;
        const prevRiftActive = m.escapeRift.active;
        const allEvents: SimEvent[] = [];
        const queued = soloInputQueueRef.current;

        if (queued.length > 0) {
          soloInputQueueRef.current = [];
          for (const entry of queued) {
            if (m.phase !== 'playing') break;
            if (me) me.lastInputSeq = entry.seq;
            const stepEvents = stepMatchSimulation(
              m,
              { [SOLO_PLAYER_ID]: entry.input },
              FIXED_SIM_DT,
              Math.random,
              Date.now(),
            );
            if (stepEvents.length > 0) allEvents.push(...stepEvents);
          }
          soloLastTickRef.current = now;
        } else if (now - soloLastTickRef.current >= FIXED_SIM_DT * 900) {
          soloLastTickRef.current = now;
          if (me) me.lastInputSeq = soloInputSeqRef.current;
          const stepEvents = stepMatchSimulation(
            m,
            { [SOLO_PLAYER_ID]: soloInputRef.current },
            FIXED_SIM_DT,
            Math.random,
            Date.now(),
          );
          if (stepEvents.length > 0) allEvents.push(...stepEvents);
        } else {
          return;
        }

        timeRemainingRef.current = m.timeRemaining;
        ghostsRef.current = m.ghosts;
        if (me) {
          engineRef.current?.setLocalDevFlags(Boolean(me.devFlyMode), Boolean(me.devSuperSpeed));
        }

        // Always update 3D WebGL engine at full 30Hz for silky motion
        engineRef.current?.applySnapshot(
          m.players,
          m.ghosts,
          m.items,
          m.decoys,
          m.traps,
          m.mistClouds,
          m.interactables.map((p) => ({
            id: p.id,
            activeTimer: p.activeTimer,
            cooldownTimer: p.cooldownTimer,
          })),
          m.maliceBreaches,
          m.droppedRemnants,
          m.escapeRift,
        );

        // Throttle React HUD state updates to ~10Hz (or immediately on game events) to keep 60/120Hz camera jitter-free
        const urgentHud =
          allEvents.length > 0 ||
          m.phase !== 'playing' ||
          m.storyAct !== prevAct ||
          m.escapeRift.active !== prevRiftActive ||
          now - lastHudSyncRef.current >= 100;

        if (urgentHud) {
          lastHudSyncRef.current = now;
          setTimeRemaining(m.timeRemaining);
          setPlayers([...m.players]);
          setGhosts([...m.ghosts]);
          setDecoys([...m.decoys]);
          setTraps([...m.traps]);
          setInteractables(m.interactables.map((p) => ({ ...p })));
          const nextBreaches = m.maliceBreaches.map((b) => ({ ...b }));
          maliceBreachesRef.current = nextBreaches;
          setMaliceBreaches(nextBreaches);
          setDroppedRemnants(m.droppedRemnants.map((r) => ({ ...r })));
          setEscapeRift({ ...m.escapeRift });
          setMaliceAmp(m.maliceAmp);
          setStoryAct(m.storyAct);
          setDevFreezeGhosts(Boolean(m.devFreezeGhosts));
        }

        if (allEvents.length > 0) {
          handleSimEvents(allEvents, [...m.players], [...m.ghosts], m.elapsed);
        }
      }, 1000 / 30);
    },
    [applyLocalMatchStart, handleSimEvents, stopSoloLoop],
  );

  const handleServerMessage = useCallback(
    (msg: ServerMessage) => {
      if (isSoloRef.current) return;

      if (msg.type === 'welcome') {
        playerIdRef.current = msg.playerId;
        setPlayerId(msg.playerId);
        if (msg.uid) {
          playerUidRef.current = msg.uid;
          setPlayerUid(msg.uid);
          try {
            localStorage.setItem(UID_STORAGE_KEY, msg.uid);
          } catch {
            // Ignore
          }
        }
        const uids = savedFriendsRef.current.map((f) => f.uid);
        if (uids.length > 0) {
          netRef.current?.queryFriends(uids);
        }

        if (autoRoomParamRef.current) {
          const code = autoRoomParamRef.current;
          autoRoomParamRef.current = null;
          syncScreen('multi_setup');
          netRef.current?.joinRoom(code, playerNameRef.current);
        }
        return;
      }

      if (msg.type === 'friend_added') {
        const info = msg.friend;
        setSavedFriends((prev) => {
          const exists = prev.some((f) => f.uid === info.uid);
          const next = exists
            ? prev.map((f) => (f.uid === info.uid ? { ...f, name: info.name } : f))
            : [{ uid: info.uid, name: info.name, addedAt: Date.now() }, ...prev];
          savedFriendsRef.current = next;
          persistFriends(next);
          if (accountProfileRef.current) {
            void saveCloudFriends(accountProfileRef.current.uid, next).catch(() => {});
          }
          return next;
        });
        setFriendStatuses((prev) => ({ ...prev, [info.uid]: info }));
        setErrorMsg(null);
        return;
      }

      if (msg.type === 'friends_status') {
        setFriendStatuses((prev) => {
          const next = { ...prev };
          for (const info of msg.friends) {
            next[info.uid] = info;
          }
          return next;
        });
        setSavedFriends((prev) => {
          let changed = false;
          const byUid = new Map(msg.friends.map((i) => [i.uid, i]));
          const next = prev.map((entry) => {
            const live = byUid.get(entry.uid);
            if (live && live.status !== 'offline' && live.name && live.name !== entry.name) {
              changed = true;
              return { ...entry, name: live.name };
            }
            return entry;
          });
          if (changed) {
            savedFriendsRef.current = next;
            persistFriends(next);
          }
          return changed ? next : prev;
        });
        return;
      }

      if (msg.type === 'friend_notice') {
        if (!savedFriendsRef.current.some((f) => f.uid === msg.fromUid)) {
          audioRef.current?.playInviteChime();
          setIncomingFriendNotice({ fromUid: msg.fromUid, fromName: msg.fromName });
        }
        return;
      }

      if (msg.type === 'lookup_uid_result') {
        setWsLookupResult(msg.result);
        return;
      }

      if (msg.type === 'friend_request_incoming') {
        audioRef.current?.playInviteChime();
        setWsIncomingRequests((prev) => {
          if (prev.some((r) => r.requestId === msg.request.requestId)) return prev;
          return [msg.request, ...prev];
        });
        return;
      }

      if (msg.type === 'friend_request_sent') {
        setWsOutgoingRequests((prev) => {
          if (prev.some((r) => r.requestId === msg.request.requestId)) return prev;
          return [msg.request, ...prev];
        });
        return;
      }

      if (msg.type === 'friend_request_resolved') {
        setWsIncomingRequests((prev) =>
          prev.filter((r) => r.requestId !== msg.request.requestId),
        );
        setWsOutgoingRequests((prev) =>
          prev.filter((r) => r.requestId !== msg.request.requestId),
        );
        if (msg.friend) {
          const info = msg.friend;
          setSavedFriends((prev) => {
            const exists = prev.some((f) => f.uid === info.uid);
            const next = exists
              ? prev.map((f) => (f.uid === info.uid ? { ...f, name: info.name } : f))
              : [{ uid: info.uid, name: info.name, addedAt: Date.now() }, ...prev];
            savedFriendsRef.current = next;
            persistFriends(next);
            return next;
          });
          setFriendStatuses((prev) => ({ ...prev, [info.uid]: info }));
        }
        return;
      }

      if (msg.type === 'chat_history') {
        setWsChatMessagesByUid((prev) => ({
          ...prev,
          [msg.targetUid]: msg.messages,
        }));
        return;
      }

      if (msg.type === 'chat_message_received') {
        const chatMsg = msg.message;
        const peerUid =
          chatMsg.fromUid === playerUidRef.current ? chatMsg.toUid : chatMsg.fromUid;
        setWsChatMessagesByUid((prev) => {
          const bucket = prev[peerUid] ?? [];
          if (bucket.some((m) => m.id === chatMsg.id)) return prev;
          return {
            ...prev,
            [peerUid]: [...bucket, chatMsg].slice(-100),
          };
        });
        if (chatMsg.fromUid !== playerUidRef.current) {
          audioRef.current?.playInviteChime();
        }
        return;
      }

      if (msg.type === 'room_invite') {
        audioRef.current?.playInviteChime();
        setIncomingInvite(msg.invite);
        return;
      }

      if (msg.type === 'room_list') {
        setPublicRooms(msg.rooms);
        return;
      }

      if (msg.type === 'room_joined') {
        playerIdRef.current = msg.playerId;
        setPlayerId(msg.playerId);
        roomRef.current = msg.room;
        setRoom(msg.room);
        setErrorMsg(null);
        if (msg.room.phase !== 'playing') {
          syncScreen('lobby');
        }
        return;
      }

      if (msg.type === 'room_updated') {
        roomRef.current = msg.room;
        setRoom(msg.room);
        return;
      }

      if (msg.type === 'room_left') {
        audioRef.current?.stopMusic();
        roomRef.current = null;
        setRoom(null);
        setFrozenResult(null);
        syncScreen('multi_setup');
        netRef.current?.requestRoomList();
        return;
      }

      if (msg.type === 'match_started') {
        isSoloRef.current = false;
        setIsSolo(false);
        const st = msg.state;
        const myId = playerIdRef.current ?? '';
        const amGhost = st.ghosts.some((g) => g.controllerId === myId);
        const mapTitle = MAP_CATALOG[st.mapId]?.name ?? '廢棄工廠';
        applyLocalMatchStart(
          st,
          myId,
          amGhost
            ? `${mapTitle} · 獵殺開始！你是異度遊魂（無特殊能力，無法看見惡念缺口），請阻止調查員逃脫！`
            : `${mapTitle} · 【第二幕】共 ${st.maliceBreaches.length} 個惡念缺口！靠近鬼魂按 R/右鍵拍照取殘念，按 F 消解缺口！`,
        );
        return;
      }

      if (msg.type === 'state_snapshot') {
        timeRemainingRef.current = msg.timeRemaining;
        ghostsRef.current = msg.ghosts;
        if (msg.maliceBreaches) {
          maliceBreachesRef.current = msg.maliceBreaches;
        }
        const myPlayer = msg.players.find((p) => p.id === playerIdRef.current);
        if (myPlayer) {
          engineRef.current?.setLocalDevFlags(
            Boolean(myPlayer.devFlyMode),
            Boolean(myPlayer.devSuperSpeed),
          );
        }
        engineRef.current?.applySnapshot(
          msg.players,
          msg.ghosts,
          msg.items,
          msg.decoys,
          msg.traps ?? [],
          msg.mistClouds ?? [],
          msg.interactableStates,
          msg.maliceBreaches,
          msg.droppedRemnants,
          msg.escapeRift,
        );

        const now = performance.now();
        if (msg.events.length > 0 || now - lastHudSyncRef.current >= 100) {
          lastHudSyncRef.current = now;
          setTimeRemaining(msg.timeRemaining);
          setPlayers(msg.players);
          setGhosts(msg.ghosts);
          setDecoys(msg.decoys);
          setTraps(msg.traps ?? []);
          if (msg.devFreezeGhosts !== undefined) {
            setDevFreezeGhosts(msg.devFreezeGhosts);
          }
          if (msg.maliceAmp !== undefined) setMaliceAmp(msg.maliceAmp);
          if (msg.storyAct !== undefined) setStoryAct(msg.storyAct);
          if (msg.maliceBreaches) {
            setMaliceBreaches(msg.maliceBreaches);
          }
          if (msg.droppedRemnants) setDroppedRemnants(msg.droppedRemnants);
          if (msg.escapeRift) setEscapeRift(msg.escapeRift);
          if (msg.interactableStates) {
            const map = new Map(msg.interactableStates.map((s) => [s.id, s]));
            setInteractables((prev) =>
              prev.map((p) => {
                const s = map.get(p.id);
                return s ? { ...p, activeTimer: s.activeTimer, cooldownTimer: s.cooldownTimer } : p;
              }),
            );
          }
        }
        if (msg.events.length > 0) {
          handleSimEvents(msg.events, msg.players, msg.ghosts, msg.elapsed);
        }
        return;
      }

      if (msg.type === 'error') {
        setErrorMsg(msg.message);
      }
    },
    [applyLocalMatchStart, handleSimEvents, syncScreen],
  );

  const handleServerMsgRef = useRef(handleServerMessage);
  handleServerMsgRef.current = handleServerMessage;

  const ensureNetConnected = useCallback(() => {
    if (netRef.current) return netRef.current;
    const net = new NetClient({
      onStatusChange: (st, rtt) => {
        setConnectionStatus(st);
        setRttMs(rtt);
      },
      onMessage: (msg) => handleServerMsgRef.current(msg),
    });
    netRef.current = net;
    net.connect(playerNameRef.current, playerUidRef.current);
    return net;
  }, []);

  const togglePause = useCallback(() => {
    if (screenRef.current === 'playing') {
      syncScreen('paused');
    } else if (screenRef.current === 'paused') {
      syncScreen('playing');
    }
  }, [syncScreen]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleUseItem = useCallback(
    (slot: number) => {
      audioRef.current?.unlock();
      if (isSoloRef.current && soloMatchRef.current) {
        const ev = activatePlayerItem(soloMatchRef.current, SOLO_PLAYER_ID, slot, Date.now());
        if (ev.length > 0) {
          handleSimEvents(
            ev,
            [...soloMatchRef.current.players],
            [...soloMatchRef.current.ghosts],
            soloMatchRef.current.elapsed,
          );
        }
        return;
      }
      netRef.current?.useItem(slot);
    },
    [handleSimEvents],
  );

  const handleDropItem = useCallback(
    (slot: number) => {
      audioRef.current?.unlock();
      if (isSoloRef.current && soloMatchRef.current) {
        const ev = dropPlayerItem(soloMatchRef.current, SOLO_PLAYER_ID, slot, Date.now());
        if (ev.length > 0) {
          handleSimEvents(
            ev,
            [...soloMatchRef.current.players],
            [...soloMatchRef.current.ghosts],
            soloMatchRef.current.elapsed,
          );
        }
        return;
      }
      netRef.current?.dropItem(slot);
    },
    [handleSimEvents],
  );

  const handleInteract = useCallback(() => {
    audioRef.current?.unlock();
    if (isSoloRef.current && soloMatchRef.current) {
      const m = soloMatchRef.current;
      const ev = activateInteractableProp(m, SOLO_PLAYER_ID, Date.now());
      const nextBreaches = m.maliceBreaches.map((b) => ({ ...b }));
      maliceBreachesRef.current = nextBreaches;
      setMaliceBreaches(nextBreaches);
      setEscapeRift({ ...m.escapeRift });
      setStoryAct(m.storyAct);
      setPlayers([...m.players]);
      engineRef.current?.applySnapshot(
        m.players,
        m.ghosts,
        m.items,
        m.decoys,
        m.traps,
        m.mistClouds,
        m.interactables.map((p) => ({
          id: p.id,
          activeTimer: p.activeTimer,
          cooldownTimer: p.cooldownTimer,
        })),
        m.maliceBreaches,
        m.droppedRemnants,
        m.escapeRift,
      );
      if (ev.length > 0) {
        handleSimEvents(ev, [...m.players], [...m.ghosts], m.elapsed);
      }
      return;
    }
    netRef.current?.interact();
  }, [handleSimEvents]);

  const handlePhotograph = useCallback(() => {
    audioRef.current?.unlock();
    const myId = playerIdRef.current;
    if (ghostsRef.current.some((g) => g.controllerId === myId)) return;

    const currentMe =
      isSoloRef.current && soloMatchRef.current
        ? soloMatchRef.current.players.find((p) => p.id === SOLO_PLAYER_ID)
        : playersRef.current.find((p) => p.id === myId);
    if (!currentMe || !currentMe.alive) return;

    const cd = currentMe.photoCooldown ?? 0;
    if (cd > 0) {
      showBanner(`相機冷卻中，請等待 ${cd.toFixed(1)} 秒後再使用`, 'danger', 1600);
      return;
    }

    engineRef.current?.triggerPhotoFlash();
    setPhotoFlashActive(true);
    if (photoFlashTimerRef.current !== null) clearTimeout(photoFlashTimerRef.current);
    photoFlashTimerRef.current = window.setTimeout(() => {
      setPhotoFlashActive(false);
      photoFlashTimerRef.current = null;
    }, 150);

    if (isSoloRef.current && soloMatchRef.current) {
      const m = soloMatchRef.current;
      const ev = photographGhost(m, SOLO_PLAYER_ID, Date.now());
      playersRef.current = [...m.players];
      setPlayers(playersRef.current);
      setGhosts([...m.ghosts]);
      ghostsRef.current = m.ghosts;
      engineRef.current?.applySnapshot(
        m.players,
        m.ghosts,
        m.items,
        m.decoys,
        m.traps,
        m.mistClouds,
        m.interactables.map((p) => ({
          id: p.id,
          activeTimer: p.activeTimer,
          cooldownTimer: p.cooldownTimer,
        })),
        m.maliceBreaches,
        m.droppedRemnants,
        m.escapeRift,
      );
      if (ev.length > 0) {
        handleSimEvents(ev, [...m.players], [...m.ghosts], m.elapsed);
      }
      return;
    }
    netRef.current?.photographGhost();
  }, [handleSimEvents, showBanner]);

  const handleSendDevCommand = useCallback(
    (cmd: DevCommand) => {
      audioRef.current?.unlock();
      if (isSoloRef.current && soloMatchRef.current) {
        const m = soloMatchRef.current;
        const ev = applyDevCommand(m, SOLO_PLAYER_ID, cmd, Date.now());
        const me = m.players[0];
        if (me) {
          engineRef.current?.setLocalDevFlags(Boolean(me.devFlyMode), Boolean(me.devSuperSpeed));
        }
        setPlayers([...m.players]);
        setGhosts([...m.ghosts]);
        setDevFreezeGhosts(Boolean(m.devFreezeGhosts));
        engineRef.current?.applySnapshot(
          m.players,
          m.ghosts,
          m.items,
          m.decoys,
          m.traps,
          m.mistClouds,
          m.interactables.map((p) => ({
            id: p.id,
            activeTimer: p.activeTimer,
            cooldownTimer: p.cooldownTimer,
          })),
          m.maliceBreaches,
          m.droppedRemnants,
          m.escapeRift,
        );
        if (ev.length > 0) {
          handleSimEvents(ev, [...m.players], [...m.ghosts], m.elapsed);
        } else if (cmd.action === 'teleport_center') {
          showBanner('已傳送至中央廣場', 'info', 1800);
        } else if (cmd.action === 'full_restore') {
          showBanner('生命與體力已回滿，異常狀態已清除', 'info', 1800);
        } else if (cmd.action === 'grant_remnant') {
          showBanner(`已獲得 1 份殘念（目前持有 ${me?.remnants ?? 0} 份）`, 'info', 2000);
        }
        return;
      }
      netRef.current?.sendDevCommand(cmd);
    },
    [handleSimEvents, showBanner],
  );

  // Subscribe to Firebase Auth state for persistent cross-version accounts
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAuthState((user) => {
      if (!active) return;
      if (!user) {
        accountProfileRef.current = null;
        setAccountProfile(null);
        setRecentMatches([]);
        setAuthLoading(false);
        return;
      }
      setAuthLoading(true);
      void loadOrInitUserProfile(user, {
        displayName: playerNameRef.current,
        playerUid: playerUidRef.current,
        friends: savedFriendsRef.current,
      })
        .then((profile) => {
          if (!active) return;
          applySignedInProfile(profile);
        })
        .catch((err) => {
          console.error('Failed to load cloud account profile:', err);
        })
        .finally(() => {
          if (active) setAuthLoading(false);
        });
    });
    return () => {
      active = false;
      unsubscribe();
      if (nameSaveTimerRef.current !== null) {
        clearTimeout(nameSaveTimerRef.current);
      }
    };
  }, [applySignedInProfile]);

  // Subscribe to Cloud Firestore friends & requests when linked account is signed in
  useEffect(() => {
    const authUid = accountProfile?.uid;
    if (!authUid) {
      setCloudFriendships([]);
      setCloudIncomingRequests([]);
      setCloudOutgoingRequests([]);
      setActiveCloudPairId(null);
      setCloudActiveMessages([]);
      return;
    }
    const unsubIncoming = subscribeIncomingFriendRequests(authUid, setCloudIncomingRequests);
    const unsubOutgoing = subscribeOutgoingFriendRequests(authUid, setCloudOutgoingRequests);
    const unsubFriends = subscribeCloudFriendships(authUid, setCloudFriendships);
    return () => {
      unsubIncoming();
      unsubOutgoing();
      unsubFriends();
    };
  }, [accountProfile?.uid]);

  // Subscribe to active 1-to-1 Cloud Firestore chat thread
  useEffect(() => {
    if (!accountProfile?.uid || !activeCloudPairId) {
      setCloudActiveMessages([]);
      return;
    }
    return subscribeChatMessages(activeCloudPairId, setCloudActiveMessages);
  }, [accountProfile?.uid, activeCloudPairId]);

  // Escape key closes open desk modal back to the 3D Study Desk menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (audioModalOpen) {
        setAudioModalOpen(false);
      } else if (contactsModalOpen) {
        setContactsModalOpen(false);
      } else if (storyModalMode === 'dossier' && screenRef.current !== 'playing' && screenRef.current !== 'paused') {
        setStoryModalMode(null);
      } else if (accountModalOpen) {
        setAccountModalOpen(false);
      } else if (screenRef.current === 'solo_setup' || screenRef.current === 'multi_setup') {
        syncScreen('desk');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [accountModalOpen, audioModalOpen, contactsModalOpen, storyModalMode, syncScreen]);

  // Prevent accidental browser tab close / reload while playing or paused
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (screenRef.current === 'playing' || screenRef.current === 'paused') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Mount Three.js canvas & Web Audio ONCE; connect NetClient lazily when entering multiplayer or ?room=CODE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('room')) {
      autoRoomParamRef.current = params.get('room')!.trim().toUpperCase();
      syncScreen('multi_setup');
      ensureNetConnected();
    }

    const initialPrefs = loadAudioPreferences();
    const audio = new GameAudio();
    audio.setPreferences(initialPrefs);
    audioRef.current = audio;

    const mount = canvasMountRef.current;
    if (mount) {
      const engine = new ThreeGameEngine(mount, {
        onSendInput: (inp) => {
          if (isSoloRef.current) {
            soloInputRef.current = inp;
            soloInputSeqRef.current += 1;
            const seq = soloInputSeqRef.current;
            soloInputQueueRef.current.push({ seq, input: inp });
            if (soloInputQueueRef.current.length > 12) {
              soloInputQueueRef.current.shift();
            }
            return seq;
          }
          return netRef.current?.sendInput(inp) ?? 0;
        },
        onInteract: () => handleInteract(),
        onPhotograph: () => handlePhotograph(),
        onPointerLockChange: (locked) => setPointerLocked(locked),
        onUseItemShortcut: (slot) => handleUseItem(slot),
        onDropItemShortcut: (slot) => handleDropItem(slot),
        onTogglePause: () => togglePause(),
        onToggleMute: () => toggleMute(),
        onToggleDevPanel: () => {
          if (canUseDevToolsRef.current) {
            setDevPanelOpen((prev) => !prev);
          }
        },
        onToggleThirdPerson: () => {
          if (canUseDevToolsRef.current) {
            setThirdPersonMode((prev) => {
              const next = !prev;
              engineRef.current?.setThirdPersonMode(next);
              return next;
            });
          }
        },
        onFootstep: (sprinting) => audioRef.current?.playFootstep(sprinting),
        onProximityUpdate: (dist, berserk, lx, ly, lz, lyaw, prop, breach, aimed) => {
          const roundedDist = Math.round(dist * 2) / 2;
          setNearestDangerDist((prev) => (prev === roundedDist ? prev : roundedDist));
          setAnyBerserk((prev) => (prev === berserk ? prev : berserk));
          setLocalPose((prev) =>
            Math.abs(prev.x - lx) < 0.05 &&
            Math.abs(prev.y - ly) < 0.05 &&
            Math.abs(prev.z - lz) < 0.05 &&
            Math.abs(prev.yaw - lyaw) < 0.015
              ? prev
              : { x: lx, y: ly, z: lz, yaw: lyaw },
          );
          setNearbyProp((prev) => {
            if (!prev && !prop) return prev;
            if (
              prev &&
              prop &&
              prev.kind === prop.kind &&
              prev.ready === prop.ready &&
              Math.ceil(prev.cooldown) === Math.ceil(prop.cooldown) &&
              Math.ceil(prev.activeTimer) === Math.ceil(prop.activeTimer)
            ) {
              return prev;
            }
            return prop;
          });
          const nextBreach = breach ?? null;
          setNearbyBreach((prev) => {
            if (!prev && !nextBreach) return prev;
            if (
              prev &&
              nextBreach &&
              prev.id === nextBreach.id &&
              prev.sealed === nextBreach.sealed &&
              prev.floor === nextBreach.floor
            ) {
              return prev;
            }
            return nextBreach;
          });
          const nextAimed = aimed ?? null;
          setAimedGhost((prev) => {
            if (!prev && !nextAimed) return prev;
            if (
              prev &&
              nextAimed &&
              prev.id === nextAimed.id &&
              prev.photographed === nextAimed.photographed &&
              Math.round(prev.dist) === Math.round(nextAimed.dist)
            ) {
              return prev;
            }
            return nextAimed;
          });
          const intensity = dist < 20 ? Math.max(0, Math.min(1, (20 - dist) / 16)) : 0;
          audioRef.current?.setMusicTension(intensity, berserk, timeRemainingRef.current);
          if (dist < 20) {
            audioRef.current?.playHeartbeat(intensity);
          }
          if (dist < 8.5) {
            audioRef.current?.playGhostStinger();
          }
        },
        onAudioSpatialUpdate: (lx, lz, lyaw, gs, isLocalGhost) => {
          audioRef.current?.updateSpatialGhosts(lx, lz, lyaw, gs, isLocalGhost);
        },
      });
      engine.setDisableLightFlicker(initialPrefs.disableLightFlicker);
      engineRef.current = engine;
    }

    return () => {
      stopSoloLoop();
      clearLanternTimers();
      engineRef.current?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
      netRef.current?.dispose();
      netRef.current = null;
      if (alertTimerRef.current !== null) clearTimeout(alertTimerRef.current);
      if (photoFlashTimerRef.current !== null) clearTimeout(photoFlashTimerRef.current);
    };
  }, [
    clearLanternTimers,
    ensureNetConnected,
    handleDropItem,
    handleInteract,
    handlePhotograph,
    handleUseItem,
    stopSoloLoop,
    syncScreen,
    toggleMute,
    togglePause,
  ]);

  const handleNavigateWithLantern = useCallback(
    (target: 'title' | 'solo_setup' | 'multi_setup') => {
      if (lanternPhase !== 'idle' || screenRef.current === target) return;
      audioRef.current?.unlock();
      audioRef.current?.playLanternExtinguish();
      setErrorMsg(null);
      clearLanternTimers();

      // Critical multiplayer fix: always exit offline solo mode when leaving solo_setup
      if (target !== 'solo_setup') {
        stopSoloLoop();
        isSoloRef.current = false;
        setIsSolo(false);
      }

      if (target === 'multi_setup') {
        const net = ensureNetConnected();
        net.requestRoomList();
        if (savedFriendsRef.current.length > 0) {
          net.queryFriends(savedFriendsRef.current.map((f) => f.uid));
        }
      }

      // Phase 1: Right-side lantern flickers and extinguishes
      setLanternPhase('snuffing');

      // Phase 2: Entire screen darkens completely to pitch black
      const t1 = window.setTimeout(() => {
        setLanternPhase('dark');
      }, 360);

      // Phase 3: Swap page while screen is fully black, hold briefly, then brighten back up
      const t2 = window.setTimeout(() => {
        syncScreen(target);
        setLanternPhase('revealing');
      }, 920);

      const t3 = window.setTimeout(() => {
        setLanternPhase('idle');
      }, 1520);

      lanternTimersRef.current = [t1, t2, t3];
    },
    [clearLanternTimers, ensureNetConnected, lanternPhase, stopSoloLoop, syncScreen],
  );

  const handleChangeName = (val: string) => {
    setPlayerName(val);
    playerNameRef.current = val;
    if (netRef.current) {
      netRef.current.updateName(val);
    }
    try {
      localStorage.setItem('phantom_corridor_name', val);
    } catch {
      // Ignore
    }
    const activeProfile = accountProfileRef.current;
    if (activeProfile && val.trim().length > 0) {
      if (nameSaveTimerRef.current !== null) clearTimeout(nameSaveTimerRef.current);
      const userId = activeProfile.uid;
      const nextName = val.trim().slice(0, 14);
      nameSaveTimerRef.current = window.setTimeout(() => {
        void saveCloudDisplayName(userId, nextName)
          .then((saved) => {
            setAccountProfile((prev) => {
              if (!prev || prev.uid !== userId) return prev;
              const updated = { ...prev, displayName: saved };
              accountProfileRef.current = updated;
              return updated;
            });
          })
          .catch(() => {});
      }, 650);
    }
  };

  const handleUpdateCloudName = async (nextName: string) => {
    const activeProfile = accountProfileRef.current;
    if (!activeProfile) return;
    const saved = await saveCloudDisplayName(activeProfile.uid, nextName);
    setPlayerName(saved);
    playerNameRef.current = saved;
    if (netRef.current) {
      netRef.current.updateName(saved);
    }
    try {
      localStorage.setItem('phantom_corridor_name', saved);
    } catch {
      // Ignore
    }
    setAccountProfile((prev) => {
      if (!prev || prev.uid !== activeProfile.uid) return prev;
      const updated = { ...prev, displayName: saved };
      accountProfileRef.current = updated;
      return updated;
    });
  };

  const handleLogoutAccount = async () => {
    await logoutAccount();
    accountProfileRef.current = null;
    setAccountProfile(null);
    setRecentMatches([]);
  };

  const handleAddFriend = (targetUid: string) => {
    audioRef.current?.unlock();
    const cleaned = targetUid.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 6) {
      setErrorMsg('UID 格式不正確（請輸入 6 至 10 碼英數字）');
      return;
    }
    if (cleaned === playerUidRef.current) {
      setErrorMsg('無法將自己加為好友');
      return;
    }
    setErrorMsg(null);
    ensureNetConnected().addFriend(cleaned);
    setIncomingFriendNotice((prev) => (prev?.fromUid === cleaned ? null : prev));
  };

  const handleRemoveFriend = (targetUid: string) => {
    setSavedFriends((prev) => {
      const next = prev.filter((f) => f.uid !== targetUid);
      savedFriendsRef.current = next;
      persistFriends(next);
      netRef.current?.queryFriends(next.map((f) => f.uid));
      if (accountProfileRef.current) {
        void saveCloudFriends(accountProfileRef.current.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleRefreshFriends = () => {
    const net = ensureNetConnected();
    net.queryFriends(savedFriendsRef.current.map((f) => f.uid));
  };

  const handleInviteFriend = (targetUid: string) => {
    if (!roomRef.current) return;
    ensureNetConnected().inviteFriend(targetUid, roomRef.current.code);
  };

  const handleQuickSoloStart = (
    cfg: GhostConfig,
    mapId: MapId,
    enableDev: boolean,
    durationSec: number,
  ) => {
    audioRef.current?.unlock();
    setSelectedMapId(mapId);
    setSelectedMatchDuration(durationSec);
    setDevModeEnabled(enableDev);
    if (!seenPrologueRef.current) {
      pendingSoloStartRef.current = { cfg, mapId, enableDev, durationSec };
      setStoryModalMode('prologue');
      return;
    }
    startSoloMatch(cfg, mapId, enableDev, durationSec);
  };

  const handleCreateRoom = (
    cfg: GhostConfig,
    mapId: MapId,
    enableDev: boolean,
    durationSec: number,
  ) => {
    audioRef.current?.unlock();
    isSoloRef.current = false;
    setIsSolo(false);
    setSelectedMapId(mapId);
    setSelectedMatchDuration(durationSec);
    setDevModeEnabled(enableDev);
    setErrorMsg(null);
    ensureNetConnected().createRoom(playerNameRef.current, cfg, mapId, enableDev, durationSec);
  };

  const handleJoinRoom = (code: string) => {
    audioRef.current?.unlock();
    isSoloRef.current = false;
    setIsSolo(false);
    setErrorMsg(null);
    ensureNetConnected().joinRoom(code, playerNameRef.current);
  };

  const handleSetRole = (role: PlayerRole) => {
    netRef.current?.setRole(role);
  };

  const handleStartMatch = () => {
    audioRef.current?.unlock();
    netRef.current?.startMatch();
  };

  const handleLeaveRoom = () => {
    stopSoloLoop();
    audioRef.current?.stopMusic();
    setFrozenResult(null);
    if (isSoloRef.current) {
      isSoloRef.current = false;
      setIsSolo(false);
      syncScreen('solo_setup');
      return;
    }
    netRef.current?.leaveRoom();
  };

  const mergedFriends: FriendStatusInfo[] = savedFriends.map((entry) => {
    const live = friendStatuses[entry.uid];
    return {
      uid: entry.uid,
      name: live?.status && live.status !== 'offline' ? live.name : entry.name,
      status: live?.status ?? 'offline',
      roomCode: live?.roomCode,
    };
  });

  const localPlayer = players.find((p) => p.id === playerId) ?? null;
  const localGhost = ghosts.find((g) => g.controllerId === playerId) ?? null;
  const canUseDevTools =
    isSolo || Boolean(room?.devModeEnabled) || (room ? room.hostId === playerId : false);
  canUseDevToolsRef.current = canUseDevTools;
  const handleAudioPrefsChange = useCallback((next: AudioPreferences) => {
    setAudioPrefs(next);
    saveAudioPreferences(next);
    audioRef.current?.setPreferences(next);
    engineRef.current?.setDisableLightFlicker(next.disableLightFlicker);
  }, []);

  const enterDeskFromCover = useCallback(
    (nicknameOverride?: string) => {
      audioRef.current?.unlock();
      audioRef.current?.playLanternClick();
      if (nicknameOverride) {
        const cleaned = nicknameOverride.trim().slice(0, 14) || '夜行探險者';
        setPlayerName(cleaned);
        playerNameRef.current = cleaned;
        setHasRegisteredNickname(true);
        try {
          localStorage.setItem('phantom_corridor_name', cleaned);
          localStorage.setItem(REGISTERED_FLAG_KEY, '1');
        } catch {
          // Ignore storage denial
        }
        if (netRef.current) netRef.current.updateName(cleaned);
      }
      setCoverTransitioning(true);
      ensureNetConnected();
      window.setTimeout(() => {
        syncScreen('desk');
        setCoverTransitioning(false);
      }, 360);
    },
    [ensureNetConnected, syncScreen],
  );

  const handleDeskSelectItem = useCallback(
    (id: DeskMenuItemId) => {
      audioRef.current?.unlock();
      if (id === 'lamp') {
        audioRef.current?.playLanternClick();
        return;
      }
      if (id === 'cup') {
        audioRef.current?.playLanternClick();
        setAudioModalOpen(false);
        setContactsModalOpen(false);
        setStoryModalMode(null);
        setAccountModalOpen(false);
        syncScreen('title');
        return;
      }
      if (id === 'ears') {
        audioRef.current?.playPaperRustle();
        setAudioModalOpen(true);
        return;
      }
      if (id === 'paper') {
        audioRef.current?.playPaperRustle();
        stopSoloLoop();
        setErrorMsg(null);
        syncScreen('solo_setup');
        return;
      }
      if (id === 'folder') {
        audioRef.current?.playPaperRustle();
        stopSoloLoop();
        isSoloRef.current = false;
        setIsSolo(false);
        setErrorMsg(null);
        const net = ensureNetConnected();
        net.requestRoomList();
        if (savedFriendsRef.current.length > 0) {
          net.queryFriends(savedFriendsRef.current.map((f) => f.uid));
        }
        syncScreen(roomRef.current ? 'lobby' : 'multi_setup');
        return;
      }
      if (id === 'case') {
        audioRef.current?.playPaperRustle();
        setStoryModalMode('dossier');
        return;
      }
      if (id === 'phone') {
        audioRef.current?.playPaperRustle();
        const net = ensureNetConnected();
        if (savedFriendsRef.current.length > 0) {
          net.queryFriends(savedFriendsRef.current.map((f) => f.uid));
        }
        setContactsModalOpen(true);
        return;
      }
      if (id === 'pen') {
        audioRef.current?.playPaperRustle();
        setAccountModalOpen(true);
      }
    },
    [ensureNetConnected, stopSoloLoop, syncScreen],
  );

  const activeDeskModalId: DeskMenuItemId | null = audioModalOpen
    ? 'ears'
    : contactsModalOpen
      ? 'phone'
      : accountModalOpen
        ? 'pen'
        : storyModalMode === 'dossier'
          ? 'case'
          : screen === 'solo_setup'
            ? 'paper'
            : screen === 'multi_setup' || screen === 'lobby'
              ? 'folder'
              : null;

  const isDeskStage =
    screen === 'desk' || screen === 'solo_setup' || screen === 'multi_setup' || screen === 'lobby';
  const isSetupOverlayScreen =
    screen === 'solo_setup' || screen === 'multi_setup' || screen === 'lobby';
  const isGameCanvasHidden = isDeskStage || screen === 'title';

  // Suspend background gameplay WebGL loop whenever hidden behind title/desk screens
  useEffect(() => {
    engineRef.current?.setRenderingPaused(isGameCanvasHidden);
  }, [isGameCanvasHidden]);

  const pendingSocialRequests = accountProfile
    ? cloudIncomingRequests.length
    : wsIncomingRequests.length;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f16]">
      {/* Isolated WebGL Canvas Mount for 3D gameplay engine (never re-mounted on HUD updates) */}
      <div
        ref={canvasMountRef}
        className={`fixed inset-0 w-full h-full ${isGameCanvasHidden ? 'invisible pointer-events-none' : ''}`}
      />

      {/* Minimal Login Cover Screen */}
      {screen === 'title' && (
        <LoginCover
          isRegistered={hasRegisteredNickname || Boolean(accountProfile)}
          defaultNickname={playerName}
          isTransitioning={coverTransitioning}
          onEnterDesk={() => enterDeskFromCover()}
          onRegisterNickname={(nick) => enterDeskFromCover(nick)}
        />
      )}

      {/* 3D Antique Study Desk & Bookshelf Menu */}
      {isDeskStage && (
        <StudyDeskMenu
          activeModalId={activeDeskModalId}
          playerName={playerName}
          pendingRequestCount={pendingSocialRequests}
          onSelectItem={handleDeskSelectItem}
          onPointerFlash={() => {
            audioRef.current?.unlock();
            audioRef.current?.playLanternClick();
          }}
        />
      )}

      {/* Solo Setup (初步還原), Multi Setup (線索拼湊), or Lobby over the 3D Study Desk */}
      {isSetupOverlayScreen && (
        <TitleLobbyOverlay
          mode={screen}
          deskOverlayMode
          onCloseToDesk={() => {
            setErrorMsg(null);
            syncScreen('desk');
          }}
          lanternPhase={lanternPhase}
          onNavigateWithLantern={handleNavigateWithLantern}
          connectionStatus={connectionStatus}
          rttMs={rttMs}
          playerName={playerName}
          playerUid={playerUid}
          onChangeName={handleChangeName}
          accountProfile={accountProfile}
          authLoading={authLoading}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          friends={mergedFriends}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onRefreshFriends={handleRefreshFriends}
          onInviteFriend={handleInviteFriend}
          room={room}
          playerId={playerId}
          publicRooms={publicRooms}
          errorMsg={errorMsg}
          onClearError={() => setErrorMsg(null)}
          selectedMapId={selectedMapId}
          onSelectMap={setSelectedMapId}
          matchDuration={selectedMatchDuration}
          onChangeMatchDuration={setSelectedMatchDuration}
          devModeEnabled={devModeEnabled}
          onToggleDevMode={setDevModeEnabled}
          onQuickSoloStart={handleQuickSoloStart}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onRefreshRooms={() => ensureNetConnected().requestRoomList()}
          onReconnectNow={() => ensureNetConnected().reconnectNow()}
          onUpdateConfig={(cfg, mapId, devMode, durationSec) =>
            netRef.current?.updateConfig(cfg, mapId, devMode, durationSec)
          }
          onSetRole={handleSetRole}
          onStartMatch={handleStartMatch}
          onLeaveRoom={handleLeaveRoom}
          onOpenDossier={() => setStoryModalMode('dossier')}
        />
      )}

      {/* 「降燥除煩」 Audio Settings Modal */}
      {audioModalOpen && (
        <AudioSettingsModal
          prefs={audioPrefs}
          onChange={handleAudioPrefsChange}
          onTestSfx={() => {
            audioRef.current?.unlock();
            audioRef.current?.playTestSfx();
          }}
          onClose={() => setAudioModalOpen(false)}
        />
      )}

      {/* 「被害名冊」 Friends & 1-to-1 Text Chat Modal */}
      <ContactsChatModal
        isOpen={contactsModalOpen}
        myUid={playerUid}
        myName={playerName}
        myAuthUid={accountProfile?.uid ?? null}
        isCloudLinked={Boolean(accountProfile)}
        activeRoomCode={room?.code ?? null}
        cloudFriendships={cloudFriendships}
        cloudIncomingRequests={cloudIncomingRequests}
        cloudOutgoingRequests={cloudOutgoingRequests}
        cloudActiveMessages={cloudActiveMessages}
        activeCloudPairId={activeCloudPairId}
        onSelectCloudPair={setActiveCloudPairId}
        onCloudLookupUid={lookupPlayerByUid}
        onCloudSendRequest={async (target) => {
          if (!accountProfile) throw new Error('請先連結雲端帳號');
          await sendCloudFriendRequest({
            fromAuthUid: accountProfile.uid,
            fromPlayerUid: accountProfile.playerUid,
            fromName: playerNameRef.current,
            target,
          });
        }}
        onCloudRespondRequest={async (req, accept) => {
          if (!accountProfile) throw new Error('請先連結雲端帳號');
          await respondCloudFriendRequest({
            request: req,
            accept,
            myAuthUid: accountProfile.uid,
            myName: playerNameRef.current,
          });
        }}
        onCloudRemoveFriendship={async (pairId) => {
          await removeCloudFriendship(pairId);
        }}
        onCloudSendMessage={async (pairId, text) => {
          if (!accountProfile) throw new Error('請先連結雲端帳號');
          await sendCloudChatMessage({
            pairId,
            senderAuthUid: accountProfile.uid,
            senderName: playerNameRef.current,
            text,
          });
        }}
        wsFriends={mergedFriends}
        wsIncomingRequests={wsIncomingRequests}
        wsOutgoingRequests={wsOutgoingRequests}
        wsLookupResult={wsLookupResult}
        wsChatMessagesByUid={wsChatMessagesByUid}
        onWsLookupUid={(uid) => ensureNetConnected().lookupUid(uid)}
        onWsSendRequest={(targetUid) => ensureNetConnected().sendFriendRequest(targetUid)}
        onWsRespondRequest={(requestId, accept) =>
          ensureNetConnected().respondFriendRequest(requestId, accept)
        }
        onWsRemoveFriend={handleRemoveFriend}
        onWsOpenChat={(targetUid) => ensureNetConnected().requestChatHistory(targetUid)}
        onWsSendMessage={(targetUid, text) => ensureNetConnected().sendChatMessage(targetUid, text)}
        onInviteFriend={handleInviteFriend}
        onOpenAccountModal={() => {
          setContactsModalOpen(false);
          setAccountModalOpen(true);
        }}
        onClose={() => setContactsModalOpen(false)}
      />

      {/* Non-blocking Floating Notifications: Friend Notice & Room Invite */}
      {(incomingInvite || incomingFriendNotice) && (
        <div className="fixed top-16 right-4 z-[60] flex flex-col gap-2.5 max-w-xs w-full pointer-events-auto">
          {incomingInvite && (
            <div className="p-3.5 horror-chamber-panel-crimson border border-[#be123c]/55 rounded-[4px] shadow-2xl space-y-2.5">
              <div className="text-xs font-display font-bold tracking-wider text-[#fda4af]">
                收到好友進房邀請
              </div>
              <p className="text-xs text-[#e5d9c6] leading-relaxed">
                <span className="font-bold text-[#f7efe0]">{incomingInvite.fromName}</span> 邀請你加入房間{' '}
                <span className="font-mono-num text-[#e5a446] font-bold">{incomingInvite.roomCode}</span>
                （{incomingInvite.playerCount}/{incomingInvite.maxPlayers} 人）
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIncomingInvite(null)}
                  className="px-2.5 py-1 text-xs text-[#a59685] hover:text-[#f7efe0] cursor-pointer"
                >
                  忽略
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const code = incomingInvite.roomCode;
                    setIncomingInvite(null);
                    handleJoinRoom(code);
                  }}
                  className="px-3 py-1 text-xs font-bold text-[#fff1f2] bg-[#881337] hover:bg-[#9f1239] border border-[#e11d48]/50 rounded-[3px] cursor-pointer"
                >
                  立即加入
                </button>
              </div>
            </div>
          )}

          {incomingFriendNotice && (
            <div className="p-3.5 horror-chamber-panel border border-[#b47432]/50 rounded-[4px] shadow-2xl space-y-2.5">
              <div className="text-xs font-display font-bold tracking-wider text-[#e5a446]">
                同行者通知
              </div>
              <p className="text-xs text-[#e5d9c6] leading-relaxed">
                <span className="font-bold text-[#f7efe0]">{incomingFriendNotice.fromName}</span>（UID:{' '}
                <span className="font-mono-num text-[#c7b8a3]">{incomingFriendNotice.fromUid}</span>）已將你加為好友。
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIncomingFriendNotice(null)}
                  className="px-2.5 py-1 text-xs text-[#a59685] hover:text-[#f7efe0] cursor-pointer"
                >
                  忽略
                </button>
                <button
                  type="button"
                  onClick={() => handleAddFriend(incomingFriendNotice.fromUid)}
                  className="px-3 py-1 text-xs font-bold text-[#fff3e0] bg-[#7c2d12] hover:bg-[#9a3412] border border-[#d97706]/50 rounded-[3px] cursor-pointer"
                >
                  加為好友
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Active First-Person Gameplay HUD */}
      {(screen === 'playing' || screen === 'paused') && (
        <GameHud
          mapId={activeMapId}
          timeRemaining={timeRemaining}
          storyAct={storyAct}
          maliceAmp={maliceAmp}
          maliceBreaches={maliceBreaches}
          droppedRemnants={droppedRemnants}
          escapeRift={escapeRift}
          localPlayer={localPlayer}
          localGhost={localGhost}
          isSolo={isSolo}
          players={players}
          ghosts={ghosts}
          decoys={decoys}
          traps={traps}
          obstacles={obstacles}
          interactables={interactables}
          nearbyProp={nearbyProp}
          nearbyBreach={nearbyBreach}
          aimedGhost={aimedGhost}
          photoFlashActive={photoFlashActive}
          connectionStatus={connectionStatus}
          localPose={localPose}
          nearestDangerDist={nearestDangerDist}
          anyBerserk={anyBerserk}
          pointerLocked={pointerLocked}
          muted={muted}
          alertBanner={alertBanner}
          canUseDevTools={canUseDevTools}
          devPanelOpen={devPanelOpen}
          devFreezeGhosts={devFreezeGhosts}
          thirdPersonMode={thirdPersonMode}
          onToggleDevPanel={() => setDevPanelOpen((prev) => !prev)}
          onToggleThirdPerson={() => {
            setThirdPersonMode((prev) => {
              const next = !prev;
              engineRef.current?.setThirdPersonMode(next);
              return next;
            });
          }}
          onSendDevCommand={handleSendDevCommand}
          onUseItem={handleUseItem}
          onDropItem={handleDropItem}
          onInteract={handleInteract}
          onPhotograph={handlePhotograph}
          onOpenDossier={() => {
            if (screenRef.current === 'playing' && isSoloRef.current) {
              syncScreen('paused');
            }
            setStoryModalMode('dossier');
          }}
          onReconnectNow={() => netRef.current?.reconnectNow()}
          onToggleMute={toggleMute}
          onTogglePause={togglePause}
          onRequestLock={() => engineRef.current?.requestPointerLock()}
        />
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <PauseModal
          roomCode={room?.code ?? null}
          isSolo={isSolo}
          isGhost={Boolean(localGhost)}
          onResume={() => {
            syncScreen('playing');
            engineRef.current?.requestPointerLock();
          }}
          onOpenSettings={() => setAudioModalOpen(true)}
          onOpenDossier={() => setStoryModalMode('dossier')}
          onLeave={handleLeaveRoom}
        />
      )}

      {/* Story Prologue & Case Dossier Overlay */}
      {storyModalMode && (
        <StoryOverlay
          mode={storyModalMode}
          currentAct={screen === 'playing' || screen === 'paused' ? storyAct : 1}
          unlockedFragments={unlockedFragments}
          totalBreaches={maliceBreaches.length || 5}
          onContinuePrologue={() => {
            seenPrologueRef.current = true;
            setStoryModalMode(null);
            const pending = pendingSoloStartRef.current;
            pendingSoloStartRef.current = null;
            if (pending) {
              startSoloMatch(pending.cfg, pending.mapId, pending.enableDev, pending.durationSec);
            }
          }}
          onClose={() => {
            pendingSoloStartRef.current = null;
            setStoryModalMode(null);
          }}
        />
      )}

      {/* Victory / Defeat Result Modal */}
      {screen === 'gameover' && frozenResult && (
        <ResultModal
          snapshot={frozenResult}
          isHost={isSolo || (room ? room.hostId === playerId : true)}
          cloudSaveState={cloudSaveState}
          onRetryCloudSave={() => {
            if (accountProfileRef.current && lastMatchPayloadRef.current) {
              void persistMatchPayloadToCloud(
                accountProfileRef.current.uid,
                lastMatchPayloadRef.current,
              );
            }
          }}
          onOpenAccountModal={() => setAccountModalOpen(true)}
          onPlayAgain={() => {
            audioRef.current?.unlock();
            if (isSolo) {
              startSoloMatch(
                matchGhostConfigRef.current,
                matchMapIdRef.current,
                matchDevModeRef.current,
                matchDurationRef.current,
              );
            } else {
              netRef.current?.restartMatch();
            }
          }}
          onReturnToTitle={handleLeaveRoom}
        />
      )}

      {/* Persistent Account Login / Register / Career Profile Modal */}
      <AccountModal
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        authLoading={authLoading}
        profile={accountProfile}
        recentMatches={recentMatches}
        matchesLoading={matchesLoading}
        guestUid={playerUid}
        guestName={playerName}
        guestFriends={savedFriends}
        onAuthSuccess={(profile) => applySignedInProfile(profile)}
        onLogout={handleLogoutAccount}
        onUpdateCloudName={handleUpdateCloudName}
        onRefreshHistory={async () => {
          if (accountProfileRef.current) {
            await loadAccountHistory(accountProfileRef.current.uid);
          }
        }}
      />
    </main>
  );
}
