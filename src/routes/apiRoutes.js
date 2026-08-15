const express = require("express");
const flagService = require("../services/flagService");
const catalogService = require("../services/catalogService");
const userService = require("../services/userService");
const documentService = require("../services/documentService");
const previewService = require("../services/previewService");
const diagnosticsService = require("../services/diagnosticsService");
const metadataService = require("../services/metadataService");
const adminService = require("../services/adminService");
const { requireStaff, requireLogin } = require("../middleware/session");
const { rateLimit } = require("../middleware/rateLimit");

const router = express.Router();

router.post("/__gm/verify", rateLimit(60), (req, res) => {
  const { vulnId, hash } = req.body;
  const result = flagService.verifyFlagHash(req.headers.authorization, vulnId, hash);
  res.status(result.status).json(result.data);
});

router.get("/__internal/metadata", requireStaff, (req, res) => {
  res.json(metadataService.getInstanceMetadata());
});

router.get("/api/users/:id/profile", requireLogin, (req, res) => {
  const result = userService.getProfileForApi(req.params.id, req.user);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }
  return res.json(result.profile);
});

router.get("/api/products/search", rateLimit(120), (req, res) => {
  const products = catalogService.searchProducts(req.query.q);
  return res.json(products);
});

router.get("/api/files", requireStaff, (req, res) => {
  const result = documentService.readDocument(req.query.path);
  if (!result.success) {
    return res.status(404).type("text/plain").send(result.error);
  }
  return res.type("text/plain").send(result.content);
});

router.get("/api/fetch", requireStaff, rateLimit(30), async (req, res) => {
  const result = await previewService.fetchRemote(req.query.url);
  return res.status(result.status).type("text/plain").send(result.body);
});

router.get("/api/admin/secret", requireStaff, (req, res) => {
  return res.status(200).json(adminService.getAdminDashboard());
});

router.get("/api/ping", requireStaff, rateLimit(30), (req, res) => {
  diagnosticsService.runPing(req.query.host, (_err, output) => {
    res.type("text/plain").send(output);
  });
});

router.post("/api/auth/login", rateLimit(10), (req, res) => {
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