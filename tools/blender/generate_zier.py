"""Schmuck und öffentliche Einrichtungen: Beet, Hecke, Alleebaum, Fahnenmast, Bank, Laterne, Statue, Pavillon, Teich, Garten, Park, Springbrunnen, Denkmal, Badehaus, Stadtwache.

Aufruf: blender -b --factory-startup -P tools/blender/generate_zier.py -- <gebäude> [--schau]
Die Bäume von Park und Allee kommen aus blender/vegetation: im Spiel über src/render/anlagen.js, auf Bild und Vorschau über render_anlagen.py.
Baukasten und Ausgabe stammen aus generate_burghaus.py und generate_grund.py.
"""
import os
_dort = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_dort, 'generate_burghaus.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_dort, 'generate_burghaus.py'), 'exec'))

LAUB, RASEN, KIES, STEIN, BRONZE = 0x47682e, 0x6d7d3f, 0xb8ab8e, 0xc4baa6, 0x6f7a5a
WEICH = M['wolle']

def platte(b, s, c=0x9a9080, m=QUADER):
    """Kleine Bodenplatte, die in den Hang greift"""
    b.teil(0); b.kasten(s, 0.9, s, 0, -0.41, 0, c, m, 0.02)
def pfosten(b, x, z, h=2.1, y=0.05):
    """Laternenpfahl mit vier Scheiben"""
    b.teil(0.4); b.dreh([[0.1, 0], [0.1, 0.06], [0.06, 0.12], [0.045, 0.3], [0.03, 0.34], [0.026, h - 0.42], [0.05, h - 0.38], [0.02, h - 0.34]], x, y, z, 0x2b2f31, METALL, 8); b.teil(0.75, 0.4); b.stange(x - 0.14, y + h - 0.55, z, x + 0.14, y + h - 0.55, z, 0.012, 0x2b2f31, METALL)
    b.dreh([[0.05, 0], [0.085, 0.2]], x, y + h - 0.34, z, 0xf4dc9c, GLAS, 4, ry=PI / 4); b.teil(0.85, 0.5); [b.stange(x + math.cos(a) * 0.052, y + h - 0.35, z + math.sin(a) * 0.052, x + math.cos(a) * 0.09, y + h - 0.13, z + math.sin(a) * 0.09, 0.008, 0x2b2f31, METALL) for a in (PI / 4 + i * PI / 2 for i in range(4))]; b.dreh([[0.12, 0], [0.06, 0.07], [0.02, 0.1], [0.025, 0.14], [0.001, 0.17]], x, y + h - 0.14, z, 0x2b2f31, METALL, 8)
def figur(b, y, c=STEIN, m=QUADER, g=1.0, arm=True):
    """Stehende Gestalt in langem Mantel, auf ein Schwert gestützt"""
    with b.bei(0, y, 0):
        b.teil(0.75, 0.45); b.dreh([[0.17 * g, 0], [0.18 * g, 0.03 * g], [0.13 * g, 0.3 * g], [0.105 * g, 0.55 * g], [0.13 * g, 0.72 * g], [0.15 * g, 0.86 * g], [0.1 * g, 0.94 * g], [0.045 * g, 0.98 * g], [0.045 * g, 1.03 * g]], 0, 0, 0, c, m, 14, unrund=0.1); b.kugel(0.075 * g, 0, 1.1 * g, 0, c, m, 1.2); b.dreh([[0.12 * g, 0], [0.13 * g, 0.015 * g], [0.07 * g, 0.03 * g], [0.06 * g, 0.09 * g], [0.002, 0.1 * g]], 0, 1.14 * g, 0, c, m, 12)
        for t in (-1, 1): b.rohr([[t * 0.145 * g, 0.85 * g, 0, 0.045 * g], [t * 0.17 * g, 0.66 * g, 0.05 * g, 0.036 * g], [t * 0.05 * g, 0.56 * g, 0.17 * g, 0.028 * g]], c, m, 7)
        b.rohr([[0, 0.6 * g, 0.175 * g, 0.012 * g], [0, 0.02 * g, 0.2 * g, 0.009 * g]], c, m, 5); b.stange(-0.06 * g, 0.55 * g, 0.18 * g, 0.06 * g, 0.55 * g, 0.18 * g, 0.012 * g, c, m)
def stufen(b, s, n, h=0.09, c=STEIN, y=0.0, ein=0.16):
    b.teil(0.1); [b.kasten(s - ein * i, h, s - ein * i, 0, y + h * (i + 0.5), 0, b.ton(c, 0.04), QUADER, 0.015) for i in range(n)]; return y + h * n
def schilf(b, x, z, n=9, h=0.55):
    b.teil(0.9, 0.35)
    for i in range(n if b.fein else 4): a, q = b.r(0, 6.28), b.r(0, 0.11); u = b.r(0.6, 1) * h; b.rohr([[x + math.cos(a) * q, 0, z + math.sin(a) * q, 0.012], [x + math.cos(a) * q * 1.6, u * 0.6, z + math.sin(a) * q * 1.6, 0.009], [x + math.cos(a) * q * 2.6, u, z + math.sin(a) * q * 2.6, 0.002]], b.ton(0x6f7f3a, 0.15), WEICH, 4); (i % 3 == 0 and b.rohr([[x + math.cos(a) * q * 2.2, u * 0.86, z + math.sin(a) * q * 2.2, 0.018], [x + math.cos(a) * q * 2.5, u * 1.05, z + math.sin(a) * q * 2.5, 0.016]], 0x5a3d25, WEICH, 5))
def rundweg(b, r, br, c=KIES, y=0.056, n=28, x=0, z=0, sx=1.0):
    """Kiesring"""
    n = n if b.fein else 12; b.teil(0.15); V = [(x + sx * math.cos(a) * q, y, z + math.sin(a) * q) for a in np.arange(n) / n * 2 * PI for q in (r - br / 2, r + br / 2)]; b.netz(V, [(2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1) for i in range(n)], c, BRUCH, False)
def wasserflaeche(b, R, y, c=0x44666a):
    """Unregelmäßige Wasserfläche aus Halbmessern rundum"""
    n = len(R); b.teil(0.3); b.netz([(0, y, 0)] + [(math.cos(a) * r, y, math.sin(a) * r) for a, r in zip(np.arange(n) / n * 2 * PI, R)], [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)], c, GLAS, False)

# ---------- Kleinteile auf einem Feld ----------
@bau('beet', 1, (0,))
def zbeet(b, s, v):
    b.teil(0); b.kasten(0.9, 0.7, 0.9, 0, -0.33, 0, 0x5b4330, M['schlicht'], 0.03); b.teil(0.2)
    for i in range(20 if b.fein else 8): a = i / (20 if b.fein else 8) * 4; k = int(a); u = (a - k) - 0.5; x, z = ((u, 0.45), (0.45, -u), (-u, -0.45), (-0.45, u))[k]; b.fels(0.085, x * 0.97, 0.05, z * 0.97, b.ton(0xa79d8d, 0.12), BRUCH, 0.7, 1, 3)
    for i in range(46 if b.fein else 12):
        x, z = b.r(-0.36, 0.36), b.r(-0.36, 0.36); q = math.hypot(x, z); h = 0.26 - q * 0.28; b.teil(0.75, 0.3); b.fels(0.075, x, 0.06 + h * 0.5, z, b.ton(0x4f7030, 0.2), WEICH, 1.1, 1, 0)
        if b.fein: b.teil(0.92, 0.3); c = (0xc2402f, 0xe2b13c, 0xe9e2d2, 0x8a5aa8)[int(q * 9) % 4]; [b.fels(0.03, x + b.r(-0.05, 0.05), 0.12 + h * 0.62, z + b.r(-0.05, 0.05), b.ton(c, 0.08), 0, 0.8, 1, 0) for _ in range(2)]

@bau('hecke', 1, (0,))
def hecke(b, s, v):
    b.teil(0); b.kasten(1.0, 0.6, 0.5, 0, -0.28, 0, 0x5b4a34, M['schlicht'], 0.02); b.teil(0.5, 0.35); b.kasten(1.0, 0.7, 0.34, 0, 0.38, 0, 0x4a6b30, WEICH, 0.06); n = 8 if b.fein else 4
    for i in range(n):
        x = (i + 0.5) / n - 0.5; b.teil(0.75, 0.3)
        for y in ((0.14, 0.32, 0.5, 0.67) if b.fein else (0.2, 0.55)): [b.fels(0.125 if b.fein else 0.19, x + b.r(-0.03, 0.03), y + b.r(-0.03, 0.03), t * b.r(0.13, 0.17), b.ton(0x537834, 0.2), WEICH, 1.0, 1, 0) for t in (-1, 1)]
        b.teil(0.88, 0.3); [b.fels(0.13, x, 0.75 + b.r(-0.02, 0.02), t * 0.09, b.ton(0x5a8038, 0.18), WEICH, 0.7, 1, 0) for t in ((-1, 1) if b.fein else (0,))]

@bau('alleebaum', 1, (0,))
def alleebaum(b, s, v):
    b.teil(0); b.kasten(0.86, 0.5, 0.86, 0, -0.22, 0, 0x5b4a34, M['schlicht'], 0.02); b.teil(0.2); [b.kasten(0.94 if q else 0.1, 0.12, 0.1 if q else 0.94 - 0.2, 0 if q else t * 0.42, 0.02, t * 0.42 if q else 0, b.ton(STEIN, 0.05), QUADER, 0.015) for t in (-1, 1) for q in (0, 1)]
    b.teil(0.5); b.fels(0.24, 0, 0.02, 0, 0x4d3c28, M['schlicht'], 0.35, 2, 0); b.teil(0.8, 0.5); [b.stange(t * 0.2, 0.0, 0.1, t * 0.2, 0.85, 0.1, 0.02) for t in (-1, 1)]; b.stange(-0.2, 0.75, 0.1, 0.2, 0.75, 0.1, 0.014)

@bau('fahnenmast', 1, (0,))
def fahnenmast(b, s, v):
    b.teil(0); b.dreh([[0.42, -0.5], [0.42, 0.1], [0.36, 0.14], [0.02, 0.15]], 0, 0, 0, STEIN, QUADER, 8); b.teil(0.25); b.dreh([[0.3, 0.13], [0.3, 0.3], [0.24, 0.34], [0.02, 0.35]], 0, 0, 0, KANTE, QUADER, 8); b.teil(0.35); [b.kasten(0.1, 0.12, 0.1, math.cos(a) * 0.36, 0.17, math.sin(a) * 0.36, STEIN, QUADER, 0.02) for a in (PI / 4 + i * PI / 2 for i in range(4))]; b.teil(0.5); b.dreh([[0.06, 0], [0.045, 1.6], [0.03, 3.7]], 0, 0.3, 0, 0xd9cfb6, HOLZ, 9); b.teil(0.75, 0.4); [b.dreh([[0.075, 0], [0.075, 0.05]], 0, y, 0, 0x3a3d40, METALL, 9) for y in (0.36, 0.9)]; b.stange(0.09, 0.8, 0, 0.05, 3.9, 0, 0.008, 0xb79c6c, SACK); b.teil(0.9, 0.5); b.dreh([[0.03, 0], [0.065, 0.05], [0.05, 0.1], [0.012, 0.13]], 0, 3.98, 0, GOLD, METALL, 9); [b.stange(math.cos(a) * 0.055, 0.55, math.sin(a) * 0.055, math.cos(a) * 0.055, 0.72, math.sin(a) * 0.055, 0.01, 0x3a3d40, METALL) for a in (0, PI)]
    b.fahne = [0, 3.95, 0, 1.35]

@bau('parkbank', 1, (1,))
def parkbank(b, s, v):
    b.teil(0); b.kasten(0.94, 0.5, 0.8, 0, -0.21, 0, KIES, BRUCH, 0.03); b.teil(0.25); [b.kasten(0.12, 0.05, 0.5, t * 0.33, 0.05, 0.02, STEIN, QUADER, 0.012) for t in (-1, 1)]
    with b.bei(0, 0.03, -0.08):
        for t in (-1, 1): b.teil(0.5); b.rohr([[t * 0.33, 0.02, 0.2, 0.02], [t * 0.33, 0.24, 0.17, 0.018], [t * 0.33, 0.25, -0.12, 0.018], [t * 0.33, 0.56, -0.2, 0.014]], 0x2c3133, METALL, 6); b.rohr([[t * 0.33, 0.02, -0.18, 0.02], [t * 0.33, 0.25, -0.1, 0.018]], 0x2c3133, METALL, 6); b.rohr([[t * 0.36, 0.42, -0.15, 0.014], [t * 0.36, 0.41, 0.16, 0.016], [t * 0.33, 0.24, 0.18, 0.014]], 0x2c3133, METALL, 6)
        b.teil(0.75, 0.4); [b.kasten(0.78, 0.028, 0.065, 0, 0.27, -0.09 + i * 0.082, b.ton(0x8a5f38, 0.1), HOLZ, 0.008) for i in range(4)]; [b.kasten(0.78, 0.06, 0.024, 0, 0.35 + i * 0.085, -0.135 - i * 0.022, b.ton(0x8a5f38, 0.1), HOLZ, 0.008, rx=-0.25) for i in range(3)]

@bau('laterne', 1, (1,))
def zlaterne(b, s, v): b.teil(0); b.dreh([[0.24, -0.45], [0.24, 0.05], [0.19, 0.08], [0.002, 0.08]], 0, 0, 0, STEIN, QUADER, 8); pfosten(b, 0, 0, 2.15, 0.07)

@bau('statue', 1, (1,))
def statue(b, s, v):
    y = stufen(b, 0.94, 2, 0.08); b.teil(0.35); b.kasten(0.52, 0.12, 0.52, 0, y + 0.06, 0, STEIN, QUADER, 0.03); pfeiler(b, 0.44, 0.66, 0.44, 0, y + 0.12, 0, HELL, QUADER); b.teil(0.6, 0, 3); b.kasten(0.54, 0.08, 0.54, 0, y + 0.82, 0, KANTE, QUADER, 0.02); b.kasten(0.26, 0.2, 0.02, 0, y + 0.48, 0.235, GOLD, METALL, 0.006); figur(b, y + 0.86, 0xb9b3a4, PUTZ, 1.28)

# ---------- Zwei Felder ----------
@bau('pavillon', 2, (1,))
def pavillon(b, s, v):
    b.teil(0); b.dreh([[0.98, -1.0], [0.98, 0.09], [0.86, 0.1], [0.86, 0.2], [0.002, 0.2]], 0, 0, 0, STEIN, QUADER, 16); b.teil(0.15); b.dreh([[0.84, 0], [0.002, 0.004]], 0, 0.205, 0, 0x9d8a68, BRETT, 16); A = [(i + 0.5) / 8 * 2 * PI for i in range(8)]; vorn = PI / 2
    for a in A: b.teil(0.4); b.dreh([[0.07, 0], [0.05, 0.06], [0.042, 0.6], [0.036, 1.3], [0.06, 1.38]], math.cos(a) * 0.74, 0.2, math.sin(a) * 0.74, 0xe9e3d3, HOLZ, 9)
    for i in range(8):
        a, c = A[i], A[(i + 1) % 8]; P, Q = (math.cos(a) * 0.74, math.sin(a) * 0.74), (math.cos(c) * 0.74, math.sin(c) * 0.74); b.teil(0.6); b.stange(P[0], 1.55, P[1], Q[0], 1.55, Q[1], 0.045, 0xe9e3d3, HOLZ)
        if abs((a + c) / 2 - vorn) > 0.5 or i == 7: b.teil(0.7, 0.45); [b.stange(P[0], y, P[1], Q[0], y, Q[1], 0.018, 0xe9e3d3, HOLZ) for y in (0.32, 0.58)]; [b.stange(P[0] + (Q[0] - P[0]) * k, 0.32, P[1] + (Q[1] - P[1]) * k, P[0] + (Q[0] - P[0]) * k, 0.58, P[1] + (Q[1] - P[1]) * k, 0.012, 0xe9e3d3, HOLZ) for k in ((0.25, 0.5, 0.75) if b.fein else ())]
    b.s = dict(b.s, dach=0x5d8576, dm='blech'); kegeldach(b, 0.9, 0.78, 0, 1.6, 0); b.teil(0.95, 0.5); b.dreh([[0.05, 0], [0.02, 0.1], [0.05, 0.16], [0.002, 0.24]], 0, 2.36, 0, GOLD, METALL, 8)
    b.teil(0.85, 0.4); b.dreh([[0.2, 0], [0.22, 0.03], [0.002, 0.03]], 0, 0.52, 0, 0x8a6a46, HOLZ, 12); b.dreh([[0.12, 0], [0.03, 0.04], [0.03, 0.3]], 0, 0.21, 0, 0x6d5236, HOLZ, 8)

@bau('teich', 2, (1,))
def teich(b, s, v):
    b.hof(1.96, RASEN, WEICH); n = 22; R = [0.66 + 0.1 * math.sin(3 * i / n * 2 * PI + 0.6) + 0.06 * math.sin(5 * i / n * 2 * PI) for i in range(n)]; wasserflaeche(b, [r + 0.07 for r in R], 0.075, 0x3e5e60)
    b.teil(0.35)
    for i, r in enumerate(R):
        if b.fein or i % 2 == 0: a = i / n * 2 * PI; b.fels(b.r(0.09, 0.14), math.cos(a) * (r + 0.1), 0.07, math.sin(a) * (r + 0.1), b.ton(0x98917f, 0.14), BRUCH, 0.7, 2, 4)
    schilf(b, -0.55, -0.35, 12, 0.7); schilf(b, 0.5, -0.5, 9, 0.6); schilf(b, 0.68, 0.32, 7, 0.45); b.teil(0.92, 0.3)
    for x, z, r in ((0.1, 0.1, 0.1), (0.28, 0.25, 0.08), (-0.2, 0.3, 0.09), (0.02, 0.36, 0.07), (-0.32, 0.02, 0.07)): b.dreh([[r, 0], [r, 0.006], [0.002, 0.01]], x, 0.085, z, b.ton(0x5a7d38, 0.12), WEICH, 9); b.fein and r > 0.08 and b.fels(0.04, x, 0.12, z, 0xf0dfe4, 0, 0.8, 1, 0)
    for i in range(16 if b.fein else 0): a = b.r(0, 6.28); b.fels(0.05, math.cos(a) * 0.9, 0.08, math.sin(a) * 0.9, b.ton(0x5d7534, 0.2), WEICH, 1.1, 1, 0)

@bau('springbrunnen', 2, (2,))
def springbrunnen(b, s, v):
    b.hof(1.98, PFLASTER, QUADER); b.teil(0.2); b.dreh([[0.9, 0], [0.9, 0.08], [0.84, 0.1], [0.82, 0.32], [0.88, 0.36], [0.88, 0.42], [0.74, 0.42], [0.72, 0.12]], 0, 0.05, 0, STEIN, QUADER, 16); b.dreh([[0.75, 0], [0.002, 0.005]], 0, 0.36, 0, 0x5f8a96, GLAS, 16)
    b.teil(0.5, 0.4); b.dreh([[0.2, 0], [0.2, 0.12], [0.1, 0.18], [0.08, 0.6], [0.14, 0.7], [0.46, 0.82], [0.48, 0.88], [0.42, 0.88], [0.1, 0.8]], 0, 0.1, 0, KANTE, QUADER, 16); b.dreh([[0.43, 0], [0.002, 0.005]], 0, 0.955, 0, 0x6f98a2, GLAS, 16); b.teil(0.7, 0.45); b.dreh([[0.07, 0], [0.05, 0.3], [0.08, 0.36], [0.24, 0.44], [0.25, 0.48], [0.21, 0.48], [0.05, 0.43]], 0, 0.9, 0, KANTE, QUADER, 14); b.dreh([[0.215, 0], [0.002, 0.004]], 0, 1.365, 0, 0x7ba4ad, GLAS, 14); b.dreh([[0.04, 0], [0.03, 0.12], [0.06, 0.18], [0.002, 0.28]], 0, 1.34, 0, KANTE, QUADER, 10)
    b.teil(0.95, 0.2); [b.rohr([[0, 1.6, 0, 0.012], [math.cos(a) * 0.08, 1.95, math.sin(a) * 0.08, 0.013], [math.cos(a) * 0.17, 1.8, math.sin(a) * 0.17, 0.013], [math.cos(a) * 0.23, 1.4, math.sin(a) * 0.23, 0.01]], 0xd8e8ea, GLAS, 5) for a in np.arange(8 if b.fein else 4) / (8 if b.fein else 4) * 2 * PI]; [b.rohr([[math.cos(a) * r, y, math.sin(a) * r, 0.012], [math.cos(a) * (r + 0.09), y - 0.12, math.sin(a) * (r + 0.09), 0.013], [math.cos(a) * (r + 0.13), y - h, math.sin(a) * (r + 0.13), 0.011]], 0xd8e8ea, GLAS, 5) for r, y, h, k in ((0.24, 1.385, 0.42, 6), (0.46, 0.985, 0.6, 10)) for a in np.arange(k if b.fein else 4) / (k if b.fein else 4) * 2 * PI + 0.2]
    [b.kugel(0.075, t * 0.86, 0.13, u * 0.86, KANTE, QUADER) for t in (-1, 1) for u in (-1, 1)]

@bau('denkmal', 2, (2,))
def denkmal(b, s, v):
    b.hof(1.98, PFLASTER, QUADER); y = stufen(b, 1.5, 3, 0.1, STEIN, 0.05, 0.22); b.teil(0.3); b.kasten(0.8, 0.14, 0.8, 0, y + 0.07, 0, KANTE, QUADER, 0.03); pfeiler(b, 0.68, 0.85, 0.68, 0, y + 0.14, 0, HELL, QUADER); b.teil(0.5, 0, 3); b.kasten(0.82, 0.1, 0.82, 0, y + 1.04, 0, KANTE, QUADER, 0.025); b.kasten(0.6, 0.1, 0.6, 0, y + 1.14, 0, KANTE, QUADER, 0.02)
    b.teil(0.6, 0.5); n = 6; g = lambda k: 0.23 - 0.075 * k
    for i in range(n):
        u, o, e = g(i / n), g((i + 1) / n), 2.9 / n; b.teil(0.6 + 0.05 * i, 0.5 if i > 3 else 0, 2)
        for a in range(4): c, q = math.cos(a * PI / 2), math.sin(a * PI / 2); f = lambda x, h, r: (x * c + r * q, y + 1.19 + e * i + h, -x * q + r * c); b.feld([f(-u, 0, u), f(u, 0, u), f(o, e, o), f(-o, e, o)], b.ton(HELL, 0.04), QUADER)
    b.teil(0.95, 0.6); w = g(1); b.netz([(-w, y + 4.09, w), (w, y + 4.09, w), (w, y + 4.09, -w), (-w, y + 4.09, -w), (0, y + 4.42, 0)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], GOLD, METALL, False)
    for a in range(4):
        with b.bei(0, 0, 0, a * PI / 2): b.teil(0.85, 0.4); b.kasten(0.42, 0.44, 0.025, 0, y + 0.58, 0.35, BRONZE, METALL, 0.008); [b.kasten(0.3 - 0.06 * (i % 2), 0.022, 0.012, 0, y + 0.72 - i * 0.075, 0.366, GOLD, METALL, 0) for i in range(4 if b.fein else 0)]; b.rohr([[0.14 * math.cos(q), y + 1.45 + 0.14 * math.sin(q), 0.235, 0.022] for q in np.linspace(-1.2, PI + 1.2, 11)], BRONZE, METALL, 6)
    for a in range(4): x, z = ((0.9, 0.9), (-0.9, 0.9), (-0.9, -0.9), (0.9, -0.9))[a]; u, w = ((0.9, 0.9), (-0.9, 0.9), (-0.9, -0.9), (0.9, -0.9))[(a + 1) % 4]; b.teil(0.8, 0.4); b.dreh([[0.07, 0], [0.05, 0.05], [0.045, 0.36], [0.07, 0.4], [0.002, 0.46]], x, 0.05, z, 0x34383a, METALL, 8); b.rohr([[x + (u - x) * k, 0.42 - 0.14 * math.sin(k * PI), z + (w - z) * k, 0.012] for k in np.linspace(0, 1, 7 if b.fein else 3)], 0x34383a, METALL, 5)

# ---------- Gärten ----------
@bau('ziergarten', 3, (1,))
def ziergarten(b, s, v):
    b.hof(2.94, RASEN, WEICH); b.teil(0.15); [b.kasten(2.9 if t else 0.46, 0.05, 0.46 if t else 2.9, 0, 0.055 + 0.004 * t, 0, KIES, BRUCH, 0.01) for t in (0, 1)]; rundweg(b, 0.62, 0.42, y=0.095)
    for a in (-1, 1):
        for c in (-1, 1):
            beet(b, a * 0.86, c * 0.86, 0.62, 0.62, ((0xc2402f, 0xe9d2d6), (0xe2b13c, 0xe9e2d2), (0x8a5aa8, 0xe9e2d2), (0xd77a3a, 0xe2b13c))[(a + 1) + (c + 1) // 2]); b.teil(0.9, 0.35); n = 7 if b.fein else 3
            for i in range(n): q = 0.32 + i * 1.06 / (n - 1); b.fels(0.12, a * q, 0.16, c * 1.37, b.ton(0x3f5f2a, 0.12), WEICH, 1.2, 2, 0); b.fels(0.12, a * 1.37, 0.16, c * q, b.ton(0x3f5f2a, 0.12), WEICH, 1.2, 2, 0)
            b.teil(0.94, 0.3); [b.fels((0.19, 0.17, 0.14, 0.1)[i], a * 1.33, (0.24, 0.45, 0.63, 0.78)[i], c * 1.33, b.ton(0x38572a, 0.1), WEICH, 1.1, 2, 0) for i in range(4)]
    b.teil(0.4); b.dreh([[0.3, 0], [0.3, 0.1], [0.22, 0.14], [0.2, 0.5], [0.27, 0.56], [0.27, 0.62], [0.002, 0.62]], 0, 0.05, 0, KANTE, QUADER, 12); b.teil(0.75, 0.4); b.dreh([[0.08, 0], [0.06, 0.08], [0.2, 0.2], [0.24, 0.36], [0.2, 0.36]], 0, 0.66, 0, KANTE, QUADER, 14); b.teil(0.9, 0.3); [b.fels(0.1, math.cos(i * 1.26) * 0.12, 1.05 + 0.05 * (i % 2), math.sin(i * 1.26) * 0.12, b.ton(LAUB, 0.15), WEICH, 1, 2, 0) for i in range(5)]; [b.fels(0.04, math.cos(i * 0.9) * 0.18, 1.12 + 0.04 * (i % 3), math.sin(i * 0.9) * 0.18, (0xc2402f, 0xe9d2d6)[i % 2], 0, 1, 1, 0) for i in range(7 if b.fein else 0)]

@bau('park', 4, (1,))
def park(b, s, v):
    b.hof(3.94, RASEN, WEICH); rundweg(b, 1.18, 0.4, sx=1.12); b.teil(0.15); [b.kasten(0.42, 0.05, 0.75, 0, 0.034, t * 1.6, KIES, BRUCH, 0.01) for t in (-1, 1)]
    b.teil(0.5); [b.fels(0.3, x, 0.04, z, 0x4d3c28, M['schlicht'], 0.3, 2, 0) for x, z in ((-1.4, -1.38), (1.42, -1.3), (1.45, 1.42), (0.15, -0.35))]
    bank(b, -0.62, 0.42, 2.4, 0.6); bank(b, 1.62, 0.1, -PI / 2, 0.6); bank(b, -1.62, 0.0, PI / 2, 0.6); beet(b, -1.42, 1.42, 0.7, 0.7); beet(b, 0.35, 0.42, 0.55, 0.4, (0x8a5aa8, 0xe9e2d2)); pfosten(b, -0.42, 1.72, 1.8); pfosten(b, 0.42, -1.72, 1.8)
    for i in range(26 if b.fein else 6): a, q = b.r(0, 6.28), b.r(1.55, 1.85); b.teil(0.9, 0.3); b.fels(b.r(0.06, 0.13), max(-1.85, min(1.85, math.cos(a) * q * 1.1)), 0.1, max(-1.85, min(1.85, math.sin(a) * q * 1.1)), b.ton(LAUB, 0.2), WEICH, 1.0, 2, 0) if abs(math.cos(a)) > 0.3 else None

# ---------- Öffentliche Häuser ----------
@bau('badehaus', 3, (1, 3))
def badehaus(b, s, v):
    b.hof(2.92, 0x978d7b, QUADER if s > 1 else BRUCH); b.sockel(2.3, 1.5, 0.26, 0, -0.5); h = 1.15 if s < 2 else 1.45; b.koerper(2.3, h, 1.5, 0, 0.26, -0.5, giebel=0.72, quer=True); b.sattel(2.3, 1.5, 0.72, 0, 0.26 + h, -0.5, True)
    b.tuer(0, 0.26, 0.26, w=0.5, h=0.82); [b.fenster(x, 0.95, 0.26, 0, 0.26, 0.42, s < 2, s > 1) for x in (-0.82, 0.82)]; [b.fenster(t * 1.15, 0.95, z, t * PI / 2, 0.24, 0.4) for t in (-1, 1) for z in (-0.85, -0.2)]; [b.fenster(x, 0.95, -1.25, PI, 0.24, 0.4) for x in (-0.7, 0, 0.7)]
    b.schornstein(0.8, 0.26 + h + 0.2, -0.8, 0.95, 0.16); b.rauch.append([0.8, 0.26 + h + 1.2, -0.8]); b.schornstein(-0.8, 0.26 + h + 0.2, -0.8, 0.75, 0.13)
    # Waschzuber im Freien, Holzvorrat für den Kessel, Tücher auf der Leine, Schild mit Zuber
    for x, r in ((-0.85, 0.34), (0.95, 0.27)): b.teil(0.75, 0.4); b.dreh([[r * 0.9, 0], [r, 0.36], [r * 0.92, 0.36], [r * 0.85, 0.1]], x, 0.06, 0.82, 0x94683d, HOLZ, 16); b.dreh([[r * 0.9, 0], [0.002, 0.004]], x, 0.34, 0.82, 0x86a9ad, GLAS, 16); [b.dreh([[r * k, 0], [r * k + 0.012, 0.02], [r * k, 0.04]], x, y, 0.82, EISEN, METALL, 16) for y, k in ((0.13, 0.94), (0.3, 0.985))]
    b.teil(0.9, 0.3); [b.fels(b.r(0.04, 0.07), -0.85 + b.r(-0.2, 0.2), 0.36, 0.82 + b.r(-0.2, 0.2), 0xeef2f0, WEICH, 0.7, 1, 0) for _ in range(9 if b.fein else 3)]; b.staemme(1.27, -1.05, PI / 2, 0.7, 2, 0.06)
    [b.stange(x, 0.05, 1.32, x, 0.95, 1.32, 0.026) for x in (-0.35, 0.45)]; b.stange(-0.35, 0.9, 1.32, 0.45, 0.9, 1.32, 0.008, 0xb79c6c, SACK); b.teil(0.94, 0.3); [(b.netz([(x - 0.13, 0.5, 1.35), (x + 0.13, 0.5, 1.35), (x + 0.13, 0.905, 1.33), (x - 0.13, 0.905, 1.33)], [(0, 1, 2, 3)], c, SACK), b.netz([(x - 0.13, 0.5, 1.3), (x + 0.13, 0.5, 1.3), (x + 0.13, 0.905, 1.31), (x - 0.13, 0.905, 1.31)], [(3, 2, 1, 0)], c, SACK)) for x, c in ((-0.16, 0xeae4d6), (0.22, 0x8fb0bd))]
    b.teil(0.9, 0.4); b.stange(0.36, 1.28, 0.26, 0.36, 1.28, 0.6, 0.014, EISEN, METALL); b.kasten(0.03, 0.22, 0.26, 0.36, 1.12, 0.47, 0x3f6a78, HOLZ, 0.01)

@bau('wache', 3, (1, 3))
def wache(b, s, v):
    b.hof(2.92, PFLASTER, QUADER if s > 1 else BRUCH); b.sockel(2.2, 1.5, 0.24, 0.1, -0.5); b.koerper(2.2, 1.1, 1.5, 0.1, 0.24, -0.5, wand=STEINE if s < 2 else None, wm=BRUCH if s < 2 else None); b.koerper(2.28, 0.95, 1.58, 0.1, 1.34, -0.5, 0.4); b.walm(2.28, 1.58, 0.72, 0.1, 2.29, -0.5)
    b.tuer(0.1, 0.24, 0.26, w=0.46, h=0.84, c=0x3e4c5c); [(b.fenster(x, 0.88, 0.26, 0, 0.26, 0.38), b.teil(0.7, 0.3), [b.stange(x + k * 0.065, 0.7, 0.33, x + k * 0.065, 1.07, 0.33, 0.009, EISEN, METALL) for k in (-1, 0, 1)]) for x in (-0.68, 0.88)]; [b.fenster(x, 1.8, 0.3, 0, 0.24, 0.4, s < 2) for x in (-0.68, 0.1, 0.88)]; [b.fenster(0.1 + t * 1.12, y, z, t * PI / 2, 0.22, 0.36) for t in (-1, 1) for z in (-0.85, -0.2) for y in (0.88, 1.8)]; [b.fenster(x, y, -1.28, PI, 0.22, 0.36) for x in (-0.6, 0.1, 0.8) for y in (0.88, 1.8)]
    b.schornstein(0.8, 2.4, -0.8, 0.65, 0.12); laterne(b, -0.3, 1.2, 0.26); laterne(b, 0.5, 1.2, 0.26); schild(b, 0.1, 1.33, 0.32, 0, 0.13)
    with b.bei(-1.05, 0.05, 0.98, 0.35):  # Schilderhaus mit schrägen Streifen in der Farbe der Seite
        b.teil(0.55); [b.feld(P, 0xe8e0cc, BRETT) for P in ([(-0.24, 0, -0.22), (-0.24, 0, 0.22), (-0.24, 1.05, 0.22), (-0.24, 1.05, -0.22)], [(0.24, 0, 0.22), (0.24, 0, -0.22), (0.24, 1.05, -0.22), (0.24, 1.05, 0.22)], [(0.24, 0, -0.22), (-0.24, 0, -0.22), (-0.24, 1.05, -0.22), (0.24, 1.05, -0.22)], [(-0.2, 0.03, -0.2), (0.2, 0.03, -0.2), (0.2, 1.02, -0.2), (-0.2, 1.02, -0.2)])]
        b.teil(0.65); [b.kasten(0.05, 1.05, 0.05, t * 0.22, 0.525, 0.2, 0x5a4630, HOLZ, 0.008) for t in (-1, 1)]; b.teil(0.75, 0.3); [b.netz([(t * 0.246, y, -0.22), (t * 0.246, y + 0.2, 0.22), (t * 0.246, y + 0.36, 0.22), (t * 0.246, y + 0.16, -0.22)], [(0, 1, 2, 3), (3, 2, 1, 0)], TEAM, HOLZ) for t in (-1, 1) for y in (0.08, 0.5)]; b.teil(0.85, 0.5); b.netz([(-0.32, 1.02, 0.3), (0.32, 1.02, 0.3), (0.32, 1.02, -0.3), (-0.32, 1.02, -0.3), (0, 1.36, 0)], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (3, 2, 1, 0)], 0x5d646b, M['schlicht'], False)
    with b.bei(1.02, 0.05, 1.05, -0.3): b.teil(0.75, 0.4); [b.stange(t * 0.3, 0, 0, t * 0.3, 0.62, -0.08, 0.022) for t in (-1, 1)]; b.stange(-0.34, 0.6, -0.08, 0.34, 0.6, -0.08, 0.02); [(b.stange(x, 0.02, 0.14, x, 1.0, -0.14, 0.011, 0x7a5a38, HOLZ), b.dreh([[0.02, 0], [0.03, 0.05], [0.002, 0.16]], x, 0.99, -0.14, 0x9aa0a4, METALL, 6)) for x in (-0.18, 0, 0.18)]
    b.fahne = [0.1, 3.0, -0.5, 0.85]


main()
