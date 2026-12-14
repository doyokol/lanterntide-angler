// Every sound is synthesised with WebAudio — no audio files to load, so
// the game stays a single offline page. The state machine queues cue
// names ('bite', 'catch', ...) and this layer drains them each frame.
// Browsers refuse to start audio before a gesture, so the context is
// created lazily on the first press and simply stays silent until then.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}
export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

export function unlockAudio() {
  ensureContext();
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.08, delay = 0, lowpass = 1200 } = {}) {
  const ac = ensureContext();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const frames = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, frames, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

const CUES = {
  start: () => [392, 523, 659].forEach((f, i) => tone(f, 0.22, { delay: i * 0.09, gain: 0.08 })),
  step: () => tone(660, 0.07, { type: 'triangle', gain: 0.05 }),
  deny: () => tone(180, 0.16, { type: 'square', gain: 0.04, slideTo: 140 }),
  charge: () => tone(220, 0.3, { type: 'triangle', gain: 0.04, slideTo: 440 }),
  cast: () => noise(0.35, { gain: 0.06, lowpass: 2400 }),
  plop: () => {
    tone(520, 0.14, { gain: 0.1, slideTo: 180 });
    noise(0.12, { gain: 0.05, lowpass: 900 });
  },
  nibble: () => tone(880, 0.06, { gain: 0.035 }),
  bite: () => {
    tone(1175, 0.12, { type: 'triangle', gain: 0.12 });
    tone(1568, 0.18, { type: 'triangle', gain: 0.1, delay: 0.07 });
    noise(0.15, { gain: 0.07, lowpass: 1400 });
  },
  hook: () => tone(740, 0.16, { type: 'triangle', gain: 0.1, slideTo: 990 }),
  reel: () => tone(1900, 0.03, { type: 'square', gain: 0.015 }),
  surge: () => noise(0.25, { gain: 0.05, lowpass: 700 }),
  escape: () => tone(440, 0.3, { gain: 0.08, slideTo: 220 }),
  snap: () => {
    noise(0.08, { gain: 0.14, lowpass: 4000 });
    tone(1400, 0.2, { gain: 0.06, slideTo: 300 });
  },
  catch: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, { delay: i * 0.08, gain: 0.09 })),
  legend: () =>
    [392, 523, 659, 784, 1047, 1319].forEach((f, i) =>
      tone(f, 0.4, { type: 'triangle', delay: i * 0.11, gain: 0.1 }),
    ),
  end: () => [659, 523, 392].forEach((f, i) => tone(f, 0.35, { delay: i * 0.16, gain: 0.08 })),
};

export function drainCues(game) {
  if (game.events.length === 0) return;
  const cues = game.events.splice(0, game.events.length);
  for (const name of cues) {
    const play = CUES[name];
    if (play) {
      try {
        play();
      } catch {
        // Audio is decoration; never let it break the game loop.
      }
    }
  }
}
