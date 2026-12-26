import type { MapId } from '../shared/types';

export interface LocalMatchRecord {
  id: string;
  mapId: MapId;
  mode: 'solo' | 'multi';
  role: 'human' | 'ghost_P';
  outcome: 'victory' | 'defeat';
  iWon: boolean;
  elapsed: number;
  survivalTime: number;
  chasedTime: number;
  itemsUsed: number;
  itemsPicked: number;
  photosTaken: number;
  breachesSealed: number;
  totalBreaches: number;
  timesCaught: number;
  propsActivated: number;
  distanceTraveled: number;
  ghostCaptures: number;
  createdAtMs: number;
}

export interface LocalCareerStats {
  matchesPlayed: number;
  wins: number;
  losses: number;
  totalSurvivalTime: number;
  totalChasedTime: number;
  totalItemsUsed: number;
  totalPhotosTaken: number;
  totalBreachesSealed: number;
  totalTimesCaught: number;
  totalGhostCaptures: number;
  totalDistanceTraveled: number;
}

const MATCH_HISTORY_KEY = 'xunji_local_matches_v1';
const MAX_LOCAL_MATCHES = 30;

export function loadLocalMatchHistory(): LocalMatchRecord[] {
  try {
    const raw = localStorage.getItem(MATCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is LocalMatchRecord =>
          Boolean(m) &&
          typeof m.id === 'string' &&
          typeof m.createdAtMs === 'number' &&
          typeof m.iWon === 'boolean',
      )
      .slice(0, MAX_LOCAL_MATCHES);
  } catch {
    return [];
  }
}

export function saveLocalMatchRecord(
  record: Omit<LocalMatchRecord, 'id' | 'createdAtMs'>,
): LocalMatchRecord[] {
  const entry: LocalMatchRecord = {
    ...record,
    id: `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    createdAtMs: Date.now(),
  };
  const next = [entry, ...loadLocalMatchHistory()].slice(0, MAX_LOCAL_MATCHES);
  try {
    localStorage.setItem(MATCH_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/denial errors
  }
  return next;
}

export function clearLocalMatchHistory(): LocalMatchRecord[] {
  try {
    localStorage.removeItem(MATCH_HISTORY_KEY);
  } catch {
    // Ignore storage denial
  }
  return [];
}

export function computeCareerStats(records: LocalMatchRecord[]): LocalCareerStats {
  const stats: LocalCareerStats = {
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    totalSurvivalTime: 0,
    totalChasedTime: 0,
    totalItemsUsed: 0,
    totalPhotosTaken: 0,
    totalBreachesSealed: 0,
    totalTimesCaught: 0,
    totalGhostCaptures: 0,
    totalDistanceTraveled: 0,
  };
  for (const r of records) {
    stats.matchesPlayed += 1;
    if (r.iWon) stats.wins += 1;
    else stats.losses += 1;
    stats.totalSurvivalTime += r.survivalTime || 0;
    stats.totalChasedTime += r.chasedTime || 0;
    stats.totalItemsUsed += r.itemsUsed || 0;
    stats.totalPhotosTaken += r.photosTaken || 0;
    stats.totalBreachesSealed += r.breachesSealed || 0;
    stats.totalTimesCaught += r.timesCaught || 0;
    stats.totalGhostCaptures += r.ghostCaptures || 0;
    stats.totalDistanceTraveled += r.distanceTraveled || 0;
  }
  return stats;
}
