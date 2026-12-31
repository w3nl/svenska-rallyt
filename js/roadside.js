// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: what stands beside every country road: a kilometre post at every kilometre of the race, direction signs
// to the nearest of the game's other places (the real way and distance) and bus shelters. Every level has them by itself.
// Called last from buildWorld(), after everything else has its place; it never uses rnd(), and no obstacle depends on a setting.

const KM_OFF = 2.4, WAY_OFF = 3.4;   // metres from the road's edge
const WAY_AT = [0.045, 0.5];         // where to start looking for room for a direction sign, as a lap fraction …
const BUS_AT = [0.2, 0.7];           // … and for a bus shelter
const SIGN_BLUE = "#1c4f9c", GREY_UV = [0.02, 0.02]; // (every sign's picture has a grey corner for its posts and back)

// the nearest other places from here: [{ key, km, turn }], turn 0 straight on, 1 to the right, −1 to the left of heading (tx, tz)
function wayTo(key, tx, tz) {
  const a = PLACES[key]; if (!a) return [];
  return Object.keys(PLACES).filter((k) => k !== key && LEVELS[k]).map((k) => {
    const b = PLACES[k], leg = tripLeg(key, k), north = b[0] - a[0], east = (b[1] - a[1]) * Math.cos((a[0] + b[0]) / 2 * Math.PI / 180);
    let d = Math.atan2(east, north) - Math.atan2(-tx, tz); d = Math.atan2(Math.sin(d), Math.cos(d)); // (x runs west)
    return { key: k, km: leg.km, turn: Math.abs(d) < 0.8 ? 0 : Math.sign(d) };
  }).sort((p, q) => p.km - q.km).slice(0, 3);
}
// a sign's picture: w × h points, white on blue in a white frame, and a grey corner
function wayTex(w, h, draw) {
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = w; c.height = h;
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.fillStyle = SIGN_BLUE; g.fillRect(7, 7, w - 14, h - 14);
  g.fillStyle = g.strokeStyle = "#fff"; g.textBaseline = "middle"; draw(g);
  g.fillStyle = "#8f979d"; g.fillRect(0, h - 6, 24, 6); const m = new THREE.CanvasTexture(c); m.anisotropy = 4; return m;
}
// the sign as one mesh: its face w × h metres with its middle at y, on posts at the places xs; it faces +z
function postSign(w, h, y, xs) {
  const grey = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, GREY_UV[0], GREY_UV[1] * 0.5); return g; };
  return mergeGeo([[new THREE.PlaneGeometry(w, h).translate(0, y, 0.035)], [grey(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.03).translate(0, y, 0.015))],
    ...xs.map((x) => [grey(new THREE.CylinderGeometry(0.04, 0.04, y + h / 2 + 0.4, 6).translate(x, (y + h / 2 - 0.4) / 2, -0.03))])]);
}
function busShelter() { // open towards +z, a bench inside
  const l = [], box = (w, h, d, x, y, z, c, rx = 0) => l.push([new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c]);
  const red = 0x8c2f24, white = 0xece8de, roof = T.winter ? 0xf2f6fa : 0x35383c;
  box(3, 0.7, 2, 0, -0.25, 0.1, 0x8d8a84);
  for (let k = 0; k < 14; k++) box(0.19, 2.15 + (k % 2) * 0.004, 0.05 + (k % 2) * 0.02, -1.3 + k * 0.2, 1.17, -0.75, red);
  for (const x of [-1.38, 1.38]) { for (let k = 0; k < 7; k++) box(0.05 + (k % 2) * 0.02, 2.2, 0.19, x, 1.2, -0.62 + k * 0.2, red); for (const z of [-0.77, 0.72]) box(0.12, 2.3, 0.12, x, 1.25, z, white); }
  box(2.9, 0.16, 0.1, 0, 2.33, 0.72, white); box(3.3, 0.09, 2.05, 0, 2.52, 0, roof, 0.1); box(2.4, 0.06, 0.38, 0, 0.55, -0.5, 0xb98d5a);
  for (const x of [-0.95, 0.95]) box(0.07, 0.45, 0.3, x, 0.3, -0.5, 0x5a4a3a);
  return mergeGeo(l);
}

// bare(i, k): sample i has no room on side k (js/bends.js)
function* placeRoadside(bare, movable, add) {
  const R = filmRoad(), step = T.len / (T.fin || M), out = (life.roadside = { km: [], ways: [], bus: [] }); let room = roomNow();
  // the driver's right; [x, z] so far from the road's edge
  const side = (s) => Math.sign(-s.tz * s.nx + s.tx * s.nz) || 1, at = (s, k, off) => [s.x + s.nx * k * (W / 2 + off), s.z + s.nz * k * (W / 2 + off)];
  const stand = (geo, map, i, k, off, r) => {
    const s = S[i], [x, z] = at(s, k, off), m = add(new THREE.Mesh(geo, signMat(map)));
    m.position.set(x, heightAt(x, z, i), z); m.rotation.y = Math.atan2(-s.tx - s.nx * k * 0.2, -s.tz - s.nz * k * 0.2); m.castShadow = true;
    const o = { x, z, r, kind: "pole" }; movable(o, m); obstacles.push(o); return o;
  };
  for (let km = 1; km * 1000 < T.len - 150; km++) {
    const i0 = R.len.findIndex((l) => l >= km * 1000); if (i0 < 0) break;
    for (const d of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { // a post within some metres of its kilometre, or none
      const i = i0 + Math.round(d / step), s = S[i]; if (!s) continue; const k = side(s);
      if (bare(i, k) || !room(...at(s, k, KM_OFF), 0.4)) continue;
      const map = wayTex(128, 128, (g) => { g.textAlign = "center"; g.font = "700 76px Rubik, Arial, sans-serif"; g.fillText(km, 64, 58); g.font = "500 26px Rubik, Arial, sans-serif"; g.fillText("km", 64, 104); });
      const o = stand(postSign(0.62, 0.62, 1.35, [0]), map, i, k, KM_OFF, 0.16); o.km = km; out.km.push({ km, i, o }); break;
    }
    yield;
  }
  // from u on, the first place within a tenth of the way where ok(i, k) says yes
  const find = (u, ok) => { for (let i = Math.round(u * M), n = Math.min(M, i + Math.round(M / 10)); i < n; i += 2) if (!T.fin || i < T.fin) { const k = side(S[i]); if (!bare(i, k) && ok(i, k)) return [i, k]; } return null; };
  for (const u of WAY_AT) {
    const f = find(u, (i, k) => room(...at(S[i], k, WAY_OFF), 1.65)), list = f && wayTo(level, S[f[0]].tx, S[f[0]].tz); if (!f || !list.length) continue;
    const map = wayTex(592, 288, (g) => list.forEach(({ key, km, turn }, n) => {
      const y = 54 + n * 90; g.save(); g.translate(48, y); g.rotate(turn * Math.PI / 2); g.beginPath(); for (const [a, b] of [[0, -28], [24, 0], [8, 0], [8, 28], [-8, 28], [-8, 0], [-24, 0]]) g.lineTo(a, b); g.closePath(); g.fill(); g.restore();
      g.font = "500 64px Rubik, Arial, sans-serif"; g.textAlign = "left"; g.fillText(LEVELS[key].name, 90, y + 4, 350); g.textAlign = "right"; g.fillText(km, 572, y + 4);
    }));
    const o = stand(postSign(3.3, 1.6, 2, [-1.15, 1.15]), map, f[0], f[1], WAY_OFF, 1); out.ways.push({ i: f[0], list, o }); yield;
  }
  room = roomNow();
  // no shelter in a bend: it would stand in the way of what you look at
  const straight = (i) => { const a = S[Math.max(0, i - Math.round(25 / step))], b = S[Math.min(M - 1, i + Math.round(25 / step))]; return a.tx * b.tx + a.tz * b.tz > 0.97; };
  // (as every building: more than four metres from the tarmac)
  let geo = null; const paint = mat(0xffffff, { vertexColors: true, roughness: 0.8 });
  for (const u of BUS_AT) {
    let off = 0; const f = find(u, (i, k) => straight(i) && [5.9, 6.8].some((o) => { // level ground, dry and open
      const s = S[i], [x, z] = at(s, k, o); if (!room(x, z, 2.2) || !room(x + s.tx * 3.2, z + s.tz * 3.2, 0.5)) return false;
      const y = groundY(x, z); for (const a of [-1.6, 1.6]) for (const b of [-1, 1.2]) { const p = x + s.tx * a + s.nx * k * b, q = z + s.tz * a + s.nz * k * b; if (Math.abs(groundY(p, q) - y) > 0.28 || waterAt(p, q) != null) return false; }
      off = o; return !inPit(x, z);
    }));
    if (!f) continue;
    const [i, k] = f, s = S[i], [x, z] = at(s, k, off), rot = Math.atan2(-s.nx * k, -s.nz * k), m = add(new THREE.Mesh(geo || (geo = busShelter()), paint));
    m.position.set(x, groundY(x, z), z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; m.name = "busShelter";
    const o = { x, z, r: Math.hypot(1.5, 0.9), kind: "house", hx: 1.5, hz: 0.9, rot }; obstacles.push(o);
    const map = wayTex(128, 160, (g) => { // the stop's own sign: a bus from the side
      g.fillRect(22, 40, 84, 56); g.fillStyle = SIGN_BLUE; for (let a = 0; a < 3; a++) g.fillRect(29 + a * 25, 48, 20, 20); g.fillStyle = "#fff"; for (const a of [42, 86]) { g.beginPath(); g.arc(a, 98, 11, 0, 7); g.fill(); }
      g.textAlign = "center"; g.font = "600 30px Rubik, Arial, sans-serif"; g.fillText("BUSS", 64, 132);
    });
    const j = Math.max(0, Math.min(M - 1, i + Math.round(3.2 / step))), p = stand(postSign(0.5, 0.62, 2.05, [0]), map, j, k, Math.min(off, KM_OFF + 0.4), 0.14); out.bus.push({ i, o, p }); yield;
  }
}
// @license-end
