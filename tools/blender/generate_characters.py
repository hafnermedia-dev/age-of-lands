"""Menschen aus Blender: Anatomie, Kleidung in Schichten, Kopfbedeckungen, Waffen und Werkzeug, je Volk und Zeitalter.

Aufruf über build.mjs: generate_characters.py -- <typ> <posen.json> [Gestalt …]   (mit Gestalten nur Probe ohne Ausgabe)
Ergebnis: public/assets/models/figuren/<typ>.glb, blender/characters/<typ>.blend mit Skelett und benannten Aktionen, previews/characters/<typ>*.jpg
"""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from figur import *

STAHL, MESSING, HOLZ, LEDER, SCHWARZ, WEISS, LEINEN = 0xb9bdc0, 0xc79a45, 0x7a4a28, 0x5a3a22, 0x2b2624, 0xe6dfcf, 0xddd2b8
ZEUG = ['axt', 'hacke', 'hammer', 'korb', 'gewehr', 'sense', 'beutel', 'kanne', 'garbe', 'saege', 'schaufel', 'zange']


# ---------- Kopf ----------
def kopf_f(breit=1, kinn=1, nase=1, brau=1, lippe=1, alt=0, hals=1, frau=0, backe=1):
    b = breit; f1 = frau
    kap = ell([0, 1.698, -0.013], [0.0765 * b, 0.0895, 0.097]); ges = ell([0, 1.640, 0.026], [0.0575 * b, 0.079, 0.0655]); kief = sy(rc([0.0465 * b, 1.622 + 0.003 * f1, 0.0], [0.019 * b, 1.573 + 0.003 * f1, 0.063], (0.021 - 0.003 * f1) * kinn, (0.018 - 0.002 * f1) * kinn)); ki = ell([0, 1.571 + 0.003 * f1, 0.073], [(0.0205 - 0.004 * f1) * kinn, 0.0155, 0.0165])
    wange = sy(ell([0.041 * b, 1.646, 0.057], [0.0185, (0.0155 + 0.002 * f1) * backe, 0.0185 * backe])); bo = sy(rc([0.011, 1.6885, 0.0835], [0.049 * b, 1.6865, 0.0605], 0.0086 * brau, 0.0073 * brau)); hoehle = sy(ell([0.031, 1.6715, 0.094], [0.0175, 0.0100, 0.0125]))
    nr = un(0.008, rc([0, 1.685, 0.0855], [0, 1.647, 0.1085 + 0.007 * (nase - 1) - 0.002 * f1], 0.0064 - 0.0008 * f1, 0.0092 * nase), ell([0, 1.6425 + 0.0015 * f1, 0.1105 + 0.009 * (nase - 1) - 0.002 * f1], [0.0108 * nase, 0.0088, 0.0112]), sy(ell([0.0112 * nase, 1.6395, 0.1015], [0.0072, 0.0064, 0.0092]))); loch = sy(ell([0.0058, 1.634, 0.106], [0.0033, 0.0028, 0.0052]))
    fl = sy(rc([0.0205, 1.637, 0.092], [0.032, 1.607, 0.079], 0.0030, 0.0022)); ob = un(0.004, sy(ell([0.007, 1.6150, 0.0855], [0.0135, 0.0045 * lippe, 0.0105])), ell([0, 1.6142, 0.0862], [0.007, 0.0038 * lippe, 0.0100])); ub = ell([0, 1.6050, 0.0845], [0.0185, 0.0058 * lippe, 0.0112]); spalt = sy(rc([0, 1.6098, 0.0985], [0.0235, 1.6106, 0.0850], 0.0014, 0.0010)); rinne = rc([0, 1.633, 0.1005], [0, 1.6205, 0.0975], 0.0030, 0.0036)
    ohr = sy(dreh_f(ab(ell([0.081 * b, 1.663, -0.01], [0.0095, 0.031, 0.0185]), ell([0.091 * b, 1.666, -0.006], [0.0085, 0.02, 0.0105]), 0.004), [0.081, 1.663, -0.01], 0.12, 0.35, -0.12)); hs = un(0.03, rc([0, 1.45, -0.028], [0, 1.6, -0.014], 0.057 * hals, 0.053 * hals), sy(rc([0.046, 1.615, -0.02], [0.012, 1.462, 0.022], 0.012, 0.0115)), ell([0, 1.535, 0.036], [0.011 - 0.004 * f1, 0.013, 0.009 - 0.004 * f1])); trap = sy(rc([0.02, 1.49, -0.035], [0.075, 1.445, -0.03], 0.034 - 0.006 * f1, 0.024))
    AX, AY, AZ, AR = 0.0312, 1.6712, 0.0728, 0.0125
    def f(x, y, z):
        d = smin(kap(x, y, z), ges(x, y, z), 0.035)
        for g, k in ((kief, 0.022), (ki, 0.018), (wange, 0.020), (bo, 0.014)): d = smin(d, g(x, y, z), k)
        d = smax(d, -hoehle(x, y, z), 0.011); d = smin(d, nr(x, y, z), 0.009); d = smax(d, -fl(x, y, z), 0.007); d = smax(d, -rinne(x, y, z), 0.004); d = smin(d, smin(ob(x, y, z), ub(x, y, z), 0.002), 0.004); d = smax(d, -spalt(x, y, z), 0.0022); d = smax(d, -loch(x, y, z), 0.002)
        # Lider: Schale um den Augapfel mit mandelförmiger Öffnung
        X = np.abs(x); r = hyp(X - AX, y - AY, z - AZ); u = (X - AX) / 0.0128; auf = 0.0053 * (1 - u * u) - np.abs(y - AY - 0.0009 * u + 0.0003); auf = np.where(z > AZ, auf, -0.01); lid = r - AR - np.where(y > AY, 0.0023, 0.0017); d = smin(d, lid, 0.0035); d = smax(d, np.minimum(auf, AR + 0.006 - r), 0.0014)
        d = smin(d, ohr(x, y, z), 0.007); d = smin(d, hs(x, y, z), 0.022); d = smin(d, trap(x, y, z), 0.045)
        return d - alt * 0.0011 * np.sin(y * 900 + X * 200) * sm(1.69, 1.73, y) * (z > 0.03) if alt else d
    return f


def hautfarbe(stoppel=0.25, frau=0, alt=0):
    g = lambda a, y, z, c, r: np.exp(-((a - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) / (r * r))
    def c(x, y, z):
        a = np.abs(x); r = (0.35 + 0.2 * frau) * g(a, y, z, [0.043, 1.643, 0.07], 0.022) + 0.35 * g(a, y, z, [0, 1.642, 0.115], 0.014) + 0.25 * g(a, y, z, [0.085, 1.663, -0.005], 0.03); l = (z > 0.078) * sm(0.0245, 0.021, a) * sm(1.5985, 1.6005, y) * sm(1.6215 - a * 0.1, 1.6195 - a * 0.1, y) * (1 + 0.5 * frau)
        s = stoppel * sm(1.63, 1.6, y) * sm(1.54, 1.565, y) * sm(-0.02, 0.03, z) * (1 - l); e = (0.3 + 0.25 * alt) * g(a, y, z, [0.031, 1.6635, 0.083], 0.010) + 0.25 * g(a, y, z, [0.031, 1.681, 0.085], 0.007); fl = 0.03 * noise(x * 60, y * 60, z * 60)
        return np.stack([1 + 0.05 * r - 0.3 * s - 0.25 * e - (0.10 - 0.04 * frau) * l + fl, 1 - 0.2 * r - 0.34 * s - 0.33 * e - (0.17 + 0.10 * frau) * l + fl, 1 - 0.2 * r - 0.3 * s - 0.28 * e - (0.15 + 0.07 * frau) * l + fl], 1) * 0.5
    return c


def augen(iris=0x5a3c24):
    R, C = 0.0125, (0.0312, 1.6712, 0.0728); h = Hart()
    for s in (-1, 1): h.dreh([[math.sqrt(R * R - r * r), r] for r in (0.0, 0.0020, 0.0023, 0.0050, 0.0054, 0.0082, 0.0112)], 10, (s * C[0], C[1], C[2]))
    def c(x, y, z): d = np.hypot(np.abs(x) - C[0], y - C[1])[:, None]; w = np.array([0.80, 0.775, 0.73]) * (0.8 + 0.2 * sm(0.0005, -0.004, y - C[1] - 0.002))[:, None]; return np.where(d < 0.00215, 0.03, np.where(d < 0.0052, hexf(iris), w))
    return Teil(h, 'schlicht', c, w='kopf', gew=7, fein=2, ao=False, winkel=80)


def straehne(a, q): return lambda x, y, z: a * (np.sin(np.arctan2(x, z + 0.01) * q + 6 * noise(x * 14, y * 9, z * 14)) * 0.5 + noise(x * 60, y * 16, z * 60) * 0.6)
def haube(r, vorn, tief, k=0.0030, q=26):
    s, g = ell([0, 1.7, -0.016], [0.079 + r, 0.094 + r, 0.1 + r]), straehne(k, q)
    return lambda x, y, z: smax(s(x, y, z) - g(x, y, z), np.maximum(vorn + 0.02 * np.cos(np.minimum(1.5, np.abs(x) * 22)) - np.maximum(0, -z + 0.03) * 1.6 - y, tief - y), 0.012)
HAAR = dict(
    kurz=lambda: haube(0.008, 1.72, 1.6), kranz=lambda: ab(haube(0.007, 1.68, 1.6), ell([0, 1.79, 0.02], [0.075, 0.075, 0.11]), 0.01),
    zopf=lambda: un(0.012, haube(0.009, 1.722, 1.59), sy(rc([0.080, 1.668, -0.004], [0.082, 1.640, -0.008], 0.014, 0.012)), rc([0, 1.62, -0.105], [0, 1.4, -0.125], 0.021, 0.011)),
    lang=lambda: un(0.02, haube(0.011, 1.715, 1.56), wob(sy(rc([0.066, 1.66, -0.03], [0.07, 1.49, -0.035], 0.03, 0.022)), 0.006, 40), wob(ell([0, 1.55, -0.085], [0.075, 0.12, 0.03]), 0.006, 40)),
    dutt=lambda: un(0.012, haube(0.013, 1.724, 1.605, 0.0034, 34), ell([0, 1.775, -0.012], [0.074, 0.034, 0.080]), sy(rc([0.082, 1.690, 0.012], [0.080, 1.665, -0.006], 0.011, 0.009)), wob(ell([0, 1.775, -0.098], [0.042, 0.038, 0.036]), 0.006, 45)))
def _bk(f): return lambda x, y, z: f(x, y, z) - 0.0026 * noise(x * 90, y * 34, z * 90)
BART = dict(
    voll=lambda: _bk(ab(un(0.02, sy(rc([0.066, 1.655, 0.01], [0.034, 1.585, 0.062], 0.013, 0.021)), ell([0, 1.567, 0.074], [0.038, 0.034, 0.024]), sy(rc([0.004, 1.6225, 0.1], [0.028, 1.612, 0.084], 0.0055, 0.006))), ell([0, 1.6085, 0.103], [0.019, 0.0055, 0.014]), 0.003)),
    schnauz=lambda: _bk(un(0.004, sy(rc([0.003, 1.624, 0.101], [0.026, 1.6165, 0.089], 0.0062, 0.005)), sy(rc([0.026, 1.6165, 0.089], [0.038, 1.6235, 0.078], 0.0045, 0.0018)))),
    backen=lambda: _bk(sy(un(0.01, rc([0.072, 1.665, 0.012], [0.056, 1.612, 0.036], 0.0115, 0.016)))),
    kinn=lambda: _bk(un(0.008, ell([0, 1.558, 0.079], [0.018, 0.03, 0.016]), sy(rc([0.003, 1.624, 0.1], [0.024, 1.614, 0.087], 0.005, 0.004)))))


def kopf(haar=None, bart=None, stoppel=0.3, iris=0x5a3c24, **form):
    f = form.get('frau', 0); st = form.get('brau', 1); r = [Teil(kopf_f(**form), 'haut', hautfarbe(0 if f else stoppel, f, form.get('alt', 0)), 'haut', gew=7.5, cell=0.0036, bb=(-0.13, 1.41, -0.14, 0.13, 1.80, 0.135)), augen(iris)]
    r.append(Teil(sy(un(0.003, rc([0.013, 1.6920 + 0.002 * f, 0.0945], [0.031, 1.6965 + 0.002 * f, 0.0875], 0.0036 * st, 0.0036 * st), rc([0.031, 1.6965 + 0.002 * f, 0.0875], [0.048, 1.6925 + 0.001 * f, 0.0715], 0.0034 * st, 0.0018))), 'haar', 0x6a6a6a, 'haar', 'kopf', gew=5, cell=0.0025, fein=2, ao=False))
    if haar: r.append(Teil(HAAR[haar](), 'haar', tt(1, 3), 'haar', lambda x, y, z: (lambda k: dict(kopf=1 - k * 0.7, brust=k * 0.7))(sm(1.6, 1.48, y)), gew=2, cell=0.0065))
    if bart: r.append(Teil(BART[bart](), 'haar', tt(0.95, 5), 'haar', 'kopf', gew=3, cell=0.0042))
    return r + haende(f)


# ---------- Hände: zum Griff geschlossen, Achse des Griffs entlang z ----------
def hand_f(s, k=1.08):
    w, a, q = np.array([s * 0.532, 1.007, -0.005]), np.array([s * S40, -C40, 0]), np.array([-s * C40, -S40, 0]); P = lambda u, v, z: w + (a * u + q * v) * k + np.array([0, 0, z * k])
    f = [rc(P(-0.05, 0, 0), P(0.012, 0, 0), 0.029, 0.026), rc(P(0.02, 0.002, -0.016), P(0.082, 0, -0.027), 0.0185, 0.0145), rc(P(0.02, 0.002, 0.014), P(0.086, 0, 0.026), 0.0185, 0.015), rc(P(0.03, 0.002, 0), P(0.086, 0, 0), 0.02, 0.015)]; fin = []
    for z, l, r in ((-0.032, 0.86, 0.0082), (-0.0108, 0.97, 0.0092), (0.0108, 1, 0.0096), (0.0318, 0.95, 0.0092)): A, B, C = P(0.086 + 0.038 * l, 0.014, z), P(0.08 + 0.036 * l, 0.042 * l + 0.002, z * 0.96), P(0.09, 0.053, z * 0.94); fin.append(un(0.004, rc(P(0.086, 0, z), A, r * 1.12, r), rc(A, B, r, r * 0.94), rc(B, C, r * 0.94, r * 0.82)))
    D1, D2, D3 = P(0.056, 0.024, 0.047), P(0.088, 0.044, 0.041), P(0.108, 0.058, 0.026); th = un(0.008, rc(P(0.022, 0.012, 0.026), D1, 0.0165, 0.012), rc(D1, D2, 0.0115, 0.0102), rc(D2, D3, 0.0102, 0.0085)); br = un(0.014, *f)
    return lambda x, y, z: smin(smin(br(x, y, z), np.min([g(x, y, z) for g in fin], 0), 0.006), th(x, y, z), 0.012)
def haende(frau=0): return [Teil(hand_f(s, 1.0 if frau else 1.08), 'haut', tint([0.5, 0.48, 0.47], s), 'haut', gew=4, cell=0.005, bb=(-0.7, 0.8, -0.09, -0.46, 1.09, 0.09) if s < 0 else (0.46, 0.8, -0.09, 0.7, 1.09, 0.09)) for s in (-1, 1)]
def unterarme(frau=0): k = 0.88 if frau else 1; return Teil(sy(un(0.02, rc([0.4, 1.165, -0.013], [0.532, 1.007, -0.005], 0.041 * k, 0.028 * k), ell([0.415, 1.15, -0.01], [0.045 * k, 0.06, 0.044 * k]))), 'haut', tint([0.5, 0.48, 0.47], 9), 'haut', gew=2, cell=0.01)


# ---------- Rumpf, Ärmel, Beine ----------
RUMPF = [[0.86, 0.15, 0.112, -0.004], [0.93, 0.163, 0.118, -0.006], [1.0, 0.157, 0.112, 0], [1.08, 0.15, 0.106, 0.004], [1.18, 0.164, 0.115, 0.006], [1.28, 0.181, 0.124, 0.004], [1.36, 0.183, 0.12, -0.004], [1.42, 0.168, 0.103, -0.014], [1.462, 0.118, 0.082, -0.022], [1.495, 0.07, 0.068, -0.022]]
FRAU = [[0.84, 0.165, 0.122, -0.008], [0.93, 0.172, 0.125, -0.01], [1.0, 0.150, 0.108, -0.004], [1.08, 0.122, 0.090, 0.002], [1.18, 0.138, 0.102, 0.006], [1.27, 0.153, 0.116, 0.010], [1.35, 0.156, 0.108, 0.0], [1.41, 0.143, 0.092, -0.012], [1.455, 0.098, 0.073, -0.022], [1.49, 0.060, 0.060, -0.022]]
def weit(R, d): return [[y, x + d, z + d, c] for y, x, z, c in R]
def rumpf_f(frau, d, e=2.35):
    t = loft(weit(FRAU if frau else RUMPF, d), e)
    return un(0.035, t, sy(ell([0.062, 1.275, 0.092], [0.054 + d, 0.050 + d, 0.046 + d]))) if frau else t
def falten(a): return lambda x, y, z: a * (np.sin((y + x * 0.7) * 95 + 5 * noise(x * 9, y * 9, z * 9)) * 0.5 + noise(x * 22, y * 30, z * 22))
def aermel(r0=0.062, r1=0.047, r2=0.037, bis=1.0, falt=1.0, puff=0.0):
    E = [0.368, 1.202, -0.015]; W = [mix(0.368, 0.532, bis), mix(1.202, 1.007, bis), mix(-0.015, -0.005, bis)]; a, b, dl = rc([0.172, 1.4, -0.015], E, r0 * 0.96, r1), rc(E, W, r1, mix(r1, r2, bis)), ell([0.178 + puff * 0.4, 1.392 + puff * 0.2, -0.015], [r0 * 1.02 + puff] * 2 + [r0 * 1.06 + puff])
    def f(x, y, z):
        X = np.abs(x); t = (X - 0.185) * S40 + (1.42 - y) * C40; k = np.exp(-((t - 0.285) / 0.05) ** 2) + 0.5 * np.exp(-((t - 0.52 * bis) / 0.05) ** 2) + 0.35; d = smin(smin(a(X, y, z), b(X, y, z), 0.02), dl(X, y, z), 0.03); w = np.arctan2(z + 0.01, (X - 0.185) * C40 - (1.42 - y) * S40 + 0.0001)
        s = np.sin(t * 190 + 2.4 * np.sin(w) + x * 9); return d - falt * k * 0.0046 * np.sign(s) * np.abs(s) ** 0.75
    return f
def oberteil(t, arm, k=0.045, falt=0.003): w = falten(falt); return lambda x, y, z: smin(t(x, y, z), arm(x, y, z), k) - w(x, y, z) * sm(1.46, 1.38, y)
def hose_f(r0=0.09, r1=0.062, r2=0.05, bis=0.12, falt=1.0):
    K, H = [0.105, 0.5, 0.008], [0.094, 0.9, -0.004]; a, b, p, g = rc(H, K, r0, r1), rc(K, [0.109, bis, -0.008], r1, r2) if bis < 0.5 else None, ell([0, 0.94, -0.012], [0.158, 0.1, 0.112]), ell([0.07, 0.885, -0.058], [0.078, 0.082, 0.07])
    bund = loft(weit([q for q in RUMPF if q[0] < 1.1], 0.013), 2.35)
    def f(x, y, z):
        X = np.abs(x); d = a(X, y, z); d = smin(d, b(X, y, z), 0.02) if b else d; d = smin(d, smax(np.maximum(bund(x, y, z), 0.90 - y), y - 1.028, 0.004), 0.02); d = smin(smin(d, p(x, y, z), 0.035), g(X, y, z), 0.03); d = np.maximum(d, bis - y); k = np.exp(-((y - 0.5) / 0.07) ** 2) + 0.7 * np.exp(-((y - bis) / 0.06) ** 2) + 0.6 * np.exp(-((y - 0.84) / 0.05) ** 2) + 0.15
        s = np.sin(y * 170 + 2.2 * np.sin(np.arctan2(z, X - 0.105)) + x * 30); return d - falt * k * 0.0050 * np.sign(s) * np.abs(s) ** 0.75
    return f
def bein_f(r=0.0, von=0.55, bis=0.09): s, w, k = rc([0.105, 0.5, 0.01], [0.109, 0.1, -0.012], 0.053 + r, 0.036 + r), ell([0.108, 0.37, -0.026], [0.046 + r, 0.11, 0.05 + r]), ell([0.105, 0.5, 0.034], [0.036 + r, 0.044, 0.03 + r]); return lambda x, y, z: np.maximum(smin(smin(s(np.abs(x), y, z), w(np.abs(x), y, z), 0.035), k(np.abs(x), y, z), 0.025), np.maximum(y - von, bis - y))
def schuh_f(d=0.0):
    o = un(0.03, rc([0.109, 0.066, -0.038], [0.112, 0.054, 0.05], 0.040 + d, 0.037 + d), rc([0.112, 0.049, 0.05], [0.117, 0.040, 0.130], 0.037 + d, 0.028 + d), rc([0.109, 0.1, -0.012], [0.109, 0.06, -0.012], 0.041 + d, 0.042 + d))
    def f(x, y, z): X = np.abs(x); b = smax(o(X, y, z), 0.017 - y, 0.006); s = np.maximum(np.maximum(o(X, np.maximum(y, 0.034), z) - 0.0035, np.abs(y - 0.012) - 0.007), np.where((z > -0.028) & (z < 0.028), 0.0085 - y, 0.002 - y)); return smin(b, s, 0.002)
    return f
def stiefel_f(hoch=0.44, r=0.012):
    s, b, st = schuh_f(0.004), bein_f(r, hoch, 0.05), ell([0.108, hoch - 0.012, 0], [0.066 + r * 0.6, 0.018, 0.066 + r * 0.6])
    def f(x, y, z): X = np.abs(x); k = sm(0.24, 0.1, y) * sm(0.03, 0.08, y); d = smin(smin(s(x, y, z), b(x, y, z), 0.03), np.maximum(st(X, y, z), y - hoch), 0.012); d = np.maximum(d, -(np.maximum(np.hypot((X - 0.107) / 0.052, z / 0.053) - 1, 0) * 9 + (hoch - 0.03 - y))); return d - k * 0.0034 * np.sin(y * 150 + z * 30)
    return f
def kragen_f(h=0.06, w=0.076, offen=0.03): g = loft([[1.445, w + 0.016, w + 0.008, -0.022], [1.445 + h, w - 0.004, w, -0.018]], 2, 0.001); return lambda x, y, z: smax(np.maximum(np.maximum(np.abs(g(x, y, z)) - 0.0055, 1.44 - y), y - 1.445 - h), -np.maximum(np.abs(x) - offen * sm(1.42, 1.51, y) - 0.004, -z), 0.003)
def stulpe_f(r=0.052, l=0.075, bis=0.97):
    at = lambda t: [mix(0.368, 0.532, t), mix(1.202, 1.007, t), mix(-0.015, -0.005, t)]; f = rc(at(bis - l / 0.255), at(bis), r, r * 0.98)
    def g(x, y, z): X = np.abs(x); t = (X - 0.368) * S40 + (1.202 - y) * C40; return np.maximum(f(X, y, z), np.maximum(bis * 0.255 - l - t, t - bis * 0.255))
    return g
def halstuch_f(): return un(0.012, wob(lambda x, y, z: np.hypot(np.hypot(x, (z + 0.014) * 0.95) - 0.062, (y - 1.487) * 0.75) - 0.0165, 0.005, 40), wob(sy(rc([0.006, 1.468, 0.066], [0.030, 1.425, 0.082], 0.010, 0.015)), 0.004, 50))


def hemd(c, kurz=True, art=0, frau=False, offen=0.03, puff=0.0, hoch=False):
    """Hemd oder Bluse, im Bund steckend; Ärmel aufgekrempelt oder lang"""
    k = 0.2 if kurz else 0.96; c = c if callable(c) else tint(c); f = oberteil(rumpf_f(frau, 0.009), aermel(0.052, 0.046, 0.039, k, 1.1, puff) if frau else aermel(0.060, 0.051, 0.041, k, 1.25)); g = f if hoch else ab(f, lambda x, y, z: np.maximum(np.maximum(np.abs(x) - offen * sm(1.33, 1.47, y), -z), 1.33 - y), 0.004)
    r = [Teil(lambda x, y, z: np.maximum(g(x, y, z), 0.985 - y), 'stoff', c, art, gew=1.3), Teil(kragen_f(0.045 if hoch else 0.032, 0.073 if not frau else 0.064, 0.012 if hoch else 0.05), 'stoff', c, art, 'rumpf', gew=1.5, cell=0.0065)]
    r += [Teil(stulpe_f(0.0575 if not frau else 0.053, 0.034, 0.24), 'stoff', c, art, gew=1.4, cell=0.0085), unterarme(frau)] if kurz else [Teil(stulpe_f(0.046 if not frau else 0.043, 0.03, 0.985), 'stoff', c, art, gew=1.4, cell=0.0075)]
    return f, r
def weste(c, art=0, r=0.022, bis=0.93, offen=0.035, frau=False, mat='wolle', cell=0.0105):
    f, loch, hs = rumpf_f(frau, r), sy(ell([0.215, 1.395, -0.012], [0.073, 0.1, 0.09])), ell([0, 1.47, 0.03], [0.085, 0.095 + 0.05 * frau, 0.12])
    def g(x, y, z): a = np.abs(x); d = smax(f(x, y, z) - 0.002 * noise(x * 25, y * 25, z * 25), bis + 0.02 * a - 0.03 * sm(0.1, 0, a) * (z > 0) - y, 0.004); d = smax(smax(d, -loch(x, y, z), 0.006), -hs(x, y, z), 0.006); return smax(d, -np.maximum(a - offen * sm(0.9, 1.3, y) - 0.003, -z), 0.004)
    return f, Teil(g, mat, c if callable(c) else tint(c), art, 'rumpf', gew=1.5, cell=cell)
def knoepfe(f, ys, xs, c=MESSING, r=0.0085):
    h = Hart(); Q = [(x, y, 0) for y in ys for x in xs]
    for p in treffer(f, Q, (0, 0, 1)): h.dreh([[-0.003, r], [0.002, r], [0.0045, r * 0.75], [0.006, 0]], 7, p)
    return Teil(h, 'metall', c, w='rumpf', gew=0.8, fein=1, ao=False)
def guertel(f, y, b=0.045, c=LEDER, schnalle=MESSING):
    z = treffer(f, (0, y, 0), (0, 0, 1))[0][2] + 0.009; h = Hart().zug([[-0.024, y - b * 0.55, z], [0.024, y - b * 0.55, z], [0.024, y + b * 0.55, z], [-0.024, y + b * 0.55, z]], [[-0.004, -0.004], [0.004, -0.004], [0.004, 0.004], [-0.004, 0.004]], ring=True, up=(0, 0, 1))
    return [Teil(riemen(f, [0, y, 0], [0, 1, 0], b, 0.007, von=0.29), 'leder', c, w='rumpf', gew=2, winkel=60)] + ([Teil(h, 'metall', schnalle, w='rumpf', gew=1.5, fein=1, ao=False)] if schnalle else [])
def quer(f, s, b=0.055, c=WEISS): return Teil(riemen(lambda x, y, z: f(x, y, z) - 0.009, [0, 1.2, 0], [s * 0.85, 0.44, 0.0], b, 0.006, 48), 'stoff' if c == WEISS else 'leder', c, w='rumpf', gew=2.2, winkel=60)
def tasche(x, y, z, ry, c=LEDER, g=(0.085, 0.062, 0.03), kn='huefte', schild=None):
    L = lib.lage(x, y, z, 0, ry, 0); an = lambda h: [h.v.__setitem__(i, v @ L[:3, :3].T + L[:3, 3]) for i, v in enumerate(h.v)] and h
    r = [Teil(an(Hart().klotz([0, 0, 0], g, 0.014)), 'leder', dunkler(c, 0.8), w=kn, gew=1.5), Teil(an(Hart().klotz([0, g[1] * 0.3, g[2] * 0.35], [g[0] * 1.06, g[1] * 0.78, g[2] * 0.85], 0.008)), 'leder', c, w=kn, gew=1.5)]
    if schild: r.append(Teil(an(Hart().dreh([[g[2] * 1.18, 0.022], [g[2] * 1.18 + 0.004, 0.019], [g[2] * 1.18 + 0.005, 0]], 9, (0, g[1] * 0.2, 0))), 'metall', schild, w=kn, fein=1, ao=False))
    return r
def scheide(c=SCHWARZ): P = [[0.185 + t * 0.03, 0.97 - t * 0.62, -0.02 - t * 0.36 - 0.06 * math.sin(t * 3)] for t in np.linspace(0, 1, 7)]; return Teil(Hart().zug(P, lambda t, i: [[-0.008, -mix(0.021, 0.011, t)], [0.008, -mix(0.021, 0.011, t)], [0.01, 0], [0.008, mix(0.021, 0.011, t)], [-0.008, mix(0.021, 0.011, t)], [-0.01, 0]]), 'leder', c, w='huefte', gew=1.3)


def schoesse(von=1.02, bis=0.6, w0=0.172, d0=0.124, w1=0.245, d1=0.2, offen=0.3, n=9, tief=0.014, dicke=0.006, hinten=0.04, m=6):
    h = Hart(); o = dict(von=von, bis=bis, w0=w0, d0=d0, w1=w1, d1=d1, tief=tief, falten=n, dicke=dicke, m=m)
    if not offen and not hinten: return bahn(h, a=lambda k: 0, b=lambda k: 2 * math.pi, ring=True, **{**o, 'n': 60})
    bahn(h, a=lambda k: 0.12 + offen * 2.6 * k ** 0.8, b=lambda k: math.pi - hinten * 3 * k, n=20, **o); return bahn(h, a=lambda k: -math.pi + hinten * 3 * k, b=lambda k: -0.12 - offen * 2.6 * k ** 0.8, n=20, ph=0.8, **o)
def rock(c, art=0, bis=0.12, w1=0.29, saum=None):
    r = [Teil(schoesse(1.07, bis, 0.156, 0.116, w1, w1 * 0.92, 0, 11, 0.020, 0.006, 0, 9), 'stoff', c if callable(c) else tint(c), art, 'rock', gew=1.5, winkel=75)]
    return r
def _schurz(x, y, z): q, l = sm(1.03, 0.80, y), sm(-0.13, 0.13, x); return dict(huefte=1 - q, beinL=q * l, beinR=q * (1 - l))  # liegt auf den Oberschenkeln
def schuerze(c, bis=0.4, mat='stoff', latz=False, f=None):
    r = [Teil(bahn(Hart(), 1.06, bis, 0.178, 0.136, 0.285, 0.275, lambda k: -1.0 + 0.25 * k, lambda k: 1.0 - 0.25 * k, c1=-0.012, n=18, m=7, falten=7, tief=0.012, dicke=0.005), mat, tint(c, 8), w=_schurz, gew=1.2, winkel=75)]
    if latz: r.append(Teil(lambda x, y, z: np.maximum(np.abs(f(x, y, z) - 0.008) - 0.0045, np.maximum(np.maximum(np.abs(x) - 0.095 - 0.03 * sm(1.3, 1.05, y), -z + 0.02), np.maximum(1.03 - y, y - 1.32))), mat, tint(c, 8), w='rumpf', gew=1.2, cell=0.0075))
    return r
def kniehose(c, art=0, **o): return Teil(hose_f(**{**dict(bis=0.43, r0=0.095, r1=0.072, r2=0.064, falt=1.3), **o}), 'stoff', c if callable(c) else tint(c), art)
def langhose(c, art=0, r2=0.062): return Teil(hose_f(bis=0.085, r0=0.097, r1=0.071, r2=r2, falt=0.85), 'stoff', c if callable(c) else tint(c), art)
def strumpf(c=0xcfc3a6): return Teil(bein_f(0.003, 0.54, 0.075), 'stoff', tint(c, 7))
def schuhe(c=0x3c2a1d, schnalle=None):
    r = [Teil(schuh_f(), 'leder', c, gew=2, cell=0.0085)]
    if schnalle: h = Hart(); [h.klotz([s * 0.1125, 0.098, 0.052], [0.017, 0.012, 0.004], 0.002, rx=-0.75) for s in (-1, 1)]; r.append(Teil(h, 'metall', schnalle, fein=1, ao=False))
    return r
def stiefel(c=0x33241a, h=0.44, r=0.013): return Teil(stiefel_f(h, r), 'leder', c, gew=2, cell=0.0095)
def halstuch(c, art=0): return Teil(halstuch_f(), 'stoff', c if callable(c) else tint(c), art, 'hals', gew=1.6, cell=0.0065)
def traeger(f, c=LEDER):
    h = Hart(); [h.netz(*riemen(f, [s * 0.07, 1.2, 0], [1, 0, 0], 0.03, 0.006, 40).roh()) for s in (-1, 1)]; V = np.concatenate(h.v); h.f = [q for q in h.f if min(V[i][1] for i in q) > 0.985]; return Teil(h, 'leder', c, w='rumpf', gew=1.3, winkel=60)


# ---------- Kopfbedeckungen ----------
def krempe(rand, n=40, m=5, dicke=0.005, c=(0, 1.735, -0.012)):
    t = np.arange(n) / n * 2 * math.pi; V = []
    for o in (0, 1):
        for j in range(m + 1): r, y = rand(t, j / m); V.append(np.stack([c[0] + np.sin(t) * r, c[1] + y + (dicke if o else 0), c[2] + np.cos(t) * r], 1))
    I = lambda o, j, i: (o * (m + 1) + j) * n + i % n; F = []
    for i in range(n):
        for j in range(m): F += [(I(1, j, i), I(1, j + 1, i), I(1, j + 1, i + 1), I(1, j, i + 1)), (I(0, j, i), I(0, j, i + 1), I(0, j + 1, i + 1), I(0, j + 1, i))]
        F.append((I(1, m, i), I(0, m, i), I(0, m, i + 1), I(1, m, i + 1)))
    return Hart().netz(np.concatenate(V), F)
def randlinie(rand, r, n=40, c=(0, 1.735, -0.012)): t = np.arange(n) / n * 2 * math.pi; q, y = rand(t, 1); return Hart().zug(np.stack([c[0] + np.sin(t) * q, c[1] + y + 0.003, c[2] + np.cos(t) * q], 1), [[math.cos(i * 1.2566) * r, math.sin(i * 1.2566) * r] for i in range(5)], ring=True)
def dreispitz_r(t, k): a = np.mod(t + math.pi / 3, 2 * math.pi / 3) - math.pi / 3; e = np.abs(np.cos(a * 1.5)) ** 1.3; s = 1 - e; R = mix(0.118, 0.205, e ** 1.7); q = float(sm(0, 1, k)); return mix(0.088, R, k ** 0.8) - 0.012 * s * k * k, 0.012 * k + s ** 0.7 * 0.088 * q ** 1.4 + 0.012 * e * k
def schlapp(r=0.19, w=0.02, ab0=0.02): return lambda t, k: (mix(0.088, r * (1 + 0.04 * np.sin(t * 2 + 1)), k), -ab0 * k * k + w * k * np.sin(t * 2 + 0.6) * 0.8 + 0.012 * k * np.sin(t * 3))
def krone(h=0.1, r=0.092, oben=0.07, delle=0.02): g = loft([[1.728, r, r + 0.008, -0.012], [1.728 + h * 0.55, mix(r, oben, 0.35), mix(r, oben, 0.35) + 0.008, -0.012], [1.728 + h, oben, oben + 0.008, -0.014]], 2.1, 0.03); return wob(ab(g, ell([0, 1.728 + h + 0.03, -0.012], [0.03, 0.03 + delle, 0.075]), 0.025), 0.004, 20)
def hut(rand, kr, c, mat='wolle', band=None, borte=None, n=40, art=0):
    r = [Teil(kr, mat, c, art, 'kopf', gew=2.5, cell=0.0085), Teil(krempe(rand, n, 5, 0.006), mat, c, art, 'kopf', gew=2.5, winkel=70)]
    if band: r.append(Teil(lambda x, y, z: np.maximum(kr(x, y, z) - 0.004, np.abs(y - 1.75) - 0.013), 'leder', band, w='kopf', gew=1.5, cell=0.0065, fein=2))
    if borte: r.append(Teil(randlinie(rand, 0.0055, n), 'metall', borte, w='kopf', gew=1.5, fein=2, ao=False))
    return r
def kokarde(x, y, z, ry=0.0, c=0x808080, art='team', r=0.022): h = Hart().dreh([[0, r], [0.006, r * 0.9], [0.009, r * 0.32], [0.009, 0]], 10); L = lib.lage(x, y, z, 0, ry); h.v = [v @ L[:3, :3].T + L[:3, 3] for v in h.v]; return Teil(h, 'stoff', c, art, 'kopf', fein=2, ao=False, gew=1.5)
def dreispitz(c=0x2a2422, borte=MESSING): return hut(dreispitz_r, krone(0.092, 0.09, 0.075, 0), c, borte=borte, n=48) + [kokarde(0.086, 1.803, 0.092, 0.62)]
def feder(a, b, breit=0.028, bogen=0.06, c=0xe9e2d0, n=14, art=0):
    U = []
    for i in range(n + 1): t = i / n; p = mix(np.array(a, float), np.array(b, float), t); p[1] += math.sin(t * math.pi) * bogen; w = breit * max(0, math.sin(min(1, t * 1.25 + 0.12) * math.pi)) ** 0.6 * (1 if i % 2 else 0.8) + 0.002; U += [[p[0] - w * 0.3, p[1] + w, p[2]], p, [p[0] - w * 0.3, p[1] - w, p[2]]]
    U = np.array(U); m = len(U); F = []
    for i in range(n):
        for j in (0, 1): q = i * 3 + j; F += [(q, q + 1, q + 4, q + 3), (q + m, q + 3 + m, q + 4 + m, q + 1 + m)]
    return Teil(Hart().netz(np.concatenate([U + [0.004, 0, 0], U - [0.002, 0, 0]]), F), 'fell', c, art, 'kopf', gew=1.5, ao=False, winkel=70)
def busch(p, h, c, art=0, r=0.017): f = un(0.01, rc(p, [p[0], p[1] + h * 0.6, p[2]], r * 0.8, r * 1.15), rc([p[0], p[1] + h * 0.6, p[2]], [p[0], p[1] + h, p[2] - 0.01], r * 1.15, r * 0.6)); return Teil(lambda x, y, z: f(x, y, z) - 0.004 * noise(x * 160, y * 45, z * 160), 'fell', c, art, 'kopf', gew=1.6, cell=0.0055)
def kinnriemen(c=LEDER, y=1.72): P = [[math.cos(t) * 0.084, y - math.sin(t) * 0.165, 0.012 + 0.03 * math.sin(t)] for t in np.linspace(0, math.pi, 11)]; return Teil(Hart().zug(P, [[-0.008, -0.002], [0.008, -0.002], [0.008, 0.002], [-0.008, 0.002]], up=(0, 0, 1)), 'leder', c, w='kopf', fein=2, ao=False)
def schirm(y=1.732, r=0.158, c=0x1c1918, neig=0.32, r0=0.092):
    t = np.linspace(-1.0, 1.0, 15); V = []
    for dy in (0, 0.0045):
        for k in (0, 0.5, 1): R = mix(r0, mix(r0, r, 1), k * np.cos(t * 1.45) ** 0.6 if k else 0); V.append(np.stack([np.sin(t) * R, np.full(15, y + dy) - neig * (R - r0) * (1 + (R - r0) * 6), -0.012 + np.cos(t) * R * 1.05], 1))
    I = lambda o, j, i: (o * 3 + j) * 15 + i; F = [q for i in range(14) for j in (0, 1) for q in ((I(0, j, i), I(0, j, i + 1), I(0, j + 1, i + 1), I(0, j + 1, i)), (I(1, j, i), I(1, j + 1, i), I(1, j + 1, i + 1), I(1, j, i + 1)))] + [(I(0, 2, i), I(0, 2, i + 1), I(1, 2, i + 1), I(1, 2, i)) for i in range(14)]
    return Teil(Hart().netz(np.concatenate(V), F), 'leder', c, w='kopf', gew=2, ao=False, winkel=60)
def tschako(schild=MESSING, c=0x24211f):
    k = Hart().dreh([[1.728, 0.0], [1.728, 0.094], [1.752, 0.0945], [1.754, 0.097], [1.80, 0.0985], [1.885, 0.110], [1.903, 0.1125], [1.905, 0.108], [1.897, 0.103], [1.895, 0]], 26, (0, 0, -0.010), 'y'); k.v = [v * [1, 1, 1.07] for v in k.v]
    s = Hart().platte([[0, -0.034], [0.022, -0.024], [0.036, 0], [0.024, 0.014], [0.028, 0.038], [0, 0.028], [-0.028, 0.038], [-0.024, 0.014], [-0.036, 0], [-0.022, -0.024]], 0, 0.005, lambda x, y, z: (x, 1.815 + y, 0.094 + z - x * x * 5 + (y + 0.034) * 0.12)); P = [[math.sin(t) * 0.112, 1.888 - 0.052 * math.cos(t) ** 2, -0.010 + math.cos(t) * 0.120] for t in np.linspace(-1.45, 1.45, 19)]
    return [Teil(k, 'wolle', c, w='kopf', gew=2.4, winkel=35), Teil(s, 'metall', schild, w='kopf', gew=1.4, fein=2, ao=False), Teil(Hart().zug(P, [[math.cos(i * 1.2566) * 0.0048, math.sin(i * 1.2566) * 0.0048] for i in range(5)]), 'stoff', WEISS, w='kopf', gew=1.2, fein=2, ao=False), schirm(), kinnriemen(0x1c1918), Teil(Hart().dreh([[0.108, 0.013], [0.120, 0.017], [0.132, 0.013], [0.135, 0]], 9, (0, 1.888, -0.012)), 'wolle', WEISS, w='kopf', fein=2, ao=False), busch([0, 1.90, 0.108], 0.10, tt(1.15), 'team')]
def spitzhelm():
    g = ell([0, 1.735, -0.012], [0.098, 0.108, 0.115]); q = lambda x, y, z: smax(g(x, y, z), 1.722 - y - (z < -0.04) * 0.0, 0.006); sp = Hart().dreh([[1.836, 0.030], [1.842, 0.031], [1.850, 0.016], [1.868, 0.011], [1.92, 0.004], [1.935, 0]], 10, (0, 0, -0.012), 'y')
    s = Hart().platte([[0, -0.04], [0.02, -0.022], [0.052, -0.012], [0.032, 0.006], [0.030, 0.03], [0, 0.04], [-0.030, 0.03], [-0.032, 0.006], [-0.052, -0.012], [-0.02, -0.022]], 0, 0.005, lambda x, y, z: (x, 1.778 + y, 0.099 + z - x * x * 6 - max(0, y + 0.01) * 0.42)); rd = Hart().zug([[math.sin(t) * 0.0985, 1.7235, -0.012 + math.cos(t) * 0.1155] for t in np.arange(24) / 24 * 2 * math.pi], [[-0.004, -0.005], [0.004, -0.005], [0.004, 0.005], [-0.004, 0.005]], ring=True)
    return [Teil(q, 'leder', 0x1d1a1a, w='kopf', gew=2.6, cell=0.0075), Teil(sp, 'metall', MESSING, w='kopf', gew=1.8, ao=False), Teil(s, 'metall', MESSING, w='kopf', gew=1.3, fein=2, ao=False), Teil(rd, 'metall', MESSING, w='kopf', fein=2, ao=False), schirm(1.725, 0.150, r0=0.098), kinnriemen(MESSING)]
def strick(c, art=0):
    a = wob(un(0.03, ell([0, 1.735, -0.014], [0.0905, 0.092, 0.108]), ell([0.012, 1.832, -0.04], [0.045, 0.03, 0.045])), 0.003, 26); r = lambda x, y, z: np.maximum(np.abs(np.hypot(x / 0.092, (z + 0.012) / 0.108) - 1) * 0.095 - 0.011, np.abs(y - 1.722 + z * 0.1) - 0.018) - 0.0025 * np.sin(np.arctan2(x, z) * 34)
    return [Teil(a, 'wolle', tint(c), art, 'kopf', gew=2, cell=0.0085), Teil(r, 'wolle', tint(dunkler(c, 0.85)), art, 'kopf', gew=1.4, cell=0.0065)]
def haubentuch(c):
    f = schnitt(ell([0, 1.702, -0.022], [0.1, 0.112, 0.12]), lambda x, y, z: 1.6 - y + np.maximum(0, z + 0.01) * 1.6, 0.012)
    def r(x, y, z): a = np.arctan2(y - 1.68, x); return np.hypot(np.hypot(x, y - 1.68) - 0.1 - 0.006 * np.sin(a * 17), z - 0.035 - 0.004 * np.sin(a * 17 + 1)) - 0.009 + np.maximum(0, 1.63 - y) * 0.6
    return Teil(wob(un(0.02, f, r), 0.003, 30), 'stoff', tint(c), w='kopf', gew=2.2, cell=0.0065)
def kopftuch(c, art=0): return Teil(un(0.025, wob(un(0.02, schnitt(ell([0, 1.706, -0.016], [0.095, 0.103, 0.116]), lambda x, y, z: smax(1.60 - y, (z - 0.035) * 0.9 + (1.72 - y) * 0.55, 0.02), 0.01), dreh_f(ell([0, 1.595, -0.095], [0.055, 0.075, 0.022]), [0, 1.6, -0.1], -0.25)), 0.004, 30), wob(lambda x, y, z: np.hypot(np.hypot(x, (z + 0.010) * 0.95) - 0.064, (y - 1.538 - 0.45 * (z + 0.01)) * 0.8) - 0.011, 0.004, 40)), 'stoff', c if callable(c) else tint(c), art, lambda x, y, z: (lambda k: dict(kopf=1 - k, hals=k))(sm(1.55, 1.49, y)), gew=2.2, cell=0.0072)
def turban(c, dy=0.0, dick=0.0):
    b, t = ell([0, 1.775, -0.016], [0.122, 0.07, 0.135]), ell([0, 1.825, -0.02], [0.07, 0.055, 0.075])
    def f(x, y, z): y = y + dy; a = np.arctan2(x, z); return smax(smin(b(x, y, z), t(x, y, z), 0.012) - 0.0082 * np.abs(np.sin((y - 1.7) * 62 + a + 0.6 * np.sin(a * 2))) + 0.004 + dick, 1.722 - y - (z < 0) * 0.025, 0.008)
    return Teil(f, 'stoff', tint(c), w='kopf', gew=2.4, cell=0.0078)
def fes(c=0x9a2c22, h=0.125, quaste=False):
    r = [Teil(loft([[1.735, 0.092, 0.1, -0.012], [1.735 + h, 0.072, 0.078, -0.02]], 2, 0.010), 'wolle', tint(c), w='kopf', gew=2.2, cell=0.0085)]
    if quaste: r += [Teil(Hart().zug([[0, 1.737 + h, -0.02], [-0.045, 1.742 + h, -0.045], [-0.075, 1.72 + h, -0.06], [-0.090, 1.79, -0.065]], [[math.cos(i * 1.57) * 0.003, math.sin(i * 1.57) * 0.003] for i in range(4)]), 'stoff', 0x1f1b1a, w='kopf', fein=2, ao=False), Teil(rc([-0.091, 1.79, -0.065], [-0.094, 1.735, -0.067], 0.007, 0.012), 'haar', 0x1f1b1a, w='kopf', gew=1.5, cell=0.005)]
    return r
def schieber(c, art=0): f = wob(smax_f(un(0.02, ell([0, 1.778, -0.010], [0.112, 0.036, 0.128]), ell([0, 1.752, -0.012], [0.094, 0.040, 0.106])), lambda x, y, z: 1.722 - y, 0.008), 0.004, 24); return [Teil(f, 'wolle', c if callable(c) else tint(c), art, 'kopf', gew=2.4, cell=0.008), schirm(1.735, 0.150, dunkler(c, 0.8) if not callable(c) else 0x3a3632)]
def smax_f(f, g, k): return lambda x, y, z: smax(f(x, y, z), g(x, y, z), k)
def melone(c=0x26211f): return hut(lambda t, k: (mix(0.09, 0.132, k), 0.020 * k ** 3 * np.abs(np.sin(t)) ** 1.5 - 0.006 * k), smax_f(ell([0, 1.735, -0.012], [0.095, 0.108, 0.108]), lambda x, y, z: 1.728 - y, 0.006), c, band=0x15110f)


# ---------- Waffen und Werkzeug: Griff im Ursprung, Spitze nach +z ----------
def oval(w, h, y=0.0, n=8): t = np.arange(n) / n * 2 * math.pi + 0.39; c, s = np.cos(t), np.sin(t); return np.stack([np.sign(c) * np.abs(c) ** 0.7 * w, y + np.sign(s) * np.abs(s) ** 0.7 * h], 1)
def linie(*z): return [[0, 0, q] for q in z]
def zeug(teile, kn): return [Teil(h, m, c, a, kn, gew=g, fein=fe, ao=False, winkel=50) for h, m, c, a, g, fe in teile]
def gewehr(kn='dingR', L=1.0, bajonett=True, spaet=False):
    p = [[0.006, 0.05, -0.085], [0.021, 0.062, -0.085], [0.022, 0.056, -0.068], [0.021, 0.042, -0.042], [0.018, 0.025, -0.016], [0.0165, 0.021, -0.002], [0.021, 0.028, 0.004], [0.022, 0.029, 0.004], [0.018, 0.021, 0.004], [0.016, 0.018, 0.005], [0.0145, 0.0155, 0.006], [0.006, 0.007, 0.006]]; qu = [[-0.004, -0.005], [0.004, -0.005], [0.004, 0.005], [-0.004, 0.005]]
    schaft = Hart().zug(linie(-0.4, -0.395, -0.3, -0.2, -0.12, -0.05, 0.03, 0.12, 0.3, 0.55 * L, 0.78 * L, 0.8 * L), lambda t, i: oval(*p[i])); lauf = Hart().dreh([[0, 0], [0, 0.0145], [0.12, 0.0142], [0.5 * L, 0.0115], [L, 0.0105], [1.005 * L, 0.012], [1.02 * L, 0.012], [1.02 * L, 0.0072], [0.98 * L, 0.0068], [0.975 * L, 0]], 8, (0, 0.026, 0))
    schl = Hart().klotz([-0.0215, 0.008, 0.045], [0.0035, 0.015, 0.062], 0.003).zug([[-0.028, 0.012, 0.028], [-0.029, 0.034, 0.018], [-0.029, 0.05, 0.03], [-0.029, 0.05, 0.052 if not spaet else 0.038]], qu)
    if not spaet: schl.klotz([-0.027, 0.03, 0.075], [0.004, 0.005, 0.016], 0.002).klotz([-0.028, 0.044, 0.088], [0.003, 0.014, 0.004], 0.002, 0.25)
    schl.zug([[0, -0.018 - math.sin(t) * 0.03, 0.005 - math.cos(t) * 0.042] for t in np.linspace(0, math.pi, 7)], [[-0.006, -0.0018], [0.006, -0.0018], [0.006, 0.0018], [-0.006, 0.0018]], up=(1, 0, 0)).klotz([0, -0.03, 0.008], [0.0025, 0.013, 0.003], 0.001, 0.3)
    bd = Hart()
    for z in (0.34 * L, 0.56 * L, 0.76 * L): bd.zug([[0, 0.015, z - 0.009], [0, 0.015, z + 0.009]], oval(0.0195, 0.027))
    bd.klotz([0, -0.086, -0.401], [0.02, 0.06, 0.004], 0.003); stock = Hart().dreh([[0.25 * L, 0], [0.25 * L, 0.0038], [0.97 * L, 0.0038], [0.985 * L, 0.0062], [0.99 * L, 0]], 5, (0, -0.013, 0))
    T = [(schaft, 'holz', HOLZ if not spaet else 0x6a3f24, 0, 1.6, 9), (lauf, 'metall', 0xa9adb0, 0, 1.6, 9), (schl, 'metall', STAHL, 0, 1, 2), (bd, 'metall', MESSING if not spaet else STAHL, 0, 1, 2), (stock, 'metall', 0x9a8a70, 0, 0.8, 1)]
    if bajonett: k = lambda t: 0.0008 if t > 0.9 else 0.0095; T += [(Hart().dreh([[0.95 * L, 0.0165], [1.03 * L, 0.0165], [1.03 * L, 0.0125]], 7, (0, 0.026, 0)).zug([[0, 0.04, 0.99 * L], [0, 0.056, 1.03 * L], [0, 0.056, 1.06 * L], [0, 0.052, 1.36 * L + 0.04]], lambda t, i: [[-k(t), -k(t) * 0.5], [k(t), -k(t) * 0.5], [0, k(t)]]), 'metall', 0xd4d8dc, 0, 1.8, 9), (Hart().zug([[0, -0.06, -0.28], [0, -0.085, -0.1], [0, -0.085, 0.1], [0, -0.05, 0.3], [0, -0.012, 0.44 * L]], [[-0.013, -0.0018], [0.013, -0.0018], [0.013, 0.0018], [-0.013, 0.0018]]), 'leder', 0xcbbfa5 if not spaet else 0x4a3020, 0, 1, 2)]
    return zeug(T, kn)
def werkzeug():
    st = lambda P, q: Hart().zug(P, lambda t, i: oval(*q[i])); kl = lambda w, h: [[-w, -h], [w, -h], [w, h], [-w, h]]
    aw, ah = [0.017, 0.02, 0.0205, 0.011, 0.006, 0.0008], [0.026, 0.03, 0.031, 0.036, 0.062, 0.068]; r = zeug([(st([[0, -0.012, -0.32], [0, 0, -0.26], [0, 0.004, -0.05], [0, 0, 0.2], [0, 0.004, 0.4], [0, 0.004, 0.47]], [[0.014, 0.024], [0.0125, 0.0185], [0.0115, 0.0165], [0.0125, 0.0175], [0.0135, 0.019], [0.0125, 0.018]]), 'holz', 0x9a7044, 0, 1.6, 9), (Hart().zug([[0, 0.034, 0.42], [0, 0.02, 0.42], [0, -0.022, 0.42], [0, -0.06, 0.42], [0, -0.125, 0.422], [0, -0.142, 0.424]], lambda t, i: kl(aw[i], ah[i]), up=(0, 0, 1)), 'metall', 0x8f9498, 0, 2, 9)], 'axt')
    def pk(t, i): k = abs(t * 2 - 1); return kl(mix(0.022, 0.004, k ** 0.8), mix(0.026, 0.004 if t > 0.5 else 0.02, k))
    r += zeug([(st(linie(-0.32, 0.1, 0.5), [[0.014, 0.018], [0.0145, 0.018], [0.019, 0.024]]), 'holz', 0x9a7044, 0, 1.6, 9), (Hart().zug([[0, -t * 0.27, 0.46 - t * t * 0.075] for t in np.linspace(-1, 1, 11)], pk, up=(0, 0, 1)), 'metall', 0x8f9498, 0, 2, 9)], 'hacke')
    hw, hh = [0.017, 0.013, 0.013], [0.016, 0.008, 0.002]; r += zeug([(st(linie(-0.13, 0.05, 0.24), [[0.0135, 0.018], [0.011, 0.015], [0.012, 0.016]]), 'holz', 0x9a7044, 0, 1.6, 9), (Hart().klotz([0, 0, 0.225], [0.02, 0.03, 0.021], 0.005).dreh([[0.028, 0.017], [0.05, 0.016], [0.052, 0.023], [0.07, 0.023], [0.074, 0.019], [0.074, 0]], 8, (0, 0, 0.225), 'y').zug([[0, -0.028, 0.225], [0, -0.06, 0.22], [0, -0.085, 0.205]], lambda t, i: kl(hw[i], hh[i]), up=(0, 0, 1)), 'metall', 0x8f9498, 0, 2, 9)], 'hammer')
    k = Hart().dreh([[-0.09, 0], [-0.09, 0.115], [-0.06, 0.135], [0, 0.152], [0.07, 0.16], [0.075, 0.168], [0.088, 0.166], [0.088, 0.152], [0, 0.138], [-0.075, 0.11], [-0.075, 0]], 14, achse='y').zug([[math.cos(t) * 0.16, 0.08 + math.sin(t) * 0.17, 0] for t in np.linspace(0, math.pi, 9)], [[math.cos(i * 1.2566) * 0.009, math.sin(i * 1.2566) * 0.009] for i in range(5)], up=(0, 0, 1))
    def fr(x, y, z): return np.min([hyp(x - math.cos(i * 2.4) * 0.028 * math.sqrt(i), y - 0.045 - (i % 3) * 0.008, z - math.sin(i * 2.4) * 0.028 * math.sqrt(i)) - 0.028 for i in range(15)], 0)
    r += zeug([(k, 'stroh', 0xb98d4e, 0, 1.6, 9)], 'korb') + [Teil(fr, 'schlicht', lambda x, y, z: np.where((noise(x * 28, 1, z * 28) > 0)[:, None], [0.62, 0.2, 0.12], [0.55, 0.5, 0.2]), w='korb', cell=0.011, ao=False, bb=(-0.16, 0, -0.16, 0.16, 0.12, 0.16))]
    return r + feldgeraet() + berufsgeraet() + gewehr('gewehr', 0.95, False)
def berufsgeraet():
    st = lambda P, q: Hart().zug(P, lambda t, i: oval(*q[i])); kreis = lambda r: oval(r, r)
    # Bügelsäge: Blatt längs z mit Zähnen nach unten, Bügel darüber, Griff hinten
    blatt = Hart().klotz([0, 0, 0], [0.0014, 0.013, 0.4], 0.0004)
    for i in range(32): z = -0.385 + i * 0.0248; blatt.zug([[0, -0.012, z - 0.009], [0, -0.012, z + 0.009]], lambda t, i: [[-0.0014, 0], [0.0014, 0], [0, -0.011 if i else -0.002]], up=(0, 1, 0))
    buegel = st([[0, -0.012, -0.415], [0, 0.03, -0.43], [0, 0.12, -0.41], [0, 0.185, -0.3], [0, 0.2, 0.0], [0, 0.185, 0.3], [0, 0.1, 0.4], [0, -0.012, 0.405]], [(0.012, 0.014), (0.0125, 0.0145), (0.0125, 0.014), (0.012, 0.013), (0.0115, 0.0125), (0.012, 0.013), (0.0125, 0.014), (0.011, 0.013)]).zug([[0, 0.1, -0.415], [0, 0.085, -0.475], [0, 0.03, -0.49], [0, 0.005, -0.43]], kreis(0.0125))
    r = zeug([(blatt, 'metall', 0xb4babd, 0, 1.8, 9), (buegel, 'holz', 0x9a6c3c, 0, 1.6, 9)], 'saege')
    # Schaufel: Stiel mit Quergriff, gewölbtes Blatt bei +z
    def bl(t, i): w = [0.02, 0.105, 0.115, 0.11, 0.07, 0.012][i]; h = [0.016, 0.026, 0.024, 0.018, 0.01, 0.004][i]; return [[-w, h], [-w * 0.55, 0.004], [0, -0.002], [w * 0.55, 0.004], [w, h], [w * 0.55, 0.0005], [0, -0.0055], [-w * 0.55, 0.0005]]
    r += zeug([(st([[0, 0.02, -0.46], [0, 0.02, -0.2], [0, 0.012, 0.2], [0, 0, 0.44]], [(0.0155, 0.0155), (0.0155, 0.0155), (0.0165, 0.0165), (0.0165, 0.015)]).zug([[-0.06, 0.02, -0.47], [0, 0.02, -0.47], [0.06, 0.02, -0.47]], kreis(0.0145)), 'holz', 0x9a7044, 0, 1.6, 9), (Hart().dreh([[0.36, 0.0], [0.36, 0.0195], [0.45, 0.021], [0.46, 0]], 8).zug([[0, 0, 0.44], [0, -0.004, 0.475], [0, -0.012, 0.54], [0, -0.012, 0.62], [0, -0.004, 0.68], [0, 0.004, 0.715]], bl, up=(0, 1, 0)), 'metall', 0x8a8f92, 0, 2, 9)], 'schaufel')
    # Zange mit glühendem Eisen: Griffe bei -z, Gelenk, Backen, Werkstück bis 0,53
    zg = Hart()
    for s in (-1, 1): zg.zug([[s * 0.022, 0, -0.17], [s * 0.017, 0, -0.03], [s * 0.012, 0, 0.12], [-s * 0.012, 0, 0.23], [-s * 0.022, 0, 0.27], [-s * 0.014, 0, 0.33]], lambda t, i: oval(0.0072, 0.0085))
    zg.dreh([[-0.014, 0], [-0.013, 0.015], [0.013, 0.015], [0.014, 0]], 8, (0, 0, 0.175), 'y')
    r += zeug([(zg, 'metall', 0x55585b, 0, 1.4, 9), (Hart().klotz([0, 0, 0.36], [0.013, 0.012, 0.05], 0.004), 'metall', 0x8a3a1c, 0, 1.4, 9), (Hart().klotz([0, 0, 0.46], [0.016, 0.0135, 0.07], 0.005), 'schlicht', 0xff7a10, 0, 1.4, 9)], 'zange')
    return r
def feldgeraet():
    # Sense: Baum entlang z, Blatt nach +y, zwei Griffe zum Mäher (+x). Das Blatt liegt waagerecht, wenn der Baum schräg steht
    st = lambda P, q: Hart().zug(P, lambda t, i: oval(*q[i])); w = np.array([0.8, 0, -0.6]); n = np.array([-0.6, 0, -0.8]); T = np.linspace(0, 1, 9)
    bl = lambda t, i: [[-0.0012, -0.004 - 0.036 * (1 - t) ** 0.45], [0.0012, -0.004 - 0.036 * (1 - t) ** 0.45], [0.0028, 0.012 * (1 - t) + 0.002], [-0.0028, 0.012 * (1 - t) + 0.002]]
    r = zeug([(st([[0.03, 0, -0.74], [0.012, 0, -0.45], [0, 0, 0], [0, 0, 0.45], [0, 0.0, 0.73]], [[0.014, 0.014], [0.015, 0.015], [0.016, 0.016], [0.0155, 0.0155], [0.017, 0.017]]).zug([[0.02, 0, -0.62], [0.07, 0, -0.62], [0.165, 0, -0.62]], oval(0.0135, 0.0135)).zug([[0.005, 0, -0.24], [0.07, 0, -0.24], [0.165, 0, -0.24]], oval(0.0135, 0.0135)), 'holz', 0x9a7044, 0, 1.6, 9),
        (Hart().zug([w * (0.0 - 0.24 * t * t + 0.05 * t) + n * -0.004 + np.array([0, 0.03 + 0.68 * t, 0.725]) for t in T], bl, up=tuple(-w)).dreh([[0.66, 0.0], [0.66, 0.0205], [0.69, 0.0215], [0.735, 0.0205], [0.735, 0]], 8).klotz([0, 0.02, 0.722], [0.012, 0.03, 0.012], 0.003), 'metall', 0xaab0b4, 0, 2, 9)], 'sense')
    # Saatbeutel an der linken Hüfte mit Gurt über die rechte Schulter
    gurt = [[0.225, 1.03, 0.06], [0.13, 1.2, 0.165], [0.0, 1.36, 0.175], [-0.1, 1.475, 0.1], [-0.115, 1.51, -0.01], [-0.08, 1.44, -0.12], [0.03, 1.3, -0.165], [0.16, 1.12, -0.12], [0.235, 1.02, -0.02]]
    r += zeug([(Hart().dreh([[0.80, 0.0], [0.805, 0.06], [0.85, 0.105], [0.93, 0.115], [1.0, 0.098], [1.035, 0.104], [1.04, 0.09], [1.0, 0.082], [0.99, 0]], 12, (0.235, 0, 0.12), 'y').zug(gurt, [[-0.02, -0.003], [0.02, -0.003], [0.02, 0.003], [-0.02, 0.003]], up=(-0.6, 0.3, 0.2)), 'stoff', 0xcbb88f, 0, 1.4, 9), (Hart().dreh([[0.992, 0.0], [1.012, 0.05], [1.0, 0.088], [0.98, 0.088]], 10, (0.235, 0, 0.12), 'y'), 'schlicht', 0xd6b25e, 0, 1, 9)], 'beutel')
    # Gießkanne aus Kupferblech: Bügel oben entlang z, Tülle nach vorn
    r += zeug([(Hart().dreh([[-0.14, 0], [-0.14, 0.092], [-0.13, 0.098], [0.07, 0.088], [0.085, 0.092], [0.09, 0.05], [0.09, 0]], 14, achse='y').zug([[0, -0.1, 0.07], [0, -0.03, 0.2], [0, 0.09, 0.33]], lambda t, i: oval(0.021 - 0.008 * t, 0.021 - 0.008 * t)).dreh([[0.335, 0.012], [0.36, 0.044], [0.366, 0.044], [0.368, 0]], 10, (0, 0.105, 0)).zug([[0, 0.06, -0.09], [0, 0.17, -0.1], [0, 0.215, -0.03], [0, 0.2, 0.05], [0, 0.09, 0.075]], oval(0.009, 0.0075)), 'metall', 0xb0744a, 0, 1.6, 9)], 'kanne')
    # Garbe: Halme längs z, in der Mitte gebunden, Ähren bei +z
    halme = Hart().dreh([[-0.46, 0], [-0.45, 0.1], [-0.2, 0.088], [0.0, 0.07], [0.2, 0.095], [0.36, 0.12], [0.37, 0]], 13)
    for i in range(22): a, q = i * 2.4, 0.075 + 0.035 * (i % 3) / 2; c, s = math.cos(a), math.sin(a); halme.zug([[c * q * 1.15, s * q * 1.15, -0.47 - 0.02 * (i % 3)], [c * 0.074, s * 0.074, 0], [c * q * 1.5, s * q * 1.5, 0.4 + 0.03 * (i % 4)]], [[-0.006, -0.004], [0.006, -0.004], [0, 0.007]])
    aehren = Hart()
    for i in range(30): a, q = i * 2.4, 0.13 * math.sqrt((i + 0.5) / 30); c, s = math.cos(a), math.sin(a); z = 0.36 + 0.03 * (i % 4); aehren.zug([[c * q, s * q, z], [c * q * 1.12, s * q * 1.12, z + 0.05], [c * q * 1.25, s * q * 1.25, z + 0.12]], lambda t, i: oval(0.017 * (1 - 0.75 * t), 0.014 * (1 - 0.75 * t)))
    r += zeug([(halme, 'stroh', 0xd2ab58, 0, 1.4, 9), (aehren, 'stroh', 0xdcae4c, 0, 1.2, 9), (Hart().dreh([[-0.025, 0.07], [-0.02, 0.08], [0.02, 0.08], [0.025, 0.07]], 13), 'stroh', 0xa07c3c, 0, 1, 9)], 'garbe')
    return r


# ---------- Uniformen ----------
def tornister(f, rolle=0xa79f8c, c=0x6e4e32):
    r = [Teil(Hart().klotz([0, 1.24, -0.205], [0.135, 0.13, 0.062], 0.022), 'fell', c, w='brust', gew=1.6), Teil(Hart().klotz([0, 1.28, -0.215], [0.139, 0.098, 0.062], 0.016), 'fell', dunkler(c, 1.14), w='brust', gew=1.4), Teil(Hart().dreh([[-0.17, 0], [-0.172, 0.045], [-0.165, 0.054], [0.165, 0.054], [0.172, 0.045], [0.17, 0]], 12, (0, 1.425, -0.205), 'x'), 'wolle', rolle, w='brust', gew=1.6), Teil(Hart().klotz([-0.075, 1.3, -0.215], [0.011, 0.19, 0.068], 0.003).klotz([0.075, 1.3, -0.215], [0.011, 0.19, 0.068], 0.003), 'leder', 0xd0c5ae, w='brust', fein=2)]
    return r
def epaulette(c): return Teil(sy(lambda x, y, z: (lambda d, a: np.maximum(d - 0.058 - 0.0006 * np.sin(a * 16), np.abs(y - 1.464 + d * d * 7 + (x - 0.185) * 0.38) - 0.009 - sm(0.040, 0.054, d) * 0.009))(np.hypot(x - 0.185, z + 0.015), np.arctan2(x - 0.185, z + 0.015))), 'wolle', c, w=lambda x, y, z: {'schl': 0 * x + 0.6, 'arm': 0 * x + 0.4}, gew=3, cell=0.005)
def rock_frueh(umschlag=WEISS, um_art=0, weste_c=0xe4dcc6, knopf=MESSING, schoss=0.62, r=0.016):
    """Rock mit offenen Schößen, umgeschlagenen Ecken, Rabatten, breiten Aufschlägen, Weste und Halsbinde"""
    f = oberteil(rumpf_f(False, r), aermel(0.063, 0.05, 0.043, 0.93)); w = lambda x, y, z: loft(weit(RUMPF, r - 0.004), 2.35)(x, y, z); um = lambda o: tt(1, o) if um_art else tint(umschlag, o)
    rab = lambda x, y, z: np.maximum(np.maximum(np.maximum(f(x, y, z) - 0.008, np.abs(np.abs(x) - (0.052 + 0.045 * sm(1.1, 1.38, y))) - (0.03 + 0.016 * sm(1.1, 1.36, y))), -z + 0.03), np.maximum(1.07 - y, y - 1.425))
    ecke = Hart()
    for s in (-1, 1): bahn(ecke, 0.86, schoss + 0.012, 0.216, 0.168, 0.244 + r, 0.196 + r, lambda k, s=s: s * (0.12 + 0.78 * (0.55 + 0.45 * k)), lambda k, s=s: s * (0.12 + 0.78 * (0.55 + 0.45 * k) + 0.05 + 0.42 * k), c0=-0.016, n=4, m=5, tief=0.012, falten=9, dicke=0.004, ph=0.0 if s > 0 else 0.8)
    t = [Teil(ab(f, lambda x, y, z: np.maximum(np.abs(x) - 0.026 - 0.028 * sm(1.1, 0.95, y), -z), 0.006), 'wolle', tt(), 'team', gew=1.6), Teil(lambda x, y, z: np.maximum(np.maximum(w(x, y, z), np.abs(x) - 0.085), np.maximum(-z + 0.03, np.maximum(0.9 - y, y - 1.44))), 'stoff', tint(weste_c), w='rumpf', cell=0.0105, ao=False), Teil(rab, 'wolle', um(2), um_art, 'rumpf', gew=3, cell=0.006, fein=2)]
    t += [Teil(schoesse(bis=schoss, w0=0.166 + r, d0=0.121 + r), 'wolle', tt(), 'team', 'rock', gew=1.8, winkel=75), Teil(ecke, 'wolle', um(6), um_art, 'rock', gew=1.1, winkel=75, fein=2), Teil(stulpe_f(0.055, 0.09, 0.95), 'wolle', um(4), um_art, gew=1.4, cell=0.0085), Teil(kragen_f(0.055, 0.074), 'wolle', um(5), um_art, 'rumpf', gew=1.5, cell=0.006), halstuch(0x2c2828), knoepfe(w, [1.0, 1.06, 1.12, 1.18, 1.24], [0], knopf), knoepfe(lambda x, y, z: f(x, y, z) - 0.008, [1.11, 1.18, 1.25, 1.32, 1.39], [-0.085, 0.085], knopf)]
    return f, t
def rock_spaet(umschlag=0xa83428, um_art=0, knopf=MESSING, reihen=(-0.062, 0.062), r=0.019, schoss=0.80, epau=WEISS):
    """Geschlossener Waffenrock mit Stehkragen, zwei Knopfreihen, kurzen Schößen und wollenen Schulterstücken"""
    t0 = loft(weit([[y, x + 0.006 * (1.2 < y < 1.4), z + 0.012 * (1.15 < y < 1.4), c] for y, x, z, c in RUMPF], r), 2.35); f = oberteil(t0, aermel(0.062, 0.049, 0.043, 0.95, 0.8), falt=0.0018); um = lambda o: tt(1, o) if um_art else tint(umschlag, o)
    naht = lambda x, y, z: f(x, y, z) + 0.004 * np.exp(-((x - 0.085 * (z > 0)) / 0.004) ** 2) * (z > 0)
    t = [Teil(lambda x, y, z: np.maximum(naht(x, y, z), 0.965 - y), 'wolle', tt(), 'team', gew=1.7, cell=0.0105), Teil(schoesse(1.02, schoss, 0.168 + r, 0.124 + r, 0.212, 0.172, 0.05, 8, 0.010, 0.006, 0.05, 4), 'wolle', tt(), 'team', 'rock', gew=1.6, winkel=75), Teil(stulpe_f(0.052, 0.06, 0.955), 'wolle', um(4), um_art, gew=1.4, cell=0.0085), Teil(kragen_f(0.066, 0.071, 0.004), 'wolle', um(5), um_art, 'rumpf', gew=1.6, cell=0.006), knoepfe(f, [1.09, 1.15, 1.21, 1.27, 1.33, 1.39], reihen, knopf)]
    return f, t + ([epaulette(epau)] if epau else [])
def gamaschen(c=SCHWARZ, hose=WEISS):
    h = Hart(); g = bein_f(0.014, 0.53, 0.075)
    for s in (-1, 1):
        Q = [[s * 0.108, y, 0.0] for y in (0.14, 0.2, 0.26, 0.32, 0.38, 0.44)]
        for p in treffer(g, Q, (s, 0, 0.0), 0.2): h.dreh([[-0.003, 0.0065], [0.003, 0.0055], [0.004, 0]], 6, p, 'x') if s > 0 else h.dreh([[0.003, 0.0065], [-0.003, 0.0055], [-0.004, 0]], 6, p, 'x')
    return [kniehose(hose, bis=0.45, r0=0.09, r1=0.058, r2=0.045, falt=0.4), Teil(g, 'stoff', tint(c, 7)), Teil(h, 'metall', MESSING, fein=1, ao=False, gew=0.6), *schuhe(0x2c211b)]


# ---------- Gestalten ----------
def mann1():
    """Holzfäller: Schlapphut, Weste, hochgekrempelte Ärmel, Vollbart"""
    _, h = hemd(LEINEN); f, w = weste(tt(1.05), 'team'); return [*kopf('kurz', 'voll', breit=1.03, nase=1.12, brau=1.2), *h, w, knoepfe(f, [1.0, 1.07, 1.14, 1.21], [0.034]), kniehose(tt(0.95, 4), 'hose'), strumpf(), *schuhe(schnalle=MESSING), *guertel(f, 0.985), *tasche(-0.165, 0.93, 0.05, -0.9), *hut(schlapp(0.185, 0.022, 0.025), krone(0.105, 0.09, 0.066, 0.02), 0x5d4630, band=0x2c211b)]
WEIB = dict(frau=1, breit=0.94, kinn=0.90, nase=0.84, brau=0.6, lippe=1.25, hals=0.84)
def frau1():
    """Bäuerin: Haube, geschnürtes Mieder, langer Rock, Schürze"""
    _, h = hemd(WEISS, frau=True, puff=0.005, offen=0.045); f, w = weste(tt(0.95), 'team', frau=True, r=0.021, bis=1.0, offen=0.05); sn = Hart(); ys = np.linspace(1.10, 1.26, 6)
    for a, b in zip(ys[:-1], ys[1:]):
        for s in (-1, 1): P = treffer(f, [[s * 0.030, a, 0], [0, (a + b) / 2, 0], [-s * 0.030, b, 0]], (0, 0, 1)) + [0, 0, 0.002]; sn.zug(P, [[-0.0025, -0.002], [0.0025, -0.002], [0.0025, 0.002], [-0.0025, 0.002]], up=(0, 0, 1))
    return [*kopf('kurz', iris=0x3f5a6e, **WEIB), *h, w, Teil(sn, 'leder', 0x3a2a20, w='rumpf', fein=1, ao=False), *rock(tt(1.0, 3), 'tuch'), *schuerze(0xdcd3bd), *schuhe(0x3a2a20), Teil(riemen(f, [0, 1.055, 0], [0, 1, 0], 0.03, 0.006), 'stoff', 0xcfc5ad, w='rumpf'), haubentuch(0xeae4d6)]
def mann2():
    """Bauer: Strohhut, Hosenträger, lange Hose, Schnurrbart"""
    f, h = hemd(tt(1.1, 2), art='tuch'); return [*kopf('kurz', 'schnauz', breit=0.98, kinn=1.08, nase=0.95, iris=0x4a6070), *h, langhose(tt(0.9, 5), 'hose'), *schuhe(0x4a3423), traeger(f), *guertel(lambda x, y, z: f(x, y, z) - 0.006, 1.0, 0.04), halstuch(tt(1.1), 'team'), *hut(schlapp(0.215, 0.012, 0.02), krone(0.09, 0.092, 0.075, 0.0), 0xc9a55c, 'stroh', band=0x5a2f22)]
def mann3():
    """Handwerker: Strickmütze, Lederschürze mit Latz, Backenbart"""
    _, h = hemd(tt(0.95, 6), art='tuch'); f, w = weste(tt(0.9), 'team', bis=1.0); return [*kopf('kranz', 'backen', breit=1.06, kinn=1.12, nase=1.2, alt=1, brau=1.3), *h, w, kniehose(tt(1.0, 5), 'hose'), strumpf(0xb9ab8c), stiefel(0x3a281c, 0.4), *schuerze(0x7a5230, 0.47, 'leder', True, f), *guertel(lambda x, y, z: f(x, y, z) - 0.012, 1.045, 0.035), *tasche(0.18, 0.97, 0.04, 0.9), *strick(0x8a3a2a)]
def frau2():
    """Marktfrau: Kopftuch, Schultertuch in Volksfarbe, aufgekrempelte Ärmel"""
    _, h = hemd(tt(1.1, 3), art='tuch', frau=True); f, w = weste(0x5a4632, frau=True, r=0.021, bis=1.0, offen=0.0); b = un(0.03, rumpf_f(True, 0.034), sy(ell([0.150, 1.392, -0.015], [0.072, 0.064, 0.078])))
    def tuch(x, y, z): a = np.abs(x); d = np.abs(b(x, y, z) - 0.003 * np.sin((y + a * 0.8) * 120)) - 0.0055; d = smax(d, np.where(z > 0, 1.17 + 0.75 * a, 1.13 + 0.7 * a) - y, 0.004); return smax(d, -ell([0, 1.50, 0.055], [0.070, 0.105, 0.12])(x, y, z), 0.005)
    return [*kopf('kurz', iris=0x4a3a22, **{**WEIB, 'breit': 0.97, 'kinn': 0.95, 'nase': 0.95, 'alt': 1, 'backe': 1.1}), *h, w, Teil(tuch, 'wolle', tt(1.0, 4), 'team', gew=1.6, cell=0.0078), Teil(un(0.006, ell([0, 1.178, 0.150], [0.017, 0.014, 0.013]), sy(rc([0.006, 1.17, 0.150], [0.028, 1.125, 0.152], 0.006, 0.010))), 'wolle', tt(1.0, 4), 'team', 'rumpf', cell=0.006, fein=2), *rock(tt(0.92, 5), 'hose', 0.13), *schuerze(0xb9ad92, 0.36), *schuhe(0x4a3423), kopftuch(tt(1.1, 7), 'tuch')]
def arbeiter1():
    """Arbeiter der Industriezeit: Schiebermütze, Weste, kragenloses Hemd, lange Hose"""
    _, h = hemd(0xcfc9ba); f, w = weste(tt(0.92), 'team', r=0.021, bis=0.96, offen=0.012); k = Hart().zug(treffer(f, [[0.012, 1.13, 0], [0.04, 1.105, 0], [0.075, 1.12, 0], [0.095, 1.14, 0]], (0, 0, 1)) + [0, 0, 0.004], [[-0.0025, -0.0025], [0.0025, -0.0025], [0.0025, 0.0025], [-0.0025, 0.0025]])
    return [*kopf('kurz', 'schnauz', breit=1.0, nase=1.05, iris=0x4a5a50), *h, w, knoepfe(f, [1.01, 1.07, 1.13, 1.19, 1.25], [0.012], 0x2a2420, 0.007), Teil(k, 'metall', MESSING, w='rumpf', fein=1, ao=False), langhose(tt(0.85, 5), 'hose'), *schuhe(0x231b17), halstuch(0x8a3226), *schieber(0x4f4a42)]
def arbeiterin1():
    """Arbeiterin der Industriezeit: hochgesteckte Haare, geschlossene Bluse, Trägerschürze"""
    f, h = hemd(tt(1.0, 3), kurz=False, art='team', frau=True, puff=0.016, hoch=True); return [*kopf('dutt', iris=0x5a4a2a, **{**WEIB, 'breit': 0.95, 'nase': 0.9}), *h, knoepfe(f, [1.14, 1.2, 1.26, 1.32, 1.38, 1.44], [0], WEISS, 0.006), *rock(0x4b4a52, 0, 0.10, 0.255), *schuerze(0xe2dccd, 0.30, 'stoff', True, f), *guertel(lambda x, y, z: f(x, y, z) - 0.012, 1.055, 0.034, 0xe2dccd, None), *schuhe(0x231b17)]
def arbeiter2():
    """Werkmeister: Melone, Hosenträger, Lederschürze, Koteletten"""
    f, h = hemd(tt(1.15, 2), art='tuch'); return [*kopf('kurz', 'backen', breit=1.05, kinn=1.1, nase=1.15, alt=1, brau=1.2), *h, langhose(0x45423f), *schuhe(0x231b17), traeger(f, 0x6a2f24), *schuerze(0x5f4129, 0.42, 'leder', True, f), *guertel(lambda x, y, z: f(x, y, z) - 0.010, 1.035, 0.035, 0x3a281c), halstuch(tt(1.1), 'team'), *melone()]
def sahran_m():
    """Sahran: Turban, weite Hose, Schärpe"""
    _, h = hemd(0xe8dfc8, kurz=False); f, w = weste(tt(1.0), 'team', bis=0.98, offen=0.07); return [*kopf('kurz', 'voll', nase=1.15, brau=1.35), *h, w, kniehose(tt(0.95, 4), 'hose', bis=0.36, r0=0.12, r1=0.105, r2=0.085, falt=0.9), strumpf(0x8a6a4a), *schuhe(0x7a4a28), Teil(lambda x, y, z: np.maximum(f(x, y, z) - 0.012 - 0.004 * np.sin(y * 160 + x * 12), np.abs(y - 1.0) - 0.05), 'stoff', tint(0xa83a2a), w='rumpf', gew=1.4, cell=0.0095), turban(0xe9e0ca)]
def sahran_f():
    """Sahran: Kopftuch, bestickte Weste, langer Rock"""
    _, h = hemd(tt(1.05, 3), kurz=False, art='tuch', frau=True); f, w = weste(tt(1.0), 'team', frau=True, r=0.021, bis=0.98, offen=0.05); return [*kopf('kurz', **{**WEIB, 'nase': 0.92, 'brau': 0.8}), *h, w, knoepfe(f, np.linspace(1.04, 1.24, 6), [-0.058, 0.058], 0xd9ae4a, 0.006), *rock(tt(0.95, 3), 'hose', 0.14, 0.27), *schuhe(0x6a4228), Teil(lambda x, y, z: np.maximum(f(x, y, z) - 0.010 - 0.004 * np.sin(y * 170 + x * 14), np.abs(y - 1.03) - 0.035), 'stoff', tint(0x8a3226), w='rumpf', gew=1.4, cell=0.0095), kopftuch(0xd9b46a)]


def musketier(kf, huete, um=WEISS, hose=WEISS, gam=SCHWARZ, **o): f, t = rock_frueh(um, **o); return [*kopf(**kf), *t, *gamaschen(gam, hose), quer(f, 1), quer(f, -1), *tasche(-0.2, 0.86, -0.08, -1.9, SCHWARZ, (0.095, 0.075, 0.035), schild=MESSING), scheide(), *tornister(f), *huete, *gewehr()]
def fuesilier(kf, huete, um=0xa83428, hose=0x8d8f92, **o): f, t = rock_spaet(um, **o); return [*kopf(**kf), *t, langhose(hose, r2=0.060), *schuhe(0x1f1917), quer(f, 1), quer(f, -1), *tasche(-0.2, 0.90, -0.08, -1.9, 0x1c1918, (0.095, 0.075, 0.035), schild=MESSING), scheide(0x1c1918), *tornister(f, 0x6f7378, 0x4a3626), *guertel(f, 1.045, 0.045, WEISS), *huete, *gewehr(spaet=True)]
FM = dict(breit=1.05, kinn=1.12, nase=1.15, brau=1.2)
TYPEN = {
    # Name: (Volk, ab Zeitalter, bis Zeitalter, Rezept); Reihenfolge = Nummer der Gestalt im Spiel, Nummer 2 ist der Kutscher
    'settler': dict(mann1=('', 0, 2, mann1), frau1=('', 0, 2, frau1), mann2=('', 0, 4, mann2), mann3=('', 0, 2, mann3), frau2=('', 0, 2, frau2), arbeiter1=('', 3, 4, arbeiter1), arbeiterin1=('', 3, 4, arbeiterin1), arbeiter2=('', 3, 4, arbeiter2), sahran_m=('sahran', 0, 4, sahran_m), sahran_f=('sahran', 0, 4, sahran_f)),
    'musketeer': dict(
        linie1=('', 0, 2, lambda: musketier(dict(haar='zopf', iris=0x4a6070), dreispitz())), linie2=('', 0, 2, lambda: musketier(dict(haar='zopf', bart='schnauz', **FM), dreispitz())),
        nordmark=('nordmark', 0, 2, lambda: musketier(dict(haar='zopf', bart='schnauz', breit=1.03, kinn=1.05, iris=0x5a7080), dreispitz(0x231f1f, 0xd8d8d4), 0xa83428, knopf=0xd0d2d0)), sahran=('sahran', 0, 2, lambda: musketier(dict(haar='kurz', bart='voll', nase=1.15, brau=1.3), [*fes(), turban(0xe9e0ca, 0.012, 0.012)], 0xd9a53a, 0xb9a47c, 0x6a4a30)),
        fuesilier1=('', 3, 4, lambda: fuesilier(dict(haar='kurz', bart='backen', iris=0x4a6070), tschako())), fuesilier2=('', 3, 4, lambda: fuesilier(dict(haar='kurz', bart='schnauz', **FM), tschako())),
        nordmark_s=('nordmark', 3, 4, lambda: fuesilier(dict(haar='kurz', bart='schnauz', breit=1.03, kinn=1.05, iris=0x5a7080), spitzhelm(), 0xa83428, 0x5a5c60, reihen=(0.0,), epau=None)), sahran_s=('sahran', 3, 4, lambda: fuesilier(dict(haar='kurz', bart='voll', nase=1.15, brau=1.3), fes(0x9a2c22, 0.115, True), 0xc93a2a, 0xb9a47c, epau=0xd9a53a))),
}
SCHAU = {'settler': [('Idle_01', 0.1), ('Walk', 0.12), ('ChopWood', 0.35), ('LimbLog', 0.78), ('SawLog', 0.0), ('Mining', 0.3), ('MineWall', 0.77), ('Shovel', 0.35), ('Shovel', 0.7), ('Forge', 0.75), ('HeatIron', 0.2), ('QuenchIron', 0.5), ('Hammering', 0.4), ('Gather', 0.3), ('Digging', 0.3), ('Planting', 0.3), ('Harvest_Scythe', 0.28), ('Harvest_Scythe', 0.02), ('Watering', 0.5), ('LiftBasket', 0.55), ('CarrySheaf', 0.12), ('CarryBasket', 0.12), ('PullCart', 0.1), ('Victory', 0.3)], 'musketeer': [('Idle_01', 0.1), ('March', 0.12), ('Run', 0.1), ('Aim', 0.0), ('Reload', 0.4), ('BayonetAttack', 0.38), ('Death_02', 1.0), ('Victory', 0.3)]}

if 'buerger' in sys.argv: exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'einwohner.py'), encoding='utf8').read(), 'einwohner.py', 'exec'), globals())


def main():
    typ, posen, *wahl = lib.argumente(); alle_posen = '--posen' in wahl; wahl = [w for w in wahl if w != '--posen']; lib.leer(); P = json.load(open(posen, encoding='utf8'))[typ]; sk = P['skelett']; G = TYPEN[typ]; namen = wahl or list(G); arm = skelett(typ, sk); obs = {}
    for n in namen:
        volk, ab_, bis, bau = G[n]; t = bau() + (werkzeug() if typ == 'settler' else einkaufskorb() if typ == 'buerger' else []); obs[n] = figur(n, t, sk, arm, extra=dict(volk=volk, ab=ab_, bis=bis, nr=list(G).index(n)))
    for n, c in P['clips'].items(): aktion(arm, n, sk, c['bilder'], c['bps'], c['schleife'])
    alle = [o for q in obs.values() for o in q]; arm.data.pose_position = 'REST'; bpy.context.view_layer.update(); lib.studio(0x6b6f52); s = bpy.context.scene; s.cycles.samples = 20; B = lib.BILDER + '/characters/'
    for o in alle: o.hide_render = True
    sch = {n: schaubild(obs[n][0], {3: [(0.30, 0.19, 0.12), (0.12, 0.10, 0.09), (0.5, 0.3, 0.15), (0.45, 0.44, 0.42)][i % 4], 4: [(0.62, 0.44, 0.28), (0.45, 0.50, 0.42), (0.60, 0.32, 0.24)][i % 3]}) for i, n in enumerate(namen)}
    for q in sch.values(): q.hide_render = True
    arm.data.pose_position = 'POSE'; ziel = B if not wahl else os.path.join(os.path.dirname(posen), 'probe_'); bilder = []
    def bild(q, clip, k, ort, abst, yaw, neig, w, h, linse=70): q.hide_render = False; spiele(arm, clip, k); p = f'{ziel}{typ}_t{len(bilder)}.png'; bilder.append(lib.schau(ort, abst, yaw, neig, p, w, h, linse)); q.hide_render = True
    for n in namen: bild(sch[n], 'Idle_01', 0.1, (0, 0.93, 0), 5.2, -0.5, 0.12, 340, 560)
    if not wahl: lib.tafel(bilder, f'{ziel}{typ}.jpg', 5 if len(namen) > 8 else 4); bilder = []
    for n in namen: bild(sch[n], 'Idle_01', 0.1, (0, 1.62, 0), 1.5, -0.45, 0.05, 340, 340, 75)
    if not wahl: lib.tafel(bilder, f'{ziel}{typ}_koepfe.jpg', 5 if len(namen) > 8 else 4); bilder = []
    L = SCHAU[typ]; nur = os.environ.get('POSEN')
    if nur: L = [(c, float(k)) for c, k in (q.split(':') for q in nur.split(','))]
    if wahl and not alle_posen and not nur: L = L[:4]
    for i, (c, k) in enumerate(L): bild(sch[namen[i % len(namen)]], c, k, (0, 0.95, 0.1), 6.2, -0.75, 0.15, 440, 520)
    if wahl: print('PROBE ' + ' '.join(bilder)); return
    lib.tafel(bilder, f'{ziel}{typ}_posen.jpg', 5 if len(L) > 8 else 4)
    for q in sch.values(): me = q.data; bpy.data.objects.remove(q); bpy.data.meshes.remove(me)
    arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
    for o in alle: o.hide_render = False
    p = os.path.join(lib.MODELLE, 'figuren', typ + '.glb'); n = lib.ausgeben([arm, *alle], p)
    for nn, q in obs.items():
        for i, o in enumerate(q): o.location.x = 0; o.hide_set(i > 0 or nn != namen[0])
        for o in q: lib.bekleide(o)
    arm.data.pose_position = 'POSE'; spiele(arm, 'Idle_01'); lib.sichern(os.path.join(lib.QUELLEN, 'characters', typ + '.blend')); lib.melden('figur', typ, bytes=n, gestalten=len(obs), stufen=[[lib.dreiecke(o) for o in q] for q in obs.values()], aktionen=list(P['clips']))


main()
