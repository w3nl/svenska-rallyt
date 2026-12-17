// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the version, the player's settings (sound and picture), the settings screen and installing
// as a web app. Raise GAME_VERSION together with CACHE in sw.js on every change to the game.

const GAME_VERSION = 24;

// in a frame on another site (or the Claude preview): no service worker and no install
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (_) { return true; } })();
const STANDALONE = matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;

const SETTINGS_DEFAULT = {
  sound: true, volume: 70, engine: true, effects: true,
  quality: matchMedia("(pointer: coarse)").matches ? "mid" : "high",
  fps: false, camera: "high", map: true, tilt: false
};
const SETTINGS = (() => {
  try { return Object.assign({}, SETTINGS_DEFAULT, JSON.parse(localStorage.getItem("rallyt-settings") || "{}")); }
  catch (_) { return Object.assign({}, SETTINGS_DEFAULT); }
})();
if (!["low", "mid", "high"].includes(SETTINGS.quality)) SETTINGS.quality = SETTINGS_DEFAULT.quality;
// the race camera: D metres behind the car, H above it, looking at a point ahead metres in front and up metres up;
// on a screen held upright it stands further back (port). C in a race goes to the next one.
const CAMS = {
  high: { D: 14, H: 11, ahead: 7, up: 0.5, port: [19, 21] },
  chase: { D: 8.5, H: 4, ahead: 9, up: 1.5, port: [11, 6] },
  low: { D: 6.5, H: 2.4, ahead: 12, up: 1.6, port: [8.5, 3.2] }
};
if (!CAMS[SETTINGS.camera]) SETTINGS.camera = "high";
function nextCamera() { const k = Object.keys(CAMS); SETTINGS.camera = k[(k.indexOf(SETTINGS.camera) + 1) % k.length]; saveSettings(); }
function saveSettings() { try { localStorage.setItem("rallyt-settings", JSON.stringify(SETTINGS)); } catch (_) {} }

// what each picture quality means
const QUALITY = {
  low: { ratio: 1, shadow: 0, grass: 0, lupins: 0 },
  mid: { ratio: 1.5, shadow: 1024, grass: 0.5, lupins: 1 },
  high: { ratio: 2, shadow: 2048, grass: 1, lupins: 1 }
};
const Q = () => QUALITY[SETTINGS.quality];

// ---------- the settings screen ----------
let settingsFrom = "choose";

function buildSettings() {
  const on = (k) => (SETTINGS[k] ? t("on") : t("off"));
  const sw = (id, key, label) => `<div class="setrow"><span>${t(label)}</span><button id="${id}" role="switch" aria-checked="${!!SETTINGS[key]}" class="toggle">${on(key)}</button></div>`;
  const q = ["low", "mid", "high"].map((k) => `<button data-q="${k}" class="${SETTINGS.quality === k ? "on" : ""}">${t("q_" + k)}</button>`).join("");
  const cam = Object.keys(CAMS).map((k) => `<button data-cam="${k}" class="${SETTINGS.camera === k ? "on" : ""}">${t("cam_" + k)}</button>`).join("");
  const langs = Object.keys(LANGS).map((l) => `<button data-setlang="${l}" lang="${l}" class="${LANG === l ? "on" : ""}">${l.toUpperCase()}</button>`).join("");
  $("settingsBody").innerHTML =
    `<h2>${t("sound")}</h2>` +
    sw("setSound", "sound", "soundAll") +
    `<div class="setrow"><label for="setVolume">${t("volume")}</label><input type="range" id="setVolume" min="0" max="100" step="5" value="${SETTINGS.volume}"></div>` +
    sw("setEngine", "engine", "engineSound") +
    sw("setEffects", "effects", "effectsSound") +
    `<h2>${t("picture")}</h2>` +
    `<div class="setrow"><span>${t("quality")}</span><div class="seg3" id="setQuality">${q}</div></div>` +
    `<p class="help">${t("qualityHelp")}</p>` +
    `<div class="setrow"><span>${t("camera")}</span><div class="seg3" id="setCamera">${cam}</div></div>` +
    `<p class="help">${t("cameraHelp")}</p>` +
    sw("setMap", "map", "showMap") +
    sw("setFps", "fps", "showFps") +
    `<h2>${t("steering")}</h2>` +
    sw("setTilt", "tilt", "tiltSteer") +
    `<p class="help" id="tiltHelp">${t("tiltHelp")}</p>` +
    (SETTINGS.tilt ? tiltSliders() : "") +
    `<h2>${t("language")}</h2><div class="seg3" id="setLangs">${langs}</div>` +
    `<h2>${t("app")}</h2>` +
    `<button id="installBtn" class="ghost wide">${STANDALONE ? t("installedAlready") : t("install")}</button>` +
    `<div id="installInfo" class="help" hidden></div>` +
    `<p class="help">${t("version", { v: GAME_VERSION })} · <a href="https://github.com/w3nl/svenska-rallyt" target="_blank" rel="noopener">${t("source")}</a> · <a href="LICENSE" target="_blank">GPL-3.0</a></p>`;

  const toggle = (id, key, after) => {
    $(id).onclick = () => { SETTINGS[key] = !SETTINGS[key]; saveSettings(); after && after(); refreshSettings(id); };
  };
  toggle("setSound", "sound", applySound);
  toggle("setEngine", "engine", applySound);
  toggle("setEffects", "effects", applySound);
  toggle("setMap", "map");
  toggle("setFps", "fps", applyFps);
  // steering by moving the phone: an iPhone first asks for the motion sensors, and only from this tap
  $("setTilt").onclick = () => {
    if (SETTINGS.tilt) { SETTINGS.tilt = false; saveSettings(); applyTilt(); refreshSettings("setTilt"); return; }
    askTilt().then((ok) => {
      SETTINGS.tilt = ok; saveSettings(); applyTilt(); refreshSettings("setTilt");
      if (!ok) $("tiltHelp").textContent = t("tiltNo");
      else setTimeout(() => { if (mode === "settings" && SETTINGS.tilt && !tilt.seen && document.getElementById("tiltHelp")) $("tiltHelp").textContent = t("tiltNone"); }, 1500);
    });
  };
  document.querySelectorAll("#settings [data-tilt]").forEach((el) => (el.oninput = () => {
    SETTINGS[el.dataset.tilt] = +el.value; saveSettings(); tiltUpdate(); showTiltNow();
  }));
  $("setVolume").oninput = (e) => { SETTINGS.volume = +e.target.value; saveSettings(); applySound(); };
  $("setVolume").onchange = () => sfx("tick");
  document.querySelectorAll("#setQuality button").forEach((b) => (b.onclick = () => {
    if (SETTINGS.quality === b.dataset.q) return;
    SETTINGS.quality = b.dataset.q; saveSettings(); applyQuality(true); refreshSettings("q:" + b.dataset.q);
  }));
  document.querySelectorAll("#setCamera button").forEach((b) => (b.onclick = () => { SETTINGS.camera = b.dataset.cam; saveSettings(); refreshSettings("c:" + b.dataset.cam); }));
  document.querySelectorAll("#setLangs button").forEach((b) => (b.onclick = () => { setLang(b.dataset.setlang); refreshSettings("l:" + b.dataset.setlang); }));
  $("installBtn").onclick = installApp;
}

// the angles for steering by moving: each a slider, with what they make of the screen's tilt in a line below
function tiltSliders() {
  const row = (k) => { const [lo, hi, step] = TILT_RANGE[k];
    return `<div class="setrow"><label for="set-${k}">${t(k)} <b id="val-${k}"></b></label><input type="range" id="set-${k}" data-tilt="${k}" min="${lo}" max="${hi}" step="${step}" value="${tiltSet(k)}"></div>`; };
  return `<h3>${t("tiltPedals")}</h3>` + row("tiltRest") + row("tiltPedal") +
    `<h3>${t("tiltWheel")}</h3>` + row("tiltSteer") + row("tiltDead") +
    `<p class="help" id="tiltSpan"></p><p class="help" id="tiltNow"></p>`;
}
// the values beside the sliders, the ranges they give, and how the phone is held right now
function showTiltNow() {
  if (mode !== "settings" || !document.getElementById("tiltSpan")) return;
  const deg = (v) => Math.round(v) + "°";
  for (const k in TILT_DEFAULT) { const el = document.getElementById("val-" + k); if (el) el.textContent = deg(tiltSet(k)); }
  const rest = tiltSet("tiltRest"), full = tiltSet("tiltPedal"), dead = tiltSet("tiltDead"), lock = tiltSet("tiltSteer");
  $("tiltSpan").textContent = t("tiltSpan", {
    b0: deg(Math.max(0, rest - full)), b1: deg(rest - dead), g0: deg(rest + dead), g1: deg(Math.min(90, rest + full)), s0: deg(dead), s1: deg(lock)
  });
  $("tiltNow").textContent = tilt.seen ? t("tiltNow", { p: deg(tilt.pitch), r: deg(Math.abs(tilt.roll)),
    what: tilt.gas > 0 ? t("gas") : tilt.brake > 0 ? t("brake") : "–" }) : "";
}

// rebuild the screen (texts change with the language) and keep the focus where it was
function refreshSettings(focusId) {
  buildSettings(); showTiltNow();
  const el = focusId && (focusId.startsWith("q:") ? document.querySelector(`#setQuality [data-q="${focusId.slice(2)}"]`)
    : focusId.startsWith("c:") ? document.querySelector(`#setCamera [data-cam="${focusId.slice(2)}"]`)
    : focusId.startsWith("l:") ? document.querySelector(`#setLangs [data-setlang="${focusId.slice(2)}"]`) : $(focusId));
  if (el) el.focus();
}

function openSettings(from) {
  settingsFrom = from; buildSettings(); showTiltNow(); showPanel("settings"); mode = "settings";
  const first = document.querySelector("#settings button, #settings input"); if (first) first.focus();
}
function closeSettings() {
  if (settingsFrom === "pauseCard") { mode = "pause"; showPanel("pauseCard"); $("resume").focus(); }
  else { mode = "menu"; showPanel("choose"); }
}

// ---------- picture ----------
function applyQuality(rebuild) {
  const q = Q();
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.ratio));
  sun.castShadow = q.shadow > 0;
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.setScalar(q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  // the same season gives the same track, so a race carries on where it was; only the menu puts the car back
  if (rebuild && typeof level !== "undefined") { buildWorld(level); if (mode === "menu") menuPlace(true); }
  resize();
}

let fpsFrames = 0, fpsTime = 0;
function applyFps() { $("fps").hidden = !SETTINGS.fps; }
function countFps(real) {
  if (!SETTINGS.fps) return;
  fpsFrames++; fpsTime += real;
  if (fpsTime >= 0.5) { $("fps").textContent = Math.round(fpsFrames / fpsTime) + " FPS"; fpsFrames = 0; fpsTime = 0; }
}

// ---------- installing as a web app ----------
let installEvent = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; });
addEventListener("appinstalled", () => { installEvent = null; if (mode === "settings") refreshSettings("installBtn"); });

async function installApp() {
  const info = $("installInfo");
  if (STANDALONE) { info.textContent = t("installedAlready"); info.hidden = false; return; }
  if (installEvent) {
    try { installEvent.prompt(); await installEvent.userChoice; } catch (_) {}
    installEvent = null; return;
  }
  info.textContent = installHelp(); info.hidden = false;
}
function installHelp() {
  const ua = navigator.userAgent;
  if (EMBEDDED) return t("installEmbedded");
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return t("installIos");
  if (/Android/.test(ua)) return /Firefox/.test(ua) ? t("installAndroidFirefox") : t("installAndroid");
  if (/Firefox/.test(ua)) return t("installFirefox");
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return t("installMacSafari");
  return t("installDesktop");
}

// the service worker: installable and playable offline (not in a frame, and only over https or on this computer)
// It serves one whole release from its cache (offline first); here the page asks for a newer release: when the
// game opens (sw.js fetched past every HTTP cache), when it comes back to the front, and every half hour.
// A new release installs in the background and takes over: newVersionReady() then reloads, or offers to.
if ("serviceWorker" in navigator && !EMBEDDED && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
  const hadWorker = !!navigator.serviceWorker.controller; // the first install of all is no update
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadWorker) newVersionReady(); });
  addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
      const check = () => reg.update().catch(() => {}); // offline: try again later
      check();
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
    }).catch(() => {});
  });
}
// A new release is ready. In the menu and not in a room, the page simply reloads into it; otherwise (a race, a
// room, a result) the menu shows a Reload button, and going back to the menu on your own reloads (toMenu()).
let updateReady = false;
function newVersionReady() {
  updateReady = true;
  if (typeof mode !== "undefined" && mode === "menu" && !(typeof netOn === "function" && netOn())) { location.reload(); return; }
  const box = document.getElementById("updateBox"); if (box) box.hidden = false;
}
// @license-end
