// The sounds of driving: a gear change you can hear (and a turbo blowing off), the turbo's whistle, and the tyres on
// tarmac, gravel, snow and ice. Sound itself cannot be heard in a test, so these check what is played and how loud.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, startAndGo } = require("./helpers");

const gameTest = test.extend({
  async page({ page }, use) {
    await seed(page);
    await use(page);
    noErrors(page);
  }
});

test("the tyres: a rumble on tarmac, gravel crunches and throws stones, snow crunches softer, a slide on tarmac squeals", async ({ page }) => {
  await page.addScriptTag({ path: require.resolve("../js/audio.js") });
  const r = await page.evaluate(() => ({
    still: tyreMix("gravel", 0, 0),
    road: tyreMix("road", 25, 0), slide: tyreMix("road", 25, 9), corner: tyreMix("road", 25, 4), spin: tyreMix("road", 25, 14),
    gravel: tyreMix("gravel", 25, 0), snow: tyreMix("snow", 25, 0), ice: tyreMix("ice", 25, 0),
    slow: tyreMix("gravel", 8, 0)
  }));
  expect(r.still.rumble + r.still.grain + r.still.squeal + r.still.stones).toBe(0);
  expect(r.road.grain).toBe(0);
  expect(r.road.squeal).toBe(0);
  expect(r.slide.squeal).toBeGreaterThan(0);
  expect(r.corner.squeal).toBe(0); // fast through a bend the tyres hold on and hiss, they do not squeal
  expect(r.spin.squeal).toBeGreaterThan(r.slide.squeal * 2); // a real slide squeals, more the further it goes
  expect(r.spin.squeal).toBeLessThan(0.06);
  expect(r.gravel.grain).toBeGreaterThan(0);
  expect(r.gravel.stones).toBeGreaterThan(0);
  expect(r.gravel.rumble).toBeGreaterThan(r.road.rumble);
  expect(r.snow.grain).toBeGreaterThan(0);
  expect(r.snow.gf).toBeLessThan(r.gravel.gf); // a softer, lower crunch
  expect(r.snow.stones).toBe(0);
  expect(r.ice.gf).toBeGreaterThan(r.gravel.gf); // a hiss
  expect(r.slow.grain).toBeLessThan(r.gravel.grain);
});

gameTest("what the tyres roll over follows the level and where the car is", async ({ page }) => {
  const r = await page.evaluate(() => {
    const on = (lv) => { if (lv !== level) setLevel(lv, true); return [0, 1, 2, 3].map(tyreSurface); };
    return { smaland: on("smaland"), jamtland: on("jamtland"), varmland: on("varmland") };
  });
  expect(r.smaland).toEqual(["road", "gravel", "gravel", "ice"]);
  expect(r.jamtland).toEqual(["gravel", "gravel", "gravel", "ice"]);
  expect(r.varmland).toEqual(["snow", "snow", "snow", "ice"]);
});

gameTest("in a race the tyres sound with the car's speed and slide, and fall silent in the menu", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const calls = []; const real = tyreVoice;
    window.tyreVoice = (...a) => { calls.push(a); return real(...a); };
    st.surf = 1; st.vx = Math.sin(st.h) * 20 + Math.cos(st.h) * 5; st.vz = Math.cos(st.h) * 20 - Math.sin(st.h) * 5;
    render(1, 1 / 60);
    const race = calls[calls.length - 1];
    toMenu(); render(1, 1 / 60);
    const menu = calls[calls.length - 1];
    window.tyreVoice = real;
    return { race, menu };
  });
  expect(r.race[0]).toBe("gravel");
  expect(r.race[1]).toBeCloseTo(Math.hypot(20, 5), 3);
  expect(Math.abs(r.race[2])).toBeCloseTo(5, 3);
  expect(r.race[3]).toBe(1);
  expect(r.menu[3]).toBe(0);
});

gameTest("a gear change is heard: up and down, a turbo blows off its boost, and the whistle can be heard", async ({ page }) => {
  const r = await page.evaluate(() => {
    unlockAudio(); engineGraph();
    const heard = []; const real = shiftSound;
    window.shiftSound = (up, boost) => { heard.push([up, boost]); return real(up, boost); };
    const drive = (e, gears) => { heard.length = 0; EV && (EV.gear = 0, EV.boost = 0.8); gears.forEach((g) => engineVoice(e, 5000, 1, 1, g)); return heard.slice(); };
    const turbo = drive(ENGINES.i4t, [2, 2, 3, 3, 2]);
    const plain = drive(ENGINES.v4, [1, 2]);
    const menu = (() => { heard.length = 0; engineVoice(ENGINES.i4t, 900, 0, 0.45, 1); engineVoice(ENGINES.i4t, 900, 0, 0.45, 2); return heard.length; })();
    const old = (() => { heard.length = 0; engineVoice(ENGINES.i4t, 5000, 1, 1); engineVoice(ENGINES.i4t, 5000, 1, 1); return heard.length; })();
    window.shiftSound = real;
    const turbos = ["Varg", "Falk", "Grönfink"].map((n) => ENGINES[CARS.find((c) => c.name === n).engine].turbo);
    return { ok: !!AC, turbo, plain, menu, old, turbos, whistle: TURBO_WHISTLE };
  });
  expect(r.ok).toBe(true);
  expect(r.turbo.map((h) => h[0])).toEqual([true, false]); // up into third, back down into second
  expect(r.turbo[0][1]).toBeGreaterThan(0.25); // it had boost to blow off
  expect(r.turbo[1][1]).toBeLessThan(r.turbo[0][1]); // the blow-off dumped it
  expect(r.plain).toEqual([[true, 0]]); // no turbo, no blow-off
  expect(r.menu).toBe(0); // idling in the menu: no shifts heard
  expect(r.old).toBe(0); // no gear given (an older main.js): nothing heard
  expect(r.turbos).toEqual([true, true, false]); // the green three-door has the 2.4 five-cylinder without a turbo
  expect(r.whistle).toBeGreaterThan(0.02);
});
