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
  await page.goto("/");
  const version = await page.evaluate(() => GAME_VERSION);
  expect(sw).toContain(`const CACHE = "rallyt-v${version}";`);
});
