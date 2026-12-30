// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the towns, villages, farms and fishing places lived in, called from buildWorld(): a pavement with shop
// signs, awnings, benches, bicycles (kick-sleds in winter) and café tables along the town's houses, the same in a village;
// tractors, a combine harvester, trailers, a plough and milk churns on the farms and beside the pastures; and nets, lobster
// pots, buoys and a boat on land where people fish. It never uses rnd(), and no obstacle depends on a setting.
//
// Who builds a house tells it here through life.fronts: { x, z, y, rot (+z to the road), b (its front, metres from its
// middle), k (its scale), door (where the door is), town, shop } and life.huts: { x, z, rot } (the boathouses, +x inland).

const PAVE_IN = 5.4, PAVE_OUT = 14, PROP_FAR = 260; // the pavement, metres from the road's edge; how far few big things are drawn
const paveIn = (side) => T.harbour && T.harbour.tram && T.harbour.tram[3] === side ? 10.4 : PAVE_IN; // (behind the tram's line where one runs)
const SHOPS = ["KAFÉ", "BAGERI", "BLOMMOR", "BÖCKER", "CYKLAR", "KONDITORI", "FISK", "SKOR", "LIVS", "GLASS", "FRISÖR", "LEKSAKER"]; // plain words, no names
const SHOP_COL = ["#6b2f22", "#8a4b1e", "#2f6a4a", "#28415e", "#a3322a", "#7a3350", "#1f5a78", "#3a3a40", "#b0761c", "#c2557a", "#40606a", "#8c2f5a"];
const AWNING = [0xa8322a, 0x2f6a4a, 0x28508a, 0xc08a2a];
let shopTex = null;
const propGeo = {}; // each thing's shape, made once and kept for every level

// the signs on one canvas, a row each
function shopSigns() {
  if (shopTex) return shopTex;
  const c = document.createElement("canvas"), n = SHOPS.length; c.width = 512; c.height = n * 80; const g = c.getContext("2d");
  SHOPS.forEach((s, i) => {
    g.fillStyle = SHOP_COL[i]; g.fillRect(0, i * 80, 512, 80); g.strokeStyle = "#f3ead2"; g.lineWidth = 4; g.strokeRect(9, i * 80 + 9, 494, 62);
    g.fillStyle = "#fbf4df"; g.font = "700 50px Rubik, Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(s, 256, i * 80 + 43, 450);
  });
  shopTex = new THREE.CanvasTexture(c); shopTex.anisotropy = 4; return shopTex;
}
// concrete slabs of 60 cm, each a little different, 2.4 m of pavement
function pavingTex() {
  if (propGeo.paving) return propGeo.paving;
  const c = document.createElement("canvas"), g = c.getContext("2d"), r = ownRnd(77); c.width = c.height = 256; g.fillStyle = "#8c8780"; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const v = 205 + Math.floor(ownRnd(5 + y * 9 + (x + 4) % 4)() * 45); g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(x * 64 + (y % 2) * 32 + 1.5, y * 64 + 1.5, 61, 61); }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(50,45,40,${r() * 0.12})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return (propGeo.paving = t);
}
// a board w × h × t with sign n on its front and back (wide), or on both its sides (blade, standing out from the wall)
function signGeo(n, w, h, t) {
  const g = new THREE.BoxGeometry(w, h, t), uv = g.attributes.uv, N = SHOPS.length;
  for (let i = 0; i < 24; i++) { const text = w > t ? i >= 16 : i < 8; uv.setXY(i, text ? uv.getX(i) : 0.004, 1 - (n + (text ? 1 - uv.getY(i) : 0.03)) / N); }
  return g;
}

// what fishermen have standing there: lobster pots on the west coast (crayfish pots by Vättern), in the Baltic, without lobsters, fish boxes
const catchKind = () => T.surf || T.sea === "west" || T.candy ? "pots" : "crates";

// The shapes, on the ground at 0, forward or towards the road +z: lists of [geometry, colour] for mergeGeo().
const PROPS = {
  bike(p) {
    const { rod, put, torus } = p, f = 0xffffff, d = 0x24262a; // (the frame is white: each bicycle's own colour goes over it)
    for (const z of [-0.52, 0.52]) { torus(0.33, 0.022, d, 0, 0.35, z); for (let k = 0; k < 4; k++) rod([0, 0.35 + Math.sin(k * 0.785) * 0.32, z + Math.cos(k * 0.785) * 0.32], [0, 0.35 - Math.sin(k * 0.785) * 0.32, z - Math.cos(k * 0.785) * 0.32], 0.005, 0x9aa0a6, 4); }
    const crank = [0, 0.32, -0.06], seat = [0, 0.8, -0.24], head = [0, 0.82, 0.34];
    for (const [a, b] of [[crank, seat], [crank, head], [[0, 0.62, -0.18], head], [crank, [0, 0.35, -0.52]], [[0, 0.7, -0.21], [0, 0.35, -0.52]], [[0, 0.98, 0.3], [0, 0.35, 0.52]]]) rod(a, b, 0.02, f);
    rod([-0.27, 1, 0.22], [0.27, 1, 0.22], 0.016, d); rod([0, 0.98, 0.3], [0, 1, 0.22], 0.016, d); put(ball(0.09, 0.04, 0.14, 0, 0.87, -0.27, 8), d);
    p.box(0.12, 0.02, 0.4, 0, 0.74, -0.55, d); p.box(0.3, 0.2, 0.22, 0, 0.88, 0.48, 0xa9855a);
  },
  sled(p) { // a kick-sled: a seat on two long steel runners
    for (const x of [-0.19, 0.19]) { p.rod([x, 0.03, -1.05], [x, 0.03, 0.7], 0.014, 0x70767c); p.rod([x, 0.03, 0.7], [x, 0.2, 0.86], 0.014, 0x70767c); p.rod([x, 0.03, 0], [x, 0.92, -0.12], 0.02, 0xffffff); p.rod([x, 0.03, 0.42], [x, 0.44, 0.36], 0.02, 0xffffff); }
    p.rod([-0.27, 0.92, -0.12], [0.27, 0.92, -0.12], 0.02, 0x3a2f28); for (let k = 0; k < 4; k++) p.box(0.44, 0.02, 0.09, 0, 0.44, 0.02 + k * 0.115, 0xb98d5a); p.box(0.4, 0.05, 0.02, 0, 0.7, -0.08, 0xb98d5a);
  },
  bench(p) {
    for (const x of [-0.75, 0.75]) { p.box(0.07, 0.42, 0.42, x, 0.21, 0, 0x2f3438); p.box(0.07, 0.5, 0.06, x, 0.66, -0.22, 0x2f3438); }
    for (const z of [-0.14, 0, 0.14]) p.box(1.8, 0.05, 0.11, 0, 0.45, z, 0x9a6b3e); for (const y of [0.64, 0.8]) p.box(1.8, 0.11, 0.04, 0, y, -0.19, 0x9a6b3e);
    if (p.snow) p.put(roundBox(1.8, 0.12, 0.42, 0.06).translate(0, 0.53, 0.01), 0xf4f8fd);
  },
  tub(p) { // a wooden tub: flowers, or a little spruce in winter
    p.put(new THREE.CylinderGeometry(0.36, 0.29, 0.5, 12).translate(0, 0.25, 0), 0x7d5a3c); for (const y of [0.13, 0.4]) p.put(new THREE.CylinderGeometry(0.31 + y * 0.13, 0.3 + y * 0.12, 0.04, 12).translate(0, y, 0), 0x3a3d40);
    if (p.snow) { for (const [r, y] of [[0.4, 0.75], [0.3, 1.05], [0.2, 1.32]]) p.put(new THREE.ConeGeometry(r, 0.5, 9).translate(0, y, 0), 0x2c5238); return; }
    p.put(ball(0.36, 0.2, 0.36, 0, 0.55, 0, 9), 0x3f7a35); for (let k = 0; k < 15; k++) { const a = k * 2.4, r = 0.08 + (k % 5) * 0.06; p.put(ball(0.06, 0.05, 0.06, Math.cos(a) * r, 0.75 - r * 0.35, Math.sin(a) * r, 5), [0xe8486a, 0xffd23c, 0xf7f3ee][k % 3]); }
  },
  cafe(p) { // a round table with two chairs, a parasol over it in summer
    p.put(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 16).translate(0, 0.74, 0), 0xf2efe6); p.rod([0, 0, 0], [0, 0.74, 0], 0.03, 0x33383c); p.put(new THREE.CylinderGeometry(0.24, 0.26, 0.04, 12).translate(0, 0.02, 0), 0x33383c);
    for (const k of [-1, 1]) { p.box(0.42, 0.04, 0.42, k * 0.8, 0.45, 0, 0xa9743f); p.box(0.04, 0.42, 0.42, k * 0.99, 0.72, 0, 0xa9743f); for (const a of [-0.18, 0.18]) for (const b of [-0.18, 0.18]) p.rod([k * 0.8 + a, 0, b], [k * 0.8 + a, 0.45, b], 0.014, 0x33383c, 5); }
    p.rod([0, 0.74, 0], [0, 2.4, 0], 0.025, 0xe6dcc6); for (let k = 0; k < 8; k++) p.put(new THREE.ConeGeometry(1.35, 0.5, 2, 1, true, k * Math.PI / 4, Math.PI / 4).translate(0, 2.25, 0), k % 2 ? 0xffffff : 0xf3ead2);
  },
  awning(p) { // over a shop's windows, 5.2 m wide, its upper edge at 0; the white stripes take the shop's colour
    for (let k = 0; k < 10; k++) { const x = -2.34 + k * 0.52, c = k % 2 ? 0xf7f1e2 : p.c; p.put(new THREE.BoxGeometry(0.52, 0.04, 1.35).rotateX(0.42).translate(x, -0.28, 0.62), c); p.box(0.52, 0.2, 0.03, x, -0.64, 1.23, c); }
  },
  tractor(p) { // a farm tractor of today with a cab
    const c = p.c, d = 0x25282b, glass = 0x33454e, rim = 0xe9e2cf;
    for (const x of [-1, 1]) { p.wheel(0.86, 0.5, x * 0.86, -0.85, rim); p.wheel(0.56, 0.38, x * 0.82, 1.45, rim); p.put(new THREE.CylinderGeometry(1, 1, 0.5, 16, 1, true, -0.35, 2.3).rotateZ(Math.PI / 2).rotateX(Math.PI * 0.12).translate(x * 0.84, 0.92, -0.85), c); }
    p.rod([-0.8, 0.56, 1.45], [0.8, 0.56, 1.45], 0.09, d); p.rod([-0.8, 0.86, -0.85], [0.8, 0.86, -0.85], 0.13, d);
    p.put(roundBox(0.62, 0.5, 2.7, 0.06).translate(0, 0.78, 0.55), d); p.put(roundBox(0.8, 0.72, 1.75, 0.13).translate(0, 1.32, 1.12), c); p.box(0.62, 0.52, 0.04, 0, 1.28, 2, d); // the bonnet and its grille
    for (const x of [-0.27, 0.27]) p.box(0.16, 0.1, 0.05, x, 1.55, 2, 0xfff6d8);
    p.rod([0.46, 1.5, 0.75], [0.46, 2.5, 0.75], 0.05, d); p.put(roundBox(0.7, 0.34, 0.4, 0.05).translate(0, 0.72, 2.12), d); // exhaust, weights
    p.box(1.3, 0.7, 1.35, 0, 1.25, -0.6, c); p.box(1.34, 1.05, 1.3, 0, 2.05, -0.6, glass); // the cab
    for (const x of [-0.68, 0.68]) for (const z of [-1.25, 0.06]) p.box(0.08, 1.1, 0.08, x, 2.05, z, d); p.put(roundBox(1.55, 0.18, 1.65, 0.07).translate(0, 2.68, -0.6), p.roof || c);
    p.put(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 8).translate(-0.5, 2.85, -1), 0xf08a1c); for (const x of [-1, 1]) { p.rod([x * 0.68, 2.3, 0.08], [x * 0.95, 2.25, 0.2], 0.015, d); p.box(0.05, 0.3, 0.16, x * 0.97, 2.15, 0.2, d); }
    for (const x of [-0.4, 0.4]) p.rod([x, 0.6, -1.2], [x, 0.5, -1.95], 0.04, d);
  },
  oldTractor(p) { // a little grey one from the fifties, with a seat in the open
    const c = p.c, d = 0x2a2b2d;
    for (const x of [-1, 1]) { p.wheel(0.62, 0.28, x * 0.66, -0.65, c); p.wheel(0.34, 0.16, x * 0.62, 1.15, c); p.put(new THREE.CylinderGeometry(0.72, 0.72, 0.26, 14, 1, true, -0.3, 2).rotateZ(Math.PI / 2).translate(x * 0.62, 0.66, -0.65), c); }
    p.rod([-0.6, 0.36, 1.15], [0.6, 0.36, 1.15], 0.05, c); p.rod([-0.6, 0.62, -0.65], [0.6, 0.62, -0.65], 0.1, c);
    p.put(roundBox(0.34, 0.36, 2, 0.05).translate(0, 0.62, 0.3), c); p.put(roundBox(0.46, 0.5, 1.2, 0.14).translate(0, 1, 0.8), c); p.box(0.34, 0.4, 0.03, 0, 0.98, 1.41, d);
    for (const x of [-0.31, 0.31]) p.put(ball(0.09, 0.09, 0.07, x, 1.1, 1.3, 8), 0xf6f0da);
    p.rod([0, 1.1, 0.2], [0, 1.3, -0.08], 0.02, d); p.put(new THREE.TorusGeometry(0.2, 0.018, 5, 16).rotateX(-1).translate(0, 1.32, -0.1), d); p.put(ball(0.24, 0.07, 0.2, 0, 0.98, -0.62, 9), d); p.rod([0, 0.7, -0.5], [0, 0.95, -0.62], 0.03, d); p.rod([0.2, 1.1, 0.7], [0.2, 1.75, 0.7], 0.025, d);
  },
  combine(p) { // a combine harvester with its reel in front
    const c = p.c, d = 0x25282b, pale = 0xe9e2cf;
    for (const x of [-1, 1]) { p.wheel(0.95, 0.62, x * 1.35, 0.9, pale); p.wheel(0.55, 0.36, x * 1.15, -2.7, pale); p.box(0.05, 0.9, 3.3, x * 1.48, 2.1, -1.2, pale); }
    p.put(roundBox(2.9, 1.75, 5, 0.14).translate(0, 2, -1.1), c); p.put(roundBox(2.2, 0.7, 1.7, 0.1).translate(0, 1.2, -3.2), c); p.box(2.4, 0.5, 2, 0, 3.05, -1.4, d); p.box(2.1, 0.14, 1.7, 0, 3.26, -1.4, 0xd9b45a); // the grain tank, full
    p.box(1.9, 1.6, 1.4, 0, 2.75, 2, 0x33454e); for (const x of [-0.95, 0.95]) for (const z of [1.32, 2.7]) p.box(0.09, 1.6, 0.09, x, 2.75, z, d); p.put(roundBox(2.1, 0.18, 1.7, 0.07).translate(0, 3.62, 1.95), c); p.box(1.8, 0.5, 1.4, 0, 1.75, 2, d);
    for (const x of [-0.7, 0.7]) p.box(0.24, 0.13, 0.05, x, 3.5, 2.8, 0xfff6d8); p.put(new THREE.CylinderGeometry(0.08, 0.09, 0.18, 8).translate(0.7, 3.8, 1.4), 0xf08a1c);
    p.put(new THREE.CylinderGeometry(0.17, 0.17, 4.2, 10).rotateX(Math.PI / 2 - 0.12).translate(-1.55, 3.2, -1.5), pale); // the pipe it empties through
    p.box(0.9, 0.6, 1.5, 0, 1, 2.8, d); p.box(4.9, 0.1, 1, 0, 0.3, 3.9, c); p.box(4.9, 0.9, 0.1, 0, 0.75, 3.45, c); for (const x of [-2.45, 2.45]) p.box(0.08, 0.8, 1.7, x, 0.6, 4.2, c);
    p.rod([-2.4, 0.55, 3.8], [2.4, 0.55, 3.8], 0.16, 0x9aa0a6, 10); p.rod([-2.4, 1.05, 4.6], [2.4, 1.05, 4.6], 0.05, d);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, y = 1.05 + Math.sin(a) * 0.55, z = 4.6 + Math.cos(a) * 0.55; p.rod([-2.35, y, z], [2.35, y, z], 0.03, 0xd9b45a, 5); for (const x of [-2.3, 0, 2.3]) p.rod([x, 1.05, 4.6], [x, y, z], 0.02, d, 4); }
  },
  trailer(p) { // a flat trailer with round bales of straw
    const w = 0x8a6a48, d = 0x2a2b2d; for (const x of [-1, 1]) for (const z of [-0.95, -0.05]) p.wheel(0.4, 0.24, x * 0.95, z, 0xa8322a);
    p.box(2.3, 0.12, 5, 0, 0.92, 0, w); for (const x of [-0.6, 0.6]) p.box(0.12, 0.2, 4.9, x, 0.77, 0, d); p.rod([-0.6, 0.72, 2.4], [0, 0.55, 3.7], 0.05, d); p.rod([0.6, 0.72, 2.4], [0, 0.55, 3.7], 0.05, d); p.rod([0, 0, 3.5], [0, 0.6, 3.5], 0.04, d);
    for (const z of [-2.45, 2.45]) { for (const x of [-1, 0, 1]) p.box(0.07, 1.1, 0.07, x, 1.5, z, w); p.box(2.2, 0.1, 0.05, 0, 1.9, z, w); p.box(2.2, 0.1, 0.05, 0, 1.45, z, w); }
    for (const z of [-1.55, 0, 1.55]) { p.put(new THREE.CylinderGeometry(0.72, 0.72, 2.1, 18).rotateZ(Math.PI / 2).translate(0, 1.7, z), 0xcfae5e); for (const x of [-1.06, 1.06]) for (const r of [0.55, 0.32]) p.put(new THREE.TorusGeometry(r, 0.02, 4, 18).rotateY(Math.PI / 2).translate(x, 1.7, z), 0x9d7f3c); }
  },
  plough(p) {
    p.box(0.14, 0.16, 2.9, 0, 0.85, 0, p.c); p.box(0.9, 0.1, 0.1, 0, 0.85, 1.4, p.c); p.rod([-0.4, 0.85, 1.4], [0, 1.4, 1.3], 0.04, p.c); p.rod([0.4, 0.85, 1.4], [0, 1.4, 1.3], 0.04, p.c);
    for (let k = 0; k < 4; k++) { const z = -1.2 + k * 0.75; p.box(0.07, 0.6, 0.1, 0.05, 0.55, z, p.c); p.put(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 8, 1, true, 0, 1.2).rotateZ(1.3).rotateY(0.5).translate(-0.1, 0.42, z), 0xa9b0b6); p.put(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 8, 1, true, 0, 1.2).scale(-1, 1, 1).rotateZ(1.3).rotateY(0.5).translate(-0.1, 0.42, z), 0xa9b0b6); }
  },
  churns(p) { // the milk stand by the road, with its churns
    p.box(2.2, 0.12, 1.1, 0, 0.82, 0, 0x8d7a62); for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) p.box(0.12, 0.8, 0.12, x, 0.4, z, 0x7a6852); p.box(1, 0.08, 0.35, 0.3, 0.4, 0.75, 0x8d7a62); for (const x of [-0.1, 0.7]) p.box(0.08, 0.4, 0.3, x, 0.2, 0.75, 0x7a6852);
    for (const [x, z] of [[-0.72, 0], [-0.25, 0.12], [0.24, -0.05], [0.7, 0.1]]) { const at = (r0, r1, h, y) => p.put(new THREE.CylinderGeometry(r1, r0, h, 14).translate(x, 0.88 + y, z), 0xb9c0c6); at(0.17, 0.17, 0.42, 0.21); at(0.17, 0.1, 0.12, 0.48); at(0.1, 0.11, 0.08, 0.58); at(0.13, 0.12, 0.05, 0.64); for (const k of [-1, 1]) p.put(new THREE.TorusGeometry(0.06, 0.012, 4, 8).translate(x + k * 0.18, 1.3, z), 0x8a9198); }
  },
  pots(p) { // lobster pots in a stack, a coil of rope and a few buoys
    const pot = (x, y, z) => { for (const k of [-0.36, 0, 0.36]) p.put(new THREE.TorusGeometry(0.24, 0.02, 4, 8, Math.PI).rotateY(Math.PI / 2).translate(x + k, y + 0.06, z), 0xa9855a); for (let j = 0; j < 7; j++) { const a = j / 6 * Math.PI; p.box(0.76, 0.02, 0.035, x, y + 0.06 + Math.sin(a) * 0.25, z + Math.cos(a) * 0.25, 0xa9855a); } p.box(0.76, 0.04, 0.5, x, y + 0.03, z, 0x8a6a48); p.put(new THREE.CylinderGeometry(0.2, 0.2, 0.68, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(x, y + 0.06, z), 0x3c4a44); };
    for (const [x, y, z] of [[-0.42, 0, 0], [0.42, 0, 0], [-0.42, 0, 0.56], [0.42, 0, 0.56], [-0.38, 0.33, 0.25], [0.44, 0.33, 0.3], [0.02, 0.66, 0.28]]) pot(x, y, z);
    p.gear();
  },
  crates(p) { // fish boxes in stacks, a coil of rope and buoys
    [[-0.55, 0, 3], [0.35, 0.1, 2], [-0.1, 0.62, 1]].forEach(([x, z, n], j) => { for (let k = 0; k < n; k++) { const y = k * 0.27, c = [0x2f6aa8, 0xe9e4d6, 0xc8641e][(j + k) % 3]; p.box(0.8, 0.03, 0.46, x, y + 0.03, z, c); for (const e of [-1, 1]) { p.box(0.8, 0.25, 0.03, x, y + 0.14, z + e * 0.22, c); p.box(0.03, 0.25, 0.46, x + e * 0.39, y + 0.14, z, c); } } });
    p.gear();
  },
  rack(p) { // the frame nets hang to dry on, with their floats
    for (const x of [-2.6, 0, 2.6]) { p.rod([x, -0.3, 0], [x, 2.15, 0], 0.055, 0x7f7364); p.rod([x, 0, 0.7], [x, 1.5, 0], 0.035, 0x7f7364); } p.rod([-2.85, 2.1, 0], [2.85, 2.1, 0], 0.045, 0x7f7364);
    for (let k = 0; k < 15; k++) p.put(ball(0.07, 0.05, 0.05, -2.5 + k * 0.357, 2.13 - 0.1 * Math.abs(Math.sin(k * 0.9)), 0.08, 6), k % 3 ? 0xe07a2a : 0xf4f0e4);
  },
  boat(p) { // a rowing boat on two trestles, keel up
    p.put(hullGeo(1.45, 0.62, 4.1).rotateZ(Math.PI).translate(0, 1.15, 0), p.c); for (const z of [-1.1, 1]) { p.box(1.5, 0.1, 0.12, 0, 0.58, z, 0x8a6a48); for (const x of [-0.6, 0.6]) p.box(0.1, 0.6, 0.12, x, 0.28, z, 0x8a6a48); }
  }
};
const DOUBLE = ["tractor", "oldTractor", "cafe", "boat", "plough"]; // seen from both sides
function propShape(kind, c, roof) {
  const key = [kind, c, !!T.winter && (kind === "bench" || kind === "tub")].join(); if (propGeo[key]) return propGeo[key];
  const l = [], put = (g, col) => l.push([g, col]), up = new THREE.Vector3(0, 1, 0);
  const p = { c, roof, snow: !!T.winter, put, box: (w, h, d, x, y, z, col) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), col), torus: (r, t, col, x, y, z) => put(new THREE.TorusGeometry(r, t, 5, 20).rotateY(Math.PI / 2).translate(x, y, z), col),
    rod: (a, b, r, col, seg = 7) => { const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), n = D.length(), g = new THREE.CylinderGeometry(r, r, n, seg); g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, D.normalize()))); g.translate(A.x + D.x * n / 2, A.y + D.y * n / 2, A.z + D.z * n / 2); put(g, col); },
    wheel: (R, w, x, z, rim) => { // a farm tyre with its lugs, and a dished rim
      const s = Math.sign(x); put(tyreGeo(R * 0.95, w).translate(x, R, z), 0x1d1e20); const n = Math.round(R * 20);
      for (let k = 0; k < n; k++) for (const e of [-1, 1]) put(new THREE.BoxGeometry(w * 0.52, R * 0.09, R * 0.09).rotateY(e * 0.6).translate(e * w * 0.24, R * 0.95, 0).rotateX((k + (e > 0 ? 0.5 : 0)) / n * Math.PI * 2).translate(x, R, z), 0x1d1e20);
      put(new THREE.CylinderGeometry(R * 0.62, R * 0.62, w * 0.55, 18).rotateZ(Math.PI / 2).translate(x, R, z), rim); put(new THREE.CylinderGeometry(R * 0.2, R * 0.24, w * 0.35, 10).rotateZ(-s * Math.PI / 2).translate(x + s * w * 0.3, R, z), 0x55595e); } };
  p.gear = () => {
    for (let k = 0; k < 4; k++) put(new THREE.TorusGeometry(0.24, 0.035, 5, 14).rotateX(Math.PI / 2).translate(1.2, 0.04 + k * 0.06, 0.3), 0x3f7ab0);
    [0xf0701c, 0xf4f0e4, 0xd8302a].forEach((c, k) => put(ball(0.17, 0.2, 0.17, 1.15 + (k % 2) * 0.34, 0.2, -0.2 + k * 0.05 - (k > 1 ? 0.34 : 0), 9), c));
  };
  PROPS[kind](p); const g = mergeGeo(l); if (kind === "plough") g.translate(0, -0.22, 0); // (its shares in the ground)
  l.forEach((q) => q[0].dispose()); g.computeBoundingSphere(); return (propGeo[key] = g);
}

// is this point on the town's pavement? (no grass there)
function pavedAt(x, z) {
  const d = roadDist(x, z) - W / 2; if (d < PAVE_IN - 0.3 || d > PAVE_OUT + 0.3) return false;
  // the nearest sample, as roadDist() found it just now (going through half the road for every tuft of grass was most of a town's building)
  const i = roadDist.at ? roadDist.at() : nearest(x, z, 0, M / 2), s = S[i], side = (x - s.x) * s.nx + (z - s.z) * s.nz > 0 ? 1 : -1;
  return !!cityK[i] && d > paveIn(side) - 0.3 && life.fronts.some((f) => f.town && f.side === side && (f.x - x) ** 2 + (f.z - z) ** 2 < 280);
}

// The farms' lanes, out to the tarmac: laid before the fields, so none is sown there. list: [{ x, z, rot, i, b }, …], b metres from the farm's middle to where the verge begins
function placeLanes(list, add) {
  for (const f of list) {
    const y0 = groundY(f.x, f.z), c = Math.cos(f.rot), q = Math.sin(f.rot), to = (p, a) => [f.x + a * c + p * q, f.z - a * q + p * c];
    const g = driveStrip({ x: f.x, z: f.z, i: f.i, to, y0 }, -3, f.b, 0, 4.4, false, true), m = add(new THREE.Mesh(g, mat(0xb8ab93, { tex: "gravel", side: THREE.DoubleSide }))); m.position.set(f.x, y0, f.z); m.receiveShadow = true; m.name = "farmLane";
  }
}

function* placeLived({ clear, keep, sm, crowdAt, wet }, add) {
  const many = {}, signs = [], own = ownRnd(T.seed * 17 + 5), winter = !!T.winter, near = [];
  life.lived = []; life.props = many;
  // put down a thing of a kind; col goes over its white parts, c is worked into its shape
  const put = (kind, x, z, rot, { col, c, y = groundY(x, z), roof } = {}) => { const k = kind + (c ?? ""); (many[k] = many[k] || { kind, c, roof, at: [] }).at.push([x, y, z, rot, col ?? 0xffffff]); };
  // is a box hx × hz free there, at least `road` metres from the road's edge, and off what stands there already? Then it is taken
  yield; const take = (kind, x, z, rot, hx, hz, road) => {
    const r = Math.hypot(hx, hz), c = Math.cos(rot), s = Math.sin(rot); let lo = 1e9, hi = -1e9;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const px = x + a * hx * c + b * hz * s, pz = z - a * hx * s + b * hz * c, y = groundY(px, pz); lo = Math.min(lo, y); hi = Math.max(hi, y); if (roadDist(px, pz) < W / 2 + road || waterAt(px, pz) != null) return false; }
    if (hi - lo > 0.25 + r * 0.22) return false;
    for (const o of obstacles) {
      const dx = x - o.x, dz = z - o.z; if (dx * dx + dz * dz > (o.r + r + 0.2) ** 2) continue;
      if (o.hx === undefined) { const a = Math.max(0, Math.abs(dx * c - dz * s) - hx), b = Math.max(0, Math.abs(dx * s + dz * c) - hz); if (Math.hypot(a, b) < o.r + 0.15) return false; continue; }
      const C = Math.cos(o.rot), Q = Math.sin(o.rot), d = Math.abs(Math.cos(rot - o.rot)), e = Math.abs(Math.sin(rot - o.rot)); // two boxes: apart along one of the four sides
      if (Math.abs(dx * C - dz * Q) < o.hx + hx * d + hz * e + 0.1 && Math.abs(dx * Q + dz * C) < o.hz + hx * e + hz * d + 0.1 && Math.abs(dx * c - dz * s) < hx + o.hx * d + o.hz * e + 0.1 && Math.abs(dx * s + dz * c) < hz + o.hx * e + o.hz * d + 0.1) return false;
    }
    const o = { x, z, r, kind, hx, hz, rot }; obstacles.push(o); life.lived.push(o); return true;
  };

  // along the town's streets a pavement of stone slabs before the houses, with a kerb
  yield; if (T.city) for (const k of [-1, 1]) {
    const pos = [], uv = [], idx = [], side = life.fronts.filter((f) => f.town && f.side === k), from = paveIn(k), N = Math.round((PAVE_OUT - from) / 1.2) + 1; let last = -2;
    yield; for (let i = 0; i <= M; i++) {
      if (!side.some((f) => { const d = Math.abs(f.i - i % M); return Math.min(d, M - d) < sm(11); })) continue;
      const s = S[i % M]; yield; for (let j = 0; j <= N; j++) { const o = W / 2 + from + Math.max(0, j - 1) / (N - 1) * (PAVE_OUT - from), x = s.x + s.nx * k * o, z = s.z + s.nz * k * o; pos.push(x, groundY(x, z) + (j ? 0.09 : -0.3), z); uv.push(i * T.len / (T.fin || M) / 2.4, o / 2.4); }
      const n = pos.length / 3 - N - 1; yield; if (last === i - 1) for (let j = 0; j < N; j++) { const a = n + j, b = a - N - 1; idx.push(b, b + 1, a, a, b + 1, a + 1); } last = i;
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (g.attributes.normal.getY(3) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); } // its upper side up
    const m = add(new THREE.Mesh(g, winter ? mat(0xdde5ee, { tex: "snow", tm: 2.2 }) : mat(0xb4aea4, { map: pavingTex(), roughness: 0.95 }))); m.receiveShadow = true; m.name = "pavement";
  }

  // before each house: a shop with its sign and awning, or a bench, bicycles and flowers
  const BIKES = [0x3a6ea8, 0xb8322a, 0x3f7a4a, 0xe0b23a, 0x8fc0c0, 0x4a4e54];
  yield; life.fronts.forEach((f, n) => {
    const c = Math.cos(f.rot), q = Math.sin(f.rot), to = (a, b) => [f.x + a * c + b * q, f.z - a * q + b * c], k = f.k, watched = crowdAt(f.i, f.side), step = Math.abs(groundY(...to(0, f.b + 1)) - f.y);
    const shop = f.town ? own() < 0.5 : f.shop && own() < 0.4, what = Math.floor(own() * SHOPS.length), road = f.town ? 9.4 : 4.4;
    if (shop && step < 1) {
      const sign = (w, h, t, a, y, b) => { const g = signGeo(what, w, h, t); g.rotateY(f.rot); const [x, z] = to(a, b); g.translate(x, f.y + y, z); signs.push(g); };
      if (f.town) { const s = f.s; sign(5, 0.62, 0.12, 2.66, 3.32 * s, f.b + 0.07); sign(0.1, 0.42, 1.5, -3.95, 3.75 * s, f.b + 0.85); if (!winter && step < 0.55) { const [x, z] = to(2.66, f.b + 0.05); put("awning", x, z, f.rot, { c: AWNING[what % 4], y: f.y + 2.98 * s }); } }
      else { sign(2.7 * k, 0.46 * k, 0.1, 0, 2.98 * k, f.b + 0.08); sign(0.1, 0.4, 1.2, 3 * k, 3 * k, f.b + 0.7); }
    }
    if (watched || step > 0.9) return;
    const b = (d) => f.b + d, thing = (kind, a, d, hx, hz, mk, o = {}) => { const [x, z] = to(a, b(d)), rot = f.rot + (o.turn || 0); if (take(mk, x, z, f.rot, hx, hz, road)) { put(kind, x, z, rot, o); return true; } };
    const row = (a) => { // two to four bicycles side by side, their front wheels to the wall; in winter kick-sleds
      const many = 2 + Math.floor(own() * 3), [x, z] = to(a, b(1.15)), h = groundY(x, z); if (!take("parked", x, z, f.rot, many * 0.3, 0.95, road)) return;
      for (let j = 0; j < many; j++) { const [bx, bz] = to(a + (j - (many - 1) / 2) * 0.6, b(1.15 + own() * 0.15)); put(winter ? "sled" : "bike", bx, bz, f.rot + Math.PI + (own() - 0.5) * 0.12, { col: winter ? 0xa8322a : BIKES[Math.floor(own() * BIKES.length)], y: h + (f.town ? 0.09 : 0) }); }
    }, up = (a, d) => { const [x, z] = to(a, b(d)); return groundY(x, z) + (f.town ? 0.09 : 0); };
    if (f.town) {
      if (shop && (what === 0 || what === 5 || what === 9) && !winter) for (const a of [1.2, 4.4]) thing("cafe", a, 1.6, 1.05, 0.5, "rail", { y: up(a, 1.6), col: 0xffffff });
      else if (own() < 0.6) row(4.6);
      if (own() < 0.55) thing("bench", -5.6, 0.75, 0.95, 0.3, "rail", { y: up(-5.6, 0.75) });
      if (shop || own() < 0.3) for (const a of [f.door - 1.25, f.door + 1.25]) thing("tub", a, 0.6, 0.36, 0.36, "rail", { y: up(a, 0.6) });
    } else {
      if (own() < 0.4) row(1.95 * k); if (own() < 0.4) thing("bench", -2.1 * k, 0.6, 0.95, 0.3, "rail");
      if (own() < 0.5) thing("tub", -1.1 * k, 1.1, 0.36, 0.36, "rail");
      // beside it, where people live off the sea: nets, pots and a boat on land
      if ((T.surf || (T.boathouses && T.sea)) && own() < 0.7) { const a = 6.3 * k * (n % 2 ? 1 : -1), w = n % 3; if (w === 0) net(...to(a, f.b - 1), f.rot + Math.PI / 2, 5); else if (w === 1) thing(catchKind(), a, -1.5, 1.6, 0.85, "rail"); else boat(...to(a, f.b - 2.6), f.rot + 0.1, 5); }
    }
  });
  function net(x, z, rot, road) { if (take("rail", x, z, rot, 2.9, 0.4, road)) { put("rack", x, z, rot); near.push([x, groundY(x, z), z, rot]); return true; } }
  function boat(x, z, rot, road) { const l = [0xf0ede5, 0x2f5b8a, 0x8a2a22]; if (take("rail", x, z, rot, 0.75, 2.05, road)) put("boat", x, z, rot, { c: l[Math.floor(own() * 3)] }); }

  // the farms: their machines in the yard, the milk stand where the lane meets the road
  const PAINT = [0xa8322a, 0x2f5f9a, 0x3f7a4a, 0xc8641e], METAL = "parked";
  yield; const farm = (f, spots, n) => { // spots: { tractor: [a, b, turn], … } round the farm's middle, +b to the road
    const c = Math.cos(f.rot), q = Math.sin(f.rot), size = { tractor: [1.12, 2.2], oldTractor: [0.8, 1.45], combine: [2.5, 4.6], trailer: [1.2, 2.9], plough: [0.6, 1.55], churns: [1.15, 0.9] };
    for (const [kind, a, b, turn] of spots) { const x = f.x + a * c + b * q, z = f.z - a * q + b * c, rot = f.rot + turn, [hx, hz] = size[kind]; if (take(kind === "churns" ? "rail" : METAL, x, z, rot, hx, hz, 6)) put(kind, x, z, rot, { c: kind === "oldTractor" ? 0x9aa1a6 : kind === "churns" || kind === "trailer" ? undefined : PAINT[(n + (kind === "plough" ? 2 : 0)) % 4], roof: 0xe9e2cf }); }
  };
  yield; life.farms.forEach((f, n) => farm(f, [n % 3 === 0 ? ["combine", -6.2, 3.5, 0.06] : ["tractor", -7.6, -3, 0.15], n % 3 === 0 ? ["tractor", 7.4, -5.5, -0.2] : ["trailer", 7.8, -4.2, 0.08], n % 2 ? ["oldTractor", -4.2, 7.5, 0.5] : ["plough", 8, 9, 0.3], ["churns", 4.6, f.b - 1.4, 0]], n));
  // beside a pasture a tractor with a trailer or a plough
  yield; life.pastures.forEach((f, n) => {
    for (const k of [25, -25, 30, -30, 36, -36].map((a) => n % 2 ? a : -a)) {
      const c = Math.cos(f.rot), q = Math.sin(f.rot), a = k, spot = (b) => clear(f.x + a * c + b * q, f.z - a * q + b * c, 1.5), e = (f.i + Math.round(-a * f.side / (T.len / (T.fin || M))) + M) % M;
      if (!spot(0) || !spot(6) || wet[e] || crowdAt(e, f.side)) continue;
      const before = life.lived.length; farm(f, n % 3 === 2 ? [["combine", a, 1, 0.1]] : [["tractor", a, 5, 0.1], [n % 2 ? "plough" : "trailer", a + 1, -1.4, 0.05]], n); farm(f, [["churns", a, PEN_Z + 4.4, 0]], n); if (life.lived.length > before) { for (const [b, r] of [[0, 6], [8, 5], [16, 4]]) keep.push({ x: f.x + a * c + b * q, z: f.z - a * q + b * c, r }); break; } // (and a view of it from the road)
    }
  });
  life.nets = near; finishLived(add, signs, 0);
}
// where the boathouses stand (built later than the rest): nets, pots and buoys beside them
function placeFishing(add) {
  const many = life.props = {}, own = ownRnd(T.seed * 19 + 3), nets = life.nets = [];
  life.huts.forEach((h, n) => {
    const c = Math.cos(h.rot), q = Math.sin(h.rot);
    for (const [kind, a, b, turn, hx, hz] of [[n % 2 ? "rack" : "boat", 0.8, n % 4 < 2 ? 5.4 : -5.4, n % 2 ? 0 : Math.PI / 2, n % 2 ? 2.9 : 0.75, n % 2 ? 0.4 : 2.05], [catchKind(), 1, n % 4 < 2 ? -4.8 : 4.8, 0, 1.6, 0.85]]) {
      const x = h.x + a * c + b * q, z = h.z - a * q + b * c, rot = h.rot + turn, r = Math.hypot(hx, hz), y = groundY(x, z), C = Math.cos(rot), Q = Math.sin(rot);
      if ([-1, 0, 1].some((e) => [-1, 1].some((g) => { const px = x + e * hx * C + g * hz * Q, pz = z - e * hx * Q + g * hz * C; return waterAt(px, pz) != null || Math.abs(groundY(px, pz) - y) > 0.8 || roadDist(px, pz) < W / 2 + 8; })) || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < (o.hx === undefined ? o.r : Math.min(o.hx, o.hz)) + r * 0.75)) continue;
      const o = { x, z, r, kind: "rail", hx, hz, rot }; obstacles.push(o); life.lived.push(o);
      const col = kind === "boat" ? [0xf0ede5, 0x2f5b8a, 0x8a2a22][Math.floor(own() * 3)] : undefined; (many[kind + (col ?? "")] = many[kind + (col ?? "")] || { kind, c: col, at: [] }).at.push([x, y, z, rot, 0xffffff]); if (kind === "rack") nets.push([x, y, z, rot]);
    }
  });
  finishLived(add, [], 1);
}

// Draws what was put down: many of a kind as instances (sight.js draws only those near), a few as meshes of their own
function finishLived(add, signs) {
  // (a material of their own for the instances, each with a colour: three.js r128 mixes up one that is used with and without)
  const mats = {}, look = (kind, col, n) => { const two = DOUBLE.includes(kind), k = [two, col, n].join(); return (mats[k] = mats[k] || mat(col, { vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.6 })); };
  const few = (geo, m, [x, y, z, rot], name) => { const o = add(new THREE.Mesh(geo, m)); o.position.set(x, y, z); o.rotation.y = rot; o.castShadow = o.receiveShadow = true; o.name = name; life.far.push(o); };
  for (const { kind, c, roof, at } of Object.values(life.props)) {
    const geo = propShape(kind, c, roof);
    if (at.length >= 24) crowdOf(add, geo, look(kind, 0xffffff, 1), at).name = kind; else for (const a of at) few(geo, look(kind, a[4], 0), a, kind);
  }
  if (life.nets.length) { // the nets themselves: a mesh of threads you see through, hanging in folds
    if (!propGeo.net) { const g = new THREE.PlaneGeometry(5.2, 1.75, 40, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), u = 0.5 - p.getY(i) / 1.75; p.setXYZ(i, x, 1.2 + p.getY(i) - 0.1 * Math.abs(Math.sin(x * 2.5)) + 0.12 * u * Math.sin(x * 3.1), 0.06 + u * 0.12 * Math.sin(x * 9) + u * 0.15); } g.computeVertexNormals(); propGeo.net = g; }
    if (!propGeo.netTex) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"); g.strokeStyle = "#fff"; g.lineWidth = 7; g.beginPath(); for (const k of [-64, 0, 64]) { g.moveTo(k, 0); g.lineTo(k + 64, 64); g.moveTo(k + 64, 0); g.lineTo(k, 64); } g.stroke(); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(34, 11); propGeo.netTex = t; }
    const m = new THREE.MeshStandardMaterial({ color: 0x4f7a68, map: propGeo.netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 1 }); for (const n of life.nets) { few(propGeo.net, m, n, "net"); life.far[life.far.length - 1].castShadow = false; }
  }
  if (signs.length) { const lit = !!T.lamps, t = shopSigns(), g = mergeGeo(signs), m = add(new THREE.Mesh(g, mat(0xffffff, { map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: lit ? 0.6 : 0, roughness: 0.7 }))); m.name = "shopSigns"; m.castShadow = true; }
  life.props = {}; life.nets = [];
}
// called for every picture: the few big things only within PROP_FAR metres
function stepLived() { for (const o of life.far) o.visible = Math.hypot(o.position.x - camera.position.x, o.position.z - camera.position.z) < PROP_FAR; }
// @license-end
