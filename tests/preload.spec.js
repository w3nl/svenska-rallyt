// The spare world (SPARE in js/world.js): the next level built beside the one in use, and taken at once.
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
        return { direct, before, during, taken, back, ok, n, spare: SPARE && SPARE.key };
      }, [use, next, SIG.toString()]);
      expect(got.n, `${next} was built in pieces`).toBeGreaterThan(3);
      expect(got.during, `${use} is untouched while ${next} is built beside it`).toEqual(got.before);
      expect(got.taken, `${next} built beside ${use}`).toEqual(got.direct);
      expect(got.ok).toBe(true);
      expect(got.back, `${use} taken back`).toEqual(got.before);
      expect(got.spare).toBe(next);
    }
  });

  test("in the menu the next track is built ahead and comes at once; not at low quality", async ({ page }) => {
    test.setTimeout(240_000);
    await seed(page, { settings: { quality: "mid", autoQuality: false } });
    await trackBuilt(page);
    const next = await page.evaluate(() => { const k = pickLevels(); return k[(k.indexOf(level) + 1) % k.length]; });
    // the menu began it by itself (tick() → spareStep()); here it is stepped on, because pictures in software take long
    await page.waitForFunction((k) => SPARE && SPARE.key === k, next, { timeout: 60_000 });
    expect(await page.evaluate(() => { let n = 0; while (!spareReady(spareKey) && n < 5000) { spareStep(0.01); n++; } return spareKey; })).toBe(next);
    expect(await page.evaluate((k) => spareReady(k), next)).toBe(true);
    const first = await page.evaluate(() => level);
    await page.click("#lNext");
    // at once, no building; and going back takes the one you came from, which is the spare now
    const swap = await page.evaluate(([k, first]) => {
      const there = worldReady(k) && level === k && !BUILD, spare = SPARE && SPARE.key;
      stepLevel(-1);
      return { there, spare, back: worldReady(first) && level === first && !BUILD };
    }, [next, first]);
    expect(swap).toEqual({ there: true, spare: first, back: true });
    // and a world taken from beside drives as any other: a race, flat out for a few seconds, the car on the road
    await startAndGo(page);
    const drove = await page.evaluate(() => { const i0 = st.idx; run(180, () => { input.gas = 1; }); render(1, 0); return { moved: st.idx !== i0, y: Math.abs(st.y - S[st.idx].y) }; });
    expect(drove.moved).toBe(true);
    expect(drove.y).toBeLessThan(1.5);
    await page.evaluate(() => toMenu());
    // at low quality there is no second world
    await page.evaluate(() => { SETTINGS.quality = "low"; spareDrop(); });
    expect(await page.evaluate(() => { spareStep(0.01); spareAt = 0; spareStep(0.01); return SPARE; })).toBe(null);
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
      const got = { first, want, n, at: T.key, ready: worldReady(want), BUILD: !!BUILD, spare: SPARE && SPARE.key };
      endIntro(); // (skipIntro() waits 0.4 s after opening)
      return got;
    });
    expect(film.first).toBe("smaland");
    expect(film.want).toBe("goteborg");
    expect(film.n).toBeGreaterThan(3);
    expect(film).toMatchObject({ at: "goteborg", ready: true, BUILD: false, spare: "smaland" });
    // the championship: the stage after the ones driven
    const cup = await page.evaluate(() => { cupBegin(Object.keys(CUPS).find((k) => k !== "duel")); const run = cupRead().run; return [cupSpare(), run.stages[0]]; });
    expect(cup[0]).toBe(cup[1]);
  });
});
