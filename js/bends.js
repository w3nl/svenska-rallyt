// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the marking of sharp bends, so that one reads at a glance: boards with a yellow arrow along the outside
// and, in the very sharpest and where the land falls away or there is water, a steel guard rail. They follow the co-driver's own reading of the
// road (roadBends() in codriver.js), so a new level has them by itself. Called last from buildWorld(), after everything
// else has its place, so nothing else moves; it never uses rnd(), and no obstacle depends on a setting.

const BEND_GRADE = 3;    // the co-driver's 0 (hairpin) … 3 get boards
const BEND_GAP = 11;     // metres between two boards
const BOARD_OFF = 2.9, RAIL_OFF = 2.3; // metres from the road's edge
const RAIL_GRADE = 1, RAIL_DROP = 1.2; // a rail in the very sharpest bends, and where the land up to 9 m out lies this much below the road

let arrowMap = null;
// the board: a yellow arrow head on blue, pointing to the right
function arrowTex() {
  if (arrowMap) return arrowMap;
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = c.height = 128;
  g.fillStyle = "#1c4f9c"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#ffcb05";
  g.beginPath(); for (const [x, y] of [[26, 8], [66, 8], [108, 64], [66, 120], [26, 120], [68, 64]]) g.lineTo(x, y); g.closePath(); g.fill();
  arrowMap = new THREE.CanvasTexture(c); arrowMap.anisotropy = 4; return arrowMap;
}

// skip(i, k): nothing at sample i on side k (1 along the normal, −1): a bridge, a drive, a crowd …
function* placeBends({ skip, poleRow }, add) {
  const R = filmRoad(), boards = { "1": [], "-1": [] }, rails = [];
  // is there room for a thing of radius r at (x, z), off all that stands there already?
  const near = cellsOf(obstacles.slice(), (o) => o.r + 1.5), room = (x, z, r) => {
    for (const o of near(x, z, 0)) {
      const dx = x - o.x, dz = z - o.z;
      if (o.hx === undefined) { if (dx * dx + dz * dz < (o.r + r) ** 2) return false; continue; }
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); if (Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - o.hx), Math.max(0, Math.abs(dx * s + dz * c) - o.hz)) < r) return false;
    }
    return true;
  };
  for (const b of roadBends(R)) {
    yield; if (b.grade > BEND_GRADE) continue;
    const s0 = S[b.i0], k = Math.sign(-b.dir * (s0.tz * s0.nx - s0.tx * s0.nz)) || 1; // the outside
    let next = R.len[b.i0] + 3, run = [];
    const close = () => { if (run.length > 3) rails.push(run); run = []; };
    for (let i = b.i0; i <= b.i1 && i < M; i++) {
      const s = S[i], at = (off) => [s.x + s.nx * k * (W / 2 + off), s.z + s.nz * k * (W / 2 + off)];
      if (skip(i, k)) { close(); continue; }
      const [fx, fz] = at(9), [nx, nz] = at(5), [rx, rz] = at(RAIL_OFF), [x, z] = at(BOARD_OFF);
      if ((b.grade <= RAIL_GRADE || s.y - Math.min(groundY(fx, fz), groundY(nx, nz)) > RAIL_DROP || waterAt(fx, fz) != null) && room(rx, rz, 0.7)) run.push([rx, rz, s.y, i, k]); else close();
      if (R.len[i] < next || !room(x, z, 0.5)) continue;
      next = R.len[i] + BEND_GAP; // facing who comes, turned a little to the road; dir > 0 bends to the driver's left
      boards[b.dir].push([x, z, Math.max(groundY(x, z), s.y - 0.5), Math.atan2(-s.tx - s.nx * k * 0.35, -s.tz - s.nz * k * 0.35)]);
    }
    close();
  }
  const steel = mat(0x9aa2a8, { roughness: 0.45, metalness: 0.6 });
  for (const d of [1, -1]) {
    if (!boards[d].length) continue;
    const face = new THREE.PlaneGeometry(1.14, 1.14), uv = face.attributes.uv; if (d > 0) for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const back = new THREE.BoxGeometry(1.2, 1.2, 0.03); face.translate(0, 0, 0.02);
    poleRow(boards[d], [[new THREE.CylinderGeometry(0.04, 0.04, 1.9, 6).translate(0, 0, -0.06), steel, 0.95], [back, steel, 1.5], [face, mat(0xffffff, { map: arrowTex(), roughness: 0.5, emissive: 0xffffff, emissiveMap: arrowTex(), emissiveIntensity: 0.3 }), 1.5]], 0.16); // (reflecting, so also clear in the shade)
  }
  if (rails.length) placeRails(rails, add);
  life.bends = { boards, rails };
}

// the guard rails: a W-shaped band on posts, its ends bent down into the ground, drawn as one mesh, solid a piece at a time
function placeRails(rails, add) {
  const parts = [], SEC = [[0, 0.45], [0.05, 0.5], [0.05, 0.55], [0, 0.6], [0, 0.63], [0.05, 0.68], [0.05, 0.73], [0, 0.78]], E = SEC.length;
  for (const run of rails) {
    const pos = [], idx = [], n = run.length;
    run.forEach(([x, z, y, i, k], q) => {
      const s = S[i], down = q === 0 || q === n - 1 ? 0.55 : 0;
      for (const [o, h] of SEC) pos.push(x - s.nx * k * o, y + h - down, z - s.nz * k * o);
      if (q % 2 && !down) parts.push([new THREE.BoxGeometry(0.1, 1.3, 0.12).rotateY(Math.atan2(s.tx, s.tz)).translate(x + s.nx * k * 0.08, y + 0.1, z + s.nz * k * 0.08), 0xc8ced2]);
      if (!q) return;
      for (let e = 0; e < E - 1; e++) { const a = (q - 1) * E + e, b = q * E + e; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const [px, pz] = run[q - 1], L = Math.hypot(x - px, z - pz);
      obstacles.push({ x: (x + px) / 2, z: (z + pz) / 2, r: Math.hypot(0.1, L / 2 + 0.05) + 0.05, kind: "guard", hx: 0.1, hz: L / 2 + 0.05, rot: Math.atan2(x - px, z - pz) });
    });
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); parts.push([g, 0xffffff]);
  }
  const m = add(new THREE.Mesh(mergeGeo(parts), mat(0xb4bcc2, { vertexColors: true, roughness: 0.42, metalness: 0.5, side: THREE.DoubleSide }))); m.castShadow = m.receiveShadow = true; m.name = "guardrail";
}
// @license-end
