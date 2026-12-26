# The cars of Coral, all invented: python cars.py <out dir> <name> [cell size in mm]
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
class C: 
    def __init__(s, **k): s.__dict__.update(tum=.42, cur=.25, crown=.05, cp=2.2, crest=lambda x, z: 0, side=lambda y, z: 0, kf=.12, kb=.10, kc=.05, kr=.11, wf=.16, wr=.12, rc=.05, lip=.010, ze=(-2.0, 1.15), pp=2.6, tl=.07, th=.05); s.__dict__.update(k)
def surf(c):
    def cabw(y, z): return c.gb(z) - np.maximum(y - c.yb, 0) * c.tum - np.maximum(y - c.yb, 0) ** 2 * c.cur
    def f(x, y, z):
        x = np.abs(x); w = c.w(z); tp = c.top(z); y0 = c.low(z); ym = c.ym; lo = np.maximum(ym - y, 0) / (ym - .14); hi = np.maximum(y - ym, 0) / np.maximum(tp - ym, .12); W = w - c.tl * lo ** 2 - c.th * hi ** 2 + c.side(y, z)
        for zc, r, ra, b in c.wh: d = np.hypot(z - zc, y - r); W = W + b * np.exp(-(d / (ra * 1.42)) ** 4) + c.lip * np.exp(-((d - ra) / .022) ** 2)
        u = x / w; B = smax(x - W, y - (tp - c.crown * u ** c.cp + c.crest(x, z)), c.ks(z)); B = smax(B, z - (c.zf - c.pf * u ** c.pp - c.rf(y)), c.kf); B = smax(B, -z - (c.zr - c.pr * u ** c.pp - c.rr(y)), c.kb); B = smax(B, y0 - y, .05)
        q = c.roof(z + x * x * np.where(z > c.zm, c.wf, -c.wr) * ss(0, .5, np.abs(z - c.zm))) - c.rc * x * x - 2.5 * (np.maximum(z - c.ze[1], 0) + np.maximum(c.ze[0] - z, 0)); G = smax(x - cabw(y, z), y - q, c.kr); G = smax(G, -z - (c.zr - c.pr * np.minimum(u, 1) ** c.pp - c.rr(y)), c.kb); G = smax(G, y0 + .10 - y, .05); return smin(B, G, c.kc)
    c.cabw = cabw; return f
R2 = lambda x, y, a: (x * np.cos(a) - y * np.sin(a), x * np.sin(a) + y * np.cos(a))
right = lambda c, n: n[:, 0] > .3
def shell(c, h):
    f = surf(c); b = Body(f, (-h * .5, .10, -c.zr - .03), (max(c.w(z) for z in np.linspace(-c.zr, c.zf, 60)) + .09, c.H + .04, c.zf + .03), h); return b
def common(b, c):  # wheel openings, side glass, doors, windscreen, rear glass
    P = {}; wh = lambda q: (lambda x, y, z: np.hypot(z - q[0], y - q[1]) - q[2])
    for q in c.wh: b.cut(wh(q), right, 'arch'); b.sink('arch', (-.07, 0, 0), 'trim', 'hole'); b.drop('hole')
    ws = curve(c.screen + [(-x, y, r) for x, y, r in c.screen[::-1]]); wfn = lambda x, y, z: sd(ws, x, y); t = lambda p, n: (n[:, 2] > .02) & (p[:, 1] > c.screen[0][1] - .06) & (p[:, 2] > c.zm); b.cut(wfn, t, 'frit'); b.cut(lambda x, y, z: wfn(x, y, z) + .028, t, 'screen', ('frit',)); b.inset('frit', .003, .006, wfn); b.inset('screen', .003, .001, lambda x, y, z: wfn(x, y, z) - 1)
    rw = curve(c.back + [(-x, y, r) for x, y, r in c.back[::-1]]); rfn = lambda x, y, z: sd(rw, x, y); t = lambda p, n: (n[:, 2] < -.02) & (p[:, 1] > c.back[0][1] - .05) & (p[:, 2] < c.zm); b.cut(rfn, t, 'frit'); b.cut(lambda x, y, z: rfn(x, y, z) + .024, t, 'screen', ('frit',))
    dlo = [curve(p, .03) for p in c.dlo]; gl = lambda x, y, z: np.minimum.reduce([sd(p, z, y) for p in dlo])
    big = curve(c.dloAll, .035); fr = lambda x, y, z: sd(big, z, y); b.cut(fr, lambda p, n: (p[:, 0] > .3) & (p[:, 1] > c.yb - .12), 'frame'); b.cut(gl, lambda p, n: (p[:, 0] > .3) & (p[:, 1] > c.yb - .12), 'glass', ('frame',)); b.inset('glass', .004, .004, gl)
    for d in c.doors: p = curve(d); b.groove(lambda x, y, z, p=p: sd(p, z, y), right, only=('paint', 'frame'))
    return P
def mirrorPod(c, x, y, z, s=1.):
    f = lambda X, Y, Z: smax((np.abs((X) / .118) ** 3.2 + np.abs((Y + .10 * X) / (.052 + .12 * np.clip(.05 - X, 0, .12) * .3)) ** 3.2 + np.abs((Z - .02) / .10) ** 2.4) ** .4 - 1, (-.045 - Z + .18 * X) * 9, .25) * .07; V, F = net(f, (-.14, -.09, -.08), (.14, .09, .15), .007); g = grad(f, V); t = (-V[:, 2] + .18 * V[:, 0] > .043); m = t[F].all(1); a, d = [soft(*_sub(V, F[k]), 35) for k in (~m, m)]
    return [('paint', move(a, (x, y, z), s=s)), ('mirror', move(d, (x, y, z), s=s)), ('trim', tube([(x - .085 * s, y - .025, z + .03), (x - .15 * s, y - .075, z + .055), (x - .20 * s, y - .10, z + .07)], [.026, .020, .026], 12, sq=.55))]
def _sub(V, F): u, i = np.unique(F, return_inverse=True); return V[u], i.reshape(-1, 3)
def wheel(r, w, n=10, rr=.74, twin=True, dish=.03, hw=(.016, .011)):  # outward is +x
    R = r * rr; H = w / 2; face = lambda q: H - .012 - dish * (1 - np.clip(q / R, 0, 1)) ** 1.3 + .006 * gs(q - .05, .04)
    def f(x, y, z):
        q = np.hypot(y, z); t = np.arctan2(z, y); s = 2 * np.pi / n; a = (t + s / 2) % s - s / 2; py = np.abs(q * np.sin(a)); wd = hw[0] + (hw[1] - hw[0]) * q / R; e = ss(R * .40, R * 1.0, q) * R * np.sin(s * .27) if twin else 0; sp = smax(np.abs(py - e) - wd, x - face(q) - .004 + np.abs(py - e) * .22, .008); sp = smax(sp, face(q) - .042 - x, .006); sp = smax(sp, q - R * .985, .004)
        hub = smax(q - .066 - .012 * np.cos(5 * t) * 0, x - face(0) + .002, .012); hub = smax(hub, face(0) - .06 - x, .01); G = smin(sp, hub, .022); lug = np.min([np.hypot(y - .047 * np.cos(k), z - .047 * np.sin(k)) for k in np.arange(5) * 2 * np.pi / 5 + .3], axis=0) - .0085; G = smax(G, -smax(lug, face(0) - .02 - x, .002), .003)
        ring = smax(np.abs(q - R * .985) - .011, np.abs(x - (H - .016)) - .015, .008); return smin(G, ring, .012)
    V, F = net(f, (H - .10, -R - .02, -R - .02), (H + .012, R + .02, R + .02), .0042); g = grad(f, V); rim = soft(V, F, 45); barrel = lathe([(R * .97, H - .02), (R * .90, H - .055), (R * .88, -H + .03), (R * .97, -H + .004), (R * 1.0, -H + .004)], 72)
    s = w * .53; prof = [(R * .97, H * .80), (R * 1.0, H * .93), (R * 1.035, s * .985), (lerp(R, r, .28), s * 1.015), (lerp(R, r, .5), s * 1.02), (lerp(R, r, .72), s * .985), (r * .965, s * .93), (r * .985, s * .86), (r * .996, s * .74)]
    for g0 in (.42, .14): prof += [(r, s * g0 + .008), (r - .008, s * g0 + .0055), (r - .008, s * g0 - .0055), (r, s * g0 - .008)]
    prof = prof + [(a, -b) for a, b in prof[::-1]]; cap = lathe([(0.0005, H - dish - .006), (.030, H - dish - .007), (.034, H - dish - .011), (.034, H - dish - .03)], 40)
    disc = lathe([(.06, .035), (R * .80, .035), (R * .80, .010), (.06, .010)], 64); hat = lathe([(.0005, .055), (.068, .055), (.072, .03)], 40)
    def cal(x, y, z): q = np.hypot(y, z); a = np.arctan2(z, y); return smax(smax(np.abs(q - R * .74) - .042, (np.abs(a + 1.35) - .42) * q, .02), np.abs(x - .025) - .042, .015)
    V, F = net(cal, (-.03, -R, -R), (.08, R, R), .008); return {'rim': join([rim]), 'barrel': barrel, 'tyre': lathe(prof, 96), 'cap': cap, 'disc': join([disc, hat]), 'caliper': soft(V, F, 40)}
lerp = lambda a, b, t: a + (b - a) * t
def seat(x, z, y=.30, s=1.):
    f = lambda X, Y, Z: smin(smin(smax(smax(np.abs(X) - .235, np.abs(Y - .10 - .03 * (np.abs(X) / .2) ** 3) - .075, .07), np.abs(Z) - .25, .08), smax(smax(np.abs(X) - .235 + .05 * np.maximum(Y - .3, 0), np.abs(Z + .27 + (Y - .1) * .28 - .05 * (np.abs(X) / .2) ** 3) - .06, .07), np.abs(Y - .42) - .33, .08), .05), smax(smax(np.abs(X) - .125, np.abs(Z + .47) - .045, .05), np.abs(Y - .84) - .085, .06), .015); V, F = net(f, (-.27, -.03, -.62), (.27, .97, .29), .014); return move(soft(V, F, 50), (x, y, z), s=s)
def cabin(c, sx=.36, sz=-.18, sy=.24, rear=None):  # seats, dash, wheel, floor
    o = [('seat', seat(x, sz, sy)) for x in (sx, -sx)] + ([('seat', seat(x, rear, sy + .02)) for x in (.4, 0, -.4)] if rear is not None else [])
    o += [('dark', mirror(liner(q[0], q[1], q[2], .50, c.w(q[0]) - .03, surf(c)))) for q in c.wh] + [('dark', box((0, .20, 0), (1.0, .05, c.zf + c.zr - .3), .02))]
    dz = c.dash; o += [('dark', box((0, sy + .42, dz), (1.28, .20, .42), .07)), ('dark', box((0, sy + .20, dz - .30), (.24, .30, .9), .05)), ('dark', box((0, sy - .02, -.2), (1.4, .06, 2.4), .02)), ('dark', box((sx, sy + .56, dz - .10), (.34, .07, .16), .03))]
    a = np.linspace(0, 2 * np.pi, 41)[:-1]; W = rx(-1.18); ring = tube(np.stack([np.cos(a) * .178, np.sin(a) * .178 * 0, np.sin(a) * .178], 1), .0155, 10, True); m = A([sx, sy + .52, dz - .34]); o += [('dark', move(ring, m, rx(-1.15 + np.pi / 2 - .15) @ np.eye(3)))]
    return o
def save(out, name, body, wheels, parts, c):
    d = {}
    for n, p in parts.items():
        for k, v in zip('vnf', p): d[f'{n}.{k}'] = v.astype(np.float32) if k != 'f' else v.astype(np.int32)
    for n, p in wheels.items():
        for k, v in zip('vnf', p): d[f'w_{n}.{k}'] = v.astype(np.float32) if k != 'f' else v.astype(np.int32)
    d['wheels'] = A([[q[0], q[1], c.wx[i], i == 0] for i, q in enumerate(c.wh)], np.float32); np.savez(f'{out}/{name}.npz', **d); pack(out, name, d); print(name, 'parts', {n: len(p[2]) for n, p in parts.items()}, 'wheel', {n: len(p[2]) for n, p in wheels.items()})
GROUP = dict(paint='P', trim='D', gap='D', mesh='D', dark='D', seat='D', bucket='D', frame='K', frit='K', glass='G', screen='G', clear='G', lit='H', drl='H', tail='T', tailE='E', amber='D', chrome='M', chrome2='M', mirror='M', white='M', plate='L', w_rim='w', w_barrel='w', w_disc='w', w_cap='w', w_tyre='y', w_caliper='c')
TINT = dict(trim=26, gap=4, mesh=9, dark=24, seat=44, bucket=150, chrome=200, chrome2=150, mirror=235, white=205, w_rim=92, w_barrel=60, w_disc=150, w_cap=40, w_tyre=30)
def pack(out, name, d):  # one raw file for the game's converter, parts gathered by material
    import json
    g = {}; 
    for k in d:
        if k.endswith('.v'): g.setdefault(GROUP.get(k[:-2], 'D'), []).append(k[:-2])
    H, B, o = {'wheels': d['wheels'].tolist(), 'parts': {}}, [], 0
    for k, ns in g.items():
        v, n, f = join([(d[q + '.v'], d[q + '.n'], d[q + '.f']) for q in ns]); c = np.concatenate([np.full(len(d[q + '.v']), TINT.get(q, 255), np.float32) for q in ns]); H['parts'][k] = [o, len(v), len(f)]; b = v.astype('<f4').tobytes() + n.astype('<f4').tobytes() + c.astype('<f4').tobytes() + f.astype('<u4').tobytes(); B.append(b); o += len(b)
    open(f'{out}/{name}.raw', 'wb').write(b''.join(B)); json.dump(H, open(f'{out}/{name}.json', 'w'))
def finish(b, extra, drop=()):  # mirror the half body and gather the loose pieces by material
    P = {}; 
    for n, p in b.parts().items():
        if n not in drop: P.setdefault(n, []).append(mirror(p))
    for n, p in extra: P.setdefault(n, []).append(p)
    return {n: join(q) for n, q in P.items()}
both = lambda n, p: [(n, mirror(p))]
import models
if __name__ == '__main__':
    out, name = sys.argv[1:3]; h = float(sys.argv[3]) / 1000 if len(sys.argv) > 3 else .014; getattr(models, name)(out, name, h)
