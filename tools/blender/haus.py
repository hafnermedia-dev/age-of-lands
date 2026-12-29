"""Gebäudebaukasten: Mauern, Fachwerk, Dächer, Fenster, Schornsteine und Hofgerät.

Jedes Teil trägt eine Bauphase (0 bis 1: erscheint beim Bau), eine Schadensschwelle (0 = bleibt immer, sonst fällt es ab diesem Schaden)
und eine Farbgruppe (1 Dach, 2 Wand, 3 Zierwerk), die das Spiel je Volk umfärbt. Vorderseite ist +z.
"""
import math, os, numpy as np, bpy, lib
from lib import M, Bau, TEAM, GLAS

HOLZ, PUTZ, ZIEGEL, QUADER, BRUCH, TON, STROH, BRETT, METALL, SACK = (M[k] for k in ('holz', 'putz', 'ziegel', 'quader', 'bruchstein', 'ton', 'stroh', 'bretter', 'metall', 'stoff'))
BALKEN, DUNKEL, STEIN, HELL, EISEN, KUPFER, KOHLE = 0x5f452e, 0x3a2b1e, 0x9a9184, 0xcbbfa8, 0x5a5c60, 0x6f9a86, 0x1b1a1a

# Baustile: 0 Blockbau, 1 Fachwerk, 2 Steinhaus, 3 Backstein, 4 Repräsentativbau
STIL = [
    dict(wand=0x9b7850, wm=BRETT, dach=0xb79d66, dm='stroh', sockel=BRUCH, sc=0x8d8578, zier=0x5f452e, fach=False),
    dict(wand=0xe4d6b8, wm=PUTZ, dach=0xa5523a, dm='ziegel', sockel=BRUCH, sc=0x968c7d, zier=0x5a412c, fach=True),
    dict(wand=0xd2c4a6, wm=PUTZ, dach=0x9c4c36, dm='ziegel', sockel=QUADER, sc=0xa89e8c, zier=0xb9ac94, fach=False),
    dict(wand=0xa85f47, wm=ZIEGEL, dach=0x5d646b, dm='schiefer', sockel=QUADER, sc=0x9a9286, zier=0xcfc2a8, fach=False),
    dict(wand=0xd9ceb6, wm=QUADER, dach=0x6f9a86, dm='blech', sockel=QUADER, sc=0xb5aa96, zier=0xe6dcc6, fach=False),
]


def sichern(pfad):
    """Speichert die Quelldatei. Die Bilder der Stoffe liegen einmal in blender/materials statt in jeder Datei"""
    ordner = os.path.join(lib.QUELLEN, 'materials'); os.makedirs(ordner, exist_ok=True)
    for im in list(bpy.data.images):
        if im.type != 'IMAGE' or not im.users: bpy.data.images.remove(im); continue
        name = im.name.lstrip('_') + '.png'; ziel = os.path.join(ordner, name)
        if not os.path.exists(ziel): im.filepath_raw = ziel; im.file_format = 'PNG'; im.save()
        if im.packed_file: im.unpack(method='REMOVE')
        im.source = 'FILE'; im.filepath_raw = '//../materials/' + name
    os.makedirs(os.path.dirname(pfad), exist_ok=True); bpy.context.preferences.filepaths.save_version = 0; bpy.ops.wm.save_as_mainfile(filepath=pfad, compress=False, copy=True, relative_remap=False)


class Haus(Bau):
    def __init__(self, seed, fein, stil):
        super().__init__(seed, fein); self.P, self.D, self.G = [], [], []; self.ph, self.sd, self.gr = 0.0, 0.0, 0; self.s = STIL[stil]; self.stil = stil; self.rauch = []

    def netz(self, v, f, c, m=0, glatt=True):
        k = len(np.asarray(v, float).reshape(-1, 3)); super().netz(v, f, c, m, glatt)
        sd = self.sd * (0.75 + 0.5 * self.R.random()) if self.sd else 0
        self.P.append(np.full(k, min(1, self.ph))); self.D.append(np.full(k, min(1, sd))); self.G.append(np.full(k, self.gr, float)); return self

    def teil(self, ph=None, sd=0.0, gr=0):
        """Legt Bauphase, Schadensschwelle und Farbgruppe der folgenden Teile fest"""
        if ph is not None: self.ph = ph
        self.sd, self.gr = sd, gr; return self

    def objekt(self, name, winkel=38):
        o = super().objekt(name, winkel); me = o.data
        for n, w in (('_PHASE', self.P), ('_SCHAD', self.D), ('_GRUPPE', self.G)): lib.punkte(me, n, 'FLOAT', np.concatenate(w))
        return o

    # ---------- Grund ----------
    def hof(self, s, c=0x8b7a5e, m=BRUCH):
        """Hofplatte, greift tief in den Hang"""
        self.teil(0); self.kasten(s, 2.1, s, 0, -1.0, 0, c, m, 0.05)

    def sockel(self, w, d, h=0.22, x=0, z=0):
        self.teil(0.05); self.kasten(w + 0.12, h + 0.3, d + 0.12, x, h / 2 - 0.1, z, self.s['sc'], self.s['sockel'], 0.03)

    # ---------- Wände ----------
    def koerper(self, w, h, d, x=0, y=0.2, z=0, ph=0.12, giebel=0.0, quer=False, wand=None, wm=None, ecken=True):
        """Baukörper mit Wänden in Lagen, damit er beim Bauen wächst und bei Schaden aufbricht. giebel: Höhe des Giebeldreiecks"""
        s = self.s; c = wand or s['wand']; m = s['wm'] if wm is None else wm; L = 4 if self.fein else 2
        for i in range(L):
            a, b = y + h * i / L, y + h * (i + 1) / L; self.ph = ph + 0.3 * i / L
            for k, (nx, nz, br) in enumerate(((0, 1, w), (1, 0, d), (0, -1, w), (-1, 0, d))):
                n = max(2, int(br / 0.55)) if self.fein else 2; ex, ez = nz, -nx; tief = (d if nz else w) / 2
                for q in range(n):
                    u0, u1 = br * (q / n - 0.5), br * ((q + 1) / n - 0.5); oben = i >= L - 2; self.teil(None, (0.45 + 0.4 * self.R.random()) if oben and self.R.random() < 0.42 else 0, 2)
                    P = [(x + nx * tief + ex * u, yy, z + nz * tief + ez * u) for u, yy in ((u0, a), (u1, a), (u1, b), (u0, b))]; self.feld(P, c, m)
        # dunkler Kern, sichtbar durch Löcher
        self.teil(ph + 0.3); self.kasten(w - 0.16, h - 0.04, d - 0.16, x, y + h / 2 - 0.02, z, 0x2a221b, 0, 0)
        if giebel:
            self.teil(ph + 0.36, 0, 2)
            for t in (-1, 1):
                if quer: P = [(x + t * w / 2, y + h, z + t * d / 2), (x + t * w / 2, y + h, z - t * d / 2), (x + t * w / 2, y + h + giebel, z)]
                else: P = [(x - t * w / 2, y + h, z + t * d / 2), (x + t * w / 2, y + h, z + t * d / 2), (x, y + h + giebel, z + t * d / 2)]
                S = np.mean(P, 0); I = [tuple(np.array(p) * 0.6 + S * 0.4) for p in P]; self.netz(P + I, [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5), (3, 4, 5)], c, m)
        if s['fach'] and wand is None: self.fachwerk(w, h, d, x, y, z, ph + 0.05, giebel, quer)
        elif ecken and self.stil >= 2 and self.fein: self.eckquader(w, h, d, x, y, z, ph + 0.2)
        elif self.stil == 0 and wand is None: self.block(w, h, d, x, y, z, ph)
        if self.stil >= 2: self.teil(ph + 0.34, 0.7, 3); self.sims(w, d, x, y + h, z)

    def feld(self, P, c, m):
        """Wandfeld mit eingerücktem Innenviereck: Der Schatten der Balken bleibt am Rand und färbt nicht das ganze Feld"""
        A, B, C, D = (np.array(p, float) for p in P); br, h = np.linalg.norm(B - A), np.linalg.norm(D - A); e, f = min(0.3, 0.1 / br), min(0.3, 0.1 / h)
        q = lambda u, v: tuple((A * (1 - u) + B * u) * (1 - v) + (D * (1 - u) + C * u) * v)
        self.netz([tuple(A), tuple(B), tuple(C), tuple(D), q(e, f), q(1 - e, f), q(1 - e, 1 - f), q(e, 1 - f)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], c, m)

    def sims(self, w, d, x, y, z, b=0.09, h=0.1):
        for t in (-1, 1): self.kasten(w + 2 * b, h, b, x, y - h / 2, z + t * (d / 2 + b / 2 - 0.01), self.s['zier'], QUADER, 0.02); self.kasten(b, h, d + 2 * b, x + t * (w / 2 + b / 2 - 0.01), y - h / 2, z, self.s['zier'], QUADER, 0.02)

    def eckquader(self, w, h, d, x, y, z, ph):
        n = max(3, int(h / 0.24))
        for i in range(n):
            self.teil(ph + 0.12 * i / n, 0, 3); g = 0.2 if i % 2 else 0.14
            for a in (-1, 1):
                for b in (-1, 1): self.kasten(g, h / n - 0.02, 0.34 - g, x + a * (w / 2 + 0.015 - g / 2), y + h * (i + 0.5) / n, z + b * (d / 2 + 0.015 - (0.34 - g) / 2), self.ton(self.s['zier'], 0.06), QUADER, 0.015)

    def block(self, w, h, d, x, y, z, ph):
        """Blockbau: runde Stämme, an den Ecken überkämmt"""
        n = max(3, int(h / 0.17)) if self.fein else 3; r = h / n / 2
        for i in range(n):
            yy = y + h * (i + 0.5) / n; self.teil(ph + 0.3 * i / n, 0.65 if i > n * 0.6 else 0)
            for t in (-1, 1):
                self.rohr([[x - w / 2 - 0.13, yy, z + t * d / 2, r], [x, yy + 0.008, z + t * d / 2, r * 1.03], [x + w / 2 + 0.13, yy, z + t * d / 2, r * 0.95]], self.ton(0x8f6d47, 0.14), HOLZ, 7)
                self.rohr([[x + t * w / 2, yy + r * 0.6, z - d / 2 - 0.13, r], [x + t * w / 2, yy + r * 0.6, z + d / 2 + 0.13, r]], self.ton(0x8a6843, 0.14), HOLZ, 7)

    def fachwerk(self, w, h, d, x, y, z, ph, giebel=0, quer=False):
        t = 0.075; c = self.s['zier']
        for nz, br, tief in ((1, w, d), (-1, w, d), (2, d, w), (-2, d, w)):
            seite = abs(nz) == 2; ry = (0 if nz == 1 else math.pi) if not seite else (math.pi / 2 if nz > 0 else -math.pi / 2)
            with self.bei(x, y, z, ry):
                e = tief / 2 + 0.012; n = max(2, round(br / 0.62)); self.teil(ph, 0, 3)
                for yy in (0.04, h * 0.52, h - 0.04): self.kasten(br + 0.05, t, 0.06, 0, yy, e, self.ton(c, 0.08), HOLZ, 0.01, krumm=0.006)
                for i in range(n + 1): self.kasten(t, h, 0.065, -br / 2 + br * i / n, h / 2, e, self.ton(c, 0.08), HOLZ, 0.01)
                if self.fein:
                    for i in (0, n - 1): self.kasten(t * 0.8, math.hypot(br / n, h * 0.48), 0.055, -br / 2 + br * (i + 0.5) / n, h * 0.27, e, self.ton(c, 0.08), HOLZ, 0.01, rz=math.atan2(br / n, h * 0.48) * (1 if i else -1))
                if giebel and seite == quer:
                    self.teil(ph + 0.3, 0.6, 3); L = math.hypot(br / 2, giebel)
                    for q in (-1, 1): self.kasten(L, t, 0.06, q * br / 4, h + giebel / 2, e, self.ton(c, 0.08), HOLZ, 0.01, rz=-q * math.atan2(giebel, br / 2))
                    self.kasten(t, giebel, 0.06, 0, h + giebel / 2, e, self.ton(c, 0.08), HOLZ, 0.01)

    # ---------- Öffnungen ----------
    def an(self, x, y, z, ry): return self.bei(x, y, z, ry)

    def fenster(self, x, y, z, ry=0, w=0.26, h=0.38, laden=False, bogen=False):
        with self.bei(x, y, z, ry):
            r = 0.04; self.teil(0.55, 0.35); self.kasten(w, h, 0.03, 0, 0, 0.005, 0x26323a, GLAS, 0)
            self.teil(0.55, 0, 3); c = self.s['zier'] if self.stil else BALKEN; m = QUADER if self.stil >= 2 else HOLZ
            for t in (-1, 1): self.kasten(r, h + r, 0.06, t * (w + r) / 2, 0, 0.02, c, m, 0.008)
            self.kasten(w + 0.13, 0.05, 0.11, 0, -h / 2 - 0.025, 0.035, c, m, 0.01)
            if bogen:
                n = 8 if self.fein else 4; q = w / 2; W = [math.pi * i / n for i in range(n + 1)]; self.rohr([[math.cos(a) * (q + r / 2), h / 2 + math.sin(a) * (q + r / 2), 0.025, r * 0.75] for a in W], c, m, 5)
                self.teil(0.55, 0.35); self.netz([(0, h / 2, 0.021)] + [(math.cos(a) * q, h / 2 + math.sin(a) * q, 0.021) for a in W], [(0, i + 1, i + 2) for i in range(n)], 0x26323a, GLAS)
            else: self.kasten(w + 0.11, 0.055, 0.07, 0, h / 2 + 0.03, 0.02, c, m, 0.01)
            if self.fein: self.kasten(0.018, h, 0.02, 0, 0, 0.026, 0xe8e0cc, HOLZ, 0); self.kasten(w, 0.018, 0.02, 0, h * 0.12, 0.026, 0xe8e0cc, HOLZ, 0)
            if laden and self.fein:
                self.teil(0.7, 0.3)
                for t in (-1, 1): self.kasten(w * 0.5, h, 0.025, t * (w * 0.78 + r), 0, 0.03, 0x4a6654, BRETT, 0.006, ry=t * 0.12)

    def tuer(self, x, y, z, ry=0, w=0.42, h=0.78, c=0x5d432c, stufen=True):
        with self.bei(x, y, z, ry):
            self.teil(0.6, 0.4); self.kasten(w, h, 0.05, 0, h / 2, 0.01, c, BRETT, 0.01); self.teil(0.55, 0, 3); q = self.s['zier'] if self.stil else BALKEN; m = QUADER if self.stil >= 2 else HOLZ
            for t in (-1, 1): self.kasten(0.07, h + 0.05, 0.1, t * (w / 2 + 0.03), h / 2, 0.02, q, m, 0.012)
            self.kasten(w + 0.2, 0.09, 0.12, 0, h + 0.05, 0.025, q, m, 0.012)
            if self.fein: self.teil(0.75); self.kugel(0.022, w * 0.34, h * 0.48, 0.05, 0xc9a24c, METALL)
            if stufen: self.teil(0.3); self.kasten(w + 0.24, 0.12, 0.3, 0, -0.05, 0.16, self.s['sc'], QUADER, 0.02)

    def tor(self, x, y, z, ry=0, w=0.9, h=1.0, c=0x6b4e32, offen=False):
        with self.bei(x, y, z, ry):
            self.teil(0.55); self.kasten(w, h, 0.03, 0, h / 2, 0, 0x1a1512, 0, 0)
            for t in (-1, 1):
                self.teil(0.7, 0.35)
                with self.bei(t * w / 2, 0, 0.03, t * (1.9 if offen else 0.0) * -1): self.kasten(w / 2 - 0.01, h, 0.05, -t * w / 4, h / 2, 0.01, self.ton(c, 0.06), BRETT, 0.01); self.kasten(w / 2 - 0.05, 0.06, 0.07, -t * w / 4, h * 0.22, 0.015, EISEN, METALL, 0.006); self.kasten(w / 2 - 0.05, 0.06, 0.07, -t * w / 4, h * 0.8, 0.015, EISEN, METALL, 0.006)
            self.teil(0.55, 0, 3); q, m = (self.s['zier'], QUADER) if self.stil >= 2 else (BALKEN, HOLZ)
            for t in (-1, 1): self.kasten(0.1, h + 0.05, 0.12, t * (w / 2 + 0.05), h / 2, 0.02, q, m, 0.015)
            self.kasten(w + 0.32, 0.13, 0.14, 0, h + 0.07, 0.025, q, m, 0.015)

    def kugel(self, r, x, y, z, c, m=0, sy=1.0):
        n = 7 if self.fein else 5; return self.dreh([[r * math.sin(math.pi * i / n) + 1e-3, -r * sy * math.cos(math.pi * i / n)] for i in range(n + 1)], x, y, z, c, m, 10 if self.fein else 6)

    def reihe(self, n, w, y, z, d, **k):
        """Fensterreihe auf Vorder- und Rückseite, d: Haustiefe"""
        for i in range(n):
            x = (i - (n - 1) / 2) * w / n; self.fenster(x, y, z + d / 2, 0, **k); self.fenster(x, y, z - d / 2, math.pi, **k)

    # ---------- Dächer ----------
    def _deck(self, A, B, C, D, ph, stoff=None):
        """Gedeckte Dachfläche A→B Traufe, D→C First: Reihen überlappender Ziegel, Schiefer, Stroh oder Blechbahnen"""
        A, B, C, D = (np.array(q, float) for q in (A, B, C, D)); art = stoff or self.s['dm']; c = self.s['dach']; nn = np.cross(B - A, D - A); nn /= np.linalg.norm(nn) + 1e-9; hoch = np.linalg.norm((D + C - A - B) / 2); breit = np.linalg.norm(B - A)
        self.teil(ph, 0, 1); self.flaeche(A, B, C, D, 0x3d2c1f, HOLZ); self.netz([A, B, C, D], [(3, 2, 1, 0)], 0x4a3626, HOLZ)  # Schalung und Unterseite
        if art == 'blech':
            n = max(3, int(breit / 0.28)) if self.fein else 2
            for i in range(n):
                u, v = i / n, (i + 1) / n; self.teil(ph + 0.1 * i / n, 0.5 if self.R.random() < 0.35 else 0, 1); q = nn * 0.03; P = [A + (B - A) * u, A + (B - A) * v, D + (C - D) * v, D + (C - D) * u]; self.flaeche(*(p + q for p in P), self.ton(c, 0.07), METALL)
                if self.fein: self.rohr([[*(P[0] + q), 0.018], [*(P[3] + q), 0.018]], self.ton(c, 0.05), METALL, 5)
            return
        R = {'ziegel': 0.17, 'schiefer': 0.15, 'stroh': 0.26}[art]; n = max(3, int(hoch / R)) if self.fein else 3; m = {'ziegel': TON, 'schiefer': M['schlicht'], 'stroh': STROH}[art]; dick = {'ziegel': 0.035, 'schiefer': 0.02, 'stroh': 0.075}[art]
        for j in range(n):
            a, e = j / n, min(1, (j + 1.12) / n); P0, P1, Q0, Q1 = A + (D - A) * a, B + (C - B) * a, A + (D - A) * e, B + (C - B) * e; L = np.linalg.norm(P1 - P0); st = max(1, int(L / 0.75)) if self.fein else 1
            for k in range(st):
                u, v = k / st, (k + 1) / st; self.teil(ph + 0.12 * j / n, (0.25 + 0.6 * self.R.random()) if self.R.random() < 0.38 else 0, 1); w = 6 if art == 'ziegel' and self.fein else 2 if self.fein else 1
                t = np.linspace(u, v, w + 1); welle = 0.016 * np.abs(np.sin(np.arange(w + 1) * math.pi / 2)) if art == 'ziegel' else self.R.random(w + 1) * 0.012
                un = [P0 + (P1 - P0) * q + nn * (dick + z) for q, z in zip(t, welle)]; ob = [Q0 + (Q1 - Q0) * q + nn * (0.006 + z * 0.5) for q, z in zip(t, welle)]; fu = [P0 + (P1 - P0) * q for q in t]
                F = [(i, i + 1, w + 2 + i, w + 1 + i) for i in range(w)] + [(2 * w + 2 + i, 2 * w + 3 + i, i + 1, i) for i in range(w)]; self.netz(un + ob + fu, F, self.ton(c, 0.13), m)

    def sattel(self, w, d, h, x=0, y=0, z=0, quer=False, ueber=0.18, ph=0.72):
        """Satteldach; First läuft in z, mit quer in x"""
        with self.bei(x, y, z, math.pi / 2 if quer else 0):
            if quer: w, d = d, w
            k = h / (w / 2); a, b, u = w / 2 + ueber, d / 2 + ueber, -ueber * k
            self._deck((a, u, b), (a, u, -b), (0, h, -b), (0, h, b), ph); self._deck((-a, u, -b), (-a, u, b), (0, h, b), (0, h, -b), ph)
            self.teil(ph + 0.14, 0.6, 1); self.rohr([[0, h + 0.03, -b - 0.02, 0.05], [0, h + 0.035, b + 0.02, 0.05]], self.s['dach'], TON if self.s['dm'] == 'ziegel' else METALL if self.stil > 2 else STROH, 6)
            self.teil(ph - 0.04, 0.8, 3); L = math.hypot(a, h - u)
            for t in (-1, 1):
                for q in (-1, 1): self.kasten(L, 0.1, 0.045, q * a / 2, (h + u) / 2 - 0.02, t * (b - 0.01), self.s['zier'] if self.stil else BALKEN, HOLZ, 0.01, rz=-q * math.atan2(h - u, a))
            if self.stil >= 3:  # Regenrinne
                for q in (-1, 1): self.rohr([[q * (a + 0.02), u - 0.01, -b, 0.03], [q * (a + 0.02), u - 0.01, b, 0.03]], EISEN, METALL, 5)

    def walm(self, w, d, h, x=0, y=0, z=0, ueber=0.18, ph=0.72, first=None):
        with self.bei(x, y, z):
            a, b = w / 2 + ueber, d / 2 + ueber; f = max(0, (d - w) / 2 if first is None else first); u = -ueber * h / (w / 2); g = max(0.0, (w - d) / 2) if first is None else 0
            E, F, G, H = (a, u, b), (a, u, -b), (-a, u, -b), (-a, u, b); V, N = (g, h, f), (g, h, -f); V2, N2 = (-g, h, f), (-g, h, -f)
            self._deck(E, F, N, V, ph); self._deck(G, H, V2, N2, ph); self._deck(H, E, V, V2, ph); self._deck(F, G, N2, N, ph); self.teil(ph + 0.14, 0, 1); m = TON if self.s['dm'] == 'ziegel' else METALL
            for p, q in ((E, V), (F, N), (G, N2), (H, V2)): self.rohr([[p[0], p[1] + 0.03, p[2], 0.04], [q[0], q[1] + 0.03, q[2], 0.04]], self.s['dach'], m, 5)
            if f or g: self.rohr([[V[0], h + 0.03, V[2], 0.045], [N2[0], h + 0.03, N2[2], 0.045]], self.s['dach'], m, 5)

    def saege(self, w, d, h, n, x=0, y=0, z=0, ph=0.7):
        """Sheddach einer Fabrikhalle: n Sägezähne mit Glasband nach Norden"""
        for i in range(n):
            a, b = z - d / 2 + d * i / n, z - d / 2 + d * (i + 1) / n; self._deck((x + w / 2, y, b), (x + w / 2, y + h, a + 0.08), (x - w / 2, y + h, a + 0.08), (x - w / 2, y, b), ph + 0.06 * i / n)
            self.teil(ph + 0.1, 0.4); self.flaeche((x + w / 2, y, a), (x - w / 2, y, a), (x - w / 2, y + h, a + 0.06), (x + w / 2, y + h, a + 0.06), 0x34444c, GLAS); self.teil(ph + 0.1, 0, 3)
            for k in range(7 if self.fein else 3): q = x - w / 2 + w * k / (6 if self.fein else 2); self.kasten(0.05, h, 0.05, q, y + h / 2, a + 0.02, 0xd8d0c0, METALL, 0.006)
            self.teil(ph, 0, 2)
            for t in (-1, 1): P = [(x + t * w / 2, y, a), (x + t * w / 2, y, b), (x + t * w / 2, y + h, a + 0.08)]; self.netz(P, [(0, 1, 2) if t < 0 else (2, 1, 0)], self.s['wand'], self.s['wm'])

    def kuppel(self, r, x, y, z, ph=0.75, laterne=True):
        self.teil(ph, 0, 1); n = 16; prof = [[r * math.cos(a), r * 1.05 * math.sin(a)] for a in np.linspace(0, 1.45, 8)]
        if self.stil < 3:  # Schindeln in Reihen, jede steht etwas über die untere hinaus
            k = 9 if self.fein else 5; W = np.linspace(0, 1.5, k + 1)
            for i in range(k): a, e = W[i], W[i + 1]; self.teil(ph + 0.012 * i, 0.5 if i % 3 == 1 else 0, 1); self.dreh([[r * math.cos(a) + 0.045, r * 1.05 * math.sin(a) - 0.02], [r * math.cos(a) + 0.045, r * 1.05 * math.sin(a) + 0.015], [r * math.cos(e) + 0.01, r * 1.05 * math.sin(e) + 0.01]], x, y, z, self.ton(self.s['dach'], 0.07), HOLZ, 20)
        else: self.dreh(prof, x, y, z, self.s['dach'], METALL, 24)
        for i in range(8 if self.fein and self.stil >= 3 else 0): a = i / 8 * 2 * math.pi; self.rohr([[x + math.sin(a) * p[0] * 1.01, y + p[1], z + math.cos(a) * p[0] * 1.01, 0.022] for p in prof], self.ton(self.s['dach'], 0.08), METALL, 4)
        if laterne: self.teil(ph + 0.12, 0.6, 3); self.dreh([[0.16, 0], [0.16, 0.3], [0.2, 0.32], [0.1, 0.46], [0.02, 0.75]], x, y + r * 1.03, z, self.s['zier'], QUADER, 10)

    # ---------- Aufbauten ----------
    def schornstein(self, x, y, z, h=0.7, r=0.13):
        self.teil(0.86, 0.6); c = 0x8d5a44 if self.stil else STEIN; m = ZIEGEL if self.stil else BRUCH; self.kasten(r * 2, h, r * 2, x, y + h / 2, z, c, m, 0.015); self.kasten(r * 2.5, 0.07, r * 2.5, x, y + h, z, STEIN, QUADER, 0.015); self.rauch.append([x, y + h + 0.1, z])

    def schlot(self, x, z, h, r=0.26, y=0, c=0x9d5d47):
        """Runder Fabrikschornstein mit Sockel, Eisenringen und Krone"""
        self.teil(0.2); self.kasten(r * 2.7, 0.8, r * 2.7, x, y + 0.4, z, c, ZIEGEL, 0.03); n = 6
        for i in range(n):
            a, b = i / n, (i + 1) / n; q = lambda t: r * (1 - 0.38 * t); self.teil(0.3 + 0.55 * i / n, 0.75 if i == n - 1 else 0); self.dreh([[q(a), 0.8 + (h - 0.8) * a], [q(b), 0.8 + (h - 0.8) * b]], x, y, z, self.ton(c, 0.05), ZIEGEL, 16)
            if i: self.teil(0.5, 0.5); self.dreh([[q(a) + 0.012, -0.025], [q(a) + 0.012, 0.025]], x, y + 0.8 + (h - 0.8) * a, z, EISEN, METALL, 16)
        self.teil(0.88, 0.7); self.dreh([[r * 0.62, -0.05], [r * 0.82, 0.05], [r * 0.82, 0.15], [r * 0.5, 0.16], [r * 0.48, 0.0]], x, y + h, z, 0x7c4a3a, ZIEGEL, 16); self.rauch.append([x, y + h + 0.2, z])

    def turm(self, w, h, x, z, y=0.2, dach=1.0, wand=None, ph=0.15, uhr=False, spitz=True):
        self.koerper(w, h, w, x, y, z, ph, wand=wand)
        for k in range(4):
            a = k * math.pi / 2; self.fenster(x + math.sin(a) * w / 2, y + h - 0.42, z + math.cos(a) * w / 2, a, 0.2, 0.36, bogen=True)
            if uhr: self.teil(0.7, 0.6); self.dreh([[0.001, 0.03], [0.17, 0.03], [0.17, 0]], x + math.sin(a) * w / 2, y + h - 0.95, z + math.cos(a) * w / 2, 0xf0ead8, 0, 16, rx=math.pi / 2, ry=a) if not k % 2 else None
        if spitz: self.walm(w, w, dach, x, y + h, z, 0.1, 0.78, 0); self.teil(0.95, 0.4); self.rohr([[x, y + h + dach - 0.05, z, 0.025], [x, y + h + dach + 0.35, z, 0.012]], 0xc9a24c, METALL, 5)

    def saeulen(self, n, w, h, x, y, z, r=0.09):
        for i in range(n):
            q = x + (i - (n - 1) / 2) * w / max(1, n - 1); self.teil(0.45, 0.65 if i % 2 else 0, 3); self.dreh([[r * 1.5, 0], [r * 1.5, 0.06], [r * 1.1, 0.1], [r, 0.14], [r * 0.86, h - 0.14], [r * 1.05, h - 0.1], [r * 1.5, h - 0.05], [r * 1.5, h]], q, y, z, self.s['zier'], QUADER, 12)

    def portikus(self, w, h, x, y, z, n=4, tief=0.6):
        """Säulenvorbau mit Dreiecksgiebel und Freitreppe"""
        self.teil(0.15)
        for i in range(4): self.kasten(w + 0.5 - i * 0.02, y / 4 + 0.02, tief + 0.6 - i * 0.14, x, y * (i + 0.5) / 4, z + tief / 2 - i * 0.07 + 0.1, self.s['sc'], QUADER, 0.015)
        self.saeulen(n, w - 0.2, h, x, y, z + tief - 0.12); self.teil(0.65, 0, 3); self.kasten(w + 0.12, 0.16, tief + 0.1, x, y + h + 0.08, z + tief / 2, self.s['zier'], QUADER, 0.02); g = w * 0.2; e = z + tief + 0.03
        self.netz([(x - w / 2 - 0.05, y + h + 0.16, e), (x + w / 2 + 0.05, y + h + 0.16, e), (x, y + h + 0.16 + g, e)], [(0, 1, 2)], self.s['wand'], self.s['wm']); self.sattel(w, tief, g, x, y + h + 0.17, z + tief / 2, ueber=0.08, ph=0.76)

    def vordach(self, w, t, x, y, z, ry=0, h=0.9, ph=0.7):
        with self.bei(x, 0, z, ry):
            self._deck((-w / 2, y, t), (w / 2, y, t), (w / 2, y + t * 0.38, 0), (-w / 2, y + t * 0.38, 0), ph); self.teil(0.5)
            for q in (-1, 1): self.kasten(0.08, y, 0.08, q * (w / 2 - 0.08), y / 2, t - 0.08, self.ton(BALKEN, 0.1), HOLZ, 0.012)
            self.kasten(w, 0.08, 0.08, 0, y - 0.05, t - 0.08, self.ton(BALKEN, 0.1), HOLZ, 0.012)

    def flagge(self, x, y, z, h=1.0): pass  # Fahnen setzt das Spiel in der Farbe der Seite

    def banner(self, x, y, z, ry=0, w=0.26, h=0.7):
        with self.bei(x, y, z, ry):
            self.teil(0.92, 0.3); n = 5 if self.fein else 1; self.rohr([[-w * 0.65, 0.02, 0.05, 0.014], [w * 0.65, 0.02, 0.05, 0.014]], 0xc9a24c, METALL, 5)
            for i in range(n):
                a, b = -h * i / n, -h * (i + 1) / n; q = lambda i: 0.05 + 0.018 * math.sin(i * 1.3)
                self.netz([(-w / 2, b, q(i + 1)), (w / 2, b, q(i + 1)), (w / 2, a, q(i)), (-w / 2, a, q(i))], [(0, 1, 2, 3), (3, 2, 1, 0)], TEAM, SACK)

    # ---------- Hofgerät ----------
    def fass(self, x, z, h=0.34, r=0.13, y=0.05, c=0x8a6238):
        self.teil(0.9, 0.3); self.dreh([[r * 0.82, 0], [r, h * 0.35], [r, h * 0.65], [r * 0.82, h], [r * 0.7, h - 0.01], [0.002, h - 0.012]], x, y, z, self.ton(c, 0.1), HOLZ, 12)
        for q in (0.22, 0.78) if self.fein else (): self.dreh([[r * 0.96, -0.012], [r * 0.99, 0.012]], x, y + h * q, z, EISEN, METALL, 12)

    def kiste(self, x, z, a=0.32, y=0.05, ry=0.0):
        self.teil(0.9, 0.3)
        with self.bei(x, y, z, ry):
            self.kasten(a, a * 0.8, a, 0, a * 0.4, 0, self.ton(0xa07c4e, 0.1), BRETT, 0.01)
            if self.fein:
                for t in (-1, 1):
                    for u in (-1, 1): self.kasten(0.035, a * 0.82, 0.035, t * a / 2, a * 0.4, u * a / 2, BALKEN, HOLZ, 0.006)

    def sack(self, x, z, y=0.05, c=0xcdb98f, ry=0.0):
        self.teil(0.9, 0.3); self.dreh([[0.06, 0], [0.125, 0.04], [0.13, 0.16], [0.085, 0.26], [0.03, 0.29], [0.055, 0.34], [0.003, 0.33]], x, y, z, self.ton(c, 0.08), SACK, 9, unrund=0.08)

    def saecke(self, x, z, n=4):
        for i in range(n): self.sack(x + (i % 3) * 0.24, z + (i // 3) * 0.2 + self.r(-0.03, 0.03), 0.05 if i < 6 else 0.3)

    def bretter(self, x, z, ry=0, n=4, L=1.1, c=0xc79d62):
        with self.bei(x, 0.05, z, ry):
            for j in range(n):
                self.teil(0.85 + 0.03 * j, 0.35)
                for i in range(4 if self.fein else 1): self.kasten(L, 0.05, 0.13 if self.fein else 0.56, self.r(-0.03, 0.03), 0.06 + j * 0.075, (i - 1.5) * 0.145 if self.fein else 0, self.ton(c, 0.1), HOLZ, 0.006)
            for t in (-1, 1): self.kasten(0.07, 0.05, 0.62, t * L * 0.3, 0.02, 0, BALKEN, HOLZ, 0.006)

    def staemme(self, x, z, ry=0, L=1.3, lagen=3, r=0.09):
        with self.bei(x, 0.05, z, ry):
            for j in range(lagen):
                for i in range(lagen + 1 - j):
                    self.teil(0.85, 0.35); y = r + j * r * 1.72; q = (i - (lagen - j) / 2) * r * 2; e = self.r(-0.06, 0.06); self.rohr([[-L / 2 + e, y, q, r], [L / 2 + e, y, q, r * 0.93]], self.ton(0x7d6248, 0.12), M['borke_eiche'], 8, False)
                    for t in (-1, 1): self.dreh([[r * 0.96, 0], [0.002, 0.004]], t * L / 2 + e, y, q, 0xd2ac74, HOLZ, 8, rz=-t * math.pi / 2)

    def haufen(self, x, z, r=0.5, h=0.35, c=KOHLE, m=19):
        """Schüttgut: Kegel aus Brocken"""
        self.teil(0.9); n = 12; self.dreh([[r, -0.05], [r * 0.72, h * 0.42], [r * 0.3, h * 0.85], [0.002, h]], x, 0.05, z, c, m, n, unrund=0.12)
        for i in range(16 if self.fein else 3): a = self.r(0, 6.28); d = self.r(0.2, 1.05) * r; q = self.r(0.035, 0.08); self.fels(q, x + math.cos(a) * d, 0.05 + max(0, h * (1 - d / r)) + q * 0.3, z + math.sin(a) * d, self.ton(c, 0.2), m, 0.8, 1, 3)

    def zaun(self, P, h=0.42):
        for (x0, z0), (x1, z1) in zip(P, P[1:]):
            L = math.hypot(x1 - x0, z1 - z0); n = max(1, round(L / 0.62)); a = math.atan2(-(z1 - z0), x1 - x0)
            for i in range(n + 1): self.teil(0.8, 0.45); self.kasten(0.07, h + 0.1, 0.07, x0 + (x1 - x0) * i / n, h / 2, z0 + (z1 - z0) * i / n, self.ton(0x7c6044, 0.12), HOLZ, 0.01)
            for y in (0.4, 0.82): self.kasten(L, 0.055, 0.035, (x0 + x1) / 2, h * y + 0.03, (z0 + z1) / 2, self.ton(0x8a6b4b, 0.12), HOLZ, 0.008, ry=a)

    def rad(self, r, x, y, z, ry=0, rx=0, c=0x6d4f33, sp=8, dick=0.06):
        """Speichenrad in der xy-Ebene"""
        with self.bei(x, y, z, ry, rx):
            n = 18 if self.fein else 9; self.rohr([[r * math.cos(a), r * math.sin(a), 0, dick * 0.55] for a in np.linspace(0, 2 * math.pi, n + 1)], c, HOLZ, 6, False); self.dreh([[r * 0.17, -dick], [r * 0.17, dick]], 0, 0, 0, c, HOLZ, 8, rx=math.pi / 2)
            for i in range(sp): a = i / sp * 2 * math.pi; self.kasten(r * 0.95, dick * 0.6, dick * 0.6, math.cos(a) * r * 0.5, math.sin(a) * r * 0.5, 0, c, HOLZ, 0.006, rz=a)

    def zahnrad(self, r, n=14, dick=0.09, c=0x54565a):
        self.dreh([[r * 0.86, -dick / 2], [r * 0.86, dick / 2], [r * 0.68, dick / 2], [r * 0.68, -dick / 2], [r * 0.86, -dick / 2]], 0, 0, 0, c, METALL, 24, rx=math.pi / 2); self.dreh([[r * 0.2, -dick], [r * 0.2, dick]], 0, 0, 0, c, METALL, 10, rx=math.pi / 2)
        for i in range(n): a = i / n * 2 * math.pi; self.kasten(r * 0.2, r * 0.17, dick, math.cos(a) * r * 0.93, math.sin(a) * r * 0.93, 0, c, METALL, 0.008, rz=a)
        for i in range(5): a = i / 5 * 2 * math.pi; self.kasten(r * 0.72, r * 0.12, dick * 0.6, math.cos(a) * r * 0.4, math.sin(a) * r * 0.4, 0, c, METALL, 0.008, rz=a)

    def wagen(self, x, z, ry=0, ladung=None):
        """Lore auf vier Rädern"""
        with self.bei(x, 0.05, z, ry):
            self.teil(0.92, 0.35); self.kasten(0.62, 0.3, 0.4, 0, 0.32, 0, 0x5f4a36, BRETT, 0.015); self.kasten(0.66, 0.04, 0.44, 0, 0.47, 0, EISEN, METALL, 0.008)
            for a in (-0.2, 0.2):
                for b in (-1, 1): self.dreh([[0.1, -0.025], [0.1, 0.025]], a, 0.1, b * 0.2, EISEN, METALL, 12, rx=math.pi / 2)
            if ladung is not None: self.dreh([[0.27, 0], [0.18, 0.1], [0.002, 0.16]], 0, 0.46, 0, ladung, 19, 9, unrund=0.15)

    def gleis(self, x0, x1, z, y=0.05):
        self.teil(0.1); n = max(2, int(abs(x1 - x0) / 0.24))
        for i in range(n if self.fein else n // 3): self.kasten(0.1, 0.05, 0.62, x0 + (x1 - x0) * (i + 0.5) / (n if self.fein else n // 3), y + 0.02, z, self.ton(0x5a4634, 0.12), HOLZ, 0.008)
        for t in (-1, 1): self.kasten(abs(x1 - x0), 0.06, 0.04, (x0 + x1) / 2, y + 0.07, z + t * 0.2, 0x77797c, METALL, 0.006)

    def rohrleitung(self, L, r=0.07, c=0x7b8084):
        self.teil(0.8, 0.45); P = []
        for i, p in enumerate(L):
            if 0 < i < len(L) - 1:
                a, b, q = np.array(L[i - 1], float), np.array(L[i + 1], float), np.array(p, float); u, v = (a - q) / np.linalg.norm(a - q), (b - q) / np.linalg.norm(b - q); k = r * 1.8; P += [[*(q + u * k), r], [*(q + (u + v) * k * 0.3), r], [*(q + v * k), r]]
            else: P.append([*p, r])
        self.rohr(P, c, METALL, 9)
        for p in (L[0], L[-1]): self.kugel(r * 1.25, *p, c, METALL)

    def kessel(self, r, h, x, z, y=0.05, c=0x8a8f92, kegel=0.25, ph=0.5):
        """Stehender Behälter mit Nietringen"""
        self.teil(ph, 0); self.dreh([[r, 0], [r, h], [r * 0.6, h + r * kegel * 0.7], [0.03, h + r * kegel]], x, y, z, c, METALL, 22); self.teil(ph + 0.1, 0.6)
        for q in (0.04, 0.35, 0.67, 0.97): self.dreh([[r + 0.004, -0.02], [r + 0.022, 0], [r + 0.004, 0.02]], x, y + h * q, z, lib.farbe(0x6a6e71), METALL, 22)
        if self.fein:
            for i in range(int(h / 0.18)): self.kasten(0.2, 0.02, 0.02, x, y + 0.15 + i * 0.18, z + r + 0.06, EISEN, METALL, 0)
            for t in (-1, 1): self.kasten(0.02, h, 0.02, x + t * 0.1, y + h / 2, z + r + 0.06, EISEN, METALL, 0)

    def gitter(self, w0, w1, h, x, y, z, felder=5, c=0x4c5156, r=0.035, ph=0.3):
        """Fachwerkmast aus Stahl"""
        E = lambda t, a, b: (x + a * (w0 + (w1 - w0) * t) / 2, y + h * t, z + b * (w0 + (w1 - w0) * t) / 2); ec = ((-1, -1), (1, -1), (1, 1), (-1, 1))
        for i in range(felder):
            t, u = i / felder, (i + 1) / felder; self.teil(ph + 0.55 * t, 0.8 if i == felder - 1 else 0)
            for k in range(4):
                a, b = ec[k], ec[(k + 1) % 4]; self.rohr([[*E(t, *a), r], [*E(u, *a), r]], c, METALL, 4); self.rohr([[*E(u, *a), r * 0.7], [*E(u, *b), r * 0.7]], c, METALL, 4)
                if self.fein: self.rohr([[*E(t, *a), r * 0.6], [*E(u, *b), r * 0.6]], c, METALL, 4); self.rohr([[*E(t, *b), r * 0.6], [*E(u, *a), r * 0.6]], c, METALL, 4)

    def stange(self, x0, y0, z0, x1, y1, z1, r=0.03, c=BALKEN, m=HOLZ): return self.rohr([[x0, y0, z0, r], [x1, y1, z1, r]], c, m, 6)
