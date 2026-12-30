// Ladung auf Karren, Kai und Schiffsdeck: dieselben Warenstapel wie in den Lagern, verkleinert. Je Ware ein Sammelnetz.
import * as THREE from 'three';
import { STAPEL } from '../sim/bau.js';
import { form } from './asset.js';
import { plast } from './stoff.js';

const MAX = 64, M = new THREE.Matrix4(), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), K = new THREE.Box3(); let mat = null;
export class Ladung {
  constructor(scene) { this.scene = scene; this.da = new Map(); mat ||= plast({ fuss: 0 }); }
  beginn() { for (const q of this.da.values()) q.n = 0; }
  netz(g) {
    const n = STAPEL[g] || 'kiste'; let q = this.da.get(n); if (q) return q; const geo = form('landschaft/stapel', `${n}0_b`); if (!geo.attributes.position) return null; /* wird noch geladen */ K.setFromBufferAttribute(geo.attributes.position); const m = new THREE.InstancedMesh(geo, mat, MAX); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m);
    q = { m, n: 0, mx: (K.min.x + K.max.x) / 2, my: K.min.y, mz: (K.min.z + K.max.z) / 2, b: K.max.x - K.min.x, h: K.max.y - K.min.y, l: K.max.z - K.min.z }; this.da.set(n, q); return q;
  }
  /** Ware g in einen Kasten b × l × h stellen, Mitte unten bei (0, y, z) im Raum der Matrix A; k: Füllstand 0 bis 1. Der Stapel dreht sich, wenn er so besser passt. */
  leg(g, A, x, y, z, b, l, h, k = 1) {
    const q = this.netz(g); if (!q || q.n >= MAX || k <= 0.02) return; const quer = q.b > q.l === b < l, B = quer ? q.l : q.b, L = quer ? q.b : q.l, s = Math.min(b / B, l / L, h / q.h), w = quer ? Math.PI / 2 : 0;
    // Mitte des Stapels auf den Punkt legen, erst danach drehen
    P.set(-q.mx, 0, -q.mz).applyAxisAngle(Y, w); const f = Math.min(1, 0.45 + 0.55 * k), H = s * Math.min(1, k * 1.15); M.compose(S.set(x + P.x * s * f, y - q.my * H, z + P.z * s * f), Q.setFromAxisAngle(Y, w), new THREE.Vector3(s * f, H, s * f)).premultiply(A); q.m.setMatrixAt(q.n++, M);
  }
  ende() { for (const q of this.da.values()) { q.m.count = q.n; q.m.visible = q.n > 0; if (q.n) q.m.instanceMatrix.needsUpdate = true; } }
}
