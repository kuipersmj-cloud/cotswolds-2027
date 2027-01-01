import type { SyncConfig, TripState } from '../types/trip';
import { createInitialTripState, DATA_VERSION } from '../data/cotswolds2027Seed';

const STATE_KEY = 'cotswolds_2027_state_v1';
const SYNC_KEY = 'cotswolds_2027_sync_v1';

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const OLD_DEFAULT_NOTES = {
  res_royal_oak:
    'Open Thu–Sat lunch. 1 Michelin Star — wild game & organic produce beside a roaring fire.',
  res_potting_shed:
    'Country pub with wood-burning stoves & modern British cooking before heading to Cheltenham.',
  res_hampton_court: 'Indoor State Apartments, Great Hall & Tudor Kitchens.',
} as const;

/**
 * Non-destructively migrates saved trip state to the latest DATA_VERSION:
 * - Preserves 100% of user edits: reservation done flags, confirmation codes, custom notes,
 *   custom reservations, villa codes, flights, car rentals, stop checkmarks, and custom stops.
 * - v1 -> v2: appends Day 15 (London Day-Trip) and its 3 reservations if missing.
 * - v2 -> v3: applies Mar 6 (Hampton Court 10 AM), Mar 11 & Mar 13 swap, and Potting Shed phone update.
 */
export function migrateTripState(state: TripState): TripState {
  const currentVersion = state.version || 1;
  const seed = createInitialTripState();

  const existingDayDates = new Set(state.days.map((d) => d.date));
  const missingDays = seed.days.filter((d) => !existingDayDates.has(d.date));

  const existingResIds = new Set(state.reservations.map((r) => r.id));
  const missingReservations = seed.reservations.filter((r) => !existingResIds.has(r.id));

  if (
    missingDays.length === 0 &&
    missingReservations.length === 0 &&
    currentVersion >= DATA_VERSION
  ) {
    return state;
  }

  let nextDays = [...state.days, ...missingDays].sort((a, b) => a.dayNumber - b.dayNumber);
  let nextReservations = [...state.reservations, ...missingReservations];

  // v2 -> v3 surgical doc sync: Day 1 (Mar 6) + Day 6 (Mar 11) <-> Day 8 (Mar 13) swap
  if (currentVersion < 3) {
    const seedResById = new Map(seed.reservations.map((r) => [r.id, r]));

    nextReservations = nextReservations.map((res) => {
      if (res.id === 'res_royal_oak') {
        const seedRes = seedResById.get('res_royal_oak')!;
        const isOldDate = res.tripDate === '2027-03-11' || /Mar 11/i.test(res.dateDisplay);
        return {
          ...res,
          tripDate: isOldDate ? seedRes.tripDate : res.tripDate,
          dateDisplay: isOldDate ? seedRes.dateDisplay : res.dateDisplay,
          notes: res.notes === OLD_DEFAULT_NOTES.res_royal_oak ? seedRes.notes : res.notes,
        };
      }
      if (res.id === 'res_potting_shed') {
        const seedRes = seedResById.get('res_potting_shed')!;
        const isOldDate = res.tripDate === '2027-03-13' || /Mar 13/i.test(res.dateDisplay);
        const isOldPhone = !res.phone || res.phone.replace(/\s+/g, '') === '+441666822211';
        return {
          ...res,
          tripDate: isOldDate ? seedRes.tripDate : res.tripDate,
          dateDisplay: isOldDate ? seedRes.dateDisplay : res.dateDisplay,
          phone: isOldPhone ? seedRes.phone : res.phone,
          notes: res.notes === OLD_DEFAULT_NOTES.res_potting_shed ? seedRes.notes : res.notes,
        };
      }
      if (res.id === 'res_hampton_court') {
        const seedRes = seedResById.get('res_hampton_court')!;
        const isOldTime = res.dateDisplay === 'Sat, Mar 6, 2027 at 2:30 PM';
        return {
          ...res,
          dateDisplay: isOldTime ? seedRes.dateDisplay : res.dateDisplay,
          notes: res.notes === OLD_DEFAULT_NOTES.res_hampton_court ? seedRes.notes : res.notes,
        };
      }
      return res;
    });

    // Preserve any completed checkmarks & userNotes on stops that moved or changed IDs
    const savedStopMetaByKey = new Map<string, { completed?: boolean; userNotes?: string }>();
    for (const day of nextDays) {
      for (const stop of day.stops) {
        if (stop.completed || stop.userNotes) {
          const meta = { completed: stop.completed, userNotes: stop.userNotes };
          savedStopMetaByKey.set(`id:${stop.id}`, meta);
          if (stop.reservationId) {
            savedStopMetaByKey.set(`res:${stop.reservationId}`, meta);
          }
          savedStopMetaByKey.set(`title:${stop.title.trim().toLowerCase()}`, meta);
        }
      }
    }

    const updatedDates = new Set(['2027-03-06', '2027-03-11', '2027-03-13']);
    const seedDayByDate = new Map(seed.days.map((d) => [d.date, d]));

    nextDays = nextDays.map((existingDay) => {
      if (!updatedDates.has(existingDay.date)) return existingDay;
      const seedDay = seedDayByDate.get(existingDay.date);
      if (!seedDay) return existingDay;

      const customStops = existingDay.stops.filter((s) => s.isCustom);
      const hydratedSeedStops = seedDay.stops.map((s) => {
        const carried =
          savedStopMetaByKey.get(`id:${s.id}`) ||
          (s.reservationId ? savedStopMetaByKey.get(`res:${s.reservationId}`) : undefined) ||
          savedStopMetaByKey.get(`title:${s.title.trim().toLowerCase()}`);
        if (!carried) return s;
        return {
          ...s,
          ...(carried.completed !== undefined ? { completed: carried.completed } : {}),
          ...(carried.userNotes ? { userNotes: carried.userNotes } : {}),
        };
      });

      return {
        ...seedDay,
        stops: [...hydratedSeedStops, ...customStops],
      };
    });
  }

  // v3 -> v4 surgical hydration: attach Leave Base targets, inline Drive Legs, and Return Legs
  // without altering stop order, custom stops, reservations, flights, car rentals, or cottage codes.
  if (currentVersion < 4) {
    const seedDayByDate = new Map(seed.days.map((d) => [d.date, d]));
    const seedDriveByStopId = new Map<string, (typeof seed.days)[number]['stops'][number]['driveFromPrev']>();
    const seedDriveByResId = new Map<string, (typeof seed.days)[number]['stops'][number]['driveFromPrev']>();

    for (const d of seed.days) {
      for (const s of d.stops) {
        if (s.driveFromPrev) {
          seedDriveByStopId.set(s.id, s.driveFromPrev);
          if (s.reservationId) {
            seedDriveByResId.set(s.reservationId, s.driveFromPrev);
          }
        }
      }
    }

    nextDays = nextDays.map((existingDay) => {
      const seedDay = seedDayByDate.get(existingDay.date);
      if (!seedDay) return existingDay;
      return {
        ...existingDay,
        leaveBaseBy: existingDay.leaveBaseBy || seedDay.leaveBaseBy,
        driveSummary: seedDay.driveSummary,
        returnLeg: existingDay.returnLeg || seedDay.returnLeg,
        stops: existingDay.stops.map((s) => {
          if (s.driveFromPrev) return s;
          const driveLeg =
            seedDriveByStopId.get(s.id) ||
            (s.reservationId ? seedDriveByResId.get(s.reservationId) : undefined);
          return driveLeg ? { ...s, driveFromPrev: driveLeg } : s;
        }),
      };
    });
  }

  return {
    ...state,
    version: DATA_VERSION,
    days: nextDays,
    reservations: nextReservations,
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
