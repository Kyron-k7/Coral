# A small body shop: a car is a smooth implicit surface, meshed finely, then cut along exact curves into panels, glass, lights and gaps.
# Metres, x to the car's left, y up, z forward. Everything is built for x >= 0 and mirrored.
import numpy as np
A = np.array
def K(*p):  # smooth curve through (position, value) points without overshoot, flat outside them
    p = A(sorted(p), float); x, y = p[:, 0], p[:, 1]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    if len(x) > 2: w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]; ok = d[:-1] * d[1:] > 0; m[1:-1][ok] = ((w1 + w2)[ok]) / (w1[ok] / d[:-1][ok] + w2[ok] / d[1:][ok])
    m[0], m[-1] = d[0], d[-1]
    def f(v): v = np.clip(v, x[0], x[-1]); i = np.clip(np.searchsorted(x, v, 'right') - 1, 0, len(h) - 1); t = (v - x[i]) / h[i]; t2, t3 = t * t, t * t * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1]
    return f
def smax(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.maximum(a, b) + h ** 3 * k / 6
smin = lambda a, b, k: -smax(-a, -b, k)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
gs = lambda x, s: np.exp(-(x / s) ** 2)
def curve(pts, r=0., n=10):  # closed polygon with rounded corners; r may be one number or one per corner
    P = A([p[:2] for p in pts], float); R = [p[2] if len(p) > 2 else r for p in pts]; out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; u, v = a - b, c - b; lu, lv = np.hypot(*u), np.hypot(*v); d = min(R[i], lu * .49, lv * .49)
        if d < 1e-4: out.append(b); continue
        p, q = b + u / lu * d, b + v / lv * d
        for t in np.linspace(0, 1, n): out.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q)
    return A(out)
def sd(poly, x, y):  # signed distance to a closed polygon, negative inside
    x = np.asarray(x, float); y = np.asarray(y, float); best = np.full(x.shape, 1e9); ins = np.zeros(x.shape, bool); n = len(poly)
    for i in range(n):
        ax, ay = poly[i - 1]; bx, by = poly[i]; dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
        if L < 1e-14: continue
        t = np.clip(((x - ax) * dx + (y - ay) * dy) / L, 0, 1); best = np.minimum(best, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2)
        c = (ay > y) != (by > y); 
        if by != ay: ins ^= c & (x < dx * (y - ay) / (by - ay) + ax)
    return np.where(ins, -1, 1) * np.sqrt(best)
def line(pts, x, y):  # distance to an open polyline
    best = np.full(np.shape(x), 1e9)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]): dx, dy = bx - ax, by - ay; t = np.clip(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1); best = np.minimum(best, (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2)
    return np.sqrt(best)

def net(f, lo, hi, h):  # surface nets, then every vertex is walked onto the true surface
    ax = [np.arange(l, u + h * .5, h) for l, u in zip(lo, hi)]; X, Y, Z = np.meshgrid(*ax, indexing='ij'); D = np.empty(X.shape, np.float32)
    q = 4; Cc = np.empty(X[::q, ::q, ::q].shape, np.float32)  # a coarse pass finds where the surface is; only there is it worked out finely
    for i in range(0, Cc.shape[2], 16): Cc[:, :, i:i + 16] = f(X[::q, ::q, ::q][:, :, i:i + 16], Y[::q, ::q, ::q][:, :, i:i + 16], Z[::q, ::q, ::q][:, :, i:i + 16])
    near = np.abs(Cc) < h * q * 4.5; g = near.copy()
    for a_ in range(3):
        for r_ in (-1, 1): g |= np.roll(near, r_, a_)
    up = lambda m: m.repeat(q, 0).repeat(q, 1).repeat(q, 2)[:X.shape[0], :X.shape[1], :X.shape[2]]; D[:] = up(Cc); M = up(g); D[M] = f(X[M], Y[M], Z[M])
    s = D < 0; nx, ny, nz = s.shape; c = sum(s[a:nx - 1 + a, b:ny - 1 + b, d:nz - 1 + d].astype(np.int8) for a in (0, 1) for b in (0, 1) for d in (0, 1)); act = (c > 0) & (c < 8); idx = np.full(act.shape, -1, np.int64); I, J, L = np.nonzero(act); idx[I, J, L] = np.arange(len(I))
    P = np.zeros((len(I), 3)); W = np.zeros(len(I)); co = A([[a, b, d] for a in (0, 1) for b in (0, 1) for d in (0, 1)])
    for a in range(8):
        for b in range(a + 1, 8):
            if abs(co[a] - co[b]).sum() != 1: continue
            va = D[I + co[a][0], J + co[a][1], L + co[a][2]]; vb = D[I + co[b][0], J + co[b][1], L + co[b][2]]; m = (va < 0) != (vb < 0); t = np.where(m, va / np.where(m, va - vb, 1), 0)[:, None]; P += np.where(m[:, None], co[a] + (co[b] - co[a]) * t, 0); W += m
    V = (P / W[:, None] + np.stack([I, J, L], 1)) * h + A(lo); F = []
    for axis in range(3):
        o = [q for q in range(3) if q != axis]; sl0 = [slice(1, n - 1) for n in (nx, ny, nz)]; sl0[axis] = slice(0, s.shape[axis] - 1); sl1 = list(sl0); sl1[axis] = slice(1, s.shape[axis]); a, b = s[tuple(sl0)], s[tuple(sl1)]; e = np.argwhere(a != b)
        if not len(e): continue
        e[:, o[0]] += 1; e[:, o[1]] += 1; fl = s[e[:, 0], e[:, 1], e[:, 2]]; q = []
        for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)): p = e.copy(); p[:, o[0]] -= u; p[:, o[1]] -= v; q.append(idx[p[:, 0], p[:, 1], p[:, 2]])
        q = np.stack(q, 1); fl = fl ^ (axis == 1); q = np.where(fl[:, None], q, q[:, ::-1]); F += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    F = np.concatenate(F); V = project(f, V, 4); return V, F
def grad(f, V, e=4e-4):
    x, y, z = V.T; return np.stack([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], 1) / (2 * e)
def project(f, V, n=2):
    V = V.copy()
    for _ in range(n): g = grad(f, V); d = f(*V.T); V -= g * np.clip(d / np.maximum((g * g).sum(1), .05), -.01, .01)[:, None]
    return V
def split(V, F, L, val, where=None, f=None, snap=2e-4):  # cut the triangles along val = 0; returns the mesh and which faces lie inside
    val = val.copy(); val[np.abs(val) < snap] = 0; ok = np.ones(len(F), bool) if where is None else where; s = np.sign(val)[F]; m = ok & (s.min(1) < 0) & (s.max(1) > 0); keep, kl = F[~m], L[~m]; T, tl = F[m], L[m]
    ed = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); c = val[ed[:, 0]] * val[ed[:, 1]] < 0; e = np.sort(ed[c], 1); ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); a, b = val[ue[:, 0]], val[ue[:, 1]]; t = (a / (a - b))[:, None]; NV = V[ue[:, 0]] * (1 - t) + V[ue[:, 1]] * t
    if f is not None and len(NV): NV = project(f, NV, 1)
    ei = np.full(len(ed), -1); ei[c] = inv + len(V); ei = ei.reshape(3, -1).T; V = np.concatenate([V, NV]); val = np.concatenate([val, np.zeros(len(NV))]); out, ol = [keep], [kl]; n = (ei >= 0).sum(1)
    for r in range(3):
        g = np.roll(T, -r, 1); h = np.roll(ei, -r, 1); q = (n == 1) & (h[:, 1] >= 0); out += [np.stack([g[q, 0], g[q, 1], h[q, 1]], 1), np.stack([g[q, 0], h[q, 1], g[q, 2]], 1)]; ol += [tl[q]] * 2
        q = (n == 2) & (h[:, 1] < 0); out += [np.stack([g[q, 0], h[q, 0], h[q, 2]], 1), np.stack([h[q, 0], g[q, 1], g[q, 2]], 1), np.stack([h[q, 0], g[q, 2], h[q, 2]], 1)]; ol += [tl[q]] * 3
    F = np.concatenate(out); return V, F, np.concatenate(ol), val
class Body:
    def __init__(s, f, lo, hi, h): s.f = f; s.V, s.F = net(f, lo, hi, h); s.V[np.abs(s.V[:, 0]) < h * .3, 0] = 0; s.L = np.zeros(len(s.F), int); s.names = ['paint']; s.N = None; s.push = {}
    def lab(s, n):
        if n not in s.names: s.names.append(n)
        return s.names.index(n)
    def nrm(s): g = grad(s.f, s.V); return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    def faces(s, test):  # which faces satisfy a test on their centre and normal
        c = s.V[s.F].mean(1); g = grad(s.f, c); g /= np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]; return test(c, g)
    def cut(s, fn, test, name=None, only=('paint',)):  # relabel the part of the surface where fn < 0
        ok = s.faces(test) & np.isin(s.L, [s.names.index(o) for o in only if o in s.names]); s.V, s.F, s.L, v = split(s.V, s.F, s.L, fn(*s.V.T), ok, s.f)
        if name is not None: ok = s.faces(test) & np.isin(s.L, [s.names.index(o) for o in only if o in s.names]); c = (v[s.F].max(1) <= 0) & (fn(*s.V[s.F].mean(1).T) < 0); s.L[ok & c] = s.lab(name)
        return v
    def groove(s, fn, test, w=.0022, deep=.007, only=('paint',), name='gap'):  # a panel gap: a dark V along fn = 0
        s.cut(fn, test, None, only); s.cut(lambda x, y, z: np.abs(fn(x, y, z)) - w, test, name, only); m = np.unique(s.F[s.L == s.lab(name)]); v = fn(*s.V[m].T); m = m[np.abs(v) < w * .4]; s.V[m] -= s.nrmAt(m) * deep
    def nrmAt(s, m): g = grad(s.f, s.V[m]); return g / np.maximum(np.linalg.norm(g, axis=1), 1e-9)[:, None]
    def inset(s, name, d, edge, fn):  # sink a region: its rim falls by d over `edge` metres
        F = s.F[s.L == s.lab(name)]; m = np.unique(F); s.V[m] -= s.nrmAt(m) * (d * ss(0, edge, -fn(*s.V[m].T)))[:, None]
    def rim(s, name):  # directed border edges of a region
        F = s.F[s.L == s.lab(name)]; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); k = e[:, 0] * len(s.V) + e[:, 1]; r = e[:, 1] * len(s.V) + e[:, 0]; return e[~np.isin(k, r)]
    def drop(s, name): k = s.L != s.lab(name); s.F, s.L = s.F[k], s.L[k]
    def sink(s, name, d, wall, floor=None, taper=0.):  # turn a region into a pocket with straight walls: d is a vector
        i = s.lab(name); fm = s.L == i; e = s.rim(name); m = np.unique(s.F[fm]); mp = np.full(len(s.V), -1); mp[m] = np.arange(len(m)) + len(s.V); c = s.V[m].mean(0); q = s.V[m] + A(d); q = q + (c + A(d) - q) * taper; s.V = np.concatenate([s.V, q]); s.F[fm] = mp[s.F[fm]]; w = np.concatenate([np.stack([e[:, 0], e[:, 1], mp[e[:, 1]]], 1), np.stack([e[:, 0], mp[e[:, 1]], mp[e[:, 0]]], 1)]); w = w[:, ::-1] if False else w; s.F = np.concatenate([s.F, w]); s.L = np.concatenate([s.L, np.full(len(w), s.lab(wall))])
        if floor: s.L[s.L == i] = s.lab(floor)
    def copy(s, name): F = s.F[s.L == s.lab(name)]; u, i = np.unique(F, return_inverse=True); return s.V[u].copy(), i.reshape(-1, 3), s.nrmAt(u)
    def parts(s, crease=38):  # split by label, with smooth normals inside a panel and hard edges between
        out = {}
        for i, n in enumerate(s.names):
            F = s.F[s.L == i]
            if not len(F): continue
            u, j = np.unique(F, return_inverse=True); out[n] = soft(s.V[u], j.reshape(-1, 3), crease)
        return out
def soft(V, F, crease=38):  # normals: smooth unless the surface folds by more than `crease` degrees
    a = V[F]; fn = np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]); ar = np.linalg.norm(fn, axis=1); k = ar > 1e-12; F, a, fn, ar = F[k], a[k], fn[k], ar[k]; un = fn / ar[:, None]; ang = np.stack([np.arccos(np.clip(((a[:, (i + 1) % 3] - a[:, i]) * (a[:, (i + 2) % 3] - a[:, i])).sum(1) / np.maximum(np.linalg.norm(a[:, (i + 1) % 3] - a[:, i], axis=1) * np.linalg.norm(a[:, (i + 2) % 3] - a[:, i], axis=1), 1e-12), -1, 1)) for i in range(3)], 1)
    c = F.ravel(); fi = np.repeat(np.arange(len(F)), 3); w = ang.ravel(); o = np.argsort(c, kind='stable'); st = np.searchsorted(c[o], np.arange(len(V) + 1)); N = np.zeros((len(c), 3)); cs = np.cos(np.radians(crease)); cnt = np.diff(st); mx = cnt.max() if len(cnt) else 0
    P = np.full((len(V), mx), -1); r = np.arange(len(o)) - st[c[o]]; P[c[o], r] = o; S = P[c]
    for j in range(mx): t = S[:, j]; g = t >= 0; d = (un[fi] * un[fi[t]]).sum(1); g &= d > cs; N[g] += (un[fi[t]] * w[t][:, None])[g]
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; key = np.concatenate([c[:, None], np.round(N * 200).astype(int)], 1); _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return V[c[ix]], N[ix], inv.ravel().reshape(-1, 3)
def mirror(p): V, N, F = p; return np.concatenate([V, V * [-1, 1, 1]]), np.concatenate([N, N * [-1, 1, 1]]), np.concatenate([F, F[:, ::-1] + len(V)])
def join(ps):
    V, N, F, o = [], [], [], 0
    for v, n, f in ps: V.append(v); N.append(n); F.append(f + o); o += len(v)
    return np.concatenate(V), np.concatenate(N), np.concatenate(F)
def box(c, s, r=.01, rot=None):  # rounded box
    f = lambda x, y, z: np.sqrt(sum(np.maximum(np.abs(q) - (h / 2 - r), 0) ** 2 for q, h in zip((x, y, z), s))) + np.minimum(np.maximum.reduce([np.abs(q) - (h / 2 - r) for q, h in zip((x, y, z), s)]), 0) - r
    n = 4; u = np.linspace(0, 1, n); V, F = [], []
    t = lambda h: np.concatenate([-h / 2 + r - r * np.cos(u * np.pi / 2), h / 2 - r + r * np.sin(u * np.pi / 2)])
    for a in range(3):
        b, d = (a + 1) % 3, (a + 2) % 3
        for sg in (-1, 1):
            U, W = np.meshgrid(t(s[b]), t(s[d]), indexing='ij'); q = np.zeros(U.shape + (3,)); q[..., a] = sg * s[a] / 2; q[..., b] = U; q[..., d] = W; core = np.clip(q, -A(s) / 2 + r, A(s) / 2 - r); v = q - core; q = core + v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9) * r; m = U.shape[0]; i = np.arange(m * m).reshape(m, m); fq = np.concatenate([np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:]], -1).reshape(-1, 3), np.stack([i[:-1, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 3)]); F.append((fq if sg > 0 else fq[:, ::-1]) + sum(len(z) for z in V)); V.append(q.reshape(-1, 3))
    V = np.concatenate(V); F = np.concatenate(F)
    if rot is not None: V = V @ A(rot).T
    return soft(weld(V, F)[0] + A(c), weld(V, F)[1], 50)
def weld(V, F, e=1e-5): k = np.round(V / e).astype(np.int64); _, i, j = np.unique(k, axis=0, return_index=True, return_inverse=True); return V[i], j.ravel()[F]
def rx(a): c, s = np.cos(a), np.sin(a); return A([[1, 0, 0], [0, c, -s], [0, s, c]])
def ry(a): c, s = np.cos(a), np.sin(a); return A([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return A([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def move(p, t=(0, 0, 0), R=None, s=1): V, N, F = p; V = V * s; R = np.eye(3) if R is None else R; return V @ R.T + A(t), N @ R.T, F
def tube(path, r, n=12, closed=False, sq=1.):  # round bar along a path
    P = A(path, float); T = np.gradient(P, axis=0) if not closed else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1)[:, None]; u = A([0, 1., 0]) if abs(T[0][1]) < .9 else A([1., 0, 0]); V, m = [], len(P); R = np.broadcast_to(r, (m,))
    for i in range(m): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); w = np.cross(T[i], u); a = np.arange(n) / n * 2 * np.pi; V.append(P[i] + (np.cos(a)[:, None] * u * sq + np.sin(a)[:, None] * w) * R[i])
    V = np.concatenate(V); i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); a, b = (i, j); a1, b1 = (np.roll(i, -1, 0), np.roll(j, -1, 0)); e = m if closed else m - 1; F = np.concatenate([np.stack([a[:e], b[:e], b1[:e]], -1).reshape(-1, 3), np.stack([a[:e], b1[:e], a1[:e]], -1).reshape(-1, 3)])[:, ::-1]
    if not closed: c0, c1 = len(V), len(V) + 1; V = np.concatenate([V, P[:1], P[-1:]]); F = np.concatenate([F, np.stack([np.full(n, c0), i[0], j[0]], 1), np.stack([np.full(n, c1), j[-1], i[-1]], 1)])
    return soft(V, F, 50)
def lathe(prof, n=64, axis=0):  # (radius, along) points turned about x
    P = A(prof, float); a = np.arange(n) / n * 2 * np.pi; m = len(P); V = np.stack([np.repeat(P[:, 1], n), np.outer(P[:, 0], np.cos(a)).ravel(), np.outer(P[:, 0], np.sin(a)).ravel()], 1); i = np.arange(m * n).reshape(m, n); j = np.roll(i, -1, 1); F = np.concatenate([np.stack([i[:-1], j[:-1], j[1:]], -1).reshape(-1, 3), np.stack([i[:-1], j[1:], i[1:]], -1).reshape(-1, 3)]); return soft(V, F, 40)
def liner(z, y, ra, x0, x1, f=None):  # the dark wheel housing
    a = np.linspace(-.42, np.pi + .42, 40); p = np.stack([np.full(40, x0), y + np.sin(a) * (ra + .012), z + np.cos(a) * (ra + .012)], 1); q = p.copy(); q[:, 0] = x1
    if f is not None:  # never through the skin: pull the rim in, then down, until it is inside the body
        ev = lambda P: np.array([float(np.ravel(f(np.array([u[0]]), np.array([u[1]]), np.array([u[2]])))[0]) for u in P])
        for _ in range(60):
            o = (ev(q) > -.014) & (q[:, 1] > y)
            if not o.any(): break
            q[o, 0] = np.maximum(q[o, 0] - .012, x0 + .01); s = o & (q[:, 0] <= x0 + .011); q[s, 1] -= .006
        p[:, 1] = np.minimum(p[:, 1], np.maximum(q[:, 1], y - 1)) if len(p) else p[:, 1]
    V = np.concatenate([p, q, [[x0, y, z]]]); i = np.arange(39); F = np.concatenate([np.stack([i, i + 40, i + 41], 1), np.stack([i, i + 41, i + 1], 1), np.stack([np.full(39, 80), i, i + 1], 1)]); return soft(V, F, 30)
