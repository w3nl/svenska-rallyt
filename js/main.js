// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the race, the car's physics, the camera, the menus and the game loop.

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem("rallyt-" + k); return v === null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem("rallyt-" + k, v); } catch (_) {} }
};
const fmt = (v) => { if (v == null || !isFinite(v)) return "–"; const m = Math.floor(v / 60), s = v % 60; return m + ":" + (s < 10 ? "0" : "") + num(s, 2); };

// mode: "menu" (car turns round), "race", "pause", "result"
let mode = "menu", theme = store.get("theme", "sommar"), carI = +store.get("car", 0) || 0;
if (!THEMES[theme]) theme = "sommar";
if (!CARS[carI]) carI = 0;
const st = { x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, steer: 0, idx: 0, half: false, lap: 1, lapStart: 0, laps: [], best: null, running: false, finished: false, startIdx: 10 };
let C = CARS[carI], me = null, countdown = 0, now = 0, camH = 0, sendTimer = 0;

function playerName() { return ($("name").value || "").trim().slice(0, 16) || t("player"); }

// ---------- the car ----------
function buildMyCar() {
  if (me) { scene.remove(me.group); disposeTree(me.group); }
  C = CARS[carI]; me = makeCar(C); scene.add(me.group);
  carInfo();
}
function carInfo() {
  $("cName").textContent = C.name; $("cDesc").textContent = tx(C.desc);
  const pct = (v) => Math.round(Math.max(8, Math.min(100, v * 100)));
  $("spec").textContent = t("spec", { kmh: C.kmh, t: num(C.t100, 1) });
  $("stats").innerHTML = [[t("statAcc"), (20 - C.t100) / 12], [t("statTop"), (C.kmh - 100) / 130], [t("statGrip"), C.grip / 1.25], [t("statSteer"), C.steer / 1.25]]
    .map(([l, v]) => `<span>${l}</span><i style="--w:${pct(v)}%"></i>`).join("");
}
function place(i, side = 0) {
  const s = S[i];
  st.x = s.x + s.nx * side; st.z = s.z + s.nz * side; st.h = Math.atan2(s.tx, s.tz);
  st.vx = st.vz = st.steer = 0; st.y = 0; st.idx = i;
}
// starting grid: two side by side, three rows; alone you start in the middle of the road
function gridSlot(n, alone) { return { i: [10, 10, 5, 5, 1, 1][n], side: alone ? 0 : n % 2 ? -3.2 : 3.2 }; }
function resetCar() { place(nearest(st.x, st.z, 0, M / 2)); }

// ---------- menus ----------
function setTheme(k, quiet) {
  theme = k; store.set("theme", k);
  document.querySelectorAll("#themes button").forEach((b) => b.classList.toggle("on", b.dataset.th === k));
  buildWorld(k); place(10); camH = st.h;
  st.best = +store.get("best-" + k, 0) || null;
  $("best").textContent = fmt(st.best);
  if (!quiet) netSend("hello", myHello());
}
function setCar(i) {
  carI = (i + CARS.length) % CARS.length; store.set("car", carI);
  buildMyCar(); netSend("hello", myHello());
}
document.querySelectorAll("#themes button").forEach((b) => (b.onclick = () => setTheme(b.dataset.th)));
$("prev").onclick = () => setCar(carI - 1);
$("next").onclick = () => setCar(carI + 1);
$("go").onclick = () => startRace(true);
$("name").value = store.get("name", "");
$("name").addEventListener("change", () => { store.set("name", playerName()); netSend("hello", myHello()); });
$("join").onclick = () => netJoin($("code").value || newRoomCode());
$("newCode").onclick = () => { $("code").value = newRoomCode(); netJoin($("code").value); };
$("leave").onclick = () => netLeave();
$("copy").onclick = async () => {
  const url = location.origin + location.pathname + "?room=" + NET.code;
  try { await navigator.clipboard.writeText(url); $("copy").textContent = t("copied"); }
  catch (_) { $("copy").textContent = url; }
  setTimeout(() => ($("copy").textContent = t("copyLink")), 2500);
};
$("resume").onclick = () => resume();
$("quit").onclick = () => toMenu();
$("pauseBtn").onclick = () => pause();
$("reset").onclick = () => resetCar();

function onNetChange() {
  const on = netOn();
  $("mpOff").hidden = on; $("mpOn").hidden = !on;
  $("roomCode").textContent = NET.code;
  $("netStatus").textContent = NET.status;
  const list = [`<li><b>${esc(playerName())}</b> · ${esc(C.name)} (${t("you")})</li>`]
    .concat(Object.values(NET.peers).map((p) => `<li><b>${esc(p.name || "…")}</b> · ${esc(CARS[p.car] ? CARS[p.car].name : "")}</li>`));
  $("peers").innerHTML = list.join("");
  const ready = canStart();
  $("go").disabled = !ready;
  $("go").textContent = !ready ? t("connecting") : on && peerCount() ? t("startAll") : t("start");
  if (mode === "result") showResult();
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function showPanel(id) { ["choose", "pauseCard", "result"].forEach((p) => ($(p).hidden = p !== id)); $("menu").hidden = !id; }

// Which race the room is in. Every race has a key "epoch:starter": an epoch (a counter) and the id of the player
// who started it. A new start takes an epoch one higher than any this player has seen, so it outranks every race
// so far. Every player keeps the start with the highest key (epoch first, then the starter's id) and ignores lower
// ones, so whatever order starts arrive in, and whatever the players' clocks say, everyone ends up in the same
// race: two Starts pressed at once settle on the higher key, and a late, stale start never replaces a newer race.
// Three more rules keep newcomers in step (see "Racing together" in AGENTS.md):
// - Start for everyone waits until every connected player's hello has arrived (canStart()), so the newcomer's
//   counter already knows the room's epoch;
// - a player who is racing answers a lower start with its own race, so the sender joins that race;
// - a player racing a lower race who hears (hello) of someone racing a higher one joins that one.
// A start is only joined when it is the highest race this player has seen (NET.top), so a late start never
// pulls anyone back. One parser checks every race id, wherever it comes from; epochs stay below EPOCH_MAX.
const EPOCH_MAX = 999999999;
function raceKey(id) {
  const m = /^(\d{1,9}):([A-Za-z0-9_-]{1,40})$/.exec(String(id || ""));
  return m ? { e: +m[1], who: m[2] } : null;
}
function raceAfter(a, b) {
  const A = raceKey(a), B = raceKey(b);
  if (!A) return false; if (!B) return true;
  return A.e !== B.e ? A.e > B.e : A.who > B.who;
}
// NET.top: the highest race this player has seen anywhere (start, hello or pos), joined or not
function seeRace(id) {
  const k = raceKey(id); if (!k) return;
  if (k.e > NET.epoch) NET.epoch = Math.min(k.e, EPOCH_MAX);
  if (raceAfter(id, NET.top)) NET.top = id;
}
function racingNow() { return !!NET.race && !st.finished && mode !== "menu" && mode !== "result"; }
function startRace(broadcast) {
  if (!canStart()) return;
  let order = [NET.selfId || "me"];
  if (netOn()) order = [NET.selfId, ...Object.keys(NET.peers)].sort();
  const id = Math.min(NET.epoch + 1, EPOCH_MAX) + ":" + (NET.selfId || "me");
  seeRace(id);
  if (broadcast && netOn()) netSend("start", { theme, order, id });
  beginRace(theme, order, id);
}
function remoteStart(th, order, id, from) {
  seeRace(id);
  if (id !== NET.top || id === NET.race) {
    // not the highest race we know of (or the one we are in): if we are racing, tell the sender which one
    if (from && racingNow() && id !== NET.race) netSendTo("start", { theme: NET.raceTheme, order: NET.raceOrder, id: NET.race }, from);
    return;
  }
  beginRace(th, order, id);
}
function beginRace(th, order, id) {
  NET.race = id || ""; NET.raceTheme = th; NET.raceOrder = order;
  if (th !== theme) setTheme(th, true);
  const slot = gridSlot(Math.max(0, order.indexOf(NET.selfId || "me")) % 6, order.length < 2);
  place(slot.i, slot.side); st.startIdx = slot.i; camH = st.h;
  Object.assign(st, { lap: 1, laps: [], half: false, running: false, finished: false });
  NET.results = {};
  for (const id in NET.peers) { NET.peers[id].cur = null; NET.peers[id].shown = false; }
  mode = "race"; document.body.classList.remove("inmenu"); showPanel(null);
  if (!osc) startSound();
  countdown = 3.99;
}
function pause() {
  if (mode !== "race") return;
  mode = "pause"; showPanel("pauseCard");
  $("pauseNote").hidden = !netOn();
}
function resume() { if (mode === "pause") { mode = "race"; showPanel(null); } }
function toMenu() {
  mode = "menu"; st.running = false; countdown = 0; $("big").textContent = "";
  document.body.classList.add("inmenu"); showPanel("choose"); place(10); onNetChange();
}
function finish() {
  st.running = false; st.finished = true;
  const total = st.laps.reduce((a, b) => a + b, 0), best = Math.min(...st.laps);
  netSend("done", { total, best, r: NET.race });
  st.total = total;
  mode = "result"; document.body.classList.add("inmenu"); showResult();
}
function showResult() {
  showPanel("result");
  const rows = [{ name: playerName() + " (" + t("you") + ")", total: st.total, best: Math.min(...st.laps), me: true }]
    .concat(Object.entries(NET.results).map(([, r]) => r))
    .sort((a, b) => a.total - b.total);
  const waiting = Object.keys(NET.peers).filter((id) => !NET.results[id]).map((id) => NET.peers[id].name);
  $("resultBody").innerHTML =
    `<p>${esc(C.name)} · ${t(theme)}</p>` +
    `<ol>${rows.map((r) => `<li${r.me ? ' class="me"' : ""}><b>${esc(r.name)}</b> ${fmt(r.total)} <small>${t("bestLapSmall", { t: fmt(r.best) })}</small></li>`).join("")}</ol>` +
    (waiting.length ? `<p class="help">${esc(t("stillRacing", { names: waiting.join(", ") }))}</p>` : "") +
    `<p>${t("yourLaps", { laps: st.laps.map(fmt).join(" · ") })}</p><p>${t("bestEver")} <b>${fmt(st.best)}</b></p>`;
}
$("back").onclick = () => toMenu();

// menu and pause actions from the keyboard and the controller (input.js)
function uiAction(a, from) {
  if (mode === "menu") {
    if (document.activeElement && /^(INPUT)$/.test(document.activeElement.tagName)) return;
    if (from === "stick" || from === "pad" || from === "keys") {
      if (a === "left") setCar(carI - 1);
      else if (a === "right") setCar(carI + 1);
      else if (a === "up" || a === "down") setTheme(theme === "sommar" ? "vinter" : "sommar");
      else if (a === "ok" && from !== "keys") startRace(true);
    }
  } else if (mode === "race") {
    if (a === "pause") pause();
    else if (a === "reset") resetCar();
  } else if (mode === "pause") {
    if (a === "ok" || a === "pause") resume();
    else if (a === "back") toMenu();
  } else if (mode === "result") {
    if (a === "ok" || a === "back" || a === "pause") toMenu();
  }
}

// ---------- sound ----------
let ac, osc, filt;
function startSound() {
  try {
    ac = ac || new AudioContext();
    osc = ac.createOscillator(); osc.type = "sawtooth";
    filt = ac.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 600;
    const g = ac.createGain(); g.gain.value = 0.035;
    osc.connect(filt).connect(g).connect(ac.destination); osc.start();
  } catch (_) {}
}

// ---------- physics ----------
// The engine: dv/dt = a·gas − b·v on tarmac. Full gas settles at the top speed (a/b), and from standstill
// v(t) = top·(1 − e^(−b·t)), so b follows from the 0-100 time and a from the top speed.
function carEngine(c) {
  const top = c.kmh / 3.6, b = -Math.log(1 - (100 / 3.6) / top) / c.t100;
  return { a: b * top, b };
}
function stepCar(dt) {
  const ctl = st.running && mode === "race";
  const fx = Math.sin(st.h), fz = Math.cos(st.h), rx = Math.cos(st.h), rz = -Math.sin(st.h);
  let vf = st.vx * fx + st.vz * fz, vl = st.vx * rx + st.vz * rz;

  // surface: 0 road, 1 verge, 2 terrain, 3 ice
  st.idx = nearest(st.x, st.z, st.idx, 40);
  const s = S[st.idx], lat = Math.abs((st.x - s.x) * s.nx + (st.z - s.z) * s.nz);
  let surf = lat < W / 2 + 0.3 ? 0 : lat < W / 2 + 3.5 ? 1 : 2;
  if (T.winter && lakes.some((l) => (l.x - st.x) ** 2 + (l.z - st.z) ** 2 < l.r * l.r)) surf = 3;
  const eng = carEngine(C), gripBase = T.grip[surf] * C.grip;

  const target = ctl ? input.steer : 0;
  st.steer += (target - st.steer) * Math.min(1, dt * (Math.abs(target) > 0.05 ? 6 : 9));
  const gas = ctl ? input.gas : 0, brk = ctl ? input.brake : 0, hand = ctl && input.hand;
  if (gas) vf += vf < -0.5 ? 38 * gas * dt : eng.a * T.max[surf] * gas * dt; // gas while rolling backwards brakes first
  if (brk) vf -= vf > 1 ? 38 * brk * dt : 12 * brk * dt * (vf > -10 ? 1 : 0);
  if (hand) vf -= vf * 0.9 * dt;
  vf -= vf * (eng.b + [0, 0.25, 0.8, 0][surf]) * dt; // air and rolling drag, more on gravel and grass
  if (!gas && !brk) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 2 * dt);
  // hills off the road: uphill slows you down, downhill speeds you up
  const gy = surf === 2 ? groundY(st.x, st.z) : 0;
  const slope = gy > 0.01 ? (groundY(st.x + fx * 2, st.z + fz * 2) - gy) / 2 : 0;
  vf -= 9.8 * Math.sin(Math.atan(slope)) * dt;

  // Steering turns the car, not its momentum: the velocity stays where it was in the world, so after a turn
  // part of it points sideways (slip). The tyres' grip then wears that sideways part down; on tarmac most of it
  // is turned into forward speed, on snow, ice or with the handbrake much less is, so the car slides.
  st.vx = fx * vf + rx * vl; st.vz = fz * vf + rz * vl;
  st.h += st.steer * 2.3 * C.steer * Math.max(-1, Math.min(1, vf / 6)) / (1 + Math.abs(vf) / 45) * (hand ? 1.6 : 1) * dt;
  const fx2 = Math.sin(st.h), fz2 = Math.cos(st.h), rx2 = Math.cos(st.h), rz2 = -Math.sin(st.h);
  vf = st.vx * fx2 + st.vz * fz2; vl = st.vx * rx2 + st.vz * rz2;
  const grip = hand ? gripBase * 0.18 : gripBase, before = Math.hypot(vf, vl);
  vl *= Math.exp(-grip * dt);
  // of the speed the sideways damping took away, give back a share as forward speed (never more than before)
  const after = Math.hypot(vf, vl), keep = after + (before - after) * Math.min(0.85, grip / 8);
  if (Math.abs(vf) > 0.5) vf = Math.sign(vf) * Math.sqrt(Math.max(0, keep * keep - vl * vl));
  st.vx = fx2 * vf + rx2 * vl; st.vz = fz2 * vf + rz2 * vl;
  st.x += st.vx * dt; st.z += st.vz * dt;

  // bumping into trees, rocks, houses, moose and the other cars
  let hit = 0;
  const bump = (ox, oz, r, bounce) => {
    const dx = st.x - ox, dz = st.z - oz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return;
    const d = Math.sqrt(d2) || 1, nx = dx / d, nz = dz / d;
    st.x = ox + nx * r; st.z = oz + nz * r;
    const vn = st.vx * nx + st.vz * nz;
    if (vn < 0) { st.vx -= (1 + bounce) * vn * nx; st.vz -= (1 + bounce) * vn * nz; st.vx *= 0.6; st.vz *= 0.6; hit = Math.max(hit, -vn); }
  };
  for (const o of obstacles) bump(o.x, o.z, o.r + 1.3, 0.5);
  for (const id in NET.peers) { const g = NET.peers[id].mesh && NET.peers[id].mesh.group; if (g && g.visible) bump(g.position.x, g.position.z, 2.6, 0.2); }
  if (hit > 4) rumble(Math.min(1, hit / 20), 140);

  // laps: half way round, then over the line
  const prev = st.idx, ni = nearest(st.x, st.z, st.idx, 40);
  if (ni > M * 0.45 && ni < M * 0.55) st.half = true;
  if (prev > M * 0.8 && ni < M * 0.2 && st.half && st.running) {
    const lt = now - st.lapStart; st.laps.push(lt); st.lapStart = now; st.half = false;
    if (st.best == null || lt < st.best) { st.best = lt; store.set("best-" + T.key, lt); }
    $("best").textContent = fmt(st.best);
    if (st.lap >= LAPS) finish(); else st.lap++;
  }
  if (prev < M * 0.2 && ni > M * 0.8) st.half = false;
  st.idx = ni;

  // dust or snow spray
  const speed = Math.hypot(st.vx, st.vz);
  if ((Math.abs(vl) > 3.5 && speed > 6) || (surf > 0 && speed > 8) || (T.winter && speed > 14)) {
    for (const k of [-1, 1]) if (Math.random() < 0.7) puff(st.x - fx2 * 1.6 + rx2 * k * 0.9, st.z - fz2 * 1.6 + rz2 * k * 0.9, surf || T.winter ? 1.3 : 0.8);
  }

  // draw the car
  st.y += (gy - st.y) * Math.min(1, dt * 12);
  me.group.position.set(st.x, st.y, st.z); me.group.rotation.y = st.h;
  me.body.rotation.z += ((-vl * 0.012) - me.body.rotation.z) * Math.min(1, dt * 8);
  me.body.rotation.x += (((brk ? 0.03 : 0) - (gas ? 0.025 : 0) - Math.atan(slope)) - me.body.rotation.x) * Math.min(1, dt * 6);
  me.wheels[0].rotation.y = me.wheels[1].rotation.y = st.steer * 0.45;
  me.wheels.forEach((w) => { w.children[0].rotation.x += vf * dt / 0.42; });
  return { vf, gas };
}

// where everyone is in the race: laps done plus the way round this lap
function progress(lap, idx, finished) { return finished ? 1e9 : (lap - 1) * M + idx; }

// ---------- loop ----------
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener("resize", resize);

let last = performance.now();
function tick(ts) {
  // physics takes at most 50 ms per frame; the race clock and the countdown follow real time, also after the tab
  // was in the background, so lap times and shared starts stay true
  const real = Math.max(0, (ts - last) / 1000), dt = Math.min(0.05, real); last = ts;
  pollInput();
  const frozen = mode === "pause" && !netOn();
  if (!frozen) now += real;
  if (countdown > 0 && !frozen) {
    countdown -= real;
    const n = Math.floor(countdown);
    $("big").textContent = n > 0 ? n : t("go");
    // the race starts at the moment the countdown passed 1, also when a long frame jumped over it
    if (countdown <= 1 && !st.running) { st.running = true; st.lapStart = now - (1 - countdown); }
    if (countdown <= 0) $("big").textContent = "";
  }
  const { vf, gas } = frozen ? { vf: 0, gas: 0 } : stepCar(dt);
  if (!frozen) { stepDust(dt); stepSnow(dt, now, st.x, st.z); }
  stepGhosts(dt);

  // send our position to the others
  if (netOn() && (mode === "race" || mode === "pause" || mode === "result")) {
    sendTimer -= dt;
    if (sendTimer <= 0) {
      sendTimer = 1 / 15;
      const r = (n) => Math.round(n * 100) / 100;
      netSend("pos", { x: r(st.x), z: r(st.z), h: r(st.h), v: r(vf), s: r(st.steer), l: st.lap, i: st.idx, f: st.finished, r: NET.race });
    }
  }

  // camera
  const port = innerHeight > innerWidth;
  if (mode === "menu") {
    const a = now * 0.25, D = port ? 11 : 9;
    camera.position.set(st.x + Math.sin(a) * D, st.y + (port ? 5.5 : 4), st.z + Math.cos(a) * D);
    camera.lookAt(port ? st.x : st.x - Math.cos(a) * 2.2, st.y + (port ? 1.8 : 1.2), port ? st.z : st.z + Math.sin(a) * 2.2);
  } else {
    let dh = st.h - camH; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); camH += dh * Math.min(1, dt * 2.2);
    const D = port ? 24 : 17, H = port ? 30 : 19;
    camera.position.lerp(new V3(st.x - Math.sin(camH) * D, st.y + H, st.z - Math.cos(camH) * D), Math.min(1, dt * 6));
    camera.lookAt(st.x + Math.sin(st.h) * 5, st.y, st.z + Math.cos(st.h) * 5);
  }
  sun.position.set(st.x - 40, 70, st.z - 30); sun.target.position.set(st.x, 0, st.z);

  // HUD and engine
  const kmh = Math.round(Math.abs(vf) * 3.6);
  const gears = [0, 40, 70, 105, 145, 185], g = Math.max(1, gears.filter((v) => kmh >= v).length);
  const lo = gears[g - 1], hi = gears[g] || 240, rpm = Math.min(1, (kmh - lo) / (hi - lo)), dots = Math.round(rpm * 7);
  $("spd").textContent = kmh + " " + t("kmh");
  $("gear").textContent = g + " " + "●".repeat(dots) + "○".repeat(7 - dots);
  $("lap").textContent = Math.min(st.lap, LAPS) + " / " + LAPS;
  $("time").textContent = fmt(st.running ? now - st.lapStart : 0);
  const racers = netOn() ? Object.values(NET.peers).filter((p) => p.cur && p.cur.r === NET.race) : [];
  $("posBox").hidden = !racers.length;
  if (racers.length) {
    const mine = progress(st.lap, st.idx, st.finished);
    const ahead = racers.filter((p) => progress(p.cur.l, p.cur.i, p.cur.f) > mine).length;
    $("pos").textContent = ahead + 1 + " / " + (racers.length + 1);
  }
  if (osc) { osc.frequency.setTargetAtTime(55 + rpm * 110 + g * 8 + (gas ? 10 : 0), ac.currentTime, 0.05); filt.frequency.setTargetAtTime(400 + rpm * 900 + (gas ? 400 : 0), ac.currentTime, 0.05); }

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

// ---------- start ----------
document.querySelectorAll("#langs button").forEach((b) => (b.onclick = () => setLang(b.dataset.lang)));
function onLangChange() {
  carInfo(); onNetChange();
  $("best").textContent = fmt(st.best);
  if (mode === "result") showResult();
}
resize();
applyLang();
buildMyCar();
setTheme(theme, true);
showPanel("choose");
onNetChange();
const params = new URLSearchParams(location.search), invite = params.get("room") || params.get("kamer");
if (invite) { $("code").value = invite; $("mp").open = true; netJoin(invite); }
requestAnimationFrame(tick);
// @license-end
