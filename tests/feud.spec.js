// js/feud.js: the two neighbours beside the road, and the score of Göteborg against Trollhättan.
const { test, expect } = require("@playwright/test");
const { seed, startAndGo, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

test("the neighbours stand out of every car's reach and clear of everything, each with a car of his own town", async ({ page }) => {
  test.setTimeout(240000); await seed(page);
  const r = await page.evaluate(() => Object.keys(LEVELS).filter((k) => LEVELS[k].feud || LEVELS[k].tale).map((k) => {
    setLevel(k, true); if (!life.feud) return { k };
    const o = life.feud.box, c = Math.cos(o.rot), s = Math.sin(o.rot), at = (a, p) => [o.x + a * c + p * s, o.z - a * s + p * c];
    const inside = (x, z, m) => { const dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * s) < o.hx + m && Math.abs(dx * s + dz * c) < o.hz + m; };
    const who = life.people.list.filter((p) => p.town), corners = [-1, 0, 1].flatMap((a) => [-1, 1].map((p) => at(a * o.hx, p * o.hz)));
    const own = LEVELS[k].feud ? LEVELS[k].feud.slice(2) : LEVELS[k].tale.slice(3);
    return { k, home: !!LEVELS[k].feud, towns: who.map((p) => p.town), cars: own.map(townOf), safe: who.every((p) => inside(p.x, p.z, -0.4)), road: Math.min(...corners.map((p) => roadDist(...p))), wet: corners.some((p) => waterAt(...p) != null),
      hit: obstacles.filter((q) => q !== o && !who.some((p) => p.o === q) && inside(q.x, q.z, q.hx ? 0.5 : q.r)).map((q) => q.kind) };
  }));
  expect(r.length).toBeGreaterThan(15);
  for (const l of r) { expect(l, l.k).toMatchObject({ safe: true, wet: false, hit: [] }); expect([...l.towns].sort(), l.k).toEqual(["goteborg", "trollhattan"]);
    if (l.cars.length) expect(l.cars, l.k).toEqual(l.towns); expect(l.road, l.k).toBeGreaterThan(l.home ? 5 + 3.5 : 5 + 1.5); }
});

test("a neighbour waves at a car from his town, the other turns his back, and the yard stops a car", async ({ page }) => {
  await seed(page); await startAndGo(page);
  const r = await page.evaluate(() => {
    const f = life.feud, who = life.people.list.filter((p) => p.town), s = S[f.i], out = {}; camera.position.set(s.x, s.y + 3, s.z);
    const see = (name) => { C = CARS.find((c) => c.name === name); for (let i = 0; i < 200; i++) posePeople(i / 60, s.x, s.z); return who.map((p) => ({ arm: p.right > 2, off: Math.abs(Math.atan2(Math.sin(p.face - Math.atan2(s.x - p.x, s.z - p.z)), Math.cos(p.face - Math.atan2(s.x - p.x, s.z - p.z)))) })); };
    out.g = see("Älg"); out.t = see("Varg"); out.abroad = see("Hare");
    st.x = s.x; st.z = s.z; st.y = s.y; st.idx = f.i; st.h = Math.atan2(f.x - s.x, f.z - s.z); st.vx = Math.sin(st.h) * 25; st.vz = Math.cos(st.h) * 25; st.w = 0;
    out.least = 1e9; for (let i = 0; i < 120; i++) { stepCar(1 / 60); out.least = Math.min(out.least, ...who.map((p) => Math.hypot(st.x - p.x, st.z - p.z))); }
    return out;
  });
  for (const [me, other] of [[r.g[0], r.g[1]], [r.t[1], r.t[0]]]) { expect(me.arm).toBe(true); expect(me.off).toBeLessThan(0.1); expect(other.arm).toBe(false); expect(other.off).toBeGreaterThan(3); }
  expect(r.abroad.some((p) => p.arm)).toBe(false); expect(r.least).toBeGreaterThan(2);
});

test("the town of the winning car gets a point, in the result and the statistics", async ({ page }) => {
  await seed(page, { settings: { rivalCount: 3, quality: "low" } });
  expect(await page.locator("#spec").textContent()).toMatch(/Göteborg|Trollhättan/);
  await startAndGo(page);
  const r = await page.evaluate(() => {
    const def = (n) => CARS.find((c) => c.name === n), set = (...l) => RIVALS.forEach((q, i) => (q.def = def(l[i]))), out = {}; C = def("Älg");
    NET.mine = { total: 100, best: 30 }; RIVALS.forEach((q) => (q.done = false));
    set("Falk", "Svan", "Räv"); out.one = feudRace(); // all from one town: nothing to win
    set("Varg", "Svan", "Räv"); out.mine = feudRace(); RIVALS[0].done = true; RIVALS[0].total = 90; RIVALS[0].laps = [30, 30, 30]; out.other = feudRace();
    RIVALS[0].done = false; set("Varg", "Svan", "Hare"); RIVALS[2].done = true; RIVALS[2].total = 80; RIVALS[2].laps = [30, 30, 20]; out.abroad = feudRace();
    RIVALS[2].done = false; st.laps = [30, 31, 32]; finish(); return out;
  });
  expect(r).toEqual({ one: null, mine: { town: "goteborg", goteborg: 1, trollhattan: 0 }, other: { town: "trollhattan", goteborg: 1, trollhattan: 1 }, abroad: null });
  await expect(page.locator("#result .feud")).toContainText("a point for Göteborg! Göteborg 2 – 1 Trollhättan");
  expect(await page.evaluate(() => { toMenu(); openStats(); return document.getElementById("statFeud").textContent; })).toBe("2Göteborg1Trollhättan");
  // a broken score starts again
  expect(await page.evaluate(() => ["{", "[]", '{"goteborg":-3,"trollhattan":"9"}'].map((v) => { store.set("feud", v); return feudScore(); }))).toEqual(Array(3).fill({ goteborg: 0, trollhattan: 0 }));
});
