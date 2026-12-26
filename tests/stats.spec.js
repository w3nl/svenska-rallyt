// The statistics screen: what you drive is counted per car, kept after a reload, and shown in three languages.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

const boxes = (page) => page.locator(".statgrid b").allTextContents();
const row = (page, name) => page.locator(".stattable tbody tr", { hasText: name }).locator("td").allTextContents();

test("the distance, time and top speed of a race are counted, not the countdown or the menu", async ({ page }) => {
  await page.locator("#statsBtn").click();
  await expect(page.locator("#statsBody")).toContainText("Nothing to see yet");
  await page.keyboard.press("Escape");
  await expect(page.locator("#choose")).toBeVisible();
  await startAndGo(page);
  const r = await page.evaluate(() => {
    statNow = {}; let m = 0, top = 0;
    run(300, () => { input.gas = 1; const v = Math.hypot(st.vx, st.vz); m += v / 60; top = Math.max(top, v); });
    const a = statNow[C.name], got = { m: a.m, s: a.s, top: a.top };
    input.gas = 0; toMenu(); const kept = statRead()[C.name].m; run(60);
    return { m, top, got, kept, after: statRead()[C.name].m, left: Object.keys(statNow).length };
  });
  expect(r.got.m).toBeGreaterThan(20);
  expect(Math.abs(r.got.m - r.m)).toBeLessThan(1);
  expect(r.got.s).toBeCloseTo(5, 1);
  expect(Math.abs(r.got.top - r.top)).toBeLessThan(0.5);
  expect(r.kept).toBeCloseTo(r.got.m, 3);
  expect(r.after).toBe(r.kept);
  expect(r.left).toBe(0);
});

test("best times per track and per car, also after a reload, with a best lap from before the statistics", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("rallyt-lap-dalarna", "81.5"); // from before: no car known
    // a lap over the line, as stepCar() counts it, and the finish
    startRace(true); run(240); st.lap = LAPS; st.half = true; st.lapStart = now - 95; const i = M - 2; st.x = S[i].x; st.z = S[i].z; st.idx = i; st.h = Math.atan2(S[i].tx, S[i].tz); st.vx = S[i].tx * 30; st.vz = S[i].tz * 30;
    run(30); toMenu();
    setCar(CARS.findIndex((c) => c.name === "Varg")); T.key; statLap(90); statDrive(3600, 40); statRace();
  });
  const shown = async () => {
    await page.locator("#statsBtn").click();
    const all = await boxes(page);
    expect(all[0]).toBe("144 km"); expect(all[1]).toBe("1 h 0 min"); expect(all[2]).toBe("2"); expect(all[3]).toBe("144 km/h");
    expect(await row(page, "Småland")).toEqual(["☀ Småland", "1:30.00", "Varg"]);
    expect(await row(page, "Dalarna")).toEqual([expect.stringContaining("Dalarna"), "1:21.50", ""]);
    expect((await row(page, "Abisko"))[1]).toBe("–");
    await page.locator('#statCars [data-car="Lodjur"]').click();
    await expect(page.locator('#statCars [data-car="Lodjur"]')).toBeFocused();
    expect((await row(page, "Småland"))[1]).toMatch(/^1:35\./);
    expect((await row(page, "Dalarna"))[1]).toBe("–");
    expect((await boxes(page))[2]).toBe("1");
  };
  await shown();
  await page.reload(); await inMenu(page);
  await shown();
  for (const [lang, title, km] of [["nl", "Statistieken", "gereden"], ["sv", "Statistik", "körda"]]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#statsPanel h1")).toContainText(title);
    await expect(page.locator(".statgrid")).toContainText(km);
  }
  expect(await page.evaluate(() => [appBack(), mode])).toEqual([true, "menu"]);
});

test("two tabs add up, and broken storage does no harm", async ({ page }) => {
  const r = await page.evaluate(() => {
    localStorage.setItem("rallyt-stats", '{"cars":{"Lodjur":{"m":1000,"s":60,"races":1}}}');
    statNow = {}; statDrive(1, 20);
    localStorage.setItem("rallyt-stats", '{"cars":{"Lodjur":{"m":5000,"s":90,"races":2}}}'); // the other tab saved
    statSave(); const both = statRead().Lodjur, out = [both.m, both.races];
    for (const bad of ["{", "null", "[]", '{"cars":7}', '{"cars":{"Lodjur":{"m":"x","s":-4,"races":null,"best":{"smaland":"<b>"}},"__proto__":{"m":9}}}']) {
      localStorage.setItem("rallyt-stats", bad); openStats(); out.push(document.querySelector(".statgrid b").textContent); closeStats();
    }
    return out;
  });
  expect(r).toEqual([5020, 2, "0.0 km", "0.0 km", "0.0 km", "0.0 km", "0.0 km"]);
});

test("a save that fails keeps what you drove for the next one, and standing still counts as time", async ({ page }) => {
  const r = await page.evaluate(() => {
    localStorage.removeItem("rallyt-stats"); statNow = {};
    const set = Storage.prototype.setItem, stored = () => { const a = JSON.parse(localStorage.getItem("rallyt-stats") || "{}"); return a.cars && a.cars.Lodjur ? [a.cars.Lodjur.m, a.cars.Lodjur.s] : null; };
    statDrive(30, 0); statSave(); const still = stored();
    statDrive(10, 20);
    Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); };
    statSave(); const kept = statRead().Lodjur.m, failed = stored();
    Storage.prototype.setItem = set;
    statSave(); statSave();
    return { still, kept, failed, after: stored() };
  });
  expect(r).toEqual({ still: [0, 30], kept: 200, failed: [0, 30], after: [200, 40] });
});
