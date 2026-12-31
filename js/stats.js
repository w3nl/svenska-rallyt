// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the statistics screen (📊 in the menu): how far and how long you drove, your races, your top speed and
// your best time on every track, for all cars together or one of them. Kept on this device only, in
// localStorage["rallyt-stats"]: { cars: { name: { m, s, races, laps, top, best: { level: seconds } } } }, metres,
// seconds and m/s. What you drive is counted in statNow and added to what is stored now and then (statSave()), so two
// tabs do not wipe out each other's kilometres.

let statNow = {}, statCar = "";
const statOwn = (o, k) => (o && typeof o === "object" && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const statNum = (v) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const statNew = () => ({ m: 0, s: 0, races: 0, laps: 0, top: 0, best: {} });
// b added to a: sums, the highest top speed, the quickest times
function statAdd(a, b) {
  for (const k of ["m", "s", "races", "laps"]) a[k] += statNum(statOwn(b, k));
  a.top = Math.max(a.top, statNum(statOwn(b, "top")));
  for (const lv in LEVELS) { const v = statNum(statOwn(statOwn(b, "best"), lv)); if (v && !(a.best[lv] <= v)) a.best[lv] = v; }
  return a;
}
// what is stored plus what is not stored yet, per car; anything broken in the storage counts as nothing
function statRead() {
  let o = null; try { o = JSON.parse(store.get("stats", "null")); } catch (_) { /* broken: start again */ }
  const cars = {};
  for (const { name } of CARS) { const a = statAdd(statAdd(statNew(), statOwn(statOwn(o, "cars"), name)), statOwn(statNow, name)); if (a.m || a.s || a.races || a.laps) cars[name] = a; }
  return cars;
}
function statSave() {
  if (!Object.keys(statNow).length) return;
  if (store.set("stats", JSON.stringify({ cars: statRead() }))) statNow = {}; // not stored (full, blocked): kept for the next time
}
const statMine = () => statNow[C.name] || (statNow[C.name] = statNew());
// from stepCar(): one step of a race at speed v (m/s)
function statDrive(dt, v) { const a = statMine(); a.m += v * dt; a.s += dt; if (v > a.top) a.top = v; }
// a lap (or a whole stage) in lt seconds, and a race driven to the finish
function statLap(lt) { const a = statMine(); a.laps++; if (!(a.best[T.key] <= lt)) a.best[T.key] = lt; statSave(); }
function statRace() { statMine().races++; statSave(); }
addEventListener("pagehide", statSave);
document.addEventListener("visibilitychange", () => { if (document.hidden) statSave(); });

// ---------- the screen ----------
function buildStats() {
  const cars = statRead(), names = Object.keys(cars), feud = feudScore();
  if (!cars[statCar]) statCar = "";
  const sum = statCar ? cars[statCar] : names.reduce((a, n) => statAdd(a, cars[n]), statNew());
  const h = Math.floor(sum.s / 3600), min = Math.floor(sum.s / 60) % 60;
  const box = (v, k) => `<div><b>${v}</b><span>${t(k)}</span></div>`;
  const won = garage().medals || {};
  const rows = Object.keys(LEVELS).map((lv) => {
    const L = LEVELS[lv]; let best = sum.best[lv] || 0, by = statCar || names.find((n) => cars[n].best[lv] === best) || "";
    // a best time from before the statistics: no car was kept with it
    const old = +store.get(BEST + lv, 0) || 0; if (!statCar && old && (!best || old < best - 1e-6)) { best = old; by = ""; }
    return `<tr${best ? "" : ' class="none"'}><td>${SEASONS[L.season].icon} ${esc(L.name)}${typeof medalOf === "function" && won[lv] ? medalCoin(won[lv]) : ""}</td><td>${best ? fmt(best) : "–"}</td>${statCar ? "" : `<td>${esc(by)}</td>`}</tr>`;
  }).join("");
  $("statsBody").innerHTML =
    (names.length ? `<div class="seg3" id="statCars" role="group" aria-label="${esc(t("statByCar"))}">${["", ...names].map((n) => `<button data-car="${esc(n)}" aria-pressed="${n === statCar}"${n === statCar ? ' class="on"' : ""}>${n ? esc(n) : t("statAll")}</button>`).join("")}</div>` : `<p class="help">${t("statNone")}</p>`) +
    `<div class="statgrid">${box(num(sum.m / 1000, sum.m < 1e5 ? 1 : 0) + " km", "statKm")}${box(t("statHm", { h, m: min }), "statTime")}${box(sum.races, "statRaces")}${box(Math.round(sum.top * 3.6) + " " + t("kmh"), "statSpeed")}</div>` +
    (feud.goteborg + feud.trollhattan ? `<h2>${t("statFeud")}</h2><div class="statgrid" id="statFeud">${Object.keys(FEUD_TOWNS).map((k) => `<div><b>${feud[k]}</b><span>${FEUD_TOWNS[k]}</span></div>`).join("")}</div><p class="help">${t("statFeudNote")}</p>` : "") +
    `<h2>${t("statBest")}</h2><table class="stattable"><thead><tr><th scope="col">${t("statTrack")}</th><th scope="col">${t("statTimeCol")}</th>${statCar ? "" : `<th scope="col">${t("statCarCol")}</th>`}</tr></thead><tbody>${rows}</tbody></table>` +
    `<p class="help">${t("statNote")}</p>`;
  $("statsBody").querySelectorAll("[data-car]").forEach((b) => (b.onclick = () => {
    statCar = b.dataset.car; buildStats();
    const again = [...document.querySelectorAll("#statCars button")].find((q) => q.dataset.car === statCar); if (again) again.focus({ preventScroll: true });
  }));
}
function openStats() {
  statCar = ""; buildStats(); showPanel("statsPanel"); mode = "stats";
  $("statsBack").focus({ preventScroll: true }); $("statsPanel").scrollTop = 0;
}
function closeStats() { mode = "menu"; showPanel("choose"); $("statsBtn").focus({ preventScroll: true }); }
// @license-end
