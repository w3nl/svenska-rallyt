// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: what makes a cottage beside the road a home, called from buildWorld() for every house() there: a gravel
// drive with one of our own cars, a path to the door, a letterbox, a wood stack, flower beds, and behind the house a closed
// garden with fruit trees, washing, a swing or a trampoline, and who lives there; in winter ploughed snow, a sledge, a
// snow lantern and a shovel, and smoke from the chimney when it is cold or dark. It never uses rnd(), and no obstacle
// depends on a setting.
//
// The yard has its own measures: p metres from the middle of the house towards the road, a metres along the road on the
// side of the front door (js/houses.js: house() is 8 × 6 m, its door at a = 3, its gables at p = ±4).

const HOME_DRIVE = 8.4, HOME_CARS4 = ["Älg", "Gulsparv", "Varg", "Svan"]; // where the drive lies; who is parked there
const HOME_NEAR = 85, HOME_SMALL = 240; // up to so many metres the real car is drawn, and the small things
const homeCarGeo = {}; // the parked cars as one shape each, kept for every level

// Is there room at a house (before the house itself is in keep)? What does not fit is left out.
function planHome(x, z, rot, r, n, i, { free, sm, wet, corr, crowdAt }) {
  const c = Math.cos(rot), q = Math.sin(rot), to = (p, a) => [x + p * r * c + a * q, z - p * r * q + a * c], room = (l, pad) => l.every(([p, a]) => free(...to(p, a), pad) && Math.abs(groundY(...to(p, a)) - groundY(x, z)) < 1.6);
  const step = T.len / (T.fin || M), calm = (a) => !crowdAt((i + Math.round(a / step) + M) % M, r); // (no crowd stands there)
  const h = { x, z, rot, r, n, to, road: Math.atan2(r * c, -r * q), front: T.banks ? 3.9 : 6.5 }; // road: the way to the road
  const j = nearest(...to(13, HOME_DRIVE), i, 30); // the road sample where the drive comes out (in a bend not the one beside it)
  const plain = [-1, 0, 1].every((k) => { const e = (j + k * sm(5) + M) % M; return !wet[e] && !corr[e] && !cityK[e] && !iceK[e]; });
  h.i = j; h.drive = plain && calm(HOME_DRIVE) && room([[-2.5, HOME_DRIVE], [1, HOME_DRIVE], [5, HOME_DRIVE], [9, HOME_DRIVE]], 1.9);
  // a garage behind the drive where there is level room for it, else a carport over it; at one home in three neither
  const lies = (l) => l.every((p) => Math.abs(groundY(...to(p, HOME_DRIVE)) - groundY(...to(l[0], HOME_DRIVE))) < 0.45), what = (n + T.seed) % 3;
  h.shed = !h.drive || what === 2 ? null : what === 0 && room([[-6.8, HOME_DRIVE], [-5.6, HOME_DRIVE], [-8.4, HOME_DRIVE]], 2.8) && lies([-6.8, -4.2, -9.4]) ? "garage" : lies([-0.5, -3, 2]) ? "carport" : null;
  h.garden = calm(-3) && calm(-8) && calm(-13) && [-6, -12].every((a) => roadDist(...to(h.front, a)) > W / 2 + (T.banks ? 8.7 : 5)) && room([[-3, -6], [-3, -11], [h.front - 2, -6], [h.front - 2, -11]], 3);
  return h;
}

// is this point in the garden or on the drive? (a fence along a bend would run through them)
function inYard(h, x, z) {
  const dx = x - h.x, dz = z - h.z, c = Math.cos(h.rot), q = Math.sin(h.rot), p = (dx * c - dz * q) * h.r, a = dx * q + dz * c;
  return (h.garden && p > -6 && p < h.front + 0.3 && a > -14 && a < -2.5) || (h.drive && p > -4 && p < 13 && Math.abs(a - HOME_DRIVE) < 3);
}

// a car of ours as one shape with its colours, for one that only stands there
function parkedCar(name) {
  if (homeCarGeo[name]) return homeCarGeo[name];
  const car = makeCar(CARS.find((d) => d.name === name)), parts = [], tint = []; car.group.updateMatrixWorld(true);
  car.group.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry.attributes.normal || !o.material.color) return;
    if (o.material.transparent && o.material.onBeforeCompile !== THREE.MeshStandardMaterial.prototype.onBeforeCompile) return; // (the dirt over the body)
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), flat = g.index ? g.toNonIndexed() : g, k = o.material.color, C0 = o.material.vertexColors && flat.attributes.color;
    parts.push(flat); for (let i = 0; i < flat.attributes.position.count; i++) tint.push(k.r * (C0 ? C0.getX(i) : 1), k.g * (C0 ? C0.getY(i) : 1), k.b * (C0 ? C0.getZ(i) : 1));
  });
  const g = mergeGeo(parts); g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3)); parts.forEach((p) => p.dispose()); disposeTree(car.group);
  return (homeCarGeo[name] = g);
}

// A strip on the ground from p0 to p1 (or, `along`, from a to a), w wide, that follows the land; `road`: it goes on to
// the road. h: { x, z, y0 (where the mesh stands), to(p, a), i (the road sample where it comes out) }
function driveStrip(h, p0, p1, a, w, along, road) {
  const { to, y0 } = h;
  const pos = [], idx = [], N = Math.max(1, Math.round(Math.abs(p1 - p0)));
  for (let k = 0; k <= N; k++) { const p = p0 + (p1 - p0) * k / N; for (const e of [-0.5, 0, 0.5]) { const [x, z] = along ? to(a + e * w, p) : to(p, a + e * w); pos.push(x - h.x, groundY(x, z) - y0 + (e ? 0.06 : 0.1), z - h.z); } }
  if (road) for (let k = 1; k <= 10; k++) for (const e of [-0.5, 0, 0.5]) { // over the verge up to the tarmac, wider at its mouth, lying just above the verge
    const wide = a + e * (w + 2.4 * smooth01((k - 4) / 6)); let end = p1; while (end < p1 + 9 && roadDist(...to(end, wide)) > W / 2 - 0.12) end += 0.05;
    const [x, z] = to(p1 + (end - p1) * k / 10, wide), j = nearest(x, z, h.i, 30), s = S[j], t = S[(j + 1) % M], o = S[(j + M - 1) % M], off = (x - s.x) * s.tx + (z - s.z) * s.tz, next = off > 0 ? t : o, sy = s.y + (next.y - s.y) * Math.min(1, Math.abs(off) / (Math.hypot(next.x - s.x, next.z - s.z) || 1)), by = smooth01((W / 2 + 5.5 - roadDist(x, z)) / 2);
    pos.push(x - h.x, (groundY(x, z) + (e ? 0.07 : 0.1)) * (1 - by) + (sy + VERGE_UP + 0.02) * by - y0, z - h.z);
  }
  for (let k = 0; k < pos.length / 9 - 1; k++) for (const e of [0, 1]) { const A = k * 3 + e, B = A + 3; idx.push(A, B, A + 1, A + 1, B, B + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); } // its upper side up
  return g;
}

// Builds the yards. Gives the fruit trees ([x, z, kind, scale, turn]) and the letterboxes ([x, z, y, turn]), which
// buildWorld() plants and puts up with its other trees and posts.
function* placeHomes(list, keep, add) {
  const out = { trees: [], boxes: [] }, white = 0xf0ede5, wood = 0x8a6f52, cold = T.winter, pickets = [], hedges = [], blooms = [], leaves = [];
  const from = HOME_CARS[Object.keys(LEVELS).find((k) => LEVELS[k].seed === T.seed)], fits = HOME_CARS4.filter((d) => !from || from.includes(d)); // (in a car town: built there)
  life.homes = [];
  const solid = (h, p, a, hp, ha, kind) => { const [x, z] = h.to(p, a); obstacles.push({ x, z, r: Math.hypot(hp, ha), kind, hx: hp, hz: ha, rot: h.rot }); };
  const smokeM = new THREE.SpriteMaterial({ map: softSpot(), color: cold ? 0xd8dbe2 : 0xb9b6b4, transparent: true, opacity: 0, depthWrite: false });
  for (const h of list) {
    yield;
    const { to, r, n } = h, own = ownRnd(T.seed * 31 + n * 7 + 3), y0 = groundY(h.x, h.z), things = [], ground = [], glow = [];
    // a shape at p, a, standing on the land; its own x runs towards the road, its z along the road; s: its colour
    const put = (g, col, p, a, up = 0, turn = 0, into = things) => { const [x, z] = to(p, a); g.rotateY(turn); if (r < 0) g.rotateY(Math.PI); g.rotateY(h.rot); g.translate(x - h.x, groundY(x, z) - y0 + up, z - h.z); into.push([g, col]); };
    const box = (w, t, l, col, p, a, up, turn) => put(new THREE.BoxGeometry(w, t, l), col, p, a, up + t / 2, turn);
    const rod = (rad, len, col, p, a, up) => put(new THREE.CylinderGeometry(rad, rad, len, 7), col, p, a, up + len / 2);
    const at = { x: h.x, z: h.z, i: h.i, to, y0 }, strip = (p0, p1, a, w, col, along, road) => ground.push([driveStrip(at, p0, p1, a, w, along, road), col]);
    const path = cold ? 0xc9ced6 : 0xb8ab93;
    let car = null;
    if (h.drive) {
      strip(h.shed === "garage" ? -4.4 : -3.6, 7.4, HOME_DRIVE, 3.3, cold ? 0xbfc3ca : 0xa89c86, false, true); strip(h.house.porch, HOME_DRIVE - 1.5, 0, 1.3, path, true);
      for (const p of [-2, 2.5, 7]) keep.push({ x: to(p, HOME_DRIVE)[0], z: to(p, HOME_DRIVE)[1], r: 2.6 });
      out.boxes.push([...to(8.7, HOME_DRIVE + 2.5), groundY(...to(8.7, HOME_DRIVE + 2.5)), h.road]);
      if (h.shed) { // the garage or carport
        const p = h.shed === "garage" ? -6.9 : -0.4, [x, z] = to(p, HOME_DRIVE), y = h.shed === "garage" ? groundY(...to(-4.3, HOME_DRIVE)) : groundY(x, z), s = add(carHouse(h.shed, h)); s.position.set(x, y, z); s.rotation.y = h.rot + (r < 0 ? Math.PI : 0);
        if (h.shed === "garage") { solid(h, p, HOME_DRIVE, 2.65, 1.95, "house"); keep.push({ x, z, r: 4 }); } else for (const dp of [-2.7, 2.5]) for (const da of [-1.8, 1.8]) solid(h, p + dp, HOME_DRIVE + da, 0.09, 0.09, "post");
      }
      if (n % 4 !== 3) { // (at one home in four they are out)
        const p = n % 2 ? -0.6 : 0.4, [x, z] = to(p, HOME_DRIVE + 0.1), name = fits[(T.seed + (n % 3 === 0 ? 1 : 0)) % fits.length], def = CARS.find((d) => d.name === name);
        car = { x, z, name, turn: h.road + (own() - 0.5) * 0.06 + (n % 3 === 1 ? Math.PI : 0), col: def.col };
        solid(h, p, HOME_DRIVE + 0.1, def.len / 2, def.wid / 2, "parked");
      }
    } else strip(h.house.porch, 6.8, 0, 1.3, path, true);
    // by the door: a tub of flowers on each side, or a snow shovel and a broom; a doormat
    box(0.8, 0.04, 0.5, 0x5a4a3a, 0, h.house.porch > 4.5 ? 5.25 : 3.6, 0.31);
    if (cold) { rod(0.02, 1.3, wood, 1.55, 3.2, 0.1); box(0.45, 0.42, 0.05, 0xc0392b, 1.55, 3.24, 0.02); } else for (const k of [-1, 1]) { put(new THREE.CylinderGeometry(0.3, 0.22, 0.42, 14), 0x9c5a3c, k * 1.6, 3.7, 0.21); blooms.push([...to(k * 1.6, 3.7), 0.4, n + k]); }
    // the wood stack under its own little roof against the gable away from the road
    for (let k = 0; k < 4; k++) for (let j = 0; j < 14; j++) { const g = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 6); g.rotateZ(Math.PI / 2); put(g, [0xc49a6a, 0xb58858, 0xd0aa7c][(j * 5 + k * 3) % 3], -4.5, -1.6 + j * 0.23 + (k % 2) * 0.11, 0.2 + k * 0.2); }
    for (const a of [-1.8, 1.7]) box(0.5, 1.25, 0.08, wood, -4.5, a, 0); { const g = new THREE.BoxGeometry(0.75, 0.06, 3.8); g.rotateZ(0.2); put(g, cold ? 0xf4f7fb : 0x4a4342, -4.52, -0.05, 1.32); }
    solid(h, -4.6, -0.05, 0.4, 1.9, "house");
    // a bench and a bed of flowers along the gable that looks at the road
    if (!T.banks) { box(0.45, 0.06, 1.6, white, 4.65, 1.4, 0.45); box(0.06, 0.5, 1.6, white, 4.45, 1.4, 0.5); for (const a of [0.7, 2.1]) box(0.4, 0.45, 0.07, white, 4.65, a, 0); }
    if (!cold) { box(0.8, 0.14, 2.6, 0x4a3a2c, 4.7, -1.4, 0); for (let k = 0; k < 6; k++) blooms.push([...to(4.55 + (k % 2) * 0.3, -2.5 + k * 0.44), 0.1, n * 3 + k]); }
    const folk = (p, a, o) => { const [x, z] = to(p, a); life.folk.push(Object.assign({ x, z, y: groundY(x, z), face: h.road + (own() - 0.5) * 0.7, flag: false, h: 0.95 + own() * 0.12, calm: true, home: true }, o)); };
    if (h.garden) {
      const F = h.front, B = -5, A0 = -3.2, A1 = -13, green = !cold && n % 3 === 1;
      for (const [p, a] of [[-2.5, -5.5], [-2.5, -10.5], [F - 2.5, -5.5], [F - 2.5, -10.5]]) keep.push({ x: to(p, a)[0], z: to(p, a)[1], r: 4.2 });
      for (const [p0, a0, p1, a1] of [[-4.2, A0, B, A0], [B, A0, B, A1], [B, A1, F, A1], [F, A1, F, A0], [F, A0, 4.2, A0]]) {
        const L = Math.hypot(p1 - p0, a1 - a0); if (L < 0.2) continue; const N = Math.max(1, Math.round(L / 1.9)), across = p0 !== p1;
        for (let k = 0; k < N; k++) {
          const f = (k + 0.5) / N, p = p0 + (p1 - p0) * f, a = a0 + (a1 - a0) * f, e = to(p0 + (p1 - p0) * k / N, a0 + (a1 - a0) * k / N), g = to(p0 + (p1 - p0) * (k + 1) / N, a0 + (a1 - a0) * (k + 1) / N), [x, z] = to(p, a), ya = groundY(...e), yb = groundY(...g);
          (green ? hedges : pickets).push([x, (ya + yb) / 2, z, Math.atan2(g[0] - e[0], g[1] - e[1]), Math.atan2(ya - yb, L / N), L / N]);
          solid(h, p, a, across ? L / N / 2 + 0.05 : 0.12, across ? 0.12 : L / N / 2 + 0.05, "rail");
        }
      }
      if (!T.treeline || groundY(...to(0, -11)) < T.treeline - 2) out.trees.push([...to(F - 1.9, -11), "fruit", 0.9 + own() * 0.25, own() * 6], [...to(-3, -11.2), "fruit", 0.85 + own() * 0.25, own() * 6]); // (none on the bare fell)
      if (n % 2 === 0) folk(F - 1.3, -5.2 - own() * 1.5, { dogs: true }); // (else somebody is at work there: placeLife())
      if (cold) { // a sledge, a lantern of snowballs with a light in it
        for (const k of [-0.2, 0.2]) box(1.1, 0.05, 0.04, 0xa8322a, 1, -6.2 + k, 0.02); box(0.9, 0.05, 0.5, wood, 1, -6.2, 0.16);
        const at = [F - 3, -8.4]; for (let k = 0; k < 4; k++) for (let j = 0; j < 7 - k * 2; j++) { const w = (j + k * 0.5) / (7 - k * 2) * 6.283, R = 0.36 - k * 0.1; put(new THREE.IcosahedronGeometry(0.13, 1), 0xf4f7fb, at[0] + Math.cos(w) * R, at[1] + Math.sin(w) * R, 0.12 + k * 0.2); }
        put(new THREE.SphereGeometry(0.16, 10, 8), 0xffc060, ...at, 0.3, 0, glow);
        if (n % 2) folk(-0.4, -7.2, { h: 0.6 });
      } else if (n % 3 === 0) { // a swing, and who plays there
        const S1 = 0xa8322a; for (const k of [-1.3, 1.3]) for (const e of [-1, 1]) { const g = new THREE.CylinderGeometry(0.045, 0.045, 2.5, 7); g.rotateX(e * 0.34); put(g, S1, 0.6 + k, -8.6 + e * 0.42, 1.17); }
        box(2.8, 0.08, 0.08, S1, 0.6, -8.6, 2.3); for (const k of [-0.6, 0.6]) { for (const e of [-0.2, 0.2]) box(0.02, 1.8, 0.02, 0x3a3a3c, 0.6 + k + e, -8.6, 0.5); box(0.5, 0.04, 0.22, 0x2f5f8c, 0.6 + k, -8.6, 0.48); }
        folk(-1.9, -7.1, { h: 0.6 }); folk(2.7, -7.4, { h: 0.5 });
      } else if (n % 3 === 1) { // washing on the line
        for (const p of [-3, 3]) { rod(0.05, 2, white, p, -8, 0); box(0.06, 0.06, 1.1, white, p, -8, 1.9); }
        for (const e of [-0.45, 0, 0.45]) box(6, 0.012, 0.012, 0xd8d8d8, 0, -8 + e, 1.93);
        const cols = [0xf4f2ec, 0x2f5f8c, 0xd9b23a, 0xf4f2ec, 0xa8322a, 0x7fa7bc, 0xf4f2ec];
        for (let k = 0; k < 7; k++) box(0.5 + own() * 0.22, 0.6 + (k % 3) * 0.3, 0.02, cols[(k + n) % 7], -2.5 + k * 0.8, -8 + (k % 3 - 1) * 0.45, 1.92 - 0.6 - (k % 3) * 0.3);
      } else { // a trampoline with its net, and children beside it
        const at = [-0.2, -8.7]; put(new THREE.CylinderGeometry(1.45, 1.45, 0.05, 26), 0x1c1e22, ...at, 0.75); { const g = new THREE.TorusGeometry(1.55, 0.12, 8, 26); g.rotateX(Math.PI / 2); put(g, 0x2a6ea8, ...at, 0.76); }
        for (let k = 0; k < 6; k++) { const w = k * 1.047; rod(0.03, 2.5, 0x9aa0a6, at[0] + Math.cos(w) * 1.62, at[1] + Math.sin(w) * 1.62, 0); } { const g = new THREE.TorusGeometry(1.62, 0.02, 5, 26); g.rotateX(Math.PI / 2); put(g, 0x2b2e33, ...at, 2.45); }
        folk(2.4, -8, { h: 0.6 });
      }
      if (n % 2 === 0) { // a playhouse for the children, as the house itself
        const at = [0.9, -11.6], c = h.house.col, roofC = cold ? 0xf4f7fb : 0x4a4342;
        box(1.9, 1.35, 1.5, c, ...at, 0.12); box(2, 0.3, 1.6, 0x8d877e, ...at, -0.12); for (const k of [-0.95, 0.95]) for (const e of [-0.75, 0.75]) box(0.12, 1.38, 0.12, white, at[0] + k, at[1] + e, 0.12);
        for (const k of [0, 1, 2, 3]) box(1.9, 0.18, 1.5 - k * 0.4, c, ...at, 1.46 + k * 0.15);
        for (const k of [-1, 1]) { const e = new THREE.BoxGeometry(2.3, cold ? 0.16 : 0.07, 1.16); e.rotateX(k * 0.68); put(e, roofC, at[0], at[1] + k * 0.44, 1.83); }
        box(0.55, 1.05, 0.05, 0x2f4f6b, at[0] - 0.4, at[1] + 0.78, 0.15); box(0.62, 0.55, 0.04, white, at[0] + 0.45, at[1] + 0.77, 0.6); box(0.48, 0.41, 0.05, T.lamps ? 0xffcf80 : 0x24303c, at[0] + 0.45, at[1] + 0.78, 0.67);
      }
      if (!cold) { // a table with chairs, and berry bushes along the back
        put(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 18), white, -3, -5.2, 0.72); rod(0.04, 0.7, white, -3, -5.2, 0);
        for (const w of [0.4, 2.5, 4.6]) { const p = -3 + Math.cos(w), a = -5.2 + Math.sin(w) * 0.95; box(0.42, 0.05, 0.42, white, p, a, 0.42, w); for (const e of [-0.16, 0.16]) box(0.05, 0.42, 0.36, white, p + e, a, 0); }
        if (n % 2) for (let k = 0; k < 4; k++) leaves.push([...to(-1.6 + k * 1.25, -12.2), 0.8 + own() * 0.3, own() * 6]);
      }
    }
    const home = { x: h.x, z: h.z, small: null, near: null, far: null, plan: h, car };
    placeLife(h, home, { folk, put, box, rod, strip, solid, add, own, white, path }); // what they do, their cat and their lamp (js/people.js)
    // each home: one mesh of small things, one of its paths
    const g = add(new THREE.Group()); g.name = "home"; g.position.set(h.x, y0, h.z);
    const mesh = (l, m, name) => { const o = new THREE.Mesh(mergeGeo(l), m); l.forEach(([e]) => e.dispose()); o.name = name; o.receiveShadow = true; g.add(o); return o; };
    mesh(ground, homeM.ground || (homeM.ground = mat(0xffffff, { vertexColors: true, tex: cold ? "snow" : "gravel", polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })), "homePath");
    const small = mesh(things, homeM.things || (homeM.things = mat(0xffffff, { vertexColors: true })), "homeThings"); small.castShadow = true;
    if (glow.length) mesh(glow, new THREE.MeshBasicMaterial({ vertexColors: true }), "homeGlow");
    home.small = small;
    if (car) {
      const y = groundY(car.x, car.z) + 0.05, stand = (o) => { o.position.set(car.x - h.x, y - y0, car.z - h.z); o.rotation.y = car.turn; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
      home.far = stand(new THREE.Mesh(plainCar(car.col), homeM.things)); home.far.name = "homeCarFar";
      if (SETTINGS.quality !== "low") { yield; home.near = stand(new THREE.Mesh(parkedCar(car.name), homeM.paint || (homeM.paint = mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true, side: THREE.DoubleSide })))); home.near.name = "homeCar"; }
    }
    if (cold || T.lamps || T.autumn) { // the stove is lit (houses.js)
      const [ax, ay, az] = h.house.chimney, cx = h.x + ax * Math.cos(h.rot) + az * Math.sin(h.rot), cz = h.z - ax * Math.sin(h.rot) + az * Math.cos(h.rot); life.smoke = life.smoke || [];
      for (let k = 0; k < 3; k++) { const m = new THREE.Sprite(smokeM.clone()); add(m); life.smoke.push({ m, x: cx, y: y0 + ay, z: cz, ph: k / 3 + n * 0.13, size: 0.45, far: 420 }); }
    }
    life.homes.push(home);
  }
  yield;
  const row = (geo, m, l, f, name) => { if (!l.length) return; const im = add(new THREE.InstancedMesh(geo, m, l.length)); l.forEach((e, i) => { dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); f(e, i, im); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.castShadow = im.receiveShadow = true; im.name = name; dummy.rotation.order = "XYZ"; return im; };
  const lay = ([x, y, z, turn, tip, L]) => { dummy.position.set(x, y, z); dummy.rotation.set(tip, turn, 0, "YXZ"); dummy.scale.set(1, 1, L); };
  const picket = []; for (const y of [0.35, 0.75]) { const g = new THREE.BoxGeometry(0.04, 0.08, 1.02); g.translate(0, y, 0); picket.push(g); } // one metre of fence, made as long as it must be
  for (let k = 0; k < 9; k++) { const g = new THREE.BoxGeometry(0.03, 0.95, 0.055); g.translate(0.03, 0.52, -0.445 + k * 0.111); picket.push(g); }
  row(mergeGeo(picket), mat(0xf0ede5), pickets, lay, "picketFence");
  const hg = roundBox(0.62, 1.25, 1.12, 0.16); hg.translate(0, 0.58, 0); row(hg, mat(T.autumn ? 0x8a7a3a : 0x4c7436, { tex: "grass", tm: 0.9, tn: 1.8 }), hedges, lay, "hedge");
  const cc = new THREE.Color(), cols = T.autumn ? [0xd98a3a, 0xb8433a, 0xe0c23e] : [0xe05a7a, 0xf2f0f4, 0xe0b23a, 0xb04aa8, 0xd8453a];
  row(mergeGeo(Array.from({ length: 7 }, (_, k) => { const w = k * 2.4, R = 0.06 + (k % 3) * 0.07; return new THREE.IcosahedronGeometry(0.075, 0).translate(Math.cos(w) * R, 0.3 + (k % 4) * 0.05, Math.sin(w) * R); })), mat(0xffffff), blooms, ([x, z, up, c], i, im) => { dummy.position.set(x, groundY(x, z) + up, z); dummy.rotation.y = i; im.setColorAt(i, cc.setHex(cols[(c + 50) % cols.length])); }, "homeFlowers");
  row(crossGeo(0.6, 0.42, 3), leafMat("hands", 0xffffff, { sway: 0.1 }), blooms, ([x, z, up], i) => { dummy.position.set(x, groundY(x, z) + up, z); dummy.rotation.y = i; }, "homeLeaves");
  row(crownGeo([[0, 0.45, 0, 0.55, 0.5, 9, 0.8]], 41), leafMat("birch", T.autumn ? 0xb5642c : 0x5d8a3c, { sway: 0.03 }), leaves, ([x, z, s, turn]) => { dummy.position.set(x, groundY(x, z), z); dummy.rotation.y = turn; dummy.scale.setScalar(s); }, "berryBushes");
  for (const k in homeM) delete homeM[k]; // (a level's materials go with it)
  return out;
}
const homeM = {};
// a car from far away: a body, a dark glasshouse and four wheels
function plainCar(col) {
  const l = [[roundBox(1.7, 0.6, 4.4, 0.16).translate(0, 0.66, 0), col], [roundBox(1.4, 0.5, 2.3, 0.12).translate(0, 1.14, -0.3), 0x1c2733], [roundBox(1.36, 0.08, 1.7, 0.03).translate(0, 1.42, -0.35), col]];
  for (const x of [-0.78, 0.78]) for (const z of [-1.35, 1.35]) l.push([new THREE.CylinderGeometry(0.31, 0.31, 0.2, 12).rotateZ(Math.PI / 2).translate(x, 0.31, z), 0x1b1b1d]);
  return mergeGeo(l);
}
// before every picture: the real car near you, the plain one further away, and no small things in the distance
function stepHomes() {
  for (const h of life.homes) {
    const d = Math.hypot(h.x - camera.position.x, h.z - camera.position.z), near = h.near && d < HOME_NEAR;
    h.small.visible = d < HOME_SMALL; if (h.near) h.near.visible = near; if (h.far) h.far.visible = !near;
  }
}
// @license-end
