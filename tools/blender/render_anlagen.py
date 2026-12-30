"""Bild und Vorschau von Anlagen mit Bäumen. Die Bäume werden aus blender/vegetation geladen, es sind dieselben wie im Wald.

Aufruf: blender -b --factory-startup -P tools/blender/render_anlagen.py -- <gebäude>=<x>:<z>:<art>:<größe>,… …
"""
import os, sys, math
_dort = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, _dort)
exec(compile(open(os.path.join(_dort, 'render_icons.py'), encoding='utf8').read().split('\n# ---------- Waren')[0], os.path.join(_dort, 'render_icons.py'), 'exec'))


def setze(plan):
    """Lädt je Baum die erste feine Gestalt seiner Art samt Laubmaterial"""
    L = []
    for i, q in enumerate(plan.split(',')):
        x, z, art, g = q.split(':'); x, z, g = float(x), float(z), float(g); name = f'{art}_{i % 5}_a'
        with bpy.data.libraries.load(os.path.join(lib.QUELLEN, 'vegetation', art + '.blend')) as (von, zu): zu.objects = [name]
        o = zu.objects[0]; bpy.context.scene.collection.objects.link(o); o.hide_render = False; o.location = (x, -z, 0); o.scale = (g, g, g); o.rotation_euler = (0, 0, i * 1.7); L.append(o)
    laub = os.path.join(lib.WURZEL, 'public', 'assets', 'textures', 'laub.webp')
    for b in bpy.data.images:
        if b.source == 'FILE' and not b.packed_file and not os.path.exists(bpy.path.abspath(b.filepath)): b.filepath = laub; b.reload()
    return L


for a in lib.argumente():
    name, _, plan = a.partition('='); bpy.ops.wm.open_mainfile(filepath=os.path.join(lib.QUELLEN, 'buildings', name + '.blend')); s = bpy.context.scene; st = min(o.name.split('_')[0] for o in bpy.data.objects if o.name.endswith('_a')); haupt = bpy.data.objects[st + '_a']
    for o in bpy.data.objects:
        if o.type == 'MESH': o.hide_render = o is not haupt
    haupt.location = (0, 0, 0); B = setze(plan); s.cycles.transparent_max_bounces = 12
    ko = haupt.copy(); ko.data = haupt.data.copy(); s.collection.objects.link(ko); lib.aktiv(ko); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bisect(plane_co=(0, 0, -0.06), plane_no=(0, 0, 1), clear_inner=True); bpy.ops.object.mode_set(mode='OBJECT')
    haupt.hide_render = True; lib.melden('bild', 'gebaeude/' + name, bytes=aufnahme(ko, os.path.join(lib.WURZEL, 'public', 'assets', 'icons', 'gebaeude', name + '.webp'), 176, B))
    for o in list(bpy.data.objects):
        if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
    s.render.film_transparent = False; lib.studio(); s.cycles.samples = 24; h = max((o.matrix_world @ v.co).z for o in B for v in o.data.vertices); w = max(ko.dimensions.x, 1.0)
    P = [lib.schau((0, h * 0.42, 0), max(w * 2.35, h * 2.1) * 1.55, 0.55 + j * math.pi / 2, 0.42, os.path.join(lib.BILDER, 'buildings', f'_{name}_{j}.png'), 340, 300, 68) for j in range(4)]; lib.tafel(P, os.path.join(lib.BILDER, 'buildings', name + '.jpg'), 4)
