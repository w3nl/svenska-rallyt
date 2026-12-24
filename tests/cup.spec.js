// The championship (js/cup.js): stages in a row against the same opponents, points per place, damage that stays, the service.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => noErrors(page));

const open = (page) => page.evaluate(() => {
  // drive a stage at once: `ahead` opponents are in before you, the rest are still on the way
  window.stage = (ahead, hit) => {
    const run = cupRead().run, key = CUPS[run.key].stages[run.done.length];
    level = key; ensureWorld(); cupNext = run; beginRace(key, ["me"], "");
    const start = JSON.stringify([st.dmg, RIVALS.map((r) => [r.name, r.def.name, r.edge])]);
    countdown = 0; st.running = true; run2(1);
    if (hit) { st.dmg.f = Math.min(1, st.dmg.f + hit); st.cupDents.push({ lx: 0, lz: 2, nx: 0, nz: -1, d: 0.3, zone: "f" }); }
    RIVALS.forEach((r, k) => { if (k < ahead) Object.assign(r, { done: true, place: k, total: 50 + k, laps: [50 + k] }); });
    st.laps = [100]; finish(); return JSON.parse(start);
  };
  window.run2 = (n) => run(n);
});

test("three stages: the same opponents, points per place, damage that goes along and the service, the prize once", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click();
  await expect(page.locator("#cupPanel [data-cup]")).toHaveCount(3);
  await page.locator('[data-cup="winter"]').click();
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Torsby");
  await open(page);

  const one = await page.evaluate(() => {
    const before = garage().points, s = stage(1, 0.4), line = $("resultBody").textContent, paid = st.points;
    return { s, line, dmg: paid.dmg, earned: garage().points - before, rivals: RIVALS.length, medal: $("resultTitle").textContent, stored: cupRead().run.done.length };
  });
  expect(one).toMatchObject({ rivals: 5, stored: 1, medal: "🥈 Place 2 of 6" });
  expect(one.s[0].f).toBe(0);
  expect(one.line).toContain("stage 1 of 3: +8 points");
  expect(one.dmg).toBeGreaterThan(0);

  await page.locator("#back").click();
  await expect(page.locator("#cupPanel .standings li")).toHaveCount(6);
  await expect(page.locator("#cupPanel .standings li.me")).toContainText("8 pts");
  await expect(page.locator("#cupGo")).toHaveText("Stage 2: Kiruna");

  // the damage of the first stage is there at the start of the second, and costs no points a second time
  const two = await page.evaluate(() => { const s = stage(0); return { s, dmg: st.points.dmg, line: $("resultBody").textContent }; });
  expect(two.s[0].f).toBeCloseTo(0.4, 5);
  expect(two.s[1]).toEqual(one.s[1]);
  expect(two.dmg).toBe(0);
  expect(two.line).toContain("stage 2 of 3: +10 points");
  await page.locator("#back").click();

  // the service: not without points, else it repairs and is paid
  await page.evaluate(() => { changeGarage((g) => { g.points = 0; }); refreshCup(); });
  await expect(page.locator('[data-fix="front"]')).toBeDisabled();
  await page.evaluate(() => { changeGarage((g) => { g.points = 1000; }); refreshCup(); });
  await page.locator('[data-fix="front"]').click();
  await expect(page.locator("#cupPanel")).toContainText("Your car is in one piece.");
  expect(await page.evaluate(() => [garage().points, cupRead().run.dmg.f, cupRead().run.dents.length, st.dmg.f])).toEqual([880, 0, 0, 0]);

  // the last stage: the prize for the winner, once, also when the screen is opened again
  const three = await page.evaluate(() => { stage(0); const p = garage().points; toMenu(); const q = garage().points; closeCup(); openCup(); return { won: q - p, again: garage().points - q, best: cupRead().best }; });
  expect(three).toEqual({ won: 1500, again: 0, best: { winter: 1 } });
  await expect(page.locator("#cupPanel")).toContainText("🥇 Place 1 of 6");
  await page.locator("#cupNew").click();
  await expect(page.locator("#cupPanel")).toContainText("Best place: 1");
});

test("the buttons drive it: a stage you leave does not count, the run is kept after a reload, giving up asks twice", async ({ page }) => {
  await seed(page, { settings: { difficulty: "hard" } });
  await page.evaluate(() => { SETTINGS.difficulty = "hard"; });
  await page.locator("#cupBtn").click();
  await page.locator('[data-cup="coast"]').click();
  await page.locator("#cupGo").click();
  await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [level, RIVALS.length, st.cup.key])).toEqual(["bohuslan", 5, "coast"]);
  // the difficulty stays the one it was begun with
  const how = await page.evaluate(() => { SETTINGS.difficulty = "easy"; const same = hardness() === DIFFICULTY.hard; pause(); openSettings("pauseCard"); const off = [...document.querySelectorAll("#setDiff button")].every((b) => b.disabled); closeSettings(); return [same, off]; });
  expect(how).toEqual([true, true]);
  await expect(page.locator("#quit")).toHaveText("Stop (this stage will not count)");
  await page.locator("#quit").click();
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Bohuslän");
  expect(await page.evaluate(() => [mode, st.cup, RIVALS.length])).toEqual(["cup", null, 0]);

  await page.evaluate(() => { uiAction("back", "pad"); });
  await expect(page.locator("#choose")).toBeVisible();
  const foes = await page.evaluate(() => JSON.stringify(cupRead().run.foes));
  await page.reload(); await page.waitForFunction(() => mode === "menu", null, { timeout: 60000 });
  expect(await page.evaluate(() => JSON.stringify(cupRead().run.foes))).toBe(foes);
  // an ordinary race is no part of it
  expect(await page.evaluate(() => { SETTINGS.rivalCount = 0; beginRace(level, ["me"], ""); const r = [st.cup, RIVALS.length]; toMenu(); return r.concat(mode); })).toEqual([null, 0, "menu"]);

  await page.locator("#cupBtn").click();
  await page.locator("#cupStop").click();
  await expect(page.locator("#cupStop")).toHaveText("Are you sure? Press again");
  await page.locator("#cupStop").click();
  await expect(page.locator("#cupPanel [data-cup]")).toHaveCount(3);
});

test("broken storage starts without a run, full storage still lets you drive one, and every stage exists", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const out = {};
    cupBegin("winter"); const good = cupRead().run;
    const bad = [null, 5, { ...good, key: "constructor" }, { ...good, foes: [] }, { ...good, car: "x" }, { ...good, done: [["me"]] }, { ...good, diff: "toString" }];
    out.bad = bad.map((run) => { localStorage.setItem("rallyt-garage", JSON.stringify({ points: 5, cars: {}, cup: { run, best: { winter: -1 } } })); const o = cupRead(); return [o.run, Object.keys(o.best).length]; });
    localStorage.setItem("rallyt-garage", "{oops"); out.oops = cupRead().run;
    const set = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("full"); };
    cupBegin("mountain"); out.full = cupRead().run.key; Storage.prototype.setItem = set;
    saveGarage(); out.later = garageTodo.length === 0 && JSON.parse(localStorage["rallyt-garage"]).cup.run.key; // stored as soon as it can be
    out.stages = Object.values(CUPS).flatMap((c) => c.stages).filter((s) => !Object.prototype.hasOwnProperty.call(LEVELS, s));
    out.pts = CUP_PTS.length === CUP_FOES + 1;
    return out;
  });
  expect(r.bad.every((x) => x[0] === null && x[1] === 0)).toBe(true);
  expect(r).toMatchObject({ oops: null, full: "mountain", later: "mountain", stages: [], pts: true });
});

test("the championship fits on a phone and speaks three languages", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 360 });
  for (const [lang, word] of [["nl", "Meedoen"], ["sv", "Delta"]]) {
    await seed(page, { lang });
    await page.locator("#cupBtn").click();
    await expect(page.locator('[data-cup="winter"]')).toHaveText(word);
    await page.locator('[data-cup="winter"]').click();
    expect(await page.evaluate(() => $("cupPanel").scrollWidth <= $("cupPanel").clientWidth)).toBe(true);
    await expect(page.locator("#cupBack")).toBeAttached();
  }
});

test("the order of a stage is final when you finish, however soon you leave, and they drive on in the picture", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const at = performance.now(); stage(1); const ms = performance.now() - at;
    const rows = st.cupRows, order = cupRead().run.done[0].join(), driving = RIVALS.filter((x) => !x.done).length;
    run(5 * 60); showResult(); const later = cupRead().run.done[0].join();
    return { ms, all: rows.length === 6 && rows.every((x) => !x.driving && x.total > 0), sorted: rows.every((x, i) => !i || rows[i - 1].total <= x.total), me: rows.findIndex((x) => x.me),
      ids: order === rows.map((x) => (x.me ? "me" : x.id)).join(), driving, same: later === order, shown: document.querySelectorAll("#result .standings li.driving").length };
  });
  console.log("the rest driven to the finish in", Math.round(r.ms), "ms (with the world)");
  expect(r).toMatchObject({ all: true, sorted: true, me: 1, ids: true, driving: 4, same: true, shown: 0 });
});

test("another tab that finished the stage first keeps its result; the prize and a repair are stored with the points or not at all", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const out = {}, set = Storage.prototype.setItem, kept = () => JSON.parse(localStorage["rallyt-garage"]), id = cupRead().run.id;
    // the other tab wins this stage while you drive it
    const first = ["me", "rival4", "rival3", "rival2", "rival1", "rival0"], fin = finish;
    finish = () => { cupChange(id, (x) => { if (!x.done.length) x.done.push(first.slice()); }); fin(); };
    stage(3); showResult(); finish = fin;
    out.kept = cupRead().run.done.map((d) => d.join()).join("|") === first.join(); out.line = $("resultBody").textContent.includes("stage 1");
    toMenu();
    // full storage: neither the repair nor its price is stored; both are as soon as it can be
    cupChange(id, (x, g) => { x.dmg.f = 0.5; g.points = 400; });
    Storage.prototype.setItem = () => { throw new Error("full"); };
    cupRepair("front"); out.seen = [garage().points, cupRead().run.dmg.f]; out.old = [kept().points, kept().cup.run.dmg.f];
    Storage.prototype.setItem = set; saveGarage(); out.now = [kept().points, kept().cup.run.dmg.f];
    // a repair that waits to be stored does not repair the damage of a stage that another tab drove meanwhile
    cupChange(id, (x) => { x.dmg.f = 0.5; });
    Storage.prototype.setItem = () => { throw new Error("full"); }; cupRepair("front"); Storage.prototype.setItem = set;
    const other = kept(); other.cup.run.done.push(first); other.cup.run.dmg.f = 0.2; localStorage["rallyt-garage"] = JSON.stringify(other); saveGarage();
    out.late = [kept().points, kept().cup.run.dmg.f];
    // a tab of the release before writes the record without the championship
    const { points, cars } = kept(); localStorage["rallyt-garage"] = JSON.stringify({ points, cars });
    out.back = [cupRead().run.id === id, cupRead().run.done.length];
    // no older copy stands beside newer points at any moment, and it comes back when the points could not be stored
    const copy = localStorage["rallyt-cup"]; let during;
    Storage.prototype.setItem = function (k, v) { if (k === "rallyt-garage") { during = localStorage.getItem("rallyt-cup"); throw new Error("full"); } set.call(this, k, v); };
    earnPoints({ got: 0 }); changeGarage(() => {}); Storage.prototype.setItem = set; out.copy = [during, !!copy && localStorage["rallyt-cup"] === copy]; saveGarage();
    // the same for the prize
    cupChange(id, (x) => { while (x.done.length < 3) x.done.push(first.slice()); });
    Storage.prototype.setItem = () => { throw new Error("full"); };
    cupSettle(); out.unpaid = [kept().points, kept().cup.run.paid]; Storage.prototype.setItem = set; saveGarage(); cupSettle();
    out.paid = [kept().points, kept().cup.run.paid, kept().cup.best.winter];
    return out;
  });
  expect(r).toEqual({ kept: true, line: false, seen: [250, 0], old: [400, 0.5], now: [250, 0], late: [250, 0.2], back: [true, 2], copy: [null, true], unpaid: [250, false], paid: [1750, true, 1] });
});

test("the intro before the very first race still leads into the stage, and a page from before the championship still works", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => { localStorage.removeItem("rallyt-intro"); });
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await page.locator("#cupGo").click();
  await page.waitForFunction(() => mode === "intro", null, { timeout: 60000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => skipIntro());
  await page.waitForFunction(() => mode === "race", null, { timeout: 90000 });
  expect(await page.evaluate(() => [st.cup && st.cup.key, level, RIVALS.length])).toEqual(["winter", "torsby", 5]);
  expect(await page.evaluate(() => { toMenu(); closeCup(); $("cupPanel").remove(); showPanel("settings"); showPanel("choose"); return $("choose").hidden; })).toBe(false);
});

test("everyone gets a finish: a moose on the road does not hold up the end of a stage, nor does an opponent who never comes", async ({ page }) => {
  await seed(page);
  await page.locator("#cupBtn").click(); await page.locator('[data-cup="winter"]').click();
  await open(page);
  const r = await page.evaluate(() => {
    const out = {}, fin = finish, animals = life.animals, look = () => [st.cupRows.length, st.cupRows.every((x) => !x.driving && x.total >= 100), new Set(cupRead().run.done.at(-1)).size];
    finish = () => { // a herd right across the road, further on
      const i = 400, s = S[i]; life.animals = [-4, -2, 0, 2, 4].map((d) => ({ cross: true, roadS: S, roadI: i, o: { x: s.x + s.nx * d, z: s.z + s.nz * d } }));
      fin(); life.animals = animals; out.time = Math.max(...st.cupRows.map((x) => x.total));
    };
    stage(0); out.herd = look(); toMenu();
    const drive = stepRivals; finish = () => { stepRivals = () => {}; fin(); stepRivals = drive; };
    stage(0); out.stuck = look(); finish = fin; return out;
  });
  expect(r).toMatchObject({ herd: [6, true, 6], stuck: [6, true, 6] });
  expect(r.time).toBeLessThan(800);
});
