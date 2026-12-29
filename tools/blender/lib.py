"""Gemeinsame Werkzeuge der Blender-Pipeline: Netzbau, Material, Verschattung, Detailstufen, Export, Vorschau.

Alle Maße stehen in Spielkoordinaten (y oben, Blick nach +z); erst beim Anlegen des Netzes wird nach Blender (z oben) gedreht.
"""
import bpy, bmesh, math, os, sys, json, time
import numpy as np

WURZEL = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
MODELLE = os.path.join(WURZEL, 'public', 'assets', 'models')
QUELLEN = os.path.join(WURZEL, 'blender')
BILDER = os.path.join(WURZEL, 'previews')
# Reihenfolge wie OBJEKT in src/render/materialien.js; validate_assets.py vergleicht beide Listen
STOFFE = ['schlicht', 'stoff', 'wolle', 'leder', 'haut', 'metall', 'holz', 'haar', 'putz', 'ziegel', 'quader', 'bruchstein', 'ton', 'stroh', 'bretter', 'borke_eiche', 'borke_kiefer', 'borke_birke', 'fell', 'fels']
MASS = [0.6, 2.4, 1.8, 1.9, 1.6, 1.6, 1.1, 2.2, 0.42, 0.7, 0.55, 0.55, 0.9, 0.8, 0.75, 0.9, 0.8, 0.8, 1.3, 0.62]
RAU = [0.85, 0.92, 0.97, 0.62, 0.58, 0.36, 0.72, 0.62, 0.94, 0.9, 0.88, 0.92, 0.8, 0.98, 0.84, 0.95, 0.95, 0.8, 0.8, 0.93]
M = {n: i for i, n in enumerate(STOFFE)}
GLAS, TEAM = 20, (1.0, 0.0, 1.0)


def argumente():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def leer():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 24; s.cycles.use_denoising = True
    s.view_settings.view_transform = 'AgX'
    return s


def farbe(h):
    """0xrrggbb (sRGB) nach linear, wie THREE.Color"""
    if not isinstance(h, int): return tuple(h[:3])
    c = [((h >> k) & 255) / 255 for k in (16, 8, 0)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def rausch(p, q, s=0):
    """Weiches Rauschen in [-1, 1] aus überlagerten Wellen, für viele Punkte zugleich"""
    p = np.asarray(p, float) * q + s * 13.7; r = 0; a = 1
    for i in range(4):
        d = np.array([[1.0, 0.7, -0.5], [-0.6, 1.1, 0.8], [0.4, -0.9, 1.2]]) * (1.9 ** i)
        w = p @ d.T + i * 2.3 + s
        r = r + a * (np.sin(w[..., 0] + 1.7 * np.sin(w[..., 1])) * np.cos(w[..., 2] + 1.3 * np.sin(w[..., 0]))); a *= 0.5
    return r / 1.6


class Bau:
    """Sammelt Flächen mit Farbe und Stoff je Punkt. Jede Methode nimmt Spielkoordinaten."""

    def __init__(self, seed=1, fein=True):
        self.v, self.f, self.c, self.m, self.n = [], [], [], [], 0
        self.R = np.random.default_rng(seed); self.stapel = [np.eye(4)]; self.fein = fein

    # ---- Lage
    def bei(self, x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
        b = self
        class _:
            def __enter__(_s): b.stapel.append(b.stapel[-1] @ lage(x, y, z, rx, ry, rz, s))
            def __exit__(_s, *a): b.stapel.pop()
        return _()

    def r(self, a=0.0, b=1.0): return a + (b - a) * self.R.random()

    def ton(self, c, k=0.1):
        c = np.array(farbe(c)); f = 1 + (self.R.random() - 0.5) * 2 * k
        return tuple(np.clip(c * f * (1 + (self.R.random(3) - 0.5) * k * 0.6), 0, 1))

    # ---- Grundform
    def netz(self, v, f, c, m=0, glatt=True):
        v = np.asarray(v, float).reshape(-1, 3); T = self.stapel[-1]; w = v @ T[:3, :3].T + T[:3, 3]
        kipp = np.linalg.det(T[:3, :3]) < 0
        self.v.append(w); k = len(w)
        self.c.append(np.tile(farbe(c), (k, 1)) if np.ndim(farbe(c) if isinstance(c, int) else c) == 1 else np.asarray(c)[:, :3])
        if m == M['holz'] and k: e = np.ptp(w, axis=0); m = m + (32 if e[1] >= max(e[0], e[2]) else 64 if e[2] > e[0] else 0)
        self.m.append(np.full(k, m, float) if np.ndim(m) == 0 else np.asarray(m, float))
        o = self.n; self.f += [tuple(o + i for i in (q[::-1] if kipp else q)) for q in f]; self.n += k
        return self

    def kasten(self, w, h, d, x, y, z, c, m=0, fase=0.02, rx=0, ry=0, rz=0, krumm=0.0, teil=None):
        """Kasten mit gebrochenen Kanten, auf Wunsch unterteilt und leicht unregelmäßig (Balken, Quader)"""
        a = np.array([w, h, d]) / 2; fase = min(fase, *(a * 0.8))
        if not self.fein or fase < 0.004:
            q = np.array([[i, j, k] for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]) * a
            F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
            V = q[np.array(F).reshape(-1)]; F = [tuple(range(i, i + 4)) for i in range(0, 24, 4)]
        else:
            V, F = _fase(a, fase, teil or (1, 1, 1))
        if krumm: V = V + np.stack([rausch(V + self.r(0, 50), 2.2, i) for i in range(3)], 1) * krumm
        with self.bei(x, y, z, ry, rx, rz): self.netz(V, F, c, m)
        return self

    def rohr(self, L, c, m=0, seg=7, zu=True):
        """Rohr entlang [x, y, z, Halbmesser] mit weicher Haut"""
        if not self.fein: seg = min(seg, 5)
        L = np.asarray(L, float); P = L[:, :3]; n = len(L); V = []; F = []
        T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9
        N = np.array([1., 0, 0]) if abs(T[0][1]) > 0.9 else np.array([0., 1, 0]); w = np.arange(seg) / seg * 2 * math.pi
        for i in range(n):
            N = N - T[i] * (N @ T[i]); N /= np.linalg.norm(N) + 1e-9; B = np.cross(T[i], N)
            V.append(P[i] + L[i, 3] * (np.cos(w)[:, None] * N + np.sin(w)[:, None] * B))
        V = np.concatenate(V)
        for i in range(n - 1):
            for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; F.append((a, b, b + seg, a + seg))
        if zu: F += [tuple(range(seg))[::-1], tuple((n - 1) * seg + k for k in range(seg))]
        return self.netz(V, F, c, m)

    def dreh(self, prof, x, y, z, c, m=0, seg=14, rx=0, ry=0, rz=0, unrund=0.0):
        """Drehkörper aus [[Halbmesser, Höhe], …] von unten nach oben"""
        if not self.fein: seg = max(5, int(seg * 0.55))
        V, F, n = [], [], len(prof); w = np.arange(seg) / seg * 2 * math.pi
        for r, h in prof: V.append(np.stack([np.sin(w) * r, np.full(seg, h), np.cos(w) * r], 1))
        V = np.concatenate(V)
        if unrund: V *= 1 + (rausch(V + self.r(0, 40), 2.0)[:, None] * unrund * np.array([1, 0, 1]))
        for i in range(n - 1):
            for k in range(seg): a, b = i * seg + k, i * seg + (k + 1) % seg; F.append((a, b, b + seg, a + seg))
        if prof[0][0] > 0.004: F.append(tuple(range(seg))[::-1])
        if prof[-1][0] > 0.004: F.append(tuple((n - 1) * seg + k for k in range(seg)))
        with self.bei(x, y, z, ry, rx, rz): self.netz(V, F, c, m)
        return self

    def flaeche(self, A, B, C, D, c, m=0, nu=1, nv=1, wob=0.0):
        """Viereck A→B unten, D→C oben, als Gitter, damit Verschattung und Verwitterung Punkte haben"""
        if not self.fein: nu, nv = max(1, nu // 3), max(1, nv // 3)
        A, B, C, D = (np.array(q, float) for q in (A, B, C, D)); u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); u, v = u.reshape(-1, 1), v.reshape(-1, 1)
        V = (A * (1 - u) + B * u) * (1 - v) + (D * (1 - u) + C * u) * v
        if wob: N = np.cross(B - A, D - A); V = V + N / (np.linalg.norm(N) + 1e-9) * (rausch(V, 1.6)[:, None] * wob * (4 * v * (1 - v)) ** 0.3)
        F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
        return self.netz(V, F, c, m)

    def fels(self, r, x, y, z, c, m=19, sy=0.75, stufe=3, schnitte=9, wild=0.34):
        """Brocken mit Bruchflächen: Ikosaeder, Rauschen, dann Ebenenschnitte"""
        V, F = ikosaeder(stufe if self.fein else max(1, stufe - 2)); s = self.r(0, 90); V = V * (0.86 + wild * rausch(V, 0.9, s)[:, None])
        for _ in range(schnitte):
            n = self.R.normal(size=3); n[1] = n[1] * 0.8 + 0.25; n /= np.linalg.norm(n); o = V @ n - self.r(0.58, 0.9); V = V - np.where(o > 0, o, 0)[:, None] * n * 0.94
        V = V + rausch(V, 5.5, s)[:, None] * V * 0.018
        with self.bei(x, y, z, self.r(0, 6.28)): self.netz(V * [r, r * sy, r], F, c, m)
        return self

    # ---- nach Blender
    def objekt(self, name, winkel=38):
        v = np.concatenate(self.v); c = np.concatenate(self.c); m = np.concatenate(self.m)
        me = bpy.data.meshes.new(name); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], self.f); me.update()
        punkte(me, 'Color', 'FLOAT_COLOR', np.concatenate([c, np.ones((len(c), 1))], 1)); punkte(me, '_MAT', 'FLOAT', m)
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        aktiv(o); bpy.ops.object.shade_auto_smooth(angle=math.radians(winkel)); mod = o.modifiers[-1]; bpy.ops.object.modifier_apply(modifier=mod.name)
        return o


def lage(x=0, y=0, z=0, rx=0, ry=0, rz=0, s=1):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    R = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    T = np.eye(4); T[:3, :3] = R @ np.diag(np.broadcast_to(np.asarray(s, float), 3)); T[:3, 3] = (x, y, z); return T


_iko = {}
def ikosaeder(stufe):
    if stufe not in _iko:
        b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=stufe, radius=1); _iko[stufe] = (np.array([q.co[:] for q in b.verts])[:, [0, 2, 1]] * [1, 1, -1], [tuple(q.index for q in f.verts) for f in b.faces]); b.free()
    return _iko[stufe]


_fasen = {}
def _fase(a, f, teil):
    """Quader über bmesh gefast und längs unterteilt"""
    k = (tuple(np.round(a, 4)), round(f, 4), teil)
    if k not in _fasen:
        b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
        for i, t in enumerate(teil):
            if t > 1:
                ax = [0, 2, 1][i]
                for j in range(1, t): n = [0, 0, 0]; n[ax] = 1; p = [0, 0, 0]; p[ax] = j / t - 0.5; bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=p, plane_no=n)
        for v in b.verts: v.co = (v.co.x * 2 * a[0], v.co.y * 2 * a[2], v.co.z * 2 * a[1])
        b.normal_update(); ed = [e for e in b.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.5]
        bmesh.ops.bevel(b, geom=ed, offset=f, segments=1, affect='EDGES'); b.verts.index_update()
        _fasen[k] = (np.array([[v.co.x, v.co.z, -v.co.y] for v in b.verts]), [tuple(v.index for v in q.verts) for q in b.faces]); b.free()
    V, F = _fasen[k]; return V.copy(), F


def punkte(me, name, typ, w):
    a = me.attributes.get(name) or me.attributes.new(name, typ, 'POINT'); w = np.asarray(w, np.float32)
    a.data.foreach_set({'FLOAT_COLOR': 'color', 'FLOAT': 'value', 'FLOAT_VECTOR': 'vector'}[typ], w.reshape(-1)); return a


def lese(me, name):
    a = me.attributes[name]; k = {'FLOAT_COLOR': ('color', 4), 'BYTE_COLOR': ('color', 4), 'FLOAT': ('value', 1), 'FLOAT_VECTOR': ('vector', 3)}[a.data_type]
    w = np.zeros(len(a.data) * k[1], np.float32); a.data.foreach_get(k[0], w); return w.reshape(-1, k[1]) if k[1] > 1 else w


def orte(me):
    w = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', w); w = w.reshape(-1, 3); return np.stack([w[:, 0], w[:, 2], -w[:, 1]], 1)


def richtungen(me):
    w = np.zeros(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('normal', w); w = w.reshape(-1, 3); return np.stack([w[:, 0], w[:, 2], -w[:, 1]], 1)


def aktiv(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; return o


def dreiecke(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)


def verschatte(o, weite=0.7, proben=48, boden=True, tief=0.85, andere=()):
    """Backt Umgebungsverschattung mit Cycles auf die Punkte und legt sie in Alpha der Farbe ab"""
    s = bpy.context.scene; me = o.data; alt = [(q, q.hide_render) for q in s.objects]
    for q, _ in alt: q.hide_render = q is not o and q not in andere
    if boden: bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0)); g = bpy.context.object
    leer_ = [m for m in me.materials]; me.materials.clear(); mt = bpy.data.materials.new('ao'); me.materials.append(mt)
    pa = me.attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.attributes.active_color = pa
    if s.world is None: s.world = bpy.data.worlds.new('w')
    s.world.light_settings.distance = weite; n = s.cycles.samples; s.cycles.samples = proben; aktiv(o)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); s.cycles.samples = n
    ao = np.clip(lese(me, 'AO')[:, 0], 0, 1) ** 0.85; me.attributes.remove(me.attributes['AO'])
    if boden: bpy.data.objects.remove(g)
    c = lese(me, 'Color'); c[:, 3] = 1 - tief * (1 - ao); punkte(me, 'Color', 'FLOAT_COLOR', c); me.attributes.active_color = me.attributes['Color']
    me.materials.clear(); bpy.data.materials.remove(mt)
    for m in leer_: me.materials.append(m)
    for q, h in alt: q.hide_render = h
    return ao


def verwittere(o, moos=0.0, schmutz=0.35, ruhig=()):
    """Schmutz in Fugen und am Fuß, ausgewaschene Kanten, Moos auf verschatteten Dächern und Nordseiten"""
    me = o.data; p, n, c, m = orte(me), richtungen(me), lese(me, 'Color'), lese(me, '_MAT'); ao = c[:, 3:4]; team = (c[:, 0] > 0.95) & (c[:, 2] > 0.95) & (c[:, 1] < 0.05); fest = team | (m > 19.5) & (m < 20.5)
    r = rausch(p, 1.3)[:, None]; k = np.clip((1 - ao) * 1.3 + 0.35 * r, 0, 1) * schmutz; f = c[:, :3] * (1 - k) + c[:, :3] * [0.42, 0.36, 0.27] * k
    f *= 1 + 0.16 * np.clip(r, -1, 1); unten = np.clip(1 - p[:, 1:2] / 0.5, 0, 1) * (0.5 + 0.5 * r) * schmutz; f = f * (1 - unten) + f * [0.5, 0.45, 0.34] * unten
    if moos:
        stein = np.isin(m.astype(int) % 32, [M['ton'], M['bruchstein'], M['quader'], M['stroh'], M['ziegel'], M['fels']])[:, None]; g = np.clip(n[:, 1:2] * 0.9 + 0.1, 0, 1) * np.clip(rausch(p, 2.1, 4)[:, None] * 1.6 + 0.1 - (ao - 0.7) * 1.2 - n[:, 2:3] * 0.35, 0, 1) * moos * stein
        f = f * (1 - g) + np.array([0.075, 0.10, 0.028]) * g
    c[:, :3] = np.where(fest[:, None], c[:, :3], np.clip(f, 0, 1)); punkte(me, 'Color', 'FLOAT_COLOR', c)


def stufe(o, ziel, name):
    """Vereinfachte Fassung über Blenders Kollaps-Verfahren"""
    k = o.copy(); k.data = o.data.copy(); k.name = name; bpy.context.scene.collection.objects.link(k); n = dreiecke(k)
    if ziel < n:
        mod = k.modifiers.new('d', 'DECIMATE'); mod.ratio = ziel / n; mod.use_collapse_triangulate = True; aktiv(k); bpy.ops.object.modifier_apply(modifier=mod.name)
    return k


# ---------- Vorschau ----------
_stoff = {}
def _bild(art, i):
    n = f'{art}_{STOFFE[i]}'
    if n in bpy.data.images: return bpy.data.images[n]
    if STOFFE[i] == 'fels':
        im = bpy.data.images.load(os.path.join(WURZEL, 'public', 'assets', 'textures', f'fels_{art}.webp')); im.name = n; im.pack()
        if art == 'n': im.colorspace_settings.name = 'Non-Color'
        return im
    k = f'_streifen_{art}'
    if k not in _stoff:
        im = bpy.data.images.load(os.path.join(WURZEL, 'public', 'grafik', f'objekt_{art}.webp')); w, h = im.size; d = np.zeros(w * h * 4, np.float32); im.pixels.foreach_get(d); _stoff[k] = d.reshape(h, w, 4)[::-1]; bpy.data.images.remove(im)
    d = _stoff[k]; w = d.shape[1]; q = d[i * w:(i + 1) * w][::-1].copy(); q[..., 3] = 1
    im = bpy.data.images.new(n, w, w); im.pixels.foreach_set(q.reshape(-1)); im.pack()
    if art == 'n': im.colorspace_settings.name = 'Non-Color'
    return im


def _mittel(k):
    if STOFFE[k] == 'fels': im = _bild('a', k); d = np.zeros(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(d); return float(d.reshape(-1, 4)[:, :3].mean()) ** 2.2
    q = _stoff['_streifen_a']; w = q.shape[1]; return float(q[k * w:(k + 1) * w, :, :3].mean()) ** 2.2


def material(i):
    """Principled-BSDF aus Bibliotheksbild (Kastenprojektion), Punktfarbe und Verschattung"""
    fa, k = divmod(int(i), 32); name = 'Glas' if k == GLAS else f'{STOFFE[k]}_{fa}'
    if name in bpy.data.materials: return bpy.data.materials[name]
    mt = bpy.data.materials.new(name); mt.use_nodes = True; t = mt.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; vc = N.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'
    if k == GLAS: b.inputs['Roughness'].default_value = 0.08; L.new(vc.outputs['Color'], b.inputs['Base Color']); return mt
    ko = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); s = MASS[k]; mp.inputs['Scale'].default_value = (s, s, s)
    if fa == 1: mp.inputs['Rotation'].default_value = (0, math.pi / 2, 0)
    if fa == 2: mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
    L.new(ko.outputs['Object'], mp.inputs['Vector']); tex = N.new('ShaderNodeTexImage'); tex.image = _bild('a', k); tex.projection = 'BOX'; tex.projection_blend = 0.1; L.new(mp.outputs[0], tex.inputs[0])
    mittel = _mittel(k)
    mu = N.new('ShaderNodeVectorMath'); mu.operation = 'MULTIPLY'; L.new(tex.outputs[0], mu.inputs[0]); L.new(vc.outputs['Color'], mu.inputs[1]); sc = N.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; L.new(mu.outputs[0], sc.inputs[0])
    mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; mm.inputs[1].default_value = 1 / max(0.05, mittel); L.new(vc.outputs['Alpha'], mm.inputs[0]); L.new(mm.outputs[0], sc.inputs['Scale']); L.new(sc.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = RAU[k]; b.inputs['Metallic'].default_value = 0.9 if k == 5 else 0
    nt = N.new('ShaderNodeTexImage'); nt.image = _bild('n', k); nt.projection = 'BOX'; L.new(mp.outputs[0], nt.inputs[0]); se = N.new('ShaderNodeSeparateColor'); L.new(nt.outputs[0], se.inputs[0]); bu = N.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.35; bu.inputs['Distance'].default_value = 0.03; L.new(se.outputs[2], bu.inputs['Height']); L.new(bu.outputs[0], b.inputs['Normal'])
    return mt


def bekleide(o):
    """Weist jeder Fläche das Material ihres Stoffes zu"""
    me = o.data; m = np.rint(lese(me, '_MAT')).astype(int); me.materials.clear(); L = {}
    ix = np.zeros(len(me.polygons), np.int32)
    for p in me.polygons:
        k = int(m[p.vertices[0]])
        if k not in L: L[k] = len(L); me.materials.append(material(k))
        ix[p.index] = L[k]
    me.polygons.foreach_set('material_index', ix); me.update()


def studio(boden=0x6f7a4a):
    s = bpy.context.scene
    if s.world is None: s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.55, 0.68, 0.9, 1); bg.inputs[1].default_value = 0.55
    for n, rot, e, col in (('Sonne', (0.85, 0.15, 0.7), 3.6, (1, 0.93, 0.8)), ('Gegenlicht', (-1.0, 0.2, 0.6), 0.7, (0.7, 0.8, 1))):
        l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.angle = 0.03; l.color = col; o = bpy.data.objects.new(n, l); o.rotation_euler = rot; s.collection.objects.link(o)
    if boden is not None:
        bpy.ops.mesh.primitive_plane_add(size=80); g = bpy.context.object; g.name = 'Boden'; mt = bpy.data.materials.new('Boden'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (*farbe(boden), 1); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; g.data.materials.append(mt)
    c = bpy.data.objects.new('Kamera', bpy.data.cameras.new('Kamera')); s.collection.objects.link(c); s.camera = c; return c


def schau(ziel, abstand, yaw, neig, pfad, w=560, h=560, linse=60):
    """Rendert einen Blick auf ziel (Spielkoordinaten); yaw 0 = Vorderseite"""
    from mathutils import Vector
    s = bpy.context.scene; c = s.camera; t = Vector((ziel[0], -ziel[2], ziel[1])); d = Vector((math.sin(yaw) * math.cos(neig), -math.cos(yaw) * math.cos(neig), math.sin(neig))); c.location = t + d * abstand; c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); c.data.lens = linse
    s.render.resolution_x, s.render.resolution_y = w, h; s.render.filepath = pfad; s.render.image_settings.file_format = 'JPEG' if pfad.endswith('.jpg') else 'PNG'; s.render.image_settings.quality = 88
    os.makedirs(os.path.dirname(pfad), exist_ok=True); bpy.ops.render.render(write_still=True); return pfad


def tafel(pfade, ziel, spalten):
    """Fügt Einzelbilder zu einer Tafel zusammen und löscht die Einzelbilder"""
    B = []
    for p in pfade: i = bpy.data.images.load(p); w, h = i.size; d = np.zeros(w * h * 4, np.float32); i.pixels.foreach_get(d); B.append(d.reshape(h, w, 4)); bpy.data.images.remove(i); os.remove(p)
    while len(B) % spalten: B.append(np.ones_like(B[0]))
    R = [np.concatenate(B[i:i + spalten], 1) for i in range(0, len(B), spalten)]; d = np.concatenate(R[::-1], 0); im = bpy.data.images.new('tafel', d.shape[1], d.shape[0]); im.pixels.foreach_set(d.reshape(-1)); im.filepath_raw = ziel; im.file_format = 'JPEG'; os.makedirs(os.path.dirname(ziel), exist_ok=True); im.save(quality=86); bpy.data.images.remove(im)


# ---------- Ausgabe ----------
def ausgeben(objekte, pfad, anim=False, attribute=True):
    """Schreibt die Objekte als GLB mit Meshopt-Kompression"""
    os.makedirs(os.path.dirname(pfad), exist_ok=True); bpy.ops.object.select_all(action='DESELECT'); alt = {}
    for o in objekte:
        o.select_set(True)
        if o.type == 'MESH': alt[o.name] = ([m for m in o.data.materials], np.array([p.material_index for p in o.data.polygons], np.int32)); o.data.materials.clear(); o.data.attributes.active_color = o.data.attributes.get('Color')
    bpy.context.view_layer.objects.active = objekte[0]
    bpy.ops.export_scene.gltf(filepath=pfad, export_format='GLB', use_selection=True, export_apply=False, export_animations=anim, export_attributes=attribute, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_materials='NONE', export_extras=True, export_meshopt_compression_enable=True, export_yup=True)
    for o in objekte:
        if o.name in alt and alt[o.name][0]:
            for m in alt[o.name][0]: o.data.materials.append(m)
            o.data.polygons.foreach_set('material_index', alt[o.name][1])
    return os.path.getsize(pfad)


def sichern(pfad):
    os.makedirs(os.path.dirname(pfad), exist_ok=True); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=pfad, compress=False, copy=True)  # build.mjs entfernt eigene Pfade und packt


def melden(typ, name, **k):
    """Eintrag für das Manifest; build.mjs sammelt die Zeilen ein"""
    print('ASSET ' + json.dumps({'typ': typ, 'name': name, **k}, ensure_ascii=False), flush=True)
