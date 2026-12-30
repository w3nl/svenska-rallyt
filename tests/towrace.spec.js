// The caravan race (js/towrace.js): a championship in which everyone pulls a caravan.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, inMenu } = require("./helpers");

test.afterEach(async ({ page }) => noErrors(page));

async function open(page, lang = "en") {
  await seed(page, { lang });
  await page.evaluate(() => { localStorage.setItem("rallyt-car", "Älg"); localStorage.setItem("rallyt-level", "smaland"); });
  await page.reload(); await inMenu(page);
  await page.evaluate(() => {
    wildCrossing = false; pollInput = () => {};
    // the next stage of the caravan race, on this level, its clock running
    window.race = (key) => { if (!cupRead().run) cupBegin("caravan"); const r = cupRead().run; level = key || r.stages[r.done.length]; ensureWorld(); cupNext = r; beginRace(level, ["me"], ""); countdown = 0; st.running = true; };
  });
}

test("everyone gets a caravan, you too without buying one, painted with the car's number and clear of each other on the grid; afterwards it is gone", async ({ page }) => {
  await open(page);
  await page.locator("#cupBtn").click();
  await expect(page.locator('#cupPanel .part', { hasText: "Caravan Race" })).toContainText("Everyone pulls a caravan");
  await page.locator('[data-cup="caravan"]').click();
  await expect(page.locator("#cupGo")).toHaveText("Stage 1: Småland");
  const r = await page.evaluate(() => {
    race(); const boxes = [], box = (h, x, z, len, wid) => boxes.push([x, z, h, len / 2, wid / 2]);
    const van = (v) => { const to = v.V.bar + v.V.len / 2; box(v.h, v.hx - Math.sin(v.h) * to, v.hz - Math.cos(v.h) * to, v.V.len, v.V.wid); };
    box(st.h, st.x, st.z, C.len, C.wid); van(rig); for (const q of RIVALS) { box(q.h, q.x, q.z, q.def.len, q.def.wid); van(q.van); }
    let hit = 0; for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) { const p = boxes[a], q = boxes[b]; if (contactBox(...p, ...q)) hit++; }
    const race1 = { mine: towing(), bar: !!C.tow, vans: RIVALS.map((q) => !!q.van && !q.van.off), hit, laps: raceLaps(), bought: !!partsOf(CARS[carI]).caravan, colours: new Set([towPaint(C).col, ...RIVALS.map((q, k) => towPaint(q.def, k).col)]).size };
    toMenu(); return { race1, after: { rig: !!rig, tow: !!C.tow, vans: scene.children.filter((o) => o.name === "caravan").length } };
  });
  expect(r.race1).toEqual({ mine: true, bar: true, vans: [true, true, true, true, true], hit: 0, laps: 2, bought: false, colours: 6 });
  expect(r.after).toEqual({ rig: false, tow: false, vans: 0 });
});

test("a hard knock turns an opponent's caravan over: it lies on the road, its car goes on light, and the next race has it whole", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    race(); run(300); const q = RIVALS[0], v = q.van, c = Math.cos(v.h), s = Math.sin(v.h), before = q.def.kmh, soft = v.roll;
    pushVan(q, c, -s, v.m * 1, v.x, v.z, 0); run(90); const gentle = !v.off;
    for (let i = 0; i < 6 && !v.off; i++) { pushVan(q, c, -s, v.m * 9, v.x, v.z, 0); run(20); }
    run(120); const over = { off: v.off, side: Math.abs(v.roll) > 1.5, solid: obstacles.includes(v.o), faster: q.def.kmh > before };
    st.running = false; race(); return { soft, gentle, over, again: RIVALS.every((o) => o.van && !o.van.off), left: obstacles.filter((o) => o.kind === "caravan").length };
  });
  expect(r).toEqual({ soft: 0, gentle: true, over: { off: true, side: true, solid: true, faster: true }, again: true, left: 0 });
});

test("your car and an opponent's caravan are solid to each other", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    race(); RIVALS.forEach((q) => { q.wait = 1e9; }); const v = RIVALS[4].van, to = v.V.bar + v.V.len / 2, m = [v.hx - Math.sin(v.h) * to, v.hz - Math.cos(v.h) * to], f = [Math.sin(st.h), Math.cos(st.h)];
    st.x = m[0] - f[0] * 14; st.z = m[1] - f[1] * 14; straightCaravan(); st.vx = f[0] * 14; st.vz = f[1] * 14; run(80);
    const body = carBody(C), ct = contactBox(st.x, st.z, st.h, body.a, body.b, v.hx - Math.sin(v.h) * to, v.hz - Math.cos(v.h) * to, v.h, v.V.len / 2, v.V.wid / 2);
    return { speed: Math.hypot(st.vx, st.vz), dent: carHealth(), deep: ct ? ct.depth : 0, moved: Math.abs(RIVALS[4].v) };
  });
  expect(r.speed).toBeLessThan(8); expect(r.dent).toBeLessThan(1); expect(r.deep).toBeLessThan(0.1); expect(r.moved).toBeGreaterThan(0.01);
});

for (const key of ["smaland", "granna", "gotland", "dalarna"]) test(`they bring their caravans round ${key} and past a wreck on the road, and nobody gets stuck`, async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const r = await page.evaluate((key) => {
    race(key); st.running = true; place(gridBack(M - 5, 4)); st.finished = true; // you stand out of the way
    run(1500); const q = RIVALS[0]; q.van.roll = 0.9; q.van.rollV = 2; run(30); const wreck = q.van.off; let still = 0, worst = 0;
    for (let i = 0; i < 120; i++) { run(60); still = RIVALS.some((o) => !o.done && Math.abs(o.v) < 0.5) ? still + 1 : 0; worst = Math.max(worst, still); }
    return { wreck, worst, on: RIVALS.filter((o) => !o.van.off).length };
  }, key);
  expect(r.wreck).toBe(true); expect(r.worst).toBeLessThan(25); expect(r.on).toBeGreaterThan(0);
});

test("without a caravan you finish behind everyone who still has one, on the screen and in the championship", async ({ page }) => {
  await open(page, "nl");
  const r = await page.evaluate(() => {
    race(); RIVALS.forEach((q, k) => Object.assign(q, { done: true, place: k, total: 200 + k, laps: [100, 100 + k], lost: k === 1 }));
    loseCaravan("over"); const hud = rivalsAhead(progress(1, 5, false)); st.laps = [50, 50]; finish();
    return { hud, order: cupRead().run.done[0], text: document.getElementById("result").textContent };
  });
  expect(r.hud).toBe(5); // (the fifth has lost its own, but is further on: then the road decides)
  expect(r.order).toEqual(["rival0", "rival2", "rival3", "rival4", "me", "rival1"]);
  expect(r.text).toContain("zonder caravan"); expect(r.text).toContain("5");
});

test("a good tow car is something else than a fast one: weight, torque low down and gears count", async ({ page }) => {
  await open(page, "sv");
  const r = await page.evaluate(() => {
    const by = Object.fromEntries(CARS.map((c) => [c.name, { stars: towStars(c), fast: c.t100, tow: towDef(c).t100, sway: swaySpeed(towDef(c)) * 3.6 }]));
    const base = { ...CARS.find((c) => c.name === "Uggla") }, t = (o) => towDef({ ...base, ...o }), a = t({ kg: 1000 }), b = t({ kg: 1600 });
    const order = (k) => CARS.map((c) => c.name).sort((x, y) => by[x][k] - by[y][k]), f = order("fast"), w = order("tow");
    openCup(); return { by, moved: f.filter((n, i) => Math.abs(w.indexOf(n) - i) > 2).length, engines: Object.keys(ENGINES).filter((k) => TOW_TORQUE[k] == null), turbo: t({ engine: "i4t" }).t100 < t({ engine: "i4" }).t100, heavy: swaySpeed(b) > swaySpeed(a) && b.brake > a.brake, gears: t({ gears: [1, 1, 1, 1, 1, 1] }).t100 < t({ gears: [1, 1, 1] }).t100, says: document.getElementById("cupPanel").textContent };
  });
  expect(r.engines).toEqual([]); expect(r).toMatchObject({ turbo: true, heavy: true, gears: true }); expect(r.moved).toBeGreaterThan(3);
  const stars = Object.values(r.by).map((c) => c.stars); expect(Math.min(...stars)).toBe(1); expect(Math.max(...stars)).toBe(5);
  for (const n in r.by) expect(r.by[n].sway, n).toBeGreaterThan(88);
  expect(r.says).toContain("Älg som dragbil: ★");
});
