"""Skelette von Mensch, Hirsch, Wolf, Reiter und Zugpferd.

Jeder Knochen entsteht in der Ruhehaltung der Figur und wird mit der Endhaltung ihres Sturzes abgelegt
(src/render/bewegung.js, gereicht von build.mjs). So liegen die Gebeine genau dort, wo der Körper lag.
Aufruf: blender -b --factory-startup -P tools/blender/generate_gebeine.py -- <posen.json>
"""
import os, sys, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from lib import M, Bau

BEIN, MATT, HOHL = 0xe2d8bd, 0xcfc2a0, 0x2b2318


class Gerippe:
    def __init__(s, posen, saat, vor='', dick=1.0): s.dick = dick; s.P = posen; s.b = Bau(saat); s.vor = vor; s.wirr = {}
    def an(s, knochen):
        """Legt alles Folgende an den Knochen, jeder ein wenig aus dem Verband gerutscht"""
        q = s.P[s.vor + knochen]; T = np.eye(4); R = np.array(q['R']).reshape(3, 3); T[:3, :3] = R; T[:3, 3] = np.array(q['p']) - R @ np.array(q['ruhe']); S = s
        if knochen not in s.wirr: s.wirr[knochen] = [s.b.r(-0.012, 0.012), 0, s.b.r(-0.012, 0.012), s.b.r(-0.07, 0.07)]
        x, _, z, w = s.wirr[knochen]; p = np.array(q['p']); D = lib.lage(p[0] + x, p[1], p[2] + z, 0, w) @ lib.lage(*-p)
        class _:
            def __enter__(_s): S.b.stapel.append(D @ T); return S.b
            def __exit__(_s, *a): S.b.stapel.pop()
        return _()
    def ort(s, k): return np.array(s.P[s.vor + k]['ruhe'], float)
    def kugel(s, p, r, c=BEIN, stufe=2): V, F = lib.ikosaeder(min(stufe, 1) if s.dick > 1.5 else stufe); s.b.netz(V * r * (1 + (s.dick - 1) * 0.4) + np.array(p), F, s.b.ton(c, 0.05), M['putz'])
    def knochen(s, a, b, r, seg=6, dick=1.75, c=BEIN):
        """Röhrenknochen mit verdickten Enden"""
        a, b = np.array(a, float), np.array(b, float); r *= s.dick; s.b.rohr([[*(a + (b - a) * t), r * k] for t, k in ((0, dick * 0.55), (0.03, dick), (0.1, dick * 0.85), (0.2, 1), (0.5, 0.88), (0.8, 1), (0.9, dick * 0.85), (0.97, dick), (1, dick * 0.55))], s.b.ton(c, 0.06), M['putz'], seg)
    def stab(s, L, c=BEIN, seg=5): s.b.rohr([[*q[:3], q[3] * s.dick] for q in L], s.b.ton(c, 0.06), M['putz'], seg)
    def wirbel(s, a, b, n, r, dorn=1.4):
        a, b = np.array(a, float), np.array(b, float)
        for i in range(n): p = a + (b - a) * ((i + 0.5) / n); s.kugel(p, [r, r * 0.8, r], MATT, 1); s.stab([[p[0], p[1], p[2], r * 0.5], [*(p + (np.array([0, -0.3, -1]) if abs(b[1] - a[1]) > abs(b[2] - a[2]) else np.array([0, 1, -0.2])) * r * dorn), r * 0.25]], MATT, 4)
    def rippen(s, mitte, breit, hoch, tief, r, stehend):
        """Ein Rippenpaar; stehend: Mensch (Bogen nach vorn), sonst Vierbeiner (Bogen nach unten)"""
        s.nr = getattr(s, 'nr', 0) + 1
        if s.dick > 1.5 and s.nr % 2: return  # aus der Ferne wenige, kräftige Rippen
        for k in (-1, 1):
            L = []
            for w in np.linspace(0.12, 2.75, 8):
                x = k * math.sin(w) * breit; t = (1 - math.cos(w)) / 2; L.append([mitte[0] + x, mitte[1] - (hoch * t if stehend else tief * t), mitte[2] + (tief * t if stehend else -hoch * t), r * (1.1 - 0.35 * t)])
            s.stab(L, BEIN, 4)


def mensch(g):
    with g.an('huefte') as b:
        g.kugel([0, 0.985, -0.045], [0.045, 0.06, 0.028], MATT, 2)
        for s in (-1, 1):
            V, F = lib.ikosaeder(2); V = V * [0.062, 0.075, 0.017]; b.stapel.append(b.stapel[-1] @ lib.lage(s * 0.078, 1.0, -0.02, 0.15, s * 0.75, -s * 0.35)); b.netz(V, F, b.ton(BEIN, 0.05), M['putz']); b.stapel.pop()
            g.stab([[s * 0.1, 0.945, 0.0, 0.017], [s * 0.065, 0.905, 0.045, 0.013], [0, 0.905, 0.06, 0.013]]); g.stab([[s * 0.09, 0.93, -0.01, 0.016], [s * 0.06, 0.87, -0.015, 0.014], [s * 0.035, 0.9, 0.04, 0.011]])
        g.wirbel([0, 0.99, -0.035], [0, 1.08, -0.03], 2, 0.022)
    with g.an('ruecken'): g.wirbel([0, 1.08, -0.03], [0, 1.24, -0.045], 4, 0.021)
    with g.an('brust') as b:
        g.wirbel([0, 1.24, -0.05], [0, 1.46, -0.045], 6, 0.019)
        for i in range(7): t = i / 6; g.rippen([0, 1.43 - t * 0.2, -0.045], [0.075, 0.105, 0.122, 0.13, 0.133, 0.13, 0.118][i], 0.05, 0.15 + 0.03 * math.sin(t * 3), 0.0085, True)
        b.kasten(0.034, 0.17, 0.012, 0, 1.33, 0.115, BEIN, M['putz'], 0.005, rx=-0.12)
        for s in (-1, 1):
            g.stab([[s * 0.02, 1.43, 0.085, 0.01], [s * 0.09, 1.45, 0.07, 0.008], [s * 0.165, 1.445, 0.0, 0.01]])
            V, F = lib.ikosaeder(1); b.stapel.append(b.stapel[-1] @ lib.lage(s * 0.115, 1.36, -0.075, 0.1, s * 0.35, s * 0.12)); b.netz(V * [0.045, 0.075, 0.009], F, b.ton(BEIN, 0.05), M['putz']); b.stapel.pop()
    with g.an('hals'): g.wirbel([0, 1.47, -0.03], [0, 1.57, -0.012], 4, 0.016)
    with g.an('kopf') as b: schaedel(g, b)
    for k in 'RL':
        o = lambda n: g.ort(n + k); s = -1 if k == 'R' else 1
        with g.an('arm' + k): g.knochen(o('arm'), o('unter'), 0.0125)
        with g.an('unter' + k): a, e = o('unter'), o('hand'); q = np.array([0, 0.004, 0.014]); g.knochen(a + q, e + q, 0.0085, 5); g.knochen(a - q, e - q * 0.8, 0.0075, 5)
        with g.an('hand' + k):
            a, e = o('hand'), o('finger'); v = e - a
            for i in range(4): z = np.array([0, 0, (i - 1.5) * 0.02]); g.stab([[*(a + z * 0.5), 0.007], [*(a + v * 1.0 + z), 0.0062], [*(a + v * 1.6 + z * 1.15), 0.0055], [*(a + v * (2.0 - abs(i - 1.4) * 0.12) + z * 1.2), 0.0035]], BEIN, 4)
            g.stab([[*a, 0.007], [*(a + v * 0.7 + [0, 0, 0.045]), 0.0055], [*(a + v * 1.15 + [0, 0, 0.055]), 0.0035]], BEIN, 4)
        with g.an('bein' + k): g.knochen(o('bein'), o('schien') + [0, 0.012, 0], 0.0165, 7); g.kugel(o('bein') - [s * 0.012, -0.005, 0], 0.025, BEIN, 1)
        with g.an('schien' + k): g.knochen(o('schien') - [s * 0.006, 0.012, 0], o('fuss') - [s * 0.006, 0, 0], 0.0135, 6); g.knochen(o('schien') + [s * 0.026, -0.03, -0.012], o('fuss') + [s * 0.022, 0, -0.008], 0.0068, 4); g.kugel(o('schien') + [0, 0.005, 0.028], 0.018, BEIN, 1)
        with g.an('fuss' + k):
            a = o('fuss'); g.kugel(a + [0, -0.04, -0.03], [0.022, 0.024, 0.036], BEIN, 1); g.kugel(a + [0, -0.03, 0.02], [0.025, 0.017, 0.03], BEIN, 1)
            for i in range(5): x = (i - 2) * 0.016; g.stab([[a[0] + x * 0.7, a[1] - 0.042, a[2] + 0.035, 0.0075], [a[0] + x * 1.1, a[1] - 0.062, a[2] + 0.115, 0.006], [a[0] + x * 1.2, a[1] - 0.07, a[2] + 0.165 - abs(x) * 0.4, 0.004]], BEIN, 4)


def schaedel(g, b):
    P = M['putz']; g.kugel([0, 1.68, -0.005], [0.074, 0.082, 0.094], BEIN, 3); g.kugel([0, 1.635, 0.055], [0.052, 0.055, 0.036], BEIN, 2)
    for s in (-1, 1):
        g.kugel([s * 0.028, 1.655, 0.082], [0.018, 0.017, 0.012], HOHL, 2); g.stab([[s * 0.02, 1.68, 0.088, 0.006], [s * 0.045, 1.678, 0.08, 0.007], [s * 0.065, 1.66, 0.055, 0.007], [s * 0.066, 1.635, 0.03, 0.008], [s * 0.045, 1.627, 0.075, 0.008]], BEIN, 5)
        g.stab([[s * 0.058, 1.645, 0.0, 0.009], [s * 0.054, 1.59, 0.012, 0.011], [s * 0.034, 1.567, 0.062, 0.011], [0, 1.565, 0.084, 0.012]], BEIN, 5)  # Unterkiefer
    b.netz([[0, 1.645, 0.096], [-0.011, 1.618, 0.092], [0.011, 1.618, 0.092]], [(0, 1, 2)], HOHL, 0, False)
    for i in range(8): x = (i - 3.5) * 0.0078; z = 0.088 - x * x * 9; b.kasten(0.0066, 0.013, 0.006, x, 1.598, z, 0xefe7d2, P, 0); b.kasten(0.0064, 0.011, 0.006, x, 1.582, z - 0.002, 0xe9dfc6, P, 0)


def tier(g, k, geweih=False, huf=True, schnauze=0.3, kiefer=1.0):
    """k: Dicke der Knochen; Maße kommen aus dem Skelett der Figur"""
    o = g.ort; P = M['putz']; ru, be, br, ha, h2, ko, ki = (o(n) for n in ('rumpf', 'becken', 'brust', 'hals', 'hals2', 'kopf', 'kiefer')); L = br[2] - be[2]; hoch = ru[1]
    with g.an('rumpf'): g.wirbel(be + [0, 0, 0.04], [0, hoch, be[2] + L * 0.52], 6, k * 1.35, 2.2)
    with g.an('brust') as b:
        a = [0, hoch, be[2] + L * 0.52]; g.wirbel(a, ha, 7, k * 1.4, 2.6); T = o('voR')[1]
        for i in range(8): t = i / 7; z = br[2] + 0.12 * L - t * L * 0.62; g.rippen([0, hoch - 0.01, z], hoch * (0.115 + 0.055 * math.sin(0.5 + t * 2.2)), hoch * 0.07, hoch * (0.36 + 0.08 * math.sin(0.4 + t * 2)), k * 0.55, False)
        g.stab([[0, hoch - hoch * 0.36, br[2] + 0.12 * L, k * 0.8], [0, hoch - hoch * 0.44, br[2] - 0.15 * L, k * 0.9], [0, hoch - hoch * 0.44, br[2] - 0.38 * L, k * 0.7]])
        for s in 'RL':
            v = o('vo' + s); q = np.array([v[0] * 0.75, hoch * 0.985, v[2] - 0.12 * L]); m = (v + q) / 2; r = np.linalg.norm(q - v)
            S = [v + [0, 0, 0.015], v - [0, 0, 0.02], q - [0, 0, r * 0.32], q + [0, 0, r * 0.28], v + [np.sign(v[0]) * k * 0.8, 0, 0], q + [np.sign(v[0]) * k * 0.8, 0, 0]]; F = [(0, 4, 5, 3), (4, 1, 2, 5), (3, 5, 2), (1, 4, 0), (0, 3, 2, 1)]
            b.netz(S, F if v[0] > 0 else [w[::-1] for w in F], b.ton(BEIN, 0.05), P)
    with g.an('becken') as b:
        g.wirbel(o('schweif'), be + [0, 0, 0.04], 3, k * 1.3)
        for s in 'RL': h = o('ho' + s); g.stab([[h[0] * 0.55, hoch, be[2] + 0.06 * L, k * 1.5], [h[0] * 0.8, hoch - 0.02, be[2] - 0.04 * L, k * 1.6], [h[0], h[1], h[2], k * 1.9], [h[0] * 0.6, h[1] - 0.01, h[2] - 0.12 * L, k * 1.3]], BEIN, 6)
    with g.an('hals'): g.wirbel(ha, h2, 4, k * 1.7, 1.2)
    with g.an('hals2'): g.wirbel(h2, ko, 3, k * 1.6, 1.1)
    with g.an('schweif'): g.wirbel(o('schweif2'), o('schweif'), 4, k * 0.7, 0.8)
    with g.an('kopf') as b:
        v = ki - ko; v = np.array([0, v[1] * 0.55, v[2]]); v /= np.linalg.norm(v); q = np.array([0, v[2], -v[1]]); S = schnauze; p = lambda t, y: ko + v * S * t + q * S * y
        g.kugel(p(0.12, 0.04), [S * 0.17, S * 0.17, S * 0.22], BEIN, 2); w = [(0.05, 0.02, 0.15), (0.3, 0.03, 0.155), (0.5, 0.0, 0.115), (0.75, -0.02, 0.085), (0.95, -0.03, 0.07), (1.0, -0.035, 0.045)]
        b.rohr([[*p(t, y), S * r] for t, y, r in w], b.ton(BEIN, 0.05), P, 9)
        for s in (-1, 1):
            g.kugel(p(0.33, 0.06) + [s * S * 0.115, 0, 0], [S * 0.05, S * 0.055, S * 0.06], HOHL, 1); g.kugel(p(0.96, 0.01) + [s * S * 0.03, 0, 0], [S * 0.03, S * 0.03, S * 0.05], HOHL, 1)
            if geweih:
                f = lambda x, y, z, r: [*(p(0.1, 0.18) + np.array([s * x, 0, 0]) + q * y + v * z), r]
                b.rohr([f(0.03, 0, 0, 0.014), f(0.08, 0.1, -0.05, 0.012), f(0.17, 0.22, -0.09, 0.011), f(0.21, 0.36, -0.07, 0.009), f(0.18, 0.5, -0.02, 0.004)], 0x9a7d55, P, 6)
                for A, E in ((f(0.055, 0.05, -0.02, 0.009), f(0.09, 0.1, 0.12, 0.003)), (f(0.15, 0.19, -0.085, 0.009), f(0.2, 0.27, 0.05, 0.003)), (f(0.21, 0.35, -0.07, 0.008), f(0.29, 0.45, -0.12, 0.003))): b.rohr([A, E], 0xa88c63, P, 5)
    with g.an('kiefer'):
        for s in (-1, 1): g.stab([[*(p(0.08, -0.1) + [s * S * 0.13, 0, 0]), S * 0.05], [*(p(0.25, -0.24 * kiefer) + [s * S * 0.11, 0, 0]), S * 0.055], [*(p(0.6, -0.19 * kiefer) + [s * S * 0.06, 0, 0]), S * 0.04], [*(p(0.95, -0.12 * kiefer) + [s * S * 0.02, 0, 0]), S * 0.03]])
    for s in 'RL':
        for A, d in (('v', 1.0), ('h', 1.15)):
            K = [A + n + s for n in 'oufh']
            for i in range(3):
                with g.an(K[i]): g.knochen(o(K[i]), o(K[i + 1]), k * d * [1.25, 1.05, 0.85][i], 6 if i < 2 else 5)
            with g.an(K[3]) as b:
                h = o(K[3]); f = np.array([h[0], 0.02, h[2] + h[1] * 0.45 + 0.01]); g.knochen(h, f, k * 0.8, 5)
                if huf: b.dreh([[k * 2.6, -0.02], [k * 2.1, k * 1.6], [k * 0.4, k * 1.9]], *f, 0x4a3c2c, P, 8)
                else: [g.stab([[*f, k * 0.6], [f[0] + (i - 1) * 0.018, 0.012, f[2] + 0.055, k * 0.35]], BEIN, 4) for i in range(3)]


def lege(b):
    """Ohne Fleisch sacken die Knochen zusammen: tiefer, und keiner schwebt unter oder über dem Boden"""
    v = np.concatenate(b.v); u = max(0.0, np.percentile(v[:, 1], 3)); b.v = [np.stack([q[:, 0], np.maximum(-0.02, (q[:, 1] - u) * 0.85 + 0.03), q[:, 2]], 1) for q in b.v]


if __name__ == '__main__':
    POSEN = json.load(open(lib.argumente()[-1], encoding='utf8'))['gebeine']; lib.leer(); O = []
    for i, (name, P) in enumerate(POSEN.items()):
        for l, dick in (('a', 1.15), ('b', 2.0)):  # Fernstufe mit kräftigeren Knochen, sonst gehen sie im Gras unter
            g = Gerippe(P, 700 + i, dick=dick)
            if name.startswith('mensch'): mensch(g)
            elif name == 'hirsch': tier(g, 0.0125, True, schnauze=0.27)
            elif name == 'wolf': tier(g, 0.0095, False, False, 0.25, 0.8)
            else:
                tier(g, 0.021, schnauze=0.56)
                if name == 'reiter': g.vor = 'r_'; mensch(g)
            lege(g.b); o = g.b.objekt(f'{name}_{l}', 50)
            if l == 'b': k = lib.stufe(o, 1500 if name == 'reiter' else 900, 'k'); bpy.data.objects.remove(o); o = k; o.name = f'{name}_b'
            lib.verschatte(o, 0.3, 32); lib.verwittere(o, 0.25, 0.45); O.append(o)
    pfad = os.path.join(lib.MODELLE, 'landschaft', 'gebeine.glb'); tri = {o.name: lib.dreiecke(o) for o in O}; gr = lib.ausgeben(O, pfad); nah = [o for o in O if o.name.endswith('_a')]
    for o in O:
        i = nah.index(o) if o in nah else -1; o.location = ((i % 4 - 1.5) * 2.7, (i // 4) * 2.9, 0) if i >= 0 else (0, 400, 0)
        if i >= 0: lib.bekleide(o)
    lib.sichern(os.path.join(lib.QUELLEN, 'props', 'gebeine.blend')); lib.studio(); bpy.context.scene.cycles.samples = 16; V = os.path.join(lib.BILDER, 'landschaft')
    lib.tafel([lib.schau((0, 0, -1.4), 17, 0.0, 0.95, V + '/_g0.png', 1400, 800, 55), lib.schau((-2.7, 0.1, 0), 6.5, 0.2, 0.7, V + '/_g1.png', 1400, 800, 55)], V + '/gebeine.jpg', 1)
    lib.melden('landschaft', 'gebeine', datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=len(nah))
