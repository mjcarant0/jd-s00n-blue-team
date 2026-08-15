const crypto = require("crypto");

const sessions = new Map();
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) if (session.expiresAt <= now) sessions.delete(id);
}, 60_000).unref();
function createSession(userId) {
  if (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (oldest) sessions.delete(oldest);
  }
  const id = crypto.randomBytes(24).toString("hex");
  sessions.set(id, {
    userId: userId != null ? String(userId) : null,
    cart: [],
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return id;
}

function destroySession(sessionId) {
  sessions.delete(sessionId);
}

function getSession(sessionId) {
  const session = sessions.get(sessionId);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  session.expiresAt = Date.now() + SESSION_TTL_MS;
  return session;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k) {
      try { out[k] = decodeURIComponent(v.join("=")); } catch { /* ignore malformed cookies */ }
    }
  }
  return out;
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
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `acme_sid=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1000}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `acme_sid=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`
  );
}

module.exports = {
  createSession,
  destroySession,
  getSession,
  sessionMiddleware,
  setSessionCookie,
  clearSessionCookie,
};
