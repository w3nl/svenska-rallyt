// Points for a race and the garage (js/garage.js): what a race earns, buying parts and paint, what they do on the road,
// that every car is free, that a room is fair, and that broken or full storage never stops the game
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors, startAndGo } = require("./helpers");

const rich = (points, cars = {}) => ({ garage: JSON.stringify({ points, cars }) });
async function open(page, storage = {}) {
  await seed(page);
  if (Object.keys(storage).length) { // on top of the clean start
    await page.evaluate((s) => { for (const k in s) localStorage.setItem("rallyt-" + k, s[k]); }, storage).catch(() => {});
    await page.addInitScript((s) => { if (!sessionStorage.garageSeeded) { for (const k in s) localStorage.setItem("rallyt-" + k, s[k]); sessionStorage.garageSeeded = "1"; } }, storage);
    await page.reload();
  }
  await inMenu(page);
}
test.afterEach(({ page }) => noErrors(page));

test("points: distance times average speed, less for damage, never below zero", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => ({ clean: racePoints(9, 405, 1), bent: racePoints(9, 405, 0.7), wreck: racePoints(0.5, 300, 0), odd: racePoints(5, 0, 1) }));
  expect(r.clean).toMatchObject({ got: 720, penalty: 0 });
  expect(r.bent).toMatchObject({ dmg: 30, penalty: 150, got: 570 });
  expect(r.wreck.got).toBe(0);
  expect(r.odd.got).toBe(1500);
});

test("points: more for every opponent you beat, and most on hard", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => [[0, "normal"], [3, "easy"], [3, "normal"], [3, "hard"], [0, "hard"]].map(([n, d]) => racePoints(9, 405, 1, n, d).got));
  expect(r).toEqual([720, 806, 893, 1159, 900]);
});

test("the race pays for your place and for the easiest difficulty it was driven on, and says so", async ({ page }) => {
  await open(page);
  const race = (diff, later, early) => page.evaluate(([diff, later, early]) => {
    SETTINGS.difficulty = diff; SETTINGS.rivalCount = 3;
    beginRace(level, ["me"], ""); run(2);
    if (early) { SETTINGS.difficulty = early; run(2); } // still in the countdown
    countdown = 0; st.running = true; run(2);
    if (later) { SETTINGS.difficulty = later; run(2); }
    Object.assign(RIVALS[0], { done: true, total: 200, laps: [60, 70, 70] }); // one was faster, two still drive
    st.laps = [100, 100, 100]; st.best = 100; finish();
    const p = st.points, lines = document.querySelector("#result .points").textContent;
    toMenu(); return { ...p, lines };
  }, [diff, later, early]);
  const hard = await race("hard");
  expect(hard).toMatchObject({ beaten: 2, diff: "hard", place: Math.round(hard.speed * 0.24), extra: Math.round(hard.speed * 0.25) });
  expect(hard.got).toBe(hard.speed + hard.place + hard.extra - hard.penalty);
  expect(hard.lines).toContain("2 opponents"); expect(hard.lines).toContain("on hard");
  expect(await race("easy", "hard")).toMatchObject({ diff: "easy", extra: 0 });
  expect(await race("hard", "easy")).toMatchObject({ diff: "easy", extra: 0 });
  expect((await race("easy", "", "hard")).diff).toBe("hard"); // changed before Go: all of it was driven on hard
});

test("a finished race pays, with the damage read before the car is built again, and the result says so", async ({ page }) => {
  await open(page);
  await startAndGo(page);
  await page.evaluate(() => { st.dmg.f = 0.5; st.laps = [100, 100, 100]; st.best = 100; finish(); });
  const r = await page.evaluate(() => ({ p: st.points, stored: JSON.parse(localStorage["rallyt-garage"]).points, prize: st.prize, medal: st.medal.pts }));
  expect(r.prize).toBe(true);
  expect(r.p.dmg).toBe(30);
  expect(r.p.got).toBeGreaterThan(200);
  expect(r.stored).toBe(r.p.got + r.medal); // and what the first medal on this track is worth (js/medals.js)
  await expect(page.locator("#result .points")).toBeVisible();
  await page.reload(); await inMenu(page);
  expect(await page.evaluate(() => garage().points)).toBe(r.stored);
});

test("every car is free to race, with no points at all", async ({ page }) => {
  await open(page);
  const n = await page.evaluate(() => { let n = 0; for (let i = 0; i < CARS.length; i++) { setCar(i); if (carI === i && !$("go").disabled) n++; } return [n, CARS.length]; });
  expect(n[0]).toBe(n[1]);
});

test("buying in the garage: paid once per step, for this car only, kept after a reload", async ({ page }) => {
  await open(page, rich(4000));
  await page.locator("#garageBtn").click();
  await expect(page.locator("#garagePanel")).toBeVisible();
  const before = await page.evaluate(() => ({ kmh: C.kmh, t100: C.t100 }));
  const buy = page.locator('[data-buy="engine"]');
  await buy.click(); await buy.click();
  await expect(buy).toBeDisabled(); // the third step costs more than what is left
  const after = await page.evaluate(() => ({ kmh: C.kmh, t100: C.t100, points: garage().points, free: buyPart("engine") }));
  expect(after.points).toBe(500);
  expect(after.free).toBe(false);
  expect(after.kmh).toBeCloseTo(before.kmh * 1.05, 5);
  expect(after.t100).toBeLessThan(before.t100);
  await page.reload(); await inMenu(page);
  const later = await page.evaluate(() => { const own = partsOf(CARS[carI]).engine; setCar(carI + 1); return { own, other: partsOf(CARS[carI]).engine || 0, same: C.kmh === CARS[carI].kmh }; });
  expect(later).toEqual({ own: 2, other: 0, same: true });
});

test("a tuned car really is quicker, brakes and holds better, and breaks less", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const run1 = (parts) => {
      localStorage["rallyt-garage"] = JSON.stringify({ points: 0, cars: { [CARS[carI].name]: parts } });
      beginRace(level, ["me"], ""); countdown = 0; st.running = true;
      input.gas = 1; input.brake = 0; input.steer = 0; const v0 = pollInput; pollInput = () => {};
      run(150); const v = st.vf; input.gas = 0; input.brake = 1; const t0 = now; let n = 0; while (st.vf > 1 && n++ < 600) run(1);
      pollInput = v0; const body = carBody(C);
      const d = damage(12, 1, { px: st.x + Math.sin(st.h) * body.a, pz: st.z + Math.cos(st.h) * body.a, nx: -Math.sin(st.h), nz: -Math.cos(st.h) }, body);
      return { v, stop: n / v, d, grip: C.grip };
    };
    return { std: run1({}), tuned: run1({ engine: 3, brakes: 2, armour: 2, tyres: 3 }) };
  });
  expect(r.tuned.v).toBeGreaterThan(r.std.v * 1.08);
  expect(r.tuned.stop).toBeLessThan(r.std.stop * 0.9);
  expect(r.tuned.grip).toBeCloseTo(r.std.grip * 1.15, 5);
  expect(r.tuned.d).toBeCloseTo(r.std.d * 0.6, 5);
});

test("studded tyres only help in winter, a spoiler only at speed", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const def = CARS[0], p = cleanParts(def, { studs: 1, spoiler: 1 });
    return { summer: tunedCar(def, p, true, false).grip / def.grip, winter: tunedCar(def, p, true, true).grip / def.grip, wing: tunedCar(def, p, true, false).wing, off: tunedCar(def, { ...p, off: ["spoiler"] }, true, false).wing };
  });
  expect(r.summer).toBe(1); expect(r.winter).toBeCloseTo(1.15, 5);
  expect(r.wing).toBeGreaterThan(0); expect(r.off).toBeUndefined();
});

test("looks: every part and colour can be drawn on every car, and CARS itself never changes", async ({ page }) => {
  await open(page);
  const bad = await page.evaluate(() => {
    const was = JSON.stringify(CARS), bad = [];
    for (const def of CARS) {
      const all = {}; for (const id in UPGRADES) all[id] = 9;
      const p = cleanParts(def, { ...all, paints: [3], paint: 3 }), c = tunedCar(def, p, true, true), a = makeCar(def), b = makeCar(c);
      const box = new THREE.Box3().setFromObject(b.group); // nothing broken or floating far off
      if (c.col !== PAINTS[3] || !Number.isFinite(box.max.y) || box.max.y > 3 || box.min.z < -def.len) bad.push(def.name);
      for (const id in UPGRADES) if (UPGRADES[id].fits && !UPGRADES[id].fits(def) && p[id]) bad.push(def.name + " " + id);
      disposeTree(a.group); disposeTree(b.group);
    }
    if (JSON.stringify(CARS) !== was) bad.push("CARS changed");
    return bad;
  });
  expect(bad).toEqual([]);
});

test("paint and a spoiler: bought once, then switched for nothing", async ({ page }) => {
  await open(page, rich(2000));
  await page.locator("#garageBtn").click();
  await page.locator('[data-tab="paint"]').click(); await expect(page.locator('[data-tab="paint"]')).toBeFocused();
  await expect(page.locator("[data-buy]")).toHaveCount(0); // one thing at a time
  await page.locator('[data-paint="3"]').click();
  expect(await page.evaluate(() => [garage().points, C.col === PAINTS[3]])).toEqual([1700, true]);
  await page.locator('[data-paint="0"]').click(); await page.locator('[data-paint="3"]').click();
  await page.locator('[data-tab="look"]').click();
  await page.locator('[data-buy="spoiler"]').click();
  const sw = page.locator('[data-toggle="spoiler"]');
  await expect(sw).toHaveAttribute("aria-checked", "true"); await expect(sw).toBeFocused();
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => [garage().points, /wing/.test(C.extra)])).toEqual([500, false]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#choose")).toBeVisible(); await expect(page.locator("#garageBtn")).toBeFocused();
});

test("a roof box instead of the roof rack: only one of them on the roof, on every car it fits, clear of a spoiler", async ({ page }) => {
  await open(page, rich(2000));
  await page.evaluate(() => { setCar(CARS.findIndex((c) => c.name === "Säl")); });
  await page.locator("#garageBtn").click(); await page.locator('[data-tab="look"]').click();
  await page.locator('[data-buy="rack"]').click(); await page.locator('[data-buy="roofbox"]').click();
  const rack = page.locator('[data-toggle="rack"]'), box = page.locator('[data-toggle="roofbox"]');
  await expect(box).toHaveAttribute("aria-checked", "true"); await expect(rack).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => [garage().points, C.extra.split(" ").filter((w) => /^(rack|roofbox)$/.test(w)), !!me.group.getObjectByName("roofbox"), myLooks()])).toEqual([1000, ["roofbox"], true, { roofbox: 1 }]);
  await rack.click();
  await expect(rack).toHaveAttribute("aria-checked", "true"); await expect(box).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => [garage().points, !!me.group.getObjectByName("roofbox")])).toEqual([1000, false]);
  const r = await page.evaluate(() => {
    const bad = [], both = cleanParts(CARS.find((c) => c.name === "Säl"), { rack: 1, roofbox: 1 }); let n = 0;
    for (const def of CARS) {
      const p = cleanParts(def, { roofbox: 1, spoiler: 1 }); if (!p.roofbox) continue;
      const car = makeCar(tunedCar(def, p, true, false)), lid = car.group.getObjectByName("roofbox"), b = new THREE.Box3().setFromObject(lid); n++;
      const roof = Math.max(...def.shape.cab.map((q) => q[1])) + (def.shape.lift || 0);
      if (b.min.y < roof + 0.1 || b.max.y > roof + 0.65 || b.max.x > def.wid / 2 || b.min.x < -def.wid / 2 || b.max.z - b.min.z < 1.2) bad.push(def.name);
      disposeTree(car.group);
    }
    return { bad, n, both, open: CARS.filter((c) => c.shape.open).some((c) => cleanParts(c, { roofbox: 1 }).roofbox) };
  });
  expect(r.bad).toEqual([]); expect(r.n).toBeGreaterThan(10); expect(r.open).toBe(false);
  expect(r.both.off).toHaveLength(1); // both at once, from another player: one of them
});

test("a Christmas tree on the roof: instead of the box and the rack, on every car they fit, and in the back of an open one; its lights glowing in the dark", async ({ page }) => {
  await open(page, rich(2000));
  await page.evaluate(() => { setCar(CARS.findIndex((c) => c.name === "Säl")); });
  await page.locator("#garageBtn").click(); await page.locator('[data-tab="look"]').click();
  await page.locator('[data-buy="roofbox"]').click(); await page.locator('[data-buy="tree"]').click();
  await expect(page.locator('[data-toggle="tree"]')).toHaveAttribute("aria-checked", "true"); await expect(page.locator('[data-toggle="roofbox"]')).toHaveAttribute("aria-checked", "false");
  expect(await page.evaluate(() => [garage().points, !!me.group.getObjectByName("roofTree"), !!me.group.getObjectByName("roofbox"), myLooks()])).toEqual([900, true, false, { tree: 1 }]);
  const r = await page.evaluate(() => {
    const bad = [], lit = []; let n = 0;
    for (const def of CARS) for (const spoiler of [0, 1]) {
      const p = cleanParts(def, { tree: 1, spoiler }); if (!p.tree) continue;
      const car = raceCar(tunedCar(def, p, true, false)), tree = car.group.getObjectByName("roofTree"), b = new THREE.Box3().setFromObject(tree); n++;
      const roof = Math.max(...def.shape.cab.map((q) => q[1])) + (def.shape.lift || 0), rear = Math.min(...def.shape.body.map((q) => q[0]));
      if (def.shape.open ? b.min.y < 0.4 || b.max.y < 1.4 || b.max.y > 2.1 || b.max.x > 0.65 || b.min.x < -0.65 || b.max.z > -0.3 || b.min.z < rear - 0.5 || car.group.getObjectByName("roofbox") : b.min.y < roof - 0.16 || b.max.y > roof + 0.95 || b.max.x > def.wid / 2 || b.min.x < -def.wid / 2 || b.max.z - b.min.z < 1.1 || b.min.z < rear || !tree.layers.test(camera.layers)) bad.push([def.name, spoiler, b.min.y - roof, b.max.y - roof, b.max.x, b.max.z - b.min.z, b.min.z - rear].join(" "));
      // the glow comes and goes with the headlights
      const glow = car.group.getObjectByName("treeGlow"), drawn = (k) => { car.lampM.emissiveIntensity = k; glow.onBeforeRender(renderer, new THREE.Scene(), camera); return glow.geometry.drawRange.count; };
      lit.push(drawn(0) === 0 && drawn(2) > 20); disposeTree(car.group);
    }
    return { bad, n, lit: lit.every(Boolean), open: CARS.filter((c) => c.shape.open).map((c) => { const p = cleanParts(c, { tree: 1, roofbox: 1, rack: 1 }); return [p.tree, p.roofbox, p.rack]; }) };
  });
  expect(r.bad).toEqual([]); expect(r.n).toBeGreaterThan(20); expect(r.lit).toBe(true);
  expect(r.open.length).toBeGreaterThan(2); for (const o of r.open) expect(o).toEqual([1, undefined, undefined]); // a tree, but nothing that needs a roof
});

test("in a room the car drives as it comes; the others see only its looks, checked", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    localStorage["rallyt-garage"] = JSON.stringify({ points: 0, cars: { [CARS[carI].name]: { engine: 3, armour: 2, spoiler: 1, paints: [2], paint: 2 } } });
    buildMyCar(); const solo = C.kmh; const wasRoom = NET.room; NET.room = {};
    const on = netOn(); carInfo(); const out = { on, solo, room: C.kmh, std: CARS[carI].kmh, soft: C.soft, wing: C.wing, col: C.col === PAINTS[2], up: myHello().up };
    NET.room = wasRoom;
    const mad = cleanParts(CARS[0], { spoiler: 1e9, engine: -4, rims: "x", rack: NaN, __proto__: { flaps: 1 }, off: 7, paints: [99, 1, "2", null], paint: 99 });
    return { ...out, mad, none: cleanParts(CARS[0], "nonsense") };
  });
  expect(r.on).toBe(true);
  expect(r.solo).toBeGreaterThan(r.std); expect(r.room).toBe(r.std);
  expect(r.soft).toBeUndefined(); expect(r.wing).toBeUndefined(); expect(r.col).toBe(true);
  expect(r.up).toEqual({ spoiler: 1, paint: 2, paints: [2] });
  expect(r.mad).toEqual({ off: [], paints: [1], paint: 0, spoiler: 1 });
  expect(r.none).toEqual({ off: [], paints: [], paint: 0 });
});

test("broken storage starts empty; full storage still pays and sells; another tab's points count", async ({ page }) => {
  await open(page, { garage: '{"points":"x","cars":["Varg"]}' });
  expect(await page.evaluate(() => garage())).toEqual({ points: 0, cars: {}, cup: { run: null, best: {} }, medals: {} });
  const r = await page.evaluate(() => {
    localStorage["rallyt-garage"] = JSON.stringify({ points: 1000, cars: {} }); // earned in another tab
    const other = buyPart("tyres"), left = garage().points, set = store.set;
    store.set = () => false; earnPoints({ got: 700 }); const sold = buyPart("brakes"), full = garage().points; store.set = set;
    return { other, left, sold, full, tyres: partsOf(CARS[carI]).tyres };
  });
  expect(r).toEqual({ other: true, left: 200, sold: true, full: 300, tyres: 1 });
});

test("the garage in three languages, with the arrows through the cars", async ({ page }) => {
  await open(page);
  for (const [lang, word] of [["nl", "Betere banden"], ["en", "Better tyres"], ["sv", "Bättre däck"]]) {
    await page.evaluate((l) => setLang(l), lang);
    await page.locator("#garageBtn").click();
    await expect(page.locator("#garageBody")).toContainText(word);
    const car = await page.evaluate(() => carI);
    await page.locator("#gNext").click(); await expect(page.locator("#gNext")).toBeFocused();
    expect(await page.evaluate(() => carI)).not.toBe(car);
    await page.locator("#garageBack").click();
  }
});

test("what one tab could not save goes on top of what another tab saved, and is paid once", async ({ page }) => {
  await open(page, rich(1000));
  const r = await page.evaluate(() => {
    const set = store.set, name = CARS[carI].name;
    store.set = () => false; earnPoints({ got: 700 }); buyPart("tyres"); buyPart("brakes"); store.set = set; // 1000 + 700 - 800 - 600
    // meanwhile another tab earned 500 and bought the same tyres
    localStorage["rallyt-garage"] = JSON.stringify({ points: 700, cars: { [name]: { tyres: 1 }, [CARS[1].name]: { engine: 1 } } });
    earnPoints({ got: 10 });
    const g = JSON.parse(localStorage["rallyt-garage"]);
    return { points: g.points, tyres: g.cars[name].tyres, brakes: g.cars[name].brakes, other: g.cars[CARS[1].name].engine, left: garageTodo.length };
  });
  expect(r).toEqual({ points: 700 + 700 - 600 + 10, tyres: 1, brakes: 1, other: 1, left: 0 });
});

test("odd values in the storage or from another player count as nothing and never throw", async ({ page }) => {
  const odd = '{"toString":null,"valueOf":null}';
  await open(page, { garage: `{"points":${odd},"cars":{"Lodjur":{"engine":${odd},"tyres":2,"paint":${odd},"paints":[${odd}],"off":[${odd}]}}}` });
  expect(await page.evaluate(() => garage())).toEqual({ points: 0, cars: { Lodjur: { off: [], paints: [], paint: 0, tyres: 2 } }, cup: { run: null, best: {} }, medals: {} });
  expect(await page.evaluate((o) => cleanParts(CARS[0], { spoiler: JSON.parse(o), rims: 1 }), odd)).toEqual({ off: [], paints: [], paint: 0, rims: 1 });
});

test("points that could not be saved are stored by themselves once the storage works again", async ({ page }) => {
  await open(page, { garage: '{"points":1000,"cars":{}}' });
  const before = await page.evaluate(() => {
    window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error("full"); };
    earnPoints({ got: 700 }); return { shown: garage().points, stored: JSON.parse(localStorage["rallyt-garage"]).points };
  });
  expect(before).toEqual({ shown: 1700, stored: 1000 });
  await page.evaluate(() => { Storage.prototype.setItem = window.realSet; }); // nothing earned or bought after this
  await expect.poll(() => page.evaluate(() => [JSON.parse(localStorage["rallyt-garage"]).points, garageTodo.length]), { timeout: 15000 }).toEqual([1700, 0]);
});

test("sports suspension makes a car lean less in a bend and hold the road a little better, only on your own", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Älg"), p = (n) => ({ springs: n, off: [] });
    const at = (n, fast) => tunedCar(def, p(n), fast, false);
    return { own: def.roll, one: at(1, true).roll, two: at(2, true).roll, grip: at(2, true).grip / def.grip, room: at(2, false).roll,
      rolls: CARS.map((c) => c.roll || 1) };
  });
  expect(r.own).toBeGreaterThan(1); // a heavy, boxy estate leans
  expect(r.one).toBeCloseTo(r.own * 0.8, 5);
  expect(r.two).toBeCloseTo(r.own * 0.6, 5);
  expect(r.grip).toBeCloseTo(1.04, 5);
  expect(r.room).toBe(r.own); // in a room only the looks count
  for (const k of r.rolls) { expect(k).toBeGreaterThanOrEqual(0.4); expect(k).toBeLessThanOrEqual(1.3); } // as own-files.md allows
});
