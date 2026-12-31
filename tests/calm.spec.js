// Less shaking and flashing (SETTINGS.calm): the camera, the warning, the lamps, the fires.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors, settingsTo } = require("./helpers");

test.afterEach(async ({ page }) => { await noErrors(page); });

test("less shaking and flashing: off by default, switched in the settings and kept after a reload", async ({ page }) => {
  await seed(page);
  await page.click("#settingsBtn");
  await settingsTo(page, "picture");
  await expect(page.locator("#setCalm")).toHaveAttribute("aria-checked", "false");
  await page.click("#setCalm");
  await expect(page.locator("#setCalm")).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("#setCalm")).toBeFocused();
  await expect(page.locator("body")).toHaveClass(/\bcalm\b/);
  await page.reload(); await page.waitForFunction(() => typeof mode !== "undefined" && mode === "menu", null, { timeout: 80_000 });
  expect(await page.evaluate(() => [SETTINGS.calm, document.body.classList.contains("calm")])).toEqual([true, true]);
});

test("a device that asks for less motion gets it by itself, and the player can still switch it off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed(page);
  expect(await page.evaluate(() => SETTINGS.calm)).toBe(true);
  await page.click("#settingsBtn"); await settingsTo(page, "picture"); await page.click("#setCalm");
  expect(await page.evaluate(() => [SETTINGS.calm, JSON.parse(localStorage.getItem("rallyt-settings")).calm])).toEqual([false, false]);
});

test("in a race the camera keeps still and its view the same, and the wrong-way warning does not blink", async ({ page }) => {
  await seed(page);
  await startAndGo(page);
  const look = (calm) => page.evaluate((calm) => {
    SETTINGS.calm = calm; applyCalm();
    const s = S[40]; Object.assign(st, { x: s.x, z: s.z, px: s.x, pz: s.z, h: Math.atan2(s.tx, s.tz), ph: Math.atan2(s.tx, s.tz), vf: 50, idx: 40 });
    const draw = renderer.render; renderer.render = () => {}; const dirs = new Set();
    try {
      for (let i = 0; i < 400; i++) render(1, 1 / 60); // until the camera has settled behind the car
      for (let i = 0; i < 20; i++) { render(1, 1 / 60); dirs.add(camera.quaternion.toArray().map((v) => v.toFixed(5)).join()); }
    } finally { renderer.render = draw; }
    return { still: dirs.size === 1, wide: camera.fov > CAM_FOV + 1, blink: getComputedStyle(document.getElementById("wrongWay")).animationName };
  }, calm);
  expect(await look(false)).toEqual({ still: false, wide: true, blink: "wrongBlink" });
  expect(await look(true)).toEqual({ still: true, wide: false, blink: "none" });
});

test("warning lamps shine steadily, a bonfire's glow stands still and the lighthouse turns slowly", async ({ page }) => {
  await seed(page);
  const all = await page.evaluate(() => {
    const out = {}, seen = (n, step, get) => { const l = new Set(); for (let i = 0; i < n; i++) { step(i); l.add(get()); } return l.size; };
    for (const calm of [false, true]) {
      SETTINGS.calm = calm; const o = (out[calm] = {});
      setLevel("bohuslan", true); o.bridge = seen(40, (i) => stepLife(0, i * 0.1, 0, 0), () => life.bridgeLamp.color.getHex());
      const a = life.beacon.rotation.y; stepLife(1, 0, 0, 0); o.beacon = life.beacon.rotation.y - a;
      setLevel("torsby", true); o.fire = seen(20, (i) => stepFires(i * 0.1), () => life.fires[0].halo.scale.x);
      setLevel("gotakanal", true); { // a bridge that warns: only its lit colour, or both
        const c = CANAL.lifts[0], l = new Set(); for (let s = 0; s < 1500; s += 0.25) if (liftAt(c, s, false).warn) { CANAL.now = -1; stepCanal(s); if (!canalShut()) l.add(c.lamp.color.getHex()); } o.canal = l.size;
      }
    }
    return out;
  });
  expect(all.false.bridge).toBe(2); expect(all.false.canal).toBe(2); expect(all.false.fire).toBeGreaterThan(5);
  expect(all.true).toMatchObject({ bridge: 1, canal: 1, fire: 1 });
  expect(all.true.beacon).toBeLessThan(all.false.beacon / 3);
});
