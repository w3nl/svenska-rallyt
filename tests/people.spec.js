// js/people.js: who is at home and does something, the lights at dusk, and the tractor that ploughs a field.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1, 2]) test(`people at home stay out of every car's reach, and a tractor in its field (levels, part ${part + 1} of 3)`, async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 3 === part).map((k) => {
    setLevel(k, true);
    const out = { k, homes: life.homes.length, want: (T.work || []).length, work: life.work.length, greet: 0, busy: 0, cats: 0, loose: [], out: [], hit: [], road: 1e9, wet: 0, jump: 0, back: 0 };
    const local = (P, x, z) => { const c = Math.cos(P.rot), q = Math.sin(P.rot), dx = x - P.x, dz = z - P.z; return [(dx * c - dz * q) * P.r, dx * q + dz * c]; };
    for (const h of life.homes) if (h.cat) out.cats++;
    for (const p of life.people.list) {
      if (p.greet && !p.crew) { // inside a box that a car bumps into (the rally day's crew: rallyday.spec.js)
        out.greet++; const o = obstacles.find((q) => q.kind === "rail" && q.hx === VERANDA.hp && Math.abs(q.x - p.x) + Math.abs(q.z - p.z) < 1); if (!o) out.loose.push([p.x, p.z]); else if (roadDist(o.x, o.z) < W / 2 + 6) out.loose.push("road");
      }
      if (p.tool) { // the whole round behind the fence, and through nothing that stands there
        out.busy++; const P = life.homes.map((h) => h.plan).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; let last = null;
        for (let t = 0; t < 80; t += 0.5) {
          p.go(t, p); const [a, b] = local(P, p.x, p.z); if (!P.garden || a < -4.2 || a > P.front - 0.9 || b > -3.8 || b < -12.2) out.out.push([+a.toFixed(1), +b.toFixed(1)]);
          for (const o of obstacles) if (o !== p.o && o.hx === undefined && Math.hypot(o.x - p.x, o.z - p.z) < o.r + 0.15) out.hit.push([o.kind, +a.toFixed(1), +b.toFixed(1)]);
          if (last && Math.hypot(last[0] - p.x, last[1] - p.z) > 0.5) out.jump++; last = [p.x, p.z];
        }
      }
    }
    for (const w of life.work) { // a whole round: on land, off the road, nothing in its way, its nose first
      let last = null;
      for (let t = 0; t < WORK_LONG / WORK_MS; t += 0.5) {
        stepWork(t); const o = w.o, c = Math.cos(o.rot), s = Math.sin(o.rot);
        for (const a of [-1, 1]) for (const b of [-1, 0, 1]) { const x = o.x + a * o.hx * c + b * o.hz * s, z = o.z - a * o.hx * s + b * o.hz * c; out.road = Math.min(out.road, roadDist(x, z)); if (waterAt(x, z) != null) out.wet++; }
        for (const q of obstacles) if (q !== o && Math.hypot(q.x - o.x, q.z - o.z) < q.r + 1.2) out.hit.push(["tractor", q.kind]);
        const u = w.unit.position; if (last) { const dx = u.x - last[0], dz = u.z - last[1]; if (Math.hypot(dx, dz) > 1.3) out.jump++; if (dx * s + dz * c < 0.7) out.back++; } last = [u.x, u.z];
      }
    }
    return out;
  }), part);
  for (const l of r) { expect(l, l.k).toMatchObject({ loose: [], out: [], hit: [], wet: 0, jump: 0, back: 0, work: l.want }); expect(l.road, l.k).toBeGreaterThan(5 + 7); expect(l.cats, l.k).toBe(l.greet); }
  expect(r.reduce((s, l) => s + l.greet, 0)).toBeGreaterThan(5); expect(r.reduce((s, l) => s + l.busy, 0)).toBeGreaterThan(2);
});

test("somebody on the veranda turns to a car that comes by and waves, a car stops at the railing", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const p = life.people.list.find((q) => q.greet), o = obstacles.find((q) => q.kind === "rail" && Math.hypot(q.x - p.x, q.z - p.z) < 1), h = life.homes.find((q) => q.cat && Math.hypot(q.x - p.x, q.z - p.z) < 6), road = h.plan.road, out = {};
    camera.position.set(p.x + 15, p.y + 3, p.z);
    const see = (a, d) => { const x = p.x + Math.sin(road + a) * d, z = p.z + Math.cos(road + a) * d; for (let i = 0; i < 200; i++) posePeople(i / 60, x, z); return [Math.abs(Math.atan2(Math.sin(p.face - road - a), Math.cos(p.face - road - a))), p.right]; };
    out.left = see(0.9, 30); out.right = see(-0.9, 30); out.away = see(0, 200)[1];
    st.x = o.x + Math.sin(road) * 7; st.z = o.z + Math.cos(road) * 7; st.h = road + Math.PI; st.vx = Math.sin(st.h) * 12; st.vz = Math.cos(st.h) * 12; st.w = 0; st.y = groundY(st.x, st.z); st.idx = nearest(st.x, st.z, 0, M);
    out.least = 1e9; for (let i = 0; i < 120; i++) { stepCar(1 / 60); out.least = Math.min(out.least, Math.hypot(st.x - p.x, st.z - p.z)); }
    return out;
  });
  for (const [off, arm] of [r.left, r.right]) { expect(off).toBeLessThan(0.1); expect(arm).toBeGreaterThan(2); }
  expect(r.away).toBeLessThan(0.5); expect(r.least).toBeGreaterThan(2);
});

test("at dusk the lights go on as you come by, all are on in the menu, and by day there are none", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const out = { day: life.homes.some((h) => h.light) }, sec = raceSec; setLevel("gotland", true);
    const L = life.homes.map((h) => h.light), on = () => L.filter((l) => l.k === 1 && l.pane.emissiveIntensity === l.full).length; let s = null; raceSec = () => s;
    for (let i = 0; i < 40; i++) stepPeople(1 / 60, 0, 1e6, 1e6); out.menu = on() === L.length;
    s = 0; stepPeople(1 / 60, 0, 1e6, 1e6); out.grid = on(); s = 5; for (let i = 0; i < 40; i++) stepPeople(1 / 60, 0, 1e6, 1e6); out.still = on();
    const h = life.homes.find((q) => !q.light.on); for (let i = 0; i < 40; i++) stepPeople(1 / 60, 0, h.x + 30, h.z); out.near = h.light.k; out.dark = L.filter((l) => l.k === 0).length; out.all = L.length; raceSec = sec; return out;
  });
  expect(r).toMatchObject({ day: false, menu: true, near: 1 }); expect(r.grid).toBeLessThan(r.all); expect(r.still).toBe(r.grid); expect(r.dark).toBeLessThan(r.all - r.grid);
});

test("the tractor goes by the race clock and shoves a car that stands in its way", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    setLevel("osterlen", true); const w = life.work[0], at = (t) => { stepWork(t); return [w.o.x, w.o.z]; }, same = JSON.stringify(at(12)) === JSON.stringify((at(40), at(12))), out = { same };
    stepWork(20); st.x = w.unit.position.x + w.o.vx * 2.4; st.z = w.unit.position.z + w.o.vz * 2.4; st.h = w.o.rot + 1.57; st.vx = st.vz = st.w = 0; st.y = groundY(st.x, st.z); st.idx = nearest(st.x, st.z, 0, M);
    const x0 = st.x, z0 = st.z; for (let i = 0; i < 240; i++) { stepWork(20 + i / 60); stepCar(1 / 60); }
    out.moved = Math.hypot(st.x - x0, st.z - z0); return out;
  });
  expect(r.same).toBe(true); expect(r.moved).toBeGreaterThan(1.5);
});
