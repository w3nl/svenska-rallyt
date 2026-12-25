// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the storm on the coast of Bohuslän, called from buildWorld() in world.js: fishing villages along the road
// (village in LEVELS), a drawbridge that does not quite close (bascule, over a jump), and the sea breaking over the road
// (surf). Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.
// The waves go by the race clock in a race, so everyone who races sees the same wave break at the same moment.

const SURF_GAP = 24, SURF_LIFE = 2.6, SURF_IN = 0.8, SURF_OUT = 1.6, SURF_REACH = 11; // metres between two places where a wave breaks; seconds a wave takes, and between which it lies over the road; how far along the road it reaches
let surfSpots = [];

// seconds on the waves' clock: the race's own (raceSec() in main.js), else the time of day
function surfTime() { return raceSec() ?? (Date.now() / 1000) % 86400; }
// how far wave spot w is into its wave at clock t (seconds; past SURF_LIFE the sea is only gathering)
const surfPhase = (w, t) => (((t + w.ph) % w.every) + w.every) % w.every;

// what the waves do to a car at x, z near road sample i: how hard (0 … 1) and which way
function surfAt(x, z, i) {
  let k = 0, nx = 0, nz = 0;
  if (!surfSpots.length || Math.abs((x - S[i].x) * S[i].nx + (z - S[i].z) * S[i].nz) > W / 2 + 3) return null;
  const t0 = surfTime();
  for (const w of surfSpots) {
    if (w.off || Math.abs(w.i - i) > w.span) continue;
    const s = S[w.i], along = Math.abs((x - s.x) * s.tx + (z - s.z) * s.tz), p = surfPhase(w, t0);
    if (along > SURF_REACH || p < SURF_IN || p > SURF_OUT) continue;
    const q = Math.sin((p - SURF_IN) / (SURF_OUT - SURF_IN) * Math.PI) * (1 - (along / SURF_REACH) ** 2);
    if (q > k) { k = q; nx = -s.nx * w.side; nz = -s.nz * w.side; }
  }
  return k > 0.02 ? { k, nx, nz } : null;
}

// a breaking wave: a sheet of foam that rises on the sea's side and curls over towards the road (+x), some 22 m wide
function surfGeo() {
  const g = new THREE.PlaneGeometry(1, 1, 22, 9), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5, edge = Math.sqrt(Math.max(0, 1 - u * u)), a = v * 2.3;
    const h = edge * (0.75 + 0.25 * Math.sin(u * 9 + 1) * Math.sin(u * 4));
    p.setXYZ(i, 5.2 * (1 - Math.cos(a)) * 0.75 * h, 5 * Math.sin(a) * h, u * 11);
  }
  g.computeVertexNormals();
  return g;
}
function surfTex() {
  const cv = document.createElement("canvas"); cv.width = 256; cv.height = 128;
  const c = cv.getContext("2d"), r = ownRnd(91);
  // streaks of foam that run up the wave, torn into flecks towards its crest (the top of the picture), with holes between
  for (let i = 0; i < 520; i++) {
    const x = r() * 256, y = 20 + r() * 108, l = 8 + r() * 34; c.strokeStyle = `rgba(255,255,255,${0.12 + r() * 0.4})`; c.lineWidth = 0.6 + r() * 2.2;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (r() - 0.5) * 14, y - l / 2, x + (r() - 0.5) * 10, y - l); c.stroke();
  }
  for (let i = 0; i < 1500; i++) { const y = 70 * r() ** 1.3, s = 0.5 + r() * 2.4; c.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6})`; c.beginPath(); c.arc(r() * 256, y, s, 0, 7); c.fill(); }
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 260; i++) { const y = r() * 128; c.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.6})`; c.beginPath(); c.ellipse(r() * 256, y, 1.5 + r() * 5, 3 + r() * 9, (r() - 0.5) * 0.6, 0, 7); c.fill(); }
  c.globalCompositeOperation = "destination-in"; // thin along the falling edge and at both ends
  const m = c.createLinearGradient(0, 0, 0, 128); m.addColorStop(0, "rgba(0,0,0,0.1)"); m.addColorStop(0.3, "#000"); m.addColorStop(1, "#000");
  c.fillStyle = m; c.fillRect(0, 0, 256, 128);
  const e = c.createLinearGradient(0, 0, 256, 0); e.addColorStop(0, "rgba(0,0,0,0)"); e.addColorStop(0.2, "#000"); e.addColorStop(0.8, "#000"); e.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = e; c.fillRect(0, 0, 256, 128);
  return new THREE.CanvasTexture(cv);
}
// surf [[from, to, side, off], …]: waves break along these lap fractions on that side (1 right, −1 left), over the road,
// or, with off, on the shore some `off` metres from the road's middle
function placeSurf(list, step, add) {
  const r = ownRnd(T.seed + 71);
  for (const [a, b, side, off] of list) for (let i = Math.round(a * M); i <= Math.round(b * M); i += Math.round(SURF_GAP / step)) {
    const s = S[i], d = (off || W / 2 + 7.5) * side, x = s.x + s.nx * d, z = s.z + s.nz * d;
    surfSpots.push({ i, side, off: off || 0, x, z, y: off ? groundY(x, z) - 0.6 : s.y - 2, rot: Math.atan2(s.nz * side, -s.nx * side), ph: r() * 40, every: 6 + r() * 5, span: Math.ceil(16 / step), big: 0.8 + r() * 0.45 });
  }
  const geo = surfGeo(), map = surfTex();
  // drops thrown up above and before the crest
  const dp = []; for (let i = 0; i < 260; i++) { const u = (r() - 0.5) * 2, a = 0.5 + r() * 1.9, q = 1 + r() ** 2 * 0.7, h = Math.sqrt(1 - u * u * 0.8); dp.push(3.9 * (1 - Math.cos(a)) * h * q, 5 * Math.sin(a) * h * q, u * 11.5); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(dp, 3));
  const dm = new THREE.PointsMaterial({ color: 0xaebccb, size: 0.17, transparent: true, opacity: 0.8, depthWrite: false });
  life.surf = [];
  for (let n = 0; n < 10; n++) {
    const m = add(new THREE.Mesh(geo, mat(0xffffff, { map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.5, emissive: 0x5d7082, emissiveMap: map })));
    const drops = new THREE.Points(dg, dm); drops.frustumCulled = false; m.add(drops);
    m.name = "surf"; m.visible = false; m.frustumCulled = false; life.surf.push({ m, w: null });
  }
}
// the waves near the camera, drawn; the drops fly as puffs of spray
function stepSurf(cx, cz) {
  const t0 = surfTime(), near = [];
  let roar = 0;
  for (const w of surfSpots) {
    const d = Math.hypot(w.x - cx, w.z - cz); if (d > 260) continue;
    const p = surfPhase(w, t0);
    if (p < SURF_LIFE) { near.push([d, w, p]); roar = Math.max(roar, (1 - d / 260) ** 2 * Math.sin(p / SURF_LIFE * Math.PI)); }
  }
  life.surfNear = roar;
  near.sort((a, b) => a[0] - b[0]);
  life.surf.forEach(({ m }, n) => {
    const q = near[n]; m.visible = !!q; if (!q) return;
    const [d, w, p] = q, up = smooth01(p / 0.7), down = smooth01((p - 1.3) / 1.3), go = smooth01((p - 0.4) / 1.4) * (w.off ? 5 : 8);
    m.position.set(w.x + Math.cos(w.rot) * go, w.y, w.z - Math.sin(w.rot) * go); m.rotation.y = w.rot;
    m.scale.set((0.5 + 0.9 * smooth01(p / 1.5)) * w.big, Math.max(0.02, up * (1 - down)) * w.big * 1.25, 1);
    m.material.opacity = 1 - down * 0.8;
    if (d < 130 && p > 0.4 && p < 1.7 && Math.random() < 0.5) {
      const o = (Math.random() - 0.5) * 18, f = go + 2 + Math.random() * 5;
      puff(w.x + Math.cos(w.rot) * f + Math.sin(w.rot) * o, w.z - Math.sin(w.rot) * f + Math.cos(w.rot) * o, 1.1, 0xdfe9f0, w.y + 2 + Math.random() * 4 * up);
    }
  });
}

// The drawbridge at road sample i: a steel deck over the jump's ramp, two towers of girders with a beam over the road and
// the counterweight's arms, red lamps, and the bridge keeper's cabin on a pier beside it
function placeBascule(i, step, keep, add) {
  const g = new THREE.Group(), s = S[i], rot = Math.atan2(s.tx, s.tz), steel = mat(0x4f6a72, { roughness: 0.6, tex: "asphalt", tn: 0.4 }), dark = mat(0x2b3136, { roughness: 0.7 }), stone = mat(0x9c8986, { tex: "rock", tm: 2.5, round: true });
  const b = (w, h, l, x, y, z, m, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const X = W / 2 + 2.6;
  for (const k of [-1, 1]) {
    b(2.2, 7, 5, k * X, -3.2, 0, stone);
    for (const z of [-1.5, 1.5]) b(0.5, 9.5, 0.5, k * X, 4.7, z, steel);
    for (let y = 1.2; y < 9; y += 2.6) { b(0.22, 0.22, 3.2, k * X, y, 0, steel); b(0.16, 0.16, 4, k * X, y + 1.3, 0, steel, (Math.round(y) % 2 ? 1 : -1) * 0.7); }
    b(0.55, 0.8, 19, k * X, 10.2, -1.5, steel, -0.13); // the arm that lifts the deck
    b(0.12, 10.2, 0.12, k * (X - 0.1), 6.6, 7.6, dark); // its rod down to the deck
  }
  b(2 * X, 0.8, 0.8, 0, 9.4, 0, steel); b(2 * X + 0.8, 2.2, 2.6, 0, 8.9, -9.6, dark); // the beam over the road; the counterweight
  // the keeper's cabin, its windows lit
  const cx = X + 4.6;
  b(4.4, 7, 4.4, cx, -3.2, 0, stone); b(3.6, 3, 3.6, cx, 1.8, 0, mat(0xe9e4d8, { tex: "boards" })); b(4.4, 0.3, 4.4, cx, 3.45, 0, dark);
  b(3.7, 1, 2.6, cx, 2.2, 0, mat(0xffd28a, { emissive: 0xffb85c, emissiveIntensity: 0.9 })); b(2.6, 1, 3.7, cx, 2.2, 0, mat(0xffd28a, { emissive: 0xffb85c, emissiveIntensity: 0.9 }));
  fuse(g);
  const lampM = new THREE.MeshBasicMaterial({ color: 0xff3020 }), lg = new THREE.SphereGeometry(0.3, 10, 8);
  for (const k of [-1, 1]) for (const z of [-0.6, 0.6]) { const l = new THREE.Mesh(lg, lampM); l.position.set(k * (X - 1.2), 8.7, z); g.add(l); }
  life.bridgeLamp = lampM;
  g.position.set(s.x, s.y, s.z); g.rotation.y = rot; g.name = "bascule"; add(g);
  for (const k of [-1, 1]) { const x = s.x + s.nx * X * k, z = s.z + s.nz * X * k; obstacles.push({ x, z, r: 2, kind: "house", hx: 0.6, hz: 2, rot }); keep.push({ x, z, r: 4 }); }
  // the deck: dark steel plates over the ramp, to its lip
  const pos = [], idx = [], n = Math.round(16 / step);
  for (let j = 0; j <= n; j++) { const q = S[i - n + j]; for (const k of [1, -1]) pos.push(q.x + q.nx * k * W / 2, q.y + 0.09, q.z + q.nz * k * W / 2); if (j) { const a = 2 * j - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); dg.setIndex(idx); dg.computeVertexNormals();
  const deck = add(new THREE.Mesh(dg, mat(0x4a5258, { tex: "boards", tm: 1.2, roughness: 0.55, side: THREE.DoubleSide }))); deck.name = "basculeDeck"; deck.receiveShadow = true;
}

// Fishing villages (village [[from, to, side], …]: 1 right, −1 left): white, red and yellow wooden houses close together on
// granite footings along the road and a second row higher up, their windows lit
function placeVillages(list, step, free, keep, add) {
  const r = ownRnd(T.seed + 73), all = [], cols = [0xf0ede4, 0xf0ede4, 0xa8322a, 0xe3c777, 0xf0ede4, 0xcfd8d6];
  for (const [a, b, side] of list) for (const [row, d0, gap] of [[0, W / 2 + 9.5, 13], [1, W / 2 + 25, 17]]) {
    for (let i = Math.round(a * M) + Math.round(row * 5 / step); i <= b * M; i += Math.round((gap + r() * 5) / step)) {
      const s = S[i], d = (d0 + r() * 2.5) * side, x = s.x + s.nx * d, z = s.z + s.nz * d;
      if (roadDist(x, z) < W / 2 + 8 || !free(x, z, 5) || keep.some((k) => (k.x - x) ** 2 + (k.z - z) ** 2 < (k.r + 5.5) ** 2)) continue;
      const rot = Math.atan2(-s.nx * side, -s.nz * side) + (r() - 0.5) * 0.12, c = cols[Math.floor(r() * cols.length)], k = 0.9 + r() * 0.25;
      all.push([x, groundY(x, z), z, rot, k, c, r() < 0.8]);
      obstacles.push({ x, z, r: 5.2 * k, kind: "house", hx: 3.4 * k, hz: 3.1 * k, rot }); keep.push({ x, z, r: 6 });
      life.fronts.push({ x, z, y: groundY(x, z), rot, b: 3.05 * k, k, door: 0, shop: !row, i: i % M, side });
    }
  }
  if (!all.length) return;
  const box = (w, h, l, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
  const sh = new THREE.Shape(); sh.moveTo(-3, 0); sh.lineTo(3, 0); sh.lineTo(0, 2.7); sh.lineTo(-3, 0);
  const gable = new THREE.ExtrudeGeometry(sh, { depth: 6.6, bevelEnabled: false }); gable.translate(0, 0, -3.3); gable.rotateY(Math.PI / 2); gable.translate(0, 5, 0);
  const pane = [], frame = [];
  for (const y of [1.9, 4]) for (const x of [-1.9, y > 3 ? 0 : 1e3, 1.9]) if (x < 99) for (const z of [-1, 1]) { pane.push(box(0.85, 1.15, 0.06, x, y, z * 3.03)); frame.push(box(1.1, 0.13, 0.12, x, y + 0.62, z * 3.05), box(1.1, 0.13, 0.12, x, y - 0.62, z * 3.05), box(0.12, 1.2, 0.12, x - 0.48, y, z * 3.05), box(0.12, 1.2, 0.12, x + 0.48, y, z * 3.05), box(0.05, 1.2, 0.1, x, y, z * 3.05)); }
  for (const x of [-1, 1]) for (const y of [1.9, 4]) pane.push(box(0.06, 1.15, 0.85, x * 3.33, y, 0));
  const w0 = 0xffffff, slope = Math.atan2(2.7, 3), snow = !!T.winter, roof = snow ? 0xf4f7fb : 0x9a4632;
  const make = (list, m, name) => {
    const im = add(new THREE.InstancedMesh(mergeGeo(list), m, all.length)); im.name = name; im.castShadow = im.receiveShadow = true;
    all.forEach(([x, y, z, rot, k], n) => { dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); im.setMatrixAt(n, dummy.matrix); });
    return im;
  };
  const walls = make([[box(6.6, 5, 6, 0, 2.5, 0), w0], [gable, w0]], mat(0xffffff, { vertexColors: true, tex: "boards" }), "villageWalls"), cc = new THREE.Color();
  all.forEach((h, n) => walls.setColorAt(n, cc.setHex(h[5])));
  make([[box(6.9, 3.4, 6.3, 0, -1.4, 0), 0x9c8986], [box(1.6, 0.5, 1.2, 0, 0.35, 3.5), 0x9c8986]], mat(0xffffff, { vertexColors: true, tex: "rock", tm: 2.4, round: true }), "villageStone");
  make([...frame.map((g) => [g, 0xf6f4ee]), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => [box(0.24, 5, 0.24, x * 3.25, 2.5, z * 2.95), 0xf6f4ee])), [box(1, 2.1, 0.1, 0, 1.6, 3.04), 0x3f6a5a]], mat(0xffffff, { vertexColors: true }), "villageTrim");
  make([[box(7.3, snow ? 0.4 : 0.2, 4.4, 0, 6.35, 1.6, slope), roof], [box(7.3, snow ? 0.4 : 0.2, 4.4, 0, 6.35, -1.6, -slope), roof], [box(0.7, 1.6, 0.7, 1.7, 7.6, -0.4), 0x7c5a4c]], mat(0xffffff, { vertexColors: true, tex: snow ? "snow" : "tiles" }), "villageRoofs");
  make(pane.map((g) => [g, w0]), mat(0xffd89a, { vertexColors: true, emissive: T.lamps ? 0xffb050 : 0, emissiveIntensity: 0.85, roughness: 0.3 }), "villageWindows");
}
// @license-end
