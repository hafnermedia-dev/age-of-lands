"""Werkstücke der Berufe: gefällter Stamm aus sechs Abschnitten, abgeschlagene Äste, Stapel fertiger Abschnitte.

Aufruf: blender -b --factory-startup -P tools/blender/generate_arbeit.py
Der Stamm liegt längs +z, sein dickes Ende am Ursprung. LAENGE gehört zu STAMM in src/sim/beruf.js
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, Bau
from generate_landscape import fertig

LAENGE, TEILE = 2.9, 6
BORKE = [('borke_eiche', 0x6b5444), ('borke_eiche', 0x8b7a66), ('borke_birke', 0xd8d3c6)]

def achse(t, v): return np.array([0.05 * math.sin(t * 3.1 + v * 2) * t, 0, 0.12 + t * LAENGE]), 0.155 - 0.06 * t
def scheibe(b, c, r, z, um, n=14):
    """Schnittfläche mit Jahresringen, Blick nach um*z"""
    W = np.arange(n) / n * 2 * math.pi; ring = [1.0, 0.9, 0.72, 0.5, 0.28, 0.06]; F = [0x6e573c, 0xdcbb86, 0xc49c62, 0xdfbf8b, 0xc19659, 0xa87c48]
    P = np.concatenate([np.stack([c[0] + np.cos(W) * r * k, c[1] + np.sin(W) * r * k, np.full(n, z + um * 0.004 * (1 - k))], 1) for k in ring]); C = np.concatenate([np.tile(lib.farbe(f), (n, 1)) for f in F]); q = lambda i, k: i * n + k % n
    F_ = [(q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k)) for i in range(5) for k in range(n)] + [tuple(q(5, k) for k in range(n))]
    b.netz(P, F_ if um > 0 else [f[::-1] for f in F_], C, M['holz'])
def abschnitt(v, i):
    b = Bau(500 + v * 10 + i); R = b.R; bo, c = BORKE[v]; m = 5; P = []
    for k in range(m): t = (i + 0.004 + 0.992 * k / (m - 1)) / TEILE; p, r = achse(t, v); P.append([p[0], r * 0.86, p[2], r * (1 + 0.03 * math.sin(k * 2.3 + i * 1.7 + v))])
    b.rohr(P, c, M[bo], 14, False); scheibe(b, P[0], P[0][3] * 0.995, P[0][2], -1); scheibe(b, P[-1], P[-1][3] * 0.995, P[-1][2], 1)
    for _ in range(2 if i else 1):  # Astnarben: helle, schräg abgeschlagene Stümpfe
        t = (i + R.uniform(0.2, 0.8)) / TEILE; p, r = achse(t, v); a = R.uniform(0.35, 2.8); d = np.array([math.cos(a), math.sin(a), 0.25]); o = np.array([p[0], r * 0.86, p[2]]) + d * r * 0.8; e = o + d * R.uniform(0.045, 0.075); q = R.uniform(0.024, 0.036)
        b.rohr([[*o, q * 1.35], [*e, q]], c, M[bo], 8, False); b.rohr([[*e, q * 0.98], [*(e + d * 0.004), 0.002]], 0xdcbb86, M['holz'], 8, False)
    return fertig(b, f'stamm{v}_{i}', 420, 90, moos=0.0, schmutz=0.2, weite=0.3)
def aeste(v):
    """Haufen abgeschlagener Äste auf beiden Seiten des Stamms"""
    b = Bau(560 + v); R = b.R; bo, c = BORKE[v]
    for i in range(26):
        s = 1 if i % 2 else -1; x, z = s * R.uniform(0.62, 1.05), R.uniform(0.5, 2.9); a = R.uniform(-0.7, 0.7) + (0 if s > 0 else math.pi); l = R.uniform(0.35, 0.75); y = 0.025 + 0.028 * (i % 4); d = np.array([math.cos(a), 0, math.sin(a)]); o = np.array([x, y, z]) - d * l * 0.3; e = o + d * l + [0, R.uniform(0, 0.08), 0]; q = R.uniform(0.014, 0.026)
        b.rohr([[*o, q], [*((o + e) / 2 + [0, 0.02, 0]), q * 0.75], [*e, q * 0.3]], b.ton(c, 0.08), M[bo], 6, False)
        for k in range(4):
            t = 0.35 + 0.17 * k; p = o + (e - o) * t; w = a + (0.8 if k % 2 else -0.8); g = p + np.array([math.cos(w), 0.12, math.sin(w)]) * l * 0.36 * (1.1 - t); b.rohr([[*p, q * 0.45], [*g, q * 0.16]], b.ton(c, 0.08), M[bo], 4, False)
    return fertig(b, f'aeste{v}', 1300, 260, moos=0.0, schmutz=0.2)
def stapel(v, n):
    """Abgelängte Stücke neben dem Stumpf, quer zum Stamm gestapelt: 2, 4 oder 6"""
    b = Bau(580 + v * 3 + n); bo, c = BORKE[v]; L = 0.44
    for i in range(2 * n + 2):
        lage, k = (0, i) if i < 3 else (1, i - 3) if i < 5 else (2, 0); r = 0.115 + 0.012 * math.sin(i * 2.1); x = (k - (2 - lage) / 2) * 0.245; y = r + lage * 0.2; z = b.R.uniform(-0.03, 0.03)
        P = [[x, y, z - L / 2, r], [x, y, z, r * 1.02], [x, y, z + L / 2, r * 0.97]]; b.rohr(P, b.ton(c, 0.05), M[bo], 12, False); scheibe(b, P[0], r * 0.995, P[0][2], -1, 12); scheibe(b, P[-1], P[-1][3] * 0.995, P[-1][2], 1, 12)
    return fertig(b, f'stapel{v}_{n}', 1100, 240, moos=0.0, schmutz=0.2, weite=0.3)

if __name__ == '__main__':
    lib.leer(); O = []
    for v in range(3):
        for i in range(TEILE): O += abschnitt(v, i)
        O += aeste(v)
        for n in range(3): O += stapel(v, n)
    pfad = os.path.join(lib.MODELLE, 'landschaft', 'arbeit.glb'); tri = {o.name: lib.dreiecke(o) for o in O}; gr = lib.ausgeben(O, pfad)
    for o in O:
        n = o.name; v = int(n.split('_')[0][-1])
        if n.endswith('_b'): o.location = (0, 400, 0); continue
        lib.bekleide(o); o.location = ((v - 1) * 2.7, 1.3, 0) if not n.startswith('stapel') else ((v - 1) * 2.7 + (int(n[8]) - 1) * 0.85, -2.6, 0)
    lib.sichern(os.path.join(lib.QUELLEN, 'props', 'arbeit.blend')); lib.studio(); bpy.context.scene.cycles.samples = 10; V = os.path.join(lib.BILDER, 'landschaft')
    lib.tafel([lib.schau((0, 0.2, 0.4), 9.5, 0.5, 0.6, V + '/_arbeit.png', 1200, 700, 55)], V + '/arbeit.jpg', 1)
    lib.melden('landschaft', 'arbeit', datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=3)
