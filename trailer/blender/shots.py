# Sets up and renders the Blender shots of the trailer.
# blender -b road.blend -P shots.py -- <scene.json> <out dir> <width> <samples> still|anim shot[:u[,u]] [shot...]
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Vector, Euler
JS, OUT, W, SPP, MODE, *WHAT = sys.argv[sys.argv.index('--') + 1:]; W, SPP = int(W), int(SPP); J = json.load(open(JS)); HERO = os.environ.get('CAR'); J['WH'] = [[-.845, .352, -1.27], [.845, .352, -1.27], [-.80, .335, 1.32], [.80, .335, 1.32]] if HERO else J['WH']; RZ = np.array(J['RZ']); FPS = 24
sc = bpy.context.scene; ob = bpy.data.objects; cam = ob['cam']; car = ob['car']; rng = np.random.default_rng(3)
roadY = lambda x: -float(np.interp(x, np.arange(len(RZ)) + J['rz0'], RZ)); ease = lambda t: t * t * (3 - 2 * t); mix = lambda a, b, t: a + (b - a) * t
_k = np.ones(9) / 9; RS = np.convolve(np.pad(RZ, 4, 'edge'), _k, 'valid'); ysm = lambda x: -float(np.interp(x, np.arange(len(RS)) + J['rz0'], RS))
def lane(x, side=-1, o=2.7):  # world position and heading of a car in its lane; side -1 drives west (towards the sun)
    d = (ysm(x + 1.5) - ysm(x - 1.5)) / 3; l = math.hypot(1, d); y = ysm(x) + (o / l if side < 0 else -o / l); return Vector((x - (o if side < 0 else -o) * d / l, y, 0.)), math.atan2(side, -side * d)  # yaw so that local -y points along the road
# ---- the car stands on the road: every tyre finds the surface under itself, the body rides on springs above the wheels
_h = np.load(os.path.dirname(JS) + '/road_h.npz'); HX, HO, HH = _h['x'], _h['o'], _h['h']; TRW, SINK = [w[1] for w in J['WH']] if HERO else [.30] * 4, .007  # tyre radius; how far the tread flattens under the car's weight
def height(px, py):  # height of the hard road surface at world points
    px, py = np.asarray(px, float), np.asarray(py, float); ry = lambda x: -np.interp(x, np.arange(len(RZ)) + J['rz0'], RZ); x = px.copy(); o = 0 * px
    for _ in range(5): d = ry(x + .5) - ry(x - .5); l = np.hypot(1, d); o = (ry(x) - py) * l; x = px - o * d / l
    i = np.clip((x - HX[0]) / (HX[1] - HX[0]), 0, len(HX) - 1.001); j = np.clip((o - HO[0]) / (HO[1] - HO[0]), 0, len(HO) - 1.001); a, b = i.astype(int), j.astype(int); u, v = i - a, j - b
    return (HH[a, b] * (1 - u) + HH[a + 1, b] * u) * (1 - v) + (HH[a, b + 1] * (1 - u) + HH[a + 1, b + 1] * u) * v
_s = np.linspace(-.24, .24, 25); _w = np.linspace(-.075, .075, 5); _S, _W = np.meshgrid(_s, _w, indexing='ij')
def contact(p, yaw):  # road height each round tyre actually rests on, in the order of J['WH']
    c, s = math.cos(yaw), math.sin(yaw); out = []
    for (x, _, z), TR in zip(J['WH'], TRW): _arc = TR - np.sqrt(TR * TR - _S ** 2); lx, ly = x + _W, -z + _S; h = height(p.x + c * lx - s * ly, p.y + s * lx + c * ly) - _arc; out.append(float(h.max(0).mean()))
    return np.array(out)
def ride(sh, n):  # wheel heights, distance rolled and sprung body (height, pitch, roll) for frames 0..n+1
    K = 10; dt = 1 / FPS / K; T = np.arange(-FPS * K, (n + 1) * K + 1) * dt; x = sh.x - sh.v * (T - 1 / FPS); P = [lane(a) for a in x]; w = np.array([contact(p, y) for p, y in P]); fr = [i for i in range(4) if J['WH'][i][2] > 0]; re = [i for i in range(4) if J['WH'][i][2] < 0]; lf = [i for i in range(4) if J['WH'][i][0] > 0]; rt = [i for i in range(4) if J['WH'][i][0] < 0]
    zf, zr = J['WH'][fr[0]][2], -J['WH'][re[0]][2]; tr = 2 * abs(J['WH'][0][0]); F, R_ = w[:, fr].mean(1), w[:, re].mean(1); yaw = np.unwrap([y for _, y in P]); lat = np.gradient(yaw, dt) * sh.v if sh.v else 0 * T; k = np.ones(3 * K) / (3 * K); lat = np.convolve(np.pad(lat, 3 * K, 'edge'), k, 'same')[3 * K:-3 * K]
    tz = (F * zr + R_ * zf) / (zf + zr); tp = (R_ - F) / (zf + zr); tl = -(w[:, lf].mean(1) - w[:, rt].mean(1)) / tr + np.clip(lat, -4, 4) * .006; B = np.zeros((len(T), 3))
    for q, (tg, om, ze) in enumerate(((tz, 9.5, .38), (tp, 10.5, .36), (tl, 9.5, .36))):
        a, v = tg[0], 0.
        for i in range(len(T)): v += (-(a - tg[i]) * om * om - 2 * ze * om * v) * dt; a += v * dt; B[i, q] = a
    dist = np.concatenate([[0], np.cumsum([(P[i + 1][0] - P[i][0]).to_2d().length for i in range(len(P) - 1)])]); at = lambda f: FPS * K + f * K
    return w, B, dist, at
def rel(p, yaw, f, r, u): s, c = math.sin(yaw), math.cos(yaw); return Vector((p.x + s * f - c * r, p.y - c * f - s * r, p.z + u))  # forward, right, up seen from the car
class S:  # one shot: seconds, start x, speed, camera(u, p, yaw) -> (pos, target, lens mm, fstop, focus point)
    def __init__(s, d, x, v, cam, traffic=(), haze=1., sun=1., rain=1., ev=0., spray=1., fill=0.): s.__dict__.update(locals())
R = rel
SH = {
 # low over the wet road, the car comes out of the haze and passes
 'pass': S(2.4, 268, 15, lambda u, p, y: (Vector((lane(222)[0].x, lane(222)[0].y - 2.55, .34)) + Vector((0, 0, .05 * u)), R(p, y, .5, 0, .62), 50, 2.8, R(p, y, 1.8, 0, .6)), ev=0.35),
 # the chase view of the game
 'chase': S(2.4, 385, 13, lambda u, p, y: (R(p, y, mix(-8.6, -7.2, ease(u)), mix(-.9, .3, ease(u)), mix(1.75, 1.45, u)), R(p, y, 9, .1, mix(.35, .30, u)), 31, 5.6, R(p, y, -2, 0, .8)), ev=-.6, fill=150),
 # beside the front wheel
 'wheel': S(1.8, 330, 14, lambda u, p, y: (R(p, y, mix(-3.3, -2.7, u), mix(-1.75, -1.6, u), .27), R(p, y, 1.2, -.55, .56), 26, 4, R(p, y, -1.2, -.8, .3)), ev=-.35, fill=40),
 # tail lights and badge, very close
 'tail': S(2.4, 250, 11, lambda u, p, y: (R(p, y, mix(-6.4, -5.5, u), mix(-2.1, -1.3, ease(u)), mix(.50, .62, u)), R(p, y, -1.6, mix(-.1, .10, u), .52), 50, 2., R(p, y, -2.08, .1, .64))),
 # rising from the bonnet to the road ahead
 'crane': S(3.0, 392, 13, lambda u, p, y: (R(p, y, mix(-9, -15, ease(u)), mix(-3.2, -1.0, u), mix(1.1, 9.5, ease(u))), R(p, y, mix(3, 13, ease(u)), 0, mix(1., .2, u)), 30, 8, R(p, y, 0, 0, .8)), ev=-.4, fill=150),
 # front three quarter, headlights in the rain
 'front': S(2.4, 205, 13, lambda u, p, y: (R(p, y, mix(6.6, 5.4, u), mix(-2.6, -1.9, u), .62), R(p, y, .3, -.05, .72), 46, 2.8, R(p, y, 1.9, -.4, .7)), ev=0.45),
 # test only: the tyres up close
 'feet': S(2, 176, 0, lambda u, p, y: (R(p, y, -3.4, -3.0, .22), R(p, y, .1, -.5, .28), 42, 8, R(p, y, -1.2, -.7, .2)), ev=.4, fill=110),
 # standing on the empty road at the end, car parked, for the title
 'title': S(4.4, 176, 0, lambda u, p, y: (R(p, y, mix(-6.4, -7.6, u), -2.5, mix(.55, .62, u)), R(p, y, 6, .9, 1.9), 28, 4, R(p, y, -2, 0, .7)), ev=-.45, fill=110),
}
def pose(s, u):
    x = s.x - s.v * u * s.d; p, y = lane(x); return x, p, y, s.cam(u, p, y)
def setup():
    r = sc.render; r.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in pr.devices]; c = sc.cycles; c.device = 'GPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .015; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 10; c.diffuse_bounces = 3; c.glossy_bounces = 5; c.transmission_bounces = 8; c.transparent_max_bounces = 24; c.volume_bounces = 0; c.volume_step_rate = 4; c.sample_clamp_indirect = 6; c.sample_clamp_direct = 40; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True; c.blur_glossy = .5
    r.resolution_x = W; r.resolution_y = W * 9 // 16; r.fps = FPS; r.use_motion_blur = True; r.motion_blur_shutter = .5; r.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; r.image_settings.file_format = 'PNG'; r.image_settings.color_depth = '16'; r.image_settings.compression = 30
    sc.use_nodes = True; t = sc.node_tree; t.nodes.clear(); a, g, l, o = t.nodes.new('CompositorNodeRLayers'), t.nodes.new('CompositorNodeGlare'), t.nodes.new('CompositorNodeLensdist'), t.nodes.new('CompositorNodeComposite'); g.glare_type = 'FOG_GLOW'; g.quality = 'HIGH'; g.threshold = 1.6; g.size = 8; g.mix = -.82; l.inputs[1].default_value = -.006; l.inputs[2].default_value = .004; l.use_fit = True; t.links.new(a.outputs[0], g.inputs[0]); t.links.new(g.outputs[0], l.inputs[0]); cb = t.nodes.new('CompositorNodeColorBalance'); cb.correction_method = 'OFFSET_POWER_SLOPE'; cb.slope = (1.03, 1., .84); cb.offset = (0, .0004, .0016); t.links.new(l.outputs[0], cb.inputs[1]); t.links.new(cb.outputs[0], o.inputs[0])
RN = []
def hero(npz):  # the Velastra takes the place of the Marea: same empties, its own body, wheels, lamps and plate
    D = np.load(npz); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../cars/look.py')).read(); i, j = src.index('def mat('), src.index('def ob('); G = dict(bpy=bpy, np=np, math=math, col=(.42, .0065, .004)); exec(src[i:j], G); MT = G['MT']
    for k in ('frit', 'frame'): p = MT[k].node_tree.nodes['Principled BSDF']; p.inputs['Coat Weight'].default_value = 0; p.inputs['Roughness'].default_value = .55; p.inputs['Specular IOR Level'].default_value = .15  # black glass edge, not a mirror
    for o in list(ob):
        if o.name.startswith(('c_', 'wh_')): bpy.data.objects.remove(o)
    def part(n, par, flip=1):
        v, nn, f = D[n + '.v'].copy(), D[n + '.n'].copy(), D[n + '.f']; v[:, 0] *= flip; nn[:, 0] *= flip; f = f if flip > 0 else f[:, ::-1]; me = bpy.data.meshes.new(n); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(np.stack([nn[:, 0], -nn[:, 2], nn[:, 1]], 1).tolist()); me.materials.append(MT.get(n, MT['trim'])); o = ob.new('h_' + n, me); sc.collection.objects.link(o); o.parent = par
    for n in sorted({k[:-2] for k in D.files if k.endswith('.v')}):
        if n.startswith('w_'):
            for i, (x, y, z) in enumerate(J['WH']): part(n, ob[f'spin{i}'], 1 if x > 0 else -1)
        else: part(n, ob['car_body'])
    for i, (x, y, z) in enumerate(J['WH']): ob[f'steer{i}'].location = (x, -z, y)
    for s in (-1, 1): ob[f'beam{s}'].location = (s * .60, -2.30, .50); ob[f'beam{s}'].rotation_euler = (math.radians(-83), 0, 0); ob[f'beam{s}'].data.energy = 330
    ob['driver'].location = (.36, .16, .20); m = bpy.data.materials.new('plate2'); m.use_nodes = True; N = m.node_tree; t = N.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.dirname(JS) + '/tex/plate.png'); p = N.nodes['Principled BSDF']; N.links.new(t.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = .35
    me = bpy.data.meshes.new('plate2'); w, h, y, z = .155, .073, 2.1925, .495; me.from_pydata([(-w, y, z - h), (-w, y, z + h), (w, y, z + h), (w, y, z - h)], [], [(0, 3, 2, 1)]); u = me.uv_layers.new(); [setattr(u.data[i], 'uv', q) for i, q in enumerate(((1, 0), (0, 0), (0, 1), (1, 1)))]; me.materials.append(m); o = ob.new('h_plate2', me); sc.collection.objects.link(o); o.parent = ob['car_body']
# water thrown up by the tyres: every drop is worked out from its age, so any frame can be rendered on its own
SPR = {}
def spray(s, f):
    o = SPR.get('o')
    if not o: me = bpy.data.meshes.new('spray'); o = SPR['o'] = bpy.data.objects.new('spray', me); sc.collection.objects.link(o); o.visible_shadow = False; me.materials.append(bpy.data.materials['rain'])
    me = o.data; me.clear_geometry()
    if not s.v or not s.spray: return
    n = 20000; r = np.random.default_rng(11); T = (f - 1) / FPS; q = r.random((n, 8)); life = .16 + .42 * q[:, 0] ** 1.5; age = ((T / life + q[:, 1]) % 1) * life; wh = r.choice(4, n, p=(.16, .16, .34, .34)); order = sorted(range(4), key=lambda i: -J['WH'][i][2]); xs = s.x - s.v * (T - age); A = np.empty((n, 3)); Vv = np.empty((n, 3))
    X = np.linspace(xs.min() - 1, xs.max() + 1, 400); PY = [lane(a) for a in X]; pv = np.array([[*p] for p, _ in PY]); yw = np.array([y for _, y in PY]); p = np.stack([np.interp(xs, X, pv[:, k]) for k in range(3)], 1); y = np.interp(xs, X, yw); si, co = np.sin(y), np.cos(y); fw = np.stack([si, -co, 0 * si], 1); rt = np.stack([-co, -si, 0 * si], 1); WHs = np.array([J['WH'][order[i]] for i in range(4)])
    a = q[:, 2] * 1.25; lat = (q[:, 3] - .5); p0 = p + fw * (WHs[wh, 2] - .30 * np.sin(a))[:, None] + rt * (-WHs[wh, 0] + lat * .17)[:, None]; p0[:, 2] += .012 + .30 * (1 - np.cos(a)); sp = s.v * (.10 + .32 * q[:, 4] ** 2)
    v = fw * (s.v * .42 - sp * np.cos(a))[:, None] + rt * (lat * 2.6 + (q[:, 5] - .5) * .9 - np.sign(WHs[wh, 0]) * .5)[:, None]; v[:, 2] += sp * (.10 + .62 * np.sin(a)) + q[:, 6] * .5; dr = np.exp(-1.7 * age)[:, None]; A = p0 + v * age[:, None] * (.55 + .45 * dr); A[:, 2] -= 4.4 * age ** 2; vv = v * dr; vv[:, 2] -= 8.8 * age; B = A + vv * (.5 / FPS); ok = A[:, 2] > .01; A, B, q = A[ok], B[ok], q[ok]; m = len(A)
    d = B - A; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6; e1 = np.cross(d, (0, 0, 1.)); e1 /= np.linalg.norm(e1, axis=1)[:, None] + 1e-6; e2 = np.cross(d, e1); rad = (.0008 + .0032 * q[:, 7] ** 4)[:, None, None]; an = np.array([0, 2.094, 4.189]); ring = (e1[:, None] * np.cos(an)[:, None] + e2[:, None] * np.sin(an)[:, None]) * rad; V = np.concatenate([A[:, None] + ring, B[:, None] + ring], 1).reshape(-1, 3); I = (np.arange(m)[:, None] * 6 + np.array([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5])).ravel(); nf = len(I) // 3
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.astype(np.float32).ravel()); me.loops.add(nf * 3); me.loops.foreach_set('vertex_index', I.astype(np.int32)); me.polygons.add(nf); me.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32)); me.update()
def prepare(name):
    s = SH[name]; n = math.ceil(s.d * FPS); sc.frame_start, sc.frame_end = 1, n
    for o in (cam, car, cam.data, *(ob[f'{k}{i}'] for k in ('spin', 'steer') for i in range(4)), *(ob[f'traffic{i}'] for i in range(5))): o.animation_data_clear()
    for o in RN: bpy.data.objects.remove(o)
    RN.clear(); wz, bd, dist, at = ride(s, n); cam.data.dof.use_dof = True; cam.data.clip_start = 1.3 if name in ('chase', 'crane') else .05; fl = ob['fill']; fl.parent = car; fl.data.energy = s.fill; fl.location = (0, 6.5, 3.2); fl.rotation_euler = (Vector((0, 6.5, 2.4))).to_track_quat('Z', 'Y').to_euler(); sc.view_settings.exposure = s.ev; old = None; pts = []; lens = cam.data
    for f in range(0, n + 2):
        u = (f - 1) / max(1, n - 1); x, p, y, (cp, ct, mm, fs, foc) = pose(s, u); t = u * s.d
        sway = Vector((math.sin(t * 1.9) + .5 * math.sin(t * 3.7 + 1), math.cos(t * 1.6) + .5 * math.sin(t * 4.3), math.sin(t * 2.3 + 2) + .4 * math.sin(t * 5.1))) * .006 * (.3 + s.v / 14)
        q = (ct - cp).to_track_quat('-Z', 'Y'); e = q.to_euler('XYZ', old) if old else q.to_euler(); old = e; cam.location = cp + sway; cam.rotation_euler = e; car.location = p; car.rotation_euler = (0, 0, y); d = (foc - cp).dot((ct - cp).normalized()); lens.lens = mm; lens.dof.aperture_fstop = fs; lens.dof.focus_distance = d
        for o, k in ((cam, 'location'), (cam, 'rotation_euler'), (car, 'location'), (car, 'rotation_euler'), (lens, 'lens'), (lens.dof, 'focus_distance')): o.keyframe_insert(k, frame=f)
        ahead = lane(x - 4)[1]; st = max(-.3, min(.3, (math.atan2(math.sin(ahead - y), math.cos(ahead - y))) * 1.4))
        for i in range(4):
            w = ob[f'spin{i}']; k = at(f); w.rotation_euler = (dist[k] / (TRW[i] - SINK) + i, 0, 0); w.keyframe_insert('rotation_euler', frame=f)
            z = ob[f'steer{i}']; z.location.z = wz[k, i] + TRW[i] - SINK; z.keyframe_insert('location', frame=f)
            if J['WH'][i][2] > 0: z = ob[f'steer{i}']; z.rotation_euler = (0, 0, st); z.keyframe_insert('rotation_euler', frame=f)
        b = ob['car_body']; hum = .0006 * math.sin(t * 61) if s.v else 0; b.location.z = bd[at(f), 0] - (.007 if HERO else .05) + hum; b.rotation_euler = (bd[at(f), 1], bd[at(f), 2], 0); b.keyframe_insert('location', frame=f); b.keyframe_insert('rotation_euler', frame=f)
        for i, (k, side, x0, v) in enumerate(s.traffic): a = ob[f'traffic{k}']; q_, yy = lane(x0 + side * v * t, side); a.location = q_; a.rotation_euler = (0, 0, yy); a.keyframe_insert('location', frame=f); a.keyframe_insert('rotation_euler', frame=f)
        pts.append(cp)
    for o in bpy.data.objects:
        if o.animation_data and o.animation_data.action: [setattr(k, 'interpolation', 'LINEAR') for c in o.animation_data.action.fcurves for k in c.keyframe_points]
    for c in lens.animation_data.action.fcurves: [setattr(k, 'interpolation', 'LINEAR') for k in c.keyframe_points]
    # rain tiles along the camera's way, all falling together
    P = np.array(pts); lo, hi = P.min(0) - (9, 9, 0), P.max(0) + (9, 9, 0); base = ob['rain']; base.hide_render = True; V = 9.5; dv = Vector((-.10, .03, -1)).normalized() * V
    if s.rain:
        for i in range(math.floor(lo[0] / 30), math.floor(hi[0] / 30) + 1):
            for j in range(math.floor(lo[1] / 24), math.floor(hi[1] / 24) + 1):
                for k in range(0, math.ceil((V * s.d + 8) / 14) + 1):
                    o = bpy.data.objects.new('rn', base.data); sc.collection.objects.link(o); RN.append(o); o.visible_shadow = False; l0 = Vector((i * 30, j * 24, k * 14))
                    for f in (0, n + 1): o.location = l0 + dv * ((f - 1) / FPS); o.keyframe_insert('location', frame=f)
                    [setattr(k_, 'interpolation', 'LINEAR') for c in o.animation_data.action.fcurves for k_ in c.keyframe_points]
    return n
if __name__ == '__main__':
    setup(); hero(HERO) if HERO else None; os.makedirs(OUT, exist_ok=True)
    for w in WHAT:
        name, _, us = w.partition(':'); n = prepare(name)
        if MODE == 'still':
            for u in map(float, (us or '.5').split(',')): t0 = time.time(); sc.frame_set(1 + round(u * (n - 1))); spray(SH[name], sc.frame_current); sc.render.filepath = f'{OUT}/{name}_{u:g}.png'; bpy.ops.render.render(write_still=True); print('STILL', name, u, f'{time.time() - t0:.1f}s', flush=True)
        else:
            a, b = (map(int, us.split('-')) if us else (1, n)); os.makedirs(f'{OUT}/{name}', exist_ok=True); t0 = time.time(); k = 0
            for f in range(a, min(b, n) + 1, int(os.environ.get('STEP', 1))):
                p = f'{OUT}/{name}/{f:04d}.png'
                if os.path.exists(p): continue
                sc.frame_set(f); spray(SH[name], f); sc.render.filepath = p; bpy.ops.render.render(write_still=True); k += 1; print('FRAME', name, f, n, f'{(time.time() - t0) / k:.1f}s each', flush=True)
