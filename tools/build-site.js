// `npm run build`: copies the game into _site/ for GitHub Pages and the Cloudflare Pages previews (docs/cloudflare-pages.md).
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "_site");
const FILES = ["index.html", "privacy.html", "relays.html", "connection.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "vendor", "icons"];
module.exports = { FILES };
if (require.main === module) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT);
  for (const f of FILES) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
  console.log("Built _site/");
}
