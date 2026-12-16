import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  FIXED_SIM_DT,
  activateInteractableProp,
  activatePlayerItem,
  createMatchState,
  dropPlayerItem,
  sanitizeGhostConfig,
  stepMatchSimulation,
  stepSinglePlayerMotion,
} from './src/shared/gameSimulation';
import { buildEffectiveObstacles } from './src/shared/mapGen';
import type {
  ClientMessage,
  GameMatchState,
  GhostConfig,
  LobbyMember,
  PlayerInput,
  RoomInfo,
  RoomSummary,
  ServerMessage,
  SimEvent,
} from './src/shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_PLAYERS_PER_ROOM = 4;
const TICK_RATE_HZ = 30;
const TICK_MS = 1000 / TICK_RATE_HZ;
const DISCONNECT_GRACE_MS = 35_000;

interface ConnectedClient {
  id: string;
  sessionToken: string;
  name: string;
  ws: WebSocket | null;
  roomCode: string | null;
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
  connected: boolean;
}

interface GameRoom {
  code: string;
  hostId: string;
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
const rooms = new Map<string, GameRoom>();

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

function generateId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '探險者';
  const cleaned = raw.trim().replace(/[<>]/g, '').slice(0, 14);
  return cleaned.length > 0 ? cleaned : '探險者';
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
    isHost: m.id === room.hostId,
    connected: m.connected,
  }));
  return {
    code: room.code,
    hostId: room.hostId,
    maxPlayers: MAX_PLAYERS_PER_ROOM,
    phase: room.match ? room.match.phase : 'lobby',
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
      ghostConfig: sanitizeGhostConfig(msg.ghostConfig),
      seed: Math.floor(Math.random() * 1_000_000) + 1,
      members: [
        {
          id: client.id,
          name: client.name,
          colorIndex: 0,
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
        sendMsg(client.ws, { type: 'match_started', state: room.match });
      }
      broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
      return;
    }

    if (room.members.length >= MAX_PLAYERS_PER_ROOM) {
      sendMsg(client.ws, { type: 'error', message: '房間已滿（上限 4 人）' });
      return;
    }
    if (room.match && room.match.phase === 'playing') {
      sendMsg(client.ws, { type: 'error', message: '此房間遊戲進行中，請等待下一局或建立新房間' });
      return;
    }

    if (client.roomCode && client.roomCode !== room.code) {
      removeClientFromRoom(client, false);
    }

    client.name = sanitizeName(msg.name);
    room.members.push({
      id: client.id,
      name: client.name,
      colorIndex: pickNextColorIndex(room),
      connected: true,
    });
    client.roomCode = room.code;

    sendMsg(client.ws, { type: 'room_joined', room: serializeRoomInfo(room), playerId: client.id });
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastRoomListToLobbyViewers();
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
    room.ghostConfig = sanitizeGhostConfig(msg.ghostConfig);
    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastRoomListToLobbyViewers();
    return;
  }

  if (msg.type === 'start_match' || msg.type === 'restart_match') {
    if (!client.roomCode) return;
    const room = rooms.get(client.roomCode);
    if (!room || room.hostId !== client.id) return;
    if (room.members.length === 0) return;

    room.seed = Math.floor(Math.random() * 1_000_000) + 1;
    room.inputs = {};
    room.inputQueues = {};
    room.missedInputTicks = {};
    room.pendingEvents = [];
    room.match = createMatchState({
      seed: room.seed,
      ghostConfig: room.ghostConfig,
      players: room.members.map((m) => ({
        id: m.id,
        name: m.name,
        colorIndex: m.colorIndex,
      })),
    });
    room.lastTickTime = Date.now();

    broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
    broadcastToRoom(room, { type: 'match_started', state: room.match });
    broadcastRoomListToLobbyViewers();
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
    const ev = activateInteractableProp(room.match, client.id, Date.now());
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
    for (const player of room.match.players) {
      if (!player.alive) continue;
      const queue = room.inputQueues[player.id];
      const missed = room.missedInputTicks[player.id] ?? 0;
      if (queue && queue.length > 0) {
        const stepsToRun = Math.min(queue.length, Math.max(1, Math.min(3, 1 + missed + (queue.length > 4 ? 1 : 0))));
        for (let s = 0; s < stepsToRun; s++) {
          const item = queue.shift()!;
          stepSinglePlayerMotion(player, item.input, FIXED_SIM_DT, effectiveObstacles);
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

    const events = stepMatchSimulation(room.match, room.inputs, dt, Math.random, now, steppedByQueue);
    const allEvents = room.pendingEvents.length > 0 ? [...room.pendingEvents, ...events] : events;
    room.pendingEvents = [];

    broadcastToRoom(room, {
      type: 'state_snapshot',
      timeRemaining: room.match.timeRemaining,
      elapsed: room.match.elapsed,
      phase: room.match.phase,
      players: room.match.players,
      ghosts: room.match.ghosts,
      items: room.match.items,
      decoys: room.match.decoys,
      traps: room.match.traps,
      mistClouds: room.match.mistClouds,
      interactableStates: room.match.interactables.map((p) => ({
        id: p.id,
        activeTimer: p.activeTimer,
        cooldownTimer: p.cooldownTimer,
      })),
      events: allEvents,
    });

    if (room.match.phase !== 'playing') {
      broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
      broadcastRoomListToLobbyViewers();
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
              boundClient = existing;
              sendMsg(ws, { type: 'welcome', playerId: existing.id, sessionToken: existing.sessionToken });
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
                    sendMsg(ws, { type: 'match_started', state: room.match });
                  }
                  broadcastToRoom(room, { type: 'room_updated', room: serializeRoomInfo(room) });
                } else {
                  existing.roomCode = null;
                }
              } else {
                sendMsg(ws, { type: 'room_list', rooms: getRoomSummaries() });
              }
            } else {
              const newClient: ConnectedClient = {
                id: generateId('p'),
                sessionToken: token,
                name: sanitizeName(parsed.name),
                ws,
                roomCode: null,
                lastSeen: Date.now(),
                disconnectTimer: null,
              };
              clientsByToken.set(token, newClient);
              clientsById.set(newClient.id, newClient);
              boundClient = newClient;
              sendMsg(ws, { type: 'welcome', playerId: newClient.id, sessionToken: newClient.sessionToken });
              sendMsg(ws, { type: 'room_list', rooms: getRoomSummaries() });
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
      // Grace period so transient mobile/network drops reconnect seamlessly
      client.disconnectTimer = setTimeout(() => {
        if (!client.ws) {
          removeClientFromRoom(client, false);
          clientsByToken.delete(client.sessionToken);
          clientsById.delete(client.id);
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
