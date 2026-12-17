// The levels: each its own place, season and track; a road that goes up and down, the river and its bridges.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("↑ ↓ and ◀ ▶ go round all levels, each with its own name, season and track", async ({ page }) => {
  const keys = await page.evaluate(() => Object.keys(LEVELS));
  expect(keys.length).toBeGreaterThanOrEqual(5);
  const seen = [];
  for (let i = 0; i < keys.length; i++) { await page.keyboard.press("ArrowDown"); seen.push(await page.evaluate(() => level)); }
  expect(seen).toEqual([...keys.slice(1), keys[0]]);
  await page.keyboard.press("ArrowUp");
  expect(await page.evaluate(() => level)).toBe(keys[keys.length - 1]);
  await page.click("#lNext");
  expect(await page.evaluate(() => [level, T.key])).toEqual(["smaland", "smaland"]);
  await page.click("#lNext"); await page.click("#lNext");
  await expect(page.locator("#lName")).toHaveText("Jämtland");
  await expect(page.locator("#lDesc")).toHaveText("☀ Summer · Fells, a gravel road and reindeer");
  await expect(page.locator("#lNum")).toHaveText("3/" + keys.length);
  const r = await page.evaluate(() => Object.entries(LEVELS).map(([k, L]) => ({ k, name: L.name, seed: L.seed, season: !!SEASONS[L.season],
    desc: ["nl", "en", "sv"].every((l) => L.desc[l]), time: !L.time || !!TIMES[L.time], track: [0.3, 1.9, 4.4].map((a) => Math.round(L.track(a))).join() })));
  expect(new Set(r.map((x) => x.name)).size).toBe(r.length);   // every level its own name
  expect(new Set(r.map((x) => x.track)).size).toBe(r.length);  // and its own route
  expect(new Set(r.map((x) => x.seed)).size).toBe(r.length); // and its own landscape
  for (const x of r) expect([x.k, x.season, x.desc, x.time]).toEqual([x.k, true, true, true]);
});

test("a level is its season plus its own fields; a new level in an existing season just works", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("jamtland", true);
    const own = [T.road, T.grip[0], T.winter];
    LEVELS.proef = { name: "Proefbana", season: "vinter", seed: 5, desc: { nl: "x", en: "x", sv: "x" }, track: (a) => 140 + Math.sin(a * 3) * 30 };
    setLevel("proef", true);
    const got = [T.key, T.winter, T.grip[0] === SEASONS.vinter.grip[0], S.length === M, obstacles.length > 50, $("lNum").textContent];
    delete LEVELS.proef; setLevel("smaland", true);
    return { own, got };
  });
  expect(r.own).toEqual([0x9c8b72, 5.6, false]);
  expect(r.got[0]).toBe("proef");
  expect(r.got.slice(1, 5)).toEqual([true, true, true, true]);
  expect(r.got[5]).toMatch(/\/\d+$/);
});

test("the old season keys carry over: the chosen track and best laps", async ({ page }) => {
  await page.evaluate(() => { localStorage.removeItem("rallyt-level"); localStorage.setItem("rallyt-theme", "fjall"); localStorage.setItem("rallyt-best-fjall", "83.5"); });
  await page.reload();
  await page.waitForFunction(() => typeof level !== "undefined" && T && T.key);
  expect(await page.evaluate(() => [level, st.best])).toEqual(["jamtland", 83.5]);
});

test("Småland and Värmland stay flat; the Jämtland and Dalarna roads go up and down", async ({ page }) => {
  const r = await page.evaluate(() => ["smaland", "varmland", "jamtland", "dalarna"].map((k) => {
    setLevel(k, true);
    const ys = S.map((s) => s.y);
    return [k, Math.round(Math.max(...ys) - Math.min(...ys)), S.every((s, i) => Math.abs(heightAt(s.x, s.z, i) - s.y) < 1e-9)];
  }));
  expect(r[0]).toEqual(["smaland", 0, true]);
  expect(r[1]).toEqual(["varmland", 0, true]);
  expect(r[2][1]).toBeGreaterThan(20);
  expect(r[3][1]).toBeGreaterThan(10);
  expect(r.every(([, , onRoad]) => onRoad)).toBe(true); // the car's height on the road is the road's own height
});

test("uphill costs speed, downhill gives it, and the car follows the road's height", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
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

test("driving fast uphill, the car never sinks into the road", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const below = await page.evaluate(() => {
    let up = 0, best = 0;
    for (let i = 0; i < M; i++) { const d = S[(i + 40) % M].y - S[i].y; if (d > best) { best = d; up = i; } }
    place(up); let worst = 0;
    for (let k = 0; k < 60; k++) {
      const s = S[nearest(st.x, st.z, st.idx, 40)]; st.h = Math.atan2(s.tx, s.tz); st.vx = s.tx * 55; st.vz = s.tz * 55; // about 200 km/h, along the road
      run(1); worst = Math.max(worst, heightAt(st.x, st.z, st.idx) - st.y);
    }
    return worst;
  });
  expect(below).toBeLessThan(0.02);
});

test("driving fast downhill, the car stays on the road and does not float above it", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const above = await page.evaluate(() => {
    let down = 0, best = 0;
    for (let i = 0; i < M; i++) { const d = S[i].y - S[(i + 40) % M].y; if (d > best) { best = d; down = i; } }
    place(down); let worst = 0;
    for (let k = 0; k < 60; k++) {
      const s = S[nearest(st.x, st.z, st.idx, 40)]; st.h = Math.atan2(s.tx, s.tz); st.vx = s.tx * 55; st.vz = s.tz * 55;
      run(1); if (k >= 20) worst = Math.max(worst, st.y - heightAt(st.x, st.z, st.idx)); // after the jump of starting at full speed
    }
    return worst;
  });
  expect(above).toBeLessThan(0.05);
});

for (const th of ["jamtland", "dalarna"]) {
  test(`${th}: the road crosses the river on two bridges, whose railings keep the car on the deck`, async ({ page }) => {
    await page.evaluate((th) => setLevel(th, true), th);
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
const W_HALF_RAIL = 10 / 2 + 3.4;

test("a lap counts on the mountain road too", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(Math.floor(M / 2)); run(1);
    place(M - 3); go(); run(30);
    return [st.lap, st.laps.length, +localStorage.getItem("rallyt-best-jamtland") > 0];
  });
  expect(r).toEqual([2, 1, true]);
});

for (const th of ["smaland", "jamtland"]) {
  test(`${th}: into the water shows a message, and a few seconds later the car is back on the road`, async ({ page }) => {
    await page.evaluate((th) => setLevel(th, true), th);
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

test("the time of day belongs to the level: Abisko is night, with headlights, stars and northern lights", async ({ page }) => {
  const r = await page.evaluate(() => {
    const look = (k) => {
      setLevel(k, true); render(1, 1 / 60);
      return { night: T.time === "nacht", lamps: headLight.intensity > 0, sky: !!(sky && sky.userData.stars), aurora: !!(sky && sky.userData.aurora), dark: scene.background.getHSL({}).l < 0.15 };
    };
    return { day: look("smaland"), night: look("abisko") };
  });
  expect(r.day).toEqual({ night: false, lamps: false, sky: false, aurora: false, dark: false });
  expect(r.night).toEqual({ night: true, lamps: true, sky: true, aurora: true, dark: true });
  await expect(page.locator("#lDesc")).toHaveText("❄ Winter · 🌙 Night · Polar night under the northern lights");
});
