# Builds the bay bridge scene in Blender from the data exported out of the game. blender -b -P bay.py -- <export dir> <game dir> <poly haven dir> <out.blend>
import os, sys
_s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build.py'), encoding='utf8').read(); exec(_s[:_s.index("\nINST = ")], globals())  # shared helpers and materials
RY = np.array(J['RY']); rxs = np.arange(len(RY)) + J['rz0']; roadH = lambda x: np.interp(x, rxs, RY)
gx, gz_ = np.arange(440, 1001, 2.), np.arange(-340, 231, 2.); TG = np.array(J['TG']).reshape(len(gz_), len(gx))
def th(x, y):  # terrain height at blender (x, y)
    i = np.clip((np.asarray(x, float) - 440) / 2, 0, len(gx) - 1.001); j = np.clip((-np.asarray(y, float) + 340) / 2, 0, len(gz_) - 1.001); a, b = i.astype(int), j.astype(int); u, v = i - a, j - b
    return (TG[b, a] * (1 - u) + TG[b, a + 1] * u) * (1 - v) + (TG[b + 1, a] * (1 - u) + TG[b + 1, a + 1] * u) * v
INST = {e['mat'] for e in J['L'] if e['grp'] in ('inst', 'leaves')}; car_mats(); veg_mats(); L = J['L']; by = lambda g: [e for e in L if e['grp'] == g]
def tl(n, sh, c, k): t = n.new('BsdfTranslucent', ins={0: n.mix(1., c, (1.35, 1.25, .55), 'MULTIPLY')}).outputs[0]; return n.new('MixShader', ins={0: k, 1: sh, 2: t}).outputs[0]
def dayveg():  # greener than on the stormy coast road
    for k, t in (('leaf', (1.55, 1.95, .95)), ('sleaf', (1.3, 1.7, .8)), ('broad', (1.0, 1.35, .6)), ('wisp', (1.6, 1.8, 1.0)), ('grass', (1.75, 1.95, .85))):
        n = N('pl_' + k); uv = n.new('UVMap').outputs[0]; im = n.img(scan(k), uv); c = n.mix(.35, im.outputs[0], n.new('RGBToBW', ins={0: im.outputs[0]}).outputs[0]); c = n.mix(1., c, t, 'MULTIPLY'); c = n.mix(1., c, n.mix(n.noise(n.new('NewGeometry').outputs['Position'], 1.3, 3.), (.70, .76, .62), (1.25, 1.2, 1.1)), 'MULTIPLY'); sh = tl(n, n.pr(Base_Color=c, Roughness=.42, Specular_IOR_Level=.4), c, .35)
        MT['pl_' + k] = n.done(n.new('MixShader', ins={0: n.math('GREATER_THAN', im.outputs[1], .4), 1: n.new('BsdfTransparent').outputs[0], 2: sh}).outputs[0])
dayveg(); gen0 = generic
def generic(k):  # the game's own material, with its normal map and light through leaves
    q = MATS[k]; mp = q['map'] or ''
    if mp.endswith('asphalt.jpg'):
        n = N(k); pos = n.new('NewGeometry').outputs['Position']; T = f'{PH}/asphalt_04'; vec = n.scale(pos, .42); d = n.img(T + '.Diffuse.jpg', vec).outputs[0]; r = n.img(T + '.Rough.jpg', vec, True).outputs[0]; nr = n.nmap(n.img(T + '.nor_gl.jpg', vec, True).outputs[0], .9); big = n.noise(pos, .16, 5.); mid = n.noise(pos, 1.3, 6.); c = n.mix(1., d, n.mix(n.ramp(big, .3, .7), (.60, .60, .64), (1.0, .97, .93)), 'MULTIPLY'); c = n.mix(1., c, n.mix(n.ramp(mid, .35, .65), (.86, .86, .87), (1.08, 1.06, 1.04)), 'MULTIPLY')
        return n.done(n.pr(Base_Color=c, Roughness=n.math('MULTIPLY', r, .92), Normal=nr))
    if q['c'] in (0xcfcdc4, 0xc98a1c):
        n = N(k); pos = n.new('NewGeometry').outputs['Position']; w = n.math('ADD', n.math('MULTIPLY', n.noise(pos, 2.2, 6.), .55), n.math('MULTIPLY', n.noise(pos, 16., 6.), .45)); a = n.ramp(w, .36, .45, .12, .92); c = (.70, .69, .65) if q['c'] == 0xcfcdc4 else (.62, .33, .035); return n.done(n.pr(Base_Color=c, Roughness=.55, Alpha=a))
    n = N(k); c = tuple(q['lin'] or (1, 1, 1)); vc = n.attr('Col').outputs[0]; uv = n.new('UVMap').outputs[0]; col = n.mix(1., c, vc, 'MULTIPLY'); al = None; path = lambda m: f'{GAME}/{m}' if '/' in m else f'{EX}/tex/{m}'
    if mp: im = n.img(path(mp), uv); col = n.mix(1., col, im.outputs[0], 'MULTIPLY'); al = im.outputs[1] if q['at'] or q['tr'] else None
    if k in INST: col = n.mix(1., col, n.attr('tint', True).outputs[0], 'MULTIPLY')
    if k == 'm_52': col = n.mix(1., col, (.70, .53, .39), 'MULTIPLY')  # palm trunks: sun-browned, not white
    r = min(1., (q['r'] if q['r'] is not None else .6)); m = q['m'] or 0.; glassy = r < .2; a = dict(Base_Color=col, Roughness=r * (.9 if not glassy else 1.), Metallic=m)
    if q.get('nor') and '/' in q['nor']: a['Normal'] = n.nmap(n.img(path(q['nor']), uv, True).outputs[0], .8)
    elif not glassy and not q['at']: pos = n.new('NewGeometry').outputs['Position']; a['Normal'] = n.bump(n.noise(pos, 28., 5.), .0025, .35); st = n.new('VectorMath', operation='MULTIPLY', ins={0: pos, 1: (1.1, 1.1, .12)}).outputs[0]; a['Base_Color'] = n.mix(1., col, n.mix(n.ramp(n.noise(st, 1.6, 6.), .35, .7), (.86, .85, .82), (1.03, 1.03, 1.03)), 'MULTIPLY')
    if q.get('cc'): a.update(Coat_Weight=1., Coat_Roughness=.03)
    if al is not None: a['Alpha'] = n.math('GREATER_THAN', al, .4) if q['at'] else al
    elif q['tr'] and (q['op'] or 1) < 1: a['Alpha'] = q['op']
    sh = n.pr(**a)
    if q['at'] and k in INST:
        a.pop('Alpha'); sh = tl(n, n.pr(**a), a['Base_Color'], .30); sh = n.new('MixShader', ins={0: n.math('GREATER_THAN', al, .4), 1: n.new('BsdfTransparent').outputs[0], 2: sh}).outputs[0]
    return n.done(sh)
mat.__globals__['generic'] = generic
grid = lambda a, b: (lambda k: np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, :-1], k[1:, 1:], k[:-1, 1:]], -1).ravel())(np.arange(a * b).reshape(a, b)); SEA = -1.
rd = lambda x, y: np.abs(y - roadY(x)) / np.hypot(1, (roadY(x + 1) - roadY(x - 1)) / 2)  # metres from the road's middle
# ---- land: grass on the high ground, pale sand towards the water, wet at the edge
n = N('land'); pos = n.new('NewGeometry').outputs['Position']; h = n.new('SeparateXYZ', ins={0: pos}).outputs[2]; nb = n.noise(pos, .35, 6.); hh = n.math('ADD', h, n.math('MULTIPLY', n.math('SUBTRACT', nb, .5), .75)); v1, v2 = n.scale(pos, .28), n.scale(pos, .33)
g1 = n.img(f'{PH}/sparse_grass.Diffuse.jpg', v1).outputs[0]; gn = n.img(f'{PH}/sparse_grass.nor_gl.jpg', v1, True).outputs[0]; s1 = n.img(f'{GAME}/tex/sand.jpg', v2).outputs[0]; sn = n.img(f'{GAME}/tex/sand-n.jpg', v2, True).outputs[0]
gg = n.mix(1., n.mix(.45, g1, n.new('RGBToBW', ins={0: g1}).outputs[0]), n.mix(n.noise(pos, .09, 5.), (.72, 1.05, .30), (1.25, 1.22, .55)), 'MULTIPLY'); sa = n.mix(1., s1, (1.12, 1.03, .90), 'MULTIPLY'); f = n.ramp(hh, -.62, -.18); wet = n.ramp(h, -.80, -.98); sa = n.mix(1., sa, n.mix(wet, (1, 1, 1), (.52, .47, .42)), 'MULTIPLY'); sa = n.mix(n.ramp(h, -1.0, -2.0), sa, n.mix(1., sa, (1.6, 1.6, 1.5), 'MULTIPLY'))
MT['land'] = n.done(n.pr(Base_Color=n.mix(f, sa, gg), Roughness=n.mix(wet, (.92,) * 3, (.28,) * 3), Normal=n.nmap(n.mix(f, sn, gn), 1.1)))
def land(x0, x1, y0, y1, d, dz=0., name='land', hole=None):
    X, Y = np.meshgrid(np.arange(x0, x1 + d / 2, d), np.arange(y0, y1 + d / 2, d), indexing='ij'); Z = th(X, Y); q = rd(X, Y); far = ss(HW + .4, HW + 5, q); Z = Z + ((fbm(X * .5, Y * .5, 31, 4) - .5) * .20 + (fbm(X * 2.7, Y * 2.7, 41, 3) - .5) * .05) * far * ss(-1.6, -.9, Z) - .05 * (1 - far) + dz; Z = np.where(q < HW + 1.6, np.minimum(Z, roadH(X) - .14), Z)  # never through the road
    I = grid(*X.shape)
    if hole: f = I.reshape(-1, 3); c = np.stack([X.ravel(), Y.ravel()], 1)[f].mean(1); I = f[~((c[:, 0] > hole[0]) & (c[:, 0] < hole[1]) & (c[:, 1] > hole[2]) & (c[:, 1] < hole[3]))].ravel()
    return mesh(name, np.stack([X, Y, Z], -1).reshape(-1, 3), I, m=MT['land'])
FINE = (520, 880, -150, 90); land(*FINE, .5); land(440, 1000, -230, 340, 2., -.02, 'land2', FINE)
# ---- water: colour from depth, ripples that travel, foam where it meets the sand
n = N('sea'); pos = n.new('NewGeometry').outputs['Position']; D = n.new('SeparateXYZ', ins={0: n.attr('ro').outputs[1]}).outputs[0]; tv = n.new('Value'); tv.name = 'time'; T_ = tv.outputs[0]
def n4(scale, detail, sp, rough=.55, st=(1, 1, 1)): q = n.new('TexNoise', noise_dimensions='4D', ins={'Vector': n.new('VectorMath', operation='MULTIPLY', ins={0: pos, 1: st}).outputs[0], 'Scale': scale, 'Detail': detail, 'Roughness': rough}); n.put(q.inputs['W'], n.math('MULTIPLY', T_, sp)); return q.outputs[0]
w1, w2, w3 = n4(.085, 3., .16, st=(1, .55, 1)), n4(.42, 4., .34, st=(1, .6, 1)), n4(2.3, 4., .9); ht = n.math('ADD', n.math('ADD', n.math('MULTIPLY', w1, 1.5), n.math('MULTIPLY', w2, .36)), n.math('MULTIPLY', w3, .055)); nr = n.bump(ht, 1., .55)
c = n.mix(n.ramp(D, .1, 2.2), (.20, .72, .66), (.018, .40, .46)); c = n.mix(n.ramp(D, 1.8, 4.6), c, (.006, .115, .22)); c = n.mix(n.ramp(D, 4.5, 8.), c, (.004, .05, .115)); c = n.mix(1., c, n.mix(n.noise(pos, .035, 4.), (.78, .85, .9), (1.2, 1.14, 1.1)), 'MULTIPLY')
fe = n.math('ADD', D, n.math('ADD', n.math('MULTIPLY', n.math('SUBTRACT', w2, .5), .28), n.math('MULTIPLY', n.math('SUBTRACT', w1, .5), .5))); fo = n.math('MULTIPLY', n.math('MULTIPLY', n.ramp(fe, .20, .06), n.ramp(fe, -.06, .02)), n.ramp(n4(1.9, 6., .5), .40, .62)); l2 = n.math('MULTIPLY', n.math('MULTIPLY', n.ramp(fe, .62, .50), n.ramp(fe, .40, .48)), n.ramp(n4(1.2, 6., .4), .50, .68)); fo = n.math('MAXIMUM', fo, n.math('MULTIPLY', l2, .7))
al = n.math('MAXIMUM', n.ramp(D, -.02, 1.5, 0., .97), n.math('MULTIPLY', fo, .95)); body = n.pr(Base_Color=n.mix(fo, c, (.86, .88, .88)), Roughness=n.mix(fo, (.045,) * 3, (.7,) * 3), IOR=1.333, Normal=nr); gl = n.new('BsdfGlossy', ins={'Color': (1, 1, 1), 'Roughness': .04, 'Normal': nr}).outputs[0]; fr = n.new('Fresnel', ins={'IOR': 1.333, 'Normal': nr}).outputs[0]
clear = n.new('MixShader', ins={0: fr, 1: n.new('BsdfTransparent', ins={'Color': (.80, .97, .95)}).outputs[0], 2: gl}).outputs[0]; MT['sea'] = n.done(n.new('MixShader', ins={0: al, 1: clear, 2: body}).outputs[0])
X, Y = np.meshgrid(np.arange(440, 1000.5, 1.), np.arange(-230, 340.5, 1.), indexing='ij'); dp = SEA - th(X, Y); keep = dp > -.35; I = grid(*X.shape).reshape(-1, 3); I = I[keep.ravel()[I].any(1)].ravel(); mesh('sea', np.stack([X, Y, 0 * X + SEA], -1).reshape(-1, 3), I, at=np.stack([dp, 0 * dp, 0 * dp], -1).reshape(-1, 3), m=MT['sea'])
q = [[-5000, -5000], [440, -5000], [1000, -5000], [6000, -5000], [-5000, -230], [440, -230], [1000, -230], [6000, -230], [-5000, 340], [440, 340], [1000, 340], [6000, 340], [-5000, 6000], [440, 6000], [1000, 6000], [6000, 6000]]; F = []
for j in range(3):
    for i in range(3):
        if (i, j) != (1, 1): a = j * 4 + i; F += [a, a + 1, a + 5, a, a + 5, a + 4]
mesh('ocean', [[x, y, SEA] for x, y in q], np.array(F), at=np.tile([[8., 0, 0]], (16, 1)), m=MT['sea'])
# ---- what the game built: bridge, road, houses, towers
wc = col('world')
for e in by('world'):
    q = MATS[e['mat']]; mp = q['map'] or ''; P, I, Nn, uv, co = load(e)
    if mp.endswith(('grass.jpg', 'mud.webp', 'sand.jpg', 'soil.webp')):
        f = I.reshape(-1, 3); I = f[P[f][:, :, 0].min(1) > 996].ravel()
        if not len(I): continue
    if e['bx'][3] - e['bx'][0] > 900 and e['k'] < 100: continue
    mesh('w', P, I, Nn, uv, co, m=mat(e['mat']), cols=wc)
def protoset(es, name):
    obs = []
    for i, e in enumerate(es): P, I, Nn, uv, co = load(e); o = mesh(f'{name}_{i}', P, I, Nn if e['grp'] != 'plant' else None, uv, co, m=mat(e['mat']), link=False); protos.objects.link(o); obs.append(o)
    return obs
CM = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1))); CI = CM.inverted()
def decomp(e):
    a = f32(e['inst'], e['cnt'] * 16).reshape(-1, 4, 4).transpose(0, 2, 1); P, R, S = [], [], []
    for m in a: l, r, s = (CM @ Matrix(m.tolist()) @ CI).decompose(); P.append(l); R.append(r.to_euler()); S.append(s)
    return np.array(P), np.array(R), np.array(S), f32(e['ic'], e['cnt'] * 3).reshape(-1, 3)
TREES = []; hexm = lambda k: MATS[k]['c']
for i, e in enumerate(by('inst')):
    q = MATS[e['mat']]; leafy = q['at'] == .4 and q['r'] == .75; P, R, S, T = decomp(e)
    if hexm(e['mat']) == 0x75614c: TREES.append(np.concatenate([P, S[:, :1]], 1)); continue
    if leafy and e['n'] > 300 and S[:, 0].max() > .3 and e['n'] >= 36 * 15: continue  # crowns: replaced by the scanned tree below
    if q['at'] == .35: continue  # flat grass tufts
    scatter(f'inst{i}', P, R, S, T, protoset([e], f'ip{i}')[0])
PLN = {k: protoset([e for e in by('plant') if e['plant'] == k], 'pl_' + k) for k in J['PL']}
def plant(k, P, s, sy, tag=''):
    g = J['PL'][k]['s']; n_ = len(P); R = np.stack([np.zeros(n_), np.zeros(n_), rng.uniform(0, 6.28, n_)], 1); S = np.stack([s * g, s * g, s * g * sy], 1); T = np.stack([rng.uniform(.82, 1.12, n_), rng.uniform(.88, 1.1, n_), rng.uniform(.75, 1., n_)], 1)
    for i, o in enumerate(PLN[k]): scatter(f'{k}{tag}{i}', P, R, S, T, o)
T4 = np.concatenate(TREES); T4 = T4[(rd(T4[:, 0], T4[:, 1]) > 11)]; m = rng.random(len(T4)) < .62; print('trees', len(T4), {k: v for k, v in J['PL'].items()})
plant('tree', T4[m, :3], T4[m, 3] * rng.uniform(1.5, 2.1, m.sum()), rng.uniform(1., 1.25, m.sum()), 'a'); q = T4[~m]; P = q[:, :3].copy(); plant('bushA', P, q[:, 3] * rng.uniform(1.5, 2.6, len(q)), rng.uniform(1., 1.3, len(q)), 'a')
def verge(k, n_, d0, d1, pw, sc_, tag, hmin=-.45):
    x = rng.uniform(530, 880, n_); s = rng.choice([-1, 1], n_); d = d0 + rng.random(n_) ** pw * (d1 - d0); X, Y = off(x, d * s); Z = th(X, Y); ok = (Z > hmin) & ~((x > 616) & (x < 748) & (d < 12)) & (vnoise(X * .16, Y * .16, 77) > .3); plant(k, np.stack([X, Y, Z - .05], 1)[ok], rng.uniform(*sc_, ok.sum()), rng.uniform(.8, 1.2, ok.sum()), tag); print(k, ok.sum())
verge('grassMid', 30000, HW + 1.3, HW + 34, 1.3, (.45, .95), 'v'); verge('grassTall', 9000, HW + 2.5, HW + 45, 1.2, (.5, .95), 'v'); verge('bushB', 420, HW + 6, HW + 60, 1., (.6, 1.2), 'v', -.3); verge('broadS', 500, HW + 5, HW + 50, 1., (.7, 1.3), 'v', -.3)
# ---- the car's empties; shots.py puts the body on them
def emp(name, par=None, loc=(0, 0, 0)): o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.parent = par; o.location = loc; return o
car = emp('car'); body = emp('car_body', car)
for i, (x, y, z) in enumerate(J['WH']): st = emp(f'steer{i}', car, (x, -z, y)); emp(f'spin{i}', st)
dr = emp('driver', body, (.33, -.03, .43)); dr.scale = (.93,) * 3
for e in by('driver'): P, I, Nn, uv, co = load(e); o = mesh('d_' + e['mat'], P, I, Nn, uv, co, m=mat(e['mat'])); o.parent = dr
for k in range(5):
    r = emp(f'traffic{k}'); r.location = (0, 0, -60)
    for e in by(f'traffic{k}'): P, I, Nn, uv, co = load(e); o = mesh('t_' + e['mat'], P, I, Nn, uv, co, m=mat(e['mat'])); o.parent = r
def light(name, kind, loc, energy, color, par=None, **k):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color; [setattr(d, a, v) for a, v in k.items()]; o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.parent = par; o.location = loc; return o
for s in (-1, 1): light(f'beam{s}', 'SPOT', (s * .55, -2.12, .655), 0, (1., .86, .66), body, spot_size=1.05)
sunv = Vector((-.62, -.72, .165)).normalized(); s = light('sun', 'SUN', (0, 0, 50), 8.6, (1., .60, .30), angle=math.radians(.7))  # the hour before sunset; s.rotation_euler = sunv.to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); nw = lambda k: t.nodes.new('ShaderNode' + k); L_ = t.links.new; co, mp, im, bg, out = nw('TexCoord'), nw('Mapping'), nw('TexEnvironment'), nw('Background'), nw('OutputWorld'); im.image = bpy.data.images.load(f'{PH}/belfast_sunset_puresky.hdr'); mp.name = 'map'; az = math.degrees(math.atan2(sunv.y, sunv.x)); mp.inputs['Rotation'].default_value = (0, 0, math.radians(-(.6047 - .5) * 360 - az))
mn = nw('VectorMath'); mn.operation = 'MINIMUM'; mn.inputs[1].default_value = (4.8, 2.75, 1.25); mu = nw('VectorMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = (.52, .385, .34); L_(co.outputs['Generated'], mp.inputs[0]); L_(mp.outputs[0], im.inputs[0]); L_(im.outputs[0], mn.inputs[0]); L_(mn.outputs[0], mu.inputs[0]); im2, mp2, mn2, mu2, ad = nw('TexEnvironment'), nw('Mapping'), nw('VectorMath'), nw('VectorMath'), nw('VectorMath'); im2.image = bpy.data.images.load(f'{PH}/kloofendal_48d_partly_cloudy_puresky.hdr'); mp2.inputs['Rotation'].default_value = (0, 0, math.radians(-34.2 - az - 75)); mn2.operation = 'MINIMUM'; mn2.inputs[1].default_value = (2.6, 2.6, 2.6); mu2.operation = 'MULTIPLY'; mu2.inputs[1].default_value = (.56, .42, .40); ad.operation = 'ADD'; L_(co.outputs['Generated'], mp2.inputs[0]); L_(mp2.outputs[0], im2.inputs[0]); L_(im2.outputs[0], mn2.inputs[0]); L_(mn2.outputs[0], mu2.inputs[0]); L_(mu.outputs[0], ad.inputs[0]); L_(mu2.outputs[0], ad.inputs[1]); L_(ad.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.; bg.name = 'bg'; L_(bg.outputs[0], out.inputs[0])
f = light('fill', 'AREA', (0, 0, -50), 0, (.80, .88, 1.), shape='RECTANGLE', size=5., size_y=2.5); f.visible_camera = f.visible_glossy = f.visible_volume_scatter = False
n = N('rain'); MT['rain'] = n.done(n.pr(Base_Color=(.9, .9, .9))); o = mesh('rain', [[0, 0, -90], [1, 0, -90], [0, 1, -90]], np.array([0, 1, 2]), m=MT['rain'])
cam = bpy.data.cameras.new('cam'); co_ = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co_); sc.camera = co_; cam.clip_end = 9000; cam.sensor_width = 36
bpy.ops.file.pack_all() if False else None; bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False); print('saved', len(bpy.data.objects))
