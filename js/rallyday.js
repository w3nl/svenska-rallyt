// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: rally day. Beside the start and the finish the service teams stand ready, called from buildWorld():
// tents with a rally car on stands, a breakdown lorry and a van that were each built out of one of our own cars, a
// round-nosed trailer with its hatch open, and officials in vests; and more people in the pens there (placeOnlookers()).
// These cars only stand there: nobody can pick one. It never uses rnd(), and no obstacle depends on a setting.
//
// A yard is one solid box (`rail`) with red and white tape round it, so no car reaches who is in it. Its own +x lies
// along the road and +z towards it; p is metres towards the road and a along it, as in feud.js.

const RALLY_YARDS = { // half as long as A, from `back` to `front`; what stands in it: [thing, a (by the way you drive), p]
  service: [
    { a: 14, front: 2, back: -6, what: [["tent", -10.6, -2], ["bay", -5.6, -2], ["van", 3.4, -3.2], ["wheels", 0.4, 0.2], ["wheels", 1.7, 0.3], ["bench", 4.4, 0.2], ["board", 8.4, 0.9], ["power", 9.8, -3.2], ["cans", 11.4, -2.6]], men: [[-7.9, 0.9, 0], [-3.1, 0.6, 1], [2.9, 0.4, 0], [6.4, 0.5, 1], [10.6, 0.2, 0]] },
    { a: 7.8, front: 2, back: -6, what: [["bay", -5, -2], ["van", 3.2, -3.2], ["wheels", -1.5, 0.2], ["bench", 1.4, 0.2], ["board", 5.6, 0.9]], men: [[-2.6, 0.9, 1], [3.4, 0.5, 0]] },
    { a: 5, front: 2, back: -6, what: [["bay", -2.2, -2], ["wheels", 1.6, 0.2], ["board", 3.4, 0.9], ["power", 2.6, -3.4]], men: [[0.6, 0.8, 1], [3, -1, 0]] }
  ],
  rescue: [
    { a: 14, front: 2, back: -5, what: [["lorry", -7.7, -2.4], ["trailer", 2.6, -2.5], ["tow", 9.7, -2.5], ["clock", -1.6, 0.5], ["board", 12.6, 0.9]], men: [[-9.4, 0.7, 1], [-2.1, -0.9, 0], [0.9, 0.3, 1], [4.2, 0.2, 0], [7.4, 0.4, 1]] },
    { a: 8.4, front: 2, back: -5, what: [["lorry", -2.8, -2.4], ["clock", 4.4, 0.4], ["board", 6.6, 0.9], ["cans", 5, -3]], men: [[-1, 0.7, 1], [4, -1, 0]] },
    { a: 5, front: 2, back: -5, what: [["trailer", 0, -2.5], ["board", 3.9, 0.9]], men: [[-2.4, 0.4, 0], [1, 0.3, 1]] }
  ]
};
const RALLY_LORRY = "Duvhök", RALLY_VAN = "Björn"; // what the two were built from
const RALLY_MORE = 13; // people more on each side of the start and the finish
const RALLY_CREW = ["male_05", "female_09", "male_17", "male_10", "female_04"];
const RALLY_VEST = [0xf3e21c, 0xf5761a], ALU = 0xb9c0c6;
const rallyGeo = {}; // the lorry and the van in full, kept for every level (half a car each)

// everything of a shape in front of z = cut, closed there with a wall in the colour col: a car sawn through behind its doors
function sawn(geo, cut, col) {
  const g = geo.index ? geo.toNonIndexed() : geo, A = ["position", "normal", "color"].map((n) => g.attributes[n].array), out = [[], [], []], wall = [], P = A[0], c = new THREE.Color(col);
  const put = (v) => { for (let n = 0; n < 3; n++) out[n].push(v[n * 3], v[n * 3 + 1], v[n * 3 + 2]); }, at = (i) => { const v = []; for (const a of A) v.push(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]); return v; };
  for (let i = 0; i < P.length / 3; i += 3) {
    const t = [at(i), at(i + 1), at(i + 2)], keep = t.map((v) => v[2] >= cut); if (!keep[0] && !keep[1] && !keep[2]) continue;
    if (keep[0] && keep[1] && keep[2]) { t.forEach(put); continue; }
    const poly = [], edge = []; for (let k = 0; k < 3; k++) { const v = t[k], w = t[(k + 1) % 3]; if (keep[k]) poly.push(v); if (keep[k] !== keep[(k + 1) % 3]) { const f = (cut - v[2]) / (w[2] - v[2]), m = v.map((q, n) => q + (w[n] - q) * f); poly.push(m); edge.push(m); } }
    for (let k = 1; k < poly.length - 1; k++) { put(poly[0]); put(poly[k]); put(poly[k + 1]); }
    if (edge.length === 2) wall.push(edge);
  }
  for (const [v, w] of wall) for (const q of v[0] * (w[1] - 0.8) - w[0] * (v[1] - 0.8) > 0 ? [w, v, [0, 0.8, cut]] : [v, w, [0, 0.8, cut]]) { out[0].push(q[0], q[1], cut); out[1].push(0, 0, -1); out[2].push(c.r, c.g, c.b); }
  const o = new THREE.BufferGeometry(); ["position", "normal", "color"].forEach((n, k) => o.setAttribute(n, new THREE.Float32BufferAttribute(out[k], 3)));
  o.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(out[0].length / 3 * 2), 2)); return o;
}
// two coloured shapes as one
function joined(a, b) {
  const o = new THREE.BufferGeometry(); for (const [n, k] of [["position", 3], ["normal", 3], ["color", 3], ["uv", 2]]) { const A = a.attributes[n].array, B = b.attributes[n].array, C0 = new Float32Array(A.length + B.length); C0.set(A); C0.set(B, A.length); o.setAttribute(n, new THREE.Float32BufferAttribute(C0, k)); }
  a.dispose(); b.dispose(); return o;
}
const rallyCar = (name) => CARS.find((d) => d.name === name), rallyPut = (l) => ({ put: (g, c) => l.push([g, c]), box: (w, h, d, x, y, z, c) => l.push([new THREE.BoxGeometry(w, h, d).translate(x, y, z), c]) });
// a wheel at each side
function rallyWheels(l, wid, z, R = 0.32, rim = 0xaeb2b6) {
  for (const k of [-1, 1]) { const x = k * (wid / 2 - 0.12); l.push([tyreGeo(R, 0.22).translate(x, R, z), 0x1b1b1e], [new THREE.CylinderGeometry(R * 0.64, R * 0.64, 0.18, 16).rotateZ(Math.PI / 2).translate(x + k * 0.03, R, z), rim], [new THREE.CylinderGeometry(R * 0.2, R * 0.2, 0.22, 8).rotateZ(Math.PI / 2).translate(x + k * 0.03, R, z), 0x2a2b2e]); }
}
// where the front doors end, a little behind the first windows' post
const rallyCut = (d) => (d.shape.door ? d.shape.door[1] : d.shape.posts && d.shape.posts.length ? d.shape.posts[0][0] : -0.35) - 0.12;
// the breakdown lorry: the front half of a big saloon with a long low bed of chequer plate behind it, two axles and ramps
function lorryBed(cut) {
  const l = [], { put, box } = rallyPut(l), back = cut - 5.3, mid = (cut + back) / 2, L = cut - back, dark = 0x1a1b1e, ax = [back + 1.05, back + 1.85];
  for (const x of [-0.42, 0.42]) box(0.1, 0.16, L + 0.5, x, 0.42, mid + 0.2, dark);
  box(1.98, 0.07, L, 0, 0.55, mid, ALU); for (const k of [-1, 1]) { box(0.05, 0.2, L, k * 1, 0.5, mid, 0xa4abb1); box(0.4, 0.035, L - 0.2, k * 0.62, 0.605, mid, 0xcdd3d8); }
  box(1.98, 0.34, 0.06, 0, 0.75, cut - 0.05, ALU);
  for (const z of ax) rallyWheels(l, 2.06, z, 0.31, 0xc9cdd1);
  for (const k of [-1, 1]) { // the mudguards of plate over both wheels, the marker lamps, and the ramps that stick out behind
    box(0.3, 0.04, 1.3, k * 1.03, 0.72, (ax[0] + ax[1]) / 2, ALU); for (const e of [-1, 1]) put(new THREE.BoxGeometry(0.3, 0.04, 0.42).rotateX(e * 0.75).translate(k * 1.03, 0.585, (ax[0] + ax[1]) / 2 + e * 0.79), ALU);
    for (const z of [cut - 0.7, mid + 0.4]) box(0.03, 0.06, 0.12, k * 1.03, 0.48, z, 0xf39a1c);
    put(new THREE.BoxGeometry(0.42, 0.05, 1.3).rotateX(-0.12).translate(k * 0.62, 0.5, back - 0.6), 0x9aa1a7); box(0.3, 0.12, 0.05, k * 0.78, 0.42, back - 0.03, 0xb01818);
  }
  box(0.52, 0.11, 0.02, 0, 0.4, back - 0.04, 0xf2f2ee);
  put(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12).rotateZ(Math.PI / 2).translate(0, 0.72, cut - 0.32), 0xc8342b); // the winch
  return l;
}
function lorryRoof(d, cut) { // a bar of amber lamps on the roof
  const l = [], { put, box } = rallyPut(l), y = Math.max(...d.shape.cab.map((q) => q[1])) + 0.04; box(1.05, 0.05, 0.22, 0, y + 0.03, cut + 0.45, 0x1a1b1e); box(0.86, 0.26, 0.02, 0, y - 0.27, cut - 0.01, 0x24323f); for (const k of [-1, 1]) put(roundBox(0.38, 0.1, 0.2, 0.04).translate(k * 0.32, y + 0.1, cut + 0.45), 0xf08a1c); return l;
}
// the van: the front half of a saloon with a tall white box that reaches out over the cab
function vanBox(d, cut) {
  const l = [], { put, box } = rallyPut(l), top = Math.max(...d.shape.cab.map((q) => q[1])), back = cut - 3.75, H = 2.75, wide = 2.04, nose = cut + 1.15, white = 0xf4f4f0;
  put(panelGeo([[nose, top + 0.32], [nose - 0.16, top + 0.62], [nose - 0.62, H - 0.24], [cut - 0.35, H - 0.02], [back, H], [back, 0.46], [cut - 0.02, 0.46], [cut - 0.02, top + 0.1], [cut + 0.3, top + 0.1]], wide, 0.06, 2, (x, y, z) => [x * (z > cut ? 1 - 0.12 * Math.min(1, (z - cut) / 1.15) : 1), y, z], 9), white);
  for (const k of [-1, 1]) { box(0.02, 0.24, cut - back - 0.1, k * (wide / 2 + 0.062), 0.98, (cut + back) / 2, 0x1f58b0); box(0.07, 0.07, 0.06, k * 0.94, H - 0.12, back - 0.06, 0xb01818); box(0.13, 0.32, 0.05, k * 0.94, 0.78, back - 0.07, 0xb01818); box(0.03, H - 0.75, 0.03, k * 0.02, 1.55, back - 0.07, 0xb7bcc0); }
  box(0.52, 0.11, 0.02, 0, 0.62, back - 0.08, 0xf2f2ee); box(1.96, 0.14, 0.1, 0, 0.4, back - 0.02, 0x232428);
  for (const z of [back + 0.75, back + 1.5]) { rallyWheels(l, 2.02, z, 0.32, 0xc9cdd1); for (const k of [-1, 1]) put(new THREE.TorusGeometry(0.4, 0.045, 6, 18, Math.PI).rotateY(Math.PI / 2).translate(k * 1.05, 0.34, z), 0x232428); }
  return l;
}
// the trailer: black, with a round nose like a drop, a hatch open over a counter towards the road (+x) and two axles
function trailerShape() {
  const l = [], { put, box } = rallyPut(l), n = 0x17181b, wide = 2.1, o = 0xe5642a;
  put(panelGeo([[2.5, 0.75], [2.52, 1.2], [2.36, 1.75], [2, 2.2], [1.45, 2.5], [0.7, 2.62], [-1.6, 2.62], [-2.2, 2.48], [-2.48, 2.1], [-2.52, 0.5], [2.2, 0.5]], wide, 0.09, 3, (x, y, z) => [x * (1 - 0.3 * Math.max(0, (z - 1.1) / 1.4) ** 2), y, z], 9), n);
  for (const k of [-1, 1]) for (const z of [-0.45, 0.32]) put(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 18, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).translate(k * (wide / 2 + 0.07), 0.36, z), 0x0b0b0d);
  for (const z of [-0.45, 0.32]) rallyWheels(l, wide + 0.12, z, 0.31, 0xc9cdd1);
  const X = wide / 2 + 0.1; box(0.02, 1.02, 2.5, X, 1.62, -0.75, 0x3a2c22); box(0.03, 0.2, 2.3, X + 0.01, 1.98, -0.75, 0xffd9a0); box(0.36, 0.05, 2.5, X + 0.16, 1.1, -0.75, 0xb98d5a); // the lit inside, the counter
  for (const [z, c] of [[-1.6, 0xd8322b], [-1.35, 0xf2f2ee], [-0.5, 0x2f6a4a], [0.1, 0xf2c23c]]) put(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 10).translate(X + 0.16, 1.22, z), c);
  put(new THREE.BoxGeometry(1.05, 0.05, 2.5).rotateZ(0.16).translate(X + 0.5, 2.28, -0.75), n); for (const z of [-1.96, 0.46]) put(new THREE.CylinderGeometry(0.018, 0.018, 0.95, 6).rotateZ(-0.95).translate(X + 0.38, 1.98, z), ALU); // the hatch on its struts
  box(0.02, 0.05, 4.2, X - 0.03, 0.72, -0.35, o); box(0.02, 0.05, 4.2, -X + 0.03, 0.72, -0.35, o);
  for (const k of [-1, 1]) { put(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 8).rotateX(Math.PI / 2).rotateY(k * -0.34).translate(k * 0.2, 0.45, 2.75), ALU); box(0.14, 0.3, 0.04, k * 0.82, 0.8, -2.62, 0xb01818); }
  put(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 10).translate(0, 0.4, 2.9), ALU); put(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12).rotateZ(Math.PI / 2).translate(0, 0.1, 2.9), 0x1b1b1e); box(0.52, 0.11, 0.02, 0, 0.66, -2.63, 0xf2f2ee);
  return l;
}
// a tent of 4.4 × 5 m on legs, open towards the road (+z), a side wall of cloth at the back
function tentShape(c, d) {
  const l = [], { put, box } = rallyPut(l), hx = 2.2, hz = 2.5, up = 2.45;
  for (const x of [-hx, hx]) for (const z of [-hz, hz]) { box(0.06, up, 0.06, x, up / 2, z, ALU); box(0.3, 0.12, 0.3, x, 0.06, z, 0x33363a); }
  const tip = [0, up + 1.05, 0], q = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz]].map(([x, z]) => [x * 1.03, up, z * 1.03]);
  q.forEach((v, k) => { const w = q[(k + 1) % 4], g = new THREE.BufferGeometry(), m = [(v[0] + w[0]) / 2 * 0.52, up + 0.44, (v[2] + w[2]) / 2 * 0.52], pos = [v, w, m, w, tip, m, tip, v, m].flat(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(18), 2)); g.computeVertexNormals(); put(g, k % 2 ? d : c); });
  for (const e of [-1, 1]) { box(hx * 2.06, 0.3, 0.03, 0, up - 0.12, e * hz * 1.03, c); box(0.03, 0.3, hz * 2.06, e * hx * 1.03, up - 0.12, 0, d); }
  box(hx * 2, up - 0.35, 0.03, 0, (up - 0.35) / 2 + 0.05, -hz, 0xe9ecee); return l;
}
const RALLY_SMALL = {
  wheels(l) { for (let k = 0; k < 4; k++) l.push([tyreGeo(0.32, 0.22).rotateZ(Math.PI / 2).translate(0.02 * (k % 2), 0.12 + k * 0.23, 0), 0x1b1b1e]); l.push([new THREE.CylinderGeometry(0.2, 0.2, 0.2, 14).translate(0, 0.83, 0), 0xc9cdd1]); },
  bench(l) { const { box, put } = rallyPut(l); box(1.8, 0.05, 0.62, 0, 0.8, 0, 0xb98d5a); for (const x of [-0.82, 0.82]) for (const z of [-0.25, 0.25]) box(0.05, 0.8, 0.05, x, 0.4, z, ALU); box(0.6, 0.24, 0.3, -0.5, 0.95, 0, 0xc8241c); box(0.62, 0.03, 0.05, -0.5, 1.1, 0, 0x2a2b2e); put(new THREE.CylinderGeometry(0.06, 0.07, 0.3, 12).translate(0.2, 0.98, 0.05), 0x2f6a4a); for (const x of [0.42, 0.58, 0.72]) put(new THREE.CylinderGeometry(0.04, 0.03, 0.09, 10).translate(x, 0.87, 0.1), 0xf4f4f0); box(0.9, 0.5, 0.5, 0.1, 0.27, 0, 0x28508a); },
  power(l) { const { box, put } = rallyPut(l); box(0.95, 0.5, 0.6, 0, 0.42, 0, 0xc8241c); box(0.75, 0.2, 0.62, 0, 0.42, 0, 0x2a2b2e); for (const x of [-0.5, 0.5]) box(0.04, 0.8, 0.66, x, 0.42, 0, 0x2a2b2e); put(new THREE.CylinderGeometry(0.04, 0.05, 3.6, 10).translate(0.8, 1.8, 0), ALU); box(0.9, 0.32, 0.1, 0.8, 3.6, 0.05, 0x2a2b2e); for (const x of [-0.24, 0.24]) box(0.36, 0.24, 0.03, 0.8 + x, 3.6, 0.11, 0xfff6d8); },
  cans(l) { const { box } = rallyPut(l); for (const [x, z, c] of [[0, 0, 0xc8241c], [0.24, 0.02, 0xc8241c], [0.5, -0.03, 0x3a5a3a]]) { box(0.17, 0.42, 0.34, x, 0.22, z, c); box(0.05, 0.05, 0.2, x, 0.46, z, c); } box(0.5, 0.36, 0.36, 0.1, 0.18, -0.6, 0x2f6aa8); },
  clock(l) { const { box, put } = rallyPut(l); box(1.5, 0.05, 0.65, 0, 0.78, 0, 0xf4f4f0); box(1.46, 0.5, 0.02, 0, 0.53, 0.32, 0x1f58b0); for (const x of [-0.68, 0.68]) for (const z of [-0.26, 0.26]) box(0.05, 0.78, 0.05, x, 0.39, z, ALU); box(0.5, 0.26, 0.12, 0.3, 0.95, 0.12, 0x17181b); box(0.42, 0.16, 0.01, 0.3, 0.95, 0.186, 0xff5a2a); put(new THREE.CylinderGeometry(0.04, 0.03, 0.09, 10).translate(-0.35, 0.85, 0.05), 0xc8241c); }
};
// the sign (a picture of its own: plain words, the same in every language) and the drawing on the trailer's side
function rallySign(kind) {
  if (rallyGeo["sign" + kind]) return rallyGeo["sign" + kind];
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 512; c.height = kind === "trailer" ? 256 : 128;
  g.textAlign = "center"; g.textBaseline = "middle";
  if (kind === "trailer") { // a car in orange lines on black
    const P = rallyCar(RALLY_LORRY).shape, X = (z) => 256 - z * 88, Y = (y) => 214 - y * 92; g.strokeStyle = "#e5642a"; g.lineWidth = 5; g.lineJoin = "round";
    for (const q of [P.body, P.cab]) { g.beginPath(); q.forEach(([z, y], i) => (i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y)))); g.stroke(); }
    for (const z of [P.wf, P.wr]) for (const r of [30, 18]) { g.beginPath(); g.arc(X(z), Y(0.34), r, 0, Math.PI * 2); g.stroke(); }
  } else if (kind === "van") { g.fillStyle = "#1f58b0"; g.font = "italic 800 92px Rubik, Arial, sans-serif"; g.fillText("SERVICE", 256, 68, 480); }
  else { g.fillStyle = kind === "MÅL" ? "#fecc02" : "#006aa7"; g.fillRect(0, 0, 512, 128); g.fillStyle = kind === "MÅL" ? "#004b87" : "#ffffff"; g.font = "800 84px Rubik, Arial, sans-serif"; g.fillText(kind, 256, 70, 470); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return (rallyGeo["sign" + kind] = t);
}

// room for a yard near road sample i0: past the crowd's pen beside the road, or behind it, the nearest first
function rallyRoom(w, i0, dir, side0, size) {
  const { clear, keep, sm, inPen, wet, corr, dam, pen } = w, { a: A, front: P, back: B } = size, mid = (P + B) / 2, half = (P - B) / 2;
  for (const back of [false, true]) for (let m = 0; m < (back ? 150 : 60); m += 4) for (const e of m && back ? [dir, -dir] : [dir]) for (const side of [side0, -side0]) {
    const i = i0 + e * sm(m); if (T.stage && (i < 2 || i > M - 3)) continue;
    const j = (i + M) % M, s = S[j]; let behind = false, bad = false;
    for (let q = -A - 4; q <= A + 4; q += 3) { const n = T.stage ? Math.max(0, Math.min(M - 1, j + Math.round(q / w.step))) : (j + Math.round(q / w.step) + M) % M; if (wet[n] || corr[n] || cityK[n] || iceK[n] || dam[n] || tunnelK[n]) bad = true; if (inPen(n, side)) behind = true; }
    if (bad || behind !== back) continue;
    const off = W / 2 + (behind ? pen + 1.2 : T.banks ? 8.6 : 5.4) + P, x = s.x + s.nx * off * side, z = s.z + s.nz * off * side, road = Math.atan2(-s.nx * side, -s.nz * side), c = Math.cos(road), q = Math.sin(road), to = (p, a) => [x + p * q + a * c, z + p * c - a * q];
    const far = behind ? pen + 0.7 : T.banks ? 7.8 : 4.6; let lo = 1e9, hi = -1e9;
    for (let a = -A; a <= A + 0.01 && !bad; a += A / 4) for (const p of [B, mid, P]) { const g = to(p, a), y = groundY(...g); lo = Math.min(lo, y); hi = Math.max(hi, y); if (roadDist(...g) < W / 2 + far || waterAt(...g) != null || edgeAt(...g) > -3 || !clear(...g, 1)) { bad = true; break; } }
    if (bad || hi - lo > 0.5 + A * 0.13) continue;
    const box = { x: to(mid, 0)[0], z: to(mid, 0)[1], r: Math.hypot(A, half), kind: "rail", hx: A, hz: half, rot: road };
    if (obstacles.some((o) => { const dx = o.x - box.x, dz = o.z - box.z, u = Math.abs(dx * c - dz * q), v = Math.abs(dx * q + dz * c); if (o.hx === undefined) return u < A + 0.6 + o.r && v < half + 0.6 + o.r; const C0 = Math.abs(Math.cos(road - o.rot)), D = Math.abs(Math.sin(road - o.rot)); return u < A + 0.6 + o.hx * C0 + o.hz * D && v < half + 0.6 + o.hx * D + o.hz * C0; })) continue;
    for (let a = -A + 2.5; a < A; a += 4) keep.push({ x: to(mid, a)[0], z: to(mid, a)[1], r: half + 2 }); if (!behind) for (let a = -A - 8; a <= A + 8; a += 5) keep.push({ x: to(P + 3, a)[0], z: to(P + 3, a)[1], r: 3 }); // (and nothing in front of it)
    obstacles.push(box); return { x, z, road, to, i: j, side, box, size, behind, ahead: Math.sign(s.tx * c - s.tz * q) || 1 };
  }
  return null;
}
const RALLY_FLEET = () => homeKinds().map((d) => d.name); // those parked on this level: the same shapes, so no memory more
// the lorry's and the van's shape in full, a piece at a time as the world is built; the rest of the car is not kept
function* rallySteps() {
  if (SETTINGS.quality === "low") return;
  for (const name of RALLY_FLEET()) yield* parkedSteps(name);
  for (const name of [RALLY_LORRY, RALLY_VAN]) {
    if (rallyGeo[name]) continue;
    const had = homeCarGeo[name], g = yield* parkedSteps(name), d = rallyCar(name), cut = rallyCut(d); yield;
    rallyGeo[name] = name === RALLY_VAN ? joined(repaint(sawn(g, cut, 0xf4f4f0), d.col, 0xf4f4f0), mergeGeo(vanBox(d, cut))) : joined(sawn(g, cut, d.col), mergeGeo(lorryBed(cut).concat(lorryRoof(d, cut))));
    if (!had) { delete homeCarGeo[name]; g.dispose(); } yield;
  }
}
// a shape's one colour changed for another
function repaint(g, from, to) {
  const a = new THREE.Color(from), b = new THREE.Color(to), k = g.attributes.color.array; for (let i = 0; i < k.length; i += 3) if (Math.abs(k[i] - a.r) + Math.abs(k[i + 1] - a.g) + Math.abs(k[i + 2] - a.b) < 0.02) { k[i] = b.r; k[i + 1] = b.g; k[i + 2] = b.b; } return g;
}
function rallyFar(name) { // the same two in the distance
  const d = rallyCar(name), cut = rallyCut(d), [m, b] = lightCar(d), white = name === RALLY_VAN, g = sawn(mergeTinted(m, white ? 0xf4f4f0 : d.col, b), cut, white ? 0xf4f4f0 : d.col);
  return joined(g, mergeGeo(white ? vanBox(d, cut) : lorryBed(cut).concat(lorryRoof(d, cut))));
}

function* placeRallyDay(w, add) {
  life.rally = []; yield* rallySteps(); yield;
  const own = ownRnd(T.seed * 23 + 11), fin = T.stage ? T.fin : 0, first = T.seed % 2 ? 1 : -1;
  // the service just past the start line, the breakdown lorry and the trailer by the finish; on a lap both at the one line
  for (const [kind, i0, dir, side, word] of [["service", w.sm(fin ? 60 : 22), 1, first, "SERVICE"], ["rescue", fin ? fin + w.sm(23) : M - w.sm(53), fin ? 1 : -1, -first, "MÅL"]]) {
    let at = null; for (const size of RALLY_YARDS[kind]) if ((at = rallyRoom(w, i0, dir, side, size))) break;
    if (at) { rallyYard(at, kind, word, own, add); yield; }
  }
}
function rallyYard(at, kind, word, own, add) {
  const { x, z, road, to, size, ahead } = at, y0 = groundY(x, z), g = add(new THREE.Group()), high = (p, a) => groundY(...to(p, a)) - y0, still = [], yard = { ...at, kind, g, near: [], far: [], men: [] };
  g.name = "rallyYard"; g.position.set(x, y0, z); g.rotation.y = road; life.rally.push(yard);
  const paint = mat(0xffffff, { vertexColors: true, roughness: 0.35, shine: true, side: THREE.DoubleSide }); if (T.winter) snowOn(paint);
  const fleet = RALLY_FLEET();
  // stand a shape at (a, p), its own +z the way you drive (turn 0), level with the ground under it
  const pose = (o, a, p, turn, long, up = 0) => { const n = turn ? [a, p + long, a, p - long] : [a + ahead * long, p, a - ahead * long, p], f = high(n[1], n[0]), b = high(n[3], n[2]); o.rotation.order = "YXZ"; o.position.set(a, (f + b) / 2 + 0.05, p); o.rotation.set(-Math.atan2(f - b, long * 2), turn ? 0 : ahead * Math.PI / 2, 0); o.updateMatrix(); if (up) o.position.add(new THREE.Vector3(0, up, 0)); o.updateMatrix(); return o; };
  const show = (geo, to2, name, ...q) => { const o = pose(new THREE.Mesh(geo, paint), ...q); o.castShadow = o.receiveShadow = true; o.name = name; g.add(o); if (to2) to2.push(o); return o; };
  const car = (name, a, p, turn, up, shift = 0) => { // one of our cars, in full near you
    const d = rallyCar(name), [m, b] = lightCar(d), l = [show(mergeTinted(m, d.col, b), yard.far, "rallyCar", a, p, turn, 1.4, up)]; if (homeCarGeo[name] && SETTINGS.quality !== "low") l.push(show(homeCarGeo[name], yard.near, "rallyCar", a, p, turn, 1.4, up)); if (shift) for (const o of l) { o.position.add(new THREE.Vector3(0, 0, shift).applyEuler(o.rotation)); o.updateMatrix(); }
  };
  const built = (name, a, p, back) => { for (const [geo, l] of [[rallyFar(name), yard.far], [SETTINGS.quality !== "low" && rallyGeo[name], yard.near]]) if (geo) { const o = show(geo, l, name === RALLY_VAN ? "serviceVan" : "breakdownLorry", a, p, 0, 2.6); o.position.add(new THREE.Vector3(0, 0, back).applyEuler(o.rotation)); o.updateMatrix(); yard[name] = o; } };
  const thing = (l, a, p, turn = 0) => { const o = new THREE.Object3D(); o.position.set(a, high(p, a) + 0.05, p); o.rotation.y = turn; o.updateMatrix(); for (const [e, c] of l) still.push([e.applyMatrix4(o.matrix), c]); };
  const face = (t, wide, tall, a, y, p, name, on = g, turn = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), mat(0xffffff, { map: t, roughness: 0.6, transparent: name !== "rallySign", depthWrite: name === "rallySign", ...(T.lamps ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.35 } : {}) })); o.position.set(a, y, p); o.rotation.y = turn; o.name = name; on.add(o); return o; };
  const glow = (wide, tall, a, y, p, on = g, turn = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(wide, tall), new THREE.MeshBasicMaterial({ color: 0xffe9bd })); o.position.set(a, y, p); o.rotation.y = turn; o.name = "rallyGlow"; on.add(o); }; // lit when it is dark
  const tents = [[0x006aa7, 0xfecc02], [0xf4f4f0, 0x1f58b0]];
  for (const [what, a0, p] of size.what) {
    const a = a0 * ahead;
    if (what === "tent" || what === "bay") { thing(tentShape(...tents[what === "tent" ? 1 : 0]), a, p); const up = what === "bay" ? 0.22 : 0; car(fleet[what === "bay" ? 0 : 1], a, p - 0.1, 1, up); if (up) for (const x2 of [-0.55, 0.55]) for (const z2 of [-1.2, 1.2]) thing([[new THREE.CylinderGeometry(0.04, 0.14, 0.34, 8).translate(x2, 0.17, z2), 0xc8241c]], a, p); }
    else if (what === "lorry") { const d = rallyCar(RALLY_LORRY), cut = rallyCut(d); built(RALLY_LORRY, a, p, 1.9); car(fleet[2], a, p, 0, 0.62, 1.9 + cut - 2.95); }
    else if (what === "van") { built(RALLY_VAN, a, p, 0.75); const d = rallyCar(RALLY_VAN), mid = rallyCut(d) - 1.85, v = yard[RALLY_VAN]; for (const o of yard.near.concat(yard.far).filter((o) => o.name === "serviceVan")) for (const k of [-1, 1]) face(rallySign("van"), 2.6, 0.65, k * 1.09, 1.75, mid, "vanSign", o, k * Math.PI / 2); }
    else if (what === "trailer") { // its hatch always on the road's side: mirrored when the road lies on the other
      const s2 = trailerShape(), k = -ahead; if (k < 0) for (const q of s2) { const P0 = q[0].index ? q[0].toNonIndexed() : q[0], X = P0.attributes.position, N = P0.attributes.normal; for (let i = 0; i < X.count; i++) { X.setX(i, -X.getX(i)); N.setX(i, -N.getX(i)); } q[0] = P0; }
      const o = show(mergeGeo(s2), null, "rallyTrailer", a, p, 0, 2); o.material = mat(0xffffff, { vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }); face(rallySign("trailer"), 1.4, 0.7, k * 1.16, 1.5, 1.35, "trailerSign", o, k * (Math.PI / 2 + 0.05));
      if (T.lamps) glow(2.3, 0.2, k * 1.18, 1.98, -0.75, o, k * Math.PI / 2);
    }
    else if (what === "tow") car(fleet[1], a, p, 0, 0);
    else if (what === "board") { thing([[new THREE.BoxGeometry(0.06, 1.7, 0.06).translate(-0.85, 0.85, 0), ALU], [new THREE.BoxGeometry(0.06, 1.7, 0.06).translate(0.85, 0.85, 0), ALU], [new THREE.BoxGeometry(2, 0.52, 0.04).translate(0, 1.45, 0), 0x33363a]], a, p); face(rallySign(word), 1.94, 0.48, a, high(p, a) + 1.5, p + 0.03, "rallySign"); }
    else { const l = []; RALLY_SMALL[what](l); thing(l, a, p); if (what === "power" && T.lamps) for (const x of [0.56, 1.04]) glow(0.36, 0.24, a + x, high(p, a) + 3.65, p + 0.14); }
  }
  // tape round the yard on little posts, a cone at each corner
  const { a: A, front: P, back: B } = size, round = []; const edge = (a0, p0, a1, p1) => { const L = Math.hypot(a1 - a0, p1 - p0), n = Math.max(1, Math.round(L / 2)); for (let k = 0; k < n; k++) round.push([a0 + (a1 - a0) * k / n, p0 + (p1 - p0) * k / n, a0 + (a1 - a0) * (k + 1) / n, p0 + (p1 - p0) * (k + 1) / n]); };
  edge(-A, P, A, P); edge(A, P, A, B); edge(A, B, -A, B); edge(-A, B, -A, P);
  round.forEach(([a0, p0, a1, p1]) => { const h0 = high(p0, a0), h1 = high(p1, a1), L = Math.hypot(a1 - a0, p1 - p0, h1 - h0), m = new THREE.Matrix4().lookAt(new THREE.Vector3(a1, h1, p1), new THREE.Vector3(a0, h0, p0), new THREE.Vector3(0, 1, 0)).setPosition((a0 + a1) / 2, (h0 + h1) / 2 + 0.82, (p0 + p1) / 2); still.push([new THREE.CylinderGeometry(0.025, 0.025, 1, 6).translate(a0, h0 + 0.4, p0), 0x8a7058]); for (const [e, c] of [[-0.25, 0xd8322b], [0.25, 0xffffff]]) still.push([new THREE.BoxGeometry(0.02, 0.08, L / 2).translate(0, 0, e * L).applyMatrix4(m), c]); });
  for (const a of [-A, A]) for (const p of [P, B]) { const y = high(p, a); still.push([new THREE.CylinderGeometry(0.05, 0.19, 0.62, 12).translate(a, y + 0.33, p), 0xe8591c], [new THREE.CylinderGeometry(0.1, 0.135, 0.16, 12).translate(a, y + 0.4, p), 0xf4f4f0], [new THREE.BoxGeometry(0.44, 0.04, 0.44).translate(a, y + 0.03, p), 0xe8591c]); }
  // who works there, by turns in a yellow or an orange vest, and looks up when you come by
  size.men.forEach(([a0, p, vest], n) => {
    const a = a0 * ahead, [px, pz] = to(p, a), rest = road + (own() - 0.5) * 2.2, y = groundY(px, pz); const man = { x: px, z: pz, y, face: rest, flag: false, h: 1, calm: true, greet: n % 2 === 0, who: RALLY_CREW[(n + T.seed + (kind === "rescue" ? 3 : 0)) % RALLY_CREW.length], crew: true }; life.folk.push(man); yard.men.push(man);
    const c = RALLY_VEST[vest], girth = man.who[0] === "f" ? [0.185, 0.155, 0.96] : [0.215, 0.165, 1], o = new THREE.Object3D(); o.position.set(a, y - y0, p); o.rotation.y = rest - road; o.updateMatrix();
    for (const [h, r0, r1, at2, col] of [[0.56, 1, 0.94, 1.2, c], [0.05, 1.03, 1.03, 1.05, 0xe8eceb], [0.05, 1.02, 1.02, 1.2, 0xe8eceb]]) still.push([new THREE.CylinderGeometry(r1, r0, h, 14, 1, true).scale(girth[0], 1, girth[1]).translate(0, at2 * girth[2], 0).applyMatrix4(o.matrix), col]);
  });
  // the ground they stand on: gravel, or snow driven hard
  const place = { x, z, y0, to, i: at.i }, strips = [0.25, 0.75].map((k) => driveStrip(place, -A, A, B + (P - B) * k, (P - B) / 2 + 0.05, true)), floor = new THREE.Mesh(mergeGeo(strips.map((e) => { if (!e.attributes.uv) e.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(e.attributes.position.count * 2), 2)); return [e, T.winter ? 0xd3dae2 : 0xa89c86]; })), mat(0xffffff, { vertexColors: true, tex: T.winter ? "snow" : "gravel", side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
  strips.forEach((e) => e.dispose()); floor.receiveShadow = true; floor.name = "rallyFloor"; floor.position.set(x, y0, z); add(floor);
  const m = new THREE.Mesh(mergeGeo(still), mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); still.forEach(([e]) => e.dispose()); m.castShadow = m.receiveShadow = true; m.name = "rallyThings"; g.add(m);
}
// More people in the pens at the start and the finish, in the rows behind those who are there; spot(i, o) is the place o
// metres beside road sample i. Adds to people and obstacles.
function placeOnlookers(people, pens, span, spot, ok) {
  const own = ownRnd(T.seed * 29 + 7);
  for (const at of pens) for (const k of [-1, 1]) for (let n = 0, c = 0; n < RALLY_MORE * 4 && c < RALLY_MORE; n++) {
    const u = own() * (span - 1), i = Math.floor(u), o = (W / 2 + 6 + own() * 4.4) * k, a = spot(at + i, o), b = spot(at + i + 1, o), f = u - i, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, s = S[(at + i + M) % M];
    if (!ok(x, z) || people.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 0.5)) continue;
    c++; people.push({ x, z, face: Math.atan2(-s.nx * k, -s.nz * k), flag: own() < 0.12, h: 0.9 + own() * 0.2, y: groundY(x, z) }); obstacles.push({ x, z, r: 0.4, kind: "person" });
  }
}
// before every picture: the cars in full near you, simple ones further away
function stepRallyDay() {
  for (const y of life.rally) { const d = Math.hypot(y.x - camera.position.x, y.z - camera.position.z), near = y.near.length && d < HOME_NEAR; y.g.visible = d < 650; for (const o of y.near) o.visible = !!near; for (const o of y.far) o.visible = !near; }
}
// @license-end
