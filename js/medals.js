// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: a bronze, a silver and a gold medal on every track, for your best lap or stage time. The times to beat
// are for the car you drive: medalBase() works out how long a clean drive takes it on this road, so gold is as open in
// the slowest car as in the fastest. As the car comes: what you bought for it in the garage is your advantage. Your best
// medal per track, in whichever car, is kept in the garage's record (garage(): `medals`), so a medal and its points are
// stored together. The game's own tracks and cars only.

// slow: how much longer than the clean drive it may take; pts: the points it is worth (a better one pays the difference)
const MEDALS = [{ id: "bronze", slow: 1.32, pts: 200 }, { id: "silver", slow: 1.15, pts: 500 }, { id: "gold", slow: 1.04, pts: 1000 }];
// How hard the clean drive takes the bends, against the opponents' road (rivalRoad() in rivals.js). Set so that it takes
// as long as an autopilot at the real controls did, within some 3%, on laps and stages, in slow and fast cars.
const MEDAL_BEND = 1.1;

// seconds of a clean drive with this car on the track that is built: a flying lap, or a stage from standstill
let medalKept = { S: null };
function medalBase(def) {
  if (medalKept.S !== S) medalKept = { S };
  if (medalKept[def.name]) return medalKept[def.name];
  const R = rivalRoad(), n = R.n, end = T.stage ? R.len[T.fin] : R.lap, dt = 1 / 30, r = { def: {}, grip: 1, bend: MEDAL_BEND };
  rivalPace(r); // the speed in every bend, and braking in time before it
  const e = carEngine(def), pull = e.a * (def.awd ? T.max[0] + (1 - T.max[0]) * AWD_PULL : T.max[0]);
  let s = 0, v = 0, t0 = 0, sec = 0;
  for (let lap = T.stage ? 1 : 0; lap < 2; lap++) {
    t0 = sec; if (s >= end) s -= end;
    let i = 0, j = 0;
    while (s < end && sec - t0 < 3600) {
      const ahead = s + Math.max(6, v * 0.7);
      while (i < n - 1 && R.len[i + 1] <= s) i++;
      while (j < n - 1 && R.len[j + 1] <= ahead) j++;
      const want = Math.min(r.vb[i], r.vb[j]), down = 9.8 * Math.sin(Math.atan((S[Math.min(n - 1, i + 1)].y - S[i].y) / Math.max(0.5, R.len[i + 1] - R.len[i])));
      v = Math.max(1, v < want ? Math.min(want, v + (pull - e.b * v - down) * dt) : Math.max(want, v - (T.winter ? 7 : 11) * dt));
      s += v * dt; sec += dt;
    }
  }
  return (medalKept[def.name] = sec - t0);
}
// what the three medals ask of your car here, in whole tenths, or null: a track or car of your own, or not built yet
function medalTimes(car = carI) {
  if (!worldReady(level) || !T || T.key !== level || !isLevel(level) || car >= STOCK_CARS) return null;
  const base = medalBase(CARS[car]); return MEDALS.map((m) => Math.round(base * m.slow * 10) / 10);
}
// the medals in the garage's record: { level: 1 (bronze) … 3 (gold) }
function medalsClean(o) {
  const out = {};
  if (o && typeof o === "object") for (const k in LEVELS) if (isLevel(k) && Object.prototype.hasOwnProperty.call(o, k) && [1, 2, 3].includes(o[k])) out[k] = o[k];
  return out;
}
const medalOf = (k) => garage().medals[k] || 0;
const medalCoin = (n) => `<i class="medal ${MEDALS[n - 1].id}" role="img" aria-label="${esc(t("medal" + n))}"></i>`;

// From finish(): your quickest lap (or the stage) of this race. st.medal: what the result screen shows
function medalFinish(time) {
  st.medal = null;
  const times = medalTimes(); if (!times) return;
  const got = times.filter((x) => time <= x).length, had = medalOf(level), key = level;
  st.medal = { got, had, time, times, pts: got > had ? MEDALS[got - 1].pts - (had ? MEDALS[had - 1].pts : 0) : 0 };
  if (got > had) changeGarage((g) => { // (again on what is stored by then: another tab may have won it already)
    const now = g.medals[key] || 0; if (now >= got) return;
    g.medals[key] = got; g.points += MEDALS[got - 1].pts - (now ? MEDALS[now - 1].pts : 0);
  });
  medalInfo(); walletInfo(); // the menu, for when you are back
}
function medalLine() {
  const m = st.medal; if (!m) return "";
  const next = m.got < 3 ? t("medalNext", { t: fmt(m.times[m.got]), s: num(Math.max(0.01, m.time - m.times[m.got]), 2), medal: t("medal" + (m.got + 1)).toLowerCase() }) : "";
  return `<p class="medals${m.pts ? " won" : ""}">${m.got ? medalCoin(m.got) : ""}<span>${m.got ? `<b>${t(m.pts ? "medalWon" : "medalAgain", { medal: t("medal" + m.got) })}</b>` : ""}` +
    `${m.pts ? `<small>${t("medalPts", { n: pts(m.pts) })}</small>` : ""}${next ? `<small>${next}</small>` : ""}</span></p>`;
}
// In the menu, under the track: the three times for this car, the medals you have in full colour. The line keeps its
// place while the track is still being built, so nothing under it moves.
function medalInfo() {
  opt("lMedals", (el) => {
    const mine = isLevel(level) && carI < STOCK_CARS, times = mine ? medalTimes() : null, have = isLevel(level) ? medalOf(level) : 0;
    el.innerHTML = mine ? MEDALS.map((m, i) => `<span class="${i < have ? "have" : ""}">${medalCoin(i + 1)}${times ? fmtShort(times[i]) : "–"}</span>`).reverse().join("") : "";
  });
}
const fmtShort = (v) => { const s = Math.round(v * 10) % 600 / 10; return Math.floor(Math.round(v * 10) / 600) + ":" + (s < 10 ? "0" : "") + num(s, 1); };
// @license-end
