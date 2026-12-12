import crypto from 'node:crypto';

// Guards the routes that change data (reset, import, recategorise).
// Fails closed: with no ADMIN_TOKEN configured, those routes are off rather than open.
export function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_TOKEN || '';
  if (!expected) {
    res.status(503).json({ error: 'Write routes are disabled. Set ADMIN_TOKEN to enable them.' });
    return;
  }
  const header = String(req.headers.authorization || '');
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';
  // Hash both sides so the comparison is constant-time and length-independent.
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Missing or wrong admin token.' });
    return;
  }
  next();
}

// CORS is off unless ALLOWED_ORIGINS (comma-separated) lists the caller's origin.
export function corsFromEnv(req, res, next) {
  const allowed = String(process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const origin = req.headers.origin;
  if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
}
