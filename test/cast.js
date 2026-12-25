// Line-up close-ups. cast(k): 0 player front, 1 player back, 2 player shirt front, 3 crowd line, 4 crowd faces
const G = window.__game; document.getElementById('play').click(); window.__hold = true; window.G = G; document.getElementById('fade')?.remove(); document.querySelectorAll('.hud').forEach(e => e.style.visibility = 'hidden');
window.S = n => { for (let i = 0; i < n; i++) G.tick(1 / 30, i > n - 3); };
window.shot = (fx, fy, fz, tx, ty, tz) => { const c = G.camera, o = c.lookAt.bind(c), P = G.P; c.lookAt = () => { c.position.set(P.x + fx, P.y + fy, P.z + fz); o(P.x + tx, P.y + ty, P.z + tz); }; S(3); c.lookAt = o; };
window.pose = (n, yaw) => { G.checkpoint(n); G.P.x = 1012; G.P.z = 262; G.P.yaw = yaw; G.look(2.5, .02); S(10); };
window.view = (x, y, z, tx, ty, tz, fov = 45, n = 4, S0 = 40) => { document.getElementById('prompt').style.display = 'none'; G.film(() => { const c = G.camera; c.position.set(x, y, z); c.lookAt(tx, ty, tz); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } }, { x: tx, y: 0, z: tz }, S0); S(n); };
