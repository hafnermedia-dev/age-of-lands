"""Öffentliche Dienste: Feuerwache mit Steigerturm, zwei Toren, Spritzenwagen, Leitern und Löscheimern.

Aufruf: blender -b --factory-startup -P tools/blender/generate_amt.py -- <gebäude> [--schau]
Baukasten und Ausgabe stammen aus generate_zier.py und dessen Vorgängern.
"""
import os
_dort = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_dort, 'generate_zier.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_dort, 'generate_zier.py'), 'exec'))

ROT, MESSING = 0xa02c20, 0xb8923f


def leiter(b, x0, y0, z0, x1, y1, z1, br=0.09, n=9):
    """Leiter zwischen zwei Punkten, Sprossen quer in x- oder z-Richtung"""
    quer = (0, br) if abs(x1 - x0) > abs(z1 - z0) else (br, 0); b.teil(0.8, 0.35)
    for t in (-1, 1): b.stange(x0 + quer[0] * t, y0, z0 + quer[1] * t, x1 + quer[0] * t, y1, z1 + quer[1] * t, 0.013, 0x9a7446)
    for i in range(1, n if b.fein else 4):
        k = i / (n if b.fein else 4); x, y, z = x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k; b.stange(x - quer[0], y, z - quer[1], x + quer[0], y, z + quer[1], 0.009, 0x8a6238)


def eimer(b, x, y, z, r=0.055):
    b.teil(0.85, 0.35); b.dreh([[r * 0.75, 0], [r, r * 2], [r * 0.9, r * 2], [r * 0.7, 0.01], [0.001, 0.01]], x, y, z, ROT, HOLZ, 9); b.dreh([[r * 0.93, r * 1.2], [r * 0.98, r * 1.4]], x, y, z, 0x2f3234, METALL, 9)


def spritze(b, x, z, ry):
    """Handdruckspritze auf vier Rädern: roter Kasten, Messingkessel, Pumpbalken, Schlauchrolle"""
    with b.bei(x, 0.05, z, ry):
        b.teil(0.6); [b.rad(0.15 if q > 0 else 0.12, t * 0.23, 0.15 if q > 0 else 0.12, q * 0.27, PI / 2, 0, 0x5d3a22, 8, 0.035) for t in (-1, 1) for q in (-1, 1)]; [b.stange(-0.23, h, q, 0.23, h, q, 0.018, 0x2f3234, METALL) for q, h in ((-0.27, 0.12), (0.27, 0.15))]
        b.teil(0.75, 0.4); b.kasten(0.34, 0.2, 0.74, 0, 0.32, 0, ROT, HOLZ, 0.02); [b.kasten(0.36, 0.025, 0.76, 0, y, 0, MESSING, METALL, 0.004) for y in (0.24, 0.415)]
        b.teil(0.85, 0.4); b.dreh([[0.1, 0], [0.11, 0.04], [0.11, 0.17], [0.08, 0.25], [0.02, 0.29], [0.001, 0.29]], 0, 0.42, 0.06, MESSING, METALL, 14)
        b.stange(0, 0.42, -0.14, 0, 0.72, -0.14, 0.018, 0x2f3234, METALL); b.stange(0, 0.74, -0.52, 0, 0.7, 0.26, 0.016, 0x2f3234, METALL); [b.stange(-0.24, h, q, 0.24, h, q, 0.014, 0x9a7446) for q, h in ((-0.52, 0.74), (0.26, 0.7))]
        b.teil(0.92, 0.3); [b.dreh([[r, -0.02], [r + 0.02, 0], [r, 0.02], [r - 0.02, 0], [r, -0.02]], 0, 0.45 + i * 0.035, 0.28, 0x8f7a58, SACK, 12) for i, r in enumerate((0.09, 0.085, 0.075))]; b.stange(0, 0.2, 0.4, 0, 0.1, 0.78, 0.016, 0x7a5a38); b.stange(-0.1, 0.1, 0.78, 0.1, 0.1, 0.78, 0.013, 0x7a5a38)


@bau('feuerwache', 3, (1, 3))
def feuerwache(b, s, v):
    b.hof(2.92, PFLASTER, QUADER if s > 1 else BRUCH); b.sockel(1.95, 1.5, 0.12, 0.4, -0.55); h = 1.3
    b.koerper(1.95, h, 1.5, 0.4, 0.12, -0.55, giebel=0.75, quer=True); b.sattel(1.95, 1.5, 0.75, 0.4, 0.12 + h, -0.55, True)
    # Zwei Tore für den Spritzenwagen, eines steht offen
    b.tor(-0.05, 0.12, 0.21, 0, 0.72, 0.98, ROT); b.tor(0.86, 0.12, 0.21, 0, 0.72, 0.98, ROT, True)
    [b.fenster(1.375, 0.8, z, PI / 2, 0.24, 0.4) for z in (-0.95, -0.3)]; [b.fenster(x, 0.8, -1.3, PI, 0.24, 0.4) for x in (-0.2, 0.4, 1.0)]
    # Steigerturm mit Glocke, darin trocknen die Schläuche
    b.koerper(0.78, 2.35, 0.78, -0.98, 0.05, -0.72, wand=STEINE if s < 2 else None, wm=BRUCH if s < 2 else None); y = 2.4; b.teil(0.65); b.kasten(0.92, 0.08, 0.92, -0.98, y + 0.04, -0.72, KANTE, QUADER, 0.02)
    b.teil(0.7, 0.4); [b.kasten(0.09, 0.52, 0.09, -0.98 + a * 0.33, y + 0.34, -0.72 + c * 0.33, BALKEN, HOLZ, 0.01) for a in (-1, 1) for c in (-1, 1)]; [b.kasten(0.72 if q else 0.05, 0.05, 0.05 if q else 0.72, -0.98 + (0 if q else t * 0.33), y + 0.24, -0.72 + (t * 0.33 if q else 0), BALKEN, HOLZ, 0.006) for t in (-1, 1) for q in (0, 1)]
    b.teil(0.85, 0.4); b.dreh([[0.15, 0], [0.13, 0.05], [0.09, 0.14], [0.07, 0.2], [0.001, 0.22]], -0.98, y + 0.27, -0.72, MESSING, METALL, 14); b.stange(-1.3, y + 0.52, -0.72, -0.66, y + 0.52, -0.72, 0.02, BALKEN); b.walm(0.86, 0.86, 0.5, -0.98, y + 0.6, -0.72, 0.12, 0.8, 0.02)
    b.tuer(-0.98, 0.08, -0.33, w=0.34, h=0.72, c=0x3e4c5c); [b.fenster(-0.98, yy, -0.33, 0, 0.18, 0.3) for yy in (1.35, 1.95)]; [b.fenster(-1.37, yy, -0.72, -PI / 2, 0.18, 0.3) for yy in (0.9, 1.7)]; [b.fenster(-0.98, yy, -1.11, PI, 0.18, 0.3) for yy in (0.9, 1.7)]
    schild(b, 0.4, 1.38, 0.23, 0, 0.14); laterne(b, -0.52, 1.16, 0.21)
    # Leitern an der Längswand, Eimer auf dem Bord, Spritze und Löschwasser im Hof
    leiter(b, 1.46, 0.08, 0.12, 1.4, 1.5, -0.95); b.teil(0.75, 0.3); b.kasten(0.7, 0.03, 0.12, -0.98, 0.52, 0.98, 0x7a5a38, HOLZ, 0.006); [b.stange(-0.98 + t * 0.3, 0.05, 0.98, -0.98 + t * 0.3, 0.52, 0.98, 0.02) for t in (-1, 1)]; [eimer(b, -1.22 + i * 0.16, 0.535, 0.98) for i in range(4)]
    spritze(b, 0.35, 0.86, 1.25); b.teil(0.7, 0.4); b.dreh([[0.19, 0], [0.21, 0.32], [0.19, 0.32], [0.18, 0.08]], 1.15, 0.05, 1.15, 0x94683d, HOLZ, 14); b.dreh([[0.19, 0], [0.002, 0.004]], 1.15, 0.33, 1.15, 0x86a9ad, GLAS, 14); [b.dreh([[r, 0], [r + 0.012, 0.02], [r, 0.04]], 1.15, yy, 1.15, EISEN, METALL, 14) for yy, r in ((0.12, 0.197), (0.3, 0.207))]
    b.fahne = [-0.98, 3.4, -0.72, 0.6]


def festplatz(b):
    """Festplatz: Maibaum mit Kranz und Bändern, vier Masten mit Wimpelketten und Laternen, Tisch mit Fass und Krügen"""
    bunt = (0xa02c20, 0xd9a634, 0x2f5a86, 0xe8dcc0, 0x4d7a35)
    b.teil(0.8, 0.4); b.stange(0, 0, 0, 0, 3.1, 0, 0.055, 0xe4d6b6); [b.stange(math.cos(i * 0.9) * 0.05, 0.35 + i * 0.13, math.sin(i * 0.9) * 0.05, math.cos(i * 0.9 + 0.9) * 0.05, 0.48 + i * 0.13, math.sin(i * 0.9 + 0.9) * 0.05, 0.022, ROT) for i in range(18)]
    b.dreh([[0.3, -0.05], [0.36, 0], [0.3, 0.05], [0.24, 0], [0.3, -0.05]], 0, 2.6, 0, 0x4d7a35, SACK, 18); b.dreh([[0.04, 0], [0.09, 0.07], [0.04, 0.16], [0.001, 0.2]], 0, 3.08, 0, MESSING, METALL, 12)
    for i in range(10):
        a = i * PI / 5; b.stange(math.cos(a) * 0.3, 2.58, math.sin(a) * 0.3, math.cos(a + 0.25) * 0.75, 1.15, math.sin(a + 0.25) * 0.75, 0.014, bunt[i % 5], SACK)
        b.stange(math.cos(a) * 0.3, 2.62, math.sin(a) * 0.3, 0, 2.95, 0, 0.009, 0x8f7a58, SACK)
    for i in range(4):
        a = i * PI / 2 + PI / 4; x, z = math.cos(a) * 2.0, math.sin(a) * 2.0; b.stange(x, 0, z, x, 1.95, z, 0.035, BALKEN); laterne(b, x, 1.62, z, -a); n = 9
        for q in range(n):
            t, u = q / n, (q + 1) / n; tief = lambda k: 1.9 + 0.75 * k - 0.45 * 4 * k * (1 - k) * 0.6; p = [x * (1 - t), tief(t), z * (1 - t)]; r = [x * (1 - u), tief(u), z * (1 - u)]; b.stange(*p, *r, 0.007, 0x8f7a58, SACK)
            if 0 < q: b.kasten(0.13, 0.17, 0.012, p[0], p[1] - 0.09, p[2], bunt[(q + i) % 5], SACK, 0.002, -a)
    with b.bei(1.15, 0, -1.55, 0.35):
        b.kasten(1.1, 0.045, 0.42, 0, 0.44, 0, 0x9a7446, HOLZ, 0.008); [b.stange(q * 0.45, 0, r * 0.16, q * 0.45, 0.43, r * 0.16, 0.025, 0x7a5a38) for q in (-1, 1) for r in (-1, 1)]
        for i, q in enumerate((-0.42, -0.24, 0.02, 0.16)): b.dreh([[0.03, 0], [0.035, 0.09], [0.028, 0.09], [0.001, 0.02]], q, 0.465, 0.08 - (i % 2) * 0.15, 0x9c8462, HOLZ, 9)
        b.dreh([[0.1, 0], [0.12, 0.1], [0.1, 0.2], [0.001, 0.2]], 0.38, 0.465, 0, 0x8a6238, HOLZ, 14); [b.dreh([[r, 0], [r + 0.004, 0.02]], 0.38, 0.465 + y, 0, 0x2f3234, METALL, 14) for r, y in ((0.108, 0.03), (0.108, 0.155))]


def stadtteile():
    """Lose Stücke für das laufende Spiel: ausrückende Spritze und Festplatz"""
    lib.leer(); O = []; zahl = {}
    for n, f in (('spritze', lambda b: spritze(b, 0, 0, 0)), ('festplatz', festplatz)):
        b = Haus(11, True, 1); f(b); o = fertig(b, n, True, 1); O.append(o); zahl[n] = lib.dreiecke(o)
    gr = lib.ausgeben(O, os.path.join(lib.MODELLE, 'landschaft', 'stadtteile.glb')); lib.melden('modell', 'stadtteile', netze=len(O), dreiecke=zahl, bytes=gr, bewegt=0)
    [lib.bekleide(o) for o in O]; bpy.context.view_layer.update(); lib.studio(); bpy.context.scene.cycles.samples = 16; P = []
    for o, w, h in ((O[0], 2.6, 0.35), (O[1], 9.5, 1.3)):
        for q in O: q.hide_render = q is not o
        for a in (0.6, 2.4): P.append(lib.schau((0, h, 0), w, a, 0.35, os.path.join(lib.BILDER, 'buildings', f'_stadtteile_{len(P)}.png'), 420, 360, 60))
    lib.tafel(P, os.path.join(lib.BILDER, 'buildings', 'stadtteile.jpg'), 4)
    for o in O: o.hide_render = False
    O[1].location.x += 4; haus.sichern(os.path.join(lib.QUELLEN, 'props', 'stadtteile.blend'))


stadtteile() if 'stadtteile' in lib.argumente() else main()
