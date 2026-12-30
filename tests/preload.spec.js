// The spare worlds (SPARES in js/world.js): the next levels built beside the one in use, and taken at once.
const { test, expect } = require("@playwright/test");
const { seed, trackBuilt, noErrors, startAndGo } = require("./helpers");

// what a world is, as numbers: its road, obstacles, land, water, what lives, the sight's fields and every shape in it
// (the shapes' own points and places, not where the scene puts them), the same however and beside whatever it was built
const SIG = () => {
  const r = (v) => Math.round(v * 1000) / 1000, sum = (a) => { let s = 0; for (let i = 0; i < a.length; i += 7) s += a[i] * ((i % 13) + 1); return r(s); };
  // (the sky is the scene's, made when a world is taken; birds and clouds go by Math.random(), different every time)
  const skip = new Set([sky, ...life.clouds, ...life.birds.flatMap((f) => f.birds.map((b) => b.g))]);
  const shapes = []; world.traverse((o) => {
    for (let q = o; q; q = q.parent) if (skip.has(q)) return;
    const g = o.geometry, p = g && g.attributes.position;
    shapes.push([o.type, o.name, r(o.position.x), r(o.position.y), r(o.position.z), r(o.rotation.y), p ? p.count : 0, p ? sum(p.array) : 0, o.isInstancedMesh ? o.userData.all || o.count : 0]);
  });
  const land = []; for (let x = -600; x <= 600; x += 75) for (let z = -600; z <= 600; z += 75) land.push(r(groundY(x, z)), waterAt(x, z) === null ? null : r(waterAt(x, z)), iceAt(x, z), r(edgeAt(x, z)));
  return {
    key: T.key, M, len: r(T.len), road: S.map((s) => [r(s.x), r(s.z), r(s.y)]).join(";"),
    obstacles: obstacles.map((o) => [o.kind, r(o.x), r(o.z), r(o.r || 0), r(o.hx || 0), r(o.hz || 0), r(o.rot || 0)].join()).join(";"),
    land: land.join(), lakes: lakes.map((l) => [r(l.x), r(l.z), r(l.r || 0), r(l.y)].join()).join(";"),
    ks: [tunnelK, darkK, shelterK, bridgeK, cityK, iceK].map((a) => sum(a)).join(),
    life: Object.keys(life).sort().filter((k) => k !== "birds").map((k) => k + ":" + (Array.isArray(life[k]) ? life[k].length : life[k] ? 1 : 0)).join(),
    fields: FIELDS.map((f) => f.n).join(), pics: TREE_PICS.length, shapes: shapes.join("|"),
  };
};

test.describe("the spare world", () => {
  test.afterEach(async ({ page }) => noErrors(page));

  test("a level built beside another is the very level built at once, and the one in use stays as it was", async ({ page }) => {
    test.setTimeout(300_000);
    await seed(page, { settings: { quality: "mid", autoQuality: false } });
    // levels with something of every kind: towns and a harbour, the canal, the frozen sea and its ship, the railway, the snow cuts, the fog
    for (const [use, next] of [["smaland", "goteborg"], ["gotakanal", "haparanda"], ["kiruna", "riksgransen"], ["faro", "gotakanal"]]) {
      const got = await page.evaluate(([use, next, sig]) => {
        const SIG = eval("(" + sig + ")"), now0 = Date.now;
        Date.now = () => 1.8e12; // (the ship, the boats and the tram go by the clock: the same moment for both)
        spareDrop(); buildWorld(next); const direct = SIG(); // the level as it is built at once
        buildWorld(use); spareDrop(); const before = SIG();
        let n = 0; while (!spareWork(next, 5)) n++; // in pieces, the one in use put back between them
        const during = SIG();
        beginWorld(next); const taken = SIG(), ok = worldReady(next) && !BUILD && world.parent === scene;
        beginWorld(use); const back = SIG(); // and the one before is the spare in its turn
        Date.now = now0;
        return { direct, before, during, taken, back, ok, n, spare: SPARES.map((sp) => sp.key) };
      }, [use, next, SIG.toString()]);
      expect(got.n, `${next} was built in pieces`).toBeGreaterThan(3);
      expect(got.during, `${use} is untouched while ${next} is built beside it`).toEqual(got.before);
      expect(got.taken, `${next} built beside ${use}`).toEqual(got.direct);
      expect(got.ok).toBe(true);
      expect(got.back, `${use} taken back`).toEqual(got.before);
      expect(got.spare).toContain(next);
    }
  });

  test("in the menu the tracks on both sides are built ahead: back and forth comes at once; not at low quality", async ({ page }) => {
    test.setTimeout(300_000);
    await seed(page, { settings: { quality: "mid", autoQuality: false } });
    await trackBuilt(page);
    const [first, next, prev] = await page.evaluate(() => { const k = pickLevels(), i = k.indexOf(level); return [level, k[(i + 1) % k.length], k[(i - 1 + k.length) % k.length]]; });
    // the menu began it by itself (tick() → spareStep()); here it is stepped on, because pictures in software take long
    await page.waitForFunction((k) => SPARES.some((sp) => sp.key === k), next, { timeout: 60_000 });
    const keys = await page.evaluate(() => { let n = 0; while (spareKeys.some((k) => !spareReady(k)) && n < 20000) { spareStep(0.01); n++; } return spareKeys; });
    expect(keys).toEqual([next, prev]); // the way you went first, then the other side
    expect(await page.evaluate(([a, b]) => spareReady(a) && spareReady(b), [next, prev])).toBe(true);
    // right, then left after a while (the menu has meanwhile started on the track beyond), then left again: each at once
    const steps = await page.evaluate(([first, next, prev]) => {
      const at = (k) => worldReady(k) && level === k && !BUILD;
      stepLevel(1); const a = at(next);
      spareAt = 0; for (let n = 0; n < 20000 && spareKeys.some((k) => !spareReady(k)); n++) spareStep(0.01); // a while on that track
      const kept = spareReady(first);
      stepLevel(-1); const b = at(first);
      spareAt = 0; for (let n = 0; n < 20000 && spareKeys.some((k) => !spareReady(k)); n++) spareStep(0.01);
      stepLevel(-1); const c = at(prev);
      stepLevel(1); const d = at(first);
      return { a, kept, b, c, d, most: SPARES.length <= spareMax() };
    }, [first, next, prev]);
    expect(steps).toEqual({ a: true, kept: true, b: true, c: true, d: true, most: true });
    // and a world taken from beside drives as any other: a race, flat out for a few seconds, the car on the road
    await startAndGo(page);
    const drove = await page.evaluate(() => { const i0 = st.idx; run(180, () => { input.gas = 1; }); render(1, 0); return { moved: st.idx !== i0, y: Math.abs(st.y - S[st.idx].y) }; });
    expect(drove.moved).toBe(true);
    expect(drove.y).toBeLessThan(1.5);
    await page.evaluate(() => toMenu());
    // with less memory only one, and at low quality none
    expect(await page.evaluate(() => { Object.defineProperty(navigator, "deviceMemory", { value: 4, configurable: true }); return spareMax(); })).toBe(1);
    await page.evaluate(() => { SETTINGS.quality = "low"; spareDrop(); });
    expect(await page.evaluate(() => { spareStep(0.01); spareAt = 0; spareStep(0.01); return SPARES.length; })).toBe(0);
  });

  test("the trees in the distance are still there when you come back to a track", async ({ page }) => {
    test.setTimeout(240_000);
    await seed(page, { settings: { quality: "mid", autoQuality: false } });
    await trackBuilt(page);
    const got = await page.evaluate(() => {
      const first = T.key; const other = Object.keys(LEVELS).find((k) => k !== first); spareDrop();
      // how much of each kind's pictures is tree
      const trees = () => TREE_PICS.map((p) => { const w = p.w * PIC_VIEWS, a = new Uint8Array(4 * w); let n = 0;
        for (let k = 1; k < 10; k++) { renderer.readRenderTargetPixels(p.rt, 0, Math.floor(p.h * k / 10), w, 1, a); for (let i = 3; i < a.length; i += 4) n += a[i] > 100; } return n; });
      stepTreePics(); const before = trees();
      buildWorld(other); const aside = SPARES.map((sp) => sp.key); // built at once: the first is put aside
      stepTreePics(); buildWorld(first); stepTreePics();
      return { first, aside, before, after: trees() };
    });
    expect(got.aside).toEqual([got.first]);
    expect(got.before.length).toBeGreaterThan(2);
    for (const n of got.before) expect(n).toBeGreaterThan(50);
    expect(got.after).toEqual(got.before);
  });

  test("a film builds the next shot's level while a shot plays, and a championship its next stage", async ({ page }) => {
    test.setTimeout(240_000);
    await seed(page, { settings: { quality: "mid", autoQuality: false } });
    await trackBuilt(page);
    const film = await page.evaluate(() => {
      openIntro(); introReady(); // the first shot, in Småland, ready to play
      const first = T.key, want = introNext(), j = INTRO.shots.findIndex((sh) => sh.lv === want);
      let n = 0; while (!spareWork(want, 8)) n++;
      introShot(j); // the shot on that level: no building, only its cars and ways
      const got = { first, want, n, at: T.key, ready: worldReady(want), BUILD: !!BUILD, spare: SPARES.map((sp) => sp.key) };
      endIntro(); // (skipIntro() waits 0.4 s after opening)
      return got;
    });
    expect(film.first).toBe("smaland");
    expect(film.want).toBe("goteborg");
    expect(film.n).toBeGreaterThan(3);
    expect(film).toMatchObject({ at: "goteborg", ready: true, BUILD: false });
    expect(film.spare).toContain("smaland"); // and the film goes back to it later: there at once
    // the championship: the stage after the ones driven
    const cup = await page.evaluate(() => { cupBegin(Object.keys(CUPS).find((k) => k !== "duel")); const run = cupRead().run; return [cupSpare(), run.stages[0]]; });
    expect(cup[0]).toBe(cup[1]);
  });
});
