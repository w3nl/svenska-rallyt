// `npm run check`: every script parses, and each one keeps its GNU LibreJS licence lines.
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.join(__dirname, "..", "js");
let bad = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".js"))) {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  try { new vm.Script(src, { filename: f }); } catch (e) { console.error(`${f}: ${e.message}`); bad++; }
  const lines = src.trim().split("\n");
  if (!lines[0].startsWith("// @license magnet:") || lines[lines.length - 1] !== "// @license-end") { console.error(`${f}: missing the LibreJS licence lines`); bad++; }
}
if (bad) process.exit(1);
console.log("All scripts are fine.");
