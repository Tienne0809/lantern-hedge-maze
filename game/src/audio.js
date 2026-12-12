// Tiny WebAudio synth: soft steps, a chime for lanterns, a chord at the gate.
// No audio files, no network. Starts on first user gesture; M toggles mute.
let ctx = null, muted = false;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.08, when = 0, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
export const sfx = {
  step(alt) { tone(alt ? 190 : 165, 0.07, 'triangle', 0.025, 0, -60); },
  bump() { tone(95, 0.09, 'sine', 0.05, 0, -30); },
  lantern(n) { tone(660 + n * 110, 0.35, 'sine', 0.09); tone(990 + n * 110, 0.4, 'sine', 0.05, 0.07); },
  hint() { tone(523, 0.2, 'sine', 0.06); tone(784, 0.28, 'sine', 0.06, 0.1); },
  click() { tone(440, 0.06, 'triangle', 0.05); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.55, 'sine', 0.09, i * 0.13)); },
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
};
