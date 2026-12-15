import type { SyncConfig, TripState } from '../types/trip';
import { createInitialTripState, DATA_VERSION } from '../data/cotswolds2027Seed';

const STATE_KEY = 'cotswolds_2027_state_v1';
const SYNC_KEY = 'cotswolds_2027_sync_v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Non-destructively merges newly added seed days & reservations (e.g., Day 15 London Day-Trip)
 * into existing saved state while preserving all user edits, checkoffs, codes, and custom items.
 */
export function migrateTripState(state: TripState): TripState {
  const seed = createInitialTripState();
  const existingDayDates = new Set(state.days.map((d) => d.date));
  const missingDays = seed.days.filter((d) => !existingDayDates.has(d.date));

  const existingResIds = new Set(state.reservations.map((r) => r.id));
  const missingReservations = seed.reservations.filter((r) => !existingResIds.has(r.id));

  if (
    missingDays.length === 0 &&
    missingReservations.length === 0 &&
    (state.version || 1) >= DATA_VERSION
  ) {
    return state;
  }

  return {
    ...state,
    version: DATA_VERSION,
    days: [...state.days, ...missingDays].sort((a, b) => a.dayNumber - b.dayNumber),
    reservations: [...state.reservations, ...missingReservations],
  };
}

export function loadTripState(): TripState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TripState>;
      const fallback = createInitialTripState();
      if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
        const merged: TripState = {
          ...fallback,
          ...parsed,
          villa: { ...fallback.villa, ...(parsed.villa || {}) },
          flights: Array.isArray(parsed.flights) ? parsed.flights : fallback.flights,
          carRentals: Array.isArray(parsed.carRentals) ? parsed.carRentals : fallback.carRentals,
          reservations: Array.isArray(parsed.reservations) ? parsed.reservations : fallback.reservations,
          days: parsed.days,
        };
        const migrated = migrateTripState(merged);
        if (migrated !== merged) {
          saveTripState(migrated);
        }
        return migrated;
      }
    }
  } catch {
    // Fall back to fresh seed
  }
  const initial = createInitialTripState();
  saveTripState(initial);
  return initial;
}

export function saveTripState(state: TripState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SyncConfig>;
      return {
        syncUrl: typeof parsed.syncUrl === 'string' ? parsed.syncUrl : '',
        syncPasscode: typeof parsed.syncPasscode === 'string' ? parsed.syncPasscode : '',
        lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : '',
      };
    }
  } catch {
    // ignore
  }
  return { syncUrl: '', syncPasscode: '', lastSyncedAt: '' };
}

export function saveSyncConfig(config: SyncConfig): void {
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export function buildMagicSyncLink(syncUrl: string, syncPasscode: string): string {
  const payload = JSON.stringify({ u: syncUrl.trim(), p: syncPasscode.trim() });
  const encoded = btoa(unescape(encodeURIComponent(payload)));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#sync=${encoded}`;
}

export function parseMagicSyncHash(): { syncUrl: string; syncPasscode: string } | null {
  const hash = window.location.hash || '';
  if (!hash.startsWith('#sync=')) return null;
  try {
    const raw = decodeURIComponent(escape(atob(hash.slice(6))));
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.u === 'string' && parsed.u.startsWith('https://')) {
      return {
        syncUrl: parsed.u,
        syncPasscode: typeof parsed.p === 'string' ? parsed.p : '',
      };
    }
  } catch {
    return null;
  }
  return null;
}
