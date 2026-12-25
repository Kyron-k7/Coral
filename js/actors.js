// People, vehicles, tiger and bicycle. All models face +z.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import PEOPLE from './people-data.js';
import CAR from './car-data.js';
import { clamp, lerp, ss, smin, cap, surfaceNet, noise, canvasTex, pbr, fbm, Batch, uT } from './util.js';

const col = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ------------------------------------------------------------------ people
const BONES = [ // name, parent, x,y,z
  ['hips', -1, 0, .96, 0], ['spine', 0, 0, 1.08, 0], ['head', 1, 0, 1.53, 0],
  ['armL', 1, .2, 1.41, 0], ['foreL', 3, .285, 1.15, 0], ['armR', 1, -.2, 1.41, 0], ['foreR', 5, -.285, 1.15, 0],
  ['legL', 0, .1, .9, 0], ['shinL', 7, .105, .52, .01], ['footL', 8, .11, .08, -.02],
  ['legR', 0, -.1, .9, 0], ['shinR', 10, -.105, .52, .01], ['footR', 11, -.11, .08, -.02]];

function prims(f) {
  const sh = f ? .86 : 1, a = f ? .8 : 1, w = f ? .86 : 1, p = [], add = (...q) => p.push(q);
  add(-.065, .95, 0, .065, .95, 0, f ? .13 : .122, f ? .13 : .122, 0, 1, .88);
  add(0, 1.02, .005, 0, 1.2, .012, .125 * w, .13 * w, 1, 1.18, .85);
  add(-.075 * sh, 1.33, 0, .075 * sh, 1.33, 0, .128 * w, .128 * w, 1, 1, .86);
  add(-.13 * sh, 1.42, -.012, .13 * sh, 1.42, -.012, .066, .066, 1);
  for (const s of [1, -1]) {
    const L = s > 0;
    add(s * .072, f ? 1.3 : 1.345, f ? .085 : .062, s * .078, f ? 1.29 : 1.34, f ? .09 : .062, f ? .068 : .07, f ? .068 : .07, 1);
    add(s * .1 * sh, 1.18, -.02, s * .142 * sh, 1.36, -.02, .05, .068 * w, 1);
    add(s * .025, 1.515, -.02, s * .15 * sh, 1.445, -.018, .046 * w, .045 * w, 1);
    add(s * .198 * sh, 1.405, -.008, s * .215 * sh, 1.35, -.006, .064 * a, .06 * a, L ? 3 : 5);
    add(s * .2 * sh, 1.4, 0, s * .283, 1.15, 0, .054 * a, .042 * a, L ? 3 : 5);
    add(s * .283, 1.15, 0, s * .302, 1.08, .008, .042 * a, .045 * a, L ? 4 : 6);
    add(s * .302, 1.08, .008, s * .34, .925, .03, .045 * a, .027, L ? 4 : 6);
    add(s * .345, .895, .032, s * .362, .835, .042, .034, .033, L ? 4 : 6, .75, 1.1);
    add(s * .362, .825, .042, s * .362, .77, .056, .026, .02, L ? 4 : 6, .8, 1.35);
    add(s * .342, .88, .058, s * .345, .825, .088, .014, .011, L ? 4 : 6);
    add(s * .095, .9, 0, s * .105, .53, .012, f ? .094 : .09, .056, L ? 7 : 10);
    add(s * .07, .94, -.055, s * .075, .89, -.058, .088, .08, 0);
    add(s * .105, .52, .014, s * .11, .1, -.012, .053, .034, L ? 8 : 11);
    add(s * .107, .42, -.022, s * .109, .28, -.026, .046, .034, L ? 8 : 11);
    add(s * .11, .05, -.045, s * .122, .034, .125, .043, .03, L ? 9 : 12, 1.05, 1);
  }
  add(0, 1.45, -.012, 0, 1.58, .008, f ? .047 : .058, f ? .044 : .055, 2);
  add(0, 1.7, -.014, 0, 1.69, -.005, .097, .095, 2, .84, 1.04);
  add(0, 1.65, .03, 0, 1.597, .052, .066, f ? .036 : .043, 2, .95, 1);
  add(0, 1.682, .088, 0, 1.645, .106, .0075, .0115, 2); add(-.012, 1.642, .096, .012, 1.642, .096, .007, .007, 2);
  for (const s of [1, -1]) { add(s * .034, 1.612, .018, s * .022, 1.594, .05, f ? .03 : .038, f ? .026 : .03, 2); add(s * .044, 1.655, .052, s * .05, 1.65, .035, .026, .024, 2); }
  add(-.036, 1.699, .074, .036, 1.699, .074, .014, .014, 2);
  add(-.014, 1.6135, .086, .014, 1.6135, .086, .0085, .0085, 2);
  add(.081, 1.665, -.008, .083, 1.64, -.004, .017, .012, 2, .5, 1.3); add(-.081, 1.665, -.008, -.083, 1.64, -.004, .017, .012, 2, .5, 1.3);
  return p;
}
const uni = (ps, x, y, z, k = .045) => { let d = 9; for (const p of ps) { const e = cap(p, x, y, z); d = e - d > k ? d : smin(d, e, p[8] === 2 ? lerp(k, .024, ss(1.53, 1.61, y)) : k); } return d; };
const smax = (a, ...r) => r.reduce((m, v) => -smin(-m, -v, .014), a);

const camo = canvasTex(256, 256, (c, w) => { c.fillStyle = '#8f8263'; c.fillRect(0, 0, w, w); const id = c.getImageData(0, 0, w, w), P = [[92, 82, 55], [62, 60, 42], [140, 128, 98], [48, 42, 32]]; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / w; P.forEach((q, k) => { if (fbm(u + k * .3, v + k * .17, 6, 3) > .57 + k * .012) id.data.set(q, (y * w + x) * 4); }); } c.putImageData(id, 0, 0); }, [.5, .5]);
const floral = canvasTex(512, 512, (c, w) => {
  c.fillStyle = '#17181c'; c.fillRect(0, 0, w, w); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const x = r() * w, y = r() * w, R = 26 + r() * 34, a0 = r() * 6.3, k = i % 3, g = 150 + r() * 90 | 0;
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, w], [0, -w]]) {
      c.save(); c.translate(x + ox, y + oy); c.rotate(a0); c.fillStyle = c.strokeStyle = `rgb(${g},${g - 4},${g - 14})`;
      if (k) for (let j = 0; j < 7; j++) { c.save(); c.translate(0, -R + j * R * .32); for (const q of [-1, 1]) { c.save(); c.rotate(q * .9); c.beginPath(); c.ellipse(0, -R * .3, R * .07, R * .34 * (1 - j * .07), 0, 0, 7); c.fill(); c.restore(); } c.restore(); }
      else for (let j = 0; j < 5; j++) { c.rotate(1.2566); c.beginPath(); c.ellipse(0, -R * .5, R * .27, R * .46, 0, 0, 7); c.fill(); c.fillStyle = '#55555a'; c.fillRect(-1, -R * .8, 2, R * .6); c.fillStyle = `rgb(${g},${g - 4},${g - 14})`; }
      c.restore();
    }
  }
}, [.55, .55]);
const weave = pbr(128, .06, (u, v) => { const h = .5 + .25 * Math.sin(u * 50.265) + .25 * Math.sin(v * 50.265); return [1, 1, 1, h * .4, .9]; }, .6);

// o: {f, cell, skin, hair, top:'tank'|'tee'|'shirt'|'bikini'|'none', topC, botC, bot:'shorts'|'brief', cap, capC, tex}
export function humanParts(o) {
  const B = prims(o.f), cell = o.cell || .022, skin = col(o.skin || 0xc08a68), hairC = col(o.hair || 0x2a1c12), parts = [];
  const torso = B.filter(p => p[8] < 2), legs = B.filter(p => p[8] === 0 || p[8] === 7 || p[8] === 10 || p[8] === 1 && p[1] < 1.1), arms = B.filter(p => p[8] === 3 || p[8] === 5), feet = B.filter(p => [8, 9, 11, 12].includes(p[8]));
  const wr = (x, y, z) => .0035 * Math.sin(y * 46 + x * 25 + Math.sin(z * 30) * 2) + .0025 * Math.sin(x * 60 - y * 22);
  const add = (name, sdf, mn, mx, cf, c = cell) => {
    if (o.only && o.only !== name) return;
    const g = surfaceNet(sdf, mn, mx, c), p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = cf(x, y, z), b = new Array(13).fill(9);
      C.set(q, i * 3); const a = Math.atan2(x, -z); uv[i * 2] = Math.abs(x) > .2 && y > .75 ? z * 1.2 + x : a * .16; uv[i * 2 + 1] = y;
      for (const r of B) b[r[8]] = Math.min(b[r[8]], cap(r, x, y, z));
      const m = Math.min(...b), w = b.map((d, j) => [Math.exp(-(d - m) * 42), j]).sort((s, t) => t[0] - s[0]).slice(0, 4), t = w.reduce((s, e) => s + e[0], 0);
      w.forEach((e, j) => { si[i * 4 + j] = e[1]; sw[i * 4 + j] = e[0] / t; });
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    parts.push([name, g]);
  };
  const dark = mix(skin, [.25, .08, .05], .35);
  const headP = B.filter(p => p[8] < 3), skinC = (x, y, z) => {
    let c = mix(skin, [skin[0] * 1.05, skin[1] * .82, skin[2] * .75], noise(x * 14 + 40, y * 14 + z * 9 + 40) * .7);
    if (!o.f && y > 1.52 && y < 1.66) c = mix(c, hairC, .34 * ss(1.54, 1.585, y) * ss(-.02, .03, z) * ss(1.65, 1.625, y + (z > .08 ? .02 - Math.min(.02, Math.abs(x)) : 0)));
    if (Math.abs(y - 1.6135) < .0075 && Math.abs(x) < .024 && z > .08) c = Math.abs(y - 1.6135) < .0022 ? [.16, .06, .05] : mix(skin, [.42, .13, .1], .55);
    if (o.bot === 'brief' && y < 1.02 && y > .84 + Math.abs(x) * .55) c = col(o.botC);
    if (o.top === 'bikini' && y > 1.25 && y < 1.345 && (z > .05 || y < 1.285) && Math.abs(x) < .19) c = col(o.topC);
    if (Math.abs(y - 1.7015 + Math.abs(x) * .06) < .0055 && z > .055 && Math.abs(x) > .015 && Math.abs(x) < .054) c = hairC;
    return y < .1 && o.shoe === undefined ? mix(c, dark, .3) : c;
  };
  add('skin', (x, y, z) => uni(B, x, y, z) + .035 * ss(1.5, 1.53, y), [-.43, -.02, -.2], [.43, 1.53, .2], skinC); // neck tucks under the head mesh
  add('skin', (x, y, z) => uni(headP, x, y, z) + .025 * ss(1.5, 1.475, y), [-.12, 1.47, -.16], [.12, 1.82, .16], skinC, cell < .02 ? .0062 : .0125);
  if (o.shoe !== undefined) add('cloth', (x, y, z) => Math.max(uni(feet, x, y, z) - .013, y - .1, -y - .002), [-.2, -.02, -.13], [.2, .13, .2], (x, y) => y < .022 ? [.8, .78, .74] : col(o.shoe));
  if (o.bot === 'shorts') add('shorts', (x, y, z) => Math.max(uni(legs, x, y, z, .06) - .017 - .022 * ss(.85, .5, y) - wr(x, y, z), y - 1.0, .55 - y), [-.27, .5, -.22], [.27, 1.05, .2], () => o.tex ? [1, 1, 1] : col(o.botC));
  if (o.top === 'tank') add('top', (x, y, z) => {
    const d = uni(torso, x, y, z) - .013 - .026 * ss(1.16, .97, y) - wr(x, y, z), ax = Math.abs(x);
    return smax(d, .905 - y, .088 - Math.hypot((ax - .213) * 1.15, (y - 1.415) * .72, z * .6), .1 - Math.hypot(x, (y - 1.53) * .72, (z - .03) * .8));
  }, [-.32, .87, -.25], [.32, 1.55, .25], () => col(o.topC), cell < .02 ? .0088 : cell);
  if (o.top === 'tee' || o.top === 'shirt') add('top', (x, y, z) => {
    const d = smin(uni(torso, x, y, z) - .021 - .036 * ss(1.24, 1.0, y), uni(arms, x, y, z) - .021, .05) - wr(x, y, z), ax = Math.abs(x);
    return smax(d, .9 - y, ax > .19 ? 1.235 - y + (ax - .28) * .3 : -9, .075 - Math.hypot(x, (y - 1.545) * .8, z - .015), o.top === 'shirt' && z > 0 ? (.012 + ss(1.2, 1.5, y) * .05) - ax : -9);
  }, [-.36, .85, -.26], [.36, 1.55, .26], () => o.tex ? [1, 1, 1] : col(o.topC), cell < .02 ? .0088 : cell);
  const hd = (x, y, z) => cap([0, 1.7, -.014, 0, 1.69, -.005, .097, .095, 2, .84, 1.04], x, y, z);
  if (o.cap) add('cap', (x, y, z) => Math.min(Math.max(hd(x, y, z) - .017, 1.684 + .04 * ss(-.04, .07, z) - y), Math.max(Math.hypot(x / .085, (z + .125) / .085) - 1, Math.abs(y - 1.692 - (z + .1) * .25 + x * x * 2.4) - .006) * .06), [-.12, 1.62, -.25], [.12, 1.85, .14], (x, y, z) => z < -.03 && y > 1.69 || z < -.1 ? col(0x77757a) : col(0x1d1c1f), Math.min(cell, .011));
  add('hair', (x, y, z) => { const long = o.f ? cap([0, 1.68, -.05, 0, 1.5, -.075, .08, .05, 2], x, y, z) : 9; return Math.max(Math.min(hd(x, y, z) - (o.cap ? .006 : .02), long) - .004 * Math.sin(x * 160) * Math.sin(y * 40), (o.f ? 1.4 : 1.615) - y, z - lerp(-.02, .085, ss(1.68, 1.74, y))); }, [-.13, 1.4, -.17], [.13, 1.85, .14], () => hairC, Math.min(cell, .016));
  if (o.only) return parts;
  const eye = []; for (const s of [-1, 1]) for (const [r, z, c] of [[.0125, .0815, [.66, .62, .58]], [.0072, .0885, [.09, .05, .03]]]) {
    const g = new THREE.SphereGeometry(r, 8, 6).scale(1.15, .62, 1).translate(s * .0315, 1.679, z), n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array(n).fill(c).flat(), 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array(n).fill([2, 0, 0, 0]).flat(), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array(n).fill([1, 0, 0, 0]).flat(), 4)); eye.push(g);
  }
  parts.push(['hair', mergeGeometries(eye)]);
  return parts;
}
export class Human {
  constructor(parts, mats, BN = BONES) {
    this.root = new THREE.Group(); this.b = {}; this.ph = Math.random() * 6; this.mesh = {};
    const bones = BN.map(([n, p, x, y, z]) => { const b = new THREE.Bone(); const q = p < 0 ? [0, 0, 0] : BN[p].slice(2); b.position.set(x - q[0], y - q[1], z - q[2]); b.name = n; this.b[n] = b; return b; });
    BN.forEach(([, p], i) => { if (p >= 0) bones[p].add(bones[i]); });
    this.root.add(bones[0]); this.root.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones);
    for (const [n, g] of parts) {
      const m = new THREE.SkinnedMesh(g, mats[n] || mats.all); m.bind(sk, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.6); this.root.add(m); (this.mesh[n] ??= []).push(m);
    }
    this.w = 0; this.stand(0);
  }
  stand(t) {
    const b = this.b, q = Math.sin(t * 1.6 + this.ph) * .02;
    for (const k in b) b[k].rotation.set(0, 0, 0);
    b.hips.position.y = .96; b.armL.rotation.set(.05 + q, 0, -.2); b.armR.rotation.set(.05 - q, 0, .2); b.foreL.rotation.x = b.foreR.rotation.x = -.22; b.spine.rotation.x = q; b.head.rotation.x = -q;
  }
  walk(dt, speed) {
    this.w = lerp(this.w, clamp(speed / 1.5), 1 - Math.exp(-dt * 10)); const run = ss(3.3, 6.2, speed), w = this.w, b = this.b;
    this.ph += dt * Math.min(3.2 + speed * 2.1, 4.7 + speed * 1.6) * (w > .02 ? 1 : 0); this.stand(uT.value);
    if (w < .02) return;
    const s = Math.sin(this.ph), c = Math.cos(this.ph), A = lerp(.42 + Math.min(speed, 3) * .06, .92, run) * w, K = lerp(.75, 1.5, run) * w, R = lerp(.38, .8, run) * w;
    b.legL.rotation.x = -s * A - run * .15; b.legR.rotation.x = s * A - run * .15;
    b.shinL.rotation.x = Math.max(0, c + .15) * K + .06; b.shinR.rotation.x = Math.max(0, -c + .15) * K + .06;
    b.footL.rotation.x = -s * .2 * w; b.footR.rotation.x = s * .2 * w;
    b.armL.rotation.x = s * R; b.armR.rotation.x = -s * R; b.foreL.rotation.x = -.25 - run * 1.2 + Math.min(0, s) * .3; b.foreR.rotation.x = -.25 - run * 1.2 + Math.min(0, -s) * .3;
    b.spine.rotation.set(.04 + run * .16, s * .09 * w, 0); b.hips.rotation.y = -s * .08 * w; b.head.rotation.x = -run * .12; b.hips.position.y = .96 - .02 * w + Math.abs(c) * lerp(.02, .05, run) * w;
  }
  sit(h = .42, recline = 0, legs = 1.45) {
    this.stand(0); const b = this.b; b.hips.position.y = h + .1; b.hips.rotation.x = -recline; b.legL.rotation.x = b.legR.rotation.x = -legs + recline; b.legL.rotation.y = .12; b.legR.rotation.y = -.12;
    b.shinL.rotation.x = b.shinR.rotation.x = legs > 1.3 ? 1.4 : .15; b.armL.rotation.set(-.55, 0, -.1); b.armR.rotation.set(-.55, 0, .1); b.foreL.rotation.x = b.foreR.rotation.x = -.7;
  }
  bike(ph) {
    this.stand(0); const b = this.b, L = Math.sin(ph) * .33, R = -L; b.hips.position.y = 1.0; b.hips.rotation.x = .12; b.spine.rotation.x = .18; b.head.rotation.x = -.2;
    b.legL.rotation.x = -1.05 + L; b.legR.rotation.x = -1.05 + R; b.shinL.rotation.x = 1.15 - L * .9; b.shinR.rotation.x = 1.15 - R * .9;
    b.armL.rotation.set(-.44, 0, .01); b.armR.rotation.set(-.44, 0, -.01); b.foreL.rotation.set(-.795, 0, -.3); b.foreR.rotation.set(-.795, 0, .3);
  }
  dance(t, k = 0) { // 124 bpm, four moods
    this.stand(0); const b = this.b, q = t * 124 / 60 * Math.PI + (k % 3) * .12, u = Math.abs(Math.sin(q)), s = Math.sin(q), h = Math.sin(q / 2), m = k % 4;
    b.hips.position.y = .96 - .055 * u; b.hips.position.x = h * .05; b.hips.rotation.set(.02, h * .22, s * .06); b.spine.rotation.set(.06 + u * .07, -h * .3, -s * .09); b.head.rotation.set(-.05 + u * .16, h * .2, 0);
    b.legL.rotation.set(-.12 - u * .26 * (h > 0 ? 1.5 : .6), 0, .07 - h * .05); b.legR.rotation.set(-.12 - u * .26 * (h < 0 ? 1.5 : .6), 0, -.07 - h * .05); b.shinL.rotation.x = .2 + u * .42 * (h > 0 ? 1.5 : .6); b.shinR.rotation.x = .2 + u * .42 * (h < 0 ? 1.5 : .6);
    if (m === 0) { b.armL.rotation.set(-2.6 - s * .25, 0, .28 + h * .2); b.armR.rotation.set(-2.6 + s * .25, 0, -.28 + h * .2); b.foreL.rotation.x = b.foreR.rotation.x = -.35 - u * .3; }
    else if (m === 1) { b.armL.rotation.set(-.55 + s * .35, 0, .12); b.armR.rotation.set(-.55 - s * .35, 0, -.12); b.foreL.rotation.set(-1.5 - s * .3, 0, -.4); b.foreR.rotation.set(-1.5 + s * .3, 0, .4); }
    else if (m === 2) { b.armR.rotation.set(-2.85 + u * .35, 0, -.12); b.foreR.rotation.x = -.2 - u * .45; b.armL.rotation.set(-.3 + h * .3, 0, .1); b.foreL.rotation.x = -1.1; }
    else { b.armL.rotation.set(-.8 - h * .5, 0, .55 + h * .3); b.armR.rotation.set(-.8 + h * .5, 0, -.55 + h * .3); b.foreL.rotation.set(-1.2 + h * .4, 0, 0); b.foreR.rotation.set(-1.2 - h * .4, 0, 0); }
  }
  detail(near, shadow) { for (const k in this.mesh) for (const m of this.mesh[k]) { if (this.far) m.geometry = near ? this.near : this.far; m.castShadow = shadow; } }
  swim(ph) { this.stand(0); const b = this.b; b.hips.rotation.x = 1.35; b.hips.position.y = 1.32; b.head.rotation.x = -.8; b.armL.rotation.x = -3 + Math.sin(ph) * 1.3; b.armR.rotation.x = -3 - Math.sin(ph) * 1.3; b.legL.rotation.x = Math.sin(ph * 3) * .25; b.legR.rotation.x = -b.legL.rotation.x; }
}
const CAP = [0, 1.712, .012]; // where the cap sits on the scanned head
const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.FrontSide, ...o });
// Realistic bodies: Microsoft Rocketbox avatars (MIT, see people/LICENSE.txt), refitted to the rig above.
const geo = {}, tex = {};
const unpack = k => {
  if (geo[k]) return geo[k];
  const { n, i, f, piv, d } = PEOPLE[k], s = atob(d), u8 = new Uint8Array(s.length); for (let q = 0; q < s.length; q++) u8[q] = s.charCodeAt(q);
  let o = 0; const take = (T, c) => { const a = new T(u8.buffer.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += c * T.BYTES_PER_ELEMENT; return a; }, g = new THREE.BufferGeometry();
  const p = Float32Array.from(take(Int16Array, n * 3), v => v / 32767 * 2.2); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(take(Uint16Array, n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(take(Uint16Array, i), 1)); const fi = new THREE.BufferAttribute(take(Uint16Array, f), 1);
  g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, n * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, n * 4), 4, true));
  const far = new THREE.BufferGeometry(); for (const a in g.attributes) far.setAttribute(a, g.attributes[a]); far.setIndex(fi);
  return geo[k] = { g, far, bones: BONES.map(([b, q], x) => [b, q, ...piv[x]]) };
};
const CAST = [['polo', 'polo', 1], ['tankF', 'tankF', 1], ['swimM', 'swimM1'], ['swimF', 'swimF1'], ['swimM', 'swimM2'], ['swimF', 'swimF2'], ['clerk', 'clerk'], ['dressF', 'dressF', 1], ['swimF', 'swimF3'], ['swimM', 'swimM3']];
export async function loadPeople() {
  const L = new THREE.TextureLoader(), get = async (n, c) => { const t = tex[n] = await L.loadAsync(`people/${n}.webp`); if (c) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; };
  await Promise.all([...['me', 'shirt', ...CAST.map(c => c[1])].map(n => get(n, 1)), get('me-n'), get('shirt-n')]);
}
export function makePlayer() {
  const me = unpack('me'), sh = unpack('shirt');
  const mats = { body: new THREE.MeshStandardMaterial({ map: tex.me, normalMap: tex['me-n'], roughness: .72 }), shirt: new THREE.MeshStandardMaterial({ map: tex.shirt, normalMap: tex['shirt-n'], roughness: .88, side: THREE.DoubleSide, alphaTest: .5 }), cap: S({ normalMap: weave.normalMap, roughness: .9 }) };
  // tuck the hair under the cap, and slim the body where the shirt covers it
  const p = me.g.attributes.position, nr = me.g.attributes.normal, uv = me.g.attributes.uv, slim = me.g.clone(), sp = slim.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (y > 1.68 && uv.getX(i) > .5) { const r = Math.hypot(x / .089, (y - CAP[1]) / .108, (z - CAP[2]) / .109), f = 1 + (Math.min(1, 1 / r) - 1) * ss(1.695, 1.735, y - z * .15); x *= f; y = CAP[1] + (y - CAP[1]) * f; z = CAP[2] + (z - CAP[2]) * f; p.setXYZ(i, x, y, z); }
    const k = (Math.abs(x) > .19 ? ss(1.17, 1.23, y) : ss(.93, .99, y)) * ss(1.5, 1.45, y) * .014; sp.setXYZ(i, x - nr.getX(i) * k, y - nr.getY(i) * k, z - nr.getZ(i) * k);
  }
  const cap = humanParts({ cell: .0135, cap: true, only: 'cap' })[0][1]; cap.translate(0, -1.7, 0).scale(1.05, 1.02, 1.03).translate(...CAP);
  const h = new Human([['body', me.g], ['shirt', sh.g], ['cap', cap]], mats, me.bones); h.mesh.shirt[0].visible = false; h.wear = v => { h.mesh.shirt[0].visible = v; h.mesh.body[0].geometry = v ? slim : me.g; };
  return h;
}
const npcMat = {};
export function makeNPC(i) {
  const [k, t, two] = CAST[i % CAST.length], q = unpack(k);
  npcMat[t] ??= new THREE.MeshStandardMaterial({ map: tex[t], roughness: .75, ...(two ? { side: THREE.DoubleSide, alphaTest: .45 } : {}) });
  const h = new Human([['all', q.g]], { all: npcMat[t] }, q.bones); h.near = q.g; h.far = q.far; return h;
}

// ------------------------------------------------------------------ tiger
export class Tiger {
  constructor() {
    const P = [], a = (...q) => P.push(q);
    a(0, .72, -.55, 0, .76, .1, .2, .215, 0, .85, 1); a(0, .76, .1, 0, .8, .5, .215, .19, 0, .85, 1); a(0, .68, -.3, 0, .68, .3, .19, .2, 0, .8, 1);
    a(0, .82, .5, 0, .95, .78, .15, .13, 1); a(0, .97, .84, 0, .96, .9, .135, .125, 1); a(0, .915, .97, 0, .9, 1.06, .078, .06, 1); a(.09, 1.09, .8, .095, 1.1, .8, .04, .04, 1); a(-.09, 1.09, .8, -.095, 1.1, .8, .04, .04, 1);
    for (const s of [1, -1]) { a(s * .1, .72, .45, s * .12, .4, .42, .12, .07, s > 0 ? 2 : 3); a(s * .12, .4, .42, s * .12, .08, .44, .066, .05, s > 0 ? 2 : 3); a(s * .12, .055, .45, s * .12, .045, .54, .055, .05, s > 0 ? 2 : 3); a(s * .1, .7, -.5, s * .12, .42, -.48, .15, .075, s > 0 ? 4 : 5); a(s * .12, .42, -.48, s * .12, .08, -.56, .062, .048, s > 0 ? 4 : 5); a(s * .12, .055, -.55, s * .12, .045, -.46, .053, .048, s > 0 ? 4 : 5); }
    a(0, .78, -.7, 0, .5, -1.02, .042, .036, 6); a(0, .5, -1.02, 0, .42, -1.3, .036, .034, 6); a(0, .42, -1.3, 0, .55, -1.46, .034, .03, 6);
    const J = [[-1, 0, .7, 0], [0, 0, .82, .5], [0, .1, .7, .45], [0, -.1, .7, .45], [0, .1, .7, -.5], [0, -.1, .7, -.5], [0, 0, .78, -.7]];
    const g = surfaceNet((x, y, z) => uni(P, x, y, z, .09), [-.32, -.02, -1.55], [.32, 1.2, 1.18], .021), p = g.attributes.position, n = p.count, C = [], si = [], sw = [];
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), head = z > .72, belly = ss(.66, .52, y) * (Math.abs(z) < .6 ? 1 : 0) * ss(.16, .05, Math.abs(x));
      let c = mix(col(0xb8672a), col(0xe8dcc8), Math.max(belly, y < .4 ? .45 : 0, head && (y < .92 || z > .98) ? .85 : 0, head && Math.abs(x) > .09 ? .5 : 0));
      const st = head ? Math.sin((Math.hypot(x, (y - .9)) * 62)) * (z < .98 ? 1 : 0) : Math.sin(((y < .5 && Math.abs(z) > .3) ? y * 48 : z * 38 + Math.sin(y * 9) * 1.4 + Math.abs(x) * 9) + noise(y * 9 + 50, z * 7 + 50) * 3.4);
      c = mix(c, [.018, .013, .01], ss(.42, .68, st) * (belly > .5 ? .35 : 1));
      if (z > 1.1 && y > .91) c = [.32, .1, .08];
      if (head && z > .96 && Math.abs(y - .99) < .02 && Math.abs(Math.abs(x) - .05) < .018) c = [.02, .02, .01];
      C.push(...c); const b = Array(7).fill(9); for (const r of P) b[r[8]] = Math.min(b[r[8]], cap(r, x, y, z));
      const m = Math.min(...b), w = b.map((d, j) => [Math.exp(-(d - m) * 24), j]).sort((s, t) => t[0] - s[0]).slice(0, 4), t = w.reduce((s, e) => s + e[0], 0); w.forEach(e => { si.push(e[1]); sw.push(e[0] / t); });
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    this.root = new THREE.Group(); this.b = J.map(() => new THREE.Bone()); J.forEach(([q, x, y, z], i) => { const o = q < 0 ? [0, 0, 0, 0] : J[q]; this.b[i].position.set(x - o[1], y - o[2], z - o[3]); if (q >= 0) this.b[q].add(this.b[i]); });
    this.root.add(this.b[0]); this.root.updateMatrixWorld(true); const m = new THREE.SkinnedMesh(g, S({ roughness: .85 })); m.bind(new THREE.Skeleton(this.b), new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .7, 0), 2); this.root.add(m); this.ph = 0;
  }
  walk(dt, v) { this.ph += dt * v * 4.4; const s = Math.sin(this.ph), c = Math.cos(this.ph), a = Math.min(v, 1) * .42, b = this.b; b[2].rotation.x = s * a; b[3].rotation.x = -s * a; b[4].rotation.x = -c * a; b[5].rotation.x = c * a; const t = performance.now() / 1000; b[1].rotation.set(.12 + Math.sin(t * .7) * .1, Math.sin(t * .5) * .35, 0); b[6].rotation.set(.1, Math.sin(t * 1.3) * .5, 0); b[0].position.y = .7 + Math.abs(s) * a * .04; }
}

// ------------------------------------------------------------------ vehicles
const M = {
  glass: S({ color: 0x0a0d10, roughness: .06, metalness: .2, envMapIntensity: 1.5 }), dark: S({ color: 0x121314, roughness: .7 }), rub: S({ color: 0x151515, roughness: .92 }), chrome: S({ color: 0xb9bcc0, roughness: .22, metalness: .95 }),
  head: S({ color: 0xe8eef2, roughness: .08, metalness: .3, emissive: 0xfff2d8, emissiveIntensity: .35 }), tail: S({ color: 0x7a0a0c, roughness: .12, emissive: 0xff1408, emissiveIntensity: .03, map: canvasTex(64, 64, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.fillStyle = '#b0a0a0'; for (let i = 0; i < 8; i++) c.fillRect(0, i * 8, w, 3); }, [.12, .12]) }), plate: S({ color: 0xdedccf, roughness: .5 }), amber: S({ color: 0xc8641a, roughness: .2 })
};
export const lamps = { head: [M.head], tail: [M.tail] };
const label = (t, w, h, bg, fg, sz) => S({ roughness: .45, map: canvasTex(w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = `900 ${sz}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h * .56); if (sz < 90) { c.font = '700 20px Arial'; c.fillStyle = '#c4553a'; c.fillText('SUNSHINE COAST', w / 2, 18); } }) });
M.tag = label('CK7 4VN', 256, 128, '#ece8d8', '#1d5a4a', 58); M.badge = label('BURRO', 512, 110, '#d9dad6', '#1a1a1c', 96);
const dirt = pbr(256, 1.6, (u, v) => { const n = fbm(u, v, 4, 5), d = ss(.52, .72, n) * .35; return [1 - d * .5, 1 - d * .6, 1 - d * .75, n * .02, clamp(.3 + d + fbm(u + .5, v, 16, 3) * .12)]; }, .3);
const cached = {};
const paint = (c, r, met) => cached[c + r] ??= new THREE.MeshPhysicalMaterial({ color: c, vertexColors: true, roughness: 1, roughnessMap: dirt.roughnessMap, map: r ? dirt.map : null, metalness: met, clearcoat: r ? .35 : .9, clearcoatRoughness: r ? .35 : .06 });
const TYPES = { // [z,y0,belt,roof,halfW,roofHalfW,segment]
  van: { wb: [-1.72, 1.72], r: .37, tr: .86, st: [[-2.72, .5, 1.12, 2.08, .92, .8, 'b'], [-2.66, .42, 1.14, 2.14, .985, .84, 'b'], [-2.2, .36, 1.15, 2.17, 1.0, .86, 'b'], [.35, .34, 1.15, 2.17, 1.0, .86, 'b'], [.75, .34, 1.13, 2.15, 1.0, .85, 'g'], [1.42, .34, 1.1, 2.06, 1.0, .82, 'w'], [2.1, .34, 1.08, 1.16, .985, .84, 'b'], [2.62, .36, .94, .98, .95, .78, 'b'], [2.76, .5, .82, .84, .86, .7, 'b']] },
  sedan: { wb: [-1.4, 1.42], r: .335, tr: .8, st: [[-2.36, .45, .8, .84, .76, .62, 'b'], [-2.26, .3, .94, .99, .87, .74, 'b'], [-1.78, .25, .96, 1.02, .905, .74, 'w'], [-1.02, .23, .95, 1.4, .915, .6, 'g'], [-.12, .22, .94, 1.455, .92, .6, 'b'], [-.03, .22, .94, 1.455, .92, .6, 'g'], [.62, .22, .93, 1.39, .92, .6, 'w'], [1.38, .24, .92, .97, .91, .72, 'b'], [2.1, .27, .78, .83, .87, .68, 'b'], [2.34, .42, .66, .69, .74, .58, 'b']] },
  suv: { wb: [-1.42, 1.45], r: .38, tr: .83, st: [[-2.32, .5, 1.02, 1.5, .84, .66, 'b'], [-2.22, .38, 1.06, 1.66, .93, .7, 'g'], [-1.3, .32, 1.06, 1.74, .955, .71, 'b'], [-1.2, .32, 1.05, 1.74, .955, .71, 'g'], [-.22, .32, 1.04, 1.75, .955, .71, 'b'], [-.12, .32, 1.04, 1.75, .955, .71, 'g'], [.62, .32, 1.03, 1.68, .955, .69, 'w'], [1.3, .34, 1.03, 1.09, .94, .78, 'b'], [2.12, .36, .94, .99, .9, .74, 'b'], [2.34, .5, .82, .85, .8, .66, 'b']] },
  pickup: { wb: [-1.78, 1.75], r: .41, tr: .86, st: [[-2.8, .6, 1.06, 1.09, .92, .86, 'b'], [-2.74, .5, 1.1, 1.12, .97, .92, 'b'], [-.92, .42, 1.12, 1.14, .985, .92, 'r'], [-.72, .42, 1.12, 1.82, .985, .74, 'g'], [-.06, .42, 1.1, 1.9, .985, .75, 'b'], [.04, .42, 1.1, 1.9, .985, .75, 'g'], [.72, .42, 1.09, 1.83, .985, .73, 'w'], [1.36, .44, 1.09, 1.16, .97, .82, 'b'], [2.4, .46, 1.02, 1.07, .95, .8, 'b'], [2.64, .6, .9, .93, .86, .72, 'b']] }
};
function wheel(r) {
  const b = new Batch(new THREE.Group(), 1e9), w = .24, pr = [[r * .66, -w * .3], [r * .66, -w / 2], [r * .7, -w * .53], [r * .82, -w * .53], [r * .93, -w * .49], [r * .985, -w * .4], [r, -w * .28], [r, -w * .13], [r * .975, -w * .12], [r * .975, -w * .08], [r, -w * .07], [r, w * .07], [r * .975, w * .08], [r * .975, w * .12], [r, w * .13], [r, w * .28], [r * .985, w * .4], [r * .93, w * .49], [r * .82, w * .53], [r * .7, w * .53], [r * .66, w / 2], [r * .66, w * .3]].map(p => new THREE.Vector2(...p));
  b.geo(M.rub, new THREE.LatheGeometry(pr, 56), 0, 0, 0, { rz: Math.PI / 2 }); b.cyl(M.dark, r * .67, r * .67, w * .5, 0, 0, 0, { rz: Math.PI / 2, seg: 48 });
  for (const s of [-1, 1]) { b.geo(M.chrome, new THREE.TorusGeometry(r * .65, .018, 8, 56), s * w * .46, 0, 0, { ry: Math.PI / 2 }); b.cyl(M.chrome, r * .2, r * .2, .03, s * w * .42, 0, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; b.geo(M.chrome, new THREE.BoxGeometry(.025, r * .5, r * .17), s * w * .4, Math.cos(a) * r * .4, Math.sin(a) * r * .4, { rx: a }); } }
  const g = new THREE.Group(); b.build(g); return g;
}
const wheelC = {};
// Supercar: near and far detail share one set of vertices
const carG = {}, carM = {}; let sup;
function superParts() {
  if (sup) return sup; sup = {}; const lin = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(255 * (c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); });
  for (const k in CAR.parts) { const { n, i, d } = CAR.parts[k], s = atob(d), u8 = new Uint8Array(s.length); for (let q = 0; q < s.length; q++) u8[q] = s.charCodeAt(q); let o = 0; const take = (T, c) => { const a = new T(u8.buffer.slice(o, o + c * T.BYTES_PER_ELEMENT)); o += c * T.BYTES_PER_ELEMENT; return a; };
    const p = new THREE.BufferAttribute(Float32Array.from(take(Int16Array, n * 3), v => v / 32767 * 2.6), 3), ix = i.map(c => take(Uint16Array, c)), nr = new THREE.BufferAttribute(take(Int16Array, n * 4), 4, true), c = new THREE.BufferAttribute(take(Uint8Array, n * 4).map((v, j) => j % 4 === 3 ? 255 : Math.max(lin[v], 1)), 4, true);
    sup[k] = ix.map(a => { const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', nr); g.setAttribute('color', c); g.setIndex(new THREE.BufferAttribute(a, 1)); return g; }); }
  const N = o => new THREE.MeshStandardMaterial(o);
  carM.K = new THREE.MeshPhysicalMaterial({ color: 0x0c0d0f, roughness: .35, metalness: .4, clearcoat: 1, clearcoatRoughness: .05 }); carM.G = N({ color: 0x07090b, roughness: .03, metalness: .4, transparent: true, opacity: .84, envMapIntensity: 1.5 }); carM.H = N({ color: 0xf4f8ff, emissive: 0xeaf2ff, emissiveIntensity: 1.2, roughness: .1 }); carM.T = N({ color: 0x8a0a0a, emissive: 0xff1a0c, emissiveIntensity: .7, roughness: .15 }); carM.M = N({ vertexColors: true, roughness: .22, metalness: .85 }); carM.D = N({ vertexColors: true, roughness: .62 }); carM.w = N({ vertexColors: true, roughness: .26, metalness: .85 }); carM.y = N({ vertexColors: true, roughness: .8, metalness: .1 }); carM.c = N({ vertexColors: true, roughness: .35 }); lamps.head.push(carM.H); lamps.tail.push(carM.T);
  return sup;
}
const superPaint = c => carG[c] ??= new THREE.MeshPhysicalMaterial({ color: c, roughness: .34, metalness: .5, clearcoat: 1, clearcoatRoughness: .02 });
export const ownPaint = [];
// Spinning rims: past a few degrees per frame the spokes swap for a smeared copy of themselves, as a camera shutter would see them.
// The rim is drawn once from the side, unrolled around its axle and averaged over the angle it turns in one frame.
const ARC = [.22, .5, 1.05, 6.2832]; let rimR;
export const setRimRenderer = r => { rimR = r; };
function rimSet(mesh, r0, r1, x, flip) {
  const n = 512, rt = new THREE.WebGLRenderTarget(n, n, { samples: 4 }), sc = new THREE.Scene(), c = new THREE.OrthographicCamera(-r1, r1, r1, -r1, .01, 2), m = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: mesh.material.color, vertexColors: mesh.material.vertexColors })); sc.add(m);
  c.position.set(1, 0, 0); c.lookAt(0, 0, 0); const px = new Uint8Array(n * n * 4), old = rimR.getRenderTarget(), ca = rimR.getClearAlpha(), cc = rimR.getClearColor(new THREE.Color()); rimR.setClearColor(0, 0); rimR.setRenderTarget(rt); rimR.clear(); rimR.render(sc, c); rimR.readRenderTargetPixels(rt, 0, 0, n, n, px); rimR.setRenderTarget(old); rimR.setClearColor(cc, ca); rt.dispose(); m.material.dispose();
  const A = 1024, H = 64, P = new Float32Array(A * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < A; i++) { const a = i / A * 6.28319, r = lerp(r0, r1, (j + .5) / H) / r1 * n / 2, X = clamp(Math.floor(n / 2 - Math.sin(a) * r), 0, n - 1), Y = clamp(Math.floor(n / 2 + Math.cos(a) * r), 0, n - 1); for (let k = 0; k < 4; k++) P[(j * A + i) * 4 + k] = px[(Y * n + X) * 4 + k] / 255; }
  const mats = ARC.map(arc => { const w = Math.min(A / 2, Math.round(arc / 6.2832 * A / 2)), D = new Uint8Array(A * H * 4); for (let j = 0; j < H; j++) { const s = [0, 0, 0, 0]; for (let q = -w; q < w; q++) for (let k = 0; k < 4; k++) s[k] += P[(j * A + ((q + A) % A)) * 4 + k];
    for (let i = 0; i < A; i++) { const o = (j * A + i) * 4, al = s[3] / (2 * w), sr = v => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055); for (let k = 0; k < 3; k++) D[o + k] = sr(clamp(1.7 * s[k] / Math.max(s[3], 1e-4))); D[o + 3] = clamp(al) ** .55 * 255; for (let k = 0; k < 4; k++) s[k] += P[(j * A + ((i + w) % A)) * 4 + k] - P[(j * A + ((i - w + A) % A)) * 4 + k]; } }
    const t = new THREE.DataTexture(D, A, H); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, color: flip ? 0x9a9da2 : 0xffffff, transparent: true, depthWrite: false, roughness: .38, metalness: .45, side: THREE.DoubleSide }); });
  const p = [], uv = [], ix = [], nm = [], N = 72; for (const s of flip ? [1, -1] : [1]) { const b0 = p.length / 3; for (let i = 0; i <= N; i++) { const a = i / N * 6.28319; for (const [r, v, xx] of [[r0, 0, x - .02], [r1, 1, x]]) { p.push(xx * s, Math.cos(a) * r, Math.sin(a) * r); nm.push(s, 0, 0); uv.push(i / N, v); } if (i) { const k = b0 + i * 2; if (s > 0) ix.push(k - 2, k - 1, k, k, k - 1, k + 1); else ix.push(k - 2, k, k - 1, k, k + 1, k - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return { g, mats };
}
// turn one wheel at `om` rad/s; `lod` 2 hides spokes far away
function rollWheel(w, om, dt, car) {
  const d = Math.abs(om * dt); w.q.rotation.x = (w.q.rotation.x + clamp(om * dt, -.55, .55)) % 6.283185; let l = -1; if (d > .2) l = d < .38 ? 0 : d < .72 ? 1 : d < 1.2 ? 2 : 3;
  const far = car.lod > 1 && !w.keep; if (l !== w.l || far !== w.far) { w.l = l; w.far = far; for (const m of w.spokes) m.visible = l < 0 && !far; w.blur.visible = l >= 0 && !far; if (l >= 0) w.blur.material = w.set.mats[l]; }
}
const rims = {};
function makeSuper(color, own) {
  const G = superParts(), g = new THREE.Group(), body = new THREE.Group(), all = []; g.add(body); g.body = body; g.wheels = [];
  const mesh = (k, mat) => { const m = new THREE.Mesh(G[k][0], mat); m.receiveShadow = true; m.castShadow = 'PKGwy'.includes(k); m.userData.noAO = k === 'G'; all.push([m, k]); return m; };
  const mine = k => { let m = k === 'P' ? superPaint(color) : carM[k]; if (own && 'PKGM'.includes(k)) { m = m.clone(); g.shiny.push(m); } return m; }; g.shiny = [];
  for (const k of 'PKDMHTG') body.add(mesh(k, mine(k)));
  for (const [front, x, y, z] of CAR.wheels) { const p = new THREE.Group(), q = new THREE.Group(), w = mesh('w', carM.w), y0 = mesh('y', carM.y), cal = mesh('c', carM.c), set = rims.s ??= rimSet(w, .055, .275, .118), blur = new THREE.Mesh(set.g, set.mats[0]); blur.userData.noAO = true; blur.visible = false; p.position.set(x * .945, y, z); const side = new THREE.Group(); if (x < 0) side.scale.x = -1; for (const m of [w, y0, blur]) { const h = new THREE.Group(); if (x < 0) h.rotation.y = Math.PI; h.add(m); q.add(h); } side.add(cal); p.add(q, side); g.add(p); g.wheels.push({ p, q, front, spokes: [w], blur, set, keep: 1, x: x * .945, z, y }); }
  g.R = CAR.wheels[0][2]; g.halfL = 2; g.lod = 0; g.detail = l => { if (l !== g.lod) { g.lod = l; for (const [m, k] of all) m.geometry = G[k][l]; } }; g.roll = (w, om, dt) => rollWheel(w, om, dt, g); return g;
}
export function makeCar(type, color, o = {}) {
  if (type === 'super') return makeSuper(color, o.own);
  const T = TYPES[type], P = paint(color, o.dirty ? 1 : 0, o.met ?? .35), b = new Batch(new THREE.Group(), 1e9), tris = { body: [], glass: [] };
  const sec = ([z, y0, be, ro, w, rw]) => {
    const h = ro - be, r = Math.min(.09, h * .35), m = lerp(y0, be, .55), q = [[0, y0], [w * .9, y0], [w * .975, y0 + .07], [w, lerp(y0, m, .6)], [w * 1.004, m], [w * .995, lerp(m, be, .7)], [w * .975, be], [lerp(w * .965, rw, .08), be + h * .06], [lerp(w * .96, rw, .86), be + h * .84], [rw, ro - r * .55], [rw - r * .5, ro - r * .12], [rw - r * 1.5, ro], [0, ro + Math.min(.03, h * .1)]];
    return q.map(p => [p[0], p[1], z]);
  };
  const secs = T.st.map(sec), tri = (k, a, c, d) => tris[k].push(...a, ...c, ...d), mir = p => [-p[0], p[1], p[2]];
  const quad = (k, a, c, d, e) => { tri(k, a, c, d); tri(k, a, d, e); tri(k, mir(a), mir(d), mir(c)); tri(k, mir(a), mir(e), mir(d)); };
  for (let i = 0; i < secs.length - 1; i++) { const f = T.st[i][6], A = secs[i], B = secs[i + 1]; for (let j = 0; j < 12; j++) quad((f === 'g' && j === 7) || ((f === 'w' || f === 'r') && j >= 10) ? 'glass' : 'body', A[j], A[j + 1], B[j + 1], B[j]); }
  for (const [s, fl] of [[secs[0], 0], [secs[secs.length - 1], 1]]) for (let j = 1; j < 12; j++) { const c = s[0]; fl ? (tri('body', c, s[j], s[j + 1]), tri('body', c, mir(s[j + 1]), mir(s[j]))) : (tri('body', c, s[j + 1], s[j]), tri('body', c, mir(s[j]), mir(s[j + 1]))); }
  for (const k in tris) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(tris[k], 3)); const uv = []; for (let i = 0; i < tris[k].length; i += 3) uv.push(tris[k][i + 2] + tris[k][i] * .5, tris[k][i + 1]); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g = toCreasedNormals(g, .62); b.geo(k === 'body' ? P : M.glass, g); }
  const st = T.st, bk = st[0][0], fr = st[st.length - 1][0], r = T.r, W = st[3][4];
  for (const z of T.wb) for (const s of [-1, 1]) { b.geo(M.dark, new THREE.CylinderGeometry(r * 1.17, r * 1.17, .3, 32, 1, false, 0, Math.PI), s * (W - .143), r + .02, z, { rz: Math.PI / 2 }); b.geo(P, new THREE.TorusGeometry(r * 1.19, .03, 8, 36, Math.PI), s * (W - .002), r + .02, z, { ry: Math.PI / 2 }); }
  const fb = st[st.length - 2], bb = st[1];
  b.box(M.dark, fb[4] * 1.5, .16, .06, 0, lerp(fb[1], fb[2], .55), fr - .03); b.box(o.bump ? M.chrome : M.dark, fb[4] * 2.02, .17, .22, 0, fb[1] + .13, fr - .06); b.box(type === 'van' || type === 'pickup' ? M.chrome : M.dark, bb[4] * 2.0, .17, .2, 0, bb[1] + .1, bk + .02);
  b.geo(M.tag, new THREE.PlaneGeometry(.34, .17), 0, type === 'van' ? .72 : bb[1] + .26, bk - (type === 'van' ? .045 : .07), { ry: Math.PI });
  for (const s of [-1, 1]) {
    b.box(M.head, .3, .15, .16, s * fb[4] * .76, lerp(fb[1], fb[2], .68), fr - .09, { ry: s * .22 }); b.box(M.amber, .06, .13, .14, s * fb[4] * .955, lerp(fb[1], fb[2], .66), fr - .2, { ry: s * .3 });
    if (type === 'van') { b.box(M.tail, .085, .62, .1, s * .925, 1.33, bk + .035); b.box(M.plate, .086, .1, .1, s * .925, .97, bk + .034); } else b.box(M.tail, type === 'pickup' ? .13 : .3, type === 'pickup' ? .34 : .14, .1, s * bb[4] * (type === 'pickup' ? .9 : .78), bb[2] - (type === 'pickup' ? .2 : .1), bk + .03);
    const g = T.st.find(q => q[6] === 'w' && q[0] > 0), mx = s * (g[4] + .11); b.box(M.dark, .17, .16, .1, mx, g[2] + .1, g[0] + .28); b.box(M.dark, .1, .03, .04, mx - s * .1, g[2] + .04, g[0] + .3);
    const doors = type === 'van' ? [.68, 1.5, -.5] : [-.08, T.wb[1] - .62, -.98]; for (const d of doors) b.box(M.dark, .012, st[3][2] - .5, .014, s * (W + .002), .84, d); b.box(M.dark, .035, .035, .17, s * (W + .008), st[3][2] - .16, doors[0] + .2);
    b.box(M.dark, .03, .06, 2.1, s * (W + .006), .56, 0);
  }
  if (type === 'van') {
    for (let i = -3; i <= 3; i++) b.box(P, .035, .022, 3.0, i * .2, 2.198 - Math.abs(i) * .006, -1.05); // roof ribs
    for (const s of [-1, 1]) { b.box(M.dark, .72, .6, .02, s * .4, 1.6, bk - .008, { rx: .05 }); b.box(M.glass, .67, .54, .02, s * .4, 1.6, bk - .018, { rx: .05 }); }
    b.box(M.dark, .016, 1.5, .02, 0, 1.28, bk - .008); b.box(M.dark, .05, .16, .04, .07, 1.12, bk - .02); b.box(M.tail, .3, .05, .05, 0, 2.02, bk + .03);
    b.geo(M.badge, new THREE.PlaneGeometry(.25, .052), .6, .92, bk - .024, { ry: Math.PI }); b.cyl(M.chrome, .055, .055, .015, -.62, .92, bk - .01, { rx: Math.PI / 2 }); b.cyl(M.chrome, .035, .035, .2, .72, .32, bk - .02, { rx: Math.PI / 2 });
  }
  if (type === 'pickup') { b.box(M.dark, 1.62, .03, 1.66, 0, 1.13, -1.85); b.box(M.dark, 1.3, .06, .02, 0, .86, bk - .01); }
  const g = new THREE.Group(), body = new THREE.Group(); b.build(body); g.add(body); g.body = body; g.wheels = [];
  const proto = wheelC[r] ??= wheel(r);
  for (const z of T.wb) for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(s * (W - .06), r, z); const q = proto.clone(), spokes = q.children.filter(m => m.material === M.chrome), set = rims[r] ??= rimSet(spokes[0], r * .1, r * .69, .112, 1), blur = new THREE.Mesh(set.g, set.mats[0]); blur.visible = false; blur.userData.noAO = true; q.add(blur); p.add(q); g.add(p); g.wheels.push({ p, q, front: z > 0, spokes, blur, set, x: s * (W - .06), z, y: r }); }
  const trim = []; body.traverse(m => { if (m.isMesh && (m.material === M.tag || m.material === M.badge || m.material === M.amber || m.material === M.plate)) trim.push(m); });
  g.lod = 0; g.detail = l => { if (l !== g.lod) { g.lod = l; for (const m of trim) m.visible = l < 2; for (const w of g.wheels) rollWheel(w, 0, 0, g); } }; g.roll = (w, om, dt) => rollWheel(w, om, dt, g);
  g.R = r; g.halfL = fr; return g;
}

export function makeBike() {
  const m = { f: S({ color: 0x2c3650, roughness: .25, metalness: .7 }), c: M.chrome, t: M.rub, s: S({ color: 0x3a2417, roughness: .6 }) }, b = new Batch(new THREE.Group(), 1e9), g = new THREE.Group(); g.wheels = [];
  const T = (a, c, r = .017, k = m.f) => { b.bar(k, a, c, r); };
  T([0, .82, -.2], [0, .3, -.06], .018); T([0, .74, -.18], [0, .82, .42], .02); T([0, .3, -.06], [0, .78, .44], .02); T([0, .9, .4], [0, .7, .47], .022);
  for (const s of [-1, 1]) { T([s * .05, .34, .62], [s * .04, .72, .47], .013, m.c); T([s * .05, .34, -.55], [s * .02, .3, -.06], .011); T([s * .05, .34, -.55], [s * .02, .76, -.19], .01); T([0, 1.08, .36], [s * .16, 1.12, .34], .012, m.c); T([s * .16, 1.12, .34], [s * .3, 1.02, .1], .012, m.c); T([s * .3, 1.02, .1], [s * .3, 1.01, .0], .018, m.s); T([s * .04, .3, -.06], [s * .1, .3 - s * .16, -.06], .01, m.c); b.box(m.t, .1, .025, .07, s * .16, .3 - s * .16, -.06); }
  T([0, .88, .4], [0, 1.08, .36], .013, m.c); b.geo(m.s, new THREE.SphereGeometry(.12, 12, 8), 0, .93, -.24, { sy: .4, sz: 1.2 });
  for (const z of [.62, -.55]) b.geo(m.f, new THREE.TorusGeometry(.375, .03, 5, 24, 2.6), 0, .34, z, { ry: Math.PI / 2, rx: z > 0 ? -.1 : .1 });
  b.build(g);
  for (const z of [.62, -.55]) { const w = new THREE.Group(), q = new Batch(w, 1e9); q.geo(m.t, new THREE.TorusGeometry(.32, .026, 8, 32), 0, 0, 0, { ry: Math.PI / 2 }); q.geo(m.c, new THREE.TorusGeometry(.292, .01, 6, 32), 0, 0, 0, { ry: Math.PI / 2 }); for (let i = 0; i < 14; i++) { const a = i * .4488; q.bar(m.c, [i % 2 * .04 - .02, 0, 0], [0, Math.cos(a) * .29, Math.sin(a) * .29], .0025, { seg: 3 }); } q.build(w); w.position.set(0, .34, z); g.add(w); g.wheels.push(w); }
  return g;
}
