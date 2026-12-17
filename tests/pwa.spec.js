// The web app: the manifest, its icons, the offline list and the versions.
const { test, expect } = require("@playwright/test");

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
  page.on("console", (m) => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push(m.text()); });
  await page.goto("/");
  const version = await page.evaluate(() => GAME_VERSION);
  expect(errors, errors.join("\n")).toEqual([]);
  expect(sw).toContain(`const CACHE = "rallyt-v${version}";`);
});

test("offline first: once installed, the game starts without a network", async ({ page, context }) => {
  await page.goto("/?lang=en");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("menu");
  expect(await page.evaluate(() => document.getElementById("go").textContent)).toBe("Start");
  await context.setOffline(false);
});

test("once installed, the relay test page still opens as itself, and offline a room link still opens the game", async ({ page, context }) => {
  await page.goto("/?lang=en");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto("/relays.html?lang=en");
  await expect(page.locator("h1")).toHaveText("Test the relays");
  await context.setOffline(true);
  await page.goto("/?room=ABCDE&lang=en");
  await expect.poll(() => page.evaluate(() => typeof GAME_VERSION === "number")).toBe(true);
  await context.setOffline(false);
});

test("a new version: in the menu the game reloads into it; in a room it offers a button", async ({ page }) => {
  await page.goto("/?lang=en");
  await expect.poll(() => page.evaluate(() => typeof mode !== "undefined" && mode)).toBe("menu");
  // in a room: no reload, the button shows
  await page.evaluate(() => { window.stay = 1; NET.room = { leave() {} }; newVersionReady(); });
  await expect(page.locator("#updateBox")).toBeVisible();
  await expect(page.locator("#updateBtn")).toHaveText("🔄 Reload now");
  expect(await page.evaluate(() => window.stay)).toBe(1);
  // on your own in the menu: it reloads straight away
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => { NET.room = null; newVersionReady(); })]);
  expect(await page.evaluate(() => window.stay)).toBeUndefined();
});
