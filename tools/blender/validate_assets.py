"""Prüft jede ausgelieferte GLB-Datei: lädt sie in Blender und sucht nach leeren, kaputten oder viel zu großen Netzen.
Die Stoffliste muss mit src/render/materialien.js übereinstimmen, alle Dateien des Manifests müssen da sein."""
import os, sys, json, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, lib

F = []; gesamt = [0, 0, 0]
js = open(os.path.join(lib.WURZEL, 'src', 'render', 'materialien.js'), encoding='utf8').read(); fehlt = [s for s in lib.STOFFE if not re.search(r"\b" + s + r"\b", js)]
if fehlt: F.append('Stoffe fehlen im Spiel: ' + ', '.join(fehlt))
man = json.load(open(os.path.join(lib.WURZEL, 'ASSET_MANIFEST.json'), encoding='utf8')); soll = {d['pfad']: d['bytes'] for a in man['auftraege'].values() for d in a['dateien']}
for p, b in soll.items():
    q = os.path.join(lib.WURZEL, p)
    if not os.path.exists(q): F.append('fehlt: ' + p)
    elif os.path.getsize(q) != b: F.append('passt nicht zum Manifest: ' + p)
for w, _, D in os.walk(os.path.join(lib.WURZEL, 'public', 'assets')):
    for d in D:
        p = os.path.relpath(os.path.join(w, d), lib.WURZEL).replace('\\', '/')
        if p not in soll: F.append('nicht im Manifest: ' + p)
        if not d.endswith('.glb'): continue
        lib.leer(); bpy.ops.import_scene.gltf(filepath=os.path.join(w, d), disable_bone_shape=True); gesamt[0] += 1; N = [o for o in bpy.data.objects if o.type == 'MESH']
        if not N: F.append('kein Netz: ' + p)
        for o in N:
            me = o.data; v = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); t = lib.dreiecke(o); gesamt[1] += 1; gesamt[2] += t; wo = f'{p} / {o.name}'
            if not t or not np.isfinite(v).all(): F.append('leer oder ungültig: ' + wo); continue
            g = np.ptp(v.reshape(-1, 3), 0).max()
            if g < 0.02 or g > 40: F.append(f'Größe {g:.2f}: {wo}')
            if t > 40000: F.append(f'{t} Dreiecke: {wo}')
            a = np.zeros(len(me.polygons), np.float32); me.polygons.foreach_get('area', a); leer = float((a < 1e-10).mean())
            if leer > 0.02: F.append(f'{leer:.0%} entartete Flächen: {wo}')
            if not me.color_attributes: F.append('ohne Farben: ' + wo)
            if '/figuren/' in p:
                lose = sum(1 for q in me.vertices if abs(sum(g.weight for g in q.groups) - 1) > 0.02)
                if lose or not o.vertex_groups: F.append(f'{lose} Punkte ohne volles Hautgewicht: {wo}')
for f in F: print('FEHLER ' + f)
print(f'PRUEF {gesamt[0]} GLB, {gesamt[1]} Netze, {gesamt[2]} Dreiecke, {len(F)} Fehler', flush=True)
if F: raise SystemExit(1)
