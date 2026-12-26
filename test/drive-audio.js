// The game's own sounds for the trailer: engine, tyres, crashes, sand and sea, rendered offline on the same beat grid as the cut (see trailer/blender/edit.py).
import { Engine } from '/js/engine.js'; import { Sfx, street } from '/js/sfx.js';
const B = 60 / 97.01, SR = 48000, G0 = 0, D = 32 * B, A = new OfflineAudioContext(2, Math.round(SR * D), SR), at = b => G0 + b * B;
const m = A.createGain(); m.gain.value = .6; const cp = A.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 4; m.connect(cp).connect(A.destination);
const slow = A.createBiquadFilter(); slow.type = 'lowpass'; slow.frequency.value = 18000; slow.connect(m); const body = A.createGain(), warm = A.createBiquadFilter(); warm.type = 'lowshelf'; warm.frequency.value = 95; warm.gain.value = 5; body.connect(warm).connect(slow);
const wet = A.createGain(), ec = A.createConvolver(); ec.buffer = street(A); wet.gain.value = 0; body.connect(wet).connect(ec).connect(slow); const eg = A.createGain(); eg.gain.value = 0; eg.connect(body);
const nb = A.createBuffer(2, SR * 4, SR); for (let c = 0; c < 2; c++) { const d = nb.getChannelData(c); let s = 5 + c; for (let i = 0; i < d.length; i++) d[i] = (s = s * 16807 % 2147483647) / 1073741823 - 1; }
const hiss = (type, f) => { const s = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = 0; s.connect(q).connect(g).connect(m); s.start(); return g.gain; };
const surf = hiss('lowpass', 850), splash = hiss('bandpass', 1500), wind = hiss('lowpass', 420);
// from, to, speed at both ends (m/s), engine level, throttle, extras
const T = [[0, at(8), 17, 21, u => .7 + .25 * u, .8, { echo: .2, wind: .03, surf: .03 }], [at(8), at(12), 21, 22, .95, .7, { echo: .3 }], [at(12), at(16), 21, 22, .7, .7, { echo: .3 }], [at(16), at(20), 21, 22, 1, .8, { echo: .34 }], [at(20), at(24), 21, 22, .38, .6, { echo: .2, wind: .05, surf: .05 }], [at(24), D, 20, 23, u => 1 - .4 * u, .8, { echo: .3, wind: .03 }]];
const hits = [];
const e = new Engine(A, eg, 'v8'), fx = new Sfx(A, body), done = new Set(); let v = 15, last = null;
const tick = t => { const s = T.find(s => t < s[1]) || T[T.length - 1], u = Math.min(1, (t - s[0]) / (s[1] - s[0])), o = s[6], lv = typeof s[4] === 'function' ? s[4](u) : s[4], cut = s !== last; last = s; v = s[2] + (s[3] - s[2]) * u; const rate = o.slow ? .5 : 1;
  if (cut) e.g = v > 34 ? 3 : v > 20 ? 2 : v > 9 ? 1 : 0; e.step(.05 * rate, v, s[5]); e.set(1, t, .03); eg.gain.setTargetAtTime(lv, t, cut ? .012 : .05); wet.gain.setTargetAtTime(o.echo || 0, t, .03); slow.frequency.setTargetAtTime(o.slow ? 2600 : 18000, t, .04); surf.setTargetAtTime(o.surf || 0, t, .05); splash.setTargetAtTime(o.splash ? o.splash * (1 - u * .5) : 0, t, .04); wind.setTargetAtTime(o.wind || 0, t, .05);
  fx.tyres(lv ? v : 0, o.slip || 0, !!o.loose, 0); hits.forEach(([a, k, sp, x], i) => { if (t >= a && !done.has(i)) { done.add(i); fx.thing(k, sp, x); } }); };
for (let t = .05; t < D - .1; t += .05) { const q = Math.round(t * SR / 128) * 128 / SR; A.suspend(q).then(() => { tick(q); A.resume(); }); } tick(0);
const buf = await A.startRendering(), n = buf.length, L = buf.getChannelData(0), Rr = buf.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4)); let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); const k = 32767 * .93 / pk;
const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }; str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
for (let i = 0; i < n; i++) { dv.setInt16(44 + i * 4, L[i] * k, true); dv.setInt16(46 + i * 4, Rr[i] * k, true); }
await fetch('http://localhost:8127/sounds.wav', { method: 'POST', body: dv.buffer }); export default pk;
