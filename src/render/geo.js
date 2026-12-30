// Baukasten für zusammengesetzte Geometrien mit Vertexfarben und Materialkennung.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { MAT } from './materialien.js';
import { rng, fbm } from '../sim/map.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
export const TEAMC = 0xff00ff; // Platzhalter, im Shader durch die Teamfarbe ersetzt
// Kennungen sind Ebenen der Materialbibliothek (materialien.js)
export const BRICK = MAT.bruchstein, PLANK = MAT.bretter, HOLZ = MAT.holz, EISEN = MAT.metall, STOFF = MAT.stoff;

/** Richtung der Holzfaser: 0 = x, 32 = y, 64 = z; der Shader dreht die Textur danach */
const faser = (x, y, z) => { x = Math.abs(x); y = Math.abs(y); z = Math.abs(z); return y >= x && y >= z ? 32 : z > x ? 64 : 0; };

export function rohrGeo(L, seg = 7, zu = true) {
  const p = [], ix = [], n = L.length; let N = null;
  for (let i = 0; i < n; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(n - 1, i + 1)], T = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); if (!N) N = new THREE.Vector3(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0); N.addScaledVector(T, -N.dot(T)).normalize(); const B = T.clone().cross(N); for (let k = 0; k < seg; k++) { const w = (k / seg) * 6.28318, c = Math.cos(w) * L[i][3], s = Math.sin(w) * L[i][3]; p.push(L[i][0] + N.x * c + B.x * s, L[i][1] + N.y * c + B.y * s, L[i][2] + N.z * c + B.z * s); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg); ix.push(a, b, a + seg, b, b + seg, a + seg); }
  if (zu) for (const e of [0, n - 1]) { const m = p.length / 3; p.push(L[e][0], L[e][1], L[e][2]); for (let k = 0; k < seg; k++) { const a = e * seg + k, b = e * seg + ((k + 1) % seg); e ? ix.push(a, b, m) : ix.push(b, a, m); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Geo {
  /** fein: volle Einzelheiten; sonst Fernstufe mit denselben Umrissen */
  constructor(fein = true) { this.p = []; this.n = []; this.c = []; this.m = []; this.ix = []; this.stack = new THREE.Matrix4(); this.fein = fein; this.rr = rng(7); }
  add(g, col, mat = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.stack); g.applyMatrix4(M); if (col === TEAMC) C.setRGB(1, 0, 1); else C.set(col);
    const p = g.attributes.position.array, n = g.attributes.normal.array, o = this.p.length / 3, k = p.length / 3; if (mat === HOLZ && k) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const q = i % 3; if (p[i] < a[q]) a[q] = p[i]; if (p[i] > b[q]) b[q] = p[i]; } mat += faser(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); } for (let i = 0; i < k; i++) { this.c.push(C.r, C.g, C.b); this.m.push(mat); } if (g.index) for (const i of g.index.array) this.ix.push(o + i); else for (let i = 0; i < k; i++) this.ix.push(o + i); return this;
  }
  box(w, h, d, x, y, z, col, mat = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, mat, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, x, y, z, col, mat = 0, seg = 8, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), col, mat, x, y, z, rx, ry, rz); }
  /** Kasten mit gebrochenen Kanten: fängt Licht wie echtes Holz oder Stein. f = Breite der Fase */
  kasten(w, h, d, x, y, z, col, mat = 0, f = 0.02, rx = 0, ry = 0, rz = 0) {
    if (!this.fein || f < 0.005) return this.box(w, h, d, x, y, z, col, mat, rx, ry, rz); f = Math.min(f, w * 0.45, h * 0.45, d * 0.45); const a = [w / 2, h / 2, d / 2], v = [], put = (...q) => { for (const e of q) v.push(...e); }, P3 = (s, k) => [0, 1, 2].map((i) => s[i] * (a[i] - (i === k ? 0 : f)));
    const quad = (A, B, D, E2, n) => { const u = B.map((q, i) => q - A[i]), w2 = D.map((q, i) => q - A[i]), c = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]]; c[0] * n[0] + c[1] * n[1] + c[2] * n[2] > 0 ? put(A, B, D, A, D, E2) : put(A, D, B, A, E2, D); };
    for (let k = 0; k < 3; k++) { const i = (k + 1) % 3, j = (k + 2) % 3; for (const s of [-1, 1]) { const q = (p, r) => { const e = [0, 0, 0]; e[k] = s; e[i] = p; e[j] = r; return P3(e, k); }, n = [0, 0, 0]; n[k] = s; quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n); }
      for (const s of [-1, 1]) for (const t of [-1, 1]) { const e = (r, o) => { const c = [0, 0, 0]; c[k] = r; c[i] = s; c[j] = t; return P3(c, o); }, n = [0, 0, 0]; n[i] = s; n[j] = t; quad(e(-1, i), e(1, i), e(1, j), e(-1, j), n); } }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (const r of [-1, 1]) { const e = [s, t, r], [A, B, D] = [P3(e, 0), P3(e, 1), P3(e, 2)]; s * t * r > 0 ? put(A, B, D) : put(A, D, B); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return this.add(g, col, mat, x, y, z, rx, ry, rz);
  }
  /** Rohr entlang von Punkten [x, y, z, Halbmesser] mit weichen Normalen */
  rohr(L, col, mat = 0, seg = 7, zu = true) { if (!this.fein) seg = Math.min(seg, 5); const g = rohrGeo(L, seg, zu); return this.add(g, col, mat); }
  /** Unregelmäßiger Felsbrocken mit abgeflachten Bruchflächen */
  fels(r, x, y, z, col, seed = 1, stufe = 2, sy = 0.75, mat = MAT.fels) {
    let g = new THREE.IcosahedronGeometry(1, stufe); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, R = rng(seed * 97 + 5), cut = Array.from({ length: 9 }, () => { const a = R() * 6.283, b = (R() - 0.35) * 2.2, c = Math.cos(b); return [Math.cos(a) * c, Math.sin(b), Math.sin(a) * c, 0.62 + R() * 0.3]; });
    for (let i = 0; i < p.count; i++) { let a = [p.getX(i), p.getY(i), p.getZ(i)]; const n = 0.84 + 0.36 * fbm(a[0] * 1.7 + seed * 3, a[1] * 1.7 + a[2] * 1.7, seed, 3); a = a.map((q) => q * n); for (const [cx, cy, cz, d] of cut) { const o = a[0] * cx + a[1] * cy + a[2] * cz - d; if (o > 0) a = [a[0] - cx * o * 0.92, a[1] - cy * o * 0.92, a[2] - cz * o * 0.92]; } p.setXYZ(i, ...a); }
    g.computeVertexNormals(); return this.add(g, col, mat, x, y, z, 0, seed * 1.7, 0, r, r * sy, r);
  }
  /** Viereck gegen den Uhrzeigersinn, flache Normale; schneller Weg für Tausende Ziegel */
  quad(a, b, c, d, col, mat = 0) {
    const e = this.stack.elements, o = this.p.length / 3, P = []; if (col === TEAMC) C.setRGB(1, 0, 1); else C.set(col); for (const q of d ? [a, b, c, d] : [a, b, c]) P.push([e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]);
    const A = P[0], B = P[1], D = P[P.length - 1], K = P[2], u = [K[0] - A[0], K[1] - A[1], K[2] - A[2]], v = d ? [D[0] - B[0], D[1] - B[1], D[2] - B[2]] : [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = (d ? 1 : -1) * (Math.hypot(...n) || 1); n = n.map((x) => x / l); if (mat === HOLZ) { const Z = P[P.length - 1]; mat += faser(Z[0] - A[0], Z[1] - A[1], Z[2] - A[2]); }
    for (const q of P) { this.p.push(...q); this.n.push(...n); this.c.push(C.r, C.g, C.b); this.m.push(mat); } this.ix.push(o, o + 1, o + 2); if (d) this.ix.push(o, o + 2, o + 3); return this;
  }
  /** Farbe leicht schwanken lassen */
  ton(col, k = 0.1) { C.set(col); const f = 1 + (this.rr() - 0.5) * 2 * k; return C.setRGB(C.r * f, C.g * f * (1 + (this.rr() - 0.5) * k * 0.5), C.b * f).getHex(); }
  kugel(r, x, y, z, col, mat = 0, sy = 1) { return this.add(new THREE.SphereGeometry(r, this.fein ? 12 : 7, this.fein ? 8 : 5), col, mat, x, y, z, 0, 0, 0, 1, sy, 1); }
  at(x, y, z, ry, fn) { const s = this.stack.clone(); this.stack.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(); this.stack.copy(s); return this; }
  build() {
    const g = new THREE.BufferGeometry(), n = new Int8Array((this.n.length / 3) * 4); for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) { n[j] = Math.round(this.n[i] * 127); n[j + 1] = Math.round(this.n[i + 1] * 127); n[j + 2] = Math.round(this.n[i + 2] * 127); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.m), 1)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.ix, 1) : new THREE.Uint16BufferAttribute(this.ix, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
