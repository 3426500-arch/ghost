export type GhostType = 'A' | 'B' | 'C';

export type GhostBehaviorState =
  | 'listening'
  | 'chasing'
  | 'wandering'
  | 'phase_wander'
  | 'berserk'
  | 'cooldown'
  | 'stunned';

export type ItemType = 'speed' | 'stealth' | 'flash' | 'decoy';

export type ObstacleKind =
  | 'ruin_wall'
  | 'pillar'
  | 'hedge'
  | 'crates'
  | 'shrine'
  | 'arch_pillar'
  | 'bell_tower_pillar';

export interface Obstacle {
  id: string;
  x: number;
  z: number;
  w: number; // width along X
  d: number; // depth along Z
  h: number; // height along Y
  kind: ObstacleKind;
  variant: number;
}

export interface GhostConfig {
  countA: number;
  countB: number;
  countC: number;
}

export interface PlayerInput {
  moveForward: number; // -1..1
  moveRight: number;   // -1..1
  yaw: number;         // radians
  pitch: number;       // radians
  sprint: boolean;
  crouch: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  colorIndex: number;
  x: number;
  z: number;
  yaw: number;
  pitch: number;
  lives: number;
  maxLives: number;
  alive: boolean;
  connected: boolean;
  stamina: number;          // 0..100
  isMoving: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  makingNoise: boolean;     // true when moving & not crouching & not stealthed
  speedBoostTimer: number;  // seconds
  stealthTimer: number;     // seconds
  respawnInvulnTimer: number; // seconds
  inventory: ItemType[];    // max 3 items
  itemsUsed: number;
  timesCaught: number;
}

export interface GhostState {
  id: string;
  type: GhostType;
  x: number;
  z: number;
  yaw: number;
  state: GhostBehaviorState;
  targetId: string | null;
  // Shared cooldown/stun
  catchCooldown: number;    // 5.0s after catching a player
  stunTimer: number;        // stunned by flash ward
  // Ghost A specific
  scanTimer: number;        // 5.0s nearest-moving-player detection cycle
  // Ghost B specific
  lostSightTimer: number;   // 3.0s out-of-sight before giving up chase
  lastKnownX: number;
  lastKnownZ: number;
  // Ghost C specific
  berserk: boolean;
  berserkTimer: number;     // duration of current berserk frenzy
  decisionTimer: number;    // 10.0s wander point & berserk roll cycle
  // Navigation waypoint
  waypointX: number;
  waypointZ: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
}

export interface MapItem {
  id: string;
  type: ItemType;
  x: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

export interface DecoyBell {
  id: string;
  x: number;
  z: number;
  remaining: number;
  ownerId: string;
}

export type SimEventKind =
  | 'caught'
  | 'eliminated'
  | 'pickup'
  | 'item_used'
  | 'ghost_c_berserk'
  | 'ghost_c_calm'
  | 'ghost_stunned'
  | 'match_end';

export interface SimEvent {
  kind: SimEventKind;
  playerId?: string;
  playerName?: string;
  ghostId?: string;
  ghostType?: GhostType;
  itemType?: ItemType;
  x?: number;
  z?: number;
  livesRemaining?: number;
  outcome?: 'victory' | 'defeat';
  timestamp: number;
}

export type MatchPhase = 'lobby' | 'playing' | 'victory' | 'defeat';

export interface GameMatchState {
  seed: number;
  arenaHalf: number;
  phase: MatchPhase;
  matchDuration: number; // 300s
  timeRemaining: number;
  elapsed: number;
  ghostConfig: GhostConfig;
  obstacles: Obstacle[];
  players: PlayerState[];
  ghosts: GhostState[];
  items: MapItem[];
  decoys: DecoyBell[];
}

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: MatchPhase;
  ghostConfig: GhostConfig;
}

export interface LobbyMember {
  id: string;
  name: string;
  colorIndex: number;
  isHost: boolean;
  connected: boolean;
}

export interface RoomInfo {
  code: string;
  hostId: string;
  maxPlayers: number;
  phase: MatchPhase;
  ghostConfig: GhostConfig;
  seed: number;
  members: LobbyMember[];
}

// Network Messages
export type ClientMessage =
  | { type: 'hello'; sessionToken: string; name: string }
  | { type: 'list_rooms' }
  | { type: 'create_room'; name: string; ghostConfig?: GhostConfig }
  | { type: 'join_room'; code: string; name: string }
  | { type: 'leave_room' }
  | { type: 'update_config'; ghostConfig: GhostConfig }
  | { type: 'start_match' }
  | { type: 'restart_match' }
  | { type: 'player_input'; input: PlayerInput; seq: number; clientX?: number; clientZ?: number }
  | { type: 'use_item'; slotIndex: number }
  | { type: 'ping'; t: number };

export type ServerMessage =
  | { type: 'welcome'; playerId: string; sessionToken: string }
  | { type: 'room_list'; rooms: RoomSummary[] }
  | { type: 'room_joined'; room: RoomInfo; playerId: string }
  | { type: 'room_updated'; room: RoomInfo }
  | { type: 'room_left' }
  | { type: 'match_started'; state: GameMatchState }
  | {
      type: 'state_snapshot';
      timeRemaining: number;
      elapsed: number;
      phase: MatchPhase;
      players: PlayerState[];
      ghosts: GhostState[];
      items: MapItem[];
      decoys: DecoyBell[];
      events: SimEvent[];
    }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number; serverTime: number };
