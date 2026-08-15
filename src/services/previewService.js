const { URL } = require("url");

const MAX_BYTES = 200 * 1024;
const TIMEOUT_MS = 8000;

function isBlockedHost(host) {
  if (!host) return true;
  const h = host.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  if (h === "metadata.google.internal") return true;
  return false;
}

function isBlockedIpLiteral(host) {
  // host may be an IPv4 or [IPv6] literal
  const v = host.replace(/^\[|\]$/g, "");
  const ip = v.split(".").map((x) => parseInt(x, 10));
  if (ip.length === 4 && ip.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
    const [a, b] = ip;
    if (a === 127) return true; // loopback
    if (a === 10) return true; // private
    if (a === 0) return true; // 0.0.0.0
    if (a === 169 && b === 254) return true; // link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // private
    if (a === 192 && b === 168) return true; // private
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  // IPv6
  if (v === "::1" || v === "::") return true;
  if (v.startsWith("fe80:") || v.startsWith("fc") || v.startsWith("fd")) return true;
  return false;
}

async function fetchRemote(url) {
  const target = (url || "").toString();
  if (!target) {
    return { ok: false, status: 400, body: "missing url" };
  }
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return { ok: false, status: 400, body: "invalid url" };
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { ok: false, status: 400, body: "unsupported scheme" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, status: 400, body: "unsupported url" };
  }
  if (isBlockedHost(parsed.hostname) || isBlockedIpLiteral(parsed.hostname)) {
    return { ok: false, status: 403, body: "host not allowed" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(target, {
      method: "GET",
      redirect: "manual",
      signal: controller.signal,
    });
    const reader = response.body?.getReader();
    if (!reader) return { ok: response.ok, status: response.status, body: "" };
    let body = "";
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.length;
      if (received > MAX_BYTES) break;
      body += value.toString("utf8");
    }
    return { ok: response.ok, status: response.status, body: body.slice(0, MAX_BYTES) };
  } catch {
    return { ok: false, status: 502, body: "fetch failed" };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { fetchRemote };