// Gefallene und erlegtes Wild: Der Körper bleibt liegen, zerfällt zum Skelett, und auch das verschwindet nach einer Weile.
// Rein zur Ansicht. Gerechnet wird in Spielzeit, damit Pause und Zeitraffer stimmen. Die Skelette kommen aus tools/blender/generate_gebeine.py.
import * as THREE from 'three';
import { NEUTRAL } from '../sim/data.js';
import { form } from './asset.js';
import { plast } from './stoff.js';
import { FIGURDATEN } from './figuren.js';
import { MASS } from './skelett.js';

/** Sekunden Spielzeit: so lange liegt der Körper, zerfällt er, bleibt das Skelett und versinkt es */
export const ZEIT = { liegt: 45, zerfall: 20, gebein: 110, sinkt: 12 };
const T1 = ZEIT.liegt, T2 = T1 + ZEIT.zerfall, T3 = T2 + ZEIT.gebein, T4 = T3 + ZEIT.sinkt;
/** Ab diesem Anteil Nahrung ist am erlegten Tier zu sehen, dass es weniger wird */
const MAGER = 0.6;
const GERIPPE = { hussar: 'reiter', dragoon: 'reiter', deer: 'hirsch', wolf: 'wolf', wagon: 'zugpferd' }, GESCHUETZ = new Set(['falconet', 'mortar']);
/** Plätze der Bedienung neben dem Geschütz, wie in figuren.js: [x, z, Drehung, Sturz] */
const MANNSCHAFT = [[-0.86, 1.22, 0.5, 'mensch_tod'], [0.98, -0.3, -1.35, 'mensch_tod2'], [-0.95, -0.75, 0.85, 'mensch_tod3']];
const kl = (x) => Math.min(1, Math.max(0, x)), weich = (x) => x * x * (3 - 2 * x), M = new THREE.Matrix4(), A = new THREE.Matrix4(), S = new THREE.Vector3(), K = new THREE.Sphere(new THREE.Vector3(), 1.6);

/** Stand des Verfalls nach so vielen Sekunden: Körper 0 frisch bis 1 vergangen, ob Knochen zu sehen sind, wie tief sie versunken sind */
export function verfall(alter) { const k = kl((alter - T1) / ZEIT.zerfall); return { koerper: k, gebein: k > 0.3 && alter < T4, tief: kl((alter - T3) / ZEIT.sinkt), weg: alter >= T4 || alter < -1 }; }
/** Alter, mit dem ein leer gesammeltes Tier als Skelett weiterliegt */
export const NUR_GEBEIN = T2;

export class Gefallene {
  constructor(view) { this.v = view; this.L = []; this.netze = new Map(); }
  /** Eine Einheit ist gefallen; a: Richtung, in die eine Explosion sie schleudert */
  stirbt(u, blast, a) { this.L.push({ type: u.type, o: u.owner, x: u.x, z: u.z, dir: u.rd ?? u.dir, t: 0, seit: this.v.sim.tick, seed: u.id, blast, vx: Math.sin(a) * 2.4, vz: Math.cos(a) * 2.4 }); if (this.L.length > 280) this.L.shift(); }
  /** Vom erlegten Tier bleibt nur noch das Gerippe */
  gerippe(typ, id, x, z, dir) { this.L.push({ type: typ, o: NEUTRAL, x, z, dir, t: 9, seit: this.v.sim.tick - NUR_GEBEIN * 20, seed: id }); }
  /** Wiedererweckte lassen keinen Leichnam zurück */
  erwacht(x, z) { let n = -1, d = 0.8; this.L.forEach((c, i) => { const q = Math.hypot(c.x - x, c.z - z); if (q < d) { d = q; n = i; } }); if (n >= 0) this.L.splice(n, 1); }

  netz(name, l) {
    const k = `${name}_${l}`; let q = this.netze.get(k); if (q) return q; const geo = form('landschaft/gebeine', k); if (!geo.attributes.position) return null; this.mat ||= plast({ platz: true, fuss: 0.12 });
    const m = new THREE.InstancedMesh(geo, this.mat, 320); m.count = 0; m.frustumCulled = false; m.castShadow = l === 'a'; m.receiveShadow = true; this.v.scene.add(m); q = { m, n: 0 }; this.netze.set(k, q); return q;
  }
  /** Skelett zeichnen; M trägt Ort und Drehung ohne Maßstab */
  knochen(name, typ, mat, tief) {
    const g = FIGURDATEN.typen?.[typ]?.gross ?? MASS, e = mat.elements, nah = this.v.cam.position.distanceTo(S.set(e[12], e[13], e[14])) < [9, 13, 18, 26][this.v.q ?? 2], q = this.netz(name, nah ? 'a' : 'b'); if (!q || q.n >= 320) return;
    A.copy(mat).scale(S.setScalar(g)); A.elements[13] -= tief * 0.3; q.m.setMatrixAt(q.n++, A);
  }
  gebeine(c, name, mat, tief) { if (GESCHUETZ.has(c.type)) for (const [x, z, r, n] of MANNSCHAFT) this.knochen(n, 'gunner', new THREE.Matrix4().makeRotationY(r).setPosition(x, 0, z).premultiply(mat), tief); else this.knochen(GERIPPE[c.type] || `mensch_${name}`, c.type, mat, tief); }
  sichtbar(x, y, z) { K.center.set(x, y, z); return this.v.frustum.intersectsSphere(K); }

  update(dt, alpha, R) {
    const s = this.v.sim, L = this.L, jetzt = s.tick + alpha; for (const q of this.netze.values()) q.n = 0; let ganz = 0;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; c.t += dt; const alter = (jetzt - c.seit) / 20, f = verfall(alter); if (f.weg) { L.splice(i, 1); continue; }
      let hoch = 0; if (c.blast && c.t < 0.7) { c.x += c.vx * dt; c.z += c.vz * dt; hoch = Math.sin((c.t / 0.7) * Math.PI) * 1.1; }
      if (f.koerper < 1 && ++ganz > [40, 70, 110, 160][this.v.q ?? 2] && alter < T1) c.seit = s.tick - T1 * 20; // nach großen Schlachten zerfallen die Ältesten früher
      const y = s.h(c.x, c.z); if (!s.seen(c.x, c.z) || !this.sichtbar(c.x, y, c.z)) continue; const n = ['tod', 'tod2', 'tod3'][c.seed % 3], name = R.hat(c.type, n) ? n : 'tod';
      M.makeRotationY(c.dir).setPosition(c.x, y + hoch, c.z); if (f.gebein) this.gebeine(c, name, M, f.tief);
      if (f.koerper < 1) { this.welkt(M, c.type, f.koerper); R.zeige(c.seed, c.type, name, c.t, (c.seed * 1.7) % 6.28, M, c.o, -f.koerper); }
    }
    this.wild(dt, alpha, R);
    for (const q of this.netze.values()) { q.m.count = q.n; q.m.visible = q.n > 0; if (q.n) q.m.instanceMatrix.needsUpdate = true; }
  }
  /** Der Körper fällt in sich zusammen; Geschütz und Wagen sinken nur ein */
  welkt(mat, typ, k) { if (k <= 0) return; const e = mat.elements, w = weich(k); if (GESCHUETZ.has(typ) || typ === 'wagon') { e[13] -= w * 1.1; return; } const h = 1 - 0.72 * w; e[4] *= h; e[5] *= h; e[6] *= h; e[13] -= 0.05 * w * w; }
  /** Erlegtes Wild wird mit jeder Portion weniger, bis nur Knochen bleiben */
  wild(dt, alpha, R) {
    const s = this.v.sim; for (const d of s.res) if (d.type === 'deer' && d.dead && s.seen(d.x, d.z)) {
      const y = s.h(d.x, d.z); d.rt = (d.rt ?? (d.tod == null ? 0 : (s.tick - d.tod) / 20)) + dt; if (!this.sichtbar(d.x, y, d.z)) continue; const k = kl(1 - d.amount / (d.max * MAGER));
      M.makeRotationY(d.rd ?? d.dir).setPosition(d.x, y, d.z); if (k > 0.3) this.knochen('hirsch', 'deer', M, 0); this.welkt(M, 'deer', k); R.zeige(d.id, 'deer', 'tod', d.rt, d.id % 6, M, NEUTRAL, -k);
    }
  }
}
