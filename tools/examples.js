// `npm run examples`: writes the game's own tracks and cars as files (js/own-files.md) in examples/, to learn from, to
// change and to open in the game. `--check` (part of `npm run check`) only says whether they are still as in js/data.js.
// A file can hold less than the game's own levels, whose landmarks (a harbour, a mine, a canal …) are code: what is left
// out of each stands in examples/README.md. A car is a file with a `base`: its body is drawn by code too.
const fs = require("fs"), path = require("path"), { load } = require("./own.js");
const DIR = path.join(__dirname, "..", "examples"), { ownRead, LEVELS, CARS } = load();
const COLOURS = ["col", "roof", "stripe", "hub", "spokes", "pillar", "mirror", "seat", "seam", "flap", "sky", "mist", "ground", "berm", "road", "mark", "dust", "seaCol", "cloudCol", "dome", "hemi", "sun"];
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "");
const round = (v, n) => +v.toFixed(n);
// colours as "#rrggbb"; in hemi and sun the last number is the strength
const hex = (v) => "#" + v.toString(16).padStart(6, "0");
function plain(v, k) {
  if (COLOURS.includes(k)) return Array.isArray(v) ? v.map((x, i) => (k !== "dome" && i === v.length - 1 ? x : hex(x))) : typeof v === "number" ? hex(v) : v;
  return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([q, x]) => [q, q === "balloons" ? x : plain(x, q)])) : v;
}
const points = (route) => route.map((p) => p.map((x) => round(x, 1)));
function risePoints(L) { // the height as points: every 1/76, and where a flat stretch over a lake begins and ends
  const at = new Set(); for (let i = 0; i <= 76; i++) if (L.stage || i < 76) at.add(round(i / 76, 4));
  for (const K of [L.lake, L.icelake]) if (K) { at.add(K.from); at.add(K.to); }
  const K = L.icelake, ice = (u) => (K && u >= K.from && u <= K.to ? K.level || K.from : u); // (over the ice it is flat: a file has no islands in it)
  const P = [...at].sort((a, b) => a - b).map((u) => [u, round(L.rise(ice(u)), 2)]);
  return P.filter((p, i) => !i || i === P.length - 1 || p[1] !== P[i - 1][1] || p[1] !== P[i + 1][1]);
}
// takes out what a file cannot hold, and tells what
function fit(file) {
  const out = [];
  for (let n = 0; n < 40; n++) {
    const r = ownRead(JSON.stringify(file)); if (!r.errors) return { file, out };
    const no = r.errors.map((e) => /^([\w.]+): is not a field/.exec(e)).filter(Boolean); if (!no.length) return { file, out, errors: r.errors };
    for (const [, at] of no) { const ks = at.split("."), last = ks.pop(); delete ks.reduce((o, k) => o[k], file)[last]; out.push(ks.slice(1).concat(last).join(".")); }
  }
}
const text = (o) => JSON.stringify(o, null, 1).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (_, s) => "[" + s.replace(/\s*\n\s*/g, " ") + "]") + "\n";

const files = {}, levels = [], cars = [], wrong = [];
for (const k in LEVELS) {
  const { samples, rise, feud, tale, ...L } = LEVELS[k], level = { ...plain(L, ""), name: L.name + " 2", route: points(L.route) }; // (the neighbours and the samples are the game's own business)
  if (L.rail && L.falls) level.falls.bridge--; // (the bridge over the railway is not there)
  if (!L.sea) delete level.seals; // (Haparanda's lie on the ice)
  const tall = level.lighthouse === "tall"; if (tall) level.lighthouse = true;
  if (rise) level.rise = risePoints(LEVELS[k]);
  const r = fit({ format: "svenska-rallyt", v: 1, kind: "level", id: k, level }), f = `levels/${k}.rallyt.json`;
  if (tall) r.out.push('lighthouse: "tall"');
  if (r.errors) wrong.push(`${f}\n  ${r.errors.join("\n  ")}`);
  files[f] = text(r.file); levels.push(`| [${L.name}](${f}) | ${L.desc.en} | ${r.out.map((x) => "`" + x + "`").join(", ") || "–"} |`);
}
for (const c of CARS) {
  const { len, wid, shape, extra, story, ...rest } = c, car = { name: c.name + " 2", desc: c.desc, base: c.name, ...plain(rest), extra: extra ? extra.split(" ") : [] }; car.name = c.name + " 2";
  let r = fit({ format: "svenska-rallyt", v: 1, kind: "car", id: slug(c.name), car }); const f = `cars/${slug(c.name)}.rallyt.json`;
  if (r.errors && r.errors.every((e) => e.startsWith("car.extra"))) { delete r.file.car.extra; r = fit(r.file); } // (parts only the base has: they come along with it)
  if (r.errors) wrong.push(`${f}\n  ${r.errors.join("\n  ")}`);
  files[f] = text(r.file); cars.push(`| [${c.name}](${f}) | ${c.year} | ${c.kmh} km/h | ${c.desc.en} |`);
}
files["README.md"] = `# Examples: the game's own tracks and cars as files

Every track and car of the game as a file you can open in it (📦 *Own tracks and cars*), change and send on, and examples for an AI
that makes a new one. How such a file works: [\`js/own-files.md\`](../js/own-files.md). Give a file you change an \`id\` and a \`name\`
of its own, and look at it with \`npm run own -- file.json --look DIR\`.

Made by \`npm run examples\` from \`js/data.js\`: do not change them here. Each has a 2 behind its name, to tell it from the game's own.

## Tracks

The road, height, land, light, weather and animals are the game's. Landmarks that are built by code of their own are not in a file;
the last column names those fields.

| Track | What it is like | Left out |
|---|---|---|
${levels.join("\n")}

## Cars

Each starts from the game's car (\`base\`), which gives the body, and names everything a file can change: colours, engine, gears, weight, speed, grip.
For a body of its own (\`shape\`) see the second car in \`js/own-files.md\`.

| Car | Year | Top speed | What it is like |
|---|---|---|---|
${cars.join("\n")}
`;
if (wrong.length) { console.error("✗ " + wrong.join("\n✗ ")); process.exit(1); }

const old = ["levels", "cars"].flatMap((d) => (fs.existsSync(path.join(DIR, d)) ? fs.readdirSync(path.join(DIR, d)).map((f) => `${d}/${f}`) : [])).filter((f) => f.endsWith(".rallyt.json") && !(f in files));
if (process.argv.includes("--check")) {
  const stale = Object.keys(files).filter((f) => { try { return fs.readFileSync(path.join(DIR, f), "utf8") !== files[f]; } catch (_) { return true; } }).concat(old);
  if (stale.length) { console.error(`examples/ is older than js/data.js (${stale.slice(0, 5).join(", ")}): run npm run examples`); process.exit(1); }
  console.log("The example files are as the game's own tracks and cars.");
} else {
  for (const d of ["levels", "cars"]) fs.mkdirSync(path.join(DIR, d), { recursive: true });
  for (const f of old) fs.unlinkSync(path.join(DIR, f));
  for (const f in files) fs.writeFileSync(path.join(DIR, f), files[f]);
  console.log(`${Object.keys(files).length - 1} files in examples/`);
}
