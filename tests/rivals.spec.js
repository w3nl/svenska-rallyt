// The opponents you race against on your own (js/rivals.js).
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, installFrameStepper, noErrors, settingsTo } = require("./helpers");

const on = (difficulty = "normal", rivalCount = 3) => ({ quality: "low", difficulty, rivalCount });
test.afterEach(async ({ page }) => { noErrors(page); });

test("they stand in front of you on the grid, wait for the start and drive off", async ({ page }) => {
  await seed(page, { settings: on("normal", 5) });
  const r = await page.evaluate(() => {
    startRace(true); run(60);
    const grid = RIVALS.map((r) => ({ v: r.v, ahead: r.i >= st.idx, road: Math.abs(r.d) < W / 2 }));
    const near = Math.min(...RIVALS.map((r) => Math.hypot(r.x - st.x, r.z - st.z)));
    run(8 * 60);
    return { grid, near, cars: new Set(RIVALS.map((r) => r.def.name)).size, own: RIVALS.some((r) => r.def === CARS[carI]), speeds: RIVALS.map((r) => r.v) };
  });
  expect(r.grid.length).toBe(5);
  for (const g of r.grid) expect(g).toEqual({ v: 0, ahead: true, road: true });
  expect(r.near).toBeGreaterThan(4); // nobody stands in your car
  expect(r.cars).toBe(5); expect(r.own).toBe(false);
  for (const v of r.speeds) expect(v).toBeGreaterThan(8);
});

test("your place counts them, and everyone's time is in the result", async ({ page }) => {
  await seed(page, { settings: on() });
  const r = await page.evaluate(() => {
    setLevel("bohuslan", true); startRace(true); run(12 * 60); render(1, 1 / 60);
    const last = $("pos").textContent, shown = !$("posBox").hidden;
    const road = rivalRoad(); // one of them is brought to the finish before you, one after you, and one still drives
    RIVALS[0].s = road.len[T.fin] - 30; RIVALS[1].s = road.len[T.fin] - 400; RIVALS[2].s = road.len[T.fin] - 2500;
    st.half = true; run(5 * 60); const first = RIVALS[0].done, toast = $("toast").textContent, name = RIVALS[0].name;
    place(T.fin - 2); st.half = true; st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; run(60);
    const title = $("resultTitle").textContent, rows = document.querySelectorAll("#result .standings li").length, me = resultRows().findIndex((x) => x.me);
    const driving = document.querySelectorAll("#result .standings li.driving").length;
    run(40 * 60); showResult();
    return { last, shown, first, toast: toast.includes(name), title, rows, me, driving, later: document.querySelectorAll("#result .standings li.driving").length, order: resultRows().map((x) => x.total) };
  });
  expect(r).toMatchObject({ last: "4 / 4", shown: true, first: true, toast: true, title: "🥈 Place 2 of 4", rows: 4, me: 1, driving: 2 });
  expect(r.later).toBeLessThan(2); // they drive on to their own finish while you read the result
  expect(r.order).toEqual([...r.order].sort((a, b) => a - b));
});

test("a bump shares the momentum: you lose speed, they are pushed on, and nobody ends up in the other", async ({ page }) => {
  await seed(page, { settings: on("easy", 1) });
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const q = RIVALS[0], road = rivalRoad(); q.wait = 1e9; q.v = 0; q.d = 0;
    place(60); q.i = 64; q.s = road.len[64]; q.spin = q.yaw = 0; rivalAt(q); q.px = q.x; q.pz = q.z;
    const gap0 = Math.hypot(q.x - st.x, q.z - st.z);
    st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20;
    let hit = 0, before = 0, after = 0, pushed = 0;
    run(60, () => { const v = Math.hypot(st.vx, st.vz); if (!hit && q.v > 1) { hit = 1; after = v; pushed = q.v; } if (!hit) before = v; });
    const a = carBody(C), b = carBody(q.def), ct = contactBox(st.x, st.z, st.h, a.a, a.b, q.x, q.z, q.h, b.a, b.b);
    return { gap0, hit, before, after, pushed, mass: [a.m, b.m], deep: ct ? ct.depth : 0, dmg: carHealth() };
  });
  expect(r.hit).toBe(1);
  expect(r.after).toBeLessThan(r.before - 5);
  expect(r.pushed).toBeGreaterThan(5);
  expect(r.mass[0] * r.after + r.mass[1] * r.pushed).toBeCloseTo(r.mass[0] * r.before, -4); // kg·m/s, within some hundreds
  expect(r.deep).toBeLessThan(0.3);
  expect(r.dmg).toBeLessThan(1);
});

test("they drive round a car that stands still on the road, and round a moose", async ({ page }) => {
  await seed(page, { settings: on("normal", 3) });
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const road = rivalRoad(); place(150, 0); let near = 99, touched = 0;
    RIVALS.forEach((r, k) => { r.s = road.len[90 - k * 5]; r.d = 0; r.v = 18; });
    for (let n = 0; n < 60 * 24; n++) { // (one race in forty a careful driver waits behind the others, and is past in some 20 s)
      run(1); touched = Math.max(touched, Math.hypot(st.vx, st.vz)); }
    const past = RIVALS.map((r) => r.i > 155);
    // a moose in the middle of the road further on
    const a = life.animals.find((x) => x.cross), m = roadUsers().length;
    return { past, touched, crossers: !!a, m };
  });
  expect(r.past).toEqual([true, true, true]);
  expect(r.touched).toBeLessThan(0.5); // nobody hit the parked car
  const moose = await page.evaluate(() => {
    const a = life.animals.find((x) => x.cross); if (!a) return null;
    const road = rivalRoad(), p = a.plan[1]; a.o.x = p.x0; a.o.z = p.z0; const users = roadUsers(), u = users[users.length - 1];
    const s = S[a.roadI], r = RIVALS[0]; r.s = u.s - 60; r.i = roadIndex(road, r.s); r.d = u.d; r.v = 20; r.done = false; let near = 99;
    for (let n = 0; n < 60 * 12; n++) { a.o.x = p.x0; a.o.z = p.z0; stepRivals(1 / 60); near = Math.min(near, Math.hypot(r.x - a.o.x, r.z - a.o.z)); }
    return { near, past: roadGap(u.s, r.s, road.lap) };
  });
  if (moose) { expect(moose.near).toBeGreaterThan(1.6); expect(moose.past).toBeGreaterThan(10); }
});

test("they never run into a parked car and never stay behind it, however they come up to it", async ({ page }) => {
  await seed(page, { settings: on("normal", 3) });
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; const rnd = Math.random, out = []; dropRivalsAhead(); // (picked in the menu with other random numbers)
    CARS.length = CARS.findIndex((c) => c.name === "Hermelin") + 1; // the cars of then: every car more shifts the random numbers, and these seeds would be other races
    for (const seed of [4, 11, 74, 101, 202, 208]) { // these went wrong once: crossing over right behind it, and standing too close to steer out
      let a = seed * 7919 + 1; Math.random = () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296; for (let i = 0; i < 5; i++) Math.random();
      startRace(true); run(60 * 5); const road = rivalRoad(); place(150, 0); let hit = 0;
      RIVALS.forEach((q, k) => { q.s = road.len[90 - k * 5]; q.d = 0; q.v = 18; });
      run(60 * 18, () => { hit = Math.max(hit, Math.hypot(st.vx, st.vz)); });
      out.push([seed, hit < 0.5, RIVALS.every((q) => q.i > 155)]); toMenu();
    }
    // one that stands right behind it backs up and drives round
    startRace(true); run(60 * 5); const road = rivalRoad(); place(150, 0); RIVALS.forEach((q, k) => { q.s = road.len[500 + k * 40]; }); const q = RIVALS[0]; q.s = road.len[150] - 5.8; q.d = 0; q.v = 0; let hit = 0, back = 0;
    run(60 * 12, () => { hit = Math.max(hit, Math.hypot(st.vx, st.vz)); back = Math.min(back, q.v); });
    const alone = [hit < 0.5, back < -1, q.i > 155]; toMenu();
    // it does not back up into a car that stands across the road behind it, its middle well beside it
    startRace(true); run(60 * 5); place(150, 0); const b = RIVALS[0], c = RIVALS[1], users = roadUsers(); RIVALS.forEach((o, k) => { o.s = road.len[500 + k * 40]; });
    const wide = { ...users[0], d: 2.2, side: C.len / 2 + 1.25 }, tail = (d) => { b.s = road.len[150]; b.d = 0; b.v = 0; b.rev = 1.6; c.s = b.s + 5.2; c.d = 0; c.v = 0; let v = 0; for (let i = 0; i < 40; i++) { driveRival(b, [{ ...wide, s: road.len[150] - 5.5, d, v: 0 }], road, T.len, 1 / 60); v = Math.min(v, b.v); } return v; };
    const across = [tail(2.2) > -0.1, tail(6) < -1];
    Math.random = rnd; return { out, alone, across };
  });
  expect(r).toEqual({ out: [4, 11, 74, 101, 202, 208].map((s) => [s, true, true]), alone: [true, true, true], across: [true, true] });
});

for (const [level, secs] of [["smaland", 60], ["torsby", 60], ["bohuslan", 60], ["stockholm", 60]])
  test("they stay on the road and get on, on " + level, async ({ page }) => {
    await seed(page, { settings: on("hard", 7) });
    const r = await page.evaluate(([level, secs]) => {
      setLevel(level, true); startRace(true);
      let wide = 0, slow = 0, stuck = 0, bad = 0;
      run(secs * 60, (n) => {
        for (const r of RIVALS) {
          wide = Math.max(wide, Math.abs(r.d)); if (![r.x, r.y, r.z, r.h, r.v].every(Number.isFinite)) bad++;
          if (n > 1200 && r.v < 1) stuck++;
        }
        if (n > 300) for (let a = 0; a < RIVALS.length; a++) for (let b = a + 1; b < RIVALS.length; b++) {
          const p = RIVALS[a], q = RIVALS[b]; if (contactBox(p.x, p.z, p.h, 1.8, 0.7, q.x, q.z, q.h, 1.8, 0.7)) slow++;
        }
      });
      return { wide, stuck, bad, inside: slow / (secs * 60), far: Math.min(...RIVALS.map((r) => (r.lap - 1) * rivalRoad().lap + r.s)) };
    }, [level, secs]);
    expect(r.bad).toBe(0); expect(r.stuck).toBe(0);
    expect(r.wide).toBeLessThan(6.6);
    expect(r.inside).toBeLessThan(0.05); // two of them hardly ever overlap
    expect(r.far).toBeGreaterThan(600);
  });

test("over a jump they fly, and come down again", async ({ page }) => {
  await seed(page, { settings: on("hard", 1) });
  const r = await page.evaluate(() => {
    setLevel("torsby", true); startRace(true); run(6 * 60);
    const q = RIVALS[0], at = Math.round(T.jumps[0] * M), road = rivalRoad(); q.s = road.len[at] - 60; q.i = roadIndex(road, q.s); q.v = 32; q.y = null; rivalAt(q); q.gy = null; q.vy = 0;
    let high = 0; run(5 * 60, () => { high = Math.max(high, q.y - heightAt(q.x, q.z, q.i)); });
    return { high, now: q.y - heightAt(q.x, q.z, q.i) };
  });
  expect(r.high).toBeGreaterThan(0.3); expect(r.now).toBeLessThan(0.05);
});

test("harder ones are faster", async ({ page }) => {
  await seed(page, { settings: on("easy", 3) });
  const far = await page.evaluate(() => Object.keys(DIFFICULTY).map((how) => {
    SETTINGS.difficulty = how; startRace(true); run(45 * 60);
    const m = RIVALS.reduce((a, r) => a + r.s + (r.lap - 1) * rivalRoad().lap, 0) / RIVALS.length; toMenu(); return m;
  }));
  expect(far[1]).toBeGreaterThan(far[0] * 1.05); expect(far[2]).toBeGreaterThan(far[1] * 1.05);
});

test("they stand still while paused, and are gone in the menu", async ({ page }) => {
  await seed(page, { settings: on() });
  await startAndGo(page);
  const r = await page.evaluate(() => {
    run(180); pause(); const a = RIVALS.map((r) => r.s); run(120); const b = RIVALS.map((r) => r.s); resume(); toMenu();
    return { same: a.join() === b.join(), left: RIVALS.length };
  });
  expect(r).toEqual({ same: true, left: 0 });
});

test("the menu button and the settings choose the difficulty and how many, and none means alone", async ({ page }) => {
  await seed(page);
  const btn = page.locator("#diffBtn");
  await expect(btn).toHaveText("🏁 Normal · no opponents");
  await btn.click(); await expect(btn).toHaveText("🏁 Hard · no opponents");
  expect(await page.evaluate(() => { startRace(true); render(1, 1 / 60); const r = [RIVALS.length, $("posBox").hidden, gridSlot(0, 1).i === st.idx]; toMenu(); return r; })).toEqual([0, true, true]);
  await page.click("#settingsBtn"); await settingsTo(page, "race"); await page.click('#setRivalCount [data-rn="7"]'); await page.click('#setDiff [data-diff="easy"]');
  await expect(page.locator('#setDiff [data-diff="easy"]')).toBeFocused();
  await page.click("#settingsBack"); await expect(btn).toHaveText("🏁 Easy · 7 opponents");
  expect(await page.evaluate(() => { startRace(true); return RIVALS.length; })).toBe(7);
});

test("the difficulty also decides how fast your car breaks, and what that costs", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => Object.keys(DIFFICULTY).map((how) => {
    SETTINGS.difficulty = how; startRace(true); run(4 * 60);
    damage(18, 1, { px: st.x + Math.sin(st.h) * 2, pz: st.z + Math.cos(st.h) * 2, nx: -Math.sin(st.h), nz: -Math.cos(st.h) }, carBody(C));
    const hurt = st.dmg.f; st.dmg.f = 0.8; place(20); run(5 * 60, () => { input.gas = 1; }); input.gas = 0;
    const v = st.vf; toMenu(); return { hurt, v };
  }));
  const [easy, normal, hard] = r;
  expect(easy.hurt).toBeCloseTo(normal.hurt * 0.4, 5); expect(hard.hurt).toBeCloseTo(normal.hurt * 1.5, 5);
  expect(easy.v).toBeGreaterThan(normal.v * 1.1); expect(hard.v).toBeLessThan(normal.v);
});

test("in a room the others are people: no opponents, and the same damage for all", async ({ page }) => {
  await seed(page, { settings: on("easy") });
  const r = await page.evaluate(() => { const net = NET.room; NET.room = {}; const out = [rivalTotal(), hardness() === DIFFICULTY.normal]; NET.room = net; return out; });
  expect(r).toEqual([0, true]);
});

test("they are drawn, with their names and on the map", async ({ page }) => {
  await seed(page, { settings: on("normal", 3) });
  await startAndGo(page);
  await page.evaluate(installFrameStepper);
  const r = await page.evaluate(() => {
    run(240); frames(3);
    return RIVALS.map((r) => ({ d: Math.hypot(r.mesh.group.position.x - r.x, r.mesh.group.position.z - r.z), seen: r.mesh.group.visible, turns: r.mesh.wheels[2].children[0].rotation.x > 0 }));
  });
  for (const x of r) { expect(x.d).toBeLessThan(0.01); expect(x.seen).toBe(true); expect(x.turns).toBe(true); }
  expect(await page.evaluate(() => mapView.dots.split(",").length / 4)).toBe(4);
});

test("a push over the line counts as driving over it: the finish of a stage, a lap, and back again", async ({ page }) => {
  await seed(page, { settings: on() });
  const r = await page.evaluate(() => {
    const push = (r, m) => { const s = S[r.i]; bumpRival(r, 0, 0, s.tx * m, s.tz * m, 0); };
    startRace(true); run(5 * 60);
    const L = rivalRoad().lap, [a, b] = RIVALS;
    a.s = L - 0.5; rivalAt(a); push(a, 1); const lap = [a.lap, a.laps.length, a.s < 5];
    b.s = 0.5; rivalAt(b); push(b, -1); const back = b.lap; push(b, 1); const again = b.lap; // back over the line and on: no lap for free
    b.s = L - 0.5; rivalAt(b); push(b, 1); const real = b.lap;
    setLevel("bohuslan", true); startRace(true); run(5 * 60);
    const c = RIVALS[0]; c.s = rivalRoad().len[T.fin] - 0.5; rivalAt(c); push(c, 1);
    return { lap, back, again, real, done: c.done, total: c.total > 0, rows: rivalRows().length };
  });
  expect(r).toEqual({ lap: [2, 1, true], back: 1, again: 1, real: 2, done: true, total: true, rows: 1 });
});

test("two who finish in the same moment each get their own place in the message", async ({ page }) => {
  await seed(page, { settings: on() });
  const r = await page.evaluate(() => {
    setLang("en"); setLevel("bohuslan", true); startRace(true); run(5 * 60);
    const end = rivalRoad().len[T.fin], said = [];
    for (const r of RIVALS.slice(0, 2)) { r.s = end + 0.1; rivalCross(r, end - 0.1); said.push($("toast").textContent); }
    return { said, same: RIVALS[0].total === RIVALS[1].total, want: [0, 1].map((k) => t("doneToast", { name: RIVALS[k].name, n: k + 1, time: fmt(RIVALS[k].total) })) };
  });
  expect(r.same).toBe(true); expect(r.said).toEqual(r.want);
});

test("another difficulty in a paused race goes for the opponents and for your own damage at once", async ({ page }) => {
  await seed(page, { settings: on("hard") });
  const r = await page.evaluate(() => {
    startRace(true); run(5 * 60); pause(); openSettings("pauseCard");
    const look = () => ({ pull: RIVALS[0].pull / RIVALS[0].edge / RIVALS[0].char.pull, slip: RIVALS[0].slip / RIVALS[0].char.slip, top: Math.max(...RIVALS[0].vb), hurt: hardness().hurt });
    const hard = look(); document.querySelector('#setDiff [data-diff="easy"]').click(); return { hard, easy: look(), D: DIFFICULTY };
  });
  for (const k of ["hard", "easy"]) { expect(r[k].pull).toBeCloseTo(r.D[k].pull, 5); expect(r[k].slip).toBeCloseTo(r.D[k].slip, 5); expect(r[k].hurt).toBe(r.D[k].hurt); }
});

test("what you bought in the garage is your advantage: the opponents do not get faster with you", async ({ page }) => {
  await seed(page, { settings: on() });
  const r = await page.evaluate(() => {
    startRace(true); const look = () => RIVALS.map((r) => { r.edge = 1; rivalSkill(r); return [r.eng.a, r.eng.b, r.grip]; });
    const before = look(), mine = C, own = RIVALS.some((r) => r.def === CARS[carI]);
    C = { ...C, kmh: C.kmh + 60, t100: C.t100 / 2, grip: C.grip * 2 }; const after = look(); C = mine; return { before, after, own };
  });
  expect(r.after).toEqual(r.before); expect(r.own).toBe(false);
});

test("Göteborg and Trollhättan have as many cars in every race, whatever you drive", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const bad = [], fair = (what, names) => {
      const n = (k) => names.filter((c) => townOf(c) === k).length, g = n("goteborg"), o = n("trollhattan"), odd = names.length % 2 || !townOf(names[0]); // your own car may be from neither town
      if (Math.abs(g - o) > (odd ? 1 : 0) || names.length - g - o > (odd ? 1 : 0) || new Set(names).size < names.length) bad.push([what, ...names].join(" "));
    };
    for (let i = 0; i < STOCK_CARS; i++) for (const n of [1, 3, 5, 7]) for (const tow of [false, true]) {
      const foes = pickRivals(n, i, tow).map((f) => f.def.name); if (foes.length !== n) bad.push(CARS[i].name + " " + foes.length);
      fair(tow ? "caravan" : "race", [CARS[i].name, ...foes]);
    }
    for (const town of Object.keys(DUEL)) { // the neighbours' rally, on every stage
      cupBegin("duel", town); const run = cupRead().run;
      for (let k = 0; k < run.stages.length; k++) { run.done = Array(k).fill(cupIds()); fair("duel " + k, [cupCar(run), ...cupFoes(run).map((f) => f.car)]); }
    }
    // a room where three of the four drive for the same town: the ones that fill it up make it even
    const [a, b, c] = CARS.map((x, i) => i).filter((i) => townOf(CARS[i].name) === "goteborg"), d = CARS.findIndex((x) => townOf(x.name) === "trollhattan");
    const field = [a, b, c, d].map((i) => CARS[i]); fair("room", [...field, ...pickRivals(4, b, false, field).map((f) => f.def)].map((x) => x.name));
    return bad;
  });
  expect(r).toEqual([]);
});

test("every driver has a character of their own, always the same, and a race gets as many kinds as it can", async ({ page }) => {
  await seed(page, { settings: on("normal", 7) });
  const r = await page.evaluate(() => {
    const kinds = []; for (let k = 0; k < 20; k++) kinds.push(new Set(pickRivals(4).map((f) => DRIVERS[f.name])).size);
    startRace(true); run(5 * 60);
    const same = RIVALS.every((q) => q.char === CHARACTERS[DRIVERS[q.name]]), all = RIVAL_NAMES.every((n) => CHARACTERS[DRIVERS[n]]);
    // the stubborn one shuts the door on who comes up behind, the tidy one keeps its line
    const road = rivalRoad(), q = RIVALS[0], guard = (kind) => {
      q.char = CHARACTERS[kind]; q.lane = 0; q.s = road.len[60]; q.i = 60; q.d = 0; q.vd = 0; q.v = 20; q.skid = 0;
      for (let k = 0; k < 90; k++) driveRival(q, [{ s: q.s - 11, d: 3, v: 21, side: 2.15 }], { ...road, kap: new Float64Array(road.n) }, road.lap, 1 / 60);
      return q.d;
    };
    RIVALS.length = 1; const doors = [guard("stubborn"), guard("tidy")];
    // the quick one is off first
    const off = (kind) => { q.char = CHARACTERS[kind]; q.off = RIVAL_OFF; q.v = 0; q.s = road.len[60]; for (let k = 0; k < 120; k++) driveRival(q, [], road, road.lap, 1 / 60); return q.v; };
    // everyone once, and the name whole on the number plate
    const names = [RIVAL_NAMES.length === new Set(RIVAL_NAMES).size, Object.keys(DRIVERS).length === RIVAL_NAMES.length, RIVAL_NAMES.every((n) => plateText(n) === n.toUpperCase())];
    return { names, kinds, same, all, doors, quick: off("quick") / off("tidy"), line: ["nl", "en", "sv"].map((l) => { setLang(l); return driverLine("Astrid"); }) };
  });
  for (const n of r.kinds) expect(n).toBe(4);
  expect(r.names).toEqual([true, true, true]); expect(r.same).toBe(true); expect(r.all).toBe(true);
  expect(r.doors[0]).toBeGreaterThan(1); expect(Math.abs(r.doors[1])).toBeLessThan(0.3);
  expect(r.quick).toBeGreaterThan(1.1);
  expect(r.line).toEqual(["🔥 waaghals", "🔥 daredevil", "🔥 våghals"]);
});

test("a hit bends them where you hit them, only to look at, and the next race has whole cars", async ({ page }) => {
  await seed(page, { settings: on("normal", 1) });
  await startAndGo(page);
  await page.evaluate(installFrameStepper);
  const r = await page.evaluate(() => {
    const q = RIVALS[0], road = rivalRoad(); q.wait = 1e9; q.v = 0; q.d = 0; const eng = JSON.stringify(q.eng);
    place(60); q.i = 64; q.s = road.len[64]; q.spin = q.yaw = 0; rivalAt(q);
    const shape = () => q.mesh.shell.map((m) => Array.from(m.geometry.attributes.position.array)), was = shape();
    st.vx = Math.sin(st.h) * 25; st.vz = Math.cos(st.h) * 25; run(60); frames(2);
    const is = shape(); let deep = 0; is.forEach((a, k) => a.forEach((v, i) => { deep = Math.max(deep, Math.abs(v - was[k][i])); }));
    const dmg = { ...q.dmg }, same = JSON.stringify(q.eng) === eng; toMenu(); startRace(true);
    return { dmg, deep, same, next: RIVALS[0].dmg, own: st.dmg.f };
  });
  expect(r.dmg.r).toBeGreaterThan(0.05); expect(r.dmg.f).toBe(0); // from behind
  expect(r.deep).toBeGreaterThan(0.02); expect(r.same).toBe(true);
  expect(r.next).toEqual({ f: 0, r: 0, l: 0, rt: 0, glass: 0, tyre: [0, 0, 0, 0] });
});

test("a sturdy car bends less from the same hit, as an opponent too", async ({ page }) => {
  await seed(page, { settings: on("normal", 1) });
  await startAndGo(page);
  const r = await page.evaluate(() => [1, 0.65].map((soft) => {
    const q = RIVALS[0], road = rivalRoad(); q.def = { ...q.def, soft }; q.dmg = newDamage(); q.wait = 1e9; q.v = q.vd = 0; q.d = 0;
    place(60); q.i = 64; q.s = road.len[64]; q.spin = q.yaw = 0; rivalAt(q);
    st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; run(20); return q.dmg.r;
  }));
  expect(r[0]).toBeGreaterThan(0.05); expect(r[1] / r[0]).toBeCloseTo(0.65, 1);
});

test("you hear the engines of the nearest two, each from its own side, and nothing in the menu", async ({ page }) => {
  await seed(page, { settings: on("normal", 3) });
  await startAndGo(page);
  const r = await page.evaluate(() => {
    unlockAudio(); render(1, 1 / 60);
    const m = camera.matrixWorld.elements, put = (q, right, ahead) => { q.x = st.x + m[0] * right - m[8] * ahead; q.z = st.z + m[2] * right - m[10] * ahead; q.y = st.y; q.v = 25; };
    const [a, b, c] = RIVALS; put(a, 3, 0); put(b, -8, 0); put(c, 30, 0);
    const near = nearEngines(true).map((x) => [x.id, Math.sign(x.pan), x.level]), loud = CV.map((v) => v.level);
    // coming towards you it sounds higher than going away
    a.h = Math.atan2(st.x - a.x, st.z - a.z); const to = nearEngines(true)[0].shift; a.h += Math.PI; const from = nearEngines(true)[0].shift;
    // who stays near keeps its voice
    const kept = nearCars.slice(); put(b, -2, 0); nearEngines(true); const again = nearCars.slice();
    put(a, 200, 0); put(b, 200, 0); put(c, 200, 0); nearEngines(true); const far = CV.map((v) => v.level);
    toMenu(); render(1, 1 / 60); return { near, loud, to, from, kept, again, far, menu: CV.map((v) => v.level) };
  });
  expect(r.near.map((x) => x.slice(0, 2))).toEqual([["rival0", 1], ["rival1", -1]]);
  expect(r.near[0][2]).toBeGreaterThan(r.near[1][2]); expect(Math.min(...r.loud)).toBeGreaterThan(0);
  expect(r.to).toBeGreaterThan(1.02); expect(r.from).toBeLessThan(0.99);
  expect(r.again).toEqual(r.kept); expect(r.far).toEqual([0, 0]); expect(r.menu).toEqual([0, 0]);
});
