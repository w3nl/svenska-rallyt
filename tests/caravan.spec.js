// The caravan behind your car (js/caravan.js), a dear upgrade from the garage: what it costs in speed, that it sways and
// turns over when you drive too fast and stays put when you do not, that it is solid, and that a room does without
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors } = require("./helpers");

// in the menu with the caravan bought for these cars, in the first of them; the page gets go(), at() and drive()
async function open(page, { cars = ["Säl"], level = "smaland", points = 9999, bought = true, lang = "en" } = {}) {
  await seed(page, { lang });
  await page.evaluate(([cars, level, points, bought]) => {
    localStorage.setItem("rallyt-car", cars[0]); localStorage.setItem("rallyt-level", level);
    localStorage.setItem("rallyt-garage", JSON.stringify({ points, cars: bought ? Object.fromEntries(cars.map((c) => [c, { caravan: 1 }])) : {} }));
  }, [cars, level, points, bought]);
  await page.reload(); await inMenu(page);
  await page.evaluate(() => {
    wildCrossing = false; setPace(0.5); pollInput = () => {};
    window.go = () => { beginRace(level, ["me"], ""); countdown = 0; st.running = true; };
    // rolling along the first straight at so many km/h
    window.at = (kmh, i = 30) => { place(i); const v = kmh / 3.6; st.vf = v; st.vx = Math.sin(st.h) * v; st.vz = Math.cos(st.h) * v; straightCaravan(); };
    // a driver who keeps the road and a speed
    window.drive = (kmh) => {
      let i = st.idx, d = 0; while (d < 6 + Math.abs(st.vf) * 0.5) { const a = S[i % M], b = S[(i + 1) % M]; d += Math.hypot(b.x - a.x, b.z - a.z); i++; }
      const q = S[i % M]; let h = Math.atan2(q.x - st.x, q.z - st.z) - st.h; h = Math.atan2(Math.sin(h), Math.cos(h));
      input.steer = Math.max(-1, Math.min(1, h * 2.5)); input.gas = st.vf < kmh / 3.6 ? 1 : 0; input.brake = st.vf > kmh / 3.6 + 1.5 ? 0.5 : 0; input.hand = false;
    };
    window.fold = () => { const a = rig.h - st.h; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
  });
}
test.afterEach(({ page }) => noErrors(page));

test("the caravan goes with the car: a tall one behind the newer cars, a small round one behind Trollhättan's classics, an angular one behind Göteborg's", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const size = (kind) => { const v = buildCaravan(kind, 1), b = new THREE.Box3().setFromObject(v.root), s = b.getSize(new THREE.Vector3()); return { low: b.min.y, high: b.max.y, wide: s.x, ball: b.max.z }; };
    return { kinds: Object.fromEntries(CARS.map((c) => [c.name, caravanKind(c)])), own: caravanKind({ name: "Mård", year: 1970, own: true }), size: Object.fromEntries(Object.keys(CARAVANS).map((k) => [k, size(k)])), top: Object.fromEntries(Object.keys(CARAVANS).map((k) => [k, CARAVANS[k].top])) };
  });
  expect(r.kinds).toMatchObject({ Säl: "new", Falk: "new", Groda: "small", Lodjur: "small", Varg: "small", Uggla: "old", Älg: "old", Hare: "old" }); expect(r.own).toBe("old");
  for (const k in r.size) { const s = r.size[k]; expect(s.low, k).toBeGreaterThan(-0.02); expect(s.high, k).toBeLessThan(r.top[k] + 0.15); expect(s.wide, k).toBeLessThan(2.5); expect(s.ball, k).toBeLessThan(0.3); }
  expect(r.size.small.high).toBeLessThan(r.size.old.high); expect(r.size.new.high).toBeGreaterThan(r.size.old.high);
});

test("bought in the garage it hangs behind the car, on a tow bar, and you can leave it at home", async ({ page }) => {
  await open(page, { bought: false, points: 8000 });
  const r = await page.evaluate(() => {
    const free = { kmh: C.kmh, t100: C.t100 }, none = !rig;
    openGarage(); garageTab = "look"; buildGarage();
    const b = [...document.querySelectorAll("#garagePanel button")].find((x) => x.dataset.up === "caravan" || x.dataset.buy === "caravan" || /7,?500/.test(x.textContent));
    b.click(); return { none, free, has: towing(), kmh: C.kmh, t100: C.t100, points: garage().points, spec: document.getElementById("spec").textContent };
  });
  expect(r.none).toBe(true); expect(r.has).toBe(true); expect(r.points).toBe(500);
  expect(r.kmh).toBeLessThan(r.free.kmh * 0.85); expect(r.t100).toBeGreaterThan(r.free.t100 * 1.5);
  expect(r.spec).toContain(Math.round(r.kmh) + " km/h");
  // the ball of the tow bar lies in the coupling
  const gap = await page.evaluate(() => { render(1, 0.016); me.group.updateMatrixWorld(true); const b = new THREE.Vector3(0, BALL_Y, -C.len / 2 - BALL_OUT).applyMatrix4(me.group.matrixWorld), c = new THREE.Vector3(0, BALL_Y, 0).applyMatrix4((rig.root.updateMatrixWorld(true), rig.root.matrixWorld)); return b.distanceTo(c); });
  expect(gap).toBeLessThan(0.05);
  const off = await page.evaluate(() => { const g = JSON.parse(localStorage["rallyt-garage"]); g.cars["Säl"].off = ["caravan"]; localStorage["rallyt-garage"] = JSON.stringify(g); buildMyCar(); return { rig: !!rig, kmh: C.kmh }; });
  expect(off).toEqual({ rig: false, kmh: r.free.kmh });
});

test("every car can pull one: old cars the old one, new cars the new one, all of them up a hill", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => CARS.map((c) => { const k = Object.assign({}, c); hitchUp(k); return { name: c.name, year: c.year, kind: k.tow.kind, kmh: k.kmh, was: c.kmh, t100: k.t100, t0: c.t100 }; }));
  for (const c of r) {
    if (c.year < 1995) expect(["old", "small"], c.name).toContain(c.kind); else expect(c.kind, c.name).toBe("new"); expect(c.kmh, c.name).toBeLessThanOrEqual(c.was); expect(c.t100, c.name).toBeGreaterThan(c.t0 * 1.2); expect(Number.isFinite(c.t100), c.name).toBe(true);
  }
});

for (const car of ["Säl", "Varg"]) test(`it pulls away slower, and keeps quietly in line at 85 (${car})`, async ({ page }) => {
  await open(page, { cars: [car] });
  const r = await page.evaluate(() => {
    const pull = () => { place(30); let n = 0; run(1200, () => { drive(200); if (st.vf < 80 / 3.6) n++; }); return n / 60; };
    go(); const tow = pull(); go(); at(85); let most = 0; run(600, () => { drive(85); most = Math.max(most, fold()); }); const still = towing();
    loseCaravan("off"); dropWreck(); return { tow, most, still, alone: pull() }; // (not into the caravan it just lost)
  });
  expect(r.tow).toBeGreaterThan(r.alone * 1.4); expect(r.still).toBe(true); expect(r.most).toBeLessThan(0.3);
});

for (const car of ["Säl", "Varg"]) test(`too fast it sways more and more and turns over; lifting off in time saves it (${car})`, async ({ page }) => {
  await open(page, { cars: [car] });
  const r = await page.evaluate(() => {
    go(); at(132); let told = ""; const say = () => { const x = document.getElementById("toast"); if (!x.hidden) told += x.textContent; };
    let n = 0; run(900, () => { drive(135); if (!rig.off) n++; say(); }); const over = { off: rig.off, goal: rig.goal, sec: n / 60, light: C.kmh === C.was.tow.free.kmh, told };
    go(); at(110); const back = towing(); run(150, () => drive(112)); run(600, () => { drive(70); }); return { over, back, saved: towing(), line: fold() };
  });
  expect(r.over.off).toBe(true); expect(r.over.goal).toBeGreaterThan(1.5); expect(r.over.sec).toBeGreaterThan(2); expect(r.over.light).toBe(true);
  expect(r.over.told).toMatch(/caravan/i);
  expect(r.back).toBe(true); expect(r.saved).toBe(true); expect(r.line).toBeLessThan(0.3);
});

for (const car of ["Säl", "Varg"]) test(`a sharp bend: calmly it stays on its wheels, too fast it goes over (${car})`, async ({ page }) => {
  await open(page, { cars: [car] });
  const r = await page.evaluate(() => {
    const R = filmRoad(); let k = 60; for (let i = 60; i < M - 60; i++) if (Math.abs(R.kap[i]) > Math.abs(R.kap[k]) && !bridgeK[i]) k = i; // the tightest bend
    const bend = (kmh) => { go(); at(kmh, k - 25); run(420, () => drive(kmh)); return rig.off; };
    const rad = 1 / Math.abs(R.kap[k]), lim = Math.sqrt(rad * 9.8) * 3.6; return { calm: bend(lim * 0.6), wild: bend(lim * 1.25), rad };
  });
  expect(r).toMatchObject({ calm: false, wild: true });
});

test("backwards at a walking pace it folds up against the car, never through it", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { go(); let most = 0, v = 0; run(600, () => { input.gas = 0; input.brake = st.vf > -2.5 ? 0.5 : 0; input.steer = 0.4; most = Math.max(most, fold()); v = Math.min(v, st.vf); }); return { most, max: TOW_FOLD, v, on: towing() }; });
  expect(r.v).toBeLessThan(-1); expect(r.on).toBe(true); expect(r.most).toBeGreaterThan(0.5); expect(r.most).toBeLessThanOrEqual(r.max + 0.02);
});

test("it is solid: a tree slows it; the wreck stops the car and is gone in the next race", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    go(); at(60); const f = [Math.sin(st.h), Math.cos(st.h)], put = (kind, r) => { const o = { x: rig.x + f[0] * 0.5 + f[1] * 1.3, z: rig.z + f[1] * 0.5 - f[0] * 1.3, r, kind }; o.x += f[0] * 1.5; o.z += f[1] * 1.5; obstacles.push(o); return o; };
    const tree = put("tree", 0.3), v0 = st.vf; run(30, () => { input.gas = 0; input.steer = 0; input.brake = 0; }); const slowed = v0 - st.vf; obstacles.splice(obstacles.indexOf(tree), 1);
    go(); at(50); const n = obstacles.length; loseCaravan("over"); run(400, () => { input.gas = 0; input.brake = st.vf > 0.3 ? 1 : 0; input.steer = 0; });
    const o = rig.o, solid = obstacles.length - n, lies = Math.hypot(rig.vx, rig.vz) < 0.2;
    // drive at it from behind
    st.h = o.rot; st.x = o.x - Math.sin(o.rot) * 14; st.z = o.z - Math.cos(o.rot) * 14; st.idx = nearest(st.x, st.z, rig.idx, 60); st.vx = Math.sin(st.h) * 12; st.vz = Math.cos(st.h) * 12; st.vf = 12;
    let near = 99; run(120, () => { input.gas = 1; input.brake = 0; input.steer = 0; near = Math.min(near, Math.hypot(st.x - rig.o.x, st.z - rig.o.z)); });
    const carInfoLight = (carInfo(), C.kmh === C.tow.free.kmh); // the menu's line worked out again meanwhile
    go(); return { slowed, solid, lies, near, carInfoLight, again: towing(), clean: !obstacles.some((x) => x.kind === "caravan"), fresh: C.kmh < C.tow.free.kmh };
  });
  expect(r.slowed).toBeGreaterThan(0.5); expect(r.solid).toBe(1); expect(r.lies).toBe(true); expect(r.near).toBeGreaterThan(2);
  expect(r).toMatchObject({ carInfoLight: true, again: true, clean: true, fresh: true });
});

test("the opponents find their way round you and round a wreck on the road", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    SETTINGS.rivalCount = 3; go(); place(40); run(30, () => { input.gas = 0; input.brake = 0; }); loseCaravan("over"); Object.assign(rig, { vx: 0, vz: 0, w: 0 });
    run(2400, () => { input.gas = input.brake = input.steer = 0; }); return RIVALS.map((o) => o.s);
  });
  expect(r.length).toBe(3); for (const s of r) expect(s).toBeGreaterThan(400);
});

test("in a room nobody tows, and nobody sees one", async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => { NET.room = { leave() {} }; NET.code = "test"; const on = netOn(); buildMyCar(); const o = { on, rig: !!rig, tow: !!C.tow, up: JSON.stringify(myHello().up || {}) }; NET.room = null; NET.code = ""; return o; });
  expect(r).toMatchObject({ on: true, rig: false, tow: false }); expect(r.up).not.toContain("caravan");
});

test("the result says whether it came along to the finish, in three languages", async ({ page }) => {
  await open(page);
  for (const lang of ["nl", "en", "sv"]) {
    const [home, lost, want] = await page.evaluate((l) => {
      setLang(l); const end = (lose) => { go(); if (lose) loseCaravan("over"); st.laps = [100, 100, 100]; st.best = 100; finish(); return document.getElementById("result").textContent; };
      return [end(false), end(true), [STR.caravanHome[l], STR.caravanLost[l]]];
    }, lang);
    expect(home).toContain(want[0]); expect(lost).toContain(want[1]);
  }
});

test("on every level it stands clear on the grid and lasts a first stretch, over jumps and ice as well", async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, { cars: ["Gulsparv"] });
  const levels = await page.evaluate(() => Object.keys(LEVELS));
  for (const lv of levels) {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true); ensureWorld(); go(); const dy = Math.abs(rig.y - heightAt(rig.x, rig.z, rig.idx)), h0 = rig.h; run(20, () => { input.gas = input.brake = input.steer = 0; });
      const still = Math.abs(st.vf) < 1.5 && Math.abs(rig.h - h0) < 0.1; run(600, () => drive(50));
      return { dy, still, on: towing(), sane: [rig.x, rig.y, rig.z, rig.h, rig.w, st.x, st.z].every(Number.isFinite), hurt: rig.hurt, gone: st.idx };
    }, lv);
    expect(r, lv).toMatchObject({ still: true, on: true, sane: true }); expect(r.dy, lv).toBeLessThan(0.3); expect(r.gone, lv).toBeGreaterThan(5);
  }
});

test("cutting across onto another stretch of road, it stands on that road too, not in it", async ({ page }) => {
  await open(page, { level: "stekenjokk" });
  const r = await page.evaluate(() => {
    go(); const out = [];
    for (let a = 100; a < M - 400; a += 150) {
      const to = a + 200; if (bridgeK[to] || tunnelK[to]) continue;
      place(to); rig.idx = a; // as when it came over the land from there
      run(5, () => { input.gas = input.brake = input.steer = 0; });
      const s = S[nearest(rig.x, rig.z, to, 40)]; out.push({ to, idx: rig.idx, off: Math.abs(rig.y - s.y) });
    }
    return out;
  });
  expect(r.length).toBeGreaterThan(5);
  for (const q of r) { expect(Math.abs(q.idx - q.to), JSON.stringify(q)).toBeLessThan(8); expect(q.off, JSON.stringify(q)).toBeLessThan(0.15); }
});

test("a camper top fits only Trollhättan's hatchbacks: bought it takes the place of the caravan, the box and the spoiler, weighs, and never sways off", async ({ page }) => {
  await open(page, { cars: ["Varg"] });
  const r = await page.evaluate(() => {
    const fits = CARS.filter((c) => UPGRADES.camper.fits(c)).map((c) => c.name), def = CARS.find((c) => c.name === "Varg"), before = { rig: !!rig, kmh: C.tow.free.kmh };
    openGarage(); garageTab = "look"; buildGarage(); document.querySelector('[data-buy="camper"]').click(); closeGarage();
    const p = cleanParts(def, { camper: 1, caravan: 1, roofbox: 1, spoiler: 1 }), on = ["camper", "caravan", "roofbox", "spoiler"].filter((id) => onCar(p, id));
    const box = (name) => { const c = makeCar(tunedCar(CARS.find((q) => q.name === name), { camper: 1, off: [], paints: [], paint: 0 }, true, false)); c.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.group.getObjectByName("camper")), d = CARS.find((q) => q.name === name); return { high: b.max.y, low: b.min.y, wide: b.max.x * 2 - d.wid, back: b.min.z + d.len / 2, front: b.max.z }; };
    const mine = { camper: !!C.camper, rig: !!rig, kmh: C.kmh, kg: C.kg - def.kg, seen: !!me.group.getObjectByName("camper") };
    go(); at(120); run(600, () => drive(130)); const drives = { kmh: st.vf * 3.6, camper: !!C.camper };
    const other = cleanParts(CARS.find((c) => c.name === "Svala"), { camper: 1 }), wasRoom = NET.room; NET.room = {}; buildMyCar(); const room = { camper: !!C.camper, up: myHello().up.camper }; NET.room = wasRoom;
    return { fits, before, mine, on, shapes: fits.map(box), drives, other: !!other.camper, room };
  });
  expect(r.fits.sort()).toEqual(["Fiskgjuse", "Hjort", "Varg"]); expect(r.before.rig).toBe(true); expect(r.on).toEqual(["caravan", "roofbox", "spoiler"]);
  expect(r.mine).toMatchObject({ camper: true, rig: false, seen: true }); expect(r.mine.kmh).toBeLessThan(r.before.kmh * 0.85); expect(r.mine.kg).toBeGreaterThan(100);
  for (const s of r.shapes) { expect(s.high).toBeGreaterThan(2); expect(s.high).toBeLessThan(2.4); expect(s.low).toBeGreaterThan(0.5); expect(s.low).toBeLessThan(0.65); /* its back wall comes down to the bumper */ expect(s.wide).toBeLessThan(0.05); expect(s.back).toBeGreaterThan(-0.1); expect(s.front).toBeLessThan(0.8); }
  expect(r.drives.kmh).toBeGreaterThan(90); expect(r.drives.camper).toBe(true); expect(r.other).toBe(false); expect(r.room.camper).toBe(false); expect(r.room.up).toBeUndefined();
});

test("on the grid of the caravan race the beam over the start is not in front of the camera, and it is back once you are away", async ({ page }) => {
  await open(page, { cars: ["Varg"] });
  const r = await page.evaluate(() => {
    const seen = () => life.arches.map((a) => a.beams.every((b) => b.visible)), out = {}; SETTINGS.camera = "chase"; cupBegin("caravan"); cupNext = cupRead().run; beginRace("smaland", ["me"], "");
    for (let i = 0; i < 40; i++) render(1, 0.1); const a = life.arches[0], y = camera.position.y - a.y;
    out.grid = seen(); out.high = y > 5; place(200); for (let i = 0; i < 40; i++) render(1, 0.1); out.away = seen(); toMenu(); render(1, 0.1); out.menu = seen(); return out;
  });
  expect(r).toEqual({ grid: [false], high: true, away: [true], menu: [true] });
});
test("a hatchback that owns both has the caravan behind it or the camper top on it, as you choose; in the caravan race always the caravan", async ({ page }) => {
  await open(page, { cars: ["Varg"], bought: false, points: 20000 });
  const r = await page.evaluate(() => {
    openGarage(); garageTab = "look"; const now = () => ({ caravan: !!rig, camper: !!C.camper }), press = (sel) => { buildGarage(); document.querySelector(sel).click(); return now(); };
    const both = [press('[data-buy="caravan"]'), press('[data-buy="camper"]'), press('[data-toggle="caravan"]'), press('[data-toggle="camper"]')], owns = partsOf(CARS[carI]); closeGarage();
    cupBegin("caravan"); cupNext = cupRead().run; beginRace(cupNext.stages[0], ["me"], ""); const race = now(); toMenu();
    return { both, owns: [!!owns.caravan, !!owns.camper], race, after: now() };
  });
  const van = { caravan: true, camper: false }, top = { caravan: false, camper: true };
  expect(r).toEqual({ both: [van, top, van, top], owns: [true, true], race: van, after: top });
});

for (const half of [0, 1]) test(`the tow bar sits behind the bumper of every car (${half + 1} of 2)`, async ({ page }) => {
  await open(page);
  const r = await page.evaluate((half) => CARS.filter((c, i) => i % 2 === half).map((c) => {
    const car = makeCar(towDef(c)); car.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(car.group); disposeTree(car.group);
    return { name: c.name, len: c.len, front: b.max.z, rear: -b.min.z };
  }), half);
  for (const c of r) { expect(c.front, c.name).toBeLessThan(c.len / 2 + 0.6); expect(c.rear, c.name).toBeLessThan(c.len / 2 + 0.6); expect(c.rear, c.name).toBeGreaterThan(c.len / 2); }
});
