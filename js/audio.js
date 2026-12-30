// @license magnet:?xt=urn:btih:1f739d935676111cfff4b4693e3816e664797050&dn=gpl-3.0.txt GPL-3.0
// Svenska Rallyt: sound, all made in code. A master channel with the volume, and under it the engine and the
// effects (countdown beeps, lap chime, finish, bumps, menu ticks), each with its own switch in the settings, and the
// background music (musicStep()). In a tunnel the engine and effects echo (tunnelEcho()).
// The AudioContext starts after the first key, tap or click (browsers allow sound only then).

let AC = null, soundDoor = null, master = null, engineBus = null, fxBus = null, engOsc = null, engFilt = null;

// All sound comes through a door that opens gently. Right after the start the voices, the echo and the noises are still
// being made, which clicks and stutters: nothing is heard for SOUND_WAIT seconds, then it swells to your volume.
const SOUND_WAIT = 0.4, SOUND_SWELL = 1.4, SOUND_OUT = 0.08;
function soundIn() { // before resume(): the clock stands still until then, so nothing slips through
  if (!soundDoor) return;
  const g = soundDoor.gain, now = AC.currentTime;
  g.cancelScheduledValues(now); g.setValueAtTime(0, now); g.setValueAtTime(0, now + SOUND_WAIT); g.linearRampToValueAtTime(1, now + SOUND_WAIT + SOUND_SWELL);
}
function unlockAudio() {
  if (AC) { if (AC.state !== "running" && AC.state !== "closed" && !document.hidden) { soundIn(); AC.resume().catch(() => {}); } return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    soundDoor = AC.createGain(); soundDoor.gain.value = 0; soundDoor.connect(AC.destination);
    master = AC.createGain(); master.gain.value = 0; master.connect(soundDoor); // (a new channel stands at full volume)
    engineBus = AC.createGain(); engineBus.gain.value = 0; engineBus.connect(master);
    fxBus = AC.createGain(); fxBus.gain.value = 0; fxBus.connect(master);
    engOsc = AC.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 60;
    engFilt = AC.createBiquadFilter(); engFilt.type = "lowpass"; engFilt.frequency.value = 500;
    const g = AC.createGain(); g.gain.value = 0.05;
    engOsc.connect(engFilt).connect(g).connect(engineBus); engOsc.start();
    applySound(); soundIn();
  } catch (_) { AC = soundDoor = null; }
}
["keydown", "pointerdown", "touchstart"].forEach((t) => addEventListener(t, unlockAudio, { capture: true, passive: true }));

let soundWasOn = false;
function applySound() {
  if (typeof coSound === "function") coSound(); // the co-driver's words (codriver.js)
  if (!AC) return;
  const now = AC.currentTime;
  master.gain.setTargetAtTime(SETTINGS.sound ? SETTINGS.volume / 100 : 0, now, SETTINGS.sound && !soundWasOn ? 0.35 : 0.03); // switched on: gently
  soundWasOn = SETTINGS.sound;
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
  if (engOsc) try { engOsc.disconnect(); } catch (_) {} // the old single-note engine goes quiet
  return (EV = engineParts(engineBus));
}
let engNoise = null; // the hiss that every engine's roar is made from
function engineParts(to) {
  const osc = (type) => { const o = AC.createOscillator(); o.type = type; o.start(); return o; };
  const gain = (v) => { const g = AC.createGain(); g.gain.value = v; return g; };
  const out = gain(0); out.connect(to);
  const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 1.4; lp.connect(out);
  const fire = osc("sawtooth"), fireG = gain(0.05); fire.connect(fireG).connect(lp);
  const fire2 = osc("square"), fire2G = gain(0); fire2.connect(fire2G).connect(lp);
  const cam = osc("triangle"), camG = gain(0); cam.connect(camG).connect(lp);
  const wob = osc("sine"), wobG = gain(0); wob.connect(wobG).connect(fireG.gain);
  if (!engNoise || engNoise.ctx !== AC) {
    const n = AC.sampleRate * 2, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    engNoise = { ctx: AC, buf };
  }
  const ns = AC.createBufferSource(); ns.buffer = engNoise.buf; ns.loop = true; ns.start();
  const bp = AC.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.9;
  const nG = gain(0); ns.connect(bp).connect(nG).connect(out);
  const tw = osc("sine"), twG = gain(0); tw.connect(twG).connect(out);
  return { out, lp, fire, fireG, fire2, fire2G, cam, camG, wob, wobG, bp, nG, tw, twG, boost: 0, load: 0, t: AC.currentTime };
}
// the firing note in Hz: a cylinder fires every other turn, in a two-stroke every turn
function engineNote(e, rpm) { return rpm / 60 * e.cyl / (e.two ? 1 : 2); }
// gear: the gear the box is in (driveTrain() in main.js); a change is heard as a shift (shiftSound()). Left out (an
// older main.js, the intro's film cars) nothing is heard for it.
function engineVoice(e, rpm, load, level, gear) {
  const v = engineGraph();
  if (!v) return;
  engineTune(v, e, rpm, load);
  // a gear change: the box's clunk, and a turbo blowing off the boost it had (the flutter of the classic Swedish turbos)
  if (gear && v.gear && gear !== v.gear && level >= 1) shiftSound(gear > v.gear, e.turbo ? v.boost : 0, spoolOf(e));
  // lifting off at boost without a shift lets it hiss
  else if (e.turbo && level && v.load > 0.6 && load < 0.1 && v.boost > 0.45 && !(gear && gear !== v.gear)) noise(0.2 * v.boost * spoolOf(e), 0.4, "highpass", 2800, 0.7);
  if (gear && gear !== v.gear && e.turbo) v.boost *= 0.35; // the blow-off dumps the boost; it spools up again in the new gear
  v.gear = gear || 0;
  v.load = load;
  v.out.gain.setTargetAtTime(level || 0, AC.currentTime, 0.08);
}
// The engine of a car near you (nearEngines() in rivals.js picks which): the same voice as your own, with fewer extras.
// k: which of the voices, e: its engine (null: silent), pan: −1 left … 1 right.
const CV = [];
function nearVoice(k, e, rpm, load, level, pan) {
  if (!AC) return;
  let v = CV[k];
  if (!v || v.ctx !== AC) {
    if (!e) return;
    const side = AC.createStereoPanner ? AC.createStereoPanner() : AC.createGain(); side.connect(engineBus);
    v = CV[k] = Object.assign(engineParts(side), { side, ctx: AC });
  }
  if (e) { engineTune(v, e, rpm, load); if (v.side.pan) v.side.pan.setTargetAtTime(pan, AC.currentTime, 0.06); }
  v.level = e ? level : 0; v.out.gain.setTargetAtTime(v.level, AC.currentTime, 0.08);
}
// one engine's voice at these revs and this load
function engineTune(v, e, rpm, load) {
  const now = AC.currentTime, dt = Math.min(0.1, Math.max(0, now - v.t)), k = 0.03; v.t = now;
  const f = engineNote(e, rpm), half = e.two ? rpm / 60 : rpm / 120, x = Math.max(0, Math.min(1, (rpm - e.idle) / (e.red - e.idle)));
  v.fire.frequency.setTargetAtTime(f, now, k);
  v.fire2.frequency.setTargetAtTime(f * (e.two ? 3.02 : 2.01), now, k); // a two-stroke rings
  v.cam.frequency.setTargetAtTime(half, now, k);
  v.wob.frequency.setTargetAtTime(e.two ? f / (4 - 2 * load) : half, now, k); // and off the gas it only fires now and then: it pops
  v.fire2G.gain.setTargetAtTime(0.012 * e.smooth * (0.5 + x), now, k);
  v.camG.gain.setTargetAtTime(0.05 * e.lope + 0.03 * (e.deep || 0), now, k);
  v.wobG.gain.setTargetAtTime(0.03 * e.lope * (e.two ? 2 - load : 1), now, k);
  const deep = 1 - 0.25 * (e.deep || 0), sp = spoolOf(e); // a deep engine is darker; a loud turbo brighter
  v.lp.frequency.setTargetAtTime((260 + rpm * (0.1 + 0.16 * load)) * deep + (e.turbo ? 150 * sp : 0), now, 0.05);
  v.bp.frequency.setTargetAtTime((300 + rpm * 0.3) * deep, now, 0.05);
  v.nG.gain.setTargetAtTime((0.006 + 0.035 * load * (0.3 + x)) * (e.turbo ? 1.2 : 1), now, 0.05);
  // the turbo spools up slowly and drops quickly; lifting off at boost lets it hiss
  const want = e.turbo ? load * Math.max(0, Math.min(1, (rpm - e.red * 0.35) / (e.red * 0.4))) : 0;
  v.boost += (want - v.boost) * Math.min(1, dt * (want > v.boost ? 1.6 : 6));
  v.tw.frequency.setTargetAtTime(1800 + v.boost * 4200, now, 0.05);
  v.twG.gain.setTargetAtTime(v.boost * TURBO_WHISTLE * sp ** 1.5, now, 0.05);
}

// how loud the turbo's whistle is at full boost for a turbo you hear fully (spool 1: a performance car or a tuned
// one); a car as it left the factory (spool about 0.3, engineOf() in main.js) whistles at a sixth of it
const TURBO_WHISTLE = 0.028;
function spoolOf(e) { return e.turbo ? (typeof e.spool === "number" ? e.spool : 1) : 0; }
// A gear change: up is the clutch's clunk and the lever going in; down adds a blip of the throttle (the revs rising to
// meet the lower gear). A turbo with boost lets it go: as it left the factory a soft whoosh back into the intake; the
// louder its turbo (spool), the brighter the burst of hiss, which then flutters (FLUTTER times a second) and dies.
const FLUTTER = 22;
function shiftSound(up, boost, spool) {
  if (spool === undefined) spool = 1;
  if (!AC || !SETTINGS.sound || !SETTINGS.engine) return;
  const now = AC.currentTime;
  const clunk = (at, f, vol, len) => {
    const n = Math.floor(AC.sampleRate * len), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
    const src = AC.createBufferSource(), flt = AC.createBiquadFilter(), g = AC.createGain();
    src.buffer = buf; flt.type = "bandpass"; flt.frequency.value = f; flt.Q.value = 2.5; g.gain.value = vol;
    src.connect(flt).connect(g).connect(engineBus); src.start(now + at);
  };
  clunk(0, 420, 0.22, 0.05); clunk(0.07, 900, 0.12, 0.04); // the clutch out, the lever into the next gate
  if (!up) { // a blip: a short rising growl
    const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.setValueAtTime(90, now + 0.03); o.frequency.exponentialRampToValueAtTime(170, now + 0.12);
    f.type = "lowpass"; f.frequency.value = 600;
    g.gain.setValueAtTime(0.0001, now + 0.03); g.gain.exponentialRampToValueAtTime(0.05, now + 0.07); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    o.connect(f).connect(g).connect(engineBus); o.start(now + 0.03); o.stop(now + 0.2);
  }
  if (boost > 0.25) {
    const len = 0.25 + boost * 0.3, n = Math.floor(AC.sampleRate * len), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const tt = i / AC.sampleRate, depth = 0.45 * Math.max(0, Math.min(1, (spool - 0.4) / 0.5));
      const flutter = 1 - depth + depth * Math.sin(2 * Math.PI * FLUTTER * tt * (1 + tt));
      d[i] = (Math.random() * 2 - 1) * flutter * (1 - i / n) ** 1.5;
    }
    const src = AC.createBufferSource(), flt = AC.createBiquadFilter(), g = AC.createGain();
    src.buffer = buf; flt.type = "bandpass"; flt.frequency.value = 900 + 1500 * spool; flt.Q.value = 0.8; g.gain.value = 0.09 * boost * (0.25 + 0.75 * spool);
    src.connect(flt).connect(g).connect(engineBus); src.start(now);
  }
}

// The tyres on what they roll over, as three layers of noise mixed by tyreMix(): a rumble that every surface has, the
// surface's own grain (gravel's crunch with stones pinging off the arches, snow's soft squeaky crunch, ice's hiss) and a
// squeal when the car slides on tarmac. surface: "road" (tarmac), "gravel", "snow", "ice"; speed in m/s; slip the
// sideways speed in m/s; level 1 in a race, 0 silent.
const TYRE = {
  road: { rumble: 0.012, grain: 0, gf: 1200, gq: 1, stones: 0, squeal: 1 },
  gravel: { rumble: 0.03, grain: 0.05, gf: 1700, gq: 0.7, stones: 1, squeal: 0 },
  snow: { rumble: 0.014, grain: 0.04, gf: 750, gq: 1.4, stones: 0, squeal: 0.25 },
  ice: { rumble: 0.006, grain: 0.02, gf: 3200, gq: 0.6, stones: 0, squeal: 0 }
};
function tyreMix(surface, speed, slip) {
  const T0 = TYRE[surface] || TYRE.road, v = Math.max(0, Math.min(1, speed / 40)), sl = Math.max(0, Math.min(1, (Math.abs(slip) - 2) / 8));
  const moving = speed > 0.8 ? 1 : speed / 0.8;
  return {
    rumble: T0.rumble * moving * (0.3 + v),
    grain: T0.grain * moving * (0.15 + v) * (1 + sl),
    gf: T0.gf * (0.8 + 0.4 * v), gq: T0.gq,
    stones: T0.stones * moving * v * (1 + sl), // stones thrown up per tick, as a chance
    // hard cornering slides a few m/s sideways: that only hisses; a real squeal is kept for a proper slide
    squeal: T0.squeal * Math.max(0, Math.min(1, (Math.abs(slip) - 4) / 9)) ** 2 * Math.min(1, speed / 8) * 0.05,
    sf: 700 + 300 * sl
  };
}
// a waterfall's roar: deep rushing noise, louder the nearer the camera (fallsNear() in world.js gives level 0…1)
let FV = null;
function fallsVoice(level) {
  if (!AC) return;
  if (!FV) {
    if (level <= 0) return;
    const n = AC.sampleRate * 3, buf = AC.createBuffer(2, n, AC.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; b = b * 0.97 + w * 0.03; d[i] = b * 6 + w * 0.35; } }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const lo = AC.createBiquadFilter(); lo.type = "lowpass"; lo.frequency.value = 1400;
    const g = AC.createGain(); g.gain.value = 0;
    src.connect(lo).connect(g).connect(fxBus); src.start();
    FV = { g };
  }
  FV.g.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.16, AC.currentTime, 0.3);
}
// the ore train (js/rail.js): a deep rumble with the beat of the wheels over the joints; level 0…1 by its distance
let NV = null;
// a storm: the wind howling (a band of noise that wanders up and down) and the sea roaring with each wave that breaks
// near (wave 0 … 1)
let GV = null;
function stormVoice(level, wave) {
  if (!AC) return;
  if (!GV) {
    if (level <= 0) return;
    const n = AC.sampleRate * 4, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const band = AC.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 420; band.Q.value = 5;
    const lo = AC.createBiquadFilter(); lo.type = "lowpass"; lo.frequency.value = 800;
    const g = AC.createGain(), w = AC.createGain(); g.gain.value = w.gain.value = 0;
    src.connect(band).connect(g).connect(fxBus); src.connect(lo).connect(w).connect(fxBus); src.start();
    GV = { g, w, band };
  }
  const s = AC.currentTime, gust = 0.5 + 0.3 * Math.sin(s * 0.7) + 0.2 * Math.sin(s * 1.9 + 1);
  GV.band.frequency.setTargetAtTime(300 + 320 * gust, s, 0.4);
  GV.g.gain.setTargetAtTime(level * (0.06 + 0.12 * gust), s, 0.4);
  GV.w.gain.setTargetAtTime(level * Math.max(0, Math.min(1, wave)) * 0.16, s, 0.12);
}
// the icebreaker (js/bothnia.js): its engines' deep hum and the ice that cracks and grinds along its hull
let HV = null;
function shipVoice(level) {
  if (!AC) return;
  if (!HV) {
    if (level <= 0) return;
    const n = AC.sampleRate * 4, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
    let b = 0, crack = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (Math.random() < 5 / AC.sampleRate) crack = 0.5 + Math.random() * 0.5; crack *= 0.9994; b = b * 0.98 + w * 0.02; d[i] = b * 4 + w * crack * 0.5 + 0.22 * Math.sin(i / AC.sampleRate * 2 * Math.PI * 46); }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const lo = AC.createBiquadFilter(); lo.type = "lowpass"; lo.frequency.value = 900;
    const g = AC.createGain(); g.gain.value = 0;
    src.connect(lo).connect(g).connect(fxBus); src.start();
    HV = { g };
  }
  HV.g.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.35, AC.currentTime, 0.2);
}
function trainVoice(level) {
  if (!AC) return;
  if (!NV) {
    if (level <= 0) return;
    const n = Math.round(AC.sampleRate * 1.76), buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0); // four wagon lengths at its speed
    let b = 0;
    for (let i = 0; i < n; i++) {
      const u = (i / n * 4) % 1, hit = (x) => (u >= x ? Math.exp(-(u - x) * 26) : 0), w = Math.random() * 2 - 1; // the two bogies: da-dum, da-dum
      b = b * 0.985 + w * 0.015; d[i] = b * 7 + w * 0.55 * (hit(0.05) + 0.7 * hit(0.17) + hit(0.6) + 0.7 * hit(0.72));
    }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const lo = AC.createBiquadFilter(); lo.type = "lowpass"; lo.frequency.value = 620;
    const g = AC.createGain(); g.gain.value = 0;
    src.connect(lo).connect(g).connect(fxBus); src.start();
    NV = { g };
  }
  NV.g.gain.setTargetAtTime(Math.max(0, Math.min(1, level)) * 0.3, AC.currentTime, 0.15);
}
let TV = null;
function tyreVoice(surface, speed, slip, level) {
  if (!AC) return;
  if (!TV) {
    const gain = (x) => { const g = AC.createGain(); g.gain.value = x; return g; };
    const loop = (fill) => {
      const n = AC.sampleRate * 2, buf = AC.createBuffer(1, n, AC.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = fill(i);
      const src = AC.createBufferSource(); src.buffer = buf; src.loop = true; src.start(); return src;
    };
    const out = gain(0); out.connect(fxBus);
    let b = 0; // brown noise for the rumble
    const rum = loop(() => (b = Math.max(-1, Math.min(1, b + (Math.random() * 2 - 1) * 0.08)))), rumF = AC.createBiquadFilter(), rumG = gain(0);
    rumF.type = "lowpass"; rumF.frequency.value = 220; rum.connect(rumF).connect(rumG).connect(out);
    // the grain: crackly noise (sparse sharp grains over a soft bed)
    const grn = loop(() => (Math.random() < 0.08 ? Math.random() * 2 - 1 : (Math.random() * 2 - 1) * 0.25)), grnF = AC.createBiquadFilter(), grnG = gain(0);
    grnF.type = "bandpass"; grn.connect(grnF).connect(grnG).connect(out);
    const sq = AC.createOscillator(), sqW = AC.createOscillator(), sqWG = gain(25), sqF = AC.createBiquadFilter(), sqG = gain(0);
    sq.type = "sawtooth"; sqW.frequency.value = 7; sqW.connect(sqWG).connect(sq.frequency);
    sqF.type = "bandpass"; sqF.Q.value = 3; sq.connect(sqF).connect(sqG).connect(out); sq.start(); sqW.start();
    TV = { out, rumG, grnF, grnG, sq, sqF, sqG };
  }
  const now = AC.currentTime, m = tyreMix(surface, speed, slip), on = level && SETTINGS.effects ? 1 : 0;
  TV.out.gain.setTargetAtTime(on, now, 0.1);
  TV.rumG.gain.setTargetAtTime(m.rumble, now, 0.08);
  TV.grnG.gain.setTargetAtTime(m.grain, now, 0.08);
  TV.grnF.frequency.setTargetAtTime(m.gf, now, 0.1); TV.grnF.Q.value = m.gq;
  TV.sq.frequency.setTargetAtTime(m.sf, now, 0.1); TV.sqF.frequency.setTargetAtTime(m.sf * 2, now, 0.1); // on its second harmonic
  TV.sqG.gain.setTargetAtTime(m.squeal, now, 0.06);
  // now and then a stone pings off the wheel arch
  if (on && Math.random() < m.stones * 0.12) tone(1800 + Math.random() * 2200, 0.03, "triangle", 0.015 + Math.random() * 0.02);
}

// In a tunnel the car's sound (the engine, the tyres and every bump) rings off the concrete walls and the vaulted
// roof: a reverb from an impulse response made in code (a quick slap off the roof, then a flutter between the two
// walls, TUNNEL_FLUTTER seconds apart, dying away over some two seconds in a dark, boomy tail) and a distinct echo
// (TUNNEL_SLAP) that repeats a few times. k (0 … 1) is how far into the tunnel the listener is (tunEcho in
// main.js): 0 outside, where only the dry sound is heard.
const TUNNEL_FLUTTER = 0.052, TUNNEL_SLAP = 0.14;
let TE = null;
function tunnelEcho(k) {
  if (!AC) return;
  if (!TE) {
    try {
      const sr = AC.sampleRate, n = Math.floor(sr * 2.2), ir = AC.createBuffer(2, n, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch), off = ch ? TUNNEL_FLUTTER / 2 : 0;
        for (let i = 0; i < n; i++) {
          const tt = i / sr, flutter = ((tt + off) % TUNNEL_FLUTTER) < 0.004 ? 2.2 : 1;
          d[i] = tt < 0.012 ? 0 : (Math.random() * 2 - 1) * Math.exp(-tt * 2.9) * flutter * (tt < 0.02 ? 3 : 1);
        }
      }
      const send = AC.createGain(); send.gain.value = 0;
      const conv = AC.createConvolver(); conv.buffer = ir;
      const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600; // concrete swallows the highs
      const boom = AC.createBiquadFilter(); boom.type = "lowshelf"; boom.frequency.value = 220; boom.gain.value = 5; // and the tube booms
      const wet = AC.createGain(); wet.gain.value = 0.9;
      send.connect(conv).connect(lp).connect(boom).connect(wet).connect(master);
      // the echo off the far wall: a delay that feeds back into itself, a little darker each time
      const dl = AC.createDelay(1), fb = AC.createGain(), dlp = AC.createBiquadFilter(), dg = AC.createGain();
      dl.delayTime.value = TUNNEL_SLAP; fb.gain.value = 0.38; dlp.type = "lowpass"; dlp.frequency.value = 1800; dg.gain.value = 0.45;
      send.connect(dl); dl.connect(dlp).connect(fb).connect(dl); dlp.connect(dg).connect(master);
      engineBus.connect(send); fxBus.connect(send);
      TE = { send, level: 0 };
    } catch (_) { TE = { send: null, level: 0 }; }
  }
  k = Math.max(0, Math.min(1, k || 0));
  if (TE.send && Math.abs(k - TE.level) > 0.002) TE.send.gain.setTargetAtTime(k * 0.8, AC.currentTime, 0.06);
  TE.level = k;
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

// the foghorn (js/faro.js): a long low note with a grunt at its end; level: how near it is
function fogHorn(level) {
  if (!AC || !SETTINGS.sound || !SETTINGS.effects) return;
  const t0 = AC.currentTime, lo = AC.createBiquadFilter(), g = AC.createGain(), v = 0.2 * level;
  lo.type = "lowpass"; lo.frequency.value = 260 + 500 * level; g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.35); g.gain.setValueAtTime(v, t0 + 2.3); g.gain.linearRampToValueAtTime(v * 0.8, t0 + 2.7); g.gain.exponentialRampToValueAtTime(0.0005, t0 + 3.8);
  for (const [f, k] of [[92, 1], [93.1, 1], [138, 0.45]]) {
    const o = AC.createOscillator(), q = AC.createGain(); o.type = "sawtooth"; q.gain.value = k * 0.5;
    o.frequency.setValueAtTime(f, t0); o.frequency.setValueAtTime(f, t0 + 2.4); o.frequency.linearRampToValueAtTime(f * 0.66, t0 + 2.6);
    o.connect(q).connect(lo); o.start(t0); o.stop(t0 + 3.9);
  }
  lo.connect(g).connect(fxBus);
}

const SFX = {
  count: () => tone(440, 0.18, "square", 0.1),
  go: () => tone(880, 0.35, "square", 0.12),
  lap: () => { tone(660, 0.12, "triangle", 0.15); setTimeout(() => tone(990, 0.2, "triangle", 0.15), 110); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, "triangle", 0.14), i * 130)),
  tick: () => tone(1200, 0.04, "square", 0.05),
  horn: () => { for (const f of [311, 370]) { tone(f, 0.9, "sawtooth", 0.05); setTimeout(() => tone(f, 0.5, "sawtooth", 0.05), 1100); } } // the ore train's horn
};
function sfx(name) { if (SFX[name]) SFX[name](); }

// ---------- background music, made in code as well (SETTINGS.music: off, menu or always) ----------
// Swedish folk music, tunes written afresh every few rounds from a little random, so it never repeats exactly. In
// the menu a polska in 3/4 in A minor (a fiddle over a bass and plucked chords, the raised seventh on E as in Swedish
// folk music); in the films the same slower over held chords (saga), or in A major after a won rally (home); in a race
// folk rock for a rally (drive: drums with a backbeat, an eighth-note bass, guitar chords and the fiddle on top),
// quieter under the engine.
// musicStep(mode) from render() picks the piece and plans the notes a little ahead on the AudioContext's own clock,
// so a slow picture does not make it stumble. Nothing of it changes the race.
const MUSIC_AHEAD = 0.35; // seconds of notes planned ahead
const MUSIC_SCALE = [0, 2, 3, 5, 7, 8, 10]; // A natural minor, in semitones from A
const MUSIC_PIECES = {
  // chords as the scale degree of their root (0 A, 2 C, 3 D, 4 E, 5 F, 6 G)
  polska: { style: "polska", bpm: 104, beats: 3, chords: [0, 0, 3, 4, 0, 6, 5, 4], level: 1 },
  drive: { style: "drive", bpm: 138, beats: 4, chords: [0, 5, 2, 6, 0, 5, 3, 4], level: 0.5 },
  // the intro and the outro of a lost rally: the same polska slower, over long held chords, the fiddle coming in late
  saga: { style: "polska", bpm: 80, beats: 3, chords: [0, 5, 3, 4, 0, 5, 6, 4], level: 1, pad: 1, late: 4 },
  // the outro of a won rally: the polska in A major, home in triumph
  home: { style: "polska", bpm: 100, beats: 3, chords: [0, 3, 4, 0, 5, 3, 4, 0], level: 1, pad: 1, late: 2, scale: [0, 2, 4, 5, 7, 9, 11] }
};
// the fiddle's rhythms for one bar, in eighth notes: six a bar in the polska's 3/4, eight in 4/4; and how a phrase ends
const POLSKA_RHYTHMS = [[2, 1, 1, 2], [1, 1, 1, 1, 2], [3, 1, 2], [1, 1, 2, 1, 1], [2, 2, 2], [1.5, 0.5, 1, 1, 2], [1, 1, 1, 1, 1, 1]];
const REEL_RHYTHMS = [[2, 1, 1, 2, 2], [1, 1, 1, 1, 2, 2], [3, 1, 2, 2], [1, 1, 2, 1, 1, 2], [1, 1, 1, 1, 1, 1, 2], [1.5, 0.5, 1, 1, 1, 1, 2], [2, 2, 1, 1, 2]];
const TUNE_END = { 3: [2, 2, 2], 4: [2, 2, 4] };
const MUSIC = { mood: null, piece: null, next: 0, bar: 0, step: 0, notes: 0, bus: null, tune: null, rnd: Math.random };
// the frequency of scale degree d (0 is A3, 220 Hz); on an E chord the G is raised to G sharp
function musicHz(d, chord, scale) {
  const o = Math.floor(d / 7), k = ((d % 7) + 7) % 7, sc = scale || MUSIC_SCALE;
  return 220 * Math.pow(2, (sc[k] + (sc === MUSIC_SCALE && k === 6 && chord === 4 ? 1 : 0) + 12 * o) / 12);
}
function musicMood(m) {
  if (!SETTINGS.music || SETTINGS.music === "off" || m === "load") return null;
  if (m === "intro") return (typeof INTRO !== "undefined" && INTRO && INTRO.mood) || "saga"; // the film: its own mood (openIntro())
  const race = m === "race" || m === "watch" || m === "pause";
  if (race) return SETTINGS.music === "always" ? "drive" : null;
  return "polska";
}
function musicBus() {
  if (MUSIC.bus && MUSIC.bus.ctx === AC) return MUSIC.bus;
  const out = AC.createGain(); out.gain.value = 0; out.connect(master);
  // a little room: an echo that comes back softer and darker
  const dl = AC.createDelay(1), fb = AC.createGain(), lp = AC.createBiquadFilter(), wet = AC.createGain();
  dl.delayTime.value = 0.27; fb.gain.value = 0.3; lp.type = "lowpass"; lp.frequency.value = 2200; wet.gain.value = 0.35;
  out.connect(dl); dl.connect(lp).connect(fb).connect(dl); lp.connect(wet).connect(master);
  const n = Math.floor(AC.sampleRate * 0.2), hiss = AC.createBuffer(1, n, AC.sampleRate), d = hiss.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return (MUSIC.bus = { ctx: AC, out, wet, hiss, voice: musicVoice(out) });
}
// the way in that a piece's notes take to the music's channel
function musicVoice(out) { const g = AC.createGain(); g.connect(out); return g; }
// one note: an oscillator through a filter with a short swell and a fade
function musicNote(at, hz, len, type, vol, cut, vib, swell) {
  const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
  o.type = type; o.frequency.value = hz; f.type = "lowpass"; f.frequency.value = cut; f.Q.value = 1.2;
  const att = swell || Math.min(0.04, len / 4);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + att);
  g.gain.setValueAtTime(vol, at + Math.max(att, len * 0.6)); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  if (vib) { // a fiddler's vibrato that comes in once the note is held
    const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, at); lg.gain.linearRampToValueAtTime(hz * vib, at + Math.min(0.3, len));
    l.connect(lg).connect(o.frequency); l.start(at); l.stop(at + len + 0.05);
  }
  o.connect(f).connect(g).connect(MUSIC.bus.voice); o.start(at); o.stop(at + len + 0.05);
  MUSIC.notes++;
}
function musicKick(at) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.14);
  g.gain.setValueAtTime(0.32, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
  o.connect(g).connect(MUSIC.bus.voice); o.start(at); o.stop(at + 0.32); MUSIC.notes++;
}
function musicSnare(at, vol) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), o = AC.createOscillator(), og = AC.createGain();
  s.buffer = MUSIC.bus.hiss; f.type = "bandpass"; f.frequency.value = 1900; f.Q.value = 0.6;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
  o.frequency.setValueAtTime(200, at); o.frequency.exponentialRampToValueAtTime(140, at + 0.08);
  og.gain.setValueAtTime(vol * 0.8, at); og.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
  s.connect(f).connect(g).connect(MUSIC.bus.voice); o.connect(og).connect(MUSIC.bus.voice);
  s.start(at); s.stop(at + 0.18); o.start(at); o.stop(at + 0.12); MUSIC.notes++;
}
function musicHat(at, vol) {
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = MUSIC.bus.hiss; f.type = "highpass"; f.frequency.value = 7000;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
  s.connect(f).connect(g).connect(MUSIC.bus.voice); s.start(at); s.stop(at + 0.06); MUSIC.notes++;
}
// the fiddle's tune: sixteen bars, a question and its answer twice over, written afresh every two rounds
function polskaTune(P) {
  const RH = P.beats === 4 ? REEL_RHYTHMS : POLSKA_RHYTHMS;
  const r = MUSIC.rnd, bars = [];
  let d = 7; // A4
  const phrase = (from, end) => {
    const out = [];
    for (let b = 0; b < 4; b++) {
      const chord = P.chords[from + b], rh = b === 3 && end ? TUNE_END[P.beats] : RH[Math.floor(r() * RH.length)], notes = [];
      let at = 0;
      rh.forEach((len, i) => {
        const strong = at % 2 === 0; // on the beat
        if (strong) { // a tone of the chord, the nearest one up or down
          const tones = [0, 2, 4].map((x) => chord + x).flatMap((x) => [x, x + 7, x + 14]).filter((x) => x >= 4 && x <= 13);
          tones.sort((a, c) => Math.abs(a - d) - Math.abs(c - d) + (r() - 0.5) * 2);
          d = tones[0];
        } else d = Math.max(4, Math.min(13, d + (r() < 0.5 ? -1 : 1) * (r() < 0.8 ? 1 : 2)));
        if (b === 3 && end && i === rh.length - 1) d = chord + 7; // the phrase ends on the chord's root
        notes.push([at, len, d]); at += len;
      });
      out.push(notes);
    }
    return out;
  };
  const b = phrase(4, true);
  return [...phrase(0, false), ...b, ...phrase(0, false), ...b]; // a question, its answer, another question, the same answer
}
function musicBar(P, at) {
  const beat = 60 / P.bpm, bar = MUSIC.bar, chord = P.chords[bar % P.chords.length], n = (x) => musicHz(x, chord, P.scale);
  if (bar % 32 === 0 || !MUSIC.tune) MUSIC.tune = polskaTune(P);
  const fiddle = (vol) => { for (const [s, len, d] of MUSIC.tune[bar % 16]) musicNote(at + s * beat / 2, n(d), len * beat / 2 * 0.95, "sawtooth", vol, 1900, 0.006); };
  if (P.style === "polska") {
    musicNote(at, n(chord - 14), beat * 1.1, "triangle", 0.16, 700); // the bass on one
    for (const k of [1, 2]) for (const x of [0, 2, 4]) musicNote(at + k * beat + x * 0.012, n(chord + x - 7), beat * 0.7, "triangle", 0.035, 1600); // plucked on two and three
    if (P.pad) for (const x of [0, 2, 4]) musicNote(at, n(chord + x - 7), beat * 3.2, "triangle", 0.03, 900, 0, beat); // long held chords that swell in
    if (bar % 16 >= (P.late || 2) || bar >= 16) fiddle(0.045);
  } else { // folk rock: 32 bars, the band alone for eight, then the fiddle on top; every last bar of eight a fill
    const part = Math.floor(bar / 8) % 4, fill = bar % 8 === 7;
    for (let k = 0; k < 4; k++) {
      if (k % 2 === 0 || !fill) musicKick(at + k * beat);
      if (k === 2) musicKick(at + 2.5 * beat); // the push before the backbeat
      if (k % 2 === 1) musicSnare(at + k * beat, 0.16); // the backbeat
      musicHat(at + k * beat, 0.035); musicHat(at + k * beat + beat / 2, 0.05);
    }
    if (fill) for (let k = 0; k < 4; k++) musicSnare(at + 2 * beat + k * beat / 2, 0.06 + 0.03 * k);
    for (let k = 0; k < 8; k++) musicNote(at + k * beat / 2, n(chord - 14 + (k === 6 ? 4 : 0)), beat / 2 * 0.8, "sawtooth", 0.07, 380 + 160 * (k % 2)); // the bass in eighths, up to the fifth near the end
    // the rhythm guitar: root and fifth, a long chord on one, then short ones off the beat
    for (const [s, len] of [[0, 1.4], [1.5, 0.4], [2.5, 0.4], [3, 0.4], [3.5, 0.4]]) for (const x of [0, 4, 7]) musicNote(at + s * beat, n(chord + x - 7), len * beat, "sawtooth", 0.022, 1500);
    if (part > 0) fiddle(part === 2 ? 0.05 : 0.042);
  }
  MUSIC.bar++;
}
function musicStep(m) {
  if (!AC || AC.state !== "running") return;
  const mood = musicMood(m), B = musicBus(), now = AC.currentTime;
  if (mood !== MUSIC.mood) {
    MUSIC.mood = mood;
    // what the last piece still had planned fades out on its own way in; the new one gets a fresh one
    const old = B.voice; old.gain.setTargetAtTime(0, now, 0.12); setTimeout(() => { try { old.disconnect(); } catch (_) {} }, 3000);
    B.voice = musicVoice(B.out);
    if (mood) { MUSIC.piece = MUSIC_PIECES[mood]; MUSIC.bar = 0; MUSIC.tune = null; MUSIC.next = Math.max(MUSIC.next, now + 0.15); }
  }
  const P = mood && MUSIC.piece, vol = P ? (SETTINGS.musicVol == null ? 50 : SETTINGS.musicVol) / 100 * 0.9 * P.level * (m === "pause" ? 0.5 : 1) : 0;
  B.out.gain.setTargetAtTime(vol, now, mood ? 0.4 : 0.15);
  if (!P) return;
  if (MUSIC.next < now) MUSIC.next = now + 0.05; // after a long stop: start again from now, not all the missed notes at once
  const barLen = 60 / P.bpm * P.beats;
  while (MUSIC.next < now + MUSIC_AHEAD) { musicBar(P, MUSIC.next); MUSIC.next += barLen; }
}

// a hidden page (another tab, another app on the phone) is quiet: a short fade out, and back in as at the start
let soundOff = 0;
document.addEventListener("visibilitychange", () => {
  if (!AC) return;
  clearTimeout(soundOff);
  if (!document.hidden) { soundIn(); AC.resume().catch(() => {}); return; }
  if (soundDoor) { const g = soundDoor.gain, now = AC.currentTime, v = g.value; g.cancelScheduledValues(now); g.setValueAtTime(v, now); g.linearRampToValueAtTime(0, now + SOUND_OUT); }
  soundOff = setTimeout(() => { if (document.hidden) AC.suspend().catch(() => {}); }, SOUND_OUT * 1000 + 60);
});
// @license-end
