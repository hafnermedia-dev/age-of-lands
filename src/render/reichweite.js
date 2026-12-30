// Farbige Markierungen für Versorgung und Wohnwert: Rahmen und Zeichen an den Wohnhäusern, die erreichten Felder am Boden, dazu die Vorschau beim Straßenbau.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { U } from './shared.js';

const M = new THREE.Matrix4(), R = new THREE.Matrix4(), C = new THREE.Color(), MAX = 240, WEGE = 130;
/** gut, halb, schlecht. Schlecht trägt zusätzlich ein Kreuz statt einer Raute, damit die Farbe nicht allein entscheidet */
export const FARBE = [0xff5038, 0xffc53a, 0x86e05a];
const kreuz = (d) => { const L = [1, -1].map((k) => new THREE.BoxGeometry(0.24 + d, 1.05 + d, 0.16 + d).rotateZ((k * Math.PI) / 4)), g = new THREE.BufferGeometry(), P = [], I = []; L.forEach((q, i) => { P.push(...q.attributes.position.array); I.push(...[...q.index.array].map((n) => n + i * 24)); }); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; };
const raute = (d) => new THREE.OctahedronGeometry(0.42 + d).scale(1, 1.25, 0.6);

export class Reichweite {
  constructor(view) {
    this.v = view; const netz = (g, n, ordnung, opt) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthWrite: false, ...opt }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = ordnung; view.scene.add(m); return m; };
    this.rahmen = netz(new THREE.RingGeometry(0.86, 1, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), MAX, 3, { opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const oben = { depthTest: false, opacity: 1 };
    this.zeichen = [kreuz, raute].map((f) => [netz(f(0.14), MAX, 5, { ...oben, color: 0x1c0f07, side: THREE.BackSide }), netz(f(0), MAX, 6, oben)]);
    this.wege = netz(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2), WEGE, 4, { opacity: 0.6, depthTest: false }); this.H = []; this.an = false;
  }
  /** H: [Gebäude, Güte 0 bis 1, hervorgehoben]; felder(setze) trägt mit setze(feld, stärke) den erreichten Boden ein; farbe des Bodens */
  zeige(H, felder, farbe = [120, 220, 110]) {
    this.H = H.slice(0, MAX); this.an = true; if (!felder) { if (this.boden) { this.boden = false; U.uOverK.value = 0; } return; }
    const d = (this.d ||= new Uint8Array(N * N * 4)); d.fill(0); felder((i, k) => { d[i * 4] = farbe[0]; d[i * 4 + 1] = farbe[1]; d[i * 4 + 2] = farbe[2]; d[i * 4 + 3] = Math.max(0, Math.min(255, k * 255)); });
    if (!this.t) { this.t = new THREE.DataTexture(d, N, N); this.t.magFilter = this.t.minFilter = THREE.LinearFilter; } this.t.needsUpdate = true; U.uOver.value = this.t; U.uOverK.value = 0.5; this.boden = true;
  }
  aus() { if (!this.an) return; this.an = false; this.H = []; if (this.boden) { this.boden = false; U.uOverK.value = 0; } }
  /** Geplante Straße: hell wird gebaut, gelb ist unbezahlbar, blass liegt schon */
  strasse(cells) {
    const m = this.wege; m.count = 0; if (!cells) return; for (const c of cells) { if (m.count >= WEGE) break; m.setMatrixAt(m.count, M.makeTranslation(c.x, Math.max(0, this.v.sim.h(c.x, c.z)) + 0.12, c.z)); m.setColorAt(m.count++, C.set(c.ok ? 0x9dffa8 : c.neu ? 0xffc34d : 0xcfc7b4)); } if (!m.count) return; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
  }
  update(time) {
    const Z = this.zeichen, r = this.rahmen; r.count = 0; for (const z of Z) for (const m of z) m.count = 0; if (!this.an) return; const cam = this.v.cam.position;
    for (const [b, k, neu] of this.H) {
      const w = this.v.b.get(b.id); if (!w?.g.visible) continue; const f = C.set(FARBE[k >= 0.95 ? 2 : k > 0.02 ? 1 : 0]), s = (b.size / 2 + 0.2) / Math.SQRT1_2; r.setMatrixAt(r.count, M.makeScale(s, 1, s).setPosition(b.x, b.y + 0.14, b.z)); r.setColorAt(r.count++, f);
      const z = Z[k > 0.02 ? 1 : 0], g = neu ? 0.95 + Math.sin(time * 4) * 0.08 : 0.72; M.makeRotationY(Math.atan2(cam.x - b.x, cam.z - b.z)).multiply(R.makeScale(g, g, g)).setPosition(b.x, b.y + (b.def.h || 2.5) + 1.3, b.z); for (const m of z) m.setMatrixAt(m.count, M); z[1].setColorAt(z[1].count, f); for (const m of z) m.count++;
    }
    for (const m of [r, ...Z.flat()]) if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
}
