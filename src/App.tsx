/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameAudio } from './game/audio';
import { NetClient, type NetConnectionStatus } from './game/netClient';
import { ThreeGameEngine, type NearbyInteractableInfo } from './game/ThreeEngine';
import type {
  DecoyBell,
  GameMatchState,
  GhostConfig,
  GhostState,
  InteractableKind,
  InteractableProp,
  Obstacle,
  PlayerState,
  RoomInfo,
  RoomSummary,
  ServerMessage,
  SimEvent,
  TrapHazard,
} from './shared/types';
import { GameHud } from './components/GameHud';
import { ITEM_META } from './components/ItemIcons';
import { PauseModal, ResultModal, type FrozenResultSnapshot } from './components/StatusModals';
import { TitleLobbyOverlay } from './components/TitleLobbyOverlay';

type AppScreenState = 'title' | 'lobby' | 'playing' | 'paused' | 'gameover';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThreeGameEngine | null>(null);
  const netRef = useRef<NetClient | null>(null);
  const audioRef = useRef<GameAudio | null>(null);

  const [screen, setScreen] = useState<AppScreenState>('title');
  const screenRef = useRef<AppScreenState>('title');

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
  const [decoys, setDecoys] = useState<DecoyBell[]>([]);
  const [traps, setTraps] = useState<TrapHazard[]>([]);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [interactables, setInteractables] = useState<InteractableProp[]>([]);
  const [nearbyProp, setNearbyProp] = useState<NearbyInteractableInfo | null>(null);
  const [localPose, setLocalPose] = useState({ x: 0, z: 14, yaw: 0 });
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

  // Auto-start solo flow flag when user clicks Quick Solo or passes ?autostart=1
  const pendingQuickStartRef = useRef(false);
  const autoRoomParamRef = useRef<string | null>(null);
  const matchGhostConfigRef = useRef<GhostConfig>({ countA: 1, countB: 1, countC: 1 });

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
    document.body.dataset.state = next === 'lobby' ? 'title' : next;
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

  const handleSimEvents = useCallback(
    (events: SimEvent[], currentPlayers: PlayerState[], elapsed: number) => {
      const myId = playerIdRef.current;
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
            `警告：鬼 C 進入狂暴狀態！無法穿牆但極速鎖定「${ev.playerName ?? '最近玩家'}」！`,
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
            showBanner(`${ev.playerName ?? '隊友'} 已被淘汰！`, 'danger', 3200);
          }
        } else if (ev.kind === 'match_end' && ev.outcome) {
          audioRef.current?.stopMusic();
          audioRef.current?.playMatchEnd(ev.outcome === 'victory');
          setFrozenResult({
            outcome: ev.outcome,
            elapsed,
            players: currentPlayers,
            localPlayerId: myId,
            ghostConfig: matchGhostConfigRef.current,
          });
          syncScreen('gameover');
        }
      }
    },
    [showBanner, syncScreen],
  );

  const handleServerMessage = useCallback(
    (msg: ServerMessage) => {
      if (msg.type === 'welcome') {
        playerIdRef.current = msg.playerId;
        setPlayerId(msg.playerId);

        // Handle URL query ?autostart=1 or ?room=CODE once connected
        if (autoRoomParamRef.current) {
          const code = autoRoomParamRef.current;
          autoRoomParamRef.current = null;
          netRef.current?.joinRoom(code, playerNameRef.current);
        } else if (pendingQuickStartRef.current) {
          netRef.current?.createRoom(playerNameRef.current, { countA: 1, countB: 1, countC: 1 });
        }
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
        if (pendingQuickStartRef.current) {
          pendingQuickStartRef.current = false;
          netRef.current?.startMatch();
        } else if (msg.room.phase !== 'playing') {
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
        syncScreen('title');
        netRef.current?.requestRoomList();
        return;
      }

      if (msg.type === 'match_started') {
        const st: GameMatchState = msg.state;
        matchGhostConfigRef.current = st.ghostConfig;
        setFrozenResult(null);
        setObstacles(st.obstacles);
        setInteractables(st.interactables ?? []);
        setNearbyProp(null);
        timeRemainingRef.current = st.timeRemaining;
        setTimeRemaining(st.timeRemaining);
        setPlayers(st.players);
        setGhosts(st.ghosts);
        setDecoys(st.decoys);
        setTraps(st.traps ?? []);
        if (playerIdRef.current) {
          engineRef.current?.loadMatchState(st, playerIdRef.current);
        }
        audioRef.current?.startMusic();
        syncScreen('playing');
        // Blur focused button so WASD/Space never triggers clicks
        (document.activeElement as HTMLElement | null)?.blur?.();
        showBanner('遊戲開始！存活 5 分鐘 · 按 F 啟動機關拖延鬼魂！', 'info', 4200);
        return;
      }

      if (msg.type === 'state_snapshot') {
        timeRemainingRef.current = msg.timeRemaining;
        setTimeRemaining(msg.timeRemaining);
        setPlayers(msg.players);
        setGhosts(msg.ghosts);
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
          handleSimEvents(msg.events, msg.players, msg.elapsed);
        }
        return;
      }

      if (msg.type === 'error') {
        pendingQuickStartRef.current = false;
        setErrorMsg(msg.message);
      }
    },
    [handleSimEvents, showBanner, syncScreen],
  );

  // Store latest callbacks in ref so ThreeGameEngine mounts strictly ONCE
  const handleServerMsgRef = useRef(handleServerMessage);
  handleServerMsgRef.current = handleServerMessage;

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

  // Mount Three.js canvas, Web Audio, and WebSocket ONCE
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      pendingQuickStartRef.current = true;
    } else if (params.get('room')) {
      autoRoomParamRef.current = params.get('room')!.trim().toUpperCase();
    }

    const audio = new GameAudio();
    audioRef.current = audio;

    const net = new NetClient({
      onStatusChange: (st, rtt) => {
        setConnectionStatus(st);
        setRttMs(rtt);
      },
      onMessage: (msg) => handleServerMsgRef.current(msg),
    });
    netRef.current = net;
    net.connect(playerNameRef.current);

    const mount = canvasMountRef.current;
    if (mount) {
      const engine = new ThreeGameEngine(mount, {
        onSendInput: (inp) => netRef.current?.sendInput(inp) ?? 0,
        onInteract: () => {
          audioRef.current?.unlock();
          netRef.current?.interact();
        },
        onPointerLockChange: (locked) => setPointerLocked(locked),
        onUseItemShortcut: (slot) => {
          audioRef.current?.unlock();
          netRef.current?.useItem(slot);
        },
        onDropItemShortcut: (slot) => {
          audioRef.current?.unlock();
          netRef.current?.dropItem(slot);
        },
        onTogglePause: () => togglePause(),
        onToggleMute: () => toggleMute(),
        onFootstep: (sprinting) => audioRef.current?.playFootstep(sprinting),
        onProximityUpdate: (dist, berserk, lx, lz, lyaw, prop) => {
          setNearestDangerDist(dist);
          setAnyBerserk(berserk);
          setLocalPose({ x: lx, z: lz, yaw: lyaw });
          setNearbyProp(prop);
          const intensity = dist < 18 ? Math.max(0, Math.min(1, (18 - dist) / 14)) : 0;
          audioRef.current?.setMusicTension(intensity, berserk, timeRemainingRef.current);
          if (dist < 18) {
            audioRef.current?.playHeartbeat(intensity);
          }
          if (dist < 8.5) {
            audioRef.current?.playGhostStinger();
          }
        },
      });
      engineRef.current = engine;
    }

    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
      audio.dispose();
      audioRef.current = null;
      net.dispose();
      netRef.current = null;
      if (alertTimerRef.current !== null) clearTimeout(alertTimerRef.current);
    };
  }, [toggleMute, togglePause]);

  // Title Enter / Space quick start handshake (when not typing in an input)
  useEffect(() => {
    const onTitleKey = (e: KeyboardEvent) => {
      if (screenRef.current !== 'title') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        audioRef.current?.unlock();
        pendingQuickStartRef.current = true;
        netRef.current?.createRoom(playerNameRef.current, { countA: 1, countB: 1, countC: 1 });
      }
    };
    window.addEventListener('keydown', onTitleKey);
    return () => window.removeEventListener('keydown', onTitleKey);
  }, []);

  const handleChangeName = (val: string) => {
    setPlayerName(val);
    playerNameRef.current = val;
    netRef.current?.setPlayerName(val);
    try {
      localStorage.setItem('phantom_corridor_name', val);
    } catch {
      // Ignore
    }
  };

  const handleQuickSoloStart = (cfg: GhostConfig) => {
    audioRef.current?.unlock();
    setErrorMsg(null);
    pendingQuickStartRef.current = true;
    netRef.current?.createRoom(playerNameRef.current, cfg);
  };

  const handleCreateRoom = (cfg: GhostConfig) => {
    audioRef.current?.unlock();
    setErrorMsg(null);
    pendingQuickStartRef.current = false;
    netRef.current?.createRoom(playerNameRef.current, cfg);
  };

  const handleJoinRoom = (code: string) => {
    audioRef.current?.unlock();
    setErrorMsg(null);
    pendingQuickStartRef.current = false;
    netRef.current?.joinRoom(code, playerNameRef.current);
  };

  const handleStartMatch = () => {
    audioRef.current?.unlock();
    netRef.current?.startMatch();
  };

  const handleLeaveRoom = () => {
    pendingQuickStartRef.current = false;
    netRef.current?.leaveRoom();
  };

  const localPlayer = players.find((p) => p.id === playerId) ?? null;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b0f16]">
      {/* Isolated WebGL Canvas Mount (never re-mounted on HUD updates) */}
      <div ref={canvasMountRef} className="fixed inset-0 w-full h-full" />

      {/* Title or Room Lobby Screen */}
      {(screen === 'title' || screen === 'lobby') && (
        <TitleLobbyOverlay
          mode={screen}
          connectionStatus={connectionStatus}
          rttMs={rttMs}
          playerName={playerName}
          onChangeName={handleChangeName}
          room={room}
          playerId={playerId}
          publicRooms={publicRooms}
          errorMsg={errorMsg}
          onClearError={() => setErrorMsg(null)}
          onQuickSoloStart={handleQuickSoloStart}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onRefreshRooms={() => netRef.current?.requestRoomList()}
          onReconnectNow={() => netRef.current?.reconnectNow()}
          onUpdateConfig={(cfg) => netRef.current?.updateConfig(cfg)}
          onStartMatch={handleStartMatch}
          onLeaveRoom={handleLeaveRoom}
        />
      )}

      {/* Active First-Person Gameplay HUD */}
      {(screen === 'playing' || screen === 'paused') && (
        <GameHud
          timeRemaining={timeRemaining}
          localPlayer={localPlayer}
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
          onUseItem={(slot) => {
            audioRef.current?.unlock();
            netRef.current?.useItem(slot);
          }}
          onDropItem={(slot) => {
            audioRef.current?.unlock();
            netRef.current?.dropItem(slot);
          }}
          onInteract={() => {
            audioRef.current?.unlock();
            netRef.current?.interact();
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
          isHost={room ? room.hostId === playerId : true}
          onPlayAgain={() => {
            audioRef.current?.unlock();
            netRef.current?.restartMatch();
          }}
          onReturnToTitle={handleLeaveRoom}
        />
      )}
    </main>
  );
}
