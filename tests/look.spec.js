// @ts-check
// How the game looks (js/look.js): textured materials and smooth shapes, and that the picture quality changes nothing
// in the race itself.
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers");

// what is checked here is not in the picture itself, and a big one at high quality, drawn in software, holds up the
// tests beside it
test.use({ viewport: { width: 480, height: 270 } });

const open = async (page, quality) => {
  await seed(page, { settings: { quality } });
};

test("the world is made of textured materials and smooth shapes, not of flat facets", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    let flat = 0, plain = 0, textured = 0;
    scene.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { if (o.material.flatShading) flat++; if ("LK_TEX" in o.material.defines) textured++; else plain++; } });
    // the corners of a face of the car's body look different ways: light runs over it smoothly
    const g = me.body.children.filter((c) => c.isMesh).sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0].geometry, N = g.attributes.normal;
    let curved = 0; for (let i = 0; i < N.count; i += 3) if (N.getX(i) !== N.getX(i + 1) || N.getY(i) !== N.getY(i + 1)) curved++;
    render(1, 1 / 60); // every shader compiles (noErrors)
    return { flat, plain, textured, curved: curved / (N.count / 3) };
  });
  expect(r.flat).toBe(0);
  expect(r.textured).toBeGreaterThan(20);
  expect(r.curved).toBeGreaterThan(0.3);
  noErrors(page);
});

test("the picture quality changes how it looks, never where anything stands", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    const out = {};
    for (const key of ["smaland", "gotland"]) for (const q of ["low", "high"]) {
      SETTINGS.quality = q; buildWorld(key);
      out[key + q] = JSON.stringify(obstacles.map((o) => [o.kind, o.x, o.z, o.r, o.hx, o.hz, o.rot]));
    }
    return out;
  });
  expect(r.smalandlow.length).toBeGreaterThan(1000);
  expect(r.smalandhigh).toBe(r.smalandlow);
  expect(r.gotlandhigh).toBe(r.gotlandlow);
  noErrors(page);
});

test("a tree is drawn once: with its branches near the camera, simpler further away", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    const drawn = () => { let full = 0, simple = 0, both = 0; for (const c of life.trees) { const f = c.full.some((m) => m.visible), g = c.simple.some((m) => m.visible); if (f) full++; if (g) simple++; if (f && g) both++; } return { full, simple, both }; };
    const s = S[0]; stepTrees(s.x, s.z); const near = drawn();
    stepTrees(s.x + 1e5, s.z); return { near, away: drawn() };
  });
  expect(r.near.full).toBeGreaterThan(0);
  expect(r.near.simple).toBeGreaterThan(r.near.full);
  expect(r.near.both).toBe(0);
  expect(r.away).toEqual({ full: 0, simple: 0, both: 0 });
  noErrors(page);
});

test("photo textures and 3D models come in on their own time, and stand where the simple ones stood", async ({ page }) => {
  await open(page, "high");
  await page.waitForFunction(() => !!figures && !!beasts && surfaceTex.asphalt.photo && foliageTex.spruce.photo);
  expect(await page.evaluate(() => figures.every((f) => figureTex[f.name].image.width > 0))).toBe(true); // no spectator without a picture: it would be invisible
  const r = await page.evaluate(() => {
    const where = () => JSON.stringify([obstacles.map((o) => [o.kind, o.x, o.z, o.r]), life.people.list.map((p) => [p.x, p.z]), life.animals.map((a) => a.o.r)]);
    const F = figures, B = beasts; stepAnimals(1e6); const now = where();
    figures = beasts = null; buildWorld(level); stepAnimals(1e6); const simple = [where(), !!life.people.legs, life.animals[0].g.children.some((c) => c.name === "beast")];
    figures = F; beasts = B; buildWorld(level); stepAnimals(1e6);
    const count = life.people.figures.reduce((n, m) => n + m.count, 0), a = life.animals[0], box = new THREE.Box3().setFromObject(a.g);
    return { same: now === simple[0] && now === where(), simple: simple.slice(1), all: count === life.people.list.length, beast: a.head.children.length === 1 && a.legs.every((l) => l.children[0].name === "beast"),
      foot: Math.abs(box.min.y - a.g.position.y), tall: box.max.y - box.min.y, people: F.map((f) => f.height) };
  });
  expect(r.same).toBe(true);
  expect(r.simple).toEqual([true, false]);
  expect(r.all).toBe(true);
  expect(r.beast).toBe(true);
  expect(r.foot).toBeLessThan(0.15);
  expect(r.tall).toBeGreaterThan(1.8); expect(r.tall).toBeLessThan(3.6);
  for (const h of r.people) { expect(h).toBeGreaterThan(1.6); expect(h).toBeLessThan(2); }
  noErrors(page);
});

test.describe("with those files missing", () => {
  test.use({ serviceWorkers: "block" }); // or it would serve them itself, past page.route()
  test("without the textures and models the game still races, with the simple ones", async ({ page }) => {
    await page.route(/vendor\/(textures|models)\//, (route) => route.abort());
    await open(page, "mid");
    const r = await page.evaluate(() => { startRace(true); run(60); render(1, 0.016); return { mode, people: !!life.people.legs, figures: !!figures, beasts: !!beasts }; });
    expect(r).toEqual({ mode: "race", people: true, figures: false, beasts: false });
  });
});

test("a modern car's lamps and openings lie on its skin, the same on both sides; the silver estate has its own engine and box", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.filter((d) => d.shape.round && d.shape.bumper === "none").map((def) => {
    const car = makeCar(def), shell = car.shell[0], near = [], sides = [0, 0];
    shell.geometry.computeBoundingBox(); const box = shell.geometry.boundingBox, lit = car.group.userData.beams.head;
    for (const m of lit) { sides[m.position.x > 0 ? 1 : 0]++; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().translate(m.position); near.push(b.max.z < box.max.z + 0.03 && b.max.x < box.max.x + 0.03 && b.min.x > box.min.x - 0.03 && m.geometry.attributes.position.count > 6); }
    return { name: def.name, lamps: lit.length, near: near.every(Boolean), even: sides[0] === sides[1] };
  }));
  expect(r.length).toBeGreaterThan(5);
  for (const c of r) expect(c, c.name).toMatchObject({ near: true, even: true });
  expect(r.every((c) => c.lamps >= 2)).toBe(true);
  const seal = await page.evaluate(() => { setCar(CARS.findIndex((c) => c.name === "Säl")); return [C.gears.length, C.kmh, ENGINES[C.engine].turbo, ENGINES[C.engine].cyl]; });
  expect(seal).toEqual([6, 240, true, 4]);
});

test("pop-up headlights lie flush by day and stand up at night; a wedge's nose stays above its bumper", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.filter((d) => d.shape.lamps === "popup").map((def) => {
    const car = makeCar(def), up = () => { car.body.children.forEach((m) => m.onBeforeRender()); return car.group.userData.beams.head.map((m) => m.visible); };
    const was = T.lamps, glow = []; T.lamps = 0; headLight.intensity = 0; const day = up(); glow.push(car.lampM.emissiveIntensity); T.lamps = 1; const night = up(); glow.push(car.lampM.emissiveIntensity); T.lamps = was;
    return { day, night, brighter: glow[1] > glow[0] * 5, nose: def.shape.body.filter(([z]) => z > def.shape.wf + 0.6).reduce((a, q) => Math.max(a, q[1]), 0) };
  }));
  expect(r.length).toBeGreaterThan(1);
  for (const c of r) { expect(c.day).toEqual([false, false]); expect(c.night).toEqual([true, true]); expect(c.nose).toBeGreaterThan(0.6); expect(c.brighter).toBe(true); }
});

test("on a slope the whole car follows the ground: no wheel sinks into the road", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    level = "abisko"; buildWorld(level); requestAnimationFrame = () => 0; startRace(true); run(4 * 60);
    let steep = 0, worst = 0;
    const under = (car) => { car.group.updateMatrixWorld(true); for (const w of car.wheels) { const v = w.getWorldPosition(new THREE.Vector3()), c = car.group.localToWorld(new THREE.Vector3(w.position.x, 0, w.position.z)); worst = Math.max(worst, Math.abs(c.y - ROAD_UP - heightAt(v.x, v.z, st.idx))); } };
    for (let i = 0; i < M; i += 12) { const g = Math.abs(S[(i + 1) % M].y - S[i].y); if (g > steep) { steep = g; under.at = i; } }
    place(under.at); st.px = st.x; st.pz = st.z; st.py = st.y; st.ph = st.h; const draw = renderer.render; renderer.render = () => {};
    for (let i = 0; i < 40; i++) render(1, 0.1); renderer.render = draw; under(me);
    return { tilt: Math.abs(me.group.rotation.x), worst };
  });
  expect(r.tilt).toBeGreaterThan(0.02); expect(r.worst).toBeLessThan(0.04);
});

test("the game starts with every car as the one you chose last", async ({ page }) => {
  await seed(page);
  // your own car is built before the first level is there
  expect(await page.evaluate(() => { const was = T; T = undefined; const bad = []; for (const c of CARS) try { makeCar(c); } catch (e) { bad.push(c.name + ": " + e.message); } T = was; return bad; })).toEqual([]);
});
