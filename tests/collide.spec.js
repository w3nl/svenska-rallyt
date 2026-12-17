// Collisions (js/collide.js): what you hit decides what happens. Each test drives the car into one thing on an
// otherwise empty track and plays exact steps.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => {
  await seed(page);
  // crash(kind, side, extra, speed, steps): put one obstacle 12 m ahead (side: metres to the right) and drive at it,
  // in still air (the wind would push the car a little off its line; tests/wind.spec.js tests that)
  await page.evaluate(() => {
    T.wind = [0, 0];
    window.crash = (kind, side = 0, extra = {}, speed = 20, n = 90) => {
      place(100);
      const f = [Math.sin(st.h), Math.cos(st.h)], r = [Math.cos(st.h), -Math.sin(st.h)];
      const ox = st.x + f[0] * 12 + r[0] * side, oz = st.z + f[1] * 12 + r[1] * side;
      const o = Object.assign({ x: ox, z: oz, r: 0.45, kind }, extra);
      if (o.mesh === true) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); m.position.set(ox, 0, oz); scene.add(m); movable(o, m); }
      const saved = obstacles; obstacles = [o];
      st.vx = f[0] * speed; st.vz = f[1] * speed;
      let spin = 0; run(n, () => { spin = Math.max(spin, Math.abs(st.w)); });
      const out = { speed: Math.hypot(st.vx, st.vz), spin, knocked: !!o.knocked, moved: Math.hypot(o.x - ox, o.z - oz), o };
      obstacles = saved;
      return out;
    };
  });
});
test.afterEach(async ({ page }) => { noErrors(page); });

test("a tree stops you hard, and hitting it off-centre spins the car", async ({ page }) => {
  const r = await page.evaluate(() => {
    const head = crash("tree", 0), side = crash("tree", 0.7);
    return [head.speed, head.spin, side.spin];
  });
  expect(r[0]).toBeLessThan(2);   // from 72 km/h to (almost) nothing
  expect(r[1]).toBeLessThan(0.1); // straight on: no spin
  expect(r[2]).toBeGreaterThan(1); // off-centre: the car turns round the tree
});

test("a straight hit on the middle of a wall does not turn the car", async ({ page }) => {
  const r = await page.evaluate(() => {
    const saved = obstacles, out = [];
    for (const at of [60, 100, 200, 300, 500, 650]) { // several places, so several headings
      place(at);
      const h = st.h, f = [Math.sin(h), Math.cos(h)];
      // a wide house straight ahead, square to the car's path
      obstacles = [{ x: st.x + f[0] * 15, z: st.z + f[1] * 15, r: 6, kind: "house", hx: 6, hz: 3, rot: h }];
      st.vx = f[0] * 20; st.vz = f[1] * 20;
      let spin = 0; run(60, () => { spin = Math.max(spin, Math.abs(st.w)); });
      out.push({ speed: Math.hypot(st.vx, st.vz), spin, turned: Math.abs(st.h - h) });
    }
    obstacles = saved;
    return { speed: Math.max(...out.map((o) => o.speed)), spin: Math.max(...out.map((o) => o.spin)), turned: Math.max(...out.map((o) => o.turned)) };
  });
  expect(r.speed).toBeLessThan(2);
  expect(r.spin).toBeLessThan(0.05);
  expect(r.turned).toBeLessThan(0.01);
});

test("two boxes crossing are found even when no corner lies inside the other", async ({ page }) => {
  const r = await page.evaluate(() => {
    const c = CARS[0], a = c.len / 2, b = c.wid / 2;
    // one car along z, the other across it, 1 m on: their corners all lie outside each other, the bodies overlap
    const hit = contactBox(0, 0, 0, a, b, 1, 1, Math.PI / 2, a, b);
    return { hit: !!hit, depth: hit && hit.depth, apart: contactBox(0, 0, 0, a, b, 0, a * 2 + 0.1, 0, a, b) };
  });
  expect(r.hit).toBe(true);
  expect(r.depth).toBeGreaterThan(0.5);
  expect(r.apart).toBeNull();
});

test("scraping along a wall keeps most of the speed and turns the car along it", async ({ page }) => {
  const r = await page.evaluate(() => {
    place(100);
    const h = st.h, f = [Math.sin(h), Math.cos(h)];
    const saved = obstacles;
    // a long wall 20° off the car's path, its middle on the path 15 m ahead
    obstacles = [{ x: st.x + f[0] * 15, z: st.z + f[1] * 15, r: 21, kind: "house", hx: 0.5, hz: 20, rot: h + 0.35 }];
    st.vx = f[0] * 20; st.vz = f[1] * 20;
    run(60);
    const out = [Math.hypot(st.vx, st.vz), (st.h - h) * 180 / Math.PI];
    obstacles = saved;
    return out;
  });
  expect(r[0]).toBeGreaterThan(13); // it scrapes, it does not stop
  expect(r[1]).toBeGreaterThan(12); // the car has turned towards the wall's direction (20°)
  expect(r[1]).toBeLessThan(28);
});

test("a snowman or a hay bale is knocked away and you keep most of your speed", async ({ page }) => {
  const r = await page.evaluate(() => {
    const free = crash("tree", 50, {}, 20, 60).speed; // the same drive, with the tree far off to the side
    const s = crash("snowman", 0, { r: 1.2, mesh: true }, 20, 60), h = crash("hay", 0, { r: 0.8, mesh: true }, 20, 60);
    return { free, snowman: s.speed, snowKnocked: s.knocked, snowMoved: s.moved, hay: h.speed, hayKnocked: h.knocked };
  });
  expect(r.snowKnocked).toBe(true);
  expect(r.hayKnocked).toBe(true);
  expect(r.snowMoved).toBeGreaterThan(3);
  expect(r.snowman).toBeGreaterThan(r.free * 0.8); // a 90 kg snowman barely slows an 820 kg car
  expect(r.hay).toBeGreaterThan(r.free * 0.6);     // a 260 kg bale slows it more
  expect(r.hay).toBeLessThan(r.snowman);
});

test("the water's edge and a snowbank swallow the speed without a bounce", async ({ page }) => {
  const r = await page.evaluate(() => [crash("water", 0, { r: 3 }).speed, crash("snowbank", 0, { r: 1 }).speed]);
  expect(r[0]).toBeLessThan(1);
  expect(r[1]).toBeLessThan(1);
});

test("two cars share the momentum by their masses", async ({ page }) => {
  const r = await page.evaluate(() => {
    const bump = (other) => {
      place(100);
      const h = st.h, f = [Math.sin(h), Math.cos(h)];
      NET.peers.x = { id: "x", car: other, name: "B", cur: { v: 0, r: "", t: performance.now() } };
      ghostMesh(NET.peers.x);
      const g = NET.peers.x.mesh.group;
      g.visible = true; g.position.set(st.x + f[0] * 8, 0, st.z + f[1] * 8); g.rotation.y = h;
      const saved = obstacles; obstacles = [];
      st.vx = f[0] * 15; st.vz = f[1] * 15;
      let theirs = 0; // the push they got (it fades step by step afterwards)
      run(30, () => { const k = NET.peers.x.kick; if (k) theirs = Math.max(theirs, Math.hypot(k.vx, k.vz)); });
      const out = { ours: Math.hypot(st.vx, st.vz), theirs };
      obstacles = saved; removePeer("x");
      return out;
    };
    return { same: bump(carI), heavier: bump(CARS.findIndex((c) => c.kg >= 1400)) };
  });
  // equal masses: we keep about a third, they get about two thirds (bounce 0.3), less a little coasting
  expect(r.same.ours).toBeGreaterThan(3);
  expect(r.same.ours).toBeLessThan(6);
  expect(r.same.theirs).toBeGreaterThan(r.same.ours);
  // a heavier car: we keep less, and it gets less of a push
  expect(r.heavier.ours).toBeLessThan(r.same.ours);
  expect(r.heavier.theirs).toBeLessThan(r.same.theirs);
});

test("a push given to another car fades in the fixed step and does not carry into a new race", async ({ page }) => {
  const r = await page.evaluate(() => {
    place(100);
    NET.peers.x = { id: "x", car: 0, name: "B", cur: { v: 0, r: "", t: performance.now() + 1e6 } };
    ghostMesh(NET.peers.x);
    NET.peers.x.mesh.group.visible = true;
    NET.peers.x.kick = { vx: 5, vz: 0, ox: 0, oz: 0, t: performance.now() };
    const saved = obstacles; obstacles = [];
    run(60);
    const after = Math.hypot(NET.peers.x.kick.vx, NET.peers.x.kick.vz);
    startRace(true);
    const cleared = NET.peers.x.kick === null;
    obstacles = saved; removePeer("x");
    return { after, cleared };
  });
  expect(r.after).toBeLessThan(5 * Math.exp(-3) * 1.01); // one second of fixed steps: e^-3 of the push left
  expect(r.after).toBeGreaterThan(5 * Math.exp(-3) * 0.99);
  expect(r.cleared).toBe(true);
});

test("a new race puts knocked things back where they stood", async ({ page }) => {
  const r = await page.evaluate(() => {
    setLevel("varmland");
    const o = obstacles.find((x) => x.kind === "snowman");
    const x0 = o.x;
    knock(o, 5, 0, 0); run(30);
    const moved = o.x !== x0;
    startRace(true);
    return [moved, o.knocked, o.x === x0, o.mesh.position.x === x0];
  });
  expect(r).toEqual([true, false, true, true]);
});

test("a road post falls over when you drive into it, you hardly slow down, and a new race stands it up again", async ({ page }) => {
  const r = await page.evaluate(() => {
    const P = obstacles.filter((o) => o.kind === "pole")[20], saved = obstacles, x0 = P.x, z0 = P.z;
    place(100); const f = [Math.sin(st.h), Math.cos(st.h)];
    st.x = P.x - f[0] * 12; st.z = P.z - f[1] * 12; st.vx = f[0] * 20; st.vz = f[1] * 20;
    obstacles = [];
    run(60); const free = Math.hypot(st.vx, st.vz); // the same run without the post
    st.x = P.x - f[0] * 12; st.z = P.z - f[1] * 12; st.vx = f[0] * 20; st.vz = f[1] * 20; st.w = 0; st.h = Math.atan2(f[0], f[1]);
    obstacles = [P];
    run(60); const speed = Math.hypot(st.vx, st.vz);
    run(240); // and let it land
    const out = { lost: free - speed, knocked: P.knocked, own: !!P.mesh, tip: P.tip, flew: Math.hypot(P.x - P.base.x, P.z - P.base.z) };
    obstacles = saved;
    resetDebris();
    out.back = !P.knocked && !P.mesh && P.x === x0 && P.z === z0;
    return out;
  });
  expect(r.knocked).toBe(true);
  expect(r.own).toBe(true);           // it left the row of instances for a mesh of its own, which falls
  expect(r.tip).toBeCloseTo(Math.PI / 2, 2); // flat on the ground
  expect(r.flew).toBeGreaterThan(1);
  expect(r.flew).toBeLessThan(60);
  expect(r.lost).toBeLessThan(1);      // of 20 m/s: a post is light
  expect(r.lost).toBeGreaterThan(0.05); // but you do feel it
  expect(r.back).toBe(true);
});
