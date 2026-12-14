import type {
  ClientMessage,
  GhostConfig,
  PlayerInput,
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
  private playerName = '探險者';
  private reconnectAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private destroyed = false;
  private status: NetConnectionStatus = 'connecting';
  private rttMs = 0;
  private inputSeq = 0;
  private pendingQueue: ClientMessage[] = [];

  constructor(callbacks: NetClientCallbacks) {
    this.callbacks = callbacks;
    this.sessionToken = getOrCreateSessionToken();
  }

  public connect(initialName?: string): void {
    if (initialName) this.playerName = initialName;
    this.destroyed = false;
    this.openSocket();
  }

  public setPlayerName(name: string): void {
    this.playerName = name;
  }

  private updateStatus(status: NetConnectionStatus): void {
    this.status = status;
    this.callbacks.onStatusChange(status, this.rttMs);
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

      ws.onopen = () => {
        if (this.destroyed) {
          ws.close();
          return;
        }
        this.reconnectAttempt = 0;
        this.updateStatus('connected');
        this.rawSend({
          type: 'hello',
          sessionToken: this.sessionToken,
          name: this.playerName,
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
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage;
          if (msg.type === 'pong') {
            this.rttMs = Math.max(1, Math.round(performance.now() - msg.t));
            this.callbacks.onStatusChange(this.status, this.rttMs);
            return;
          }
          if (msg.type === 'welcome' && msg.sessionToken) {
            this.sessionToken = msg.sessionToken;
          }
          this.callbacks.onMessage(msg);
        } catch {
          // Ignore malformed payload
        }
      };

      ws.onclose = () => {
        this.stopHeartbeat();
        if (this.ws === ws) this.ws = null;
        if (!this.destroyed) {
          this.scheduleReconnect();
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
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.rawSend({ type: 'ping', t: performance.now() });
      }
    }, 5000);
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
    this.updateStatus('reconnecting');
    const delay = Math.min(8000, 600 * Math.pow(1.5, this.reconnectAttempt - 1));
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
      // Queue critical commands until socket connects
      if (this.pendingQueue.length < 8) {
        this.pendingQueue.push(msg);
      }
    }
  }

  public sendInput(input: PlayerInput): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.inputSeq += 1;
    this.ws.send(
      JSON.stringify({
        type: 'player_input',
        input,
        seq: this.inputSeq,
      } satisfies ClientMessage),
    );
  }

  public createRoom(name: string, ghostConfig?: GhostConfig): void {
    this.playerName = name;
    this.send({ type: 'create_room', name, ghostConfig });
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

  public updateConfig(ghostConfig: GhostConfig): void {
    this.send({ type: 'update_config', ghostConfig });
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

  public dispose(): void {
    this.destroyed = true;
    this.stopHeartbeat();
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
