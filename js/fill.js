// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: opponents that fill up a room with few players. The host picks how many cars there should be
// (SETTINGS.roomFill, #fillBtn in the room); what is missing on the start comes from rivals.js, in front of the players.
//
// They are the same RIVALS on every screen (cars, names, map, places, results), but only one player drives them: the host,
// or the first racer when the host watches. That player's stepRivals() works as on your own and sends 15 times a second
// where each one is on the road (bots); everyone else's follow that (followRivals()): along the road, so they never cut a
// bend or leave it. Who bumps into one works out the blow on their own screen, where it happened, and tells the
// others (bump): who drives them gives them the push, everyone draws the dent.
//
// When nothing is heard from the driver for BOT_STALE ms (back in the menu, gone, a hidden tab) the next racer still
// there takes over from where the opponents are on their own screen. Everyone knows the same order (botRank()), so should
// two drive at once, the later one in it stops. Known limit: who comes in halfway does not see dents from before.

const BOT_MAX = 7, BOT_STALE = 1500; // 7 opponents at most, as on your own
const BOT_GRACE = 4000; // and nothing needs to be heard yet this long after the start: the countdown, a slow device
const BOT_LOOSE = 0.4;  // seconds that one you hit goes its own way here, until its driver has got the push too

// ---------- who they are ----------
// NET.bots: { by: who drives them first, like: the car they are a match for (its number in CARS), l: [[driver, car, edge], …],
// and only here: mine, whether you drive them now, src and at: from whom and when they were last heard, sent }
function botIds(b) { return b.l.map((_, k) => "rival" + k); }
function botsToSend(b) { return { by: b.by, like: b.like, l: b.l }; }
function botFoes(b) { return b.l.map(([who, car, edge]) => ({ name: RIVAL_NAMES[who], def: CARS[car], edge })); }
// the ones the host's start brings along, or null: a match for the middle one of the racers' cars
function makeBots(racers) {
  const n = Math.min(BOT_MAX, SETTINGS.roomFill - racers.length); if (n < 1) return null;
  const cars = racers.map((id) => (id === NET.selfId ? carI : NET.peers[id].car)).sort((a, b) => CARS[a].kmh - CARS[b].kmh), like = cars[cars.length >> 1];
  return { by: racers.includes(NET.selfId) ? NET.selfId : racers[0], like, l: pickRivals(n, like, false, cars.map((i) => CARS[i])).map((f) => [RIVAL_NAMES.indexOf(f.name), CARS.indexOf(f.def), Math.round(f.edge * 1000) / 1000]) };
}
// what came in with a start or a hello, checked against its grid; null when it makes no sense
function readBots(b, order) {
  const whole = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
  if (!b || typeof b.by !== "string" || !order.includes(b.by) || !whole(b.like, STOCK_CARS) || !Array.isArray(b.l) || !b.l.length || b.l.length > BOT_MAX) return null;
  if (!b.l.every((x) => Array.isArray(x) && whole(x[0], RIVAL_NAMES.length) && whole(x[1], STOCK_CARS) && x[2] > 0.5 && x[2] < 1.5)) return null;
  const c = { by: b.by, like: b.like, l: b.l.map((x) => x.slice(0, 3)) };
  return botIds(c).every((id, k) => order[k] === id) && !/^rival\d$/.test(b.by) ? c : null;
}
// a race begins with these (null: none); ago: it started so many seconds ago, so someone drives them already
function setBots(b, ago = 0) {
  NET.bots = b && netOn() ? { ...botsToSend(b), mine: b.by === NET.selfId && !ago, src: "", at: performance.now() + BOT_GRACE, sent: performance.now() } : null;
}

// ---------- who drives them ----------
function botRank(id) { const i = NET.order.indexOf(id); return id === NET.bots.by ? -1 : i < 0 ? Infinity : i; }
// do you drive them? Takes them over when it is your turn.
function botsMine() {
  const B = NET.bots, at = performance.now();
  if (!B || (mode === "watch" && !NET.race)) return false; // (who finished and watches the rest drives them on)
  if (B.mine) return true;
  if (!NET.race || at - B.at < BOT_STALE) return false;
  const here = (id) => id === NET.selfId || (NET.peers[id] && NET.peers[id].cur && NET.peers[id].cur.r === NET.race && at - NET.peers[id].cur.t < BOT_STALE);
  if ([B.by, ...NET.order].find(here) !== NET.selfId) return false;
  B.mine = true; B.sent = at;
  if (st.running || st.finished) for (const r of RIVALS) { r.wait = 0; r.off = 0; }
  return true;
}
// with your position: where they are, if you drive them, and the blows you gave them since the last time
function shareBots() {
  if (!NET.bots || !RIVALS.length) return;
  const n = (v, k = 100) => Math.round(v * k) / k;
  RIVALS.forEach((r, i) => {
    if (r.push || r.marks) netSend("bump", { r: NET.race, i, m: r.push ? r.push.map((v) => n(v, 1000)) : [0, 0, 0, 0, 0], d: (r.marks || []).map((h) => [h.lx, h.lz, h.nx, h.nz, h.d].map((v) => n(v, 1000))) });
    r.push = r.marks = null;
  });
  if (!botsMine()) return;
  sendFree("bots", { r: NET.race, c: RIVALS.map((r) => [n(r.s), n(r.d), n(r.v), n(r.vd), n(r.yaw, 1000), r.back, r.gas ? 1 : 0, ...r.laps.map((v) => n(v, 1000))]) });
  NET.bots.sent = performance.now();
}
const botNum = (v, lim) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= lim;
function onBots(d, id) {
  const B = NET.bots, at = performance.now();
  if (!B || !d || !d.r || d.r !== (NET.race || NET.watch) || !Array.isArray(d.c) || d.c.length !== RIVALS.length || !RIVALS.length) return;
  const fine = (c) => Array.isArray(c) && c.length >= 7 && c.length <= 7 + raceLaps() && [2e4, 20, 200, 50, 4, 50, 1].every((lim, k) => botNum(c[k], lim)) && c.slice(7).every((v) => botNum(v, 1e5) && v > 0);
  if (botRank(id) === Infinity || !d.c.every(fine)) return;
  // two at once: the one who comes first in the order goes on, unless it had fallen silent (a hidden tab) and only now wakes up
  if (B.mine) { if (at - B.sent < BOT_STALE && botRank(NET.selfId) < botRank(id)) return; B.mine = false; }
  else if (B.src !== id && at - B.at < BOT_STALE && botRank(B.src) < botRank(id)) return;
  B.src = id; B.at = at;
  d.c.forEach(([s, dd, v, vd, yaw, back, gas, ...laps], k) => {
    const r = RIVALS[k]; r.net = { s, d: dd, v, vd, yaw, gas, at };
    if (r.done || laps.length < r.laps.length) return;
    r.back = Math.max(0, Math.round(back)); r.laps = laps; r.lapAt = laps.reduce((a, b) => a + b, 0); r.lap = Math.min(raceLaps(), laps.length + 1);
    if (laps.length >= raceLaps()) rivalDone(r, r.lapAt);
  });
}

// ---------- following them ----------
function followRivals(dt) {
  const R = rivalRoad(), lap = rivalLap(R), at = performance.now();
  for (const r of RIVALS) {
    r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h;
    const c = r.net, near = (k) => Math.min(1, dt * k);
    r.s += r.v * dt; r.d += r.vd * dt;
    if (r.loose > 0) { r.loose -= dt; r.vd *= Math.exp(-2 * dt); r.spin -= (r.yaw * 14 + r.spin * 6) * dt; r.yaw += r.spin * dt; }
    else if (c) {
      const age = (at - c.at) / 1000, late = Math.min(BOT_STALE / 1000, age), to = c.s + c.v * late, e = roadGap(r.s, to, lap);
      if (Math.abs(e) > 25) { r.s = to; r.d = c.d; r.y = r.gy = null; r.vy = 0; r.i = roadIndex(R, to); r.px = null; }
      else { r.s += e * near(6); r.d += (c.d + c.vd * Math.min(0.15, late) - r.d) * near(8); }
      r.v += ((age < BOT_STALE / 1000 ? c.v : 0) - r.v) * near(10); r.vd = late < 0.3 ? c.vd : 0; r.yaw += (c.yaw - r.yaw) * near(8); r.spin = 0; r.gas = c.gas; r.brake = !c.gas && c.v < r.v - 0.3 ? 1 : 0;
    }
    const [, wall] = rivalRoom(r.i); r.d = Math.max(-wall, Math.min(wall, r.d));
    rivalAt(r); rivalHeight(r, dt);
    if (r.px == null) { r.px = r.x; r.py = r.y; r.pz = r.z; r.ph = r.h; } // put there, not slid
  }
}

// ---------- bumps ----------
// you hit one that another player drives: m is what bumpRival() did to it, along the road and across (speeds, metres) and its nose
function tellBump(r, m) { r.loose = BOT_LOOSE; r.push = (r.push || [0, 0, 0, 0, 0]).map((v, k) => v + m[k]); }
function tellDent(r, hit) { (r.marks = r.marks || []).push(hit); }
function onBump(d) {
  const r = d && d.r && d.r === (NET.race || NET.watch) && Number.isInteger(d.i) ? RIVALS[d.i] : null;
  if (!r || !NET.bots || !Array.isArray(d.m) || d.m.length !== 5 || ![60, 60, 5, 5, 20].every((lim, k) => botNum(d.m[k], lim)) || !Array.isArray(d.d) || d.d.length > 20) return;
  for (const x of d.d) if (Array.isArray(x) && x.length === 5 && x.every((v) => botNum(v, 5)) && x[4] >= 0 && x[4] <= 1) bendRival(r, { lx: x[0], lz: x[1], nx: x[2], nz: x[3], d: x[4] });
  if (!botsMine()) return;
  const [dv, dvd, ds, dd, turn] = d.m, s0 = r.s, [, wall] = rivalRoom(r.i);
  r.v += dv; r.vd += dvd; r.s += ds; r.d = Math.max(-wall, Math.min(wall, r.d + dd)); r.spin += Math.max(-4, Math.min(4, turn));
  rivalCross(r, s0); rivalAt(r);
}

// ---------- in the room ----------
// the host's button: each press the next number of cars; a guest reads what the host chose (L: the leader, null: you)
function fillInfo(L) {
  const on = netOn(), n = L ? L.fill || 0 : SETTINGS.roomFill, b = $("fillBtn"), p = $("fillNote");
  b.hidden = !on || !!L; b.textContent = n ? t("fillBtn", { n }) : t("fillOff");
  p.hidden = !on || !L || !n; p.textContent = t("fillNote", { n });
}
function nextFill() {
  SETTINGS.roomFill = ROOM_FILL[(ROOM_FILL.indexOf(SETTINGS.roomFill) + 1) % ROOM_FILL.length];
  saveSettings(); netSend("hello", myHello()); fillInfo(null);
}
// @license-end
