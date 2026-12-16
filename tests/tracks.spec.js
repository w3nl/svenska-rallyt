// The tracks: four seasons, a road that goes up and down, the river and its bridges.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("↑ ↓ go round all four seasons, and each has its button", async ({ page }) => {
  const seen = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("ArrowDown"); seen.push(await page.evaluate(() => theme)); }
  expect(seen).toEqual(["vinter", "fjall", "host", "sommar"]);
  await page.keyboard.press("ArrowUp");
  expect(await page.evaluate(() => theme)).toBe("host");
  await expect(page.locator('#themes [data-th="host"]')).toHaveClass(/on/);
  await page.click('#themes [data-th="fjall"]');
  expect(await page.evaluate(() => [theme, T.key])).toEqual(["fjall", "fjall"]);
  await expect(page.locator('#themes [data-th="fjall"]')).toHaveText("⛰\nMountains");
});

test("summer and winter stay flat; the mountain and autumn roads go up and down", async ({ page }) => {
  const r = await page.evaluate(() => Object.keys(THEMES).map((k) => {
    setTheme(k, true);
    const ys = S.map((s) => s.y);
    return [k, Math.round(Math.max(...ys) - Math.min(...ys)), S.every((s, i) => Math.abs(heightAt(s.x, s.z, i) - s.y) < 1e-9)];
  }));
  expect(r[0]).toEqual(["sommar", 0, true]);
  expect(r[1]).toEqual(["vinter", 0, true]);
  expect(r[2][1]).toBeGreaterThan(20);
  expect(r[3][1]).toBeGreaterThan(10);
  expect(r.every(([, , onRoad]) => onRoad)).toBe(true); // the car's height on the road is the road's own height
});

test("uphill costs speed, downhill gives it, and the car follows the road's height", async ({ page }) => {
  await page.evaluate(() => setTheme("fjall", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    let up = 0, down = 0, best = 0, worst = 0;
    for (let i = 0; i < M; i++) { const d = S[(i + 40) % M].y - S[i].y; if (d > best) { best = d; up = i; } if (d < worst) { worst = d; down = i; } }
    const coast = (i) => {
      place(i); st.vx = Math.sin(st.h) * 15; st.vz = Math.cos(st.h) * 15;
      run(90); return [Math.hypot(st.vx, st.vz), Math.abs(st.y - heightAt(st.x, st.z, st.idx))];
    };
    const [vUp, offUp] = coast(up), [vDown, offDown] = coast(down);
    return { vUp, vDown, offUp, offDown };
  });
  expect(r.vUp).toBeLessThan(r.vDown - 3);
  expect(r.offUp).toBeLessThan(0.5);
  expect(r.offDown).toBeLessThan(0.5);
});

for (const th of ["fjall", "host"]) {
  test(`${th}: the road crosses the river on two bridges, whose railings keep the car on the deck`, async ({ page }) => {
    await page.evaluate((th) => setTheme(th, true), th);
    await startAndGo(page);
    const r = await page.evaluate(() => {
      // bridges: runs of samples where the land under the road lies well below it
      const low = S.map((s) => groundY(s.x, s.z) < s.y - 2);
      const starts = low.map((v, i) => v && !low[(i + M - 1) % M] ? i : -1).filter((i) => i >= 0);
      const mid = starts.map((i) => { let n = 0; while (low[(i + n) % M]) n++; return (i + (n >> 1)) % M; });
      // drive across the first bridge: the car stays at deck height, high above the water
      place((mid[0] - 25 + M) % M); st.vx = Math.sin(st.h) * 18; st.vz = Math.cos(st.h) * 18;
      let minAbove = 1e9;
      run(120, () => { input.gas = 0.5; const s = S[st.idx]; if (low[st.idx]) minAbove = Math.min(minAbove, st.y - groundY(s.x, s.z)); });
      input.gas = 0;
      // steer hard off the side of the second bridge: the railing stops the car
      const b = mid[1], s = S[b];
      place(b); st.vx = s.nx * 20; st.vz = s.nz * 20;
      run(60);
      const lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
      return { bridges: starts.length, minAbove, lat, onDeck: Math.abs(st.y - S[st.idx].y) < 0.6 };
    });
    expect(r.bridges).toBe(2);
    expect(r.minAbove).toBeGreaterThan(1.5);
    expect(r.lat).toBeLessThan(W_HALF_RAIL);
    expect(r.onDeck).toBe(true);
  });
}
const W_HALF_RAIL = 14 / 2 + 3.4;

test("a lap counts on the mountain road too", async ({ page }) => {
  await page.evaluate(() => setTheme("fjall", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(Math.floor(M / 2)); run(1);
    place(M - 3); go(); run(30);
    return [st.lap, st.laps.length, +localStorage.getItem("rallyt-best-fjall") > 0];
  });
  expect(r).toEqual([2, 1, true]);
});

for (const th of ["sommar", "fjall"]) {
  test(`${th}: into the water shows a message, and a few seconds later the car is back on the road`, async ({ page }) => {
    await page.evaluate((th) => setTheme(th, true), th);
    await startAndGo(page);
    const r = await page.evaluate(() => {
      // open water off the road: a lake in summer, the river in the mountains
      let spot = null;
      for (let x = -400; x <= 400 && !spot; x += 4) for (let z = -300; z <= 300 && !spot; z += 4) {
        const i = nearest(x, z, 0, M / 2), s = S[i];
        if (Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) > W / 2 + 8 && waterAt(x, z) !== null) spot = { x, z, i };
      }
      place(spot.i); st.x = st.px = spot.x; st.z = st.pz = spot.z; st.vx = 8;
      run(2);
      const wet = [!document.getElementById("splash").hidden, st.sunk > 0];
      run(60, () => { input.gas = 1; }); // no control while in the water
      const stuck = Math.hypot(st.x - spot.x, st.z - spot.z) < 6;
      run(120); input.gas = 0;
      const s = S[st.idx], lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
      return { wet, stuck, back: lat < 1, hidden: document.getElementById("splash").hidden, sunk: st.sunk, running: st.running };
    });
    expect(r).toEqual({ wet: [true, true], stuck: true, back: true, hidden: true, sunk: 0, running: true });
    await expect(page.locator("#splash")).toBeHidden();
  });
}
