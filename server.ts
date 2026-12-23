import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  FIXED_SIM_DT,
  activateGhostAbility,
  activateInteractableProp,
  activatePlayerItem,
  applyDevCommand,
  createMatchState,
  dropPlayerItem,
  photographGhost,
  sanitizeGhostConfig,
  sanitizeMapId,
  sanitizeMatchDuration,
  stepMatchSimulation,
  stepSingleGhostMotion,
  stepSinglePlayerMotion,
} from './src/shared/gameSimulation';
import { buildEffectiveObstacles } from './src/shared/mapGen';
import type {
  ClientMessage,
  FriendPresenceStatus,
  FriendStatusInfo,
  GameMatchState,
  GhostConfig,
  GhostType,
  LobbyMember,
  MapId,
  PlayerInput,
  PlayerRole,
  RoomInfo,
  RoomSummary,
  ServerMessage,
  SimEvent,
  WsChatMessage,
  WsFriendRequestItem,
} from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS_PER_ROOM = 16;
const TICK_RATE_HZ = 30;
const TICK_MS = 1000 / TICK_RATE_HZ;
const DISCONNECT_GRACE_MS = 35_000;

interface ConnectedClient {
  id: string;
  uid: string;
  sessionToken: string;
  name: string;
  ws: WebSocket | null;
  roomCode: string | null;
  subscribedFriendUids: Set<string>;
  lastSeen: number;
  disconnectTimer: NodeJS.Timeout | null;
}

interface QueuedInput {
  seq: number;
  input: PlayerInput;
}

interface RoomMember {
  id: string;
  name: string;
  colorIndex: number;
  role: PlayerRole;
  connected: boolean;
}

interface GameRoom {
  code: string;
  hostId: string;
  mapId: MapId;
  matchDuration: number;
  devModeEnabled: boolean;
  ghostConfig: GhostConfig;
  seed: number;
  members: RoomMember[];
  match: GameMatchState | null;
  inputs: Record<string, PlayerInput>;
  inputQueues: Record<string, QueuedInput[]>;
  missedInputTicks: Record<string, number>;
  pendingEvents: SimEvent[];
  lastTickTime: number;
  createdAt: number;
}

const clientsByToken = new Map<string, ConnectedClient>();
const clientsById = new Map<string, ConnectedClient>();
const clientsByUid = new Map<string, ConnectedClient>();
const knownUsersByUid = new Map<string, { uid: string; name: string }>();
const wsFriendRequestsById = new Map<string, WsFriendRequestItem>();
const wsChatHistoryByPair = new Map<string, WsChatMessage[]>();
const wsFriendsByUid = new Map<string, Set<string>>();
const rooms = new Map<string, GameRoom>();

function canonicalPairId(a: string, b: string): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

function addWsMutualFriend(a: string, b: string): void {
  if (!wsFriendsByUid.has(a)) wsFriendsByUid.set(a, new Set());
  if (!wsFriendsByUid.has(b)) wsFriendsByUid.set(b, new Set());
  wsFriendsByUid.get(a)!.add(b);
  wsFriendsByUid.get(b)!.add(a);
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function generateUid(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    let uid = '';
    for (let i = 0; i < 8; i++) {
      uid += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!knownUsersByUid.has(uid) && !clientsByUid.has(uid)) return uid;
  }
  return `U${Date.now().toString(36).toUpperCase().slice(-7)}`;
}

function sanitizeUid(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
}

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '探險者';
  const cleaned = raw.trim().replace(/[<>]/g, '').slice(0, 14);
  return cleaned.length > 0 ? cleaned : '探險者';
}

function buildFriendStatus(targetUid: string): FriendStatusInfo {
  const active = clientsByUid.get(targetUid);
  if (active && active.ws && active.ws.readyState === WebSocket.OPEN) {
    let status: FriendPresenceStatus = 'online';
    let roomCode: string | undefined;
    if (active.roomCode) {
      const room = rooms.get(active.roomCode);
      if (room) {
        roomCode = room.code;
        status = room.match && room.match.phase === 'playing' ? 'playing' : 'lobby';
      }
    }
    return {
      uid: targetUid,
      name: active.name,
      status,
      roomCode,
    };
  }
  const known = knownUsersByUid.get(targetUid);
  return {
    uid: targetUid,
    name: known?.name ?? `旅人_${targetUid.slice(0, 4)}`,
    status: 'offline',
  };
}

function sendFriendStatusList(client: ConnectedClient): void {
  if (client.subscribedFriendUids.size === 0) {
    sendMsg(client.ws, { type: 'friends_status', friends: [] });
    return;
  }
  const friends = Array.from(client.subscribedFriendUids).map((uid) => buildFriendStatus(uid));
  sendMsg(client.ws, { type: 'friends_status', friends });
}

function notifySubscribersOfUid(uid: string): void {
  const info = buildFriendStatus(uid);
  for (const other of clientsById.values()) {
    if (other.uid !== uid && other.subscribedFriendUids.has(uid) && other.ws?.readyState === WebSocket.OPEN) {
      sendMsg(other.ws, { type: 'friends_status', friends: [info] });
    }
  }
}

function sendMsg(ws: WebSocket | null, msg: ServerMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(msg));
  } catch {
    // Ignore transient closed-socket write errors
  }
}

function serializeRoomInfo(room: GameRoom): RoomInfo {
  const members: LobbyMember[] = room.members.map((m) => ({
    id: m.id,
    name: m.name,
    colorIndex: m.colorIndex,
    role: m.role,
    isHost: m.id === room.hostId,
    connected: m.connected,
  }));
  return {
    code: room.code,
    hostId: room.hostId,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    phase: room.match ? room.match.phase : 'lobby',
    mapId: room.mapId,
    matchDuration: room.matchDuration,
    devModeEnabled: room.devModeEnabled,
    ghostConfig: room.ghostConfig,
    seed: room.seed,
    members,
  };
}

function getRoomSummaries(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    const activeMembers = room.members.filter((m) => m.connected);
    if (activeMembers.length === 0) continue;
    const host = room.members.find((m) => m.id === room.hostId) ?? room.members[0];
    list.push({
      code: room.code,
      hostName: host?.name ?? '房主',
      playerCount: room.members.length,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      phase: room.match ? room.match.phase : 'lobby',
      mapId: room.mapId,
      matchDuration: room.matchDuration,
      ghostConfig: room.ghostConfig,
    });
  }
  return list.sort((a, b) => (a.phase === 'lobby' ? -1 : 1) - (b.phase === 'lobby' ? -1 : 1));
}

function broadcastToRoom(room: GameRoom, msg: ServerMessage): void {
  const payload = JSON.stringify(msg);
  for (const m of room.members) {
    const client = clientsById.get(m.id);
    if (client?.ws && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(payload);
      } catch {
        // Ignore socket write failures
      }
    }
  }
}

function isPlayerControllingGhost(match: GameMatchState | null, playerId: string): boolean {
  if (!match) return false;
  return match.ghosts.some((g) => g.controllerId === playerId);
}

function buildMatchStateForRecipient(match: GameMatchState, recipientId: string): GameMatchState {
  if (!isPlayerControllingGhost(match, recipientId)) return match;
  // Player-controlled ghosts must NEVER receive Malice Breach coordinates!
  return {
    ...match,
    maliceBreaches: [],
  };
}

function broadcastMatchStartedToRoom(room: GameRoom): void {
  if (!room.match) return;
  for (const m of room.members) {
    const client = clientsById.get(m.id);
    if (!client?.ws || client.ws.readyState !== WebSocket.OPEN) continue;
    sendMsg(client.ws, {
      type: 'match_started',
      state: buildMatchStateForRecipient(room.match, m.id),
    });
  }
}

function sanitizeEventsForGhost(events: SimEvent[]): SimEvent[] {
  if (events.length === 0) return events;
  return events.map((ev) => {
    if (ev.kind === 'breach_sealed') {
      return {
        kind: ev.kind,
        playerId: ev.playerId,
        playerName: ev.playerName,
        sealedCount: ev.sealedCount,
        totalBreaches: ev.totalBreaches,
        timestamp: ev.timestamp,
      };
    }
    return ev;
  });
}

function broadcastSnapshotToRoom(room: GameRoom, allEvents: SimEvent[]): void {
  if (!room.match) return;
  const baseSnapshot = {
    type: 'state_snapshot' as const,
    timeRemaining: room.match.timeRemaining,
    elapsed: room.match.elapsed,
    phase: room.match.phase,
    devFreezeGhosts: room.match.devFreezeGhosts,
    maliceAmp: room.match.maliceAmp,
    storyAct: room.match.storyAct,
    players: room.match.players,
    ghosts: room.match.ghosts,
    items: room.match.items,
    decoys: room.match.decoys,
    traps: room.match.traps,
    mistClouds: room.match.mistClouds,
    droppedRemnants: room.match.droppedRemnants,
    escapeRift: room.match.escapeRift,
    interactableStates: room.match.interactables.map((p) => ({
      id: p.id,
      activeTimer: p.activeTimer,
      cooldownTimer: p.cooldownTimer,
    })),
  };

  let humanPayload: string | null = null;
  let ghostPayload: string | null = null;

  for (const m of room.members) {
    const client = clientsById.get(m.id);
    if (!client?.ws || client.ws.readyState !== WebSocket.OPEN) continue;
    const isGhost = isPlayerControllingGhost(room.match, m.id);
    try {
      if (isGhost) {
        if (!ghostPayload) {
          ghostPayload = JSON.stringify({
            ...baseSnapshot,
            maliceBreaches: [],
            events: sanitizeEventsForGhost(allEvents),
          });
        }
        client.ws.send(ghostPayload);
      } else {
        if (!humanPayload) {
          humanPayload = JSON.stringify({
            ...baseSnapshot,
            maliceBreaches: room.match.maliceBreaches,
            events: allEvents,
          });
        }
        client.ws.send(humanPayload);
      }
    } catch {
      // Ignore socket write failures
    }
  }
}

function broadcastRoomListToLobbyViewers(): void {
  const msg: ServerMessage = { type: 'room_list', rooms: getRoomSummaries() };
  const payload = JSON.stringify(msg);
  for (const client of clientsById.values()) {
    if (!client.roomCode && client.ws && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(payload);
      } catch {
        // Ignore
      }
    }
  }
}

function pickNextColorIndex(room: GameRoom): number {
  const used = new Set(room.members.map((m) => m.colorIndex));
  for (let i = 0; i < MAX_PLAYERS_PER_ROOM; i++) {
    if (!used.has(i)) return i;
  }
  return room.members.length % MAX_PLAYERS_PER_ROOM;
}

function removeClientFromRoom(client: ConnectedClient, notifyClient = true): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) {
    if (notifyClient) sendMsg(client.ws, { type: 'room_left' });
    return;
  }

  room.members = room.members.filter((m) => m.id !== client.id);
  delete room.inputs[client.id];
  delete room.inputQueues[client.id];
  delete room.missedInputTicks[client.id];

  if (room.match) {
    const p = room.match.players.find((pl) => pl.id === client.id);
    if (p) {
      p.connected = false;
      p.alive = false;
      p.lives = 0;
    }
    const gp = room.match.ghosts.find((g) => g.controllerId === client.id);
    if (gp) {
      // Hand disconnected player-controlled ghost back to AI so the match stays lively
      gp.controllerId = null;
      gp.controllerName = null;
    }
  }

  if (room.members.length === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === client.id) {
      const nextHost = room.members.find((m) => m.connected) ?? room.members[0];
      room.hostId = nextHost.id;
    }
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
  }

  if (notifyClient) {
    sendMsg(client.ws, { type: 'room_left' });
  }
  broadcastRoomListToLobbyViewers();
  notifySubscribersOfUid(client.uid);
}

function handleClientMessage(client: ConnectedClient, raw: string): void {
  let msg: ClientMessage;
  try {
    msg = JSON.parse(raw) as ClientMessage;
  } catch {
    return;
  }
  client.lastSeen = Date.now();

  if (msg.type === 'ping') {
    sendMsg(client.ws, { type: 'pong', t: msg.t, serverTime: Date.now() });
    return;
  }

  if (msg.type === 'sync_identity') {
    const requestedUid = sanitizeUid(msg.uid);
    const oldUid = client.uid;
    if (requestedUid.length >= 6 && requestedUid !== oldUid) {
      const occupant = clientsByUid.get(requestedUid);
      if (!occupant || occupant.id === client.id) {
        if (clientsByUid.get(oldUid) === client) {
          clientsByUid.delete(oldUid);
        }
        client.uid = requestedUid;
        clientsByUid.set(requestedUid, client);
        notifySubscribersOfUid(oldUid);
      }
    }
    if (msg.name) {
      client.name = sanitizeName(msg.name);
    }
    knownUsersByUid.set(client.uid, { uid: client.uid, name: client.name });
    if (client.roomCode) {
      const room = rooms.get(client.roomCode);
      if (room) {
        const member = room.members.find((m) => m.id === client.id);
        if (member) {
          member.name = client.name;
          broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
        }
      }
    }
    sendMsg(client.ws, {
      type: 'welcome',
      playerId: client.id,
      sessionToken: client.sessionToken,
      uid: client.uid,
    });
    notifySubscribersOfUid(client.uid);
    return;
  }

  if (msg.type === 'update_name') {
    client.name = sanitizeName(msg.name);
    knownUsersByUid.set(client.uid, { uid: client.uid, name: client.name });
    if (client.roomCode) {
      const room = rooms.get(client.roomCode);
      if (room) {
        const member = room.members.find((m) => m.id === client.id);
        if (member) {
          member.name = client.name;
          broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
        }
      }
    }
    notifySubscribersOfUid(client.uid);
    return;
  }

  if (msg.type === 'query_friends') {
    const cleaned = Array.isArray(msg.uids)
      ? msg.uids.map((u) => sanitizeUid(u)).filter((u) => u.length >= 6 && u !== client.uid).slice(0, 60)
      : [];
    client.subscribedFriendUids = new Set(cleaned);
    sendFriendStatusList(client);
    return;
  }

  if (msg.type === 'add_friend') {
    const targetUid = sanitizeUid(msg.targetUid);
    if (targetUid.length < 6) {
      sendMsg(client.ws, { type: 'error', message: 'UID 格式不正確（請輸入 6 至 10 碼英數字）' });
      return;
    }
    if (targetUid === client.uid) {
      sendMsg(client.ws, { type: 'error', message: '無法將自己加為好友' });
      return;
    }
    client.subscribedFriendUids.add(targetUid);
    const friendInfo = buildFriendStatus(targetUid);
    sendMsg(client.ws, { type: 'friend_added', friend: friendInfo });

    const targetClient = clientsByUid.get(targetUid);
    if (targetClient?.ws && targetClient.ws.readyState === WebSocket.OPEN) {
      sendMsg(targetClient.ws, {
        type: 'friend_notice',
        fromUid: client.uid,
        fromName: client.name,
      });
    }
    return;
  }

  if (msg.type === 'invite_friend') {
    const targetUid = sanitizeUid(msg.targetUid);
    const roomCode = typeof msg.roomCode === 'string' ? msg.roomCode.trim().toUpperCase() : '';
    if (!client.roomCode || client.roomCode !== roomCode) {
      sendMsg(client.ws, { type: 'error', message: '請先進入房間再邀請好友' });
      return;
    }
    const room = rooms.get(roomCode);
    if (!room) {
      sendMsg(client.ws, { type: 'error', message: '找不到目前所在的房間' });
      return;
    }
    if (room.members.length >= MAX_PLAYERS_PER_ROOM) {
      sendMsg(client.ws, { type: 'error', message: '房間已滿，無法邀請更多好友' });
      return;
    }
    const targetClient = clientsByUid.get(targetUid);
    if (!targetClient?.ws || targetClient.ws.readyState !== WebSocket.OPEN) {
      sendMsg(client.ws, { type: 'error', message: '該好友目前不在線上' });
      return;
    }
    sendMsg(targetClient.ws, {
      type: 'room_invite',
      invite: {
        fromUid: client.uid,
        fromName: client.name,
        roomCode: room.code,
        playerCount: room.members.length,
        maxPlayers: MAX_PLAYERS_PER_ROOM,
      },
    });
    return;
  }

  if (msg.type === 'lookup_uid') {
    const targetUid = sanitizeUid(msg.targetUid);
    if (targetUid.length < 6) {
      sendMsg(client.ws, {
        type: 'lookup_uid_result',
        result: { uid: targetUid, name: '', status: 'offline', found: false },
      });
      return;
    }
    const active = clientsByUid.get(targetUid);
    const known = knownUsersByUid.get(targetUid);
    if (active || known) {
      const info = buildFriendStatus(targetUid);
      sendMsg(client.ws, {
        type: 'lookup_uid_result',
        result: {
          uid: info.uid,
          name: info.name,
          status: info.status,
          found: true,
        },
      });
    } else {
      sendMsg(client.ws, {
        type: 'lookup_uid_result',
        result: { uid: targetUid, name: '', status: 'offline', found: false },
      });
    }
    return;
  }

  if (msg.type === 'send_friend_request') {
    const targetUid = sanitizeUid(msg.targetUid);
    if (targetUid.length < 6 || targetUid === client.uid) {
      sendMsg(client.ws, { type: 'error', message: 'UID 格式不正確或無法加自己為好友' });
      return;
    }
    const targetKnown = clientsByUid.get(targetUid) ?? knownUsersByUid.get(targetUid);
    const toName = targetKnown?.name ?? `旅人_${targetUid.slice(0, 4)}`;
    // Check if an identical pending request already exists
    let reqItem: WsFriendRequestItem | undefined;
    for (const existing of wsFriendRequestsById.values()) {
      if (
        existing.status === 'pending' &&
        existing.fromUid === client.uid &&
        existing.toUid === targetUid
      ) {
        reqItem = existing;
        break;
      }
    }
    if (!reqItem) {
      reqItem = {
        requestId: generateId('fr'),
        fromUid: client.uid,
        fromName: client.name,
        toUid: targetUid,
        toName,
        status: 'pending',
        createdAt: Date.now(),
      };
      wsFriendRequestsById.set(reqItem.requestId, reqItem);
    }
    sendMsg(client.ws, { type: 'friend_request_sent', request: reqItem });
    const targetClient = clientsByUid.get(targetUid);
    if (targetClient?.ws && targetClient.ws.readyState === WebSocket.OPEN) {
      sendMsg(targetClient.ws, { type: 'friend_request_incoming', request: reqItem });
    }
    return;
  }

  if (msg.type === 'respond_friend_request') {
    const reqItem = wsFriendRequestsById.get(msg.requestId);
    if (!reqItem || reqItem.toUid !== client.uid || reqItem.status !== 'pending') {
      return;
    }
    reqItem.status = msg.accept ? 'accepted' : 'rejected';
    const senderClient = clientsByUid.get(reqItem.fromUid);
    if (msg.accept) {
      addWsMutualFriend(reqItem.fromUid, reqItem.toUid);
      client.subscribedFriendUids.add(reqItem.fromUid);
      const fromInfo = buildFriendStatus(reqItem.fromUid);
      const toInfo = buildFriendStatus(reqItem.toUid);
      sendMsg(client.ws, {
        type: 'friend_request_resolved',
        request: reqItem,
        friend: fromInfo,
      });
      if (senderClient?.ws && senderClient.ws.readyState === WebSocket.OPEN) {
        senderClient.subscribedFriendUids.add(reqItem.toUid);
        sendMsg(senderClient.ws, {
          type: 'friend_request_resolved',
          request: reqItem,
          friend: toInfo,
        });
      }
    } else {
      sendMsg(client.ws, { type: 'friend_request_resolved', request: reqItem });
      if (senderClient?.ws && senderClient.ws.readyState === WebSocket.OPEN) {
        sendMsg(senderClient.ws, { type: 'friend_request_resolved', request: reqItem });
      }
    }
    return;
  }

  if (msg.type === 'request_chat_history') {
    const targetUid = sanitizeUid(msg.targetUid);
    if (targetUid.length < 6 || targetUid === client.uid) return;
    const pairId = canonicalPairId(client.uid, targetUid);
    const messages = (wsChatHistoryByPair.get(pairId) ?? []).slice(-80);
    sendMsg(client.ws, { type: 'chat_history', targetUid, pairId, messages });
    return;
  }

  if (msg.type === 'send_chat_message') {
    const targetUid = sanitizeUid(msg.targetUid);
    const text = typeof msg.text === 'string' ? msg.text.trim().slice(0, 500) : '';
    if (targetUid.length < 6 || targetUid === client.uid || !text) return;
    const myFriends = wsFriendsByUid.get(client.uid);
    if (!myFriends || !myFriends.has(targetUid)) {
      // Also allow if the client previously added each other via subscribed list & both mutually exist
      const targetClientCheck = clientsByUid.get(targetUid);
      if (
        !client.subscribedFriendUids.has(targetUid) ||
        !targetClientCheck?.subscribedFriendUids.has(client.uid)
      ) {
        sendMsg(client.ws, { type: 'error', message: '需先互相成為好友後才能開啟聊天' });
        return;
      }
      addWsMutualFriend(client.uid, targetUid);
    }
    const pairId = canonicalPairId(client.uid, targetUid);
    const chatMsg: WsChatMessage = {
      id: generateId('msg'),
      pairId,
      fromUid: client.uid,
      fromName: client.name,
      toUid: targetUid,
      text,
      createdAt: Date.now(),
    };
    const bucket = wsChatHistoryByPair.get(pairId) ?? [];
    bucket.push(chatMsg);
    if (bucket.length > 100) bucket.splice(0, bucket.length - 100);
    wsChatHistoryByPair.set(pairId, bucket);
    sendMsg(client.ws, { type: 'chat_message_received', message: chatMsg });
    const targetClient = clientsByUid.get(targetUid);
    if (targetClient?.ws && targetClient.ws.readyState === WebSocket.OPEN) {
      sendMsg(targetClient.ws, { type: 'chat_message_received', message: chatMsg });
    }
    return;
  }

  if (msg.type === 'list_rooms') {
    sendMsg(client.ws, { type: 'room_list', rooms: getRoomSummaries() });
    return;
  }

  if (msg.type === 'create_room') {
    if (client.roomCode) {
      removeClientFromRoom(client, false);
    }
    client.name = sanitizeName(msg.name);
    const code = generateRoomCode();
    const room: GameRoom = {
      code,
      hostId: client.id,
      mapId: sanitizeMapId(msg.mapId),
      matchDuration: sanitizeMatchDuration(msg.matchDuration),
      devModeEnabled: Boolean(msg.devModeEnabled),
      ghostConfig: sanitizeGhostConfig(msg.ghostConfig),
      seed: Math.floor(Math.random() * 1_000_000) + 1,
      members: [
        {
          id: client.id,
          name: client.name,
          colorIndex: 0,
          role: 'human',
          connected: true,
        },
      ],
      match: null,
      inputs: {},
      inputQueues: {},
      missedInputTicks: {},
      pendingEvents: [],
      lastTickTime: Date.now(),
      createdAt: Date.now(),
    };
    rooms.set(code, room);
    client.roomCode = code;
    sendMsg(client.ws, { type: 'room_joined', room: serializeRoomInfo(room), playerId: client.id });
    broadcastRoomListToLobbyViewers();
    notifySubscribersOfUid(client.uid);
    return;
  }

  if (msg.type === 'join_room') {
    const code = typeof msg.code === 'string' ? msg.code.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (!room) {
      sendMsg(client.ws, { type: 'error', message: `找不到房間代碼「${code || '空白'}」` });
      return;
    }

    // Rejoin check if already in room
    const existing = room.members.find((m) => m.id === client.id);
    if (existing) {
      existing.connected = true;
      client.roomCode = room.code;
      sendMsg(client.ws, { type: 'room_joined', room: serializeRoomInfo(room), playerId: client.id });
      if (room.match) {
        const mp = room.match.players.find((p) => p.id === client.id);
        if (mp) mp.connected = true;
        sendMsg(client.ws, {
          type: 'match_started',
          state: buildMatchStateForRecipient(room.match, client.id),
        });
      }
      broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
      return;
    }

    if (room.members.length >= MAX_PLAYERS_PER_ROOM) {
      sendMsg(client.ws, { type: 'error', message: `房間已滿（上限 ${MAX_PLAYERS_PER_ROOM} 人）` });
      return;
    }
    if (room.match && room.match.phase === 'playing') {
      sendMsg(client.ws, { type: 'error', message: '此房間遊戲進行中，請等待下一局或建立新房間' });
      return;
    }

    if (room.match && room.match.phase !== 'playing') {
      room.match = null;
    }

    if (client.roomCode && client.roomCode !== room.code) {
      removeClientFromRoom(client, false);
    }

    client.name = sanitizeName(msg.name);
    room.members.push({
      id: client.id,
      name: client.name,
      colorIndex: pickNextColorIndex(room),
      role: 'human',
      connected: true,
    });
    client.roomCode = room.code;

    sendMsg(client.ws, { type: 'room_joined', room: serializeRoomInfo(room), playerId: client.id });
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastRoomListToLobbyViewers();
    notifySubscribersOfUid(client.uid);
    return;
  }

  if (msg.type === 'leave_room') {
    removeClientFromRoom(client, true);
    return;
  }

  if (msg.type === 'update_config') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || room.hostId !== client.id) return;
    if (room.match && room.match.phase === 'playing') return;
    if (room.match && room.match.phase !== 'playing') {
      room.match = null;
    }
    const ghostMemberCount = room.members.filter((m) => m.role !== 'human').length;
    room.ghostConfig = sanitizeGhostConfig(msg.ghostConfig, ghostMemberCount);
    if (msg.mapId !== undefined) {
      room.mapId = sanitizeMapId(msg.mapId);
    }
    if (msg.matchDuration !== undefined) {
      room.matchDuration = sanitizeMatchDuration(msg.matchDuration);
    }
    if (msg.devModeEnabled !== undefined) {
      room.devModeEnabled = Boolean(msg.devModeEnabled);
    }
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastRoomListToLobbyViewers();
    return;
  }

  if (msg.type === 'set_role') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room) return;
    if (room.match && room.match.phase === 'playing') return;
    if (room.match && room.match.phase !== 'playing') {
      room.match = null;
    }
    const member = room.members.find((m) => m.id === client.id);
    if (!member) return;
    const rawRole = String(msg.role);
    const normalizedRole: PlayerRole | null =
      rawRole === 'human'
        ? 'human'
        : rawRole === 'ghost_P' || rawRole === 'ghost_A' || rawRole === 'ghost_B' || rawRole === 'ghost_C'
          ? 'ghost_P'
          : null;
    if (!normalizedRole) return;
    member.role = normalizedRole;
    const ghostMemberCount = room.members.filter((m) => m.role !== 'human').length;
    room.ghostConfig = sanitizeGhostConfig(room.ghostConfig, ghostMemberCount);
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastRoomListToLobbyViewers();
    return;
  }

  if (msg.type === 'start_match' || msg.type === 'restart_match') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || room.hostId !== client.id) return;
    if (room.members.length === 0) return;

    const humanMembers = room.members.filter((m) => m.role === 'human');
    const ghostMembers = room.members.filter((m) => m.role !== 'human');
    if (humanMembers.length === 0) {
      sendMsg(client.ws, {
        type: 'error',
        message: '至少需要 1 名玩家擔任「調查員（人）」才能開始遊戲！',
      });
      return;
    }

    const effectiveConfig = sanitizeGhostConfig(room.ghostConfig, ghostMembers.length);
    room.ghostConfig = effectiveConfig;

    room.seed = Math.floor(Math.random() * 1_000_000) + 1;
    room.inputs = {};
    room.inputQueues = {};
    room.missedInputTicks = {};
    room.pendingEvents = [];
    room.match = createMatchState({
      seed: room.seed,
      mapId: room.mapId,
      matchDuration: room.matchDuration,
      ghostConfig: effectiveConfig,
      players: humanMembers.map((m) => ({
        id: m.id,
        name: m.name,
        colorIndex: m.colorIndex,
      })),
      ghostPlayers: ghostMembers.map((m) => ({
        id: m.id,
        name: m.name,
        type: 'P' as GhostType,
      })),
      isSolo: false,
      devModeEnabled: room.devModeEnabled,
    });
    room.lastTickTime = Date.now();

    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastMatchStartedToRoom(room);
    broadcastRoomListToLobbyViewers();
    for (const m of room.members) {
      const c = clientsById.get(m.id);
      if (c) notifySubscribersOfUid(c.uid);
    }
    return;
  }

  if (msg.type === 'player_input') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    const cleanInput: PlayerInput = {
      moveForward: Number.isFinite(msg.input.moveForward) ? msg.input.moveForward : 0,
      moveRight: Number.isFinite(msg.input.moveRight) ? msg.input.moveRight : 0,
      yaw: Number.isFinite(msg.input.yaw) ? msg.input.yaw : 0,
      pitch: Number.isFinite(msg.input.pitch) ? msg.input.pitch : 0,
      sprint: Boolean(msg.input.sprint),
      crouch: Boolean(msg.input.crouch),
      jump: Boolean(msg.input.jump),
      flyAxis:
        typeof msg.input.flyAxis === 'number' && Number.isFinite(msg.input.flyAxis)
          ? Math.max(-1, Math.min(1, msg.input.flyAxis))
          : 0,
    };
    room.inputs[client.id] = cleanInput;
    const seq = typeof msg.seq === 'number' && Number.isFinite(msg.seq) ? Math.floor(msg.seq) : 0;
    const queue = (room.inputQueues[client.id] ??= []);
    if (queue.length < 10) {
      queue.push({ seq, input: cleanInput });
    }
    return;
  }

  if (msg.type === 'use_item') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    if (room.match.ghosts.some((g) => g.controllerId === client.id)) {
      const ev = activateGhostAbility(room.match, client.id, Date.now());
      if (ev.length > 0) room.pendingEvents.push(...ev);
      return;
    }
    const ev = activatePlayerItem(room.match, client.id, msg.slotIndex, Date.now());
    if (ev.length > 0) {
      room.pendingEvents.push(...ev);
    }
    return;
  }

  if (msg.type === 'drop_item') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    const ev = dropPlayerItem(room.match, client.id, msg.slotIndex, Date.now());
    if (ev.length > 0) {
      room.pendingEvents.push(...ev);
    }
    return;
  }

  if (msg.type === 'interact') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    if (room.match.ghosts.some((g) => g.controllerId === client.id)) {
      const ev = activateGhostAbility(room.match, client.id, Date.now());
      if (ev.length > 0) room.pendingEvents.push(...ev);
      return;
    }
    const ev = activateInteractableProp(room.match, client.id, Date.now());
    if (ev.length > 0) {
      room.pendingEvents.push(...ev);
    }
    return;
  }

  if (msg.type === 'photograph_ghost') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    const ev = photographGhost(room.match, client.id, Date.now());
    if (ev.length > 0) {
      room.pendingEvents.push(...ev);
    }
    return;
  }

  if (msg.type === 'dev_command') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || !room.match || room.match.phase !== 'playing') return;
    if (!room.devModeEnabled && room.hostId !== client.id) return;
    const ev = applyDevCommand(room.match, client.id, msg.command, Date.now());
    if (ev.length > 0) {
      room.pendingEvents.push(...ev);
    }
  }
}

// 30Hz authoritative simulation tick loop across all active rooms
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (!room.match || room.match.phase !== 'playing') continue;
    const dt = Math.min((now - room.lastTickTime) / 1000, 0.1);
    room.lastTickTime = now;

    // Drain queued fixed-step player inputs so client prediction matches server step-for-step
    const effectiveObstacles = buildEffectiveObstacles(room.match.obstacles, room.match.interactables);
    const steppedByQueue = new Set<string>();
    // Drain queued fixed-step inputs for both survivors and player-controlled ghosts
    for (const player of room.match.players) {
      if (!player.alive) continue;
      const queue = room.inputQueues[player.id];
      const missed = room.missedInputTicks[player.id] ?? 0;
      if (queue && queue.length > 0) {
        const stepsToRun = Math.min(queue.length, Math.max(1, Math.min(3, 1 + missed + (queue.length > 4 ? 1 : 0))));
        for (let s = 0; s < stepsToRun; s++) {
          const item = queue.shift()!;
          stepSinglePlayerMotion(
            player,
            item.input,
            FIXED_SIM_DT,
            effectiveObstacles,
            room.match.mapId,
          );
          player.lastInputSeq = item.seq;
        }
        room.missedInputTicks[player.id] = 0;
        steppedByQueue.add(player.id);
      } else {
        room.missedInputTicks[player.id] = missed + 1;
        // Wait up to 2 ticks (~66ms) for jittery packets before fallback motion
        if (missed < 2) {
          steppedByQueue.add(player.id);
        }
      }
    }

    for (const ghost of room.match.ghosts) {
      const cid = ghost.controllerId;
      if (!cid) continue;
      const queue = room.inputQueues[cid];
      const missed = room.missedInputTicks[cid] ?? 0;
      if (queue && queue.length > 0) {
        const stepsToRun = Math.min(queue.length, Math.max(1, Math.min(3, 1 + missed + (queue.length > 4 ? 1 : 0))));
        for (let s = 0; s < stepsToRun; s++) {
          const item = queue.shift()!;
          stepSingleGhostMotion(
            ghost,
            item.input,
            FIXED_SIM_DT,
            effectiveObstacles,
            room.match.mapId,
          );
          ghost.lastInputSeq = item.seq;
        }
        room.missedInputTicks[cid] = 0;
        steppedByQueue.add(cid);
      } else {
        room.missedInputTicks[cid] = missed + 1;
        if (missed < 2) {
          steppedByQueue.add(cid);
        }
      }
    }

    const events = stepMatchSimulation(room.match, room.inputs, dt, Math.random, now, steppedByQueue);
    const allEvents = room.pendingEvents.length > 0 ? [...room.pendingEvents, ...events] : events;
    room.pendingEvents = [];

    broadcastSnapshotToRoom(room, allEvents);

    if (room.match.phase !== 'playing') {
      broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
      broadcastRoomListToLobbyViewers();
      for (const m of room.members) {
        const c = clientsById.get(m.id);
        if (c) notifySubscribersOfUid(c.uid);
      }
    }
  }
}, TICK_MS);

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size, players: clientsById.size });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: getRoomSummaries() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const aliveSockets = new WeakMap<WebSocket, boolean>();

  // Keepalive ping/pong sweep every 15s to keep proxy tunnels alive & prune dead connections
  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (aliveSockets.get(ws) === false) {
        ws.terminate();
        continue;
      }
      aliveSockets.set(ws, false);
      try {
        ws.ping();
      } catch {
        // Ignore
      }
    }
  }, 15_000);
  wss.on('close', () => clearInterval(heartbeatInterval));

  wss.on('connection', (ws) => {
    let boundClient: ConnectedClient | null = null;
    aliveSockets.set(ws, true);
    ws.on('pong', () => {
      aliveSockets.set(ws, true);
      if (boundClient) boundClient.lastSeen = Date.now();
    });

    ws.on('message', (data) => {
      aliveSockets.set(ws, true);
      const raw = data.toString();
      if (!boundClient) {
        try {
          const parsed = JSON.parse(raw) as ClientMessage;
          if (parsed.type === 'hello') {
            const token =
              typeof parsed.sessionToken === 'string' && parsed.sessionToken.length >= 6
                ? parsed.sessionToken
                : generateId('tok');
            const existing = clientsByToken.get(token);
            if (existing) {
              if (existing.disconnectTimer) {
                clearTimeout(existing.disconnectTimer);
                existing.disconnectTimer = null;
              }
              const oldWs = existing.ws;
              existing.ws = ws;
              if (oldWs && oldWs !== ws) {
                try {
                  oldWs.close();
                } catch {
                  // Ignore
                }
              }
              existing.lastSeen = Date.now();
              if (parsed.name) existing.name = sanitizeName(parsed.name);
              knownUsersByUid.set(existing.uid, { uid: existing.uid, name: existing.name });
              clientsByUid.set(existing.uid, existing);
              boundClient = existing;
              sendMsg(ws, {
                type: 'welcome',
                playerId: existing.id,
                sessionToken: existing.sessionToken,
                uid: existing.uid,
              });
              notifySubscribersOfUid(existing.uid);
              // Seamless room/match recovery after transient disconnect
              if (existing.roomCode) {
                const room = rooms.get(existing.roomCode);
                if (room) {
                  const member = room.members.find((m) => m.id === existing.id);
                  if (member) member.connected = true;
                  sendMsg(ws, { type: 'room_joined', room: serializeRoomInfo(room), playerId: existing.id });
                  if (room.match) {
                    const mp = room.match.players.find((p) => p.id === existing.id);
                    if (mp) mp.connected = true;
                    sendMsg(ws, {
                      type: 'match_started',
                      state: buildMatchStateForRecipient(room.match, existing.id),
                    });
                  }
                  broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
                } else {
                  existing.roomCode = null;
                }
              } else {
                sendMsg(ws, { type: 'room_list', rooms: getRoomSummaries() });
              }
            } else {
              const requestedUid = sanitizeUid(parsed.uid);
              const uid =
                requestedUid.length >= 6 && !clientsByUid.has(requestedUid)
                  ? requestedUid
                  : generateUid();
              const cleanName = sanitizeName(parsed.name);
              const newClient: ConnectedClient = {
                id: generateId('p'),
                uid,
                sessionToken: token,
                name: cleanName,
                ws,
                roomCode: null,
                subscribedFriendUids: new Set(),
                lastSeen: Date.now(),
                disconnectTimer: null,
              };
              clientsByToken.set(token, newClient);
              clientsById.set(newClient.id, newClient);
              clientsByUid.set(uid, newClient);
              knownUsersByUid.set(uid, { uid, name: cleanName });
              boundClient = newClient;
              sendMsg(ws, {
                type: 'welcome',
                playerId: newClient.id,
                sessionToken: newClient.sessionToken,
                uid: newClient.uid,
              });
              sendMsg(ws, { type: 'room_list', rooms: getRoomSummaries() });
              notifySubscribersOfUid(newClient.uid);
            }
            return;
          }
        } catch {
          return;
        }
      }

      if (boundClient) {
        handleClientMessage(boundClient, raw);
      }
    });

    ws.on('close', () => {
      if (!boundClient) return;
      const client = boundClient;
      // Guard against stale socket close events after a newer socket already reconnected!
      if (client.ws !== ws) return;
      client.ws = null;
      if (client.roomCode) {
        const room = rooms.get(client.roomCode);
        if (room) {
          // Clear stale directional inputs so disconnected players stop moving immediately
          delete room.inputs[client.id];
          delete room.inputQueues[client.id];
          delete room.missedInputTicks[client.id];
          const member = room.members.find((m) => m.id === client.id);
          if (member) member.connected = false;
          if (room.match) {
            const mp = room.match.players.find((p) => p.id === client.id);
            if (mp) mp.connected = false;
          }
          broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
        }
      }
      if (client.disconnectTimer) clearTimeout(client.disconnectTimer);
      notifySubscribersOfUid(client.uid);
      // Grace period so transient mobile/network drops reconnect seamlessly
      client.disconnectTimer = setTimeout(() => {
        if (!client.ws) {
          removeClientFromRoom(client, false);
          clientsByToken.delete(client.sessionToken);
          clientsById.delete(client.id);
          if (clientsByUid.get(client.uid) === client) {
            clientsByUid.delete(client.uid);
          }
          notifySubscribersOfUid(client.uid);
        }
      }, DISCONNECT_GRACE_MS);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Phantom Corridor multiplayer server running on http://localhost:${PORT}`);
  });
}

startServer();
