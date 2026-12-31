// A car drawn in one go (js/carmesh.js), and a world whose still things are left alone (stillWorld() in js/sight.js)
const { test, expect } = require("@playwright/test");
const { seed, noErrors } = require("./helpers.js");

test("every car is drawn as a few meshes with all its parts in the same places, also dented, broken and repaired", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.map((def) => {
    const car = raceCar(def, "x"), w = car.whole, v = new V3(), u = new V3(), P = w.geo.attributes.position, N = w.geo.attributes.normal, out = { name: def.name };
    // how far the drawn points lie from those of the parts, as they stand in the body now
    const off = () => { let e = 0; for (const q of w.parts) { if (q.off) continue; const m = new THREE.Matrix4(); for (let o = q.o; o !== car.body; o = o.parent) { o.updateMatrix(); m.premultiply(o.matrix); } const g = q.o.geometry.attributes, nm = new THREE.Matrix3().getNormalMatrix(m); for (let i = 0; i < q.n; i++) { e = Math.max(e, v.fromBufferAttribute(g.position, i).applyMatrix4(m).distanceTo(u.fromBufferAttribute(P, q.at + i))); e = Math.max(e, v.fromBufferAttribute(g.normal, i).applyNormalMatrix(nm).distanceTo(u.fromBufferAttribute(N, q.at + i))); } } return e; };
    const seen = () => { let n = 0; car.group.traverse((o) => { if (o.isMesh && o.visible && o.layers.test(camera.layers)) n++; }); return n; };
    const tri = (k) => w.nets.reduce((a, o) => a + (k && o.userData.nearOnly ? 0 : o.userData.nets[k].index.count / 3), 0);
    let all = 0, shown = 0; car.body.traverse((o) => { if (o.isMesh && !car.grime.includes(o) && !w.nets.includes(o)) all++; }); shown = w.parts.length + w.loose.length;
    Object.assign(out, { all, shown, seen: seen(), off: off(), near: tri(0), far: tri(1), nearOnly: w.nets.filter((o) => o.userData.nearOnly).length });
    const loose = w.loose.length, dents = [{ lx: 0.6, lz: def.len / 2 - 0.2, nx: 0, nz: -1, d: 1.2 }, { lx: 0.9, lz: 0, nx: -1, nz: 0, d: 0.6 }];
    dentCar(car, dents, { glass: 0.4, tyre: [0, 1, 0, 0] });
    const broken = car.body.children.filter((o) => o.material === car.brokenM);
    Object.assign(out, { dented: off(), stays: w.group.position.length(), broken: broken.length, alone: broken.every((o) => o.layers.test(camera.layers)) && w.loose.length === loose + w.parts.filter((q) => q.off).length });
    dentCar(car, [], null, true); Object.assign(out, { whole: off(), back: w.loose.length === loose && w.parts.every((q) => !q.off), again: seen() === out.seen });
    disposeTree(car.group); return out;
  }));
  for (const c of r) {
    expect(c.shown, c.name).toBe(c.all); // no part is left out
    expect(c.seen, c.name).toBeLessThan(32); expect(c.all, c.name).toBeGreaterThan(60);
    for (const k of ["off", "dented", "whole"]) expect(c[k], c.name + " " + k).toBeLessThan(1e-4);
    expect(c.far, c.name).toBeLessThan(c.near * 0.75);
    expect(c.nearOnly, c.name).toBeGreaterThan(0); // the little pictures go in with the rest far away
    expect([c.stays, c.alone, c.back, c.again], c.name).toEqual([0, true, true, true]);
  }
  expect(r.filter((c) => c.broken > 0).length).toBeGreaterThan(20);
  noErrors(page);
});

test("in a race a far car has the coarse net and a near one the fine, and a car with its parts apart costs many times the draw calls", async ({ page }) => {
  await seed(page, { settings: { quality: "mid", rivalCount: 3 } });
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; setPace(0.5); startRace(true); run(5); render(1, 1 / 60);
    const car = RIVALS[0].mesh, g = car.group, calls = () => { renderer.render(scene, camera); return renderer.info.render.calls; }, at = (d) => { camera.position.set(g.position.x, g.position.y + 2, g.position.z + d); camera.lookAt(g.position); const n = calls(); return { small: car.whole.nets.filter((o) => o.userData.nearOnly && o.visible).length, far: car.whole.far, n, net: car.whole.nets.every((o) => o.geometry === o.userData.nets[car.whole.far ? 1 : 0]) }; };
    const near = at(8), far = at(40), again = at(8), old = makeCar(RIVALS[0].def); g.visible = false; const without = calls(); old.group.position.copy(g.position); scene.add(old.group); const apart = calls() - without;
    return { near, far, again, one: again.n - without, apart };
  });
  expect(r.near.small).toBeGreaterThan(0); expect([r.far.small, r.again.small]).toEqual([0, r.near.small]);
  expect(r.near.far).toBe(false); expect(r.far.far).toBe(true); expect(r.again.far).toBe(false);
  expect(r.near.net && r.far.net && r.again.net).toBe(true);
  expect(r.one).toBeLessThan(25); expect(r.apart).toBeGreaterThan(r.one * 3);
  noErrors(page);
});

test("everything in the world is where it belongs, though what stands still is not worked out again", async ({ page }) => {
  await seed(page, { wildlife: true });
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; const out = {};
    // the same as three.js's own way, which works out all of it
    const wrong = () => { const bad = [], v = new THREE.Matrix4(); scene.updateMatrixWorld(); world.traverse((o) => { if (o === world) return; const m = o.matrixAutoUpdate ? v.compose(o.position, o.quaternion, o.scale) : v.copy(o.matrix); m.premultiply(o.parent.matrixWorld); if (m.elements.some((x, i) => Math.abs(x - o.matrixWorld.elements[i]) > 1e-3)) bad.push(o.name || o.type); }); return bad; };
    for (const lv of ["stockholm", "gotakanal", "kiruna"]) {
      setLevel(lv, true); ensureWorld(); startRace(true); out[lv] = [];
      for (let i = 0; i < 4; i++) { run(90); render(1, 1 / 60); out[lv].push(...wrong()); }
      const post = obstacles.find((o) => o.lift && !o.mesh); if (post) { post.lift(true); if (post.mesh) post.mesh.position.y += 1; out[lv].push(...wrong()); post.lift(false); out[lv].push(...wrong()); }
      // something new in a group, and something else in the place of what went
      const g = new THREE.Group(), a = new THREE.Object3D(), b = new THREE.Object3D(); g.add(a); world.add(g); wrong(); g.position.x = 5; out[lv].push(...wrong()); g.remove(a); b.position.y = 3; g.add(b); out[lv].push(...wrong()); world.remove(g); out[lv].push(...wrong());
    }
    return out;
  });
  for (const lv in r) expect(r[lv], lv).toEqual([]);
  noErrors(page);
});
