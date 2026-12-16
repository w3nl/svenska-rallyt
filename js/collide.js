// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: collisions. The car is a box with mass and spin (st.w), not a circle: what you hit, and where
// on the car you hit it, decides what happens. A hit off the car's centre turns it round; a tree or a post stops
// you hard, a house is a wall you scrape along, a snowbank or the water's edge swallows the speed, a snowman or a
// hay bale is light and is knocked away, and another car shares the momentum with you by both cars' masses.
// Everything runs in the fixed step (collideStep() from stepCar()), so it is the same on every device.

// e: bounce (restitution), mu: friction along the surface, m: mass in kg (Infinity: it does not move),
// fx: what you see and hear
const MATERIAL = {
  tree: { e: 0.12, mu: 0.7, m: Infinity, fx: "wood" },
  post: { e: 0.2, mu: 0.5, m: Infinity, fx: "wood" },
  rock: { e: 0.25, mu: 0.35, m: Infinity, fx: "stone" },
  house: { e: 0.08, mu: 0.25, m: Infinity, fx: "wall" },
  elk: { e: 0.15, mu: 0.5, m: Infinity, fx: "thud" },
  person: { e: 0.02, mu: 0.8, m: Infinity, fx: "thud" },
  snowbank: { e: 0, mu: 0.95, m: Infinity, fx: "snow" },
  water: { e: 0, mu: 0.95, m: Infinity, fx: "splash" },
  snowman: { e: 0.05, mu: 0.4, m: 90, fx: "snow" },
  hay: { e: 0.1, mu: 0.5, m: 260, fx: "hay" },
  car: { e: 0.3, mu: 0.3, m: 1100, fx: "metal" }
};
const FX_COLOUR = { wood: 0xc9a77c, stone: 0xb9b2a6, wall: 0xb7a48c, thud: 0xc9b48f, snow: 0xffffff, splash: 0xd6ecf7, hay: 0xe9d68a, metal: 0xd9d2c4 };

// the car's box: half length and half width, its mass and its moment of inertia about the vertical axis
function carBody(c) {
  const a = c.len / 2, b = c.wid / 2, m = c.kg || 1100;
  return { a, b, m, I: m * (c.len * c.len + c.wid * c.wid) / 12 };
}

// One contact between the car (centre x, z, heading h, box a × b) and an obstacle: a circle or a box (house).
// Returns { nx, nz (from the obstacle towards the car), depth, px, pz (the point of contact) } or null.
function contactCircle(x, z, h, a, b, cx, cz, r) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  const dx = cx - x, dz = cz - z, lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
  if (Math.abs(lx) > b + r || Math.abs(lz) > a + r) return null;
  const qx = Math.max(-b, Math.min(b, lx)), qz = Math.max(-a, Math.min(a, lz));
  const px = x + rx * qx + fx * qz, pz = z + rz * qx + fz * qz;
  let ex = px - cx, ez = pz - cz, d = Math.hypot(ex, ez);
  if (d >= r) return null;
  if (d < 1e-6) { // the centre is inside the car: push out along the nearest side
    const sx = b - Math.abs(lx), sz = a - Math.abs(lz);
    if (sx < sz) { ex = -rx * Math.sign(lx || 1); ez = -rz * Math.sign(lx || 1); return { nx: ex, nz: ez, depth: r + sx, px, pz }; }
    ex = -fx * Math.sign(lz || 1); ez = -fz * Math.sign(lz || 1); return { nx: ex, nz: ez, depth: r + sz, px, pz };
  }
  return { nx: ex / d, nz: ez / d, depth: r - d, px, pz };
}

// box against box: the car's corners and side midpoints inside the other box, and the other box's corners inside
// the car; the deepest one wins
function contactBox(x, z, h, a, b, ox, oz, oh, oa, ob) {
  let best = null;
  const pointsOf = (X, Z, H, A, B) => {
    const fx = Math.sin(H), fz = Math.cos(H), rx = Math.cos(H), rz = -Math.sin(H), out = [];
    for (const [u, v] of [[-B, -A], [B, -A], [-B, A], [B, A], [0, -A], [0, A], [-B, 0], [B, 0]]) out.push([X + rx * u + fx * v, Z + rz * u + fz * v]);
    return out;
  };
  // a point inside box (X, Z, H, A, B): the way out along its nearest side, in world terms
  const inside = (px, pz, X, Z, H, A, B) => {
    const fx = Math.sin(H), fz = Math.cos(H), rx = Math.cos(H), rz = -Math.sin(H);
    const dx = px - X, dz = pz - Z, u = dx * rx + dz * rz, v = dx * fx + dz * fz;
    const su = B - Math.abs(u), sv = A - Math.abs(v);
    if (su <= 0 || sv <= 0) return null;
    return su < sv ? { nx: rx * Math.sign(u || 1), nz: rz * Math.sign(u || 1), depth: su } : { nx: fx * Math.sign(v || 1), nz: fz * Math.sign(v || 1), depth: sv };
  };
  for (const [px, pz] of pointsOf(x, z, h, a, b)) { // a car point inside the obstacle: push the car out
    const c = inside(px, pz, ox, oz, oh, oa, ob);
    if (c && (!best || c.depth > best.depth)) best = { nx: c.nx, nz: c.nz, depth: c.depth, px, pz };
  }
  for (const [px, pz] of pointsOf(ox, oz, oh, oa, ob)) { // an obstacle corner inside the car: push the car away from it
    const c = inside(px, pz, x, z, h, a, b);
    if (c && (!best || c.depth > best.depth)) best = { nx: -c.nx, nz: -c.nz, depth: c.depth, px, pz };
  }
  return best;
}

// The impulse at a contact: the car (mass m, inertia I) and the other body (mass M, moving at ovx, ovz) push each
// other along the normal, with bounce e and friction mu along the surface. Changes st.vx, st.vz, st.w; returns the
// normal impulse (0 when they were already moving apart).
function impulse(ct, body, mtl, M, ovx = 0, ovz = 0) {
  const rx = ct.px - st.x, rz = ct.pz - st.z;
  // velocity of the car's contact point (turning adds w × r), relative to the other body
  let vx = st.vx + st.w * rz - ovx, vz = st.vz - st.w * rx - ovz;
  const vn = vx * ct.nx + vz * ct.nz;
  if (vn >= 0) return 0;
  const invM = M === Infinity ? 0 : 1 / M, rn = rz * ct.nx - rx * ct.nz;
  const j = -(1 + mtl.e) * vn / (1 / body.m + rn * rn / body.I + invM);
  st.vx += ct.nx * j / body.m; st.vz += ct.nz * j / body.m; st.w += rn * j / body.I;
  // friction along the surface, at most mu times the push
  vx = st.vx + st.w * rz - ovx; vz = st.vz - st.w * rx - ovz;
  const tx = vx - (vx * ct.nx + vz * ct.nz) * ct.nx, tz = vz - (vx * ct.nx + vz * ct.nz) * ct.nz, tl = Math.hypot(tx, tz);
  if (tl > 1e-4) {
    const ux = tx / tl, uz = tz / tl, rt = rz * ux - rx * uz;
    const jt = Math.max(-mtl.mu * j, -tl / (1 / body.m + rt * rt / body.I + invM));
    st.vx += ux * jt / body.m; st.vz += uz * jt / body.m; st.w += rt * jt / body.I;
  }
  return j;
}

// one fixed step of collisions for your car; returns the strongest hit { j, fx } (or null) for the effects
function collideStep(dt) {
  const body = carBody(C);
  const reach = body.a + 1;
  let hit = null;
  const note = (j, fx, ct) => {
    if (!hit || j > hit.j) hit = { j, fx, x: ct.px, z: ct.pz };
  };
  for (const o of obstacles) {
    if (o.knocked) continue;
    const dx = o.x - st.x, dz = o.z - st.z, rr = (o.r + reach);
    if (dx * dx + dz * dz > rr * rr) continue; // too far away to touch
    const ct = o.hx ? contactBox(st.x, st.z, st.h, body.a, body.b, o.x, o.z, o.rot, o.hz, o.hx)
      : contactCircle(st.x, st.z, st.h, body.a, body.b, o.x, o.z, o.r);
    if (!ct) continue;
    const mtl = MATERIAL[o.kind] || MATERIAL.tree;
    const M = o.m || mtl.m;
    if (M === Infinity) {
      st.x += ct.nx * ct.depth; st.z += ct.nz * ct.depth; // out of the obstacle
      const j = impulse(ct, body, mtl, Infinity);
      if (j > 0) note(j, mtl.fx, ct);
    } else {
      // something light: it takes the push and flies off; you lose as much speed as its mass takes
      const j = impulse(ct, body, mtl, M);
      if (j > 0) {
        knock(o, -ct.nx * j / M, -ct.nz * j / M, st.w);
        note(j, mtl.fx, ct);
      }
    }
  }
  // the other players' cars: both share the momentum by their masses; each side moves itself half the overlap
  for (const id in NET.peers) {
    const p = NET.peers[id], g = p.mesh && p.mesh.group;
    if (!g || !g.visible || !p.cur) continue;
    const oc = CARS[p.car] || CARS[0], ob = carBody(oc);
    const dx = g.position.x - st.x, dz = g.position.z - st.z, rr = body.a + ob.a + 0.5;
    if (dx * dx + dz * dz > rr * rr) continue;
    const ct = contactBox(st.x, st.z, st.h, body.a, body.b, g.position.x, g.position.z, g.rotation.y, ob.a, ob.b);
    if (!ct) continue;
    st.x += ct.nx * ct.depth / 2; st.z += ct.nz * ct.depth / 2;
    // their velocity: as they last sent it, plus the push we already gave them (until their own position shows it)
    const k = p.kick || { vx: 0, vz: 0 };
    const j = impulse(ct, body, MATERIAL.car, ob.m, Math.sin(g.rotation.y) * p.cur.v + k.vx, Math.cos(g.rotation.y) * p.cur.v + k.vz);
    if (j > 0) {
      note(j, "metal", ct);
      // show them being pushed right away; their own game pushes their car too, and its next positions take over
      p.kick = { vx: k.vx - ct.nx * j / ob.m, vz: k.vz - ct.nz * j / ob.m, ox: k.ox || 0, oz: k.oz || 0, t: performance.now() };
    }
  }
  stepDebris(dt);
  return hit;
}

// ---------- things you knock over ----------
function knock(o, vx, vz, spin) {
  o.knocked = true;
  o.vx = vx; o.vz = vz; o.vy = Math.min(6, Math.hypot(vx, vz) * 0.35); o.spin = spin * 0.5 + (Math.hypot(vx, vz) > 0 ? 2 : 0);
  o.tip = 0;
  o.dirx = Math.hypot(vx, vz) > 1e-3 ? vx / Math.hypot(vx, vz) : 1; o.dirz = Math.hypot(vx, vz) > 1e-3 ? vz / Math.hypot(vx, vz) : 0;
}
function stepDebris(dt) {
  for (const o of obstacles) {
    if (!o.knocked || !o.mesh || o.rest) continue;
    const m = o.mesh;
    o.x += o.vx * dt; o.z += o.vz * dt;
    o.vy -= 9.8 * dt; m.position.y = Math.max(o.y0, m.position.y + o.vy * dt);
    if (m.position.y <= o.y0) { o.vy = 0; const k = Math.exp(-3 * dt); o.vx *= k; o.vz *= k; }
    m.position.x = o.x; m.position.z = o.z;
    // it tips over, away from the car, and spins a little
    o.tip = Math.min(Math.PI / 2, o.tip + dt * 4);
    m.rotation.set(o.base.rx, o.base.ry + (o.turn = (o.turn || 0) + o.spin * dt), o.base.rz);
    m.rotateOnWorldAxis(new THREE.Vector3(o.dirz, 0, -o.dirx), o.tip * (o.kind === "hay" ? 0.3 : 1));
    if (Math.hypot(o.vx, o.vz) < 0.05 && o.tip >= Math.PI / 2 && o.vy === 0) o.rest = true;
  }
}
// a new race puts everything back where it stood
function resetDebris() {
  for (const o of obstacles) {
    if (!o.base) continue;
    o.knocked = false; o.rest = false; o.turn = 0; o.tip = 0;
    o.x = o.base.x; o.z = o.base.z;
    o.mesh.position.set(o.base.x, o.base.y, o.base.z);
    o.mesh.rotation.set(o.base.rx, o.base.ry, o.base.rz);
  }
}
// remember a movable obstacle's mesh and where it stands
function movable(o, mesh) {
  o.mesh = mesh; o.y0 = mesh.position.y;
  o.base = { x: o.x, z: o.z, y: mesh.position.y, rx: mesh.rotation.x, ry: mesh.rotation.y, rz: mesh.rotation.z };
  return o;
}

// what you see, hear and feel: a cloud in the colour of what you hit, a sound, and the controller's rumble
function hitEffects(hit, carMass) {
  const dv = hit.j / carMass; // how much speed the hit took, in m/s
  if (dv < 1.2) return;
  const s = Math.min(1, dv / 15);
  const col = FX_COLOUR[hit.fx] || 0xffffff, n = 2 + Math.round(s * 8);
  for (let i = 0; i < n; i++) puff(hit.x + (Math.random() - 0.5) * 1.2, hit.z + (Math.random() - 0.5) * 1.2, 0.8 + s, col);
  hitSound(hit.fx, s);
  rumble(Math.min(1, 0.25 + s), 80 + s * 160);
}
// @license-end
