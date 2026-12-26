// The animals of js/animals.js (wild ones, cows and horses in their fields, swans and seals), and the people who go about:
// on the Christmas market, on the ice rink and round the midsummer pole.
const { test, expect } = require("@playwright/test");
const fs = require("fs"), path = require("path");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1, 2]) test(`every level has its animals: off the road, out of the water, in their fields, clear of what stands there (levels, part ${part + 1} of 3)`, async ({ page }) => {
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 3 === part).map((k) => {
    setLevel(k, true);
    const L = LEVELS[k], out = { k, near: 1e9, wet: 0, astray: 0, hit: 0, dry: 0, kinds: [], missing: [] };
    const mine = life.animals.filter((a) => WILD[a.g.name] || a.pen), solid = obstacles.filter((o) => ["house", "straw", "rail", "wall"].includes(o.kind));
    for (let q = 0; q < 200; q++) { // twenty minutes of their day
      stepAnimals(1e6 + q * 6);
      for (const a of mine) {
        const { x, z } = a.o; if (!a.pen) out.near = Math.min(out.near, roadDist(x, z));
        if (waterAt(x, z) != null) out.wet++;
        if (a.pen && !inPen(a.pen, x, z)) out.astray++;
      }
    }
    stepAnimals(mine[0].hx); for (const a of mine) if (!a.pen && solid.some((o) => Math.hypot(o.x - a.hx, o.z - a.hz) < 1.5)) out.hit++;
    for (const s of life.swim) if (s.m) for (let c = 0; c < 8; c++) if (waterAt(s.x + Math.cos(c * 0.785) * s.R, s.z + Math.sin(c * 0.785) * s.R) == null) out.dry++;
    const names = new Set([...life.animals.map((a) => a.g.name), ...life.swim.filter((s) => s.m).map((s) => s.m.name)]);
    out.missing = [...Object.keys(L.wild), ...(L.pasture || []).map((p) => p[2]), ...(L.swans ? ["swan"] : [])].filter((n) => !names.has(n)); if (L.seals && !life.seals.length) out.missing.push("seal");
    out.pens = (L.pasture || []).length === new Set(life.animals.filter((a) => a.pen && ["cow", "horse", "sheep", "goat"].includes(a.g.name)).map((a) => a.pen)).size;
    return out;
  }), part);
  for (const l of r) expect(l, l.k).toMatchObject({ wet: 0, astray: 0, hit: 0, dry: 0, missing: [], pens: true });
  for (const l of r) expect(l.near, l.k).toBeGreaterThan(11);
});

test("a cow runs from a car but stays in its field, and the fence stops the car", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    setLevel("smaland", true); T.wind = [0, 0]; stepAnimals(1e6);
    const cows = life.animals.filter((a) => a.g.name === "cow"), p = cows[0].pen;
    let out = 0, ran = 0;
    for (const a of cows) { st.x = a.o.x + 5; st.z = a.o.z + 3; st.vx = 20; st.vz = 0; for (let i = 0; i < 240; i++) { stepFlight(1 / 60); if (!inPen(p, a.o.x, a.o.z)) out++; } ran = Math.max(ran, Math.hypot(a.o.fx, a.o.fz)); }
    // a car straight at the field from the road
    startRace(true); run(240); T.wind = [0, 0];
    const i = nearest(p.x, p.z, 0, M), s = S[i]; place(i); st.h = st.ph = Math.atan2(p.x - s.x, p.z - s.z); st.vx = Math.sin(st.h) * 30; st.vz = Math.cos(st.h) * 30;
    run(180);
    return { out, ran, in: inPen(Object.assign({}, p, { hx: p.hx + 0.5, hz: p.hz + 0.5 }), st.x, st.z) };
  });
  expect(r.out).toBe(0);
  expect(r.ran).toBeGreaterThan(2);
  expect(r.in).toBe(false);
});

test("Stockholm: people stroll over the Christmas market and skate on the rink, inside their fences, and the figures move with them", async ({ page }) => {
  await page.waitForFunction(() => !!figures);
  const r = await page.evaluate(() => {
    setLevel("stockholm", true);
    const at = (n) => world.getObjectByName(n).position, mk = at("christmasMarket"), rink = at("iceRink"), L = life.people, now = Date.now, m = new THREE.Matrix4(), out = {};
    const on = (c, R) => L.list.filter((p) => Math.hypot(p.x - c.x, p.z - c.z) < R), market = on(mk, 17), ice = on(rink, RINK_R);
    out.market = market.length; out.ice = ice.length; out.goat = !!world.getObjectByName("strawGoat"); out.dogs = market.filter((p) => p.dog).length;
    let t0 = 1.8e12, off = 0, apart = 0, close = 1e9, moved = 0;
    for (const [list, c, R] of [[market, mk, 17], [ice, rink, RINK_R]]) {
      camera.position.set(c.x, c.y + 3, c.z);
      const from = list.map((p) => [p.x, p.z]);
      for (let q = 0; q < 60; q++) {
        Date.now = () => t0 + q * 1000; posePeople(q, 1e9, 1e9);
        for (const p of list) {
          if (Math.hypot(p.x - c.x, p.z - c.z) > R) off++;
          p.fig.m.getMatrixAt(p.fig.j, m); if (p.go && Math.hypot(m.elements[12] - p.x, m.elements[14] - p.z) + Math.hypot(p.o.x - p.x, p.o.z - p.z) > 0.01) apart++;
        }
        for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) close = Math.min(close, Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z));
      }
      moved += list.filter((p, i) => Math.hypot(p.x - from[i][0], p.z - from[i][1]) > 0.5).length;
    }
    Date.now = now;
    // the same second gives everyone in a room the same picture
    const p = market.find((q) => q.go); moveFolk(p, 1.8e9); const a = [p.x, p.z]; moveFolk(p, 1.8e9 + 7); moveFolk(p, 1.8e9);
    return Object.assign(out, { off, apart, close, moved, same: p.x === a[0] && p.z === a[1], inWalls: [mk, rink].some((c) => obstacles.some((o) => o.kind === "house" && o.hx > 5 && Math.hypot(o.x - c.x, o.z - c.z) < Math.min(o.hx, o.hz) + 14)) });
  });
  expect(r.market).toBeGreaterThan(40);
  expect(r.ice).toBeGreaterThan(12);
  expect(r).toMatchObject({ goat: true, dogs: 3, off: 0, apart: 0, same: true, inWalls: false });
  expect(r.close).toBeGreaterThan(0.35); // nobody walks through anybody
  expect(r.moved).toBeGreaterThan(35);
});

test("animals in a field stay in it when they walk on while they run, and a coat's pattern stays on the trunk", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("smaland", true); let out = 0, beyond = 0;
    const penned = life.animals.filter((a) => a.pen), free = (a) => { const o = a.o; return inPen(a.pen, o.x, o.z); };
    for (let k = 0; k < 60; k++) for (const a of penned) { // it ran, its walk goes on
      stepAnimals(1e6 + k * 40); const o = a.o, h = k * 0.7; o.fx = Math.sin(h) * 6; o.fz = Math.cos(h) * 6;
      if (!inPen(a.pen, o.x + o.fx, o.z + o.fz)) beyond++;
      stepAnimals(1e6 + k * 40 + 3); if (!free(a)) out++; o.fx = o.fz = 0;
    }
    // calm again, but still going outwards at the fence: the steps between two pictures keep it in as well
    st.x = st.z = 1e5; st.vx = st.vz = 0;
    for (const a of penned) { const o = a.o, p = a.pen; stepAnimals(1e6); o.x = p.x; o.z = p.z; o.fx = 0; o.fz = 0; [o.x, o.z] = intoPen(p, p.x + 999, p.z); o.fx = 1; o.calm = 0; o.fvx = 6; o.fvz = 0; for (let i = 0; i < 6; i++) { stepFlight(1 / 60); if (!free(a)) out++; } o.fx = o.fz = o.fvx = o.fvz = 0; }
    const bad = []; // beyond the trunk every vertex has the colour it was given
    for (const [kind, d] of [["lynx", WILD.lynx], ["fallow", WILD.fallow], ["cow", FARM.cow]]) {
      const q = d.make(1), n = q.body[0][0].index.count, plain = mergeGeo(q.body).attributes.color, c = beastShape(kind, d, 1).body.attributes.color;
      let differ = 0, painted = 0; for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - plain.getX(i)) > 1e-4) i < n ? painted++ : differ++;
      if (differ || !painted) bad.push([kind, differ, painted]);
    }
    return { out, beyond, bad };
  });
  expect(r.beyond).toBeGreaterThan(20); expect(r.out).toBe(0); expect(r.bad).toEqual([]);
});

test("what lives keeps moving: the tram on its track, the ferry, the boats, the birds and the swans", async ({ page }) => {
  const r = await page.evaluate(() => {
    const now = Date.now, out = {};
    for (const k of ["goteborg", "stockholm"]) {
      setLevel(k, true); const at = (o) => o.position.toArray(), Z = life.tram, o = out[k] = { off: 0, near: 1e9, hit: 0, jump: 0, stands: 0 };
      const from = [Z.cars[0].g, life.ferry.g, ...life.boats.map((b) => b.g), ...life.swim.filter((s) => s.m).map((s) => s.m)];
      camera.position.copy(life.swim.find((s) => s.m).m.position); Date.now = () => 1.8e12; stepLife(0.01, 5, 1e9, 1e9); const a = from.map(at), wing = life.birds.length && life.birds[0].birds[0].l.rotation.z;
      Date.now = () => 1.8e12 + 30000; stepLife(0.01, 5.1, 1e9, 1e9); const b = from.map(at);
      o.moved = from.filter((q, i) => Math.hypot(b[i][0] - a[i][0], b[i][2] - a[i][2]) > 1).length; o.ferry = Math.hypot(b[1][0] - a[1][0], b[1][2] - a[1][2]) > 1; o.boats = life.boats.every((q, i) => Math.hypot(b[2 + i][0] - a[2 + i][0], b[2 + i][2] - a[2 + i][2]) > 5);
      o.flap = !life.birds.length || life.birds[0].birds[0].l.rotation.z !== wing;
      const solid = obstacles.filter((q) => q.kind !== "train" && Math.hypot(q.x - Z.way[0].x, q.z - Z.way[0].z) < 900); let last = null, lo = 1e9, hi = -1e9;
      for (let s = 0; s < Z.time; s += 0.5) { // a whole run up and down
        Date.now = () => s * 1000; Z.now = null; stepTram();
        for (const c of Z.cars) { const h = Math.sin(c.o.rot), e = Math.cos(c.o.rot); for (const d of [-7, 0, 7]) { const x = c.o.x + h * d, z = c.o.z + e * d; o.near = Math.min(o.near, roadDist(x, z)); if (Math.abs(groundY(x, z) + 0.1 - c.g.position.y) > 1) o.off++; for (const q of solid) { const dx = x - q.x, dz = z - q.z, n = Math.sin(q.rot || 0), m = Math.cos(q.rot || 0), g = q.hx ? Math.hypot(Math.max(0, Math.abs(dx * m - dz * n) - q.hx), Math.max(0, Math.abs(dx * n + dz * m) - q.hz)) : Math.hypot(dx, dz) - q.r; if (g < 1.3) o.hit++; } } }
        const c = Z.cars[0].o; if (last) { const v = Math.hypot(c.x - last[0], c.z - last[1]); o.jump = Math.max(o.jump, v); if (v < 0.01) o.stands++; } last = [c.x, c.z]; lo = Math.min(lo, c.x + c.z); hi = Math.max(hi, c.x + c.z);
      }
      o.far = Math.hypot(Z.way[0].x - Z.way[Z.way.length - 1].x, Z.way[0].z - Z.way[Z.way.length - 1].z); Date.now = now;
    }
    // a tram that rides into a standing car shoves it along
    startRace(true); setLevel("goteborg", true); const Z = life.tram; Date.now = () => (Z.legs[0].t + Z.legs[0].d / 2) * 1000; mode = "menu"; Z.now = null; stepTram();
    const c = Z.cars[0].o; st.x = c.x + Math.sin(c.rot) * 8; st.z = c.z + Math.cos(c.rot) * 8; st.h = c.rot + 1.5; st.vx = st.vz = 0; collideStep(1 / 60); out.shove = st.vx * Math.sin(c.rot) + st.vz * Math.cos(c.rot); Date.now = now; mode = "race";
    return out;
  });
  for (const k of ["goteborg", "stockholm"]) {
    expect(r[k], k).toMatchObject({ off: 0, hit: 0, ferry: true, boats: true, flap: true });
    expect(r[k].near, k).toBeGreaterThan(10); expect(r[k].jump, k).toBeLessThan(7); expect(r[k].stands, k).toBeGreaterThan(40); expect(r[k].far, k).toBeGreaterThan(300);
  }
  expect(r.shove).toBeGreaterThan(3);
});

for (const part of [0, 1]) test(`dogs stand among the spectators and by the farmers, in the pens, and are glad when a car comes by (levels, part ${part + 1} of 2)`, async ({ page }) => {
  test.setTimeout(150_000);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 2 === part).map((k) => {
    setLevel(k, true); const D = life.dogs, gap = (o, x, z) => { const c = Math.cos(o.rot), s = Math.sin(o.rot), dx = x - o.x, dz = z - o.z; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - o.hx), Math.max(0, Math.abs(dx * s + dz * c) - o.hz)); };
    const walls = obstacles.filter((o) => ["straw", "rail", "house", "rock"].includes(o.kind) && o.hx), d = D[0];
    const look = (cx) => { camera.position.set(d.x + 8, d.y + 2, d.z); let wag = 0, up = 0; for (let t = 0; t < 3; t += 0.05) { stepDogs(t, cx, d.z); wag = Math.max(wag, Math.abs(d.tail.rotation.z)); up = Math.max(up, d.g.position.y - d.y); } return [wag, up, d.g.visible]; };
    const calm = look(1e6), glad = look(d.x + 12); camera.position.set(1e5, 0, 0); stepDogs(0, 0, 0);
    return { k, n: D.length, road: Math.min(...D.map((q) => roadDist(q.x, q.z))), wet: D.filter((q) => waterAt(q.x, q.z) != null).length, wall: Math.min(...D.flatMap((q) => walls.map((o) => gap(o, q.x, q.z)))),
      apart: Math.min(...D.flatMap((q) => life.people.list.map((p) => Math.hypot(p.x - q.x, p.z - q.z)))), calm, glad, far: d.g.visible };
  }), part);
  for (const x of r) {
    expect(x.n, x.k).toBeGreaterThan(1); expect(x.n, x.k).toBeLessThan(40);
    expect(x.road, x.k).toBeGreaterThan(9.5); expect(x.wet, x.k).toBe(0); expect(x.wall, x.k).toBeGreaterThan(0.1); expect(x.apart, x.k).toBeGreaterThan(0.5);
    expect(x.calm[1], x.k).toBe(0); expect(x.calm[2], x.k).toBe(true); expect(x.glad[1], x.k).toBeGreaterThan(0.05); expect(x.glad[0], x.k).toBeGreaterThan(x.calm[0]); expect(x.far, x.k).toBe(false);
  }
});

test("Dalsland: the guests dance round the midsummer pole", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("dalsland", true); const c = world.getObjectByName("party").position, d = life.people.list.filter((p) => p.go && !p.home && !p.town);
    const at = (s) => d.map((p) => { moveFolk(p, s); return [p.x, p.z]; }), a = at(1e6), b = at(1e6 + 4);
    return { n: d.length, moved: Math.min(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]))), ring: d.every((p) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - 4.6) < 0.01) };
  });
  expect(r.n).toBe(14); expect(r.moved).toBeGreaterThan(1.5); expect(r.ring).toBe(true);
});

test("wild animals only where they really live: the levels match the table in docs/wildlife.md, and Gotland has no moose", async ({ page }) => {
  const rows = {}; for (const m of fs.readFileSync(path.join(__dirname, "..", "docs", "wildlife.md"), "utf8").matchAll(/^\| `(\w+)` \|[^|]*\| ([^|]*) \| (yes|no) \|/gm)) rows[m[1]] = { wild: [...m[2].matchAll(/`(\w+)`/g)].map((q) => q[1]).sort(), moose: m[3] === "yes" };
  const r = await page.evaluate(() => {
    const levels = Object.fromEntries(Object.entries(LEVELS).map(([k, l]) => [k, { wild: Object.keys(l.wild).concat(l.seals ? ["seal"] : [], l.swans ? [l.whooper ? "whooper" : "swan"] : []).sort(), moose: l.elk !== false }]));
    setLevel("gotland", true); let signs = 0; world.traverse((o) => { if (o.name === "crossingSign") signs++; });
    return { levels, signs, heavy: obstacles.filter((o) => o.kind === "elk" && o.m === undefined).length };
  });
  expect(rows).toEqual(r.levels);
  expect(r).toMatchObject({ signs: 0, heavy: 0 });
});
