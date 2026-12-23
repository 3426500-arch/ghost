import type {
  ClientMessage,
  DevCommand,
  GhostConfig,
  MapId,
  PlayerInput,
  PlayerRole,
  ServerMessage,
} from '../shared/types';

export type NetConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface NetClientCallbacks {
  onStatusChange: (status: NetConnectionStatus, rttMs: number) => void;
  onMessage: (msg: ServerMessage) => void;
}

function getOrCreateSessionToken(): string {
  try {
    const key = 'phantom_corridor_session_token';
    let token = sessionStorage.getItem(key);
    if (!token || token.length < 8) {
      token = `tok_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      sessionStorage.setItem(key, token);
    }
    return token;
  } catch {
    return `tok_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export class NetClient {
  private ws: WebSocket | null = null;
  private callbacks: NetClientCallbacks;
  private sessionToken: string;
  private playerUid: string | undefined;
  private playerName = '探險者';
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private connectWatchdogTimer: number | null = null;
  private pingTimer: number | null = null;
  private lastRecvAt = 0;
  private destroyed = false;
  private status: NetConnectionStatus = 'connecting';
  private rttMs = 0;
  private inputSeq = 0;
  private pendingQueue: ClientMessage[] = [];

  private onBrowserOnline = () => {
    if (!this.destroyed && (!this.ws || this.ws.readyState !== WebSocket.OPEN)) {
      this.reconnectNow();
    }
  };

  constructor(callbacks: NetClientCallbacks) {
    this.callbacks = callbacks;
    this.sessionToken = getOrCreateSessionToken();
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onBrowserOnline);
    }
  }

  public connect(initialName?: string, initialUid?: string): void {
    if (initialName) this.playerName = initialName;
    if (initialUid) this.playerUid = initialUid;
    this.destroyed = false;
    this.openSocket();
  }

  public reconnectNow(): void {
    if (this.destroyed) return;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws && this.ws.readyState !== WebSocket.CLOSED) {
      try {
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.reconnectAttempt = 0;
    this.openSocket();
  }

  public setPlayerName(name: string): void {
    this.playerName = name;
  }

  private updateStatus(status: NetConnectionStatus): void {
    this.status = status;
    this.callbacks.onStatusChange(status, this.rttMs);
  }

  private clearWatchdog(): void {
    if (this.connectWatchdogTimer !== null) {
      clearTimeout(this.connectWatchdogTimer);
      this.connectWatchdogTimer = null;
    }
  }

  private openSocket(): void {
    if (this.destroyed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    this.updateStatus(this.reconnectAttempt === 0 ? 'connecting' : 'reconnecting');

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;
      this.lastRecvAt = performance.now();

      this.clearWatchdog();
      this.connectWatchdogTimer = window.setTimeout(() => {
        if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
          try {
            ws.close();
          } catch {
            // Ignore
          }
          if (this.ws === ws) this.ws = null;
          this.scheduleReconnect();
        }
      }, 7000);

      ws.onopen = () => {
        this.clearWatchdog();
        if (this.destroyed || this.ws !== ws) {
          ws.close();
          return;
        }
        this.reconnectAttempt = 0;
        this.lastRecvAt = performance.now();
        this.updateStatus('connected');
        this.rawSend({
          type: 'hello',
          sessionToken: this.sessionToken,
          name: this.playerName,
          uid: this.playerUid,
        });

        // Flush buffered non-input messages
        if (this.pendingQueue.length > 0) {
          const queued = this.pendingQueue.splice(0, this.pendingQueue.length);
          for (const item of queued) {
            this.rawSend(item);
          }
        }

        this.startHeartbeat();
      };

      ws.onmessage = (event) => {
        this.lastRecvAt = performance.now();
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          if (msg.type === 'pong') {
            this.rttMs = Math.max(1, Math.round(performance.now() - msg.t));
            this.callbacks.onStatusChange(this.status, this.rttMs);
            return;
          }
          if (msg.type === 'welcome') {
            if (msg.sessionToken) this.sessionToken = msg.sessionToken;
            if (msg.uid) this.playerUid = msg.uid;
          }
          this.callbacks.onMessage(msg);
        } catch {
          // Ignore malformed payload
        }
      };

      ws.onclose = () => {
        this.clearWatchdog();
        if (this.ws === ws) {
          this.stopHeartbeat();
          this.ws = null;
          if (!this.destroyed) {
            this.scheduleReconnect();
          }
        }
      };

      ws.onerror = () => {
        // Close handler manages reconnect cleanly
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      if (performance.now() - this.lastRecvAt > 18_000) {
        // Stale connection detected; force clean reconnect
        try {
          this.ws.close();
        } catch {
          // Ignore
        }
        return;
      }
      this.rawSend({ type: 'ping', t: performance.now() });
    }, 4500);
  }

  private stopHeartbeat(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed || this.reconnectTimer !== null) return;
    this.reconnectAttempt += 1;
    this.updateStatus(this.reconnectAttempt >= 4 ? 'offline' : 'reconnecting');
    const delay = Math.min(6000, 500 * Math.pow(1.45, this.reconnectAttempt - 1));
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  private rawSend(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (msg.type !== 'player_input' && msg.type !== 'ping') {
      // Queue critical commands cleanly without duplicates
      if (
        (msg.type === 'create_room' || msg.type === 'join_room' || msg.type === 'list_rooms') &&
        this.pendingQueue.some((m) => m.type === msg.type)
      ) {
        this.pendingQueue = this.pendingQueue.filter((m) => m.type !== msg.type);
      }
      if (this.pendingQueue.length < 8) {
        this.pendingQueue.push(msg);
      }
    }
  }

  public sendInput(input: PlayerInput): number {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return 0;
    this.inputSeq += 1;
    this.ws.send(
      JSON.stringify({
        type: 'player_input',
        input,
        seq: this.inputSeq,
      } satisfies ClientMessage),
    );
    return this.inputSeq;
  }

  public createRoom(
    name: string,
    ghostConfig?: GhostConfig,
    mapId?: MapId,
    devModeEnabled?: boolean,
    matchDuration?: number,
  ): void {
    this.playerName = name;
    this.send({ type: 'create_room', name, ghostConfig, mapId, devModeEnabled, matchDuration });
  }

  public joinRoom(code: string, name: string): void {
    this.playerName = name;
    this.send({ type: 'join_room', code, name });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public requestRoomList(): void {
    this.send({ type: 'list_rooms' });
  }

  public updateConfig(
    ghostConfig: GhostConfig,
    mapId?: MapId,
    devModeEnabled?: boolean,
    matchDuration?: number,
  ): void {
    this.send({ type: 'update_config', ghostConfig, mapId, devModeEnabled, matchDuration });
  }

  public updateName(name: string): void {
    this.playerName = name;
    this.send({ type: 'update_name', name });
  }

  public syncIdentity(uid: string, name: string): void {
    this.playerUid = uid;
    this.playerName = name;
    this.send({ type: 'sync_identity', uid, name });
  }

  public queryFriends(uids: string[]): void {
    this.send({ type: 'query_friends', uids });
  }

  public addFriend(targetUid: string): void {
    this.send({ type: 'add_friend', targetUid });
  }

  public inviteFriend(targetUid: string, roomCode: string): void {
    this.send({ type: 'invite_friend', targetUid, roomCode });
  }

  public lookupUid(targetUid: string): void {
    this.send({ type: 'lookup_uid', targetUid });
  }

  public sendFriendRequest(targetUid: string): void {
    this.send({ type: 'send_friend_request', targetUid });
  }

  public respondFriendRequest(requestId: string, accept: boolean): void {
    this.send({ type: 'respond_friend_request', requestId, accept });
  }

  public requestChatHistory(targetUid: string): void {
    this.send({ type: 'request_chat_history', targetUid });
  }

  public sendChatMessage(targetUid: string, text: string): void {
    this.send({ type: 'send_chat_message', targetUid, text });
  }

  public setRole(role: PlayerRole): void {
    this.send({ type: 'set_role', role });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public restartMatch(): void {
    this.send({ type: 'restart_match' });
  }

  public useItem(slotIndex: number): void {
    this.send({ type: 'use_item', slotIndex });
  }

  public dropItem(slotIndex: number): void {
    this.send({ type: 'drop_item', slotIndex });
  }

  public interact(): void {
    this.send({ type: 'interact' });
  }

  public photographGhost(): void {
    this.send({ type: 'photograph_ghost' });
  }

  public sendDevCommand(command: DevCommand): void {
    this.send({ type: 'dev_command', command });
  }

  public dispose(): void {
    this.destroyed = true;
    this.clearWatchdog();
    this.stopHeartbeat();
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onBrowserOnline);
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
