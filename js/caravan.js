// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a caravan behind your car, a dear joke from the garage (UPGRADES.caravan in garage.js), on your own
// only: in a room nobody tows. It is no picture hung on the car but a body of its own that turns round the tow ball:
// - it weighs: pulling away, the top speed and braking all suffer (hitchUp());
// - its tyres hold it in line up to a point (TOW_HOLD): on snow, ice or gravel it slides out of a bend;
// - it is tall: more sideways pull than TIP_G lets it stand lifts the inner wheel, and past its balance it goes over;
// - a caravan damps its own swaying less the faster it goes, and past swaySpeed() not at all: then every sway is bigger
//   than the last, until you lift off, or it drags the car's tail along and turns over;
// - backwards it folds up against the car, as they do.
// One that turned over or was hit too hard breaks off the tow bar and stays lying there (rig.off), solid for you and
// something to drive round for the opponents. The next race has it whole again. Everything runs in the fixed step
// (stepCaravan() from stepCar()) and by no chance at all, so the same driving always ends the same.

// The three there are (caravanKind()): behind the cars from before CARAVAN_NEW an angular one with ribbed sides, or behind
// those from Trollhättan a small rounded one in two colours, white over a pastel; behind the newer cars of both towns a tall
// white one with a broad red band and a big window in a nose that leans back. bar: the tow bar from the ball to the body; len, wid, top: the body, floor: its underside;
// axle: the axle's place along the body (0 the nose … 1 the tail); hc: how high its weight is; kg
const CARAVANS = {
  old: { bar: 1.25, len: 4.2, wid: 2.1, top: 2.42, floor: 0.4, axle: 0.56, hc: 1.12, kg: 800 },
  small: { bar: 1.15, len: 3.6, wid: 1.96, top: 2.24, floor: 0.38, axle: 0.55, hc: 1.05, kg: 480 },
  new: { bar: 1.35, len: 5.4, wid: 2.34, top: 2.72, floor: 0.4, axle: 0.56, hc: 1.12, kg: 1250 }
};
const CARAVAN_TINTS = [0x8fc4b7, 0xe6c56a, 0x8db4d6, 0xe09a83]; // mint, straw yellow, sky blue and coral: the small one's lower half, by the car
function caravanKind(c) { return (c.year || 2000) >= CARAVAN_NEW ? "new" : !c.own && typeof townOf === "function" && townOf(c.name) === "trollhattan" ? "small" : "old"; }
const CARAVAN_NEW = 1995, TOW_SHARE = 0.8; // the most it weighs, as a share of the car: a small car gets it nearly empty
const TOW_TOP = 0.72, TOW_BRAKE = 0.6, TOW_GRIP = 0.95; // what is left of an ordinary tow car's top speed, brakes and grip (towCar())
// how much an engine pulls from low revs, 0 … 1: a turbo is at its best there, a two-stroke has nothing until it sings
const TOW_TORQUE = { i2s: 0, v4: 0.25, i4: 0.3, i5: 0.45, i6: 0.6, i4t: 0.7, i5t: 0.8, i6t: 0.9, v6t: 0.9, v8t: 1 };
const TOW_LONG = 9; // metres of road it needs behind the car on the grid
const BALL_OUT = 0.12, BALL_Y = 0.42; // the ball, behind the car's tail and over the road
const TOW_SLIP = 0.09, TOW_HOLD = 2.1; // the tyres: the slip angle at which they give up, and what they hold (m/s² per unit of the surface's grip)
const TIP_G = 12; // how firmly it stands: the higher, the faster it takes a bend before a wheel lifts
const TIP_OVER = 1; // radians: past this it is on its way down and breaks off
const SWAY_V = 27.8; // m/s (100 km/h): from here a caravan of the usual weight behind its car sways more and more
const SWAY_TUG = 1.25; // the car's tail, which gives way to each tug, brings that speed down by so much: the caravan by itself stays quiet until later
const TOW_FOLD = 1.2, TOW_TUG = 0.25; // radians it turns before its corner meets the car; how much of its pull on the ball the car feels
const TOW_BREAK = 13; // m/s taken by one hit that tears it off

let rig = null; // your caravan: { V, kind, m, root, …, off: broken off }
const towing = () => !!(rig && !rig.off);

// ---------- the car that pulls it ----------
// How good a car is at towing, which is something else than being fast: heavy, so that the caravan does not wag it about
// and it can brake; torque low down; gears to choose from; four driven wheels. Each 0 … 1, 0.5 an ordinary one, and `all`
function towCar(c) {
  const k = (v) => Math.max(0, Math.min(1, v)), weight = k(((c.kg || 1100) - 850) / 900), torque = TOW_TORQUE[c.engine] == null ? 0.5 : TOW_TORQUE[c.engine], gears = c.cvt ? 0.3 : k(((c.gears || []).length - 3) / 3);
  const pull = torque * 0.75 + gears * 0.25; return { weight, pull, all: weight * 0.45 + pull * 0.45 + (c.awd ? 0.1 : 0) };
}
function towStars(c) { return 1 + Math.round(towCar(c).all * 4); }
// tune() of the upgrade: a car's copy of its entry in CARS, with the caravan's weight and wind to pull along. What it
// was without (tow.free) comes back when the caravan is lost.
function hitchUp(c) {
  const kind = caravanKind(c), kg = c.kg || 1100, m = Math.min(CARAVANS[kind].kg, kg * TOW_SHARE);
  const free = { kmh: c.kmh, t100: c.t100, brake: c.brake, grip: c.grip };
  const { weight, pull } = towCar(c);
  // the same engine moves both (a), and settles at a lower speed; over 100 km/h, because carEngine() goes by 0-100
  const a = carEngine(c).a * kg / (kg + m) * (0.84 + 0.32 * pull), top = Math.max(Math.min(104, c.kmh), c.kmh * (TOW_TOP - 0.06 + 0.12 * pull));
  c.kmh = top; c.t100 = -Math.log(1 - 100 / top) * (top / 3.6) / a;
  c.brake = (c.brake || 1) * (TOW_BRAKE - 0.08 + 0.16 * weight); c.grip *= TOW_GRIP - 0.03 + 0.06 * weight;
  c.tow = { kind, m, free, tint: [...c.name].reduce((n, x) => n + x.charCodeAt(0), 0) % CARAVAN_TINTS.length };
}
// Any car gets its caravan up the steepest road, if only just: in first gear it pulls at least this much
function towPull(a, slope, v, surf) { return towing() && surf < 2 && Math.abs(v) < 10 ? Math.max(a, 9.8 * Math.max(0, slope) + 1) : a; }
// the speed (m/s) from which it sways more and more: a heavy car keeps it quiet for longer
function swaySpeed(c = C) { return SWAY_V * Math.max(0.9, Math.min(1.2, Math.sqrt((c.kg || 1100) / c.tow.m / 1.25) * (0.93 + 0.14 * towCar(c).weight))); }

// ---------- a camper top instead ----------
// A bedroom that takes the place of the tailgate and reaches over the roof (UPGRADES.camper), for the hatchbacks from
// Trollhättan it was made for. No trailer, so nothing sways: it is weight and wind high up on the car itself.
const CAMPERS = ["Varg", "Hjort", "Fiskgjuse"];
function camperFits(c) { return !c.own && CAMPERS.includes(c.name); }
function camperOn(c) { c.extra = (c.extra + " camper").trim(); c.camper = true; c.kg = (c.kg || 1100) + 170; c.kmh *= 0.8; c.t100 *= 1.22; c.brake = (c.brake || 1) * 0.88; c.grip *= 0.92; c.roll = (c.roll || 1) * 1.55; }
// The tailgate is off (the kits in world.js leave its spoiler away): where it sloped there is room to stand now, behind an
// upright back wall with a door from the bumper to the roof, between the tail lights. Dark walls close the sides along the
// slope, and the bedroom lies on the roof's bars, a wedge out over the windscreen.
const CAMPER_LAMPS = { Varg: [0.345, 0.8], Hjort: [0.375, 0.765], Fiskgjuse: [0.475, 0.9] }; // half the room between the tail lights, and their top
function camperBack(body) { return Math.min(...body.map(([z]) => z)) - 0.07; } // where the back wall stands
// half: half the body's width, cab: the glasshouse's outline, top: the roof's height, body: the body's outline, gx: half the glasshouse's width at a height
function camperTop({ add, name, half, cab, top, body, gx }) {
  const zb = camperBack(body), [wl, yl] = CAMPER_LAMPS[name] || [0.35, 0.8], w2 = Math.max(wl, 0.5), y0 = 0.585, floor = top + 0.1, y1 = top + 0.76, hw = half - 0.02, zf = 0.7, bev = 0.045;
  const white = 0xf0ece2, dark = 0x26282b, edge = 0x3a3d40, orange = 0xc8703a, paint = [], glass = [], lens = [], amber = [];
  const box = (w, h, l, x, y, z, col, list = paint, rx = 0) => { const q = roundBox(w, h, l, Math.min(0.012, w / 2.1, h / 2.1, l / 2.1)); if (rx) q.rotateX(rx); q.translate(x, y, z); list.push(list === paint ? [q, col] : q); };
  // the bedroom: a wedge, narrower towards its nose
  const O = [[zf - 0.12, floor], [zf, floor + 0.07], [zf - 0.03, floor + 0.16], [zf - 1.12, y1 - 0.02], [zf - 1.3, y1], [zb + 0.1, y1 - 0.05], [zb, y1 - 0.13], [zb, floor + 0.06], [zb + 0.06, floor]];
  let g = new THREE.ExtrudeGeometry(new THREE.Shape(O.map(([z, y]) => new THREE.Vector2(z, y))), { depth: hw * 2 - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3 });
  g.rotateY(-Math.PI / 2); g.translate(hw - bev, 0, 0); if (g.index) g = g.toNonIndexed();
  const slim = (z) => 1 - 0.2 * Math.max(0, Math.min(1, (z - zf + 1.12) / 1.12)); // along the slope of its front
  { const v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setX(i, v.getX(i) * slim(v.getZ(i))); }
  g = creaseNormals(g, 30); const [a, b] = cutLevel(g, floor + 0.075), [c, d] = cutLevel(b, floor + 0.105); paint.push([a, edge], [c, orange], [d, white]);
  // the dark walls: from the edges of the opening, along the slope of the tailgate, in to the back wall
  { const slope = cab.slice(-3).map(([z, y]) => [z, Math.min(y, top), gx(y) - 0.045]), up = slope[0], at = [];
    const L = [[up[0], floor + 0.03, up[2]], ...slope, [slope[2][0] - 0.05, 0.86, slope[2][2]], [zb + 0.05, 0.86, wl - 0.01], [zb + 0.05, yl + 0.05, w2 - 0.02], [zb + 0.05, floor + 0.03, w2 - 0.02]], face = THREE.ShapeUtils.triangulateShape(L.map(([z, y]) => new THREE.Vector2(z, y)), []);
    for (const k of [1, -1]) for (const f of face) { const q = f.map((i) => new THREE.Vector3(k * L[i][2], L[i][1], L[i][0])), n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); if (n.x * k < 0) q.reverse(); at.push(...q.flatMap((v) => [v.x, v.y, v.z])); }
    const w = new THREE.BufferGeometry(); w.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); w.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array(at.length / 3 * 2), 2)); w.setAttribute("normal", new THREE.Float32BufferAttribute(at.map((v, i) => (i % 3 === 0 ? Math.sign(v) * 0.95 : i % 3 === 1 ? 0 : -0.31)), 3)); paint.push([w, dark]); }
  // the back wall, down to the bumper between the lights, and the door in it with a window high and one low
  { const w = new THREE.Shape([[-wl, y0], [wl, y0], [wl, yl], [w2, yl + 0.05], [w2, floor + 0.1], [-w2, floor + 0.1], [-w2, yl + 0.05], [-wl, yl]].map(([x, y]) => new THREE.Vector2(x, y)));
    const q = new THREE.ExtrudeGeometry(w, { depth: 0.09, bevelEnabled: false }); q.translate(0, 0, zb); paint.push([creaseNormals(q.index ? q.toNonIndexed() : q, 30), white]);
    const dh = y1 - 0.17 - y0 - 0.02, dy = y0 + 0.02 + dh / 2; box(0.66, dh, 0.03, 0, dy, zb + 0.004, 0x8b8d8c); box(0.635, dh - 0.025, 0.03, 0, dy, zb - 0.002, white);
    const pane = (h, y) => { box(0.46, h, 0.03, 0, y, zb - 0.008, dark); box(0.41, h - 0.05, 0.03, 0, y, zb - 0.013, 0, glass); }; pane(0.42, floor + 0.32); pane(0.3, 1.16);
    box(0.09, 0.03, 0.04, 0.25, 0.95, zb - 0.016, dark); for (const y of [0.88, 1.36, floor + 0.42]) box(0.025, 0.07, 0.03, -0.325, y, zb - 0.01, 0xb9bcbc); // its handle and hinges
  }
  for (const k of [1, -1]) {
    const side = (w, h, y, z) => { box(0.02, h, w, k * hw, y, z, dark); box(0.02, h - 0.05, w - 0.05, k * (hw + 0.005), y, z, 0, glass); };
    side(0.56, 0.25, floor + 0.36, zb + 0.62); for (const e of [-1, 1]) box(0.008, 0.19, 0.09, k * (hw + 0.013), floor + 0.36, zb + 0.62 + e * 0.19, 0xd08a55); // the window beside the bed, with its curtains
    const hole = (r, off, col, list = paint) => { const q = new THREE.CylinderGeometry(r, r, 0.02, 24).rotateZ(Math.PI / 2); q.translate(k * (hw + off), floor + 0.33, zb + 1.3); list.push(list === paint ? [q, col] : q); }; hole(0.075, 0, dark); hole(0.055, 0.006, 0, glass); // and a round one
    box(0.13, 0.07, 0.03, k * (hw - 0.12), y1 - 0.21, zb - 0.004, 0, lens); box(0.07, 0.07, 0.03, k * (hw - 0.225), y1 - 0.21, zb - 0.004, 0, amber); // lights high at the back
    for (const z of [cab[cab.length - 3][0] + 0.2, cab[3][0] - 0.1]) box(0.05, 0.13, 0.05, k * (gx(top) - 0.1), top + 0.045, z, dark); // the feet of the roof's bars
  }
  for (const z of [cab[cab.length - 3][0] + 0.2, cab[3][0] - 0.1]) box(gx(top) * 2 - 0.06, 0.03, 0.04, 0, top + 0.08, z, dark);
  box(0.5, 0.06, 0.5, 0, y1 + 0.005, zb + 1.0, 0xd9dcdd); // the hatch in its roof
  const e = add(mergeGeo(paint), mat(0xffffff, { vertexColors: true, roughness: 0.42, shine: true }), 0, 0, 0); e.name = "camper"; e.castShadow = true;
  add(mergeGeo(glass), mat(0x2b3036, { roughness: 0.1, shine: true }), 0, 0, 0); add(mergeGeo(amber), mat(0xd9760f, { roughness: 0.3 }), 0, 0, 0); add(mergeGeo(lens), mat(0x9c1414, { roughness: 0.3, emissive: 0xff2412, emissiveIntensity: T.lamps ? 0.7 : 0.1 }), 0, 0, 0);
}

// ---------- hitching and losing it ----------
// Whole and behind the car again, or away: with every repairCar() (a race start, the menu, another car)
function freshCaravan() {
  dropWreck();
  if (C.was) C = C.was; // the car as it was with it
  const want = C.tow && !netOn() ? C.tow.kind + C.tow.tint + SETTINGS.quality + (towRace() ? "race" + C.num : "") : "";
  if (rig && rig.key !== want) { scene.remove(rig.root); disposeTree(rig.root); rig = null; }
  if (!want) return;
  if (!rig) { rig = Object.assign(buildCaravan(C.tow.kind, C.tow.tint, towRace() ? towPaint(C) : null), { key: want }); scene.add(rig.root); }
  Object.assign(rig, { m: C.tow.m, off: false, hurt: 0, sway: 0, told: -1e9 });
  platesOn(rig); if (worldOk) straightCaravan(); // (else place() does, once there is a road)
}
// in line behind the car, standing still or moving along with it (place() puts the car somewhere)
function straightCaravan() {
  const r = rig; if (!r || r.off) return;
  const f = [Math.sin(st.h), Math.cos(st.h)], b = C.len / 2 + BALL_OUT;
  Object.assign(r, { h: st.h, w: 0, hx: st.x - f[0] * b, hz: st.z - f[1] * b, hvx: st.vx, hvz: st.vz, ax: 0, az: 0, carW: 0, tug: 0, roll: 0, rollV: 0, load: 0, vy: 0, idx: st.idx, air: false });
  r.x = r.hx - f[0] * r.L; r.z = r.hz - f[1] * r.L; r.idx = nearest(r.x, r.z, st.idx, 40); r.y = r.gy = heightAt(r.x, r.z, r.idx);
  keepCaravan(r);
}
function keepCaravan(r) { r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h; r.pr = r.roll; }
// your car as it goes on once its caravan lies behind (carInfo() may work it out again in the middle of a race)
function caravanLost(c) { return rig && rig.off && c.tow && !c.was ? Object.assign({}, c, c.tow.free, { was: c }) : c; }
// caravan r lies behind from now on, turned over or not, let go at v m/s; gives the side it falls to. Solid for as long
// as this race lasts; `shove` in MATERIAL: your car pushes it along a little
function wreckCaravan(r, over, v) {
  const s = Math.sign(r.roll) || 1, c = Math.cos(r.h), q = Math.sin(r.h), b = r.V.len / 2 + r.V.bar - r.L; // the middle of the body, ahead of the axle by −b
  r.off = true; r.vx = r.hvx - r.L * r.w * c; r.vz = r.hvz + r.L * r.w * q;
  r.goal = over ? (v > 24 ? Math.PI : Math.PI / 2) : 0; r.side = s; r.rollV = s * Math.max(1.8, Math.abs(r.rollV));
  r.o = { x: r.x - q * b, z: r.z - c * b, r: r.V.len / 2 + 0.5, kind: "caravan", m: r.m, hx: r.V.wid / 2, hz: r.V.len / 2, rot: r.h, svx: 0, svz: 0 };
  r.mid = b; r.list = obstacles; obstacles.push(r.o); return s;
}
// it breaks off: how: "over" (turned over) or "off" (hit too hard). The car jumps, and is light again
function loseCaravan(how) {
  const r = rig, v = Math.hypot(st.vx, st.vz), s = wreckCaravan(r, how === "over", v);
  st.w -= s * Math.min(1.4, v / 14); st.vx *= 0.85; st.vz *= 0.85;
  C = caravanLost(C);
  hitSound("metal", 1); rumble(0.9, 350); caravanSays(how === "over" ? "caravanOver" : "caravanOff");
}
function dropWreck() { if (rig && rig.o) { const i = rig.list.indexOf(rig.o); if (i >= 0) rig.list.splice(i, 1); rig.o = rig.list = null; } }
// a line in the picture for a few seconds
function caravanSays(key, vars) {
  const el = document.getElementById("toast"); if (!el || mode !== "race") return;
  el.textContent = t(key, vars); el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 3500);
}
// the result's line about it
function caravanLine() { return st.towed ? `<p>${t(st.towed === "home" ? "caravanHome" : "caravanLost")}</p>` : ""; }

// ---------- on the road ----------
function caravanSurface(r) {
  const s = S[r.idx], lat = Math.abs((r.x - s.x) * s.nx + (r.z - s.z) * s.nz);
  if (lat < W / 2 + 3.5 && iceK[r.idx] === 1 || T.icelake && iceAt(r.x, r.z)) return 3;
  return lat < W / 2 + 0.3 || lat < W / 2 + 3.5 && bridgeK[r.idx] ? 0 : lat < W / 2 + 3.5 ? 1 : 2;
}
function stepCaravan(dt) {
  const r = rig; if (!r || !C.tow) return;
  keepCaravan(r);
  if (r.off) { stepWreck(r, dt); return; }
  const { V, L, d, K } = r, M0 = C.kg || 1100, b = C.len / 2 + BALL_OUT, f = Math.sin(st.h), g = Math.cos(st.h);
  // the ball: where the car has it now, how fast it goes and what it is jerked with. A push out of an obstacle is no
  // speed, so never much more than the car's own
  const hx = st.x - f * b, hz = st.z - g * b, most = Math.hypot(st.vx, st.vz) + 6;
  let vx = (hx - r.hx) / dt, vz = (hz - r.hz) / dt; const v0 = Math.hypot(vx, vz); if (v0 > most) { vx *= most / v0; vz *= most / v0; }
  const lim = (v, m) => Math.max(-m, Math.min(m, v)), soft = Math.min(1, dt * 18);
  r.ax += (lim((vx - r.hvx) / dt, 60) - r.ax) * soft; r.az += (lim((vz - r.hvz) / dt, 60) - r.az) * soft;
  r.hx = hx; r.hz = hz; r.hvx = vx; r.hvz = vz;
  let turn = st.h - st.ph; turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / dt; r.carW += (lim(turn, 6) - r.carW) * Math.min(1, dt * 5);

  const surf = r.surf = caravanSurface(r), hold = r.air ? 0 : TOW_HOLD * T.grip[surf] * (iceK[r.idx] === 1 ? ICE_ROAD_GRIP : 1), I = K + d * d, speed = Math.hypot(vx, vz), vc = swaySpeed();
  // what sets it swaying: gusts from the side, and a road that is never quite even (rougher beside it)
  const wn = windNow(r.idx), clk = st.wt || 0, rough = Math.min(1, speed / 25) * (surf ? 0.5 : 0.12) * (Math.sin(clk * 5.3) + Math.sin(clk * 7.9 + 1));
  const w0 = r.w, N = 4, sub = dt / N; let hold1 = 0;
  for (let n = 0; n < N; n++) {
    const q = Math.sin(r.h), c = Math.cos(r.h), side = vx * c - vz * q, on = Math.max(3, Math.abs(vx * q + vz * c));
    const bite = Math.tanh((side - L * r.w) / on / TOW_SLIP), F = -hold * bite; // the tyres against sliding sideways
    let dw = (d * (r.ax * c - r.az * q) - L * F) / I;
    // the damping those tyres give, taken back with the square of the speed: with the car giving way to it, none is left at vc
    // and less than none past it
    if (vx * q + vz * c > 5) dw += hold / TOW_SLIP * L * L / I / on * (1 - bite * bite) * Math.min(2.2, (speed / vc / SWAY_TUG) ** 2) * (r.w - r.carW);
    if (speed > 3) dw += rough - 0.05 * (wn.x * c - wn.z * q) * Math.min(1, speed / 15);
    r.w = lim(r.w + dw * sub, 5); r.h += r.w * sub; hold1 += F / N;
  }
  // folded up against the car: from there they turn together
  let fold = r.h - st.h; fold = Math.atan2(Math.sin(fold), Math.cos(fold));
  if (Math.abs(fold) > TOW_FOLD) {
    const s = Math.sign(fold), hit = s * (r.w - turn);
    r.h = st.h + s * TOW_FOLD; fold = s * TOW_FOLD;
    if (hit > 0) { if (hit > 1.2) { hitSound("metal", Math.min(1, hit / 4)); rumble(0.4, 120); } st.w += s * Math.min(3, hit) * 0.5; r.w = turn; }
  }
  const q = Math.sin(r.h), c = Math.cos(r.h), side = (r.ax * c - r.az * q) - d * (r.w - w0) / dt; // how hard its weight is pulled sideways
  // what it does to the car: it tugs at the ball, sideways and so at the tail, and its sliding tyres hold the car back
  if (speed > 1 && !st.air) {
    const pull = -r.m / M0 * ((side - hold1) * Math.cos(fold) + (r.ax * q + r.az * c + d * r.w * r.w) * Math.sin(fold)) - Math.sin(r.roll) * 14;
    r.tug += (lim(pull, 16) - r.tug) * Math.min(1, dt * 12);
    const a = r.tug * TOW_TUG * dt, k = b * 12 / (C.len * C.len + C.wid * C.wid), drag = -r.m / (r.m + M0) * hold1 * Math.sin(fold) * dt;
    st.vx += g * a + f * drag; st.vz += -f * a + g * drag; st.w -= a * k;
  }

  // where the axle is, and its height: over the ground as the car's own (it flies over a jump as well)
  r.x = hx - q * L; r.z = hz - c * L; r.idx = roadUnder(r.x, r.z, r.y, r.idx);
  const gy = heightAt(r.x, r.z, r.idx), up = lim((gy - r.gy) / dt, 20), jumps = !!(T.jumps && T.jumps.length); r.gy = gy;
  r.vy -= (jumps ? JUMP_FALL : CAR_FALL) * dt; r.y += r.vy * dt;
  if (r.y <= gy) {
    if (r.air && up - r.vy > LAND_HARD) { const k = Math.min(1, (up - r.vy - LAND_HARD) / 6); hitSound("metal", 0.3 + 0.4 * k); r.w += (fold >= 0 ? 1 : -1) * 0.35 * k; for (const e of [-1, 1]) puff(r.x + c * e, r.z - q * e, 1 + k, undefined, gy); }
    r.y = gy; r.vy = up; r.air = false;
  } else { const top = gy + (jumps ? JUMP_AIR : CAR_AIR); if (r.y > top) { r.y = top; r.vy = Math.min(r.vy, up); } r.air = r.air || r.y > gy + 0.2; }

  // tipping: the pull at its weight's height against its own weight on the outer wheel; ground that slopes helps along
  const hw = r.hw, hc = r.hc, tilt = (heightAt(r.x + c * hw, r.z - q * hw, r.idx) - heightAt(r.x - c * hw, r.z + q * hw, r.idx)) / (2 * hw);
  // half of it by what its tyres hold: one that slides sideways trips over them. Dragged along askew it stands less firmly,
  // but not at a walking pace: reversing it into a fold does not turn it over
  const firm = TIP_G * (1 - 0.6 * Math.sin(fold) ** 2 * lim(Math.max(0, speed - 3) / 7, 1));
  r.load += ((side + hold1) / 2 + TIP_G * 0.6 * lim(tilt, 0.6) - r.load) * Math.min(1, dt * 10);
  if (r.roll || Math.abs(r.load) * hc > firm * hw && !r.air) {
    const s = Math.sign(r.roll) || Math.sign(r.load), p = Math.abs(r.roll), cs = Math.cos(p), sn = Math.sin(p);
    r.rollV += s * (s * r.load * (hc * cs + hw * sn) - firm * (hw * cs - hc * sn)) / (hw * hw + hc * hc + 0.8) * dt;
    r.roll += r.rollV * dt;
    if (r.roll * s <= 0) { if (p > 0.04 || Math.abs(r.rollV) > 0.5) { hitSound("metal", 0.35); rumble(0.3, 90); } r.roll = r.rollV = 0; }
  }
  // a warning while there is still something to do about it
  const swing = Math.abs(r.w - r.carW); r.sway += ((speed > 15 && Math.abs(st.steer) < 0.25 ? swing : 0) - r.sway) * Math.min(1, dt * 1.5);
  if ((r.sway > 0.3 && speed > vc * 0.95 || Math.abs(r.roll) > 0.12) && now - r.told > 8) { r.told = now; caravanSays(Math.abs(r.roll) > 0.12 ? "caravanTips" : "caravanSways"); }
  if (speed > 8 && (surf || T.winter || Math.abs(hold1) > hold * 0.8 && hold) && !r.air) for (const e of [-1, 1]) if (Math.sin(clk * 40 + e) > 0.2) puff(r.x + c * e, r.z - q * e, surf || T.winter ? 1.2 : 0.7, undefined, r.y);
  if (Math.abs(r.roll) > TIP_OVER) { loseCaravan("over"); return; }
  if (!st.sunk) hitCaravan(r);
}

// ---------- what it bumps into ----------
// One contact, as in impulse() (collide.js), but this body hangs on the ball: a push turns it round the ball, and what
// does not turn it stops the car. mass: of the other thing, moving at (ox, oz). Gives the push, 0 when moving apart
function nudgeCaravan(r, ct, mtl, mass, ox, oz) {
  const total = (C.kg || 1100) + r.m, I = r.m * (r.K + r.d * r.d), ax = ct.px - r.hx, az = ct.pz - r.hz;
  // folded up against the car it turns no further: then the push moves them both
  let fold = r.h - st.h, arm = az * ct.nx - ax * ct.nz; fold = Math.atan2(Math.sin(fold), Math.cos(fold)); const room = Math.max(0, TOW_FOLD - fold * Math.sign(arm)); if (room < 0.02) arm = 0;
  const give = 1 / total + arm * arm / I;
  const out = Math.min(0.5, ct.depth) / give;
  st.x += ct.nx * out / total; st.z += ct.nz * out / total; r.hx += ct.nx * out / total; r.hz += ct.nz * out / total; r.h += Math.max(-room, Math.min(room, arm * out / I));
  const vn = (r.hvx + r.w * az - ox) * ct.nx + (r.hvz - r.w * ax - oz) * ct.nz; if (vn >= 0) return 0;
  const j = -(1 + mtl.e) * vn / (give + (mass === Infinity ? 0 : 1 / mass)), k = Math.max(0, 1 - mtl.mu * j / total / Math.max(1, Math.hypot(st.vx, st.vz)));
  const ux = st.vx * k + ct.nx * j / total, uz = st.vz * k + ct.nz * j / total;
  r.hvx += ux - st.vx; r.hvz += uz - st.vz; st.vx = ux; st.vz = uz; r.w += arm * j / I;
  return j;
}
function hitCaravan(r) {
  const q = Math.sin(r.h), c = Math.cos(r.h), to = r.V.bar + r.V.len / 2, a = r.V.len / 2, hw = r.V.wid / 2; let worst = null, x, z;
  const mid = () => { x = r.hx - Math.sin(r.h) * to; z = r.hz - Math.cos(r.h) * to; };
  const note = (j, mtl, ct) => { const dv = j / r.m; r.hurt += Math.max(0, dv - DMG_SOFT) * mtl.dmg / 30 * hardness().hurt; if (!worst || j > worst.j) worst = { j, fx: mtl.fx, x: ct.px, z: ct.pz, hard: dv * Math.min(1, mtl.dmg) }; };
  mid();
  for (const o of obstacles) {
    const dx = o.x - x, dz = o.z - z, rr = o.r + a + 1; if (o.knocked || dx * dx + dz * dz > rr * rr) continue;
    const ct = o.hx ? contactBox(x, z, r.h, a, hw, o.x, o.z, o.rot, o.hz, o.hx) : contactCircle(x, z, r.h, a, hw, o.x, o.z, o.r); if (!ct) continue;
    const mtl = MATERIAL[o.kind] || MATERIAL.tree, mass = o.m || mtl.m;
    if (mtl.shove) { // an animal: it staggers aside (stepShoves())
      o.sx = (o.sx || 0) - ct.nx * ct.depth; o.sz = (o.sz || 0) - ct.nz * ct.depth; o.x -= ct.nx * ct.depth; o.z -= ct.nz * ct.depth; ct.depth = 0;
      const j = nudgeCaravan(r, ct, mtl, mass, o.svx || 0, o.svz || 0);
      if (j) { o.svx = (o.svx || 0) - ct.nx * j / mass; o.svz = (o.svz || 0) - ct.nz * j / mass; o.stagger = Math.min(1, (o.stagger || 0) + j / mass / 4); note(j, mtl, ct); }
    } else if (mass === Infinity) { const j = nudgeCaravan(r, ct, mtl, mass, o.vx || 0, o.vz || 0); if (j) note(j, mtl, ct); mid(); } else {
      ct.depth = 0; const j = nudgeCaravan(r, ct, mtl, mass, 0, 0); if (j) { knock(o, -ct.nx * j / mass, -ct.nz * j / mass, r.w); note(j, mtl, ct); }
    }
  }
  for (const o of RIVALS) {
    const ob = carBody(o.def), dx = o.x - x, dz = o.z - z, rr = a + ob.a + 1; if (dx * dx + dz * dz > rr * rr || Math.abs(o.y - r.y) > 1.6) continue;
    const ct = contactBox(x, z, r.h, a, hw, o.x, o.z, o.h, ob.a, ob.b); if (!ct) continue;
    const half = ct.depth = ct.depth / 2, v = rivalSpeed(o), j = nudgeCaravan(r, ct, MATERIAL.car, ob.m, v.x, v.z), ex = ct.px - o.x, ez = ct.pz - o.z;
    bumpRival(o, -ct.nx * j / ob.m, -ct.nz * j / ob.m, -ct.nx * half, -ct.nz * half, -(ez * ct.nx - ex * ct.nz) * j / ob.I); mid();
    if (j) { note(j, MATERIAL.car, ct); const mark = hitMark(j / ob.m, MATERIAL.car.dmg, { px: ct.px, pz: ct.pz, nx: -ct.nx, nz: -ct.nz }, o, o.def.soft || 1); if (mark) bendRival(o, mark); }
  }
  if (typeof hitVanVan === "function") hitVanVan(r, x, z, (j, ct) => note(j, MATERIAL.car, ct));
  if (!worst) return;
  hitEffects(worst, r.m);
  if (worst.hard > TOW_BREAK || r.hurt > 1) loseCaravan("off");
}

// Broken off: it slides on, turning and rolling over, until it lies still
function stepWreck(r, dt) {
  const o = r.o; if (!o) return;
  // what your car just did to it (collideStep(), as with an animal)
  let c = Math.cos(o.rot), q = Math.sin(o.rot); r.vx += o.svx; r.vz += o.svz; o.svx = o.svz = o.sx = o.sz = o.stagger = 0;
  r.x = o.x + q * r.mid; r.z = o.z + c * r.mid;
  const p = Math.abs(r.roll), down = p > 0.7, v = Math.hypot(r.vx, r.vz), slow = (down ? 6 : 1.5 + 6 * Math.abs(r.vx * c - r.vz * q) / Math.max(1, v)) * (T.winter ? 0.6 : 1), k = v > 0 ? Math.max(0, 1 - slow * dt / v) : 0;
  r.vx *= k; r.vz *= k; r.w *= Math.exp(-1.6 * dt); if (!k) r.w = 0;
  r.x += r.vx * dt; r.z += r.vz * dt; r.h += r.w * dt;
  if (p < r.goal) {
    r.rollV += r.side * 3 * dt; const was = p; r.roll = r.side * Math.min(r.goal, p + Math.abs(r.rollV) * dt);
    if (was < Math.PI / 2 && Math.abs(r.roll) >= Math.PI / 2 - 1e-6 || Math.abs(r.roll) >= r.goal && was < r.goal) { hitSound("metal", 0.8); for (let i = 0; i < 6; i++) puff(r.x + Math.sin(i * 2.1) * 2, r.z + Math.cos(i * 2.1) * 2, 1.5, undefined, r.y + 0.3); }
  } else if (r.goal === 0) { r.rollV = 0; r.roll = r.side * Math.max(0, p - dt); }
  c = Math.cos(r.h); q = Math.sin(r.h);
  o.x = r.x - q * r.mid; o.z = r.z - c * r.mid; o.rot = r.h;
  if (v > 0.1) for (const e of obstacles) { // it stops against what stands fast
    if (e === o || e.knocked || (e.m || (MATERIAL[e.kind] || MATERIAL.tree).m) !== Infinity) continue;
    const dx = e.x - o.x, dz = e.z - o.z, rr = e.r + o.r; if (dx * dx + dz * dz > rr * rr) continue;
    const ct = e.hx ? contactBox(o.x, o.z, o.rot, o.hz, o.hx, e.x, e.z, e.rot, e.hz, e.hx) : contactCircle(o.x, o.z, o.rot, o.hz, o.hx, e.x, e.z, e.r); if (!ct) continue;
    const vn = r.vx * ct.nx + r.vz * ct.nz; o.x += ct.nx * ct.depth; o.z += ct.nz * ct.depth; r.x += ct.nx * ct.depth; r.z += ct.nz * ct.depth;
    if (vn < 0) { r.vx -= ct.nx * vn * 1.15; r.vz -= ct.nz * vn * 1.15; if (vn < -3) hitSound((MATERIAL[e.kind] || MATERIAL.tree).fx, Math.min(1, -vn / 15)); }
  }
  r.idx = roadUnder(r.x, r.z, r.y, r.idx); r.gy = heightAt(r.x, r.z, r.idx);
  r.vy -= CAR_FALL * dt; r.y = Math.max(r.gy, r.y + r.vy * dt); if (r.y === r.gy) r.vy = 0;
}
// for the opponents (roadUsers() in rivals.js): where it is on the road, hanging or lying. They always find a way round
// one that lies there, however it lies
function caravanOnRoad(R) {
  const r = rig; if (!r || mode === "menu") return null;
  const to = r.V.bar + r.V.len / 2, x = r.off ? r.o.x : r.hx - Math.sin(r.h) * to, z = r.off ? r.o.z : r.hz - Math.cos(r.h) * to, i = nearest(x, z, r.idx, 40), m = S[i], d = (x - m.x) * m.nx + (z - m.z) * m.nz, a = r.h - R.ang[i];
  if (Math.abs(d) > W) return null;
  const side = Math.abs(Math.sin(a)) * r.V.len / 2 + Math.abs(Math.cos(a)) * r.V.wid / 2 + 1.25, vx = r.off ? r.vx : r.hvx, vz = r.off ? r.vz : r.hvz;
  return { s: R.len[i] + (x - m.x) * m.tx + (z - m.z) * m.tz, d, v: vx * m.tx + vz * m.tz, side: r.off ? Math.min(side, W / 2 - 1.4 + Math.abs(d)) : side };
}

// ---------- drawing ----------
// after the car has its place in the picture (render()): the tow bar stays on its ball
const towAt = new THREE.Vector3();
function drawCaravan(alpha, dt) {
  const r = rig; if (!r) return;
  r.root.visible = me.group.visible; if (!r.root.visible) return;
  me.group.updateMatrix(); drawTow(r, me.group.matrix, C.len, myBrake(), alpha, dt);
}
// caravan r behind a car that stands at `car` (its matrix) and is `len` long; brake: its brake lights
function drawTow(r, car, len, brake, alpha, dt) {
  const mix = (a, b) => a + (b - a) * alpha; let dh = r.h - r.ph; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const h = r.ph + dh * alpha, x = mix(r.px, r.x), z = mix(r.pz, r.z), y = mix(r.py, r.y) + roadLift(x, z, r.idx), roll = mix(r.pr, r.roll), p = Math.abs(roll), s = Math.sign(roll), { hw, V } = r, q = Math.sin(h), c = Math.cos(h);
  let nose;
  if (r.off) { // lying on the ground: as the land slopes under it
    const e = 1.5; nose = Math.atan2(heightAt(x + q * e, z + c * e, r.idx) - heightAt(x - q * e, z - c * e, r.idx), 2 * e);
    if (p < 0.5) nose -= 0.1; // on its wheels, but the bar on the ground
    towAt.set(x + q * r.L * Math.cos(nose), y + r.L * Math.sin(nose), z + c * r.L * Math.cos(nose));
  } else {
    towAt.set(0, BALL_Y, -len / 2 - BALL_OUT).applyMatrix4(car); towAt.y -= BALL_Y;
    nose = Math.asin(Math.max(-0.5, Math.min(0.5, (towAt.y - y) / r.L)));
  }
  r.root.position.copy(towAt); r.root.rotation.set(-nose, h, 0, "YXZ");
  // over its lower edge up to a quarter turn, and from there over its roof's edge
  const H = V.top; r.tip.rotation.z = roll + (r.off ? 0 : -r.load * 0.0025);
  if (p <= Math.PI / 2) r.tip.position.set(-s * hw * (1 - Math.cos(p)), hw * Math.sin(p), 0);
  else r.tip.position.set(-s * (hw + H) + s * (hw * Math.cos(p) + H * Math.sin(p)), hw * Math.sin(p) - H * Math.cos(p), 0);
  if (!r.off || p < 0.5) { const v = r.off ? r.vx * q + r.vz * c : r.hvx * q + r.hvz * c; if (Math.abs(v) > 0.05) for (const w of r.wheels) w.rotation.x += w.userData.k * v * dt / r.R; }
  r.tailM.emissiveIntensity = r.off ? 0.05 : (T.lamps ? 0.9 : 0.1) + 3 * brake;
}
// how far the camera stands back for it, 0 … 1, eased when it is lost
let towCam = 0;
function caravanCam(dt) { towCam += ((towing() ? 1 : C.camper ? 0.3 : 0) - towCam) * Math.min(1, dt * (mode === "race" ? 1.2 : 20)); return towCam; }
// for the picture's motion blur, which leaves the cars sharp (postCars() in look.js)
function caravanBox(r = rig) { return { visible: r.root.visible, position: r.root.position, matrixWorld: r.core.matrixWorld, updateMatrixWorld: () => r.root.updateMatrixWorld() }; }

// ---------- the caravans themselves ----------
// drawn from the ball: +z forward, the axle at −L, y 0 the ground. r.root > r.tip (turns over) > the shapes
const CARAVAN_NAME = "Snigel"; // a name of our own, as every car has: a snail
function platesOn(r) { r.plateM.map = plateTex(C.plate || regNo(C.name)); }
// a shape cut through at height y: what lies below it and what lies above
function cutLevel(g, y) {
  const P = g.attributes.position, N = g.attributes.normal, out = [[[], []], [[], []]];
  for (let i = 0; i < P.count; i += 3) {
    const v = [0, 1, 2].map((k) => [P.getX(i + k), P.getY(i + k), P.getZ(i + k), N.getX(i + k), N.getY(i + k), N.getZ(i + k)]);
    for (const up of [0, 1]) {
      const inside = (q) => (up ? q[1] >= y : q[1] < y), poly = [];
      v.forEach((q, k) => {
        const n = v[(k + 1) % 3]; if (inside(q)) poly.push(q);
        if (inside(q) !== inside(n)) { const f = (y - q[1]) / (n[1] - q[1]); poly.push(q.map((c, j) => c + (n[j] - c) * f)); }
      });
      for (let k = 2; k < poly.length; k++) for (const q of [poly[0], poly[k - 1], poly[k]]) { out[up][0].push(q[0], q[1], q[2]); out[up][1].push(q[3], q[4], q[5]); }
    }
  }
  return out.map(([p, n]) => { const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); return o; });
}
// race: { num, col }: painted for the caravan race (js/towrace.js), in that colour, with the car's number on it
function buildCaravan(kind, tint = 0, race = null) {
  const V = CARAVANS[kind], pick = (old, small, neu) => ({ old, small, new: neu })[kind], old = kind === "old", L = V.bar + V.len * V.axle, zf = -V.bar, zr = zf - V.len, hw = V.wid / 2, y0 = V.floor, y1 = V.top, R = pick(0.33, 0.3, 0.34);
  const root = new THREE.Group(), tip = new THREE.Group(), core = new THREE.Object3D(); root.add(tip); root.name = "caravan"; tip.add(core); core.position.set(0, 0, (zf + zr) / 2);
  const paint = [], glass = [], tail = [], white = pick(0xe9e4d6, 0xf1ece0, 0xf4f4f1), grey = pick(0xa79c8d, 0xc9ccce, 0xa9adb1), low = race ? race.col : CARAVAN_TINTS[tint], red = race ? race.col : 0xa5202b, dark = 0x26282b;
  const box = (w, h, l, x, y, z, col, list = paint, rx = 0, r0 = 0.012) => { const g = roundBox(w, h, l, r0); if (rx) g.rotateX(rx); g.translate(x, y, z); list.push(list === paint ? [g, col] : g); };
  // the side as an outline [z, y], drawn across its width: the new one with a belly under a tall nose that leans back, the
  // old one with a straight nose that folds back twice, the small one round at both ends
  const egg = [[0.3, y0], [0.07, y0 + 0.2], [0, y0 + 0.56], [0.05, y0 + 0.88], [0.27, y1 - 0.42], [0.52, y1 - 0.19], [0.9, y1 - 0.05], [1.4, y1]];
  const O = pick([[zf, y0], [zf - 0.01, y0 + 0.75], [zf - 0.24, y1 - 0.5], [zf - 0.42, y1 - 0.32], [zf - 0.86, y1 - 0.03], [zf - 1.0, y1], [zr + 0.3, y1], [zr + 0.08, y1 - 0.08], [zr, y1 - 0.3], [zr, y0]],
    [...egg.map(([z, y]) => [zf - z, y]), ...egg.map(([z, y]) => [zr + z, y]).reverse()],
    [[zf - 0.2, y0], [zf - 0.03, y0 + 0.2], [zf, y0 + 0.46], [zf - 0.06, y0 + 0.66], [zf - 0.74, y1 - 0.3], [zf - 0.9, y1 - 0.12], [zf - 1.2, y1], [zr + 0.34, y1], [zr + 0.1, y1 - 0.1], [zr, y1 - 0.36], [zr + 0.02, y0 + 0.3], [zr + 0.1, y0]]);
  const outline = kind === "small" ? new THREE.SplineCurve(O.map(([z, y]) => new THREE.Vector2(z, y))).getPoints(64) : O.map(([z, y]) => new THREE.Vector2(z, y));
  // where its nose (k 1) or its tail (k −1) is at height y
  const endZ = (y, k) => { let far = 0; outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; if ((p.y - y) * (q.y - y) > 0 || p.y === q.y) return; const z = p.x + (q.x - p.x) * (y - p.y) / (q.y - p.y), out = k * (z - (zf + zr) / 2); if (out > far) far = out; }); return (zf + zr) / 2 + k * far; };
  const bev = pick(0.05, 0.17, 0.06), shape = new THREE.Shape(outline);
  let shell = new THREE.ExtrudeGeometry(shape, { depth: V.wid - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: pick(3, 6, 3) });
  shell.rotateY(-Math.PI / 2); shell.translate(hw - bev, 0, 0); shell = creaseNormals(shell.index ? shell.toNonIndexed() : shell, 42);
  if (old && race) { const [a, b] = cutLevel(shell, 1.32); paint.push([a, race.col], [b, white]); } else if (old) paint.push([shell, white]);
  else if (kind === "small") { const [a, b] = cutLevel(shell, 1.13); paint.push([a, low], [b, white]); }
  else { const [a, b] = cutLevel(shell, 1.24), [c, d] = cutLevel(b, 1.98); paint.push([a, white], [c, red], [d, white]); }
  // a flat thing on the slope between two points of the nose (k 1) or of a round tail (k −1), `w` wide
  const slope = (i, j, w, f, col, list, out, th = 0.03, k = 1) => { const [za, ya] = O[i], [zb, yb] = O[j], l = Math.hypot(zb - za, yb - ya), a = Math.atan2(za - zb, yb - ya), z = (za + zb) / 2 + Math.cos(a) * out; box(w, l * f, th, 0, (ya + yb) / 2 + Math.sin(a) * out, k > 0 ? z : zf + zr - z, col, list, -a * k, 0.014); };
  const [wa, wb] = pick([1, 2], [3, 4], [3, 4]), fat = pick(0, 0.012, 0); // the front window: a rubber, the glass and the curtains behind it
  for (const k of kind === "small" ? [1, -1] : [1]) { slope(wa, wb, V.wid * pick(0.76, 0.62, 0.82), pick(0.96, 1.05, 0.97), dark, paint, 0.004 + fat, 0.03, k); slope(wa, wb, V.wid * pick(0.7, 0.57, 0.78), pick(0.84, 0.88, 0.92), 0, glass, 0.01 + fat, 0.03, k); }
  for (const k of [1, -1]) {
    const x = k * hw, e = (d) => x + k * d, strip = (y, h, col, a = endZ(y, 1) - bev - 0.02, b0 = endZ(y, -1) + bev + 0.02) => box(0.012, h, a - b0, e(0.001), y, (a + b0) / 2, col);
    if (kind === "new") { strip(1.12, 0.05, red); strip(1.02, 0.02, 0x3c3f45); strip(0.62, 0.2, 0xd5d8da); strip(2.03, 0.02, 0x3c3f45, zf - 0.72); }
    else if (kind === "small") { strip(1.13, 0.045, 0xdfe2e3); strip(0.6, 0.02, 0xdfe2e3); }
    else { strip(1.22, 0.16, grey); strip(1.09, 0.03, grey); strip(0.6, 0.05, grey); strip(0.52, 0.02, grey); strip(1.95, 0.02, 0x77736b, zf - 0.3); for (let y = 0.5; y < 1.95; y += 0.075) strip(y, 0.006, race ? 0x9b958a : 0xd3cdbd, zf - 0.04 - Math.max(0, y - 1.15) * 0.3); }
    // windows: two on the left; on the right one, and the door
    const pane = (w, h, d, col, list, y, z, out) => { const q = Math.min(w, h) * pick(0.06, 0.3, 0.14), sh = new THREE.Shape(), a = w / 2, b = h / 2; sh.moveTo(-a + q, -b); sh.lineTo(a - q, -b); sh.quadraticCurveTo(a, -b, a, -b + q); sh.lineTo(a, b - q); sh.quadraticCurveTo(a, b, a - q, b); sh.lineTo(-a + q, b); sh.quadraticCurveTo(-a, b, -a, b - q); sh.lineTo(-a, -b + q); sh.quadraticCurveTo(-a, -b, -a + q, -b); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 5 }); g.rotateY(k * Math.PI / 2); g.translate(e(out), y, z); list.push(list === paint ? [g, col] : g); };
    const win = (a, w, y, h) => { if (old) { box(0.03, h, w, e(0), y, a, dark); box(0.03, h - 0.09, w - 0.09, e(0.006), y, a, 0, glass); } else { pane(w, h, 0.014, kind === "small" ? 0xdfe2e3 : dark, paint, y, a, 0); pane(w - 0.07, h - 0.07, 0.006, 0, glass, y, a, 0.013); } for (const c of [-1, 1]) box(0.008, h - pick(0.13, 0.17, 0.13), w * pick(0.26, 0.18, 0.22), e(pick(0.0225, 0.018, 0.018)), y, a + c * w * pick(0.3, 0.27, 0.32), pick(0x8a8378, 0xcf6f5c, 0x77787d)); };
    const wy = pick(1.6, 1.53, 1.61), wh = pick(0.5, 0.46, 0.56); win(zf - V.len * pick(0.24, 0.31, 0.3), pick(0.8, 0.72, 0.95), wy, wh);
    if (k > 0) { win(zf - V.len * pick(0.52, 0.66, 0.74), pick(0.72, 0.72, 1.3), wy, wh); if (kind === "new") { box(0.014, 0.28, 0.72, e(0.004), 0.72, zf - 0.95, 0xe2e3e2); box(0.014, 0.34, 0.3, e(0.004), 0.74, zf - 1.62, 0xe2e3e2); } else if (old) for (const [z, y] of [[1.95, 1.42], [1.95, 0.85]]) box(0.02, 0.13, 0.34, e(0.004), y, zf - z, dark); }
    else {
      const z = zf - V.len * pick(0.72, 0.68, 0.7), dh = y1 - y0 - pick(0.42, 0.44, 0.42), base = y0 + pick(0.08, 0.2, 0.08); box(0.012, dh + 0.03, 0.68, e(0), base + dh / 2, z, grey);
      if (old && !race) box(0.02, dh, 0.64, e(0.002), base + dh / 2, z, white);
      else { const [m0, m1, cb, cm] = old ? [1.32, 1.32, low, low] : kind === "small" ? [1.13, 1.13, low, low] : [1.24, 1.98, white, red], part = (a, b, col) => { if (b > a) box(0.02, b - a, 0.64, e(0.002), (a + b) / 2, z, col, paint, 0, 0.004); }; part(base, m0, cb); part(m0, m1, cm); part(m1, base + dh, white); }
      if (old) box(0.02, 0.5, 0.4, e(0.006), wy + 0.04, z, 0, glass); else pane(0.38, kind === "small" ? 0.36 : 0.48, 0.016, 0, glass, wy + 0.02, z, 0);
      box(0.03, 0.04, 0.12, e(0.012), 1.07, z + 0.24, dark); box(0.3, 0.05, 0.5, e(-0.1), y0 - 0.03, z, dark);
    }
    // the wheel arch: a dark hole with a rim over it; orange lamps low on the side
    const arch = new THREE.TorusGeometry(R + 0.09, 0.04, 8, 22, Math.PI); arch.rotateY(Math.PI / 2); arch.translate(e(-0.005), R + 0.06, -L); paint.push([arch, pick(grey, low, white)]);
    const disc = new THREE.CircleGeometry(R + 0.08, 24, 0, Math.PI); disc.rotateY(k * Math.PI / 2); disc.translate(e(0.003), R + 0.06, -L); paint.push([disc, 0x101112]);
    for (const z of kind === "small" ? [zf - 0.55, zr + 0.55] : [zf - 0.45, -L + 0.75, zr + 0.35]) box(0.02, 0.035, 0.09, e(0.004), y0 + pick(0.07, 0.24, 0.07), z, 0xf08a1c);
    { const y = y1 - pick(0.42, 0.34, 0.24), z = endZ(y, 1); box(0.06, 0.05, 0.03, k * (hw - pick(0.14, 0.3, 0.16)), y, z + 0.004, 0xf4f1e2); } // the white lamps at the front
    // the tail: a block of lamps in each corner (round ones on the small one) over a red triangle
    if (kind === "small") for (const [y, col] of [[0.98, 0], [0.83, 0xf08a1c]]) { const g = new THREE.CylinderGeometry(0.062, 0.07, 0.06, 18); g.rotateX(Math.PI / 2); g.translate(k * (hw - 0.3), y, endZ(y, -1) - 0.008); if (col) paint.push([g, col]); else tail.push(g); }
    else {
      const neu = !old; box(neu ? 0.13 : 0.3, neu ? 0.42 : 0.13, 0.05, k * (hw - (neu ? 0.13 : 0.24)), neu ? 0.86 : 0.88, zr - 0.012, dark); box(neu ? 0.09 : 0.13, neu ? 0.2 : 0.09, 0.05, k * (hw - (neu ? 0.13 : 0.18)), neu ? 0.94 : 0.88, zr - 0.02, 0, tail); box(0.09, neu ? 0.1 : 0.09, 0.05, k * (hw - (neu ? 0.13 : 0.31)), neu ? 0.76 : 0.88, zr - 0.02, 0xf08a1c);
    }
    const tri = new THREE.CylinderGeometry(0.09, 0.09, 0.015, 3); tri.rotateX(Math.PI / 2); tri.rotateZ(Math.PI); tri.translate(k * (hw - pick(0.2, 0.34, 0.2)), pick(0.58, 0.66, 0.58), endZ(pick(0.58, 0.72, 0.58), -1) - 0.008); paint.push([tri, 0xc41a1a]);
    const leg = [k * (hw - 0.3), y0 - 0.03]; box(0.06, 0.06, 0.5, leg[0], leg[1], zf - pick(0.4, 0.65, 0.5), 0x8b8f93); box(0.06, 0.06, 0.5, leg[0], leg[1], zr + pick(0.4, 0.65, 0.4), 0x8b8f93); // the corner legs, folded up
    // the tow bar: an A from the ball to under the floor
    const bar = roundBox(0.07, 0.11, Math.hypot(0.62, V.bar + 0.5), 0.015); bar.rotateY(-k * Math.atan2(0.62, V.bar + 0.5)); bar.translate(k * 0.31, BALL_Y - 0.03, -(V.bar + 0.5) / 2 - 0.05); paint.push([bar, 0x7e8488]);
  }
  if (kind !== "small") { box(V.wid * 0.62, old ? 0.6 : 0.58, 0.03, 0, old ? 1.6 : 1.61, zr - 0.004, dark); box(V.wid * 0.57, old ? 0.51 : 0.5, 0.03, 0, old ? 1.6 : 1.61, zr - 0.01, 0, glass); } // the rear window
  box(V.wid - 0.3, 0.08, V.len - 0.5, 0, y0 - 0.02, (zf + zr) / 2, dark); box(V.wid - 0.2, 0.07, 0.07, 0, R, -L, 0x55595d); // floor and axle
  box(0.13, 0.13, 0.34, 0, BALL_Y + 0.02, -0.12, dark); box(0.05, 0.16, 0.05, 0, BALL_Y + 0.13, -0.3, dark); // the coupling with its handbrake
  box(0.05, 0.62, 0.05, 0.13, BALL_Y + 0.12, -0.45, 0x9da2a6); { const g = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 14); g.rotateZ(Math.PI / 2); g.translate(0.13, 0.2, -0.45); paint.push([g, dark]); } // the jockey wheel, wound up
  box(0.62, 0.09, 0.62, 0, y1 + 0.03, zf - pick(1.5, 1.6, 1.9), 0xd9dcdd); if (kind !== "small") box(0.4, 0.07, 0.4, 0.3, y1 + 0.03, zr + 0.9, 0xd9dcdd); // the hatches in the roof
  if (kind === "new") box(0.06, 0.07, V.len - 1.9, hw - 0.12, y1 + 0.02, (zf + zr) / 2 - 0.2, 0xb9bdc0); // the awning's rail
  bicycle(paint, pick(0xe8e8e4, 0xb8322a, 0x2f4f46), zf + pick(0.26, 0.22, 0.32), 0.52);

  const add = (g, m, o = tip) => { const e = new THREE.Mesh(g, m); e.castShadow = true; o.add(e); return e; };
  add(mergeGeo(paint), mat(0xffffff, { vertexColors: true, roughness: 0.42, shine: true }));
  add(mergeGeo(glass), mat(0x2b3036, { roughness: 0.1, shine: true })).castShadow = false;
  const tailM = mat(0x9c1414, { roughness: 0.3, emissive: 0xff2412, emissiveIntensity: 0.1 }); add(mergeGeo(tail), tailM).castShadow = false;
  const flat = (w, h, x, y, z, m, turn, lean = 0) => { const e = add(new THREE.PlaneGeometry(w, h), m); e.castShadow = false; e.position.set(x, y, z); e.rotation.set(lean, turn, 0, "YXZ"); };
  const plateM = mat(0xffffff, { map: plateTex(regNo(C.name)), roughness: 0.5 }), nameM = mat(0xffffff, { map: caravanName(kind), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 });
  { const y = pick(0.7, 0.9, 0.66); flat(0.52, 0.13, 0, y, endZ(y, -1) - 0.012, plateM, Math.PI); }
  if (race) { const m = mat(0xffffff, { map: vanNumber(race.num), transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -3 }), s = pick(0.62, 0.56, 0.7); for (const k of [1, -1]) flat(s, s, k * (hw + 0.012), pick(1.02, 0.86, 0.92), k > 0 ? zf - V.len * pick(0.4, 0.86, 0.5) : zf - V.len * pick(0.3, 0.42, 0.36), m, k * Math.PI / 2); }
  if (kind !== "small") flat(0.8, 0.2, old ? -0.45 : 0, old ? 2.08 : 2.15, zr - 0.012, nameM, Math.PI);
  if (kind === "small") for (const k of [1, -1]) flat(0.66, 0.165, k * (hw + 0.006), 0.86, zf - 0.95, nameM, k * Math.PI / 2);
  else { const [za, ya] = O[old ? 3 : 2], [zb, yb] = O[old ? 4 : 3], a = Math.atan2(za - zb, yb - ya); flat(0.8, 0.2, 0, (ya + yb) / 2 + Math.sin(a) * 0.012, (za + zb) / 2 + Math.cos(a) * 0.012, nameM, 0, -a); }
  const wheels = [1, -1].map((k) => {
    const w = new THREE.Group(); w.position.set(k * (hw - 0.07), R, -L); w.rotation.y = k > 0 ? 0 : Math.PI; tip.add(w);
    const spin = new THREE.Group(); w.add(spin); add(tyreGeo(R, 0.19), mat(0x17181a, { roughness: 0.9 }), spin); add(rimGeo(R, 0.19, false, 0xc9cdd0, 0x2a2c2f), mat(0xffffff, { vertexColors: true, roughness: 0.4, shine: true }), spin).castShadow = false;
    spin.userData.k = k; return spin; // (the right one is turned round, so it rolls the other way)
  });
  // d: its weight's place behind the ball, a little before the axle; K: how unwillingly it turns (m²); hc: how high its weight is
  return { V, kind, root, tip, core, L, d: L * 0.94, K: (V.len * V.len + V.wid * V.wid) / 12, hw: hw - 0.08, hc: V.hc, R, wheels, tailM, plateM };
}
const caravanNames = {};
function caravanName(kind) {
  const neu = kind !== "old";
  if (caravanNames[kind]) return caravanNames[kind];
  const c = document.createElement("canvas"); c.width = 256; c.height = 64; const x = c.getContext("2d");
  x.fillStyle = x.strokeStyle = kind === "new" ? "#8e1c26" : neu ? "#4a4038" : "#3d3a35"; x.textAlign = "center"; x.font = (neu ? "italic 600 44px Georgia, serif" : "800 38px Rubik, Arial, sans-serif"); x.fillText(neu ? CARAVAN_NAME : CARAVAN_NAME.toUpperCase(), 128, 42);
  x.lineWidth = 3; x.beginPath(); if (neu) { x.moveTo(72, 50); x.quadraticCurveTo(128, 64, 184, 50); } else for (const y of [22, 31, 40]) { x.moveTo(8, y); x.lineTo(32, y); x.moveTo(224, y); x.lineTo(248, y); } x.stroke();
  const q = new THREE.CanvasTexture(c); q.anisotropy = 4; return (caravanNames[kind] = q);
}
// a bicycle across the tow bar, at z, its wheels at height y: always along on a holiday
function bicycle(list, col, z, y) {
  const r = 0.33, cy = y + r, dark = 0x1b1c1e, tube = (a, b, w, c = col) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.CylinderGeometry(w, w, l, 7); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]) - Math.PI / 2); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z); list.push([g, c]); };
  const back = [-0.54, cy], front = [0.54, cy], crank = [-0.1, cy - 0.04], seat = [-0.24, cy + 0.5], head = [0.36, cy + 0.52];
  for (const [x] of [back, front]) { const g = new THREE.TorusGeometry(r - 0.02, 0.019, 6, 28); g.translate(x, cy, z); list.push([g, dark]); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; tube([x - Math.cos(a) * r * 0.92, cy - Math.sin(a) * r * 0.92], [x + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92], 0.003, 0xaeb3b7); } }
  for (const [a, b] of [[back, crank], [back, seat], [crank, seat], [crank, head], [seat, head], [front, [0.33, cy + 0.66]]]) tube(a, b, 0.017);
  tube(seat, [-0.27, cy + 0.62], 0.013, 0x9aa0a4); const s = roundBox(0.27, 0.06, 0.13, 0.025); s.translate(-0.27, cy + 0.65, z); list.push([s, dark]);
  const h = roundBox(0.05, 0.03, 0.5, 0.012); h.translate(0.31, cy + 0.68, z); list.push([h, dark]);
  const c = new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14); c.rotateX(Math.PI / 2); c.translate(crank[0], crank[1], z); list.push([c, 0x74797d]);
  for (const x of [-0.54, 0.54]) { const g = roundBox(0.3, 0.03, 0.16, 0.01); g.translate(x, y - 0.03, z); list.push([g, 0x8b8f93]); } const g = roundBox(1.4, 0.04, 0.05, 0.01); g.translate(0, y - 0.05, z); list.push([g, 0x8b8f93]);
}
// @license-end
