// Plays the Linux app for a moment, as linux.yml does with the built one:
//   npm test (electron on main.js), or: node app-test.js dist/linux-unpacked/svenska-rallyt
// It needs a screen (xvfb-run -a npm test without one) and, for Playwright, npm ci in the folder above.
const { _electron } = require("@playwright/test");
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");

const built = process.argv[2] && path.resolve(process.argv[2]);
const home = fs.mkdtempSync(path.join(os.tmpdir(), "rallyt-")); // nothing of the player's own
const args = [...(built ? [] : [__dirname]), "--no-sandbox", "--user-data-dir=" + home, "--lang=sv"];

async function start() {
  const app = await _electron.launch({ executablePath: built || require("electron"), args, timeout: 60000 });
  const page = await app.firstWindow(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu", null, { timeout: 120000 });
  return { app, page, errors };
}

(async () => {
  let { app, page, errors } = await start();
  const seen = await page.evaluate(async () => {
    const status = async (u) => (await fetch(u)).status;
    return {
      at: location.origin, app: LINUX_APP, standalone: STANDALONE, update: CAN_UPDATE, webgl: !!renderer.getContext(),
      model: await status("vendor/models/animals.bin"), gone: await status("no-such-file"),
      outside: await status("/%2e%2e%2fmain.js"), up: await status("/..%2f..%2fpackage.json"),
      room: (() => { const code = NET.code; NET.code = "ABCDE"; const link = roomLink(true); NET.code = code; return link; })()
    };
  });
  assert.deepStrictEqual({ ...seen, room: seen.room.split("?")[0] }, {
    at: "app://svenska-rallyt", app: true, standalone: true, update: false, webgl: true,
    model: 200, gone: 404, outside: 404, up: 404, room: "https://w3nl.github.io/svenska-rallyt/"
  });

  // a link opens in the player's own browser, and never in the game's window
  await app.evaluate(({ shell }) => { global.opened = []; shell.openExternal = async (u) => { global.opened.push(u); }; });
  await page.evaluate(() => { window.open("https://example.com/a"); location.href = "https://example.com/b"; });
  await page.waitForTimeout(500);
  assert.deepStrictEqual(await app.evaluate(() => global.opened), ["https://example.com/a", "https://example.com/b"]);
  assert.ok(page.url().startsWith("app://svenska-rallyt/index.html"));

  // the menu's keys and full screen
  const items = await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items[0].submenu.items.map((i) => i.accelerator || ""));
  assert.deepStrictEqual(items, ["F11", "", "Control+Q"]);

  // a race drives
  await page.evaluate(() => { SETTINGS.quality = "low"; SETTINGS.autoQuality = false; SETTINGS.rivalCount = 0; localStorage.setItem("rallyt-intro", "1"); localStorage.setItem("rallyt-test", "kept"); });
  const went = await page.evaluate(() => { startRace(true); run(4 * 60); const z = [st.x, st.z]; run(180, () => { input.gas = 1; }); return Math.hypot(st.x - z[0], st.z - z[1]); });
  assert.ok(went > 5, `the car drove ${went} m`);
  await page.screenshot({ path: path.join(home, "race.png") });
  assert.deepStrictEqual(errors, []);
  await app.close();

  // what is stored is still there the next time
  ({ app, page } = await start());
  assert.strictEqual(await page.evaluate(() => localStorage.getItem("rallyt-test")), "kept");
  await app.close();
  if (process.env.SHOT) fs.copyFileSync(path.join(home, "race.png"), process.env.SHOT);
  fs.rmSync(home, { recursive: true, force: true });
  console.log("The Linux app starts, drives and keeps what it stores.");
})().catch((e) => { console.error(e); process.exit(1); });
