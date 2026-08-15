const dns = require("dns").promises;
const https = require("https");
const net = require("net");

function isBlockedIp(address) {
  if (net.isIP(address) === 4) {
    const [a, b] = address.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168);
  }
  const normalized = address.toLowerCase();
  if (normalized.startsWith("::ffff:")) return isBlockedIp(normalized.slice(7));
  return normalized === "::1" || normalized === "::" || normalized.startsWith("fe80:") ||
    normalized.startsWith("fc") || normalized.startsWith("fd");
}

async function fetchRemote(url) {
  const target = (url || "").toString();
  if (!target) {
    return { ok: false, status: 400, body: "Missing url parameter" };
  }
  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.port) {
      return { ok: false, status: 400, body: "Only standard HTTPS URLs are allowed" };
    }
    const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
    if (!records.length || records.some((record) => isBlockedIp(record.address))) {
      return { ok: false, status: 400, body: "Destination address is not allowed" };
    }
    const address = records[0];
    const result = await new Promise((resolve, reject) => {
      const request = https.request({
        hostname: parsed.hostname,
        port: 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: "GET",
        servername: parsed.hostname,
        headers: { Host: parsed.hostname },
        timeout: 5000,
        lookup: (_host, _opts, callback) => callback(null, address.address, address.family),
      }, (response) => {
        let body = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => { if (body.length < 8000) body += chunk; });
        response.on("end", () => resolve({ status: response.statusCode || 502, body }));
      });
      request.on("timeout", () => request.destroy(new Error("Request timed out")));
      request.on("error", reject);
      request.end();
    });
    return { ok: result.status >= 200 && result.status < 300, status: result.status, body: result.body };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      body: `Fetch failed: ${err.message}`,
    };
  }
}

module.exports = { fetchRemote };
