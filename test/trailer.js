// Films the trailer frame by frame. Open the game with ?hq, import this, then await film(from, to).
import * as THREE from 'three';
import * as W from '/js/world.js';
import { lerp, clamp, ss } from '/js/util.js';
const G = window.__game, FPS = 30, V = (x, y, z) => new THREE.Vector3(x, y, z); window.G = G;
document.getElementById('play').click(); window.__hold = true; document.getElementById('fade')?.remove();
const cam = G.camera, C = G.C, P = G.P, OUT = document.createElement('canvas'); OUT.width = 3840; OUT.height = 2160; const cx = OUT.getContext('2d'); cx.scale(2, 2);
await document.fonts.load('200px Yellowtail'); await document.fonts.load('700 40px Barlow');
let look = [0, 0, 0, 0, 0, 0, 45], hide = false, blur = 0, roll = 0, envK = 0;
const aim = (x, y, z, tx, ty, tz, fov = 45) => { look = [x, y, z, tx, ty, tz, fov]; };
const ease = t => t * t * (3 - 2 * t), mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const apply = () => { cam.position.set(look[0], look[1], look[2]); cam.lookAt(look[3], look[4], look[5]); if (roll) cam.rotateZ(roll); cam.fov = look[6]; cam.updateProjectionMatrix(); G.grade.uniforms.spd.value = blur; if (envK) G.scene.environmentIntensity = envK; if (hide) G.me.root.visible = false; else if (G.mode !== 'van') G.me.root.visible = true; };
const away = () => { P.x = -200; P.z = -150; hide = true; };
const base = (n, tod, car = 1) => { for (const k in G.key) G.key[k] = 0; G.checkpoint(n); G.enter(G.rides[car]); G.time(tod); hide = false; blur = 0; roll = 0; envK = 0; delete C.fv; C.slip = 0; G.mode = 'foot'; };
const clearLane = (x, dir = 1) => { let k = 0; for (const t of G.traffic) if (t.dir === dir) t.x = ((x + 700 + k++ * 90 + 320) % 1820) - 320; };
// drives the current car along its lane at a fixed speed
const lane = (v, dt) => { const s = W.roadSlope(C.x), l = Math.hypot(1, s); C.x += v / l * dt; C.z = W.roadZ(C.x) + 2.7 * l; C.yaw = Math.atan2(1, W.roadSlope(C.x)); C.st = -(W.roadSlope(C.x + 6) - s) * .5; C.fv = v; C.v = 0; };
const rel = (f, r, u) => { const s = Math.sin(C.yaw), c = Math.cos(C.yaw); return [C.x + s * f - c * r, C.y + u, C.z + c * f + s * r]; }; // forward, right, up from the car
const S = [
  { d: 4, k: 'sea', go: () => { base(9, 0); away(); }, f: u => { const e = ease(u); aim(lerp(1290, 1215, e), lerp(3.2, 62, e * e), lerp(560, 372, e), lerp(1130, 1120, e), lerp(38, 40, e), 0, 46); } },
  { d: 2, go: () => { base(1, 0); P.x = 10.9; P.z = -18.4; P.yaw = 0; G.look(.18, .1); }, pre: () => { G.key.KeyW = 1; }, f: u => aim(P.x - .35 + u * .5, 1.15, P.z - 3.7, 12, 1.3, -9, 44) },
  { d: 2, go: () => { base(1, .0); away(); G.rides[0].car.position.y = -30; }, f: u => { aim(lerp(8.2, 13.3, ease(u)), .62, lerp(-6.4, -7.3, u), 11.2, .62, -10.6, 34); } },
  { d: 2, k: 'car', go: () => { base(6, 0); away(); C.x = 130; clearLane(130); }, sim: dt => lane(34, dt), f: u => { aim(...rel(lerp(7, 4.6, u), -1.5, .55), ...rel(0, 0, .7), 40); blur = .35; } },
  { d: 2, k: 'car', go: () => { base(6, .12); away(); C.x = 575; clearLane(575); }, sim: dt => lane(40, dt), f: u => { aim(...rel(lerp(-26, 14, ease(u)), 24, 9), ...rel(4, 0, 1), 46); blur = .15; } },
  { d: 2, k: 'car', hud: 1, go: () => { base(6, 0); C.x = 975; clearLane(975); G.mode = 'van'; hide = true; }, sim: dt => { lane(50, dt); C.v = 50; G.look(C.yaw, .13); }, f: u => { const a = rel(-6.6, .1, 2.15), b = rel(12, 0, .9); aim(...a, ...b, 68); blur = .8; } },
  { d: 3, sp: .3, k: 'slow', go: () => { base(9, .3, 3); away(); S[6].t = 0; }, sim: dt => { const q = S[6].t += dt, a = -.55 + q * .92, R = 17; C.x = 1072 + Math.sin(a) * R + q * 11; C.z = 292 + Math.cos(a) * R; C.yaw = a + Math.PI / 2 - .62 + .15; C.st = -.5; C.y = W.groundAt(C.x, C.z) + .01; C.fv = 20; C.slip = 9; for (const w of [-.8, .8]) { const p = rel(-1.5, w, .1), s = Math.sin(C.yaw), c = Math.cos(C.yaw); const e = G.puff(...p, [1.15, 1.02, .82], .55, .85); Object.assign(e, { vx: -s * 4 + (Math.random() - .5) * 3 + Math.sin(a) * 3, vy: 1.2 + Math.random() * 2.6, vz: -c * 4 + (Math.random() - .5) * 3 + Math.cos(a) * 3 }); } }, f: u => { const a = lerp(.5, -.25, u); aim(C.x + Math.sin(a) * 6.6, C.y + lerp(.6, 1.25, u), C.z + Math.cos(a) * 6.6, C.x - .3, C.y + .7, C.z, 44); G.rides[3].car.body.rotation.z = -.05; roll = -.04; } },
  { d: 3, k: 'sea', go: () => { base(9, .1); away(); }, f: u => { const e = ease(u); aim(lerp(940, 1030, e), lerp(26, 60, e), lerp(318, 372, e), lerp(985, 1085, e), lerp(0, 45, e), lerp(282, 40, e), 50); } },
  { d: 2, sp: .4, k: 'slow', go: () => { base(9, .15); away(); }, f: u => { const [x, z] = W.SPOTS.net; aim(x - 7.6 + u * .9, .9, z + 5.6, x - 1.2, 2.1, z - .4, 44); } },
  { d: 2, k: 'sea', go: () => { base(8, .2); G.mode = 'bike'; G.Bk.x = 966; G.Bk.z = 256; G.Bk.yaw = 1.5; G.Bk.v = 6; }, sim: () => { G.Bk.v = 6; G.Bk.yaw = 1.5; }, f: u => { const b = G.Bk; aim(b.x + lerp(4.2, 2.6, u), .95, b.z + lerp(2.6, 3.4, u), b.x, 1.15, b.z, 40); } },
  { d: 2, hud: 1, k: 'sea', go: () => { base(9, .3); P.x = 1016; P.z = 303; P.yaw = 1.62; G.look(1.62, .1); }, pre: () => { G.key.KeyW = 1; G.key.ShiftLeft = 1; }, f: u => aim(P.x - 3.7, 1.75, P.z - .9 + u * .3, P.x + 6, 1.25, P.z - .4, 56) },
  { d: 3, k: 'sea', go: () => { base(10, 1); G.items.shirt.got = true; G.mode = 'sit'; }, f: u => { const [x, z] = W.SPOTS.chair; aim(x + lerp(1.9, .9, u), lerp(1.35, 1.2, u), z - lerp(3.6, 3, u), x - 1.1, 1.05, z + 4, 42); } },
  { d: 3, go: () => { base(9, 1); away(); }, sim: (dt, u) => G.time(lerp(1, 2, ease(u))), f: u => { const a = lerp(.35, -.12, u), R = 420; aim(1190 + Math.sin(a) * R, 105, 20 + Math.cos(a) * R, 1190, 72, -20, 50); } },
  { d: 1.5, k: 'club', go: () => { base(9, 2); away(); }, f: u => { const e = ease(u); aim(lerp(1222, 1213, e), lerp(12, 3.4, e), lerp(266, 252, e), 1212, lerp(3, 3.4, e), 234, 54); } },
  { d: 2, sp: .45, k: 'club', go: () => { base(9, 2); P.x = 1212; P.z = 246.6; P.y = .42; P.yaw = .12; G.mode = 'dance'; G.me.root.rotation.set(0, .12, 0); for (const n of G.npcs) if (n.act === 'dance' && n.z > 246 && Math.abs(n.x - 1212) < 3) n.h.root.position.x = n.x = n.x + (n.x > 1212 ? 3.4 : -3.4); }, f: u => { const a = lerp(.75, -.35, u); G.me.root.position.set(1212, .42, 246.6); aim(1212 + Math.sin(a) * 2.9, 1.75, 246.6 + Math.cos(a) * 2.9, 1212, 1.72, 246, 51); } },
  { d: 1.5, k: 'car', go: () => { base(6, 2); away(); C.x = 1030; clearLane(1030); envK = 2.6; }, sim: dt => lane(34, dt), f: u => { aim(...rel(lerp(8.5, 5.4, u), lerp(-2.6, -1.4, u), .75), ...rel(0, .2, .8), 42); blur = .4; } },
  { d: 3, k: 'title', go: () => { base(9, 2); away(); }, f: u => { const e = u; aim(lerp(1235, 1262, e), lerp(34, 74, e), lerp(312, 398, e), 1205, lerp(26, 62, e), 100, 54); } }
];
let t = 0; for (const s of S) { s.at = t; t += s.d; } export const total = t, shots = S;
// sub-steps keep physics and crowds smooth in slow motion
function hud() {
  const m = document.getElementById('map'); cx.save(); cx.globalAlpha = .92; cx.beginPath(); cx.roundRect(44, 664, 370, 210, 14); cx.clip(); cx.drawImage(m, 44, 664, 370, 210); cx.restore();
  cx.shadowColor = '#000a'; cx.shadowBlur = 8; cx.fillStyle = '#fff'; cx.textAlign = 'left'; cx.font = '700 46px Barlow'; cx.fillText(document.getElementById('spd').textContent, 440, 868); cx.textAlign = 'center'; cx.font = '600 34px Barlow'; cx.fillText(document.getElementById('obj').textContent, 960, 868);
  cx.shadowBlur = 0; for (const [y, w, c] of [[172, 330, '#f3a6bd'], [202, 268, '#5fe0bd']]) { cx.fillStyle = '#0007'; cx.fillRect(44, y, w, 16); cx.fillStyle = c; cx.fillRect(44, y, w, 16); }
}
function compose(s, i, n) {
  const T = s.at + i / FPS; cx.globalAlpha = 1; cx.drawImage(G.renderer.domElement, 0, 0, 1920, 1080); { cx.fillStyle = '#000'; cx.fillRect(0, 0, 1920, 138); cx.fillRect(0, 942, 1920, 138); } if (s.hud) hud();
  if (s.k === 'title') { const a = ss(.25, .8, i / FPS); cx.fillStyle = `rgba(4,8,24,${.3 * a})`; cx.fillRect(0, 0, 1920, 1080); cx.globalAlpha = a; cx.textAlign = 'center'; cx.shadowColor = '#ff3f9c'; cx.shadowBlur = 60; cx.fillStyle = '#fff3dc'; cx.font = `${Math.round(380 + i * .28)}px Yellowtail`; cx.fillText('Coral', 960, 600); cx.shadowBlur = 12; cx.shadowColor = '#000c'; cx.globalAlpha = ss(.9, 1.4, i / FPS); cx.font = '600 44px Barlow'; cx.fillText('Your beach day starts now', 960, 725); cx.globalAlpha = 1; cx.shadowBlur = 0; }
  const fade = Math.max(1 - ss(0, .7, T), ss(total - .55, total - .05, T)); if (fade > 0) { cx.fillStyle = `rgba(0,0,0,${fade})`; cx.fillRect(0, 0, 1920, 1080); }
  if (i < 3 && [3, 13].includes(S.indexOf(s))) { cx.fillStyle = `rgba(255,255,255,${[.75, .4, .15][i]})`; cx.fillRect(0, 0, 1920, 1080); }
}
function run(s, i, n, draw) {
  const sp = s.sp || 1, dt = sp / FPS, u = i / Math.max(1, n - 1); s.pre?.(); s.sim?.(dt, u); G.film(() => { s.f(u); apply(); }, { x: look[3], y: 0, z: look[5] }, s.S || (look[1] > 20 ? 260 : 34)); G.tick(dt, draw);
}
const prep = s => { G.film(null); s.go(); s.f(0); for (let i = 0; i < 14; i++) { const o = s.sim; s.sim = null; run(s, 0, 2, i > 11); s.sim = o; } s.go(); s.f(0); };
const send = async n => { const b = await new Promise(r => OUT.toBlob(r, 'image/jpeg', .92)); await fetch('http://localhost:8124/' + n, { method: 'POST', body: b }); };
window.film = async (a, b) => { const T = performance.now(); let c = 0; for (let k = a; k < b; k++) { const s = S[k], n = Math.round(s.d * FPS); prep(s); const jobs = []; for (let i = 0; i < n; i++) { run(s, i, n, true); compose(s, i, n); await send('f' + String(Math.round(s.at * FPS) + i).padStart(5, '0') + '.jpg'); c++; } } return [c, Math.round((performance.now() - T) / c) + ' ms a frame']; };
// a contact sheet of every shot: start, middle, end
window.sheet = async (a = 0, b = S.length) => { const Z = document.createElement('canvas'); Z.width = 1920; Z.height = (b - a) * 360; const z = Z.getContext('2d'); for (let k = a; k < b; k++) { const s = S[k], n = Math.round(s.d * FPS); prep(s); for (let i = 0; i < n; i++) { const w = [2, n >> 1, n - 4].indexOf(i); run(s, i, n, w >= 0); if (w >= 0) { compose(s, i, n); z.drawImage(OUT, w * 640, (k - a) * 360, 640, 360); } } } const bl = await new Promise(r => Z.toBlob(r, 'image/jpeg', .88)); await fetch('http://localhost:8124/sheet' + a + '.jpg', { method: 'POST', body: bl }); return total; };
