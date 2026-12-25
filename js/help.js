// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the controls screen. Every button for the keyboard, a controller and a touch screen,
// with the device you used last first. A new button goes in here too. On a phone it starts with steering by
// moving: the switch and its angles.

// the route map's button: drawn in code, as not every font has the 🗺 emoji (it stays the same as in index.html)
const MAP_ICON = '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
const HELP = {
  keys: [["helpKeySteer", "←  →  /  A  D"], ["helpGas", "↑  /  W"], ["helpBrake", "↓  /  S"], ["helpHand", "Space"], ["helpReset", "R"], ["helpCamera", "C"], ["helpMap", "M"], ["helpPause", "Esc  /  P"], ["helpMenuMove", "Tab  /  Enter"]],
  pad: [["helpKeySteer", "🕹 L  /  ✚"], ["helpGas", "RT  /  A"], ["helpBrake", "LT  /  X"], ["helpHand", "B"], ["helpReset", "Y"], ["helpMap", "Select"], ["helpPause", "Start"], ["helpPadMenu", "✚  /  A  /  B"], ["helpPadSettings", "Start  /  Select"]],
  touch: [["helpKeySteer", "◀  ▶"], ["helpGas", "GAS"], ["helpBrake", t("brake")], ["helpHand", "HAND"], ["helpReset", "↺"], ["helpMap", MAP_ICON], ["helpPause", "⏸"]]
};
let helpFrom = "choose";

// ---------- steering by moving the phone: on or off, and its angles ----------
// Only on a device that can (tiltCan(), in input.js); the angles only while it is on.
function tiltPanel() {
  return `<section id="tiltBox"><h2>📱 ${t("tiltSteer")}</h2>` +
    `<div class="setrow"><span>${t("tiltUse")}</span><button id="setTilt" role="switch" aria-checked="${!!SETTINGS.tilt}" class="toggle">${SETTINGS.tilt ? t("on") : t("off")}</button></div>` +
    `<p class="help" id="tiltHelp">${t("tiltHelp")}</p>` + (SETTINGS.tilt ? tiltSliders() : "") + `</section>`;
}
function wireTilt() {
  // an iPhone (or a newer Chrome) first asks for the motion sensors, and only from this tap
  $("setTilt").onclick = () => {
    if (SETTINGS.tilt) { SETTINGS.tilt = false; saveSettings(); applyTilt(); refreshHelp("setTilt"); return; }
    askTilt().then((ok) => {
      SETTINGS.tilt = ok; saveSettings(); applyTilt(); refreshHelp("setTilt");
      if (!ok) $("tiltHelp").textContent = t("tiltNo");
      else setTimeout(() => { if (mode === "help" && SETTINGS.tilt && !tilt.seen && document.getElementById("tiltHelp")) $("tiltHelp").textContent = t("tiltNone"); }, 1500);
    });
  };
  document.querySelectorAll("#tiltBox [data-tilt]").forEach((el) => (el.oninput = () => {
    SETTINGS[el.dataset.tilt] = +el.value; saveSettings(); tiltUpdate(); showTiltNow();
  }));
}
// the angles for steering by moving: each a slider, with what they make of the screen's tilt in a line below
function tiltSliders() {
  const row = (k) => { const [lo, hi, step] = TILT_RANGE[k];
    return `<div class="setrow"><label for="set-${k}">${t("tl_" + k)} <b id="val-${k}"></b></label><input type="range" id="set-${k}" data-tilt="${k}" min="${lo}" max="${hi}" step="${step}" value="${tiltSet(k)}"></div>`; };
  return `<h3>${t("tiltPedals")}</h3>` + row("tiltRest") + row("tiltPedal") +
    `<h3>${t("tiltWheel")}</h3>` + row("tiltSteer") + row("tiltDead") +
    `<p class="help" id="tiltSpan"></p><p class="help" id="tiltNow"></p>`;
}
// the values beside the sliders, the ranges they give, and how the phone is held right now
function showTiltNow() {
  if (mode !== "help" || !document.getElementById("tiltSpan")) return;
  const deg = (v) => Math.round(v) + "°";
  for (const k in TILT_DEFAULT) { const el = document.getElementById("val-" + k); if (el) el.textContent = deg(tiltSet(k)); }
  const rest = tiltSet("tiltRest"), full = tiltSet("tiltPedal"), dead = tiltSet("tiltDead"), lock = tiltSet("tiltSteer");
  $("tiltSpan").textContent = t("tiltSpan", {
    b0: deg(Math.max(0, rest - full)), b1: deg(rest - dead), g0: deg(rest + dead), g1: deg(Math.min(90, rest + full)), s0: deg(dead), s1: deg(lock)
  });
  $("tiltNow").textContent = tilt.seen ? t("tiltNow", { p: deg(tilt.pitch), r: deg(Math.abs(tilt.roll)),
    what: tilt.gas > 0 ? t("gas") : tilt.brake > 0 ? t("brake") : "–" }) : "";
}

function buildHelp() {
  const dev = document.body.dataset.dev || "keys";
  const order = [dev, ...["keys", "pad", "touch"].filter((d) => d !== dev)];
  const title = { keys: "helpKeyboard", pad: "helpController", touch: "helpTouch" };
  HELP.touch[2][1] = t("brake");
  $("helpBody").innerHTML = (tiltCan() ? tiltPanel() : "") + order.map((d) =>
    `<section data-dev-help="${d}"><h2>${t(title[d])}</h2><dl>${HELP[d].map(([what, key]) => `<dt>${key === MAP_ICON ? key : esc(key)}</dt><dd>${t(what)}</dd>`).join("")}</dl></section>`
  ).join("") + `<h2>${t("helpTips")}</h2><ul>${["tip1", "tip2", "tip3", "tip4", "tip5", "tip6", "tip7"].map((k) => `<li>${t(k)}</li>`).join("")}</ul>`;
  if (tiltCan()) { wireTilt(); showTiltNow(); }
}
// rebuild the screen (a switch or the language changed) and keep the focus where it was
function refreshHelp(focusId) {
  const top = $("help").scrollTop; buildHelp(); $("help").scrollTop = top;
  const el = focusId && document.getElementById(focusId); if (el) el.focus({ preventScroll: true });
}
function openHelp(from) {
  helpFrom = from; buildHelp(); showPanel("help"); mode = "help";
  $("helpBack").focus({ preventScroll: true }); $("help").scrollTop = 0;
}
function closeHelp() {
  if (helpFrom === "pauseCard") { mode = "pause"; showPanel("pauseCard"); $("resume").focus(); }
  else { mode = "menu"; showPanel("choose"); }
}
// @license-end
