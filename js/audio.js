// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: sound, all made in code. A master channel with the volume, and under it the engine and the
// effects (countdown beeps, lap chime, finish, bumps, menu ticks), each with its own switch in the settings.
// The AudioContext starts after the first key, tap or click (browsers allow sound only then).

let AC = null, master = null, engineBus = null, fxBus = null, engOsc = null, engFilt = null;

function unlockAudio() {
  if (AC) { if (AC.state === "suspended" && !document.hidden) AC.resume().catch(() => {}); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.connect(AC.destination);
    engineBus = AC.createGain(); engineBus.connect(master);
    fxBus = AC.createGain(); fxBus.connect(master);
    engOsc = AC.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 60;
    engFilt = AC.createBiquadFilter(); engFilt.type = "lowpass"; engFilt.frequency.value = 500;
    const g = AC.createGain(); g.gain.value = 0.05;
    engOsc.connect(engFilt).connect(g).connect(engineBus); engOsc.start();
    applySound();
  } catch (_) { AC = null; }
}
["keydown", "pointerdown", "touchstart"].forEach((t) => addEventListener(t, unlockAudio, { capture: true, passive: true }));

function applySound() {
  if (!AC) return;
  const now = AC.currentTime;
  master.gain.setTargetAtTime(SETTINGS.sound ? SETTINGS.volume / 100 : 0, now, 0.03);
  engineBus.gain.setTargetAtTime(SETTINGS.engine ? 1 : 0, now, 0.03);
  fxBus.gain.setTargetAtTime(SETTINGS.effects ? 1 : 0, now, 0.03);
}

// the engine: pitch follows the revs, quiet while the car is not racing
function engineSound(rpm, gear, gas, racing) {
  if (!AC) return;
  const now = AC.currentTime;
  engOsc.frequency.setTargetAtTime(55 + rpm * 110 + gear * 8 + (gas ? 10 : 0), now, 0.05);
  engFilt.frequency.setTargetAtTime(racing ? 400 + rpm * 900 + (gas ? 400 : 0) : 250, now, 0.08);
}

// The engine as a voice per engine type (ENGINES in main.js), driven by the real revs of the gearbox (driveTrain()):
// the firing note (rpm / 60 · cyl / 2) as a sawtooth with its second harmonic, a beat at half engine order that makes a
// narrow V4 throb and a five warble (also as a wobble on the firing note), intake and exhaust roar as filtered noise
// that grows with load, and for a turbo a whistle that spools up with lag, and a hiss when you lift off at boost.
// level: 1 in a race, lower in the menu (idling), 0 silent (watching someone else).
let EV = null;
function engineGraph() {
  if (EV || !AC) return EV;
  const osc = (type) => { const o = AC.createOscillator(); o.type = type; o.start(); return o; };
  const gain = (v) => { const g = AC.createGain(); g.gain.value = v; return g; };
  const out = gain(0); out.connect(engineBus);
  const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.4; lp.connect(out);
  const fire = osc("sawtooth"), fireG = gain(0.05); fire.connect(fireG).connect(lp);
  const fire2 = osc("square"), fire2G = gain(0); fire2.connect(fire2G).connect(lp);
  const cam = osc("triangle"), camG = gain(0); cam.connect(camG).connect(lp);
  const wob = osc("sine"), wobG = gain(0); wob.connect(wobG).connect(fireG.gain);
  const n = AC.sampleRate * 2, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const ns = AC.createBufferSource(); ns.buffer = buf; ns.loop = true; ns.start();
  const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.9;
  const nG = gain(0); ns.connect(bp).connect(nG).connect(out);
  const tw = osc("sine"), twG = gain(0); tw.connect(twG).connect(out);
  if (engOsc) try { engOsc.disconnect(); } catch (_) {} // the old single-note engine goes quiet
  EV = { out, lp, fire, fireG, fire2, fire2G, cam, camG, wob, wobG, bp, nG, tw, twG, boost: 0, load: 0, t: AC.currentTime };
  return EV;
}
function engineVoice(e, rpm, load, level) {
  const v = engineGraph();
  if (!v) return;
  const now = AC.currentTime, dt = Math.min(0.1, Math.max(0, now - v.t)), k = 0.03; v.t = now;
  const f = rpm / 60 * e.cyl / 2, half = rpm / 120, x = Math.max(0, Math.min(1, (rpm - e.idle) / (e.red - e.idle)));
  v.fire.frequency.setTargetAtTime(f, now, k);
  v.fire2.frequency.setTargetAtTime(f * 2.01, now, k);
  v.cam.frequency.setTargetAtTime(half, now, k);
  v.wob.frequency.setTargetAtTime(half, now, k);
  v.fire2G.gain.setTargetAtTime(0.012 * e.smooth * (0.5 + x), now, k);
  v.camG.gain.setTargetAtTime(0.05 * e.lope, now, k);
  v.wobG.gain.setTargetAtTime(0.03 * e.lope, now, k);
  v.lp.frequency.setTargetAtTime(260 + rpm * (0.1 + 0.16 * load) + (e.turbo ? 150 : 0), now, 0.05);
  v.bp.frequency.setTargetAtTime(300 + rpm * 0.3, now, 0.05);
  v.nG.gain.setTargetAtTime((0.006 + 0.035 * load * (0.3 + x)) * (e.turbo ? 1.2 : 1), now, 0.05);
  // the turbo spools up slowly and drops quickly; lifting off at boost lets it hiss
  const want = e.turbo ? load * Math.max(0, Math.min(1, (rpm - e.red * 0.35) / (e.red * 0.4))) : 0;
  v.boost += (want - v.boost) * Math.min(1, dt * (want > v.boost ? 1.6 : 6));
  v.tw.frequency.setTargetAtTime(1800 + v.boost * 4200, now, 0.05);
  v.twG.gain.setTargetAtTime(v.boost * 0.01, now, 0.05);
  if (e.turbo && level && v.load > 0.6 && load < 0.1 && v.boost > 0.45) noise(0.2 * v.boost, 0.4, "highpass", 2800, 0.7);
  v.load = load;
  v.out.gain.setTargetAtTime(level || 0, now, 0.08);
}

function tone(freq, dur, type = "square", vol = 0.12, slide = 0) {
  if (!AC || !SETTINGS.sound || !SETTINGS.effects) return;
  const now = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(fxBus); o.start(now); o.stop(now + dur + 0.02);
}
// a short burst of filtered noise: the body of every bump
function noise(strength, len = 0.18, type = "lowpass", freq = 300, q = 1) {
  if (!AC || !SETTINGS.sound || !SETTINGS.effects) return;
  const now = AC.currentTime, n = Math.floor(AC.sampleRate * len), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = Math.min(0.5, 0.1 + strength * 0.4);
  src.connect(f).connect(g).connect(fxBus); src.start(now);
}
function thud(strength) { noise(strength); }
// what a hit sounds like depends on what you hit (see MATERIAL in collide.js)
function hitSound(fx, s) {
  if (fx === "wood") { noise(s, 0.2, "lowpass", 260); tone(150 + 40 * s, 0.12, "triangle", 0.12 * (0.4 + s)); }
  else if (fx === "stone") { noise(s, 0.14, "bandpass", 900, 2); tone(320, 0.06, "square", 0.06 * (0.4 + s)); }
  else if (fx === "wall") { noise(s, 0.3, "lowpass", 180); tone(90, 0.2, "triangle", 0.12 * (0.4 + s)); }
  else if (fx === "snow" || fx === "hay") noise(s * 0.6, 0.35, "bandpass", fx === "snow" ? 1800 : 1200, 0.7);
  else if (fx === "splash") noise(s * 0.8, 0.5, "highpass", 1200);
  else if (fx === "metal") { noise(s, 0.12, "bandpass", 1500, 3); tone(420 - 80 * s, 0.15, "square", 0.08 * (0.4 + s), -120); }
  else noise(s);
}

const SFX = {
  count: () => tone(440, 0.18, "square", 0.1),
  go: () => tone(880, 0.35, "square", 0.12),
  lap: () => { tone(660, 0.12, "triangle", 0.15); setTimeout(() => tone(990, 0.2, "triangle", 0.15), 110); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, "triangle", 0.14), i * 130)),
  tick: () => tone(1200, 0.04, "square", 0.05)
};
function sfx(name) { if (SFX[name]) SFX[name](); }

// a hidden page (another tab, another app on the phone) is quiet
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  if (document.hidden) AC.suspend().catch(() => {}); else AC.resume().catch(() => {});
});
// @license-end
