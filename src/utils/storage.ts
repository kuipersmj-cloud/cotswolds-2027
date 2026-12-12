import type { SyncConfig, TripState } from '../types/trip';
import { createInitialTripState } from '../data/cotswolds2027Seed';

const STATE_KEY = 'cotswolds_2027_state_v1';
const SYNC_KEY = 'cotswolds_2027_sync_v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadTripState(): TripState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TripState>;
      const fallback = createInitialTripState();
      if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
        return {
          ...fallback,
          ...parsed,
          villa: { ...fallback.villa, ...(parsed.villa || {}) },
          flights: Array.isArray(parsed.flights) ? parsed.flights : fallback.flights,
          carRentals: Array.isArray(parsed.carRentals) ? parsed.carRentals : fallback.carRentals,
          reservations: Array.isArray(parsed.reservations) ? parsed.reservations : fallback.reservations,
          days: parsed.days,
        };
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
