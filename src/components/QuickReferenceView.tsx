import React, { useState } from 'react';
import {
  Calendar,
  Car,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  Plane,
  Plus,
  Recycle,
  ShieldCheck,
  Trash2,
  Utensils,
  Wifi,
  X,
} from 'lucide-react';
import type { CarRentalItem, FlightLeg, VillaAccess } from '../types/trip';
import { googleMapsDirectionsUrl, normalizeUrl, telHref } from '../utils/maps';
import { makeId } from '../utils/storage';

interface QuickReferenceViewProps {
  villa: VillaAccess;
  flights: FlightLeg[];
  carRentals: CarRentalItem[];
  onUpdateVilla: (villa: VillaAccess) => void;
  onUpdateFlights: (flights: FlightLeg[]) => void;
  onUpdateCarRentals: (cars: CarRentalItem[]) => void;
  onCopyText: (text: string, label: string) => void;
}

export const QuickReferenceView: React.FC<QuickReferenceViewProps> = ({
  villa,
  flights,
  carRentals,
  onUpdateVilla,
  onUpdateFlights,
  onUpdateCarRentals,
  onCopyText,
}) => {
  const [showWifiPassword, setShowWifiPassword] = useState(true);
  const [editingVilla, setEditingVilla] = useState<VillaAccess | null>(null);
  const [editingFlight, setEditingFlight] = useState<FlightLeg | null>(null);
  const [editingCar, setEditingCar] = useState<CarRentalItem | null>(null);

  const openNewFlight = () => {
    setEditingFlight({
      id: makeId('flt'),
      direction: 'connection',
      label: 'Additional Flight Leg',
      airline: '',
      flightNumber: '',
      date: '',
      departureAirport: '',
      departureTime: '',
      arrivalAirport: '',
      arrivalTime: '',
      terminal: '',
      seat: '',
      confirmationCode: '',
      notes: '',
    });
  };

  const openNewCar = () => {
    setEditingCar({
      id: makeId('car'),
      role: 'other',
      provider: '',
      vehicle: '',
      transmission: 'Manual',
      registrationPlate: '',
      confirmationCode: '',
      pickupDateTime: '',
      pickupLocation: '',
      pickupMapQuery: '',
      dropoffDateTime: '',
      dropoffLocation: '',
      phone: '',
      website: '',
      notes: '',
    });
  };

  const saveVilla = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVilla) return;
    onUpdateVilla({
      ...editingVilla,
      mapQuery: editingVilla.address.trim() || editingVilla.mapQuery,
    });
    setEditingVilla(null);
  };

  const saveFlight = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFlight) return;
    const exists = flights.some((f) => f.id === editingFlight.id);
    onUpdateFlights(
      exists
        ? flights.map((f) => (f.id === editingFlight.id ? editingFlight : f))
        : [...flights, editingFlight]
    );
    setEditingFlight(null);
  };

  const deleteFlight = (id: string) => {
    onUpdateFlights(flights.filter((f) => f.id !== id));
  };

  const saveCar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCar) return;
    const updated: CarRentalItem = {
      ...editingCar,
      pickupMapQuery: editingCar.pickupMapQuery.trim() || editingCar.pickupLocation.trim(),
    };
    const exists = carRentals.some((c) => c.id === updated.id);
    onUpdateCarRentals(
      exists ? carRentals.map((c) => (c.id === updated.id ? updated : c)) : [...carRentals, updated]
    );
    setEditingCar(null);
  };

  const deleteCar = (id: string) => {
    onUpdateCarRentals(carRentals.filter((c) => c.id !== id));
  };

  return (
    <div className="vault-grid">
      {/* 1. HOME BASE, VILLA KEY BOX CODE & WI-FI */}
      <section className="card card-padded vault-card-full" aria-labelledby="villa-vault-heading">
        <div className="section-head">
          <div className="section-title-row">
            <Home size={20} color="var(--forest)" />
            <div>
              <h2 id="villa-vault-heading" style={{ fontSize: '1.3rem' }}>
                {villa.propertyName}
              </h2>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                Home Base · Cottage Access, Key Box & Wi-Fi
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a
              href={googleMapsDirectionsUrl(villa.mapQuery || villa.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-maps btn-sm"
            >
              <Navigation size={14} />
              <span>Navigate to Cottage</span>
            </a>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onCopyText(villa.address, 'Home Base address')}
            >
              <Copy size={14} />
              <span>Copy Address</span>
            </button>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => setEditingVilla({ ...villa })}
            >
              <Edit3 size={14} />
              <span>Edit Codes & Info</span>
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: '0.93rem',
            fontWeight: 500,
            color: 'var(--ink-primary)',
            padding: '10px 13px',
            borderRadius: 10,
            background: 'var(--forest-soft)',
            border: '1px solid var(--forest-border)',
          }}
        >
          <MapPin size={16} color="var(--forest)" style={{ flexShrink: 0 }} />
          <span>{villa.address}</span>
        </div>

        {/* Dedicated Key Box Code + Wi-Fi Network + Wi-Fi Password Tiles */}
        <div className="code-vault-grid">
          {/* Villa Key Box Code */}
          <div className="code-tile">
            <div className="code-tile-label">
              <KeyRound size={14} color="var(--honey)" />
              Villa Key Box Code
            </div>
            <div>
              {villa.keyBoxCode ? (
                <div className="code-tile-value">{villa.keyBoxCode}</div>
              ) : (
                <div className="code-tile-empty">Tap Edit to enter key box PIN</div>
              )}
              {villa.keyBoxLocation && (
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  {villa.keyBoxLocation}
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {villa.keyBoxCode ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onCopyText(villa.keyBoxCode, 'Key Box Code')}
                >
                  <Copy size={13} />
                  <span>Copy Code</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setEditingVilla({ ...villa })}
                >
                  <Plus size={13} />
                  <span>Add Code</span>
                </button>
              )}
            </div>
          </div>

          {/* Villa Wi-Fi Network */}
          <div className="code-tile">
            <div className="code-tile-label">
              <Wifi size={14} color="var(--forest)" />
              Villa Wi-Fi Network
            </div>
            <div>
              {villa.wifiNetwork ? (
                <div className="code-tile-value">{villa.wifiNetwork}</div>
              ) : (
                <div className="code-tile-empty">Tap Edit to enter Wi-Fi name</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {villa.wifiNetwork ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onCopyText(villa.wifiNetwork, 'Wi-Fi Network')}
                >
                  <Copy size={13} />
                  <span>Copy Network</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setEditingVilla({ ...villa })}
                >
                  <Plus size={13} />
                  <span>Add Network</span>
                </button>
              )}
            </div>
          </div>

          {/* Villa Wi-Fi Password */}
          <div className="code-tile">
            <div className="code-tile-label">
              <ShieldCheck size={14} color="var(--forest)" />
              Villa Wi-Fi Password
            </div>
            <div>
              {villa.wifiPassword ? (
                <div className="code-tile-value">
                  {showWifiPassword ? villa.wifiPassword : '••••••••••••'}
                </div>
              ) : (
                <div className="code-tile-empty">Tap Edit to enter Wi-Fi password</div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {villa.wifiPassword ? (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onCopyText(villa.wifiPassword, 'Wi-Fi Password')}
                  >
                    <Copy size={13} />
                    <span>Copy PW</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => setShowWifiPassword((v) => !v)}
                    aria-label={showWifiPassword ? 'Hide password' : 'Show password'}
                  >
                    {showWifiPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={() => setEditingVilla({ ...villa })}
                >
                  <Plus size={13} />
                  <span>Add PW</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Additional Stay Details */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px 20px',
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '0.85rem',
            color: 'var(--ink-secondary)',
          }}
        >
          <span>
            <strong>Check-in:</strong> {villa.checkIn || 'TBD'}
          </span>
          <span>
            <strong>Check-out:</strong> {villa.checkOut || 'TBD'}
          </span>
          {villa.hostName && (
            <span>
              <strong>Host:</strong> {villa.hostName}
            </span>
          )}
          {villa.hostPhone && (
            <a
              href={telHref(villa.hostPhone)}
              style={{ color: 'var(--forest)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Phone size={13} />
              {villa.hostPhone}
            </a>
          )}
        </div>
        {villa.notes && (
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', marginTop: 8 }}>{villa.notes}</p>
        )}
      </section>

      {/* 2. FLIGHTS (DEPARTURE & RETURN) */}
      <section className="card card-padded" aria-labelledby="flights-heading">
        <div className="section-head">
          <div className="section-title-row">
            <Plane size={19} color="var(--forest)" />
            <h2 id="flights-heading" style={{ fontSize: '1.22rem' }}>
              Flights (Departure & Return)
            </h2>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={openNewFlight}>
            <Plus size={14} />
            <span>Add Flight</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {flights.map((flt) => {
            const hasDetails = Boolean(flt.airline || flt.flightNumber || flt.confirmationCode);
            return (
              <div
                key={flt.id}
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: 'var(--surface-muted)',
                  border: '1px solid var(--border-stone)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <span
                      className={`badge ${
                        flt.direction === 'departure'
                          ? 'badge-forest'
                          : flt.direction === 'return'
                            ? 'badge-honey'
                            : 'badge-slate'
                      }`}
                    >
                      {flt.direction === 'departure'
                        ? 'Departure'
                        : flt.direction === 'return'
                          ? 'Return'
                          : 'Connection'}
                    </span>
                    <h3 style={{ fontSize: '1.02rem', marginTop: 6 }}>
                      {flt.airline || flt.flightNumber
                        ? `${flt.airline} ${flt.flightNumber}`.trim()
                        : flt.label}
                    </h3>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setEditingFlight({ ...flt })}
                    >
                      <Edit3 size={13} />
                      <span>{hasDetails ? 'Edit' : 'Enter Flight'}</span>
                    </button>
                    {flt.direction === 'connection' && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => deleteFlight(flt.id)}
                        title="Remove flight"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
                  {flt.departureAirport || 'Origin Airport TBD'} → {flt.arrivalAirport || 'Arrival Airport TBD'}
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '4px 14px',
                    fontSize: '0.82rem',
                    color: 'var(--ink-secondary)',
                  }}
                >
                  {flt.date && <span>Date: {flt.date}</span>}
                  {flt.departureTime && <span>Departs: {flt.departureTime}</span>}
                  {flt.arrivalTime && <span>Arrives: {flt.arrivalTime}</span>}
                  {flt.terminal && <span>Terminal: {flt.terminal}</span>}
                  {flt.seat && <span>Seat: {flt.seat}</span>}
                </div>

                {flt.confirmationCode && (
                  <div>
                    <span className="mono-chip">
                      PNR: {flt.confirmationCode}
                      <button
                        type="button"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          padding: 2,
                          display: 'inline-flex',
                          color: 'var(--forest)',
                        }}
                        onClick={() => onCopyText(flt.confirmationCode, `${flt.label} PNR`)}
                      >
                        <Copy size={13} />
                      </button>
                    </span>
                  </div>
                )}

                {flt.notes && (
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{flt.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. CAR RENTALS & VEHICLES */}
      <section className="card card-padded" aria-labelledby="cars-heading">
        <div className="section-head">
          <div className="section-title-row">
            <Car size={19} color="var(--forest)" />
            <h2 id="cars-heading" style={{ fontSize: '1.22rem' }}>
              Car Rentals & Vehicles
            </h2>
          </div>
          <button type="button" className="btn btn-soft btn-sm" onClick={openNewCar}>
            <Plus size={14} />
            <span>Add Vehicle</span>
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {carRentals.map((car) => (
            <div
              key={car.id}
              style={{
                padding: 14,
                borderRadius: 12,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border-stone)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className={`badge ${car.role === 'primary' ? 'badge-forest' : 'badge-stone'}`}>
                      {car.role === 'primary'
                        ? 'Primary Rental'
                        : car.role === 'backup'
                          ? 'Backup Rental'
                          : 'Vehicle'}
                    </span>
                    {car.transmission && (
                      <span className="badge badge-honey">{car.transmission}</span>
                    )}
                  </div>
                  <h3 style={{ fontSize: '1.04rem', marginTop: 6 }}>
                    {car.provider} — {car.vehicle}
                  </h3>
                </div>

                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setEditingCar({ ...car })}
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                  {car.role === 'other' && (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => deleteCar(car.id)}
                      title="Delete vehicle"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                <span>
                  <strong>Pickup:</strong> {car.pickupDateTime || 'TBD'} · {car.pickupLocation || 'TBD'}
                </span>
                <span>
                  <strong>Return:</strong> {car.dropoffDateTime || 'TBD'} · {car.dropoffLocation || 'TBD'}
                </span>
                {car.registrationPlate && (
                  <span>
                    <strong>UK Plate:</strong>{' '}
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {car.registrationPlate}
                    </span>
                  </span>
                )}
              </div>

              {car.confirmationCode && (
                <div>
                  <span className="mono-chip">
                    Conf: {car.confirmationCode}
                    <button
                      type="button"
                      style={{
                        border: 'none',
                        background: 'transparent',
                        padding: 2,
                        display: 'inline-flex',
                        color: 'var(--forest)',
                      }}
                      onClick={() => onCopyText(car.confirmationCode, `${car.provider} confirmation`)}
                    >
                      <Copy size={13} />
                    </button>
                  </span>
                </div>
              )}

              {car.notes && (
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{car.notes}</p>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
                {(car.pickupMapQuery || car.pickupLocation) && (
                  <a
                    href={googleMapsDirectionsUrl(car.pickupMapQuery || car.pickupLocation)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-maps btn-sm"
                  >
                    <Navigation size={13} />
                    <span>Pickup Maps</span>
                  </a>
                )}
                {car.website && (
                  <a
                    href={normalizeUrl(car.website)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    <ExternalLink size={13} />
                    <span>Website</span>
                  </a>
                )}
                {car.phone && (
                  <a href={telHref(car.phone)} className="btn btn-secondary btn-sm">
                    <Phone size={13} />
                    <span>{car.phone}</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. LOCAL EVENING PUBS (MINSTER LOVELL) */}
      <section className="card card-padded vault-card-full" aria-labelledby="local-pubs-heading">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div className="section-title-row">
            <Utensils size={19} color="var(--forest)" />
            <div>
              <h2 id="local-pubs-heading" style={{ fontSize: '1.22rem' }}>
                Local Evening Pubs · Minster Lovell
              </h2>
              <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
                Relaxed nearby options for easy village drinks & suppers
              </div>
            </div>
          </div>
        </div>

        <div className="field-grid two-col">
          {/* The Old Swan & Minster Mill */}
          <div
            style={{
              padding: 15,
              borderRadius: 12,
              background: 'var(--surface-muted)',
              border: '1px solid var(--border-stone)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ fontWeight: 700, color: 'var(--forest)', fontSize: '0.98rem' }}>
                  The Old Swan & Minster Mill
                </div>
                <span className="badge badge-forest">Walking Distance</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Old Minster, Minster Lovell, Witney OX29 0RN
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                Historic village inn right along the River Windrush — ideal for relaxed local
                evening drinks or light suppers without getting in the car.
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <a
                href={googleMapsDirectionsUrl(
                  'The Old Swan, Old Minster, Minster Lovell, Witney, United Kingdom'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-maps btn-sm"
              >
                <Navigation size={13} />
                <span>Maps</span>
              </a>
              <a href="tel:+441993774441" className="btn btn-secondary btn-sm">
                <Phone size={13} />
                <span>+44 1993 774441</span>
              </a>
              <a
                href="https://oldswanminsterlovell.co.uk"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={13} />
                <span>Website</span>
              </a>
            </div>
          </div>

          {/* The White Hart */}
          <div
            style={{
              padding: 15,
              borderRadius: 12,
              background: 'var(--surface-muted)',
              border: '1px solid var(--border-stone)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ fontWeight: 700, color: 'var(--forest)', fontSize: '0.98rem' }}>
                  The White Hart
                </div>
                <span className="badge badge-honey">Closed Mon–Tue</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Burford Rd, Minster Lovell, Witney OX29 0RA, United Kingdom
              </div>
              <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                Well-loved Minster Lovell village gastropub on Burford Road. Open Wed–Sun from
                12:00 PM (Food: Wed–Fri 12–2:30 &amp; 5:30–8:30, Sat 12–8:30, Sun 12–4).
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <a
                href={googleMapsDirectionsUrl(
                  'The White Hart, Burford Rd, Minster Lovell, Witney OX29 0RA, United Kingdom'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-maps btn-sm"
              >
                <Navigation size={13} />
                <span>Maps</span>
              </a>
              <a href="tel:+441993778629" className="btn btn-secondary btn-sm">
                <Phone size={13} />
                <span>+44 1993 778629</span>
              </a>
              <a
                href="https://www.whitehartminsterlovell.co.uk/"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={13} />
                <span>Website</span>
              </a>
              <a
                href="https://ordertab.menu/whitehartminsterlovell/bookings"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-soft btn-sm"
              >
                <span>Book Table</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. TRASH & RECYCLING RULES + MARCH 2027 SCHEDULE */}
      <section className="card card-padded vault-card-full" aria-labelledby="bins-heading">
        <div className="section-head" style={{ marginBottom: 12 }}>
          <div className="section-title-row">
            <Recycle size={20} color="var(--forest)" />
            <div>
              <h2 id="bins-heading" style={{ fontSize: '1.22rem' }}>
                Trash &amp; Recycling · March 2027 Schedule
              </h2>
              <div style={{ fontSize: '0.83rem', color: 'var(--ink-muted)' }}>
                West Oxfordshire District Council (REF: Thursday 1) · Put bins out by 6:00 AM (Wed night)
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <a
              href="https://westoxon.gov.uk/media/1yger4xu/thursday-1.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <ExternalLink size={13} />
              <span>2026–27 WODC PDF</span>
            </a>
            <a
              href="https://www.westoxon.gov.uk/bins-and-recycling/check-your-collection-day/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft btn-sm"
            >
              <span>Check Postcode</span>
            </a>
          </div>
        </div>

        {/* Exact 2 Collection Days During Trip */}
        <div className="field-grid two-col" style={{ marginBottom: 14 }}>
          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: '#efede8',
              border: '1px solid #cfc9be',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.94rem' }}>
                <Calendar size={15} color="var(--ink-primary)" />
                Thu, March 11, 2027
              </span>
              <span className="badge badge-stone">Grey Week</span>
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
              Put out: Grey Rubbish Bin + Food Waste Caddy
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              <Clock size={13} />
              Set out Wed evening, Mar 10 (collected from 6:00 AM Thu)
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderRadius: 12,
              background: 'var(--forest-soft)',
              border: '1px solid var(--forest-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.94rem', color: 'var(--forest)' }}>
                <Calendar size={15} color="var(--forest)" />
                Thu, March 18, 2027
              </span>
              <span className="badge badge-forest">Green Week</span>
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--forest)' }}>
              Put out: Blue-Lidded Recycling + Black Glass Box + Food Caddy
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
              <Clock size={13} />
              Set out Wed evening, Mar 17 (collected from 6:00 AM Thu)
            </div>
          </div>
        </div>

        {/* Simplified 4-Bin Cheat Sheet */}
        <div className="field-grid two-col">
          <div className="code-tile" style={{ background: '#edf3f8', borderColor: '#c9dce9' }}>
            <div className="code-tile-label" style={{ color: 'var(--slate-blue)' }}>
              Blue-Lidded Bin · Dry Recycling (Mar 18)
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
              <strong>Keep items loose (no bin bags).</strong> Paper, cardboard, envelopes, tins,
              cans, clean foil, empty aerosols, cartons, plastic bottles (with tops/sprays), plastic
              pots, tubs &amp; food trays.
              <div style={{ marginTop: 5, color: 'var(--slate-blue)', fontSize: '0.81rem' }}>
                <strong>Updated 2026–27 rule:</strong> Clean plastic bags, foil-lined pouches, cling
                film &amp; bubble wrap are now accepted here too.
              </div>
            </div>
          </div>

          <div className="code-tile">
            <div className="code-tile-label" style={{ color: 'var(--ink-primary)' }}>
              Black Box · Glass Only (Mar 18)
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              <strong>Glass bottles &amp; jars</strong> (wine/whisky bottles, jam &amp; sauce jars).
              Remove metal lids and drop metal lids into the <strong>blue-lidded recycling bin</strong>{' '}
              instead.
            </div>
          </div>

          <div className="code-tile" style={{ background: 'var(--forest-soft)', borderColor: 'var(--forest-border)' }}>
            <div className="code-tile-label" style={{ color: 'var(--forest)' }}>
              Food Waste Caddy · Every Thu (Mar 11 &amp; Mar 18)
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-primary)', lineHeight: 1.55 }}>
              All raw &amp; cooked food scraps, meat, fish, bones, tea bags, coffee grounds, dairy,
              and veg peelings (no packaging). Line the kitchen caddy with compostable bags,
              newspaper, an old plastic bag, or loose — empty into the outdoor black caddy.
            </div>
          </div>

          <div className="code-tile" style={{ background: '#f2efea', borderColor: '#d7d1c6' }}>
            <div className="code-tile-label" style={{ color: 'var(--hearth)' }}>
              Grey Bin · General Rubbish (Mar 11)
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
              Everything non-recyclable: <strong>crisp packets</strong>,{' '}
              <strong>sweet/chocolate wrappers</strong>, cellophane, tissues/napkins, hard plastics
              (plant pots, toys), and food-soiled packaging.
            </div>
          </div>
        </div>

        <div
          style={{
            marginTop: 12,
            paddingTop: 10,
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: '6px 16px',
            fontSize: '0.8rem',
            color: 'var(--ink-muted)',
          }}
        >
          <span>
            WODC Bins Help:{' '}
            <a href="tel:+441993861000" style={{ color: 'var(--forest)', fontWeight: 600 }}>
              01993 861000
            </a>{' '}
            (lids must be closed; no extra bags beside bin)
          </span>
          <span>
            UK Emergency: <strong>999</strong> (or 112) · Non-emergency: <strong>101</strong> · Base:{' '}
            <strong>OX29 0RS</strong>
          </span>
        </div>
      </section>

      {/* EDIT VILLA MODAL */}
      {editingVilla && (
        <div className="modal-backdrop" onClick={() => setEditingVilla(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Edit Cottage Access & Codes</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setEditingVilla(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveVilla} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label className="field-group">
                <span className="field-label">Property Name</span>
                <input
                  className="input"
                  value={editingVilla.propertyName}
                  onChange={(e) => setEditingVilla({ ...editingVilla, propertyName: e.target.value })}
                />
              </label>
              <label className="field-group">
                <span className="field-label">Full Address (used for Navigate Home)</span>
                <input
                  className="input"
                  value={editingVilla.address}
                  onChange={(e) => setEditingVilla({ ...editingVilla, address: e.target.value })}
                />
              </label>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Villa Key Box Code</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingVilla.keyBoxCode}
                    onChange={(e) => setEditingVilla({ ...editingVilla, keyBoxCode: e.target.value })}
                    placeholder="e.g. 4829#"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Key Box Location Note</span>
                  <input
                    className="input"
                    value={editingVilla.keyBoxLocation}
                    onChange={(e) => setEditingVilla({ ...editingVilla, keyBoxLocation: e.target.value })}
                    placeholder="e.g. Right of front stone porch"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Villa Wi-Fi Network (SSID)</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingVilla.wifiNetwork}
                    onChange={(e) => setEditingVilla({ ...editingVilla, wifiNetwork: e.target.value })}
                    placeholder="e.g. LittleMinster_5G"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Villa Wi-Fi Password</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingVilla.wifiPassword}
                    onChange={(e) => setEditingVilla({ ...editingVilla, wifiPassword: e.target.value })}
                    placeholder="Wi-Fi password"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Check-In</span>
                  <input
                    className="input"
                    value={editingVilla.checkIn}
                    onChange={(e) => setEditingVilla({ ...editingVilla, checkIn: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Check-Out</span>
                  <input
                    className="input"
                    value={editingVilla.checkOut}
                    onChange={(e) => setEditingVilla({ ...editingVilla, checkOut: e.target.value })}
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Host / Property Contact Name</span>
                  <input
                    className="input"
                    value={editingVilla.hostName}
                    onChange={(e) => setEditingVilla({ ...editingVilla, hostName: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Host Phone</span>
                  <input
                    className="input"
                    value={editingVilla.hostPhone}
                    onChange={(e) => setEditingVilla({ ...editingVilla, hostPhone: e.target.value })}
                    placeholder="+44 ..."
                  />
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Notes</span>
                <textarea
                  className="textarea"
                  value={editingVilla.notes}
                  onChange={(e) => setEditingVilla({ ...editingVilla, notes: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingVilla(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Cottage Info
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT FLIGHT MODAL */}
      {editingFlight && (
        <div className="modal-backdrop" onClick={() => setEditingFlight(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingFlight.label || 'Flight Details'}</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setEditingFlight(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveFlight} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Direction</span>
                  <select
                    className="select"
                    value={editingFlight.direction}
                    onChange={(e) =>
                      setEditingFlight({
                        ...editingFlight,
                        direction: e.target.value as FlightLeg['direction'],
                      })
                    }
                  >
                    <option value="departure">Departure (Outbound)</option>
                    <option value="return">Return (Homebound)</option>
                    <option value="connection">Connection / Other Leg</option>
                  </select>
                </label>
                <label className="field-group">
                  <span className="field-label">Date</span>
                  <input
                    type="date"
                    className="input"
                    value={editingFlight.date}
                    onChange={(e) => setEditingFlight({ ...editingFlight, date: e.target.value })}
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Airline</span>
                  <input
                    className="input"
                    value={editingFlight.airline}
                    onChange={(e) => setEditingFlight({ ...editingFlight, airline: e.target.value })}
                    placeholder="e.g. British Airways / United"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Flight Number</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingFlight.flightNumber}
                    onChange={(e) => setEditingFlight({ ...editingFlight, flightNumber: e.target.value })}
                    placeholder="e.g. BA 216"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Departure Airport</span>
                  <input
                    className="input"
                    value={editingFlight.departureAirport}
                    onChange={(e) =>
                      setEditingFlight({ ...editingFlight, departureAirport: e.target.value })
                    }
                    placeholder="e.g. IAD / SFO"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Arrival Airport</span>
                  <input
                    className="input"
                    value={editingFlight.arrivalAirport}
                    onChange={(e) =>
                      setEditingFlight({ ...editingFlight, arrivalAirport: e.target.value })
                    }
                    placeholder="e.g. London Heathrow (LHR)"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Departure Time</span>
                  <input
                    className="input"
                    value={editingFlight.departureTime}
                    onChange={(e) =>
                      setEditingFlight({ ...editingFlight, departureTime: e.target.value })
                    }
                    placeholder="e.g. 6:30 PM"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Arrival Time</span>
                  <input
                    className="input"
                    value={editingFlight.arrivalTime}
                    onChange={(e) =>
                      setEditingFlight({ ...editingFlight, arrivalTime: e.target.value })
                    }
                    placeholder="e.g. 7:15 AM (+1)"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Confirmation / PNR Code</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingFlight.confirmationCode}
                    onChange={(e) =>
                      setEditingFlight({ ...editingFlight, confirmationCode: e.target.value })
                    }
                    placeholder="e.g. ABC123"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Terminal & Seat</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      className="input"
                      value={editingFlight.terminal}
                      onChange={(e) =>
                        setEditingFlight({ ...editingFlight, terminal: e.target.value })
                      }
                      placeholder="T5"
                    />
                    <input
                      className="input"
                      value={editingFlight.seat}
                      onChange={(e) => setEditingFlight({ ...editingFlight, seat: e.target.value })}
                      placeholder="14A"
                    />
                  </div>
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Notes</span>
                <textarea
                  className="textarea"
                  value={editingFlight.notes}
                  onChange={(e) => setEditingFlight({ ...editingFlight, notes: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingFlight(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Flight
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT CAR RENTAL MODAL */}
      {editingCar && (
        <div className="modal-backdrop" onClick={() => setEditingCar(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Car Rental & Vehicle Details</h3>
              <button
                type="button"
                className="btn btn-soft btn-icon"
                onClick={() => setEditingCar(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveCar} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Provider / Company *</span>
                  <input
                    className="input"
                    required
                    value={editingCar.provider}
                    onChange={(e) => setEditingCar({ ...editingCar, provider: e.target.value })}
                    placeholder="e.g. Turo UK / SIXT"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Vehicle Make & Model</span>
                  <input
                    className="input"
                    value={editingCar.vehicle}
                    onChange={(e) => setEditingCar({ ...editingCar, vehicle: e.target.value })}
                    placeholder="e.g. MINI Cooper (Manual)"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Confirmation Number</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingCar.confirmationCode}
                    onChange={(e) =>
                      setEditingCar({ ...editingCar, confirmationCode: e.target.value })
                    }
                    placeholder="Booking reference"
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">UK Registration Plate & Color</span>
                  <input
                    className="input"
                    style={{ fontFamily: 'var(--font-mono)' }}
                    value={editingCar.registrationPlate}
                    onChange={(e) =>
                      setEditingCar({ ...editingCar, registrationPlate: e.target.value })
                    }
                    placeholder="e.g. AB24 XYZ (British Racing Green)"
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Pickup Date & Time</span>
                  <input
                    className="input"
                    value={editingCar.pickupDateTime}
                    onChange={(e) => setEditingCar({ ...editingCar, pickupDateTime: e.target.value })}
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Pickup Location</span>
                  <input
                    className="input"
                    value={editingCar.pickupLocation}
                    onChange={(e) => setEditingCar({ ...editingCar, pickupLocation: e.target.value })}
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Return Date & Time</span>
                  <input
                    className="input"
                    value={editingCar.dropoffDateTime}
                    onChange={(e) =>
                      setEditingCar({ ...editingCar, dropoffDateTime: e.target.value })
                    }
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Return Location</span>
                  <input
                    className="input"
                    value={editingCar.dropoffLocation}
                    onChange={(e) =>
                      setEditingCar({ ...editingCar, dropoffLocation: e.target.value })
                    }
                  />
                </label>
              </div>
              <div className="field-grid two-col">
                <label className="field-group">
                  <span className="field-label">Host / Support Phone</span>
                  <input
                    className="input"
                    value={editingCar.phone}
                    onChange={(e) => setEditingCar({ ...editingCar, phone: e.target.value })}
                    placeholder="+44 ..."
                  />
                </label>
                <label className="field-group">
                  <span className="field-label">Website</span>
                  <input
                    className="input"
                    value={editingCar.website}
                    onChange={(e) => setEditingCar({ ...editingCar, website: e.target.value })}
                  />
                </label>
              </div>
              <label className="field-group">
                <span className="field-label">Notes</span>
                <textarea
                  className="textarea"
                  value={editingCar.notes}
                  onChange={(e) => setEditingCar({ ...editingCar, notes: e.target.value })}
                />
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingCar(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Vehicle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
