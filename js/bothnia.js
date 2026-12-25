// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the frozen sea of the Bay of Bothnia, called from buildWorld() in world.js: an icebreaker that cuts an open
// channel through the ice beside the ice road (channel in LEVELS), and pressure ridges, where the ice has been pushed up into a
// wall of slabs that the road jumps over (ridges). Nothing here uses rnd() (ownRnd() from the seed), and no obstacle depends on a setting.
//
// channel { line, from }: `line` is a route as the road's (routePath()), over the ice of the level's icelake and never across the
// road; `from` how many metres of it are cut at the start of a race. The ship goes by the race clock in a race, else by the time
// of day, so everyone sees the same; before its bow the ice is whole, behind it lies open water, where a car sinks.

const CHAN_HALF = 13, SHIP_MS = 8.5, SHIP_BOW = 47; // half the channel's width; the ship's speed; from its middle to where the ice breaks
let FAIRWAY = null; // { pts: [{ x, z, tx, tz, s }, …], step, len, y, set, now, … }, or null
let chanS = 0;      // the place along it that chanD() found

// the line, before the land is made; y: the ice
function chanLay(y) {
  const C = T.channel, r = routePath(C.line, 2, true), n = Math.round(r.len / 12), step = r.len / (n - 1);
  FAIRWAY = { y, len: r.len, step, from: C.from, set: false, now: null, pts: routePath(C.line, n, true).pts.map((p, i) => ({ x: p.x, z: p.z, tx: p.tx, tz: p.tz, s: i * step })) };
  const P = FAIRWAY.pts, x = P.map((p) => p.x), z = P.map((p) => p.z);
  FAIRWAY.box = [Math.min(...x) - 60, Math.max(...x) + 60, Math.min(...z) - 60, Math.max(...z) + 60];
}
// the distance to its middle (1e9 far from it); chanS is then the place along it
function chanD(x, z) {
  const P = FAIRWAY.pts, q = FAIRWAY.box; if (x < q[0] || x > q[1] || z < q[2] || z > q[3]) return 1e9;
  let b = 1e18, n = 0;
  for (let i = 0; i < P.length; i++) { const d = (P[i].x - x) ** 2 + (P[i].z - z) ** 2; if (d < b) { b = d; n = i; } }
  const p = P[n], along = (x - p.x) * p.tx + (z - p.z) * p.tz; chanS = p.s + along;
  if (n === 0 && along < 0 || n === P.length - 1 && along > 0) return Math.sqrt(b);
  return Math.abs((x - p.x) * p.tz - (z - p.z) * p.tx);
}
function chanPos(s) {
  const P = FAIRWAY.pts, f = Math.max(0, Math.min(P.length - 1.001, s / FAIRWAY.step)), i = Math.floor(f), p = P[i], q = P[i + 1], k = f - i;
  return { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k, tx: p.tx + (q.tx - p.tx) * k, tz: p.tz + (q.tz - p.tz) * k };
}

// ---------- by the clock ----------
// The race clock, else the time of day, round and round. In a film (x, z the camera) the ship is where you see it.
function chanTime(x, z) {
  const sec = raceSec(), C = FAIRWAY; if (sec != null) return sec;
  if (mode === "intro" && x != null && chanD(x, z) < 400) return (chanS + 40 - C.from) / SHIP_MS;
  return (Date.now() / 1000) % ((C.len - C.from) / SHIP_MS + 60);
}
// how far along the channel the ship's middle is, and how far the ice is cut
const shipAt = (sec) => Math.min(FAIRWAY.len - 90, FAIRWAY.from + Math.max(0, sec) * SHIP_MS);
// Whether (x, z) is open water now. While the level is being built the whole channel counts, so that nothing is put in it.
function chanOpen(x, z) {
  return !!FAIRWAY && chanD(x, z) < CHAN_HALF && (!FAIRWAY.set || chanS < shipAt(chanTime()) + SHIP_BOW);
}
// puts the ship and the open water where they are at sec; only to look at
function stepChannel(sec, cx, cz) {
  const C = FAIRWAY; if (!C.set) return;
  const s = shipAt(sec), p = chanPos(s), a = chanPos(s - 30), b = chanPos(s + 30), cut = s + SHIP_BOW - 4, g = C.ship;
  if (sec !== C.now) {
    C.now = sec;
    g.position.set(p.x, C.y + 0.06 * Math.sin(sec * 0.9), p.z); g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); g.rotation.x = 0.012 * Math.sin(sec * 0.7); // it climbs onto the ice and breaks it by its weight
    C.water.geometry.setDrawRange(0, 6 * Math.max(0, Math.floor(cut / C.step)));
    for (const f of C.floes) { let lo = 0, hi = f.at.length; while (lo < hi) { const m = (lo + hi) >> 1; if (f.at[m] < cut) lo = m + 1; else hi = m; } f.im.count = lo; }
    for (const l of C.beams) l.rotation.y = l.userData.y + 0.22 * Math.sin(sec * 0.35 + l.userData.y * 9);
  }
  const d = Math.hypot(cx - p.x, cz - p.z);
  C.near = Math.max(0, 1 - d / 260); C.blow = d < 170 && !C.blown && s < C.len - 95; if (C.blow) C.blown = true; else if (d > 500) C.blown = false;
}

// ---------- what you see ----------
// one slab of broken ice, about a metre across and flat on top
function slabGeo(seed) {
  const r = ownRnd(seed), n = 7, sh = new THREE.Shape();
  for (let i = 0; i < n; i++) { const a = (i + r() * 0.6) / n * Math.PI * 2, q = 0.38 + r() * 0.16; sh[i ? "lineTo" : "moveTo"](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -1, 0);
}
function icebreaker() {
  const g = new THREE.Group(), box = (w, h, l, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, y, z); g.add(b); return b; };
  const navy = mat(0x16243c, { roughness: 0.5, side: THREE.DoubleSide }), cream = mat(0xe6cf8e, { roughness: 0.6 }), deck = mat(0x4a5a52, { roughness: 0.8 }), dark = mat(0x23262c), pane = new THREE.MeshBasicMaterial({ color: 0xffdc9c });
  const hull = new THREE.Mesh(hullGeo(23, 15, 104), navy); hull.position.y = 0.6; g.add(hull);
  const boot = new THREE.Mesh(hullGeo(23.2, 2, 104.4), mat(0x8c2a20, { roughness: 0.7, side: THREE.DoubleSide })); boot.position.y = 0.2; g.add(boot);
  box(19.5, 0.4, 76, 0, 7.9, -13, deck); box(17, 0.4, 18, 0, 8.3, 28, deck);
  box(18, 4, 38, 0, 10, 0, cream); box(16.5, 3.4, 28, 0, 13.6, 2, cream); box(15, 3.2, 20, 0, 16.8, 4, cream); box(21, 3.2, 9, 0, 20, 8, cream); box(21.2, 1.4, 9.2, 0, 20.4, 8, pane); box(21.6, 0.5, 10, 0, 21.8, 8, cream);
  for (const [y, w, z0, z1] of [[10.4, 9.03, -17, 17], [13.8, 8.28, -10, 14], [17, 7.53, -4, 12]]) for (const k of [-1, 1]) for (let z = z0; z <= z1; z += 3.4) box(0.08, 0.9, 1.2, w * k, y, z, pane); // rows of lit windows
  for (const x of [-6, -3, 0, 3, 6]) box(1.3, 0.9, 0.08, x, 13.9, 16.03, pane);
  box(5, 7.5, 6, 0, 19.5, -8, navy); box(5.2, 1.4, 6.2, 0, 21.4, -8, mat(0xf0c33a)); box(4, 0.6, 5, 0, 23.4, -8, dark); // the funnel
  box(0.6, 13, 0.6, 0, 28, 7, cream); box(6, 0.3, 0.3, 0, 31, 7, cream); box(3.4, 0.4, 0.5, 0, 33, 7.4, dark); box(0.35, 11, 0.35, 0, 13.5, 40, cream);
  for (const k of [-1, 1]) { const arm = box(0.7, 0.7, 13, 6.5 * k, 14, -25, cream); arm.rotation.x = 0.5; box(1.4, 6, 1.4, 6.5 * k, 11, -20, cream); const boat = new THREE.Mesh(hullGeo(2.6, 2.2, 8), mat(0xd8642a, { side: THREE.DoubleSide })); boat.position.set(9.6 * k, 13, -4); g.add(boat); }
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.5, 28), deck); pad.position.set(0, 9.6, -40); g.add(pad);
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.8, 32), mat(0xf4f4f0)); ring.rotation.x = -Math.PI / 2; ring.position.set(0, 9.88, -40); g.add(ring);
  fuse(g); g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  // deck lights with a glow, the lamps on the masts, and two searchlights that feel their way over the ice ahead
  const map = glowTex(), spot = (x, y, z, c, s) => { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); h.position.set(x, y, z); h.scale.setScalar(s); g.add(h); };
  for (const k of [-1, 1]) { spot(8.8 * k, 12.6, 19.4, 0xffffff, 6); spot(8.5 * k, 12.6, -20, 0xffffff, 5); spot(10.9 * k, 20, 11, k > 0 ? 0xff3020 : 0x30ff50, 3); }
  spot(0, 34.8, 7, 0xffffff, 5); spot(0, 19.3, 40, 0xffffff, 4);
  const beamG = new THREE.CylinderGeometry(0.4, 7, 95, 20, 1, true).translate(0, -47.5, 0).rotateX(-Math.PI / 2), n = beamG.attributes.position.count, col = [];
  for (let i = 0; i < n; i++) { const k = 1 - smooth01(beamG.attributes.position.getZ(i) / 95); col.push(k, k, k * 1.05); }
  beamG.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const beamM = new THREE.MeshBasicMaterial({ color: 0x8a96a8, vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const beams = [-1, 1].map((k) => { const h = new THREE.Group(), b = new THREE.Mesh(beamG, beamM); b.rotation.x = 0.17; h.add(b); h.position.set(8 * k, 22.6, 12); h.userData.y = 0.16 * k; g.add(h); return h; });
  g.name = "icebreaker"; return { g, beams };
}
// the open water, the broken ice in it and pushed up along its edges, the ship
function* placeChannel(add) {
  const C = FAIRWAY, r = ownRnd(T.seed + 91), pos = [], idx = [], P = C.pts;
  P.forEach((p, i) => { for (const k of [-1, 1]) { const w = CHAN_HALF + 0.9 * Math.sin(i * 1.9 + k) + 0.6 * Math.sin(i * 0.7 - k); pos.push(p.x + p.tz * w * k, C.y + 0.05, p.z - p.tx * w * k); } if (i) { const A = i * 2 - 2; idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  C.water = add(new THREE.Mesh(g, waterMat(0x0d2030, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }))); C.water.name = "channel"; C.water.receiveShadow = true; C.water.frustumCulled = false;
  yield;
  // floes: thick in the channel's sides, thin in its middle, and slabs standing on both edges. Sorted along the channel: the
  // ones behind the bow are drawn (stepChannel() sets the count)
  const list = [], shade = new THREE.Color(); C.floes = [];
  for (let s = 2; s < C.len; s += 1.15) {
    const p = chanPos(s), edge = r() < 0.42, k = r() < 0.5 ? -1 : 1, o = (edge ? CHAN_HALF + 0.4 + r() * 1.6 : (1 - r() ** 2.2) * (CHAN_HALF - 1.4)) * k, size = edge ? 1.5 + r() * 2.2 : 1 + r() ** 2 * 4.6;
    list.push({ s, x: p.x + p.tz * o, z: p.z - p.tx * o, y: C.y + (edge ? 0.5 + r() * 0.3 : 0.2), size, h: edge ? 0.4 : 0.5, a: r() * 6.28, tilt: edge ? (0.25 + r() * 0.5) : (r() - 0.5) * 0.06, turn: Math.atan2(p.tx, p.tz) + (k > 0 ? 0 : Math.PI), f: 0.8 + r() * 0.2 });
  }
  yield;
  for (let kind = 0; kind < 3; kind++) {
    const mine = list.filter((_, i) => i % 3 === kind), im = new THREE.InstancedMesh(slabGeo(41 + kind), mat(0xffffff, { tex: "snow", tm: 3, roughness: 0.45 }), mine.length);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // (js/sight.js leaves it alone: its count goes with the ship)
    mine.forEach((q, i) => { dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(0, q.turn, q.tilt, "YXZ"); dummy.scale.set(q.size, q.h, q.size * 0.8); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, shade.setRGB(q.f * 0.86, q.f * 0.94, q.f)); });
    dummy.rotation.order = "XYZ"; im.name = "floes"; im.frustumCulled = false; im.receiveShadow = true; add(im); C.floes.push({ im, at: mine.map((q) => q.s) });
  }
  yield;
  const ship = icebreaker(); C.ship = add(ship.g); C.beams = ship.beams; C.near = 0;
}
// where seals lie: on the ice beside the channel, some way from the road
function chanSeal(c, of) {
  for (let t = 0; t < 40; t++) {
    const s = ((c + 0.5) / of * 0.6 + 0.3) * FAIRWAY.len + t * 14, p = chanPos(s), k = (c + t) % 2 ? 1 : -1, o = (CHAN_HALF + 6) * k, x = p.x + p.tz * o, z = p.z - p.tx * o;
    if (s < FAIRWAY.len - 40 && iceAt(x, z) && roadDist(x, z) > 28 && roadDist(x, z) < 170 && !obstacles.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (6 + q.r) ** 2)) return [x, FAIRWAY.y + 0.05, z];
  }
  return null;
}

// Pressure ridges: at every jump on the ice a wall of slabs right across, on both sides of the road, and under the road's ramp the
// ice pushed up
// How high the flank of a ramp on the ice stands above the ice at (x, z), as placeRidges() draws it: full height up to the
// snowbank, then down to the ice, so a car that goes over the bank rolls off it instead of falling through.
function rampFlank(x, z, sm) {
  for (const u of T.jumps) {
    const c = Math.round(u * M), p = S[c]; if (!iceK[c] || Math.hypot(x - p.x, z - p.z) > 50) continue;
    let best = 1e9, s = p;
    for (let i = c - sm(JUMP_UP) - 1; i <= c + sm(JUMP_DOWN) + 1; i++) { const q = S[i], d = Math.hypot(x - q.x, z - q.z); if (d < best) { best = d; s = q; } }
    const h = Math.max(0, s.y - FAIRWAY.y);
    return h * Math.max(0, Math.min(1, 1 - (best - W / 2 - 6.6) / (2.8 + h * 1.3)));
  }
  return 0;
}
function* placeRidges(sm, add) {
  const r = ownRnd(T.seed + 95), slabs = [], y0 = FAIRWAY ? FAIRWAY.y : 0;
  const pos = [], idx = [];
  for (const u of T.jumps) {
    const c = Math.round(u * M); if (!iceK[c]) continue;
    for (const k of [-1, 1]) {
      let row = 0; // the ramp's flanks, from the snowbanks down to the ice
      for (let i = c - sm(JUMP_UP) - 1; i <= c + sm(JUMP_DOWN) + 1; i++) {
        const s = S[i], h = s.y - y0; [[W / 2 + 6.6, h + 0.35], [W / 2 + 8.4 + h * 0.5, h * 0.55], [W / 2 + 9.4 + h * 1.3, -0.3]].forEach(([d, y]) => pos.push(s.x + s.nx * d * k + (r() - 0.5) * 0.5, y0 + y, s.z + s.nz * d * k + (r() - 0.5) * 0.5));
        if (row++) { const B = pos.length / 3 - 3, A = B - 3; for (const j of [0, 1]) idx.push(A + j, B + j, A + j + 1, A + j + 1, B + j, B + j + 1); }
      }
      const s = S[c], len = 95 + r() * 50;
      for (let d = W / 2 + 10; d < len; d += 1.05) {
        const bend = 7 * Math.sin(d * 0.045 + u * 40) - 7 * Math.sin((W / 2 + 10) * 0.045 + u * 40), x = s.x + s.nx * d * k + s.tx * bend, z = s.z + s.nz * d * k + s.tz * bend;
        if (!iceAt(x, z) || (FAIRWAY && chanD(x, z) < CHAN_HALF + 5) || roadDist(x, z) < W / 2 + 9) break;
        const high = Math.min(1, (len - d) / 30);
        for (let j = 0; j < 3; j++) slabs.push([x + (r() - 0.5) * 3, y0 + (0.3 + r() * 1.5) * high, z + (r() - 0.5) * 3, r() * 6.28, 0.3 + r() * 0.9, (1.4 + r() * 2.2) * (0.5 + 0.5 * high), 0.78 + r() * 0.22]);
        if (Math.round(d / 1.05) % 3 === 0) obstacles.push({ x, z, r: 1.7, kind: "rock" });
      }
    }
    yield;
  }
  if (!slabs.length) return;
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const flank = add(new THREE.Mesh(g, mat(0xc2d8ea, { side: THREE.DoubleSide, tex: "snow", tm: 3, tn: 1.6, round: true }))); flank.name = "ridgeFlank"; flank.castShadow = flank.receiveShadow = true;
  for (let kind = 0; kind < 3; kind++) {
    const mine = slabs.filter((_, i) => i % 3 === kind), im = new THREE.InstancedMesh(slabGeo(61 + kind), mat(0xffffff, { tex: "snow", tm: 3, roughness: 0.3, shine: true }), mine.length), shade = new THREE.Color();
    mine.forEach(([x, y, z, a, tilt, q, f], i) => { dummy.position.set(x, y, z); dummy.rotation.set(tilt, a, 0, "YXZ"); dummy.scale.set(q, 0.38, q); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); im.setColorAt(i, shade.setRGB(f * 0.8, f * 0.92, f)); });
    dummy.rotation.order = "XYZ"; im.name = "ridge"; im.castShadow = im.receiveShadow = true; add(im);
  }
}
// @license-end
