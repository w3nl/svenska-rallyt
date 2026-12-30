// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: what makes a cottage beside the road a home, called from buildWorld() for every house() there: a gravel
// drive with one of our own cars, a path to the door, a letterbox, a wood stack, flower beds, and behind the house a closed
// garden with fruit trees, washing, a swing or a trampoline, and who lives there; in winter ploughed snow, a sledge, a
// snow lantern and a shovel, and smoke from the chimney when it is cold or dark. It never uses rnd(), and no obstacle
// depends on a setting.
//
// The yard has its own measures: p metres from the middle of the house towards the road, a metres along the road on the
// side of the front door (js/houses.js: house() is 8 × 6 m, its door at a = 3, its gables at p = ±4).

const HOME_DRIVE = 8.4, HOME_KINDS = 3; // where the drive lies; so many of our cars are parked by turns on one level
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

// How often a car that is not an everyday one stands on a drive, next to 1 for those that are not named here: sports cars,
// open ones and very old ones are a rare sight (and then one of its kind on a level), a supercar never stands in the woods.
const HOME_RARE = { Kungsfiskare: 0, Falk: 0.15, Mård: 0.15, Räv: 0.15, Groda: 0.15, Igelkott: 0.15, Grävling: 0.15, Tjäder: 0.2, Svala: 0.2, Rödhake: 0.2, Hjort: 0.25, Örn: 0.25, Järv: 0.25, Duvhök: 0.25, Utter: 0.15, Vessla: 0.25, Fasan: 0.2 };
const homeShare = (d) => (d.name in HOME_RARE ? HOME_RARE[d.name] : 1);
// Which of our cars are parked on this level, two everyday ones first: other ones on every level (in a car town those built there), and no open one
// but on a summer's day. By the level's seed alone, so everyone in a room bumps into the same car.
function homeKinds() {
  const own = ownRnd(T.seed * 17 + 5), from = HOME_CARS[Object.keys(LEVELS).find((k) => LEVELS[k].seed === T.seed)], cold = T.winter || T.autumn || T.lamps || T.rain;
  const pool = CARS.filter((d) => !d.own && homeShare(d) > 0 && (!from || from.includes(d.name)) && !(cold && d.shape.open)), out = [];
  for (let k = 0; k < 3; k++) own(); // (the first numbers from a small seed are all near 0)
  while (out.length < HOME_KINDS && pool.length) {
    const share = pool.map((d) => (out.length > 1 || homeShare(d) === 1 ? homeShare(d) : 0)); let left = own() * share.reduce((s, v) => s + v, 0), i = 0;
    while (i < pool.length - 1 && (left -= share[i]) >= 0) i++;
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}
// a car of ours as one shape with its colours, for one that only stands there: nobody in it, and without the rally's lamps and flaps
function parkedCar(name) { return allSteps(parkedSteps(name)); }
function* parkedSteps(name) { // (a piece at a time, as the world is built: carSteps() in world.js)
  if (homeCarGeo[name]) return homeCarGeo[name];
  const def = CARS.find((d) => d.name === name), car = yield* carSteps({ ...def, parked: true, extra: def.extra.split(" ").filter((e) => !/^(lights\d?|searchlight|flaps)$/.test(e)).join(" ") }), parts = [], tint = []; car.group.updateMatrixWorld(true);
  car.group.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry.attributes.normal || !o.material.color) return;
    if (o.material.transparent && o.material.onBeforeCompile !== THREE.MeshStandardMaterial.prototype.onBeforeCompile) return; // (the dirt over the body)
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), flat = g.index ? g.toNonIndexed() : g, k = o.material.color, C0 = o.material.vertexColors && flat.attributes.color;
    parts.push(flat); for (let i = 0; i < flat.attributes.position.count; i++) tint.push(k.r * (C0 ? C0.getX(i) : 1), k.g * (C0 ? C0.getY(i) : 1), k.b * (C0 ? C0.getZ(i) : 1));
  });
  const g = mergeGeo(parts); g.setAttribute("color", new THREE.Float32BufferAttribute(tint, 3)); parts.forEach((p) => p.dispose()); disposeTree(car.group);
  return (homeCarGeo[name] = g);
}
// The same car in some 1000 triangles instead of 50 000, from its own outline, windows and wheels in `shape`: for one
// further away, at low quality, and for whole rows of them. Gives [what is painted, the rest], so that a row can have
// a colour each. (Its measures are those of makeCar() in world.js.)
function lightCar(def) {
  const P = def.shape, w = def.wid, R = P.r || 0.42, up = P.lift || 0, half = Math.max(...P.body.map((q) => Math.abs(q[0]))), bev = 0.06, yb = P.body[P.body.length - 1][1], cab = P.cab, belt = cab[0][1], last = cab[cab.length - 1], roofY = Math.max(...cab.map((q) => q[1]));
  const paint = [], rest = [], put = (g, col) => (col == null ? paint.push(g.translate(0, up, 0)) : rest.push([g.translate(0, up, 0), col])), box = (a, b, c, x, y, z, col) => put(new THREE.BoxGeometry(a, b, c).translate(x, y, z), col);
  const fz = (y) => profileZ(P.body, y, true) + bev, rz = (y) => profileZ(P.body, y, false) - bev, ly = P.lamps === "popup" ? 0.5 : P.ly;
  // the body with its wheel arches, narrower towards both ends and above the waist
  const floor = []; for (const wz of [P.wr, P.wf]) { const r = R + 0.06, h = P.spats || Math.min(r, profileTop(P.body, wz) - R - 0.1); floor.push([wz - r, yb]); for (let k = 0; k <= 6; k++) { const a = Math.PI * (1 - k / 6); floor.push([wz + Math.cos(a) * r, R + Math.sin(a) * h]); } floor.push([wz + r, yb]); }
  const trim = (x, y, z) => x * (1 - 0.07 * smooth01((Math.abs(z) / half - 0.6) / 0.4)) * (1 - 0.06 * smooth01((y - 0.6) / 0.35)) * (P.prow && y > 0.88 ? (z > 0.7 ? 0.62 : z < -1 ? P.prow : 0.95) : 1);
  put(panelGeo(P.body.concat(floor), w, bev, 1, (x, y, z) => [trim(x, y, z), y, z], 9));
  const gw = w * 0.94 - (P.flush ? P.flush[0] : 0.12), pinch = P.flush ? P.flush[1] : P.round ? 0.22 : 0.12, gx = (y) => gw / 2 * (1 - pinch * smooth01((y - belt) / (roofY - belt)));
  if (P.open) { // the windscreen, the dark cabin with its seats, and the folded hood
    const [[z1, y1], [z2, y2]] = cab, g = new THREE.BoxGeometry(gw * 0.94, Math.hypot(z2 - z1, y2 - y1), 0.04).rotateX(Math.atan2(z2 - z1, y2 - y1)); put(g.translate(0, (y1 + y2) / 2, (z1 + z2) / 2), 0x24323f);
    box(gw - 0.1, 0.05, z1 + 1.15, 0, belt + 0.025, (z1 - 1.25) / 2, 0x1a1b1e); box(gw - 0.06, 0.14, 0.5, 0, belt + 0.07, last[0] + 0.3, 0x1c1d20);
    for (const x of [-0.34, 0.34]) for (const z of [-0.45, -1.02]) box(0.46, 0.28, 0.13, x, belt + 0.13, z, def.seat != null ? def.seat : 0x34363c);
  } else { // a dark glasshouse, the painted roof on it and the sides with the car's own windows
    const base = Math.min(belt, last[1]) - 0.06, ring = cab.concat([[last[0], base], [cab[0][0], base]]), top = cab.filter((q) => q[1] > roofY - 0.14);
    put(panelGeo(ring, gw, 0, 0, (x, y, z) => [Math.sign(x) * gx(y), y, z], 9), 0x24323f);
    put(panelGeo(top.map(([z, y]) => [z, y + 0.03]).concat(top.slice().reverse().map(([z, y]) => [z, y - 0.03])), gw, 0, 0, (x, y, z) => [Math.sign(x) * (gx(y) + 0.01), y, z], 9), def.roof !== def.col ? def.roof : null);
    const path = (L, s) => { L.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); return s; }, sh = path(ring, new THREE.Shape()); for (const q of P.wins || [P.win]) sh.holes.push(path(q, new THREE.Path()));
    for (const k of [-1, 1]) { // (seen from both sides: the material is double)
      const g = new THREE.ShapeGeometry(sh, 1).toNonIndexed(), p = g.attributes.position, n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { const z = p.getX(i), y = p.getY(i); p.setXYZ(i, k * (gx(y) + 0.015), y, z); n.setXYZ(i, k, 0.2, 0); }
      if (k > 0) for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); }
      put(g);
    }
    for (const [z, wide, lean] of P.posts || []) for (const k of [-1, 1]) { const y0 = belt + 0.03, y1 = roofY - 0.1, g = new THREE.BoxGeometry(0.02, y1 - y0, wide).rotateX(-Math.atan2(lean, y1 - y0)).rotateZ(k * Math.atan2(gx(y0) - gx(y1), y1 - y0)); put(g.translate(k * ((gx(y0) + gx(y1)) / 2 + 0.012), (y0 + y1) / 2, z), 0x18191c); }
  }
  // the face: grille, bumpers, lamps and number plates; the tail lights, up the pillars on an estate that has them there
  const old = P.old && !P.doors && !P.posts, wideGrille = P.prow || P.spats ? 0.3 : 0.62; box(w * wideGrille, 0.15, 0.06, 0, ly - (P.lamps === "trio" ? 0.06 : 0), fz(ly) - 0.02, 0x18191c);
  if (P.kit !== "mid") for (const [z, d] of [[fz(yb + 0.18), 1], [rz(yb + 0.18), -1]]) box(w * 0.88, 0.09, 0.08, 0, yb + 0.18, z - d * 0.015, old ? 0xc4c8cc : 0x232428);
  for (const k of [-1, 1]) {
    const x = k * w * 0.36, z = fz(ly) - 0.05;
    if (P.lamps === "round" || P.prow || P.spats || ["owl", "fox"].includes(P.kit)) put(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 12).rotateX(Math.PI / 2).translate(x, ly, z + 0.02), 0xf4f1e2); else box(w * 0.2, 0.13, 0.09, x, ly, z + 0.015, 0xf4f1e2);
    if (P.tail === "pillar") { const y = (belt + roofY) / 2 - 0.02, h = roofY - belt; box(0.1, h * 0.8, 0.07, k * (gx(y) - 0.02), y, profileZ(cab, y, false) + 0.01, 0xb01818); box(0.2, 0.14, 0.07, k * w * 0.4, 0.84, rz(0.84) + 0.025, 0xb01818); }
    else { const y = P.prow || P.spats ? 0.62 : 0.72; box(old ? 0.13 : w * 0.18, 0.15, 0.07, k * w * 0.37, y, rz(y) + 0.02, 0xb01818); }
    box(0.13, 0.09, 0.07, k * (w / 2 + 0.03), belt + 0.08, cab[0][0] - 0.3, def.mirror != null ? def.mirror : 0x18191c);
    if (/rails/.test(def.extra)) box(0.03, 0.03, 1.7, k * (gx(roofY) - 0.05), roofY + 0.08, -0.75, 0x18191c);
  }
  for (const [y, z] of [[yb + 0.2, fz(yb + 0.2) + 0.03], [0.6, rz(0.6) - 0.005]]) box(0.52, 0.11, 0.02, 0, y, z, 0xf2f2ee);
  if (P.kit === "brick" || P.kit === "van") box(gw * 0.72, 0.06, 1.3, 0, roofY + 0.13, -0.6, 0x2a2a2a); // the roof rack
  if (/roofwing/.test(def.extra)) box(gw * 0.8, 0.03, 0.36, 0, roofY + 0.05, -1.3, 0x111214);
  const rim = def.spokes || (def.hub != null && def.hub > 0x808080 ? def.hub : 0xaeb2b6); // the wheels stand on the ground, however high the body is
  for (const z of [P.wf, P.wr]) { rest.push([new THREE.BoxGeometry(w - 0.5, R * 1.7, R * 1.8).translate(0, R + 0.04, z), 0x0c0c0e]); for (const k of [-1, 1]) for (const [r, d, x, n, c] of [[R, 0.24, w / 2 - 0.17, 16, 0x1b1b1e], [R * 0.64, 0.02, w / 2 - 0.045, 10, rim], [R * 0.2, 0.02, w / 2 - 0.035, 6, 0x2a2b2e]]) rest.push([new THREE.CylinderGeometry(r, r, d, n).rotateZ(Math.PI / 2).translate(k * x, R, z), c]); }
  const out = [mergeGeo(paint), mergeGeo(rest)]; paint.forEach((g) => g.dispose()); rest.forEach(([g]) => g.dispose());
  return out;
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
  const kinds = homeKinds(), far = {}, seen = {}; let parked = 0;
  const nextCar = () => { // by turns, but a rare one only once
    let d; do d = kinds[parked++ % kinds.length]; while (homeShare(d) < 1 && seen[d.name]);
    seen[d.name] = true; return d;
  };
  for (const k in homeCarGeo) if (!kinds.some((d) => d.name === k)) { GEO_LATER.add(homeCarGeo[k]); delete homeCarGeo[k]; } // (some 6 MB each: only this level's are kept, and given back once no world shows them: dropUnused())
  life.homes = [];
  const solid = (h, p, a, hp, ha, kind) => { const [x, z] = h.to(p, a); obstacles.push({ x, z, r: Math.hypot(hp, ha), kind, hx: hp, hz: ha, rot: h.rot }); };
  const smokeM = new THREE.SpriteMaterial({ map: softSpot(), color: cold ? 0xd8dbe2 : 0xb9b6b4, transparent: true, opacity: 0, depthWrite: false });
  for (const h of list) {
    yield;
    const { to, r, n } = h, own = ownRnd(T.seed * 31 + n * 7 + 3), y0 = groundY(h.x, h.z), things = [], ground = [], glow = [];
    // put() turns a shape half round on the road's other side (r < 0), which also turns its own z (along the road) round, while
    // `a` is not mirrored: a shape tipped along the road (rotateX) tips by `back` times its angle, or a roof would be a V
    const back = r < 0 ? -1 : 1;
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
        const p = n % 2 ? -0.6 : 0.4, [x, z] = to(p, HOME_DRIVE + 0.1), def = nextCar(), name = def.name;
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
        const S1 = 0xa8322a; for (const k of [-1.3, 1.3]) for (const e of [-1, 1]) { const g = new THREE.CylinderGeometry(0.045, 0.045, 2.5, 7); g.rotateX(e * 0.34 * back); put(g, S1, 0.6 + k, -8.6 + e * 0.42, 1.17); }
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
        for (const k of [-1, 1]) { const e = new THREE.BoxGeometry(2.3, cold ? 0.16 : 0.07, 1.16); e.rotateX(k * 0.68 * back); put(e, roofC, at[0], at[1] + k * 0.44, 1.83); }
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
      const bare = T.winter && h.shed !== "carport", key = bare ? "snowy" : "paint"; // (outside in the snow; under a carport it stays clean)
      const paint = homeM[key] || (homeM[key] = (bare ? snowOn : (m) => m)(mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true, side: THREE.DoubleSide })));
      if (!far[car.name]) { const [a, b] = lightCar(CARS.find((d) => d.name === car.name)); far[car.name] = mergeTinted(a, car.col, b); }
      home.far = stand(new THREE.Mesh(far[car.name], paint)); home.far.name = "homeCarFar";
      if (SETTINGS.quality !== "low") { yield; home.near = stand(new THREE.Mesh(yield* parkedSteps(car.name), paint)); home.near.name = "homeCar"; }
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
// Snow on a car that has stood outside on a winter's level: a white layer on all that faces up (roof, bonnet, boot,
// the windscreen's slope), thick in the middle, in drifts at the edges, as dull as snow. On the material, so the
// shape that is shared with other levels stays as it is; a car under a carport keeps the plain one. Only to look at.
function snowOn(m) {
  const look = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    look.call(m, sh);
    sh.vertexShader = "varying vec3 vSP; varying vec3 vSN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vSP = position; vSN = normal;");
    sh.fragmentShader = `varying vec3 vSP; varying vec3 vSN;
float sHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float sNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sHash(i), sHash(i + vec3(1, 0, 0)), f.x), mix(sHash(i + vec3(0, 1, 0)), sHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(sHash(i + vec3(0, 0, 1)), sHash(i + vec3(1, 0, 1)), f.x), mix(sHash(i + vec3(0, 1, 1)), sHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float sCover = 0.0;
` + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
  float sUp = normalize(vSN).y, sN = sNoise(vSP * 5.0) * 0.6 + sNoise(vSP * 17.0) * 0.4;
  sCover = clamp((smoothstep(0.5, 0.9, sUp) - 0.25 - (sN - 0.5) * 0.5) * 3.0, 0.0, 1.0) * step(0.55, vSP.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98) * (0.92 + 0.08 * sN), sCover);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.95, sCover);");
  };
  m.customProgramCacheKey = () => "snowyCar" + ("LK_LOW" in m.defines ? "Low" : "");
  return m;
}
// both parts of a lightCar() as one, the painted one in colour `col`
function mergeTinted(paint, col, rest) {
  const g = mergeGeo([[paint, col], rest]), k = g.attributes.color, c = rest.attributes.color; k.array.set(c.array, k.array.length - c.array.length); paint.dispose(); rest.dispose();
  return g;
}
// before every picture: the car in full near you, the light one further away, and no small things in the distance
function stepHomes() {
  for (const h of life.homes) {
    const d = Math.hypot(h.x - camera.position.x, h.z - camera.position.z), near = h.near && d < HOME_NEAR;
    h.small.visible = d < HOME_SMALL; if (h.near) h.near.visible = near; if (h.far) h.far.visible = !near;
  }
}
// @license-end
