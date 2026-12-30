"""Lebensmittel, Häute, Seile, Papier und Vieh als Bauteile: für Betriebe, Warenstapel und Warenbilder dieselben Formen."""
import math
import numpy as np
import lib
from lib import M
from haus import *
PI = math.pi
FLEISCH, FETT, RAUCH, LEDER, HAUT, SEIL, BLATT, HANF = 0xa8443a, 0xe9cdb6, 0x6e3226, 0x7a4726, 0xb58d66, 0xc3a674, 0x6f8f3a, 0x8d9a58

def platte(b, P, d, c, m=0, wulst=0.0, c2=None):
    """Umriss in der xy-Ebene (gegen den Uhrzeiger), Dicke d; wulst wölbt die Vorderseite"""
    n = len(P); k = np.mean(np.array(P, float), 0); V = [(x, y, d / 2) for x, y in P] + [(k[0], k[1], d / 2 + wulst)]; b.netz(V, [(i, (i + 1) % n, n) for i in range(n)], c2 or c, m)
    b.netz([(x, y, -d / 2) for x, y in P] + [(k[0], k[1], -d / 2 - wulst * 0.4)], [((i + 1) % n, i, n) for i in range(n)], c, m); b.netz([(x, y, z) for x, y in P for z in (-d / 2, d / 2)], [(2 * i, 2 * ((i + 1) % n), 2 * ((i + 1) % n) + 1, 2 * i + 1) for i in range(n)], c, m)
def an(b, x, y, z, fn, rx=0, ry=0, rz=0, s=1): b.stapel.append(b.stapel[-1] @ lib.lage(x, y, z, rx, ry, rz, s)); fn(b); b.stapel.pop()

# ---------- hängt im Ursprung nach unten ----------
def haken(b): b.rohr([[0, 0.02, 0, 0.007], [0, -0.05, 0.012, 0.007]], EISEN, METALL, 4)
def schinken(b, L=0.3, c=RAUCH):
    haken(b) if b.fein else None; r = L * 0.34; b.dreh([[0.002, -L], [r * 0.75, -L * 0.95], [r, -L * 0.68], [r * 0.72, -L * 0.36], [r * 0.26, -L * 0.14], [r * 0.3, -0.035], [0.002, -0.02]], 0, 0, 0, b.ton(c, 0.1), SACK, 11 if b.fein else 6, unrund=0.08)
def haelfte(b, L=0.72):
    """Halbes Rind am Haken: Keule oben, Rippen und Fett innen"""
    haken(b); P = [(-0.03, -0.03), (-0.085, -0.13), (-0.105, -0.27), (-0.08, -0.4), (-0.105, -0.56), (-0.075, -0.68), (0.0, -0.72), (0.075, -0.66), (0.1, -0.5), (0.115, -0.33), (0.095, -0.17), (0.03, -0.03)]; k = L / 0.72
    an(b, 0, 0, 0, lambda q: platte(q, P, 0.075, FLEISCH, SACK, 0.045, 0xb9564a), s=k)
    for i in range(5 if b.fein else 2): y = (-0.32 - i * 0.07) * k; b.rohr([[-0.07 * k, y, 0.055 * k, 0.009], [0.0, y - 0.012, 0.083 * k, 0.01], [0.075 * k, y + 0.01, 0.055 * k, 0.008]], FETT, SACK, 4)
    b.rohr([[-0.07 * k, -0.12 * k, 0.045 * k, 0.014], [-0.03 * k, -0.24 * k, 0.07 * k, 0.018], [-0.055 * k, -0.33 * k, 0.06 * k, 0.012]], FETT, SACK, 5)
def wuerste(b, n=4, c=0x8c3a2a):
    """Wurstkette in Schlaufen"""
    for i in range(n): a = (i - (n - 1) / 2) * 0.075; b.rohr([[a - 0.024, 0, 0, 0.016], [a - 0.03, -0.09, 0.01, 0.022], [a, -0.15, 0.014, 0.022], [a + 0.03, -0.09, 0.01, 0.022], [a + 0.024, 0, 0, 0.016]], b.ton(c, 0.12), SACK, 6 if b.fein else 4)
def haut(b, c=HAUT, s=1.0):
    """Ganze Haut, oben aufgehängt; Rücken in der Mitte, vier Beinlappen"""
    H = [(0.07, 0.0), (0.1, -0.1), (0.27, -0.09), (0.3, -0.17), (0.2, -0.24), (0.19, -0.42), (0.22, -0.58), (0.33, -0.66), (0.29, -0.74), (0.13, -0.7), (0.03, -0.76)]; P = [(-x, y) for x, y in H] + [(x, y) for x, y in reversed(H)]
    an(b, 0, 0, 0, lambda q: platte(q, P, 0.012, c, SACK, 0.02, b.ton(c, 0.06)), s=s)

# ---------- steht im Ursprung ----------
def rolle(b, L=0.8, r=0.085, c=LEDER):
    """Aufgerolltes Leder entlang z mit Schnur und sichtbarer Schnecke"""
    b.rohr([[0, r, -L / 2, r], [0, r, L / 2, r]], b.ton(c, 0.12), SACK, 12 if b.fein else 7, True)
    if b.fein: [b.rohr([[math.cos(a) * r * (0.2 + 0.1 * a / PI), r + math.sin(a) * r * (0.2 + 0.1 * a / PI), t * (L / 2 + 0.003), 0.006] for a in np.linspace(0, 5 * PI, 14)], 0x4a2a16, SACK, 3, False) for t in (-1, 1)]; [b.dreh([[r * 1.03, -0.012], [r * 1.06, 0], [r * 1.03, 0.012]], 0, r, z, SEIL, SACK, 12, rx=PI / 2) for z in (-L * 0.28, L * 0.28)]
def seilrolle(b, r=0.2, lagen=4, c=SEIL, d=0.03):
    """Liegende Taurolle"""
    n = 18 if b.fein else 9; P = [[r * 0.62, 0.002]]
    for j in range(lagen): y = d * (2 * j + 1); P += [[r + d * 0.2, y - d * 0.8], [r + d, y], [r + d * 0.2, y + d * 0.8]]
    P += [[r * 0.82, lagen * d * 2 + 0.006], [r * 0.62, lagen * d * 2 - 0.006]]; b.dreh(P + [[r * 0.62, 0.002]], 0, 0, 0, b.ton(c, 0.1), SACK, n)
    if b.fein: b.rohr([[r * 0.7, lagen * d * 2, 0, d * 0.7], [r * 1.15, lagen * d * 1.9, 0.09, d * 0.7], [r * 1.3, d * 2, 0.16, d * 0.7], [r * 1.25, d, 0.24, d * 0.7]], c, SACK, 5)
def buch(b, w=0.22, h=0.05, d=0.3, c=0x6a2a2a):
    """Liegt flach, Rücken bei -x"""
    b.kasten(w * 0.94, h * 0.72, d * 0.94, 0.004, h / 2, 0, 0xf0e8d2, 0, 0); [b.kasten(w, h * 0.13, d, 0, y, 0, c, SACK, 0.003) for y in (h * 0.07, h * 0.93)]; b.kasten(h * 0.2, h, d, -w / 2, h / 2, 0, c, SACK, 0.006)
    if b.fein: [b.kasten(h * 0.24, h * 1.04, 0.012, -w / 2 - 0.002, h / 2, z, 0xd8b04a, METALL, 0) for z in (-d * 0.3, d * 0.3)]
def papier(b, w=0.4, h=0.12, d=0.32, band=True):
    b.kasten(w, h, d, 0, h / 2, 0, b.ton(0xf1ebd9, 0.03), 0, 0.004)
    if b.fein: [b.kasten(w + 0.004, 0.004, d + 0.004, b.r(-0.006, 0.006), h * q, b.r(-0.006, 0.006), 0xd9d0b8, 0, 0) for q in (0.3, 0.62)]
    if band: b.kasten(w + 0.012, h + 0.01, 0.022, 0, h / 2, 0, 0xa98455, SACK, 0); b.kasten(0.022, h + 0.01, d + 0.012, 0, h / 2, 0, 0xa98455, SACK, 0)
def dolde(b, x, y, z, r=0.035, c=0x9db557): b.dreh([[0.002, -r * 1.5], [r * 0.7, -r * 0.9], [r, -r * 0.1], [r * 0.7, r * 0.8], [0.002, r * 1.1]], x, y, z, b.ton(c, 0.14), 0, 7 if b.fein else 4)
def hopfensack(b, h=0.5, r=0.16):
    n = 13 if b.fein else 7; b.dreh([[0.002, 0], [r * 0.86, 0.01], [r, h * 0.2], [r * 1.03, h * 0.6], [r * 0.9, h * 0.92], [r * 0.96, h], [r * 0.8, h * 0.97], [0.002, h * 0.95]], 0, 0, 0, b.ton(0xb7a878, 0.08), SACK, n, unrund=0.05)
    for i in range(12 if b.fein else 4): a = i * 2.4; q = r * 0.75 * math.sqrt((i + 0.4) / 12); dolde(b, math.cos(a) * q, h + 0.02 + 0.03 * (i < 4), math.sin(a) * q, 0.036 if b.fein else 0.055)
def garbe(b, h=0.8, r=0.1, c=HANF):
    """Stehende Garbe aus Hanfstängeln mit Blattschopf"""
    n = 11 if b.fein else 4
    for i in range(n): a = i * 2.4; q = math.sqrt((i + 0.3) / n); b.rohr([[math.cos(a) * r * q * 1.25, 0, math.sin(a) * r * q * 1.25, 0.011 if b.fein else 0.024], [math.cos(a) * r * q * 0.7, h * 0.45, math.sin(a) * r * q * 0.7, 0.01 if b.fein else 0.024], [math.cos(a) * r * q * 1.5, h * b.r(0.9, 1), math.sin(a) * r * q * 1.5, 0.006]], b.ton(c, 0.14), 0, 4)
    b.dreh([[r * 0.78, h * 0.42], [r * 0.84, h * 0.45], [r * 0.78, h * 0.48]], 0, 0, 0, SEIL, SACK, 9)
    for i in range(10 if b.fein else 4): a = i * 2.1; q = r * b.r(0.5, 1.3); x, y, z = math.cos(a) * q, h * b.r(0.76, 0.98), math.sin(a) * q; w = 0.07 if b.fein else 0.11; b.netz([(x, y, z), (x + math.cos(a) * w - math.sin(a) * 0.025, y + 0.04, z + math.sin(a) * w + math.cos(a) * 0.025), (x + math.cos(a) * w * 1.8, y - 0.03, z + math.sin(a) * w * 1.8), (x + math.cos(a) * w + math.sin(a) * 0.025, y + 0.02, z + math.sin(a) * w - math.cos(a) * 0.025)], [(0, 1, 2, 3), (3, 2, 1, 0)], b.ton(0x6c8a3c, 0.16), 0)
def rind(b, c=0x8a5a38, f=0x5b3a26, liegt=False):
    """Stehendes Rind, Kopf nach +z, Rückenhöhe 0,63"""
    F = M['fell']; n = 12 if b.fein else 7; b.dreh([[0.02, -0.38], [0.15, -0.33], [0.195, -0.12], [0.2, 0.12], [0.15, 0.29], [0.04, 0.37]], 0, 0.45, 0, c, F, n, rx=PI / 2, unrund=0.04); b.rohr([[0, 0.52, 0.26, 0.12], [0, 0.6, 0.41, 0.078]], c, F, 8 if b.fein else 5)
    b.dreh([[0.05, 0], [0.088, 0.06], [0.062, 0.2], [0.05, 0.25], [0.01, 0.262]], 0, 0.67, 0.4, f, F, 9 if b.fein else 5, rx=2.0); b.kasten(0.08, 0.058, 0.05, 0, 0.565, 0.625, 0xd8b09c, 0, 0.015 if b.fein else 0)
    for t in (-1, 1):
        b.rohr([[t * 0.05, 0.71, 0.41, 0.019], [t * 0.13, 0.76, 0.42, 0.013], [t * 0.14, 0.84, 0.45, 0.004]], 0xe0d6bc, 0, 5 if b.fein else 3)
        for u in (-1, 1): b.rohr([[t * 0.1, 0.37, u * 0.23, 0.05], [t * 0.1, 0.17, u * 0.23, 0.03], [t * 0.1, 0, u * 0.23, 0.032]], c if u < 0 else f, F, 6 if b.fein else 4)
        if b.fein: b.netz([(t * 0.07, 0.69, 0.4), (t * 0.16, 0.7, 0.385), (t * 0.2, 0.665, 0.39), (t * 0.14, 0.645, 0.4)], [(0, 1, 2, 3), (3, 2, 1, 0)], f, F); b.dreh([[0.002, 0.012], [0.1, 0.006], [0.11, -0.004]], t * 0.193, 0.48, -0.04 - t * 0.07, f, F, 9, rz=-t * PI / 2, unrund=0.22)
    b.rohr([[0, 0.57, -0.35, 0.016], [0, 0.4, -0.42, 0.012], [0, 0.2, -0.41, 0.024]], f, F, 5 if b.fein else 3)
