// Beiboot und Prahm mit den Figuren des Spiels: Ruderer an beweglichen Riemen und genau die Einheiten, die gerade übersetzen. Ohne Einfluss auf das Spiel.
import * as THREE from 'three';
import { form } from './asset.js';
import { zug } from './bewegung.js';
import { MASS } from './skelett.js';
import { BORD, imBoot } from '../sim/landung.js';

const DATEI = 'landschaft/schiffe', BODEN = 0.02, PI = Math.PI, V = new THREE.Vector3(), W = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();
// Maße passen zu tools/blender/generate_schiffe.py: Länge, Rudersitze [x, z, Dolle x, Dolle y, Bewegung], Plätze [x, z, Blick]
const BOOT = {
  beiboot: { l: 3.2, ruder: [[0, -0.42, 0.55, 0.45, 'rudern'], [0, 0.22, 0.54, 0.45, 'rudern']], platz: [[-0.2, -1.2, 0], [0.2, -1.2, 0], [-0.17, 0.98, PI], [0.17, 0.98, PI]] },
  prahm: { l: 3.9, ruder: [-1.5, -0.9].flatMap((z) => [[0.45, z, 0.95, 0.46, 'rudernR'], [-0.45, z, 0.95, 0.46, 'rudernL']]), platz: [[-0.42, 0.6, 0], [0.42, 0.6, 0]] },
};
for (const n of ['beiboot', 'prahm', 'riemen']) form(DATEI, n);
const glatt = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

export class Bootsleute {
  constructor(view, stoff) { this.v = view; this.stoff = stoff; this.da = new Map(); this.aus = new Map(); this.B = new THREE.Matrix4(); this.M = new THREE.Matrix4(); this.O = new THREE.Matrix4(); }
  weg(id) { const q = this.da.get(id); if (!q) return; this.v.scene.remove(q.g); q.m.dispose(); this.da.delete(id); }
  boot(u, art) {
    let q = this.da.get(u.id); if (q?.art === art) return q; if (q) this.weg(u.id); const m = this.stoff(u.owner), g = new THREE.Group(), netz = (n) => { const e = new THREE.Mesh(form(DATEI, n), m); e.castShadow = true; g.add(e); return e; };
    q = { art, g, m, rumpf: netz(art), riemen: BOOT[art].ruder.map((r) => (r[4] === 'rudern' ? [-1, 1] : [Math.sign(r[0])]).map((e) => { const n = netz('riemen'); n.matrixAutoUpdate = false; return [n, e]; })) }; this.v.scene.add(g); this.da.set(u.id, q); return q;
  }
  /** Wer eben ausgestiegen ist, geht von seinem Platz an Land, statt dort aufzutauchen */
  versatz(u, x, y, z, time) { const a = this.aus.get(u.id); if (!a) return null; const k = (time - a.t) / 0.9; if (k >= 1 || k < 0) { this.aus.delete(u.id); return null; } const e = glatt(k); return [a.x + (x - a.x) * e, a.y + (y - a.y) * e, a.z + (z - a.z) * e]; }

  update(alpha, dt, time, wasser, gischt) {
    const v = this.v, s = v.sim, R = v.units, da = new Set();
    for (const u of s.units) {
      const o = u.order; if (!o?.boot || !u.def.traegt || !v.shown(u) || u.rx == null) continue; const t = s.tick + alpha - o.boot; if (t < 0 || t > BORD.boot) continue; da.add(u.id);
      const L = imBoot(u, o), art = o.schwer ? 'prahm' : 'beiboot', b = BOOT[art], lang = L.some((q) => q.type === 'wagon') ? 1.3 : 1, q = this.boot(u, art), k = t < BORD.hin ? glatt(t / BORD.hin) : t < BORD.ab ? 1 : 1 - glatt((t - BORD.ab) / (BORD.boot - BORD.ab));
      // Abfahrt neben dem Rumpf, der Bug läuft auf den Sand; zurück geht es rückwärts, ohne zu wenden
      const dx = o.lx - u.rx, dz = o.lz - u.rz, l = Math.hypot(dx, dz) || 1, w = Math.atan2(dx, dz), c = Math.cos(w - u.rd) / 2.05, d = Math.sin(w - u.rd) / 0.75, half = (b.l * lang) / 2, ende = l - half + 0.45, anfang = Math.min(ende - 0.6, 1 / Math.hypot(c, d) + half), weg = anfang + (ende - anfang) * k, ex = dx / l, ez = dz / l, x = u.rx + ex * weg, z = u.rz + ez * weg;
      const hoch = (r) => Math.max(wasser, s.h(x + ex * r, z + ez * r) + 0.1), vorn = hoch(half * 0.8), hint = hoch(-half * 0.8); q.g.position.set(x, (vorn + hint) / 2 + Math.sin(time * 2 + u.id) * 0.012, z); q.g.rotation.set(Math.atan2(hint - vorn, half * 1.6), w, Math.sin(time * 1.7 + u.id) * 0.02, 'YXZ'); q.g.updateMatrixWorld(true); q.rumpf.scale.z = lang; const B = q.g.matrixWorld;
      // Ruderer: Schlag folgt dem zurückgelegten Weg, die Riemen folgen den Händen
      const faehrt = k > 0.02 && k < 0.98, ph = (((weg - anfang) / 0.85) % 1 + 1) % 1; b.ruder.forEach(([sx, rz, rx, ry, clip], i) => {
        const zz = rz * lang; this.M.makeRotationY(PI).setPosition(sx, BODEN, zz).premultiply(B); R.ruderer(`r${u.id}.${i}`, u.id * 2.3 + i * 5.7, this.M, u.owner, ph, i, clip);
        const H = zug(ph); for (const [r, e] of q.riemen[i]) { V.set(sx + e * H.x * MASS, BODEN + H.y * MASS, zz - H.z * MASS); W.set(e * rx, ry, zz - 0.3); X.subVectors(W, V).normalize(); Z.crossVectors(X, Y.set(0, 1, 0)).normalize(); Y.crossVectors(Z, X); r.matrix.makeBasis(X, Y, Z).setPosition(W); if (faehrt && H.zieht && Math.random() < dt * 9) { V.copy(W).addScaledVector(X, 1.2).applyMatrix4(B); gischt(V.x, wasser, V.z, 0.3); } }
      });
      // Mitfahrer: dieselben Einheiten wie an Land
      L.forEach((p, i) => {
        const [sx, sz, blick] = p.type === 'wagon' ? [0, 0.1, 0] : p.def.tags.includes('artillery') ? [0, 0.6, 0] : b.platz[i % b.platz.length]; this.M.makeRotationY(blick).setPosition(sx, BODEN, sz).premultiply(B); const e = this.M.elements; let anim = 'bord';
        if (o.t === 'landen') this.aus.set(p.id, { x: e[12], y: e[13], z: e[14], t: time }); else if (o.holt && p.rx != null) { const n = (s.tick + alpha - o.holt) / 15; if (n < 1) { const a = e[12], c2 = e[13], f = e[14]; anim = 'walk'; this.M.makeRotationY(Math.atan2(a - p.rx, f - p.rz)).setPosition(p.rx + (a - p.rx) * n, s.h(p.rx, p.rz) + (c2 - s.h(p.rx, p.rz)) * n, p.rz + (f - p.rz) * n); } }
        R.zeige(p.id, p.type, anim, time % 1000, (p.id * 1.7) % 6.28, this.M, p.owner);
      });
    }
    for (const id of this.da.keys()) if (!da.has(id)) this.weg(id); if (this.aus.size) for (const [id, a] of this.aus) if (time - a.t > 2) this.aus.delete(id);
  }
}
