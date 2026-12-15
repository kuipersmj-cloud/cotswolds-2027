import type { TripState } from '../types/trip';
import { migrateTripState } from './storage';

interface SyncApiResponse {
  ok: boolean;
  state?: TripState | null;
  serverTime?: string;
  error?: string;
}

function normalizeScriptUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Please paste your Google Apps Script /exec URL first.');
  const url = new URL(trimmed);
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com') {
    throw new Error('URL must be an https://script.google.com Web App ending in /exec.');
  }
  url.pathname = url.pathname.replace(/^\/macros\/u\/\d+\/s\//, '/macros/s/');
  return url.toString();
}

async function fetchViaProxyOrDirect(
  method: 'GET' | 'POST',
  scriptUrl: string,
  passcode: string,
  payload?: TripState
): Promise<SyncApiResponse> {
  const cleanUrl = normalizeScriptUrl(scriptUrl);

  // Try same-origin Vercel proxy first (avoids CORS in production)
  const proxyParams = new URLSearchParams({ url: cleanUrl });
  if (method === 'GET' && passcode) {
    proxyParams.set('passcode', passcode);
  }
  const proxyUrl = `/api/sync?${proxyParams.toString()}`;

  try {
    const proxyRes = await fetch(proxyUrl, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? JSON.stringify({ passcode, state: payload }) : undefined,
    });
    const contentType = proxyRes.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await proxyRes.json()) as SyncApiResponse;
      if (!data.ok) {
        throw new Error(data.error || 'Sync failed.');
      }
      return data;
    }
  } catch (err) {
    // During local `vite dev` without Vercel runtime, /api/sync returns 404 HTML -> fall back to direct fetch
    if (err instanceof Error && !err.message.includes('Unexpected token') && !err.message.includes('Failed to fetch')) {
      throw err;
    }
  }

  // Direct Apps Script fallback
  const directUrl = new URL(cleanUrl);
  if (method === 'GET' && passcode) {
    directUrl.searchParams.set('passcode', passcode);
  }
  const directRes = await fetch(directUrl.toString(), {
    method,
    redirect: 'follow',
    headers: method === 'POST' ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
    body: method === 'POST' ? JSON.stringify({ passcode, state: payload }) : undefined,
  });
  const text = await directRes.text();
  let json: SyncApiResponse;
  try {
    json = JSON.parse(text) as SyncApiResponse;
  } catch {
    throw new Error(
      'Could not parse response from Google Apps Script. Make sure "Who has access" is set to "Anyone".'
    );
  }
  if (!json.ok) {
    throw new Error(json.error || 'Cloud sync rejected request.');
  }
  return json;
}

export async function pullStateFromCloud(
  scriptUrl: string,
  passcode: string
): Promise<TripState | null> {
  const res = await fetchViaProxyOrDirect('GET', scriptUrl, passcode);
  return res.state ?? null;
}

export async function pushStateToCloud(
  scriptUrl: string,
  passcode: string,
  state: TripState
): Promise<TripState> {
  const res = await fetchViaProxyOrDirect('POST', scriptUrl, passcode, state);
  return res.state ?? state;
}

/**
 * Picks the most recently updated state when syncing PC <-> Phone.
 */
export function resolveNewestState(local: TripState, remote: TripState | null): TripState {
  if (!remote || !Array.isArray(remote.days) || remote.days.length === 0) {
    return migrateTripState(local);
  }
  const localTs = Date.parse(local.updatedAt || '1970-01-01');
  const remoteTs = Date.parse(remote.updatedAt || '1970-01-01');
  return migrateTripState(remoteTs > localTs ? remote : local);
}
