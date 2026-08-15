const ADMIN_DASHBOARD = {
  status: "operational",
  activeUsers: 1284,
  revenue_today: "$14,322.88",
  last_deploy: "2026-08-10T02:00:00Z",
  internal_ops_token: "[redacted]",
};

function getAdminDashboard() {
  return ADMIN_DASHBOARD;
}

module.exports = { getAdminDashboard };