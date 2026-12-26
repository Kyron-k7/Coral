// Looks at the city's people up close. people('front' | 'back' | 'walk' | 'street' | 'cross')
import * as A from '/js/actors.js'; import { makeCitizen } from '/js/citizens.js';
const G = window.__game; document.getElementById('play').click(); window.__hold = true; document.getElementById('fade')?.remove(); const st = document.createElement('style'); st.textContent = 'body *:not(canvas){color:transparent!important;text-shadow:none!important}'; document.head.append(st); document.querySelectorAll('.hud').forEach(e => e.style.visibility = 'hidden');
G.checkpoint(1); G.setT(.75); const make = makeCitizen, N = 48, row = [];
const view = (x, y, z, tx, ty, tz, fov, n = 4) => { G.film(() => { const c = G.camera; c.position.set(x, y, z); c.lookAt(tx, ty, tz); c.fov = fov; c.updateProjectionMatrix(); }, { x: tx, y: 0, z: tz }, 40); for (let i = 0; i < n; i++) G.tick(1 / 60, i > n - 3); };
window.people = async s0 => { const s = s0.replace(/\d$/, '');
  Object.assign(G.P, { x: -640, z: 30 }); const city = G.npcs.filter(n => n.x < -300);
  if (s === 'street' || s === 'cross') { for (const r of row) r.root.visible = false; city.forEach((n, i) => { n.h.root.visible = true; if (i < 26) { n.x = -622 - i * 1.15; n.z = 13.4 + (i * 7 % 5) * .62; } }); s === 'street' ? view(-615, 1.6, 14.6, -640, 1.2, 14.8, 40, 40) : view(-632, 1.7, 9.6, -636, 1.1, 15, 46, 40); return 1; }
  if (!row.length) for (let i = 0; i < N; i++) { const h = make ? make(i) : A.makeNPC([0, 1, 6, 7][i]); G.scene.add(h.root); row.push(h); }
  for (const n of city) { n.x = -1250; n.h.root.position.x = -1250; } const w = 12;
  row.forEach((h, i) => { h.plain = 1; h.root.visible = true; h.root.position.set(-640 + (i % w - (Math.min(w, N) - 1) / 2) * .82, .0, 2 - Math.floor(i / w) * 1.9); h.root.rotation.y = s === 'back' ? Math.PI : s === 'walk' ? .7 : 0; h.detail(true, true); if (s === 'walk') for (let k = 0; k < 40 + i * 7; k++) h.walk(1 / 30, 1.3); else h.idle(1); });
  const m = /^(front|back|walk)(\d)$/.exec(s0); if (m) { const k = +m[2]; row.forEach((h, i) => { h.root.visible = Math.floor(i / 6) === k; h.root.position.set(-640 + (i % 6 - 2.5) * .92, 0, 0); }); view(-640, 1.15, 5.6, -640, .92, 0, 24, 4); return 1; }
  const rows = Math.ceil(N / w); view(-640, 1.2 + rows * .6, 10.5 + rows * .3, -640, .85, 2 - (rows - 1) * .95, N > 4 ? 44 : 20, 4); return 1; };
