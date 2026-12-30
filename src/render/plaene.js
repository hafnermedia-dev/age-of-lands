// Baupläne auf dem Boden: Umrisse der geplanten Gebäude, Mauern und Straßen, dazu die Rahmen der Bauwerkzeuge.
import * as THREE from 'three';
import { BUILDINGS } from '../sim/data.js';
import { WEGPLAN, planGrund } from '../sim/planung.js';
import { blenderModell } from './gebaeude.js';

const M = new THREE.Matrix4(), C = new THREE.Color(), MAX = 420, RAHMEN = 240;
/** frei, wartet auf Zeitalter oder Vorbau, blockiert */
const FARBE = { gut: 0x8fc8ff, warten: 0xb9a7e8, zu: 0xff6a4d };

export class Plaene {
  constructor(view) {
    this.v = view; this.L = new Map(); this.sig = ''; this.z = 0; const glas = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
    this.mat = Object.fromEntries(Object.entries(FARBE).map(([k, c]) => [k, glas(c, 0.38)])); this.boden = Object.fromEntries(Object.entries(FARBE).map(([k, c]) => [k, glas(c, 0.3)]));
    const viele = (g, n, o, t = true) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, depthTest: t, fog: false }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = 4; view.scene.add(m); return m; };
    this.wand = viele(new THREE.BoxGeometry(0.94, 1.5, 0.94).translate(0, 0.75, 0), MAX, 0.4); this.weg = viele(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2), MAX, 0.55); this.weg.material.polygonOffset = true; this.weg.material.polygonOffsetFactor = -4; this.weg.material.polygonOffsetUnits = -4;
    this.rahmen = viele(new THREE.RingGeometry(0.84, 1, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), RAHMEN, 0.95, false); this.flach = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  weg1(id) { const e = this.L.get(id); if (e) { this.v.scene.remove(e.g); this.L.delete(id); } }
  haus(q, p) {
    const g = new THREE.Group(), d = BUILDINGS[q.t], b = { id: q.i, look: q.i, ...(q.t === 'house' && { st: 0 }) }, alter = Math.max(p.age, d.age || 0), m = blenderModell(q.t, alter, b), k = new THREE.Mesh(m.geo, this.mat.gut), f = new THREE.Mesh(this.flach, this.boden.gut);
    k.scale.set(...m.mass); f.scale.set(d.size, 1, d.size); f.position.y = 0.1; g.add(k, f); let y = -9; for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) y = Math.max(y, this.v.sim.h(q.x + (a * d.size) / 2, q.z + (c * d.size) / 2)); g.position.set(q.x, y + 0.03, q.z); g.rotation.y = ((q.r || 0) * Math.PI) / 2; this.v.scene.add(g); const e = { g, k, f, alter: p.age }; this.L.set(q.i, e);
    if (m.warte) m.warte.then(() => { if (this.L.get(q.i) !== e) return; const n = blenderModell(q.t, alter, b); k.geometry = n.geo; k.scale.set(...n.mass); }, () => {});
  }
  update(dt) {
    const s = this.v.sim, p = s.players[s.me], P = p?.w?.plan || []; if ((this.z -= dt) > 0 && P.length === this.n) return; if (!P.length && !this.n) return; this.z = 0.5; this.n = P.length;
    const da = new Set(P.map((q) => q.i)); for (const id of [...this.L.keys()]) if (!da.has(id) || this.L.get(id).alter !== p.age) this.weg1(id); this.wand.count = this.weg.count = 0;
    for (const q of P) {
      const r = planGrund(s, p, q), a = r === 'platz' ? 'zu' : r && r !== 'kosten' ? 'warten' : 'gut', m = WEGPLAN[q.t] ? this.weg : BUILDINGS[q.t].wall ? this.wand : null;
      if (m) { if (m.count < MAX) { m.setMatrixAt(m.count, M.makeTranslation(q.x, Math.max(0, s.h(q.x, q.z)) + (m === this.weg ? 0.08 : 0), q.z)); m.setColorAt(m.count++, C.set(FARBE[a])); } continue; }
      if (!this.L.has(q.i)) this.haus(q, p); const e = this.L.get(q.i); e.k.material = this.mat[a]; e.f.material = this.boden[a];
    }
    for (const m of [this.wand, this.weg]) if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
  /** Rahmen der Bauwerkzeuge: [x, z, Größe, Farbe] */
  zeige(L) {
    const m = this.rahmen; m.count = 0; if (!L) return; for (const [x, z, w, c] of L) { if (m.count >= RAHMEN) break; const s = (w / 2 + 0.2) / Math.SQRT1_2; let y = -9; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) y = Math.max(y, this.v.sim.h(x + (a * w) / 2, z + (b * w) / 2)); m.setMatrixAt(m.count, M.makeScale(s, 1, s).setPosition(x, y + 0.14, z)); m.setColorAt(m.count++, C.set(c)); }
    if (m.count) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}
