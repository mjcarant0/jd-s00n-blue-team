const fs = require("fs");
const path = require("path");

const DOCS_ROOT = path.resolve(__dirname, "../../docs");

function readDocument(inputPath) {
  const rawInput = (inputPath || "readme.txt").toString();

  // Only allow a plain filename inside DOCS_ROOT. Strip any directory
  // components so "../", absolute paths, and NUL tricks cannot escape.
  const safeName = path.basename(rawInput);
  if (!safeName || safeName !== rawInput || safeName.includes("\0")) {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }

  const resolvedPath = path.resolve(DOCS_ROOT, safeName);

  // Defense in depth: confirm the resolved path is still within DOCS_ROOT.
  if (resolvedPath !== DOCS_ROOT && !resolvedPath.startsWith(DOCS_ROOT + path.sep)) {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }

  try {
    // Reject symlinks / non-regular files.
    const st = fs.lstatSync(resolvedPath);
    if (!st.isFile()) {
      return { success: false, error: `Cannot read file: ${rawInput}` };
    }
    const content = fs.readFileSync(resolvedPath, "utf8");
    return { success: true, filename: safeName, content };
  } catch {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }
}

module.exports = { readDocument };
