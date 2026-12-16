// On a phone held sideways: the touch buttons and the menu.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("the menu fits, and Start is in reach", async ({ page }) => {
  await expect(page.locator("#go")).toBeInViewport();
  await expect(page.locator(".pad").first()).toBeHidden();
});

test("the touch buttons show in a race, and GAS drives", async ({ page }) => {
  await page.locator("#go").tap();
  await page.evaluate(() => { run(4 * 60); });
  await expect(page.locator("#gas")).toBeVisible();
  const b = await page.locator("#gas").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  // the button holds the gas down, and reading the input (as every frame does) gives full gas; read here and not
  // waited for, since a slow CI machine draws few frames. Then a second of fixed steps
  await expect.poll(() => page.evaluate(() => touch.gas)).toBeTruthy();
  expect(await page.evaluate(() => { pollInput(); return input.gas; })).toBe(1);
  expect(await page.evaluate(() => { run(60); return st.vf; })).toBeGreaterThan(2);
  await page.mouse.up();
});

test("held upright, the phone asks to turn the screen; a race on your own pauses", async ({ page }) => {
  await expect(page.locator("#rotate")).toBeHidden();
  await page.evaluate(() => { startRace(true); run(4 * 60); });
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator("#rotate")).toBeVisible();
  await expect(page.locator("#rotateTitle")).toHaveText("Turn your screen");
  expect(await page.evaluate(() => mode)).toBe("pause");
  // sideways again: the notice goes
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(page.locator("#rotate")).toBeHidden();
});

test("“Play upright anyway” hides the notice", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator("#rotate")).toBeVisible();
  await page.locator("#rotateSkip").tap();
  await expect(page.locator("#rotate")).toBeHidden();
  await expect(page.locator("#go")).toBeInViewport();
});

test("behind “Turn your screen” keys and a controller cannot start or resume a race", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator("#rotate")).toBeVisible();
  await page.evaluate(() => { uiAction("ok", "pad"); uiAction("pause", "keys"); });
  expect(await page.evaluate(() => mode)).toBe("menu");
  await page.setViewportSize({ width: 915, height: 412 });
  await page.evaluate(() => { startRace(true); run(4 * 60); });
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator("#rotate")).toBeVisible();
  await page.evaluate(() => { uiAction("pause", "keys"); uiAction("ok", "pad"); uiAction("back", "pad"); });
  expect(await page.evaluate(() => mode)).toBe("pause");
  // the browser's own activation of a focused button behind the notice (Enter on Resume) is blocked too:
  // what lies behind the notice is inert, so Resume cannot even take the focus
  expect(await page.evaluate(() => { document.activeElement.blur(); $("resume").focus(); return document.activeElement === $("resume"); })).toBe(false);
  expect(await page.evaluate(() => $("menu").inert && $("hud").inert)).toBe(true);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  expect(await page.evaluate(() => mode)).toBe("pause");
  // turning the screen gives the menu back
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(page.locator("#rotate")).toBeHidden();
  await expect.poll(() => page.evaluate(() => $("menu").inert)).toBe(false);
});

test.describe("without the service worker, so the test can serve the page", () => {
  test.use({ serviceWorkers: "block" });
  test("an older cached page without the notice still starts with this script", async ({ page }) => {
    // the service worker can answer the page from its cache (an older release, no #rotate) while the scripts come new
    await page.route(/\/(\?.*)?$/, async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(/<div id="rotate"[\s\S]*?\n<\/div>\n/, "");
      await route.fulfill({ response: res, body: html });
    });
    await page.reload();
    expect(await page.evaluate(() => document.getElementById("rotate"))).toBeNull();
    await page.setViewportSize({ width: 412, height: 915 });
    await page.evaluate(() => { uiAction("ok", "pad"); run(4 * 60); });
    expect(await page.evaluate(() => mode)).toBe("race");
  });
});

test("steering by moving the phone: turn to steer, flat is gas, upright is brake, 45° stands still", async ({ page }) => {
  await page.context().grantPermissions(["accelerometer", "gyroscope", "magnetometer"]).catch(() => {});
  // the screen held sideways (rotated 90°); in landscape at 90° gamma is the tip of the screen (−90 upright … 0 flat)
  // and beta the turn of the wheel
  const hold = (beta, gamma) => page.evaluate(([b, g]) => {
    Object.defineProperty(screen, "orientation", { value: { angle: 90 }, configurable: true });
    for (let i = 0; i < 12; i++) dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: b, gamma: g }));
    pollInput(); return { steer: input.steer, gas: input.gas, brake: input.brake };
  }, [beta, gamma]);
  // turning on in the controls screen shows the angles; ◀ ▶ and GAS hide in a race, REM and HAND stay
  await page.locator("#helpBtn").tap();
  await expect(page.locator("#set-tiltRest")).toHaveCount(0);
  await expect(page.locator("#tiltBox h2")).toHaveText(/Steer by moving|Sturen met bewegen|Styr genom att röra/);
  await page.locator("#setTilt").tap();
  await expect(page.locator("#setTilt")).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).tilt)).toBe(true);
  await expect(page.locator("#set-tiltRest")).toHaveValue("45");
  await expect(page.locator("#tiltSpan")).toContainText("0°–42°");
  // switched off again, the angles go; on again, they are back
  await page.locator("#setTilt").tap();
  await expect(page.locator("#set-tiltRest")).toHaveCount(0);
  await page.locator("#setTilt").tap();
  await expect(page.locator("#set-tiltRest")).toHaveValue("45");
  await expect(page.locator("#tiltSpan")).toContainText("48°–90°");
  await hold(0, -30);
  await expect(page.locator("#tiltNow")).toContainText("60°");
  await page.locator("#helpBack").tap();
  await page.locator("#go").tap();
  await page.evaluate(() => run(4 * 60));
  await expect(page.locator("#gas")).toBeHidden();
  await expect(page.locator("#padL")).toBeHidden();
  await expect(page.locator("#brk")).toBeVisible();
  expect(await hold(0, -45)).toEqual({ steer: 0, gas: 0, brake: 0 });
  const left = await hold(-30, -45), right = await hold(30, -45);
  expect(left.steer).toBeGreaterThan(0.9); expect(right.steer).toBeLessThan(-0.9);
  const flat = await hold(0, 0), upright = await hold(0, -90);
  expect(flat.gas).toBeCloseTo(1, 2); expect(flat.brake).toBe(0);         // flat: full gas
  expect(upright.brake).toBeCloseTo(1, 2); expect(upright.gas).toBe(0);   // upright: full brake
  const half = await hold(0, -22.5);                                     // 67.5°: about half gas
  expect(half.gas).toBeGreaterThan(0.4); expect(half.gas).toBeLessThan(0.6);
  // flat, it drives
  await hold(0, 0);
  expect(await page.evaluate(() => { const before = st.vf; run(60); return st.vf - before; })).toBeGreaterThan(2);
  // the angles are the player's own: still at 60°, full after 20°, full lock at 15°
  await page.evaluate(() => Object.assign(SETTINGS, { tiltRest: 60, tiltPedal: 20, tiltSteer: 15 }));
  const still45 = await hold(0, -60);           // 30°: past 60° − 20°, full brake
  expect(still45.gas).toBe(0); expect(still45.brake).toBeCloseTo(1, 2);
  expect(await hold(0, -30)).toMatchObject({ gas: 0, brake: 0 });
  expect((await hold(-16, -30)).steer).toBe(1);
});

test("the tilt angles: the same steering and pedals however the screen is turned", async ({ page }) => {
  const r = await page.evaluate(() => {
    const flat = tiltAngles(0, 0, 0), upright = tiltAngles(90, 0, 0);
    // turned like a wheel 20° to the left, with the screen sideways one way or the other
    const l90 = tiltAngles(-20, -50, 90), l270 = tiltAngles(20, 50, 270), l0 = tiltAngles(70, -20, 0);
    return { flat: Math.round(flat.pitch), upright: Math.round(upright.pitch), l90: Math.round(l90.roll), l270: Math.round(l270.roll), p90: Math.round(l90.pitch), p270: Math.round(l270.pitch), l0sign: Math.sign(l0.roll) };
  });
  expect(r.flat).toBe(90); expect(r.upright).toBe(0);
  expect(r.l90).toBeGreaterThan(15); expect(r.l270).toBe(r.l90); expect(r.p270).toBe(r.p90);
  expect(r.l0sign).toBe(1);
});

test.describe("without the service worker, so the test can serve the page", () => {
  test.use({ serviceWorkers: "block" });
  test("an older cached page without the notice still starts with this script", async ({ page }) => {
    // the service worker can answer the page from its cache (an older release, no #rotate) while the scripts come new
    await page.route(/\/(\?.*)?$/, async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(/<div id="rotate"[\s\S]*?\n<\/div>\n/, "");
      await route.fulfill({ response: res, body: html });
    });
    await page.reload();
    expect(await page.evaluate(() => document.getElementById("rotate"))).toBeNull();
    await page.setViewportSize({ width: 412, height: 915 });
    await page.evaluate(() => { uiAction("ok", "pad"); run(4 * 60); });
    expect(await page.evaluate(() => mode)).toBe("race");
  });
});
