// Lanternfall — synthesized sound: every cue is WebAudio, no audio files.
// A single lazily-created AudioContext is shared by all tones; if the
// browser refuses audio (autoplay policy, no device), cues fail silently.

let ctx = null;
export let muted = false;

export function toggleMute() { muted = !muted; return muted; }

// One oscillator blip: start at `freq`, optionally slide by `slide` Hz
// over `dur` seconds, with an exponential decay so it never clicks.
function tone(freq, dur, type = 'sine', gain = 0.08, slide = 0, delay = 0) {
  if (muted) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.05),
  move: () => { tone(220, 0.09, 'triangle', 0.04, 60); tone(330, 0.09, 'triangle', 0.035, 40, 0.07); },
  strike: () => { tone(180, 0.16, 'sawtooth', 0.07, -110); tone(920, 0.08, 'square', 0.03, -500); },
  crit: () => { tone(1180, 0.22, 'square', 0.05, -700); tone(240, 0.2, 'sawtooth', 0.08, -140, 0.02); },
  heal: () => { tone(523, 0.18, 'sine', 0.06); tone(784, 0.24, 'sine', 0.06, 0, 0.1); },
  fall: () => tone(320, 0.45, 'triangle', 0.08, -240),
  phase: () => { tone(392, 0.16, 'triangle', 0.06); tone(587, 0.2, 'triangle', 0.06, 0, 0.12); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.07, 0, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.07, 0, i * 0.16)),
};
