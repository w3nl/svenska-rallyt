// `npm run build`: copies the game into _site/ for GitHub Pages.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "_site");
const FILES = ["index.html", "LICENSE", "css", "js"];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);
for (const f of FILES) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log("Built _site/");
