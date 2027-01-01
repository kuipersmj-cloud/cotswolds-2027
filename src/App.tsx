import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckSquare,
  Cloud,
  Compass,
  Home,
  KeyRound,
  MapPin,
  Navigation,
  RefreshCw,
} from 'lucide-react';
import type {
  ActiveTab,
  CarRentalItem,
  DayStop,
  FlightLeg,
  Reservation,
  SyncConfig,
  SyncStatus,
  TripState,
  VillaAccess,
} from './types/trip';
import { createInitialTripState } from './data/cotswolds2027Seed';
import {
  loadSyncConfig,
  loadTripState,
  parseMagicSyncHash,
  saveSyncConfig,
  saveTripState,
} from './utils/storage';
import { pullStateFromCloud, pushStateToCloud, resolveNewestState } from './utils/sync';
import { formatDayHeading, googleMapsDirectionsUrl } from './utils/maps';
import { DailyPlanView } from './components/DailyPlanView';
import { ReservationsView } from './components/ReservationsView';
import { QuickReferenceView } from './components/QuickReferenceView';
import { SyncModal } from './components/SyncModal';

export function App() {
  const [tripState, setTripState] = useState<TripState>(() => loadTripState());
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => loadSyncConfig());
  const [activeTab, setActiveTab] = useState<ActiveTab>('daily');
  const [selectedDay, setSelectedDay] = useState<number>(() => {
    // Auto-select today's trip day if we are currently inside March 6-19, 2027!
    const todayIso = new Date().toISOString().slice(0, 10);
    const match = loadTripState().days.find((d) => d.date === todayIso);
    return match ? match.dayNumber : 1;
  });
  const [highlightedResId, setHighlightedResId] = useState<string | null>(null);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(() =>
    syncConfig.syncUrl ? 'synced' : 'local'
  );
  const [syncError, setSyncError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<number | null>(null);
  const pushTimer = useRef<number | null>(null);
  const stateRef = useRef(tripState);
  stateRef.current = tripState;

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    saveTripState(tripState);
  }, [tripState]);

  useEffect(() => {
    saveSyncConfig(syncConfig);
  }, [syncConfig]);

  const handleSyncNow = useCallback(
    async (overrideUrl?: string, overridePasscode?: string) => {
      const targetUrl = (overrideUrl ?? syncConfig.syncUrl).trim();
      const targetPass = (overridePasscode ?? syncConfig.syncPasscode).trim();
      if (!targetUrl) return;
      setSyncStatus('syncing');
      setSyncError('');
      try {
        const remote = await pullStateFromCloud(targetUrl, targetPass);
        const winner = resolveNewestState(stateRef.current, remote);
        const saved = await pushStateToCloud(targetUrl, targetPass, winner);
        setTripState(saved);
        const now = new Date().toISOString();
        setSyncConfig((prev) => ({
          ...prev,
          syncUrl: targetUrl,
          syncPasscode: targetPass,
          lastSyncedAt: now,
        }));
        setSyncStatus('synced');
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Cloud sync failed.');
        setSyncStatus('error');
      }
    },
    [syncConfig.syncUrl, syncConfig.syncPasscode]
  );

  // Detect #sync=... Magic Phone Link on load, or auto-sync if already connected
  useEffect(() => {
    const magic = parseMagicSyncHash();
    if (magic) {
      setSyncConfig((prev) => ({
        ...prev,
        syncUrl: magic.syncUrl,
        syncPasscode: magic.syncPasscode,
      }));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      notify('Connected to Cotswolds 2027 Cloud Sync!');
      void handleSyncNow(magic.syncUrl, magic.syncPasscode);
    } else if (syncConfig.syncUrl) {
      void handleSyncNow();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scheduleCloudPush = useCallback(() => {
    if (!syncConfig.syncUrl.trim()) return;
    if (pushTimer.current) window.clearTimeout(pushTimer.current);
    pushTimer.current = window.setTimeout(() => {
      void handleSyncNow();
    }, 1500);
  }, [syncConfig.syncUrl, handleSyncNow]);

  const mutateTrip = useCallback(
    (updater: (prev: TripState) => TripState) => {
      setTripState((prev) => ({
        ...updater(prev),
        updatedAt: new Date().toISOString(),
      }));
      scheduleCloudPush();
    },
    [scheduleCloudPush]
  );

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify(`Copied ${label}`);
      } catch {
        notify(`${label}: ${text}`);
      }
    },
    [notify]
  );

  // Handlers for Daily Plan
  const handleToggleStopCompleted = (dayNumber: number, stopId: string) => {
    mutateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === dayNumber
          ? {
              ...d,
              stops: d.stops.map((s) =>
                s.id === stopId ? { ...s, completed: !s.completed } : s
              ),
            }
          : d
      ),
    }));
  };

  const handleUpdateStopNotes = (dayNumber: number, stopId: string, userNotes: string) => {
    mutateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === dayNumber
          ? {
              ...d,
              stops: d.stops.map((s) => (s.id === stopId ? { ...s, userNotes } : s)),
            }
          : d
      ),
    }));
    notify('Saved stop note');
  };

  const handleAddStop = (dayNumber: number, stop: DayStop) => {
    mutateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === dayNumber ? { ...d, stops: [...d.stops, stop] } : d
      ),
    }));
    notify(`Added "${stop.title}" to Day ${dayNumber}`);
  };

  const handleReorderStop = (dayNumber: number, stopId: string, direction: 'up' | 'down') => {
    mutateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) => {
        if (d.dayNumber !== dayNumber) return d;
        const idx = d.stops.findIndex((s) => s.id === stopId);
        if (idx < 0) return d;
        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= d.stops.length) return d;
        const nextStops = [...d.stops];
        [nextStops[idx], nextStops[targetIdx]] = [nextStops[targetIdx], nextStops[idx]];
        return { ...d, stops: nextStops };
      }),
    }));
  };

  const handleSaveStop = (
    fromDayNumber: number,
    toDayNumber: number,
    updatedStop: DayStop,
    syncLinkedReservationDate: boolean
  ) => {
    mutateTrip((prev) => {
      const targetDay = prev.days.find((d) => d.dayNumber === toDayNumber);
      const movedDay = fromDayNumber !== toDayNumber;

      const nextDays = prev.days.map((d) => {
        if (!movedDay && d.dayNumber === fromDayNumber) {
          return {
            ...d,
            stops: d.stops.map((s) => (s.id === updatedStop.id ? updatedStop : s)),
          };
        }
        if (movedDay && d.dayNumber === fromDayNumber) {
          return {
            ...d,
            stops: d.stops.filter((s) => s.id !== updatedStop.id),
          };
        }
        if (movedDay && d.dayNumber === toDayNumber) {
          return {
            ...d,
            stops: [...d.stops, updatedStop],
          };
        }
        return d;
      });

      let nextReservations = prev.reservations;
      if (syncLinkedReservationDate && updatedStop.reservationId && targetDay) {
        const meta = formatDayHeading(targetDay.date);
        const datePrefix = `${meta.shortWeekday}, ${meta.monthShort} ${meta.dayNum}, 2027`;
        const nextDateDisplay = updatedStop.time
          ? `${datePrefix} at ${updatedStop.time}`
          : datePrefix;

        nextReservations = prev.reservations.map((r) =>
          r.id === updatedStop.reservationId
            ? {
                ...r,
                tripDate: targetDay.date,
                dateDisplay: nextDateDisplay,
              }
            : r
        );
      }

      return {
        ...prev,
        days: nextDays,
        reservations: nextReservations,
      };
    });

    if (fromDayNumber !== toDayNumber) {
      setSelectedDay(toDayNumber);
      notify(`Moved "${updatedStop.title}" to Day ${toDayNumber}`);
    } else {
      notify(`Updated "${updatedStop.title}"`);
    }
  };

  const handleDeleteStop = (dayNumber: number, stopId: string) => {
    mutateTrip((prev) => ({
      ...prev,
      days: prev.days.map((d) =>
        d.dayNumber === dayNumber
          ? { ...d, stops: d.stops.filter((s) => s.id !== stopId) }
          : d
      ),
    }));
    notify('Removed stop from day');
  };

  // Handlers for Reservations
  const handleToggleReservation = (id: string) => {
    mutateTrip((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) =>
        r.id === id ? { ...r, done: !r.done } : r
      ),
    }));
  };

  const handleUpdateReservation = (updated: Reservation) => {
    mutateTrip((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) => (r.id === updated.id ? updated : r)),
    }));
    notify(`Updated ${updated.venue}`);
  };

  const handleAddReservation = (item: Reservation) => {
    mutateTrip((prev) => ({
      ...prev,
      reservations: [...prev.reservations, item],
    }));
    notify(`Added reservation: ${item.venue}`);
  };

  const handleDeleteReservation = (id: string) => {
    mutateTrip((prev) => ({
      ...prev,
      reservations: prev.reservations.filter((r) => r.id !== id),
    }));
    notify('Removed reservation');
  };

  const handleJumpToReservation = (reservationId: string) => {
    setActiveTab('reservations');
    setHighlightedResId(reservationId);
    window.setTimeout(() => {
      document
        .getElementById(`reservation-${reservationId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    window.setTimeout(() => setHighlightedResId(null), 3500);
  };

  // Handlers for Quick Reference Logistics Vault
  const handleUpdateVilla = (villa: VillaAccess) => {
    mutateTrip((prev) => ({ ...prev, villa }));
    notify('Saved Cottage & Access codes');
  };

  const handleUpdateFlights = (flights: FlightLeg[]) => {
    mutateTrip((prev) => ({ ...prev, flights }));
    notify('Saved flight details');
  };

  const handleUpdateCarRentals = (carRentals: CarRentalItem[]) => {
    mutateTrip((prev) => ({ ...prev, carRentals }));
    notify('Saved car rental details');
  };

  const remainingBookingsCount = useMemo(
    () => tripState.reservations.filter((r) => !r.done).length,
    [tripState.reservations]
  );

  const bookedCount = tripState.reservations.length - remainingBookingsCount;
  const homeNavUrl = googleMapsDirectionsUrl(tripState.villa.mapQuery || tripState.villa.address);

  const daysUntilTrip = useMemo(() => {
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const start = new Date('2027-03-06T12:00:00');
    const end = new Date('2027-03-20T12:00:00');
    const diffStart = Math.round((start.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    const diffEnd = Math.round((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffStart > 0) return `${diffStart} days until departure`;
    if (diffEnd >= 0) return `Day ${Math.abs(diffStart) + 1} of ${tripState.days.length} on the trip`;
    return 'March 6–20, 2027';
  }, [tripState.days.length]);

  return (
    <div className="app-shell">
      {/* Top Sticky Header */}
      <header className="top-nav">
        <div className="top-nav-inner">
          <div className="brand-group">
            <div className="brand-emblem" aria-hidden="true">
              <Compass size={21} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">Cotswolds 2027</div>
              <div className="brand-sub">Mar 6 – Mar 20 · Minster Lovell</div>
            </div>
          </div>

          <nav className="desktop-tabs" aria-label="Primary navigation">
            <button
              id="nav-tab-daily"
              type="button"
              className={`desktop-tab-btn ${activeTab === 'daily' ? 'active' : ''}`}
              onClick={() => setActiveTab('daily')}
            >
              <CalendarDays size={16} />
              <span>Daily Plan</span>
              <span className="tab-count">{tripState.days.length}</span>
            </button>
            <button
              id="nav-tab-reservations"
              type="button"
              className={`desktop-tab-btn ${activeTab === 'reservations' ? 'active' : ''}`}
              onClick={() => setActiveTab('reservations')}
            >
              <CheckSquare size={16} />
              <span>Reservations</span>
              <span className="tab-count">
                {bookedCount}/{tripState.reservations.length}
              </span>
            </button>
            <button
              id="nav-tab-logistics"
              type="button"
              className={`desktop-tab-btn ${activeTab === 'logistics' ? 'active' : ''}`}
              onClick={() => setActiveTab('logistics')}
            >
              <KeyRound size={16} />
              <span>Quick Reference</span>
            </button>
          </nav>

          <div className="header-actions">
            {syncConfig.syncUrl && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleSyncNow()}
                disabled={syncStatus === 'syncing'}
                title="Sync now between PC and phone"
              >
                <RefreshCw size={14} />
              </button>
            )}
            <button
              id="btn-sync-modal"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowSyncModal(true)}
            >
              <span className={`sync-dot ${syncStatus}`} />
              <Cloud size={14} />
              <span>Sync</span>
            </button>
          </div>
        </div>
      </header>

      {/* Atmospheric Cotswolds Hero Card */}
      <div className="hero-wrap">
        <div className="hero-card">
          <img
            src="/cotswolds-hero.jpg"
            alt="Honey-limestone Cotswolds cottages beside a stone bridge over the River Windrush"
            className="hero-bg"
          />
          <div className="hero-scrim" />
          <div className="hero-content">
            <div>
              <div className="hero-kicker">Solo Self-Drive Heritage & Culinary Companion</div>
              <h1 className="hero-heading">Cotswolds · March 2027</h1>
              <div className="hero-meta">
                <span className="hero-meta-item">
                  <MapPin size={14} />
                  The Cottages, Little Minster · OX29 0RS
                </span>
                <span className="hero-meta-item">
                  <CalendarDays size={14} />
                  {daysUntilTrip}
                </span>
              </div>
            </div>

            <div className="hero-actions">
              <a
                href={homeNavUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-hero-light btn-sm"
                title="Open live Google Maps directions back to The Cottages from wherever you are"
              >
                <Navigation size={14} />
                <span>Navigate to Base</span>
              </a>
              <button
                type="button"
                className="btn btn-hero-ghost btn-sm"
                onClick={() => setActiveTab('logistics')}
              >
                <KeyRound size={14} />
                <span>Codes, Flights & Wi-Fi</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Active Tab View */}
      <main className="main-content">
        {activeTab === 'daily' && (
          <DailyPlanView
            days={tripState.days}
            reservations={tripState.reservations}
            homeBaseAddress={tripState.villa.address}
            selectedDayNumber={selectedDay}
            onSelectDay={setSelectedDay}
            onToggleStopCompleted={handleToggleStopCompleted}
            onUpdateStopNotes={handleUpdateStopNotes}
            onReorderStop={handleReorderStop}
            onSaveStop={handleSaveStop}
            onAddStop={handleAddStop}
            onDeleteStop={handleDeleteStop}
            onJumpToReservation={handleJumpToReservation}
            onCopyText={handleCopyText}
          />
        )}

        {activeTab === 'reservations' && (
          <ReservationsView
            reservations={tripState.reservations}
            highlightedId={highlightedResId}
            onToggleDone={handleToggleReservation}
            onUpdateReservation={handleUpdateReservation}
            onAddReservation={handleAddReservation}
            onDeleteReservation={handleDeleteReservation}
            onCopyText={handleCopyText}
          />
        )}

        {activeTab === 'logistics' && (
          <QuickReferenceView
            villa={tripState.villa}
            flights={tripState.flights}
            carRentals={tripState.carRentals}
            onUpdateVilla={handleUpdateVilla}
            onUpdateFlights={handleUpdateFlights}
            onUpdateCarRentals={handleUpdateCarRentals}
            onCopyText={handleCopyText}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <button
          id="mobile-tab-daily"
          type="button"
          className={`mobile-tab-btn ${activeTab === 'daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('daily')}
        >
          <CalendarDays size={20} />
          <span>Daily Plan</span>
        </button>
        <button
          id="mobile-tab-reservations"
          type="button"
          className={`mobile-tab-btn ${activeTab === 'reservations' ? 'active' : ''}`}
          onClick={() => setActiveTab('reservations')}
        >
          <CheckSquare size={20} />
          <span>Bookings ({bookedCount}/{tripState.reservations.length})</span>
        </button>
        <button
          id="mobile-tab-logistics"
          type="button"
          className={`mobile-tab-btn ${activeTab === 'logistics' ? 'active' : ''}`}
          onClick={() => setActiveTab('logistics')}
        >
          <Home size={20} />
          <span>Quick Ref</span>
        </button>
      </nav>

      {/* Sync & Backup Modal */}
      {showSyncModal && (
        <SyncModal
          syncConfig={syncConfig}
          syncStatus={syncStatus}
          syncError={syncError}
          tripState={tripState}
          onSaveSyncConfig={(cfg) => {
            setSyncConfig(cfg);
            if (!cfg.syncUrl) setSyncStatus('local');
          }}
          onSyncNow={handleSyncNow}
          onImportState={(imported) => {
            setTripState(imported);
            notify('Restored trip backup!');
          }}
          onResetToDefault={() => {
            setTripState(createInitialTripState());
            notify('Reset to original Cotswolds March 2027 itinerary');
          }}
          onCopyText={handleCopyText}
          onClose={() => setShowSyncModal(false)}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={15} color="#7fe0a5" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
