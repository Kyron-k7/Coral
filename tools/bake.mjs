import { load, THREE } from './fbx.mjs';
import fs from 'fs'; import { MeshoptSimplifier as MS } from 'meshoptimizer'; await MS.ready;
const out = {}, V = (x, y, z) => new THREE.Vector3(x, y, z);
const J = ['hips', 'spine', 'head', 'armL', 'foreL', 'armR', 'foreR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];
const map = n => { n = n.replace('Bip01_', ''); const s = n.startsWith('L_') ? 'L' : n.startsWith('R_') ? 'R' : ''; const r = s ? n.slice(2) : n;
  if (n === 'Bip01' || r === 'Pelvis') return [['hips', 1]]; if (r === 'Spine') return [['hips', .5], ['spine', .5]]; if (/^Spine|Clavicle/.test(r)) return [['spine', 1]]; if (r === 'Neck') return [['spine', .5], ['head', .5]];
  if (s) { if (r === 'UpperArm') return [['arm' + s, 1]]; if (/Forearm|Hand|Finger/.test(r)) return [['fore' + s, 1]]; if (r === 'Thigh') return [['leg' + s, 1]]; if (r === 'Calf') return [['shin' + s, 1]]; if (/Foot|Toe/.test(r)) return [['foot' + s, 1]]; } return [['head', 1]]; };
function bake(name, key, keep) {
  const o = load(name); let m; o.traverse(q => { if (q.isSkinnedMesh) m = q; });
  const B = {}; m.skeleton.bones.forEach(b => { B[b.name.replace('Bip01_', '')] = b.getWorldPosition(V()).multiplyScalar(.01); });
  const k = .9 / B.L_Thigh.y; for (const n in B) B[n].multiplyScalar(k);
  // swing the arms from the A-pose down to my rig's rest pose
  const A = {}, piv = {};
  for (const s of ['L', 'R']) { const q = s === 'L' ? 1 : -1, u = B[s + '_UpperArm'], e = B[s + '_Forearm'], h = B[s + '_Hand'];
    const q1 = new THREE.Quaternion().setFromUnitVectors(e.clone().sub(u).normalize(), V(q * .36, -1, 0).normalize()), q2 = new THREE.Quaternion().setFromUnitVectors(h.clone().sub(e).normalize(), V(q * .26, -1, .13).normalize());
    const e2 = e.clone().sub(u).applyQuaternion(q1).add(u); A['arm' + s] = [q1, u, u]; A['fore' + s] = [q2, e, e2]; piv['arm' + s] = u; piv['fore' + s] = e2;
    piv['leg' + s] = B[s + '_Thigh']; piv['shin' + s] = B[s + '_Calf']; piv['foot' + s] = B[s + '_Foot']; }
  piv.hips = V(0, .96, 0); piv.spine = V(0, 1.09, -.005); piv.head = B.Neck;
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
  const bm = m.skeleton.bones.map(b => map(b.name)), verts = new Map(), pos = [], nor = [], uv = [], si = [], sw = [], idx = [], p = V(), n = V(), a = V(), b = V();
  for (const gr of g.groups) { const slot = /opacity/.test(m.material[gr.materialIndex].name) ? 2 : /head/.test(m.material[gr.materialIndex].name) ? 1 : 0;
    for (let t = gr.start; t < gr.start + gr.count; t += 3) {
      if (keep && !keep(slot, [0, 1, 2].map(j => [U.getX(t + j), 1 - U.getY(t + j)]))) continue;
      for (let i = t; i < t + 3; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld).multiplyScalar(.01 * k); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        const w = {}; for (let j = 0; j < 4; j++) { const x = SW.getComponent(i, j); if (x > 0) for (const [bn, f] of bm[SI.getComponent(i, j)]) w[bn] = (w[bn] || 0) + x * f; }
        let e = Object.entries(w).sort((x, y) => y[1] - x[1]).slice(0, 4); const tot = e.reduce((s, x) => s + x[1], 0); e = e.map(x => [x[0], x[1] / tot]);
        const p2 = V(), n2 = V(); for (const [bn, f] of e) { a.copy(p); b.copy(n); const al = A[bn]; if (al) { a.sub(al[1]).applyQuaternion(al[0]).add(al[2]); b.applyQuaternion(al[0]); } p2.addScaledVector(a, f); n2.addScaledVector(b, f); } n2.normalize();
        if (key === 'shirt') p2.addScaledVector(n2, .011);
        const u = U.getX(i), v = U.getY(i), uu = keep ? u : slot ? .5 + u * .5 : u * .5, vv = keep ? v : slot === 1 ? .25 + v * .75 : slot === 2 ? v * .25 : v;
        const K = [...p2.toArray().map(x => Math.round(x * 1e4)), ...n2.toArray().map(x => Math.round(x * 20)), Math.round(uu * 8192), Math.round(vv * 8192)].join();
        let id = verts.get(K); if (id === undefined) { id = verts.size; verts.set(K, id); pos.push(...p2.toArray().map(x => Math.round(x / 2.2 * 32767))); nor.push(...n2.toArray().map(x => Math.round(x * 127)), 0); uv.push(...[uu, vv].map(x => Math.round(Math.min(1, Math.max(0, x)) * 65535)));
          const q = [0, 0, 0, 0], r = [0, 0, 0, 0]; e.forEach(([bn, f], j) => { q[j] = J.indexOf(bn); r[j] = Math.round(f * 255); }); r[0] += 255 - r.reduce((s, x) => s + x); si.push(...q); sw.push(...r); }
        idx.push(id);
      } } }
  const P3 = Float32Array.from(pos, v => v / 32767 * 2.2), far = MS.simplifyWithAttributes(new Uint32Array(idx), P3, 3, Float32Array.from(uv, v => v / 65535), 2, [1.2, 1.2], null, Math.min(idx.length, 1500 * 3), .08, [])[0];
  const c = verts.size, buf = Buffer.concat([new Int16Array(pos), new Uint16Array(uv), new Uint16Array(idx), new Uint16Array(far), new Int8Array(nor), new Uint8Array(si), new Uint8Array(sw)].map(x => Buffer.from(x.buffer)));
  let hy = 0; for (let i = 1; i < pos.length; i += 3) hy = Math.max(hy, pos[i]);
  out[key] = { n: c, i: idx.length, f: far.length, piv: J.map(j => piv[j].toArray().map(x => +x.toFixed(4))), d: buf.toString('base64') }; console.log(key, 'verts', c, 'tris', idx.length / 3, 'far', far.length / 3, 'KB', buf.length >> 10, 'scale', k.toFixed(3), 'height', (hy / 32767 * 2.2).toFixed(3), 'neck', B.Neck.y.toFixed(3));
}
bake('Sports_Male_04', 'me');
bake('Male_Adult_11', 'shirt', (s, t) => { if (s) return false; const [u, v] = [0, 1].map(j => (t[0][j] + t[1][j] + t[2][j]) / 3); return u > .32 && u < .68 || v > .43 && v < .603 && (u < .32 || u > .68); });
bake('Sports_Female_01', 'swimF'); bake('Sports_Male_01', 'swimM'); bake('Male_Adult_01', 'polo'); bake('Female_Party_01', 'tankF'); bake('Female_Party_02', 'dressF'); bake('Male_Adult_11', 'clerk');
fs.writeFileSync(process.argv[2], '// Meshes derived from Microsoft Rocketbox avatars. Copyright (c) 2020 Microsoft, MIT License (see people/LICENSE.txt).\nexport default ' + JSON.stringify(out) + ';\n');
