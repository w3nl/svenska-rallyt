// The wind and the tunnels: every flag flies with the wind, the wind pushes the car (top speed, sideways), a
// tunnel shelters it; Höga Kusten's road goes through two tunnels in the mountain.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("every level has its wind, and every flag flies downwind with it", async ({ page }) => {
  test.setTimeout(150000); // it builds every level, and CI draws in software
  const r = await page.evaluate(() => Object.keys(LEVELS).map((k) => {
    setLevel(k, true);
    const a = windNow(-1), q = new THREE.Quaternion();
    stepFlags(0, a.x, a.z, a.ms);
    const dirs = life.flags.map((f) => {
      f.pivot.updateWorldMatrix(true, false);
      const v = new THREE.Vector3(1, 0, 0).applyQuaternion(f.pivot.getWorldQuaternion(q)), l = Math.hypot(v.x, v.z);
      return { along: (v.x * a.x + v.z * a.z) / l / a.ms, down: v.y };
    });
    return { k, wind: LEVELS[k].wind, n: dirs.length, worst: Math.min(...dirs.map((d) => d.along)), droop: Math.min(...dirs.map((d) => d.down)) };
  }));
  for (const x of r) {
    expect(x.wind, x.k).toHaveLength(2);
    expect(x.n, x.k).toBeGreaterThanOrEqual(3);        // the two on the finish arch and the spectators' flags
    expect(x.worst, x.k).toBeGreaterThan(0.999);       // all the same way: where the wind blows to
  }
  const calm = r.find((x) => x.k === "smaland"), gale = r.find((x) => x.k === "hogakusten");
  expect(calm.droop).toBeLessThan(gale.droop - 0.3);   // a light wind lets them hang, a hard one holds them out
  expect(gale.droop).toBeGreaterThan(-0.2);
});

test("a tailwind gives speed, a headwind costs it, a crosswind pushes sideways; standing still, nothing moves", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const deg = (h) => h * 180 / Math.PI;
    // rel: where the wind blows to, relative to the car: 0 the way it drives, 90 to its left
    // follow: steer along the road (for the speed), else hold the wheel straight (for the push sideways)
    const drive = (rel, ms, steps, v0, follow) => {
      place(10); const h0 = st.h, x0 = st.x, z0 = st.z;
      st.vx = Math.sin(h0) * v0; st.vz = Math.cos(h0) * v0;
      run(steps, () => {
        input.gas = v0 ? 1 : 0; T.wind = [180 - deg(st.h) - rel, ms];
        const s = S[(st.idx + 14) % M]; let d = Math.atan2(s.x - st.x, s.z - st.z) - st.h; d = Math.atan2(Math.sin(d), Math.cos(d));
        input.steer = follow ? Math.max(-1, Math.min(1, d * 3)) : 0;
      });
      input.gas = input.steer = 0;
      return { v: st.vf, side: (st.x - x0) * Math.cos(h0) - (st.z - z0) * Math.sin(h0), moved: Math.hypot(st.x - x0, st.z - z0) };
    };
    const own = T.wind.slice();
    const out = { tail: drive(0, 14, 240, 25, true), calm: drive(0, 0, 240, 25, true), head: drive(180, 14, 240, 25, true),
      left: drive(90, 14, 90, 20), still: drive(90, 0, 90, 20), right: drive(-90, 14, 90, 20), standing: drive(0, 20, 120, 0) };
    T.wind = own;
    return out;
  });
  expect(r.tail.v).toBeGreaterThan(r.calm.v + 1);
  expect(r.head.v).toBeLessThan(r.calm.v - 1);
  expect(r.left.side).toBeGreaterThan(r.still.side + 0.3);
  expect(r.right.side).toBeLessThan(r.still.side - 0.3);
  expect(r.standing.moved).toBeLessThan(0.01);
});

test("Höga Kusten: two tunnels through the mountain, out of the wind and dark inside, with walls", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("hogakusten", true);
    const runs = []; for (let i = 0; i < M; i++) if (tunnelK[i] && !tunnelK[(i + M - 1) % M]) runs.push(i);
    const mid = runs[0] + 20, s = S[mid];
    return {
      runs: runs.length, sea: LEVELS.hogakusten.sea,
      road: Math.abs(heightAt(s.x, s.z, mid) - s.y), rock: groundY(s.x + s.nx * 15, s.z + s.nz * 15) - s.y,
      inside: windNow(mid).ms, outside: windNow(-1).ms, dark: darkK[mid], light: darkK[10],
      walls: obstacles.filter((o) => o.kind === "wall").length, mat: !!MATERIAL.wall
    };
  });
  expect(r.runs).toBe(2);
  expect(r.road).toBeLessThan(1e-6);       // the car drives on the road's own height in there
  expect(r.rock).toBeGreaterThan(10);      // with the mountain right beside and over it
  expect(r.inside).toBe(0);
  expect(r.outside).toBeGreaterThan(10);
  expect([r.dark, r.light]).toEqual([1, 0]);
  expect(r.walls).toBeGreaterThan(60);
  expect(r.mat).toBe(true);
  expect(r.sea).toBe(true);
});

test("a lap round Höga Kusten goes through both tunnels between their walls and counts", async ({ page }) => {
  await page.evaluate(() => setLevel("hogakusten", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    let worst = 0, inTunnels = 0, dark = 0;
    run(60 * 150, () => { // a lap of some 2.6 km
      // a simple driver: aim at the road a little ahead
      const s = S[(st.idx + 14) % M], want = Math.atan2(s.x - st.x, s.z - st.z);
      let d = want - st.h; d = Math.atan2(Math.sin(d), Math.cos(d));
      input.steer = Math.max(-1, Math.min(1, d * 3)); input.gas = st.lap > 1 ? 0 : 0.8;
      const c = S[st.idx], lat = Math.abs((st.x - c.x) * c.nx + (st.z - c.z) * c.nz);
      if (tunnelK[st.idx]) { inTunnels++; worst = Math.max(worst, lat); }
      if (darkK[st.idx] === 1) dark++;
    });
    input.steer = input.gas = 0;
    return { lap: st.lap, worst, inTunnels, dark, laps: st.laps.length };
  });
  expect(r.laps).toBe(1);
  expect(r.inTunnels).toBeGreaterThan(100);
  expect(r.dark).toBeGreaterThan(50);
  expect(r.worst).toBeLessThan(10 / 2 + 2); // between the walls
});

test("the menu and the HUD show the wind in every language", async ({ page }) => {
  await page.evaluate(() => setLevel("hogakusten", true));
  await expect(page.locator("#lWind")).toHaveText("🌬 Strong wind from the east · 14\u00a0m/s");
  await page.click('#langs [data-lang="nl"]');
  await expect(page.locator("#lWind")).toHaveText("🌬 Harde wind uit het oosten · 14\u00a0m/s");
  await page.click('#langs [data-lang="sv"]');
  await expect(page.locator("#lWind")).toHaveText("🌬 Hård vind från öster · 14\u00a0m/s");
  await page.click('#langs [data-lang="en"]');
  await page.evaluate(() => setLevel("smaland", true));
  await expect(page.locator("#lWind")).toHaveText("🌬 Light wind from the south-west · 3,5\u00a0m/s".replace(",", "."));
  await page.evaluate(() => { SETTINGS.wind = true; setLevel("hogakusten", true); }); // in the HUD only when switched on
  await startAndGo(page);
  await expect(page.locator("#wind")).toBeVisible();
  await expect(page.locator("#windSpd")).toHaveText(/^1\d\u00a0m\/s$/);
  await expect(page.locator("#windArrow")).toHaveAttribute("style", /rotate\(-?\d+deg\)/);
  // in a tunnel the wind you feel drops to nothing
  await page.evaluate(() => { let i = 0; while (!tunnelK[i] || !tunnelK[i + 30]) i++; place(i + 15); run(2); });
  await expect(page.locator("#windSpd")).toHaveText("0\u00a0m/s");
});

test("an older cached page without the wind's elements still starts and draws", async ({ page }) => {
  await page.evaluate(() => {
    ["lWind", "windArrow", "windSpd"].forEach((id) => $(id).remove());
    setLevel("hogakusten", true);
    startRace(true); run(4 * 60);
    for (let i = 0; i < 5; i++) render(1, 1 / 30);
  });
  expect(await page.evaluate(() => st.running)).toBe(true);
});

test("the route map shows Höga Kusten's tunnels, dashed", async ({ page }) => {
  await page.evaluate(() => { SETTINGS.map = true; setLevel("hogakusten", true); });
  await startAndGo(page);
  await expect.poll(() => page.evaluate(() => mapView.key.startsWith("hogakusten") && mapView.tun instanceof Path2D)).toBe(true);
});
