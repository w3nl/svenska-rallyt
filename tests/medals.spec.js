// The medals (js/medals.js): bronze, silver and gold per track, for the car you drive, and the points they are worth.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

// in the page: finish a race on the track that is built with this quickest lap, without driving it
const tools = () => {
  window.done = (secs) => {
    beginRace(level, ["me"], ""); countdown = 0; st.running = true;
    st.laps = Array.from({ length: raceLaps() }, (_, i) => secs + (i ? 1 : 0)); finish();
    return { points: garage().points, medal: garage().medals[level] || 0, line: (document.querySelector("#resultBody .medals") || {}).textContent || "", paid: st.points.got };
  };
};

test("a medal is won once, a better one pays the difference, and the menu and the statistics show it, also after a reload", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const [bronze, silver, gold] = medalTimes(), out = { up: bronze > silver && silver > gold && gold > 20 }, step = (k, secs) => { const was = garage().points, d = done(secs); out[k] = [d.medal, d.points - was - d.paid, d.line]; toMenu(); };
    step("slow", bronze + 5); step("bronze", bronze - 0.1); step("again", bronze - 0.2); step("gold", gold - 0.1); step("back", silver - 0.1);
    openStats(); out.stats = document.querySelectorAll("#statsBody .medal.gold").length; closeStats();
    out.menu = [...document.querySelectorAll("#lMedals span")].map((s) => [s.className, s.textContent]); out.want = [gold, silver, bronze].map(fmtShort);
    return out;
  });
  expect(r.up).toBe(true);
  expect(r.slow.slice(0, 2)).toEqual([0, 0]); expect(r.slow[2]).toMatch(/^5\.00 s quicker for bronze \(\d+:\d\d\.\d\d\)$/);
  expect(r.bronze.slice(0, 2)).toEqual([1, 200]); expect(r.bronze[2]).toContain("Bronze won!");
  expect(r.again.slice(0, 2)).toEqual([1, 0]); expect(r.again[2]).toContain("Bronze driven");
  expect(r.gold.slice(0, 2)).toEqual([3, 800]); expect(r.gold[2]).toMatch(/Gold won!.*800 points/); expect(r.gold[2]).not.toContain("quicker");
  expect(r.back.slice(0, 2)).toEqual([3, 0]);
  expect(r.stats).toBe(1);
  expect(r.menu).toEqual(r.want.map((x) => ["have", x]));
  await page.reload(); await inMenu(page);
  expect(await page.evaluate(() => medalOf(level))).toBe(3);
});

test("the times go with the car, not with what was bought for it; nothing for a track of your own, and odd storage counts as none", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const at = (n) => medalTimes(CARS.findIndex((c) => c.name === n)), out = { slow: at("Igelkott")[2] > at("Varg")[2] && at("Varg")[2] > at("Kungsfiskare")[2] };
    const before = at(CARS[carI].name); changeGarage((g) => { g.cars[CARS[carI].name] = { ...cleanParts(CARS[carI], null), engine: 3 }; }); carInfo(); medalKept = { S: null }; out.bought = JSON.stringify(at(CARS[carI].name)) === JSON.stringify(before);
    LEVELS[level].own = true; medalInfo(); out.own = [medalTimes(), $("lMedals").textContent]; const d = done(1); out.ownDone = [d.line, Object.keys(garage().medals).length]; toMenu(); delete LEVELS[level].own; carInfo();
    localStorage["rallyt-garage"] = JSON.stringify({ points: 5, cars: {}, medals: { smaland: 7, dalarna: "3", nowhere: 3, gotland: 2 } }); out.odd = garage().medals; return out;
  });
  expect(r).toEqual({ slow: true, bought: true, own: [null, ""], ownDone: ["", 0], odd: { gotland: 2 } });
});

test("the line keeps its place while the next track is built, in three languages", async ({ page }) => {
  await seed(page, { settings: { quality: "low" } });
  const box = () => page.locator("#carPick").evaluate((e) => e.getBoundingClientRect().top);
  const top = await box();
  const r = await page.evaluate(() => { pickLevel(pickLevels()[3]); return [worldReady(level), $("lMedals").textContent]; });
  if (!r[0]) expect(r[1]).toBe("–––");
  expect(Math.abs(await box() - top)).toBeLessThan(1);
  await page.waitForFunction(() => worldReady(level) && !pickT && /\d:\d\d/.test($("lMedals").textContent), null, { timeout: 60_000 });
  expect(Math.abs(await box() - top)).toBeLessThan(1);
  expect(await page.evaluate(() => { setLang("sv"); return $("lMedals").textContent; })).toMatch(/\d,\d/);
});

// The clean drive the times come from goes as fast as an autopilot at the real controls, so gold is neither a gift nor out of reach.
test("a clean drive with the real controls wins gold on a lap and on a stage, in a slow and a fast car", async ({ page }) => {
  await seed(page);
  for (const [lv, car] of [["smaland", "Igelkott"], ["gotland", "Kungsfiskare"], ["oland", "Varg"], ["kiruna", "Järv"]]) {
    const r = await page.evaluate(([lv, car]) => {
      requestAnimationFrame = () => 0; pollInput = () => {}; setLevel(lv, true); setCar(CARS.findIndex((c) => c.name === car)); const times = medalTimes();
      beginRace(lv, ["me"], ""); countdown = 0; st.running = true; const road = filmRoad(), per = M / T.len;
      let sec = 0, from = T.stage ? 0 : null, was = st.idx, lap = null;
      while (sec < 900 && lap == null) {
        const v = Math.max(4, st.vf || 0), i = st.idx, p = S[(i + Math.round((5 + v * 0.38) * per * 2.5)) % M]; let d = Math.atan2(p.x - st.x, p.z - st.z) - st.h, want = Infinity; d = Math.atan2(Math.sin(d), Math.cos(d));
        for (let k = 2, n = Math.max(8, Math.round((v * 1.1 + 8) * per)); k < n; k++) want = Math.min(want, road.vb[(i + k) % M]);
        input.steer = Math.max(-1, Math.min(1, d * 2.4 - st.w * 0.25)); input.gas = st.vf < want ? 1 : st.vf < want + 2 ? 0.3 : 0; input.brake = st.vf > want + 3 ? Math.min(1, (st.vf - want) / 6) : 0; input.hand = false;
        stepCar(1 / 60); sec += 1 / 60;
        if (T.stage ? st.idx >= T.fin : was > M * 0.9 && st.idx < M * 0.1) { if (from == null) from = sec; else lap = sec - from; } was = st.idx;
      }
      const out = { lap, times }; input.gas = input.steer = input.brake = 0; toMenu(); return out;
    }, [lv, car]);
    expect(r.lap, `${lv} ${car} ${JSON.stringify(r)}`).toBeLessThan(r.times[2]);
    expect(r.lap, `${lv} ${car} ${JSON.stringify(r)}`).toBeGreaterThan(r.times[2] * 0.88);
  }
});
