// Baukasten für zusammengesetzte Geometrien mit Vertexfarben und Materialkennung.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

import { MAT } from './materialien.js';
import { rng, fbm } from '../sim/map.js';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
export const TEAMC = 0xff00ff; // Platzhalter, im Shader durch die Teamfarbe ersetzt
// Kennungen sind Ebenen der Materialbibliothek (materialien.js)
export const PLAIN = MAT.schlicht, TILE = MAT.ton, BRICK = MAT.bruchstein, PLANK = MAT.bretter, HOLZ = MAT.holz, PUTZ = MAT.putz, QUADER = MAT.quader, ZIEGEL = MAT.ziegel, STROH = MAT.stroh, EISEN = MAT.metall, STOFF = MAT.stoff, LEDER = MAT.leder, GLAS = 19;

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
  constructor(fein = true) { this.p = []; this.n = []; this.c = []; this.m = []; this.ix = []; this.stack = new THREE.Matrix4(); this.fein = fein; this.dach = 'ziegel'; this.fach = 0; this.rinne = false; this.rr = rng(7); }
  add(g, col, mat = 0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
    M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz)).premultiply(this.stack); g.applyMatrix4(M); if (col === TEAMC) C.setRGB(1, 0, 1); else C.set(col);
    const p = g.attributes.position.array, n = g.attributes.normal.array, o = this.p.length / 3, k = p.length / 3; if (mat === HOLZ && k) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const q = i % 3; if (p[i] < a[q]) a[q] = p[i]; if (p[i] > b[q]) b[q] = p[i]; } mat += faser(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); } for (let i = 0; i < k; i++) { this.c.push(C.r, C.g, C.b); this.m.push(mat); } if (g.index) for (const i of g.index.array) this.ix.push(o + i); else for (let i = 0; i < k; i++) this.ix.push(o + i); return this;
  }
  box(w, h, d, x, y, z, col, mat = 0, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, mat, x, y, z, rx, ry, rz); }
  cyl(r1, r2, h, x, y, z, col, mat = 0, seg = 8, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), col, mat, x, y, z, rx, ry, rz); }
  ball(r, x, y, z, col, sx = 1, sy = 1, sz = 1, seg = 8) { return this.add(new THREE.SphereGeometry(r, seg, Math.max(5, seg - 2)), col, 0, x, y, z, 0, 0, 0, sx, sy, sz); }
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
  /** Gedrehter Körper aus einem Profil [[Halbmesser, Höhe], …] */
  dreh(prof, x, y, z, col, mat = 0, seg = 12, rx = 0, ry = 0, rz = 0) { if (!this.fein) seg = Math.ceil(seg * 0.55); return this.add(new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), seg), col, mat, x, y, z, rx, ry, rz); }
  /** Unregelmäßiger Felsbrocken mit abgeflachten Bruchflächen */
  fels(r, x, y, z, col, seed = 1, stufe = 2, sy = 0.75, mat = MAT.bruchstein) {
    let g = new THREE.IcosahedronGeometry(1, stufe); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, R = rng(seed * 97 + 5), cut = Array.from({ length: 9 }, () => { const a = R() * 6.283, b = (R() - 0.35) * 2.2, c = Math.cos(b); return [Math.cos(a) * c, Math.sin(b), Math.sin(a) * c, 0.62 + R() * 0.3]; });
    for (let i = 0; i < p.count; i++) { let a = [p.getX(i), p.getY(i), p.getZ(i)]; const n = 0.84 + 0.36 * fbm(a[0] * 1.7 + seed * 3, a[1] * 1.7 + a[2] * 1.7, seed, 3); a = a.map((q) => q * n); for (const [cx, cy, cz, d] of cut) { const o = a[0] * cx + a[1] * cy + a[2] * cz - d; if (o > 0) a = [a[0] - cx * o * 0.92, a[1] - cy * o * 0.92, a[2] - cz * o * 0.92]; } p.setXYZ(i, ...a); }
    g.computeVertexNormals(); return this.add(g, col, mat, x, y, z, 0, seed * 1.7, 0, r, r * sy, r);
  }
  tri(a, b, c, col, mat = 0) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c], 3)); g.computeVertexNormals();
    return this.add(g, col, mat);
  }
  /** Viereck gegen den Uhrzeigersinn, flache Normale; schneller Weg für Tausende Ziegel */
  quad(a, b, c, d, col, mat = 0) {
    const e = this.stack.elements, o = this.p.length / 3, P = []; if (col === TEAMC) C.setRGB(1, 0, 1); else C.set(col); for (const q of d ? [a, b, c, d] : [a, b, c]) P.push([e[0] * q[0] + e[4] * q[1] + e[8] * q[2] + e[12], e[1] * q[0] + e[5] * q[1] + e[9] * q[2] + e[13], e[2] * q[0] + e[6] * q[1] + e[10] * q[2] + e[14]]);
    const A = P[0], B = P[1], D = P[P.length - 1], K = P[2], u = [K[0] - A[0], K[1] - A[1], K[2] - A[2]], v = d ? [D[0] - B[0], D[1] - B[1], D[2] - B[2]] : [B[0] - A[0], B[1] - A[1], B[2] - A[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = (d ? 1 : -1) * (Math.hypot(...n) || 1); n = n.map((x) => x / l); if (mat === HOLZ) { const Z = P[P.length - 1]; mat += faser(Z[0] - A[0], Z[1] - A[1], Z[2] - A[2]); }
    for (const q of P) { this.p.push(...q); this.n.push(...n); this.c.push(C.r, C.g, C.b); this.m.push(mat); } this.ix.push(o, o + 1, o + 2); if (d) this.ix.push(o, o + 2, o + 3); return this;
  }
  /** Farbe leicht schwanken lassen */
  ton(col, k = 0.1) { C.set(col); const f = 1 + (this.rr() - 0.5) * 2 * k; return C.setRGB(C.r * f, C.g * f * (1 + (this.rr() - 0.5) * k * 0.5), C.b * f).getHex(); }
  /** Dachfläche aus einzeln gelegten Reihen: Traufe A→B, First D→C. Art aus this.dach: stroh, schindel, ziegel, schiefer */
  dachflaeche(A, B, K, D, col) {
    col = this.gebrannt(col);
    const art = this.dach, L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), v = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]]; let N = [v[1] * w[2] - v[2] * w[1], v[2] * w[0] - v[0] * w[2], v[0] * w[1] - v[1] * w[0]]; const ln = Math.hypot(...N) || 1; N = N.map((x) => x / ln);
    const up = (p, h) => [p[0] + N[0] * h, p[1] + N[1] * h, p[2] + N[2] * h], hoehe = Math.max(d(A, D), d(B, K)), [bw, bh, dick, mat] = { stroh: [0.17, 0.24, 0.085, MAT.stroh], schindel: [0.115, 0.155, 0.026, MAT.holz], ziegel: [0.13, 0.15, 0.036, MAT.ton], schiefer: [0.125, 0.125, 0.02, MAT.schlicht] }[art], rows = Math.max(1, Math.round(hoehe / bh)), R = this.rr;
    this.quad(A, D, K, B, 0x5b4630, MAT.bretter); // Unterseite
    for (let r = 0; r < rows; r++) { const t0 = r / rows, t1 = Math.min(1, (r + (art === 'stroh' ? 1.5 : 1.25)) / rows), a = L(A, D, t0), b = L(B, K, t0), c = L(A, D, t1), e = L(B, K, t1), W = d(a, b), n = this.fein ? Math.max(1, Math.round(W / bw)) : 1, off = this.fein && r % 2 ? 0.5 / n : 0, rowc = this.fein ? col : this.ton(col, 0.12);
      for (let i = off ? -1 : 0; i < n; i++) { const u0 = Math.max(0, i / n + off), u1 = Math.min(1, (i + 1) / n + off); if (u1 - u0 < 0.01 / n) continue; const g = this.fein ? 0.004 / Math.max(0.1, W) : 0, j = this.fein ? (R() - 0.5) * (art === 'stroh' ? 0.05 : art === 'ziegel' ? 0.012 : 0.022) : 0, h = dick * (1 + (this.fein ? (R() - 0.5) * 0.5 : 0)), cc = this.fein ? this.ton(R() < 0.06 ? (art === 'ziegel' || art === 'schindel' ? 0x7d5f4a : C.set(rowc).multiplyScalar(0.72).getHex()) : rowc, art === 'stroh' ? 0.09 : 0.17) : rowc, s0 = Math.min(1, Math.max(0, j / hoehe));
        const p0 = L(L(a, b, u0 + g), L(c, e, u0 + g), r ? s0 : 0), p1 = L(L(a, b, u1 - g), L(c, e, u1 - g), r ? s0 : 0), q0 = L(c, e, u0 + g), q1 = L(c, e, u1 - g), P0 = up(p0, h), P1 = up(p1, h), Q0 = up(q0, 0.006), Q1 = up(q1, 0.006);
        if (art === 'ziegel' && this.fein) { const m0 = L(P0, P1, 0.5), M0 = up(m0, 0.022), M1 = up(L(Q0, Q1, 0.5), 0.022); this.quad(P0, M0, M1, Q0, cc, mat); this.quad(M0, P1, Q1, M1, cc, mat); this.quad(p0, up(L(p0, p1, 0.5), 0.012), M0, P0, cc, mat); this.quad(up(L(p0, p1, 0.5), 0.012), p1, P1, M0, cc, mat); }
        else { this.quad(P0, P1, Q1, Q0, cc, mat); this.quad(p0, p1, P1, P0, art === 'stroh' ? this.ton(0xc9ad72, 0.12) : art === 'schiefer' ? 0x363c42 : cc, mat); } } }
  }
  /** Gebrannter Ton: gebrochenes Rotbraun statt reiner Farbe */
  gebrannt(col) { return this.dach === 'ziegel' ? C.set(col).lerp(new THREE.Color(0xa87a58), 0.42).getHex() : col; }
  /** Rundstab entlang einer Kante, etwa Firstziegel, Rinne oder Grat */
  first(a, b, r, col, mat) { if (mat === MAT.ton) col = this.gebrannt(col); const n = this.fein ? Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.2)) : 1, at = (t, k) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, k]; for (let i = 0; i < n; i++) this.rohr([at(i / n, r * 1.08), at((i + 1.08) / n > 1 ? 1 : (i + 1.08) / n, r * 0.92)], this.ton(col, 0.12), mat, this.fein ? 7 : 5); }
  get dachstoff() { return { stroh: MAT.stroh, schindel: MAT.holz, ziegel: MAT.ton, schiefer: MAT.schlicht }[this.dach]; }
  /** Satteldach, First entlang z, mit Ortgang, Sparrenköpfen, Firstziegeln und Dachrinne */
  gable(w, h, d, x, y, z, col, wall, wallMat, over = 0.22) {
    const k = h / (w / 2), e = w / 2 + over * 0.85, y0 = y - over * 0.85 * k + 0.05, y1 = y + h + 0.05, o = d / 2 + over, F = 0x4f3825, big = d > 0.7;
    this.dachflaeche([x + e, y0, z + o], [x + e, y0, z - o], [x, y1, z - o], [x, y1, z + o], col); this.dachflaeche([x - e, y0, z - o], [x - e, y0, z + o], [x, y1, z + o], [x, y1, z - o], col);
    if (this.dach === 'stroh') this.rohr(Array.from({ length: 7 }, (_, i) => [x + (this.rr() - 0.5) * 0.02, y1 + 0.03, z - o + (i / 6) * 2 * o, 0.1 + (this.rr() - 0.5) * 0.02]), this.ton(col, 0.05), MAT.stroh, 8); else this.first([x, y1 + 0.02, z - o], [x, y1 + 0.02, z + o], 0.055, col, this.dachstoff);
    for (const s of [-1, 1]) { const zz = z + (s * d) / 2, A = [x - w / 2, y, zz], B = [x + w / 2, y, zz], T = [x, y + h, zz]; s > 0 ? this.quad(A, B, T, null, wall, wallMat) : this.quad(B, A, T, null, wall, wallMat); for (const q of [-1, 1]) { const m = Math.hypot(e, y1 - y0), an = Math.atan2(y1 - y0, e); this.kasten(m, 0.1, 0.035, x + (q * e) / 2, (y0 + y1) / 2 - 0.03, z + s * o, F, HOLZ, 0.008, 0, 0, -q * an); }
      if (this.fach && big && this.fein) { this.kasten(0.075, h * 0.86, 0.05, x, y + h * 0.43, zz, this.fach, HOLZ, 0.01); for (const q of [-1, 1]) this.kasten(0.06, h * 0.62, 0.045, x + q * w * 0.2, y + h * 0.27, zz, this.fach, HOLZ, 0.01, 0, 0, q * 0.35); } }
    if (big && this.fein) for (const q of [-1, 1]) { const n = Math.round(d / 0.32); for (let i = 0; i <= n; i++) this.kasten(over * 1.5 + 0.1, 0.055, 0.055, x + q * (w / 2 + over * 0.35), y - over * 0.3 * k + 0.0, z - d / 2 + (i / n) * d, F, HOLZ, 0.008, 0, 0, -q * Math.atan(k)); if (this.rinne) this.rohr([[x + q * (e + 0.03), y0 + 0.0, z - o, 0.035], [x + q * (e + 0.03), y0 - 0.02, z + o, 0.035]], 0x6e7470, EISEN, 6); }
    return this;
  }
  /** Walmdach */
  hip(w, h, d, x, y, z, col, over = 0.25) {
    const a = w / 2 + over, b = d / 2 + over, t = Math.max(0, d / 2 - w / 2), y0 = y - 0.06, T = [x, y + h, z - t], S2 = [x, y + h, z + t], P = [[x - a, y0, z - b], [x + a, y0, z - b], [x + a, y0, z + b], [x - a, y0, z + b]];
    this.dachflaeche(P[1], P[0], T, T, col); this.dachflaeche(P[3], P[2], S2, S2, col); this.dachflaeche(P[2], P[1], T, S2, col); this.dachflaeche(P[0], P[3], S2, T, col); const r = this.dach === 'stroh' ? 0.075 : 0.042, m = this.dachstoff, k = (q) => [q[0], q[1] + 0.03, q[2]];
    for (const [p, q] of [[P[0], T], [P[1], T], [P[2], S2], [P[3], S2]]) this.first(k(p), k(q), r, col, m); if (t > 0.02) this.first(k(T), k(S2), r * 1.15, col, m); this.quad(P[0], P[1], P[2], P[3], 0x5b4630, PLANK); if (this.dach !== 'stroh') this.kugel(0.05, x, y + h + 0.08, z + t, 0xb99a4c, EISEN); return this;
  }
  /** Kegel- oder Zeltdach mit n Seiten */
  kegel(r, h, x, y, z, col, n = 10, ry = 0) { const P = (i) => { const a = ry + (i / n) * 6.28318; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; }, T = [x, y + h, z]; for (let i = 0; i < n; i++) { this.dachflaeche(P(i), P(i + 1), T, T, col); if (n < 7) this.first(P(i), T, 0.04, col, this.dachstoff); } this.kugel(0.055, x, y + h + 0.03, z, 0xb99a4c, EISEN); return this; }
  /** Winzige runde Form für Blüten, Früchte, Nägel */
  perle(r, x, y, z, col, mat = 0) { const g = new THREE.OctahedronGeometry(r, this.fein && r > 0.03 ? 1 : 0), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count * 3; i++) n.array[i] = p.array[i] / r; return this.add(g, col, mat, x, y, z); }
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
