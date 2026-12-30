// Gefällte Bäume: Stamm aus sechs Abschnitten, abgeschlagene Äste und ein Stapel, der mit jedem abgesägten Stück wächst.
// Zeigt nur, was am Baum in der Simulation steht (k: Hiebe, amount: Rest).
import * as THREE from 'three';
import { STAMM, FAELLEN, ENTASTEN, RICHTUNG, stammRest } from '../sim/beruf.js';
import { form } from './asset.js';
import { plast } from './stoff.js';

const TEILE = 6, M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const NAMEN = [0, 1, 2].flatMap((v) => [...Array.from({ length: TEILE }, (_, i) => `stamm${v}_${i}`), `aeste${v}`, ...[0, 1, 2].map((n) => `stapel${v}_${n}`)]);
/** Baumart → Borke: Nadelbäume, Laubbäume, Birke */
const borke = (k) => (k < 3 ? 0 : k === 4 ? 2 : 1);
export const winkel = (w) => Math.atan2(...RICHTUNG[w || 0]);

export class Staemme {
  constructor(group) { this.group = group; this.L = new Map(); this.rest = []; this.netz = {}; this.neu = true; this.t = 0; this.mat = plast({ platz: true, fuss: 0.1 }); for (const n of NAMEN) for (const s of ['a', 'b']) form('landschaft/arbeit', `${n}_${s}`); }
  /** Neigung des Geländes unter dem Stamm */
  static lage(sim, d, w) { const a = winkel(w), x = d.x + Math.sin(a) * STAMM, z = d.z + Math.cos(a) * STAMM; return Math.atan2(sim.h(d.x, d.z) - sim.h(x, z), STAMM); }
  dazu(t, d, sim) { this.L.set(t.id, { t, d, a: winkel(t.w), n: Staemme.lage(sim, d, t.w), v: borke(d.k), y: sim.h(d.x, d.z), st: -1 }); this.neu = true; }
  weg(id, still) { const e = this.L.get(id); if (!e) return false; this.L.delete(id); this.neu = true; if (!still && e.st >= 0) { e.st = 0; e.ende = 30; this.rest.push(e); } return true; }
  setze(name, x, y, z, rx, ry) {
    let m = this.netz[name]; if (!m || m.count >= m.cap) { const cap = m ? m.cap * 2 : 24, n = new THREE.InstancedMesh(form('landschaft/arbeit', name), this.mat, cap); n.cap = cap; n.count = 0; n.castShadow = n.receiveShadow = true; n.frustumCulled = false; if (m) { n.instanceMatrix.array.set(m.instanceMatrix.array); n.count = m.count; this.group.remove(m); m.dispose(); } this.group.add(n); m = this.netz[name] = n; }
    m.setMatrixAt(m.count++, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S)); m.instanceMatrix.needsUpdate = true;
  }
  update(dt, cam, sim) {
    if (!this.L.size && !this.rest.length && !this.neu) return; this.t += dt;
    for (let i = this.rest.length - 1; i >= 0; i--) if ((this.rest[i].ende -= dt) < 0) { this.rest.splice(i, 1); this.neu = true; }
    for (const e of this.L.values()) { const st = (e.t.k || 0) < FAELLEN + ENTASTEN ? -1 : Math.ceil(stammRest(e.t) * TEILE - 1e-6); if (st !== e.st) { e.st = st; this.neu = true; } }
    if (this.t > 0.6) { this.t = 0; for (const e of [...this.L.values(), ...this.rest]) { const nah = Math.hypot(cam.position.x - e.d.x, cam.position.y - e.y, cam.position.z - e.d.z) < 26; if (nah !== e.nah) { e.nah = nah; this.neu = true; } } }
    if (!this.neu) return; this.neu = false; for (const n in this.netz) this.netz[n].count = 0;
    for (const e of [...this.L.values(), ...this.rest]) {
      if (e.st < 0) continue; const s = e.nah ? '_a' : '_b', { x, z } = e.d, y = e.y - 0.02;
      for (let i = 0; i < e.st; i++) this.setze(`stamm${e.v}_${i}${s}`, x, y, z, e.n, e.a);
      if (!e.ende) this.setze(`aeste${e.v}${s}`, x, y, z, e.n, e.a);
      const n = TEILE - e.st; if (n > 0) { const g = n < 3 ? 0 : n < 5 ? 1 : 2, a = e.a + 2.5, px = x + Math.sin(a) * 1.05, pz = z + Math.cos(a) * 1.05; this.setze(`stapel${e.v}_${g}${s}`, px, sim.h(px, pz) - 0.02, pz, 0, e.a + 1.2); }
    }
  }
}
