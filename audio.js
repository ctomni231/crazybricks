// audio.js - Crazy Bricks Mayhem: all sound effects + generative ambient music,
// synthesized live with the Web Audio API. No imports, no files, no downloads.
//
//   import { audio, EVENTS } from './audio.js';
//   audio.unlock(); audio.setSound(true); audio.play('brickBreak', { color: 'red', pan: 0.3 });
//
// Every sound is a recipe in RECIPES (bottom half). Each recipe gets a "voice" `v`
// (its own output gain -> optional panner -> sfx bus + reverb send) and the opts.

// ---------------------------------------------------------------- constants
const MAX_VOICES = 24;          // concurrent effect voices (priority events may exceed slightly)
const BUSY_VOICES = 14;         // above this, `low` events (frequent small ticks/hits) are skipped so big moments stay clear
const SFX_VOL = 0.8;            // effects bus
const MUSIC_VOL = 0.13;         // music bus (~ -18 dB under effects)
const NOTE = { red: 72, orange: 74, yellow: 76, green: 77, blue: 79, purple: 81 }; // C5 D5 E5 F5 G5 A5
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lvl = (o, max = 30) => clamp(Math.round(Number(o.level)) || 1, 1, max);
const noteOf = (o) => mtof(NOTE[o.color] ?? NOTE.red);

// ---------------------------------------------------------------- engine state
let ctx = null, failed = false;
let master, sfxBus, reverb, noiseBuf;
let musicIn, padFilter, moodFilter, moodGain, fadeGain;
let soundOn = false, musicOn = false;
let mood = 'title', structMood = 'title';   // structMood = last non-pause mood
let voices = 0;
const lastPlayed = Object.create(null);

function init() {
  if (ctx || failed) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { failed = true; return null; }
    ctx = new AC();
    const sr = ctx.sampleRate;

    // master: gain -> compressor/limiter -> speakers
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 6; comp.ratio.value = 12;
    comp.attack.value = 0.002; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);

    sfxBus = ctx.createGain(); sfxBus.gain.value = SFX_VOL; sfxBus.connect(master);

    // shared white-noise buffer (2 s, mono) - reused by every noise burst
    noiseBuf = ctx.createBuffer(1, sr * 2, sr);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

    // shared reverb: 2.6 s stereo decaying-noise impulse
    const len = Math.floor(sr * 2.6), ir = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    reverb = ctx.createConvolver(); reverb.buffer = ir;
    const revOut = ctx.createGain(); revOut.gain.value = 0.8;
    reverb.connect(revOut); revOut.connect(master);

    // music: voices -> musicIn -> moodFilter -> moodGain -> fadeGain -> master (+ reverb send)
    musicIn = ctx.createGain();
    padFilter = ctx.createBiquadFilter(); padFilter.type = 'lowpass'; padFilter.frequency.value = 1100; padFilter.Q.value = 0.8;
    padFilter.connect(musicIn);
    const padLfo = ctx.createOscillator(), padLfoAmt = ctx.createGain();
    padLfo.frequency.value = 0.045; padLfoAmt.gain.value = 550;
    padLfo.connect(padLfoAmt); padLfoAmt.connect(padFilter.frequency); padLfo.start();
    moodFilter = ctx.createBiquadFilter(); moodFilter.type = 'lowpass'; moodFilter.Q.value = 0.5;
    moodGain = ctx.createGain();
    fadeGain = ctx.createGain(); fadeGain.gain.value = 0;
    musicIn.connect(moodFilter); moodFilter.connect(moodGain); moodGain.connect(fadeGain); fadeGain.connect(master);
    const musicSend = ctx.createGain(); musicSend.gain.value = 0.7;
    fadeGain.connect(musicSend); musicSend.connect(reverb);
    applyMood(true);
  } catch (e) {
    failed = true; ctx = null;
  }
  return ctx;
}

// ---------------------------------------------------------------- voice plumbing
function makeVoice(o, wet, vol) {
  const out = ctx.createGain(); out.gain.value = vol;
  const nodes = [out];
  let tail = out;
  if (typeof o.pan === 'number' && isFinite(o.pan) && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1);
    out.connect(p); tail = p; nodes.push(p);
  }
  tail.connect(sfxBus);
  if (wet > 0) {
    const s = ctx.createGain(); s.gain.value = wet;
    tail.connect(s); s.connect(reverb); nodes.push(s);
  }
  voices++;
  return { out, nodes, t: ctx.currentTime + 0.01, pending: 0, done: false };
}
function release(v) {
  if (v.done) return;
  v.done = true; voices--;
  v.nodes.forEach((n) => n.disconnect());
}
// register a source; when it ends, disconnect it + its helper nodes, free the voice after the last one
function track(v, src, extras) {
  v.pending++;
  src.onended = () => {
    src.disconnect(); extras.forEach((n) => n.disconnect());
    if (--v.pending <= 0) release(v);
  };
}
// gain envelope: fast linear attack, exponential decay to silence at t+dur
function env(param, t, g, a, dur) {
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(g, t + a);
  param.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, a + 0.01));
}

// one oscillator with envelope, optional pitch bend (f -> f2) and optional lowpass. Returns the osc.
function tone(v, { type = 'sine', f, f2, at = 0, dur = 0.2, g = 0.2, a = 0.004, detune = 0, lp = 0, bend }) {
  const t = v.t + at, o = ctx.createOscillator(), e = ctx.createGain(), extras = [e];
  o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (bend ?? dur));
  env(e.gain, t, g, a, dur);
  if (lp) {
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp;
    o.connect(fl); fl.connect(e); extras.push(fl);
  } else o.connect(e);
  e.connect(v.out);
  o.start(t); o.stop(t + dur + 0.03);
  track(v, o, extras);
  return o;
}
// filtered noise burst with optional filter sweep (f -> f2)
function noise(v, { at = 0, dur = 0.1, g = 0.2, a = 0.002, type = 'bandpass', f = 2000, f2, q = 1 }) {
  const t = v.t + at, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), e = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(e.gain, t, g, a, dur);
  s.connect(fl); fl.connect(e); e.connect(v.out);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03);
  track(v, s, [fl, e]);
}
// LFO wobble on an AudioParam (vibrato / tremolo)
function vib(v, param, rate, depth, at, dur) {
  const t = v.t + at, l = ctx.createOscillator(), amt = ctx.createGain();
  l.frequency.value = rate; amt.gain.value = depth;
  l.connect(amt); amt.connect(param);
  l.start(t); l.stop(t + dur);
  track(v, l, [amt]);
}
// piano-ish: triangle fundamental + decaying sine partials + tiny hammer click
function piano(v, f, at = 0, dur = 0.9, g = 0.3) {
  [[1, 1, 1], [2, 0.42, 0.6], [3, 0.16, 0.4], [4.01, 0.07, 0.25]].forEach(([m, amp, dk]) =>
    tone(v, { type: m === 1 ? 'triangle' : 'sine', f: f * m, at, dur: dur * dk, g: g * amp, a: 0.003 }));
  noise(v, { at, dur: 0.02, g: g * 0.22, type: 'highpass', f: 2800 });
}
// bell: slightly inharmonic sine partials, long decay
function bell(v, f, at = 0, dur = 1.2, g = 0.2) {
  [[1, 1, 1], [2, 0.5, 0.7], [3.01, 0.28, 0.45], [4.2, 0.18, 0.3], [5.43, 0.1, 0.2]].forEach(([m, amp, dk]) =>
    tone(v, { f: f * m, at, dur: dur * dk, g: g * amp, a: 0.002 }));
}
// short arpeggio of MIDI notes with a per-note maker
const arp = (notes, step, fn) => notes.forEach((m, i) => fn(mtof(m), i * step, i));
const blip = (v, f, f2, dur = 0.1, g = 0.15, type = 'triangle', at = 0) => tone(v, { type, f, f2, dur, g, at });

// ---------------------------------------------------------------- power-up cube family
// light kinds rise, dark kinds fall. [base MIDI, semitone steps, step s, timbre]
const CUBES = {
  squash:    { light: false, base: 67, steps: [7, 3, 0],          dt: 0.07, type: 'square' },
  stretch:   { light: true,  base: 67, steps: [0, 7, 12],         dt: 0.07, type: 'triangle', boing: true },
  golden:    { light: true,  base: 79, steps: [0, 4, 7, 12, 16],  dt: 0.05, type: 'bell' },
  shadow:    { light: true,  base: 69, steps: [0, 3, 7, 10],      dt: 0.08, type: 'sine', wobble: true },
  extraBall: { light: true,  base: 72, steps: [0, 4, 7, 12],      dt: 0.06, type: 'piano' },
  magnet:    { light: true,  base: 67, steps: [0, 5, 10],         dt: 0.08, type: 'triangle', hum: true },
  glue:      { light: true,  base: 67, steps: [0, 4, 9],          dt: 0.07, type: 'triangle', squelch: true },
  shrink:    { light: false, base: 64, steps: [12, 7, 3, 0],      dt: 0.07, type: 'triangle' },
  grow:      { light: true,  base: 67, steps: [0, 4, 7, 11, 12],  dt: 0.05, type: 'triangle' },
  firepower: { light: true,  base: 72, steps: [0, 7, 12, 19],     dt: 0.05, type: 'square' },
  impact:    { light: true,  base: 55, steps: [0, 0, 7, 12],      dt: 0.07, type: 'triangle', thump: true },
};
function cubeCaught(v, o) {
  const kind = o.kind;
  if (kind === 'extraLife') { // bright little jingle
    arp([72, 76, 79, 84, 79, 84, 88], 0.075, (f, at, i) => {
      tone(v, { type: 'square', f, at, dur: 0.16, g: 0.05, lp: 3500 });
      tone(v, { type: 'triangle', f, at, dur: 0.22, g: 0.12 });
      if (i === 6) bell(v, f * 2, at, 1.0, 0.07);
    });
    return;
  }
  if (kind === 'void') { // wobbly descending warble (controls flip)
    const o1 = tone(v, { f: 760, f2: 220, dur: 0.75, g: 0.2, a: 0.01 });
    const o2 = tone(v, { type: 'triangle', f: 380, f2: 110, dur: 0.75, g: 0.1, a: 0.01 });
    vib(v, o1.frequency, 9, 70, 0, 0.8); vib(v, o2.frequency, 9, 35, 0, 0.8);
    return;
  }
  const c = CUBES[kind] || { light: o.light !== false, base: 67, steps: [0, 4, 7], dt: 0.07, type: 'triangle' };
  const light = typeof o.light === 'boolean' ? o.light : c.light;
  let steps = c.steps;
  if (light && steps[0] > steps[steps.length - 1]) steps = [...steps].reverse();
  if (!light && steps[0] < steps[steps.length - 1]) steps = [...steps].reverse();
  const base = light ? c.base : c.base - 5;
  arp(steps.map((s) => base + s), c.dt, (f, at, i) => {
    const last = i === steps.length - 1;
    if (c.type === 'bell') bell(v, f, at, 0.8, 0.09);
    else if (c.type === 'piano') piano(v, f, at, 0.6, 0.18);
    else if (c.type === 'square') tone(v, { type: 'square', f, at, dur: 0.14, g: 0.06, lp: 2500 });
    else {
      const os = tone(v, { type: c.type, f, f2: c.boing && last ? f * 1.5 : undefined, at, dur: last ? 0.35 : 0.15, g: 0.16 });
      if (c.wobble) vib(v, os.frequency, 7, f * 0.03, at, 0.4);
    }
    if (last && light) tone(v, { f: f * 2, at: at + 0.04, dur: 0.4, g: 0.05 }); // sparkle
  });
  const end = c.dt * steps.length;
  if (!light) tone(v, { type: 'triangle', f: mtof(base) / 2, f2: mtof(base) / 3, at: end, dur: 0.3, g: 0.12 });
  if (c.hum) { const h = tone(v, { f: 110, at: 0, dur: 0.5, g: 0.12, a: 0.03 }); vib(v, h.frequency, 12, 6, 0, 0.5); }
  if (c.squelch) noise(v, { at: end, dur: 0.12, g: 0.18, type: 'lowpass', f: 1200, f2: 250, q: 6 });
  if (c.thump) tone(v, { f: 150, f2: 45, dur: 0.18, g: 0.35 });
}

// ---------------------------------------------------------------- RECIPES
// gap = min ms between plays of this event; wet = reverb send; vol = voice gain; prio = may exceed voice cap
const RECIPES = {
  // --- ball
  launch: { wet: 0.15, fn(v) { // upward whoosh-zip
    tone(v, { f: 300, f2: 900, dur: 0.16, g: 0.2 });
    noise(v, { dur: 0.14, g: 0.08, f: 800, f2: 3500, q: 2 });
  } },
  raftBounce: { low: true, gap: 40, wet: 0.08, fn(v, o) { // soft thump + tone; raft ends brighter
    tone(v, { f: 190, f2: 110, dur: 0.12, g: 0.35 });
    if (o.kind === 'end') { tone(v, { type: 'triangle', f: 523.25, dur: 0.18, g: 0.12 }); tone(v, { f: 784, dur: 0.12, g: 0.05 }); }
    else tone(v, { type: 'triangle', f: 392, dur: 0.15, g: 0.1 });
  } },
  titleBoing: { gap: 500, wet: 0.2, fn(v) { // title screen: the logo's ball smacks the bricks — a cartoon boing
    const os = tone(v, { f: 150, f2: 420, bend: 0.06, dur: 0.55, g: 0.22, a: 0.003 });
    vib(v, os.frequency, 9, 36, 0.05, 0.5);
    tone(v, { type: 'triangle', f: 840, f2: 620, dur: 0.12, g: 0.05 });
  } },
  brickShine: { low: true, gap: 90, wet: 0.5, vol: 0.35, fn(v) { // the shine sweeping the bricks: a faint star twinkle
    const n = [88, 91, 93, 96, 98, 100][Math.floor(Math.random() * 6)]; // high C-major pentatonic
    bell(v, mtof(n), 0, 0.6, 0.018);
    bell(v, mtof(n + 12), 0.02, 0.35, 0.008);
  } },
  clockTick: { low: true, gap: 200, vol: 0.5, fn(v, o) { // the multiplier's countdown: a faint tick / tock
    const f = o.light ? 2100 : 1650;
    tone(v, { type: 'triangle', f, f2: f * 0.8, dur: 0.035, g: 0.05, a: 0.001 });
    noise(v, { dur: 0.012, g: 0.02, type: 'bandpass', f: f * 1.5 });
  } },
  voidRising: { prio: true, wet: 0.5, fn(v) { // VOID RISING: a dark swell with a falling whine
    const os = tone(v, { type: 'sawtooth', f: 220, f2: 82, bend: 1.1, dur: 1.3, g: 0.12, a: 0.25, lp: 900 });
    vib(v, os.frequency, 5, 6, 0.2, 1.1);
    tone(v, { f: 55, dur: 1.4, g: 0.25, a: 0.3 });
  } },
  voidCollapse: { prio: true, wet: 0.6, fn(v) { // the black hole eats everything: a long downward suck
    tone(v, { type: 'sawtooth', f: 600, f2: 40, bend: 2.2, dur: 2.4, g: 0.14, a: 0.05, lp: 1400 });
    tone(v, { f: 70, f2: 28, bend: 2.4, dur: 2.6, g: 0.35, a: 0.1 });
    noise(v, { dur: 2.3, g: 0.12, a: 0.2, type: 'lowpass', f: 1600, f2: 120 });
  } },
  voidSpit: { prio: true, wet: 0.45, fn(v) { // spat out: a bright rising pop + sparkle
    tone(v, { f: 90, f2: 520, bend: 0.25, dur: 0.35, g: 0.25, a: 0.005 });
    arp([84, 88, 91, 96], 0.05, (f, at) => bell(v, f, at + 0.15, 0.6, 0.06));
  } },
  bonusSparkle: { gap: 110, wet: 0.5, vol: 0.55, fn(v) { // the bonus brick is lit: a steady twinkle, a little louder than brickShine
    const n = [91, 93, 96, 98, 100, 103][Math.floor(Math.random() * 6)];
    bell(v, mtof(n), 0, 0.5, 0.024);
    bell(v, mtof(n + 7), 0.03, 0.3, 0.01);
  } },
  wallBounce: { low: true, gap: 40, wet: 0.1, vol: 0.7, fn(v) { // thin-metal "bloop": pitch-bent sine with wobble
    const k = rand(0.92, 1.08);
    const os = tone(v, { f: 300 * k, f2: 640 * k, bend: 0.05, dur: 0.11, g: 0.16, a: 0.002 });
    vib(v, os.frequency, 38, 40, 0, 0.12);
    tone(v, { type: 'triangle', f: 1350 * k, f2: 1050 * k, dur: 0.05, g: 0.03 });
  } },
  ballLost: { wet: 0.2, fn(v) { // falling slide
    const os = tone(v, { type: 'triangle', f: 640, f2: 150, dur: 0.45, g: 0.22 });
    vib(v, os.frequency, 10, 15, 0, 0.45);
  } },
  lifeLost: { prio: true, wet: 0.25, fn(v) { // three falling notes + low thump
    arp([76, 72, 69], 0.16, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.3, g: 0.2 }));
    tone(v, { f: 110, f2: 50, at: 0.48, dur: 0.4, g: 0.35 });
  } },
  gameOver: { prio: true, wet: 0.35, fn(v) { // descending line, then minor iv -> I cadence
    arp([76, 75, 74], 0.22, (f, at) => piano(v, f, at, 0.6, 0.2));
    [53, 56, 60, 65].forEach((m) => piano(v, mtof(m), 0.75, 1.4, 0.13));
    [48, 55, 60, 64].forEach((m) => piano(v, mtof(m), 1.5, 2.6, 0.14));
  } },
  lifeLossStep: { gap: 60, fn(v) { blip(v, 440, 320, 0.1, 0.12); } }, // small down blip

  // --- bricks (piano notes by colour, C major)
  brickHit: { low: true, gap: 40, wet: 0.12, fn(v, o) { piano(v, noteOf(o), 0, 0.35, 0.22); } },
  brickBreak: { gap: 25, wet: 0.18, fn(v, o) { // fuller note + octave + fifth sparkle
    const f = noteOf(o);
    piano(v, f, 0, 0.9, 0.3);
    piano(v, f * 2, 0.025, 0.5, 0.09);
    tone(v, { f: f * 3, at: 0.05, dur: 0.35, g: 0.04 });
  } },
  metalHit: { gap: 40, wet: 0.2, vol: 0.5, fn(v) { // half volume (user's request) // inharmonic clang + transient
    const b = rand(400, 450);
    [[1, 0.25, 0.6], [2.76, 0.15, 0.45], [5.4, 0.1, 0.3], [8.93, 0.06, 0.18]].forEach(([m, g, dur]) =>
      tone(v, { f: b * m, dur, g, a: 0.001 }));
    noise(v, { dur: 0.04, g: 0.25, type: 'highpass', f: 4000 });
  } },
  teleportOut: { wet: 0.3, fn(v) { // shimmering sweep up
    const os = tone(v, { f: 400, f2: 2400, dur: 0.28, g: 0.14 });
    vib(v, os.frequency, 25, 60, 0, 0.3);
    tone(v, { type: 'triangle', f: 800, f2: 4000, dur: 0.25, g: 0.04 });
  } },
  teleportIn: { wet: 0.3, fn(v) { // sweep down + pop
    tone(v, { f: 2400, f2: 500, dur: 0.2, g: 0.13 });
    tone(v, { f: 900, f2: 1300, at: 0.19, dur: 0.06, g: 0.16 });
  } },
  warpIn: { wet: 0.35, fn(v) { // deep whoosh into the black hole
    noise(v, { dur: 0.85, g: 0.35, a: 0.05, type: 'lowpass', f: 1400, f2: 120, q: 3 });
    tone(v, { f: 130, f2: 35, dur: 0.85, g: 0.35, a: 0.03 });
  } },
  goldenHit: { low: true, gap: 40, wet: 0.3, fn(v) { bell(v, mtof(84), 0, 1.2, 0.16); bell(v, mtof(91), 0.03, 0.8, 0.05); } },
  goldenFirework: { prio: true, wet: 0.35, fn(v) { // boom + crackles
    noise(v, { dur: 0.25, g: 0.4, type: 'lowpass', f: 1600, f2: 200 });
    tone(v, { f: 160, f2: 50, dur: 0.3, g: 0.35 });
    for (let i = 0; i < 12; i++) noise(v, { at: rand(0.12, 0.7), dur: 0.015, g: rand(0.08, 0.2), type: 'highpass', f: rand(3000, 7000) });
  } },
  shadowPhase: { gap: 80, wet: 0.4, fn(v) { // ghostly whoosh
    noise(v, { dur: 0.45, g: 0.15, a: 0.08, f: 300, f2: 1500, q: 5 });
    const os = tone(v, { f: 220, f2: 330, dur: 0.45, g: 0.06, a: 0.08 });
    vib(v, os.frequency, 6, 12, 0, 0.45);
  } },

  // --- bonus
  bonusBrickLit: { wet: 0.35, fn(v) { arp([84, 88, 91], 0.05, (f, at) => bell(v, f, at, 0.5, 0.06)); } },
  bonusBrickCollected: { prio: true, wet: 0.3, fn(v) { // big happy chime
    arp([72, 76, 79, 84, 88], 0.06, (f, at) => piano(v, f, at, 0.8, 0.18));
    bell(v, mtof(96), 0.3, 1.4, 0.08);
  } },
  bonusBrickExpired: { wet: 0.15, fn(v) { blip(v, 300, 190, 0.22, 0.16); } },
  bonusQueued: { gap: 60, wet: 0.3, fn(v) { bell(v, mtof(88), 0, 0.5, 0.06); bell(v, mtof(91), 0.06, 0.6, 0.06); } },
  reelTick: { low: true, gap: 50, vol: 0.5, fn(v) { tone(v, { f: rand(1900, 2100), dur: 0.02, g: 0.06, a: 0.001 }); } },
  timeBonusAwarded: { prio: true, wet: 0.3, fn(v) {
    arp([79, 84, 88, 91], 0.07, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.3, g: 0.14 }));
    bell(v, mtof(96), 0.28, 0.9, 0.06);
  } },

  // --- power-ups
  cubeDrop: { low: true, gap: 60, vol: 0.7, fn(v) { blip(v, 900, 700, 0.05, 0.08, 'sine'); } },
  cubeCaught: { gap: 30, wet: 0.25, prio: true, fn: cubeCaught },
  glueStick: { gap: 50, wet: 0.08, fn(v) { // squelch
    noise(v, { dur: 0.15, g: 0.25, type: 'lowpass', f: 900, f2: 250, q: 7 });
    tone(v, { f: 210, f2: 90, dur: 0.12, g: 0.18 });
  } },
  glueLaunch: { wet: 0.1, fn(v) { // pop
    tone(v, { f: 300, f2: 900, dur: 0.07, g: 0.22, a: 0.002 });
    noise(v, { dur: 0.03, g: 0.12, f: 2500, q: 1.5 });
  } },
  powerTimerWarning: { gap: 120, fn(v) { tone(v, { type: 'square', f: 1250, dur: 0.045, g: 0.05, lp: 4000 }); } },
  powerExpired: { gap: 60, wet: 0.15, fn(v) { blip(v, 660, 330, 0.22, 0.15); } },
  powerRefreshed: { gap: 60, wet: 0.2, fn(v) { blip(v, 440, 880, 0.15, 0.15); tone(v, { f: 1760, at: 0.1, dur: 0.25, g: 0.04 }); } },
  magnetPulse: { low: true, gap: 150, vol: 0.7, fn(v) { // low hum pulse
    const os = tone(v, { f: 110, dur: 0.35, g: 0.12, a: 0.06 });
    tone(v, { type: 'triangle', f: 220, dur: 0.3, g: 0.03, a: 0.06 });
    vib(v, os.frequency, 14, 4, 0, 0.35);
  } },
  safetyOn: { wet: 0.4, fn(v) { // shimmer up
    arp([84, 88, 91, 96, 100], 0.035, (f, at) => tone(v, { f, at, dur: 0.5, g: 0.05, detune: rand(-8, 8) }));
    noise(v, { dur: 0.5, g: 0.05, a: 0.2, type: 'highpass', f: 6000 });
  } },
  safetyGone: { wet: 0.3, fn(v) {
    blip(v, 880, 440, 0.25, 0.12);
    arp([96, 91, 88], 0.04, (f, at) => tone(v, { f, at, dur: 0.25, g: 0.04 }));
  } },
  voidEnd: { wet: 0.25, fn(v) { // un-warble upward, settling
    const os = tone(v, { f: 230, f2: 720, dur: 0.6, g: 0.18, a: 0.01 });
    vib(v, os.frequency, 7, 40, 0, 0.35);
    tone(v, { f: 1440, at: 0.5, dur: 0.3, g: 0.05 });
  } },

  // --- hardcore
  catchPhaseStart: { prio: true, wet: 0.15, fn(v) { // two-tone alert, twice
    [0, 0.26].forEach((at) => {
      tone(v, { type: 'square', f: 880, at, dur: 0.12, g: 0.07, lp: 3000 });
      tone(v, { type: 'square', f: 660, at: at + 0.13, dur: 0.12, g: 0.07, lp: 3000 });
    });
  } },
  ballCaught: { gap: 40, wet: 0.1, fn(v) { tone(v, { f: 500, f2: 820, dur: 0.07, g: 0.2, a: 0.002 }); } },

  // --- level / score
  levelClear: { prio: true, wet: 0.3, fn(v) { // fanfare arpeggio + held chord
    arp([72, 76, 79], 0.1, (f, at) => { piano(v, f, at, 0.5, 0.2); tone(v, { type: 'triangle', f, at, dur: 0.25, g: 0.07 }); });
    [72, 76, 79, 84].forEach((m) => { piano(v, mtof(m), 0.32, 1.6, 0.14); tone(v, { type: 'triangle', f: mtof(m), at: 0.32, dur: 1.0, g: 0.04 }); });
    bell(v, mtof(96), 0.35, 1.2, 0.05);
  } },
  perfect: { prio: true, wet: 0.45, fn(v) { // fast sparkle run
    arp([84, 86, 88, 91, 93, 96, 100], 0.04, (f, at) => bell(v, f, at, 0.7, 0.05));
    noise(v, { at: 0.1, dur: 0.6, g: 0.04, a: 0.2, type: 'highpass', f: 7000 });
  } },
  newLevelStart: { wet: 0.3, fn(v) { // rising whoosh
    noise(v, { dur: 0.6, g: 0.12, a: 0.3, f: 300, f2: 3000, q: 1.5 });
    tone(v, { type: 'triangle', f: 200, f2: 600, dur: 0.6, g: 0.1, a: 0.3 });
  } },
  newHighScore: { prio: true, wet: 0.35, fn(v) { // triumphant fanfare
    arp([67, 72, 76], 0.11, (f, at) => { tone(v, { type: 'square', f, at, dur: 0.2, g: 0.05, lp: 3000 }); piano(v, f, at, 0.4, 0.15); });
    [72, 76, 79, 84].forEach((m) => {
      tone(v, { type: 'square', f: mtof(m), at: 0.36, dur: 1.2, g: 0.03, lp: 2500, a: 0.02 });
      piano(v, mtof(m), 0.36, 1.6, 0.13);
    });
    bell(v, mtof(88), 0.5, 1.4, 0.08);
  } },
  multiplierUp: { gap: 60, wet: 0.2, fn(v, o) { // rising blip, higher per multiplier
    const f = mtof(72 + Math.min(lvl(o), 12) * 2);
    blip(v, f, f * 1.5, 0.12, 0.14);
    tone(v, { f: f * 2, at: 0.07, dur: 0.2, g: 0.05 });
  } },
  comboCount: { low: true, gap: 30, wet: 0.1, fn(v, o) { // pitch climbs C major with combo
    const scale = [0, 2, 4, 5, 7, 9, 11], n = Math.min(lvl(o), 21) - 1;
    const f = mtof(72 + 12 * Math.floor(n / 7) + scale[n % 7]);
    tone(v, { type: 'triangle', f, dur: 0.09, g: 0.12 });
    tone(v, { f: f * 2, dur: 0.06, g: 0.03 });
  } },
  comboBreak: { gap: 100, wet: 0.15, fn(v) { blip(v, 620, 190, 0.3, 0.14); } },

  // --- UI
  pause: { wet: 0.15, fn(v) { arp([76, 72], 0.08, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.18, g: 0.13 })); } },
  resume: { wet: 0.15, fn(v) { arp([72, 76], 0.08, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.18, g: 0.13 })); } },
  optionsOpen: { fn(v) { blip(v, 600, 950, 0.08, 0.12); } },
  optionsClose: { fn(v) { blip(v, 950, 600, 0.08, 0.12); } },
  quitConfirm: { wet: 0.15, fn(v) { arp([72, 67], 0.1, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.22, g: 0.14 })); } },
  menuMove: { gap: 30, vol: 0.7, fn(v) { tone(v, { f: 1400, dur: 0.03, g: 0.08, a: 0.001 }); } },
  menuConfirm: { wet: 0.2, fn(v) {
    arp([76, 83], 0.06, (f, at) => tone(v, { type: 'triangle', f, at, dur: 0.25, g: 0.13 }));
    bell(v, mtof(88), 0.08, 0.6, 0.05);
  } },

  // --- weapons
  weaponFire: { gap: 35, wet: 0.12, fn(v, o) {
    const L = lvl(o, 6);
    if (o.light !== false) { // Firepower: laser zap, richer per level
      const f = 1400 + L * 160;
      tone(v, { type: 'square', f, f2: 220, dur: 0.09 + L * 0.015, g: 0.06, lp: 5000 });
      tone(v, { type: 'sawtooth', f: f * 1.01, f2: 180, dur: 0.1 + L * 0.015, g: 0.035, lp: 4000 });
      if (L >= 3) tone(v, { f: f * 2, f2: 600, dur: 0.06, g: 0.04 });
      if (L >= 5) tone(v, { type: 'triangle', f: 160, f2: 60, dur: 0.15, g: 0.15 });
    } else { // Impact: punchy thump + noise burst
      tone(v, { f: 150 + L * 6, f2: 42, dur: 0.16 + L * 0.02, g: 0.45, a: 0.002 });
      noise(v, { dur: 0.08 + L * 0.015, g: 0.2 + L * 0.03, type: 'lowpass', f: 1800 + L * 300, f2: 300 });
      if (L >= 4) noise(v, { dur: 0.03, g: 0.12, type: 'highpass', f: 3000 });
    }
  } },
  beamTick: { low: true, gap: 90, vol: 0.6, fn(v, o) { // quiet buzz for continuous beams
    const f = o.light === false ? 110 : 220;
    tone(v, { type: 'sawtooth', f, dur: 0.09, g: 0.05, a: 0.01, lp: 1200 });
    tone(v, { type: 'sawtooth', f: f * 1.02, dur: 0.09, g: 0.04, a: 0.01, lp: 1200 });
  } },
};

export const EVENTS = Object.keys(RECIPES);

// ---------------------------------------------------------------- music
// Pad progressions (MIDI). Bright for title/play, darker for game over.
const PROG = [
  { notes: [55, 59, 60, 64], bass: 36 },  // Cmaj7
  { notes: [57, 60, 64, 71], bass: 33 },  // Am9
  { notes: [53, 57, 60, 64], bass: 41 },  // Fmaj7
  { notes: [55, 60, 62, 64], bass: 43 },  // G6sus
];
const PROG_DARK = [
  { notes: [57, 60, 64, 71], bass: 33 },  // Am9
  { notes: [53, 57, 60, 64], bass: 41 },  // Fmaj7
  { notes: [50, 53, 57, 64], bass: 38 },  // Dm9
  { notes: [52, 55, 59, 62], bass: 40 },  // Em7
];
const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
const MOODS = {
  title:    { level: 1.0,  cutoff: 6000, chordDur: 10, bell: [1.5, 4],   pulse: false, dark: false, wind: 0.035 },
  play:     { level: 1.0,  cutoff: 9000, chordDur: 8,  bell: [0.9, 2.6], pulse: true,  dark: false, wind: 0.03 },
  pause:    { level: 0.5,  cutoff: 650 },
  gameover: { level: 0.75, cutoff: 2600, chordDur: 12, bell: [3, 7],     pulse: false, dark: true,  wind: 0.05 },
};
const music = { timer: null, stopT: null, nextChord: 0, idx: 0, nextBell: 0, nextPulse: 0, chords: [], live: new Set(), wind: null };

function applyMood(instant) {
  if (!ctx) return;
  const m = MOODS[mood], now = ctx.currentTime;
  if (instant) { moodGain.gain.value = m.level; moodFilter.frequency.value = m.cutoff; return; }
  moodGain.gain.setTargetAtTime(m.level, now, 0.5);
  moodFilter.frequency.setTargetAtTime(m.cutoff, now, 0.6);
  if (music.wind) music.wind.g.gain.setTargetAtTime(MOODS[structMood].wind, now, 1);
}
// a music oscillator with an attack/hold/release envelope (no voice cap; tracked for stopMusic)
function mOsc(dest, type, f, t, a, hold, rel, g, detune = 0) {
  const o = ctx.createOscillator(), e = ctx.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(g, t + a);
  e.gain.setValueAtTime(g, t + a + hold);
  e.gain.linearRampToValueAtTime(0, t + a + hold + rel);
  o.connect(e); e.connect(dest);
  o.start(t); o.stop(t + a + hold + rel + 0.05);
  music.live.add(o);
  o.onended = () => { music.live.delete(o); o.disconnect(); e.disconnect(); };
}
// pad chord: detuned saw pair + triangle per note through the swept lowpass, plus a soft sub
function playChord(ch, t, dur) {
  ch.notes.forEach((m) => {
    const f = mtof(m);
    mOsc(padFilter, 'sawtooth', f, t, 2.5, dur - 2.5, 3, 0.03, -8);
    mOsc(padFilter, 'sawtooth', f, t, 2.5, dur - 2.5, 3, 0.03, 8);
    mOsc(padFilter, 'triangle', f / 2, t, 2.5, dur - 2.5, 3, 0.04);
  });
  mOsc(musicIn, 'sine', mtof(ch.bass), t, 3, dur - 3, 3, 0.16);
}
// sparse pentatonic bell, randomly panned (long reverb comes from the music send)
function musicBell(t) {
  const f = mtof(pick(PENTA)), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  const dest = p || musicIn;
  if (p) { p.pan.value = rand(-0.7, 0.7); p.connect(musicIn); }
  mOsc(dest, 'sine', f, t, 0.005, 0, 2.6, 0.07);
  mOsc(dest, 'sine', f * 2.003, t, 0.005, 0, 1.2, 0.02);
  if (p) setTimeout(() => p.disconnect(), (t - ctx.currentTime + 3.5) * 1000);
}
function chordAt(t) {
  let c = music.chords[0]?.ch || PROG[0];
  for (const e of music.chords) if (e.t <= t) c = e.ch;
  return c;
}
function startWind() {
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  const l = ctx.createOscillator(), la = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  fl.type = 'bandpass'; fl.frequency.value = 600; fl.Q.value = 1.8;
  l.frequency.value = 0.07; la.gain.value = 350; l.connect(la); la.connect(fl.frequency);
  g.gain.value = 0; g.gain.setTargetAtTime(MOODS[structMood].wind, ctx.currentTime, 2);
  s.connect(fl); fl.connect(g); g.connect(musicIn);
  s.start(); l.start();
  music.wind = { s, l, g, nodes: [s, fl, g, l, la] };
}
// lookahead scheduler: runs every 200 ms, schedules everything due in the next 1.2 s
function musicTick() {
  if (!ctx) return;
  const now = ctx.currentTime, ahead = now + 1.2, M = MOODS[structMood];
  if (music.nextChord < now) music.nextChord = now + 0.1;
  while (music.nextChord < ahead) {
    const prog = M.dark ? PROG_DARK : PROG, ch = prog[music.idx++ % prog.length];
    playChord(ch, music.nextChord, M.chordDur);
    music.chords.push({ t: music.nextChord, ch });
    if (music.chords.length > 3) music.chords.shift();
    music.nextChord += M.chordDur;
  }
  if (music.nextBell < now) music.nextBell = now + rand(...M.bell);
  while (music.nextBell < ahead) { musicBell(music.nextBell); music.nextBell += rand(...M.bell); }
  if (music.nextPulse < now) music.nextPulse = now + 0.1;
  while (music.nextPulse < ahead) { // play mood: soft plucked chord tones on a slow eighth pulse
    if (M.pulse && Math.random() < 0.45) {
      const f = mtof(pick(chordAt(music.nextPulse).notes) + 12);
      mOsc(musicIn, 'triangle', f, music.nextPulse, 0.005, 0.02, 0.45, 0.035);
    }
    music.nextPulse += 0.5;
  }
}
function startMusic() {
  if (music.timer) return;
  const now = ctx.currentTime;
  music.nextChord = now + 0.05; music.nextBell = now + 2; music.nextPulse = now + 1;
  startWind();
  musicTick();
  music.timer = setInterval(musicTick, 200);
}
function stopMusic() {
  clearInterval(music.timer); music.timer = null;
  music.live.forEach((o) => { try { o.stop(); } catch (e) { /* already stopped */ } });
  music.live.clear(); music.chords = [];
  if (music.wind) {
    try { music.wind.s.stop(); music.wind.l.stop(); } catch (e) { /* ignore */ }
    music.wind.nodes.forEach((n) => n.disconnect());
    music.wind = null;
  }
}
function applyMusic() {
  if (!ctx) return;
  const now = ctx.currentTime, gp = fadeGain.gain;
  gp.cancelScheduledValues(now);
  gp.setValueAtTime(gp.value, now);
  gp.linearRampToValueAtTime(musicOn ? MUSIC_VOL : 0, now + 1.5);
  clearTimeout(music.stopT);
  if (musicOn) startMusic();
  else music.stopT = setTimeout(stopMusic, 1700);
}

// ---------------------------------------------------------------- loops
// Sustained sounds whose loudness the game sets every frame (0 = silent): beams while on screen.
const LOOPS = {
  // F6: a faint laser hum: two detuned square waves through a lowpass, with a fast shimmer.
  laser: { vol: 0.035, build(out) {
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1800; fl.Q.value = 3;
    const srcs = [880, 886.5].map((f) => { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(fl); return o; });
    const lfo = ctx.createOscillator(), la = ctx.createGain(); lfo.frequency.value = 9; la.gain.value = 500;
    lfo.connect(la); la.connect(fl.frequency);
    fl.connect(out);
    return { srcs: [...srcs, lfo], nodes: [fl, la] };
  } },
  // The Black Hole: a low rumble (filtered noise + a sub), louder as it closes in.
  rumble: { vol: 0.16, build(out) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; lp.Q.value = 1.2;
    const sub = ctx.createOscillator(); sub.frequency.value = 38;
    const sg = ctx.createGain(); sg.gain.value = 0.6;
    const lfo = ctx.createOscillator(), la = ctx.createGain(); lfo.frequency.value = 0.4; la.gain.value = 60;
    lfo.connect(la); la.connect(lp.frequency);
    n.connect(lp); lp.connect(out); sub.connect(sg); sg.connect(out);
    return { srcs: [n, sub, lfo], nodes: [lp, sg, la] };
  } },
  // I3–I6: faint electricity: crackling band-passed noise (randomly gated) over a low mains buzz.
  electric: { vol: 0.045, build(out) {
    const n = ctx.createBufferSource(); n.buffer = noiseBuf; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.9;
    const gate = ctx.createGain(); gate.gain.value = 0;
    n.connect(bp); bp.connect(gate); gate.connect(out);
    const buzz = ctx.createOscillator(); buzz.type = 'sawtooth'; buzz.frequency.value = 120;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const bg = ctx.createGain(); bg.gain.value = 0.35;
    buzz.connect(lp); lp.connect(bg); bg.connect(out);
    // crackle: re-randomize the gate ~30 times a second (cheap: one timer for the loop's life)
    const timer = setInterval(() => {
      const t = ctx.currentTime;
      gate.gain.setTargetAtTime(Math.random() < 0.55 ? rand(0.4, 1) : 0.02, t, 0.006);
      bp.frequency.setTargetAtTime(rand(2200, 5200), t, 0.01);
    }, 33);
    return { srcs: [n, buzz], nodes: [bp, gate, lp, bg], stop() { clearInterval(timer); } };
  } },
};
const loops = Object.create(null);
function setLoop(name, level) {
  const L = LOOPS[name];
  if (!L || !ctx) return;
  const want = soundOn ? clamp(level, 0, 2) : 0;
  let lp = loops[name];
  if (!lp) {
    if (want <= 0) return;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(sfxBus);
    const built = L.build(out);
    built.srcs.forEach((s) => s.start());
    lp = loops[name] = { out, built, stopT: null };
  }
  const t = ctx.currentTime;
  lp.out.gain.setTargetAtTime(want * L.vol, t, 0.08);
  clearTimeout(lp.stopT);
  if (want <= 0) {
    // silent for a moment: take it down (rebuilt on demand)
    lp.stopT = setTimeout(() => {
      if (loops[name] !== lp) return;
      lp.built.stop?.();
      lp.built.srcs.forEach((s) => { try { s.stop(); } catch (e) { /* stopped */ } s.disconnect(); });
      lp.built.nodes.forEach((n) => n.disconnect());
      lp.out.disconnect();
      delete loops[name];
    }, 600);
  }
}

// ---------------------------------------------------------------- public API
export const audio = {
  unlock() {
    try {
      const fresh = !ctx;
      if (!init()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (fresh && musicOn) applyMusic();
    } catch (e) { /* no audio */ }
  },
  // Leaving the app: everything stops (sleep(true)) and picks up again on return (sleep(false)).
  sleep(on) {
    try { if (ctx && ctx.state !== 'closed') (on ? ctx.suspend() : ctx.resume()).catch(() => {}); } catch (e) { /* no audio */ }
  },
  setSound(on) { soundOn = !!on; if (!soundOn) for (const k in loops) setLoop(k, 0); },
  setLoop(name, level) { try { setLoop(name, level); } catch (e) { /* no audio */ } }, // sustained sound, 0 = off
  setMusic(on) {
    musicOn = !!on;
    try { applyMusic(); } catch (e) { /* no audio */ }
  },
  setMusicMood(m) {
    if (!MOODS[m] || m === mood) return;
    mood = m;
    if (m !== 'pause') structMood = m;
    try { applyMood(false); } catch (e) { /* no audio */ }
  },
  play(name, opts = {}) {
    if (!soundOn || !ctx || ctx.state === 'closed') return;
    const r = RECIPES[name];
    if (!r) return;
    const o = opts || {};
    const nowMs = performance.now();
    if (nowMs - (lastPlayed[name] || -1e9) < (r.gap ?? 20)) return;
    if (voices >= (r.prio ? MAX_VOICES + 8 : MAX_VOICES)) return;
    if (r.low && voices >= BUSY_VOICES) return; // busy: skip the small stuff
    lastPlayed[name] = nowMs;
    let v = null;
    try {
      v = makeVoice(o, r.wet ?? 0.1, (r.vol ?? 1) * (typeof o.vol === 'number' ? o.vol : 1)); // opts.vol scales one call
      r.fn(v, o);
      if (v.pending === 0) release(v);
    } catch (e) {
      if (v) release(v);
    }
  },
};
