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

test("Dalsland: the guests dance round the midsummer pole", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("dalsland", true); const c = world.getObjectByName("party").position, d = life.people.list.filter((p) => p.go);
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
