/**
 * Mini moteur sonore Web Audio API pour « Le Potager Collectif & la Maison Zinzine ».
 * 100 % autonome (zéro fichier MP3 externe), doux et ludique pour les enfants.
 */

let sharedCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(ctx, { freq = 440, endFreq = null, type = 'sine', start = 0, duration = 0.16, gain = 0.14 }) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoiseBurst(ctx, { start = 0, duration = 0.25, gain = 0.1, filterFreq = 900, endFilterFreq = 2400 }) {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const now = ctx.currentTime + start;
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.frequency.exponentialRampToValueAtTime(endFilterFreq, now + duration);
  filter.Q.value = 1.4;

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(gain, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

const PENTATONIC = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
let noteCursor = 0;

export function playGardenSound(soundId, muted = false) {
  if (muted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (soundId) {
      case 'boing':
        playTone(ctx, { freq: 180, endFreq: 560, type: 'sine', duration: 0.22, gain: 0.16 });
        playTone(ctx, { freq: 520, endFreq: 280, type: 'triangle', start: 0.14, duration: 0.18, gain: 0.11 });
        break;

      case 'launch':
        // Petit décompte + pfiouuu fusée + boing à l'atterrissage
        playTone(ctx, { freq: 523, type: 'triangle', start: 0, duration: 0.07, gain: 0.1 });
        playTone(ctx, { freq: 659, type: 'triangle', start: 0.1, duration: 0.07, gain: 0.1 });
        playNoiseBurst(ctx, { start: 0.18, duration: 0.48, gain: 0.14, filterFreq: 500, endFilterFreq: 3200 });
        playTone(ctx, { freq: 240, endFreq: 960, type: 'sawtooth', start: 0.18, duration: 0.42, gain: 0.06 });
        playTone(ctx, { freq: 220, endFreq: 480, type: 'sine', start: 0.72, duration: 0.18, gain: 0.14 });
        break;

      case 'splatch':
        playTone(ctx, { freq: 260, endFreq: 85, type: 'sine', duration: 0.14, gain: 0.18 });
        playNoiseBurst(ctx, { start: 0.02, duration: 0.14, gain: 0.12, filterFreq: 1200, endFilterFreq: 320 });
        playTone(ctx, { freq: 380, endFreq: 520, type: 'sine', start: 0.12, duration: 0.08, gain: 0.08 });
        break;

      case 'couic':
        playTone(ctx, { freq: 680, endFreq: 1080, type: 'triangle', start: 0, duration: 0.11, gain: 0.15 });
        playTone(ctx, { freq: 740, endFreq: 1180, type: 'triangle', start: 0.14, duration: 0.12, gain: 0.14 });
        break;

      case 'croa':
        playTone(ctx, { freq: 145, endFreq: 215, type: 'sawtooth', start: 0, duration: 0.14, gain: 0.09 });
        playTone(ctx, { freq: 155, endFreq: 240, type: 'sawtooth', start: 0.16, duration: 0.12, gain: 0.08 });
        playTone(ctx, { freq: 240, endFreq: 620, type: 'sine', start: 0.28, duration: 0.18, gain: 0.13 });
        break;

      case 'footsteps':
        [0, 0.1, 0.2, 0.3].forEach((t, i) => {
          playTone(ctx, { freq: i % 2 === 0 ? 340 : 410, endFreq: 220, type: 'triangle', start: t, duration: 0.07, gain: 0.13 });
        });
        break;

      case 'xylophone':
      case 'trumpet': {
        const base = PENTATONIC[noteCursor % PENTATONIC.length];
        noteCursor += 1;
        playTone(ctx, { freq: base, type: 'triangle', start: 0, duration: 0.2, gain: 0.15 });
        playTone(ctx, { freq: base * 1.25, type: 'sine', start: 0.09, duration: 0.22, gain: 0.12 });
        playTone(ctx, { freq: base * 1.5, type: 'triangle', start: 0.18, duration: 0.26, gain: 0.1 });
        break;
      }

      case 'umbrella':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          playTone(ctx, { freq: f, type: 'sine', start: idx * 0.065, duration: 0.18, gain: 0.11 });
        });
        break;

      case 'samba':
        [440, 523.25, 659.25, 587.33, 783.99].forEach((f, idx) => {
          playTone(ctx, { freq: f, type: 'triangle', start: idx * 0.085, duration: 0.11, gain: 0.13 });
        });
        break;

      case 'disco':
        [392, 493.88, 587.33, 783.99, 659.25, 783.99].forEach((f, idx) => {
          playTone(ctx, { freq: f, type: 'square', start: idx * 0.09, duration: 0.09, gain: 0.06 });
        });
        break;

      case 'wheee':
        playTone(ctx, { freq: 920, endFreq: 310, type: 'sine', start: 0, duration: 0.65, gain: 0.14 });
        playTone(ctx, { freq: 340, endFreq: 680, type: 'triangle', start: 0.68, duration: 0.18, gain: 0.13 });
        break;

      case 'alert':
        [0, 0.14, 0.28].forEach((t, i) => {
          playTone(ctx, { freq: i === 2 ? 1046.5 : 880, type: 'sine', start: t, duration: 0.16, gain: 0.13 });
        });
        break;

      case 'pouet':
        playTone(ctx, { freq: 330, endFreq: 392, type: 'sawtooth', start: 0, duration: 0.13, gain: 0.08 });
        playTone(ctx, { freq: 392, endFreq: 310, type: 'sawtooth', start: 0.14, duration: 0.16, gain: 0.08 });
        break;

      case 'splash':
        playTone(ctx, { freq: 420, endFreq: 760, type: 'sine', start: 0, duration: 0.1, gain: 0.13 });
        playTone(ctx, { freq: 580, endFreq: 980, type: 'sine', start: 0.11, duration: 0.14, gain: 0.11 });
        break;

      case 'water':
        [440, 554, 659, 880].forEach((f, i) => {
          playTone(ctx, { freq: f, endFreq: f * 1.15, type: 'sine', start: i * 0.07, duration: 0.1, gain: 0.11 });
        });
        break;

      case 'build':
        playTone(ctx, { freq: 220, endFreq: 160, type: 'triangle', start: 0, duration: 0.08, gain: 0.16 });
        playTone(ctx, { freq: 280, endFreq: 190, type: 'triangle', start: 0.11, duration: 0.08, gain: 0.16 });
        playTone(ctx, { freq: 350, endFreq: 520, type: 'sine', start: 0.22, duration: 0.14, gain: 0.14 });
        break;

      case 'fanfare':
      default:
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone(ctx, {
            freq: f,
            type: i === 3 ? 'triangle' : 'sine',
            start: i * 0.1,
            duration: i === 3 ? 0.42 : 0.16,
            gain: 0.14,
          });
        });
        break;
    }
  } catch {
    // Ignore audio context errors on restricted devices
  }
}
