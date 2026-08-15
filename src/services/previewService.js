const { assertPublicUrl } = require("../lib/security");

async function fetchRemote(url) {
  const target = (url || "").toString();
  if (!target) {
    return { ok: false, status: 400, body: "Missing url parameter" };
  }

  // SSRF guard: only http/https to public addresses. Blocks localhost,
  // link-local (cloud metadata 169.254.169.254), and RFC1918 ranges.
  const check = await assertPublicUrl(target);
  if (!check.ok) {
    return { ok: false, status: 400, body: check.error };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(check.url, {
      redirect: "error", // do not follow redirects into internal space
      signal: controller.signal,
    });
    clearTimeout(timer);
    const text = (await response.text()).slice(0, 100_000);
    return { ok: response.ok, status: response.status, body: text };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      body: `Fetch failed: ${err.message}`,
    };
  }
}

module.exports = { fetchRemote };
