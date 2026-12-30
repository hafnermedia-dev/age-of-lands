"""Waffen und Ausrüstung als Bauteile: für Werkstätten, Warenstapel und Warenbilder dieselben Formen."""
import math
from haus import *
PI = math.pi

def muskete(b, L=1.0):
    """Steht im Ursprung, Lauf nach +y"""
    b.rohr([[0, 0.0, 0.03, 0.034], [0, L * 0.16, 0.015, 0.026], [0, L * 0.3, 0, 0.019], [0, L * 0.82, 0, 0.014]], 0x6e4526, HOLZ, 6); b.rohr([[0, L * 0.26, -0.018, 0.012], [0, L, -0.018, 0.01]], 0x8b9197, METALL, 6)
    if b.fein: b.kasten(0.018, 0.06, 0.03, 0.022, L * 0.29, -0.006, 0xb08d4a, METALL, 0.004); [b.kasten(0.036, 0.014, 0.044, 0, L * q, -0.008, 0xb08d4a, METALL, 0.003) for q in (0.45, 0.62, 0.8)]
def pike(b, L=1.7): b.rohr([[0, 0, 0, 0.016], [0, L, 0, 0.013]], b.ton(0x8a6a46, 0.1), HOLZ, 6); b.rohr([[0, L - 0.02, 0, 0.018], [0, L + 0.05, 0, 0.024], [0, L + 0.19, 0, 0.002]], 0xa3a9ae, METALL, 5)
def saebel(b, L=0.6):
    """Griff unten, leicht gebogene Klinge nach +y"""
    b.rohr([[0, 0, 0, 0.015], [0, 0.1, 0, 0.015]], 0x3a2618, SACK, 6); b.kasten(0.03, 0.018, 0.11, 0, 0.11, 0, 0xc9a052, METALL, 0.004); n = 5 if b.fein else 2
    if b.fein: b.rohr([[0, 0.0, 0.01, 0.006], [0, 0.04, 0.055, 0.007], [0, 0.11, 0.05, 0.006]], 0xc9a052, METALL, 5)
    b.rohr([[0, 0.12 + (L - 0.12) * i / n, 0.09 * (i / n) ** 2, 0.016 * (1 - 0.8 * (i / n) ** 3)] for i in range(n + 1)], 0xc3c8cc, METALL, 5)
def armbrust(b, L=0.62):
    """Liegt im Ursprung, Schaft entlang +z, Bogen quer am Ende"""
    b.kasten(0.05, 0.055, L, 0, 0, L / 2, b.ton(0x7b5232, 0.1), HOLZ, 0.012)
    b.rohr([[-0.3, 0.02, L * 0.72, 0.01], [-0.18, 0.02, L * 0.88, 0.018], [0, 0.02, L * 0.94, 0.022], [0.18, 0.02, L * 0.88, 0.018], [0.3, 0.02, L * 0.72, 0.01]], 0x9a7044, HOLZ, 6)
    b.rohr([[-0.3, 0.025, L * 0.72, 0.005], [0, 0.04, L * 0.42, 0.005], [0.3, 0.025, L * 0.72, 0.005]], 0xe2d6b8, SACK, 4)
    if b.fein: b.rohr([[0, 0.045, L * 0.42, 0.007], [0, 0.045, L * 1.05, 0.007]], 0xa98455, HOLZ, 4); b.rohr([[-0.04, 0, L * 0.97, 0.007], [-0.04, 0, L * 1.1, 0.007], [0.04, 0, L * 1.1, 0.007], [0.04, 0, L * 0.97, 0.007]], EISEN, METALL, 4)
def harnisch(b, helm=True, staender=0.0):
    """Brustpanzer mit Schulterstücken, Unterkante im Ursprung"""
    if staender: b.rohr([[0, 0, 0, 0.028], [0, staender + 0.45, 0, 0.022]], 0x7b5636, HOLZ, 6); b.kasten(0.34, 0.04, 0.06, 0, 0.02, 0, 0x6d4a2e, HOLZ, 0.008); b.kasten(0.06, 0.04, 0.34, 0, 0.02, 0, 0x6d4a2e, HOLZ, 0.008)
    y = staender; n = 14 if b.fein else 8; b.dreh([[0.15, 0], [0.125, 0.06], [0.155, 0.17], [0.165, 0.28], [0.11, 0.37], [0.07, 0.39]], 0, y, 0, b.ton(0x9aa1a7, 0.05), METALL, n)
    for t in (-1, 1): b.dreh([[0.002, 0.09], [0.06, 0.07], [0.085, 0.0], [0.08, -0.05]], t * 0.17, y + 0.29, 0, 0x8d949a, METALL, 9 if b.fein else 6)
    if b.fein: b.dreh([[0.157, 0.0], [0.166, 0.02], [0.15, 0.035]], 0, y, 0, 0xb08d4a, METALL, n)
    if helm: b.dreh([[0.125, 0.0], [0.13, 0.015], [0.085, 0.02], [0.083, 0.09], [0.05, 0.15], [0.002, 0.17]], 0, y + 0.43, 0, 0x8d949a, METALL, n); b.kasten(0.012, 0.05, 0.17, 0, y + 0.585, 0, 0x7f868c, METALL, 0.004)
def kanonenrohr(b, L=1.0, r=0.13):
    """Liegt entlang +z, Mündung vorn, Achse in Höhe r"""
    n = 18 if b.fein else 9; b.dreh([[0.002, -0.14], [r * 0.32, -0.12], [r * 0.38, -0.07], [r * 0.2, -0.04], [r * 1.02, -0.01], [r * 1.05, 0.05], [r * 0.95, 0.07], [r * 0.9, L * 0.4], [r * 0.95, L * 0.42], [r * 0.8, L * 0.45], [r * 0.66, L * 0.9], [r * 0.86, L * 0.96], [r * 0.8, L], [r * 0.42, L], [r * 0.4, L - 0.12], [0.002, L - 0.12]], 0, r * 1.05, 0, b.ton(0xb08a45, 0.05), METALL, n, rx=PI / 2)
    b.rohr([[-r * 1.35, r * 1.05, L * 0.42, r * 0.28], [r * 1.35, r * 1.05, L * 0.42, r * 0.28]], 0xa07c3c, METALL, 7)
def kugelhaufen(b, r=0.075, lagen=3, c=0x3c3d40):
    for j in range(lagen):
        k = lagen - j
        for x in range(k):
            for z in range(k): b.kugel(r, (x - (k - 1) / 2) * r * 2, r + j * r * 1.45, (z - (k - 1) / 2) * r * 2, c, METALL)
def uniform(b, c=0x2f4f86, staender=0.62, helm=True):
    """Rock auf einer Schneiderpuppe"""
    n = 12 if b.fein else 7; b.rohr([[0, 0, 0, 0.026], [0, staender + 0.1, 0, 0.022]], 0x7b5636, HOLZ, 6); b.dreh([[0.15, 0], [0.14, 0.03], [0.002, 0.04]], 0, 0, 0, 0x6d4a2e, HOLZ, n)
    y = staender - 0.22; b.dreh([[0.19, 0], [0.13, 0.26], [0.155, 0.4], [0.16, 0.5], [0.07, 0.58], [0.05, 0.6]], 0, y, 0, c, SACK, n)
    for t in (-1, 1): b.rohr([[t * 0.14, y + 0.52, 0, 0.055], [t * 0.21, y + 0.3, 0.02, 0.048], [t * 0.2, y + 0.12, 0.05, 0.045]], c, SACK, 7); b.rohr([[t * 0.2, y + 0.14, 0.047, 0.052], [t * 0.2, y + 0.08, 0.053, 0.052]], 0xa8322c, SACK, 7)
    b.kasten(0.05, 0.42, 0.02, 0, y + 0.3, 0.145, 0xe9dfc8, SACK, 0.006, rx=-0.05); b.dreh([[0.075, 0], [0.08, 0.03], [0.06, 0.05]], 0, y + 0.56, 0, 0xa8322c, SACK, n)
    if b.fein: [b.kugel(0.012, t * 0.045, y + 0.16 + i * 0.09, 0.158 - 0.003 * i, 0xd8b04a, METALL) for t in (-1, 1) for i in range(4)]
    if helm: b.kugel(0.075, 0, y + 0.68, 0, 0xd8c3a0, SACK, 1.15); b.dreh([[0.21, 0.02], [0.12, 0.0], [0.09, 0.02], [0.085, 0.1], [0.002, 0.11]], 0, y + 0.72, 0, 0x26221f, SACK, n)
def pferd(b, c=0x6d4226, m=0x2a1c14, sattel=False):
    """Stehendes Pferd, Kopf nach +z, Rückenhöhe 0,75"""
    F = M['fell']; n = 12 if b.fein else 7; b.dreh([[0.02, -0.42], [0.13, -0.37], [0.165, -0.2], [0.15, 0.02], [0.165, 0.22], [0.11, 0.36], [0.03, 0.41]], 0, 0.62, 0, c, F, n, rx=PI / 2)
    b.rohr([[0, 0.66, 0.28, 0.115], [0, 0.86, 0.42, 0.085], [0, 1.02, 0.5, 0.065]], c, F, 8); b.rohr([[0, 1.05, 0.46, 0.06], [0, 0.98, 0.62, 0.052], [0, 0.9, 0.74, 0.036]], c, F, 8); b.kugel(0.038, 0, 0.895, 0.75, b.ton(m, 0.1), F)
    for t in (-1, 1):
        b.rohr([[t * 0.035, 1.08, 0.46, 0.02], [t * 0.045, 1.17, 0.47, 0.004]], c, F, 5)
        for z, k in ((0.24, 0.0), (-0.3, -0.04)): b.rohr([[t * 0.09, 0.56, z, 0.065], [t * 0.09, 0.3, z + k, 0.034], [t * 0.09, 0.1, z, 0.025], [t * 0.09, 0.055, z + 0.01, 0.034], [t * 0.09, 0, z + 0.015, 0.042]], c, F, 6); b.dreh([[0.045, 0], [0.034, 0.05]], t * 0.09, 0, z + 0.015, m, F, 7)
    for i in range(6 if b.fein else 3): q = i / (5 if b.fein else 2); b.kasten(0.03, 0.13, 0.09, 0, 0.84 + q * 0.26, 0.26 + q * 0.19, m, F, 0.012, rx=-0.7)
    b.rohr([[0, 0.7, -0.38, 0.03], [0, 0.6, -0.48, 0.045], [0, 0.3, -0.5, 0.012]], m, F, 7)
    if sattel: sattelzeug(b, 0.755)
def sattelzeug(b, y=0.0):
    b.kasten(0.32, 0.03, 0.36, 0, y + 0.005, 0, 0x2f4f86, SACK, 0.014); b.dreh([[0.02, -0.17], [0.09, -0.14], [0.1, 0], [0.09, 0.13], [0.02, 0.17]], 0, y + 0.02, 0, 0x5d3418, SACK, 10 if b.fein else 6, rx=PI / 2); b.kasten(0.17, 0.1, 0.035, 0, y + 0.09, 0.15, 0x4a2912, SACK, 0.015); b.kasten(0.2, 0.09, 0.035, 0, y + 0.08, -0.16, 0x4a2912, SACK, 0.015)
