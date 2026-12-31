// Looking back at your race with the intro's cameras (js/replay.js).
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

// in the page: a whole race along the road at v m/s, without the car's own physics; seen: where it was, by the race clock
const tools = () => {
  window.race = (v) => {
    const seen = [], real = stepCar; let left = 0;
    stepCar = (dt) => {
      st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; if (!st.running || mode !== "race") return;
      left += v * dt; let i = st.idx; const len = (k) => Math.hypot(S[(k + 1) % M].x - S[k].x, S[(k + 1) % M].z - S[k].z);
      while (left > len(i)) { left -= len(i); i = (i + 1) % M; }
      const s = S[i], n = S[(i + 1) % M], k = left / len(i); st.x = s.x + (n.x - s.x) * k; st.z = s.z + (n.z - s.z) * k; st.y = s.y; st.h = Math.atan2(s.tx, s.tz);
      const prev = st.idx, over = T.stage ? prev < T.fin && i >= T.fin : prev > M * 0.8 && i < M * 0.2; st.idx = i; st.vf = v;
      if (over) { st.laps.push(now - st.lapStart); st.lapStart = now; if (st.lap >= raceLaps()) finish(); else st.lap++; }
      if (mode === "race") seen.push([raceSec(), st.x, st.z, RIVALS.map((r) => [r.x, r.z])]);
    };
    startRace(true); while (mode === "race") { clock(STEP); step(); } stepCar = real; return seen;
  };
  // the replay at sec seconds, drawn; its cars as they stand there
  window.at = (sec) => {
    const sh = INTRO.shots, i = sh.findIndex((s) => sec < s.from + s.secs); if (i !== INTRO.i) introShot(i); introReady();
    INTRO.n = Math.round((sec - sh[i].from) * 60); const q = sh[i].from + INTRO.n / 60; render(1, 1 / 60); return q;
  };
};

test("your race and the opponents' drive again as they did, with the race's clock, and the result waits", async ({ page }) => {
  await seed(page, { settings: { rivalCount: 3, quality: "low" } }); await page.evaluate(tools);
  const a = await page.evaluate(() => {
    const seen = race(45), total = st.total, before = [$("result").hidden, $("replayBtn").hidden, $("resultTitle").textContent], clock0 = now;
    $("replayBtn").click(); introReady(); const shots = INTRO.shots, cams = new Set(); let off = 0, foe = 0, clocks = 0;
    for (const u of [0.03, 0.2, 0.37, 0.55, 0.71, 0.98]) {
      const q = at(total * u), [, x, z, foes] = seen.reduce((a, b) => (Math.abs(b[0] - q) < Math.abs(a[0] - q) ? b : a)), p = me.group.position;
      off = Math.max(off, Math.hypot(p.x - x, p.z - z)); clocks = Math.max(clocks, Math.abs(raceSec() - q)); cams.add(shots[INTRO.i].cam);
      foes.forEach(([fx, fz], k) => { const g = RIVALS[k].mesh.group; foe = Math.max(foe, g.visible ? Math.hypot(g.position.x - fx, g.position.z - fz) : 99); });
    }
    const cover = shots.every((s, i) => !i || Math.abs(s.from - shots[i - 1].from - shots[i - 1].secs) < 1e-6) && shots[0].from === 0 && shots.at(-1).from + shots.at(-1).secs > total;
    clock(5); const stood = now === clock0; INTRO.at = 0; uiAction("back", "keys");
    return { before, off, foe, clocks, cams: cams.size, cover, stood, after: [mode, INTRO, $("result").hidden, $("intro").hidden, $("replayBar").hidden, st.total === total, $("resultTitle").textContent === before[2]], in: me.group.parent === scene && RIVALS.every((r) => r.mesh.group.parent === scene) };
  });
  expect(a).toMatchObject({ cover: true, stood: true, in: true, after: ["result", null, false, true, true, true, true] });
  expect(a.before.slice(0, 2)).toEqual([false, false]);
  expect(a.off).toBeLessThan(1.2); expect(a.foe).toBeLessThan(1.2); expect(a.clocks).toBeLessThan(0.02); expect(a.cams).toBeGreaterThan(2);
});

test("← → and the buttons go to another camera, a tap does not end it, and the text says how far the race is", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const a = await page.evaluate(() => {
    race(45); $("replayBtn").click(); introReady(); render(1, 1 / 60); const text = $("replayAt").textContent, i = [];
    uiAction("right", "keys"); introReady(); i.push(INTRO.i); $("replayNext").click(); introReady(); i.push(INTRO.i);
    uiAction("left", "pad"); introReady(); i.push(INTRO.i); INTRO.n = 200; $("replayPrev").click(); introReady(); i.push(INTRO.i, INTRO.n);
    INTRO.at = 0; $("replayNext").focus(); uiAction("ok", "keys"); dispatchEvent(new PointerEvent("pointerdown")); const still = mode; $("introSkip").click(); toMenu();
    return { text, i, still, mode, skip: $("introSkip").textContent === t("introSkip"), seen: localStorage["rallyt-intro"] };
  });
  expect(a.text).toMatch(/1 \/ 3.*0:00 \/ \d+:\d\d$/);
  expect(a).toMatchObject({ i: [1, 2, 1, 1, 0], still: "intro", mode: "menu", skip: true });
});

test("a stage: the jump is filmed from beside the road, the camera is never in the ground, and there is none in a room", async ({ page }) => {
  await seed(page, { level: "stekenjokk" }); await page.evaluate(tools);
  const a = await page.evaluate(() => {
    const lv = Object.keys(LEVELS).find((k) => LEVELS[k].stage && LEVELS[k].jumps && LEVELS[k].tunnels) || Object.keys(LEVELS).find((k) => LEVELS[k].stage && LEVELS[k].jumps);
    setLevel(lv, true); needWorld(); race(45); const shots = replayShots(); let low = 99;
    const jumps = shots.filter((s) => s.like === "side").length;
    for (const s of shots) for (const c of s.plan(s).cam) low = Math.min(low, c.y - heightAt(c.x, c.z, nearest(c.x, c.z, 0, Math.ceil(M / 2))));
    const on = netOn; netOn = () => true; const room = replayCan(); netOn = on;
    return { jumps, low, room, alone: replayCan() };
  });
  expect(a.jumps).toBeGreaterThan(0); expect(a.low).toBeGreaterThan(0.3); expect(a).toMatchObject({ room: false, alone: true });
});
