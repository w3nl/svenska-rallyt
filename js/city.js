// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a town by the water (city, harbour and river.quay in LEVELS; Göteborg): rows of old wooden houses
// on a stone ground floor (landshövdingehus) and brick blocks with lit windows, street lamps, a tram that rides through the street,
// stone quays along the river with cranes, containers and a four-masted barque, a ferry that sails up and down, and
// the big suspension bridge (river.cable). buildWorld() in world.js calls these; they use its rnd(), and only a level
// that has these fields draws from it here. Nothing that is an obstacle depends on a setting.

const QUAY_UP = 2.7, QUAY_WIDE = 24; // metres: how high the quay's stone edge stands over the water, how wide it is paved
// the height of the ground behind the quay, rd metres from the river's middle: flat paving, then a steep bank up to the land
const quayBank = (rd, w, y) => y + QUAY_UP + Math.max(0, rd - w - QUAY_WIDE) * 0.8;

// a house's front on a canvas (16 m wide for a house, 18 m for a block), and its lit windows on another one
const FACADES = {};
function facade(kind, v) {
  const key = kind + v;
  if (FACADES[key]) return FACADES[key];
  const r = ownRnd(kind === "house" ? 31 + v * 7 : 91 + v * 7), w = 512, h = 512, make = () => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const a = make(), b = make(), g = a.getContext("2d"), e = b.getContext("2d");
  const wood = kind === "house", floors = wood ? 3 : 7, cols = wood ? 6 : 8, fh = h / floors, cw = w / cols;
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); e.fillStyle = "#000"; e.fillRect(0, 0, w, h);
  // the timber's boards, or courses of brick
  if (wood) for (let x = 0; x < w; x += 7) { g.fillStyle = `rgba(60,50,40,${0.1 + r() * 0.1})`; g.fillRect(x, 0, 2, h); }
  else for (let y = 0; y < h; y += 5) { g.fillStyle = `rgba(50,35,30,${0.06 + r() * 0.1})`; g.fillRect(0, y, w, 2); }
  if (wood) { // the stone ground floor and a white band over it
    g.fillStyle = "#b9b2a6"; g.fillRect(0, fh * 2, w, fh);
    for (let y = 0; y < 5; y++) for (let x = -1; x < 9; x++) { g.fillStyle = `rgba(60,55,50,${0.08 + r() * 0.14})`; g.fillRect(x * 64 + (y % 2) * 32 + 1, fh * 2 + y * 34 + 2, 61, 31); }
  }
  g.fillStyle = "#f3efe4"; for (let f = 1; f < floors; f++) g.fillRect(0, f * fh - 5, w, wood ? 9 : 4); g.fillRect(0, 0, w, 10);
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const door = f === floors - 1 && c === (wood ? 2 : 3), ww = cw * 0.5, hh = fh * (door ? 0.76 : 0.54), x = c * cw + (cw - ww) / 2, y = f * fh + (door ? fh * 0.24 : fh * 0.22);
    g.fillStyle = "#f3efe4"; g.fillRect(x - 6, y - 6, ww + 12, hh + (door ? 6 : 13));
    g.fillStyle = door ? "#3f5a48" : "#28323e"; g.fillRect(x, y, ww, hh);
    if (!door && r() < 0.46) {
      e.fillStyle = ["#d9781e", "#e08a2e", "#c4641a", "#e6a45a"][Math.floor(r() * 4)]; e.fillRect(x, y, ww, hh);
      if (r() < 0.4) { e.fillStyle = "rgba(0,0,0,0.35)"; e.fillRect(x, y, ww * 0.28, hh); e.fillRect(x + ww * 0.72, y, ww * 0.28, hh); } // curtains
    }
    if (!door) for (const q of [g, e]) { q.fillStyle = q === g ? "#f3efe4" : "#000"; q.fillRect(x + ww / 2 - 2, y, 4, hh); q.fillRect(x, y + hh * 0.36, ww, 4); }
  }
  return (FACADES[key] = [a, b].map((c) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }));
}
// (without a pattern of look.js: the boards and bricks are painted on the canvas, and a grain over them would cover the windows too)
const facadeMat = (kind, v) => { const [map, emissiveMap] = facade(kind, v); return mat(0xffffff, { map, emissiveMap, emissive: 0xffffff, emissiveIntensity: T.lamps ? 0.95 : 0, roughness: 0.9 }); };
// a box w × h × d on the ground (and `foot` metres into it) with the facade once round each side; the top is plain
function facadeBox(w, h, d, foot) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  for (let i = 0; i < 24; i++) {
    const f = i >> 2; // the faces: +x, −x, top, bottom, +z, −z
    if (f < 2) uv.setX(i, uv.getX(i) * Math.max(0.5, Math.round(d / w * 4) / 4)); else if (f < 4) uv.setXY(i, 0.002, 0.985);
  }
  g.translate(0, h / 2, 0);
  const base = new THREE.BoxGeometry(w + 0.3, foot, d + 0.3); base.translate(0, -foot / 2 + 0.25, 0);
  return [g, base];
}
// many of the same shape, each at [x, y, z, turn, colour, height's scale]
function crowdOf(add, geo, m, list, shadow = true) {
  const im = add(new THREE.InstancedMesh(geo, m, list.length)), c = new THREE.Color();
  list.forEach(([x, y, z, rot, col, sy = 1], i) => {
    dummy.position.set(x, y, z); dummy.rotation.set(0, rot, 0); dummy.scale.set(1, sy, 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    if (col !== undefined) im.setColorAt(i, c.setHex(col));
  });
  im.castShadow = im.receiveShadow = shadow;
  return im;
}

// The town along the road (city [[from, to, side], …]: lap fractions, side 1 right, −1 left, 0 both) and the harbour.
// env: what buildWorld() knows: river, riverAt(), free(), keep, sm(), wet, cityK, corr
function* placeCity(env, add) {
  const { river, riverAt, free, keep, sm, wet, cityK } = env, houses = [[], []], blocks = [[], []], roofs = [], done = [], lampsAt = [];
  const onLand = (x, z, pad) => !river || riverAt(x, z) > river.w + env.bankW + pad;
  // whether a building hx × hz (half sizes) fits: clear of the road, the river, the others and what must stay free
  yield; const fits = (x, z, rot, hx, hz, road) => {
    const c = Math.cos(rot), s = Math.sin(rot), r = Math.min(hx, hz), k = Math.max(0, hx - r), two = [[x + c * k, z - s * k], [x - c * k, z + s * k]];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
      const px = x + a * hx * c + b * hz * s, pz = z - a * hx * s + b * hz * c;
      if (roadDist(px, pz) < road || !onLand(px, pz, 2) || (env.yard && env.yard.out(px, pz) < 2)) return null;
    }
    if (!two.every(([a, b]) => free(a, b, r * 0.8) && done.every(([p, q, R]) => Math.hypot(p - a, q - b) > R + r * 0.86))) return null;
    return two.map(([a, b]) => [a, b, r * 0.86]);
  };
  yield; const low = (x, z, rot, hx, hz) => { let y = 1e9; const c = Math.cos(rot), s = Math.sin(rot); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, groundY(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c)); return y; };
  const wall = [0xe9cf8a, 0xd9b26a, 0xbfd0b4, 0xe8dcc0, 0xc98f6a, 0xa8bcc6, 0xe3c0a4, 0xf0e8d4], brick = [0xb5654a, 0xc9a878, 0x9a5a48, 0xd8c8a8, 0xb8b4ac, 0xc4825c], tile = [0x9a4a34, 0x7a3a2c, 0x55504e, 0x8a4030];
  if (env.yard) yield* placeFactory(env.yard, add);
  if (T.market) placeYule(env, add);
  // rows of wooden houses along the streets
  yield; for (const [a, b, only] of T.city) for (let i = Math.round(a * M); i <= Math.round(b * M); i += sm(19)) for (const k of [-1, 1]) {
    if (only && k !== only) continue;
    const s = S[(i + M) % M], o = (W / 2 + 18.5) * k, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(s.tx, s.tz) + Math.PI / 2;
    if (wet[(i + M) % M] || i % sm(19 * 7) === 0) continue; // now and then an open yard
    const c = fits(x, z, rot, 8, 5.5, W / 2 + 12);
    if (!c) continue;
    const y = low(x, z, rot, 8, 5.5), sy = 0.94 + rnd() * 0.12;
    done.push(...c);
    houses[Math.floor(rnd() * 2)].push([x, y, z, rot, wall[Math.floor(rnd() * wall.length)], sy]);
    roofs.push([x, y + 9.6 * sy, z, rot, tile[Math.floor(rnd() * tile.length)]]);
    obstacles.push({ x, z, r: 9.8, kind: "house", hx: 8.1, hz: 5.6, rot }); life.fronts.push({ x, z, y, rot: Math.atan2(-s.nx * k, -s.nz * k), b: 5.5, k: 1, s: sy, door: -1.33, town: true, i: (i + M) % M, side: k });
  }
  // taller blocks of brick behind them
  const rowsN = roofs.length;
  yield; for (let n = 0, c = 0; n < 6000 && c < Math.min(80, 14 + T.city.reduce((t, [a, b]) => t + (b - a) * T.len / 28, 0)); n++) {
    const s = S[Math.floor(rnd() * M)], o = (44 + rnd() * 92) * (rnd() < 0.5 ? -1 : 1), x = s.x + s.nx * o, z = s.z + s.nz * o, d = roadDist(x, z);
    const near = nearest(x, z, 0, M / 2); // by the town's stretches of road only
    if (d < 34 || !cityK[near] || edgeAt(x, z) > -14) continue;
    const q = S[near], rot = Math.atan2(q.tx, q.tz) + (rnd() < 0.5 ? 0 : Math.PI / 2), f = fits(x, z, rot, 9, 7, W / 2 + 22);
    if (!f) continue;
    done.push(...f); c++;
    blocks[Math.floor(rnd() * 2)].push([x, low(x, z, rot, 9, 7), z, rot, brick[Math.floor(rnd() * brick.length)], 0.62 + rnd() * 0.75]);
    obstacles.push({ x, z, r: 11.6, kind: "house", hx: 9.1, hz: 7.1, rot });
  }
  yield; for (const [x, z, r] of done) keep.push({ x, z, r: r + 1 });
  const foot = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true });
  yield; houses.forEach((l, v) => { const [g, b] = facadeBox(16, 9.6, 11, 4); if (l.length) { crowdOf(add, g, facadeMat("house", v), l).name = "townHouses"; crowdOf(add, b, foot, l.map((p) => [p[0], p[1], p[2], p[3]])); } });
  yield; blocks.forEach((l, v) => { const [g, b] = facadeBox(18, 24, 14, 8); if (l.length) { crowdOf(add, g, facadeMat("block", v), l).name = "townBlocks"; crowdOf(add, b, foot, l.map((p) => [p[0], p[1], p[2], p[3]])); } });
  // the houses' roofs: two slopes of tiles over the gables, with chimneys
  yield; {
    const sh = new THREE.Shape(); sh.moveTo(-6.2, 0); sh.lineTo(6.2, 0); sh.lineTo(2.6, 3.2); sh.lineTo(-2.6, 3.2); sh.lineTo(-6.2, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 16.6, bevelEnabled: false }); g.translate(0, 0, -8.3); g.rotateY(Math.PI / 2);
    yield; crowdOf(add, g, mat(0xffffff, { tex: T.winter ? "snow" : "tiles", tm: T.winter ? 4 : undefined, round: true }), T.winter ? roofs.map((q) => [...q.slice(0, 4), 0xf1f5fb]) : roofs);
    const ch = []; yield; roofs.slice(0, rowsN).forEach(([x, y, z, rot], i) => { for (const k of [-5, 4]) ch.push([x + Math.cos(rot) * (k + i % 3), y + 3.4, z - Math.sin(rot) * (k + i % 3), rot]); });
    crowdOf(add, new THREE.BoxGeometry(0.9, 2, 0.9), mat(0x8c5a48, { tex: "rock", tm: 1.6 }), ch);
  }
  if (T.harbour) yield* placeHarbour(env, add, done, fits);
  // street lamps along the town's streets, by turns on either side: an arm over the verge with a warm light, and the
  // light it throws on the road
  let side = 1;
  yield; for (let i = 0; i < M; i += sm(27)) {
    if (!cityK[i] || wet[i]) continue;
    side = -side;
    const s = S[i], o = (W / 2 + 4) * side, x = s.x + s.nx * o, z = s.z + s.nz * o;
    lampsAt.push([x, s.y - 0.3, z, Math.atan2(-s.nx * side, -s.nz * side)]);
    obstacles.push({ x, z, r: 0.14, kind: "post" });
  }
  streetLamps(add, lampsAt);
}
// Christmas in town (market, garlands, deers, spires in LEVELS). Nothing here draws from rnd().
function placeYule(env, add) {
  const { keep, sm } = env, own = ownRnd(T.seed), bulbs = [], reds = [], cable = [];
  const box = (g, bw, bh, bl, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const warm = mat(0xffd08a, { emissive: 0xffb860, emissiveIntensity: T.lamps ? 0.95 : 0 }), snowM = mat(0xf1f5fb, { tex: "snow", tm: 3 }), red = mat(0xa3271f, { tex: "boards" }), wood = mat(0x6b4a34, { tex: "wood", along: true }), gold = new THREE.MeshBasicMaterial({ color: 0xffd86a });
  const beside = ([u, side], off) => { const i = (Math.round(u * M) + M) % M, s = S[i], o = (W / 2 + off) * side, x = s.x + s.nx * o, z = s.z + s.nz * o; return { x, z, y: groundY(x, z), rot: Math.atan2(-s.nx * side, -s.nz * side) }; }; // rot: +z to the road
  // the market: a square with a tall spruce full of lights, and red stalls round it, their lit side to the tree
  {
    const p = beside(T.market, 30), g = add(new THREE.Group()), c = Math.cos(p.rot), s = Math.sin(p.rot), to = (x, z) => [p.x + c * x + s * z, p.z - s * x + c * z];
    g.name = "christmasMarket"; g.position.set(p.x, p.y, p.z); g.rotation.y = p.rot;
    const needles = mat(0x1f4a32, { tex: "fur", round: true });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 3, 10), wood); trunk.position.y = 1; g.add(trunk);
    for (let k = 0; k < 6; k++) { const r = 5 - k * 0.78, o = new THREE.Mesh(new THREE.ConeGeometry(r, 4.6, 18), needles); o.position.y = 4 + k * 2.3; o.castShadow = true; g.add(o); }
    for (let k = 0; k < 230; k++) { const h = k / 230, a = k * 0.42, r = 5.1 * (1 - h) + 0.15, [x, z] = to(Math.cos(a) * r, Math.sin(a) * r); (k % 9 === 4 ? reds : bulbs).push([x, p.y + 2.3 + h * 15, z, k % 9 === 4 ? 1.7 : 1]); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.9), gold); star.scale.z = 0.5; star.position.y = 18.6; g.add(star);
    obstacles.push({ x: p.x, z: p.z, r: 2.2, kind: "tree" });
    for (let k = 0; k < 8; k++) { // open to the road, so you see the lit stalls
      const a = (0.32 + k / 7 * 1.36) * Math.PI, R = 14; const h = new THREE.Group(); h.position.set(Math.sin(a) * R, groundY(...to(Math.sin(a) * R, Math.cos(a) * R)) - p.y, Math.cos(a) * R); h.rotation.y = a + Math.PI; g.add(h);
      box(h, 3.6, 1.5, 2.2, 0, 0.45, 0, red); box(h, 3.6, 2.8, 0.14, 0, 1.4, -1.05, red); for (const q of [-1, 1]) { box(h, 0.14, 2.8, 2.2, q * 1.75, 1.4, 0, red); }
      box(h, 3.3, 1.2, 0.1, 0, 2, -0.9, warm); box(h, 3.9, 0.14, 0.7, 0, 1.2, 1.2, wood);
      for (let q = 0; q < 6; q++) box(h, 0.32, 0.26, 0.3, -1.4 + q * 0.56, 1.4, 1.2, mat([0xd23c30, 0xf2c14a, 0x3f7a5a, 0xf1ece0][Math.floor(own() * 4)]));
      const roof = box(h, 4.2, 0.3, 3.4, 0, 2.95, 0.25, snowM); roof.rotation.x = 0.16;
      const [x, z] = to(h.position.x, h.position.z); obstacles.push({ x, z, r: 2.2, kind: "house", hx: 1.9, hz: 1.4, rot: p.rot + a });
      for (let q = 0; q < 7; q++) { const [bx, bz] = to(h.position.x - Math.sin(a) * 1.85 + Math.cos(a) * (q - 3) * 0.62, h.position.z - Math.cos(a) * 1.85 - Math.sin(a) * (q - 3) * 0.62); bulbs.push([bx, p.y + h.position.y + 2.62, bz, 0.8]); }
    }
    fuse(g); keep.push({ x: p.x, z: p.z, r: 19 });
    marketFolk(p, to, own, add);
    ringFence(p.x, p.z, 17.6, 30, 1, add, (x, y, z, k) => bulbs.push([x, y, z, k]));
    strawGoat(...to(0, 21.6), p.rot + Math.PI / 2, keep, add); // beside the road, before the market
  }
  if (T.rink) iceRink(beside(T.rink, 22), keep, own, add, (x, y, z) => bulbs.push([x, y, z, 1]));
  // big moose made of lights, on the quay beside the road
  if (T.deers) for (const k of [-1, 0, 1]) {
    const p = beside(T.deers, 12 + (k ? 0 : 3)), c = Math.cos(p.rot), s = Math.sin(p.rot), ox = k * 9.5, X = p.x + c * ox, Z = p.z - s * ox, y0 = groundY(X, Z), Q = 1.35;
    const line = (pts, q) => pts.forEach(([a, b], i) => { if (!i) return; const [a0, b0] = pts[i - 1], n = Math.max(1, Math.round(Math.hypot(a - a0, b - b0) / 0.24)); for (let j = 0; j < n; j++) { const x = a0 + (a - a0) * j / n, y = b0 + (b - b0) * j / n; bulbs.push([X + (c * x + s * q) * Q, y0 + y * Q, Z + (c * q - s * x) * Q, 1.3]); } });
    for (const q of [-0.45, 0.45]) {
      line([[-1.9, 3.3], [-0.6, 3.5], [0.9, 4], [1.6, 4.6], [2.7, 4.3], [2.8, 3.8], [1.9, 3.6], [1.3, 2.4], [-1.7, 2.2], [-1.9, 3.3]], q); // body and head
      line([[-1.6, 2.2], [-1.8, 1.1], [-1.6, 0.1]], q); line([[1, 2.4], [1.05, 1.2], [1, 0.1]], q); // legs
      line([[1.5, 4.7], [1.1, 5.5], [0.3, 6.1]], q * 2.6); line([[1.1, 5.5], [1.5, 6.4]], q * 2.6); line([[1.3, 5.1], [2.1, 5.9]], q * 2.6); // antlers
    }
    line([[-1.9, 3.3], [1.3, 3.3]], 0);
    obstacles.push({ x: X, z: Z, r: 2.8, kind: "house", hx: 2.6, hz: 0.8, rot: p.rot }); keep.push({ x: X, z: Z, r: 6 });
  }
  // strings of lights over the streets between slim masts, a star in the middle of each
  const masts = [], stars = [], H = 9.4, side = W / 2 + 4.6;
  for (const [a, b] of T.garlands || []) for (let i = Math.round(a * M); i <= Math.round(b * M); i += sm(23)) {
    const j = (i + M) % M, s = S[j]; if (env.wet[j]) continue;
    for (const k of [-1, 1]) { const x = s.x + s.nx * side * k, z = s.z + s.nz * side * k; masts.push([x, s.y - 0.4, z, 0]); obstacles.push({ x, z, r: 0.12, kind: "post" }); }
    let last = null;
    for (let q = 0; q <= 28; q++) { const o = (q / 14 - 1) * side, y = s.y + H - 1.5 * (1 - (o / side) ** 2), at = [s.x + s.nx * o, y, s.z + s.nz * o]; bulbs.push([at[0], y - 0.1, at[2], 1]); if (last) cable.push([last, at]); last = at; }
    stars.push([s.x, s.y + H - 2.3, s.z, Math.atan2(s.tx, s.tz)]);
  }
  if (masts.length) {
    const pole = new THREE.CylinderGeometry(0.06, 0.1, H + 0.6, 8); pole.translate(0, (H + 0.6) / 2, 0);
    crowdOf(add, pole, mat(0x2c3a36, { roughness: 0.6 }), masts).name = "garlandMasts";
    const ray = (r) => { const q = new THREE.BoxGeometry(0.2, 1.5, 0.16); q.rotateZ(r); return q; }, st5 = mergeGeo([0, 1, 2, 3].map((k) => ray(k * Math.PI / 4)));
    crowdOf(add, st5, gold, stars, false).name = "garlandStars";
    const im = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 0.04, 1), mat(0x22282a), cable.length)), v = new V3();
    cable.forEach(([p, q], i) => { dummy.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, v.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).length()); dummy.lookAt(...q); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
  }
  const dots = (list, col, name) => { const im = add(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 0), new THREE.MeshBasicMaterial({ color: col }), list.length)); im.name = name; list.forEach(([x, y, z, k], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(k); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); };
  dots(bulbs, 0xffe0a0, "yuleLights"); dots(reds, 0xff4a34, "yuleBaubles");
  // churches over the roofs: a brick nave under snow and a tower with a tall dark spire
  for (const [x, z, rot] of T.spires || []) {
    const y = groundY(x, z), g = add(new THREE.Group()), brick = mat(0x8f4a3a, { tex: "brick", round: true }), iron = mat(0x2b3338, { roughness: 0.6 });
    g.name = "spire"; g.position.set(x, y, z); g.rotation.y = rot;
    box(g, 13, 15, 28, 0, 6, 0, brick); box(g, 9, 34, 9, 0, 15.5, 18, brick); box(g, 9.8, 0.7, 9.8, 0, 32.6, 18, mat(0xd9cdb8));
    const sh = new THREE.Shape(); sh.moveTo(-7.2, 0); sh.lineTo(7.2, 0); sh.lineTo(0, 9); sh.lineTo(-7.2, 0);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 28.8, bevelEnabled: false }); rg.translate(0, 13.4, -14.4); const r = new THREE.Mesh(rg, snowM); r.castShadow = true; g.add(r);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(5.2, 34, 8), iron); sp.position.set(0, 50, 18); sp.castShadow = true; g.add(sp); box(g, 0.2, 3.4, 0.2, 0, 68, 18, gold); box(g, 1.6, 0.2, 0.2, 0, 68.6, 18, gold);
    for (let q = -11; q <= 9; q += 4) for (const k of [-1, 1]) box(g, 0.14, 6, 1.5, k * 6.54, 7.4, q, warm);
    for (const k of [-1, 1]) { box(g, 0.14, 4, 1.4, k * 4.54, 27, 18, warm); } box(g, 1.4, 4, 0.14, 0, 27, 22.54, warm);
    fuse(g);
    for (const [q, hx, hz] of [[0, 6.6, 14.1], [18, 4.6, 4.6]]) { const px = x + Math.sin(rot) * q, pz = z + Math.cos(rot) * q; obstacles.push({ x: px, z: pz, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot }); keep.push({ x: px, z: pz, r: Math.max(hx, hz) + 2 }); }
  }
}
// Who is on the Christmas market (life.folk, drawn with the crowds): people who stroll round the tree in three lanes, some
// with a child or a dog, others at the stalls, and somebody behind each. All inside the fence round the market.
function marketFolk(p, to, own, add) {
  const who = (x, z, face, o) => life.folk.push(Object.assign({ x, z, face, flag: false, h: 0.92 + own() * 0.18, y: groundY(x, z) }, o));
  [[7.2, 0.62, 7], [8.5, -0.7, 9], [9.8, 0.78, 10]].forEach(([R, v, n], lane) => {
    for (let k = 0; k < n; k++) {
      const a = (k + own() * 0.35) / n * Math.PI * 2, child = k % 4 === 1, o = { lane: lane * 2.1, amble: true };
      const walk = { go: ringWalk(p.x, p.z, R, v, a, o) };
      if (k === 3) { const dog = beastGroup("dog" + lane, DOGS[lane], 0, 0, 1); add(dog.g); dog.g.name = "dog"; walk.dog = dog; }
      who(p.x, p.z, 0, walk);
      if (child) who(p.x, p.z, 0, { h: 0.42, go: ringWalk(p.x, p.z, R - 0.62, v * (R - 0.62) / R, a + 0.02, o) }); // hand in hand
    }
  });
  for (let k = 0; k < 8; k++) { // the stalls (placeYule())
    const a = (0.32 + k / 7 * 1.36) * Math.PI, at = (r, q) => to(Math.sin(a) * r + Math.cos(a) * q, Math.cos(a) * r - Math.sin(a) * q);
    who(...at(14.1, 0.3), p.rot + a + Math.PI, { arms: k % 3 ? 0 : 0.7 });
    for (let q = 0; q < 1 + k % 3; q++) who(...at(11.35 + (q % 2) * 0.2, (q - (k % 3) / 2) * 0.85), p.rot + a + (own() - 0.5) * 0.5, { h: q === 1 && k % 2 ? 0.45 : 0.95 + own() * 0.12 });
  }
  for (const f of life.folk) f.calm = !f.go || f.calm;
}
// three dogs, each for a lane: a spitz the colour of a fox, a grey elkhound and a black and white one
const DOGS = [[0xc07a3c, 0xf0dcc0, 0xb06c34, 0xf0dcc0], [0x74726e, 0xc4c0b8, 0x9a968e, 0x504e4a], [0x24221f, 0xf4f0ea, 0x24221f, 0xf4f0ea]].map((c) => ({ size: 0.85, make: () => hound(...c) }));
// a round fence of N rails with a string of lights on its posts: no car gets in (kind "rail")
function ringFence(cx, cz, R, N, high, add, bulb) {
  const wood = mat(0x6b4a34, { tex: "wood", along: true }), rail = add(new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 0.12, 1), wood, N * 2)), post = add(new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 2.9, 8), wood, N));
  const at = (i) => { const a = i / N * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R; return [x, groundY(x, z), z]; };
  for (let i = 0; i < N; i++) {
    const a = at(i), b = at(i + 1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), h = Math.atan2(b[0] - a[0], b[2] - a[2]), x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2;
    [0.55, 1].forEach((up, j) => { dummy.position.set(x, (a[1] + b[1]) / 2 + up * high, z); dummy.rotation.set(0, h, 0); dummy.scale.set(1, 1, L + 0.1); dummy.updateMatrix(); rail.setMatrixAt(i * 2 + j, dummy.matrix); });
    dummy.position.set(a[0], a[1] + 1.35, a[2]); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); post.setMatrixAt(i, dummy.matrix);
    for (let j = 0; j < 6; j++) { const f = j / 6; bulb(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f + 2.75 - 1.8 * f * (1 - f), a[2] + (b[2] - a[2]) * f, 0.9); }
    obstacles.push({ x, z, r: L / 2 + 0.4, kind: "rail", hx: 0.15, hz: L / 2 + 0.1, rot: h });
  }
  rail.castShadow = post.castShadow = true;
}
// the Christmas goat of straw, tied with red ribbons, as tall as a cottage; its head to +z
function strawGoat(x, z, rot, keep, add) {
  const g = new THREE.Group(), straw = [], red = [], leg = (a, b, r0, r1) => { const v = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), q = new THREE.CylinderGeometry(r1, r0, v.length(), 12); q.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), v.clone().normalize()))); q.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); return q; };
  const band = (px, py, pz, r, tilt = 0) => { const q = new THREE.CylinderGeometry(r, r, 0.16, 16); q.rotateX(tilt); q.translate(px, py, pz); red.push(q); };
  straw.push(leg([0, 2.2, -1.35], [0, 2.3, 1.25], 0.55, 0.58), leg([0, 2.3, 1.05], [0, 3.6, 1.75], 0.46, 0.34), leg([0, 3.65, 1.5], [0, 3.35, 2.6], 0.34, 0.2), leg([0, 3.3, 2.3], [0, 2.75, 2.35], 0.16, 0.05), leg([0, 2.4, -1.3], [0, 3, -1.75], 0.2, 0.1));
  for (const k of [-1, 1]) {
    for (const q of [-1, 1]) { straw.push(leg([k * 0.42, -0.1, q * 1.1], [k * 0.3, 2.1, q * 1], 0.2, 0.27)); band(k * 0.41, 0.35, q * 1.09, 0.24); band(k * 0.34, 1.5, q * 1.03, 0.27); }
    let p = [k * 0.16, 3.8, 1.65]; for (const n of [[0.3, 4.5, 1.35], [0.44, 4.95, 0.75], [0.52, 4.95, 0.1], [0.55, 4.55, -0.35]]) { const e = [k * n[0], n[1], n[2]]; straw.push(leg(p, e, 0.13, 0.11)); p = e; }
  }
  for (const q of [-0.9, 0, 0.9]) band(0, 2.25, q, 0.61, Math.PI / 2); band(0, 3, 1.42, 0.45, 0.5); band(0, 3.45, 2.25, 0.29, Math.PI / 2 + 0.27);
  for (const [list, m] of [[straw, mat(0xd9b45e, { tex: "straw", tm: 0.8, tn: 1.6, round: true })], [red, mat(0xc4231c)]]) { const o = new THREE.Mesh(mergeGeo(list), m); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.name = "strawGoat"; g.position.set(x, groundY(x, z), z); g.rotation.y = rot; add(g);
  obstacles.push({ x, z, r: 2, kind: "straw", hx: 0.65, hz: 1.7, rot }); keep.push({ x, z, r: 3.5 });
}
// an ice rink in town: skaters gliding round, a lit fence, and people who watch from its edge
const RINK_R = 12;
function iceRink(p, keep, own, add, bulb) {
  let y = -1e9; for (let k = 0; k < 16; k++) y = Math.max(y, groundY(p.x + Math.cos(k * 0.3927) * RINK_R, p.z + Math.sin(k * 0.3927) * RINK_R)); y += 0.06;
  const g = add(new THREE.Group()); g.name = "iceRink"; g.position.set(p.x, y, p.z);
  const ice = new THREE.Mesh(new THREE.CircleGeometry(RINK_R, 64), mat(0xc4dce8, { map: iceMapFor(RINK_R), roughness: 0.18, shine: true })); ice.rotation.x = -Math.PI / 2; ice.receiveShadow = true; g.add(ice);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(RINK_R + 0.1, RINK_R + 0.1, 1.55, 64, 1, true), mat(0xf3f6fa, { side: THREE.DoubleSide })); edge.position.y = -0.1; edge.receiveShadow = true; g.add(edge);
  const top = new THREE.Mesh(new THREE.TorusGeometry(RINK_R + 0.1, 0.09, 8, 64), mat(0xa3271f)); top.rotation.x = Math.PI / 2; top.position.y = 0.68; g.add(top);
  keep.push({ x: p.x, z: p.z, r: RINK_R + 4 });
  [[3.4, 1.5, 3], [5.6, 2.3, 4], [7.8, 3.1, 5], [9.9, 3.8, 5]].forEach(([R, v, n], lane) => {
    for (let k = 0; k < n; k++) life.folk.push({ x: p.x, z: p.z, face: 0, flag: false, h: lane === 0 || k === 2 ? 0.48 : 0.92 + own() * 0.18, y, arms: lane === 0 ? 0.9 : k % 2 ? 0.45 : 0, go: ringWalk(p.x, p.z, R, v, (k + own() * 0.4) / n * Math.PI * 2, { y, skate: true }) });
  });
  for (let k = 0; k < 9; k++) { const a = k * 0.7 + own() * 0.3, x = p.x + Math.cos(a) * (RINK_R + 1.1), z = p.z + Math.sin(a) * (RINK_R + 1.1); life.folk.push({ x, z, face: Math.atan2(p.x - x, p.z - z), flag: false, h: 0.9 + own() * 0.2, y: groundY(x, z), calm: true }); }
  ringFence(p.x, p.z, RINK_R + 2.3, 26, 1, add, bulb);
}
// lamp posts at [x, y, z, turn], their arm along the turn (+z)
function streetLamps(add, list, pools = true) { // pools: a flat pool of light under each (the mine lays its own on the slope)
  if (!list.length) return;
  const post = new THREE.CylinderGeometry(0.07, 0.11, 7.2, 8); post.translate(0, 3.6, 0);
  const arm = new THREE.BoxGeometry(0.08, 0.08, 2.2); arm.translate(0, 7.15, 1.05);
  const head = new THREE.BoxGeometry(0.34, 0.14, 0.8); head.translate(0, 7.05, 2.1);
  crowdOf(add, mergeGeo([post, arm]), mat(0x3c4644, { roughness: 0.6 }), list);
  crowdOf(add, head, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), list, false).name = "streetLamps";
  if (!pools) return;
  const pool = new THREE.PlaneGeometry(13, 13); pool.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ map: softSpot(), color: 0xffa850, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const im = crowdOf(add, pool, m, list.map(([x, y, z, r]) => [x + Math.sin(r) * 4, y + 0.52, z + Math.cos(r) * 4, r]), false);
  im.renderOrder = 4;
}

// The harbour (harbour in LEVELS): each thing by where it stands along the river ([t, side]: metres along the river's
// line, side 1 or −1 its bank).
function* placeHarbour(env, add, done, fits) {
  const { river, riverAt, keep, sm, cityK } = env, H = T.harbour, P = river.pts, w = river.w, Y = P[0].y, top = Y + QUAY_UP;
  yield; const at = (t, side, off) => {
    let j = 1; while (j < P.length - 2 && P[j].t < t) j++;
    const a = P[j - 1], b = P[j + 1], l = Math.hypot(b.x - a.x, b.z - a.z), rx = (b.x - a.x) / l, rz = (b.z - a.z) / l, q = P[j], f = t - q.t;
    return { x: q.x + rx * f - rz * side * off, z: q.z + rz * f + rx * side * off, rx, rz, rot: Math.atan2(rx, rz) }; // rot: +z along the river
  };
  const solid = (x, z, hx, hz, rot) => { obstacles.push({ x, z, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot }); done.push([x, z, Math.max(hx, hz)]); keep.push({ x, z, r: Math.max(hx, hz) + 1 }); };
  const group = (x, y, z, rot, name) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; g.name = name; add(g); return g; };
  const box = (g, bw, bh, bl, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const bar = (g, a, b, th, m) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), o = box(g, th, th, l, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, m); o.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()); return o; };
  const lit = (c, k = 1) => mat(c, { emissive: c, emissiveIntensity: T.lamps ? k : 0 }), red = new THREE.MeshBasicMaterial({ color: 0xff3a2a });

  // the old shipyard's gantry crane: a huge orange portal over its dock, a red light on each end
  yield; if (H.crane) {
    const p = at(H.crane[0], H.crane[1], w + 11), g = group(p.x, top, p.z, p.rot, "gantryCrane"), o = mat(0xe07a30, { roughness: 0.6 }), dark = mat(0x9a4a20, { roughness: 0.7 });
    yield; for (const k of [-1, 1]) {
      yield; for (const q of [-1, 1]) { bar(g, [q * 7, 0, k * 27], [q * 1.8, 42, k * 27], 1.7, o); box(g, 2.4, 1.6, 6, q * 7, 0.8, k * 27, dark); solid(p.x + p.rx * k * 27 - p.rz * q * 7 * -1, p.z + p.rz * k * 27 - p.rx * q * 7, 1.5, 3, p.rot); }
      box(g, 11, 1.2, 1.2, 0, 14, k * 27, o); box(g, 7, 1.2, 1.2, 0, 28, k * 27, o);
      box(g, 0.7, 0.7, 0.7, 0, 49.6, k * 37, red);
    }
    box(g, 4.6, 5.4, 76, 0, 44.5, 0, o); box(g, 5, 0.5, 76.6, 0, 47.4, 0, dark);
    box(g, 6, 3.6, 7, 0, 49, 9, dark); box(g, 3, 2.6, 3.4, 0, 40.4, -8, lit(0xffd9a0, 0.8));
    yield; for (const q of [-0.8, 0.8]) box(g, 0.09, 22, 0.09, q, 30, -14, dark); box(g, 2.4, 1.6, 1.6, 0, 18.6, -14, dark);
    fuse(g);
  }
  // harbour cranes on their portals, the jib over the water
  yield; for (const [t, side] of H.cranes || []) {
    const p = at(t, side, w + 6), g = group(p.x, top, p.z, p.rot + (side > 0 ? 0 : Math.PI), "harbourCrane"), c = mat(0x3f6f8a, { roughness: 0.6 }), dark = mat(0x2c3438);
    yield; for (const a of [-1, 1]) for (const b of [-1, 1]) bar(g, [a * 3, 0, b * 3], [a * 1.6, 9, b * 1.6], 0.6, c);
    box(g, 4.4, 0.9, 4.4, 0, 9.2, 0, c); box(g, 4, 4.2, 6, 0, 11.8, -0.6, c); box(g, 1.8, 1.7, 1.6, 1.6, 13.4, 2.8, lit(0xffe0ac, 0.8)); box(g, 2.6, 2, 2, 0, 12, -4.2, dark);
    const tip = [22, 33, 3]; yield; for (const q of [-0.9, 0.9]) { bar(g, [0, 13, 2 + q], [tip[0], tip[1], tip[2] + q * 0.4], 0.36, c); yield; for (let k = 1; k < 6; k++) bar(g, [k * 3.7, 13 + k * 3.3, 2 - q], [k * 3.7 + 1.8, 13 + k * 3.3 + 1.6, 2 + q], 0.16, c); }
    bar(g, [0, 14, 1], [0, 23, -1], 0.4, c); bar(g, [0, 23, -1], [16, 27.5, 2.6], 0.12, dark); bar(g, [tip[0], tip[1], tip[2]], [tip[0], 12, tip[2]], 0.08, dark); box(g, 0.5, 0.5, 0.5, tip[0], tip[1] + 0.5, tip[2], red);
    fuse(g);
    solid(p.x, p.z, 3.4, 3.4, p.rot);
  }
  // stacks of containers on the quays, in the colours they come in, their long side along the water
  yield; {
    const cols = [0xb23a2c, 0x2f5f8c, 0xd08a2c, 0x3f7a5a, 0x8f9498, 0x6a3a52, 0xe0d8c8], list = [];
    yield; for (const [t0, t1, side] of H.containers || []) for (let t = t0; t < t1; t += 13.4) for (const off of [w + 14, w + 17]) {
      const n = Math.floor(rnd() * 4), p = at(t, side, off);
      if (!n || roadDist(p.x, p.z) < W / 2 + 16 || done.some(([a, b, r]) => Math.hypot(a - p.x, b - p.z) < r + 5)) continue;
      yield; for (let k = 0; k < n; k++) list.push([p.x, top + 1.3 + k * 2.6, p.z, p.rot + (rnd() - 0.5) * 0.03, cols[Math.floor(rnd() * cols.length)]]);
      obstacles.push({ x: p.x, z: p.z, r: 6.4, kind: "house", hx: 1.25, hz: 6.1, rot: p.rot });
    }
    if (list.length) crowdOf(add, new THREE.BoxGeometry(2.44, 2.56, 12.2), mat(0xffffff, { tex: "boards", roughness: 0.7 }), list).name = "containers";
  }
  // the red and white tower block by the water: steps up to a red crown
  if (H.tower) {
    const p = at(H.tower[0], H.tower[1], w + 13), g = group(p.x, top, p.z, p.rot, "redWhiteTower");
    const part = (bw, bh, bl, x, y, z, c, v) => { const o = new THREE.Mesh(facadeBox(bw, bh, bl, 1)[0], facadeMat("block", v)); o.material.color.setHex(c); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); };
    part(15, 30, 27, 0, 0, 0, 0xd23c30, 0); part(15.2, 24, 21, 0, 30, -3, 0xf4f0e8, 1); part(15, 13, 15, 0, 54, -6, 0xd23c30, 0); part(10, 4, 10, 0, 67, -6, 0xf4f0e8, 1);
    bar(g, [0, 71, -6], [0, 82, -6], 0.3, mat(0xd8d8d4)); box(g, 0.7, 0.7, 0.7, 0, 82, -6, red);
    solid(p.x, p.z, 7.6, 13.6, p.rot);
  }
  // the brick town hall by the water: wings round a courtyard, an arcade to the quay, and the tall tower at the corner
  // under an open lantern of green copper with three golden crowns
  yield; if (H.hall) {
    const p = at(H.hall[0], H.hall[1], w + 26), g = group(p.x, top, p.z, p.rot, "townHall"), brick = mat(0x9a4c3c, { tex: "brick", round: true }), copper = mat(0x6fa58c, { roughness: 0.7 }), pale = mat(0xd9cdb8), gold = mat(0xf2c14a, { roughness: 0.25, shine: true, emissive: 0xc07a18, emissiveIntensity: T.lamps ? 0.55 : 0 }), pane = lit(0xffc877, 0.95);
    const roof = (bw, bl, h, x, y, z) => { const q = taperBox(bw, h, bl, 0, 0, 0.12); q.computeBoundingBox(); q.translate(0, -q.boundingBox.min.y, 0); const o = new THREE.Mesh(q, T.winter ? mat(0xf1f5fb, { tex: "snow", tm: 4 }) : copper); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
    // the four wings (x across the quay, z along it) with rows of tall lit windows on both long sides
    yield; for (const [bw, bl, x, z] of [[9, 62, 11, 0], [9, 62, -11, 0], [13, 9, 0, 26.5], [13, 9, 0, -26.5]]) { box(g, bw, 17, bl, x, 7.5, z, brick); box(g, bw + 0.5, 0.6, bl + 0.5, x, 16.1, z, pale); roof(bw + 0.8, bl + 0.8, 4.4, x, 16.4, z); }
    yield; for (let z = -28.5; z <= 29; z += 3.8) for (const k of [-1, 1]) { box(g, 0.14, 3.6, 1.3, k * 15.54, 11.4, z, pane); box(g, 0.14, 2.2, 1.1, k * 15.54, 6.8, z, pane); box(g, 0.2, 0.1, 1.4, k * 15.56, 11.6, z, pale); }
    yield; for (let z = -26.6; z <= 27; z += 3.8) for (const k of [-1, 1]) box(g, 0.3, 3.2, 2.4, k * 15.42, 2.1, z, mat(0x2a1c1a)); // the arcade's arches
    yield; for (const k of [-1, 1]) for (let x = -12; x <= 12; x += 3.4) box(g, 1.2, 3.4, 0.14, x, 11.2, k * 31.04, pane);
    // the tower
    const tz = 35; box(g, 13, 62, 13, 9, 30, tz, brick); box(g, 13.8, 0.8, 13.8, 9, 60.6, tz, pale);
    yield; for (let y = 12; y < 56; y += 7) for (const k of [-1, 1]) { box(g, 0.14, 2.6, 0.8, 9 + k * 6.54, y, tz, pane); box(g, 0.8, 2.6, 0.14, 9, y, tz + k * 6.54, pane); }
    yield; for (const a of [-1, 1]) for (const b of [-1, 1]) { box(g, 1, 10, 1, 9 + a * 4, 66, tz + b * 4, copper); box(g, 1, 3.4, 1, 9 + a * 6.1, 62.6, tz + b * 6.1, copper); }
    box(g, 4.6, 8.6, 4.6, 9, 65.4, tz, lit(0xffb860, 0.55)); box(g, 10, 1, 10, 9, 71.4, tz, copper); roof(9, 9, 4, 9, 71.8, tz); box(g, 2.6, 5, 2.6, 9, 77, tz, copper); bar(g, [9, 79, tz], [9, 90, tz], 0.34, gold);
    yield; for (const [y, dx] of [[86, -1.6], [86, 1.6], [89.4, 0]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.8, 1, 8, 1, true), gold); c.material.side = THREE.DoubleSide; c.position.set(9, y, tz + dx); g.add(c); yield; for (let k = 0; k < 6; k++) box(g, 0.2, 0.7, 0.2, 9 + Math.cos(k * 1.047) * 1.1, y + 0.75, tz + dx + Math.sin(k * 1.047) * 1.1, gold); }
    fuse(g);
    solid(p.x, p.z, 15.6, 31.2, p.rot);
    { const c = Math.cos(p.rot), s = Math.sin(p.rot); solid(p.x + c * 9 + s * tz, p.z - s * 9 + c * tz, 6.6, 6.6, p.rot); }
  }
  // the four-masted barque at the quay: a white hull with portholes, yards on three masts, strings of lights in her rigging
  yield; if (H.ship) {
    const p = at(H.ship[0], H.ship[1], w - 7), g = group(p.x, Y, p.z, p.rot, "barque"), white = mat(0xf1efe8, { roughness: 0.45, side: THREE.DoubleSide }), spar = mat(0xc79a5c, { roughness: 0.6 }), deck = mat(0x9a7a56, { tex: "wood", along: true });
    const hull = new THREE.Mesh(hullGeo(10.5, 8, 78), white); hull.position.y = 1.6; hull.castShadow = true; g.add(hull);
    const band = new THREE.Mesh(hullGeo(10.64, 1.1, 78.3), mat(0x24435c, { roughness: 0.5, side: THREE.DoubleSide })); band.position.y = 3.6; g.add(band);
    box(g, 8.6, 0.2, 52, 0, 4.9, -5, deck); box(g, 6, 2.6, 13, 0, 6.2, -23, white); box(g, 5, 2.4, 9, 0, 6.1, 2, white); box(g, 4, 2.2, 6, 0, 6, 19, white);
    const glow = lit(0xffc97a, 1);
    yield; for (let z = -28; z < 26; z += 3.2) for (const k of [-1, 1]) box(g, 0.12, 0.55, 0.55, k * 5.16, 2.4, z, glow);
    yield; for (let z = -28; z < -17; z += 2.6) for (const k of [-1, 1]) box(g, 0.1, 0.9, 1.3, k * 3.02, 6.4, z, glow);
    const masts = [[22, 41, 1], [7, 44, 1], [-9, 43, 1], [-24, 35, 0]], bulbs = [], line = mat(0x4a4038);
    yield; const string = (a, b) => { bar(g, a, b, 0.05, line); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 1.7); for (let i = 0; i <= n; i++) { const u = i / n; bulbs.push([0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * u)); } };
    yield; masts.forEach(([z, h, square], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, h, 10), spar); m.position.set(0, 4 + h / 2, z); m.castShadow = true; g.add(m);
      if (square) for (let k = 0; k < 5; k++) { const l = 22 - k * 3.2, y = 13 + k * 6.3; box(g, l, 0.34, 0.34, 0, y, z + 0.5, spar); box(g, l * 0.86, 0.62, 0.7, 0, y + 0.42, z + 0.5, white); } // the sails furled on the yards
      else { bar(g, [0, 9, z], [0, 10, z - 11], 0.3, spar); bar(g, [0, 24, z], [0, 30, z - 8], 0.24, spar); }
      for (const k of [-1, 1]) for (const q of [-1.6, 0, 1.6]) bar(g, [k * 4.9, 5, z + q], [0, h * 0.72, z], 0.06, line);
      const nx = masts[i + 1]; if (nx) string([0, 3.6 + h, z], [0, 3.6 + nx[1], nx[0]]);
    });
    bar(g, [0, 6, 36], [0, 12, 54], 0.5, spar); string([0, 44.6, 22], [0, 12, 54]); string([0, 38.6, -24], [0, 6.4, -34]);
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xffe2a4 }), bulbs.length);
    yield; bulbs.forEach((b, i) => { dummy.position.set(...b); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(im); // (moves with its ship: sight.js leaves it alone)
    fuse(g);
  }
  // a container ship on the other side: a long dark hull full of boxes, the white bridge at her stern
  yield; if (H.freighter) {
    const p = at(H.freighter[0], H.freighter[1], w - 9.4), g = group(p.x, Y, p.z, p.rot + (H.freighter[2] ? Math.PI : 0), "freighter"), white = mat(0xf2f0ea, { roughness: 0.6 }), pane = lit(0xffd9a0, 0.95);
    const hull = new THREE.Mesh(hullGeo(16, 10, 104), mat(0x20394f, { roughness: 0.6, side: THREE.DoubleSide })); hull.position.y = 1.6; hull.castShadow = true; g.add(hull);
    const boot = new THREE.Mesh(hullGeo(16.2, 1.4, 104.4), mat(0x9a2f24, { roughness: 0.7, side: THREE.DoubleSide })); boot.position.y = 0.4; g.add(boot);
    box(g, 14, 0.3, 80, 0, 6, -4, mat(0x7a3a2c)); box(g, 13, 11, 8, 0, 11.6, -38, white); box(g, 15.4, 2.6, 5, 0, 18.4, -37, white); box(g, 15.5, 1.1, 5.1, 0, 18.7, -37, pane);
    yield; for (let y = 8; y < 17; y += 2.4) for (let x = -5; x <= 5; x += 2) box(g, 0.8, 0.8, 0.1, x, y, -33.95, pane);
    box(g, 3.4, 5, 3, 0, 20, -42.4, mat(0x20394f)); box(g, 0.3, 9, 0.3, 0, 24, -36, white); box(g, 0.5, 0.5, 0.5, 0, 28.7, -36, red); box(g, 0.4, 7, 0.4, 0, 10, 45, white);
    fuse(g);
    const cols = [0xb23a2c, 0x2f5f8c, 0xd08a2c, 0x3f7a5a, 0x8f9498, 0xe0d8c8], list = [], s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y);
    yield; for (let z = -26; z <= 28; z += 13) for (let x = -2; x <= 2; x++) for (let k = 0, n = 1 + Math.floor(rnd() * 4); k < n; k++) list.push([p.x + c * x * 2.6 + s * z, Y + 7.45 + k * 2.6, p.z - s * x * 2.6 + c * z, g.rotation.y, cols[Math.floor(rnd() * cols.length)]]);
    crowdOf(add, new THREE.BoxGeometry(2.44, 2.56, 12.2), mat(0xffffff, { tex: "boards", roughness: 0.7 }), list);
  }
  if (H.tram) placeTram(H.tram, add);
  // the ferry: up and down the river between two places (ferry [t0, t1]), by the clock (stepCity()), the same for everyone
  if (H.ferry) {
    const g = ferryModel(); g.position.y = Y; add(g);
    life.ferry = { g, at, t0: H.ferry[0], t1: H.ferry[1], off: H.ferry[2] || 0, y: Y };
  }
}
// The car factory (factory [lap fraction, side]): where its yard lies. i: the road sample, y its height, x, z the hall's
// middle, turn: +z to the road; out(x, z): metres outside the level yard (0 on it).
function factoryYard([u, side], sm) {
  const i = Math.round(u * M) % M, s = S[i], o = (W / 2 + 54) * side, x = s.x + s.nx * o, z = s.z + s.nz * o, turn = Math.atan2(-s.nx * side, -s.nz * side), cos = Math.cos(turn), sin = Math.sin(turn);
  return { i, x, z, y: s.y, turn, cos, sin, out: (px, pz) => { const dx = px - x, dz = pz - z, a = Math.abs(dx * cos - dz * sin) - 52, b = dx * sin + dz * cos; return Math.hypot(Math.max(0, a), Math.max(0, b - 46, -b - 26)); } };
}
// Its long brick hall under a saw-tooth roof with lit glass, the office at one end, a tall chimney, a plain sign, and
// two rows of new cars waiting in the yard: our own (FACTORY_CARS), those built in that town, in all colours. It carries no brand.
const FACTORY_CARS = { trollhattan: ["Järv", "Björn", "Säl"], goteborg: ["Falk", "Svan", "Grönfink"] };
function* placeFactory(Y, add) {
  const g = add(new THREE.Group()); g.name = "carFactory"; g.position.set(Y.x, Y.y, Y.z); g.rotation.y = Y.turn;
  const brick = mat(0x9c5a44, { tex: "brick", round: true }), pale = mat(0xd9d2c2, { roughness: 0.9 }), roof = mat(0x5a5c5e, { roughness: 0.9, side: THREE.DoubleSide }), pane = mat(0xffd08a, { emissive: 0xffc070, emissiveIntensity: T.lamps ? 0.9 : 0, roughness: 0.3 });
  const box = (w, h, l, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(84, 10.5, 40, 4, 4.25, 0, brick); box(84.4, 0.7, 40.4, 4, 9.6, 0, pale); box(84.4, 0.9, 40.4, 4, 0.2, 0, pale);
  // the saw teeth, their upright side of glass
  const N = 7, T1 = 12, sh = new THREE.Shape(); sh.moveTo(-38, 0);
  yield; for (let k = 0; k < N; k++) { sh.lineTo(-38 + k * T1, 4.2); sh.lineTo(-38 + (k + 1) * T1, 0); } sh.lineTo(-38, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 40, bevelEnabled: false }); rg.translate(0, 9.9, -20);
  const rf = new THREE.Mesh(rg, roof); rf.castShadow = rf.receiveShadow = true; g.add(rf);
  yield; for (let k = 0; k < N; k++) { box(0.12, 3, 38, -38.08 + k * T1, 12, 0, pane); }
  // tall windows between the piers along the front and the back, two gates with cars' height
  yield; for (let k = 0; k < 14; k++) for (const f of [-1, 1]) {
    const x = -35 + k * 6; box(0.7, 9.6, 0.5, x - 3, 4.7, f * 20.2, brick);
    if (f > 0 && (k === 4 || k === 9)) { box(4.4, 4.6, 0.2, x, 2.6, 20.1, mat(0x3f5a66, { tex: "boards" })); box(4.2, 1.6, 0.16, x, 7, 20.1, pane); continue; }
    box(4.2, 5.4, 0.16, x, 5.2, f * 20.1, pane); yield; for (const q of [-1, 0, 1]) box(0.1, 5.4, 0.2, x + q * 1.05, 5.2, f * 20.12, pale); yield; for (const q of [-1, 1]) box(4.2, 0.1, 0.2, x, 5.2 + q * 0.9, f * 20.12, pale);
  }
  // the office block, the chimney with its rings and red lights
  const of = new THREE.Mesh(facadeBox(14, 15, 30, 2)[0], facadeMat("block", 1)); of.material.color.setHex(0xe8dcc0); of.position.set(-45, 0, 6); of.castShadow = of.receiveShadow = true; g.add(of); box(14.6, 0.6, 30.6, -45, 15.2, 6, pale);
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 40, 20), brick); ch.position.set(30, 20, -24); ch.castShadow = true; g.add(ch);
  yield; for (const y of [33, 36]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.82, 1.2, 20), pale); q.position.set(30, y, -24); g.add(q); }
  yield; for (const k of [-1, 1]) box(0.4, 0.4, 0.4, 30 + k * 1.6, 39.6, -24, new THREE.MeshBasicMaterial({ color: 0xff3a2a }));
  // the sign on the front: only what it is
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 64;
  const c = cv.getContext("2d"); c.fillStyle = "#24435c"; c.fillRect(0, 0, 512, 64); c.fillStyle = "#fff2d0"; c.font = "800 46px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("BILFABRIKEN", 256, 35);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sign.position.set(4, 11.4, 20.5); g.add(sign); box(20.4, 2.9, 0.3, 4, 11.4, 20.3, pale);
  fuse(g);
  // the new cars in two rows, nose to the road
  yield; const own = Object.keys(LEVELS).find((k) => LEVELS[k].seed === T.seed), made = (FACTORY_CARS[own] || CARS.map((d) => d.name).slice(0, 3)).map((n) => CARS.find((d) => d.name === n)), rows = made.map(() => []);
  const cols = [0xa8231c, 0xe8e6de, 0x2f5f8c, 0x3f6a4a, 0xd9b23a, 0x9aa0a6, 0x1f2a38], at = (x, z) => [Y.x + Y.cos * x + Y.sin * z, Y.z - Y.sin * x + Y.cos * z]; let nr = 0;
  yield; for (const z of [30, 37]) {
    yield; for (let x = -46; x <= 46; x += 3.1) { if (Math.abs(x) < 6) continue; const [px, pz] = at(x, z); rows[nr++ % rows.length].push([px, Y.y + 0.04, pz, Y.turn, cols[Math.floor(rnd() * cols.length)]]); }
    yield; for (const k of [-1, 1]) { const [px, pz] = at(k * 27, z); obstacles.push({ x: px, z: pz, r: 21, kind: "house", hx: 20.6, hz: 2.2, rot: Y.turn }); }
  }
  const lacquer = mat(0xffffff, { roughness: 0.35, shine: true, side: THREE.DoubleSide }), parts = mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true });
  yield; made.forEach((d, i) => { const [paint, rest] = lightCar(d); crowdOf(add, paint, lacquer, rows[i]).name = "newCars"; crowdOf(add, rest, parts, rows[i].map((q) => q.slice(0, 4))).name = "newCarParts"; }); // (js/homes.js)
  // what the car bumps into: the hall, the office and the chimney
  yield; for (const [x, z, hx, hz] of [[4, 0, 42.2, 20.3], [-45, 6, 7.2, 15.2], [30, -24, 2.4, 2.4]]) { const [px, pz] = at(x, z); obstacles.push({ x: px, z: pz, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot: Y.turn }); }
}
const glowLamp = () => new THREE.MeshBasicMaterial({ color: 0xfff0cc });
// the ferry: a blue hull with two white decks, its bow to +z
function ferryModel() {
  const box = (g, bw, bh, bl, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bl), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const lit = (c, k = 1) => mat(c, { emissive: c, emissiveIntensity: T.lamps ? k : 0 });
  const g = new THREE.Group(), white = mat(0xf4f3ee, { roughness: 0.4, side: THREE.DoubleSide }), pane = lit(0xffdfae, 0.95), blue = mat(0x1f4f7c, { roughness: 0.4, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(hullGeo(8, 3.6, 33), blue); hull.position.y = 0.5; g.add(hull);
  box(g, 6.6, 0.2, 24, 0, 2.05, -2, white); box(g, 6.4, 2.5, 20, 0, 3.3, -2.5, white); box(g, 6.46, 0.95, 18.6, 0, 3.6, -2.5, pane); box(g, 5.4, 2.2, 12, 0, 5.6, -3, white); box(g, 5.46, 0.85, 11, 0, 5.8, -3, pane);
  for (let z = -11; z < 7; z += 1.8) for (const k of [-1, 1]) box(g, 0.1, 1.1, 0.24, k * 3.24, 3.6, z, white);
  box(g, 1.6, 1.8, 2.2, 0, 7.4, -5.5, blue); box(g, 0.1, 2.4, 0.1, 0, 7.9, 1.6, white); box(g, 0.3, 0.3, 0.3, 0, 9.1, 1.6, glowLamp());
  g.name = "ferry"; return fuse(g);
}
// The tram (tram [from, to, stop, side], lap fractions): two cars in light blue and white that ride up and down a track of
// their own between the road and the houses, with overhead wire and a stop with a shelter on the way. Where it is goes by
// tramTime(): the race clock in a race, else the time of day, so everyone sees it in the same place. Its cars are `train`
// obstacles (js/rail.js): one that hits you shoves you along. Keep the line within the town and off the bridges.
const TRAM_OFF = 7.6, TRAM_MS = 8, TRAM_WAIT = 9, TRAM_CAR = 14.8; // metres from the road's edge, average speed, seconds at a stop, length of a car
function placeTram([from, to, stop, side], add) {
  const o = (W / 2 + TRAM_OFF) * side, way = [];
  for (let i = Math.round(from * M); i <= Math.round(to * M); i++) { const s = S[i % M], x = s.x + s.nx * o, z = s.z + s.nz * o, q = way[way.length - 1]; way.push({ x, z, y: groundY(x, z), nx: s.nx, nz: s.nz, s: q ? q.s + Math.hypot(x - q.x, z - q.z) : 0 }); }
  // a bed with two rails, each a strip along the way with its sides down into the ground (a, b: from the middle, up: its top)
  const strip = (a, b, up, m) => {
    const pos = [], idx = []; way.forEach((q, i) => { for (const [d, y] of [[a, up - 0.6], [a, up], [b, up], [b, up - 0.6]]) pos.push(q.x + q.nx * d, q.y + y, q.z + q.nz * d); if (i) for (let k = 0; k < 3; k++) { const e = i * 4 + k, f = e - 4; idx.push(f, f + 1, e, e, f + 1, e + 1); } });
    let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); m.side = THREE.DoubleSide;
    const e = add(new THREE.Mesh(g, m)); e.receiveShadow = true; e.name = "tramLine";
  };
  const lit = (c, k = 1) => mat(c, { emissive: c, emissiveIntensity: T.lamps ? k : 0 }), steel = mat(0x5a5f66, { roughness: 0.35 });
  strip(-1.6, 1.6, 0.08, mat(T.winter ? 0xdfe6ee : 0x77736c, { tex: T.winter ? "snow" : "asphalt", tm: 3, round: true })); for (const k of [-0.72, 0.72]) strip(k - 0.05, k + 0.05, 0.13, steel);
  // the wire over it, on masts on the houses' side
  const dark = mat(0x2a2e33), L = way[way.length - 1].s, masts = [], arms = [], n = Math.round(L / 32);
  for (let i = 0; i <= n; i++) { const q = tramPos(way, 1 + (L - 2) * i / n), rot = Math.atan2(q.nx * side, q.nz * side), x = q.x + q.nx * side * 2.5, z = q.z + q.nz * side * 2.5; masts.push([x, q.y + 3, z, rot]); arms.push([x - q.nx * side * 1.25, q.y + 5.75, z - q.nz * side * 1.25, rot]); obstacles.push({ x, z, r: 0.15, kind: "post" }); }
  crowdOf(add, new THREE.CylinderGeometry(0.08, 0.12, 6.4, 7), dark, masts).name = "tramMasts"; crowdOf(add, new THREE.BoxGeometry(0.07, 0.07, 2.6), dark, arms);
  const wire = new THREE.BufferGeometry().setFromPoints(way.map((q) => new THREE.Vector3(q.x, q.y + 5.65, q.z))); add(new THREE.Line(wire, new THREE.LineBasicMaterial({ color: 0x202428 })));
  // the stop: a platform and a glass shelter with a bench
  const at = way[Math.round((stop - from) * M)].s, p = tramPos(way, at), g = new THREE.Group(), rot = Math.atan2(p.nx * side, p.nz * side); // +z to the houses
  g.position.set(p.x, p.y, p.z); g.rotation.y = rot; g.name = "tramStop";
  const put = (w, h, l, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); }, stone = mat(0xa7a29a, { tex: "rock", tm: 2, round: true }), pane = mat(0xa8c4d0, { roughness: 0.1, transparent: true, opacity: 0.35 });
  put(30, 0.6, 1.9, 0, 0, 2.7, stone); for (const x of [-2.4, 2.4]) put(0.1, 2.4, 1.1, x, 1.5, 3.1, dark); put(5.2, 0.12, 1.5, 0, 2.75, 3, dark); put(4.8, 1.9, 0.05, 0, 1.6, 3.6, pane); put(3, 0.1, 0.45, 0, 0.8, 3.3, mat(0x8a6038, { tex: "wood", along: true }));
  put(0.1, 2.8, 0.1, 5, 1.7, 3.1, dark); put(0.7, 0.7, 0.08, 5, 3, 3.1, lit(0x3f7fc0, 0.8)); add(g);
  obstacles.push({ x: p.x + p.nx * side * 3.1, z: p.z + p.nz * side * 3.1, r: 2.6, kind: "house", hx: 2.5, hz: 0.6, rot });
  // the two cars
  const cars = [1, -1].map((e) => { const c = tramCar(e); add(c); const ob = { x: p.x, z: p.z, r: Math.hypot(1.3, TRAM_CAR / 2), kind: "train", hx: 1.3, hz: TRAM_CAR / 2, rot: 0, vx: 0, vz: 0 }; obstacles.push(ob); return { g: c, o: ob, d: e * (TRAM_CAR + 0.4) / 2 }; });
  // the timetable: from stop to stop and back, waiting at each
  const ends = [TRAM_CAR + 3, at, L - TRAM_CAR - 3], legs = []; let time = 0;
  for (const [a, b] of [[0, 1], [1, 2], [2, 1], [1, 0]]) { const d = Math.abs(ends[b] - ends[a]) / TRAM_MS; legs.push({ a: ends[a], b: ends[b], t: time, d }); time += d + TRAM_WAIT; }
  life.tram = { way, cars, legs, time, now: null }; stepTram(0); // (from the start of its round: a world is the same however and whenever it is built)
}
// one car, its driver's end to +z when e is 1
function tramCar(e) {
  const lit = (c, k = 1) => mat(c, { emissive: c, emissiveIntensity: T.lamps ? k : 0 }), g = new THREE.Group(), blue = mat(0x6fa9cf, { roughness: 0.35, shine: true }), white = mat(0xf2f0e8, { roughness: 0.35, shine: true }), dark = mat(0x2a2e33), pane = lit(0xffdca6, 0.95), l = TRAM_CAR - 0.4;
  const b = (bw, bh, bl, y, m) => { const q = new THREE.Mesh(roundBox(bw, bh, bl, 0.18), m); q.position.y = y; q.castShadow = true; g.add(q); };
  const box = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); };
  b(2.5, 1.25, l, 1.25, blue); b(2.44, 1.05, l - 0.1, 2.3, pane); b(2.5, 0.5, l, 2.98, white); box(2.2, 0.5, 12.5, 0, 0.45, 0, dark);
  for (let q = -6.6; q <= 6.7; q += 1.65) box(2.52, 1.1, 0.2, 0, 2.3, q, white);
  box(1.5, 0.3, 3, 0, 3.4, 0, dark); box(1.5, 0.2, 0.8, 0, 1.3, -e * (l / 2 + 0.2), dark); // (and the coupling between them)
  if (e > 0) { for (const k of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), dark); a.position.set(0, 4.35, k * 0.42); a.rotation.x = k * 0.75; g.add(a); } box(1.5, 0.07, 0.25, 0, 5.05, 0, dark); box(0.06, 1.25, 0.06, 0, 4.5, 0, dark); } // the pantograph up to the wire
  for (const q of [-0.8, 0.8]) box(0.24, 0.2, 0.06, q, 1.1, e * (l / 2 + 0.02), glowLamp());
  g.name = "tram"; return fuse(g);
}
// the place s metres along the tram's way
function tramPos(way, s) {
  let a = 0, b = way.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (way[m].s <= s) a = m; else b = m; }
  const p = way[a], q = way[b], f = Math.max(0, Math.min(1, (s - p.s) / (q.s - p.s))), l = Math.hypot(q.x - p.x, q.z - p.z), k = (c) => p[c] + (q[c] - p[c]) * f;
  return { x: k("x"), y: k("y"), z: k("z"), nx: k("nx"), nz: k("nz"), tx: (q.x - p.x) / l, tz: (q.z - p.z) / l, up: (q.y - p.y) / l };
}
function tramTime() { const r = typeof raceSec === "function" ? raceSec() : null; return r != null ? r : Date.now() / 1000; }
// puts the tram and its obstacles where they are now: from stepLife(), and in a race before every fixed step
function stepTram(sec = tramTime()) {
  const Z = life.tram, t = ((sec % Z.time) + Z.time) % Z.time; if (t === Z.now) return; Z.now = t;
  const g = Z.legs.filter((q) => q.t <= t).pop(), k = Math.min(1, (t - g.t) / g.d), s = g.a + (g.b - g.a) * k * k * (3 - 2 * k), v = k < 1 ? (g.b - g.a) / g.d * 6 * k * (1 - k) : 0;
  for (const c of Z.cars) {
    const q = tramPos(Z.way, s + c.d), rot = Math.atan2(q.tx, q.tz);
    c.g.position.set(q.x, q.y + 0.1, q.z); c.g.rotation.set(-Math.atan(q.up), rot, 0, "YXZ");
    c.o.x = q.x; c.o.z = q.z; c.o.rot = rot; c.o.vx = q.tx * v; c.o.vz = q.tz * v;
  }
}
// what moves in the harbour (from stepLife()): the ferry sails up the river, turns, and comes back
function stepCity(now) {
  const F = life.ferry; if (!F) return;
  const L = F.t1 - F.t0, v = 5, turn = 24, half = L / v + turn, q = now % (2 * half), back = q >= half, k = Math.min(1, (q % half) / (L / v)), e = Math.max(0, (q % half - L / v) / turn);
  const u = back ? 1 - k : k, p = F.at(F.t0 + L * u, 1, (back ? -1 : 1) * F.off * Math.cos(e * Math.PI));
  const h = Math.atan2(p.rx, p.rz) + (back ? Math.PI : 0) + e * e * (3 - 2 * e) * Math.PI;
  F.g.position.set(p.x, F.y + Math.sin(now * 0.9) * 0.08, p.z); F.g.rotation.set(0, h, Math.sin(now * 0.7) * 0.012);
}

// The quays along both banks: a wall of stone out of the water, its kerb, and paving up to the bank behind it. It covers
// the land's coarse mesh, which drops into the river some way behind the wall (terrainY() in world.js).
// (on: where there is land to stand on, not out in the sea)
function placeQuays(river, add, on) {
  const snow = T.winter ? 0xe6ecf3 : 0, P = river.pts.filter((q) => on(q.x, q.z)), w = river.w, prof = [[w + 0.55, -2.5, 0x77726a], [w + 0.55, QUAY_UP + 0.18, 0x8d877c], [w + 0.6, QUAY_UP + 0.2, snow || 0xb8b1a2], [w + 1.5, QUAY_UP + 0.2, snow || 0xb8b1a2], [w + 1.55, QUAY_UP, snow || 0x7d7a75], [w + QUAY_WIDE + 1, QUAY_UP + 0.04, snow || 0x86827b]].map(([d, y, c]) => [d, y, new THREE.Color(c)]);
  const n = prof.length, posts = [];
  for (const k of [-1, 1]) {
    const pos = [], col = [], idx = [];
    P.forEach((q, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l * k, nz = (b.x - a.x) / l * k;
      for (const [d, y, c] of prof) { pos.push(q.x + nx * d, q.y + y, q.z + nz * d); col.push(c.r, c.g, c.b); }
      if (i) for (let m = 0; m < n - 1; m++) { const A = (i - 1) * n + m, B = A + n; if (k > 0) idx.push(A, B, A + 1, A + 1, B, B + 1); else idx.push(A, A + 1, B, A + 1, B + 1, B); }
      if (i % 2) posts.push([q.x + nx * (w + 1.1), q.y + QUAY_UP + 0.45, q.z + nz * (w + 1.1), 0]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = add(new THREE.Mesh(creaseNormals(g.toNonIndexed(), 40), mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide, tex: "asphalt", tm: 3, round: true }))); m.name = "quay"; m.receiveShadow = true;
  }
  crowdOf(add, new THREE.CylinderGeometry(0.26, 0.2, 0.55, 10), mat(0x2b2f33, { roughness: 0.6 }), posts); // the bollards
}

// The big suspension bridge over road samples i0 … i0 + n − 1 (bridges() draws its deck and railings): two portal
// pylons at the water's edge, the main cables hung between their tops and down to both ends, hangers to the deck,
// and a string of lights along every cable.
function cableBridge(i0, n, riverAt, w, gy) {
  const R = W / 2 + 4.1, at = (j) => S[(i0 + j + M) % M], parts = [], bulbs = [], pyl = [], TOP = 27;
  const beam = (a, b, th, tw = th) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); dummy.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); dummy.lookAt(b[0], b[1], b[2]); dummy.scale.set(th, tw, l); dummy.updateMatrix(); return dummy.matrix.clone(); };
  const side = (s, o, up) => [s.x + s.nx * o, s.y + up, s.z + s.nz * o];
  let p0 = 0, p1 = n - 1;
  while (p0 < n / 2 && riverAt(at(p0).x, at(p0).z) > w + 3) p0++;
  while (p1 > n / 2 && riverAt(at(p1).x, at(p1).z) > w + 3) p1--;
  // the cable's height over the deck at sample j: a parabola between the pylons, nearly straight down to the ends
  const up = (j) => { if (j >= p0 && j <= p1) { const u = (j - p0) / (p1 - p0) * 2 - 1; return 3 + (TOP - 3) * u * u; } const u = j < p0 ? j / p0 : (n - 1 - j) / (n - 1 - p1); return 0.8 + (TOP - 0.8) * u * (0.72 + 0.28 * u); };
  for (let j = 0; j < n - 1; j++) for (const k of [-1, 1]) {
    parts.push(beam(side(at(j), R * k, up(j)), side(at(j + 1), R * k, up(j + 1)), 0.42));
    if (j % 3 === 0 && up(j) > 1.8) { parts.push(beam(side(at(j), R * k, -0.3), side(at(j), R * k, up(j)), 0.1)); }
    if (j % 2 === 0) bulbs.push(side(at(j), R * k, up(j) + 0.35));
  }
  const reds = [];
  for (const j of [p0, p1]) {
    const s = at(j), foot = Math.min(gy(s.x, s.z), riverLine.pts[0].y) - 3 - s.y;
    for (const k of [-1, 1]) { pyl.push([side(s, (R + 1.6) * k, foot), side(s, (R + 0.2) * k, TOP + 1.2), 2.3]); reds.push(side(s, (R + 0.2) * k, TOP + 1.9)); }
    for (const y of [-2.4, 11, TOP - 0.6]) pyl.push([side(s, -R - 0.9, y), side(s, R + 0.9, y), y < 0 ? 1.8 : 1.5]);
  }
  const box = new THREE.BoxGeometry(1, 1, 1);
  const put = (geo, m, list, name) => { const im = new THREE.InstancedMesh(geo, m, list.length); list.forEach((q, i) => im.setMatrixAt(i, q)); im.name = name; world.add(im); return im; };
  put(box, mat(0x7f9489, { roughness: 0.55 }), parts, "bridgeCables").castShadow = true;
  const p = put(box, mat(0xa9b7ac, { tex: "asphalt", tm: 4, roughness: 0.8, round: true }), pyl.map(([a, b, th]) => beam(a, b, th)), "pylons"); p.castShadow = p.receiveShadow = true;
  const spots = (list, r, c, name) => put(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshBasicMaterial({ color: c }), list.map(([x, y, z]) => new THREE.Matrix4().makeTranslation(x, y, z)), name);
  spots(bulbs, 0.2, 0xffe6b0, "bridgeLights"); spots(reds, 0.4, 0xff3a2a, "pylonLights");
}
// @license-end
