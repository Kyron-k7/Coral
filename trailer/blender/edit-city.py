# Cuts the city drive: recorded gameplay on the beat of the song, no text, piped straight into ffmpeg. edit.py <blend dir> <out.mp4> [allow missing]
import sys, os, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
B, OUT = sys.argv[1:3]; DRAFT = len(sys.argv) > 3; FPS = 24; BEAT = 60 / 97.01  # every cut sits on a beat; the drop is on beat 16
CUT = [('g', 'c1', 6), ('g', 'c2', 4), ('g', 'c3', 2), ('g', 'c4', 4), ('g', 'c5', 8), ('g', 'c6', 4), ('g', 'c7', 4), ('g', 'c8', 4), ('g', 'c10', 6), ('g', 'c9', 4), ('g', 'c11', 4), ('g', 'c12', 6), ('g', 'c13', 9)]
total = round(sum(c[2] for c in CUT) * BEAT * FPS); T = total / FPS; rng = np.random.default_rng(1); grain = [rng.normal(0, .7, (1080, 1920, 1)).astype(np.float32) for _ in range(9)]
ss = lambda a, b, x: (lambda k: k * k * (3 - 2 * k))(min(1, max(0, (x - a) / (b - a)))); L, t0 = [], 0
for kind, name, b in CUT:
    f0, f1 = round(t0 * BEAT * FPS), round((t0 + b) * BEAT * FPS); L += [(f, f'{B}/fin4/{name}/{f - f0 + 1:04d}.png' if kind == 'b' else f'{B}/game/h-{name}-{f - f0 + 1:04d}.jpg') for f in range(f0, f1)]; t0 += b
L = L[:total]; miss = [q for _, q in L if not os.path.exists(q)]
if miss and not DRAFT: sys.exit(f'missing {len(miss)}: {miss[0]}')
def load(a):
    f, q = a; im = np.asarray(Image.open(q).convert('RGB').resize((1920, 1080))).astype(np.float32) if os.path.exists(q) else np.zeros((1080, 1920, 3), np.float32)
    im = im * (1 + np.clip(1 - (im @ np.array([.3, .59, .11], np.float32)) / 215, 0, 1)[..., None] * np.array([-.035, .08, -.05], np.float32))  # takes the purple out of the shade
    t = f / FPS; return np.clip((im + grain[f % 9]) * ss(-.15, .5, t) * (1 - ss(T - .9, T - .05, t)) + .5, 0, 255).astype(np.uint8).tobytes()
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', str(FPS), '-i', '-', '-i', f'{B}/city-mix.wav', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-x264opts', 'colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off', '-threads', '8', '-c:a', 'libvo_aacenc', '-b:a', '256k', '-movflags', '+faststart', '-t', str(T), OUT], stdin=subprocess.PIPE)
with ThreadPoolExecutor(8) as ex:
    for i in range(0, len(L), 48): [p.stdin.write(b) for b in ex.map(load, L[i:i + 48])]
p.stdin.close(); print('frames', len(L), 'missing', len(miss), 'ffmpeg', p.wait())
