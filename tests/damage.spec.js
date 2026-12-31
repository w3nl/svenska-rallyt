// Damage, the wrong way, and the spectators' pens: a hit bends the car (and you see and feel it), a moose is heavy
// but gives, driving against the lap shows a warning, and nobody in the crowd can be reached by a car.
const { test, expect } = require("@playwright/test");
const { seed, noErrors, startAndGo, settingsTo } = require("./helpers");

test.beforeEach(async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    T.wind = [0, 0];
    // drive at one obstacle 12 m ahead at `speed` m/s on an otherwise empty track (as in collide.spec.js)
    window.crash = (kind, side = 0, extra = {}, speed = 20, n = 90) => {
      place(100); repairCar();
      const f = [Math.sin(st.h), Math.cos(st.h)], r = [Math.cos(st.h), -Math.sin(st.h)];
      const ox = st.x + f[0] * 12 + r[0] * side, oz = st.z + f[1] * 12 + r[1] * side;
      const o = Object.assign({ x: ox, z: oz, r: 0.45, kind }, extra);
      const saved = obstacles; obstacles = [o];
      st.vx = f[0] * speed; st.vz = f[1] * speed;
      run(n);
      obstacles = saved;
      return { speed: Math.hypot(st.vx, st.vz), dmg: Object.assign({}, st.dmg), moved: Math.hypot(o.x - ox, o.z - oz), o };
    };
    // how far the body's vertices are from where they were built (the dents)
    window.dentDepth = () => Math.max(0, ...me.shell.map((m) => {
      const p = m.geometry.attributes.position.array, o = m.userData.orig; if (!o) return 0;
      let d = 0; for (let i = 0; i < p.length; i++) d = Math.max(d, Math.abs(p[i] - o[i])); return d;
    }));
  });
});
test.afterEach(async ({ page }) => { noErrors(page); });

test("a tree head-on bends the front: dents, less power, steam, the HUD shows it, and a new race repairs it", async ({ page }) => {
  await startAndGo(page);
  const lampsNew = await page.evaluate(() => { render(1, 1 / 60); return me.lampM.emissiveIntensity; }); // before the crash
  const r = await page.evaluate(() => {
    const hit = crash("tree", 0);
    const dented = dentDepth();
    // full gas for four seconds from standstill on the road: the bent car is slower
    const pull = () => { place(100); st.running = true; run(240, () => { input.gas = 1; }); input.gas = 0; return Math.hypot(st.vx, st.vz); };
    const bent = pull();
    render(1, 1 / 60);
    const hud = !$("dmgBox").hidden, bar = parseFloat($("dmgBar").style.width);
    const lamps = me.body.children.filter((c) => c.material === me.brokenM).length;
    repairCar(); const whole = pull();
    return { front: hit.dmg.f, side: hit.dmg.l + hit.dmg.rt, dented, bent, whole, hud, bar, lamps };
  });
  expect(r.front).toBeGreaterThan(0.2);
  expect(r.side).toBe(0);
  expect(r.dented).toBeGreaterThan(0.05);
  expect(r.dented).toBeLessThan(0.33); // never more than DENT_MAX
  expect(r.bent).toBeLessThan(r.whole * 0.97);
  expect(r.hud).toBe(true);
  expect(r.bar).toBeGreaterThan(5);
  // a new race: as good as new
  const n = await page.evaluate(() => { startRace(true); render(1, 1 / 60); return { d: carHealth(), dent: dentDepth(), hud: $("dmgBox").hidden, lamps: me.lampM.emissiveIntensity }; });
  expect(n).toEqual({ d: 1, dent: 0, hud: true, lamps: lampsNew });
});

test("a nudge leaves no mark, a soft straw bale hardly any, and a bent side pulls the steering towards it", async ({ page }) => {
  const r = await page.evaluate(() => {
    const nudge = crash("tree", 0, {}, 2.5), straw = crash("straw", 0, { hx: 0.35, hz: 3, rot: 0 }, 20), tree = crash("tree", 0, {}, 20);
    // drive straight with the left side bent: the car drifts to the left (+x is the car's left)
    place(100); repairCar(); st.dmg.l = 1; st.running = true; const h0 = st.h;
    const saved = mode; mode = "race";
    run(120, () => { input.gas = 0.6; input.steer = 0; }); input.gas = 0;
    const turned = st.h - h0;
    mode = saved; st.running = false; repairCar();
    return { nudge: nudge.dmg.f, straw: straw.dmg.f, tree: tree.dmg.f, turned };
  });
  expect(r.nudge).toBe(0);
  expect(r.straw).toBeLessThan(r.tree * 0.25);
  expect(r.turned).toBeGreaterThan(0.05);
});

test("a hit on the side bends that side", async ({ page }) => {
  const r = await page.evaluate(() => {
    place(100); repairCar();
    // the car slides sideways to its left (+x) into a tree at 15 m/s: the car is hit on its left side
    const h = st.h, rx = Math.cos(h), rz = -Math.sin(h);
    const saved = obstacles; obstacles = [{ x: st.x + rx * 2.2, z: st.z + rz * 2.2, r: 0.45, kind: "tree" }];
    st.vx = rx * 15; st.vz = rz * 15; run(60); obstacles = saved;
    return Object.assign({}, st.dmg);
  });
  expect(r.l).toBeGreaterThan(0.1);
  expect(r.rt + r.f + r.r).toBe(0);
});

test("a moose is heavy but gives: the car is wrecked, the moose staggers aside and walks back", async ({ page }) => {
  const r = await page.evaluate(() => {
    const elk = crash("elk", 0, { r: 1.4 }, 20), rd = crash("elk", 0, { r: 0.9, m: 120 }, 20);
    return { elkSpeed: elk.speed, elkMoved: elk.moved, elkDmg: elk.dmg.f, deerSpeed: rd.speed, deerMoved: rd.moved };
  });
  expect(r.elkSpeed).toBeLessThan(15);    // a moose takes much of 72 km/h
  expect(r.elkSpeed).toBeGreaterThan(2);  // but it is not a wall
  expect(r.elkMoved).toBeGreaterThan(0.5); // it is pushed aside
  expect(r.elkDmg).toBeGreaterThan(0.3);
  expect(r.deerSpeed).toBeGreaterThan(r.elkSpeed); // a reindeer is lighter
  expect(r.deerMoved).toBeGreaterThan(r.elkMoved);
  // an animal on a level walks back to where its walk has it
  const back = await page.evaluate(() => {
    setLevel("jamtland", true);
    const a = life.animals.find((x) => x.o.m === 120), o = a.o; stepAnimals(1000); const x0 = o.x;
    o.sx = 3; o.sz = 0; o.svx = 0; o.svz = 0; o.stagger = 1; stepAnimals(1000);
    const pushed = o.x - x0;
    run(60 * 12); stepAnimals(1000);
    return { pushed, left: Math.abs(o.x - x0), still: o.stagger };
  });
  expect(back.pushed).toBeCloseTo(3, 1);
  expect(back.left).toBeLessThan(0.1);
  expect(back.still).toBe(0);
});

test("driving the wrong way shows a warning, and it goes once you turn round", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    place(20); st.running = true; st.h += Math.PI; // turned round on the road, on the flat by the start (uphill it takes a little longer)
    const shown = () => { render(1, 1 / 60); return !$("wrongWay").hidden; };
    const early = (run(20, () => { input.gas = 1; }), shown());
    run(100, () => { input.gas = 1; input.steer = 0; });
    const wrong = shown();
    place(20); st.running = true; run(60, () => { input.gas = 1; });
    const right = shown();
    input.gas = 0;
    return { early, wrong, right };
  });
  expect(r).toEqual({ early: false, wrong: true, right: false });
  await expect(page.locator("#wrongWay")).toHaveText(/Wrong way/);
});

// (In parts, each a test of its own: the time it takes grows with every new level.)
// On every level, drive flat out from the road at every spectator, straight and at an angle from either end of the
// pen: the straw bales and the rail fence keep every car away from every person.
for (const part of [0, 1, 2, 3]) test(`nobody in the crowd can be reached: every spectator stands in a pen of straw bales and a fence (levels, part ${part + 1} of 4)`, async ({ page }) => {
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 4 === part).map((k) => {
    setLevel(k, true); T.wind = [0, 0];
    const people = obstacles.filter((o) => o.kind === "person"), b = carBody(C), out = { k, people: people.length, reached: 0, tries: 0, straw: obstacles.filter((o) => o.kind === "straw").length };
    for (let n = 0; n < people.length; n += 3) {
      const p = people[n], i = nearest(p.x, p.z, 0, M / 2);
      for (const di of [0, -12, 12]) {
        const s = S[(i + di + M) % M];
        place((i + di + M) % M); repairCar();
        const h = Math.atan2(p.x - s.x, p.z - s.z); st.h = h; st.ph = h;
        st.vx = Math.sin(h) * 30; st.vz = Math.cos(h) * 30; out.tries++;
        for (let q = 0; q < 90; q++) {
          run(1);
          if (people.some((o) => Math.hypot(o.x - st.x, o.z - st.z) < 4 && contactCircle(st.x, st.z, st.h, b.a, b.b, o.x, o.z, o.r))) { out.reached++; break; }
        }
      }
    }
    return out;
  }), part);
  expect(r.length).toBeGreaterThan(0);
  for (const l of r) {
    expect(l.people, l.k).toBeGreaterThan(20);
    expect(l.straw, l.k).toBeGreaterThan(50);
    expect(l.reached, l.k + ": " + l.reached + " of " + l.tries).toBe(0);
  }
});

test("the wooden fence breaks where you hit it, the stone wall does not, and there is no gap to slip through", async ({ page }) => {
  const r = await page.evaluate(() => {
    const drive = (o) => {
      const s = S[nearest(o.x, o.z, 0, M / 2)], i = nearest(o.x, o.z, 0, M / 2);
      place(i); repairCar();
      // aim at the gap half a piece along, where the old fence (a post every third piece) let a car through
      const tx = o.x + Math.sin(o.rot) * o.hz, tz = o.z + Math.cos(o.rot) * o.hz, h = Math.atan2(tx - st.x, tz - st.z);
      st.h = st.ph = h; st.vx = Math.sin(h) * 18; st.vz = Math.cos(h) * 18;
      const d0 = Math.hypot(tx - s.x, tz - s.z);
      run(90);
      return { through: (st.x - s.x) * Math.sin(h) + (st.z - s.z) * Math.cos(h) > d0 + 3, speed: Math.hypot(st.vx, st.vz) };
    };
    setLevel("smaland", true); T.wind = [0, 0];
    const fences = obstacles.filter((o) => o.kind === "fence"), f = fences[Math.floor(fences.length / 3)];
    const wood = drive(f), broke = fences.filter((o) => o.knocked).length;
    resetDebris(); const back = fences.every((o) => !o.knocked && !o.mesh);
    setLevel("gotland", true); T.wind = [0, 0];
    const walls = obstacles.filter((o) => o.kind === "rock" && o.hx), stone = drive(walls[Math.floor(walls.length / 3)]);
    return { fences: fences.length, wood, broke, back, walls: walls.length, stone, gotlandFences: obstacles.filter((o) => o.kind === "fence").length };
  });
  expect(r.fences).toBeGreaterThan(50);
  expect(r.broke).toBeGreaterThan(0);  // you smash through, and lose speed doing it
  expect(r.wood.speed).toBeLessThan(18);
  expect(r.back).toBe(true);
  expect(r.walls).toBeGreaterThan(50);
  expect(r.stone.through).toBe(false); // the wall stops you
  expect(r.stone.speed).toBeLessThan(6);
  expect(r.gotlandFences).toBe(0);
});

test("hits add up on the parts near them: a lamp breaks, the glass cracks and then breaks, a tyre goes flat", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const broken = () => me.body.children.filter((c) => c.material === me.brokenM).length;
    // one tree head-on: the headlights at the front break, the glass cracks
    crash("tree", 0);
    const after1 = { lamps: broken(), glass: st.dmg.glass, map: !!me.glassM.map, opacity: me.glassM.opacity };
    // more hits: the glass breaks
    for (let i = 0; i < 3; i++) { const f = [Math.sin(st.h), Math.cos(st.h)], saved = obstacles; obstacles = [{ x: st.x + f[0] * 8, z: st.z + f[1] * 8, r: 0.45, kind: "tree" }]; st.vx = f[0] * 18; st.vz = f[1] * 18; run(60); obstacles = saved; }
    const after2 = { glass: st.dmg.glass, opacity: me.glassM.opacity };
    return { after1, after2 };
  });
  expect(r.after1.lamps).toBeGreaterThan(0);
  expect(r.after1.glass).toBeGreaterThan(0.25);
  expect(r.after1.map).toBe(true);
  expect(r.after2.glass).toBeGreaterThan(0.6);
  expect(r.after2.opacity).toBeLessThan(0.4);
  // a blow on the front left wheel: that tyre goes flat, the wheel sinks, the car pulls left and is slower
  const t = await page.evaluate(() => {
    place(100); repairCar(); st.running = true;
    const h = st.h, rx = Math.cos(h), rz = -Math.sin(h), fx = Math.sin(h), fz = Math.cos(h), wz = C.shape.wf;
    const saved = obstacles; obstacles = [{ x: st.x + rx * 1.6 + fx * wz, z: st.z + rz * 1.6 + fz * wz, r: 0.45, kind: "rock" }];
    st.vx = rx * 16; st.vz = rz * 16; run(40); obstacles = saved;
    const tyre = st.dmg.tyre.slice(), sunk = me.wheels[1].position.y < me.wheels[0].position.y - 0.05;
    const drive = () => { place(100); st.running = true; const h0 = st.h; run(180, () => { input.gas = 1; input.steer = 0; }); input.gas = 0; return { v: Math.hypot(st.vx, st.vz), turn: st.h - h0 }; };
    const flatRun = drive(); render(1, 1 / 60); const note = $("dmgNote").textContent;
    const keep = st.dmg; repairCar(); const whole = drive(); render(1, 1 / 60);
    return { tyre, sunk, flatRun, whole, note, noteAfter: $("dmgNote").hidden, wheelBack: me.wheels[1].position.y === me.wheels[0].position.y, glassBack: !me.glassM.map, lampsBack: me.body.children.every((c) => c.material !== me.brokenM) };
  });
  expect(t.tyre[1]).toBeGreaterThan(0.3); // front left
  expect(t.tyre[0]).toBeLessThan(0.3);
  expect(t.sunk).toBe(true);
  expect(t.flatRun.v).toBeLessThan(t.whole.v * 0.95);
  expect(t.flatRun.turn).toBeGreaterThan(t.whole.turn + 0.05); // to the left (+h)
  expect(t.note).toMatch(/Flat tyre/);
  expect(t).toMatchObject({ noteAfter: true, wheelBack: true, glassBack: true, lampsBack: true });
});

test("a wreck smokes from under the bonnet and still drives home", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    // four seconds of full gas from standstill on an empty track, whole and as a wreck
    const drive = () => {
      place(100); st.running = true; const saved = obstacles; obstacles = [];
      run(240, () => { input.gas = 1; input.steer = 0; }); input.gas = 0; obstacles = saved;
      return Math.hypot(st.vx, st.vz);
    };
    repairCar(); const whole = drive();
    repairCar(); Object.assign(st.dmg, { f: 1, r: 1, l: 1, rt: 1, glass: 1, tyre: [1, 1, 1, 1] });
    const wreck = drive();
    const dark = dust.some((d) => d.m.visible && d.m.material.color.getHex() < 0x505050);
    return { whole, wreck, dark, health: carHealth() };
  });
  expect(r.wreck).toBeGreaterThan(r.whole * 0.4); // it still drives: at least half the power, always
  expect(r.wreck).toBeLessThan(r.whole * 0.7);
  expect(r.dark).toBe(true);                      // black smoke from the engine
  expect(r.health).toBe(0);
});

test("the damage bar shows for a few seconds after a hit, always, or never, as set in the settings", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const shown = () => { render(1, 1 / 60); return !$("dmgBox").hidden; };
    const out = {};
    for (const how of ["hit", "always", "off"]) {
      SETTINGS.damage = how; repairCar(); shown();
      st.dmg.f = 0.4; const now = shown();
      st.hpAt -= (DMG_SHOW_TIME + 1) * 1000; const later = shown(); // DMG_SHOW_TIME later
      out[how] = [now, later];
    }
    return out;
  });
  expect(r).toEqual({ hit: [true, false], always: [true, true], off: [false, false] });
  // the setting itself, in the settings screen
  await page.evaluate(() => { toMenu(); openSettings("choose"); });
  await settingsTo(page, "picture");
  await page.locator('#setDamage [data-dmg="off"]').click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).damage)).toBe("off");
  await expect(page.locator('#setDamage [data-dmg="off"]')).toHaveClass(/on/);
});

test("the wind in the HUD is off for a new player, and can be switched on and off in the settings", async ({ page }) => {
  await startAndGo(page);
  const shown = () => page.evaluate(() => { render(1, 1 / 60); return !$("wind").hidden; });
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("rallyt-settings")).wind);
  expect(await shown()).toBe(false);
  await page.evaluate(() => { pause(); openSettings("pauseCard"); });
  await settingsTo(page, "picture");
  for (const on of [true, false]) {
    await page.locator("#setWind").click();
    await expect(page.locator("#setWind")).toHaveAttribute("aria-checked", String(on));
    expect([await shown(), await saved()]).toEqual([on, on]);
  }
});

test("the ice fishers of Arjeplog sit behind a snow wall: a car on the ice never drives through one", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("arjeplog", true); startRace(true); run(4 * 60);
    const men = []; world.traverse((o) => { if (o.name === "iceFisher") { const p = o.getWorldPosition(new THREE.Vector3()); men.push([p.x, p.z]); } });
    let touched = 0;
    for (const [x, z] of men) for (let k = 0; k < 8; k++) {
      const a = k / 8 * 2 * Math.PI; Object.assign(st, { x: x - Math.sin(a) * 12, z: z - Math.cos(a) * 12, h: a, w: 0, y: groundY(x, z) });
      st.vx = Math.sin(a) * 30; st.vz = Math.cos(a) * 30;
      run(60, () => { input.gas = 1; const dx = x - st.x, dz = z - st.z, s = Math.sin(st.h), c = Math.cos(st.h); if (Math.abs(dx * s + dz * c) < CARS[carI].len / 2 + 0.25 && Math.abs(dx * c - dz * s) < CARS[carI].wid / 2 + 0.25) touched++; });
    }
    input.gas = 0;
    return { men: men.length, touched };
  });
  expect(r.men).toBeGreaterThan(2);
  expect(r.touched).toBe(0);
});

test("on the redrawn cars the turn signals break too, and the keel on Uggla's bonnet dents with it and comes back whole", async ({ page }) => {
  const r = await page.evaluate(() => {
    const res = {};
    for (const name of ["Uggla", "Varg", "Älg", "Hjort", "Räv", "Lodjur", "Örn", "Björn"]) {
      const c = makeCar(CARS.find((d) => d.name === name), ""), orange = c.lamps[name !== "Björn" ? 3 : 2], own = c.body.children.filter((m) => m.material === orange);
      const all = own.length, moved = (m) => { const p = m.geometry.attributes.position.array, o = m.userData.orig; let d = 0; for (let i = 0; i < p.length; i++) d = Math.max(d, Math.abs(p[i] - o[i])); return d; };
      const other = makeCar(CARS.find((d) => d.name === name), ""), dents = [];
      for (const x of [-0.7, 0, 0.7]) for (const z of [2, -2]) dents.push({ lx: x, lz: z, nx: 0, nz: -Math.sign(z), d: 0.5 });
      dentCar(c, dents, null);
      res[name] = { all, broken: own.filter((m) => m.material === c.brokenM).length };
      if (name === "Uggla") {
        // the keel: the narrow piece of the shell on the bonnet
        const find = (car) => car.shell.find((m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return b.max.x < 0.2 && b.min.z > 0.5; });
        const mine = c.shell[other.shell.indexOf(find(other))];
        res.keel = { bent: moved(mine), shared: mine.geometry === find(other).geometry };
        dentCar(c, [], null, true); res.keel.back = moved(mine); res.lampsBack = own.every((m) => m.material === orange);
      }
    }
    return res;
  });
  for (const name of ["Uggla", "Varg", "Älg", "Hjort", "Räv", "Lodjur", "Örn", "Björn"]) { expect(r[name].all, name).toBeGreaterThan(0); expect(r[name].broken, name).toBeGreaterThan(0); }
  expect(r.keel.bent).toBeGreaterThan(0.05);
  expect(r.keel).toMatchObject({ shared: false, back: 0 });
  expect(r.lampsBack).toBe(true);
});
