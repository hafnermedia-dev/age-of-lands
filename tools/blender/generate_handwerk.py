"""Hopfen, Vieh und Handwerk: Hopfenfarm, Viehhof, Metzgerei, Räucherei, Gerberei, Sattlerei, Hanffeld, Seilerei, Fassbinderei, Papiermühle, Druckerei.

Aufruf: blender -b --factory-startup -P tools/blender/generate_handwerk.py -- <gebäude> [--schau]
Baukasten und Ausgabe stammen aus generate_waffen.py, Fleisch, Häute, Seile und Bücher aus vorrat.py.
"""
import os
_dort = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_dort, 'generate_waffen.py'), encoding='utf8').read().rsplit("\nif __name__ == '__main__': main()", 1)[0], os.path.join(_dort, 'generate_waffen.py'), 'exec'))
import vorrat as V

def stange_quer(b, x0, x1, y, z, haken_n, fn, sd=0.4):
    """Waagrechte Stange, an der n Stücke hängen"""
    b.teil(0.6); b.stange(x0, y, z, x1, y, z, 0.022)
    for i in range(haken_n): b.teil(0.88, sd if i % 2 else 0); V.an(b, x0 + (x1 - x0) * (i + 0.5) / haken_n, y - 0.02, z, fn, 0, b.r(-0.25, 0.25))
def grube(b, x, z, r, c, h=0.28):
    b.teil(0.35); b.dreh([[r * 0.93, 0], [r, h], [r * 0.9, h], [r * 0.87, h * 0.8], [0.002, h * 0.8]], x, 0.05, z, 0x86684a, HOLZ, 18); b.dreh([[r * 0.89, h * 0.86], [0.002, h * 0.87]], x, 0.05, z, c, GLAS, 16)
    for q in (0.2, 0.7): b.dreh([[r * (0.935 + 0.07 * q), h * q], [r * (0.955 + 0.07 * q), h * (q + 0.05)], [r * (0.945 + 0.07 * q), h * (q + 0.11)]], x, 0.05, z, EISEN, METALL, 18)
def liegefass(b, x, z, y=0.17, ry=0.0, h=0.42, r=0.16):
    with b.bei(x, y, z, ry): b.dreh([[0.002, -h / 2], [r * 0.8, -h / 2], [r, 0], [r * 0.8, h / 2], [0.002, h / 2]], 0, 0, 0, b.ton(0x8a6238, 0.1), HOLZ, 14, rz=PI / 2); [b.dreh([[r * 0.9, -0.02], [r * 0.95, 0], [r * 0.9, 0.02]], u * h * 0.28, 0, 0, EISEN, METALL, 14, rz=PI / 2) for u in (-1, 1)] if b.fein else None

@bau('hopfarm', 4, (1, 3))
def hopfarm(b, s):
    b.hof(3.9, 0x7d6a45, M['schlicht'])
    # Darre: runder Turm mit Kegeldach und drehbarer weißer Haube, daneben die Scheune
    huette(b, 1.35, 1.25, 1.1, -0.65, -1.2, 0.6, True); b.tor(-0.45, 0.2, -0.56, 0, 0.7, 0.85, offen=True); b.fenster(0.04, 0.85, -1.2, PI / 2, 0.26, 0.3)
    b.teil(0.25); b.dreh([[0.6, 0], [0.6, 0.12], [0.56, 0.14], [0.55, 1.5]], -1.42, 0.03, -1.3, 0xb06a4c if s < 3 else 0xa8593f, ZIEGEL, 22); b.dreh([[0.6, 1.5], [0.62, 1.56], [0.56, 1.58]], -1.42, 0.03, -1.3, b.s['zier'], QUADER, 22)
    b.teil(0.7, 0.4, 1); b.dreh([[0.68, 1.5], [0.66, 1.56], [0.17, 2.55], [0.15, 2.55]], -1.42, 0.03, -1.3, b.s['dach'] if 'dach' in b.s else 0x8c4a36, TON, 22); b.teil(0.8); b.dreh([[0.17, 0], [0.18, 0.3], [0.09, 0.5], [0.002, 0.54]], -1.42, 2.52, -1.3, 0xefe9da, BRETT, 14); b.kasten(0.03, 0.03, 0.5, -1.42, 2.86, -1.0, 0xefe9da, HOLZ, 0.004)
    b.kasten(0.2, 0.3, 0.05, -1.42, 0.95, -0.735, 0x2a211a, 0, 0.01)
    H = 2.15
    for r in range(3):  # Hopfengarten: hohe Stangen, oben verspannt, an jeder rankt eine Pflanze
        z = 0.25 + r * 0.66; b.teil(0.3); b.kasten(3.5, 0.08, 0.3, 0, 0.06, z, 0x66502f, M['schlicht'], 0.03)
        for i in range(7):
            x = -1.62 + i * 0.54; b.teil(0.42, 0.35 if i % 3 == 1 else 0); b.stange(x, 0, z, x, H, z, 0.026, 0x8a6b4b); b.teil(0.82, 0.3 if i % 2 else 0); w = b.r(0, 6); n = 14 if b.fein else 5
            b.rohr([[x + math.sin(w + q * 11) * 0.05, 0.05 + q * (H - 0.1), z + math.cos(w + q * 11) * 0.05, 0.012] for q in np.linspace(0, 1, 10 if b.fein else 4)], 0x5f7a33, 0, 4)
            for k in range(n):
                q = (k + 0.6) / n; a = w + k * 2.4; d = 0.07 + 0.05 * q; knolle(b, b.r(0.1, 0.135) * (1 if b.fein else 1.5) * (0.75 + 0.45 * q), x + math.cos(a) * d, 0.2 + q * (H - 0.25), z + math.sin(a) * d, b.ton(0x5f7f2f, 0.2), 0.95, 0)
            for k in range(6 if b.fein else 0): a = w + k * 2.0; V.dolde(b, x + math.cos(a) * 0.19, 1.05 + k * 0.17, z + math.sin(a) * 0.19, 0.045)
        b.teil(0.5); b.stange(-1.7, H - 0.02, z, 1.7, H - 0.02, z, 0.008, 0x8d9094, METALL)
    for x in (-1.62, 0, 1.62): b.stange(x, H - 0.02, 0.2, x, H - 0.02, 1.62, 0.008, 0x8d9094, METALL)
    for i, (x, z) in enumerate(((0.45, -0.75), (0.82, -0.95), (0.6, -1.25))): b.teil(0.85, 0.3 if i == 1 else 0); V.an(b, x, 0.05, z, lambda q: V.hopfensack(q, 0.52, 0.17))
    b.teil(0.8); korb(b, 1.3, -0.45, 0x9db557); korb(b, 1.65, -0.35, 0x9db557); b.kiste(1.45, -1.35, 0.38)
    if s >= 3: b.schlot(0.2, -1.75, 2.2, 0.12)

@bau('cattle', 4, (1, 3))
def cattle(b, s):
    b.hof(3.9, 0x7b7440, M['schlicht'])
    huette(b, 3.0, 1.2, 1.15, -0.3, -1.2, 0.75, True); zf = -0.6
    for x in (-1.15, -0.3, 0.55): b.tor(x, 0.2, zf, 0, 0.66, 0.85, offen=True)
    b.fenster(1.21, 0.85, -1.2, PI / 2, 0.28, 0.28);
    b.zaun([(-1.85, -0.35), (-1.85, 1.85), (1.85, 1.85), (1.85, -1.85), (1.35, -1.85)]); b.zaun([(0.5, 1.85), (0.5, 0.75)])
    for x, z, a, c, f in ((-1.15, 0.45, 0.5, 0x8a4a2c, 0x6d3820), (-0.25, 1.05, 2.3, 0x9a5a34, 0x7a4024), (1.2, 1.1, -0.7, 0x3a2a22, 0x2a1e18), (1.35, -0.35, 2.8, 0x8a4a2c, 0x6d3820)):
        with b.bei(x, 0.05, z, a): b.teil(0.9, 0.35); V.rind(b, c, f)
    b.teil(0.75); b.kasten(1.25, 0.06, 0.34, -1.0, 0.16, 1.5, 0x7b5636, HOLZ, 0.01); [b.kasten(1.25, 0.2, 0.04, -1.0, 0.24, 1.5 + t * 0.17, 0x8a6b4b, BRETT, 0.008) for t in (-1, 1)]; b.haufen(-1.25, 1.5, 0.15, 0.14, 0xc9a552, STROH); b.haufen(-0.8, 1.5, 0.15, 0.13, 0xc9a552, STROH)
    b.teil(0.8, 0.3); b.dreh([[0.34, 0], [0.37, 0.18], [0.28, 0.42], [0.06, 0.6]], 1.5, 0.05, -1.1, 0xc9a552, STROH, 13, unrund=0.1); b.stange(1.5, 0.05, -1.1, 1.5, 0.85, -1.1, 0.02); grube(b, 0.9, 0.25, 0.24, 0x4a6a72, 0.24)
    b.saecke(-1.65, -0.15, 2)
    for i in range(20 if b.fein else 0): x, z = b.r(-1.7, 1.75), b.r(-0.2, 1.75); b.teil(0.5); b.netz([(x - 0.05, 0.05, z), (x + 0.05, 0.05, z), (x + b.r(-0.04, 0.04), 0.2, z)], [(0, 1, 2), (2, 1, 0)], b.ton(0x5f7a30, 0.2), 0)
    if s >= 3: b.kessel(0.28, 1.3, -1.6, 0.25 - 2.0)

@bau('butcher', 3, (1, 3))
def butcher(b, s):
    b.hof(2.9, 0x9a8a76, BRUCH if s < 3 else QUADER); huette(b, 1.6, 1.5, 1.3, -0.5, -0.55, 0.7); b.tuer(-0.95, 0.2, 0.2); b.fenster(-0.25, 0.82, 0.2, 0, 0.62, 0.5); b.fenster(-0.5, 1.72, 0.2, 0, 0.26, 0.28); b.fenster(-1.31, 0.9, -0.6, -PI / 2); b.schornstein(-0.95, 1.8, -0.9, 0.55)
    # gestreiftes Vordach über dem Laden
    for i in range(7): x = -0.86 + i * 0.2 + 0.0; b.teil(0.8, 0.45); b.flaeche((x, 1.18, 0.72), (x + 0.2, 1.18, 0.72), (x + 0.2, 1.48, 0.2), (x, 1.48, 0.2), 0xb5382f if i % 2 == 0 else 0xf0e6d0, SACK, 1, 3, 0.01); b.flaeche((x + 0.2, 1.17, 0.72), (x, 1.17, 0.72), (x, 1.47, 0.2), (x + 0.2, 1.47, 0.2), 0x8a3a30 if i % 2 == 0 else 0xc9bfa8, SACK, 1, 3, 0.01)
    [b.stange(x, 0.05, 0.7, x, 1.18, 0.7, 0.022) for x in (-0.84, 0.52)]
    # offene Halle mit Rinderhälften
    dachstand(b, 0.88, -0.62, 1.05, 1.5, 1.45); stange_quer(b, 0.45, 1.3, 1.32, -0.95, 3, lambda q: V.haelfte(q, 0.8)); stange_quer(b, 0.45, 1.3, 1.32, -0.45, 3, lambda q: V.haelfte(q, 0.72))
    # Hackstock mit Beil, Ladentisch mit Ware
    b.teil(0.75); b.dreh([[0.2, 0], [0.18, 0.4], [0.002, 0.4]], 0.85, 0.05, 0.5, 0x9a7550, M['borke_eiche'], 14); b.dreh([[0.183, 0.4], [0.17, 0.415], [0.002, 0.415]], 0.85, 0.05, 0.5, 0xc79a6a, HOLZ, 14); b.teil(0.9); b.kasten(0.16, 0.012, 0.1, 0.84, 0.53, 0.5, 0xb9bec2, METALL, 0, 0, 0.5, 0.9); b.stange(0.88, 0.58, 0.5, 1.02, 0.72, 0.44, 0.014)
    tisch(b, -0.15, 1.0, 1.15, 0.36); b.teil(0.9, 0.3); [V.an(b, -0.55 + i * 0.27, 0.62, 1.0, lambda q: V.schinken(q, 0.24, 0xa8443a), PI / 2) for i in range(3)]; V.an(b, 0.3, 0.525, 1.0, lambda q: [q.kugel(0.05, (k % 3 - 1) * 0.07, 0.03, (k // 3 - 0.5) * 0.09, V.FLEISCH, SACK, 0.6) for k in range(6)])
    V.an(b, -0.85, 1.12, 0.62, V.wuerste); V.an(b, 0.2, 1.12, 0.62, V.wuerste)
    # Zunftzeichen: goldener Ochsenkopf
    b.teil(0.85, 0.5); b.stange(-1.28, 1.6, 0.22, -1.28, 1.6, 0.7, 0.016, EISEN, METALL); b.kasten(0.03, 0.3, 0.28, -1.28, 1.4, 0.55, 0x6a2a22, HOLZ, 0.012); b.dreh([[0.002, -0.09], [0.035, -0.07], [0.055, 0.02], [0.05, 0.07], [0.002, 0.08]], -1.3, 1.39, 0.55, 0xd8b04a, METALL, 8); [b.rohr([[-1.3, 1.45, 0.55 + t * 0.04, 0.012], [-1.3, 1.47, 0.55 + t * 0.1, 0.01], [-1.3, 1.53, 0.55 + t * 0.11, 0.004]], 0xd8b04a, METALL, 5) for t in (-1, 1)]
    b.fass(-1.15, 0.95, 0.4, 0.15); b.fass(1.2, 1.05, 0.36, 0.14)
    if s >= 3: b.schlot(-1.2, -1.25, 2.6, 0.13)

@bau('smokehouse', 3, (1, 3))
def smokehouse(b, s):
    b.hof(2.9, 0x857a68, BRUCH)
    # hoher gemauerter Rauchturm mit offener Tür, darin hängen die Schinken
    b.sockel(1.35, 1.35, 0.22, -0.55, -0.6); b.koerper(1.35, 2.0, 1.35, -0.55, 0.22, -0.6, 0.12, giebel=0.55, wand=0xa8644a, wm=ZIEGEL); b.sattel(1.35, 1.35, 0.55, -0.55, 2.22, -0.6)
    b.teil(0.75, 0.4, 2); b.kasten(0.5, 0.28, 0.75, -0.55, 2.82, -0.6, 0x7b5636, BRETT, 0.01); [b.kasten(0.52, 0.03, 0.04, -0.55, 2.74 + j * 0.07, -0.6 + t * 0.385, 0x5a3f28, HOLZ, 0, 0.5 * t) for j in range(3) for t in (-1, 1)]; b.sattel(0.5, 0.75, 0.2, -0.55, 2.96, -0.6, ueber=0.1); b.rauch += [[-0.55, 2.95, -0.2], [-0.55, 2.95, -1.0]]
    b.teil(0.5); b.kasten(0.74, 1.15, 0.05, -0.55, 0.82, 0.06, 0x120c09, 0, 0); [b.kasten(0.08, 1.2, 0.1, -0.55 + t * 0.4, 0.82, 0.07, b.s['zier'], QUADER, 0.01) for t in (-1, 1)]; b.kasten(0.92, 0.1, 0.12, -0.55, 1.45, 0.07, b.s['zier'], QUADER, 0.01)
    b.teil(0.75, 0.5); b.kasten(0.42, 1.1, 0.045, 0.02, 0.8, 0.26, 0x5a3b26, BRETT, 0.01, 0, -0.95)
    for y in (1.36, 0.92): stange_quer(b, -0.9, -0.2, y, 0.11, 4, lambda q: V.schinken(q, 0.27), 0.3)
    b.teil(0.8); [b.kugel(0.045, -0.55 + b.r(-0.25, 0.25), 0.28, 0.1, 0xf08a34 if i % 2 else 0xc9481c, 0, 0.7) for i in range(6 if b.fein else 2)]; [b.kasten(0.18, 0.08, 0.05, -0.55, y, -1.29, 0x1a120d, 0, 0) for y in (1.0, 1.7)]; [b.kasten(0.05, 0.3, 0.16, -1.235, y, -0.6, 0x1a120d, 0, 0) for y in (1.0, 1.75)]
    # Anbau und Trockengestell
    dachstand(b, 0.85, -0.7, 1.05, 1.15, 1.25); b.teil(0.4); b.staemme(0.85, -0.85, 0, 0.95, 4, 0.075)
    b.teil(0.55); [b.stange(0.05 + x, 0, 0.9 + z, 0.05 + x, 1.15, 0.9, 0.028) for x in (0.0, 1.1) for z in (-0.18, 0.18)]; stange_quer(b, 0.0, 1.2, 1.1, 0.9, 6, lambda q: V.schinken(q, 0.3) if b.R.random() < 0.6 else V.wuerste(q, 2, V.RAUCH), 0.4)
    b.haufen(-1.05, 0.95, 0.26, 0.17, 0xc79a62, M['schlicht']); b.fass(-0.6, 1.1, 0.36, 0.14); b.teil(0.75); b.dreh([[0.16, 0], [0.15, 0.3], [0.002, 0.3]], 1.25, 0.05, 0.2, 0x86684a, M['borke_eiche'], 12); b.stange(1.22, 0.35, 0.2, 1.05, 0.8, 0.3, 0.018); b.kasten(0.05, 0.1, 0.17, 1.22, 0.4, 0.2, 0x9aa0a5, METALL, 0.006)
    if s >= 3: b.schlot(1.2, -1.3, 2.7, 0.14)

@bau('tannery', 3, (1, 3))
def tannery(b, s):
    b.hof(2.9, 0x84745c, BRUCH); huette(b, 1.9, 1.15, 0.95, -0.4, -0.8, 0.1, True, giebel=False); b.tuer(-1.0, 0.2, -0.22); b.fenster(-0.35, 0.72, -0.22, 0, 0.32, 0.32, True); b.fenster(-1.36, 0.75, -0.8, -PI / 2)
    # luftiger Trockenboden: Pfosten, darin hängen Häute, darüber das Dach
    b.teil(0.55); b.kasten(2.05, 0.09, 1.3, -0.4, 1.19, -0.8, 0x7b5636, BRETT, 0.012); [b.kasten(0.09, 0.8, 0.09, -0.4 + x * 0.94, 1.62, -0.8 + z * 0.56, BALKEN, HOLZ, 0.01) for x in (-1, -0.33, 0.33, 1) for z in (-1, 1)]; [b.kasten(2.0, 0.08, 0.08, -0.4, 2.02, -0.8 + z * 0.56, BALKEN, HOLZ, 0.01) for z in (-1, 1)]; b.sattel(2.0, 1.25, 0.55, -0.4, 2.04, -0.8, True)
    for z in (-0.24, -0.7): stange_quer(b, -1.25, 0.45, 1.96, z, 5, lambda q: V.haut(q, (V.HAUT, 0xa8744a, 0xc9a57c)[int(q.r(0, 3))], 0.62), 0.4)
    grube(b, 0.95, -0.95, 0.38, 0x5a3218); grube(b, 0.95, -0.12, 0.36, 0x7a4a22); grube(b, 0.1, 0.4, 0.34, 0x4a2c18); b.teil(0.85); b.stange(0.75, 0.2, -0.25, 1.15, 1.0, 0.05, 0.018); V.an(b, 0.95, 0.36, -0.95, lambda q: q.kasten(0.32, 0.02, 0.2, 0, 0, 0, V.HAUT, SACK, 0.006), 0, 0.5, 0.15)
    # Spannrahmen
    for x, z, a, c in ((-0.95, 0.75, 0.15, 0xc9a57c), (-0.15, 1.15, -0.1, V.HAUT)):
        with b.bei(x, 0.05, z, a):
            b.teil(0.7); [b.stange(t * 0.36, 0, 0.05, t * 0.36, 0.98, -0.05, 0.024) for t in (-1, 1)]; [b.stange(-0.42, y, 0.0, 0.42, y, 0.0, 0.02) for y in (0.1, 0.92)]; [b.stange(t * 0.3, 0.75, -0.04, t * 0.3, 0, -0.35, 0.018) for t in (-1, 1)]; b.teil(0.88, 0.4); V.an(b, 0, 0.88, 0.0, lambda q: V.haut(q, c, 0.95), 0.05)
    b.haufen(1.15, 0.7, 0.3, 0.24, 0x7a4a2a, M['schlicht']); b.teil(0.85); [V.an(b, 0.7 + i * 0.19, 0.05, 1.2, lambda q: V.rolle(q, 0.5, 0.085)) for i in range(3)]; V.an(b, 0.795, 0.2, 1.2, lambda q: V.rolle(q, 0.5, 0.085)); V.an(b, 0.985, 0.2, 1.2, lambda q: V.rolle(q, 0.5, 0.085))
    if s >= 3: b.schlot(-1.25, -1.3, 2.6, 0.13)

@bau('saddler', 3, (1, 3))
def saddler(b, s):
    b.hof(2.9, 0x8f7f68, BRUCH); huette(b, 1.7, 1.4, 1.25, -0.45, -0.65, 0.68, True); b.tuer(-0.95, 0.2, 0.06); b.fenster(-0.1, 0.85, 0.06, 0, 0.6, 0.45); b.fenster(-1.31, 0.88, -0.65, -PI / 2); b.schornstein(0.1, 1.75, -0.95, 0.5)
    b.vordach(1.7, 0.6, -0.45, 1.42, 0.06, h=0)
    # Sattelböcke in zwei Reihen
    for i, (x, z, a) in enumerate(((-0.95, 0.65, 0.12), (-0.35, 0.75, -0.08), (-0.9, 1.15, 0.0), (-0.3, 1.2, 0.1))):
        with b.bei(x, 0.05, z, a): b.teil(0.7); b.kasten(0.09, 0.07, 0.42, 0, 0.44, 0, BALKEN, HOLZ, 0.01); [b.stange(t * 0.16, 0, u * 0.18, 0, 0.42, u * 0.14, 0.02) for t in (-1, 1) for u in (-1, 1)]; b.teil(0.88, 0.35 if i % 2 else 0); W.sattelzeug(b, 0.47)
    # Unterstand mit Pferd, dem ein Sattel angepasst wird
    dachstand(b, 0.92, -0.7, 0.95, 1.4, 1.4)
    with b.bei(0.95, 0.05, 0.35, 2.75): b.teil(0.9, 0.3); W.pferd(b, 0x8a5a34, 0x2a1c14, True)
    tisch(b, 0.92, -0.85, 0.75, 0.4); b.teil(0.88); V.an(b, 0.78, 0.545, -0.85, lambda q: V.rolle(q, 0.34, 0.06), 0, 0.6); b.kasten(0.3, 0.015, 0.24, 1.08, 0.55, -0.85, V.LEDER, SACK, 0.004, 0, 0.3)
    for i in range(4): b.teil(0.85, 0.35 if i == 2 else 0); x = 0.6 + i * 0.21; b.rohr([[x, 1.32, -1.3, 0.014], [x - 0.05, 0.95, -1.29, 0.014], [x, 0.78, -1.28, 0.014], [x + 0.05, 0.95, -1.29, 0.014], [x, 1.32, -1.3, 0.014]], b.ton(V.LEDER, 0.15), SACK, 5)  # Zaumzeug
    # Kummet als Zunftzeichen
    b.teil(0.85, 0.5); b.stange(0.48, 1.72, 0.05, 0.48, 1.72, 0.6, 0.016, EISEN, METALL); b.rohr([[0.48, 1.42 + math.cos(a) * 0.17, 0.42 + math.sin(a) * 0.12, 0.034] for a in np.linspace(0, 2 * PI, 13)], V.LEDER, SACK, 7, False); b.rohr([[0.48, 1.6, 0.42, 0.012], [0.48, 1.72, 0.42, 0.012]], 0xd8b04a, METALL, 5)
    b.kiste(1.2, 1.15, 0.34); V.an(b, 1.2, 0.39, 1.15, lambda q: V.rolle(q, 0.32, 0.07))
    if s >= 3: b.schlot(-1.25, -1.3, 2.5, 0.12)

@bau('hempfarm', 4, (1, 3))
def hempfarm(b, s):
    b.hof(3.9, 0x7a6a42, M['schlicht'])
    for r in range(8):  # dichtes Feld aus hohen Stängeln
        z = -1.66 + r * 0.3
        for i in range(10):
            x = -1.72 + i * 0.255 + (r % 2) * 0.12; h = b.r(0.95, 1.3); b.teil(0.55 + b.r(0, 0.2), 0.3 if (i + r) % 3 == 0 else 0); b.rohr([[x, 0.03, z, 0.014 if b.fein else 0.03], [x + b.r(-0.04, 0.04), h, z + b.r(-0.04, 0.04), 0.007]], b.ton(0x7d8c46, 0.12), 0, 4)
            for k in range(7 if b.fein else 3):
                q = 0.22 + 0.76 * (k + 0.5) / (7 if b.fein else 3); a = k * 2.4 + i; w = (0.31 - 0.13 * q) * (1 if b.fein else 1.7); y = h * q; e, f = math.cos(a), math.sin(a)
                for t in (-0.55, 0, 0.55) if b.fein else (0,): g, m = math.cos(a + t), math.sin(a + t); b.netz([(x, y, z), (x + g * w * 0.5 - m * 0.034, y + 0.035, z + m * w * 0.5 + g * 0.034), (x + g * w, y - 0.02, z + m * w), (x + g * w * 0.5 + m * 0.034, y + 0.025, z + m * w * 0.5 - g * 0.034)], [(0, 1, 2, 3), (3, 2, 1, 0)], b.ton(0x55782c, 0.2), 0)
            b.teil(0.75, 0.3); knolle(b, 0.075 if b.fein else 0.11, x, h, z, b.ton(0x7f9a44, 0.15), 1.6, 0)
    # Garben lehnen zum Trocknen gegeneinander
    for cx, cz in ((-1.25, 0.95), (-0.45, 1.3), (-1.2, 1.6)):
        for k in range(5): a = k / 5 * 2 * PI; b.teil(0.85, 0.35 if k % 2 else 0); V.an(b, cx + math.cos(a) * 0.17, 0.04, cz + math.sin(a) * 0.17, lambda q: V.garbe(q, 0.78, 0.065), -math.sin(a) * 0.2, 0, math.cos(a) * 0.2)
    # Röstteich: dort weicht der Bast vom Holz
    b.teil(0.2); b.dreh([[0.7, 0], [0.64, 0.07], [0.56, 0.02]], 1.1, 0.03, 1.15, 0x8f7a52, M['schlicht'], 20, unrund=0.12); b.dreh([[0.6, 0.0], [0.002, 0.012]], 1.1, 0.06, 1.15, 0x4d6a58, GLAS, 18, unrund=0.12); b.teil(0.8); [b.rohr([[0.8 + i * 0.12, 0.08, 0.85, 0.045], [0.86 + i * 0.12, 0.08, 1.45, 0.05]], b.ton(V.HANF, 0.12), 0, 6) for i in range(4)]
    huette(b, 0.95, 1.25, 0.95, 1.35, -1.15, 0.5); b.tor(1.35, 0.2, -0.52, 0, 0.55, 0.75, offen=True); b.fenster(0.87, 0.75, -1.2, -PI / 2, 0.22, 0.26)
    b.teil(0.75); b.kasten(0.62, 0.07, 0.12, 1.45, 0.42, -0.05, 0x7b5636, HOLZ, 0.01); [b.kasten(0.05, 0.4, 0.14, 1.45 + t * 0.24, 0.22, -0.05, 0x7b5636, HOLZ, 0.008) for t in (-1, 1)]; b.kasten(0.6, 0.05, 0.05, 1.5, 0.52, -0.05, BALKEN, HOLZ, 0.008, 0, 0, 0.28)  # Hanfbreche
    if s >= 3: b.zaun([(-1.85, 1.88), (1.85, 1.88)])

@bau('ropery', 4, (1, 3))
def ropery(b, s):
    b.hof(3.9, 0x8d8068, BRUCH if s < 3 else QUADER)
    # Seilerbahn: langes offenes Dach über der ganzen Breite
    n = 5; L = 3.6; z0, z1 = -0.35, 0.65
    for i in range(n):
        for z in (z0, z1): b.teil(0.35); b.kasten(0.1, 1.35, 0.1, -L / 2 + 0.06 + i * (L - 0.12) / (n - 1), 0.7, z, b.s['zier'], HOLZ if s < 3 else QUADER, 0.012)
    b.teil(0.45); [b.kasten(L, 0.09, 0.09, 0, 1.4, z, BALKEN, HOLZ, 0.01) for z in (z0, z1)]; [b.kasten(0.07, 0.07, 1.0, -L / 2 + 0.06 + i * (L - 0.12) / (n - 1), 1.4, 0.15, BALKEN, HOLZ, 0.008) for i in range(n)]; b.sattel(L, 1.0, 0.42, 0, 1.44, 0.15, True)
    for k, (z, r) in enumerate(((-0.08, 0.02), (0.15, 0.03), (0.38, 0.02))):  # gespannte Seile
        b.teil(0.85, 0.35 if k == 1 else 0); b.rohr([[-1.3 + 2.7 * q, 0.72 - 0.07 * math.sin(PI * q), z, r] for q in np.linspace(0, 1, 9 if b.fein else 3)], b.ton(V.SEIL, 0.08), SACK, 6)
        for x in (-0.45, 0.5): b.teil(0.6); b.kasten(0.05, 0.6, 0.05, x, 0.35, z, 0x7b5636, HOLZ, 0.006)
    for x in (-0.45, 0.5): b.kasten(0.06, 0.05, 0.7, x, 0.645, 0.15, 0x7b5636, HOLZ, 0.008)
    b.teil(0.6); [b.kasten(0.09, 1.0, 0.09, -1.45, 0.5, 0.15 + t * 0.2, BALKEN, HOLZ, 0.01) for t in (-1, 1)]; b.kasten(0.12, 0.16, 0.62, -1.4, 0.75, 0.15, 0x7b5636, HOLZ, 0.012)  # Seilgeschirr
    b.teil(0.7); b.kasten(0.6, 0.08, 0.5, 1.5, 0.18, 0.15, 0x7b5636, BRETT, 0.01); [b.dreh([[0.1, -0.03], [0.1, 0.03]], 1.5 + u * 0.22, 0.12, 0.15 + t * 0.24, BALKEN, HOLZ, 10, rx=PI / 2) for u in (-1, 1) for t in (-1, 1)]; b.kasten(0.08, 0.7, 0.4, 1.42, 0.5, 0.15, 0x7b5636, HOLZ, 0.01); b.kasten(0.26, 0.2, 0.3, 1.62, 0.32, 0.15, 0x9a9184, QUADER, 0.03)
    # Werkhaus dahinter
    huette(b, 1.9, 1.0, 1.05, -0.8, -1.25, 0.5, True); b.tuer(-1.2, 0.2, -0.74); b.fenster(-0.5, 0.8, -0.74, 0, 0.34, 0.34, True); b.fenster(0.16, 0.8, -1.25, PI / 2)
    for i, (x, z, r, l) in enumerate(((0.65, -0.95, 0.22, 5), (1.15, -0.85, 0.2, 4), (0.95, -1.4, 0.24, 6), (1.5, -1.35, 0.2, 5), (1.6, 1.3, 0.22, 5), (1.05, 1.4, 0.2, 3))): b.teil(0.85, 0.35 if i % 2 else 0); V.an(b, x, 0.05, z, lambda q: V.seilrolle(q, r, l))
    for i in range(4): b.teil(0.85, 0.3 if i % 2 else 0); V.an(b, -1.6 + i * 0.24, 0.05, 1.35, lambda q: V.garbe(q, 0.72, 0.085))
    tisch(b, -0.2, 1.4, 0.8, 0.4); b.teil(0.88); b.haufen(-0.35, 1.4, 0.02, 0.01, V.HANF, 0); V.an(b, -0.35, 0.545, 1.4, lambda q: V.seilrolle(q, 0.13, 3, d=0.02)); [b.stange(0.0 + k * 0.035, 0.55, 1.3 + k % 3 * 0.08, 0.0 + k * 0.035, 0.7, 1.3 + k % 3 * 0.08, 0.004, EISEN, METALL) for k in range(7)]  # Hechel
    if s >= 3: b.schlot(0.3, -1.7, 2.7, 0.15)
    def rad(q): q.rad(0.36, 0, 0, 0, PI / 2, sp=8, dick=0.05); q.rohr([[0, 0, 0, 0.02], [-0.12, 0, 0, 0.02], [-0.12, 0.17, 0, 0.018], [-0.24, 0.17, 0, 0.018]], EISEN, METALL, 6)
    return [('dreh', 'x', (-1.56, 0.62, 0.15), 3.2, rad)]

@bau('cooper', 3, (1, 3))
def cooper(b, s):
    b.hof(2.9, 0x8a7a60, BRUCH); huette(b, 1.55, 1.5, 1.2, -0.55, -0.55, 0.66); b.tor(-0.55, 0.2, 0.21, 0, 0.8, 0.95, offen=True); b.fenster(-0.55, 1.65, 0.21, 0, 0.26, 0.28); b.fenster(-1.34, 0.85, -0.55, -PI / 2)
    dachstand(b, 0.85, -0.7, 1.05, 1.25, 1.25)
    for j, k in enumerate((3, 2, 1)):  # Fasspyramide
        for i in range(k): b.teil(0.8, 0.35 if j else 0); liegefass(b, 0.88, -1.12 + (i - (k - 1) / 2) * 0.36 + 0.42, 0.22 + j * 0.3, 0, 0.6, 0.18)
    # Fass über dem Feuer: Dauben noch gespreizt
    b.teil(0.75); [b.kugel(0.05, 0.05 + math.cos(i * 1.3) * 0.07, 0.08, 0.95 + math.sin(i * 1.3) * 0.07, 0xf08a34 if i % 2 else 0xc9481c, 0, 0.6) for i in range(6 if b.fein else 2)]; m = 16 if b.fein else 7
    for i in range(m):
        a = i / m * 2 * PI; b.teil(0.85, 0.4 if i % 4 == 0 else 0); V.an(b, 0.05, 0.07, 0.95, lambda q: q.rohr([[0, 0.02, 0.26, 0.034], [0, 0.28, 0.235, 0.036], [0, 0.55, 0.17, 0.03]], q.ton(0x9a7044, 0.12), HOLZ, 4), 0, a)
    b.dreh([[0.19, 0.5], [0.215, 0.53], [0.2, 0.56]], 0.05, 0.07, 0.95, EISEN, METALL, 16); b.dreh([[0.255, 0.27], [0.275, 0.3], [0.26, 0.33]], 0.05, 0.07, 0.95, EISEN, METALL, 16); b.rauch.append([0.05, 0.7, 0.95])
    # fertige Fässer, Reifen, Dauben, Schnitzbank
    for x, z, h in ((-1.2, 0.6, 0.5), (-0.82, 0.78, 0.44), (-1.2, 1.05, 0.5), (1.2, 0.35, 0.5)): b.fass(x, z, h, 0.17)
    b.fass(-1.2, 0.6, 0.42, 0.15, 0.55)
    for i in range(5): b.teil(0.85, 0.4 if i % 2 else 0); V.an(b, 1.4 - 0.03 * i, 0.3, -0.05 - 0.02 * i, lambda q: ring(q, 0, 0, 0, 0.23 - i * 0.012, 0.011, EISEN), 0, PI / 2 + 0.1 * i, 0)
    b.bretter(0.85, 1.2, 0.05, 5, 0.7, 0xb58a56); b.teil(0.75); b.kasten(0.75, 0.06, 0.2, -0.45, 0.34, 1.25, 0x9b7448, HOLZ, 0.01); [b.stange(-0.45 + t * 0.3, 0.05, 1.25 + u * 0.1, -0.45 + t * 0.27, 0.34, 1.25, 0.02) for t in (-1, 1) for u in (-1, 1)]; b.kasten(0.3, 0.05, 0.12, -0.3, 0.42, 1.25, 0xb58a56, HOLZ, 0.008, 0, 0, 0.25)
    b.haufen(-0.05, 1.32, 0.14, 0.06, 0xe0bd84, M['schlicht'])
    if s >= 3: b.schlot(-1.25, -1.25, 2.6, 0.13)

@bau('papermill', 4, (1, 3))
def papermill(b, s):
    b.hof(3.9, 0x84806f, BRUCH if s < 3 else QUADER)
    # Mühlgraben an der rechten Seite
    b.teil(0.1); [b.kasten(0.14, 0.3, 3.8, x, 0.12, 0, b.s['sc'], BRUCH if s < 3 else QUADER, 0.02) for x in (0.95, 1.82)]; b.kasten(0.74, 0.04, 3.76, 1.385, 0.12, 0, 0x3f6672, GLAS, 0)
    huette(b, 2.1, 1.7, 1.3, -0.65, -0.85, 0.1, True, giebel=False); b.tuer(-1.25, 0.2, 0.01); [b.fenster(x, 0.88, 0.01, 0, 0.34, 0.42) for x in (-0.6, 0.0)]; b.fenster(-1.71, 0.9, -0.85, -PI / 2)
    # Trockenboden mit verstellbaren Läden, dahinter hängen die Bogen
    b.teil(0.55, 0, 2); b.kasten(2.2, 0.08, 1.8, -0.65, 1.54, -0.85, b.s['zier'], HOLZ if s < 3 else QUADER, 0.012); b.koerper(2.1, 0.75, 1.7, -0.65, 1.58, -0.85, 0.5, giebel=0.75, quer=True, wand=0x9a7a54, wm=BRETT, ecken=False); b.sattel(2.1, 1.7, 0.75, -0.65, 2.33, -0.85, True)
    for i in range(5):
        x = -1.45 + i * 0.4; b.teil(0.7, 0.4 if i % 2 else 0); b.kasten(0.3, 0.52, 0.03, x, 1.96, 0.02, 0x17120e, 0, 0); b.kasten(0.24, 0.4, 0.012, x, 1.94, 0.035, 0xf1ebd9, 0, 0); [b.kasten(0.31, 0.02, 0.09, x, 1.76 + k * 0.1, 0.06, 0x7b5636, HOLZ, 0, 0.55) for k in range(5 if b.fein else 2)]
    # Welle vom Rad ins Haus, Bütte und Presse im Hof
    b.teil(0.6); b.kasten(0.16, 0.9, 0.2, 0.62, 0.55, -0.55, BALKEN, HOLZ, 0.012); b.rohr([[0.4, 0.78, -0.55, 0.07], [1.95, 0.78, -0.55, 0.07]], 0x6d4f33, HOLZ, 9); b.kasten(0.16, 0.85, 0.24, 1.86, 0.5, -0.55, b.s['sc'], QUADER, 0.02)
    bottich(b, -0.15, 0.85, 0.34, 0.42, 0xd9d6c6); b.teil(0.85); b.kasten(0.42, 0.03, 0.32, -0.15, 0.53, 0.85, 0x8a6b4b, HOLZ, 0.006, 0.12); b.kasten(0.36, 0.012, 0.27, -0.15, 0.552, 0.85, 0xf4efe0, 0, 0, 0.12)
    with b.bei(-1.15, 0.05, 1.0): b.teil(0.65); b.kasten(0.8, 0.12, 0.55, 0, 0.1, 0, BALKEN, HOLZ, 0.015); [b.kasten(0.1, 0.95, 0.12, t * 0.36, 0.5, 0, BALKEN, HOLZ, 0.012) for t in (-1, 1)]; b.kasten(0.86, 0.13, 0.16, 0, 0.95, 0, BALKEN, HOLZ, 0.015); b.teil(0.85); V.an(b, 0, 0.16, 0, lambda q: V.papier(q, 0.44, 0.22, 0.36, False)); b.kasten(0.52, 0.07, 0.42, 0, 0.42, 0, 0x7b5636, HOLZ, 0.01); b.rohr([[0, 0.45, 0, 0.045], [0, 1.12, 0, 0.045]], 0x9a7044, HOLZ, 9); b.rohr([[-0.35, 1.08, 0.1, 0.02], [0.35, 1.08, -0.1, 0.02]], 0x7a5c3e, HOLZ, 6)
    # Bogen auf der Leine
    b.teil(0.55); [b.stange(x, 0, 1.62, x, 1.05, 1.62, 0.026) for x in (-0.7, 0.75)]; b.stange(-0.75, 1.0, 1.62, 0.8, 1.0, 1.62, 0.009, V.SEIL, SACK)
    for i in range(6): x = -0.52 + i * 0.23; b.teil(0.88, 0.45 if i % 2 else 0); [b.flaeche((x - t * 0.09, 0.66, 1.62 + t * 0.05), (x + t * 0.09, 0.66, 1.62 + t * 0.05), (x + t * 0.09, 1.0, 1.62 + t * 0.002), (x - t * 0.09, 1.0, 1.62 + t * 0.002), 0xf4efe0, 0, 1, 2, 0.01) for t in (-1, 1)]
    b.staemme(0.35, 0.35, PI / 2, 0.8, 2, 0.07); b.teil(0.85); V.an(b, 0.55, 0.05, 1.15, lambda q: V.papier(q, 0.36, 0.3, 0.28))
    if s >= 3: b.schlot(-1.5, -1.6, 3.6, 0.17)
    else: b.schornstein(-1.35, 2.75, -1.1, 0.5)
    def wasserrad(q):
        r = 0.72
        for x in (-0.2, 0.2): q.stapel.append(q.stapel[-1] @ lib.lage(x, 0, 0, 0, PI / 2, 0)); q.rad(r, 0, 0, 0, sp=8, dick=0.055, c=0x5f4630); q.stapel.pop()
        for i in range(16): a = i / 16 * 2 * PI; q.kasten(0.44, 0.2, 0.025, 0, math.cos(a) * (r - 0.03), math.sin(a) * (r - 0.03), 0x7b5c3e, BRETT, 0.004, rx=a)
    return [('dreh', 'x', (1.385, 0.78, -0.55), 1.1, wasserrad)]

@bau('printer', 3, (1, 3))
def printer(b, s):
    b.hof(2.9, 0x9a9284, QUADER); b.sockel(1.75, 1.6, 0.25, -0.45, -0.5); b.koerper(1.75, 1.95, 1.6, -0.45, 0.25, -0.5, giebel=0.85); b.sattel(1.75, 1.6, 0.85, -0.45, 2.2, -0.5); b.sims(1.75, 1.6, -0.45, 1.28, -0.5)
    b.tuer(-1.0, 0.25, 0.3); b.fenster(-0.2, 0.88, 0.3, 0, 0.72, 0.6); [b.fenster(x, 1.75, 0.3, 0, 0.32, 0.5) for x in (-0.95, -0.45, 0.05)]; b.fenster(-0.45, 2.55, 0.3, 0, 0.26, 0.3); [b.fenster(-1.33, y, -0.5, -PI / 2, 0.32, 0.45) for y in (0.9, 1.75)]; b.fenster(0.43, 1.75, -0.5, PI / 2, 0.3, 0.45); b.schornstein(-0.95, 2.55, -0.9, 0.6, 0.12)
    # Setzerlaube mit der Presse
    dachstand(b, 0.95, -0.55, 1.0, 1.5, 1.5)
    with b.bei(0.95, 0.05, -0.55):
        b.teil(0.65); [b.kasten(0.09, 1.25, 0.14, t * 0.3, 0.62, -0.1, 0x5f3f26, HOLZ, 0.012) for t in (-1, 1)]; b.kasten(0.75, 0.14, 0.18, 0, 1.22, -0.1, 0x5f3f26, HOLZ, 0.015); b.kasten(0.6, 0.09, 0.16, 0, 0.86, -0.1, 0x6d4a2e, HOLZ, 0.01); b.rohr([[0, 0.6, -0.1, 0.035], [0, 1.2, -0.1, 0.035]], 0xb08d4a, METALL, 9)
        b.kasten(0.42, 0.07, 1.0, 0, 0.42, 0.12, 0x7b5636, HOLZ, 0.01); [b.kasten(0.06, 0.4, 0.06, t * 0.16, 0.2, z, 0x6d4a2e, HOLZ, 0.008) for t in (-1, 1) for z in (-0.3, 0.55)]; b.kasten(0.36, 0.03, 0.42, 0, 0.47, 0.36, 0x4c4f54, METALL, 0.004); b.kasten(0.3, 0.006, 0.36, 0, 0.49, 0.36, 0xf1ebd9, 0, 0); b.teil(0.85); b.flaeche((-0.17, 0.5, 0.58), (0.17, 0.5, 0.58), (0.17, 0.82, 0.76), (-0.17, 0.82, 0.76), 0xd9c9a4, SACK, 1, 1); b.flaeche((0.17, 0.5, 0.575), (-0.17, 0.5, 0.575), (-0.17, 0.82, 0.755), (0.17, 0.82, 0.755), 0xd9c9a4, SACK, 1, 1)
    b.teil(0.8); b.stange(0.5, 1.4, -1.2, 1.4, 1.4, -1.2, 0.008, V.SEIL, SACK)
    for i in range(4): x = 0.62 + i * 0.22; b.teil(0.88, 0.4 if i % 2 else 0); b.kasten(0.17, 0.26, 0.006, x, 1.26, -1.2, 0xf4efe0, 0, 0); [b.kasten(0.12, 0.008, 0.009, x, 1.34 - k * 0.035, -1.2, 0x3a3632, 0, 0) for k in range(5 if b.fein else 0)]
    # Bücher und Papier vor dem Laden
    tisch(b, -0.35, 0.85, 1.1, 0.4); b.teil(0.88, 0.25); F = (0x6a2a2a, 0x2f4a6a, 0x3d5c42, 0x7a5a2a, 0x4a2f52)
    for i in range(9): V.an(b, -0.75 + (i % 3) * 0.33, 0.525 + (i // 3) * 0.062, 0.85, lambda q: V.buch(q, 0.2, 0.055, 0.28, F[(i * 2 + i // 3) % 5]), 0, b.r(-0.15, 0.15))
    b.teil(0.85); [V.an(b, x, 0.05 + y, z, lambda q: V.papier(q, 0.38, 0.2, 0.3)) for x, z, y in ((1.1, 0.65, 0), (1.1, 1.0, 0), (1.1, 0.82, 0.205), (0.68, 1.05, 0))]; b.fass(-1.2, 0.85, 0.34, 0.13); b.dreh([[0.1, 0.0], [0.002, 0.01]], -1.2, 0.4, 0.85, 0x151314, METALL, 12)
    # Zunftzeichen: aufgeschlagenes Buch
    b.teil(0.85, 0.5); b.stange(0.48, 1.68, 0.32, 0.48, 1.68, 0.85, 0.016, EISEN, METALL)
    for t in (-1, 1): b.kasten(0.03, 0.24, 0.19, 0.48 + 0.02, 1.48, 0.6 + t * 0.095, 0x6a2a2a, SACK, 0.006, 0, t * 0.25); b.kasten(0.03, 0.21, 0.17, 0.505 + 0.012, 1.485, 0.6 + t * 0.09, 0xf1ebd9, 0, 0.004, 0, t * 0.25); b.kasten(0.03, 0.21, 0.17, 0.468, 1.485, 0.6 + t * 0.09, 0xf1ebd9, 0, 0.004, 0, t * 0.25)
    if s >= 3: b.schlot(1.25, -1.35, 2.7, 0.13)
    def tiegel(q): q.kasten(0.34, 0.07, 0.34, 0, 0, 0, 0x4c4f54, METALL, 0.01); q.rohr([[0, 0, 0, 0.03], [0, 0.2, 0, 0.03]], 0xb08d4a, METALL, 8)
    return [('hub', 'y', (0.95, 0.72, -0.65), 2.2, tiegel)]

if __name__ == '__main__': main()
