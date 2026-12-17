// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: the controls screen. Every button for the keyboard, a controller and a touch screen,
// with the device you used last first. A new button goes in here too.

const HELP = {
  keys: [["helpKeySteer", "←  →  /  A  D"], ["helpGas", "↑  /  W"], ["helpBrake", "↓  /  S"], ["helpHand", "Space"], ["helpReset", "R"], ["helpCamera", "C"], ["helpMap", "M"], ["helpPause", "Esc  /  P"], ["helpMenuMove", "Tab  /  Enter"]],
  pad: [["helpKeySteer", "🕹 L  /  ✚"], ["helpGas", "RT  /  A"], ["helpBrake", "LT  /  X"], ["helpHand", "B"], ["helpReset", "Y"], ["helpMap", "Select"], ["helpPause", "Start"], ["helpPadMenu", "✚  /  A  /  B"], ["helpPadSettings", "Start  /  Select"]],
  touch: [["helpKeySteer", "◀  ▶"], ["helpGas", "GAS"], ["helpBrake", t("brake")], ["helpHand", "HAND"], ["helpReset", "↺"], ["helpMap", "🗺"], ["helpPause", "⏸"]]
};
let helpFrom = "choose";

function buildHelp() {
  const dev = document.body.dataset.dev || "keys";
  const order = [dev, ...["keys", "pad", "touch"].filter((d) => d !== dev)];
  const title = { keys: "helpKeyboard", pad: "helpController", touch: "helpTouch" };
  HELP.touch[2][1] = t("brake");
  $("helpBody").innerHTML = order.map((d) =>
    `<section data-dev-help="${d}"><h2>${t(title[d])}</h2><dl>${HELP[d].map(([what, key]) => `<dt>${esc(key)}</dt><dd>${t(what)}</dd>`).join("")}</dl></section>`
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
