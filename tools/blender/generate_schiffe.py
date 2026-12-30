"""Seefahrt: Hafen, Werft, Fischerei, Leuchtturm sowie Handelsschiff, Fregatte, Transportschiff, Beiboot, Fischerboot und Stegteile.

Aufruf: blender -b --factory-startup -P tools/blender/generate_schiffe.py -- <gebäude|flotte> [--schau]
Der Bug zeigt nach +z, der Wasserspiegel liegt bei y = 0. Die Bauphasen der Rümpfe (Kiel, Spanten, Planken, Deck, Masten, Takelage) zeigt das Spiel auf der Helling der Werft.
Baukasten und Ausgabe stammen aus generate_zier.py und dessen Vorgängern.
"""
import os
_dort = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_dort, 'generate_zier.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_dort, 'generate_zier.py'), 'exec'))

TEER, PLANKE, HELLHOLZ, WALE, TAU, TUCH, TEAM, GOLD = 0x2c2622, 0x8c6237, 0xb68a55, 0x33271d, 0x6e5b40, 0xe6dcc2, 0xff00ff, 0xb8923f


# ---------- Schiffbau ----------
class Rumpf:
    """Linienriss: halbe Breite und Höhe je Station t (0 Heck … 1 Bug) und Gang w (0 Kiel … 1 Schandeck)"""
    def __init__(self, L, B, T, H, sprung=0.22, heck=0.62, voll=2.6):
        self.L, self.B, self.T, self.H, self.sprung, self.heck, self.voll = L, B, T, H, sprung, heck, voll
    def z(self, t): return (t - 0.5) * self.L
    def oben(self, t): return self.H * (1 + self.sprung * (2.4 * max(0, 0.45 - t) ** 1.5 * 2 + 2.2 * max(0, t - 0.5) ** 2))
    def unten(self, t): return -self.T * (1 - max(0, (t - 0.86) / 0.14) ** 2 * 0.95 - max(0, (0.1 - t) / 0.1) ** 2 * 0.25)
    def breit(self, t):
        k = self.heck + (1 - self.heck) * math.sin(min(1, t / 0.42) * PI / 2); return self.B / 2 * (k if t < 0.52 else max(0.0, 1 - ((t - 0.52) / 0.48) ** self.voll))
    def punkt(self, t, w):
        u, o = self.unten(t), self.oben(t); y = u + (o - u) * w; b = self.breit(t); schaerfe = 0.42 + 0.9 * max(0, t - 0.6) + 0.5 * max(0, 0.25 - t); q = min(1, w / 0.62) ** schaerfe
        ein = 1 - 0.1 * max(0, (w - 0.62) / 0.38) ** 1.4; return b * q * ein, y, self.z(t) + (0.05 * self.L * w ** 1.5 * max(0, (t - 0.75) / 0.25) - 0.02 * self.L * w * max(0, (0.12 - t) / 0.12))

    def bauen(self, b, farben, n=20, m=9):
        """Kiel, Spanten, Beplankung in Gängen, Spiegel"""
        n, m = (n, m) if b.fein else (9, 4); T = np.linspace(0, 1, n + 1)
        b.teil(0.02); b.kasten(0.05, 0.06, self.L * 0.86, 0, -self.T - 0.01, -self.L * 0.02, 0x5a4029, HOLZ, 0.01); b.rohr([[0, *self.punkt(t, w)[1:], 0.032] for t, w in ((0.95, 0), (0.985, 0.15), (1, 0.5), (1, 1.04))], 0x5a4029, HOLZ, 6); b.stange(0, -self.T, self.z(0.02), 0, self.oben(0) * 0.9, self.z(-0.02), 0.03, 0x5a4029)
        if b.fein:
            for i, t in enumerate(np.linspace(0.05, 0.94, 15)):
                b.teil(0.1 + 0.16 * i / 14); [b.rohr([[s * max(0.004, self.punkt(t, w)[0] - 0.022), self.punkt(t, w)[1], self.punkt(t, w)[2], 0.014] for w in (0, 0.12, 0.3, 0.55, 0.8, 0.98)], b.ton(HELLHOLZ, 0.1), HOLZ, 5) for s in (-1, 1)]
        for j in range(m):
            w0, w1 = j / m, (j + 1) / m; c, mat = farben(w0 + 0.5 / m); b.teil(0.3 + 0.32 * j / m, 0.55)
            for s in (-1, 1):
                V = []; [V.extend([(s * p[0], p[1], p[2]) for p in (self.punkt(t, w0), self.punkt(t, w1))]) for t in T]; F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if s > 0 else (2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]
                b.netz(V, [tuple(reversed(f)) for f in F], b.ton(c, 0.07), mat)
        W = np.linspace(0, 1, 7); V = [(s * self.punkt(0, w)[0], *self.punkt(0, w)[1:]) for w in W for s in (-1, 1)]; b.teil(0.55, 0.5); b.netz(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(6)], PLANKE, BRETT, False)

    def leiste(self, b, w, r, c, ph=0.64, t0=0.0, t1=1.0, m=HOLZ):
        """Barkholz oder Handlauf entlang des Rumpfes"""
        b.teil(ph, 0.6); n = 16 if b.fein else 7
        for s in (-1, 1): b.rohr([[s * (self.punkt(t, w)[0] + r * 0.3), self.punkt(t, w)[1], self.punkt(t, w)[2], r] for t in np.linspace(t0, t1, n)], c, m, 5)
    def deck(self, b, w, t0, t1, c=HELLHOLZ, ph=0.66, schott=0.0):
        """Deck in Höhe w; schott: Stirnwand nach vorn bis zum tieferen Deck"""
        n = 12 if b.fein else 5; b.teil(ph, 0.6); P = [self.punkt(t, w) for t in np.linspace(t0, t1, n + 1)]; V = [(s * (p[0] - 0.012), p[1] + 0.012 * (1 - abs(s)), p[2]) for p in P for s in (-1, 0, 1)]
        b.netz(V, [f for i in range(n) for f in ((3 * i, 3 * i + 3, 3 * i + 4, 3 * i + 1), (3 * i + 1, 3 * i + 4, 3 * i + 5, 3 * i + 2))], c, BRETT)
        if schott: p = P[-1] if schott > 0 else P[0]; q = self.punkt(t1 if schott > 0 else t0, w - abs(schott)); b.kasten((p[0] - 0.01) * 2, p[1] - q[1], 0.03, 0, (p[1] + q[1]) / 2, p[2], 0x7a5630, BRETT, 0.004)


def segel(b, y0, y1, w0, w1, z, bauch=0.16, c=TUCH, zeichen=False):
    """Rahsegel mit Wölbung nach vorn; zeichen: breiter Streifen in der Farbe der Seite"""
    n, m = (9, 6) if b.fein else (3, 2); b.teil(0.96, 0.25); V = [((x := i / n - 0.5) * (w0 + (w1 - w0) * j / m) * (1 - 0.06 * math.sin(PI * j / m)), y0 + (y1 - y0) * j / m + 0.05 * (1 - 4 * x * x) * (1 - j / m), z + bauch * math.sin(PI * (j / m * 0.86 + 0.1)) * (1 - 2.6 * x * x)) for j in range(m + 1) for i in range(n + 1)]
    for i in range(n): b.netz([V[j * (n + 1) + i + q] for j in range(m + 1) for q in (0, 1)], [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2) for j in range(m)], TEAM if zeichen and (n // 2 == i or (b.fein and abs(i - n // 2) == 1)) else c if b.fein else TUCH, SACK)
def dreieck(b, A, B, C, bauch=0.1, c=TUCH, zeichen=False):
    """Stagsegel, Besan und Bootssegel"""
    n = 6 if b.fein else 2; A, B, C = (np.array(q, float) for q in (A, B, C)); V, F, k = [], [], {}
    b.teil(0.96, 0.25)
    for i in range(n + 1):
        for j in range(n + 1 - i): u, v = i / n, j / n; w = 1 - u - v; k[i, j] = len(V); V.append(tuple(A * w + B * u + C * v + np.array([bauch * 6 * u * v + bauch * 5 * w * min(u, v) * 0.6, 0, 0])))
    G = []
    for i in range(n):
        for j in range(n - i): Z = G if zeichen and i in ((2, 3) if b.fein else (1,)) else F; Z.append((k[i, j], k[i + 1, j], k[i, j + 1])); (i + j < n - 1) and Z.append((k[i + 1, j], k[i + 1, j + 1], k[i, j + 1]))
    b.netz(V, F, c, SACK); G and b.netz(V, G, TEAM, SACK)
def rolle(b, y, w, z, c=TUCH):
    """Aufgetuchtes Segel unter der Rah"""
    b.teil(0.96, 0.3); n = 7 if b.fein else 3; b.rohr([[(i / n - 0.5) * w * 0.96, y - 0.045 - 0.014 * math.sin(i * 2.2), z + 0.02, 0.018 + 0.026 * math.sin(PI * (0.1 + 0.8 * i / n))] for i in range(n + 1)], c, SACK, 7)
def mast(b, z, y0, h, r, rahen, wanten, neigung=0.0, korb=True):
    """Mast mit Rahen [(Höhe, Breite)] und Wanten zu den Schandecks; wanten = halbe Breite, Höhe"""
    b.teil(0.76, 0.75); b.rohr([[0, y0, z, r], [0, y0 + h * 0.55, z - neigung * 0.55, r * 0.8], [0, y0 + h, z - neigung, r * 0.35]], 0x9a7446, HOLZ, 8)
    if korb and h > 1.4: b.teil(0.8, 0.7); b.dreh([[r * 1.2, 0], [r * 3.2, 0.03], [r * 3.4, 0.07], [r * 3, 0.07], [r, 0.03]], 0, y0 + h * 0.5, z - neigung * 0.5, 0x7a5630, HOLZ, 10)
    for y, w in rahen: b.teil(0.84, 0.6); b.rohr([[-w / 2, y, z + r * 1.6, r * 0.28], [0, y, z + r * 1.6, r * 0.55], [w / 2, y, z + r * 1.6, r * 0.28]], 0x5f452e, HOLZ, 6)
    X, Y = wanten; b.teil(0.89, 0.55)
    for s in (-1, 1):
        for q in ((-0.13, -0.04, 0.05) if b.fein else (0,)): b.stange(s * X, Y, z + q - 0.05, 0, y0 + h * 0.52, z - neigung * 0.5, 0.0055, TAU, SACK)
        if b.fein:
            for i in range(1, 8): k = i / 9; x = s * X * (1 - k); y = Y + (y0 + h * 0.52 - Y) * k; b.stange(x, y, z - 0.18 * (1 - k) - 0.02 * k, x, y, z + 0.0 * k, 0.0035, TAU, SACK)
def stag(b, a, c): b.teil(0.9, 0.5); b.stange(*a, *c, 0.0055, TAU, SACK)
def hecklaterne(b, y, z): b.teil(0.9, 0.5); b.dreh([[0.02, 0], [0.035, 0.03], [0.04, 0.09], [0.015, 0.13], [0.001, 0.14]], 0, y, z, 0xf4dc9c, GLAS, 8); b.dreh([[0.042, 0.085], [0.045, 0.1], [0.012, 0.145]], 0, y, z, GOLD, METALL, 8)
def flagge(b, y, z, h=0.55, w=0.42):
    """Heckflagge in der Farbe der Seite"""
    b.teil(0.94, 0.5); b.stange(0, y, z, 0, y + h, z - 0.16, 0.01, 0x9a7446); n = 7 if b.fein else 3; V = [(0.05 * math.sin(i * 1.3) * i / n, y + h * (0.96 - 0.5 * j) - 0.05 * i / n, z - 0.16 - w * i / n + 0.07 * j) for i in range(n + 1) for j in (0, 1)]; b.netz(V, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], TEAM, SACK)
def heckfenster(b, R, w, n, br, h):
    x, y, z = R.punkt(0, w); b.teil(0.72, 0.5); b.kasten(x * 1.7, h * 1.5, 0.03, 0, y, z - 0.012, 0x5b3b22, BRETT, 0.006)
    for i in range(n): X = (i - (n - 1) / 2) * br * 1.35; b.kasten(br, h, 0.02, X, y, z - 0.03, 0xd9b866, GLAS, 0.004); b.stange(X, y - h / 2, z - 0.045, X, y + h / 2, z - 0.045, 0.006, HELLHOLZ)
    [b.kasten(x * 1.85, 0.025, 0.05, 0, y + q * h * 0.85, z - 0.025, GOLD, HOLZ, 0.006) for q in (-1, 1)]

HR = Rumpf(3.5, 1.12, 0.26, 0.46, 0.34, 0.66, 2.7)
FR = Rumpf(4.5, 1.16, 0.3, 0.58, 0.26, 0.6, 2.5)
def handelsschiff(b):
    """Bauchiger Zweimaster mit Ladeluke, Achterdeck und Beiboot"""
    R = HR; R.bauen(b, lambda w: (TEER, HOLZ) if w < 0.46 else (0xa9793f, BRETT) if w < 0.74 else (0x6b4526, BRETT)); R.leiste(b, 0.56, 0.022, WALE); R.leiste(b, 0.76, 0.02, WALE); R.leiste(b, 1.0, 0.022, 0x6d4d2e)
    R.deck(b, 0.8, 0.02, 0.97); R.deck(b, 0.985, 0.0, 0.27, ph=0.69, schott=0.185); R.deck(b, 0.96, 0.84, 0.985, ph=0.69, schott=-0.16); heckfenster(b, R, 0.78, 4, 0.1, 0.1)
    y = R.punkt(0.5, 0.8)[1]; b.teil(0.72, 0.5); b.kasten(0.42, 0.06, 0.5, 0, y + 0.03, 0.02, 0x6d4d2e, HOLZ, 0.01); [b.kasten(0.36, 0.02, 0.09, 0, y + 0.065, 0.02 + (i - 2) * 0.095, b.ton(HELLHOLZ), BRETT, 0.004) for i in range(5)]
    if b.fein:
        [b.stange(s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 0.98)[1], R.punkt(t, 1)[2], s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.13, R.punkt(t, 1)[2], 0.01, 0x6d4d2e) for t in (0.01, 0.07, 0.13, 0.19, 0.26) for s in (-1, 1)]; [b.rohr([[s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.13, R.punkt(t, 1)[2], 0.013] for t in np.linspace(0.01, 0.26, 5)], 0x6d4d2e, HOLZ, 5) for s in (-1, 1)]
        b.teil(0.74, 0.5); b.fass(-0.3, 0.42, 0.16, 0.07, y); b.fass(-0.3, 0.27, 0.16, 0.07, y); b.kiste(0.28, 0.42, 0.15, y, 0.3); b.dreh([[0.05, 0], [0.05, 0.1], [0.06, 0.12], [0.001, 0.12]], 0, R.punkt(0.86, 0.96)[1], R.z(0.88), 0x5f452e, HOLZ, 10)
        with b.bei(0, R.punkt(0.12, 0.985)[1] + 0.12, R.z(0.17)): b.rad(0.1, 0, 0, 0, 0, 0, 0x7a5230, 8, 0.02); b.stange(0, -0.12, -0.03, 0, 0.0, -0.03, 0.02, 0x5f452e)
    zb = R.punkt(1, 1); b.teil(0.78, 0.6); b.rohr([[0, zb[1] - 0.06, zb[2] - 0.25, 0.034], [0, zb[1] + 0.2, zb[2] + 0.62, 0.014]], 0x9a7446, HOLZ, 7)
    X1, Y1 = R.punkt(0.7, 1)[0], R.punkt(0.7, 1)[1]; X2, Y2 = R.punkt(0.34, 1)[:2]; mast(b, 0.72, y, 2.25, 0.045, [(1.65, 1.36), (2.35, 1.0)], (X1, Y1), 0.05); mast(b, -0.5, y, 2.6, 0.048, [(1.75, 1.46), (2.57, 1.08)], (X2, Y2), 0.09)
    stag(b, (0, zb[1] + 0.17, zb[2] + 0.55), (0, y + 2.2, 0.68)); stag(b, (0, zb[1], zb[2] - 0.1), (0, y + 1.2, 0.7)); stag(b, (0, y + 0.9, 0.7), (0, y + 2.5, -0.58)); hecklaterne(b, R.punkt(0, 1)[1] + 0.12, R.punkt(0, 1)[2] - 0.02)
def h_segel(b):
    segel(b, 0.86, 1.62, 1.35, 1.22, 0.8, 0.2); segel(b, 1.68, 2.32, 1.18, 0.9, 0.8, 0.15, zeichen=True); segel(b, 0.92, 1.72, 1.45, 1.32, -0.42, 0.2); segel(b, 1.78, 2.54, 1.28, 0.98, -0.44, 0.16, zeichen=True); dreieck(b, (0, 0.95, 2.1), (0, 2.25, 0.86), (0, 0.98, 1.0), 0.07); flagge(b, 0.72, -1.78)
def h_gerefft(b): [rolle(b, y, w, z) for y, w, z in ((1.65, 1.3, 0.79), (2.35, 0.95, 0.79), (1.75, 1.4, -0.42), (2.57, 1.02, -0.42))]; flagge(b, 0.72, -1.78)

def fregatte(b):
    """Schlanker Dreimaster mit durchgehendem Batteriedeck"""
    R = FR; R.bauen(b, lambda w: (0x6a4433, METALL) if w < 0.36 else (TEER, HOLZ) if w < 0.55 else (0xc79a3c, BRETT) if w < 0.78 else (0x2b3440, BRETT), 24, 11); R.leiste(b, 0.53, 0.02, 0x1f1b19); R.leiste(b, 0.79, 0.018, 0x1f1b19); R.leiste(b, 1.0, 0.022, 0x5f452e); R.leiste(b, 0.9, 0.008, GOLD)
    R.deck(b, 0.84, 0.02, 0.97); R.deck(b, 0.985, 0.0, 0.3, ph=0.69, schott=0.145); R.deck(b, 0.975, 0.8, 0.985, ph=0.69, schott=-0.135); heckfenster(b, R, 0.82, 5, 0.09, 0.1); heckfenster(b, R, 0.62, 5, 0.08, 0.08)
    for i in range(8 if b.fein else 4):
        t = 0.14 + i * (0.092 if b.fein else 0.19); x, y, z = R.punkt(t, 0.66)
        for s in (-1, 1): b.teil(0.73, 0.5); b.kasten(0.03, 0.095, 0.1, s * (x - 0.004), y, z, 0x15120f, HOLZ, 0.003); b.kasten(0.02, 0.09, 0.1, s * (x + 0.045), y + 0.085, z, 0x8f2c22, HOLZ, 0.003, 0, 0, s * 1.05); b.rohr([[s * (x - 0.05), y, z, 0.026], [s * (x + 0.1), y + 0.005, z, 0.02]], 0x2a2c2e, METALL, 7)
    yd = R.punkt(0.5, 0.84)[1]
    if b.fein:
        b.teil(0.72, 0.5); b.gitter(0.3, 0.3, 0.02, 0, yd + 0.01, 0.25, 3, 0x5f452e, 0.012, 0.72); b.kasten(0.34, 0.03, 0.8, 0, yd + 0.02, 0.1, 0x5f452e, HOLZ, 0.008); [b.stange(s * 0.12, yd + 0.05, -0.05 + q * 0.14, s * 0.12, yd + 0.05, 0.02 + q * 0.14, 0.006) for s in (-1, 1) for q in range(4)]
        with b.bei(0, yd + 0.05, 0.42): b.dreh([[0.12, 0], [0.16, 0.08], [0.15, 0.08], [0.1, 0.02], [0.001, 0.02]], 0, 0, 0, 0x8c6237, HOLZ, 12, unrund=0.3)
        [b.stange(s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 0.98)[1], R.punkt(t, 1)[2], s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.12, R.punkt(t, 1)[2], 0.009, 0x5f452e) for t in (0.01, 0.07, 0.13, 0.19, 0.25, 0.3) for s in (-1, 1)]; [b.rohr([[s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.12, R.punkt(t, 1)[2], 0.012] for t in np.linspace(0.01, 0.3, 6)], 0x5f452e, HOLZ, 5) for s in (-1, 1)]
        with b.bei(0, R.punkt(0.12, 0.985)[1] + 0.12, R.z(0.19)): b.rad(0.1, 0, 0, 0, 0, 0, 0x7a5230, 8, 0.02); b.stange(0, -0.12, -0.03, 0, 0, -0.03, 0.02, 0x5f452e)
    zb = R.punkt(1, 1); b.teil(0.78, 0.6); b.rohr([[0, zb[1] - 0.08, zb[2] - 0.3, 0.036], [0, zb[1] + 0.26, zb[2] + 0.85, 0.013]], 0x9a7446, HOLZ, 7); b.teil(0.74, 0.5); b.rohr([[0, zb[1] - 0.3, zb[2] - 0.04, 0.03], [0, zb[1] - 0.14, zb[2] + 0.14, 0.035], [0, zb[1] + 0.02, zb[2] + 0.2, 0.03]], GOLD, HOLZ, 7); b.kugel(0.045, 0, zb[1] + 0.05, zb[2] + 0.22, GOLD, HOLZ)
    for z, h, r, w in ((1.2, 2.6, 0.046, ((1.45, 1.45), (2.2, 1.15), (2.75, 0.75))), (-0.15, 2.95, 0.05, ((1.5, 1.55), (2.4, 1.22), (3.05, 0.8))), (-1.4, 2.25, 0.04, ((1.5, 1.1), (2.15, 0.85)))): t = z / R.L + 0.5; mast(b, z, yd, h, r, w, R.punkt(t - 0.02, 1)[:2], 0.08)
    stag(b, (0, zb[1] + 0.22, zb[2] + 0.75), (0, yd + 2.55, 1.13)); stag(b, (0, zb[1], zb[2] - 0.1), (0, yd + 1.35, 1.17)); stag(b, (0, yd + 1.1, 1.17), (0, yd + 2.85, -0.22)); stag(b, (0, yd + 1.1, -0.2), (0, yd + 2.1, -1.47)); b.teil(0.84, 0.6); b.stange(0, yd + 0.62, -1.4, 0, yd + 0.85, -2.35, 0.014, 0x5f452e); [hecklaterne(b, R.punkt(0, 1)[1] + 0.12, R.punkt(0, 1)[2] - 0.02)]
def f_segel(b):
    for z, L in ((1.29, ((0.98, 1.42, 1.45, 1.38), (1.5, 2.16, 1.36, 1.08), (2.24, 2.72, 1.06, 0.72))), (-0.05, ((1.0, 1.47, 1.55, 1.48), (1.55, 2.36, 1.44, 1.14), (2.44, 3.02, 1.12, 0.76))), (-1.32, ((1.56, 2.12, 1.06, 0.82),))):
        for i, (a, c, u, o) in enumerate(L): segel(b, a, c, u, o, z, 0.17 - i * 0.03, zeichen=i == 1)
    dreieck(b, (0, 1.05, 2.95), (0, 2.75, 1.3), (0, 1.15, 1.5), 0.07); dreieck(b, (0, 0.92, 2.45), (0, 1.9, 1.32), (0, 0.95, 1.45), 0.05); dreieck(b, (0, 1.2, -1.45), (0, 1.95, -1.5), (0, 1.38, -2.3), 0.06); flagge(b, 0.86, -2.3, 0.6, 0.5)
def f_gerefft(b): [rolle(b, y, w, z) for y, w, z in ((1.45, 1.4, 1.27), (2.2, 1.1, 1.27), (2.75, 0.7, 1.27), (1.5, 1.5, -0.08), (2.4, 1.17, -0.08), (3.05, 0.75, -0.08), (2.15, 0.8, -1.34))]; flagge(b, 0.86, -2.3, 0.6, 0.5)

def fischerboot(b):
    """Offenes Boot mit Duchten, Netz, Körben und einem Sprietsegel"""
    R = Rumpf(1.5, 0.56, 0.09, 0.2, 0.5, 0.45, 2.2); R.bauen(b, lambda w: (0x3c4f56, HOLZ) if w < 0.4 else (0xa9793f, BRETT) if w < 0.86 else (0x8f2c22, BRETT), 14, 6); R.leiste(b, 1.0, 0.014, 0x6d4d2e); R.deck(b, 0.42, 0.04, 0.9, 0x7a5a38, 0.6)
    b.teil(0.7, 0.5); [b.kasten(R.punkt(t, 0.8)[0] * 2, 0.02, 0.1, 0, R.punkt(t, 0.8)[1], R.z(t), b.ton(HELLHOLZ), BRETT, 0.004) for t in (0.2, 0.48, 0.7)]; b.rohr([[0, 0.02, 0.18, 0.02], [0, 1.2, 0.14, 0.01]], 0x9a7446, HOLZ, 7); b.stange(0, 0.3, 0.16, 0.0, 1.1, -0.5, 0.01, 0x5f452e)
    V = lambda u, v: (0.1 * math.sin(PI * u) * math.sin(PI * v), 0.3 + v * 0.75 + u * (0.02 + 0.08 * v), 0.13 - u * 0.62); n = 5; b.teil(0.9, 0.3); b.netz([V(i / n, j / n) for i in range(n + 1) for j in range(n + 1)], [(i * (n + 1) + j, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1) for i in range(n) for j in range(n)], 0xa65a3a, SACK)
    b.fels(0.13, 0.02, 0.1, -0.42, 0x8a8468, SACK, 0.55, 2, 0); [b.dreh([[0.05, 0], [0.07, 0.08], [0.06, 0.08], [0.001, 0.05]], x, 0.06, z, 0xa98452, STROH, 9) for x, z in ((-0.1, 0.02), (0.1, -0.12))]; b.fels(0.05, -0.1, 0.13, 0.02, 0x9db0b8, METALL, 0.5, 1, 0); [b.stange(s * 0.22, 0.24, -0.1, s * 0.5, 0.02, -0.28, 0.009, 0x9a7446) for s in (-1, 1)]

TR = Rumpf(4.1, 1.5, 0.25, 0.5, 0.24, 0.8, 3.0)
def transporter(b):
    """Breites Transportschiff: offener Laderaum mit Bänken, Seitenpforten mit Planke, zwei Masten mit Lateinersegeln"""
    R = TR; R.bauen(b, lambda w: (TEER, HOLZ) if w < 0.42 else (0x7b6a4c, BRETT) if w < 0.7 else (0x5b4a35, BRETT), 22, 10); R.leiste(b, 0.52, 0.026, WALE); R.leiste(b, 0.72, 0.024, WALE); R.leiste(b, 1.0, 0.028, 0x6d4d2e)
    R.deck(b, 0.56, 0.16, 0.9); R.deck(b, 0.96, 0.0, 0.24, ph=0.69, schott=0.4); R.deck(b, 0.94, 0.82, 0.985, ph=0.69, schott=-0.38); heckfenster(b, R, 0.72, 4, 0.12, 0.11); y = R.punkt(0.5, 0.56)[1]
    for t in ((0.3, 0.38, 0.46, 0.6, 0.68, 0.76) if b.fein else (0.36, 0.64)): x = R.punkt(t, 0.7)[0]; b.teil(0.72, 0.5); b.kasten(x * 1.86, 0.035, 0.13, 0, y + 0.17, R.z(t), b.ton(HELLHOLZ), BRETT, 0.005); [b.kasten(0.05, 0.16, 0.1, s * x * 0.6, y + 0.08, R.z(t), 0x6d4d2e, HOLZ, 0.005) for s in (-1, 1)]
    for s in (-1, 1): # Seitenpforte und angelehnte Planke
        x, yy, z = R.punkt(0.53, 0.84); b.teil(0.74, 0.5); b.kasten(0.05, 0.24, 0.3, s * x, yy, z, 0x8c6237, BRETT, 0.006); [b.kasten(0.06, 0.02, 0.28, s * (x + 0.012), yy + q, z, EISEN, METALL, 0.003) for q in (-0.07, 0.07)]
        if b.fein: b.stange(s * (x + 0.03), R.punkt(0.62, 1)[1] + 0.02, R.z(0.6), s * (x + 0.03), R.punkt(0.3, 1)[1] + 0.02, R.z(0.32), 0.022, HELLHOLZ); [b.dreh([[0.085, -0.02], [0.095, 0], [0.085, 0.02], [0.03, 0.03], [0.001, 0.03]], s * R.punkt(t, 0.86)[0] * 1.02, R.punkt(t, 0.86)[1], R.z(t), 0x4a4038, HOLZ, 10) for t in (0.34, 0.42, 0.68)]
    if b.fein:
        b.teil(0.75, 0.5); b.fass(0.25, R.z(0.24) + 0.2, 0.2, 0.09, y); b.fass(0.02, R.z(0.24) + 0.18, 0.2, 0.09, y); b.kiste(-0.3, R.z(0.26) + 0.1, 0.2, y, 0.2); [b.sack(x, R.z(0.8) - 0.05, y) for x in (-0.25, 0.05, 0.3)]
        [b.stange(s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 0.96)[1], R.punkt(t, 1)[2], s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.14, R.punkt(t, 1)[2], 0.011, 0x6d4d2e) for t in (0.01, 0.08, 0.15, 0.22) for s in (-1, 1)]; [b.rohr([[s * R.punkt(t, 1)[0] * 0.95, R.punkt(t, 1)[1] + 0.14, R.punkt(t, 1)[2], 0.013] for t in (0.01, 0.08, 0.15, 0.22)], 0x6d4d2e, HOLZ, 5) for s in (-1, 1)]
        with b.bei(0, R.punkt(0.1, 0.96)[1] + 0.13, R.z(0.13)): b.rad(0.11, 0, 0, 0, 0, 0, 0x7a5230, 8, 0.022); b.stange(0, -0.13, -0.03, 0, 0.0, -0.03, 0.022, 0x5f452e)
    zb = R.punkt(1, 1); b.teil(0.78, 0.6); b.rohr([[0, zb[1] - 0.06, zb[2] - 0.25, 0.036], [0, zb[1] + 0.14, zb[2] + 0.45, 0.016]], 0x9a7446, HOLZ, 7)
    for z, h in ((0.62, 1.95), (-0.72, 2.3)):
        t = z / R.L + 0.5; mast(b, z, y, h, 0.05, [], R.punkt(t - 0.02, 1)[:2], 0.05, False); b.teil(0.84, 0.6); b.rohr([[0.07, y + 0.62, z + 0.95, 0.016], [0.07, y + h * 0.82, z, 0.034], [0.07, y + h * 1.22, z - 0.92, 0.012]], 0x5f452e, HOLZ, 6)
    stag(b, (0, zb[1] + 0.12, zb[2] + 0.4), (0, y + 1.9, 0.58)); hecklaterne(b, R.punkt(0, 1)[1] + 0.13, R.punkt(0, 1)[2] - 0.02)
def t_segel(b):
    y = TR.punkt(0.5, 0.56)[1]
    for z, h in ((0.62, 1.95), (-0.72, 2.3)):
        dreieck(b, (0.07, y + 0.64, z + 0.9), (0.07, y + h * 1.2, z - 0.88), (0.07, y + 0.5, z - 0.92), 0.13, zeichen=True)
    flagge(b, 0.8, -2.08)
def t_gerefft(b):
    y = TR.punkt(0.5, 0.56)[1]
    for z, h in ((0.62, 1.95), (-0.72, 2.3)): b.teil(0.96, 0.3); n = 9 if b.fein else 4; b.rohr([[0.1, y + 0.64 + (h * 1.2 - 0.64) * i / n - 0.05, z + 0.9 - 1.78 * i / n, 0.02 + 0.028 * math.sin(PI * (0.1 + 0.8 * i / n))] for i in range(n + 1)], TUCH, SACK, 7)
    flagge(b, 0.8, -2.08)

# Beiboot, Prahm und Riemen bleiben leer: Ruderer und Mitfahrer sind die Figuren aus dem Spiel. Boden und Bänke passen zu src/render/bootsleute.js
BODEN, BANK = 0.02, 0.325
def dollen(b, R, Z):
    for z in Z:
        t = z / R.L + 0.5; x, y, _ = R.punkt(t, 1); [(b.kasten(0.05, 0.03, 0.16, s * x, y - 0.005, z, 0x6d4d2e, HOLZ, 0.006), [b.stange(s * x, y + 0.01, z + d, s * x, y + 0.075, z + d, 0.011, 0x4a3a2a, HOLZ) for d in (-0.035, 0.035)]) for s in (-1, 1)]
def bank(b, R, z, tiefe=0.2):
    t = z / R.L + 0.5; w = min(1, max(0.2, (BANK + R.T) / (R.oben(t) + R.T))); x = R.punkt(t, w)[0]; b.kasten(x * 2 - 0.02, 0.026, tiefe, 0, BANK - 0.026, z, b.ton(HELLHOLZ), BRETT, 0.005); [b.kasten(0.05, BANK - 0.04 - BODEN, 0.1, s * x * 0.45, BODEN, z, b.ton(HELLHOLZ, 0.1), HOLZ, 0.004) for s in (-1, 1)]
def beiboot(b):
    """Ruderboot für zwei Ruderer und vier Mitfahrer"""
    R = Rumpf(3.2, 1.1, 0.16, 0.4, 0.3, 0.62, 2.8); R.bauen(b, lambda w: (0x5b4a35, HOLZ) if w < 0.45 else (0x9a7446, BRETT) if w < 0.84 else (0x33424f, BRETT), 18, 7); R.leiste(b, 1.0, 0.02, 0x6d4d2e); R.deck(b, (BODEN + R.T) / (R.H + R.T), 0.05, 0.88, 0x7a5a38, 0.6)
    b.teil(0.7, 0.5); [bank(b, R, z) for z in (-1.2, -0.42, 0.22, 0.98)]; dollen(b, R, (-0.72, -0.08)); b.kiste(0.0, -1.42, 0.2, BODEN, 0.12)
def prahm(b):
    """Flacher Lastkahn mit niedriger Bugklappe für Pferde und Geschütze, Ruderer sitzen achtern"""
    L, B, H = 3.9, 1.9, 0.38; b.teil(0.1, 0.5); n = 12
    q = [(-L / 2, 0.16), (-L / 2 + 0.45, -0.14), (L / 2 - 0.75, -0.14), (L / 2, 0.12)]
    for (z0, y0), (z1, y1) in zip(q, q[1:]):
        m = max(2, round((z1 - z0) / 0.17)); [b.stange(-B / 2, (y0 + (y1 - y0) * (i + 0.5) / m), z0 + (z1 - z0) * (i + 0.5) / m, B / 2, (y0 + (y1 - y0) * (i + 0.5) / m), z0 + (z1 - z0) * (i + 0.5) / m, 0.075, b.ton(0x5b4a35, 0.12), HOLZ) for i in range(m)]
    b.teil(0.35, 0.5); [b.kasten(0.07, 0.125, L - 0.5 + 0.12 * k, s * B / 2, -0.12 + 0.125 * k, -0.06, b.ton(0x8a6840 if k < 3 else 0x33424f, 0.08), BRETT, 0.008) for s in (-1, 1) for k in range(4)]; [b.kasten(0.12, 0.035, L - 0.1, s * B / 2, H - 0.01, -0.06, 0x6d4d2e, HOLZ, 0.008) for s in (-1, 1)]
    [b.kasten(0.06, 0.46, 0.07, s * (B / 2 - 0.06), -0.1, z, b.ton(HELLHOLZ, 0.1), HOLZ, 0.006) for s in (-1, 1) for z in np.linspace(-1.65, 1.3, 7 if b.fein else 4)]; [b.kasten((B - 0.12) / n - 0.008, 0.03, L - 0.9, (i - (n - 1) / 2) * (B - 0.12) / n, BODEN - 0.03, -0.12, b.ton(0x7a5a38, 0.12), BRETT, 0.004) for i in range(n)]
    b.kasten(B, 0.42, 0.06, 0, -0.02, -L / 2 + 0.05, 0x6d4d2e, BRETT, 0.01); [b.kasten(B * 0.94, 0.05, 0.15, 0, 0.1 + 0.035 * i, L / 2 - 0.42 + 0.14 * i, b.ton(0x7a5a38, 0.1), BRETT, 0.006) for i in range(4)]; [b.rohr([[s * B / 2, 0.36, L / 2 - 0.6, 0.012], [s * (B / 2 - 0.03), 0.27, L / 2 - 0.3, 0.012], [s * (B / 2 - 0.06), 0.26, L / 2, 0.012]], TAU, SACK, 5) for s in (-1, 1)]
    b.teil(0.7, 0.4)
    for z in (-1.5, -0.9): b.kasten(B - 0.1, 0.03, 0.2, 0, BANK - 0.03, z, b.ton(HELLHOLZ), BRETT, 0.005); [(b.kasten(0.05, 0.03, 0.16, s * B / 2, H + 0.02, z - 0.3, 0x6d4d2e, HOLZ, 0.006), [b.stange(s * B / 2, H + 0.03, z - 0.3 + d, s * B / 2, H + 0.1, z - 0.3 + d, 0.011, 0x4a3a2a, HOLZ) for d in (-0.035, 0.035)]) for s in (-1, 1)]
def riemen(b):
    """Ein Riemen längs x, Drehpunkt in der Dolle im Ursprung, Griff bei -x"""
    b.teil(0.8, 0.3); b.rohr([[-0.46, 0, 0, 0.014], [-0.3, 0, 0, 0.014], [-0.28, 0, 0, 0.02], [0.3, 0, 0, 0.02], [1.02, 0, 0, 0.015]], HELLHOLZ, HOLZ, 8); b.rohr([[-0.08, 0, 0, 0.025], [0.08, 0, 0, 0.025]], 0x4a3323, SACK, 8); b.kasten(0.44, 0.13, 0.016, 1.2, -0.065, 0, b.ton(HELLHOLZ, 0.05), BRETT, 0.006); b.kasten(0.05, 0.13, 0.019, 1.4, -0.065, 0, 0x33424f, BRETT, 0.004)

# ---------- Stege: 1 Feld lang, Bohlen auf y = 0 ----------
def steg(b):
    b.teil(0.5); [b.stange(s * 0.52, -1.9, z, s * 0.52, 0.1 + (0.24 if z > 0 else 0), z, 0.055, b.ton(0x5a4531, 0.1)) for s in (-1, 1) for z in (-0.25, 0.28)]; [b.kasten(0.07, 0.09, 1.02, s * 0.42, -0.08, 0, 0x5f452e, HOLZ, 0.008) for s in (-1, 1)]; b.kasten(1.12, 0.08, 0.08, 0, -0.15, 0.28, 0x5f452e, HOLZ, 0.008)
    [b.kasten(1.14 + b.r(-0.05, 0.03), 0.035, 0.152, b.r(-0.02, 0.02), 0, (i - 2.5) * 0.1667, b.ton(0x9a7a50, 0.16), BRETT, 0.008) for i in range(6)]
def stegkopf(b):
    """Breites Ende mit Pollern, Kran, Fässern und Kisten"""
    b.teil(0.5); [b.stange(x, -2.2, z, x, 0.02, z, 0.07, b.ton(0x5a4531, 0.1)) for x in (-1.25, -0.4, 0.4, 1.25) for z in (-0.35, 0.35)]; [b.kasten(2.8, 0.09, 0.09, 0, -0.09, z, 0x5f452e, HOLZ, 0.01) for z in (-0.35, 0.35)]; [b.kasten(0.155, 0.04, 1.0 + b.r(-0.03, 0.04), (i - 8) * 0.17, 0, 0, b.ton(0x9a7a50, 0.16), BRETT, 0.008) for i in range(17)]
    [b.dreh([[0.05, 0], [0.05, 0.16], [0.075, 0.19], [0.06, 0.24], [0.001, 0.25]], x, 0, 0.42, 0x3a3f42, METALL, 10) for x in (-1.2, -0.45, 0.45, 1.2)]; b.stange(-1.0, 0, -0.15, -1.0, 1.25, -0.15, 0.05, 0x6d4d2e); b.stange(-1.0, 0.55, -0.15, -0.55, 1.5, 0.55, 0.04, 0x6d4d2e); b.stange(-1.0, 1.22, -0.15, -0.55, 1.5, 0.55, 0.012, TAU, SACK); b.stange(-0.55, 1.5, 0.55, -0.55, 0.75, 0.55, 0.01, TAU, SACK); b.kiste(-0.55, 0.55, 0.22, 0.52, 0.2)
    b.fass(1.05, -0.2, 0.28, 0.11, 0.02); b.fass(0.8, -0.26, 0.28, 0.11, 0.02); b.kiste(0.35, -0.24, 0.28, 0.02, 0.2); b.sack(-0.35, -0.2, 0.02)

# ---------- Gebäude ----------
def pflaster_kai(b, s, S=3.92): b.hof(S, PFLASTER, QUADER if s > 1 else BRUCH); b.teil(0.08); [b.kasten(S - 0.1, 0.16, 0.2, 0, 0.1, z, 0xa39a88, QUADER, 0.02) for z in (1.86,)]; [b.dreh([[0.07, 0], [0.06, 0.18], [0.09, 0.22], [0.07, 0.28], [0.001, 0.29]], x, 0.15, 1.8, 0x33383b, METALL, 10) for x in (-1.6, 1.6)]

@bau('hafen', 4, (1, 3))
def hafen(b, s, v):
    pflaster_kai(b, s); b.sockel(2.5, 1.5, 0.12, -0.55, -1.0); h = 1.55; b.koerper(2.5, h, 1.5, -0.55, 0.12, -1.0, giebel=0.8, quer=True); b.sattel(2.5, 1.5, 0.8, -0.55, 0.12 + h, -1.0, True)
    b.tor(-1.1, 0.12, -0.24, 0, 0.62, 0.92, 0x3e4c5c, True); b.tor(-0.05, 0.12, -0.24, 0, 0.62, 0.92, 0x3e4c5c); [b.fenster(x, 1.32, -0.24, 0, 0.24, 0.3) for x in (-1.5, -0.58, 0.4)]; [b.fenster(x, 0.95, -1.76, PI, 0.24, 0.4) for x in (-1.4, -0.55, 0.3)]; schild(b, -0.58, 1.72, -0.2, 0, 0.16)
    # Zollturm mit Uhr und Ausguck
    b.koerper(0.92, 2.5, 0.92, 1.25, 0.05, -1.15, wand=STEINE if s < 2 else None, wm=BRUCH if s < 2 else None); b.teil(0.65); b.kasten(1.08, 0.09, 1.08, 1.25, 2.58, -1.15, KANTE, QUADER, 0.02); b.koerper(0.66, 0.5, 0.66, 1.25, 2.62, -1.15, ph=0.68); b.walm(0.9, 0.9, 0.55, 1.25, 3.12, -1.15, 0.1, 0.82, 0.02); b.tuer(1.25, 0.08, -0.69, w=0.34, h=0.74, c=0x3e4c5c); uhr(b, 1.25, 2.05, -0.68, 0, 0.2); [b.fenster(1.72, y, -1.15, PI / 2, 0.2, 0.32) for y in (0.95, 1.8)]; b.fenster(1.25, 1.35, -0.69, 0, 0.2, 0.3)
    # Tretkran, Waren und Karren auf dem Kai
    b.teil(0.75, 0.4); b.kasten(0.6, 0.12, 0.6, 1.2, 0.12, 0.95, 0x6d4d2e, HOLZ, 0.02); b.stange(1.2, 0.1, 0.95, 1.2, 1.75, 0.95, 0.075, 0x6d4d2e); b.stange(1.2, 0.8, 0.95, 1.2, 1.95, 1.95, 0.05, 0x6d4d2e); b.stange(1.2, 1.72, 0.95, 1.2, 1.95, 1.95, 0.04, 0x6d4d2e); b.rad(0.36, 1.45, 0.62, 0.75, PI / 2, 0, 0x7c5a3a, 8, 0.05); b.stange(1.2, 1.94, 1.93, 1.2, 1.1, 1.93, 0.011, TAU, SACK); b.kiste(1.2, 1.9, 0.26, 0.85, 0.4)
    [b.fass(-1.6 + i * 0.27, 0.35 + (i % 2) * 0.12) for i in range(4)]; b.teil(0.85, 0.35); [b.fass(-1.47 + i * 0.27, 0.42, 0.34, 0.13, 0.39) for i in range(2)]; [b.kiste(x, z, a, 0.05, r) for x, z, a, r in ((-0.35, 0.5, 0.36, 0.1), (0.05, 0.42, 0.3, 0.4), (-0.2, 0.92, 0.28, -0.2))]; b.kiste(-0.33, 0.5, 0.26, 0.41, 0.5); b.saecke(-1.35, 1.2, 4); b.teil(0.8, 0.4); [b.dreh([[0.1, 0], [0.14, 0.03], [0.1, 0.06], [0.06, 0.03], [0.1, 0]], 0.5, 0.06 + i * 0.05, 1.35, 0x9c8356, SACK, 14) for i in range(3)]; laterne(b, 0.75, 1.2, -0.66); b.fahne = [1.25, 3.6, -1.15, 0.8]

@bau('werft', 4, (1, 3))
def werft(b, s, v):
    b.hof(3.92, 0x7d6b4c, M['schlicht']); b.teil(0.1); [b.fels(0.05, b.r(-1.7, 1.7), 0.06, b.r(-0.4, 1.7), b.ton(0xc99f63, 0.2), BRETT, 0.4, 1, 0) for _ in range(40 if b.fein else 0)]
    # Helling mit Schlitten: hier wächst das Schiff
    b.teil(0.12); [b.kasten(0.14, 0.12, 3.5, x, 0.12, 0.2, b.ton(0x6d4d2e), HOLZ, 0.015) for x in (0.28, 0.98)]; [b.kasten(1.2, 0.1, 0.16, 0.63, 0.06, -1.4 + i * 0.52, b.ton(0x5f452e), HOLZ, 0.015) for i in range(7)]
    b.teil(0.3, 0.5); [b.stange(x, 0, z, x, 1.75, z, 0.045, b.ton(0x7a5a38)) for x in (-0.16, 1.42) for z in (-1.2, -0.2, 0.8)]; [b.kasten(0.2, 0.03, 2.3, x, y, -0.2, 0xa98452, BRETT, 0.006) for x in (-0.16, 1.42) for y in (0.62, 1.2)]; [b.stange(x, 0.1, -1.1, x, 1.2, -0.2, 0.022, 0x7a5a38) for x in (-0.16, 1.42)]
    # Schnürboden und Zimmerhalle
    b.sockel(1.35, 2.2, 0.12, -1.22, -0.75); b.koerper(1.35, 1.25, 2.2, -1.22, 0.12, -0.75, giebel=0.62); b.sattel(1.35, 2.2, 0.62, -1.22, 1.37, -0.75); b.tor(-1.22, 0.12, 0.36, 0, 0.74, 0.9, 0x6b4e32, True); b.fenster(-1.22, 1.55, 0.36, 0, 0.26, 0.26); [b.fenster(-1.91, 0.82, z, -PI / 2, 0.24, 0.38) for z in (-1.4, -0.75, -0.1)]
    b.staemme(-1.35, 1.0, PI / 2, 0.95, 3); b.bretter(-0.62, 1.45, 0, 5, 1.0); b.teil(0.8, 0.35); b.dreh([[0.16, 0], [0.2, 0.12], [0.21, 0.24], [0.16, 0.25], [0.001, 0.2]], -0.5, 0.05, 0.75, 0x25282a, METALL, 14); b.rohr([[-0.62, 0.05, 0.75, 0.03], [-0.4, 0.05, 0.75, 0.03]], 0x9a7446, HOLZ, 6); b.fels(0.12, -0.5, 0.05, 0.75, 0xc7612c, 0, 0.4, 1, 0)
    b.teil(0.75, 0.4); b.rohr([[1.72, 0.05, 1.55, 0.03], [1.72, 0.55, 1.55, 0.03]], EISEN, METALL, 7); b.rohr([[1.5, 0.22, 1.55, 0.014], [1.58, 0.08, 1.55, 0.025], [1.72, 0.05, 1.55, 0.032], [1.86, 0.08, 1.55, 0.025], [1.9, 0.22, 1.55, 0.014]], EISEN, METALL, 7); b.stange(1.58, 0.5, 1.55, 1.86, 0.5, 1.55, 0.018, 0x7a5a38); b.fass(1.7, -1.6); b.fass(1.7, -1.3); schild(b, -1.22, 1.28, 0.4, 0, 0.14); b.fahne = [-1.22, 2.1, -1.7, 0.7]

@bau('fischerei', 3, (0, 2))
def fischerei(b, s, v):
    b.hof(2.92, 0x9c8a66, M['schlicht']); b.sockel(1.45, 1.35, 0.14, -0.6, -0.68); b.koerper(1.45, 1.0, 1.35, -0.6, 0.14, -0.68, giebel=0.62); b.sattel(1.45, 1.35, 0.62, -0.6, 1.14, -0.68); b.tuer(-0.75, 0.14, 0.0, c=0x3c4f56); b.fenster(-0.2, 0.72, 0.0, 0, 0.24, 0.32, True); [b.fenster(-1.33, 0.7, z, -PI / 2, 0.22, 0.32) for z in (-1.0, -0.4)]
    # Netze zum Trocknen, Stockfisch, Tonnen, Körbe
    b.teil(0.55, 0.5); [b.stange(x, 0, z, x, 1.05, z, 0.03, 0x7a5a38) for x, z in ((0.55, -1.2), (1.25, -1.2), (0.55, 0.05), (1.25, 0.05))]; [b.stange(x, 1.03, -1.25, x, 1.03, 0.1, 0.02, 0x7a5a38) for x in (0.55, 1.25)]; [b.stange(0.5, 1.0, z, 1.3, 1.0, z, 0.014, 0x7a5a38) for z in (-1.05, -0.6, -0.15)]
    if b.fein: b.teil(0.85, 0.3); [b.kasten(0.05, 0.2, 0.016, 0.6 + i * 0.085, 0.89, z, b.ton(0xb9b29a, 0.15), SACK, 0.006, 0, 0.2) for z in (-1.05, -0.6, -0.15) for i in range(8)]
    b.teil(0.6, 0.4); [b.stange(x, 0, 0.72, x, 0.95, 0.72, 0.03, 0x7a5a38) for x in (-1.25, -0.2)]; b.stange(-1.3, 0.93, 0.72, -0.15, 0.93, 0.72, 0.018, 0x7a5a38); b.teil(0.88, 0.3); n = 9 if b.fein else 3
    for i in range(n): x = -1.22 + i / (n - 1); b.stange(x, 0.93, 0.72, x + 0.05 * math.sin(i * 2), 0.12, 0.72 + 0.12 + 0.04 * math.sin(i), 0.007, 0x8a8468, SACK)
    for j in range(1, 7 if b.fein else 2): k = j / 7; b.stange(-1.24, 0.93 - 0.8 * k, 0.72 + 0.12 * k, -0.2, 0.93 - 0.8 * k - 0.03, 0.72 + 0.12 * k, 0.006, 0x8a8468, SACK)
    b.fass(1.2, 0.55); b.fass(0.95, 0.68); b.fass(1.15, 0.85); b.teil(0.85, 0.3); [(b.dreh([[0.1, 0], [0.14, 0.14], [0.12, 0.14], [0.001, 0.09]], x, 0.05, z, 0xa98452, STROH, 12), b.fels(0.1, x, 0.17, z, 0x9db0b8, METALL, 0.45, 1, 0)) for x, z in ((0.3, 0.5), (0.45, 0.95), (0.05, 1.15))]; b.stange(-1.2, 0.3, 1.15, -0.4, 0.05, 1.2, 0.02, 0x9a7446); b.fahne = [-0.6, 1.85, -1.3, 0.5]

@bau('leuchtturm', 3, (1, 3))
def leuchtturm(b, s, v):
    b.hof(2.92, 0x9a9080, BRUCH); [b.teil(0.05), b.dreh([[1.12, 0], [1.05, 0.3], [0.98, 0.34]], 0.2, 0.02, -0.2, 0x9a9080, BRUCH, 20)]; H, c, m = 4.1, 0xe4dcc8, PUTZ; n = 6
    for i in range(n): u, o = i / n, (i + 1) / n; r = lambda k: 0.82 - 0.36 * k + 0.06 * (1 - k) ** 4; b.teil(0.1 + 0.5 * u, 0.6); b.dreh([[r(u), 0.3 + H * u], [r(o), 0.3 + H * o]], 0.2, 0, -0.2, (0x9e3428 if s > 1 and i % 2 else c) if s > 1 else b.ton(0xa89d88, 0.05), m if s > 1 else QUADER, 26)
    b.teil(0.66, 0.5); b.dreh([[0.46, 0], [0.68, 0.12], [0.7, 0.2], [0.001, 0.2]], 0.2, 4.36, -0.2, KANTE, QUADER, 26); y = 4.56; [b.stange(0.2 + math.cos(a) * 0.63, y, -0.2 + math.sin(a) * 0.63, 0.2 + math.cos(a) * 0.63, y + 0.26, -0.2 + math.sin(a) * 0.63, 0.012, 0x2b2f31, METALL) for a in np.arange(14) / 14 * 2 * PI]; b.teil(0.7, 0.4); b.dreh([[0.62, 0], [0.645, 0.012], [0.62, 0.026]], 0.2, y + 0.25, -0.2, 0x2b2f31, METALL, 24)
    b.teil(0.75, 0.4); b.dreh([[0.3, 0], [0.3, 0.12], [0.33, 0.14]], 0.2, y, -0.2, 0x3a3f42, METALL, 12); b.dreh([[0.1, 0], [0.16, 0.12], [0.14, 0.32], [0.05, 0.42], [0.001, 0.42]], 0.2, y + 0.16, -0.2, 0xffd977, GLAS, 12); [b.stange(0.2 + math.cos(a) * 0.31, y + 0.12, -0.2 + math.sin(a) * 0.31, 0.2 + math.cos(a) * 0.31, y + 0.62, -0.2 + math.sin(a) * 0.31, 0.014, 0x2b2f31, METALL) for a in np.arange(8) / 8 * 2 * PI]; b.teil(0.85, 0.3); b.dreh([[0.42, 0], [0.4, 0.05], [0.22, 0.26], [0.06, 0.36], [0.04, 0.44], [0.06, 0.48], [0.001, 0.54]], 0.2, y + 0.6, -0.2, KUPFER, METALL, 16)
    b.tuer(0.2, 0.28, 0.62, w=0.36, h=0.7, c=0x3c4f56); [b.fenster(0.2 + math.sin(a) * q, yy, -0.2 + math.cos(a) * q, a, 0.17, 0.28) for a, yy, q in ((0, 1.75, 0.7), (PI / 2, 2.4, 0.63), (0, 3.1, 0.565), (PI, 1.9, 0.68), (-PI / 2, 2.7, 0.6))]
    b.sockel(0.95, 0.85, 0.1, -0.9, 0.85); b.koerper(0.95, 0.72, 0.85, -0.9, 0.1, 0.85, giebel=0.42); b.sattel(0.95, 0.85, 0.42, -0.9, 0.82, 0.85); b.tuer(-0.9, 0.1, 1.29, w=0.3, h=0.56, c=0x6b4e32); b.fass(0.1, 1.15); b.kiste(0.45, 1.2, 0.26); b.fahne = [-0.9, 1.3, 0.5, 0.45]


FLOTTE = (('handelsschiff', handelsschiff, 5.6), ('handelsschiff_segel', h_segel, 5.6), ('handelsschiff_gerefft', h_gerefft, 5.6), ('fregatte', fregatte, 6.8), ('fregatte_segel', f_segel, 6.8), ('fregatte_gerefft', f_gerefft, 6.8), ('transporter', transporter, 5.8), ('transporter_segel', t_segel, 5.8), ('transporter_gerefft', t_gerefft, 5.8), ('beiboot', beiboot, 3.8), ('prahm', prahm, 4.6), ('riemen', riemen, 2.4), ('fischerboot', fischerboot, 2.6), ('steg', steg, 2.6), ('stegkopf', stegkopf, 4))
def flotte():
    """Alle Schiffe in feiner (…) und einfacher Form (…_b), Segel getrennt, dazu Stegteile"""
    lib.leer(); O = {}; zahl = {}
    for n, f, _ in FLOTTE:
        for art, fein in (('', True), ('_b', False)):
            if art and n in ('steg', 'stegkopf', 'fischerboot', 'beiboot', 'prahm', 'riemen'): continue
            b = Haus(sum(map(ord, n)), fein, 1); f(b); o = b.objekt(n + art); lib.verschatte(o, 0.3 if 'segel' in n else 0.5, 24 if fein else 12, boden=False); 'steg' in n and lib.verwittere(o, 0.3, 0.3); O[n + art] = o; zahl[n + art] = lib.dreiecke(o)
    if '--schau' in lib.argumente(): print('ZAHL', zahl)
    else: gr = lib.ausgeben(list(O.values()), os.path.join(lib.MODELLE, 'landschaft', 'schiffe.glb')); lib.melden('modell', 'schiffe', netze=len(O), dreiecke=zahl, bytes=gr, bewegt=0)
    [lib.bekleide(o) for o in O.values()]; bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 16; P = []
    for zeigt, w, h, W in ((('handelsschiff', 'handelsschiff_segel'), 5.8, 1.1, (0.7, 2.3)), (('handelsschiff', 'handelsschiff_gerefft'), 5.8, 1.1, (3.9, 1.6)), (('fregatte', 'fregatte_segel'), 7.4, 1.3, (0.7, 2.3)), (('fregatte', 'fregatte_gerefft'), 7.4, 1.3, (3.9, 1.6)), (('handelsschiff',), 5, 0.9, (0.9,)), (('transporter', 'transporter_segel'), 6.0, 1.0, (0.7, 2.3)), (('transporter', 'transporter_gerefft'), 6.0, 1.0, (3.9, 1.6)), (('beiboot',), 4.0, 0.2, (0.8, 2.6)), (('prahm',), 4.8, 0.2, (0.8,)), (('riemen',), 2.4, 0.0, (0.5,)), (('fischerboot',), 2.8, 0.4, (0.8, 2.6)), (('steg',), 2.6, -0.2, (0.8,)), (('stegkopf',), 4.4, 0, (0.8,))):
        for n, o in O.items(): o.hide_render = n not in zeigt
        for a in W: P.append(lib.schau((0, h, 0), w, a, 0.3, os.path.join(lib.BILDER, 'buildings', f'_schiffe_{len(P)}.png'), 460, 400, 60))
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', 'schiffe.jpg'), 4)
    if '--schau' in lib.argumente(): return
    for i, (n, o) in enumerate(O.items()): o.hide_render = False; o.location.x += (i // 2) * 3; o.location.y += (i % 2) * 6
    haus.sichern(os.path.join(lib.QUELLEN, 'props', 'schiffe.blend'))


flotte() if 'flotte' in lib.argumente() else main()
