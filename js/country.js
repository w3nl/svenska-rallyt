// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the open farmland of the south (country in LEVELS; Österlen in Skåne): fields of flowering rape and
// young wheat you can plough straight through, half-timbered farms with thatched roofs round a yard, a white church
// and a stone castle with stepped gables, avenues of pollard willows, apple orchards in blossom, and a ship of standing
// stones on the cliff over the sea. buildWorld() in world.js calls these, for a level with `country` only. Nothing here
// draws from rnd() (own numbers, from the level's seed), and no obstacle depends on a setting.

const FIELD_W = 190, FIELD_D = 130, FIELD_A = 0.34; // metres: a field's size, and how the fields lie (radians)
const CROP = { rape: { h: 1.0, tm: [24, 12] }, wheat: { h: 0.5, tm: [24, 12] } };
let cropAt = () => null; // "rape" or "wheat" where that stands at (x, z), else null; set by buildWorld()

// Which crop stands where. The land is laid out in rows of fields, turned a little and shifted per row; a field keeps
// away from the road, the water, the woods and everything in `keep`. at(x, z): { kind, sd }, sd the metres into the
// field (below 0: outside it), or null where the field lies fallow as meadow.
function cropPlan({ keep, offshore, riverAt, river, groveOut }) {
  const c = Math.cos(FIELD_A), s = Math.sin(FIELD_A);
  const hash = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7 + T.seed) * 43758.5453; return v - Math.floor(v); };
  const kindOf = (i, j) => { const h = hash(i, j); return h < 0.58 ? "rape" : h < 0.8 ? "wheat" : null; };
  const to = (x, z) => [x * c - z * s, x * s + z * c], from = (u, v) => [u * c + v * s, v * c - u * s];
  const shift = (j) => hash(j, 77) * FIELD_W;
  const sdAt = (x, z, near = keep) => {
    const [u, v] = to(x, z), j = Math.floor(v / FIELD_D), i = Math.floor((u + shift(j)) / FIELD_W), fu = u + shift(j) - i * FIELD_W, fv = v - j * FIELD_D;
    let sd = Math.min(fu, FIELD_W - fu, fv, FIELD_D - fv) - 2.5;
    if (sd <= 0) return sd;
    const road = roadDist(x, z);
    sd = Math.min(sd, road - W / 2 - 10, groveOut()); // (groveOut() goes by the road sample roadDist() just found)
    if (sd <= 0) return sd;
    for (const k of near) { const d = Math.hypot(k.x - x, k.z - z) - k.r - 1.5; if (d < sd) sd = d; }
    if (sd > 0) sd = Math.min(sd, -offshore(x, z) - 62, road > 115 ? -edgeAt(x, z) - 7 : 1e9);
    if (sd > 0 && river) sd = Math.min(sd, riverAt(x, z) - river.w - 22);
    return sd;
  };
  const at = (x, z) => { const [u, v] = to(x, z), j = Math.floor(v / FIELD_D), kind = kindOf(Math.floor((u + shift(j)) / FIELD_W), j); return kind && sdAt(x, z) > 0 ? kind : null; };
  return { at, sdAt, kindOf, to, from, shift };
}

// a field's plants from above, 24 × 12 m: yellow flower heads (or young blades) with green between them, and the two
// wheel tracks of the farmer's sprayer
function cropTex(kind) {
  const w = 1024, h = 512, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), r = ownRnd(kind === "rape" ? 401 : 402), rape = kind === "rape";
  g.fillStyle = rape ? "#c9a910" : "#5d8a3c"; g.fillRect(0, 0, w, h);
  const tones = rape ? ["#8f9a22", "#b99c10", "#e2c312", "#f2d51c", "#ffe52e", "#ffee55"] : ["#4b7a34", "#5f9142", "#74a550", "#86b45c", "#98c06a"];
  for (let i = 0; i < 17000; i++) {
    const x = r() * w, y = r() * h, q = Math.min(tones.length - 1, Math.floor(i / 17000 * tones.length)); g.fillStyle = tones[q];
    if (rape) { const s = 1.5 + r() * 3; g.beginPath(); g.ellipse(x, y, s, s * 0.8, r() * 3, 0, 6.3); g.fill(); } else g.fillRect(x, y, 1.6, 5 + r() * 9);
  }
  for (const x of [0.46, 0.54]) for (let y = 0; y < h; y += 3) { g.fillStyle = rape ? `rgba(84,104,34,${0.35 + r() * 0.3})` : `rgba(70,84,40,${0.35 + r() * 0.3})`; g.fillRect(x * w - 9 + r() * 4, y, 14, 4); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

// The fields: each a sheet at the height of its plants, falling to the ground along its edge, a car wades through it;
// and near the road single plants along the edge, in cells like the grass.
function* placeFields(plan, keep, add) {
  const G = 5, far = GRASS_FAR[SETTINGS.quality] * 1.25, r = ownRnd(900 + T.seed), mats = {}, plants = new Map();
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); }
  const cor = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => plan.to(x, z)), v0 = Math.min(...cor.map((q) => q[1])) - 190, v1 = Math.max(...cor.map((q) => q[1])) + 190, u0 = Math.min(...cor.map((q) => q[0])) - 190, u1 = Math.max(...cor.map((q) => q[0])) + 190;
  for (let j = Math.floor(v0 / FIELD_D); j * FIELD_D < v1; j++) for (let i = Math.floor((u0 + plan.shift(j)) / FIELD_W); i * FIELD_W - plan.shift(j) < u1; i++) {
    const kind = plan.kindOf(i, j); if (!kind) continue;
    const ou = i * FIELD_W - plan.shift(j), ov = j * FIELD_D, [mx, mz] = plan.from(ou + FIELD_W / 2, ov + FIELD_D / 2);
    if (roadDist(mx, mz) > 305) continue;
    const near = keep.filter((k) => Math.hypot(k.x - mx, k.z - mz) < k.r + 122), nu = FIELD_W / G, nv = FIELD_D / G, n = nu + 1, sd = new Float32Array(n * (nv + 1));
    let any = false;
    for (let b = 0; b <= nv; b++) { yield; for (let a = 0; a <= nu; a++) { const [x, z] = plan.from(ou + a * G, ov + b * G), d = plan.sdAt(x, z, near); sd[b * n + a] = d; if (d > 0) any = true; } }
    if (!any) continue;
    const pos = [], uv = [], col = [], idx = [], id = new Int32Array(sd.length).fill(-1), C = CROP[kind], tone = 0.93 + 0.1 * r();
    const point = (a, b) => {
      const k = b * n + a; if (id[k] >= 0) return id[k];
      const u = ou + a * G, v = ov + b * G, [x, z] = plan.from(u, v), up = Math.max(0, Math.min(1, sd[k] / 3 + 0.35)), wave = 0.94 + 0.06 * Math.sin(u * 0.07 + v * 0.05);
      pos.push(x, groundY(x, z) + C.h * wave * (sd[k] > 0 ? up : Math.max(-1.6, 0.35 + sd[k] * 0.35)), z); uv.push(u / C.tm[0], v / C.tm[1]);
      const m = tone * wave * (0.7 + 0.3 * up); col.push(m, m, m); // darker along the edge, where you see the stalks
      return (id[k] = pos.length / 3 - 1);
    };
    for (let b = 0; b < nv; b++) { yield; for (let a = 0; a < nu; a++) {
      const k = b * n + a; if (Math.max(sd[k], sd[k + 1], sd[k + n], sd[k + n + 1]) <= 0) continue;
      const A = point(a, b), B = point(a + 1, b), D = point(a, b + 1), E = point(a + 1, b + 1); idx.push(A, D, B, B, D, E);
    } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    mats[kind] = mats[kind] || mat(0xffffff, { map: cropTex(kind), vertexColors: true, side: THREE.DoubleSide });
    const sheet = add(new THREE.Mesh(g, mats[kind])); sheet.name = kind === "rape" ? "rapeField" : "wheatField"; sheet.receiveShadow = true;
    // the plants you see from the road, along the field's edge
    if (kind !== "rape") continue;
    const per = 13 * Q().grass;
    for (let b = 0; b < nv; b++) { yield; for (let a = 0; a < nu; a++) {
      const k = b * n + a, hi = Math.max(sd[k], sd[k + 1], sd[k + n], sd[k + n + 1]), lo = Math.min(sd[k], sd[k + 1], sd[k + n], sd[k + n + 1]);
      if (hi <= 0 || lo > 11) continue;
      const [cx, cz] = plan.from(ou + (a + 0.5) * G, ov + (b + 0.5) * G); if (roadDist(cx, cz) > 38) continue;
      for (let q = r() + per; q >= 1; q--) {
        const [x, z] = plan.from(ou + (a + r()) * G, ov + (b + r()) * G), d = plan.sdAt(x, z, near); if (d < 0.2 || d > 11) continue;
        const A = Math.floor(x / GRASS_CELL), B = Math.floor(z / GRASS_CELL), key = A + "," + B; if (!plants.has(key)) plants.set(key, { x: (A + 0.5) * GRASS_CELL, z: (B + 0.5) * GRASS_CELL, far: far + GRASS_CELL * 0.75, on: null, meshes: [], t: [] });
        plants.get(key).t.push([x, groundY(x, z) - 0.06, z, 0.8 + r() * 0.3]);
      }
    } }
  }
  const geo = crossGeo(1.15, 1.35, 2), m = leafMat("rape", 0xffffff, { sway: 0.14, near: far });
  let made = 0;
  for (const c of plants.values()) {
    if (made++ % 20 === 0) yield;
    const g = new THREE.BufferGeometry(); Object.assign(g.attributes, geo.attributes); g.boundingSphere = new THREE.Sphere(new V3(c.x, c.t[0][1], c.z), GRASS_CELL * 0.75 + 12);
    const im = add(new THREE.InstancedMesh(g, m, c.t.length));
    c.t.forEach(([x, y, z, s], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, i * 2.4, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.frustumCulled = true; im.receiveShadow = true; im.visible = false; im.name = "grass"; c.meshes.push(im); c.t = null; life.grass.push(c);
  }
}

// a half-timbered wall on a canvas, 11 m wide: black oak beams in white plaster, small windows and a door
function timberTex() {
  const w = 1024, h = 320, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), r = ownRnd(77);
  g.fillStyle = "#f4efe2"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,105,80,${r() * 0.07})`; g.fillRect(r() * w, r() * h, 10 + r() * 40, 3 + r() * 9); }
  g.fillStyle = "#8d877e"; g.fillRect(0, h - 26, w, 26);
  g.fillStyle = "#3a2c24";
  for (const y of [0, h * 0.46, h - 42]) g.fillRect(0, y, w, 17);
  for (let k = 0; k < 9; k++) g.fillRect(k * w / 8 - 8, 0, 16, h - 26);
  g.lineWidth = 13; g.strokeStyle = "#3a2c24"; for (const [a, b] of [[0, 1], [8, 7]]) { g.beginPath(); g.moveTo(a * w / 8, h - 36); g.lineTo(b * w / 8, h * 0.5); g.stroke(); }
  for (const k of [1, 3, 6]) {
    const x = k * w / 8 + 22; g.fillStyle = "#3f6b52"; g.fillRect(x, 34, 84, 100); g.fillStyle = "#27323c"; g.fillRect(x + 8, 42, 68, 84);
    g.fillStyle = "#f4efe2"; g.fillRect(x + 39, 42, 5, 84); g.fillRect(x + 8, 68, 68, 4); g.fillRect(x + 8, 96, 68, 4);
  }
  g.fillStyle = "#3f6b52"; g.fillRect(4.5 * w / 8 - 44, 70, 88, h - 96); g.fillStyle = "#335743"; for (let x = 0; x < 88; x += 15) g.fillRect(4.5 * w / 8 - 44 + x, 70, 3, h - 96);
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
// a gabled roof: w the width over the eaves, up how high, len along x
function gableRoof(w, up, len, y) {
  const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0.3, up); sh.lineTo(-0.3, up); sh.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, y, -len / 2); g.rotateY(Math.PI / 2); return g;
}
// a gable with steps (trappgavel) at x, across z: w wide at y, n steps up to `up` metres above it, d thick
function stepGable(x, y, w, up, n, d) {
  const l = []; for (let k = 0; k < n; k++) { const b = new THREE.BoxGeometry(d, up / n + 0.05, w * (1 - k / n * 0.86)); b.translate(x, y + (k + 0.5) * up / n, 0); l.push(b); } return l;
}

// What is built in the open land. country: castle [x, z, turn], church [x, z, turn], farms [[lap fraction, side], …] (four
// wings round a yard), cots (small thatched cottages), avenue [[from, to], …] (pollard willows), orchard [[from, to, side], …], ship [lap
// fraction, side] (the stone ship). Returns the trees it wants: [x, z, kind, size, turn].
function placeCountry({ clear, keep, sm, crowdAt, wet }, add) {
  const C = T.country, trees = [], r = ownRnd(300 + T.seed), wings = [], cots = [];
  const low = (x, z, rot, hx, hz) => { let y = 1e9; const c = Math.cos(rot), s = Math.sin(rot); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) y = Math.min(y, groundY(x + a * hx * c + b * hz * s, z - a * hx * s + b * hz * c)); return y; };
  const solid = (x, z, rot, hx, hz, h = 1.9) => { obstacles.push({ x, z, r: Math.hypot(hx, hz), kind: "house", hx, hz, rot }); };
  const mesh = (g, geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const white = () => mat(0xf3f0e8, { tex: "asphalt", tm: 3, tn: 0.6 }), pane = () => mat(0x1f2a33, { roughness: 0.2 }), tile = () => mat(0xa2492f, { tex: "tiles", round: true });

  { // the castle: a tall plain house of grey sandstone with stepped gables, small deep windows and a steep tiled roof
    const [x, z, rot] = C.castle, y = low(x, z, rot, 16, 8), g = new THREE.Group(), stone = mat(0xb9ab94, { tex: "rock", tm: 3.2, round: true });
    mesh(g, mergeGeo([box(30, 21, 12.5, 0, 9.5, 0), ...stepGable(-14.6, 20, 12.5, 9, 6, 1.1), ...stepGable(14.6, 20, 12.5, 9, 6, 1.1), box(33, 2.4, 15.5, 0, 0, 0)]), stone);
    mesh(g, gableRoof(12.7, 7.6, 28.4, 20), tile());
    const holes = [box(2, 3.4, 0.4, -4, 2.9, 6.2)];
    for (const k of [-1, 1]) for (let f = 0; f < 4; f++) for (let i = 0; i < 6; i++) if ((i * 5 + f * 3 + k) % 4) holes.push(box(f === 2 ? 1.1 : 0.7, f === 2 ? 1.9 : 1.1, 0.4, -12 + i * 4.8 + (f % 2) * 0.8, 5 + f * 4.4, k * 6.15));
    for (const k of [-1, 1]) for (let f = 1; f < 5; f++) holes.push(box(0.4, 1.2, 0.8, k * 15.05, 3 + f * 4.4, 0));
    mesh(g, mergeGeo(holes), pane());
    g.position.set(x, y, z); g.rotation.y = rot; g.name = "castle"; add(g);
    solid(x, z, rot, 16.6, 7.9); keep.push({ x, z, r: 34 });
    { const f = add(new THREE.Group()), p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 12, 10), mat(0xf4f4f0)); p.position.y = 6; p.castShadow = true; f.add(p); const fx = x + Math.sin(rot) * 20, fz = z + Math.cos(rot) * 20; addFlag(f, 0, 11.6, 0, 3.2, 2, 0); f.position.set(fx, groundY(fx, fz), fz); obstacles.push({ x: fx, z: fz, r: 0.15, kind: "post" }); }
  }
  { // the church: whitewashed, its broad tower with stepped gables, the nave under red tiles and a round apse
    const [x, z, rot] = C.church, y = low(x, z, rot, 17, 6), g = new THREE.Group();
    mesh(g, mergeGeo([box(8.5, 19, 9.5, -12, 8.5, 0), ...stepGable(-15.7, 18, 9.5, 6, 5, 1), ...stepGable(-8.3, 18, 9.5, 6, 5, 1), box(18, 8.5, 9, 1, 3.2, 0), box(5, 6, 5.5, 2, 2, 6.5), box(7, 7, 6.6, 13, 2.4, 0)]), white());
    const apse = new THREE.CylinderGeometry(3.1, 3.1, 7, 20); apse.translate(16.5, 2.3, 0); mesh(g, apse, white());
    const cone = new THREE.ConeGeometry(3.5, 2.8, 20); cone.translate(16.5, 7.2, 0);
    const porch = gableRoof(6.2, 2.6, 5.6, 5); porch.rotateY(Math.PI / 2); porch.translate(2, 0, 7);
    mesh(g, mergeGeo([gableRoof(10, 5.6, 18.2, 7.4).translate(1, 0, 0), gableRoof(7.4, 4, 7, 5.9).translate(13, 0, 0), gableRoof(9.6, 5, 6.6, 18).translate(-12, 0, 0), porch, cone]), tile());
    const holes = []; const arch = (ax, ay, az, w, h, turn) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.absarc(0, h, w / 2, 0, Math.PI, false); const q = new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }); q.rotateY(turn); q.translate(ax, ay, az); holes.push(q); };
    for (const k of [-1, 1]) { for (const q of [-4, 6.5]) arch(q, 2.6, k * 4.45, 1.1, 2.4, k > 0 ? 0 : Math.PI); for (const q of [-13.6, -10.4]) arch(q, 13, k * 4.7, 1.2, 2, k > 0 ? 0 : Math.PI); }
    arch(2, 0.4, 9.2, 1.7, 2.2, 0); arch(-16.2, 0.4, 0, 1.6, 2.4, -Math.PI / 2); arch(-16.2, 13, 0, 1.2, 2, -Math.PI / 2);
    mesh(g, mergeGeo(holes), pane());
    const cross = mesh(g, mergeGeo([box(0.12, 2.4, 0.12, -8.3, 25, 0), box(0.12, 0.12, 1.2, -8.3, 25.4, 0)]), mat(0xc8a43a, { roughness: 0.4 })); cross.castShadow = false;
    g.position.set(x, y, z); g.rotation.y = rot; g.name = "church"; add(g);
    solid(x + Math.cos(rot) * 1.5, z - Math.sin(rot) * 1.5, rot, 18, 5); solid(x + 2 * Math.cos(rot) + 6.5 * Math.sin(rot), z - 2 * Math.sin(rot) + 6.5 * Math.cos(rot), rot, 2.5, 2.75); keep.push({ x, z, r: 30 }); // (the second one: its porch)
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.2, tx = x + Math.cos(a) * 26, tz = z + Math.sin(a) * 26; trees.push([tx, tz, "beech", 0.95 + r() * 0.2, r() * 6]); }
  }
  // the farms, their yard open to the road, and the cottages by the road
  const wing = (list, x, z, rot, hx) => { list.push([x, low(x, z, rot, hx, 3.4), z, rot]); solid(x, z, rot, hx + 0.1, 3.5); };
  let stork = null;
  for (const [u, side] of C.farms) {
    const s = S[Math.round(u * M)], o = (W / 2 + 46) * side, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(-s.nx * side, -s.nz * side); // +z of the farm looks at the road
    if (!clear(x, z, 22)) continue;
    const c = Math.cos(rot), q = Math.sin(rot), at = (a, b) => [x + a * c + b * q, z - a * q + b * c];
    wing(wings, ...at(0, -13), rot, 11); wing(wings, ...at(-14.6, 1), rot + Math.PI / 2, 11); wing(wings, ...at(14.6, 1), rot - Math.PI / 2, 11);
    stork = stork || wings[wings.length - 3];
    trees.push([...at(5, 1), "beech", 1.05, 1], [...at(-24, -20), "beech", 1.1, 2], [...at(24, -21), "beech", 1.2, 3], [...at(3, -24), "beech", 1, 4]);
    keep.push({ x, z, r: 29 }, ...[[-24, -20], [24, -21]].map(([a, b]) => { const [tx, tz] = at(a, b); return { x: tx, z: tz, r: 3 }; })); // (the two trees that stand further out)
    { // its lane, out to the road (js/village.js)
      const j = nearest(...at(0, 40), Math.round(u * M), sm(20)); if ([-1, 0, 1].some((k) => wet[j + k * sm(4)]) || crowdAt(j, side)) continue;
      let b = 30; while (b < 44 && roadDist(...at(0, b)) > W / 2 + 6) b += 0.5;
      life.farms.push({ x, z, rot, i: j, b }); for (let k = 28; k <= b; k += 4) keep.push({ x: at(0, k)[0], z: at(0, k)[1], r: 4 });
    }
  }
  for (const [u, side] of C.cots) {
    const s = S[Math.round(u * M)], o = (W / 2 + 15) * side, x = s.x + s.nx * o, z = s.z + s.nz * o, rot = Math.atan2(-s.nx * side, -s.nz * side);
    if (!clear(x, z, 8)) continue;
    wing(cots, x, z, rot, 5.5); keep.push({ x, z, r: 9 });
    trees.push([x + s.tx * 10, z + s.tz * 10, "apple", 1.1, r() * 6]);
  }
  placeLanes(life.farms, add);
  const wall = mat(0xffffff, { map: timberTex() }), foot = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true }), thatch = mat(0x9c8560, { tex: "straw", tm: 1.6, tn: 1.6, round: true });
  for (const [list, w] of [[wings, 22], [cots, 11]]) {
    const g = new THREE.BoxGeometry(w, 3.3, 7), uv = g.attributes.uv; for (let i = 0; i < 24; i++) { const f = i >> 2; uv.setX(i, uv.getX(i) * (f < 2 ? 0.5 : w / 11)); } g.translate(0, 1.85, 0);
    if (!list.length) continue;
    crowdOf(add, g, wall, list).name = w > 12 ? "farm" : "thatchedCottage";
    crowdOf(add, box(w + 0.3, 2.4, 7.3, 0, -0.95, 0), foot, list);
    // the thatch: thick at the eaves, and a row of oak pegs over the ridge
    crowdOf(add, mergeGeo([gableRoof(9, 4.4, w + 0.9, 3.1), box(w + 0.9, 0.5, 8.7, 0, 3.25, 0)]), thatch, list);
    crowdOf(add, mergeGeo([box(w + 0.7, 0.35, 1.3, 0, 7.5, 0), ...Array.from({ length: Math.floor(w / 1.4) }, (_, i) => box(0.14, 0.14, 2.2, -w / 2 + 0.9 + i * 1.4, 7.7, 0))]), mat(0x6e5b44, { tex: "wood" }), list);
    crowdOf(add, box(0.9, 2, 0.9, w * 0.22, 8, 0), mat(0xf0ece2, { tex: "asphalt", tm: 3 }), list);
  }
  if (stork) { // storks nest on the first farm's roof, as they do again in Skåne
    const [x, y, z, rot] = stork, g = new THREE.Group(), nest = new THREE.CylinderGeometry(1, 0.7, 0.7, 14);
    nest.translate(0, 8, 0); mesh(g, nest, mat(0x6a5236, { tex: "straw", tm: 0.8, tn: 2, round: true }));
    const feather = [], black = [], red = [];
    for (const [k, a, sit] of [[-0.35, 0.4, 0], [0.4, -0.7, 0.42]]) {
      const put = (list, q) => { q.rotateY(a); q.translate(k, 8.35 - sit, 0); list.push(q); };
      put(feather, ball(0.2, 0.19, 0.38, 0, 0.75, 0)); const neck = limb(0.07, 0.05, 0.5, 0, 0, 0); neck.rotateX(0.35); neck.translate(0, 0.85, 0.28); put(feather, neck); put(feather, ball(0.085, 0.085, 0.12, 0, 1.38, 0.48));
      put(black, ball(0.16, 0.12, 0.26, 0, 0.74, -0.24)); const beak = new THREE.ConeGeometry(0.035, 0.42, 6); beak.rotateX(1.75); beak.translate(0, 1.34, 0.76); put(red, beak);
      for (const q of [-0.07, 0.07]) put(red, box(0.03, 0.66, 0.03, q, 0.3, 0));
    }
    mesh(g, mergeGeo(feather), mat(0xf8f7f2)); mesh(g, mergeGeo(black), mat(0x1b1b1e)); mesh(g, mergeGeo(red), mat(0xd8482a));
    g.position.set(x - Math.cos(rot) * 7, y, z + Math.sin(rot) * 7); g.rotation.y = rot; g.name = "storks"; add(g);
  }
  // avenues: pollard willows at both sides of the road
  for (const [a, b] of C.avenue) for (let i = Math.round(a * M); i <= Math.round(b * M); i += sm(14)) for (const k of [-1, 1]) {
    const s = S[i], o = (W / 2 + 6.5) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
    if (clear(x, z, 1)) { trees.push([x, z, "willow", 0.9 + r() * 0.25, r() * 6]); keep.push({ x, z, r: 2 }); }
  }
  // orchards: rows of low apple trees
  for (const [a, b, side] of C.orchard) for (let i = Math.round(a * M); i <= Math.round(b * M); i += sm(8.5)) for (const k of [-1, 1]) {
    if (side && k !== side) continue;
    for (let q = 0; q < 8; q++) {
      const s = S[i], o = (W / 2 + 12 + q * 7) * k, x = s.x + s.nx * o, z = s.z + s.nz * o;
      if (roadDist(x, z) < W / 2 + 11 || !clear(x, z, 1)) continue;
      trees.push([x, z, "apple", 0.85 + r() * 0.3, r() * 6]); keep.push({ x, z, r: 4 });
    }
  }
  { // the ship: 59 standing stones in the shape of a ship, 67 m long, the tallest at stem and stern
    const s = S[Math.round(C.ship[0] * M)], k = C.ship[1], o = (W / 2 + 38) * k, x = s.x + s.nx * o, z = s.z + s.nz * o, list = [], q = r;
    const put = (a, b, h) => { const px = x + s.tx * a + s.nx * b, pz = z + s.tz * a + s.nz * b; list.push([px, pz, h, q() * 6]); obstacles.push({ x: px, z: pz, r: 0.75, kind: "rock" }); };
    for (let i = 0; i < 28; i++) for (const e of [-1, 1]) { const u = (i + 0.5) / 28 * 2 - 1; put(u * 31.5, e * 9.5 * (1 - Math.abs(u) ** 2.2), 1.5 + 0.9 * Math.abs(u) + q() * 0.4); }
    put(33.5, 0, 3.4); put(-33.5, 0, 3.1); put(-27, 0, 1.7);
    const im = add(new THREE.InstancedMesh(boulderGeo(4, 21, 0.3), mat(0x9d958a, { tex: "rock", tm: 2, tn: 1.4, round: true }), list.length));
    list.forEach(([px, pz, h, a], i) => { dummy.position.set(px, groundY(px, pz) + h * 0.36, pz); dummy.rotation.set((i % 5 - 2) * 0.03, a, (i % 4 - 1.5) * 0.04); dummy.scale.set(0.62, h * 0.66, 0.5); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = im.receiveShadow = true; im.name = "stoneShip";
    for (const a of [-24, 0, 24]) keep.push({ x: x + s.tx * a, z: z + s.tz * a, r: 24 });
  }
  return trees;
}
// @license-end
