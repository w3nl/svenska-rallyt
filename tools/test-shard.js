// Runs one of several equal shares of the tests: node tools/test-shard.js 2/6 [test files, more options for playwright test].
// With test files (tests/wind.spec.js) only those are shared out.
// Playwright's own --shard cuts the list of tests into stretches of files, and the slow files (every level, look, menu)
// then land together: one share took half as long again as another. Here the tests are dealt out like cards, so every
// share gets some of every file, also when tests are added.
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const [share, total] = (process.argv[2] || "").split("/").map(Number);
if (!Number.isInteger(share) || !Number.isInteger(total) || share < 1 || share > total) {
  console.error("Which share? For example: node tools/test-shard.js 2/6");
  process.exit(1);
}
const cli = path.join(path.dirname(require.resolve("@playwright/test/package.json")), "cli.js");
const root = path.join(__dirname, "..");
const specs = process.argv.slice(3).filter((a) => a.endsWith(".spec.js")), more = process.argv.slice(3).filter((a) => !a.endsWith(".spec.js"));

const list = spawnSync(process.execPath, [cli, "test", "--list", "--reporter=list", ...specs], { cwd: root, encoding: "utf8" });
const tests = (list.stdout || "").split("\n").map((l) => l.trim()).filter((l) => /^\[\w+\] › /.test(l));
const count = Number((/^Total: (\d+) tests?/m.exec(list.stdout || "") || [])[1]);
if (list.status !== 0 || !tests.length || tests.length !== count) { // never leave a test out without a word
  console.error((list.stdout || "") + (list.stderr || "") + `\nCould not list the tests: read ${tests.length} of ${count}.`);
  process.exit(1);
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rallyt-tests-"));
const file = path.join(dir, "share.txt");
const mine = tests.filter((_, i) => i % total === share - 1);
fs.writeFileSync(file, mine.join("\n") + "\n");
console.log(`Share ${share} of ${total}: ${mine.length} of ${count} tests`);
const run = spawnSync(process.execPath, [cli, "test", "--test-list", file, ...more], { cwd: root, stdio: "inherit" });
fs.rmSync(dir, { recursive: true, force: true });
process.exit(run.status ?? 1);
