// Mud and snow on the car, and the lamps at night: driving off the road dirties the car (mud in summer, snow in
// winter, also on the roof), a new race cleans it, and at night the headlights and a rally car's extra lamps light
// the road, dimmer as the lamps break.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, startAndGo } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("mud builds up off the road in summer, snow in winter, and a new race cleans the car", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    T.wind = [0, 0];
    // drive for `n` steps at 25 m/s, on the road (side 0) or beside it
    const drive = (side, n) => {
      place(100); st.dirt = 0; const out = [];
      for (let i = 0; i < n; i++) {
        const s = S[(100 + Math.round(i * 0.15)) % S.length];
        st.x = s.x + s.nx * side; st.z = s.z + s.nz * side; st.h = Math.atan2(s.tx, s.tz);
        st.vx = s.tx * 25; st.vz = s.tz * 25; st.w = 0; stepCar(1 / 60);
      }
      render(1, 1 / 60);
      return { dirt: st.dirt, shown: me.grime[0].material.visible, col: me.grime[0].material.color.getHex(), snow: me.grime[0].material.userData.u.uSnow.value };
    };
    const road = drive(0, 600), off = drive(W / 2 + 2, 900);
    const summer = { road, off, dust: T.dust };
    setLevel("varmland", true); place(100);
    const winter = { off: drive(W / 2 + 2, 900), dust: T.dust };
    repairCar(); render(1, 1 / 60);
    return { summer, winter, clean: st.dirt, hidden: !me.grime[0].material.visible, overlays: me.grime.length };
  });
  expect(r.summer.road.dirt).toBeLessThan(0.05); // dry tarmac hardly dirties the car
  expect(r.summer.off.dirt).toBeGreaterThan(0.5);
  expect(r.summer.off.shown).toBe(true);
  expect(r.summer.off.col).not.toBe(r.summer.dust); // mud: darker than the dust
  expect(r.summer.off.snow).toBe(0);
  expect(r.winter.off.dirt).toBeGreaterThan(0.5);
  expect(r.winter.off.col).toBe(r.winter.dust); // snow: white, on the roof too
  expect(r.winter.off.snow).toBe(1);
  expect(r.overlays).toBeGreaterThan(0);
  expect(r.clean).toBe(0);
  expect(r.hidden).toBe(true);
});

test("at night the headlights light the road, a rally car's extra lamps too, and broken lamps give less light", async ({ page }) => {
  const r = await page.evaluate(() => {
    const look = (lv, car) => {
      setLevel(lv, true); setCar(CARS.findIndex((c) => c.name === car)); render(1, 1 / 60);
      return { head: headLight.intensity, rally: rallyLight.intensity };
    };
    const day = look("smaland", "Lodjur"), plain = look("abisko", "Varg"), big = look("abisko", "Grönfink"), rally = look("abisko", "Lodjur");
    // a hard hit on the front breaks the lamps
    me.group.userData.beams.rally.slice(0, 2).forEach((m) => { m.userData.m0 = m.material; m.material = me.brokenM; });
    render(1, 1 / 60);
    const half = rallyLight.intensity;
    me.group.userData.beams.head.forEach((m) => { m.userData.m0 = m.material; m.material = me.brokenM; });
    render(1, 1 / 60);
    const dark = headLight.intensity;
    // the beam points ahead of the car
    const h = me.group.rotation.y, ahead = (rallyLight.target.position.x - me.group.position.x) * Math.sin(h) + (rallyLight.target.position.z - me.group.position.z) * Math.cos(h);
    repairCar(); render(1, 1 / 60);
    return { day, plain, rally, big, half, dark, ahead, mended: rallyLight.intensity, count: me.group.userData.beams.rally.length };
  });
  expect(r.day).toEqual({ head: 0, rally: 0 });
  expect(r.plain.head).toBeGreaterThan(0);
  expect(r.plain.rally).toBe(0); // no rally lamps on this car
  expect(r.rally.rally).toBeGreaterThan(0);
  expect(r.big.rally).toBeGreaterThan(0); // two big lamps
  expect(r.count).toBe(4);
  expect(r.half).toBeCloseTo(r.rally.rally / 2, 3);
  expect(r.dark).toBeLessThan(r.rally.head * 0.25);
  expect(r.ahead).toBeGreaterThan(40);
  expect(r.mended).toBeCloseTo(r.rally.rally, 3);
});
