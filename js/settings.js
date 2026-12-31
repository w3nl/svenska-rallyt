// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the version, the player's settings (sound and picture), the settings screen and installing
// as a web app. Raise GAME_VERSION together with CACHE in sw.js on every change to the game.

const GAME_VERSION = 163;

// in a frame on another site (or the Claude preview): no service worker and no install
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (_) { return true; } })();
// inside the Android app (android/): the game's files come from the app itself at this address
const ANDROID_APP = location.hostname === "appassets.androidplatform.net";
// inside the Linux app (linux/main.js): the same, at an address of its own
const LINUX_APP = location.protocol === "app:";
const IN_APP = ANDROID_APP || LINUX_APP;
// the public address of the game: invitation links and the privacy policy point here, also from the apps
const SITE_URL = "https://w3nl.github.io/svenska-rallyt/";
const JOIN_URL = "https://github.com/w3nl/svenska-rallyt/blob/main/CONTRIBUTING.md"; // how anyone can help or make a variant
const SNAP_URL = "https://snapcraft.io/svenska-rallyt"; // the Linux app in the Snap Store (docs/linux.md)
const PLAY_URL = "https://play.google.com/store/apps/details?id=nl.w3nl.svenskarallyt"; // the Android app (docs/android.md)
// Which app of its own this system has besides the web app, for the settings' two ways to install: the Snap Store
// in a browser on Linux, Google Play on Android and a Chromebook (which runs Android apps); none elsewhere or
// inside one of the apps themselves.
function storeHere(ua = navigator.userAgent) {
  if (IN_APP) return null;
  if (/Android|CrOS/.test(ua)) return { key: "play", url: PLAY_URL, name: "Google Play" };
  if (/\bLinux\b/.test(ua)) return { key: "snap", url: SNAP_URL, name: "Snap Store" };
  return null;
}
// who would like to support the game (as in .github/FUNDING.yml); shown quietly in the settings, not in the Android
// app: Google Play wants payments made in an app to go through its own billing
const FUND_URLS = [["GitHub Sponsors", "https://github.com/sponsors/w3nl"], ["Patreon", "https://www.patreon.com/w3news"]];
const STANDALONE = IN_APP || matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches || navigator.standalone === true;

const SETTINGS_DEFAULT = {
  sound: true, volume: 70, engine: true, effects: true,
  music: "menu", musicVol: 50, // the background music (musicStep() in audio.js): off, in the menu (and the films), or always (also in a race)
  narrator: true, // the intro's and outro's captions read aloud (introSay() in intro.js)
  quality: "auto", autoQuality: true, smooth: true,
  cap60: matchMedia("(pointer: coarse)").matches, // at most 60 pictures a second (tick() in main.js)
  calm: matchMedia("(prefers-reduced-motion: reduce)").matches, // less shaking and flashing (applyCalm())
  fps: false, camera: "chase", map: true, tilt: false, damage: "hit", wind: false,
  difficulty: "normal", rivalCount: 3, roomFill: 0, // DIFFICULTY, and how many opponents (rivals.js); roomFill: a room you host is filled up to this many cars (fill.js)
  ghost: true, // your best race drives along (ghost.js)
  codriver: "voice", // the pace notes: CODRIVER in codriver.js
  voice: "game" // whose voice the co-driver and narrator talk with: the game's own recordings or the device's (VOICES in codriver.js)
};
// What each picture quality means: ratio the most pixels per CSS pixel, over drawing more pixels than the screen has
// (smoother edges), shadow the shadow map, sharp how finely textures are read at a slant, grass and lupins. How far
// trees keep their branches and grass grows is TREE_NEAR and GRASS_FAR in world.js.
const QUALITY = {
  low: { ratio: 1, over: 1, shadow: 0, sharp: 1, grass: 0, lupins: 0 },
  mid: { ratio: 1.5, over: 1, shadow: 1024, sharp: 4, grass: 0.5, lupins: 1 },
  high: { ratio: 2, over: 1, shadow: 2048, sharp: 8, grass: 1, lupins: 1 },
  ultra: { ratio: 3, over: 1.5, shadow: 4096, sharp: 16, grass: 1.8, lupins: 1 }
};
// "Automatic" (autoQuality): a first guess from the device, and a step down when it turns out too slow (paceFps()).
// Ultra is only ever chosen by the player.
const NO_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i; // no graphics card at all
function guessQuality() {
  let gpu = "";
  try {
    const gl = document.createElement("canvas").getContext("webgl"), x = gl.getExtension("WEBGL_debug_renderer_info");
    gpu = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  } catch (_) { /* no idea, then */ }
  const cores = navigator.hardwareConcurrency || 8, mem = navigator.deviceMemory || 8;
  if (NO_GPU.test(gpu)) return "low"; // no graphics card at all
  // An iPhone or iPad tells every page that it has 2 or 4 cores, the newest too, and nothing about its memory: that says
  // nothing, so it starts at medium, and goes down like any other when that is too much.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || /^Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1) return "mid";
  if (matchMedia("(pointer: coarse)").matches) return cores <= 4 || mem <= 3 ? "low" : "mid";
  return cores <= 4 || mem <= 4 ? "mid" : "high";
}
const SETTINGS = (() => {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem("rallyt-settings") || "{}") || {}; } catch (_) { /* no storage */ }
  // a quality kept from before there was an automatic one was the player's own
  if (QUALITY[kept.quality] && kept.autoQuality === undefined) kept.autoQuality = false;
  return Object.assign({}, SETTINGS_DEFAULT, kept);
})();
if (!Object.prototype.hasOwnProperty.call(QUALITY, SETTINGS.quality)) { SETTINGS.autoQuality = true; SETTINGS.quality = guessQuality(); }
if (!["off", "menu", "always"].includes(SETTINGS.music)) SETTINGS.music = SETTINGS_DEFAULT.music;
const MUSIC_CHOICES = ["off", "menu", "always"];
const Q = () => QUALITY[SETTINGS.quality];
const fine = () => SETTINGS.quality === "high" || SETTINGS.quality === "ultra"; // the full shapes and lacquer
// how many pixels per CSS pixel a quality starts with, and how many times that a device with time to spare may get
// (paceFps()): all that the screen shows, but no more than two
const baseRatio = () => Math.min(devicePixelRatio * Q().over, Q().ratio);
const sharpest = () => Math.max(1, Math.min(devicePixelRatio, climbing() ? QUALITY.mid.ratio : 2) / baseRatio());
// The best the automatic quality goes to here, and whether it went down a short while ago: then it does not try a step up
// yet, so it never goes to and fro. Not for good: the computer may only have been busy with something else that day.
let autoTop = "";
const LOWERED_FOR = 20 * 3600e3, bestAuto = () => autoTop || (autoTop = guessQuality());
const heldDown = () => SETTINGS.lowered === GAME_VERSION && Date.now() - SETTINGS.loweredAt < LOWERED_FOR;
// on low by itself, while it may go up: first the better picture of medium, then more sharpness. A low picture as sharp
// as the screen can cost more than a medium one, and then the device never got away from low.
function climbing() { return SETTINGS.autoQuality && SETTINGS.quality === "low" && !heldDown() && bestAuto() !== "low"; }
// what this device has shown to keep up with at this quality (SETTINGS.sharp), so a race starts that sharp
const sharpKept = () => { const k = SETTINGS.smooth && SETTINGS.sharp ? +SETTINGS.sharp[SETTINGS.quality] : 1; return k > 1 ? Math.min(k, sharpest()) : 1; };
let paceScale = sharpKept(); // the share of baseRatio() that is drawn: less when the game is too slow, more when it is easy
// When the game is too slow, sharpness goes last: first there is less to draw (thrift 1, 2): fewer trees and people in full
// (the pictures of treepics.js in their place), grass less far and fewer shadows of people.
let thrift = 0;
const THRIFT = [1, 0.72, 0.5], thriftK = () => THRIFT[thrift];
function setThrift(n) { thrift = n; sight.dirty = true; }
const pixelRatio = () => Math.max(0.4, baseRatio() * paceScale);
const screenRatio = () => Math.max(baseRatio(), pixelRatio());
// the race camera: D metres behind the car, H above it, looking at a point ahead metres in front and up metres up;
// on a screen held upright it stands further back (port). C in a race goes to the next one.
const CAMS = {
  high: { D: 14, H: 11, ahead: 7, up: 0.5, port: [19, 21] },
  chase: { D: 8.5, H: 4, ahead: 9, up: 1.5, port: [11, 6] },
  low: { D: 6.5, H: 2.4, ahead: 12, up: 1.6, port: [8.5, 3.2] }
};
if (!CAMS[SETTINGS.camera]) SETTINGS.camera = SETTINGS_DEFAULT.camera;
// The difficulty, one choice for two things. How well the opponents drive (rivals.js): bend, the share of the grip they
// dare to use, pull, of the engine, and slip, mistakes a minute. And how much your own car suffers (collide.js,
// stepCar()): hurt, how fast it bends, and slow, how much of its pull that costs. In a room everyone drives on normal, so
// nobody has the softer car. And what a race pays (racePoints() in garage.js), as a share of the points for your speed:
// beat, for every opponent you stay ahead of, and extra, on top whatever your place.
const DIFFICULTY = {
  easy: { bend: 0.42, pull: 0.68, slip: 1.2, hurt: 0.4, slow: 0.4, beat: 0.04, extra: 0 },
  normal: { bend: 0.63, pull: 0.83, slip: 0.6, hurt: 1, slow: 1, beat: 0.08, extra: 0 },
  hard: { bend: 0.95, pull: 1, slip: 0.15, hurt: 1.5, slow: 1.2, beat: 0.12, extra: 0.25 }
};
const RIVAL_COUNTS = [0, 1, 3, 5, 7], ROOM_FILL = [0, 4, 6, 8];
if (!Object.prototype.hasOwnProperty.call(DIFFICULTY, SETTINGS.difficulty)) SETTINGS.difficulty = "normal";
if (!RIVAL_COUNTS.includes(SETTINGS.rivalCount)) SETTINGS.rivalCount = 3;
if (!ROOM_FILL.includes(SETTINGS.roomFill)) SETTINGS.roomFill = 0;
// the easier of two: a race pays for the easiest it was driven on, so switching to hard before the finish gains nothing
function easier(a, b) { const all = Object.keys(DIFFICULTY); return all[Math.min(all.indexOf(a), all.indexOf(b))]; }
function hardness() { return DIFFICULTY[netOn() ? "normal" : myDifficulty()]; }
// the difficulty you drive on: a championship keeps the one it was begun with (cup.js)
function myDifficulty() { return st.cup ? st.cup.diff : SETTINGS.difficulty; }
// the button under Start: each press is the next difficulty
function difficultyInfo() {
  const b = $("diffBtn"), n = SETTINGS.rivalCount;
  b.textContent = t("diffBtn", { how: t("diff_" + SETTINGS.difficulty), who: t(n === 0 ? "rivals0" : n === 1 ? "rivals1" : "rivalsN", { n }) });
}
function nextDifficulty() {
  const all = Object.keys(DIFFICULTY);
  SETTINGS.difficulty = all[(all.indexOf(SETTINGS.difficulty) + 1) % all.length]; saveSettings(); difficultyInfo();
}
// the damage bar in the race: "hit" for a few seconds after new damage, "always" while the car is damaged, or "off"
const DAMAGE_SHOW = ["hit", "always", "off"];
if (!DAMAGE_SHOW.includes(SETTINGS.damage)) SETTINGS.damage = "hit";
function nextCamera() { const k = Object.keys(CAMS); SETTINGS.camera = k[(k.indexOf(SETTINGS.camera) + 1) % k.length]; saveSettings(); }
function saveSettings() { try { localStorage.setItem("rallyt-settings", JSON.stringify(SETTINGS)); } catch (_) {} }

// ---------- the settings screen ----------
let settingsFrom = "choose";

// Who talks (codriver.js): the game's voices or the device's own (only where it has one), and with the game's, which of
// them, picked with ◀ ▶ (each says a word at once, so you hear it)
function voiceRow() {
  if (typeof voiceNames !== "function") return "";
  const all = voiceNames(), game = SETTINGS.voice !== "device" || !DEVICE_SPEAKS;
  let html = "";
  if (DEVICE_SPEAKS && all.length) html += `<div class="setrow stack"><span>${t("voiceWho")}</span><div class="seg3" id="setVoice">${["game", "device"].map((k) => `<button data-vo="${k}" class="${(k === "game") === game ? "on" : ""}">${t("voice_" + k)}</button>`).join("")}</div></div>`;
  if (game && all.length > 1) {
    const k = Math.max(0, all.findIndex((v) => v.id === voicePick()));
    html += `<div class="pick" id="voicePick"><button id="voicePrev" aria-label="${t("prevVoice")}">◀</button><div><b id="voiceName">${all[k].name}</b><small>${k + 1} / ${all.length}</small></div><button id="voiceNext" aria-label="${t("nextVoice")}">▶</button></div>`;
  }
  return html ? html + `<p class="help">${t("voiceHelp")}</p>` : "";
}
// the game's next (+1) or previous (−1) voice in this language, which says a word at once
function nextVoice(d) {
  const all = voiceNames(); if (!all.length) return;
  const k = Math.max(0, all.findIndex((v) => v.id === voicePick())), v = all[(k + d + all.length) % all.length];
  SETTINGS.voice = "game"; SETTINGS.speaker = Object.assign({}, SETTINGS.speaker, { [LANG]: v.id });
  saveSettings(); coHush(); coSpeak(coText({ kind: "bend", dir: 1, grade: 3 }));
}
// four tabs, so that no screen holds more than a few choices; the one you were on stays open until the page is closed
const SETTINGS_TABS = ["sound", "race", "picture", "general"];
let settingsTab = "sound";
function buildSettings() {
  const on = (k) => (SETTINGS[k] ? t("on") : t("off"));
  const sw = (id, key, label) => `<div class="setrow"><span>${t(label)}</span><button id="${id}" role="switch" aria-checked="${!!SETTINGS[key]}" class="toggle">${on(key)}</button></div>`;
  const auto = SETTINGS.autoQuality, q = ["auto", ...Object.keys(QUALITY)].map((k) => `<button data-q="${k}" class="${(auto ? "auto" : SETTINGS.quality) === k ? "on" : ""}">${t("q_" + k)}${auto && k === "auto" ? " · " + t("q_" + SETTINGS.quality) : ""}</button>`).join("");
  const cam = Object.keys(CAMS).map((k) => `<button data-cam="${k}" class="${SETTINGS.camera === k ? "on" : ""}">${t("cam_" + k)}</button>`).join("");
  const dmg = DAMAGE_SHOW.map((k) => `<button data-dmg="${k}" class="${SETTINGS.damage === k ? "on" : ""}">${t("dmg_" + k)}</button>`).join("");
  const seg = (data, keys, now, say) => keys.map((k) => `<button data-${data}="${k}" class="${now === k ? "on" : ""}">${say(k)}</button>`).join("");
  const langs = Object.keys(LANGS).map((l) => `<button data-setlang="${l}" lang="${l}" class="${LANG === l ? "on" : ""}">${l.toUpperCase()}</button>`).join("");
  const group = (k) => `<div class="setgroup" data-group="${k}"${k === settingsTab ? "" : " hidden"}>`;
  $("settingsBody").innerHTML =
    `<div class="seg3" id="settingsTabs" role="group" aria-label="${esc(t("settings"))}">${SETTINGS_TABS.map((k) => `<button data-tab="${k}" aria-pressed="${k === settingsTab}"${k === settingsTab ? ' class="on"' : ""}>${t("set_" + k)}</button>`).join("")}</div>` +
    group("sound") +
    sw("setSound", "sound", "soundAll") +
    `<div class="setrow"><label for="setVolume">${t("volume")}</label><input type="range" id="setVolume" min="0" max="100" step="5" value="${SETTINGS.volume}"></div>` +
    sw("setEngine", "engine", "engineSound") +
    sw("setEffects", "effects", "effectsSound") +
    `<div class="setrow stack"><span>${t("music")}</span><div class="seg3" id="setMusic">${seg("music", MUSIC_CHOICES, SETTINGS.music, (k) => t("music_" + k))}</div></div>` +
    `<div class="setrow"><label for="setMusicVol">${t("musicVol")}</label><input type="range" id="setMusicVol" min="0" max="100" step="5" value="${SETTINGS.musicVol}"></div>` +
    `<p class="help">${t("musicHelp")}</p>` +
    (typeof CAN_SPEAK !== "undefined" && CAN_SPEAK ? sw("setNarrator", "narrator", "narrator") + `<p class="help">${t("narratorHelp")}</p>` : "") +
    "</div>" + group("race") +
    `<div class="setrow stack"><span>${t("difficulty")}</span><div class="seg3" id="setDiff">${seg("diff", Object.keys(DIFFICULTY), myDifficulty(), (k) => t("diff_" + k))}</div></div>` +
    `<p class="help">${t("diffHelp")}</p>` +
    `<div class="setrow stack"><span>${t("rivals")}</span><div class="seg3" id="setRivalCount">${seg("rn", RIVAL_COUNTS, SETTINGS.rivalCount, String)}</div></div>` +
    `<p class="help">${t("rivalsHelp")}</p>` +
    sw("setGhost", "ghost", "ghostCar") +
    `<p class="help">${t("ghostHelp")}</p>` +
    (typeof CODRIVER === "undefined" ? "" : `<div class="setrow stack"><span>${t("codriver")}</span><div class="seg3" id="setCodriver">${seg("co", CODRIVER.filter((k) => k !== "voice" || CAN_SPEAK), coMode(), (k) => t("co_" + k))}</div></div>` +
    `<p class="help">${t("codriverHelp")}${coMode() === "voice" && coNoVoice() ? " <b>" + t("coNoVoice") + "</b>" : ""}</p>` +
    voiceRow()) +
    "</div>" + group("picture") +
    `<div class="setrow stack"><span>${t("quality")}</span><div class="seg3" id="setQuality">${q}</div></div>` +
    `<p class="help">${t("qualityHelp")}</p>` + gpuLine() +
    sw("setSmooth", "smooth", "smooth") +
    `<p class="help">${t("smoothHelp")}</p>` +
    sw("setCap60", "cap60", "cap60") +
    `<p class="help">${t("cap60Help")}</p>` +
    sw("setCalm", "calm", "calm") +
    `<p class="help">${t("calmHelp")}</p>` +
    `<div class="setrow"><span>${t("camera")}</span><div class="seg3" id="setCamera">${cam}</div></div>` +
    `<p class="help">${t("cameraHelp")}</p>` +
    sw("setMap", "map", "showMap") +
    sw("setWind", "wind", "showWind") +
    sw("setFps", "fps", "showFps") +
    `<div class="setrow"><span>${t("showDamage")}</span><div class="seg3" id="setDamage">${dmg}</div></div>` +
    "</div>" + group("general") + `<h2>${t("language")}</h2><div class="seg3" id="setLangs">${langs}</div>` +
    `<h2>${t("app")}</h2>` +
    installRow() +
    (CAN_UPDATE ? `<button id="checkUpdate" class="ghost wide"></button><div id="checkInfo" class="help" role="status" hidden></div>` : "") +
    `<p class="help">${t("freeGame")} <a id="joinIn" href="${JOIN_URL}" target="_blank" rel="noopener">${t("joinIn")}</a></p>` +
    (ANDROID_APP ? "" : `<p class="help" id="fundIt">${t("fundIt")} ${FUND_URLS.map(([name, url]) => `<a href="${url}" target="_blank" rel="noopener">${name}</a>`).join(" · ")}</p>`) +
    `<p class="help">${t("version", { v: GAME_VERSION })} · <a href="https://github.com/w3nl/svenska-rallyt" target="_blank" rel="noopener">${t("source")}</a> · <a href="${IN_APP ? "https://github.com/w3nl/svenska-rallyt/blob/main/LICENSE" : "LICENSE"}" target="_blank" rel="noopener">GPL-3.0</a> · <a href="${SITE_URL}privacy.html" target="_blank" rel="noopener">${t("privacy")}</a></p>` + "</div>";
  document.querySelectorAll("#settingsTabs button").forEach((b) => (b.onclick = () => { settingsTab = b.dataset.tab; refreshSettings("tab:" + settingsTab); $("settings").scrollTop = 0; }));

  const toggle = (id, key, after) => {
    $(id).onclick = () => { SETTINGS[key] = !SETTINGS[key]; saveSettings(); after && after(); refreshSettings(id); };
  };
  toggle("setSound", "sound", applySound);
  toggle("setEngine", "engine", applySound);
  toggle("setEffects", "effects", applySound);
  if ($("setNarrator")) toggle("setNarrator", "narrator");
  toggle("setGhost", "ghost");
  toggle("setMap", "map");
  toggle("setWind", "wind");
  toggle("setFps", "fps", applyFps);
  toggle("setSmooth", "smooth", () => setPace(sharpKept()));
  toggle("setCap60", "cap60");
  toggle("setCalm", "calm", applyCalm);
  $("setVolume").oninput = (e) => { SETTINGS.volume = +e.target.value; saveSettings(); applySound(); };
  $("setVolume").onchange = () => sfx("tick");
  $("setMusicVol").oninput = (e) => { SETTINGS.musicVol = +e.target.value; saveSettings(); };
  document.querySelectorAll("#setMusic button").forEach((b) => (b.onclick = () => { SETTINGS.music = b.dataset.music; saveSettings(); refreshSettings("m:" + b.dataset.music); }));
  document.querySelectorAll("#setQuality button").forEach((b) => (b.onclick = () => {
    const auto = b.dataset.q === "auto", was = SETTINGS.quality;
    if (auto ? SETTINGS.autoQuality : !SETTINGS.autoQuality && was === b.dataset.q) return;
    SETTINGS.autoQuality = auto; SETTINGS.quality = auto ? guessQuality() : b.dataset.q; delete SETTINGS.lowered; saveSettings(); paceScale = sharpKept();
    if (SETTINGS.quality !== was) applyQuality(true); setPace(sharpKept()); refreshSettings("q:" + b.dataset.q);
  }));
  document.querySelectorAll("#setCamera button").forEach((b) => (b.onclick = () => { SETTINGS.camera = b.dataset.cam; saveSettings(); refreshSettings("c:" + b.dataset.cam); }));
  document.querySelectorAll("#setDamage button").forEach((b) => (b.onclick = () => { SETTINGS.damage = b.dataset.dmg; saveSettings(); refreshSettings("d:" + b.dataset.dmg); }));
  if (st.cup) document.querySelectorAll("#setDiff button").forEach((b) => (b.disabled = true)); // fixed for the whole championship
  document.querySelectorAll("#setDiff button").forEach((b) => (b.onclick = () => { SETTINGS.difficulty = b.dataset.diff; saveSettings(); RIVALS.forEach(rivalSkill); difficultyInfo(); refreshSettings("df:" + b.dataset.diff); }));
  document.querySelectorAll("#setRivalCount button").forEach((b) => (b.onclick = () => { SETTINGS.rivalCount = +b.dataset.rn; saveSettings(); difficultyInfo(); refreshSettings("rn:" + b.dataset.rn); }));
  document.querySelectorAll("#setCodriver button").forEach((b) => (b.onclick = () => {
    SETTINGS.codriver = b.dataset.co; saveSettings(); coHush(); if (coMode() === "voice") coSpeak(coText({ kind: "bend", dir: 1, grade: 3 })); refreshSettings("co:" + b.dataset.co); // so you hear at once how it sounds
  }));
  document.querySelectorAll("#setVoice button").forEach((b) => (b.onclick = () => { // the game's voices, or the device's
    SETTINGS.voice = b.dataset.vo; saveSettings(); coHush(); if (CAN_SPEAK) coSpeak(coText({ kind: "bend", dir: 1, grade: 3 })); refreshSettings("vo:" + b.dataset.vo); // so you hear at once how it sounds
  }));
  if ($("voicePrev")) { $("voicePrev").onclick = () => { nextVoice(-1); refreshSettings("voicePrev"); }; $("voiceNext").onclick = () => { nextVoice(1); refreshSettings("voiceNext"); }; }
  document.querySelectorAll("#setLangs button").forEach((b) => (b.onclick = () => { setLang(b.dataset.setlang); refreshSettings("l:" + b.dataset.setlang); }));
  $("installBtn").onclick = installApp;
  if (CAN_UPDATE) { $("checkUpdate").onclick = () => (updateReady ? location.reload() : checkUpdate()); showUpdate(); }
}

// rebuild the screen (texts change with the language) and keep the focus where it was
function refreshSettings(focusId) {
  buildSettings();
  const el = focusId && (focusId.startsWith("tab:") ? document.querySelector(`#settingsTabs [data-tab="${focusId.slice(4)}"]`)
    : focusId.startsWith("q:") ? document.querySelector(`#setQuality [data-q="${focusId.slice(2)}"]`)
    : focusId.startsWith("c:") ? document.querySelector(`#setCamera [data-cam="${focusId.slice(2)}"]`)
    : focusId.startsWith("d:") ? document.querySelector(`#setDamage [data-dmg="${focusId.slice(2)}"]`)
    : focusId.startsWith("m:") ? document.querySelector(`#setMusic [data-music="${focusId.slice(2)}"]`)
    : focusId.startsWith("df:") ? document.querySelector(`#setDiff [data-diff="${focusId.slice(3)}"]`)
    : focusId.startsWith("rn:") ? document.querySelector(`#setRivalCount [data-rn="${focusId.slice(3)}"]`)
    : focusId.startsWith("co:") ? document.querySelector(`#setCodriver [data-co="${focusId.slice(3)}"]`)
    : focusId.startsWith("vo:") ? document.querySelector(`#setVoice [data-vo="${focusId.slice(3)}"]`)
    : focusId.startsWith("l:") ? document.querySelector(`#setLangs [data-setlang="${focusId.slice(2)}"]`) : $(focusId));
  if (el) el.focus();
}

function openSettings(from) {
  if (updateState === "latest" || updateState === "failed") updateState = ""; // the answer of an earlier visit
  settingsFrom = from; buildSettings(); showPanel("settings"); mode = "settings";
  const first = document.querySelector("#settings .setgroup:not([hidden]) :is(button, input)"); if (first) first.focus();
}
function closeSettings() {
  if (settingsFrom === "pauseCard") { mode = "pause"; showPanel("pauseCard"); $("resume").focus(); }
  else { mode = "menu"; showPanel("choose"); }
}

// ---------- picture ----------
// Under the quality: which graphics card draws the game, as the browser names it, and how smooth the last race was. When a
// computer is slower than you expect, this is nearly always why: the browser draws without the card, or uses the slow one
// of two. Only shown here, never sent.
function gpuName() {
  const gl = renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"), all = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
  const m = /^ANGLE \([^,]+, (.*)\)$/.exec(all);
  return (m ? m[1] : all).replace(/, (OpenGL|Vulkan|D3D|Direct3D|Metal|Version|Unspecified|or similar).*$/i, "").replace(/ Direct3D.*$| \(0x[0-9a-f]+\)|\((R|TM)\)|^Mesa |^ANGLE Metal Renderer: /gi, "").trim();
}
function gpuLine() {
  const name = gpuName(), none = NO_GPU.test(name), agent = navigator.userAgent, touch = matchMedia("(pointer: coarse)").matches;
  const second = !none && !touch && /intel/i.test(name) && !/\barc\b/i.test(name) && (/Windows/.test(agent) ? "gpuWindows" : /Linux/.test(agent) ? "gpuLinux" : "");
  const safe = name.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  return `<p class="help" id="gpuLine">${name ? t("gpuName", { name: safe }) : ""}${raceMs ? " " + t("gpuFps", { n: Math.round(1000 / raceMs) }) : ""}</p>` +
    (none ? `<p class="help warn" id="gpuHint">${t(IN_APP ? "gpuNoneApp" : "gpuNone")}</p>` : second ? `<p class="help" id="gpuHint">${t(second)}</p>` : "");
}
function applyQuality(rebuild) {
  const q = Q();
  renderer.setPixelRatio(screenRatio());
  sun.castShadow = q.shadow > 0; shadowKind();
  if (q.shadow && sun.shadow.mapSize.x !== q.shadow) {
    sun.shadow.mapSize.setScalar(q.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  // the same season gives the same track, so a race carries on where it was; only the menu puts the car back
  if (rebuild && typeof level !== "undefined") { buildWorld(level); if (mode === "menu") menuPlace(true); }
  resize();
}

// Keeping it smooth (SETTINGS.smooth): when the frames come too slowly there is first less to draw (thrift), at once and with
// the picture as sharp as it was. Only when that is not enough the picture is drawn with fewer pixels, and with
// more again when there is time to spare: up to sharpest(), a step at a time, and a step back when a step costs pictures.
// What a device keeps up with is remembered. When even the sharpest is easy, the automatic quality goes up in the menu. When fewer pixels do not help, it is not the pixels: then it goes back to all
// of them, and with the automatic quality the next menu takes a step down. A screen that shows 30 a second (a phone
// saving its battery) looks the same as a slow game, but nothing helps there: it is left alone.
// paceFps() under load: PACE_REST seconds before it tries again after fewer pixels did not help, twice as long each
// time up to PACE_REST_MAX; HITCHES pictures later than HITCH_MS (and two and a half times the usual) in two seconds
// count as stuttering
const PACE_REST = 10, PACE_REST_MAX = 80, HITCH_MS = 45, HITCHES = 3;
// rest: seconds it waits before it tries again after fewer pixels did not help (restFor, longer each time: the computer
// may only have been busy with something else for a while); hitch: pictures in this window that came far too late
// (typ: how long a picture usually takes here)
const pace = { n: 0, time: 0, good: 0, before: 0, up: 0, from: 1, top: Infinity, rest: 0, restFor: PACE_REST, hitch: 0, typ: 0, lower: false, higher: false, full: false, tried: false };
function keepSharp() { SETTINGS.sharp = Object.assign({}, SETTINGS.sharp, { [SETTINGS.quality]: Math.max(1, paceScale) }); saveSettings(); }
function setPace(k) { paceScale = k; Object.assign(pace, { n: 0, time: 0, good: 0, before: 0, up: 0, hitch: 0 }); if (k >= 1) { Object.assign(pace, { top: Infinity, rest: 0, restFor: PACE_REST, lower: false, higher: false, full: false, tried: false }); setThrift(0); } applyPixels(); }
function applyPixels() { if (Math.abs(renderer.getPixelRatio() - screenRatio()) > 0.01) renderer.setPixelRatio(screenRatio()); }
let raceMs = 0; // how long a picture takes in a race lately: the settings say how many a second that is
function paceFps(real) {
  if (real <= 1 && !document.hidden && mode === "race") raceMs = raceMs ? raceMs + (real * 1000 - raceMs) * 0.01 : real * 1000;
  if (!SETTINGS.smooth || real > 1 || document.hidden || (mode !== "race" && mode !== "watch")) { pace.n = pace.time = pace.hitch = 0; return; }
  if (pace.rest > 0) { pace.rest -= real; pace.n = pace.time = pace.hitch = 0; return; } // (then it tries again: the load may have gone, or come back)
  // a picture far later than usual is a stutter, even when the average looks fine (another program wanted the computer)
  if (pace.typ && real > Math.max(HITCH_MS / 1000, pace.typ * 2.5)) pace.hitch++;
  pace.typ = pace.typ ? pace.typ + (Math.min(real, pace.typ * 1.5) - pace.typ) * 0.05 : real;
  pace.n++; pace.time += real;
  if (pace.time < 2) return;
  const fps = pace.n / pace.time, hitch = pace.hitch; pace.n = pace.time = pace.hitch = 0;
  if (pace.up) { // did the last step up cost pictures? Then that is too much for this device
    const cost = fps < pace.up * 0.95; pace.up = 0;
    if (cost) { paceScale = pace.top = pace.from; pace.good = 0; applyPixels(); keepSharp(); return; }
    keepSharp();
  }
  if (pace.before) { // did the last step down help?
    const helped = fps > pace.before * 1.08; pace.before = 0;
    if (!helped && fps < 54) { const capped = fps > 28 && fps < 31.5; paceScale = pace.from; pace.rest = pace.restFor; pace.restFor = Math.min(PACE_REST_MAX, pace.restFor * 2); pace.lower = !capped && fps < 45; applyPixels(); return; }
  }
  // fast enough on average, but stuttering: less to draw makes each picture quicker, so a busy computer has room;
  // and no sharper picture while it stutters
  if (fps >= 54 && hitch >= HITCHES) { if (thrift < 2 && SETTINGS.quality !== "low") { setThrift(thrift + 1); pace.full = pace.full || pace.tried; } pace.good = 0; return; }
  if (fps < 54 && thrift < 2 && SETTINGS.quality !== "low") { setThrift(fps < 40 ? 2 : thrift + 1); pace.good = 0; pace.full = pace.full || pace.tried; return; }
  if (fps < 45 && paceScale > 0.5 || fps < 54 && paceScale > 0.7) { // (just short of 60: a little less sharp)
    pace.before = fps; pace.from = paceScale; pace.top = Math.min(pace.top, paceScale); pace.good = 0;
    paceScale = Math.max(0.5, paceScale * (fps < 28 ? 0.7 : 0.85)); applyPixels();
    if (paceScale < 0.8 && fine()) pace.lower = true; // better a sharp picture with less in it: the automatic quality goes down in the menu
    if (pace.from > 1) { pace.top = Math.max(1, paceScale); keepSharp(); } // that sharp was too much after all
  } else if (fps < 35) { pace.lower = true; pace.good = 0; }
  else if (fps > 57 && pace.top > 1 && paceScale >= 1) { // nothing wrong so far: is there room for more?
    if (++pace.good < 2) return;
    if (paceScale < Math.min(pace.top, sharpest()) - 0.01) { pace.good = 0; pace.up = fps; pace.from = paceScale; paceScale = Math.min(pace.top, sharpest(), paceScale + 0.25); applyPixels(); }
    else if (thrift && !pace.full && pace.good >= 5) { setThrift(thrift - 1); pace.tried = true; pace.good = 0; } // everything back, once: not to and fro
    else if (!thrift && pace.top === Infinity && pace.good >= 10) pace.higher = true; // 20 seconds at its sharpest, and still easy
  } else if (fps > 57 && paceScale < pace.top - 0.05) { if (++pace.good >= 4) { pace.good = 0; paceScale = Math.min(pace.top - 0.05, paceScale + 0.1); applyPixels(); } }
  else pace.good = 0;
}
// back in the menu: a step that the automatic quality needs. After a step down it only tries a step up again the next day,
// or in a later version of the game, which may be quicker (heldDown())
function paceMenu() {
  if (!SETTINGS.autoQuality || !pace.lower && !pace.higher) return;
  if (!pace.lower) {
    const all = Object.keys(QUALITY), i = all.indexOf(SETTINGS.quality); pace.higher = false;
    if (heldDown() || i >= all.indexOf(bestAuto())) return;
    SETTINGS.quality = all[i + 1]; saveSettings(); setPace(sharpKept()); applyQuality(true); return;
  }
  const steps = Object.keys(QUALITY), i = steps.indexOf(SETTINGS.quality); pace.lower = false;
  if (i < 1) return;
  SETTINGS.quality = steps[i - 1]; SETTINGS.lowered = GAME_VERSION; SETTINGS.loweredAt = Date.now(); saveSettings(); setPace(sharpKept());
  applyQuality(true);
}

let fpsFrames = 0, fpsTime = 0;
// Less shaking and flashing, for who is sensitive to it: the camera keeps still and its view does not widen with speed
// (render() in main.js), warning lamps shine steadily, and fires and the lighthouse's beam move slowly. Only to look at.
// Anything new that shakes, blinks or flashes asks SETTINGS.calm too; in the CSS it is body.calm.
function applyCalm() { document.body.classList.toggle("calm", SETTINGS.calm); }
applyCalm();
// the counter; with automatic quality the one it chose beside it, so you see it when it changes
function applyFps() { $("fps").hidden = !SETTINGS.fps; }
function countFps(real) {
  if (!SETTINGS.fps) return;
  fpsFrames++; fpsTime += real;
  if (fpsTime >= 0.5) { $("fps").textContent = Math.round(fpsFrames / fpsTime) + " FPS" + (SETTINGS.autoQuality ? " · " + t("q_" + SETTINGS.quality) : ""); fpsFrames = 0; fpsTime = 0; }
}

// ---------- installing: as a web app, or as the app from a store ----------
// The settings' App section: where a store has the game as an app of its own, both ways side by side, each with
// a line on what it gives; inside one of the apps a line to the web app in the browser.
function installRow() {
  const store = storeHere();
  const web = `<button id="installBtn" class="ghost wide">${STANDALONE && !IN_APP ? t("installedAlready") : IN_APP ? t("installedApp") : store ? t("installWeb") : t("install")}</button>` +
    (STANDALONE || installEvent || !installByHand() ? `<div id="installInfo" class="help" hidden></div>` : `<div id="installInfo" class="help">${installHelp()}</div>`);
  if (IN_APP) return web + `<p class="help" id="webLine">${t("webLine")} <a href="${SITE_URL}" target="_blank" rel="noopener">w3nl.github.io/svenska-rallyt</a></p>`;
  if (!store) return web + (STANDALONE ? "" : `<p class="help" id="webLine">${t("appWhy")}</p>`);
  return `<a id="storeBtn" class="ghost wide" data-store="${store.key}" href="${store.url}" target="_blank" rel="noopener">${t(store.key === "play" ? "installPlay" : "installSnap")}</a>` +
    `<p class="help" id="storeLine">${t(store.key === "play" ? "playLine" : "snapLine")}</p>` + web +
    (STANDALONE ? "" : `<p class="help" id="webLine">${t("webAppLine")}</p>`);
}

let installEvent = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; });
addEventListener("appinstalled", () => { installEvent = null; if (mode === "settings") refreshSettings("installBtn"); });

async function installApp() {
  const info = $("installInfo");
  if (STANDALONE) { info.textContent = IN_APP ? t("installedApp") : t("installedAlready"); info.hidden = false; return; }
  if (installEvent) {
    try { installEvent.prompt(); await installEvent.userChoice; } catch (_) {}
    installEvent = null; return;
  }
  info.textContent = installHelp(); info.hidden = false;
}
// How to install the web app by hand, per system and browser: the key of its text. `touch` is whether the screen
// can be touched (an iPad says it is a Mac).
function installHow(ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1) {
  if (EMBEDDED) return "installEmbedded";
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch)) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "installIosOther" : "installIos";
  if (/Android/.test(ua)) return /Firefox/.test(ua) ? "installAndroidFirefox" : "installAndroid";
  if (/Firefox/.test(ua)) return "installFirefox";
  if (/Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua)) return "installMacSafari";
  if (/Edg\//.test(ua)) return "installEdge";
  return /Windows/.test(ua) ? "installWindows" : "installDesktop";
}
function installHelp() { return t(installHow()); }
// where the browser never offers an install of its own (Safari, Firefox on a computer, every browser on an
// iPhone or iPad), the steps show at once under the button
function installByHand(ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1) {
  return ["installIos", "installIosOther", "installMacSafari", "installFirefox", "installEmbedded"].includes(installHow(ua, touch));
}

// the service worker: installable and playable offline (not in a frame or an app, and only over https or on this computer)
// It serves one whole release from its cache (offline first); here the page asks for a newer release: when the
// game opens (sw.js fetched past every HTTP cache), when it comes back to the front or online, every half hour, and
// when the player asks for it in the settings (checkUpdate()).
// A new release installs in the background and takes over: newVersionReady() then reloads, or offers to.
const CAN_UPDATE = "serviceWorker" in navigator && !EMBEDDED && !IN_APP && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost");
const registerWorker = () => navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
if (CAN_UPDATE) {
  let hadWorker = !!navigator.serviceWorker.controller; // the first install of all is no update, the next one is
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadWorker) newVersionReady(); hadWorker = true; });
  // the whole game is fetched for offline play once it runs (startGame() in main.js), not while it is still starting
  let asked = false;
  addEventListener("load", () => setTimeout(() => dispatchEvent(new Event("rallytready")), 12000)); // whatever happens: how else would a repair arrive
  addEventListener("rallytready", () => {
    if (asked) return; asked = true;
    registerWorker().then((reg) => {
      const check = () => reg.update().catch(() => {}); // offline: try again later
      check();
      setInterval(check, 30 * 60 * 1000);
      document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
      addEventListener("online", check);
    }).catch(() => {});
  });
}
// A new release is ready. In the menu and not in a room, the page simply reloads into it; otherwise (a race, a
// room, a result) the menu shows a Reload button, and going back to the menu on your own reloads (toMenu()).
let updateReady = false;
let updateState = ""; // the player's own check in the settings: "", busy, latest, loading or failed
const UPDATE_WAIT = 20000; // ms: longer without an answer counts as no connection
async function checkUpdate() {
  if (updateState === "busy" || updateState === "loading") return;
  const say = (s) => { updateState = s; showUpdate(); };
  say("busy");
  try {
    const late = new Promise((_, no) => setTimeout(() => no(new Error("no answer")), UPDATE_WAIT));
    const reg = await Promise.race([registerWorker().then((r) => r.update().then(() => r)), late]);
    const next = reg.installing || reg.waiting;
    if (!next || !reg.active) { say("latest"); return; } // (nothing active yet: that is this release, being put away for offline)
    say("loading"); // it takes over by itself when it is all there: newVersionReady()
    next.addEventListener("statechange", () => { if (next.state === "redundant" && !updateReady) say("failed"); });
  } catch (_) { say("failed"); }
}
// the button and its answer in the settings, if they are open
function showUpdate() {
  const btn = document.getElementById("checkUpdate"), info = document.getElementById("checkInfo");
  if (!btn || !info) return;
  btn.textContent = t(updateReady ? "reloadNow" : "checkUpdate");
  const key = updateReady ? "updateReady" : { busy: "updateBusy", latest: "updateLatest", loading: "updateLoading", failed: "updateFailed" }[updateState];
  info.textContent = key ? t(key, { v: GAME_VERSION }) : ""; info.hidden = !key;
}
function newVersionReady() {
  updateReady = true;
  if (typeof mode !== "undefined" && mode === "menu" && !(typeof netOn === "function" && netOn())) { location.reload(); return; }
  const box = document.getElementById("updateBox"); if (box) box.hidden = false;
  showUpdate();
}
// @license-end
