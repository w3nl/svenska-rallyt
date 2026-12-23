// The web app: the manifest, its icons, the offline list and the versions.
const { test, expect } = require("@playwright/test");
const { inMenu } = require("./helpers");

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
