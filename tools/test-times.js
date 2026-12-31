// How long each test takes, for test-shard.js, which deals the tests out so that every share has as much work. Reads the
// logs of the last good runs on GitHub and writes tools/test-times.json (seconds per test on a middling runner).
//
// Usage: npm run test:times [-- 8]   (how many runs; needs the GitHub command line tool, gh)
// Not needed for every new test: one without a time counts as the middle of its file. Run it now and then, or when the
// shares have grown apart.
const fs = require("fs"), path = require("path"), { promisify } = require("util"), gh = promisify(require("child_process").execFile);
const REPO = "repos/w3nl/svenska-rallyt/actions/", RUNS = Math.max(2, +process.argv[2] || 8), BIG = { maxBuffer: 1 << 28 };
const get = async (url) => (await gh("gh", ["api", REPO + url], BIG)).stdout;
const median = (l) => { l.sort((a, b) => a - b); const h = l.length >> 1; return l.length % 2 ? l[h] : (l[h - 1] + l[h]) / 2; };

/** The tests that passed in a log, with their seconds: "✓  12 [desktop] › tests/x.spec.js:9:1 › what it says (12.4s)". */
function readLog(log) {
  const out = [];
  for (const l of log.split("\n")) {
    const m = /✓\s+\d+ \[(\w+)\] › (tests\/[^:]+):\d+:\d+ › (.*) \(([\d.]+)(ms|s|m)\)\s*$/.exec(l);
    if (m) out.push([`[${m[1]}] ${m[2]} › ${m[3]}`, m[4] * { ms: 0.001, s: 1, m: 60 }[m[5]]]);
  }
  return out;
}
/** One runner is up to twice as fast as another. So look for a time per test and a pace per runner that together fit. */
function fit(jobs) {
  const time = new Map(), pace = jobs.map(() => 1), seen = new Map();
  jobs.forEach((list, j) => list.forEach(([k, s]) => { if (s > 0.05) seen.set(k, [...(seen.get(k) || []), [j, s]]); }));
  for (let n = 0; n < 40; n++) {
    for (const [k, l] of seen) time.set(k, median(l.map(([j, s]) => s / pace[j])));
    jobs.forEach((list, j) => { const l = list.filter(([k]) => time.has(k)).map(([k, s]) => s / time.get(k)); if (l.length) pace[j] = median(l); });
    const mid = Math.exp(pace.reduce((a, p) => a + Math.log(p), 0) / pace.length); pace.forEach((p, j) => { pace[j] = p / mid; });
  }
  return time;
}

async function main() {
  const runs = JSON.parse(await get(`workflows/tests.yml/runs?status=success&per_page=${RUNS * 3}`)).workflow_runs, jobs = [];
  let n = 0;
  for (const r of runs) { // only runs of every test, which have several shares
    if (n === RUNS) break;
    const ids = JSON.parse(await get(`runs/${r.id}/jobs?per_page=50`)).jobs.filter((j) => /^test \(/.test(j.name)).map((j) => j.id);
    if (ids.length < 6) continue;
    jobs.push(...(await Promise.all(ids.map((id) => get(`jobs/${id}/logs`)))).map(readLog)); n++;
  }
  // only tests of the newest run: what was renamed or taken away goes
  const now = new Set(jobs.slice(0, jobs.length / n).flatMap((l) => l.map(([k]) => k))), time = fit(jobs);
  const out = Object.fromEntries([...time].filter(([k]) => now.has(k)).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, s]) => [k, Math.round(s * 10) / 10]));
  fs.writeFileSync(path.join(__dirname, "test-times.json"), JSON.stringify(out, null, 1) + "\n");
  console.log(`${Object.keys(out).length} tests from ${n} runs, ${Math.round(Object.values(out).reduce((a, s) => a + s, 0) / 60)} minutes of work`);
}
module.exports = { readLog, fit };
if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
