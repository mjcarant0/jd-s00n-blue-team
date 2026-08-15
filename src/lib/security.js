const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");

// ---------------------------------------------------------------------------
// Password hashing (scrypt, timing-safe verify). No external deps.
// Stored form: "scrypt$<saltHex>$<hashHex>"
// ---------------------------------------------------------------------------
function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(plain), salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plain, stored) {
  if (typeof stored !== "string") return false;
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  let derived;
  try {
    derived = crypto.scryptSync(String(plain ?? ""), salt, 32);
  } catch {
    return false;
  }
  const expected = Buffer.from(expectedHex, "hex");
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

// ---------------------------------------------------------------------------
// SSRF guard. Allow only http/https to public, non-loopback, non-private,
// non-link-local hosts. Blocks cloud metadata (169.254.169.254), localhost,
// RFC1918, and other reserved ranges. Resolves DNS to catch rebinding.
// ---------------------------------------------------------------------------
function ipIsBlocked(ip) {
  if (net.isIPv4(ip)) {
    const o = ip.split(".").map(Number);
    if (o[0] === 0) return true; // 0.0.0.0/8
    if (o[0] === 10) return true; // 10/8
    if (o[0] === 127) return true; // loopback
    if (o[0] === 169 && o[1] === 254) return true; // link-local / cloud metadata
    if (o[0] === 172 && o[1] >= 16 && o[1] <= 31) return true; // 172.16/12
    if (o[0] === 192 && o[1] === 168) return true; // 192.168/16
    if (o[0] === 100 && o[1] >= 64 && o[1] <= 127) return true; // CGNAT 100.64/10
    if (o[0] >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true; // loopback / unspecified
    if (lower.startsWith("fe80")) return true; // link-local
    if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // unique-local
    // IPv4-mapped ::ffff:a.b.c.d
    const m = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (m) return ipIsBlocked(m[1]);
    return true; // default-deny anything else exotic
  }
  return true;
}

async function assertPublicUrl(rawUrl) {
  let u;
  try {
    u = new URL(String(rawUrl));
  } catch {
    return { ok: false, error: "Invalid URL" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return { ok: false, error: "Only http and https URLs are allowed" };
  }
  const host = u.hostname;
  // Literal IP in the URL — check directly.
  if (net.isIP(host)) {
    if (ipIsBlocked(host)) return { ok: false, error: "Target address is not permitted" };
    return { ok: true, url: u.toString() };
  }
  if (/^localhost$/i.test(host)) {
    return { ok: false, error: "Target address is not permitted" };
  }
  // Resolve and validate every returned address.
  let addrs;
  try {
    addrs = await dns.lookup(host, { all: true });
  } catch {
    return { ok: false, error: "Host could not be resolved" };
  }
  if (!addrs.length) return { ok: false, error: "Host could not be resolved" };
  for (const a of addrs) {
    if (ipIsBlocked(a.address)) {
      return { ok: false, error: "Target address is not permitted" };
    }
  }
  return { ok: true, url: u.toString() };
}

// ---------------------------------------------------------------------------
// Host validation for diagnostics ping — strict allowlist charset, no shell
// metacharacters possible. Accepts hostnames and IPv4/IPv6 literals only.
// ---------------------------------------------------------------------------
function isValidPingHost(host) {
  const h = String(host || "").trim();
  if (!h || h.length > 253) return false;
  if (net.isIP(h)) return true;
  // RFC1123 hostname: labels of [a-z0-9-], not starting/ending with hyphen.
  return /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(
    h
  );
}

// ---------------------------------------------------------------------------
// Tiny in-memory sliding-window rate limiter (no external deps).
// ---------------------------------------------------------------------------
function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  return function rateLimit(req, res, next) {
    const key = `${req.ip || req.socket.remoteAddress || "?"}:${req.path}`;
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    arr.push(now);
    hits.set(key, arr);
    if (arr.length > max) {
      res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
      return res.status(429).type("text/plain").send("Too many requests. Slow down.");
    }
    next();
  };
}

// ---------------------------------------------------------------------------
// Security response headers.
// ---------------------------------------------------------------------------
function securityHeaders(req, res, next) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-XSS-Protection", "0");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
  );
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  assertPublicUrl,
  isValidPingHost,
  createRateLimiter,
  securityHeaders,
  ipIsBlocked,
};
