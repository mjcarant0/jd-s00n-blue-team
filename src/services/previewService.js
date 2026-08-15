async function fetchRemote(url) {
  const target = (url || "").toString();
  if (!target) {
    return { ok: false, status: 400, body: "Missing url parameter" };
  }
  try {
    const parsed = new URL(target);
    if (parsed.protocol !== "https:" || !["supplier.example.com", "assets.example.com"].includes(parsed.hostname)) {
      return { ok: false, status: 400, body: "Only HTTPS supplier URLs on *.example.com are allowed" };
    }
    const response = await fetch(parsed, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const text = await response.text();
    return { ok: response.ok, status: response.status, body: text.slice(0, 8000) };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      body: `Fetch failed: ${err.message}`,
    };
  }
}

module.exports = { fetchRemote };
