"""Bilder für die Oberfläche: freigestellte WebP von Gebäuden (aus ihrer Quelldatei) und Waren (hier modelliert).

Aufruf: blender -b --factory-startup -P tools/blender/render_icons.py -- gebaeude <name> … | waren      <name> darf auch <bild>=<quelldatei>:<stil> sein
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from mathutils import Vector
from haus import Haus, HOLZ, BRETT, METALL, SACK, QUADER, EISEN, KOHLE

PI = math.pi


def aufnahme(o, pfad, px, dazu=()):
    """Passt eine parallele Kamera genau auf das Objekt an und rendert ohne Hintergrund"""
    s = bpy.context.scene; bpy.context.view_layer.update(); P = np.array([q.matrix_world @ v.co for q in (o, *dazu) for v in q.data.vertices])
    m = Vector((P.min(0) + P.max(0)) / 2); d = Vector((math.sin(0.6) * 0.86, -math.cos(0.6) * 0.86, 0.5)).normalized(); c = s.camera; c.data.type = 'ORTHO'; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); c.location = m + d * 30
    R = np.array(c.rotation_euler.to_matrix()); q = (P - np.array(m)) @ R; lo, hi = q[:, :2].min(0), q[:, :2].max(0); c.data.ortho_scale = float((hi - lo).max()) * 1.05; k = (lo + hi) / 2; c.location += Vector(R[:, 0] * k[0] + R[:, 1] * k[1])
    s.render.film_transparent = True; s.cycles.samples = 32; s.cycles.use_denoising = True; s.render.resolution_x = s.render.resolution_y = px; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 88
    os.makedirs(os.path.dirname(pfad), exist_ok=True); s.render.filepath = pfad; bpy.ops.render.render(write_still=True); return os.path.getsize(pfad)


def gebaeude(name):
    name, _, q = name.partition('='); quelle, _, st = q.partition(':'); quelle = quelle or name
    bpy.ops.wm.open_mainfile(filepath=os.path.join(lib.QUELLEN, 'buildings', quelle + '.blend')); s = bpy.context.scene; st = st or min(o.name.split('_')[0] for o in bpy.data.objects if o.name.endswith('_a')); haupt = bpy.data.objects[st + '_a']
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = not o.name.startswith(st + '_t')
    # Der Unterbau unter der Hofplatte wird in einer Schnittkopie weggelassen
    ko = haupt.copy(); ko.data = haupt.data.copy(); s.collection.objects.link(ko); ko.hide_render = False; F = ko.data.attributes['Color'].data; c = np.empty(len(F) * 4, np.float32); F.foreach_get('color', c); c = c.reshape(-1, 4); c[(c[:, 0] > 0.95) & (c[:, 2] > 0.95) & (c[:, 1] < 0.05), :3] = (0.03, 0.09, 0.36); F.foreach_set('color', c.ravel()); lib.aktiv(ko); # Banner blau statt Platzhalter
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bisect(plane_co=(0, 0, -0.06), plane_no=(0, 0, 1), clear_inner=True); bpy.ops.object.mode_set(mode='OBJECT')
    lib.melden('bild', 'gebaeude/' + name, bytes=aufnahme(ko, os.path.join(lib.WURZEL, 'public', 'assets', 'icons', 'gebaeude', name + '.webp'), 176, [o for o in bpy.data.objects if o.name.startswith(st + '_t')]))


# ---------- Waren ----------
def aehre(b, x, z, h, nx=0.0):
    b.rohr([[x, 0, z, 0.012], [x + nx * 0.5, h * 0.6, z, 0.011], [x + nx, h, z, 0.009]], 0xd2ae5a, SACK, 5)
    for i in range(5):
        for t in (-1, 1): b.dreh([[0.002, 0], [0.026, 0.03], [0.02, 0.07], [0.002, 0.1]], x + nx * (0.8 + i * 0.06) + t * 0.022, h * (0.82 + i * 0.07), z, 0xe0b548, SACK, 6, rz=-t * 0.45)
def tuch(b, y, c, w=0.62, d=0.42): b.kasten(w, 0.085, d, 0, y, 0, c, SACK, 0.035); b.kasten(w * 0.98, 0.03, d * 0.9, 0.01, y + 0.045, 0.01, c, SACK, 0.012)
def rolle(b, x, y, z, c, h=0.4): b.dreh([[0.1, 0], [0.1, 0.03], [0.035, 0.04]], x, y, z, 0x94714a, HOLZ, 12); b.dreh([[0.05, 0.035], [0.12, 0.08], [0.13, h * 0.5], [0.12, h - 0.08], [0.05, h - 0.035]], x, y, z, c, SACK, 14); b.dreh([[0.035, h - 0.04], [0.1, h - 0.03], [0.1, h], [0.002, h]], x, y, z, 0x94714a, HOLZ, 12)
def barren(b, x, y, z, c, ry=0):
    with b.bei(x, y, z, ry): b.kasten(0.5, 0.13, 0.19, 0, 0.065, 0, c, METALL, 0.03)
def brocken(b, c, m, n=9, glanz=None):
    for i in range(n): a = i * 2.4; d = 0.05 + 0.24 * (i / n) ** 0.5; b.fels(0.13 - i * 0.004, math.cos(a) * d, 0.09 + (0.17 if i < 3 else 0), math.sin(a) * d, glanz if glanz and i % 3 == 1 else b.ton(c, 0.15), m, 0.85, 1, 3)


def grain(b): [aehre(b, (i - 3) * 0.035, (i % 2) * 0.05, 0.62 + 0.05 * (i % 3), (i - 3) * 0.06) for i in range(7)]; b.dreh([[0.12, 0], [0.13, 0.05]], 0, 0.24, 0.02, 0x8b5a2b, SACK, 12)
def flour(b): b.sack(0, 0, 0, 0xefe6d2); b.sack(0.24, 0.05, 0, 0xe9dfc8); b.haufen(0.1, 0.27, 0.13, 0.08, 0xfaf5e8, SACK)
def bread(b): b.dreh([[0.002, 0], [0.24, 0.02], [0.27, 0.09], [0.2, 0.19], [0.002, 0.24]], 0, 0, 0, 0xb9793a, SACK, 18, unrund=0.03); [b.kasten(0.3, 0.02, 0.03, 0, 0.225, t * 0.08, 0xe6c48c, SACK, 0.008) for t in (-1, 0, 1)]
def stone(b): b.kasten(0.44, 0.24, 0.28, -0.05, 0.12, 0, 0xb9b09c, QUADER, 0.025); b.kasten(0.36, 0.22, 0.26, 0.06, 0.35, 0.01, 0xaaa08c, QUADER, 0.025); b.kasten(0.24, 0.2, 0.22, 0.32, 0.1, 0.2, 0xc4bba6, QUADER, 0.025)
def planks(b): b.bretter(0, 0, 0.0, 4, 1.0)
def furniture(b):
    for x in (-1, 1):
        for z in (-1, 1): b.rohr([[x * 0.17, 0, z * 0.16, 0.024], [x * 0.16, 0.36, z * 0.15, 0.03]], 0x6b4326, HOLZ, 8)
    b.kasten(0.42, 0.05, 0.4, 0, 0.38, 0, 0x7a4d2a, HOLZ, 0.015); b.kasten(0.36, 0.05, 0.34, 0, 0.425, 0.01, 0x8b2f2a, SACK, 0.02); [b.rohr([[x * 0.17, 0.38, -0.17, 0.026], [x * 0.17, 0.92, -0.22, 0.02]], 0x6b4326, HOLZ, 8) for x in (-1, 1)]; b.kasten(0.38, 0.11, 0.035, 0, 0.88, -0.215, 0x7a4d2a, HOLZ, 0.012); b.kasten(0.24, 0.32, 0.03, 0, 0.66, -0.2, 0x8b2f2a, SACK, 0.012)
def wool(b): [b.kugel(0.15 + 0.03 * (i % 3), math.cos(i * 1.26) * 0.17 * (i > 0), 0.14 + (0.14 if i == 0 else 0), math.sin(i * 1.26) * 0.17 * (i > 0), 0xefe9da, SACK) for i in range(6)]
def yarn(b): rolle(b, -0.15, 0, 0, 0xb5452f); rolle(b, 0.15, 0, -0.02, 0x3d6d94); rolle(b, 0.02, 0, 0.24, 0xd9a83c, 0.34)
def cloth(b): tuch(b, 0.045, 0x2f5a7d); tuch(b, 0.135, 0x8a2f35); tuch(b, 0.225, 0xd3b065); tuch(b, 0.315, 0x3f6b4a)
def clothes(b):
    b.dreh([[0.26, 0], [0.2, 0.3], [0.17, 0.46], [0.2, 0.66], [0.1, 0.74], [0.075, 0.78]], 0, 0, 0, 0x7b2f3a, SACK, 18); [b.rohr([[t * 0.17, 0.66, 0, 0.075], [t * 0.31, 0.44, 0.03, 0.065], [t * 0.3, 0.26, 0.1, 0.06]], 0x6d2933, SACK, 9) for t in (-1, 1)]; b.dreh([[0.18, 0.44], [0.183, 0.5]], 0, 0, 0, 0x3a2417, SACK, 16); [b.kugel(0.017, 0, 0.53 + i * 0.055, 0.19 - i * 0.012, 0xe0b548, METALL) for i in range(3)]; b.dreh([[0.1, 0.7], [0.115, 0.78], [0.06, 0.79]], 0, 0, 0, 0xf0e8d6, SACK, 12)
def beer(b): b.fass(0, 0, 0.52, 0.23, 0); b.dreh([[0.075, 0], [0.085, 0.17], [0.075, 0.175]], 0.26, 0, 0.2, 0x9a7044, HOLZ, 12); b.dreh([[0.002, 0.2], [0.05, 0.21], [0.085, 0.175]], 0.26, 0, 0.2, 0xfaf3e0, SACK, 12)
def ore(b): brocken(b, 0x8d5237, QUADER, 9, 0xb9713f)
def coal(b): brocken(b, 0x1d1c1e, KOHLE_M, 10)
def iron(b): barren(b, 0, 0, -0.13, 0x6b6e72); barren(b, 0, 0, 0.13, 0x74777b); barren(b, 0, 0.13, 0, 0x7d8084, 0.15)
def tools(b):
    with b.bei(0, 0.1, 0, 0.5): b.rohr([[-0.42, 0, 0, 0.026], [0.36, 0, 0, 0.03]], 0x8b6238, HOLZ, 8); b.kasten(0.13, 0.13, 0.36, 0.38, 0, 0, 0x7d8186, METALL, 0.02)
    with b.bei(0, 0.17, 0, -0.55): b.rohr([[-0.42, 0, 0, 0.022], [0.36, 0, 0, 0.026]], 0x9a7044, HOLZ, 8); b.netz([(0.28, 0.02, 0.02), (0.42, 0.02, 0.02), (0.5, 0, 0.27), (0.2, 0, 0.27), (0.28, -0.03, 0.02), (0.42, -0.03, 0.02)], [(0, 3, 2, 1), (4, 5, 2, 3), (0, 1, 5, 4), (0, 4, 3), (1, 2, 5)], 0x989ca1, METALL)
def steel(b):
    for x, y in ((-0.14, 0), (0.14, 0), (0, 0.24)): b.kasten(0.2, 0.035, 0.9, x, y + 0.02, 0, 0x9aa3ab, METALL, 0.008); b.kasten(0.04, 0.17, 0.9, x, y + 0.115, 0, 0x8b949c, METALL, 0.006); b.kasten(0.2, 0.035, 0.9, x, y + 0.21, 0, 0x9aa3ab, METALL, 0.008)
def machines(b):
    for x, y, r, c in ((-0.12, 0.3, 0.27, 0x7d8186), (0.24, 0.5, 0.17, 0xb98a45)):
        with b.bei(x, y, 0): b.zahnrad(r, 14, 0.1, c)
    b.kasten(0.74, 0.08, 0.3, 0.04, 0.04, 0, 0x3f5a4c, METALL, 0.02)
def oil(b): b.dreh([[0.24, 0], [0.25, 0.02], [0.24, 0.04], [0.24, 0.22], [0.255, 0.235], [0.24, 0.25], [0.24, 0.45], [0.255, 0.465], [0.24, 0.48], [0.24, 0.68], [0.25, 0.7], [0.23, 0.7], [0.22, 0.68], [0.002, 0.68]], 0, 0, 0, 0x2b2a2c, METALL, 22); b.dreh([[0.035, 0], [0.035, 0.03], [0.002, 0.03]], 0.12, 0.68, 0.05, 0xb98a45, METALL, 10); b.dreh([[0.17, 0], [0.12, 0.012], [0.002, 0.014]], 0.3, 0, 0.26, 0x101010, METALL, 14, unrund=0.15)
def fuel(b): b.kasten(0.42, 0.52, 0.2, 0, 0.26, 0, 0xa3241d, METALL, 0.04); [b.rohr([[-0.16, 0.12, 0.105, 0.012], [0.16, 0.4, 0.105, 0.012]] if t else [[0.16, 0.12, 0.105, 0.012], [-0.16, 0.4, 0.105, 0.012]], 0x7d1a15, METALL, 6) for t in (0, 1)]; b.rohr([[-0.14, 0.52, 0, 0.022], [-0.12, 0.6, 0, 0.022], [0.06, 0.6, 0, 0.022], [0.08, 0.52, 0, 0.022]], 0x8a1d17, METALL, 8); b.rohr([[0.16, 0.5, 0, 0.035], [0.26, 0.62, 0, 0.026]], 0x3a3a3c, METALL, 8)
def cars(b):
    L = 0x1f3f63; b.kasten(0.34, 0.16, 0.44, 0, 0.27, 0.3, L, METALL, 0.05); b.kasten(0.44, 0.2, 0.62, 0, 0.27, -0.16, L, METALL, 0.04); b.kasten(0.42, 0.26, 0.42, 0, 0.48, -0.2, 0x26323a, METALL, 0.03); b.kasten(0.47, 0.035, 0.52, 0, 0.625, -0.2, 0x1a1a1c, METALL, 0.015); b.kasten(0.3, 0.19, 0.03, 0, 0.27, 0.53, 0xc9a052, METALL, 0.01)
    for t in (-1, 1):
        for z in (-0.32, 0.36): b.dreh([[0.002, -0.03], [0.1, -0.03], [0.16, -0.035], [0.165, 0], [0.16, 0.035], [0.1, 0.03], [0.002, 0.03]], t * 0.27, 0.165, z, 0x1c1b1b, METALL, 18, rz=PI / 2); b.dreh([[0.002, 0], [0.1, 0.004]], t * 0.27 + t * 0.034, 0.165, z, 0xc9a052, METALL, 14, rz=-t * PI / 2)
        b.dreh([[0.002, 0], [0.05, 0.0], [0.055, 0.03]], t * 0.17, 0.36, 0.52, 0xf5e7b0, METALL, 12, rx=PI / 2)


KOHLE_M = 19; WAREN = [grain, flour, bread, stone, planks, furniture, wool, yarn, cloth, clothes, beer, ore, coal, iron, tools, steel, machines, oil, fuel, cars]
A = lib.argumente()
if A[0] == 'gebaeude':
    for n in A[1:]: gebaeude(n)
else:
    for f in WAREN:
        lib.leer(); b = Haus(11, True, 1); b.teil(0); f(b); o = b.objekt(f.__name__); lib.verschatte(o, 0.6, 24, boden=False); lib.bekleide(o); lib.studio(None)
        lib.melden('bild', 'waren/' + f.__name__, bytes=aufnahme(o, os.path.join(lib.WURZEL, 'public', 'assets', 'icons', 'waren', f.__name__ + '.webp'), 80))
