// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: collisions. The car is a box with mass and spin (st.w), not a circle: what you hit, and where
// on the car you hit it, decides what happens. A hit off the car's centre turns it round; a tree or a post stops
// you hard, a house is a wall you scrape along, a snowbank or the water's edge swallows the speed, a snowman or a
// hay bale is light and is knocked away, and another car shares the momentum with you by both cars' masses.
// Everything runs in the fixed step (collideStep() from stepCar()), so it is the same on every device.

// e: bounce (restitution), mu: friction along the surface, m: mass in kg (Infinity: it does not move),
// fx: what you see and hear, dmg: how much a hit with it bends the car (1: a tree or a rock; a straw bale or a
// snowbank gives way and leaves the car almost whole)
const MATERIAL = {
  tree: { e: 0.12, mu: 0.7, m: Infinity, fx: "wood", dmg: 1 },
  post: { e: 0.2, mu: 0.5, m: Infinity, fx: "wood", dmg: 0.8 },
  rock: { e: 0.25, mu: 0.35, m: Infinity, fx: "stone", dmg: 1 },
  house: { e: 0.08, mu: 0.25, m: Infinity, fx: "wall", dmg: 1 },
  wall: { e: 0.1, mu: 0.18, m: Infinity, fx: "wall", dmg: 0.8 }, // a tunnel's wall or a cutting's rock face: you scrape along it
  elk: { e: 0.1, mu: 0.5, m: 450, fx: "thud", dmg: 3, shove: true }, // a moose (a reindeer is lighter: its own m): it gives and staggers, so less speed is taken than by a tree, but it comes over the bonnet: much damage for the speed taken
  person: { e: 0.02, mu: 0.8, m: Infinity, fx: "thud", dmg: 0.3 }, // out of reach behind the straw bales
  snowbank: { e: 0, mu: 0.95, m: Infinity, fx: "snow", dmg: 0.2 },
  water: { e: 0, mu: 0.95, m: Infinity, fx: "splash", dmg: 0 },
  straw: { e: 0.02, mu: 0.9, m: Infinity, fx: "hay", dmg: 0.15 }, // the square straw bales in front of the spectators
  rail: { e: 0.15, mu: 0.5, m: Infinity, fx: "wood", dmg: 0.6 }, // the rail fence behind the spectators
  guard: { e: 0.1, mu: 0.18, m: Infinity, fx: "metal", dmg: 0.5 }, // a steel guard rail (js/bends.js): you scrape along it
  snowman: { e: 0.05, mu: 0.4, m: 90, fx: "snow", dmg: 0.15 },
  hay: { e: 0.1, mu: 0.5, m: 260, fx: "hay", dmg: 0.2 },
  pole: { e: 0.1, mu: 0.3, m: 18, fx: "wood", dmg: 0.3 }, // road posts and snow poles: they fall over (bridge railings are "post")
  fence: { e: 0.1, mu: 0.4, m: 70, fx: "wood", dmg: 0.5 }, // a piece of the wooden fence: it breaks out and falls
  train: { e: 0.1, mu: 0.3, m: Infinity, fx: "metal", dmg: 1 }, // the ore train (js/rail.js): nothing stops it, you are pushed aside
  caravan: { e: 0.1, mu: 0.4, m: 800, fx: "metal", dmg: 0.5, shove: true }, // one that broke off your car and lies there (js/caravan.js; its own m)
  parked: { e: 0.15, mu: 0.35, m: Infinity, fx: "metal", dmg: 0.6 }, // the car on a drive (js/homes.js), handbrake on
  car: { e: 0.3, mu: 0.3, m: 1100, fx: "metal", dmg: 0.6 }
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

// box against box (separating axes): the side along which the boxes overlap least gives the way out and the depth;
// the point of contact is the middle of the area where they overlap, so a straight hit on the middle of a wall
// pushes straight back and only an off-centre hit turns the car. Works for any overlap, also when no corner of
// either box lies inside the other (two cars crossing).
function boxCorners(X, Z, H, A, B) {
  const fx = Math.sin(H), fz = Math.cos(H), rx = Math.cos(H), rz = -Math.sin(H);
  return [[-B, -A], [B, -A], [B, A], [-B, A]].map(([u, v]) => [X + rx * u + fx * v, Z + rz * u + fz * v]);
}
// the part of polygon `poly` inside the convex polygon `clip` (Sutherland-Hodgman)
function clipPolygon(poly, clip) {
  let area = 0;
  for (let i = 0; i < clip.length; i++) { const p = clip[i], q = clip[(i + 1) % clip.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const sg = area < 0 ? -1 : 1;
  let out = poly;
  for (let i = 0; i < clip.length && out.length; i++) {
    const p = clip[i], q = clip[(i + 1) % clip.length], ex = q[0] - p[0], ez = q[1] - p[1];
    const side = (c) => sg * (ex * (c[1] - p[1]) - ez * (c[0] - p[0]));
    const input = out; out = [];
    for (let k = 0; k < input.length; k++) {
      const a = input[k], b = input[(k + 1) % input.length], sa = side(a), sb = side(b);
      if (sa >= 0) out.push(a);
      if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
  }
  return out;
}
function contactBox(x, z, h, a, b, ox, oz, oh, oa, ob) {
  const axes = [[Math.sin(h), Math.cos(h)], [Math.cos(h), -Math.sin(h)], [Math.sin(oh), Math.cos(oh)], [Math.cos(oh), -Math.sin(oh)]];
  const half = (H, A, B, nx, nz) => A * Math.abs(Math.sin(H) * nx + Math.cos(H) * nz) + B * Math.abs(Math.cos(H) * nx - Math.sin(H) * nz);
  const dx = x - ox, dz = z - oz;
  let best = null;
  for (const [nx, nz] of axes) {
    const d = dx * nx + dz * nz, depth = half(h, a, b, nx, nz) + half(oh, oa, ob, nx, nz) - Math.abs(d);
    if (depth <= 0) return null; // a gap along this axis: they do not touch
    if (!best || depth < best.depth) { const s = d < 0 ? -1 : 1; best = { nx: nx * s, nz: nz * s, depth }; }
  }
  // the middle of the overlap (area centroid; the corner average when it is a sliver)
  const poly = clipPolygon(boxCorners(x, z, h, a, b), boxCorners(ox, oz, oh, oa, ob));
  let A2 = 0, cx = 0, cz = 0, mx = 0, mz = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], c = p[0] * q[1] - q[0] * p[1];
    A2 += c; cx += (p[0] + q[0]) * c; cz += (p[1] + q[1]) * c; mx += p[0]; mz += p[1];
  }
  if (!poly.length) { best.px = (x + ox) / 2; best.pz = (z + oz) / 2; }
  else if (Math.abs(A2) > 1e-6) { best.px = cx / (3 * A2); best.pz = cz / (3 * A2); }
  else { best.px = mx / poly.length; best.pz = mz / poly.length; }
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
  const note = (j, fx, ct, mtl) => {
    damage(j / body.m, mtl ? mtl.dmg : 0.6, ct, body);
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
    if (mtl.shove) {
      // an animal: heavy, but it gives: both share the momentum by their masses and the overlap, and it staggers
      // aside (o.sx, o.sz: an offset from its walk that it walks back out of, stepShoves()). Only on this screen.
      const share = M / (M + body.m);
      st.x += ct.nx * ct.depth * share; st.z += ct.nz * ct.depth * share;
      const j = impulse(ct, body, mtl, M, o.svx || 0, o.svz || 0);
      o.sx = (o.sx || 0) - ct.nx * ct.depth * (1 - share); o.sz = (o.sz || 0) - ct.nz * ct.depth * (1 - share);
      o.x -= ct.nx * ct.depth * (1 - share); o.z -= ct.nz * ct.depth * (1 - share);
      if (j > 0) {
        o.svx = (o.svx || 0) - ct.nx * j / M; o.svz = (o.svz || 0) - ct.nz * j / M;
        o.stagger = Math.min(1, (o.stagger || 0) + j / M / 4);
        note(j, mtl.fx, ct, mtl);
      }
    } else if (M === Infinity) {
      st.x += ct.nx * ct.depth; st.z += ct.nz * ct.depth; // out of the obstacle
      const j = impulse(ct, body, mtl, Infinity, o.vx || 0, o.vz || 0); // (the ore train moves)
      if (j > 0) note(j, mtl.fx, ct, mtl);
    } else {
      // something light: it takes the push and flies off; you lose as much speed as its mass takes
      const j = impulse(ct, body, mtl, M);
      if (j > 0) {
        knock(o, -ct.nx * j / M, -ct.nz * j / M, st.w);
        note(j, mtl.fx, ct, mtl);
        if (typeof shareKnock === "function") shareKnock(o); // the others see it fall too
      }
    }
  }
  // the edge of the world (edgeAt() in world.js): the corner furthest past it touches the rock or the fence there
  if (Math.hypot(st.x - S[st.idx].x, st.z - S[st.idx].z) > 90 && edgeAt(st.x, st.z) > -reach) {
    const sh = Math.sin(st.h), ch = Math.cos(st.h);
    let f = 0, px = 0, pz = 0;
    for (const a of [-body.a, body.a]) for (const b of [-body.b, body.b]) {
      const x = st.x + sh * a + ch * b, z = st.z + ch * a - sh * b, e = edgeAt(x, z);
      if (e > f) { f = e; px = x; pz = z; }
    }
    if (f > 0) {
      const [gx, gz] = edgeWay(px, pz), ct = { nx: -gx, nz: -gz, depth: f, px, pz }, mtl = edgeRock(px, pz) > 2.5 ? MATERIAL.wall : MATERIAL.rail;
      st.x += ct.nx * f; st.z += ct.nz * f;
      const j = impulse(ct, body, mtl, Infinity);
      if (j > 0) note(j, mtl === MATERIAL.wall ? "stone" : mtl.fx, ct, mtl);
    }
  }
  // the other players' cars: both share the momentum by their masses; each side moves itself half the overlap
  // (a spectator's own car is not there: nobody bumps into it; that of who finished and watches is, NET.race)
  if (mode !== "watch" || NET.race) for (const id in NET.peers) {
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
      note(j, "metal", ct, MATERIAL.car);
      // show them being pushed right away; their own game pushes their car too, and its next positions take over
      p.kick = { vx: k.vx - ct.nx * j / ob.m, vz: k.vz - ct.nz * j / ob.m, ox: k.ox || 0, oz: k.oz || 0, t: performance.now() };
    }
  }
  // the opponents (rivals.js) in the same way, but these are here: they take their half of it at once (one that another
  // player drives, too: bumpRival() tells them)
  if (mode !== "watch" || NET.race) for (const r of RIVALS) {
    const ob = carBody(r.def), dx = r.x - st.x, dz = r.z - st.z, rr = body.a + ob.a + 0.5;
    if (dx * dx + dz * dz > rr * rr || Math.abs(r.y - st.y) > 1.6) continue; // (one may fly over the other on a jump)
    const ct = contactBox(st.x, st.z, st.h, body.a, body.b, r.x, r.z, r.h, ob.a, ob.b);
    if (!ct) continue;
    const half = ct.depth / 2, v = rivalSpeed(r), j = impulse(ct, body, MATERIAL.car, ob.m, v.x, v.z);
    st.x += ct.nx * half; st.z += ct.nz * half;
    const ax = ct.px - r.x, az = ct.pz - r.z; // a blow off its middle turns it
    bumpRival(r, -ct.nx * j / ob.m, -ct.nz * j / ob.m, -ct.nx * half, -ct.nz * half, -(az * ct.nx - ax * ct.nz) * j / ob.I);
    if (j > 0) {
      note(j, "metal", ct, MATERIAL.car);
      const mark = hitMark(j / ob.m, MATERIAL.car.dmg, { px: ct.px, pz: ct.pz, nx: -ct.nx, nz: -ct.nz }, r, r.def.soft || 1); // (a sturdy one bends less, as yours does)
      if (mark) { bendRival(r, mark); if (netOn()) tellDent(r, mark); }
    }
  }
  if (RIVALS.length && RIVALS[0].van) hitVans(body, impulse, (j, ct) => note(j, "metal", ct, MATERIAL.car)); // their caravans (js/towrace.js)
  stepKicks(dt);
  stepShoves(dt);
  stepFlight(dt);
  stepDebris(dt);
  return hit;
}

// The push we gave another car (p.kick: velocity vx, vz and the offset ox, oz it has moved the drawn car) evolves
// here, in the fixed step, because the next impulse uses it; stepGhosts() only adds the offset to the drawing.
// It belongs to the race it happened in: when their car is not shown, it is dropped.
function stepKicks(dt) {
  for (const id in NET.peers) {
    const p = NET.peers[id], k = p.kick;
    if (!k) continue;
    if (!p.cur || !p.mesh || !p.mesh.group.visible) { p.kick = null; continue; }
    k.ox += k.vx * dt; k.oz += k.vz * dt;
    const fade = Math.exp(-3 * dt); k.vx *= fade; k.vz *= fade;
    if (p.cur.t > k.t) { const f2 = Math.exp(-4 * dt); k.ox *= f2; k.oz *= f2; } // their own position shows it now
    if (Math.abs(k.ox) + Math.abs(k.oz) + Math.abs(k.vx) + Math.abs(k.vz) < 0.01) p.kick = null;
  }
}

// An animal you hit slides on a little (svx, svz die away quickly: hooves dig in), staggers, and then walks back
// to where its walk has it (the offset sx, sz shrinks); stepAnimals() adds the offset to its walk.
function stepShoves(dt) {
  for (const a of life.animals) {
    const o = a.o;
    if (!o.sx && !o.sz && !o.svx && !o.svz && !o.stagger) continue;
    o.sx += (o.svx || 0) * dt; o.sz += (o.svz || 0) * dt; o.x += (o.svx || 0) * dt; o.z += (o.svz || 0) * dt;
    const k = Math.exp(-5 * dt); o.svx *= k; o.svz *= k;
    const back = Math.exp(-0.4 * dt); o.x -= o.sx * (1 - back); o.z -= o.sz * (1 - back); o.sx *= back; o.sz *= back;
    o.stagger = Math.max(0, (o.stagger || 0) - dt * 0.7);
    if (Math.abs(o.sx) + Math.abs(o.sz) + Math.abs(o.svx) + Math.abs(o.svz) < 0.01 && !o.stagger) o.sx = o.sz = o.svx = o.svz = 0;
  }
}

// ---------- animals that run away ----------
// A moose or a reindeer that a moving car comes near runs away from it: away from every car near it, so mostly away
// from the road, at a gallop (FLEE_SPEED), and never onto the road, into the water or further than FLEE_MAX from its
// own walk (where that way is shut it turns aside, and else it stands). Once no car has come near for FLEE_CALM
// seconds it walks back (FLEE_HOME) to its walk. How near is near grows with the car's speed; a reindeer is shyer
// (FLEE_SHY) and quicker than a moose. Every car you see counts: yours and the other players' as they are drawn, so
// each screen sees much the same, but nothing of it is sent. It lives in the animal's obstacle (o.fx, o.fz: the
// offset from its walk; o.fvx, o.fvz how fast it runs; o.run how far, for the legs); stepAnimals() draws it.
const FLEE_NEAR = 26, FLEE_SHY = 1.5, FLEE_SPEED = 8, FLEE_MAX = 45, FLEE_CALM = 3, FLEE_HOME = 1.2;
function fleeCars() {
  const cars = [], v = Math.hypot(st.vx || 0, st.vz || 0);
  if (v > 2 && typeof me !== "undefined" && me && me.group.visible) cars.push([st.x, st.z, v]);
  for (const id in NET.peers) {
    const p = NET.peers[id], g = p.mesh && p.mesh.group;
    if (g && g.visible && p.cur && Math.abs(p.cur.v || 0) > 2) cars.push([g.position.x, g.position.z, Math.abs(p.cur.v)]);
  }
  for (const r of RIVALS) if (r.v > 2) cars.push([r.x, r.z, r.v]);
  return cars;
}
function stepFlight(dt) {
  if (typeof life === "undefined" || !life.animals || !life.animals.length) return;
  const cars = fleeCars();
  for (const a of life.animals) {
    const o = a.o, shy = o.m && o.m < 300 ? FLEE_SHY : 1;
    if (a.cross) continue; // a crossing animal goes its way, on the road too: look out for it
    let ax = 0, az = 0, fear = 0;
    for (const [cx, cz, v] of cars) {
      const dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz), r = FLEE_NEAR * shy * Math.min(1.5, 0.6 + v / 25);
      if (d < r && d > 0.01) { const w = (r - d) / r; ax += dx / d * w; az += dz / d * w; fear = Math.max(fear, w); }
    }
    if (fear && Math.hypot(ax, az) > 1e-3) { const L = Math.hypot(ax, az); o.fdx = ax / L; o.fdz = az / L; o.calm = FLEE_CALM; }
    else o.calm = Math.max(0, (o.calm || 0) - dt);
    o.fx = o.fx || 0; o.fz = o.fz || 0;
    let vx = 0, vz = 0;
    if (o.calm > 0 && o.fdx != null) {
      // away, or as near to away as the land allows: never closer to the road than its walk keeps, never wet, never far
      const sp = FLEE_SPEED * (shy > 1 ? 1.25 : 1), base = Math.atan2(o.fdx, o.fdz), look = Math.max(1, sp * 0.5);
      for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) {
        const h = base + turn, ux = Math.sin(h), uz = Math.cos(h), nx = o.x + ux * look, nz = o.z + uz * look;
        if (Math.hypot(o.fx + ux * look, o.fz + uz * look) > FLEE_MAX || !animalOk(nx, nz, a.minD, a.pen)) continue;
        vx = ux * sp; vz = uz * sp; break;
      }
    } else if (o.fx || o.fz) {
      // calm again: walk back to its walk
      const d = Math.hypot(o.fx, o.fz);
      if (d < 0.05) { o.x -= o.fx; o.z -= o.fz; o.fx = o.fz = 0; }
      else { vx = -o.fx / d * FLEE_HOME; vz = -o.fz / d * FLEE_HOME; }
    }
    // it takes a moment to get going, and to stop
    const k = Math.min(1, dt * 3);
    o.fvx = (o.fvx || 0) + (vx - (o.fvx || 0)) * k; o.fvz = (o.fvz || 0) + (vz - (o.fvz || 0)) * k;
    if (Math.abs(o.fvx) + Math.abs(o.fvz) < 1e-3 && !vx && !vz) { o.fvx = o.fvz = 0; o.fh = null; continue; }
    // it turns round before it runs that way, not in one go
    if (o.fh == null) o.fh = a.g.rotation.y;
    if (Math.hypot(o.fvx, o.fvz) > 0.3) { const d = Math.atan2(o.fvx, o.fvz) - o.fh; o.fh += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7); }
    // the step itself must keep it off the road and dry too (a turn of the run can point it back)
    const sx = o.fvx * dt, sz = o.fvz * dt;
    if (!animalOk(o.x + sx, o.z + sz, a.minD, a.pen) && !(o.calm <= 0 && (o.fx || o.fz))) { o.fvx = o.fvz = 0; continue; }
    o.fx += sx; o.fz += sz; o.x += sx; o.z += sz;
    if (a.pen) [o.x, o.z] = intoPen(a.pen, o.x, o.z); // on its way back too
    o.run = (o.run || 0) + Math.hypot(sx, sz);
  }
}

// ---------- damage ----------
// st.dmg: how bent each side of the car is, 0 (whole) to 1 (wrecked): f front, r rear, l left, rt right. A hit
// counts from DMG_SOFT m/s of speed taken away, so scraping a wall or nudging a post leaves no mark; a tree head-on
// at 70 km/h bends the front about halfway. Hits add up on the parts near them, too: a lamp near a dent breaks
// (dentCar() in world.js), the windows crack (st.dmg.glass past GLASS_CRACK) and later break (GLASS_BREAK), and a tyre
// near a hit goes flat (st.dmg.tyre[w] past TYRE_FLAT; wheels 0 front right, 1 front left, 2 rear right, 3 rear left). The front takes power (the engine and radiator sit there: up to
// DMG_POWER of it) and, bent far, the headlights; a bent side pulls the steering towards it and costs grip. The car
// always keeps going: a rally car limps to the finish. A new race repairs it (repairCar() in main.js).
const DMG_SOFT = 3, DMG_SCALE = 30, DMG_HIT = 0.6, DMG_POWER = 0.45;
const GLASS_CRACK = 0.25, GLASS_BREAK = 0.6, TYRE_FLAT = 0.3;
function damage(dv, hard, ct, body) {
  const hit = st.dmg ? hitMark(dv, hard, ct, st, C.soft || 1, hardness().hurt) : null; // (the stronger body: garage.js; the difficulty: settings.js)
  if (!hit) return 0;
  st.dents = st.dents || [];
  bend(st.dmg, st.dents, hit, C, body);
  return hit.d;
}
function newDamage() { return { f: 0, r: 0, l: 0, rt: 0, glass: 0, tyre: [0, 0, 0, 0] }; }
// Where a hit landed on the car standing at `at` (x, z, h) and how deep, in the car's own frame; null when it is too light
// to leave a mark. ct's normal points into this car.
function hitMark(dv, hard, ct, at, soft = 1, hurt = 1) {
  if (dv <= DMG_SOFT || !hard) return null;
  const fx = Math.sin(at.h), fz = Math.cos(at.h), rx = Math.cos(at.h), rz = -Math.sin(at.h), dx = ct.px - at.x, dz = ct.pz - at.z;
  return { lx: dx * rx + dz * rz, lz: dx * fx + dz * fz, nx: ct.nx * rx + ct.nz * rz, nz: ct.nx * fx + ct.nz * fz, d: Math.min(DMG_HIT, (dv - DMG_SOFT) / DMG_SCALE * hard * soft) * hurt };
}
// adds a hit to a car's damage (as st.dmg) and to its list of dents still to be drawn; yours and an opponent's
function bend(dmg, dents, hit, def, body = carBody(def)) {
  const { lx, lz, d } = hit;
  // where on the car: front, rear, left or right, by the point of contact in the car's own frame
  const zone = Math.abs(lz) / body.a > Math.abs(lx) / body.b ? (lz > 0 ? "f" : "r") : (lx > 0 ? "l" : "rt"); // the car's own +x is its left
  dmg[zone] = Math.min(1, dmg[zone] + d);
  // the dent, where it was hit (drawn: dentCar() in world.js), pushed in along the hit
  dents.push({ ...hit, zone });
  // every hard hit shakes the glass, a hit on the side most (the side windows are right there)
  dmg.glass = (dmg.glass || 0) + d * (zone === "l" || zone === "rt" ? 1 : 0.7);
  // the tyres near the hit: a blow on a wheel bursts it
  const tyre = dmg.tyre = dmg.tyre || [0, 0, 0, 0];
  const S2 = def.shape || {}, wx = def.wid / 2 - 0.16;
  [[-wx, S2.wf], [wx, S2.wf], [-wx, S2.wr], [wx, S2.wr]].forEach(([x, z], w) => {
    const r = Math.hypot(lx - x, lz - (z || 0));
    if (r < 1.2) tyre[w] += d * 2.5 * (1 - r / 1.2);
  });
}

// ---------- things you knock over ----------
// Knocked things fly at most KNOCK_MAX m/s (a light pole hit at full speed would otherwise fly off at twice the
// car's speed). Where it flies follows only from vx, vz and spin, in the fixed step, so a knock shared with the
// others (shareKnock() in net.js) falls the same way on every screen.
const KNOCK_MAX = 22;
function knock(o, vx, vz, spin) {
  if (o.knocked) return;
  const sp = Math.hypot(vx, vz);
  if (sp > KNOCK_MAX) { vx *= KNOCK_MAX / sp; vz *= KNOCK_MAX / sp; }
  if (!o.mesh && o.lift) o.lift(true); // a road post leaves its row of instances and gets a mesh of its own
  o.knocked = true; o.w0 = spin;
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
    if (o.lift) { if (o.mesh) o.lift(false); o.knocked = false; o.rest = false; continue; }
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
  for (let i = 0; i < n; i++) puff(hit.x + (Math.random() - 0.5) * 1.2, hit.z + (Math.random() - 0.5) * 1.2, 0.8 + s, col, st.y);
  hitSound(hit.fx, s);
  rumble(Math.min(1, 0.25 + s), 80 + s * 160);
}
// @license-end
