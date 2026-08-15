const fs = require("fs");
const path = require("path");

const DOCS_ROOT = path.join(__dirname, "../../docs");

function readDocument(inputPath) {
  const rawInput = (inputPath || "readme.txt").toString();
  const resolvedPath = path.resolve(DOCS_ROOT, rawInput);
  if (!resolvedPath.startsWith(`${path.resolve(DOCS_ROOT)}${path.sep}`)) {
    return { success: false, error: "Document not found" };
  }
  try {
    if (!fs.statSync(resolvedPath).isFile()) throw new Error("Not a file");
    const content = fs.readFileSync(resolvedPath, "utf8");
    return { success: true, filename: rawInput, content };
  } catch {
    return { success: false, error: `Cannot read file: ${rawInput}` };
  }
}

module.exports = { readDocument };
