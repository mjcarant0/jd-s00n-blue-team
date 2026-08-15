const { execFile } = require("child_process");
const dns = require("dns").promises;

function isPrivateIpv4(address) {
  const [a, b] = address.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

async function runPing(host, callback) {
  const target = (host || "127.0.0.1").toString();
  if (!/^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(target) || target.length > 253) {
    return callback(null, "Invalid host");
  }
  try {
    const records = await dns.lookup(target, { all: true, verbatim: true });
    if (!records.length || records.some((record) => record.family !== 4 || isPrivateIpv4(record.address))) {
      return callback(null, "Destination address is not allowed");
    }
    // Ping the validated address, never the hostname, to avoid DNS rebinding
    // between validation and process execution.
    host = records[0].address;
  } catch {
    return callback(null, "Host could not be resolved");
  }
  const isWin = process.platform === "win32";
  const args = isWin ? ["-n", "1", host] : ["-c", "1", host];
  execFile("ping", args, { timeout: 5000, windowsHide: true }, (error, stdout, stderr) => {
    if (error && !stdout) {
      return callback(null, `ping: ${target}: Name or service not known`);
    }
    callback(null, stdout || stderr || "No output");
  });
}

module.exports = { runPing };
