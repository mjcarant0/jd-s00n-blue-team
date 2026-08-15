const crypto = require("crypto");
const flagService = require("./flagService");

const ADMIN_DASHBOARD = {
  status: "operational",
  activeUsers: 1284,
  revenue_today: "$14,322.88",
  last_deploy: "2026-08-10T02:00:00Z",
  internal_ops_token: flagService.getSlot("FLAG5"),
};

// Server-side signing secret. Never shipped to clients; without it a token
// cannot be forged. Prefer an explicit ADMIN_JWT_SECRET, else derive one.
const JWT_SECRET =
  process.env.ADMIN_JWT_SECRET ||
  process.env.SESSION_SECRET ||
  crypto.randomBytes(32).toString("hex");

function b64urlToBuf(str) {
  return Buffer.from(String(str), "base64url");
}

// Full HS256 verification. Rejects alg:none, alg confusion, bad signatures,
// and expired tokens. Constant-time signature comparison.
function verifySignedToken(rawToken) {
  const token = String(rawToken || "").replace(/^Bearer\s+/i, "").trim();
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [h, p, s] = parts;

  let header;
  try {
    header = JSON.parse(b64urlToBuf(h).toString("utf8"));
  } catch {
    return false;
  }
  if (!header || header.alg !== "HS256" || header.typ !== "JWT") return false;

  const expected = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(`${h}.${p}`)
    .digest();
  const provided = b64urlToBuf(s);
  if (provided.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(provided, expected)) return false;

  try {
    const payload = JSON.parse(b64urlToBuf(p).toString("utf8"));
    if (payload.exp && Date.now() / 1000 > payload.exp) return false;
    if (payload.role && payload.role !== "ADMINISTRATOR") return false;
  } catch {
    return false;
  }
  return true;
}

function verifyAdminToken(rawToken) {
  if (!rawToken) {
    return { status: 401, body: { error: "Authorization header required" } };
  }
  if (!verifySignedToken(rawToken)) {
    return { status: 403, body: { error: "Invalid token signature" } };
  }
  return { status: 200, body: ADMIN_DASHBOARD };
}

function getDashboard() {
  return ADMIN_DASHBOARD;
}

module.exports = { verifyAdminToken, getDashboard };
