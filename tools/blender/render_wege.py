"""Bilder der Straßenwerkzeuge für das Bauverzeichnis: Entfernen, Feldweg, Pflasterstraße.

Aufruf: blender -b --factory-startup -P tools/blender/render_wege.py
Kamera und Licht stammen aus render_icons.py, die Stücke sind hier modelliert.
"""
import os, sys, math
_dort = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _dort)
exec(compile(open(os.path.join(_dort, 'render_icons.py'), encoding='utf8').read().split('\nKOHLE_M')[0], os.path.join(_dort, 'render_icons.py'), 'exec'))
from haus import M, BRUCH
WEICH, ERDE = M['wolle'], M['schlicht']


def mitte(z): return 0.16 * math.sin(z * 2.3)
def boden(b):
    """Rasenstück mit einer flachen Mulde für den Weg"""
    b.teil(0); b.kasten(2.0, 0.3, 2.0, 0, -0.16, 0, 0x6d5a41, ERDE, 0.04); b.teil(0.2)
    for t in (-1, 1):
        for i in range(10): z = -0.9 + i * 0.2; b.kasten(0.98 - t * mitte(z) - 0.42, 0.06, 0.205, t * (1.0 - (0.98 - t * mitte(z) - 0.42) / 2), 0.02, z, b.ton(0x6d7d3f, 0.08), WEICH, 0.012)
    b.teil(0.85, 0.3)
    for i in range(70):
        z, t = b.r(-0.93, 0.93), (-1, 1)[i % 2]; x = mitte(z) + t * b.r(0.5, 0.8)
        if abs(x) < 0.96: b.fels(b.r(0.035, 0.07), x, 0.06, z, b.ton(0x5d7534, 0.2), WEICH, 1.2, 1, 0)
def feldweg(b, bis=1.0):
    b.teil(0.3); n = 14
    for i in range(int(n * bis)): z = -0.93 + (i + 0.5) * 1.86 / n; b.kasten(0.86, 0.05, 1.9 / n, mitte(z), 0.01, z, b.ton(0x8a6f4c, 0.06), ERDE, 0.01)
    b.teil(0.25)
    for t in (-1, 1): [b.kasten(0.13, 0.02, 1.95 / n, mitte(-0.93 + (i + 0.5) * 1.86 / n) + t * 0.22, 0.032, -0.93 + (i + 0.5) * 1.86 / n, b.ton(0x5f4a32, 0.06), ERDE, 0.004) for i in range(int(n * bis))]
    b.teil(0.8, 0.3); [b.fels(b.r(0.02, 0.045), mitte(z) + b.r(-0.4, 0.4), 0.045, z, b.ton(0xa79d8d, 0.12), BRUCH, 0.7, 1, 3) for z in (b.r(-0.9, -0.9 + 1.8 * bis) for _ in range(26))]
def pflaster(b, bis=1.0):
    b.teil(0.1); [b.kasten(0.92, 0.04, 0.2, mitte(-0.9 + i * 0.2), 0.0, -0.9 + i * 0.2, 0x57503f, ERDE, 0.004) for i in range(int(10 * bis))]; n = 13
    for i in range(int(n * bis)):
        z = -0.93 + (i + 0.5) * 1.86 / n
        for k in range(6): b.teil(0.55, 0.4); x = mitte(z) + (k - 2.5 + (0.25 if i % 2 else -0.25)) * 0.148; b.kasten(b.r(0.118, 0.136), 0.09, b.r(0.112, 0.128), x, 0.03 + b.r(-0.006, 0.01), z, b.ton(0xa39a87, 0.14), QUADER, 0.026, ry=b.r(-0.06, 0.06))
    for t in (-1, 1): [(b.teil(0.6, 0.4), b.kasten(0.09, 0.13, 0.24, mitte(z) + t * 0.5, 0.045, z, b.ton(0xbdb39d, 0.08), QUADER, 0.02)) for z in (-0.9 + i * 0.26 for i in range(int(8 * bis)))]
def entfernen(b):
    pflaster(b, 0.5); b.teil(0.4); b.fels(0.3, 0.05, 0.02, 0.5, 0x5f4a32, ERDE, 0.35, 3, 0); b.teil(0.75, 0.4)
    for x, z in ((-0.35, 0.3), (0.42, 0.35), (-0.25, 0.75), (0.5, 0.75), (0.2, 0.28)): b.kasten(0.13, 0.09, 0.12, x, 0.08, z, b.ton(0xa39a87, 0.14), QUADER, 0.026, ry=b.r(0, 3), rx=b.r(-0.4, 0.4))
    b.teil(0.8, 0.5); b.rohr([[0.05, 0.1, 0.5, 0.034], [0.3, 1.15, 0.2, 0.03]], 0x86643f, HOLZ, 9); b.rohr([[-0.16, 1.03, 0.34, 0.012], [0.08, 1.16, 0.26, 0.04], [0.3, 1.17, 0.2, 0.052], [0.52, 1.1, 0.12, 0.04], [0.74, 0.92, 0.02, 0.012]], 0x8d9094, METALL, 9)


for name, teile in (('weg0', (boden, entfernen)), ('weg1', (boden, feldweg)), ('weg2', (boden, pflaster))):
    lib.leer(); b = Haus(11, True, 1)
    for f in teile: f(b)
    o = b.objekt(name); lib.verschatte(o, 0.6, 24, boden=False); lib.bekleide(o); lib.studio(None)
    lib.melden('bild', 'gebaeude/' + name, bytes=aufnahme(o, os.path.join(lib.WURZEL, 'public', 'assets', 'icons', 'gebaeude', name + '.webp'), 176))
