require("dotenv").config();
const express = require("express");
const path = require("path");
const { PORT, APP_NAME, PUBLIC_ORIGIN } = require("./config/appConfig");
const { sessionMiddleware } = require("./middleware/session");
const store = require("./store");
const apiRoutes = require("./routes/apiRoutes");
const webRoutes = require("./routes/webRoutes");

store.initStore();

const app = express();
if (!process.env.ADMIN_PASSWORD || !process.env.SHOPPER_PASSWORD) {
  console.warn("Login is disabled until separate ADMIN_PASSWORD and SHOPPER_PASSWORD secrets are configured.");
}
// Do not trust X-Forwarded-For from Internet clients: it would let attackers
// choose their own rate-limit identity. Configure a verified reverse proxy
// outside this process if real client-IP limits are required.
app.set("trust proxy", false);
app.disable("x-powered-by");
const requests = new Map();
setInterval(() => {
  const cutoff = Date.now() - 60_000;
  for (const [key, value] of requests) if (value.started < cutoff) requests.delete(key);
}, 60_000).unref();
app.use((req, res, next) => {
  const key = `${req.socket.remoteAddress || "unknown"}:${req.path}`;
  const now = Date.now();
  const record = requests.get(key) || { count: 0, started: now };
  if (now - record.started > 60_000) Object.assign(record, { count: 0, started: now });
  record.count += 1;
  requests.set(key, record);
  if (req.path !== "/__gm/verify" && (record.count > 120 || ((req.path === "/login" || req.path === "/api/auth/login") && record.count > 10))) {
    console.warn(JSON.stringify({ event: "rate_limit", path: req.path, ip: req.socket.remoteAddress }));
    return res.status(429).send("Too many requests");
  }
  next();
});
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  if (PUBLIC_ORIGIN.startsWith("https://")) {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src 'self'; base-uri 'self'; object-src 'none'");
  if (req.method === "POST" && req.path !== "/__gm/verify") {
    const origin = req.get("origin");
    let validOrigin = false;
    try {
      const parsed = new URL(origin);
      validOrigin = PUBLIC_ORIGIN ? origin === PUBLIC_ORIGIN : parsed.host === req.get("host");
    } catch { /* invalid origins are rejected */ }
    if (!validOrigin) {
      console.warn(JSON.stringify({ event: "csrf_block", path: req.path, ip: req.socket.remoteAddress }));
      return res.status(403).send("Cross-site request blocked");
    }
  }
  next();
});
app.use(express.static(path.join(__dirname, "../public")));
app.use(express.json({ limit: "32kb" }));
app.use(express.urlencoded({ extended: false, limit: "32kb" }));
app.use(sessionMiddleware);
app.use(webRoutes);
app.use(apiRoutes);
app.use((err, req, res, next) => {
  console.error(JSON.stringify({ event: "server_error", method: req.method, path: req.path, message: err.message }));
  res.status(500).type("text/plain").send("Internal server error");
});

app.listen(PORT, () => {
  console.log(`${APP_NAME} listening on port ${PORT}`);
});

module.exports = app;
