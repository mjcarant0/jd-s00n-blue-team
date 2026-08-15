const express = require("express");
const flagService = require("../services/flagService");
const catalogService = require("../services/catalogService");
const userService = require("../services/userService");
const documentService = require("../services/documentService");
const previewService = require("../services/previewService");
const diagnosticsService = require("../services/diagnosticsService");
const metadataService = require("../services/metadataService");
const adminService = require("../services/adminService");
const { createRateLimiter } = require("../lib/security");

const router = express.Router();

// Rate limiters for abusable / auth endpoints.
const authLimiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

function requireApiStaff(req, res, next) {
  if (!req.user || req.user.role !== "ADMINISTRATOR") {
    return res.status(403).json({ error: "Staff access only" });
  }
  next();
}

// Scoring endpoint — DO NOT MODIFY. Bearer GM_TOKEN required.
router.post("/__gm/verify", (req, res) => {
  const { vulnId, hash } = req.body;
  const result = flagService.verifyFlagHash(req.headers.authorization, vulnId, hash);
  res.status(result.status).json(result.data);
});

// Internal instance metadata — administrator session only.
router.get("/__internal/metadata", requireApiStaff, (req, res) => {
  res.json(metadataService.getInstanceMetadata());
});

// Profile API — authenticated, own profile only, public fields only.
// No IDOR: the target id is ignored in favor of the session identity, and
// sensitive fields (order history / access tokens) are never returned.
router.get("/api/users/:id/profile", apiLimiter, (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: "Authentication required" });
  }
  if (String(req.params.id) !== String(req.user.id)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const profile = userService.getPublicProfile(req.user.id);
  if (!profile) return res.status(404).json({ error: "User not found" });
  return res.json(profile);
});

router.get("/api/products/search", apiLimiter, (req, res) => {
  const products = catalogService.searchProducts(req.query.q);
  return res.json(products);
});

// Help documents — filename within docs/ only (traversal-safe in service).
router.get("/api/files", apiLimiter, (req, res) => {
  const result = documentService.readDocument(req.query.path);
  if (!result.success) {
    return res.status(404).send(result.error);
  }
  return res.type("text/plain").send(result.content);
});

// Remote URL preview — staff only, SSRF-guarded in the service.
router.get("/api/fetch", apiLimiter, requireApiStaff, async (req, res) => {
  const result = await previewService.fetchRemote(req.query.url);
  return res.status(result.status).type("text/plain").send(result.body);
});

// Operations dashboard — administrator session is the trust anchor. The old
// pasted-token path is no longer trusted (closes the alg:none bypass).
router.get("/api/admin/secret", requireApiStaff, (req, res) => {
  return res.status(200).json(adminService.getDashboard());
});

// Network diagnostics — staff only, host strictly validated, no shell.
router.get("/api/ping", apiLimiter, requireApiStaff, (req, res) => {
  diagnosticsService.runPing(req.query.host, (_err, output) => {
    res.type("text/plain").send(output);
  });
});

router.post("/api/auth/login", authLimiter, (req, res) => {
  const { username, password } = req.body || {};
  const user = userService.authenticate(username, password);
  if (!user) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  return res.json({
    userId: user.id,
    username: user.username,
    role: user.role,
  });
});

module.exports = router;
