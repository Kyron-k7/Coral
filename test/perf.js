// Times real rendered frames (GPU flushed by readPixels). window.PERF holds ms per frame.
import * as W from '/js/world.js';
const G = window.__game; document.getElementById('play').click(); window.__hold = true; window.G = G; document.getElementById('fade')?.remove();
window.S = n => { for (let i = 0; i < n; i++) G.tick(1 / 30, i > n - 3); };
const g = G.renderer.getContext(), px = new Uint8Array(4), R = {}, f = () => { G.tick(1 / 60); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); };
window.at = (n, x, z, y, p = .12) => { G.checkpoint(n); G.P.x = x; G.P.z = z; G.look(y, p); S(12); };
window.van = (n, x) => { at(n, x, W.roadZ(x) + 5, 1.5); const C = G.C; C.x = x; C.z = W.roadZ(x) + 2.7; C.yaw = 1.57; G.P.x = x; G.P.z = C.z + 1.6; S(2); G.hit.KeyE = 1; S(3); G.key.KeyW = 1; S(50); G.key.KeyW = 0; };
for (const [k, go] of Object.entries({ house: () => at(0, -4, -24, 0), shop: () => at(3, 449, 44, .3), road: () => van(2, 200), city: () => van(6, 640), beach: () => at(9, 1012, 262, 1.2), club: () => { G.time(2); G.checkpoint(9); G.time(2); G.P.x = 1212; G.P.z = 252; G.P.y = .5; G.look(3.14, .12); S(12); } })) { go(); for (let i = 0; i < 12; i++) f(); const a = []; for (let i = 0; i < 40; i++) { const t = performance.now(); f(); a.push(performance.now() - t); } a.sort((x, y) => x - y); R[k] = `median ${a[20].toFixed(1)} p90 ${a[36].toFixed(1)} q ${G.q}`; }
export default R;
