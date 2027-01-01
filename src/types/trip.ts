export type ActiveTab = 'daily' | 'reservations' | 'logistics';

export type StopKind = 'activity' | 'lunch' | 'dinner' | 'event' | 'provisions' | 'spirits' | 'transit';

export interface DriveLeg {
  leaveBy?: string;
  leaveFrom?: string;
  duration: string;
  note?: string;
  isTimeSensitive?: boolean;
}

export interface DayStop {
  id: string;
  kind: StopKind;
  time?: string;
  title: string;
  subtitle?: string;
  locationLabel: string;
  mapQuery: string;
  description: string;
  physicalNote?: string;
  hoursNote?: string;
  phone?: string;
  website?: string;
  reservationId?: string;
  completed?: boolean;
  userNotes?: string;
  isCustom?: boolean;
  driveFromPrev?: DriveLeg;
}

export interface TripDay {
  dayNumber: number;
  date: string; // YYYY-MM-DD
  title: string;
  leaveBaseBy?: string;
  driveSummary: string;
  festivalWarning?: string;
  stops: DayStop[];
  returnLeg?: DriveLeg;
}

export type WindowPhase = 'booked' | 'open_now' | 'jan_2027' | 'feb_2027' | 'flexible';

export interface Reservation {
  id: string;
  done: boolean;
  bookingWindow: string;
  windowOrder: number;
  windowPhase: WindowPhase;
  tripDate: string; // YYYY-MM-DD or '' for flexible
  dateDisplay: string;
  category: string;
  venue: string;
  location: string;
  mapQuery: string;
  phone?: string;
  website?: string;
  confirmationCode: string;
  notes: string;
  isMichelin?: boolean;
  isCustom?: boolean;
}

export interface FlightLeg {
  id: string;
  direction: 'departure' | 'return' | 'connection';
  label: string;
  airline: string;
  flightNumber: string;
  date: string;
  departureAirport: string;
  departureTime: string;
  arrivalAirport: string;
  arrivalTime: string;
  terminal: string;
  seat: string;
  confirmationCode: string;
  notes: string;
}

export interface CarRentalItem {
  id: string;
  role: 'primary' | 'backup' | 'other';
  provider: string;
  vehicle: string;
  transmission: string;
  registrationPlate: string;
  confirmationCode: string;
  pickupDateTime: string;
  pickupLocation: string;
  pickupMapQuery: string;
  dropoffDateTime: string;
  dropoffLocation: string;
  phone: string;
  website: string;
  notes: string;
}

export interface VillaAccess {
  propertyName: string;
  address: string;
  mapQuery: string;
  keyBoxCode: string;
  keyBoxLocation: string;
  wifiNetwork: string;
  wifiPassword: string;
  checkIn: string;
  checkOut: string;
  hostName: string;
  hostPhone: string;
  parkingNotes: string;
  notes: string;
}

export interface TripState {
  version: number;
  updatedAt: string;
  days: TripDay[];
  reservations: Reservation[];
  villa: VillaAccess;
  flights: FlightLeg[];
  carRentals: CarRentalItem[];
}

export interface SyncConfig {
  syncUrl: string;
  syncPasscode: string;
  lastSyncedAt: string;
}

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';
