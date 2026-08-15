// Load environment variables from .env
require("dotenv").config();

module.exports = {
  PORT: process.env.PORT || 3000,
  ENV: process.env.NODE_ENV || "development",
  APP_NAME: "Acme Shop Enterprise",
  PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN || "",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "",
  SHOPPER_PASSWORD: process.env.SHOPPER_PASSWORD || "",
};
