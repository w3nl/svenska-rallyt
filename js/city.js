// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a town by the water (city, harbour and river.quay in LEVELS; Göteborg): rows of old wooden houses
// on a stone ground floor (landshövdingehus) and brick blocks with lit windows, street lamps, a tram at its stop,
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

// The town along the road (city [[from, to, side], …]: lap fractions, side 1 left, −1 right, 0 both) and the harbour.
// env: what buildWorld() knows: river, riverAt(), free(), keep, sm(), wet, cityK, corr
function placeCity(env, add) {
  const { river, riverAt, free, keep, sm, wet, cityK } = env, houses = [[], []], blocks = [[], []], roofs = [], done = [], lampsAt = [];
  const onLand = (x, z, pad) => !river || riverAt(x, z) > river.w + env.bankW + pad;
  // whether a building hx × hz (half sizes) fits: clear of the road, the river, the others and what must stay free
  const fits = (x, z, rot, hx, hz, road) => {
    const c = Math.cos(rot), s = Math.sin(rot), r = Math.min(hx, hz), k = Math.max(0, hx - r), two = [[x + c * k, z - s * k], [x - c * k, z + s * k]];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
      const px = x + a * hx * c + b * hz * s, pz = z - a * hx * s + b * hz * c;
      if (roadDist(px, pz) < road || !onLand(px, pz, 2) || (env.yard && env.yard.out(px, pz) < 2)) return null;
    }
    if (!two.every(([a, b]) => free(a, b, r * 0.8) && done.every(([p, q, R]) => Math.hypot(p - a, q - b) > R + r * 0.86))) return null;
    return two.map(([a, b]) => [a, b, r * 0.86]);
  };
  const low = (x, z, rot, hx, hz) => { let y = 1e9; const c = Math.cos(rot), s = Math.sin(rot); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) y = Math.min(y, groundY(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c)); return y; };
  const wall = [0xe9cf8a, 0xd9b26a, 0xbfd0b4, 0xe8dcc0, 0xc98f6a, 0xa8bcc6, 0xe3c0a4, 0xf0e8d4], brick = [0xb5654a, 0xc9a878, 0x9a5a48, 0xd8c8a8, 0xb8b4ac, 0xc4825c], tile = [0x9a4a34, 0x7a3a2c, 0x55504e, 0x8a4030];
  if (env.yard) placeFactory(env.yard, add);
  // rows of wooden houses along the streets
  for (const [a, b, only] of T.city) for (let i = Math.round(a * M); i <= Math.round(b * M); i += sm(19)) for (const k of [-1, 1]) {
    if (only && k !== only) continue;
    const s = S[(i + M) % M], o = (W / 2 + 18.5) * k, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(s.tx, s.tz) + Math.PI / 2;
    if (wet[(i + M) % M] || i % sm(19 * 7) === 0) continue; // now and then an open yard
    const c = fits(x, z, rot, 8, 5.5, W / 2 + 12);
    if (!c) continue;
    const y = low(x, z, rot, 8, 5.5), sy = 0.94 + rnd() * 0.12;
    done.push(...c);
    houses[Math.floor(rnd() * 2)].push([x, y, z, rot, wall[Math.floor(rnd() * wall.length)], sy]);
    roofs.push([x, y + 9.6 * sy, z, rot, tile[Math.floor(rnd() * tile.length)]]);
    obstacles.push({ x, z, r: 9.8, kind: "house", hx: 8.1, hz: 5.6, rot });
  }
  // taller blocks of brick behind them
  const rowsN = roofs.length;
  for (let n = 0, c = 0; n < 6000 && c < Math.min(80, 14 + T.city.reduce((t, [a, b]) => t + (b - a) * T.len / 28, 0)); n++) {
    const s = S[Math.floor(rnd() * M)], o = (44 + rnd() * 92) * (rnd() < 0.5 ? -1 : 1), x = s.x + s.nx * o, z = s.z + s.nz * o, d = roadDist(x, z);
    const near = nearest(x, z, 0, M / 2); // by the town's stretches of road only
    if (d < 34 || !cityK[near] || edgeAt(x, z) > -14) continue;
    const q = S[near], rot = Math.atan2(q.tx, q.tz) + (rnd() < 0.5 ? 0 : Math.PI / 2), f = fits(x, z, rot, 9, 7, W / 2 + 22);
    if (!f) continue;
    done.push(...f); c++;
    blocks[Math.floor(rnd() * 2)].push([x, low(x, z, rot, 9, 7), z, rot, brick[Math.floor(rnd() * brick.length)], 0.62 + rnd() * 0.75]);
    obstacles.push({ x, z, r: 11.6, kind: "house", hx: 9.1, hz: 7.1, rot });
  }
  for (const [x, z, r] of done) keep.push({ x, z, r: r + 1 });
  const foot = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true });
  houses.forEach((l, v) => { const [g, b] = facadeBox(16, 9.6, 11, 4); if (l.length) { crowdOf(add, g, facadeMat("house", v), l).name = "townHouses"; crowdOf(add, b, foot, l.map((p) => [p[0], p[1], p[2], p[3]])); } });
  blocks.forEach((l, v) => { const [g, b] = facadeBox(18, 24, 14, 8); if (l.length) { crowdOf(add, g, facadeMat("block", v), l).name = "townBlocks"; crowdOf(add, b, foot, l.map((p) => [p[0], p[1], p[2], p[3]])); } });
  // the houses' roofs: two slopes of tiles over the gables, with chimneys
  {
    const sh = new THREE.Shape(); sh.moveTo(-6.2, 0); sh.lineTo(6.2, 0); sh.lineTo(2.6, 3.2); sh.lineTo(-2.6, 3.2); sh.lineTo(-6.2, 0);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 16.6, bevelEnabled: false }); g.translate(0, 0, -8.3); g.rotateY(Math.PI / 2);
    crowdOf(add, g, mat(0xffffff, { tex: "tiles", round: true }), roofs);
    const ch = []; roofs.slice(0, rowsN).forEach(([x, y, z, rot], i) => { for (const k of [-5, 4]) ch.push([x + Math.cos(rot) * (k + i % 3), y + 3.4, z - Math.sin(rot) * (k + i % 3), rot]); });
    crowdOf(add, new THREE.BoxGeometry(0.9, 2, 0.9), mat(0x8c5a48, { tex: "rock", tm: 1.6 }), ch);
  }
  if (T.harbour) placeHarbour(env, add, done, fits);
  // street lamps along the town's streets, by turns on either side: an arm over the verge with a warm light, and the
  // light it throws on the road
  let side = 1;
  for (let i = 0; i < M; i += sm(27)) {
    if (!cityK[i] || wet[i]) continue;
    side = -side;
    const s = S[i], o = (W / 2 + 4) * side, x = s.x + s.nx * o, z = s.z + s.nz * o;
    lampsAt.push([x, s.y - 0.3, z, Math.atan2(-s.nx * side, -s.nz * side)]);
    obstacles.push({ x, z, r: 0.14, kind: "post" });
  }
  streetLamps(add, lampsAt);
}
// lamp posts at [x, y, z, turn], their arm along the turn (+z)
function streetLamps(add, list) {
  if (!list.length) return;
  const post = new THREE.CylinderGeometry(0.07, 0.11, 7.2, 8); post.translate(0, 3.6, 0);
  const arm = new THREE.BoxGeometry(0.08, 0.08, 2.2); arm.translate(0, 7.15, 1.05);
  const head = new THREE.BoxGeometry(0.34, 0.14, 0.8); head.translate(0, 7.05, 2.1);
  crowdOf(add, mergeGeo([post, arm]), mat(0x3c4644, { roughness: 0.6 }), list);
  crowdOf(add, head, new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), list, false).name = "streetLamps";
  const pool = new THREE.PlaneGeometry(13, 13); pool.rotateX(-Math.PI / 2);
  const m = new THREE.MeshBasicMaterial({ map: softSpot(), color: 0xffa850, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const im = crowdOf(add, pool, m, list.map(([x, y, z, r]) => [x + Math.sin(r) * 4, y + 0.52, z + Math.cos(r) * 4, r]), false);
  im.renderOrder = 4;
}

// The harbour (harbour in LEVELS): each thing by where it stands along the river ([t, side]: metres along the river's
// line, side 1 or −1 its bank).
function placeHarbour(env, add, done, fits) {
  const { river, riverAt, keep, sm, cityK } = env, H = T.harbour, P = river.pts, w = river.w, Y = P[0].y, top = Y + QUAY_UP;
  const at = (t, side, off) => {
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
  if (H.crane) {
    const p = at(H.crane[0], H.crane[1], w + 11), g = group(p.x, top, p.z, p.rot, "gantryCrane"), o = mat(0xe07a30, { roughness: 0.6 }), dark = mat(0x9a4a20, { roughness: 0.7 });
    for (const k of [-1, 1]) {
      for (const q of [-1, 1]) { bar(g, [q * 7, 0, k * 27], [q * 1.8, 42, k * 27], 1.7, o); box(g, 2.4, 1.6, 6, q * 7, 0.8, k * 27, dark); solid(p.x + p.rx * k * 27 - p.rz * q * 7 * -1, p.z + p.rz * k * 27 - p.rx * q * 7, 1.5, 3, p.rot); }
      box(g, 11, 1.2, 1.2, 0, 14, k * 27, o); box(g, 7, 1.2, 1.2, 0, 28, k * 27, o);
      box(g, 0.7, 0.7, 0.7, 0, 49.6, k * 37, red);
    }
    box(g, 4.6, 5.4, 76, 0, 44.5, 0, o); box(g, 5, 0.5, 76.6, 0, 47.4, 0, dark);
    box(g, 6, 3.6, 7, 0, 49, 9, dark); box(g, 3, 2.6, 3.4, 0, 40.4, -8, lit(0xffd9a0, 0.8));
    for (const q of [-0.8, 0.8]) box(g, 0.09, 22, 0.09, q, 30, -14, dark); box(g, 2.4, 1.6, 1.6, 0, 18.6, -14, dark);
    fuse(g);
  }
  // harbour cranes on their portals, the jib over the water
  for (const [t, side] of H.cranes || []) {
    const p = at(t, side, w + 6), g = group(p.x, top, p.z, p.rot + (side > 0 ? 0 : Math.PI), "harbourCrane"), c = mat(0x3f6f8a, { roughness: 0.6 }), dark = mat(0x2c3438);
    for (const a of [-1, 1]) for (const b of [-1, 1]) bar(g, [a * 3, 0, b * 3], [a * 1.6, 9, b * 1.6], 0.6, c);
    box(g, 4.4, 0.9, 4.4, 0, 9.2, 0, c); box(g, 4, 4.2, 6, 0, 11.8, -0.6, c); box(g, 1.8, 1.7, 1.6, 1.6, 13.4, 2.8, lit(0xffe0ac, 0.8)); box(g, 2.6, 2, 2, 0, 12, -4.2, dark);
    const tip = [22, 33, 3]; for (const q of [-0.9, 0.9]) { bar(g, [0, 13, 2 + q], [tip[0], tip[1], tip[2] + q * 0.4], 0.36, c); for (let k = 1; k < 6; k++) bar(g, [k * 3.7, 13 + k * 3.3, 2 - q], [k * 3.7 + 1.8, 13 + k * 3.3 + 1.6, 2 + q], 0.16, c); }
    bar(g, [0, 14, 1], [0, 23, -1], 0.4, c); bar(g, [0, 23, -1], [16, 27.5, 2.6], 0.12, dark); bar(g, [tip[0], tip[1], tip[2]], [tip[0], 12, tip[2]], 0.08, dark); box(g, 0.5, 0.5, 0.5, tip[0], tip[1] + 0.5, tip[2], red);
    fuse(g);
    solid(p.x, p.z, 3.4, 3.4, p.rot);
  }
  // stacks of containers on the quays, in the colours they come in, their long side along the water
  {
    const cols = [0xb23a2c, 0x2f5f8c, 0xd08a2c, 0x3f7a5a, 0x8f9498, 0x6a3a52, 0xe0d8c8], list = [];
    for (const [t0, t1, side] of H.containers || []) for (let t = t0; t < t1; t += 13.4) for (const off of [w + 14, w + 17]) {
      const n = Math.floor(rnd() * 4), p = at(t, side, off);
      if (!n || roadDist(p.x, p.z) < W / 2 + 16 || done.some(([a, b, r]) => Math.hypot(a - p.x, b - p.z) < r + 5)) continue;
      for (let k = 0; k < n; k++) list.push([p.x, top + 1.3 + k * 2.6, p.z, p.rot + (rnd() - 0.5) * 0.03, cols[Math.floor(rnd() * cols.length)]]);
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
  // the four-masted barque at the quay: a white hull with portholes, yards on three masts, strings of lights in her rigging
  if (H.ship) {
    const p = at(H.ship[0], H.ship[1], w - 7), g = group(p.x, Y, p.z, p.rot, "barque"), white = mat(0xf1efe8, { roughness: 0.45, side: THREE.DoubleSide }), spar = mat(0xc79a5c, { roughness: 0.6 }), deck = mat(0x9a7a56, { tex: "wood", along: true });
    const hull = new THREE.Mesh(hullGeo(10.5, 8, 78), white); hull.position.y = 1.6; hull.castShadow = true; g.add(hull);
    const band = new THREE.Mesh(hullGeo(10.64, 1.1, 78.3), mat(0x24435c, { roughness: 0.5, side: THREE.DoubleSide })); band.position.y = 3.6; g.add(band);
    box(g, 8.6, 0.2, 52, 0, 4.9, -5, deck); box(g, 6, 2.6, 13, 0, 6.2, -23, white); box(g, 5, 2.4, 9, 0, 6.1, 2, white); box(g, 4, 2.2, 6, 0, 6, 19, white);
    const glow = lit(0xffc97a, 1);
    for (let z = -28; z < 26; z += 3.2) for (const k of [-1, 1]) box(g, 0.12, 0.55, 0.55, k * 5.16, 2.4, z, glow);
    for (let z = -28; z < -17; z += 2.6) for (const k of [-1, 1]) box(g, 0.1, 0.9, 1.3, k * 3.02, 6.4, z, glow);
    const masts = [[22, 41, 1], [7, 44, 1], [-9, 43, 1], [-24, 35, 0]], bulbs = [], line = mat(0x4a4038);
    const string = (a, b) => { bar(g, a, b, 0.05, line); const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 1.7); for (let i = 0; i <= n; i++) { const u = i / n; bulbs.push([0, 1, 2].map((q) => a[q] + (b[q] - a[q]) * u)); } };
    masts.forEach(([z, h, square], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, h, 10), spar); m.position.set(0, 4 + h / 2, z); m.castShadow = true; g.add(m);
      if (square) for (let k = 0; k < 5; k++) { const l = 22 - k * 3.2, y = 13 + k * 6.3; box(g, l, 0.34, 0.34, 0, y, z + 0.5, spar); box(g, l * 0.86, 0.62, 0.7, 0, y + 0.42, z + 0.5, white); } // the sails furled on the yards
      else { bar(g, [0, 9, z], [0, 10, z - 11], 0.3, spar); bar(g, [0, 24, z], [0, 30, z - 8], 0.24, spar); }
      for (const k of [-1, 1]) for (const q of [-1.6, 0, 1.6]) bar(g, [k * 4.9, 5, z + q], [0, h * 0.72, z], 0.06, line);
      const nx = masts[i + 1]; if (nx) string([0, 3.6 + h, z], [0, 3.6 + nx[1], nx[0]]);
    });
    bar(g, [0, 6, 36], [0, 12, 54], 0.5, spar); string([0, 44.6, 22], [0, 12, 54]); string([0, 38.6, -24], [0, 6.4, -34]);
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xffe2a4 }), bulbs.length);
    bulbs.forEach((b, i) => { dummy.position.set(...b); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(im); // (moves with its ship: sight.js leaves it alone)
    fuse(g);
  }
  // a container ship on the other side: a long dark hull full of boxes, the white bridge at her stern
  if (H.freighter) {
    const p = at(H.freighter[0], H.freighter[1], w - 9.4), g = group(p.x, Y, p.z, p.rot + (H.freighter[2] ? Math.PI : 0), "freighter"), white = mat(0xf2f0ea, { roughness: 0.6 }), pane = lit(0xffd9a0, 0.95);
    const hull = new THREE.Mesh(hullGeo(16, 10, 104), mat(0x20394f, { roughness: 0.6, side: THREE.DoubleSide })); hull.position.y = 1.6; hull.castShadow = true; g.add(hull);
    const boot = new THREE.Mesh(hullGeo(16.2, 1.4, 104.4), mat(0x9a2f24, { roughness: 0.7, side: THREE.DoubleSide })); boot.position.y = 0.4; g.add(boot);
    box(g, 14, 0.3, 80, 0, 6, -4, mat(0x7a3a2c)); box(g, 13, 11, 8, 0, 11.6, -38, white); box(g, 15.4, 2.6, 5, 0, 18.4, -37, white); box(g, 15.5, 1.1, 5.1, 0, 18.7, -37, pane);
    for (let y = 8; y < 17; y += 2.4) for (let x = -5; x <= 5; x += 2) box(g, 0.8, 0.8, 0.1, x, y, -33.95, pane);
    box(g, 3.4, 5, 3, 0, 20, -42.4, mat(0x20394f)); box(g, 0.3, 9, 0.3, 0, 24, -36, white); box(g, 0.5, 0.5, 0.5, 0, 28.7, -36, red); box(g, 0.4, 7, 0.4, 0, 10, 45, white);
    fuse(g);
    const cols = [0xb23a2c, 0x2f5f8c, 0xd08a2c, 0x3f7a5a, 0x8f9498, 0xe0d8c8], list = [], s = Math.sin(g.rotation.y), c = Math.cos(g.rotation.y);
    for (let z = -26; z <= 28; z += 13) for (let x = -2; x <= 2; x++) for (let k = 0, n = 1 + Math.floor(rnd() * 4); k < n; k++) list.push([p.x + c * x * 2.6 + s * z, Y + 7.45 + k * 2.6, p.z - s * x * 2.6 + c * z, g.rotation.y, cols[Math.floor(rnd() * cols.length)]]);
    crowdOf(add, new THREE.BoxGeometry(2.44, 2.56, 12.2), mat(0xffffff, { tex: "boards", roughness: 0.7 }), list);
  }
  // a tram at its stop beside the road (tram [lap fraction, side]): two cars in light blue and white on their rails
  if (H.tram) {
    const s = S[Math.round(H.tram[0] * M) % M], o = (W / 2 + 7.6) * H.tram[1], x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(s.tx, s.tz), g = group(x, groundY(x, z), z, rot, "tram");
    const blue = mat(0x6fa9cf, { roughness: 0.35, shine: true }), white = mat(0xf2f0e8, { roughness: 0.35, shine: true }), dark = mat(0x2a2e33), pane = lit(0xffdca6, 0.95);
    for (const k of [-0.72, 0.72]) box(g, 0.12, 0.14, 46, k, 0.05, 0, dark); box(g, 3.4, 0.1, 46, 0, 0, 0, mat(0x77736c, { tex: "asphalt" }));
    for (const c of [-7.6, 7.6]) {
      const b = (bw, bh, bl, y, m) => { const q = new THREE.Mesh(roundBox(bw, bh, bl, 0.18), m); q.position.set(0, y, c); q.castShadow = true; g.add(q); };
      b(2.5, 1.25, 14.4, 1.25, blue); b(2.44, 1.05, 14.3, 2.3, pane); b(2.5, 0.5, 14.4, 2.98, white); box(g, 2.2, 0.5, 12.5, 0, 0.45, c, dark);
      for (let q = -6.6; q <= 6.7; q += 1.65) box(g, 2.52, 1.1, 0.2, 0, 2.3, c + q, white);
      box(g, 1.5, 0.3, 3, 0, 3.4, c, dark);
      for (const e of [-1, 1]) for (const q of [-0.8, 0.8]) box(g, 0.24, 0.2, 0.06, q, 1.1, c + e * 7.22, e > 0 ? glowLamp() : red);
    }
    fuse(g);
    solid(x, z, 1.4, 15, rot);
  }
  // the ferry: up and down the river between two places (ferry [t0, t1]), by the clock (stepCity()), the same for everyone
  if (H.ferry) {
    const g = group(0, Y, 0, 0, "ferry"), white = mat(0xf4f3ee, { roughness: 0.4, side: THREE.DoubleSide }), pane = lit(0xffdfae, 0.95), blue = mat(0x1f4f7c, { roughness: 0.4, side: THREE.DoubleSide });
    const hull = new THREE.Mesh(hullGeo(8, 3.6, 33), blue); hull.position.y = 0.5; g.add(hull);
    box(g, 6.6, 0.2, 24, 0, 2.05, -2, white); box(g, 6.4, 2.5, 20, 0, 3.3, -2.5, white); box(g, 6.46, 0.95, 18.6, 0, 3.6, -2.5, pane); box(g, 5.4, 2.2, 12, 0, 5.6, -3, white); box(g, 5.46, 0.85, 11, 0, 5.8, -3, pane);
    for (let z = -11; z < 7; z += 1.8) for (const k of [-1, 1]) box(g, 0.1, 1.1, 0.24, k * 3.24, 3.6, z, white);
    box(g, 1.6, 1.8, 2.2, 0, 7.4, -5.5, blue); box(g, 0.1, 2.4, 0.1, 0, 7.9, 1.6, white); box(g, 0.3, 0.3, 0.3, 0, 9.1, 1.6, glowLamp());
    fuse(g);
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
// two rows of new cars waiting in the yard. It carries no brand.
function placeFactory(Y, add) {
  const g = add(new THREE.Group()); g.name = "carFactory"; g.position.set(Y.x, Y.y, Y.z); g.rotation.y = Y.turn;
  const brick = mat(0x9c5a44, { tex: "rock", tm: 1.4, tn: 0.5, round: true }), pale = mat(0xd9d2c2, { roughness: 0.9 }), roof = mat(0x5a5c5e, { roughness: 0.9, side: THREE.DoubleSide }), pane = mat(0xffd08a, { emissive: 0xffc070, emissiveIntensity: T.lamps ? 0.9 : 0, roughness: 0.3 });
  const box = (w, h, l, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  box(84, 10.5, 40, 4, 4.25, 0, brick); box(84.4, 0.7, 40.4, 4, 9.6, 0, pale); box(84.4, 0.9, 40.4, 4, 0.2, 0, pale);
  // the saw teeth, their upright side of glass
  const N = 7, T1 = 12, sh = new THREE.Shape(); sh.moveTo(-38, 0);
  for (let k = 0; k < N; k++) { sh.lineTo(-38 + k * T1, 4.2); sh.lineTo(-38 + (k + 1) * T1, 0); } sh.lineTo(-38, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 40, bevelEnabled: false }); rg.translate(0, 9.9, -20);
  const rf = new THREE.Mesh(rg, roof); rf.castShadow = rf.receiveShadow = true; g.add(rf);
  for (let k = 0; k < N; k++) { box(0.12, 3, 38, -38.08 + k * T1, 12, 0, pane); }
  // tall windows between the piers along the front and the back, two gates with cars' height
  for (let k = 0; k < 14; k++) for (const f of [-1, 1]) {
    const x = -35 + k * 6; box(0.7, 9.6, 0.5, x - 3, 4.7, f * 20.2, brick);
    if (f > 0 && (k === 4 || k === 9)) { box(4.4, 4.6, 0.2, x, 2.6, 20.1, mat(0x3f5a66, { tex: "boards" })); box(4.2, 1.6, 0.16, x, 7, 20.1, pane); continue; }
    box(4.2, 5.4, 0.16, x, 5.2, f * 20.1, pane); for (const q of [-1, 0, 1]) box(0.1, 5.4, 0.2, x + q * 1.05, 5.2, f * 20.12, pale); for (const q of [-1, 1]) box(4.2, 0.1, 0.2, x, 5.2 + q * 0.9, f * 20.12, pale);
  }
  // the office block, the chimney with its rings and red lights
  const of = new THREE.Mesh(facadeBox(14, 15, 30, 2)[0], facadeMat("block", 1)); of.material.color.setHex(0xe8dcc0); of.position.set(-45, 0, 6); of.castShadow = of.receiveShadow = true; g.add(of); box(14.6, 0.6, 30.6, -45, 15.2, 6, pale);
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 40, 20), brick); ch.position.set(30, 20, -24); ch.castShadow = true; g.add(ch);
  for (const y of [33, 36]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.82, 1.2, 20), pale); q.position.set(30, y, -24); g.add(q); }
  for (const k of [-1, 1]) box(0.4, 0.4, 0.4, 30 + k * 1.6, 39.6, -24, new THREE.MeshBasicMaterial({ color: 0xff3a2a }));
  // the sign on the front: only what it is
  const cv = document.createElement("canvas"); cv.width = 512; cv.height = 64;
  const c = cv.getContext("2d"); c.fillStyle = "#24435c"; c.fillRect(0, 0, 512, 64); c.fillStyle = "#fff2d0"; c.font = "800 46px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("BILFABRIKEN", 256, 35);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv) })); sign.position.set(4, 11.4, 20.5); g.add(sign); box(20.4, 2.9, 0.3, 4, 11.4, 20.3, pale);
  fuse(g);
  // the new cars in two rows, nose to the road
  const list = [], cols = [0xa8231c, 0xe8e6de, 0x2f5f8c, 0x3f6a4a, 0xd9b23a, 0x9aa0a6, 0x1f2a38], at = (x, z) => [Y.x + Y.cos * x + Y.sin * z, Y.z - Y.sin * x + Y.cos * z];
  for (const z of [30, 37]) {
    for (let x = -46; x <= 46; x += 3.1) { if (Math.abs(x) < 6) continue; const [px, pz] = at(x, z); list.push([px, Y.y + 0.04, pz, Y.turn, cols[Math.floor(rnd() * cols.length)]]); }
    for (const k of [-1, 1]) { const [px, pz] = at(k * 27, z); obstacles.push({ x: px, z: pz, r: 21, kind: "house", hx: 20.6, hz: 2.2, rot: Y.turn }); }
  }
  const body = roundBox(1.7, 0.62, 4.4, 0.16); body.translate(0, 0.66, 0); const top = roundBox(1.44, 0.08, 1.7, 0.03); top.translate(0, 1.42, -0.35);
  crowdOf(add, mergeGeo([body, top]), mat(0xffffff, { roughness: 0.3, shine: true }), list).name = "newCars";
  const gl = taperBox(1.5, 0.48, 2.7, -0.5, -0.45, 0.88); gl.translate(0, 0.95 + (gl.boundingBox ? 0 : 0), -0.35);
  gl.computeBoundingBox(); gl.translate(0, 0.94 - gl.boundingBox.min.y, 0);
  crowdOf(add, gl, mat(0x1c2733, { roughness: 0.1, shine: true }), list.map((q) => q.slice(0, 4)));
  const wheels = []; for (const x of [-0.8, 0.8]) for (const z of [-1.35, 1.35]) { const w = new THREE.CylinderGeometry(0.31, 0.31, 0.2, 14); w.rotateZ(Math.PI / 2); w.translate(x, 0.31, z); wheels.push(w); }
  crowdOf(add, mergeGeo(wheels), mat(0x1b1b1d), list.map((q) => q.slice(0, 4)));
  // what the car bumps into: the hall, the office and the chimney
  for (const [x, z, hx, hz] of [[4, 0, 42.2, 20.3], [-45, 6, 7.2, 15.2], [30, -24, 2.4, 2.4]]) { const [px, pz] = at(x, z); obstacles.push({ x: px, z: pz, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot: Y.turn }); }
}
const glowLamp = () => new THREE.MeshBasicMaterial({ color: 0xfff0cc });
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
  const P = river.pts.filter((q) => on(q.x, q.z)), w = river.w, prof = [[w + 0.55, -2.5, 0x77726a], [w + 0.55, QUAY_UP + 0.18, 0x8d877c], [w + 0.6, QUAY_UP + 0.2, 0xb8b1a2], [w + 1.5, QUAY_UP + 0.2, 0xb8b1a2], [w + 1.55, QUAY_UP, 0x7d7a75], [w + QUAY_WIDE + 1, QUAY_UP + 0.04, 0x86827b]].map(([d, y, c]) => [d, y, new THREE.Color(c)]);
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
