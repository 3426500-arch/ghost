export type MapId = 'factory' | 'ancient_village';

export interface MapMeta {
  id: MapId;
  name: string;
  subtitle: string;
  desc: string;
  tags: string[];
  isOutdoor: boolean;
  maxFlyY: number;
}

export const MAP_CATALOG: Record<MapId, MapMeta> = {
  factory: {
    id: 'factory',
    name: '廢棄工廠',
    subtitle: '雙層封閉倉儲',
    desc: '陰冷封閉的雙層工業廠房，鋼架天橋、八條斜坡與昏暗紅燈交錯。',
    tags: ['雙層立體', '室內封閉', '鋼架天橋'],
    isOutdoor: false,
    maxFlyY: 10.2,
  },
  ancient_village: {
    id: 'ancient_village',
    name: '荒村古宅',
    subtitle: '超大型破敗古村 · 三層古樓',
    desc: '兩倍幅員的月夜破敗古村，遍布荒草古樹、亭台祠堂與可進入的三層陰宅大樓（三樓窗戶可直接跳出戶外）。',
    tags: ['兩倍超大圖', '三層可入古宅', '三樓跳窗逃生'],
    isOutdoor: true,
    maxFlyY: 42,
  },
};

export interface DevModeState {
  enabled: boolean;
  godMode: boolean;
  flyMode: boolean;
  unlimitedItems: boolean;
  superSpeed: boolean;
  freezeGhosts: boolean;
}

export const DEFAULT_DEV_MODE: DevModeState = {
  enabled: false,
  godMode: false,
  flyMode: false,
  unlimitedItems: false,
  superSpeed: false,
  freezeGhosts: false,
};

export type DevCommand =
  | {
      action: 'toggle_flag';
      flag: 'godMode' | 'flyMode' | 'unlimitedItems' | 'superSpeed' | 'freezeGhosts';
      value: boolean;
    }
  | {
      action: 'grant_item';
      itemType: ItemType;
    }
  | {
      action: 'grant_remnant';
    }
  | {
      action: 'full_restore';
    }
  | {
      action: 'teleport_center';
    };

export type GhostType = 'A' | 'B' | 'C' | 'P';

export type PlayerRole = 'human' | 'ghost_P';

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
  | 'gravestone_cluster'
  | 'village_house'
  | 'village_wall'
  | 'village_arch'
  | 'ancestral_hall'
  | 'bamboo_grove'
  | 'pavilion'
  | 'watchtower'
  | 'ancient_tree'
  | 'mansion_wall'
  | 'mansion_pillar'
  | 'mansion_screen'
  | 'factory_rail'
  | 'factory_support'
  | 'wall'
  | 'rail'
  | 'machine'
  | 'cage'
  | 'prop'
  | 'debris';

export type InteractableKind = 'barricade' | 'brazier' | 'ward_gong';

export interface ElevatedDeck {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  y: number; // floor surface elevation (e.g. 5.4m, 4.8m, 9.6m)
  label?: string;
}

export interface RampZone {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  axis: 'x' | 'z';
  dir: 1 | -1; // direction along axis that ascends from yLow -> yHigh
  yLow: number;
  yHigh: number;
  minX?: number;
  maxX?: number;
  minZ?: number;
  maxZ?: number;
  yAtMinZ?: number;
  yAtMaxZ?: number;
}

export interface Obstacle {
  id: string;
  x: number;
  z: number;
  w: number; // width along X
  d: number; // depth along Z
  h: number; // height along Y
  kind: ObstacleKind;
  variant: number;
  floor?: 0 | 1 | 2; // 0 = 1F (default), 1 = 2F, 2 = 3F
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
  floor?: 0 | 1 | 2;
}

export interface InteractableStateSync {
  id: string;
  activeTimer: number;
  cooldownTimer: number;
}

export interface MaliceBreach {
  id: string;
  x: number;
  y: number;
  z: number;
  floor: 0 | 1 | 2;
  sealed: boolean;
  sealedBy?: string | null;
  sealedByName?: string | null;
  fragmentIndex: number;
}

export interface DroppedRemnant {
  id: string;
  x: number;
  y: number;
  z: number;
  amount: number;
  droppedByName: string;
}

export interface EscapeRift {
  active: boolean;
  x: number;
  y: number;
  z: number;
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
  /** Normal-mode Space hop (useful for leaping out 3F windows & obstacles) */
  jump?: boolean;
  /** Developer flight vertical axis: +1 ascend, -1 descend, 0 hover */
  flyAxis?: number;
}

export interface PlayerState {
  id: string;
  name: string;
  colorIndex: number;
  x: number;
  y?: number; // elevation in meters (0 = 1F, 4.8/5.4 = 2F, 9.6 = 3F)
  vy?: number; // vertical velocity in m/s for jumping & falling out of 3F windows
  z: number;
  yaw: number;
  pitch: number;
  lives: number;
  maxLives: number;
  alive: boolean;
  connected: boolean;
  stamina: number;          // 0..100
  staminaExhausted?: boolean; // true after stamina hits 0; requires 2s stationary before recovering
  staminaIdleTimer?: number;  // consecutive seconds stopped while exhausted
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
  remnants: number;         // 「殘念」 captured by photographing ghosts; used to seal Malice Breaches
  photoCooldown: number;    // seconds before next camera shutter shot
  photosTaken: number;      // total successful ghost photographs taken
  breachesSealed: number;   // total Malice Breaches sealed by this investigator
  itemsUsed: number;
  itemsPicked: number;
  itemUsageBreakdown: Partial<Record<ItemType, number>>;
  survivalTime: number;
  chasedTime: number;
  propsActivated: number;
  distanceTraveled: number;
  timesCaught: number;
  sabotagedCount: number;
  lastInputSeq: number;     // last processed client input seq for reconciliation
  teleportSeq: number;      // incremented on server-initiated respawn/swap teleports
  /** Developer mode active flags synced to client & HUD */
  devGodMode?: boolean;
  devFlyMode?: boolean;
  devUnlimitedItems?: boolean;
  devSuperSpeed?: boolean;
}

export interface GhostState {
  id: string;
  type: GhostType;
  x: number;
  y?: number; // ground height elevation in meters
  vy?: number; // vertical velocity in m/s for realistic gravity falling
  z: number;
  yaw: number;
  state: GhostBehaviorState;
  targetId: string | null;
  // Shared cooldown/stun/slow
  catchCooldown: number;    // 5.0s after catching a player
  stunTimer: number;        // stunned by flash ward / trap / gong
  slowTimer: number;        // slowed by terrain props (oil brazier / gong)
  // Remnant photography state (each ghost can only be photographed ONCE per match)
  photographed: boolean;
  photographedBy?: string | null;
  // Ghost A specific
  scanTimer: number;        // 5.0s nearest-moving-player detection cycle
  // Ghost B specific
  lostSightTimer: number;   // 3.0s out-of-sight before giving up chase
  lastKnownX: number;
  lastKnownY?: number;
  lastKnownZ: number;
  // Ghost C specific
  berserk: boolean;
  berserkTimer: number;     // duration of current berserk frenzy
  decisionTimer: number;    // 10.0s wander point & berserk roll cycle
  // Navigation waypoint
  waypointX: number;
  waypointY?: number;
  waypointZ: number;
  stuckTimer: number;
  lastCheckX: number;
  lastCheckZ: number;
  // Optional human player controller (multiplayer ghost role)
  controllerId?: string | null;
  controllerName?: string | null;
  pitch?: number;
  lastInputSeq?: number;
  teleportSeq?: number;
  abilityCooldown?: number;
  caughtCount?: number;
  huntingTime?: number;
  distanceTraveled?: number;
}

export interface MapItem {
  id: string;
  type: ItemType;
  x: number;
  y?: number;
  z: number;
  active: boolean;
  respawnTimer: number;
}

export interface DecoyBell {
  id: string;
  x: number;
  y?: number;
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
  | 'ghost_photographed'
  | 'photo_failed'
  | 'breach_sealed'
  | 'remnant_dropped'
  | 'remnant_picked'
  | 'escape_rift_opened'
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
  breachId?: string;
  fragmentIndex?: number;
  sealedCount?: number;
  totalBreaches?: number;
  remnantAmount?: number;
  reason?: string;
  x?: number;
  y?: number;
  z?: number;
  fromX?: number;
  fromZ?: number;
  livesRemaining?: number;
  outcome?: 'victory' | 'defeat';
  defeatReason?: 'timeout' | 'eliminated';
  timestamp: number;
}

export type MatchPhase = 'lobby' | 'playing' | 'victory' | 'defeat';

export interface GameMatchState {
  seed: number;
  mapId: MapId;
  arenaHalf: number;
  phase: MatchPhase;
  matchDuration: number; // 300s
  timeRemaining: number;
  elapsed: number;
  ghostConfig: GhostConfig;
  devModeEnabled?: boolean;
  devFreezeGhosts?: boolean;
  obstacles: Obstacle[];
  interactables: InteractableProp[];
  maliceBreaches: MaliceBreach[];
  droppedRemnants: DroppedRemnant[];
  escapeRift: EscapeRift;
  maliceAmp: number; // >= 1.0, scales ghost power over time while breaches remain unsealed
  storyAct: 1 | 2 | 3 | 4;
  players: PlayerState[];
  ghosts: GhostState[];
  items: MapItem[];
  decoys: DecoyBell[];
  traps: TrapHazard[];
  mistClouds: MistCloud[];
  isSolo?: boolean;
}

export interface RoomSummary {
  code: string;
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  phase: MatchPhase;
  mapId: MapId;
  matchDuration?: number;
  ghostConfig: GhostConfig;
}

export interface LobbyMember {
  id: string;
  name: string;
  colorIndex: number;
  role: PlayerRole;
  isHost: boolean;
  connected: boolean;
}

export interface RoomInfo {
  code: string;
  hostId: string;
  maxPlayers: number;
  phase: MatchPhase;
  mapId: MapId;
  matchDuration: number;
  devModeEnabled: boolean;
  ghostConfig: GhostConfig;
  seed: number;
  members: LobbyMember[];
}

export type FriendPresenceStatus = 'online' | 'lobby' | 'playing' | 'offline';

export interface FriendEntry {
  uid: string;
  name: string;
  addedAt: number;
}

export interface FriendStatusInfo {
  uid: string;
  name: string;
  status: FriendPresenceStatus;
  roomCode?: string;
}

export interface RoomInvitePayload {
  fromUid: string;
  fromName: string;
  roomCode: string;
  playerCount: number;
  maxPlayers: number;
}

export interface WsLookupUserResult {
  uid: string;
  name: string;
  status: FriendPresenceStatus;
  found: boolean;
}

export interface WsFriendRequestItem {
  requestId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  toName: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: number;
}

export interface WsChatMessage {
  id: string;
  pairId: string;
  fromUid: string;
  fromName: string;
  toUid: string;
  text: string;
  createdAt: number;
}

// Network Messages
export type ClientMessage =
  | { type: 'hello'; sessionToken: string; name: string; uid?: string }
  | { type: 'sync_identity'; uid: string; name: string }
  | { type: 'update_name'; name: string }
  | { type: 'query_friends'; uids: string[] }
  | { type: 'add_friend'; targetUid: string }
  | { type: 'invite_friend'; targetUid: string; roomCode: string }
  | { type: 'lookup_uid'; targetUid: string }
  | { type: 'send_friend_request'; targetUid: string }
  | { type: 'respond_friend_request'; requestId: string; accept: boolean }
  | { type: 'request_chat_history'; targetUid: string }
  | { type: 'send_chat_message'; targetUid: string; text: string }
  | { type: 'list_rooms' }
  | {
      type: 'create_room';
      name: string;
      ghostConfig?: GhostConfig;
      mapId?: MapId;
      devModeEnabled?: boolean;
      matchDuration?: number;
    }
  | { type: 'join_room'; code: string; name: string }
  | { type: 'leave_room' }
  | {
      type: 'update_config';
      ghostConfig: GhostConfig;
      mapId?: MapId;
      devModeEnabled?: boolean;
      matchDuration?: number;
    }
  | { type: 'set_role'; role: PlayerRole }
  | { type: 'start_match' }
  | { type: 'restart_match' }
  | { type: 'player_input'; input: PlayerInput; seq: number }
  | { type: 'use_item'; slotIndex: number }
  | { type: 'drop_item'; slotIndex: number }
  | { type: 'interact' }
  | { type: 'photograph_ghost' }
  | { type: 'dev_command'; command: DevCommand }
  | { type: 'ping'; t: number };

export type ServerMessage =
  | { type: 'welcome'; playerId: string; sessionToken: string; uid: string }
  | { type: 'friend_added'; friend: FriendStatusInfo }
  | { type: 'friends_status'; friends: FriendStatusInfo[] }
  | { type: 'friend_notice'; fromUid: string; fromName: string }
  | { type: 'lookup_uid_result'; result: WsLookupUserResult }
  | { type: 'friend_request_incoming'; request: WsFriendRequestItem }
  | { type: 'friend_request_sent'; request: WsFriendRequestItem }
  | { type: 'friend_request_resolved'; request: WsFriendRequestItem; friend?: FriendStatusInfo }
  | { type: 'chat_history'; targetUid: string; pairId: string; messages: WsChatMessage[] }
  | { type: 'chat_message_received'; message: WsChatMessage }
  | { type: 'room_invite'; invite: RoomInvitePayload }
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
      devFreezeGhosts?: boolean;
      maliceAmp?: number;
      storyAct?: 1 | 2 | 3 | 4;
      maliceBreaches?: MaliceBreach[];
      droppedRemnants?: DroppedRemnant[];
      escapeRift?: EscapeRift;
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
