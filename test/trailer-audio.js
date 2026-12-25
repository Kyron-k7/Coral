// Trailer soundtrack: 40 s at 120 bpm, rendered offline and sent to the local receiver as a WAV.
import { Engine } from '/js/engine.js';
const SR = 48000, D = 40, A = new OfflineAudioContext(2, SR * D, SR), mid = n => 440 * 2 ** ((n - 69) / 12);
const G = (v, d) => { const g = A.createGain(); g.gain.value = v; if (d) g.connect(d); return g; }, F = (t, f, d, q = .7) => { const b = A.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; b.connect(d); return b; };
const lim = A.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .16; lim.connect(A.destination);
const master = G(.8, lim), nb = A.createBuffer(1, SR * 3, SR); { const d = nb.getChannelData(0); let s = 5; for (let i = 0; i < d.length; i++) d[i] = (s = s * 16807 % 2147483647) / 1073741823 - 1; }
const ir = A.createBuffer(2, SR * 2.6, SR); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), n = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = n[(i * 1 + c * 31337) % n.length] * Math.exp(-i / SR * 2.6); } const rv = A.createConvolver(); rv.buffer = ir; rv.connect(G(.5, master));
const music = F('lowpass', 18000, master), duck = G(1, music), drums = G(1, master), send = G(.3, rv), sfx = G(1, master);
const osc = (t, f, s, l, d, det = 0) => { const o = A.createOscillator(); o.type = t; o.frequency.value = f; o.detune.value = det; o.connect(d); o.start(s); o.stop(s + l); return o; };
const env = (s, a, v, l, r, d) => { const g = G(0, d); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + a); g.gain.setValueAtTime(v, s + Math.max(a, l - r)); g.gain.linearRampToValueAtTime(0, s + l); return g; };
const dec = (s, v, l, d) => { const g = G(0, d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0006, s + l); return g; };
const noise = (s, l, v, type, f, d, q = .7) => { const b = A.createBufferSource(); b.buffer = nb; b.loop = true; const fl = F(type, f, dec(s, v, l, d), q); b.connect(fl); b.start(s, s % 1.7); b.stop(s + l); return fl; };
const kick = (s, v = 1) => { const o = osc('sine', 160, s, .34, dec(s, v, .32, drums)); o.frequency.setValueAtTime(170, s); o.frequency.exponentialRampToValueAtTime(44, s + .1); noise(s, .02, v * .3, 'highpass', 2500, drums); duck.gain.setValueAtTime(.32, s); duck.gain.linearRampToValueAtTime(1, s + .3); };
const clap = (s, v = .5) => { for (const o of [0, .011, .023]) noise(s + o, .16, v * .6, 'bandpass', 1700, drums, 1.1); noise(s, .22, v * .4, 'bandpass', 1500, send); };
const saw = (n, s, l, v, cut, d = duck, wide = 14) => { const e = env(s, .008, v, l, Math.min(.12, l * .4), d), f = F('lowpass', cut, e, 1.2); if (d === duck) e.connect(send); for (const q of [-1, -.45, 0, .5, 1]) osc('sawtooth', mid(n), s, l, f, q * wide); return f; };
const CH = [[57, 60, 64, 69], [53, 60, 65, 69], [48, 60, 64, 67], [55, 59, 62, 67]], R = [45, 41, 36, 43]; // Am F C G, one bar each
const LEAD = [76, 0, 0, 74, 0, 0, 72, 0, 74, 0, 0, 76, 0, 0, 79, 0];
for (let b = 0; b < 20; b++) {
  const s = b * 2, c = CH[b & 3], full = (s >= 8 && s < 14) || (s >= 17 && s < 26) || (s >= 32 && s < 37), slow = s === 14 || s === 15 || s === 16;
  if (s < 37) for (const n of c) { const e = env(s, .5, full ? .02 : .045, 2.05, .4, duck); e.connect(send); const f = F('lowpass', full ? 1600 : 500 + (s < 8 ? s * 90 : (s - 24) * 140), e); for (const q of [-9, 8]) osc('sawtooth', mid(n), s, 2.05, f, q); }
  for (let i = 0; i < 16; i++) {
    const t = s + i / 8; if (t >= 37) break; const on = (t >= 8 && t < 14) || (t >= 17 && t < 26) || (t >= 32);
    if (i % 2 === 0 && (t < 8 || (t >= 26 && t < 32))) { const n = c[(i / 2 * 3) % 4] + 12, e = dec(t, .11 + (t > 29 ? .04 : 0), .5, duck); e.connect(send); osc('triangle', mid(n), t, .5, e); osc('sine', mid(n + 12), t, .3, dec(t, .03, .3, send)); }
    if (!on) continue; if (i % 4 === 0) kick(t); if (i % 8 === 4) clap(t); if (i % 4 === 2) noise(t, .09, .2, 'highpass', 8200, drums); noise(t, .03, .06, 'highpass', 9500, drums);
    if (i % 4 !== 0) { const f = saw(R[b & 3] + (i % 8 === 7 ? 12 : 0), t, .115, .16, 520, duck, 6); f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(240, t + .11); }
    if ([0, 3, 6, 8, 11, 14].includes(i)) for (const n of c) saw(n + 12, t, .17, .032, 3600 + i * 60);
    if ((t >= 20 || t >= 32) && LEAD[i]) { const e = dec(t, .13, .55, duck); e.connect(send); osc('square', mid(LEAD[i] + ((b & 3) === 1 ? -2 : (b & 3) === 3 ? -2 : 0)), t, .5, F('lowpass', 3000, e)); }
  }
}
// slow motion: the world goes under water, half-time heartbeat
music.frequency.setValueAtTime(18000, 13.98); music.frequency.exponentialRampToValueAtTime(420, 14.1); music.frequency.setValueAtTime(420, 16); music.frequency.exponentialRampToValueAtTime(18000, 17);
for (const t of [14, 15, 16]) { const o = osc('sine', 90, t, .9, dec(t, .9, .8, drums)); o.frequency.exponentialRampToValueAtTime(34, t + .4); } for (const [t, n] of [[14, 45], [15.5, 41]]) saw(n, t, 1.5, .05, 800, master, 10);
const riser = (a, b, v) => { const s = A.createBufferSource(); s.buffer = nb; s.loop = true; const g = G(0, sfx), f = F('bandpass', 400, g, 1.4); s.connect(f); s.start(a); s.stop(b); f.frequency.setValueAtTime(350, a); f.frequency.exponentialRampToValueAtTime(7000, b); g.gain.setValueAtTime(.001, a); g.gain.exponentialRampToValueAtTime(v, b - .02); g.gain.linearRampToValueAtTime(0, b); };
riser(5, 8, .3); riser(16, 17, .2); riser(29, 32, .4); for (let i = 0; i < 28; i++) { const t = 30 + (i < 8 ? i * .125 : i < 12 ? 1 + (i - 8) * .125 : 1.5 + (i - 12) * .03125); if (t < 31.95) noise(t, .07, .08 + i * .008, 'bandpass', 1900, drums); }
const boom = (t, v) => { const o = osc('sine', 80, t, 2.4, dec(t, v, 2.2, sfx)); o.frequency.exponentialRampToValueAtTime(26, t + .9); noise(t, 1.6, v * .3, 'lowpass', 1800, sfx); noise(t, 1.8, v * .22, 'highpass', 5000, send); }; boom(8, .9); boom(17, .5); boom(32, 1); boom(37, 1);
for (const t of [4, 6, 10, 12, 20, 22, 24, 26, 33.5, 35.5]) { const g = G(0, sfx), f = F('bandpass', 700, g, .9), s = A.createBufferSource(); s.buffer = nb; s.connect(f); s.start(t - .22, t % 1); s.stop(t + .25); f.frequency.setValueAtTime(500, t - .22); f.frequency.exponentialRampToValueAtTime(4200, t); f.frequency.exponentialRampToValueAtTime(700, t + .22); g.gain.setValueAtTime(0, t - .22); g.gain.linearRampToValueAtTime(.16, t); g.gain.linearRampToValueAtTime(0, t + .24); }
for (const n of [45, 57, 64, 69, 72, 76, 81]) { const e = dec(37, .1, 3, master); e.connect(send); osc('sawtooth', mid(n), 37, 3, F('lowpass', 2600, e), (n % 5) * 3 - 6); osc('sawtooth', mid(n), 37, 3, F('lowpass', 2600, e), 7); }
// surf
{ const s = A.createBufferSource(), g = G(0, sfx), f = F('lowpass', 900, g); s.buffer = nb; s.loop = true; s.connect(f); s.start(); const v = [[0, 0], [.6, .2], [3.6, .16], [4.2, .04], [8, 0], [17, .05], [20, .08], [23.8, .06], [26, .16], [28.6, .16], [30, 0]]; for (const [t, x] of v) g.gain.linearRampToValueAtTime(x, t); }
// the game's own engine
{ const g = G(0, sfx), e = new Engine(A, g, 'super'); const keys = [[6.3, 0], [6.35, .5], [8, .75], [13.8, .8], [14.05, .28], [16.9, .22], [17.1, 0], [35.3, 0], [35.5, .75], [36.9, .6], [37.05, 0]]; for (const [t, x] of keys) g.gain.linearRampToValueAtTime(x, t); let v = 0;
  for (let t = 6.3; t < 37; t += .02) { if (t > 17.2 && t < 35.2) continue; let th = 1; if (t < 8) { th = (t > 6.55 && t < 6.85) || (t > 7.2 && t < 7.65) ? 1 : 0; v = 0; } else if (t < 14) { if (t < 8.03) { e.g = 1; v = 16; } if (t > 11.98 && t < 12.01) { e.g = 2; v = 26; } v += .02 * 8; } else if (t < 17.1) { th = .8; v = 9; e.g = 0; } else { if (t < 35.24) { e.g = 1; v = 18; } v += .02 * 13; } e.step(.02, v, th); if (t < 8 && th) e.rpm += (6800 - e.rpm) * .16; if (t > 14 && t < 17) e.rpm = 2600 + Math.sin(t * 2) * 300; e.set(1, t, .02); } }
const buf = await A.startRendering(), n = buf.length, L = buf.getChannelData(0), Rr = buf.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4)); let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); const k = .93 / pk;
const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }; str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
for (let i = 0; i < n; i++) { const e = Math.min(1, (n - i) / (SR * .5)) * k * 32767; dv.setInt16(44 + i * 4, L[i] * e, true); dv.setInt16(46 + i * 4, Rr[i] * e, true); }
await fetch('http://localhost:8124/music.wav', { method: 'POST', body: dv.buffer }); export default pk;
