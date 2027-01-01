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

function diagnoseNonJsonHtml(text, finalUrl) {
  const lower = (text || '').toLowerCase();
  const urlLower = (finalUrl || '').toLowerCase();
  if (
    urlLower.includes('accounts.google.com') ||
    lower.includes('accounts.google.com') ||
    lower.includes('servicelogin') ||
    lower.includes('sign in - google accounts')
  ) {
    return 'Google redirected to a sign-in page. In Apps Script click Deploy -> Manage deployments -> Edit (pencil) -> set "Who has access" to "Anyone" (NOT "Only myself" or "Anyone with Google account"), select "New version", and click Deploy.';
  }
  if (lower.includes('sorry, unable to open the file') || lower.includes('page not found')) {
    return 'Google Apps Script could not find that deployment. Make sure you copied the exact Web App URL ending in /exec (not /dev) from Deploy -> Manage deployments.';
  }
  if (lower.includes('script function not found: doget') || lower.includes('script function not found: dopost')) {
    return 'Apps Script is missing doGet/doPost. Paste the full docs/google-apps-script.js code, click Save, then Deploy -> Manage deployments -> Edit -> New version -> Deploy.';
  }
  if (lower.includes('typeerror') || lower.includes('exception:') || lower.includes('referenceerror')) {
    return 'Apps Script threw a runtime error. Make sure the script was created inside a Google Sheet (Extensions -> Apps Script), paste the latest docs/google-apps-script.js, Save, and deploy a New version.';
  }
  return 'Google Apps Script returned a non-JSON response. Make sure "Execute as" is "Me", "Who has access" is set to "Anyone", you deployed a "New version", and the URL ends in /exec.';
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
        error: diagnoseNonJsonHtml(text, upstream.url),
      });
    }

    return res.status(upstream.ok ? 200 : upstream.status).json(json);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Cloud sync proxy error.';
    return res.status(400).json({ ok: false, error: message });
  }
}
