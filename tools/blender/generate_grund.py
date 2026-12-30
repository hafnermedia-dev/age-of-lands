"""Grundgebäude: Wohnhäuser, Stadtzentrum, Markt, Militär, Felder, Handelsposten, Mauer und Tor.

Aufruf: blender -b --factory-startup -P tools/blender/generate_grund.py -- <gebäude> [--schau]
Namen der Netze wie in generate_buildings.py: <Stil>_a nah, <Stil>_b fern, <Stil>_t0 … beweglich. Wohnhäuser haben je Stil mehrere Gestalten: <Stil>v<Gestalt>_a.
"""
import os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, GLAS, TEAM
import haus
from haus import *

PI = math.pi
BAU = {}  # name: (Größe, Stile, Gestalten, Funktion)
def bau(name, s, stile, gestalten=1):
    def f(fn): BAU[name] = (s, stile, gestalten, fn); return fn
    return f


class Grund(Haus):
    """Vor runden Blockbaustämmen sitzen Türen und Fenster weiter vorn, sonst verschwinden sie dahinter"""
    def __init__(self, seed, fein, stil): super().__init__(seed, fein, stil); self.vor = 0.1 if stil == 0 else 0.0; self.fahne = None
    def _vor(self, x, z, ry): return x + math.sin(ry) * self.vor, z + math.cos(ry) * self.vor
    def fenster(self, x, y, z, ry=0, *a, **k): x, z = self._vor(x, z, ry); super().fenster(x, y, z, ry, *a, **k)
    def tuer(self, x, y, z, ry=0, *a, **k): x, z = self._vor(x, z, ry); super().tuer(x, y, z, ry, *a, **k)
    def tor(self, x, y, z, ry=0, *a, **k): x, z = self._vor(x, z, ry); super().tor(x, y, z, ry, *a, **k)
    def zaun(self, P, h=0.42):
        """Eckpfosten nur einmal: zwei ineinander würden beim Verschatten schwarz"""
        for i, (p, q) in enumerate(zip(P, P[1:])): L = math.hypot(q[0] - p[0], q[1] - p[1]); k = 0.62 / L if i and L > 0.8 else 0.12 / L if i else 0; super().zaun([(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k), q], h)


# ---------- Bausteine ----------
def huette(b, w, d, h, x=0, z=0, dh=None, quer=False, ph=0.12, y=0.2):
    dh = dh or (d if quer else w) * 0.45; b.sockel(w, d, 0.2, x, z); b.koerper(w, h, d, x, y, z, ph, giebel=dh, quer=quer); b.sattel(w, d, dh, x, y + h, z, quer); return y + h + dh

def fenster_rundum(b, w, d, ebenen, nv, ns, x=0, z=0, ww=0.24, wh=0.36, laden=False, tx=None, bogen=False, seiten=(1, 1, 1, 1)):
    """Fenster auf vier Seiten (vorn, rechts, hinten, links); im Erdgeschoss bleibt der Platz der Tür tx frei"""
    for i, y in enumerate(ebenen):
        for nz, n, br, tief, an in ((0, nv, w, d, seiten[0]), (1, ns, d, w, seiten[1]), (2, nv, w, d, seiten[2]), (3, ns, d, w, seiten[3])):
            if not an: continue
            for k in range(n):
                q = (k - (n - 1) / 2) * br / n
                if nz == 0 and i == 0 and tx is not None and abs(q + x - tx) < 0.46: continue
                if nz == 0: b.fenster(x + q, y, z + tief / 2, 0, ww, wh, laden, bogen)
                elif nz == 2: b.fenster(x + q, y, z - tief / 2, PI, ww, wh, False, bogen)
                else: t = 1 if nz == 1 else -1; b.fenster(x + t * tief / 2, y, z + q, t * PI / 2, ww, wh, False, bogen)

def gaube(b, x, y, z, w=0.42, h=0.42, tief=0.6, ry=0):
    with b.bei(x, y, z, ry): b.teil(0.8, 0.55, 2); b.kasten(w, h, tief, 0, h / 2, -tief / 2, b.s['wand'], b.s['wm'], 0.01); b.fenster(0, h * 0.52, 0, 0, w * 0.5, h * 0.62); b.sattel(w, tief, w * 0.42, 0, h, -tief / 2, ueber=0.07, ph=0.86)

def mansarde(b, w, d, h, x, y, z, ein=0.26, ph=0.7):
    """Steiler unterer Dachteil, flacher Walm darüber"""
    with b.bei(x, y, z):
        a, c, u, v, k = w / 2 + 0.12, d / 2 + 0.12, w / 2 - ein, d / 2 - ein, h * 0.68
        for P in (((a, 0, c), (a, 0, -c), (u, k, -v), (u, k, v)), ((-a, 0, -c), (-a, 0, c), (-u, k, v), (-u, k, -v)), ((-a, 0, c), (a, 0, c), (u, k, v), (-u, k, v)), ((a, 0, -c), (-a, 0, -c), (-u, k, -v), (u, k, -v))): b._deck(*P, ph)
        b.teil(ph + 0.12, 0, 3)
        for t in (-1, 1): b.kasten(2 * u + 0.12, 0.06, 0.07, 0, k, t * v, b.s['zier'], QUADER, 0.012); b.kasten(0.07, 0.06, 2 * v + 0.12, t * u, k, 0, b.s['zier'], QUADER, 0.012)
    b.walm(w - 2 * ein, d - 2 * ein, h * 0.36, x, y + k, z, 0.02, ph + 0.1)

def kegeldach(b, r, h, x, y, z, ph=0.72, n=None):
    """Kegeldach in Reihen, jede steht über die untere hinaus"""
    n = n or max(4, int(h / 0.17)); n = n if b.fein else 4; art = b.s['dm']; m = {'stroh': STROH, 'ziegel': TON, 'schiefer': M['schlicht'], 'blech': METALL}[art]; d = {'stroh': 0.06, 'ziegel': 0.03, 'schiefer': 0.02, 'blech': 0.012}[art]
    for i in range(n): a, e = i / n, (i + 1) / n; b.teil(ph + 0.14 * a, 0.35 + 0.5 * b.R.random() if i % 3 == 1 else 0, 1); b.dreh([[r * (1 - a) + d, h * a - d], [r * (1 - a) + d, h * a + d * 0.4], [max(0.012, r * (1 - e) + d * 0.2), h * e + 0.01]], x, y, z, b.ton(b.s['dach'], 0.09), m, 18)
    b.teil(ph + 0.16, 0.6, 1); b.kugel(0.06, x, y + h + 0.03, z, b.s['dach'], m)

def rundturm(b, r, h, x, z, dach, y=0.1, fenster=(), wand=None, wm=None, ph=0.14):
    c = wand or b.s['wand']; m = b.s['wm'] if wm is None else wm; L = 4
    for i in range(L): b.teil(ph + 0.3 * i / L, 0.7 if i == L - 1 else 0, 2); b.dreh([[r, h * i / L], [r, h * (i + 1) / L]], x, y, z, c, m, 18)
    b.teil(ph + 0.32, 0, 3)
    for q in (0.0, h): b.dreh([[r, -0.06], [r + 0.06, -0.03], [r + 0.07, 0.03], [r, 0.06]], x, y + q, z, b.s['zier'], QUADER if b.stil > 1 else HOLZ, 18)
    for a, q in fenster: b.fenster(x + math.sin(a) * r * 0.985, y + q, z + math.cos(a) * r * 0.985, a, 0.17, 0.32)
    if dach: kegeldach(b, r + 0.13, dach, x, y + h, z)

def treppengiebel(b, w, h, x, y, z, ry=0, n=5):
    """Abgetreppter Giebel, steht vor dem Satteldach"""
    with b.bei(x, y, z, ry):
        for i in range(n):
            q = w * (1 - i / n) + 0.12; k = h / n * 1.12; b.teil(0.55 + 0.05 * i, 0.55 if i > n - 3 else 0, 2); b.kasten(q, k, 0.14, 0, k * (i + 0.5), 0, b.s['wand'], b.s['wm'], 0.012); b.teil(0.6 + 0.05 * i, 0.5 if i > n - 3 else 0, 3)
            for t in (-1, 1): b.kasten(w / n / 2 + 0.1, 0.05, 0.2, t * (q / 2 - w / n / 4), k * (i + 1), 0, b.s['zier'], QUADER, 0.012)

def saeulengang(b, w, h, x, y, z, n=2, tief=0.42, balkon=True, giebel=False):
    """Eingang mit Säulen, darüber Balkon oder Giebelfeld"""
    b.teil(0.12); b.kasten(w + 0.1, y, tief + 0.08, x, y / 2, z + tief / 2, b.s['sc'], QUADER, 0.015); b.kasten(w * 0.7, y * 0.5, 0.2, x, y * 0.25, z + tief + 0.12, b.s['sc'], QUADER, 0.012); b.saeulen(n, w - 0.16, h, x, y, z + tief - 0.08, 0.055); b.teil(0.6, 0, 3); b.kasten(w + 0.08, 0.1, tief + 0.06, x, y + h + 0.05, z + tief / 2, b.s['zier'], QUADER, 0.015)
    if giebel: b.sattel(w, tief, w * 0.26, x, y + h + 0.1, z + tief / 2, ueber=0.05, ph=0.78); b.teil(0.75, 0, 2); g = z + tief - 0.01; b.netz([(x - w / 2, y + h + 0.1, g), (x + w / 2, y + h + 0.1, g), (x, y + h + 0.1 + w * 0.26, g)], [(0, 1, 2)], b.s['wand'], b.s['wm'])
    elif balkon:
        b.teil(0.82, 0.45); k = max(4, int(w / 0.09)) if b.fein else 3
        for i in range(k + 1): b.kasten(0.016, 0.24, 0.016, x - w / 2 + w * i / k, y + h + 0.22, z + tief, 0x2f2e2c, METALL, 0)
        for t in (-1, 1): b.kasten(0.02, 0.03, tief, x + t * w / 2, y + h + 0.34, z + tief / 2, 0x2f2e2c, METALL, 0)
        b.kasten(w + 0.02, 0.03, 0.03, x, y + h + 0.34, z + tief, 0x2f2e2c, METALL, 0)

def busch(b, x, z, r=0.17, h=1.1, topf=True):
    if topf: b.teil(0.88, 0.35); b.dreh([[0.1, 0], [0.13, 0.16], [0.14, 0.18]], x, 0.05, z, 0xa9683f, TON, 10)
    b.teil(0.94, 0.3)
    for i in range(3 if b.fein else 1): b.fels(r * (1 - 0.16 * i), x + b.r(-0.03, 0.03), 0.2 + r * h * 0.55 + i * r * 0.72 * h, z + b.r(-0.03, 0.03), b.ton(0x3f5f2a, 0.16), M['wolle'], h * 0.8, 2, 0)

def beet(b, x, z, w, d, farben=(0xc2402f, 0xe2b13c, 0xe9e2d2, 0x8a5aa8), gemuese=False):
    b.teil(0.6); b.kasten(w, 0.1, d, x, 0.07, z, 0x5b4330, M['schlicht'], 0.02); b.teil(0.55)
    for t in (-1, 1): b.kasten(w + 0.06, 0.12, 0.04, x, 0.09, z + t * d / 2, BALKEN, HOLZ, 0.008)
    n = int(w * d * 70) if b.fein else int(w * d * 14)
    for i in range(n):
        u, v = x + b.r(-0.46, 0.46) * w, z + b.r(-0.42, 0.42) * d; b.teil(0.9 + 0.08 * b.r(), 0.4); b.fels(0.05, u, 0.15, v, b.ton(0x4f7030, 0.2), M['wolle'], 0.9, 1, 0)
        if not gemuese and b.fein: b.fels(0.026, u, 0.21, v, farben[i % len(farben)], 0, 1, 1, 0)

def bank(b, x, z, ry=0, w=0.65):
    with b.bei(x, 0.05, z, ry):
        b.teil(0.9, 0.35); [b.kasten(w, 0.035, 0.07, 0, 0.25, -0.05 + i * 0.09, b.ton(0x8a6a46, 0.1), HOLZ, 0.006) for i in range(2)]; b.kasten(w, 0.09, 0.03, 0, 0.42, -0.12, 0x8a6a46, HOLZ, 0.006); [b.kasten(0.05, 0.42, 0.04, t * w * 0.4, 0.2, -0.11, BALKEN, HOLZ, 0.006) for t in (-1, 1)]; [b.kasten(0.05, 0.24, 0.04, t * w * 0.4, 0.12, 0.06, BALKEN, HOLZ, 0.006) for t in (-1, 1)]

def laterne(b, x, y, z, ry=0):
    with b.bei(x, y, z, ry): b.teil(0.9, 0.4); b.stange(0, 0.12, 0, 0, 0.12, 0.16, 0.012, EISEN, METALL); b.kasten(0.09, 0.13, 0.09, 0, 0.02, 0.16, 0xf2d48c, GLAS, 0); b.dreh([[0.075, 0], [0.01, 0.07]], 0, 0.085, 0.16, EISEN, METALL, 6); b.kasten(0.1, 0.018, 0.1, 0, -0.05, 0.16, EISEN, METALL, 0)

def karren(b, x, z, ry=0, ladung='heu'):
    """Zweirädriger Karren mit Deichsel"""
    with b.bei(x, 0.05, z, ry):
        b.teil(0.92, 0.35); b.kasten(0.7, 0.045, 0.42, 0, 0.3, 0, 0x7b5d3c, BRETT, 0.01)
        for t in (-1, 1): b.kasten(0.7, 0.16, 0.03, 0, 0.4, t * 0.2, b.ton(0x86643f, 0.1), BRETT, 0.008); b.stange(0.3, 0.28, t * 0.14, 0.85, 0.1, t * 0.1, 0.022); b.rad(0.21, -0.05, 0.2, t * 0.26, sp=6, dick=0.04)
        b.kasten(0.03, 0.16, 0.4, -0.34, 0.4, 0, 0x86643f, BRETT, 0.008)
        if ladung == 'heu': b.dreh([[0.24, 0], [0.27, 0.1], [0.2, 0.25], [0.04, 0.33]], 0, 0.34, 0, 0xcdb064, STROH, 10, unrund=0.12)
        elif ladung == 'fass': [b.dreh([[0.09, 0], [0.115, 0.14], [0.09, 0.28], [0.002, 0.28]], q, 0.33, 0, b.ton(0x8a6238, 0.1), HOLZ, 10) for q in (-0.17, 0.12)]
        else: [b.dreh([[0.06, 0], [0.12, 0.05], [0.12, 0.16], [0.03, 0.26]], q, 0.33, w, 0xcdb98f, SACK, 8, unrund=0.08) for q, w in ((-0.18, 0.05), (0.07, -0.05), (-0.05, 0.08))]

def ballen(b, x, z, y=0.05, ry=0.0):
    with b.bei(x, y, z, ry): b.teil(0.9, 0.3); b.kasten(0.42, 0.28, 0.3, 0, 0.14, 0, b.ton(0xcdb064, 0.08), STROH, 0.03); [b.kasten(0.014, 0.29, 0.31, t * 0.1, 0.14, 0, 0x8a6a40, STROH, 0) for t in (-1, 1)]

def brunnen(b, x, z):
    b.teil(0.4); b.dreh([[0.36, 0], [0.36, 0.42], [0.27, 0.42], [0.27, 0.1]], x, 0.05, z, 0xa39a8a, BRUCH, 14); b.dreh([[0.28, 0], [0.002, 0.004]], x, 0.3, z, 0x20343a, GLAS, 14)
    for t in (-1, 1): b.teil(0.6); b.kasten(0.07, 1.0, 0.07, x + t * 0.38, 0.55, z, BALKEN, HOLZ, 0.01)
    b.stange(x - 0.4, 0.85, z, x + 0.4, 0.85, z, 0.035); b.sattel(0.8, 0.6, 0.27, x, 1.05, z, True, 0.07); b.teil(0.9, 0.4); b.stange(x, 0.85, z, x, 0.55, z, 0.01, 0xb79c6c, SACK); b.dreh([[0.06, 0], [0.08, 0.13]], x, 0.44, z, 0x8a6238, HOLZ, 9)

def uhr(b, x, y, z, ry=0, r=0.24):
    with b.bei(x, y, z, ry):
        b.teil(0.72, 0.6); b.dreh([[r, 0], [r, 0.035], [r * 0.8, 0.036], [r * 0.5, 0.036], [r * 0.25, 0.036], [0.002, 0.037]], 0, 0, 0, 0xf0e6c8, 0, 24, rx=PI / 2); b.rohr([[r * math.cos(a), r * math.sin(a), 0.03, 0.022] for a in np.linspace(0, 2 * PI, 21 if b.fein else 9)], 0xb08d4a, METALL, 5, False)
        if b.fein: [b.kasten(0.014, 0.05 if i % 3 == 0 else 0.028, 0.008, math.sin(i * PI / 6) * r * 0.8, math.cos(i * PI / 6) * r * 0.8, 0.04, 0x241d16, 0, 0, rz=-i * PI / 6) for i in range(12)]
        b.kasten(0.018, r * 0.68, 0.01, 0, r * 0.3, 0.045, 0x1c1814, 0, 0); b.kasten(0.022, r * 0.5, 0.01, r * 0.2, -r * 0.06, 0.045, 0x1c1814, 0, 0, rz=-1.9)

def glockenstube(b, w, x, y, z, h=0.62, dach=0.9, spitz=False):
    """Offene Stube mit Glocke auf einem Turm"""
    m = HOLZ if b.stil < 2 else QUADER; b.teil(0.7, 0, 3); b.kasten(w + 0.16, 0.1, w + 0.16, x, y + 0.05, z, b.s['zier'], m, 0.02)
    for a in (-1, 1):
        for c in (-1, 1): b.teil(0.72, 0, 3); b.kasten(0.12, h, 0.12, x + a * (w / 2 - 0.07), y + 0.1 + h / 2, z + c * (w / 2 - 0.07), b.s['zier'], m, 0.015)
    b.kasten(w + 0.1, 0.09, w + 0.1, x, y + h + 0.13, z, b.s['zier'], m, 0.02); b.teil(0.8, 0.6); b.dreh([[0.17, 0], [0.12, 0.08], [0.09, 0.24], [0.02, 0.32]], x, y + 0.24, z, 0xc09a4e, METALL, 14)
    if spitz: kegeldach(b, w * 0.72, dach, x, y + h + 0.17, z, 0.8)
    else: b.walm(w, w, dach, x, y + h + 0.17, z, 0.14, 0.8, 0)


# ---------- Wohnhäuser: je Zeitalter sechs Grundrisse ----------
def haushof(b, e, v, X=1.3):
    """Hofplatte und Dinge des Alltags, je Gestalt andere"""
    b.hof(2.9, (0x7f6b4e, 0x85735a, 0x8b7f6e, 0x978d7b, 0xaaa08e)[e], M['schlicht'] if e < 1 else BRUCH if e < 4 else QUADER)
    if e < 3:
        [lambda: (b.fass(X, 1.05), b.fass(X - 0.05, 0.72, 0.3, 0.11), b.zaun([(-1.38, 1.38), (-0.6, 1.38)])),
         lambda: (b.staemme(X - 0.1, 0.95, PI / 2, 0.75, 2, 0.065), bank(b, -0.95, 1.2, 0.1)),
         lambda: (b.saecke(0.75, 1.12, 3), b.kiste(-1.15, 1.15, 0.3, ry=0.3)),
         lambda: (b.kiste(X - 0.05, 1.15, 0.32, ry=0.2), b.fass(-X + 0.05, 1.15, 0.36), b.sack(-X + 0.35, 1.2)),
         lambda: (beet(b, -0.85, 1.22, 0.9, 0.28, gemuese=e < 1), b.fass(-X + 0.05, 0.7, 0.32)),
         lambda: (b.zaun([(0.5, 1.4), (1.4, 1.4), (1.4, 0.6)]), ballen(b, 1.1, 1.05, ry=0.3) if e < 2 else beet(b, 0.95, 1.12, 0.6, 0.35))][v]()
    elif e == 3:
        [lambda: (b.kiste(X, 1.05, 0.3), beet(b, -0.9, 1.25, 0.8, 0.26)), lambda: (bank(b, 0.95, 1.22), busch(b, -1.2, 1.2)), lambda: (b.fass(X, 1.1), beet(b, -0.6, 1.3, 0.9, 0.22)), lambda: (busch(b, -1.25, 1.2), busch(b, 1.25, 1.2)), lambda: (beet(b, -0.9, 1.2, 0.8, 0.34), b.kiste(-X, 0.6, 0.28, ry=0.4)), lambda: (b.fass(-0.02, 1.25, 0.34), busch(b, 1.28, 1.25, 0.15))][v]()
        laterne(b, *((0.42, 1.0, 0.95), (0.42, 1.0, 0.55), (0.02, 1.0, 0.9), (0.42, 1.0, 0.92), (0.1, 1.0, 0.8), (-0.2, 1.0, 0.85))[v])
    else:
        for t in (-1, 1): busch(b, t * 1.24, 1.22, 0.16, (1.1, 1.7, 0.9, 1.5, 1.2, 1.9)[v]); b.teil(0.9, 0.3); b.kasten(0.55, 0.16, 0.1, t * 1.05, 0.13, 1.42, 0xcabfa8, QUADER, 0.015)

def oben_fach(b, w, d, h, x, y, z, **k):
    """Fachwerkgeschoss, das auf Balkenköpfen über das Steingeschoss auskragt"""
    alt, st = b.s, b.stil; b.s = dict(STIL[1], dach=alt['dach']); b.stil = 1; b.koerper(w, h, d, x, y, z, ph=0.36, **k); n = max(3, int(w / 0.34)) if b.fein else 0; b.teil(0.42, 0, 3)
    for i in range(n): [b.kasten(0.07, 0.09, 0.2, x + (i / (n - 1) - 0.5) * (w - 0.12), y - 0.05, z + t * (d / 2 - 0.07), BALKEN, HOLZ, 0.01) for t in (-1, 1)]
    b.s, b.stil = alt, st

def haus0(b, v):
    haushof(b, 0, v)
    if v == 0: o = huette(b, 1.75, 2.0, 0.95, 0, -0.1, 0.95); b.tuer(0, 0.2, 0.9, w=0.42, h=0.72); fenster_rundum(b, 1.75, 2.0, [0.72], 1, 2, 0, -0.1, 0.22, 0.24, tx=0); b.schornstein(0.45, 1.3, -0.65, 0.95, 0.12)
    if v == 1:
        b.vor = 0.0; r = 1.05; b.teil(0.05); b.dreh([[r + 0.1, -1.6], [r + 0.08, 0.2]], 0, 0, -0.1, b.s['sc'], BRUCH, 20)
        for i in range(4): b.teil(0.12 + 0.07 * i, 0.6 if i == 3 else 0, 2); b.dreh([[r, 0.24 * i], [r, 0.24 * (i + 1)]], 0, 0.2, -0.1, b.ton(0xa88a62, 0.05), PUTZ, 22)
        for i in range(14): a = (i + 0.5) / 14 * 2 * PI; b.teil(0.15); b.stange(math.sin(a) * r, 0.1, -0.1 + math.cos(a) * r, math.sin(a) * r, 1.18, -0.1 + math.cos(a) * r, 0.05, b.ton(BALKEN, 0.15))
        kegeldach(b, r + 0.3, 1.35, 0, 1.12, -0.1); b.teil(0.4); b.kasten(0.62, 0.86, 0.26, 0, 0.6, r - 0.14, BALKEN, HOLZ, 0.02); b.tuer(0, 0.2, r, w=0.42, h=0.7); [b.fenster(math.sin(a) * r, 0.75, -0.1 + math.cos(a) * r, a, 0.2, 0.22) for a in (-1.2, 1.2, PI)]; b.rauch.append([0, 2.6, -0.1])
    if v == 2: huette(b, 2.4, 1.45, 0.88, 0, -0.35, 0.82, True); b.tuer(-0.4, 0.2, 0.375, w=0.42, h=0.7); [b.fenster(x, 0.7, 0.375, 0, 0.22, 0.24, True) for x in (0.3, 0.85)]; [b.fenster(t * 1.2, 0.7, -0.35, t * PI / 2, 0.22, 0.24) for t in (-1, 1)]; b.schornstein(0.8, 1.2, -0.5, 0.95, 0.12); b.vordach(0.9, 0.55, -0.4, 0.92, 0.37)
    if v == 3:  # Nurdachhaus: das Stroh reicht fast bis zum Boden
        b.sockel(1.9, 2.0, 0.2, 0, -0.1); b.koerper(1.9, 0.28, 2.0, 0, 0.2, -0.1, giebel=1.85); b.sattel(1.9, 2.0, 1.85, 0, 0.48, -0.1, ueber=0.16); b.tuer(0, 0.2, 0.92, w=0.42, h=0.74); b.fenster(0, 1.4, 0.91, 0, 0.2, 0.22); b.fenster(0, 1.2, -1.1, PI, 0.2, 0.22); [b.stange(t * 0.2, 2.1, 1.05, -t * 0.12, 2.75, 1.05, 0.035) for t in (-1, 1)]; b.schornstein(0.45, 1.1, -0.6, 1.15, 0.11)
    if v == 4: huette(b, 1.45, 1.95, 0.98, -0.45, -0.1, 0.8); huette(b, 0.95, 1.25, 0.68, 0.78, -0.35, 0.4); b.tuer(-0.45, 0.2, 0.88, w=0.4, h=0.72); b.tuer(0.78, 0.2, 0.28, w=0.34, h=0.58); [b.fenster(-1.175, 0.72, z, -PI / 2, 0.22, 0.24) for z in (-0.6, 0.3)]; b.fenster(1.255, 0.62, -0.35, PI / 2, 0.2, 0.2); b.schornstein(-0.8, 1.2, -0.7, 0.9, 0.11)
    if v == 5: b.sockel(2.0, 1.75, 0.2, 0, -0.35); b.koerper(2.0, 0.95, 1.75, 0, 0.2, -0.35); b.walm(2.0, 1.75, 0.95, 0, 1.15, -0.35); b.vordach(1.9, 0.75, 0, 0.88, 0.52); b.tuer(0.35, 0.2, 0.525, w=0.42, h=0.7); b.fenster(-0.45, 0.72, 0.525, 0, 0.24, 0.24, True); [b.fenster(t, 0.72, -0.35, t * PI / 2, 0.22, 0.24) for t in (-1, 1)]; b.schornstein(-0.5, 1.4, -0.55, 0.85, 0.12)

def haus1(b, v):
    haushof(b, 1, v); f = lambda *a, **k: fenster_rundum(b, *a, laden=True, **k)
    if v == 0: huette(b, 1.8, 1.95, 1.65, 0, -0.15, 0.9); b.tuer(0, 0.2, 0.825); f(1.8, 1.95, [0.8, 1.55], 2, 2, 0, -0.15, tx=0); b.fenster(0, 2.15, 0.825, 0, 0.2, 0.26); b.schornstein(0.5, 2.2, -0.65, 0.75)
    if v == 1: huette(b, 2.4, 1.6, 0.95, 0, -0.3, 1.05, True); b.tuer(0, 0.2, 0.5); f(2.4, 1.6, [0.75], 3, 2, 0, -0.3, tx=0); [gaube(b, x, 1.42, 0.3) for x in (-0.6, 0.6)]; b.fenster(1.2, 1.5, -0.3, PI / 2, 0.22, 0.28); b.schornstein(0.0, 1.95, -0.55, 0.75)
    if v == 2: huette(b, 1.45, 2.05, 1.65, -0.45, -0.15, 0.8); huette(b, 1.0, 1.35, 0.82, 0.78, -0.4, 0.5, True); b.tuer(-0.45, 0.2, 0.875); f(1.45, 2.05, [0.8, 1.55], 2, 2, -0.45, -0.15, tx=-0.45, seiten=(1, 0, 1, 1)); b.fenster(-0.45, 2.1, 0.875, 0, 0.2, 0.24); b.fenster(0.78, 0.72, 0.275, 0, 0.26, 0.3, True); b.schornstein(-0.8, 2.1, -0.8, 0.7); b.vordach(0.9, 0.5, -0.45, 0.98, 0.87)
    if v == 3: huette(b, 2.05, 1.7, 1.65, 0, -0.25, 0.82, True); b.vordach(1.0, 0.6, 0, 1.0, 0.6); b.tuer(0, 0.2, 0.6); f(2.05, 1.7, [0.8, 1.55], 3, 2, 0, -0.25, tx=0); b.schornstein(-0.6, 2.3, -0.4, 0.7); b.schornstein(0.7, 2.3, -0.4, 0.55, 0.1)
    if v == 4: huette(b, 1.75, 1.75, 1.6, -0.2, -0.25, 0.85); rundturm(b, 0.42, 2.25, 0.85, 0.52, 0.95, fenster=((0.0, 1.0), (0.5, 1.85), (1.4, 1.4))); b.tuer(-0.4, 0.2, 0.625); f(1.75, 1.75, [0.8, 1.52], 2, 2, -0.2, -0.25, tx=-0.4, seiten=(1, 0, 1, 1)); b.schornstein(-0.65, 2.1, -0.7, 0.75)
    if v == 5: huette(b, 1.2, 1.9, 1.65, -0.62, -0.15, 0.75); huette(b, 1.2, 1.7, 1.4, 0.62, -0.3, 0.7); b.tuer(-0.62, 0.2, 0.8); b.tuer(0.62, 0.2, 0.55, c=0x3d5a4a); [b.fenster(x, 1.5, z, 0, 0.24, 0.34, True) for x, z in ((-0.62, 0.8), (0.62, 0.55))]; [b.fenster(t * 1.22, y, z, t * PI / 2) for t in (-1, 1) for y in (0.8, 1.42) for z in (-0.65, 0.1)]; b.schornstein(0.0, 1.9, -0.6, 0.85, 0.15)

def haus2(b, v):
    """Steinernes Erdgeschoss, Fachwerk kragt darüber aus; dazwischen ganz gemauerte Häuser"""
    haushof(b, 2, v); S = dict(wand=0xa79d8c, wm=BRUCH)
    def zwei(w, d, x, z, dh, quer=False, h1=0.92, h2=0.85): b.sockel(w - 0.18, d - 0.18, 0.22, x, z); b.koerper(w - 0.18, h1, d - 0.18, x, 0.2, z, **S); y = 0.2 + h1; oben_fach(b, w, d, h2, x, y, z, giebel=dh, quer=quer); b.sattel(w, d, dh, x, y + h2, z, quer); return y + h2
    if v == 0: y = zwei(1.95, 1.9, 0, -0.2, 1.25); b.tuer(0, 0.2, 0.66); fenster_rundum(b, 1.77, 1.72, [0.78], 2, 2, 0, -0.2, tx=0); fenster_rundum(b, 1.95, 1.9, [1.6], 3, 2, 0, -0.2, laden=True); b.fenster(0, y + 0.42, 0.75, 0, 0.24, 0.32); b.schornstein(0.5, 2.6, -0.65, 1.0)
    if v == 1: y = zwei(2.45, 1.65, 0, -0.3, 1.2, True); b.tuer(-0.35, 0.2, 0.435); fenster_rundum(b, 2.27, 1.47, [0.78], 3, 1, 0, -0.3, tx=-0.35); fenster_rundum(b, 2.45, 1.65, [1.6], 4, 2, 0, -0.3, laden=True); gaube(b, 0, y + 0.3, 0.32, 0.5, 0.5); b.schornstein(0.85, 2.6, -0.45, 0.95); b.schornstein(-0.85, 2.6, -0.45, 0.8, 0.11)
    if v == 2: y = zwei(1.55, 2.05, -0.45, -0.15, 1.15); b.sockel(1.05, 1.4, 0.22, 0.75, -0.35); b.koerper(1.05, 0.9, 1.4, 0.75, 0.2, -0.35, **S, giebel=0.6, quer=True); b.sattel(1.05, 1.4, 0.75, 0.75, 1.1, -0.35, True); b.tuer(-0.45, 0.2, 0.785); b.tor(0.78, 0.2, 0.36, 0, 0.6, 0.72); fenster_rundum(b, 1.55, 2.05, [1.6], 2, 3, -0.45, -0.15, laden=True); b.fenster(-0.45, y + 0.4, 0.88, 0, 0.22, 0.3); [b.fenster(-1.14, 0.78, z, -PI / 2) for z in (-0.7, 0.3)]; b.schornstein(-0.85, 2.5, -0.8, 0.95)
    if v == 3: b.sockel(2.0, 1.95, 0.22, 0, -0.2); b.koerper(2.0, 1.75, 1.95, 0, 0.2, -0.2); b.walm(2.0, 1.95, 1.15, 0, 1.95, -0.2); b.tuer(0, 0.2, 0.775); fenster_rundum(b, 2.0, 1.95, [0.82, 1.58], 3, 2, 0, -0.2, 0.26, 0.4, tx=0); gaube(b, 0, 2.15, 0.6, 0.46, 0.46); b.schornstein(0.6, 2.35, -0.6, 1.0); b.schornstein(-0.6, 2.35, -0.6, 0.85, 0.11)
    if v == 4: y = zwei(1.85, 1.8, -0.2, -0.2, 1.1); rundturm(b, 0.46, 2.7, 0.88, 0.55, 1.2, fenster=((0.0, 1.0), (0.3, 1.75), (0.0, 2.3), (1.5, 1.5)), wand=0xb0a693, wm=BRUCH); b.tuer(-0.35, 0.2, 0.61); fenster_rundum(b, 1.85, 1.8, [1.6], 2, 2, -0.2, -0.2, laden=True, seiten=(1, 0, 1, 1)); b.fenster(-0.95 - 0.09, 0.78, -0.2, -PI / 2); b.fenster(-0.2, y + 0.38, 0.7, 0, 0.22, 0.28); b.schornstein(-0.7, 2.5, -0.65, 0.95)
    if v == 5: zwei(1.25, 1.95, -0.62, -0.15, 1.0); b.sockel(1.2, 1.7, 0.22, 0.62, -0.3); b.koerper(1.2, 1.95, 1.7, 0.62, 0.2, -0.3, giebel=0.85); b.sattel(1.2, 1.7, 0.85, 0.62, 2.15, -0.3); b.tuer(-0.62, 0.2, 0.735); b.tuer(0.62, 0.2, 0.55, c=0x3a4c66); [b.fenster(x, 1.6, z, 0, 0.26, 0.38, True) for x, z in ((-0.62, 0.825), (0.62, 0.55))]; [b.fenster(1.22, y, z, PI / 2) for y in (0.8, 1.6) for z in (-0.7, 0.1)]; [b.fenster(-1.245, 1.6, z, -PI / 2) for z in (-0.65, 0.35)]; b.fenster(0.62, 2.45, 0.55, 0, 0.2, 0.28); b.schornstein(0.0, 2.2, -0.6, 1.1, 0.15)

def haus3(b, v):
    haushof(b, 3, v); f = lambda *a, **k: fenster_rundum(b, *a, ww=0.27, wh=0.46, **k)
    def block(w, d, h, x, z, giebel=0, quer=False): b.sockel(w, d, 0.26, x, z); b.koerper(w, h, d, x, 0.24, z, giebel=giebel, quer=quer)
    if v == 0: block(1.8, 1.95, 1.95, 0, -0.2); b.sattel(1.8, 1.8, 0.95, 0, 2.19, -0.2, ueber=0.0); [treppengiebel(b, 1.8, 1.15, 0, 2.19, -0.2 + t * 0.93, 0) for t in (-1, 1)]; b.tuer(0, 0.24, 0.775, h=0.85); f(1.8, 1.95, [0.95, 1.75], 3, 2, 0, -0.2, tx=0); b.fenster(0, 2.65, 0.81, 0, 0.24, 0.34, bogen=True); b.schornstein(0.5, 2.6, -0.5, 0.9)
    if v == 1: block(2.5, 1.6, 1.95, 0, -0.35, 0.8, True); b.sattel(2.5, 1.6, 0.8, 0, 2.19, -0.35, True); b.tuer(0, 0.24, 0.45, h=0.85); f(2.5, 1.6, [0.95, 1.75], 4, 2, 0, -0.35, tx=0); [gaube(b, x, 2.3, 0.28, 0.4, 0.4) for x in (-0.7, 0, 0.7)]; [b.schornstein(t * 1.0, 2.55, -0.35, 0.85) for t in (-1, 1)]
    if v == 2: block(1.5, 2.1, 1.95, -0.45, -0.15, 0.75); b.sattel(1.5, 2.1, 0.75, -0.45, 2.19, -0.15); block(1.05, 1.45, 1.05, 0.8, -0.35); b.walm(1.05, 1.45, 0.5, 0.8, 1.29, -0.35); b.tuer(-0.45, 0.24, 0.9, h=0.85); f(1.5, 2.1, [0.95, 1.75], 2, 3, -0.45, -0.15, tx=-0.45, seiten=(1, 0, 1, 1)); [b.fenster(x, 0.85, 0.375, 0, 0.26, 0.42) for x in (0.6, 1.0)]; b.fenster(-0.45, 2.45, 0.9, 0, 0.24, 0.3, bogen=True); b.schornstein(-0.8, 2.4, -0.8, 0.9)
    if v == 3: block(2.05, 1.95, 1.95, 0, -0.2); b.walm(2.05, 1.95, 0.85, 0, 2.19, -0.2); saeulengang(b, 0.85, 0.9, 0, 0.24, 0.77, giebel=True, tief=0.34); b.tuer(0, 0.24, 0.775, h=0.82, stufen=False); f(2.05, 1.95, [0.95, 1.75], 3, 2, 0, -0.2, tx=0); [gaube(b, x, 2.32, 0.6, 0.38, 0.36) for x in (-0.45, 0.45)]; [b.schornstein(t * 0.62, 2.45, -0.55, 0.8) for t in (-1, 1)]
    if v == 4: block(1.8, 1.75, 1.95, -0.25, -0.3); b.walm(1.8, 1.75, 0.8, -0.25, 2.19, -0.3); b.sockel(0.85, 0.85, 0.26, 0.82, 0.42); b.turm(0.8, 2.75, 0.82, 0.42, 0.24, 0.85, uhr=False); [b.fenster(0.82, y, 0.82, 0, 0.26, 0.42) for y in (0.9, 1.7)]; [b.fenster(1.22, y, 0.42, PI / 2, 0.26, 0.42) for y in (0.9, 1.7)]; b.tuer(-0.45, 0.24, 0.575, h=0.85); f(1.8, 1.75, [0.95, 1.75], 3, 2, -0.25, -0.3, tx=-0.45, seiten=(1, 0, 1, 1)); b.schornstein(-0.8, 2.4, -0.7, 0.85)
    if v == 5: [(block(1.24, 1.9 - 0.25 * k, 1.95, x, -0.2 - 0.12 * k, 0.72), b.sattel(1.24, 1.9 - 0.25 * k, 0.72, x, 2.19, -0.2 - 0.12 * k)) for k, x in ((0, -0.63), (1, 0.63))]; b.tuer(-0.85, 0.24, 0.75, h=0.85, c=0x35503f); b.tuer(0.42, 0.24, 0.5, h=0.85, c=0x6e3428); [b.fenster(x, 0.95, z, 0, 0.27, 0.46) for x, z in ((-0.38, 0.75), (0.92, 0.5))]; [b.fenster(x, 1.75, z, 0, 0.24, 0.46) for x, z in ((-0.88, 0.75), (-0.38, 0.75), (0.4, 0.5), (0.88, 0.5))]; [b.fenster(t * 1.25, y, z, t * PI / 2, 0.27, 0.46) for t in (-1, 1) for y in (0.95, 1.75) for z in (-0.75, 0.05)]; [b.fenster(x, 2.45, z, 0, 0.22, 0.28, bogen=True) for x, z in ((-0.63, 0.75), (0.63, 0.5))]; b.schornstein(0.0, 2.3, -0.6, 1.0, 0.17)

def haus4(b, v):
    W = (0xe9dcbf, 0xdccba6, 0xe4d2c2, 0xd9dcd6, 0xe6d3a8, 0xe2d6c6)[v]; b.s = dict(STIL[4], wand=W, wm=M['schlicht'], dach=(0x59636d, 0x59636d, 0x6f9a86, 0x4f5a60, 0x59636d, 0x6b4f48)[v], dm='blech' if v == 2 else 'schiefer', sc=0xc2b7a2); haushof(b, 4, v)
    f = lambda *a, **k: fenster_rundum(b, *a, ww=0.28, wh=0.54, **k)
    def block(w, d, h, x, z): b.sockel(w, d, 0.32, x, z); b.koerper(w, h, d, x, 0.3, z); b.teil(0.4, 0, 3); [b.kasten(w + 0.08, 0.07, 0.05, x, 0.3 + h * 0.5, z + t * (d / 2 + 0.015), b.s['zier'], QUADER, 0.012) for t in (-1, 1)]; [b.kasten(0.05, 0.07, d + 0.08, x + t * (w / 2 + 0.015), 0.3 + h * 0.5, z, b.s['zier'], QUADER, 0.012) for t in (-1, 1)]
    if v == 0: block(2.0, 1.8, 2.05, 0, -0.3); mansarde(b, 2.0, 1.8, 0.95, 0, 2.35, -0.3); saeulengang(b, 1.0, 1.0, 0, 0.3, 0.6); b.tuer(0, 0.3, 0.605, h=0.9, stufen=False); b.tuer(0, 1.42, 0.605, h=0.7, stufen=False, c=0xd8d0bc); f(2.0, 1.8, [0.98, 1.95], 3, 2, 0, -0.3, tx=0); [gaube(b, x, 2.42, 0.62, 0.36, 0.4, 0.4) for x in (-0.55, 0.0, 0.55)]; [b.schornstein(t * 0.6, 2.95, -0.55, 0.65, 0.11) for t in (-1, 1)]
    if v == 1: block(2.55, 1.6, 2.05, 0, -0.4); mansarde(b, 2.55, 1.6, 0.9, 0, 2.35, -0.4); saeulengang(b, 1.5, 1.0, 0, 0.3, 0.4, 4); b.tuer(0, 0.3, 0.405, h=0.9, stufen=False); f(2.55, 1.6, [0.98, 1.95], 5, 2, 0, -0.4, tx=0); [gaube(b, x, 2.42, 0.42, 0.36, 0.4, 0.4) for x in (-0.85, -0.28, 0.28, 0.85)]; [b.schornstein(t * 0.95, 2.95, -0.45, 0.6, 0.11) for t in (-1, 1)]
    if v == 2: block(1.45, 2.1, 2.05, -0.5, -0.2); b.walm(1.45, 2.1, 0.55, -0.5, 2.35, -0.2); block(1.15, 1.35, 1.1, 0.78, -0.45); b.teil(0.62, 0, 3); b.kasten(1.25, 0.09, 1.45, 0.78, 1.44, -0.45, b.s['zier'], QUADER, 0.02); b.teil(0.85, 0.45); [b.dreh([[0.03, 0], [0.045, 0.08], [0.025, 0.2]], 0.24 + i * 0.18, 1.48, 0.23, b.s['zier'], QUADER, 7) for i in range(7)]; b.kasten(1.2, 0.05, 0.08, 0.78, 1.7, 0.23, b.s['zier'], QUADER, 0.01); saeulengang(b, 0.9, 1.0, -0.5, 0.3, 0.85, giebel=True, tief=0.4); b.tuer(-0.5, 0.3, 0.855, h=0.9, stufen=False); f(1.45, 2.1, [0.98, 1.95], 2, 3, -0.5, -0.2, tx=-0.5, seiten=(1, 0, 1, 1)); [b.fenster(x, 0.95, 0.225, 0, 0.3, 0.62, bogen=True) for x in (0.52, 1.04)]; b.schornstein(-0.8, 2.6, -0.7, 0.7, 0.11)
    if v == 3: block(2.1, 1.95, 2.05, 0, -0.25); b.walm(2.1, 1.95, 0.6, 0, 2.35, -0.25); b.koerper(0.85, 0.62, 0.85, 0, 2.6, -0.25, ph=0.55); b.walm(0.85, 0.85, 0.4, 0, 3.22, -0.25, 0.1, 0.85, 0); [b.fenster(math.sin(a) * 0.425, 2.95, -0.25 + math.cos(a) * 0.425, a, 0.3, 0.32, bogen=True) for a in (0, PI / 2, PI, -PI / 2)]; saeulengang(b, 0.95, 1.0, 0, 0.3, 0.725, giebel=False); b.tuer(0, 0.3, 0.73, h=0.9, stufen=False); f(2.1, 1.95, [0.98, 1.95], 3, 3, 0, -0.25, tx=0); [b.schornstein(t * 0.72, 2.65, -0.6, 0.6, 0.1) for t in (-1, 1)]
    if v == 4: block(1.85, 1.75, 2.05, -0.25, -0.3); mansarde(b, 1.85, 1.75, 0.85, -0.25, 2.35, -0.3); rundturm(b, 0.48, 2.85, 0.82, 0.48, 0, 0.1, ((0.0, 0.95), (0.8, 0.95), (0.0, 1.9), (0.8, 1.9), (1.6, 1.9), (0.4, 2.5))); s = b.s; b.s = dict(s, dach=0x6f9a86, dm='blech'); b.kuppel(0.5, 0.82, 2.95, 0.48, laterne=False); b.teil(0.95, 0.4); b.stange(0.82, 3.4, 0.48, 0.82, 3.95, 0.48, 0.018, 0xc9a24c, METALL); b.s = s; saeulengang(b, 0.8, 1.0, -0.5, 0.3, 0.575, balkon=False, giebel=True, tief=0.36); b.tuer(-0.5, 0.3, 0.58, h=0.9, stufen=False); f(1.85, 1.75, [0.98, 1.95], 3, 2, -0.25, -0.3, tx=-0.5, seiten=(1, 0, 1, 1)); b.schornstein(-0.75, 2.9, -0.6, 0.6, 0.11)
    if v == 5:  # Doppelvilla mit Erkern
        block(2.5, 1.65, 2.05, 0, -0.4); mansarde(b, 2.5, 1.65, 0.85, 0, 2.35, -0.4)
        for t in (-1, 1): b.sockel(0.62, 0.3, 0.32, t * 0.82, 0.5); b.koerper(0.62, 1.75, 0.34, t * 0.82, 0.3, 0.52, ecken=False); b.walm(0.62, 0.34, 0.22, t * 0.82, 2.05, 0.52, 0.05); [b.fenster(t * 0.82, y, 0.69, 0, 0.36, 0.52) for y in (0.95, 1.7)]; b.tuer(t * 0.26, 0.3, 0.43, h=0.9, w=0.36, c=(0x35503f, 0x4a2c34)[t > 0]); gaube(b, t * 0.82, 2.42, 0.45, 0.4, 0.42, 0.4)
        [b.fenster(x, 1.95, 0.425, 0, 0.26, 0.5) for x in (-0.26, 0.26)]; [b.fenster(t * 1.25, y, z, t * PI / 2, 0.28, 0.54) for t in (-1, 1) for y in (0.98, 1.95) for z in (-0.8, 0.0)]; [b.fenster(x, y, -1.225, PI, 0.28, 0.54) for x in (-0.8, 0.0, 0.8) for y in (0.98, 1.95)]; b.schornstein(0, 2.9, -0.45, 0.65, 0.16)

for _e, _f in enumerate((haus0, haus1, haus2, haus3, haus4)): bau(f'house{_e}', 3, (_e,), 6)(lambda b, s, v, _f=_f: _f(b, v))


# ---------- Stadtzentrum ----------
@bau('towncenter', 5, (0, 1, 2, 3, 4))
def towncenter(b, s, v):
    b.hof(4.9, (0x7f6b4e, 0x8b7d66, 0x978d7b, 0x9a9184, 0xb0a694)[s], (M['schlicht'], BRUCH, BRUCH, QUADER, QUADER)[s])
    if s == 0:  # Dorfzentrum: Langhaus der Siedler mit Glockengerüst
        huette(b, 3.5, 2.1, 1.35, 0, -0.95, 1.35, True); huette(b, 1.35, 1.5, 1.2, 0, 0.55, 0.85); b.tor(0, 0.2, 1.31, 0, 0.72, 0.95, offen=True); [b.fenster(x, 0.95, 0.11, 0, 0.26, 0.32, True) for x in (-1.35, 1.35)]; [b.fenster(x, 0.95, -2.0, PI, 0.24, 0.3) for x in (-1.1, 0, 1.1)]; [b.fenster(t * 1.75, 0.95, z, t * PI / 2, 0.24, 0.3) for t in (-1, 1) for z in (-1.4, -0.5)]; b.schornstein(-1.1, 2.2, -1.1, 1.0, 0.15); b.schornstein(1.1, 2.2, -1.1, 0.9, 0.13)
        for i in range(4): a, c = ((-1, -1), (1, -1), (1, 1), (-1, 1))[i]; b.teil(0.4); b.stange(1.85 + a * 0.3, 0, 1.35 + c * 0.3, 1.85 + a * 0.16, 2.6, 1.35 + c * 0.16, 0.06)
        for y in (0.9, 1.7): b.teil(0.55, 0.6); [b.stange(1.85 + a * 0.25, y, 1.35 + c * 0.25, 1.85 + d * 0.25, y + 0.55, 1.35 + e * 0.25, 0.03) for a, c, d, e in ((-1, 1, 1, 1), (1, -1, -1, -1), (1, 1, 1, -1), (-1, -1, -1, 1))]
        b.walm(0.5, 0.5, 0.5, 1.85, 2.6, 1.35, 0.2, 0.85, 0); b.teil(0.85, 0.5); b.dreh([[0.16, 0], [0.1, 0.1], [0.07, 0.25], [0.02, 0.3]], 1.85, 2.15, 1.35, 0xc09a4e, METALL, 12); b.stange(1.65, 2.5, 1.35, 2.05, 2.5, 1.35, 0.035)
        brunnen(b, -1.75, 1.35); b.staemme(-1.7, 0.45, 0.1, 1.0, 2, 0.08); b.kiste(0.85, 2.05, 0.36, ry=0.2); b.fass(1.2, 2.1); b.saecke(-0.95, 2.05, 3); b.zaun([(-2.3, 2.3), (-0.8, 2.3)]); b.fahne = [0, 2.35, 1.25, 0.9]
    if s == 1:  # Rathaus: Fachwerk über steinerner Laube, Dachreiter mit Glocke
        w, d = 3.3, 2.3; b.sockel(w, d, 0.24, 0, -0.6); b.koerper(w - 0.1, 1.35, d - 0.1, 0, 0.22, -0.6, wand=0xa79d8c, wm=BRUCH); b.koerper(w, 1.3, d, 0, 1.57, -0.6, ph=0.34, giebel=1.45, quer=True); b.sattel(w, d, 1.45, 0, 2.87, -0.6, True); b.koerper(1.5, 1.3, 0.55, 0, 1.57, 0.8, ph=0.36, giebel=0.95); b.sattel(1.5, 1.7, 0.95, 0, 2.87, 0.25)
        for x in (-0.68, 0.68): b.teil(0.3, 0, 3); b.kasten(0.2, 1.35, 0.2, x, 0.72, 0.98, 0xa79d8c, QUADER, 0.03); b.kasten(0.28, 0.1, 0.28, x, 1.42, 0.98, 0xb9ac94, QUADER, 0.02)
        for t in (-1, 1): b.teil(0.45, 0, 3); b.stange(t * 0.62, 1.05, 0.98, t * 0.2, 1.5, 0.98, 0.05)
        b.tor(0, 0.24, 0.5, 0, 0.75, 1.0); [b.fenster(x, 0.95, 0.5, 0, 0.34, 0.46, bogen=True) for x in (-1.25, 1.25)]; [b.fenster(x, 2.2, 1.075, 0, 0.3, 0.44) for x in (-0.4, 0, 0.4)]; [b.fenster(x, 2.2, 0.55, 0, 0.28, 0.42, True) for x in (-1.25, 1.25)]; [b.fenster(x, y, -1.75, PI, 0.28, 0.42) for x in (-1.1, 0, 1.1) for y in (1.0, 2.2)]; [b.fenster(t * 1.65, y, z, t * PI / 2, 0.28, 0.42) for t in (-1, 1) for y in (1.0, 2.2) for z in (-1.1, -0.1)]; uhr(b, 0, 3.2, 1.1, 0, 0.2)
        b.koerper(0.62, 0.65, 0.62, 0, 4.05, -0.6, ph=0.6); glockenstube(b, 0.62, 0, 4.7, -0.6, 0.5, 0.85, True); b.schornstein(-1.2, 3.5, -0.9, 1.0, 0.14); b.schornstein(1.2, 3.5, -0.9, 0.9, 0.14); laterne(b, -0.5, 1.15, 0.52); laterne(b, 0.5, 1.15, 0.52)
        brunnen(b, 1.75, 1.6); b.kiste(-1.5, 1.7, 0.36, ry=0.2); b.fass(-1.95, 1.55); b.fass(-1.8, 1.9, 0.3); bank(b, -1.75, 0.85, 0.0, 0.7); karren(b, 1.9, 0.6, PI / 2 + 0.2, 'sack'); b.fahne = [0, 6.05, -0.6, 0.75]
    if s == 2:  # Stadthalle: Steinbau mit wehrhaftem Uhrturm
        for t in (-1, 1): b.sockel(1.5, 2.2, 0.3, t * 1.25, -0.55); b.koerper(1.5, 2.1, 2.2, t * 1.25, 0.28, -0.55, giebel=0.95); b.sattel(1.5, 2.2, 0.95, t * 1.25, 2.38, -0.55); [b.fenster(t * 1.25 + x, y, 0.55, 0, 0.28, 0.5, bogen=y > 1.5) for x in (-0.35, 0.35) for y in (1.0, 1.85)]; b.fenster(t * 1.25, 2.7, 0.55, 0, 0.24, 0.3, bogen=True); [b.fenster(t * 2.0, y, z, t * PI / 2, 0.28, 0.5, bogen=y > 1.5) for y in (1.0, 1.85) for z in (-1.2, -0.55, 0.1)]; [b.fenster(t * 1.25, y, -1.65, PI, 0.28, 0.5) for y in (1.0, 1.85)]; b.schornstein(t * 1.6, 2.75, -1.1, 0.9, 0.13)
        b.sockel(1.25, 1.25, 0.3, 0, 0.35); b.koerper(1.25, 3.85, 1.25, 0, 0.28, 0.35); b.tor(0, 0.28, 0.98, 0, 0.66, 1.05); b.fenster(0, 1.95, 0.975, 0, 0.34, 0.6, bogen=True); [uhr(b, math.sin(a) * 0.63, 3.45, 0.35 + math.cos(a) * 0.63, a, 0.28) for a in (0, PI / 2, -PI / 2)]; glockenstube(b, 1.2, 0, 4.13, 0.35, 0.62, 1.25)
        for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)): b.teil(0.75, 0.5, 3); b.dreh([[0.12, 0], [0.12, 0.22], [0.02, 0.6]], a * 0.58, 4.2, 0.35 + c * 0.58, b.s['zier'], QUADER, 6)
        [b.banner(t * 0.42, 2.75, 0.98, 0, 0.22, 0.75) for t in (-1, 1)]; laterne(b, -0.5, 1.15, 0.98); laterne(b, 0.5, 1.15, 0.98); b.teil(0.4); b.dreh([[0.62, 0], [0.62, 0.3], [0.5, 0.3], [0.5, 0.1]], -1.55, 0.05, 1.6, 0xb5aa96, QUADER, 8); b.dreh([[0.5, 0], [0.002, 0.004]], -1.55, 0.27, 1.6, 0x3e7f92, GLAS, 16); b.dreh([[0.1, 0], [0.08, 0.6], [0.22, 0.68], [0.24, 0.76], [0.03, 0.8]], -1.55, 0.05, 1.6, 0xcabfa8, QUADER, 12)
        b.kiste(1.4, 1.9, 0.36, ry=0.2); b.kiste(1.78, 1.75, 0.3); b.fass(1.95, 1.3); bank(b, 1.35, 1.1, 0, 0.7); b.fahne = [0, 6.05, 0.35, 0.8]
    if s == 3:  # Stadtverwaltung: Backstein mit Treppengiebeln und schlankem Uhrturm
        b.sockel(4.1, 1.9, 0.35, 0, -0.95); b.koerper(4.1, 2.45, 1.9, 0, 0.33, -0.95); b.walm(4.1, 1.9, 0.95, 0, 2.78, -0.95); fenster_rundum(b, 4.1, 1.9, [1.1, 2.1], 5, 2, 0, -0.95, 0.32, 0.58, seiten=(0, 1, 1, 1))
        for t in (-1, 1): b.sockel(1.15, 1.1, 0.35, t * 1.5, 0.3); b.koerper(1.15, 2.45, 1.0, t * 1.5, 0.33, 0.35); b.sattel(1.15, 1.9, 0.75, t * 1.5, 2.78, -0.1, ueber=0.0); treppengiebel(b, 1.15, 0.95, t * 1.5, 2.78, 0.8); [b.fenster(t * 1.5 + x, y, 0.85, 0, 0.28, 0.58, bogen=y > 2) for x in (-0.27, 0.27) for y in (1.1, 2.1)]; b.fenster(t * 1.5, 3.05, 0.87, 0, 0.22, 0.3, bogen=True); b.fenster(t * 2.075, 1.1, 0.35, t * PI / 2, 0.3, 0.58); b.fenster(t * 2.075, 2.1, 0.35, t * PI / 2, 0.3, 0.58); b.schornstein(t * 1.1, 3.2, -1.2, 0.8, 0.13)
        b.turm(1.05, 4.3, 0, 0.1, 0.33, 1.0, spitz=False); [uhr(b, math.sin(a) * 0.53, 3.55, 0.1 + math.cos(a) * 0.53, a, 0.27) for a in (0, PI / 2, -PI / 2)]; b.walm(1.05, 1.05, 1.15, 0, 4.63, 0.1, 0.12, 0.8, 0); saeulengang(b, 1.15, 1.15, 0, 0.35, 0.63, 2, 0.5); b.tor(0, 0.35, 0.64, 0, 0.6, 1.0, 0x5a3a28); b.fenster(0, 2.1, 0.63, 0, 0.36, 0.6, bogen=True)
        for t in (-1, 1): beet(b, t * 1.5, 1.45, 1.2, 0.5); busch(b, t * 0.75, 1.5, 0.18, 1.4); b.teil(0.85, 0.4); b.stange(t * 2.1, 0, 2.05, t * 2.1, 1.05, 2.05, 0.03, 0x2f3236, METALL); b.kugel(0.1, t * 2.1, 1.14, 2.05, 0xf2dca0, GLAS)
        bank(b, -1.4, 2.05, PI, 0.75); bank(b, 1.4, 2.05, PI, 0.75); b.fahne = [0, 5.65, 0.1, 0.9]
    if s == 4:  # Regierungspalast: Säulenvorbau, Kupferkuppel, Seitenflügel
        b.sockel(4.5, 1.7, 0.45, 0, -1.1); b.koerper(4.5, 2.2, 1.7, 0, 0.43, -1.1); b.walm(4.5, 1.7, 0.55, 0, 2.63, -1.1); b.sockel(2.2, 2.4, 0.45, 0, -0.6); b.koerper(2.2, 2.55, 2.4, 0, 0.43, -0.6, ecken=False); b.teil(0.6, 0, 3); b.kasten(2.35, 0.2, 2.55, 0, 3.06, -0.6, b.s['zier'], QUADER, 0.03)
        for t in (-1, 1): b.sockel(1.0, 2.3, 0.45, t * 1.85, -0.75); b.koerper(1.0, 2.35, 2.3, t * 1.85, 0.43, -0.75); b.walm(1.0, 2.3, 0.5, t * 1.85, 2.78, -0.75); [b.fenster(t * 1.85 + x, y, 0.4, 0, 0.26, 0.6, bogen=y > 2) for x in (-0.24, 0.24) for y in (1.15, 2.2)]; [b.fenster(t * 2.35, y, z, t * PI / 2, 0.28, 0.6, bogen=y > 2) for y in (1.15, 2.2) for z in (-1.5, -0.75, 0.0)]
        [b.fenster(x, y, -1.95, PI, 0.28, 0.58) for x in (-1.1, -0.37, 0.37, 1.1) for y in (1.15, 2.2)]; b.koerper(1.35, 0.7, 1.35, 0, 3.16, -0.6, ph=0.52); [b.fenster(math.sin(a) * 0.675 + math.cos(a) * q, 3.5, -0.6 + math.cos(a) * 0.675 - math.sin(a) * q, a, 0.22, 0.36, bogen=True) for a in (0, PI / 2, PI, -PI / 2) for q in (-0.33, 0.33)]; b.kuppel(0.76, 0, 3.86, -0.6); b.portikus(2.0, 1.95, 0, 0.45, 0.6, 6, 0.6); [b.tor(x, 0.45, 0.61, 0, 0.36, 1.0, 0x4a3524) for x in (-0.6, 0, 0.6)]
        for t in (-1, 1):
            b.teil(0.85, 0.3); b.kasten(1.2, 0.12, 0.8, t * 1.6, 0.1, 1.55, 0x5d7a38, 0, 0.03); busch(b, t * 1.25, 1.55, 0.18, 1.0, False); busch(b, t * 1.95, 1.55, 0.18, 1.0, False); b.teil(0.8, 0.4); b.kasten(0.34, 0.5, 0.34, t * 1.6, 0.35, 1.55, 0xcabfa8, QUADER, 0.03); b.dreh([[0.13, 0], [0.1, 0.25], [0.14, 0.42], [0.05, 0.52], [0.09, 0.64], [0.01, 0.74]], t * 1.6, 0.6, 1.55, 0x6f9a86, METALL, 12); b.stange(t * 1.0, 0, 2.2, t * 1.0, 1.05, 2.2, 0.03, 0x2f3236, METALL); b.kugel(0.1, t * 1.0, 1.14, 2.2, 0xf2dca0, GLAS)
        b.fahne = [0, 5.3, -0.6, 0.9]


# ---------- Handel ----------
WARENFARBEN = (0xb5392c, 0xd8a83e, 0x3f6a4a, 0x35506b)
def stand(b, x, z, ry, art, holz=0x7c5a3a):
    """Marktstand mit gestreiftem Tuch und Auslage"""
    with b.bei(x, 0.05, z, ry):
        for a in (-1, 1):
            for c, h in ((0.26, 0.98), (-0.3, 1.2)): b.teil(0.55); b.kasten(0.05, h, 0.05, a * 0.52, h / 2, c, holz, HOLZ, 0.008)
        b.teil(0.65, 0.4); b.kasten(1.1, 0.05, 0.42, 0, 0.5, 0.1, 0xa67c4b, BRETT, 0.01); b.kasten(1.08, 0.42, 0.03, 0, 0.26, 0.28, b.ton(0x8a6641, 0.1), BRETT, 0.008); n = 8
        for i in range(n):
            u, w = -0.62 + 1.24 * i / n, -0.62 + 1.24 * (i + 1) / n; c = [WARENFARBEN[art % 4], 0xe9dfc8][i % 2]; b.teil(0.82, 0.62 if i < 3 else 0.3 + 0.03 * i); P = [(u, 0.98, 0.42), (w, 0.98, 0.42), (w, 1.24, -0.36), (u, 1.24, -0.36)]; b.netz(P, [(0, 1, 2, 3)], c, SACK); b.netz([(p[0], p[1] - 0.012, p[2]) for p in P], [(3, 2, 1, 0)], c, SACK); b.netz([(u, 0.98, 0.42), (w, 0.98, 0.42), ((u + w) / 2, 0.87, 0.425)], [(2, 1, 0), (0, 1, 2)], c, SACK)
        for i in range(3):
            q = -0.35 + i * 0.35; b.teil(0.88, 0.3); b.kasten(0.3, 0.09, 0.3, q, 0.57, 0.1, 0x9b7448, BRETT, 0.008); c = ((0xc2402f, 0x7f9a3a, 0xe2a13c), (0xc98a48, 0xd8b070, 0xb9793a), (0x44698a, 0xb5493a, 0xe6dcc6), (0x8d9094, 0xb8703f, 0xc9a24c))[art % 4][i]
            for k in range(9 if b.fein else 2): b.fels(0.05, q + ((k % 3) - 1) * 0.085, 0.64, 0.1 + ((k // 3) - 1) * 0.085, b.ton(c, 0.12), METALL if art % 4 == 3 else 0, 0.9, 1, 0)

@bau('market', 4, (0, 1, 2, 3, 4))
def market(b, s, v):
    b.hof(3.9, (0x85734f, 0x978a72, 0x9a907e, 0xa39a8a, 0xb0a694)[s], (M['schlicht'], BRUCH, BRUCH, QUADER, QUADER)[s])
    if s == 0:  # Tauschplatz
        huette(b, 1.9, 1.3, 0.95, -0.75, -1.05, 0.75, True); b.tor(-0.75, 0.2, -0.39, 0, 0.6, 0.72, offen=True); b.fenster(-1.4, 0.75, -0.4, 0, 0.22, 0.24); b.vordach(1.5, 1.1, 1.0, 0.95, -1.6); b.kiste(0.7, -1.1, 0.36); b.kiste(1.2, -1.15, 0.36, ry=0.2); b.fass(1.55, -1.0); stand(b, -1.05, 0.85, 0, 1); stand(b, 0.45, 1.05, 0, 0); karren(b, 1.35, 0.1, 2.4, 'sack'); b.saecke(-0.2, 0.15, 4); b.kiste(1.5, 1.35, 0.32, ry=0.4); b.teil(0.9, 0.3); [b.kasten(0.55, 0.03, 0.5, -1.6 + i * 0.03, 0.08 + i * 0.03, 0.05, c, M['fell'], 0.01, ry=i * 0.2) for i, c in enumerate((0x8c5f3c, 0x6d4a30, 0xa98a66))]; b.schornstein(-1.3, 1.5, -1.2, 0.6, 0.11)
    if s == 1:  # Markt mit offener Halle
        b.sockel(2.6, 1.7, 0.2, -0.45, -0.85)
        for x in (-1.65, -0.85, -0.05, 0.75):
            for z in (-1.6, -0.1): b.teil(0.2); b.kasten(0.13, 1.25, 0.13, x, 0.82, z, b.ton(BALKEN, 0.1), HOLZ, 0.015); [b.stange(x, 1.15, z, x + t * 0.25, 1.42, z, 0.035) for t in (-1, 1) if -1.7 < x + t * 0.25 < 0.8]
        b.teil(0.4); [b.kasten(2.6, 0.13, 0.13, -0.45, 1.46, z, BALKEN, HOLZ, 0.015) for z in (-1.6, -0.1)]; b.koerper(2.6, 0.75, 1.7, -0.45, 1.5, -0.85, ph=0.4, giebel=0.85, quer=True); b.sattel(2.6, 1.7, 0.85, -0.45, 2.25, -0.85, True); [b.fenster(x, 1.9, 0.0, 0, 0.26, 0.3, True) for x in (-1.3, -0.45, 0.4)]; [b.fenster(x, 1.9, -1.7, PI, 0.26, 0.3) for x in (-1.0, 0.1)]; b.teil(0.75, 0.6, 3); b.kasten(0.4, 0.45, 0.4, -0.45, 3.2, -0.85, 0xe4d6b8, PUTZ, 0.02); b.walm(0.4, 0.4, 0.4, -0.45, 3.42, -0.85, 0.08, 0.86, 0)
        [b.kiste(x, -1.0, 0.34, 0.2, r) for x, r in ((-1.3, 0.1), (-0.9, -0.1), (0.3, 0.2))]; b.fass(-0.3, -1.1, 0.36, y=0.2); stand(b, -1.1, 1.05, 0, 0); stand(b, 0.35, 1.2, 0, 1); stand(b, 1.45, -0.05, -PI / 2, 2); b.saecke(1.1, -1.4, 5); b.fass(1.55, 1.5); b.kiste(1.3, 1.15, 0.3, ry=0.2)
    if s == 2:  # Handelskontor
        b.sockel(2.3, 1.7, 0.25, -0.65, -0.9); b.koerper(2.3, 1.9, 1.7, -0.65, 0.23, -0.9, giebel=0.95, quer=True); b.sattel(2.3, 1.7, 0.95, -0.65, 2.13, -0.9, True); b.sockel(0.95, 0.95, 0.25, 1.05, -1.1); b.turm(0.9, 2.9, 1.05, -1.1, 0.23, 1.0); [uhr(b, 1.05 + math.sin(a) * 0.45, 2.15, -1.1 + math.cos(a) * 0.45, a, 0.2) for a in (0, PI / 2)]; b.tor(-0.65, 0.23, -0.04, 0, 0.72, 0.95); [b.fenster(x, 0.95, -0.05, 0, 0.32, 0.5, bogen=True) for x in (-1.4, 0.1)]; [b.fenster(x, 1.75, -0.05, 0, 0.26, 0.42) for x in (-1.4, -0.65, 0.1)]; [b.fenster(-1.8, y, z, -PI / 2, 0.26, 0.42) for y in (0.95, 1.75) for z in (-1.3, -0.5)]; [b.fenster(x, y, -1.75, PI, 0.26, 0.42) for x in (-1.3, 0) for y in (0.95, 1.75)]; b.schornstein(-1.4, 2.6, -1.1, 0.8)
        b.teil(0.75, 0.5); b.stange(-0.65, 2.35, -0.1, -0.65, 2.35, 0.45, 0.05); stand(b, -1.2, 1.1, 0, 2); stand(b, 0.25, 1.25, 0, 0); stand(b, 1.5, 0.3, -PI / 2, 1); [b.kiste(x, z, 0.34, y, r) for x, z, y, r in ((1.15, 1.4, 0.05, 0.1), (1.5, 1.5, 0.05, -0.2), (1.3, 1.42, 0.33, 0.3))]; b.fass(-1.75, 0.3); b.fass(-1.5, 0.2, 0.3)
    if s == 3:  # Börse
        b.sockel(3.0, 2.0, 0.4, -0.1, -0.7); b.koerper(3.0, 2.0, 2.0, -0.1, 0.38, -0.7); b.walm(3.0, 2.0, 0.8, -0.1, 2.38, -0.7); b.portikus(1.6, 1.6, -0.1, 0.4, 0.3, 4, 0.5); b.tor(-0.1, 0.4, 0.31, 0, 0.55, 0.95, 0x5a3a28); fenster_rundum(b, 3.0, 2.0, [1.05, 1.95], 4, 3, -0.1, -0.7, 0.28, 0.5, seiten=(0, 1, 1, 1)); [b.fenster(-0.1 + t * 1.15, y, 0.3, 0, 0.28, 0.5) for t in (-1, 1) for y in (1.05, 1.95)]; b.koerper(0.75, 0.7, 0.75, -0.1, 2.85, -0.7, ph=0.55); b.walm(0.75, 0.75, 0.55, -0.1, 3.55, -0.7, 0.1, 0.86, 0); uhr(b, -0.1, 3.2, -0.32, 0, 0.2); [b.schornstein(-0.1 + t * 1.1, 2.6, -1.1, 0.7, 0.12) for t in (-1, 1)]; stand(b, -1.35, 1.35, 0, 0); stand(b, 1.25, 1.35, 0, 3); [b.kiste(1.7, z, 0.32, 0.05, 0.2) for z in (0.15, 0.55)]
    if s == 4:  # Großhandelshaus mit Glasdach
        b.sockel(3.4, 2.5, 0.4, 0, -0.5); b.koerper(3.4, 2.1, 2.5, 0, 0.38, -0.5); b.teil(0.62, 0, 3); b.kasten(3.55, 0.16, 2.65, 0, 2.54, -0.5, b.s['zier'], QUADER, 0.025); n = 9 if b.fein else 5; W = np.linspace(0.12, PI - 0.12, n + 1)
        for i in range(n):  # Tonnengewölbe aus Glas und Eisen
            a, e = W[i], W[i + 1]; f = lambda q, z: (math.cos(q) * 1.0, 2.6 + math.sin(q) * 0.75, z); b.teil(0.78 + 0.01 * i, 0.4 + 0.05 * i); b.flaeche(f(a, 0.55), f(a, -1.55), f(e, -1.55), f(e, 0.55), 0x4a626c, GLAS, 4, 1)
        for z in np.linspace(-1.55, 0.55, 6 if b.fein else 3): b.teil(0.74, 0.7); b.rohr([[math.cos(a) * 1.01, 2.6 + math.sin(a) * 0.76, z, 0.028] for a in W], 0xd8d0c0, METALL, 5, False)
        for z in (-1.55, 0.55): b.teil(0.76, 0.6); b.netz([(0, 2.6, z)] + [(math.cos(a), 2.6 + math.sin(a) * 0.75, z) for a in W], [(0, i + 1, i + 2) if z > 0 else (0, i + 2, i + 1) for i in range(n)], 0x4a626c, GLAS)
        [b.fenster(x, 1.0, 0.75, 0, 0.42, 0.75, bogen=True) for x in (-1.3, 1.3)]; [b.fenster(x, 2.05, 0.75, 0, 0.26, 0.46) for x in (-1.45, -1.1, 1.1, 1.45)]; saeulengang(b, 1.5, 1.35, 0, 0.4, 0.75, 4, 0.4); b.tor(0, 0.4, 0.76, 0, 0.72, 1.1, 0x4a3524, offen=True); fenster_rundum(b, 3.4, 2.5, [1.05, 2.0], 5, 4, 0, -0.5, 0.28, 0.55, seiten=(0, 1, 1, 1)); [stand(b, t * 1.25, 1.55, 0, 1 + t) for t in (-1, 1)]; [busch(b, t * 0.62, 1.7, 0.14, 1.4) for t in (-1, 1)]

@bau('post', 3, (0, 1, 3))
def post(b, s, v):
    b.hof(2.9, (0x7f6b4e, 0x978a72, 0, 0x9a9184)[s], M['schlicht'] if s < 1 else BRUCH); huette(b, 1.6, 1.4, (0.95, 1.1, 0, 1.3)[s], -0.45, -0.55, 0.75); y = 0.2 + (0.95, 1.1, 0, 1.3)[s]; b.tuer(-0.45, 0.2, 0.15, w=0.42, h=0.74); b.fenster(0.35, 0.8, -0.55, PI / 2, 0.24, 0.3); b.fenster(-1.25, 0.8, -0.55, -PI / 2, 0.24, 0.3); b.fenster(-0.45, y + 0.2, 0.15, 0, 0.22, 0.26); b.schornstein(-0.85, y + 0.3, -0.9, 0.7, 0.11); b.vordach(1.3, 0.8, 0.35, 0.95, -0.55, PI / 2)
    b.teil(0.5); b.stange(1.15, 0, 1.1, 1.15, 2.6, 1.1, 0.045); b.teil(0.8, 0.4); b.stange(1.2, 2.35, 1.1, 0.45, 2.35, 1.1, 0.03); [b.stange(x, 2.35, 1.1, x, 2.22, 1.1, 0.008, EISEN, METALL) for x in (0.6, 0.98)]; b.kasten(0.56, 0.42, 0.045, 0.79, 2.02, 1.1, 0x9b7443, BRETT, 0.012); [b.dreh([[0.12, 0], [0.12, 0.012], [0.002, 0.014]], 0.79, 2.02, 1.1 + t * 0.022, 0xd9b04c, METALL, 14, rx=t * PI / 2) for t in (-1, 1)]
    b.kiste(0.75, -0.95, 0.38); b.kiste(0.8, -0.4, 0.34, ry=0.3); b.kiste(0.76, -0.75, 0.3, 0.36, 0.5); b.fass(-1.2, 0.85); b.fass(-0.9, 1.1); b.saecke(0.05, 1.1, 4); karren(b, 0.7, 0.35, 0.3, 'fass'); b.teil(0.9, 0.3); [b.dreh([[0.07, 0], [0.07, 0.5]], 1.05, 0.12 + (i > 1) * 0.12, -0.2 + (i % 2) * 0.15 + 0.6, c, SACK, 10, rz=PI / 2) for i, c in enumerate((0x3f5f88, 0xa23a34, 0xd9c48e))]
    if s == 3: b.schornstein(0.0, 1.9, -0.9, 0.6, 0.1)
    b.fahne = [1.15, 1.9, 1.1, 0.6]


# ---------- Militär ----------
def puppe(b, x, z, ry=0.15):
    """Übungspuppe aus Stroh mit Zielscheibe"""
    with b.bei(x, 0.05, z, ry):
        b.teil(0.85, 0.35); b.stange(0, 0, 0, 0, 1.0, 0, 0.035); b.stange(-0.24, 0.72, 0, 0.24, 0.7, 0, 0.026); b.dreh([[0.05, 0], [0.13, 0.12], [0.145, 0.3], [0.09, 0.4], [0.04, 0.42], [0.1, 0.48], [0.1, 0.58], [0.02, 0.65]], 0, 0.36, 0, b.ton(0xcdb27a, 0.08), STROH, 10); b.dreh([[0.085, 0], [0.085, 0.02], [0.002, 0.021]], 0, 0.58, 0.125, 0xa23a34, SACK, 12, rx=PI / 2); [b.dreh([[0.115, -0.012], [0.132, 0], [0.115, 0.012]], 0, y, 0, 0x7a5c38, STROH, 10) for y in (0.48, 0.77)]

def waffenstaender(b, x, z, ry=0, n=6):
    with b.bei(x, 0.05, z, ry):
        b.teil(0.85, 0.4); b.kasten(0.95, 0.05, 0.06, 0, 0.7, 0, BALKEN, HOLZ, 0.01); [b.kasten(0.06, 0.75, 0.06, t * 0.44, 0.37, 0, BALKEN, HOLZ, 0.01) for t in (-1, 1)]; b.kasten(0.95, 0.05, 0.2, 0, 0.05, 0.1, BALKEN, HOLZ, 0.01)
        for i in range(n): q = -0.36 + i * 0.72 / (n - 1); b.stange(q, 0.08, 0.16, q, 0.6, 0.06, 0.02, 0x6d4a2e); b.stange(q, 0.55, 0.075, q, 1.12, -0.03, 0.011, 0x8a8a8c, METALL)

def kugeln(b, x, z, n=3, r=0.09):
    b.teil(0.9, 0.35)
    for l in range(n):
        for i in range(n - l):
            for k in range(n - l): b.kugel(r, x + (i - (n - l - 1) / 2) * r * 2, 0.05 + r + l * r * 1.45, z + (k - (n - l - 1) / 2) * r * 2, 0x3f3d3b, METALL)

def kanonenrohr(b, L=1.0, c=0x54524f):
    """Rohr entlang +z, Schildzapfen im Ursprung"""
    b.dreh([[0.02, -0.6], [0.05, -0.57], [0.045, -0.53], [0.13, -0.5], [0.14, -0.36], [0.12, -0.3], [0.115, -0.05], [0.125, -0.02], [0.095, 0.02], [0.085, 0.4], [0.11, 0.45], [0.105, 0.5], [0.055, 0.5], [0.05, 0.3]], 0, 0, 0, c, METALL, 14, rx=PI / 2) if L == 1 else None
    b.stange(-0.17, 0, 0, 0.17, 0, 0, 0.035, c, METALL)

@bau('barracks', 4, (1, 2, 3, 4))
def barracks(b, s, v):
    b.hof(3.9, (0, 0x8b7d66, 0x8f8676, 0x9a9184, 0xaaa08e)[s], BRUCH if s < 4 else QUADER); h = (0, 1.7, 1.85, 2.0, 2.1)[s]; dh = (0, 0.85, 0.9, 0.8, 0.6)[s]; w, d = 1.8, 3.3; x, z = -0.9, -0.1
    b.sockel(w, d, 0.26, x, z)
    if s == 2: b.koerper(w - 0.1, 0.95, d - 0.1, x, 0.24, z, wand=0xa79d8c, wm=BRUCH); oben_fach(b, w, d, h - 0.95, x, 1.19, z, giebel=dh); b.sattel(w, d, dh, x, 0.24 + h, z)
    elif s == 4: b.koerper(w, h, d, x, 0.24, z); b.walm(w, d, dh, x, 0.24 + h, z)
    else: b.koerper(w, h, d, x, 0.24, z, giebel=dh); b.sattel(w, d, dh, x, 0.24 + h, z)
    b.tor(x, 0.24, z + d / 2 + 0.01, 0, 0.72, 0.95); fenster_rundum(b, w, d, [0.95, 0.24 + h * 0.78], 2, 4, x, z, 0.26, 0.4, laden=s == 1, tx=x, bogen=s > 2); b.schornstein(x - 0.45, 0.24 + h + dh * 0.4, z - 0.9, 0.8); b.schornstein(x + 0.45, 0.24 + h + dh * 0.4, z + 0.5, 0.7, 0.11); b.banner(x, 1.75 if s < 3 else 1.85, z + d / 2 + 0.02, 0, 0.3, 0.55)
    if s < 3: huette(b, 1.55, 1.35, 1.2, 1.0, -1.15, 0.65, True); b.tuer(0.75, 0.2, -0.475); b.fenster(1.35, 0.85, -0.475, 0, 0.26, 0.34); b.fenster(1.775, 0.85, -1.15, PI / 2, 0.24, 0.32)
    else: b.sockel(1.4, 1.3, 0.26, 1.1, -1.15); b.turm(1.25, 2.7, 1.1, -1.15, 0.24, 0.75); uhr(b, 1.1, 2.15, -0.52, 0, 0.2); b.tuer(1.1, 0.24, -0.52); b.fenster(1.1, 1.5, -0.525, 0, 0.26, 0.4)
    [puppe(b, 0.55 + i * 0.52, 1.35, 0.15 - i * 0.1) for i in range(3)]; waffenstaender(b, 1.6, 0.3, -PI / 2); kugeln(b, 0.45, -0.1) if s > 1 else b.fass(0.4, 0.0); b.kiste(0.5, 0.5, 0.32, ry=0.3); b.zaun([(0.2, 1.85), (1.85, 1.85), (1.85, 1.0)]); b.fahne = [1.1 if s > 2 else 1.0, (0, 2.0, 2.0, 3.65, 3.65)[s], -1.15, 0.85]
    if s == 4: [busch(b, x + t * 0.62, 1.75, 0.14, 1.5) for t in (-1, 1)]

@bau('stable', 4, (1, 2, 3))
def stable(b, s, v):
    b.hof(3.9, 0x8b7658, M['schlicht']); h = (0, 1.4, 1.5, 1.6)[s]; w, d = 3.3, 1.55; z = -1.0
    if s == 2: b.sockel(w, d, 0.2, 0, z); b.koerper(w, h, d, 0, 0.2, z, giebel=0.95, quer=True, wand=0xa79d8c, wm=BRUCH); b.sattel(w, d, 0.95, 0, 0.2 + h, z, True)
    else: huette(b, w, d, h, 0, z, 0.95, True)
    b.tor(0, 0.2, z + d / 2 + 0.01, 0, 0.8, 1.15, offen=True); f = z + d / 2
    for x in (-1.2, 1.2):  # Boxen mit halbhoher Tür
        b.teil(0.55); b.kasten(0.64, 1.0, 0.03, x, 0.7, f + 0.005, 0x14100c, 0, 0); b.teil(0.65, 0.4); b.kasten(0.64, 0.5, 0.05, x, 0.45, f + 0.03, b.ton(0x8d6a42, 0.08), BRETT, 0.012); b.teil(0.55, 0, 3); [b.kasten(0.07, 1.1, 0.08, x + t * 0.35, 0.73, f + 0.03, b.s['zier'] if s > 1 else BALKEN, HOLZ if s < 2 else QUADER, 0.012) for t in (-1, 1)]; b.kasten(0.84, 0.09, 0.09, x, 1.27, f + 0.03, b.s['zier'] if s > 1 else BALKEN, HOLZ if s < 2 else QUADER, 0.012)
        b.teil(0.7, 0.4); b.kasten(0.6, 0.06, 0.03, x, 0.45, f + 0.065, BALKEN, HOLZ, 0.006, rz=0.6); pferdekopf(b, x, 0.75, f + 0.02, 0.25 if x < 0 else -0.3, 0x6b4a30 if x < 0 else 0x3a2a20)
    y = 0.2 + h; gaube(b, 0, y + 0.18, f - 0.12, 0.6, 0.55, 0.6); b.teil(0.8, 0.5); b.stange(0, y + 0.85, f - 0.1, 0, y + 0.85, f + 0.35, 0.035); b.stange(0, y + 0.82, f + 0.32, 0, y + 0.45, f + 0.32, 0.01, 0xb79c6c, SACK); [b.fenster(t * w / 2, 0.95, z, t * PI / 2, 0.24, 0.3) for t in (-1, 1)]; [b.fenster(q, 0.95, z - d / 2, PI, 0.24, 0.3) for q in (-1.1, 0, 1.1)]
    b.zaun([(-1.85, 0.0), (-1.85, 1.85), (-0.45, 1.85)]); b.zaun([(0.45, 1.85), (1.85, 1.85), (1.85, 0.0)]); b.teil(0.9, 0.35); b.dreh([[0.42, 0], [0.45, 0.16], [0.36, 0.46], [0.18, 0.72], [0.03, 0.82]], 1.3, 0.05, 1.25, 0xcdb064, STROH, 14, unrund=0.12); b.stange(1.0, 0.1, 1.5, 1.35, 1.0, 1.25, 0.018)
    ballen(b, 0.62, 1.5, ry=0.2); ballen(b, 0.55, 1.1, ry=0.1); ballen(b, 0.6, 1.3, 0.33, 0.5); karren(b, -0.6, 0.55, 0.5, 'heu')
    b.teil(0.75, 0.4); b.kasten(0.95, 0.05, 0.3, -1.1, 0.15, 1.35, 0x7b5d3c, BRETT, 0.01); [b.kasten(0.95, 0.2, 0.04, -1.1, 0.24, 1.35 + t * 0.14, 0x86643f, BRETT, 0.01) for t in (-1, 1)]; [b.kasten(0.04, 0.24, 0.3, -1.1 + t * 0.46, 0.22, 1.35, 0x7b5d3c, BRETT, 0.01) for t in (-1, 1)]; b.kasten(0.88, 0.01, 0.25, -1.1, 0.29, 1.35, 0x6f8f98, GLAS, 0); b.banner(-0.62, 1.55, f + 0.02, 0, 0.24, 0.5)

def pferdekopf(b, x, y, z, ry, c):
    with b.bei(x, y, z, ry):
        b.teil(0.94, 0.3); b.rohr([[0, -0.1, -0.18, 0.13], [0, 0.12, 0.02, 0.11], [0, 0.3, 0.12, 0.09]], c, M['fell'], 9); b.rohr([[0, 0.32, 0.08, 0.075], [0, 0.29, 0.2, 0.08], [0, 0.18, 0.36, 0.055], [0, 0.13, 0.42, 0.05]], c, M['fell'], 9)
        [b.rohr([[t * 0.045, 0.36, 0.08, 0.025], [t * 0.055, 0.47, 0.07, 0.004]], c, M['fell'], 5) for t in (-1, 1)]; b.rohr([[0, 0.4, 0.08, 0.03], [0, 0.32, -0.02, 0.035], [0, 0.1, -0.12, 0.035]], 0x1e1712, M['haar'], 5); [b.kugel(0.014, t * 0.07, 0.3, 0.2, 0x0c0a09, GLAS) for t in (-1, 1)]

@bau('tower', 2, (1, 2, 3, 4))
def tower(b, s, v):
    b.hof(1.85, (0, 0x857a6a, 0x8f8676, 0x9a9184, 0x9b968c)[s], BRUCH if s < 4 else QUADER); T = []
    zinnen = lambda n, r, y, c, m: [(b.teil(0.72, 0.5 if i % 3 == 1 else 0, 3), b.kasten(0.3 if n < 11 else 0.24, 0.3, 0.13, math.sin(i / n * 2 * PI) * r, y + 0.15, math.cos(i / n * 2 * PI) * r, b.ton(c, 0.06), m, 0.02, ry=i / n * 2 * PI)) for i in range(n)]
    if s == 1:  # Holzturm auf Steinfuß
        b.sockel(1.3, 1.3, 0.3); b.koerper(1.3, 1.15, 1.3, 0, 0.25, 0, wand=0xa79d8c, wm=BRUCH); b.tuer(0, 0.25, 0.655, w=0.42, h=0.75)
        for a in (-1, 1):
            for c in (-1, 1): b.teil(0.3); b.stange(a * 0.55, 1.3, c * 0.55, a * 0.5, 3.0, c * 0.5, 0.075, b.ton(BALKEN, 0.1))
        b.koerper(1.08, 1.55, 1.08, 0, 1.4, 0, ph=0.3); [b.fenster(math.sin(a) * 0.54, 2.2, math.cos(a) * 0.54, a, 0.12, 0.36) for a in (0, PI / 2, PI, -PI / 2)]; b.teil(0.6); b.kasten(1.65, 0.1, 1.65, 0, 3.0, 0, 0x8a6a46, BRETT, 0.015); [b.stange(a * 0.5, 2.6, c * 0.5, a * 0.76, 2.97, c * 0.76, 0.04) for a in (-1, 1) for c in (-1, 1)]
        for t in (-1, 1):
            for i in range(5 if b.fein else 2): q = -0.62 + i * 1.24 / (4 if b.fein else 1); b.teil(0.68, 0.45 if i % 2 else 0); b.kasten(0.29, 0.42, 0.05, q, 3.26, t * 0.78, b.ton(0x86643f, 0.12), BRETT, 0.01); b.kasten(0.05, 0.42, 0.29, t * 0.78, 3.26, q, b.ton(0x86643f, 0.12), BRETT, 0.01)
        for a in (-1, 1):
            for c in (-1, 1): b.teil(0.7); b.kasten(0.1, 0.95, 0.1, a * 0.7, 3.5, c * 0.7, BALKEN, HOLZ, 0.012)
        b.walm(1.5, 1.5, 0.95, 0, 3.95, 0, 0.18, 0.8, 0); b.fahne = [0, 4.8, 0, 0.7]
    if s in (2, 3):
        W = 0xb9ae9b if s == 2 else 0xa6614a; m = QUADER if s == 2 else ZIEGEL; P = [[0.9, 0.05], [0.8, 0.45], [0.72, 1.4], [0.69, 2.3], [0.67, 3.0]]
        for i in range(4): b.teil(0.08 + 0.13 * i, 0.75 if i == 3 else 0, 2 if i else 0); b.dreh([P[i], P[i + 1]], 0, 0, 0, W if i else 0x9d9382, m if i else BRUCH, 22)
        b.teil(0.55, 0, 3); [b.dreh([[r, -0.05], [r + 0.06, -0.02], [r + 0.06, 0.03], [r, 0.05]], 0, y, 0, b.s['zier'], QUADER, 22) for r, y in ((0.79, 0.5), (0.7, 1.95))]
        for i in range(12): a = i / 12 * 2 * PI; b.teil(0.58, 0, 3); b.kasten(0.13, 0.3, 0.26, math.sin(a) * 0.76, 2.98, math.cos(a) * 0.76, b.s['zier'], QUADER, 0.02, ry=a)
        b.teil(0.64); b.dreh([[0.66, 0], [0.93, 0.02], [0.93, 0.16], [0.002, 0.17]], 0, 3.1, 0, b.s['zier'], QUADER, 22); zinnen(10, 0.86, 3.26, W, m); b.teil(0.45); b.kasten(0.62, 0.9, 0.3, 0, 0.5, 0.74, W, m, 0.02); b.tuer(0, 0.08, 0.89, w=0.38, h=0.68)
        for a, y in ((0.0, 2.3), (2.1, 1.5), (4.2, 1.5), (3.1, 2.4), (1.2, 2.45), (5.1, 2.45)): r = np.interp(y, [q[1] for q in P], [q[0] for q in P]); b.fenster(math.sin(a) * r, y, math.cos(a) * r, a, 0.09, 0.36)
        laterne(b, 0.32, 0.95, 0.88); b.banner(0, 3.05, 0.98, 0, 0.32, 0.8)
        if s == 2: b.teil(0.7); [b.kasten(0.1, 0.85, 0.1, math.sin(a) * 0.72, 3.68, math.cos(a) * 0.72, BALKEN, HOLZ, 0.015, ry=a) for a in (i / 6 * 2 * PI for i in range(6))]; kegeldach(b, 1.02, 1.05, 0, 4.08, 0, 0.8); b.fahne = [0, 5.05, 0, 0.7]
        else:
            def geschuetz(q): q.dreh([[0.34, 0], [0.34, 0.08], [0.12, 0.12]], 0, 0, 0, 0x6b4e32, BRETT, 14); [q.kasten(0.07, 0.3, 0.5, t * 0.17, 0.22, -0.05, 0x5b412b, HOLZ, 0.015) for t in (-1, 1)]; q.stapel.append(q.stapel[-1] @ lib.lage(0, 0.38, 0, -0.08)); kanonenrohr(q); q.stapel.pop()
            T.append(('pendel', 'y', (0, 3.27, 0), 0.35, geschuetz)); kugeln_oben(b); b.fahne = [0.55, 3.25, -0.55, 0.75]
    if s == 4:  # Bastion mit gepanzerter Drehkuppel
        C = 0xaaa598; b.teil(0.08); b.dreh([[0.98, 0], [0.92, 0.6]], 0, 0.05, 0, 0x9b968c, QUADER, 8)
        for i in range(4): b.teil(0.15 + 0.12 * i, 0.7 if i == 3 else 0, 2); b.dreh([[0.86 - 0.03 * i, 0.65 + 0.6 * i], [0.84 - 0.03 * i, 1.24 + 0.6 * i]], 0, 0, 0, b.ton(C, 0.03), QUADER, 8); b.teil(0.2 + 0.12 * i); b.dreh([[0.8 - 0.03 * i, 1.23 + 0.6 * i], [0.8 - 0.03 * i, 1.27 + 0.6 * i]], 0, 0, 0, 0x6d685e, QUADER, 8)
        b.teil(0.64, 0, 3); b.dreh([[0.76, 0], [0.98, 0.1], [0.98, 0.3], [0.86, 0.3], [0.86, 0.2], [0.002, 0.2]], 0, 3.02, 0, 0xb9b4a6, QUADER, 8); b.tuer(0, 0.1, 0.92, w=0.4, h=0.78, c=0x4c5a50)
        for k in range(8):
            a = (k + 0.5) / 8 * 2 * PI
            for y in (1.55, 2.5): b.teil(0.5, 0.6); r = 0.76 if y < 2 else 0.72; b.kasten(0.34, 0.12, 0.06, math.sin(a) * r, y, math.cos(a) * r, 0x14110e, 0, 0, ry=a); b.kasten(0.44, 0.05, 0.12, math.sin(a) * r, y + 0.1, math.cos(a) * r, 0xc4bfb2, QUADER, 0.012, ry=a)
        def kuppel(q): q.dreh([[0.6, 0], [0.62, 0.1], [0.58, 0.3], [0.42, 0.5], [0.2, 0.6], [0.02, 0.62]], 0, 0, 0, 0x5c666b, METALL, 20); [q.kugel(0.018, math.sin(a) * 0.61, 0.14, math.cos(a) * 0.61, 0x7b8084, METALL) for a in np.arange(12) * PI / 6]; [q.rohr([[t * 0.14, 0.27, 0.45, 0.07], [t * 0.14, 0.3, 0.75, 0.055], [t * 0.14, 0.33, 1.2, 0.045], [t * 0.14, 0.335, 1.28, 0.06]], 0x3f4448, METALL, 10) for t in (-1, 1)]; q.dreh([[0.14, 0], [0.14, 0.1], [0.02, 0.13]], 0, 0.58, -0.12, 0x4c5156, METALL, 12)
        T.append(('pendel', 'y', (0, 3.24, 0), 0.35, kuppel)); b.banner(0, 2.95, 0.84, 0, 0.32, 0.8); b.fahne = [0.62, 3.3, -0.62, 0.8]
    return T

def kugeln_oben(b):
    b.teil(0.88, 0.4)
    for i in range(6): b.kugel(0.075, -0.5 + (i % 3) * 0.13, 3.34 + (i // 3) * 0.11, -0.5 + (i // 3) * 0.05, 0x3f3d3b, METALL)

@bau('foundry', 4, (2, 3, 4))
def foundry(b, s, v):
    b.hof(3.9, 0x857c70, BRUCH if s < 4 else QUADER); x, z = -0.4, -0.55
    if s == 2: b.sockel(2.7, 2.2, 0.25, x, z); b.koerper(2.7, 1.6, 2.2, x, 0.23, z, wand=0xa79d8c, wm=BRUCH); b.walm(2.7, 2.2, 0.95, x, 1.83, z)
    else: b.sockel(2.7, 2.2, 0.25, x, z); b.koerper(2.7, 1.75, 2.2, x, 0.23, z, wand=0xa85f47 if s == 4 else None, wm=ZIEGEL); b.saege(2.8, 2.3, 0.6, 3, x, 1.98, z)
    f = z + 1.1; b.tor(x, 0.23, f + 0.01, 0, 0.95, 1.15, offen=True); b.teil(0.75); b.kasten(0.62, 0.62, 0.04, x, 0.55, f + 0.02, 0x7a4c3a, ZIEGEL, 0.01); b.kasten(0.32, 0.3, 0.03, x, 0.46, f + 0.04, 0xff6a1c, GLAS, 0); [b.fenster(x + t * 0.98, 1.05, f, 0, 0.34, 0.5, bogen=True) for t in (-1, 1)]; [b.fenster(x - 1.35, 1.05, q, -PI / 2, 0.34, 0.5, bogen=True) for q in (-1.1, -0.1)]; [b.fenster(x + q, 1.05, z - 1.1, PI, 0.34, 0.5, bogen=True) for q in (-0.8, 0.1)]
    if s == 2:  # gedrungener Schachtofen mit Haube
        for i in range(5): t = i / 5; b.teil(0.2 + 0.12 * i, 0.75 if i == 4 else 0); b.dreh([[0.5 - 0.24 * t, 3.0 * t], [0.5 - 0.24 * (t + 0.2), 3.0 * (t + 0.2)]], 1.42, 0.05, -1.1, b.ton(0xa0664c, 0.05), ZIEGEL, 18)
        [(b.teil(0.35 + 0.12 * i, 0.6), b.dreh([[r + 0.004, -0.025], [r + 0.02, 0], [r + 0.004, 0.025]], 1.42, y, -1.1, EISEN, METALL, 18)) for i, (r, y) in enumerate(((0.4, 1.25), (0.34, 2.0), (0.29, 2.65)))]; b.teil(0.9, 0.7); b.dreh([[0.26, 0], [0.34, 0.08], [0.34, 0.2], [0.24, 0.22], [0.22, 0.05]], 1.42, 3.03, -1.1, 0x7c4a3a, ZIEGEL, 18); b.rauch += [[1.42, 3.4, -1.1]] * 2
    else: b.schlot(1.45, -1.25, 3.9 if s == 3 else 4.4, 0.24); b.schlot(1.45, -0.5, 3.4 if s == 3 else 4.0, 0.22)
    for i in range(3):  # gegossene Rohre auf Böcken
        with b.bei(0.62 + i * 0.4, 0.27, 1.4): b.teil(0.9, 0.4); kanonenrohr(b, 1.0, 0xb58f4a if i == 1 and s < 4 else 0x54524f); [b.kasten(0.32, 0.12, 0.08, 0, -0.16, q, BALKEN, HOLZ, 0.012) for q in (-0.35, 0.3)]
    kugeln(b, -1.5, 1.45, 4, 0.085); b.teil(0.85); b.dreh([[0.17, 0], [0.16, 0.36]], 1.35, 0.05, 0.35, 0x75583a, M['borke_eiche'], 10); b.teil(0.9, 0.4); b.kasten(0.13, 0.1, 0.24, 1.35, 0.46, 0.35, 0x55534f, METALL, 0.02); b.kasten(0.16, 0.08, 0.4, 1.35, 0.55, 0.35, 0x5d5b57, METALL, 0.02); b.haufen(-0.65, 1.45, 0.34, 0.24, KOHLE); b.staemme(-1.72, 0.75, PI / 2, 0.7, 2, 0.07)
    if s == 4: b.gleis(-1.8, 1.85, 0.85); b.wagen(0.3, 0.85, 0, KOHLE)


# ---------- Felder ----------
def furchen(b, x0, x1, z0, z1, d, ok, c=0x77553a):
    """Aufgeworfene Reihen dort, wo ok gilt; die Pflanzen setzt das Spiel"""
    z = z0
    while z <= z1 + 1e-6:
        L = [q for q in np.arange(x0, x1 + 0.01, 0.1) if ok(q, z)]
        if len(L) > 3: n = max(3, int((L[-1] - L[0]) / 0.25)) if b.fein else 2; b.teil(0.4); b.rohr([[L[0] + (L[-1] - L[0]) * i / (n - 1), 0.045 + b.r(-0.012, 0.012), z + b.r(-0.02, 0.02), 0.085] for i in range(n)], b.ton(c, 0.08), M['schlicht'], 6)
        z += d

def fluegel(q, L=1.75, c=0xe6dcc2):
    for i in range(4):
        with q.bei(0, 0, 0, 0, 0, i * PI / 2):
            q.kasten(0.075, L, 0.06, 0, L / 2, 0, 0x5b412b, HOLZ, 0.012); [q.kasten(0.4, 0.02, 0.018, 0.17, 0.42 + k * (L - 0.5) / 8, 0.01, 0x7d5d3c, HOLZ, 0) for k in range(9)]; q.kasten(0.016, L - 0.45, 0.016, 0.36, 0.4 + (L - 0.45) / 2, 0.01, 0x7d5d3c, HOLZ, 0)
            q.flaeche((0.03, 0.42, 0.03), (0.36, 0.42, 0.03), (0.36, L - 0.03, 0.03), (0.03, L - 0.03, 0.03), c, SACK, 3, 6, 0.045); q.netz([(0.03, 0.42, 0.0), (0.36, 0.42, 0.0), (0.36, L - 0.03, 0.0), (0.03, L - 0.03, 0.0)], [(3, 2, 1, 0)], c, SACK)
    q.kugel(0.13, 0, 0, 0.04, 0x4c3826, HOLZ)

@bau('mill', 4, (1, 2, 3))
def mill(b, s, v):
    b.hof(3.9, 0x75553a, M['schlicht']); furchen(b, -1.8, 1.8, -1.75, 1.8, 0.35, lambda x, z: x > 0.5 or z > 0.65); X, Z = -0.7, -0.7; w, m = (b.s['wand'], b.s['wm']) if s != 2 else (0xb0a693, BRUCH); P = [[0.97, 0.45], [0.86, 1.1], [0.75, 1.75], [0.67, 2.3], [0.63, 2.65]]
    b.teil(0.05); b.dreh([[1.1, -0.6], [1.1, 0.42], [1.03, 0.5], [0.9, 0.5]], X, 0, Z, b.s['sc'], BRUCH, 24)
    for i in range(4): b.teil(0.12 + 0.12 * i, 0.7 if i == 3 else 0, 2); b.dreh([P[i], P[i + 1]], X, 0, Z, w, m, 24)
    if s == 1:  # Ständerwerk
        for i in range(10): a = (i + 0.5) / 10 * 2 * PI; b.teil(0.3, 0, 3); b.stange(X + math.sin(a) * 0.98, 0.45, Z + math.cos(a) * 0.98, X + math.sin(a) * 0.64, 2.64, Z + math.cos(a) * 0.64, 0.04, b.s['zier'])
    b.teil(0.56, 0, 3); b.dreh([[0.63, -0.08], [0.71, -0.03], [0.73, 0.05], [0.65, 0.08]], X, 2.66, Z, b.s['zier'], HOLZ if s < 3 else QUADER, 22); n = 16 if b.fein else 8; b.teil(0.5); b.dreh([[0.75, 0], [1.22, 0], [1.22, 0.055], [0.75, 0.055]], X, 1.2, Z, 0x8a6a46, BRETT, 22)
    for i in range(n): a = i / n * 2 * PI; S, K = math.sin(a), math.cos(a); b.teil(0.6, 0.45 if i % 3 == 0 else 0); b.kasten(0.045, 0.34, 0.045, X + S * 1.16, 1.42, Z + K * 1.16, BALKEN, HOLZ, 0.008, ry=a); b.stange(X + S * 0.9, 0.8, Z + K * 0.9, X + S * 1.16, 1.19, Z + K * 1.16, 0.026) if i % 2 else None
    b.teil(0.64, 0.6); b.rohr([[X + math.sin(a) * 1.16, 1.59, Z + math.cos(a) * 1.16, 0.022] for a in np.linspace(0, 2 * PI, 25 if b.fein else 9)], 0x86643f, HOLZ, 5, False)
    kegeldach(b, 0.84, 0.95, X, 2.7, Z); b.teil(0.45); b.kasten(0.62, 0.9, 0.34, X, 0.62, Z + 0.86, w, m, 0.02); b.tuer(X, 0.12, Z + 1.035, w=0.42, h=0.72)
    for a, y in ((2.0, 0.85), (4.3, 0.85), (1.1, 1.95), (5.2, 1.95), (PI, 1.95)): r = np.interp(y, [q[1] for q in P], [q[0] for q in P]); b.fenster(X + math.sin(a) * r, y, Z + math.cos(a) * r, a, 0.2, 0.3)
    b.teil(0.8); b.kasten(0.34, 0.34, 0.4, X, 2.9, Z + 0.6, b.s['zier'], HOLZ, 0.03); b.stange(X, 2.9, Z + 0.55, X, 2.9, Z + 1.1, 0.06, DUNKEL); b.stange(X, 3.0, Z - 0.65, X, 1.35, Z - 1.18, 0.04); b.saecke(X + 0.55, Z + 1.12, 3); b.sack(X - 0.6, Z + 1.1); karren(b, 0.05, -1.55, 0.25, 'sack'); b.zaun([(-1.88, 1.9), (1.88, 1.9), (1.88, -1.88)])
    return [('dreh', 'z', (X, 2.9, Z + 1.14), 0.9, fluegel)]

@bau('plantation', 4, (2, 3, 4))
def plantation(b, s, v):
    b.hof(3.9, 0x6d4a30, M['schlicht']); furchen(b, -1.75, 1.75, -1.7, 1.75, 0.46, lambda x, z: x > 0.35 or z > 0.35); x, z = -0.85, -0.85
    b.teil(0.04); b.kasten(2.1, 0.14, 2.1, x, 0.03, z, 0x8b7d66, BRUCH, 0.03)
    if s == 2: huette(b, 1.7, 1.45, 1.3, x, z - 0.15, 0.85, True); b.vordach(1.8, 0.55, x, 1.05, z + 0.57); b.tuer(x, 0.2, z + 0.575); [b.fenster(x + t * 0.52, 0.85, z + 0.575, 0, 0.24, 0.36, True) for t in (-1, 1)]; [b.fenster(x + t * 0.85, 0.85, z - 0.15, t * PI / 2) for t in (-1, 1)]; gaube(b, x, 1.68, z + 0.35, 0.4, 0.38); b.schornstein(x + 0.55, 1.9, z - 0.3, 0.75, 0.12)
    else:  # Herrenhaus mit Säulenveranda
        b.s = dict(b.s, wand=0xe9e0cc, wm=M['schlicht'], zier=0xf1ead8, dach=b.s['dach'] if s == 3 else 0x59636d, dm='schiefer'); b.sockel(1.8, 1.35, 0.26, x, z - 0.2); b.koerper(1.8, 1.75, 1.35, x, 0.24, z - 0.2, ecken=False); b.walm(1.8, 1.35, 0.7, x, 1.99, z - 0.2); f = z + 0.475; saeulengang(b, 1.7, 1.62, x, 0.24, f, 5, 0.42, balkon=False); b.tuer(x, 0.24, f + 0.005, stufen=False); [b.fenster(x + t * 0.55, y, f, 0, 0.26, 0.44, True) for t in (-1, 1) for y in (0.85, 1.55)]; b.fenster(x, 1.55, f, 0, 0.26, 0.44); [b.fenster(x + t * 0.9, y, z - 0.2, t * PI / 2, 0.26, 0.44) for t in (-1, 1) for y in (0.85, 1.55)]; [b.schornstein(x + t * 0.6, 2.25, z - 0.35, 0.65, 0.1) for t in (-1, 1)]
    b.fass(-1.7, 0.2); b.saecke(-0.3, 0.12, 3); karren(b, 0.05, -1.3, PI / 2, 'sack'); b.zaun([(-1.9, 1.9), (1.9, 1.9), (1.9, -1.9)])
    if s == 4: b.kessel(0.26, 0.9, -1.62, -1.62, c=0x9aa0a2)


# ---------- Mauer und Tor: Einzelteile, das Spiel setzt sie zusammen ----------
def pfahl(b, x, z, h, r=0.12): b.teil(0); b.rohr([[x, -0.6, z, r * 1.08], [x + r * 0.08, h * 0.5, z, r * 1.02], [x, h, z, r * 0.96], [x, h + 0.2, z, 0.012]], b.ton(0x7a5b3e, 0.16), HOLZ, 9)
def mauerpfosten(b, stein):
    if not stein: pfahl(b, 0, 0, 1.3, 0.15); b.dreh([[0.165, -0.03], [0.185, 0], [0.165, 0.03]], 0, 0.9, 0, 0xb9a37a, STROH, 9); return
    b.teil(0); b.kasten(0.54, 2.44, 0.54, 0, 0.16, 0, 0xa79a84, BRUCH, 0.03)
    for i in range(4): [b.kasten(0.2 if i % 2 else 0.27, 0.27, 0.27 if i % 2 else 0.2, a * (0.29 - (0.1 if i % 2 else 0.135)), 0.24 + i * 0.3, c * (0.29 - (0.135 if i % 2 else 0.1)), b.ton(0xbbae97, 0.08), QUADER, 0.02) for a in (-1, 1) for c in (-1, 1)]
    b.kasten(0.68, 0.14, 0.68, 0, 0.08, 0, 0xb0a48e, QUADER, 0.035); b.kasten(0.68, 0.1, 0.68, 0, 1.42, 0, 0xc2b69e, QUADER, 0.03); b.dreh([[0.42, 0], [0.4, 0.06], [0.03, 0.3]], 0, 1.47, 0, 0xc9bda6, QUADER, 4, ry=PI / 4)
def mauerstueck(b, stein):
    """Halbes Verbindungsstück entlang +z, Länge 0,5"""
    if not stein:
        pfahl(b, 0, 0.2, 1.12, 0.105); pfahl(b, 0, 0.4, 1.22, 0.1); [b.kasten(0.06, 0.1, 0.54, x, y, 0.25, b.ton(0x94714a, 0.1), HOLZ, 0.015) for x, y in ((0.12, 0.82), (-0.12, 0.36))]; [b.kasten(0.13, 0.03, 0.04, x * 0.6, y, z, 0xb9a37a, STROH, 0) for x, y in ((0.12, 0.82), (-0.12, 0.36)) for z in (0.2, 0.4)]; return
    b.teil(0); b.kasten(0.36, 2.2, 0.52, 0, 0.05, 0.25, 0xa79a84, BRUCH, 0); [b.kasten(0.4, 0.3, 0.5, 0, y, 0.25, 0xbdb09a, BRUCH, 0.045) for y in (0.3, 0.61, 0.92)]; b.kasten(0.48, 0.13, 0.5, 0, 0.07, 0.25, 0xb0a48e, QUADER, 0.025); b.kasten(0.48, 0.08, 0.5, 0, 1.13, 0.25, 0xc2b69e, QUADER, 0.02)
    [b.kasten(0.03, 0.13, 0.2, a * 0.205, y, z, b.ton(0xb5a88f, 0.1), QUADER, 0.012) for a in (-1, 1) for y, z in ((0.42, 0.3), (0.78, 0.18))]; b.kasten(0.38, 0.24, 0.25, 0, 1.28, 0.375, b.ton(0xab9e88, 0.05), BRUCH, 0.02); b.kasten(0.46, 0.06, 0.28, 0, 1.42, 0.375, 0xc9bda6, QUADER, 0.02)
def torbau(b, L, stein):
    x = L / 2 - 0.4; alt = b.s; b.s = dict(STIL[2], dach=0x9a5a40) if stein else STIL[0]
    for t in (-1, 1):
        if stein:
            b.teil(0); b.kasten(0.78, 3.3, 0.88, t * x, 0.55, 0, 0xa79a84, BRUCH, 0.04); [b.kasten(0.2 if i % 2 else 0.28, 0.27, 0.28 if i % 2 else 0.2, t * x + a * (0.41 - (0.1 if i % 2 else 0.14)), 0.3 + i * 0.3, c * (0.46 - (0.14 if i % 2 else 0.1)), b.ton(0xbbae97, 0.08), QUADER, 0.02) for i in range(6) for a in (-1, 1) for c in (-1, 1)]; [b.kasten(0.9, 0.1, 1.0, t * x, y, 0, 0xc2b69e, QUADER, 0.03) for y in (0.1, 1.42, 2.16)]
            for c in (-1, 1): b.kasten(0.09, 0.36, 0.03, t * x, 1.78, c * 0.44, 0x100c0a, 0, 0); b.kasten(0.2, 0.05, 0.07, t * x, 1.99, c * 0.45, 0xc2b69e, QUADER, 0.012)
            b.walm(0.8, 0.9, 0.65, t * x, 2.21, 0, 0.14); laterne(b, t * (x - 0.3), 1.2, 0.45)
        else: [pfahl(b, t * x + a * 0.25, c * 0.25, 2.0, 0.125) for a in (-1, 1) for c in (-1, 1)]; b.teil(0); b.kasten(0.78, 0.07, 0.78, t * x, 1.35, 0, 0x94714a, BRETT, 0.015); [b.stange(t * x - 0.25, 0.3, c * 0.38, t * x + 0.25, 1.25, c * 0.38, 0.035) for c in (-1, 1)]; b.walm(0.8, 0.8, 0.5, t * x, 2.12, 0, 0.16)
    w = L - 1.2; b.teil(0); b.kasten(w, 0.34, 0.5, 0, 1.98, 0, 0xa79a84 if stein else 0x6b4a2c, BRUCH if stein else HOLZ, 0.03)
    if stein: [b.kasten(w / 9 - 0.01, 0.24, 0.56, (i - 4) * 0.13 * w * 0.85, 1.86 - abs(i - 4) * 0.016, 0, b.ton(0xc2b69e, 0.06), QUADER, 0.02, rz=-(i - 4) * 0.08) for i in range(9)]
    b.sattel(w - 0.15, 0.62, 0.26, 0, 2.14, 0, True, 0.08); b.s = alt
def torfluegel(b, w):
    """Torflügel, Angel im Ursprung, Fläche nach +x"""
    b.teil(0); n = max(4, round(w / 0.15)); [b.kasten(w / n - 0.008, 1.7, 0.07, w * (i + 0.5) / n, 0.88, 0, b.ton(0x86623e, 0.1), HOLZ, 0.012) for i in range(n)]
    for y in (0.4, 1.35):
        b.kasten(w * 0.92, 0.11, 0.05, w / 2, y, 0.05, 0x74532f, HOLZ, 0.012)
        for z in (-0.045, 0.082): b.kasten(w * 0.86, 0.05, 0.016, w * 0.45, y, z, 0x4a4846, METALL, 0.006); [b.kasten(0.034, 0.034, 0.03, w * (0.12 + i * 0.22), y, z, 0x5a5854, METALL, 0) for i in range(4)]
    b.kasten(0.09, 1.32, 0.045, w / 2, 0.88, 0.045, 0x74532f, HOLZ, 0.012, rz=0.42 * min(1, w / 0.7)); b.rohr([[w * 0.86 + 0.06 * math.cos(a), 0.88 + 0.06 * math.sin(a), 0.09, 0.012] for a in np.linspace(0, 2 * PI, 13)], 0x4a4846, METALL, 5, False)
def riegel(b): b.teil(0); [b.kasten(1.7, 0.16, 0.12, 0, 0.95, t * 0.14, 0x34343a, METALL, 0.015) for t in (-1, 1)]
def teile_mauer():
    for s, n in ((False, 'holz'), (True, 'stein')): yield f'{n}_pfosten', lambda b, s=s: mauerpfosten(b, s); yield f'{n}_stueck', lambda b, s=s: mauerstueck(b, s)
def teile_tor():
    for L, k in ((3.0, 'gerade'), (4.243, 'schraeg')):
        for s, n in ((False, 'holz'), (True, 'stein')): yield f'{n}_{k}', lambda b, s=s, L=L: torbau(b, L, s)
        yield f'fluegel_{k}', lambda b, L=L: torfluegel(b, (L - 1.6) / 2)
    yield 'riegel', riegel
def bild_mauer(b):
    for x in (-1, 0, 1):
        with b.bei(x, 0, 0): mauerpfosten(b, True); [(b.stapel.append(b.stapel[-1] @ lib.lage(0, 0, 0, 0, r * PI / 2, 0)), mauerstueck(b, True), b.stapel.pop()) for r in (1, -1) if x * r < 1]
def bild_tor(b):
    torbau(b, 3.0, True)
    for x, r in ((-0.7, 0), (0.7, PI)):
        with b.bei(x, 0, 0, r): torfluegel(b, 0.7)
TEILE = {'wall': (teile_mauer, bild_mauer), 'gate': (teile_tor, bild_tor)}


# ---------- Ausgabe ----------
def fertig(b, name, fein, st):
    o = b.objekt(name); lib.verschatte(o, 0.8, 24 if fein else 16); lib.verwittere(o, 0.35 if st < 3 else 0.12 if st < 4 else 0.04, 0.32 if st < 4 else 0.18); return o

def einzelteile(name):
    teile, bild = TEILE[name]; O = []; zahl = {}
    for n, f in teile(): b = Haus(sum(map(ord, n)), True, 2 if 'stein' in n else 0); f(b); o = fertig(b, n, True, 1); O.append(o); zahl[n] = lib.dreiecke(o)
    pfad = os.path.join(lib.MODELLE, 'gebaeude', name + '.glb'); gr = lib.ausgeben(O, pfad); lib.melden('modell', name, netze=len(O), dreiecke=zahl, bytes=gr, bewegt=0)
    b = Haus(5, True, 2); bild(b); g = fertig(b, '2_a', True, 2); [lib.bekleide(o) for o in (g, *O)]; [setattr(o, 'hide_render', o is not g) for o in O]; bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12
    P = [lib.schau((0, 0.9, 0), 11, a, 0.35, os.path.join(lib.BILDER, 'buildings', f'_{name}_{k}.png'), 340, 300, 60) for k, a in enumerate((0.0, 0.6))]; g.hide_render = True
    for k, o in enumerate(O): o.hide_render = False; P.append(lib.schau((0, 0.9, 0), 11, 0.6, 0.35, os.path.join(lib.BILDER, 'buildings', f'_{name}_{k + 2}.png'), 340, 300, 60)); o.hide_render = True
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 3)
    for k, o in enumerate(O): o.hide_render = False; o.location.x += 4 + k * 3
    haus.sichern(os.path.join(lib.QUELLEN, 'buildings', name + '.blend'))

def main():
    A = lib.argumente(); nur = '--schau' in A; name = [a for a in A if not a.startswith('--')][0]; lib.leer()
    if name in TEILE: return einzelteile(name)
    s, stile, anzahl, fn = BAU[name]; O = []; zahl = {}; K = [(st, v, f'{st}v{v}' if anzahl > 1 else str(st)) for st in stile for v in range(anzahl)]
    for st, v, k in K:
        for stufe, fein in (('a', True), ('b', False)):
            if nur and not fein: continue
            b = Grund(sum(map(ord, name)) + st * 7 + v, fein, st); teile = fn(b, st, v); teile = teile if isinstance(teile, list) else []; o = fertig(b, f'{k}_{stufe}', fein, st); zahl[o.name] = lib.dreiecke(o); O.append(o); o['rauch'] = json.dumps([[round(float(q), 3) for q in r] for r in b.rauch])
            if b.fahne: o['fahne'] = json.dumps(b.fahne)
            if not fein: continue
            for i, (art, achse, ort, tempo, mach) in enumerate(teile): q = Haus(7 + i, True, st); q.teil(0.95, 0.5); mach(q); t = q.objekt(f'{k}_t{i}'); lib.verschatte(t, 0.4, 16, boden=False); t.location = (ort[0], -ort[2], ort[1]); t['bewegt'] = json.dumps([art, achse, tempo]); O.append(t); zahl[t.name] = lib.dreiecke(t)
    if nur: print('ZAHL', zahl)
    else: pfad = os.path.join(lib.MODELLE, 'gebaeude', name + '.glb'); gr = lib.ausgeben(O, pfad); lib.melden('modell', name, netze=len(O), dreiecke=zahl, bytes=gr, bewegt=sum('_t' in o.name for o in O))
    # Rundumschau: jeder Stil aus vier, jede Gestalt eines Wohnhauses aus zwei Richtungen
    for o in O: lib.bekleide(o); o.hide_render = True
    bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12; P = []; h = max(max((o.matrix_world @ q.co).z for o in O for q in o.data.vertices), 1.5); n = 2 if anzahl > 1 else 4
    for _, _, k in K:
        for o in O: o.hide_render = not (o.name == f'{k}_a' or o.name.startswith(f'{k}_t'))
        for j in range(n): P.append(lib.schau((0, h * 0.42, 0), max(s * 2.35, h * 2.1) * 1.55, (0.55 if n > 2 else 0.4) + j * 2 * PI / n, 0.42, os.path.join(lib.BILDER, 'buildings', f'_{name}_{k}{j}.png'), 340, 300, 68))
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 4)
    if nur: return
    for o in O: o.hide_render = False; k = o.name.split('_')[0]; o.location.x += [q[2] for q in K].index(k) * (s + 1.5); o.location.y += (s + 1.5) if o.name.endswith('_b') else 0
    haus.sichern(os.path.join(lib.QUELLEN, 'buildings', name + '.blend'))


main()
