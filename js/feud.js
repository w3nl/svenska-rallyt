// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: Göteborg against Trollhättan, the two towns our cars come from (HOME_CARS in intro.js).
// 1. The two neighbours: each swears by the cars of his own town, and they have been arguing about it for years. `feud`
//    [lap fraction, side, his car, the other's] in LEVELS puts them beside the road, each time with a newer pair of cars,
//    each before his own house with a fence between the two gardens. When you come by in a car of his town a neighbour waves; the other one turns his back on you. Called from
//    buildWorld(); it never uses rnd(). Both gardens together are one solid box, so no car reaches who stands there.
// 2. Their rally: the intro tells how they settle it in a race through Sweden, and `tale` [lap fraction, side, what, car, car]
//    shows on other levels what became of it: "tow" (the first car tows the second), "coffee" (each at his own table, back
//    to back, a piece of the fence between them) or "signs" (home-made boards, each one larger; no cars).
// 3. The score: a race on your own with cars of both towns in it gives a point to the town of the car that wins
//    (localStorage["rallyt-feud"]: { goteborg, trollhattan }), shown in the result and the statistics.

const FEUD_TOWNS = { goteborg: "Göteborg", trollhattan: "Trollhättan" };
const FEUD_YARD = { a: 11.6, front: 2.9, back: -12.2, off: 8.4 }; // both gardens: half their length, how far they reach towards the road and away from it, and from the road's edge to where the cars stand
const FEUD_HOUSES = [1, 2]; // which of the level's houses (houseLook() in houses.js)
const FEUD_SEES = 70; // metres: so near they notice your car
function townOf(name) { return typeof HOME_CARS === "undefined" ? null : Object.keys(FEUD_TOWNS).find((k) => HOME_CARS[k].includes(name)) || null; }

const TALE_BOX = { tow: { a: 7.4, front: 2, back: -1.6, off: 5 }, coffee: { a: 8, front: 1.9, back: -2.2, off: 5 }, signs: { a: 6, front: 1.8, back: -1.6, off: 4.8 } };

// ---------- the neighbours ----------
// The first place with room for a box (as FEUD_YARD), from lap fraction u on: { x, z, road, to, i }, where to(p, a) is a
// metres along the road and p towards it. It gets its obstacle and is kept free, with a view of it from the road.
function feudRoom({ clear, keep, sm, crowdAt, wet, corr, dam }, u, side0, { a: A, front: P, back: B, off }, slope, far) {
  const mid = (P + B) / 2, half = (P - B) / 2, deep = B < -6;
  for (let k = 0; k < 160; k++) {
    const i = (Math.round(u * M) + (k >> 1) * sm(8)) % M, side = k % 2 ? -side0 : side0, s = S[i]; if (T.stage && (i > T.fin - sm(80) || i < sm(80))) continue;
    const x = s.x + s.nx * (W / 2 + off) * side, z = s.z + s.nz * (W / 2 + off) * side, road = Math.atan2(-s.nx * side, -s.nz * side), c = Math.cos(road), q = Math.sin(road), to = (p, a) => [x + p * q + a * c, z + p * c - a * q];
    if ([-3, -2, -1, 0, 1, 2, 3].some((j) => { const e = (i + sm(j * 6) + M) % M; return wet[e] || corr[e] || cityK[e] || iceK[e] || dam[e] || crowdAt(e, side); })) continue;
    if (![-0.7, 0, 0.7].every((f) => clear(...to(0, f * A), 4) && (!deep || clear(...to(-7, f * A), 6)))) continue;
    let lo = 1e9, hi = -1e9, bad = false;
    for (const a of [-A, -A / 2, 0, A / 2, A]) for (const p of [B, B / 2, 0, P]) { const e = to(p, a), y = groundY(...e); lo = Math.min(lo, y); hi = Math.max(hi, y); if (roadDist(...e) < W / 2 + far || waterAt(...e) != null) bad = true; }
    if (bad || hi - lo > slope || obstacles.some((o) => { const dx = o.x - x, dz = o.z - z; return Math.abs(dx * c - dz * q) < A + 1 + o.r && Math.abs(dx * q + dz * c - mid) < half + 1 + o.r; })) continue;
    for (const f of [-0.7, 0, 0.7]) { const e = (p, r) => keep.push({ x: to(p, f * A)[0], z: to(p, f * A)[1], r }); if (deep) e(-7, 8); e(0, 6); e(6, 5); }
    const box = { x: to(mid, 0)[0], z: to(mid, 0)[1], r: Math.hypot(A, half), kind: "rail", hx: A, hz: half, rot: road }; obstacles.push(box);
    life.feud = { x, z, i, to, box, near: [], far: [], cat: null, flags: [], men: [], g: null, after: null };
    return { x, z, road, to, i, ahead: Math.sign(s.tx * c - s.tz * q) || 1 }; // ahead: which way along +x you drive
  }
  console.error("No room for the neighbours at " + u); return null;
}
const feudWhite = 0xf0ede5;
// a piece of picket fence along the depth, from p = B to P
function feudFence(box, a, B, P) { for (let p = B; p <= P + 0.01; p += 0.205) box(0.03, 0.62, 0.07, a, 0.06, p, feudWhite); for (let p = B + 0.5; p < P - 0.3; p += 1) for (const h of [0.2, 0.5]) box(0.04, 0.06, 1.02, a, h, p, feudWhite); }
// one of their cars, in full near you and simple further away
function feudCar(g, name, a, y, p, turn) {
  const def = CARS.find((d) => d.name === name), paint = mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true, side: THREE.DoubleSide });
  if (T.winter) snowOn(paint); // (it stands outside: js/homes.js)
  const stand = (geo, to, n) => { const o = new THREE.Mesh(geo, paint); o.position.set(a, y, p); o.rotation.y = turn; o.castShadow = o.receiveShadow = true; o.name = n; g.add(o); to.push(o); return o; };
  const [m, b] = lightCar(def); if (SETTINGS.quality !== "low") stand(parkedCar(name), life.feud.near, "feudCar"); return stand(mergeTinted(m, def.col, b), life.feud.far, "feudCarFar");
}
// one of the two, who stands at (px, pz) with his face to `rest`; `talk`: he argues, by turns with the other (k)
function feudMan(px, pz, rest, town, k, talk) {
  const man = { x: px, z: pz, y: groundY(px, pz), face: rest, flag: false, h: 1, calm: true, who: town === "goteborg" ? "male_10" : "male_05", town, lift: 0, swing: 0, reach: 0, greet: false, go: (now, q, cx, cz) => {
    const A = life.feud && life.feud.after; if (A) { q.reach = q.swing = 0; A.man(q, k, now); return; }
    const d = Math.hypot(cx - px, cz - pz), sees = d < FEUD_SEES && mode !== "intro", mine = townOf(C.name) === q.town, way = Math.atan2(cx - px, cz - pz);
    q.greet = sees && mine; q.wave = false; // (posePeople() lets him wave)
    const say = talk && (now % 7 < 3.5) === !k, want = !sees ? rest + 0.08 * Math.sin(now * 0.7 + k) : mine ? way : way + Math.PI;
    q.reach = !sees && say ? 0.75 + 0.45 * Math.sin(now * 5.2) : 0; // with both hands
    q.face += Math.atan2(Math.sin(want - q.face), Math.cos(want - q.face)) * 0.09;
  } };
  life.folk.push(man); life.feud.men.push(man);
}
// How it ended, in the film after the neighbours' rally (outroShots() in intro.js), at their houses: `won` is the one who was
// right (0 for Göteborg, 1 for Trollhättan), `cars` what stands in the two drives now. act "flag": the other takes his
// flag down, slowly over the shot (frame(u), u from 0 to 1); "new": a day later, his flagpole bare, he shows what he bought and it is the
// winner who cannot believe it. Gives back a function that puts everything as it was: the level stays in use.
function feudAfter({ won, cars, act }) {
  const f = life.feud; if (!f || f.flags.length < 2) return null;
  const lost = 1 - won, e = lost ? 1 : -1, pole = f.flags[lost], y = pole.position.y, near = f.near, far = f.far, was = f.men.map((p) => ({ ...p })), y0 = f.g.position.y;
  const road = f.g.rotation.y, at = (p, a) => f.to(p, a), high = (p, a) => groundY(...at(p, a)) - y0;
  for (const o of near.concat(far)) o.visible = false;
  f.near = []; f.far = [];
  cars.forEach((name, k) => { const s = k ? 1 : -1; feudCar(f.g, name, s * 4.9, high(-0.3, s * 4.9) + 0.05, -0.3, -s * Math.PI / 2 + s * 0.32); });
  const stand = (k, p, a, face) => { const q = f.men[k]; [q.x, q.z] = at(p, a); q.y = groundY(q.x, q.z); q.face = face; };
  if (act === "flag") { stand(won, 0.7, -e * 1.1, road); stand(lost, -4.1, e * 1.5, road + Math.PI); } else { stand(won, 0.7, -e * 0.95, road + e * Math.PI / 2); stand(lost, 1.1, e * 2.2, road); }
  pole.visible = act === "flag";
  f.after = {
    frame: (u) => { if (act === "flag") pole.position.y = y - 6.6 * Math.max(0, Math.min(1, (u - 0.12) / 0.8)); },
    man: (q, k, now) => {
      q.arms = q.reach = q.lift = 0; q.greet = false;
      if (act === "flag") { if (k === won) { q.arms = 2.7 + 0.2 * Math.sin(now * 7); q.lift = Math.max(0, Math.sin(now * 8)) * 0.12; } else q.reach = 1.1 + 0.4 * Math.sin(now * 5); }
      else if (k === won) { q.reach = 0.9 + 0.5 * Math.sin(now * 6); } else q.greet = true;
    }
  };
  return () => {
    for (const o of f.near.concat(f.far)) { f.g.remove(o); o.material.dispose(); }
    f.near = near; f.far = far; f.after = null; pole.position.y = y; pole.visible = true;
    f.men.forEach((p, k) => { delete p.arms; Object.assign(p, was[k]); });
  };
}
// the cat has heard it all before
function feudCat(g, a, y, p) {
  const cat = catShape(0), M0 = mat(0xffffff, { vertexColors: true }), c = new THREE.Group(), head = new THREE.Mesh(cat.head, M0), body = new THREE.Mesh(cat.body, M0), tail = new THREE.Mesh(cat.tail, M0);
  head.position.set(0, 0.32, 0.05); tail.position.set(0, 0.06, -0.15); tail.rotation.x = 1.35; body.castShadow = true; c.add(body, head, tail); c.position.set(a, y, p); c.scale.setScalar(1.35); c.name = "feudCat"; g.add(c); life.feud.cat = head;
}
// the group they stand in, and box(width, height, depth, a, up, p, colour), which gathers a still shape in l
function feudStage({ x, z, road, to }, add) {
  const y0 = groundY(x, z), g = add(new THREE.Group()), high = (p, a) => groundY(...to(p, a)) - y0, l = [];
  g.name = "feud"; life.feud.g = g; g.position.set(x, y0, z); g.rotation.y = road; // its own +z looks at the road, +x along it
  return { y0, g, high, l, box: (w, h, d, a, up, p, c) => l.push([new THREE.BoxGeometry(w, h, d).translate(a, high(p, a) + up + h / 2, p), c]), done: () => { const still = new THREE.Mesh(mergeGeo(l), mat(0xffffff, { vertexColors: true })); l.forEach(([e]) => e.dispose()); still.castShadow = still.receiveShadow = true; g.add(still); } };
}
function placeFeud(w, add) {
  const [u, side0, ...cars] = T.feud, { a: A, front: P, back: B } = FEUD_YARD, at = feudRoom(w, u, side0, FEUD_YARD, 1.3, 5); if (!at) return;
  const { x, z, road, to } = at, { y0, g, high, l, box, done } = feudStage(at, add), white = feudWhite;
  // a low picket fence round it, and one between the two gardens
  const across = (p) => { const n = Math.round(A * 2 / 0.205); for (let k = 0; k <= n; k++) box(0.07, 0.62, 0.03, -A + k * A * 2 / n, 0.06, p, white); for (let a = -A + 0.5; a < A; a += 1) for (const h of [0.2, 0.5]) box(1.02, 0.06, 0.04, a, h, p, white); };
  across(P); across(B); for (const a of [-A, 0, A]) feudFence(box, a, B, P);
  box(0.34, 0.68, 0.3, 0, 0.02, P - 0.02, white); // the gatepost the cat sits on
  // each his own house, looking at the road, with a letterbox, a path and gravel for the car; and each his flag, for neither will do without
  const ground = [], place = { x, z, i: at.i, to, y0 }, strip = (p0, p1, a, w, c) => ground.push([driveStrip(place, p0, p1, a, w), c]);
  [-1, 1].forEach((e, k) => {
    const [hx, hz] = to(-8.2, e * 6.9); house(hx, hz, road, FEUD_HOUSES[k], groundY(hx, hz), 0, false);
    strip(-1.9, 1.3, e * 5.1, 6.6, 0xa89c86); strip(-5.2, -1.9, e * 6.9, 1.3, 0xb8ab93);
    box(0.08, 1.05, 0.08, e * 10.6, 0, P - 0.35, 0x6d5a44); box(0.3, 0.26, 0.42, e * 10.6, 1.05, P - 0.35, k ? 0xb8372c : 0x2f6f9f);
    const up = high(-4.6, e * 1.5); l.push([new THREE.CylinderGeometry(0.05, 0.08, 9, 10).translate(e * 1.5, up + 4.5, -4.6), 0xf4f4f0], [ball(0.11, 0.11, 0.11, e * 1.5, up + 9.05, -4.6, 10), 0xd8b23a]);
    addFlag(g, e * 1.5, up + 8.85, -4.6, 2.4, 1.5, road); life.feud.flags.push(life.flags[life.flags.length - 1].pivot);
  });
  const paths = add(new THREE.Mesh(mergeGeo(ground), mat(0xffffff, { vertexColors: true, tex: "gravel", polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }))); ground.forEach(([e]) => e.dispose()); paths.position.set(x, y0, z); paths.receiveShadow = true; paths.name = "feudPaths";
  // and on the fence the sign that neither of them minds: no cars here
  const sy = high(-1.9, 0); l.push([new THREE.CylinderGeometry(0.035, 0.035, 2.7, 8).translate(0, sy + 1.35, -1.9), 0x9aa0a4]);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), mat(0xffffff, { map: feudSign(), roughness: 0.5 })); sign.position.set(0, sy + 2.6, -1.85); sign.name = "noCars"; g.add(sign);
  done();
  // each with his car, nose to nose
  cars.forEach((name, k) => { const e = k ? 1 : -1; feudCar(g, name, e * 4.9, high(-0.3, e * 4.9) + 0.05, -0.3, -e * Math.PI / 2 + e * 0.32); feudMan(...to(0.7, e * 0.95), road - e * Math.PI / 2, townOf(name), k, true); });
  feudCat(g, 0, high(P - 0.02, 0) + 0.7, P - 0.02);
}
// what became of their rally, on another level
function placeTale(w, add) {
  const [u, side0, what, ...cars] = T.tale, size = TALE_BOX[what], at = feudRoom(w, u, side0, size, 0.9, 1.8); if (!at) return;
  const { road, to, ahead } = at, { g, high, l, box, done } = feudStage(at, add), towns = cars.length ? cars.map(townOf) : Object.keys(FEUD_TOWNS), man = (k, p, a, rest, talk) => feudMan(...to(p, a), road + rest, towns[k], k, talk);
  const row = (put, step) => { for (let a = -size.a + 0.3; a < size.a; a += step) put(a, size.front - 0.15); }; // along the road, so you see where it ends
  if (what === "tow") {
    row((a, p) => { const y = high(p, a); l.push([new THREE.CylinderGeometry(0.05, 0.19, 0.62, 12).translate(a, y + 0.33, p), 0xe8591c], [new THREE.CylinderGeometry(0.1, 0.135, 0.16, 12).translate(a, y + 0.4, p), feudWhite]); box(0.44, 0.04, 0.44, a, 0, p, 0xe8591c); }, 2.84);
    const gap = (e) => high(-0.3, e) + 0.05, e = 3.75 * ahead, second = [0, 1].map((k) => feudCar(g, cars[k], k ? -e : e, gap(k ? -e : e), -0.3, ahead * Math.PI / 2))[1];
    const rope = new THREE.CatmullRomCurve3([-1.6, 0, 1.6].map((a) => new THREE.Vector3(a, high(-0.3, a) + (a ? 0.46 : 0.3), -0.3))); l.push([new THREE.TubeGeometry(rope, 12, 0.03, 6), 0xc8342b]);
    for (let k = 0; k < 3; k++) { const v = k * Math.PI * 2 / 3, a = -ahead * 7; l.push([new THREE.BoxGeometry(0.03, 0.09, 0.62).translate(0, -0.17, 0).rotateX(v).translate(a, high(0, a) + 0.24, -0.3), 0xe0241c]); } // the warning triangle behind them
    man(0, 1.05, ahead * 0.75, -ahead * Math.PI / 2, true); man(1, 1.05, -ahead * 0.75, ahead * Math.PI / 2, true);
    second.geometry.computeBoundingBox(); feudCat(g, -e, gap(-e) + second.geometry.boundingBox.max.y, -0.3); // it stays in the warm, on the roof
  } else {
    row((a, p) => l.push([ball(0.2 + 0.05 * Math.sin(a * 7), 0.15, 0.17, a, high(p, a) + 0.08, p, 8), T.winter ? 0x8d9299 : 0xe9e6dc]), 0.95);
    feudFence(box, 0, -1.4, 1.2); box(0.3, 0.68, 0.3, 0, 0.02, 1.2, feudWhite); feudCat(g, 0, high(1.2, 0) + 0.7, 1.2);
    [-1, 1].forEach((e, k) => {
      if (what === "signs") { // each a little larger than the other's
        const W1 = k ? 3.9 : 3.1, H1 = k ? 1.15 : 0.85, up = k ? 2.2 : 1.7, a = e * 3.2, y = high(-0.6, a), turn = -ahead * 0.45, q = Math.cos(turn), n = Math.sin(turn);
        for (const f of [-0.36, 0.36]) box(0.12, up + H1 * 0.9, 0.1, a + f * W1 * q, 0, -0.68 - f * W1 * n, 0x7a5c3e);
        const map = feudBoard(FEUD_TOWNS[towns[k]], k), face = mat(0xffffff, { map, roughness: 0.8, ...(T.lamps ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 } : {}) }), edge = mat(0x7a5c3e), o = new THREE.Mesh(new THREE.BoxGeometry(W1, H1, 0.06), [edge, edge, edge, edge, face, edge]);
        o.position.set(a, y + up + H1 / 2, -0.6); o.rotation.set(0, turn, k ? 0.03 : -0.05); o.castShadow = true; o.name = "feudSign"; g.add(o);
        man(k, 0.4, e * 0.85, -e * Math.PI / 2, true);
      } else { // his own table, with a flask, a cup and buns, and his back to the other
        const a = e * 2, top = 0.72; for (const f of [-0.32, 0.32]) for (const p of [-0.45, 0.45]) box(0.04, top, 0.04, a + f, 0, p, 0x9aa0a4);
        box(0.8, 0.05, 1.1, a, top, 0, k ? 0xb8372c : 0x2f6f9f); const y = high(0, a) + top + 0.05;
        l.push([new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12).translate(a, y + 0.15, -0.28), 0xb9322b], [new THREE.CylinderGeometry(0.05, 0.05, 0.07, 12).translate(a, y + 0.335, -0.28), 0xe6e8ea], [new THREE.CylinderGeometry(0.045, 0.035, 0.08, 12).translate(a - e * 0.2, y + 0.04, 0.02), feudWhite], [new THREE.CylinderGeometry(0.17, 0.12, 0.03, 16).translate(a, y + 0.015, 0.3), feudWhite]);
        for (const [f, p] of [[-0.06, 0.26], [0.07, 0.28], [0, 0.37]]) l.push([ball(0.065, 0.045, 0.065, a + f, y + 0.06, p, 8), 0xb9793f]);
        man(k, 0, e * 1.1, e * Math.PI / 2, false);
        feudCar(g, cars[k], e * 5.3, high(-0.6, e * 5.3) + 0.05, -0.6, e * Math.PI / 2);
      }
    });
  }
  done();
}
// a home-made board: planks, painted by hand, with the town he swears by
function feudBoard(town, k) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 148; const x = c.getContext("2d");
  x.fillStyle = k ? "#a8322a" : "#2a5f8f"; x.fillRect(0, 0, 512, 148); x.fillStyle = "#0003"; for (const y of [48, 98]) x.fillRect(0, y, 512, 3);
  x.fillStyle = "#fff8e4"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `800 ${k ? 66 : 78}px Rubik, sans-serif`; x.fillText(town + (k ? "!!" : "!"), 256, 78, 480);
  const m = new THREE.CanvasTexture(c); m.anisotropy = 4; return m;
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
  if (f.cat) f.cat.rotation.y = 0.9 * Math.max(-1, Math.min(1, 3 * Math.sin(t * Math.PI / 3.5)));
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
