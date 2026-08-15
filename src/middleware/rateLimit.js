const RATE_WINDOW_MS = 60 * 1000;

function rateLimit(max = 10, windowMs = RATE_WINDOW_MS) {
  const buckets = new Map();
  return function rateLimitMiddleware(req, res, next) {
    const ip =
      (req.ip ||
        req.socket?.remoteAddress ||
        (req.headers["x-forwarded-for"] || "").split(",")[0] ||
        "unknown").trim();
    const now = Date.now();
    let entry = buckets.get(ip);
    if (!entry || entry.reset < now) {
      entry = { count: 0, reset: now + windowMs };
      buckets.set(ip, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).send("Too many requests");
    }
    next();
  };
}

module.exports = { rateLimit };