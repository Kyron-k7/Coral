// Films the calm drive through the skyscraper city frame by frame. The car is driven through the real controls and physics; every frame is the average of
// sixteen moments, so the blur is real. Open the game with ?ultra, import this, then await film(k) for each shot.
import * as THREE from 'three';
import * as W from '/js/world.js';
import { lerp, clamp, ss } from '/js/util.js';
const G = window.__game, FPS = 24, SUB = 16, EV = .74; window.G = G; // EV: the bright hour before sunset
document.getElementById('play').click(); window.__hold = true; document.getElementById('fade')?.remove(); window.requestAnimationFrame = () => 0;
const cam = G.camera, C = G.C, P = G.P, K = G.key, OUT = document.createElement('canvas'); OUT.width = 1920; OUT.height = 1080; const cx = OUT.getContext('2d');
const ease = t => t * t * (3 - 2 * t), D = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
let look = null, hide = false, roll = 0; const aim = (x, y, z, tx, ty, tz, fov = 45) => { look = [x, y, z, tx, ty, tz, fov]; };
const rel = (f, r, u) => { const s = Math.sin(C.yaw), c = Math.cos(C.yaw); return [C.x + s * f - c * r, C.y + u, C.z + c * f + s * r]; };
const keys = (...k) => { for (const q in K) K[q] = 0; for (const q of k) K[q] = 1; };
const day = v => { G.Tg.x = -300; G.setT(v); for (let i = 0; i < 30; i++) G.tick(1 / 30, i % 10 === 9); };
const start = (x, z, yaw, v) => { keys(); G.film(null); hide = false; G.enter(G.rides[1]); G.mode = 'van'; Object.assign(C, { x, z, yaw, v, lat: 0, yr: 0, st: 0 }); C.y = W.groundAt(x, z); G.tick(1 / 60, false); G.aimCam(yaw); };
const foot = (x, z, yaw) => { keys(); G.film(null); G.mode = 'foot'; Object.assign(P, { x, z, yaw, v: 0 }); P.y = W.groundAt(x, z); G.look(yaw, .06); hide = false; };
const away = () => { foot(-200, -150, 0); hide = true; };
const steer = (x, z, gas = true) => { const d = D(C.yaw, Math.atan2(x - C.x, z - C.z)); keys(...(gas ? ['KeyW'] : []), ...(d > .035 ? ['KeyA'] : d < -.035 ? ['KeyD'] : [])); };
const clear = (dir, z, a, b) => { for (const t of G.traffic) if (t.dir === dir && t.car.position.x > a && t.car.position.x < b && Math.abs(t.car.position.z - z) < 2.6) t.x += dir * 260; };
const alone = (x, z, r) => { for (const n of G.npcs) { const p = n.h.root.position; if (Math.hypot(p.x - x, p.z - z) < r) { n.x += 80; p.x += 80; if (n.hx !== undefined) n.hx += 80; } } };
const B4 = 60 / 97.01; let dir = -1;
const emit0 = G.fx.emit; G.fx.emit = (k, ...q) => k === 'smoke' || k === 'dust' ? 0 : emit0.call(G.fx, k, ...q); // a calm drive leaves no tyre smoke
// clear the lane ahead of our car; all = 1 also clears the lane beside it, where a camera rides
const quiet = (all, x) => { for (const t of G.traffic) if (t.dir === dir && (all || !t.ln) && (t.x - x) * dir > -60 && (t.x - x) * dir < 190) { t.x += dir * 330; if (t.x < W.LOOP.w) t.x += W.LOOP.dx; t.off = 0; } for (let i = 0; i < 4; i++) G.tick(1 / 60, i > 2); };
// an evening street: cabs and cars coming the other way, some ahead of us, people on both pavements. wide = 1 keeps the lane beside a low camera free
const busy = (x, all, wide) => { const R = (i, k = 0) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1, wrap = v => v < W.LOOP.w ? v + W.LOOP.dx : v > W.LOOP.e ? v - W.LOOP.dx : v, T = G.traffic.filter(t => !t.kn), mix = l => { const a = l.filter(t => t.taxi), b = l.filter(t => !t.taxi && !t.sup), o = []; while (a.length || b.length) { if (a.length) o.push(a.shift()); if (b.length) o.push(b.shift()); } return o; };
  mix(T.filter(t => t.dir === -dir)).slice(0, 17).forEach((t, i) => { t.ln = wide ? 1 : i % 2; t.off = 0; t.x = wrap(x + dir * ((wide ? 24 : 17) * i + 26 + R(i) * 7)); t.v = 11; });
  const own = all ? [] : mix(T.filter(t => t.dir === dir)).slice(0, 7); T.filter(t => t.dir === dir && !own.includes(t)).forEach((t, i) => { t.off = 0; t.x = wrap(x + dir * (420 + i * 24)); }); // everyone else well up the road
  own.forEach((t, i) => { t.ln = i < 5 ? 1 : 0; t.off = 0; t.x = wrap(x + dir * (i < 5 ? 30 + i * 33 + R(i, 1) * 9 : 100 + (i - 5) * 42)); t.v = 12; });
  let k = 0; for (const n of G.npcs) if (n.act === 'stroll' && n.x < -300 && k < 130) { k++; n.x = Math.min(-352, Math.max(-1262, x + dir * (R(k, 2) * 150 - 14))); n.h.root.position.x = n.x; } for (let i = 0; i < 3; i++) G.tick(1 / 60, i > 1); };
const go = (d, x, v, all = 0, t = EV, wide = 0) => { dir = d; day(t); quiet(all, x); busy(x, all, wide); start(x, d * 1.72, d * 1.571, v); }, hold = v => { const d = D(C.yaw, Math.atan2(16 * dir, dir * 1.72 - C.z)); keys(...(C.v < v ? ['KeyW'] : []), ...(d > .035 ? ['KeyA'] : d < -.035 ? ['KeyD'] : [])); };
const S = [
  { n: 'c1', d: 6 * B4 + .1, pre: .5, S: 230, go() { go(-1, -640, 15); }, sim() { hold(16); }, f: u => aim(lerp(-452, -505, u), lerp(74, 52, ease(u)), lerp(3.5, 0, u), lerp(-700, -740, u), lerp(38, 16, ease(u)), 0, 50) },
  { n: 'c2', d: 4 * B4 + .1, pre: .8, S: 90, go() { go(-1, -152, 19, 1); }, sim() { hold(20); }, f: u => aim(...rel(lerp(-7.6, -6.2, u), lerp(-2.4, -1.4, u), lerp(1.25, 1.7, u)), ...rel(14, .8, lerp(5.2, 4.2, u)), 52) },
  { n: 'c3', d: 2 * B4 + .1, pre: .6, go() { go(-1, -735, 17, 1); }, sim() { hold(18); }, f: u => aim(...rel(lerp(-2.7, -2.3, u), lerp(2.5, 2.3, u), .42), ...rel(1.6, .6, .5), 46) },
  { n: 'c4', d: 4 * B4 + .1, pre: .4, S: 90, go() { go(-1, -700, 13); }, sim() { hold(14); }, f: u => { const x = lerp(-722, -752, u); aim(x, 1.7, -.4, x - lerp(4, 16, ease(u)), 1.7 + lerp(17, 5.5, ease(u)), -.4 - lerp(1.2, .1, u), 64); } },
  { n: 'c5', d: 8 * B4 + .1, pre: 1, S: 62, go() { go(-1, -470, 16); }, sim() { hold(19); }, f: u => aim(...rel(lerp(-8.6, -6.6, ease(u)), lerp(.7, -.35, u), lerp(2.7, 1.7, ease(u))), ...rel(9, 0, lerp(1.7, 1.5, u)), 55) },
  { n: 'c6', d: 4 * B4 + .1, pre: .6, S: 62, go() { go(-1, -800, 18, 1); }, sim() { hold(19); }, f: u => aim(...rel(lerp(-1.4, 2.2, u), 4.1, .85), ...rel(lerp(-.1, .4, u), 0, .95), 50) },
  { n: 'c7', d: 4 * B4 + .1, pre: .6, S: 62, go() { go(-1, -560, 17, 1, EV, 1); }, sim() { hold(18); }, f: u => aim(...rel(lerp(8.4, 6.6, u), lerp(-2.8, -1.7, u), lerp(1.15, .9, u)), ...rel(-1.5, .1, lerp(1.5, 1.1, u)), 48) },
  { n: 'c8', sub: 40, d: 4 * B4 + .1, pre: .6, S: 50, go() { go(-1, -806, 14, 1); }, sim() { hold(15); }, f: u => aim(lerp(-849, -847, u), 1.32, -11.75, C.x + lerp(-1.5, 0, u), 1.15, C.z, lerp(15, 25, ease(u))) },
  { n: 'c9', d: 4 * B4 + .1, pre: .6, S: 62, go() { go(1, -900, 18, 1, EV, 1); }, sim() { hold(19); }, f: u => aim(...rel(lerp(-4.2, -3.5, u), lerp(-2.0, -1.6, u), .58), ...rel(4.5, -1.1, 1.15), 54) },
  { n: 'c10', d: 6 * B4 + .1, pre: .6, S: 90, go() { go(-1, -560, 18); }, sim() { hold(19); }, f: u => aim(...rel(lerp(-26, -13, ease(u)), lerp(5, 1.2, u), lerp(24, 8, ease(u))), ...rel(lerp(18, 14, u), 0, lerp(2, 3, u)), 50) },
  { n: 'c11', d: 4 * B4 + .1, pre: .7, S: 62, go() { go(1, -970, 15, 1); }, sim() { hold(16); }, f: u => aim(-912.4, lerp(.62, .8, u), lerp(3.9, 4.6, u), C.x + 1, lerp(3.4, 1.7, ease(u)), lerp(1.2, 1.72, u), lerp(19, 40, ease(u))) },
  { n: 'c12', d: 6 * B4 + .1, pre: 1, S: 62, go() { go(-1, -600, 17, 0, 1.12); }, sim() { hold(19); }, f: u => aim(...rel(lerp(-6.0, -7.4, u), lerp(-1.2, .3, u), lerp(1.3, 1.9, u)), ...rel(9, 0, 1.6), 55) },
  { n: 'c13', d: 9 * B4 + .1, pre: 1, S: 230, go() { go(-1, -480, 17, 0, 1.2); }, sim() { hold(18); }, f: u => { const e = ease(u); aim(...rel(lerp(-7, -52, e), lerp(0, -1.4, e), lerp(2, 38, e * e)), ...rel(lerp(12, 70, e), 0, lerp(2, 13, e)), lerp(54, 50, u)); } },
];
const apply = () => { if (look) { cam.position.set(look[0], look[1], look[2]); cam.lookAt(look[3], look[4], look[5]); if (roll) cam.rotateZ(roll); cam.fov = look[6]; cam.updateProjectionMatrix(); } G.me.root.visible = hide ? false : G.mode !== 'van'; };
function step(s, u, t, dt, draw) { window.__beat = (s.beat ?? 16) + t * 97.01 / 60; const e = dt * (s.sp || 1); s.sim?.(e, u, t); if (s.f) { s.f(u); G.film(() => { s.f(u); apply(); }, { x: look[3], y: 0, z: look[5] }, s.S || 34); } else G.film(null); if (!window.__oldflow) for (const t of G.traffic) if (t.dir === dir && !t.kn) t.v = t.ln ? 13 : Math.max(17, C.v * .98); G.tick(e, draw); }
const prep = s => { s.go(); const n = Math.round((s.pre || .25) * 60); for (let i = 0; i < n; i++) step(s, 0, (i - n) / 60, 1 / 60 / (s.sp || 1), i > n - 3); };
const frame = (s, i, n) => { const SUB = s.sub || 16, T = i / FPS; G.SHUT.v = .5 / FPS / SUB * (s.sp || 1) + .0026; cx.globalAlpha = 1; for (let j = 0; j < SUB; j++) { step(s, Math.min(1, (i + j * .5 / SUB) / (n - 1)), T + j * .5 / SUB / FPS, .5 / FPS / SUB, true); cx.globalAlpha = 1 / (j + 1); cx.drawImage(G.renderer.domElement, 0, 0, 1920, 1080); } cx.globalAlpha = 1; for (let j = 0; j < 2; j++) step(s, Math.min(1, (i + .5 + j * .25) / (n - 1)), T + (.5 + j * .25) / FPS, .25 / FPS, false); };
const post = async (c, n) => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .96)); await fetch('http://localhost:8124/' + n, { method: 'POST', body: b }); };
// no crashes in this film: plays a shot without drawing and returns the smallest clear distance (m, bumper to bumper) between any two cars that share a lane
window.gaps3 = k => { const s = S[k], n = Math.round(s.d * FPS), V = C => [Math.sin(C.yaw), Math.cos(C.yaw)]; prep(s); let us = 99, all = 99, at = 0; const x0 = C.x;
  for (let i = 0; i < n; i++) { for (let j = 0; j < 4; j++) step(s, (i + j / 4) / (n - 1), (i + j / 4) / FPS, 1 / FPS / 4, false); const L = [{ x: C.x, z: C.z, me: 1, dir }, ...G.traffic.filter(t => !t.kn && Math.abs(t.x - C.x) < 170).map(t => ({ x: t.x, z: t.z, dir: t.dir }))];
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (Math.abs(L[a].z - L[b].z) < 1.9) { const g = Math.abs(L[a].x - L[b].x) - 4.7; if (L[a].me) { if (g < us) { us = g; at = i; } } else all = Math.min(all, g); } }
  return [s.n, 'our car ' + us.toFixed(1) + ' m at frame ' + at, 'others ' + all.toFixed(1), 'speed ' + (Math.abs(C.x - x0) / s.d).toFixed(1)]; };
window.shots3 = S.map(s => s.n);
window.film3 = async k => { const s = S[k], n = Math.round(s.d * FPS), T = performance.now(); prep(s); for (let i = 0; i < n; i++) { frame(s, i, n); await post(OUT, `h-${s.n}-${String(i + 1).padStart(4, '0')}.jpg`); } return [s.n, n, Math.round((performance.now() - T) / n) + ' ms a frame']; };
window.sheet3 = async (list, name) => { const Z = document.createElement('canvas'); Z.width = 1920; Z.height = 360 * list.length; const z = Z.getContext('2d'); let r = 0; for (const k of list) { const s = S[k], n = Math.round(s.d * FPS), at = [1, n >> 1, n - 2]; prep(s); for (let i = 0; i < n; i++) { const w = at.indexOf(i); if (w >= 0) { frame(s, i, n); z.drawImage(OUT, w * 640, r * 360, 640, 360); } else for (let j = 0; j < 3; j++) step(s, (i + j / 3) / (n - 1), (i + j / 3) / FPS, 1 / FPS / 3, false); } r++; } await post(Z, name + '.jpg'); return 1; };
