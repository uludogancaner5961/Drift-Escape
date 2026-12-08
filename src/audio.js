// Procedural WebAudio sound (no asset files required).
let ctx, master, eng, engG, sir, sirG, skG, niG, nbuf, on = true;
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = on ? .5 : 0; master.connect(ctx.destination);
    const lp = f => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; return b; };
    eng = ctx.createOscillator(); eng.type = 'sawtooth'; engG = ctx.createGain(); engG.gain.value = 0; eng.connect(lp(700)).connect(engG).connect(master); eng.start();
    sir = ctx.createOscillator(); sir.type = 'square'; sirG = ctx.createGain(); sirG.gain.value = 0; sir.connect(lp(1800)).connect(sirG).connect(master); sir.start();
    nbuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f) => { const s = ctx.createBufferSource(); s.buffer = nbuf; s.loop = true; const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(master); s.start(); return g; };
    skG = loop('bandpass', 2600); niG = loop('highpass', 1800);
  } catch (e) { ctx = null; }
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? .5 : 0; }
export function update(t, s) {
  if (!ctx) return; const n = ctx.currentTime;
  eng.frequency.setTargetAtTime(55 + (s.speed / s.max) * 120 + (s.nitro ? 40 : 0), n, .05); engG.gain.setTargetAtTime(.1, n, .1);
  skG.gain.setTargetAtTime(s.drift ? .12 : 0, n, .05); niG.gain.setTargetAtTime(s.nitro ? .08 : 0, n, .05);
  sir.frequency.setTargetAtTime(850 + 280 * Math.sin(t * 5), n, .02); sirG.gain.setTargetAtTime(Math.max(0, 1 - s.siren / 140) * .07, n, .1);
}
export function stop() { if (!ctx) return; const n = ctx.currentTime; [engG, sirG, skG, niG].forEach(g => g.gain.setTargetAtTime(0, n, .05)); }
export function sfx(kind, v = 1) {
  if (!ctx) return;
  const s = ctx.createBufferSource(); s.buffer = nbuf; const g = ctx.createGain(), b = ctx.createBiquadFilter(), n = ctx.currentTime;
  b.type = kind === 'click' ? 'highpass' : 'lowpass'; b.frequency.value = kind === 'click' ? 3000 : 900;
  g.gain.setValueAtTime((kind === 'click' ? .15 : .5) * v, n); g.gain.exponentialRampToValueAtTime(.001, n + (kind === 'click' ? .06 : .35));
  s.connect(b).connect(g).connect(master); s.start(n, Math.random()); s.stop(n + .4);
}
