// Starfall Survey — synthesized WebAudio SFX. No audio files, no network.
// The AudioContext is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, seconds, type = 'sine', gain = 0.11, when = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t = ac.currentTime + when;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(amp);
  amp.connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export function playClick() {
  tone(660, 0.07, 'triangle', 0.08);
}

export function playScanStart() {
  tone(520, 0.12, 'sine', 0.1);
  tone(780, 0.14, 'sine', 0.08, 0.09);
}

export function playSurveyDone() {
  [523, 659, 784, 1047].forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.1, i * 0.085));
}

export function playSignalLock() {
  [392, 494, 587, 880, 1175].forEach((freq, i) => tone(freq, 0.28, 'sine', 0.095, i * 0.095));
}

export function playDock() {
  tone(220, 0.15, 'sine', 0.1);
  tone(330, 0.2, 'sine', 0.09, 0.1);
}

export function playRefuelFull() {
  tone(440, 0.12, 'triangle', 0.09);
  tone(660, 0.18, 'triangle', 0.09, 0.1);
}

export function playWin() {
  [523, 659, 784, 1047, 1319].forEach((freq, i) => tone(freq, 0.3, 'triangle', 0.11, i * 0.12));
}

export function playFail() {
  tone(196, 0.5, 'sawtooth', 0.06);
  tone(147, 0.7, 'sawtooth', 0.06, 0.25);
}

/** A soft thrust wash while the engine burns; called sparingly by main.js. */
export function playThrustTick() {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.08), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * 0.045;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  src.connect(filter);
  filter.connect(ac.destination);
  src.start();
}
