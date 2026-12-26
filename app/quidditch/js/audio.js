// Small synthesised sounds; nothing to download.
let ctx = null, master = null, wind = null, noise = null, enabled = true;
export function setSound(on) { enabled = on; if (master) master.gain.value = on ? 0.5 : 0; }
export function unlock() {
  try {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A(); master = ctx.createGain(); master.gain.value = enabled ? 0.5 : 0; master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = "bandpass"; f.frequency.value = 500; f.Q.value = 0.6;
      wind = { g: ctx.createGain(), f }; wind.g.gain.value = 0; s.connect(f).connect(wind.g).connect(master); s.start();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function setWind(v) { if (ctx && wind) { wind.g.gain.setTargetAtTime(v * 0.16, ctx.currentTime, 0.15); wind.f.frequency.setTargetAtTime(350 + v * 900, ctx.currentTime, 0.15); } }
export function silence() { setWind(0); }
function tone(f, to, len, type = "sine", vol = 0.3, at = 0) {
  if (!ctx || !enabled) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
}
function hiss(freq, len, vol, q = 0.8, attack = 0.01) {
  if (!ctx || !enabled) return; const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len + 0.02);
}
export const sfx = {
  tap: () => tone(520, 700, 0.07, "triangle", 0.15), whistle: () => { tone(2100, 2250, 0.35, "square", 0.05); tone(2130, 2000, 0.5, "sine", 0.1, 0.1); },
  throw: () => hiss(900, 0.22, 0.4), bat: () => { tone(240, 70, 0.16, "triangle", 0.6); hiss(1800, 0.08, 0.5); }, hit: () => { tone(130, 40, 0.3, "sine", 0.7); hiss(300, 0.25, 0.5); },
  save: () => { tone(300, 160, 0.12, "triangle", 0.5); hiss(700, 0.9, 0.35, 0.5, 0.2); }, rim: () => { tone(1250, 1200, 0.6, "triangle", 0.25); tone(1870, 1800, 0.4, "sine", 0.12); },
  goal: () => { hiss(900, 2, 0.6, 0.4, 0.25); [523, 659, 784].forEach((f, i) => tone(f, f, 0.35, "triangle", 0.25, i * 0.1)); }, conceded: () => { hiss(500, 1.2, 0.35, 0.5, 0.2); tone(220, 150, 0.5, "triangle", 0.25); },
  steal: () => tone(400, 800, 0.12, "triangle", 0.3), snitch: () => [1568, 2093, 2637].forEach((f, i) => tone(f, f * 1.02, 0.4, "sine", 0.14, i * 0.09)), ready: () => tone(1046, 1568, 0.2, "sine", 0.2),
  win: () => { hiss(900, 3.5, 0.7, 0.4, 0.4); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.6, "triangle", 0.25, i * 0.14)); }, lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.6, "triangle", 0.22, i * 0.2)),
};
