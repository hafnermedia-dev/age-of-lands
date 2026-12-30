"""Werkstätten für das Heer: Gestüt, Bognerei, Uniformen, Waffen, Rüstungen, Musketen, Pulver, Geschützrohre.

Aufruf: blender -b --factory-startup -P tools/blender/generate_waffen.py -- <gebäude> [--schau]
Baukasten und Ausgabe stammen aus generate_betriebe.py, die Waffen selbst aus waffen.py.
"""
import os
_da = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_da, 'generate_betriebe.py'), encoding='utf8').read().rsplit("\nif __name__ == '__main__': main()", 1)[0], os.path.join(_da, 'generate_betriebe.py'), 'exec'))
import waffen as W

def tisch(b, x, z, w=0.9, d=0.4, ry=0, h=0.44):
    with b.bei(x, 0.05, z, ry): b.teil(0.75); b.kasten(w, 0.055, d, 0, h, 0, 0x9b7448, HOLZ, 0.01); [b.kasten(0.055, h, 0.055, t * (w / 2 - 0.06), h / 2, u * (d / 2 - 0.05), 0x7b5636, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]
def gestell(b, x, z, w, ry, fn, n, h=0.62, neig=-0.16):
    """Waffenständer: zwei Pfosten, zwei Leisten, n Stücke lehnen daran"""
    with b.bei(x, 0.05, z, ry):
        b.teil(0.7); [b.kasten(0.06, h + 0.12, 0.06, t * w / 2, (h + 0.12) / 2, 0, BALKEN, HOLZ, 0.008) for t in (-1, 1)]; b.kasten(w, 0.05, 0.06, 0, h, 0, BALKEN, HOLZ, 0.008); b.kasten(w, 0.05, 0.2, 0, 0.05, 0.1, BALKEN, HOLZ, 0.008)
        for i in range(n): b.teil(0.85, 0.35 if i % 3 == 1 else 0); b.stapel.append(b.stapel[-1] @ lib.lage((i + 0.5 - n / 2) * (w - 0.12) / n, 0.07, 0.15, neig)); fn(b); b.stapel.pop()
def amboss(b, x, z, ry=0):
    with b.bei(x, 0.05, z, ry): b.teil(0.8); b.dreh([[0.17, 0], [0.15, 0.3], [0.002, 0.3]], 0, 0, 0, 0x86684a, M['borke_eiche'], 12); b.kasten(0.12, 0.06, 0.1, 0, 0.33, 0, EISEN, METALL, 0.01); b.kasten(0.3, 0.08, 0.12, 0, 0.4, 0, EISEN, METALL, 0.015); b.rohr([[0.14, 0.41, 0, 0.045], [0.32, 0.43, 0, 0.008]], EISEN, METALL, 8); b.stange(-0.08, 0.46, 0.03, 0.14, 0.48, -0.05, 0.012, 0x8a6a46); b.kasten(0.05, 0.05, 0.1, -0.09, 0.47, 0.03, 0x7f868c, METALL, 0.008)
def esse(b, x, z, ry=0, h=1.5):
    """Gemauerte Esse mit Glut und Rauchfang"""
    with b.bei(x, 0.05, z, ry): b.teil(0.35); b.kasten(0.74, 0.5, 0.6, 0, 0.25, 0, 0xa09080, BRUCH, 0.02); b.kasten(0.56, 0.06, 0.42, 0, 0.51, 0.03, 0x1c1512, 0, 0.01); [b.kugel(0.05, b.r(-0.18, 0.18), 0.55, b.r(-0.08, 0.14), 0xf08a34 if i % 2 else 0xc9481c, 0, 0.7) for i in range(8 if b.fein else 3)]; b.teil(0.5); b.kasten(0.74, 0.7, 0.12, 0, 0.85, -0.24, 0xa09080, BRUCH, 0.02); b.dreh([[0.42, 0], [0.4, 0.06], [0.16, 0.42], [0.15, h - 0.6]], 0, 1.0, -0.08, 0x9a6a50, ZIEGEL, 4, ry=PI / 4)
    b.rauch.append([x - math.sin(ry) * 0.08, 0.45 + h, z - math.cos(ry) * 0.08])
def dachstand(b, x, z, w, d, h=1.3, ry=0):
    """Offener Unterstand auf vier Pfosten"""
    with b.bei(x, 0, z, ry): b.teil(0.4); [b.kasten(0.09, h, 0.09, t * (w / 2 - 0.06), h / 2, u * (d / 2 - 0.06), BALKEN, HOLZ, 0.01) for t in (-1, 1) for u in (-1, 1)]; [b.kasten(w, 0.08, 0.08, 0, h, u * (d / 2 - 0.06), BALKEN, HOLZ, 0.01) for u in (-1, 1)]; b.sattel(w, d, 0.4, 0, h + 0.03, 0, True)
def scheibe(b, x, z, ry=0):
    with b.bei(x, 0.05, z, ry): b.teil(0.8); [b.stange(t * 0.22, 0, 0.1, t * 0.1, 0.95, -0.02, 0.022) for t in (-1, 1)]; b.stange(0, 0, -0.3, 0, 0.9, -0.03, 0.022); [b.dreh([[r, 0], [r, 0.06 + i * 0.008], [0.002, 0.06 + i * 0.008]], 0, 0.62, 0, c, STROH if i == 0 else SACK, 16, rx=PI / 2 - 0.12) for i, (r, c) in enumerate(((0.3, 0xcdaa5a), (0.22, 0xe9dfc8), (0.14, 0xa8322c), (0.06, 0xe9dfc8)))]

@bau('stud', 4, (1, 3))
def stud(b, s):
    b.hof(3.9, 0x7d7a48, M['schlicht']); huette(b, 3.2, 1.25, 1.1, -0.1, -1.15, 0.7, True); zf = -0.52
    for i, x in enumerate((-1.2, -0.1, 1.0)):  # Boxen mit halber Tür
        b.teil(0.6); b.kasten(0.62, 0.92, 0.05, x, 0.68, zf + 0.02, 0x15100c, 0, 0); b.kasten(0.62, 0.42, 0.06, x, 0.42, zf + 0.05, b.ton(0x7b5232, 0.08), BRETT, 0.01); [b.kasten(0.07, 1.0, 0.08, x + t * 0.35, 0.7, zf + 0.04, b.s['zier'], HOLZ, 0.01) for t in (-1, 1)]; b.kasten(0.8, 0.08, 0.09, x, 1.2, zf + 0.04, b.s['zier'], HOLZ, 0.01)
    b.rohr([[-0.1, 0.78, zf - 0.05, 0.085], [-0.1, 0.98, zf + 0.12, 0.062]], 0x3b2a20, M['fell'], 8); b.rohr([[-0.1, 1.0, zf + 0.1, 0.058], [-0.1, 0.86, zf + 0.32, 0.036]], 0x3b2a20, M['fell'], 8); [b.rohr([[-0.1 + t * 0.03, 1.03, zf + 0.1, 0.018], [-0.1 + t * 0.04, 1.12, zf + 0.1, 0.004]], 0x3b2a20, M['fell'], 5) for t in (-1, 1)]
    b.zaun([(-1.85, -0.2), (-1.85, 1.85), (1.85, 1.85), (1.85, -0.2)]); b.zaun([(0.35, 1.85), (0.35, 0.95)])
    for x, z, a, c, m, sat in ((-1.05, 0.95, 1.9, 0x6d4226, 0x2a1c14, False), (-0.45, 0.25, 0.5, 0x8d8a84, 0xd9d4c8, False), (1.15, 0.65, -1.0, 0x3b2a20, 0x17100c, True)):
        with b.bei(x, 0.05, z, a): b.teil(0.9, 0.3); W.pferd(b, c, m, sat)
    b.teil(0.8); b.kasten(0.95, 0.2, 0.3, 1.25, 0.15, 1.5, 0x8a6b4b, HOLZ, 0.012); b.kasten(0.85, 0.02, 0.2, 1.25, 0.235, 1.5, 0x4a6a72, GLAS, 0); b.dreh([[0.32, 0], [0.34, 0.16], [0.24, 0.38], [0.05, 0.5]], -1.5, 0.05, 1.45, 0xc9a552, STROH, 12, unrund=0.1)
    if b.fein: b.rohr([[1.55 + 0.09 * math.sin(a), 1.32 + 0.1 * math.cos(a), zf + 0.06, 0.016] for a in np.linspace(-2.4, 2.4, 9)], 0xc9a052, METALL, 5, False)
    if s >= 3: b.schlot(1.65, -1.75, 2.2, 0.11)

@bau('bowyer', 3, (1, 3))
def bowyer(b, s):
    b.hof(2.9, 0x857354, BRUCH if s >= 3 else M['schlicht']); huette(b, 1.55, 1.3, 1.1, -0.5, -0.6, 0.6, True); b.tuer(-0.85, 0.2, 0.06); b.fenster(-0.2, 0.8, 0.06, 0, 0.32, 0.36, True); b.fenster(-1.28, 0.85, -0.6, -PI / 2)
    dachstand(b, 0.85, -0.65, 1.05, 1.25, 1.15); tisch(b, 0.85, -0.55, 0.85, 0.4)
    with b.bei(0.62, 0.56, -0.6, PI / 2 + 0.2): b.teil(0.85); W.armbrust(b)
    for i in range(3):  # Armbrüste an der Rückwand des Unterstands
        with b.bei(0.55 + i * 0.32, 0.72, -1.2, 0): b.teil(0.85, 0.3 if i == 1 else 0); b.stapel.append(b.stapel[-1] @ lib.lage(0, -0.1, 0.02, -PI / 2)); W.armbrust(b, 0.55); b.stapel.pop()
    b.teil(0.75); b.kasten(1.0, 0.05, 0.05, 0.85, 0.95, -1.2, BALKEN, HOLZ, 0.008)
    scheibe(b, 1.05, 0.95, PI - 0.5)
    for i in range(4): q = i * 1.7; b.teil(0.9); b.rohr([[1.05 - 0.05 + 0.1 * math.sin(q), 0.67 + 0.1 * math.cos(q), 0.92, 0.008], [1.05 - 0.2 + 0.1 * math.sin(q), 0.7 + 0.1 * math.cos(q), 0.62, 0.008]], 0xa98455, HOLZ, 4)
    b.bretter(-0.9, 0.85, 0.1, 5, 1.0); b.teil(0.85); b.dreh([[0.11, 0], [0.13, 0.3], [0.115, 0.3]], 0.05, 0.05, 0.55, 0x8a5a38, SACK, 10); [b.stange(0.05 + 0.06 * math.sin(i * 1.3), 0.1, 0.55 + 0.06 * math.cos(i * 1.3), 0.05 + 0.1 * math.sin(i * 1.3), 0.52, 0.55 + 0.1 * math.cos(i * 1.3), 0.009, 0xcbb48a) for i in range(8 if b.fein else 4)]
    if s >= 3: b.schlot(-1.25, -1.3, 2.3, 0.12)

@bau('uniformer', 3, (1, 3))
def uniformer(b, s):
    b.hof(2.9, 0x9a8d78, BRUCH); b.sockel(1.9, 1.5, 0.2, -0.3, -0.55); b.koerper(1.9, 1.75, 1.5, -0.3, 0.2, -0.55, giebel=0.7, quer=True); b.sattel(1.9, 1.5, 0.7, -0.3, 1.95, -0.55, True); b.tuer(-0.85, 0.2, 0.21); b.fenster(0.05, 0.82, 0.21, 0, 0.72, 0.52); [b.fenster(x, 1.5, 0.21, 0, 0.28, 0.38, True) for x in (-0.95, -0.3, 0.35)]; b.fenster(0.66, 0.9, -0.55, PI / 2, 0.3, 0.38); b.schornstein(0.35, 2.3, -0.85, 0.5, 0.11)
    for i, (x, z, c) in enumerate(((-0.25, 0.75, 0x2f4f86), (0.25, 0.85, 0x7a2b2f), (0.72, 0.7, 0x3d5c42))):
        with b.bei(x, 0.05, z, 0.15 - i * 0.2): b.teil(0.85, 0.3 if i == 1 else 0); W.uniform(b, c)
    tisch(b, 1.12, -0.55, 0.42, 1.0); b.teil(0.85); [b.rohr([[1.0 + 0.0, 0.58, z, 0.055], [1.27, 0.58, z, 0.055]], c, SACK, 9, True) for z, c in ((-0.9, 0x2f4f86), (-0.76, 0x7a2b2f), (-0.62, 0xe9dfc8))]; b.kasten(0.3, 0.02, 0.4, 1.12, 0.535, -0.25, 0x2f4f86, SACK, 0.004)
    b.vordach(0.95, 0.5, 0.05, 1.2, 0.22, h=0); b.kiste(-1.1, 0.8, 0.36); b.kiste(-1.12, 0.8, 0.28, 0.41, 0.3); b.teil(0.9); b.stange(-1.25, 1.35, 0.22, -1.25, 1.35, 0.62, 0.016, EISEN, METALL); b.kasten(0.03, 0.3, 0.26, -1.25, 1.16, 0.5, 0x2f4f86, HOLZ, 0.01); b.kasten(0.034, 0.03, 0.2, -1.25, 1.16, 0.5, 0xd8b04a, METALL, 0.004, rx=0.7)
    if s >= 3: b.schlot(1.15, -1.3, 2.4, 0.12)

@bau('weaponsmith', 3, (1, 3))
def weaponsmith(b, s):
    b.hof(2.9, 0x7d7264, BRUCH); huette(b, 1.35, 1.6, 1.15, -0.7, -0.55, 0.62); b.tuer(-0.95, 0.2, 0.26); b.fenster(-0.42, 0.85, 0.26, 0, 0.3, 0.34, True); b.fenster(-1.38, 0.85, -0.6, -PI / 2)
    dachstand(b, 0.72, -0.6, 1.3, 1.45, 1.3); esse(b, 0.9, -0.95, 0, 1.85); amboss(b, 0.5, -0.2, 0.4)
    gestell(b, -0.55, 0.95, 0.95, 0, lambda q: W.saebel(q, 0.72), 5, 0.5, -0.12)
    with b.bei(1.25, 0.05, 0.55, -PI / 2): b.teil(0.7); [b.kasten(0.06, 1.0, 0.06, t * 0.36, 0.5, 0, BALKEN, HOLZ, 0.008) for t in (-1, 1)]; [b.kasten(0.8, 0.05, 0.12, 0, y, 0.03, BALKEN, HOLZ, 0.008) for y in (0.3, 0.92)]
    for i in range(5): b.teil(0.85, 0.35 if i == 2 else 0); b.stapel.append(b.stapel[-1] @ lib.lage(1.17, 0.06, 0.28 + i * 0.135, 0, 0, b.r(-0.03, 0.03))); W.pike(b, 1.45); b.stapel.pop()
    b.haufen(1.15, -0.02, 0.2, 0.15); b.teil(0.75); [b.kasten(0.05, 0.42, 0.05, 0.38 + t * 0.12, 0.25, 0.8 + u * 0.13, BALKEN, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]; b.dreh([[0.16, 0], [0.19, 0.24], [0.17, 0.24]], 0.12, 0.05, 0.42, 0x6b4e32, HOLZ, 12); b.dreh([[0.17, 0.2], [0.002, 0.2]], 0.12, 0.05, 0.42, 0x3f5a62, GLAS, 12)
    if s >= 3: b.schlot(-1.2, -1.3, 2.5, 0.13)
    def stein(q): q.dreh([[0.05, -0.05], [0.21, -0.05], [0.215, 0], [0.21, 0.05], [0.05, 0.05]], 0, 0, 0, 0xb3aa98, QUADER, 20, rz=PI / 2); q.rohr([[-0.19, 0, 0, 0.018], [0.19, 0, 0, 0.018]], EISEN, METALL, 6); q.rohr([[0.19, 0, 0, 0.014], [0.19, 0.12, 0, 0.014], [0.27, 0.12, 0, 0.014]], EISEN, METALL, 5)
    return [('dreh', 'x', (0.38, 0.5, 0.8), 5.0, stein)]

@bau('armorer', 3, (1, 3))
def armorer(b, s):
    b.hof(2.9, 0x8a7f70, BRUCH); huette(b, 1.7, 1.4, 1.2, -0.35, -0.65, 0.65, True); b.tor(-0.55, 0.2, 0.06, 0, 0.8, 0.92, offen=True); b.fenster(0.2, 0.85, 0.06, 0, 0.28, 0.34, True); b.fenster(-1.21, 0.9, -0.65, -PI / 2)
    esse(b, 1.05, -0.85, -0.35, 1.8); amboss(b, 0.78, 0.05, -0.5)
    for i, x in enumerate((-1.1, -0.5, 0.1)):
        with b.bei(x, 0.05, 0.85 + (i % 2) * 0.14, 0.12 - i * 0.1): b.teil(0.85, 0.35 if i == 1 else 0); W.harnisch(b, True, 0.42)
    tisch(b, 0.95, 0.85, 0.75, 0.42, 0.1); b.teil(0.85)
    for i in range(3): b.dreh([[0.12, 0.0], [0.125, 0.012], [0.082, 0.018], [0.08, 0.08], [0.045, 0.135], [0.002, 0.15]], 0.72 + i * 0.23, 0.53, 0.85 + (i % 2) * 0.05, b.ton(0x8d949a, 0.07), METALL, 14 if b.fein else 7)
    b.teil(0.85); schild_rund = [[0.002, 0.07], [0.06, 0.06], [0.07, 0.03], [0.2, 0.02], [0.215, 0.0]]; [b.dreh(schild_rund, -1.22, 0.92, z, c, METALL, 16, rz=PI / 2) for z, c in ((-1.05, 0x8d949a), (-0.25, 0xb08d4a))]
    b.haufen(1.25, 0.25, 0.2, 0.15)
    if s >= 3: b.schlot(-1.2, -1.32, 2.4, 0.13)

@bau('gunsmith', 3, (1, 3))
def gunsmith(b, s):
    b.hof(2.9, 0x8d8474, BRUCH); b.sockel(1.75, 1.6, 0.22, -0.4, -0.5); b.koerper(1.75, 1.7, 1.6, -0.4, 0.22, -0.5, giebel=0.75); b.sattel(1.75, 1.6, 0.75, -0.4, 1.92, -0.5); b.tuer(-0.9, 0.22, 0.3); b.fenster(-0.1, 0.85, 0.3, 0, 0.55, 0.45); [b.fenster(x, 1.5, 0.3, 0, 0.28, 0.36, True) for x in (-0.8, 0.0)]; b.fenster(0.48, 1.45, -0.5, PI / 2); b.schornstein(-0.85, 2.3, -0.9, 0.65, 0.13)
    dachstand(b, 1.0, -0.65, 0.95, 1.4, 1.15); tisch(b, 1.0, -0.6, 0.45, 1.1)
    for i in range(2):
        with b.bei(0.92 + i * 0.16, 0.57, -1.02, 0): b.teil(0.85); b.stapel.append(b.stapel[-1] @ lib.lage(0, 0, 0, PI / 2)); W.muskete(b, 0.85); b.stapel.pop()
    gestell(b, -0.3, 0.72, 1.1, 0, lambda q: W.muskete(q, 0.95), 6, 0.66)
    with b.bei(0.9, 0.05, 0.75, 0.25): b.teil(0.85); b.kasten(0.95, 0.24, 0.32, 0, 0.12, 0, 0x8a6b4b, BRETT, 0.01); b.kasten(0.88, 0.02, 0.26, 0, 0.235, 0, 0xc9a552, STROH, 0.004)
    for i in range(3):
        with b.bei(0.9, 0.31, 0.75, 0.25): b.teil(0.9); b.stapel.append(b.stapel[-1] @ lib.lage(0.42, 0, (i - 1) * 0.085, 0, 0, PI / 2)); W.muskete(b, 0.82); b.stapel.pop()
    b.teil(0.9, 0.4); b.stange(0.48, 1.35, 0.35, 0.95, 1.35, 0.35, 0.018, EISEN, METALL); b.stapel.append(b.stapel[-1] @ lib.lage(1.02, 1.12, 0.35, 0, 0, PI / 2)); W.muskete(b, 0.6); b.stapel.pop(); [b.stange(x, 1.13, 0.35, x, 1.35, 0.35, 0.007, EISEN, METALL) for x in (0.6, 0.85)]
    if s >= 3: b.schlot(1.2, -1.32, 2.6, 0.13)

@bau('powdermill', 3, (1, 3))
def powdermill(b, s):
    b.hof(2.9, 0x7f8068, BRUCH); b.teil(0.05); b.kasten(1.5, 1.35, 1.5, -0.35, 0.72, -0.5, 0xa89c88, BRUCH, 0.03); b.kasten(1.6, 0.08, 1.6, -0.35, 1.41, -0.5, 0xc2b79f, QUADER, 0.015); b.koerper(1.4, 0.55, 1.4, -0.35, 1.44, -0.5, giebel=0.6, ecken=False); b.sattel(1.4, 1.4, 0.6, -0.35, 1.99, -0.5); b.tuer(-0.35, 0.2, 0.26, w=0.46, h=0.8); [b.fenster(-0.35, 1.72, z, a, 0.26, 0.26) for z, a in ((0.21, 0), (-1.21, PI))]; b.fenster(-1.11, 0.85, -0.5, -PI / 2, 0.24, 0.3)
    b.teil(0.3); b.kasten(0.5, 0.05, 2.6, 0.85, 0.07, -0.1, 0x3f5f66, GLAS, 0); [b.kasten(0.1, 0.18, 2.6, 0.85 + t * 0.3, 0.09, -0.1, b.ton(0xa09684, 0.06), BRUCH, 0.012) for t in (-1, 1)]; b.kasten(0.12, 0.95, 0.14, 1.2, 0.5, -0.5, 0xa89c88, BRUCH, 0.015); b.kasten(0.12, 0.1, 0.2, 1.2, 1.0, -0.5, BALKEN, HOLZ, 0.01)
    for i, (x, z) in enumerate(((-1.15, 0.75), (-0.82, 0.85), (-1.0, 1.15))): b.fass(x, z, 0.38, 0.145); b.teil(0.9); b.kasten(0.16, 0.05, 0.012, x, 0.26, z + 0.148, 0xa8322c, SACK, 0.003)
    b.haufen(0.05, 0.95, 0.3, 0.22); tisch(b, -0.35, 0.72, 0.5, 0.34, 0, 0.36)
    with b.bei(-0.35, 0.44, 0.72): b.teil(0.9); W.kugelhaufen(b, 0.05, 3)
    b.zaun([(-1.4, 1.4), (0.4, 1.4)]); b.teil(0.9); b.stange(0.35, 0, 1.0, 0.35, 0.85, 1.0, 0.025); b.kasten(0.42, 0.24, 0.03, 0.35, 0.78, 1.03, 0xe9dfc8, BRETT, 0.008); b.kasten(0.3, 0.05, 0.035, 0.35, 0.78, 1.035, 0xa8322c, SACK, 0.003, rz=0.6); b.kasten(0.3, 0.05, 0.035, 0.35, 0.78, 1.036, 0xa8322c, SACK, 0.003, rz=-0.6)
    if s >= 3: b.kessel(0.24, 0.8, -1.25, -0.1 + 0.0)
    def rad(q):
        n = 12 if q.fein else 8
        for x in (-0.17, 0.17): q.rohr([[x, 0.62 * math.sin(a), 0.62 * math.cos(a), 0.032] for a in np.linspace(0, 2 * PI, n * 2 + 1)], 0x6b4e32, HOLZ, 5, False); [q.stange(x, 0, 0, x, 0.6 * math.sin(a), 0.6 * math.cos(a), 0.022, 0x7b5a39) for a in np.linspace(0, 2 * PI, 7)[:-1]]
        for i in range(n): a = i * 2 * PI / n; q.kasten(0.4, 0.17, 0.028, 0, 0.62 * math.sin(a), 0.62 * math.cos(a), q.ton(0x86623e, 0.12), BRETT, 0.006, rx=-a + PI / 2 + PI / 2)
        q.rohr([[-0.5, 0, 0, 0.05], [0.36, 0, 0, 0.05]], 0x5b412b, HOLZ, 8)
    return [('dreh', 'x', (0.85, 0.72, -0.5), 1.1, rad)]

@bau('gunfoundry', 4, (1, 3))
def gunfoundry(b, s):
    b.hof(3.9, 0x857a6c, QUADER); b.sockel(2.3, 2.0, 0.22, -0.65, -0.8); b.koerper(2.3, 1.7, 2.0, -0.65, 0.22, -0.8, giebel=0.85, quer=True, wand=0xa3978a if s < 3 else None, wm=BRUCH if s < 3 else None); b.sattel(2.3, 2.0, 0.85, -0.65, 1.92, -0.8, True); b.tor(-0.95, 0.22, 0.21, 0, 1.0, 1.2, offen=True); b.fenster(0.05, 1.0, 0.21, 0, 0.36, 0.5, bogen=True); [b.fenster(-1.81, 1.0, z, -PI / 2, 0.32, 0.45, bogen=True) for z in (-1.3, -0.4)]
    b.teil(0.3); b.dreh([[0.72, 0], [0.72, 0.7], [0.62, 1.05], [0.4, 1.35], [0.26, 1.5]], 1.25, 0.05, -1.05, 0x9a5a44, ZIEGEL, 22); [b.dreh([[0.725, 0], [0.745, 0.03], [0.725, 0.07]], 1.25, y, -1.05, EISEN, METALL, 22) for y in (0.3, 0.68)]; b.schornstein(1.25, 1.55, -1.05, 1.5, 0.2)
    b.teil(0.6); b.kasten(0.42, 0.42, 0.1, 1.25, 0.32, -0.33, 0x7d4636, ZIEGEL, 0.02); b.kasten(0.28, 0.28, 0.05, 1.25, 0.28, -0.27, 0xf08a34, 0, 0.02); b.kasten(0.13, 0.05, 0.8, 1.25, 0.12, 0.12, 0x5a4a40, BRUCH, 0.01); b.kasten(0.07, 0.02, 0.78, 1.25, 0.15, 0.12, 0xf2a03c, 0, 0)  # Abstich
    b.teil(0.65); b.dreh([[0.36, 0], [0.38, 0.1], [0.3, 0.12], [0.28, 0.02], [0.002, 0.02]], 1.25, 0.05, 0.75, 0x8a7a6a, BRUCH, 18); b.dreh([[0.17, 0.02], [0.17, 0.5], [0.09, 0.52], [0.085, 0.46], [0.002, 0.46]], 1.25, 0.05, 0.75, 0xa8643e, M['schlicht'], 14)  # Gussform in der Grube
    for t in (-1, 1): b.stange(1.25 + t * 0.6, 0.05, 0.75, 1.25 + t * 0.06, 1.75, 0.75, 0.045)
    b.stange(1.25, 0.05, 1.45, 1.25, 1.75, 0.75, 0.045); b.teil(0.75); b.dreh([[0.07, -0.05], [0.09, 0], [0.07, 0.05]], 1.25, 1.62, 0.78, EISEN, METALL, 12, rz=PI / 2); b.rohr([[1.25, 1.6, 0.8, 0.012], [1.25, 0.85, 0.75, 0.012]], 0xb79c6c, SACK, 5)
    for i in range(3):  # fertige Rohre auf Balken
        with b.bei(-1.45 + i * 0.42, 0.17, 0.65, 0): b.teil(0.85, 0.35 if i == 1 else 0); W.kanonenrohr(b, 1.05, 0.14)
    b.teil(0.75); [b.kasten(1.4, 0.12, 0.12, -1.03, 0.11, z, BALKEN, HOLZ, 0.012) for z in (0.8, 1.45)]
    with b.bei(0.35, 0.05, 1.35): b.teil(0.9); W.kugelhaufen(b, 0.085, 3)
    b.haufen(0.35, 0.6, 0.28, 0.22); b.rauch.append([1.25, 3.0, -1.05])
    if s >= 3: b.gleis(-1.85, 1.0, 1.82 - 0.02); b.schlot(0.3, -1.75, 3.0, 0.17)

if __name__ == '__main__': main()
