# Sound for the trailer: "Make Money" by HoliznaCC0 (CC0) placed so that its drop lands on the first gameplay frame, over the game's own engine, tyres, crashes, sand and sea.
# mix.py <music.wav> <game sounds.wav> <out.wav>
import sys, wave, numpy as np
SR = 48000; BEAT = 60 / 97.01; T0 = 16 * BEAT; D = 65 * BEAT; DROP = 74.73; n = int(SR * D); t = np.arange(n) / SR; rng = np.random.default_rng(4)
def load(p):
    w = wave.open(p); r = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()) / 32768.
    if r != SR: k = np.arange(int(len(x) * SR / r)) * r / SR; x = np.stack([np.interp(k, np.arange(len(x)), x[:, c]) for c in range(x.shape[1])], 1)
    return x if x.shape[1] == 2 else np.repeat(x, 2, 1)
ss = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(np.clip((x - a) / (b - a), 0, 1)); fit = lambda x: np.pad(x[:n], ((0, max(0, n - len(x))), (0, 0)))
def band(x, lo, hi): F = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); g = ss(lo * .6, lo, f) * (1 - ss(hi, hi * 1.6, f)); return np.fft.irfft(F * (g[:, None] if x.ndim > 1 else g), len(x), axis=0)
m = fit(load(sys.argv[1])[int((DROP - T0) * SR):]); out = m * (ss(0, .5, t) * (1 - ss(D - 1.5, D - .05, t)) * .86)[:, None]
s = fit(load(sys.argv[2])); out += s * (ss(0, .6, t) * (1 - ss(D - 1.2, D - .1, t)) * .62)[:, None]  # under the music, never on top of it
i = int((T0 - 1.2) * SR); k = int(1.2 * SR); u = np.arange(k) / k; x = band(rng.standard_normal((k, 2)), 700, 7000); x /= np.abs(x).max(); out[i:i + k] += x * (u ** 3 * .16)[:, None]  # a breath in before the drop
out = np.tanh(out * 1.1 / max(1, np.abs(out).max() * .8)); out *= .90 / np.abs(out).max(); v = wave.open(sys.argv[3], 'wb'); v.setnchannels(2); v.setsampwidth(2); v.setframerate(SR); v.writeframes((out * 32767).astype(np.int16).tobytes())
r = lambda a, b: round(20 * np.log10(np.sqrt((out[int(a * SR):int(b * SR)] ** 2).mean())), 1); print('length', round(D, 2), 'dB rms: opening', r(.5, T0 - .3), 'gameplay', r(T0, D - 2), 'peak', round(float(np.abs(out).max()), 3))
