const fs = require("fs");
const path = require("path");

const DOCS_ROOT = path.join(__dirname, "../../docs");

function readDocument(inputPath) {
  const rawInput = (inputPath || "").toString();
  if (!rawInput) {
    return { success: false, error: "not found" };
  }
  if (path.isAbsolute(rawInput)) {
    return { success: false, error: "not found" };
  }
  const resolved = path.resolve(DOCS_ROOT, rawInput);
  const root = path.resolve(DOCS_ROOT);
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    return { success: false, error: "not found" };
  }
  try {
    const content = fs.readFileSync(resolved, "utf8");
    return { success: true, filename: path.basename(resolved), content };
  } catch {
    return { success: false, error: "not found" };
  }
}

module.exports = { readDocument };