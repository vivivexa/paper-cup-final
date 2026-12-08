// Procedural paper-match audio: a referee whistle, soft ball thumps,
// paper-rustle crowd noise that swells with the wind, and a little
// three-note goal chime. All WebAudio, no files, created lazily on the
// first user gesture so browsers never block it.

let context = null;
let crowdGain = null;
let muted = false;

function ensureContext() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }
  try {
    context = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    context = null;
    return null;
  }
  // Looping filtered noise = the paper crowd. Gain follows the wind.
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.82 + white * 0.18;      // soften into a rustle
    data[i] = last * 1.6;
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  crowdGain = context.createGain();
  crowdGain.gain.value = 0.012;
  source.connect(filter).connect(crowdGain).connect(context.destination);
  source.start();
  return context;
}

export function setMuted(value) {
  muted = value;
  if (crowdGain && context) crowdGain.gain.setTargetAtTime(muted ? 0 : 0.02, context.currentTime, 0.1);
}

export function isMuted() {
  return muted;
}

/** Crowd rustle swells as a gust peaks; quiet in the calm. */
export function setCrowdLevel(windStrength) {
  if (!context || !crowdGain || muted) return;
  const level = 0.010 + windStrength * 0.05;
  crowdGain.gain.setTargetAtTime(level, context.currentTime, 0.25);
}

export function playWhistle(long = false) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = 2350;
  const tremolo = ctx.createOscillator();
  tremolo.frequency.value = 38;
  const tremoloGain = ctx.createGain();
  tremoloGain.gain.value = 260;
  tremolo.connect(tremoloGain).connect(osc.frequency);
  const gain = ctx.createGain();
  const duration = long ? 0.85 : 0.28;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.05, now + 0.03);
  gain.gain.setValueAtTime(0.05, now + duration - 0.06);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  tremolo.start(now);
  osc.stop(now + duration);
  tremolo.stop(now + duration);
}

export function playKick(power = 0.5) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150 + power * 60, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.16 + power * 0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
}

export function playTackle() {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const length = Math.floor(ctx.sampleRate * 0.09);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  const gain = ctx.createGain();
  gain.gain.value = 0.22;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(now);
}

export function playGoal() {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  if (crowdGain) {
    crowdGain.gain.cancelScheduledValues(now);
    crowdGain.gain.setValueAtTime(0.16, now);
    crowdGain.gain.exponentialRampToValueAtTime(0.03, now + 1.8);
  }
  [523, 659, 784].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    const start = now + i * 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.09, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.55);
  });
}

export function playPost() {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 1180;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.42);
}
