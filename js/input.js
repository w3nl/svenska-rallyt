// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: input from the keyboard, touch buttons and a controller, merged into one `input`.
// Driving reads `input` every frame; menus get one-off actions through uiAction() (main.js):
// "left", "right", "up", "down", "ok", "back", "pause", "reset".

const input = { steer: 0, gas: 0, brake: 0, hand: false }; // steer: +1 left … -1 right; gas/brake 0…1
const keys = {}, touch = {};
const KEYMAP = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake", Space: "hand", ShiftLeft: "hand" };
const UIKEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "ok", Escape: "pause", KeyP: "pause", KeyR: "reset", KeyC: "camera", KeyM: "map", Backspace: "back" };

function setDevice(d) { if (document.body.dataset.dev !== d) document.body.dataset.dev = d; }
setDevice(matchMedia("(pointer: coarse)").matches ? "touch" : "keys");

addEventListener("keydown", (e) => {
  // typing in a text field (name, room code) is not driving; a slider or a button is not typing
  const typing = e.target && (e.target.tagName === "TEXTAREA" || (e.target.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(e.target.type)));
  if (typing) { if (e.code === "Enter") e.target.blur(); return; }
  setDevice("keys");
  if (KEYMAP[e.code]) { keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (!e.repeat && UIKEYS[e.code]) uiAction(UIKEYS[e.code], "keys");
});
addEventListener("keyup", (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
addEventListener("touchstart", () => setDevice("touch"), { passive: true, capture: true });

// touch buttons: each one tracks its own pointer, so steering and gas work at the same time
document.querySelectorAll("[data-k]").forEach((b) => {
  const k = b.dataset.k;
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); touch[k] = true; b.classList.add("on"); try { b.setPointerCapture(e.pointerId); } catch (_) {} });
  const off = () => { touch[k] = false; b.classList.remove("on"); };
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => b.addEventListener(t, off));
  b.addEventListener("contextmenu", (e) => e.preventDefault());
});

// ---------- controller (standard mapping) ----------
// left stick or d-pad: steer · RT or A: gas · LT or X: brake · B: handbrake · Y: back on the road · Start: pause
// in menus: d-pad / stick to choose, A to confirm, B to go back; in the main menu Start opens the settings and
// Select (View) the controls
const padPrev = {};
let padStickPrev = { x: 0, y: 0 };
function getPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) if (p && p.connected !== false) return p;
  return null;
}
function rumble(strength = 0.6, ms = 120) {
  const p = getPad();
  try { if (p && p.vibrationActuator) p.vibrationActuator.playEffect("dual-rumble", { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }); } catch (_) {}
}

function pollInput() {
  let steer = (keys.left || touch.left ? 1 : 0) - (keys.right || touch.right ? 1 : 0);
  let gas = keys.gas || touch.gas ? 1 : 0, brake = keys.brake || touch.brake ? 1 : 0;
  let hand = !!(keys.hand || touch.hand);

  const p = getPad();
  if (p) {
    const btn = (i) => p.buttons[i] || { pressed: false, value: 0 };
    const val = (i) => { const b = btn(i); return typeof b.value === "number" && b.value > 0 ? b.value : (b.pressed ? 1 : 0); };
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0, dead = 0.15;
    const stick = Math.abs(ax) > dead ? -Math.sign(ax) * (Math.abs(ax) - dead) / (1 - dead) : 0;
    const dpad = (btn(14).pressed ? 1 : 0) - (btn(15).pressed ? 1 : 0);
    const padSteer = dpad || stick;
    const padGas = Math.max(val(7), btn(0).pressed ? 1 : 0), padBrake = Math.max(val(6), btn(2).pressed ? 1 : 0);
    const any = Math.abs(padSteer) > 0.05 || padGas > 0.05 || padBrake > 0.05 || p.buttons.some((b) => b && b.pressed);
    if (any) setDevice("pad");
    if (Math.abs(padSteer) > Math.abs(steer)) steer = padSteer;
    gas = Math.max(gas, padGas); brake = Math.max(brake, padBrake);
    hand = hand || btn(1).pressed;

    // one-off presses for menus and the pause card
    const went = (i, name) => { const on = btn(i).pressed; if (on && !padPrev[i]) uiAction(name, "pad"); padPrev[i] = on; };
    went(0, "ok"); went(1, "back"); went(3, "reset"); went(9, "pause"); went(8, "select");
    went(12, "up"); went(13, "down"); went(14, "left"); went(15, "right");
    went(4, "left"); went(5, "right");
    // the stick also moves through menus, once per push
    const sx = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0, sy = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0;
    if (sx && sx !== padStickPrev.x) uiAction(sx > 0 ? "right" : "left", "stick");
    if (sy && sy !== padStickPrev.y) uiAction(sy > 0 ? "down" : "up", "stick");
    padStickPrev = { x: sx, y: sy };
  }
  input.steer = Math.max(-1, Math.min(1, steer));
  input.gas = gas; input.brake = brake; input.hand = hand;
}
addEventListener("gamepadconnected", () => setDevice("pad"));
// @license-end
