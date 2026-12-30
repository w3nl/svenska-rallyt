// tools/test-plan.js: which tests a change needs in CI.
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
const { planFor, output, RULES, ALL } = require("../tools/test-plan");
const { needsRaces } = require("../tools/benchmark");
const ROOT = path.join(__dirname, "..");

test("the PR report skips races only outside the game and benchmark inputs", () => {
  const docs = ["docs/ideas.md", "README.md", "android/release-notes/nl-NL.txt", "privacy.html"];
  expect(needsRaces(docs)).toBe(false);
  for (const f of ["js/look.js", "vendor/models/animals.bin", "index.html", "sw.js", "tools/benchmark.js",
    "tools/promo-video.js", "tests/helpers.js", ".github/workflows/benchmark.yml"])
    expect(needsRaces([...docs, f]), f).toBe(true);
});

test("documents need no tests, a page or a tool its own, and anything of the game every test", () => {
  const plan = (...files) => planFor(files).tests;
  expect(plan("docs/ideas.md", "README.md", "AGENTS.md", "docs/screenshots/a.webp")).toEqual([]);
  expect(plan("docs/ideas.md", "docs/wildlife.md")).toEqual(["animals"]);
  expect(plan("android/release-notes/nl-NL.txt", "android/build.gradle.kts")).toEqual(["play"]);
  expect(plan("docs/store-listings.md")).toEqual(["play"]);
  expect(plan("linux/main.js", "linux/package-lock.json", ".github/workflows/linux.yml")).toEqual([]);
  expect(plan("docs/store-assets/play/nl/feature-graphic.jpg", "tools/play-store.js", ".github/workflows/store.yml")).toEqual(["play"]);
  expect(plan("tests/wind.spec.js", "cloudflare/turn/worker.mjs", "docs/turn.md")).toEqual(["connection", "wind"]);
  for (const f of ["js/cup.js", "css/game.css", "index.html", "sw.js", "vendor/three.min.js", "icons/icon.png", "tests/helpers.js", "package-lock.json",
    "playwright.config.js", "tools/serve.js", "tools/test-plan.js", "tools/test-shard.js", ".github/workflows/tests.yml", "something/new.txt"]) expect(plan("README.md", f), f).toBe(ALL);

  expect(output({ tests: [] })).toEqual({ shares: [], specs: [] });
  expect(output({ tests: ALL })).toEqual({ shares: [1, 2, 3, 4, 5, 6], specs: [] });
  expect(output({ tests: ["gone", "wind"] })).toEqual({ shares: [1], specs: ["tests/wind.spec.js"] }); // a test that was taken away
});

test("every test the rules name exists, and a test that reads or opens a file outside the game is named for it", () => {
  const tests = fs.readdirSync(__dirname).filter((f) => f.endsWith(".spec.js")).map((f) => f.slice(0, -8));
  for (const [re, names] of RULES) if (Array.isArray(names)) for (const n of names) expect(tests, String(re)).toContain(n);
  // the files that would not run every test: a test whose code (not its comments) names one must be among those it runs
  const apart = execFileSync("git", ["ls-files"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => /\.(md|js|mjs|html)$/.test(f) && !f.startsWith("tests/") && planFor([f]).tests !== ALL);
  expect(apart.length).toBeGreaterThan(10);
  for (const name of tests.filter((n) => n !== "plan")) {
    const code = fs.readFileSync(path.join(__dirname, name + ".spec.js"), "utf8").split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).map((l) => l.replace(/\s\/\/ .*$/, "")).join("\n");
    for (const f of apart) {
      const base = path.basename(f).replace(/\.js$/, "");
      if (new RegExp(`["'/]${base.replace(/\./g, "\\.")}(\\.js)?["'?]`).test(code)) expect(planFor([f]).tests, `${name} uses ${f}`).toContain(name);
    }
  }
});
