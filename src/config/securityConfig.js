require("dotenv").config();
const crypto = require("crypto");

module.exports = {
  GM_TOKEN: process.env.GM_TOKEN || "",
  HASH_ALGORITHM: "sha256",
  JWT_SECRET:
    process.env.JWT_SECRET ||
    crypto.randomBytes(32).toString("hex"),
};