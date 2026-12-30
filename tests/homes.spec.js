// The homes of js/homes.js: a drive with a car, a garden with who lives there, a letterbox, round every cottage beside the road.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1, 2]) test(`the cottages are homes: clear of the road, of the water and of what else stands there (levels, part ${part + 1} of 3)`, async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 3 === part).map((k) => {
    setLevel(k, true);
    const out = { k, homes: life.homes.length, yards: 0, cars: 0, near: 1e9, wet: 0, within: [], nan: 0, gap: -1, over: 0 };
    // is there anything but the garden's own trees, people and fence (and the house's extension) in the garden, or on the drive but the car?
    for (const h of life.homes) {
      const P = h.plan, c = Math.cos(P.rot), q = Math.sin(P.rot), local = (o) => { const dx = o.x - P.x, dz = o.z - P.z; return [(dx * c - dz * q) * P.r, dx * q + dz * c]; };
      if (P.garden && P.drive) out.yards++; if (h.car) out.cars++;
      // the drive goes on to the tarmac, without a strip of verge between them, and not onto the road
      if (P.drive) { const G = world.children.find((g) => g.name === "home" && g.position.x === h.x && g.position.z === h.z), v = G.children.find((m) => m.name === "homePath").geometry.attributes.position; let d = 1e9; for (let i = 0; i < v.count; i++) d = Math.min(d, roadDist(v.getX(i) + h.x, v.getZ(i) + h.z)); out.gap = Math.max(out.gap, d - W / 2); out.over = Math.max(out.over, W / 2 - d); }
      h.small.geometry.computeBoundingBox(); if (!isFinite(h.small.geometry.boundingBox.max.lengthSq())) out.nan++;
      for (const o of obstacles) {
        if (Math.hypot(o.x - P.x, o.z - P.z) > 22) continue; const [p, a] = local(o);
        if (P.garden && p > -4.6 && p < P.front - 0.4 && a > -12.6 && a < -3.6 && !["tree", "person"].includes(o.kind) && !(o.kind === "house" && a > -4.2 && P.house.boxes.some((b) => b[1] < 0))) out.within.push([o.kind, +p.toFixed(1), +a.toFixed(1)]);
        if (P.drive && p > -3 && p < 12 && Math.abs(a - HOME_DRIVE) < 1.5 && o.kind !== "parked") out.within.push(["drive", o.kind, +p.toFixed(1), +a.toFixed(1)]);
      }
    }
    for (const o of obstacles) if (o.kind === "parked") { out.near = Math.min(out.near, roadDist(o.x, o.z)); if (waterAt(o.x, o.z) != null) out.wet++; }
    return out;
  }), part);
  for (const l of r) { expect(l, l.k).toMatchObject({ within: [], wet: 0, nan: 0 }); expect(l.gap, l.k).toBeLessThan(0.05); expect(l.over, l.k).toBeLessThan(0.3); if (l.cars) expect(l.near, l.k).toBeGreaterThan(5 + 3.5 + 1.5); }
  expect(r.reduce((s, l) => s + l.yards, 0)).toBeGreaterThan(8);
});

test("a parked car stands firm, a letterbox falls and is back for the next race, and in the distance a lighter one stands there", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const h = life.homes.find((q) => q.car), o = obstacles.find((q) => q.kind === "parked"), out = {};
    // straight at it along the drive, from the road
    const drive = (x, z, dir, v) => { st.x = x - Math.sin(dir) * 9; st.z = z - Math.cos(dir) * 9; st.h = dir; st.vx = Math.sin(dir) * v; st.vz = Math.cos(dir) * v; st.w = 0; st.y = groundY(st.x, st.z); st.idx = nearest(st.x, st.z, 0, M); };
    drive(o.x, o.z, h.plan.road + Math.PI, 12); const at = [o.x, o.z]; let least = 1e9; for (let i = 0; i < 150; i++) { stepCar(1 / 60); least = Math.min(least, Math.hypot(st.x - o.x, st.z - o.z)); }
    out.stood = o.x === at[0] && o.z === at[1]; out.least = least;
    const [bx, bz] = h.plan.to(8.7, HOME_DRIVE + 2.5), b = obstacles.find((q) => q.kind === "pole" && Math.hypot(q.x - bx, q.z - bz) < 0.01);
    drive(bx, bz, h.plan.road + Math.PI / 2, 14); for (let i = 0; i < 60; i++) stepCar(1 / 60);
    out.fell = !!b.knocked; resetDebris(); out.back = !b.knocked && Math.hypot(b.x - bx, b.z - bz) < 0.01;
    // the real car (its shape is there from "mid" quality) near the camera only
    camera.position.set(h.x + 20, 5, h.z); h.near = h.near || new THREE.Object3D(); stepHomes(); out.close = [h.near.visible, h.far.visible];
    camera.position.set(h.x + 200, 5, h.z); stepHomes(); out.away = [h.near.visible, h.far.visible]; h.near = null;
    return out;
  });
  expect(r).toMatchObject({ stood: true, fell: true, back: true, close: [true, false], away: [false, true] });
  expect(r.least).toBeGreaterThan(2);
});

test("every region has houses of its own, no two neighbours alike, and a car bumps into what is built on to them", async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate(() => {
    const out = { kinds: {}, twins: [], odd: [], sheds: {}, inside: [] };
    for (const [k, L] of Object.entries(LEVELS)) for (const h of L.houses || []) if (!HOUSES[h]) out.odd.push([k, h]);
    for (const k of ["smaland", "gotland", "arjeplog", "roslagen", "abisko"]) {
      setLevel(k, true);
      const looks = life.homes.map((h) => JSON.stringify([houseLook(h.plan.n).col, houseLook(h.plan.n).front, h.plan.house.boxes.length, h.plan.shed]));
      out.kinds[k] = [...new Set(life.homes.map((h) => Object.keys(HOUSES).find((q) => HOUSES[q] === houseLook(h.plan.n).H)))].sort();
      looks.forEach((l, i) => { if (i && l === looks[i - 1]) out.twins.push([k, i]); });
      for (const h of life.homes) {
        const P = h.plan, c = Math.cos(P.rot), q = Math.sin(P.rot);
        if (P.shed) out.sheds[P.shed] = (out.sheds[P.shed] || 0) + 1;
        // each extension, porch and garage has its obstacle; the garage and carport leave room for the car, and none stands near the road
        for (const [a, b, hx, hz] of P.house.boxes) { const x = P.x + a * c + b * q, z = P.z - a * q + b * c; if (!obstacles.some((o) => o.kind === "house" && o.hx === hx && o.hz === hz && Math.hypot(o.x - x, o.z - z) < 0.01) || roadDist(x, z) < W / 2 + 4) out.odd.push([k, "box", P.n]); }
        if (P.shed === "garage") { const [x, z] = P.to(-6.9, HOME_DRIVE); if (!obstacles.some((o) => o.kind === "house" && Math.hypot(o.x - x, o.z - z) < 0.01)) out.odd.push([k, "garage", P.n]); }
        if (h.car) for (const o of obstacles) if (o.kind !== "parked" && Math.hypot(o.x - h.car.x, o.z - h.car.z) < 1.3) out.inside.push([k, P.n, o.kind]);
      }
    }
    return out;
  });
  expect(r).toMatchObject({ twins: [], odd: [], inside: [], kinds: { gotland: ["kalk"], arjeplog: ["timber"], smaland: ["red"], roslagen: ["painted", "red"], abisko: ["red", "timber"] } });
  expect(r.sheds.garage).toBeGreaterThan(3); expect(r.sheds.carport).toBeGreaterThan(3);
});

test("the parked and the new cars are the game's own: other ones per level, mostly everyday ones, the light ones as big as the real ones", async ({ page }) => {
  test.setTimeout(180000);
  const r = await page.evaluate(() => {
    const out = { kinds: {}, size: [], heavy: 0, nan: 0 }, box = (g) => { g.computeBoundingBox(); return g.boundingBox.getSize(new THREE.Vector3()); };
    for (const k of ["smaland", "stockholm", "trollhattan"]) {
      setLevel(k, true); out.kinds[k] = [...new Set(life.homes.filter((h) => h.car).map((h) => h.car.name))];
      if (out.kinds[k].some((n) => !CARS.some((d) => d.name === n) || T.winter && CARS.find((d) => d.name === n).shape.open)) out.size.push(k);
    }
    // mostly everyday cars: the rare ones seldom and never two alike, the supercar never; the picks of many seeds show how often
    const seen = {}, seed = T.seed; for (let k = 1; k <= 600; k++) { T.seed = k * 7 + 100003; const l = homeKinds(); if (homeShare(l[0]) < 1 || homeShare(l[1]) < 1) out.size.push(["first", l[0].name, l[1].name]); l.forEach((d) => (seen[d.name] = (seen[d.name] || 0) + 1)); } T.seed = seed;
    out.odd = Object.keys(HOME_RARE).filter((n) => !CARS.some((d) => d.name === n) || seen[n] > seen.Hare / 2); out.super = seen.Kungsfiskare || 0; out.hare = seen.Hare > 40; out.twice = [];
    for (const k in LEVELS) { setLevel(k, true); const l = life.homes.filter((h) => h.car).map((h) => h.car.name), rare = l.filter((n) => n in HOME_RARE); if (new Set(rare).size < rare.length || rare.length > l.length / 2 || l.some((n, i) => i && n === l[i - 1])) out.twice.push([k, l]); }
    // at the factories and on the drives of the two car towns only cars built in that town, and in the yard those very models
    out.town = ["goteborg", "trollhattan"].map((k) => {
      setLevel(k, true); const home = HOME_CARS[k], yard = world.children.filter((m) => m.name === "newCars"), n = (g) => g.attributes.position.count;
      return FACTORY_CARS[k].every((c) => home.includes(c)) && life.homes.every((h) => !h.car || home.includes(h.car.name)) && yard.length === FACTORY_CARS[k].length && yard.every((m, i) => n(m.geometry) === n(lightCar(CARS.find((d) => d.name === FACTORY_CARS[k][i]))[0]));
    });
    const made = world.children.filter((m) => m.name === "newCars"); out.made = made.length; out.many = made.reduce((s, m) => s + (m.userData.all || m.count), 0);
    for (const d of CARS) {
      const [a, b] = lightCar(d), g = mergeTinted(a, d.col, b), s = box(g), n = g.attributes.position; out.heavy = Math.max(out.heavy, n.count / 3);
      for (let i = 0; i < n.array.length; i++) if (!isFinite(n.array[i]) || !isFinite(g.attributes.normal.array[i])) out.nan++;
      const top = Math.max(...d.shape.cab.map((q) => q[1])); // its length, width (with mirrors) and height
      if (Math.abs(s.z - d.len) > 0.35 || s.x < d.wid - 0.05 || s.x > d.wid + 0.35 || g.boundingBox.min.y < -0.01 || Math.abs(g.boundingBox.max.y - top) > 0.25) out.size.push([d.name, s.x, s.y, s.z, d.len, d.wid, top]);
    }
    const seats = parkedCar("Svala").attributes.position.count, full = CARS.find((d) => d.name === "Svala"); const car = makeCar(full); let n = 0; car.group.traverse((o) => { if (o.isMesh) n += (o.geometry.index || o.geometry.attributes.position).count; });
    out.empty = seats < n; out.from = out.kinds.trollhattan.every((k) => HOME_CARS.trollhattan.includes(k)); return out;
  });
  expect(r).toMatchObject({ size: [], nan: 0, made: 3, empty: true, from: true, town: [true, true], odd: [], super: 0, hare: true, twice: [] }); expect(r.many).toBeGreaterThan(40); expect(r.heavy).toBeLessThan(2000);
  for (const k in r.kinds) expect(r.kinds[k].length, k).toBeGreaterThan(1);
  expect(r.kinds.smaland).not.toEqual(r.kinds.stockholm);
});

test("in winter a car on the drive is snowed over, but not one under a carport, nor any in summer", async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate(() => {
    const snowy = (o) => !!o && o.material.customProgramCacheKey().startsWith("snowyCar"), out = {};
    for (const k of ["varmland", "smaland"]) {
      setLevel(k, true);
      const cars = life.homes.filter((h) => h.car), feud = (life.feud && life.feud.far) || [];
      out[k] = { open: cars.filter((h) => h.plan.shed !== "carport").map((h) => snowy(h.far)), roofed: cars.filter((h) => h.plan.shed === "carport").map((h) => snowy(h.far)), feud: feud.map(snowy), winter: !!T.winter };
    }
    return out;
  });
  expect(r.varmland.winter).toBe(true); expect(r.smaland.winter).toBe(false);
  expect(r.varmland.open.length).toBeGreaterThan(0); expect(r.varmland.open.every(Boolean)).toBe(true);
  expect(r.varmland.roofed.some(Boolean)).toBe(false);
  expect([...r.smaland.open, ...r.smaland.roofed, ...r.smaland.feud].some(Boolean)).toBe(false);
});
