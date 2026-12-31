// What stands beside every country road: kilometre posts, direction signs and bus shelters (js/roadside.js).
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1]) test(`every level (${part + 1} of 2): posts at their kilometre, signs to other places and shelters, all clear of the road and on the ground`, async ({ page }) => {
  await seed(page);
  const keys = await page.evaluate(() => Object.keys(LEVELS)); let km = 0, ways = 0, bus = 0;
  for (const lv of keys.filter((_, i) => i % 2 === part)) {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true); needWorld(); const R = life.roadside, len = filmRoad().len, bad = [];
      const far = (x, z) => S.reduce((a, s) => Math.min(a, Math.hypot(s.x - x, s.z - z)), 1e9) - W / 2;
      for (const { km, i, o } of R.km) if (Math.abs(len[i] - km * 1000) > 16 || far(o.x, o.z) < 1.5) bad.push(["km", km, len[i]]);
      for (const { i, o, list } of R.ways) if (far(o.x, o.z) < 2.5 || list.length !== 3 || list.some((l, n) => l.key === lv || !LEVELS[l.key] || n && l.km < list[n - 1].km)) bad.push(["way", i]);
      for (const { i, o, p } of R.bus) {
        const c = Math.cos(o.rot), s = Math.sin(o.rot); let near = 1e9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) near = Math.min(near, far(o.x + a * o.hx * c + b * o.hz * s, o.z - a * o.hx * s + b * o.hz * c));
        if (near < 4 || far(p.x, p.z) < 1.5 || waterAt(o.x, o.z) != null || cityK[i] || bridgeK[i]) bad.push(["bus", i, near]);
      }
      // nothing else stands in them
      const all = [...R.km, ...R.ways, ...R.bus].map((x) => x.o); for (const o of all) for (const q of obstacles) if (q !== o && q.hx === undefined && !q.a && q.kind !== "elk" && Math.hypot(q.x - o.x, q.z - o.z) < (o.hz || o.r) + q.r) bad.push(["in", q.kind]);
      return { bad, km: R.km.length, ways: R.ways.length, bus: R.bus.length };
    }, lv);
    expect(r.bad, lv).toEqual([]); km += r.km; ways += r.ways; bus += r.bus;
  }
  expect(km).toBeGreaterThan(40); expect(ways).toBeGreaterThan(18); expect(bus).toBeGreaterThan(12);
});

test("a direction sign points the right way, a post falls and stands again, a shelter stops a car", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const out = {}; // from Småland, Öland lies south-east (right when driving north) and Göteborg north-west (right when driving south-west)
    out.north = wayTo("smaland", 0, 1).find((w) => w.key === "oland").turn; out.west = wayTo("smaland", 0.6, -0.8).find((w) => w.key === "goteborg").turn; out.none = wayTo("own-x", 0, 1).length;
    setLevel("smaland", true); beginRace(level, ["me"], ""); countdown = 0; st.running = true;
    const drive = (o, i, v, n) => { const s = S[i], h = Math.atan2(o.x - s.x, o.z - s.z), d = (o.hz || o.r) + 4.5; st.x = st.px = o.x - Math.sin(h) * d; st.z = st.pz = o.z - Math.cos(h) * d; st.h = st.ph = h; st.vx = Math.sin(h) * v; st.vz = Math.cos(h) * v; st.w = 0; st.idx = i; run(n); };
    const { o, i } = life.roadside.km[0], x = o.x, z = o.z; drive(o, i, 14, 30); out.fell = Math.hypot(o.x - x, o.z - z) > 0.3;
    const b = life.roadside.bus[0]; drive(b.o, b.i, 14, 60); const c = Math.cos(b.o.rot), q = Math.sin(b.o.rot), dx = st.x - b.o.x, dz = st.z - b.o.z; out.held = Math.abs(dx * c - dz * q) > b.o.hx || Math.abs(dx * q + dz * c) > b.o.hz;
    startRace(true); out.back = Math.hypot(o.x - x, o.z - z) < 0.01 && Math.abs(o.mesh.rotation.x) < 0.01; return out;
  });
  expect(r).toEqual({ north: 1, west: 1, none: 0, fell: true, held: true, back: true });
});
