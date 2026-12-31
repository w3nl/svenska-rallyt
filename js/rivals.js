// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the opponents you race against: on your own, or in a room that its host fills up with them (fill.js).
//
// An opponent does not steer a wheel: it is a point on the road, s metres along it and d metres to the right of its
// middle, with a speed along the road (v) and across it (vd). It drives at the speed its car's engine and the bends
// allow (the road's curvature, the season's grip, braking in time), takes the inside of a bend, moves over for whoever
// is slower and stays behind where there is no room. Only your own car has the full physics of stepCar(); a bump
// between you and an opponent shares the momentum by both masses all the same (collideStep() in collide.js).
// Everything happens in the fixed step (stepRivals()); drawRivals() only draws between two steps.

// A room sends a driver as the place in this list: only add at its end, and raise NET_PROTO (net.js) with it.
const RIVAL_NAMES = ["Astrid", "Nils", "Elsa", "Rune", "Maja", "Olle", "Saga", "Viggo", "Tuva", "Ove", "Ebba", "Sixten",
  "Sven", "Bengt", "Fredrik", "Gustaf", "Olof", "Sten", "Arvid", "Vidar", "Björn", "Leif", "Sigurd", "Ivar",
  "Ingrid", "Malin", "Lovisa", "Britta", "Inga", "Gunilla", "Freja", "Linnea", "Alva", "Tova", "Åsa"];
// Every driver has a character of their own, the same in every race, so you get to know them. bend, pull and slip multiply
// what the difficulty gives them (settings.js); room: metres more (or less) they leave behind whoever is in front; early: how
// far ahead they move over for someone slower; wait: how quickly they react to Go; off: how much harder they pull away in
// the first seconds; guard: they move over in front of who comes up behind (never into someone beside them, and there is
// always room left on one side).
const CHARACTERS = {
  bold: { icon: "🔥", bend: 1.07, pull: 1, slip: 3, room: -0.4, early: 0.75, wait: 0.6, off: 1, guard: 0 },
  tidy: { icon: "🎯", bend: 0.99, pull: 1.01, slip: 0.2, room: 2.5, early: 1.4, wait: 1, off: 1, guard: 0 },
  quick: { icon: "⚡", bend: 0.98, pull: 1, slip: 1, room: 0, early: 1, wait: 0.1, off: 1.25, guard: 0 },
  stubborn: { icon: "🐂", bend: 1, pull: 0.99, slip: 0.8, room: 0, early: 1, wait: 1, off: 1, guard: 1.7 }
};
const DRIVERS = { Astrid: "bold", Nils: "tidy", Elsa: "quick", Rune: "stubborn", Maja: "tidy", Olle: "bold", Saga: "stubborn", Viggo: "quick", Tuva: "quick", Ove: "stubborn", Ebba: "bold", Sixten: "tidy",
  Sven: "stubborn", Bengt: "tidy", Fredrik: "quick", Gustaf: "bold", Olof: "tidy", Sten: "stubborn", Arvid: "stubborn", Vidar: "bold", Björn: "stubborn", Leif: "quick", Sigurd: "bold", Ivar: "quick",
  Ingrid: "tidy", Malin: "quick", Lovisa: "bold", Britta: "stubborn", Inga: "tidy", Gunilla: "stubborn", Freja: "quick", Linnea: "tidy", Alva: "bold", Tova: "quick", Åsa: "bold" };
const RIVAL_OFF = 8; // seconds that a quick starter pulls harder
function driverChar(name) { return CHARACTERS[DRIVERS[name]] || CHARACTERS.tidy; }
// a driver's character in words, for the lists: "🔥 bold"
function driverLine(name) { const k = DRIVERS[name]; return k ? CHARACTERS[k].icon + " " + t("drv_" + k) : ""; }
const RIVAL_LONG = 5.2, RIVAL_SIDE = 2.15; // nose to nose behind each other, and middle to middle beside each other
let RIVALS = [], rivalWay = null;

// how many there are: SETTINGS.rivalCount, in a championship its own, and in a room as many as fill it up (NET.bots, fill.js); how well they drive is the difficulty (settings.js)
function rivalTotal() { return netOn() ? (NET.bots ? NET.bots.l.length : 0) : st.cup ? st.cup.foes.length : SETTINGS.rivalCount; }

// The road as they read it: filmRoad() (intro.js) gives its length and curvature; grip2 is the square of the speed a
// bend of one metre allows. Worked out again when the world was built again (S is new then).
function rivalRoad() {
  if (rivalWay && rivalWay.S === S) return rivalWay;
  const R = filmRoad(), n = R.n, grip2 = new Float64Array(n);
  if (T.stage) for (let i = 0; i < 12; i++) R.kap[i] = R.kap[n - 1 - i] = 0; // nothing joins a stage's two ends
  for (let i = 0; i < n; i++) grip2[i] = (iceK[i] === 1 ? T.grip[3] * ICE_ROAD_GRIP : T.grip[0]) * (T.winter ? 2.2 : 1.45);
  rivalWay = Object.assign(R, { S, grip2 });
  for (const r of RIVALS) rivalPace(r);
  return rivalWay;
}
// how fast this opponent takes every piece of the road: the bend's speed, then braking in time before it
function rivalPace(r) {
  const R = rivalWay, n = R.n, vb = r.vb = new Float64Array(n), dec = T.winter ? 4.5 : 7;
  const V = r.def.tow ? CARAVANS[r.def.tow.kind] : null, most = V ? TIP_G * (V.wid / 2 - 0.08) / V.hc * VAN_FIRM : Infinity; // (with a caravan: before that lifts a wheel, js/towrace.js)
  for (let i = 0; i < n; i++) vb[i] = Math.min(75, Math.sqrt(Math.min(most, R.grip2[i] * r.grip * r.bend) / Math.max(1e-4, Math.abs(R.kap[i]))));
  for (let q = T.stage ? 1 : 0; q < 2; q++) for (let i = n - (T.stage ? 2 : 1); i >= 0; i--) {
    const j = (i + 1) % n; vb[i] = Math.min(vb[i], Math.sqrt(vb[j] * vb[j] + 2 * dec * (R.len[i + 1] - R.len[i])));
  }
}
// the road sample s metres along
function roadIndex(R, s) {
  s = T.stage ? Math.max(0, s) : ((s % R.lap) + R.lap) % R.lap;
  let lo = 0, hi = R.n - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (R.len[m] <= s) lo = m; else hi = m - 1; }
  return lo;
}
function rivalLap(R) { return T.stage ? Infinity : R.lap; }
// metres from a to b along the road, the short way round on a lap
function roadGap(a, b, lap) { let g = b - a; if (lap !== Infinity) { if (g > lap / 2) g -= lap; else if (g < -lap / 2) g += lap; } return g; }

function clearRivals() {
  for (const r of RIVALS) { scene.remove(r.mesh.group); disposeTree(r.mesh.group); if (r.van) clearVan(r); }
  RIVALS = [];
}
// How well one drives, by the difficulty: on the grid, and again when you change it in a paused race, so that it always
// goes for them and for your own damage alike.
function rivalSkill(r) {
  const mine = r.def.tow ? towDef(CARS[r.like]) : CARS[r.like], skill = hardness(), own = carEngine(r.def), yours = carEngine(mine), pull = (c) => (c.awd ? T.max[0] + (1 - T.max[0]) * AWD_PULL : T.max[0]);
  r.bend = skill.bend * r.edge * r.edge * r.char.bend; r.pull = skill.pull * r.edge * r.char.pull; r.slip = skill.slip * r.char.slip;
  // halfway between their own car and yours (without its bought parts, or they would tune along with you), so a race in the slowest car is as open as one in the fastest
  r.eng = { a: (own.a * pull(r.def) + yours.a * pull(mine)) / 2 * r.pull, b: (own.b + yours.b) / 2 }; r.grip = (r.def.grip + mine.grip) / 2;
  rivalPace(r);
}
// The first n of these cars (best match first) with which Göteborg and Trollhättan have as many cars in the race. Only
// when that cannot come out even one of them has one more, or a car from neither town makes up the number. field: the cars that are in the race already.
function evenTowns(cars, n, field) {
  const total = n + field.length, half = Math.ceil(total / 2), other = total % 2, count = {}, out = [];
  for (const c of field) { const k = townOf(c.name); count[k] = (count[k] || 0) + 1; }
  for (const c of cars) {
    const k = townOf(c.name); if (out.length >= n || (count[k] || 0) >= (k ? half : other)) continue;
    count[k] = (count[k] || 0) + 1; out.push(c);
  }
  return out;
}
// The opponents of a new race, on the grid in front of you: cars that go about as well as yours, each another one,
// the drivers picked at random, with as many different characters as there can be. You start at the back, so there is
// something to overtake. like: the car they should be a match for (in a room not always yours).
// field: the cars of the players in the race; with them both towns get as many cars (evenTowns()).
function pickRivals(n, like0 = carI, tow = false, field = [CARS[like0]]) {
  const as = (c) => (tow ? towDef(c) : c), own0 = CARS[like0], own = as(own0); // (tow: by how they go with a caravan, js/towrace.js); as it comes: what you bought for it (garage.js) is your advantage
  const like = (c) => Math.abs(c.kmh - own.kmh) / 25 + Math.abs(c.t100 - own.t100) / 2 + Math.random() * 0.6;
  const near = CARS.filter((c) => c !== own0 && !field.includes(c) && !c.own).map((c) => [like(as(c)), c]).sort((a, b) => a[0] - b[0]).map((c) => c[1]), cars = evenTowns(near, n, field);
  const names = RIVAL_NAMES.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const seen = {}, turn = {}; names.forEach((x) => { const k = DRIVERS[x]; turn[x] = seen[k] = (seen[k] || 0) + 1; });
  names.sort((a, b) => turn[a] - turn[b]); // first one of each character, then the seconds
  return cars.map((def, k) => ({ name: names[k], def, edge: 1.04 - 0.08 * Math.random() })); // no two drive quite as well
}
// Building their cars took a moment at Start, so on your own the next race's opponents are picked ahead in the menu
// and their cars built one by one in quiet moments (buildRivalsAhead(), a chore), as many as the memory allows
// (CARS_KEPT() in main.js); placeRivals() takes them when they still fit the car you drive and how many you race.
let rivalNext = null; // { like, n, cars, foes: [{ name, def, edge, mesh }] }
function buildRivalsAhead() {
  if (mode !== "menu" || netOn() || !worldOk || typeof CARS_KEPT !== "function" || !CARS_KEPT()) return;
  const n = SETTINGS.rivalCount;
  if (!rivalNext || rivalNext.like !== carI || rivalNext.n !== n || rivalNext.cars !== CARS.length) { dropRivalsAhead(); rivalNext = { like: carI, n, cars: CARS.length, foes: pickRivals(n) }; }
  const f = rivalNext.foes.find((x) => !x.mesh);
  if (f && !aheadJob) aheadCar("rival", raceSteps(f.def, f.name), (car) => { if (rivalNext && rivalNext.foes.includes(f)) { f.mesh = car; chore(buildRivalsAhead, true); } else disposeTree(car.group); }); // a piece at a time (aheadStep() in main.js)
}
function dropRivalsAhead() {
  if (rivalNext) for (const f of rivalNext.foes) if (f.mesh) disposeTree(f.mesh.group);
  rivalNext = null;
}
function placeRivals() {
  if (typeof aheadDone === "function") aheadDone("rival"); // one half built ahead: the rest now
  clearRivals();
  const n = rivalTotal(), B = netOn() ? NET.bots : null;
  const ahead = !B && !st.cup && rivalNext && rivalNext.like === carI && rivalNext.n === n && rivalNext.cars === CARS.length ? rivalNext.foes : null;
  if (ahead) rivalNext = null; else dropRivalsAhead();
  if (!n) return;
  const foes = B ? botFoes(B) : st.cup ? cupFoes(st.cup).map((f) => ({ name: f.name, def: towRace() ? towDef(CARS.find((c) => c.name === f.car)) : CARS.find((c) => c.name === f.car), edge: f.edge, plate: f.plate })) : ahead || pickRivals(n); // the same ones all championship long
  const R = rivalRoad();
  for (let k = 0; k < foes.length; k++) {
    const slot = gridSlot(k, B ? NET.order.length : n + 1), { name, def, edge } = foes[k];
    const r = {
      id: "rival" + k, name, car: CARS.findIndex((c) => c.name === def.name), def, mesh: foes[k].mesh || raceCar(foes[k].plate ? { ...def, plate: foes[k].plate } : def, name),
      edge, char: driverChar(name), like: B ? B.like : carI, off: RIVAL_OFF, dmg: newDamage(), dents: [],
      s: R.len[slot.i], d: slot.side, i: slot.i, v: 0, vd: 0, yaw: 0, spin: 0, lane: (Math.random() - 0.5) * 1.6,
      lap: 1, back: 0, laps: [], lapAt: 0, done: false, total: 0, wait: 0.05 + Math.random() * 0.35 * driverChar(name).wait, skid: 0, skidTo: 0, vy: 0, y: null
    };
    rivalSkill(r); rivalAt(r); r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h;
    r.mesh.group.position.set(r.x, r.y, r.z); r.mesh.group.rotation.y = r.h;
    scene.add(r.mesh.group); RIVALS.push(r); if (def.tow) placeVan(r, k);
  }
}
// your own place on the grid: behind them all
function rivalGrid() { return gridSlot(RIVALS.length, RIVALS.length + 1); }

// where s and d are in the world, and which way it points there
function rivalAt(r) {
  const R = rivalRoad(), n = R.n;
  const L = R.lap; if (!T.stage) r.s = ((r.s % L) + L) % L; else r.s = Math.max(0, Math.min(R.len[n - 1] - 1, r.s));
  while (r.i < n - 1 && R.len[r.i + 1] <= r.s) r.i++;
  while (r.i > 0 && R.len[r.i] > r.s) r.i--;
  const i = r.i, j = T.stage ? Math.min(n - 1, i + 1) : (i + 1) % n, a = S[i], b = S[j];
  const f = Math.max(0, Math.min(1, (r.s - R.len[i]) / Math.max(0.01, R.len[i + 1] - R.len[i])));
  const nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f;
  r.x = a.x + (b.x - a.x) * f + nx * r.d; r.z = a.z + (b.z - a.z) * f + nz * r.d;
  const turn = R.ang[j] - R.ang[i];
  r.way = R.ang[i] + Math.atan2(Math.sin(turn), Math.cos(turn)) * f;
  // d grows to the right and a heading to the left, so moving to the right turns the nose the other way
  r.h = r.way - Math.atan2(r.vd, Math.max(6, r.v)) + r.yaw;
  if (r.y == null) r.y = heightAt(r.x, r.z, i);
}
// how far from the middle there is road to drive on, and how far a push may shove them: nothing gives beside a bridge,
// in a tunnel, between snowbanks or on a causeway
function rivalRoom(i) {
  const shut = bridgeK[i] > 0 || tunnelK[i] || iceK[i] || darkK[i] > 0 || T.banks || T.surf || cityK[i] || (T.canal && CANAL.cross.some((c) => Math.abs(c.i - i) < 12)) || (T.cuts && Math.max(snowCut[0][i], snowCut[1][i]) > 0.3);
  return shut ? [W / 2 - 1.3, W / 2 - 1.1] : [W / 2 - 1, W / 2 + 1.5];
}

// what stands or drives on the road, in metres along and across it: you, in a room the others, and a moose that is crossing
let rivalsClear = false; // nothing in their way: a championship works out how the stage ends (cupRest() in cup.js)
function roadUsers() {
  if (rivalsClear) return [];
  const R = rivalRoad(), list = [], m = S[st.idx], dh = st.h - R.ang[st.idx], off = (st.x - m.x) * m.nx + (st.z - m.z) * m.nz;
  if (!st.sunk && Math.abs(off) < W) {
    const side = Math.abs(Math.sin(dh)) * C.len / 2 + Math.abs(Math.cos(dh)) * C.wid / 2;
    list.push({ s: R.len[st.idx] + (st.x - m.x) * m.tx + (st.z - m.z) * m.tz, d: off, v: st.vx * m.tx + st.vz * m.tz, side: side + 1.25 });
  }
  if (typeof caravanOnRoad === "function") { const c = caravanOnRoad(R); if (c) list.push(c); } // your caravan, behind you or lying there
  for (const r of RIVALS) if (r.van) { const u = vanUser(r); if (u) list.push(u); } // and theirs (js/towrace.js)
  if (netOn()) for (const u of Object.values(NET.peers)) {
    const g = u.mesh && u.mesh.group; if (!g || !g.visible || !u.cur || u.cur.r !== NET.race) continue;
    const i = u.roadI = nearest(g.position.x, g.position.z, u.cur.i, 40), k = S[i], x = g.position.x - k.x, z = g.position.z - k.z, d = x * k.nx + z * k.nz, dh = g.rotation.y - R.ang[i], c = CARS[u.car];
    if (Math.abs(d) < W) list.push({ s: R.len[i] + x * k.tx + z * k.tz, d, v: u.cur.v * Math.cos(dh), side: Math.abs(Math.sin(dh)) * c.len / 2 + Math.abs(Math.cos(dh)) * c.wid / 2 + 1.25 });
  }
  for (const a of life.animals) {
    if (!a.cross) continue;
    if (a.roadS !== S) { const p = a.plan[1]; a.roadS = S; a.roadI = nearest(p.x0, p.z0, 0, Math.ceil(M / 2)); }
    const k = S[a.roadI], d = (a.o.x - k.x) * k.nx + (a.o.z - k.z) * k.nz;
    if (Math.abs(d) < W / 2 + 1.5) list.push({ s: R.len[a.roadI] + (a.o.x - k.x) * k.tx + (a.o.z - k.z) * k.tz, d, v: 0, side: 2.4 });
  }
  return list;
}

function stepRivals(dt) {
  if (!RIVALS.length || !(mode === "race" || mode === "result" || mode === "pause" || mode === "settings" || mode === "help" || mode === "watch")) return;
  if (netOn() && !botsMine()) { followRivals(dt); return; } // another player drives them
  const R = rivalRoad(), lap = rivalLap(R), users = roadUsers(), go = st.running || st.finished;
  for (const r of RIVALS) {
    r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h;
    if (go && r.wait > 0) r.wait -= dt;
    if (go && r.wait <= 0) driveRival(r, users, R, lap, dt);
  }
  // two of them never end up in each other: they slide apart, and the one behind lifts off
  for (let a = 0; a < RIVALS.length; a++) for (let b = a + 1; b < RIVALS.length; b++) {
    const p = RIVALS[a], q = RIVALS[b], g = roadGap(p.s, q.s, lap), dd = q.d - p.d, over = 1.95 - Math.abs(dd);
    if (Math.abs(g) > 4.7 || over <= 0) continue;
    const k = (dd < 0 ? -1 : 1) * Math.min(over / 2, 2 * dt); p.d -= k; q.d += k;
    const back = g > 0 ? p : q, front = g > 0 ? q : p;
    if (back.v > front.v) back.v = Math.max(front.v, back.v - 12 * dt);
  }
  if (RIVALS[0].van && !rivalsClear) partVans(lap, dt);
  for (const r of RIVALS) { const [, wall] = rivalRoom(r.i); r.d = Math.max(-wall, Math.min(wall, r.d)); rivalAt(r); rivalHeight(r, dt); }
}

function driveRival(r, users, R, lap, dt) {
  const n = R.n, i = r.i, [road] = rivalRoom(i), ch = r.char;
  r.off = Math.max(0, r.off - dt);
  const near = roadIndex(R, r.s + Math.max(6, r.v * 0.7));
  let want = Math.min(r.vb[i], r.vb[near]);
  // the inside of the bend it is coming to, else its own line; a skid carries it wide for a moment
  let lane = r.lane * (1 - Math.min(1, Math.abs(R.kap[near]) * 90)) - Math.max(-2.2, Math.min(2.2, R.kap[near] * 130));
  if (r.done) {
    if (T.stage) { // to the side in the run-out behind the finish, one behind the other
      const stop = R.len[n - 1] - 14 - (r.van ? 15 : 7) * Math.floor(r.place / 2);
      want = Math.min(want, Math.sqrt(Math.max(0, 9 * (stop - r.s)))); lane = r.place % 2 ? 3.4 : -3.4;
    } else want *= 0.7; // a lap of honour, out of nobody's way
  }
  // whoever is ahead and slower: past them on the side with room, else behind them
  const all = [], slows = T.winter ? 4.5 : 7; // how hard it brakes with something in the way
  const tail = r.van ? vanTail(r) : 0; // its own caravan has to come past them too
  for (const o of users) if (o.own !== r) all.push([roadGap(r.s, o.s, lap), o.d, o.v, o.side]);
  for (const o of RIVALS) if (o !== r) all.push([roadGap(r.s, o.s, lap), o.d, o.v, RIVAL_SIDE]);
  const block = all.filter(([g, , v]) => g > -RIVAL_LONG - tail && g < (11 + Math.max(0, r.v - v) * 2.4) * (v > 3 ? ch.early : 1)); // (for what stands still they are all careful)
  if (ch.guard && !r.done && !block.length) { // nothing in its own way: the nearest one coming up behind finds the door shut
    const b = all.filter(([g, , v]) => g < -RIVAL_LONG - tail - 1.5 && g > -18 - tail && v > 5 && v > r.v - 2).sort((a, c) => c[0] - a[0])[0];
    if (b) lane = Math.max(-ch.guard, Math.min(ch.guard, b[1]));
  }
  if (block.length) {
    const free = (d) => Math.abs(d) <= road + 0.01 && block.every(([, od, , side]) => Math.abs(d - od) >= side - 0.01);
    lane = Math.max(-road, Math.min(road, lane));
    // to the other side of what is ahead only where it could still stop behind it: not at the last moment
    const late = (d) => block.some(([g, od, v]) => g > 0 && (od - r.d) * (od - d) < 0 && r.v > v && g < RIVAL_LONG + 1 + (r.v * r.v - v * Math.abs(v)) / (2 * slows));
    if (!free(lane) || late(lane)) {
      const ways = block.flatMap(([, od, , side]) => [od - side, od + side]).filter(free);
      // the shortest way over, but never through a car that is right beside it
      const open = ways.filter((d) => !late(d) && !all.some(([g, od]) => Math.abs(g) < RIVAL_LONG && (od - r.d) * (od - d) < 0));
      lane = open.length ? open.reduce((a, b) => (Math.abs(b - r.d) < Math.abs(a - r.d) ? b : a)) : r.d;
    }
    let shut = false;
    for (const [g, od, v, side] of block) { // not past yet: no faster than leaves room, also behind what it has to cross behind on its way to that lane
      const near2 = Math.max(Math.min(r.d, lane), Math.min(Math.max(r.d, lane), od)); // the place on its way over that comes nearest
      if (g > 0 && Math.abs(od - near2) < side - 0.35) { const room = g - RIVAL_LONG - 0.8 - (v > 3 ? ch.room : 0); want = Math.min(want, Math.max(0, v + (room > 0 ? Math.sqrt(2 * slows * room) : room))); if (v < 0.5 && room < 1.5) shut = true; }
    }
    // it stands right behind something that stands still, and a car does not go sideways: it backs up a little, steering out
    r.shut = shut && Math.abs(r.v) < 1 ? (r.shut || 0) + dt : 0;
    if (r.shut > 0.6) { r.shut = 0; r.rev = 1.6; }
  }
  if (r.rev > 0) { r.rev -= dt; want = all.some(([g, od, , side]) => g < 0 && g > -RIVAL_LONG - tail - 2.5 && Math.abs(od - r.d) < side) ? 0 : -3; }
  // now and then a mistake: a slide that costs some speed
  if (r.skid > 0) { r.skid -= dt; want = Math.min(want, r.v * 0.99); r.v -= r.v * 0.22 * dt; }
  else { r.skidTo = 0; if (!r.done && r.v > 14 && Math.abs(R.kap[i]) > 0.004 && Math.random() < r.slip / 60 * dt * 4) { r.skid = 0.8 + Math.random() * 0.7; r.skidTo = Math.sign(R.kap[i]) * (0.3 + Math.random() * 0.25); } }

  const down = r.air ? 0 : 9.8 * Math.sin(Math.atan((S[Math.min(n - 1, i + 1)].y - S[i].y) / Math.max(0.5, R.len[i + 1] - R.len[i])));
  r.gas = r.v < want ? 1 : 0; r.brake = !r.gas && !r.air && r.v > 1 && want < r.v - 0.5 ? 1 : 0; // (its brake lights)
  if (r.air) { /* the wheels have nothing to push on */ }
  else if (r.gas) r.v = Math.min(Math.max(want, r.v), r.v + (r.eng.a * (r.off > 0 ? ch.off : 1) - r.eng.b * r.v - down) * dt);
  else r.v = Math.max(want, r.v - (T.winter ? 7 : 11) * dt);
  if (Math.abs(r.d) > W / 2 + 0.3) r.v -= r.v * 0.25 * dt; // on the verge
  const wave = T.surf ? surfAt(r.x, r.z, i) : null;
  if (wave) { r.v -= r.v * 0.5 * wave.k * dt; r.vd += 9 * wave.k * (wave.nx * S[i].nx + wave.nz * S[i].nz) * dt; }
  if (T.melt && !r.air && meltAt(r.x, r.z, i)) r.v -= r.v * 0.8 * dt; // through the meltwater
  r.v = Math.max(-8, r.v);
  // across the road: it steers over as fast as its speed lets it
  const most = Math.min(3.4, Math.abs(r.v) * (r.v < 0 ? 0.4 : 0.22)), over = Math.max(-most, Math.min(most, (lane - r.d) * 1.7));
  r.vd += (over - r.vd) * Math.min(1, dt * (r.air ? 0.5 : T.winter ? 3 : 4.5));
  // the nose turns into the bend, more on snow and gravel, and wobbles after a bump
  const drift = Math.max(-0.35, Math.min(0.35, R.kap[i] * r.v * r.v * (T.winter || T.gravel ? 0.022 : 0.009))) + (r.skid > 0 ? r.skidTo : 0);
  r.spin += ((drift - r.yaw) * 14 - r.spin * 6) * dt; r.yaw = Math.max(-1.2, Math.min(1.2, r.yaw + r.spin * dt));

  const s0 = r.s; r.s += r.v * dt; r.d += r.vd * dt;
  rivalCross(r, s0);
}
// It moved from s0 to r.s, by driving or by a push: over the finish, or a lap further. Call it before rivalAt(), which
// brings s back within the lap. Whoever goes back over the line has to pass it once more before a lap counts (r.back).
function rivalCross(r, s0) {
  if (r.done) return;
  const R = rivalRoad(), end = T.stage ? R.len[T.fin] : R.lap;
  if (!T.stage && r.s < 0) { r.back++; return; }
  if (s0 >= end || r.s < end) return;
  if (r.back) { r.back--; return; }
  const t0 = raceSec();
  r.laps.push(t0 - r.lapAt); r.lapAt = t0;
  if (r.lap < raceLaps()) { r.lap++; return; }
  rivalDone(r, t0);
}
// over the finish at this time; in a room it joins the others' results, which stay when the cars are gone
function rivalDone(r, t0) {
  r.done = true; r.total = t0; r.lost = !!(r.van && r.van.off); r.place = RIVALS.filter((o) => o.done).length - 1;
  if (netOn()) NET.results[r.id] = rivalRow(r);
  doneToast(r.name, r.total, (row) => row.id === r.id);
}
// it rides on the road, and flies over a jump as your car does (stepCar())
function rivalHeight(r, dt) {
  const g = heightAt(r.x, r.z, r.i), vg = r.gy == null ? 0 : Math.max(-20, Math.min(20, (g - r.gy) / dt)); r.gy = g;
  if (!T.jumps || !T.jumps.length) { r.y = g; r.air = false; return; }
  r.vy -= JUMP_FALL * dt; r.y += r.vy * dt;
  if (r.y <= g) { r.y = g; r.vy = vg; r.air = false; }
  else { r.y = Math.min(r.y, g + JUMP_AIR); r.air = r.air || r.y > g + 0.2; }
}
// A bump with your car (collideStep()): dvx and dvz, how much it changes this car's velocity, and mx and mz, how far it
// is moved out of yours, both in the world; turn is what the blow does to its nose.
function bumpRival(r, dvx, dvz, mx, mz, turn) {
  const s = S[r.i], s0 = r.s;
  r.v += dvx * s.tx + dvz * s.tz; r.vd += dvx * s.nx + dvz * s.nz;
  r.s += mx * s.tx + mz * s.tz; r.d += mx * s.nx + mz * s.nz;
  turn = Math.max(-4, Math.min(4, turn)); r.spin += turn;
  const [, wall] = rivalRoom(r.i); r.d = Math.max(-wall, Math.min(wall, r.d));
  if (netOn() && !botsMine()) tellBump(r, [dvx * s.tx + dvz * s.tz, dvx * s.nx + dvz * s.nz, mx * s.tx + mz * s.tz, mx * s.nx + mz * s.nz, turn]);
  else rivalCross(r, s0);
  rivalAt(r);
}
// A hit bends it where it was hit (hitMark(), collide.js), as it bends yours. Only to look at: it drives no slower, so
// ramming them gains you nothing.
function bendRival(r, hit) { bend(r.dmg, r.dents, hit, r.def); }
// its velocity in the world
function rivalSpeed(r) { const s = S[r.i]; return { x: s.tx * r.v + s.nx * r.vd, z: s.tz * r.v + s.nz * r.vd }; }

// draws them between the last two steps, with their wheels, lean, dust and, in the dark, their lamps
function drawRivals(alpha, dt) {
  if (typeof replaying === "function" && replaying()) return; // (introFrame() places them)
  const lamps = T.lamps || 0;
  for (const r of RIVALS) {
    const g = r.mesh.group, e = (a, b) => a + (b - a) * alpha, dh = Math.atan2(Math.sin(r.h - r.ph), Math.cos(r.h - r.ph));
    g.position.set(e(r.px, r.x), e(r.py, r.y), e(r.pz, r.z)); g.rotation.y = r.ph + dh * alpha;
    tiltCar(g, r.i, Math.min(1, dt * 14));
    if (r.dents.length) { dentCar(r.mesh, r.dents, r.dmg); r.dents = []; }
    brakeLights(r.mesh, r.brake || 0);
    const sag = tyreSag(r.dmg);
    if (!frozen() && Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < WEAR_FAR) wearPuffs(g.position, g.rotation.y, r.def, r.dmg, r.v, dt);
    const k = rivalWay ? rivalWay.kap[r.i] || 0 : 0, lean = Math.max(-0.07, Math.min(0.07, k * r.v * r.v * 0.004)) * (r.def.roll || 1), ease = Math.min(1, dt * 6);
    r.mesh.body.rotation.z += (lean + sag.z - r.mesh.body.rotation.z) * ease;
    r.mesh.body.rotation.x += ((r.air ? -Math.atan2(r.vy, Math.max(5, r.v)) * 0.7 : (r.gas ? -0.02 : 0.02) + sag.x) - r.mesh.body.rotation.x) * ease;
    r.mesh.wheels[0].rotation.y = r.mesh.wheels[1].rotation.y = Math.max(-0.45, Math.min(0.45, k * 5 - r.yaw));
    r.mesh.wheels.forEach((w) => { w.children[0].rotation.x += r.v * dt / (r.def.shape.r || 0.42); });
    if (r.mesh.lampM) r.mesh.lampM.emissiveIntensity = 0.12 + Math.max(lamps, darkK[r.i] || 0) * 2.4;
    if (!frozen() && Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 70) oilSmoke(r, r.h, r.def, r.gas ? 1 : 0, dt);
    if (!frozen() && !r.air && r.v > 8 && (T.gravel || T.winter || r.skid > 0) && Math.hypot(r.x - camera.position.x, r.z - camera.position.z) < 70) {
      const sx = Math.sin(r.h), cz = Math.cos(r.h);
      for (const side of [-1, 1]) if (Math.random() < 20 * dt) puff(r.x - sx * 1.7 + cz * side * 0.9, r.z - cz * 1.7 - sx * side * 0.9, 0.9, undefined, r.y);
    }
  }
  if (RIVALS.length && RIVALS[0].van) drawVans(alpha, dt);
}

// for the HUD's place and the result: how many are ahead of you, and the rows of the result list
function rivalsAhead(mine) {
  const tow = !!RIVALS.length && !!RIVALS[0].van, lost = tow && !towing(); // (without a caravan you are behind everyone who still has one: js/towrace.js)
  return RIVALS.filter((r) => { const gone = tow && (r.done ? !!r.lost : r.van.off); return gone === lost ? progress(r.lap, r.i, r.done) > mine : lost; }).length;
}
function rivalRow(r) { return { id: r.id, name: r.name, car: r.def.name, total: r.total, best: Math.min(...r.laps), ...(r.lost ? { lost: true } : {}) }; }
function rivalRows() { return netOn() ? [] : RIVALS.filter((r) => r.done).map(rivalRow); } // (in a room they are in NET.results)
function rivalsDriving() { return RIVALS.filter((r) => !r.done).map((r) => ({ id: r.id, name: r.name, driving: true, lap: r.lap, i: r.i, prog: progress(r.lap, r.i, false) })); }

// ---------- the engines round you ----------
// You hear the cars beside you: the opponents, and in a room the others, the nearest NEAR_VOICES of them within NEAR_FAR
// metres, each from its own side, with its own engine, its revs by its speed and Doppler. While watching you hear the car
// you follow, or what comes near the free camera. Called by render(); the voices are nearVoice() in audio.js.
const NEAR_VOICES = 2, NEAR_FAR = 45, nearCars = [null, null];
function nearEngines(on, follow) {
  const cars = [], p0 = freeCam ? camera.position : follow ? follow.mesh.group.position : st;
  const v0 = freeCam ? { x: 0, z: 0 } : follow ? { x: Math.sin(follow.cur.h) * follow.cur.v, z: Math.cos(follow.cur.h) * follow.cur.v } : { x: st.vx, z: st.vz };
  const add = (id, def, p, h, v, gas) => {
    const dx = p.x - p0.x, dz = p.z - p0.z, d = Math.hypot(dx, dz, (p.y || 0) - (p0.y || 0)); if (d > NEAR_FAR) return;
    // how fast it comes towards you, for the Doppler
    const vr = d < 0.5 ? 0 : -((Math.sin(h) * v - v0.x) * dx + (Math.cos(h) * v - v0.z) * dz) / d, m = camera.matrixWorld.elements;
    cars.push({ id, def, d, v, gas, level: 0.85 * Math.pow(1 - d / NEAR_FAR, 1.6), pan: Math.max(-0.9, Math.min(0.9, (dx * m[0] + dz * m[2]) / Math.max(5, d))), shift: 340 / (340 - Math.max(-60, Math.min(60, vr))) });
  };
  if (on) {
    for (const r of RIVALS) add(r.id, r.def, r, r.h, r.v, r.gas);
    if (netOn()) for (const p of Object.values(NET.peers)) if (p.mesh && p.mesh.group.visible) { const v = p.cur ? p.cur.v : 0; add(p.id, CARS[p.car], p.mesh.group.position, p.mesh.group.rotation.y, v, v > 2 ? 0.7 : 0); }
    cars.sort((a, b) => a.d - b.d); cars.length = Math.min(cars.length, NEAR_VOICES);
  }
  // a car keeps its voice while it is one of the nearest, so the sound never jumps from one car to the other
  for (let k = 0; k < NEAR_VOICES; k++) if (!cars.some((c) => c.id === nearCars[k])) { const c = cars.find((x) => !nearCars.includes(x.id)); nearCars[k] = c ? c.id : null; }
  for (let k = 0; k < NEAR_VOICES; k++) {
    const c = cars.find((x) => x.id === nearCars[k]);
    if (!c) { nearVoice(k, null); continue; }
    const gr = gearing(c.def); nearVoice(k, gr.e, Math.min(gr.e.red * 1.1, roadRevs(gr, c.v) * c.shift), c.gas ? 0.2 + 0.7 * c.gas : 0.1, c.level, c.pan);
  }
  return cars;
}
// the times of who is still driving come in on the result screen
setInterval(() => { if (mode === "result" && RIVALS.length && !RIVALS.shown) { showResult(); RIVALS.shown = RIVALS.every((r) => r.done); } }, 1000);
// @license-end
