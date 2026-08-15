const crypto = require("crypto");

const sessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes idle
const MAX_SESSIONS = 5000;
let secret =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
if (!process.env.SESSION_SECRET) {
  console.warn("startup: SESSION_SECRET not set; generated a random ephemeral secret (sessions will not survive restart).");
}

function evictExpired() {
  if (sessions.size < 50) return;
  const now = Date.now();
  for (const [id, s] of sessions) {
    if (s.expiresAt && s.expiresAt < now) sessions.delete(id);
  }
}

function createSession(userId) {
  if (sessions.size >= MAX_SESSIONS) evictExpired();
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = [...sessions.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0];
    if (oldest) sessions.delete(oldest[0]);
  }
  const id = crypto.randomBytes(24).toString("hex");
  sessions.set(id, {
    userId: userId != null ? String(userId) : null,
    cart: [],
    createdAt: Date.now(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return id;
}

function destroySession(sessionId) {
  sessions.delete(sessionId);
}

function getSession(sessionId) {
  const s = sessions.get(sessionId);
  if (!s) return null;
  if (s.expiresAt && s.expiresAt < Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  s.expiresAt = Date.now() + SESSION_TTL_MS; // sliding
  return s;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k) out[k] = decodeURIComponent(v.join("="));
  }
  return out;
}

function isSecure(req) {
  if (!req) return false;
  return !!(
    req.secure ||
    req.headers["x-forwarded-proto"] === "https"
  );
}

function sessionMiddleware(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const sessionId = cookies.acme_sid;
  req.session = sessionId ? getSession(sessionId) : null;
  req.sessionId = sessionId || null;
  req.user = null;
  if (req.session && req.session.userId) {
    const store = require("../store");
    req.user = store.findUserById(req.session.userId);
  }
  next();
}

function setSessionCookie(res, sessionId) {
  const secure = isSecure(res.req);
  let cookie = `acme_sid=${sessionId}; Path=/; HttpOnly; SameSite=Lax`;
  if (secure) cookie += "; Secure";
  res.setHeader("Set-Cookie", cookie);
}

function clearSessionCookie(res) {
  const secure = isSecure(res.req);
  let cookie = `acme_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
  if (secure) cookie += "; Secure";
  res.setHeader("Set-Cookie", cookie);
}

function requireLogin(req, res, next) {
  if (!req.user) {
    return res.redirect("/login?next=" + encodeURIComponent(req.originalUrl));
  }
  next();
}

function requireStaff(req, res, next) {
  if (!req.user || req.user.role !== "ADMINISTRATOR") {
    return res.status(403).send("Forbidden");
  }
  next();
}

module.exports = {
  createSession,
  destroySession,
  getSession,
  sessionMiddleware,
  setSessionCookie,
  clearSessionCookie,
  requireLogin,
  requireStaff,
};