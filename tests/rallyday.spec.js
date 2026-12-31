// What js/rallyday.js puts beside the start and the finish: the service teams, their cars and the officials.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1, 2]) test(`the service teams stand clear of the road, the water and all else, and nobody there can be reached (levels, part ${part + 1} of 3)`, async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 3 === part).map((k) => {
    setLevel(k, true);
    const corners = (o) => [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1], [0, 0]].map(([a, b]) => [o.x + a * o.hx * Math.cos(o.rot) + b * o.hz * Math.sin(o.rot), o.z - a * o.hx * Math.sin(o.rot) + b * o.hz * Math.cos(o.rot)]);
    const inside = (o, x, z, m = 0) => { const dx = x - o.x, dz = z - o.z; if (o.hx === undefined) return Math.hypot(dx, dz) < o.r; const c = Math.cos(o.rot), s = Math.sin(o.rot); return Math.abs(dx * c - dz * s) < o.hx - m && Math.abs(dx * s + dz * c) < o.hz - m; };
    const out = { k, kinds: life.rally.map((y) => y.kind), near: 1e9, wet: 0, hit: [], open: 0, away: [], town: !!T.city };
    const mine = new Set(life.rally.flatMap((y) => y.men.map((q) => q.o)).concat(life.rally.map((y) => y.box)));
    for (const y of life.rally) {
      const at = corners(y.box), line = y.kind === "service" ? 0 : T.fin || M, d = Math.abs(y.i - line);
      out.away.push((T.stage ? d : Math.min(d, M - d)) * T.len / (T.fin || M));
      for (const p of at) { out.near = Math.min(out.near, roadDist(...p)); if (waterAt(...p) != null) out.wet++; }
      for (const o of obstacles) if (!mine.has(o) && Math.hypot(o.x - y.x, o.z - y.z) < 40 && ((o.hx !== undefined ? corners(o) : [[o.x, o.z]]).some((p) => inside(y.box, ...p, 0.05)) || at.some((p) => inside(o, ...p, 0.05)))) out.hit.push(o.kind);
      for (const q of y.men) if (!inside(y.box, q.x, q.z, 0.8)) out.open++; // out of a car's reach, in the middle of a solid box
    }
    return out;
  }), part);
  for (const l of r) {
    expect(l, l.k).toMatchObject({ wet: 0, hit: [], open: 0 });
    if (["trollhattan", "stockholm"].includes(l.k)) continue; // (they start in the middle of town, between the houses)
    expect(l.kinds, l.k).toEqual(["service", "rescue"]); expect(l.near, l.k).toBeGreaterThan(5 + 4); for (const d of l.away) expect(d, l.k).toBeLessThan(180);
  }
});

test("the yard stops a car, the start is busier, and the cars there are simple ones in the distance", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const y = life.rally[0], o = y.box, dir = o.rot + Math.PI, [x, z] = y.to(8, 0);
    st.x = x; st.z = z; st.h = dir; st.vx = Math.sin(dir) * 15; st.vz = Math.cos(dir) * 15; st.w = 0; st.y = groundY(x, z); st.idx = nearest(x, z, 0, M);
    let deep = 1e9; for (let i = 0; i < 150; i++) { stepCar(1 / 60); deep = Math.min(deep, (st.x - o.x) * Math.sin(o.rot) + (st.z - o.z) * Math.cos(o.rot)); }
    const start = life.people.list.filter((p) => !p.go && !p.calm && Math.min(nearest(p.x, p.z, 0, M), M - nearest(p.x, p.z, 0, M)) * T.len / M < 45).length;
    const far = y.far[0], near = y.near.length; camera.position.set(y.x + 300, 20, y.z); stepRallyDay(); const seen = far.visible && y.g.visible; camera.position.set(y.x + 900, 20, y.z); stepRallyDay();
    return { deep, half: o.hz, start, near, seen, gone: !y.g.visible, cars: y.far.length };
  });
  expect(r).toMatchObject({ near: 0, seen: true, gone: true, cars: 3 }); // (at low quality no cars in full)
  expect(r.deep).toBeGreaterThan(r.half + 1); expect(r.start).toBeGreaterThan(30);
});

test("the breakdown lorry and the van are half one of our cars, closed behind the doors, with their load on the bed", async ({ page }) => {
  const r = await page.evaluate(() => {
    SETTINGS.quality = "mid"; setLevel("gotland", true);
    const size = (g) => { g.computeBoundingBox(); const b = g.boundingBox; return [b.min.z, b.max.z, b.max.y, g.attributes.position.array.some((v) => !Number.isFinite(v)) ? 1 : 0]; };
    const y = life.rally.find((q) => q.kind === "rescue"), lorry = y.near.find((o) => o.name === "breakdownLorry"), load = y.near.find((o) => o.name === "rallyCar"), up = load.position.y - lorry.position.y;
    return { lorry: size(rallyGeo[RALLY_LORRY]), van: size(rallyGeo[RALLY_VAN]), up, near: life.rally.map((q) => q.near.length), len: rallyCar(RALLY_LORRY).len };
  });
  expect(r.near).toEqual([3, 3]); expect(r.up).toBeGreaterThan(0.4); expect(r.up).toBeLessThan(1);
  for (const s of [r.lorry, r.van]) { expect(s[3]).toBe(0); expect(s[1] - s[0]).toBeGreaterThan(6); expect(s[1] - s[0]).toBeLessThan(10); }
  expect(r.van[2]).toBeGreaterThan(2.6);
});
