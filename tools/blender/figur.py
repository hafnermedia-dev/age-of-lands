"""Baukasten für Figuren: weiche Formen als Distanzfelder (vernetzt mit OpenVDB), harte Teile als Züge und Drehkörper,
Hautgewichte, gebackene Verschattung, drei Netzstufen, Skelett und benannte Aktionen.

Maße in Metern, y oben, Blick nach +z, rechte Hand bei -x. Skelett und Posen kommen aus src/render über figur_posen.mjs.
Farben sind sRGB wie im Spiel; bei art > 0 ist 0,5 neutral und das Spiel färbt je Person (Volk, Haut, Haar, Tuch, Hose).
"""
import bpy, bmesh, math, os, sys
import numpy as np
import openvdb
from mathutils import Matrix
import lib

ART = dict(fest=0, team=1, haut=2, haar=3, tuch=4, hose=5, fell=6)
TON = {1: (0.16, 0.30, 0.62), 2: (0.84, 0.63, 0.49), 3: (0.30, 0.19, 0.12), 4: (0.62, 0.44, 0.28), 5: (0.46, 0.37, 0.26)}  # nur für Vorschaubilder
S40, C40 = math.sin(math.radians(40)), math.cos(math.radians(40))


# ---------- Rechnen ----------
def cl(x, a=0.0, b=1.0): return np.minimum(b, np.maximum(a, x))
def mix(a, b, k): return a + (b - a) * k
def sm(a, b, x): t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * 0.25
def smax(a, b, k): return -smin(-a, -b, k)
def hyp(*a): return np.sqrt(sum(q * q for q in a))


def _h3(x, y, z):
    h = (x.astype(np.uint32) * np.uint32(374761393)) ^ (y.astype(np.uint32) * np.uint32(668265263)) ^ (z.astype(np.uint32) * np.uint32(1274126177))
    h = (h ^ (h >> np.uint32(13))) * np.uint32(1274126177); return (h ^ (h >> np.uint32(16))).astype(np.float64) / 4294967296


def noise(x, y, z):
    x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)); X, Y, Z = (np.floor(q).astype(np.int64) for q in (x, y, z))
    a, b, c = ((lambda t: t * t * (3 - 2 * t))(p - q) for p, q in ((x, X), (y, Y), (z, Z))); g = lambda i, j, k: _h3(X + i, Y + j, Z + k)
    return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), a), mix(g(0, 1, 0), g(1, 1, 0), a), b), mix(mix(g(0, 0, 1), g(1, 0, 1), a), mix(g(0, 1, 1), g(1, 1, 1), a), b), c) * 2 - 1


def fbm(x, y, z, o=3):
    r, a, t = 0, 1, 0
    for _ in range(o): r = r + a * noise(x, y, z); t += a; a *= 0.5; x, y, z = x * 2.03 + 7, y * 2.03, z * 2.03 + 3
    return r / t


# ---------- Distanzfelder: Funktionen (x, y, z) → Abstand ----------
def rc(a, b, r1, r2=None):
    """Kegelstumpf mit runden Enden"""
    r2 = r1 if r2 is None else r2; bx, by, bz = (b[i] - a[i] for i in range(3)); L = bx * bx + by * by + bz * bz
    def f(x, y, z): px, py, pz = x - a[0], y - a[1], z - a[2]; t = cl((px * bx + py * by + pz * bz) / L); return hyp(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t)
    return f


def ell(c, r):
    def f(x, y, z): a, b, d = (x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]; k0, k1 = hyp(a, b, d), hyp(a / r[0], b / r[1], d / r[2]); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f


def box(c, h, r=0.01):
    def f(x, y, z): a, b, d = np.abs(x - c[0]) - h[0] + r, np.abs(y - c[1]) - h[1] + r, np.abs(z - c[2]) - h[2] + r; return hyp(np.maximum(a, 0), np.maximum(b, 0), np.maximum(d, 0)) + np.minimum(np.maximum(np.maximum(a, b), d), 0) - r
    return f


def sy(f): return lambda x, y, z: f(np.abs(x), y, z)


def un(k, *F):
    def f(x, y, z):
        d = F[0](x, y, z)
        for g in F[1:]: d = smin(d, g(x, y, z), k)
        return d
    return f


def ab(f, g, k=0.004): return lambda x, y, z: smax(f(x, y, z), -g(x, y, z), k)
def schnitt(f, g, k=0.004): return lambda x, y, z: smax(f(x, y, z), g(x, y, z), k)


def dreh_f(f, c, rx, ry=0.0, rz=0.0):
    R = lib.lage(rx=rx, ry=ry, rz=rz)[:3, :3]
    def g(x, y, z): x, y, z = x - c[0], y - c[1], z - c[2]; return f(*(R[0][i] * x + R[1][i] * y + R[2][i] * z + c[i] for i in range(3)))
    return g


def loft(reihen, e=2.3, rund=0.012):
    """Körper aus Querschnitten [y, halbe Breite, halbe Tiefe, Versatz z], weich verbunden; e = Eckigkeit"""
    r = np.array(sorted(tuple(q) + (0,) * (4 - len(q)) for q in reihen), float); ys = r[:, 0]; n = len(ys); y0, y1 = ys[0], ys[-1]
    def spline(v):
        m = np.zeros(n)
        if n > 2: m[1:-1] = (v[2:] - v[:-2]) / (ys[2:] - ys[:-2])
        def s(y): i = np.clip(np.searchsorted(ys, y, 'right') - 1, 0, n - 2); h = ys[i + 1] - ys[i]; t = cl((y - ys[i]) / h); t2, t3 = t * t, t * t * t; return (2 * t3 - 3 * t2 + 1) * v[i] + (t3 - 2 * t2 + t) * m[i] * h + (3 * t2 - 2 * t3) * v[i + 1] + (t3 - t2) * m[i + 1] * h
        return s
    X, Z, C = spline(r[:, 1]), spline(r[:, 2]), spline(r[:, 3])
    def f(x, y, z): rx, rz, c = X(y), Z(y), z - C(y); k = (np.abs(x / rx) ** e + np.abs(c / rz) ** e) ** (1 / e); return smax((k - 1) * np.minimum(rx, rz), np.maximum(y0 - y, y - y1), rund)
    return f


def wob(f, a, q, o=0): return lambda x, y, z: f(x, y, z) - a * fbm(x * q + o, y * q, z * q, 2)


# ---------- Vernetzen ----------
def grad(f, P, e=0.0012):
    x, y, z = P.T; g = np.stack([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], 1); l = np.linalg.norm(g, axis=1); return g / np.maximum(l, 1e-9)[:, None], l / (2 * e)


def grenzen(f, raum=(-0.72, -0.03, -0.45, 0.72, 2.15, 0.45), s=0.028):
    ax = [np.arange(raum[i], raum[i + 3] + s, s) for i in range(3)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); P = G[f(*G.T) < s * 0.95]
    if not len(P): raise RuntimeError('leeres Teil')
    return (*(P.min(0) - s), *(P.max(0) + s))


def vernetze(f, bb, cell):
    """Distanzfeld → Vierecke über OpenVDB; danach werden die Punkte auf die echte Fläche gezogen"""
    B = 4; n = [int(math.ceil((bb[i + 3] - bb[i]) / cell / B)) * B + B for i in range(3)]; o = np.array(bb[:3], float); band = cell * 3
    c = np.stack(np.meshgrid(*[np.arange(q // B) for q in n], indexing='ij'), -1).reshape(-1, 3); d = f(*(o + (c * B + (B - 1) / 2) * cell).T)
    val = np.repeat(np.repeat(np.repeat(np.where(d < 0, -band, band).reshape([q // B for q in n]), B, 0), B, 1), B, 2).astype(np.float32)
    nah = c[np.abs(d) < cell * 8]; w = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3); I = (nah[:, None] * B + w[None]).reshape(-1, 3)
    for k in range(0, len(I), 400000): q = I[k:k + 400000]; val[q[:, 0], q[:, 1], q[:, 2]] = np.clip(f(*(o + q * cell).T), -band, band)
    g = openvdb.FloatGrid(band); g.copyFromArray(val); V, T, Q = g.convertToPolygons(isovalue=0.0, adaptivity=0.0); P = V.astype(float) * cell + o; P0 = P.copy()
    for _ in range(3): N, l = grad(f, P, cell * 0.2); P = P - N * np.clip(f(*P.T) / np.maximum(l, 0.5), -cell * 0.5, cell * 0.5)[:, None]
    weit = np.linalg.norm(P - P0, axis=1) > cell * 0.9; P[weit] = P0[weit]; F = [tuple(q) for q in Q.tolist()] + [tuple(q) for q in T.tolist()]
    if F:
        a = np.array([q[:3] for q in F[:4000]]); fn = np.cross(P[a[:, 1]] - P[a[:, 0]], P[a[:, 2]] - P[a[:, 0]])
        if (fn * grad(f, P[a[:, 0]])[0]).sum() < 0: F = [q[::-1] for q in F]
    return P, F


class Hart:
    """Netz aus Zügen, Drehkörpern, Klötzen und Platten; die Richtung der Flächen stellt Blender am Ende richtig"""
    def __init__(self): self.v, self.f, self.n = [], [], 0

    def netz(self, V, F): V = np.asarray(V, float).reshape(-1, 3); self.v.append(V); self.f += [tuple(int(i) + self.n for i in q) for q in F]; self.n += len(V); return self

    def zug(self, P, prof, zu=True, up=(0, 1, 0), ring=False):
        """Profil [[quer, hoch], …] oder Funktion (t, i) entlang der Linie P"""
        P = np.asarray(P, float); m = len(P); R = []; up = np.array(up, float)
        for i in range(m):
            d = P[(i + 1) % m if ring else min(m - 1, i + 1)] - P[(i - 1) % m if ring else max(0, i - 1)]; d /= np.linalg.norm(d); s = np.cross(up, d); l = np.linalg.norm(s); s = s / l if l > 1e-6 else np.array([1.0, 0, 0]); u = np.cross(d, s)
            q = np.asarray(prof(i / (m - 1), i) if callable(prof) else prof, float); R.append(P[i] + q[:, :1] * s + q[:, 1:] * u)
        k = len(R[0]); F = [(i * k + j, i * k + (j + 1) % k, ((i + 1) % m) * k + (j + 1) % k, ((i + 1) % m) * k + j) for i in range(m if ring else m - 1) for j in range(k)]
        if zu and not ring: F += [tuple(range(k))[::-1], tuple((m - 1) * k + j for j in range(k))]
        return self.netz(np.concatenate(R), F)

    def dreh(self, prof, n, c=(0, 0, 0), achse='z'):
        """Drehkörper: prof = [[Abstand entlang, Halbmesser], …]"""
        w = np.arange(n) / n * 2 * math.pi; R = []
        for a, r in prof: r = max(r, 1e-4); u, v, a = np.cos(w) * r, np.sin(w) * r, np.full(n, a); R.append(np.stack({'z': [u, v, a], 'y': [v, a, u], 'x': [a, u, v]}[achse], 1) + np.array(c))
        return self.netz(np.concatenate(R), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)])

    def klotz(self, c, h, f=0.004, rx=0.0, ry=0.0, rz=0.0):
        V, F = lib._fase(np.array(h, float), min(f, min(h) * 0.8), (1, 1, 1)); L = lib.lage(*c, rx, ry, rz); return self.netz(V @ L[:3, :3].T + L[:3, 3], F)

    def platte(self, um, z0, z1, map=None):
        n = len(um); V = np.array([[x, y, z] for z in (z0, z1) for x, y in um], float); V = np.array([map(*q) for q in V]) if map else V
        return self.netz(V, [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])

    def roh(self): return np.concatenate(self.v), self.f


def treffer(f, C, D, von=0.6):
    """Punkte auf der Fläche von f, gesehen von außen in Richtung -D"""
    C, D = np.atleast_2d(np.asarray(C, float)), np.atleast_2d(np.asarray(D, float)); t = np.full(max(len(C), len(D)), von)
    for _ in range(70): d = f(*(C + D * t[:, None]).T); t = np.where(d < 0.0008, t, np.maximum(0, t - np.maximum(0.0008, d * 0.7)))
    return C + D * t[:, None]


def riemen(f, c, n, breite, dicke=0.005, seg=40, von=0.6):
    """Band, das in der Ebene durch c mit Normale n um den Körper f liegt"""
    N = np.array(n, float); N /= np.linalg.norm(N); a = np.array([1.0, 0, 0] if abs(N[1]) > 0.9 else [0, 1.0, 0]); u = np.cross(a, N); u /= np.linalg.norm(u); v = np.cross(N, u); t = np.arange(seg) / seg * 2 * math.pi; D = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v
    P = [(-0.5, -0.004), (-0.5, dicke * 0.7), (-0.38, dicke), (0.38, dicke), (0.5, dicke * 0.7), (0.5, -0.004)]; V = np.stack([treffer(f, np.array(c) + N * w * breite, D, von) + D * e for w, e in P], 1).reshape(-1, 3)
    return Hart().netz(V, [(i * 6 + j, ((i + 1) % seg) * 6 + j, ((i + 1) % seg) * 6 + j + 1, i * 6 + j + 1) for i in range(seg) for j in range(5)])


def bahn(h, von, bis, w0, d0, w1, d1, a, b, c0=-0.004, c1=-0.03, ring=False, n=16, m=6, e=2.2, tief=0.014, falten=9, dicke=0.006, saum=0.01, ph=0.0):
    """Stoffbahn mit Dicke um den Körper: Winkel a(k) bis b(k), 0 = vorn, k = 0 oben bis 1 unten"""
    N = n if ring else n + 1; S = []
    for o in (0, 1):
        for j in range(m + 1):
            k = j / m; g = k ** 0.8; w, d, c = mix(w0, w1, g), mix(d0, d1, g), mix(c0, c1, k); t = mix(a(k), b(k), np.arange(N) / n); s, q = np.abs(np.sin(t)), np.abs(np.cos(t))
            f = np.sin(t * falten + ph + 0.9 * np.sin(t * 2 + ph)); f = np.sign(f) * np.abs(f) ** 0.8; r = 1 / ((s / w) ** e + (q / d) ** e) ** (1 / e) + tief * float(sm(0.05, 1, k)) * (f + 0.35 * np.sin(t * falten * 2.3 + 1 + ph + k * 2)) - (dicke if o else 0)
            S.append(np.stack([np.sin(t) * r, mix(von, bis, k) - saum * k * np.sin(t * 3 + ph), c + np.cos(t) * r], 1))
    V = np.concatenate(S); I = lambda o, j, i: (o * (m + 1) + j) * N + (i % N if ring else i); F = []
    for j in range(m):
        for i in range(n): F += [(I(0, j, i), I(0, j + 1, i), I(0, j + 1, i + 1), I(0, j, i + 1)), (I(1, j, i), I(1, j, i + 1), I(1, j + 1, i + 1), I(1, j + 1, i))]
    for i in range(n): F += [(I(0, m, i), I(1, m, i), I(1, m, i + 1), I(0, m, i + 1)), (I(0, 0, i), I(0, 0, i + 1), I(1, 0, i + 1), I(1, 0, i))]
    if not ring:
        for j in range(m): F += [(I(0, j, 0), I(1, j, 0), I(1, j + 1, 0), I(0, j + 1, 0)), (I(0, j, n), I(0, j + 1, n), I(1, j + 1, n), I(1, j, n))]
    return h.netz(V, F)


# ---------- Teile ----------
def hexf(h): return np.array([(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]) if isinstance(h, (int, np.integer)) else np.array(h, float)
def tint(c, o=0):
    """Stofffarbe mit leichter Unruhe und Staub an den Beinen"""
    b = hexf(c); return lambda x, y, z: b * ((1 + 0.07 * fbm(x * 9 + o, y * 9, z * 9)) * (1 - 0.3 * sm(0.5, 0.05, y) * (0.5 + 0.5 * noise(x * 20, y * 20, z * 20))))[:, None]
def tt(k=1.0, o=0): return tint([0.5 * k] * 3, o)
def dunkler(c, k): return hexf(c) * k


class Teil:
    def __init__(s, form, mat, c, art=0, w='auto', gew=1.0, cell=0.012, fein=9, winkel=45, ao=True, bb=None):
        s.f = form if callable(form) else None; s.h = form if isinstance(form, Hart) else None; s.mat, s.c, s.art, s.w, s.gew, s.cell, s.fein, s.winkel, s.ao, s.bb = lib.M[mat], c if callable(c) else hexf(c), ART.get(art, art), w, gew, cell, fein, winkel, ao, bb

    def farbe(s, P): return np.clip(s.c(*P.T) if callable(s.c) else np.tile(s.c, (len(P), 1)), 0, 1)
    def netz(s): return vernetze(s.f, s.bb or grenzen(s.f), s.cell) if s.f else s.h.roh()


def gewichte(art, P, ix):
    """Hautgewichte aus der Lage; art: auto | rumpf | rock | umhang | Knochenname | Funktion → {Knochen: Gewicht}"""
    x, y, z = P.T; n = len(P); W = np.zeros((n, len(ix)))
    def add(k, w): W[:, ix[k]] += w
    def seite(k, w): W[np.arange(n), np.where(x < 0, ix[k + 'R'], ix[k + 'L'])] += w
    if callable(art):
        for k, w in art(x, y, z).items(): (seite if k + 'R' in ix and k not in ix else add)(k, w)
    elif art == 'rock':
        q = 0.8 * sm(1.0, 0.72, y); l = sm(-0.13, 0.13, x); v = sm(0.62, 0.42, y) * 0.35; add('huefte', 1 - q); add('beinL', q * l * (1 - v)); add('beinR', q * (1 - l) * (1 - v)); add('schienL', q * v * l); add('schienR', q * v * (1 - l))
    elif art == 'umhang': q = sm(1.45, 0.8, y); u = sm(1.1, 0.7, y); add('brust', 1 - q); add('ruecken', q * (1 - u)); add('huefte', q * u)
    elif art in ix: add(art, 1.0)
    else:
        X = np.abs(x); t = (X - 0.185) * S40 + (1.42 - y) * C40; q = (X - 0.185) * C40 - (1.42 - y) * S40; a = 0 * x if art == 'rumpf' else sm(-0.03, 0.07, t) * sm(-0.12, -0.075, q) * sm(0.5, 0.62, y)
        e, h, f = sm(0.235, 0.335, t), sm(0.515, 0.565, t), sm(0.618, 0.65, t); seite('arm', a * (1 - e)); seite('unter', a * e * (1 - h)); seite('hand', a * h * (1 - f)); seite('finger', a * h * f); r = 1 - a
        u = y < 0.98; b = sm(0.98, 0.84, y); l = sm(-0.035, 0.035, x); kn = sm(0.56, 0.44, y); fu = sm(0.125, 0.06, y); ze = fu * sm(0.075, 0.125, z); add('huefte', u * r * (1 - b))
        for s, g in (('L', l), ('R', 1 - l)): g = u * r * b * g; add('bein' + s, g * (1 - kn)); add('schien' + s, g * kn * (1 - fu)); add('fuss' + s, g * (fu - ze)); add('zehe' + s, g * ze)
        o = ~u; sl = 0 * x if art == 'rumpf' else 0.75 * sm(0.07, 0.15, X) * sm(1.3, 1.4, y); p = o * r * (1 - sl); u, b, h, c = sm(1.0, 1.13, y), sm(1.17, 1.31, y), sm(1.45, 1.51, y), sm(1.525, 1.58, y)
        seite('schl', o * r * sl); add('huefte', p * (1 - u)); add('ruecken', p * u * (1 - b)); add('brust', p * b * (1 - h)); add('hals', p * h * (1 - c)); add('kopf', p * c)
    d = np.sort(W, axis=1)[:, -3][:, None]; W = np.where(W >= np.maximum(d, 0.004), W, 0); return W / W.sum(1, keepdims=True)


# ---------- Zusammensetzen ----------
def _roh(name, V, F):
    me = bpy.data.meshes.new(name); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F); me.update(); return me


def _tris(me): me.calc_loop_triangles(); T = np.zeros(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('vertices', T); return T.reshape(-1, 3)


def _harte_normalen(P, T, winkel):
    """Normale je Ecke: glatt über Kanten, die flacher als der Winkel sind"""
    fn = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); l = np.linalg.norm(fn, axis=1); u = fn / np.maximum(l, 1e-15)[:, None]; bei = [[] for _ in P]; c = math.cos(math.radians(winkel)); N = np.zeros((len(T), 3, 3))
    for i, t in enumerate(T.tolist()):
        for v in t: bei[v].append(i)
    for i, t in enumerate(T.tolist()):
        for k, v in enumerate(t): q = np.array(bei[v]); s = fn[q[u[q] @ u[i] >= c]].sum(0); N[i, k] = s / max(np.linalg.norm(s), 1e-15)
    return N


def figur(name, teile, sk, arm, ziel=(11000, 2800, 640), extra=None):
    """Baut drei Netzstufen <name>_0 bis _2, gehäutet auf das Skelett arm"""
    ix = {b[0]: i for i, b in enumerate(sk)}; R = []
    for i, t in enumerate(teile):
        V, F = t.netz(); me = _roh(f't{i}', V, F)
        if t.h: b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=5e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
        R.append(me)
    # Verschattung auf dem feinen Netz, ohne Waffen und Werkzeug; was dabei ganz im Dunkeln liegt, steckt unter Kleidung und entfällt
    AO = [np.ones(len(me.vertices)) for me in R]; L = [i for i, t in enumerate(teile) if t.ao]; o0 = 0; V, F = [], []
    for i in L: V.append(lib.orte(R[i])); F += [tuple(v + o0 for v in p.vertices) for p in R[i].polygons]; o0 += len(V[-1])
    me = _roh('dicht', np.concatenate(V), F); lib.punkte(me, 'Color', 'FLOAT_COLOR', np.ones((o0, 4))); o = bpy.data.objects.new('dicht', me); bpy.context.scene.collection.objects.link(o); ao = lib.verschatte(o, weite=0.11, proben=40, boden=False); bpy.data.objects.remove(o); k = 0; weg = 0
    for i in L:
        n = len(R[i].vertices); AO[i] = ao[k:k + n]; k += n; b = bmesh.new(); b.from_mesh(R[i]); d = [f for f in b.faces if all(AO[i][v.index] < 0.035 for v in f.verts)]; weg += len(d); lay = b.verts.layers.float.new('ao')
        for v in b.verts: v[lay] = AO[i][v.index]
        bmesh.ops.delete(b, geom=d, context='FACES'); b.to_mesh(R[i]); b.free()
    for i, me in enumerate(R):
        if 'ao' not in me.attributes: lib.punkte(me, 'ao', 'FLOAT', AO[i])
    D = [len(_tris(me)) if len(me.polygons) else 0 for me in R]; A = [sum(p.area for p in me.polygons) for me in R]; aus = []
    for l, Z in enumerate(ziel):
        an = [i for i, t in enumerate(teile) if D[i] and l < t.fein]; g = {i: (teile[i].gew ** (0.5 if l > 1 else 1)) * A[i] ** 0.62 for i in an}; soll = {i: D[i] for i in an if l == 0 and teile[i].fein == 1}; rest = Z - sum(soll.values()); offen = [i for i in an if i not in soll]  # Knöpfe und Schnallen bleiben auf Stufe 0 ganz
        while offen:  # Dreiecke nach Fläche und Wichtigkeit verteilen; kein Teil bekommt mehr, als es hat
            s = sum(g[i] for i in offen); voll = [i for i in offen if D[i] <= rest * g[i] / s]
            if not voll:
                for i in offen: soll[i] = max(8, rest * g[i] / s)
                break
            for i in voll: soll[i] = D[i]; rest -= D[i]; offen.remove(i)
        P_, N_, T_, C_, M_, K_, W_ = [], [], [], [], [], [], []; n0 = 0
        for i in an:
            t = teile[i]; me = R[i]
            if soll[i] < D[i]:
                q = bpy.data.objects.new('d', me.copy()); bpy.context.scene.collection.objects.link(q); m = q.modifiers.new('d', 'DECIMATE'); m.ratio = soll[i] / D[i]; m.use_collapse_triangulate = True; me = bpy.data.meshes.new_from_object(q.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(q)
            T = _tris(me)
            if not len(T): continue
            P = lib.orte(me).astype(float); a = lib.lese(me, 'ao'); fl = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); T = T[fl > 1e-9]
            N = grad(t.f, P, (0.0014, 0.004, 0.012)[l])[0][T] if t.f else _harte_normalen(P, T, t.winkel)
            P_.append(P); T_.append(T + n0); N_.append(N.reshape(-1, 3)); n0 += len(P); C_.append(np.concatenate([t.farbe(P) ** 2.2, 0.15 + 0.85 * a[:, None]], 1)); M_.append(np.full(len(P), t.mat)); K_.append(np.full(len(P), t.art)); W_.append(gewichte(t.w, P, ix))
        P, T, W = np.concatenate(P_), np.concatenate(T_), np.concatenate(W_); me = _roh(f'{name}_{l}', P, T.tolist()); N = np.concatenate(N_)
        lib.punkte(me, 'Color', 'FLOAT_COLOR', np.concatenate(C_)); lib.punkte(me, '_MAT', 'FLOAT', np.concatenate(M_)); lib.punkte(me, '_ART', 'FLOAT', np.concatenate(K_)); me.shade_smooth(); me.normals_split_custom_set(np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1).tolist())
        ob = bpy.data.objects.new(f'{name}_{l}', me); bpy.context.scene.collection.objects.link(ob); ob.parent = arm
        for b, j in ix.items():
            q = np.nonzero(W[:, j])[0]
            if len(q):
                vg = ob.vertex_groups.new(name=b)
                for v in q.tolist(): vg.add((v,), float(W[v, j]), 'REPLACE')
        ob.modifiers.new('Skelett', 'ARMATURE').object = arm
        for k, v in (extra or {}).items(): ob[k] = v
        aus.append(ob)
    for me in R: bpy.data.meshes.remove(me)
    print(f'FIGUR {name}: dicht {sum(D)}, verdeckt {weg}, Stufen {[lib.dreiecke(q) for q in aus]}', flush=True); return aus


# ---------- Skelett und Aktionen ----------
def nach_blender(R, p): M = Matrix.Identity(4); C = ((1, 0, 0), (0, 0, -1), (0, 1, 0)); c = np.array(C, float); r = c @ np.asarray(R, float).reshape(3, 3) @ c.T; q = c @ np.asarray(p, float); M = Matrix([[*r[0], q[0]], [*r[1], q[1]], [*r[2], q[2]], [0, 0, 0, 1]]); return M


def skelett(name, sk):
    a = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, a); bpy.context.scene.collection.objects.link(o); lib.aktiv(o); bpy.ops.object.mode_set(mode='EDIT'); E = {}; ort = {b[0]: np.array([b[2], -b[4], b[3]]) for b in sk}
    kind = {b[1]: b[0] for b in reversed(sk) if b[1] not in (None, 'wurzel')}; kind.update(ruecken='brust', brust='hals', huefte='ruecken')
    for n, p, *_ in sk:
        b = E[n] = a.edit_bones.new(n); b.head = ort[n]; z = ort[kind[n]] - ort[n] if n in kind else np.array([0, 0, 0.1]); z = z if np.linalg.norm(z) > 0.02 else np.array([0, 0, 0.1]); b.tail = ort[n] + z
        if p: b.parent = E[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in o.pose.bones: b.rotation_mode = 'QUATERNION'
    return o


def aktion(arm, name, sk, bilder, bps=30.0, schleife=False):
    """bilder: je Bild {Knochen: [R (9), p (3)]}; fehlende Knochen (unbenutztes Werkzeug) werden auf Größe null gesetzt"""
    ac = bpy.data.actions.new(name); ac.use_fake_user = True; ac.use_cyclic = schleife; arm.animation_data_create().action = ac; ruhe = {b.name: b.matrix_local.copy() for b in arm.data.bones}; ort = {b[0]: b[2:] for b in sk}; n = len(bilder); X = {b[0]: np.zeros((n, 10)) for b in sk}; eltern = {b[0]: b[1] for b in sk}
    for i, W in enumerate(bilder):
        P = {}
        for b, e, *_ in sk:
            w = W.get(b); M0 = ruhe[b]
            if w: P[b] = nach_blender(w[:9], w[9:]) @ nach_blender(np.eye(3), ort[b]).inverted() @ M0
            else: P[b] = P[e] @ ruhe[e].inverted() @ M0
            l = (ruhe[e].inverted() @ M0).inverted() @ (P[e].inverted() @ P[b]) if e else M0.inverted() @ P[b]; t, q, _s = l.decompose()
            if i and np.dot(X[b][i - 1, 3:7], q[:]) < 0: q = -q
            X[b][i] = (*t, *q, *((1, 1, 1) if w else (0.0001,) * 3))
    t = np.arange(n) * bps / 30.0 + 1
    for b, w in X.items():
        for pfad, von, k in (('location', 0, 3), ('rotation_quaternion', 3, 4), ('scale', 7, 3)):
            if pfad == 'scale' and eltern[b] != 'wurzel': continue
            for j in range(k):
                fc = ac.fcurve_ensure_for_datablock(arm, f'pose.bones["{b}"].{pfad}', index=j); v = w[:, von + j]; fc.keyframe_points.add(n); fc.keyframe_points.foreach_set('co', np.stack([t, v], 1).reshape(-1)); fc.keyframe_points.foreach_set('interpolation', [1] * n); fc.update()
    return ac


def spiele(arm, name, k=0.0):
    """Stellt die Pose der Aktion an der Stelle k (0 bis 1) ein"""
    ac = bpy.data.actions[name]; arm.animation_data.action = ac
    if ac.slots: arm.animation_data.action_slot = ac.slots[0]
    a, b = ac.frame_range; f = a + (b - a) * k; bpy.context.scene.frame_set(int(f), subframe=f - int(f))


def schaubild(ob, ton=None):
    """Kopie für Vorschaubilder: Farben der Person eingerechnet, Stoffe zugewiesen"""
    q = ob.copy(); q.data = ob.data.copy(); q.name = ob.name + '_schau'; bpy.context.scene.collection.objects.link(q); c = lib.lese(q.data, 'Color'); art = np.rint(lib.lese(q.data, '_ART')).astype(int)
    for a, t in {**TON, **(ton or {})}.items(): m = art == a; c[m, :3] = np.clip((c[m, :3] ** (1 / 2.2)) * 2 * np.array(t), 0, 1) ** 2.2
    lib.punkte(q.data, 'Color', 'FLOAT_COLOR', c); lib.bekleide(q); return q
