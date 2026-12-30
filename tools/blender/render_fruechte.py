"""Bilder der Feldfrüchte für das Auswahlfeld, aus denselben Formen wie auf dem Feld. Aufruf über build.mjs."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib
from mathutils import Vector
import generate_felder as F

def aufnahme(O, pfad, px=96, ab=0.0):
    s = bpy.context.scene; bpy.context.view_layer.update(); P = np.array([q.matrix_world @ v.co for q in O for v in q.data.vertices]); P = P[P[:, 2] >= P[:, 2].min() + (P[:, 2].max() - P[:, 2].min()) * ab]; m = Vector((P.min(0) + P.max(0)) / 2); d = Vector((0.48, -0.72, 0.5)).normalized(); c = s.camera; c.data.type = 'ORTHO'; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); c.location = m + d * 30
    R = np.array(c.rotation_euler.to_matrix()); q = (P - np.array(m)) @ R; lo, hi = q[:, :2].min(0), q[:, :2].max(0); c.data.ortho_scale = float((hi - lo).max()) * 1.04; k = (lo + hi) / 2; c.location += Vector(R[:, 0] * k[0] + R[:, 1] * k[1])
    s.render.film_transparent = True; s.cycles.samples = 24; s.cycles.use_denoising = True; s.render.resolution_x = s.render.resolution_y = px; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 88
    os.makedirs(os.path.dirname(pfad), exist_ok=True); s.render.filepath = pfad; bpy.ops.render.render(write_still=True); return os.path.getsize(pfad)

for i, n in enumerate(['weizen', 'roggen', 'gerste', 'mais', 'kartoffel', 'karotte', 'kohl', 'kuerbis', 'baumwolle', 'tabak', 'zucker', 'tee', 'kaffee', 'wein']):
    lib.leer(); korn = i < 3; o = F.baue(n, *((F.STREIFEN[n + '_r'][0], i + 40, 0.25) if korn else (F.ERNTE['garbe_' + n], i + 40)))[0]
    if korn: o.scale = (0.15, 0.7, 1); bpy.context.view_layer.update()
    mt = bpy.data.materials.new('Frucht'); mt.use_nodes = True; t = mt.node_tree; v = t.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'MULTIPLY'; mx.inputs[1].default_value = [(1.0, 0.68, 0.24), (0.8, 0.62, 0.34), (1.0, 0.86, 0.5)][i] if korn else (1, 1, 1); t.links.new(v.outputs['Color'], mx.inputs[0]); t.links.new(mx.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); t.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8; o.data.materials.clear(); o.data.materials.append(mt)
    for q in bpy.data.objects: q.hide_render = q != o
    lib.studio(None); lib.melden('bild', 'fruechte/' + n, bytes=aufnahme([o], os.path.join(lib.WURZEL, 'public', 'assets', 'icons', 'fruechte', n + '.webp'), ab=0.7 if korn else 0))
