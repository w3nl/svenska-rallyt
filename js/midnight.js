// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: Riksgränsen under the midnight sun, called from buildWorld() in world.js: the road cut through snow higher
// than a car (cuts in LEVELS), snow galleries over it (galleries), meltwater running across it (melt), ice floes on the lakes
// (floes), a chairlift with skiers (lift) and the border cairn at the finish (cairn). Nothing here uses rnd() (ownRnd() from
// the seed), and no obstacle depends on a setting.

const GALLERY_H = 7.8, MELT_LONG = 3.4, MELT_REACH = 26, LIFT_MS = 2.2, LIFT_GAP = 13; // metres the snow stands behind a gallery; half the width of a stream over the road, how far it is drawn beside the road; the lift's speed and the metres between two chairs
let snowCut = [null, null]; // how high the snow stands beside each road sample: [on the left (−n), on the right (+n)]
let meltSpots = [];

// before the land is made: the height of the snow per sample and side, running down over some 35 m at both ends
function cutsPlan(sm) {
  snowCut = [new Float32Array(M), new Float32Array(M)]; meltSpots = [];
  const lay = (a, b, side, h) => {
    const i0 = Math.round(a * M), i1 = Math.round(b * M), e = sm(35);
    for (let i = Math.max(1, i0 - e); i <= Math.min(M - 2, i1 + e); i++) {
      const out = i < i0 ? i0 - i : i > i1 ? i - i1 : 0, v = h * (1 - smooth01(out / e)) * (1 + 0.07 * Math.sin(i * 0.05) + 0.03 * Math.sin(i * 0.17));
      for (const k of side ? [side] : [-1, 1]) { const S2 = snowCut[k > 0 ? 1 : 0]; S2[i] = Math.max(S2[i], v); }
    }
  };
  for (const [a, b, side, h] of T.cuts || []) lay(a, b, side, h);
  for (const [a, b, side] of T.galleries || []) lay(a, b, side, GALLERY_H);
  for (const [u, side] of T.melt || []) meltSpots.push({ i: Math.round(u * M), side });
}
// what the snow adds to the land d metres from the road, near sample i: straight up behind the verge, level for some metres, then
// thinning out. (mesh: the land's own coarse mesh comes up further back, under the sheet that placeCuts() lays.)
function cutLand(x, z, d, i, mesh) {
  if (d > W / 2 + 56 || d < W / 2 + 3.5) return 0;
  const s = S[i], h = snowCut[(x - s.x) * s.nx + (z - s.z) * s.nz > 0 ? 1 : 0][i];
  if (!h) return 0;
  const v = h * (1 - smooth01((d - W / 2 - 13) / 42));
  return mesh ? v * smooth01((d - W / 2 - 13) / 13) - 0.25 * Math.min(1, h) : v * smooth01((d - W / 2 - 3.5) / 0.7);
}
// where old snow still lies on the fell, 0 … 1: in hollows of a slow pattern, more of it higher up (up: metres above the tree line)
function oldSnow(x, z, up) {
  const n = Math.sin(x * 0.021 + T.seed) * Math.sin(z * 0.026 - x * 0.008) + 0.55 * Math.sin(x * 0.052 - z * 0.037 + 2) + 0.25 * Math.sin((x + z) * 0.11);
  return smooth01((n - 0.6 + Math.max(-0.5, Math.min(0.75, up / 70))) / 0.3);
}

// a sheet of cross-sections along the road: prof(i) gives [[d, y, colour], …], y above the road; samples where it gives nothing are left out
function roadSheet(from, to, prof, material, name, add) {
  const pos = [], col = [], idx = [], c = new THREE.Color(); let row = 0, n = 0;
  for (let i = from; i <= to; i++) {
    const s = S[i], P = prof(i); if (!P) { row = 0; continue; }
    n = P.length;
    for (const [d, y, k] of P) { pos.push(s.x + s.nx * d, s.y + y, s.z + s.nz * d); c.set(k); col.push(c.r, c.g, c.b); }
    if (row++) { const B = pos.length / 3 - n, A = B - n; for (let j = 0; j < n - 1; j++) idx.push(A + j, B + j, A + j + 1, A + j + 1, B + j, B + j + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = add(new THREE.Mesh(g, material)); m.name = name; m.castShadow = m.receiveShadow = true; return m;
}

// The walls of snow: a straight face as the snow blower left it, with the winter's layers in it (each storm white, the dust of each
// thaw a grey line), and a sheet over its top that runs out into the land; tall sticks on top show where the road is
function* placeCuts(step, add) {
  const FACE = 14, face = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "snow", tm: 2.4, tn: 1.3, round: true }), sticks = [], r = ownRnd(T.seed + 61);
  const white = 0xf3f6fb, layers = Array.from({ length: 40 }, () => (r() < 0.3 ? 0x98a0aa : r() < 0.4 ? 0xc3d6e6 : 0xf1f5fa));
  for (const k of [-1, 1]) {
    const H = snowCut[k > 0 ? 1 : 0], cut = (i) => H[i] > 0.15;
    const at = (i, d) => { const s = S[i]; return groundY(s.x + s.nx * d * k, s.z + s.nz * d * k) - s.y; };
    roadSheet(1, M - 2, (i) => {
      if (!cut(i)) return null;
      const top = at(i, W / 2 + 4.4), P = [];
      for (let j = 0; j <= FACE; j++) { const f = j / FACE; P.push([(W / 2 + 3.35 + 0.75 * f * f + 0.07 * Math.sin(i * 0.9 + j * 2.1)) * k, -0.3 + (top + 0.3) * f, layers[Math.round(j + (i * step) / 130) % 40]]); }
      for (const d of [5, 7, 10, 14, 19, 24]) P.push([(W / 2 + d) * k, at(i, W / 2 + d) + 0.12, white]);
      P.push([(W / 2 + 29) * k, at(i, W / 2 + 29) - 0.9, white]);
      return P;
    }, face, "snowCut", add);
    yield;
    for (let i = 2; i < M - 3; i += 2) {
      if (H[i] < 0.7) continue;
      const s = S[i], d = (W / 2 + 5) * k;
      obstacles.push({ x: s.x + s.nx * d, z: s.z + s.nz * d, r: step * 1.15 + 1.4, kind: "snowbank", hx: 1.4, hz: step * 1.15, rot: Math.atan2(s.tx, s.tz) });
      if (i % Math.round(22 / step / 2) === 0 && H[i] > 2) { const e = (W / 2 + 5.4) * k, x = s.x + s.nx * e, z = s.z + s.nz * e; sticks.push([x, groundY(x, z), z, 0]); }
    }
  }
  crowdOf(add, mergeGeo([[new THREE.CylinderGeometry(0.035, 0.045, 2.6, 6).translate(0, 1.2, 0), 0xe8641c], [new THREE.CylinderGeometry(0.045, 0.045, 0.3, 6).translate(0, 2.1, 0), 0xf4f1ea]]), mat(0xffffff, { vertexColors: true }), sticks).name = "snowSticks";
}

// The snow galleries (galleries [[from, to, side], …]; side: where the snow leans on them, 1 right, −1 left): a wall on that side, a
// roof with snow on it, and pillars with a low wall on the other side, through which the sun shines in. They count as a tunnel
// for the camera and the sound (tunnelK), but not in darkness.
function* placeGalleries(step, add) {
  const wall = W / 2 + 2, grey = 0xa9a59d, conc = mat(0xffffff, { vertexColors: true, tex: "asphalt", tm: 3, side: THREE.DoubleSide, round: true }), snowM = mat(0xffffff, { vertexColors: true, tex: "snow", tm: 3, side: THREE.DoubleSide, round: true });
  const posts = [], beams = [], every = Math.max(1, Math.round(5 / step));
  for (const [a, b, k] of T.galleries) {
    const i0 = Math.round(a * M), i1 = Math.round(b * M);
    roadSheet(i0, i1, () => [[-wall - 0.6, 6.7, grey], [-wall - 0.6, 6.35, grey], [wall, 7.15, 0x8f8b84], [wall, -0.4, grey]].map(([d, y, c]) => [d * k, y, c]), conc, "gallery", add);
    roadSheet(i0, i1, () => [[-wall - 0.2, -0.4, grey], [-wall - 0.2, 0.85, grey], [-wall + 0.2, 0.85, grey], [-wall + 0.2, -0.4, grey]].map(([d, y, c]) => [d * k, y, c]), conc, "galleryParapet", add);
    roadSheet(i0, i1, (i) => { const s = S[i], q = (d) => groundY(s.x + s.nx * d * k, s.z + s.nz * d * k) - s.y; return [[-wall - 0.75, 6.65], [-wall - 0.5, 7.15 + 0.1 * Math.sin(i * 0.7)], [-3, 7.75 + 0.1 * Math.sin(i * 0.3)], [3, 8.1], [wall + 1.6, Math.max(8, q(wall + 2.6) + 0.15)], [wall + 6, q(wall + 6) + 0.2]].map(([d, y]) => [d * k, y, 0xf3f6fb]); }, snowM, "galleryRoof", add);
    for (let i = i0; i <= i1; i += every) {
      const s = S[i], rot = Math.atan2(s.tx, s.tz), d = -(wall + 0.1) * k;
      posts.push([s.x + s.nx * d, s.y - 0.4, s.z + s.nz * d, rot]);
      beams.push([s, rot, k]);
    }
    for (const [i, out] of [[i0, -1], [i1, 1]]) { // a frame at each end
      const s = S[i], g = new THREE.Group(), box = (w, h, x, y, tilt = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.9), mat(0x9a968e, { tex: "asphalt", tm: 3 })); m.position.set(x * -k, y, 0); m.rotation.z = tilt; m.castShadow = true; g.add(m); };
      box(1.6, 8.6, wall + 0.7, 3.6); box(0.7, 7.4, -wall - 0.3, 3); box(wall * 2 + 2, 0.8, 0, 7.2, 0.055 * -k);
      g.position.set(s.x + s.tx * out * 0.3, s.y, s.z + s.tz * out * 0.3); g.rotation.y = Math.atan2(s.tx, s.tz); g.name = "galleryFrame"; add(g);
    }
    for (let i = i0; i <= i1; i++) { tunnelK[i] = 1; darkK[i] = 0.35 * Math.min(1, Math.min(i - i0, i1 - i) * step / 12); shelterK[i] = 0.8; }
    for (let i = i0; i <= i1; i += 2) for (const q of [-1, 1]) { const s = S[i], d = (wall + 0.6) * q; obstacles.push({ x: s.x + s.nx * d, z: s.z + s.nz * d, r: step * 1.15 + 0.7, kind: "wall", hx: 0.6, hz: step * 1.15, rot: Math.atan2(s.tx, s.tz) }); }
    yield;
  }
  const g = new THREE.BoxGeometry(0.5, 7, 0.6); g.translate(0, 3.5, 0);
  crowdOf(add, g, mat(0x9a968e, { tex: "asphalt", tm: 3 }), posts).name = "galleryPosts";
  const bm = add(new THREE.InstancedMesh(new THREE.BoxGeometry(wall * 2 + 0.6, 0.4, 0.4), mat(0x8a867e, { tex: "asphalt", tm: 3 }), beams.length)); bm.name = "galleryBeams";
  beams.forEach(([s, rot, k], i) => { dummy.position.set(s.x, s.y + 6.55, s.z); dummy.rotation.set(0, rot, 0); dummy.rotateZ(-0.055 * k); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); bm.setMatrixAt(i, dummy.matrix); });
}

// Meltwater over the road (melt [[lap fraction, side it comes from], …]): a shallow stream across it, that drags at the wheels and
// takes half their grip as you splash through
function placeMelt(step, add) {
  const water = waterMat(0x4d6f80, { transparent: true, opacity: 0.78, polygonOffset: true, polygonOffsetFactor: -3 }), foam = mat(0xf2f7fa, { transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -5, side: THREE.DoubleSide });
  const sheet = (m, a, b, n, name, lift) => { // a (o) and b (o): its two edges along the road at o metres across it
    const pos = [], idx = []; let q = 0;
    for (let o = -MELT_REACH; o <= MELT_REACH; o += 1, q++) for (let j = 0; j <= n; j++) {
      const s = S[m.i], t = a(o) + (b(o) - a(o)) * j / n, x = s.x + s.nx * o + s.tx * t, z = s.z + s.nz * o + s.tz * t;
      pos.push(x, heightAt(x, z, m.i) + (Math.abs(o) > MELT_REACH - 2 ? -0.3 : lift), z);
      if (q && j) { const B = q * (n + 1) + j, A = B - n - 1; idx.push(A - 1, B - 1, A, A, B - 1, B); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const o = add(new THREE.Mesh(g, name === "melt" ? water : foam)); o.name = name; o.receiveShadow = true; o.renderOrder = name === "melt" ? 4 : 5;
  };
  for (const m of meltSpots) {
    const wide = (o) => MELT_LONG * (Math.abs(o) < W / 2 + 2 ? 1 : 0.62 + 0.38 * Math.max(0, 1 - (Math.abs(o) - W / 2 - 2) / 5)), bend = (o) => 1.1 * Math.sin(o * 0.21 + m.i), rag = (o, p) => 0.3 * Math.sin(o * 1.3 + p) + 0.18 * Math.sin(o * 2.9 + p);
    sheet(m, (o) => bend(o) - wide(o) + rag(o, 1), (o) => bend(o) + wide(o) + rag(o, 4), 5, "melt", 0.18);
    for (const [p, f] of [[1, -1], [4, 1], [7, 0.25]]) sheet(m, (o) => bend(o) + f * wide(o) + rag(o, p) - 0.1, (o) => bend(o) + f * wide(o) + rag(o, p) + 0.12 + 0.1 * Math.sin(o * 4.1 + p), 1, "meltFoam", 0.2);
  }
}
// whether a car at (x, z) near sample i has its wheels in a stream over the road
function meltAt(x, z, i) {
  for (const m of meltSpots) {
    if (Math.abs(m.i - i) > 12) continue;
    const s = S[m.i], dx = x - s.x, dz = z - s.z;
    if (Math.abs(dx * s.tx + dz * s.tz) < MELT_LONG + 0.8 && Math.abs(dx * s.nx + dz * s.nz) < W / 2 + 3.5) return true;
  }
  return false;
}

// Ice floes on the black lakes, in fields where a slow pattern of the place is high: on the small ones, and on the big
// one (big: its box, k(x, z) 0 … 1 how far out a point lies, y its water)
function placeFloes(lakesNow, big, add) {
  const r = ownRnd(T.seed + 67), list = [];
  const put = (x, z, y, q) => { if (!list.some((f) => Math.hypot(f[0] - x, f[2] - z) < (f[4] + q) * 0.98)) list.push([x, y, z, r() * 6.28, q, 0.8 + r() * 0.35]); };
  for (const l of lakesNow) for (let n = 0; n < 46; n++) { const q = 0.5 + r() ** 2 * 2.6, a = r() * 6.28, d = Math.sqrt(r()) * (l.r - q - 1.5); put(l.x + Math.cos(a) * d, l.z + Math.sin(a) * d, l.y + 0.1, q); }
  if (big) for (let n = 0; n < 5000 && list.length < 900; n++) {
    const x = big.x0 + r() * (big.x1 - big.x0), z = big.z0 + r() * (big.z1 - big.z0), q = 0.6 + r() ** 2.5 * 6;
    if (Math.sin(x * 0.031 + 1) + Math.sin(z * 0.035 - x * 0.012) < 0.1 || big.k(x, z) < 0.6 || waterAt(x, z) == null || roadDist(x, z) < W / 2 + 13 + q) continue;
    put(x, z, big.y, q);
  }
  const N = 11, top = [], rim = [], out = []; for (let i = 0; i < N; i++) { const a = i / N * 6.28, q = 0.82 + r() * 0.18; out.push([Math.cos(a) * q, Math.sin(a) * q]); }
  out.forEach(([x, z], i) => { const [u, v] = out[(i + 1) % N]; top.push(0, 0.3, 0, u * 0.95, 0.26, v * 0.95, x * 0.95, 0.26, z * 0.95); rim.push(x * 0.95, 0.26, z * 0.95, u * 0.95, 0.26, v * 0.95, x, -0.1, z, u * 0.95, 0.26, v * 0.95, u, -0.1, v, x, -0.1, z); });
  const geo = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; };
  const im = add(new THREE.InstancedMesh(mergeGeo([[geo(top), 0xf4f8fc], [geo(rim), 0x8fd0dc]]), mat(0xffffff, { vertexColors: true, tex: "snow", tm: 3, round: true, side: THREE.DoubleSide }), list.length)); im.name = "floes"; im.receiveShadow = true;
  list.forEach(([x, y, z, rot, q, e], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(q, Math.min(1.6, 0.6 + q * 0.25), q * e); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
}

// The chairlift (lift [lap fraction, side, metres]): from its station beside the road up the fell, chairs going round by the time of day
// with skiers in those that go up, and beside the station skis stuck in the snow
function liftLine() { const [u, k, len] = T.lift, s = S[Math.round(u * M)], c = 0.8, q = 0.6, dx = s.nx * k * c + s.tx * q, dz = s.nz * k * c + s.tz * q, o = W / 2 + 26; return { x: s.x + s.nx * k * o, z: s.z + s.nz * k * o, dx, dz, len, rot: Math.atan2(dx, dz) }; }
function placeLift(keep, add) {
  const L = liftLine(), steel = 0x8d979e, pts = [], n = Math.round(L.len / 40), r = ownRnd(T.seed + 71), at = (a, b) => [L.x + L.dx * a - L.dz * b, L.z + L.dz * a + L.dx * b];
  for (let i = 0; i <= n; i++) { const [x, z] = at(i / n * L.len, 0); pts.push({ x, z, g: groundY(x, z) }); }
  pts.forEach((p, i) => { p.y = Math.max(p.g + 7, ((pts[i - 1] || p).g + p.g + (pts[i + 1] || p).g) / 3 + 8) - (i % n ? 0 : 3.4); }); // (low at both stations)
  for (let i = 1; i <= n; i++) { // and high enough for the chairs over what stands up between two masts, such as the rock at the edge of the world
    const p = pts[i - 1], q = pts[i]; let up = 0;
    for (let t = 0.05; t < 1; t += 0.05) for (const b of [-2.2, 2.2]) up = Math.max(up, groundY(p.x + (q.x - p.x) * t - L.dz * b, p.z + (q.z - p.z) * t + L.dx * b) + 4.4 - (p.y + (q.y - p.y) * t - 2.8 * t * (1 - t)));
    p.y += up; q.y += up;
  }
  const parts = [], rope = [];
  pts.forEach((p, i) => {
    if (i % n) { parts.push([[0.34, p.y - p.g + 1, 0.34, 0, (p.y - p.g + 1) / 2 - 0.5, 0], p], [[5, 0.24, 0.3, 0, p.y - p.g + 0.2, 0], p]); obstacles.push({ x: p.x, z: p.z, r: 0.3, kind: "post" }); }
    if (i) for (const b of [-2.2, 2.2]) { const q = pts[i - 1]; for (let j = 0; j < 6; j++) { const f = (t) => [q.x + (p.x - q.x) * t - L.dz * b, q.y + (p.y - q.y) * t - 4 * t * (1 - t) * 0.7, q.z + (p.z - q.z) * t + L.dx * b]; rope.push(...f(j / 6), ...f((j + 1) / 6)); } }
  });
  const m = paintMesh(add, parts.map(([[w, h, l, x, y, z], p]) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); g.rotateY(L.rot); g.translate(p.x, p.g, p.z); return [g, steel]; }), "liftMasts", { roughness: 0.5 }); m.receiveShadow = false;
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rope, 3)); add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0x3a3f44 }))).name = "liftRope";
  for (const [p, k] of [[pts[0], -1], [pts[n], 1]]) { // the stations: a red hall on four legs over the big wheel
    const g = new THREE.Group(), box = (w, h, l, x, y, z, c, o) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), mat(c, o)); b.position.set(x, y, z); b.castShadow = true; g.add(b); };
    box(6.4, 2, 7, 0, p.y - p.g + 1.2, k * 2, 0xb3322a, { tex: "boards" }); box(7, 0.4, 7.8, 0, p.y - p.g + 2.4, k * 2, 0xf3f6fb, { tex: "snow", tm: 3 });
    for (const a of [-2.6, 2.6]) for (const b of [-0.4, 4.4]) box(0.35, p.y - p.g + 1, 0.35, a, (p.y - p.g) / 2 - 0.3, k * b, steel);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.25, 24), mat(0x4a5056, { roughness: 0.5 })); wheel.position.y = p.y - p.g; g.add(wheel);
    fuse(g); g.position.set(p.x, p.g, p.z); g.rotation.y = L.rot; g.name = "liftStation"; add(g);
    obstacles.push({ x: p.x + L.dx * k * 2, z: p.z + L.dz * k * 2, r: 4.8, kind: "house", hx: 3, hz: 3, rot: L.rot });
  }
  // the chairs, and who sits in them
  let run = 0; for (let i = 1; i <= n; i++) { const p = pts[i], q = pts[i - 1]; q.s = run; run += Math.hypot(p.x - q.x, p.z - q.z); p.s = run; }
  const count = Math.floor(run * 2 / LIFT_GAP), bx = (w, h, l, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, l); g.translate(x, y, z); return [g, c]; };
  const seat = mergeGeo([bx(0.06, 2.3, 0.06, 0, -1.15, -0.3, 0x5a6268), bx(1.5, 0.08, 0.5, 0, -2.3, 0, 0x2c3034), bx(1.5, 0.6, 0.07, 0, -1.95, -0.27, 0x2c3034), bx(1.4, 0.05, 0.05, 0, -1.9, 0.35, 0xe8c23a)]);
  const skier = []; for (const [x, coat, ski] of [[-0.38, 0xd8472b, 0x2a6fb0], [0.38, 0x2d7fae, 0xe0b23c]]) skier.push([PEOPLE.torso().clone().scale(0.95, 0.95, 0.95).translate(x, -1.92, -0.05), coat], [ball(0.15, 0.16, 0.16, x, -1.33, 0, 10), x < 0 ? 0xf0ede5 : 0x23272b], bx(0.32, 0.16, 0.5, x, -2.18, 0.22, 0x2b3444), bx(0.3, 0.5, 0.15, x, -2.45, 0.46, 0x2b3444), bx(0.09, 0.04, 1.75, x - 0.09, -2.74, 0.6, ski), bx(0.09, 0.04, 1.75, x + 0.09, -2.74, 0.6, ski));
  const cm = mat(0xffffff, { vertexColors: true, roughness: 0.6 }), chairs = add(new THREE.InstancedMesh(seat, cm, count)), riders = add(new THREE.InstancedMesh(mergeGeo(skier), mat(0xffffff, { vertexColors: true }), count));
  chairs.name = "liftChairs"; riders.name = "liftSkiers"; for (const o of [chairs, riders]) { o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; }
  life.lift = { pts, run, count, chairs, riders, L };
  stepLift(Date.now() / 1000);
  // skis in the snow beside the station
  const skis = [], cols = [0xd8472b, 0x2a6fb0, 0xe0b23c, 0x3c9a6a, 0xf0ede5, 0x7a3a8a];
  for (let i = 0; i < 26; i++) { const [x, z] = at(-3 + Math.floor(i / 13) * 1.3, 5.5 + (i % 13) * 0.6); skis.push([x, groundY(x, z) - 0.15, z, L.rot + r() * 0.5, cols[Math.floor(r() * 6)], 0.9 + r() * 0.2]); }
  crowdOf(add, mergeGeo([-0.09, 0.09].map((x) => [new THREE.BoxGeometry(0.09, 1.9, 0.03).rotateX(x).translate(x, 0.95, 0), 0xffffff])), mat(0xffffff, { roughness: 0.4 }), skis).name = "skis";
}
// the chairs' place by the time of day: up on one side of the masts, down on the other
function stepLift(now) {
  const { pts, run, count, chairs, riders, L } = life.lift, loop = run * 2;
  for (let i = 0; i < count; i++) {
    const s = (i * loop / count + now * LIFT_MS) % loop, up = s < run, v = up ? s : loop - s; let j = 1; while (j < pts.length - 1 && pts[j].s < v) j++;
    const a = pts[j - 1], b = pts[j], t = (v - a.s) / (b.s - a.s), o = up ? 2.2 : -2.2;
    dummy.position.set(a.x + (b.x - a.x) * t - L.dz * o, a.y + (b.y - a.y) * t - 4 * t * (1 - t) * 0.7, a.z + (b.z - a.z) * t + L.dx * o);
    dummy.rotation.set(Math.sin(now * 0.9 + i) * 0.03, L.rot + (up ? 0 : Math.PI), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); chairs.setMatrixAt(i, dummy.matrix);
    if (!up || i % 5 === 3) dummy.scale.setScalar(0); dummy.updateMatrix(); riders.setMatrixAt(i, dummy.matrix);
  }
  chairs.instanceMatrix.needsUpdate = riders.instanceMatrix.needsUpdate = true;
}

// The border cairn (cairn): a heap of stones painted yellow, on the right just past a stage's finish
function placeCairn(keep, add) {
  const s = S[Math.min(M - 2, T.fin + 6)], o = W / 2 + 7, x = s.x + s.nx * o, z = s.z + s.nz * o, y = groundY(x, z), r = ownRnd(T.seed + 73), list = [];
  for (let k = 0; k < 7; k++) { const R = 1.5 - k * 0.2, n = Math.max(1, Math.round(R * 6)); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + k, q = 0.34 + r() * 0.16, g = boulderGeo(1, 3 + (i + k) % 5); g.scale(q * 1.25, q * 0.8, q); g.rotateY(r() * 6); g.translate(Math.cos(a) * R * 0.8, 0.2 + k * 0.42, Math.sin(a) * R * 0.8); list.push([g, k > 1 ? (r() < 0.8 ? 0xe9bd2a : 0xd9a81f) : 0x8d8880]); } }
  const m = paintMesh(add, list, "cairn", { tex: "rock", tm: 1.6, round: true }); m.position.set(x, y, z);
  obstacles.push({ x, z, r: 1.6, kind: "rock" }); keep.push({ x, z, r: 4 });
}
// @license-end
