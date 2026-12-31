// The boards and guard rails of sharp bends (js/bends.js).
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

for (const part of [0, 1]) test(`every level (${part + 1} of 2): boards stand along the outside of sharp bends, facing who comes, and nothing is on the road`, async ({ page }) => {
  await seed(page);
  const keys = await page.evaluate(() => Object.keys(LEVELS)); let boards = 0, rails = 0;
  for (const lv of keys.filter((_, i) => i % 2 === part)) {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true); needWorld(); const bends = roadBends(filmRoad()).filter((b) => b.grade <= BEND_GRADE), B = life.bends, bad = [];
      const spot = (x, z) => { let i = 0, d = 1e9; S.forEach((s, j) => { const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; i = j; } }); return [i, d]; };
      for (const dir of [1, -1]) for (const [x, z, y, rot] of B.boards[dir]) {
        const [i, d] = spot(x, z), s = S[i], b = bends.find((b) => i >= b.i0 - 2 && i <= b.i1 + 2 && b.dir === dir);
        const left = [Math.cos(Math.atan2(s.tx, s.tz)), -Math.sin(Math.atan2(s.tx, s.tz))], out = ((x - s.x) * left[0] + (z - s.z) * left[1]) * dir < 0; // dir > 0: to the left, so the outside is on the right
        if (!b || d < W / 2 + 2 || !out || Math.sin(rot) * s.tx + Math.cos(rot) * s.tz > -0.8 || Math.abs(y - heightAt(x, z, i)) > 0.05) bad.push([lv, i, d, out]);
      }
      const guard = obstacles.filter((o) => o.kind === "guard"); for (const o of guard) if (trackDist2(o.x, o.z) < W / 2 + 1.5) bad.push([lv, "rail", o.x, o.z]);
      function trackDist2(x, z) { return spot(x, z)[1]; }
      return { bad, boards: B.boards[1].length + B.boards[-1].length, rails: guard.length };
    }, lv);
    expect(r.bad, lv).toEqual([]); boards += r.boards; rails += r.rails;
  }
  expect(boards).toBeGreaterThan(100); expect(rails).toBeGreaterThan(20);
});

test("a guard rail holds a car that runs wide, a board falls and stands again in the next race", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    setLevel("riksgransen", true); beginRace(level, ["me"], ""); countdown = 0; st.running = true;
    const run1 = life.bends.rails[0], [x, z, , i, k] = run1[Math.floor(run1.length / 2)], s = S[i], put = (px, pz, h, v) => { st.x = st.px = px; st.z = st.pz = pz; st.h = st.ph = h; st.vx = Math.sin(h) * v; st.vz = Math.cos(h) * v; st.w = 0; st.idx = i; };
    const out = {}, off = () => ((st.x - s.x) * s.nx + (st.z - s.z) * s.nz) * k; put(x - s.nx * k * 7, z - s.nz * k * 7, Math.atan2(s.nx * k, s.nz * k), 16); let far = 0; run(90, () => { far = Math.max(far, off()); }); out.held = far < W / 2 + RAIL_OFF;
    toMenu(); setLevel("smaland", true); beginRace(level, ["me"], ""); countdown = 0; st.running = true;
    const [bx, bz] = life.bends.boards[-1][0], o = obstacles.find((o) => o.kind === "pole" && Math.hypot(o.x - bx, o.z - bz) < 0.01); let c = S[0], n = 1e9; for (const q of S) { const d = Math.hypot(q.x - bx, q.z - bz); if (d < n) { n = d; c = q; } }
    const h = Math.atan2(bx - c.x, bz - c.z); st.x = st.px = bx - Math.sin(h) * 4; st.z = st.pz = bz - Math.cos(h) * 4; st.h = st.ph = h; st.vx = Math.sin(h) * 14; st.vz = Math.cos(h) * 14; st.idx = S.indexOf(c); run(30);
    out.fell = Math.hypot(o.x - bx, o.z - bz) > 0.3; startRace(true); out.back = Math.hypot(o.x - bx, o.z - bz) < 0.01; return out;
  });
  expect(r).toEqual({ held: true, fell: true, back: true });
});

test("in the dark a road sign throws the headlights back, by day and with broken lamps it does not", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const at = (lv) => { setLevel(lv, true); beginRace(level, ["me"], ""); countdown = 0; st.running = true; render(1, 1 / 60); const k = SIGN_LAMP.uSignK.value, d = SIGN_LAMP.uSignTo.value; const ahead = d.x * Math.sin(st.h) + d.z * Math.cos(st.h); return [k, ahead]; };
    const night = at("falun"), I = headLight.intensity; headLight.intensity = 0; signLight(); const broken = SIGN_LAMP.uSignK.value; headLight.intensity = I; toMenu(); const day = at("smaland");
    return { night: night[0] > 0.5, ahead: night[1] > 0.99, broken, day: day[0] };
  });
  expect(r).toEqual({ night: true, ahead: true, broken: 0, day: 0 });
});
