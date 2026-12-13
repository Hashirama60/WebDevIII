const jwt = require('jsonwebtoken');
const appEvents = require('../events/appEvents');

/**
 * Parses an HTTP Cookie header string into a key-value map without external middleware.
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

/**
 * Extracts a JWT from either the Authorization Bearer header or the `token` cookie.
 */
function extractTokenFromHeaders(headers = {}) {
  const authHeader = headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) return bearerToken;
  }

  const cookies = parseCookies(headers.cookie);
  return cookies.token || null;
}

/**
 * Express middleware that verifies the JWT and attaches `req.user`.
 */
function authenticateToken(req, res, next) {
  const token = extractTokenFromHeaders(req.headers);

  if (!token) {
    appEvents.emit('auth:unauthorized', {
      reason: 'No token provided',
      path: req.originalUrl,
      method: req.method,
    });
    return res.status(403).json({ message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    return next();
  } catch (err) {
    appEvents.emit('auth:unauthorized', {
      reason: err.message,
      path: req.originalUrl,
      method: req.method,
    });
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

/**
 * Role-based access control (RBAC) middleware restricting routes to specific roles.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      appEvents.emit('auth:unauthorized', {
        reason: `Role ${req.user?.role || 'unknown'} forbidden`,
        path: req.originalUrl,
        method: req.method,
      });
      return res.status(403).json({ message: 'Access denied: insufficient permissions' });
    }
    return next();
  };
}

module.exports = {
  parseCookies,
  extractTokenFromHeaders,
  authenticateToken,
  authorizeRoles,
};
