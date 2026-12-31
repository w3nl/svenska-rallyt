// What lives in the world: waving flags, cheering spectators, animals that wander but keep off the road, birds,
// clouds, the sun, rain; and the two newest cars, one of them open.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

test.beforeEach(async ({ page }) => { await seed(page); });
test.afterEach(async ({ page }) => { noErrors(page); });

test("the flags wave: their free end moves, the edge at the pole stays", async ({ page }) => {
  const r = await page.evaluate(() => {
    const f = life.flags[0], p = f.geo.attributes.position, w = f.w;
    // a flag far from the camera is not waved (no one sees it): put the camera beside this one, whatever the menu did
    scene.updateMatrixWorld(true); camera.position.set(f.pivot.matrixWorld.elements[12] + 5, 3, f.pivot.matrixWorld.elements[14] + 5);
    const at = (x) => [...Array(p.count).keys()].find((i) => Math.abs(f.base[i * 3] - x) < 1e-6);
    const fi = at(w), pole = at(0);
    stepLife(0.016, 1, 1e9, 1e9); const a = [p.getZ(fi), p.getZ(pole)];
    stepLife(0.016, 1.3, 1e9, 1e9); const b = [p.getZ(fi), p.getZ(pole)];
    return { n: life.flags.length, moved: Math.abs(a[0] - b[0]), pole: Math.abs(a[1]) + Math.abs(b[1]) };
  });
  expect(r.n).toBeGreaterThan(5);
  expect(r.moved).toBeGreaterThan(0.01);
  expect(r.pole).toBeLessThan(1e-6); // float32 rounding
});

test("spectators cheer and hop when a car comes by, and stand still when it is far away", async ({ page }) => {
  await page.waitForFunction(() => !!figures);
  const r = await page.evaluate(() => {
    const L = life.people, p = L.list[0], m = new THREE.Matrix4(), out = {};
    // the simple figures, and the models that take their place (iPose: left arm, right arm, hop); an arm hangs down at 0
    const simple = { y: () => (L.torso.getMatrixAt(0, m), m.elements[13]), arm: () => (L.arms.getMatrixAt(1, m), -m.elements[5]) };
    const model = { y: () => p.fig.m.geometry.attributes.iPose.getZ(p.fig.j), arm: () => -Math.cos(p.fig.m.geometry.attributes.iPose.getY(p.fig.j)) };
    for (const [k, see] of [["simple", simple], ["model", model]]) {
      if (k === "simple") { const f = figures; figures = null; drawCrowd(L); figures = f; } else drawCrowd(L);
      posePeople(0.2, 1e9, 1e9); const far = see.y();
      let high = -1e9, up = -1e9;
      for (let t = 0; t < 1.2; t += 0.05) { posePeople(t, p.x, p.z); high = Math.max(high, see.y()); up = Math.max(up, see.arm()); }
      out[k] = { hop: high - far, up };
    }
    return out;
  });
  for (const k of ["simple", "model"]) {
    expect(r[k].hop).toBeGreaterThan(0.1);
    expect(r[k].up).toBeGreaterThan(0.5); // an arm up in the air
  }
});

test("in winter every spectator's beanie sits on the head: round it, above the eyes, not on a bun behind it", async ({ page }) => {
  await page.waitForFunction(() => !!figures);
  const r = await page.evaluate(() => {
    setLevel("varmland", true); ensureWorld(); posePeople(0, 1e9, 1e9);
    const L = life.people, m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), out = [];
    for (const f of figures) {
      const i = L.list.findIndex((p) => p.fig && p.fig.hat === f.hat && !p.go); if (i < 0) continue;
      const p = L.list[i], k = p.fig.size, P = f.geo[0].attributes.position.array, A = f.geo[0].attributes.arm.array;
      // the head 6 to 12 cm below the figure's top: from side to side, and the forehead (+z is the face)
      let x0 = 1e9, x1 = -1e9, z1 = -1e9;
      for (let v = 0; v < A.length; v++) { const y = P[v * 3 + 1]; if (A[v] || y < f.height - 0.12 || y > f.height - 0.06) continue; x0 = Math.min(x0, P[v * 3]); x1 = Math.max(x1, P[v * 3]); z1 = Math.max(z1, P[v * 3 + 2]); }
      L.hats.getMatrixAt(i, m); m.decompose(at, q, sc);
      const dx = (at.x - p.x) / k, dz = (at.z - p.z) / k, c = Math.cos(p.face), s = Math.sin(p.face), lx = dx * c - dz * s, lz = dx * s + dz * c;
      out.push({ name: f.name, off: Math.abs(lx - (x0 + x1) / 2), front: lz + 0.13 * sc.z / k - z1, brim: 0.13 * sc.x / k, half: (x1 - x0) / 2, low: (at.y - p.y) / k - 0.18 * sc.y / k, top: f.height });
    }
    return out;
  });
  expect(r.length).toBe(8);
  for (const h of r) {
    expect(h.off, h.name).toBeLessThan(0.02); // over the middle of the head
    expect(h.front, h.name).toBeGreaterThan(-0.005); // over the forehead, not on a bun behind it
    expect(h.front, h.name).toBeLessThan(0.04);
    expect(h.brim, h.name).toBeGreaterThan(h.half); // round the head
    expect(h.brim, h.name).toBeLessThan(h.half + 0.04); // and not a helmet
    expect(h.low, h.name).toBeGreaterThan(h.top - 0.15); // above the eyes
    expect(h.low, h.name).toBeLessThan(h.top - 0.05); // and on the head, not over it
  }
});

for (const lv of ["smaland", "jamtland", "abisko"]) {
  test(`${lv}: the animals wander and graze, but never onto the road or into the water`, async ({ page }) => {
    const r = await page.evaluate((lv) => {
      setLevel(lv, true);
      const start = life.animals.map((a) => [a.g.position.x, a.g.position.z]);
      let closest = 1e9, wet = 0, gap = 1e9;
      for (let i = 0; i < 3000; i++) {
        stepAnimals(1e6 + i * 0.1); // five minutes of their day
        if (i % 25 === 0) for (const a of life.animals) {
          const x = a.g.position.x, z = a.g.position.z;
          closest = Math.min(closest, roadDist(x, z)); gap = Math.min(gap, roadDist(x, z) - a.minD);
          if (waterAt(x, z) != null) wet++;
          if (a.o.x !== x || a.o.z !== z) wet += 1000; // the car bumps into it where it is drawn
        }
      }
      const moved = life.animals.filter((a, i) => Math.hypot(a.g.position.x - start[i][0], a.g.position.z - start[i][1]) > 1.5).length;
      return { n: life.animals.length, moved, closest, gap, wet };
    }, lv);
    expect(r.n).toBeGreaterThan(3);
    expect(r.moved).toBeGreaterThan(r.n / 3);
    expect(r.gap).toBeGreaterThanOrEqual(-0.005); // checked in steps along the way: at most a few millimetres between them
    expect(r.closest).toBeGreaterThan(10); // half the road (5 m) and then some: never on it
    expect(r.wet).toBe(0);
  });
}

test("the sky: a sun, clouds and birds by day; at night no sun and no birds; rain only where it rains", async ({ page }) => {
  const r = await page.evaluate(() => {
    const look = (lv) => {
      setLevel(lv, true); stepLife(0.5, 2, 1e9, 1e9);
      const b = life.birds[0] && life.birds[0].birds[0].g.position.clone(); stepLife(0.5, 2.5, 1e9, 1e9);
      return { sun: skyU.uSunK.value > 0, clouds: life.clouds.length > 0, birds: life.birds.length > 0, flying: !!b && b.distanceTo(life.birds[0].birds[0].g.position) > 0.5, rain: rain.visible };
    };
    return { smaland: look("smaland"), dalarna: look("dalarna"), abisko: look("abisko") };
  });
  expect(r.smaland).toEqual({ sun: true, clouds: true, birds: true, flying: true, rain: false });
  expect(r.dalarna).toEqual({ sun: true, clouds: true, birds: true, flying: true, rain: true });
  expect(r.abisko).toEqual({ sun: false, clouds: true, birds: false, flying: false, rain: false });
});

test("the open car has a windscreen but no roof, and both new cars drive", async ({ page }) => {
  const r = await page.evaluate(() => {
    const count = (def) => { let n = 0; makeCar(def).group.traverse((o) => { if (o.isMesh) n++; }); return n; };
    const svala = CARS.find((c) => c.name === "Svala"), shut = Object.assign({}, svala, { shape: Object.assign({}, svala.shape, { open: 0 }) });
    return { open: !!svala.shape.open, hjort: !!CARS.find((c) => c.name === "Hjort"), fewer: count(svala) < count(shut) + 6 && count(svala) !== count(shut) };
  });
  expect(r).toEqual({ open: true, hjort: true, fewer: true });
  for (const name of ["Hjort", "Svala"]) {
    const v = await page.evaluate((name) => {
      setCar(CARS.findIndex((c) => c.name === name)); startRace(); countdown = 0; st.running = true; mode = "race";
      input.gas = 1; run(240); input.gas = 0; return st.vf;
    }, name);
    expect(v).toBeGreaterThan(10); // 4 s of full gas: well over 36 km/h
  }
});

test("every player builds the same world, whatever their quality, and sees the animals in the same place at the same time", async ({ page }) => {
  const r = await page.evaluate(() => {
    const world = () => obstacles.map((o) => [o.kind, Math.round(o.x * 100), Math.round(o.z * 100)].join()).join(";");
    const herd = () => { stepAnimals(1.8e9); return life.animals.map((a) => [Math.round(a.g.position.x * 1000), Math.round(a.g.position.z * 1000), Math.round(a.g.rotation.y * 1000)].join()).join(";"); };
    const out = {};
    for (const lv of ["smaland", "jamtland"]) {
      SETTINGS.quality = "low"; buildWorld(lv); const lo = world(), a = herd();
      SETTINGS.quality = "high"; buildWorld(lv); const hi = world(), b = herd();
      out[lv] = { same: lo === hi, n: obstacles.length, animals: a === b, count: life.animals.length };
      const p0 = life.animals.map((x) => x.g.position.x); stepAnimals(1.8e9 + 40); // forty seconds later
      out[lv].moves = life.animals.some((x, i) => x.g.position.x !== p0[i]);
    }
    return out;
  });
  for (const lv of ["smaland", "jamtland"]) {
    expect(r[lv].same).toBe(true);
    expect(r[lv].n).toBeGreaterThan(50);
    expect(r[lv].animals).toBe(true);
    expect(r[lv].count).toBeGreaterThan(3);
    expect(r[lv].moves).toBe(true);
  }
});

test("a moose or a reindeer runs away from a car that comes near, never onto the road, and walks back once it is calm", async ({ page }) => {
  const r = await page.evaluate(() => {
    const out = {};
    const pick = { smaland: (a) => !a.o.m && !a.cross, jamtland: (a) => a.o.m === 120 && !a.cross }; // a moose in Småland, a reindeer in Jämtland
    for (const lv of ["smaland", "jamtland"]) {
      setLevel(lv, true); stepAnimals(1e6);
      const a = life.animals.find(pick[lv]), o = a.o, home = [o.x, o.z];
      // a car 12 m off, coming at it: between the animal and the road (its nearest road sample)
      const s = S[nearest(o.x, o.z, 0, M)], toRoad = [s.x - o.x, s.z - o.z], L = Math.hypot(...toRoad);
      const car = [o.x + toRoad[0] / L * 12, o.z + toRoad[1] / L * 12];
      const near = () => Math.hypot(o.x - car[0], o.z - car[1]);
      const d0 = near();
      st.x = car[0]; st.z = car[1]; st.vx = -toRoad[0] / L * 20; st.vz = -toRoad[1] / L * 20; // 72 km/h towards it
      let closest = 1e9, wet = 0;
      for (let i = 0; i < 180; i++) { // three seconds
        stepFlight(1 / 60);
        closest = Math.min(closest, roadDist(o.x, o.z) - a.minD);
        if (waterAt(o.x, o.z) != null) wet++;
      }
      const ran = near() - d0, off = Math.hypot(o.fx, o.fz);
      stepAnimals(1e6); // drawn where it ran, galloping away from the car
      const drawn = Math.hypot(a.g.position.x - o.x, a.g.position.z - o.z), fast = Math.hypot(o.fvx, o.fvz);
      // the car stops: after a while the animal is calm and walks back to its walk
      st.vx = st.vz = 0;
      for (let i = 0; i < 60 * 90; i++) stepFlight(1 / 60);
      stepAnimals(1e6);
      out[lv] = { shy: !!(o.m && o.m < 300), ran, off, fast, drawn, closest, wet, back: Math.hypot(o.fx, o.fz), home: Math.hypot(o.x - home[0], o.z - home[1]) };
    }
    // a car standing still frightens nobody
    setLevel("smaland", true); stepAnimals(1e6);
    const o = life.animals.find(pick.smaland).o; st.x = o.x + 6; st.z = o.z; st.vx = st.vz = 0;
    for (let i = 0; i < 120; i++) stepFlight(1 / 60);
    out.still = Math.hypot(o.fx || 0, o.fz || 0);
    // a shy reindeer runs from a car 45 m off, a moose stays put
    const from45 = (lv, want) => {
      setLevel(lv, true); stepAnimals(1e6);
      const a = life.animals.find(want), o = a.o, s = S[nearest(o.x, o.z, 0, M)], L = Math.hypot(s.x - o.x, s.z - o.z);
      st.x = o.x + (s.x - o.x) / L * 45; st.z = o.z + (s.z - o.z) / L * 45; st.vx = 20; st.vz = 0;
      for (let i = 0; i < 60; i++) stepFlight(1 / 60);
      st.vx = 0; return Math.hypot(o.fx || 0, o.fz || 0);
    };
    out.reach = { moose: from45("smaland", pick.smaland), reindeer: from45("jamtland", pick.jamtland) };
    return out;
  });
  for (const lv of ["smaland", "jamtland"]) {
    const x = r[lv];
    expect(x.ran).toBeGreaterThan(8);        // it got away from the car
    expect(x.fast).toBeGreaterThan(5);       // at a gallop
    expect(x.drawn).toBeLessThan(0.01);      // drawn where the car would hit it
    expect(x.closest).toBeGreaterThanOrEqual(-0.01); // never nearer the road than its own walk keeps
    expect(x.wet).toBe(0);
    expect(x.off).toBeLessThanOrEqual(45);
    expect(x.back).toBe(0);                  // calm again: back on its walk
    expect(x.home).toBeLessThan(0.05);
  }
  expect(r.jamtland.shy).toBe(true);          // Jämtland's animals are reindeer
  expect(r.still).toBe(0);
  expect(r.reach.moose).toBe(0);
  expect(r.reach.reindeer).toBeGreaterThan(0.3);
});

// in parts, because the time it takes grows with every new level; Småland and Gotland are in the first, to compare them
for (const part of [0, 1, 2]) test(`a forest level is real forest along the road, open land stays open, and no tree stands on a road (levels, part ${part + 1} of 3)`, async ({ page }) => {
  const r = await page.evaluate((part) => {
    const out = {}, both = ["smaland", "gotland"], keys = [...both, ...Object.keys(LEVELS).filter((k) => !both.includes(k))], size = Math.ceil(keys.length / 3);
    for (const lv of keys.slice(part * size, (part + 1) * size)) {
      buildWorld(lv);
      const trees = obstacles.filter((o) => o.kind === "tree");
      // trees within 40 m of the road's edge, per km of road outside a town (cityK: houses stand there instead)
      // and outside an open mine (bare rock), and
      // where a level has its forest only along some stretches (groves) on those, and apart from them in the open land
      const inWood = (i) => !inPit(S[i].x, S[i].z) && (!T.groves || T.groves.some(([a, b]) => i >= a * M && i <= b * M));
      const perKm = (road) => trees.filter((o) => road.some((q) => Math.hypot(o.x - q.x, o.z - q.z) < W / 2 + 40)).length / (T.len / 1000 * road.length / M);
      const near = perKm(S.filter((q, i) => !cityK[i] && inWood(i))), open = T.groves ? perKm(S.filter((q, i) => !cityK[i] && !inWood(i))) : 0;
      out[lv] = { forest: T.treeline ? 0 : T.forest || 0, near, open, onRoad: trees.filter((o) => roadDist(o.x, o.z) < W / 2 + 4).length, drawn: life.trees.reduce((n, k) => n + k.n, 0) };
    }
    return out;
  }, part);
  expect(Object.keys(r).length).toBeGreaterThan(0);
  for (const lv of Object.keys(r).filter((k) => r[k].forest != null)) {
    expect(r[lv].onRoad, lv).toBe(0);
    if (r[lv].forest >= 0.75) expect(r[lv].near, lv).toBeGreaterThan(800); // a wall of trees on both sides (not above a tree line)
    expect(r[lv].open, lv).toBeLessThan(r[lv].near / 4); // outside its groves the land stays open
  }
  if (part === 0) expect(r.smaland.near).toBeGreaterThan(r.gotland.near * 4); // Gotland's alvar stays open
});

test("moose and reindeer cross the road now and then, behind a warning sign, and keep going when a car comes", async ({ page }) => {
  await seed(page, { wildlife: true });
  const r = await page.evaluate(() => {
    const out = {};
    for (const lv of ["smaland", "jamtland"]) {
      setLevel(lv, true);
      const cross = life.animals.filter((a) => a.cross), signs = [];
      world.traverse((o) => { if (o.name === "crossingSign") signs.push(o); });
      // over a whole round of each: in the forest most of the time, on the road some of it, never in the water
      let onRoad = 0, inForest = 0, wet = 0, n = 0;
      for (const a of cross) for (let u = 0; u < a.cycle; u += 0.5) {
        stepAnimals(u - a.off); n++;
        const d = roadDist(a.o.x, a.o.z);
        if (d < W / 2) onRoad++; else if (d > W / 2 + 8) inForest++;
        if (waterAt(a.o.x, a.o.z) != null) wet++;
      }
      // a car racing at one on the road: it does not run off
      const a = cross[0], l = a.plan[1]; stepAnimals(l.at + 1 - a.off);
      const x0 = a.o.x; st.x = a.o.x + 10; st.z = a.o.z; st.vx = -20; st.vz = 0;
      for (let i = 0; i < 60; i++) stepFlight(1 / 60);
      st.vx = 0;
      out[lv] = { n: cross.length, signs: signs.length, onRoad: onRoad / n, inForest: inForest / n, wet, stays: Math.abs(a.o.x - x0), deer: cross.every((c) => c.o.m === 120) };
    }
    // with the crossings off (the tests, the intro) they wait in the forest
    wildCrossing = false; setLevel("smaland", true);
    const a = life.animals.find((x) => x.cross), l = a.plan[1]; stepAnimals(l.at + 1 - a.off);
    out.off = roadDist(a.o.x, a.o.z);
    return out;
  });
  for (const lv of ["smaland", "jamtland"]) {
    expect(r[lv].n).toBeGreaterThan(1);
    expect(r[lv].signs).toBeGreaterThan(1);
    expect(r[lv].onRoad).toBeGreaterThan(0.05); // you do meet them on the road
    expect(r[lv].inForest).toBeGreaterThan(0.5);
    expect(r[lv].wet).toBe(0);
    expect(r[lv].stays).toBe(0);
  }
  expect(r.smaland.deer).toBe(false); // moose in Småland
  expect(r.jamtland.deer).toBe(true); // reindeer in Jämtland
  expect(r.off).toBeGreaterThan(15);
});

test("snow falls round the camera in winter, drawn out by speed unless the picture is calm, and not in a tunnel", async ({ page }) => {
  const r = await page.evaluate(() => {
    level = "torsby"; ensureWorld(); startRace(true); run(240);
    // how many pixels the snow changes: the same picture with and without it
    const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const shot = (on) => { snow.visible = on; renderer.render(scene, camera); const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const flakes = () => { const a = shot(false), b = shot(true); let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return n / (w * h); };
    render(1, 1 / 60);
    const out = {}; tunDark = 0; out.still = flakes();
    camera.position.y += 300; camera.updateMatrixWorld(); out.high = flakes(); camera.position.y -= 300; camera.updateMatrixWorld(); // also up on a mountain
    out.shut = snowU.uShut.value; SETTINGS.calm = true; flakes(); out.calm = snowU.uShut.value; SETTINGS.calm = false;
    tunDark = 1; out.tunnel = flakes(); tunDark = 0;
    // a camera that drives gives its speed; one that is put somewhere else gives none
    for (let i = 0; i < 90; i++) { camera.position.x += 0.5; stepSnow(1 / 60); } out.speed = snowU.uEyeV.value.x;
    camera.position.x += 500; stepSnow(1 / 60); out.jumped = snowU.uEyeV.value.length();
    level = "smaland"; ensureWorld(); out.summer = snow.visible;
    return out;
  });
  expect(r.still).toBeGreaterThan(0.001); expect(r.still).toBeLessThan(0.2);
  expect(r.high).toBeGreaterThan(0.001);
  expect(r.shut).toBeGreaterThan(0); expect(r.calm).toBe(0);
  expect(r.tunnel).toBe(0);
  expect(r.speed).toBeGreaterThan(28); expect(r.speed).toBeLessThan(31);
  expect(r.jumped).toBe(0);
  expect(r.summer).toBe(false);
});

test("an animal stands with all its feet on a slope: nose down where it goes down", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    setLevel("stekenjokk", true); ensureWorld();
    const out = [], see = camera.position.clone();
    for (let k = 0; k < 12; k++) for (const a of life.animals.filter((q) => !q.cross && !q.small)) {
      stepAnimals(1000 + k * 7); camera.position.set(a.o.x, a.g.position.y + 5, a.o.z); stepAnimals(1000 + k * 7);
      const g = a.g, sn = Math.sin(g.rotation.y), cs = Math.cos(g.rotation.y), y = (f) => groundY(g.position.x + sn * f, g.position.z + cs * f);
      const fall = y(-0.7) - y(0.7); if (Math.abs(fall) < 0.15 || Math.abs(fall) > 0.7) continue;
      if (Math.abs(y(-0.7) + y(0.7) - 2 * y(0)) > 0.1) continue; // a kink, such as a bank's edge: no straight body follows that
      g.updateMatrixWorld(true); const foot = (f) => g.localToWorld(new THREE.Vector3(0, 0, f / g.scale.x)); const p = foot(0.7), q = foot(-0.7);
      out.push(Math.max(Math.abs(p.y - groundY(p.x, p.z)), Math.abs(q.y - groundY(q.x, q.z))));
    }
    camera.position.copy(see); return out;
  });
  expect(r.length).toBeGreaterThan(5);
  expect(Math.max(...r)).toBeLessThan(0.12);
});

test("the animal on a crossing's sign stands inside its yellow field, antlers and all", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => [false, true].map((deer) => {
    const c = animalSign(deer).image, d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let dark = 0, out = 0;
    const kind = (x, y) => { const i = (y * c.width + x) * 4; return d[i + 3] < 200 ? "" : d[i] < 90 ? "dark" : d[i] > 230 && d[i + 1] > 180 ? "yellow" : ""; };
    for (let y = 0; y < c.height; y++) {
      const row = Array.from({ length: c.width }, (_, x) => kind(x, y)), a = row.indexOf("dark"), b = row.lastIndexOf("dark"); if (a < 0) continue;
      dark += b - a; if (!(row.indexOf("yellow") < a && row.indexOf("yellow") >= 0 && row.lastIndexOf("yellow") > b)) out++;
    }
    return { drawn: dark > 1000, out };
  }));
  expect(r).toEqual([{ drawn: true, out: 0 }, { drawn: true, out: 0 }]);
});
