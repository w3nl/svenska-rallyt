// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the cottages themselves, called from buildWorld(): which kinds of house stand in a region (`houses` in
// LEVELS, a list of HOUSES by turns) and what makes the one differ from the next: its colour, a glass porch or a gable over
// the door, an extension, a garage or carport. What lies round them is in js/homes.js. It never uses rnd().
//
// A house has its own measures: 8 m along x (its gables at x = ±4) and 6 m along z, its front door at z = 3. The road lies
// beyond the gable at x = 4 * side.

const RED = 0x9b2a22, HOUSES = {
  red: { cols: [RED, 0xc9a23e, RED, 0x8a261f, RED, 0xb9bfae] }, // the red cottage everywhere, now and then ochre or grey-green
  falu: { cols: [RED, 0x8a261f] }, // round the mine that the red comes from
  painted: { cols: [0xe9e4d6, 0xe3cf8e, 0xa9bcc4, RED, 0xc4cfb4, 0xe9e4d6] }, // white, straw yellow and pale blue: the coast and the towns
  dala: { cols: [RED, 0x8a261f, RED], log: true, wall: 3.5, rise: 2.3 }, // red timber with crossed corners: Dalarna and round it
  timber: { cols: [0x6f5238, 0x7d6a55, 0x5a4330], log: true, wall: 3, rise: 1.8 }, // low houses of bare timber: the north
  kalk: { cols: [0xd9d3c4, 0xc9c2b0, 0xe6e1d5], stone: true, wall: 3.7, rise: 3.3, trim: 0x5f4a38 } // walls of limestone, steep tiles, a chimney at each end: Gotland
};
const DOORS = [0x35543f, 0x2f4f6b, 0x7a2f28, 0x4d3a2c, 0x8a9a5a];

// how house n of this level looks
function houseLook(n) {
  const L = T.houses || ["red"], k = n + T.seed, H = HOUSES[L[k % L.length]], j = Math.floor(k / L.length);
  return { H, col: H.cols[j % H.cols.length], door: DOORS[(k * 2 + j) % DOORS.length], front: H.stone ? "step" : ["porch", "glass", "gable"][j % 3] === "gable" && H.log ? "porch" : ["porch", "glass", "gable"][j % 3], annex: k % 2 === 0, trim: H.trim || 0xf0ede5 };
}
const snowOr = (col, tex) => (T.winter ? mat(0xf4f7fb, { tex: "snow", tm: 4 }) : mat(col, { tex }));
const housePane = () => mat(0x1c2733, { roughness: 0.08, shine: true, emissive: T.lamps || T.winter ? 0xffb85c : 0, emissiveIntensity: T.lamps ? 0.9 : 0.35 });

// Builds a house. `side`: where the road lies (1 or -1; only beside the road a house has an extension or a glass porch).
// Gives the tops of its chimney ([x, y, z]), how far its porch comes out (z) and the boxes a car bumps into beside the house itself.
function house(x, z, rot, n, y = 0, side = 0, pole = n % 2 === 0) { // pole: with a flagpole beside it
  const { H, col, door, trim, annex, front: want } = houseLook(n), front = side || want !== "glass" ? want : "porch", U = H.wall || 4.5, R = H.rise || 2.4, low = U < 4;
  const g = new THREE.Group(), tex = H.stone ? "rock" : H.log ? "wood" : "boards", wall = mat(col, H.stone ? { tex, tm: 3.4, tn: 0.45, round: true } : { tex }), white = mat(trim, { tex: "wood", tn: 0.5 });
  const b = (w, h, l, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const shape = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const stone = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true }), pane = housePane(), out = { chimney: [2.2, U + R + 0.7, -0.8], porch: 4.2, boxes: [], col, trim, pane };
  b(8.15, 1.4, 6.15, 0, -0.15, 0, stone); // the stone foot
  b(8, U, 6, 0, U / 2, 0, wall);
  if (H.log) { // round logs, whose ends cross at the corners
    const N = Math.round((U - 0.5) / 0.3), d = (U - 0.5) / N, l = [];
    for (let k = 0; k < N; k++) for (const e of [-1, 1]) {
      const a = new THREE.CylinderGeometry(d * 0.53, d * 0.53, 8.6, 8); a.rotateZ(Math.PI / 2); a.scale(1, 1, 0.75); a.translate(0, 0.5 + (k + 0.5) * d, e * 2.95); l.push(a);
      const c = new THREE.CylinderGeometry(d * 0.53, d * 0.53, 6.6, 8); c.rotateX(Math.PI / 2); c.scale(0.75, 1, 1); c.translate(e * 3.95, 0.5 + k * d + (k ? 0 : d * 0.5), 0); l.push(c);
    }
    shape(mergeGeo(l), wall).name = "logs"; l.forEach((e) => e.dispose());
  } else if (!H.stone) [[-4, -3], [4, -3], [-4, 3], [4, 3]].forEach(([cx, cz]) => b(0.35, U + 0.1, 0.35, cx, U / 2 + 0.05, cz, white));
  // windows: a frame, a sill, and six panes that mirror the sky (lit from inside at dusk and at night)
  const win = (wx, wy, wz, turn, s = 1) => {
    const w = new THREE.Group(); w.position.set(wx, wy, wz); w.rotation.y = turn; w.scale.set(s, s, 1); g.add(w);
    const q = (ww, h, l, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(ww, h, l), m); o.position.set(px, py, pz); w.add(o); };
    q(1.1, 1.3, 0.04, 0, 0, 0.06, pane);
    for (const k of [-1, 1]) { q(0.16, 1.56, 0.16, k * 0.6, 0, 0.07, white); q(1.36, 0.16, 0.16, 0, k * 0.7, 0.07, white); }
    q(0.06, 1.3, 0.07, 0, 0, 0.08, white); for (const k of [-1, 1]) q(1.1, 0.05, 0.07, 0, k * 0.22, 0.08, white);
    q(1.5, 0.08, 0.28, 0, -0.8, 0.12, white);
  };
  const wy = low ? U * 0.55 : 2.6, ws = low ? 0.92 : 1, wide = annex && side && !T.banks; // (the extension lies on the garden's side, near the road)
  for (const wx of [-2.5, 2.5]) { win(wx, wy, 3, 0, ws); if (!wide || wx * side < 0) win(wx, wy, -3, Math.PI, ws); } if (!wide) win(0, wy, -3, Math.PI, ws);
  for (const k of [-1, 1]) { win(k * 4, wy, 0, k * Math.PI / 2, ws); win(k * 4, low ? U + R * 0.36 : U + 0.7, 0, k * Math.PI / 2, low ? 0.62 : 1); }
  // two slopes of roof, `w` long over a gable `d` deep and `rise` high whose eaves lie at y; `turn`: the ridge runs along z
  const roofM = snowOr(H.stone ? 0xa85a40 : n % 2 ? 0x8a4030 : 0x4a4342, "tiles");
  const roof = (w, d, rise, py, pz = 0, turn = 0, boards = true) => {
    const t = new THREE.Group(), ang = Math.atan2(rise, d), L = Math.hypot(rise, d) + 0.32; t.position.set(0, py, pz); t.rotation.y = turn; g.add(t);
    for (const k of [-1, 1]) {
      const r = new THREE.Mesh(T.winter ? roundBox(w + 0.1, 0.42, L + 0.1, 0.16) : new THREE.BoxGeometry(w, 0.2, L), roofM); r.position.set(0, rise / 2 + 0.08, k * d / 2); r.rotation.x = k * ang; r.castShadow = r.receiveShadow = true; t.add(r);
      if (boards) for (const e of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, L), white); v.position.set(e * (w / 2 + 0.02), rise / 2, k * d / 2); v.rotation.x = k * ang; v.castShadow = true; t.add(v); } // the barge boards
    }
  };
  const gable = (w, rise, depth, m) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(0, rise); s.lineTo(-w, 0); return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); };
  { const e = gable(3.3, R, 8); e.translate(0, 0, -4); e.rotateY(Math.PI / 2); e.translate(0, U, 0); shape(e, H.log ? mat(col, { tex: "boards" }) : wall); }
  roof(8.8, 3.3, R, U, 0, 0, !H.stone);
  // the front door and what is before it
  const doorM = mat(door, { tex: "boards" }), stepAt = (pz, w = 2.4, l = 1.4) => b(w, 0.3, l, 0, 0.15, pz, stone), top = low ? 2.72 : 2.85;
  const leaf = (pz) => { b(1.1, 2.1, 0.1, 0, 1.4, pz + 0.08, doorM); b(0.5, 0.5, 0.04, 0, 1.95, pz + 0.14, pane); for (const k of [-1, 1]) b(0.14, 2.3, 0.16, k * 0.63, 1.45, pz + 0.08, white); b(1.4, 0.16, 0.16, 0, 2.55, pz + 0.08, white); };
  if (front === "glass") { // a glass porch: a wall up to the knee, panes all round, a roof of its own
    out.porch = 4.95; out.boxes.push([0, 3.95, 1.3, 1]);
    b(2.5, 0.6, 1.95, 0, 0.1, 3.95, stone); for (const k of [-1, 1]) { b(0.1, 0.8, 1.9, k * 1.2, 0.75, 3.95, wall); b(0.65, 0.8, 0.1, k * 0.92, 0.75, 4.88, wall); }
    for (const k of [-1, 1]) { b(0.04, 1.4, 1.8, k * 1.2, 1.82, 3.95, pane); b(0.6, 1.4, 0.04, k * 0.9, 1.82, 4.88, pane); for (const pz of [3.35, 3.95, 4.5]) b(0.08, 1.4, 0.06, k * 1.2, 1.82, pz, white); b(0.06, 1.4, 0.08, k * 0.92, 1.82, 4.88, white); b(0.12, 2.2, 0.12, k * 1.2, 1.45, 4.88, white); for (const py of [1.16, 1.95, 2.52]) { b(0.1, 0.07, 1.9, k * 1.2, py, 3.95, white); b(0.6, 0.07, 0.1, k * 0.9, py, 4.88, white); } }
    leaf(4.83); stepAt(5.2, 1.7, 0.7);
    const p = b(2.9, T.winter ? 0.24 : 0.12, 2.3, 0, top - 0.02, 4.03, roofM); p.rotation.x = 0.14;
  } else if (H.stone) { leaf(3); stepAt(3.55, 2, 1.1); } else { // a little roof on two posts
    leaf(3); stepAt(3.6); for (const k of [-1, 1]) b(0.14, 2.3, 0.14, k, 1.45, 4.1, white);
    const p = b(2.6, T.winter ? 0.24 : 0.14, 1.7, 0, top, 3.7, roofM); p.rotation.x = 0.22;
  }
  if (front === "gable") { // a gable over the door, with a room behind it
    b(2.7, 1.2, 2.6, 0, U + 0.6, 1.75, wall); { const e = gable(1.5, 0.95, 2.6); e.translate(0, U + 1.2, 0.45); shape(e, wall); }
    for (const k of [-1, 1]) b(0.2, 1.25, 0.2, k * 1.32, U + 0.6, 3.02, white); win(0, U + 0.72, 3.05, 0, 0.78); roof(2.9, 1.5, 0.95, U + 1.2, 1.85, Math.PI / 2);
  }
  if (wide) { // an extension under a roof that leans against the house
    const cx = side * 2.3; out.boxes.push([cx, -4.05, 1.6, 1.15]);
    b(3.1, 1.2, 2.15, cx, -0.12, -4.05, stone); b(3, 2.2, 2.1, cx, 1.3, -4.05, wall); if (!H.stone) for (const k of [-1, 1]) b(0.22, 2.2, 0.22, cx + k * 1.46, 1.3, -5.06, white);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(2.1, 0); s.lineTo(2.1, 0.45); s.lineTo(0, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); e.rotateY(-Math.PI / 2); e.translate(cx + 1.5, 2.4, -5.1); shape(e, wall);
    win(cx, 1.55, -5.1, Math.PI, 0.85); const p = b(3.4, T.winter ? 0.26 : 0.12, 2.5, cx, 2.68, -4.12, roofM); p.rotation.x = -0.21;
  }
  // the chimney; a limestone house has one at each end
  const brick = mat(H.stone ? col : 0x8c5a48, { tex: "rock", tm: 1.6 }), cap = mat(T.winter ? 0xf4f7fb : 0x4a4542);
  for (const [cx, cz] of H.stone ? [[3.5, 0], [-3.5, 0]] : [[2.2, -0.8]]) { b(0.8, 1.7, 0.8, cx, U + R - 0.2, cz, brick); b(0.95, 0.14, 0.95, cx, U + R + 0.65, cz, cap); }
  if (H.stone) out.chimney = [3.5, U + R + 0.7, 0];
  fuse(g);
  if (pole) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 9, 12), mat(0xf4f1ea, { roughness: 0.5 })); p.position.set(6, 4.5, 3); p.castShadow = true; g.add(p);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), mat(0xe0b23c, { roughness: 0.3, metalness: 0.7, shine: true })); knob.position.set(6, 9.1, 3); g.add(knob);
    addFlag(g, 6, 8.95, 3, 2.4, 1.5, rot);
  }
  g.position.set(x, y, z); g.rotation.y = rot; g.name = "cottage"; g.userData.look = [col, front, wide]; world.add(g);
  return out;
}

// what the car sleeps in: a "garage" behind the drive (5.2 m deep, 3.8 m wide, its doors towards the road) or a "carport"
// over it. x runs towards the road.
function carHouse(kind, h) {
  const g = new THREE.Group(), stone = mat(0x8d877e, { tex: "rock", tm: 2.4, round: true }), L = h.house, wall = mat(L.col, { tex: "boards" }), white = mat(L.trim, { tex: "wood", tn: 0.5 }), roofM = snowOr(0x4a4342, "tiles");
  const b = (w, t, l, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, t, l), m); o.position.set(px, py, pz); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  if (kind === "garage") {
    b(5.3, 1, 3.9, 0, -0.4, 0, stone); b(5.2, 2.4, 3.8, 0, 1.25, 0, wall);
    const s = new THREE.Shape(); s.moveTo(-2, 0); s.lineTo(2, 0); s.lineTo(0, 1.3); s.lineTo(-2, 0); const e = new THREE.ExtrudeGeometry(s, { depth: 5.2, bevelEnabled: false }); e.translate(0, 2.45, -2.6); e.rotateY(Math.PI / 2); const o = new THREE.Mesh(e, wall); o.castShadow = true; g.add(o);
    for (const cx of [-2.6, 2.6]) for (const cz of [-1.9, 1.9]) b(0.2, 2.45, 0.2, cx, 1.25, cz, white);
    for (const k of [-1, 1]) { b(0.08, 2.05, 1.3, 2.64, 1.1, k * 0.66, white); for (const p of [0.45, 1.75]) b(0.06, 0.1, 1.1, 2.69, p, k * 0.66, wall); b(0.05, 0.05, 0.2, 2.72, 1.1, k * 0.16, stone); }
    const ang = Math.atan2(1.3, 2), l = Math.hypot(1.3, 2) + 0.35;
    for (const k of [-1, 1]) { const r = b(5.8, T.winter ? 0.34 : 0.16, l, 0, 3.18, k * 1.02, roofM); r.rotation.x = k * ang; for (const c of [-1, 1]) { const v = b(0.09, 0.22, l, c * 2.92, 3.12, k * 1.02, white); v.rotation.x = k * ang; } }
  } else {
    for (const cx of [-2.7, 2.5]) for (const cz of [-1.8, 1.8]) b(0.16, 2.7, 0.16, cx, 1.1, cz, white);
    for (const cz of [-1.8, 1.8]) b(6, 0.2, 0.12, -0.1, 2.42, cz, white); for (let k = 0; k < 6; k++) b(0.08, 0.14, 3.9, -2.8 + k * 1.08, 2.55, 0, white);
    b(6.4, T.winter ? 0.32 : 0.12, 4.2, -0.1, T.winter ? 2.78 : 2.68, 0, T.winter ? roofM : mat(0x3f3d3c)); for (const k of [-1, 1]) b(6.42, 0.24, 0.06, -0.1, 2.62, k * 2.1, wall);
    for (let k = 0; k < 6; k++) b(0.06, 0.26, 3.5, -2.76, 0.35 + k * 0.36, 0, wall); // boards across the back
  }
  g.name = kind; return fuse(g);
}
// @license-end
