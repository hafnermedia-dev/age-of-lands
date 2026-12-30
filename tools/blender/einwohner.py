# Einwohner der Stadt. Wird von generate_characters.py eingelesen und benutzt dessen Bausteine; so lässt eine Änderung hier Siedler und Truppen unberührt.
# ---------- Einwohner: fünf Schichten ohne Volksfarbe, damit sie niemand mit Siedlern verwechselt ----------
def gehrock(c, weste_c, art=0, schoss=0.56, r=0.018, knopf=MESSING, kragen=None, offen=0.05):
    """Langer Bürgerrock, vorn offen über Weste und Halsbinde"""
    f = oberteil(rumpf_f(False, r), aermel(0.063, 0.05, 0.042, 0.94, 0.8)); w = lambda x, y, z: loft(weit(RUMPF, r - 0.004), 2.35)(x, y, z); c = c if callable(c) else tint(c)
    rev = lambda x, y, z: np.maximum(np.maximum(np.maximum(f(x, y, z) - 0.008, np.abs(np.abs(x) - (0.040 + offen * 0.9 * sm(1.1, 1.38, y))) - (0.010 + 0.024 * sm(1.12, 1.36, y))), -z + 0.03), np.maximum(1.10 - y, y - 1.43))
    return f, [Teil(ab(f, lambda x, y, z: np.maximum(np.abs(x) - 0.018 - offen * sm(1.05, 1.38, y) - 0.03 * sm(1.05, 0.95, y), -z), 0.006), 'wolle', c, art, gew=1.6), Teil(lambda x, y, z: np.maximum(np.maximum(w(x, y, z), np.abs(x) - 0.095), np.maximum(-z + 0.03, np.maximum(0.93 - y, y - 1.44))), 'stoff', tint(weste_c), w='rumpf', cell=0.0105, ao=False), Teil(rev, 'wolle', tint(kragen or 0x201c1b), w='rumpf', gew=2.4, cell=0.0062, fein=2),
               Teil(schoesse(bis=schoss, w0=0.166 + r, d0=0.121 + r, offen=0.22), 'wolle', c, art, 'rock', gew=1.7, winkel=75), Teil(stulpe_f(0.050, 0.06, 0.955), 'wolle', c, art, gew=1.3, cell=0.0085), Teil(kragen_f(0.05, 0.075), 'wolle', tint(kragen or 0x201c1b), w='rumpf', gew=1.5, cell=0.006), knoepfe(w, [1.0, 1.06, 1.12, 1.18, 1.24], [0], knopf)]
def zylinder(c=0x1d1a1a, h=0.165, band=0x3a3330): return hut(lambda t, k: (mix(0.09, 0.138, k), 0.016 * k ** 3 * np.abs(np.sin(t)) ** 1.5 - 0.004 * k), krone(h, 0.090, 0.094, 0.0), c, band=band)
def einkaufskorb(): return [t for t in werkzeug() if t.w == 'korb']
def bauer_m():
    f, h = hemd(LEINEN); return [*kopf('kurz', 'voll', breit=1.02, nase=1.05, alt=1), *h, langhose(tt(0.9, 5), 'hose'), *schuhe(0x4a3423), *guertel(f, 0.99, 0.03, 0x8a6f48, None), *hut(schlapp(0.205, 0.014, 0.022), krone(0.085, 0.092, 0.074, 0.0), 0xc9a55c, 'stroh')]
def bauer_f():
    _, h = hemd(LEINEN, frau=True); f, w = weste(0x5f4a34, frau=True, r=0.021, bis=1.0, offen=0.03); return [*kopf('kurz', iris=0x4a3a22, **{**WEIB, 'alt': 1}), *h, w, *rock(tt(0.95, 5), 'hose', 0.14), *schuerze(0xb5a583, 0.38), *schuhe(0x4a3423), kopftuch(tt(1.05, 7), 'tuch')]
def arbeiter_m():
    f, h = hemd(tt(1.05, 2), art='tuch'); return [*kopf('kurz', 'schnauz', breit=1.04, kinn=1.08), *h, langhose(tt(0.85, 5), 'hose'), *schuhe(0x2c211b), traeger(f, 0x4a3323), *guertel(lambda x, y, z: f(x, y, z) - 0.006, 1.0, 0.035), halstuch(0x7c5a3a), *schieber(0x57493a)]
def arbeiter_f():
    f, h = hemd(tt(1.0, 3), kurz=False, art='tuch', frau=True, puff=0.004); return [*kopf('kurz', iris=0x3f5a6e, **WEIB), *h, *rock(0x5b5048, 0, 0.12, 0.28), *schuerze(0xd9cfb9, 0.32, 'stoff', True, f), *guertel(lambda x, y, z: f(x, y, z) - 0.012, 1.055, 0.03, 0xd9cfb9, None), *schuhe(0x2c211b), haubentuch(0xe4dcc8)]
def meister_m():
    _, h = hemd(WEISS); f, w = weste(tt(0.8, 3), 'tuch', offen=0.03); return [*kopf('kranz', 'backen', breit=1.05, kinn=1.1, nase=1.12, alt=1), *h, w, knoepfe(f, [1.0, 1.07, 1.14, 1.21], [0.03]), kniehose(tt(0.95, 4), 'hose'), strumpf(0xd8cfba), *schuhe(0x2c211b, MESSING), halstuch(0xe9e2d2), *hut(schlapp(0.165, 0.018, 0.012), krone(0.1, 0.092, 0.072, 0.015), 0x40342a, band=0x1f1814)]
def meister_f():
    _, h = hemd(WEISS, frau=True, puff=0.012, offen=0.04); f, w = weste(tt(0.75, 4), 'tuch', frau=True, r=0.021, bis=1.0, offen=0.03); return [*kopf('dutt', iris=0x4a6070, **{**WEIB, 'nase': 0.9}), *h, w, knoepfe(f, np.linspace(1.08, 1.26, 5), [0], MESSING, 0.006), *rock(tt(0.8, 4), 'tuch', 0.10, 0.30, 0xd8cdb2), *schuhe(0x2c211b), Teil(kragen_f(0.045, 0.080, 0.03), 'stoff', tint(0xeee6d4), w='rumpf', gew=1.6, cell=0.006), *guertel(lambda x, y, z: f(x, y, z) - 0.006, 1.02, 0.035, 0x6a4a30), *hut(schlapp(0.175, 0.012, 0.03), krone(0.07, 0.09, 0.08, 0.0), 0xd2b06a, 'stroh', band=0x6a2f34)]
def gelehrter_m():
    _, r = gehrock(0x2f333b, 0x8a8371, offen=0.045); return [*kopf('kurz', 'backen', breit=0.98, kinn=0.98, nase=1.08, alt=1, iris=0x4a6070), *r, langhose(0x5f5d58), *schuhe(0x1b1716), halstuch(0xf0ebdf), *zylinder(0x25211f, 0.125)]
def gelehrte_f():
    f, h = hemd(0xece5d6, kurz=False, frau=True, puff=0.010, hoch=True); g, w = weste(0x39424a, frau=True, r=0.023, bis=0.97, offen=0.02); return [*kopf('dutt', iris=0x3f5a6e, **{**WEIB, 'breit': 0.95}), *h, w, knoepfe(g, np.linspace(1.04, 1.28, 6), [0], 0xb9b2a0, 0.006), *rock(0x39424a, 0, 0.09, 0.27, 0x232a30), *schuhe(0x1b1716), *hut(lambda t, k: (mix(0.09, 0.150, k), 0.020 * k ** 2 * np.abs(np.sin(t))), krone(0.055, 0.092, 0.080, 0.0), 0x2c3338, band=0x8a7a5a)]
def reich_m():
    _, r = gehrock(0x5b2430, 0xcaa65a, schoss=0.50, offen=0.06, kragen=0x2a1418); return [*kopf('kurz', 'schnauz', breit=1.07, kinn=1.15, nase=1.1, backe=1.15), *r, langhose(0xcfc4ab), *schuhe(0x15110f), halstuch(0xf4f0e6), *zylinder(0x1b1818, 0.175, 0x5b2430)]
def reich_f():
    f, h = hemd(0x2f4d63, kurz=False, frau=True, puff=0.024, hoch=True); g, w = weste(0x2f4d63, frau=True, r=0.023, bis=0.96, offen=0.0); return [*kopf('dutt', iris=0x3f5a6e, **{**WEIB, 'lippe': 1.35}), *h, w, knoepfe(g, np.linspace(1.04, 1.36, 8), [0], 0xe0c070, 0.007), *rock(0x2f4d63, 0, 0.075, 0.34, 0xd9bd78), *schuhe(0x15110f), Teil(kragen_f(0.052, 0.078, 0.02), 'stoff', tint(0xeee6d4), w='rumpf', gew=1.6, cell=0.006), *guertel(lambda x, y, z: g(x, y, z) - 0.006, 1.02, 0.05, 0xd9bd78, None), *hut(schlapp(0.215, 0.030, 0.0), krone(0.075, 0.092, 0.080, 0.0), 0xe9e0cb, band=0x2f4d63)]
def sahran_einfach_m():
    f, h = hemd(tt(1.1, 2), kurz=False, art='tuch'); return [*kopf('kurz', 'voll', nase=1.15, brau=1.35), *h, kniehose(tt(0.95, 4), 'hose', bis=0.36, r0=0.12, r1=0.105, r2=0.085, falt=0.9), strumpf(0x8a6a4a), *schuhe(0x7a4a28), *guertel(f, 1.0, 0.05, 0x7a4a34, None), turban(0xd8ccb0)]
def sahran_einfach_f():
    _, h = hemd(LEINEN, kurz=False, frau=True); f, w = weste(0x6b4a3a, frau=True, r=0.021, bis=0.98, offen=0.05); return [*kopf('kurz', **{**WEIB, 'nase': 0.92, 'brau': 0.8}), *h, w, *rock(tt(0.95, 3), 'tuch', 0.14, 0.27), *schuhe(0x6a4228), kopftuch(tt(1.05, 6), 'hose')]
def sahran_reich_m():
    _, r = gehrock(0x2f5a55, 0xe3d6b4, schoss=0.30, offen=0.075, kragen=0xc9a24e, knopf=0xe0c070); return [*kopf('kurz', 'voll', breit=1.04, nase=1.15, brau=1.35, alt=1), *r, kniehose(0xe3d6b4, bis=0.40, r0=0.092, r1=0.074, r2=0.066, falt=0.7), stiefel(0x6a4228, 0.44), turban(0xf0e8d4)]
def sahran_reich_f():
    _, h = hemd(0xeadfc6, kurz=False, frau=True, puff=0.014); f, w = weste(0x7a2f3a, frau=True, r=0.022, bis=0.97, offen=0.05); return [*kopf('kurz', **{**WEIB, 'nase': 0.92, 'brau': 0.8, 'lippe': 1.35}), *h, w, knoepfe(f, np.linspace(1.02, 1.28, 8), [-0.058, 0.058], 0xe0c070, 0.007), *rock(0x7a2f3a, 0, 0.10, 0.31, 0xd9bd78), *schuhe(0x6a4228), kopftuch(0xe6c988)]

# „ab“ und „bis“ sind hier der Rang der Schicht (schichten.js), nicht das Zeitalter
TYPEN['buerger'] = dict(bauer_m=('', 0, 0, bauer_m), bauer_f=('', 0, 0, bauer_f), arbeiter_m=('', 1, 1, arbeiter_m), arbeiter_f=('', 1, 1, arbeiter_f), meister_m=('', 2, 2, meister_m), meister_f=('', 2, 2, meister_f), gelehrter_m=('', 3, 3, gelehrter_m), gelehrte_f=('', 3, 3, gelehrte_f), reich_m=('', 4, 4, reich_m), reich_f=('', 4, 4, reich_f),
                    sahran_einfach_m=('sahran', 0, 1, sahran_einfach_m), sahran_einfach_f=('sahran', 0, 1, sahran_einfach_f), sahran_reich_m=('sahran', 2, 4, sahran_reich_m), sahran_reich_f=('sahran', 2, 4, sahran_reich_f))
SCHAU['buerger'] = [('Idle_01', 0.1), ('Walk', 0.12), ('CarryBasket', 0.12), ('Idle_03', 0.4), ('Victory', 0.3), ('Walk', 0.6)]
