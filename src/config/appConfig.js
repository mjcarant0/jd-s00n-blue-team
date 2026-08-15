// Load environment variables from .env
require("dotenv").config();

module.exports = {
  PORT: process.env.PORT || 3000,
  ENV: process.env.NODE_ENV || "development",
  APP_NAME: "Acme Shop Enterprise",
  PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN || "",
  // The organizer always provisions GM_TOKEN. It provides a secure bootstrap
  // credential during the CTF if role-specific passwords were not configured.
  // Teams should override both values with separate secrets in production.
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || process.env.GM_TOKEN || "",
  SHOPPER_PASSWORD: process.env.SHOPPER_PASSWORD || process.env.GM_TOKEN || "",
};
