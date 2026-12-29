"""Landschaftsobjekte: Felsen, Klippen, Baumstümpfe, gefallene Stämme, Silbermine, Vorratskiste, Schatztruhe, Wegweiser.

Aufruf: blender -b --factory-startup -P tools/blender/generate_landscape.py -- [felsen] [holz] [mine] [dinge]
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, Bau

GRAU, WARM = 0xc9c3b8, 0xd6ccba


def fertig(b, name, ziel=None, fern=None, moos=0.0, schmutz=0.3, weite=0.5, winkel=38):
    """Vereinfachen, Verschattung backen, altern lassen; liefert Nah- und Fernstufe"""
    o = b.objekt(name + '_a', winkel)
    if ziel and ziel < lib.dreiecke(o): k = lib.stufe(o, ziel, 'k'); bpy.data.objects.remove(o); o = k; o.name = name + '_a'
    lib.verschatte(o, weite, 32); lib.verwittere(o, moos, schmutz)
    return [o, lib.stufe(o, fern or max(40, lib.dreiecke(o) // 5), name + '_b')]


def felsen():
    O = []
    for g in range(5):  # Gruppen aus einem Hauptbrocken und Absplitterungen
        b = Bau(100 + g); R = b.R; b.fels(0.46, 0, 0.1, 0, GRAU, sy=[0.72, 0.95, 0.55, 1.2, 0.8][g], stufe=4, schnitte=8 + g * 2, wild=0.3)
        for i in range([1, 2, 4, 2, 5][g]): a = R.uniform(0, 6.28); q = R.uniform(0.08, 0.22); b.fels(q, math.cos(a) * (0.42 + q * 0.5), q * 0.15, math.sin(a) * (0.42 + q * 0.5), [GRAU, WARM][i % 2], sy=0.8, stufe=3, schnitte=7)
        O += fertig(b, f'fels_{g}', 620, 110, moos=0.75)
    for g in range(3):  # Klippen: geschichtete, steil gebrochene Wände
        b = Bau(140 + g); R = b.R
        # Schichtpakete: kantige, schräg gestellte Platten, nach hinten gestaffelt
        for lage in range(3):
            for i in range(5 - lage):
                h = [0.62, 1.05, 1.5][lage] * R.uniform(0.85, 1.15); w = R.uniform(0.55, 0.8); x = -1.15 + lage * 0.28 + i * 0.56 + R.uniform(-0.1, 0.1); z = 0.32 - lage * 0.34 + R.uniform(-0.08, 0.08)
                V, F = lib._fase(np.array([w, h, 0.62]) / 2, 0.05, (3, 4, 2)); V = V + np.stack([lib.rausch(V + R.uniform(0, 60), 1.9, k) for k in range(3)], 1) * [0.09, 0.07, 0.10]
                for _ in range(5): n = R.normal(size=3) * [1, 0.7, 1]; n /= np.linalg.norm(n); q = V @ n - np.abs(V @ n).max() * R.uniform(0.62, 0.85); V = V - np.where(q > 0, q, 0)[:, None] * n
                with b.bei(x, h * 0.42 - 0.1, z, R.uniform(-0.35, 0.35), R.uniform(-0.16, 0.02), 0.13 + R.uniform(-0.05, 0.05)): b.netz(V, F, b.ton(GRAU, 0.1), M['fels'])
        for i in range(9): q = R.uniform(0.09, 0.24); b.fels(q, R.uniform(-1.5, 1.5), q * 0.2, R.uniform(0.45, 0.95), b.ton(WARM, 0.08), stufe=2, schnitte=6)
        O += fertig(b, f'klippe_{g}', 1900, 330, moos=0.9, weite=0.9)
    b = Bau(160); R = b.R  # Kiesbett
    for i in range(26): a = R.uniform(0, 6.28); d = R.random() ** 0.6 * 0.6; q = R.uniform(0.025, 0.085); b.fels(q, math.cos(a) * d, q * 0.2, math.sin(a) * d, b.ton([GRAU, WARM, 0xb3aa9c][i % 3], 0.14), sy=0.6, stufe=2, schnitte=2, wild=0.15)
    return O + fertig(b, 'kies_0', 900, 200, schmutz=0.15)


def pilz(b, x, z, h, r, c):
    b.dreh([[0.3 * r, 0], [0.24 * r, h * 0.5], [0.22 * r, h]], x, 0, z, 0xe6dcc6, 0, 6, rx=b.r(-0.2, 0.2)); b.dreh([[0.12 * r, 0.05 * r], [r * 0.92, -0.04 * r], [r, 0.12 * r], [r * 0.72, 0.5 * r], [0.003, 0.72 * r]], x, h, z, c, 0, 9)


def holz():
    O = []; BO, HO = M['borke_eiche'], M['holz']
    for g in range(3):
        b = Bau(200 + g); R = b.R; r0 = [0.17, 0.2, 0.145][g]; h = [0.26, 0.2, 0.36][g]; n = 18
        w = np.arange(n) / n * 6.283; buckel = 1 + 0.16 * np.sin(w * 3 + g) + 0.07 * np.sin(w * 7 + 2 * g); V, F = [], []
        for y, k in ((-0.1, 1.75), (0.0, 1.42), (0.07, 1.14), (h * 0.65, 1.0), (h, 0.97)): V.append(np.stack([np.cos(w) * r0 * k * (1 + (buckel - 1) * (2 - y / h)), np.full(n, y) + (np.sin(w * 2 + g) * 0.012 if y == h else 0), np.sin(w) * r0 * k * (1 + (buckel - 1) * (2 - y / h))], 1))
        for i in range(4): F += [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for k in range(n)]
        b.netz(np.concatenate(V), F, b.ton(0x8d765a, 0.05), BO); top = V[-1]
        # Schnittfläche mit Jahresringen
        rings = [1.0, 0.93, 0.78, 0.6, 0.42, 0.24, 0.08]; P = np.concatenate([top * [k, 1, k] + [0, 0.004 * (1 - k), 0] for k in rings]); C = np.concatenate([np.tile(lib.farbe(c), (n, 1)) for c in (0x6e573c, 0xdcbb86, 0xc49c62, 0xdfbf8b, 0xc19659, 0xd8b47c, 0xa87c48)])
        b.netz(P, [(i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n) for i in range(6) for k in range(n)] + [tuple(6 * n + k for k in range(n))[::-1]], C, HO)
        b.netz(np.array([top[3], top[4], top[5], top[3] + [0.01, 0.09, 0], top[4] + [0, 0.15, 0.005], top[5] + [0, 0.06, 0.01]]), [(0, 1, 4, 3), (1, 2, 5, 4), (3, 4, 1, 0), (4, 5, 2, 1)], 0xcfa871, HO, False)  # Bruchleiste
        for i in range(7): a = i * 0.9 + R.uniform(-0.2, 0.2); q = R.uniform(0.34, 0.52); b.rohr([[math.cos(a) * r0 * 0.7, 0.1, math.sin(a) * r0 * 0.7, 0.07], [math.cos(a) * q * 0.62, 0.035, math.sin(a) * q * 0.62, 0.05], [math.cos(a + 0.15) * q, -0.06, math.sin(a + 0.15) * q, 0.015]], 0x84705a, BO, 6, False)
        for i in range(12): a = R.uniform(0, 6.28); d = R.uniform(0.26, 0.6); b.kasten(0.07, 0.012, 0.04, math.cos(a) * d, 0.018, math.sin(a) * d, b.ton(0xd8b57c, 0.12), HO, 0, rx=R.uniform(-0.4, 0.4), ry=R.uniform(0, 6), rz=R.uniform(-0.4, 0.4))
        if g == 1:
            for i in range(5): pilz(b, -0.3 + i * 0.06, 0.22 + 0.05 * math.sin(i * 2), 0.05 + 0.03 * R.random(), 0.028, 0xb5793f)
        O += fertig(b, f'stumpf_{g}', 560, 120, moos=0.0, weite=0.35)
    for g in range(3):
        b = Bau(230 + g); R = b.R; L = [2.3, 1.8, 2.7][g]; n = 11; xs = np.linspace(-L / 2, L / 2, n); r = np.linspace(0.19, 0.10, n) * (1 + 0.07 * np.sin(xs * 5 + g)); y = r * 0.72 + 0.02 * np.sin(xs * 3); z = 0.07 * np.sin(xs * 1.4 + g)
        b.rohr(np.stack([xs, y, z, r], 1), b.ton(0x877156, 0.05), M[['borke_eiche', 'borke_kiefer', 'borke_birke'][g]], 14, False); b.dreh([[0.001, 0], [0.08, 0.004], [0.13, 0.002], [r[0] * 0.99, -0.02]][::-1], xs[0], y[0], z[0], 0xcfa873, HO, 14, rz=math.pi / 2)
        for i in range(5): t = R.uniform(0.25, 0.95); k = int(t * (n - 1)); a = R.uniform(-1.2, 1.2); q = R.uniform(0.25, 0.55); d = np.array([0.45, math.cos(a), math.sin(a)]); p = np.array([xs[k], y[k], z[k]]); b.rohr([[*p, 0.05], [*(p + d * q * 0.55 + [0, 0, 0.03]), 0.034], [*(p + d * q), 0.01]], 0x7d6a51, M[['borke_eiche', 'borke_kiefer', 'borke_birke'][g]], 6, False)
        # Moospolster folgen dem Rücken, Pilze sitzen im Windschatten
        for i in range(12): k = R.integers(0, n - 1); b.fels(R.uniform(0.05, 0.12), xs[k] + R.uniform(-0.1, 0.1), y[k] + r[k] * 0.86, z[k] + R.uniform(-0.05, 0.05), b.ton(0x5d7a30, 0.2), M['wolle'], 0.35, 2, 1, 0.3)
        for i in range(9): pilz(b, R.uniform(-L * 0.4, L * 0.35), 0.24 + R.uniform(0, 0.16), R.uniform(0.05, 0.11), R.uniform(0.026, 0.05), [0xb98a55, 0xa8402c, 0xc7a071][i % 3])
        if g != 1:
            for i in range(6): k = 1 + i; b.dreh([[0.004, 0], [0.075, 0.004], [0.07, 0.022], [0.004, 0.03]], xs[k], y[k] + 0.02, z[k] + r[k] * 0.9, b.ton(0xc79a62, 0.15), 0, 9, rx=0.15)  # Zunderschwamm
        O += fertig(b, f'stamm_{g}', 1500, 260, moos=0.0, weite=0.4)
    return O


def mine():
    O = []; H, E, Q = M['holz'], M['metall'], M['fels']
    for g in range(3):
        b = Bau(300 + g); R = b.R; L = [(0, 0.38, -0.42, 0.98, 1.05), (-0.78, 0.2, -0.12, 0.66, 1.0), (0.80, 0.2, -0.18, 0.62, 1.1), (-0.36, 0.72, -0.5, 0.55, 1.1), (0.42, 0.62, -0.56, 0.58, 1.0), (0, 0.98, -0.12, 0.42, 0.7), (-1.05, 0.05, 0.38, 0.36, 0.8), (1.06, 0.05, 0.42, 0.34, 0.8), (-0.62, 0.42, 0.2, 0.34, 1.2), (0.62, 0.42, 0.2, 0.34, 1.2)]
        for i, (x, y, z, r, sy) in enumerate(L): j = lambda q: q * R.uniform(0.85, 1.15); b.fels(j(r), x + R.uniform(-0.07, 0.07), j(y), z, b.ton([0xa9a093, 0x978d80, 0xb4aa9b][i % 3], 0.06), Q, sy, 4, 12, 0.26)
        o = b.objekt('k'); k = lib.stufe(o, 2100, 'k2'); bpy.data.objects.remove(o)
        P = lib.orte(k.data); N = lib.richtungen(k.data); sicht = np.flatnonzero((N[:, 1] > -0.1) & (N[:, 2] > -0.4) & (P[:, 1] > 0.25) & ~((abs(P[:, 0]) < 0.42) & (P[:, 1] < 1.0)))
        a = Bau(320 + g)  # Erzadern: Nester heller Kristalle, die aus dem Fels brechen
        for q in R.choice(sicht, 9, False):
            for _ in range(5): p = P[q] + R.normal(size=3) * 0.07 * (1 - abs(N[q])); d = N[q] + R.normal(size=3) * 0.45; d /= np.linalg.norm(d); l = R.uniform(0.05, 0.13); a.rohr([[*(p - d * 0.04), l * 0.34], [*(p + d * l * 0.6), l * 0.3], [*(p + d * l), 0.004]], a.ton(0xe6ebf2, 0.08), E, 5, False)
        # Stollen mit Tiefe, Türstock, Kappe, Verzug
        T = 0.92; a.kasten(0.62, 0.76, 0.02, 0, 0.36, 0.42, 0x050403, 0, 0)
        for s in (-1, 1): a.flaeche([s * 0.31, 0, T], [s * 0.31, 0, 0.42], [s * 0.27, 0.76, 0.42], [s * 0.27, 0.76, T], 0x2a231c, Q) if s < 0 else a.flaeche([0.31, 0, 0.42], [0.31, 0, T], [0.27, 0.76, T], [0.27, 0.76, 0.42], 0x2a231c, Q)
        for z in (T, T - 0.3):
            for s in (-1, 1): a.rohr([[s * 0.36, -0.12, z, 0.066], [s * 0.335, 0.4, z, 0.06], [s * 0.30, 0.82, z, 0.058]], a.ton(0x86643f, 0.08), H, 9)
            a.rohr([[-0.5, 0.84, z, 0.062], [0, 0.865, z, 0.068], [0.5, 0.835, z, 0.06]], a.ton(0x7a5937, 0.08), H, 9)
        for i in range(6): a.kasten(0.15, 0.028, 0.44, -0.4 + i * 0.16, 0.925 + 0.006 * (i % 2), T - 0.13, a.ton(0x94704a, 0.12), H, 0.008, ry=R.uniform(-0.05, 0.05))
        for s in (-1, 1): a.rohr([[s * 0.31, 0.62, T + 0.03, 0.026], [s * 0.13, 0.82, T + 0.03, 0.026]], 0x7a5937, H, 6)
        a.rohr([[0.27, 0.79, T + 0.05, 0.007], [0.27, 0.7, T + 0.09, 0.007]], 0x4c4a46, E, 4); a.kasten(0.07, 0.1, 0.07, 0.27, 0.64, T + 0.09, 0xffd27a, lib.GLAS, 0.01); a.dreh([[0.055, 0], [0.055, 0.012], [0.01, 0.05]], 0.27, 0.69, T + 0.09, 0x4c4a46, E, 6)
        # Gleis mit gekrümmter Spur, Hunt mit Rädern und Erz
        for i in range(8): a.kasten(0.44, 0.04, 0.075, R.uniform(-0.015, 0.015), 0.02, 0.6 + i * 0.145, a.ton(0x634a31, 0.15), H, 0.01, ry=R.uniform(-0.08, 0.08))
        for s in (-1, 1): a.kasten(0.022, 0.035, 1.12, s * 0.13, 0.058, 1.1, 0x8b8178, E, 0.006)
        with a.bei(0, 0, [1.3, 1.18, 1.36][g], 0.03):
            for s in (-1, 1):
                a.netz([[s * 0.13, 0.13, -0.17], [s * 0.13, 0.13, 0.17], [s * 0.19, 0.38, 0.22], [s * 0.19, 0.38, -0.22]], [(0, 1, 2, 3), (3, 2, 1, 0)], 0x7f5c39, M['bretter'], False); a.netz([[-0.13, 0.13, s * 0.17], [0.13, 0.13, s * 0.17], [0.19, 0.38, s * 0.22], [-0.19, 0.38, s * 0.22]], [(0, 1, 2, 3), (3, 2, 1, 0)], 0x86633e, M['bretter'], False)
                a.kasten(0.03, 0.03, 0.48, s * 0.195, 0.385, 0, 0x57524c, E, 0.006); a.kasten(0.42, 0.03, 0.03, 0, 0.385, s * 0.225, 0x57524c, E, 0.006)
                for z in (-0.12, 0.12): a.dreh([[0.012, -0.02], [0.06, -0.018], [0.068, 0], [0.056, 0.012], [0.012, 0.016]], s * 0.13, 0.115, z, 0x6a635b, E, 12, rz=math.pi / 2)
            a.kasten(0.24, 0.035, 0.32, 0, 0.135, 0, 0x5b4129, H, 0.008)
            for i in range(13): a.fels(R.uniform(0.05, 0.085), R.uniform(-0.12, 0.12), 0.37 + R.uniform(-0.03, 0.05), R.uniform(-0.15, 0.15), a.ton(0xdfe4ea if i % 3 else 0x8b8275, 0.08), E if i % 3 else Q, 0.8, 1, 4)
        # Halde, Spitzhacke, Schaufel, Eimer; je Gestalt anders verteilt
        m = [1, -1, 1][g]
        for i in range(24): d = R.random() ** 0.7 * 0.36; w = R.uniform(0, 6.28); q = R.uniform(0.04, 0.11); a.fels(q, m * 0.78 + math.cos(w) * d, 0.02 + (0.36 - d) * 0.5, 1.02 + math.sin(w) * d * 0.8, a.ton(0x9c9285 if i % 5 else 0xdfe4ea, 0.12), Q if i % 5 else E, 0.8, 2, 5)
        a.rohr([[-m * 0.62, 0.0, 1.12, 0.018], [-m * 0.5, 0.72, 0.93, 0.015]], 0x9a7850, H, 7); a.rohr([[-m * 0.70, 0.66, 0.84, 0.006], [-m * 0.6, 0.735, 0.88, 0.017], [-m * 0.5, 0.75, 0.93, 0.024], [-m * 0.4, 0.735, 0.98, 0.017], [-m * 0.3, 0.66, 1.02, 0.006]], 0x77716a, E, 6)
        a.dreh([[0.075, 0], [0.095, 0.15], [0.085, 0.15], [0.068, 0.02], [0.002, 0.02]], -m * 0.72, 0, 1.2, 0x8a6844, M['bretter'], 12); a.dreh([[0.09, 0], [0.098, 0.01], [0.09, 0.02]], -m * 0.72, 0.1, 1.2, 0x55514c, E, 12)
        if g == 2:  # Haspel über dem Schacht
            for s in (-1, 1): a.rohr([[s * 0.24 - 0.85, 0.1, 0.62, 0.03], [s * 0.05 - 0.85, 0.72, 0.62, 0.026]], 0x7a5937, H, 6)
            a.rohr([[-0.85, 0.68, 0.4, 0.045], [-0.85, 0.68, 0.84, 0.045]], 0x94704a, H, 9)
        h = a.objekt('h'); bpy.ops.object.select_all(action='DESELECT'); k.select_set(True); h.select_set(True); bpy.context.view_layer.objects.active = k; bpy.ops.object.join(); k.name = f'mine_{g}_a'
        lib.verschatte(k, 0.7, 48); lib.verwittere(k, 0.6, 0.35); O += [k, lib.stufe(k, 1500, f'mine_{g}_b')]
    return O


def dinge():
    O = []; H, E, S = M['holz'], M['metall'], M['stroh']
    b = Bau(400)  # Vorratskiste
    for i in range(3):
        for (x, z, w, d) in ((0, 0.27, 0.56, 0.03), (0, -0.27, 0.56, 0.03), (0.27, 0, 0.03, 0.51), (-0.27, 0, 0.03, 0.51)): b.kasten(w, 0.14, d, x, 0.09 + i * 0.152, z, b.ton(0x9c7746, 0.1), H, 0.01, krumm=0.004)
    for x in (-0.27, 0.27):
        for z in (-0.29, 0.29): b.kasten(0.09, 0.5, 0.035, x, 0.25, z, b.ton(0x6b4a2a, 0.1), H, 0.01)
        for y in (0.08, 0.25, 0.42):
            for z in (-0.309, 0.309): b.dreh([[0.012, -0.006], [0.012, 0.004], [0.002, 0.008]], x, y, z, 0x4d4a45, E, 6, rx=math.copysign(math.pi / 2, z))
    for i in range(4): b.kasten(0.14, 0.035, 0.6, -0.225 + i * 0.15, 0.495, 0, b.ton(0xa27d4b, 0.12), H, 0.01, krumm=0.004)
    for z in (-0.12, 0.13): b.rohr([[-0.30, 0.0, z, 0.013], [-0.305, 0.25, z, 0.013], [-0.295, 0.522, z, 0.013], [0, 0.527, z + 0.01, 0.013], [0.295, 0.522, z, 0.013], [0.305, 0.25, z, 0.013], [0.30, 0, z, 0.013]], 0xb9a37a, S, 6)
    O += fertig(b, 'kiste_0', None, 160, weite=0.4)
    b = Bau(410)  # Schatztruhe mit gewölbtem Deckel, Beschlägen und Münzen im Spalt
    b.kasten(0.6, 0.3, 0.42, 0, 0.17, 0, 0x7d5430, M['bretter'], 0.02, teil=(3, 1, 2))
    w = np.linspace(0, math.pi, 9)
    for i in range(8):
        P = [(math.cos(a) * 0.215, math.sin(a) * 0.19 + 0.345) for a in (w[i], w[i + 1])]; b.flaeche([0.3, P[0][1], P[0][0]], [-0.3, P[0][1], P[0][0]], [-0.3, P[1][1], P[1][0]], [0.3, P[1][1], P[1][0]], b.ton(0x8a5e34, 0.1), M['bretter'], 3, 1)
    for s in (-1, 1): b.netz([[s * 0.3, math.sin(a) * 0.19 + 0.345, math.cos(a) * 0.215] for a in w], [tuple(range(9))[::s]], 0x7a522d, M['bretter'], False)
    for x in (-0.24, 0, 0.24):
        b.kasten(0.05, 0.32, 0.45, x, 0.17, 0, 0xc79a3c, E, 0.01)
        for i in range(8): b.netz([[x + s * 0.025, math.sin(a) * 0.202 + 0.345, math.cos(a) * 0.228] for a in (w[i], w[i + 1]) for s in (1, -1)], [(0, 1, 3, 2)], 0xc79a3c, E, False)
    b.kasten(0.12, 0.14, 0.04, 0, 0.32, 0.23, 0xe0b850, E, 0.018); b.kasten(0.016, 0.045, 0.01, 0, 0.30, 0.252, 0x1a1510, 0, 0)
    for s in (-1, 1): b.rohr([[s * 0.305, 0.25, -0.07, 0.011], [s * 0.345, 0.2, -0.05, 0.011], [s * 0.345, 0.2, 0.05, 0.011], [s * 0.305, 0.25, 0.07, 0.011]], 0x57524c, E, 6)
    for i in range(16): a = b.r(0, 6.28); d = b.r(0.33, 0.52); b.dreh([[0.028, 0], [0.028, 0.008], [0.002, 0.009]], math.cos(a) * d, 0.005, abs(math.sin(a)) * d * 0.9, 0xe9c04f, E, 8, rx=b.r(-0.3, 0.3), rz=b.r(-0.3, 0.3))
    O += fertig(b, 'truhe_0', None, 200, weite=0.4)
    b = Bau(420); R = b.R  # Handelsplatz: Steinkreis, Wegweiser, Feuerstelle
    for i in range(12): a = i / 12 * 6.283; r = 0.17 + (i % 3) * 0.05; b.fels(r, math.sin(a) * 1.45, 0.05, math.cos(a) * 1.45, b.ton(0xb5aa94, 0.1), sy=0.8, stufe=3, schnitte=9)
    b.rohr([[0, -0.2, 0, 0.078], [0.012, 0.6, 0, 0.066], [0, 1.35, 0.012, 0.058], [0.005, 1.9, 0.005, 0.05]], 0x6f5135, H, 10)
    for y, ry, w, c in ((1.62, 0.06, 1, 0xa87f4c), (1.30, 0.42, -1, 0x96703f), (1.0, -0.5, 1, 0x9f7845)):
        with b.bei(0, y, 0, ry): b.netz([[*p, z] for z in (0.055, 0.095) for p in ((-0.18 * w, -0.1), (0.52 * w, -0.1), (0.68 * w, 0.0), (0.52 * w, 0.1), (-0.18 * w, 0.1))], [((0, 1, 2, 3, 4) if w < 0 else (4, 3, 2, 1, 0)), ((9, 8, 7, 6, 5) if w < 0 else (5, 6, 7, 8, 9))] + [((i, i + 5, (i + 1) % 5 + 5, (i + 1) % 5) if w < 0 else (i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5)) for i in range(5)], b.ton(c, 0.08), H, False)
    b.dreh([[0.002, 0.03], [0.09, 0.022], [0.11, 0.0], [0.11, -0.02]][::-1], 0.3, 1.62, 0.1, 0xe0b850, E, 16, rx=math.pi / 2)
    for i in range(7): a = i / 7 * 6.283; b.fels(0.07, 0.62 + math.cos(a) * 0.19, 0.03, 0.55 + math.sin(a) * 0.19, 0x8d857a, stufe=2, schnitte=5)
    for i in range(4): a = i * 0.8; b.rohr([[0.62 - math.cos(a) * 0.15, 0.03, 0.55 - math.sin(a) * 0.15, 0.022], [0.62 + math.cos(a) * 0.15, 0.09, 0.55 + math.sin(a) * 0.15, 0.018]], 0x2b2420, M['borke_eiche'], 6)
    return O + fertig(b, 'handelsplatz_0', 3600, 700, moos=0.6)


GRUPPEN = dict(felsen=felsen, holz=holz, mine=mine, dinge=dinge)
if __name__ == '__main__':
    for n in lib.argumente() or list(GRUPPEN):
        lib.leer(); O = GRUPPEN[n](); pfad = os.path.join(lib.MODELLE, 'landschaft', n + '.glb'); tri = {o.name: lib.dreiecke(o) for o in O}; gr = lib.ausgeben(O, pfad); nah = [o for o in O if o.name.endswith('_a')]; k = len(nah); br = {'felsen': 2.6, 'holz': 2.4, 'mine': 3.4, 'dinge': 2.4}[n]; sp = min(k, 5 if n == 'felsen' else 3)
        for o in O:
            i = nah.index(o) if o in nah else -1; o.location = ((i % sp - (sp - 1) / 2) * br, (i // sp) * br, 0) if i >= 0 else (0, 400, 0)
            if i >= 0: lib.bekleide(o)
        lib.sichern(os.path.join(lib.QUELLEN, 'props', n + '.blend')); lib.studio(); bpy.context.scene.cycles.samples = 10; V = os.path.join(lib.BILDER, 'landschaft'); R = math.ceil(k / sp)
        lib.tafel([lib.schau((0, 0.3, -(R - 1) * br / 2), sp * br * 1.55 + 1, 0.15, 0.5, V + f'/_{n}.png', 1000, 560, 55)], V + f'/{n}.jpg', 1)
        lib.melden('landschaft', n, datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=k)
