// The car radio: original hard rock, played by a small synthesised band. Strings are plucked physical models driven into
// a crunchy amp and speaker cabinet, one guitar on each side, with bass, drums and a lead over the last bars.
const SR = 44100;
const CH = { A: [45, 52, 57, 61, 64], D: [50, 57, 62, 66], G: [43, 50, 55, 59, 67], C: [48, 52, 55, 60, 64], E: [40, 47, 52, 56, 59, 64], F: [42, 49, 54, 58] , B: [47, 54, 59, 63] };
// [sixteenth, chord or note, length]; lead notes add a bend in semitones
export const SONGS = [
  { name: 'Saltwater Voltage', bpm: 117, riff: [[[0, 'A', 3], [6, 'D', 2], [8, 'A', 2], [11, 'G', 3]], [[0, 'D', 3], [4, 'A', 3], [8, 48, 1], [9, 50, 1], [10, 52, 2], [12, 55, 2], [14, 52, 2]], [[0, 'A', 3], [6, 'D', 2], [8, 'A', 2], [11, 'C', 3]], [[0, 'G', 3], [4, 'D', 3], [8, 57, 2], [10, 55, 2], [12, 52, 1], [13, 50, 1], [14, 48, 2]]],
    chorus: [[[0, 'A', 4], [4, 'A', 2], [6, 'A', 2], [8, 'G', 4], [12, 'D', 4]], [[0, 'A', 4], [4, 'A', 2], [6, 'A', 2], [8, 'C', 4], [12, 'D', 4]], [[0, 'A', 4], [4, 'A', 2], [6, 'A', 2], [8, 'G', 4], [12, 'D', 4]], [[0, 'E', 6], [8, 'E', 2], [10, 'E', 2], [12, 'E', 3]]],
    lead: [[0, 76, 3, 2], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 69, 5], [16, 67, 1], [17, 69, 1], [18, 72, 2], [20, 74, 4, 1], [25, 72, 1], [26, 69, 5], [32, 81, 3], [35, 79, 1], [36, 76, 2], [38, 79, 2, 2], [41, 79, 1, 2], [42, 76, 1], [43, 74, 1], [44, 72, 1], [45, 74, 1], [46, 76, 2], [48, 69, 1], [49, 72, 1], [50, 74, 1], [51, 76, 1], [52, 79, 2], [54, 81, 8]] },
  { name: 'Full Tank Friday', bpm: 128, riff: [[[0, 'E', 2], [3, 'E', 1], [4, 'G', 3], [8, 'E', 2], [10, 'A', 4]], [[0, 'E', 2], [3, 'E', 1], [4, 'D', 3], [8, 43, 2], [10, 45, 1], [11, 46, 1], [12, 47, 2], [14, 43, 2]], [[0, 'E', 2], [3, 'E', 1], [4, 'G', 3], [8, 'E', 2], [10, 'A', 4]], [[0, 'D', 3], [4, 'A', 3], [8, 52, 2], [10, 50, 1], [11, 47, 1], [12, 45, 2], [14, 43, 2]]],
    chorus: [[[0, 'E', 6], [8, 'D', 4], [12, 'A', 4]], [[0, 'E', 6], [8, 'G', 4], [12, 'A', 4]], [[0, 'E', 6], [8, 'D', 4], [12, 'A', 4]], [[0, 'B', 4], [4, 'B', 4], [8, 'B', 2], [10, 'B', 2], [12, 'B', 3]]],
    lead: [[0, 71, 2], [2, 74, 2], [4, 76, 4], [8, 79, 3, 2], [12, 76, 2], [14, 74, 2], [16, 71, 4], [21, 69, 1], [22, 71, 1], [23, 74, 1], [24, 76, 7], [32, 83, 2], [34, 81, 1], [35, 79, 1], [36, 81, 3, 2], [40, 79, 1], [41, 76, 1], [42, 79, 1], [43, 76, 1], [44, 74, 1], [45, 71, 1], [46, 74, 2], [48, 76, 1], [49, 79, 1], [50, 76, 1], [51, 79, 1], [52, 81, 2, 2], [54, 88, 8]] }
];
const hz = n => 440 * 2 ** ((n - 69) / 12);
function biquad(x, type, f, q = .707, db = 0) {
  const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (db / 40); let b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; } else { b0 = 1 + al * A; b1 = a1; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
}
export function song(k) {
  const S = SONGS[k], six = SR * 60 / S.bpm / 4, bars = 20, len = Math.round(six * 16 * bars), T = s => Math.round(s * six); let sd = 11 + k; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647 * 2 - 1;
  const form = [...S.riff, ...S.riff, ...S.chorus, ...S.riff, ...S.chorus];
  const pluck = (o, t, d, n, g, br, det) => { // one string: noise burst round a tuned, slightly lossy delay line
    const f = hz(n + det), b = .32, P = SR / f - b, N = Math.floor(P - .1), fr = P - N, ap = (1 - fr) / (1 + fr), L = new Float32Array(N), G = 10 ** (-3 / (f * (n < 50 ? 5 : 3.4))), end = Math.min(d + 1400, o.length); let lp = 0, m = 0;
    const pk = Math.max(2, Math.floor(N * .14)); const raw = new Float32Array(N); for (let i = 0; i < N; i++) { lp += (rn() - lp) * br; raw[i] = lp; } for (let i = 0; i < N; i++) { L[i] = raw[i] - raw[(i + N - pk) % N]; m += L[i]; } m /= N; for (let i = 0; i < N; i++) L[i] -= m;
    let j = 0, z = 0, ax = 0, ay = 0; for (let i = 0; i < end; i++) { const v = L[j], s = (v * (1 - b) + z * b) * G; z = v; const y = ap * s + ax - ap * ay; ax = s; ay = y; L[j] = y; j = j + 1 === N ? 0 : j + 1; o[(t + i) % len] += v * g * (i > d ? Math.max(0, 1 - (i - d) / 1400) : 1); }
  };
  const amp = (x, drive, cab) => { biquad(x, 'hp', 110); biquad(x, 'pk', 720, .8, 4); for (let i = 0; i < x.length; i++) { const v = x[i] * drive; x[i] = Math.tanh(v + .18) - .178; } biquad(x, 'hp', 85); biquad(x, 'pk', 130, 1, 2.5); biquad(x, 'pk', 2500, .9, 5); biquad(x, 'lp', cab, .8); biquad(x, 'lp', cab * 1.15, .6); return x; };
  const gtr = [0, 1].map(side => { const o = new Float32Array(len), hum = side ? .035 : -.03;
    form.forEach((bar, b) => { for (const [s, c, l] of bar) { const t = T(b * 16 + s) + Math.floor((rn() + 1) * 130), d = T(l) - 500, ns = typeof c === 'string' ? CH[c] : [c, c + 12]; ns.forEach((n, i) => pluck(o, t + (s % 4 === 2 ? ns.length - 1 - i : i) * 190, d, n, (typeof c === 'string' ? .5 : i ? .22 : .85) * (1 + rn() * .08), .62, hum + rn() * .025)); } }); return amp(o, side ? 3.2 : 2.7, side ? 4300 : 4800); });
  const bass = new Float32Array(len); form.forEach((bar, b) => { for (let e = 0; e < 8; e++) { const cur = [...bar].reverse().find(q => q[0] <= e * 2) || bar[0], c = cur[1]; let n = typeof c === 'string' ? CH[c][0] : c; while (n > 45) n -= 12; pluck(bass, T(b * 16 + e * 2), T(1.75), n - (n > 39 ? 12 : 0), e % 2 ? .75 : 1, .3, 0); } });
  biquad(bass, 'lp', 1500); for (let i = 0; i < len; i++) bass[i] = Math.tanh(bass[i] * 1.6);
  const lead = new Float32Array(len); { const at = 12 * 16; for (const [s, n, l, bend = 0] of S.lead) { const t = T(at + s), d = T(l); let ph = 0; for (let i = 0; i < d; i++) { const u = i / SR, b = bend * Math.min(1, u / .11), vib = Math.min(1, Math.max(0, (u - .16) * 5)) * .28 * Math.sin(u * 35), f = hz(n + b + vib) / SR; ph += f; if (ph > 1) ph -= 1; let v = 2 * ph - 1; if (ph < f) { const q = ph / f; v -= q + q - q * q - 1; } else if (ph > 1 - f) { const q = (ph - 1) / f; v -= q * q + q + q + 1; } lead[(t + i) % len] += v * Math.min(1, i / 90) * Math.min(1, (d - i) / 300) * (.62 + .38 * Math.exp(-u * 3)); } } }
  amp(lead, 2.4, 3600); { const e = T(3); for (let i = e; i < len; i++) lead[i] += lead[i - e] * .24; }
  const dr = new Float32Array(len), room = new Float32Array(len), hat = new Float32Array(len);
  const hit = (o, t, n, f) => { for (let i = 0; i < n; i++) o[(t + i) % len] += f(i / SR, i); };
  const kick = t => { let p = 0; hit(dr, t, 9000, u => { p += (48 + 110 * Math.exp(-u * 42)) / SR; return Math.sin(p * 6.283) * Math.exp(-u * 13) * 1.05 + rn() * .3 * Math.exp(-u * 420); }); };
  const snare = t => { const f = u => (rn() * .62 * Math.exp(-u * 19) + Math.sin(u * 1194) * .5 * Math.exp(-u * 26) + rn() * .5 * Math.exp(-u * 160)) * .95; hit(dr, t, 9000, f); hit(room, t, 9000, f); };
  const cym = (t, d, g) => { let a = 0; hit(hat, t, Math.min(len, Math.floor(SR * 4 / d)), u => { const r = rn(), v = r - a; a = r; return v * g * Math.exp(-u * d); }); };
  form.forEach((bar, b) => { const cho = b >> 2 === 2 || b >> 2 === 4, fill = b % 8 === 7; for (let e = 0; e < 8; e++) { const t = T(b * 16 + e * 2); if (e === 0 || e === 4 || (e === 5 && b % 2)) kick(t); if (e === 2 || e === 6) snare(t); cym(t, cho ? 9 : e % 2 ? 40 : 24, (e % 2 ? .17 : .25) * (cho ? .8 : 1)); } if (b % 4 === 0) cym(T(b * 16), 2.1, .5); if (fill) for (const s of [12, 13, 14, 15]) snare(T(b * 16 + s)); });
  biquad(hat, 'hp', 5200);
  { const c = [1557, 1733, 1901, 2087].map(n => ({ b: new Float32Array(n), i: 0 })), y = new Float32Array(len); for (let i = 0; i < len; i++) { let s = 0; for (const q of c) { const v = q.b[q.i]; q.b[q.i] = room[i] + v * .74; q.i = (q.i + 1) % q.b.length; s += v; } y[i] = s * .11; } room.set(biquad(biquad(y, 'hp', 300), 'lp', 5200)); }
  const out = [new Float32Array(len), new Float32Array(len)]; let pk = 0, w = T(2);
  for (let i = 0; i < len; i++) { const mid = bass[i] * .5 + dr[i] * .78 + lead[i] * .26, sd = room[i], h = hat[i] * .5; const l = mid + gtr[0][i] * .5 + gtr[1][i] * .11 + sd + h, r = mid + gtr[1][i] * .5 + gtr[0][i] * .11 + (room[i - 431] || 0) + (hat[i - 19] || 0) * .5; out[0][i] = Math.tanh(l * .8); out[1][i] = Math.tanh(r * .8); pk = Math.max(pk, Math.abs(out[0][i]), Math.abs(out[1][i])); }
  for (const o of out) for (let i = 0; i < len; i++) o[i] *= .92 / pk; return { sr: SR, len, out, name: S.name };
}
