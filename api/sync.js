/**
 * Vercel Serverless Function: Same-origin proxy for Google Apps Script Web App (/exec)
 * Enables seamless two-way PC <-> Phone sync without browser CORS issues.
 */

const ALLOWED_SCRIPT_PATH = /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

function validateTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    throw new Error('Missing target Google Apps Script URL.');
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'script.google.com') {
    throw new Error('Only https://script.google.com Web App URLs are permitted.');
  }
  parsed.pathname = parsed.pathname.replace(/^\/macros\/u\/\d+\/s\//, '/macros/s/');
  if (!ALLOWED_SCRIPT_PATH.test(parsed.pathname)) {
    throw new Error('URL must be a deployed Google Apps Script Web App ending in /exec.');
  }
  return parsed;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const rawUrl = Array.isArray(req.query?.url) ? req.query.url[0] : req.query?.url;
    const target = validateTargetUrl(rawUrl);

    if (req.method === 'GET') {
      const passcode = Array.isArray(req.query?.passcode) ? req.query.passcode[0] : req.query?.passcode;
      if (passcode) target.searchParams.set('passcode', String(passcode));
    }

    const fetchInit = {
      method: req.method,
      redirect: 'follow',
      headers: { Accept: 'application/json' },
    };

    if (req.method === 'POST') {
      const bodyStr = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
      fetchInit.headers['Content-Type'] = 'text/plain;charset=utf-8';
      fetchInit.body = bodyStr;
    }

    const upstream = await fetch(target.toString(), fetchInit);
    const text = await upstream.text();

    let json;
    try {
      json = JSON.parse(text);
    } catch {
      return res.status(502).json({
        ok: false,
        error:
          'Google Apps Script returned a non-JSON response. Make sure "Who has access" is set to "Anyone" and the deployment URL ends in /exec.',
      });
    }

    return res.status(upstream.ok ? 200 : upstream.status).json(json);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud sync proxy error.';
    return res.status(400).json({ ok: false, error: message });
  }
}
