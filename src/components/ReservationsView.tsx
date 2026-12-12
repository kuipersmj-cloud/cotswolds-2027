import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Navigation,
  Phone,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { Reservation, WindowPhase } from '../types/trip';
import { googleMapsDirectionsUrl, normalizeUrl, telHref } from '../utils/maps';
import { makeId } from '../utils/storage';

interface ReservationsViewProps {
  reservations: Reservation[];
  highlightedId: string | null;
  onToggleDone: (id: string) => void;
  onUpdateReservation: (updated: Reservation) => void;
  onAddReservation: (item: Reservation) => void;
  onDeleteReservation: (id: string) => void;
  onCopyText: (text: string, label: string) => void;
}

type FilterKind = 'all' | 'todo' | 'done' | 'open_now' | 'michelin';
type SortKind = 'booking_window' | 'trip_date';

const PHASE_BADGE: Record<WindowPhase, { label: string; className: string }> = {
  booked: { label: 'Already Booked', className: 'badge-forest' },
  open_now: { label: 'Book Now · Mid-Dec 2026', className: 'badge-hearth' },
  jan_2027: { label: 'Jan 2027 Window', className: 'badge-honey' },
  feb_2027: { label: 'Feb 2027 Window', className: 'badge-slate' },
  flexible: { label: 'Flexible', className: 'badge-stone' },
};

export const ReservationsView: React.FC<ReservationsViewProps> = ({
  reservations,
  highlightedId,
  onToggleDone,
  onUpdateReservation,
  onAddReservation,
  onDeleteReservation,
  onCopyText,
}) => {
  const [filter, setFilter] = useState<FilterKind>('all');
  const [sortBy, setSortBy] = useState<SortKind>('booking_window');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // Add form
  const [fVenue, setFVenue] = useState('');
  const [fCategory, setFCategory] = useState('Lunch');
  const [fDateDisplay, setFDateDisplay] = useState('');
  const [fTripDate, setFTripDate] = useState('2027-03-06');
  const [fWindow, setFWindow] = useState('2–4 weeks prior');
  const [fLocation, setFLocation] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fWebsite, setFWebsite] = useState('');
  const [fCode, setFCode] = useState('');
  const [fNotes, setFNotes] = useState('');

  const stats = useMemo(() => {
    const total = reservations.length;
    const booked = reservations.filter((r) => r.done).length;
    const openNowRemaining = reservations.filter((r) => !r.done && r.windowPhase === 'open_now').length;
    const janRemaining = reservations.filter((r) => !r.done && r.windowPhase === 'jan_2027').length;
    const febRemaining = reservations.filter((r) => !r.done && r.windowPhase === 'feb_2027').length;
    return { total, booked, openNowRemaining, janRemaining, febRemaining };
  }, [reservations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reservations
      .filter((r) => {
        if (filter === 'todo' && r.done) return false;
        if (filter === 'done' && !r.done) return false;
        if (filter === 'open_now' && r.windowPhase !== 'open_now') return false;
        if (filter === 'michelin' && !r.isMichelin && !/concert|roast/i.test(r.category))
          return false;
        if (q) {
          const hay = `${r.venue} ${r.location} ${r.category} ${r.dateDisplay} ${r.bookingWindow} ${r.confirmationCode} ${r.notes}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'trip_date') {
          const da = a.tripDate || '9999-99-99';
          const db = b.tripDate || '9999-99-99';
          if (da !== db) return da.localeCompare(db);
          return a.dateDisplay.localeCompare(b.dateDisplay);
        }
        return a.windowOrder - b.windowOrder;
      });
  }, [reservations, filter, sortBy, search]);

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    onUpdateReservation(editing);
    setEditing(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fVenue.trim()) return;
    const loc = fLocation.trim() || 'Cotswolds, United Kingdom';
    const item: Reservation = {
      id: makeId('res'),
      done: Boolean(fCode.trim()),
      bookingWindow: fWindow.trim() || 'Flexible',
      windowOrder: reservations.length + 10,
      windowPhase: fCode.trim() ? 'booked' : 'flexible',
      tripDate: fTripDate,
      dateDisplay: fDateDisplay.trim() || fTripDate || 'Flexible',
      category: fCategory.trim() || 'Reservation',
      venue: fVenue.trim(),
      location: loc,
      mapQuery: `${fVenue.trim()}, ${loc}`,
      phone: fPhone.trim() || undefined,
      website: fWebsite.trim() || undefined,
      confirmationCode: fCode.trim(),
      notes: fNotes.trim(),
      isCustom: true,
    };
    onAddReservation(item);
    setFVenue('');
    setFDateDisplay('');
    setFLocation('');
    setFPhone('');
    setFWebsite('');
    setFCode('');
    setFNotes('');
    setShowAdd(false);
  };

  const pct = stats.total > 0 ? Math.round((stats.booked / stats.total) * 100) : 0;

  return (
    <div>
      {/* Summary Strip */}
      <div className="stats-strip">
        <div className="stat-tile">
          <div className="stat-label">Booked Progress</div>
          <div className="stat-value">
            {stats.booked} / {stats.total}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Open Now (Mid-Dec)</div>
          <div className="stat-value" style={{ color: stats.openNowRemaining > 0 ? 'var(--hearth)' : 'var(--forest)' }}>
            {stats.openNowRemaining}
          </div>
          <div className="stat-sub">3 Michelin stars + car</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Jan 2027 Window</div>
          <div className="stat-value">{stats.janRemaining}</div>
          <div className="stat-sub">Sunday roasts & top pubs</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Feb 2027 Window</div>
          <div className="stat-value">{stats.febRemaining}</div>
          <div className="stat-sub">Palaces, NT & village pubs</div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="filter-toolbar">
        <div className="filter-pills">
          {(
            [
              ['all', `All (${reservations.length})`],
              ['todo', `To Book (${stats.total - stats.booked})`],
              ['open_now', `Open Now (${reservations.filter((r) => r.windowPhase === 'open_now').length})`],
              ['michelin', 'Michelin & Highlights'],
              ['done', `Booked (${stats.booked})`],
            ] as [FilterKind, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`filter-pill ${filter === key ? 'active' : ''}`}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--ink-muted)',
              }}
            />
            <input
              type="search"
              className="input"
              style={{ paddingLeft: 32, paddingTop: 7, paddingBottom: 7, width: 200 }}
              placeholder="Search venues..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="select"
            style={{ width: 'auto', paddingTop: 7, paddingBottom: 7, fontSize: '0.84rem' }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKind)}
            aria-label="Sort reservations"
          >
            <option value="booking_window">Sort: Booking Window</option>
            <option value="trip_date">Sort: Trip Date</option>
          </select>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
            <Plus size={15} />
            <span>Add Booking</span>
          </button>
        </div>
      </div>

      {/* Reservation Cards */}
      <div className="reservation-list">
        {filtered.map((res) => {
          const phase = PHASE_BADGE[res.windowPhase];
          const isHighlighted = highlightedId === res.id;

          return (
            <article
              key={res.id}
              id={`reservation-${res.id}`}
              className={`reservation-card ${res.done ? 'is-done' : ''}`}
              style={
                isHighlighted
                  ? { boxShadow: '0 0 0 2px var(--forest), var(--shadow-md)' }
                  : undefined
              }
            >
              <button
                type="button"
                className={`check-circle ${res.done ? 'checked' : ''}`}
                onClick={() => onToggleDone(res.id)}
                aria-label={`Mark ${res.venue} as ${res.done ? 'not booked' : 'booked'}`}
                title={res.done ? 'Booked — tap to uncheck' : 'Tap to mark booked'}
              >
                {res.done && <Check size={15} strokeWidth={3} />}
              </button>

              <div className="reservation-body">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <span className={`badge ${res.done ? 'badge-forest' : phase.className}`}>
                    {res.done ? 'Booked' : res.bookingWindow}
                  </span>
                  <span className="badge badge-stone">{res.category}</span>
                  {res.isMichelin && (
                    <span className="badge badge-hearth">
                      <Star size={11} fill="currentColor" />1 Michelin Star
                    </span>
                  )}
                </div>

                <div>
                  <h3
                    style={{
                      fontSize: '1.12rem',
                      textDecoration: res.done ? 'none' : 'none',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {res.venue}
                  </h3>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '4px 14px',
                      marginTop: 4,
                      fontSize: '0.84rem',
                      color: 'var(--ink-secondary)',
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                      <Calendar size={13} color="var(--forest)" />
                      {res.dateDisplay}
                    </span>
                    <span style={{ color: 'var(--ink-muted)' }}>{res.location}</span>
                  </div>
                </div>

                {res.confirmationCode && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono-chip">
                      Ref: {res.confirmationCode}
                      <button
                        type="button"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 2,
                          display: 'inline-flex',
                          color: 'var(--forest)',
                        }}
                        onClick={() => onCopyText(res.confirmationCode, `${res.venue} confirmation`)}
                        title="Copy confirmation reference"
                      >
                        <Copy size={13} />
                      </button>
                    </span>
                  </div>
                )}

                {res.notes && (
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{res.notes}</p>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                  <a
                    href={googleMapsDirectionsUrl(res.mapQuery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-maps btn-sm"
                  >
                    <Navigation size={13} />
                    <span>Navigate</span>
                  </a>

                  {res.website && (
                    <a
                      href={normalizeUrl(res.website)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      <ExternalLink size={13} />
                      <span>Book / Website</span>
                    </a>
                  )}

                  {res.phone && (
                    <a href={telHref(res.phone)} className="btn btn-secondary btn-sm">
                      <Phone size={13} />
                      <span>{res.phone}</span>
                    </a>
                  )}

                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => setEditing({ ...res })}
                  >
                    <Edit3 size={13} />
                    <span>{res.confirmationCode ? 'Edit Ref / Details' : '+ Add Confirmation #'}</span>
                  </button>

                  {res.isCustom && (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => onDeleteReservation(res.id)}
                      title="Delete custom reservation"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="card card-padded" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
            No reservations match this filter.
          </div>
        )}
      </div>

      {/* Edit Reservation Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Update Reservation</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setEditing(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field-group">
                <span className="field-label">Venue / Attraction</span>
                <input
                  className="input"
                  value={editing.venue}
                  onChange={(e) => setEditing({ ...editing, venue: e.target.value })}
                  required
                />
              </label>

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Confirmation Code / Seat #</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editing.confirmationCode}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        confirmationCode: e.target.value,
                        done: e.target.value.trim() ? true : editing.done,
                      })
                    }
                    placeholder="e.g. RES-84920 or Seat LL7"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Date & Confirmed Time</span>
                  <input
                    className="input"
                    value={editing.dateDisplay}
                    onChange={(e) => setEditing({ ...editing, dateDisplay: e.target.value })}
                  />
                </label>
              </div>

              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Phone</span>
                  <input
                    className="input"
                    value={editing.phone || ''}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Website</span>
                  <input
                    className="input"
                    value={editing.website || ''}
                    onChange={(e) => setEditing({ ...editing, website: e.target.value })}
                  />
                </label>
              </div>

              <label className="field-group">
                <span className="field-label">Booking Notes</span>
                <textarea
                  className="textarea"
                  value={editing.notes}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={editing.done}
                  onChange={(e) => setEditing({ ...editing, done: e.target.checked })}
                />
                Mark reservation as Booked / Confirmed
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Reservation Modal */}
      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Add Reservation</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setShowAdd(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Venue / Booking Name *</span>
                  <input
                    className="input"
                    required
                    value={fVenue}
                    onChange={(e) => setFVenue(e.target.value)}
                    placeholder="e.g. The Feathered Nest"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Category</span>
                  <input
                    className="input"
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value)}
                    placeholder="Lunch, Dinner, Timed Entry..."
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Trip Date</span>
                  <input
                    type="date"
                    className="input"
                    value={fTripDate}
                    onChange={(e) => setFTripDate(e.target.value)}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Date & Time Label</span>
                  <input
                    className="input"
                    value={fDateDisplay}
                    onChange={(e) => setFDateDisplay(e.target.value)}
                    placeholder="e.g. Tue, Mar 16 at 7:00 PM"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Location</span>
                  <input
                    className="input"
                    value={fLocation}
                    onChange={(e) => setFLocation(e.target.value)}
                    placeholder="Village / Town, UK"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Booking Window</span>
                  <input
                    className="input"
                    value={fWindow}
                    onChange={(e) => setFWindow(e.target.value)}
                    placeholder="e.g. 4 weeks prior"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Confirmation Code (Optional)</span>
                  <input
                    className="input"
                    value={fCode}
                    onChange={(e) => setFCode(e.target.value)}
                    placeholder="Booking reference"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Phone (Optional)</span>
                  <input
                    className="input"
                    value={fPhone}
                    onChange={(e) => setFPhone(e.target.value)}
                    placeholder="+44 ..."
                  />
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Website (Optional)</span>
                <input
                  className="input"
                  value={fWebsite}
                  onChange={(e) => setFWebsite(e.target.value)}
                  placeholder="https://..."
                />
              </label>
              <label className="field-group">
                <span className="field-label">Notes</span>
                <textarea
                  className="textarea"
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Add Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
