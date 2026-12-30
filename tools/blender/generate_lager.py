"""Sichtbare Lager: Vorratsplatz und Kornspeicher sowie die Warenstapel, die das Spiel nach Bestand hineinstellt.

Aufruf: blender -b --factory-startup -P tools/blender/generate_lager.py -- <stapelplatz|granary|stapel>
Eigenes Skript, damit Änderungen hier die übrigen Gebäude nicht neu bauen. PLATZ gehört zu `stapel` in src/sim/bau.js (tests/lager.test.js prüft es).
"""
import os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M
import haus
from haus import *
import waffen as W, vorrat as V

PI = math.pi
PLATZ = {'stapelplatz': [(x * 1.14 - 0.1, z * 1.14 + 0.12) for z in (-1, 0, 1) for x in (-1, 0, 1)], 'granary': [(x, 1.12) for x in (-1.35, -0.45, 0.45, 1.35)]}

def palette(b, x, z, w=0.98, c=0x8f7048):
    """Rost aus Latten; bleibt sichtbar, solange der Platz leer ist"""
    b.teil(0.3)
    for t in (-1, 0, 1): b.kasten(0.07, 0.05, w, x + t * (w / 2 - 0.06), 0.075, z, BALKEN, HOLZ, 0.008)
    for i in range(7 if b.fein else 3): n = 7 if b.fein else 3; b.teil(0.34 + 0.02 * i, 0.4 if i % 3 == 0 else 0); b.kasten(w, 0.03, w / n - 0.025, x, 0.115, z + (i - (n - 1) / 2) * w / n, b.ton(c, 0.12), BRETT, 0.006)

def stapelplatz(b, s):
    b.hof(3.9, 0x85755b if s < 3 else 0xa09684, M['schlicht'] if s == 0 else BRUCH if s < 3 else QUADER)
    for x, z in PLATZ['stapelplatz']: palette(b, x, z)
    # Rückwand und linke Seite: Pfosten mit Bohlen, damit nichts wegrollt
    H = 0.95; mauer = s >= 3
    for ab, ((x0, z0), (x1, z1)) in enumerate((((-1.88, -1.82), (1.88, -1.82)), ((-1.88, -1.82), (-1.88, 1.2)))):  # Eckpfosten nur einmal
        L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(-(z1 - z0), x1 - x0); n = max(2, round(L / 0.95))
        if mauer: b.teil(0.4, 0.5, 2); b.kasten(L, 0.62, 0.16, (x0 + x1) / 2, 0.31, (z0 + z1) / 2, b.s['wand'], b.s['wm'], 0.015, ry=a); b.teil(0.5, 0, 3); b.kasten(L + 0.1, 0.07, 0.24, (x0 + x1) / 2, 0.655, (z0 + z1) / 2, b.s['zier'], QUADER, 0.012, ry=a)
        for i in range(ab, n + 1): b.teil(0.45 + 0.02 * i, 0.4 if i % 2 else 0, 3); b.kasten(0.13, H + (0.1 if mauer else 0), 0.13, x0 + (x1 - x0) * i / n, H / 2, z0 + (z1 - z0) * i / n, b.ton(b.s['zier'], 0.08), QUADER if mauer else HOLZ, 0.015)
        for k in range(0 if mauer else 3): b.teil(0.55 + 0.06 * k, 0.5 if k == 2 else 0); b.kasten(L, 0.17, 0.045, (x0 + x1) / 2, 0.24 + k * 0.23, (z0 + z1) / 2, b.ton(0x8a6b4b, 0.12), BRETT, 0.01, ry=a)
    # Schwenkkran in der Ecke
    X, Z = -1.66, 1.62; e = s >= 3; c, m = (EISEN, METALL) if e else (BALKEN, HOLZ); b.teil(0.5); b.dreh([[0.2, 0], [0.2, 0.12], [0.13, 0.16]], X, 0.05, Z, b.s['sc'], QUADER, 14); b.teil(0.65, 0.5); b.rohr([[X, 0.1, Z, 0.075], [X, 2.15, Z, 0.06]], c, m, 10)
    dx, dz = 0.62, -0.78; b.teil(0.75, 0.6); b.rohr([[X - dx * 0.25, 1.98, Z - dz * 0.25, 0.045], [X + dx, 2.12, Z + dz, 0.04]], c, m, 8); b.rohr([[X, 1.35, Z, 0.035], [X + dx * 0.62, 2.05, Z + dz * 0.62, 0.03]], c, m, 7); b.teil(0.85, 0.5); b.rohr([[X + dx, 2.1, Z + dz, 0.012], [X + dx, 1.42, Z + dz, 0.012]], 0xb79c6c, SACK, 5); b.dreh([[0.002, 0.09], [0.05, 0.06], [0.05, -0.02], [0.002, -0.05]], X + dx, 1.42, Z + dz, EISEN, METALL, 9)
    b.rohr([[X + dx + 0.045 * math.sin(t), 1.3 + 0.05 * math.cos(t), Z + dz, 0.011] for t in np.linspace(0, 4.4, 8)], EISEN, METALL, 5); b.teil(0.8, 0.5); b.dreh([[0.09, -0.07], [0.09, 0.07]], X + 0.1, 0.85, Z, 0x8a6a46, HOLZ, 12, rz=PI / 2)
    # Schreibpult des Lagermeisters und Waage
    b.teil(0.85, 0.4); b.kasten(0.34, 0.05, 0.26, 1.72, 0.62, -1.45, 0x7b5636, HOLZ, 0.01, rx=0.25); [b.kasten(0.045, 0.6, 0.045, 1.72 + t * 0.13, 0.32, -1.45 + u * 0.09, BALKEN, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]; b.kasten(0.2, 0.012, 0.16, 1.72, 0.66, -1.45, 0xf0e6cc, SACK, 0.003, rx=0.25)

def granary(b, s):
    """Speicher auf Steinpfeilern: Luft von unten hält das Korn trocken, runde Platten halten Mäuse fern"""
    b.hof(3.9, 0x8b7d66, BRUCH if s < 3 else QUADER); W, D, Z, Y = 3.2, 1.9, -0.75, 0.62; H = 1.55 if s < 3 else 1.75
    for i in range(4):
        for k in (-1, 1): x = (i - 1.5) * (W - 0.35) / 3; z = Z + k * (D / 2 - 0.2); b.teil(0.08 + 0.015 * i); b.dreh([[0.2, 0], [0.15, 0.36], [0.13, 0.42]], x, 0.03, z, b.s['sc'], BRUCH, 12); b.teil(0.15); b.dreh([[0.12, 0], [0.27, 0.02], [0.26, 0.08], [0.1, 0.13]], x, 0.42, z, b.ton(b.s['sc'], 0.06), QUADER, 14)
    b.teil(0.17); b.kasten(W - 0.1, 0.03, D - 0.1, 0, 0.3, Z, 0x2a241d, 0, 0); b.teil(0.2); b.kasten(W + 0.1, 0.12, D + 0.1, 0, Y - 0.05, Z, BALKEN, HOLZ, 0.015); dh = 1.25; b.koerper(W, H, D, 0, Y, Z, 0.24, giebel=dh, quer=True); b.sattel(W, D, dh, 0, Y + H, Z, True)
    zf = Z + D / 2
    b.tor(0, Y, zf + (0.12 if s == 0 else 0.01), 0, 0.8, 0.95, offen=True); zv = 0.1 if s == 0 else 0  # Blockbau: Stämme stehen vor
    for x in (-1.15, 1.15):  # Lüftungsschlitze
        for y in (Y + 0.55, Y + 1.15): b.teil(0.66, 0.4); b.kasten(0.44, 0.3, 0.03, x, y, zf + zv + 0.02, 0x1d1712, 0, 0); [b.kasten(0.44, 0.035, 0.05, x, y - 0.1 + 0.067 * j, zf + zv + 0.045, b.ton(BALKEN, 0.1), HOLZ, 0.005, rx=0.5) for j in range(4 if b.fein else 2)]; [b.kasten(0.045, 0.36, 0.07, x + t * 0.24, y, zf + zv + 0.04, b.s['zier'], HOLZ if s < 3 else QUADER, 0.008) for t in (-1, 1)]
    for t in (-1, 1): b.fenster(t * W / 2, Y + H + 0.35, Z, t * PI / 2, 0.26, 0.34); b.fenster(t * W / 2, Y + 0.85, Z, t * PI / 2, 0.26, 0.34)
    # Ladeluke mit Aufzug im Dach
    yl = Y + H + 0.02; b.teil(0.8, 0.45, 2); b.kasten(0.72, 0.75, 0.7, 0, yl + 0.37, zf - 0.32, b.s['wand'], b.s['wm'], 0.012); b.sattel(0.72, 0.7, 0.36, 0, yl + 0.74, zf - 0.32, ueber=0.1, ph=0.86); b.tuer(0, yl + 0.06, zf + 0.035, w=0.4, h=0.56, stufen=False); b.teil(0.9, 0.6); b.kasten(0.08, 0.08, 0.75, 0, yl + 0.84, zf + 0.25, BALKEN, HOLZ, 0.01); b.rohr([[0, yl + 0.8, zf + 0.55, 0.011], [0, yl - 0.35, zf + 0.55, 0.011]], 0xb79c6c, SACK, 5)
    # Rampe, davor vier Stellplätze unter einem Schleppdach
    b.teil(0.4, 0.3); b.kasten(0.8, 0.06, 0.72, 0, 0.36, zf + 0.3, 0x8a6b4b, BRETT, 0.01, rx=0.86)
    for x, z in PLATZ['granary']: palette(b, x, z, 0.84)
    for t in (-1, 1): b.fass(t * 1.72, 0.42, 0.36, 0.13)
    b.teil(0.9, 0.3)
    with b.bei(1.55, 0.05, -1.86 + 0.2, 0): [b.kasten(0.035, 0.035, 0.9, 0, 0.45, 0, BALKEN, HOLZ, 0.005, rx=PI / 2)]

BAU = {'stapelplatz': (4, (0, 1, 3), stapelplatz), 'granary': (4, (0, 1, 3), granary)}

# ---------- Warenstapel: je Ware drei Füllstände auf einer Fläche von 0,9 x 0,9 ----------
def holz(b, n): b.staemme(0, 0, 0, 0.92, n + 2, 0.08)
def bretter(b, n): b.bretter(0, 0, 0, 3 * n + 3, 0.92)
def stein(b, n):
    for j in range(n + 1):
        for i in range(6 if j < n or n == 0 else 4): b.kasten(0.27, 0.17, 0.4, (i % 3 - 1) * 0.285 + b.r(-0.01, 0.01), 0.085 + j * 0.175, (i // 3 - 0.5) * 0.42, b.ton(0xb3a994, 0.09), QUADER, 0.016)
def barren(b, n, c=0x6f757c, L=0.4):
    for j in range(n * 2 + 1):
        for i in range(8): u, v = (i % 4 - 1.5) * 0.2, (i // 4 - 0.5) * 0.42; x, z = (u, v) if j % 2 == 0 else (v, u); b.kasten(0.15, 0.085, L, x, 0.043 + j * 0.088, z, b.ton(c, 0.08), METALL, 0.018, ry=0 if j % 2 == 0 else PI / 2)
def stahl(b, n):
    for j in range(n * 2 + 2):
        for i in range(4 - j % 2):
            x, y = (i - (3 - j % 2) / 2) * 0.21, 0.02 + j * 0.125; [b.kasten(0.17, 0.018, 0.92, x, y + q, 0, 0x98a2ab, METALL, 0.004) for q in (0, 0.1)]; b.kasten(0.025, 0.09, 0.92, x, y + 0.05, 0, 0x87919a, METALL, 0.004)
def erz(b, n): b.haufen(0, 0, 0.26 + 0.09 * n, 0.2 + 0.15 * n, 0x8a5a44)
def kohle(b, n): b.haufen(0, 0, 0.26 + 0.09 * n, 0.2 + 0.15 * n)
def _saecke(b, n, c):
    for j in range(n + 1):
        for i in range(9 if j < n or n == 0 else 5): b.sack((i % 3 - 1) * 0.27 + b.r(-0.02, 0.02), (i // 3 - 1) * 0.27, j * 0.26, c)
def korn(b, n): _saecke(b, n, 0xc9b076)
def mehl(b, n): _saecke(b, n, 0xefe6d2)
def _kasten(b, x, z, y, ry=0.0, w=0.42, h=0.22, c=0xa07c4e):
    """Offene Steige aus Latten"""
    with b.bei(x, y, z, ry):
        if not b.fein: b.kasten(w, h, w, 0, h / 2, 0, c, BRETT, 0); return
        b.kasten(w, 0.02, w, 0, 0.015, 0, c, BRETT, 0.004)
        for t in (-1, 1):
            for q in (0.3, 0.8): b.kasten(w, h * 0.36, 0.02, 0, h * q, t * w / 2, b.ton(c, 0.1), BRETT, 0.004); b.kasten(0.02, h * 0.36, w, t * w / 2, h * q, 0, b.ton(c, 0.1), BRETT, 0.004)
def brot(b, n):
    for i in range((2, 4, 8)[n]):
        x, z, y = (i % 2 - 0.5) * 0.45, (i // 2 % 2 - 0.5) * 0.45, (i // 4) * 0.33; b.dreh([[0.15, 0], [0.2, 0.13], [0.21, 0.15], [0.17, 0.12], [0.002, 0.11]], x, y, z, 0xb08a52, STROH, 12); [b.dreh([[0.002, -0.02], [0.075, 0.0], [0.08, 0.05], [0.045, 0.09], [0.002, 0.1]], x + 0.08 * math.cos(k * 2.1), y + 0.12, z + 0.08 * math.sin(k * 2.1), b.ton(0xb9793a, 0.12), SACK, 9) for k in range(3)] if b.fein else b.dreh([[0.16, 0.13], [0.002, 0.2]], x, y, z, 0xb9793a, SACK, 7)
def fass(b, n):
    for i in range((4, 9, 13)[n]): x, z, y = ((i % 3 - 1) * 0.3, (i // 3 - 1) * 0.3, 0) if i < 9 else (((i - 9) % 2 - 0.5) * 0.3, ((i - 9) // 2 - 0.5) * 0.3, 0.38); b.fass(x, z, 0.37, 0.145, y)
def oel(b, n):
    for i in range((4, 9, 13)[n]): x, z, y = ((i % 3 - 1) * 0.3, (i // 3 - 1) * 0.3, 0) if i < 9 else (((i - 9) % 2 - 0.5) * 0.3, ((i - 9) // 2 - 0.5) * 0.3, 0.42); b.dreh([[0.13, 0], [0.14, 0.02], [0.13, 0.04], [0.13, 0.2], [0.14, 0.21], [0.13, 0.22], [0.13, 0.39], [0.14, 0.41], [0.12, 0.41], [0.002, 0.395]], x, y, z, b.ton(0x35424c, 0.12), METALL, 12)
def wolle(b, n):
    for i in range((2, 5, 8)[n]): x, z, y = (i % 2 - 0.5) * 0.45, (i // 2 % 2 - 0.5) * 0.45, (i // 4) * 0.33; b.kasten(0.42, 0.32, 0.4, x, y + 0.16, z, b.ton(0xe9e2d0, 0.04), SACK, 0.09); [b.kasten(0.018, 0.33, 0.41, x + t * 0.1, y + 0.16, z, 0x8a6a40, SACK, 0) for t in (-1, 1)]
def stoff(b, n):
    F = (0x2f5a7d, 0x8a2f35, 0xd3b065, 0x3f6b4a, 0x6b4a73, 0xd8cbb0); k = 0
    for j in range(n + 1):
        for i in range(5 - j): x = (i - (4 - j) / 2) * 0.18; y = 0.09 + j * 0.155; b.rohr([[x, y, -0.4, 0.086], [x, y, 0.4, 0.086]], F[k % 6], SACK, 10, False); [b.dreh([[0.085, 0], [0.03, 0.006], [0.002, 0.004]], x, y, t * 0.4, b.ton(F[k % 6], 0.15), SACK, 10, rx=t * PI / 2) for t in (-1, 1)]; k += 1
def kiste(b, n):
    for i in range((2, 5, 7)[n]): x, z, y = ((i % 2 - 0.5) * 0.46, (i // 2 - 0.5) * 0.46, 0) if i < 4 else ((i - 5) * 0.4 if i < 7 else 0, b.r(-0.1, 0.1), 0.34); b.kiste(x, z, 0.42 if i < 4 else 0.36, y, b.r(-0.08, 0.08))
def nahrung(b, n):
    F = ((0xb8372b, 0.052), (0x7da045, 0.085), (0xd98032, 0.05), (0xc9a24a, 0.055))
    for i in range((2, 4, 8)[n]):
        x, z, y = (i % 2 - 0.5) * 0.46, (i // 2 % 2 - 0.5) * 0.46, (i // 4) * 0.25; _kasten(b, x, z, y); c, r = F[(i + i // 4) % 4]
        if not b.fein: b.kasten(0.38, 0.05, 0.38, x, y + 0.225, z, c, SACK, 0); continue
        for k in range(14 if r < 0.08 else 6): a = k * 2.4; d = 0.155 * math.sqrt((k + 0.4) / (14 if r < 0.08 else 6)); b.kugel(r, x + math.cos(a) * d, y + 0.17 + 0.03 * (k < 4), z + math.sin(a) * d, b.ton(c, 0.14), SACK)
def lehm(b, n): b.haufen(0, 0, 0.26 + 0.09 * n, 0.2 + 0.15 * n, 0xa9683f)
def sand(b, n): b.haufen(0, 0, 0.27 + 0.09 * n, 0.2 + 0.15 * n, 0xdcc48c, M['schlicht'])
def ziegel(b, n):
    for j in range(3 * n + 3):
        if not b.fein: b.kasten(0.88, 0.085, 0.76, 0, 0.045 + j * 0.088, 0, b.ton(0xa8513a, 0.08), ZIEGEL, 0); continue
        for i in range(12): b.kasten(0.205, 0.08, 0.24, (i % 4 - 1.5) * 0.222, 0.045 + j * 0.088, (i // 4 - 1) * 0.255, b.ton(0xa8513a, 0.14), 0, 0)
def glas(b, n):
    for i in range((2, 4, 8)[n]):
        x, z, y = (i % 2 - 0.5) * 0.45, (i // 2 % 2 - 0.5) * 0.45, (i // 4) * 0.34; _kasten(b, x, z, y, h=0.2)
        for k in range(4 if b.fein else 2): c = (0x5f9a86, 0x86b7c4, 0x9a7a3c)[(i + k) % 3]; b.dreh([[0.06, 0.03], [0.065, 0.19], [0.022, 0.25], [0.02, 0.31], [0.002, 0.31]], x + (k % 2 - 0.5) * 0.18, y, z + (k // 2 - 0.5) * 0.18 if b.fein else z, c, GLAS, 8 if b.fein else 5)
def kanne(b, n):
    for i in range((4, 9, 13)[n]): x, z, y = ((i % 3 - 1) * 0.29, (i // 3 - 1) * 0.29, 0) if i < 9 else (((i - 9) % 2 - 0.5) * 0.29, ((i - 9) // 2 - 0.5) * 0.29, 0.43); b.dreh([[0.11, 0], [0.125, 0.02], [0.125, 0.25], [0.07, 0.34], [0.07, 0.39], [0.095, 0.42], [0.002, 0.42]], x, y, z, b.ton(0xb4b9bc, 0.06), METALL, 12 if b.fein else 7)
def kaese(b, n):
    for j in range(2 * n + 2):
        for i in range(4): b.dreh([[0.002, 0], [0.2, 0], [0.215, 0.025], [0.215, 0.1], [0.2, 0.125], [0.002, 0.125]], (i % 2 - 0.5) * 0.45 + b.r(-0.012, 0.012), j * 0.127, (i // 2 - 0.5) * 0.45, b.ton((0xe0ac45, 0xc9803a, 0xe9cf86)[(i + j // 2) % 3], 0.08), SACK, 14 if b.fein else 8)
def trauben(b, n):
    for i in range((2, 4, 8)[n]):
        x, z, y = (i % 2 - 0.5) * 0.46, (i // 2 % 2 - 0.5) * 0.46, (i // 4) * 0.25; _kasten(b, x, z, y); c = (0x5a2a57, 0x7f9a3c)[(i + i // 4) % 2]
        if not b.fein: b.kasten(0.38, 0.05, 0.38, x, y + 0.225, z, c, 0, 0); continue
        for k in range(13): a = k * 2.4; d = 0.155 * math.sqrt((k + 0.4) / 13); b.kugel(0.055, x + math.cos(a) * d, y + 0.18 + 0.04 * (k < 4), z + math.sin(a) * d, b.ton(c, 0.2), 0)
def truhe(b, n):
    for i in range((1, 3, 6)[n]):
        x, z, y = ((0, 0, 0), (-0.24, 0.26, 0), (0.26, 0.24, 0), (0.1, -0.29, 0), (-0.33, -0.2, 0), (0.0, 0.18, 0.27))[i if n else 0]
        with b.bei(x, y, z, b.r(-0.12, 0.12)):
            b.kasten(0.4, 0.2, 0.26, 0, 0.1, 0, b.ton(0x6b4326, 0.1), HOLZ, 0.012); b.dreh([[0.13, -0.2], [0.13, 0.2]], 0, 0.195, 0, b.ton(0x6b4326, 0.1), HOLZ, 12 if b.fein else 8, rz=PI / 2); [b.kasten(0.035, 0.21, 0.275, t * 0.13, 0.105, 0, 0xc9a052, METALL, 0) for t in (-1, 1)]; b.kasten(0.07, 0.08, 0.02, 0, 0.17, 0.135, 0xe6b63c, METALL, 0)
def _an(b, x, y, z, rx, fn, ry=0, rz=0): b.stapel.append(b.stapel[-1] @ lib.lage(x, y, z, rx, ry, rz)); fn(b); b.stapel.pop()
def waffen(b, n):
    """Waffenständer mit Musketen, Piken, Säbeln und einer Armbrust"""
    B = (0.46, 0.68, 0.86)[n]; T = 0.3 if n == 0 else 0.5; k = (3, 5, 7)[n]
    for t in (-1, 1): b.kasten(0.06, 0.72, 0.06, t * (B / 2 - 0.02), 0.36, 0, BALKEN, HOLZ, 0.008); b.kasten(0.06, 0.05, T, t * (B / 2 - 0.02), 0.03, 0.25 - T / 2, BALKEN, HOLZ, 0.008)
    b.kasten(B, 0.05, 0.06, 0, 0.6, 0, BALKEN, HOLZ, 0.008); b.kasten(B, 0.04, T - 0.06, 0, 0.07, 0.25 - T / 2, BALKEN, BRETT, 0.008)
    for i in range(k): x = (i + 0.5 - k / 2) * (B - 0.12) / k; _an(b, x, 0.09, 0.17, -0.2, lambda q: W.muskete(q, 0.92) if i % 3 else W.pike(q, 1.1))
    for i in range((0, 4, 6)[n]): x = (i + 0.5 - (0, 4, 6)[n] / 2) * (B - 0.16) / (0, 4, 6)[n]; _an(b, x, 0.09, -0.17, 0.2, lambda q: W.saebel(q, 0.7))
    if n == 2: _an(b, 0.0, 0.66, -0.25, 0, W.armbrust)
def harnisch(b, n):
    for i in range((1, 3, 5)[n]): x, z = ((0, 0), (-0.25, 0.24), (0.25, 0.24), (-0.25, -0.25), (0.25, -0.25))[i if n != 1 else i + 1] if n else (0, 0); _an(b, x, 0, z, 0, lambda q: W.harnisch(q, True, 0.28), b.r(-0.2, 0.2))
def kugeln(b, n):
    for i in range((1, 2, 4)[n]): b.fass((i % 2 - 0.5) * 0.36 - 0.1, -0.26 + 0.0, 0.36, 0.14, 0.38 * (i // 2))
    _an(b, 0.12, 0, 0.2, 0, lambda q: W.kugelhaufen(q, 0.07, n + 2))
def sattel(b, n):
    for i in range(n + 1):
        z = (i - n / 2) * 0.32; b.kasten(0.8, 0.07, 0.09, 0, 0.42, z, BALKEN, HOLZ, 0.01)
        for t in (-1, 1): b.stange(t * 0.36, 0, z - 0.12, t * 0.36, 0.42, z, 0.022); b.stange(t * 0.36, 0, z + 0.12, t * 0.36, 0.42, z, 0.022)
        for t in ((-1, 1) if n else (0,)): _an(b, t * 0.19, 0.47, z, 0, lambda q: W.sattelzeug(q), PI / 2)
def rohr(b, n):
    for z in (-0.28, 0.28): b.kasten(0.88, 0.08, 0.09, 0, 0.04, z, BALKEN, HOLZ, 0.01)
    for i in range((1, 3, 5)[n]): x, y = ((i - ((1, 3, 3)[n] - 1) / 2) * 0.29, 0.08) if i < 3 else ((i - 3.5) * 0.29, 0.32); _an(b, x, y, -0.36, 0, lambda q: W.kanonenrohr(q, 0.82, 0.12))
def hopfen(b, n):
    for i in range((2, 5, 9)[n]): x, z = ((i % 3 - 1) * 0.29, (i // 3 - 1) * 0.29) if n == 2 else ((i % 2 - 0.5) * 0.42, (i // 2 - (0 if n == 0 else 1)) * 0.3); _an(b, x, 0, z, 0, lambda q: V.hopfensack(q, 0.4 + 0.08 * n, 0.135))
def vieh(b, n):
    for i in range(n + 1): b.stapel.append(b.stapel[-1] @ lib.lage((i - n / 2) * 0.35, 0, -0.06 + 0.05 * (i % 2), 0, 0.06 * (i - n / 2), 0, 0.84)); V.rind(b, (0x8a4a2c, 0x3a2a22, 0x9a5a34)[i], (0x6d3820, 0x2a1e18, 0x7a4024)[i]); b.stapel.pop()
def fleisch(b, n):
    B = (0.5, 0.74, 0.86)[n]; R = (1, 2, 3)[n]
    for t in (-1, 1): b.kasten(0.06, 0.98, 0.06, t * B / 2, 0.49, 0, BALKEN, HOLZ, 0.008); b.kasten(0.06, 0.05, 0.8, t * B / 2, 0.03, 0, BALKEN, HOLZ, 0.008); b.kasten(0.05, 0.05, 0.7, t * B / 2, 0.93, 0, BALKEN, HOLZ, 0.008)
    for r in range(R):
        z = (r - (R - 1) / 2) * 0.3; b.stange(-B / 2, 0.95, z, B / 2, 0.95, z, 0.018)
        for i in range(2 + n): x = (i + 0.5 - (2 + n) / 2) * (B - 0.1) / (2 + n); _an(b, x, 0.94, z, 0, (lambda q: V.haelfte(q, 0.74)) if (i + r) % 3 == 0 else (lambda q: V.schinken(q, 0.36)) if (i + r) % 3 == 1 else (lambda q: V.wuerste(q, 2)), b.r(-0.2, 0.2))
def haut(b, n):
    for j in range(n + 1):
        for i in range(4 - j): _an(b, (i - (3 - j) / 2) * 0.21, j * 0.165, 0, 0, lambda q: V.rolle(q, 0.84, 0.098, (V.LEDER, V.HAUT, 0x9a6238)[(i + j) % 3]))
def seil(b, n):
    for i in range((2, 4, 8)[n]): _an(b, (i % 2 - 0.5) * 0.47, (i // 4) * 0.24, (i // 2 % 2 - 0.5) * 0.47 if n else 0.0, 0, lambda q: V.seilrolle(q, 0.185, 4), i * 1.3)
def hanf(b, n):
    for i in range((3, 6, 9)[n]): _an(b, (i % 3 - 1) * 0.29, 0, (i // 3 - n / 2) * 0.28, 0, lambda q: V.garbe(q, 0.66 + 0.08 * n, 0.075), i)
def papier(b, n):
    for i in range((2, 4, 12)[n]): _an(b, (i % 2 - 0.5) * 0.45, (i // 4) * 0.19, (i // 2 % 2 - 0.5) * 0.42 if n else 0.0, 0, lambda q: V.papier(q, 0.4, 0.185, 0.34), b.r(-0.04, 0.04))
def buch(b, n):
    F = (0x6a2a2a, 0x2f4a6a, 0x3d5c42, 0x7a5a2a, 0x4a2f52)
    for k in range((2, 4, 6)[n]):
        for j in range(3 + 2 * n): _an(b, (k % 3 - 1) * 0.28 if n == 2 else (k % 2 - 0.5) * 0.34, j * 0.075, (k // (3 if n == 2 else 2) - 0.5) * 0.42 if n else 0.0, 0, lambda q: V.buch(q, 0.23, 0.07, 0.34, F[(j * 2 + k) % 5]), b.r(-0.1, 0.1))
# Neue Stapel hinten anfügen: die Stelle bestimmt den Zufall der übrigen
STAPEL = {f.__name__: f for f in (holz, bretter, stein, barren, stahl, erz, kohle, korn, mehl, brot, fass, oel, wolle, stoff, kiste, nahrung, lehm, sand, ziegel, glas, kanne, kaese, trauben, truhe, waffen, harnisch, kugeln, sattel, rohr, hopfen, vieh, fleisch, haut, seil, hanf, papier, buch)}
ZIEL = 1500

def stapel():
    lib.leer(); O = []; tri = {}
    for i, (name, f) in enumerate(STAPEL.items()):
        for n in range(3):
            for art, ziel in (('a', ZIEL * (n + 2) // 4 + 300), ('b', 260 + 170 * n)):  # Fernstufe eigens gebaut, nicht nur ausgedünnt
                b = Haus(900 + i * 3 + n, art == 'a', 0); b.teil(0); f(b, n); o = b.objekt(f'{name}{n}_{art}')
                if lib.dreiecke(o) > ziel: k = lib.stufe(o, ziel, 'k'); bpy.data.objects.remove(o); o = k; o.name = f'{name}{n}_{art}'
                lib.verschatte(o, 0.3, 32 if art == 'a' else 16); lib.verwittere(o, 0.0, 0.2); O.append(o)
    tri = {o.name: lib.dreiecke(o) for o in O}; pfad = os.path.join(lib.MODELLE, 'landschaft', 'stapel.glb'); gr = lib.ausgeben(O, pfad); V = os.path.join(lib.BILDER, 'landschaft')
    for o in O:
        k = list(STAPEL).index(o.name[:-3]); lib.bekleide(o); o.location = ((k % 8 - 3.5) * 1.25, 5.0 - (k // 8) * 3.9 - int(o.name[-3]) * 1.25, 0)
        if o.name.endswith('_b'): o.location.x += 40
    lib.studio(); bpy.context.scene.cycles.samples = 12
    lib.tafel([lib.schau((dx, 0.2, 4.2), 30, 0.0, 0.8, V + f'/_stapel{q}.png', 1300, 1000, 50) for q, dx in enumerate((0, 40))], V + '/stapel.jpg', 1); haus.sichern(os.path.join(lib.QUELLEN, 'props', 'stapel.blend')); lib.melden('landschaft', 'stapel', datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=3)

def gebaeude(name):
    s, stile, fn = BAU[name]; lib.leer(); O = []; zahl = {}
    for st in stile:
        for stufe, fein in (('a', True), ('b', False)):
            b = Haus(sum(map(ord, name)) + st, fein, st); fn(b, st); o = b.objekt(f'{st}_{stufe}'); lib.verschatte(o, 0.8, 24 if fein else 16); lib.verwittere(o, 0.35 if st < 3 else 0.12, 0.32); zahl[o.name] = lib.dreiecke(o); o['rauch'] = '[]'; O.append(o)
    pfad = os.path.join(lib.MODELLE, 'gebaeude', name + '.glb'); gr = lib.ausgeben(O, pfad); lib.melden('modell', name, netze=len(O), dreiecke=zahl, bytes=gr, bewegt=0)
    for o in O: lib.bekleide(o); o.hide_render = True
    bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12; P = []; h = max(max((o.matrix_world @ v.co).z for o in O for v in o.data.vertices), 1.5)
    for st in stile:
        for o in O: o.hide_render = o.name != f'{st}_a'
        for k in range(4): P.append(lib.schau((0, h * 0.42, 0), max(s * 2.35, h * 2.1) * 1.55, 0.55 + k * PI / 2, 0.42, os.path.join(lib.BILDER, 'buildings', f'_{name}_{st}{k}.png'), 340, 300, 68))
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 4)
    for o in O: o.hide_render = False; o.location.x += stile.index(int(o.name[0])) * (s + 1.5); o.location.y += (s + 1.5) if o.name.endswith('_b') else 0
    haus.sichern(os.path.join(lib.QUELLEN, 'buildings', name + '.blend'))

if __name__ == '__main__': A = lib.argumente(); stapel() if A[0] == 'stapel' else gebaeude(A[0])
