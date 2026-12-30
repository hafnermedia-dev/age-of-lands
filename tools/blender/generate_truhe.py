"""Schatztruhe: Kasten, Deckel am Scharnier, Goldschatz und Lichtschein als einzelne Netze.

Der Deckel hat seinen Ursprung auf der Scharnierachse, damit ihn das Spiel aufklappen kann.
Aufruf: blender -b --factory-startup -P tools/blender/generate_truhe.py
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, Bau

B, T, H, W = 0.72, 0.46, 0.33, 0.032  # Breite, Tiefe, Höhe des Kastens, Wandstärke
HOLZ, DUNKEL, GOLD, EISEN = 0x7d5430, 0x2a1a0e, 0xe9b93f, 0x4b4742
SCHARNIER = np.array([0, H + 0.02, -T / 2])


def fertig(b, name, ziel, weite=0.35, schmutz=0.3):
    o = b.objekt(name + '_a', 38); lib.verschatte(o, weite, 48); lib.verwittere(o, 0.0, schmutz); return [o, lib.stufe(o, ziel, name + '_b')]


def niete(b, x, y, z, rx=0.0, r=0.011): b.dreh([[r, -0.004], [r * 0.9, 0.004], [r * 0.45, 0.008]], x, y, z, 0xf0cc66, M['metall'], 7, rx=rx)


def kasten():
    b = Bau(410); BR, E = M['bretter'], M['metall']
    for i in range(3):  # Bretter der vier Wände, leicht versetzt
        y = 0.035 + (i + 0.5) * (H - 0.035) / 3; h = (H - 0.035) / 3 - 0.004
        for z in (-1, 1): b.kasten(B, h, W, 0, y, z * (T / 2 - W / 2), b.ton(HOLZ, 0.12), BR, 0.006, krumm=0.003, teil=(4, 1, 1))
        for x in (-1, 1): b.kasten(W, h, T - 2 * W, x * (B / 2 - W / 2), y, 0, b.ton(HOLZ, 0.12), BR, 0.006, krumm=0.003)
    b.kasten(B - 0.02, 0.03, T - 0.02, 0, 0.03, 0, 0x5e3f24, BR, 0.006)
    for x in (-1, 1):
        for z in (-1, 1): b.kasten(0.07, 0.035, 0.07, x * (B / 2 - 0.05), 0.0, z * (T / 2 - 0.05), 0x4e3520, M['holz'], 0.01)
    # Bänder aus Messing mit Nieten, Eckwinkel aus Eisen, Rand
    for x in (-0.23, 0.23):
        for z in (-1, 1): b.kasten(0.055, H - 0.02, 0.012, x, H / 2 + 0.015, z * (T / 2 + 0.004), 0xc4963a, E, 0.004); [niete(b, x, y, z * (T / 2 + 0.011), z * math.pi / 2) for y in (0.06, 0.17, 0.28)]
    for x in (-1, 1):
        for z in (-1, 1):
            for y in (0.055, H - 0.035): b.kasten(0.09, 0.05, 0.012, x * (B / 2 - 0.04), y, z * (T / 2 + 0.004), EISEN, E, 0.004); b.kasten(0.012, 0.05, 0.09, x * (B / 2 + 0.004), y, z * (T / 2 - 0.04), EISEN, E, 0.004)
        b.rohr([[x * (B / 2 + 0.008), 0.235, -0.08, 0.012], [x * (B / 2 + 0.045), 0.18, -0.06, 0.012], [x * (B / 2 + 0.05), 0.165, 0, 0.013], [x * (B / 2 + 0.045), 0.18, 0.06, 0.012], [x * (B / 2 + 0.008), 0.235, 0.08, 0.012]], EISEN, E, 7)
        for z in (-0.08, 0.08): b.kasten(0.014, 0.05, 0.04, x * (B / 2 + 0.006), 0.235, z, EISEN, E, 0.004)
        b.kasten(0.02, 0.022, T, x * (B / 2 - 0.012), H + 0.004, 0, 0xc4963a, E, 0.005)
    b.kasten(B, 0.022, 0.02, 0, H + 0.004, T / 2 - 0.012, 0xc4963a, E, 0.005)
    b.kasten(0.13, 0.13, 0.018, 0, H - 0.075, T / 2 + 0.008, 0xd9aa45, E, 0.008); b.dreh([[0.014, 0], [0.014, 0.003], [0.002, 0.003]], 0, H - 0.07, T / 2 + 0.018, 0x120d08, 0, 9, rx=math.pi / 2); b.kasten(0.011, 0.04, 0.004, 0, H - 0.092, T / 2 + 0.018, 0x120d08, 0, 0)
    for x in (-0.23, 0.23): b.rohr([[x - 0.035, *SCHARNIER[1:], 0.013], [x + 0.035, *SCHARNIER[1:], 0.013]], EISEN, E, 8)
    for i in range(22):  # verstreute Münzen davor
        a = b.r(0.15, 2.99); d = b.r(0.34, 0.62); b.dreh([[0.026, 0], [0.026, 0.007], [0.002, 0.008]], math.cos(a) * d * 1.1, 0.008, math.sin(a) * d, b.ton(GOLD, 0.1), E, 9, rx=b.r(-0.3, 0.3), rz=b.r(-0.3, 0.3))
    return fertig(b, 'truhe', 420)


def deckel():
    b = Bau(411); BR, E = M['bretter'], M['metall']; n = 9; w = np.linspace(0, math.pi, n + 1); Z = T / 2; hoch = 0.2
    fl = lambda A, B_, C, D, *r: b.flaeche(B_, A, D, C, *r)  # von vorn unten über die Wölbung nach hinten, Außenseite nach außen
    pt = lambda a, r: (math.sin(a) * hoch * r, Z + math.cos(a) * Z * r)  # Höhe über der Achse, Tiefe ab der Achse
    for i in range(n):  # Dauben: außen hell, innen dunkler, mit eigener Dicke
        (y0, z0), (y1, z1), (v0, q0), (v1, q1) = pt(w[i], 1.02), pt(w[i + 1], 1.02), pt(w[i], 0.88), pt(w[i + 1], 0.88); c = b.ton(0x8a5e34, 0.14)
        fl([B / 2, y0, z0], [-B / 2, y0, z0], [-B / 2, y1, z1], [B / 2, y1, z1], c, BR, 5, 1); fl([-B / 2, v0, q0], [B / 2, v0, q0], [B / 2, v1, q1], [-B / 2, v1, q1], 0x5b3c22, BR, 3, 1)
        for x in (-0.23, 0.23):  # Messingbänder über die Wölbung
            (y2, z2), (y3, z3) = pt(w[i], 1.07), pt(w[i + 1], 1.07); L, R = x - 0.028, x + 0.028
            fl([R, y2, z2], [L, y2, z2], [L, y3, z3], [R, y3, z3], 0xc4963a, E); fl([L, y2, z2], [L, y0, z0], [L, y1, z1], [L, y3, z3], 0xa87e2c, E); fl([R, y0, z0], [R, y2, z2], [R, y3, z3], [R, y1, z1], 0xa87e2c, E)
    for s in (-1, 1):  # Giebel beidseits, von außen und innen
        A = [[s * B / 2, *pt(a, 1.02)] for a in w]; I = [[s * (B / 2 - W), *pt(a, 0.88)] for a in w]; b.netz(A, [tuple(range(n + 1))[::-s]], 0x7a522d, BR, False); b.netz(I, [tuple(range(n + 1))[::s]], 0x5b3c22, BR, False)
        for i in range(n): fl([s * (B / 2 + 0.006), *pt(w[i], 1.05)], [s * (B / 2 + 0.006), *pt(w[i], 0.86)], [s * (B / 2 + 0.006), *pt(w[i + 1], 0.86)], [s * (B / 2 + 0.006), *pt(w[i + 1], 1.05)], EISEN, E) if s < 0 else fl([s * (B / 2 + 0.006), *pt(w[i], 0.86)], [s * (B / 2 + 0.006), *pt(w[i], 1.05)], [s * (B / 2 + 0.006), *pt(w[i + 1], 1.05)], [s * (B / 2 + 0.006), *pt(w[i + 1], 0.86)], EISEN, E)
        b.kasten(W, 0.016, T, s * (B / 2 - W / 2), 0.0, Z, 0x6b4828, BR, 0.003)
    for z in (0.0, T): b.kasten(B, 0.016, W, 0, 0.0, z + (W / 2 if z == 0 else -W / 2), 0x6b4828, BR, 0.003)
    b.kasten(0.075, 0.12, 0.016, 0, -0.025, T + 0.018, 0xe0b850, E, 0.007); b.rohr([[-0.022, -0.075, T + 0.03, 0.007], [0, -0.092, T + 0.036, 0.007], [0.022, -0.075, T + 0.03, 0.007]], EISEN, E, 6)
    for x in (-0.23, 0.23):
        for a in (0.45, 1.1, 2.0, 2.7): y, z = pt(a, 1.075); niete(b, x, y, z, math.pi / 2 - math.atan2(math.sin(a) * Z, math.cos(a) * hoch))
    return fertig(b, 'deckel', 300)


def schatz():
    b = Bau(412); E = M['metall']; n = 14; u, v = np.meshgrid(np.linspace(-1, 1, n + 1), np.linspace(-1, 1, n + 1)); u, v = u.ravel(), v.ravel()
    huegel = lambda x, z: H - 0.055 + 0.085 * (1 - x ** 2) * (1 - z ** 2) + 0.018 * math.sin(x * 5 + z * 3)
    V = np.stack([u * (B / 2 - W), [huegel(x, z) for x, z in zip(u, v)], v * (T / 2 - W)], 1); V[:, 1] += lib.rausch(V * 6, 1.0) * 0.02
    b.netz(V, [(j * (n + 1) + i, (j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1) for j in range(n) for i in range(n)], 0xb98a26, E)
    for i in range(95):
        x, z = b.r(-0.93, 0.93), b.r(-0.9, 0.9); b.dreh([[0.027, 0], [0.027, 0.007], [0.021, 0.0085], [0.002, 0.007]], x * (B / 2 - W), huegel(x, z) + b.r(0.0, 0.016), z * (T / 2 - W), b.ton(GOLD, 0.14), E, 9, rx=b.r(-0.7, 0.7), rz=b.r(-0.7, 0.7))
    kelch = [[0.036, 0], [0.034, 0.008], [0.01, 0.018], [0.009, 0.05], [0.014, 0.056], [0.034, 0.075], [0.042, 0.115], [0.037, 0.115], [0.028, 0.078], [0.002, 0.07]]
    b.dreh(kelch, 0.19, huegel(0.55, 0.1) - 0.01, 0.02, 0xf0c552, E, 14, rx=0.25, rz=-0.35); b.dreh(kelch, -0.24, huegel(-0.7, -0.4) + 0.012, -0.06, 0xdfe3e8, E, 14, rx=1.2, rz=0.5)
    # Krone, Edelsteine und Perlenkette
    x0, z0 = -0.06, 0.03; y0 = huegel(-0.17, 0.1) + 0.012; w = np.arange(20) / 20 * 2 * math.pi; r = 0.062
    P = [[x0 + math.sin(a) * r * k, y0 + y, z0 + math.cos(a) * r * k] for k, h in ((1, 0), (1.1, 1), (1.06, 1), (0.95, 0)) for i, a in enumerate(w) for y in [h * (0.075 if i % 4 == 0 else 0.032)]]
    K = [(j * 20 + i, j * 20 + (i + 1) % 20, (j + 1) * 20 + (i + 1) % 20, (j + 1) * 20 + i) for j in range(3) for i in range(20)]; b.netz(P, K, 0xf4c94f, E, False); b.netz(P, [q[::-1] for q in K], 0xc99a2e, E, False)
    for i in range(5): a = w[i * 4]; b.netz(lib.ikosaeder(1)[0] * 0.0095 + [x0 + math.sin(a) * r * 1.12, y0 + 0.08, z0 + math.cos(a) * r * 1.12], lib.ikosaeder(1)[1], [0xc2182b, 0x1f6fd0][i % 2], lib.GLAS)
    for i in range(12): x, z = b.r(-0.85, 0.85), b.r(-0.7, 0.85); V, F = lib.ikosaeder(1); b.netz(V * [0.016, 0.012, 0.016] + [x * (B / 2 - W), huegel(x, z) + 0.022, z * (T / 2 - W)], F, [0xc2182b, 0x1f6fd0, 0x1f9d55, 0x8a35c4][i % 4], lib.GLAS, False)
    for i in range(26): k = i / 25; x = 0.02 + 0.26 * k; z = 0.55 * math.sin(k * 5) + 0.25; V, F = lib.ikosaeder(1); b.netz(V * 0.0095 + [x, huegel(x / (B / 2), min(0.9, z)) + 0.02, min(0.9, z) * (T / 2 - W)], F, 0xf3ece0, M['putz'])
    return fertig(b, 'schatz', 700, 0.12, 0.0)


def schein():
    """Lichtfaecher aus der offenen Truhe: Farbe läuft nach außen und oben auf Schwarz aus, das Spiel zeichnet ihn additiv"""
    b = Bau(413); nu, nv = 12, 10
    def faecher(P, C): b.netz(P, [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)], np.array(C), 0)
    for k in range(7):
        a = k / 7 * math.pi; e = 1 / math.hypot(math.cos(a) / (B * 0.5), math.sin(a) / (T * 0.5)); P, C = [], []
        for j in range(nv + 1):
            for i in range(nu + 1):
                v, u = j / nv, i / nu * 2 - 1; q = e * (0.86 + 0.95 * v) * u; P.append([math.cos(a) * q, H - 0.06 + v * 1.5, math.sin(a) * q]); g = (1 - v) ** 1.7 * (1 - u * u) ** 1.4 * (0.75 + 0.25 * math.cos(k * 2.4)); C.append([g, g * (0.66 + 0.12 * (1 - v)), g * (0.2 + 0.2 * (1 - v))])
        faecher(P, C)
    return [b.objekt('schein_a', 180)]


if __name__ == '__main__':
    lib.leer(); O = kasten() + deckel() + schatz() + schein(); pfad = os.path.join(lib.MODELLE, 'landschaft', 'truhe.glb'); tri = {o.name: lib.dreiecke(o) for o in O}; gr = lib.ausgeben(O, pfad)
    nah = {o.name: o for o in O}
    for o in O:
        if o.name.startswith('schein') or o.name.endswith('_b'): o.location = (0, 400, 0); o.hide_render = True
        else: lib.bekleide(o)
    d = nah['deckel_a']; d.location = (0, -SCHARNIER[2], SCHARNIER[1]); lib.sichern(os.path.join(lib.QUELLEN, 'props', 'truhe.blend')); lib.studio()
    for m in bpy.data.materials: m.use_backface_culling = True
    bpy.context.scene.cycles.samples = 24; V = os.path.join(lib.BILDER, 'landschaft')
    L = [lib.schau((0, 0.25, 0), 2.6, 0.5, 0.45, V + '/_t0.png', 640, 520, 60)]; d.rotation_euler = (-1.95, 0, 0)
    L += [lib.schau((0, 0.32, 0), 2.6, 0.5, 0.6, V + '/_t1.png', 640, 520, 60), lib.schau((0, 0.3, 0), 1.7, -0.3, 0.95, V + '/_t2.png', 640, 520, 60), lib.schau((0, 0.32, 0), 2.6, 2.6, 0.4, V + '/_t3.png', 640, 520, 60)]
    lib.tafel(L, V + '/truhe.jpg', 2); lib.melden('landschaft', 'truhe', datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=1)
