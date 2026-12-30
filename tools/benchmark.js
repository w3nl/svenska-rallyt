// npm run benchmark -- [--quick] [BASE [AFTER]]: drive both Git revisions in the same Chromium.
const fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");
const { parseArgs } = require("util");
const { TYPES } = require("./serve");
const { FILES } = require("./build-site");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "benchmark-results");
const ORIGIN = "http://127.0.0.1";
const TRACKS = { smaland: 0.035, dalsland: 0.242, dalarna: 0.01 };
const PROFILES = {
  high: { quality: "high", smooth: false },
  auto: { quality: "auto", smooth: true },
  mid: { quality: "mid", smooth: true, touch: true },
  low: { quality: "low", smooth: false, touch: true }
};
const QUICK = [["high", "dalsland"], ["mid", "smaland"], ["low", "dalarna"]];
const git = (...args) => execFileSync("git", args, { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 });

function needsRaces(files) {
  const inputs = ["tools/benchmark.js", "tools/promo-video.js", "tools/serve.js", "tools/build-site.js", "tests/helpers.js",
    "package.json", "package-lock.json", ".nvmrc", ".github/workflows/benchmark.yml"];
  const game = FILES.filter((f) => !["privacy.html", "connection.html", "relays.html", "LICENSE"].includes(f));
  return files.some((file) => inputs.includes(file) || game.some((f) => file === f || file.startsWith(f + "/")));
}

// Serve each tree from its own blobs, including its HTML, models and textures. No checkout or live server.
function snapshot(ref) {
  const sha = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").toString().trim();
  const files = new Map();
  for (const line of git("ls-tree", "-rlz", sha, "--", ...FILES).toString().split("\0").filter(Boolean)) {
    const [meta, file] = line.split("\t"), [, , id, size] = meta.split(/ +/);
    files.set(file, { id, size: Number(size) });
  }
  function read(file) {
    const entry = files.get(file);
    if (!entry) throw new Error(`${sha}: missing ${file}`);
    return entry.data ??= git("cat-file", "blob", entry.id);
  }
  const list = read("sw.js").toString().match(/const CORE = (\[[\s\S]*?\]);/);
  if (!list) throw new Error(`${sha}: cannot find CORE in sw.js`);
  const core = JSON.parse(list[1]);
  const offline = [...new Set(core.map((f) => f === "./" ? "index.html" : f))];
  const bytes = offline.reduce((sum, f) => {
    if (!files.has(f)) throw new Error(`${sha}: missing offline file ${f}`);
    return sum + files.get(f).size;
  }, 0);
  const route = (r) => {
    const url = new URL(r.request().url()), file = decodeURIComponent(url.pathname.slice(1)) || "index.html";
    if (url.origin !== ORIGIN || !files.has(file)) return r.fulfill({ status: 404 });
    return r.fulfill({ body: read(file), contentType: TYPES[path.extname(file)] || "application/octet-stream" });
  };
  return { sha, bytes, route };
}

// In the page: leave scheduling to the benchmark, but let the game's tick decide whether to draw.
async function drive({ level, at, quick }) {
  const gl = renderer.getContext(), debug = gl.getExtension("WEBGL_debug_renderer_info");
  const gpu = gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  if (T.key !== level || C.name !== "Lodjur") throw new Error(`Unexpected start: ${T.key}, ${C.name}`);
  dropRivalsAhead();
  Math.random = ownRnd(12345);
  startRace(true);
  run(240);
  const start = Math.floor(at * M);
  place(start); camH = st.h;
  st.vx = Math.sin(st.h) * 24; st.vz = Math.cos(st.h) * 24; st.vf = 24;
  window.scene = { sc: { race: { pace: 0.86 } } };
  pollInput = window.sceneDrive;
  render(1, 0);
  while (warmLeft()) warmUp(64);
  for (let i = 0; i < (quick ? 2 : 8); i++) render(1, 1 / 60);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));

  const ms = quick ? 6000 : 12000, intervals = [], changes = [];
  let first, previous, reflected = 0;
  acc = 0;
  do {
    const ts = await new Promise(requestAnimationFrame), time = performance.now();
    if (first === undefined) last = ts - 1000 / 60;
    const before = last;
    tick(ts);
    if (last === before) continue;
    if (first === undefined) first = time;
    else intervals.push(time - previous);
    previous = time;
    const programs = renderer.info.programs.length, prior = changes.at(-1);
    if (!prior || prior.thrift !== thrift || prior.scale !== paceScale || prior.programs !== programs)
      changes.push({ frame: intervals.length, thrift, scale: paceScale, programs });
    if (world.userData.mirrors?.some((m) => m.u.uMirrorK.value)) reflected++;
  } while (previous - first < ms || intervals.length < 12);
  const error = gl.getError();
  if (error || gl.isContextLost() || !st.running || !(st.idx > start) || RIVALS.length !== 3 || !intervals.length)
    throw new Error(`Invalid race: GL ${error}, ${mode}, samples ${start} → ${st.idx}, ${RIVALS.length} rivals, ${intervals.length} intervals`);
  return { gpu, quality: SETTINGS.quality, start, end: st.idx, speed: st.vf, fullCar: !me.whole.far,
    width: gl.drawingBufferWidth, height: gl.drawingBufferHeight, reflected, changes, intervals };
}

async function race(browser, tree, profile, level, quick) {
  const { seed, noErrors } = require("../tests/helpers");
  const { sceneDrive, GL } = require("./promo-video");
  const { quality, smooth, touch = false } = PROFILES[profile];
  const [width, height] = touch ? (quick ? [400, 180] : [800, 360]) : (quick ? [480, 270] : [1280, 720]);
  const page = await browser.newPage({ baseURL: ORIGIN, viewport: { width, height }, hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1, serviceWorkers: "block" });
  try {
    page.on("pageerror", (e) => console.error(e));
    await page.route("**/*", tree.route);
    await page.addInitScript((lv) => {
      localStorage.setItem("rallyt-level", lv);
      const raf = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (fn) => fn === window.tick ? 0 : raf(fn);
    }, level);
    await seed(page, { settings: { quality, smooth, autoQuality: quality === "auto", rivalCount: 3, sound: false } });
    await page.waitForFunction(() => figures && beasts && !COMING.size);
    await page.evaluate(`window.sceneDrive = ${sceneDrive};`);
    const data = await page.evaluate(drive, { level, at: TRACKS[level], quick });
    noErrors(page);
    if (GL === "mesa" && /swiftshader/i.test(data.gpu)) throw new Error("Mesa requested, got " + data.gpu);
    return data;
  } finally { await page.close(); }
}

function stats(runs) {
  const times = runs.flatMap((r) => r.intervals).sort((a, b) => a - b);
  if (!times.length || times.some((n) => !(n > 0) || !Number.isFinite(n))) throw new Error("Invalid frame intervals");
  const percentile = (p) => times[Math.ceil(times.length * p) - 1];
  return { frames: times.length, fps: 1000 * times.length / times.reduce((a, b) => a + b, 0),
    p95: percentile(0.95), p99: percentile(0.99), worst: times.at(-1), slow: times.filter((n) => n > 50).length };
}

function report(trees, runs, quick) {
  const [base, after] = trees, pct = (a, b) => ((b / a - 1) * 100).toFixed(1) + "%";
  const lines = ["## Rally benchmark", "", `Base \`${base.sha.slice(0, 8)}\` → candidate \`${after.sha.slice(0, 8)}\`.`,
    `Offline files (bytes, index once): ${base.bytes} → ${after.bytes} (${pct(base.bytes, after.bytes)}).`, ""];
  if (!runs.length) return lines.concat("No game or benchmark changes. Races skipped.").join("\n");
  lines.push(`${runs.length} runs · ${quick ? "short, reduced viewport" : "full"} · ${runs[0].gpu}`, "",
    "Advisory only. Touch is emulated; software WebGL is not a measure of device FPS. Lower frame times are better.", "",
    "| Profile / track | Frames | FPS | Δ FPS | p95 ms | p99 ms | Worst ms | >50 ms | Min. scale |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|");
  for (const [profile, config] of Object.entries(PROFILES)) {
    const group = runs.filter((r) => r.profile === profile);
    if (!group.length) continue;
    const [a, b] = [0, 1].map((side) => {
      const part = group.filter((r) => r.side === side);
      const scale = Math.min(...part.flatMap((r) => r.changes.map((c) => c.scale)));
      return { ...stats(part), scale };
    });
    const pair = (key, digits = 0) => `${a[key].toFixed(digits)} → ${b[key].toFixed(digits)}`;
    const name = `${config.touch ? "Touch" : "Desktop"} ${profile} / ${quick ? group[0].level : "3 tracks"}`;
    lines.push(`| ${name} | ${pair("frames")} | ${pair("fps", 2)} | ${pct(a.fps, b.fps)} | ${pair("p95", 1)} | ${pair("p99", 1)} | ${pair("worst", 1)} | ${pair("slow")} | ${pair("scale", 2)} |`);
  }
  return lines.join("\n");
}

async function main() {
  const { values: { quick, plan }, positionals } = parseArgs({ allowPositionals: true,
    options: { quick: { type: "boolean" }, plan: { type: "boolean" } } });
  if (positionals.length > 2) throw new Error("Expected [BASE [AFTER]]");
  const [base = "origin/main", after = "HEAD"] = positionals, trees = [base, after].map(snapshot);
  const runs = [];
  const show = () => {
    const text = report(trees, runs, quick);
    console.log(text);
    if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
  };
  if (plan) {
    const changed = needsRaces(git("diff", "--name-only", "--no-renames", "-z", trees[0].sha, trees[1].sha).toString().split("\0"));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `races=${changed}\n`);
    if (!changed) show();
    else console.log("Game or benchmark changed: run the races.");
    return;
  }
  const { chromium } = require("@playwright/test"), { GL } = require("./promo-video");
  const args = ["--use-gl=angle", "--ignore-gpu-blocklist", ...(GL === "mesa" ?
    ["--use-angle=gl-egl", "--enable-gpu"] : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])];
  // Full Chromium for timing; its GPU process can refuse software Mesa.
  const channel = GL === "mesa" && process.env.LIBGL_ALWAYS_SOFTWARE ? undefined : "chromium";
  const browser = await chromium.launch({ args, channel, executablePath: process.env.PW_CHROMIUM });
  try {
    const cases = quick ? QUICK : Object.keys(PROFILES).flatMap((p) => Object.keys(TRACKS).map((lv) => [p, lv]));
    for (const [profile, level] of cases) for (const side of [0, 1, 1, 0]) {
      const tree = trees[side];
      console.log(`${runs.length + 1}/${cases.length * 4} ${tree.sha.slice(0, 8)} ${profile} ${level}`);
      const data = await race(browser, tree, profile, level, quick);
      if (runs.length && data.gpu !== runs[0].gpu) throw new Error("WebGL renderer changed: " + data.gpu);
      runs.push({ side, profile, level, ...data });
    }
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, "races.json"), JSON.stringify({ trees, quick: !!quick, chromium: browser.version(), runs }, null, 2));
    show();
  } finally { await browser.close(); }
}

module.exports = { needsRaces, stats, report };
if (require.main === module) main().catch((e) => { console.error(e); process.exitCode = 1; });
