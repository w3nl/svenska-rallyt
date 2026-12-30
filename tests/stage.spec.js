// Stekenjokk, the point-to-point stage: driven once from its start to its finish, its road with two ends, the bare
// fell above the tree line; in a tunnel the camera comes down and the sound echoes; the route map in the menu.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, installFrameStepper, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("Stekenjokk is a stage: two ends far apart, a start and a finish, km instead of laps in the HUD and the menu", async ({ page }) => {
  await page.evaluate(() => setLevel("stekenjokk", true));
  await expect(page.locator("#lName")).toHaveText("Stekenjokk");
  const km = await page.evaluate(() => num(T.len / 1000, 1));
  await expect(page.locator("#lLen")).toHaveText("🏁 A stage from start to finish · " + km + "\u00a0km");
  await expect(page.locator("#lDesc")).not.toContainText("km");
  const r = await page.evaluate(() => ({
    M, stage: !!T.stage, ends: Math.hypot(S[0].x - S[M - 1].x, S[0].z - S[M - 1].z), fin: T.fin, len: T.len,
    runout: Math.hypot(S[M - 1].x - S[T.fin].x, S[M - 1].z - S[T.fin].z),
    straw: obstacles.filter((o) => o.kind === "straw" && (Math.hypot(o.x - S[0].x, o.z - S[0].z) < 6 || Math.hypot(o.x - S[M - 1].x, o.z - S[M - 1].z) < 6)).length,
    labels: [$("lap").previousElementSibling.textContent, $("best").previousElementSibling.textContent]
  }));
  expect(r.stage).toBe(true);
  expect(r.ends).toBeGreaterThan(500);
  expect(r.fin).toBeLessThan(r.M - 20);
  expect(r.runout).toBeGreaterThan(80); // room to stop after the line
  expect(r.len).toBeGreaterThan(7000); // a long stage, twice a lap
  expect(r.straw).toBe(2); // bales across the road behind the start and at the end of the run-out
  expect(r.labels).toEqual(["Stage", "Best time"]);
  await startAndGo(page);
  await expect(page.locator("#lap")).toHaveText(new RegExp("^0\\.\\d / " + km.replace(".", "\\.") + " km$"));
  await expect(page.locator("#lapKm")).toBeHidden(); // the km are already the stage's own
  // back on a lap level, the HUD says laps again
  await page.evaluate(() => { toMenu(); setLevel("smaland", true); });
  expect(await page.evaluate(() => [$("lap").previousElementSibling.textContent, $("best").previousElementSibling.textContent])).toEqual(["Lap", "Best lap"]);
});

test("a stage is driven once: over the finish line after half way ends it, the start line does not count", async ({ page }) => {
  await page.evaluate(() => setLevel("stekenjokk", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(T.fin - 3); go(); run(30); // not half way yet: crossing the finish counts for nothing
    const early = [mode, st.laps.length];
    place(Math.floor(M / 2)); run(1);
    place(T.fin - 3); go(); run(30);
    return { early, mode, laps: st.laps.length, finished: st.finished, stored: +localStorage.getItem("rallyt-lap-stekenjokk") > 0, body: $("resultBody").textContent };
  });
  expect(r.early).toEqual(["race", 0]);
  expect(r).toMatchObject({ mode: "result", laps: 1, finished: true, stored: true });
  expect(r.body).toContain("Best time ever on this stage");
  expect(r.body).not.toContain("Your laps");
});

test("above the tree line the fell is bare: no trees grow there", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("stekenjokk", true);
    const trees = obstacles.filter((o) => o.kind === "tree").map((o) => groundY(o.x, o.z));
    return { n: trees.length, top: Math.max(...trees), line: T.treeline, road: Math.max(...S.map((s) => s.y)) };
  });
  expect(r.n).toBeGreaterThan(100); // a forest down in the valley
  expect(r.top).toBeLessThan(r.line + 8);
  expect(r.road).toBeGreaterThan(r.line + 15); // and the road climbs well above it
});

for (const lv of ["stekenjokk", "hogakusten"]) {
  test(`${lv}: in a tunnel a high camera comes down behind the car, and goes back up after`, async ({ page }) => {
    await page.evaluate((lv) => { SETTINGS.camera = "high"; setLevel(lv, true); }, lv);
    await startAndGo(page);
    await page.evaluate(installFrameStepper);
    const r = await page.evaluate(() => {
      const [a, b] = T.tunnels[0], mid = Math.round((a + b) / 2 * M), before = Math.round(a * M) - 60, last = T.tunnels[T.tunnels.length - 1][1];
      const look = (i, n = 200) => { place(i); camH = st.h; frames(n); return camera.position.y - st.y; };
      const open = look(before - 150), inside = look(mid), after = look(Math.round(last * M) + 120); // past the last tunnel
      return { open, inside, after, cam: SETTINGS.camera, high: CAMS.high.H, low: CAMS.low.H };
    });
    expect(r.open).toBeGreaterThan(r.high - 1.5);
    expect(r.inside).toBeLessThan(r.low + 0.6);
    expect(r.after).toBeGreaterThan(r.high - 1.5);
    expect(r.cam).toBe("high"); // the setting itself stays as chosen
  });
}

test("the low camera stays the same in a tunnel", async ({ page }) => {
  await page.evaluate(() => { SETTINGS.camera = "low"; setLevel("stekenjokk", true); });
  await startAndGo(page);
  await page.evaluate(installFrameStepper);
  const y = await page.evaluate(() => {
    const [a, b] = T.tunnels[0]; place(Math.round((a + b) / 2 * M)); camH = st.h;
    frames(200);
    return camera.position.y - st.y;
  });
  expect(y).toBeCloseTo(2.4, 0);
});

test("in a tunnel the sound echoes off the walls, and outside it does not", async ({ page }) => {
  await page.evaluate(() => { unlockAudio(); setLevel("stekenjokk", true); });
  await startAndGo(page);
  await page.evaluate(installFrameStepper);
  const r = await page.evaluate(() => {
    const at = (i) => { place(i); frames(90); return [+tunEcho.toFixed(2), TE ? +TE.level.toFixed(2) : -1]; };
    const [a, b] = T.tunnels[0];
    return { open: at(Math.round(0.3 * M)), inside: at(Math.round((a + b) / 2 * M)), out: at(Math.round(0.8 * M)), menu: (toMenu(), render(1, 1 / 60), TE.level) };
  });
  expect(r.open).toEqual([0, 0]);
  expect(r.inside[0]).toBeGreaterThan(0.95);
  expect(r.inside[1]).toBeGreaterThan(0.95);
  expect(r.out).toEqual([0, 0]);
  expect(r.menu).toBe(0);
});

test("in the menu the route map shows the chosen level's road at the top right, also with the map switched off", async ({ page }) => {
  await page.evaluate(() => { SETTINGS.map = false; });
  const seen = [];
  for (const k of ["smaland", "stekenjokk"]) {
    await page.evaluate((k) => setLevel(k, true), k);
    await expect(page.locator("#map")).toBeVisible();
    seen.push(await page.evaluate(() => {
      const cv = $("map"), px = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, box = cv.getBoundingClientRect();
      let ink = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 200) ink++;
      return { key: mapView.key, ink, right: innerWidth - box.right, top: box.top };
    }));
  }
  expect(seen.map((m) => m.key.split(":")[0])).toEqual(["smaland", "stekenjokk"]);
  for (const m of seen) {
    expect(m.ink).toBeGreaterThan(400); // the road
    expect(m.right).toBeLessThan(40);   // at the top right
    expect(m.top).toBeLessThan(60);
  }
  // in a race it follows the setting again
  await startAndGo(page);
  await expect(page.locator("#map")).toBeHidden();
});

test("a waterfall pours off a rock ledge beside the river, upstream of the first bridge, and roars when you come near", async ({ page }) => {
  await page.evaluate(() => setLevel("stekenjokk", true));
  const r = await page.evaluate(() => {
    const F = life.falls, bridge = S.findIndex((s, i) => bridgeK[i]), b = S[bridge];
    const off0 = F.sheets.map((x) => x.tex.offset.y); stepFalls(1.7);
    return {
      dist: Math.hypot(F.x - b.x, F.z - b.z), h: F.h, runs: F.sheets.every((x, i) => x.tex.offset.y !== off0[i]),
      rock: obstacles.filter((o) => o.kind === "rock" && Math.hypot(o.x - F.x, o.z - F.z) < 40).length,
      near: fallsNear(F.x, F.z), far: fallsNear(b.x + 900, b.z), water: waterAt(F.x, F.z) === null,
      road: roadDist(F.x, F.z)
    };
  });
  expect(r.dist).toBeGreaterThan(40);
  expect(r.dist).toBeLessThan(140);   // seen from the bridge
  expect(r.h).toBeGreaterThan(15);
  expect(r.runs).toBe(true);          // the water runs down
  expect(r.rock).toBeGreaterThan(0);  // the ledge stops a car
  expect(r.near).toBe(1);
  expect(r.far).toBe(0);
  expect(r.water).toBe(true);         // its foot stands on the bank
  expect(r.road).toBeGreaterThan(30);
  // the waterfall is removed when moving to a level without one
  await page.evaluate(() => setLevel("smaland", true));
  expect(await page.evaluate(() => life.falls)).toBeNull();
});

test("a car that cuts across the land onto another stretch of road stands on it, not in it", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const out = [];
    for (const lv of ["stekenjokk", "gotakanal"].filter(isLevel)) {
      setLevel(lv, true); ensureWorld(); startRace(true); countdown = 0; st.running = true;
      let tried = 0;
      for (let a = 0; a < M && tried < 8; a += 15) {
        // the nearest place on a stretch further on, over dry land with nothing but land between
        let to = -1, far = 160;
        for (let q = a + 90; q < Math.min(M, a + M * 0.8); q += 4) { const d = Math.hypot(S[a].x - S[q].x, S[a].z - S[q].z); if (d < far && Math.abs(S[a].y - S[q].y) < 12 && !bridgeK[q] && !tunnelK[q] && !(T.fin && q >= T.fin)) { far = d; to = q; } }
        if (to < 0) continue;
        place(a); let wet = false;
        for (let i = 1, n = Math.ceil(far); i <= n; i++) {
          st.x = S[a].x + (S[to].x - S[a].x) * i / n; st.z = S[a].z + (S[to].z - S[a].z) * i / n; st.vx = st.vz = 0; stepCar(1 / 60); wet = wet || !!st.sunk;
        }
        if (wet) { st.sunk = 0; continue; }
        for (let i = 0; i < 30; i++) { st.x = S[to].x; st.z = S[to].z; st.vx = st.vz = 0; stepCar(1 / 60); }
        const lat = Math.hypot(st.x - S[to].x, st.z - S[to].z);
        tried++; out.push({ lv, a, to, idx: st.idx, lat, off: Math.abs(st.y - S[to].y) });
      }
    }
    return out;
  });
  expect(r.length).toBeGreaterThan(5);
  for (const q of r) { expect(Math.abs(q.idx - q.to), JSON.stringify(q)).toBeLessThan(4); expect(q.off, JSON.stringify(q)).toBeLessThan(0.1); }
});
