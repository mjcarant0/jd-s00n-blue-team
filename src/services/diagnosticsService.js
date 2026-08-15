const { execFile } = require("child_process");
const { isValidPingHost } = require("../lib/security");

function runPing(host, callback) {
  const target = (host || "127.0.0.1").toString().trim();

  // Reject anything that is not a bare hostname or IP literal. This eliminates
  // shell metacharacters entirely; combined with execFile (no shell) there is
  // no command-injection surface.
  if (!isValidPingHost(target)) {
    return callback(null, `ping: invalid host: ${target}`);
  }

  const isWin = process.platform === "win32";
  const args = isWin ? ["-n", "1", target] : ["-c", "1", target];

  execFile("ping", args, { timeout: 5000, windowsHide: true }, (error, stdout, stderr) => {
    if (error && !stdout) {
      return callback(null, `ping: ${target}: Name or service not known`);
    }
    callback(null, stdout || stderr || "No output");
  });
}

module.exports = { runPing };
