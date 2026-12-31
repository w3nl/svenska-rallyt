// What the Android app (android/) uses from the game: the Back button (window.appBack) and the controller it passes
// on itself (window.__nativePad), with analogue triggers and a press counter per button.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, startAndGo, noErrors, settingsTo } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("Back goes one step back, and in the main menu lets the app close", async ({ page }) => {
  expect(await page.evaluate(() => window.appBack())).toBe(false);
  await startAndGo(page);
  expect(await page.evaluate(() => [window.appBack(), mode])).toEqual([true, "pause"]);
  expect(await page.evaluate(() => { $("pSettings").click(); return [window.appBack(), mode]; })).toEqual([true, "pause"]);
  expect(await page.evaluate(() => [window.appBack(), mode])).toEqual([true, "race"]);
  expect(await page.evaluate(() => { toMenu(); openHelp("choose"); return [window.appBack(), mode]; })).toEqual([true, "menu"]);
});

test("Back in Race together returns to the menu, and only then lets the app close", async ({ page }) => {
  await page.click("#togetherBtn");
  expect(await page.evaluate(() => [menuMode(), window.appBack(), menuMode(), window.appBack()])).toEqual(["together", true, "solo", false]);
});

test("the app's controller drives with analogue triggers", async ({ page }) => {
  await startAndGo(page);
  const half = await page.evaluate(() => {
    const b = Array(17).fill(0); b[7] = 0.5;
    window.__nativePad = { buttons: b, presses: Array(17).fill(0), axes: [-1, 0, 0, 0] };
    pollInput(); return [input.gas, input.steer];
  });
  expect(half).toEqual([0.5, 1]);
});

test("a press shorter than a frame still counts once", async ({ page }) => {
  // in one go, so the game's own frames cannot look in between
  const cars = await page.evaluate(() => {
    const pad = (pr) => ({ buttons: Array(17).fill(0), presses: pr, axes: [0, 0, 0, 0] });
    window.__nativePad = pad(Array(17).fill(0)); pollInput();
    const want = nextCar(1), pr = Array(17).fill(0); pr[15] = 1; // ▶ pressed and released again before the game looked
    window.__nativePad = pad(pr); pollInput(); pollInput();
    return [want, carI];
  });
  expect(cars[1]).toBe(cars[0]); // the next car by year
});

test("two quick presses of a button the app saw as held both count", async ({ page }) => {
  const cars = await page.evaluate(() => {
    const pad = (b, pr) => ({ buttons: b, presses: pr, axes: [0, 0, 0, 0] });
    const held = Array(17).fill(0); held[15] = 1;
    const pr = Array(17).fill(0); pr[15] = 1;
    window.__nativePad = pad(held, pr.slice()); pollInput(); // ▶ down: one car on
    const before = carI; setCar(nextCar(2)); const want = carI; setCar(before); // two on, by year
    pr[15] = 3; // released and pressed twice more before the game looked again, and still down
    window.__nativePad = pad(held, pr.slice()); pollInput();
    return [want, carI];
  });
  expect(cars[1]).toBe(cars[0]);
});

test("the app shares a website invitation with the track and version", async ({ page, request }) => {
  await page.route("https://appassets.androidplatform.net/assets/game/**", async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({ response: await request.get("http://127.0.0.1:4191/" + url.pathname.replace("/assets/game/", "") + url.search) });
  });
  await page.goto("https://appassets.androidplatform.net/assets/game/?lang=en");
  await inMenu(page);
  const result = await page.evaluate(() => {
    NET.room = { leave() {} }; NET.host = true; NET.code = "ABCDE";
    setLevel("dalarna"); showRoomLink();
    return { link: roomLink(true), address: location.href, version: GAME_VERSION };
  });
  const link = new URL(result.link), address = new URL(result.address);
  expect(link.origin + link.pathname).toBe("https://w3nl.github.io/svenska-rallyt/");
  expect(link.searchParams.get("room")).toBe("ABCDE");
  expect(link.searchParams.get("level")).toBe("dalarna");
  expect(link.searchParams.get("v")).toBe(String(result.version));
  expect(address.hostname).toBe("appassets.androidplatform.net");
  expect(address.search).toBe(link.search);
});

test("the app shows no support links: Google Play wants payments to go through its own billing", async ({ page, request }) => {
  await page.route("https://appassets.androidplatform.net/assets/game/**", async (route) => {
    const url = new URL(route.request().url());
    await route.fulfill({ response: await request.get("http://127.0.0.1:4191/" + url.pathname.replace("/assets/game/", "") + url.search) });
  });
  await page.goto("https://appassets.androidplatform.net/assets/game/?lang=en");
  await inMenu(page);
  await page.click("#settingsBtn");
  await settingsTo(page, "general");
  await expect(page.locator("#joinIn")).toBeVisible();
  await expect(page.locator("#fundIt")).toHaveCount(0);
});
