// The levels: each its own place, season and track; a road that goes up and down, the river and its bridges.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, trackBuilt, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

// ◀ in the menu until this level is there, however many levels the game has by now
async function backTo(page, name) {
  for (let n = await page.evaluate(() => Object.keys(LEVELS).length); n > 0 && (await page.textContent("#lName")) !== name; n--) await page.click("#lPrev");
  await expect(page.locator("#lName")).toHaveText(name);
}

test("↑ ↓ and ◀ ▶ go round all levels, each with its own name, season and track", async ({ page }) => {
  test.setTimeout(150000); // it builds every level twice, and CI draws in software
  const keys = await page.evaluate(() => Object.keys(LEVELS));
  expect(keys.length).toBeGreaterThanOrEqual(5);
  const seen = await page.evaluate(() => Object.keys(LEVELS).map(() => {
    dispatchEvent(new KeyboardEvent("keydown", { code: "ArrowDown" }));
    dispatchEvent(new KeyboardEvent("keyup", { code: "ArrowDown" }));
    return level;
  }));
  expect(seen).toEqual([...keys.slice(1), keys[0]]);
  await page.keyboard.press("ArrowUp");
  expect(await page.evaluate(() => level)).toBe(keys[keys.length - 1]);
  await page.click("#lNext");
  await trackBuilt(page);
  expect(await page.evaluate(() => [level, T.key])).toEqual(["smaland", "smaland"]);
  await page.click("#lNext"); await page.click("#lNext");
  await expect(page.locator("#lName")).toHaveText("Trollhättan");
  await expect(page.locator("#lDesc")).toContainText("Göta älv, locks and falls in the mist");
  await trackBuilt(page);
  // how far the race is: the laps times a lap's length, in all three languages
  const lap = await page.evaluate(() => num(T.len / 1000, 1) + "\u00a0km = " + num(T.len * LAPS / 1000, 1) + "\u00a0km");
  await expect(page.locator("#lLen")).toHaveText("🔁 3 laps × " + lap);
  await page.evaluate(() => setLang("nl"));
  await expect(page.locator("#lLen")).toHaveText("🔁 3 ronden × " + lap.replace(/\./g, ","));
  await page.evaluate(() => setLang("sv"));
  await expect(page.locator("#lLen")).toHaveText("🔁 3 varv × " + lap.replace(/\./g, ","));
  await page.evaluate(() => setLang("en"));
  await expect(page.locator("#lNum")).toHaveText("3/" + keys.length);
  const r = await page.evaluate(() => Object.entries(LEVELS).map(([k, L]) => ({ k, name: L.name, seed: L.seed, season: !!SEASONS[L.season],
    desc: ["nl", "en", "sv"].every((l) => L.desc[l]), time: !L.time || !!TIMES[L.time], track: JSON.stringify(L.route || String(L.track)) })));
  expect(new Set(r.map((x) => x.name)).size).toBe(r.length);   // every level its own name
  expect(new Set(r.map((x) => x.track)).size).toBe(r.length);  // and its own route
  expect(new Set(r.map((x) => x.seed)).size).toBe(r.length); // and its own landscape
  for (const x of r) expect([x.k, x.season, x.desc, x.time]).toEqual([x.k, true, true, true]);
});

test("a level is its season plus its own fields; a new level in an existing season just works", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("jamtland", true);
    const own = [T.road, T.grip[0], T.winter];
    LEVELS.proef = { name: "Proefbana", season: "vinter", seed: 5, desc: { nl: "x", en: "x", sv: "x" }, track: (a) => 140 + Math.sin(a * 3) * 30 };
    setLevel("proef", true);
    const got = [T.key, T.winter, T.grip[0] === SEASONS.vinter.grip[0], S.length === M, obstacles.length > 50, $("lNum").textContent];
    delete LEVELS.proef; setLevel("smaland", true);
    return { own, got };
  });
  expect(r.own).toEqual([0x9c8b72, 5.6, false]);
  expect(r.got[0]).toBe("proef");
  expect(r.got.slice(1, 5)).toEqual([true, true, true, true]);
  expect(r.got[5]).toMatch(/\/\d+$/);
});

test("the old season keys still choose the track; best laps from the shorter roads before are dropped", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.removeItem("rallyt-level"); localStorage.setItem("rallyt-theme", "fjall");
    localStorage.setItem("rallyt-best-fjall", "83.5"); localStorage.setItem("rallyt-best-jamtland", "41.2");
  });
  await page.reload();
  await inMenu(page);
  expect(await page.evaluate(() => [level, st.best, localStorage.getItem("rallyt-best-jamtland"), localStorage.getItem("rallyt-best-fjall")])).toEqual(["jamtland", null, null, null]);
});

test("the roads of Småland, Värmland, Jämtland and Dalarna go up and down, flat round Småland's and Värmland's start; a village, snowbanks and timber", async ({ page }) => {
  const r = await page.evaluate(() => ["smaland", "varmland", "jamtland", "dalarna"].map((k) => {
    setLevel(k, true);
    const ys = S.map((s) => s.y);
    return [k, Math.round(Math.max(...ys) - Math.min(...ys)), S.every((s, i) => Math.abs(heightAt(s.x, s.z, i) - s.y) < 1e-9)];
  }));
  for (const x of [r[0], r[1]]) { expect(x[1], x[0]).toBeGreaterThan(12); expect(x[1], x[0]).toBeLessThan(26); }
  expect(r[2][1]).toBeGreaterThan(20);
  expect(r[3][1]).toBeGreaterThan(10);
  expect(r.every(([, , onRoad]) => onRoad)).toBe(true); // the car's height on the road is the road's own height
  const d = await page.evaluate(() => ["smaland", "varmland"].map((k) => {
    setLevel(k, true); const n = (kind, f = () => true) => obstacles.filter((o) => o.kind === kind && f(o)), off = (o) => roadDist(o.x, o.z) - Math.min(o.hx || o.r, o.hz || o.r);
    return { flat: S.every((s, i) => (i > 0.08 * M && i < 0.93 * M) || s.y === 0), steep: Math.max(...S.map((s, i) => Math.abs(S[(i + 1) % M].y - s.y))) / (T.len / M),
      village: n("house", (o) => cityK[nearest(o.x, o.z, 0, M)]).map(off), banks: n("snowbank", (o) => o.hx === 1.2).map(off), logs: n("house", (o) => o.hz === 5.6).map(off) };
  }));
  for (const x of d) { expect(x.flat).toBe(true); expect(x.steep).toBeLessThan(0.15); }
  expect(d[0].village.length).toBeGreaterThan(12); for (const g of d[0].village) expect(g).toBeGreaterThan(8);
  expect(d[1].banks.length).toBeGreaterThan(500); for (const g of d[1].banks) expect(g).toBeGreaterThan(7.5);
  expect(d[1].logs.length).toBeGreaterThan(1); for (const g of d[1].logs) expect(g).toBeGreaterThan(13);
});

test("uphill costs speed, downhill gives it, and the car follows the road's height", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    // the steepest stretch up and down over the 20-odd metres the car coasts
    let up = 0, down = 0, best = 0, worst = 0;
    const k = Math.round(22 / Math.hypot(S[1].x - S[0].x, S[1].z - S[0].z));
    for (let i = 0; i < M; i++) { const d = S[(i + k) % M].y - S[i].y; if (d > best) { best = d; up = i; } if (d < worst) { worst = d; down = i; } }
    const coast = (i) => {
      place(i); st.vx = Math.sin(st.h) * 15; st.vz = Math.cos(st.h) * 15;
      run(90); return [Math.hypot(st.vx, st.vz), Math.abs(st.y - heightAt(st.x, st.z, st.idx))];
    };
    const [vUp, offUp] = coast(up), [vDown, offDown] = coast(down);
    return { vUp, vDown, offUp, offDown };
  });
  expect(r.vUp).toBeLessThan(r.vDown - 2); // some 13% at the steepest: about 1.2 m/s² each way
  expect(r.offUp).toBeLessThan(0.5);
  expect(r.offDown).toBeLessThan(0.5);
});

test("driving fast uphill, the car never sinks into the road", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const below = await page.evaluate(() => {
    let up = 0, best = 0;
    for (let i = 0; i < M; i++) { const d = S[(i + 40) % M].y - S[i].y; if (d > best) { best = d; up = i; } }
    place(up); let worst = 0;
    for (let k = 0; k < 60; k++) {
      const s = S[nearest(st.x, st.z, st.idx, 40)]; st.h = Math.atan2(s.tx, s.tz); st.vx = s.tx * 55; st.vz = s.tz * 55; // about 200 km/h, along the road
      run(1); worst = Math.max(worst, heightAt(st.x, st.z, st.idx) - st.y);
    }
    return worst;
  });
  expect(below).toBeLessThan(0.02);
});

test("driving fast downhill, the car stays on the road and does not float above it", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const above = await page.evaluate(() => {
    let down = 0, best = 0;
    for (let i = 0; i < M; i++) { const d = S[i].y - S[(i + 40) % M].y; if (d > best) { best = d; down = i; } }
    place(down); let worst = 0;
    for (let k = 0; k < 60; k++) {
      const s = S[nearest(st.x, st.z, st.idx, 40)]; st.h = Math.atan2(s.tx, s.tz); st.vx = s.tx * 55; st.vz = s.tz * 55;
      run(1); if (k >= 20) worst = Math.max(worst, st.y - heightAt(st.x, st.z, st.idx)); // after the jump of starting at full speed
    }
    return worst;
  });
  expect(above).toBeLessThan(0.05);
});

for (const [th, n] of [["smaland", 2], ["varmland", 2], ["jamtland", 2], ["dalarna", 4], ["abisko", 2], ["hogakusten", 2], ["trollhattan", 2]]) {
  test(`${th}: the road crosses the river on ${n} bridges, whose railings keep the car on the deck`, async ({ page }) => {
    await page.evaluate((th) => setLevel(th, true), th);
    await startAndGo(page);
    const r = await page.evaluate(() => {
      // the bridges (bridgeK), and under them the land well below the road
      const low = S.map((s) => groundY(s.x, s.z) < s.y - 2);
      const starts = [...bridgeK].map((v, i) => v && !bridgeK[(i + M - 1) % M] ? i : -1).filter((i) => i >= 0);
      const mid = starts.map((i) => { let n = 0; while (bridgeK[(i + n) % M]) n++; return (i + (n >> 1)) % M; });
      // drive across the first bridge: the car stays at deck height, high above the water
      place((mid[0] - 25 + M) % M); st.vx = Math.sin(st.h) * 18; st.vz = Math.cos(st.h) * 18;
      let minAbove = 1e9;
      run(120, () => { input.gas = 0.5; const s = S[st.idx]; if (low[st.idx]) minAbove = Math.min(minAbove, st.y - groundY(s.x, s.z)); });
      input.gas = 0;
      // steer hard off the side of the second bridge: the railing stops the car
      const b = mid[1], s = S[b];
      place(b); st.vx = s.nx * 20; st.vz = s.nz * 20;
      run(60);
      const lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
      return { bridges: starts.length, minAbove, lat, onDeck: Math.abs(st.y - S[st.idx].y) < 0.6 };
    });
    expect(r.bridges).toBe(n);
    expect(r.minAbove).toBeGreaterThan(1.5);
    expect(r.lat).toBeLessThan(W_HALF_RAIL);
    expect(r.onDeck).toBe(true);
  });
}
const W_HALF_RAIL = 10 / 2 + 3.4;

test("a lap counts on the mountain road too", async ({ page }) => {
  await page.evaluate(() => setLevel("jamtland", true));
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const go = () => { st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; };
    place(Math.floor(M / 2)); run(1);
    place(M - 3); go(); run(30);
    return [st.lap, st.laps.length, +localStorage.getItem("rallyt-lap-jamtland") > 0];
  });
  expect(r).toEqual([2, 1, true]);
});

for (const th of ["smaland", "jamtland"]) {
  test(`${th}: into the water shows a message, and a few seconds later the car is back on the road`, async ({ page }) => {
    await page.evaluate((th) => setLevel(th, true), th);
    await startAndGo(page);
    const r = await page.evaluate(() => {
      // open water off the road: a lake in summer, the river in the mountains
      let spot = null;
      for (let x = -400; x <= 400 && !spot; x += 4) for (let z = -300; z <= 300 && !spot; z += 4) {
        const i = nearest(x, z, 0, M / 2), s = S[i];
        if (Math.abs((x - s.x) * s.nx + (z - s.z) * s.nz) > W / 2 + 8 && waterAt(x, z) !== null) spot = { x, z, i };
      }
      place(spot.i); st.x = st.px = spot.x; st.z = st.pz = spot.z; st.vx = 8;
      run(2);
      const wet = [!document.getElementById("splash").hidden, st.sunk > 0];
      run(60, () => { input.gas = 1; }); // no control while in the water
      const stuck = Math.hypot(st.x - spot.x, st.z - spot.z) < 6;
      run(120); input.gas = 0;
      const s = S[st.idx], lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
      return { wet, stuck, back: lat < 1, hidden: document.getElementById("splash").hidden, sunk: st.sunk, running: st.running };
    });
    expect(r).toEqual({ wet: [true, true], stuck: true, back: true, hidden: true, sunk: 0, running: true });
    await expect(page.locator("#splash")).toBeHidden();
  });
}

test("the time of day belongs to the level: Abisko is night, with headlights, stars and northern lights", async ({ page }) => {
  const r = await page.evaluate(() => {
    const look = (k) => {
      setLevel(k, true); render(1, 1 / 60);
      return { night: T.time === "nacht", lamps: headLight.intensity > 0, sky: !!(sky && sky.userData.stars), aurora: !!(sky && sky.userData.aurora), dark: scene.background.getHSL({}).l < 0.15 };
    };
    return { day: look("smaland"), night: look("abisko") };
  });
  expect(r.day).toEqual({ night: false, lamps: false, sky: false, aurora: false, dark: false });
  expect(r.night).toEqual({ night: true, lamps: true, sky: true, aurora: true, dark: true });
  await expect(page.locator("#lDesc")).toHaveText("❄ Winter · 🌙 Night · Polar night under the northern lights");
});

test("Gotland: a summer evening with headlights, the sea with its stacks, stone walls and mills that turn into the wind", async ({ page }) => {
  await page.evaluate(() => setLevel("gotland", true));
  await expect(page.locator("#lDesc")).toHaveText("☀ Summer · 🌇 Dusk · A limestone coast, sea stacks and mills");
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const minX = Math.min(...S.map((s) => s.x));
    // the sea begins some 80 m past the road (minX: its easternmost point) and the stacks stand on the shore beyond it
    const stacks = obstacles.filter((o) => o.kind === "rock" && o.x < minX - 40), wall = obstacles.filter((o) => o.kind === "rock" && roadDist(o.x, o.z) < W / 2 + 7);
    const sea = waterAt(minX - 150, 0) != null;
    // every mill faces where the wind comes from (its sails on that side of the post), and turns faster in a gale
    const a = T.wind[0] * Math.PI / 180, fx = -Math.sin(a), fz = Math.cos(a), v = new THREE.Vector3();
    const facing = life.mills.every((m) => { m.getWorldPosition(v); const p = m.parent.position; return ((v.x - p.x) * fx + (v.z - p.z) * fz) > 1.5; });
    const turn = (ms) => { const w = T.wind; T.wind = [w[0], ms]; const m = life.mills[0], r0 = m.rotation.z; stepLife(0.5, 1, 0, 0); T.wind = w; return m.rotation.z - r0; };
    return { lamps: T.lamps > 0 && headLight.intensity > 0, sea, stacks: stacks.length, wall: wall.length, mills: life.mills.length, facing, calm: turn(1), gale: turn(15) };
  });
  expect(r).toMatchObject({ lamps: true, sea: true, mills: 4, facing: true });
  expect(r.stacks).toBeGreaterThan(2); // most stand in the water
  expect(r.wall).toBeGreaterThan(30);
  expect(r.calm).toBeGreaterThan(0);
  expect(r.gale).toBeGreaterThan(r.calm * 3);
});

test("Trollhättan: headlights in the rain and mist, with the lock and waterfall beside the bridges", async ({ page }) => {
  await backTo(page, "Trollhättan");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Göta älv, sluizen en waterval in de mist"],
    ["sv", "Göta älv, slussar och fall i dimman"],
    ["en", "Göta älv, locks and falls in the mist"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  await startAndGo(page);
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const crossings = S.filter((s, i) => bridgeK[i] && waterAt(s.x, s.z) !== null);
    const lock = world.getObjectByName("canalLock"), falls = life.falls;
    const bounds = new THREE.Box3().setFromObject(lock);
    const clear = S.every((s) => bounds.distanceToPoint(new V3(s.x, lock.position.y, s.z)) > W / 2 + 3.5);
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    return {
      raining: rain.visible, lamps: headLight.intensity > 0, mist: scene.fog.far < SEASONS.host.fog[1] && skyU.uSunK.value === 0,
      lockInWater: waterAt(lock.position.x, lock.position.z) !== null, clear,
      fallsIntoRiver: waterAt(falls.x, falls.z) !== null && groundY(falls.x, falls.z) < falls.y,
      town: ['townHouses', 'carFactory'].every((n) => !!world.getObjectByName(n)),
      lockDistance: Math.min(...crossings.map((s) => distance(lock.position, s))),
      fallsDistance: Math.min(...crossings.map((s) => distance(falls, s))),
      roar: Math.max(...crossings.map((s) => fallsNear(s.x, s.z)))
    };
  });
  expect(r).toMatchObject({ raining: true, lamps: true, mist: true, lockInWater: true, clear: true, fallsIntoRiver: true, town: true });
  expect(r.lockDistance).toBeLessThan(80);
  expect(r.fallsDistance).toBeLessThan(110);
  expect(r.roar).toBeGreaterThan(0.35);
});

test("Roslagen: a 10 km stage up the archipelago coast, with skerries, boathouses, sailing boats and a lighthouse at the finish", async ({ page }) => {
  await backTo(page, "Roslagen");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Scherenkust, boothuizen en een vuurtoren"],
    ["sv", "Skärgårdskust, sjöbodar och en fyr"],
    ["en", "Archipelago coast, boathouses and a lighthouse"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  await expect(page.locator("#lLen")).toContainText("10");
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const minX = Math.min(...S.map((s) => s.x)), lh = world.getObjectByName("lighthouse"), fin = S[T.fin];
    // between its inland loops the road keeps coming back to the shore: a good share of it lies within 300 m of the sea
    const shore = S.filter((s) => [110, 200, 300].some((d) => waterAt(s.x - d, s.z) != null)).length / M;
    const boathouses = obstacles.filter((o) => o.kind === "house" && waterAt(o.x - 25, o.z) != null).length;
    const beam = life.beacon.rotation.y; stepLife(1, 1, 0, 0);
    const boat = life.boats[0], at = boat.g.position.clone(), clock = Date.now, t0 = clock();
    Date.now = () => t0 + 2000; stepLife(1, 2, 0, 0); Date.now = clock; // the boats sail by the clock: two seconds on
    return {
      stage: T.stage, len: T.len, sea: waterAt(minX - 300, 0) != null, shore, boathouses, boats: life.boats.length,
      boatsAfloat: life.boats.every((b) => waterAt(b.g.position.x, b.g.position.z) != null),
      lighthouse: Math.hypot(lh.position.x - fin.x, lh.position.z - fin.z), lhDry: waterAt(lh.position.x, lh.position.z) == null,
      turns: life.beacon.rotation.y !== beam, sails: boat.g.position.distanceTo(at) > 0, tunnels: T.tunnels.length
    };
  });
  expect(r).toMatchObject({ stage: true, sea: true, boatsAfloat: true, lhDry: true, turns: true, sails: true, tunnels: 1 });
  expect(r.len).toBeGreaterThan(10000);
  expect(r.shore).toBeGreaterThan(0.2);
  expect(r.boathouses).toBeGreaterThan(5);
  expect(r.boats).toBeGreaterThan(2);
  expect(r.lighthouse).toBeLessThan(120);
});

test("Tännforsen: the whole river falls over a cliff in front of the road, with a rainbow from downstream", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("tannforsen", true);
    const F = life.falls, at = (d, side = 0) => [F.x + F.dx * d + F.dz * side, F.z + F.dz * d - F.dx * side]; // d metres downstream
    const bow = (d) => { [camera.position.x, camera.position.z] = at(d); stepFalls(3); return F.rainbow.visible; };
    // the view from the road that comes up to the first bridge: no tree or house in the way
    const first = S.findIndex((s, i) => bridgeK[i]), s = S[first - Math.round(100 / (T.len / M))], l = Math.hypot(F.x - s.x, F.z - s.z);
    const inView = obstacles.filter((o) => ["tree", "house"].includes(o.kind) && (() => {
      const a = ((o.x - s.x) * (F.x - s.x) + (o.z - s.z) * (F.z - s.z)) / l, b = Math.abs((o.x - s.x) * (F.z - s.z) - (o.z - s.z) * (F.x - s.x)) / l;
      return a > 10 && a < l && b < 6;
    })()).length;
    const bridges = []; for (let i = 1; i < M; i++) if (bridgeK[i] && !bridgeK[i - 1]) {
      let clear = null; // the least height over real water under this bridge
      for (let j = i; bridgeK[j]; j++) { const w = waterAt(S[j].x, S[j].z); if (w !== null) clear = Math.min(clear ?? 1e9, S[j].y - w); }
      bridges.push(clear);
    }
    return {
      h: F.h, above: waterAt(...at(-15)) - F.y, below: waterAt(...at(15)) - F.y, landUp: groundY(...at(-20, 32)) - F.y, landDown: groundY(...at(20, 32)) - F.y,
      bow: [bow(100), bow(-100)], near: fallsNear(F.x, F.z), inView, bridges, dist: Math.hypot(F.x - S[first].x, F.z - S[first].z)
    };
  });
  expect(r.above).toBeGreaterThan(r.h - 0.5);
  expect(r.below).toBeLessThan(0.5);
  expect(r.landUp - r.landDown).toBeGreaterThan(18);
  expect(r.bow).toEqual([true, false]);
  expect(r.near).toBe(1);
  expect(r.inView).toBe(0);
  expect(r.dist).toBeLessThan(160);
  expect(r.bridges.length).toBe(2);
  for (const y of r.bridges) { expect(y).not.toBeNull(); expect(y).toBeGreaterThan(2); } // the decks clear the water, also above the fall
  // a car driven from below at the cliff beside the water is stopped by the rock
  await startAndGo(page);
  const past = await page.evaluate(() => {
    windNow = () => ({ x: 0, z: 0, ms: 0 });
    const F = life.falls, out = [];
    for (const side of [-34, 34]) {
      const x = F.x + F.dx * 40 + F.dz * side, z = F.z + F.dz * 40 - F.dx * side;
      Object.assign(st, { x, z, h: Math.atan2(-F.dx, -F.dz), vx: -F.dx * 25, vz: -F.dz * 25, w: 0, sunk: 0, air: 0, vy: 0, idx: nearest(x, z, 0, M) });
      let far = 1e9;
      run(180, () => { input.gas = 1; far = Math.min(far, (st.x - F.x) * F.dx + (st.z - F.z) * F.dz); });
      out.push(far);
    }
    input.gas = 0; return out;
  });
  for (const far of past) { // on both banks: up to the cliff, and not through it
    expect(far).toBeGreaterThan(0);
    expect(far).toBeLessThan(15);
  }
});

test("Falun: a night lap down a spiral into the copper mine and up another", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Falun");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "In een spiraal van lampen de kopermijn in"],
    ["sv", "Ner i koppargruvan längs en spiral av lampor"],
    ["en", "Down a spiral of lamps into the copper mine"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const step = T.len / M, P = T.pit, ys = S.map((s) => s.y), low = ys.indexOf(Math.min(...ys));
    let steep = 0; for (let i = 0; i < M; i++) steep = Math.max(steep, Math.abs(S[(i + 1) % M].y - S[i].y) / step);
    // the land beside the road is the road's height, further out the terraces go down to the floor
    const beside = S.every((s, i) => tunnelK[i] || shelterK[i] || [-1, 1].every((k) => Math.abs(groundY(s.x + s.nx * 9 * k, s.z + s.nz * 9 * k) - s.y) < 2.5));
    const onRoad = obstacles.filter((o) => !["wall", "elk", "pole"].includes(o.kind) && inPit(o.x, o.z) && roadDist(o.x, o.z) < W / 2 + 3).map((o) => o.kind);
    const people = life.people.list.filter((p) => inPit(p.x, p.z)).length, trees = obstacles.filter((o) => o.kind === "tree" && Math.hypot(o.x - P.x, o.z - P.z) < P.r).length;
    const pools = P.pools.map(([x, z]) => waterAt(P.x + x, P.z + z));
    return { len: T.len, lamps: T.lamps, deep: ys[low], u: low / M, steep, beside, onRoad, people, trees, pools, rim: groundY(P.yard.x, P.yard.z), wheel: life.wheel.children.length, smoke: life.smoke.length,
      names: ["headframe", "mineHall", "wheelFrame", "oreWagons", "mineLamps", "roastHeap"].filter((n) => !world.getObjectByName(n)) };
  });
  expect(r).toMatchObject({ lamps: 1, beside: true, onRoad: [], people: 0, trees: 0, wheel: 1, names: [] });
  expect(r.len).toBeGreaterThan(6000);
  expect(r.deep).toBeLessThan(-50);
  expect(r.steep).toBeLessThan(0.14);
  expect(Math.abs(r.rim)).toBeLessThan(0.5);
  for (const y of r.pools) expect(y).toBeCloseTo(-52 + 0.08, 1);
  expect(r.smoke).toBeGreaterThan(5);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60); windNow = () => ({ x: 0, z: 0, ms: 0 });
    const P = T.pit, out = {}, a = Math.round(0.47 * M), b = Math.round(0.78 * M);
    // down the first spiral, over the floor and up the second, on the road all the way
    place(a); let low = 0, off = 0, steps = 0;
    while (st.idx < b && steps < 9000) run(30, () => {
      const q = S[(st.idx + 7) % M], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; steps++;
      input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); input.gas = Math.hypot(st.vx, st.vz) < 14 ? 1 : 0;
      low = Math.min(low, heightAt(st.x, st.z, st.idx)); off = Math.max(off, roadDist(st.x, st.z));
    });
    input.gas = input.steer = 0; out.through = st.idx >= b; out.low = low; out.off = off;
    // over the edge: down the terraces, still in one piece and drivable
    const c = Math.round(0.53 * M), s = S[c], k = s.nx * (P.x - s.x) + s.nz * (P.z - s.z) > 0 ? 1 : -1, y0 = s.y;
    place(c); st.x += s.nx * k * 9 + s.tx * 3; st.z += s.nz * k * 9 + s.tz * 3; st.h = Math.atan2(s.nx * k, s.nz * k); st.vx = s.nx * k * 14; st.vz = s.nz * k * 14;
    run(240, () => { input.gas = 0.6; }); input.gas = 0; out.fell = y0 - heightAt(st.x, st.z, st.idx); out.sane = [st.x, st.z, st.vx, st.vz].every(Number.isFinite);
    // into a pool: the car sinks and comes back on the road
    place(Math.round(0.6 * M)); st.x = P.x + P.pools[0][0]; st.z = P.z + P.pools[0][1]; let sunk = false; run(30, () => { if (st.sunk) sunk = true; });
    run(Math.ceil(SUNK_TIME * 60) + 60); out.pool = sunk && !st.sunk && roadDist(st.x, st.z) < 5;
    return out;
  });
  expect(d).toMatchObject({ through: true, sane: true, pool: true });
  expect(d.low).toBeLessThan(-50);
  expect(d.off).toBeLessThan(8.5);
  expect(d.fell).toBeGreaterThan(4);
});

test("Öland: a stage over the long, high bridge to the island of windmills and its tall lighthouse", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Öland");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Over de hoge brug naar het eiland van de molens"],
    ["sv", "Över den höga bron till väderkvarnarnas ö"],
    ["en", "Over the high bridge to the island of windmills"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const step = T.len / T.fin, on = S.map((s, i) => i).filter((i) => bridgeK[i]), a = on[0], b = on[on.length - 1], hx = (o) => o.hx || o.r, hz = (o) => o.hz || o.r;
    const over = on.filter((i) => i > a + 120 / step && i < b - 120 / step), sea = waterAt(S[over[0]].x, S[over[0]].z);
    let steep = 0; for (let i = 1; i < M; i++) steep = Math.max(steep, Math.abs(S[i].y - S[i - 1].y) / step);
    // water on both sides, all along the bridge, and as far as you can see to the north
    const wet = over.every((i) => [-300, -20, 0, 20].every((o) => waterAt(S[i].x + S[i].nx * o, S[i].z + S[i].nz * o) === sea));
    const ends = [a, b].map((i) => S[i].y - groundY(S[i].x, S[i].z)); // the bridge begins and ends on the land
    // what stands on the island: clear of the road, on dry land
    const rim = (o) => Math.min(...[-1, 0, 1].flatMap((p) => [-1, 0, 1].map((q) => { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); return roadDist(o.x + p * hx(o) * c + q * hz(o) * s, o.z - p * hx(o) * s + q * hz(o) * c); })));
    const houses = obstacles.filter((o) => o.kind === "house"), light = world.getObjectByName("tallLight"), e = S[M - 1];
    const onBridge = obstacles.filter((o) => !["post", "pole"].includes(o.kind) && on.some((i) => Math.hypot(S[i].x - o.x, S[i].z - o.z) < 10)).length;
    return { one: b - a + 1 === on.length, len: T.len, bridge: on.length * step, high: Math.max(...over.map((i) => S[i].y - sea)), low: Math.min(...over.map((i) => S[i].y - sea)), steep, wet, ends, onBridge,
      gust: over.every((i) => shelterK[i] < 0) && S.every((s, i) => bridgeK[i] || !shelterK[i]), gap: Math.min(...houses.map(rim)), dry: houses.every((o) => waterAt(o.x, o.z) == null),
      mills: life.mills.length, sheep: life.animals.filter((q) => q.g.name === "sheep").length, boats: life.boats.length, afloat: life.boats.every((q) => waterAt(q.x, q.z) != null),
      ahead: ((light.position.x - e.x) * e.tx + (light.position.z - e.z) * e.tz) / Math.hypot(light.position.x - e.x, light.position.z - e.z), beyond: waterAt(e.x + e.tx * 260, e.z + e.tz * 260) != null,
      names: ["soundGirder", "soundPiers", "ruin", "limestone", "junipers", "lantern"].filter((n) => !world.getObjectByName(n)) };
  });
  expect(r).toMatchObject({ one: true, wet: true, onBridge: 0, gust: true, dry: true, afloat: true, beyond: true, names: [] });
  expect(r.len).toBeGreaterThan(9000);
  expect(r.bridge).toBeGreaterThan(1000);
  expect(r.high).toBeGreaterThan(20);
  expect(r.low).toBeGreaterThan(3.5);
  expect(r.steep).toBeLessThan(0.1);
  for (const y of r.ends) expect(Math.abs(y)).toBeLessThan(1.5);
  expect(r.gap).toBeGreaterThan(9);
  expect(r.mills).toBeGreaterThan(18);
  expect(r.sheep).toBeGreaterThan(45);
  expect(r.boats).toBeGreaterThan(8);
  expect(r.ahead).toBeGreaterThan(0.99);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60);
    const a = bridgeK.indexOf(1), b = bridgeK.lastIndexOf(1), out = {}, still = windNow;
    // over the bridge, up and down, in its wind: on the deck all the way, high over the water
    place(a - 20); let off = 0, float = 0, steps = 0;
    while (st.idx < b + 10 && steps < 9000) run(30, () => {
      const q = S[st.idx + 7], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; steps++;
      input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); input.gas = Math.hypot(st.vx, st.vz) < 30 ? 1 : 0;
      off = Math.max(off, roadDist(st.x, st.z)); float = Math.max(float, Math.abs(st.y - heightAt(st.x, st.z, st.idx)));
    });
    input.gas = input.steer = 0; Object.assign(out, { across: st.idx >= b, off, float });
    // the wind up there: harder than over the land, across the road
    const m = (a + b) >> 1; out.harder = windNow(m).ms / windNow(b + 200).ms; { const w = windNow(m), s = S[m]; out.side = Math.abs(w.x * s.nx + w.z * s.nz) / w.ms; }
    // hard into the railing: the car stays up on the bridge
    windNow = () => ({ x: 0, z: 0, ms: 0 });
    const s = S[m]; place(m); st.vx = s.nx * 22 + s.tx * 10; st.vz = s.nz * 22 + s.tz * 10; run(120); out.rail = Math.abs((st.x - S[st.idx].x) * S[st.idx].nx + (st.z - S[st.idx].z) * S[st.idx].nz); out.dry = !st.sunk;
    // sheep run from a car that comes at them
    const f = life.animals.find((q) => q.g.name === "sheep"), o = f.o; render(1, 1 / 60);
    const i = nearest(o.x, o.z, 0, M), p = S[i], l = Math.hypot(o.x - p.x, o.z - p.z), ux = (o.x - p.x) / l, uz = (o.z - p.z) / l;
    place(i); st.x = o.x - ux * 12; st.z = o.z - uz * 12; st.h = Math.atan2(ux, uz); st.vx = ux * 6; st.vz = uz * 6;
    run(60, () => { input.gas = 0.5; }); input.gas = 0; out.ran = Math.hypot(o.fx || 0, o.fz || 0); windNow = still;
    return out;
  });
  expect(d).toMatchObject({ across: true, dry: true });
  expect(d.off).toBeLessThan(7);
  expect(d.float).toBeLessThan(1);
  expect(d.harder).toBeGreaterThan(1.4);
  expect(d.side).toBeGreaterThan(0.9);
  expect(d.rail).toBeLessThan(8.5);
  expect(d.ran).toBeGreaterThan(2);
});

test("Kiruna's train keeps to the race clock on every screen, and hits a car also when a slow device catches up", async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = {}; setLevel("kiruna", true); startRace(true); run(60 * 30);
    // your own race, paused: the train stands still, also with the settings or the controls open from there
    const t0 = trainTime(); pause(); out.pause = trainTime() - t0; run(60);
    openSettings("pauseCard"); run(60); out.settings = trainTime() - t0; closeSettings();
    openHelp("pauseCard"); run(60); out.help = trainTime() - t0; closeHelp(); resume();
    run(60); out.on = trainTime() - t0;
    // a car across the track, and a frame that takes a quarter of a second: every step sees the train at its own moment
    const s = (trainTime() + 0.02) * 24 + 1.2, q = railPos(s);
    st.x = q.x; st.z = q.z; st.h = Math.atan2(q.tx, q.tz) + Math.PI / 2; st.vx = st.vz = 0; st.y = heightAt(st.x, st.z, st.idx = nearest(st.x, st.z, 0, M / 2)); repairCar();
    const x = [], real = trainBoxes; trainBoxes = (sec) => { x.push(sec); real(sec); };
    acc = 0.25; clock(0.25); playSteps(); trainBoxes = real;
    out.gaps = x.slice(1).map((v, i) => v - x[i]); out.speed = st.vx * q.tx + st.vz * q.tz; out.hurt = st.dmg.f + st.dmg.r + st.dmg.l + st.dmg.rt;
    return out;
  });
  for (const k of ["pause", "settings", "help"]) expect(r[k], k).toBeCloseTo(0, 5);
  expect(r.on).toBeCloseTo(1, 1);
  expect(r.gaps.length).toBeGreaterThan(12);
  for (const g of r.gaps) expect(g).toBeCloseTo(1 / 60, 4);
  expect(r.speed).toBeGreaterThan(5); // shoved along with the train, not just pushed aside
  expect(r.hurt).toBeGreaterThan(0);
});

test("the land beside a jump comes up with the road, on every level with jumps", async ({ page }) => {
  test.setTimeout(120000);
  const gaps = await page.evaluate(() => Object.keys(LEVELS).filter((k) => LEVELS[k].jumps).flatMap((k) => {
    setLevel(k, true);
    return T.jumps.map((u) => Math.round(u * M)).filter((i) => !bridgeK[i]).map((i) => { const s = S[i], d = W / 2 + 3.6; return [k, Math.max(...[-d, d].map((o) => Math.abs(s.y - groundY(s.x + s.nx * o, s.z + s.nz * o))))]; });
  }));
  expect(gaps.length).toBeGreaterThan(4);
  for (const [k, gap] of gaps) expect(gap, k).toBeLessThan(0.3);
});

test("the sea shows from the road on Höga Kusten and Roslagen: between groups of trees, over granite and junipers", async ({ page }) => {
  const r = await page.evaluate(() => ["hogakusten", "roslagen"].map((k) => {
    setLevel(k, true); let near = 0, seen = 0;
    const sea = waterAt(Math.min(...S.map((p) => p.x)) - 300, 0); // its level: a lake or the river lies at another
    const trees = obstacles.filter((o) => o.kind === "tree");
    for (let i = 0; i < M; i += 10) {
      const s = S[i]; if (tunnelK[i] || s.x > Math.min(...S.map((p) => p.x)) + 60) continue; // beside the coast
      near++;
      for (let a = -6; a <= 6; a++) { // looking east
        const c = -Math.cos(a / 10), q = Math.sin(a / 10); let top = -9, hit = 0;
        for (let d = 14; d < 330 && !hit; d += 6) { const x = s.x + c * d, z = s.z + q * d, e = (Math.max(groundY(x, z), waterAt(x, z) ?? -99) - s.y - 2) / d; if (waterAt(x, z) === sea && e >= top) hit = d; top = Math.max(top, e); }
        if (hit && !trees.some((o) => { const x = o.x - s.x, z = o.z - s.z, f = x * c + z * q; return f > 4 && f < hit && Math.abs(x * q - z * c) < 2; })) { seen++; break; }
      }
    }
    const groups = trees.filter((o) => o.x < Math.min(...S.map((p) => p.x)) + 20 && roadDist(o.x, o.z) > 8).length;
    return [k, near, seen / near, groups, (({ userData, count }) => userData.all ?? count)(world.getObjectByName("junipers")), life.boats.length, life.boats.every((b) => waterAt(b.g.position.x, b.g.position.z) != null)];
  }));
  for (const [k, near, seen, groups, junipers, boats, afloat] of r) { expect(near, k).toBeGreaterThan(8); expect(seen, k).toBeGreaterThan(0.45); expect(groups, k).toBeGreaterThan(40); expect(junipers, k).toBeGreaterThan(60); expect(boats, k).toBeGreaterThan(5); expect(afloat, k).toBe(true); }
});

test("Torsby: a night stage between snowbanks, past bonfires and torches, over the ice and three jumps", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Torsby");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Nachtetappe: sneeuwwallen, kampvuren en fakkels"],
    ["sv", "Nattsträcka: snövallar, eldar och marschaller"],
    ["en", "Night stage: snowbanks, bonfires and torches"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    const step = T.len / T.fin, banks = obstacles.filter((o) => o.kind === "snowbank" && o.hx === 1.2); let steep = 0;
    for (let i = 1; i < M; i++) steep = Math.max(steep, Math.abs(S[i].y - S[i - 1].y) / step);
    const at = banks.map((o) => nearest(o.x, o.z, 0, M)), fires = life.fires.map((f) => f.g.position);
    const straw = obstacles.filter((o) => o.kind === "straw"), people = obstacles.filter((o) => o.kind === "person");
    return { len: T.len, steep, banks: banks.length, onBridge: at.filter((i) => bridgeK[i]).length, near: Math.min(...banks.map((o) => roadDist(o.x, o.z) - 1.2)),
      inPen: banks.filter((b) => straw.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < 1.5)).length,
      fires: fires.length, fireGap: Math.min(...fires.map((p) => roadDist(p.x, p.z))), burnt: Math.min(...fires.flatMap((p) => people.map((o) => Math.hypot(o.x - p.x, o.z - p.z)))),
      inTrees: fires.filter((p) => obstacles.some((o) => o.kind === "tree" && Math.hypot(o.x - p.x, o.z - p.z) < 1.5)).length,
      logs: obstacles.filter((o) => o.kind === "house" && o.hz === 5.6).map((o) => roadDist(o.x, o.z) - o.hx), torches: (({ userData, count }) => userData.all ?? count)(world.getObjectByName("torches")), ice: iceK.reduce((a, v) => a + v, 0) * step,
      stuck: obstacles.filter((o) => o.kind === "house" && o.hx && straw.some((q) => Math.hypot(o.x - q.x, o.z - q.z) < 2.5)).length };
  });
  expect(r).toMatchObject({ onBridge: 0, inPen: 0, inTrees: 0, stuck: 0 });
  expect(r.len).toBeGreaterThan(8000);
  expect(r.steep).toBeLessThan(0.22);
  expect(r.banks).toBeGreaterThan(1200);
  expect(r.near).toBeGreaterThan(8); // the road and its verge stay free
  expect(r.fires).toBeGreaterThan(8); expect(r.fireGap).toBeGreaterThan(17); expect(r.burnt).toBeGreaterThan(3);
  expect(r.logs.length).toBeGreaterThan(2); for (const g of r.logs) expect(g).toBeGreaterThan(13);
  expect(r.torches).toBeGreaterThan(80);
  expect(r.ice).toBeGreaterThan(600);
  const d = await page.evaluate(() => {
    const out = {}, lat = () => { const c = S[st.idx]; return Math.abs((st.x - c.x) * c.nx + (st.z - c.z) * c.nz); };
    T.wind = [0, 0];
    // off the road at an angle: the bank holds the car, slows it and hardly hurts it
    startRace(true); run(300); const i = Math.round(0.12 * M), s = S[i]; place(i); st.h = Math.atan2(s.tx, s.tz) + 0.35; st.vx = Math.sin(st.h) * 25; st.vz = Math.cos(st.h) * 25;
    let far = 0; run(150, () => { far = Math.max(far, lat()); }); out.far = far; out.speed = Math.hypot(st.vx, st.vz); out.hurt = Math.max(st.dmg.f, st.dmg.r, st.dmg.l, st.dmg.rt);
    // the three jumps: the car flies, lands and drives on
    out.air = T.jumps.map((u) => {
      startRace(true); run(300); const a = Math.round((u - 0.012) * M), q = S[a]; place(a); st.vx = q.tx * 36; st.vz = q.tz * 36; let n = 0, off = 0;
      run(200, () => { const c = S[Math.min(M - 1, st.idx + 8)], e = Math.atan2(c.x - st.x, c.z - st.z) - st.h; input.gas = 0.8; input.steer = Math.max(-1, Math.min(1, 3 * Math.atan2(Math.sin(e), Math.cos(e)))); if (st.air) n++; off = Math.max(off, lat()); });
      input.gas = input.steer = 0; return [n, off];
    });
    return out;
  });
  expect(d.far).toBeLessThan(11);
  expect(d.speed).toBeLessThan(20);
  expect(d.hurt).toBeLessThan(0.35);
  for (const [n, off] of d.air) { expect(n).toBeGreaterThan(20); expect(off).toBeLessThan(6); }
});

test("Bohuslän: a stage in an autumn storm, waves over the causeway, the drawbridge and the fishing villages", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Bohuslän");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Herfststorm: golven slaan over de dam"],
    ["sv", "Höststorm: vågor slår över vägbanken"],
    ["en", "Autumn storm: waves break over the causeway"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    const step = T.len / T.fin, i0 = Math.round(0.35 * M), i1 = Math.round(0.445 * M), wet = []; let steep = 0;
    for (let i = i0; i < i1; i += 5) for (const k of [-1, 1]) wet.push(waterAt(S[i].x + S[i].nx * 25 * k, S[i].z + S[i].nz * 25 * k) != null);
    for (let i = 1; i < M; i++) steep = Math.max(steep, Math.abs(S[i].y - S[i - 1].y) / step);
    const J = S[Math.round(T.bascule * M)], houses = obstacles.filter((o) => o.kind === "house"), towers = houses.filter((o) => Math.hypot(o.x - J.x, o.z - J.z) < 9);
    return { len: T.len, wet: wet.filter(Boolean).length / wet.length, steep, towers: towers.map((o) => roadDist(o.x, o.z) - o.hx), gap: Math.min(...houses.filter((o) => !towers.includes(o)).map((o) => roadDist(o.x, o.z) - Math.hypot(o.hx || o.r, o.hz || 0))),
      homes: (({ userData, count }) => userData.all ?? count)(world.getObjectByName("villageWalls")), dry: houses.filter((o) => !towers.includes(o) && o.kind === "house" && waterAt(o.x, o.z) != null).length, boats: life.boats.length,
      crowd: obstacles.filter((o) => o.kind === "straw" && Math.hypot(o.x - J.x, o.z - J.z) < 60).length, both: [surfSpots.filter((w) => w.off).length, surfSpots.filter((w) => !w.off).length],
      stuck: houses.filter((o) => o.hx && obstacles.some((q) => q.kind === "straw" && Math.hypot(o.x - q.x, o.z - q.z) < Math.hypot(o.hx, o.hz) + 0.5)).length,
      names: ["bascule", "basculeDeck", "villageWindows", "surf", "lighthouse", "causeway"].filter((n) => !world.getObjectByName(n)) };
  });
  expect(r).toMatchObject({ names: [], boats: 0, crowd: 0, dry: 0, stuck: 0 });
  expect(r.len).toBeGreaterThan(8000);
  expect(r.wet).toBeGreaterThan(0.95);
  expect(r.steep).toBeLessThan(0.25);
  expect(r.towers.length).toBe(2);
  for (const g of r.towers) expect(g).toBeGreaterThan(6); // clear of the road's 5 m
  expect(r.gap).toBeGreaterThan(8);
  expect(r.homes).toBeGreaterThan(40);
  expect(Math.min(...r.both)).toBeGreaterThan(15);
  const d = await page.evaluate(() => {
    const out = {}, wave = (w, ms) => { // drive straight on at `ms` m/s, so as to be at wave spot w when it lies over the road; how far the car is pushed
      startRace(true); run(300); const s0 = S[w.i], lead = 0.8, i = w.i - Math.round(ms * lead / (T.len / T.fin)), s = S[i];
      place(i); st.h = Math.atan2(s.tx, s.tz); st.vx = s.tx * ms; st.vz = s.tz * ms;
      let t0 = (SURF_IN + SURF_OUT) / 2 - lead - w.ph; surfTime = () => t0; input.gas = 0.7;
      const lat = () => { const q = S[st.idx]; return ((st.x - q.x) * q.nx + (st.z - q.z) * q.nz) * w.side; };
      let far = 0, k = 0; run(150, () => { t0 += STEP; far = Math.min(far, lat()); const v = surfAt(st.x, st.z, st.idx); if (v) k = Math.max(k, v.k); }); input.gas = 0;
      return { far, k, sunk: !!st.sunk, s0: s0.y };
    };
    const real = surfTime, wind = T.wind; T.wind = [300, 0];
    startRace(true); run(60 * 10); out.clock = real(); mode = "menu"; out.day = real(); mode = "race";
    const over = surfSpots.filter((w) => !w.off), shore = surfSpots.filter((w) => w.off), all = surfSpots;
    surfSpots = [over[8]]; out.slow = wave(over[8], 14); out.fast = wave(over[8], 45);
    surfSpots = [shore[12]]; out.shore = wave(shore[12], 25).k;
    // the whole causeway in the storm, steering along the road: the jump over the drawbridge, and still on it at the far shore
    surfSpots = all; surfTime = real; T.wind = wind; startRace(true); run(300); place(Math.round(0.33 * M)); let air = 0, hits = 0, was = false, off = 0, n = 0;
    while (st.idx < 0.46 * M && n++ < 60 * 60) {
      const q = S[Math.min(M - 1, st.idx + 9)], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; input.gas = 1; input.steer = Math.max(-1, Math.min(1, 3 * Math.atan2(Math.sin(e), Math.cos(e)))); run(1);
      const hit = st.waveT === 1; if (hit && !was) hits++; was = hit; if (st.air) air++;
      const c = S[st.idx]; off = Math.max(off, Math.abs((st.x - c.x) * c.nx + (st.z - c.z) * c.nz));
    }
    input.gas = input.steer = 0;
    return Object.assign(out, { across: st.idx >= 0.46 * M, air, hits, off, secs: n / 60, sunk: !!st.sunk });
  });
  expect(d.clock).toBeGreaterThan(5); expect(d.clock).toBeLessThan(11); // the race clock, and in the menu the time of day
  expect(d.slow.k).toBeGreaterThan(0.8); expect(d.fast.k).toBeGreaterThan(0.8);
  for (const w of [d.slow, d.fast]) { expect(w.far).toBeLessThan(-0.3); expect(w.far).toBeGreaterThan(-4.5); expect(w.sunk).toBe(false); } // shoved away from the sea, not off the causeway
  expect(d.shore).toBe(0);
  expect(d).toMatchObject({ across: true, sunk: false });
  expect(d.air).toBeGreaterThan(20);
  expect(d.hits).toBeGreaterThan(0);
  expect(d.off).toBeLessThan(6.5);
});

test("Kiruna: a winter stage in full sun beside the ore train, over the railway and past the iron mountain", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Kiruna");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Race de ertstrein in de winterzon"],
    ["sv", "Kör ikapp malmtåget i vintersolen"],
    ["en", "Race the ore train in the winter sun"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    const on = S.map((s, i) => i).filter((i) => bridgeK[i]), X = RAIL.cross, step = T.len / T.fin, along = [];
    for (let i = Math.round(0.13 * M); i < 0.26 * M; i++) along.push([railD(S[i].x, S[i].z), S[i].y - RAIL.y]);
    const free = obstacles.filter((o) => !["train"].includes(o.kind) && !(o.kind === "post" && bridgeK[nearest(o.x, o.z, 0, M)]) && railD(o.x, o.z) < 1.8 && railS > 2 && railS < RAIL.len - 2);
    let steep = 0; for (let i = 1; i < M; i++) steep = Math.max(steep, Math.abs(S[i].y - S[i - 1].y) / step);
    // the iron mountain: nowhere a straight cut in its terraces
    let cut = 0; for (let x = -150; x <= 150; x += 10) for (let z = -150; z < 150; z += 1) cut = Math.max(cut, Math.abs(groundY(T.ore.x + x, T.ore.z + z + 1) - groundY(T.ore.x + x, T.ore.z + z)));
    const houses = obstacles.filter((o) => o.kind === "house"), O = T.ore, big = groundY(O.x, O.z) - S[0].y;
    return { len: T.len, cut, one: on.length === on[on.length - 1] - on[0] + 1 && on.includes(X.i), room: S[X.i].y - RAIL.y, bridge: on.length * step, steep,
      beside: [Math.min(...along.map((a) => a[0])), Math.max(...along.map((a) => a[0]))], level: Math.max(...along.map((a) => Math.abs(a[1]))),
      bed: Math.max(...RAIL.pts.slice(1, -1).map((p) => Math.abs(groundY(p.x, p.z) + 0.6 - RAIL.y))), free: free.map((o) => o.kind),
      gap: Math.min(...houses.map((o) => roadDist(o.x, o.z) - o.r)), big, snow: snow.visible,
      names: ["railBed", "rails", "sleepers", "railMasts", "railPortals", "railPiers", "locos", "wagons", "oreWorks", "chapel"].filter((n) => !world.getObjectByName(n)) };
  });
  expect(r).toMatchObject({ one: true, free: [], snow: false, names: [] });
  expect(r.len).toBeGreaterThan(9000);
  expect(r.room).toBeGreaterThan(7.5); // the train and its wire pass under the deck
  expect(r.bridge).toBeLessThan(90);
  expect(r.steep).toBeLessThan(0.2);
  expect(r.beside[0]).toBeGreaterThan(24); expect(r.beside[1]).toBeLessThan(28);
  expect(r.level).toBeLessThan(0.7);
  expect(r.bed).toBeLessThan(0.4);
  expect(r.gap).toBeGreaterThan(9);
  expect(r.big).toBeGreaterThan(100);
  expect(r.cut).toBeLessThan(6);
  const d = await page.evaluate(() => {
    const cars = life.train.cars, seen = () => cars.filter((c) => c.o.x < 1e5), out = {};
    startRace(true); run(4 * 60); out.start = trainTime() < 0; // not there yet: it follows the race clock
    stepTrain(trainTime()); out.none = seen().length;
    run(60 * 40); stepTrain(trainTime()); out.forty = trainTime(); out.all = seen().length;
    // it moves at its own speed, on the track, and a car is pushed aside by it
    const a = cars[0].o, x0 = a.x, z0 = a.z; run(60); stepTrain(trainTime()); out.ms = Math.hypot(a.x - x0, a.z - z0); out.on = Math.max(...seen().map((c) => railD(c.o.x, c.o.z)));
    out.clear = Math.min(...seen().map((c) => roadDist(c.o.x, c.o.z)));
    // a car standing across the track is hit and shoved along, and does not end up inside the train
    place(nearest(a.x, a.z, 0, M)); const x1 = a.x + a.vx / 24 * 14, z1 = a.z + a.vz / 24 * 14; st.x = x1; st.z = z1; st.h = a.rot + Math.PI / 2; st.vx = st.vz = 0;
    run(60, () => stepTrain(trainTime())); out.pushed = Math.hypot(st.x - x1, st.z - z1); out.hit = st.dmg.l + st.dmg.rt > 0;
    out.inside = Math.max(...seen().map((c) => (contactBox(st.x, st.z, st.h, carBody(C).a, carBody(C).b, c.o.x, c.o.z, c.o.rot, c.o.hz, c.o.hx) || { depth: 0 }).depth));
    // under the bridge its wagons are in nobody's way
    stepTrain((RAIL.cross.s + 100) / 24); out.under = cars.filter((c) => Math.hypot(c.o.x - S[RAIL.cross.i].x, c.o.z - S[RAIL.cross.i].z) < W / 2 + 6).length;
    // over the kicker and the railway: the car flies, lands on the road, and stays on it
    startRace(true); run(4 * 60);
    const c = Math.round(0.336 * M), sm = T.len / T.fin; place(c - Math.round(110 / sm)); st.vx = S[st.idx].tx * 34; st.vz = S[st.idx].tz * 34;
    let air = 0, off = 0; for (let n = 0; n < 900 && st.idx < c + 150 / sm; n++) run(1, () => {
      const s = S[st.idx + 8], e = Math.atan2(s.x - st.x, s.z - st.z) - st.h; input.gas = 1; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3));
      if (st.air) air++; off = Math.max(off, roadDist(st.x, st.z));
    });
    input.gas = input.steer = 0; Object.assign(out, { air, offRoad: off, over: st.idx >= c + 150 / sm });
    return out;
  });
  expect(d).toMatchObject({ start: true, none: 0, all: 42, hit: true, under: 0, over: true });
  expect(d.forty).toBeGreaterThan(30);
  expect(d.ms).toBeGreaterThan(23); expect(d.ms).toBeLessThan(25);
  expect(d.on).toBeLessThan(0.5);
  expect(d.clear).toBeGreaterThan(20);
  expect(d.pushed).toBeGreaterThan(3);
  expect(d.inside).toBeLessThan(0.7);
  expect(d.air).toBeGreaterThan(20);
  expect(d.offRoad).toBeLessThan(7);
});

test("Dalsland: an 11 km midsummer night stage on a causeway across an open lake", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Dalsland");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Midzomernacht: over een smalle dam dwars door het meer"],
    ["sv", "Midsommarnatt: en smal vägbank tvärs över sjön"],
    ["en", "Midsummer night: a narrow causeway right across the lake"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  await expect(page.locator("#lLen")).toContainText("11");
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    // the causeway: a long run of road with open water on both sides, flat, above the water, and never under it
    const level = waterAt(S[Math.round(0.262 * M)].x + S[Math.round(0.262 * M)].nx * 40, S[Math.round(0.262 * M)].z + S[Math.round(0.262 * M)].nz * 40), on = [];
    for (let i = 0; i < M; i++) if ([-1, 1].every((k) => waterAt(S[i].x + S[i].nx * 25 * k, S[i].z + S[i].nz * 25 * k) === level)) on.push(i);
    const ys = on.map((i) => S[i].y), edge = on.every((i) => [-1, 1].every((k) => waterAt(S[i].x + S[i].nx * (W / 2 + 3.5) * k, S[i].z + S[i].nz * (W / 2 + 3.5) * k) === null));
    const wet = obstacles.filter((o) => ["tree", "house", "person", "fence", "elk", "rail", "straw", "rock"].includes(o.kind) && waterAt(o.x, o.z) === level).map((o) => o.kind);
    const canoes = life.boats.filter((b) => b.canoe), afloat = canoes.every((b) => { for (let a = 0; a < 6.28; a += 0.3) if (waterAt(b.x + Math.cos(a) * b.r, b.z + Math.sin(a) * b.r) !== level) return false; return true; });
    return {
      stage: T.stage, len: T.len, level, dam: on.length * T.len / T.fin, flat: Math.max(...ys) - Math.min(...ys), up: Math.min(...ys) - level, edge, wet, canoes: canoes.length, afloat,
      ice: iceAt(S[on[0]].x + 30, S[on[0]].z), map: iceMap.open && iceMap.pts.length, mist: life.mist.length, lights: !!world.getObjectByName("partyLights"), lock: bridgeK.reduce((a, b, i) => a + (b && !bridgeK[i - 1] ? 1 : 0), 0)
    };
  });
  expect(r).toMatchObject({ stage: true, edge: true, wet: [], afloat: true, ice: false, lights: true, lock: 3 });
  expect(r.len).toBeGreaterThan(10500);
  expect(r.dam).toBeGreaterThan(700);
  expect(r.flat).toBeLessThan(0.01);
  expect(r.up).toBeGreaterThan(1.5);
  expect(r.canoes).toBeGreaterThan(2);
  expect(r.map).toBeGreaterThan(500);
  expect(r.mist).toBeGreaterThan(5);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60); windNow = () => ({ x: 0, z: 0, ms: 0 });
    const c = Math.round(0.262 * M), out = {};
    // along the causeway it is a road like any other; off its side the car goes into the water and comes back
    place(c); run(30); out.surf = st.surf; out.dry = !st.sunk;
    out.sides = [-1, 1].map((k) => {
      place(c); const s = S[c]; st.h = Math.atan2(s.nx * k, s.nz * k); st.vx = s.nx * k * 12; st.vz = s.nz * k * 12;
      let sunk = false; run(150, () => { if (st.sunk) sunk = true; });
      run(Math.ceil(SUNK_TIME * 60) + 60);
      return { sunk, back: !st.sunk && Math.abs(st.idx - c) < 40 };
    });
    // the jumps
    out.jumps = T.jumps.map((u) => {
      const c = Math.round(u * M), s = S[c - 25]; let air = 0;
      place(c - 25); st.vx = s.tx * 30; st.vz = s.tz * 30;
      run(240, () => { const q = S[Math.min(M - 1, st.idx + 8)], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); input.gas = 1; if (st.air) air += 1 / 60; });
      input.gas = input.steer = 0; return air > 0.5 && st.idx > c + 10;
    });
    // and straight at the dancers from the road: the pen's rails stop the car
    const p = life.people.list.filter((q) => Math.hypot(q.x - S[Math.round(T.party[0] * M)].x, q.z - S[Math.round(T.party[0] * M)].z) < 30), i = Math.round(T.party[0] * M), s = S[i], k = T.party[1];
    place(i); st.h = Math.atan2(s.nx * k, s.nz * k); st.vx = s.nx * k * 25; st.vz = s.nz * k * 25;
    let near = 1e9; run(150, () => { input.gas = 1; for (const q of p) near = Math.min(near, Math.hypot(q.x - st.x, q.z - st.z)); });
    input.gas = 0;
    return { ...out, dancers: p.length, near };
  });
  expect(d).toMatchObject({ surf: 0, dry: true, sides: [{ sunk: true, back: true }, { sunk: true, back: true }], jumps: [true, true, true], dancers: 14 });
  expect(d.near).toBeGreaterThan(2);
});

test("Riksgränsen: a stage under the midnight sun, between walls of snow, through snow galleries and meltwater to the border", async ({ page }) => {
  test.setTimeout(150000);
  await backTo(page, "Riksgränsen");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Middernachtzon tussen metershoge sneeuwmuren"],
    ["sv", "Midnattssol mellan meterhöga snöväggar"],
    ["en", "The midnight sun between towering walls of snow"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const sample = (u) => Math.round(u * M), high = (i, k, d = W / 2 + 5) => { const s = S[i]; return groundY(s.x + s.nx * d * k, s.z + s.nz * d * k) - s.y; };
    const dir = new THREE.Vector3(...T.sunAt).normalize();
    // what stands beside the road, its corners' distance to the middle
    const gap = (kinds) => Math.min(...obstacles.filter((o) => kinds.includes(o.kind)).flatMap((o) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    // the floes lie on open water, none against the causeway
    const m = new THREE.Matrix4(), fl = world.getObjectByName("floes"), all = fl.userData.all || fl.count; let afloat = 0, near = 1e9;
    for (let i = 0; i < all; i++) { fl.getMatrixAt(i, m); const x = m.elements[12], z = m.elements[14]; if (waterAt(x, z) != null) afloat++; near = Math.min(near, roadDist(x, z)); }
    // the chairs hang where the clock says, clear of the land
    const chair = (t) => { stepLift(t); life.lift.chairs.getMatrixAt(3, m); return [m.elements[12], m.elements[13], m.elements[14]]; }, c0 = chair(1000), c1 = chair(1010), c2 = chair(1000);
    let low = 1e9; for (let t = 0; t < 300; t += 7) { const [x, y, z] = chair(t); low = Math.min(low, y - 2.8 - groundY(x, z)); }
    return {
      stage: T.stage, len: T.len, sunNorth: dir.z > 0.9, sunLow: dir.y,
      cuts: T.cuts.map(([a, b, , h]) => Math.min(...[-1, 1].map((k) => high(sample((a + b) / 2), k)) , ) / h),
      gallery: T.galleries.map(([a, b, k]) => { const i = sample((a + b) / 2); return [tunnelK[i], high(i, k) > 6, high(i, -k) < 3, darkK[i] < 0.5]; }),
      post: gap(["post", "house", "rock"]), bank: gap(["snowbank", "wall"]), floes: all, afloat, near,
      clock: c0.every((v, i) => v === c2[i]), moves: Math.hypot(c1[0] - c0[0], c1[2] - c0[2]), low,
      missing: ["snowCut", "snowSticks", "gallery", "galleryRoof", "galleryPosts", "melt", "meltFoam", "liftMasts", "liftChairs", "skis", "cairn"].filter((n) => !world.getObjectByName(n)),
      train: !!life.train && !!RAIL.cross, trees: obstacles.filter((o) => o.kind === "tree" && groundY(o.x, o.z) > T.treeline + 8).length
    };
  });
  expect(r).toMatchObject({ stage: true, sunNorth: true, gallery: [[1, true, true, true], [1, true, true, true]], clock: true, missing: [], train: true, trees: 0 });
  expect(r.len).toBeGreaterThan(10500);
  expect(r.sunLow).toBeLessThan(0.25);
  for (const h of r.cuts) expect(h).toBeGreaterThan(0.75);
  expect(r.post).toBeGreaterThan(5);
  expect(r.bank).toBeGreaterThan(6.8);
  expect(r.floes).toBeGreaterThan(150);
  expect(r.afloat).toBe(r.floes);
  expect(r.near).toBeGreaterThan(15);
  expect(r.moves).toBeGreaterThan(5);
  expect(r.low).toBeGreaterThan(0.2);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60); windNow = () => ({ x: 0, z: 0, ms: 0 }); life.animals.length = 0;
    const drive = (n, v) => run(n, () => { const q = S[Math.min(M - 1, st.idx + 6)], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); const now = Math.hypot(st.vx, st.vz); input.gas = now < v ? 1 : 0; input.brake = now > v + 3 ? 1 : 0; });
    const put = (i, turn, v) => { place(i); st.h = Math.atan2(S[i].tx, S[i].tz) + turn; st.vx = Math.sin(st.h) * v; st.vz = Math.cos(st.h) * v; repairCar(); };
    // straight at a wall of snow, to both sides: it stops the car beside the road
    const wall = [-1, 1].map((k) => { put(Math.round(0.527 * M), k * 1.2, 25); let far = 0; run(150, () => { input.steer = 0; input.gas = 1; input.brake = 0; far = Math.max(far, roadDist(st.x, st.z)); }); return far; });
    // through a snow gallery and between the walls at speed: on the road, whole, the gallery's roof over the camera
    const way = (a, b, v) => { put(Math.round(a * M), 0, v); const hp = carHealth(); let off = 0; for (let k = 0; k < 60 * 150 && st.idx < b * M; k++) { drive(1, v); off = Math.max(off, roadDist(st.x, st.z)); } return { there: st.idx >= b * M, off, whole: carHealth() === hp }; };
    const snow = way(0.45, 0.565, 22), pins = way(0.33, 0.435, 11);
    // through a stream: slower than on the dry road just before it, with a splash
    const roll = (i) => { put(i, 0, 30); st.fordT = 0; input.gas = input.steer = input.brake = 0; const v = Math.hypot(st.vx, st.vz); let wet = 0; run(30, () => { if (st.fordT > 0) wet++; }); return [v - Math.hypot(st.vx, st.vz), wet]; };
    const c = meltSpots[4].i, ford = roll(c - 2), dry = roll(c - 40);
    const jumps = T.jumps.map((u) => { const c = Math.round(u * M); let air = 0; put(c - 25, 0, 30); for (let k = 0; k < 240; k++) { drive(1, 60); if (st.air) air += 1 / 60; } return air > 0.5 && st.idx > c + 10; });
    input.gas = input.steer = input.brake = 0;
    return { wall, snow, pins, ford, dry, jumps };
  });
  for (const w of d.wall) expect(w).toBeLessThan(9);
  expect(d).toMatchObject({ snow: { there: true, whole: true }, pins: { there: true, whole: true }, jumps: [true, true] });
  expect(d.snow.off).toBeLessThan(6);
  expect(d.pins.off).toBeLessThan(7);
  expect(d.ford[1]).toBeGreaterThan(0);
  expect(d.dry[1]).toBe(0);
  expect(d.ford[0]).toBeGreaterThan(d.dry[0] + 1);
});

test("Göta kanal: a lap beside a staircase of locks, over lifting bridges and under an aqueduct", async ({ page }) => {
  test.setTimeout(150000);
  await backTo(page, "Göta kanal");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Langs de sluizentrap, over ophaalbruggen"],
    ["sv", "Längs slusstrappan, över öppningsbara broar"],
    ["en", "Up beside the locks, over lifting bridges"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const { cross, lifts, boats, s0, s1, len, gates, rooms } = CANAL, under = cross.find((c) => c.kind === "under");
    // the water: in the canal, not on its banks, never higher than the banks, and a level lower with every lock
    let wet = true, dry = true, held = true, falls = true, was = 1e9;
    for (let s = 20; s < len - 20; s += 7) {
      const p = canalPos(s), y = canalLevel(s), w = canalHalf(s), at = (d) => [p.x + p.tz * d, p.z - p.tx * d];
      if (y > was) falls = false; was = y;
      if (Math.abs(s - under.s) < AQUA + 6 || canalSea(p.x, p.z) > -24) continue; // (nor on the lake's shore)
      if (Math.abs(canalWater(p.x, p.z) - y) > 1e-9) wet = false;
      if (cross.some((c) => Math.abs(c.s - s) < 16)) continue;
      for (const k of [-1, 1]) { const [x, z] = at((w + 2) * k); if (waterAt(x, z) != null) dry = false; if (groundY(x, z) < y - 0.3) held = false; }
    }
    // the boats by the clock: always afloat in their own pool, in the menu never through a leaf that is down, in a race never at a bridge
    const steps = Array.from({ length: 4000 }, (_, i) => i / 4);
    const pools = boats.every((b) => (b.to < s0 || b.from > s1) && steps.every((q) => { const a = boatAt(b, q).s; return a >= b.from && a <= b.to; }));
    let crushed = 0, near = 0, blink = 1e9, share = lifts.map(() => 0);
    lifts.forEach((c, n) => { let since = null; for (const q of steps) {
      const l = liftAt(c, q); if (l.warn) { share[n] += 1 / steps.length; if (since === null) since = q; } else since = null;
      if (l.boom > 0.5 && since) blink = Math.min(blink, q - since);
      for (const b of boats) { const a = boatAt(b, q); if (Math.abs(a.s - c.s) < b.half + 6 && (l.up < 0.9 || l.boom < 1) && Math.abs(a.s - c.s) < b.half) crushed++; const w = boatAt(b, q, true).s; if (Math.abs(w - c.s) < b.half + 8) near++; }
    } });
    // what stands beside the road, its corners' distance to the middle (but for the booms across it)
    const gap = Math.min(...obstacles.filter((o) => ["house", "wall", "post", "tree", "parked", "rail"].includes(o.kind)).flatMap((o) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    const swim = obstacles.filter((o) => ["tree", "person", "straw", "parked", "elk"].includes(o.kind) && canalD(o.x, o.z) < canalHalf(canalS)).length;
    // the boat that climbs: from the low water to the high one and back, never faster than a lock fills
    let lo = 1e9, hi = -1e9, leap = 0, y0 = null; for (let q = 0; q < 2 * LOCK_STAGE * 8; q += 0.1) { stepCanal(q); const y = CANAL.climb.y; lo = Math.min(lo, y); hi = Math.max(hi, y); if (y0 !== null) leap = Math.max(leap, Math.abs(y - y0)); y0 = y; }
    return { kinds: cross.map((c) => c.kind), clear: under.y - 2 - S[under.i].y, wet, dry, held, falls, drop: CANAL.top - CANAL.low, gates: gates.length, rooms: rooms.length, pools, crushed, near, blink, share, gap, swim, lo, hi, leap, boats: boats.length,
      flags: life.flags.every((f) => isFinite(f.yaw)), stage: !!T.stage, jumps: T.jumps.length, trees: obstacles.filter((o) => o.kind === "tree" && canalD(o.x, o.z) < 18).length };
  });
  expect(r).toMatchObject({ kinds: ["lift", "over", "under", "lift"], wet: true, dry: true, held: true, falls: true, gates: 8, rooms: 7, pools: true, crushed: 0, near: 0, swim: 0, boats: 7, flags: true, stage: false, jumps: 1 });
  expect(r.clear).toBeGreaterThan(5);           // room for a car with a roof box
  expect(r.drop).toBeGreaterThan(18);
  expect(r.blink).toBeGreaterThanOrEqual(2);    // the lamps blink before the booms are down
  for (const k of r.share) { expect(k).toBeGreaterThan(0.1); expect(k).toBeLessThan(0.35); }
  expect(r.gap).toBeGreaterThan(5);
  expect(r.lo).toBeCloseTo(0, 5); expect(r.hi).toBeCloseTo(18.9, 5); expect(r.leap).toBeLessThan(0.15);
  expect(r.trees).toBeGreaterThan(60);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60); windNow = () => ({ x: 0, z: 0, ms: 0 });
    const drive = (secs, v) => run(Math.round(secs * 60), () => { const q = S[(st.idx + 6) % M], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); const now = Math.hypot(st.vx, st.vz); input.gas = now < v ? 1 : 0; input.brake = now > v + 3 ? 1 : 0; });
    const put = (i, v) => { place(i); st.vx = S[i].tx * v; st.vz = S[i].tz * v; }, hp = carHealth();
    // the bridges stay down in a race, whatever the clock says; the first stands open on the grid and is down long before the fastest car could be there
    const [A, D] = CANAL.lifts, down = (c, from) => { for (let q = from; q < 1000; q += 0.5) { const l = liftAt(c, q, canalShut()); if (l.up || l.boom || l.warn) return false; } return true; };
    const grid = [liftAt(A, 0, canalShut()).up, down(A, LIFT_DOWN), down(D, LIFT_DOWN)];
    const best = CARS.reduce((b, c) => (c.t100 < b.t100 ? c : b)), dist = A.a * T.len / M; let v = 0, x = 0, soon = 0; const { a, b } = carEngine(best); while (x < dist) { v += (a - b * v) / 60; x += v / 60; soon += 1 / 60; }
    const over = CANAL.lifts.map((c) => { put(c.a - 20, 25); drive(4, 25); return st.idx > c.b && !st.sunk && Math.abs(st.y - S[st.idx].y) < 0.3; });
    // under the aqueduct, past its piers
    const u = CANAL.cross.find((q) => q.kind === "under").i; put(u - 30, 25); drive(5, 25); const through = { past: st.idx > u + 10, tunnel: tunnelNear(u - 5) }, whole = carHealth() === hp;
    // off the towpath into the canal, and back on the road
    const p = canalPos(CANAL.s0 - 120); place(nearest(p.x, p.z, 0, M / 2)); st.x = p.x; st.z = p.z; run(3); const splash = !!st.sunk; run(200);
    input.gas = input.steer = input.brake = 0;
    return { grid, soon, over, through, whole, splash, dry: !st.sunk && roadDist(st.x, st.z) < 5, late: LIFT_DOWN };
  });
  expect(d).toMatchObject({ grid: [1, true, true], over: [true, true], through: { past: true, tunnel: true }, whole: true, splash: true, dry: true });
  expect(d.soon).toBeGreaterThan(d.late + 1);
});

test("Gränna: a summer morning stage from a castle on the hill down to lake Vättern, with balloons and a town of candy canes", async ({ page }) => {
  test.setTimeout(150000);
  await backTo(page, "Gränna");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Luchtballonnen boven het Vättern en een stadje vol zuurstokken"],
    ["sv", "Luftballonger över Vättern och polkagrisarnas stad"],
    ["en", "Hot-air balloons over lake Vättern and a town of candy canes"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const lake = waterAt(Math.max(...S.map((s) => s.x)) + 300, 0), sky = life.balloons.filter((b) => !b.tied), field = life.balloons.filter((b) => b.tied);
    // the balloons hang where the clock says, the same for everyone, and drift with the wind; never into the land or the water
    const where = (now) => { stepBalloons(now); return sky.map((b) => b.g.position.clone()); };
    const p = where(5000), later = where(5010), again = where(5000), wn = windNow(-1);
    const way = later.map((q, i) => [q.x - p[i].x, q.z - p[i].z]).filter(([x, z]) => Math.hypot(x, z) < 200); // but for one that starts again
    let low = 1e9; for (let t = 0; t < 3000; t += 60) for (const q of where(t)) low = Math.min(low, q.y - Math.max(lake, groundY(q.x, q.z)));
    // what stands by the road stands clear of it: the walls, the balloons in the meadow and every cane and post
    const gap = (kinds) => Math.min(...obstacles.filter((o) => kinds.includes(o.kind)).flatMap((o) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    // the ferry between the pier and the island, by the clock
    let afloat = true; const xs = []; for (let q = 0; q < 700; q += 2) { stepCity(q); const g = life.ferry.g.position; xs.push(g.x); if (waterAt(g.x, g.z) !== lake) afloat = false; }
    // from how much of the road the lake is in sight, between the trees
    const trees = obstacles.filter((o) => o.kind === "tree"); let seen = 0, looked = 0;
    for (let i = 0; i < M; i += 20) {
      const s = S[i]; looked++;
      for (let a = -6; a <= 6; a++) {
        const c = Math.cos(a / 10), q = Math.sin(a / 10); let top = -9, hit = 0;
        for (let d = 14; d < 900 && !hit; d += 9) { const x = s.x + c * d, z = s.z + q * d, e = (Math.max(groundY(x, z), waterAt(x, z) ?? -99) - s.y - 2) / d; if (waterAt(x, z) === lake && e >= top) hit = d; top = Math.max(top, e); }
        if (hit && !trees.some((o) => { const x = o.x - s.x, z = o.z - s.z, f = x * c + z * q; return f > 4 && f < hit && Math.abs(x * q - z * c) < 1.5; })) { seen++; break; }
      }
    }
    return {
      stage: T.stage, len: T.len, up: S[0].y - lake, down: S[T.fin].y - lake, sky: sky.length, field: field.length, clock: p.every((q, i) => q.equals(again[i])),
      wind: way.every(([x, z]) => x * wn.x + z * wn.z > 0), drift: way.length, low, house: gap(["house"]), post: gap(["post"]), meadow: Math.min(...field.map((b) => roadDist(b.x, b.z))),
      missing: ["hall", "balloonLying", "candyGate", "candyCanes", "candyStalls", "pennants", "isle", "isleHouses", "pier", "pierLight"].filter((n) => !world.getObjectByName(n)),
      pears: (life.trees.find((o) => o.kind === "pear") || {}).n || 0, afloat, crossing: Math.max(...xs) - Math.min(...xs),
      boats: life.boats.length, sail: life.boats.every((b) => waterAt(b.g.position.x, b.g.position.z) === lake), seen: seen / looked
    };
  });
  expect(r).toMatchObject({ stage: true, clock: true, wind: true, missing: [], afloat: true, sail: true, field: 3 });
  expect(r.len).toBeGreaterThan(9000);
  expect(r.up).toBeGreaterThan(75);
  expect(r.down).toBeLessThan(15);
  expect(r.sky).toBeGreaterThan(20);
  expect(r.drift).toBeGreaterThan(20);
  expect(r.low).toBeGreaterThan(10);
  expect(r.house).toBeGreaterThan(9);
  expect(r.post).toBeGreaterThan(5);
  expect(r.meadow).toBeGreaterThan(25);
  expect(r.pears).toBeGreaterThan(60);
  expect(r.crossing).toBeGreaterThan(300);
  expect(r.boats).toBeGreaterThan(5);
  expect(r.seen).toBeGreaterThan(0.25);
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60); windNow = () => ({ x: 0, z: 0, ms: 0 });
    const drive = (n, v) => run(n, () => { const q = S[Math.min(M - 1, st.idx + 6)], e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; input.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 3)); const now = Math.hypot(st.vx, st.vz); input.gas = now < v ? 1 : 0; input.brake = now > v + 3 ? 1 : 0; });
    // the jumps
    const jumps = T.jumps.map((u) => {
      const c = Math.round(u * M), s = S[c - 25]; let air = 0;
      place(c - 25); st.vx = s.tx * 30; st.vz = s.tz * 30;
      for (let k = 0; k < 240; k++) { drive(1, 60); if (st.air) air += 1 / 60; }
      return air > 0.5 && st.idx > c + 10;
    });
    // down the ladder of hairpins, and through the town between the gates and the stalls: on the road, and undamaged
    const way = (a, b, v) => { place(Math.round(a * M)); const hp = carHealth(); let off = 0; for (let k = 0; k < 60 * 180 && st.idx < b * M; k++) { drive(1, v); off = Math.max(off, roadDist(st.x, st.z)); } return { there: st.idx >= b * M, off, whole: carHealth() === hp }; };
    const pins = way(0.34, 0.5, 11), town = way(0.825, 0.88, 22);
    // straight at a balloon in the meadow: the car gets to its basket, which stops it
    input.brake = 0;
    const b = life.balloons.find((q) => q.tied), dx = b.x, dz = b.z; let near = 1e9, i = 0; S.forEach((s, k) => { const q = Math.hypot(s.x - dx, s.z - dz); if (q < near) { near = q; i = k; } });
    place(i); st.h = Math.atan2(dx - st.x, dz - st.z); st.vx = Math.sin(st.h) * 20; st.vz = Math.cos(st.h) * 20; let close = 1e9;
    run(150, () => { input.steer = 0; input.gas = 1; close = Math.min(close, Math.hypot(st.x - dx, st.z - dz)); });
    input.gas = input.steer = input.brake = 0;
    return { jumps, pins, town, close };
  });
  expect(d).toMatchObject({ jumps: [true, true], pins: { there: true, whole: true }, town: { there: true, whole: true } });
  expect(d.pins.off).toBeLessThan(7);
  expect(d.town.off).toBeLessThan(5);
  expect(d.close).toBeGreaterThan(1.5);
  expect(d.close).toBeLessThan(3.5);
});

test("Haparanda: a 9 km winter stage over the frozen sea, from island to island, over pressure ridges and beside an icebreaker", async ({ page }) => {
  test.setTimeout(120000);
  await page.evaluate(() => setLevel("haparanda", true));
  for (const [lang, text] of [
    ["nl", "Over de bevroren zee, naast een ijsbreker"],
    ["sv", "Över det frusna havet bredvid en isbrytare"],
    ["en", "Over the frozen sea beside an icebreaker"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const runs = []; for (let i = 0; i < M; i++) if (iceK[i] && !iceK[i - 1]) { let n = 0; while (iceK[i + n]) n++; runs.push([i, i + n]); }
    const step = T.len / T.fin, ramp = (i) => T.jumps.some((u) => Math.abs(i - u * M) * step < 34);
    const flat = runs.every(([a, b]) => S.slice(a, b).every((s, j) => ramp(a + j) || Math.abs(s.y - FAIRWAY.y) < 0.1));
    // the channel: over ice all the way, clear of the road and of everything you can hit
    const on = FAIRWAY.pts.filter((p) => p.s > 20 && p.s < FAIRWAY.len - 20);
    return {
      stage: T.stage, len: T.len, runs: runs.length, ice: runs.reduce((n, [a, b]) => n + b - a, 0) * step, flat,
      road: Math.min(...on.map((p) => roadDist(p.x, p.z))), hit: obstacles.filter((o) => chanD(o.x, o.z) < CHAN_HALF + 1).length,
      wide: on.filter((p) => ![-1, 1].every((k) => iceAt(p.x + p.tz * 20 * k, p.z - p.tx * 20 * k))).length,
      ridge: T.jumps.map((u) => { const s = S[Math.round(u * M)]; return obstacles.filter((o) => o.kind === "rock" && Math.hypot(o.x - s.x, o.z - s.z) < 150).length; }),
      block: obstacles.filter((o) => o.kind === "rock" && roadDist(o.x, o.z) < W / 2 + 3.5 + o.r).length, seals: life.seals.length
    };
  });
  expect(r).toMatchObject({ stage: true, runs: 3, flat: true, hit: 0, block: 0, wide: 0 });
  expect(r.len).toBeGreaterThan(9000);
  expect(r.ice).toBeGreaterThan(3500);
  expect(r.road).toBeGreaterThan(40);
  expect(r.road).toBeLessThan(80); // near enough to see the ship from the car
  for (const n of r.ridge.slice(0, 3)) expect(n).toBeGreaterThan(20);
  expect(r.seals).toBeGreaterThan(2);
  // by the race clock: whole ice before the bow, open water behind it, where a car sinks and comes back on the road
  const w = await page.evaluate(() => {
    startRace(true); run(4 * 60);
    const at = (d) => { const p = chanPos(shipAt(raceSec()) + d); return { ice: iceAt(p.x, p.z), water: waterAt(p.x, p.z) !== null, p }; };
    const s0 = shipAt(raceSec()), a = at(SHIP_BOW + 15), b = at(-80);
    st.x = a.p.x; st.z = a.p.z; st.vx = st.vz = 0; st.idx = nearest(st.x, st.z, 0, M); run(1); const before = !!st.sunk;
    const q = chanPos(shipAt(raceSec()) - 80); st.x = q.x; st.z = q.z; st.idx = nearest(st.x, st.z, 0, M); run(1); const behind = !!st.sunk;
    run(6 * 60);
    return { before, behind, ice: [a.ice, b.ice], water: [a.water, b.water], back: !st.sunk && roadDist(st.x, st.z) < W / 2, on: (shipAt(raceSec()) - s0) / SHIP_MS, near: (render(1, 1 / 60), FAIRWAY.ship.position.distanceTo(new THREE.Vector3(chanPos(shipAt(raceSec())).x, FAIRWAY.y, chanPos(shipAt(raceSec())).z))) };
  });
  expect(w).toMatchObject({ before: false, behind: true, ice: [true, false], water: [false, true], back: true });
  expect(w.on).toBeGreaterThan(5.5);
  expect(w.near).toBeLessThan(1);
  // over every ridge the car flies and lands on the road
  const j = await page.evaluate(() => T.jumps.map((u) => {
    const c = Math.round(u * M), s = S[c - 25]; place(c - 25); st.vx = s.tx * 30; st.vz = s.tz * 30;
    let air = 0;
    run(200, () => { const q = S[Math.min(M - 1, st.idx + 8)]; let e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; e = Math.atan2(Math.sin(e), Math.cos(e)); input.steer = Math.max(-1, Math.min(1, e * 3)); input.gas = 1; if (st.air) air += 1 / 60; });
    input.gas = 0; input.steer = 0;
    return { air, past: st.idx > c + 10 };
  }));
  for (const x of j) { expect(x.air).toBeGreaterThan(0.5); expect(x.past).toBe(true); }
  // the ramps' flanks are solid: from the snowbank down to the ice without a step
  const step = await page.evaluate(() => Math.max(...T.jumps.map((u) => Math.round(u * M)).filter((c) => iceK[c]).flatMap((c) => [-1, 1].map((k) => {
    const at = (d) => groundY(S[c].x + S[c].nx * d * k, S[c].z + S[c].nz * d * k); let most = 0;
    for (let d = W / 2 + 4; d < W / 2 + 20; d += 0.5) most = Math.max(most, Math.abs(at(d + 0.5) - at(d)));
    return Math.abs(at(W / 2 + 18) - FAIRWAY.y) > 0.1 ? 9 : most;
  }))));
  expect(step).toBeLessThan(0.4);
});
test("Fårö: a stage in the mist, by the co-driver's notes, among limestone stacks to the lighthouse where the fog lifts", async ({ page }) => {
  test.setTimeout(120000);
  await page.evaluate(() => { SETTINGS.rivalCount = 3; setLevel("faro", true); });
  for (const [lang, text, fog] of [["nl", "Rijd in de mist op je bijrijder", "dichte mist"], ["sv", "Lita på kartläsaren i dimman", "tät dimma"], ["en", "Trust your co-driver in the mist", "thick fog"]]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
    expect(await page.evaluate(() => coText({ kind: "fog" }))).toBe(fog);
  }
  const r = await page.evaluate(() => {
    startRace(true); run(5 * 60);
    const draw = renderer.render; renderer.render = () => {}; // (only what a picture would show)
    const at = (i) => { place(i); for (let k = 0; k < 40; k++) render(1, 1 / 10); return { far: scene.fog.far, want: fogFar[i], haze: skyU.uHaze.value, sun: skyU.uSunK.value > 0, wisps: life.wisps.filter((q) => q.m.visible).length, sunk: sun.intensity }; };
    const thin = (a, b, i) => T.stacks.some(([p, q]) => i > p * M && i < q * M);
    const lowest = fogFar.indexOf(Math.min(...fogFar)), thick = at(lowest), clear = at(T.fin);
    const trees = () => FIELDS.filter((f) => f.far).reduce((n, f) => n + f.draws.reduce((m, d) => m + d.ims[0].count, 0), 0);
    // an opponent some way ahead in the thick of it: its red lamps show
    place(lowest); const v = RIVALS[0], q = S[lowest + 12]; v.x = v.px = q.x; v.z = v.pz = q.z; v.y = v.py = q.y; v.i = lowest + 12; v.h = v.ph = Math.atan2(q.tx, q.tz); camera.position.set(S[lowest].x, S[lowest].y + 3, S[lowest].z); fogNow.i = -1; render(1, 1 / 60);
    const red = life.fogLamps.filter((m) => m.visible && m.material.color.r > 0.9 && m.material.color.g < 0.5 && Math.hypot(m.position.x - q.x, m.position.z - q.z) < 4).length, seen = trees();
    renderer.render = draw;
    const rocks = obstacles.filter((o) => o.kind === "rock" && thin(0, 0, nearest(o.x, o.z, 0, M)));
    return { stage: T.stage, len: T.len, thick, clear, red, seen, stacks: rocks.length, close: rocks.filter((o) => roadDist(o.x, o.z) < W / 2 + 9).length,
      block: obstacles.filter((o) => ["rock", "house", "wall", "rail"].includes(o.kind) && roadDist(o.x, o.z) < W / 2 + 2 + (o.hx ? Math.min(o.hx, o.hz) : o.r)).length,
      notes: coNotes.filter((n) => n.kind === "fog").length, horn: Math.hypot(life.horn.x - S[T.fin].x, life.horn.z - S[T.fin].z),
      ferry: (() => { const f = world.getObjectByName("roadFerry").position; return { wet: waterAt(f.x, f.z) !== null, d: roadDist(f.x, f.z) }; })(), huts: world.getObjectByName("huts").userData.all || world.getObjectByName("huts").count,
      huts2: obstacles.filter((o) => o.kind === "house" && waterAt(o.x, o.z) !== null).length, lambs: world.getObjectByName("lambWalls").count };
  });
  expect(r).toMatchObject({ stage: true, block: 0, huts2: 0, lambs: 4 });
  expect(r.len).toBeGreaterThan(7000);
  expect(r.thick.far).toBeLessThan(80); expect(Math.abs(r.thick.far - r.thick.want)).toBeLessThan(8);
  expect(r.thick.haze).toBe(1); expect(r.thick.sun).toBe(false); expect(r.thick.wisps).toBeGreaterThan(2);
  expect(r.clear.far).toBeGreaterThan(800); expect(r.clear.haze).toBe(0); expect(r.clear.sun).toBe(true); expect(r.clear.sunk).toBeGreaterThan(r.thick.sunk * 2);
  expect(r.red).toBe(2);
  expect(r.stacks).toBeGreaterThan(90); expect(r.close).toBeGreaterThan(15); // they stand right beside the road
  expect(r.notes).toBeGreaterThan(3); expect(r.horn).toBeLessThan(150);
  expect(r.ferry.wet).toBe(true); expect(r.ferry.d).toBeLessThan(110); expect(r.huts).toBeGreaterThan(20);
  // the next level has its own clear air again
  const next = await page.evaluate(() => { toMenu(); setLevel("gotland", true); render(1, 1 / 60); return { far: scene.fog.far, haze: skyU.uHaze.value, fogFar }; });
  expect(next).toEqual({ far: 720, haze: 0, fogFar: null });
});

test("Arjeplog: a 10 km winter stage over a frozen lake on an ice road, with jumps to fly over and a frozen waterfall", async ({ page }) => {
  test.setTimeout(120000);
  await backTo(page, "Arjeplog");
  await trackBuilt(page);
  for (const [lang, text] of [
    ["nl", "Isväg over het meer, sprongen en een bevroren waterval"],
    ["sv", "Isväg över sjön, hopp och ett fruset fall"],
    ["en", "An ice road over the lake, jumps and a frozen waterfall"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  await expect(page.locator("#lLen")).toContainText("10");
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    // the ice road: a long run of road over the lake, flat, between snowbanks, with bare ice beyond them
    const on = []; for (let i = 0; i < M; i++) if (iceK[i]) on.push(i);
    const mid = S[on[on.length >> 1]], ice = on.map((i) => S[i].y);
    const banks = obstacles.filter((o) => o.kind === "snowbank" && o.hx && iceK[nearest(o.x, o.z, on[0], M / 2)]).length;
    const offRoad = [30, 70].every((d) => [-1, 1].every((k) => iceAt(mid.x + mid.nx * d * k, mid.z + mid.nz * d * k)));
    const frozen = waterAt(mid.x + mid.nx * 60, mid.z + mid.nz * 60) === null;
    const land = S.filter((s, i) => !iceK[i] && Math.abs(i - on[0]) > 60 && Math.abs(i - on[on.length - 1]) > 60).every((s) => !iceAt(s.x, s.z));
    return {
      stage: T.stage, len: T.len, iceLen: on.length * T.len / T.fin, flat: Math.max(...ice) - Math.min(...ice), banks, offRoad, frozen, land,
      map: iceMap.pts.length, falls: life.falls.frozen, roar: fallsNear(life.falls.x, life.falls.z), smoke: life.smoke.length,
      jumps: T.jumps.length, bridges: bridgeK.reduce((a, b) => a + b, 0) > 0
    };
  });
  expect(r).toMatchObject({ stage: true, offRoad: true, frozen: true, land: true, falls: true, roar: 0, jumps: 3, bridges: true });
  expect(r.len).toBeGreaterThan(9500);
  expect(r.iceLen).toBeGreaterThan(800);
  expect(r.flat).toBeLessThan(0.01);
  expect(r.banks).toBeGreaterThan(200);
  expect(r.map).toBeGreaterThan(500);
  expect(r.smoke).toBeGreaterThan(0);
  // in a race: the ice road is ice too (ploughed clear, it grips a little better than the bare ice beyond the banks)
  const d = await page.evaluate(() => {
    startRace(true); run(4 * 60);
    const on = []; for (let i = 0; i < M; i++) if (iceK[i]) on.push(i);
    const i = on[on.length >> 1], s = S[i];
    place(i); run(1);
    const road = { surf: st.surf, ice: st.ice, sound: tyreSurface(st.surf) };
    st.x = s.x + s.nx * 40; st.z = s.z + s.nz * 40; run(1);
    const lake = { surf: st.surf, sunk: !!st.sunk };
    place(Math.round(0.5 * M)); run(1);
    return { road, lake, dry: { surf: st.surf, ice: st.ice } };
  });
  expect(d).toEqual({ road: { surf: 3, ice: true, sound: "ice" }, lake: { surf: 3, sunk: false }, dry: { surf: 0, ice: false } });
  // over a jump at speed the car flies: off the ground for a good half second, over a metre up, and lands with a thump
  const j = await page.evaluate(() => {
    const out = [];
    for (const u of T.jumps) {
      const c = Math.round(u * M), s = S[c - 25];
      place(c - 25); st.vx = s.tx * 30; st.vz = s.tz * 30;
      let high = 0, air = 0, thump = 0;
      run(240, () => {
        const q = S[Math.min(M - 1, st.idx + 8)]; let e = Math.atan2(q.x - st.x, q.z - st.z) - st.h; e = Math.atan2(Math.sin(e), Math.cos(e));
        input.steer = Math.max(-1, Math.min(1, e * 3)); input.gas = 1;
        high = Math.max(high, st.y - heightAt(st.x, st.z, st.idx)); if (st.air) air += 1 / 60; if (st.landT > 0.3) thump = 1;
      });
      out.push({ high, air, thump, past: st.idx > c + 10 });
    }
    input.gas = 0; input.steer = 0;
    return out;
  });
  for (const x of j) {
    expect(x.high).toBeGreaterThan(1);
    expect(x.air).toBeGreaterThan(0.5);
    expect(x).toMatchObject({ thump: 1, past: true });
  }
});

// Every road: a long lap with many bends (drawn as corner points with bends: routePath() in data.js), bends that fit
// on their straights, stretches of road that keep apart, a straight at the start, bridges and tunnels in good places.
test("every road is long and winding, its bends fit, its stretches keep apart, and it starts on a straight", async ({ page }) => {
  test.setTimeout(150000); // it builds every level, and CI draws in software
  const r = await page.evaluate(() => Object.keys(LEVELS).map((k) => {
    setLevel(k, true);
    // a stage (T.stage) has two ends: nothing joins its last sample to the first, and it is not a loop
    const n = T.stage ? M - 1 : M;
    let len = 0; const gaps = [];
    for (let i = 0; i < n; i++) gaps.push(Math.hypot(S[(i + 1) % M].x - S[i].x, S[(i + 1) % M].z - S[i].z)), len += gaps[i];
    const step = len / n, head = (i) => Math.atan2(S[(i + M) % M].tx, S[(i + M) % M].tz), dh = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    let turn = 0, kink = 0; for (let i = 0; i < n; i++) { const d = dh(head(i + 1), head(i)); turn += d; kink = Math.max(kink, d); }
    let apart = 1e9;
    for (let i = 0; i < M; i += 2) for (let j = 0; j < M; j += 2) if ((T.stage ? Math.abs(i - j) : Math.min(Math.abs(i - j), M - Math.abs(i - j))) * step > 160) apart = Math.min(apart, Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z));
    // the grid and the line on a straight: round sample 0 on a lap; on a stage after its start and round its finish
    let start = 0;
    if (T.stage) for (const [a, b] of [[0, Math.round(120 / step)], [T.fin - Math.round(60 / step), T.fin + Math.round(60 / step)]]) for (let i = a; i < b; i++) start += dh(head(i + 1), head(i));
    else for (let i = -Math.round(120 / step); i < Math.round(60 / step); i++) start += dh(head(i + 1), head(i));
    const room = LEVELS[k].route ? Math.min(...routePath(LEVELS[k].route, M, T.stage).room) : 0;
    return { k, len, turns: turn / 2 / Math.PI, room, apart, start, even: Math.max(...gaps) - Math.min(...gaps), kink };
  }));
  for (const x of r) {
    expect(x.len, x.k).toBeGreaterThan(2500);         // twice as long as the first tracks
    expect(x.turns, x.k).toBeGreaterThan(1.8);         // a plain loop turns once
    expect(x.room, x.k).toBeGreaterThanOrEqual(0);     // no two bends overlap
    expect(x.apart, x.k).toBeGreaterThan(55);          // also a hairpin's two legs
    expect(x.start, x.k).toBeLessThan(0.02);           // the grid and the finish on a straight
    expect(x.even, x.k).toBeLessThan(0.01);            // samples evenly along the road
    expect(x.kink, x.k).toBeLessThan(0.15);            // no sharp kink anywhere
  }
});

test("bridges lie on straight stretches away from the start and never in a tunnel; the river flows downhill through a valley", async ({ page }) => {
  test.setTimeout(150000); // it builds every level, and CI draws in software
  const r = await page.evaluate(() => Object.keys(LEVELS).map((k) => {
    setLevel(k, true);
    let len = 0; for (let i = 0; i < (T.stage ? M - 1 : M); i++) len += // (nothing joins a stage's two ends)
      Math.hypot(S[(i + 1) % M].x - S[i].x, S[(i + 1) % M].z - S[i].z);
    const step = len / M, head = (i) => Math.atan2(S[(i + M) % M].tx, S[(i + M) % M].tz), dh = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const bridges = [];
    for (let i = 0; i < M; i++) if (bridgeK[i] && !bridgeK[(i + M - 1) % M]) {
      let n = 0; while (bridgeK[(i + n) % M]) n++;
      bridges.push({ len: n * step, bend: dh(head(i + n), head(i)), fromStart: Math.min(i, M - i) * step });
    }
    const dry = S.every((s, i) => !(bridgeK[i] && shelterK[i] > 0));
    // the river: its water never climbs along it, and the land beside it is lower than further away (away from the road)
    const reach = Math.max(600, ...S.map((s) => Math.max(Math.abs(s.x), Math.abs(s.z)))); // as far out as the road runs
    let down = true, near = 0, far = 0, n = 0;
    if (riverLine) {
      const P = riverLine.pts, dir = P[0].y >= P[P.length - 1].y ? 1 : -1;
      for (let i = 1; i < P.length; i++) if ((P[i].y - P[i - 1].y) * dir > 1e-9) down = false;
      for (let i = 2; i < P.length - 2; i += 3) {
        const a = P[i - 1], b = P[i + 1], tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l;
        for (const side of [-1, 1]) {
          const x1 = P[i].x + nx * side * (riverLine.w + 25), z1 = P[i].z + nz * side * (riverLine.w + 25), x2 = P[i].x + nx * side * 220, z2 = P[i].z + nz * side * 220;
          if (roadDist(x1, z1) < 60 || roadDist(x2, z2) < 60 || Math.abs(x2) > reach || Math.abs(z2) > reach) continue;
          near += groundY(x1, z1); far += groundY(x2, z2); n++;
        }
      }
    }
    return { k, bridges, dry, tunnels: (T.tunnels || []).length, down, points: n, valley: n ? (far - near) / n : 0 };
  }));
  for (const x of r) {
    expect(x.bridges.length + 2 * x.tunnels, x.k).toBeGreaterThanOrEqual(["haparanda", "faro"].includes(x.k) ? 0 : ["oland", "kiruna"].includes(x.k) ? 1 : 2); // every level crosses a river or goes through a mountain (Haparanda crosses a frozen sea on an ice road instead, Fårö has hardly a stream, Öland's one bridge crosses a whole sound: it has a test of its own)
    if (x.k !== "oland") for (const b of x.bridges) {
      expect(b.len, x.k).toBeLessThan(["goteborg", "stockholm"].includes(x.k) ? 180 : 90); // (its harbour is 76 m wide)
      expect(b.bend, x.k).toBeLessThan(0.5);
      expect(b.fromStart, x.k).toBeGreaterThan(300);
    }
    expect(x.dry, x.k).toBe(true);
    expect(x.down, x.k).toBe(true);
    if (x.bridges.length && !["oland", "kiruna", "gotakanal"].includes(x.k)) { // (no river there; the canal has a test of its own)
      expect(x.points, x.k).toBeGreaterThan(0); // somewhere to measure the valley
      expect(x.valley, x.k).toBeGreaterThan(3);
    }
  }
});

test("the land never rises over the road or its verges, also on steep stretches and between a hairpin's legs", async ({ page }) => {
  test.setTimeout(150000); // it builds every level, and CI draws in software
  const r = await page.evaluate(() => Object.keys(LEVELS).map((lv) => {
    setLevel(lv, true);
    let worst = -1, at = -1;
    for (let i = 0; i < M; i++) {
      if (tunnelK[i] || shelterK[i] > 0.05 || bridgeK[i]) continue; // the rock faces and bridges have tests of their own
      const s = S[i];
      for (const o of [-W / 2 - 3.5, -W / 2, 0, W / 2, W / 2 + 3.5]) {
        const g = groundY(s.x + s.nx * o, s.z + s.nz * o) - s.y;
        if (g > worst) { worst = g; at = i; }
      }
    }
    return [lv, Math.round(worst * 100) / 100, at];
  }));
  // the verge is drawn 6 cm above the road's height, the road 14 cm: the land must stay below that
  for (const [lv, worst, at] of r) expect(worst, `${lv} at sample ${at}`).toBeLessThan(0.05);
});

test("the route map shows the river, the lakes and the bridges", async ({ page }) => {
  await page.evaluate(() => { SETTINGS.map = true; setLevel("dalarna", true); });
  await startAndGo(page);
  await expect.poll(() => page.evaluate(() => mapView.key.startsWith("dalarna") && mapView.water instanceof Path2D && mapView.brid instanceof Path2D && mapView.riverW > 0)).toBe(true);
});

test("the land ends in rock, a fence or water: on every level, wherever you drive off the road, you never get past it", async ({ page }) => {
  test.setTimeout(240000);
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; windNow = () => ({ x: 0, z: 0, ms: 0 });
    const out = {};
    for (const k in LEVELS) {
      setLevel(k, true); startRace(true); run(200); obstacles.length = 0;
      let past = -1e9, stopped = 0, rock = 0;
      // straight off the road at speed, to both sides, at 24 places
      for (let n = 0; n < 24; n++) {
        const i = Math.floor((n + 0.5) / 24 * M * 0.96), s = S[i], side = n % 2 ? 1 : -1, h = Math.atan2(s.nx * side, s.nz * side);
        Object.assign(st, { x: s.x + s.nx * 9 * side, z: s.z + s.nz * 9 * side, h, vx: Math.sin(h) * 45, vz: Math.cos(h) * 45, w: 0, idx: i, sunk: 0, air: 0, vy: 0 });
        repairCar();
        let far = -1e9;
        for (let q = 0; q < 700 && !st.sunk; q++) { input.gas = 1; input.steer = input.brake = 0; stepCar(1 / 60); if (!st.sunk) far = Math.max(far, edgeAt(st.x, st.z)); }
        past = Math.max(past, far); if (far > -4) stopped++;
      }
      // the rock faces stand on the line itself, never across the road (Haparanda's line runs off the grid over the ice)
      let near = 1e9;
      world.traverse((o) => {
        if (o.name !== "edge") return;
        rock++;
        const p = o.geometry.attributes.position;
        for (let v = 0; v < p.count; v += 3) near = Math.min(near, roadDist(p.getX(v), p.getZ(v)));
      });
      out[k] = { past, stopped, rock, near, road: Math.max(...S.map((s) => edgeAt(s.x, s.z))) };
    }
    return out;
  });
  for (const [k, o] of Object.entries(r)) {
    expect(o.past, k).toBeLessThan(0.5); expect(o.stopped, k).toBeGreaterThan(4);
    expect(o.rock, k).toBeGreaterThan(5); expect(o.road, k).toBeLessThan(-100); expect(o.near, k).toBeGreaterThan(100);
  }
});

test("no tree stands in a building of a town", async ({ page }) => {
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    return Object.keys(LEVELS).filter((k) => LEVELS[k].city).map((k) => {
      buildWorld(k);
      const houses = obstacles.filter((o) => o.kind === "house" && o.hx);
      return [k, houses.length > 20, obstacles.filter((o) => o.kind === "tree" && houses.some((h) => {
        const dx = o.x - h.x, dz = o.z - h.z, c = Math.cos(h.rot || 0), s = Math.sin(h.rot || 0);
        return Math.abs(dx * c - dz * s) < h.hx + 0.3 && Math.abs(dx * s + dz * c) < h.hz + 0.3;
      })).length];
    });
  });
  expect(r.length).toBeGreaterThan(1);
  for (const [k, built, trees] of r) expect([k, built, trees]).toEqual([k, true, 0]);
});

test("Stockholm: Christmas Eve by the water, with the town hall, the market and strings of lights over the streets", async ({ page }) => {
  await page.evaluate(() => setLevel("stockholm", true));
  for (const [lang, text] of [["nl", "Kerstavond in de hoofdstad"], ["sv", "Julafton i huvudstaden"], ["en", "Christmas Eve in the capital"]]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const names = ["townHall", "christmasMarket", "garlandMasts", "garlandStars", "yuleLights", "yuleBaubles", "spire", "barque", "tram", "ferry", "quay", "townHouses", "townBlocks", "streetLamps"];
    const houses = obstacles.filter((o) => o.kind === "house");
    const wallGap = Math.min(...houses.flatMap((o) => [-1, 1].flatMap((a) => [-1, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    // nothing stands in the big buildings, only the lit spruce on the market
    const big = houses.filter((o) => o.hx > 6 || o.hz > 14), inside = obstacles.filter((o) => o.kind !== "house" && big.some((h) => {
      const dx = o.x - h.x, dz = o.z - h.z, c = Math.cos(h.rot), s = Math.sin(h.rot); return Math.abs(dx * c - dz * s) < h.hx && Math.abs(dx * s + dz * c) < h.hz;
    })).map((o) => o.kind);
    const m = world.getObjectByName("christmasMarket").position, trees = obstacles.filter((o) => o.kind === "tree" && Math.hypot(o.x - m.x, o.z - m.z) < 16).length;
    // every string of lights hangs well over the road
    const stars = world.getObjectByName("garlandStars"), mx = new THREE.Matrix4(), p = new THREE.Vector3(), over = [];
    for (let i = 0; ; i++) { stars.getMatrixAt(i, mx); p.setFromMatrixPosition(mx); if (!Number.isFinite(p.x)) break; over.push(p.y - heightAt(p.x, p.z)); }
    let afloat = true; for (let q = 0; q < 400; q += 3) { stepCity(q); const g = life.ferry.g.position; if (waterAt(g.x, g.z) == null) afloat = false; }
    return { missing: names.filter((n) => !world.getObjectByName(n)), wallGap, inside, trees, stars: over.length, low: Math.min(...over), afloat, wet: houses.filter((o) => waterAt(o.x, o.z) != null).length, len: T.len, winter: T.winter, lamps: T.lamps };
  });
  expect(r).toMatchObject({ missing: [], inside: [], trees: 1, afloat: true, wet: 0, winter: true, lamps: 1 });
  expect(r.wallGap).toBeGreaterThan(9);
  expect(r.stars).toBeGreaterThan(15);
  expect(r.low).toBeGreaterThan(6);
  expect(r.len).toBeGreaterThan(6000);
});

test("Göteborg: an 11 km stage from the car factory through the harbour town, over a great suspension bridge and along the sea", async ({ page }) => {
  await page.evaluate(() => setLevel("goteborg", true));
  for (const [lang, text] of [
    ["nl", "Havenstad aan zee, een grote hangbrug en de scheren"],
    ["sv", "Hamnstad vid havet, en stor hängbro och skärgård"],
    ["en", "A harbour town by the sea, a great suspension bridge and the skerries"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    render(1, 1 / 60);
    const runs = [];
    for (let i = 0; i < M; i++) if (bridgeK[i] && !bridgeK[i - 1]) { let n = 0; while (bridgeK[i + n]) n++; runs.push([i, n]); }
    const over = runs.map(([i, n]) => { const s = S[i + (n >> 1)]; return s.y - waterAt(s.x, s.z); });
    // the ferry sails the river by the clock, always on the water, and under the high bridge
    const g = life.ferry.g, xs = []; let afloat = true;
    for (let q = 0; q < 400; q++) { stepCity(q); xs.push(g.position.x); if (waterAt(g.position.x, g.position.z) == null) afloat = false; }
    const names = ["townHouses", "townBlocks", "bridgeCables", "pylons", "quay", "gantryCrane", "harbourCrane", "containers", "barque", "tram", "redWhiteTower", "streetLamps", "freighter", "carFactory", "newCars", "lighthouse"];
    // every building stands clear of the road and its verges, and none of the forest's trees in the streets
    const wallGap = Math.min(...obstacles.filter((o) => o.kind === "house").flatMap((o) => [-1, 1].flatMap((a) => [-1, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    // beside the quay you fall into the water, on it you stand well over it
    const q = riverLine.pts[riverLine.pts.length >> 1];
    const quay = groundY(q.x, q.z + riverLine.w + 8) - q.y, wet = waterAt(q.x, q.z + riverLine.w - 2) === q.y;
    // over the high bridge at speed, pushed against its railing: the car stays up on the deck
    startRace(true); run(4 * 60);
    const [b0] = runs[1]; let low = 1e9;
    place(b0 + 4); st.h += 0.5; st.vx = Math.sin(st.h) * 25; st.vz = Math.cos(st.h) * 25;
    run(180, () => { input.gas = 1; input.steer = 0; low = Math.min(low, st.y - q.y); }); input.gas = 0;
    return { over, afloat, span: Math.max(...xs) - Math.min(...xs), missing: names.filter((n) => !world.getObjectByName(n)), wallGap, quay, wet, low, sunk: !!st.sunk, len: T.len,
      sea: waterAt(Math.max(...S.map((s) => s.x)) + 300, 0) != null && T.sunAt[0] > 0,
      shore: S.filter((s) => [90, 150, 220].some((d) => waterAt(s.x + d, s.z) != null)).length / M,
      lighthouse: Math.hypot(world.getObjectByName("lighthouse").position.x - S[T.fin].x, world.getObjectByName("lighthouse").position.z - S[T.fin].z) };
  });
  expect(r.missing).toEqual([]);
  expect(r.over).toHaveLength(2);
  expect(r.over[1]).toBeGreaterThan(15); // the ferry and the ships pass under it
  expect(r.over[0]).toBeLessThan(11);
  expect(r).toMatchObject({ afloat: true, wet: true, sunk: false });
  expect(r.span).toBeGreaterThan(600);
  expect(r.wallGap).toBeGreaterThan(9);
  expect(r.quay).toBeGreaterThan(2);
  expect(r.low).toBeGreaterThan(12);
  expect(r.len).toBeGreaterThan(10000);
  expect(r.sea).toBe(true); // in the west, where the sun goes down
  expect(r.shore).toBeGreaterThan(0.15);
  expect(r.lighthouse).toBeLessThan(140);
});

test("Österlen: an 11 km stage through yellow fields you can drive into, past a castle, a church, farms and a stone ship to the Baltic", async ({ page }) => {
  await page.evaluate(() => setLevel("osterlen", true));
  for (const [lang, text] of [
    ["nl", "Gele koolzaadvelden, vakwerkboerderijen en de Oostzee"],
    ["sv", "Gula rapsfält, korsvirkesgårdar och Östersjön"],
    ["en", "Yellow rape fields, half-timbered farms and the Baltic"]
  ]) {
    await page.evaluate((lang) => setLang(lang), lang);
    await expect(page.locator("#lDesc")).toContainText(text);
  }
  const r = await page.evaluate(() => {
    const names = ["castle", "church", "farm", "thatchedCottage", "storks", "stoneShip", "rapeField", "wheatField", "lighthouse"];
    const wallGap = Math.min(...obstacles.filter((o) => o.kind === "house").flatMap((o) => [-1, 1].flatMap((a) => [-1, 1].map((b) => {
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0), hx = o.hx || o.r, hz = o.hz || o.r; return roadDist(o.x + a * hx * c + b * hz * s, o.z - a * hx * s + b * hz * c);
    }))));
    // the fields: beside a good part of the road, never on it, and nothing hidden in them that a car could hit
    let yellow = 0, onRoad = 0, at = -1;
    for (let i = 0; i < M; i++) {
      const s = S[i], side = [-1, 1].filter((k) => cropAt(s.x + s.nx * 25 * k, s.z + s.nz * 25 * k) === "rape");
      if (side.length) yellow++; if (cropAt(s.x + s.nx * 8, s.z + s.nz * 8) || cropAt(s.x, s.z)) onRoad++;
      if (at < 0 && i > 200 && side.includes(1) && [40, 60, 80].every((d) => cropAt(s.x + s.nx * d, s.z + s.nz * d) === "rape")) at = i;
    }
    const hidden = obstacles.filter((o) => ["rock", "tree", "house"].includes(o.kind) && cropAt(o.x, o.z)).length;
    // the church's porch, which sticks out of the nave, is as solid as the rest
    const [chx, chz, turn] = T.country.church, px = chx + 2 * Math.cos(turn) + 8 * Math.sin(turn), pz = chz - 2 * Math.sin(turn) + 8 * Math.cos(turn);
    const porch = obstacles.some((o) => { const dx = px - o.x, dz = pz - o.z, c = Math.cos(o.rot), s = Math.sin(o.rot); return o.kind === "house" && Math.abs(dx * c - dz * s) < o.hx && Math.abs(dx * s + dz * c) < o.hz; });
    // straight off the road into the yellow: slower, but on through it
    startRace(true); run(4 * 60);
    const s = S[at]; Object.assign(st, { x: s.x + s.nx * 20, z: s.z + s.nz * 20, h: Math.atan2(s.nx, s.nz), idx: at }); st.vx = Math.sin(st.h) * 15; st.vz = Math.cos(st.h) * 15;
    let inIt = 0; run(120, () => { input.gas = 1; input.steer = 0; if (cropAt(st.x, st.z) === "rape") inIt++; }); input.gas = 0;
    const through = Math.hypot(st.x - s.x, st.z - s.z);
    // and over the jump the car flies
    place(Math.round(T.jumps[0] * M) - 25); st.vx = Math.sin(st.h) * 40; st.vz = Math.cos(st.h) * 40;
    let air = 0; run(150, () => { input.gas = 1; if (st.air) air++; }); input.gas = 0;
    const ship = world.getObjectByName("stoneShip");
    let bridges = 0; for (let i = 1; i < M; i++) if (bridgeK[i] && !bridgeK[i - 1]) bridges++;
    return { missing: names.filter((n) => !world.getObjectByName(n)), wallGap, porch, yellow: yellow / M, onRoad, hidden, at, inIt, through, air, bridges, len: T.len, stones: ship.userData.all || ship.count,
      sea: S.filter((s) => [110, 160].some((d) => waterAt(s.x - d, s.z) != null)).length / M };
  });
  expect(r).toMatchObject({ missing: [], onRoad: 0, hidden: 0, porch: true, stones: 59, bridges: 3 });
  expect(r.wallGap).toBeGreaterThan(9);
  expect(r.yellow).toBeGreaterThan(0.3);
  expect(r.at).toBeGreaterThan(0);
  expect(r.inIt).toBeGreaterThan(60);
  expect(r.through).toBeGreaterThan(35);
  expect(r.air).toBeGreaterThan(15);
  expect(r.len).toBeGreaterThan(10500);
  expect(r.sea).toBeGreaterThan(0.05);
});

test("beeches also grow on a level without the open farmland, and are drawn there", async ({ page }) => {
  const kinds = await page.evaluate(() => {
    Object.assign(LEVELS.smaland, { beech: true, forest: 1 });
    setLevel("smaland", true);
    return life.trees.filter((k) => k.n > 0).map((k) => k.kind);
  });
  expect(kinds).toContain("beech");
});

for (const part of [0, 1]) test(`a bridge has no verge: planks or slabs with a kerb up to the railing, on the road's slope, and they drive like the road (levels, part ${part + 1} of 2)`, async ({ page }) => {
  test.setTimeout(120000);
  await seed(page);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 2 === part).map((k) => {
    setLevel(k, true);
    const on = []; for (let i = 0; i < M - 1; i++) if (bridgeK[i] && bridgeK[i + 1] && !(CANAL && CANAL.gap[i])) on.push(i); // (a lifting bridge is one leaf of planks: js/canal.js)
    if (!on.length) return null;
    const list = []; world.traverse((o) => { if (o.name === "bridgeSides") list.push(o); });
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), ax = new THREE.Vector3(); let n = 0, off = 0, high = 0, step = 0; const near = new Set();
    for (const im of list) for (let i = 0; i < (im.userData.all || im.count); i++) {
      im.getMatrixAt(i, m); p.setFromMatrixPosition(m); n++; const j = nearest(p.x, p.z, 0, M), s = S[j], q = S[(j + 1) % M];
      near.add(j); const lat = Math.abs((p.x - s.x) * s.nx + (p.z - s.z) * s.nz); if (lat < W / 2 + 1 || lat > W / 2 + 3) off++;
      ax.setFromMatrixColumn(m, 0).normalize(); step = Math.max(step, Math.min(...[j, (j + M - 1) % M].map((e) => { const u = S[e], v = S[(e + 1) % M]; return Math.abs(Math.abs(ax.y) - Math.abs(v.y - u.y) / Math.hypot(v.x - u.x, v.y - u.y, v.z - u.z)); }))); // (the nearest sample is at either end of its piece of road)
      high = Math.max(high, Math.abs(p.y - (s.y + ((p.x - s.x) * s.tx + (p.z - s.z) * s.tz) * (q.y - s.y) / (Math.hypot(q.x - s.x, q.z - s.z)))));
    }
    // the car on the planks, and on the verge before the bridge
    const i = on[on.length >> 1], at = (i) => { const s = S[i]; place(i); st.x = s.x + s.nx * (W / 2 + 1.5); st.z = s.z + s.nz * (W / 2 + 1.5); st.idx = i; stepCar(1 / 60); return st.surf; };
    let land = on[0]; while (bridgeK[land] || tunnelK[land] || iceK[land]) land = (land + M - 1) % M; land = (land + M - 6) % M;
    const planks = list.every((o) => o.material.userData.look.uTile.value === surface("plank")); // (the grain of planks, not wood's streaks that look like waves)
    return { k, n, planks, wood: !!T.river && T.river.bridge === "wood", off, high, step, bare: on.filter((i) => !near.has(i) && !near.has(i + 1)).length, surf: at(i), verge: at(land) };
  }).filter(Boolean), part);
  expect(r.length).toBeGreaterThan(5);
  for (const x of r) { expect(x, x.k).toMatchObject({ off: 0, bare: 0, surf: 0 }); expect(x.planks, x.k).toBe(x.wood); expect(x.verge, x.k).not.toBe(0); expect(x.n, x.k).toBeGreaterThan(10); expect(x.step, x.k).toBeLessThan(0.01); expect(x.high, x.k).toBeLessThan(0.3); }
});
