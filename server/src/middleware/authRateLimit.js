const ApiError = require('../utils/ApiError');

function createAuthRateLimit({ limit = 10, windowMs = 15 * 60 * 1000 } = {}) {
  const attempts = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = attempts.get(key);

    if (!entry || entry.expiresAt <= now) {
      if (attempts.size >= 10000) {
        for (const [ip, attempt] of attempts) {
          if (attempt.expiresAt <= now) {
            attempts.delete(ip);
          }
        }
        if (attempts.size >= 10000) {
          attempts.delete(attempts.keys().next().value);
        }
      }
      entry = { count: 0, expiresAt: now + windowMs };
      attempts.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > limit) {
      return next(new ApiError(429, 'TOO_MANY_AUTH_ATTEMPTS', 'Too many authentication attempts; try again later'));
    }

    return next();
  };
}

module.exports = createAuthRateLimit;
