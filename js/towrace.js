// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the caravan race (the championship `caravan` in cup.js, `tow` there). Everyone pulls a painted
// caravan, you too, also when you never bought one. Yours is the one of caravan.js, with everything it does. The
// opponents' are simpler, as their cars are (rivals.js): each follows its car's tow ball, swings when it is hit or its
// car slides, and turns over when that gets too much; then it lies on the road for everyone (caravan.js: stepWreck()).
// Whoever comes in without a caravan is placed behind everyone who still has one.

const TOW_GAP = 7;        // metres between the places on the grid: room for a caravan behind every car
const VAN_FIRM = 0.62;    // the opponents take a bend at so much of what would lift a caravan's wheel
const VAN_CLEAR = 25;     // seconds after which a wreck out of your sight (VAN_SEEN metres) is taken off the road
const VAN_SEEN = 90;
const TOW_PAINTS = [0xe2571e, 0xd6407f, 0x2f7fb8, 0xe8b521, 0x3f9a58, 0x7d4fa3, 0xc8252f, 0x25a3a0]; // the opponents' in the order of the grid, and then yours

function towCup(run) { return !!run && !!CUPS[run.key].tow; }
function towRace() { return !netOn() && towCup(st.cup); }
// your car's parts in such a race: the caravan is lent, and nothing else is in its place
function towParts(p) { return towRace() ? { ...p, caravan: 1, camper: 0, off: p.off.filter((id) => id !== "caravan") } : p; }
function towDef(def) { const c = Object.assign({}, def); hitchUp(c); return c; }
// how it is painted: a colour of its own (k: an opponent's place in the list, else yours) and the car's number
function towPaint(def, k = CUP_FOES) { return { num: def.num, col: TOW_PAINTS[k % TOW_PAINTS.length] }; }
const vanOn = (r) => !!(r.van && !r.van.off); // this opponent still pulls it
// how much longer its car is with it, and what of it is on the road: as somebody on the road (roadUsers() in rivals.js)
function vanTail(r) { return vanOn(r) ? BALL_OUT + r.van.V.bar + r.van.V.len : 0; }
function vanUser(r) {
  const v = r.van; if (!v || v.gone) return null;
  const to = v.V.bar + v.V.len / 2, x = v.off ? v.o.x : v.hx - Math.sin(v.h) * to, z = v.off ? v.o.z : v.hz - Math.cos(v.h) * to, i = nearest(x, z, v.idx, 40);
  const R = rivalRoad(), m = S[i], d = (x - m.x) * m.nx + (z - m.z) * m.nz, a = v.h - R.ang[i], side = Math.abs(Math.sin(a)) * v.V.len / 2 + Math.abs(Math.cos(a)) * v.V.wid / 2 + 1.1;
  if (Math.abs(d) > W) return null;
  return { s: R.len[i] + (x - m.x) * m.tx + (z - m.z) * m.tz, d, v: v.off ? v.vx * m.tx + v.vz * m.tz : r.v, side: v.off ? Math.min(side, W / 2 - 1.4 + Math.abs(d)) : side, own: v.off ? null : r };
}

// ---------- hitching ----------
function placeVan(r, k) {
  const p = towPaint(r.def, k), v = r.van = Object.assign(buildCaravan(r.def.tow.kind, r.def.tow.tint, p), { m: r.def.tow.m, off: false, a: 0, aw: 0, roll: 0, rollV: 0, load: 0, vy: 0, w: 0, idx: r.i, told: 0, down: 0 });
  v.plateM.map = plateTex(r.def.plate || regNo(r.def.name)); scene.add(v.root);
  const b = r.def.len / 2 + BALL_OUT; v.h = r.h; v.hx = r.x - Math.sin(r.h) * b; v.hz = r.z - Math.cos(r.h) * b; v.hvx = v.hvz = 0;
  v.x = v.tx = v.hx - Math.sin(r.h) * v.L; v.z = v.tz = v.hz - Math.cos(r.h) * v.L; v.idx = nearest(v.x, v.z, r.i, 40); v.y = v.gy = heightAt(v.x, v.z, v.idx); keepCaravan(v);
}
function clearVan(r) { if (!r.van) return; dropVan(r.van); scene.remove(r.van.root); disposeTree(r.van.root); r.van = null; }
function dropVan(v) { if (v.o) { const i = v.list.indexOf(v.o); if (i >= 0) v.list.splice(i, 1); v.o = v.list = null; } }

// ---------- on the road ----------
// in step(), after stepRivals() and your own car: every opponent's caravan after its car
function stepVans(dt) {
  if (!RIVALS.length || !RIVALS[0].van) return;
  for (const r of RIVALS) {
    const v = r.van; if (!v || v.gone) continue;
    keepCaravan(v);
    if (v.off) {
      stepWreck(v, dt); v.down += dt;
      // cleared away once you cannot see it, so that a road never stays blocked
      if (v.down > VAN_CLEAR && Math.hypot(v.x - st.x, v.z - st.z) > VAN_SEEN) { dropVan(v); v.gone = true; v.root.visible = false; }
      continue;
    }
    const b = r.def.len / 2 + BALL_OUT, hx = r.x - Math.sin(r.h) * b, hz = r.z - Math.cos(r.h) * b;
    v.hvx = (hx - v.hx) / dt; v.hvz = (hz - v.hz) / dt; v.hx = hx; v.hz = hz;
    // the axle comes after the ball, never folded further than its corner allows
    const speed = Math.min(60, Math.hypot(v.hvx, v.hvz)), h0 = v.base == null ? r.h : v.base; let base = Math.atan2(hx - v.tx, hz - v.tz);
    const turn = (p) => Math.atan2(Math.sin(p), Math.cos(p)), fold = turn(base - r.h); if (Math.abs(fold) > TOW_FOLD) base = r.h + Math.sign(fold) * TOW_FOLD;
    v.tx = hx - Math.sin(base) * v.L; v.tz = hz - Math.cos(base) * v.L; v.base = base;
    // its swing: a slide of the car or a push starts it, and the faster it goes the longer it lasts
    if (r.skid > 0 && !v.slid) v.aw += (r.skidTo || 0.3) * 2.6; v.slid = r.skid > 0;
    const was = v.aw; v.aw += (-13 * v.a - (0.5 + 2 * Math.max(0, 1 - speed / 30)) * v.aw) * dt; v.a = Math.max(-0.9, Math.min(0.9, v.a + v.aw * dt));
    v.h = base + v.a; v.w = turn(base - h0) / dt + v.aw;
    v.x = hx - Math.sin(v.h) * v.L; v.z = hz - Math.cos(v.h) * v.L; v.idx = nearest(v.x, v.z, v.idx, 40);
    const g = heightAt(v.x, v.z, v.idx), up = Math.max(-20, Math.min(20, (g - v.gy) / dt)); v.gy = g;
    if (T.jumps && T.jumps.length) { v.vy -= JUMP_FALL * dt; v.y += v.vy * dt; if (v.y <= g) { v.y = g; v.vy = up; } else v.y = Math.min(v.y, g + JUMP_AIR); } else v.y = g;
    // tipping, as yours does: half of the pull counts, the tyres give way for the rest
    const side = speed * turn(base - h0) / dt - (speed > 6 ? v.L * (v.aw - was) / dt * 0.5 : 0); v.load += (Math.max(-20, Math.min(20, side)) - v.load) * Math.min(1, dt * 10);
    const hw = v.hw, hc = v.hc;
    if (v.roll || Math.abs(v.load) * hc > TIP_G * hw || Math.abs(v.rollV) > 0.3) {
      const s = Math.sign(v.roll) || Math.sign(v.rollV) || Math.sign(v.load), p = Math.abs(v.roll), cs = Math.cos(p), sn = Math.sin(p);
      v.rollV += s * (s * v.load * (hc * cs + hw * sn) - TIP_G * (hw * cs - hc * sn)) / (hw * hw + hc * hc + 0.8) * dt; v.roll += v.rollV * dt;
      if (v.roll * s <= 0) v.roll = v.rollV = 0;
      if (Math.abs(v.roll) > TIP_OVER) loseVan(r);
    }
  }
}
// turned over: it breaks off and lies on the road, and its car goes on light, but has lost its place
function loseVan(r) {
  const v = r.van; wreckCaravan(v, true, r.v); v.down = 0; r.def = Object.assign({}, r.def, r.def.tow.free, { tow: null }); rivalSkill(r);
  const far = Math.hypot(v.x - st.x, v.z - st.z); if (far < 80) hitSound("metal", 1 - far / 100);
  if (mode === "race" && !r.done) caravanSays("vanOver", { name: r.name });
}
// somebody's push: (nx, nz) points into the caravan, j is how hard, at (px, pz), and depth how far they are in each other
function pushVan(r, nx, nz, j, px, pz, depth) {
  const v = r.van, rx = px - v.hx, rz = pz - v.hz, arm = rz * nx - rx * nz, I = v.m * (v.K + v.d * v.d), c = Math.cos(v.h), q = Math.sin(v.h), u = (nx * c - nz * q) * j / v.m;
  v.a += Math.max(-0.05, Math.min(0.05, arm * depth / Math.max(4, arm * arm))); v.aw += Math.max(-2.5, Math.min(2.5, arm * j / I));
  if (Math.abs(u) > 1.2) v.rollV -= Math.max(-2.6, Math.min(2.6, u * 0.32)); // it trips over its own tyres
  if (j) { const M0 = v.m + (r.def.kg || 1100); bumpRival(r, nx * j / M0, nz * j / M0, 0, 0, 0); }
}
// your car against their caravans (collideStep()): push is impulse() with your car, note what to do with a hit
function hitVans(body, push, note) {
  for (const r of RIVALS) {
    if (!vanOn(r)) continue;
    const v = r.van, to = v.V.bar + v.V.len / 2, x = v.hx - Math.sin(v.h) * to, z = v.hz - Math.cos(v.h) * to, dx = x - st.x, dz = z - st.z, rr = body.a + v.V.len / 2 + 1;
    if (dx * dx + dz * dz > rr * rr || Math.abs(v.y - st.y) > 1.8) continue;
    const ct = contactBox(st.x, st.z, st.h, body.a, body.b, x, z, v.h, v.V.len / 2, v.V.wid / 2); if (!ct) continue;
    const j = push(ct, body, MATERIAL.car, v.m, v.hvx - v.w * Math.cos(v.h) * to, v.hvz + v.w * Math.sin(v.h) * to);
    st.x += ct.nx * ct.depth; st.z += ct.nz * ct.depth; pushVan(r, -ct.nx, -ct.nz, j, ct.px, ct.pz, ct.depth); if (j > 0) note(j, ct);
  }
}
// and your caravan against theirs (hitCaravan())
function hitVanVan(own, x, z, note) {
  for (const r of RIVALS) {
    if (!vanOn(r)) continue;
    const v = r.van, to = v.V.bar + v.V.len / 2, ox = v.hx - Math.sin(v.h) * to, oz = v.hz - Math.cos(v.h) * to, dx = ox - x, dz = oz - z, rr = (own.V.len + v.V.len) / 2 + 1; if (dx * dx + dz * dz > rr * rr) continue;
    const ct = contactBox(x, z, own.h, own.V.len / 2, own.V.wid / 2, ox, oz, v.h, v.V.len / 2, v.V.wid / 2); if (!ct) continue;
    const j = nudgeCaravan(own, ct, MATERIAL.car, v.m, v.hvx, v.hvz); pushVan(r, -ct.nx, -ct.nz, j, ct.px, ct.pz, ct.depth); if (j) note(j, ct);
  }
}
// two opponents side by side: a car and a caravan, or two caravans, slide apart as two cars do (stepRivals())
function partVans(lap, dt) {
  const parts = (r) => { const u = vanOn(r) && vanUser(r); return u ? [[r.s, r.d, 0], [u.s, u.d, 0.22]] : [[r.s, r.d, 0]]; }, all = RIVALS.map(parts);
  for (let a = 0; a < RIVALS.length; a++) for (let b = a + 1; b < RIVALS.length; b++) for (const [s, d, wide] of all[a]) for (const [s2, d2, wide2] of all[b]) {
    if (!wide && !wide2) continue; // (two cars: there already)
    const p = RIVALS[a], q = RIVALS[b], g = roadGap(s, s2, lap), dd = d2 - d, over = 1.95 + wide + wide2 - Math.abs(dd); if (Math.abs(g) > 5 || over <= 0) continue;
    const k = (dd < 0 ? -1 : 1) * Math.min(over / 2, 1.5 * dt); p.d -= k; q.d += k;
    const back = g > 0 ? p : q, front = g > 0 ? q : p; if (back.v > front.v) back.v = Math.max(front.v, back.v - 12 * dt);
  }
}
// draws them, after their cars (drawRivals())
function drawVans(alpha, dt) {
  for (const r of RIVALS) { const v = r.van; if (!v || v.gone) continue; r.mesh.group.updateMatrix(); drawTow(v, r.mesh.group.matrix, r.def.len, r.brake || 0, alpha, dt); }
}
// the number in a round field, as on the car's doors
const vanNumbers = {};
function vanNumber(num) {
  if (vanNumbers[num]) return vanNumbers[num];
  const e = document.createElement("canvas"); e.width = e.height = 128; const c = e.getContext("2d");
  c.fillStyle = "#fff"; c.beginPath(); c.arc(64, 64, 61, 0, 7); c.fill(); c.fillStyle = "#111"; c.font = "800 70px Rubik, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(num, 64, 69);
  const q = new THREE.CanvasTexture(e); q.anisotropy = 4; return (vanNumbers[num] = q);
}
// @license-end
