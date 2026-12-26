// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: Göteborg against Trollhättan, the two towns our cars come from (HOME_CARS in intro.js).
// 1. The two neighbours: each swears by the cars of his own town, and they have been arguing about it for years. `feud`
//    [lap fraction, side, his car, the other's] in LEVELS puts them beside the road, each time with another pair of cars,
//    each before his own house with a fence between the two gardens. When you come by in a car of his town a neighbour waves; the other one turns his back on you. Called from
//    buildWorld(); it never uses rnd(). Both gardens together are one solid box, so no car reaches who stands there.
// 2. The score: a race on your own with cars of both towns in it gives a point to the town of the car that wins
//    (localStorage["rallyt-feud"]: { goteborg, trollhattan }), shown in the result and the statistics.

const FEUD_TOWNS = { goteborg: "Göteborg", trollhattan: "Trollhättan" };
const FEUD_YARD = { a: 11.6, front: 2.9, back: -12.2, off: 8.4 }; // both gardens: half their length, how far they reach towards the road and away from it, and from the road's edge to where the cars stand
const FEUD_HOUSES = [1, 2]; // which of the level's houses (houseLook() in houses.js)
const FEUD_SEES = 70; // metres: so near they notice your car
function townOf(name) { return typeof HOME_CARS === "undefined" ? null : Object.keys(FEUD_TOWNS).find((k) => HOME_CARS[k].includes(name)) || null; }

// ---------- the neighbours ----------
function placeFeud({ clear, keep, sm, crowdAt, wet, corr, dam }, add) {
  const [u, side0, ...cars] = T.feud, { a: A, front: P, back: B, off } = FEUD_YARD, mid = (P + B) / 2, half = (P - B) / 2; let at = null;
  for (let k = 0; k < 160 && !at; k++) {
    const i = (Math.round(u * M) + (k >> 1) * sm(8)) % M, side = k % 2 ? -side0 : side0, s = S[i]; if (T.stage && (i > T.fin - sm(80) || i < sm(80))) continue;
    // a along the road, p towards it
    const x = s.x + s.nx * (W / 2 + off) * side, z = s.z + s.nz * (W / 2 + off) * side, road = Math.atan2(-s.nx * side, -s.nz * side), c = Math.cos(road), q = Math.sin(road), to = (p, a) => [x + p * q + a * c, z + p * c - a * q];
    if ([-3, -2, -1, 0, 1, 2, 3].some((j) => { const e = (i + sm(j * 6) + M) % M; return wet[e] || corr[e] || cityK[e] || iceK[e] || dam[e] || crowdAt(e, side); })) continue;
    if (![-8, 0, 8].every((a) => clear(...to(0, a), 4) && clear(...to(-7, a), 6))) continue;
    let lo = 1e9, hi = -1e9, bad = false;
    for (const a of [-A, -A / 2, 0, A / 2, A]) for (const p of [B, B / 2, 0, P]) { const e = to(p, a), y = groundY(...e); lo = Math.min(lo, y); hi = Math.max(hi, y); if (roadDist(...e) < W / 2 + 5 || waterAt(...e) != null) bad = true; }
    if (bad || hi - lo > 1.3 || obstacles.some((o) => { const dx = o.x - x, dz = o.z - z; return Math.abs(dx * c - dz * q) < A + 1 + o.r && Math.abs(dx * q + dz * c - mid) < half + 1 + o.r; })) continue;
    at = { x, z, road, to, i };
  }
  if (!at) { console.error("No room for the neighbours at " + u); return; }
  const { x, z, road, to } = at, y0 = groundY(x, z), g = add(new THREE.Group()), high = (p, a) => groundY(...to(p, a)) - y0;
  g.name = "feud"; g.position.set(x, y0, z); g.rotation.y = road; // its own +z looks at the road, +x along it
  for (const a of [-8, 0, 8]) keep.push({ x: to(-7, a)[0], z: to(-7, a)[1], r: 8 }, { x: to(0, a)[0], z: to(0, a)[1], r: 6 }, { x: to(6, a)[0], z: to(6, a)[1], r: 5 }); // and a view of it from the road
  // our box: hx along the yard's own x (along the road)
  obstacles.push({ x: to(mid, 0)[0], z: to(mid, 0)[1], r: Math.hypot(A, half), kind: "rail", hx: A, hz: half, rot: road });
  const l = [], box = (w, h, d, a, up, p, c) => l.push([new THREE.BoxGeometry(w, h, d).translate(a, high(p, a) + up + h / 2, p), c]), white = 0xf0ede5;
  // a low picket fence round it, and one between the two gardens
  const across = (p) => { const n = Math.round(A * 2 / 0.205); for (let k = 0; k <= n; k++) box(0.07, 0.62, 0.03, -A + k * A * 2 / n, 0.06, p, white); for (let a = -A + 0.5; a < A; a += 1) for (const h of [0.2, 0.5]) box(1.02, 0.06, 0.04, a, h, p, white); };
  const along = (a) => { for (let p = B; p <= P + 0.01; p += 0.205) box(0.03, 0.62, 0.07, a, 0.06, p, white); for (let p = B + 0.5; p < P - 0.3; p += 1) for (const h of [0.2, 0.5]) box(0.04, 0.06, 1.02, a, h, p, white); };
  across(P); across(B); along(-A); along(0); along(A);
  box(0.34, 0.68, 0.3, 0, 0.02, P - 0.02, white); // the gatepost the cat sits on
  // each his own house, looking at the road, with a letterbox, a path and gravel for the car; and each his flag, for neither will do without
  const ground = [], place = { x, z, i: at.i, to, y0 }, strip = (p0, p1, a, w, c) => ground.push([driveStrip(place, p0, p1, a, w), c]);
  [-1, 1].forEach((e, k) => {
    const [hx, hz] = to(-8.2, e * 6.9); house(hx, hz, road, FEUD_HOUSES[k], groundY(hx, hz), 0, false);
    strip(-1.9, 1.3, e * 5.1, 6.6, 0xa89c86); strip(-5.2, -1.9, e * 6.9, 1.3, 0xb8ab93);
    box(0.08, 1.05, 0.08, e * 10.6, 0, P - 0.35, 0x6d5a44); box(0.3, 0.26, 0.42, e * 10.6, 1.05, P - 0.35, k ? 0xb8372c : 0x2f6f9f);
    const up = high(-4.6, e * 1.5); l.push([new THREE.CylinderGeometry(0.05, 0.08, 9, 10).translate(e * 1.5, up + 4.5, -4.6), 0xf4f4f0], [ball(0.11, 0.11, 0.11, e * 1.5, up + 9.05, -4.6, 10), 0xd8b23a]);
    addFlag(g, e * 1.5, up + 8.85, -4.6, 2.4, 1.5, road);
  });
  const paths = add(new THREE.Mesh(mergeGeo(ground), mat(0xffffff, { vertexColors: true, tex: "gravel", polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))); ground.forEach(([e]) => e.dispose()); paths.position.set(x, y0, z); paths.receiveShadow = true; paths.name = "feudPaths";
  // and on the fence the sign that neither of them minds: no cars here
  const sy = high(-1.9, 0); l.push([new THREE.CylinderGeometry(0.035, 0.035, 2.7, 8).translate(0, sy + 1.35, -1.9), 0x9aa0a4]);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), mat(0xffffff, { map: feudSign(), roughness: 0.5 })); sign.position.set(0, sy + 2.6, -1.85); sign.name = "noCars"; g.add(sign);
  const still = new THREE.Mesh(mergeGeo(l), mat(0xffffff, { vertexColors: true })); l.forEach(([e]) => e.dispose()); still.castShadow = still.receiveShadow = true; g.add(still);
  // each with his car, nose to nose
  const paint = mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true, side: THREE.DoubleSide }); life.feud = { x, z, near: [], far: [], cars };
  cars.forEach((name, k) => {
    const def = CARS.find((d) => d.name === name), e = k ? 1 : -1, stand = (geo, to, n) => { const o = new THREE.Mesh(geo, paint); o.position.set(e * 4.9, high(-0.3, e * 4.9) + 0.05, -0.3); o.rotation.y = -e * Math.PI / 2 + e * 0.32; o.castShadow = o.receiveShadow = true; o.name = n; g.add(o); to.push(o); };
    const [a, b] = lightCar(def); stand(mergeTinted(a, def.col, b), life.feud.far, "feudCarFar"); if (SETTINGS.quality !== "low") stand(parkedCar(name), life.feud.near, "feudCar");
    const [px, pz] = to(0.7, e * 0.95), other = road - e * Math.PI / 2; // the way to the other one
    life.folk.push({ x: px, z: pz, y: groundY(px, pz), face: other, flag: false, h: 1, calm: true, who: k ? "male_05" : "male_10", town: townOf(name), lift: 0, swing: 0, reach: 0, greet: false, go: (now, q, cx, cz) => {
      const d = Math.hypot(cx - px, cz - pz), sees = d < FEUD_SEES, mine = townOf(C.name) === q.town, way = Math.atan2(cx - px, cz - pz);
      q.greet = sees && mine; q.wave = false; // (posePeople() lets him wave)
      const say = (now % 7 < 3.5) === !k, want = !sees ? other + 0.08 * Math.sin(now * 0.7 + k) : mine ? way : way + Math.PI;
      q.reach = !sees && say ? 0.75 + 0.45 * Math.sin(now * 5.2) : 0; // by turns, with both hands
      q.face += Math.atan2(Math.sin(want - q.face), Math.cos(want - q.face)) * 0.09;
    } });
  });
  // the cat between them has heard it all before
  const cat = catShape(0), M0 = mat(0xffffff, { vertexColors: true }), c = new THREE.Group(), head = new THREE.Mesh(cat.head, M0), body = new THREE.Mesh(cat.body, M0), tail = new THREE.Mesh(cat.tail, M0);
  head.position.set(0, 0.32, 0.05); tail.position.set(0, 0.06, -0.15); tail.rotation.x = 1.35; body.castShadow = true; c.add(body, head, tail); c.position.set(0, high(P - 0.02, 0) + 0.7, P - 0.02); c.scale.setScalar(1.35); c.name = "feudCat"; g.add(c);
  life.feud.cat = head; life.feud.i = at.i;
}
// Sweden's sign for no cars: yellow with a red edge and a black car
function feudSign() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const disc = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(64, 64, r, 0, 7); x.fill(); };
  disc(64, "#c8102e"); disc(47, "#fecc02"); x.fillStyle = "#15161a"; x.beginPath();
  [[33, 75], [33, 64], [43, 61], [51, 50], [76, 50], [86, 61], [96, 65], [96, 75]].forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.fill();
  for (const w of [46, 83]) { x.beginPath(); x.arc(w, 75, 7, 0, 7); x.fill(); }
  return new THREE.CanvasTexture(c);
}
// before every picture: the cars in full near you, and the cat, which looks from one to the other
function stepFeud(t) {
  const f = life.feud, near = f.near.length && Math.hypot(f.x - camera.position.x, f.z - camera.position.z) < HOME_NEAR;
  for (const o of f.near) o.visible = !!near; for (const o of f.far) o.visible = !near;
  f.cat.rotation.y = 0.9 * Math.max(-1, Math.min(1, 3 * Math.sin(t * Math.PI / 3.5)));
}

// ---------- the score ----------
function feudScore() {
  let o = null; try { o = JSON.parse(store.get("feud", "null")); } catch (_) { /* broken: start again */ }
  const n = (k) => { const v = o && typeof o === "object" ? o[k] : 0; return Number.isInteger(v) && v > 0 && v < 1e9 ? v : 0; };
  return { goteborg: n("goteborg"), trollhattan: n("trollhattan") };
}
// from finish(): who is before you has finished, so the winner is known; null when there is no point to win
function feudRace() {
  if (netOn() || !RIVALS.length) return null;
  const towns = [C.name, ...RIVALS.map((r) => r.def.name)].map(townOf); if (!Object.keys(FEUD_TOWNS).every((k) => towns.includes(k))) return null;
  const first = resultRows()[0], town = townOf(first.me ? C.name : first.car); if (!town) return null;
  const s = feudScore(); s[town]++; store.set("feud", JSON.stringify(s)); return { town, ...s };
}
function feudLine(f) { return f ? `<p class="feud">${t("feudPoint", { town: FEUD_TOWNS[f.town], g: f.goteborg, t: f.trollhattan })}</p>` : ""; }
// @license-end
