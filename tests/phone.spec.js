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

test("steering by moving the phone: turn to steer, tip away for gas and towards you to brake", async ({ page }) => {
  await page.context().grantPermissions(["accelerometer", "gyroscope", "magnetometer"]).catch(() => {});
  // turning on in the settings hides ◀ ▶ and GAS in a race; REM and HAND stay
  await page.locator("#settingsBtn").tap();
  await page.locator("#setTilt").tap();
  await expect(page.locator("#setTilt")).toHaveAttribute("aria-checked", "true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).tilt)).toBe(true);
  await page.locator("#settingsBack").tap();
  // the screen held sideways (rotated 90°), tipped back 40° from upright, as held at the start
  const hold = (beta, gamma) => page.evaluate(([b, g]) => {
    Object.defineProperty(screen, "orientation", { value: { angle: 90 }, configurable: true });
    for (let i = 0; i < 12; i++) dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: 0, beta: b, gamma: g }));
    pollInput(); return { steer: input.steer, gas: input.gas, brake: input.brake };
  }, [beta, gamma]);
  // landscape at 90°: gamma is the tip of the screen (−90 upright … 0 flat), beta the turn of the wheel
  await hold(0, -50);
  await page.locator("#go").tap();
  await page.evaluate(() => run(4 * 60));
  await expect(page.locator("#gas")).toBeHidden();
  await expect(page.locator("#padL")).toBeHidden();
  await expect(page.locator("#brk")).toBeVisible();
  expect(await hold(0, -50)).toEqual({ steer: 0, gas: 0, brake: 0 });
  const left = await hold(-30, -50), right = await hold(30, -50);
  expect(left.steer).toBeGreaterThan(0.9); expect(right.steer).toBeLessThan(-0.9);
  const away = await hold(0, -25), back = await hold(0, -75);
  expect(away.gas).toBeGreaterThan(0.9); expect(away.brake).toBe(0);
  expect(back.brake).toBeGreaterThan(0.9); expect(back.gas).toBe(0);
  // tipped away it drives
  await hold(0, -25);
  expect(await page.evaluate(() => { const before = st.vf; run(60); return st.vf - before; })).toBeGreaterThan(2);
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
