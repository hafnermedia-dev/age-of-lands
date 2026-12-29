"""Bäume aus Raumkolonisierung: Äste wachsen auf Lichtpunkte in der Krone zu, Halbmesser folgen dem Rohrmodell.
Je Art fünf Gestalten in zwei Netzstufen; das Fernbild nimmt das Spiel aus der ersten Stufe auf."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
import lib
from lib import M

# Kacheln in public/assets/textures/laub.webp, siehe bake_textures.py
KACHEL = {'eiche': 0, 'birke': 1, 'buche': 2, 'ahorn': 3, 'fichte': 4, 'tanne': 5, 'kiefer': 6, 'zweig': 7}
GESTALTEN = 5
ARTEN = {
    # h: Höhe, st: kahler Stamm, b: Kronenhalbmesser, r: Stammhalbmesser, zahl: Lichtpunkte, karte: Größe, dicht: Karten je Zweigende
    'eiche': dict(h=3.7, st=0.8, b=2.15, r=0.17, zahl=420, karte=0.62, dicht=5, mat='borke_eiche', c=(0.105, 0.078, 0.052), form='breit', haeng=0.0),
    'birke': dict(h=4.3, st=1.15, b=1.0, r=0.085, zahl=300, karte=0.52, dicht=5, mat='borke_birke', c=(0.62, 0.59, 0.53), form='schlank', haeng=0.55),
    'buche': dict(h=4.1, st=1.0, b=1.5, r=0.15, zahl=400, karte=0.6, dicht=5, mat='schlicht', c=(0.185, 0.17, 0.142), form='ei', haeng=0.1),
    'ahorn': dict(h=3.8, st=0.9, b=1.45, r=0.14, zahl=380, karte=0.62, dicht=5, mat='borke_eiche', c=(0.15, 0.125, 0.10), form='rund', haeng=0.05),
    'tot': dict(h=3.6, st=0.9, b=1.45, r=0.15, zahl=420, karte=0, dicht=0, mat='borke_eiche', c=(0.21, 0.19, 0.165), form='breit', haeng=0.0),
}
NADEL = {
    'fichte': dict(h=4.7, r=0.13, b=1.25, W=23, mat='borke_kiefer', c=(0.10, 0.065, 0.042), hang=-0.30, auf=0.75, karte=0.72),
    'tanne': dict(h=5.0, r=0.14, b=1.1, W=25, mat='borke_eiche', c=(0.155, 0.135, 0.115), hang=0.02, auf=0.35, karte=0.6),
}


def huelle(form, t):
    """Kronenbreite über die Kronenhöhe t in 0…1"""
    return {'breit': (4 * t * (1 - t) * 0.55 + 0.45 * (1 - t ** 3)) * min(1, t * 5 + 0.25), 'schlank': math.sin(math.pi * min(1, t * 0.86 + 0.13)) ** 0.8, 'ei': math.sin(math.pi * min(1, t * 0.8 + 0.16)) ** 0.62, 'rund': math.sqrt(max(0, 1 - (2 * t - 0.95) ** 2 * 0.98))}[form]


def wachse(P, R):
    H, st = P['h'] * R.uniform(0.92, 1.08), P['st'] * R.uniform(0.85, 1.15); beule = [(R.uniform(0, 6.28), R.uniform(0.15, 0.95), R.uniform(0.7, 1.12)) for _ in range(11)]; L = []
    while len(L) < P['zahl']:
        t, a = R.random(), R.uniform(0, 6.283); q = 0.5
        for (ba, bt, bs) in beule:
            d = math.cos(a - ba) * 0.5 + 0.5; q = max(q, bs * d ** 2.4 * math.exp(-((t - bt) / 0.24) ** 2))
        rad = P['b'] * huelle(P['form'], t) * q * math.sqrt(R.uniform(0.12, 1)); L.append((math.cos(a) * rad, st + t * (H - st), math.sin(a) * rad))
    L = np.array(L); D = 0.15; kn = [np.array([0, -0.12, 0.0])]; el = [-1]; lean = R.normal(size=2) * 0.016; k = 0
    while kn[-1][1] < st: k += 1; kn.append(kn[-1] + np.array([lean[0] + math.sin(k * 0.9) * 0.008, D, lean[1] + math.cos(k * 0.7) * 0.008])); el.append(len(kn) - 2)
    leb = np.ones(len(L), bool)
    for _ in range(90):
        K = np.array(kn); d = np.linalg.norm(L[leb][:, None] - K[None], axis=2)
        if not len(d): break
        nah = d.argmin(1); w = {}
        for i, (n, q) in enumerate(zip(nah, d.min(1))):
            if q < 1.15: v = L[leb][i] - K[n]; w.setdefault(n, []).append(v / (np.linalg.norm(v) + 1e-9))
        if not w: break
        neu = 0
        for n, v in w.items():
            e = np.mean(v, 0) + R.normal(size=3) * 0.13; vor = K[n] - K[el[n]] if el[n] >= 0 else np.array([0, 1, 0]); e = e / (np.linalg.norm(e) + 1e-9) + 0.45 * vor / (np.linalg.norm(vor) + 1e-9); e /= np.linalg.norm(e) + 1e-9; p = K[n] + e * D
            if np.min(np.linalg.norm(K - p, axis=1)) > D * 0.45: kn.append(p); el.append(n); neu += 1
        if not neu: break
        K = np.array(kn); leb &= np.min(np.linalg.norm(L[:, None] - K[None], axis=2), 1) > 0.24
    return np.array(kn), el, H, st


def halbmesser(kn, el, r0):
    n = len(kn); kind = [[] for _ in range(n)]; r = np.zeros(n)
    for i in range(1, n): kind[el[i]].append(i)
    for i in range(n - 1, -1, -1): r[i] = sum(r[k] ** 2.35 for k in kind[i]) ** (1 / 2.35) if kind[i] else 0.0075
    f = r0 / r[0]; return np.where(r > 0.02, r * (1 + (f - 1) * np.clip((r - 0.02) / (r[0] - 0.02 + 1e-9), 0, 1)), r), kind


class Pflanze(lib.Bau):
    """Bau mit Blattkarten: eigene Bildkoordinaten, Biegsamkeit und Phase je Punkt"""
    def __init__(self, seed): super().__init__(seed); self.uv, self.fl, self.ph, self.no, self.al = [], [], [], [], []

    def netz(self, v, f, c, m=0, glatt=True, uv=None, fl=None, ph=0.0, no=None, al=None):
        k = len(np.reshape(v, (-1, 3))); super().netz(v, f, c, m)
        self.uv.append(np.zeros((k, 2)) if uv is None else uv); self.fl.append(np.clip(np.asarray(v).reshape(-1, 3)[:, 1] * 0.03, 0, 0.3) if fl is None else fl); self.ph.append(np.full(k, ph)); self.no.append(np.zeros((k, 3)) if no is None else no); self.al.append(np.full(k, -1.0) if al is None else al); return self

    def karte(self, p, d, s, L, B, kach, mitte, rad, hell, ph, knick=0.1, reihen=3, flex=0.55):
        n = np.cross(d, s); V, U = [], []
        for i in range(reihen):
            t = i / (reihen - 1)
            for e in (-0.5, 0.5): q = p + d * L * t + n * (-knick * L * t * t) + s * B * e * (1 - 0.0 * t) - n * abs(e) * 0.0; V.append(q); U.append((e + 0.5, t))
        V = np.array(V); U = np.array(U); N = V - mitte; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9; N = N * 0.8 + n * np.sign(n @ (p + d * L * 0.5 - mitte) + 1e-9) * 0.35 + [0, 0.25, 0]; N /= np.linalg.norm(N, axis=1)[:, None]
        t = np.clip(np.linalg.norm((V - mitte) / rad, axis=1), 0, 1); al = 0.30 + 0.70 * t ** 1.8 * (0.62 + 0.38 * np.clip((V[:, 1] - mitte[1]) / rad[1] + 0.55, 0, 1))
        F = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(reihen - 1)]
        return self.netz(V, F, np.tile(np.array(hell) * 0.5, (len(V), 1)), 255, uv=np.stack([(kach % 4 + U[:, 0] * 0.984 + 0.008) / 4, (kach // 4 + U[:, 1] * 0.984 + 0.008) / 2], 1), fl=flex * (0.4 + 0.6 * U[:, 1]), ph=ph, no=N, al=al)

    def fertig(self, name):
        o = self.objekt(name, 60); me = o.data; lib.punkte(me, '_FLEX', 'FLOAT', np.concatenate(self.fl)); lib.punkte(me, '_PH', 'FLOAT', np.concatenate(self.ph)); lib.punkte(me, '_NX', 'FLOAT_VECTOR', np.concatenate(self.no))
        uv = np.concatenate(self.uv); l = me.uv_layers.new(name='UVMap'); ix = np.zeros(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', ix); l.data.foreach_set('uv', uv[ix].astype(np.float32).reshape(-1)); al = np.concatenate(self.al); return o, al


def holz(b, kn, el, r, kind, P, grob, ab):
    """Ketten entlang des jeweils stärksten Kindes; Ansatz greift in den Mutterast"""
    lauf = [(0, None)]
    while lauf:
        i, vater = lauf.pop(); K = [i]
        while kind[i]:
            g = sorted(kind[i], key=lambda q: -r[q]); lauf += [(q, i) for q in g[1:]]; i = g[0]; K.append(i)
        if r[K[0]] < ab: continue
        K = [q for q in K if r[q] >= ab * 0.55]
        L = [[*kn[vater], r[K[0]] * 1.15]] if vater is not None else []; L += [[*kn[q], r[q]] for q in K]
        if vater is None:
            for q in L:
                q[3] *= 1 + 0.55 * math.exp(-max(0, q[1] + 0.1) * 5)
        if len(L) < 2: continue
        L[-1][3] *= 0.4; schritt = 2 if grob else 1; L = L[:-1][::schritt] + [L[-1]]; R = L[0][3]
        c = np.array(P['c']) * b.r(0.9, 1.1); b.rohr(L, tuple(c), M[P['mat']], (6 if R > 0.06 else 3) if grob else 12 if R > 0.09 else 7 if R > 0.035 else 4 if R > 0.016 else 3, False)


def wurzeln(b, r0, P, n):
    for i in range(n):
        a = i / n * 6.283 + b.r(0, 0.7); q = b.r(2.0, 3.6); d = np.array([math.cos(a), 0, math.sin(a)]); s = np.array([-d[2], 0, d[0]]) * b.r(-0.5, 0.5)
        b.rohr([[*(d * r0 * k + s * r0 * w * w + [0, y * r0, 0]), r0 * e] for k, y, e, w in ((0.15, 2.0, 0.35, 0), (0.85, 1.0, 0.46, 0.2), (1.6, 0.35, 0.36, 0.6), (q, 0.0, 0.22, 1), (q + 0.8, -0.5, 0.06, 1.3))], P['c'], M[P['mat']], 7, False)


def laub(art, g, grob):
    P = ARTEN[art]; R = np.random.default_rng(1000 + g * 37 + len(art) * 101); kn, el, H, st = wachse(P, R); r0 = P['r'] * R.uniform(0.9, 1.12); r, kind = halbmesser(kn, el, r0); b = Pflanze(g * 7 + 3)
    holz(b, kn, el, r, kind, P, grob, 0.026 if grob else (0.0085 if art == 'tot' else 0.0115))
    if not grob: wurzeln(b, r0, P, 7)
    if not P['karte']: return b
    en = [i for i in range(len(kn)) if r[i] < 0.0125 and kn[i][1] > st * 0.9]; mitte = kn[en].mean(0); rad = np.abs(kn[en] - mitte).max(0) + 0.25; spitz = [i for i in en if not kind[i]] + [i for i in en if kind[i] and i % 3 == 0]
    ziel = 150 if grob else 560; f = ziel / (len(spitz) * P['dicht']); gr = P['karte'] * (1.75 if grob else 1.0)
    for i in spitz:
        vor = kn[i] - kn[el[i]]; vor /= np.linalg.norm(vor) + 1e-9; ton = R.uniform(0.86, 1.14)
        for _ in range(P['dicht']):
            if R.random() > f: continue
            aus = kn[i] - mitte; aus /= np.linalg.norm(aus) + 1e-9; d = vor * 0.55 + aus * 0.55 + R.normal(size=3) * 0.55 - [0, P['haeng'], 0]; d /= np.linalg.norm(d); s = np.cross(d, R.normal(size=3) * 0.7 + [0, 1.0, 0]); s /= np.linalg.norm(s) + 1e-9; q = gr * R.uniform(0.78, 1.22)
            b.karte(kn[i] - d * q * 0.22, d, s, q, q, KACHEL[art], mitte, rad, (ton, ton * R.uniform(0.97, 1.03), ton * 0.96), R.random(), 0.16, 2 if grob else 3)
    return b


def nadel(art, g, grob):
    P = NADEL[art]; R = np.random.default_rng(500 + g * 31 + len(art)); b = Pflanze(g + 60); H = P['h'] * R.uniform(0.9, 1.08); lx, lz, w0 = *(R.normal(size=2) * 0.025), R.uniform(0, 6)
    at = lambda y: np.array([lx * y + math.sin(y * 1.3 + w0) * 0.03, y, lz * y + math.cos(y * 1.1 + w0) * 0.03]); n = 5 if grob else 12
    b.rohr([[*at(-0.12 + i / n * (H * 0.98 + 0.12)), P['r'] * (1.5 if i == 0 else 1.08 - i / n * 0.98)] for i in range(n + 1)], P['c'], M[P['mat']], 5 if grob else 10, False)
    if not grob: wurzeln(b, P['r'] * 1.05, P, 6)
    W = int(P['W'] * (0.62 if grob else 1)); mitte0 = at(H * 0.45)
    for w in range(W):
        t = w / (W - 1); y = 0.5 + t ** 0.9 * (H - 0.62); B = (P['b'] * (1 - t) ** (0.85 if art == 'fichte' else 0.6) + 0.12) * R.uniform(0.86, 1.1); m = max(5, round((5 if grob else 8) * (1 - t * 0.45))); p = at(y)
        for i in range(m):
            if t < 0.5 and R.random() < 0.09: continue
            a = i / m * 6.283 + w * 1.9 + R.uniform(0, 0.55); dr = P['hang'] + t * P['auf'] + R.normal() * 0.07; d = np.array([math.cos(a), dr, math.sin(a)]); d /= np.linalg.norm(d); s = np.array([-math.sin(a), R.normal() * 0.14, math.cos(a)]); q = B * R.uniform(0.8, 1.16); ton = R.uniform(0.84, 1.16); m2 = p + [0, -0.35, 0]; rad = np.full(3, q + 0.25)
            if not grob and t < 0.75: b.rohr([[*p, 0.02 * (1.2 - t)], [*(p + d * q * 0.55 - [0, 0.02, 0]), 0.008]], P['c'], M[P['mat']], 3, False)
            b.karte(p, d, s, q, q * (0.95 if grob else 0.74), KACHEL[art], m2, rad, (ton, ton, ton), R.random(), 0.13 if art == 'fichte' else 0.03, 2 if grob else 3, 0.3)
            if not grob: z = s * 0.55 + np.cross(s, d) * 0.8 * R.choice([-1, 1]); b.karte(p, d, z / np.linalg.norm(z), q * 0.86, q * 0.46, KACHEL[art], m2, rad, (ton * 0.94,) * 3, R.random(), 0.1, 2, 0.3)
    for s in ((1, 0, 0), (0, 0, 1)): b.karte(at(H - 0.5), np.array([0, 1.0, 0]), np.array(s, float), 0.62, 0.3, KACHEL[art], at(H - 0.9), np.full(3, 0.7), (1, 1, 1), 0.3, 0, 2, 0.3)
    return b


def kiefer(g, grob):
    P = dict(c=(0.29, 0.125, 0.055), mat='borke_kiefer'); R = np.random.default_rng(900 + g * 17); b = Pflanze(g + 90); H = 4.5 * R.uniform(0.9, 1.1); r0 = 0.13; w0 = R.uniform(0, 6); l = R.normal(size=2) * 0.05
    at = lambda y: np.array([l[0] * y + math.sin(y * 1.1 + w0) * 0.09 * y / H, y, l[1] * y + math.cos(y * 0.9 + w0) * 0.09 * y / H]); n = 6 if grob else 13; unten = np.array([0.12, 0.085, 0.065])
    L = np.array([[*at(-0.12 + i / n * H), r0 * (1.5 if i == 0 else 1.05 - i / n * 0.9)] for i in range(n + 1)]); b.rohr(L, P['c'], M[P['mat']], 5 if grob else 10, False); y = b.v[-1][:, 1:2]; b.c[-1] = unten + (np.array(P['c']) - unten) * np.clip(y / H * 2 - 0.35, 0, 1)
    if not grob:
        wurzeln(b, r0 * 1.05, dict(c=tuple(unten), mat=P['mat']), 6)
        for _ in range(7): a, y = R.uniform(0, 6.28), R.uniform(0.9, 2.3); p = at(y); b.rohr([[*p, 0.024], [*(p + [math.cos(a) * 0.26, 0.02, math.sin(a) * 0.26]), 0.007]], (0.2, 0.17, 0.14), M['borke_kiefer'], 4, False)
    ast = 11; E = []
    for i in range(ast):
        t = i / (ast - 1); a = i * 2.4 + R.uniform(0, 0.7); y = H * (0.5 + 0.46 * t); q = (1.25 - t * 0.85) * R.uniform(0.7, 1.15); p = at(y); d = np.array([math.cos(a), 0, math.sin(a)]); e = p + d * q + [0, 0.10 + 0.32 * q, 0]; m1 = p + d * q * 0.45 + [0, -0.03, 0]; m2 = p + d * q * 0.75 + [0, 0.06, 0]
        b.rohr([[*p, 0.045 * (1.25 - t * 0.7)], [*m1, 0.034], [*m2, 0.022], [*e, 0.008]], P['c'], M[P['mat']], 3 if grob else 6, False); E.append((e, d))
        for s in (-1, 1): z = np.array([-d[2], 0, d[0]]) * s; f = m2 + z * q * 0.36 + [0, 0.12, 0] + d * 0.1; E.append((f, d * 0.5 + z)); grob or b.rohr([[*m1, 0.018], [*f, 0.006]], P['c'], M[P['mat']], 3, False)
    E += [(at(H * 0.99), np.array([0, 1.0, 0])), (at(H * 0.93) + [0.12, 0, 0.1], np.array([0.4, 0.6, 0.3]))]
    for p, d0 in E:
        ton = R.uniform(0.88, 1.12)
        for _ in range(4 if grob else 11): d = d0 * 0.4 + R.normal(size=3) * 0.55 + [0, 0.62, 0]; d /= np.linalg.norm(d); s = np.cross(d, R.normal(size=3)); s /= np.linalg.norm(s); q = R.uniform(0.40, 0.58) * (1.5 if grob else 1); b.karte(p - d * q * 0.25, d, s, q, q, KACHEL['kiefer'], p - [0, 0.28, 0], np.array([0.55, 0.62, 0.55]), (ton, ton, ton), R.random(), 0.08, 2, 0.4)
    return b


def eines(art, g, grob):
    b = nadel(art, g, grob) if art in NADEL else kiefer(g, grob) if art == 'kiefer' else laub(art, g, grob); o, al = b.fertig(f'{art}_{g}_{"b" if grob else "a"}'); me = o.data
    # Holz: gebackene Verschattung (nur Astwerk, das Laub ist im Backbild unsichtbar); Laub: Tiefe in der Krone
    n = lib.lese(me, '_NX'); ist = np.linalg.norm(n, axis=1) > 0.1; c = lib.lese(me, 'Color'); y = lib.orte(me)[:, 1]; kr = y[ist].min() if ist.any() else 99
    c[:, 3] = np.where(ist, al, np.clip(1 - np.clip((y - kr + 0.2) / 1.2, 0, 1) * 0.5, 0.45, 1) * np.clip(0.55 + y * 1.2, 0.55, 1)); lib.punkte(me, 'Color', 'FLOAT_COLOR', c); return o


def blattmaterial():
    p = os.path.join(lib.WURZEL, 'public', 'assets', 'textures', 'laub.webp'); m = bpy.data.materials.new('Laub'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(p); v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; x = t.nodes.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; s = t.nodes.new('ShaderNodeVectorMath'); s.operation = 'SCALE'; mm = t.nodes.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = 2
    t.links.new(i.outputs[0], x.inputs[0]); t.links.new(v.outputs[0], x.inputs[1]); t.links.new(v.outputs[1], mm.inputs[0]); t.links.new(x.outputs[0], s.inputs[0]); t.links.new(mm.outputs[0], s.inputs['Scale']); t.links.new(s.outputs[0], b.inputs[0]); t.links.new(i.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 0.7; return m


def bekleide(o, laubmat):
    me = o.data; m = lib.lese(me, '_MAT'); me.materials.clear(); st = int(m.min()); me.materials.append(laubmat); me.materials.append(lib.material(st)); me.polygons.foreach_set('material_index', np.array([0 if m[p.vertices[0]] > 200 else 1 for p in me.polygons], np.int32))


if __name__ == '__main__':
    arg = lib.argumente(); wahl = arg or ['fichte', 'kiefer', 'tanne', 'eiche', 'birke', 'buche', 'ahorn', 'tot']
    for art in wahl:
        lib.leer(); O = [eines(art, g, l) for g in range(GESTALTEN) for l in (False, True)]; pfad = os.path.join(lib.MODELLE, 'vegetation', art + '.glb'); gr = lib.ausgeben(O, pfad); tri = [lib.dreiecke(o) for o in O]
        lm = blattmaterial()
        for i, o in enumerate(O): bekleide(o, lm); o.location.x = (i // 2) * 4.2 - 8.4; o.location.y = (i % 2) * 400
        lib.sichern(os.path.join(lib.QUELLEN, 'vegetation', art + '.blend')); lib.studio(); bpy.context.scene.cycles.transparent_max_bounces = 10; bpy.context.scene.cycles.samples = 8
        V = os.path.join(lib.BILDER, 'vegetation'); T = [lib.schau((0, 2.2, 0), 26, 0.0, 0.25, V + f'/_{art}0.png', 1000, 380, 45), lib.schau((-8.4, 2, 0), 9.5, 0.5, 0.62, V + f'/_{art}1.png', 500, 420), lib.schau((-4.2, 1.1, 0), 4.2, 0.6, 0.15, V + f'/_{art}2.png', 500, 420)]
        lib.tafel(T[1:], V + f'/{art}_nah.jpg', 2); lib.tafel(T[:1], V + f'/{art}.jpg', 1)
        lib.melden('vegetation', art, datei=os.path.relpath(pfad, lib.WURZEL).replace('\\', '/'), bytes=gr, dreiecke=tri, stufen=2, varianten=GESTALTEN)
