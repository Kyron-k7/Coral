// Free roam checks: laps of the loop both ways, taking cars from traffic, abandoned cars going back. await import('/test/roam.js')
import * as W from '/js/world.js';
const G = window.__game, L = [], T = (r = false) => G.tick(1 / 30, r); document.getElementById('play').click(); window.__hold = true; document.getElementById('fade')?.remove();
const D = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; }, C = G.C, P = G.P;
const steer = (dir, want) => { const la = 9 + C.v * .55, x = C.x + dir * la, z = W.roadZ(x) + dir * 2.6, d = D(C.yaw, Math.atan2(x - C.x, z - C.z)); G.key.KeyA = d > .03; G.key.KeyD = d < -.03; G.key.KeyW = C.v < want; G.key.KeyS = C.v > want + 3; };
const stop = () => { for (const k of ['KeyA', 'KeyD', 'KeyW']) G.key[k] = 0; let n = 0; G.key.KeyS = 1; while (C.v > .6 && n++ < 300) T(); G.key.KeyS = 0; for (let i = 0; i < 15; i++) T(); };
const E = () => { const p = G.prompt; G.hit.KeyE = 1; T(); T(); return p; };
export const lap = (car, dir, laps = 1) => {
  G.checkpoint(1); G.hit.KeyJ = 1; T(); G.enter(G.rides[car]); C.x = 0; C.z = W.roadZ(0) + dir * 2.6; C.yaw = dir * Math.PI / 2; C.v = 0; G.mode = 'van';
  let n = 0, wraps = 0, city = 0, jump = 0, min = 0, dist = 0, bump = 0, px = C.x; const rel = G.camera.position.clone(); let last = null, slow = 0;
  while (wraps < laps + 1 && n++ < 9000) { const v = C.v; steer(dir, 24); T(); const dx = C.x - px; px = C.x; const w = Math.abs(dx) > 500; if (w) wraps++; else dist += Math.abs(dx); if (C.x > 990 && C.x < 1500) city++; rel.set(G.camera.position.x - C.x, G.camera.position.y - C.y, G.camera.position.z - C.z); if (last && w) jump = Math.max(jump, rel.distanceTo(last)); last = rel.clone(); if (v - C.v > 3) bump++; if (C.v < 1) slow++; if (wraps === laps && dir * C.x > 0 && dir * C.x < 40 && n > 300) break; }
  L.push(`lap ${dir > 0 ? 'east' : 'west'}: ${(dist / 1000).toFixed(2)} km in ${(n / 30).toFixed(0)} s, crossings ${wraps}, city ${(city / 30).toFixed(0)} s, camera shift at crossing ${jump.toFixed(2)} m, bumps ${bump}, standing ${(slow / 30).toFixed(1)} s, end x ${C.x.toFixed(0)}`); stop();
};
export const jack = () => {
  G.checkpoint(1); G.hit.KeyJ = 1; T(); const names = {}; G.mode = 'foot'; L.push(`free roam: job ${G.job}, objective "${document.getElementById('obj').textContent}"`); const n0 = G.traffic.length, r0 = G.rides.length;
  for (let k = 0; k < 6; k++) {
    const x = [40, 300, 1100, 1250, 560, 1400][k]; P.x = x; P.z = W.roadZ(x) + 2.6; P.y = .1; let n = 0, c = null; while (n++ < 2400) { T(); c = G.traffic.find(q => q.dir > 0 && P.x - q.car.position.x > 0 && P.x - q.car.position.x < 9.5 && q.v < 1); if (c) break; }
    if (!c) { L.push(`no car stopped at ${x}`); continue; } n = 0; G.key.KeyW = 1; while (!(G.prompt || '').startsWith('Take') && n++ < 300) { G.look(Math.atan2(c.car.position.x - P.x, c.car.position.z + 1.4 - P.z), .1); T(); } G.key.KeyW = 0; const p = E(); if (G.mode !== 'van') { L.push(`FAILED at ${x}: ${p}`); continue; }
    const X = C.x; for (let i = 0; i < 200; i++) { steer(1, 16); T(); } const dn = G.driver; stop(); L.push(`${p} at ${x}: drove ${(C.x - X).toFixed(0)} m, driver ${Math.hypot(dn.x - X, dn.z - W.roadZ(dn.x)).toFixed(0)} m away`); E();
  }
  for (const i of G.rides.keys()) if (i > 4 && i < 18) { const r = G.rides[i], q = r.car.position; G.mode = 'foot'; P.x = r.x + Math.cos(r.yaw) * 1.8; P.z = r.z - Math.sin(r.yaw) * 1.8; P.y = r.y; T(); names[(G.prompt || 'none').replace('Drive the ', '')] = (names[(G.prompt || 'none').replace('Drive the ', '')] || 0) + 1; }
  L.push('parked cars offer: ' + JSON.stringify(names)); P.x = 0; P.z = 0; for (let i = 0; i < 1500; i++) T(); L.push(`traffic ${n0} -> ${G.traffic.length}, other cars ${r0} -> ${G.rides.length}`);
};
export { L, T, steer, stop, C, G, W };
