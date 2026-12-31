// Runs one of several equal shares of the tests: node tools/test-shard.js 2/12 [test files, more options for playwright test].
// With test files (tests/wind.spec.js) only those are shared out.
// Playwright's own --shard cuts the list of tests into stretches of files, and the slow files (every level, look, menu)
// then land together: one share took half as long again as another. Here the tests are dealt out by how long they take
// (test-times.json, made by npm run test:times): the longest first, each to the share with the least work so far. A share
// can still take longer than another, because one of GitHub's runners is up to twice as fast as the next.
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

/** Seconds for a test as Playwright lists it; one without a time counts as the middle of its file, or of all tests. */
function secondsOf(times) {
  const files = {}, mid = (l) => l.sort((a, b) => a - b)[l.length >> 1];
  for (const [k, s] of Object.entries(times)) (files[k.split(" › ")[0]] = files[k.split(" › ")[0]] || []).push(s);
  const all = mid(Object.values(times)) || 1;
  return (line) => {
    const m = /^(\[\w+\]) › (?:tests\/)?(.+?):\d+:\d+ › (.*)$/.exec(line), file = m && `${m[1]} tests/${m[2]}`;
    return (m && times[`${file} › ${m[3]}`]) ?? (files[file] ? mid(files[file]) : all);
  };
}
/** The tests in so many shares of about as much work, each in the order they were listed. Always the same for the same list. */
function deal(tests, total, seconds) {
  const work = Array(total).fill(0), of = new Map();
  for (const [s, i] of tests.map((l, i) => [seconds(l), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])) {
    const k = work.indexOf(Math.min(...work)); work[k] += s; of.set(i, k);
  }
  return { shares: work.map((_, k) => tests.filter((_, i) => of.get(i) === k)), work };
}
module.exports = { deal, secondsOf };
if (require.main === module) main();

function main() {
  const [share, total] = (process.argv[2] || "").split("/").map(Number);
  if (!Number.isInteger(share) || !Number.isInteger(total) || share < 1 || share > total) {
    console.error("Which share? For example: node tools/test-shard.js 2/12");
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
  const { shares, work } = deal(tests, total, secondsOf(require("./test-times.json"))), mine = shares[share - 1];
  fs.writeFileSync(file, mine.join("\n") + "\n");
  console.log(`Share ${share} of ${total}: ${mine.length} of ${count} tests, some ${Math.round(work[share - 1] / 60)} minutes of work`);
  const run = spawnSync(process.execPath, [cli, "test", "--test-list", file, ...more], { cwd: root, stdio: "inherit" });
  fs.rmSync(dir, { recursive: true, force: true });
  process.exit(run.status ?? 1);
}
