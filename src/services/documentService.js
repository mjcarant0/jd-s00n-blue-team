const fs = require("fs");
const path = require("path");

const DOCS_ROOT = path.join(__dirname, "../../docs");

function readDocument(inputPath) {
  const rawInput = (inputPath || "").toString();
  const normalizedDocsRoot = path.resolve(DOCS_ROOT);
  const resolvedPath = path.resolve(normalizedDocsRoot, rawInput);
  if (!resolvedPath.startsWith(normalizedDocsRoot + path.sep) && resolvedPath !== normalizedDocsRoot) {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }
  try {
    const content = fs.readFileSync(resolvedPath, "utf8");
    return { success: true, filename: rawInput, content };
  } catch {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }
}

module.exports = { readDocument };
