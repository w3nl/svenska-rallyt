// What js/village.js puts down: shops, benches and bicycles in towns and villages, machines on the farms, fishing gear.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1, 2]) test(`what makes towns, villages and farms lived in stands clear of the road, the water and all else (levels, part ${part + 1} of 3)`, async ({ page }) => {
  test.setTimeout(120000);
  const r = await page.evaluate((part) => Object.keys(LEVELS).filter((k, i) => i % 3 === part).map((k) => {
    const kinds = {}, draw = finishLived;
    finishLived = (add, signs) => { for (const v of Object.values(life.props)) kinds[v.kind] = (kinds[v.kind] || 0) + v.at.length; if (signs.length) kinds.signs = signs.length; draw(add, signs); };
    setLevel(k, true); finishLived = draw;
    const out = { k, kinds, near: 1e9, wet: 0, hit: [], tram: 1e9, road: 1e9, lane: [] };
    const mine = new Set(life.lived), corners = (o) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([a, b]) => [o.x + a * o.hx * Math.cos(o.rot) + b * o.hz * Math.sin(o.rot), o.z - a * o.hx * Math.sin(o.rot) + b * o.hz * Math.cos(o.rot)]);
    const inside = (o, x, z) => { const dx = x - o.x, dz = z - o.z; if (o.hx === undefined) return Math.hypot(dx, dz) < o.r; const c = Math.cos(o.rot), s = Math.sin(o.rot); return Math.abs(dx * c - dz * s) < o.hx - 0.02 && Math.abs(dx * s + dz * c) < o.hz - 0.02; };
    for (const o of life.lived) {
      const at = corners(o);
      for (const p of at) { out.near = Math.min(out.near, roadDist(...p)); if (waterAt(...p) != null) out.wet++; if (life.tram) for (const q of life.tram.way) out.tram = Math.min(out.tram, Math.hypot(q.x - p[0], q.z - p[1])); }
      for (const q of obstacles) if (q !== o && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r && (at.some((p) => inside(q, ...p)) || (q.hx !== undefined ? corners(q) : [[q.x, q.z]]).some((p) => inside(o, ...p)))) out.hit.push([mine.has(q) ? "lived" : q.kind, o.kind, Math.round(o.x), Math.round(o.z)]);
    }
    // the pavement lies beside the road and shows its upper side
    for (const m of world.children) if (m.name === "pavement") { const p = m.geometry.attributes.position, n = m.geometry.attributes.normal; let up = 0; for (let i = 0; i < p.count; i += 3) { out.road = Math.min(out.road, roadDist(p.getX(i), p.getZ(i))); up += n.getY(i); } if (up <= 0) out.hit.push("pavement upside down"); }
    // a farm's lane: nothing on it, all the way to the tarmac
    for (const f of life.farms) { const c = Math.cos(f.rot), q = Math.sin(f.rot); for (let b = 0; b < f.b + 5; b++) for (const a of [-1.6, 0, 1.6]) { const x = f.x + a * c + b * q, z = f.z - a * q + b * c; if (roadDist(x, z) > W / 2 + 0.5 && (obstacles.some((o) => inside(o, x, z)) || cropAt(x, z))) out.lane.push([f.i, a, b]); } }
    out.lanes = world.children.filter((m) => m.name === "farmLane").length === life.farms.length;
    return out;
  }), part);
  for (const l of r) {
    expect(l, l.k).toMatchObject({ wet: 0, hit: [], lane: [], lanes: true });
    expect(l.near, l.k).toBeGreaterThan(5 + 4.3); expect(l.road, l.k).toBeGreaterThan(5 + 5); expect(l.tram, l.k).toBeGreaterThan(1.6);
    const want = { trollhattan: ["signs", "awning", "bench", "bike", "cafe", "tub"], goteborg: ["signs", "bench", "bike", "cafe", "pots"], stockholm: ["signs", "sled", "bench", "tub"], osterlen: ["tractor", "oldTractor", "combine", "trailer", "plough", "churns", "crates"], bohuslan: ["rack", "pots", "boat", "bike", "signs"], granna: ["bike", "bench", "rack", "tractor"], torsby: ["sled", "signs"], roslagen: ["crates", "rack", "tractor"], dalarna: ["tractor"], jamtland: ["tractor", "churns"], gotland: ["combine", "tractor"], oland: ["tractor"], dalsland: ["combine", "tractor"] }[l.k] || [];
    for (const w of want) expect(l.kinds[w], `${l.k}: ${w}`).toBeGreaterThan(0);
    if (l.k === "stockholm" || l.k === "torsby") for (const w of ["bike", "cafe", "awning"]) expect(l.kinds[w], `${l.k}: ${w}`).toBeUndefined(); // it is winter there
    if (l.kinds.pots) expect(["goteborg", "bohuslan", "granna"]).toContain(l.k); // no lobsters in the Baltic
  }
});

test("a tractor stops a car, and the few big things are drawn only when near", async ({ page }) => {
  await startAndGo(page);
  const r = await page.evaluate(() => {
    setLevel("osterlen", true); // the race goes on in another place
    const m = life.far.find((q) => q.name === "tractor"), o = life.lived.find((q) => q.x === m.position.x && q.z === m.position.z), dir = o.rot + Math.PI;
    st.x = o.x + Math.sin(o.rot) * 8; st.z = o.z + Math.cos(o.rot) * 8; st.h = dir; st.vx = Math.sin(dir) * 12; st.vz = Math.cos(dir) * 12; st.w = 0; st.y = groundY(st.x, st.z); st.idx = nearest(st.x, st.z, 0, M);
    let least = 1e9; for (let i = 0; i < 120; i++) { stepCar(1 / 60); least = Math.min(least, Math.hypot(st.x - o.x, st.z - o.z)); }
    camera.position.set(o.x + 20, 5, o.z); stepLived(); const near = m.visible; camera.position.set(o.x + 400, 5, o.z); stepLived();
    return { least, near, far: m.visible, stood: o.x === m.position.x };
  });
  expect(r).toMatchObject({ near: true, far: false, stood: true });
  expect(r.least).toBeGreaterThan(3); expect(r.least).toBeLessThan(6);
});
