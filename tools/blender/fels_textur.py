"""Backt den Stoff „fels“: gebrochener Naturstein mit Klüften, Körnung und Flechten, nahtlos kachelnd.

Höhenfeld als Netz in Blender verschoben, Vertiefung (AO) mit Cycles gebacken, Normale aus dem Höhenfeld.
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, lib
N = 512; R = np.random.default_rng(5)
v, u = np.meshgrid((np.arange(N) + 0.5) / N, (np.arange(N) + 0.5) / N, indexing='ij')


def welle(f, s):
    """Kachelbares Gitterrauschen mit f Zellen je Kante"""
    G = np.random.default_rng(s).random((f, f)); x, y = u * f, v * f; i, j = x.astype(int), y.astype(int); a, b = x - i, y - j; a, b = a * a * a * (a * (a * 6 - 15) + 10), b * b * b * (b * (b * 6 - 15) + 10); g = lambda p, q: G[q % f, p % f]
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b


def fbm(f, s, n=5): return sum(welle(f * 2 ** i, s + i) * 0.5 ** i for i in range(n)) / sum(0.5 ** i for i in range(n))


def bruch(n, s, neig):
    """Bruchflächen: je Zelle eine geneigte Ebene, die höchste gewinnt; Rand = Kluft"""
    r = np.random.default_rng(s); P = r.random((n, 2)); T = r.normal(size=(n, 2)) * neig; H = r.random(n) * 0.5; wx, wy = (fbm(5, s + 30) - 0.5) * 0.09, (fbm(5, s + 60) - 0.5) * 0.09; b1 = np.full((N, N), -9.0); b2 = b1.copy()
    for (px, py), (tx, ty), h in zip(P, T, H):
        dx = (u + wx - px + 0.5) % 1 - 0.5; dy = (v + wy - py + 0.5) % 1 - 0.5; q = h + dx * tx + dy * ty - (dx * dx + dy * dy) * n * 0.9; b2 = np.where(q > b1, b1, np.maximum(b2, q)); b1 = np.maximum(b1, q)
    return b1, np.clip((b1 - b2) * 5, 0, 1)


a, ka = bruch(9, 1, 1.3); b, kb = bruch(42, 2, 3.0); f1 = fbm(6, 10, 6); f2 = fbm(40, 20, 3)
h = (a - a.min()) / np.ptp(a) * 0.55 + (b - b.min()) / np.ptp(b) * 0.25 + f1 * 0.26 + f2 * 0.05 - (1 - ka) ** 3 * 0.09 - (1 - kb) ** 4 * 0.03; h = (h - h.min()) / np.ptp(h)
# Höhenfeld als Netz (3 × 3 Kacheln am Rand fortgesetzt), Verschattung backen
lib.leer(); K = 320; m = np.linspace(-0.12, 1.12, K); X, Y = np.meshgrid(m, m); ix = lambda q: ((q % 1) * N).astype(int) % N; Z = h[ix(Y), ix(X)] * 0.16
F = [(j * K + i, j * K + i + 1, (j + 1) * K + i + 1, (j + 1) * K + i) for j in range(K - 1) for i in range(K - 1)]; me = bpy.data.meshes.new('fels'); me.from_pydata(np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1).tolist(), [], F); lib.punkte(me, 'Color', 'FLOAT_COLOR', np.ones((K * K, 4))); lib.punkte(me, '_MAT', 'FLOAT', np.zeros(K * K)); o = bpy.data.objects.new('fels', me); bpy.context.scene.collection.objects.link(o)
ao = lib.verschatte(o, 0.12, 64, boden=False).reshape(K, K); t = (np.arange(N) + 0.5) / N; q = np.interp(t, m, np.arange(K)); i = q.astype(int); w = q - i; j = np.minimum(i + 1, K - 1); A = ao[i][:, i] * (1 - w)[:, None] * (1 - w) + ao[i][:, j] * (1 - w)[:, None] * w + ao[j][:, i] * w[:, None] * (1 - w) + ao[j][:, j] * w[:, None] * w
g = 0.52 + 0.20 * (fbm(4, 40) - 0.5) + 0.34 * (f2 - 0.5) + 0.16 * (h - 0.5); C = np.stack([g * 1.03, g, g * 0.95], -1) * (0.45 + 0.55 * A)[..., None]
rost = np.clip((fbm(5, 70) - 0.56) * 5, 0, 1)[..., None] * 0.35; C = C * (1 - rost) + C * [1.18, 0.98, 0.76] * rost; fl = np.clip((fbm(16, 80, 4) - 0.63) * 12, 0, 1)[..., None] * np.clip(h * 1.6 - 0.3, 0, 1)[..., None]; C = C * (1 - fl * 0.55) + np.array([0.70, 0.71, 0.60]) * fl * 0.55
sx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N * 0.5 * 0.13; sy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N * 0.5 * 0.13; l = np.sqrt(sx ** 2 + sy ** 2 + 1); Nn = np.stack([-sx / l * 0.5 + 0.5, -sy / l * 0.5 + 0.5, np.clip(0.25 + 0.5 * h + 0.25 * A, 0, 1)], -1)
for n, d in (('a', C), ('n', Nn)):
    im = bpy.data.images.new(n, N, N); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([np.clip(d, 0, 1), np.ones((N, N, 1))], -1)[::-1].astype(np.float32).ravel()); im.filepath_raw = os.path.join(lib.WURZEL, 'public', 'assets', 'textures', f'fels_{n}.webp'); im.file_format = 'WEBP'; im.save(quality=90)
    lib.melden('textur', f'fels_{n}', datei=f'public/assets/textures/fels_{n}.webp', bytes=os.path.getsize(im.filepath_raw), groesse=[N, N])
