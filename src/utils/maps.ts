/**
 * Google Maps navigation URL builders.
 *
 * By omitting `origin`, Google Maps automatically uses the device's live GPS
 * ("Your location") on both iOS/Android mobile and desktop browsers — ideal
 * while driving around the Cotswolds!
 */

export const HOME_BASE_ADDRESS =
  'The Cottages, School Hill, Little Minster, Minster Lovell, Witney, OX29 0RS, United Kingdom';

export function googleMapsDirectionsUrl(destination: string): string {
  const clean = destination.trim() || HOME_BASE_ADDRESS;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(clean)}&travelmode=driving`;
}

export function googleMapsDayRouteUrl(stopQueries: string[], endAtHomeBase = true): string {
  const unique = stopQueries.map((s) => s.trim()).filter(Boolean);
  if (unique.length === 0) {
    return googleMapsDirectionsUrl(HOME_BASE_ADDRESS);
  }
  if (unique.length === 1 && !endAtHomeBase) {
    return googleMapsDirectionsUrl(unique[0]);
  }
  const destination = endAtHomeBase ? HOME_BASE_ADDRESS : unique[unique.length - 1];
  const waypoints = endAtHomeBase ? unique : unique.slice(0, -1);
  const params = new URLSearchParams({
    api: '1',
    destination,
    travelmode: 'driving',
  });
  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.join('|'));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function normalizeUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function telHref(phone?: string): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned ? `tel:${cleaned}` : '';
}

export function formatDayHeading(dateStr: string): {
  weekday: string;
  shortWeekday: string;
  dayNum: string;
  monthShort: string;
  full: string;
} {
  const dt = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(dt.getTime())) {
    return { weekday: '', shortWeekday: '', dayNum: '', monthShort: '', full: dateStr };
  }
  return {
    weekday: dt.toLocaleDateString('en-US', { weekday: 'long' }),
    shortWeekday: dt.toLocaleDateString('en-US', { weekday: 'short' }),
    dayNum: String(dt.getDate()),
    monthShort: dt.toLocaleDateString('en-US', { month: 'short' }),
    full: dt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }),
  };
}
