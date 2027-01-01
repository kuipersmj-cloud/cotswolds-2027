import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Footprints,
  Home,
  MapPin,
  Music,
  Navigation,
  Phone,
  Plus,
  Route,
  ShoppingBag,
  Star,
  TrainFront,
  Trash2,
  Utensils,
  Wine,
  X,
} from 'lucide-react';
import type { DayStop, Reservation, StopKind, TripDay } from '../types/trip';
import {
  formatDayHeading,
  googleMapsDayRouteUrl,
  googleMapsDirectionsUrl,
  normalizeUrl,
  telHref,
} from '../utils/maps';
import { makeId } from '../utils/storage';

interface DailyPlanViewProps {
  days: TripDay[];
  reservations: Reservation[];
  homeBaseAddress: string;
  selectedDayNumber: number;
  onSelectDay: (dayNumber: number) => void;
  onToggleStopCompleted: (dayNumber: number, stopId: string) => void;
  onUpdateStopNotes: (dayNumber: number, stopId: string, notes: string) => void;
  onReorderStop: (dayNumber: number, stopId: string, direction: 'up' | 'down') => void;
  onSaveStop: (
    fromDayNumber: number,
    toDayNumber: number,
    updatedStop: DayStop,
    syncLinkedReservationDate: boolean
  ) => void;
  onAddStop: (dayNumber: number, stop: DayStop) => void;
  onDeleteStop: (dayNumber: number, stopId: string) => void;
  onJumpToReservation: (reservationId: string) => void;
  onCopyText: (text: string, label: string) => void;
}

const STOP_KIND_META: Record<
  StopKind,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  activity: { label: 'Heritage & Explore', badgeClass: 'badge-slate', icon: <MapPin size={12} /> },
  lunch: { label: 'Main Lunch', badgeClass: 'badge-honey', icon: <Utensils size={12} /> },
  dinner: { label: 'Main Dinner', badgeClass: 'badge-honey', icon: <Utensils size={12} /> },
  event: { label: 'Theatre & Events', badgeClass: 'badge-hearth', icon: <Music size={12} /> },
  provisions: { label: 'Provisions & Shops', badgeClass: 'badge-stone', icon: <ShoppingBag size={12} /> },
  spirits: { label: 'Pubs, Wine & Whisky', badgeClass: 'badge-forest', icon: <Wine size={12} /> },
  transit: { label: 'Train & Transit', badgeClass: 'badge-slate', icon: <TrainFront size={12} /> },
};

export const DailyPlanView: React.FC<DailyPlanViewProps> = ({
  days,
  reservations,
  homeBaseAddress,
  selectedDayNumber,
  onSelectDay,
  onToggleStopCompleted,
  onUpdateStopNotes,
  onReorderStop,
  onSaveStop,
  onAddStop,
  onDeleteStop,
  onJumpToReservation,
  onCopyText,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [showFullDriveSummary, setShowFullDriveSummary] = useState(false);
  const [editingNoteStopId, setEditingNoteStopId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState('');

  // Edit / Move existing stop modal state
  const [editingStop, setEditingStop] = useState<DayStop | null>(null);
  const [editTargetDay, setEditTargetDay] = useState<number>(selectedDayNumber);
  const [syncResDate, setSyncResDate] = useState<boolean>(true);
  const [confirmDeleteStop, setConfirmDeleteStop] = useState<boolean>(false);

  // New stop form state
  const [newTargetDay, setNewTargetDay] = useState<number>(selectedDayNumber);
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState<StopKind>('activity');
  const [newTime, setNewTime] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newMapQuery, setNewMapQuery] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newWebsite, setNewWebsite] = useState('');

  const reservationById = useMemo(() => {
    const map = new Map<string, Reservation>();
    for (const r of reservations) map.set(r.id, r);
    return map;
  }, [reservations]);

  const activeDay = useMemo(
    () => days.find((d) => d.dayNumber === selectedDayNumber) || days[0],
    [days, selectedDayNumber]
  );

  useEffect(() => {
    const el = document.getElementById(`mobile-day-${activeDay.dayNumber}`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    setShowFullDriveSummary(false);
  }, [activeDay.dayNumber]);

  const dayMeta = formatDayHeading(activeDay.date);
  const dayRouteUrl = useMemo(
    () => googleMapsDayRouteUrl(activeDay.stops.map((s) => s.mapQuery), true),
    [activeDay.stops]
  );
  const homeNavUrl = useMemo(() => googleMapsDirectionsUrl(homeBaseAddress), [homeBaseAddress]);

  const openAddStopModal = () => {
    setNewTargetDay(activeDay.dayNumber);
    setNewTitle('');
    setNewKind('activity');
    setNewTime('');
    setNewLocation('');
    setNewMapQuery('');
    setNewDesc('');
    setNewPhone('');
    setNewWebsite('');
    setShowAddModal(true);
  };

  const openEditStopModal = (stop: DayStop) => {
    setEditingStop({
      ...stop,
      driveFromPrev: stop.driveFromPrev ? { ...stop.driveFromPrev } : undefined,
    });
    setEditTargetDay(activeDay.dayNumber);
    setSyncResDate(true);
    setConfirmDeleteStop(false);
  };

  const handleSaveNewStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const loc = newLocation.trim() || 'Cotswolds, United Kingdom';
    const stop: DayStop = {
      id: makeId('stop'),
      kind: newKind,
      time: newTime.trim() || undefined,
      title: newTitle.trim(),
      locationLabel: loc,
      mapQuery: newMapQuery.trim() || `${newTitle.trim()}, ${loc}`,
      description: newDesc.trim() || 'Custom itinerary stop.',
      phone: newPhone.trim() || undefined,
      website: newWebsite.trim() || undefined,
      isCustom: true,
    };
    onAddStop(newTargetDay, stop);
    if (newTargetDay !== activeDay.dayNumber) {
      onSelectDay(newTargetDay);
    }
    setShowAddModal(false);
  };

  const handleSaveEditedStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStop || !editingStop.title.trim()) return;
    const loc = editingStop.locationLabel.trim() || 'Cotswolds, United Kingdom';
    const rawDrive = editingStop.driveFromPrev;
    const cleanedDrive =
      rawDrive && (rawDrive.duration.trim() || rawDrive.leaveBy?.trim() || rawDrive.note?.trim())
        ? {
            leaveFrom: rawDrive.leaveFrom?.trim() || undefined,
            leaveBy: rawDrive.leaveBy?.trim() || undefined,
            duration: rawDrive.duration.trim() || 'Drive leg',
            note: rawDrive.note?.trim() || undefined,
            isTimeSensitive: Boolean(rawDrive.isTimeSensitive),
          }
        : undefined;

    const cleaned: DayStop = {
      ...editingStop,
      title: editingStop.title.trim(),
      subtitle: editingStop.subtitle?.trim() || undefined,
      time: editingStop.time?.trim() || undefined,
      locationLabel: loc,
      mapQuery: editingStop.mapQuery.trim() || `${editingStop.title.trim()}, ${loc}`,
      description: editingStop.description.trim(),
      physicalNote: editingStop.physicalNote?.trim() || undefined,
      hoursNote: editingStop.hoursNote?.trim() || undefined,
      phone: editingStop.phone?.trim() || undefined,
      website: editingStop.website?.trim() || undefined,
      userNotes: editingStop.userNotes?.trim() || undefined,
      driveFromPrev: cleanedDrive,
    };
    onSaveStop(activeDay.dayNumber, editTargetDay, cleaned, syncResDate);
    setEditingStop(null);
  };

  const dayHasMichelin = (day: TripDay) =>
    day.stops.some((s) => s.reservationId && reservationById.get(s.reservationId)?.isMichelin);

  return (
    <div>
      {/* Mobile Horizontal Day Scroller */}
      <div className="day-strip-mobile" role="tablist" aria-label="Select trip day">
        {days.map((day) => {
          const m = formatDayHeading(day.date);
          const isSelected = day.dayNumber === activeDay.dayNumber;
          return (
            <button
              key={day.dayNumber}
              id={`mobile-day-${day.dayNumber}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`day-pill-mobile ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectDay(day.dayNumber)}
            >
              <span className="weekday">
                D{day.dayNumber} · {m.shortWeekday}
              </span>
              <span className="date-num">
                {m.monthShort} {m.dayNum}
              </span>
              <div className="day-dot-row">
                {dayHasMichelin(day) && <span className="day-mini-dot" title="1 Michelin Star" />}
                {day.festivalWarning && (
                  <span
                    className="day-mini-dot"
                    style={{ background: isSelected ? '#ffd18c' : '#9d3c2d' }}
                    title="Cheltenham Festival Routing"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="daily-layout">
        {/* Desktop Vertical Day Rail */}
        <aside className="day-rail-desktop" aria-label="Trip daily itinerary">
          {days.map((day) => {
            const m = formatDayHeading(day.date);
            const isSelected = day.dayNumber === activeDay.dayNumber;
            const michelin = dayHasMichelin(day);
            return (
              <button
                key={day.dayNumber}
                id={`desktop-day-${day.dayNumber}`}
                type="button"
                className={`day-rail-item ${isSelected ? 'active' : ''}`}
                onClick={() => onSelectDay(day.dayNumber)}
              >
                <div className="day-rail-top">
                  <span className="day-rail-date">
                    Day {day.dayNumber} · {m.shortWeekday}, {m.monthShort} {m.dayNum}
                  </span>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {michelin && (
                      <Star size={13} fill="#b6762c" color="#b6762c" aria-label="Michelin Star" />
                    )}
                    {day.festivalWarning && (
                      <AlertTriangle size={13} color="#9d3c2d" aria-label="Cheltenham Festival" />
                    )}
                  </div>
                </div>
                <div className="day-rail-title">{day.title}</div>
              </button>
            );
          })}
        </aside>

        {/* Active Day Details */}
        <section aria-live="polite">
          <div className="day-detail-header">
            <div className="day-header-top">
              <div>
                <div className="day-kicker">
                  Day {activeDay.dayNumber} of {days.length} · {dayMeta.full}
                </div>
                <h2 className="day-title">{activeDay.title}</h2>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <a
                  href={dayRouteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  title="Open all stops for today as a driving loop in Google Maps"
                >
                  <Route size={15} />
                  <span>Full Day Route</span>
                </a>
                <a
                  href={homeNavUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                  title="Navigate back to The Cottages, Minster Lovell from your current location"
                >
                  <Home size={15} />
                  <span>Drive Home</span>
                </a>
                <button
                  id="btn-add-stop"
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={openAddStopModal}
                >
                  <Plus size={15} />
                  <span>Add Stop</span>
                </button>
              </div>
            </div>

            {activeDay.festivalWarning && (
              <div className="festival-alert">
                <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong>Traffic Strategy: </strong>
                  {activeDay.festivalWarning}
                </div>
              </div>
            )}

            {activeDay.leaveBaseBy ? (
              <div className="leave-base-bar">
                <div className="leave-base-pill">
                  <Car size={16} />
                  <span>Leave Base</span>
                  <span className="leave-base-time">{activeDay.leaveBaseBy}</span>
                </div>
                <button
                  type="button"
                  className="drive-summary-toggle"
                  onClick={() => setShowFullDriveSummary((v) => !v)}
                  aria-expanded={showFullDriveSummary}
                >
                  <span>{showFullDriveSummary ? 'Hide full overview' : 'Full drive overview'}</span>
                  {showFullDriveSummary ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
              </div>
            ) : null}

            {(showFullDriveSummary || !activeDay.leaveBaseBy) && (
              <div className="drive-banner">
                <Car size={17} style={{ flexShrink: 0, marginTop: 2, color: 'var(--forest)' }} />
                <div>
                  <strong style={{ color: 'var(--ink-primary)' }}>Drive Times &amp; Traffic: </strong>
                  {activeDay.driveSummary}
                </div>
              </div>
            )}
          </div>

          {/* Ordered Stops Stack with Inline Drive Leg Connectors */}
          <div className="stops-stack">
            {activeDay.stops.map((stop, index) => {
              const kindMeta = STOP_KIND_META[stop.kind];
              const linkedRes = stop.reservationId
                ? reservationById.get(stop.reservationId)
                : undefined;
              const mapsUrl = googleMapsDirectionsUrl(stop.mapQuery);
              const isEditingNote = editingNoteStopId === stop.id;
              const isFirst = index === 0;
              const isLast = index === activeDay.stops.length - 1;
              const leg = stop.driveFromPrev;

              return (
                <div key={stop.id} className="stop-timeline-item">
                  {leg ? (
                    <div className="drive-leg-row">
                      <div className="drive-leg-stem" aria-hidden="true" />
                      <div className={`drive-leg-card ${leg.isTimeSensitive ? 'is-urgent' : ''}`}>
                        {leg.isTimeSensitive ? (
                          <AlertTriangle size={15} style={{ flexShrink: 0 }} />
                        ) : (
                          <Car size={15} style={{ flexShrink: 0, color: 'var(--forest)' }} />
                        )}
                        {leg.leaveBy && (
                          <span className="drive-leg-leave">
                            <span>
                              {leg.leaveFrom ? `Leave ${leg.leaveFrom}` : 'Leave'} by
                            </span>
                            <span className="drive-leg-time-chip">{leg.leaveBy}</span>
                          </span>
                        )}
                        <span className="drive-leg-duration">{leg.duration}</span>
                        {leg.note && <span className="drive-leg-note">· {leg.note}</span>}
                      </div>
                    </div>
                  ) : (
                    index > 0 && <div style={{ height: 12 }} />
                  )}

                  <article
                    id={`stop-card-${stop.id}`}
                    className={`stop-card ${stop.completed ? 'completed' : ''}`}
                  >
                  <div className="stop-card-head">
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="stop-meta-row">
                        {stop.time && (
                          <span className="stop-time">
                            <Clock
                              size={11}
                              style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }}
                            />
                            {stop.time}
                          </span>
                        )}
                        <span className={`badge ${kindMeta.badgeClass}`}>
                          {kindMeta.icon}
                          {kindMeta.label}
                        </span>
                        {linkedRes?.isMichelin && (
                          <span className="badge badge-hearth">
                            <Star size={11} fill="currentColor" />1 Michelin Star
                          </span>
                        )}
                        {linkedRes && (
                          <button
                            type="button"
                            className={`badge ${linkedRes.done ? 'badge-forest' : 'badge-honey'}`}
                            style={{ border: '1px solid currentColor', cursor: 'pointer' }}
                            onClick={() => onJumpToReservation(linkedRes.id)}
                            title="View in Reservations tracker"
                          >
                            {linkedRes.done ? (
                              <>
                                <Check size={11} />
                                Booked
                                {linkedRes.confirmationCode ? ` · ${linkedRes.confirmationCode}` : ''}
                              </>
                            ) : (
                              <>To Book · {linkedRes.bookingWindow.split('(')[0].trim()}</>
                            )}
                          </button>
                        )}
                      </div>

                      <h3 className="stop-title">{stop.title}</h3>
                      <div className="stop-location">
                        <MapPin size={13} />
                        <span>{stop.locationLabel}</span>
                        {stop.subtitle && (
                          <span style={{ color: 'var(--ink-secondary)' }}>· {stop.subtitle}</span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn btn-soft btn-icon"
                        style={{ width: 28, height: 28, opacity: isFirst ? 0.3 : 1 }}
                        disabled={isFirst}
                        onClick={() => onReorderStop(activeDay.dayNumber, stop.id, 'up')}
                        title="Move stop earlier in the day"
                        aria-label={`Move ${stop.title} up`}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-soft btn-icon"
                        style={{ width: 28, height: 28, opacity: isLast ? 0.3 : 1 }}
                        disabled={isLast}
                        onClick={() => onReorderStop(activeDay.dayNumber, stop.id, 'down')}
                        title="Move stop later in the day"
                        aria-label={`Move ${stop.title} down`}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className={`check-circle ${stop.completed ? 'checked' : ''}`}
                        style={{ marginLeft: 4 }}
                        onClick={() => onToggleStopCompleted(activeDay.dayNumber, stop.id)}
                        title={stop.completed ? 'Mark as not visited yet' : 'Mark stop visited'}
                        aria-label={`Mark ${stop.title} visited`}
                      >
                        {stop.completed && <Check size={15} strokeWidth={3} />}
                      </button>
                    </div>
                  </div>

                  <p className="stop-description">{stop.description}</p>

                  {(stop.physicalNote || stop.hoursNote) && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {stop.physicalNote && (
                        <div className="stop-note-box">
                          <Footprints size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--honey)' }} />
                          <span>
                            <strong>Access note: </strong>
                            {stop.physicalNote}
                          </span>
                        </div>
                      )}
                      {stop.hoursNote && (
                        <div className="stop-note-box">
                          <Clock size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--forest)' }} />
                          <span>
                            <strong>Hours / Timing: </strong>
                            {stop.hoursNote}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {stop.userNotes && !isEditingNote && (
                    <div
                      className="stop-note-box"
                      style={{ background: 'var(--forest-soft)', color: 'var(--forest)' }}
                    >
                      <span>
                        <strong>My note: </strong>
                        {stop.userNotes}
                      </span>
                    </div>
                  )}

                  {isEditingNote && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <textarea
                        className="textarea"
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        placeholder="Add parking tips, table preferences, bottles to look for..."
                      />
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            onUpdateStopNotes(activeDay.dayNumber, stop.id, draftNote.trim());
                            setEditingNoteStopId(null);
                          }}
                        >
                          Save Note
                        </button>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => setEditingNoteStopId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action Row — 1-Tap Google Maps Directions Front and Center */}
                  <div className="stop-actions">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-maps"
                      title={`Open Google Maps driving directions from your current location to ${stop.title}`}
                    >
                      <Navigation size={15} />
                      <span>Navigate in Google Maps</span>
                    </a>

                    {stop.phone && (
                      <a href={telHref(stop.phone)} className="btn btn-secondary btn-sm">
                        <Phone size={14} />
                        <span>Call</span>
                      </a>
                    )}

                    {stop.website && (
                      <a
                        href={normalizeUrl(stop.website)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        <ExternalLink size={14} />
                        <span>Website</span>
                      </a>
                    )}

                    {linkedRes?.confirmationCode && (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() =>
                          onCopyText(linkedRes.confirmationCode, `${stop.title} confirmation`)
                        }
                      >
                        <Copy size={13} />
                        <span>{linkedRes.confirmationCode}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => {
                        setDraftNote(stop.userNotes || '');
                        setEditingNoteStopId(isEditingNote ? null : stop.id);
                      }}
                    >
                      {stop.userNotes ? 'Edit Note' : '+ Note'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => openEditStopModal(stop)}
                      title="Edit details or move stop to another day"
                    >
                      <Edit3 size={13} />
                      <span>Edit / Move</span>
                    </button>
                  </div>
                  </article>
                </div>
              );
            })}

            {activeDay.stops.length === 0 && (
              <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
                No stops scheduled on Day {activeDay.dayNumber} yet. Tap <strong>Add Stop</strong> above to add one.
              </div>
            )}

            {activeDay.returnLeg && (
              <div className={`return-leg-card ${activeDay.returnLeg.isTimeSensitive ? 'is-urgent' : ''}`}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0, flex: '1 1 220px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7, fontSize: '0.86rem', fontWeight: 700 }}>
                    {activeDay.returnLeg.isTimeSensitive ? (
                      <AlertTriangle size={15} />
                    ) : (
                      <Home size={15} color="var(--forest)" />
                    )}
                    <span>Return to Base</span>
                    {activeDay.returnLeg.leaveBy && (
                      <span className="drive-leg-time-chip">
                        Leave by {activeDay.returnLeg.leaveBy}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.83rem' }}>
                    <strong>{activeDay.returnLeg.duration}</strong>
                    {activeDay.returnLeg.note ? ` · ${activeDay.returnLeg.note}` : ''}
                  </div>
                </div>
                <a
                  href={homeNavUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-maps btn-sm"
                >
                  <Navigation size={13} />
                  <span>Drive Home</span>
                </a>
              </div>
            )}
          </div>

          {/* Prev / Next Day Footer */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 22,
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              disabled={activeDay.dayNumber <= 1}
              style={{ opacity: activeDay.dayNumber <= 1 ? 0.45 : 1 }}
              onClick={() => onSelectDay(Math.max(1, activeDay.dayNumber - 1))}
            >
              <ChevronLeft size={16} />
              <span>Previous Day</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              disabled={activeDay.dayNumber >= days.length}
              style={{ opacity: activeDay.dayNumber >= days.length ? 0.45 : 1 }}
              onClick={() => onSelectDay(Math.min(days.length, activeDay.dayNumber + 1))}
            >
              <span>Next Day</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </section>
      </div>

      {/* Add Custom Stop Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Stop to Itinerary</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setShowAddModal(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveNewStop} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field-group">
                <span className="field-label">Day</span>
                <select
                  className="select"
                  value={newTargetDay}
                  onChange={(e) => setNewTargetDay(Number(e.target.value))}
                >
                  {days.map((d) => {
                    const m = formatDayHeading(d.date);
                    return (
                      <option key={d.dayNumber} value={d.dayNumber}>
                        Day {d.dayNumber} · {m.shortWeekday}, {m.monthShort} {m.dayNum} — {d.title}
                      </option>
                    );
                  })}
                </select>
              </label>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Place / Stop Name *</span>
                  <input
                    className="input"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Bourton-on-the-Water Walk"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Category</span>
                  <select
                    className="select"
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as StopKind)}
                  >
                    <option value="activity">Heritage & Explore</option>
                    <option value="lunch">Main Lunch</option>
                    <option value="dinner">Main Dinner</option>
                    <option value="event">Theatre & Events</option>
                    <option value="provisions">Provisions & Shops</option>
                    <option value="spirits">Pubs, Wine & Whisky</option>
                    <option value="transit">Train & Transit</option>
                  </select>
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Time (Optional)</span>
                  <input
                    className="input"
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    placeholder="e.g. 3:30 PM"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Town / Village</span>
                  <input
                    className="input"
                    value={newLocation}
                    onChange={(e) => setNewLocation(e.target.value)}
                    placeholder="e.g. Burford, Oxfordshire"
                  />
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Google Maps Destination Address / Postcode</span>
                <input
                  className="input"
                  value={newMapQuery}
                  onChange={(e) => setNewMapQuery(e.target.value)}
                  placeholder="Leave blank to search by Place + Town in Google Maps"
                />
              </label>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Phone (Optional)</span>
                  <input
                    className="input"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+44 ..."
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Website (Optional)</span>
                  <input
                    className="input"
                    value={newWebsite}
                    onChange={(e) => setNewWebsite(e.target.value)}
                    placeholder="https://..."
                  />
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Notes / Details</span>
                <textarea
                  className="textarea"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What you want to see, buy, or remember here..."
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Add to Day {newTargetDay}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit / Move Any Stop Modal */}
      {editingStop && (
        <div className="modal-backdrop" onClick={() => setEditingStop(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit or Move Stop</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setEditingStop(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditedStop} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field-group">
                <span className="field-label">Scheduled Day (Move to Another Day)</span>
                <select
                  className="select"
                  value={editTargetDay}
                  onChange={(e) => setEditTargetDay(Number(e.target.value))}
                >
                  {days.map((d) => {
                    const m = formatDayHeading(d.date);
                    return (
                      <option key={d.dayNumber} value={d.dayNumber}>
                        Day {d.dayNumber} · {m.shortWeekday}, {m.monthShort} {m.dayNum} — {d.title}
                      </option>
                    );
                  })}
                </select>
              </label>

              {editingStop.reservationId && (
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    padding: '9px 12px',
                    borderRadius: 9,
                    background: 'var(--forest-soft)',
                    color: 'var(--forest)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={syncResDate}
                    onChange={(e) => setSyncResDate(e.target.checked)}
                  />
                  Keep linked reservation date &amp; time synced (preserves confirmation # &amp; status)
                </label>
              )}

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Place / Stop Name *</span>
                  <input
                    className="input"
                    required
                    value={editingStop.title}
                    onChange={(e) => setEditingStop({ ...editingStop, title: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Category</span>
                  <select
                    className="select"
                    value={editingStop.kind}
                    onChange={(e) =>
                      setEditingStop({ ...editingStop, kind: e.target.value as StopKind })
                    }
                  >
                    <option value="activity">Heritage & Explore</option>
                    <option value="lunch">Main Lunch</option>
                    <option value="dinner">Main Dinner</option>
                    <option value="event">Theatre & Events</option>
                    <option value="provisions">Provisions & Shops</option>
                    <option value="spirits">Pubs, Wine & Whisky</option>
                    <option value="transit">Train & Transit</option>
                  </select>
                </label>
              </div>

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Time</span>
                  <input
                    className="input"
                    value={editingStop.time || ''}
                    onChange={(e) => setEditingStop({ ...editingStop, time: e.target.value })}
                    placeholder="e.g. 12:30 PM"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Town / Village</span>
                  <input
                    className="input"
                    value={editingStop.locationLabel}
                    onChange={(e) =>
                      setEditingStop({ ...editingStop, locationLabel: e.target.value })
                    }
                  />
                </label>
              </div>

              <label className="field-group">
                <span className="field-label">Google Maps Destination Address / Postcode</span>
                <input
                  className="input"
                  value={editingStop.mapQuery}
                  onChange={(e) => setEditingStop({ ...editingStop, mapQuery: e.target.value })}
                />
              </label>

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Phone</span>
                  <input
                    className="input"
                    value={editingStop.phone || ''}
                    onChange={(e) => setEditingStop({ ...editingStop, phone: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Website</span>
                  <input
                    className="input"
                    value={editingStop.website || ''}
                    onChange={(e) => setEditingStop({ ...editingStop, website: e.target.value })}
                  />
                </label>
              </div>

              <label className="field-group">
                <span className="field-label">Description</span>
                <textarea
                  className="textarea"
                  value={editingStop.description}
                  onChange={(e) => setEditingStop({ ...editingStop, description: e.target.value })}
                />
              </label>

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Hours / Timing Note</span>
                  <input
                    className="input"
                    value={editingStop.hoursNote || ''}
                    onChange={(e) => setEditingStop({ ...editingStop, hoursNote: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Access / Walking Note</span>
                  <input
                    className="input"
                    value={editingStop.physicalNote || ''}
                    onChange={(e) =>
                      setEditingStop({ ...editingStop, physicalNote: e.target.value })
                    }
                  />
                </label>
              </div>

              <label className="field-group">
                <span className="field-label">My Personal Note</span>
                <input
                  className="input"
                  value={editingStop.userNotes || ''}
                  onChange={(e) => setEditingStop({ ...editingStop, userNotes: e.target.value })}
                  placeholder="Parking tips, table request, reminders..."
                />
              </label>

              {/* Editable Drive Leg to This Stop */}
              <div
                style={{
                  padding: 12,
                  borderRadius: 11,
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border-stone)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--forest)' }}>
                  Drive Leg to This Stop (Shown Above Card)
                </div>
                <div className="field-grid two-col">
                  <label className="field-group">
                    <span className="field-label">Leave By Time</span>
                    <input
                      className="input"
                      value={editingStop.driveFromPrev?.leaveBy || ''}
                      onChange={(e) =>
                        setEditingStop({
                          ...editingStop,
                          driveFromPrev: {
                            duration: editingStop.driveFromPrev?.duration || '',
                            ...editingStop.driveFromPrev,
                            leaveBy: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. 12:15 PM"
                    />
                  </label>
                  <label className="field-group">
                    <span className="field-label">Drive Time &amp; Route</span>
                    <input
                      className="input"
                      value={editingStop.driveFromPrev?.duration || ''}
                      onChange={(e) =>
                        setEditingStop({
                          ...editingStop,
                          driveFromPrev: {
                            ...editingStop.driveFromPrev,
                            duration: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. ~30 mins NE via B4437"
                    />
                  </label>
                </div>
                <label className="field-group">
                  <span className="field-label">Drive / Closing-Time Note</span>
                  <input
                    className="input"
                    value={editingStop.driveFromPrev?.note || ''}
                    onChange={(e) =>
                      setEditingStop({
                        ...editingStop,
                        driveFromPrev: {
                          duration: editingStop.driveFromPrev?.duration || '',
                          ...editingStop.driveFromPrev,
                          note: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g. Closes at 5:00 PM — leave by 3:15 PM"
                  />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.82rem', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(editingStop.driveFromPrev?.isTimeSensitive)}
                    onChange={(e) =>
                      setEditingStop({
                        ...editingStop,
                        driveFromPrev: {
                          duration: editingStop.driveFromPrev?.duration || '',
                          ...editingStop.driveFromPrev,
                          isTimeSensitive: e.target.checked,
                        },
                      })
                    }
                  />
                  Highlight in warm amber (closing time or tight turnaround)
                </label>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  marginTop: 6,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-subtle)',
                }}
              >
                {!confirmDeleteStop ? (
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => setConfirmDeleteStop(true)}
                  >
                    <Trash2 size={14} />
                    <span>Remove Stop</span>
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--hearth)', fontWeight: 600 }}>
                      Remove from day?
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ background: 'var(--hearth)', color: '#fff' }}
                      onClick={() => {
                        onDeleteStop(activeDay.dayNumber, editingStop.id);
                        setEditingStop(null);
                      }}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => setConfirmDeleteStop(false)}
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditingStop(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {editTargetDay !== activeDay.dayNumber
                      ? `Move to Day ${editTargetDay}`
                      : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
