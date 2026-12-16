export type GhostType = 'A' | 'B' | 'C';

export type GhostBehaviorState =
  | 'listening'
  | 'chasing'
  | 'wandering'
  | 'phase_wander'
  | 'berserk'
  | 'cooldown'
  | 'stunned';

export type ItemType =
  | 'speed'
  | 'stealth'
  | 'flash'
  | 'decoy'
  | 'curse_bell'
  | 'swap_talisman'
  | 'snare_trap'
  | 'mist_bomb';

export type ObstacleKind =
  | 'ruin_wall'
  | 'pillar'
  | 'hedge'
  | 'crates'
  | 'shrine'
  | 'arch_pillar'
  | 'bell_tower_pillar'
  | 'statue'
  | 'well'
  | 'gravestone_cluster';

export type InteractableKind = 'barricade' | 'brazier' | 'ward_gong';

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

export interface InteractableProp {
  id: string;
  kind: InteractableKind;
  x: number;
  z: number;
  w: number;
  d: number;
  yaw: number;
  activeTimer: number;   // > 0 while active (gate closed / brazier burning / gong ringing)
  cooldownTimer: number; // > 0 until reusable
  stunCharges: number;   // brazier sear stun charges remaining in current burn
}

export interface InteractableStateSync {
  id: string;
  activeTimer: number;
  cooldownTimer: number;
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
  cursedTimer: number;      // seconds: forced noise & reveals to ghosts
  slowTimer: number;        // seconds: trapped (-55% speed, no sprint)
  blindTimer: number;       // seconds: blinded by miasma mist
  inventory: ItemType[];    // max 3 items
  itemsUsed: number;
  timesCaught: number;
  sabotagedCount: number;
  lastInputSeq: number;     // last processed client input seq for reconciliation
  teleportSeq: number;      // incremented on server-initiated respawn/swap teleports
}

export interface GhostState {
  id: string;
  type: GhostType;
  x: number;
  z: number;
  yaw: number;
  state: GhostBehaviorState;
  targetId: string | null;
  // Shared cooldown/stun/slow
  catchCooldown: number;    // 5.0s after catching a player
  stunTimer: number;        // stunned by flash ward / trap / gong
  slowTimer: number;        // slowed by terrain props (oil brazier / gong)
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

export interface TrapHazard {
  id: string;
  x: number;
  z: number;
  ownerId: string;
  remaining: number;
  armDelay: number;
}

export interface MistCloud {
  id: string;
  x: number;
  z: number;
  ownerId: string;
  radius: number;
  remaining: number;
}

export type SimEventKind =
  | 'caught'
  | 'eliminated'
  | 'pickup'
  | 'item_used'
  | 'item_dropped'
  | 'prop_activated'
  | 'ghost_c_berserk'
  | 'ghost_c_calm'
  | 'ghost_stunned'
  | 'sabotage_curse'
  | 'sabotage_swap'
  | 'trap_triggered'
  | 'mist_blinded'
  | 'match_end';

export interface SimEvent {
  kind: SimEventKind;
  playerId?: string;
  playerName?: string;
  targetPlayerId?: string;
  targetPlayerName?: string;
  ghostId?: string;
  ghostType?: GhostType;
  itemType?: ItemType;
  propKind?: InteractableKind;
  x?: number;
  z?: number;
  fromX?: number;
  fromZ?: number;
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
  interactables: InteractableProp[];
  players: PlayerState[];
  ghosts: GhostState[];
  items: MapItem[];
  decoys: DecoyBell[];
  traps: TrapHazard[];
  mistClouds: MistCloud[];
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
  | { type: 'player_input'; input: PlayerInput; seq: number }
  | { type: 'use_item'; slotIndex: number }
  | { type: 'drop_item'; slotIndex: number }
  | { type: 'interact' }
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
      traps: TrapHazard[];
      mistClouds: MistCloud[];
      interactableStates: InteractableStateSync[];
      events: SimEvent[];
    }
  | { type: 'error'; message: string }
  | { type: 'pong'; t: number; serverTime: number };
