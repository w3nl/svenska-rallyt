// Racing together in a room: who starts, seeing each other on the grid, the countdown together.
// WebRTC does not run in the test browser, so the room is faked: NET.room set, messages caught in NET.send.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    window.sent = [];
    Object.assign(NET, { room: { leave() {} }, code: "ABCDE", selfId: "me", joinedAt: -1e9, peerAt: -1e9, host: false });
    NET.send = { hello: (d) => sent.push(["hello", d]), start: (d) => sent.push(["start", d]), pos: () => {}, done: () => {} };
    // a player says hello, as getHello() in net.js would take it
    window.peer = (id, o) => { NET.peers[id] = Object.assign({ id, hello: true, car: 2, name: id, level, cur: null, seenAt: performance.now() }, o); ghostMesh(NET.peers[id]); onNetChange(); };
    window.frames = (n) => { for (let i = 0; i < n; i++) render(1, 1 / 30); };
  });
});
test.afterEach(async ({ page }) => { noErrors(page); });

test("a guest follows the room maker's track, waits for their start, and sees their car beside it on the grid", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna", level: "jamtland" });
    stepLevel(1); // a guest cannot pick another track
    frames(5);
    const g = NET.peers.h.mesh.group;
    return { level, can: canStart(), arrows: $("lNext").disabled, seen: g.visible, apart: Math.round(Math.hypot(g.position.x - st.x, g.position.z - st.z) * 10) / 10 };
  });
  expect(r).toEqual({ level: "jamtland", can: false, arrows: true, seen: true, apart: 6.4 });
  await expect(page.locator("#go")).toHaveText("Waiting for Anna to start…");
  await expect(page.locator("#go")).toBeDisabled();
  await expect(page.locator("#hostNote")).toContainText("Anna picks the track and starts the race");
});

test("the room maker starts for everyone; all count down from 3 and see each other, first on the grid, then driving", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true;
    peer("g", { name: "Bo" });
    const button = [$("go").disabled, $("go").textContent];
    startRace(true);
    const start = sent.find(([k]) => k === "start")[1];
    frames(3);
    const g = NET.peers.g.mesh.group, slot = gridPose("g", start.order);
    const onGrid = [mode, countdown > 3, g.visible, Math.hypot(g.position.x - slot.x, g.position.z - slot.z) < 0.01];
    // their first position arrives: the car drives there
    const s = S[40];
    NET.peers.g.cur = { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz), v: 0, s: 0, l: 1, i: 40, f: false, r: NET.race, lv: level, t: performance.now() };
    frames(20);
    const driving = [g.visible, Math.hypot(g.position.x - s.x, g.position.z - s.z) < 0.5];
    return { button, start: [start.level, start.order], onGrid, driving };
  });
  expect(r.button).toEqual([false, "Start the race for everyone"]);
  expect(r.start).toEqual(["smaland", ["g", "me"]]);
  expect(r.onGrid).toEqual(["race", true, true, true]);
  expect(r.driving).toEqual([true, true]);
});

test("a guest's start comes from the room maker: the countdown begins at 3, on the same grid", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" });
    remoteStart("smaland", ["h", "me"], "1:h");
    clock(0.05); frames(2);
    return [mode, NET.race, Math.floor(countdown), document.getElementById("big").textContent, NET.peers.h.mesh.group.visible];
  });
  expect(r).toEqual(["race", "1:h", 3, "3", true]);
});

test("without the room maker, the player with the lowest id starts, so a room never gets stuck", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("zed", {});
    const alone = [leader(), canStart()];        // only a higher id: you start
    peer("abe", {});
    const after = [leader() && leader().id, canStart()];
    peer("abe", { host: true });                 // the maker comes back
    return { alone, after, back: leader().id };
  });
  expect(r.alone).toEqual([null, true]);
  expect(r.after).toEqual(["abe", false]);
  expect(r.back).toBe("abe");
});

test("two players who both say they made the room (a duplicated tab): the lowest id leads, for everyone", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true;
    peer("abe", { host: true, name: "Copy" });
    const me = [leader() && leader().id, canStart(), $("lNext").disabled];
    NET.peers = {}; NET.selfId = "abe";      // the other tab's view of the same room
    peer("me", { host: true });
    return { me, other: [leader(), canStart()] };
  });
  expect(r.me).toEqual(["abe", false, true]);
  expect(r.other).toEqual([null, true]);
});

test("making a room makes you its starter, also after a reload; a joined code does not", async ({ page }) => {
  const r = await page.evaluate(() => [roomHost("AAAAA", true), roomHost("AAAAA"), roomHost("BBBBB")]);
  expect(r).toEqual([true, true, false]);
  await page.reload();
  expect(await page.evaluate(() => [roomHost("AAAAA"), roomHost("BBBBB")])).toEqual([true, false]);
});
