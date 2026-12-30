"""Feldfrüchte, Ackerboden, Stoppeln und Ernte für die begehbaren Felder.

Ein Modell ist ein Streifen quer über die Bahn eines Bauern: 1 Feld breit, ein Viertel oder ein halbes Feld tief. Jeder Hieb erntet genau
einen Streifen, deshalb verschwindet im Spiel nur, was wirklich geschnitten wurde. Namen: <Frucht>_<Stufe>_<a nah | b fern>
Stufen: j jung, h hoch und grün, r reif. _ART 1: vergilbt mit der Reife, 0: behält seine Farbe.
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, Bau

PI = math.pi; GELB, FEST = 1.0, 0.0
GRUEN, HELLGRUEN, STROH, ERDE, HOLZ, KORB = 0x5d7f35, 0x86a648, 0xd8b25c, 0x5e4530, 0x7d5f3f, 0xa9804c


class Beet(Bau):
    """Baukasten für Pflanzen; art gilt für alles, was danach kommt"""
    art = GELB
    def netz(self, v, f, c, m=0, glatt=True): return super().netz(v, f, c, self.art, glatt)

    def band(self, P, B, c, seite=None, spitz=True):
        """Blattband entlang der Punkte P mit halben Breiten B; c darf je Punkt verschieden sein"""
        P = np.asarray(P, float); T = np.gradient(P, axis=0); s = np.asarray(seite if seite is not None else np.cross(T[0], [0.3, 1, 0.2]), float); s = s / (np.linalg.norm(s) + 1e-9); V = np.concatenate([[p - s * b, p + s * b] for p, b in zip(P, B)]); F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(P) - 1)]
        if spitz: V[-1] = V[-2]; F[-1] = (2 * len(P) - 4, 2 * len(P) - 3, 2 * len(P) - 2); V = V[:-1]
        C = np.repeat(np.asarray([lib.farbe(c)] * len(P) if isinstance(c, int) or np.ndim(c) == 1 else c), 2, 0)[:len(V)]; return self.netz(V, F, C)

    def blatt(self, x, y, z, ry, L, B, c, steil=0.6, fall=1.1):
        """Breites Blatt mit Rippe: steigt an und hängt zur Spitze über"""
        n = 4 if self.fein else 2; t = np.linspace(0, 1, n + 1); r = np.cumsum(np.concatenate([[0], np.cos(steil - fall * t[1:])])) * L / n; h = np.cumsum(np.concatenate([[0], np.sin(steil - fall * t[1:])])) * L / n; b = B * np.sin(PI * np.clip(t * 0.86 + 0.14, 0, 1)) ** 0.8; d = np.array([math.sin(ry), 0, math.cos(ry)]); q = np.array([d[2], 0, -d[0]]); o = np.array([x, y, z]); f = np.array(self.ton(c, 0.14))
        V, C = [], []
        for i in range(n + 1): m = o + d * r[i] + [0, h[i], 0]; k = 0.72 + 0.4 * t[i]; V += [m - q * b[i] + [0, b[i] * 0.3, 0], m, m + q * b[i] + [0, b[i] * 0.3, 0]]; C += [f * k, f * k * 1.25, f * k]
        s = 3 * n; V = V[:s] + [V[s + 1]]; C = C[:s] + [C[s + 1]]  # läuft in einem Punkt aus
        F = [(3 * i + j, 3 * i + j + 1, 3 * i + j + 4, 3 * i + j + 3) for i in range(n - 1) for j in range(2)] + [(s - 3, s - 2, s), (s - 2, s - 1, s)]; return self.netz(V, F, np.clip(C, 0, 1))

    def halm(self, x, z, h, b, c, neig=0.12):
        a, l = self.r(0, 2 * PI), self.r(0.2, 1) * neig * h; dx, dz = math.sin(a) * l, math.cos(a) * l; f = np.array(self.ton(c, 0.13)); P = [[x, 0, z], [x + dx * 0.3, h * 0.55, z + dz * 0.3], [x + dx, h, z + dz]] if self.fein else [[x, 0, z], [x + dx, h, z + dz]]
        self.band(P, [b, b * 0.9, b * 0.6] if self.fein else [b, b * 0.8], [f * 0.55, f * 0.9, f] if self.fein else [f * 0.55, f], [math.cos(a * 2.3), 0, math.sin(a * 2.3)], False); return P[-1], (dx, dz)

    def kugel(self, r, x, y, z, c, sy=1.0, seg=8, rippen=0):
        n = 5 if self.fein else 3; s = seg if self.fein else 5; self.dreh([[r * math.sin(PI * i / n) + 1e-3, -r * sy * math.cos(PI * i / n)] for i in range(n + 1)], x, y, z, c, 0, s, unrund=rippen)


def reihen(n): return [(i + 0.5) / n - 0.5 for i in range(n)]
def ueberall(b, T, n, je):
    """n Reihen, je Pflanzen in jeder Reihe auf der Tiefe T, leicht versetzt"""
    for x in reihen(n):
        for i in range(je): yield x + b.r(-0.03, 0.03), (i + 0.5) / je * T - T / 2 + b.r(-0.02, 0.02)


# ---------- Getreide ----------
def getreide(b, T, h, c, aehre, L, dicht, grannen=0.0, nick=0.0):
    n = dicht * 4 if b.fein else 15
    for i in range(n):
            x, z = (i + b.r(0.1, 0.9)) / n - 0.5, b.r(-T / 2, T / 2); H = h * b.r(0.86, 1.06); (px, py, pz), (dx, dz) = b.halm(x, z, H, 0.0065 if b.fein else 0.022, c); a = b.r(0, 2 * PI)
            if not b.fein: b.band([[px, py - L * 0.4, pz], [px + dx * 0.2, py + L * 0.9, pz + dz * 0.2]], [0.034, 0.02], aehre, [math.cos(a), 0, math.sin(a)], False); continue
            if i % 2: b.band([[x + dx * 0.25, H * 0.45, z + dz * 0.25], [x + math.sin(a) * 0.07, H * 0.62, z + math.cos(a) * 0.07], [x + math.sin(a) * 0.15, H * 0.5, z + math.cos(a) * 0.15]], [0.008, 0.008, 0.002], b.ton(c, 0.15))
            k = nick * L; b.dreh([[0.002, 0], [0.0118, L * 0.28], [0.0108, L * 0.68], [0.002, L * 1.08]], px, py - 0.01, pz, b.ton(aehre, 0.12), 0, 4, rx=dz * 2 + nick, rz=-dx * 2)
            if grannen: [b.band([[px + dx * 0.2, py + L * 0.4, pz + dz * 0.2], [px + dx * 0.2 + math.sin(q) * grannen * 0.45, py + L + grannen * 0.8, pz + dz * 0.2 + math.cos(q) * grannen * 0.45]], [0.0035, 0.001], aehre, None, False) for q in (a, a + 2.1, a + 4.2)]
def weizen_r(b, T): getreide(b, T, 0.72, 0xc9a24f, 0xd9ab4a, 0.1, 6)
def roggen_r(b, T): getreide(b, T, 0.9, 0xb9a767, 0xb79a55, 0.12, 6, 0.05, 0.25)
def gerste_r(b, T): getreide(b, T, 0.62, 0xd9c077, 0xdcc27a, 0.095, 6, 0.13, 0.5)
def korn_j(b, T):
    n = 27 if b.fein else 10
    for i in range(n): b.halm((i + b.r(0.1, 0.9)) / n - 0.5, b.r(-T / 2, T / 2), b.r(0.2, 0.34), 0.008 if b.fein else 0.03, HELLGRUEN, 0.5)
def blatt_j(b, T):
    for x, z in ueberall(b, T, 2, 2):
        for k in range(5 if b.fein else 3): b.blatt(x, 0.01, z, k * 2.4 + x * 9, b.r(0.1, 0.16), 0.03 if b.fein else 0.045, HELLGRUEN, 0.95, 1.2)
def stoppel_r(b, T):
    n = 27 if b.fein else 9
    for i in range(n): b.halm((i + b.r(0.1, 0.9)) / n - 0.5, b.r(-T / 2, T / 2), b.r(0.07, 0.12), 0.0075 if b.fein else 0.028, 0xcbb073, 0.25)
    if b.fein: b.art = FEST; [b.halm(b.r(-0.5, 0.5), b.r(-T / 2, T / 2), 0.03, 0.006, 0xc2a263, 4.0) for _ in range(7)]


# ---------- Hohe Stauden ----------
def mais(b, T, reif):
    for x, z in ueberall(b, T, 2, 2):
        h = 1.32 * b.r(0.92, 1.06); c = 0xa9a052 if reif else 0x6d8f3c; b.rohr([[x, 0, z, 0.018], [x + 0.01, h * 0.5, z, 0.015], [x, h, z, 0.006]], b.ton(c, 0.1), 0, 5)
        for k in range(7 if b.fein else 4): b.blatt(x, h * (0.14 + 0.11 * k * (1 if b.fein else 1.7)), z, k * PI + b.r(-0.5, 0.5) + x * 7, b.r(0.34, 0.46), 0.034 if b.fein else 0.05, c, 0.95, 1.9)
        for k in range(5 if b.fein else 2): a = k * 1.26; b.band([[x, h - 0.02, z], [x + math.sin(a) * 0.05, h + 0.13, z + math.cos(a) * 0.05]], [0.006 if b.fein else 0.02, 0.003], 0xb79a55, None, False)
        if reif:
            b.art = FEST
            for s in (1, -1)[:2 if b.fein else 1]: a = x * 11 + s * 1.4; b.dreh([[0.012, 0], [0.034, 0.05], [0.03, 0.14], [0.006, 0.19]], x + math.sin(a) * 0.035, h * (0.42 + 0.09 * s), z + math.cos(a) * 0.035, 0xe3b437, 0, 7, rx=0.42 * math.cos(a), rz=-0.42 * math.sin(a)); b.blatt(x, h * (0.42 + 0.09 * s), z, a, 0.17, 0.03, 0xc7b978, 1.2, 0.5)
            b.art = GELB
def zucker(b, T, reif):
    for x, z in ueberall(b, T, 3, 1):
        for k in range(4 if b.fein else 2):
            q = x + b.r(-0.08, 0.08), z + b.r(-0.07, 0.07); h = b.r(1.2, 1.5); b.art = FEST; c = 0x9a7a4a if reif else 0x7f9550; n = 7 if b.fein else 2; lx = b.r(-0.08, 0.08)
            b.rohr([[q[0] + lx * (i / n) ** 2, h * i / n, q[1], 0.019 if i % 2 else 0.0165] for i in range(n + 1)], b.ton(c, 0.14), 0, 5); b.art = GELB
            for j in range(4 if b.fein else 3): b.blatt(q[0] + lx, h * (0.82 + 0.06 * j), q[1], j * 1.9 + x * 5 + k, b.r(0.4, 0.55), 0.02 if b.fein else 0.04, 0x88a04a if reif else 0x6f9440, 1.2, 2.0)
def tabak(b, T, reif):
    for x, z in ueberall(b, T, 2, 1):
        h = 0.86 * b.r(0.92, 1.06); c = 0x9aa04a if reif else 0x5f8a3a; b.rohr([[x, 0, z, 0.02], [x, h, z, 0.01]], 0x8ea05a, 0, 5)
        for k in range(12 if b.fein else 6): t = k / (12 if b.fein else 6); b.blatt(x, h * (0.08 + 0.85 * t), z, k * 2.4 + x * 3, 0.36 * (1 - 0.55 * t), 0.085 * (1 - 0.45 * t), c, 0.55, 1.3)
        if reif: b.art = FEST; [b.dreh([[0.004, 0], [0.007, 0.05], [0.022, 0.065]], x + math.sin(k * 1.3) * 0.04, h + 0.01 * (k % 3), z + math.cos(k * 1.3) * 0.04, 0xe3a3ae, 0, 5, rx=0.5 * math.cos(k * 1.3), rz=-0.5 * math.sin(k * 1.3)) for k in range(6 if b.fein else 2)]; b.art = GELB


# ---------- Niedrige Kulturen ----------
def buschig(b, x, z, h, r, n, L, B, c, steil=0.7):
    for k in range(n): a, t = k * 2.4, (k + 0.5) / n; q = r * math.sqrt(1 - t * 0.8) * 0.55; b.blatt(x + math.sin(a) * q, h * (0.12 + 0.72 * t), z + math.cos(a) * q, a, L * b.r(0.8, 1.15), B, c, steil + 0.5 * t, 1.3)
def kartoffel(b, T, reif):
    for x, z in ueberall(b, T, 2, 1):
        buschig(b, x, z, 0.3, 0.17, 26 if b.fein else 9, 0.15, 0.034 if b.fein else 0.06, 0x8f8a45 if reif else 0x4f7436); b.art = FEST
        if reif: [b.kugel(b.r(0.028, 0.042), x + b.r(-0.15, 0.15), 0.045, z + b.r(-0.2, 0.2), b.ton(0xc09a62, 0.12), 0.8, 6) for _ in range(6 if b.fein else 2)]
        elif b.fein: [b.kugel(0.012, x + math.sin(k * 2.2) * 0.08, 0.33, z + math.cos(k * 2.2) * 0.08, 0xeae4f2, 0.7, 5) for k in range(4)]
        b.art = GELB
def karotte(b, T, reif):
    for x, z in ueberall(b, T, 3, 4):
        for k in range(7 if b.fein else 2):
            a = k * 2.4 + x * 9; b.band([[x, 0.02, z], [x + math.sin(a) * 0.05, 0.16, z + math.cos(a) * 0.05], [x + math.sin(a) * 0.13, 0.2 + 0.03 * (k % 3), z + math.cos(a) * 0.13]], [0.006, 0.02 if b.fein else 0.04, 0.004], b.ton(0x5f8f38, 0.15))
        if reif: b.art = FEST; b.dreh([[0.018, 0], [0.021, 0.028], [0.008, 0.036]], x, 0.0, z, 0xe07a26, 0, 6); b.art = GELB
def kohl(b, T, reif):
    k0 = 1.0 if reif else 0.62; b.art = FEST
    for x, z in ueberall(b, T, 2, 1):
        for k in range(11 if b.fein else 5): b.blatt(x, 0.03, z, k * 2.4, 0.25 * k0, 0.1 * k0, 0x6f9468 if k < 6 else 0x86a874, 0.55 + 0.05 * k, 1.0 - 0.09 * k)
        if reif: b.kugel(0.115, x, 0.13, z, 0xa9c48c, 0.9, 10, 0.06)
        else: b.kugel(0.05, x, 0.07, z, 0x93b47c, 1.0, 6)
def kuerbis(b, T, reif):
    for x, z in ueberall(b, T, 2, 1):
        for k in range(8 if b.fein else 4): a = k * 2.4 + x * 5; q = 0.1 + 0.04 * (k % 4); b.rohr([[x + math.sin(a) * q, 0, z + math.cos(a) * q, 0.006], [x + math.sin(a) * q, 0.17, z + math.cos(a) * q, 0.004]], 0x6f8a3c, 0, 3); b.blatt(x + math.sin(a) * q, 0.17, z + math.cos(a) * q, a, 0.2, 0.1, 0x7f8a45 if reif else 0x55803a, 0.35, 0.9)
        b.art = FEST
        if reif: r = b.r(0.1, 0.13); S = 14 if b.fein else 7; b.dreh([[r * math.sin(PI * i / 6) + 1e-3, r * 0.74 * (1 - math.cos(PI * i / 6))] for i in range(7)], x + 0.06, 0.01, z, b.ton(0xdd7a1f, 0.1), 0, S, unrund=0.07); b.rohr([[x + 0.06, r * 1.4, z, 0.014], [x + 0.075, r * 1.4 + 0.045, z, 0.01]], 0x6d7a3c, 0, 5)
        elif b.fein: b.dreh([[0.006, 0], [0.035, 0.05]], x + 0.08, 0.15, z + 0.05, 0xe9b52c, 0, 6)
        b.art = GELB
def baumwolle(b, T, reif):
    for x, z in ueberall(b, T, 2, 1):
        b.rohr([[x, 0, z, 0.013], [x, 0.52, z, 0.006]], 0x77553a, 0, 5); buschig(b, x, z, 0.52, 0.17, 18 if b.fein else 7, 0.13, 0.05 if b.fein else 0.07, 0x7f7f42 if reif else 0x4d7436); b.art = FEST
        if reif:
            for k in range(13 if b.fein else 6): a = k * 2.4; q = 0.09 + 0.09 * ((k * 0.37) % 1); y = 0.16 + 0.42 * k / (13 if b.fein else 6); [b.kugel(0.027 if b.fein else 0.045, x + math.sin(a) * q + math.sin(j * 2.1) * 0.016, y, z + math.cos(a) * q + math.cos(j * 2.1) * 0.016, 0xf4f0e6, 0.9, 5) for j in range(2 if b.fein else 1)]
        elif b.fein: [b.kugel(0.017, x + math.sin(k * 2) * 0.15, 0.2 + 0.07 * k, z + math.cos(k * 2) * 0.15, 0xefe0b4, 1.2, 5) for k in range(5)]
        b.art = GELB


# ---------- Dauerkulturen ----------
def tee(b, T, reif):
    b.art = FEST; n = 40 if b.fein else 14
    for x in reihen(2):
        for k in range(n): u, a = b.r(-T / 2, T / 2), b.r(-1.25, 1.25); r = 0.2; b.blatt(x + math.sin(a) * r, 0.2 + math.cos(a) * 0.2, u, a + PI / 2 * (1 if a > 0 else -1) + b.r(-1, 1), 0.09 if b.fein else 0.16, 0.024 if b.fein else 0.05, 0x3f6a35, 0.7, 0.8)
        if reif: [b.blatt(x + b.r(-0.15, 0.15), 0.4, b.r(-T / 2, T / 2), b.r(0, 6.3), 0.06 if b.fein else 0.12, 0.014 if b.fein else 0.04, 0xa9cc5c, 1.3, 0.5) for _ in range(26 if b.fein else 7)]
        b.kasten(0.3, 0.26, T, x, 0.17, 0, 0x2c4424, 0, 0.05)
def kaffee(b, T, reif):
    b.art = FEST
    for x, z in ueberall(b, T, 2, 1):
        b.rohr([[x, 0, z, 0.016], [x, 0.85, z, 0.007]], 0x6d5a42, 0, 5)
        for k in range(34 if b.fein else 11): t = k / (34 if b.fein else 11); a = k * 2.4; q = 0.13 * (1 - t * 0.7); b.blatt(x + math.sin(a) * q, 0.16 + 0.68 * t, z + math.cos(a) * q, a, 0.17 * (1 - 0.35 * t), 0.036 if b.fein else 0.065, 0x2f5f31, 0.45, 1.1)
        if reif: [b.kugel(0.017 if b.fein else 0.035, x + math.sin(k * 1.7) * (0.17 - 0.1 * k / 22), 0.2 + 0.027 * k * (1 if b.fein else 3), z + math.cos(k * 1.7) * (0.17 - 0.1 * k / 22), 0xb8241d if k % 4 else 0xd6832a, 1.1, 5) for k in range(22 if b.fein else 7)]
def wein(b, T, reif):
    b.art = FEST
    for x in reihen(2):
        b.rohr([[x, -0.05, -T / 2 + 0.03, 0.02], [x, 0.92, -T / 2 + 0.03, 0.017]], b.ton(HOLZ, 0.1), 0, 6); [b.rohr([[x, y, -T / 2, 0.0035], [x, y, T / 2, 0.0035]], 0x8b8a84, 0, 3) for y in (0.45, 0.82)]
        b.rohr([[x + 0.01, 0, 0.02, 0.024], [x - 0.02, 0.22, 0.03, 0.019], [x + 0.01, 0.45, 0.0, 0.014]], 0x5b4632, 0, 6); b.rohr([[x, 0.45, -T / 2, 0.009], [x, 0.47, T / 2, 0.009]], 0x5b4632, 0, 4)
        for k in range(26 if b.fein else 9): s = 1 if k % 2 else -1; b.blatt(x + s * 0.03, b.r(0.42, 0.9), b.r(-T / 2, T / 2), s * PI / 2 + b.r(-0.7, 0.7), b.r(0.12, 0.17), 0.06 if b.fein else 0.09, 0x5d8238 if k % 5 else 0x7f9440, 0.3, 1.4)
        if reif:
            for k in range(4 if b.fein else 2):
                s = 1 if k % 2 else -1; z = (k + 0.5) / (4 if b.fein else 2) * T - T / 2; Y = 0.5 + 0.04 * (k % 2)
                if b.fein: [b.kugel(0.017, x + s * 0.07 + math.sin(j * 2.4) * 0.024 * (1 - j / 12), Y - 0.011 * j, z + math.cos(j * 2.4) * 0.024 * (1 - j / 12), 0x4b2a5c if j % 3 else 0x5f3a72, 1, 5) for j in range(11)]
                else: b.dreh([[0.01, -0.13], [0.045, 0]], x + s * 0.07, Y, z, 0x4b2a5c, 0, 5)


# ---------- Boden und Ernte ----------
def acker_r(b, T):
    """Aufgehackte Erde: drei Dämme mit Krumen"""
    b.art = FEST; nx, nz = (24, 3) if b.fein else (6, 1); X = np.linspace(-0.5, 0.5, nx + 1); Z = np.linspace(-T / 2, T / 2, nz + 1); V, C = [], []; f = np.array(lib.farbe(ERDE))
    for z in Z:
        for x in X: d = 0.5 + 0.5 * math.cos((x * 3) * 2 * PI); rand = min(1, (0.5 - abs(x)) * 14 + 0.25); k = 0.6 + 0.55 * d; V.append([x, 0.012 + 0.062 * d * rand + (b.r(-0.009, 0.009) if b.fein and abs(z) < T / 2 - 1e-6 else 0), z]); C.append(f * k * b.r(0.9, 1.1))
    b.netz(V, [(j * (nx + 1) + i, (j + 1) * (nx + 1) + i, (j + 1) * (nx + 1) + i + 1, j * (nx + 1) + i + 1) for j in range(nz) for i in range(nx)], np.array(C))
    if b.fein: [b.fels(b.r(0.014, 0.034), b.r(-0.46, 0.46), 0.05, b.r(-T / 2, T / 2), b.ton(0x6b4f37, 0.16), 0, 0.7, 1, 2) for _ in range(11)]
def buendel(b, x, z, h, r, c, n, neig, a, kopf):
    with b.bei(x, 0, z, a, neig):
        for i in range(n if b.fein else n // 4): q, w = r * math.sqrt((i + 0.5) / n), i * 2.4; k = 1.0; b.rohr([[math.sin(w) * q * 1.25, 0, math.cos(w) * q * 1.25, 0.008 if b.fein else 0.02], [math.sin(w) * q * 0.62, h * 0.52, math.cos(w) * q * 0.62, 0.008 if b.fein else 0.02], [math.sin(w) * q * 1.7, h * b.r(0.92, 1.05), math.cos(w) * q * 1.7, 0.006 if b.fein else 0.02]], b.ton(c, 0.14), 0, 3)
        if kopf: [b.dreh([[0.003, 0], [0.019, 0.03], [0.015, 0.075], [0.002, 0.11]], math.sin(i * 2.4) * r * 1.65 * math.sqrt((i + 0.5) / 26), h * b.r(0.88, 1.02), math.cos(i * 2.4) * r * 1.65 * math.sqrt((i + 0.5) / 26), b.ton(kopf, 0.12), 0, 5, rx=0.3 * math.cos(i * 2.4), rz=-0.3 * math.sin(i * 2.4)) for i in range(26 if b.fein else 7)]
        b.dreh([[r * 0.7, -0.022], [r * 0.78, 0], [r * 0.7, 0.022]], 0, h * 0.52, 0, 0xa9853f, 0, 10)
def garbe_korn(b): b.art = FEST; [buendel(b, math.sin(i * 2.09) * 0.17, math.cos(i * 2.09) * 0.17, 0.66, 0.1, 0xd0a955, 46, -0.24, i * 2.09, 0xdcae4c) for i in range(3)]
def garbe_zucker(b):
    b.art = FEST
    for i in range(16): w = i * 2.4; q = 0.1 * math.sqrt(i / 16); b.rohr([[-0.55 + b.r(-0.05, 0.05), 0.1 + math.sin(w) * q, math.cos(w) * q, 0.02], [0.55, 0.1 + math.sin(w) * q, math.cos(w) * q, 0.018]], b.ton(0x9a7a4a, 0.14), 0, 5)
    [b.dreh([[0.125, -0.02], [0.135, 0], [0.125, 0.02]], x, 0.1, 0, 0xb79c6c, 0, 10, rz=PI / 2) for x in (-0.28, 0.28)]
def korb(b, inhalt):
    b.art = FEST; b.dreh([[0.002, 0.01], [0.15, 0.01], [0.17, 0.1], [0.195, 0.2], [0.21, 0.215], [0.205, 0.235], [0.185, 0.225], [0.16, 0.16], [0.002, 0.15]], 0, 0, 0, KORB, 0, 16)
    if b.fein:
        for j in range(5): b.rohr([[math.sin(a) * (0.158 + j * 0.01), 0.03 + j * 0.043, math.cos(a) * (0.158 + j * 0.01), 0.0085] for a in np.linspace(0, 2 * PI, 17)], b.ton(0xb98d56, 0.1), 0, 4, False)
    for s in (-1, 1): b.rohr([[s * 0.2, 0.2, -0.05, 0.01], [s * 0.225, 0.27, -0.03, 0.01], [s * 0.225, 0.27, 0.03, 0.01], [s * 0.2, 0.2, 0.05, 0.01]], 0x8f6a3c, 0, 5)
    inhalt(b)
def haufen(b, n, f):
    n = n if b.fein else max(4, n // 3)
    for i in range(n): t = i / n; w = i * 2.4; q = 0.145 * math.sqrt(1 - t) if t > 0.45 else 0.15 * math.sqrt(t / 0.45); f(math.sin(w) * q, 0.2 + 0.1 * t, math.cos(w) * q, i)
INHALT = {
    'mais': lambda b: haufen(b, 15, lambda x, y, z, i: b.dreh([[0.012, -0.09], [0.034, -0.05], [0.03, 0.05], [0.006, 0.1]], x, y, z, b.ton(0xe3b437, 0.1), 0, 7, rx=PI / 2 - 0.3, ry=i * 1.7)),
    'kartoffel': lambda b: haufen(b, 30, lambda x, y, z, i: b.kugel(0.04, x, y, z, b.ton(0xc09a62, 0.14), 0.8, 6)),
    'karotte': lambda b: haufen(b, 20, lambda x, y, z, i: (b.dreh([[0.003, -0.09], [0.014, -0.03], [0.024, 0.07], [0.01, 0.085]], x, y, z, b.ton(0xe07a26, 0.1), 0, 6, rx=1.2, ry=i * 1.7), b.blatt(x, y + 0.02, z, i * 1.7 + 1.5, 0.12, 0.02, 0x5f8f38, 0.6, 1.0))),
    'kohl': lambda b: [b.kugel(0.105, x, y, z, b.ton(0xa9c48c, 0.1), 0.92, 9, 0.06) for x, y, z in ((-0.09, 0.23, 0.05), (0.09, 0.23, 0.06), (0.0, 0.24, -0.1), (0.0, 0.33, 0.01))],
    'kuerbis': lambda b: [b.dreh([[r * math.sin(PI * i / 6) + 1e-3, r * 0.74 * (1 - math.cos(PI * i / 6))] for i in range(7)], x, y, z, b.ton(0xdd7a1f, 0.1), 0, 12, unrund=0.07) for x, y, z, r in ((-0.08, 0.17, 0.02, 0.12), (0.1, 0.19, -0.04, 0.1), (0.03, 0.26, 0.09, 0.09))],
    'baumwolle': lambda b: haufen(b, 34, lambda x, y, z, i: b.kugel(0.048, x, y, z, b.ton(0xf4f0e6, 0.04), 0.9, 6)),
    'tabak': lambda b: haufen(b, 26, lambda x, y, z, i: b.blatt(x * 0.5, y, z * 0.5, i * 2.4, 0.3, 0.075, 0x9aa04a, 0.3, 0.9)),
    'tee': lambda b: haufen(b, 60, lambda x, y, z, i: b.blatt(x, y, z, i * 2.4, 0.08, 0.02, 0x8fb850, 0.6, 0.9)),
    'kaffee': lambda b: haufen(b, 60, lambda x, y, z, i: b.kugel(0.026, x, y, z, 0xb8241d if i % 4 else 0xd6832a, 1.1, 5)),
    'wein': lambda b: haufen(b, 44, lambda x, y, z, i: b.kugel(0.033, x, y, z, 0x4b2a5c if i % 3 else 0x6a4480, 1, 6)),
}

# Name: (Bauer, Tiefe des Streifens)
W = lambda f, r: (lambda b, T: f(b, T, r))
STREIFEN = {'korn_j': (korn_j, 0.25), 'blatt_j': (blatt_j, 0.5), 'weizen_r': (weizen_r, 0.25), 'roggen_r': (roggen_r, 0.25), 'gerste_r': (gerste_r, 0.25), 'stoppel_r': (stoppel_r, 0.25), 'acker_r': (acker_r, 0.25)}
for n, f, T in (('mais', mais, 0.5), ('zucker', zucker, 0.25), ('tabak', tabak, 0.5), ('kartoffel', kartoffel, 0.5), ('karotte', karotte, 0.5), ('kohl', kohl, 0.5), ('kuerbis', kuerbis, 0.5), ('baumwolle', baumwolle, 0.5), ('tee', tee, 0.5), ('kaffee', kaffee, 0.5), ('wein', wein, 0.5)):
    STREIFEN[n + '_h'] = (W(f, False), T); STREIFEN[n + '_r'] = (W(f, True), T)
ERNTE = {'garbe_korn': garbe_korn, 'garbe_zucker': garbe_zucker, **{f'garbe_{n}': (lambda b, f=f: korb(b, f)) for n, f in INHALT.items()}}


def baue(name, bau, i, T=None):
    O = []
    for l, fein in (('a', True), ('b', False)):
        b = Beet(700 + i, fein); bau(b, T) if T else bau(b); o = b.objekt(f'{name}_{l}', 60); m = lib.lese(o.data, '_MAT'); o.data.attributes.remove(o.data.attributes['_MAT']); lib.punkte(o.data, '_ART', 'FLOAT', m)
        if name != 'acker_r': lib.verschatte(o, 0.35, 24, tief=0.7)
        O.append(o)
    return O


if __name__ == '__main__':
    lib.leer(); wahl = lib.argumente(); alle = []; i = 0
    for n, (f, T) in STREIFEN.items():
        i += 1
        if not wahl or n in wahl: alle += baue(n, f, i, T)
    for n, f in ERNTE.items():
        i += 1
        if not wahl or n in wahl: alle += baue(n, f, i)
    pfad = os.path.join(lib.MODELLE, 'felder', 'pflanzen.glb'); gr = 0 if wahl else lib.ausgeben(alle, pfad); tri = {o.name: lib.dreiecke(o) for o in alle}
    # Schautafel: jede Form als kleines Beet, damit Dichte und Farbe wie im Spiel zu beurteilen sind
    mt = bpy.data.materials.new('Pflanze'); mt.use_nodes = True; t = mt.node_tree; v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; t.links.new(v.outputs['Color'], t.nodes['Principled BSDF'].inputs['Base Color']); t.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8
    nah = [o for o in alle if o.name.endswith('_a')]; sp = 7; kopien = []
    for k, o in enumerate(nah):
        o.data.materials.clear(); o.data.materials.append(mt); X, Y = (k % sp - (sp - 1) / 2) * 1.7, (k // sp) * 1.9; T = STREIFEN[o.name[:-2]][1] if o.name[:-2] in STREIFEN else 0; o.location = (X, Y, 0)
        if T:
            for j in range(1, int(1 / T)): c = o.copy(); c.location = (X, Y + j * T, 0); c.rotation_euler = (0, 0, PI * (j % 2)); bpy.context.scene.collection.objects.link(c); kopien.append(c)
    for o in alle:
        if o.name.endswith('_b'): o.data.materials.clear(); o.data.materials.append(mt); o.location = (0, 300, 0)
    if not wahl: lib.sichern(os.path.join(lib.QUELLEN, 'vegetation', 'felder.blend'))
    lib.studio(0x6b4f37); bpy.context.scene.cycles.samples = 12; R = math.ceil(len(nah) / sp); ziel = lib.BILDER + '/vegetation/felder.jpg' if not wahl else os.path.join(os.environ.get('TEMP', '.'), 'felder_probe.jpg')
    lib.tafel([lib.schau((0, 0.3, -(R - 1) * 0.95 - 0.3), 21 if not wahl else 9, 0.12, 0.62, os.path.dirname(ziel) + '/_felder.png', 1500, 1050 if not wahl else 700, 55)], ziel, 1)
    lib.melden('felder', 'pflanzen', bytes=gr, dreiecke=tri, stufen=2, formen=len(nah))
