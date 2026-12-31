// The race: countdown, the engine, the fixed time step, laps and pause.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, installFrameStepper, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("the countdown starts the race, and gas drives the car", async ({ page }) => {
  expect(await page.evaluate(() => { startRace(true); return [mode, st.running]; })).toEqual(["race", false]);
  await startAndGo(page);
  // Lodjur on tarmac: v(t) = top·(1 − e^(−b·t)), about 22 km/h after 2 seconds of full gas
  const kmh = await page.evaluate(() => { run(120, () => { input.gas = 1; }); input.gas = 0; return st.vf * 3.6; });
  expect(kmh).toBeGreaterThan(18);
  expect(kmh).toBeLessThan(26);
});

test("every car's engine reaches its top speed and 0-100 time", async ({ page }) => {
  const cars = await page.evaluate(() => CARS.map((c) => {
    const e = carEngine(c), top = e.a / e.b, t100 = -Math.log(1 - (100 / 3.6) / top) / e.b;
    return [c.name, Math.round(top * 3.6), +t100.toFixed(2), c.kmh, c.t100];
  }));
  for (const [name, top, t100, kmh, want] of cars) {
    expect(top, name).toBe(kmh);
    expect(t100, name).toBeCloseTo(want, 2);
  }
});

test("speed you can feel: the view widens as the car goes faster, and narrows again", async ({ page }) => {
  await startAndGo(page);
  await page.evaluate(installFrameStepper);
  const fov = () => page.evaluate(() => { frames(20, 0.1); return camera.fov; });
  const still = await fov();
  expect(still).toBeCloseTo(await page.evaluate(() => CAM_FOV), 0);
  await page.evaluate(() => { st.vf = st.vz = 50; st.vx = 0; st.h = 0; });
  const fast = await fov();
  expect(fast).toBeGreaterThan(still + 10);
  await page.evaluate(() => { st.vf = st.vz = st.vx = 0; });
  expect(await fov()).toBeLessThan(still + 1);
});

test("the same inputs drive exactly the same way (fixed time step)", async ({ page }) => {
  const drive = () => page.evaluate(() => {
    startRace(true); run(4 * 60);
    run(300, (i) => { input.gas = 1; input.steer = i < 150 ? 0.4 : -0.6; input.hand = i > 200 && i < 220; });
    input.gas = 0; input.steer = 0; input.hand = false;
    return [st.x, st.z, st.h];
  });
  expect(await drive()).toEqual(await drive());
});

test("a lap counts only after half way round and over the line", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(M - 3); go(); run(30); const before = st.lap; // over the line without going round: no lap
    place(Math.floor(M / 2)); run(1);
    place(M - 3); go(); run(30);
    return [before, st.lap, st.laps.length];
  });
  expect(r).toEqual([1, 2, 1]);
});

test("on a lap level the km driven of the whole race stand small under the lap, and not on a stage", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const km = (x) => num(x * T.len / 1000, 1), tot = km(raceLaps()), seen = () => (render(0, performance.now()), [$("lapKm").hidden, $("lapKm").textContent]);
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(M - 3); const grid = seen(); // behind the line: nothing driven yet
    place(Math.floor(M / 2)); run(1); const half = seen();
    place(M - 3); go(); run(30); const two = [seen(), km(1 + st.idx / M)];
    return { grid, half, two, want: [km(0), km(Math.floor(M / 2) / M), tot] };
  });
  expect(r.grid).toEqual([false, r.want[0] + " / " + r.want[2] + " km"]);
  expect(r.half).toEqual([false, r.want[1] + " / " + r.want[2] + " km"]);
  expect(r.two[0]).toEqual([false, r.two[1] + " / " + r.want[2] + " km"]);
});

test("a race on your own stands still while paused", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    pause(); const t0 = now, x0 = st.x; st.vx = 10;
    run(60);
    const still = [mode, now === t0, st.x === x0];
    resume(); run(1);
    return still.concat([mode]);
  });
  expect(r).toEqual(["pause", true, true, "race"]);
});

test("while paused the car is drawn standing still, not sliding between two steps", async ({ page }) => {
  await startAndGo(page);
  // drive, so the last two steps lie apart, then pause and watch the drawn car over real frames
  await page.evaluate(() => { input.gas = 1; run(90); input.gas = 0; pause(); });
  // the frame drawn just before the pause may still lie between two steps: from the first paused frame on it stands
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const spots = [];
  for (let i = 0; i < 12; i++) {
    spots.push(await page.evaluate(() => [me.group.position.x, me.group.position.z].map((n) => Math.round(n * 1000))));
    await page.waitForTimeout(37);
  }
  expect(new Set(spots.map(String)).size).toBe(1);
});

test("the pause card says which track this is and how far you are, on laps and on a stage", async ({ page }) => {
  await startAndGo(page);
  expect(await page.evaluate(() => { st.lap = 2; pause(); return $("pauseLevel").textContent; })).toBe("Småland · Lap 2 / 3");
  expect(await page.evaluate(() => { setLang("nl"); return $("pauseLevel").textContent; })).toBe("Småland · Ronde 2 / 3");
  expect(await page.evaluate(() => { toMenu(); setLang("en"); setLevel("oland", true); beginRace(level, ["me"], ""); pause(); return $("pauseLevel").textContent; })).toMatch(/^Öland · 0\.\d \/ \d+\.\d km$/);
});

test("Escape pauses, and the pause card opens the settings and comes back", async ({ page }) => {
  await startAndGo(page);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => mode)).toBe("pause");
  await page.click("#pSettings");
  expect(await page.evaluate(() => mode)).toBe("settings");
  await page.click("#settingsBack");
  expect(await page.evaluate(() => mode)).toBe("pause");
  await page.click("#resume");
  expect(await page.evaluate(() => mode)).toBe("race");
});

test("the finish shows the result", async ({ page }) => {
  await startAndGo(page);
  await page.evaluate(() => { st.laps = [61.2, 59.8, 60.4]; finish(); });
  expect(await page.evaluate(() => mode)).toBe("result");
  await expect(page.locator("#resultBody")).toContainText("3:01.40");
  await page.click("#back");
  expect(await page.evaluate(() => mode)).toBe("menu");
});

test("Start waits while joining a room, and while someone in the room is racing", async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = [];
    NET.code = "ABCDE"; NET.room = null; out.push(canStart());          // still joining
    NET.room = {}; NET.joinedAt = -1e9; NET.peerAt = -1e9;
    NET.peers.x = { id: "x", hello: true, racing: "5:x", seenAt: performance.now() };
    out.push(canStart(), !!roomRace());                                   // someone is racing: watch instead
    NET.peers.x.racing = ""; out.push(canStart());                        // they finished: start for everyone
    NET.peers = {}; NET.room = null; NET.code = "";
    return out;
  });
  expect(r).toEqual([false, false, true, true]);
});

test("a start from another player joins only the newest race on whose grid you are", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.selfId = "me"; NET.top = ""; NET.race = "";
    remoteStart("smaland", ["me", "x"], "3:x"); const a = NET.race;           // joined
    remoteStart("smaland", ["me", "y"], "2:y"); const b = NET.race;           // older: ignored
    remoteStart("smaland", ["x", "y"], "4:y"); const c = NET.race;            // newer, but not on its grid: ignored
    return [a, b, c, NET.top];
  });
  expect(r).toEqual(["3:x", "3:x", "3:x", "4:y"]);
});

test("changing the picture quality in a race keeps the car where it is", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    run(120, () => { input.gas = 1; }); input.gas = 0;
    const before = [st.x, st.z, st.idx, st.lap];
    pause(); openSettings("pauseCard");
    SETTINGS.quality = "high"; applyQuality(true); // the tests start at low quality
    return [before, [st.x, st.z, st.idx, st.lap]];
  });
  expect(r[1]).toEqual(r[0]);
});

test("the menu leaves the race; a new race clears watching", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    toMenu(); const afterMenu = [NET.race, racingNow()];
    NET.watch = "5:x"; document.body.classList.add("watching");
    startRace(true);
    return afterMenu.concat([NET.watch, document.body.classList.contains("watching"), mode]);
  });
  expect(r).toEqual(["", false, "", false, "race"]);
});

test("the route map shows the road and the cars, and M, the button or Select turn it off and on", async ({ page }) => {
  await page.evaluate(() => { SETTINGS.map = true; });
  await expect(page.locator("#map")).toBeVisible(); // in the menu it shows the chosen road (tests/stage.spec.js)
  await page.evaluate(() => startRace(true));
  await startAndGo(page);
  await expect(page.locator("#map")).toBeVisible();
  // your own dot: the pixel where the car stands is your car's colour, ringed in white
  const px = await page.evaluate(() => {
    render(1, 1 / 60);
    const [a, b] = mapView.f(st.x, st.z), d = document.getElementById("map").getContext("2d").getImageData(Math.round(a), Math.round(b), 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  });
  expect(px[3]).toBe(255);
  expect(px.slice(0, 3)).toEqual(await page.evaluate(() => [CARS[carI].col >> 16 & 255, CARS[carI].col >> 8 & 255, CARS[carI].col & 255]));
  await page.keyboard.press("m");
  await expect(page.locator("#map")).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).map)).toBe(false);
  await expect(page.locator("#mapBtn")).toHaveAttribute("aria-pressed", "false");
  // the button's icon is drawn in code (not every font has the 🗺 emoji): a visible picture, no text
  const icon = await page.locator("#mapBtn svg").boundingBox();
  expect(icon.width).toBeGreaterThan(12);
  expect(await page.locator("#mapBtn").innerText()).toBe("");
  await page.locator("#mapBtn").click();
  await expect(page.locator("#map")).toBeVisible();
  await page.evaluate(() => uiAction("select", "pad"));
  await expect(page.locator("#map")).toBeHidden();
});

test("each car has its own engine and manual gearbox: the red line comes at its top speed in top gear", async ({ page }) => {
  const cars = await page.evaluate(() => CARS.map((c) => {
    const gr = gearing(c);
    return [c.name, c.engine in ENGINES, c.gears.length, Math.round(gearRpm(gr, c.gears.length, c.kmh / 3.6) / gr.e.red * 100)];
  }));
  for (const [name, known, , atTop] of cars) { expect(known, name).toBe(true); expect(atTop, name).toBe(97); }
  const n = Object.fromEntries(cars.map(([name, , g]) => [name, g]));
  expect([n.Lodjur, n.Varg, n.Falk, n.Järv]).toEqual([4, 5, 6, 6]);
});

test("pulling away the gearbox shifts up, the revs drop at each shift and never pass the red line", async ({ page }) => {
  await page.evaluate(() => setCar(CARS.findIndex((c) => c.name === "Varg")));
  await page.evaluate(() => startRace(true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const c = CARS[carI], red = ENGINES[c.engine].red, top = c.kmh / 3.6, log = [];
    // full gas from standstill to top speed along the engine's own curve, one fixed step at a time
    const e = carEngine(c);
    for (let v = 0, i = 0; i < 60 * 60; i++) { v += (e.a - e.b * v) / 60; st.vf = v; st.gas = 1; driveTrain(1 / 60); log.push([st.gear, st.rpm]); }
    const shifts = [];
    for (let i = 1; i < log.length; i++) if (log[i][0] !== log[i - 1][0]) shifts.push([log[i - 1][0], log[i][0], log[i - 1][1], log[Math.min(log.length - 1, i + 15)][1]]);
    st.vf = 0;
    return { top: log[log.length - 1][0], max: Math.max(...log.map((l) => l[1])) / red, shifts, n: c.gears.length };
  });
  expect(r.top).toBe(r.n);
  expect(r.shifts.length).toBe(r.n - 1);
  expect(r.max).toBeLessThanOrEqual(1.02);
  for (const [from, to, before, after] of r.shifts) { expect(to).toBe(from + 1); expect(after).toBeLessThan(before); }
  // the HUD shows the gear and the revs
  expect(await page.evaluate(() => { st.gear = 3; st.rpm = ENGINES[CARS[carI].engine].red; render(1, 1 / 60); return $("gear").textContent; })).toBe("3 ●●●●●●●");
  expect(await page.evaluate(() => { try { engineVoice(ENGINES.i5t, 3000, 1, 1); return true; } catch (e) { return String(e); } })).toBe(true);
});

test("the car steers round its rear axle: the nose swings into the bend, the rear wheels follow", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    place(200); st.running = true;
    const f0 = [Math.sin(st.h), Math.cos(st.h)], v = 10;
    st.vx = f0[0] * v; st.vz = f0[1] * v; st.steer = 1;
    // where a point of the car (z metres ahead of its middle) moves sideways in one step, seen along the old heading
    const at = (z) => [st.x + Math.sin(st.h) * z, st.z + Math.cos(st.h) * z];
    const side = (a, b) => (b[0] - a[0]) * f0[1] - (b[1] - a[1]) * f0[0];
    const wr = C.shape.wr, wf = C.shape.wf, r0 = at(wr), n0 = at(wf);
    run(1, () => { input.steer = 1; input.gas = 0; });
    return { rear: Math.abs(side(r0, at(wr))), front: Math.abs(side(n0, at(wf))) };
  });
  expect(r.front).toBeGreaterThan(0.005);
  expect(r.rear).toBeLessThan(r.front * 0.2);
});

test("off the road a car is slower, on every season and with every car, but it gets along and climbs a slope", async ({ page }) => {
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; const out = [];
    // flat out for 40 seconds at the same spot of road, so many metres beside its middle, on a slope of so much
    const flatOut = (off, slope) => {
      startRace(true); run(200); obstacles.length = 0; const s = S[30], h = Math.atan2(s.tx, s.tz); let far = 0;
      heightAt = (x, z) => ((x - s.x) * s.tx + (z - s.z) * s.tz) * slope; windNow = () => ({ x: 0, z: 0, ms: 0 }); waterAt = () => null;
      Object.assign(st, { vx: 0, vz: 0, air: 0 });
      for (let i = 0; i < 2400; i++) { Object.assign(st, { x: s.x + s.nx * off, z: s.z + s.nz * off, h, idx: 30 }); st.y = st.py = 0; input.gas = 1; input.steer = input.brake = 0; stepCar(1 / 60); far = st.surf; }
      return { surf: far, kmh: Math.hypot(st.vx, st.vz) * 3.6 };
    };
    for (const lv of ["smaland", "dalarna", "varmland"]) { level = lv; buildWorld(lv); for (let c = 0; c < CARS.length; c++) { carI = c; C = CARS[c]; out.push({ who: CARS[c].name + " " + lv, road: flatOut(0, 0), verge: flatOut(W / 2 + 2, 0), grass: flatOut(W / 2 + 8, 0), up: flatOut(W / 2 + 8, 0.12) }); } }
    return out;
  });
  for (const o of r) {
    expect([o.road.surf, o.verge.surf, o.grass.surf], o.who).toEqual([0, 1, 2]);
    expect(o.verge.kmh / o.road.kmh, o.who).toBeGreaterThan(0.5); expect(o.verge.kmh / o.road.kmh, o.who).toBeLessThan(0.8);
    expect(o.grass.kmh / o.road.kmh, o.who).toBeGreaterThan(0.28); expect(o.grass.kmh / o.road.kmh, o.who).toBeLessThan(0.5);
    expect(o.up.kmh, o.who).toBeGreaterThan(15);
  }
});

test("four-wheel drive pulls and holds better on loose ground, and changes nothing on dry tarmac", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const own = CARS.filter((c) => c.awd).map((c) => c.name), was = C, out = {};
    heightAt = () => 0; windNow = () => ({ x: 0, z: 0, ms: 0 }); waterAt = () => null; collideStep = () => null;
    // a second and a half flat out from 10 m/s, sliding sideways: the speed won, and the slide that is left
    const go = (awd, off, gas) => {
      startRace(true); C = Object.assign({}, CARS.find((c) => c.name === "Bäver"), { awd }); run(200); // after the start, which takes your own car from the garage
      const s = S[30], h = Math.atan2(s.tx, s.tz); Object.assign(st, { vx: s.tx * 10 + s.nx * 4, vz: s.tz * 10 + s.nz * 4, air: 0, steer: 0, w: 0, running: true });
      for (let i = 0; i < 90; i++) { Object.assign(st, { x: s.x + s.nx * off, z: s.z + s.nz * off, h, idx: 30 }); input.gas = gas; input.steer = input.brake = 0; stepCar(1 / 60); }
      return { on: st.vx * s.tx + st.vz * s.tz, side: Math.abs(st.vx * s.nx + st.vz * s.nz) };
    };
    for (const lv of ["smaland", "varmland"]) { level = lv; buildWorld(lv); for (const [k, off] of [["road", 0], ["grass", W / 2 + 8]]) out[lv + " " + k] = { two: go(false, off, 1), four: go(true, off, 1), coastTwo: go(false, off, 0), coastFour: go(true, off, 0) }; }
    C = was; return { own, out };
  });
  expect(r.own).toEqual(["Järv", "Bäver", "Hermelin", "Duvhök", "Vessla"]);
  for (const k of Object.keys(r.out)) expect(r.out[k].two.on, k).toBeGreaterThan(r.out[k].coastTwo.on + 1); // the engine pulls
  expect(r.out["smaland road"].four).toEqual(r.out["smaland road"].two); // dry tarmac
  for (const k of ["smaland grass", "varmland road", "varmland grass"]) {
    const o = r.out[k]; expect(o.four.on, k).toBeGreaterThan(o.two.on + 0.05); expect(o.four.side, k).toBeLessThan(o.two.side);
    expect(o.coastFour, k).toEqual(o.coastTwo); // without gas it is a car like any other
  }
});

test("a taut chassis leans less in a bend: Falk and Grönfink stay flatter than an ordinary car", async ({ page }) => {
  await startAndGo(page);
  const lean = await page.evaluate(() => {
    const k = (roll) => {
      C.roll = roll; me.body.rotation.z = 0;
      const s = S[30], h = Math.atan2(s.tx, s.tz);
      for (let i = 0; i < 90; i++) { Object.assign(st, { x: s.x, z: s.z, h, idx: 30, vx: s.tx * 15 + s.nx * 4, vz: s.tz * 15 + s.nz * 4, w: 0, steer: 0 }); input.gas = 0; input.steer = input.brake = 0; stepCar(1 / 60); }
      return Math.abs(me.body.rotation.z);
    };
    const cars = Object.fromEntries(CARS.filter((c) => c.roll).map((c) => [c.name, c.roll]));
    return { normal: k(undefined), taut: k(cars.Falk), cars };
  });
  expect(lean.cars.Falk).toBeLessThan(1);
  expect(lean.cars["Grönfink"]).toBeLessThan(1);
  expect(lean.normal).toBeGreaterThan(0.01);
  expect(lean.taut).toBeLessThan(lean.normal * 0.7);
  expect(lean.taut).toBeGreaterThan(lean.normal * 0.3);
});
