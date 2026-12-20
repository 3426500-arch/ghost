/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameAudio } from './game/audio';
import { NetClient, type NetConnectionStatus } from './game/netClient';
import { ThreeGameEngine, type NearbyInteractableInfo } from './game/ThreeEngine';
import {
  FIXED_SIM_DT,
  activateInteractableProp,
  activatePlayerItem,
  createMatchState,
  dropPlayerItem,
  stepMatchSimulation,
} from './shared/gameSimulation';
import type {
  DecoyBell,
  FriendEntry,
  FriendStatusInfo,
  GameMatchState,
  GhostConfig,
  GhostState,
  InteractableKind,
  InteractableProp,
  Obstacle,
  PlayerInput,
  PlayerRole,
  PlayerState,
  RoomInfo,
  RoomInvitePayload,
  RoomSummary,
  ServerMessage,
  SimEvent,
  TrapHazard,
} from './shared/types';
import { GameHud } from './components/GameHud';
import { ITEM_META } from './components/ItemIcons';
import { PauseModal, ResultModal, type FrozenResultSnapshot } from './components/StatusModals';
import {
  TitleLobbyOverlay,
  type LanternTransitionPhase,
} from './components/TitleLobbyOverlay';

type AppScreenState =
  | 'title'
  | 'solo_setup'
  | 'multi_setup'
  | 'lobby'
  | 'playing'
  | 'paused'
  | 'gameover';

const SOLO_PLAYER_ID = 'solo_local_player';
const UID_STORAGE_KEY = 'xunji_player_uid';
const FRIENDS_STORAGE_KEY = 'xunji_friends_v1';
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
  const soloTimerRef = useRef<number | null>(null);
  const soloLastTickRef = useRef<number>(0);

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

  // Active match HUD state
  const [timeRemaining, setTimeRemaining] = useState(300);
  const timeRemainingRef = useRef(300);
  const [players, setPlayers] = useState<PlayerState[]>([]);
  const [ghosts, setGhosts] = useState<GhostState[]>([]);
  const ghostsRef = useRef<GhostState[]>([]);
  const [decoys, setDecoys] = useState<DecoyBell[]>([]);
  const [traps, setTraps] = useState<TrapHazard[]>([]);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [interactables, setInteractables] = useState<InteractableProp[]>([]);
  const [nearbyProp, setNearbyProp] = useState<NearbyInteractableInfo | null>(null);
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

  const autoRoomParamRef = useRef<string | null>(null);
  const matchGhostConfigRef = useRef<GhostConfig>({ countA: 1, countB: 1, countC: 1 });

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
      next === 'lobby' || next === 'solo_setup' || next === 'multi_setup' ? 'title' : next;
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
          if (ev.x !== undefined && ev.z !== undefined) {
            engineRef.current?.spawnBurst(ev.x, 1.0, ev.z, 0xfbbf24, 12);
          }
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
        } else if (ev.kind === 'eliminated') {
          if (ev.playerId === myId) {
            audioRef.current?.playCaught();
            engineRef.current?.addCameraTrauma(1.0);
            showBanner('生命耗盡！進入隊友觀戰視角', 'danger', 4500);
          } else {
            showBanner(`${ev.playerName ?? '倖存者'} 已被淘汰！`, 'danger', 3200);
          }
        } else if (ev.kind === 'match_end' && ev.outcome) {
          audioRef.current?.stopMusic();
          stopSoloLoop();
          const iWon = myIsGhost ? ev.outcome !== 'victory' : ev.outcome === 'victory';
          audioRef.current?.playMatchEnd(iWon);
          setFrozenResult({
            outcome: ev.outcome,
            elapsed,
            players: currentPlayers,
            ghosts: currentGhosts,
            localPlayerId: myId,
            localIsGhost: myIsGhost,
            isSolo: isSoloRef.current,
            ghostConfig: matchGhostConfigRef.current,
          });
          syncScreen('gameover');
        }
      }
    },
    [showBanner, stopSoloLoop, syncScreen],
  );

  const applyLocalMatchStart = useCallback(
    (st: GameMatchState, myId: string, bannerText: string) => {
      matchGhostConfigRef.current = st.ghostConfig;
      playerIdRef.current = myId;
      setPlayerId(myId);
      setFrozenResult(null);
      setObstacles(st.obstacles);
      setInteractables(st.interactables ?? []);
      setNearbyProp(null);
      timeRemainingRef.current = st.timeRemaining;
      setTimeRemaining(st.timeRemaining);
      setPlayers(st.players);
      setGhosts(st.ghosts);
      ghostsRef.current = st.ghosts;
      setDecoys(st.decoys);
      setTraps(st.traps ?? []);
      engineRef.current?.loadMatchState(st, myId);
      audioRef.current?.startMusic();
      syncScreen('playing');
      (document.activeElement as HTMLElement | null)?.blur?.();
      showBanner(bannerText, 'info', 4200);
    },
    [showBanner, syncScreen],
  );

  const startSoloMatch = useCallback(
    (cfg: GhostConfig) => {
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
        ghostConfig: cfg,
        players: [{ id: SOLO_PLAYER_ID, name: cleanName, colorIndex: 0 }],
        isSolo: true,
      });
      soloMatchRef.current = match;
      soloInputSeqRef.current = 0;
      soloLastTickRef.current = performance.now();

      applyLocalMatchStart(
        match,
        SOLO_PLAYER_ID,
        '單人離線模擬開始！存活 5 分鐘 · 按 C / Z 靜音潛行（避免誤觸 Ctrl+W）',
      );

      soloTimerRef.current = window.setInterval(() => {
        const m = soloMatchRef.current;
        if (!m || m.phase !== 'playing') return;
        const now = performance.now();
        // Pause simulation while pause modal is open in offline solo mode
        if (screenRef.current !== 'playing') {
          soloLastTickRef.current = now;
          return;
        }
        const dt = Math.min((now - soloLastTickRef.current) / 1000, 0.1);
        soloLastTickRef.current = now;

        const me = m.players[0];
        if (me) me.lastInputSeq = soloInputSeqRef.current;
        const events = stepMatchSimulation(
          m,
          { [SOLO_PLAYER_ID]: soloInputRef.current },
          dt || FIXED_SIM_DT,
          Math.random,
          Date.now(),
        );

        timeRemainingRef.current = m.timeRemaining;
        setTimeRemaining(m.timeRemaining);
        setPlayers([...m.players]);
        setGhosts([...m.ghosts]);
        ghostsRef.current = m.ghosts;
        setDecoys([...m.decoys]);
        setTraps([...m.traps]);
        setInteractables(m.interactables.map((p) => ({ ...p })));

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
        );

        if (events.length > 0) {
          handleSimEvents(events, [...m.players], [...m.ghosts], m.elapsed);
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
        applyLocalMatchStart(
          st,
          myId,
          amGhost
            ? '獵殺開始！你是鬼魂陣營，捕獲所有倖存者即可獲勝！'
            : '遊戲開始！存活 5 分鐘 · 按 C / Z 潛行，按 F 啟動機關！',
        );
        return;
      }

      if (msg.type === 'state_snapshot') {
        timeRemainingRef.current = msg.timeRemaining;
        setTimeRemaining(msg.timeRemaining);
        setPlayers(msg.players);
        setGhosts(msg.ghosts);
        ghostsRef.current = msg.ghosts;
        setDecoys(msg.decoys);
        setTraps(msg.traps ?? []);
        if (msg.interactableStates) {
          const map = new Map(msg.interactableStates.map((s) => [s.id, s]));
          setInteractables((prev) =>
            prev.map((p) => {
              const s = map.get(p.id);
              return s ? { ...p, activeTimer: s.activeTimer, cooldownTimer: s.cooldownTimer } : p;
            }),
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
        );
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
      const ev = activateInteractableProp(soloMatchRef.current, SOLO_PLAYER_ID, Date.now());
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
    netRef.current?.interact();
  }, [handleSimEvents]);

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

    const audio = new GameAudio();
    audioRef.current = audio;

    const mount = canvasMountRef.current;
    if (mount) {
      const engine = new ThreeGameEngine(mount, {
        onSendInput: (inp) => {
          if (isSoloRef.current) {
            soloInputRef.current = inp;
            soloInputSeqRef.current += 1;
            return soloInputSeqRef.current;
          }
          return netRef.current?.sendInput(inp) ?? 0;
        },
        onInteract: () => handleInteract(),
        onPointerLockChange: (locked) => setPointerLocked(locked),
        onUseItemShortcut: (slot) => handleUseItem(slot),
        onDropItemShortcut: (slot) => handleDropItem(slot),
        onTogglePause: () => togglePause(),
        onToggleMute: () => toggleMute(),
        onFootstep: (sprinting) => audioRef.current?.playFootstep(sprinting),
        onProximityUpdate: (dist, berserk, lx, ly, lz, lyaw, prop) => {
          setNearestDangerDist(dist);
          setAnyBerserk(berserk);
          setLocalPose({ x: lx, y: ly, z: lz, yaw: lyaw });
          setNearbyProp(prop);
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
    };
  }, [
    clearLanternTimers,
    ensureNetConnected,
    handleDropItem,
    handleInteract,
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
    [clearLanternTimers, ensureNetConnected, lanternPhase, syncScreen],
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

  const handleQuickSoloStart = (cfg: GhostConfig) => {
    audioRef.current?.unlock();
    startSoloMatch(cfg);
  };

  const handleCreateRoom = (cfg: GhostConfig) => {
    audioRef.current?.unlock();
    isSoloRef.current = false;
    setIsSolo(false);
    setErrorMsg(null);
    ensureNetConnected().createRoom(playerNameRef.current, cfg);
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
  const isOverlayScreen =
    screen === 'title' || screen === 'solo_setup' || screen === 'multi_setup' || screen === 'lobby';

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f16]">
      {/* Isolated WebGL Canvas Mount (never re-mounted on HUD updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title Cover, Dedicated Setup Pages, or Multiplayer Room Lobby */}
      {isOverlayScreen && (
        <TitleLobbyOverlay
          mode={screen}
          lanternPhase={lanternPhase}
          onNavigateWithLantern={handleNavigateWithLantern}
          connectionStatus={connectionStatus}
          rttMs={rttMs}
          playerName={playerName}
          playerUid={playerUid}
          onChangeName={handleChangeName}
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
          onQuickSoloStart={handleQuickSoloStart}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onRefreshRooms={() => ensureNetConnected().requestRoomList()}
          onReconnectNow={() => ensureNetConnected().reconnectNow()}
          onUpdateConfig={(cfg) => netRef.current?.updateConfig(cfg)}
          onSetRole={handleSetRole}
          onStartMatch={handleStartMatch}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* Non-blocking Floating Notifications: Friend Notice & Room Invite */}
      {(incomingInvite || incomingFriendNotice) && (
        <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2.5 max-w-xs w-full pointer-events-auto">
          {incomingInvite && (
            <div className="p-3.5 bg-[#0f1724]/96 border border-[#60a5fa]/65 rounded-xl shadow-2xl space-y-2.5">
              <div className="text-xs font-semibold text-[#93c5fd]">收到好友進房邀請</div>
              <p className="text-xs text-[#ebe5d9] leading-relaxed">
                <span className="font-bold text-[#f5efe2]">{incomingInvite.fromName}</span> 邀請你加入房間{' '}
                <span className="font-mono-num text-[#e5a446] font-bold">{incomingInvite.roomCode}</span>
                （{incomingInvite.playerCount}/{incomingInvite.maxPlayers} 人）
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIncomingInvite(null)}
                  className="px-2.5 py-1 text-xs text-[#a59b87] hover:text-white cursor-pointer"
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
                  className="px-3 py-1 text-xs font-bold text-[#091220] bg-[#60a5fa] hover:bg-[#7cb8fc] rounded-lg cursor-pointer"
                >
                  立即加入
                </button>
              </div>
            </div>
          )}

          {incomingFriendNotice && (
            <div className="p-3.5 bg-[#121622]/96 border border-[#e5a446]/60 rounded-xl shadow-2xl space-y-2.5">
              <div className="text-xs font-semibold text-[#e5a446]">好友通知</div>
              <p className="text-xs text-[#ebe5d9] leading-relaxed">
                <span className="font-bold text-[#f5efe2]">{incomingFriendNotice.fromName}</span>（UID:{' '}
                <span className="font-mono-num text-[#c7bda8]">{incomingFriendNotice.fromUid}</span>）已將你加為好友。
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIncomingFriendNotice(null)}
                  className="px-2.5 py-1 text-xs text-[#a59b87] hover:text-white cursor-pointer"
                >
                  忽略
                </button>
                <button
                  type="button"
                  onClick={() => handleAddFriend(incomingFriendNotice.fromUid)}
                  className="px-3 py-1 text-xs font-bold text-[#14100a] bg-[#e5a446] hover:bg-[#f0b459] rounded-lg cursor-pointer"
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
          timeRemaining={timeRemaining}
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
          connectionStatus={connectionStatus}
          localPose={localPose}
          nearestDangerDist={nearestDangerDist}
          anyBerserk={anyBerserk}
          pointerLocked={pointerLocked}
          muted={muted}
          alertBanner={alertBanner}
          onUseItem={handleUseItem}
          onDropItem={handleDropItem}
          onInteract={handleInteract}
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
          onLeave={handleLeaveRoom}
        />
      )}

      {/* Victory / Defeat Result Modal */}
      {screen === 'gameover' && frozenResult && (
        <ResultModal
          snapshot={frozenResult}
          isHost={isSolo || (room ? room.hostId === playerId : true)}
          onPlayAgain={() => {
            audioRef.current?.unlock();
            if (isSolo) {
              startSoloMatch(matchGhostConfigRef.current);
            } else {
              netRef.current?.restartMatch();
            }
          }}
          onReturnToTitle={handleLeaveRoom}
        />
      )}
    </main>
  );
}
