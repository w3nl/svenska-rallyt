// Mud and snow on the car, and the lamps at night: driving off the road dirties the car (mud in summer, snow in
// winter, also on the roof), a new race cleans it, and at night the headlights and a rally car's extra lamps light
// the road, dimmer as the lamps break.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, startAndGo } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("mud builds up off the road in summer, snow in winter, and a new race cleans the car", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    T.wind = [0, 0];
    // drive for `n` steps at 25 m/s, on the road (side 0) or beside it
    const drive = (side, n) => {
      place(100); st.dirt = 0; const out = [];
      for (let i = 0; i < n; i++) {
        const s = S[(100 + Math.round(i * 0.15)) % S.length];
        st.x = s.x + s.nx * side; st.z = s.z + s.nz * side; st.h = Math.atan2(s.tx, s.tz);
        st.vx = s.tx * 25; st.vz = s.tz * 25; st.w = 0; stepCar(1 / 60);
      }
      render(1, 1 / 60);
      return { dirt: st.dirt, shown: me.grime[0].material.visible, col: me.grime[0].material.color.getHex(), snow: me.grime[0].material.userData.u.uSnow.value };
    };
    const road = drive(0, 600), off = drive(W / 2 + 2, 900);
    const summer = { road, off, dust: T.dust };
    setLevel("varmland", true); place(100);
    const winter = { off: drive(W / 2 + 2, 900), dust: T.dust };
    repairCar(); render(1, 1 / 60);
    return { summer, winter, clean: st.dirt, hidden: !me.grime[0].material.visible, overlays: me.grime.length };
  });
  expect(r.summer.road.dirt).toBeLessThan(0.05); // dry tarmac hardly dirties the car
  expect(r.summer.off.dirt).toBeGreaterThan(0.5);
  expect(r.summer.off.shown).toBe(true);
  expect(r.summer.off.col).not.toBe(r.summer.dust); // mud: darker than the dust
  expect(r.summer.off.snow).toBe(0);
  expect(r.winter.off.dirt).toBeGreaterThan(0.5);
  expect(r.winter.off.col).toBe(r.winter.dust); // snow: white, on the roof too
  expect(r.winter.off.snow).toBe(1);
  expect(r.overlays).toBeGreaterThan(0);
  expect(r.clean).toBe(0);
  expect(r.hidden).toBe(true);
});

test("at night the headlights light the road, a rally car's extra lamps too, and broken lamps give less light", async ({ page }) => {
  const r = await page.evaluate(() => {
    const look = (lv, car) => {
      setLevel(lv, true); setCar(CARS.findIndex((c) => c.name === car)); render(1, 1 / 60);
      return { head: headLight.intensity, rally: rallyLight.intensity };
    };
    const day = look("smaland", "Lodjur"), plain = look("abisko", "Varg"), big = look("abisko", "Grönfink"), rally = look("abisko", "Lodjur");
    // a hard hit on the front breaks the lamps
    me.group.userData.beams.rally.slice(0, 2).forEach((m) => { m.userData.m0 = m.material; m.material = me.brokenM; });
    render(1, 1 / 60);
    const half = rallyLight.intensity;
    me.group.userData.beams.head.forEach((m) => { m.userData.m0 = m.material; m.material = me.brokenM; });
    render(1, 1 / 60);
    const dark = headLight.intensity;
    // the beam points ahead of the car
    const h = me.group.rotation.y, ahead = (rallyLight.target.position.x - me.group.position.x) * Math.sin(h) + (rallyLight.target.position.z - me.group.position.z) * Math.cos(h);
    repairCar(); render(1, 1 / 60);
    return { day, plain, rally, big, half, dark, ahead, mended: rallyLight.intensity, count: me.group.userData.beams.rally.length };
  });
  expect(r.day).toEqual({ head: 0, rally: 0 });
  expect(r.plain.head).toBeGreaterThan(0);
  expect(r.plain.rally).toBe(0); // no rally lamps on this car
  expect(r.rally.rally).toBeGreaterThan(0);
  expect(r.big.rally).toBeGreaterThan(0); // two big lamps
  expect(r.count).toBe(4);
  expect(r.half).toBeCloseTo(r.rally.rally / 2, 3);
  expect(r.dark).toBeLessThan(r.rally.head * 0.25);
  expect(r.ahead).toBeGreaterThan(40);
  expect(r.mended).toBeCloseTo(r.rally.rally, 3);
});

test("braking lights the brake lights: your own, an opponent's and another player's, and the clear ones burn red", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const k = (car) => [car.tailM.emissiveIntensity, car.tailM.userData.brake];
    place(100); st.vf = 20; input.brake = 0; render(1, 1 / 60); const free = k(me);
    input.brake = 1; render(1, 1 / 60); const braking = k(me);
    st.vf = -3; render(1, 1 / 60); const backing = k(me); // backing up with the brake: no brake lights
    input.brake = 0; st.vf = 0; render(1, 1 / 60); const off = k(me);
    // the clear tail lights (Säl) burn red when braking, by day too
    const sal = raceCar(CARS.find((c) => c.name === "Säl")), lit = [], low = [], none = THREE.Object3D.prototype.onBeforeRender;
    sal.body.traverse((o) => { if (o.isMesh && o.material === sal.tailM && !o.visible) lit.push(o); if (o.isMesh && o.onBeforeRender !== none && o !== sal.shell[0]) low.push(o); });
    const show = () => { low[0].onBeforeRender(); return lit.length > 0 && lit.every((o) => o.visible); };
    const dayOff = show(); brakeLights(sal, 1); const dayOn = show();
    // another player's car, from what they send
    const p = { mesh: raceCar(CARS[0]) }; brakeLights(p.mesh, 1); const peer = k(p.mesh);
    return { free, braking, backing, off, dayOff, dayOn, peer, lamps: T.lamps || 0 };
  });
  expect(r.free).toEqual([1, 0]);
  expect(r.braking[1]).toBe(1);
  expect(r.braking[0]).toBeGreaterThan(3); // several times as bright
  expect(r.backing).toEqual([1, 0]);
  expect(r.off).toEqual([1, 0]);
  if (!r.lamps) expect(r.dayOff).toBe(false); // clear glass by day
  expect(r.dayOn).toBe(true); // and red when braking
  expect(r.peer[1]).toBe(1);
});

test("backing up lights the reversing lights, on every car, and only then", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const k = () => me.backM.emissiveIntensity;
    place(100); st.vf = 10; render(1, 1 / 60); const ahead = k();
    st.vf = -3; render(1, 1 / 60); const back = k();
    st.vf = 0; render(1, 1 / 60); const still = k();
    const all = CARS.slice(0, STOCK_CARS).map((c) => { const car = raceCar(c), n = car.body.children.filter((o) => o.material === car.backM).length; reverseLights(car, 1); return [c.name, n, car.backM.emissiveIntensity]; });
    const p = { mesh: raceCar(CARS[5]) }; reverseLights(p.mesh, 1);
    return { ahead, back, still, all, peer: p.mesh.backM.emissiveIntensity };
  });
  expect(r.ahead).toBe(0); expect(r.back).toBeGreaterThan(1); expect(r.still).toBe(0);
  for (const [name, n, on] of r.all) { expect(n, name).toBeGreaterThan(0); expect(on, name).toBeGreaterThan(1); }
  expect(r.peer).toBeGreaterThan(1);
});

test("a car from 1986 on has a third brake light, dark until it brakes; an older one has none", async ({ page }) => {
  const r = await page.evaluate(() => CARS.slice(0, STOCK_CARS).map((c) => {
    const car = raceCar(c), stops = car.body.children.filter((o) => o.material === car.stopM), was = car.stopM.emissiveIntensity;
    brakeLights(car, 1); const on = car.stopM.emissiveIntensity; brakeLights(car, 0);
    const box = new THREE.Box3(); for (const o of stops) box.expandByObject(o);
    return { name: c.name, year: c.year, open: !!c.shape.open, n: stops.length, was, on, off: car.stopM.emissiveIntensity, high: stops.length ? box.min.y : 0, back: stops.length ? box.max.z : 0 };
  }));
  for (const c of r) {
    if (c.year < 1986) { expect(c.n, c.name).toBe(0); continue; }
    if (!c.open) expect(c.n, c.name).toBeGreaterThan(0);
    if (!c.n) continue;
    expect(c.was, c.name).toBe(0); expect(c.off, c.name).toBe(0); expect(c.on, c.name).toBeGreaterThan(1);
    expect(c.high, c.name).toBeGreaterThan(0.8); // up high, over the tail lights
    expect(c.back, c.name).toBeLessThan(0); // at the back of the car
  }
});

test("an opponent that slows down for a bend shows its brake lights, and one on the gas does not", async ({ page }) => {
  await seed(page, { settings: { rivalCount: 1 } });
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const rv = RIVALS[0], seen = new Set();
    for (let i = 0; i < 60 * 40; i++) { step(); if (i % 6 === 0) { drawRivals(1, 0.1); seen.add(rv.brake + ":" + rv.gas + ":" + rv.mesh.tailM.userData.brake); } }
    return [...seen];
  });
  expect(r).toContain("1:0:1"); // braking: lights on
  expect(r).toContain("0:1:0"); // on the gas: off
  expect(r.every((s) => !s.startsWith("1:1"))).toBe(true); // never both
});
