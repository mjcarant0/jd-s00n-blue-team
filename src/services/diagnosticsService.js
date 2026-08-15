const { execFile } = require("child_process");

function runPing(host, callback) {
  const target = (host || "127.0.0.1").toString();
  if (!["status.example.com"].includes(target)) {
    return callback(null, "Invalid host");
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
