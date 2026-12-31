// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: input from the keyboard, touch buttons and a controller, merged into one `input`.
// Driving reads `input` every frame; menus get one-off actions through uiAction() (main.js):
// "left", "right", "up", "down", "ok", "back", "pause", "reset".

const input = { steer: 0, gas: 0, brake: 0, hand: false }; // steer: +1 left … -1 right; gas/brake 0…1
const keys = {}, touch = {};
const KEYMAP = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "gas", KeyW: "gas", ArrowDown: "brake", KeyS: "brake", Space: "hand", ShiftLeft: "hand", KeyE: "rise", PageUp: "rise", KeyQ: "sink", PageDown: "sink" }; // rise and sink: the free camera
const UIKEYS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Enter: "ok", Escape: "pause", KeyP: "pause", KeyR: "reset", KeyC: "camera", KeyM: "map", Backspace: "back" };

function setDevice(d) { if (document.body.dataset.dev !== d) document.body.dataset.dev = d; }
setDevice(matchMedia("(pointer: coarse)").matches ? "touch" : "keys");

addEventListener("keydown", (e) => {
  // typing in a text field (name, room code) is not driving; a slider or a button is not typing
  const typing = e.target && (e.target.tagName === "TEXTAREA" || (e.target.tagName === "INPUT" && !/^(range|checkbox|radio|button)$/.test(e.target.type)));
  if (typing) { if (e.code === "Enter" && e.target.tagName === "INPUT") e.target.blur(); return; }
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
// The Android app passes a controller on itself as window.__nativePad ({ buttons: values 0…1 in the standard layout,
// presses: a counter per button, axes }), because the WebView does not pass on the Gamepad API on every device.
// A press shorter than a frame still counts once, through its counter.
let nativePresses = [];
function nativePad() {
  const n = window.__nativePad;
  if (!n || !Array.isArray(n.buttons)) return null;
  const pr = Array.isArray(n.presses) ? n.presses : [];
  // new presses per button since the last look (at most 4, so a counter that jumps cannot flood the menus)
  const presses = n.buttons.map((v, i) => Math.max(0, Math.min(4, ((pr[i] | 0) - (nativePresses[i] | 0)) || 0)));
  const buttons = n.buttons.map((v, i) => {
    const value = Math.max(0, Math.min(1, +v || 0));
    return { pressed: value > 0.5 || presses[i] > 0, value };
  });
  nativePresses = pr.slice();
  return { buttons, axes: Array.isArray(n.axes) ? n.axes.map((a) => +a || 0) : [], connected: true, native: true, presses };
}
function getPad() {
  const native = nativePad();
  if (native) return native;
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
    // the Android app counts every press, so a quick second press while the button seemed held still counts
    const went = (i, name) => {
      const on = btn(i).pressed;
      if (p.presses) for (let k = 0; k < (p.presses[i] || 0); k++) uiAction(name, "pad");
      else if (on && !padPrev[i]) uiAction(name, "pad");
      padPrev[i] = on;
    };
    went(0, "ok"); went(1, "back"); went(3, "reset"); went(9, "pause"); went(8, "select");
    went(12, "up"); went(13, "down"); went(14, "left"); went(15, "right");
    went(4, "left"); went(5, "right");
    // the stick also moves through menus, once per push
    const sx = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0, sy = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0;
    if (sx && sx !== padStickPrev.x) uiAction(sx > 0 ? "right" : "left", "stick");
    if (sy && sy !== padStickPrev.y) uiAction(sy > 0 ? "down" : "up", "stick");
    padStickPrev = { x: sx, y: sy };
  }
  if (tiltOn() && mode !== "photo") { // (a photo's camera flies with the buttons)
    if (Math.abs(tilt.steer) > Math.abs(steer)) steer = tilt.steer;
    gas = Math.max(gas, tilt.gas); brake = Math.max(brake, tilt.brake);
  }
  input.steer = Math.max(-1, Math.min(1, steer));
  input.gas = gas; input.brake = brake; input.hand = hand;
}
addEventListener("gamepadconnected", () => setDevice("pad"));

// ---------- steering by moving the phone (SETTINGS.tilt) ----------
// Hold the phone sideways like a steering wheel: turn it to steer, tip it from upright (0°) to flat (90°) for the
// pedals: at the rest angle (45° unless set) nothing, flatter is gas, more upright is brake and then reverse. The
// angles are the player's own settings (tiltRest, tiltPedal, tiltSteer, tiltDead; TILT_DEFAULT, tiltSet()). The
// touch buttons ◀ ▶ and GAS are hidden then; REM and HAND stay.
const TILT_DEFAULT = { tiltRest: 45, tiltPedal: 45, tiltSteer: 25, tiltDead: 3 };
const TILT_RANGE = { tiltRest: [15, 75, 5], tiltPedal: [10, 60, 5], tiltSteer: [10, 60, 5], tiltDead: [0, 10, 1] };
function tiltSet(k) {
  const v = +SETTINGS[k], r = TILT_RANGE[k];
  return Number.isFinite(v) ? Math.max(r[0], Math.min(r[1], v)) : TILT_DEFAULT[k];
}
const tilt = { roll: 0, pitch: 0, seen: 0, steer: 0, gas: 0, brake: 0 };
// the world's "up" seen from the screen (x right, y up, z out of the glass), from the device's angles and the
// screen's rotation; the angles are the same on every phone, where the accelerometer's signs are not
function tiltAngles(beta, gamma, screenAngle) {
  const r = Math.PI / 180, cb = Math.cos(beta * r);
  const dx = -cb * Math.sin(gamma * r), dy = Math.sin(beta * r), dz = cb * Math.cos(gamma * r);
  const a = (screenAngle || 0) * r, sx = dx * Math.cos(a) - dy * Math.sin(a), sy = dx * Math.sin(a) + dy * Math.cos(a);
  // roll: turned like a wheel (+ is to the left); pitch: 0 upright, 90 lying flat with the screen up
  return { roll: Math.asin(Math.max(-1, Math.min(1, sx))) / r, pitch: Math.atan2(dz, sy) / r };
}
function screenAngle() {
  const o = screen.orientation; if (o && typeof o.angle === "number") return o.angle;
  return typeof window.orientation === "number" ? window.orientation : 0;
}
// an angle past the dead zone, as 0…1 of the way to full
function tiltEase(v, full, dead) {
  const m = Math.abs(v); if (m <= dead) return 0;
  return Math.sign(v) * Math.min(1, (m - dead) / Math.max(1, full - dead));
}
function tiltUpdate() {
  const dead = tiltSet("tiltDead");
  tilt.steer = tiltEase(tilt.roll, tiltSet("tiltSteer"), dead);
  const p = tiltEase(tilt.pitch - tiltSet("tiltRest"), tiltSet("tiltPedal"), dead);
  tilt.gas = Math.max(0, p); tilt.brake = Math.max(0, -p);
}
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  const a = tiltAngles(e.beta, e.gamma, screenAngle());
  const first = !tilt.seen, k = first ? 1 : 0.5; // a little smoothing, as the sensor shakes in the hand
  tilt.roll += (a.roll - tilt.roll) * k; tilt.pitch += (a.pitch - tilt.pitch) * k;
  tilt.seen = performance.now();
  tiltUpdate();
  if (first) applyTilt();
  if (typeof showTiltNow === "function") showTiltNow();
}
addEventListener("deviceorientation", onTilt);
// iPhones (and newer Chromes) ask the player first, and only from a tap: the settings switch calls this. Only a
// clear "denied" keeps it off: Chrome may answer "prompt" and still send the angles
function askTilt() {
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function") return D.requestPermission().then((r) => r !== "denied").catch(() => false);
  return Promise.resolve(!!D);
}
// can this device steer by moving? A touch screen with the orientation event (a computer has the event but no
// sensor), or any device that has sent real angles
function tiltCan() {
  return tilt.seen > 0 || (!!window.DeviceOrientationEvent && (navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches));
}
function tiltOn() { return !!SETTINGS.tilt && tilt.seen > 0 && performance.now() - tilt.seen < 1000; }
// the touch buttons ◀ ▶ and GAS step aside only once the phone really sends its angles
function applyTilt() { document.body.classList.toggle("tilt", !!SETTINGS.tilt && tilt.seen > 0); }
applyTilt();
// @license-end
