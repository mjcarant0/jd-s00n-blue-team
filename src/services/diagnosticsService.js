const { spawn } = require("child_process");

const HOST_RE = /^[A-Za-z0-9._-]{1,253}$/;

function runPing(host, callback) {
  const target = (host || "").toString();
  if (!HOST_RE.test(target)) {
    return callback(null, "invalid host");
  }
  const isWin = process.platform === "win32";
  const args = isWin ? ["-n", "1", target] : ["-c", "1", target];
  let stdout = "";
  let stderr = "";
  try {
    const child = spawn("ping", args, { timeout: 5000 });
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", () =>
      callback(null, "ping is unavailable on this host")
    );
    child.on("close", () => {
      const out = stdout || stderr;
      if (!out) return callback(null, "ping: no output");
      callback(null, out);
    });
  } catch {
    callback(null, "ping is unavailable on this host");
  }
}

module.exports = { runPing };