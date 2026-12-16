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

function tone(freq, dur, type = "square", vol = 0.12, slide = 0) {
  if (!AC || !SETTINGS.sound || !SETTINGS.effects) return;
  const now = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(fxBus); o.start(now); o.stop(now + dur + 0.02);
}
function thud(strength) {
  if (!AC || !SETTINGS.sound || !SETTINGS.effects) return;
  const now = AC.currentTime, len = Math.floor(AC.sampleRate * 0.18), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = buf; f.type = "lowpass"; f.frequency.value = 300; g.gain.value = Math.min(0.5, 0.1 + strength * 0.4);
  src.connect(f).connect(g).connect(fxBus); src.start(now);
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
