// The start: spawn on the sand, take a bike to the car park, swap to a car. await import('/test/beach.js')
import * as W from '/js/world.js';
const G = window.__game, L = [], T = (r = false) => G.tick(1 / 30, r), P = G.P, C = G.C; document.getElementById('play').click(); window.__hold = true; document.getElementById('fade')?.remove();
const D = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };
export const walk = (x, z, r = 1, max = 900) => { let n = 0; G.key.KeyW = 1; while (Math.hypot(P.x - x, P.z - z) > r && n++ < max) { G.look(Math.atan2(x - P.x, z - P.z), .12); T(); } G.key.KeyW = 0; T(); return n < max; };
export const ride = (x, z, want = 14, r = 2.5) => { let n = 0, mx = 0, lean = 0; while (Math.hypot(C.x - x, C.z - z) > r && n++ < 1500) { const d = D(C.yaw, Math.atan2(x - C.x, z - C.z)); G.key.KeyA = d > .05; G.key.KeyD = d < -.05; G.key.KeyW = C.v < Math.min(want, Math.hypot(C.x - x, C.z - z) * .6 + 2); G.key.KeyS = 0; T(); mx = Math.max(mx, C.v); lean = Math.max(lean, Math.abs(C.lean || 0)); } for (const k of ['KeyA', 'KeyD', 'KeyW']) G.key[k] = 0; let m = 0; G.key.KeyS = 1; while (C.v > .6 && m++ < 200) T(); G.key.KeyS = 0; for (let i = 0; i < 12; i++) T(); return `${n < 1500 ? 'reached' : 'STUCK near'} ${C.x.toFixed(0)},${C.z.toFixed(0)} in ${(n / 30).toFixed(1)} s, top ${(mx * 2.237).toFixed(0)} mph, lean ${(lean * 57.3).toFixed(0)}°`; };
export const E = () => { const p = G.prompt || 'NO PROMPT'; G.hit.KeyE = 1; T(); T(); return p; };
export const day = () => {
  for (let i = 0; i < 20; i++) T(); L.push(`start ${P.x.toFixed(0)},${P.z.toFixed(0)} on sand ${W.onSand(P.x, P.z)}, ${G.mode}`);
  for (const [k, nm] of [['dirt', 'dirt bike'], ['scooter', 'scooter']]) {
    const s = G.rides.find(r => r.sp.name === nm); walk(s.x + 1.1, s.z + .9, .6); L.push(`${nm}: "${E()}" -> ${G.mode}, rider visible ${G.me.root.visible}`); L.push('  ' + ride(k === 'dirt' ? 957 : 954.5, 240)); L.push('  ' + ride(k === 'dirt' ? 954 : 951, 221)); L.push(`  in car park ${W.inLot(C.x, C.z)}, "${E()}" -> ${G.mode}`);
    if (k === 'dirt') { P.x = W.SPOTS.start[0]; P.z = W.SPOTS.start[1]; T(); }
  }
  const s = G.rides[3]; walk(s.x + 1.9, s.z - 3.6, .7); walk(s.x + 1.6, s.z - .5, .5); L.push(`"${E()}" -> ${G.mode}`); G.key.KeyS = 1; for (let i = 0; i < 75; i++) T(); G.key.KeyS = 0; let q = ''; for (const [x, z] of [[955, 223], [943, 218], [941, 200], [941, 135], [960, 122.6]]) q = ride(x, z, 13, 4); L.push('  drove out to the main road: ' + q); return L;
};
export { G, T, L, W, C, P };
