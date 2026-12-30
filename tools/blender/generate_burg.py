"""Begehbare Burg: Burgmauer mit Wehrgang, Zinnen, Treppe, Türme und Torhaus als Einzelteile, das Spiel setzt sie zusammen.

Aufruf: blender -b --factory-startup -P tools/blender/generate_burg.py -- <teil> [--schau]
Baukasten und Ausgabe stammen aus generate_grund.py. HOCH muss zu BURGWERT.hoch in src/sim/burg.js passen.
"""
import os
_hier = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_hier, 'generate_grund.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_hier, 'generate_grund.py'), 'exec'))  # alles bis auf den Aufruf

HOCH, TIEF = 2.1, 0.7
WAND, STEIN, KRONE, GRAU = 0xa2968a, 0xb4a998, 0xc4baa6, 0x5a5854

class Fern(Haus):
    """Baukasten der Fernstufe: Kästen ohne Fasen, kleine Zierteile entfallen"""
    def __init__(self, seed, stil): super().__init__(seed, False, stil)
    def kasten(self, w, h, d, x, y, z, c, m=0, fase=0, **k):
        if max(w, h, d) > 0.24: super().kasten(w, h, d, x, y, z, c, m, 0, **k)
    def dreh(self, prof, x, y, z, c, m=0, seg=14, **k): super().dreh(prof, x, y, z, c, m, min(seg, 14), **k)
def quader(b, L, y0, y1, w, x, z, ry=0, reihe=0.3, c=STEIN):
    """Einzelne vorstehende Quader auf einer Wandfläche, damit große Flächen nicht glatt wirken"""
    if not b.fein: return
    with b.bei(x, 0, z, ry):
        n = int((y1 - y0) / reihe)
        for i in range(n):
            q = -L / 2 + b.r(0.06, 0.3)
            while q < L / 2 - 0.2:
                g = b.r(0.16, 0.3)
                if b.r() < 0.45: b.kasten(g, reihe * 0.72, 0.035, q + g / 2, y0 + (i + 0.5) * reihe, w, b.ton(c, 0.12), QUADER, 0.014)
                q += g + b.r(0.05, 0.25)
def platten(b, w, d, y, x=0, z=0, n=4):
    """Laufbelag des Wehrgangs"""
    if not b.fein: b.kasten(w, 0.05, d, x, y - 0.025, z, 0xb1a693, QUADER); return
    for i in range(n):
        for k in range(n): b.kasten(w / n - 0.012, 0.05, d / n - 0.012, x + (i + 0.5 - n / 2) * w / n, y - 0.025 + b.r(-0.006, 0.006), z + (k + 0.5 - n / 2) * d / n, b.ton(0xb1a693, 0.1), QUADER, 0.008)

def kern(b):
    b.teil(0); h = HOCH + TIEF - 0.04; b.kasten(1.0, h, 1.0, 0, h / 2 - TIEF, 0, WAND, BRUCH, 0); platten(b, 1.0, 1.0, HOCH)
def seite(b):
    """Außenhaut einer freien Seite, Fläche nach +z: Sockel, Quader, Kragsteine"""
    b.teil(0); b.kasten(1.0, 0.5 + TIEF, 0.07, 0, (0.5 - TIEF) / 2, 0.53, b.ton(STEIN, 0.05), BRUCH, 0.02); b.kasten(1.0, 0.06, 0.1, 0, 0.52, 0.52, KRONE, QUADER, 0.02)
    quader(b, 1.0, 0.6, HOCH - 0.3, 0.5, 0, 0); b.kasten(1.0, 0.09, 0.14, 0, HOCH - 0.13, 0.54, KRONE, QUADER, 0.02)
    for x in (-0.33, 0, 0.33): b.kasten(0.11, 0.17, 0.12, x, HOCH - 0.25, 0.54, b.ton(STEIN, 0.08), QUADER, 0.025)
def zinne(b, w=0.5, z=0.52):
    """Halbe Seite Brustwehr, Mitte im Ursprung, Fläche nach +z"""
    b.teil(0); b.kasten(w, 0.3, 0.14, 0, HOCH + 0.13, z, b.ton(WAND, 0.05), BRUCH, 0.012); b.kasten(w * 0.56, 0.36, 0.14, 0, HOCH + 0.44, z, b.ton(WAND, 0.07), BRUCH, 0.02)
    b.kasten(w * 0.62, 0.055, 0.2, 0, HOCH + 0.64, z, KRONE, QUADER, 0.018); [b.kasten(w * 0.2, 0.045, 0.18, t * w * 0.4, HOCH + 0.3, z, KRONE, QUADER, 0.012) for t in (-1, 1)]
def schraeg(b):
    """Halbe Brücke über die Ecke zum schräg angrenzenden Stück, entlang +z"""
    b.teil(0); h = HOCH + TIEF - 0.05; b.kasten(0.86, h, 0.42, 0, h / 2 - TIEF - 0.012, 0.497, WAND, BRUCH, 0); b.kasten(0.7, 0.04, 0.42, 0, HOCH - 0.026, 0.497, b.ton(0xb1a693, 0.05), QUADER, 0)
    for t in (-1, 1): b.kasten(0.13, 0.3, 0.3, t * 0.42, HOCH + 0.13, 0.557, b.ton(WAND, 0.05), BRUCH, 0.012); b.kasten(0.13, 0.36, 0.2, t * 0.42, HOCH + 0.44, 0.607, b.ton(WAND, 0.05), BRUCH, 0.02); b.kasten(0.19, 0.055, 0.22, t * 0.42, HOCH + 0.64, 0.597, KRONE, QUADER, 0.018)
def teile_burgmauer(): yield 'stein_kern', kern; yield 'stein_seite', seite; yield 'stein_zinne', zinne; yield 'stein_schraeg', schraeg
def rundherum(b, f, seiten):
    for r in seiten:
        with b.bei(0, 0, 0, r * PI / 2): f(b)
def zinnen(b, seiten):
    for r in seiten:
        with b.bei(0, 0, 0, r * PI / 2):
            for t in (-0.25, 0.25):
                with b.bei(t, 0, 0): zinne(b)
def bild_burgmauer(b):
    for x in (-1, 0, 1):
        with b.bei(x, 0, 0): S = [0, 2] + ([1] if x == 1 else []) + ([3] if x == -1 else []); kern(b); rundherum(b, seite, S); zinnen(b, S)

def treppe(b):
    """Zwei Felder lang: Wand bei z = -1, Fuß bei z = 1"""
    b.teil(0); n = round(HOCH / 0.19)
    for i in range(n): h = HOCH * (n - i) / n; b.kasten(0.8, h + TIEF, 2 / n, 0, (h - TIEF) / 2, -1 + (i + 0.5) * 2 / n, WAND, BRUCH, 0); b.kasten(0.84, 0.06, 2 / n + 0.035, 0, h - 0.028, -1 + (i + 0.5) * 2 / n + 0.012, b.ton(KRONE, 0.07), QUADER, 0.012)
    for t in (-1, 1):
        for i in range(5): z = -0.8 + i * 0.4; h = HOCH * (1 - (z + 1) / 2) + 0.2; b.kasten(0.12, h + TIEF, 0.4, t * 0.46, (h - TIEF) / 2, z, b.ton(WAND, 0.05), BRUCH, 0.01); b.kasten(0.17, 0.06, 0.42, t * 0.46, h + 0.02, z, KRONE, QUADER, 0.015)
        b.kasten(0.2, 0.52 + TIEF, 0.2, t * 0.46, (0.52 - TIEF) / 2, 1.0, b.ton(STEIN, 0.05), QUADER, 0.03); b.kasten(0.25, 0.07, 0.25, t * 0.46, 0.55, 1.0, KRONE, QUADER, 0.02); quader(b, 1.0, 0.2, 1.1, 0, t * 0.515, -0.5, PI / 2)
def teile_treppe(): yield 'stein_treppe', treppe
def bild_treppe(b):
    with b.bei(0, 0, 0.6): treppe(b)
    with b.bei(0, 0, -0.9): bild_burgmauer(b)

E2 = 0.76  # halbe Breite der Türme
def scharte(b, y, z, ry=0):
    with b.bei(0, 0, 0, ry): b.kasten(0.07, 0.42, 0.03, 0, y, z, 0x120e0b, 0, 0); b.kasten(0.2, 0.06, 0.05, 0, y + 0.25, z, KRONE, QUADER, 0.012); b.kasten(0.2, 0.06, 0.06, 0, y - 0.25, z, KRONE, QUADER, 0.012)
def eckturm(b, dach=True):
    b.teil(0); h = HOCH + TIEF - 0.02; b.kasten(2 * E2, h, 2 * E2, 0, h / 2 - TIEF, 0, WAND, BRUCH, 0); platten(b, 2 * E2, 2 * E2, HOCH + 0.02, n=5)
    for a in (-1, 1):
        for c in (-1, 1): [b.kasten(0.24 if i % 2 else 0.34, 0.27, 0.34 if i % 2 else 0.24, a * (E2 - (0.09 if i % 2 else 0.14)), 0.14 + i * 0.29, c * (E2 - (0.14 if i % 2 else 0.09)), b.ton(KRONE, 0.09), QUADER, 0.02) for i in range(round(HOCH / 0.3))]
    for r in range(4):
        with b.bei(0, 0, 0, r * PI / 2): b.kasten(2 * E2 + 0.08, 0.5 + TIEF, 0.08, 0, (0.5 - TIEF) / 2, E2 + 0.02, STEIN, BRUCH, 0.02); quader(b, 1.0, 0.6, HOCH - 0.3, E2, 0, 0); b.kasten(2 * E2 + 0.16, 0.09, 0.14, 0, HOCH - 0.12, E2 + 0.02, KRONE, QUADER, 0.02)
        if dach: scharte(b, HOCH - 0.8, E2 + 0.01, r * PI / 2)
    if dach:
        for a in (-1, 1):
            for c in (-1, 1): b.kasten(0.2, 1.62, 0.2, a * (E2 - 0.09), HOCH + 0.8, c * (E2 - 0.09), b.ton(STEIN, 0.05), QUADER, 0.02)
        b.teil(0.5)
        for t in (-1, 1): b.kasten(2 * E2 + 0.08, 0.13, 0.13, 0, HOCH + 1.66, t * (E2 - 0.09), 0x6b4a2c, HOLZ, 0.015); b.kasten(0.13, 0.13, 2 * E2 + 0.08, t * (E2 - 0.09), HOCH + 1.66, 0, 0x6b4a2c, HOLZ, 0.015)
        alt = b.s; b.s = dict(STIL[2], dach=0x59636d, dm='schiefer'); b.walm(2 * E2 + 0.05, 2 * E2 + 0.05, 1.25, 0, HOCH + 1.72, 0, 0.16, first=0.01); b.s = alt
def turmzinne(b):
    """Ganze Turmseite: drei Zinnen zwischen den Eckpfeilern, Fläche nach +z"""
    for t in (-0.42, 0, 0.42):
        with b.bei(t, 0, 0): zinne(b, 0.42, E2)
def rundturm(b):
    b.teil(0); r = 0.86; b.dreh([[r + 0.12, -TIEF], [r + 0.08, 0.45], [r, 0.55], [r - 0.02, HOCH - 0.32], [r + 0.08, HOCH - 0.12], [r + 0.08, HOCH + 0.01], [0.002, HOCH + 0.02]], 0, 0, 0, WAND, BRUCH, 28); b.dreh([[r + 0.13, 0.46], [r + 0.13, 0.53], [r + 0.02, 0.57]], 0, 0, 0, KRONE, QUADER, 28)
    b.dreh([[r + 0.13, HOCH - 0.15], [r + 0.13, HOCH - 0.05], [r, HOCH - 0.02]], 0, 0, 0, KRONE, QUADER, 28)
    for i in range(16):
        a = (i + 0.5) / 16 * 2 * PI; b.kasten(0.1, 0.2, 0.13, math.sin(a) * (r + 0.03), HOCH - 0.27, math.cos(a) * (r + 0.03), b.ton(STEIN, 0.08), QUADER, 0.02, ry=a)
        for k in range(round(HOCH / 0.42)):
            if b.r() < 0.45: q = a + b.r(-0.12, 0.12); b.kasten(b.r(0.16, 0.26), 0.2, 0.06, math.sin(q) * (r - 0.015), 0.72 + k * 0.24, math.cos(q) * (r - 0.015), b.ton(STEIN, 0.12), QUADER, 0.014, ry=q)
    for i in range(4): scharte(b, HOCH - 0.8, r + 0.01, (i + 0.5) * PI / 2)
def rundzinne(b):
    """Viertel der runden Brustwehr, Mitte nach +z, Öffnungen bleiben an den vier Seiten frei, wo die Mauer anschließt"""
    r = 0.87
    for i in range(4):
        with b.bei(0, 0, 0, (i - 1.5) / 4 * PI / 2): zinne(b, 0.345, r)
def kanonen(b):
    """Vier Rohre in Scharten unter der Plattform"""
    y = HOCH - 0.68
    for r in range(4):
        with b.bei(0, 0, 0, r * PI / 2):
            b.teil(0.6); b.kasten(0.4, 0.34, 0.04, 0, y, E2 + 0.005, 0x120e0b, 0, 0); [b.kasten(0.09, 0.42, 0.1, t * 0.24, y, E2 + 0.02, KRONE, QUADER, 0.02) for t in (-1, 1)]; b.kasten(0.6, 0.1, 0.12, 0, y + 0.24, E2 + 0.02, KRONE, QUADER, 0.02); b.kasten(0.6, 0.08, 0.14, 0, y - 0.22, E2 + 0.02, KRONE, QUADER, 0.02)
            b.dreh([[0.1, 0], [0.085, 0.3], [0.08, 0.34], [0.105, 0.38], [0.105, 0.43], [0.06, 0.43], [0.055, 0.2], [0.002, 0.2]], 0, y, E2 - 0.1, 0x3c3d40, METALL, 14, rx=PI / 2)
def teile_burgturm(): yield 'stein_eckturm', eckturm; yield 'stein_turmzinne', turmzinne; yield 'stein_rundturm', rundturm; yield 'stein_rundzinne', rundzinne; yield 'stein_kanonenturm', lambda b: (eckturm(b, False), kanonen(b))
def bild_burgturm(b):
    with b.bei(-1.9, 0, 0): eckturm(b); rundherum(b, turmzinne, range(4))
    with b.bei(0.1, 0, 0): rundturm(b); rundherum(b, rundzinne, range(4))
    with b.bei(2.1, 0, 0): eckturm(b, False); kanonen(b); rundherum(b, turmzinne, range(4))

def torhaus(b, L):
    """Drei Felder entlang x, Durchfahrt in der Mitte, Wehrgang darüber. Schildwand mit Schlitz für das Fallgatter auf +z"""
    w = L / 3 + 0.16; x = L / 2 - (L - w) / 4; p = (L - w) / 2; T = 0.62; H = HOCH + 1.75; b.teil(0)
    for t in (-1, 1):
        h = HOCH + TIEF - 0.04; b.kasten(p, h, 1.1, t * x, h / 2 - TIEF, 0, WAND, BRUCH, 0); b.kasten(p + 0.06, 0.5 + TIEF, 1.24, t * x, (0.5 - TIEF) / 2, 0, STEIN, BRUCH, 0.03)
        for r in (0, PI): quader(b, p, 0.6, HOCH - 0.3, 0.55, t * x, 0, r)
        for i in range(round(HOCH / 0.35)): b.kasten(0.12, 0.27, 0.2 if i % 2 else 0.3, t * (w / 2 + 0.03), 0.14 + i * 0.29, 0.5, b.ton(KRONE, 0.09), QUADER, 0.02); b.kasten(0.12, 0.27, 0.2 if i % 2 else 0.3, t * (w / 2 + 0.03), 0.14 + i * 0.29, -0.5, b.ton(KRONE, 0.09), QUADER, 0.02)
    b.kasten(w, 0.24, 1.1, 0, HOCH - 0.16, 0, WAND, BRUCH, 0)
    for z in (-0.56, 0.72): [b.kasten(w / 7 - 0.012, 0.24, 0.1, (i - 3) * w / 7, HOCH - 0.2 - abs(i - 3) ** 2 * 0.012, z, b.ton(KRONE, 0.08), QUADER, 0.018, rz=-(i - 3) * 0.07) for i in range(7)]
    n = 8; [b.kasten(L / n - 0.012, 0.05, 1.1, (i + 0.5 - n / 2) * L / n, HOCH - 0.025, 0, b.ton(0xb1a693, 0.1), QUADER, 0.008) for i in range(n)]
    # Schildwand: zwei Schalen, dazwischen läuft das Gatter; unten zwei Führungen
    for z in (T - 0.06, T + 0.1):  # in Feldern, damit die Verschattung an genügend Punkten sitzt
        k = round(L * 1.9); [b.kasten(L * 0.86 / k, (H - HOCH) / 4, 0.07, (i + 0.5 - k / 2) * L * 0.86 / k, HOCH + (j + 0.5) * (H - HOCH) / 4, z, WAND, BRUCH, 0) for i in range(k) for j in range(4)]
    for t in (-1, 1): [b.kasten((L * 0.86 - w) / 2, HOCH / 4, 0.03, t * (L * 0.43 + w / 2) / 2, (j + 0.5) * HOCH / 4, T + 0.13, WAND, BRUCH, 0) for j in range(4)]; quader(b, (L * 0.86 - w) / 2 - 0.2, 0.3, HOCH - 0.2, T + 0.14, t * (L * 0.43 + w / 2) / 2, 0)
    for t in (-1, 1):
        b.kasten(L * 0.43 - w / 2, H - HOCH, 0.1, t * (L * 0.43 + w / 2) / 2, (H + HOCH) / 2, T + 0.02, WAND, BRUCH, 0); b.kasten((L * 0.86 - w) / 2, HOCH + TIEF, 0.2, t * (L * 0.43 + w / 2) / 2, (HOCH - TIEF) / 2, T + 0.03, WAND, BRUCH, 0.01)
        b.dreh([[0.22, -TIEF], [0.2, 0.4], [0.18, H - 0.1], [0.24, H + 0.02], [0.24, H + 0.14], [0.002, H + 0.14]], t * L * 0.43, 0, T + 0.02, b.ton(WAND, 0.04), BRUCH, 16); b.dreh([[0.27, 0], [0.002, 0.42]], t * L * 0.43, H + 0.14, T + 0.02, 0x59636d, M['schlicht'], 16)
        with b.bei(t * w * 0.62, 0, 0): scharte(b, HOCH + 0.75, T + 0.145)
        laterne(b, t * (w / 2 + 0.16), 1.45, T + 0.16)
    b.kasten(L * 0.86, 0.09, 0.32, 0, HOCH + 0.12, T + 0.03, KRONE, QUADER, 0.02); b.kasten(L * 0.86, 0.09, 0.3, 0, H - 0.05, T + 0.02, KRONE, QUADER, 0.02); m = round(L * 0.86 / 0.36)
    for i in range(m): b.kasten(0.2, 0.3, 0.2, (i + 0.5 - m / 2) * L * 0.86 / m, H + 0.14, T + 0.02, b.ton(WAND, 0.07), BRUCH, 0.02); b.kasten(0.24, 0.05, 0.25, (i + 0.5 - m / 2) * L * 0.86 / m, H + 0.31, T + 0.02, KRONE, QUADER, 0.014)
    for i in range(round(L / 0.5)):  # Brustwehr zur Hofseite
        with b.bei((i + 0.5) * L / round(L / 0.5) - L / 2, 0, 0, PI): zinne(b, L / round(L / 0.5), 0.56)
    # Winde für das Gatter an der Schildwand
    b.teil(0.5); [b.kasten(0.07, 0.5, 0.07, t * 0.28, HOCH + 0.25, T - 0.16, 0x6b4a2c, HOLZ, 0.01) for t in (-1, 1)]; b.rohr([[-0.36, HOCH + 0.46, T - 0.16, 0.055], [0.36, HOCH + 0.46, T - 0.16, 0.055]], 0x86623e, HOLZ, 10); b.rohr([[0.4, HOCH + 0.46, T - 0.16, 0.014], [0.4, HOCH + 0.62, T - 0.16, 0.014]], GRAU, METALL, 6)
def gatter(b, w):
    """Fallgatter: Ursprung unten in der Mitte, wird im Spiel gehoben"""
    b.teil(0); n = round(w / 0.17); h = HOCH - 0.38
    for i in range(n): x = (i + 0.5 - n / 2) * w / n; b.kasten(0.05, h, 0.045, x, 0.12 + h / 2, 0, b.ton(0x6b4a2c, 0.1), HOLZ, 0.008); b.dreh([[0.002, 0], [0.034, 0.12], [0.03, 0.16]], x, 0.02, 0, GRAU, METALL, 6)
    for k in range(int((HOCH - 0.4) / 0.24)): b.kasten(w, 0.05, 0.03, 0, 0.28 + k * 0.24, 0.02, b.ton(0x74532f, 0.08), HOLZ, 0.008); [b.kasten(0.03, 0.03, 0.02, (i + 0.5 - n / 2) * w / n, 0.28 + k * 0.24, 0.045, GRAU, METALL, 0) for i in range(n)]
def teile_burgtor():
    for L, k in ((3.0, 'gerade'), (4.243, 'schraeg')): yield f'stein_{k}', lambda b, L=L: torhaus(b, L); yield f'gatter_{k}', lambda b, L=L: gatter(b, L / 3 + 0.2)
def bild_burgtor(b):
    torhaus(b, 3.0)
    with b.bei(0, 0.75, 0.64): gatter(b, 1.2)
# ---------- Hohe Burgmauer: dieselben Teile mit höherem Wehrgang, dazu die Stiege vom gewöhnlichen hinauf ----------
HOCH2 = 2.9  # muss zu BURGWERT.hoeher in src/sim/burg.js passen
def hoeher(f):
    def bau(b):
        global HOCH
        alt, HOCH = HOCH, HOCH2
        try: f(b)
        finally: HOCH = alt
    return bau
def stiege(b):
    """Steht auf dem gewöhnlichen Wehrgang und führt von der Mitte des Stücks (z = 0) zur hohen Mauer (z = 0,5)"""
    b.teil(0); n = 5; H = HOCH2 - HOCH
    for i in range(n): h = H * (i + 1) / n; b.kasten(0.62, h + 0.04, 0.1, 0, HOCH + h / 2 - 0.02, 0.05 + i * 0.1, WAND, BRUCH, 0); b.kasten(0.66, 0.045, 0.125, 0, HOCH + h - 0.02, 0.045 + i * 0.1, b.ton(KRONE, 0.07), QUADER, 0.01)
    for t in (-1, 1): b.kasten(0.1, H + 0.12, 0.16, t * 0.36, HOCH + (H + 0.12) / 2, 0.42, b.ton(WAND, 0.05), BRUCH, 0.012); b.kasten(0.15, 0.05, 0.2, t * 0.36, HOCH + H + 0.13, 0.42, KRONE, QUADER, 0.012); b.kasten(0.1, H * 0.55, 0.2, t * 0.36, HOCH + H * 0.275, 0.25, b.ton(WAND, 0.05), BRUCH, 0.012)
def teile_hochmauer():
    for n, f in (('kern', kern), ('seite', seite), ('zinne', zinne), ('schraeg', schraeg), ('treppe', treppe), ('eckturm', eckturm), ('turmzinne', turmzinne), ('rundturm', rundturm), ('rundzinne', rundzinne), ('kanonenturm', lambda b: (eckturm(b, False), kanonen(b)))): yield 'stein_' + n, hoeher(f)
    yield 'stein_stiege', stiege
def bild_hochmauer(b):
    hoeher(bild_burgmauer)(b)
def teile_hochtor():
    for n, f in teile_burgtor(): yield n, hoeher(f)
def bild_hochtor(b): hoeher(bild_burgtor)(b)
# ---------- Niedrige Steinmauer: Trockenmauer in Brusthöhe ----------
def niederpfosten(b):
    b.teil(0); b.kasten(0.5, 0.72 + TIEF, 0.5, 0, (0.72 - TIEF) / 2, 0, 0x9c9184, BRUCH, 0.03)
    for i in range(3): [b.kasten(0.2 if i % 2 else 0.26, 0.2, 0.26 if i % 2 else 0.2, a * 0.17, 0.13 + i * 0.22, c * 0.17, b.ton(STEIN, 0.12), QUADER, 0.025) for a in (-1, 1) for c in (-1, 1)]
    b.kasten(0.6, 0.1, 0.6, 0, 0.77, 0, b.ton(KRONE, 0.06), QUADER, 0.03)
def niederstueck(b):
    """Halbes Verbindungsstück entlang +z, Länge 0,5"""
    b.teil(0); b.kasten(0.34, 0.66 + TIEF, 0.52, 0, (0.66 - TIEF) / 2, 0.25, 0x968b7e, BRUCH, 0)
    for a in (-1, 1):
        for k in range(3):
            z = 0.02
            while z < 0.44: g = min(b.r(0.12, 0.2), 0.5 - z); b.kasten(0.07, 0.19, g - 0.012, a * (0.175 + b.r(0, 0.02)), 0.11 + k * 0.215, z + g / 2, b.ton(STEIN, 0.14), QUADER, 0.022) if b.fein else None; z += g
    for i in range(3): b.kasten(0.44 + b.r(-0.03, 0.03), 0.09, 0.155, b.r(-0.012, 0.012), 0.7 + b.r(-0.008, 0.012), 0.085 + i * 0.165, b.ton(KRONE, 0.09), QUADER, 0.025)
def teile_niedermauer(): yield 'stein_pfosten', niederpfosten; yield 'stein_stueck', niederstueck
def bild_niedermauer(b):
    for x in (-1, 0, 1):
        with b.bei(x, 0, 0):
            niederpfosten(b)
            for r in (1, -1):
                if x * r < 1:
                    with b.bei(0, 0, 0, r * PI / 2): niederstueck(b)
def gezeigt(f, g):
    def bild(b): f(b); rundherum(b, g, (0, 1, 2, 3))
    return bild
BILDER_DAZU = {'burgturm': {'eck': gezeigt(eckturm, turmzinne), 'rund': gezeigt(rundturm, rundzinne), 'kanone': gezeigt(lambda b: (eckturm(b, False), kanonen(b)), turmzinne)}}
TEILE = {'burgmauer': (teile_burgmauer, bild_burgmauer), 'treppe': (teile_treppe, bild_treppe), 'burgturm': (teile_burgturm, bild_burgturm), 'burgtor': (teile_burgtor, bild_burgtor), 'hochmauer': (teile_hochmauer, bild_hochmauer), 'hochtor': (teile_hochtor, bild_hochtor), 'niedermauer': (teile_niedermauer, bild_niedermauer)}
def einzelteile(name):
    """Wie in generate_grund.py, dazu eigene Ansichten für die Symbole der Türme"""
    teile, bild = TEILE[name]; O = []; zahl = {}
    for n, f in teile():
        for fein in (True, False) if name not in ('burgtor', 'hochtor') else (True,): k = n if fein else n + '_b'; b = Haus(sum(map(ord, n)), True, 2) if fein else Fern(sum(map(ord, n)), 2); f(b); o = fertig(b, k, fein, 1); O.append(o); zahl[k] = lib.dreiecke(o)
    pfad = os.path.join(lib.MODELLE, 'gebaeude', name + '.glb'); gr = lib.ausgeben(O, pfad); lib.melden('modell', name, netze=len(O), dreiecke=zahl, bytes=gr, bewegt=0)
    G = []
    for k, f in {'2': bild, **BILDER_DAZU.get(name, {})}.items(): b = Haus(5, True, 2); f(b); G.append(fertig(b, k + '_a', True, 2))
    [lib.bekleide(o) for o in (*G, *O)]; [setattr(o, 'hide_render', o is not G[0]) for o in (*G, *O)]; bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12
    P = [lib.schau((0, 1.4, 0), 15, a, n, os.path.join(lib.BILDER, 'buildings', f'_{name}_{k}.png'), 480, 400, 60) for k, (a, n) in enumerate(((0.5, 0.35), (2.6, 0.55)))]; lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 2)
    for k, o in enumerate(O + G[1:]): o.hide_render = False; o.location.x += 5 + k * 3
    haus.sichern(os.path.join(lib.QUELLEN, 'buildings', name + '.blend'))
haupt = main
def main():
    A = lib.argumente(); name = [a for a in A if not a.startswith('--')][0]
    if '--schau' in A: schau(name)
    else: haupt()
def schau(name):
    lib.leer(); b = Haus(5, True, 2); TEILE[name][1](b); g = fertig(b, '2_a', True, 2); print('ZAHL', lib.dreiecke(g)); lib.bekleide(g); bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12
    P = [lib.schau((0, 1.4, 0), 15, a, n, os.path.join(lib.BILDER, 'buildings', f'_{name}_{k}.png'), 640, 520, 60) for k, (a, n) in enumerate(((0.5, 0.35), (2.6, 0.55)))]; lib.tafel(P, os.path.join(lib.BILDER, 'buildings', f'_schau_{name}.jpg'), 2)


main()
