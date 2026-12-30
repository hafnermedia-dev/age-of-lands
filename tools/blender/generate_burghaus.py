"""Gebäude der Burg: Bergfried, Burghof, Herrenhaus, Kapelle, Küche, Säle, Schatzkammer, Garten, Gesinde, Ritter, Waffen, Brunnen, Stall, Kerker, Keller, Verwaltung.

Aufruf: blender -b --factory-startup -P tools/blender/generate_burghaus.py -- <gebäude> [--schau]
Baukasten und Ausgabe stammen aus generate_grund.py. Alle Häuser zeigen Bruchstein mit Quaderkanten, damit sie zur Burgmauer passen.
"""
import os
_hier = os.path.dirname(os.path.abspath(__file__))
exec(compile(open(os.path.join(_hier, 'generate_grund.py'), encoding='utf8').read().rsplit('\nmain()', 1)[0], os.path.join(_hier, 'generate_grund.py'), 'exec'))  # alles bis auf den Aufruf

STEINE, HELL, KANTE, PFLASTER, SCHIEFER, GOLD = 0xa79d8c, 0xc9bda4, 0xc4baa6, 0x989080, 0x59636b, 0xc9a24c

def pfeiler(b, w, h, d, x, y, z, c=STEINE, m=BRUCH):
    """Vier Wandfelder mit Innenviereck: ein einfacher Kasten würde beim Verschatten ganz dunkel"""
    for nx, nz, br, tief in ((0, 1, w, d), (1, 0, d, w), (0, -1, w, d), (-1, 0, d, w)):
        ex, ez = nz, -nx; b.feld([(x + nx * tief / 2 + ex * u, yy, z + nz * tief / 2 + ez * u) for u, yy in ((-br / 2, y), (br / 2, y), (br / 2, y + h), (-br / 2, y + h))], b.ton(c, 0.05), m)
def stein(b, w, h, d, x=0, z=0, y=0.2, giebel=0, quer=False, wand=STEINE, ueber=0.18, ph=0.12):
    """Baukörper aus Bruchstein, mit Giebel gleich samt Satteldach"""
    b.sockel(w, d, 0.24, x, z); b.koerper(w, h, d, x, y, z, ph, giebel=giebel, quer=quer, wand=wand, wm=BRUCH)
    if giebel: b.sattel(w, d, giebel, x, y + h, z, quer, ueber)
def treppengiebel(b, w, h, x, y, z, ry=0, n=5):
    """Abgetreppter Giebel aus Bruchstein"""
    with b.bei(x, y, z, ry):
        for i in range(n):
            q = w * (1 - i / n) + 0.12; k = h / n; g = max(1, round(q / 0.6)); b.teil(0.55 + 0.05 * i, 0.55 if i > n - 3 else 0, 2); [pfeiler(b, q / g, k, 0.16, (j + 0.5 - g / 2) * q / g, k * i, 0, HELL) for j in range(g)]; b.teil(0.6 + 0.05 * i, 0.5 if i > n - 3 else 0, 3)
            for t in ((-1, 1) if i < n - 1 else (0,)): b.kasten(w / n / 2 + 0.1 if t else q + 0.08, 0.05, 0.22, t * (q / 2 - w / n / 4), k * (i + 1), 0, KANTE, QUADER, 0.012)
def schieferdach(b): b.s = dict(b.s, dach=SCHIEFER, dm='schiefer')
def kranz(b, w, d, y, x=0, z=0, g=0.28, hoch=0.3):
    """Vorkragende Plattform mit Zinnen ringsum"""
    b.teil(0.66, 0, 3); b.kasten(w + 0.26, 0.14, d + 0.26, x, y + 0.07, z, KANTE, QUADER, 0.02); b.kasten(w + 0.02, 0.05, d + 0.02, x, y + 0.16, z, PFLASTER, QUADER, 0.01)
    for br, tief, ry, kurz in ((w, d, 0, 0), (d, w, PI / 2, 1), (w, d, PI, 0), (d, w, -PI / 2, 1)):  # kurz: die Ecken gehören den beiden anderen Seiten
        with b.bei(x, y, z, ry):
            n = max(3, round((br + 0.26) / (g * 1.75))); L = br + 0.26 - g
            b.teil(0.7, 0, 2); k = max(2, round(br / 0.5)); m = br + (0.02 if kurz else 0.26); [pfeiler(b, m / k, 0.17, 0.12, (i + 0.5 - k / 2) * m / k, 0.14, tief / 2 + 0.07) for i in range(k)]
            for i in range(kurz, n - kurz): b.teil(0.74, 0.5 if i % 3 == 1 else 0, 2); q = -L / 2 + L * i / (n - 1); b.kasten(g, hoch, 0.118, q, 0.3 + hoch / 2, tief / 2 + 0.07, b.ton(STEINE, 0.06), BRUCH, 0.015); b.kasten(g + 0.04, 0.045, 0.17, q, 0.32 + hoch, tief / 2 + 0.07, KANTE, QUADER, 0.012)
            if b.fein: m = max(3, int(br / 0.4)); [(b.teil(0.6, 0, 3), b.kasten(0.12, 0.2, 0.15, (i - (m - 1) / 2) * br / m, -0.1, tief / 2 + 0.06, KANTE, QUADER, 0.02)) for i in range(m)]
def scharte(b, x, y, z, ry=0, h=0.42):
    with b.bei(x, y, z, ry): b.teil(0.5); b.kasten(0.07, h, 0.03, 0, 0, 0.004, 0x14110e, 0, 0); b.teil(0.5, 0, 3); [b.kasten(0.07, h + 0.08, 0.06, t * 0.075, 0, 0.012, KANTE, QUADER, 0.01) for t in (-1, 1)]; b.kasten(0.24, 0.06, 0.08, 0, h / 2 + 0.05, 0.015, KANTE, QUADER, 0.01)
def strebe(b, x, z, h, ry=0):
    with b.bei(x, 0, z, ry): b.teil(0.25, 0, 3); pfeiler(b, 0.2, h * 0.62, 0.3, 0, 0, 0.12); pfeiler(b, 0.18, h * 0.34, 0.16, 0, h * 0.61, 0.06); b.kasten(0.24, 0.06, 0.34, 0, h * 0.63, 0.12, KANTE, QUADER, 0.015, rx=0.25); b.kasten(0.22, 0.06, 0.2, 0, h * 0.95, 0.06, KANTE, QUADER, 0.015, rx=0.3)
def spitzfenster(b, x, y, z, ry=0, w=0.24, h=0.7): b.fenster(x, y, z, ry, w, h, bogen=True)
def pflaster(b, s, n=7):
    """Hof aus einzelnen Platten"""
    b.hof(s, PFLASTER, QUADER)
    if b.fein:
        b.teil(0.1); g = (s - 0.12) / n
        for i in range(n):
            for k in range(n): b.kasten(g - 0.025, 0.05, g - 0.025, (i + 0.5 - n / 2) * g, 0.06 + b.r(-0.006, 0.008), (k + 0.5 - n / 2) * g, b.ton(0xa39a88, 0.1), QUADER, 0.008)
def aussentreppe(b, x, z, h, n=7, ry=0, w=0.5, t=0.17):
    with b.bei(x, 0, z, ry): b.teil(0.35); [b.kasten(w, h * (i + 1) / n, t, 0, h * (i + 1) / n / 2 + 0.02, (n - 1 - i) * t, b.ton(KANTE, 0.05), QUADER, 0.012) for i in range(n)]
def schild(b, x, y, z, ry=0, r=0.15):
    with b.bei(x, y, z, ry): b.teil(0.9, 0.3); b.netz([(-r, r, 0.03), (r, r, 0.03), (r, -r * 0.2, 0.03), (0, -r * 1.3, 0.03), (-r, -r * 0.2, 0.03), (0, 0, 0.07)], [(1, 0, 5), (2, 1, 5), (3, 2, 5), (4, 3, 5), (0, 4, 5)], TEAM, SACK); b.rohr([[-r, r, 0.03, 0.012], [r, r, 0.03, 0.012], [r, -r * 0.2, 0.03, 0.012], [0, -r * 1.3, 0.03, 0.012], [-r, -r * 0.2, 0.03, 0.012], [-r, r, 0.03, 0.012]], GOLD, METALL, 5)

# ---------- Wehr und Herrschaft ----------
@bau('bergfried', 4, (2,))
def bergfried(b, s, v):
    pflaster(b, 3.9); b.teil(0.05); b.kasten(2.75, 0.9, 2.75, 0, 0.35, -0.3, b.ton(STEINE, 0.05), BRUCH, 0.05); b.kasten(2.6, 0.08, 2.6, 0, 0.82, -0.3, KANTE, QUADER, 0.03)
    b.koerper(2.35, 5.0, 2.35, 0, 0.8, -0.3, 0.1, wand=STEINE, wm=BRUCH); kranz(b, 2.35, 2.35, 5.8, 0, -0.3)
    for y in (2.6, 4.2): b.teil(0.4, 0, 3); [b.kasten(2.45, 0.07, 0.07, 0, y, -0.3 + t * 1.2, KANTE, QUADER, 0.015) for t in (-1, 1)]; [b.kasten(0.07, 0.07, 2.45, t * 1.2, y, -0.3, KANTE, QUADER, 0.015) for t in (-1, 1)]
    b.koerper(1.15, 0.85, 1.15, -0.35, 5.95, -0.65, 0.6, wand=STEINE, wm=BRUCH); b.walm(1.15, 1.15, 0.95, -0.35, 6.8, -0.65, 0.14, 0.82, 0); b.tuer(-0.35, 5.98, -0.07, w=0.3, h=0.6, stufen=False)
    aussentreppe(b, 0.55, 0.96, 1.0, 6); b.tuer(0.55, 1.0, 0.88, w=0.5, h=0.95, stufen=False); schild(b, 0.55, 2.28, 0.88, 0, 0.17)
    for k, (x, z) in enumerate(((0, 0.875), (1.175, -0.3), (0, -1.475), (-1.175, -0.3))):
        a = k * PI / 2
        for t in (-0.62, 0.62): dx, dz = (t, 0) if k % 2 == 0 else (0, t); (scharte(b, x + dx, 1.75, z + dz, a) if k else None); scharte(b, x + dx, 3.3, z + dz, a); spitzfenster(b, x + dx, 4.85, z + dz, a, 0.24, 0.45)
    b.banner(-0.55, 3.0, 0.89, 0, 0.42, 1.3); rundturm(b, 0.42, 5.4, 1.22, -1.52, 1.15, 0.1, [(0.9, 1.5), (0.9, 3.0), (0.9, 4.5), (2.4, 2.2), (2.4, 3.8)], STEINE, BRUCH); b.fahne = [0.75, 5.95, 0.45, 1.3]

@bau('burghof', 4, (2,))
def burghof(b, s, v):
    pflaster(b, 3.9, 8); W = STEINE
    for x0, z0, x1, z1 in ((-1.85, 1.85, -1.85, -1.85), (-1.85, -1.85, 1.85, -1.85), (1.85, -1.85, 1.85, 1.85), (-1.85, 1.85, -0.75, 1.85), (0.75, 1.85, 1.85, 1.85)):
        L = math.hypot(x1 - x0, z1 - z0); a = math.atan2(-(z1 - z0), x1 - x0)
        with b.bei((x0 + x1) / 2, 0, (z0 + z1) / 2, a): n = max(1, round(L / 0.6)); g = (L - 0.24) / n; [(b.teil(0.2, 0.5 if i % 3 == 1 else 0), pfeiler(b, g, 0.62, 0.16, (i + 0.5 - n / 2) * g, 0, 0, W)) for i in range(n)]; b.teil(0.3, 0, 3); b.kasten(L - 0.22, 0.07, 0.24, 0, 0.65, 0, KANTE, QUADER, 0.02)
    for x, z, h in ((-1.85, -1.85, 0.8), (1.85, -1.85, 0.8), (-1.85, 1.85, 0.8), (1.85, 1.85, 0.8), (-0.75, 1.85, 1.15), (0.75, 1.85, 1.15)): b.teil(0.25); b.kasten(0.3, h, 0.3, x, h / 2, z, b.ton(W, 0.05), BRUCH, 0.03); b.teil(0.35, 0.4, 3); b.kasten(0.38, 0.08, 0.38, x, h + 0.03, z, KANTE, QUADER, 0.02); b.kugel(0.13, x, h + 0.18, z, KANTE, QUADER)
    b.vordach(3.0, 0.75, 0, 1.25, -1.75, h=1.2); b.teil(0.3); [b.kasten(0.09, 1.5, 0.09, x, 0.75, -1.72, BALKEN, HOLZ, 0.012) for x in (-1.45, 0, 1.45)]; waffenstaender(b, -0.8, -1.45, 0); waffenstaender(b, 0.75, -1.45, 0); [schild(b, x, 0.95, -1.68, 0, 0.13) for x in (-1.1, -0.4, 0.4, 1.1)]
    for x, z, a in ((-1.25, -0.2, 0.4), (-1.3, 0.75, 0.9), (-0.55, -0.35, 0.0)): puppe(b, x, z, a)
    for z, y in ((-0.35, 0.0), (0.45, 0.5)):  # Zielscheiben
        with b.bei(1.5, 0, z, -PI / 2 - 0.1): b.teil(0.85, 0.4); [b.stange(t * 0.2, 0.05, -0.14, t * 0.06, 0.95, 0.0, 0.022) for t in (-1, 1)]; b.stange(0, 0.05, -0.35, 0, 0.85, -0.02, 0.02); [b.dreh([[r, 0], [r, 0.02], [0.002, 0.021]], 0, 0.62, 0.02 + i * 0.022, c, STROH if not i else SACK, 16, rx=PI / 2) for i, (r, c) in enumerate(((0.27, 0xcdb27a), (0.18, 0xe8e0cc), (0.09, 0xa23a34)))]
    b.kiste(1.45, 1.35, 0.32); b.fass(1.1, 1.5); bank(b, -1.3, 1.45, PI); b.banner(-0.75, 1.1, 2.01, 0, 0.22, 0.6); b.banner(0.75, 1.1, 2.01, 0, 0.22, 0.6); b.fahne = [1.6, 0.8, -1.6, 1.5]

@bau('herrenhaus', 4, (2,))
def herrenhaus(b, s, v):
    pflaster(b, 3.9); stein(b, 2.6, 2.3, 1.8, -0.2, -0.75, giebel=1.25, quer=True, wand=HELL, ueber=0.05); [treppengiebel(b, 1.95, 1.4, -0.2 + t * 1.32, 2.5, -0.75, t * PI / 2) for t in (-1, 1)]
    stein(b, 1.25, 2.3, 0.85, 0.35, 0.42, giebel=0.75, wand=HELL, ueber=0.05); treppengiebel(b, 1.3, 0.92, 0.35, 2.5, 0.87, 0, 4)
    rundturm(b, 0.5, 3.2, -1.45, 0.25, 1.35, 0.1, [(0.3, 1.0), (0.3, 2.5), (-1.4, 1.8), (-0.6, 2.6)], HELL, BRUCH)
    b.tuer(0.35, 0.2, 0.86, w=0.46, h=0.9); spitzfenster(b, 0.35, 1.9, 0.86, 0, 0.4, 0.5); schild(b, 0.35, 1.37, 0.86, 0, 0.12)
    for x in (-0.65,): [b.fenster(x, y, 0.16, 0, 0.3, 0.45) for y in (1.0, 1.95)]
    [b.fenster(x, y, -1.66, PI, 0.28, 0.45) for x in (-1.1, -0.2, 0.7) for y in (1.0, 1.95)]; [b.fenster(1.11, y, z, PI / 2, 0.28, 0.45) for y in (1.0, 1.95) for z in (-1.2, -0.4)]
    b.schornstein(0.75, 3.2, -1.0, 0.8, 0.13); b.schornstein(-1.0, 3.2, -0.5, 0.75, 0.12); beet(b, 1.55, 0.9, 0.45, 1.2); [busch(b, x, 1.5) for x in (-0.15, 0.85)]; bank(b, -0.75, 1.35, 0); b.banner(0.98, 2.2, 0.0, PI / 2, 0.24, 0.6)

@bau('thronsaal', 4, (2,))
def thronsaal(b, s, v):
    schieferdach(b); pflaster(b, 3.9); b.sockel(2.3, 2.9, 0.5, 0, -0.35); b.koerper(2.2, 2.6, 2.8, 0, 0.5, -0.35, giebel=1.5, wand=HELL, wm=BRUCH); b.sattel(2.2, 2.8, 1.5, 0, 3.1, -0.35)
    for t in (-1, 1):
        rundturm(b, 0.36, 3.7, t * 1.2, 1.1, 1.35, 0.1, [(0, 1.4), (0, 2.8), (t * PI / 2, 2.2)], HELL, BRUCH)
        for z in (-1.55, -0.85, -0.15, 0.5): strebe(b, t * 1.12, z, 3.0, t * PI / 2)
        for z in (-1.2, -0.5, 0.18): spitzfenster(b, t * 1.1, 1.95, z, t * PI / 2, 0.3, 1.1)
    for i in range(4): b.teil(0.2); b.kasten(1.5 - i * 0.05, 0.13, 0.75 - i * 0.16, 0, 0.065 + i * 0.12, 1.36 - i * 0.08, KANTE, QUADER, 0.015)
    b.tor(0, 0.5, 1.06, 0, 0.72, 1.05); b.teil(0.6, 0.3); b.dreh([[0.36, 0], [0.36, 0.03], [0.24, 0.032], [0.1, 0.034], [0.002, 0.035]], 0, 2.7, 1.05, 0x2e4a5c, GLAS, 20, rx=PI / 2); b.teil(0.6, 0, 3); b.rohr([[0.4 * math.cos(a), 2.7 + 0.4 * math.sin(a), 1.08, 0.045] for a in np.linspace(0, 2 * PI, 21 if b.fein else 11)], KANTE, QUADER, 6, False); [b.kasten(0.03, 0.74, 0.03, 0, 2.7, 1.09, KANTE, QUADER, 0, rz=a) for a in (0, PI / 4, PI / 2, -PI / 4)]
    [spitzfenster(b, x, 2.0, -1.75, PI, 0.3, 1.1) for x in (-0.6, 0.6)]; [b.banner(t * 0.62, 2.1, 1.08, 0, 0.26, 1.0) for t in (-1, 1)]; b.teil(0.95, 0.4); b.dreh([[0.08, 0], [0.12, 0.06], [0.1, 0.12], [0.02, 0.14]], 0, 4.62, 1.15, GOLD, METALL, 10); b.fahne = [0, 4.6, -1.7, 0.9]

@bau('festsaal', 4, (2,))
def festsaal(b, s, v):
    pflaster(b, 3.9); stein(b, 3.3, 1.7, 1.9, 0, -0.7, giebel=1.35, quer=True); b.tor(0, 0.2, 0.27, 0, 0.8, 1.1, offen=True); b.vordach(1.3, 0.55, 0, 1.55, 0.26)
    for x in (-1.25, -0.72, 0.72, 1.25): spitzfenster(b, x, 1.15, 0.25, 0, 0.26, 0.65); spitzfenster(b, x, 1.15, -1.65, PI, 0.26, 0.65)
    [spitzfenster(b, t * 1.65, 1.95, -0.7, t * PI / 2, 0.42, 0.7) for t in (-1, 1)]; [strebe(b, x, 0.25, 1.7) for x in (-1.55, -0.98, 0.98, 1.55)]; b.schornstein(-1.1, 2.4, -1.1, 1.0, 0.16); b.schornstein(1.1, 2.4, -1.1, 1.0, 0.16)
    b.teil(0.86, 0.5, 3); b.kasten(0.5, 0.4, 0.5, 0, 3.32, -0.7, BALKEN, HOLZ, 0.02); b.walm(0.5, 0.5, 0.45, 0, 3.5, -0.7, 0.1, 0.9, 0)
    for z in (0.95, 1.5):  # Tafel im Freien
        b.teil(0.88, 0.35); b.kasten(1.5, 0.05, 0.32, -0.95, 0.42, z, b.ton(0x8a6a46, 0.08), BRETT, 0.01); [b.kasten(0.06, 0.38, 0.26, -0.95 + t * 0.6, 0.22, z, BALKEN, HOLZ, 0.01) for t in (-1, 1)]
        if b.fein: [b.dreh([[0.03, 0], [0.04, 0.09], [0.002, 0.09]], -1.5 + i * 0.27, 0.45, z + b.r(-0.08, 0.08), 0xb9a06a, METALL, 7) for i in range(5)]; [b.kugel(0.05, -1.35 + i * 0.5, 0.48, z, 0xb9854a, SACK, 0.7) for i in range(3)]
    b.kasten(1.5, 0.04, 0.14, -0.95, 0.27, 1.22, BALKEN, HOLZ, 0.008); [b.fass(x, z) for x, z in ((1.0, 1.2), (1.3, 1.25), (1.15, 1.5))]; b.teil(0.92, 0.4); b.dreh([[0.13, 0], [0.16, 0.12], [0.16, 0.28], [0.13, 0.4], [0.002, 0.4]], 1.15, 0.4, 1.22, 0x8a6238, HOLZ, 12); [b.banner(t * 0.56, 1.75, 0.28, 0, 0.22, 0.7) for t in (-1, 1)]

# ---------- Dienst und Verwaltung ----------
@bau('burgkapelle', 3, (2,))
def burgkapelle(b, s, v):
    schieferdach(b); pflaster(b, 2.9, 6); stein(b, 1.45, 1.8, 1.75, 0, -0.1, giebel=1.2, wand=HELL); b.teil(0.1); b.dreh([[0.66, -0.3], [0.66, 0.2]], 0, 0, -0.98, 0xa89e8c, QUADER, 18); b.dreh([[0.6, 0.2], [0.6, 1.0]], 0, 0, -0.98, HELL, BRUCH, 18); b.teil(0.4, 0, 2); b.dreh([[0.6, 1.0], [0.6, 1.65]], 0, 0, -0.98, HELL, BRUCH, 18); kegeldach(b, 0.7, 0.75, 0, 1.65, -0.98, 0.7)
    for t in (-1, 1): [strebe(b, t * 0.74, z, 1.9, t * PI / 2) for z in (-0.75, 0.0, 0.7)]; [spitzfenster(b, t * 0.725, 1.2, z, t * PI / 2, 0.2, 0.75) for z in (-0.38, 0.35)]; spitzfenster(b, t * 0.36, 1.05, -1.45, PI - t * 0.65, 0.15, 0.6)
    b.tuer(0, 0.2, 0.78, w=0.42, h=0.8); spitzfenster(b, 0, 1.75, 0.78, 0, 0.3, 0.55); glockenstube(b, 0.42, 0, 3.02, 0.45, 0.42, 0.75, True)
    for x, z in ((-1.2, 0.9), (-1.2, 0.4), (1.2, 0.8), (1.2, 0.3)): b.teil(0.85, 0.4); b.kasten(0.2, 0.32, 0.07, x, 0.22, z, b.ton(0xa9a294, 0.1), QUADER, 0.03, rz=b.r(-0.07, 0.07))
    busch(b, -0.55, 1.15, topf=False); busch(b, 0.55, 1.15, topf=False)

@bau('burgkueche', 3, (2,))
def burgkueche(b, s, v):
    pflaster(b, 2.9, 6); stein(b, 1.75, 1.2, 1.7, -0.4, -0.4, giebel=0.85); b.tuer(-0.4, 0.2, 0.46, w=0.44); [b.fenster(-0.4 + t * 0.6, 0.95, 0.46, 0, 0.24, 0.34) for t in (-1, 1)]; [b.fenster(-1.275, 0.95, z, -PI / 2, 0.24, 0.34) for z in (-0.8, 0.0)]; b.fenster(-0.4, 0.95, -1.26, PI, 0.3, 0.34)
    b.teil(0.15); b.kasten(0.85, 1.5, 0.95, 0.85, 0.75, -0.5, STEINE, BRUCH, 0.03)  # großer Kamin mit Rauchfang
    for i in range(4): b.teil(0.4 + 0.1 * i, 0.5 if i == 3 else 0); k = 1 - i * 0.17; b.kasten(0.85 * k, 0.3, 0.95 * k, 0.85, 1.63 + i * 0.28, -0.5, b.ton(STEINE, 0.05), BRUCH, 0.02)
    b.schornstein(0.85, 2.6, -0.5, 0.65, 0.17); b.teil(0.5); b.kasten(0.5, 0.55, 0.04, 0.85, 0.45, -0.015, 0x140f0b, 0, 0); b.teil(0.5, 0, 3); b.kasten(0.72, 0.1, 0.12, 0.85, 0.78, 0.0, KANTE, QUADER, 0.02)
    b.teil(0.9, 0.4); [b.stange(0.85 + t * 0.32, 0.05, 0.55 + u * 0.12, 0.85 + t * 0.32, 0.6, 0.55, 0.018, EISEN, METALL) for t in (-1, 1) for u in (-1, 1)]; b.stange(0.45, 0.6, 0.55, 1.25, 0.6, 0.55, 0.016, EISEN, METALL); b.dreh([[0.02, 0], [0.13, 0.04], [0.17, 0.14], [0.14, 0.25], [0.15, 0.27], [0.12, 0.26], [0.002, 0.2]], 0.85, 0.25, 0.55, 0x3a3634, METALL, 14); [b.stange(0.85 + math.sin(a) * 0.2, 0.07, 0.55 + math.cos(a) * 0.2, 0.85 - math.sin(a) * 0.12, 0.12, 0.55 - math.cos(a) * 0.12, 0.03, 0x5a3b22) for a in (0.2, 1.3, 2.5, 4.0)]
    b.staemme(1.1, -1.2, 0, 0.7, 2, 0.07); b.fass(-1.2, 0.85); b.fass(-0.95, 1.05); b.saecke(-0.3, 1.1, 3); b.kiste(0.3, 1.2, 0.28)

@bau('schatzkammer', 3, (2,))
def schatzkammer(b, s, v):
    pflaster(b, 2.9, 6); b.teil(0.05); b.kasten(2.2, 0.55, 2.1, 0, 0.2, -0.25, STEINE, BRUCH, 0.04); b.koerper(1.95, 1.75, 1.85, 0, 0.45, -0.25, wand=STEINE, wm=BRUCH); kranz(b, 1.95, 1.85, 2.2, 0, -0.25, 0.24, 0.24)
    for a in (-1, 1):
        for c in (-1, 1): rundturm(b, 0.24, 2.75, a * 0.98, -0.25 + c * 0.93, 0.6, 0.1, [], STEINE, BRUCH)
    aussentreppe(b, 0, 0.74, 0.45, 3, w=0.8); b.teil(0.55); b.kasten(0.62, 1.0, 0.06, 0, 0.97, 0.69, 0x4a4c50, METALL, 0.01); [b.kasten(0.66, 0.07, 0.04, 0, y, 0.73, 0x2f3236, METALL, 0.008) for y in (0.62, 0.95, 1.28)]; b.kugel(0.05, 0.2, 0.95, 0.76, GOLD, METALL); b.teil(0.55, 0, 3); [b.kasten(0.12, 1.1, 0.14, t * 0.38, 0.98, 0.71, KANTE, QUADER, 0.02) for t in (-1, 1)]; b.kasten(0.95, 0.15, 0.16, 0, 1.56, 0.71, KANTE, QUADER, 0.02)
    for x, z, a in ((0.975, -0.25, PI / 2), (-0.975, -0.25, -PI / 2), (0, -1.175, PI)):
        with b.bei(x, 1.55, z, a): b.teil(0.55); b.kasten(0.4, 0.28, 0.03, 0, 0, 0.004, 0x17130f, 0, 0); b.teil(0.6, 0, 3); [b.kasten(0.022, 0.3, 0.03, i * 0.09, 0, 0.025, 0x2f3236, METALL, 0) for i in (-2, -1, 0, 1, 2)]; b.kasten(0.54, 0.07, 0.08, 0, 0.17, 0.02, KANTE, QUADER, 0.01); b.kasten(0.54, 0.07, 0.08, 0, -0.17, 0.02, KANTE, QUADER, 0.01)
    for x, ry in ((-0.95, 0.3), (0.98, -0.25)):  # Truhen, eine offen
        with b.bei(x, 0.06, 1.1, ry): b.teil(0.92, 0.3); b.kasten(0.42, 0.2, 0.27, 0, 0.1, 0, 0x6f4a2a, BRETT, 0.015); [b.kasten(0.035, 0.21, 0.29, t * 0.14, 0.1, 0, 0x3a3c40, METALL, 0.006) for t in (-1, 1)]; b.kasten(0.38, 0.03, 0.23, 0, 0.2, 0, 0xe0b548, METALL, 0.01); [b.dreh([[0.032, 0], [0.032, 0.012], [0.002, 0.013]], b.r(-0.15, 0.15), 0.215 + b.r(0, 0.02), b.r(-0.08, 0.08), 0xe8c25a, METALL, 8) for _ in range(9 if b.fein else 0)]; b.kasten(0.42, 0.05, 0.27, 0, 0.3, -0.16, 0x6f4a2a, BRETT, 0.015, rx=-1.25)
    b.fahne = [0, 2.35, -0.25, 0.9]

@bau('burggarten', 3, (2,))
def burggarten(b, s, v):
    b.hof(2.9, 0x6d7d3f, M['wolle']); b.teil(0.15); [b.kasten(2.8 if t else 0.5, 0.05, 0.5 if t else 2.8, 0, 0.055 + 0.004 * t, 0, 0xb8ab8e, QUADER, 0.01) for t in (0, 1)]
    for a in (-1, 1):
        for c in (-1, 1):
            beet(b, a * 0.8, c * 0.8, 0.72, 0.72); b.teil(0.9, 0.35)
            for i in range(5 if b.fein else 2): q = -0.44 + i * 0.88 / (4 if b.fein else 1); b.fels(0.125, a * 0.8 + q, 0.17, c * 1.3, b.ton(0x3f5f2a, 0.12), M['wolle'], 1.2, 2, 0); b.fels(0.125, a * 1.3, 0.17, c * 0.8 + q, b.ton(0x3f5f2a, 0.12), M['wolle'], 1.2, 2, 0)
            b.teil(0.94, 0.3); [b.fels(0.2 * (1 - 0.24 * i), a * 1.3, (0.25, 0.55, 0.77, 0.92)[i], c * 1.3, b.ton(0x38572a, 0.1), M['wolle'], 1.15, 2, 0) for i in range(4)]
    b.teil(0.4); b.dreh([[0.42, 0], [0.42, 0.24], [0.46, 0.26], [0.46, 0.31], [0.35, 0.31], [0.35, 0.12]], 0, 0.05, 0, KANTE, QUADER, 20); b.dreh([[0.36, 0], [0.002, 0.004]], 0, 0.28, 0, 0x5f8a96, GLAS, 20); b.teil(0.7, 0.4, 3); b.dreh([[0.1, 0], [0.06, 0.12], [0.05, 0.45], [0.09, 0.5], [0.22, 0.56], [0.23, 0.6], [0.002, 0.57]], 0, 0.12, 0, KANTE, QUADER, 16); b.kugel(0.07, 0, 0.76, 0, KANTE, QUADER)
    for z in (-1.32,):  # Rosenbogen
        b.teil(0.75, 0.4); [b.rohr([[t * 0.36, 0.05, z + u * 0.1, 0.022], [t * 0.36, 0.95, z + u * 0.1, 0.022]], BALKEN, HOLZ, 6) for t in (-1, 1) for u in (-1, 1)]; [b.rohr([[0.36 * math.cos(a), 0.95 + 0.34 * math.sin(a), z + u * 0.1, 0.022] for a in np.linspace(0, PI, 9)], BALKEN, HOLZ, 6) for u in (-1, 1)]; b.teil(0.93, 0.3)
        for i in range(17 if b.fein else 7): a = PI * i / (16 if b.fein else 6); r = 0.38; x, y = r * math.cos(a), 0.95 + r * math.sin(a); b.fels(0.1, x, y, z, b.ton(0x47682e, 0.18), M['wolle'], 1, 1, 0); b.fels(0.04, x * 1.05, y + 0.08, z + 0.09, (0xc2402f, 0xe9d2d6)[i % 2], 0, 1, 1, 0)
    bank(b, -0.62, 0.0, PI / 2, 0.55); bank(b, 0.62, 0.0, -PI / 2, 0.55)

@bau('gesindehaus', 3, (2,))
def gesindehaus(b, s, v):
    b.hof(2.9, 0x978d7b, BRUCH); b.sockel(2.3, 1.5, 0.24, 0, -0.45); b.koerper(2.3, 1.05, 1.5, 0, 0.2, -0.45, wand=STEINE, wm=BRUCH); b.s = dict(b.s, fach=True, wand=0xe0d2b4, wm=PUTZ); b.koerper(2.4, 0.95, 1.6, 0, 1.3, -0.45, 0.4, giebel=0.95, quer=True); b.sattel(2.4, 1.6, 0.95, 0, 2.25, -0.45, True)
    [b.tuer(x, 0.2, 0.31, w=0.4, h=0.76) for x in (-0.75, 0.75)]; [b.fenster(x, 0.8, 0.31, 0, 0.24, 0.32) for x in (-0.25, 0.25)]; [b.fenster(x, 1.8, 0.36, 0, 0.24, 0.36, True) for x in (-0.85, -0.28, 0.28, 0.85)]; [b.fenster(x, y, -1.2 - (y > 1) * 0.06, PI, 0.24, 0.34) for x in (-0.8, 0, 0.8) for y in (0.8, 1.8)]; [b.fenster(t * 1.2, 1.8, -0.45, t * PI / 2, 0.24, 0.36) for t in (-1, 1)]
    b.schornstein(0.75, 2.6, -0.75, 0.75, 0.12); b.schornstein(-0.75, 2.6, -0.75, 0.75, 0.12); [b.stange(x, 0.05, 1.15, x, 1.0, 1.15, 0.028) for x in (-1.25, 0.05)]; b.stange(-1.25, 0.95, 1.15, 0.05, 0.95, 1.15, 0.008, 0xb79c6c, SACK); b.teil(0.94, 0.3)
    for i, c in enumerate((0xe6e0d0, 0x8a9bab, 0xe6e0d0, 0xa9714f)): x = -1.05 + i * 0.3; b.netz([(x - 0.11, 0.56, 1.17), (x + 0.11, 0.55, 1.16), (x + 0.11, 0.94, 1.15), (x - 0.11, 0.94, 1.15)], [(0, 1, 2, 3), (3, 2, 1, 0)], c, SACK)
    b.fass(1.2, 0.6); karren(b, 0.75, 1.15, 0.25, 'saecke')

@bau('ritterquartier', 4, (2,))
def ritterquartier(b, s, v):
    schieferdach(b); pflaster(b, 3.9); stein(b, 3.3, 2.05, 1.45, 0, -1.0, giebel=0.95, quer=True); stein(b, 1.15, 1.75, 1.6, -1.1, 0.5, giebel=0.75); rundturm(b, 0.46, 3.3, 1.55, -0.3, 1.2, 0.1, [(0, 1.2), (0, 2.6), (1.5, 1.9)], STEINE, BRUCH)
    b.tuer(0.35, 0.2, -0.27, w=0.5, h=0.95); schild(b, 0.35, 1.45, -0.27, 0, 0.16); [b.fenster(x, 1.75, -0.27, 0, 0.26, 0.42) for x in (-0.25, 0.35, 0.95)]; b.fenster(-0.25, 0.9, -0.27, 0, 0.24, 0.36); [b.fenster(x, y, -1.73, PI, 0.26, 0.4) for x in (-1.2, -0.4, 0.4, 1.2) for y in (0.9, 1.7)]; [b.fenster(x, 1.1, 1.31, 0, 0.24, 0.5, bogen=True) for x in (-1.35, -0.85)]; [b.fenster(-1.675, 1.1, z, -PI / 2, 0.24, 0.4) for z in (0.2, 0.85)]; b.fenster(-0.525, 1.1, 0.8, PI / 2, 0.24, 0.4)
    [schild(b, x, 0.62, -0.26, 0, 0.12) for x in (0.85, 1.1)]; waffenstaender(b, 0.6, 1.5, PI, 5)
    with b.bei(1.4, 0, 0.95, -0.5):  # Stechpuppe auf Drehbaum
        b.teil(0.88, 0.4); b.stange(0, 0.05, 0, 0, 1.1, 0, 0.045); b.stange(-0.5, 1.12, 0, 0.5, 1.12, 0, 0.03); b.dreh([[0.05, 0], [0.09, 0.08], [0.09, 0.2], [0.03, 0.26]], 0.45, 0.75, 0, 0xcdb98f, SACK, 9); schild(b, -0.42, 1.08, 0.02, 0, 0.17)
    b.schornstein(-0.6, 2.7, -1.2, 0.75, 0.12); b.banner(-1.1, 1.75, 1.32, 0, 0.0001 + 0.24, 0.55); b.fahne = [1.55, 4.55, -0.3, 0.7]

@bau('waffenkammer', 3, (2,))
def waffenkammer(b, s, v):
    schieferdach(b); pflaster(b, 2.9, 6); stein(b, 2.2, 1.75, 1.6, 0, -0.45, giebel=0.95, quer=True); b.tor(0, 0.2, 0.36, 0, 0.72, 0.98); [scharte(b, x, 0.95, 0.35, 0) for x in (-0.8, 0.8)]; [scharte(b, x, 0.95, -1.25, PI) for x in (-0.7, 0, 0.7)]; [spitzfenster(b, t * 1.1, 1.55, -0.45, t * PI / 2, 0.26, 0.5) for t in (-1, 1)]; [strebe(b, t * 1.0, 0.35, 1.4) for t in (-1, 1)]
    with b.bei(0, 1.57, 0.36):  # gekreuzte Klingen über dem Tor
        b.teil(0.9, 0.35); [b.kasten(0.035, 0.62, 0.015, 0, 0, 0.05 + 0.012 * t, 0xb8bcc0, METALL, 0.004, rz=t * 0.8) for t in (-1, 1)]; schild(b, 0, 0.02, 0.04, 0, 0.14)
    waffenstaender(b, -0.88, 0.95, 0.12, 6); b.teil(0.88, 0.4); b.kiste(0.75, 0.75, 0.34); b.kiste(1.12, 0.8, 0.3); b.kiste(0.92, 0.76, 0.26, 0.4, 0.3); kugeln(b, 0.95, 1.2)
    for x in (0.35,):  # Rüstung auf Ständer
        with b.bei(x, 0.05, 1.15, 0.2): b.teil(0.92, 0.35); b.stange(0, 0, 0, 0, 0.5, 0, 0.03); b.dreh([[0.1, 0], [0.13, 0.1], [0.16, 0.26], [0.13, 0.36], [0.05, 0.4]], 0, 0.42, 0, 0xa9adb2, METALL, 12); b.dreh([[0.075, 0], [0.09, 0.08], [0.07, 0.16], [0.01, 0.2]], 0, 0.84, 0, 0xb4b8bd, METALL, 11); [b.kugel(0.07, t * 0.17, 0.75, 0, 0xa9adb2, METALL) for t in (-1, 1)]
    b.schornstein(0.7, 2.5, -0.8, 0.6, 0.11)

@bau('burgbrunnen', 2, (2,))
def burgbrunnen(b, s, v):
    pflaster(b, 1.9, 4); b.teil(0.2); b.dreh([[0.72, -0.2], [0.72, 0.14], [0.6, 0.15]], 0, 0.05, 0, 0xa89e8c, QUADER, 8); b.dreh([[0.55, 0], [0.55, 0.58], [0.6, 0.6], [0.6, 0.68], [0.42, 0.68], [0.42, 0.1]], 0, 0.1, 0, STEINE, BRUCH, 16); b.dreh([[0.43, 0], [0.002, 0.004]], 0, 0.45, 0, 0x1f3238, GLAS, 16)
    for k in range(4): a = k * PI / 2 + PI / 4; x, z = math.sin(a) * 0.62, math.cos(a) * 0.62; b.teil(0.4, 0.4 if k == 1 else 0, 3); b.dreh([[0.1, 0], [0.1, 0.08], [0.065, 0.12], [0.06, 1.35], [0.1, 1.42], [0.1, 1.48]], x, 0.2, z, KANTE, QUADER, 10)
    b.teil(0.65, 0, 3); [b.kasten(1.1, 0.12, 0.13, 0, 1.73, t * 0.44, KANTE, QUADER, 0.02) for t in (-1, 1)]; [b.kasten(0.13, 0.12, 0.76, t * 0.44, 1.73, 0, KANTE, QUADER, 0.02) for t in (-1, 1)]; b.walm(1.05, 1.05, 0.85, 0, 1.8, 0, 0.14, 0.75, 0); b.teil(0.95, 0.4); b.kugel(0.06, 0, 2.7, 0, GOLD, METALL)
    b.stange(-0.44, 1.2, 0, 0.44, 1.2, 0, 0.06); b.rad(0.2, 0.55, 1.2, 0, PI / 2, sp=6, dick=0.03); b.stange(0, 1.2, 0, 0, 0.85, 0, 0.012, 0xb79c6c, SACK); b.dreh([[0.07, 0], [0.1, 0.17], [0.002, 0.15]], 0, 0.7, 0, 0x8a6238, HOLZ, 10); b.dreh([[0.08, 0], [0.11, 0.18], [0.002, 0.15]], 0.7, 0.16, 0.45, 0x8a6238, HOLZ, 10)

@bau('burgstall', 4, (2,))
def burgstall(b, s, v):
    b.hof(3.9, 0x8b7658, M['schlicht']); stein(b, 3.4, 1.35, 1.35, 0, -1.1, giebel=0.85, quer=True); stein(b, 1.3, 1.35, 1.7, -1.05, 0.45, giebel=0.85); f = -0.42
    for i, x in enumerate((-0.05, 0.6, 1.25)):
        b.teil(0.55); b.kasten(0.5, 0.95, 0.03, x, 0.68, f + 0.005, 0x14100c, 0, 0); b.teil(0.65, 0.4); b.kasten(0.5, 0.48, 0.05, x, 0.45, f + 0.03, b.ton(0x8d6a42, 0.08), BRETT, 0.012); b.teil(0.55, 0, 3); [b.kasten(0.07, 1.05, 0.09, x + t * 0.285, 0.7, f + 0.03, KANTE, QUADER, 0.012) for t in (-1, 1)]; b.kasten(0.66, 0.1, 0.1, x, 1.22, f + 0.03, KANTE, QUADER, 0.012); pferdekopf(b, x, 0.72, f + 0.02, (0.25, -0.2, 0.1)[i], (0x6b4a30, 0x3a2a20, 0xb8a890)[i])
    b.tor(-1.05, 0.2, 1.31, 0, 0.75, 1.05, offen=True); b.fenster(-0.395, 0.95, 0.75, PI / 2, 0.24, 0.3); [b.fenster(-1.705, 0.95, z, -PI / 2, 0.24, 0.3) for z in (0.0, 0.8)]; [b.fenster(x, 0.95, -1.78, PI, 0.24, 0.3) for x in (-1.2, -0.4, 0.4, 1.2)]; schild(b, -1.05, 1.62, 1.31, 0, 0.13)
    b.zaun([(0.0, 1.8), (1.8, 1.8), (1.8, -0.35)]); ballen(b, 1.4, 1.45, ry=0.1); ballen(b, 1.4, 1.1, ry=0.05); ballen(b, 1.4, 1.28, 0.33, 0.4); karren(b, 0.45, 1.2, 0.3, 'heu')
    b.teil(0.75, 0.4); b.kasten(0.85, 0.22, 0.3, 0.7, 0.16, 0.35, STEINE, BRUCH, 0.02); b.kasten(0.75, 0.012, 0.2, 0.7, 0.275, 0.35, 0x6f8f98, GLAS, 0); b.stange(-0.2, 0.7, 0.75, -0.2, 0.05, 0.75, 0.03)

@bau('kerker', 3, (2,))
def kerker(b, s, v):
    schieferdach(b); pflaster(b, 2.9, 6); G = 0x8b8479; b.teil(0.05); b.dreh([[1.05, -0.4], [1.0, 0.45]], -0.25, 0.05, -0.25, G, BRUCH, 20)
    for i in range(4): b.teil(0.12 + 0.12 * i, 0.7 if i == 3 else 0, 2); b.dreh([[0.9, 0.5 + 0.55 * i], [0.9, 1.05 + 0.55 * i]], -0.25, 0, -0.25, G, BRUCH, 20)
    b.teil(0.6, 0, 3); b.dreh([[0.9, -0.06], [0.98, 0], [0.98, 0.1], [0.002, 0.12]], -0.25, 2.7, -0.25, KANTE, QUADER, 20); kegeldach(b, 1.02, 1.0, -0.25, 2.78, -0.25, 0.75)
    for a in (0.9, 2.2, 3.5, 4.8):
        for y in (1.15, 2.1):
            with b.bei(-0.25 + math.sin(a) * 0.9, y, -0.25 + math.cos(a) * 0.9, a): b.teil(0.55); b.kasten(0.3, 0.24, 0.05, 0, 0, -0.005, 0x100d0a, 0, 0); b.teil(0.58, 0, 3); [b.kasten(0.02, 0.26, 0.03, i * 0.075, 0, 0.035, 0x2c2f33, METALL, 0) for i in (-1, 0, 1)]; b.kasten(0.42, 0.06, 0.1, 0, 0.15, 0.015, KANTE, QUADER, 0.01); b.kasten(0.42, 0.06, 0.1, 0, -0.15, 0.015, KANTE, QUADER, 0.01)
    b.teil(0.4); b.kasten(0.75, 1.25, 0.4, -0.25, 0.6, 0.72, G, BRUCH, 0.03); b.kasten(0.85, 0.08, 0.5, -0.25, 1.25, 0.72, KANTE, QUADER, 0.02); b.teil(0.6, 0.3); b.kasten(0.44, 0.85, 0.04, -0.25, 0.5, 0.93, 0x3c2d20, BRETT, 0.01); [b.kasten(0.46, 0.05, 0.03, -0.25, y, 0.96, 0x2c2f33, METALL, 0.005) for y in (0.25, 0.75)]; laterne(b, 0.22, 0.95, 0.9)
    with b.bei(1.05, 0.05, 0.75, -0.3):  # Pranger
        b.teil(0.88, 0.4); b.kasten(0.8, 0.12, 0.6, 0, 0.06, 0, 0x7b5d3c, BRETT, 0.012); [b.kasten(0.08, 0.95, 0.08, t * 0.33, 0.55, 0, BALKEN, HOLZ, 0.012) for t in (-1, 1)]; b.kasten(0.75, 0.24, 0.06, 0, 0.8, 0, 0x6b4e32, BRETT, 0.012); [b.dreh([[r, 0], [r, 0.01], [0.002, 0.011]], x, 0.8, 0.03, 0x120e0a, 0, 10, rx=PI / 2) for x, r in ((-0.2, 0.035), (0, 0.065), (0.2, 0.035))]
    b.fass(1.1, -0.9); b.fahne = [-0.25, 3.72, -0.25, 0.6]

@bau('vorratskeller', 3, (2,))
def vorratskeller(b, s, v):
    b.hof(2.9, 0x7d7a52, M['wolle']); n = 9  # Tonnengewölbe unter Erde
    for i in range(n): a0, a1 = PI * i / n, PI * (i + 1) / n; P = [(math.cos(a) * r, 0.05 + math.sin(a) * h, z) for a, z in ((a0, 0.35), (a0, -1.3), (a1, -1.3), (a1, 0.35)) for r, h in ((1.25, 1.35),)]; b.teil(0.3 + 0.04 * i, 0.6 if i in (3, 6) else 0, 1); b.netz(P, [(0, 1, 2, 3)], b.ton(0x6f7f42, 0.08), M['wolle'])
    b.teil(0.2, 0, 2); b.netz([(0, 0.05, -1.3)] + [(math.cos(PI * i / n) * 1.25, 0.05 + math.sin(PI * i / n) * 1.35, -1.3) for i in range(n + 1)], [(0, i + 2, i + 1) for i in range(n)], STEINE, BRUCH)
    b.teil(0.15); b.kasten(2.75, 1.0, 0.34, 0, 0.5, 0.42, STEINE, BRUCH, 0.03); b.teil(0.3, 0.5, 2); b.kasten(1.9, 0.5, 0.34, 0, 1.22, 0.42, STEINE, BRUCH, 0.03); b.teil(0.45, 0, 3); b.kasten(2.02, 0.09, 0.44, 0, 1.5, 0.42, KANTE, QUADER, 0.02); [b.kasten(0.52, 0.09, 0.44, t * 1.17, 1.02, 0.42, KANTE, QUADER, 0.02) for t in (-1, 1)]; b.tor(0, 0.06, 0.6, 0, 0.85, 1.0, offen=True)
    [(b.teil(0.2), b.kasten(0.22, 0.55, 0.85, t * 0.75, 0.28, 0.98, STEINE, BRUCH, 0.03), b.kasten(0.3, 0.07, 0.92, t * 0.75, 0.58, 0.98, KANTE, QUADER, 0.02)) for t in (-1, 1)]
    [b.fass(x, z) for x, z in ((-1.15, 0.9), (-1.2, 1.2), (1.15, 0.85))]; b.saecke(1.15, 1.2, 4); b.kiste(-0.35, 1.2, 0.28); b.teil(0.8, 0.5); [b.dreh([[0.1, 0], [0.1, 0.35], [0.14, 0.37], [0.02, 0.46]], x, 1.33, -0.6, STEINE, BRUCH, 10) for x in (-0.35, 0.35)]; [busch(b, x, -1.1, 0.13, topf=False) for x in (-1.3, 1.3)]

@bau('burgverwaltung', 3, (2,))
def burgverwaltung(b, s, v):
    pflaster(b, 2.9, 6); stein(b, 2.15, 1.95, 1.65, 0, -0.45, giebel=1.05, quer=True, wand=HELL, ueber=0.05); [treppengiebel(b, 1.8, 1.2, t * 1.1, 2.15, -0.45, t * PI / 2) for t in (-1, 1)]; b.koerper(0.75, 2.75, 0.5, 0, 0.2, 0.5, 0.15, wand=HELL, wm=BRUCH); b.walm(0.75, 0.5, 0.75, 0, 2.95, 0.5, 0.12, 0.8, 0)
    b.tuer(0, 0.2, 0.76, w=0.42, h=0.85); b.fenster(0, 1.6, 0.76, 0, 0.28, 0.42, bogen=True); uhr(b, 0, 2.45, 0.76, 0, 0.21); [b.fenster(t * 0.72, y, 0.385, 0, 0.3, 0.42) for t in (-1, 1) for y in (0.95, 1.7)]; [b.fenster(x, y, -1.285, PI, 0.28, 0.4) for x in (-0.7, 0, 0.7) for y in (0.95, 1.7)]; [b.fenster(t * 1.085, y, -0.45, t * PI / 2, 0.28, 0.4) for t in (-1, 1) for y in (0.95, 1.7)]
    b.schornstein(0.65, 2.75, -0.75, 0.75, 0.12); b.teil(0.85, 0.35); [b.kasten(0.06, 0.95, 0.06, -0.98 + t * 0.3, 0.5, 1.15, BALKEN, HOLZ, 0.01) for t in (-1, 1)]; b.kasten(0.66, 0.45, 0.04, -0.98, 0.72, 1.15, 0x8a6a46, BRETT, 0.01); b.kasten(0.78, 0.05, 0.16, -0.98, 0.99, 1.15, BALKEN, HOLZ, 0.01); [b.kasten(0.15, 0.2, 0.008, -1.17 + i * 0.19, 0.72 + b.r(-0.03, 0.03), 1.175, 0xeae0c4, SACK, 0, rz=b.r(-0.06, 0.06)) for i in range(3)]  # Aushang
    bank(b, 0.95, 0.95, PI); busch(b, 0.42, 1.0); busch(b, -0.42, 1.0); b.banner(0.72, 2.25, 0.39, 0, 0.0001 + 0.2, 0.45)


# ---------- Türme ohne Mauer ----------
@bau('aussichtsturm', 2, (1,))
def aussichtsturm(b, s, v):
    b.hof(1.85, 0x857a6a, BRUCH); H = 4.4; q = lambda y: 0.72 - 0.24 * y / H
    for a in (-1, 1):
        for c in (-1, 1): b.teil(0.1); b.kasten(0.3, 0.3, 0.3, a * 0.72, 0.15, c * 0.72, STEINE, BRUCH, 0.03); b.teil(0.25); b.rohr([[a * 0.72, 0.1, c * 0.72, 0.075], [a * q(H), H, c * q(H), 0.06]], b.ton(0x6f5237, 0.08), HOLZ, 7)
    for i, (y0, y1) in enumerate(((0.35, 1.7), (1.7, 3.05), (3.05, 4.3))):
        for k in range(4):
            with b.bei(0, 0, 0, k * PI / 2): b.teil(0.35 + 0.1 * i, 0.5 if (i + k) % 3 == 1 else 0); b.stange(-q(y0), y0, q(y0), q(y1), y1, q(y1), 0.035, b.ton(0x7d5e3f, 0.1)); b.stange(q(y0), y0, q(y0) + 0.04, -q(y1), y1, q(y1) + 0.04, 0.035, b.ton(0x7d5e3f, 0.1)); b.kasten(2 * q(y1) + 0.1, 0.09, 0.09, 0, y1, q(y1), b.ton(0x6f5237, 0.1), HOLZ, 0.012)
    b.teil(0.6)
    for i in range(6 if b.fein else 1): n = 6 if b.fein else 1; b.kasten(1.5, 0.06, 1.5 / n - 0.015, 0, H, (i + 0.5 - n / 2) * 1.5 / n, b.ton(0x8a6a46, 0.12), BRETT, 0.01)
    for k in range(4):
        with b.bei(0, H, 0, k * PI / 2):
            for i in range(5 if b.fein else 2): n = 5 if b.fein else 2; b.teil(0.68, 0.4 if i == 1 else 0); b.kasten(1.42 / n - 0.015, 0.5, 0.045, (i + 0.5 - n / 2) * 1.42 / n, 0.29, 0.71, b.ton(0x86643f, 0.13), BRETT, 0.01)
            b.kasten(1.5, 0.05, 0.1, 0, 0.56, 0.71, BALKEN, HOLZ, 0.01); b.kasten(0.09, 1.25, 0.09, 0.68, 0.62, 0.68, BALKEN, HOLZ, 0.012)
    b.walm(1.4, 1.4, 0.8, 0, H + 1.22, 0, 0.2, 0.8, 0); [b.stange(t * 0.16, 0.05, 1.0, t * 0.16, H + 0.1, 0.62, 0.025, 0x7d5e3f) for t in (-1, 1)]; b.teil(0.6)
    for i in range(16 if b.fein else 6): n = 16 if b.fein else 6; y = 0.25 + i * (H - 0.3) / n; b.stange(-0.17, y, 1.0 - 0.38 * y / H, 0.17, y, 1.0 - 0.38 * y / H, 0.016, 0x7d5e3f)
    b.dreh([[0.05, 0], [0.09, 0.06], [0.1, 0.14], [0.03, 0.16]], 0.35, H + 0.9, 0.35, 0xb08d4a, METALL, 10); b.fahne = [0, H + 2.0, 0, 0.8]; b.banner(-0.4, H + 0.5, 0.74, 0, 0.26, 0.7)

@bau('ballistenturm', 2, (2,))
def ballistenturm(b, s, v):
    b.hof(1.9, PFLASTER, QUADER); b.teil(0.05); b.kasten(1.72, 0.8, 1.72, 0, 0.2, 0, STEINE, BRUCH, 0.04); b.kasten(1.76, 0.07, 1.76, 0, 0.6, 0, KANTE, QUADER, 0.02); b.koerper(1.5, 1.95, 1.5, 0, 0.6, 0, 0.1, wand=STEINE, wm=BRUCH); kranz(b, 1.5, 1.5, 2.55, 0, 0, 0.26, 0.2)
    b.tuer(0, 0.6, 0.76, w=0.36, h=0.72, stufen=False); aussentreppe(b, 0, 0.78, 0.6, 3, w=0.42, t=0.07); [scharte(b, math.sin(a) * 0.75, 1.75, math.cos(a) * 0.75, a, 0.36) for a in (PI / 2, PI, -PI / 2)]; schild(b, 0, 1.75, 0.76, 0, 0.14)
    [b.stange(-0.55 + i * 0.05, 2.78, -0.5, -0.5 + i * 0.05, 3.35, -0.58, 0.014, 0x6d4a2e) for i in range(5)]; b.fahne = [0.62, 2.6, -0.62, 1.2]
    def balliste(q):
        q.dreh([[0.3, 0], [0.26, 0.06], [0.09, 0.1], [0.08, 0.42]], 0, 0, 0, 0x6b4e32, HOLZ, 12); q.kasten(0.16, 0.14, 1.35, 0, 0.5, 0.05, 0x7b5a39, HOLZ, 0.02); q.kasten(0.07, 0.05, 1.2, 0, 0.585, 0.1, 0x5b412b, HOLZ, 0.008); [q.kasten(0.09, 0.42, 0.14, t * 0.2, 0.55, 0.42, 0x5b412b, HOLZ, 0.015) for t in (-1, 1)]; [q.kasten(0.56, 0.06, 0.18, 0, y, 0.42, 0x3f4246, METALL, 0.01) for y in (0.35, 0.76)]
        for t in (-1, 1): q.rohr([[t * 0.2, 0.56, 0.44, 0.05], [t * 0.5, 0.57, 0.4, 0.042], [t * 0.82, 0.57, 0.22, 0.026]], 0x86623e, HOLZ, 7); q.stange(t * 0.81, 0.57, 0.22, 0, 0.6, -0.42, 0.009, 0xcdbb94, SACK); q.rad(0.13, t * 0.14, 0.5, -0.52, PI / 2, sp=4, dick=0.025)
        q.stange(0, 0.625, -0.42, 0, 0.625, 0.85, 0.02, 0xa98455); q.rohr([[0, 0.625, 0.83, 0.036], [0, 0.625, 1.0, 0.002]], 0x9a9ea3, METALL, 6)
    return [('pendel', 'y', (0, 2.76, 0), 0.35, balliste)]

# ---------- Burggraben und Zugbrücke: Einzelteile, das Spiel setzt sie zusammen ----------
def grabenrand(b):
    """Ufermauer an der Seite +z eines Feldes, Länge 1"""
    b.teil(0); b.kasten(1.0, 0.86, 0.13, 0, -0.29, 0.435, b.ton(STEINE, 0.04), BRUCH, 0.01); n = 3
    for i in range(n): b.kasten(1 / n - 0.012, 0.07, 0.2, (i + 0.5 - n / 2) / n, 0.16 + b.r(-0.008, 0.008), 0.43, b.ton(KANTE, 0.1), QUADER, 0.015)
def grabeneck(b): b.teil(0); b.kasten(0.24, 0.98, 0.24, 0, -0.27, 0, b.ton(STEINE, 0.05), BRUCH, 0.02); b.kasten(0.29, 0.07, 0.29, 0, 0.23, 0, KANTE, QUADER, 0.02)
def rahmen(b, L):
    x = L / 2 - 0.06; b.teil(0)
    for z in (-0.5, 0.5): b.kasten(L, 0.78, 0.16, 0, -0.32, z * 1.02, STEINE, BRUCH, 0.012); [b.kasten(L / 9 - 0.012, 0.05, 0.26, (i - 4) * L / 9, 0.055, z * 1.02, b.ton(KANTE, 0.1), QUADER, 0.012) for i in range(9)]
    for t in (-1, 1):
        b.kasten(0.34, 0.95, 0.4, t * x, 0.1, -0.72, STEINE, BRUCH, 0.03); b.kasten(0.4, 0.07, 0.46, t * x, 0.6, -0.72, KANTE, QUADER, 0.02); b.kasten(0.17, 1.55, 0.17, t * x, 1.3, -0.72, b.ton(0x6b4e32, 0.06), HOLZ, 0.018); b.stange(t * x, 0.75, -1.15, t * x, 1.75, -0.76, 0.05, 0x6b4e32); b.kasten(0.12, 0.5, 0.12, t * x, 0.1, -1.17, 0x6b4e32, HOLZ, 0.015); b.stange(t * x, 1.65, -0.72, t * (x - 0.4), 2.02, -0.72, 0.045, 0x6b4e32)
        b.kasten(0.24, 0.62, 0.24, t * x, 0.05, 0.62, STEINE, BRUCH, 0.03); b.kasten(0.3, 0.07, 0.3, t * x, 0.38, 0.62, KANTE, QUADER, 0.02)
    b.kasten(L + 0.28, 0.17, 0.2, 0, 2.1, -0.72, 0x5d432c, HOLZ, 0.02); [b.kasten(0.14, 0.1, 0.3, t * (x - 0.18), 1.95, -0.7, 0x3f4246, METALL, 0.01) for t in (-1, 1)]; [schild(b, t * L * 0.2, 2.1, -0.62, 0, 0.1) for t in (-1, 1)]
def klappe(b, L):
    """Bohlenklappe, Drehpunkt im Ursprung, Fläche nach +z"""
    w = L - 0.42; b.teil(0); n = 8; [b.kasten(w, 0.055, 1.24 / n - 0.012, 0, 0.03, (i + 0.5) * 1.24 / n, b.ton(0x86623e, 0.14), BRETT, 0.01) for i in range(n)]; [b.kasten(0.1, 0.07, 1.22, t * w * 0.42, -0.03, 0.62, 0x5d432c, HOLZ, 0.012) for t in (-1, 0, 1)]
    for z in (0.12, 1.12): b.kasten(w + 0.02, 0.016, 0.06, 0, 0.062, z, 0x3f4246, METALL, 0.004)
    [b.rohr([[t * (w / 2 - 0.02) + 0.045 * math.cos(a), 0.09 + 0.045 * math.sin(a), 1.2, 0.011] for a in np.linspace(0, 2 * PI, 11)], 0x3f4246, METALL, 5, False) for t in (-1, 1)]
def kette(b):
    """Kette der Länge 1 entlang +z; das Spiel streckt sie"""
    b.teil(0); n = 9; [b.kasten(0.045 if i % 2 else 0.018, 0.018 if i % 2 else 0.045, 1 / n * 1.15, 0, 0, (i + 0.5) / n, 0x45484c, METALL, 0.004) for i in range(n)]
def teile_graben(): yield 'stein_rand', grabenrand; yield 'stein_eck', grabeneck
def teile_zugbruecke():
    for L, k in ((3.0, 'gerade'), (4.243, 'schraeg')): yield f'stein_rahmen_{k}', lambda b, L=L: rahmen(b, L); yield f'klappe_{k}', lambda b, L=L: klappe(b, L)
    yield 'kette', kette
def wasser(b, L): b.teil(0); b.kasten(L, 0.02, 0.86, 0, 0.05, 0, 0x31504c, GLAS, 0)
def bild_graben(b):
    wasser(b, 2.86)
    for x in (-1, 0, 1):
        for r in (0, 2):
            with b.bei(x, 0, 0, r * PI / 2): grabenrand(b)
    for t in (-1, 1):
        with b.bei(t, 0, 0, t * PI / 2): grabenrand(b)
        for u in (-1, 1):
            with b.bei(t * 1.43, 0, u * 0.43): grabeneck(b)
def bild_zugbruecke(b):
    wasser(b, 3.0); rahmen(b, 3.0); a = 0.35
    b.stapel.append(b.stapel[-1] @ lib.lage(0, 0.08, -0.62, -a)); klappe(b, 3.0); b.stapel.pop()
    y, z = 0.08 + math.sin(a) * 1.2, -0.62 + math.cos(a) * 1.2; [b.stange(t * 1.27, 1.85, -0.7, t * 1.27, y, z, 0.022, 0x45484c, METALL) for t in (-1, 1)]
TEILE = {'graben': (teile_graben, bild_graben), 'zugbruecke': (teile_zugbruecke, bild_zugbruecke)}


main()
