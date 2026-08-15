const crypto = require("crypto");

class CryptoUtil {
  static sha256(value) {
    return crypto.createHash("sha256").update(value || "").digest("hex");
  }

  static parseJwtHeader(token) {
    if (!token) return null;
    const parts = token.replace(/^Bearer\s+/i, "").split(".");
    if (parts.length < 2) return null;
    try {
      const headerStr = Buffer.from(parts[0], "base64url").toString("utf8");
      return JSON.parse(headerStr);
    } catch {
      return null;
    }
  }

  static timingSafeEqualStr(a, b) {
    const ba = Buffer.from(String(a ?? ""));
    const bb = Buffer.from(String(b ?? ""));
    if (ba.length !== bb.length) return false;
    return crypto.timingSafeEqual(ba, bb);
  }

  static verifyScryptPassword(plaintext, stored) {
    if (!stored || typeof stored !== "string") return false;
    const parts = stored.split(":");
    if (parts.length !== 3 || parts[0] !== "scrypt") return false;
    try {
      const salt = Buffer.from(parts[1], "hex");
      const expected = Buffer.from(parts[2], "hex");
      const derived = crypto.scryptSync(plaintext, salt, expected.length);
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  static verifyHs256(token, secret) {
    if (!token || !secret) return null;
    const raw = token.replace(/^Bearer\s+/i, "").trim();
    const parts = raw.split(".");
    if (parts.length !== 3) return null;
    let header, payload;
    try {
      header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
      payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    } catch {
      return null;
    }
    if (!header || header.alg !== "HS256") return null;
    const signingInput = parts[0] + "." + parts[1];
    const expected = crypto.createHmac("sha256", secret).update(signingInput).digest();
    let provided;
    try {
      provided = Buffer.from(parts[2], "base64url");
    } catch {
      return null;
    }
    if (provided.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(provided, expected)) return null;
    if (payload && payload.exp && Date.now() >= payload.exp * 1000) return null;
    return payload;
  }
}

module.exports = CryptoUtil;