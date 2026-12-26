# The bay bridge shots of the trailer. Same machinery as shots.py, but heading east over the arched deck in the last hour of sun.
# blender -b bay.blend -P bayshots.py -- <scene.json> <out dir> <width> <samples> still|anim shot[:u[,u]] [shot...]
import os
SRC = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.py'), encoding='utf8').read()
def r(a, b): global SRC; assert SRC.count(a) == 1, (SRC.count(a), a); SRC = SRC.replace(a, b)
r("_h = np.load(os.path.dirname(JS) + '/road_h.npz'); HX, HO, HH = _h['x'], _h['o'], _h['h']; ", "")
r("x = sh.x - sh.v * (T - 1 / FPS)", "x = sh.x + sh.v * (T - 1 / FPS)"); r("x = s.x - s.v * u * s.d", "x = s.x + s.v * u * s.d"); r("ahead = lane(x - 4)[1]", "ahead = lane(x + 4)[1]"); r("def lane(x, side=-1, o=2.7)", "def lane(x, side=1, o=2.7)")
r("car.rotation_euler = (0, 0, y)", "car.rotation_euler = (-math.atan(slope(x)), 0, y)"); r("yy = lane(x0 + side * v * t, side); a.location = q_; a.rotation_euler = (0, 0, yy)", "yy = lane(x0 + side * v * t, side); a.location = q_; a.rotation_euler = (-math.atan(slope(x0 + side * v * t)) * side, 0, yy)")
r(", 0.)), math.atan2(side, -side * d)", ", deck(x))), math.atan2(side, -side * d)"); r("cb.slope = (1.03, 1., .84); cb.offset = (0, .0004, .0016)", "cb.slope = (1.02, 1., .965); cb.offset = (0, .0002, .0008)"); r("g.mix = -.82", "g.mix = -.90")
exec(SRC[:SRC.index("if __name__ == '__main__':")], globals())
RYs = np.array(J['RY']); _x = np.arange(len(RYs)) + J['rz0']; _k5 = np.ones(7) / 7; RYs = np.convolve(np.pad(RYs, 3, 'edge'), _k5, 'valid')
deck = lambda x: float(np.interp(x, _x, RYs)); slope = lambda x: (deck(x + 1) - deck(x - 1)) / 2
def height(px, py): return .021 + .0022 * np.sin(np.asarray(px) * 2.1 + np.asarray(py)) + .0016 * np.sin(np.asarray(px) * 5.3 - 2 * np.asarray(py)) + .0012 * np.sin(np.asarray(px) * .7)  # small unevenness above the smooth deck
def rel(p, yaw, f, r, u): s, c = math.sin(yaw), math.cos(yaw); k = slope(p.x); return Vector((p.x + s * f - c * r, p.y - c * f - s * r, p.z + u + k * f))
R = rel; V = Vector; W3 = lambda a, b, t: V(a).lerp(V(b), t)
at = lambda x, o, u: (lambda q: V((q[0].x, q[0].y, q[0].z + u)))(lane(x, 1, o))  # a fixed point over the deck: o metres right of the middle
SH = {
 'drone': S(2.6, 612, 19, lambda u, p, y: (W3((588, -128, 2.6), (640, -92, 17), ease(u)), W3((676, -30, 17), (706, -22, 15), ease(u)), 27, 11, V((690, -26, 10))), traffic=((1, -1, 800, 13), (2, -1, 872, 14)), ev=-.05),
 'deck': S(1.4, 645, 21, lambda u, p, y: (at(667, 5.5, .42 + .05 * u), R(p, y, .4, 0, .62) if p.x < 672 else R(p, y, .4, 0, .62), 34, 9, R(p, y, 1.2, .5, .6)), ev=.05),
 'chase': S(2.6, 634, 20, lambda u, p, y: (R(p, y, mix(-8.4, -7.0, ease(u)), mix(1.2, -.4, ease(u)), mix(1.5, 1.25, u)), R(p, y, 9, 0, mix(2.4, 1.5, u)), 25, 8, R(p, y, -2, 0, .8)), traffic=((3, -1, 790, 14),), ev=-.05),
 'top': S(2.6, 704, 20, lambda u, p, y: (R(p, y, mix(-3.5, 2.5, u), mix(1.5, -1.5, u), mix(30, 24, ease(u))), R(p, y, mix(.6, 3.2, u), 0, 0), 34, 11, p), ev=-.05),
 'sunset': S(2.6, 642, 19, lambda u, p, y: (W3((751, 44.5, 8.6), (741, 51, 6.6), ease(u)), W3((676, -30, 15), (682, -26, 14), ease(u)), 30, 11, V((690, -26, 10))), traffic=((1, -1, 790, 13),), ev=-.10),
 'rise': S(2.6, 652, 20, lambda u, p, y: (R(p, y, mix(6.2, 12.5, ease(u)), mix(1.7, -.8, ease(u)), mix(.8, 7.2, ease(u))), R(p, y, mix(0, -3, u), 0, mix(.6, 1.8, u)), mix(34, 28, u), 5.6, R(p, y, 1.2, 0, .6)), ev=.0),
 'side': S(2.6, 640, 21, lambda u, p, y: (R(p, y, mix(1.5, -.9, u), -4.5, mix(.62, .74, u)), R(p, y, mix(.35, -.15, u), 0, .74), 27, 5.6, R(p, y, .3, -.9, .6)), ev=.10),
 'wheel': S(1.4, 690, 22, lambda u, p, y: (R(p, y, mix(-3.4, -2.8, u), mix(2.2, 1.95, u), .34), R(p, y, 1.4, .5, .62), 26, 5.6, R(p, y, -1.2, .9, .4)), ev=.0),
 'tail': S(2.6, 700, 18, lambda u, p, y: (R(p, y, mix(-5.6, -4.7, u), mix(2.6, 1.5, ease(u)), mix(.62, .74, u)), R(p, y, -.6, mix(.2, -.1, u), .66), 42, 3.2, R(p, y, -2.1, .4, .7)), ev=.05),
 'front': S(2.6, 700, 19, lambda u, p, y: (R(p, y, mix(6.4, 5.2, u), mix(2.7, 1.7, u), .58), R(p, y, .2, -.1, .78), 32, 4, R(p, y, 1.9, .4, .6)), ev=.12),
}
for s in SH.values(): s.rain = 0; s.spray = 0; s.haze = 0
_prep, _setup, _hero = prepare, setup, hero
def prepare(name):
    n = _prep(name); q = bpy.data.materials['sea'].node_tree; o = q.nodes['time'].outputs[0]; q.animation_data_clear()
    for f in (0, n + 1): o.default_value = 20 + (f - 1) / FPS; o.keyframe_insert('default_value', frame=f)
    [setattr(k, 'interpolation', 'LINEAR') for c in q.animation_data.action.fcurves for k in c.keyframe_points]; cam.data.clip_start = .05; return n
def setup():
    _setup(); vl = sc.view_layers[0]; vl.use_pass_mist = True; m = sc.world.mist_settings; m.start = 20; m.depth = 8000; m.falloff = 'LINEAR'; t = sc.node_tree; rl = [x for x in t.nodes if x.type == 'R_LAYERS'][0]; g = [x for x in t.nodes if x.type == 'GLARE'][0]  # distance softens towards the sky's colour
    def mth(op, a, b=0.): q = t.nodes.new('CompositorNodeMath'); q.operation = op; [t.links.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v) for i, v in enumerate((a, b))]; return q.outputs[0]
    z = rl.outputs['Mist']; k = mth('MULTIPLY', mth('MULTIPLY', mth('SUBTRACT', 1., mth('EXPONENT', mth('MULTIPLY', z, -4.2))), mth('MAXIMUM', mth('SUBTRACT', 1., mth('DIVIDE', z, .55)), 0.)), .40); mx = t.nodes.new('CompositorNodeMixRGB'); t.links.new(k, mx.inputs[0]); t.links.new(rl.outputs[0], mx.inputs[1]); mx.inputs[2].default_value = (.78, .52, .44, 1); t.links.new(mx.outputs[0], g.inputs[0])
    cb = [x for x in t.nodes if x.type == 'COLORBALANCE'][0]; hs = t.nodes.new('CompositorNodeHueSat'); hs.inputs['Saturation'].default_value = 1.08; co = [x for x in t.nodes if x.type == 'COMPOSITE'][0]; t.links.new(cb.outputs[0], hs.inputs['Image']); t.links.new(hs.outputs[0], co.inputs[0]); sc.view_settings.look = 'AgX - High Contrast'
    sc.cycles.diffuse_bounces = 3; sc.cycles.transparent_max_bounces = 32
def hero(p):  # matte black with gold wheels, calipers and trim, and thin gold coachlines
    _hero(p); sc.render.motion_blur_shutter = .36; nt = ob['h_paint'].active_material.node_tree; b = nt.nodes['Principled BSDF']; m = b.inputs
    def mth(op, *a):
        q = nt.nodes.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate(a): nt.links.new(v, q.inputs[i]) if hasattr(v, 'links') else setattr(q.inputs[i], 'default_value', v)
        return q.outputs[0]
    tc = nt.nodes.new('ShaderNodeTexCoord'); P = nt.nodes.new('ShaderNodeSeparateXYZ'); N_ = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], P.inputs[0]); nt.links.new(tc.outputs['Normal'], N_.inputs[0]); ax = mth('ABSOLUTE', P.outputs[0]); z = P.outputs[2]
    line = lambda v, c, w: mth('LESS_THAN', mth('ABSOLUTE', mth('SUBTRACT', v, c)), w)
    up = mth('GREATER_THAN', N_.outputs[2], .62); sd = mth('GREATER_THAN', mth('ABSOLUTE', N_.outputs[0]), .70)
    k = mth('MAXIMUM', mth('MULTIPLY', mth('MAXIMUM', line(ax, .215, .022), line(ax, .256, .005)), up), mth('MULTIPLY', mth('MAXIMUM', line(z, .262, .0085), line(z, .285, .0028)), sd))
    def mix_(a, g, sock):
        q = nt.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA' if len(a) > 1 else 'FLOAT'; o = 6 if len(a) > 1 else 2; nt.links.new(k, q.inputs[0]); q.inputs[o].default_value = a if len(a) > 1 else a[0]; q.inputs[o + 1].default_value = g if len(a) > 1 else g[0]
        for l in list(m[sock].links): nt.links.remove(l)
        nt.links.new(q.outputs[2 if len(a) > 1 else 0], m[sock])
    mix_((.012, .012, .0135, 1), (.72, .48, .19, 1), 'Base Color'); mix_((.36,), (.24,), 'Roughness'); mix_((.45,), (1.,), 'Metallic'); m['Coat Weight'].default_value = .32; m['Coat Roughness'].default_value = .30
    bar = mth('MULTIPLY', mth('MULTIPLY', line(z, .760, .0065), mth('LESS_THAN', ax, .50)), mth('MULTIPLY', mth('GREATER_THAN', P.outputs[1], 1.9), mth('GREATER_THAN', N_.outputs[1], .45))); nt.links.new(mth('MULTIPLY', bar, 7.), m['Emission Strength']); m['Emission Color'].default_value = (1, .02, .012, 1)  # one thin blade of light joins the tail lamps
    for s_ in (-1, 1): ob[f'beam{s_}'].data.energy = 25
    cp_ = bpy.data.materials.get('car_paint_0')
    if cp_:
        q = [x for x in cp_.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'][0].inputs['Base Color']; [cp_.node_tree.links.remove(l) for l in list(q.links)]; q.default_value = (.055, .30, .32, 1)  # the oncoming car: teal, so the hero is the only black one
    g = bpy.data.materials.new('gold'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF'].inputs; q['Base Color'].default_value = (.60, .41, .175, 1); q['Metallic'].default_value = 1; q['Roughness'].default_value = .30
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.name.startswith(('h_w_rim', 'h_w_cap', 'h_w_caliper', 'h_chrome')): o.data.materials.clear(); o.data.materials.append(g)
exec(SRC[SRC.index("if __name__ == '__main__':"):], globals())
