// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: looking back at the race you have just driven, with the intro's cameras (🎬 on the result screen, on your
// own only). Your own way is the one the ghost car writes down (ghostWay in ghost.js); the opponents' ways are written down
// beside it. The film is a list of shots for openIntro() (intro.js): only where its cars drive comes from here (sh.plan), and
// which camera sees them well. The cars are the ones that drove it (INTRO.pool, `lent`), as they came in: dents and dirt too. The race's own clock runs along (raceSec()), so the train and the waves are where they were.

const REPLAY_SECS = 6.5;  // how long a shot takes, about
const REPLAY_CAMS = ["drone", "side", "chase", "side", "front"]; // by turns, where they see the car
const REPLAY_TREE = 11;   // metres: what stands higher in the way of the camera than this does not count
let replayFoes = [];      // the opponents of this race: { r, way: [x, z, y, h, …] }

function replayStart() { replayFoes = RIVALS.map((r) => ({ r, way: [] })); }
// from stepGhost(), at the same moments: k is how far back in this step
function replayNote(k) {
  const back = (a, b) => a - (a - b) * k;
  for (const { r, way } of replayFoes) way.push(back(r.x, r.px), back(r.z, r.pz), back(r.y, r.py), back(r.h, r.ph));
}
// (not in a room, where nothing is written down, nor with a caravan, whose way is not)
const replayCan = () => !netOn() && st.finished && !(typeof rig !== "undefined" && rig) && !towRace() && ghostWay.length > 8 * GHOST_HZ * 4 && ghostWay.length < GHOST_MAX * 4 && worldReady(level);
const replaying = () => (mode === "intro" || mode === "photo") && !!INTRO && !!INTRO.replay;
function replaySec() { const sh = INTRO.shots[INTRO.i]; return sh ? sh.from + INTRO.n / 60 : 0; }

// the race cut into shots; a jump comes in the middle of one, seen from beside the road
function replayShots() {
  const total = st.total, end = total + 1, jumps = [], names = ["me", ...replayFoes.map((f, k) => "foe" + k)], who = {}, out = [];
  who.me = { def: C, mesh: me, way: ghostWay }; replayFoes.forEach((f, k) => (who["foe" + k] = { def: f.r.def, mesh: f.r.mesh, way: f.way }));
  if (T.jumps) for (let n = 1, i = replayAt(ghostWay, 0, null).i; n < ghostWay.length / 4; n++) { const j = nearest(ghostWay[n * 4], ghostWay[n * 4 + 1], i, 60); if (T.jumps.some((u) => i <= u * M && j > u * M)) jumps.push(n / GHOST_HZ); i = j; }
  for (let at = 0; at < end - 0.01;) {
    const jump = jumps.find((e) => e > at + 1 && e < at + REPLAY_SECS + 1); let secs = jump ? Math.max(5, jump + 3 - at) : REPLAY_SECS;
    if (end - at - secs < 3) secs = end - at;
    out.push({ lv: level, from: at, secs, cars: names, who, like: end - at - secs < 0.01 ? "crane" : jump ? "side" : "", camAt: jump ? (jump - at) / secs : 0.5, camOff: 7, before: out[out.length - 1], plan: replayPlan }); at += secs;
  }
  out.mood = "drive"; return out;
}
// where a car was sec seconds into the race, and the road sample there (from sample i on, or anywhere)
function replayAt(way, sec, i) {
  const p = ghostAt(way, sec); p.i = i == null ? nearest(p.x, p.z, 0, Math.ceil(M / 2)) : nearest(p.x, p.z, i, 60); return p;
}
// one car's way through a shot, step by step, as filmPlan() gives it
function replayWay(way, sh, steps) {
  const R = rivalRoad(), out = []; let i = null, ph = null, pv = 0, turn = 0;
  for (let q = 0; q <= steps; q++) {
    const sec = sh.from + q / 60, p = replayAt(way, sec, i), n = ghostAt(way, sec + 1 / 60); i = p.i;
    const s = S[i], f = (p.x - s.x) * s.tx + (p.z - s.z) * s.tz, g = heightAt(p.x, p.z, i), far = Math.hypot(n.x - p.x, n.z - p.z) * 60;
    const v = far > 150 ? pv : far * (Math.sin(p.h) * (n.x - p.x) + Math.cos(p.h) * (n.z - p.z) < 0 ? -1 : 1); // (put back on the road: a jump, no speed)
    const dh = ph == null ? 0 : Math.atan2(Math.sin(p.h - ph), Math.cos(p.h - ph)) * 60; ph = p.h; turn += (dh - turn) * 0.15;
    const air = Math.max(0, p.y - g - 0.15), slip = v > 3 ? Math.atan2(Math.sin(p.h - Math.atan2(n.x - p.x, n.z - p.z)), Math.cos(p.h - Math.atan2(n.x - p.x, n.z - p.z))) : 0;
    out.push({ x: p.x, z: p.z, y: g + air, h: p.h, road: Math.atan2(s.tx, s.tz), mx: s.x + s.tx * f, mz: s.z + s.tz * f, my: s.y, i, v, gas: v >= pv - 0.02 ? 1 : 0,
      pitch: air > 0.05 ? -Math.atan2((n.y - p.y) * 60, Math.max(5, v)) * 0.7 : 0, roll: Math.max(-0.07, Math.min(0.07, turn * v * 0.004)), steer: Math.max(-0.8, Math.min(0.8, turn * 2.4 / Math.max(6, Math.abs(v)) * 1.6 - slip)) });
    pv = v;
  }
  return out;
}
function replayPlan(sh) {
  const steps = Math.round(sh.secs * 60), cars = sh.cars.map((k) => replayWay(sh.who[k].way, sh, steps + 45)), kap = rivalRoad().kap;
  const look = { cars: [cars[0]], foes: cars.slice(1), steps, kap }, n = Math.round(sh.from / REPLAY_SECS); // (the camera follows you, wherever the others are)
  if (!sh.cam) {
    const turns = REPLAY_CAMS.map((_, k) => REPLAY_CAMS[(n + k) % REPLAY_CAMS.length]), was = sh.before && sh.before.cam; // (the camera of the shot before only when no other sees it)
    for (const cam of new Set([...(sh.like ? [sh.like] : []), ...turns.filter((c) => c !== was), ...turns])) {
      sh.cam = cam; look.cam = filmCam(sh, look); if (replaySees(look)) break; sh.cam = null;
    }
    if (!sh.cam) sh.cam = n % 2 ? "front" : "chase";
  }
  look.cam = filmCam(sh, look); return { cars, steps, kap, cam: look.cam };
}
// does this camera see the car for most of the shot? Not through a tunnel's roof or a cutting's wall, and not through trees and houses
function replaySees(plan) {
  const way = plan.cars[0], N = 20; let bad = 0;
  for (let k = 0; k <= N; k++) {
    const q = Math.round(plan.steps * k / N), p = way[q], c = plan.cam[q], dx = c.x - p.x, dz = c.z - p.z, L = Math.hypot(dx, dz) || 1, H = c.y - p.y;
    const on = L < 12 && Math.abs((c.x - S[p.i].x) * S[p.i].nx + (c.z - S[p.i].z) * S[p.i].nz) < W / 2; // the camera is on the road itself
    if (!on && (tunnelK[p.i] || shelterK[p.i] > 0)) return false;
    let shut = false;
    for (const foe of plan.foes) { // nor a car right before the camera, or one the camera would drive through
      const o = foe[q], ox = o.x - p.x, oz = o.z - p.z, f = (ox * dx + oz * dz) / (L * L);
      if (c.y - o.y < 4 && Math.hypot(o.x - c.x, o.z - c.z) < 4.5) return false;
      if (f > 0.1 && f < 1 && f * H < 1.8 && Math.abs(ox * dz - oz * dx) / L < 1.6) shut = true;
    }
    for (const o of obstacles) {
      if (!SEE_NOT[o.kind]) continue; const ox = o.x - p.x, oz = o.z - p.z, f = (ox * dx + oz * dz) / (L * L); if (f < 0.04 || f > 1.05 || f * H > REPLAY_TREE) continue;
      if (Math.abs(ox * dz - oz * dx) / L < (o.kind === "tree" ? 1.3 : o.r)) { shut = true; break; }
    }
    for (let f = 0.2; !shut && f < 1; f += 0.2) if (groundY(p.x + dx * f, p.z + dz * f) > p.y + 0.8 + (H - 0.8) * f) shut = true; // a hill in between
    if (shut) bad++;
  }
  return bad <= 4;
}
const SEE_NOT = { tree: 1, house: 1, wall: 1, rock: 1 };

function openReplay() {
  if (mode !== "result" || !replayCan()) return;
  openIntro(null, replayShots(), true); if (!INTRO) return;
  opt("introSkip", (el) => (el.textContent = t("replayEnd"))); opt("replayBar", (el) => (el.hidden = false));
}
// k shots on or back
function replayGo(k) {
  if (!replaying() || INTRO.wait) return;
  const i = Math.max(0, Math.min(INTRO.shots.length - 1, INTRO.i + (k < 0 && INTRO.n > 90 ? 0 : k))); // (back: first to where this shot began)
  sfx("tick"); introShot(i);
}
// from introFrame(): how far the race is
function replayShow() {
  const sec = Math.min(st.total, replaySec()); let lap = 1, sum = 0; for (const l of st.laps) { sum += l; if (sec >= sum && lap < st.laps.length) lap++; }
  const txt = (T.stage ? "" : t("lap") + " " + lap + " / " + st.laps.length + "  ·  ") + fmt(sec).replace(/[.,]\d+$/, "") + " / " + fmt(st.total).replace(/[.,]\d+$/, "");
  opt("replayAt", (el) => { if (el.textContent !== txt) el.textContent = txt; });
}
// back to the result, which waited: the race's clock stood still
function replayEnd() {
  if (!INTRO) return; const pixels = INTRO.pixels;
  introClear(); INTRO = null; if (paceScale !== pixels) { paceScale = pixels; applyPixels(); }
  opt("intro", (el) => (el.hidden = true)); opt("replayBar", (el) => (el.hidden = true)); opt("introSkip", (el) => (el.textContent = t("introSkip")));
  document.body.classList.remove("inintro"); for (const c of [me, ...RIVALS.map((r) => r.mesh)]) c.body.rotation.set(0, 0, 0);
  mode = "result"; showResult(); last = performance.now(); opt("replayBtn", (b) => b.focus());
}
// @license-end
