// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the controls screen. Every button for the keyboard, a controller and a touch screen,
// with the device you used last first. A new button goes in here too.

// the route map's button: drawn in code, as not every font has the 🗺 emoji (it stays the same as in index.html)
const MAP_ICON = '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>';
const HELP = {
  keys: [["helpKeySteer", "←  →  /  A  D"], ["helpGas", "↑  /  W"], ["helpBrake", "↓  /  S"], ["helpHand", "Space"], ["helpReset", "R"], ["helpCamera", "C"], ["helpMap", "M"], ["helpPause", "Esc  /  P"], ["helpMenuMove", "Tab  /  Enter"]],
  pad: [["helpKeySteer", "🕹 L  /  ✚"], ["helpGas", "RT  /  A"], ["helpBrake", "LT  /  X"], ["helpHand", "B"], ["helpReset", "Y"], ["helpMap", "Select"], ["helpPause", "Start"], ["helpPadMenu", "✚  /  A  /  B"], ["helpPadSettings", "Start  /  Select"]],
  touch: [["helpKeySteer", "◀  ▶"], ["helpGas", "GAS"], ["helpBrake", t("brake")], ["helpHand", "HAND"], ["helpReset", "↺"], ["helpMap", MAP_ICON], ["helpPause", "⏸"], ["helpTilt", "📱"]]
};
let helpFrom = "choose";

function buildHelp() {
  const dev = document.body.dataset.dev || "keys";
  const order = [dev, ...["keys", "pad", "touch"].filter((d) => d !== dev)];
  const title = { keys: "helpKeyboard", pad: "helpController", touch: "helpTouch" };
  HELP.touch[2][1] = t("brake");
  $("helpBody").innerHTML = order.map((d) =>
    `<section data-dev-help="${d}"><h2>${t(title[d])}</h2><dl>${HELP[d].map(([what, key]) => `<dt>${key === MAP_ICON ? key : esc(key)}</dt><dd>${t(what)}</dd>`).join("")}</dl></section>`
  ).join("") + `<h2>${t("helpTips")}</h2><ul>${["tip1", "tip2", "tip3", "tip4", "tip5"].map((k) => `<li>${t(k)}</li>`).join("")}</ul>`;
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
