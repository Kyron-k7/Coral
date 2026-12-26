# Paints the storm sky: a heavy cloud deck, lit from below where the sun burns through a gap at the horizon. python sky.py <out.hdr> <preview.jpg> [width]
import sys, numpy as np
from PIL import Image
OUT, PRE = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 8192; Hh = W // 4 + W // 64; f4 = np.float32  # only a little below the horizon is painted
SUN = np.array([-1, .07, .072]); SUN /= np.linalg.norm(SUN)
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); mix = lambda a, b, t: a + (b - a) * t
def vn(x, y, s):  # value noise with smooth slopes
    xi, yi = np.floor(x).astype(np.int32), np.floor(y).astype(np.int32); u, v = (x - xi).astype(f4), (y - yi).astype(f4); u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); T = TAB[s % 8]
    a, b = xi & 1023, yi & 1023; c, d = (xi + 1) & 1023, (yi + 1) & 1023; return mix(mix(T[b, a], T[b, c], u), mix(T[d, a], T[d, c], u), v)
R = np.random.default_rng(12); TAB = [R.random((1024, 1024)).astype(f4) for _ in range(8)]
def fbm(x, y, s, o, g=.5):
    t = 0; n = 0; a = 1.
    for i in range(o): t = t + vn(x * 2.03 ** i + 31.7 * i, y * 2.03 ** i + 11.3 * i, s + i) * a; n += a; a *= g
    return t / n
def rows(j0, j1):
    el = ((Hh * (W // 4) / Hh - np.arange(j0, j1) - .5) / W * 2 * np.pi)[:, None].astype(f4); az = ((np.arange(W) + .5) / W * 2 * np.pi)[None].astype(f4)  # blender: u = .5 - atan2(y,x)/2pi mirrored below
    x, y, z = np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el) + 0 * az; mu = np.clip(x * SUN[0] + y * SUN[1] + z * SUN[2], -1, 1); ang = np.degrees(np.arccos(mu)); saz = (np.degrees(az - np.arctan2(SUN[1], SUN[0])) + 180) % 360 - 180; e = np.degrees(el) + 0 * az
    near = np.exp(-(saz / 38) ** 2); wide = np.exp(-(saz / 80) ** 2)
    # clear air behind the clouds
    low = np.exp(-np.maximum(e, 0) / 5.); c = lambda *v: np.array(v, f4)
    clear = mix(c(.085, .105, .15), c(.24, .19, .18), low[..., None]) + wide[..., None] * (low[..., None] * c(.95, .38, .10) + np.exp(-np.maximum(e, 0) / 14)[..., None] * c(.30, .15, .075)) + (np.exp(-ang / 6.5) * 3.4)[..., None] * c(1., .50, .13) + (np.exp(-ang / 1.9) * 9)[..., None] * c(1., .66, .27) + (ss(.62, .40, ang) * 60)[..., None] * c(1., .78, .46)
    # the deck, on a curved ceiling so that it crowds towards the horizon
    zz = np.maximum(z, 0) + .075; px, py = x / zz, y / zz; wx = fbm(px * .55, py * .55, 1, 4) - .5; wy = fbm(px * .55 + 40, py * .55, 2, 4) - .5; qx, qy = px * .62 + wx * 1.5, py * .95 + wy * 1.5
    n = fbm(qx, qy, 3, 9, .53); dx, dy = SUN[0], SUN[1]; n2 = fbm(qx + dx * .16, qy + dy * .16, 3, 7, .53); big = fbm(px * .22 + 7, py * .22, 5, 4); rel = np.clip((n - n2) * 5.5, -1, 1)
    edge = 6.6 + 4.6 * near + (fbm(np.degrees(az) * .045 + 0 * e, e * .16, 6, 6) - .5) * 9 + (n - .5) * 9; cov = ss(edge - 1.3, edge + 2.4, e) * ss(.16, .42, n + (big - .5) * .5 + .12)
    # thin bars of cloud lying across the gap
    bar = ss(.56, .74, fbm(np.degrees(az) * .05, e * .95 + wx * 2.2, 4, 6)) * ss(1.2, 3., e) * ss(13, 6, e) * .75
    d = ss(.25, .8, n + (big - .5) * .7); dark = mix(c(.125, .135, .165), c(.030, .034, .046), d[..., None]) * (1 + .75 * rel[..., None]); dark = dark * mix(1.25, .85, ss(5, 50, e))[..., None]
    glow = np.exp(-ang / 15) * 1.5 + np.exp(-ang / 38) * .30; thin = 1 - ss(edge + 1, edge + 11, e); under = (glow * (.30 + 1.1 * thin) * (.62 + .9 * np.clip(rel + .25, 0, 1.2)))[..., None] * mix(c(.62, .24, .15), c(1.25, .50, .13), np.exp(-ang / 13)[..., None])
    cl = dark + under + (np.exp(-ang / 4) * thin * 1.3)[..., None] * c(1., .55, .18); out = mix(clear, clear * .18 + cl * .9, bar[..., None]); a = cov[..., None]; rim = (cov * (1 - cov) * 4 * np.exp(-ang / 11) * 1.5)[..., None] * c(1., .55, .17); out = out * (1 - a) + cl * a + rim
    hz = np.exp(-np.maximum(e, 0) / 2.4)[..., None]; out = mix(out, wide[..., None] * c(.78, .33, .115) + c(.105, .105, .125) + (np.exp(-ang / 9) * 1.6)[..., None] * c(1., .5, .14), hz * .62); return np.where((e < 0)[..., None], out * np.maximum(.25, 1 + e / 6)[..., None], out).astype(f4)
full = np.zeros((W // 2, W, 3), f4); top = 0
for j in range(0, Hh, 256): k = min(Hh, j + 256); full[j:k] = rows(j, k)
full[Hh:] = full[Hh - 1]
# blender looks up u = atan2(y, -x) / 2pi + .5, so column az maps to:
az = (np.arange(W) + .5) / W * 2 * np.pi; u = (np.arctan2(np.sin(az), -np.cos(az)) / (2 * np.pi) + .5) % 1; img = np.empty_like(full); img[:, np.clip((u * W).astype(int), 0, W - 1)] = full
m = img.max(2); ex = np.ceil(np.log2(np.maximum(m, 1e-9))).astype(int); rgbe = np.empty(img.shape[:2] + (4,), np.uint8); rgbe[..., :3] = np.clip(img / np.exp2(ex.astype(f4))[..., None] * 256, 0, 255); rgbe[..., 3] = ex + 128
with open(OUT, 'wb') as f: f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n' % (W // 2, W)); f.write(rgbe.tobytes())
def view(yaw, pit, fov=62, w=960, h=540):  # what a lens sees; yaw from the sun
    t = np.tan(np.radians(fov / 2)); X, Y = np.meshgrid(np.linspace(-t, t, w), np.linspace(t * h / w, -t * h / w, h)); cp, sp = np.cos(np.radians(pit)), np.sin(np.radians(pit)); fz = sp + Y * cp; ff = cp - Y * sp; a0 = np.arctan2(SUN[1], SUN[0]) + np.radians(yaw); A = a0 - np.arctan2(X, ff); E_ = np.arctan2(fz, np.hypot(ff, X)); return full[np.clip(((np.pi / 2 - E_) / np.pi * W // 2).astype(int), 0, W // 2 - 1), ((A / (2 * np.pi)) % 1 * W).astype(int)]
tm = lambda v: (np.clip(1 - np.exp(-v * 1.5), 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
s = np.vstack([np.hstack([tm(view(0, 9)), tm(view(40, 12))]), np.hstack([tm(view(180, 12)), tm(view(-70, 14))])]); Image.fromarray(s).save(PRE, quality=92); print('mean', img[:W // 4].mean((0, 1)), 'max', img.max())
