// `npm run build`: copies the game into _site/ for GitHub Pages and the Cloudflare Pages previews (docs/cloudflare-pages.md).
// `node tools/build-site.js --app`: the same for the Android and Linux apps, without the films' MP4 (docs/films.md):
// their Chromium always plays the WebM, so the MP4 would only make the app some 25 MB bigger.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "_site");
const FILES = ["index.html", "privacy.html", "relays.html", "connection.html", "LICENSE", "manifest.webmanifest", "sw.js", "css", "js", "vendor", "icons"];
module.exports = { FILES };
if (require.main === module) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT);
  for (const f of FILES) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });
  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
  if (process.argv.includes("--app")) {
    const dir = path.join(OUT, "vendor", "film"), book = path.join(dir, "films.json"), j = JSON.parse(fs.readFileSync(book, "utf8"));
    for (const [name, film] of Object.entries(j.films)) if (film.webm) { fs.rmSync(path.join(dir, name + ".mp4"), { force: true }); delete film.mp4; }
    fs.writeFileSync(book, JSON.stringify(j));
  }
  console.log("Built _site/" + (process.argv.includes("--app") ? " for the apps" : ""));
}
