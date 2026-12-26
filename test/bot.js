// Plays the whole day through key input. Run in the page: await import('/test/bot.js')
import * as W from '/js/world.js';
const G = window.__game, L = [], T = () => G.tick(1 / 30, false);
const D = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };
document.getElementById('play').click(); window.__hold = true; window.G = G; document.getElementById('fade')?.remove();
const beachOnly = 0; window.S = n => { for (let i = 0; i < n; i++) G.tick(1 / 30, i > n - 3); };
const walk = (x, z, r = .5, max = 1200) => { const P = G.P; let n = 0; G.key.KeyW = 1; while (Math.hypot(P.x - x, P.z - z) > r && n++ < max) { G.look(Math.atan2(x - P.x, z - P.z), .1); T(); } G.key.KeyW = 0; if (n >= max) die(`STUCK walking to ${x},${z} at ${P.x.toFixed(1)},${P.z.toFixed(1)}`); T(); };
const die = m => { L.push(m); throw Error(L.join('\n')); };
const E = () => { const p = G.prompt; if (!p) die(`NO PROMPT at ${G.P.x.toFixed(1)},${G.P.z.toFixed(1)} stage ${G.stage} ${G.mode}`); G.hit.KeyE = 1; T(); T(); L.push(`"${p}" -> stage ${G.stage}, ${G.mode}`); };
const drive = pts => {
  const C = G.C; let n = 0, bump = 0, mx = 0, wait = 0, backs = 0;
  pts.forEach(([x, z], i) => { const last = i === pts.length - 1; while (Math.hypot(C.x - x, C.z - z) > (last ? 2.5 : 7) && n++ < 6000) { const d = D(C.yaw, Math.atan2(x - C.x, z - C.z)), want = last ? Math.min(14, Math.hypot(C.x - x, C.z - z) * .5 + 1.5) : Math.abs(d) > .35 ? 7 : 24; G.key.KeyA = d > .05; G.key.KeyD = d < -.05; G.key.KeyW = C.v < want; G.key.KeyS = C.v > want + 2; const v = C.v; T(); wait = Math.abs(C.v) < .4 ? wait + 1 : 0; if (wait > 30) { wait = 0; backs++; G.key.KeyW = 0; G.key.KeyS = 1; const l = G.key.KeyA; G.key.KeyA = G.key.KeyD; G.key.KeyD = l; for (let i = 0; i < 55; i++) T(); G.key.KeyS = 0; } mx = Math.max(mx, C.v); if (v - C.v > 2) bump++; } });
  for (const k of ['KeyA', 'KeyD', 'KeyW']) G.key[k] = 0; let m = 0; G.key.KeyS = 1; while (C.v > .6 && m++ < 200) T(); G.key.KeyS = 0; for (let i = 0; i < 20; i++) T();
  L.push(`${n < 6000 ? 'drove' : 'STUCK driving'} to ${C.x.toFixed(0)},${C.z.toFixed(0)} in ${(n / 30).toFixed(0)}s, top ${(mx * 2.237).toFixed(0)} mph, bumps ${bump}, backed up ${backs}, stage ${G.stage}`);
};
const lane = (a, b) => { const r = []; for (let x = a; x <= b; x += 14) r.push([x, W.roadZ(x) + 2.7]); return r; };
const beach = import.meta.url.includes('beach'); if (beach) { G.checkpoint(7); S(3); walk(960, 240); } else {
S(5); G.hit.KeyJ = 1; T(); if (!G.job) die('J did not start the beach day'); G.checkpoint(1); Object.assign(G.P, { x: -4.2, z: -24, y: .6 }); T(); walk(-3, -23); walk(.2, -23); walk(1, -22.2, .4);
walk(3.4, -22); walk(4.6, -20); walk(4.6, -17); walk(5, -13); walk(5, -11.5); walk(8.6, -9.5); walk(13.2, -8.4, .8); walk(13.2, -11.5, .6); E();
drive([[13, -6], [16, 1], ...lane(30, 416), [432, 16], [447, 27], [449, 32]]); E();
const it = G.items; walk(G.P.x, 37.6, .5); walk(452.1, 38); walk(449, 38.6); walk(449, 42); walk(446.6, 43.5); walk(446.4, 46.2, .4); E(); walk(446.8, 51.3); walk(443.4, 51.8, .7); E(); walk(449, 51.8); walk(451.6, 48.4, .5); E(); walk(451.6, 51.6); walk(454.6, 51.2, .9); E(); walk(455.5, 49); walk(455.6, 44); walk(456.8, 43.5, .7); E();
walk(449, 42.4); walk(449, 38.4); walk(G.C.x - 1.8, 37.6, .6); walk(G.C.x - 1.7, G.C.z + 1, .5); E();
G.key.KeyS = 1; for (let i = 0; i < 90; i++) T(); G.key.KeyS = 0;
drive([[462, 27], [476, 20], ...lane(496, 924), [936, 124], [940, 140], [940, 180], [940, 204], [943, 217], [951, 223.5], [958, 224]]); E(); }
{ // out on the far side of a car parked across the way: first show that every way but the car is open, then go round its nose
  const P = G.P, C = G.C, s = [P.x, P.z, P.y], far = []; for (let d = 0; d < 8; d++) { Object.assign(P, { x: s[0], z: s[1], y: s[2], v: 0 }); G.key.KeyW = 1; for (let i = 0; i < 60; i++) { G.look(d * Math.PI / 4, .1); T(); } far.push(Math.hypot(P.x - s[0], P.z - s[1]).toFixed(1)); } G.key.KeyW = 0; Object.assign(P, { x: s[0], z: s[1], y: s[2], v: 0 }); T();
  L.push(`out at ${s[0].toFixed(1)},${s[1].toFixed(1)}, car ${C.x.toFixed(1)},${C.z.toFixed(1)} yaw ${C.yaw.toFixed(2)}, free ways ${far.join('/')}`); if (far.filter(v => v > 3).length < 4) die('TRAPPED beside the car');
  if (s[1] < C.z) { walk(C.x + 4.2, C.z - 2.2, .6); walk(C.x + 4.2, C.z + 3, .6); } }
walk(968, 262); walk(971, 274, .9); E(); walk(966, 266); walk(957.6, 262.6, 1.2); E();
G.key.KeyW = 1; let n = 0; while (G.stage === 8 && n++ < 3000) { const r = G.rings[+document.getElementById('obj').textContent.match(/(\d+) of/)[1]].position, d = D(G.Bk.yaw, Math.atan2(r.x - G.Bk.x, r.z - G.Bk.z)); G.key.KeyA = d > .06; G.key.KeyD = d < -.06; T(); } for (const k of ['KeyA', 'KeyD', 'KeyW']) G.key[k] = 0; (G.stage === 9 ? m => L.push(m) : die)(`rings ${(n / 30).toFixed(0)}s -> stage ${G.stage}`);
n = 0; while (G.Bk.v > 3 && n++ < 200) { G.key.KeyS = 1; T(); } G.key.KeyS = 0; T(); E();
n = 0; G.key.KeyW = 1; while (Math.hypot(G.P.x - G.Tg.x, G.P.z - G.Tg.z) > 8 && n++ < 2000) { G.look(Math.atan2(G.Tg.x - G.P.x, G.Tg.z - G.P.z), .1); T(); } G.key.KeyW = 0; G.hit.KeyE = 1; L.push('photo prompt: ' + G.prompt); G.tick(1 / 30); G.tick(1 / 30); L.push('stage ' + G.stage);
walk(1000, 258, 2, 3000); walk(974.4, 276, .8, 2000); E(); for (let i = 0; i < 420; i++) T(); L.push(`after sunset: stage ${G.stage}, ${G.mode}`); G.tick(1 / 30);
if (!beach) { S(260); L.push('night: tod done, stage ' + G.stage); E(); walk(974.1, 280.7, .3); walk(973.6, 270, 1); walk(976, 262, 1); walk(966, 240, 1); walk(970.4, 230, .8); E(); drive([[985, 224], [1040, 224], [1110, 224], [1160, 230]]); E(); { const G_ = G.P, dir = G_.x < G.C.x ? -1 : 1; walk(G.C.x + dir * 4, G_.z, .6); } walk(G.C.x + (G.P.x < G.C.x ? -4 : 4), 236, 1); walk(1164, 247, 1); walk(1178, 247, 1); walk(1202, 243, 1); walk(1208, 243, 1); E(); S(60); }
export default L;
