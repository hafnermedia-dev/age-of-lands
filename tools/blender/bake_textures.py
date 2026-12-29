"""Rendert Laub- und Nadelzweige aus echten Blattnetzen in einen Atlas mit Alpha (4 × 2 Kacheln, Stiel unten Mitte)."""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
import lib
from lib import M

S = 512
def umriss(art):
    """Rechte Blatthälfte als (Breite, Länge); Länge 0…1"""
    if art == 'eiche': return [(0.02, 0), (0.07, 0.10), (0.17, 0.17), (0.13, 0.25), (0.25, 0.36), (0.18, 0.44), (0.31, 0.57), (0.21, 0.65), (0.26, 0.78), (0.14, 0.85), (0.13, 0.95), (0, 1)]
    if art == 'birke': return [(0.02, 0), (0.22, 0.10), (0.34, 0.24), (0.30, 0.36), (0.28, 0.38), (0.21, 0.55), (0.19, 0.57), (0.10, 0.78), (0, 1)]
    if art == 'ahorn': return [(0.02, 0), (0.16, 0.02), (0.36, -0.06), (0.30, 0.10), (0.52, 0.30), (0.40, 0.34), (0.44, 0.52), (0.20, 0.42), (0.17, 0.62), (0.24, 0.74), (0.10, 0.78), (0, 1)]
    return [(0.02, 0), (0.14, 0.10), (0.24, 0.26), (0.27, 0.45), (0.23, 0.64), (0.13, 0.84), (0, 1)]


class Zweig(lib.Bau):
    def blatt(self, p, w, L, art, c, roll=0.0, neig=0.0, hoch=0.0):
        """Blatt mit Mittelrippe, gewölbten Hälften und Farbverlauf; p in Bildebene, w = Richtung (0 = nach oben)"""
        U = umriss(art); V, F, C = [], [], []; c = np.array(c)
        for s in (-1, 1):
            o = len(V)
            for (b, y) in U: V += [(0, y, 0.0), (s * b * 0.55, y, 0.05), (s * b, y, 0.015 - 0.10 * b)]; C += [c * 1.55, c * 1.0, c * (0.78 if s < 0 else 0.92)]
            for i in range(len(U) - 1):
                for k in (0, 1): a = o + i * 3 + k; q = (a, a + 1, a + 4, a + 3); F.append(q if s > 0 else q[::-1])
        V = np.array(V) * L; V[:, 2] -= 0.35 * (V[:, 1] / L) ** 2 * L * 0.5
        cr, sr = math.cos(roll), math.sin(roll); V = V @ np.array([[cr, 0, sr], [0, 1, 0], [-sr, 0, cr]]); cn, sn = math.cos(neig), math.sin(neig); V = V @ np.array([[1, 0, 0], [0, cn, sn], [0, -sn, cn]]); cw, sw = math.cos(w), math.sin(w); V = V @ np.array([[cw, -sw, 0], [sw, cw, 0], [0, 0, 1]])
        return self.netz(V + [p[0], p[1], hoch], F, np.clip(np.array(C), 0, 1), M['schlicht'])

    def stiel(self, a, b, r0, r1, c, bg=0.0):
        a, b = np.array([*a, 0.0]), np.array([*b, 0.0]); q = np.array([b[1] - a[1], a[0] - b[0], 0]) * bg
        self.rohr([[*(a * (1 - t) + b * t + q * 4 * t * (1 - t)), r0 + (r1 - r0) * t] for t in np.linspace(0, 1, 6)], c, M['holz'], 6)

    def nadel(self, p, w, L, c, b=0.0052, hoch=0.0):
        d = np.array([math.sin(w), math.cos(w)]); s = np.array([d[1], -d[0]]) * b; z = hoch; c = np.array(c)
        self.netz([(*(p - s), z), (*(p + s), z), (*(p + d * L * 0.7 + s * 0.8), z + 0.02), (*(p + d * L), z + 0.02), (*(p + d * L * 0.7 - s * 0.8), z + 0.02)], [(0, 1, 2, 3, 4)], np.array([c * 0.8, c * 0.8, c, c * 1.35, c]), M['schlicht'])


def laubzweig(art, n, L, c, holz, seed, mehr=1.0):
    z = Zweig(seed); r = z.r; z.stiel((0, -0.02), (0.02, 0.86), 0.011, 0.004, holz, 0.03); T = [((0, 0.05), (0.02, 0.93))]
    for i in range(9):
        y = 0.12 + i * 0.085; s = -1 if i % 2 else 1; q = r(0.26, 0.36) * (1 - i * 0.05); a = r(0.62, 1.0); e = (s * q * math.sin(a) * 1.22, y + q * math.cos(a)); z.stiel((0.004, y), e, 0.006, 0.0025, holz, 0.05 * s); T.append(((0.004, y), e))
    for i in range(n):
        k = i / n; a, b = T[int(r(0, len(T)))]; t = r(0.22, 1.04) ** 0.75; p = np.array(a) * (1 - t) + np.array(b) * t; w = math.atan2(b[0] - a[0], b[1] - a[1]) + (1 if i % 2 else -1) * r(0.35, 1.25) * (1.1 - t * 0.6); f = np.array(c) * (0.55 + 0.75 * k) * r(0.82, 1.2) * np.array([r(0.85, 1.25), 1, r(0.8, 1.15)]); l = L * r(0.72, 1.12)
        e = p + np.array([math.sin(w), math.cos(w)]) * l; k2 = max(abs(e[0]) - 0.485, e[1] - 0.985, 0); z.blatt(p, w, max(0.02, l - k2 * 1.1), art, f, r(-0.7, 0.7), r(-0.55, 0.35), 0.02 + 0.2 * k)
    return z


def nadelzweig(art, seed):
    z = Zweig(seed); r = z.r; tanne = art == 'tanne'; holz = (0.075, 0.045, 0.025); z.stiel((0, -0.02), (0, 0.95), 0.012, 0.004, holz); n = 19
    c0 = np.array((0.020, 0.052, 0.018) if tanne else (0.026, 0.058, 0.014))
    for lage in range(2):
        for i in range(n):
            for s in (-1, 1):
                if lage and i % 3 == 1: continue
                y = 0.03 + i * 0.048 + r(-0.01, 0.01); q = (0.44 * (1 - (i / n) ** 1.5) + 0.04) * r(0.8, 1.05); a = 0.98 - i * 0.016; dx, dy = math.sin(a) * s, math.cos(a) * 0.72; m = max(3, int(q / 0.0085)); q = min(q, (0.965 - y) / dy)
                if not lage: z.stiel((0, y), (dx * q, y + dy * q), 0.005, 0.002, holz)
                for j in range(m):
                    t = (j + 1) / m; p = np.array([dx * q * t, y + dy * q * t]); w = math.atan2(dx, dy); f = c0 * (0.55 + 0.35 * lage + 0.85 * t ** 2) * r(0.8, 1.2) * np.array([1 + 0.5 * t ** 3, 1 + 0.25 * t ** 3, 1])
                    for u in (-1, 1): z.nadel(p, w + u * (r(1.0, 1.35) if tanne else r(0.45, 1.0)), min(r(0.030, 0.046) * (1 - t * 0.3), 0.49 - abs(p[0]) + 0.01), f, 0.0036, 0.03 * lage + 0.03 * t)
    for i in range(60): t = r(0, 1); z.nadel(np.array([0, 0.05 + 0.88 * t]), r(-0.9, 0.9), r(0.03, 0.045), c0 * r(0.8, 1.5), 0.0036, 0.08)
    return z


def kiefernzweig(seed):
    z = Zweig(seed); r = z.r; holz = (0.17, 0.085, 0.04); E = [(0, 0.10), (-0.15, 0.30), (0.15, 0.34), (-0.25, 0.52), (0.0, 0.55), (0.26, 0.54), (-0.12, 0.74), (0.13, 0.76), (0, 0.84)]; c = np.array((0.045, 0.082, 0.026))
    for e in E: z.stiel((0, -0.02), e, 0.010, 0.004, holz, 0.05 if e[0] > 0 else -0.05)
    for lage in range(3):
        for e in E:
            for i in range(80):
                w = r(-2.0, 2.0) + e[0] * 1.6; p = np.array(e) - np.array([math.sin(e[0] * 2), 1]) * r(-0.02, 0.09); L = r(0.10, 0.17); q = p + np.array([math.sin(w), math.cos(w)]) * L; L -= max(0, abs(q[0]) - 0.485, q[1] - 0.985, -q[1] + 0.005); z.nadel(p, w, max(0.02, L), c * (0.45 + 0.42 * lage) * r(0.75, 1.3), 0.0034, 0.05 * lage + r(0, 0.04))
    return z


def kahl(seed):
    z = Zweig(seed); r = z.r; h = (0.10, 0.075, 0.055); z.stiel((0, -0.02), (0.03, 0.96), 0.011, 0.002, h, 0.04)
    for i in range(12):
        y = 0.1 + i * 0.066; s = -1 if i % 2 else 1; q = r(0.25, 0.4) * (1 - i * 0.05); a = r(0.5, 0.9); e = np.array([s * q * math.sin(a), min(0.97, y + q * math.cos(a))]); z.stiel((0.01, y), e, 0.006, 0.0016, h, 0.06 * s)
        for k in range(3): t = r(0.3, 0.85); p = np.array([0.01, y]) * (1 - t) + e * t; w = a * s + r(-0.9, 0.9); z.stiel(p, np.clip(p + np.array([math.sin(w), math.cos(w)]) * r(0.06, 0.14), [-0.48, 0], [0.48, 0.98]), 0.0035, 0.0012, h)
    return z


def aufnahme(z, pfad):
    o = z.objekt('z', 60); s = bpy.context.scene; mt = bpy.data.materials.new('b'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; v = mt.node_tree.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Color'; mt.node_tree.links.new(v.outputs[0], b.inputs[0]); b.inputs['Roughness'].default_value = 0.75; b.inputs['Specular IOR Level'].default_value = 0.15; o.data.materials.append(mt)
    c = s.camera; c.data.type = 'ORTHO'; c.data.ortho_scale = 1.0; c.location = (0, -5, 0.5); c.rotation_euler = (math.pi / 2, 0, 0)
    s.render.filepath = pfad; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(pfad); d = np.zeros(S * S * 4, np.float32); i.pixels.foreach_get(d); bpy.data.images.remove(i); os.remove(pfad); bpy.data.objects.remove(o); return d.reshape(S, S, 4)


if __name__ == '__main__':
    s = lib.leer(); s.cycles.samples = 40; s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.resolution_x = s.render.resolution_y = S; s.render.image_settings.color_mode = 'RGBA'
    c = bpy.data.objects.new('K', bpy.data.cameras.new('K')); s.collection.objects.link(c); s.camera = c; s.world = bpy.data.worlds.new('w'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.75
    l = bpy.data.lights.new('S', 'SUN'); l.energy = 1.5; l.angle = 0.3; q = bpy.data.objects.new('S', l); q.rotation_euler = (0.9, 0.35, 0); s.collection.objects.link(q)
    K = [laubzweig('eiche', 58, 0.215, (0.060, 0.098, 0.022), (0.09, 0.06, 0.035), 3), laubzweig('birke', 95, 0.135, (0.088, 0.135, 0.028), (0.07, 0.04, 0.025), 5), laubzweig('buche', 72, 0.17, (0.052, 0.098, 0.021), (0.12, 0.09, 0.06), 7), laubzweig('ahorn', 46, 0.215, (0.070, 0.115, 0.024), (0.10, 0.07, 0.04), 9), nadelzweig('fichte', 11), nadelzweig('tanne', 13), kiefernzweig(15), kahl(17)]
    B = [aufnahme(z, os.path.join(lib.BILDER, f'_{i}.png')) for i, z in enumerate(K)]
    A = np.concatenate([np.concatenate(B[0:4], 1), np.concatenate(B[4:8], 1)], 0); im = bpy.data.images.new('laub', S * 4, S * 2, alpha=True); im.alpha_mode = 'STRAIGHT'; im.pixels.foreach_set(A.reshape(-1)); p = os.path.join(lib.WURZEL, 'public', 'assets', 'textures', 'laub.webp'); im.filepath_raw = p; im.file_format = 'WEBP'; im.save(quality=90)
    print('Deckung', [round(float((b[..., 3] > 0.5).mean()), 2) for b in B]); lib.melden('textur', 'laub', datei='public/assets/textures/laub.webp', bytes=os.path.getsize(p), groesse=[S * 4, S * 2])
