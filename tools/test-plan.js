// Which tests does a change need? For CI (.github/workflows/tests.yml): node tools/test-plan.js FROM [TO]
// compares two commits and says which test files to run, over how many shares. All the game's scripts share one scope and
// one world, so a change to the game itself always runs every test; only what stands apart from it is in RULES. The first
// rule that fits a file counts, and a file no rule knows runs everything: a mistake here may cost time, never a missed test.
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, ".."), SHARES = 12, PER_SHARE = 3; // shares for everything; test files per share for a part
const ALL = "all";
const RULES = [ // [which files, the tests that read or open them]
  [/^tests\/(\w+)\.spec\.js$/, (m) => [m[1]]],
  [/^docs\/wildlife\.md$/, ["animals"]],
  [/^docs\/(store-listings\.md$|store-assets\/play\/)/, ["play"]],
  [/^docs\//, []],
  [/^[^/]+\.md$/, []],
  [/^android\/release-notes\//, ["play"]],
  [/^tools\/play-(upload|store)\.js$/, ["play"]],
  [/^tools\/snap-credentials\.js$/, ["snap"]],
  [/^android\//, []], // the app itself is built by android.yml; the android tests are about the game's side
  [/^linux\//, []],
  [/^snapcraft\.yaml$/, []], // only the Snap Store's own Builds service and snapcraft by hand build it // linux.yml builds the app and plays it (linux/app-test.js)
  [/^cloudflare\/turn\/worker\.mjs$/, ["connection"]],
  [/^cloudflare\//, []],
  [/^relays\.html$/, ["relays", "connection", "pwa"]],
  [/^connection\.html$/, ["connection"]],
  [/^privacy\.html$/, []],
  [/^tools\/(promo-video|scenes)\.js$/, ["intro"]],
  [/^tools\/benchmark\.js$/, ["benchmark", "plan"]],
  [/^(tools\/(own|examples)\.js|examples\/.*)$/, ["own"]],
  [/^tools\/(\w+\.py|(build-aab|build-site|check|fauna|levels|maps|race-order-sim|store-assets|vendor-trystero)\.js)$/, []], // npm run check, or by hand
  [/^\.github\/workflows\/(android|benchmark|check|linux|pages|store|video)\.yml$/, []],
  [/^\.gitignore$/, []],
  [/^\.github\/FUNDING\.yml$/, []], // GitHub's Sponsor button; the game's own links are in js/settings.js
];

/** The tests for these changed files: ALL, or a sorted list of names (tests/<name>.spec.js), empty for none. */
function planFor(files) {
  const names = new Set();
  for (const f of files) {
    let hit = null;
    for (const [re, tests] of RULES) {
      const m = re.exec(f);
      if (m) { hit = typeof tests === "function" ? tests(m) : tests; break; }
    }
    if (!hit) return { tests: ALL, why: f };
    hit.forEach((n) => names.add(n));
  }
  return { tests: [...names].sort(), why: "" };
}

/** What the workflow reads: the shares to run (none: []) and the test files (none named: all of them). */
function output({ tests }) {
  const specs = tests === ALL ? [] : tests.map((n) => `tests/${n}.spec.js`).filter((f) => fs.existsSync(path.join(ROOT, f))); // a test taken away
  const n = tests === ALL ? SHARES : Math.min(SHARES, Math.ceil(specs.length / PER_SHARE));
  return { shares: Array.from({ length: n }, (_, i) => i + 1), specs };
}

if (require.main === module) {
  const [from, to = "HEAD"] = process.argv.slice(2);
  // --no-renames: a file that moved counts at its old place too
  const git = from ? spawnSync("git", ["diff", "--name-only", "--no-renames", "-z", from, to], { cwd: ROOT, encoding: "utf8" }) : { status: 1, stderr: "no commit to compare with" };
  const files = (git.stdout || "").split("\0").filter(Boolean);
  const plan = git.status === 0 ? planFor(files) : { tests: ALL, why: `git could not compare (${(git.stderr || "").trim()})` };
  const { shares, specs } = output(plan);
  console.log(`${files.length} files changed: ` + (plan.tests === ALL ? `every test, because of ${plan.why}` : specs.length ? `only ${specs.join(", ")}` : "no tests needed"));
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `shares=${JSON.stringify(shares)}\nspecs=${specs.join(" ")}\n`);
}

module.exports = { planFor, output, RULES, ALL };
