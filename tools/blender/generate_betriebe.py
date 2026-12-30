"""Weitere Betriebe: Lehm, Ziegel, Sand, Glas, Holzkohle, Milch, Käse, Trauben, Wein und Schmuck.

Aufruf: blender -b --factory-startup -P tools/blender/generate_betriebe.py -- <gebäude> [--schau]
Eigenes Skript, damit Änderungen hier die übrigen Gebäude nicht neu bauen. Baukasten und Ausgabe stammen aus generate_buildings.py.
"""
import os
_hier = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_hier, 'generate_buildings.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_hier, 'generate_buildings.py'), 'exec'))  # alles bis auf den Aufruf

LEHM, SAND, LAUB, TRAUBE = 0xa9683f, 0xdcc48c, 0x5f7f2f, 0x5a2a57

def knolle(b, r, x, y, z, c, sy=1.0, stufe=1):
    """Schlichter Laub- oder Beerenkörper; Kugeln wären bei hunderten Stück zu schwer"""
    V, F = lib.ikosaeder(stufe if b.fein else 0); b.netz(V * [r, r * sy, r] + [x, y, z], F, c, 0)
def kanne(b, x, z, y=0.05, h=0.36):
    b.dreh([[0.085, 0], [0.095, 0.02], [0.095, h * 0.58], [0.055, h * 0.8], [0.055, h * 0.92], [0.075, h], [0.002, h]], x, y, z, 0xb4b9bc, METALL, 12)
    if b.fein: [b.rohr([[x + t * 0.09, y + h * 0.5, z, 0.009], [x + t * 0.125, y + h * 0.62, z, 0.009], [x + t * 0.06, y + h * 0.78, z, 0.009]], 0x8d9296, METALL, 4) for t in (-1, 1)]
def laib(b, x, y, z, r=0.13, c=0xe0ac45): b.dreh([[0.002, 0], [r * 0.93, 0], [r, 0.02], [r, 0.075], [r * 0.93, 0.095], [0.002, 0.095]], x, y, z, b.ton(c, 0.08), SACK, 14)
def korb(b, x, z, c=TRAUBE, y=0.05):
    b.dreh([[0.13, 0], [0.18, 0.2], [0.19, 0.22], [0.16, 0.2], [0.14, 0.16]], x, y, z, 0xa07c4e, STROH, 12)
    for i in range(12 if b.fein else 3): a = i * 2.4; d = 0.12 * math.sqrt((i + 0.4) / 12); knolle(b, 0.045 if b.fein else 0.09, x + math.cos(a) * d, y + 0.21, z + math.sin(a) * d, b.ton(c, 0.2))
def ziegelstapel(b, x, z, ry=0, lagen=6):
    with b.bei(x, 0.05, z, ry):
        for j in range(lagen):
            if not b.fein: b.kasten(0.6, 0.08, 0.36, 0, 0.04 + j * 0.08, 0, b.ton(0xa8513a, 0.08), ZIEGEL, 0); continue
            for i in range(6): b.kasten(0.19, 0.075, 0.17, (i % 3 - 1) * 0.2, 0.04 + j * 0.08, (i // 3 - 0.5) * 0.18, b.ton(0xa8513a, 0.14), 0, 0.008)
def ring(b, x, y, z, r, d, c, m=METALL, n=18): b.rohr([[x + r * math.cos(a), y + r * math.sin(a), z, d] for a in np.linspace(0, 2 * PI, n)], c, m, 6, False)
def bottich(b, x, z, r=0.36, h=0.4, inhalt=0xf2ecd8):
    b.dreh([[r * 0.92, 0], [r, h], [r * 0.9, h], [r * 0.86, h * 0.86], [0.002, h * 0.86]], x, 0.05, z, 0x9a7044, HOLZ, 16); b.dreh([[r * 0.89, h * 0.92], [0.002, h * 0.93]], x, 0.05, z, inhalt, 0, 16)
    for q in (0.22, 0.75): b.dreh([[r * (0.925 + 0.08 * q), h * q], [r * (0.94 + 0.08 * q), h * (q + 0.04)], [r * (0.93 + 0.08 * q), h * (q + 0.09)]], x, 0.05, z, EISEN, METALL, 16)

@bau('claypit', 4, (1, 3))
def claypit(b, s):
    b.hof(3.9, 0x9a7350, M['schlicht'])
    for i in range(3):  # Abbauwand in drei Stufen
        for k in range(4 - i): b.teil(0); w = b.r(0.85, 1.0); h = 0.42 + i * 0.42; b.kasten(w, h, 0.72, -1.4 + k * 0.92 + i * 0.12, h / 2, -0.8 - i * 0.44, b.ton(LEHM, 0.1), M['schlicht'], 0.09, ry=b.r(-0.1, 0.1), krumm=0.05)
    b.teil(0.2); b.dreh([[0.62, 0.0], [0.002, 0.012]], -0.65, 0.06, 0.3, 0x6d6a4c, GLAS, 18, unrund=0.12); b.dreh([[0.78, 0], [0.7, 0.07], [0.6, 0.02]], -0.65, 0.03, 0.3, b.ton(LEHM, 0.1), M['schlicht'], 18, unrund=0.12)
    b.haufen(1.35, 1.3, 0.45, 0.34, LEHM); b.haufen(-1.45, 1.4, 0.34, 0.24, 0xb87a4c); b.wagen(0.35, 1.35, 0.15, LEHM)
    b.teil(0.4); [b.stange(x, 0, z, x, 1.15, z, 0.05) for x in (0.75, 1.75) for z in (-0.35, 0.45)]; b.sattel(1.25, 1.1, 0.4, 1.25, 1.15, 0.05); b.teil(0.6)
    for j in range(3): b.kasten(0.8, 0.03, 0.55, 1.25, 0.25 + j * 0.27, 0.05, 0x8a6b4b, BRETT, 0.006); [b.kasten(0.16, 0.09, 0.12, 0.95 + i * 0.2, 0.31 + j * 0.27, 0.05 + (i % 2) * 0.12, b.ton(LEHM, 0.12), 0, 0.02) for i in range(4 if b.fein else 0)]
    b.teil(0.85, 0.5); [b.stange(-0.1 + t * 0.14, 0.05, -0.32, -0.1 + t * 0.14, 1.15, -1.0, 0.025) for t in (-1, 1)]; [b.stange(-0.24, 0.05 + q * 1.1, -0.32 - q * 0.68, 0.04, 0.05 + q * 1.1, -0.32 - q * 0.68, 0.018) for q in (0.15, 0.35, 0.55, 0.75, 0.95)]
    b.stange(-1.05, 0.05, 1.0, -0.95, 0.85, 0.8, 0.02); b.kasten(0.17, 0.22, 0.03, -1.06, 0.13, 1.02, EISEN, METALL, 0.01)
    if s >= 3: b.gleis(-1.7, 1.8, 1.75); b.kessel(0.24, 0.6, 1.45, -1.35); b.schlot(1.75, -1.7, 2.0, 0.12)

@bau('charcoal', 3, (1, 3))
def charcoal(b, s):
    b.hof(2.9, 0x4f463b, M['schlicht'])
    for x, z, r, h in ((-0.65, -0.55, 0.72, 0.95), (0.8, -0.8, 0.52, 0.7)):  # abgedeckte Meiler
        b.teil(0.2); b.dreh([[r, 0], [r * 0.94, h * 0.3], [r * 0.74, h * 0.65], [r * 0.42, h * 0.9], [r * 0.13, h], [r * 0.1, h * 0.97]], x, 0.03, z, 0x594a3a, M['schlicht'], 20, unrund=0.07)
        for i in range(12 if b.fein else 5): a = i / (12 if b.fein else 5) * 2 * PI; b.teil(0.3, 0.4 if i % 4 == 0 else 0); b.rohr([[x + math.sin(a) * r * 1.03, 0.02, z + math.cos(a) * r * 1.03, 0.045], [x + math.sin(a) * r * 0.72, h * 0.7, z + math.cos(a) * r * 0.72, 0.035]], b.ton(0x6b5238, 0.15), M['borke_eiche'], 6)
        b.rauch.append([x, h + 0.08, z]); b.teil(0.4); [b.kasten(0.13, 0.1, 0.04, x + math.sin(a) * r * 0.98, 0.16, z + math.cos(a) * r * 0.98, 0xd9652a, 0, 0.01, ry=a) for a in (0.3, 1.4, -0.9)]
    b.staemme(-0.6, 0.75, 0.05, 1.2, 3); b.haufen(0.95, 0.65, 0.4, 0.3)
    b.teil(0.4); [b.stange(0.35 + t * 0.5, 0, 1.25, 0.35, 0.9, 1.25, 0.03) for t in (-1, 1)]; [b.stange(0.35 + t * 0.5, 0, 0.75, 0.35, 0.9, 0.75, 0.03) for t in (-1, 1)] if s < 3 else None
    b.teil(0.6, 0.4); [b.flaeche((0.35, 0.92, 0.72), (0.35, 0.92, 1.28), (0.35 + t * 0.52, 0.02, 1.28), (0.35 + t * 0.52, 0.02, 0.72), 0xa08a62, SACK, 2, 2, 0.02) for t in (-1, 1)]; [b.flaeche((0.35, 0.91, 1.28), (0.35, 0.91, 0.72), (0.35 + t * 0.52, 0.02, 0.72), (0.35 + t * 0.52, 0.02, 1.28), 0xa08a62, SACK, 2, 2, 0.02) for t in (-1, 1)]
    b.saecke(-1.2, 0.35, 3); b.teil(0.85); b.stange(-0.05, 0.05, 0.35, 0.02, 0.95, 0.15, 0.02); b.kasten(0.26, 0.06, 0.04, -0.06, 0.07, 0.37, EISEN, METALL, 0.01)
    if s >= 3: b.schlot(1.2, -0.1, 1.9, 0.13)

@bau('brickworks', 3, (1, 3))
def brickworks(b, s):
    b.hof(2.9, 0x9a7a5e, BRUCH); huette(b, 1.35, 1.35, 1.0, -0.7, -0.6, 0.6, True); b.tor(-0.7, 0.2, 0.08, 0, 0.66, 0.78, offen=True); b.fenster(-1.38, 0.8, -0.6, -PI / 2)
    b.teil(0.3); b.dreh([[0.7, 0], [0.7, 0.55], [0.62, 0.85], [0.42, 1.12], [0.2, 1.28], [0.17, 1.3]], 0.68, 0.05, -0.55, 0xa8593f, ZIEGEL, 22)
    for y, r in ((0.2, 0.715), (0.5, 0.715)): b.dreh([[r, 0], [r + 0.015, 0.03], [r, 0.06]], 0.68, 0.05 + y, -0.55, EISEN, METALL, 22)
    b.schornstein(0.68, 1.3, -0.55, 0.85, 0.15); b.teil(0.5); b.kasten(0.42, 0.5, 0.12, 0.68, 0.3, 0.14, 0x8c4a36, ZIEGEL, 0.02); b.kasten(0.28, 0.36, 0.05, 0.68, 0.25, 0.2, 0x140c08, 0, 0.02); b.kasten(0.2, 0.09, 0.03, 0.68, 0.12, 0.225, 0xe8742c, 0, 0.02)
    ziegelstapel(b, -0.95, 0.85, 0.1); ziegelstapel(b, -0.2, 0.95, -0.05, 4); b.teil(0.8, 0.3); b.haufen(1.15, 0.75, 0.28, 0.2, LEHM)
    b.teil(0.75, 0.4); b.kasten(0.6, 0.05, 0.34, 0.5, 0.4, 0.95, 0x9b7448, HOLZ, 0.01); [b.kasten(0.05, 0.38, 0.05, 0.5 + t * 0.25, 0.2, 0.95 + u * 0.12, 0x7b5636, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]; [b.kasten(0.16, 0.07, 0.1, 0.32 + i * 0.19, 0.46, 0.95, b.ton(LEHM, 0.1), 0, 0.012) for i in range(3)]
    if s >= 3: b.schlot(1.2, -1.2, 2.9, 0.17)

@bau('sandpit', 3, (1, 3))
def sandpit(b, s):
    b.hof(2.9, 0xcdb67e, M['schlicht'])
    b.haufen(-0.75, -0.75, 0.75, 0.75, SAND); b.haufen(0.05, -1.0, 0.5, 0.5, 0xd3ba80); b.haufen(-1.05, 0.15, 0.36, 0.26, 0xe3cd98)
    b.teil(0.5); [b.stange(0.25 + t * 0.36, 0.05, 0.75, 0.25 + t * 0.36, 0.95, 0.25, 0.03) for t in (-1, 1)]; [b.stange(0.25 + t * 0.36, 0.05, -0.05, 0.25 + t * 0.36, 0.95, 0.25, 0.025) for t in (-1, 1)]  # Wurfsieb
    for i in range(9 if b.fein else 4): q = (i + 0.5) / (9 if b.fein else 4); b.stange(-0.11, 0.12 + q * 0.8, 0.72 - q * 0.45, 0.61, 0.12 + q * 0.8, 0.72 - q * 0.45, 0.009, 0x8d9094, METALL)
    if b.fein: [b.stange(-0.05 + i * 0.1, 0.1, 0.73, -0.05 + i * 0.1, 0.92, 0.27, 0.008, 0x8d9094, METALL) for i in range(7)]
    b.haufen(0.3, 1.05, 0.3, 0.18, 0xead7a6); b.wagen(-0.7, 1.05, 0.1, SAND)
    b.teil(0.4); [b.stange(x, 0, z, x, 1.0, z, 0.045) for x in (0.75, 1.35) for z in (-1.3, -0.5)]; b.sattel(0.8, 1.0, 0.34, 1.05, 1.0, -0.9); b.saecke(1.05, -0.85, 4); b.kiste(1.15, 0.3, 0.34); b.fass(1.15, 0.8)
    b.teil(0.85); b.stange(-0.35, 0.45, -0.35, -0.2, 1.15, -0.2, 0.02); b.kasten(0.17, 0.2, 0.03, -0.37, 0.4, -0.37, EISEN, METALL, 0.01)
    if s >= 3: b.gleis(-1.3, 1.35, 1.35)

@bau('glassworks', 4, (1, 3))
def glassworks(b, s):
    b.hof(3.9, 0x92877a, BRUCH if s < 3 else QUADER); huette(b, 2.2, 1.7, 1.35, 0.6, -0.8, 0.7, True); b.tor(0.95, 0.2, 0.06, 0, 0.8, 1.0, offen=True); [b.fenster(x, 0.95, 0.06, 0, 0.34, 0.5) for x in (0.1, 1.6 - 0.12)]; b.fenster(1.71, 0.95, -0.8, PI / 2, 0.34, 0.5); b.schornstein(1.3, 1.8, -1.0, 0.6)
    b.teil(0.3); b.dreh([[0.92, 0], [0.92, 0.5], [0.8, 1.0], [0.56, 1.8], [0.36, 2.5], [0.27, 2.95], [0.31, 2.98], [0.31, 3.08], [0.2, 3.08]], -0.95, 0.05, -0.75, 0xa8644a, ZIEGEL, 26); b.rauch.append([-0.95, 3.2, -0.75])  # Glaskegel
    for y, r in ((0.5, 0.925), (1.4, 0.69), (2.2, 0.455)): b.teil(0.55); b.dreh([[r, 0], [r + 0.02, 0.04], [r - 0.01, 0.09]], -0.95, 0.05 + y, -0.75, 0xc9b89c, QUADER, 26)
    b.teil(0.5)
    for a in (0.0, 0.85, -0.85):
        x, z = -0.95 + math.sin(a) * 0.9, -0.75 + math.cos(a) * 0.9; b.kasten(0.36, 0.5, 0.1, x, 0.34, z, 0x7d4a38, ZIEGEL, 0.03, ry=a); b.kasten(0.22, 0.3, 0.05, x + math.sin(a) * 0.045, 0.36, z + math.cos(a) * 0.045, 0xf08a34, 0, 0.03, ry=a)
    b.teil(0.75, 0.4); b.kasten(1.05, 0.05, 0.42, -0.95, 0.46, 0.98, 0x9b7448, HOLZ, 0.01); [b.kasten(0.05, 0.42, 0.05, -0.95 + t * 0.46, 0.22, 0.98 + u * 0.15, 0x7b5636, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]
    for i, c in enumerate((0x5f9a86, 0x86b7c4, 0x9a7a3c, 0x5f9a86, 0x4f7fa0)): b.dreh([[0.05, 0], [0.065, 0.02], [0.065, 0.13], [0.025, 0.19], [0.02, 0.26], [0.03, 0.27], [0.002, 0.27]], -1.35 + i * 0.2, 0.485, 0.98 + (i % 2) * 0.08, c, GLAS, 12)
    b.haufen(1.5, 1.35, 0.36, 0.25, SAND); b.kiste(0.35, 0.95, 0.38); b.kiste(0.78, 1.0, 0.34, ry=0.3); b.kiste(0.4, 0.95, 0.3, 0.43, 0.2); b.haufen(-1.6, 0.35, 0.22, 0.16)
    if s >= 3: b.schlot(1.65, -1.6, 2.9, 0.17)

def kuh(b, x, z, ry, c=0xe8e0d0, f=0x5b3a26):
    with b.bei(x, 0.06, z, ry):
        b.teil(0.9, 0.35); b.dreh([[0.02, -0.36], [0.15, -0.31], [0.19, -0.1], [0.185, 0.16], [0.13, 0.3], [0.04, 0.36]], 0, 0.44, 0, c, M['fell'], 12, rx=PI / 2, unrund=0.05)
        b.rohr([[0, 0.5, 0.28, 0.1], [0, 0.6, 0.42, 0.075]], f, M['fell'], 8); b.dreh([[0.05, 0], [0.085, 0.06], [0.06, 0.2], [0.045, 0.24], [0.01, 0.25]], 0, 0.66, 0.4, f, M['fell'], 9, rx=2.0); b.kasten(0.075, 0.055, 0.05, 0, 0.565, 0.615, 0xd8b09c, 0, 0.015)
        for t in (-1, 1):
            b.rohr([[t * 0.05, 0.7, 0.42, 0.018], [t * 0.12, 0.76, 0.43, 0.012], [t * 0.13, 0.82, 0.45, 0.004]], 0xe0d6bc, 0, 5)
            for u in (-1, 1): b.rohr([[t * 0.1, 0.36, u * 0.22, 0.045], [t * 0.1, 0.17, u * 0.22, 0.028], [t * 0.1, 0, u * 0.22, 0.03]], c if u < 0 else f, M['fell'], 6)
            if b.fein: b.dreh([[0.002, 0.012], [0.09, 0.006], [0.1, -0.004]], t * 0.183, 0.47, -0.08 + t * 0.06, f, M['fell'], 9, rz=-t * PI / 2, unrund=0.2)
        b.kugel(0.075, 0, 0.29, -0.16, 0xdba895, 0, 0.8); b.rohr([[0, 0.55, -0.34, 0.015], [0, 0.4, -0.41, 0.012], [0, 0.2, -0.4, 0.022]], f, M['fell'], 5)

@bau('dairy', 4, (1, 3))
def dairy(b, s):
    b.hof(3.9, 0x71803f, M['schlicht']); b.zaun([(-0.1, 1.85), (1.85, 1.85), (1.85, -1.85), (-0.1, -1.85)]); b.zaun([(-0.1, 1.85), (-0.1, 0.35)])
    huette(b, 1.5, 2.3, 1.05, -1.05, -0.65, 0.75); b.tor(-1.05, 0.2, 0.51, 0, 0.8, 0.9, offen=True); [b.fenster(-0.3, 0.8, z, PI / 2, 0.28, 0.28, True) for z in (-1.3, -0.5)]; b.fenster(-1.05, 1.55, 0.51, 0, 0.26, 0.28)
    for x, z, r, c, f in ((0.75, 0.95, 0.5, 0xe8e0d0, 0x5b3a26), (1.2, -0.35, -2.4, 0x8a5a38, 0x6d4429), (0.55, -1.15, 1.7, 0xe8e0d0, 0x2f2723)): kuh(b, x, z, r, c, f)
    b.teil(0.85, 0.4); b.kasten(0.9, 0.16, 0.26, 1.1, 0.18, -1.55, 0x8a6b4b, HOLZ, 0.01); b.dreh([[0.3, 0], [0.32, 0.14], [0.24, 0.34], [0.05, 0.48]], 1.5, 0.05, 0.35, 0xc9a552, STROH, 12, unrund=0.1)
    for i in range(5): kanne(b, -1.6 + i * 0.25, 1.25 + (i % 2) * 0.2)
    b.teil(0.8); b.kasten(0.5, 0.05, 0.24, -0.5, 0.26, 1.55, 0x9b7448, HOLZ, 0.01); [b.kasten(0.04, 0.24, 0.2, -0.5 + t * 0.2, 0.13, 1.55, 0x7b5636, HOLZ, 0.006) for t in (-1, 1)]
    for i in range(24 if b.fein else 0): x, z = b.r(0.1, 1.75), b.r(-1.7, 1.75); b.teil(0.5); b.netz([(x - 0.05, 0.05, z), (x + 0.05, 0.05, z), (x + b.r(-0.04, 0.04), 0.2, z)], [(0, 1, 2), (2, 1, 0)], b.ton(0x5f7a30, 0.2), 0)
    if s >= 3: b.kessel(0.3, 1.4, -1.6, 0.8 - 2.55)

@bau('cheesery', 3, (1, 3))
def cheesery(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); huette(b, 1.6, 1.55, 1.2, -0.45, -0.5, 0.66); b.tuer(-0.75, 0.2, 0.28); b.fenster(-0.1, 0.85, 0.28, 0, 0.36, 0.4, True); b.fenster(-0.45, 1.62, 0.28, 0, 0.24, 0.26); b.fenster(-1.26, 0.85, -0.5, -PI / 2); b.schornstein(-0.85, 1.65, -0.8, 0.55)
    b.teil(0.4); [b.stange(x, 0, z, x, 1.25, z, 0.04) for x in (0.55, 1.35) for z in (-1.15, 0.05)]; b.sattel(1.0, 1.4, 0.34, 0.95, 1.25, -0.55)  # Reiferegal unter Dach
    for j in range(3):
        b.teil(0.55 + j * 0.05); b.kasten(0.86, 0.035, 1.1, 0.95, 0.24 + j * 0.31, -0.55, 0x9b7448, BRETT, 0.006)
        for i in range(8 if b.fein else 4): b.teil(0.85, 0.3 if i % 3 == 0 else 0); laib(b, 0.75 + (i % 2) * 0.38, 0.26 + j * 0.31, (-0.97 + (i // 2) * 0.28) if b.fein else -0.85 + (i // 2) * 0.5, 0.125, (0xe0ac45, 0xc9803a, 0xe9cf86)[j])
    bottich(b, -0.95, 0.9, 0.32, 0.4); [kanne(b, -0.4 + i * 0.24, 0.85 + (i % 2) * 0.22) for i in range(3)]
    b.teil(0.8, 0.3); b.kasten(0.55, 0.06, 0.36, 0.85, 0.42, 0.85, 0x9b7448, HOLZ, 0.01); [b.kasten(0.05, 0.4, 0.05, 0.85 + t * 0.22, 0.2, 0.85 + u * 0.13, 0x7b5636, HOLZ, 0.006) for t in (-1, 1) for u in (-1, 1)]; laib(b, 0.75, 0.45, 0.85, 0.14); laib(b, 0.76, 0.545, 0.85, 0.13, 0xc9803a); b.banner(0.2, 1.25, 0.3, 0, 0.2, 0.45)
    if s >= 3: b.schlot(-1.2, -1.2, 2.3, 0.13)

@bau('vineyard', 4, (1, 3))
def vineyard(b, s):
    b.hof(3.9, 0x86704a, M['schlicht']); huette(b, 1.2, 1.0, 0.95, -1.2, -1.25, 0.5, True); b.tuer(-1.2, 0.2, -0.74, w=0.36, h=0.7); b.fenster(-0.59, 0.75, -1.25, PI / 2, 0.24, 0.28)
    for r in range(5):
        z = -1.45 + r * 0.72; x0 = -0.3 if r < 2 else -1.75; n = 5 if r < 2 else 8; L = 1.75 - x0; b.teil(0.4 + r * 0.03); b.kasten(L, 0.07, 0.24, x0 + L / 2, 0.06, z, 0x6d5636, M['schlicht'], 0.03)
        for i in range(n):
            x = x0 + 0.1 + i * (L - 0.2) / (n - 1); b.teil(0.5, 0.35 if i % 3 == 1 else 0); b.stange(x, 0, z, x, 0.85, z, 0.02, 0x8a6b4b)
            b.rohr([[x + 0.04, 0.05, z, 0.022], [x + 0.02, 0.35, z + 0.03, 0.016], [x + 0.05, 0.6, z, 0.012]], 0x5d4630, M['borke_eiche'], 5); b.teil(0.8)
            for k in range(5 if b.fein else 4): a = b.r(0, 6.28); knolle(b, b.r(0.11, 0.15) * (1 if b.fein else 1.35), x + math.cos(a) * 0.11, 0.45 + k * (0.09 if b.fein else 0.115), z + math.sin(a) * 0.07, b.ton(LAUB, 0.22), 0.75)
            for k in range(3 if b.fein else 0):  # Trauben
                q, y, v = x + (k - 1) * 0.12, 0.42 + b.r(0, 0.14), z + 0.125 * (1 if (k + i) % 2 else -1); [knolle(b, w, q + b.r(-0.012, 0.012), y - j * 0.035, v, b.ton(TRAUBE, 0.18), 1.3, 0) for j, w in enumerate((0.045, 0.034))]
        b.teil(0.55); [b.stange(x0 + 0.05, y, z, 1.7, y, z, 0.006, 0x8d9094, METALL) for y in (0.45, 0.78)]
    korb(b, -0.75, 1.72 - 3.3); korb(b, 1.72, 1.7 - 2.95); b.fass(-1.7, -0.55)
    if s >= 3: b.zaun([(-1.85, 1.85), (1.85, 1.85)])

@bau('winery', 3, (1, 3))
def winery(b, s):
    b.hof(2.9, 0x8f8270, BRUCH); huette(b, 1.7, 1.6, 1.15, -0.4, -0.55, 0.7); b.tor(-0.4, 0.2, 0.26, 0, 0.76, 0.86); b.fenster(-0.4, 1.6, 0.26, 0, 0.26, 0.28); b.fenster(-1.26, 0.8, -0.55, -PI / 2); b.fenster(0.46, 0.8, -0.8, PI / 2)
    b.teil(0.4); bottich(b, 0.85, 0.55, 0.36, 0.34, TRAUBE)  # Spindelpresse
    for t in (-1, 1): b.teil(0.45); b.kasten(0.09, 1.3, 0.11, 0.85 + t * 0.44, 0.65, 0.55, BALKEN, HOLZ, 0.012)
    b.teil(0.5); b.kasten(1.08, 0.14, 0.15, 0.85, 1.32, 0.55, BALKEN, HOLZ, 0.015)
    for i in range(3): b.fass(-1.15 + i * 0.36, 0.85, 0.42, 0.16)
    for i in range(3):  # liegende Fässer an der Wand
        z = -1.15 + i * 0.42; b.teil(0.75, 0.3); b.dreh([[0.002, -0.24], [0.13, -0.24], [0.17, 0], [0.13, 0.24], [0.002, 0.24]], 0.82, 0.24, z, b.ton(0x8a6238, 0.08), HOLZ, 14, rz=PI / 2); [b.dreh([[0.147, -0.02], [0.156, 0], [0.147, 0.02]], 0.82 + u * 0.15, 0.24, z, EISEN, METALL, 14, rz=PI / 2) for u in (-1, 1)] if b.fein else None
    korb(b, 0.1, 1.12); korb(b, 0.45, 1.25); b.vordach(0.9, 0.4, -0.4, 1.2, 0.27, h=0) if s >= 3 else None
    b.teil(0.85, 0.3); b.rohr([[-1.25, 0.1, 0.32, 0.03], [-1.22, 0.7, 0.33, 0.022], [-1.05, 1.25, 0.31, 0.014], [-0.7, 1.42, 0.31, 0.008]], 0x5d4630, M['borke_eiche'], 6); [knolle(b, b.r(0.07, 0.1), -1.23 + i * 0.075, 0.65 + i * 0.12 - max(0, i - 5) * 0.09, 0.34, b.ton(LAUB, 0.2), 0.8) for i in range(9)]
    def spindel(q): q.rohr([[0, -0.55, 0, 0.045], [0, 0.42, 0, 0.045]], 0x9a7044, HOLZ, 10); q.dreh([[0.3, 0], [0.3, 0.06], [0.002, 0.06]], 0, -0.6, 0, 0x8a6b4b, HOLZ, 16); q.rohr([[-0.42, 0.3, 0, 0.022], [0.42, 0.3, 0, 0.022]], 0x7a5c3e, HOLZ, 7)
    return [('dreh', 'y', (0.85, 1.12, 0.55), 0.7, spindel)]

@bau('goldsmith', 3, (1, 3))
def goldsmith(b, s):
    b.hof(2.9, 0x9a9284, QUADER); b.sockel(1.8, 1.7, 0.25, -0.35, -0.45); b.koerper(1.8, 1.9, 1.7, -0.35, 0.25, -0.45, giebel=0.8); b.sattel(1.8, 1.7, 0.8, -0.35, 2.15, -0.45); b.sims(1.8, 1.7, -0.35, 1.2, -0.45)
    b.tuer(-0.85, 0.25, 0.4); b.fenster(0.05, 0.85, 0.4, 0, 0.6, 0.55); [b.fenster(x, 1.7, 0.4, 0, 0.28, 0.42, bogen=True) for x in (-0.85, -0.35, 0.15)]; b.fenster(0.55, 0.9, -0.7, PI / 2, 0.3, 0.4); b.fenster(0.55, 1.7, -0.45, PI / 2, 0.28, 0.42); b.schornstein(-0.9, 2.5, -0.8, 0.6, 0.12)
    b.teil(0.75); [b.stange(-0.2 + i * 0.125, 0.55, 0.47, -0.2 + i * 0.125, 1.15, 0.47, 0.011, EISEN, METALL) for i in range(5)]
    b.teil(0.85, 0.5); b.stange(0.5, 1.62, 0.42, 0.5, 1.62, 0.95, 0.018, EISEN, METALL); ring(b, 0.5, 1.36, 0.85, 0.17, 0.03, 0xe6b63c); b.dreh([[0.002, 0], [0.05, 0.035], [0.065, 0.07], [0.002, 0.1]], 0.5, 1.51, 0.85, 0x9fd0dc, GLAS, 8)
    b.teil(0.4); b.dreh([[0.42, 0], [0.42, 0.42], [0.3, 0.62], [0.16, 0.7]], 1.05, 0.05, -0.7, 0xa8644a, ZIEGEL, 16); b.schornstein(1.05, 0.72, -0.7, 0.7, 0.11); b.kasten(0.26, 0.24, 0.06, 1.05, 0.35, -0.29, 0xf08a34, 0, 0.02)
    b.teil(0.8, 0.3); b.dreh([[0.17, 0], [0.15, 0.32], [0.002, 0.32]], 0.95, 0.05, 0.35, 0x86684a, M['borke_eiche'], 12); b.kasten(0.3, 0.09, 0.12, 0.95, 0.42, 0.35, EISEN, METALL, 0.02); b.rohr([[1.08, 0.43, 0.35, 0.045], [1.26, 0.45, 0.35, 0.008]], EISEN, METALL, 8)
    with b.bei(-0.1, 0.05, 0.85, 0.15): b.teil(0.85, 0.4); b.kasten(0.46, 0.24, 0.3, 0, 0.12, 0, 0x6b4326, HOLZ, 0.015); [b.kasten(0.04, 0.26, 0.32, t * 0.16, 0.125, 0, 0xc9a052, METALL, 0.008) for t in (-1, 1)]; [b.kugel(0.04, b.r(-0.17, 0.17), 0.25, b.r(-0.1, 0.1), 0xe6b63c, METALL, 0.6) for _ in range(9 if b.fein else 3)]; b.kasten(0.46, 0.05, 0.3, 0, 0.4, -0.2, 0x6b4326, HOLZ, 0.015, rx=-1.25)
    for t in (-1, 1): b.teil(0.85); b.dreh([[0.12, 0], [0.16, 0.2], [0.14, 0.2]], -0.95 + t * 0.35, 0.05, 0.75, 0xa8644a, ZIEGEL, 12); b.kugel(0.15, -0.95 + t * 0.35, 0.35, 0.75, 0x4f7030, 0)

if __name__ == '__main__': main()
