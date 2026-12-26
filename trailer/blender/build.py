# Builds the old coast road in Blender from the data exported out of the game. blender -b -P build.py -- <export dir> <game dir> <poly haven dir> <out.blend>
import bpy, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
EX, GAME, PH, OUT = sys.argv[sys.argv.index('--') + 1:][:4]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
J = json.load(open(EX + '/scene.json')); raw = np.memmap(EX + '/data.bin', np.uint8, 'r'); MATS = J['M']; rng = np.random.default_rng(7)
f32 = lambda o, n: np.frombuffer(raw[o:o + n * 4].tobytes(), np.float32); u32 = lambda o, n: np.frombuffer(raw[o:o + n * 4].tobytes(), np.uint32)
C3 = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float32); conv = lambda p: p.reshape(-1, 3) @ C3.T  # three (x, y, z) -> blender (x, -z, y)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
RZ = np.array(J['RZ']); HW = J['HW']; roadY = lambda x: -np.interp(x, np.arange(len(RZ)) + J['rz0'], RZ)
def off(x, o):  # o: metres to the left (+, blender -y is game +z) of the centre line, as in the game: +o is towards +z
    x = np.asarray(x, float); d = (roadY(x + .5) - roadY(x - .5)); l = np.hypot(1, d); return x + o * d / l, roadY(x) - o / l
def vnoise(x, y, seed=0):
    xi, yi = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64); u, v = x - xi, y - yi; u, v = u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)
    h = lambda a, b: (((a * 73856093) ^ (b * 19349663) ^ (seed * 83492791)) * 2654435761 % 4294967296 / 4294967296.)
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v
fbm = lambda x, y, s=0, o=4: sum(vnoise(x * 2.03 ** i + 17 * i, y * 2.03 ** i, s + i) * .5 ** (i + 1) for i in range(o)) / (1 - .5 ** o)

# ---------------------------------------------------------------- node helpers
class N:
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n = s.t.nodes; s.n.clear(); s.out = s.n.new('ShaderNodeOutputMaterial')
    def new(s, k, **a):
        q = s.n.new('ShaderNode' + k)
        for i, v in a.items():
            if i == 'ins':
                for j, w in v.items(): s.put(q.inputs[j], w)
            else: setattr(q, i, v)
        return q
    def put(s, inp, w):
        if hasattr(w, 'links') and hasattr(w, 'is_output'): s.t.links.new(w, inp)
        elif isinstance(w, (tuple, list)) and inp.type == 'RGBA' and len(w) == 3: inp.default_value = (*w, 1)
        else: inp.default_value = w
    def math(s, op, a, b=0., c=None, clamp=False): q = s.new('Math', operation=op, use_clamp=clamp); s.put(q.inputs[0], a); s.put(q.inputs[1], b); (c is not None) and s.put(q.inputs[2], c); return q.outputs[0]
    def mix(s, f, a, b, mode='MIX'): q = s.new('Mix', data_type='RGBA', blend_type=mode); s.put(q.inputs[0], f); s.put(q.inputs[6], a); s.put(q.inputs[7], b); return q.outputs[2]
    def ramp(s, v, a, b, lo=0., hi=1.): q = s.new('MapRange', interpolation_type='SMOOTHSTEP', ins={0: v, 1: a, 2: b, 3: lo, 4: hi}); return q.outputs[0]
    def noise(s, vec, scale, detail=4., rough=.55, dist=0.): q = s.new('TexNoise', ins={'Vector': vec, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist}); return q.outputs[0]
    def attr(s, name, inst=False): q = s.new('Attribute', attribute_name=name); q.attribute_type = 'INSTANCER' if inst else 'GEOMETRY'; return q
    def img(s, path, vec=None, data=False, box=False, alpha=False):
        im = bpy.data.images.load(path, check_existing=True); q = s.new('TexImage'); q.image = im
        if data: im.colorspace_settings.name = 'Non-Color'
        if box: q.projection = 'BOX'; q.projection_blend = .3
        if vec is not None: s.put(q.inputs[0], vec)
        return q
    def scale(s, vec, k): q = s.new('VectorMath', operation='SCALE'); s.put(q.inputs[0], vec); s.put(q.inputs['Scale'], k); return q.outputs[0]
    def bump(s, h, dist, strength=1., nor=None): q = s.new('Bump', ins={'Height': h, 'Distance': dist, 'Strength': strength}); (nor is not None) and s.put(q.inputs['Normal'], nor); return q.outputs[0]
    def nmap(s, col, k=1.): return s.new('NormalMap', ins={'Color': col, 'Strength': k}).outputs[0]
    def pr(s, **i): q = s.new('BsdfPrincipled'); [s.put(q.inputs[k.replace('_', ' ')], v) for k, v in i.items()]; return q.outputs[0]
    def done(s, sh, disp=None): s.t.links.new(sh, s.out.inputs[0]); return s.m
lin = lambda h: tuple(((v / 255) / 12.92 if v / 255 <= .04045 else ((v / 255 + .055) / 1.055) ** 2.4) for v in ((h >> 16) & 255, (h >> 8) & 255, h & 255))
scan = lambda n: f'{GAME}/scan/{n}.webp'; ph = lambda n, k: f'{PH}/{n}.{k}.jpg'

# ---------------------------------------------------------------- materials
MT = {}
def drops(n, size=1.):  # beads of rain on paint and glass
    co = n.new('TexCoord').outputs['Object']; hs = []
    for sc_, r0 in ((95. / size, .30), (210. / size, .34)):
        v = n.new('TexVoronoi', ins={'Vector': co, 'Scale': sc_, 'Randomness': .9}); rnd = n.new('SeparateColor', ins={0: v.outputs['Color']}).outputs[0]; r = n.math('MULTIPLY', n.ramp(rnd, .35, 1.), r0); d = n.math('DIVIDE', v.outputs['Distance'], n.math('ADD', r, .001)); hs.append(n.math('MULTIPLY', n.math('SQRT', n.math('SUBTRACT', 1., n.math('MULTIPLY', d, d), clamp=True)), n.math('MULTIPLY', r, 1.6 / sc_ * 95)))
    return n.math('MAXIMUM', *hs)
def car_mats():
    n = N('paint'); vc = n.attr('Col').outputs[0]; base = n.mix(1., lin(0x7a1330), vc, 'MULTIPLY'); dr = drops(n); co = n.new('TexCoord').outputs['Object']; z = n.new('SeparateXYZ', ins={0: co}).outputs[2]; dirt = n.math('MULTIPLY', n.ramp(z, .62, .26), n.ramp(n.noise(co, 7., 6.), .35, .7)); base = n.mix(n.math('MULTIPLY', dirt, .75), base, lin(0x4a3a2c)); fl = n.noise(co, 900., 1.)
    MT['paint'] = n.done(n.pr(Base_Color=base, Metallic=.22, Roughness=n.mix(dirt, (.34,) * 3, (.7,) * 3), Normal=n.bump(fl, .0002, .12), Coat_Weight=n.math('SUBTRACT', 1., n.math('MULTIPLY', dirt, .8)), Coat_Roughness=.025, Coat_Normal=n.bump(dr, .0035, 1.)))
    n = N('glass'); nr = n.bump(drops(n), .003, .8); fr = n.new('Fresnel', ins={'IOR': 1.5, 'Normal': nr}).outputs[0]; gl = n.new('BsdfGlossy', ins={'Color': (1, 1, 1), 'Roughness': .0, 'Normal': nr}).outputs[0]; rf = n.new('BsdfRefraction', ins={'Color': (.80, .86, .85), 'Roughness': .0, 'IOR': 1.02, 'Normal': nr}).outputs[0]; tr = n.new('BsdfTransparent', ins={'Color': (.78, .85, .84)}).outputs[0]; lp = n.new('LightPath'); body = n.new('MixShader', ins={0: lp.outputs['Is Shadow Ray'], 1: rf, 2: tr}).outputs[0]; MT['glass'] = n.done(n.new('MixShader', ins={0: fr, 1: body, 2: gl}).outputs[0])
    def simple(k, c, r, m=0., coat=0., em=None, ei=0., spec=.5, noise=0.):
        n = N(k); vc = n.attr('Col').outputs[0]; b = n.mix(1., lin(c), vc, 'MULTIPLY'); a = dict(Base_Color=b, Roughness=r, Metallic=m, Coat_Weight=coat, Coat_Roughness=.03, Specular_IOR_Level=spec)
        if noise: co = n.new('TexCoord').outputs['Object']; a['Normal'] = n.bump(n.noise(co, noise, 4.), .001, .5)
        if em: a.update(Emission_Color=lin(em), Emission_Strength=ei)
        MT[k] = n.done(n.pr(**a))
    simple('under', 0x08090a, .9); simple('black', 0x0b0c0e, .42); simple('chrome', 0xd4d6d8, .07, 1.); simple('seat', 0x4a2a22, .5, noise=260.); simple('seat2', 0x35201c, .6, noise=260.); simple('rub', 0x0f1012, .62, noise=180.); simple('dash', 0x141416, .6, noise=400.); simple('dial', 0x0a0a0a, .4, em=0xffa040, ei=2.5); simple('steel', 0x9ea2a4, .28, .9); simple('rust', 0x4a443e, .6, .6); simple('head', 0xf2f4f4, .05, .1, 1., 0xfff0d6, 7.); simple('white', 0xd9d6cc, .12, 0., 1.); simple('amber', 0xb4600c, .1, 0., 1., 0xff7a10, .10); simple('redOff', 0x6a0508, .1, 0., 1., 0xff0804, .15)
    n = N('red'); uv = n.new('UVMap').outputs[0]; im = n.img(f"{EX}/tex/{MATS[[k for k in MATS if k.startswith('car_red_')][0]]['map']}", uv); co = n.new('TexCoord').outputs['Object']; rib = n.new('TexWave', ins={'Vector': co, 'Scale': 26.}); rib.bands_direction = 'Z'; MT['red'] = n.done(n.pr(Base_Color=lin(0x8a0407), Roughness=.08, Coat_Weight=1., Coat_Roughness=.02, Normal=n.bump(rib.outputs[0], .002, .6), Emission_Color=n.mix(1., (1., .006, .003), im.outputs[0], 'MULTIPLY'), Emission_Strength=2.6))
def tex_mat(k, tint, maps, uvk=1., wet=.55, metal=0., bumpk=1., box=None):
    n = N(k); vc = n.attr('Col').outputs[0]; geo = n.new('NewGeometry').outputs['Position']; vec = n.scale(geo, box) if box else n.scale(n.new('UVMap').outputs[0], uvk); d = n.img(maps + '.Diffuse.jpg', vec, box=bool(box)).outputs[0]; r = n.img(maps + '.Rough.jpg', vec, True, bool(box)).outputs[0]
    sep = n.new('SeparateXYZ', ins={0: geo}); h = n.math('ADD', sep.outputs[0], sep.outputs[1]); st = n.new('CombineXYZ', ins={0: n.math('MULTIPLY', h, 3.1), 1: 0., 2: n.math('MULTIPLY', sep.outputs[2], .22)}).outputs[0]; a = n.noise(st, 1.6, 6.); b = n.noise(geo, .9, 5.)
    c = n.mix(1., n.mix(1., d, lin(tint), 'MULTIPLY'), vc, 'MULTIPLY'); c = n.mix(1., c, n.mix(n.ramp(a, .3, .7), (.75, .75, .75), (2.6, 2.55, 2.45)), 'MULTIPLY'); g = n.new('RGBToBW', ins={0: c}).outputs[0]; c = n.mix(n.math('MULTIPLY', b, .5), c, g); low = n.ramp(n.math('ADD', sep.outputs[2], n.math('MULTIPLY', a, .7)), .1, 1.1, .45, 1.); c = n.mix(1., c, n.new('CombineColor', ins={0: low, 1: low, 2: low}).outputs[0], 'MULTIPLY')
    nr = n.nmap(n.img(maps + '.nor_gl.jpg', vec, True).outputs[0], bumpk) if not box else n.bump(d, .01, .6); MT[k] = n.done(n.pr(Base_Color=c, Metallic=metal, Roughness=n.math('MULTIPLY', r, wet), Normal=nr))
def old_mats():
    W, K, P = f'{PH}/weathered_planks', f'{PH}/concrete_floor_worn_001', None
    for k, t in (('board', 0x9c8f80), ('dark', 0x6d6054), ('trim', 0xc4c0b2), ('pole', 0x7a6a58)): tex_mat('old_' + k, t, W)
    tex_mat('old_tin', 0x9a9fa3, K, metal=.45, wet=.42); tex_mat('old_conc', 0xb5b1a6, K); tex_mat('old_rust', 0x7a5a44, K, metal=.2)
    for k, c, r, m in (('old_wire', 0x0c0d0f, .5, 0.), ('old_steel', 0x6b6e70, .35, .8)): n = N(k); MT[k] = n.done(n.pr(Base_Color=lin(c), Roughness=r, Metallic=m))
    n = N('old_pane'); nr = n.bump(n.noise(n.new('NewGeometry').outputs['Position'], 2.2, 2.), .02, .25); MT['old_pane'] = n.done(n.pr(Base_Color=(.006, .009, .012), Roughness=.04, Specular_IOR_Level=1., Normal=nr))
    n = N('old_warm'); im = n.img(f"{EX}/tex/{MATS[[k for k in MATS if k.startswith('old_warm')][0]]['map']}", n.new('UVMap').outputs[0]).outputs[0]; MT['old_warm'] = n.done(n.pr(Base_Color=(.02, .02, .02), Roughness=.06, Emission_Color=im, Emission_Strength=5.))
    n = N('old_lamp'); MT['old_lamp'] = n.done(n.new('Emission', ins={0: (1., .62, .28), 1: 60.}).outputs[0])
VEG = {'leaf': (.72, (2.5, 2.5, 2.0), .95), 'sleaf': (.78, (1.9, 1.9, 1.6), .9), 'broad': (.6, (1.1, 1.1, .9), .8), 'wisp': (.6, (2., 1.9, 1.5), .9), 'grass': (.85, (3.1, 3., 2.4), .8), 'trunk': (0, (1.0, .93, .84), 1), 'branch': (0, (.8, .72, .64), 1), 'sstem': (0, (.7, .6, .5), 1), 'stwig': (0, (.7, .62, .52), 1), 'stone': (0, (.62, .56, .5), 1)}
def veg_mats():
    for k, (g, t, m) in VEG.items():
        n = N('pl_' + k); uv = n.new('UVMap').outputs[0]; im = n.img(scan(k), uv); c = im.outputs[0]; leafy = k in ('leaf', 'sleaf', 'broad', 'wisp', 'grass')
        if g: c = n.mix(g, c, n.new('RGBToBW', ins={0: c}).outputs[0])
        c = n.mix(1., c, tuple(v * m for v in t), 'MULTIPLY')
        if leafy: c = n.mix(1., c, n.attr('tint', True).outputs[0], 'MULTIPLY'); rnd = n.new('ObjectInfo').outputs['Random']; c = n.mix(1., c, n.mix(n.noise(n.new('NewGeometry').outputs['Position'], 5., 2.), (.55, .55, .55), (1.4, 1.35, 1.3)), 'MULTIPLY')
        a = dict(Base_Color=c, Roughness=.38 if leafy else .72, Specular_IOR_Level=.45)
        if k in ('trunk', 'stone'): a['Normal'] = n.nmap(n.img(scan(k + '-n'), uv, True).outputs[0], 1.4)
        sh = n.pr(**a)
        if leafy: tl = n.new('BsdfTranslucent', ins={0: n.mix(1., c, (1.5, 1.25, .75), 'MULTIPLY')}).outputs[0]; sh = n.new('MixShader', ins={0: .42, 1: sh, 2: tl}).outputs[0]
        if leafy or k == 'stwig': sh = n.new('MixShader', ins={0: n.math('GREATER_THAN', im.outputs[1], .4), 1: n.new('BsdfTransparent').outputs[0], 2: sh}).outputs[0]
        MT['pl_' + k] = n.done(sh)
    n = N('fallen'); c = n.attr('tint', True).outputs[0]; MT['fallen'] = n.done(n.new('MixShader', ins={0: .25, 1: n.pr(Base_Color=n.mix(1., c, (.8, .75, .7), 'MULTIPLY'), Roughness=.25), 2: n.new('BsdfTranslucent', ins={0: c}).outputs[0]}).outputs[0])
def road_mat():
    n = N('road'); pos = n.new('NewGeometry').outputs['Position']; a = n.attr('ro'); sp = n.new('SeparateXYZ', ins={0: a.outputs[1]}); X, O, D = sp.outputs[0], sp.outputs[1], sp.outputs[2]; ao = n.math('ABSOLUTE', O); T = f'{PH}/asphalt_04'
    vec = n.scale(pos, .42); d = n.img(T + '.Diffuse.jpg', vec).outputs[0]; r = n.img(T + '.Rough.jpg', vec, True).outputs[0]; nr = n.nmap(n.img(T + '.nor_gl.jpg', vec, True).outputs[0], 1.1)
    big = n.noise(pos, .22, 5.); mid = n.noise(pos, 1.7, 6.); fine = n.noise(pos, 9., 6.); c = n.mix(1., d, n.mix(n.ramp(big, .3, .7), (.52, .52, .53), (1.05, 1.0, .95)), 'MULTIPLY')
    wv = n.new('VectorMath', operation='ADD', ins={0: pos, 1: n.scale(n.new('TexNoise', ins={'Vector': pos, 'Scale': 1.1, 'Detail': 6.}).outputs[1], 1.5)}).outputs[0]
    def crack(s, w): v = n.new('TexVoronoi', feature='DISTANCE_TO_EDGE', ins={'Vector': wv, 'Scale': s}); return n.ramp(v.outputs[0], w * .3, w)
    c1, c2 = crack(.22, .0045), crack(.9, .012); web = n.math('MAXIMUM', c2, n.ramp(n.noise(pos, .16, 3.), .60, .52)); cr = n.math('MINIMUM', c1, web); c = n.mix(1., c, n.mix(cr, (.12, .11, .10), (1, 1, 1)), 'MULTIPLY')
    wear = n.math('ADD', n.math('MULTIPLY', mid, .55), n.math('MULTIPLY', fine, .45)); band = lambda v, p, w: n.math('LESS_THAN', n.math('ABSOLUTE', n.math('SUBTRACT', v, p)), w)
    edge = n.math('MULTIPLY', band(ao, HW - 1.25, .07), n.ramp(wear, .43, .50)); dash = n.math('MULTIPLY', n.math('MULTIPLY', band(O, 0., .07), n.math('LESS_THAN', n.math('FRACT', n.math('DIVIDE', X, 9.)), .42)), n.ramp(wear, .44, .52)); c = n.mix(n.math('MULTIPLY', edge, .95), c, (.72, .71, .66)); c = n.mix(n.math('MULTIPLY', dash, .85), c, (.50, .27, .035))
    mud = n.ramp(n.math('ADD', ao, n.math('MULTIPLY', n.math('SUBTRACT', mid, .5), 3.4)), HW - 1.5, HW + .1); mt = n.img(scan('mud'), n.scale(pos, .31)).outputs[0]; c = n.mix(mud, c, n.mix(1., mt, (.95, .72, .52), 'MULTIPLY'))
    film = n.ramp(n.noise(pos, .8, 8., .68), .22, .78); pd = n.ramp(D, -.0008, .0016); damp = n.ramp(n.math('ADD', D, n.math('MULTIPLY', n.math('SUBTRACT', fine, .5), .012)), -.016, .001); c = n.mix(1., c, n.mix(n.math('MAXIMUM', damp, n.math('MULTIPLY', film, .7)), (.72, .72, .72), (.34, .34, .35)), 'MULTIPLY')
    rip = n.bump(n.noise(pos, 7., 2.), .0012, .35); rg = n.math('MULTIPLY', r, n.mix(film, (.72,) * 3, (.36,) * 3)); rg = n.mix(damp, rg, (.16,) * 3); rg = n.mix(pd, rg, (.012,) * 3); nb = n.bump(cr, .006, .8, nr); mixn = n.new('Mix', data_type='VECTOR'); n.put(mixn.inputs[0], pd); n.put(mixn.inputs[4], nb); n.put(mixn.inputs[5], rip)
    MT['road'] = n.done(n.pr(Base_Color=c, Roughness=rg, Normal=mixn.outputs[1], IOR=1.38, Coat_Weight=n.math('MULTIPLY', film, .22), Coat_Roughness=.16, Coat_Normal=mixn.outputs[1]))
    n = N('ground'); pos = n.new('NewGeometry').outputs['Position']; sp = n.new('SeparateXYZ', ins={0: n.attr('ro').outputs[1]}); ao = n.math('ABSOLUTE', sp.outputs[1]); D = sp.outputs[2]; m1 = n.img(scan('mud'), n.scale(pos, .33)).outputs[0]; mn = n.img(scan('mud-n'), n.scale(pos, .33), True).outputs[0]; s1 = n.img(scan('soil'), n.scale(pos, .37)).outputs[0]; g1 = n.img(f'{PH}/sparse_grass.Diffuse.jpg', n.scale(pos, .28)).outputs[0]; gn = n.img(f'{PH}/sparse_grass.nor_gl.jpg', n.scale(pos, .28), True).outputs[0]
    nb = n.noise(pos, .5, 6.); f1 = n.ramp(n.math('ADD', ao, n.math('MULTIPLY', n.math('SUBTRACT', nb, .5), 7.)), HW + .8, HW + 3.4); mu = n.mix(n.ramp(nb, .4, .6), n.mix(1., m1, (.95, .72, .52), 'MULTIPLY'), n.mix(1., s1, (.9, .74, .58), 'MULTIPLY')); gg = n.mix(.55, g1, n.new('RGBToBW', ins={0: g1}).outputs[0]); gr = n.mix(1., gg, n.mix(n.noise(pos, .13, 4.), (1.05, .72, .32), (.8, .72, .36)), 'MULTIPLY'); c = n.mix(f1, mu, gr); pd = n.ramp(D, -.001, .002); damp = n.ramp(D, -.03, 0.); c = n.mix(1., c, n.mix(damp, (.7, .7, .7), (.35, .35, .35)), 'MULTIPLY'); rg = n.mix(pd, n.mix(damp, n.mix(f1, (.42,) * 3, (.8,) * 3), (.16,) * 3), (.012,) * 3)
    mixn = n.new('Mix', data_type='VECTOR'); n.put(mixn.inputs[0], pd); n.put(mixn.inputs[4], n.nmap(n.mix(f1, mn, gn), 1.4)); n.put(mixn.inputs[5], n.bump(n.noise(pos, 7., 2.), .0012, .3)); MT['ground'] = n.done(n.pr(Base_Color=c, Roughness=rg, Normal=mixn.outputs[1], IOR=1.38))
    n = N('sea'); pos = n.new('NewGeometry').outputs['Position']; MT['sea'] = n.done(n.pr(Base_Color=(.012, .02, .024), Roughness=.05, IOR=1.33, Normal=n.bump(n.math('ADD', n.noise(pos, .8, 6.), n.math('MULTIPLY', n.noise(pos, .16, 3.), 3.)), .10, .6)))
    n = N('hill'); pos = n.new('NewGeometry').outputs['Position']; MT['hill'] = n.done(n.pr(Base_Color=n.mix(n.noise(pos, .03, 6.), (.018, .02, .012), (.06, .045, .02)), Roughness=.9))
def generic(k):
    q = MATS[k]; n = N(k); c = tuple(q['lin'] or (1, 1, 1)); vc = n.attr('Col').outputs[0]; uv = n.new('UVMap').outputs[0]; col = n.mix(1., c, vc, 'MULTIPLY'); al = None
    if q['map']: p = f"{GAME}/{q['map']}" if '/' in q['map'] else f"{EX}/tex/{q['map']}"; im = n.img(p, uv); col = n.mix(1., col, im.outputs[0], 'MULTIPLY'); al = im.outputs[1] if q['at'] or q['tr'] else None
    if k in INST: col = n.mix(1., col, n.attr('tint', True).outputs[0], 'MULTIPLY')
    a = dict(Base_Color=col, Roughness=(q['r'] if q['r'] is not None else .6) * .7, Metallic=q['m'] or 0.)
    if q.get('cc'): a.update(Coat_Weight=1., Coat_Roughness=.03)
    if q['em'] and max(q['em']) > 0 and (q['ei'] or 0) > 0: a.update(Emission_Color=tuple(q['em']), Emission_Strength=min(q['ei'], 6.))
    if al is not None: a['Alpha'] = n.math('GREATER_THAN', al, .4) if q['at'] else al
    elif q['tr'] and (q['op'] or 1) < 1: a['Alpha'] = q['op']
    return n.done(n.pr(**a))
def mat(k):
    b = k.split('_'); key = b[1] if b[0] == 'car' else '_'.join(b[:2]) if b[0] in ('old', 'pl') else k
    if key not in MT: MT[key] = generic(k)
    return MT[key]

# ---------------------------------------------------------------- meshes
def mesh(name, P, I, Nn=None, uv=None, col=None, at=None, m=None, link=True, smooth=True, cols=None):
    me = bpy.data.meshes.new(name); nf = len(I) // 3; me.vertices.add(len(P)); me.vertices.foreach_set('co', np.asarray(P, np.float32).ravel()); me.loops.add(nf * 3); me.loops.foreach_set('vertex_index', np.asarray(I, np.int32)); me.polygons.add(nf); me.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.full(nf, smooth))
    if uv is not None: me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv[I].ravel().astype(np.float32))
    a = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([col if col is not None else np.ones((len(P), 3), np.float32), np.ones((len(P), 1), np.float32)], 1).ravel().astype(np.float32))
    if at is not None: q = me.attributes.new('ro', 'FLOAT_VECTOR', 'POINT'); q.data.foreach_set('vector', at.astype(np.float32).ravel())
    me.update(); me.validate()
    if Nn is not None and len(me.polygons) == nf: me.normals_split_custom_set_from_vertices(Nn.tolist())
    if m: me.materials.append(m)
    o = bpy.data.objects.new(name, me); (cols or sc.collection).objects.link(o) if link else None; return o
def load(e):
    P, n = conv(f32(e['p'], e['n'] * 3)), e['n']; I = u32(e['i'], e['k']).astype(np.int64); uv = f32(e['uv'], n * 2).reshape(-1, 2); Nn = conv(f32(e['N'], n * 3)); return P, I, Nn, uv, f32(e['c'], n * 3).reshape(-1, 3) if e['c'] is not None else None
def col(name, hide=False): c = bpy.data.collections.new(name); sc.collection.children.link(c); return c
protos = bpy.data.collections.new('protos')
def scatter(name, P, R, S, T, ob):
    me = bpy.data.meshes.new(name); me.vertices.add(len(P)); me.vertices.foreach_set('co', np.asarray(P, np.float32).ravel())
    for k, v in (('rot', R), ('scl', S), ('tint', T)): me.attributes.new(k, 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.asarray(v, np.float32).ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); g = bpy.data.node_groups.new(name, 'GeometryNodeTree'); g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); ns, L = g.nodes, g.links; i, q = ns.new('NodeGroupInput'), ns.new('NodeGroupOutput'); mp, ip, oi = ns.new('GeometryNodeMeshToPoints'), ns.new('GeometryNodeInstanceOnPoints'), ns.new('GeometryNodeObjectInfo'); oi.inputs[0].default_value = ob; oi.inputs['As Instance'].default_value = True
    na = lambda k: (lambda a: (setattr(a, 'data_type', 'FLOAT_VECTOR'), a.inputs[0].__setattr__('default_value', k), a)[2])(ns.new('GeometryNodeInputNamedAttribute')); r, s = na('rot'), na('scl'); L.new(i.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], ip.inputs['Points']); L.new(oi.outputs['Geometry'], ip.inputs['Instance']); L.new(r.outputs[0], ip.inputs['Rotation']); L.new(s.outputs[0], ip.inputs['Scale']); L.new(ip.outputs[0], q.inputs[0]); o.modifiers.new('i', 'NODES').node_group = g; return o

INST = {e['mat'] for e in J['L'] if e['grp'] in ('inst', 'leaves')}; car_mats(); old_mats(); veg_mats(); road_mat(); L = J['L']; by = lambda g: [e for e in L if e['grp'] == g]
# terrain first: heights are read from it
gm = [e for e in by('world') if (MATS[e['mat']]['map'] or '').endswith('grass.jpg')]; Pg, Ig = [], []; b0 = 0
for e in gm: P, I, *_ = load(e); Pg.append(P); Ig.append(I + b0); b0 += len(P)
Pg = np.concatenate(Pg); Ig = np.concatenate(Ig); bvh = BVHTree.FromPolygons(Pg.tolist(), Ig.reshape(-1, 3).tolist()); print('terrain', len(Pg), Pg.min(0), Pg.max(0))
def ground_z(x, y):
    out = np.full(len(x), -9.)
    for i in range(len(x)):
        h = bvh.ray_cast((x[i], y[i], 80.), (0, 0, -1)); out[i] = h[0][2] if h[0] is not None else -9.
    return out
# ---- the road surface
X0, X1 = 44., 440.; dx = .08; xs = np.arange(X0, X1, dx); os_ = np.arange(-HW - .12, HW + .13, dx); X, O = np.meshgrid(xs, os_, indexing='ij'); px, py = off(X.ravel(), O.ravel()); px, py = px.reshape(X.shape), py.reshape(X.shape); ao = np.abs(O)
rut = np.exp(-((np.abs(ao - 3.1) - .85) / .36) ** 2); H = .020 - .0042 * ao * .5 - .010 * rut + .040 * (fbm(px * .16, py * .30, 3, 3) - .5) + .016 * (fbm(px * .8, py * .8, 9, 4) - .5) + .003 * (vnoise(px * 9, py * 9, 5) - .5); H -= .03 * ss(HW - .5, HW + .1, ao + (vnoise(px * 1.4, py * 1.4, 4) - .5) * .9); lvl = .0005 + .005 * (fbm(px * .02, py * .02, 21, 2) - .5); D = lvl - H; Z = np.maximum(H, lvl)
grid = lambda a, b: (lambda k: np.stack([k[:-1, :-1], k[1:, :-1], k[1:, 1:], k[:-1, :-1], k[1:, 1:], k[:-1, 1:]], -1).ravel())(np.arange(a * b).reshape(a, b)); I = grid(*X.shape); I = I.reshape(-1, 3)[:, ::-1].ravel()  # o grows towards -y
np.savez(EX + '/road_h.npz', x=xs, o=os_, h=H.astype(np.float32), w=Z.astype(np.float32))  # the hard surface, for the tyres to stand on
mesh('road', np.stack([px, py, Z], -1).reshape(-1, 3), I, at=np.stack([X, O, D], -1).reshape(-1, 3), m=MT['road'])
# ---- verges and the land next to the road
for s in (-1, 1):
    xs2 = np.arange(X0 - 8, X1 + 8, .16); o2 = np.concatenate([np.arange(HW - .1, HW + 9, .16), np.arange(HW + 9, HW + 60, .55)]); X, O = np.meshgrid(xs2, o2 * s, indexing='ij'); px, py = off(X.ravel(), O.ravel()); cx, cy = xs2[::8], o2[::4]; Xc, Oc = np.meshgrid(cx, cy * s, indexing='ij'); qx, qy = off(Xc.ravel(), Oc.ravel()); gz = ground_z(qx, qy).reshape(Xc.shape)
    from numpy import interp
    g1 = np.stack([np.interp(o2, cy, gz[i]) for i in range(len(cx))]); g2 = np.stack([np.interp(xs2, cx, g1[:, j]) for j in range(len(o2))], 1); px, py = px.reshape(X.shape), py.reshape(X.shape); ao = np.abs(O); k = ss(HW + .2, HW + 4.5, ao)
    H = (1 - k) * -.018 + k * (np.maximum(g2, -.9) + .05) + .10 * (fbm(px * .45, py * .45, 31, 4) - .5) * ss(HW - .1, HW + 1.2, ao) + .035 * (fbm(px * 2.6, py * 2.6, 41, 3) - .5) * ss(HW - .1, HW + .8, ao); lvl = -.028 + 0 * H; near = ao < HW + 3.6; D = np.where(near, lvl - H, -1.); Z = np.where(near, np.maximum(H, lvl), H); I = grid(*X.shape); I = I.reshape(-1, 3)[:, ::-1].ravel() if s > 0 else I
    mesh('verge%d' % s, np.stack([px, py, Z], -1).reshape(-1, 3), I, at=np.stack([X, O, D], -1).reshape(-1, 3), m=MT['ground'])
    if s < 0: VX = None
Zg = Pg.copy(); Zg[:, 2] -= .06; ro = np.zeros_like(Pg); ro[:, 1] = 60; ro[:, 2] = -1; mesh('land', Zg, Ig, at=ro, m=MT['ground'])
# ---- everything else that stands in the game's world
wc = col('world')
for e in by('world'):
    q = MATS[e['mat']]; mp = q['map'] or ''
    if mp.endswith(('grass.jpg', 'mud.webp')): continue
    P, I, Nn, uv, co = load(e); road = mp.endswith('asphalt.jpg') or q['c'] in (0xcfcdc4, 0xc98a1c)
    if road:
        f = I.reshape(-1, 3); c = P[f].mean(1); d = np.abs(c[:, 1] - roadY(c[:, 0])) / np.hypot(1, np.gradient(RZ)[np.clip((c[:, 0] - J['rz0']).astype(int), 0, len(RZ) - 1)]); keep = ~((c[:, 0] > X0 - .5) & (c[:, 0] < X1 + 3) & (d < HW + .5) & (c[:, 2] < .1)); I = f[keep].ravel()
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
for i, e in enumerate(by('inst')): P, R, S, T = decomp(e); scatter(f'inst{i}', P, R, S, T, protoset([e], f'ip{i}')[0])
# fallen leaves: a curled little mesh in place of the flat card
e = by('leaves')[0]; P, R, S, T = decomp(e); u = np.linspace(-.5, .5, 7); w = np.array([0, .16, .25, .27, .22, .12, 0]); z = .10 * np.cos(u * 5) - .05; LP = np.concatenate([np.stack([u, w, z + .10 * w * 2], 1), np.stack([u, 0 * u, z], 1), np.stack([u, -w, z + .07 * w * 2], 1)]); LI = []
for r in (0, 7):
    for k in range(6): LI += [r + k, r + 7 + k, r + 8 + k, r + k, r + 8 + k, r + 1 + k]
lf = mesh('leafp', LP, np.array(LI), m=MT['fallen'], link=False); protos.objects.link(lf); m = P[:, 0] > X0; P[:, 2] += .008; scatter('fallen', P[m], R[m], S[m], T[m] * .9, lf)
# ---- plants: the game's own, always at full detail, and many more besides
PLN = {k: protoset([e for e in by('plant') if e['plant'] == k], 'pl_' + k) for k in J['PL']}
def plant(k, Q, tag=''):
    Q = np.array(Q, np.float32); g = J['PL'][k]['s']; n = len(Q); P = np.stack([Q[:, 0], -Q[:, 2], Q[:, 1]], 1); R = np.stack([np.zeros(n), np.zeros(n), Q[:, 4]], 1); S = np.stack([Q[:, 3] * g, Q[:, 3] * g, Q[:, 3] * g * Q[:, 5]], 1)
    for i, o in enumerate(PLN[k]): scatter(f'{k}{tag}{i}', P, R, S, Q[:, 6:9], o)
for k, Q in J['SE'].items(): plant(k, Q)
def more(k, n, d0, d1, pw, sc_, sy, x0=X0 - 8, x1=X1 + 6, gate=None):
    x = rng.uniform(x0, x1, n); s = rng.choice([-1, 1], n); d = d0 + rng.random(n) ** pw * (d1 - d0); x_, y_ = off(x, d * s); ok = np.ones(n, bool)
    for hx, hz, hr in HOUSES: ok &= np.hypot(x_ - hx, y_ + hz) > hr
    ok &= ~((x_ < 66) & (s < 0)) & ~((x_ > 408) & (s > 0) & (d < 60))
    if gate is not None: ok &= vnoise(x_ * gate[0], y_ * gate[0], 77) > gate[1]
    x_, y_ = x_[ok], y_[ok]; z = ground_z(x_, y_); w = (z > -.55); src = np.array(J['SE'][k]); t = src[rng.integers(0, len(src), len(x_)), 6:9]; kk = ss(HW + .2, HW + 4.5, d[ok]); z = np.where(d[ok] < HW + 5, (1 - kk) * -.02 + kk * (np.maximum(z, -.9) + .05), z); m = len(x_); plant(k, np.stack([x_, z - .03, -y_, rng.uniform(*sc_, m), rng.uniform(0, 6.28, m), rng.uniform(*sy, m), t[:, 0], t[:, 1], t[:, 2]], 1)[w], 'x'); print(k, w.sum())
HOUSES = [(off(x, o)[0], -off(x, o)[1], r) for x, o, r in ((352, HW + 7.2, 6), (318, -(HW + 11), 6.2), (268, HW + 9.5, 5.6), (214, HW + 6.4, 6.4), (166, -(HW + 12), 5.8), (112, HW + 8.6, 6))]
more('grassTall', 52000, HW + 1.5, HW + 30, 1.5, (.5, 1.15), (.8, 1.3), gate=(.35, .28)); more('grassMid', 60000, HW + 1.0, HW + 26, 1.6, (.5, 1.1), (.8, 1.3), gate=(.35, .22)); more('bushA', 900, HW + 9, HW + 70, 1.2, (.8, 1.5), (.9, 1.2)); more('bushB', 900, HW + 9, HW + 70, 1.2, (.8, 1.5), (.9, 1.2)); more('tree', 420, HW + 30, HW + 190, 1., (1.8, 3.1), (1.4, 1.9), 60, 470); more('stonea', 2600, HW - .1, HW + 5, 1.4, (.03, .16), (.8, 1.), gate=None); more('stoneb', 2600, HW - .1, HW + 5, 1.4, (.03, .14), (.8, 1.))
# ---- sea and far hills
mesh('sea', [[-3000, -3000, -1.], [3000, -3000, -1.], [3000, 3000, -1.], [-3000, 3000, -1.]], np.array([0, 1, 2, 0, 2, 3]), m=MT['sea'])
a = np.linspace(2.1, 4.2, 420); r = np.linspace(0, 1, 24); A, Rr = np.meshgrid(a, r, indexing='ij'); hh = (30 + 95 * fbm(A * 5.1, A * 0 + 3.3, 5, 6)) * np.sin(Rr * np.pi) ** .8 * (.75 + .5 * fbm(A * 24, Rr * 6, 8, 5)); rad = 1350 + 700 * Rr; mesh('hills', np.stack([200 + np.cos(A) * rad, np.sin(A) * rad, hh - 6], -1).reshape(-1, 3), grid(*A.shape), m=MT['hill'])
# ---- the Marea, wheels apart, and its driver
def emp(name, par=None, loc=(0, 0, 0)): o = bpy.data.objects.new(name, None); sc.collection.objects.link(o); o.parent = par; o.location = loc; return o
car = emp('car'); body = emp('car_body', car)
for e in by('marea'): P, I, Nn, uv, co = load(e); o = mesh('c_' + e['mat'], P, I, Nn, uv, co, m=mat(e['mat'])); o.parent = body
wm = [mesh('wh_' + e['mat'], *(lambda q: (q[0], q[1], q[2], q[3], q[4]))(load(e)), m=mat(e['mat']), link=False) for e in by('wheel')]
for i, (x, y, z) in enumerate(J['WH']):
    st = emp(f'steer{i}', car, (x, -z, y)); sp = emp(f'spin{i}', st)
    for o in wm: q = bpy.data.objects.new(o.name + str(i), o.data); sc.collection.objects.link(q); q.parent = sp
dr = emp('driver', body, (.33, -.03, .43)); dr.scale = (.93,) * 3
for e in by('driver'): P, I, Nn, uv, co = load(e); o = mesh('d_' + e['mat'], P, I, Nn, uv, co, m=mat(e['mat'])); o.parent = dr
for k in range(5):
    r = emp(f'traffic{k}'); r.location = (0, 0, -60)
    for e in by(f'traffic{k}'): P, I, Nn, uv, co = load(e); o = mesh('t_' + e['mat'], P, I, Nn, uv, co, m=mat(e['mat'])); o.parent = r
# ---- lights
def light(name, kind, loc, energy, color, par=None, **k):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color; [setattr(d, a, v) for a, v in k.items()]; o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.parent = par; o.location = loc; return o
for i, (x, y, z, r, g, b, on) in enumerate(J['glows']): big = r > 40; light(f'lamp{i}', 'SPOT' if big else 'POINT', (x, -z, y - .02), 900 if big else 45, (1., .60, .26), **({'spot_size': 2.7, 'spot_blend': .8, 'shadow_soft_size': .12} if big else {'shadow_soft_size': .10}))
for s in (-1, 1): o = light(f'beam{s}', 'SPOT', (s * .55, -2.12, .655), 2400, (1., .86, .66), body, spot_size=1.05, spot_blend=.75, shadow_soft_size=.06); o.rotation_euler = (math.radians(86), 0, 0)
sunv = Vector((-1, .07, .095)).normalized(); s = light('sun', 'SUN', (0, 0, 50), 3.2, (1., .47, .13), angle=math.radians(.9)); s.rotation_euler = sunv.to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; t = w.node_tree; t.nodes.clear(); nw = lambda k: t.nodes.new('ShaderNode' + k); co, mp, im, bg, out = nw('TexCoord'), nw('Mapping'), nw('TexEnvironment'), nw('Background'), nw('OutputWorld'); im.image = bpy.data.images.load(f'{PH}/belfast_sunset_puresky.hdr'); mp.name = 'map'; mp.vector_type = 'POINT'; mp.inputs['Rotation'].default_value = (0, 0, math.radians(128.2))
sx, gm_, rz, mx, tint = nw('SeparateXYZ'), nw('Gamma'), nw('MapRange'), nw('Mix'), nw('Mix'); L_ = t.links.new; L_(co.outputs['Generated'], mp.inputs[0]); L_(mp.outputs[0], im.inputs[0]); L_(im.outputs[0], gm_.inputs[0]); gm_.inputs[1].default_value = 1.75; L_(co.outputs['Generated'], sx.inputs[0]); L_(sx.outputs[2], rz.inputs[0]); rz.interpolation_type = 'SMOOTHSTEP'; rz.inputs[1].default_value = .0; rz.inputs[2].default_value = .34
tint.data_type = mx.data_type = 'RGBA'; tint.blend_type = 'MIX'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.; L_(rz.outputs[0], tint.inputs[0]); tint.inputs[6].default_value = (.78, .40, .115, 1); tint.inputs[7].default_value = (.125, .165, .205, 1); L_(gm_.outputs[0], mx.inputs[6]); L_(tint.outputs[2], mx.inputs[7]);
def vm(op, a, b): q = nw('VectorMath'); q.operation = op; L_(a, q.inputs[0]); L_(b, q.inputs[1]) if hasattr(b, 'is_output') else setattr(q.inputs[1], 'default_value', b); return q.outputs[0]
def mm(op, a, b): q = nw('Math'); q.operation = op; L_(a, q.inputs[0]); L_(b, q.inputs[1]) if hasattr(b, 'is_output') else setattr(q.inputs[1], 'default_value', b); return q.outputs[0]
q = nw('SeparateXYZ'); L_(vm('MULTIPLY', mx.outputs[2], (1 / 2.3, 1 / 1.7, 1 / 1.3)), q.inputs[0]); over = mm('MAXIMUM', mm('MAXIMUM', q.outputs[0], q.outputs[1]), mm('MAXIMUM', q.outputs[2], 1.)); cc = nw('CombineXYZ'); [L_(over, i) for i in cc.inputs]; soft = vm('DIVIDE', mx.outputs[2], cc.outputs[0]); hot = nw('MapRange'); hot.interpolation_type = 'SMOOTHSTEP'; L_(over, hot.inputs[0]); hot.inputs[1].default_value = .9; hot.inputs[2].default_value = 2.6; wm_ = nw('Mix'); wm_.data_type = 'RGBA'; L_(hot.outputs[0], wm_.inputs[0]); wm_.inputs[6].default_value = (1, 1, 1, 1); wm_.inputs[7].default_value = (1., .74, .42, 1); L_(vm('MULTIPLY', soft, wm_.outputs[2]), bg.inputs[0])  # the sky never burns out: bright parts are scaled down whole and turn gold
bg.inputs[1].default_value = 1.; bg.name = 'bg'; L_(bg.outputs[0], out.inputs[0])
f = light('fill', 'AREA', (0, 0, -50), 0, (.80, .88, 1.), shape='RECTANGLE', size=5., size_y=2.5); f.visible_camera = f.visible_glossy = f.visible_volume_scatter = False
# ---- air: a slab of thin haze, denser near the ground
bpy.ops.mesh.primitive_cube_add(size=1, location=(180, 0, 19)); hz = bpy.context.object; hz.name = 'haze'; hz.scale = (900, 500, 44); n = N('haze'); pr = n.new('VolumePrincipled'); pos = n.new('NewGeometry').outputs['Position']; pr.inputs['Color'].default_value = (.92, .92, .95, 1); pr.inputs['Density'].default_value = .0028; pr.inputs['Anisotropy'].default_value = .62; n.t.links.new(pr.outputs[0], n.out.inputs['Volume']); hz.data.materials.append(n.m); hz.visible_shadow = True
# ---- rain: thin streaks in a repeating box, moved by the shot script
def rain(name, n, box, ln, r):
    p = rng.random((n, 3)) * box; d = np.array([-.10, .03, -1.]); d /= np.linalg.norm(d); V, I = [], []; l = rng.uniform(.6, 1.3, n)[:, None] * ln; a = p; b = p + d * l; ang = np.array([0, 2.094, 4.189]); ring = np.stack([np.cos(ang), np.sin(ang), 0 * ang], 1) * r; V = np.concatenate([a[:, None] + ring, b[:, None] + ring], 1).reshape(-1, 3); q = np.arange(n)[:, None] * 6; tri = np.array([0, 1, 4, 0, 4, 3, 1, 2, 5, 1, 5, 4, 2, 0, 3, 2, 3, 5]); return mesh(name, V, (q + tri).ravel(), m=MT['rain'])
n = N('rain'); MT['rain'] = n.done(n.new('MixShader', ins={0: .7, 1: n.new('BsdfTransparent').outputs[0], 2: n.pr(Base_Color=(.9, .9, .9), Roughness=.05, Transmission_Weight=.9, IOR=1.33)}).outputs[0]); rain('rain', 11000, np.array([30, 24, 14]), .13, .0021)
cam = bpy.data.cameras.new('cam'); co_ = bpy.data.objects.new('cam', cam); sc.collection.objects.link(co_); sc.camera = co_; cam.clip_end = 6000; cam.sensor_width = 36
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False); print('saved', len(bpy.data.objects))
