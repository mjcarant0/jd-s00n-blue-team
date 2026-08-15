function isInternalHost(hostname) {
  const host = hostname.toLowerCase().trim();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (ipv4Match) {
    const [, a, b, c, d] = ipv4Match.map(Number);
    if (a === 127) return true; // 127.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 169 && b === 254) return true; // 169.254.0.0/16
    if (a === 0) return true;
  }
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    return true;
  }
  return false;
}

async function fetchRemote(url) {
  const target = (url || "").toString().trim();
  if (!target) {
    return { ok: false, status: 400, body: "Missing url parameter" };
  }
  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, status: 400, body: "Invalid protocol: Only HTTP and HTTPS are allowed" };
    }
    if (isInternalHost(parsed.hostname)) {
      return { ok: false, status: 403, body: "Access to internal addresses is restricted" };
    }
    const response = await fetch(parsed.toString());
    const text = await response.text();
    return { ok: response.ok, status: response.status, body: text };
  } catch (err) {
    return {
      ok: false,
      status: 400,
      body: `Fetch failed: ${err.message}`,
    };
  }
}

module.exports = { fetchRemote };
