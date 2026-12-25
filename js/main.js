import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { clamp, lerp, ss, uT, colliders, camBlocks, rnd, rr, pick, photo as PH, loadPhotos } from './util.js';
import { buildWorld, groundAt, terrain, roadZ, roadY, roadSlope, roadDist, HW, SEA, ACCESS, INSIDE, SPOTS, isBeach, LOOP, TUN } from './world.js';
import { makePlayer, makeNPC, loadPeople, Tiger, makeCar, makeBike, lamps, setRimRenderer } from './actors.js';
import { Engine, bake } from './engine.js';
import { song, SONGS } from './rock.js';

const $ = id => document.getElementById(id), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angD = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const gpu = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; })();
// Quality: 'fast' for integrated graphics, 'high' for native resolution, 'ultra' for 4K. The start screen can override the automatic pick.
const weak = /Intel|Iris|Mali|Adreno|PowerVR|SwiftShader|Basic Render/i.test(gpu) || matchMedia('(pointer:coarse)').matches, store = { get: () => { try { return localStorage.getItem('coral-quality'); } catch { return null; } }, set: v => { try { v ? localStorage.setItem('coral-quality', v) : localStorage.removeItem('coral-quality'); } catch { /* storage is off */ } } };
const wantQ = /[?&](fast|high|ultra)\b/.exec(location.search)?.[1] || (/[?&]hq\b/.test(location.search) ? 'high' : store.get()), QUAL = ['fast', 'high', 'ultra'].includes(wantQ) ? wantQ : weak ? 'fast' : /RTX|RX [679]\d\d\d|Apple M\d (Pro|Max|Ultra)/.test(gpu) ? 'ultra' : 'high', LOW = QUAL === 'fast', ULTRA = QUAL === 'ultra';
setRimRenderer(renderer);
{ const s = $('quality'); s.value = QUAL; $('gpu').textContent = weak && /Intel/.test(gpu) ? 'Running on Intel graphics. If this PC also has an NVIDIA or AMD card, choose it for this app in Windows Settings, Display, Graphics.' : ''; s.onchange = () => { store.set(s.value); const u = new URL(location.href); if (/[?&](fast|high|ultra|hq)\b/.test(u.search)) u.search = ''; location.replace(u.href); if (u.href === location.href) location.reload(); }; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, .12, 5000);
const fill = new THREE.HemisphereLight(0xffe6c4, 0xb07a48, 0); scene.add(fill);
scene.fog = new THREE.FogExp2(0xb8cad6, .00095);
const sun = new THREE.DirectionalLight(0xfff0d8, 4.6);
sun.castShadow = true; sun.shadow.mapSize.setScalar(LOW ? 2048 : 4096); sun.shadow.bias = -.00015; sun.shadow.normalBias = LOW ? .05 : .035; scene.add(sun, sun.target);

// ------------------------------------------------------------- sky and time of day
const skyU = { sun: { value: V3(0, 1, 0) }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, cl: { value: new THREE.Color() }, sc: { value: new THREE.Color() }, disc: { value: 1 }, nt: { value: 0 }, uT };
const say = t => new Promise(r => { $('load').textContent = t; setTimeout(r, 30); }); await say('Developing the holiday photos'); await loadPhotos(LOW ? 8 : 16);
const DAY = V3(-.52, .50, .49).normalize(), DUSK = V3(-.42, .085, .9).normalize(), MOON = V3(.38, .55, .62).normalize();
// photographed skies: each is turned so its own sun or moon sits where the game's light comes from
const SKYFN = `uniform sampler2D s0,s1,s2; uniform vec3 sOff; uniform vec2 sMix;
  vec3 skyTex(vec3 v){ float e=asin(clamp(v.y,-1.,1.))*57.29578, t=1.-(90.-e)/93.516, a=atan(v.x,v.z)/6.2831853; vec3 c=pow(textureLod(s0,vec2(sOff.x-a,t),0.).rgb,vec3(2.2))*4.;
    if(sMix.x>0.) c=mix(c,pow(textureLod(s1,vec2(sOff.y-a,t),0.).rgb,vec3(2.2))*vec3(4.1,2.05,1.25),sMix.x); if(sMix.y>0.) c=mix(c,pow(textureLod(s2,vec2(sOff.z-a,t),0.).rgb,vec3(2.2))*vec3(.30,.40,.72),sMix.y); return c; }`;
if (PH.sky) { const o = (u, d) => u + Math.atan2(d.x, d.z) / 6.2831853; Object.assign(skyU, { s0: { value: PH.sky[0] }, s1: { value: PH.sky[1] }, s2: { value: PH.sky[2] }, sOff: { value: V3(o(.595, DAY), o(.6047, DUSK), o(.5579, MOON)) }, sMix: { value: new THREE.Vector2() } }); }
const skyMat = new THREE.ShaderMaterial(PH.sky ? {
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun,sc,hor; uniform float disc,nt; ${SKYFN}
  void main(){ vec3 v=normalize(d); if(v.y<-.02&&disc<.5){ gl_FragColor=vec4(hor*vec3(.62,.55,.44),1.); return; }
    vec3 c=skyTex(vec3(v.x,max(v.y,.002),v.z)); float s=max(dot(v,sun),0.); if(disc>.5) c+=sc*(sMix.x*.4)*(smoothstep(.99955,.99985,s)*9.+pow(s,900.)*1.2); gl_FragColor=vec4(c,1.); }`
} : {
  side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 sun,top,hor,cl,sc; uniform float disc,uT,nt;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float f(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return s;}
  void clouds(float az,float y,out vec3 cc,out float m,out float wisp){
    vec2 q=vec2(az*3.4+uT*.0016,y*10.5); float a=f(q+vec2(0.,f(q*1.7)*.35)), base=smoothstep(.03,.09,y)*smoothstep(.52,.16,y);
    m=smoothstep(.53,.70,a*(.82+.22*n(vec2(az*1.9,4.)))+base*.06-.05)*base; float lit=clamp(.55+(a-f(q+vec2(.05*sign(sun.x),.16)))*3.6,0.,1.3);
    cc=mix(cl*.52+top*.35,cl*1.06+sc*.05,lit); wisp=smoothstep(.5,.85,f(vec2(az*1.9+4.8,y*9.6)))*smoothstep(.2,.6,y); }
  void main(){
    vec3 v=normalize(d); float y=v.y;
    if(y<-.02&&disc<.5){gl_FragColor=vec4(hor*vec3(.42,.37,.3),1.);return;} y=max(y,0.);
    vec3 c=mix(hor,top,1.-exp(-y*4.2)); float s=max(dot(v,sun),0.); c+=sc*(pow(s,6.)*.10+pow(s,60.)*.25);
    float az=atan(v.x,v.z); vec3 cc; float m,w2; clouds(az,y,cc,m,w2);
    if(az>2.5){ vec3 c2; float m2,w3,k=smoothstep(2.5,3.1416,az); clouds(az-6.28319,y,c2,m2,w3); cc=mix(cc,c2,k); m=mix(m,m2,k); w2=mix(w2,w3,k); } // hide the wrap-around seam
    c=mix(c,cc,m*mix(.86,.6,nt)); c=mix(c,cl*.8,w2*.18);
    if(nt>.01&&disc>.5){ vec2 g=vec2(az*90.,asin(min(v.y,1.))*90.),i=floor(g); float k=h(i),r=length(fract(g)-.5-vec2(h(i+3.)-.5,h(i+7.)-.5)*.6); c+=vec3(.8,.88,1.)*step(.955,k)*smoothstep(.13,.02,r)*nt*(1.-m)*smoothstep(.04,.3,y)*(.4+2.2*fract(k*91.)); }
    if(disc>.5) c+=sc*(smoothstep(.99955,.99985,dot(v,sun))*9.+pow(s,900.)*1.2);
    gl_FragColor=vec4(c,1.); }`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; sky.userData.noAO = true; scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), skyMat));
const ENV = ULTRA ? 512 : 256, pm = new THREE.PMREMGenerator(renderer); let envRT, tod = 0, todWant = 0, envAt = -1, world;
const cA = new THREE.Color(), K = (o, a, b, t) => { o.set(a); cA.set(b); o.lerp(cA, t); };
const sunDir = V3(0, 1, 0);
const nk = (o, c, n) => { cA.set(c); o.lerp(cA, n); }; let night = 0;
function setTime(t) { // 0 = early afternoon, 1 = sunset, 2 = night
  tod = t; if (t < 1.4) sunDir.copy(DAY).lerp(DUSK, Math.min(t, 1.08)).normalize(); else sunDir.copy(MOON); skyU.sun.value.copy(sunDir); const g = ss(.35, 1, t), n = night = ss(1, 1.75, t); skyU.nt.value = ss(1.3, 1.9, t);
  K(skyU.top.value, 0x2c5480, 0x2a3566, g); K(skyU.hor.value, 0xb2cee2, 0xf09a62, g); K(skyU.cl.value, 0xfbeee6, 0xffa07a, g); K(skyU.sc.value, 0xfff2dc, 0xffa458, g); K(scene.fog.color, 0xaec9dc, 0xe0986e, g); K(sun.color, PH.sky ? 0xffe2b8 : 0xfff0da, 0xff9a52, g);
  sun.intensity = lerp(PH.sky ? 4.6 : 4.3, 3.4, g) * (1 - ss(1, 1.38, t)) + ss(1.4, 1.9, t) * 1.05;
  if (n > 0) { nk(skyU.top.value, 0x0a1230, n); nk(skyU.hor.value, 0x3c3460, n); nk(skyU.cl.value, 0x302c50, n); nk(skyU.sc.value, 0x7088c0, n); nk(scene.fog.color, 0x262644, n); if (t >= 1.4) sun.color.set(0x9db4ea); }
  for (const [m, a, b] of world.night) m.emissiveIntensity = lerp(a, b, ss(.8, 1.5, t)); const hl = ss(.75, 1.15, t); lamps.head.forEach((m, i) => { m.emissiveIntensity = lerp(i ? 1.2 : .35, 7, hl); }); lamps.tail.forEach((m, i) => { m.emissiveIntensity = lerp(i ? .7 : .03, i ? 3.2 : 1.6, hl); });
  world.club.u.on.value = ss(.7, 1.3, t); beamL.visible = t > .62; clubL.forEach(l => { l.visible = t > .62; }); beamL.intensity = hl * 110; clubL.forEach(l => { l.intensity = ss(.9, 1.4, t) * 230; }); bloom.strength = lerp(.2, .36, n);
  if (PH.sky) { // haze and water take their colour from the photographs
    const a = ss(.3, .95, t), b = ss(1.12, 1.7, t), mx = (o, d, e, f) => o.setRGB(...d.map((v, i) => lerp(lerp(v, e[i], a), f[i], b))); skyU.sMix.value.set(a, b);
    mx(skyU.hor.value, [.52, .57, .69], [.62, .27, .16], [.02, .027, .066]); mx(skyU.top.value, [.29, .42, .77], [.34, .20, .20], [.014, .022, .085]); mx(scene.fog.color, [.50, .56, .67], [.52, .25, .16], [.018, .024, .06]);
  }
  const w = world.water.uniforms; w.sun.value.copy(sunDir); w.sunC.value.copy(sun.color).multiplyScalar(sun.intensity); w.skyT.value.copy(skyU.top.value).multiplyScalar(1.1); w.skyH.value.copy(skyU.hor.value); w.fogD.value = scene.fog.density;
  if (Math.abs(t - envAt) > .06 || envAt < 0) { skyU.disc.value = 0; const n = pm.fromScene(envScene, LOW ? .02 : 0, .1, 100, { size: ENV }); skyU.disc.value = 1; scene.environment = n.texture; envRT?.dispose(); envRT = n; envAt = t; }
}

// ------------------------------------------------------------- build
const npcs = [], traffic = [], items = {}, rings = [];
await say('Paving the coast road'); world = buildWorld(scene);
if (PH.sky) { const m = world.water; for (const k of ['s0', 's1', 's2', 'sOff', 'sMix']) m.uniforms[k] = skyU[k]; const sw = (a, b) => { if (!m.fragmentShader.includes(a)) throw Error('water'); m.fragmentShader = m.fragmentShader.replace(a, b); }; m.fragmentShader = SKYFN + m.fragmentShader; sw('vec3 sky=mix(skyH,skyT,pow(clamp(r.y,0.,1.),.5));', 'vec3 sky=min(skyTex(normalize(r+vec3(0.,.03,0.))),vec3(4.));'); sw('c=mix(c,skyH,fo);', 'c=mix(c,skyTex(normalize(vec3(-v.x,.012,-v.z))),fo);'); }
await say('Waking everyone up');
await loadPeople(); const me = makePlayer(); scene.add(me.root);
// everything you can drive: [model, state, spec]
const VAN = { name: 'van', kind: 'van', top: 31, acc: 6.8, brake: 13, wb: 3.4, ax: 1.72, r: 1.9, eye: 1.9, dist: [7.2, 9.5, 5.6], roll: 1, steer: [.62, .11] }, SUP = { name: 'supercar', kind: 'super', top: 66, acc: 15, brake: 24, wb: 2.6, ax: 1.3, r: 1.5, eye: 1.25, dist: [5.4, 7.4, 4.2], roll: .25, steer: [.6, .075] };
const rides = [[makeCar('van', 0x4d483e, { dirty: 1, bump: 1, met: .25 }), VAN, SPOTS.van[0], SPOTS.van[1], 0], [makeCar('super', 0xd01c12, { own: 1 }), SUP, 11.2, -12, 0], [makeCar('super', 0xf07808, { own: 1 }), SUP, 455.2, 33.4, 0], [makeCar('super', 0x0a5ad0, { own: 1 }), SUP, 968, 228, .2], [makeCar('super', 0xf0eee8, { own: 1 }), SUP, 1172, 238, 1.2]].map(([car, sp, x, z, yaw]) => { scene.add(car); const y = groundAt(x, z); car.position.set(x, y, z); car.rotation.y = yaw; return { car, sp, x, y, z, yaw }; });
// every other car in town can be driven too; its handling comes from its own wheelbase
const FEEL = { van: VAN, sedan: { top: 46, acc: 9, brake: 17, eye: 1.45, roll: .8, steer: [.62, .09] }, suv: { top: 42, acc: 8.2, brake: 15, eye: 1.7, roll: 1.05, steer: [.62, .1] }, pickup: { top: 40, acc: 8, brake: 14, eye: 1.8, roll: 1, steer: [.6, .1] } };
const specOf = (t, car) => { if (t === 'super') return SUP; if (t === 'van') return VAN; const f = car.wheels.find(w => w.front).z, b = car.wheels.find(w => !w.front).z; return FEEL[t].wb ? FEEL[t] : Object.assign(FEEL[t], { name: t === 'suv' ? 'SUV' : t, kind: 'van', wb: f - b, ax: (f - b) / 2, r: car.halfL * .68, dist: [6.4, 8.6, 5] }); };
let ride = rides[0], van = ride.car, spec = ride.sp;
const beamL = new THREE.SpotLight(0xfff0d8, 0, 75, .5, .7, 1.4); scene.add(beamL, beamL.target); const clubL = [[0xff4fa8, 1206, 1], [0x3cb8ff, 1218, -1]].map(([c, x]) => { const l = new THREE.PointLight(c, 0, 34, 1.6); l.position.set(x, 6.8, 250.5); scene.add(l); return l; });
const bike = makeBike(); scene.add(bike); const tiger = new Tiger(); scene.add(tiger.root);
const npc = (i, x, z, yaw, act = 'stand', o = {}) => {
  const h = makeNPC(i); h.root.position.set(x, o.y ?? groundAt(x, z), z); h.root.rotation.y = yaw; h.root.scale.setScalar(rr(.97, 1.03));
  if (act === 'sit') { h.sit(.06, .1, 1.2); const b = h.b; b.shinL.rotation.x = b.shinR.rotation.x = .75; b.armL.rotation.set(.45, 0, .12); b.armR.rotation.set(-.35, 0, .05); b.foreL.rotation.x = -.05; b.foreR.rotation.x = -.6; b.head.rotation.set(-.05, rr(-.6, .6), 0); }
  scene.add(h.root); npcs.push({ h, act, x, z, yaw, hx: x, hz: z, r: o.r || 14, k: o.k || 0, y: o.y, sp: rr(.9, 1.5), t: rr(0, 5), f: npcs.length });
};
npc(1, 20.6, -7.6, -2.0); npc(0, 22.6, -7.2, -1.9); npc(6, 458.4, 46.3, Math.PI); npc(0, 442.5, 46.2, 1.4); npc(7, 447, 51.8, 0); npc(1, 438.8, 38.6, 2.6); const BEACH = [2, 3, 4, 5, 8, 9];
for (let i = 0; i < 17; i++) npc(BEACH[i * 5 % 6], rr(900, 1160), rr(297, 316), rr(0, 6), 'walk', { r: 16 });
for (let i = 0; i < 12; i++) npc(BEACH[i * 5 % 6], rr(900, 1160), rr(322, 340), rr(0, 6));
for (let i = 0; i < 9; i++) npc(BEACH[i * 5 % 6], rr(920, 1120), rr(268, 293), rr(-.6, .6), 'sit');
for (const [i, x, z, y] of [[0, 984, 228.6, 0], [3, 986.4, 228.4, .3], [2, 981, 262, 1.2], [5, 982.2, 262.6, -1.9], [6, 1012, 301, .4], [1, 1000, 118, .5]]) npc(i, x, z, y);
for (let i = 0; i < 26; i++) npc([0, 1, 7, 6, 0, 7, 1, 5, 4][i % 9], rr(975, 1240), i % 2 ? rr(128.4, 130.4) : rr(109.6, 111.6), i % 4 < 2 ? 1.57 : -1.57, 'stroll'); // sidewalks
for (let i = 0; i < 10; i++) npc(BEACH[i % 6], rr(1080, 1180), rr(296, 314), rr(0, 6), 'walk', { r: 18 });
for (const [i, x, z, y] of [[1, 446, 36.6, 2.2], [7, 446.9, 35.9, -1], [4, 454, 24, .4], [6, 452.6, 24.6, 1.8], [0, 1003, 133, 2.6], [7, 1004, 132.2, -.8], [1, 1047, 132, .5], [2, 1021, 300, 2], [3, 1022.2, 300.6, -1.4], [8, 1021.4, 301.8, -2.8], [5, 1119, 233.4, 3], [9, 1120.4, 233.6, 3.3]]) npc(i, x, z, y);
for (let i = 0; i < 32; i++) { const a = i * 2.4, q = Math.sqrt((i + .6) / 32); npc([7, 0, 1, 3, 7, 2, 1, 0, 5, 4][i % 10], 1212 + Math.cos(a) * q * 7.8, 242.4 + Math.sin(a) * q * 5, i % 4 === 3 ? rr(0, 6) : Math.PI + rr(-.5, .5), 'dance', { k: i }); } // the club
npc(0, 1212, 231.4, 0, 'dance', { k: 1, y: 1.42 }); for (const [i, x, z, y] of [[7, 1224.1, 242, 1.6], [2, 1224, 244.2, 1.4], [5, 1224.1, 248, 1.7], [4, 1223.9, 249.2, 1.2], [6, 1228, 246, -1.57], [8, 1202, 252.5, 2.2], [9, 1203, 251.8, -.9], [3, 1188, 241.4, .4], [4, 1189.2, 241.6, -.6]]) npc(i, x, z, y);
for (const [i, x, z, y] of [[2, -4.6, -1.9, 1.57], [3, -4.2, 2.1, 1.57], [4, 4.6, -2, -1.57], [5, 4.2, 1.9, -1.57]]) npc(i, SPOTS.net[0] + x, SPOTS.net[1] + z, y, 'volley', { r: 1 });
npc(1, -420, -120, 0); const driver = npcs[npcs.length - 1];
const ball = new THREE.Mesh(new THREE.SphereGeometry(.13, 18, 12), new THREE.MeshStandardMaterial({ color: 0xf6e9b8, roughness: .6 })); ball.castShadow = true; scene.add(ball);
{
  const CC = [0xe4e2dc, 0x8d1f22, 0x1d2126, 0x9ba1a6, 0x25496e, 0x6fc0cc, 0xd8d2c0, 0x4b5a4a, 0xc7a24a];
  const SC = [0xf2c200, 0x0f8f5a, 0xc8102e, 0x7a1fd0, 0x101216, 0x18a8c8, 0xe8e8ea];
  for (let i = 0; i < 20; i++) { const sup = i % 3 === 1, type = sup ? 'super' : ['sedan', 'suv', 'pickup', 'sedan', 'suv', 'van'][i % 6], car = makeCar(type, sup ? SC[(i / 3 | 0) % SC.length] : CC[i % CC.length]); scene.add(car); traffic.push({ car, sup, sp: specOf(type, car), off: 0, dir: i % 2 ? 1 : -1, x: -430 + i * 101 + rr(-15, 15), v: 13, want: sup ? rr(16, 20) : rr(12, 16) }); }
  const park = (t, c, x, z, a) => { const k = makeCar(t, c), y = groundAt(x, z); k.position.set(x, y, z); k.rotation.y = a; scene.add(k); rides.push({ car: k, sp: specOf(t, k), x, y, z, yaw: a }); };
  park('sedan', 0xe9e6df, 438.5, 33.6, 0); park('pickup', 0x7c2622, 459.6, 33.4, 0); park('sedan', 0x6aa8b8, 444, 17, 1.57); park('suv', 0x3b4a58, 39, -14, 0); park('pickup', 0x55707a, -12.5, -14, 0); park('pickup', 0xdedbd2, 1034, 306, 1.2); park('suv', 0x4a7486, 925, 222, 1.57); park('sedan', 0xe6e4de, 899, 222, 1.57); park('super', 0x101216, 1172, 246, 1.2); park('super', 0xf2c200, 1172, 254, 1.2); for (const [x, c] of [[1000, 0xc8102e], [1052, 0x18a8c8], [1084, 0xe8e8ea]]) park('super', c, x, 111.6, 1.57);
}
// objective marker, dust and pickups
const glowT = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.75)'); x.fillStyle = g; x.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })();
const marker = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ map: glowT, color: 0x54e6cf, transparent: true, side: 2, depthWrite: false, blending: THREE.AdditiveBlending }));
marker.userData.noAO = true; marker.renderOrder = 5; scene.add(marker);
const item = (k, n, x, y, z, parts) => { const g = new THREE.Group(); for (const [geo, c, px, py, pz] of parts) { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: .35, emissive: c, emissiveIntensity: .12 })); m.position.set(px, py, pz); m.castShadow = true; g.add(m); } g.position.set(x, y, z); scene.add(g); items[k] = { g, n, x, y, z, got: false }; };
const cyl = (a, b, h) => new THREE.CylinderGeometry(a, b, h, 14), bx = (a, b, c) => new THREE.BoxGeometry(a, b, c);
const GOODS = ['sun', 'drinks', 'snack', 'shirt'];
item('sun', 'the sunscreen', 445.45, 1.36, 46.2, [[cyl(.05, .05, .2), 0xf08a2c, 0, 0, 0], [cyl(.025, .03, .06), 0xf4f0e6, 0, .13, 0]]);
item('drinks', 'cold drinks', 443, 1.0, 52.6, [-1, 0, 1].map(i => [cyl(.035, .045, .26), [0x2f8f8c, 0xd84b38, 0xe8b23a][i + 1], i * .11, 0, 0]));
item('snack', 'the snacks', 452.5, 1.34, 48.4, [[bx(.24, .32, .1), 0xe8b23a, 0, 0, 0], [bx(.2, .12, .104), 0xc83a34, 0, .02, 0]]);
item('shirt', 'the beach shirt', 455.6, 1.3, 51.4, [[bx(.5, .6, .05), 0x1d1f24, 0, 0, 0], [bx(.12, .12, .056), 0xd8d6cc, .1, .1, 0], [bx(.1, .14, .056), 0xd8d6cc, -.12, -.1, 0], [bx(.7, .18, .05), 0x1d1f24, 0, .2, 0]]);
for (let i = 0; i < 8; i++) { const x = 972 + i * 14.5, z = 254 + Math.sin(i * 1.3) * 6, r = new THREE.Mesh(new THREE.TorusGeometry(1.5, .07, 10, 48), new THREE.MeshBasicMaterial({ color: 0xffd45c })); r.position.set(x, groundAt(x, z) + 1.45, z); r.rotation.y = Math.PI / 2; r.visible = false; r.userData.noAO = true; scene.add(r); rings.push(r); }

// ------------------------------------------------------------- post processing
const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: LOW ? 0 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }));
comp.addPass(new RenderPass(scene, camera));
const ao = new GTAOPass(scene, camera, 4, 4); ao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: LOW ? 8 : 16 }); ao.blendIntensity = LOW ? .75 : .95; if (LOW) ao.updatePdMaterial({ samples: 8 }); { const f = ao.setSize.bind(ao), k = LOW || ULTRA ? .5 : 1; ao.setSize = (w, h) => f(Math.ceil(w * k), Math.ceil(h * k)); }
ao.setGBuffer(comp.renderTarget2.depthTexture); // reuse the main depth buffer instead of drawing the scene twice
comp.addPass(ao); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .55, 1.0); if (LOW) { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2); } comp.addPass(bloom); comp.addPass(new OutputPass()); setTime(0);
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT, spd: { value: 0 }, flash: { value: 0 }, car: { value: new THREE.Vector4(.5, .5, 0, 0) }, px: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float uT,spd,flash; uniform vec2 px; uniform vec4 car;
  float off(vec2 p){ return smoothstep(.92,1.22,length((p-car.xy)/max(car.zw,vec2(1e-4)))); }
  ${LOW ? '#define FX' : ''}
  float lm(vec2 p){return dot(texture2D(tDiffuse,p).rgb,vec3(.3,.59,.11));}
  void main(){ vec2 c=u-vec2(.5,.52); float r=length(c); vec3 k=texture2D(tDiffuse,u).rgb;
    vec3 b=(texture2D(tDiffuse,u+vec2(px.x,0.)).rgb+texture2D(tDiffuse,u-vec2(px.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,px.y)).rgb+texture2D(tDiffuse,u-vec2(0.,px.y)).rgb)*.25; 
    #ifdef FX
    float nw=lm(u-px),ne=lm(u+vec2(px.x,-px.y)),sw=lm(u+vec2(-px.x,px.y)),se=lm(u+px),mm=lm(u); vec2 dr=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float rd=max((nw+ne+sw+se)*.03,.008),im=1./(min(abs(dr.x),abs(dr.y))+rd); dr=clamp(dr*im,-8.,8.)*px;
    vec3 a1=.5*(texture2D(tDiffuse,u-dr/6.).rgb+texture2D(tDiffuse,u+dr/6.).rgb), a2=a1*.5+.25*(texture2D(tDiffuse,u-dr*.5).rgb+texture2D(tDiffuse,u+dr*.5).rgb); float l2=dot(a2,vec3(.3,.59,.11)); k=(l2<min(mm,min(min(nw,ne),min(sw,se)))||l2>max(mm,max(max(nw,ne),max(sw,se))))?a1:a2;
    k+=(k-b)*.2;
    #else
    k+=(k-b)*.35;
    #endif
    if(spd>.05){ float me=off(u); if(me>0.){ float w=spd*smoothstep(.3,.8,r)*.02, n=1.; vec3 s=k; for(int i=1;i<8;i++){ vec2 p=u-c*w*float(i)/4.; float a=off(p); s+=texture2D(tDiffuse,p).rgb*a; n+=a; } k=mix(k,s/n,me*smoothstep(.28,.45,r)); } } // the car itself always stays sharp
    float l=dot(k,vec3(.3,.59,.11)); k=clamp(k,0.,1.);
    k=mix(k,k*k*(3.-2.*k),.38);                                                      // print contrast
    l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,mix(.94,.78,smoothstep(.55,1.,l)));   // colour drains out of the highlights, as film does
    k+=(1.-smoothstep(0.,.45,l))*vec3(-.012,.004,.016); k*=mix(vec3(1.),vec3(1.035,1.,.93),smoothstep(.3,.9,l)); // cool shadows, warm highlights
    k=k*.965+.012; k=min(k,k-max(k-.8,0.)*.32);                                      // soft black, highlights that never clip to paper white
    k*=1.-smoothstep(.30,.95,r)*.46; k*=1.-smoothstep(.72,1.05,u.y)*.12;
    k+=(fract(sin(dot(floor(u*vec2(1920.,1080.))+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.034*(1.-l*.7); gl_FragColor=vec4(mix(k,vec3(1.),flash),1.); }`
}); comp.addPass(grade);
let q = 1; const PR = (w, h) => LOW ? Math.min(devicePixelRatio, 1.5) : ULTRA ? Math.min(Math.max(devicePixelRatio, 2160 / h), 3840 / w, 4) : Math.min(devicePixelRatio, 2); // ultra always draws about 3840x2160 and shrinks it to the window
function size() { const w = innerWidth || 1280, h = innerHeight || 720, p = PR(w, h) * q; renderer.setPixelRatio(p); renderer.setSize(w, h); comp.setPixelRatio(p); comp.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); grade.uniforms.px.value.set(1 / (w * p), 1 / (h * p)); }
if (LOW) q = Math.min(1, Math.sqrt(1.15e6 / (innerWidth * innerHeight || 1e6)) / Math.min(devicePixelRatio, 1.5)); const Q0 = q; // same pixel budget on any screen
addEventListener('resize', size); size();
// soft puffs: tyre smoke and sand
const PN = 90, pA = { p: new Float32Array(PN * 3), a: new Float32Array(PN * 2), c: new Float32Array(PN * 3) }, puffs = Array.from({ length: PN }, () => ({ l: 0 })); let pi = 0;
const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pA.p, 3)); pG.setAttribute('a', new THREE.BufferAttribute(pA.a, 2)); pG.setAttribute('c', new THREE.BufferAttribute(pA.c, 3));
const smoke = new THREE.Points(pG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 }, k: { value: 1 } }, vertexShader: 'attribute vec2 a; attribute vec3 c; varying vec3 vc; varying float o; uniform float h; void main(){ vc=c; o=a.y; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=a.y>.001?min(a.x*h/-p.z,380.):0.; }', fragmentShader: 'varying vec3 vc; varying float o; uniform float k; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float n=.75+.25*sin(q.x*17.+vc.r*40.)*sin(q.y*15.); gl_FragColor=vec4(vc*k,o*n*smoothstep(1.,.1,r)); }' })); smoke.frustumCulled = false; smoke.userData.noAO = true; smoke.renderOrder = 4; scene.add(smoke);
function puff(x, y, z, c, s, o) { const e = puffs[pi = (pi + 1) % PN]; Object.assign(e, { x, y, z, c, s, o, l: 1, vx: rr(-.6, .6), vy: rr(.4, 1.1), vz: rr(-.6, .6) }); return e; }
function puffStep(dt) { smoke.material.uniforms.h.value = renderer.domElement.height * 1.1; smoke.material.uniforms.k.value = lerp(1, .22, night); puffs.forEach((e, i) => { if (e.l > 0) { e.l -= dt * .9; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.s += dt * 2.6; } pA.p.set([e.x || 0, e.y || 0, e.z || 0], i * 3); pA.a.set([e.s || 0, e.l > 0 ? e.o * Math.min(1, (1 - e.l) * 9) * e.l * e.l : 0], i * 2); if (e.c) pA.c.set(e.c, i * 3); }); for (const k in pG.attributes) pG.attributes[k].needsUpdate = true; }

// ------------------------------------------------------------- input
const key = {}, hit = {}, joy = { x: 0, y: 0 }, touch = matchMedia('(pointer:coarse)').matches; let locked = false, drag = null, on = false, camYaw = 0, camP = .12, lookT = 0;
addEventListener('keydown', e => { if (!on) return; if (!e.repeat) hit[e.code] = 1; key[e.code] = 1; if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { key[e.code] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
const look = (x, y) => { camYaw -= x; camP = clamp(camP + y, -.45, 1.1); lookT = 1.6; }, cv = renderer.domElement;
const grab = () => { if (touch) return; try { cv.requestPointerLock()?.catch?.(() => {}); } catch { /* dragging still looks around */ } };
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === cv; });
addEventListener('mousemove', e => { if (locked) look(e.movementX * .0024, e.movementY * .0021); });
cv.addEventListener('pointerdown', e => { if (!on) return; if (e.pointerType === 'mouse' && !locked) grab(); drag = [e.pointerId, e.clientX, e.clientY]; });
addEventListener('pointermove', e => { if (drag && drag[0] === e.pointerId && !locked) { look((e.clientX - drag[1]) * .005, (e.clientY - drag[2]) * .004); drag = [e.pointerId, e.clientX, e.clientY]; } });
addEventListener('pointerup', e => { if (drag?.[0] === e.pointerId) drag = null; });
if (touch) {
  document.body.classList.add('touch'); const s = $('stick'), n = s.firstElementChild;
  const mv = e => { const r = s.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); joy.x = x / l; joy.y = -y / l; n.style.transform = `translate(${joy.x * 34}px,${-joy.y * 34}px)`; };
  s.onpointerdown = e => { s.setPointerCapture(e.pointerId); mv(e); }; s.onpointermove = e => { if (s.hasPointerCapture(e.pointerId)) mv(e); }; s.onpointerup = s.onpointercancel = () => { joy.x = joy.y = 0; n.style.transform = ''; };
  $('act').onpointerdown = () => { hit.KeyE = 1; };
}
const axis = () => ({ x: clamp((key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0) + joy.x, -1, 1), y: clamp((key.KeyW || key.ArrowUp ? 1 : 0) - (key.KeyS || key.ArrowDown ? 1 : 0) + joy.y, -1, 1) });

// ------------------------------------------------------------- sound (all synthesised)
let A, radio = true, track = 0, songSrc = null; const tracks = []; const snd = {}, mid = n => 440 * 2 ** ((n - 69) / 12);
function audio() {
  try {
    A = new AudioContext(); const out = A.createGain(), cp = A.createDynamicsCompressor(); out.gain.value = .6; cp.threshold.value = -14; cp.ratio.value = 4; out.connect(cp).connect(A.destination); snd.out = out;
    const len = A.sampleRate * 2, nb = snd.nb = A.createBuffer(1, len, A.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const nz = (f, t = 'lowpass') => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = nb; s.loop = true; b.type = t; b.frequency.value = f; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return g.gain; };
    snd.sea = nz(520); snd.wind = nz(300); snd.tyre = nz(900, 'bandpass');
    snd.eng = { van: new Engine(A, out, 'van'), super: new Engine(A, out, 'super') }; snd.squeal = nz(1150, 'bandpass');
    snd.pan = A.createStereoPanner(); snd.pan.connect(out); snd.by = { van: new Engine(A, snd.pan, 'van'), super: new Engine(A, snd.pan, 'super') };
    snd.club = A.createGain(); snd.club.gain.value = 0; snd.clubF = A.createBiquadFilter(); snd.clubF.frequency.value = 300; snd.club.connect(snd.clubF).connect(out);
    snd.rg = A.createGain(); snd.rg.gain.value = 0; const rf = snd.rf = A.createBiquadFilter(); rf.frequency.value = 9000; snd.rg.connect(rf).connect(out); playSong(0);
  } catch { A = null; }
}
const tone = (f, t = .12, v = .12, type = 'sine', when = 0, dst) => { if (!A) return; const s = A.currentTime + Math.max(0, when), o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .01); g.gain.exponentialRampToValueAtTime(.0008, s + t); o.connect(g).connect(dst || snd.out); o.start(s); o.stop(s + t + .05); };
const thud = (v, f = 500) => { if (!A) return; const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = snd.nb; b.frequency.value = f; g.gain.setValueAtTime(v, A.currentTime); g.gain.exponentialRampToValueAtTime(.001, A.currentTime + .12); s.connect(b).connect(g).connect(snd.out); s.start(0, Math.random()); s.stop(A.currentTime + .14); };
let clubNext = 0, cb = 0;
function clubTick() { // house beat, scheduled in sixteenths
  if (clubNext < A.currentTime - .4) clubNext = A.currentTime + .05; const d = snd.club;
  while (clubNext < A.currentTime + .25) { const w = clubNext - A.currentTime, i = cb & 15, bar = cb >> 4, n = [45, 41, 48, 43][bar & 3]; if (i % 4 === 0) { const s = clubNext, o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(150, s); o.frequency.exponentialRampToValueAtTime(46, s + .09); g.gain.setValueAtTime(.95, s); g.gain.exponentialRampToValueAtTime(.001, s + .3); o.connect(g).connect(d); o.start(s); o.stop(s + .32); } if (i % 4 === 2) { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = snd.nb; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(.3, clubNext); g.gain.exponentialRampToValueAtTime(.001, clubNext + .07); s.connect(f).connect(g).connect(d); s.start(clubNext, Math.random()); s.stop(clubNext + .08); }
    if (i % 4 !== 0) tone(mid(n - 12), .13, .3, 'sawtooth', w, d); if ([0, 3, 6, 11, 14].includes(i)) [0, 3, 7, 10].forEach(k => tone(mid(n + 24 + k), .18, .07, 'sawtooth', w, d)); clubNext += 60 / 124 / 4; cb++; }
}
const pop = () => { for (let i = 0; i < 3; i++) setTimeout(() => thud(.16 + Math.random() * .16, 1500), 60 + i * 70 + Math.random() * 50); };
const chime = () => [659, 880, 1175].forEach((f, i) => tone(f, .35, .1, 'triangle', i * .08));
function playSong(i) { // the radio: original rock tracks, baked while the game loads
  track = i % SONGS.length; const t = tracks[track] ??= song(track); t.b ??= (() => { const b = A.createBuffer(2, t.len, t.sr); t.out.forEach((c, k) => b.copyToChannel(c, k)); return b; })();
  try { songSrc?.stop(); } catch { /* not started */ } songSrc = A.createBufferSource(); songSrc.buffer = t.b; const me = songSrc; let left = 3; const go = () => { songSrc.connect(snd.rg); songSrc.start(); songSrc.loop = true; }; go(); clearTimeout(snd.nx); snd.nx = setTimeout(() => { if (songSrc === me) playSong(track + 1); }, t.len / t.sr * left * 1000);
}

// ------------------------------------------------------------- game state
const P = { x: SPOTS.bed[0], z: SPOTS.bed[1], y: .6, vy: 0, yaw: .3, v: 0, st: 1, step: 0 };
const C = { x: SPOTS.van[0], z: SPOTS.van[1], yaw: 0, v: 0, lat: 0, st: 0, y: 0, pit: 0, rol: 0, run: 0, pv: 0, ac: 0, bx: 0, bxv: 0, bz: 0, bzv: 0, by: 0, byv: 0, slip: 0, lock: 0 };
const Bk = { x: SPOTS.bike[0], z: SPOTS.bike[1], yaw: 1.5, v: 0, ph: 0, st: 0 }, Tg = { x: SPOTS.tiger[0], z: SPOTS.tiger[1], yaw: 0, v: 0, t: 0, go: 0, w: 0 };
let danced = 0, mode = 'foot', stage = 1, job = false, ring = 0, camD = 3, camTY = 0, sitT = 0, farView = 0, snap = false, shake = 0, clock = 13 * 60 + 2;
const inside = (x, z) => INSIDE.findIndex(r => x > r[0] && x < r[1] && z > r[2] && z < r[3]);
const O = ['', 'Get into any car you like', 'Drive to Pelican Mart', 'Pick up beach supplies', 'Pay at the counter', 'Get back behind the wheel', 'Drive to Coral Key Beach', 'Set up the umbrella', 'Ride the beach cruiser through the rings', 'Take a photo of the tiger', 'Lie back and watch the sunset', 'Head to Coral Club for the night'];
const MSG = { 3: ['Pelican Mart', 'Sunscreen, cold drinks, snacks and a shirt'], 5: ['Stocked up', 'Nice shirt. Next stop, the beach'], 7: ['Coral Key Beach', 'Your spot is marked on the sand'], 8: ['Shade sorted', 'There is a beach cruiser waiting for you'], 9: ['Smooth riding', 'Is that a tiger?'], 10: ['One for the fridge', 'Your lounger is ready'] };
let toastId; const toast = (t, s = '') => { const e = $('toast'), b = document.createElement('b'), i = document.createElement('span'); b.textContent = t; i.textContent = s; e.replaceChildren(b, i); e.className = 'on'; clearTimeout(toastId); toastId = setTimeout(() => { e.className = ''; }, 3600); };
const obj = () => { if (!job) { $('obj').textContent = touch ? 'Free roam. Tap here for the beach day' : 'Free roam'; return; } let t = O[stage]; if (stage === 11 && danced) t = ''; if (stage === 3) t += ` · ${GOODS.filter(k => items[k].got).length} of 4`; if (stage === 8) t += ` · ${ring} of ${rings.length}`; $('obj').textContent = t; };
const next = () => { stage++; if (stage === 3 && GOODS.every(j => items[j].got)) stage = 4; if (stage === 8) ring = 0; obj(); chime(); if (MSG[stage]) toast(...MSG[stage]); };
const toggleJob = () => { job = !job; obj(); chime(); if (job) toast('Beach day', O[stage]); else toast('Free roam', 'Go anywhere, drive anything'); }; $('obj').onclick = toggleJob;
const target = () => { // [x, z, marker radius]
  if (!job) return null;
  switch (stage) {
    case 1: case 5: return mode === 'van' ? null : [C.x, C.z, 0]; case 2: return [...SPOTS.shopPark, 3];
    case 3: { const k = GOODS.find(j => !items[j].got); return k ? [items[k].x, items[k].z, 0] : null; } case 4: return [...SPOTS.pay, .6]; case 6: return [...SPOTS.beachPark, 3.2]; case 7: return [...SPOTS.umbrella, 1];
    case 8: return mode === 'bike' ? [rings[ring].position.x, rings[ring].position.z, 0] : [Bk.x, Bk.z, .9]; case 9: return [Tg.x, Tg.z, 0]; case 10: return mode === 'sit' ? null : [...SPOTS.chair, 0]; case 11: return mode === 'dance' || danced ? null : [...SPOTS.club, 0];
  } return null;
};
function checkpoint(n) { // jump straight to a point in the day
  enter(rides[0]); mode = 'foot'; job = true; stage = Math.max(1, n); ring = 0; todWant = 0; setTime(0); for (const k in items) { items[k].got = n > 3; items[k].g.visible = !items[k].got; } world.umbrella.visible = n > 7; me.wear(n > 4);
  const p = n === 0 ? SPOTS.bed : n === 1 ? [5.2, -16.5] : n < 3 ? [16, -10] : n < 6 ? [449, 37] : n === 6 ? [447, 28] : [962, 256]; Object.assign(P, { x: p[0], z: p[1], y: groundAt(...p, 2), vy: 0, v: 0, yaw: n < 7 ? 0 : .4 }); camYaw = P.yaw;
  Object.assign(C, n < 3 ? { x: SPOTS.van[0], z: SPOTS.van[1], yaw: 0 } : n < 7 ? { x: 449, z: 31, yaw: 0 } : { x: 956, z: 228, yaw: .2 }, { v: 0 }); C.y = groundAt(C.x, C.z, 2); if (n === 2 || n === 6) { mode = 'van'; camYaw = C.yaw; } obj();
}

// ------------------------------------------------------------- movement
function push(p, r, y, h = 1.6) {
  let bump = 0;
  for (const c of colliders) {
    if (p.x < c.x0 - r || p.x > c.x1 + r || p.z < c.z0 - r || p.z > c.z1 + r || c.y1 < y + .42 || c.y0 > y + h) continue;
    const dx = p.x - clamp(p.x, c.x0, c.x1), dz = p.z - clamp(p.z, c.z0, c.z1), d = Math.hypot(dx, dz); if (d >= r) continue; bump = 1;
    if (d < 1e-4) { const o = [[p.x - c.x0, -1, 0], [c.x1 - p.x, 1, 0], [p.z - c.z0, 0, -1], [c.z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + r); p.z += o[2] * (o[0] + r); } else { p.x += dx / d * (r - d); p.z += dz / d * (r - d); }
  } return bump;
}
// the tunnels: walls inside, and no way round the outside
const tunnel = p => p.x < TUN[0][1] || p.x > TUN[1][0];
function bounds(p, w) {
  if (p.x > TUN[0][1] + 2 && p.x < TUN[1][0] - 2) return 0; const l = Math.hypot(1, roadSlope(p.x)), o = (p.z - roadZ(p.x)) / l, m = HW + .75 - w;
  if (Math.abs(o) > HW + 1.4) { p.x = clamp(p.x, TUN[0][1] + 2, TUN[1][0] - 2); return 1; } if (Math.abs(o) <= m) return 0; p.z = roadZ(p.x) + Math.sign(o) * m * l; return .3;
}
function wrap(p) { const k = p.x > LOOP.e ? -1 : p.x < LOOP.w ? 1 : 0; p.x += k * LOOP.dx; p.z += k * LOOP.dz; return k; } // round the loop
const gap = (from, to, dir) => (((to - from) * dir) % LOOP.dx + LOOP.dx) % LOOP.dx; // distance along the loop
const rail = (p, w) => { if (p.x < 612 || p.x > 752 || roadDist(p.x, p.z) > HW + 2) return 0; const l = Math.hypot(1, roadSlope(p.x)), o = (p.z - roadZ(p.x)) / l, m = HW - w; if (Math.abs(o) <= m) return 0; p.z = roadZ(p.x) + Math.sign(o) * m * l; return 1; };
function foot(dt) {
  const a = axis(), m = Math.min(1, Math.hypot(a.x, a.y)), swim = terrain(P.x, P.z) < SEA - 1.05 && P.y < SEA, run = (key.ShiftLeft || key.ShiftRight || touch && m > .95 && inside(P.x, P.z) < 0) && P.st > .02;
  P.v = damp(P.v, m * (swim ? 2.4 : run ? 7.2 : 3.1), m > .05 ? 15 : 20, dt); P.st = clamp(P.st + (run && m ? -dt * .035 : dt * .16));
  if (m > .05) { const d = Math.atan2(a.y * Math.sin(camYaw) - a.x * Math.cos(camYaw), a.y * Math.cos(camYaw) + a.x * Math.sin(camYaw)); P.yaw += angD(P.yaw, d) * (1 - Math.exp(-dt * 19)); }
  P.x += Math.sin(P.yaw) * P.v * dt; P.z += Math.cos(P.yaw) * P.v * dt; push(P, .27, P.y); rail(P, .5); bounds(P, .4);
  for (const r of rides) { const o = r === ride ? C : r; if (Math.abs(P.x - o.x) > 4 || Math.abs(P.z - o.z) > 4) continue; const H = r.sp.r + 1.1, W = 1.28, s = Math.sin(o.yaw), c = Math.cos(o.yaw), dx = P.x - o.x, dz = P.z - o.z; let l = dx * s + dz * c, w = dx * c - dz * s; if (Math.abs(l) < H && Math.abs(w) < W) { if (Math.abs(w) / W > Math.abs(l) / H) w = Math.sign(w) * W; else l = Math.sign(l) * H; P.x = o.x + l * s + w * c; P.z = o.z + l * c - w * s; } }
  P.z = clamp(P.z, -200, 440); wrap(P);
  const g = groundAt(P.x, P.z, P.y), fl = swim ? SEA - 1.25 : g; if (hit.Space && P.y <= fl + .03 && !swim) P.vy = 4.3; P.vy -= 12 * dt; P.y += P.vy * dt;
  if (P.y <= fl) { P.y = P.y < fl - .02 ? damp(P.y, fl, 22, dt) : fl; P.vy = Math.max(0, P.vy); } else if (P.y - fl < .3 && P.vy <= 0) { P.y = damp(P.y, fl, 14, dt); P.vy = 0; }
  if (swim) { me.swim(uT.value * 3.8); P.y = damp(P.y, SEA - 1.25, 4, dt); } else { me.walk(dt, P.v); if (P.v > .5 && P.y - g < .1) { P.step += P.v * dt; if (P.step > (run ? 1.4 : 1.0)) { P.step = 0; thud(run ? .07 : .035, isBeach(P.x, P.z) ? 380 : 900); } } }
  me.root.position.set(P.x, P.y, P.z); me.root.rotation.set(0, P.yaw, 0);
}
function drive(dt) {
  const a = axis(), hb = key.Space, sand = isBeach(C.x, C.z), rough = !sand && roadDist(C.x, C.z) > HW + 1 && Math.abs(C.x - ACCESS) > 6 && !(C.x > 410 && C.x < 495 && C.z > 0), T = spec, sup = T.kind === 'super', top = sand ? (sup ? 19 : 15) : rough ? (sup ? 16 : 13) : T.top;
  const f = a.y > 0 ? (C.v < 0 ? T.brake : T.acc * (sand ? .7 : 1) * (1 - clamp(C.v / top)) ** (sup ? .8 : 1)) : a.y < 0 ? (C.v > .5 ? -T.brake : -4 * (1 - clamp(-C.v / 7))) : 0;
  C.v += f * dt * Math.abs(a.y); if (C.v > top) C.v = damp(C.v, top, 1.6, dt); C.v -= C.v * (a.y ? .02 : .32) * dt; if (hb) C.v = damp(C.v, 0, 1.6, dt); if (!a.y && Math.abs(C.v) < .15) C.v = 0;
  C.st = damp(C.st, -a.x * lerp(...T.steer, ss(2, sup ? 42 : 28, Math.abs(C.v)) ** (sup ? .6 : 1)), sup ? 8 : 6, dt); const tr = C.v * Math.tan(C.st) / T.wb * (hb ? 1.7 : 1); C.yaw += tr * dt; C.lat = damp(C.lat, tr * C.v * (hb ? .22 : .03), hb ? 3 : 7, dt);
  C.lock = hb && Math.abs(C.v) > 1; C.slip = sup && a.y > 0 && C.v > -1 && C.v < 16 ? (1 - Math.max(0, C.v) / 16) * 26 : 0; // rear wheels lock on the handbrake and spin up on a hard launch
  const s = Math.sin(C.yaw), c = Math.cos(C.yaw), ox = C.x, oz = C.z; C.x += (s * C.v - c * C.lat) * dt; C.z += (c * C.v + s * C.lat) * dt;
  if (Math.abs(C.v) > 5 && (sand || rough || Math.abs(C.lat) > 2.2 || hb || sup && a.y > 0 && C.v < 11) && rnd() < dt * 34) for (const e of [-.8, .8]) puff(C.x - s * T.ax + c * e, C.y + .15, C.z - c * T.ax - s * e, sand || rough ? [.72, .63, .5] : [.78, .78, .8], .5, sand ? .3 : .22);
  let b = 0;
  for (const o of [T.r, 0, -T.r]) { const p = { x: C.x + s * o, z: C.z + c * o }, x = p.x, z = p.z; if (push(p, 1.02, C.y, 1.9)) b = 1; if (rail(p, 1.25)) b = b || .3; { const q = bounds(p, 1.15); if (q) b = Math.max(b, q); } C.x += p.x - x; C.z += p.z - z; C.yaw += clamp(((p.x - x) * c - (p.z - z) * s) * o * .06, -.05, .05); }
  if (b) { const mv = Math.hypot(C.x - ox, C.z - oz) / dt; if (Math.abs(C.v) > mv + 1.2) { if (Math.abs(C.v) > 5 && b === 1) { thud(.5, 260); shake = .3; } C.v = Math.sign(C.v) * mv * .8; } }
  for (const t of [...traffic, ...rides]) { if (t === ride) continue; if (!t.dir) t.v = 0; // both vehicles are treated as a row of circles
    const k = t.car.position; if (Math.hypot(C.x - k.x, C.z - k.z) > 6 || Math.abs(k.y - C.y) > 2) continue; const ry = t.car.rotation.y, ts = Math.sin(ry), tc = Math.cos(ry); let hitV = 0;
    for (const o of [T.r * .92, 0, -T.r * .92]) for (const e of [1.4, -1.4]) { const dx = C.x + s * o - k.x - ts * e, dz = C.z + c * o - k.z - tc * e, d = Math.hypot(dx, dz) || 1; if (d < 2.05) { C.x += dx / d * (2.05 - d); C.z += dz / d * (2.05 - d); hitV = 1; } }
    if (hitV) { const rel = Math.hypot(s * C.v - ts * t.v, c * C.v - tc * t.v), ahead = (k.x - C.x) * s + (k.z - C.z) * c > 0; if (rel > 4) { thud(.5, 240); shake = .3; t.v *= .5; } if (ahead && C.v > 0) C.v = Math.min(C.v * .7, Math.max(0, t.v)); }
  }
  C.z = clamp(C.z, -200, 430); { const k = wrap(C); if (k) for (const e of puffs) { e.x += k * LOOP.dx; e.z += k * LOOP.dz; } }
  const home = () => { if (C.x > 760 && C.x < 1300) { C.x = ACCESS; C.z = 224; C.yaw = 0; } else { if (C.x > 600 && C.x < 760) C.x = 600; C.z = roadZ(C.x) + 2.6; C.yaw = Math.PI / 2; } C.v = 0; C.y = groundAt(C.x, C.z); };
  if (groundAt(C.x, C.z, C.y) < SEA - .75) { toast('Too deep to drive', 'Back on dry land'); home(); }
  if (hit.KeyR) home(); if (hit.KeyH) { tone(392, .4, .16, 'square'); tone(494, .4, .13, 'square'); } 
}
function poseVan(dt) {
  const s = Math.sin(C.yaw), c = Math.cos(C.yaw), [a, b, d, e] = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(o => [o[0], o[1] * spec.ax]).map(o => groundAt(C.x + s * o[1] + c * o[0], C.z + c * o[1] - s * o[0], C.y + .8));
  if (mode !== 'van') C.slip = C.lock = 0;
  C.y = damp(C.y, (a + b + d + e) / 4, 16, dt); C.pit = damp(C.pit, -Math.atan2((a + b - d - e) / 2, spec.ax * 2), 11, dt); C.rol = damp(C.rol, Math.atan2((a + d - b - e) / 2, 2), 11, dt);
  van.position.set(C.x, C.y, C.z); van.rotation.set(C.pit, C.yaw, C.rol, 'YXZ'); const vv = C.fv ?? C.v, n = isBeach(C.x, C.z) ? .9 : .16; C.run += Math.abs(vv) * dt;
  // body on springs: squats under power, dives under braking, leans in corners, rides over the surface
  if (dt > 1e-5) { const ac = clamp((vv - C.pv) / dt, -26, 18); C.pv = vv; C.ac = damp(C.ac, ac, 9, dt); } const k = spec.kind === 'super' ? .0016 : .0042, h = Math.min(dt, .034), bump = f => (Math.sin(C.run * f) + Math.sin(C.run * f * 1.71 + 1.3) * .6) * Math.min(1, Math.abs(vv) / 5) * n;
  const sp = (o, v, to, w, z) => { C[v] += (-(C[o] - to) * w * w - C[v] * 2 * z * w) * h; C[o] += C[v] * h; };
  sp('bx', 'bxv', -C.ac * k + bump(.83) * .006, 13, .42); sp('bz', 'bzv', clamp(C.st * vv * Math.abs(vv) / spec.wb, -11, 11) * -.0085 * spec.roll + bump(.61) * .007, 12, .4); sp('by', 'byv', bump(1.13) * .012, 15, .45); van.body.rotation.set(C.bx, 0, C.bz); van.body.position.y = C.by;
  const tn = Math.tan(C.st);
  for (const w of van.wheels) { // every wheel turns at its own speed, steers on its own arc and follows the ground under it
    w.p.rotation.y = w.front && Math.abs(tn) > 1e-3 ? Math.atan(spec.wb / (spec.wb / tn - w.x)) : 0; if (Math.abs(w.p.rotation.y) > 1) w.p.rotation.y = C.st;
    const plane = C.y - w.z * Math.sin(C.pit) + w.x * Math.sin(C.rol), g = groundAt(C.x + s * w.z + c * w.x, C.z + c * w.z - s * w.x, C.y + .8); w.dy = damp(w.dy || 0, clamp(g - plane + bump(1.9 + w.x * .1) * .008, -.09, .08), 26, dt); w.p.position.y = w.y + w.dy;
    van.roll(w, (vv * (1 - tn * w.x / spec.wb) + (w.front ? 0 : C.slip)) / van.R * (C.lock && !w.front ? 0 : 1), dt);
  }
}
function enter(r) { if (r !== ride) { Object.assign(ride, { x: C.x, y: C.y, z: C.z, yaw: C.yaw }); ride = r; van = r.car; spec = r.sp; Object.assign(C, { x: r.x, y: r.y, z: r.z, yaw: r.yaw, v: 0, lat: 0, st: 0, pit: 0, rol: 0 }); } }
// take a car out of the traffic: the driver hops out and heads for the pavement
function take2(c) {
  traffic.splice(traffic.indexOf(c), 1); const k = c.car, r = { car: k, sp: c.sp, x: k.position.x, y: k.position.y, z: k.position.z, yaw: k.rotation.y, was: c }; k.rotation.x = 0; rides.push(r); thud(.3, 300);
  const s = Math.sin(r.yaw), q = Math.cos(r.yaw), n = driver; n.x = r.x + q * 1.9; n.z = r.z - s * 1.9; const l = Math.hypot(1, roadSlope(n.x)), sd = Math.sign(n.z - roadZ(n.x)) || 1; n.act = 'walk'; n.hx = n.x; n.hz = roadZ(n.x) + sd * (HW + 3.2) * l; n.r = 2; n.t = 6; n.stop = false; n.sp = 2.6; n.yaw = Math.atan2(n.hx - n.x, n.hz - n.z); n.h.root.rotation.y = n.yaw; return r;
}
function recycle() { // cars left behind rejoin the traffic somewhere out of sight
  const a = at(); for (const r of rides) if (r.was && r !== ride && Math.hypot(r.x - a.x, r.z - a.z) > 260) { rides.splice(rides.indexOf(r), 1); const c = r.was; c.x = a.x + 900; if (c.x > LOOP.e) c.x -= LOOP.dx; c.v = 8; c.off = 0; r.car.body.rotation.set(0, 0, 0); r.car.body.position.y = 0; for (const w of r.car.wheels) { w.p.rotation.y = 0; w.p.position.y = w.y; w.dy = 0; } traffic.push(c); return; }
}
function rideBike(dt) {
  const a = axis(); Bk.v += (a.y > 0 ? 4.2 * (1 - Bk.v / (key.ShiftLeft ? 9 : 6.5)) : a.y < 0 ? -7 : -.7) * dt; Bk.v = clamp(Bk.v, a.y < 0 ? -1.2 : 0, 9); Bk.st = damp(Bk.st, -a.x * .55, 6, dt); Bk.yaw += Bk.st * clamp(Bk.v, -2, 3.6) * .85 * dt;
  Bk.x += Math.sin(Bk.yaw) * Bk.v * dt; Bk.z += Math.cos(Bk.yaw) * Bk.v * dt; if (push(Bk, .45, groundAt(Bk.x, Bk.z)) || terrain(Bk.x, Bk.z) < SEA - .2 || bounds(Bk, .5)) Bk.v *= .9; wrap(Bk); Bk.ph += Bk.v * dt * 1.5; me.bike(Bk.ph); P.x = Bk.x; P.z = Bk.z; P.yaw = Bk.yaw; P.y = groundAt(Bk.x, Bk.z);
  if (job && stage === 8) { const r = rings[ring].position; if (Math.hypot(r.x - Bk.x, r.z - Bk.z) < 1.9) { ring++; tone(520 + ring * 90, .3, .16, 'triangle'); if (ring >= rings.length) next(); else obj(); } }
  if (hit.KeyH) { tone(1900, .5, .1); tone(1900, .5, .08, 'sine', .16); }
}
function poseBike() {
  const y = groundAt(Bk.x, Bk.z), f = groundAt(Bk.x + Math.sin(Bk.yaw) * .6, Bk.z + Math.cos(Bk.yaw) * .6); bike.position.set(Bk.x, y, Bk.z); bike.rotation.set(-(f - y) * 1.4, Bk.yaw, mode === 'bike' ? -Bk.st * Bk.v * .06 : .14, 'YXZ'); for (const w of bike.wheels) w.rotation.x = Bk.ph * 2;
  if (mode === 'bike') { me.root.position.copy(bike.position); me.root.quaternion.copy(bike.quaternion); me.root.translateZ(-.24); }
}
function lounge(dt) {
  sitT += dt; P.x = SPOTS.chair[0]; P.z = SPOTS.chair[1]; P.y = groundAt(P.x, P.z); P.yaw = 0; me.sit(.34, .5, 1.5); const b = me.b; b.hips.position.z = -.1; b.legL.rotation.x = b.legR.rotation.x = -1.02; b.shinL.rotation.x = b.shinR.rotation.x = .05; b.head.rotation.x = .25; b.armL.rotation.set(.12, 0, -.06); b.armR.rotation.set(.12, 0, .06); b.foreL.rotation.set(-.62, 0, -.5); b.foreR.rotation.set(-.62, 0, .5); me.root.position.set(P.x, P.y, P.z); me.root.rotation.set(0, 0, 0);
  if (job && stage === 10 && sitT > 12) { stage = 11; $('end').className = 'on'; $('obj').textContent = ''; chime(); setTimeout(() => { $('end').className = ''; toast('Night falls', 'Coral Club is lighting up along the beach'); todWant = 2; obj(); }, 8000); }
}

// ------------------------------------------------------------- interactions
const near = (x, z, r) => Math.hypot(P.x - x, P.z - z) < r;
const take = k => { items[k].got = true; items[k].g.visible = false; tone(780, .14, .12, 'triangle'); tone(1040, .2, .12, 'triangle', .07); };
function interact() {
  if (mode === 'van') return Math.abs(C.v) < 3 ? ['Get out', () => { mode = 'foot'; C.v = 0; P.x = C.x + Math.cos(C.yaw) * 1.75; P.z = C.z - Math.sin(C.yaw) * 1.75; P.y = groundAt(P.x, P.z, C.y + .5); P.yaw = C.yaw; P.v = 0; thud(.3, 300); }] : null;
  if (mode === 'bike') return Bk.v < 4 ? ['Hop off', () => { mode = 'foot'; P.x += Math.cos(Bk.yaw) * .8; P.z -= Math.sin(Bk.yaw) * .8; Bk.v = 0; }] : null;
  if (mode === 'dance') return ['Stop dancing', () => { mode = 'foot'; me.b.hips.position.x = 0; }];
  if (mode === 'sit') return sitT > 9 ? ['Stand up', () => { mode = 'foot'; P.z += 1.5; me.b.hips.position.z = 0; }] : null;
  for (const k of GOODS) if (!items[k].got && near(items[k].x, items[k].z, 2)) return ['Take ' + items[k].n, () => { take(k); obj(); if (k === 'shirt' && !(job && stage === 3)) me.wear(true); if (job && stage === 3 && GOODS.every(j => items[j].got)) { stage = 4; obj(); chime(); toast('That is everything', 'Take it to the counter'); } }];
  if (job && stage === 4 && near(...SPOTS.pay, 1.8)) return ['Pay $34.50', () => { me.wear(true); next(); }];
  if (job && stage === 7 && near(...SPOTS.umbrella, 3.6)) return ['Set up the umbrella', () => { world.umbrella.visible = true; world.umbrella.scale.setScalar(.05); next(); }];
  if (near(...SPOTS.chair, 4)) return ['Lie back', () => { mode = 'sit'; sitT = 0; todWant = job && stage === 10 ? 1 : (Math.round(tod) + 1) % 3; camYaw = -.35; camP = .1; }];
  if (job && stage === 9) { const d = Math.hypot(Tg.x - P.x, Tg.z - P.z), f = Math.abs(angD(camYaw, Math.atan2(Tg.x - P.x, Tg.z - P.z))); if (d < 24 && f < .42) return ['Take the photo', () => { snap = true; }]; }
  if (near(Bk.x, Bk.z, 2.6)) return ['Ride the cruiser', () => { mode = 'bike'; Bk.v = 0; camYaw = Bk.yaw; }];
  if (Math.abs(P.x - 1212) < 9.5 && Math.abs(P.z - 242) < 7) return ['Dance', () => { mode = 'dance'; P.v = 0; if (!danced && job && stage === 11) { danced = 1; chime(); toast('Coral Club', 'Best seat in town: no seat at all'); } }];
  let best = 3.8, pickd = null; for (const r of rides) { const o = r === ride ? C : r, d = Math.hypot(P.x - o.x, P.z - o.z); if (Math.abs(P.y - o.y) < 1.6 && d < best) { best = d; pickd = r; } }
  best = Math.min(best, 4.6); for (const c of traffic) { const o = c.car.position, d = Math.hypot(P.x - o.x, P.z - o.z); if (c.v < 9 && Math.abs(P.y - o.y) < 1.6 && d < best) { best = d; pickd = c; } }
  if (pickd) return [(pickd.dir ? 'Take the ' : 'Drive the ') + pickd.sp.name, () => { const r = pickd.dir ? take2(pickd) : pickd; enter(r); mode = 'van'; thud(.3, 300); if (snd.eng) { const e = snd.eng[r.sp.kind]; e.rpm = e.K.red * .55; e.g = 0; } camYaw = C.yaw; }];
  return null;
}

// ------------------------------------------------------------- crowd, traffic, tiger
const at = () => mode === 'van' ? C : P;
let fr = 0, volley = null; const lod = d => LOW && !shot ? (d < 11 ? 0 : d < 30 ? 1 : 2) : d < 32 ? 0 : d < 80 ? 1 : 2;
function life(dt, t) {
  const a = at(), cp = camera.position, far = (LOW ? 120 : 190) * (shot ? 1.6 : 1); fr++;
  const dt0 = dt; for (const n of npcs) {
    dt = dt0; const o = n.h.root, d = Math.hypot(n.x - cp.x, n.z - cp.z); o.visible = d < far; if (!o.visible) continue; const nr = d < (shot ? 40 : 20); if (nr !== n.nr || (d < 42) !== n.sh) n.h.detail(n.nr = nr, n.sh = d < 42); if (d > 55 && (fr + n.f) % 3 && n.act !== 'dance') continue; const k3 = d > 55 && n.act !== 'dance' ? 3 : 1; dt = dt0 * k3;
    if (mode === 'van') { const dx = n.x - C.x, dz = n.z - C.z, r = Math.hypot(dx, dz) || 1; if (r < 3.6 && Math.abs(C.v) > .5) { n.x += dx / r * dt * 16; n.z += dz / r * dt * 16; o.position.set(n.x, groundAt(n.x, n.z, 1), n.z); if (n.act !== 'sit') n.h.walk(dt, 5); continue; } }
    if (n.act === 'walk' || n.act === 'stroll') {
      n.t -= dt; if (n.t < 0) { n.t = rr(4, 11); if (n.act === 'stroll') { if (n.x > 1250) n.yaw = -1.571; if (n.x < 975) n.yaw = 1.571; } else n.yaw = Math.hypot(n.x - n.hx, n.z - n.hz) > n.r ? Math.atan2(n.hx - n.x, n.hz - n.z) : pick([1.57, -1.57]) + rr(-.4, .4); n.stop = n.act === 'walk' && rnd() < .3; }
      const v = n.stop ? 0 : n.sp; o.rotation.y += angD(o.rotation.y, n.yaw) * Math.min(1, dt * 4); n.x += Math.sin(o.rotation.y) * v * dt; n.z += Math.cos(o.rotation.y) * v * dt; o.position.set(n.x, groundAt(n.x, n.z), n.z); n.h.walk(dt, v);
    } else if (n.act === 'dance') n.h.dance(t, n.k); else if (n.act === 'stand' && d < 60) { n.h.stand(t); if (Math.hypot(a.x - n.x, a.z - n.z) < 6) n.h.b.head.rotation.y = clamp(angD(o.rotation.y, Math.atan2(a.x - n.x, a.z - n.z)), -.9, .9); }
  }
  dt = dt0; { // volleyball: one long rally
    const T = 1.25, i = Math.floor(t / T), u = t / T - i, [nx, nz] = SPOTS.net, V = volley ??= npcs.filter(n => n.act === 'volley'), p = V[[0, 2, 1, 3][i % 4]], w = V[[0, 2, 1, 3][(i + 1) % 4]], gy = groundAt(nx, nz); ball.position.set(lerp(p.x, w.x, u) , gy + 1.95 + 4 * u * (1 - u) * 1.9, lerp(p.z, w.z, u)); ball.rotation.x = t * 5;
    for (const n of V) { const hitU = n === p ? 1 - ss(0, .3, u) : n === w ? ss(.72, 1, u) : 0, b = n.h.b; n.h.stand(t); n.h.root.position.y = gy + hitU * .22; b.legL.rotation.x = b.legR.rotation.x = -.3 * (1 - hitU); b.shinL.rotation.x = b.shinR.rotation.x = .55 * (1 - hitU); b.armL.rotation.x = b.armR.rotation.x = -.6 - hitU * 2; b.foreL.rotation.x = b.foreR.rotation.x = -.8 + hitU * .5; b.hips.position.y = .96 - .07 * (1 - hitU); b.head.rotation.x = -.3; }
  }
  for (const c of traffic) {
    const f0 = gap(c.x, a.x, c.dir), onF = mode !== 'van', lane = Math.abs(a.z - roadZ(a.x) - c.dir * 2.6); let f = 99; if (lane < (onF ? 4.3 : 2.6) && Math.abs(a.x - c.x) < 700) { if (f0 < 22) f = f0; else if (onF && f0 > LOOP.dx - 3) f = .01; }
    if (onF && f < 13 && f0 > 4 && c.v < 3 && (c.hk = (c.hk || 0) - dt) < 0) { c.hk = rr(2.5, 6); tone(370, .3, .05, 'square'); tone(466, .3, .04, 'square'); }
    for (const o of traffic) if (o !== c && o.dir === c.dir) { const e = gap(c.x, o.x, c.dir); if (e < f) f = e; }
    let by = 0; for (const r of rides) { if (r === ride && mode === 'van') continue; const o = r === ride ? C : r, e = gap(c.x, o.x, c.dir); if ((e < 26 || e > LOOP.dx - 7) && Math.abs(o.z - roadZ(o.x) - c.dir * 2.6) < 2.6) by = 1; } c.off = damp(c.off, by * 3.1, 1.6, dt); // steer round parked cars
    const w = Math.min(by ? 7 : c.want, Math.max(0, (f - 8) * 1.1)); c.v = damp(c.v, w, w < c.v ? 4 : .8, dt); const sl = roadSlope(c.x), l = Math.hypot(1, sl); c.x += c.dir * c.v / l * dt; if (c.x > LOOP.e) c.x -= LOOP.dx; if (c.x < LOOP.w) c.x += LOOP.dx; const ox = cp.x > 1300 && c.x < -200 ? 1 : cp.x < -140 && c.x > 1360 ? -1 : 0, lo = c.dir * (2.6 + c.off);
    const k = c.car; k.position.set(c.x - sl / l * lo + ox * LOOP.dx, roadY(c.x) + .02, roadZ(c.x) + lo / l + ox * LOOP.dz); k.rotation.set(-Math.atan2(roadY(c.x + c.dir * 2) - roadY(c.x - c.dir * 2), 4), Math.atan2(c.dir, sl * c.dir), 0, 'YXZ'); k.visible = Math.hypot(k.position.x - cp.x, k.position.z - cp.z) < (LOW && !shot ? 280 : 420); k.detail(lod(k.position.distanceTo(cp))); if (k.visible) for (const w2 of k.wheels) k.roll(w2, c.v / k.R, dt);
  }
  if (fr % 6 === 0) {
    const V = LOW ? 240 : 420, seen = (k, near) => { const d = k.position.distanceTo(cp); k.visible = !!shot || d < V; k.detail(lod(d * 26 / near)); }; for (const r of rides) seen(r.car, 30);
    for (const [o, b, lim] of props) o.visible = !!shot || b.distanceToPoint(cp) < lim;
  }
  for (const { q, M, i, front } of world.club.beams) { M.opacity = world.club.u.on.value * (.16 + .16 * Math.max(0, Math.sin(t * 6.49 + i))); q.visible = M.opacity > .01; q.rotation.set((front ? -.25 : .35) + Math.sin(t * .9 + i * .8) * .55, 0, Math.sin(t * 1.3 + i * 1.9) * .75); }
  { const s = Math.sin(C.yaw), c = Math.cos(C.yaw); beamL.position.set(C.x + s * 1.9, C.y + .8, C.z + c * 1.9); beamL.target.position.set(C.x + s * 20, C.y - .4, C.z + c * 20); beamL.target.updateMatrixWorld(); }
  if (fr % 90 === 0) recycle();
  Tg.t -= dt; if (Tg.t < 0) { Tg.t = rr(4, 9); Tg.go = rnd() < .65 ? .95 : 0; Tg.w = Math.hypot(Tg.x - SPOTS.tiger[0], Tg.z - SPOTS.tiger[1]) > 9 ? Math.atan2(SPOTS.tiger[0] - Tg.x, SPOTS.tiger[1] - Tg.z) : rr(0, 6.28); }
  Tg.v = damp(Tg.v, Tg.go, 2, dt); Tg.yaw += angD(Tg.yaw, Tg.w) * Math.min(1, dt * .9) * Math.min(1, Tg.v + .05); Tg.x += Math.sin(Tg.yaw) * Tg.v * dt; Tg.z += Math.cos(Tg.yaw) * Tg.v * dt; push(Tg, .8, groundAt(Tg.x, Tg.z)); tiger.root.position.set(Tg.x, groundAt(Tg.x, Tg.z), Tg.z); tiger.root.rotation.y = Tg.yaw; tiger.root.scale.setScalar(1.12); if (Math.hypot(Tg.x - cp.x, Tg.z - cp.z) < 200) tiger.walk(dt, Tg.v);
}

// ------------------------------------------------------------- camera and light
function cam(dt) {
  lookT -= dt; let tx = P.x, ty = P.y + 1.52, tz = P.z, D, side = 0; const inn = mode === 'foot' && inside(P.x, P.z) >= 0; if (hit.KeyC) farView = (farView + 1) % 3;
  const follow = (y, p, k) => { if (lookT < 0) { camYaw += angD(camYaw, y) * (1 - Math.exp(-dt * k)); camP = damp(camP, p, 2, dt); } };
  if (mode === 'van') { follow(C.v < -1.5 ? C.yaw + Math.PI : C.yaw, .17, 2.6); tx = C.x; ty = C.y + spec.eye; tz = C.z; D = spec.dist[farView] + Math.abs(C.v) * .02; } else if (mode === 'dance') { D = 4.4; side = 0; } else if (mode === 'bike') { follow(Bk.yaw, .2, 2); ty = P.y + 1.35; D = [4.6, 6.5, 3.4][farView]; } else if (mode === 'sit') { ty = P.y + 1.2; D = 3.6; } else { D = inn ? 2.1 : [3.1, 4.6, 2.2][farView]; side = inn ? .32 : .42; }
  camTY = Math.abs(camTY - ty) > 3 ? ty : damp(camTY, ty, 14, dt); const cp = Math.cos(camP), fx = Math.sin(camYaw) * cp, fy = -Math.sin(camP), fz = Math.cos(camYaw) * cp, hx = tx - Math.cos(camYaw) * side, hz = tz + Math.sin(camYaw) * side, r = .16; let best = D;
  if (mode !== 'van') for (const b of camBlocks) { // pull the camera in front of walls
    if (b.x1 < hx - 8 || b.x0 > hx + 8 || b.z1 < hz - 8 || b.z0 > hz + 8) continue; let t0 = 0, t1 = best;
    for (const [o, d, lo, hi] of [[hx, -fx, b.x0 - r, b.x1 + r], [camTY, -fy, b.y0 - r, b.y1 + r], [hz, -fz, b.z0 - r, b.z1 + r]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) t1 = -1; continue; } const p = (lo - o) / d, e = (hi - o) / d; t0 = Math.max(t0, Math.min(p, e)); t1 = Math.min(t1, Math.max(p, e)); }
    if (t1 >= t0 && t0 > 0) best = Math.min(best, t0);
  }
  best = Math.max(.35, best); camD = best < camD ? best : damp(camD, best, 4, dt); const x = hx - fx * camD, z = hz - fz * camD; let y = camTY - fy * camD; const tp = { x, z }; if (tunnel(tp) && Math.abs(tp.z - roadZ(tp.x)) < HW + 9) { const l = Math.hypot(1, roadSlope(x)), o = (z - roadZ(x)) / l; tp.z = roadZ(x) + clamp(o, -HW - .4, HW + .4) * l; y = Math.min(y, 5.7); }  y = Math.max(y, groundAt(x, z, y) + .22, SEA + .25);
  shake = Math.max(0, shake - dt); const sp = mode === 'van' ? Math.min(1.25, Math.abs(C.v) / (spec.kind === 'super' ? 46 : 31)) : 0, j = shake * .12 + sp * sp * .008; camera.position.set(x + rr(-j, j), y + rr(-j, j), tp.z); camera.lookAt(x + fx * 10, y + fy * 10 + (mode === 'van' ? .35 : 0), z + fz * 10);
  const fv = 58 + sp * 14; if (Math.abs(camera.fov - fv) > .05) { camera.fov = damp(camera.fov, fv, 3, dt); camera.updateProjectionMatrix(); } grade.uniforms.spd.value = ss(.35, 1, sp); me.root.visible = mode !== 'van' && camD > .55;
}
let shotAt = null, shotS = 0;
function light(dt) { // the shadow box follows the action
  const a = shotAt || (on ? at() : { x: 965, y: 0, z: 272 }), inn = on && mode === 'foot' ? inside(P.x, P.z) : -1, S = shotS || (!on ? 60 : mode === 'van' ? 62 : inn >= 0 ? 16 : 34), c = sun.shadow.camera;
  if (c.right !== S) { c.left = c.bottom = -S; c.right = c.top = S; c.near = 1; c.far = 400; c.updateProjectionMatrix(); }
  const o = shotAt || !on || inn >= 0 ? 0 : S * .55, st = S / 256, sn = v => Math.round(v / st) * st; sun.target.position.set(sn(a.x + Math.sin(camYaw) * o), sn(a.y), sn(a.z + Math.cos(camYaw) * o)); sun.position.copy(sun.target.position).addScaledVector(sunDir, 180); sun.target.updateMatrixWorld();
  const tu = on && !shotAt && tunnel(a) ? .8 : 1; fill.intensity = damp(fill.intensity, tu < 1 ? 1.5 : inn === 0 ? 1.15 : inn === 1 ? 1.25 : 0, 3, dt); const g = ss(.4, 1, tod); scene.environmentIntensity = damp(scene.environmentIntensity, inn === 0 ? .55 : inn === 1 ? .55 : lerp(PH.sky ? .82 : 1.15, PH.sky ? .85 : 1.05, g) * lerp(1, 2.1, night) * tu, 3, dt); renderer.toneMappingExposure = damp(renderer.toneMappingExposure, tu < 1 ? 1.15 : inn === 0 ? 1.7 : inn === 1 ? 1.15 : lerp(PH.sky ? .66 : 1.05, PH.sky ? .8 : 1.12, g) * lerp(1, 1.12, night), 2.2, dt); sky.position.copy(camera.position);
}
scene.environmentIntensity = .8; renderer.toneMappingExposure = 1.12;

// ------------------------------------------------------------- hud
const mm = $('map').getContext('2d');
function hud() {
  const a = at(), W = 300, H = 170, cy = H * .62, zoom = mode === 'van' ? 1.15 : inside(a.x, a.z) >= 0 ? 5 : 2.4, [ox, oz] = world.mapO, rot = camYaw - Math.PI, t = target();
  mm.setTransform(1, 0, 0, 1, 0, 0); mm.fillStyle = '#5f9fbd'; mm.fillRect(0, 0, W, H); mm.translate(W / 2, cy); mm.rotate(rot); mm.scale(zoom, zoom); mm.translate(-(a.x - ox), -(a.z - oz)); mm.drawImage(world.map, 0, 0);
  if (t && Math.hypot(t[0] - a.x, t[1] - a.z) > 30) { // route along the road
    mm.strokeStyle = '#3ee6cf'; mm.lineWidth = 5 / Math.sqrt(zoom); mm.lineJoin = 'round'; mm.beginPath(); const L = (x, z) => mm.lineTo(x - ox, z - oz);
    L(a.x, a.z); if (a.z < 190 || t[1] < 190) { const e = t[1] > 190 ? ACCESS : t[0], b = a.z > 125 && a.x > 800 ? ACCESS : a.x, s = Math.sign(e - b); if (Math.abs(e - b) > 9) { for (let x = b; s > 0 ? x < e : x > e; x += s * 8) L(x, roadZ(x)); L(e, roadZ(e)); } if (t[1] > 190) L(ACCESS, 214); } L(t[0], t[1]); mm.stroke();
  }
  if (t) { const c = Math.cos(rot), s = Math.sin(rot), dx = (t[0] - a.x) * zoom, dz = (t[1] - a.z) * zoom; mm.setTransform(1, 0, 0, 1, 0, 0); mm.fillStyle = '#3ee6cf'; mm.strokeStyle = '#0c2b2b'; mm.lineWidth = 2.5; mm.beginPath(); mm.arc(clamp(W / 2 + dx * c - dz * s, 12, W - 12), clamp(cy + dx * s + dz * c, 12, H - 12), 7, 0, 7); mm.fill(); mm.stroke(); }
  mm.setTransform(1, 0, 0, 1, W / 2, cy); mm.rotate(camYaw - (mode === 'van' ? C.yaw : P.yaw)); mm.fillStyle = '#fff'; mm.strokeStyle = '#111'; mm.lineWidth = 2; mm.beginPath(); mm.moveTo(0, -9); mm.lineTo(6.5, 7); mm.lineTo(0, 3.5); mm.lineTo(-6.5, 7); mm.closePath(); mm.fill(); mm.stroke();
  const h = Math.floor(clock / 60) % 24, d = t ? Math.hypot(t[0] - a.x, t[1] - a.z) : 0; $('time').textContent = `${h % 12 || 12}:${String(Math.floor(clock % 60)).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; $('b2').style.width = P.st * 100 + '%';
  $('dist').textContent = d > 160 ? (d / 1609).toFixed(2) + ' mi' : d > 4 ? Math.round(d) + ' m' : ''; $('spd').textContent = mode === 'van' ? Math.round(Math.abs(C.v) * 2.237) + ' mph' : '';
}
function photo() { const c = $('snap'), s = cv, r = Math.min(s.width / 4, s.height / 3); c.getContext('2d').drawImage(s, (s.width - r * 4) / 2, (s.height - r * 3) / 2, r * 4, r * 3, 0, 0, c.width, c.height); $('photo').className = 'on'; setTimeout(() => { $('photo').className = ''; }, 5200); }
function mix(t, dt) {
  const a = at(), n = A.currentTime, E = mode === 'van', v = Math.abs(C.v), K = E ? spec.kind : '', th = C.v < -.3 ? Math.max(0, -axis().y) : Math.max(0, axis().y);
  for (const k in snd.eng) { const e = snd.eng[k]; if (k === K) { const ev = e.step(dt, C.v, th); if (ev && k === 'super') { if (ev === 'pop') pop(); else thud(.12, 900); } } e.set(k === K ? 1 : 0); }
  let b = null, bd = 60; for (const c of traffic) { const d = c.car.position.distanceTo(camera.position); if (d < bd) { bd = d; b = c; } } // nearest car passing by
  for (const k in snd.by) { const e = snd.by[k], q = b && (b.sup ? 'super' : 'van') === k; if (q) { e.step(dt, b.v, .45); const rel = V3().copy(b.car.position).sub(camera.position).normalize(), vr = (rel.x * Math.sin(b.car.rotation.y) + rel.z * Math.cos(b.car.rotation.y)) * b.v; e.rpm *= 1 - clamp(vr / 343, -.1, .1) * .4; snd.pan.pan.setTargetAtTime(clamp(rel.dot(V3(1, 0, 0).applyQuaternion(camera.quaternion)), -.9, .9), n, .05); } e.set(q ? Math.min(.75, 26 / (bd * bd + 20)) : 0); }
  const cd = Math.hypot(a.x - 1212, a.z - 238), cl = ss(150, 12, cd) ** 2 * lerp(.35, 1, ss(.5, 1.2, tod)); snd.club.gain.setTargetAtTime(cl * .55, n, .2); snd.clubF.frequency.setTargetAtTime(lerp(220, 9000, ss(45, 10, cd)), n, .2); if (cl > .001) clubTick();
  snd.wind.setTargetAtTime(.02 + (E ? v * .005 : 0), n, .2); snd.tyre.setTargetAtTime(E ? Math.min(.09, v * .0028) : 0, n, .1); snd.squeal.setTargetAtTime(E && !isBeach(C.x, C.z) ? ss(1.4, 5, Math.abs(C.lat)) * .16 : 0, n, .06); snd.sea.setTargetAtTime(ss(200, 320, a.z) * (a.x > 700 ? 1 : 0) * (.13 + Math.sin(t * .6) * .06), n, .3); snd.rg.gain.setTargetAtTime(radio ? (E ? .85 : .38) * (1 - ss(70, 30, cd) * ss(.5, 1.2, tod)) : 0, n, .25); snd.rf.frequency.setTargetAtTime(E ? 11000 : 5000, n, .25);
}

// ------------------------------------------------------------- loop
let prompt = null, frameN = 0, danced2 = 0, shot = null;
function tick(dt, render = true) {
  const t = uT.value += dt;
  if (on) {
    clock += dt * (mode === 'sit' && tod < 1 ? 26 : todWant > tod ? 14 : .3); if (mode === 'foot') foot(dt); else if (mode === 'van') drive(dt); else if (mode === 'bike') rideBike(dt); else if (mode === 'dance') { me.dance(t, 0); me.root.position.set(P.x, P.y, P.z); if (!danced2) { danced2 = 1; obj(); } } else lounge(dt);
    if (hit.KeyJ) toggleJob(); if (hit.KeyT) { todWant = (Math.round(tod) + 1) % 3; toast(['Afternoon', 'Sunset', 'Night'][todWant]); } if (hit.KeyM) { radio = !radio; toast(radio ? 'Radio on' : 'Radio off', radio ? SONGS[track].name : ''); } if (hit.KeyN && A) { radio = true; playSong(track + 1); toast(SONGS[track].name, 'Coral Rock Radio'); }
    if (job && mode === 'van' && (stage === 1 || stage === 5)) next();
    const parked = (s, r) => Math.hypot(at().x - s[0], at().z - s[1]) < (mode === 'van' ? r : r * 2) && (mode !== 'van' || Math.abs(C.v) < 3); if (job && (stage === 2 && parked(SPOTS.shopPark, 9) || stage === 6 && parked(SPOTS.beachPark, 11))) next();
    prompt = interact(); if (hit.KeyE && prompt) { prompt[1](); prompt = interact(); } $('prompt').className = prompt ? 'on' : ''; if (prompt) $('ptext').textContent = prompt[0];
  }
  if (mode !== 'van' && C.v) C.v = 0; poseVan(dt); poseBike(); life(dt, t); if (Math.abs(todWant - tod) > .001) setTime(clamp(tod + Math.sign(todWant - tod) * dt / 11));
  const g = on ? target() : null; marker.visible = !!g && g[2] > .1; if (marker.visible) { marker.position.set(g[0], groundAt(g[0], g[1], 3) + .02, g[1]); marker.scale.set(g[2], 1.1 + Math.sin(t * 2.4) * .12, g[2]); }
  for (const k in items) { const i = items[k]; if (i.got) continue; i.g.rotation.y = t * 1.2; i.g.position.y = i.y + .05 + Math.sin(t * 2.2) * .025; }
  rings.forEach((r, i) => { r.visible = job && stage === 8 && i >= ring && i < ring + 3; r.scale.setScalar(i === ring ? 1 + Math.sin(t * 4) * .04 : .9); }); const u = world.umbrella; if (u.visible && u.scale.x < 1) u.scale.setScalar(Math.min(1, u.scale.x + dt * 1.6));
  if (on) cam(dt); if (shot) shot(dt, t); else if (!on) { const a = .32 + Math.sin(t * .05) * .1; camera.position.set(946, 4.6, 236); camera.lookAt(946 + Math.sin(a) * 50, -1.2, 236 + Math.cos(a) * 50); } puffStep(dt); light(dt);
  const f = grade.uniforms.flash; f.value = Math.max(0, f.value - dt * 1.8); if (A && on) mix(t, dt);
  if (render) { if (on) hud(); sharpCar(); if (RC && !RC.off && (on || shot)) reflect(); comp.writeBuffer = comp.renderTarget1; comp.readBuffer = comp.renderTarget2; if (LOW) { renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = (frameN++ & 1) === 0; } comp.render(); if (snap) { snap = false; photo(); f.value = 1; thud(.4, 3000); next(); } } for (const k in hit) hit[k] = 0;
}
// where the car sits on screen, so the speed blur can leave it alone
const carV = V3(0, 0, 0); function sharpCar() { const g = grade.uniforms; if (g.spd.value < .05) return; carV.set(C.x, C.y + .62, C.z); const d = carV.distanceTo(camera.position), T = Math.tan(camera.fov * Math.PI / 360); carV.project(camera); const f = V3(0, 0, -1).applyQuaternion(camera.quaternion), al = Math.abs(f.x * Math.sin(C.yaw) + f.z * Math.cos(C.yaw)), dd = Math.max(d, 1.5) * T * 2, hw = Math.hypot(1.35 * al, 2.7 * (1 - al * al) ** .5); if (carV.z > 1) g.car.value.set(9, 9, .01, .01); else g.car.value.set(carV.x * .5 + .5, carV.y * .5 + .5, (hw + .5) / (dd * camera.aspect), (spec.kind === 'super' ? 1.25 : 2) / dd); }
// live reflections: the car you use mirrors the street around it. One side of a small cube is redrawn per frame.
const RC = LOW ? null : (() => { const rt = new THREE.WebGLCubeRenderTarget(ENV, { type: THREE.HalfFloatType }), cam = new THREE.CubeCamera(.4, 900, rt); cam.coordinateSystem = renderer.coordinateSystem; cam.updateCoordinateSystem(); scene.add(cam); return { rt, cam, i: 0, out: null, ride: null }; })();
function reflect(all) {
  if (Math.hypot(C.x - camera.position.x, C.z - camera.position.z) > 40) return; const hide = [van, me.root, smoke, marker, ...world.club.beams.map(b => b.q)], was = hide.map(o => o.visible), old = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate; hide.forEach(o => { o.visible = false; }); RC.cam.position.set(C.x, C.y + .85, C.z); RC.cam.updateMatrixWorld(true); renderer.shadowMap.autoUpdate = false;
  if (RC.ride !== ride) { for (const m of RC.ride?.car.shiny || []) { m.envMap = null; } RC.ride = ride; RC.i = 0; all = true; }
  for (let n = all ? 6 : 1; n--;) { renderer.setRenderTarget(RC.rt, RC.i); renderer.clear(); renderer.render(scene, RC.cam.children[RC.i]); RC.i = (RC.i + 1) % 6; if (RC.i === 0) RC.out = pm.fromCubemap(RC.rt.texture, RC.out); }
  renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = au; hide.forEach((o, i) => { o.visible = was[i]; }); if (RC.out) for (const m of van.shiny || []) { if (m.envMap !== RC.out.texture) { m.envMap = RC.out.texture; m.needsUpdate = true; } m.envMapIntensity = Math.max(scene.environmentIntensity, .6) * 1.25; }
}
let last = performance.now(), T0 = 0, fc = 0, secs = 0, bad = 0, good = 0;
function frame(n) {
  requestAnimationFrame(frame); const raw = (n - last) / 1000; last = n; if (document.hidden || window.__hold) return; tick(clamp(raw, .001, .05));
  // hold a smooth frame rate: watch one second at a time, trade pixels for speed and give them back when there is room
  if (raw > .3) return; T0 += raw; fc++; if (T0 > 1) { const ms = T0 / fc * 1000; T0 = fc = 0; if (++secs < 3) return; if (ms > 23) { good = 0; if (++bad > 1) { bad = 0; if (ao.enabled && ms > 30) ao.enabled = false; else if (q > Q0 * .62) { q = Math.max(Q0 * .62, q * .88); size(); } else ao.enabled = false; } } else { bad = 0; if (ms < 17.5 && q < Q0 * .95 && ++good > 12) { good = 0; q = Math.min(Q0, q * 1.08); size(); } } }
}
// small things stop drawing where nobody could make them out
const props = []; for (const o of scene.children) if (o.isMesh && !o.userData.noAO && o !== world.umbrella) { let b, lim; if (o.isInstancedMesh) { o.computeBoundingBox(); b = o.boundingBox; const n = o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3; lim = n < 10 ? 150 : n < 60 ? 260 : 700; if (LOW && n < 10) o.count = Math.floor(o.count * .62); } else { o.geometry.computeBoundingBox(); b = o.geometry.boundingBox; if (b.max.y - b.min.y > 14 || b.max.x - b.min.x > 400) continue; lim = 330; } props.push([o, b, lim * (LOW ? 1 : 1.8)]); }
obj(); await say('Tuning the engines'); bake('van'); bake('super'); await say('Tuning the guitars'); tracks[0] = song(0); await say('Turning it up'); tracks[1] = song(1); await say('Letting the light in'); const nl = [beamL, ...clubL]; try { nl.forEach(l => { l.visible = true; }); await renderer.compileAsync(scene, camera); nl.forEach(l => { l.visible = false; }); await renderer.compileAsync(scene, camera); } catch { /* compiled on first frame instead */ } requestAnimationFrame(frame);
$('load').hidden = true; $('play').hidden = false;
$('play').onclick = () => { if (on) return; document.body.classList.add('on'); on = true; audio(); grab(); $('fade').className = 'go'; if (!job) { camYaw = P.yaw; toast('Coral', touch ? 'Go anywhere, drive anything' : 'Go anywhere, drive anything. Press J for the beach day'); } };
const hot = null, saved = d => { if (d?.job && d.stage > 0) checkpoint(Math.min(10, d.stage)); }; hot?.snapshot?.(() => ({ stage, job })); if (hot?.ready) hot.ready(saved); else saved(hot?.data);
window.__game = { P, C, Bk, Tg, tick, checkpoint, key, hit, camera, scene, renderer, items, rings, ao, rides, enter, grade, npcs, traffic, me, puff, bloom, world, spec: () => spec, film(f, a, S) { shot = f; shotAt = a; shotS = S || 0; }, set mode(v) { mode = v; }, get shadow() { return sun; }, get stage() { return stage; }, get job() { return job; }, driver, recycle, track: () => track, get audio() { return { A, snd, songSrc }; }, get mode() { return mode; }, get prompt() { return prompt?.[0]; }, get q() { return q; }, QUAL, gpu, reflect, RC, comp, set q(v) { q = v; size(); }, look(y, p) { camYaw = y; camP = p; lookT = 99; }, time(v) { todWant = v; setTime(v); } };
