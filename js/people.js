// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: people at home who do something, and what goes with them. Called from placeHomes() (homes.js) for every
// cottage beside the road: a veranda with somebody who waves and a cat, somebody who mows the lawn, rakes leaves or clears
// snow in the garden, and the lights: a lamp by the door and windows that go on at dusk. And from buildWorld() for a level
// with `work`: a tractor that ploughs a field, with gulls behind it. It never uses rnd(), and no obstacle depends on a setting.
//
// Nobody can be reached by a car: the veranda is one solid box, and who works does so behind the garden's fence.

const CATS = [[0x8d8a84, 0x5a5854], [0xd08a48, 0xf0dcc0], [0x24232a, 0xf2f0ec], [0xece6da, 0xb9a88c]]; // coat, chest and tail's tip
const VERANDA = { p: 3, a: 3.9, hp: 1.02, ha: 0.88 }; // before the front window that lies nearest to the road
const LAMP_FAR = 420; // up to so many metres you see the light beside a door
const catGeo = {};

// a cat that sits up: its body, its head and its tail apart, so that they can move
function catShape(k) {
  if (catGeo[k]) return catGeo[k];
  const [c, l] = CATS[k], head = [[ball(0.07, 0.062, 0.068, 0, 0.045, 0.02, 10), c], [ball(0.034, 0.026, 0.03, 0, 0.025, 0.075, 7), l], [ball(0.008, 0.006, 0.006, 0, 0.036, 0.106, 5), 0xc07a78]];
  for (const e of [-1, 1]) head.push([new THREE.ConeGeometry(0.026, 0.055, 4).rotateZ(-e * 0.25).translate(e * 0.04, 0.115, 0.01), c], [ball(0.011, 0.012, 0.008, e * 0.028, 0.055, 0.078, 6), 0x2c3a14]);
  const body = [[limb(0.055, 0.1, 0.32).rotateX(0.28).translate(0, 0.17, -0.02), c], [ball(0.1, 0.085, 0.13, 0, 0.085, -0.06, 10), c], [ball(0.045, 0.09, 0.035, 0, 0.21, 0.065, 8), l]];
  for (const e of [-1, 1]) body.push([limb(0.028, 0.022, 0.2, e * 0.035, 0.1, 0.085, 7), c], [ball(0.026, 0.018, 0.036, e * 0.035, 0.018, 0.1, 6), l]);
  const tail = [[limb(0.024, 0.02, 0.26, 0, -0.12, 0, 7), c], [ball(0.022, 0.04, 0.022, 0, -0.25, 0, 7), l]];
  return (catGeo[k] = { body: mergeGeo(body), head: mergeGeo(head), tail: mergeGeo(tail) });
}

// What they work with, held before them by somebody who looks along +z: the lawn mower, the rake, the snow scoop
function toolGeo(kind) {
  const l = [], up = new THREE.Vector3(0, 1, 0), box = (w, h, d, x, y, z, c) => l.push([new THREE.BoxGeometry(w, h, d).translate(x, y, z), c]);
  const rod = (a, b, r, c) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), n = D.length(), g = new THREE.CylinderGeometry(r, r, n, 7); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, D.normalize()))); l.push([g.translate(A.x + b[0] / 2 - a[0] / 2, A.y + b[1] / 2 - a[1] / 2, A.z + b[2] / 2 - a[2] / 2), c]); };
  if (kind === "mower") {
    l.push([roundBox(0.5, 0.17, 0.66, 0.07).translate(0, 0.2, 1.15), 0xc0392b], [new THREE.CylinderGeometry(0.14, 0.16, 0.16, 14).translate(0, 0.35, 1.18), 0x2a2c30], [roundBox(0.4, 0.3, 0.34, 0.06).translate(0, 0.32, 0.72), 0x3a4a3c]);
    for (const x of [-0.27, 0.27]) for (const z of [0.93, 1.4]) l.push([new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12).rotateZ(Math.PI / 2).translate(x, 0.1, z), 0x1d1e20]);
    for (const x of [-0.2, 0.2]) rod([x, 0.24, 0.9], [x, 0.98, 0.42], 0.013, 0x33363a); rod([-0.24, 0.98, 0.42], [0.24, 0.98, 0.42], 0.016, 0x33363a);
  } else if (kind === "rake") {
    rod([0.1, 1.2, 0.18], [0, 0.07, 1.25], 0.016, 0xb08a5a); box(0.62, 0.035, 0.04, 0, 0.07, 1.27, 0xb08a5a); for (let k = 0; k < 11; k++) box(0.012, 0.08, 0.012, -0.28 + k * 0.056, 0.035, 1.28, 0x8a6a44);
  } else { // a scoop as wide as a path, pushed by its bow
    box(0.74, 0.02, 0.56, 0, 0.05, 1.18, 0xc0392b); box(0.74, 0.34, 0.02, 0, 0.21, 0.9, 0xc0392b); for (const x of [-0.37, 0.37]) box(0.02, 0.26, 0.56, x, 0.17, 1.18, 0xc0392b);
    l.push([ball(0.32, 0.16, 0.24, 0, 0.16, 1.16, 9), 0xf6f9fd]); for (const x of [-0.25, 0.25]) rod([x, 0.3, 0.9], [x, 1, 0.4], 0.014, 0x3a3d42); rod([-0.25, 1, 0.4], [0.25, 1, 0.4], 0.016, 0x3a3d42);
  }
  const g = mergeGeo(l); l.forEach(([q]) => q.dispose()); return g;
}

// Somebody at work between two places A and B in the garden, by the time of day: `mower` and `scoop` are pushed there and
// back, with a rake they go sideways, slowly, with their face to `face`.
function workWalk(A, B, tool, rake, face, ph) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), dir = Math.atan2(B[0] - A[0], B[1] - A[1]), T0 = L / (rake ? 0.16 : 0.62), turn = rake ? 0.5 : 1.7;
  return (now, p) => {
    const q = (now + ph) % (2 * (T0 + turn)), back = q >= T0 + turn, k = Math.min(1, q % (T0 + turn) / T0), e = smooth01((q % (T0 + turn) - T0) / turn), f = back ? 1 - k : k, moves = k < 1;
    p.x = A[0] + (B[0] - A[0]) * f; p.z = A[1] + (B[1] - A[1]) * f; p.y = groundY(p.x, p.z); p.lift = 0;
    const pull = Math.sin(now * 2.6 + ph);
    p.face = rake ? face + pull * 0.05 : dir + (back ? Math.PI : 0) + e * Math.PI;
    p.swing = rake ? 0.1 * Math.sin(now * 1.3) : moves ? 0.36 * Math.sin(k * L * 4.2) : 0.15 * Math.sin(now * 5); p.reach = rake ? 0.72 + pull * 0.2 : 0.78; // (while you push something both arms stay forward: models.js)
    const c = Math.cos(p.face), s = Math.sin(p.face), z = rake ? pull * 0.16 - 0.1 : 0;
    tool.position.set(p.x + s * z, groundY(p.x + s * 1.1, p.z + c * 1.1) * 0.5 + p.y * 0.5 + (rake && pull > 0.2 ? (pull - 0.2) * 0.08 : 0), p.z + c * z); tool.rotation.y = p.face;
  };
}

// What people do at one home (from placeHomes()): `folk(p, a, …)` puts somebody there, put/box/rod add to its small things,
// `home` is its entry in life.homes. What moves ends up in home.extra, home.cat and home.light.
function placeLife(h, home, { folk, put, box, rod, strip, solid, add, own, white, path }) {
  const { to, n } = h, y0 = groundY(h.x, h.z), cold = !!T.winter, turnTo = h.road;
  home.extra = [];
  const M0 = homeM.moving || (homeM.moving = mat(0xffffff, { vertexColors: true })), mesh = (g, name) => { const o = add(new THREE.Mesh(g, M0)); o.castShadow = true; o.name = name; return o; };
  // who mows, rakes or clears the snow, along the front of the garden
  if (h.garden && n % 2) {
    const p = h.front - (cold ? 1.4 : 1.9), rake = !!T.autumn, a0 = cold ? -5.4 : -4.9, a1 = -9.1, tool = mesh(toolGeo(cold ? "scoop" : rake ? "rake" : "mower"), "tool");
    home.extra.push(tool); folk(p, a0, { tool, lift: 0, swing: 0, go: workWalk(to(p, a0), to(p, a1), tool, rake, h.road + Math.PI, n * 3.7) });
    if (cold) { strip(a0 + 0.6, a1 - 0.6, p, 0.95, path, true); for (const a of [a0 + 1.5, a1 - 1.6]) put(ball(0.55, 0.42, 0.7, 0, 0, 0, 10), 0xf4f7fb, p, a, 0.05); }
    if (rake) { // the leaves that still lie there, and the heap
      const C = [0xd98a3a, 0xb8433a, 0xe0c23e, 0xa8622a]; put(ball(0.7, 0.36, 0.7, 0, 0, 0, 9), 0xb8702c, p - 1.9, -9.6, 0);
      for (let k = 0; k < 90; k++) { const heap = k < 40, w = own() * 6.28, R = Math.sqrt(own()) * 0.72, g = new THREE.PlaneGeometry(0.13, 0.1).rotateX(-Math.PI / 2 + (own() - 0.5) * 0.7); put(g, C[k % 4], heap ? p - 1.9 + Math.cos(w) * R : p - 3 + own() * 3.4, heap ? -9.6 + Math.sin(w) * R : -4.2 - own() * 5, heap ? 0.38 * Math.sqrt(1 - (R / 0.76) ** 2) + 0.02 : 0.035); }
    }
  }
  // the veranda: a deck with a railing before the window, somebody who waves and the cat
  if (!(h.garden && n % 2)) {
    const { p, a, hp, ha } = VERANDA, rail = (dp, da, w, l, y, t) => boxAt(w, t, l, white, p + dp, a + da, y), floor = 0.3;
    const boxAt = (w, t, l, col, pp, aa, y) => { const [x, z] = to(pp, aa); put(new THREE.BoxGeometry(w, t, l), col, pp, aa, y0 + y + t / 2 - groundY(x, z)); }; // (by the house's height, not the land's)
    boxAt(hp * 2, 1.5, ha * 2, 0x8d877e, p, a, floor - 1.56); boxAt(hp * 2 + 0.08, 0.06, ha * 2 + 0.04, 0x9a7a58, p, a, floor - 0.06);
    for (const [y, t] of [[floor + 0.12, 0.05], [floor + 0.86, 0.07]]) { rail(0, ha - 0.04, hp * 2, 0.09, y, t); for (const e of [-1, 1]) rail(e * (hp - 0.04), 0, 0.09, ha * 2, y, t); }
    for (let k = 0; k < 9; k++) rail(-hp + 0.12 + k * (hp * 2 - 0.24) / 8, ha - 0.04, 0.05, 0.04, floor + 0.14, 0.74);
    for (const e of [-1, 1]) for (let k = 0; k < 7; k++) rail(e * (hp - 0.04), -ha + 0.12 + k * (ha * 2 - 0.24) / 6, 0.04, 0.05, floor + 0.14, 0.74);
    for (const e of [-1, 1]) rail(e * (hp - 0.05), ha - 0.05, 0.12, 0.12, floor, 1.02);
    solid(h, p, a, hp, ha, "rail");
    const [x, z] = to(p - 0.25, a), y = y0 + floor;
    folk(p - 0.25, a, { y, face: turnTo, greet: true, lift: 0, swing: 0, reach: 0, go: (now, q, cx, cz) => { // turns to the car that comes by
      const d = Math.hypot(cx - x, cz - z), w = d < 75 ? Math.atan2(cx - x, cz - z) : turnTo + 0.35 * Math.sin(now * 0.21 + n), off = Math.atan2(Math.sin(w - turnTo), Math.cos(w - turnTo)), aim = Math.max(-1.7, Math.min(1.7, off));
      q.face += Math.atan2(Math.sin(turnTo + aim - q.face), Math.cos(turnTo + aim - q.face)) * 0.07;
    } });
    // the cat: on the railing or on the deck
    const S0 = catShape((n + T.seed) % CATS.length), high = n % 4 < 2, [kx, kz] = to(p + hp - 0.06, a + (high ? -0.3 : ha - 0.3)), g = add(new THREE.Group()), body = new THREE.Mesh(S0.body, M0), head = new THREE.Mesh(S0.head, M0), tail = new THREE.Mesh(S0.tail, M0);
    if (!high) g.position.set(...((q) => [q[0], y, q[1]])(to(p + hp - 0.35, a + ha - 0.35))); else g.position.set(kx, y + 0.93, kz);
    g.rotation.y = turnTo; g.scale.setScalar(1.25); head.position.set(0, 0.32, 0.05); tail.position.set(0, 0.06, -0.15); tail.rotation.x = high ? 0.25 : 1.35; g.name = "cat"; body.castShadow = true; g.add(body, head, tail);
    home.cat = { g, head, tail, high, ph: n * 1.7 }; home.extra.push(g);
  }
  // beside the door a lamp, and when it is dark its light on the wall and on the step; the windows with it
  { const pp = -0.98, a = h.house.porch > 4.5 ? 5.04 : 3.2, [x, z] = to(pp, a), y = y0 + 2.12, at = (q, col, m) => { const o = add(new THREE.Mesh(q, m || homeM.lamp || (homeM.lamp = mat(0x26282b)))); o.position.set(x, y, z); o.name = "doorLamp"; home.extra.push(o); return o; };
    const cap = new THREE.ConeGeometry(0.13, 0.1, 4).rotateY(Math.PI / 4 + h.rot).translate(0, 0.19, 0), foot = new THREE.BoxGeometry(0.16, 0.03, 0.16).rotateY(h.rot).translate(0, -0.14, 0); at(mergeGeo([cap, foot]), 0);
    const glass = at(new THREE.CylinderGeometry(0.075, 0.06, 0.26, 8), 0, new THREE.MeshBasicMaterial({ color: 0xe9e6da }));
    if (T.lamps) {
      const soft = softSpot(), glow = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, color: 0xffb860, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); glow.position.set(...((q) => [q[0], y, q[1]])(to(pp, a + 0.25))); glow.scale.setScalar(2.1); glow.name = "doorGlow";
      const pool = add(new THREE.Mesh(new THREE.PlaneGeometry(5, 4).rotateX(-Math.PI / 2).rotateY(h.rot), new THREE.MeshBasicMaterial({ map: soft, color: 0xc07a30, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))); { const [gx, gz] = to(pp, a + 1.9); pool.position.set(gx, groundY(gx, gz) + 0.14, gz); } pool.name = "doorPool";
      const early = (n * 0.618 + T.seed * 0.137) % 1 < (T.stars ? 0.6 : 0.25); // at dusk most of them still have to go on
      home.light = { glass, glow, pool, pane: h.house.pane, full: h.house.pane.emissiveIntensity, early, sees: 45 + (n * 37 + T.seed) % 60, on: true, k: 1 };
      setLight(home.light);
    } }
}
const LAMP_ON = new THREE.Color(0xffdc9a), LAMP_OFF = new THREE.Color(0x4a4a46);
function setLight(l) { l.pane.emissiveIntensity = l.full * l.k; l.glass.material.color.lerpColors(LAMP_OFF, LAMP_ON, l.k); l.glow.material.opacity = 0.75 * l.k; l.pool.material.opacity = 0.5 * l.k; }

// Before every picture: the lights that go on as you come by (in a race; else all are on), the cats and what lies far away
function stepPeople(dt, t, cx, cz) {
  const sec = typeof raceSec === "function" ? raceSec() : null;
  for (const h of life.homes) {
    const d = Math.hypot(h.x - camera.position.x, h.z - camera.position.z), l = h.light, c = h.cat;
    for (const o of h.extra) o.visible = d < HOME_SMALL;
    if (l) {
      l.glow.visible = d < LAMP_FAR; l.pool.visible = d < HOME_SMALL;
      if (sec == null) l.on = true; else if (sec < 0.05) { l.on = l.early; l.k = l.on ? 1 : 0; setLight(l); } else if (!l.on && Math.hypot(h.x - cx, h.z - cz) < l.sees) l.on = true;
      if (l.on && l.k < 1) { l.k = Math.min(1, l.k + dt * 5); setLight(l); }
    }
    if (c && d < 90) { // it looks round, at you when you come by, and its tail moves
      const to = Math.atan2(cx - h.x, cz - h.z) - c.g.rotation.y, near = Math.hypot(cx - h.x, cz - h.z) < 50, want = near ? Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(to), Math.cos(to)))) : 0.7 * Math.sin(t * 0.31 + c.ph) * Math.sin(t * 0.13 + c.ph);
      c.head.rotation.y += (want - c.head.rotation.y) * Math.min(1, dt * 5); c.head.rotation.x = near ? 0 : 0.12 * Math.sin(t * 0.4 + c.ph);
      c.tail.rotation.z = (c.high ? 0.22 : 0.45) * Math.sin(t * 1.3 + c.ph);
    }
  }
}

// A field that is being ploughed: `work` [[lap fraction, side], …] (where to start looking for room). The tractor goes up
// one side and down the other by tramTime(), the race clock, so everyone who races meets it in the same place; it is a
// `train` for the collisions: it goes on, whatever stands in its way.
const WORK_A = 24, WORK_R = 5.4, WORK_MS = 2.1, WORK_IN = 13, WORK_LONG = 4 * WORK_A + 2 * Math.PI * WORK_R; // half the straights, half between them, its speed, metres from the road, one round
function placeWork({ clear, keep, sm, crowdAt, wet, corr, dam }, add) {
  life.work = [];
  for (const [u, side] of T.work) {
    let at = null;
    for (let k = 0; k < 60 && !at; k++) {
      const i = Math.round(u * M) + k * sm(8), s = S[i % M]; if (T.stage && i > T.fin - sm(80)) break;
      const off = (W / 2 + WORK_IN + 9) * side, x = s.x + s.nx * off, z = s.z + s.nz * off, rot = Math.atan2(s.tx, s.tz), c = Math.cos(rot), q = Math.sin(rot), to = (a, b) => [x + a * q + b * c, z + a * c - b * q]; // a along the road, b across
      if ([-4, -2, 0, 2, 4].some((j) => { const e = (i + sm(j * 8) + M) % M; return wet[e] || corr[e] || cityK[e] || iceK[e] || dam[e] || crowdAt(e, side); })) continue;
      if (![-27, -14, 0, 14, 27].every((a) => clear(...to(a, 0), 9.5))) continue;
      let lo = 1e9, hi = -1e9, bad = false;
      for (let a = -33; a <= 33; a += 5.5) for (const b of [-8, 0, 8]) { const p = to(a, b), y = groundY(...p); lo = Math.min(lo, y); hi = Math.max(hi, y); if (roadDist(...p) < W / 2 + 8 || waterAt(...p) != null) bad = true; }
      if (bad || hi - lo > 6 || obstacles.some((o) => { const dx = o.x - x, dz = o.z - z; return Math.abs(dx * q + dz * c) < 34 + o.r && Math.abs(dx * c - dz * q) < 9 + o.r; })) continue;
      at = { x, z, rot, to, i: i % M };
    }
    if (!at) { console.error("No room for a field to plough at " + u); continue; }
    const { to } = at, n = life.work.length; for (const a of [-28, -14, 0, 14, 28]) for (const b of [-4, 4]) keep.push({ x: to(a, b)[0], z: to(a, b)[1], r: 8 });
    { const e = roadDist(...to(0, 9)) < roadDist(...to(0, -9)) ? 1 : -1; for (const a of [-22, -11, 0, 11, 22]) keep.push({ x: to(a, e * 14)[0], z: to(a, e * 14)[1], r: 7 }); } // and a view of it from the road
    // the earth: ridges along it, sinking into the grass at its edge
    const pos = [], idx = [], col = [], NA = 30, NB = 46, r = ownRnd(T.seed * 13 + n);
    for (let j = 0; j <= NA; j++) for (let k = 0; k <= NB; k++) {
      const a = (j / NA * 2 - 1) * 31, b = (k / NB * 2 - 1) * 8.4, edge = j === 0 || k === 0 || j === NA || k === NB, [x, z] = to(a + (edge ? r() - 0.5 : 0), b), ridge = k % 2;
      pos.push(x, groundY(x, z) + (edge ? -0.15 : 0.08 + ridge * 0.13 + r() * 0.05), z); const m = (ridge ? 1 : 0.62) * (0.88 + r() * 0.2); col.push(m, m, m);
    }
    for (let j = 0; j < NA; j++) for (let k = 0; k < NB; k++) { const e = j * (NB + 1) + k, f = e + NB + 1; idx.push(e, e + 1, f, f, e + 1, f + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(NB + 5) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); }
    const earth = add(new THREE.Mesh(g, mat(0x6b4c34, { vertexColors: true, tex: "gravel", tm: 1.3 }))); earth.receiveShadow = true; earth.name = "ploughed";
    // the tractor with its plough
    const unit = add(new THREE.Group()), tm = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 }), part = (kind, c, z, roof) => { const o = new THREE.Mesh(propShape(kind, c, roof), tm); o.castShadow = o.receiveShadow = true; o.position.z = z; unit.add(o); return o; };
    part("tractor", [0x2f6f9f, 0xb8372c][n % 2], 0, 0xf0ede5); const plough = part("plough", 0xc8501e, -3.35); unit.name = "workTractor";
    const o = { x: 0, z: 0, r: Math.hypot(1.15, 3.6), kind: "train", hx: 1.15, hz: 3.6, rot: 0, vx: 0, vz: 0 }; obstacles.push(o);
    const gulls = { x: at.x, z: at.z, y: 0, R: 4.5, w: 0.75, a: n, birds: [] }, w = { ...at, unit, plough, o, gulls, ph: n * 31 };
    if (!T.stars) { const G = gullShapes(), gm = mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }); for (let k = 0; k < 7; k++) { const b = new THREE.Group(), l = new THREE.Mesh(G.l, gm), q = new THREE.Mesh(G.r, gm); b.add(new THREE.Mesh(G.body, gm), l, q); b.name = "gull"; b.scale.setScalar(1.15); b.userData.afar = true; add(b); gulls.birds.push({ g: b, l, r: q, off: [(r() - 0.5) * 8, r() * 3 - 1, (r() - 0.5) * 8], ph: r() * 6.28 }); } life.birds.push(gulls); }
    life.work.push(w);
  }
  stepWork(0);
}
// where the tractor is `s` metres into its round: [along the road, across, heading from the road's, does it plough]
function workAt(s) {
  const L = 2 * WORK_A, B = Math.PI * WORK_R; s = ((s % WORK_LONG) + WORK_LONG) % WORK_LONG;
  if (s < L) return [s - WORK_A, WORK_R, 0, true]; s -= L;
  if (s < B) { const w = s / WORK_R; return [WORK_A + Math.sin(w) * WORK_R, Math.cos(w) * WORK_R, w, false]; } s -= B;
  if (s < L) return [WORK_A - s, -WORK_R, Math.PI, true]; const w = (s - L) / WORK_R; return [-WORK_A - Math.sin(w) * WORK_R, -Math.cos(w) * WORK_R, Math.PI + w, false];
}
// puts the tractors and their obstacles where they are now: from stepLife(), and in a race before every fixed step
function stepWork(sec = tramTime()) {
  for (const w of life.work) {
    if (sec === w.now) continue; w.now = sec;
    const [a, b, turn, digs] = workAt(sec * WORK_MS + w.ph), [x, z] = w.to(a, b), h = w.rot - turn, s = Math.sin(h), c = Math.cos(h), y = (d, e) => groundY(x + s * d + c * e, z + c * d - s * e), f = y(1.4, 0), k = y(-0.9, 0), l = y(0, 0.85), r = y(0, -0.85);
    w.unit.position.set(x, (f * 0.9 + k * 1.4) / 2.3 + 0.08, z); w.unit.rotation.set(-Math.atan2(f - k, 2.3), h, Math.atan2(l - r, 1.7), "YXZ"); w.plough.position.y = digs ? 0.02 : 0.42;
    w.o.x = x - s * 1.25; w.o.z = z - c * 1.25; w.o.rot = h; w.o.vx = s * WORK_MS; w.o.vz = c * WORK_MS;
    w.gulls.x = x - s * 5; w.gulls.z = z - c * 5; w.gulls.y = k + 3.4;
  }
}
// @license-end
