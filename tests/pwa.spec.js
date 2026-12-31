// The web app: the manifest, its icons, the offline list and the versions.
const { test, expect } = require("@playwright/test");
const http = require("http");
const { inMenu, noErrors, seed, settingsTo } = require("./helpers");

test("the manifest and its icons load", async ({ request }) => {
  const m = await (await request.get("/manifest.webmanifest")).json();
  expect(m.name).toBe("Svenska Rallyt");
  for (const i of m.icons) expect((await request.get("/" + i.src)).status(), i.src).toBe(200);
});

test("every file the app keeps offline loads, and the versions agree", async ({ request, page }) => {
  const sw = await (await request.get("/sw.js")).text();
  const core = JSON.parse("[" + sw.match(/const CORE = \[([\s\S]*?)\];/)[1] + "]");
  for (const f of core) expect((await request.get("/" + (f === "./" ? "" : f))).status(), f).toBe(200);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto("/");
  await inMenu(page);
  const version = await page.evaluate(() => GAME_VERSION);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(sw).toContain(`const CACHE = "rallyt-v${version}";`);
});

test("the game asks no other site for anything until you race together (its own font)", async ({ page }) => {
  const others = [];
  page.on("request", (r) => { const u = new URL(r.url()); if (u.hostname !== "127.0.0.1") others.push(r.url()); });
  await page.goto("/?lang=sv");
  await inMenu(page);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check("800 20px Rubik") && [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Rubik" && f.status === "loaded"))).toBe(true);
  expect(others).toEqual([]);
});

test("offline first: once installed, the game starts without a network", async ({ page, context }) => {
  await page.goto("/?lang=en");
  await inMenu(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await inMenu(page);
  expect(await page.evaluate(() => document.getElementById("go").textContent)).toBe("Start");
  // the large pictures are not kept: the small one of the same name comes in its place
  expect(await page.evaluate(async () => { const im = new Image(); im.src = "icons/scenes/big/faro.webp?offline"; await im.decode(); return im.naturalWidth; })).toBe(1200);
  await context.setOffline(false);
});

test("once installed, the relay test page still opens as itself, and offline a room link still opens the game", async ({ page, context }) => {
  await page.goto("/?lang=en");
  await inMenu(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto("/relays.html?lang=en");
  await expect(page.locator("h1")).toHaveText("Test the relays");
  await context.setOffline(true);
  await page.route(/\.workers\.dev\//, (route) => route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { iceServers: [] } })); // never the real TURN key service
  await page.goto("/?room=ABCDE&lang=en");
  await inMenu(page);
  await expect.poll(() => page.evaluate(() => typeof GAME_VERSION === "number")).toBe(true);
  await context.setOffline(false);
});

test("a new version: in the menu the game reloads into it; in a room it offers a button", async ({ page }) => {
  await page.goto("/?lang=en");
  await inMenu(page);
  // in a room: no reload, the button shows
  await page.evaluate(() => { window.stay = 1; NET.room = { leave() {} }; newVersionReady(); });
  await expect(page.locator("#updateBox")).toBeVisible();
  await expect(page.locator("#updateBtn")).toHaveText("🔄 Reload now");
  expect(await page.evaluate(() => window.stay)).toBe(1);
  // on your own in the menu: it reloads straight away
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => { NET.room = null; newVersionReady(); })]);
  expect(await page.evaluate(() => window.stay)).toBeUndefined();
});

test("the settings check for a new version: the newest, no connection, and a new release", async ({ page, baseURL }) => {
  // a site of its own in front of the test server, where a new release can come out
  let release = "now", version = 0;
  const site = http.createServer(async (req, res) => {
    if (release === "down" && req.url.startsWith("/sw.js")) { res.writeHead(503); res.end(); return; }
    try {
      const r = await fetch(baseURL + req.url);
      let body = Buffer.from(await r.arrayBuffer());
      if (release === "next") {
        if (req.url.startsWith("/sw.js")) body = body.toString().replace(`"rallyt-v${version}"`, `"rallyt-v${version + 1}"`);
        if (req.url.startsWith("/js/settings.js")) body = body.toString().replace(`GAME_VERSION = ${version};`, `GAME_VERSION = ${version + 1};`);
      }
      res.writeHead(r.status, { "Content-Type": r.headers.get("content-type") || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(body);
    } catch (_) { res.writeHead(502); res.end(); }
  });
  await new Promise((ok) => site.listen(0, "127.0.0.1", ok));
  try {
    await page.goto(`http://127.0.0.1:${site.address().port}/?lang=en`);
    await inMenu(page);
    version = await page.evaluate(() => GAME_VERSION);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 60_000 }).toBe(true); // this first visit installed it
    await page.evaluate(() => { window.stay = 1; openSettings("choose"); });
    await settingsTo(page, "general");
    const btn = page.locator("#checkUpdate"), info = page.locator("#checkInfo");
    await expect(btn).toHaveText("🔄 Check for updates");
    await expect(info).toBeHidden();
    await btn.click();
    await expect(info).toHaveText(`✓ You have the newest version (${version}).`);
    release = "down";
    await btn.click();
    await expect(info).toContainText("Could not check");
    release = "next";
    await btn.click();
    await expect(btn).toHaveText("🔄 Reload now", { timeout: 60_000 });
    await expect(info).toHaveText("A new version of the game is ready.");
    expect(await page.evaluate(() => window.stay)).toBe(1); // nothing reloads under your hands in the settings
    await Promise.all([page.waitForEvent("load"), btn.click()]);
    await inMenu(page);
    expect(await page.evaluate(() => GAME_VERSION)).toBe(version + 1);
  } finally { await page.close(); site.closeAllConnections(); site.close(); }
});

test("the update check speaks the player's language", async ({ page }) => {
  await seed(page, { lang: "nl" });
  await page.evaluate(() => { openSettings("choose"); updateState = "latest"; showUpdate(); });
  await settingsTo(page, "general");
  await expect(page.locator("#checkUpdate")).toHaveText("🔄 Controleren op updates");
  await expect(page.locator("#checkInfo")).toContainText("Je hebt de nieuwste versie");
  await page.click('[data-setlang="sv"]');
  await expect(page.locator("#checkUpdate")).toHaveText("🔄 Sök efter uppdateringar");
  await expect(page.locator("#checkInfo")).toContainText("Du har den senaste versionen");
  noErrors(page);
});
