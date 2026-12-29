"""Wirtschafts- und Stadtgebäude. Je Gebäude eine Datei mit Baustilen (0 bis 4), je Stil Nah- und Fernstufe, dazu bewegliche Teile.

Aufruf: blender -b --factory-startup -P tools/blender/generate_buildings.py -- <gebäude> [--schau]
"""
import os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, GLAS
import haus
from haus import *

PI = math.pi
BAU = {}  # name: (Größe, Stile, Funktion)
def bau(name, s, stile):
    def f(fn): BAU[name] = (s, stile, fn); return fn
    return f


def huette(b, w, d, h, x=0, z=0, dh=None, quer=False, giebel=True, fn=0, ph=0.12):
    """Haus mit Satteldach als Grundlage vieler Betriebe"""
    dh = dh or (d if quer else w) * 0.42; b.sockel(w, d, 0.2, x, z); b.koerper(w, h, d, x, 0.2, z, ph, giebel=dh if giebel else 0, quer=quer); b.sattel(w, d, dh, x, 0.2 + h, z, quer)
    if fn: 
        with b.bei(x, 0, z): b.reihe(fn, w, 0.2 + h * 0.56, 0, d)


# ---------- I Entdeckungszeit ----------
@bau('lumber', 3, (0, 1, 3))
def lumber(b, s):
    b.hof(2.9, 0x7f6b4e, M['schlicht']); huette(b, 1.35, 1.15, 0.85, -0.6, -0.65, quer=True); b.tuer(-0.6, 0.2, -0.07, w=0.36, h=0.68); b.fenster(-0.02 + 0.1, 0.7, -0.65, PI / 2, 0.22, 0.26); b.vordach(1.15, 0.8, 0.95, 0.75, -1.25)
    b.staemme(0.7, 0.72, 0.1, 1.25, 3); b.bretter(0.72, -0.85, 0, 5, 0.9); b.teil(0.85); b.dreh([[0.19, 0], [0.17, 0.3], [0.002, 0.302]], -0.7, 0.05, 0.75, 0x86684a, M['borke_eiche'], 12); b.stange(-0.7, 0.33, 0.75, -0.42, 0.72, 0.8, 0.018); b.kasten(0.16, 0.1, 0.03, -0.69, 0.37, 0.75, EISEN, METALL, 0.006, rz=0.9)
    for t in (-1, 1): b.stange(-1.15 + t * 0.14, 0.05, 1.1, -1.15 - t * 0.14, 0.6, 1.1, 0.03); b.stange(-0.55 + t * 0.14, 0.05, 1.1, -0.55 - t * 0.14, 0.6, 1.1, 0.03)
    b.rohr([[-1.35, 0.5, 1.1, 0.075], [-0.35, 0.5, 1.1, 0.07]], 0x7d6248, M['borke_eiche'], 8)
    if s == 3: b.schlot(1.15, -0.2, 2.4, 0.15)

@bau('hunter', 3, (0, 1, 3))
def hunter(b, s):
    b.hof(2.9, 0x7f6b4e, M['schlicht']); huette(b, 1.5, 1.2, 0.85, -0.35, -0.6); b.tuer(-0.35, 0.2, 0.0, w=0.36, h=0.68); b.schornstein(-0.8, 1.2, -0.9, 0.55, 0.1); b.teil(0.85, 0.3)
    for x in (0.65, 1.25): b.stange(x, 0, 0.55, x, 1.0, 0.55, 0.035)
    b.stange(0.55, 0.98, 0.55, 1.35, 0.98, 0.55, 0.03)
    for i in range(3): q = 0.72 + i * 0.23; b.netz([(q - 0.1, 0.35, 0.57), (q + 0.1, 0.33, 0.55), (q + 0.12, 0.92, 0.55), (q - 0.12, 0.93, 0.56)], [(0, 1, 2, 3), (3, 2, 1, 0)], b.ton(0x8c5f3c, 0.15), M['fell'])
    with b.bei(-0.35, 1.02, 0.03): 
        b.teil(0.9, 0.4); b.kugel(0.06, 0, 0, 0.05, 0xe0d5bd, 0)
        for t in (-1, 1): b.rohr([[t * 0.03, 0.03, 0.05, 0.018], [t * 0.16, 0.16, 0.08, 0.014], [t * 0.2, 0.34, 0.05, 0.006]], 0xd6c8a6, 0, 5); b.rohr([[t * 0.14, 0.14, 0.08, 0.012], [t * 0.26, 0.2, 0.1, 0.005]], 0xd6c8a6, 0, 4)
    b.fass(0.75, -0.45); b.fass(1.05, -0.6, 0.3); b.kiste(1.0, -1.05, 0.34, ry=0.3); b.zaun([(-1.3, 1.25), (0.1, 1.25)])

@bau('prospect', 3, (0, 1, 3))
def prospect(b, s):
    b.hof(2.9, 0x7c6d58, M['schlicht'])
    for x, z, r in ((-0.75, -0.75, 0.75), (0.1, -1.0, 0.6), (-1.05, -0.1, 0.45)): b.teil(0); b.fels(r, x, r * 0.3, z, b.ton(0xa79c8c, 0.08), sy=1.0, stufe=3)
    with b.bei(-0.35, 0.05, -0.2, 0.3):
        for i in range(2):
            b.teil(0.3 + i * 0.1); z = -i * 0.35
            for t in (-1, 1): b.kasten(0.13, 0.95, 0.13, t * 0.36, 0.47, z, b.ton(BALKEN, 0.1), HOLZ, 0.02)
            b.kasten(0.98, 0.14, 0.15, 0, 1.0, z, b.ton(BALKEN, 0.1), HOLZ, 0.02)
        b.teil(0.4); b.kasten(0.64, 0.92, 0.05, 0, 0.46, -0.3, 0x0c0a09, 0, 0)
    b.gleis(-0.2, 1.3, 0.75); b.wagen(0.6, 0.75, 0, 0xc99a3c); b.haufen(1.05, -0.35, 0.36, 0.25, 0x9a8a70); b.teil(0.9)
    for i in range(6): b.kugel(0.035, 0.95 + b.r(-0.2, 0.2), 0.26, -0.3 + b.r(-0.2, 0.2), 0xe6b63c, METALL)
    b.fass(0.35, -0.35, 0.3); b.stange(0.05, 0.05, 0.25, 0.2, 0.75, 0.05, 0.018)
    if s: b.vordach(1.1, 0.9, 1.0, 0.75, -1.3)

@bau('well', 2, (0, 1, 3))
def well(b, s):
    b.hof(1.9, 0x8f8676, BRUCH if s else M['schlicht']); n = 12
    for j in range(3):
        for i in range(n): b.teil(0.1 + 0.1 * j, 0.7 if j == 2 and i % 3 == 0 else 0); a = (i + 0.5 * (j % 2)) / n * 2 * PI; b.kasten(0.29, 0.19, 0.2, math.sin(a) * 0.5, 0.14 + j * 0.19, math.cos(a) * 0.5, b.ton(0xa39a8a, 0.12), BRUCH if s < 3 else QUADER, 0.025, ry=a)
    b.teil(0.1); b.dreh([[0.42, 0.0], [0.002, 0.01]], 0, 0.3, 0, 0x20343a, GLAS, 16)
    for t in (-1, 1): b.teil(0.5); b.kasten(0.1, 1.35, 0.1, t * 0.6, 0.72, 0, BALKEN, HOLZ, 0.015)
    b.sattel(1.35, 0.85, 0.4, 0, 1.36, 0, True, 0.08); b.teil(0.9, 0.3); b.dreh([[0.08, 0], [0.1, 0.17], [0.085, 0.17], [0.07, 0.02]], 0.25, 0.62, 0.52, 0x8a6238, HOLZ, 10)
    def welle(q): q.rohr([[-0.62, 0, 0, 0.05], [0.62, 0, 0, 0.05]], 0x7a5c3e, HOLZ, 8); q.rohr([[0.66, 0, 0, 0.02], [0.74, 0, 0, 0.02], [0.74, 0.2, 0, 0.02], [0.86, 0.2, 0, 0.02]], EISEN, METALL, 5); q.rohr([[0, -0.05, 0.05, 0.012], [0, -0.55, 0.05, 0.012]], 0xb79c6c, SACK, 4)
    return [('pendel', 'x', (0, 1.05, 0), 1.2, welle)]

@bau('campfire', 2, (0,))
def campfire(b, s):
    b.hof(1.6, 0x6d5c45, M['schlicht'])
    for i in range(11): a = i / 11 * 2 * PI; b.teil(0.2); b.fels(0.1, math.sin(a) * 0.36, 0.08, math.cos(a) * 0.36, b.ton(0x8f877b, 0.15), stufe=2, schnitte=4)
    for i in range(6): a = i / 6 * 2 * PI; b.teil(0.6); b.rohr([[math.sin(a) * 0.28, 0.06, math.cos(a) * 0.28, 0.045], [0, 0.42, 0, 0.03]], b.ton(0x3c2c20, 0.2), M['borke_eiche'], 6)
    b.haufen(0, 0, 0.27, 0.08, 0x14110f)
    for x, z, r in ((0, 0.78, 0), (-0.72, -0.2, 1.3), (0.7, -0.25, -1.2)): b.teil(0.8, 0.4); b.bei(x, 0, z, r).__enter__(); b.rohr([[-0.36, 0.14, 0, 0.1], [0.36, 0.14, 0, 0.095]], 0x7d6248, M['borke_eiche'], 9); b.stapel.pop()
    for t in (-1, 1): b.teil(0.7, 0.4); b.stange(t * 0.48, 0, 0, t * 0.46, 0.75, 0, 0.025)
    b.stange(-0.5, 0.74, 0, 0.5, 0.74, 0, 0.018, EISEN, METALL); b.dreh([[0.02, -0.02], [0.12, 0.0], [0.15, 0.1], [0.12, 0.2], [0.13, 0.22]], 0, 0.48, 0, 0x2b2b2d, METALL, 12); b.rauch.append([0, 0.6, 0])

@bau('depot', 3, (0, 1, 3))
def depot(b, s):
    b.hof(2.9, 0x85755b, BRUCH if s else M['schlicht']); huette(b, 2.0, 1.45, 0.95, -0.2, -0.55, 0.62, True); b.tor(-0.2, 0.2, 0.19, 0, 0.75, 0.8, offen=True); b.fenster(-0.95, 0.75, 0.18, 0, 0.2, 0.24); b.vordach(1.4, 0.65, 0.9, 1.1 - 0.3, -0.55, PI / 2)
    b.saecke(-1.25, 0.65, 5); b.kiste(0.75, 0.95, 0.38, ry=0.2); b.kiste(1.15, 0.9, 0.32, ry=-0.1); b.kiste(0.92, 0.93, 0.28, 0.37, 0.5); b.fass(0.35, 1.0); b.fass(0.32, 0.65, 0.3); b.bretter(1.05, -0.55, PI / 2, 3, 0.9)

def furchen(b, x0, x1, z0, z1, n, korn=0xcfa850):
    """Acker mit Furchen; die Halme setzt das Netz als schmale Büschel"""
    b.teil(0.05); b.kasten(x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, 0x6b4c33, M['schlicht'], 0.02)
    for i in range(n):
        z = z0 + (z1 - z0) * (i + 0.5) / n; b.teil(0.4); b.rohr([[x0 + 0.05, 0.09, z, 0.07], [x1 - 0.05, 0.09, z, 0.07]], b.ton(0x75543a, 0.1), M['schlicht'], 6)
        for k in range(int((x1 - x0) / (0.1 if b.fein else 0.35))):
            x = x0 + 0.1 + (x1 - x0 - 0.2) * (k + b.r()) / int((x1 - x0) / (0.1 if b.fein else 0.35)); h = b.r(0.32, 0.46); w = 0.05 if b.fein else 0.16; a = b.r(0, PI); dx, dz = math.cos(a) * w, math.sin(a) * w; l = b.r(-0.06, 0.06); b.teil(0.75 + 0.2 * b.r(), 0.4); c = b.ton(korn, 0.15)
            b.netz([(x - dx, 0.1, z - dz), (x + dx, 0.1, z + dz), (x + dx * 1.5 + l, h, z + dz * 1.5), (x - dx * 1.5 + l, h, z - dz * 1.5)], [(0, 1, 2, 3), (3, 2, 1, 0)], c, STROH)

@bau('farm', 4, (0, 1, 3))
def farm(b, s):
    b.hof(3.9, 0x7d6a4c, M['schlicht']); huette(b, 1.6, 1.15, 0.9, -0.95, -1.15, quer=True); b.tuer(-0.95, 0.2, -0.57, w=0.36, h=0.7); b.fenster(-1.45, 0.72, -0.57, 0, 0.22, 0.26, True); b.schornstein(-1.45, 1.15, -1.3, 0.6, 0.1)
    b.sockel(1.25, 1.3, 0.12, 0.95, -1.1); b.koerper(1.25, 1.05, 1.3, 0.95, 0.15, -1.1, giebel=0.6, wand=0x8a5a3e if s else None, wm=BRETT, ecken=False); b.sattel(1.25, 1.3, 0.6, 0.95, 1.2, -1.1); b.tor(0.95, 0.12, -0.44, 0, 0.7, 0.85, offen=True)
    furchen(b, -1.75, 1.75, 0.15, 1.75, 6 if b.fein else 4); b.zaun([(-1.85, 0.0), (-1.85, 1.85), (1.85, 1.85), (1.85, 0.0)]); b.teil(0.85, 0.3)
    for i in range(3): b.dreh([[0.2, 0], [0.24, 0.1], [0.2, 0.26], [0.05, 0.42]], 0.0 + i * 0.12, 0.04, -0.35 - (i % 2) * 0.3, b.ton(0xc9a552, 0.08), STROH, 10, unrund=0.1)
    if s == 3: b.kessel(0.3, 1.9, 1.68, -1.55, kegel=0.8, c=0x9aa0a2)

@bau('quarry', 4, (0, 2, 3))
def quarry(b, s):
    b.hof(3.9, 0xa3998a, M['fels'])
    for i in range(3):
        for k in range(5 - i): b.teil(0); w = b.r(0.65, 0.85); h = 0.5 + i * 0.45; b.kasten(w, h, 0.7, -1.45 + k * 0.72 + i * 0.1, h / 2, -0.85 - i * 0.42, b.ton(0xb9afa0, 0.08), M['fels'], 0.05, ry=b.r(-0.08, 0.08), krumm=0.03)
    for i in range(9): b.teil(0.6, 0.3); b.kasten(0.34, 0.22, 0.24, -1.5 + (i % 3) * 0.4, 0.16 + (i // 3) * 0.23, 1.2 + b.r(-0.03, 0.03), b.ton(0xc4baa8, 0.07), QUADER, 0.02, ry=b.r(-0.06, 0.06))
    with b.bei(0.75, 0, 0.15):
        for t in (-1, 1): b.teil(0.4); b.stange(t * 0.5, 0, 0.45, 0, 1.75, 0, 0.055)
        b.stange(0, 0, -0.75, 0, 1.75, 0, 0.055); b.stange(-0.3, 0.7, 0.27, 0.3, 0.7, 0.27, 0.035); b.teil(0.7, 0.6); b.stange(0, 1.75, 0, 0, 0.55, 0, 0.012, 0xb79c6c, SACK); b.kasten(0.36, 0.24, 0.26, 0, 0.42, 0, 0xc4baa8, QUADER, 0.02)
    if s >= 2: b.teil(0.5); [b.stange(x, 0, z, x, 0.95, z, 0.04) for x in (0.95, 1.75) for z in (-0.95, -0.25)]; b.sattel(1.05, 0.95, 0.35, 1.35, 0.95, -0.6)
    if s >= 3: b.kessel(0.24, 0.6, 1.35, -0.6); b.schlot(1.72, -1.35, 2.2, 0.13); b.gleis(-1.6, 1.8, 1.4)
    b.haufen(1.4, 1.35, 0.4, 0.26, 0xa89e8e); b.wagen(0.3, 1.4, 0.1, 0xb3a999); b.teil(0.85, 0.3); b.stange(-0.3, 0.05, 0.5, -0.15, 0.8, 0.3, 0.02)
    def winde(q): q.rohr([[-0.32, 0, 0, 0.07], [0.32, 0, 0, 0.07]], 0x7a5c3e, HOLZ, 9); [q.rohr([[t * 0.36, -0.28, 0, 0.02], [t * 0.36, 0.28, 0, 0.02]], 0x6d4f33, HOLZ, 5) for t in (-1, 1)]; [q.rohr([[t * 0.36, 0, -0.28, 0.02], [t * 0.36, 0, 0.28, 0.02]], 0x6d4f33, HOLZ, 5) for t in (-1, 1)]
    return [('dreh', 'x', (0.75, 0.7, 0.33), 1.2, winde)]

# ---------- II Handelszeit ----------
@bau('sawmill', 4, (1, 3))
def sawmill(b, s):
    b.hof(3.9, 0x83704f, BRUCH); huette(b, 1.7, 2.3, 1.15, -0.95, -0.5, 0.75); b.tuer(-0.95, 0.2, 0.65); b.fenster(-0.1, 0.85, 0.1, PI / 2); b.fenster(-0.1, 0.85, -0.9, PI / 2); b.vordach(2.3, 1.35, -0.1, 1.05, -0.5, PI / 2)
    b.teil(0.4); b.kasten(1.0, 0.1, 2.1, 0.75, 0.5, -0.5, 0x8a6b4b, HOLZ, 0.01)
    for z in (-1.4, 0.4): 
        for x in (0.35, 1.15): b.kasten(0.09, 0.5, 0.09, x, 0.25, z, BALKEN, HOLZ, 0.01)
    b.teil(0.8, 0.4); b.rohr([[0.75, 0.66, -1.35, 0.11], [0.75, 0.66, 0.1, 0.105]], 0x7d6248, M['borke_eiche'], 9); b.staemme(1.05, 1.45, 0, 1.3, 3); b.bretter(-0.65, 1.5, 0, 6, 1.3); b.haufen(0.0, 1.0, 0.3, 0.16, 0xd9b77c, M['schlicht'])
    if s == 3: b.schlot(-1.6, -1.55, 3.6, 0.2)
    else: b.schornstein(-1.4, 1.6, -1.2, 0.7)
    def blatt(q): q.dreh([[0.33, -0.012], [0.33, 0.012], [0.05, 0.014], [0.05, -0.014], [0.33, -0.012]], 0, 0, 0, 0xa8acb0, METALL, 28, rz=PI / 2); [q.kasten(0.02, 0.05, 0.05, 0, math.cos(i / 16 * 2 * PI) * 0.335, math.sin(i / 16 * 2 * PI) * 0.335, 0xb8bcc0, METALL, 0, rx=i / 16 * 2 * PI) for i in range(16)]
    return [('dreh', 'x', (0.75, 0.6, 0.25), 9, blatt)]

@bau('carpenter', 3, (1, 3))
def carpenter(b, s):
    b.hof(2.9, 0x83704f, BRUCH); huette(b, 1.75, 1.5, 1.15, -0.35, -0.5, 0.72, fn=0); b.tor(-0.35, 0.2, 0.26, 0, 0.8, 0.9, offen=True); b.fenster(-0.35, 1.55, 0.26, 0, 0.24, 0.26); b.fenster(0.53, 0.85, -0.5, PI / 2); b.fenster(-1.23, 0.85, -0.5, -PI / 2); b.schornstein(-0.85, 1.6, -0.9, 0.6)
    b.teil(0.85, 0.4); b.kasten(0.85, 0.06, 0.4, 0.85, 0.46, 0.85, 0xb98d58, HOLZ, 0.01)
    for t in (-1, 1): 
        for u in (-1, 1): b.kasten(0.06, 0.44, 0.06, 0.85 + t * 0.36, 0.22, 0.85 + u * 0.14, 0x9b7448, HOLZ, 0.008)
    with b.bei(-1.0, 0.05, 0.9, 0.5): b.kasten(0.3, 0.04, 0.3, 0, 0.3, 0, 0xa67c4b, HOLZ, 0.01); b.kasten(0.3, 0.36, 0.035, 0, 0.5, -0.14, 0xa67c4b, HOLZ, 0.01); [b.kasten(0.035, 0.3, 0.035, t * 0.13, 0.15, u * 0.13, 0x8f683d, HOLZ, 0.005) for t in (-1, 1) for u in (-1, 1)]
    b.bretter(1.05, -0.55, PI / 2, 5, 1.2); b.banner(0.35, 1.25, 0.28, 0, 0.2, 0.45)

def fluegel(q, L=1.35, c=0xe6dcc2):
    for i in range(4):
        with q.bei(0, 0, 0, 0, 0, i * PI / 2):
            q.kasten(0.07, L, 0.06, 0, L / 2, 0, 0x5b412b, HOLZ, 0.012)
            for k in range(8): q.kasten(0.36, 0.018, 0.016, 0.17, 0.35 + k * (L - 0.4) / 7, 0.01, 0x7d5d3c, HOLZ, 0)
            q.flaeche((0.03, 0.34, 0.03), (0.34, 0.34, 0.03), (0.34, L - 0.03, 0.03), (0.03, L - 0.03, 0.03), c, SACK, 3, 6, 0.04); q.netz([(0.03, 0.34, 0.0), (0.34, 0.34, 0.0), (0.34, L - 0.03, 0.0), (0.03, L - 0.03, 0.0)], [(3, 2, 1, 0)], c, SACK)
    q.kugel(0.11, 0, 0, 0.05, 0x4c3826, HOLZ)

@bau('windmill', 3, (1, 3))
def windmill(b, s):
    b.hof(2.9, 0x8b7a5e, BRUCH); c = b.s['wand']; m = b.s['wm']; P = [[1.0, 0], [0.96, 0.5], [0.84, 1.4], [0.72, 2.3], [0.66, 2.8]]
    for i in range(4): b.teil(0.1 + 0.13 * i, 0, 2 if i else 0); b.dreh([P[i], P[i + 1]], 0, 0.1, 0, c if i else b.s['sc'], m if i else BRUCH, 24)
    b.teil(0.55, 0, 3); b.dreh([[1.3, 0], [1.3, 0.06], [0.8, 0.06]], 0, 1.05, 0, 0x8a6a46, BRETT, 24)
    for i in range(14 if b.fein else 7): a = i / (14 if b.fein else 7) * 2 * PI; b.teil(0.6, 0.5); b.kasten(0.045, 0.34, 0.045, math.sin(a) * 1.25, 1.27, math.cos(a) * 1.25, BALKEN, HOLZ, 0.008, ry=a); b.stange(math.sin(a) * 0.95, 0.7, math.cos(a) * 0.95, math.sin(a) * 1.25, 1.06, math.cos(a) * 1.25, 0.025)
    b.rohr([[math.sin(a) * 1.25, 1.42, math.cos(a) * 1.25, 0.02] for a in np.linspace(0, 2 * PI, 25)], BALKEN, HOLZ, 5, False)
    b.teil(0.72, 0.5, 1); b.dreh([[0.78, 0], [0.76, 0.12], [0.62, 0.45], [0.35, 0.75], [0.02, 0.88]], 0, 2.88, 0, b.s['dach'], TON if s == 1 else METALL, 20); b.teil(0.75); b.stange(0, 3.1, 0.3, 0, 3.1, 0.98, 0.07)
    b.tuer(0, 0.1, 0.97, w=0.42, h=0.78); 
    for a, y in ((0, 1.75), (PI, 1.75), (PI / 2, 2.35)): r = np.interp(y, [q[1] for q in P], [q[0] for q in P]); b.fenster(math.sin(a) * (r + 0.0), y + 0.1, math.cos(a) * (r + 0.0), a, 0.2, 0.3)
    b.saecke(0.72, 1.05, 4); b.saecke(-1.2, 1.05, 3); b.teil(0.9, 0.3); b.dreh([[0.27, -0.05], [0.27, 0.05], [0.05, 0.05]], -1.1, 0.12, -1.05, 0xb3aa9a, QUADER, 16)
    return [('dreh', 'z', (0, 3.1, 1.02), 1.0, fluegel)]

@bau('bakery', 3, (1, 3))
def bakery(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); huette(b, 1.9, 1.5, 1.2, -0.3, -0.45, 0.62, True); b.tuer(-0.7, 0.2, 0.3); b.fenster(0.05, 0.82, 0.3, 0, 0.42, 0.4); b.fenster(-1.25, 0.85, -0.45, -PI / 2); b.fenster(0.65, 0.85, -0.7, PI / 2)
    b.teil(0.75, 0.3); [b.netz([(-0.25 + i * 0.12, 1.12, 0.72), (-0.13 + i * 0.12, 1.12, 0.72), (-0.13 + i * 0.12, 1.32, 0.33), (-0.25 + i * 0.12, 1.32, 0.33)], [(0, 1, 2, 3), (3, 2, 1, 0)], [0xb5493a, 0xe9dfc8][i % 2], SACK) for i in range(5)]
    b.teil(0.4); b.dreh([[0.5, 0], [0.5, 0.35], [0.42, 0.62], [0.22, 0.82], [0.02, 0.88]], 1.0, 0.05, -0.5, 0xb77a58, ZIEGEL, 16); b.schornstein(1.0, 0.75, -0.75, 0.9, 0.13); b.kasten(0.3, 0.26, 0.1, 1.0, 0.45, 0.0, 0x120d0a, 0, 0.02); b.teil(0.9, 0.3); b.kasten(0.8, 0.06, 0.36, 0.85, 0.5, 0.85, 0xa67c4b, HOLZ, 0.01); [b.kasten(0.05, 0.48, 0.05, 0.85 + t * 0.34, 0.25, 0.85, BALKEN, HOLZ, 0.006) for t in (-1, 1)]
    for i in range(7): b.kugel(0.075, 0.58 + (i % 4) * 0.18, 0.57, 0.77 + (i // 4) * 0.16, b.ton(0xc98a48, 0.12), 0, 0.6)
    b.saecke(-1.2, 0.75, 3); b.schornstein(-0.9, 1.65, -0.6, 0.5, 0.12)

def schaf(b, x, z, ry):
    with b.bei(x, 0.08, z, ry):
        b.teil(0.9, 0.35); w = b.ton(0xe9e2d2, 0.05)
        with b.bei(0, 0.3, 0, 0, 0, 0): b.dreh([[0.02, -0.24], [0.13, -0.19], [0.16, 0], [0.13, 0.17], [0.02, 0.22]], 0, 0, 0, w, M['wolle'], 10, rx=PI / 2, unrund=0.12)
        b.dreh([[0.02, 0], [0.065, 0.05], [0.05, 0.16], [0.02, 0.19]], 0, 0.38, 0.17, 0x3a332d, 0, 8, rx=1.5)
        for t in (-1, 1):
            for u in (-1, 1): b.rohr([[t * 0.07, 0.22, u * 0.12, 0.022], [t * 0.07, 0, u * 0.12, 0.016]], 0x3a332d, 0, 5)

@bau('sheep', 4, (1, 3))
def sheep(b, s):
    b.hof(3.9, 0x71803f, M['schlicht']); b.zaun([(-1.85, 1.85), (1.85, 1.85), (1.85, -1.85), (-1.85, -1.85), (-1.85, 1.85)]); huette(b, 1.5, 1.1, 0.75, -0.95, -1.15, 0.5, True); b.tor(-0.95, 0.2, -0.6, 0, 0.6, 0.62, offen=True)
    for x, z, r in ((0.7, 0.9, 0.4), (-0.6, 0.6, 2.0), (1.2, -0.3, -1.1), (0.2, -0.1, 3.0), (-1.2, 1.2, 0.8), (0.5, 1.4, -2.2)): schaf(b, x, z, r)
    b.teil(0.85, 0.4); b.kasten(0.8, 0.12, 0.22, 1.0, 0.2, -1.45, 0x8a6b4b, HOLZ, 0.01); b.dreh([[0.24, 0], [0.26, 0.12], [0.2, 0.28], [0.04, 0.4]], 0.35, 0.05, -1.5, 0xc9a552, STROH, 10, unrund=0.1)
    for i in range(24 if b.fein else 0): x, z = b.r(-1.7, 1.7), b.r(-0.4, 1.7); b.teil(0.5); b.netz([(x - 0.05, 0.05, z), (x + 0.05, 0.05, z), (x + b.r(-0.04, 0.04), 0.2, z)], [(0, 1, 2), (2, 1, 0)], b.ton(0x5f7a30, 0.2), 0)

@bau('spinner', 3, (1, 3))
def spinner(b, s):
    b.hof(2.9, 0x8b7d66, BRUCH); huette(b, 1.55, 2.0, 1.2, -0.45, -0.25, 0.72); b.tuer(-0.45, 0.2, 0.75); b.fenster(-0.45, 1.6, 0.75, 0, 0.24, 0.28); [b.fenster(0.33, 0.9, z, PI / 2, 0.24, 0.36, True) for z in (-0.8, 0.2)]; [b.fenster(-1.23, 0.9, z, -PI / 2, 0.24, 0.36) for z in (-0.8, 0.2)]; b.schornstein(-0.8, 1.6, -0.7, 0.6); b.vordach(1.3, 0.85, 0.33, 1.0, 0.35, PI / 2)
    b.teil(0.8, 0.4); b.stange(0.85, 0.05, 0.25, 0.85, 0.62, 0.35, 0.03); b.stange(0.85, 0.05, 0.6, 0.85, 0.62, 0.45, 0.03); [b.kugel(0.1, 0.65 + i * 0.16, 0.14, 0.95 + (i % 2) * 0.12, b.ton([0xe8e0cf, 0xc77f5a, 0x7d93a6][i % 3], 0.05), M['wolle']) for i in range(4)]; b.saecke(0.75, -1.05, 4)
    return [('dreh', 'x', (0.95, 0.62, 0.4), 4, lambda q: [q.stapel.append(q.stapel[-1] @ lib.lage(0, 0, 0, 0, PI / 2, 0)), q.rad(0.3, 0, 0, 0, sp=8, dick=0.035), q.stapel.pop()])]

@bau('weaver', 3, (1, 3))
def weaver(b, s):
    b.hof(2.9, 0x8b7d66, BRUCH); huette(b, 2.1, 1.35, 1.25, -0.2, -0.6, 0.6, True); b.tuer(-0.85, 0.2, 0.08); [b.fenster(x, 0.9, 0.08, 0, 0.3, 0.42, True) for x in (-0.15, 0.5)]; b.fenster(0.86, 0.9, -0.6, PI / 2); b.schornstein(-0.8, 1.6, -0.85, 0.55)
    for k, c in enumerate((0xb5493a, 0xe6dcc6, 0x44698a)):
        x = -0.9 + k * 0.85; b.teil(0.8, 0.4); b.stange(x - 0.36, 0, 0.95, x - 0.36, 0.95, 0.95, 0.03); b.stange(x + 0.36, 0, 0.95, x + 0.36, 0.95, 0.95, 0.03); b.stange(x - 0.4, 0.93, 0.95, x + 0.4, 0.93, 0.95, 0.025); n = 5 if b.fein else 1
        for i in range(n): u, v = -0.3 + 0.6 * i / n, -0.3 + 0.6 * (i + 1) / n; f = lambda q: 0.98 + 0.03 * math.sin(q * 14); b.netz([(x + u, 0.2, f(u)), (x + v, 0.2, f(v)), (x + v, 0.93, 0.98), (x + u, 0.93, 0.98)], [(0, 1, 2, 3), (3, 2, 1, 0)], c, SACK)
    b.kiste(1.15, 0.2, 0.34); b.kiste(1.15, -0.3, 0.3, ry=0.3)

@bau('tailor', 3, (1, 3))
def tailor(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); b.sockel(1.6, 1.6, 0.2, -0.3, -0.45); b.koerper(1.6, 1.9, 1.6, -0.3, 0.2, -0.45, giebel=0.75); b.sattel(1.6, 1.6, 0.75, -0.3, 2.1, -0.45); b.tuer(-0.7, 0.2, 0.35); b.fenster(0.1, 0.8, 0.35, 0, 0.5, 0.5); [b.fenster(x, 1.6, 0.35, 0, 0.24, 0.36, True) for x in (-0.7, 0.1)]; [b.fenster(0.5, y, -0.45, PI / 2) for y in (0.8, 1.6)]; b.schornstein(-0.75, 2.4, -0.8, 0.6)
    for i, c in enumerate((0x7b2f3a, 0x2f4a6a)): 
        x = 0.8 + i * 0.4; b.teil(0.85, 0.3); b.stange(x, 0.05, 0.9, x, 0.45, 0.9, 0.022); b.dreh([[0.17, 0], [0.12, 0.2], [0.075, 0.34], [0.115, 0.5], [0.12, 0.6], [0.045, 0.68], [0.04, 0.73]], x, 0.32, 0.9, c, SACK, 12)
    b.teil(0.85, 0.4); b.stange(0.5, 1.45, 0.4, 0.95, 1.45, 0.4, 0.02, EISEN, METALL); [b.dreh([[0.05, -0.008], [0.075, 0.0], [0.05, 0.008]], 0.72 + t * 0.07, 1.16, 0.4, 0xc9a24c, METALL, 12, rx=PI / 2) for t in (-1, 1)]; [b.stange(0.72 + t * 0.05, 1.2, 0.4, 0.72 - t * 0.09, 1.42, 0.4, 0.014, 0xc9a24c, METALL) for t in (-1, 1)]

@bau('brewery', 3, (1, 3))
def brewery(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); huette(b, 1.65, 1.7, 1.25, -0.5, -0.45, 0.72); b.tor(-0.5, 0.2, 0.41, 0, 0.7, 0.85); b.fenster(-0.5, 1.7, 0.41, 0, 0.24, 0.26); b.fenster(-1.33, 0.9, -0.5, -PI / 2); b.teil(0.4); b.kasten(0.95, 0.5, 0.95, 0.9, 0.3, -0.6, 0x9a5a44, ZIEGEL, 0.02)
    b.teil(0.65, 0.5); b.dreh([[0.36, 0], [0.4, 0.12], [0.4, 0.38], [0.3, 0.55], [0.12, 0.66], [0.09, 1.0], [0.11, 1.02]], 0.9, 0.55, -0.6, 0xb8703f, METALL, 20); b.rohrleitung([(0.9, 1.5, -0.6), (0.9, 1.75, -0.6), (0.2, 1.75, -0.6)], 0.045, 0xb8703f); b.rauch.append([0.9, 1.75, -0.6])
    for i in range(5): b.fass(0.45 + (i % 3) * 0.33, 0.75 + (i // 3) * 0.33, 0.4, 0.15)
    b.saecke(-1.2, 0.85, 3); b.schornstein(-0.95, 1.7, -0.9, 0.65)

@bau('chapel', 3, (1, 3))
def chapel(b, s):
    b.hof(2.9, 0x989080, QUADER); b.sockel(1.35, 1.9, 0.22, 0, -0.35); b.koerper(1.35, 1.35, 1.9, 0, 0.2, -0.35, giebel=0.9, wand=0xe6dfcd, wm=PUTZ if s < 3 else QUADER); b.sattel(1.35, 1.9, 0.9, 0, 1.55, -0.35); b.turm(0.66, 2.35, 0, 0.72, dach=1.15, wand=0xe6dfcd, uhr=s > 2); b.tuer(0, 0.2, 1.06, w=0.36, h=0.7)
    for z in (-0.95, -0.35, 0.2): b.fenster(0.675, 1.0, z, PI / 2, 0.2, 0.55, bogen=True); b.fenster(-0.675, 1.0, z, -PI / 2, 0.2, 0.55, bogen=True)
    for x, z in ((-1.1, 0.5), (-1.1, -0.1), (1.1, 0.4), (1.1, -0.4)): b.teil(0.85, 0.4); b.kasten(0.22, 0.34, 0.07, x, 0.2, z, b.ton(0xa9a294, 0.1), QUADER, 0.03, rz=b.r(-0.06, 0.06))
    b.zaun([(-1.38, 1.38), (-0.45, 1.38)], 0.34); b.zaun([(0.45, 1.38), (1.38, 1.38)], 0.34)
    return [('pendel', 'x', (0, 2.0, 0.72), 1.0, lambda q: q.dreh([[0.14, -0.2], [0.09, -0.08], [0.05, 0], [0.01, 0.02]], 0, 0, 0, 0xb08a3c, METALL, 12))]

@bau('school', 3, (1, 3))
def school(b, s):
    b.hof(2.9, 0x978d7b, BRUCH); b.sockel(2.3, 1.45, 0.25, 0, -0.45); b.koerper(2.3, 1.3, 1.45, 0, 0.25, -0.45); b.walm(2.3, 1.45, 0.7, 0, 1.55, -0.45); b.tuer(0, 0.25, 0.28, w=0.44); [b.fenster(x, 0.95, 0.28, 0, 0.3, 0.52) for x in (-0.85, -0.45, 0.45, 0.85)]; [b.fenster(x, 0.95, -1.18, PI, 0.3, 0.52) for x in (-0.8, 0, 0.8)]; [b.fenster(t * 1.15, 0.95, -0.45, t * PI / 2, 0.3, 0.52) for t in (-1, 1)]
    b.teil(0.8, 0.6, 3); b.kasten(0.44, 0.5, 0.44, 0, 2.35, -0.45, 0xe8e0cc, BRETT, 0.02); b.walm(0.44, 0.44, 0.4, 0, 2.6, -0.45, 0.07, 0.85, 0); b.teil(0.85, 0.3); b.kasten(0.75, 0.05, 0.22, -0.9, 0.3, 0.85, 0x9b7448, HOLZ, 0.01); b.kasten(0.75, 0.05, 0.22, 0.9, 0.3, 0.85, 0x9b7448, HOLZ, 0.01); [b.kasten(0.05, 0.28, 0.18, x, 0.15, 0.85, BALKEN, HOLZ, 0.006) for x in (-1.2, -0.6, 0.6, 1.2)]; b.schornstein(0.8, 1.75, -0.7, 0.55, 0.1); b.zaun([(-1.4, 1.4), (-0.4, 1.4)], 0.34); b.zaun([(0.4, 1.4), (1.4, 1.4)], 0.34)

@bau('pharmacy', 3, (1, 3))
def pharmacy(b, s):
    b.hof(2.9, 0x8f8778, BRUCH); b.sockel(1.75, 1.5, 0.2, -0.3, -0.5); b.koerper(1.75, 1.75, 1.5, -0.3, 0.2, -0.5, giebel=0.7); b.sattel(1.75, 1.5, 0.7, -0.3, 1.95, -0.5); b.tuer(-0.3, 0.2, 0.25, c=0x35604a); [b.fenster(x, 0.8, 0.25, 0, 0.34, 0.45) for x in (-0.85, 0.25)]; [b.fenster(x, 1.55, 0.25, 0, 0.24, 0.34, True) for x in (-0.8, 0.2)]; [b.fenster(0.575, y, -0.5, PI / 2) for y in (0.8, 1.55)]; b.schornstein(-0.8, 2.2, -0.8, 0.55, 0.1)
    b.teil(0.88, 0.3); b.kasten(0.42, 0.42, 0.04, 0.72, 1.45, 0.3, 0xf1ead8, BRETT, 0.01); b.kasten(0.3, 0.09, 0.05, 0.72, 1.45, 0.31, 0x2e7a4e, 0, 0.005); b.kasten(0.09, 0.3, 0.05, 0.72, 1.45, 0.31, 0x2e7a4e, 0, 0.005); b.stange(0.5, 1.7, 0.29, 0.98, 1.7, 0.29, 0.016, EISEN, METALL)
    for i in range(3): 
        z = -0.7 + i * 0.6; b.teil(0.5); b.kasten(0.6, 0.12, 0.42, 1.05, 0.1, z, 0x5b4330, M['schlicht'], 0.02)
        for k in range(12 if b.fein else 4): x, y = 1.05 + b.r(-0.25, 0.25), z + b.r(-0.16, 0.16); b.teil(0.9, 0.3); b.kugel(0.06, x, 0.2, y, b.ton([0x5f8a3a, 0x7f6aa8, 0x8aa84a][i], 0.15), 0)

@bau('tavern', 3, (1, 3))
def tavern(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); b.sockel(2.1, 1.5, 0.2, -0.15, -0.5); b.koerper(2.1, 1.75, 1.5, -0.15, 0.2, -0.5, giebel=0.7, quer=True); b.sattel(2.1, 1.5, 0.7, -0.15, 1.95, -0.5, True); b.tuer(-0.15, 0.2, 0.25, w=0.5); [b.fenster(x, 0.8, 0.25, 0, 0.32, 0.4) for x in (-0.85, 0.55)]; [b.fenster(x, 1.55, 0.25, 0, 0.24, 0.34, True) for x in (-0.85, -0.15, 0.55)]; [b.fenster(x, 1.2, -1.25, PI) for x in (-0.8, 0.5)]; b.schornstein(0.6, 2.3, -0.5, 0.65); b.schornstein(-0.9, 2.3, -0.7, 0.5, 0.1)
    b.teil(0.85, 0.3); b.stange(0.9, 1.3, 0.28, 0.9, 1.3, 0.8, 0.018, EISEN, METALL); b.dreh([[0.1, 0], [0.12, 0.2], [0.1, 0.22]], 0.9, 1.0, 0.62, 0xc9a24c, METALL, 12)
    for x in (-0.85, 0.75):
        b.teil(0.88, 0.35); b.dreh([[0.3, 0], [0.3, 0.05]], x, 0.45, 0.95, 0x9b7448, HOLZ, 14); b.stange(x, 0.05, 0.95, x, 0.45, 0.95, 0.04)
        for a in (0.5, 2.6, 4.7): b.dreh([[0.11, 0], [0.1, 0.27]], x + math.sin(a) * 0.45, 0.05, 0.95 + math.cos(a) * 0.4, 0x7c5a38, HOLZ, 9)
        b.dreh([[0.045, 0], [0.05, 0.11]], x + 0.1, 0.5, 0.9, 0xb8bcc0, METALL, 8)
    b.fass(1.2, -0.3, 0.4, 0.15); b.fass(1.2, 0.05, 0.4, 0.15)

@bau('warehouse', 4, (1, 3))
def warehouse(b, s):
    b.hof(3.9, 0x8b7d66, BRUCH); b.sockel(2.9, 2.2, 0.25, -0.2, -0.65); b.koerper(2.9, 2.0, 2.2, -0.2, 0.25, -0.65, giebel=1.0, quer=True); b.sattel(2.9, 2.2, 1.0, -0.2, 2.25, -0.65, True); b.tor(-0.95, 0.25, 0.45, 0, 0.85, 1.05, offen=True); b.tor(0.5, 0.25, 0.45, 0, 0.85, 1.05); [b.fenster(x, 1.85, 0.45, 0, 0.3, 0.3) for x in (-1.25, -0.6, 0.15, 0.85)]; [b.fenster(t * 1.45 - 0.2, 1.5, -0.65, t * PI / 2, 0.3, 0.4) for t in (-1, 1)]
    b.teil(0.75, 0.5); b.kasten(0.12, 0.12, 1.2, -0.2, 2.45, 0.8, BALKEN, HOLZ, 0.015); b.stange(-0.2, 2.42, 1.3, -0.2, 1.1, 1.3, 0.012, 0xb79c6c, SACK); b.kiste(-0.2, 1.3, 0.34, 0.8)
    for i, (x, z, y) in enumerate(((-1.55, 1.1, 0.05), (-1.2, 1.45, 0.05), (-1.4, 1.25, 0.36), (1.0, 1.4, 0.05), (1.4, 1.35, 0.05), (1.2, 1.38, 0.33))): b.kiste(x, z, 0.36, y, b.r(-0.3, 0.3))
    b.fass(1.65, 0.4); b.fass(1.65, 0.75); b.saecke(1.45, -0.6, 5); b.wagen(0.35, 1.35, 0.1)

# ---------- III Festungszeit ----------
def foerderturm(b, x, z, h=2.3):
    with b.bei(x, 0, z):
        for t in (-1, 1): b.teil(0.35, 0); b.stange(t * 0.45, 0, 0.4, t * 0.16, h, 0, 0.055); b.stange(t * 0.45, 0, -0.4, t * 0.16, h, 0, 0.055); b.teil(0.55, 0.6); b.stange(t * 0.32, h * 0.45, 0.22, t * 0.32, h * 0.45, -0.22, 0.035)
        b.stange(-0.32, h * 0.45, 0.22, 0.32, h * 0.45, 0.22, 0.035); b.stange(-0.32, h * 0.45, -0.22, 0.32, h * 0.45, -0.22, 0.035); b.stange(-0.3, h, 0, 0.3, h, 0, 0.05); b.stange(0, h + 0.05, -0.1, 0, h * 0.4, -1.0, 0.04); b.teil(0.2); b.kasten(1.0, 0.24, 1.0, 0, 0.12, 0, 0x8d8578, BRUCH, 0.03); b.kasten(0.6, 0.03, 0.6, 0, 0.25, 0, 0x0c0a09, 0, 0); b.stange(0, h - 0.2, 0.26, 0, 0.3, 0.26, 0.012, EISEN, METALL)
def seilscheibe(q): q.stapel.append(q.stapel[-1] @ lib.lage(0, 0, 0, 0, PI / 2, 0)); q.rad(0.34, 0, 0, 0, sp=6, dick=0.05, c=0x55585c); q.stapel.pop()
def mine(gut):
    def f(b, s):
        b.hof(3.9, 0x857a6a, M['schlicht']); huette(b, 1.45, 1.7, 1.1, -1.05, -0.85, 0.62); b.tor(-1.05, 0.2, 0.01, 0, 0.6, 0.8); b.fenster(-0.32, 0.85, -0.85, PI / 2); b.schornstein(-1.45, 1.4, -1.3, 0.7); foerderturm(b, 0.75, -0.55, 2.4); b.gleis(-1.7, 1.75, 0.75); b.wagen(-0.35, 0.75, 0, gut); b.wagen(0.45, 0.75, 0, gut)
        b.haufen(1.25, 1.45, 0.42, 0.32, gut); b.haufen(0.45, 1.5, 0.3, 0.2, gut); b.staemme(-1.1, 1.5, 0, 1.1, 2, 0.07); b.fels(0.5, 1.6, 0.1, -1.55, 0xa79c8c); b.fels(0.4, 0.2, 0.1, -1.6, 0xa79c8c)
        return [('dreh', 'x', (0.75, 2.42, -0.55), 2.2, seilscheibe)]
    return f
bau('ironmine', 4, (2,))(mine(0x9a5a3c)); bau('coalmine', 4, (2,))(mine(KOHLE))

@bau('smelter', 4, (2,))
def smelter(b, s):
    b.hof(3.9, 0x7a7064, BRUCH); huette(b, 1.7, 2.3, 1.25, -1.0, -0.5, 0.8); b.tor(-1.0, 0.2, 0.66, 0, 0.8, 0.95, offen=True); [b.fenster(-1.86, 0.95, z, -PI / 2) for z in (-1.0, 0)]
    b.teil(0.2); b.dreh([[0.85, 0], [0.8, 0.8], [0.68, 1.5], [0.52, 2.2]], 0.85, 0.05, -0.65, 0x8e8272, BRUCH, 20); b.teil(0.5); b.dreh([[0.52, 0], [0.4, 0.9], [0.44, 0.95], [0.44, 1.05], [0.3, 1.05]], 0.85, 2.25, -0.65, 0x8d5a44, ZIEGEL, 18); [b.dreh([[r + 0.005, -0.03], [r + 0.03, 0], [r + 0.005, 0.03]], 0.85, y, -0.65, EISEN, METALL, 20) for r, y in ((0.8, 0.85), (0.66, 1.62), (0.45, 2.9))]; b.rauch.append([0.85, 3.45, -0.65])
    b.teil(0.4); b.kasten(0.55, 0.6, 0.3, 0.85, 0.35, 0.12, 0x7a4c3a, ZIEGEL, 0.03); b.kasten(0.34, 0.34, 0.06, 0.85, 0.3, 0.27, 0xff6a1c, GLAS, 0); b.teil(0.6, 0.5); b.stange(0.0, 1.55, -0.7, 0.5, 2.2, -0.65, 0.05); b.kasten(0.85, 0.05, 0.45, 0.2, 1.7, -0.7, 0x6d5136, HOLZ, 0.01, rz=0.35)
    b.haufen(1.5, 1.35, 0.36, 0.28, KOHLE); b.haufen(0.75, 1.5, 0.34, 0.24, 0x9a5a3c); [b.kasten(0.42, 0.08, 0.12, -0.5 + (i % 2) * 0.05, 0.1 + (i // 3) * 0.085, 1.2 + (i % 3) * 0.15, 0x6b6e72, METALL, 0.015) for i in range(9)]
    def balg(q): q.kasten(0.42, 0.05, 0.5, 0, 0.0, 0.25, 0x6d4a30, HOLZ, 0.01); q.kasten(0.36, 0.16, 0.42, 0, -0.09, 0.25, 0x5b3a26, M['leder'], 0.03)
    return [('pendel', 'x', (0.2, 0.5, 0.15), 2.5, balg)]

@bau('toolsmith', 3, (2,))
def toolsmith(b, s):
    b.hof(2.9, 0x857a6a, BRUCH); huette(b, 1.45, 1.6, 1.15, -0.6, -0.5, 0.65); b.tuer(-0.6, 0.2, 0.3); b.fenster(-1.33, 0.9, -0.5, -PI / 2); b.vordach(1.6, 1.2, 0.13, 1.1, -0.5, PI / 2); b.teil(0.4); b.kasten(0.6, 0.6, 0.6, 0.75, 0.35, -0.95, 0x8d5a44, ZIEGEL, 0.03); b.kasten(0.42, 0.06, 0.42, 0.75, 0.66, -0.95, 0xff6a1c, GLAS, 0); b.schornstein(0.75, 0.05, -1.2, 2.3, 0.16)
    b.teil(0.8); b.dreh([[0.16, 0], [0.13, 0.34]], 0.75, 0.05, -0.1, 0x7d6248, M['borke_eiche'], 10); b.kasten(0.42, 0.1, 0.16, 0.75, 0.46, -0.1, 0x3c3e42, METALL, 0.02); b.kasten(0.14, 0.09, 0.1, 0.75, 0.4, -0.1, 0x3c3e42, METALL, 0.01); b.dreh([[0.07, 0], [0.01, 0.22]], 0.95, 0.46, -0.1, 0x3c3e42, METALL, 8, rz=-PI / 2)
    b.fass(1.2, 0.3, 0.32); b.teil(0.88, 0.3); b.kasten(0.9, 0.7, 0.05, 0.55, 0.55, 0.95, 0x8a6b4b, BRETT, 0.01)
    for i in range(5): x = 0.22 + i * 0.17; b.stange(x, 0.35, 0.99, x, 0.75, 0.99, 0.014); b.kasten(0.12, 0.05, 0.03, x, 0.76, 0.995, 0x8d9094, METALL, 0.006)
    def hammer(q): q.stange(0, 0, 0, -0.42, 0, 0, 0.02); q.kasten(0.09, 0.2, 0.09, -0.42, -0.02, 0, 0x4a4c50, METALL, 0.012)
    return [('pendel', 'z', (1.2, 0.62, -0.1), 3.2, hammer)]

@bau('bank', 4, (2, 4))
def bank(b, s):
    b.hof(3.9, 0xa79e8e, QUADER); b.sockel(2.9, 2.2, 0.45, 0, -0.5); b.koerper(2.9, 2.0, 2.2, 0, 0.45, -0.5, wm=QUADER); b.walm(2.9, 2.2, 0.75, 0, 2.45, -0.5); b.portikus(1.7, 1.75, 0, 0.45, 0.6, 4, 0.55); b.tuer(0, 0.45, 0.61, w=0.55, h=1.0, stufen=False); [b.fenster(x, y, 0.6, 0, 0.28, 0.5) for x in (-1.15, 1.15) for y in (1.0, 1.9)]; [b.fenster(t * 1.45, y, z, t * PI / 2, 0.28, 0.5) for t in (-1, 1) for y in (1.0, 1.9) for z in (-1.1, 0.0)]; [b.fenster(x, 1.4, -1.6, PI, 0.28, 0.5) for x in (-0.9, 0, 0.9)]
    b.teil(0.95, 0.3); b.dreh([[0.001, 0.03], [0.13, 0.03], [0.13, 0]], 0, 2.62, 1.2, 0xe0b548, METALL, 18, rx=PI / 2); [b.rohr([[t * 1.5, 0.05, 1.55, 0.03], [t * 1.5, 0.95, 1.55, 0.025]], 0x2f3236, METALL, 6) for t in (-1, 1)]; [b.kugel(0.09, t * 1.5, 1.03, 1.55, 0xf2dca0, GLAS) for t in (-1, 1)]

@bau('aqueduct', 4, (2,))
def aqueduct(b, s):
    b.hof(3.9, 0x978d7b, BRUCH); n = 3
    for z in (-0.35,):
        for i in range(n + 1): x = -1.8 + i * 1.2; b.teil(0.1 + 0.1 * i, 0); b.kasten(0.36, 2.1, 0.75, x, 1.05, z, b.ton(0xb5aa96, 0.05), QUADER, 0.03, teil=(1, 5, 2)); b.teil(0.4, 0.6, 3); b.kasten(0.46, 0.12, 0.85, x, 2.1, z, 0xcabfa8, QUADER, 0.02)
        for i in range(n):
            x = -1.2 + i * 1.2; m = 9 if b.fein else 5
            for k in range(m): a = PI * (k + 0.5) / m; b.teil(0.5 + 0.03 * k, 0.75 if i == 1 else 0); b.kasten(0.16, 0.26, 0.72, x + math.cos(a) * 0.5, 2.15 + math.sin(a) * 0.5, z, b.ton(0xbfb4a0, 0.08), QUADER, 0.012, rz=a - PI / 2)
            b.teil(0.68, 0.75 if i == 1 else 0); [b.netz([(x + t * 0.62, 2.15, z + u * 0.34), (x + t * 0.62, 2.85, z + u * 0.34), (x, 2.85, z + u * 0.34), (x + t * 0.35, 2.55, z + u * 0.34)], [(0, 1, 2, 3), (3, 2, 1, 0)], 0xb5aa96, QUADER) for t in (-1, 1) for u in (-1, 1)]
            b.teil(0.75, 0.7 if i == 1 else 0); b.kasten(1.2, 0.14, 0.85, x, 2.9, z, 0xc4b9a4, QUADER, 0.02); [b.kasten(1.2, 0.26, 0.14, x, 3.08, z + t * 0.34, b.ton(0xbfb4a0, 0.06), QUADER, 0.02) for t in (-1, 1)]; b.teil(0.85, 0.5); b.kasten(1.2, 0.03, 0.56, x, 3.1, z, 0x3e7f92, GLAS, 0)
    b.teil(0.5); b.dreh([[0.8, 0], [0.8, 0.36], [0.68, 0.36], [0.68, 0.12]], 0.4, 0.05, 1.05, 0xb5aa96, QUADER, 20); b.dreh([[0.69, 0], [0.002, 0.005]], 0.4, 0.32, 1.05, 0x3e7f92, GLAS, 20); b.dreh([[0.12, 0], [0.09, 0.7], [0.3, 0.78], [0.32, 0.86], [0.05, 0.84]], 0.4, 0.05, 1.05, 0xcabfa8, QUADER, 14)

@bau('university', 4, (2, 4))
def university(b, s):
    b.hof(3.9, 0xa0978a, QUADER); b.sockel(3.4, 1.5, 0.4, 0, -1.0); b.koerper(3.4, 1.95, 1.5, 0, 0.4, -1.0); b.walm(3.4, 1.5, 0.75, 0, 2.35, -1.0); 
    for t in (-1, 1): b.sockel(1.0, 1.7, 0.4, t * 1.2, 0.35); b.koerper(1.0, 1.95, 1.7, t * 1.2, 0.4, 0.35, giebel=0.62); b.sattel(1.0, 1.7, 0.62, t * 1.2, 2.35, 0.35); [b.fenster(t * 1.2 + x, y, 1.2, 0, 0.24, 0.44, bogen=y > 1.5) for x in (-0.24, 0.24) for y in (0.95, 1.8)]; [b.fenster(t * 1.7, y, z, t * PI / 2, 0.24, 0.44) for y in (0.95, 1.8) for z in (-0.6, 0.1, 0.7)]
    b.turm(0.8, 3.0, 0, -0.35, 0.4, 0.9, uhr=True, spitz=False); b.kuppel(0.42, 0, 3.4, -0.35); b.tuer(0, 0.4, 0.06, w=0.44, h=0.85); [b.fenster(x, y, -1.75, PI, 0.24, 0.44) for x in (-1.3, -0.45, 0.45, 1.3) for y in (0.95, 1.8)]; b.teil(0.85, 0.3); [b.kasten(0.5, 0.12, 0.9, t * 0.36, 0.1, 1.3, 0x5d7a38, 0, 0.03) for t in (-1, 1)]; b.dreh([[0.16, 0], [0.12, 0.4], [0.16, 0.45], [0.05, 0.6], [0.1, 0.8], [0.03, 1.0]], 0, 0.05, 0.75, 0x6f9a86, METALL, 12)

@bau('hospital', 4, (2, 4))
def hospital(b, s):
    b.hof(3.9, 0xa0978a, QUADER); b.sockel(3.3, 1.7, 0.3, 0, -0.7); b.koerper(3.3, 1.9, 1.7, 0, 0.3, -0.7, wand=0xece6d8, wm=PUTZ); b.walm(3.3, 1.7, 0.75, 0, 2.2, -0.7); b.sockel(1.1, 0.8, 0.3, 0, 0.5); b.koerper(1.1, 2.1, 0.8, 0, 0.3, 0.5, giebel=0.5, wand=0xece6d8, wm=PUTZ); b.sattel(1.1, 0.8, 0.5, 0, 2.4, 0.5); b.tuer(0, 0.3, 0.9, w=0.6, h=0.9, c=0x6b4e32); [b.fenster(x, y, 0.15, 0, 0.26, 0.42) for x in (-1.3, -0.85, 0.85, 1.3) for y in (0.85, 1.7)]; [b.fenster(x, y, -1.55, PI, 0.26, 0.42) for x in (-1.2, -0.4, 0.4, 1.2) for y in (0.85, 1.7)]; [b.fenster(t * 1.65, y, -0.7, t * PI / 2, 0.26, 0.42) for t in (-1, 1) for y in (0.85, 1.7)]
    b.teil(0.92, 0.3); b.kasten(0.42, 0.13, 0.04, 0, 1.95, 0.93, 0x2f7d4f, 0, 0.005); b.kasten(0.13, 0.42, 0.04, 0, 1.95, 0.93, 0x2f7d4f, 0, 0.005); b.schornstein(1.1, 2.4, -0.9, 0.6, 0.11); [b.kasten(0.95, 0.14, 0.55, t * 1.2, 0.1, 1.35, 0x5d7a38, 0, 0.03) for t in (-1, 1)]; [b.kugel(0.17, t * 1.2 + x, 0.26, 1.35, b.ton(0x4f7030, 0.12), 0) for t in (-1, 1) for x in (-0.3, 0.05, 0.35)]

@bau('theatre', 4, (2, 4))
def theatre(b, s):
    b.hof(3.9, 0xa79e8e, QUADER); b.sockel(2.7, 2.7, 0.4, 0, -0.45); b.koerper(2.7, 1.9, 2.7, 0, 0.4, -0.45, wand=0xd8b98a if s == 2 else None); b.walm(2.7, 2.7, 0.7, 0, 2.3, -0.45, first=0.4); b.sockel(1.7, 1.3, 0.4, 0, -1.0); b.koerper(1.7, 0.95, 1.2, 0, 2.3, -1.0, ph=0.5, wand=0xd8b98a if s == 2 else None); b.walm(1.7, 1.2, 0.55, 0, 3.25, -1.0, ph=0.82); b.portikus(2.0, 1.7, 0, 0.4, 0.9, 5, 0.5); [b.tor(x, 0.4, 0.91, 0, 0.36, 0.85, 0x7b2f2a) for x in (-0.62, 0, 0.62)]
    [b.fenster(t * 1.35, y, z, t * PI / 2, 0.26, 0.5, bogen=True) for t in (-1, 1) for y in (1.0, 1.8) for z in (-1.3, -0.45, 0.4)]; [b.banner(t * 1.15, 1.95, 0.92, 0, 0.26, 1.0) for t in (-1, 1)]; b.teil(0.95, 0.3); [b.dreh([[0.001, 0.02], [0.13, 0.03], [0.14, 0]], x, 2.4, 1.48, c, METALL, 14, rx=PI / 2, rz=r) for x, c, r in ((-0.12, 0xe0b548, 0.15), (0.14, 0xd8d0c0, -0.15))]

@bau('cathedral', 5, (2, 4))
def cathedral(b, s):
    W = 0xd9cfb9; b.hof(4.9, 0xa79e8e, QUADER); b.sockel(1.7, 4.0, 0.35, 0, -0.25); b.koerper(1.7, 2.9, 4.0, 0, 0.35, -0.25, giebel=1.1, wand=W, wm=QUADER); b.sattel(1.7, 4.0, 1.1, 0, 3.25, -0.25)
    for t in (-1, 1):
        b.sockel(0.75, 3.4, 0.35, t * 1.22, -0.3); b.koerper(0.75, 1.4, 3.4, t * 1.22, 0.35, -0.3, wand=W, wm=QUADER, ecken=False); b._deck(*(((1.68, 1.72, 1.5), (1.68, 1.72, -2.1), (0.84, 2.2, -2.1), (0.84, 2.2, 1.5)) if t > 0 else ((-1.68, 1.72, -2.1), (-1.68, 1.72, 1.5), (-0.84, 2.2, 1.5), (-0.84, 2.2, -2.1))), 0.7)
        for i in range(5):  # Strebewerk
            z = -1.75 + i * 0.75; b.teil(0.4, 0.5 if i % 2 else 0, 3); b.kasten(0.24, 2.3, 0.2, t * 1.75, 1.25, z, W, QUADER, 0.02); b.dreh([[0.11, 0], [0.02, 0.4]], t * 1.75, 2.4, z, 0xe6dcc6, QUADER, 4); b.rohr([[t * 1.75, 2.25, z, 0.055], [t * 1.35, 2.75, z, 0.05], [t * 0.86, 2.95, z, 0.05]], W, QUADER, 5)
            if i < 4: b.fenster(t * 1.6, 1.05, z + 0.375, t * PI / 2, 0.24, 0.6, bogen=True); b.fenster(t * 0.85, 2.6, z + 0.375, t * PI / 2, 0.24, 0.5, bogen=True)
        b.turm(1.0, 4.3, t * 1.0, 1.75, 0.35, 1.7, W, uhr=t > 0)
    b.koerper(1.1, 2.9, 0.5, 0, 0.35, 1.75, wand=W, wm=QUADER, ecken=False); b.tor(0, 0.35, 2.02, 0, 0.6, 1.05, 0x5a3a28); b.teil(0.6, 0.5); b.dreh([[0.001, 0.02], [0.32, 0.02], [0.32, 0]], 0, 2.35, 2.0, 0x3c5a86, GLAS, 24, rx=PI / 2); b.teil(0.65, 0, 3); b.rohr([[0.36 * math.cos(a), 2.35 + 0.36 * math.sin(a), 2.03, 0.045] for a in np.linspace(0, 2 * PI, 25)], 0xe6dcc6, QUADER, 6, False); [b.stange(0, 2.35, 2.04, 0.34 * math.cos(a), 2.35 + 0.34 * math.sin(a), 2.04, 0.018, 0xe6dcc6, QUADER) for a in np.arange(8) * PI / 4]
    b.teil(0.35); [b.kasten(2.6 - i * 0.3, 0.12, 0.7 - i * 0.16, 0, 0.06 + i * 0.1, 2.2 - i * 0.04, 0xb5aa96, QUADER, 0.015) for i in range(3)]

# ---------- IV Industriezeit ----------
def halle(b, w, d, h, n, x=0, z=0):
    b.sockel(w, d, 0.2, x, z); b.koerper(w, h, d, x, 0.2, z); b.saege(w + 0.1, d + 0.1, 0.62, n, x, 0.2 + h, z)
    k = max(2, int(w / 0.62)); 
    for i in range(k): q = x + (i - (k - 1) / 2) * w / k; b.fenster(q, 0.2 + h * 0.52, z + d / 2, 0, 0.36, 0.62, bogen=True); b.fenster(q, 0.2 + h * 0.52, z - d / 2, PI, 0.36, 0.62, bogen=True)
    k = max(2, int(d / 0.7))
    for i in range(k): q = z + (i - (k - 1) / 2) * d / k; b.fenster(x + w / 2, 0.2 + h * 0.52, q, PI / 2, 0.36, 0.62, bogen=True); b.fenster(x - w / 2, 0.2 + h * 0.52, q, -PI / 2, 0.36, 0.62, bogen=True)
def zahn(r): return lambda q: q.zahnrad(r)
def kolben(q): q.kasten(0.09, 0.09, 0.5, 0, 0, 0, 0xb8bcc0, METALL, 0.01); q.dreh([[0.12, -0.05], [0.12, 0.05]], 0, 0, 0.26, 0x7b8084, METALL, 12, rx=PI / 2)

@bau('steelworks', 5, (3,))
def steelworks(b, s):
    b.hof(4.9, 0x77706a, BRUCH); halle(b, 3.0, 2.6, 1.6, 3, -0.75, -0.95); b.tor(-0.75, 0.2, 0.36, 0, 1.0, 1.25, offen=True)
    for x, z in ((1.55, -1.6), (1.55, -0.3)):
        b.teil(0.25); b.dreh([[0.55, 0], [0.62, 0.5], [0.5, 1.4], [0.4, 2.4], [0.44, 2.9], [0.2, 3.1]], x, 0.05, z, 0x7b5f55, METALL, 20); b.teil(0.6, 0.5); [b.dreh([[r, -0.03], [r + 0.03, 0], [r, 0.03]], x, y, z, EISEN, METALL, 20) for r, y in ((0.6, 0.65), (0.5, 1.45), (0.42, 2.45))]; b.rauch.append([x, 3.3, z])
    b.rohrleitung([(1.55, 3.0, -1.6), (1.55, 3.45, -1.6), (1.55, 3.45, -0.3), (1.55, 3.0, -0.3)], 0.09); b.schlot(-2.05, -2.05, 4.6, 0.26); b.schlot(-0.2, -2.15, 4.2, 0.24); b.teil(0.5); b.kasten(0.5, 0.45, 0.35, 1.55, 0.27, 0.45, 0x7a4c3a, ZIEGEL, 0.03); b.kasten(0.3, 0.24, 0.05, 1.55, 0.25, 0.64, 0xff6a1c, GLAS, 0)
    b.gleis(-2.3, 2.3, 1.35); b.wagen(-1.6, 1.35, 0, KOHLE); b.wagen(-0.8, 1.35, 0, 0x9a5a3c); b.haufen(-1.6, 2.0, 0.4, 0.3, KOHLE); [b.kasten(1.1, 0.07, 0.1, 1.0, 0.1 + (i // 4) * 0.08, 1.9 + (i % 4) * 0.13, b.ton(0x7d8286, 0.08), METALL, 0.012) for i in range(12)]
    return [('dreh', 'z', (0.95, 0.85, 0.5), 2.4, zahn(0.42))]

@bau('powerplant', 5, (3,))
def powerplant(b, s):
    b.hof(4.9, 0x77706a, BRUCH); b.sockel(3.2, 2.2, 0.2, -0.6, -1.0); b.koerper(3.2, 2.3, 2.2, -0.6, 0.2, -1.0, giebel=0.75, quer=True); b.sattel(3.2, 2.2, 0.75, -0.6, 2.5, -1.0, True); [b.fenster(x, 1.35, 0.1, 0, 0.36, 1.3, bogen=True) for x in (-1.8, -1.2, 0.0, 0.6)]; b.tor(-0.6, 0.2, 0.11, 0, 0.5, 0.95); [b.fenster(x, 1.35, -2.1, PI, 0.36, 1.3, bogen=True) for x in (-1.6, -0.6, 0.4)]
    for z in (-1.75, -0.95, -0.15): b.schlot(1.65, z, 5.0, 0.27)
    b.rohrleitung([(1.0, 1.9, -1.75), (1.65, 1.9, -1.75)], 0.12); b.rohrleitung([(1.0, 1.9, -0.95), (1.65, 1.9, -0.95)], 0.12); b.haufen(-1.6, 1.4, 0.65, 0.5, KOHLE); b.haufen(-0.7, 1.7, 0.45, 0.32, KOHLE)
    b.teil(0.8, 0.4); b.kasten(1.9, 0.08, 0.36, -1.0, 1.05, 0.75, 0x55585c, METALL, 0.01, ry=0.6, rz=-0.6); [b.stange(-0.65 + t * 0.1, 0, 0.55, -0.65 + t * 0.1, 1.2, 0.55, 0.03, EISEN, METALL) for t in (-1, 1)]
    for x in (0.9, 1.9): b.gitter(0.42, 0.14, 2.5, x, 0.05, 1.6, 5); b.teil(0.9, 0.5); b.stange(x - 0.5, 2.3, 1.6, x + 0.5, 2.3, 1.6, 0.025, EISEN, METALL); [b.dreh([[0.02, 0], [0.045, 0.04], [0.02, 0.08], [0.045, 0.12], [0.02, 0.16]], x + t * 0.45, 2.32, 1.6, 0xdfe6e2, 0, 8) for t in (-1, 1)]
    b.rohr([[0.9 + t, 2.46 - 0.18 * math.sin(PI * t), 1.6, 0.01] for t in np.linspace(-0.45, 1.45, 9)], 0x22252a, METALL, 4)
    return [('dreh', 'z', (0.25, 0.75, 0.55), 3.4, lambda q: (q.rad(0.55, 0, 0, 0, sp=6, dick=0.07, c=0x4c5156)))]

@bau('machineworks', 5, (3,))
def machineworks(b, s):
    b.hof(4.9, 0x7f776c, BRUCH); halle(b, 3.9, 2.9, 1.65, 4, -0.2, -0.8); b.tor(-0.2, 0.2, 0.66, 0, 1.0, 1.3, offen=True); b.schlot(2.1, -1.9, 4.4, 0.25); b.sockel(1.0, 1.0, 0.2, 1.7, 1.1); b.koerper(1.0, 1.7, 1.0, 1.7, 0.2, 1.1); b.walm(1.0, 1.0, 0.5, 1.7, 1.9, 1.1, first=0); b.tuer(1.7, 0.2, 1.61); b.fenster(1.7, 1.45, 1.61); b.fenster(2.21, 1.0, 1.1, PI / 2)
    b.teil(0.5); b.kasten(1.5, 0.16, 0.7, -1.45, 0.1, 1.5, 0x6b6e72, METALL, 0.02); b.kasten(0.7, 0.36, 0.42, -1.8, 0.36, 1.5, 0x3f5a4c, METALL, 0.04); b.dreh([[0.17, 0], [0.17, 0.55]], -1.55, 0.5, 1.5, 0x3f5a4c, METALL, 14, rz=-PI / 2); b.kiste(0.4, 1.7, 0.45, ry=0.2); b.kiste(0.85, 1.95, 0.36); b.kiste(0.45, 1.68, 0.3, 0.42)
    return [('dreh', 'z', (-0.75, 0.62, 1.55), 2.6, zahn(0.46)), ('dreh', 'z', (-0.75, 1.2, 1.55), -4.4, zahn(0.26)), ('hub', 'z', (-2.05, 0.55, 1.9), 2.6, kolben)]

@bau('textileworks', 5, (3,))
def textileworks(b, s):
    b.hof(4.9, 0x7f776c, BRUCH); b.sockel(3.9, 1.9, 0.25, 0, -1.2); b.koerper(3.9, 3.0, 1.9, 0, 0.25, -1.2); b.walm(3.9, 1.9, 0.6, 0, 3.25, -1.2); [b.fenster(-1.6 + i * 0.64, y, -0.25, 0, 0.32, 0.55) for i in range(6) for y in (0.85, 1.75, 2.65)]; [b.fenster(-1.5 + i * 0.75, y, -2.15, PI, 0.32, 0.55) for i in range(5) for y in (0.85, 1.75, 2.65)]; [b.fenster(t * 1.95, y, -1.2, t * PI / 2, 0.32, 0.55) for t in (-1, 1) for y in (0.85, 1.75, 2.65)]
    halle(b, 2.6, 1.7, 1.0, 2, -0.7, 0.75); b.tor(-0.7, 0.2, 1.61, 0, 0.8, 0.9, offen=True); b.schlot(1.75, 0.35, 4.6, 0.25)
    for i in range(4): b.teil(0.88, 0.35); b.dreh([[0.13, 0], [0.13, 0.6]], 1.0 + (i % 2) * 0.32 + (i // 3) * 0.1, 0.18 + (i // 2) * 0.24, 1.75, [0xb5493a, 0xe6dcc6, 0x44698a, 0x6f8a4a][i], SACK, 12, rx=PI / 2)
    b.saecke(1.7, 1.5, 5)
    return [('dreh', 'x', (0.72, 0.85, 0.75), 3, lambda q: seilscheibe(q))]

@bau('furnitureworks', 5, (3,))
def furnitureworks(b, s):
    b.hof(4.9, 0x83775f, BRUCH); halle(b, 3.3, 3.2, 1.5, 4, -0.6, -0.65); b.tor(-0.6, 0.2, 0.96, 0, 1.0, 1.2, offen=True); b.schlot(1.75, -1.85, 4.0, 0.24); b.staemme(1.75, 0.1, PI / 2, 1.7, 4, 0.1); b.bretter(-1.6, 1.8, 0, 7, 1.3); b.bretter(1.6, 1.8, 0, 6, 1.2)
    for x in (0.1, 0.55): b.teil(0.9, 0.35); b.kasten(0.34, 0.75, 0.28, x, 0.42, 1.85, b.ton(0x8a5a34, 0.1), HOLZ, 0.015); b.kasten(0.38, 0.05, 0.32, x, 0.82, 1.85, 0x6d4526, HOLZ, 0.01)
    def blatt(q): q.dreh([[0.36, -0.012], [0.36, 0.012], [0.05, 0.014], [0.05, -0.014], [0.36, -0.012]], 0, 0, 0, 0xa8acb0, METALL, 28, rz=PI / 2)
    return [('dreh', 'x', (1.3, 0.55, 1.1), 9, blatt)]

def lokomotive(b, x, z):
    with b.bei(x, 0.12, z):
        b.teil(0.92, 0.5); b.kasten(1.7, 0.09, 0.46, 0, 0.3, 0, 0x7b1f1a, METALL, 0.015); b.dreh([[0.2, -0.55], [0.21, 0.55]], 0.25, 0.58, 0, 0x22382e, METALL, 18, rz=PI / 2); b.dreh([[0.215, 0], [0.13, 0.05]], 0.8, 0.58, 0, 0x1c1d1f, METALL, 16, rz=-PI / 2); b.kasten(0.5, 0.62, 0.5, -0.58, 0.65, 0, 0x22382e, METALL, 0.03); b.kasten(0.6, 0.06, 0.6, -0.58, 0.99, 0, 0x1c1d1f, METALL, 0.02); b.dreh([[0.06, 0], [0.055, 0.22], [0.1, 0.32], [0.08, 0.34]], 0.62, 0.76, 0, 0x1c1d1f, METALL, 12); b.dreh([[0.07, 0], [0.07, 0.1], [0.01, 0.17]], 0.15, 0.76, 0, 0xc9a24c, METALL, 12); b.rauch.append([x + 0.62, 1.35, z])
        for a in (-0.6, -0.2, 0.2): [b.dreh([[0.17, -0.03], [0.17, 0.03], [0.03, 0.035]], a, 0.16, t * 0.2, 0x8a2a22, METALL, 16, rx=t * PI / 2) for t in (-1, 1)]
        [b.dreh([[0.1, -0.03], [0.1, 0.03], [0.02, 0.035]], 0.62, 0.1, t * 0.2, 0x8a2a22, METALL, 14, rx=t * PI / 2) for t in (-1, 1)]; [b.stange(-0.6, 0.14, t * 0.25, 0.2, 0.14, t * 0.25, 0.016, 0xb8bcc0, METALL) for t in (-1, 1)]
def gueterwagen(b, x, z, ladung):
    with b.bei(x, 0.12, z):
        b.teil(0.92, 0.45); b.kasten(1.1, 0.08, 0.46, 0, 0.28, 0, 0x3f4246, METALL, 0.012); [b.kasten(1.1, 0.3, 0.04, 0, 0.46, t * 0.22, 0x6b4a32, BRETT, 0.008) for t in (-1, 1)]; [b.kasten(0.04, 0.3, 0.44, t * 0.53, 0.46, 0, 0x6b4a32, BRETT, 0.008) for t in (-1, 1)]; b.dreh([[0.24, 0], [0.12, 0.16], [0.01, 0.2]], -0.22, 0.5, 0, ladung, 19, 9, unrund=0.15); b.dreh([[0.24, 0], [0.12, 0.14], [0.01, 0.18]], 0.22, 0.5, 0, ladung, 19, 9, unrund=0.15)
        [b.dreh([[0.12, -0.03], [0.12, 0.03], [0.02, 0.035]], a, 0.12, t * 0.2, 0x3f4246, METALL, 14, rx=t * PI / 2) for a in (-0.35, 0.35) for t in (-1, 1)]

@bau('freight', 5, (3,))
def freight(b, s):
    b.hof(4.9, 0x7f776c, BRUCH); b.sockel(2.9, 1.3, 0.35, -0.7, -1.6); b.koerper(2.9, 1.6, 1.3, -0.7, 0.35, -1.6); b.walm(2.9, 1.3, 0.65, -0.7, 1.95, -1.6); [b.tor(x, 0.35, -0.94, 0, 0.6, 0.95) for x in (-1.7, 0.3)]; [b.fenster(x, 1.1, -0.95, 0, 0.3, 0.5, bogen=True) for x in (-1.05, -0.7, -0.35)]; [b.fenster(x, 1.1, -2.25, PI, 0.3, 0.5) for x in (-1.6, -0.7, 0.2)]; b.turm(0.8, 2.7, 1.35, -1.6, 0.2, 0.7, uhr=True)
    b.teil(0.1); b.kasten(4.6, 0.3, 0.8, 0, 0.15, -0.45, 0xa89e8c, QUADER, 0.03); b._deck((-2.2, 1.55, 0.1), (2.2, 1.55, 0.1), (2.2, 1.95, -0.9), (-2.2, 1.95, -0.9), 0.7, 'blech'); [(b.teil(0.55), b.stange(x, 0.3, -0.12, x, 1.58, -0.12, 0.035, 0x3f5a4c, METALL)) for x in (-2, -1, 0, 1, 2)]
    b.gleis(-2.4, 2.4, 0.5); b.gleis(-2.4, 2.4, 1.55); lokomotive(b, 1.2, 0.5); gueterwagen(b, -0.35, 0.5, KOHLE); gueterwagen(b, -1.6, 0.5, 0xc79d62); gueterwagen(b, -1.0, 1.55, 0x9a5a3c); b.kiste(-1.2, -0.45, 0.34, 0.3); b.kiste(-0.75, -0.5, 0.3, 0.3, 0.3); b.saecke(0.6, -0.55, 3)
    b.teil(0.6); b.gitter(0.36, 0.3, 1.9, 1.5, 0.05, 2.05, 4); b.teil(0.85, 0.3); b.stange(2.25, 0, 1.0, 2.25, 0.6, 1.0, 0.04, 0xe8e0cc, METALL)
    def ausleger(q): q.kasten(0.3, 0.24, 0.3, 0, 0.12, 0, 0x7b8084, METALL, 0.02); q.rohr([[0, 0.2, 0, 0.05], [-1.3, 0.65, 0, 0.03]], 0x4c5156, METALL, 6); q.rohr([[0, 0.45, 0, 0.012], [-1.3, 0.65, 0, 0.012]], EISEN, METALL, 4); q.rohr([[-1.3, 0.65, 0, 0.01], [-1.3, -0.5, 0, 0.01]], EISEN, METALL, 4); q.kasten(0.3, 0.24, 0.3, -1.3, -0.6, 0, 0xa07c4e, BRETT, 0.01)
    return [('pendel', 'y', (1.5, 1.95, 2.05), 0.5, ausleger)]

@bau('waterworks', 4, (3,))
def waterworks(b, s):
    b.hof(3.9, 0x8f8778, BRUCH); b.sockel(1.9, 1.6, 0.25, -0.85, -0.9); b.koerper(1.9, 1.5, 1.6, -0.85, 0.25, -0.9); b.walm(1.9, 1.6, 0.65, -0.85, 1.75, -0.9); b.tuer(-0.85, 0.25, -0.09); [b.fenster(-0.85 + t * 0.6, 1.0, -0.1, 0, 0.3, 0.7, bogen=True) for t in (-1, 1)]; [b.fenster(-1.8, 1.0, z, -PI / 2, 0.3, 0.7, bogen=True) for z in (-1.25, -0.55)]; b.schornstein(-1.4, 2.0, -1.3, 0.9, 0.13)
    for a in range(6): q = a / 6 * 2 * PI; b.teil(0.3); b.stange(1.0 + math.sin(q) * 0.62, 0, -0.75 + math.cos(q) * 0.62, 1.0 + math.sin(q) * 0.48, 2.3, -0.75 + math.cos(q) * 0.48, 0.05, 0x4c5156, METALL)
    for y in (0.8, 1.6): b.teil(0.5, 0.5); b.rohr([[1.0 + math.sin(a) * (0.6 - y * 0.05), y, -0.75 + math.cos(a) * (0.6 - y * 0.05), 0.022] for a in np.linspace(0, 2 * PI, 7)], 0x4c5156, METALL, 4, False)
    b.teil(0.65); b.dreh([[0.1, -0.25], [0.6, 0.0], [0.72, 0.2], [0.72, 1.05]], 1.0, 2.4, -0.75, 0x7f8f94, METALL, 24); b.teil(0.82, 0.6, 1); b.dreh([[0.8, 0], [0.4, 0.35], [0.03, 0.5]], 1.0, 3.45, -0.75, 0x5d646b, METALL, 24); b.rohrleitung([(1.0, 2.3, -0.75), (1.0, 0.35, -0.75), (0.1, 0.35, -0.75)], 0.08)
    for x in (-0.9, 0.75): b.teil(0.2); b.dreh([[0.78, 0], [0.78, 0.3], [0.68, 0.3], [0.68, 0.1]], x, 0.05, 1.05, 0xa89e8c, QUADER, 24); b.dreh([[0.69, 0], [0.002, 0.004]], x, 0.26, 1.05, 0x3e7f92, GLAS, 24); b.stange(x - 0.72, 0.4, 1.05, x + 0.72, 0.4, 1.05, 0.03, EISEN, METALL)
    def arm(q): q.kasten(1.3, 0.05, 0.06, 0, 0, 0, 0x55585c, METALL, 0.01); [q.kasten(0.03, 0.18, 0.03, t * 0.2, -0.1, 0, 0x55585c, METALL, 0) for t in (-3, -2, -1, 1, 2, 3)]; q.dreh([[0.08, -0.05], [0.08, 0.12]], 0, 0, 0, 0x3f5a4c, METALL, 10)
    return [('dreh', 'y', (-0.9, 0.45, 1.05), 0.7, arm), ('dreh', 'y', (0.75, 0.45, 1.05), -0.7, arm)]

# ---------- V Imperialzeit ----------
@bau('oilrig', 4, (4,))
def oilrig(b, s):
    b.hof(3.9, 0x6f6455, M['schlicht']); b.gitter(1.15, 0.36, 4.0, -0.85, 0.05, -0.75, 8); b.teil(0.2); b.kasten(1.5, 0.16, 1.5, -0.85, 0.08, -0.75, 0x8a6b4b, BRETT, 0.02); b.teil(0.9, 0.6); b.kasten(0.55, 0.08, 0.55, -0.85, 4.08, -0.75, 0x55585c, METALL, 0.01); b.stange(-0.85, 4.0, -0.75, -0.85, 0.2, -0.75, 0.025, EISEN, METALL)
    b.kessel(0.42, 0.95, 1.3, -1.25); b.kessel(0.42, 0.95, 1.3, -0.25); b.rohrleitung([(-0.4, 0.2, -0.75), (0.55, 0.2, -0.75), (0.95, 0.5, -0.75)], 0.05); huette(b, 0.9, 0.8, 0.8, -1.35, 1.25, 0.32, True); b.tuer(-1.35, 0.2, 1.66, w=0.32, h=0.62); b.teil(0.4); b.kasten(1.5, 0.12, 0.4, 0.6, 0.08, 1.2, 0x55585c, METALL, 0.02); [b.stange(0.6 + t * 0.26, 0.1, 1.2 + u * 0.14, 0.6, 1.05, 1.2, 0.035, 0x4c5156, METALL) for t in (-1, 1) for u in (-1, 1)]; b.kasten(0.36, 0.34, 0.34, 1.15, 0.28, 1.2, 0x7b1f1a, METALL, 0.03); [b.fass(1.6 - i * 0.02, 0.45 + i * 0.3, 0.38, 0.13, c=0x46545a) for i in range(3)]
    def pumpe(q): q.kasten(1.5, 0.12, 0.12, 0, 0.05, 0, 0x7b1f1a, METALL, 0.015); q.dreh([[0.24, -0.06], [0.24, 0.06]], -0.8, -0.03, 0, 0x55585c, METALL, 16, rx=PI / 2); q.rohr([[-0.98, -0.1, 0, 0.012], [-0.98, -0.75, 0, 0.012]], EISEN, METALL, 4); q.kasten(0.2, 0.26, 0.24, 0.7, -0.02, 0, 0x3f4246, METALL, 0.02)
    return [('pendel', 'z', (0.6, 1.08, 1.2), 1.6, pumpe)]

@bau('refinery', 5, (4,))
def refinery(b, s):
    b.hof(4.9, 0x77706a, BRUCH)
    for x, z, h, r in ((-1.7, -1.6, 4.3, 0.34), (-0.85, -1.7, 3.5, 0.3), (-0.1, -1.6, 2.8, 0.27)):
        b.kessel(r, h, x, z, kegel=0.6, ph=0.35)
        for y in (1.1, 2.1, 3.1): 
            if y < h: b.teil(0.75, 0.55); b.dreh([[r + 0.02, 0], [r + 0.22, 0], [r + 0.22, 0.03], [r + 0.02, 0.03]], x, y, z, 0x5f6468, METALL, 18); b.rohr([[x + math.sin(a) * (r + 0.21), y + 0.24, z + math.cos(a) * (r + 0.21), 0.012] for a in np.linspace(0, 2 * PI, 15)], 0xd8b13c, METALL, 4, False)
    b.rohrleitung([(-1.7, 4.4, -1.6), (-1.7, 4.65, -1.6), (-0.85, 4.65, -1.7), (-0.85, 3.6, -1.7)], 0.06); b.rohrleitung([(-0.1, 2.9, -1.6), (-0.1, 3.1, -1.6), (1.3, 3.1, -1.6), (1.3, 1.2, -1.6)], 0.06)
    for i in range(3): b.rohrleitung([(-2.1, 0.55 + i * 0.16, -0.7), (0.4, 0.55 + i * 0.16, -0.7), (0.4, 0.55 + i * 0.16, 0.4 + i * 0.1)], 0.05, [0x7b8084, 0xa8552f, 0x5c7d8a][i])
    for x in (-1.9, -1.0, -0.1): b.teil(0.5); b.stange(x, 0, -0.7, x, 1.0, -0.7, 0.04, EISEN, METALL)
    b.kessel(0.72, 1.15, 1.45, -1.3); b.kessel(0.72, 1.15, 1.45, 0.35); b.sockel(1.9, 1.3, 0.2, -1.3, 0.75); b.koerper(1.9, 1.35, 1.3, -1.3, 0.2, 0.75, wand=0xa85f47, wm=ZIEGEL); b.walm(1.9, 1.3, 0.5, -1.3, 1.55, 0.75); b.tuer(-1.3, 0.2, 1.41); [b.fenster(-1.3 + t * 0.6, 0.95, 1.41, 0, 0.3, 0.5) for t in (-1, 1)]; b.schlot(2.05, 1.6, 4.2, 0.2); [b.fass(0.2 + (i % 4) * 0.3, 1.7 + (i // 4) * 0.3, 0.38, 0.13, c=[0x46545a, 0x7b1f1a][i % 2]) for i in range(8)]
    return [('dreh', 'x', (0.4, 0.9, 0.75), 1.6, lambda q: (q.stapel.append(q.stapel[-1] @ lib.lage(0, 0, 0, 0, PI / 2, 0)), q.rad(0.2, 0, 0, 0, sp=5, dick=0.03, c=0xb5322a), q.stapel.pop()))]

def auto(b, x, z, ry, c):
    with b.bei(x, 0.06, z, ry):
        b.teil(0.93, 0.35); b.kasten(1.0, 0.09, 0.42, 0, 0.2, 0, 0x22252a, METALL, 0.02); b.kasten(0.42, 0.2, 0.32, 0.27, 0.33, 0, c, METALL, 0.04); b.kasten(0.52, 0.24, 0.42, -0.2, 0.34, 0, c, METALL, 0.04); b.kasten(0.46, 0.05, 0.42, -0.22, 0.72, 0, 0x2b2622, M['leder'], 0.02); [b.stange(-0.2 + t * 0.2, 0.42, u * 0.18, -0.22 + t * 0.2, 0.71, u * 0.18, 0.012, EISEN, METALL) for t in (-1, 1) for u in (-1, 1)]; [b.kugel(0.045, 0.5, 0.36, t * 0.14, 0xf2dca0, GLAS) for t in (-1, 1)]
        [b.dreh([[0.145, -0.025], [0.145, 0.025], [0.11, 0.028], [0.02, 0.03]], a, 0.145, t * 0.23, 0x1c1c1e, M['leder'], 16, rx=t * PI / 2) for a in (-0.33, 0.34) for t in (-1, 1)]

@bau('carworks', 5, (4,))
def carworks(b, s):
    b.hof(4.9, 0x8d857a, QUADER); b.s = dict(STIL[3], wand=0xc9b48e, zier=0xe6dcc6); halle(b, 4.3, 2.4, 1.8, 3, 0, -1.05); [b.tor(x, 0.2, 0.17, 0, 0.8, 1.2, 0x3f5a4c, offen=x > 0) for x in (-1.1, 1.1)]; b.schlot(-2.0, -2.1, 4.2, 0.22); b.sockel(1.2, 0.9, 0.2, 0, 0.3); b.koerper(1.2, 2.7, 0.9, 0, 0.2, 0.3); b.walm(1.2, 0.9, 0.45, 0, 2.9, 0.3); b.tuer(0, 0.2, 0.76, w=0.5); [b.fenster(t * 0.32, y, 0.76, 0, 0.3, 0.5) for t in (-1, 1) for y in (1.5, 2.3)]
    auto(b, -1.7, 1.75, 0.15, 0x7b1f1a); auto(b, -0.45, 1.8, -0.1, 0x223c5a); auto(b, 0.8, 1.75, 0.1, 0x2c4a34); b.kiste(1.9, 1.3, 0.4); b.kiste(1.95, 1.8, 0.34, ry=0.3)
    return [('dreh', 'z', (1.75, 0.95, 0.35), 3, zahn(0.36))]

@bau('bigpower', 5, (4,))
def bigpower(b, s):
    b.hof(4.9, 0x8d857a, QUADER); b.sockel(3.6, 2.5, 0.3, -0.4, -0.95); b.koerper(3.6, 2.9, 2.5, -0.4, 0.3, -0.95); b.walm(3.6, 2.5, 0.7, -0.4, 3.2, -0.95, first=0.0); [b.fenster(-1.75 + i * 0.67, 1.85, 0.3, 0, 0.36, 1.7, bogen=True) for i in range(5)]; [b.fenster(-1.75 + i * 0.67, 1.85, -2.2, PI, 0.36, 1.7, bogen=True) for i in range(5)]; b.tor(-0.4, 0.3, 0.31, 0, 0.5, 0.6)
    for z in (-1.9, -1.1): b.schlot(1.95, z, 5.8, 0.28, c=0xb9ac94)
    for i in range(3):
        x = -1.6 + i * 1.15; b.teil(0.6, 0.5); b.kasten(0.55, 0.6, 0.45, x, 0.4, 1.3, 0x5c666b, METALL, 0.03); [b.kasten(0.03, 0.5, 0.5, x + t * 0.09, 0.4, 1.3, 0x4c5156, METALL, 0.004) for t in (-2, -1, 1, 2)]; [b.dreh([[0.025, 0], [0.055, 0.05], [0.025, 0.1], [0.055, 0.15], [0.025, 0.2], [0.03, 0.28]], x + t * 0.17, 0.7, 1.3, 0xdfe6e2, 0, 8) for t in (-1, 0, 1)]
    for x in (-1.6, 1.7): b.gitter(0.5, 0.16, 3.0, x, 0.05, 2.0, 6); b.teil(0.9, 0.5); [b.stange(x - w, y, 2.0, x + w, y, 2.0, 0.025, EISEN, METALL) for w, y in ((0.6, 2.5), (0.45, 2.85))]
    [b.rohr([[-1.6 + 3.3 * t, y - 0.32 * math.sin(PI * t), 2.0 + q, 0.01] for t in np.linspace(0, 1, 11)], 0x22252a, METALL, 4) for y, q in ((2.5, 0.0), (2.85, 0.02))]; b.kessel(0.42, 1.2, 1.9, 0.4)
    return [('dreh', 'z', (1.0, 0.8, 0.6), 4, lambda q: q.rad(0.55, 0, 0, 0, sp=8, dick=0.07, c=0x4c5156))]

@bau('tradecentre', 5, (4,))
def tradecentre(b, s):
    b.hof(4.9, 0xb0a694, QUADER); b.sockel(4.1, 3.3, 0.4, 0, -0.55); b.koerper(4.1, 2.6, 3.3, 0, 0.4, -0.55); b.teil(0.6, 0, 3); b.kasten(4.2, 0.25, 3.4, 0, 3.1, -0.55, b.s['zier'], QUADER, 0.03); b.koerper(2.2, 1.0, 2.2, 0, 3.2, -0.55, ph=0.5); b.kuppel(1.05, 0, 4.2, -0.55); b.portikus(2.4, 2.1, 0, 0.4, 1.1, 6, 0.6); [b.tor(x, 0.4, 1.11, 0, 0.42, 1.05, 0x4a3524) for x in (-0.65, 0, 0.65)]
    [b.fenster(x, y, 1.1, 0, 0.3, 0.6, bogen=y > 2) for x in (-1.7, 1.7) for y in (1.1, 2.2)]; [b.fenster(t * 2.05, y, z, t * PI / 2, 0.3, 0.6, bogen=y > 2) for t in (-1, 1) for y in (1.1, 2.2) for z in (-1.7, -0.9, -0.1, 0.6)]; [b.fenster(x, y, -2.2, PI, 0.3, 0.6) for x in (-1.5, -0.5, 0.5, 1.5) for y in (1.1, 2.2)]; b.teil(0.9, 0.4); [b.dreh([[0.18, 0], [0.14, 0.3], [0.17, 0.33], [0.06, 0.5], [0.11, 0.75], [0.05, 0.92], [0.07, 1.0], [0.01, 1.07]], t * 1.9, 3.2, 0.95, 0x6f9a86, METALL, 12) for t in (-1, 1)]
    def globus(q): q.kugel(0.34, 0, 0, 0, 0x3a6a86, METALL); [q.rohr([[0.36 * math.cos(a) * math.cos(k), 0.36 * math.sin(a), 0.36 * math.cos(a) * math.sin(k), 0.012] for a in np.linspace(0, 2 * PI, 19)], 0xe0b548, METALL, 4, False) for k in (0, PI / 3, 2 * PI / 3)]
    return [('dreh', 'y', (0, 6.05, -0.55), 0.5, globus)]

@bau('parliament', 5, (4,))
def parliament(b, s):
    b.hof(4.9, 0xb0a694, QUADER); b.sockel(4.4, 1.9, 0.5, 0, -1.0); b.koerper(4.4, 2.2, 1.9, 0, 0.5, -1.0); b.walm(4.4, 1.9, 0.6, 0, 2.7, -1.0); b.sockel(1.9, 2.6, 0.5, 0, -0.6); b.koerper(1.9, 2.6, 2.6, 0, 0.5, -0.6, ecken=False); b.koerper(1.4, 0.75, 1.4, 0, 3.1, -0.8, ph=0.5); b.kuppel(0.78, 0, 3.85, -0.8); b.portikus(1.8, 2.0, 0, 0.5, 0.7, 6, 0.55); b.tor(0, 0.5, 0.71, 0, 0.6, 1.2, 0x4a3524)
    for t in (-1, 1): b.turm(0.8, 2.9, t * 2.0, -0.45, 0.4, 0.7); [b.fenster(t * x, y, -0.05, 0, 0.26, 0.55, bogen=y > 2) for x in (1.15, 1.5) for y in (1.15, 2.1)]; [b.fenster(t * x, y, -1.95, PI, 0.26, 0.55) for x in (0.5, 1.1, 1.7) for y in (1.15, 2.1)]; b.teil(0.85, 0.3); b.kasten(1.3, 0.12, 0.8, t * 1.5, 0.1, 1.55, 0x5d7a38, 0, 0.03); b.dreh([[0.26, 0], [0.3, 0.06], [0.05, 0.1]], t * 1.5, 0.15, 1.55, 0xb5aa96, QUADER, 16); b.kugel(0.2, t * 1.5, 0.36, 1.55, 0x4f7030, 0); b.banner(t * 0.78, 2.6, 0.72, 0, 0.26, 1.0)

@bau('arch', 4, (4,))
def arch(b, s):
    Z = 0xe0d5bd; b.hof(3.9, 0xb0a694, QUADER)
    for t in (-1, 1):
        b.teil(0.05); b.kasten(1.15, 0.5, 1.5, t * 1.15, 0.25, 0, 0xc4b9a4, QUADER, 0.04)
        for i in range(5): b.teil(0.1 + 0.08 * i, 0, 0); b.kasten(1.0, 0.5, 1.3, t * 1.15, 0.75 + i * 0.5, 0, b.ton(Z, 0.03), QUADER, 0.02, teil=(2, 1, 2))
        for u in (-1, 1): [(b.teil(0.45, 0.6, 3), b.dreh([[0.13, 0], [0.13, 0.07], [0.09, 0.12], [0.08, 1.95], [0.1, 2.0], [0.14, 2.1]], t * 1.15 + x, 0.5, u * 0.74, 0xece4d2, QUADER, 12)) for x in (-0.38, 0.38)]; b.teil(0.6, 0.5, 3); b.kasten(0.5, 0.8, 0.05, t * 1.15, 1.4, u * 0.66, 0xcabfa8, QUADER, 0.02); b.kugel(0.14, t * 1.15, 1.6, u * 0.68, 0xd6ccb4, QUADER); b.kasten(0.2, 0.4, 0.09, t * 1.15, 1.28, u * 0.68, 0xd6ccb4, QUADER, 0.04)
    n = 11
    for i in range(n): a = PI * (i + 0.5) / n; b.teil(0.55 + 0.015 * i, 0.7 if i == 5 else 0, 3); b.kasten(0.24, 0.3, 1.34, math.cos(a) * 0.76, 2.2 + math.sin(a) * 0.76, 0, b.ton(Z, 0.05), QUADER, 0.015, rz=a - PI / 2)
    b.teil(0.65); [b.netz([(t * 0.65, 2.3, u * 0.65), (t * 0.65, 3.25, u * 0.65), (0, 3.25, u * 0.65), (0, 3.05, u * 0.65), (t * 0.5, 2.8, u * 0.65)], [(0, 1, 2, 3, 4), (4, 3, 2, 1, 0)], Z, QUADER) for t in (-1, 1) for u in (-1, 1)]; b.teil(0.72, 0, 3); b.kasten(3.6, 0.18, 1.62, 0, 3.32, 0, 0xece4d2, QUADER, 0.03); b.teil(0.78); b.kasten(3.2, 0.85, 1.3, 0, 3.8, 0, Z, QUADER, 0.03); b.teil(0.85, 0.6, 3); b.kasten(3.4, 0.14, 1.5, 0, 4.28, 0, 0xece4d2, QUADER, 0.03); [b.kasten(1.9, 0.45, 0.04, 0, 3.8, u * 0.66, 0xc4b9a4, QUADER, 0.01) for u in (-1, 1)]
    def pferd(x): 
        with b.bei(x, 4.35, 0.25): b.dreh([[0.02, -0.3], [0.12, -0.2], [0.11, 0.15], [0.03, 0.27]], 0, 0.42, 0, KUPFER, METALL, 10, rx=PI / 2); b.rohr([[0, 0.48, 0.2, 0.08], [0, 0.72, 0.36, 0.055], [0, 0.74, 0.42, 0.05], [0, 0.63, 0.56, 0.03]], KUPFER, METALL, 7); [b.rohr([[t * 0.06, 0.36, z, 0.035], [t * 0.06, 0.18, z + k, 0.025], [t * 0.06, 0.0, z, 0.02]], KUPFER, METALL, 5) for t in (-1, 1) for z, k in ((0.17, 0.1 * (t > 0)), (-0.2, -0.05))]
    b.teil(0.92, 0.45); [pferd(x) for x in (-0.6, -0.2, 0.2, 0.6)]; b.kasten(0.6, 0.35, 0.4, 0, 4.7, -0.35, KUPFER, METALL, 0.05); [b.rad(0.24, t * 0.34, 4.62, -0.35, PI / 2, c=KUPFER, sp=6, dick=0.03) for t in (-1, 1)]; b.dreh([[0.12, 0], [0.09, 0.3], [0.12, 0.5], [0.04, 0.6], [0.08, 0.72], [0.01, 0.82]], 0, 4.8, -0.35, KUPFER, METALL, 10); b.banner(-1.15, 3.1, 0.82, 0, 0.36, 1.1); b.banner(1.15, 3.1, 0.82, 0, 0.36, 1.1)


# ---------- Ausgabe ----------
def main():
    A = lib.argumente(); nur = '--schau' in A; name = [a for a in A if not a.startswith('--')][0]; s, stile, fn = BAU[name]; lib.leer(); O = []; zahl = {}
    for st in stile:
        for stufe, fein in (('a', True), ('b', False)):
            b = Haus(sum(map(ord, name)) + st, fein, st); teile = fn(b, st) or []; o = b.objekt(f'{st}_{stufe}'); lib.verschatte(o, 0.8, 24 if fein else 16); lib.verwittere(o, 0.35 if st < 3 else 0.12, 0.32); zahl[o.name] = lib.dreiecke(o)
            o['rauch'] = json.dumps([[round(float(v), 3) for v in r] for r in b.rauch]); O.append(o)
            if not fein: continue
            for i, (art, achse, ort, tempo, mach) in enumerate(teile):
                q = Haus(7 + i, True, st); q.teil(0.95, 0.5); mach(q); t = q.objekt(f'{st}_t{i}'); lib.verschatte(t, 0.4, 16, boden=False); t.location = (ort[0], -ort[2], ort[1]); t['bewegt'] = json.dumps([art, achse, tempo]); O.append(t); zahl[t.name] = lib.dreiecke(t)
    if not nur: pfad = os.path.join(lib.MODELLE, 'gebaeude', name + '.glb'); gr = lib.ausgeben(O, pfad); lib.melden('modell', name, netze=len(O), dreiecke=zahl, bytes=gr, bewegt=sum('_t' in o.name for o in O))
    # Rundumschau: jeder Stil aus vier Richtungen
    for o in O: lib.bekleide(o); o.hide_render = True
    bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 12; P = []; h = max(max((o.matrix_world @ v.co).z for o in O for v in o.data.vertices), 1.5)
    for st in stile:
        for o in O: o.hide_render = not (o.name == f'{st}_a' or o.name.startswith(f'{st}_t'))
        for k in range(4): P.append(lib.schau((0, h * 0.42, 0), max(s * 2.35, h * 2.1) * 1.55, 0.55 + k * PI / 2, 0.42, os.path.join(lib.BILDER, 'buildings', f'_{name}_{st}{k}.png'), 340, 300, 68))
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 4)
    if not nur:
        for o in O: o.hide_render = False; o.location.x += stile.index(int(o.name[0])) * (s + 1.5); o.location.y += (s + 1.5) if o.name.endswith('_b') else 0
        haus.sichern(os.path.join(lib.QUELLEN, 'buildings', name + '.blend'))


main()
