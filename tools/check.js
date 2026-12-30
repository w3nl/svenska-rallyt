// `npm run check`: every script parses and keeps its GNU LibreJS licence lines; CACHE in sw.js matches GAME_VERSION;
// every script in index.html, and every file the app needs offline, is in CORE and copied by the site build;
// the Cloudflare Pages build watch paths in docs/cloudflare-pages.md match what the build copies; docs/levels.md and docs/neighbours-rally.md are up to date.
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let bad = 0;
const fail = (msg) => { console.error(msg); bad++; };

const scripts = fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => "js/" + f).concat(["sw.js"]);
for (const f of scripts) {
  const src = read(f);
  try { new vm.Script(src, { filename: f }); } catch (e) { fail(`${f}: ${e.message}`); }
  const lines = src.trim().split("\n");
  if (!lines[0].startsWith("// @license magnet:") || lines[lines.length - 1] !== "// @license-end") fail(`${f}: missing the LibreJS licence lines`);
}

// the game's scripts share one scope: a second top-level function of the same name silently takes the first one's place
{
  const seen = new Map();
  for (const f of scripts.filter((f) => f.startsWith("js/"))) for (const m of read(f).matchAll(/^(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (seen.has(m[1]) && seen.get(m[1]) !== f + m.index) fail(`${f}: ${m[1]} is also a top-level name in ${seen.get(m[1]).replace(/\d+$/, "")}`);
    else seen.set(m[1], f + m.index);
  }
}

const version = (read("js/settings.js").match(/const GAME_VERSION = (\d+);/) || [])[1];
const cache = (read("sw.js").match(/const CACHE = "rallyt-v(\d+)";/) || [])[1];
if (!version || version !== cache) fail(`sw.js CACHE (rallyt-v${cache}) and GAME_VERSION (${version}) must match`);

const core = JSON.parse("[" + (read("sw.js").match(/const CORE = \[([\s\S]*?)\];/) || [, ""])[1].replace(/\n/g, " ") + "]");
const html = read("index.html");
const used = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));
used.push(...[...html.matchAll(/<link rel="(?:stylesheet|manifest|icon|apple-touch-icon)" href="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u)));
for (const u of used) if (!core.includes(u)) fail(`index.html uses ${u}, but it is not in CORE in sw.js`);
for (const u of core) if (u !== "./" && !fs.existsSync(path.join(ROOT, u))) fail(`CORE lists ${u}, which does not exist`);
// every picture of a level or the film is there in both sizes, and the small one is kept for offline play
for (const d of ["icons/scenes", "icons/film"]) {
  const pics = (p) => fs.readdirSync(path.join(ROOT, p)).filter((f) => f.endsWith(".webp"));
  for (const f of pics(d)) {
    if (!core.includes(`${d}/${f}`)) fail(`${d}/${f} is not in CORE in sw.js`);
    if (!fs.existsSync(path.join(ROOT, d, "big", f))) fail(`${d}/big/${f} is missing: npm run scenes`);
  }
  for (const f of pics(d + "/big")) if (!pics(d).includes(f)) fail(`${d}/big/${f} has no small one beside it`);
}
const { FILES } = require("./build-site.js");
for (const u of core) if (u !== "./" && !FILES.some((f) => u === f || u.startsWith(f + "/"))) fail(`${u} is in CORE but not copied by tools/build-site.js`);
const manifest = JSON.parse(read("manifest.webmanifest"));
for (const i of manifest.icons) if (!core.includes(i.src)) fail(`manifest icon ${i.src} is not in CORE`);

// The build watch paths for the Cloudflare Pages previews (docs/cloudflare-pages.md) cover what the build copies.
const watch = ((read("docs/cloudflare-pages.md").match(/\*Include paths\*:\s*`([^`]+)`/) || [])[1] || "").split(",").map((s) => s.trim()).filter(Boolean);
if (!watch.length) fail("docs/cloudflare-pages.md: the build watch paths (*Include paths*) are missing");
const wanted = FILES.map((f) => (fs.statSync(path.join(ROOT, f)).isDirectory() ? f + "/*" : f)).concat(["tools/build-site.js"]);
for (const w of wanted) if (!watch.includes(w)) fail(`${w} is built but not in the Cloudflare watch paths in docs/cloudflare-pages.md`);
for (const w of watch) if (!wanted.includes(w)) fail(`docs/cloudflare-pages.md watches ${w}, which the build does not copy`);

// The scripts share one scope: a function with a name that another file has already silently takes its place.
const names = new Map();
for (const f of scripts) if (f !== "sw.js") for (const m of read(f).matchAll(/^(?:async )?function\*? ?([\w$]+)/gm)) { if (names.has(m[1])) fail(`${f}: function ${m[1]}() is in ${names.get(m[1])} too`); names.set(m[1], f); }

// Every text key in STR (js/i18n.js) once: a second entry with the same key silently replaces the first.
const strKeys = (read("js/i18n.js").match(/^  [A-Za-z_][\w]*:/gm) || []).map((k) => k.trim().slice(0, -1));
const seenKeys = new Set();
for (const k of strKeys) { if (seenKeys.has(k)) fail(`js/i18n.js: the text key ${k} is there twice`); seenKeys.add(k); }

// What's new in Google Play: a text for each language, not too long
try {
  const got = require("./play-upload.js").releaseNotes().map((n) => n.language).join();
  if (got !== "en-GB,nl-NL,sv-SE") fail(`android/release-notes has ${got}, not en-GB, nl-NL and sv-SE`);
} catch (e) { fail(e.message); }

// The store page: texts and pictures for each language, within Google Play's limits
try { require("./play-store.js").storePage(); } catch (e) { fail(e.message); }

// The Snap Store's page (docs/snap-store.md): texts and pictures within its limits, and the summary the snap itself carries
try {
  const { sizeOf } = require("./play-store.js"), doc = "docs/snap-store.md", dir = "docs/store-assets/snap";
  const texts = [...fs.readFileSync(path.join(ROOT, doc), "utf8").matchAll(/^```text\n([\s\S]*?)\n```$/gm)].map((m) => m[1].trim());
  [["title", 40], ["summary", 78], ["description", 4096]].forEach(([field, max], i) => {
    if (!texts[i] || texts[i].length > max) fail(`${doc}: the ${field} has ${(texts[i] || "").length} characters, must be 1 to ${max}`);
  });
  if (!/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}$/.test(texts[3] || "")) fail(`${doc}: the fourth text must be the video, https://www.youtube.com/watch?v=…`);
  const summary = JSON.parse(fs.readFileSync(path.join(ROOT, "linux", "electron-builder.json"), "utf8")).snapcraft.core24.summary;
  if (texts[1] !== summary) fail(`${doc}: the summary is not the one in linux/electron-builder.json`);
  // snapcraft.yaml (the store's own Builds service) carries the same summary, and reads the version as linux.yml does
  const craft = fs.readFileSync(path.join(ROOT, "snapcraft.yaml"), "utf8");
  if ((/^summary: (.*)$/m.exec(craft) || [])[1] !== summary) fail("snapcraft.yaml: the summary is not the one in linux/electron-builder.json");
  if (!/^const GAME_VERSION = ([0-9]+);.*$/m.test(fs.readFileSync(path.join(ROOT, "js", "settings.js"), "utf8"))) fail("snapcraft.yaml cannot read GAME_VERSION from js/settings.js");
  for (const f of ["linux/svenska-rallyt.desktop", "icons/icon-512.png"]) if (!fs.existsSync(path.join(ROOT, f))) fail(`snapcraft.yaml needs ${f}`);
  const look = (file, ok, kb) => {
    const data = fs.readFileSync(path.join(ROOT, dir, file)), [w, h] = sizeOf(data);
    if (!ok(w, h) || data.length > kb * 1024) fail(`${dir}/${file}: ${w}×${h}, ${Math.round(data.length / 1024)} kB, outside the Snap Store's limits`);
  };
  look("icon.png", (w, h) => w === h && w >= 256 && w <= 512, 256);
  look("banner.jpg", (w, h) => w === 1920 && h === 640, 2048);
  const shots = fs.readdirSync(path.join(ROOT, dir)).filter((f) => /^screenshot-\d.*\.jpg$/.test(f));
  if (shots.length < 1 || shots.length > 5) fail(`${dir}: ${shots.length} screenshots, must be 1 to 5`);
  for (const f of shots) look(f, (w, h) => w >= 480 && h >= 480 && w <= 3840 && h <= 2160, 2048);
} catch (e) { fail("the Snap Store's page: " + e.message); }

// The table of the levels (docs/levels.md) matches the game's data
try {
  const { levelsTable, OUT, duelTable, DUEL_OUT } = require("./levels.js");
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== levelsTable()) fail("docs/levels.md is older than js/data.js: run npm run levels");
  if (!fs.existsSync(DUEL_OUT) || fs.readFileSync(DUEL_OUT, "utf8") !== duelTable()) fail("docs/neighbours-rally.md is older than js/cup.js or js/data.js: run npm run levels");
} catch (e) { fail("docs/levels.md or docs/neighbours-rally.md: " + e.message); }

// The page of the animals (docs/animals.md) matches the game's data
try {
  const { animalsPage, OUT } = require("./fauna.js");
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== animalsPage()) fail("docs/animals.md is older than js/data.js or tools/fauna.js: run npm run animals -- page");
} catch (e) { fail("docs/animals.md: " + e.message); }

if (bad) process.exit(1);
console.log("All scripts are fine, and the offline list is complete.");
