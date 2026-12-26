// Coral Beach Radio: streams the songs in music/, fades one into the next and keeps a beat clock for the club.
// All songs come from Free Music Archive. HoliznaRAPS: CC BY 4.0, credit required (see CREDITS.md and the start screen). HoliznaCC0, John Bartmann, Shaloza: CC0 1.0.
// beat = seconds to the first beat, from = where a quiet intro is skipped to, end = where the outro stops.
export const SONGS = [
  { name: 'Make Money', by: 'HoliznaCC0', file: 'make-money', bpm: 97.01, beat: .510, end: 207, gain: .56 },
  { name: 'H O L I Z N A', by: 'HoliznaRAPS', file: 'holizna', bpm: 90, beat: .04, end: 167, gain: 0.66 },
  { name: 'Handful Of Benjamins', by: 'John Bartmann', file: 'benjamins', bpm: 77.5, beat: .03, end: 210, gain: 0.63 },
  { name: 'Pastries Behind The Glass', by: 'HoliznaRAPS', file: 'pastries', bpm: 86, beat: .04, from: 9, end: 182, gain: 0.57 },
  { name: 'Dopest Hope', by: 'John Bartmann', file: 'dopest-hope', bpm: 135, beat: .03, end: 164, gain: 0.56 },
  { name: 'Good Kids', by: 'HoliznaRAPS', file: 'good-kids', bpm: 119, beat: .47, from: 7, end: 213, gain: 0.73 },
  { name: 'Inner City Smiling', by: 'John Bartmann', file: 'inner-city-smiling', bpm: 80, beat: .03, end: 146, gain: 0.59 },
  { name: 'Back To The Sea', by: 'Shaloza', file: 'back-to-the-sea', bpm: 128, beat: .043, end: 174, gain: 1 },
  { name: 'Waves', by: 'Shaloza', file: 'waves', bpm: 130, beat: .079, end: 169, gain: 1.04 },
  { name: 'Mirihi', by: 'Shaloza', file: 'mirihi', bpm: 100, beat: .579, end: 172.5, gain: 1 },
  { name: 'Maalhos', by: 'Shaloza', file: 'maalhos', bpm: 100, beat: .579, end: 144, gain: 1.01 },
];
const HOP = 7; // the first seven are hip-hop
const FADE = 6, CURVE = [0, 1].map(up => Float32Array.from({ length: 33 }, (_, i) => Math.sin((up ? i : 32 - i) / 32 * Math.PI / 2))); // equal power, so the level never dips

export class Radio {
  constructor() { this.data = []; this.cur = null; this.beat = 0; this.loading = {}; this.fetch(0); }
  fetch(i) { // whole files, kept compressed: the browser decodes them as they play
    return this.loading[i] ??= fetch(new URL(`../music/${SONGS[i].file}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw r.status; return r.blob(); })
      .then(b => { this.data[i] = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); }).catch(() => { setTimeout(() => { delete this.loading[i]; }, 4000); });
  }
  start(A, out) { this.A = A; this.out = out; }
  get song() { return this.cur && SONGS[this.cur.i]; }
  play(i, fade) {
    if (!this.data[i]) { this.fetch(i); return false; } const A = this.A, el = new Audio(this.data[i]), g = A.createGain(), n = A.currentTime + .02, s = SONGS[i];
    A.createMediaElementSource(el).connect(g).connect(this.out); g.gain.value = 0; g.gain.setValueCurveAtTime(CURVE[1].map(v => v * s.gain), n, fade); if (s.from) el.currentTime = s.from;
    if (this.cur) { const o = this.cur, k = o.g.gain.value; o.g.gain.cancelScheduledValues(0); o.g.gain.setValueAtTime(k, A.currentTime); o.g.gain.setValueCurveAtTime(CURVE[0].map(v => v * k), n, fade); setTimeout(() => { o.el.pause(); o.g.disconnect(); }, fade * 1000 + 200); }
    this.cur = { i, el, g }; el.play().catch(() => { this.blocked = true; }); this.fetch((i + 1) % SONGS.length); return true;
  }
  skip() { return this.play(((this.cur ? this.cur.i : -1) + 1) % SONGS.length, 1.2); }
  tick(dt) { // starts the first song when it arrives, and brings the next one in over the outro
    const c = this.cur, s = this.song; if (!c) { this.play(0, 1); this.beat += dt * 100 / 60; return; }
    if (this.blocked) { this.blocked = false; c.el.play().catch(() => { this.blocked = true; }); }
    const at = c.el.currentTime, b = (at - s.beat) * s.bpm / 60; this.beat += dt * s.bpm / 60; let e = b - this.beat; if (Math.abs(e) > 2) this.beat += Math.round(e / 16) * 16, e = b - this.beat; this.beat += e * Math.min(1, dt * 4); // glide on to the song's own beat
    if (at > s.end - FADE || c.el.ended) this.play(c.i < HOP ? (c.i + 1) % HOP : 0, FADE); // left alone, the station stays with hip-hop; N goes on to the beach set
  }
}
