// EMBER TRAIL — audio.js
// Semua suara disintesis dengan WebAudio — tanpa satu pun file audio. Konteks
// dibuat malas (lazy) pada gestur pertama pemain, sesuai aturan autoplay browser.

let ctx = null;
let master = null;
let muted = false;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  ensure();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.22;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gainValue, slideTo) {
  const c = ensure();
  if (!c || !master || muted) return;
  try {
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Suara tidak pernah boleh mematikan game.
  }
}

function noiseBurst(dur, gainValue, filterFreq) {
  const c = ensure();
  if (!c || !master || muted) return;
  try {
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Suara tidak pernah boleh mematikan game.
  }
}

// Satu wisp terbakar di jejak: desis api pendek, nadanya naik bersama combo.
export function sfxBurn(combo) {
  const lift = Math.min(combo, 12) * 24;
  noiseBurst(0.16, 0.5, 2600);
  tone(620 + lift, 0.14, 'square', 0.16, 940 + lift);
}

// Orb dimakan: lonceng dua nada.
export function sfxOrb(gold) {
  tone(gold ? 880 : 660, 0.1, 'sine', 0.3);
  setTimeout(() => tone(gold ? 1318 : 990, 0.14, 'sine', 0.28), 55);
}

// Graze: ketukan tipis — hadiah untuk keberanian, bukan suara keras.
export function sfxGraze() {
  tone(1560, 0.05, 'triangle', 0.14);
}

// Wave baru: arpeggio naik tiga nada.
export function sfxWave() {
  [392, 523, 659].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'triangle', 0.22), i * 70));
}

// Kematian: dentum rendah + turun.
export function sfxDeath() {
  noiseBurst(0.4, 0.6, 900);
  tone(220, 0.5, 'sawtooth', 0.3, 55);
}

// Game over: tiga nada turun, pelan.
export function sfxGameOver() {
  [392, 311, 233].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.22), i * 160));
}

// Wave bersih: dua nada cerah naik.
export function sfxClear() {
  tone(523, 0.12, 'triangle', 0.22);
  setTimeout(() => tone(784, 0.2, 'triangle', 0.22), 90);
}

// Herald muncul: peringatan dua nada rendah.
export function sfxHerald() {
  tone(110, 0.3, 'sawtooth', 0.3, 82);
  setTimeout(() => tone(165, 0.3, 'sawtooth', 0.26, 110), 180);
}
