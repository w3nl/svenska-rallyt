// `npm run voice`: records the game's own voice (js/codriver.js) with Piper, through tools/voice.py. It asks the game
// itself, in Chromium through Playwright, for every line the co-driver and the narrator can say in each language
// (voiceLines()), so a changed text or a new kind of note is recorded with it. Run it after changing such a text,
// (`npm run voice -- van` makes only that kind again, the others stay as they are)
// listen, and commit vendor/voice/ (a test fails while a line has no recording). PW_CHROMIUM as for the tests.
const path = require("path"), fs = require("fs"), os = require("os"), { spawn, spawnSync } = require("child_process");
const { chromium } = require("@playwright/test");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "vendor", "voice"), PORT = 4198;

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, "serve.js"), String(PORT)], { stdio: "ignore" });
  let lines;
  try {
    const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"], ...(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}) });
    const page = await browser.newPage();
    for (let n = 0; ; n++) { try { await page.goto(`http://127.0.0.1:${PORT}/?lang=en`); break; } catch (e) { if (n > 50) throw e; await new Promise((r) => setTimeout(r, 100)); } }
    await page.waitForFunction(() => typeof voiceLines === "function" && typeof outroShots === "function");
    lines = await page.evaluate(() => { const all = {}; for (const l of Object.keys(LANGS)) { LANG = l; all[l] = voiceLines(); } return all; });
    await browser.close();
  } finally { server.kill(); }
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "rallyt-voice-")), "lines.json");
  fs.writeFileSync(file, JSON.stringify(lines));
  fs.mkdirSync(OUT, { recursive: true });
  const r = spawnSync("python3", [path.join(__dirname, "voice.py"), file, OUT, ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status || 0);
})().catch((e) => { console.error(e); process.exit(1); });
