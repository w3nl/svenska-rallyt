// The ghost car (js/ghost.js): your quickest race on a track drives along, and the HUD compares you with it.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors, settingsTo } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

// in the page: drive along the road at a steady speed `v` m/s until the finish (of a lap race too); the car's own physics
// are left out, so that a whole race takes a moment. seen: where the car was, by the race clock
const tools = () => {
  window.realStep = stepCar;
  window.race = (v, secs = 1e9) => {
    const seen = []; let left = 0;
    stepCar = (dt) => {
      st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; if (!st.running || mode !== "race") return;
      left += v * dt; let i = st.idx; const len = (k) => Math.hypot(S[(k + 1) % M].x - S[k].x, S[(k + 1) % M].z - S[k].z);
      while (left > len(i)) { left -= len(i); i = (i + 1) % M; }
      const s = S[i], n = S[(i + 1) % M], k = left / len(i); st.x = s.x + (n.x - s.x) * k; st.z = s.z + (n.z - s.z) * k; st.y = s.y; st.h = Math.atan2(s.tx, s.tz);
      const prev = st.idx, over = T.stage ? prev < T.fin && i >= T.fin : prev > M * 0.8 && i < M * 0.2; st.idx = i; st.vf = v;
      if (over) { st.laps.push(now - st.lapStart); st.lapStart = now; if (st.lap >= raceLaps()) finish(); else st.lap++; }
      if (mode === "race") seen.push([raceSec(), st.x, st.z, st.y, st.h]);
    };
    startRace(true); for (let n = 0; n < 60 * secs && mode === "race"; n++) { clock(STEP); step(); }
    return seen;
  };
};

test("your quickest race drives along exactly as you drove it, also after a reload, and a slower one does not replace it", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const a = await page.evaluate(() => {
    race(1, 5); const none = ghostCar === null && $("gap").hidden; toMenu();
    const seen = race(40), first = [ghostLine(), !!ghostRead()], total = st.total, run = ghostRead(); let off = 0, turn = 0;
    for (const [s, x, z, y, h] of seen) { const g = ghostAt(run.way, s); off = Math.max(off, Math.hypot(g.x - x, g.z - z, g.y - y)); turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(g.h - h), Math.cos(g.h - h)))); }
    toMenu(); const kept = localStorage["rallyt-ghost-" + T.key];
    race(35); const slower = [st.ghostBy > 0, ghostLine().includes("slower"), $("resultBody").textContent.includes("👻"), localStorage["rallyt-ghost-" + T.key] === kept]; toMenu();
    return { none, first, off, turn, slower, size: kept.length, total, laps: LAPS };
  });
  expect(a).toMatchObject({ none: true, first: ["", true], slower: [true, true, true, true] });
  expect(a.off).toBeLessThan(0.6); // (this car turns its corners in one go: the line through them is smooth)
  expect(a.size).toBeLessThan(40000);
  await page.reload(); await inMenu(page); await page.evaluate(tools);
  const b = await page.evaluate((total) => {
    const same = ghostRead().total === total;
    race(50); const quicker = [st.ghostBy < 0, ghostLine().includes("faster"), ghostRead().total < total]; toMenu();
    return { same, quicker, gone: ghostCar === null && !scene.children.some((c) => c.name === "ghost") };
  }, a.total);
  expect(b).toEqual({ same: true, quicker: [true, true, true], gone: true });
});

test("the HUD says how far ahead or behind you are, on laps and on a stage; the ghost waits in a pause and touches nothing", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  for (const lv of ["dalarna", "stekenjokk"]) {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true); race(60); toMenu();
      const out = {}, look = () => { render(1, 1 / 60); return [$("gap").hidden, $("gap").textContent, $("gap").className]; };
      race(50, 63); out.late = look(); out.gap = ghostGap(raceSec()); out.should = raceSec() * (1 - 50 / 60); out.on = ghostCar.group.visible && ghostCar.group.children[1].material.opacity > 0.4;
      const obs = obstacles.length, at = [ghostCar.x, ghostCar.z]; mode = "pause"; run(120); render(1, 1 / 60); out.still = Math.hypot(ghostCar.x - at[0], ghostCar.z - at[1]); out.free = obstacles.length === obs; mode = "race";
      SETTINGS.ghost = false; render(1, 1 / 60); out.off = [ghostCar.group.visible, $("gap").hidden]; SETTINGS.ghost = true; toMenu();
      race(72, 63); out.early = look(); out.gap2 = ghostGap(raceSec()); out.should2 = raceSec() * (1 - 72 / 60); toMenu();
      return out;
    }, lv);
    expect(Math.abs(r.gap - r.should), lv).toBeLessThan(0.25); expect(Math.abs(r.gap2 - r.should2), lv).toBeLessThan(0.25);
    expect(r.late[0]).toBe(false); expect(r.late[1]).toMatch(/\+(9|10)\.\d/); expect(r.late[2]).toBe("late");
    expect(r.early[1]).toMatch(/−1[12]\.\d/); expect(r.early[2]).toBe("ahead");
    expect(r).toMatchObject({ on: true, still: 0, free: true, off: [false, true] });
  }
});

test("no ghost in a room; odd, old or unstorable runs do no harm", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const out = {}, key = "rallyt-ghost-" + T.key, set = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error("full"); };
    race(90); out.full = !!ghostRead() && !localStorage[key]; toMenu(); Storage.prototype.setItem = set;
    race(95); const good = localStorage[key]; out.stored = !!good; toMenu();
    const o = JSON.parse(good), odd = (c) => { localStorage[key] = typeof c === "string" ? c : JSON.stringify(Object.assign({}, o, c)); const g = ghostRead(); placeGhost(); return g === null && ghostCar === null; };
    out.odd = [odd("{oops"), odd("5"), odd({ v: 1 }), odd({ road: "1200:1" }), odd({ car: "Nobody" }), odd({ total: null }), odd({ way: "AB" }), odd({ way: "é".repeat(80) }), odd({ way: 7 }), odd({ at: [0, "1", 2] }), odd({ at: null })];
    localStorage[key] = good; placeGhost(); out.back = !!ghostCar;
    const on = netOn; netOn = () => true; placeGhost(); ghostWay = new Array(80).fill(0); ghostFinish(1); netOn = on;
    out.room = ghostCar === null && localStorage[key] === good;
    return out;
  });
  expect(r).toEqual({ full: true, stored: true, odd: Array(11).fill(true), back: true, room: true });
});

test("another tab's quicker run wins, one that had to wait is stored later, a cut-off one counts as none, and being put back is a jump", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    const key = "rallyt-ghost-" + T.key, set = Storage.prototype.setItem, full = (on) => { Storage.prototype.setItem = on ? () => { throw new Error("full"); } : set; }, kept = () => JSON.parse(localStorage[key]).total, out = {};
    race(100); const quick = localStorage[key], best = kept(); toMenu(); delete localStorage[key];
    full(true); race(80); toMenu(); full(false); const held = ghostRead().total; // 80 m/s waits in this page
    localStorage[key] = quick; out.tab = ghostRead().total === best && held > best; // and another tab stored 100 m/s
    race(90); out.stays = kept() === best && !ghostKept[T.key]; toMenu();
    delete localStorage[key]; full(true); race(80); toMenu(); full(false); const waits = ghostRead().total; race(70); out.later = kept() === waits && !ghostKept[T.key]; toMenu();
    const o = JSON.parse(quick), cut = (way) => { localStorage[key] = JSON.stringify(Object.assign({}, o, { way })); return ghostRead() === null; };
    out.cut = [cut(o.way.slice(0, 16)), cut(o.way.slice(0, o.way.length >> 1)), cut(o.way.slice(0, -3))]; localStorage[key] = quick; out.whole = !!ghostRead();
    // 300 m through the woods and put back on the road: exact again at once, and never halfway in between
    const way = []; for (let i = 0; i < 20; i++) way.push(i < 10 ? -900 - i * 4 : 600, i < 10 ? 50 : -350, 5, 1); const p = ghostPack(way), back = ghostUnpack(p.at, p.way);
    // the longest run that is kept, with jumps in it, can be read again; a longer one cannot
    const long = (n) => { const w = []; for (let i = 0; i < n; i++) w.push(i % 5000 < 2500 ? 0 : 900, 0, 0, 0); const q = ghostPack(w), b = ghostUnpack(q.at, q.way); return b && b.length / 4; };
    out.longest = [long(GHOST_MAX - 1) === GHOST_MAX - 1, long(GHOST_MAX)];
    out.jump = back.length === way.length && way.every((v, i) => Math.abs(v - back[i]) < 0.006); let mid = 0; for (let s = 1.3; s < 2; s += 0.01) { const g = ghostAt(back, s); mid = Math.max(mid, Math.min(Math.abs(g.x - 600), Math.abs(g.x + 936 - 0) > 30 ? 1e3 : 0)); }
    out.mid = mid < 1; return out;
  });
  expect(r).toEqual({ tab: true, stays: true, later: true, cut: [true, true, true], whole: true, jump: true, mid: true, longest: [true, null] });
});

test("the switch is in the settings, in three languages", async ({ page }) => {
  await seed(page);
  for (const [lang, word] of [["nl", "Spookauto"], ["en", "Ghost car"], ["sv", "Spökbil"]]) {
    await page.evaluate((l) => { setLang(l); openSettings("choose"); }, lang);
    await expect(page.locator("#settingsBody")).toContainText(word);
    await page.evaluate(() => closeSettings());
  }
  await page.evaluate(() => openSettings("choose"));
  await settingsTo(page, "race");
  await expect(page.locator("#setGhost")).toHaveAttribute("aria-checked", "true");
  await page.locator("#setGhost").click();
  expect(await page.evaluate(() => JSON.parse(localStorage["rallyt-settings"]).ghost)).toBe(false);
});
