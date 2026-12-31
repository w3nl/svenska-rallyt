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

test("road and ground tiles keep their grain without repeating broad stains", async ({ page }) => {
  await open(page, "low");
  const tiles = await page.evaluate(() => {
    return ["asphalt", "gravel", "grass", "snow"].map((kind) => {
      const { width, data } = surface(kind).image, block = width / 8;
      // Compare the lightness up close and averaged over an eighth of a tile in each direction.
      let fine = 0, broad = 0;
      for (let y = 0; y < width; y += block) for (let x = 0; x < width; x += block) {
        let sum = 0;
        for (let j = y; j < y + block; j++) for (let i = x; i < x + block; i++) {
          const light = data[4 * (j * width + i) + 2] - 128;
          fine += light * light;
          sum += light;
        }
        broad += (sum / (block * block)) ** 2;
      }
      return { kind, grain: Math.sqrt(fine) / width, patches: Math.sqrt(broad / 64) };
    });
  });
  for (const tile of tiles) {
    expect(tile.grain, tile.kind).toBeGreaterThan(2);
    expect(tile.patches, tile.kind).toBeLessThan(tile.grain * 0.15);
  }
  noErrors(page);
});

test("a wall, a roof or a bale shows no blots that come back in every tile", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    // how much the lightness of one strip of boards or straw changes from one quarter of the tile to the next
    const blots = (kind) => {
      const { width: n, data } = surface(kind).image, b = n / 4; let most = 0;
      for (let x = 0; x < 4; x++) {
        const m = [0, 0, 0, 0].map((_, y) => { let v = 0; for (let j = 0; j < b; j++) for (let i = 0; i < b; i++) v += data[((y * b + j) * n + x * b + i) * 4 + 2]; return v / b / b; });
        most = Math.max(most, Math.max(...m) - Math.min(...m));
      }
      return most;
    };
    return Object.fromEntries(["boards", "straw", "wood", "plaster", "brick"].map((k) => [k, blots(k)]));
  });
  expect(r.boards).toBeLessThan(12.5); expect(r.straw).toBeLessThan(12); expect(r.wood).toBeLessThan(19); expect(r.plaster).toBeLessThan(9.5); expect(r.brick).toBeLessThan(9); // (with the stains: 16, 23, 23, 12 and 12)
  noErrors(page);
});

test("the road's ends and the crowds have real bales: apart, tied with string, two layers across the road", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    level = "haparanda"; buildWorld(level); const ends = []; world.traverse((o) => { if (o.name === "endBales") ends.push(o); });
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), all = ends.map((o) => { const p = []; for (let i = 0; i < o.instanceMatrix.count; i++) { o.getMatrixAt(i, m); p.push(v.setFromMatrixPosition(m).clone()); } return p; });
    return { n: all.map((p) => p.length), off: all.flat().filter((p) => Math.min(Math.hypot(p.x - S[0].x, p.z - S[0].z), Math.hypot(p.x - S[M - 1].x, p.z - S[M - 1].z)) > W / 2 + 6).length, layers: new Set(all[0].map((p) => (p.y - S[0].y).toFixed(1))).size, tri: ends[0].geometry.attributes.position.count / 3 };
  });
  expect(r.n).toHaveLength(2); for (const n of r.n) expect(n).toBeGreaterThan(20);
  expect(r).toMatchObject({ off: 0, layers: 2 }); expect(r.tri).toBeLessThan(200); // cheap enough for hundreds of them
  noErrors(page);
});

test("the picture quality changes how it looks, never where anything stands", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    const out = {}, now = Date.now(); Date.now = () => now; // the animals walk by the clock: the same moment for every build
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

test("shedding valley shadows keeps the same shaders and the full car", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    while (warmLeft()) warmUp(40); // as goRace() does: else a door lamp that comes into view counts as a new shader
    startRace(true); run(240);
    const draw = (n) => {
      setThrift(n); render(1, 1 / 60);
      return { programs: renderer.info.programs.length, full: !me.whole.far, wide: shadowWorld === world };
    };
    draw(0);
    return [draw(0), draw(2), draw(0)];
  });
  expect(r.map((v) => v.wide)).toEqual([true, false, true]);
  expect(r.every((v) => v.full && v.programs === r[0].programs)).toBe(true);
  noErrors(page);
});

test("half-size scenery leaves the dented car sharp and still hides it behind a wall", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    startRace(true); run(240); render(1, 0);
    dentCar(me, [{ lx: 0.6, lz: -C.len / 2, nx: 0, nz: 1, d: 1 }], { glass: 0.4, tyre: [0, 1, 0, 0] });
    const gl = renderer.getContext(), centre = me.group.position.clone();
    centre.y += 0.7;
    camera.position.copy(centre).add(new V3(-Math.sin(st.h) * 6, 0, -Math.cos(st.h) * 6));
    camera.lookAt(centre);
    const pixels = () => {
      drawRoadLook(0);
      const data = new Uint8Array(40 * 24 * 4);
      gl.readPixels(220, 123, 40, 24, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    };
    const full = pixels();
    setPace(0.5);
    const reduced = pixels();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x00ff00 }));
    wall.position.lerpVectors(camera.position, centre, 0.4); scene.add(wall);
    const hidden = pixels();
    camera.position.y += 30; me.group.updateMatrixWorld();
    return { width: gl.drawingBufferWidth, backdrop: roadBackdrop.width, fine: !me.whole.far,
      same: full.every((v, i) => v === reduced[i]), contrast: Math.max(...full) - Math.min(...full),
      green: hidden.every((v, i) => v === (i % 2 ? 255 : 0)), error: gl.getError() };
  });
  expect(r.contrast).toBeGreaterThan(50);
  expect(r).toMatchObject({ width: 480, backdrop: 240, fine: true, same: true, green: true, error: 0 });
  noErrors(page);
});

test("road motion uses consecutive racing frames and resets on camera cuts or reduced motion", async ({ page }) => {
  await seed(page, { settings: { quality: "high", calm: false } });
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    startRace(true); run(4 * 60);
    setThrift(0);
    st.vf = 40;
    const frame = () => {
      camera.position.x += 0.6;
      drawRoadLook(1 / 60);
      return roadPost.world === world && roadPost.uniforms.uMotion.value > 0;
    };
    const first = frame(), next = frame();
    SETTINGS.camera = "low";
    const cut = frame(), afterCut = frame();
    SETTINGS.calm = true;
    const calm = frame();
    SETTINGS.calm = false;
    const back = frame(), moving = frame();
    setThrift(1);
    const slow = frame();
    return { first, next, cut, afterCut, calm, back, moving, slow, glError: renderer.getContext().getError() };
  });
  expect(r).toEqual({ first: false, next: true, cut: false, afterCut: true, calm: false, back: false, moving: true, slow: false, glError: 0 });
  noErrors(page);
});

test("things only a few points large are not drawn, are there again when you come near, and birds always are", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; setLevel("smaland", true); needWorld(); startRace(true); setThrift(0);
    const ball = new THREE.Sphere(), size = (o) => { ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld); return ball.radius / ball.center.distanceTo(camera.position) / (2 * Math.tan(camera.fov * Math.PI / 360)); };
    const look = () => { const out = [], seen = []; world.traverseVisible((o) => { if (o.isMesh && o.layers.mask === 0) out.push(o); else if (o.isMesh && o.layers.mask === 1) seen.push(o); }); return { out, seen }; };
    const s = S[0]; camera.position.set(s.x, s.y + 3, s.z); camera.lookAt(S[20].x, s.y, S[20].z); camera.updateMatrixWorld(); stepSight();
    const a = look(), biggest = Math.max(...a.out.map(size)), birds = life.birds.flatMap((f) => f.birds), one = a.out[0];
    ball.copy(one.geometry.boundingSphere).applyMatrix4(one.matrixWorld); camera.position.copy(ball.center); camera.position.x += ball.radius * 4; camera.updateMatrixWorld(); stepSight();
    const near = one.layers.mask;
    // moving on a little at a time does the same as looking at everything at once
    for (let k = 0; k < 24; k++) { camera.position.x += 1; camera.updateMatrixWorld(); stepSight(); }
    for (let k = 0; k < TINY_PARTS; k++) stepSight();
    const b = look(), late = b.seen.filter((o) => o.frustumCulled && !o.isInstancedMesh && !o.material.isMeshBasicMaterial && !Array.isArray(o.material) && o.geometry.boundingSphere && size(o) < TINY[0] * 0.9 && !birds.some((q) => o.parent === q.g)).length;
    return { many: a.out.length > 100, biggest: biggest <= TINY[0] * 1.001, near, late, birds: birds.length > 0 && birds.every((q) => q.g.children.every((o) => o.layers.mask === 1)), car: me.group.children.length > 0 && me.whole.nets.some((o) => o.layers.mask === 1) };
  });
  expect(r).toEqual({ many: true, biggest: true, near: 1, late: 0, birds: true, car: true });
  noErrors(page);
});

test("the lake reflects the shore from the causeway, but drops the extra pass when slow", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0;
    setLevel("dalsland", true); needWorld(); startRace(true);
    setThrift(0);
    const s = S[Math.floor((T.lake.from * 0.4 + T.lake.to * 0.6) * M)];
    camera.position.set(s.x - s.tx * 6, s.y + 3, s.z - s.tz * 6);
    camera.lookAt(s.x + s.tx * 18, s.y, s.z + s.tz * 18);
    stepMirror();
    const lit = world.userData.mirrors.filter((m) => m.u.uMirrorK.value > 0);
    const bounded = lit.every((m) => m.u.uMirrorT.value.image.width <= 384);
    const first = mirrorVP.clone();
    camera.position.x += 0.2; stepMirror();
    const reused = first.equals(mirrorVP);
    camera.position.x += 4; stepMirror();
    const refreshed = !first.equals(mirrorVP);
    const restored = renderer.getRenderTarget() === null && lit.every((m) => m.mesh.visible);
    // what is too small or out of the mirrored view is not drawn in it, and is back afterwards
    const masks = () => { let n = 0; scene.traverse((o) => { n += o.layers.mask; }); return n; }, I = renderer.info, auto = I.autoReset, cull = mirrorCull, was = masks(); I.autoReset = false;
    const calls = () => { mirrorAge = 9; I.reset(); stepMirror(); return I.render.calls; }, less = calls(); mirrorCull = () => {}; const all = calls(); mirrorCull = cull; I.autoReset = auto;
    const spared = less < all * 0.6 && less > 20, kept = masks() === was && !mirrorLeft.length;
    setThrift(1); stepMirror();
    return { spared, kept, lit: lit.length, bounded, reused, refreshed, restored, skipped: world.userData.mirrors.every((m) => m.u.uMirrorK.value === 0) };
  });
  expect(r).toEqual({ spared: true, kept: true, lit: 1, bounded: true, reused: true, refreshed: true, restored: true, skipped: true });
  noErrors(page);
});

// how many of each tree are drawn, near (in full) and far (the simple shape); the camera at x, z looking at tx, tz
const LOOK_AT = `(x, z, tx, tz) => { camera.position.set(x, groundY(x, z) + 4, z); camera.lookAt(tx, groundY(tx, tz) + 1, tz); camera.updateMatrixWorld(); sun.target.position.set(tx, groundY(tx, tz), tz); sun.position.copy(sun.target.position).add(new V3(...(T.sunAt || [-40, 70, -30]))); sight.dirty = true; stepSight(); }`;

test("a tree is drawn once: with its branches near the camera, simpler further away, and not behind it", async ({ page }) => {
  await open(page, "high");
  const r = await page.evaluate((src) => {
    requestAnimationFrame = () => 0; const at = eval(src), m = new THREE.Matrix4();
    const drawn = () => {
      let full = 0, simple = 0, twice = 0, behind = 0, all = 0; const fwd = new V3(); camera.getWorldDirection(fwd);
      for (const k of life.trees) {
        all += k.n; const seen = new Set(), trunks = [k.near[0], ...k.far];
        for (const im of trunks) for (let i = 0; i < im.count; i++) {
          m.fromArray(im.instanceMatrix.array, i * 16); const e = m.elements, key = e[12] + "," + e[14]; if (seen.has(key)) twice++; seen.add(key);
          if (im === k.near[0]) full++; else simple++;
          if ((e[12] - camera.position.x) * fwd.x + (e[14] - camera.position.z) * fwd.z < -150) behind++;
        }
      }
      return { full, simple, twice, behind, all };
    };
    const a = S[0], b = S[40]; at(a.x, a.z, b.x, b.z); const near = drawn(); at(a.x + 1e5, a.z, b.x + 1e5, b.z);
    return { near, away: drawn() };
  }, LOOK_AT);
  expect(r.near.full).toBeGreaterThan(5);
  expect(r.near.simple).toBeGreaterThan(r.near.full);
  expect(r.near.twice).toBe(0);
  expect(r.near.behind).toBe(0);
  expect(r.near.full + r.near.simple).toBeLessThan(r.near.all * 0.6);
  expect([r.away.full, r.away.simple]).toEqual([0, 0]);
  noErrors(page);
});

test("trees in the distance are pictures of the full tree, and less in full when the game is slow; people out of sight are not drawn", async ({ page }) => {
  await open(page, "mid"); await page.waitForFunction(() => !!figures);
  const r = await page.evaluate((src) => {
    requestAnimationFrame = () => 0; const at = eval(src), a = S[0], b = S[40], out = {}; render(1, 0); at(a.x, a.z, b.x, b.z); renderer.render(scene, camera);
    // every cell of every kind holds a tree: green or brown, and empty beside it
    out.cells = TREE_PICS.map((p) => {
      const n = p.w * p.h * 4, px = new Uint8Array(n); let least = 1, most = 0, dark = 0;
      for (let k = 0; k < PIC_KINDS; k++) for (let v = 0; v < PIC_VIEWS; v++) { renderer.readRenderTargetPixels(p.rt, v * p.w, k * p.h, p.w, p.h, px); let full = 0, light = 0; for (let i = 0; i < n; i += 4) if (px[i + 3] > 128) { full++; light += px[i] + px[i + 1] + px[i + 2]; } const share = full / (p.w * p.h); least = Math.min(least, share); most = Math.max(most, share); if (light / full < 60) dark++; }
      return { least, most, dark };
    });
    const full = () => { sight.dirty = true; stepSight(); return life.trees.reduce((n, k) => n + k.near[0].count, 0); }, pics = () => life.trees.reduce((n, k) => n + k.far[0].count, 0);
    out.full = full(); out.pics = pics(); setThrift(2); out.less = full(); out.more = pics(); setThrift(0);
    const people = () => { stepCrowd(); return life.people.figures.reduce((n, m) => n + (m.userData.show.full ? m.userData.show.full.count : 0) + m.userData.show.far.count, 0); };
    const p = life.people.list.find((q) => !q.go); life.people.grp.visible = true; at(p.x + 12, p.z, p.x, p.z); out.people = people(); at(p.x + 12, p.z, p.x + 500, p.z); out.away = people(); out.all = life.people.list.length;
    return out;
  }, LOOK_AT);
  expect(r.cells.length).toBeGreaterThan(2);
  for (const c of r.cells) { expect(c.least).toBeGreaterThan(0.1); expect(c.most).toBeLessThan(0.9); expect(c.dark).toBe(0); }
  expect(r.pics).toBeGreaterThan(r.full); expect(r.less).toBeLessThan(r.full); expect(r.less + r.more).toBe(r.full + r.pics);
  expect(r.people).toBeGreaterThan(0); expect(r.away).toBeLessThan(r.people); expect(r.people).toBeLessThan(r.all);
  noErrors(page);
});

test("everything in the picture is drawn, on every level and every quality: what is left out is out of sight", async ({ page }) => {
  test.setTimeout(150_000); // it builds every level, and CI draws in software
  await open(page, "mid");
  const r = await page.evaluate((src) => {
    requestAnimationFrame = () => 0; const at = eval(src), out = {}, v = new V3(), keys = Object.keys(LEVELS), Qs = Object.keys(QUALITY);
    keys.forEach((lv, n) => {
      SETTINGS.quality = Qs[n % Qs.length]; sun.castShadow = Q().shadow > 0; buildWorld(lv);
      let missed = 0, inView = 0, drawn = 0, all = 0;
      for (const u of [0.1, 0.45, 0.8]) {
        const a = S[Math.floor(u * M)], b = S[Math.floor(u * M) + 12]; at(a.x, a.z, b.x, b.z); camera.updateProjectionMatrix();
        for (const f of FIELDS) {
          const here = new Set(); for (const d of f.draws) { const A = d.ims[0].instanceMatrix.array; for (let i = 0; i < d.ims[0].count; i++) here.add(A[i * 16 + 12] + "," + A[i * 16 + 13] + "," + A[i * 16 + 14]); drawn += d.ims[0].count; }
          all += f.n;
          for (let i = 0; i < f.n; i++) {
            v.set(f.c[i * 4], f.c[i * 4 + 1], f.c[i * 4 + 2]); const far = v.distanceTo(camera.position), size = f.c[i * 4 + 3];
            if (!size || far > 0.95 * (f.draws[1] && f.draws[1].zone === 3 && !f.draws[2] ? f.full : f.far || SIGHT_FAR[SETTINGS.quality] * Math.sqrt(size)) || far > scene.fog.far) continue;
            v.project(camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) continue;
            inView++; if (!here.has(f.mats[i * 16 + 12] + "," + f.mats[i * 16 + 13] + "," + f.mats[i * 16 + 14])) missed++;
          }
        }
      }
      out[lv] = { missed, inView, share: drawn / all };
    });
    return out;
  }, LOOK_AT);
  for (const lv in r) { expect(r[lv].missed, lv).toBe(0); expect(r[lv].inView, lv).toBeGreaterThan(50); expect(r[lv].share, lv).toBeLessThan(0.6); }
  noErrors(page);
});

test("a road post that is knocked over leaves its row, and a new race puts it back", async ({ page }) => {
  await open(page, "mid");
  const r = await page.evaluate((src) => {
    requestAnimationFrame = () => 0; const at = eval(src), o = obstacles.find((p) => p.kind === "pole" && p.lift), i = nearest(o.x, o.z, 0, M), a = S[(i - 6 + M) % M];
    const count = () => { at(a.x, a.z, o.x, o.z); let n = 0; for (const f of FIELDS) for (const d of f.draws) { const A = d.ims[0].instanceMatrix.array; for (let k = 0; k < d.ims[0].count; k++) if (Math.hypot(A[k * 16 + 12] - o.x, A[k * 16 + 14] - o.z) < 0.01) n++; } return n; };
    const was = count(); o.lift(true); const gone = count(); o.lift(false); return { was, gone, back: count() };
  }, LOOK_AT);
  expect(r.was).toBeGreaterThan(0); expect(r.gone).toBe(0); expect(r.back).toBe(r.was);
  noErrors(page);
});

test("a screen of 120 Hz shows 60 even pictures a second when asked, slower screens all of theirs", async ({ page }) => {
  await open(page, "low");
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; renderer.render = () => {}; const out = {}; let n = 0; const draw = say; say = (...a) => { if (a[0] === "spd") n++; draw(...a); };
    for (const cap of [true, false]) for (const hz of [60, 90, 120, 144]) { SETTINGS.cap60 = cap; last = 0; n = 0; for (let i = 1; i <= hz; i++) tick(i * 1000 / hz); out[hz + (cap ? "" : " all")] = n; }
    return out;
  });
  expect(r).toEqual({ 60: 60, 90: 90, 120: 60, 144: 72, "60 all": 60, "90 all": 90, "120 all": 120, "144 all": 144 });
});

test("the scenery uses generated tiles; 3D models still stand where the simple ones stood", async ({ page }) => {
  const photos = [];
  page.on("request", (req) => { if (new URL(req.url()).pathname.includes("/vendor/textures/")) photos.push(req.url()); });
  await open(page, "high");
  await page.waitForFunction(() => !!figures && !!beasts);
  expect(photos).toEqual([]);
  expect(await page.evaluate(() => [surface("asphalt"), foliage("spruce")].map((tile) => tile.image.data instanceof Uint8Array))).toEqual([true, true]);
  expect(await page.evaluate(() => figures.every((f) => figureTex[f.name].image.width > 0))).toBe(true); // no spectator without a picture: it would be invisible
  const r = await page.evaluate(() => {
    // everybody and everything that moves by the clock at one and the same moment
    const where = () => { stepWork(1e6); for (const p of life.people.list) if (p.go) moveFolk(p, 1e6); return JSON.stringify([obstacles.map((o) => [o.kind, o.x, o.z, o.r]), life.people.list.map((p) => [p.x, p.z]), life.animals.map((a) => a.o.r)]); };
    const F = figures, B = beasts; stepAnimals(1e6); const now = where();
    figures = beasts = null; buildWorld(level); stepAnimals(1e6); const simple = [where(), !!life.people.legs, life.animals.find((x) => !x.o.m).g.children.some((c) => c.name === "beast")];
    figures = F; beasts = B; buildWorld(level); stepAnimals(1e6);
    const count = life.people.figures.reduce((n, m) => n + m.count, 0), a = life.animals.find((x) => !x.o.m), box = new THREE.Box3().setFromObject(a.g);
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
  const r = await page.evaluate(() => CARS.filter((d) => (d.shape.round || d.shape.kit) && d.shape.bumper === "none" && d.shape.lamps !== "round").map((def) => {
    const car = makeCar(def), shell = car.shell[0], near = [], sides = [0, 0];
    shell.geometry.computeBoundingBox(); const box = shell.geometry.boundingBox, lit = car.group.userData.beams.head;
    for (const m of lit) { sides[m.position.x > 0 ? 1 : 0]++; m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().translate(m.position); near.push(b.max.z < box.max.z + 0.03 && b.max.x < box.max.x + 0.03 && b.min.x > box.min.x - 0.03 && m.geometry.attributes.position.count > 6); }
    return { name: def.name, lamps: lit.length, near: near.every(Boolean), even: sides[0] === sides[1] };
  }));
  expect(r.length).toBeGreaterThan(5);
  for (const c of r) expect(c, c.name).toMatchObject({ near: true, even: true });
  expect(r.every((c) => c.lamps >= 2)).toBe(true);
  // the estates with three openings in the nose: two projectors a side, and every part of the car a sound shape
  const trio = await page.evaluate(() => CARS.filter((d) => d.shape.grille === "trio").map((def) => { const car = makeCar(def); let ok = true; car.group.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && (!p.count || !p.array.every(Number.isFinite))) ok = false; }); return [def.name, car.group.userData.beams.head.length, ok]; }));
  expect(trio).toEqual([["Järv", 4, true], ["Säl", 4, true], ["Hermelin", 4, true], ["Rödhake", 4, true]]);
  // no headlight runs back as far as the wheel arch
  const back = await page.evaluate(() => CARS.filter((d) => ["trio", "broad", "c30", "sweep", "slant"].includes(d.shape.lamps)).map((def) => { const car = makeCar(def), rims = carParts.get(def.name + "|lampRim"), z = []; car.group.traverse((m) => { if (m.isMesh && rims.includes(m.geometry)) z.push(new THREE.Box3().setFromObject(m).min.z); }); return [def.name, z.length, +(Math.min(...z) - def.shape.wf - def.shape.r).toFixed(3)]; }));
  expect(back.length).toBeGreaterThan(4); for (const b of back) { expect(b[1], b[0]).toBeGreaterThan(0); expect(b[2], b[0]).toBeGreaterThan(0.04); }
  // the black estate is the silver one with sportier bumpers: the same body, bonnet, wheels, windows and washers
  const base = await page.evaluate(() => ["Säl", "Järv"].map((n) => { const d = CARS.find((c) => c.name === n), { body, cab, wf, wr, r, arch, clam, drop, win, posts } = d.shape, ex = d.extra.split(" "); return JSON.stringify({ body, cab, wf, wr, r, arch, clam, drop, win, posts, len: d.len, wid: d.wid, jets: ex.includes("jets"), washers: ex.includes("washers") }); }));
  expect(base[1]).toBe(base[0]);
  const seal = await page.evaluate(() => { setCar(CARS.findIndex((c) => c.name === "Säl")); return [C.gears.length, C.kmh, ENGINES[C.engine].turbo, ENGINES[C.engine].cyl]; });
  expect(seal).toEqual([6, 240, true, 4]);
});

test("the cars drawn after photos have a real cabin and bumpers that dent with the body and come back whole", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.filter((d) => d.shape.kit || d.shape.cabin).map((def) => {
    const car = makeCar(def), belt = def.shape.cab[0][1], ray = new THREE.Raycaster(); car.group.updateMatrixWorld(true);
    // straight down between the front seats: through the opening in the body, onto the floor or what stands on it
    ray.set(new THREE.Vector3(0, belt + 0.12, Math.min(0.35, def.shape.cab[0][0] - 0.2)), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObjects(car.shell, false)[0];
    // the bumpers reach further than the body, at both ends, and stay within the car's length by a hand
    const box = (m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox; }, b = box(car.shell[0]), all = car.shell.map(box), front = Math.max(...all.map((q) => q.max.z)), rear = Math.min(...all.map((q) => q.min.z));
    const before = car.shell.map((m) => m.geometry.attributes.position.array.slice()), same = () => car.shell.every((m, i) => m.geometry.attributes.position.array.every((v, k) => v === before[i][k])), finite = car.shell.every((m) => m.geometry.attributes.position.array.every(Number.isFinite));
    dentCar(car, [{ lx: 0, lz: front, nx: 0, nz: -1, d: 0.5 }], { glass: 0, tyre: [0, 0, 0, 0] }); const bent = Math.max(...car.shell.map((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.max.z; }).slice(1)), dented = !same();
    dentCar(car, [], null, true);
    return { name: def.name, open: !hit || hit.point.y < belt - 0.2, out: front > b.max.z + 0.02 && rear < b.min.z - 0.02, kit: !!def.shape.kit, fits: Math.abs(front - def.len / 2) < 0.1 && Math.abs(rear + def.len / 2) < 0.1, dented, bent: bent <= front, whole: same(), finite };
  }));
  expect(r.map((c) => c.name).sort()).toEqual(["Lodjur", "Varg", "Älg", "Räv", "Mård", "Falk", "Grönfink", "Örn", "Uggla", "Järv", "Björn", "Gulsparv", "Hjort", "Svala", "Säl", "Tjäder", "Rödhake", "Svan", "Bäver", "Hermelin", "Kungsfiskare", "Igelkott", "Grävling", "Groda", "Vildsvin", "Hare", "Duvhök", "Utter", "Vessla", "Ejder", "Fasan", "Fiskgjuse"].sort());
  for (const c of r) expect(c, c.name).toMatchObject({ open: true, dented: true, bent: true, whole: true, finite: true, ...(c.kit ? { out: true, fits: true } : {}) }); // (those with `cabin` have one without a kit)
});

test("tail lights that climb beside the rear window lie in one smooth curve, whole to their edge, and a cut-out cabin keeps the dark foot's colour", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.filter((d) => ["c30", "pillar"].includes(d.shape.tail) || ["estate", "wagon", "cross"].includes(d.shape.kit)).map((def) => {
    const car = makeCar(def); let rough = 0, seams = 0, area = [0, 0];
    // the biggest red patch on each side: how it catches the light follows its surface, but for a few slivers, and both sides are equally big
    for (const [i, k] of [[0, -1], [1, 1]]) {
      const red = car.body.children.filter((m) => m.material === car.tailM && m.position.x * k > 0.3 && m.geometry.userData.smooth), size = (m) => m.geometry.attributes.position.count, m = red.sort((a, b) => size(b) - size(a))[0], p = m.geometry.attributes.position, n = m.geometry.attributes.normal, v = (q, j) => new THREE.Vector3().fromBufferAttribute(q, j);
      for (let j = 0; j < p.count; j += 3) { const a = v(p, j), f = v(p, j + 1).sub(a).cross(v(p, j + 2).sub(a)); area[i] += f.length() / 2; const l = f.length(); if (l > 1e-9 && f.normalize().dot(v(n, j).add(v(n, j + 1)).add(v(n, j + 2)).normalize()) < 0.5) rough += l / 4; }
      // triangles that meet in a point share its normal there: no facets
      const at = {}; for (let j = 0; j < p.count; j++) { const k = v(p, j).toArray().map((q) => q.toFixed(5)).join(), q = v(n, j); if (at[k] && at[k].dot(q) < 0.99) seams++; at[k] = at[k] || q; }
    }
    const c = car.shell[0].geometry.attributes.color, p = car.shell[0].geometry.attributes.position;
    return { name: def.name, rough: rough / area[0], seams, area, even: Math.abs(area[0] - area[1]) < 1e-3, clad: def.shape.clad !== 2 || (!!c && c.count === p.count && new Set(Array.from(c.array, (q) => q.toFixed(1))).size > 1) };
  }));
  expect(r.map((c) => c.name).sort()).toEqual(["Falk", "Grönfink", "Järv", "Gulsparv", "Säl", "Svan", "Bäver", "Hermelin", "Ejder"].sort());
  for (const c of r) { expect(c, c.name).toMatchObject({ even: true, clad: true, seams: 0 }); expect(c.rough, c.name).toBeLessThan(0.01); expect(c.area[0], c.name).toBeGreaterThan(0.02); }
});

test("the last big saloon: long, black front pillars, a bar of light from lamp to lamp, a V6 and four driven wheels", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Duvhök"), car = makeCar(def); car.group.updateMatrixWorld(true);
    const red = car.body.children.filter((m) => m.material === car.tailM).map((m) => new THREE.Box3().setFromObject(m)), bar = red.find((b) => b.min.x < -0.3 && b.max.x > 0.3), lamps = red.filter((b) => b.max.y > 0.9 && b.max.z - b.min.z > 0.15);
    // from the front quarter onto the pillar beside the windscreen: black, not the car's paint
    const [z1, y1] = def.shape.cab[0], [z2, y2] = def.shape.cab[1], ray = new THREE.Raycaster(new THREE.Vector3(3, (y1 + y2) / 2, (z1 + z2) / 2 - 0.06), new THREE.Vector3(-1, 0, 0)), hit = ray.intersectObjects(car.body.children, false)[0];
    return { longest: CARS.every((c) => c.len <= def.len), bar: !!bar && lamps.length === 2 && lamps.every((b) => (b.min.x > 0 ? b.min.x < bar.max.x : b.max.x > bar.min.x)), pillar: hit.object.material.color.getHex() !== def.col, e: [ENGINES[def.engine].cyl, ENGINES[def.engine].turbo, def.awd, def.gears.length], town: townOf("Duvhök") };
  });
  expect(r).toEqual({ longest: true, bar: true, pillar: true, e: [6, true, true, 6], town: "trollhattan" });
  // its estate sister: the same nose, no bar of red light but a window of its own behind the rear doors, which you can see through
  const est = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Utter"), big = CARS.find((c) => c.name === "Duvhök"), out = {};
    const paint = (d, z, y) => { const car = makeCar(d); car.group.updateMatrixWorld(true); const hit = new THREE.Raycaster(new THREE.Vector3(3, y, z), new THREE.Vector3(-1, 0, 0)).intersectObjects(car.body.children, false)[0]; return !hit.object.material.transparent; };
    out.panes = [[def, 0, 1.25], [def, -0.8, 1.25], [def, -1.75, 1.25], [big, 0, 1.25], [big, -0.8, 1.25]].map(([d, z, y]) => paint(d, z, y)); out.pillar = paint(def, -1.43, 1.22);
    const car = makeCar(def); car.group.updateMatrixWorld(true); out.bar = car.body.children.filter((m) => m.material === car.tailM).some((m) => { const b = new THREE.Box3().setFromObject(m); return b.min.x < -0.3 && b.max.x > 0.3 && b.max.y < 1.1; });
    return { ...out, same: def.shape.grille === big.shape.grille && def.shape.lamps === big.shape.lamps, town: townOf("Utter") };
  });
  expect(est).toEqual({ panes: [false, false, false, false, false], pillar: true, bar: false, same: true, town: "trollhattan" });
});

test("their rivals from the other town: a red saloon with a straight six and its blue estate sister, one nose, each its own tail", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => ["Vessla", "Ejder"].map((n) => {
    const def = CARS.find((c) => c.name === n), car = makeCar(def); car.group.updateMatrixWorld(true);
    const body = new THREE.Box3().setFromObject(car.shell[0]), red = car.body.children.filter((m) => m.material === car.tailM).map((m) => new THREE.Box3().setFromObject(m));
    return { n, town: townOf(n), nose: def.shape.lamps + " " + def.shape.grille, cyl: ENGINES[def.engine].cyl, turbo: ENGINES[def.engine].turbo, awd: !!def.awd, top: +Math.max(...red.filter((b) => b.min.x > 0.3).map((b) => b.max.y)).toFixed(1), on: red.every((b) => b.min.z > body.min.z - 0.06), text: ["nl", "en", "sv"].every((l) => STR["eng_" + def.engine][l] && def.desc[l]) };
  }));
  const both = { town: "goteborg", nose: "slant broad", turbo: true, on: true, text: true };
  expect(r).toEqual([{ ...both, n: "Vessla", cyl: 6, awd: true, top: 1 }, { ...both, n: "Ejder", cyl: 4, awd: false, top: 1.3 }]);
});

test("two big classics: the copper saloon with a tall grille and a straight six, and the midnight blue five-door with a band of light and a wing", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => ["Fasan", "Fiskgjuse"].map((n) => {
    const def = CARS.find((c) => c.name === n), car = makeCar(def); car.group.updateMatrixWorld(true);
    const box = (m) => new THREE.Box3().setFromObject(m), body = box(car.shell[0]), of = (m) => car.body.children.filter((q) => q.material === m).map(box), red = of(car.tailM), lit = of(car.lampM);
    return { n, town: townOf(n), year: def.year, cyl: ENGINES[def.engine].cyl, turbo: ENGINES[def.engine].turbo, front: lit.length === 2 && lit.every((b) => b.max.z > body.max.z - 0.25) && lit[0].min.x * lit[1].min.x < 0,
      band: red.some((b) => b.min.x < -0.4 && b.max.x > 0.4), corners: [-1, 1].every((k) => red.some((b) => (k > 0 ? b.max.x > 0.75 : b.min.x < -0.75))), on: red.every((b) => b.min.z > body.min.z - 0.06), text: ["nl", "en", "sv"].every((l) => STR["eng_" + def.engine][l] && def.desc[l]) };
  }));
  const both = { front: true, corners: true, on: true, text: true };
  expect(r).toEqual([{ ...both, n: "Fasan", town: "goteborg", year: 1973, cyl: 6, turbo: false, band: false }, { ...both, n: "Fiskgjuse", town: "trollhattan", year: 1996, cyl: 4, turbo: true, band: true }]);
});

test("the cream estate has straight sides: no shoulder under the windows, and tail lights of one width up its rear corners", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const look = (name) => {
      const def = CARS.find((c) => c.name === name), car = makeCar(def); car.group.updateMatrixWorld(true);
      // from the side, just under the windows and in the painted frame between them: how far the glasshouse stands back
      const at = (y, z) => new THREE.Raycaster(new THREE.Vector3(3, y + (def.shape.lift || 0), z), new THREE.Vector3(-1, 0, 0)).intersectObjects(car.body.children, false)[0].point.x;
      const size = (m) => m.geometry.attributes.position.count, red = car.body.children.filter((m) => m.material === car.tailM && m.geometry.userData.smooth && m.position.x > 0.3).sort((a, b) => size(b) - size(a))[0], p = red.geometry.attributes.position;
      const wide = (y) => { const x = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) + red.position.y - y) < 0.04) x.push(p.getX(i) * Math.cos(0.52) + p.getZ(i) * Math.sin(0.52)); /* seen from the corner they lie on */ return Math.max(...x) - Math.min(...x); };
      return { step: at(0.84, -1.12) - at(1.0, -1.12), low: wide(0.75), high: wide(1.2) };
    };
    return { cream: look("Gulsparv"), tall: look("Bäver") };
  });
  expect(r.cream.step).toBeLessThan(0.05); expect(r.cream.step).toBeLessThan(r.tall.step - 0.02);
  expect(r.cream.high / r.cream.low, JSON.stringify(r)).toBeGreaterThan(0.75); expect(r.tall.high / r.tall.low).toBeLessThan(0.75);
});

test("the supercar: a twin-turbo V8 behind two seats, the fastest car, low, with four round tail lights and a wing of its own", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Kungsfiskare"), car = makeCar(def), e = ENGINES[def.engine], height = (d) => Math.max(...d.shape.cab.map((q) => q[1]));
    car.group.updateMatrixWorld(true);
    const round = car.body.children.filter((m) => { if (m.material !== car.tailM) return false; const s = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); return Math.abs(s.x / s.y - 1) < 0.1; }).length;
    // straight down on the middle of the back seat: a cushion there, or not; and on the tail, with its wing and without it
    const down = (c, m, x, z) => { c.group.updateMatrixWorld(true); const h = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0)).intersectObjects(m, false); return h.length ? h[0].point.y : 0; };
    const bench = (d) => { const c = makeCar(d); return down(c, c.body.children.filter((m) => m.isMesh && m.material.vertexColors && m.material.side === THREE.DoubleSide), 0, -0.8) > 0.55; };
    const bare = makeCar({ ...def, extra: def.extra.replace("tailwing", "") }), tail = (c) => Math.max(...[-1.9, -2, -2.1, -2.2].map((z) => down(c, c.body.children.filter((m) => m.isMesh), 0.4, z)));
    setCar(CARS.indexOf(def));
    return { back: bench(def), others: CARS.filter((d) => ["Falk", "Säl", "Älg"].includes(d.name)).map(bench), tailwing: tail(car) - tail(bare) > 0.08, cyl: e.cyl, turbo: e.turbo, fastest: CARS.every((c) => c === def || (c.kmh < def.kmh && c.t100 > def.t100)), lowest: CARS.every((c) => c === def || height(c) > height(def)), round, spec: $("spec").textContent, wing: UPGRADES.spoiler.fits(def) };
  });
  expect(r).toEqual({ back: false, others: [true, true, true], tailwing: true, cyl: 8, turbo: true, fastest: true, lowest: true, round: 4, wing: false, spec: "2021 · 320 km/h · 0-100 in 4.2 s · V8 twin-turbo · 6-speed" });
});

test("the two round old ones: wings that stand free of a narrow bonnet, a windscreen in two halves, and tougher than other cars", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => ["Igelkott", "Grävling"].map((name) => {
    const def = CARS.find((c) => c.name === name), car = makeCar(def); car.group.updateMatrixWorld(true);
    const hit = (from, to, list) => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize()).intersectObjects(list, false)[0], every = car.body.children.filter((m) => m.isMesh);
    const wide = (y, z) => { const h = hit([3, y, z], [0, y, z], [car.shell[0]]); return h ? h.point.x : 0; };
    // straight at the middle of the windscreen: something solid there, and glass beside it
    const solid = (x, y, z) => { const h = hit([x, y, z], [x, y, 0], every); return !!h && !h.object.material.transparent; };
    const seen = (x) => [1.22, 1.26, 1.3, 1.34, 1.38, 1.42].filter((y) => !solid(x, y, -5)).length; // how much of the back is window there
    const size = new THREE.Box3().setFromObject(car.group).getSize(new THREE.Vector3());
    // the same hit against a wall, with this car and with one as it comes
    const hurt = (d) => { const was = C; C = d; repairCar(); damage(8, 1, { px: st.x + Math.sin(st.h) * 2, pz: st.z + Math.cos(st.h) * 2, nx: -Math.sin(st.h), nz: -Math.cos(st.h) }, carBody(C)); const f = 1 - carHealth(); C = was; repairCar(); return f; };
    let ok = true; car.group.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && !p.array.every((v) => Number.isFinite(v) && Math.abs(v) < 4)) ok = false; });
    return { name, wing: wide(0.82, 1.36), bonnet: wide(0.95, 1.36), post: solid(0, 1.25, 5), glass: !solid(0.25, 1.25, 5), middle: seen(0.2), side: seen(0.5), high: size.y, ok, softer: hurt(def) / hurt({ ...def, soft: 1 }), rack: UPGRADES.rack.fits(def), home: HOME_CARS.goteborg.includes(name) };
  }));
  for (const c of r) { expect(c, c.name).toMatchObject({ post: true, glass: true, ok: true, home: true }); expect(c.bonnet).toBeLessThan(c.wing - 0.1); expect(c.softer).toBeLessThan(0.9); }
  const [round, van] = r;
  expect(round.side).toBe(0); expect(round.middle).toBeGreaterThan(0); // a small rear window
  expect(van.side).toBeGreaterThan(3); expect(van.high).toBeGreaterThan(round.high + 0.3); // windows in both rear doors, a load on the roof
  expect([round.rack, van.rack]).toEqual([true, false]);
});

test("the first little one: wheels half covered, a rear window like a letterbox, the slowest car, and a two-stroke that smokes blue", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Groda"), car = makeCar(def); car.group.updateMatrixWorld(true);
    // from the side at a height above the wheel's middle: the body first, not the tyre
    const covered = (d, c, z) => { const y = d.shape.r + 0.18, h = new THREE.Raycaster(new THREE.Vector3(3, y, z), new THREE.Vector3(-1, 0, 0)).intersectObject(c.group, true).filter((q) => q.object.name !== "under")[0]; return h.object === c.shell[0]; };
    const other = CARS.find((c) => c.name === "Lodjur"), oc = makeCar(other); oc.group.updateMatrixWorld(true);
    const every = car.body.children.filter((m) => m.isMesh), glass = (x) => [1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.28].filter((y) => new THREE.Raycaster(new THREE.Vector3(x, y, -5), new THREE.Vector3(0, 0, 1)).intersectObjects(every, false)[0].object.material.transparent).length;
    // its smoke: blue, from the tail, more under gas; none from another car
    const real = window.puff, smoke = (d, gas) => { const got = []; window.puff = (x, z, a, colour) => got.push([z, colour]); for (let i = 0; i < 2000; i++) oilSmoke({ x: 0, y: 0, z: 0 }, 0, d, gas, 1 / 60); window.puff = real; return got; };
    const idle = smoke(def, 0), pull = smoke(def, 1), e = ENGINES[def.engine], c = new THREE.Color(pull[0][1]);
    setCar(CARS.indexOf(def));
    return { front: covered(def, car, def.shape.wf), rear: covered(def, car, def.shape.wr), open: covered(other, oc, other.shape.wf), middle: glass(0.2), side: glass(0.52), slowest: CARS.every((q) => q === def || (q.kmh > def.kmh && q.t100 < def.t100)), more: pull.length > idle.length * 2 && idle.length > 0, tail: pull.every(([z]) => z < -1.5), blue: c.b > c.r, none: smoke(other, 1).length, note: engineNote(e, 3000), four: engineNote(ENGINES.i4, 3000), spec: $("spec").textContent };
  });
  expect(r).toMatchObject({ front: true, rear: true, open: false, side: 0, slowest: true, more: true, tail: true, blue: true, none: 0, note: 100, four: 100, spec: "1950 · 105 km/h · 0-100 in 32.0 s · two-cylinder two-stroke · 3-speed · Trollhättan" });
  expect(r.middle).toBeGreaterThan(0);
});

test("clear tail lights burn red only with the lights on", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const car = makeCar(CARS.find((d) => d.shape.ice === 2)), was = T.lamps, red = () => { car.body.children.forEach((m) => m.onBeforeRender()); return car.body.children.filter((m) => m.material === car.tailM && m.visible).length; };
    T.lamps = 0; headLight.intensity = 0; const day = red(); T.lamps = 1; const night = red(); T.lamps = was; return { day, more: night - day };
  });
  expect(r.day).toBeGreaterThan(2); expect(r.more).toBe(2);
});

test("the classics' tail lights lie on the body, the heads stay under the roof and you look out through the side windows", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => CARS.filter((d) => d.shape.old).map((def) => {
    const car = makeCar(def); car.group.updateMatrixWorld(true);
    const box = (m) => new THREE.Box3().setFromObject(m), b = box(car.shell[0]), off = def.shape.lift || 0, near = (q) => q.min.z > b.min.z - 0.04 && q.max.x < b.max.x + 0.03 && q.min.x > b.min.x - 0.03;
    const tail = car.body.children.filter((m) => m.material === car.tailM).map(box), roof = box(car.shell[1]);
    const heads = car.body.children.filter((m) => m.isMesh && m.geometry.type === "SphereGeometry" && Math.abs(m.geometry.parameters.radius - 0.165) < 1e-6 && Math.abs(m.position.x) === 0.34 && m.material !== car.lampM).map(box);
    // a line across the car at the height of the windows meets nothing painted beside the driver
    const y = def.shape.cab[0][1] + 0.12 + off, ray = new THREE.Raycaster(new THREE.Vector3(3, y, 0), new THREE.Vector3(-1, 0, 0)), hit = ray.intersectObjects(car.body.children, true)[0];
    let ok = true; car.group.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && (!p.count || !p.array.every(Number.isFinite))) ok = false; });
    return { name: def.name, tails: tail.length, near: tail.every(near), heads: heads.length === 2 && heads.every((q) => q.max.y < roof.max.y - 0.01), window: hit.object.material.transparent === true, ok };
  }));
  expect(r.map((c) => c.name).sort()).toEqual(["Lodjur", "Varg", "Älg", "Räv", "Örn", "Uggla", "Hjort", "Igelkott", "Grävling", "Groda", "Vildsvin", "Hare", "Fasan", "Fiskgjuse"].sort());
  for (const c of r) { expect(c, c.name).toMatchObject({ near: true, heads: true, window: true, ok: true }); expect(c.tails).toBeGreaterThanOrEqual(2); }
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
test("the big saloon: a boot behind an upright rear window, four doors, and a tail that comes round under gas in a bend", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Vildsvin"), car = makeCar(def); car.group.updateMatrixWorld(true);
    const every = car.body.children.filter((m) => m.isMesh), down = (z) => new THREE.Raycaster(new THREE.Vector3(0.3, 3, z), new THREE.Vector3(0, -1, 0)).intersectObjects(every, false)[0].point.y;
    const back = [1.05, 1.12, 1.2, 1.29].map((y) => new THREE.Raycaster(new THREE.Vector3(0.2, y, -5), new THREE.Vector3(0, 0, 1)).intersectObjects(every, false)[0]);
    let ok = true; car.group.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && !p.array.every((v) => Number.isFinite(v) && Math.abs(v) < 4)) ok = false; });
    // the same bend at the same speed: how far the car slides sideways, with the gas down and without
    heightAt = () => 0; windNow = () => ({ x: 0, z: 0, ms: 0 }); waterAt = () => null; collideStep = () => null;
    const slip = (slide, gas, steer) => {
      startRace(true); C = Object.assign({}, def, { slide }); run(200);
      const s = S[30]; Object.assign(st, { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz), vx: s.tx * 20, vz: s.tz * 20, air: 0, steer: 0, w: 0, idx: 30, running: true });
      let most = 0; for (let i = 0; i < 40; i++) { input.gas = gas; input.steer = steer; input.brake = 0; stepCar(1 / 60); most = Math.max(most, Math.abs(st.vx * Math.cos(st.h) - st.vz * Math.sin(st.h))); } return most;
    };
    return { ok, roof: down(-0.5), boot: down(-1.9), glass: back.every((h) => h.object.material.transparent), lean: back[3].point.z - back[0].point.z, doors: def.shape.doors, home: HOME_CARS.goteborg.includes(def.name),
      gas: slip(def.slide, 1, 1), plain: slip(0, 1, 1), off: slip(def.slide, 0, 1), offPlain: slip(0, 0, 1), straight: slip(def.slide, 1, 0) };
  });
  expect(r).toMatchObject({ ok: true, glass: true, doors: 4, home: true });
  expect(r.roof - r.boot).toBeGreaterThan(0.35); expect(r.lean).toBeLessThan(0.2);
  expect(r.gas).toBeGreaterThan(r.plain * 1.15); expect(r.off).toBeCloseTo(r.offPlain, 6); expect(r.straight).toBeLessThan(0.1);
});
test("the small hatchback with a belt drive: yellow lamps, a sloping tailgate you see through, no gears, and as fast backwards as forwards", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const def = CARS.find((c) => c.name === "Hare"), car = makeCar(def); car.group.updateMatrixWorld(true);
    const every = car.body.children.filter((m) => m.isMesh), back = [1.1, 1.17, 1.24].map((y) => new THREE.Raycaster(new THREE.Vector3(0.2, y, -5), new THREE.Vector3(0, 0, 1)).intersectObjects(every, false)[0]);
    let ok = true; car.group.traverse((m) => { const p = m.isMesh && m.geometry.attributes.position; if (p && !p.array.every((v) => Number.isFinite(v) && Math.abs(v) < 4)) ok = false; });
    const fallen = every.filter((m) => { const b = new THREE.Box3().setFromObject(m); return b.max.y < 0.2 && b.max.x - b.min.x > 0.8 && m.name !== "under"; }).length; // nothing lies on the road under it
    heightAt = () => 0; windNow = () => ({ x: 0, z: 0, ms: 0 }); waterAt = () => null; collideStep = () => null;
    // four seconds of full gas, or of the brake from standstill: the speed, the revs and what the HUD says
    const go = (name, gas, brake) => {
      setCar(CARS.findIndex((c) => c.name === name)); startRace(true); run(200);
      const s = S[30]; Object.assign(st, { x: s.x, z: s.z, h: Math.atan2(s.tx, s.tz), vx: 0, vz: 0, vf: 0, air: 0, steer: 0, w: 0, idx: 30, running: true });
      const revs = [], gears = new Set(); for (let i = 0; i < 240; i++) { Object.assign(input, { gas, brake, steer: 0, hand: false }); stepCar(1 / 60); driveTrain(1 / 60); revs.push(st.rpm); gears.add(st.gear); }
      render(1, 1 / 60); return { v: st.vf, revs, gears: gears.size, hud: $("gear").textContent[0], spec: $("spec").textContent };
    };
    const f = go("Hare", 1, 0), b = go("Hare", 0, 1), other = go("Varg", 0, 1), red = ENGINES[def.engine].red;
    const drops = f.revs.slice(30).filter((v, i, a) => i && v < a[i - 1] - 1).length, gr = gearing(def);
    return { ok, fallen, glass: back.every((h) => h.object.material.transparent), lean: back[2].point.z - back[0].point.z, f: f.v, b: b.v, other: other.v, gears: f.gears, hud: [f.hud, b.hud], spec: f.spec, belt: t("cvt"), drops,
      early: f.revs[60] / red, late: f.revs[239] / red, top: beltRevs(gr, def.kmh / 3.6, 1) / red, rest: roadRevs(gr, 0), idle: gr.e.idle, away: AWAY_CARS.includes("Hare") };
  });
  expect(r).toMatchObject({ ok: true, glass: true, gears: 1, hud: ["D", "R"], drops: 0, away: true, rest: r.idle });
  expect(r.fallen).toBe(0); expect(r.lean).toBeGreaterThan(0.15); expect(r.spec).toContain(r.belt);
  expect(r.f).toBeGreaterThan(14); expect(r.b).toBeLessThan(-14); expect(Math.abs(r.f + r.b)).toBeLessThan(0.8); expect(r.other).toBeGreaterThan(-10.5);
  expect(r.early).toBeGreaterThan(0.7); expect(r.late).toBeLessThan(0.98); expect(r.top).toBeCloseTo(0.97, 2);
});

test("a car's bumpers and strips show their outside, also where a wheel arch reaches into the corner", async ({ page }) => {
  await seed(page);
  const r = await page.evaluate(() => {
    const real = sweepGeo, wrong = []; let name = "", n = 0;
    // the way a strip's faces look, as drawn (the order of their corners), against the way out along its path
    const out = (path, g) => { const p = g.attributes.position.array; let sum = 0;
      for (let i = 0; i < p.length; i += 9) {
        const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
        const x = p[i], z = p[i + 2]; let near = path[0], d = Infinity; for (const q of path) { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < d) { d = e; near = q; } }
        sum += (u[1] * v[2] - u[2] * v[1]) * near[2] + (u[0] * v[1] - u[1] * v[0]) * near[3];
      } return sum; };
    sweepGeo = (path, sec) => { const g = real(path, sec); n++; if (out(path, g) <= 0) wrong.push(name); return g; };
    try { for (const c of CARS) { name = c.name; makeCar(c, "X"); } } finally { sweepGeo = real; }
    return { n, wrong: [...new Set(wrong)] };
  });
  expect(r.n).toBeGreaterThan(40);
  expect(r.wrong).toEqual([]);
});

test("no pattern over a painted front, and brick has courses", async ({ page }) => {
  await seed(page, { settings: { quality: "high", autoQuality: false } });
  const r = await page.evaluate(() => {
    const front = facadeMat("house", 0), tex = surface("brick"), S = tex.image.width, d = tex.image.data;
    // sixteen courses, each with a joint that is darker than its bricks (lightness, in blue, per row)
    const row = (y) => { let n = 0; for (let x = 0; x < S; x++) n += d[(y * S + x) * 4 + 2]; return n / S; }, h = S / 16;
    const courses = Array.from({ length: 16 }, (_, k) => row(k * h) < row(k * h + h / 2) - 5).filter(Boolean).length;
    return { pattern: "LK_TEX" in front.defines, painted: !!front.map, courses };
  });
  expect(r).toEqual({ pattern: false, painted: true, courses: 16 });
});

test("shadows nobody sees are not drawn: less work, the very same picture, also on a steep slope and with a low sun", async ({ page }) => {
  test.setTimeout(240000); // (it draws with shadows, in software)
  await seed(page, { settings: { quality: "mid", autoQuality: false, smooth: false, rivalCount: 0, sound: false } });
  const r = await page.evaluate(() => {
    requestAnimationFrame = () => 0; renderer.setSize(480, 270, false); const out = [];
    for (const [level, u] of [["smaland", 0.3], ["stekenjokk", 0.6], ["riksgransen", 0.4]]) {
      setLevel(level, true); needWorld(); const i = Math.floor(u * M), s = S[i], n = S[i + 12];
      for (const turn of [0, 1.6, 3.1]) {
        const a = Math.atan2(n.x - s.x, n.z - s.z) + turn; camera.position.set(s.x, s.y + 4, s.z); camera.lookAt(s.x + Math.sin(a) * 30, s.y + 1, s.z + Math.cos(a) * 30); camera.updateMatrixWorld();
        const sa = sun.position.clone().sub(sun.target.position); sun.target.position.set(s.x, s.y, s.z); sun.position.copy(sun.target.position).add(sa); sun.target.updateMatrixWorld();
        const pics = [true, false].map((all) => {
          sight.all = all; sight.dirty = true; stepSight(); renderer.info.autoReset = false; renderer.info.reset(); renderer.render(scene, camera);
          const gl = renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { px, tri: renderer.info.render.triangles };
        });
        let off = 0; for (let k = 0; k < pics[0].px.length; k += 4) if (Math.abs(pics[0].px[k] - pics[1].px[k]) + Math.abs(pics[0].px[k + 1] - pics[1].px[k + 1]) > 10) off++;
        out.push({ level, turn, off, less: pics[0].tri - pics[1].tri });
      }
    }
    sight.all = false; return out;
  });
  for (const o of r) { expect(o.off, `${o.level}, turned ${o.turn}: points that differ`).toBeLessThan(5); expect(o.less, o.level).toBeGreaterThanOrEqual(0); }
  expect(r.filter((o) => o.level === "smaland").reduce((n, o) => n + o.less, 0)).toBeGreaterThan(5000);
});
