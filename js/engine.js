// Engine sound. Every cylinder firing is synthesised, rung through exhaust resonances and baked into
// seamless loops at several engine speeds, on and off throttle; playback crossfades between them.
const KINDS = {
  van: { cyl: 4, idle: 780, red: 4500, refs: [850, 1500, 2500, 3900], bank: [1, .86, .95, .9], a: .0042, res: [[62, 3, 1.1], [118, 4, .8], [235, 4, .5], [520, 3, .22], [1150, 2.5, .08]], noise: .1, drive: 1.3, gears: [.0083, .0148, .0218, .031], vol: .5 },
  super: { cyl: 10, idle: 1050, red: 8600, refs: [1150, 2300, 3800, 5700, 8000], bank: [1, .82, .96, .78, 1.04, .8, .93, .86, 1, .76], a: .0017, res: [[88, 2.5, .8], [176, 3, .7], [410, 3, .7], [860, 3, .55], [1720, 2.5, .34], [3300, 2, .15]], noise: .22, drive: 2.1, gears: [.0029, .0047, .0066, .0085, .0104, .0126], vol: .42 }
};
const SR = 32000;
let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647 * 2 - 1;
function loop(K, ref, load) {
  const cyc = Math.max(5, Math.round(ref / 120 * 1.2)), len = Math.round(cyc * SR * 120 / ref), x = new Float32Array(len), a = K.a * (load ? 1 : 1.5), n = Math.floor(a * 7 * SR);
  for (let c = 0; c < cyc; c++) for (let k = 0; k < K.cyl; k++) {
    const t0 = Math.floor((c + (k + rn() * .025) / K.cyl) / cyc * len) + len, amp = K.bank[k] * (1 + rn() * (load ? .07 : .2));
    for (let i = 0; i < n; i++) { const t = i / SR, e = Math.exp(-t / a); x[(t0 + i) % len] += amp * (e - Math.exp(-t / (a * .16)) + (load ? K.noise : K.noise * .5) * rn() * e); }
  }
  let m = 0; for (const v of x) m += v; m /= len; const y = new Float32Array(len);
  for (const [f, q, g] of K.res) { // two passes round the loop so the filter tail wraps cleanly
    const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, G = g * (load || f < 500 ? 1 : .4); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let p = 0; p < 2; p++) for (let i = 0; i < len; i++) { const v = x[i] - m, o = b0 * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; if (p) y[i] += o * G * 2.4; }
  }
  let r = 0; for (let i = 0; i < len; i++) { y[i] += (x[i] - m) * .16; r += y[i] * y[i]; } r = Math.sqrt(r / len) || 1;
  for (let i = 0; i < len; i++) y[i] = Math.tanh(y[i] / r * .36 * K.drive) / K.drive;
  return y;
}
const baked = {}; export const bake = k => baked[k] ??= KINDS[k].refs.map(r => [loop(KINDS[k], r, 1), loop(KINDS[k], r, 0)]);

export class Engine {
  constructor(ctx, out, kind) {
    this.K = KINDS[kind]; this.kind = kind; this.c = ctx; this.rpm = this.K.idle; this.g = 0; this.cut = 0; this.load = 0; this.old = 0;
    this.lp = ctx.createBiquadFilter(); this.lp.frequency.value = 900; this.lp.Q.value = .4; this.v = ctx.createGain(); this.v.gain.value = 0; this.lp.connect(this.v).connect(out);
    this.L = bake(kind).map(p => p.map(d => { const b = ctx.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(this.lp); s.start(); return { s, g }; }));
  }
  // v m/s, throttle 0..1; returns 'pop' when an upshift or lift-off should crackle
  step(dt, v, th) {
    const K = this.K; v = Math.abs(v); let ev = null; const at = g => v / K.gears[g] , wh = at(this.g);
    this.cut -= dt; if (this.cut < -.25) { if (wh > K.red * (.62 + .36 * th) && this.g < K.gears.length - 1) { this.g++; this.cut = .13; ev = 'up'; } else if (this.g > 0 && wh < K.red * (.3 + .16 * th)) { this.g--; this.cut = .1; } }
    const slip = this.g === 0 ? K.idle + th * K.red * .26 * Math.max(0, 1 - v / 7) : K.idle, want = Math.min(K.red, Math.max(slip, at(this.g)));
    this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * (this.cut > 0 ? 22 : 14))); const l = this.cut > 0 ? .1 : th; this.load += (l - this.load) * (1 - Math.exp(-dt * 12));
    if (this.old > .6 && th < .1 && this.rpm > K.red * .5) ev = 'pop'; this.old = th; return ev;
  }
  set(vol, when = this.c.currentTime, tc = .03) {
    const K = this.K, r = this.rpm * (1 + Math.sin(when * 31) * .003), R = K.refs, l = this.load; let i = 0; while (i < R.length - 2 && r > R[i + 1]) i++;
    const f = Math.min(1, Math.max(0, Math.log(r / R[i]) / Math.log(R[i + 1] / R[i])));
    this.L.forEach((p, j) => { const w = j === i ? Math.cos(f * 1.5708) : j === i + 1 ? Math.sin(f * 1.5708) : 0; p.forEach((q, k) => { q.g.gain.setTargetAtTime(w * Math.sqrt(k ? 1 - l : l), when, tc); if (w) q.s.playbackRate.setTargetAtTime(Math.max(.3, r / R[j]), when, tc); }); });
    const n = r / K.red; this.lp.frequency.setTargetAtTime(420 + n * 2600 + l * (1500 + n * 5200), when, tc); this.v.gain.setTargetAtTime(vol * K.vol * (.42 + .3 * n + .45 * l), when, tc);
  }
}
