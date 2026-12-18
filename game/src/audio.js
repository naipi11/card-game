// audio.js — WebAudio synthesis only: paper-and-brass card sounds, broadsides,
// a little harbour bell for victory. No audio files, nothing fetched.
let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noise(dur, gain = 0.1, when = 0, lowpass = 1200) {
  const ac = ensure();
  if (!ac || muted) return;
  const t = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
  draw() { noise(0.09, 0.05, 0, 3200); },
  play() { noise(0.12, 0.09, 0, 1800); tone(392, 0.14, 'triangle', 0.08, 0.02); tone(587, 0.18, 'triangle', 0.07, 0.07); },
  summon() { tone(196, 0.3, 'triangle', 0.11, 0, 294); noise(0.2, 0.06, 0, 700); },
  attack() { noise(0.28, 0.16, 0, 500); tone(98, 0.32, 'sawtooth', 0.07, 0, 55); },
  hurt() { tone(220, 0.16, 'square', 0.05, 0, 147); },
  shield() { tone(880, 0.2, 'sine', 0.08); tone(1318, 0.24, 'sine', 0.05, 0.05); },
  heal() { tone(523, 0.22, 'sine', 0.08); tone(659, 0.26, 'sine', 0.08, 0.09); tone(784, 0.3, 'sine', 0.07, 0.18); },
  sink() { noise(0.5, 0.12, 0, 420); tone(147, 0.5, 'sine', 0.09, 0, 65); },
  turn() { tone(659, 0.12, 'triangle', 0.07); tone(880, 0.16, 'triangle', 0.06, 0.08); },
  error() { tone(160, 0.14, 'square', 0.05); },
  victory() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, i * 0.13));
    noise(0.7, 0.03, 0.2, 5000);
  },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, i * 0.18)); },
  bell() { tone(1568, 0.7, 'sine', 0.07); tone(2093, 0.5, 'sine', 0.04, 0.02); },
};
