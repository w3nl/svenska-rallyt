// Opponents that fill up a room (js/fill.js): one player drives them, the others see them in the same place.
// Two or three pages play together through the game's own message handlers; only WebRTC between them is a stand-in.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.use({ serviceWorkers: "block" });

// opens a page per name and puts them in one room: what one sends, the others' handlers in net.js receive
async function room(browser, names) {
  const pages = {};
  await Promise.all(names.map(async (id) => {
    const page = await (await browser.newContext({ serviceWorkers: "block", viewport: { width: 480, height: 270 }, baseURL: "http://127.0.0.1:4191" })).newPage();
    pages[id] = page; await seed(page);
    await page.exposeFunction("wire", (name, data, to) => Promise.all(names.filter((x) => x !== id && (!to || to === x))
      .map((x) => pages[x].evaluate(([name, data, id]) => { window.hear && hear[name] && hear[name](data, { peerId: id }); }, [name, data, id]).catch(() => {}))));
  }));
  const all = (fn, arg) => Promise.all(names.map((id) => pages[id].evaluate(fn, arg)));
  await Promise.all(names.map((id) => pages[id].evaluate(([id, host]) => {
    window.hear = {};
    const lib = { joinRoom: () => ({
      makeAction: (name) => { const a = { send: (d, o) => wire(name, d, o && o.target), onMessage: (f) => { hear[name] = f; } }; return a; },
      onPeerJoin: (f) => { hear.join = f; }, onPeerLeave: (f) => { hear.leave = f; }, leave: async () => {}, getPeers: () => ({})
    }) };
    NET.room = openRoom(lib, "ABCDE"); Object.assign(NET, { code: "ABCDE", selfId: id, host, joinedAt: -1e9, peerAt: -1e9 });
    $("name").value = id; onNetChange();
  }, [id, id === names[0]])));
  await all((names) => { for (const id of names) if (id !== NET.selfId) hear.join({ peerId: id }); }, names);
  for (const id of names) await pages[id].waitForFunction((n) => Object.values(NET.peers).filter((p) => p.hello).length === n, names.length - 1);
  await all(() => { NET.peerAt = -1e9; onNetChange(); });
  return { pages, all, close: async () => { for (const id of names) { noErrors(pages[id]); await pages[id].context().close(); } } };
}
const bots = () => RIVALS.map((r) => ({ name: r.name, car: r.car, i: r.i, s: r.s, d: r.d, v: r.v }));

test("the host fills up the grid: the same opponents on every screen, bumps and dents too, and someone else takes over", async ({ browser }) => {
  const { pages: { anna, bo }, all, close } = await room(browser, ["anna", "bo"]);
  await expect(anna.locator("#fillBtn")).toHaveText("🏁 Add opponents: no");
  await expect(bo.locator("#fillBtn")).toBeHidden(); await expect(bo.locator("#fillNote")).toBeHidden();
  await anna.evaluate(() => $("fillBtn").click());
  await expect(anna.locator("#fillBtn")).toHaveText("🏁 Add opponents: up to 4 cars");
  await expect(bo.locator("#fillNote")).toHaveText("🏁 The host fills up the grid with opponents, to 4 cars.");
  await anna.evaluate(() => startRace(true));
  await bo.waitForFunction(() => mode === "race");
  let [a, b] = await all(bots);
  expect(a.length).toBe(2); expect(b.map((x) => [x.name, x.car])).toEqual(a.map((x) => [x.name, x.car]));
  const grid = await all(() => [NET.order, st.idx < Math.min(...RIVALS.map((r) => r.i)) + 1, NET.bots.by === NET.selfId]); // (by: who was given them; a page that stands still for long hands them over)
  expect(grid).toEqual([[["rival0", "rival1", "anna", "bo"], true, true], [["rival0", "rival1", "anna", "bo"], true, false]]);
  // they drive, and are in the same place on both screens (a few metres for the time between the two looks)
  await bo.waitForFunction(() => RIVALS.every((r) => r.v > 10), null, { timeout: 30_000 });
  [a, b] = await all(bots);
  for (let k = 0; k < 2; k++) { expect(Math.abs(a[k].s - b[k].s)).toBeLessThan(25); expect(Math.abs(a[k].d - b[k].d)).toBeLessThan(1.5); }
  // Bo runs into one from behind: it is pushed on Anna's screen, who drives it, and dented on both
  await bo.evaluate(() => {
    const r = RIVALS[1], s = S[r.i]; place(r.i); st.x = r.x - s.tx * 7; st.z = r.z - s.tz * 7; st.h = r.way;
    st.vx = Math.sin(st.h) * (r.v + 16); st.vz = Math.cos(st.h) * (r.v + 16);
  });
  for (const p of [anna, bo]) await p.waitForFunction(() => RIVALS[1].dmg.r > 0.02 && RIVALS[1].dents.length === 0);
  const [da, db] = await all(() => RIVALS[1].dmg.r); expect(da).toBeCloseTo(db, 1);
  // Anna goes back to the menu: Bo drives them on from where they are
  const before = await bo.evaluate(bots);
  await anna.evaluate(() => toMenu());
  await bo.waitForFunction(() => NET.bots.mine);
  const after = await bo.evaluate(bots);
  for (let k = 0; k < 2; k++) expect(after[k].i).toBeGreaterThanOrEqual(before[k].i);
  // and their results are in the room's
  const r = await bo.evaluate(() => {
    RIVALS.forEach((r, k) => { r.laps = [50, 50 + k]; r.lap = LAPS; r.lapAt = raceSec() - 40; r.back = 0; const L = rivalRoad().lap; r.s = L + 0.1; rivalCross(r, L - 0.1); });
    toMenu(); return [RIVALS.length, resultRows().map((x) => x.name).sort().join(), $("lastRace").textContent];
  });
  expect(r[0]).toBe(0); expect(r[1]).toBe(before.map((x) => x.name).sort().join()); for (const x of before) expect(r[2]).toContain(x.name);
  await close();
});

test("a host who watches lets a racer drive them, and sees them drive", async ({ browser }) => {
  const { pages: { anna, bo }, close } = await room(browser, ["anna", "bo"]);
  await anna.evaluate(() => { SETTINGS.roomFill = 4; setRole("watch"); });
  await bo.waitForFunction(() => NET.peers.anna.role === "watch");
  await anna.evaluate(() => startRace(true));
  await bo.waitForFunction(() => mode === "race" && NET.bots.mine && RIVALS.length === 3 && RIVALS.every((r) => r.v > 8), null, { timeout: 90_000 }); // (two games drawn in software on one computer)
  await anna.waitForFunction(() => mode === "watch" && !botsMine() && RIVALS.length === 3 && RIVALS.every((r) => r.v > 8 && r.mesh.group.visible));
  await close();
});

test("who drives them goes on doing so while watching the others after the finish", async ({ browser }) => {
  const { pages: { anna, bo }, close } = await room(browser, ["anna", "bo"]);
  await anna.evaluate(() => { SETTINGS.roomFill = 4; startRace(true); });
  await bo.waitForFunction(() => mode === "race" && RIVALS.length === 2 && RIVALS.every((r) => r.v > 8), null, { timeout: 30_000 });
  // from here on both pages go by a clock of the test's own, a tenth of a second a turn: on a busy computer one of them can
  // stand still for longer than BOT_STALE, and then the other rightly takes over
  for (const p of [anna, bo]) await p.evaluate(() => {
    let at = performance.now() + 100; performance.now = () => at; requestAnimationFrame = () => 0; renderer.render = () => {};
    window.turn = () => { at += 100; tick(at); };
  });
  const turns = async (n, ...pages) => { for (let k = 0; k < n; k++) for (const p of pages) await p.evaluate(() => turn()); };
  // the same may have happened before that clock ran: the test begins with Anna driving them
  await anna.evaluate(() => Object.assign(NET.bots, { mine: true, sent: performance.now() }));
  await bo.evaluate(() => Object.assign(NET.bots, { mine: false, src: "anna", at: performance.now() }));
  await turns(3, anna, bo);
  const s0 = await anna.evaluate(() => { st.laps = [40, 41, 39]; finish(); $("resultWatch").click(); return RIVALS.map((r) => r.s); });
  await turns(35, anna, bo); // longer than BOT_STALE: Bo would have taken them over
  const [a, b] = await Promise.all([anna, bo].map((p) => p.evaluate(() => [mode, botsMine(), RIVALS.map((r) => r.s), RIVALS.every((r) => r.v > 5)])));
  expect([a[0], a[1], a[3]]).toEqual(["watch", true, true]); expect([b[0], b[1], b[3]]).toEqual(["race", false, true]);
  a[2].forEach((s, k) => expect(s).toBeGreaterThan(s0[k] + 10));
  // and once nothing comes from Anna any more, Bo does take them over
  await turns(20, bo);
  expect(await bo.evaluate(() => NET.bots.mine)).toBe(true);
  await close();
});

test("odd messages are ignored, only one player drives, and who wakes up does not take them back", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    Object.assign(NET, { room: { leave() {} }, code: "ABCDE", selfId: "me", joinedAt: -1e9, peerAt: -1e9, host: true }); NET.send = {};
    const peer = (id) => { NET.peers[id] = { id, hello: true, car: 2, name: id, level, cur: null, seenAt: performance.now(), v: GAME_VERSION }; ghostMesh(NET.peers[id]); };
    peer("abe"); peer("zed"); SETTINGS.roomFill = 8;
    const b = makeBots(racerOrder()), order = botIds(b).concat(racerOrder()), ok = (x, o = order) => !!readBots(x, o);
    const checks = [b.l.length, ok(b), ok(null), ok({ ...b, by: "nobody" }), ok({ ...b, l: [] }), ok({ ...b, l: b.l.map((x) => [99, x[1], x[2]]) }), ok({ ...b, like: 1.5 }), ok(b, order.slice(1)), ok({ ...b, l: b.l.concat(b.l) })];
    SETTINGS.roomFill = 0; const none = makeBots(racerOrder()); SETTINGS.roomFill = 4; const full = makeBots(["a", "b", "c", "me"].map((x) => (x === "me" ? x : "abe")));
    startRace(true); run(60);
    const at = (s) => ({ r: NET.race, c: RIVALS.map(() => [s, 1, 20, 0, 0, 0, 1]) }), n = RIVALS.length, mine = [n, NET.bots.mine];
    onBots(at(500), "abe"); mine.push(NET.bots.mine);                               // I started this race: I go on
    NET.bots.sent -= 5000; onBots(at(500), "zed"); mine.push(NET.bots.mine, NET.bots.src);  // I had fallen silent: zed drives them now
    run(2); const there = Math.abs(RIVALS[0].s - 500) < 5;
    onBots(at(900), "abe"); mine.push(NET.bots.src);                                 // abe comes before zed
    onBots(at(100), "zed"); mine.push(NET.bots.src);
    const was = RIVALS[0].net.s;
    for (const d of [null, {}, { ...at(5), r: "9:x" }, { r: NET.race, c: [] }, { r: NET.race, c: RIVALS.map(() => [NaN, 0, 0, 0, 0, 0, 0]) }, { r: NET.race, c: RIVALS.map(() => [5, 0, 0, 0, 0, 0, 0, -3]) }]) onBots(d, "abe");
    onBots(at(5), "stranger");
    for (const d of [null, { r: NET.race, i: 99, m: [0, 0, 0, 0, 0], d: [] }, { r: NET.race, i: 0, m: [1e9, 0, 0, 0, 0], d: [] }, { r: NET.race, i: 0, m: [0, 0, 0, 0, 0], d: [[1, 2, 3, "x", 5], 7] }]) onBump(d);
    const kept = RIVALS[0].net.s === was && RIVALS[0].dmg.f + RIVALS[0].dmg.r === 0;
    netLeave(); toMenu(); return { checks, none, full, mine, there, kept, gone: [NET.bots, RIVALS.length] };
  });
  expect(r.checks).toEqual([5, true, false, false, false, false, false, false, false]);
  expect([r.none, r.full]).toEqual([null, null]);
  expect(r.mine).toEqual([1, true, true, false, "zed", "abe", "abe"]);
  expect(r.there).toBe(true); expect(r.kept).toBe(true); expect(r.gone).toEqual([null, 0]);
});
