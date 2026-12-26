// Films the in-game part of the trailer frame by frame. The car is driven through the real controls and physics; every frame is the average of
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
const B4 = 60 / 97.01, quiet = () => { const sv = C.v; C.v = 0; for (const t of G.traffic) { const q = t.car.position; if (t.dir > 0 && q.x > C.x - 70 && q.x < C.x + 210) { t.x += 330; t.off = 0; } } for (let i = 0; i < 3; i++) G.tick(1 / 60, false); C.v = sv; };
const go = (x, v) => { day(EV); start(x, 121.85, 1.571, v); quiet(); }, hold = v => { const d = D(C.yaw, Math.atan2(16, 121.85 - C.z)); keys(...(C.v < v ? ['KeyW'] : []), ...(d > .035 ? ['KeyA'] : d < -.035 ? ['KeyD'] : [])); };
const S = [
  { n: 'd1', d: 8 * B4 + .1, pre: 1, beat: 0, go() { go(1012, 17); }, sim() { hold(21); }, f: u => aim(...rel(lerp(-8.4, -6.4, ease(u)), lerp(.5, -.2, u), lerp(2.5, 1.75, ease(u))), ...rel(9, 0, 1.25), 56) },
  { n: 'd2', d: 4 * B4 + .1, pre: .6, beat: 8, go() { go(1130, 21); }, sim() { hold(22); }, f: u => aim(...rel(lerp(-1.6, 1.9, u), 3.45, .74), ...rel(lerp(-.1, .3, u), 0, .66), 44) },
  { n: 'd3', d: 4 * B4 + .1, pre: .6, beat: 12, go() { go(1240, 21); }, sim() { hold(22); }, f: u => aim(...rel(lerp(7.4, 5.8, u), lerp(-2.6, -1.5, u), lerp(1.0, .8, u)), ...rel(-1, .1, .75), 46) },
  { n: 'd4', d: 4 * B4 + .1, pre: .6, beat: 16, go() { go(1050, 21); }, sim() { hold(22); }, f: u => aim(...rel(lerp(-3.9, -3.3, u), lerp(-1.9, -1.55, u), .55), ...rel(4.5, -1.1, .95), 52) },
  { n: 'd5', d: 4 * B4 + .1, pre: .6, beat: 20, go() { go(1150, 21); }, sim() { hold(22); }, f: u => aim(...rel(lerp(-19, -13, u), lerp(-7, -3, u), lerp(17, 10, ease(u))), ...rel(lerp(16, 12, u), 0, 0), 48) },
  { n: 'd6', d: 8 * B4 + .1, pre: 1, beat: 24, go() { go(1225, 20); }, sim() { hold(23); }, f: u => aim(...rel(lerp(-5.2, -9.5, ease(u)), lerp(-1.1, 0, u), lerp(1.15, 3.6, ease(u))), ...rel(9, 0, lerp(1.0, 2.6, ease(u))), 54) },
];
const apply = () => { if (look) { cam.position.set(look[0], look[1], look[2]); cam.lookAt(look[3], look[4], look[5]); if (roll) cam.rotateZ(roll); cam.fov = look[6]; cam.updateProjectionMatrix(); } G.me.root.visible = hide ? false : G.mode !== 'van'; };
function step(s, u, t, dt, draw) { window.__beat = (s.beat ?? 16) + t * 97.01 / 60; const e = dt * (s.sp || 1); s.sim?.(e, u, t); if (s.f) { s.f(u); G.film(() => { s.f(u); apply(); }, { x: look[3], y: 0, z: look[5] }, look[1] > 18 ? 230 : 34); } else G.film(null); G.tick(e, draw); }
const prep = s => { s.go(); const n = Math.round((s.pre || .25) * 60); for (let i = 0; i < n; i++) step(s, 0, (i - n) / 60, 1 / 60 / (s.sp || 1), i > n - 3); };
const frame = (s, i, n) => { const T = i / FPS; G.SHUT.v = .5 / FPS / SUB * (s.sp || 1) + .0026; cx.globalAlpha = 1; for (let j = 0; j < SUB; j++) { step(s, Math.min(1, (i + j * .5 / SUB) / (n - 1)), T + j * .5 / SUB / FPS, .5 / FPS / SUB, true); cx.globalAlpha = 1 / (j + 1); cx.drawImage(G.renderer.domElement, 0, 0, 1920, 1080); } cx.globalAlpha = 1; for (let j = 0; j < 2; j++) step(s, Math.min(1, (i + .5 + j * .25) / (n - 1)), T + (.5 + j * .25) / FPS, .25 / FPS, false); };
const post = async (c, n) => { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .96)); await fetch('http://localhost:8127/' + n, { method: 'POST', body: b }); };
window.shots3 = S.map(s => s.n);
window.film3 = async k => { const s = S[k], n = Math.round(s.d * FPS), T = performance.now(); prep(s); for (let i = 0; i < n; i++) { frame(s, i, n); await post(OUT, `h-${s.n}-${String(i + 1).padStart(4, '0')}.jpg`); } return [s.n, n, Math.round((performance.now() - T) / n) + ' ms a frame']; };
window.sheet3 = async (list, name) => { const Z = document.createElement('canvas'); Z.width = 1920; Z.height = 360 * list.length; const z = Z.getContext('2d'); let r = 0; for (const k of list) { const s = S[k], n = Math.round(s.d * FPS), at = [1, n >> 1, n - 2]; prep(s); for (let i = 0; i < n; i++) { const w = at.indexOf(i); if (w >= 0) { frame(s, i, n); z.drawImage(OUT, w * 640, r * 360, 640, 360); } else for (let j = 0; j < 3; j++) step(s, (i + j / 3) / (n - 1), (i + j / 3) / FPS, 1 / FPS / 3, false); } r++; } await post(Z, name + '.jpg'); return 1; };
