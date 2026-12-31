// Racing together in a room: who starts, seeing each other on the grid, the countdown together.
// WebRTC does not run in the test browser, so the room is faked: NET.room set, messages caught in NET.send.
const { test, expect } = require("@playwright/test");
const { seed, inMenu, installFrameStepper, noErrors } = require("./helpers");

// a stand-in for the P2P library, so a link can really join (WebRTC does not run in the test browser), also when
// the address bar holds a room's link and a test reloads the page
const fakeLib = "export function joinRoom() { return { makeAction() { return { send: async () => {}, onMessage() {} }; }, onPeerJoin() {}, onPeerLeave() {}, leave: async () => {}, getSelf: async () => ({ peerId: 'me', userId: 'u' }) }; }";

// the service worker would answer with the real library from its cache, past the stand-in
test.use({ serviceWorkers: "block" });

test.beforeEach(async ({ page }) => {
  await page.route(/vendor\/trystero\.min\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: fakeLib }));
  await page.route(/\.workers\.dev\//, (route) => route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { iceServers: [] } })); // never the real TURN key service
  await seed(page);
  await page.evaluate(installFrameStepper, 1 / 30);
  await page.evaluate(() => {
    window.sent = [];
    Object.assign(NET, { room: { leave() {} }, code: "ABCDE", selfId: "me", joinedAt: -1e9, peerAt: -1e9, host: false });
    NET.send = { hello: (d) => sent.push(["hello", d]), start: (d) => sent.push(["start", d]), pos: () => {}, done: () => {} };
    // a player says hello, as getHello() in net.js would take it
    window.peer = (id, o) => { NET.peers[id] = Object.assign({ id, hello: true, car: 2, name: id, level, cur: null, v: GAME_VERSION }, o);
      // heard from just now, however long a slow machine takes over the test (the game forgets a racer after RACE_STALE)
      Object.defineProperty(NET.peers[id], "seenAt", { get: () => performance.now(), set() {}, enumerable: true, configurable: true });
      ghostMesh(NET.peers[id]); onNetChange();
    };
  });
});
test.afterEach(async ({ page }) => { noErrors(page); });

test("a guest follows the room maker's track, waits for their start, and sees their car beside it on the grid", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna", level: "jamtland" });
    stepLevel(1); // a guest cannot pick another track
    frames(5);
    const g = NET.peers.h.mesh.group;
    return { level, can: canStart(), arrows: $("lNext").disabled, seen: g.visible, apart: Math.hypot(g.position.x - st.x, g.position.z - st.z) };
  });
  expect(r).toEqual({ level: "jamtland", can: false, arrows: true, seen: true, apart: expect.any(Number) });
  // beside and GRID_GAP (4.5 m) behind: about 7.5 m, give or take where the road's samples fall
  expect(r.apart).toBeGreaterThan(7);
  expect(r.apart).toBeLessThan(8);
  await expect(page.locator("#go")).toHaveText("Waiting for Anna to start…");
  await expect(page.locator("#go")).toBeDisabled();
  await expect(page.locator("#hostNote")).toContainText("Anna picks the track and starts the race");
});

test("the grid is two wide: each car stands behind the one two places ahead, on the same side", async ({ page }) => {
  const r = await page.evaluate(() => {
    const at = (n) => { const g = gridSlot(n, 5), p = S[g.i]; return { i: g.i, x: p.x + p.nx * g.side, z: p.z + p.nz * g.side, side: g.side }; };
    const c = [0, 1, 2, 3, 4].map(at);
    const along = (a, b) => (b.x - a.x) * S[a.i].tx + (b.z - a.z) * S[a.i].tz; // how far b is ahead of a
    return {
      sides: c.map((p) => Math.sign(p.side)),
      behind: [along(c[1], c[0]) > 3, along(c[2], c[1]) > 3, along(c[3], c[1]) > 7, along(c[4], c[2]) > 7],
      across: Math.round(Math.hypot(c[0].x - c[1].x, c[0].z - c[1].z)) < 9,
      alone: gridSlot(0, 1).side,
    };
  });
  expect(r).toEqual({ sides: [1, -1, 1, -1, 1], behind: [true, true, true, true], across: true, alone: 0 });
});

test("alone in a room you joined you are a guest; alone in your own room you are the host", async ({ page }) => {
  const tag = () => page.locator("#peers li.me .tag").first();
  await page.evaluate(() => onNetChange());
  await expect(tag()).toHaveText("guest");
  await page.evaluate(() => { NET.host = true; onNetChange(); });
  await expect(tag()).toHaveText("host");
});

test("an empty room says how the search goes", async ({ page }) => {
  await page.evaluate(() => { NET.relays = () => ({ a: { readyState: 1 }, b: { readyState: 3 } }); onNetChange(); });
  await expect(page.locator("#netStatus")).toContainText("Connected to 1 of 2 servers");
  await page.evaluate(() => { NET.relays = () => ({ a: { readyState: 3 } }); NET.joinedAt -= 9000; onNetChange(); });
  await expect(page.locator("#netStatus")).toContainText("No connection to the servers");
  await page.evaluate(() => { NET.relays = () => ({ a: { readyState: 1 } }); NET.joinedAt -= 20000; onNetChange(); });
  await expect(page.locator("#netStatus")).toContainText("nobody found yet in room ABCDE");
});

test("the room says each step: searching with the seconds, a player found and connecting, a failed try, someone leaving", async ({ page }) => {
  const st = page.locator("#netStatus");
  // read at once: the room redraws every second, and on a slow machine a second can pass before a check
  const note = await page.evaluate(() => { NET.relays = () => ({ a: { readyState: 1 } }); NET.joinedAt = performance.now() - 7500; return searchNote(); });
  expect(note).toBe("Connected to 1 of 1 servers · looking for players… (7 s)");
  // (the notes stay up for two minutes here, so a slow machine still sees them; the test takes them away itself)
  // Trystero has a connection, the hello has not come yet
  await page.evaluate(() => { NET.peers.x = { id: "x", cur: null }; onNetChange(); });
  await expect(st).toHaveText("Player found, connecting…");
  await page.evaluate(() => { delete NET.peers.x; NET.note = { key: "peerFailed", until: performance.now() + 120000 }; onNetChange(); });
  await expect(st).toContainText("a direct connection failed");
  await expect(st).toContainText("looking for players");
  await page.evaluate(() => { NET.note = { key: "peerLeft", name: "Bo", until: performance.now() + 120000 }; peer("h", { name: "Anna" }); });
  await expect(st).toHaveText("Bo left the room");
  await page.evaluate(() => { NET.note.until = 0; onNetChange(); });
  await expect(st).toHaveText("");
  await page.evaluate(() => { setLang("sv"); onNetChange(); NET.note = { key: "peerLeft", name: "Bo", until: performance.now() + 120000 }; onNetChange(); });
  await expect(st).toHaveText("Bo lämnade rummet");
  // alone again: the search's seconds start afresh
  const again = await page.evaluate(() => { setLang("en"); NET.note = null; delete NET.peers.h; NET.aloneAt = performance.now() - 2500; return searchNote(); });
  expect(again).toBe("Connected to 1 of 1 servers · looking for players… (2 s)");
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
  await inMenu(page); // the link is read when the game has started
  expect(await page.evaluate(() => [roomHost("AAAAA"), roomHost("BBBBB")])).toEqual([true, false]);
});

test("the room lists everyone: racers numbered in grid order, with who is host, guest or spectator", async ({ page }) => {
  await page.evaluate(() => {
    NET.host = true; $("name").value = "Me";
    peer("b", { name: "Bo" });
    peer("c", { name: "Cy", role: "watch" });
    peer("a", { name: "Al" });
  });
  const rows = page.locator("#peers li");
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toHaveText(/^1Al GUEST · /i);
  await expect(rows.nth(1)).toHaveText(/^2Bo GUEST · /i);
  await expect(rows.nth(2)).toHaveText(/^3Me \(you\) HOST · /i);
  await expect(rows.nth(3)).toHaveText(/^👀Cy SPECTATOR$/i);
  await expect(page.locator("#phases li.on")).toHaveText("Room open");
  // only the racers stand on the grid and get a place in the start
  const order = await page.evaluate(() => { startRace(true); return sent.find(([k]) => k === "start")[1].order; });
  expect(order).toEqual(["a", "b", "me"]);
});

test("after joining you choose to race or to watch; a spectator watches the race the host starts and sees the result", async ({ page }) => {
  await page.evaluate(() => peer("h", { host: true, name: "Anna" }));
  await expect(page.locator("#asRacer")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#asWatcher").click();
  const r = await page.evaluate(() => {
    const hello = sent.filter(([k]) => k === "hello").pop()[1];
    const grid = lobbyOrder();
    remoteStart("jamtland", ["h"], "1:h");
    frames(2);
    const watching = [mode, NET.watch, level, me.group.visible, document.body.classList.contains("watching")];
    // Anna drives, then finishes; her result arrives (as getDone() would store it)
    const s = S[40];
    NET.peers.h.racing = "1:h";
    NET.peers.h.cur = { x: s.x, z: s.z, h: 0, v: 20, s: 0, l: 2, i: 40, f: false, r: "1:h", lv: "jamtland", t: performance.now() };
    frames(3);
    const bar = $("watchBar").textContent;
    NET.peers.h.racing = ""; NET.peers.h.cur.f = true;
    NET.results.h = { name: "Anna", total: 95.5, best: 30.1 };
    frames(50, 0.1);
    return { role: hello.role, grid, watching, bar, after: mode };
  });
  expect(r.role).toBe("watch");
  expect(r.grid).toEqual(["h"]); // Anna on the grid, the spectator not
  expect(r.watching).toEqual(["watch", "1:h", "jamtland", false, true]);
  expect(r.bar).toContain("Watching Anna");
  expect(r.after).toBe("result");
  await expect(page.locator("#resultTitle")).toHaveText("Results");
  await expect(page.locator("#resultBody .standings li")).toHaveText([/^1Anna 1:35\.50/]);
  // back in the room: step 3, the result of the last race
  await page.locator("#back").click();
  await expect(page.locator("#phases li.on")).toHaveText("Results");
  await expect(page.locator("#lastRace")).toContainText("Anna");
});

test("a spectator sees the only racer: on the grid in the menu, and in their grid slot during the countdown", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true; setRole("watch");
    peer("g", { name: "Bo" });
    frames(5);
    const g = NET.peers.g.mesh.group, s = S[gridSlot(0, 1).i];
    const menu = { seen: g.visible, at: Math.round(Math.hypot(g.position.x - s.x, g.position.z - s.z)), mine: me.group.visible };
    // the camera circles Bo, not the empty spot where a spectator's own car would stand
    const f = menuFrame(st.x, st.y, st.z, 1), framed = Math.round(Math.hypot(f.x - g.position.x, f.z - g.position.z));
    startRace(true); // the host watches; Bo's first position has not come in yet
    frames(3);
    return { menu, framed, watch: [mode, g.visible] };
  });
  expect(r).toEqual({ menu: { seen: true, at: 0, mine: false }, framed: 0, watch: ["watch", true] });
});

test("joining talks to Trystero 0.27: one id per tab, messages with their sender, and a room left before joining again", async ({ page }) => {
  // the library, as netJoin() imports it, hands over to a stand-in made in the page
  await page.route(/vendor\/trystero\.min\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "export const joinRoom = (...a) => window.__lib.joinRoom(...a); export const getRelaySockets = () => window.__lib.getRelaySockets();" }));
  const r = await page.evaluate(async () => {
    netLeave();
    const log = [], handlers = {}, actions = {};
    let open = 0;
    // a stand-in for Trystero 0.27: joining a room that is still open throws, leave() takes a moment
    const lib = {
      getRelaySockets: () => ({}),
      joinRoom(cfg, id) {
        if (open) throw new Error("already joined");
        open++; log.push(["join", cfg.identity, id]);
        return {
          makeAction: (name) => (actions[name] = { sent: [], send(d, o) { this.sent.push([d, o]); return o ? Promise.reject(new Error("gone")) : Promise.resolve(); }, onMessage(fn) { this.fn = fn; } }),
          onPeerJoin: (fn) => (handlers.join = fn), onPeerLeave: (fn) => (handlers.leave = fn),
          getSelf: async () => ({ peerId: "P" + open, userId: "U" }),
          leave: () => new Promise((res) => setTimeout(() => { open--; log.push(["left"]); res(); }, 100)),
        };
      },
    };
    window.__lib = lib;
    await netJoin("abcde", true);
    const first = { self: NET.selfId, code: NET.code };
    handlers.join({ peerId: "Q", userId: "V" });
    const hello = actions.hello.sent.pop();
    actions.hello.fn({ name: "Bo", car: 1, level, v: GAME_VERSION }, { peerId: "Q", userId: "V" });
    const peer = NET.peers.Q && [NET.peers.Q.name, NET.peers.Q.hello];
    handlers.leave({ peerId: "Q", userId: "V" });
    const gone = !NET.peers.Q;
    await netJoin("fghij", false); // another room: waits until the first one is closed
    return { log, first, hello: [hello[0].name !== undefined, hello[1]], peer, gone, second: NET.selfId };
  });
  expect(r.first).toEqual({ self: "P1", code: "ABCDE" });
  expect(r.hello).toEqual([true, { target: "Q" }]); // a newcomer gets your hello
  expect(r.peer).toEqual(["Bo", true]);
  expect(r.gone).toBe(true);
  expect(r.log).toEqual([["join", "none", expect.stringMatching(/-ABCDE$/)], ["left"], ["join", "none", expect.stringMatching(/-FGHIJ$/)]]);
  expect(r.second).toBe("P1");
});

test("a host who watches still starts the race, for the racers only; with no racers there is nothing to start", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true; setRole("watch");
    const empty = [canStart(), $("go").textContent];
    peer("g", { name: "Bo" });
    startRace(true);
    const start = sent.find(([k]) => k === "start")[1];
    return { empty, order: start.order, mode, watch: NET.watch === start.id, race: NET.race };
  });
  expect(r.empty).toEqual([false, "Nobody is racing yet"]);
  expect(r).toMatchObject({ order: ["g"], mode: "watch", watch: true, race: "" });
});

test("the result shows every racer's position and who is still driving, and fills in as the others finish", async ({ page }) => {
  await page.evaluate(() => {
    NET.host = true;
    peer("a", { name: "Al" }); peer("b", { name: "Bo" });
    startRace(true);
    st.laps = [40, 41, 39];
    NET.results.a = { name: "Al", total: 110, best: 36 };
    finish();
  });
  const rows = page.locator("#resultBody .standings li");
  await expect(page.locator("#resultTitle")).toHaveText("Finish!");
  await expect(rows).toHaveText([/^1Al 1:50\.00/, /^2.*\(you\) 2:00\.00/, /^3Bo still racing · lap 1 \/ 3$/]);
  // Bo drives on: his lap shows (the screen is drawn again every second)
  await page.evaluate(() => { const s = S[40]; NET.peers.b.cur = { x: s.x, z: s.z, h: 0, v: 20, s: 0, l: 3, i: 40, f: false, r: NET.res, lv: level, t: performance.now() }; });
  await expect(rows.nth(2)).toHaveText(/lap 3 \/ 3/);
  // and finishes first of all: the list is sorted again
  await page.evaluate(() => { NET.results.b = { name: "Bo", total: 100, best: 33 }; onNetChange(); });
  await expect(rows).toHaveText([/^1Bo 1:40\.00/, /^2Al 1:50\.00/, /^3.*\(you\) 2:00\.00/]);
});

test("a spectator still watching the last race moves on to a newer start, and ignores an old or repeated one", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); setRole("watch");
    remoteStart("smaland", ["h"], "1:h");
    const first = [mode, NET.watch];
    remoteStart("jamtland", ["h"], "2:h");        // the host started again before the watch of race 1 ended
    const next = [mode, NET.watch, NET.res, level];
    remoteStart("smaland", ["h"], "1:h");         // a late copy of the old start
    remoteStart("jamtland", ["h"], "2:h");        // the same start again
    return { first, next, after: [NET.watch, level] };
  });
  expect(r.first).toEqual(["watch", "1:h"]);
  expect(r.next).toEqual(["watch", "2:h", "2:h", "jamtland"]);
  expect(r.after).toEqual(["2:h", "jamtland"]);
});

test("watching the race you just finished, or watching it again, keeps the results that came in", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true;
    peer("a", { name: "Al" }); peer("b", { name: "Bo" });
    startRace(true);
    const id = NET.race;
    st.laps = [40, 41, 39]; NET.results.a = { name: "Al", total: 110, best: 36 };
    finish(); toMenu();
    NET.peers.b.racing = id;
    startWatch();                                 // Bo is still on the track: watch him
    const watching = [mode, NET.watch === id, resultRows().map((x) => x.total), NET.order.join()];
    stopWatch(); startWatch();                    // and once more
    return { watching, again: resultRows().map((x) => x.total) };
  });
  expect(r.watching).toEqual(["watch", true, [110, 120], "a,b,me"]);
  expect(r.again).toEqual([110, 120]);
});

test("who finished can watch the others from the result, and comes back to it", async ({ page }) => {
  const drive = () => page.evaluate(() => {
    const s = S[200], b = NET.peers.b; b.racing = NET.top;
    b.cur = { x: s.x, z: s.z, h: 0, v: 0, s: 0, l: 2, i: 200, f: false, r: NET.top, lv: level, t: performance.now() };
  });
  await page.evaluate(() => { NET.host = true; NET.send.pos = (d) => { window.lastPos = d; }; peer("b", { name: "Bo" }); startRace(true); });
  await drive();
  await page.evaluate(() => { run(300); st.laps = [40, 41, 39]; finish(); });
  await expect(page.locator("#resultWatch")).toBeVisible();
  await page.locator("#resultWatch").click();
  await drive();
  const r = await page.evaluate(() => {
    frames(3); window.lastPos = null; const t0 = raceSec(); run(30);
    return { mode, bar: $("watchBar").textContent, mine: me.group.visible, clock: raceSec() - t0, sent: lastPos && lastPos.f, role: NET.role };
  });
  // Bo is followed, while your own car still stands at the finish for everyone and the race clock runs on
  expect(r).toEqual({ mode: "watch", bar: expect.stringContaining("Watching Bo"), mine: true, clock: expect.closeTo(0.5, 3), sent: true, role: "race" });
  await page.locator("#watchBack").click();
  await expect(page.locator("#resultTitle")).toHaveText("Finish!");
  await expect(page.locator("#resultBody")).toContainText("Bo");
  // again, until Bo is in too: then your own result comes back by itself, with nobody left to watch
  await drive(); await page.evaluate(() => showResult());
  await page.locator("#resultWatch").click();
  const end = await page.evaluate(() => {
    NET.peers.b.racing = ""; NET.peers.b.cur.f = true; NET.results.b = { name: "Bo", total: 130, best: 42 };
    frames(50, 0.1);
    return [mode, resultRows().map((x) => x.total), document.body.classList.contains("watching"), $("resultWatch").hidden];
  });
  expect(end).toEqual(["result", [120, 130], false, true]);
});

test("who watches after finishing still gets into the next race", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); remoteStart(level, ["h", "me"], "1:h");
    NET.peers.h.racing = "1:h"; run(300); st.laps = [40, 41, 39]; finish(); startWatch();
    const was = mode; NET.peers.h.racing = "";
    remoteStart(level, ["h", "me"], "2:h");
    return [was, mode, NET.race, NET.watch, document.body.classList.contains("watching")];
  });
  expect(r).toEqual(["watch", "race", "2:h", "", false]);
});

test("a spectator with the settings open when the race starts watches it once back in the menu, with its results", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); setRole("watch");
    openSettings("choose");
    remoteStart("jamtland", ["h"], "1:h");
    const during = [mode, NET.watch];
    NET.results.h = { name: "Anna", total: 95.5, best: 30.1 }; // her finish arrives meanwhile (getDone() takes it: NET.res)
    const res = NET.res;
    closeSettings(); onNetChange();
    return { during, res, after: [mode, NET.watch, level, resultRows().length] };
  });
  expect(r.during).toEqual(["settings", ""]);
  expect(r.res).toBe("1:h");
  expect(r.after).toEqual(["watch", "1:h", "jamtland", 1]);
});

test("a host on their own can start right away; Join without a code asks for one", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.host = true; onNetChange();
    const can = [canStart(), $("go").textContent];
    startRace(true);
    return { can, mode, order: NET.order };
  });
  expect(r).toEqual({ can: [true, "Start"], mode: "race", order: ["me"] });
  await page.evaluate(() => { toMenu(); NET.room = null; NET.code = ""; onNetChange(); });
  await page.locator("#togetherBtn").click();
  await page.locator("#join").click();
  await expect(page.locator("#netStatus")).toHaveText("Enter the host's room code.");
  expect(await page.evaluate(() => NET.code)).toBe("");
});

test("the invitation link carries the room, the host's track and the game's version", async ({ page }) => {
  const r = await page.evaluate(() => { NET.host = true; setLevel("dalarna"); return [roomLink(), location.search]; });
  expect(r[0]).toMatch(/\?room=ABCDE&level=dalarna&v=\d+$/);
  expect(r[1]).toMatch(/^\?room=ABCDE&level=dalarna&v=\d+$/);
});

test("a player on another version shows up with a warning in the room", async ({ page }) => {
  await page.evaluate(() => peer("x", { name: "Old", v: GAME_VERSION - 1 }));
  await expect(page.locator("#versionNote")).toContainText("Old plays another version than you");
  await expect(page.locator("#peers li", { hasText: "Old" }).locator(".tag.warn")).toHaveText(/version \d+/);
});


test("opening a link on the same version loads the host's track and joins as a guest", async ({ page }) => {
  const v = await page.evaluate(() => GAME_VERSION);
  await page.goto(`/?lang=en&room=QWERT&level=abisko&v=${v}`);
  await inMenu(page); // the link is read when the game has started
  await expect.poll(() => page.evaluate(() => netOn() && [NET.code, NET.host, level])).toEqual(["QWERT", false, "abisko"]);
  await expect(page.locator("#versionBox")).toBeHidden();
});

test("opening a link from another version tells you so instead of joining", async ({ page }) => {
  const v = await page.evaluate(() => GAME_VERSION);
  await page.goto(`/?lang=en&room=QWERT&level=abisko&v=${v + 1}`);
  await inMenu(page); // the link is read when the game has started
  await expect(page.locator("#versionMsg")).toHaveText(`This room plays version ${v + 1}; you have version ${v}. Update the game to join.`);
  await expect(page.locator("#reload")).toBeVisible();
  expect(await page.evaluate(() => [NET.code, level])).toEqual(["", "smaland"]);
  await page.goto(`/?lang=en&room=QWERT&v=${v - 1}`);
  await inMenu(page); // the link is read when the game has started
  await expect(page.locator("#versionMsg")).toContainText("Ask the host to reload the page");
  await expect(page.locator("#reload")).toBeHidden();
});

test("a guest's invitation link carries the host's track, also while the guest's own track lags behind", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna", level: "abisko" });
    mode = "result";                               // still on the result of the last race: no track change yet
    NET.peers.h.level = "dalarna"; onNetChange();
    return [level, roomLink().split("?")[1], location.search.slice(1)];
  });
  expect(r[0]).not.toBe("dalarna");
  expect(r[1]).toMatch(/^room=ABCDE&level=dalarna&v=\d+$/);
  expect(r[2]).toBe(r[1]);
});

test("the version message follows a change of language", async ({ page }) => {
  const v = await page.evaluate(() => GAME_VERSION);
  await page.goto(`/?lang=en&room=QWERT&v=${v + 1}`);
  await inMenu(page); // the link is read when the game has started
  await expect(page.locator("#versionMsg")).toContainText("Update the game to join");
  await page.locator('#langs button[data-lang="nl"]').click();
  await expect(page.locator("#versionMsg")).toContainText("Werk het spel bij om mee te doen");
});

test("the room still works on a page from the release before, without this release's new elements", async ({ page }) => {
  await page.evaluate(() => {
    for (const id of ["versionBox", "versionMsg", "reload", "versionNote"]) document.getElementById(id)?.remove();
    peer("x", { name: "Old", v: GAME_VERSION - 1 });
    onNetChange(); hideMismatch(); versionMismatch(GAME_VERSION + 1); onLangChange();
  });
  // noErrors() after the test: nothing threw
});

test("who joins while a race is on watches it, and races again once it is over", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.fresh = true; NET.role = "race";
    peer("h", { host: true, name: "Anna", racing: "1:h", cur: { r: "1:h", l: 1, i: 50, f: false, lv: level, x: S[50].x, z: S[50].z, h: 0, v: 0, y: 0 } });
    const during = { role: NET.role, mode, late: NET.late, racer: $("asRacer").disabled };
    setRole("race"); // pressing Race while that race is on does nothing
    const still = NET.role;
    NET.peers.h.racing = ""; NET.peers.h.cur.f = true; stopWatch(); onNetChange();
    return { during, still, after: { role: NET.role, late: NET.late, racer: $("asRacer").disabled } };
  });
  expect(r).toEqual({ during: { role: "watch", mode: "watch", late: true, racer: true }, still: "watch", after: { role: "race", late: false, racer: false } });
});

test("someone already in the room is not made a spectator by a race, and Watch chosen yourself stays", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); // the first hello: no race on
    NET.peers.h.racing = "1:h"; onNetChange();
    const kept = NET.role;
    $("asWatcher").click(); NET.peers.h.racing = ""; onNetChange();
    return [kept, NET.role];
  });
  expect(r).toEqual(["race", "watch"]);
});

test("in a room, the pause card leaves the room instead of going to the menu", async ({ page }) => {
  await page.evaluate(() => { NET.host = true; startRace(true); });
  await page.evaluate(() => { run(240); pause(); });
  await expect(page.locator("#quit")).toHaveText("Leave room");
  await expect(page.locator("#pauseNote")).toContainText("Another car or track? Then leave the room.");
  await page.locator("#quit").click();
  expect(await page.evaluate(() => [netOn(), mode])).toEqual([false, "menu"]);
  expect(await page.evaluate(() => [$("mpOff").hidden, $("mpOn").hidden])).toEqual([false, true]);
});

test("while you still drive, someone finishing shows up in view, and you drive on", async ({ page }) => {
  await page.evaluate(() => { NET.host = true; peer("b", { name: "Bo" }); NET.peerAt = -1e9; startRace(true); });
  await page.evaluate(() => { run(240); NET.results.b = { name: "Bo", total: 95.5, best: 30.1 }; onPeerDone("b"); });
  await expect(page.locator("#toast")).toHaveText("🏁 Bo finished: place 1 · 1:35.50");
  expect(await page.evaluate(() => { run(60, () => { input.gas = 1; }); return [mode, st.running, st.vf > 0]; })).toEqual(["race", true, true]);
  await expect(page.locator("#toast")).toBeHidden({ timeout: 20000 }); // after 4 s; CI runs the game slowly
});

test("what you knock over falls for the others too: the same post, the same way; other races and odd messages are ignored", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.send.knock = (d) => sent.push(["knock", d]);
    NET.race = "3:me"; mode = "race";
    const all = obstacles.filter((o) => o.kind === "pole"), P = all[20], i = obstacles.indexOf(P);
    place(100); const f = [Math.sin(st.h), Math.cos(st.h)];
    st.x = P.x - f[0] * 12; st.z = P.z - f[1] * 12; st.vx = f[0] * 20; st.vz = f[1] * 20;
    run(60);
    const msg = (sent.find((m) => m[0] === "knock") || [])[1];
    const mine = { x: P.x, z: P.z };
    run(200); const end = { x: P.x, z: P.z };
    // the other player: the same post, from the message alone
    resetDebris();
    const odd = [
      onKnock(Object.assign({}, msg, { r: "2:me" })),          // another race
      onKnock(Object.assign({}, msg, { lv: "abisko" })),       // another track
      onKnock(Object.assign({}, msg, { vx: NaN })),             // not a number
      onKnock(Object.assign({}, msg, { i: 1e6 })),              // no such thing
      onKnock(Object.assign({}, msg, { x: msg.x + 5 })),        // nothing standing there
      onKnock(Object.assign({}, msg, { i: obstacles.findIndex((o) => o.kind === "tree") }))
    ];
    st.x = st.z = 1e5; // our own car far away, out of it
    const took = onKnock(msg), again = onKnock(msg);
    // paused, the shared race goes on and your rolling car can still knock something over: that is shared too
    mode = "pause"; sent.length = 0;
    const Q = all[40]; st.x = Q.x - f[0] * 2; st.z = Q.z - f[1] * 2; st.vx = f[0] * 15; st.vz = f[1] * 15;
    run(30); const paused = sent.some((m) => m[0] === "knock" && m[1].i === obstacles.indexOf(Q));
    mode = "race";
    run(260);
    return { msg: !!msg, i: msg && msg.i === i, odd, took, again, paused, same: Math.hypot(P.x - end.x, P.z - end.z) };
  });
  expect(r.msg).toBe(true);
  expect(r.i).toBe(true);
  expect(r.odd).toEqual([false, false, false, false, false, false]);
  expect(r.took).toBe(true);
  expect(r.again).toBe(false); // it lies there already
  expect(r.paused).toBe(true);
  expect(r.same).toBeLessThan(0.05); // it lands where it landed on the racer's screen
});

test("a spectator following a car through a tunnel watches from low behind it, under the roof", async ({ page }) => {
  const r = await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); setRole("watch");
    remoteStart("hogakusten", ["h"], "1:h");
    const [a, b] = T.tunnels[0], i = Math.round((a + b) / 2 * M), s = S[i];
    const p = NET.peers.h;
    p.racing = "1:h";
    p.cur = { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz), v: 0, s: 0, l: 1, i, f: false, r: "1:h", lv: "hogakusten", t: performance.now() };
    frames(90, 1 / 30, () => { p.cur.t = performance.now(); }); // the stationary racer keeps sending positions
    const c = camera.position, k = nearest(c.x, c.z, i, 40), cs = S[k];
    const behind = (s.x - c.x) * s.tx + (s.z - c.z) * s.tz;
    return { mode, inside: tunnelK[k], up: c.y - cs.y, side: Math.abs((c.x - cs.x) * cs.nx + (c.z - cs.z) * cs.nz), behind };
  });
  expect(r.mode).toBe("watch");
  expect(r.inside).toBe(1);
  expect(r.up).toBeLessThan(6);    // under the vaulted roof (7.6 m)
  expect(r.side).toBeLessThan(5.5); // between the walls (7 m)
  expect(r.behind).toBeGreaterThan(5);
});

test("a spectator can let the camera loose: fly, turn, rise, stay over the ground, and follow again", async ({ page }) => {
  await page.evaluate(() => {
    peer("h", { host: true, name: "Anna" }); setRole("watch");
    remoteStart("jamtland", ["h"], "1:h");
    const s = S[40];
    NET.peers.h.racing = "1:h";
    NET.peers.h.cur = { x: s.x, z: s.z, h: 0, v: 20, s: 0, l: 1, i: 40, f: false, r: "1:h", lv: "jamtland", t: performance.now() };
    frames(3);
  });
  await expect(page.locator("#freeCam")).toBeVisible();
  await expect(page.locator("#freeCam")).toHaveText("🎥 Free camera");
  await page.locator("#freeCam").click();
  await expect(page.locator("#freeCam")).toHaveText("👀 Follow");
  await expect(page.locator("#freeCam")).toHaveAttribute("aria-pressed", "true");
  const r = await page.evaluate(() => {
    const fresh = () => { NET.peers.h.cur.t = performance.now(); };
    const at = () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
    const start = at(), yaw0 = freeCam.yaw;
    freeCam.pitch = 0; // level flight
    // fly forward for a second: along the way it looks
    input.gas = 1; frames(30, 1 / 30, fresh); input.gas = 0;
    const flown = at(), dir = [Math.sin(yaw0), Math.cos(yaw0)];
    const ahead = (flown.x - start.x) * dir[0] + (flown.z - start.z) * dir[1];
    // turn left, then rise with E
    input.steer = 1; frames(15, 1 / 30, fresh); input.steer = 0;
    const turned = freeCam.yaw - yaw0;
    const y0 = camera.position.y; keys.rise = true; frames(15, 1 / 30, fresh); keys.rise = false;
    const rose = camera.position.y - y0;
    // dive into the ground: it stays above it
    freeCam.pitch = -1.35; input.gas = 1; frames(300, 1 / 30, fresh); input.gas = 0;
    const over = camera.position.y - groundY(camera.position.x, camera.position.z);
    // ← → turn the free camera instead of picking another car; C goes back to following
    const w0 = watchI; uiAction("left", "keys"); const kept = watchI === w0;
    uiAction("camera", "keys");
    return { ahead, turned, rose, over, kept, free: !!freeCam, cls: document.body.classList.contains("freecam") };
  });
  expect(r.ahead).toBeGreaterThan(15);
  expect(r.turned).toBeGreaterThan(0.5);
  expect(r.rose).toBeGreaterThan(3);
  expect(r.over).toBeGreaterThanOrEqual(1.4);
  expect(r.kept).toBe(true);
  expect(r.free).toBe(false);
  expect(r.cls).toBe(false);
  await expect(page.locator("#freeCam")).toHaveText("🎥 Free camera");
  // flying again, then the race ends: the free camera ends with it
  const after = await page.evaluate(() => {
    toggleFreeCam(true);
    NET.peers.h.racing = ""; NET.peers.h.cur.f = true;
    NET.results.h = { name: "Anna", total: 95.5, best: 30.1 };
    frames(50, 0.1);
    return [mode, !!freeCam, document.body.classList.contains("freecam")];
  });
  expect(after).toEqual(["result", false, false]);
});

test("who missed the start gets in once the connection is back, with the clock already running, and only once", async ({ page }) => {
  const r = await page.evaluate(() => {
    const id = "3:h", grid = ["h", "me"];
    peer("h", { host: true, name: "Anna", level: "jamtland" });
    NET.top = id;                                  // her hello or position told which race is on
    missedStart("jamtland", ["h", "x"], id, 6);    // not on the grid: not halfway into a race
    const notMine = mode;
    missedStart("jamtland", grid, id, 6);
    const inn = [mode, NET.race, level, st.running, countdown, Math.round((now - st.lapStart) * 100) / 100];
    const hello = myHello();
    toMenu();
    missedStart("jamtland", grid, id, 9);          // left it: not pulled back
    const left = mode;
    NET.top = "4:h";
    missedStart("jamtland", grid, "4:h", 1);       // just missed: the countdown goes on where the others are
    return { notMine, inn, hello: [hello.grid, Math.round(hello.ago)], left, early: [mode, st.running, Math.round(countdown * 100) / 100] };
  });
  expect(r.notMine).toBe("menu");
  // the race started 6 s ago, 2.99 of them countdown
  expect(r.inn).toEqual(["race", "3:h", "jamtland", true, 0, 3.01]);
  expect(r.hello).toEqual([["h", "me"], 6]);
  expect(r.left).toBe("menu");
  expect(r.early).toEqual(["race", false, 2.99]);
});

test("a player far behind skips positions until their line is free; the others get every one", async ({ page }) => {
  const r = await page.evaluate(() => {
    const pcs = { slow: {}, fast: {} }, ch = { bufferedAmount: 9000 }, got = [];
    CHANNEL.set(pcs.slow, ch); CHANNEL.set(pcs.fast, { bufferedAmount: 0 });
    NET.room.getPeers = () => ({ slow: { connection: pcs.slow }, fast: { connection: pcs.fast } });
    NET.send.pos = (d, to) => got.push([d.n, to || "all"]);
    sendPos({ n: 1 }); ch.bufferedAmount = 0; sendPos({ n: 2 });
    return got;
  });
  expect(r).toEqual([[1, "fast"], [2, "all"]]);
});

test("joining asks the key service for TURN servers, takes only real ones, goes on without them, and sends a finish again", async ({ page }) => {
  const turn = { urls: ["turns:turn.example.org:443?transport=tcp"], username: "u", credential: "p" };
  await page.route("https://keys.test/**", (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === "/down") return route.abort();
    return route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: p === "/odd" ? { iceServers: [{ urls: "turn:x y", username: "u", credential: "p" }, { urls: "stun:a.b:1" }, 5, null] } : { iceServers: [turn, { urls: "turn:no.key:3478" }] } });
  });
  const r = await page.evaluate(async () => {
    const none = [await turnServers(), await turnServers({ turn: "https://keys.test/odd" }), await turnServers({ turn: "https://keys.test/down" })];
    const keys = await turnServers({ turn: "https://keys.test/ok" });
    let cfg; const h = {}, sent = [];
    const lib = { joinRoom(c) { cfg = c; return { makeAction: (n) => ({ send: async (d, o) => { sent.push([n, d, o]); }, onMessage() {} }), onPeerJoin: (f) => (h.join = f), onPeerLeave() {} }; } };
    openRoom(lib, "ABCDE", keys);
    NET.res = "1:h"; NET.mine = { total: 99, best: 30 };
    h.join({ peerId: "Q" });
    return { none, keys, turn: cfg.turnConfig, wrapped: cfg.rtcPolyfill === PeerConnection, done: sent.find(([n]) => n === "done") };
  });
  page.errors = page.errors.filter((e) => !/ERR_FAILED/.test(e)); // the service that is down, on purpose
  expect(r.none).toEqual([[], [], []]);
  expect(r.keys).toEqual([turn]);
  expect(r.turn).toEqual([turn]);
  expect(r.wrapped).toBe(true);
  expect(r.done).toEqual(["done", { total: 99, best: 30, r: "1:h" }, { target: "Q" }]);
});

test("under Connection every change says whether it was saved, also when you come back or the browser refuses", async ({ page }) => {
  await page.evaluate(() => { NET.room = null; NET.code = ""; onNetChange(); openTogether(); });
  const summary = page.locator("#netOpts > summary"), note = page.locator("#turnNote");
  await summary.click();
  await expect(page.locator("#wayNote")).toBeEmpty(); // nothing changed yet
  await page.locator('[data-way="turn"]').click();
  await expect(page.locator("#wayNote")).toHaveText("✓ Saved on this device");
  await page.locator("#netMore summary").click();
  await page.locator('#pickTurn [data-own="true"]').click();
  await page.locator("#ownTurn").pressSequentially("https://turn.example.org/");
  await expect(note).toHaveText("Not saved yet: press Save");
  expect(await page.evaluate(() => netOpts().turn)).toBe("");
  await page.locator("#turnSave").click();
  await expect(note).toContainText("✓ Saved");
  expect(await page.evaluate(() => netOpts().turn)).toBe("https://turn.example.org/");
  // pasted: kept at once, also without https:// or with a line end; a wrong one says so at once
  const paste = async (text) => { await page.locator("#ownTurn").fill(""); await page.keyboard.insertText(text); };
  await paste("pasted.example.org\n");
  await expect(note).toContainText("✓ Saved");
  await expect(page.locator("#ownTurn")).toHaveValue("https://pasted.example.org/");
  expect(await page.evaluate(() => netOpts().turn)).toBe("https://pasted.example.org/");
  await page.evaluate(() => { const i = document.getElementById("ownTurn"); i.value = "no address"; i.dispatchEvent(new InputEvent("input", { inputType: "insertFromPaste" })); });
  await expect(note).toContainText("not saved: no address");
  expect(await page.evaluate(() => netOpts().turn)).toBe("https://pasted.example.org/");
  await paste("https://turn.example.org/");
  // closed and opened again: still there, and it says so
  await summary.click(); await summary.click();
  await expect(page.locator("#ownTurn")).toHaveValue("https://turn.example.org/");
  await expect(note).toHaveText("✓ Saved on this device");
  // a browser that stores nothing: never called saved
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("no"); }; });
  await page.locator("#ownTurn").fill("https://other.example.org/");
  await page.locator("#turnSave").click();
  await expect(note).toContainText("Cannot save");
  await expect(note).toHaveClass(/bad/);
  await page.locator('[data-way="auto"]').click();
  await expect(page.locator("#wayNote")).toContainText("Cannot save");
});

test("under Connection you choose how you connect, your own TURN server and your own relays; the next room uses them", async ({ page }) => {
  await page.evaluate(() => { NET.room = null; NET.code = ""; onNetChange(); openTogether(); });
  await expect(page.locator("#netNow")).toHaveText("Automatic"); // also while it is closed
  await page.locator("#netOpts > summary").click();
  // only what belongs to the choice shows; every way says what it does
  const seen = async () => { const r = []; for (const id of ["pickTurn", "ownTurn", "turnUser", "pickRelays", "ownRelays", "netReset"]) if (await page.locator("#" + id).isVisible()) r.push(id); return r; };
  const own = (id, v = true) => page.locator(`#${id} [data-own="${v}"]`).click();
  expect(await seen()).toEqual([]);
  await expect(page.locator('[data-way="auto"]')).toContainText("recommended");
  await expect(page.locator("#netWay span")).toHaveCount(3);
  await page.locator("#netMore summary").click();
  expect(await seen()).toEqual(["pickTurn", "pickRelays"]);
  await page.locator('[data-way="direct"]').click();
  expect(await seen()).toEqual(["pickRelays", "netReset"]); // direct has no server
  await page.locator('[data-way="turn"]').click();
  await expect(page.locator('[data-way="turn"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#netNow")).toHaveText("Always through a server");
  // Only through TURN, and there is no TURN server: say so instead of searching in vain
  await page.evaluate(() => netJoin("ABCDE", true));
  await expect(page.locator("#netStatus")).toContainText("No server available");
  await own("pickTurn");
  expect(await seen()).toEqual(["pickTurn", "ownTurn", "pickRelays", "netReset"]);
  await expect(page.locator("#turnNote")).toContainText("No address yet");
  await page.locator("#ownTurn").fill("nonsense");
  await page.locator("#ownTurn").blur();
  await expect(page.locator("#turnNote")).toContainText("not saved: nonsense");
  await page.locator("#ownTurn").fill("turns:turn.example.org:443?transport=tcp");
  await page.locator("#ownTurn").blur();
  await expect(page.locator("#turnNote")).toContainText("Saved");
  await expect(page.locator("#netNow")).toHaveText("Always through a server · your own server");
  await page.locator("#turnUser").fill("me");
  await page.locator("#turnPass").fill('p"<b>');
  await page.locator("#turnPass").blur();
  // the game's server and back again: your address is still there
  await own("pickTurn", false);
  expect(await page.evaluate(() => netOpts().turn)).toBe("");
  await own("pickTurn");
  await expect(page.locator("#ownTurn")).toHaveValue("turns:turn.example.org:443?transport=tcp");
  await own("pickRelays");
  await expect(page.locator("#ownRelays")).toHaveValue(/wss:\/\/relay\.primal\.net/);
  await page.locator("#ownRelays").fill("relay.example.org\nhttp://no.example\nwss://two.example.org/path");
  await page.locator("#ownRelays").blur();
  await expect(page.locator("#relayNote")).toContainText("http://no.example");
  const join = () => page.evaluate(async () => {
    let cfg; const room = { makeAction: () => ({ send: async () => {}, onMessage() {} }), onPeerJoin() {}, onPeerLeave() {} };
    openRoom({ joinRoom(c) { cfg = c; return room; } }, "ABCDE", await turnServers());
    return { urls: cfg.relayConfig.urls, rtc: cfg.rtcConfig, turn: cfg.turnConfig };
  });
  expect(await join()).toEqual({
    urls: ["wss://relay.example.org", "wss://two.example.org/path"], rtc: { iceTransportPolicy: "relay" },
    turn: [{ urls: ["turns:turn.example.org:443?transport=tcp"], username: "me", credential: 'p"<b>' }]
  });
  // kept, also in another language; direct leaves TURN out
  await page.evaluate(() => setLang("sv"));
  await expect(page.locator("#turnPass")).toHaveValue('p"<b>');
  await expect(page.locator("#netNow")).toHaveText("Alltid via en server · egen server · egna reläer");
  await page.locator('[data-way="direct"]').click();
  expect(await join()).toMatchObject({ rtc: {}, turn: [] });
  await expect(page.locator("#netNow")).toHaveText("Direkt · egna reläer");
  await expect(page.locator("#ownRelays")).toBeVisible(); // changed, so not hidden
  await page.locator("#netReset").click();
  expect(await seen()).toEqual([]);
  await expect(page.locator("#netNow")).toHaveText("Automatiskt");
  const back = await join();
  expect(back).toMatchObject({ rtc: {}, turn: [] });
  expect(back.urls).toEqual(await page.evaluate(() => RELAYS));
});

test("a join keeps the connection you chose when you pressed it, also when you change it meanwhile", async ({ page }) => {
  await page.route(/vendor\/trystero\.min\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "export const joinRoom = (...a) => window.__lib.joinRoom(...a);" }));
  let answer; const asked = new Promise((res) => { answer = res; });
  await page.route("https://keys.test/", async (route) => { await asked; await route.fulfill({ headers: { "Access-Control-Allow-Origin": "*" }, json: { iceServers: [{ urls: ["turn:t.test:3478"], username: "u", credential: "p" }] } }); });
  await page.evaluate(() => {
    window.__cfg = [];
    window.__lib = { joinRoom(c) { __cfg.push(c); return { makeAction: () => ({ send: async () => {}, onMessage() {} }), onPeerJoin() {}, onPeerLeave() {}, leave: async () => {}, getSelf: async () => ({ peerId: "me" }) }; } };
    saveNetOpts({ way: "turn", turn: "https://keys.test/" });
    window.__join = netJoin("ABCDE", true);
    saveNetOpts({ way: "direct" }); // changed while the keys are still on their way
  });
  answer();
  const first = await page.evaluate(async () => { await __join; return [__cfg[0].turnConfig.length, __cfg[0].rtcConfig.iceTransportPolicy]; });
  expect(first).toEqual([1, "relay"]); // all of it as chosen when joining, not half of each
  const next = await page.evaluate(async () => { await netJoin("FGHIJ", true); return [__cfg[1].turnConfig.length, __cfg[1].rtcConfig.iceTransportPolicy || ""]; });
  expect(next).toEqual([0, ""]); // the new choice counts for the next room
});

test("going back while a room is still being joined calls the join off, and the same code can be tried again", async ({ page }) => {
  await page.route(/vendor\/trystero\.min\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "export const joinRoom = (...a) => window.__lib.joinRoom(...a);" }));
  const r = await page.evaluate(async () => {
    let rooms = 0, left = 0; const ready = [];
    window.__lib = { joinRoom() { rooms++; return { makeAction: () => ({ send: async () => {}, onMessage() {} }), onPeerJoin() {}, onPeerLeave() {}, leave: async () => { left++; }, getSelf: () => new Promise((res) => ready.push(() => res({ peerId: "me" }))) }; } };
    openTogether();
    const early = netJoin("ABCDE", true); closeTogether(); // back before the library is there
    openTogether();
    const one = netJoin("ABCDE", true); // the same code again: only this one goes on
    await early; while (!ready.length) await new Promise((res) => setTimeout(res, 10));
    const opened = rooms;
    window.appBack(); ready[0](); await one; // back while the room makes its keys
    const back = [NET.code, netOn(), menuMode(), canStart(), left];
    openTogether(); const two = netJoin("ABCDE", true); while (ready.length < 2) await new Promise((res) => setTimeout(res, 10)); ready[1](); await two;
    return { opened, back, then: [NET.code, netOn(), rooms] };
  });
  expect(r).toEqual({ opened: 1, back: ["", false, "solo", true, 1], then: ["ABCDE", true, 2] });
});

test("the others see your damage and dirt: dents, lamps, glass, a flat tyre and mud; whole and clean again in the next race", async ({ page }) => {
  const r = await page.evaluate(() => {
    NET.room.getPeers = () => ({ g: {} }); NET.send.pos = (d) => sent.push(["pos", d]); NET.send.wear = (d) => sent.push(["wear", JSON.parse(JSON.stringify(d))]);
    T.wind = [0, 0];
    peer("g", { name: "Bo", car: carI });
    remoteStart(level, ["g", "me"], "1:g");
    // your side: two hard hits (the front, then the left front wheel), and mud
    const hit = (lz, lx, dv) => {
      const f = [Math.sin(st.h), Math.cos(st.h)], s = [f[1], -f[0]];
      damage(dv, 1, { px: st.x + f[0] * lz + s[0] * lx, pz: st.z + f[1] * lz + s[1] * lx, nx: -f[0], nz: -f[1] }, { a: C.len / 2, b: C.wid / 2 });
    };
    hit(C.len / 2, 0.5, 25); run(10);
    hit(C.shape.wf, C.wid / 2, 25); hit(C.len / 2, 0.5, 25); st.dirt = 0.7; run(10);
    const wears = sent.filter((m) => m[0] === "wear").map((m) => m[1]), pos = sent.filter((m) => m[0] === "pos").pop()[1];
    // the other side: the same car, from the messages alone
    const p = NET.peers.g, s = S[40], bent = (car) => car.shell.map((m) => Array.from(m.geometry.attributes.position.array));
    const off = (a, b) => Math.max(...a.map((q, i) => q.reduce((w, v, k) => Math.max(w, Math.abs(v - b[i][k])), 0)));
    const look = (car) => ({ broken: car.body.children.filter((c) => c.material === car.brokenM).length, glass: car.glassM.userData.stage || 0, wheels: car.wheels.map((w) => +w.position.y.toFixed(3)) });
    const whole = bent(p.mesh);
    p.cur = { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz), v: 0, s: 0, l: 1, i: 40, f: false, r: "1:g", lv: level, d: pos.d / 100, t: performance.now() };
    const still = () => { p.cur && (p.cur.t = performance.now()); };
    for (const w of wears) { p.wear = readWear(w); frames(2, 1 / 30, still); } // as they came, one after the other
    const step = { same: off(bent(p.mesh), bent(me)), moved: off(bent(p.mesh), whole), mine: look(me), theirs: look(p.mesh), sag: p.mesh.body.rotation.z, mud: p.mesh.grime[0].material.userData.u.uAmt.value, shown: p.mesh.grime[0].material.visible };
    ghostMesh(p); frames(2, 1 / 30, still); // built again halfway (their hello changed): all of it at once
    const rebuilt = off(bent(p.mesh), bent(me));
    remoteStart(level, ["g", "me"], "2:g"); frames(2);
    const next = { off: off(bent(p.mesh), whole), look: look(p.mesh), sag: p.mesh.body.rotation.z, shown: p.mesh.grime[0].material.visible, wear: NET.wear };
    return { n: wears.length, dents: wears.map((w) => w.d.length), race: wears[0].r, dirt: pos.d, step, rebuilt, next };
  });
  expect(r.dents).toEqual([1, 3]); // the whole list every time, with the next position after a hit
  expect(r.race).toBe("1:g");
  expect(r.dirt).toBeGreaterThanOrEqual(70);
  expect(r.step.moved).toBeGreaterThan(0.1);
  expect(r.step.same).toBeLessThan(0.005); // bent as on your own screen
  expect(r.step.theirs).toEqual(r.step.mine);
  expect(r.step.theirs.broken).toBeGreaterThan(0);
  expect(r.step.theirs.glass).toBeGreaterThan(0);
  expect(r.step.sag).toBeLessThan(0); // down on the flat tyre, front left
  expect(r.step.mud).toBeCloseTo(r.dirt / 100, 5);
  expect(r.step.shown).toBe(true);
  expect(r.rebuilt).toBeLessThan(0.005);
  expect(r.next).toMatchObject({ sag: 0, shown: false, wear: null });
  expect(r.next.off).toBeLessThan(1e-6);
  expect(r.next.look.broken + r.next.look.glass).toBe(0);
});

test("damage and dirt over the wire: everyone gets the latest once, a newcomer and a slow line too; the lightest dent goes first; odd messages are ignored; a finished car keeps its mud", async ({ page }) => {
  await page.route(/vendor\/trystero\.min\.js/, (route) => route.fulfill({ contentType: "text/javascript", body: "export const joinRoom = (...a) => window.__lib.joinRoom(...a);" }));
  const r = await page.evaluate(async () => {
    netLeave();
    const on = {}, act = {}, here = {};
    window.__lib = { joinRoom: () => ({
      makeAction: (name) => (act[name] = { sent: [], async send(d, o) { this.sent.push([d, o]); }, onMessage(fn) { this.fn = fn; } }),
      onPeerJoin: (fn) => (on.join = fn), onPeerLeave() {}, leave: async () => {}, getPeers: () => here, getSelf: async () => ({ peerId: "me", userId: "u" })
    }) };
    await netJoin("abcde", true);
    on.join({ peerId: "Q", userId: "V" });
    const whole = act.wear.sent.length; // nothing to tell yet
    act.hello.fn({ name: "Bo", car: 1, level, v: GAME_VERSION }, { peerId: "Q" });
    remoteStart(level, ["Q", "me"], "1:Q");
    st.dmg.f = 0.5; shareWear([{ lx: 0, lz: 2, nx: 0, nz: -1, d: 0.5 }], st.dmg);
    here.Q = {}; const send = () => sendPos({}), to = () => act.wear.sent.splice(0).map((m) => [m[1].target, m[0].d.length]);
    send(); send(); const mine = act.wear.sent[0], first = to(); // once
    here.R = {}; on.join({ peerId: "R", userId: "W" }); send(); const newcomer = to();
    on.join({ peerId: "Q", userId: "V" }); send(); const back = to(); // after a lost connection
    // Q is far behind: two more hits, and only the latest once the line is free
    const pc = {}, line = { bufferedAmount: 1e6 }; CHANNEL.set(pc, line); here.Q = { connection: pc };
    const hit = (lz, d) => shareWear([{ lx: 0, lz, nx: 0, nz: -1, d }], st.dmg);
    hit(2, 0.4); send(); hit(2, 0.3); send(); const slow = to(); line.bufferedAmount = 0; send(); const free = to();
    // more hits than fit: a hard one on the tail still counts, and the other side rebuilds the car
    for (let i = 0; i < WEAR_MAX; i++) hit(2, 0.1);
    const q = NET.peers.Q; q.wear = readWear(myWear()); wearGhost(q, "1:Q");
    hit(-2, 0.6); const full = [NET.wear.dents.length, NET.wear.dents.some((d) => d[1] === -2), NET.wear.dents.some((d) => d[4] === 0.5)];
    const tail = () => q.mesh.shell.map((m) => { const p = m.geometry.attributes.position; let z = 1e9; for (let i = 0; i < p.count; i++) z = Math.min(z, p.getZ(i)); return z; });
    const z0 = tail(); shareWear([{ lx: 0, lz: -CARS[1].len / 2, nx: 0, nz: 1, d: 0.6 }], st.dmg); q.wear = readWear(myWear()); wearGhost(q, "1:Q"); const z1 = tail();
    const bent = z1.some((z, i) => Math.abs(z - z0[i]) > 0.02);
    const wear = (o) => { NET.peers.Q.wear = null; act.wear.fn(Object.assign({}, mine[0], o), { peerId: "Q" }); return !!NET.peers.Q.wear; };
    const dent = mine[0].d[0], odd = [wear({ r: "x" }), wear({ m: [1] }), wear({ m: mine[0].m.map(() => NaN) }), wear({ d: Array(WEAR_MAX + 1).fill(dent) }), wear({ d: [[0, 2, 0, "a", 1]] }), wear({ d: [[0, 1e9, 0, -1, 1]] }), wear({ d: 5 })];
    const good = wear({});
    const pos = (o) => { act.pos.fn(Object.assign({ x: 0, z: 0, h: 0, v: 0, s: 0, l: 1, i: 0, f: false, r: "1:Q", lv: level }, o), { peerId: "Q" }); return NET.peers.Q.cur.d; };
    const mud = [pos({}), pos({ d: 40 }), pos({ d: "a" }), pos({ d: -5 }), pos({ d: 60 })];
    // your first finish builds your car again, clean: the others still get the mud it came in with
    st.dirt = 0.6; st.laps = [40, 41, 39]; act.pos.sent.length = 0; finish(); const clean = st.dirt; run(10);
    const endMud = act.pos.sent.pop()[0].d;
    return { whole, first, newcomer, back, slow, free, full, bent, m: mine[0].m[0], odd, good, mud, clean, endMud };
  });
  expect(r).toEqual({
    whole: 0, first: [["Q", 1]], newcomer: [["R", 1]], back: [["Q", 1]], slow: [["R", 2], ["R", 3]], free: [["Q", 3]], full: [60, true, true], bent: true,
    m: 0.5, odd: Array(7).fill(false), good: true, mud: [0, 0.4, 0, 0, 0.6], clean: 0, endMud: 60
  });
});
