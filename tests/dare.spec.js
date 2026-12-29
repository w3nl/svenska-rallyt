// Dare a friend (js/dare.js): your best race as a link, with the whole race in it, and the race against it.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, noErrors } = require("./helpers");

test.afterEach(async ({ page }) => { noErrors(page); });

// in the page: drive along the road at a steady speed `v` m/s until the finish, as in ghost.spec.js
const tools = () => {
  window.race = (v) => {
    let left = 0; const real = stepCar;
    stepCar = (dt) => {
      st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; if (!st.running || mode !== "race") return;
      left += v * dt; let i = st.idx; const len = (k) => Math.hypot(S[(k + 1) % M].x - S[k].x, S[(k + 1) % M].z - S[k].z);
      while (left > len(i)) { left -= len(i); i = (i + 1) % M; }
      const s = S[i], n = S[(i + 1) % M], k = left / len(i); st.x = s.x + (n.x - s.x) * k; st.z = s.z + (n.z - s.z) * k; st.y = s.y; st.h = Math.atan2(s.tx, s.tz);
      const prev = st.idx, over = T.stage ? prev < T.fin && i >= T.fin : prev > M * 0.8 && i < M * 0.2; st.idx = i; st.vf = v;
      if (over) { st.laps.push(now - st.lapStart); st.lapStart = now; if (st.lap >= raceLaps()) finish(); else st.lap++; }
    };
    startRace(true); for (let n = 0; n < 60 * 1200 && mode === "race"; n++) { clock(STEP); step(); }
    stepCar = real;
  };
};

test("a friend opens your link, races your ghost on that track and dares you back", async ({ page, context }) => {
  await seed(page); await page.evaluate(tools);
  const sent = await page.evaluate(async () => {
    window.requestAnimationFrame = () => 0; store.set("name", "Åsa <b>"); setCar(CARS.findIndex((c) => c.name === "Bäver")); setLevel("stekenjokk", true);
    const none = dareLink(); race(40); const btn = [$("dareBtn").hidden, $("dareBtn").textContent];
    let copied = ""; Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (s) => { copied = s; } } });
    await dareShare(); return { none, btn, copied, link: dareLink(), total: st.total, said: $("dareBtn").textContent, n: ghostWay.length / 4 };
  });
  expect(sent.none).toBe(""); expect(sent.btn[0]).toBe(false); expect(sent.btn[1]).toContain("Challenge a friend");
  expect(sent.copied).toContain("Stekenjokk"); expect(sent.copied.endsWith(sent.link)).toBe(true); expect(sent.said).toContain("Copied");
  expect(sent.link.length).toBeLessThan(2300); // every app passes it on whole
  expect(new URL(sent.link).search).toBe(""); // all of it behind the #, which no server ever sees

  // someone who has never played: no film first, the right track, and the race against the ghost
  const p = await context.newPage(); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message));
  await p.addInitScript(() => { localStorage.clear(); localStorage.setItem("rallyt-lang", "en"); localStorage.setItem("rallyt-settings", JSON.stringify({ quality: "low", rivalCount: 0 })); });
  await p.goto(sent.link); await inMenu(p); await p.evaluate(tools);
  await expect(p.locator("#dareMsg")).toContainText("Åsa <b>: Stekenjokk"); await expect(p.locator("#dareMsg")).toContainText("Bäver"); await expect(p.locator("#dareGo")).toBeHidden();
  const got = await p.evaluate(() => {
    window.requestAnimationFrame = () => 0; ensureWorld(); const out = { level, film: wantIntro(), ghost: SETTINGS.ghost };
    SETTINGS.ghost = false; race(35); out.lost = [$("resultBody").textContent, $("dareBtn").textContent, st.dareBy]; toMenu(); SETTINGS.ghost = true;
    startRace(true); out.car = [ghostCar.dare, ghostCar.run.def.name, ghostCar.run.way.length / 4]; toMenu();
    race(45); out.won = [$("resultBody").innerHTML, $("dareBtn").textContent, st.dareBy]; out.mine = ghostRead().total; out.total = st.total; toMenu();
    out.other = (setLevel("smaland", true), [dareRun(), $("dareGo").hidden]); return out;
  });
  expect(got).toMatchObject({ level: "stekenjokk", film: false, ghost: true, other: [null, false] });
  expect(got.car).toEqual([true, "Bäver", sent.n]);
  expect(got.lost[0]).toContain("slower than Åsa"); expect(got.lost[1]).toContain("Challenge a friend"); expect(got.lost[2]).toBeGreaterThan(0);
  expect(got.won[0]).toContain("faster than Åsa &lt;b&gt;: you win"); expect(got.won[1]).toContain("Challenge Åsa <b> back"); expect(got.mine).toBe(got.total); // your own best race is kept as always
  await p.locator("#dareGo").click(); expect(await p.evaluate(() => level)).toBe("stekenjokk");
  await p.locator("#dareDrop").click(); await expect(p.locator("#dareBox")).toBeHidden(); expect(p.url()).not.toContain("#");
  expect(p.errors).toEqual([]);
});

test("a race comes out of the link as it was driven: bends, slides, a jump, and put back on the road", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const out = [], rnd1 = ownRnd(5);
    for (const secs of [2, 30, 240, 700, 2300]) {
      // a car that winds, slides and now and then stands still, spins or is put back somewhere else
      const way = []; let x = 1200, z = -900, y = 4, h = 1, v = 0, turn = 0, lift = 0;
      for (let i = 0; i < secs * GHOST_HZ; i++) {
        if (i % 40 === 0) turn = (rnd1() - 0.5) * 0.12; if (i % 500 === 499) { x += 90; z -= 60; v = 0; } v = i % 700 > 660 ? Math.max(0, v - 2.5) : Math.min(38, v + 1); // (brakes as hard as a car can)
        h += turn * Math.min(1, v / 10);
        lift = i % 300 > 290 ? 1.2 : 0; x += Math.sin(h) * v / GHOST_HZ; z += Math.cos(h) * v / GHOST_HZ; y += Math.sin(i / 50) * 0.1; way.push(x, z, y + lift, h + turn * 3 - Math.floor((h + turn * 3) / (2 * Math.PI)) * 2 * Math.PI);
      }
      const s = dareWrite(way), w = dareRead(s), off = [], nose = []; for (let i = 0; i < way.length; i += 4) { off.push(Math.hypot(way[i] - w[i], way[i + 1] - w[i + 1])); nose.push(Math.abs(Math.atan2(Math.sin(way[i + 3] - w[i + 3]), Math.cos(way[i + 3] - w[i + 3])))); }
      out.push({ secs, same: w.length === way.length, letters: s.length, off: Math.max(...off), usual: off.sort((a, b) => a - b)[Math.floor(off.length * 0.9)], nose: nose.sort((a, b) => a - b)[Math.floor(nose.length * 0.9)] });
    }
    return out;
  });
  for (const q of r) { expect(q.same).toBe(true); expect(q.off, JSON.stringify(q)).toBeLessThan(4); expect(q.usual, JSON.stringify(q)).toBeLessThan(0.4); expect(q.nose, JSON.stringify(q)).toBeLessThan(0.1); }
  expect(r[2].letters).toBeLessThan(1800); expect(r[3].letters).toBeLessThan(3500);
});

test("a link that is cut off, changed or from another version says so and does no harm; none in a room or a championship", async ({ page }) => {
  await seed(page); await page.evaluate(tools);
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; race(60); const link = dareLink(), hash = link.slice(link.indexOf("#")); toMenu();
    const again = (f) => { const q = new URLSearchParams(hash.slice(1)); f(q); q.set("c", dareSum((k) => q.get(k))); return "#" + q; }, bad = (h) => { const d = dareParse(h); return d && d.bad; }, rnd1 = ownRnd(3), out = {};
    out.good = [bad(hash), dareParse(hash).level, dareParse("#x=1"), dareParse("")];
    out.bad = [hash.slice(0, 300), hash.slice(0, -1), hash.replace("t=", "t=1"), again((q) => q.set("t", "3")), again((q) => q.set("ghost", "AAAA")), again((q) => q.set("ghost", "é"))].map(bad);
    out.other = [again((q) => q.set("car", "Nobody")), again((q) => q.set("level", "toString"))].map(bad);
    out.up = dareParse(again((q) => { q.set("up", "spoiler.nonsense.__proto__"); q.set("paint", "9999"); })).up;
    // anything at all: read or refused, and quickly
    const t0 = performance.now(); let ok = 0; for (let i = 0; i < 400; i++) { const s = Array.from({ length: 4 + rnd1() * 900 | 0 }, () => GHOST_ABC[rnd1() * 64 | 0]).join(""), w = dareRead(s); if (!w || w.every(Number.isFinite)) ok++; } out.odd = [ok, performance.now() - t0 < 8000];
    DARE = dareParse(again((q) => q.set("road", "1200:1"))); out.road = [dareRun(), $("dareMsg").textContent, $("dareBox").hidden, $("dareGo").hidden];
    DARE = dareParse(hash); const on = netOn; netOn = () => true; dareInfo(); out.room = [dareRun(), $("dareBox").hidden]; netOn = on; dareInfo(); cupNext = {}; out.cup = dareRun(); cupNext = null; out.counts = !!dareRun();
    return out;
  });
  expect(r.good).toEqual([undefined, "smaland", null, null]);
  expect(r.bad).toEqual(Array(6).fill("dareBad")); expect(r.other).toEqual(["dareOther", "dareOther"]);
  expect(r.up).toMatchObject({ spoiler: 1, paint: 0 }); expect(r.odd).toEqual([400, true]);
  expect(r.road).toEqual([null, expect.stringContaining("another version"), false, true]);
  expect(r).toMatchObject({ room: [null, true], cup: null, counts: true });
});

test("in the Android app the co-driver talks with Android's voice, and a challenge goes to its share sheet", async ({ page }) => {
  await page.addInitScript(() => { const f = window.fetch; window.fetch = (u, ...a) => (String(u).includes("vendor/voice/") ? Promise.resolve(new Response("", { status: 404 })) : f(u, ...a)); }); // (Android's own voice, not the game's recordings)
  await page.addInitScript(() => { window.said = []; window.can = true; window.RallytApp = { ready: () => true, voice: (l) => window.can && l === "nl-NL", speak: (...a) => window.said.push(a), hush: () => window.said.push("hush"), share: (s) => window.said.push(["share", s]) }; delete window.speechSynthesis; Object.defineProperty(window, "speechSynthesis", { value: undefined }); });
  await seed(page, { lang: "nl" }); await page.evaluate(tools);
  const r = await page.evaluate(async () => {
    window.requestAnimationFrame = () => 0; setLang("nl"); SETTINGS.sound = true; SETTINGS.volume = 80; const out = { mode: coMode() };
    said.length = 0; coSpeak("links 3"); out.first = said[0]; out.busy = !!coTalk; coAppSaid(coTalk.id + 5); out.still = !!coTalk; coAppSaid(coTalk.id); out.free = !coTalk;
    coSpeak("rechts 2"); coHush(); out.hush = [said[said.length - 1], !!coTalk];
    out.voice = coNoVoice(); can = false; out.none = [coNoVoice(), coSpeak("x")]; can = true;
    race(60); await dareShare(); out.share = said[said.length - 1]; return out;
  });
  expect(r).toMatchObject({ mode: "voice", busy: true, still: true, free: true, hush: ["hush", false], voice: false, none: [true, false] });
  expect(r.first).toEqual(["links 3", "nl-NL", 0.8, 1.2, expect.any(Number)]);
  expect(r.share[0]).toBe("share"); expect(r.share[1]).toMatch(/Versla mijn spookauto[^]*#ghost=/);
});
