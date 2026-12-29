// Bäume aus Blender (tools/blender/generate_vegetation.py): acht Arten mit je fünf Gestalten in zwei Netzstufen;
// das Fernbild rendert wald.js aus der ersten Stufe. Sträucher, Farne und Halme entstehen hier aus Blattkarten.
import * as THREE from 'three';
import { rng } from '../sim/map.js';
import { rohrGeo } from './geo.js';
import { MAT } from './materialien.js';
import { AZ, uvKachel, zweigeEin } from './laub.js';
import { lade, bild, pflanzeGeo } from './asset.js';

/** Nadelbäume zuerst: Shader und Winterlaub unterscheiden an NADELN */
export const ARTEN = ['fichte', 'kiefer', 'tanne', 'eiche', 'birke', 'buche', 'ahorn', 'tot'], NADELN = 3, GESTALTEN = 5;
const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.t = []; this.ix = []; }
  v(p, n, c, u, w, mat, flex, ph) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(...c); this.uv.push(u, w); this.t.push(mat, flex, ph); return this.p.length / 3 - 1; }
  rohr(L, seg, mat, c, flex) { const g = rohrGeo(L.map((q) => [q.p.x, q.p.y, q.p.z, q.r]), seg, false), P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = Math.min(1, 0.45 + y * 1.6); this.v(V(P.getX(i), y, P.getZ(i)), V(N.getX(i), N.getY(i), N.getZ(i)), [...c, k], 0, 0, mat, flex * Math.max(0, y) * 0.12, 0); } for (const i of g.index.array) this.ix.push(b + i); }
  /** Blattkarte: Stiel bei p, Spitze entlang d, Breite entlang s */
  karte(p, d, s, L, B, kach, nor, c, flex, ph, knick = 0) { const [u, v, w, h] = uvKachel(kach), n = d.clone().cross(s).normalize(), rows = knick ? 3 : 2, b = this.p.length / 3; for (let i = 0; i < rows; i++) { const t = i / (rows - 1), q = p.clone().addScaledVector(d, L * t).addScaledVector(n, knick * L * t * t); for (const e of [-0.5, 0.5]) this.v(q.clone().addScaledVector(s, B * e), nor(q), c(q), u + w * (e + 0.5), v + h * t, 255, flex * (0.4 + 0.6 * t), ph); } for (let i = 0; i < rows - 1; i++) { const a = b + i * 2; this.ix.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  bau() { const g = new THREE.BufferGeometry(), a = (n, arr, k, no) => g.setAttribute(n, new THREE.BufferAttribute(arr, k, no)); a('position', new Float32Array(this.p), 3); const q = (l, k, f) => { const o = new Int8Array((l.length / k) * 4); for (let i = 0; i < l.length / k; i++) for (let j = 0; j < k; j++) o[i * 4 + j] = Math.round(f(l[i * k + j])); return o; }; a('aN', q(this.n, 3, (x) => x * 127), 4, true); g.setAttribute('normal', g.attributes.aN); a('aC', new Uint8Array(this.c.map((x) => Math.min(255, Math.max(0, x * 255)))), 4, true); a('aUv', new Uint16Array(this.uv.map((x) => x * 65535)), 2, true); const t = new Uint8Array((this.t.length / 3) * 4); for (let i = 0; i < this.t.length / 3; i++) { t[i * 4] = this.t[i * 3]; t[i * 4 + 1] = Math.min(255, this.t[i * 3 + 1] * 255); t[i * 4 + 2] = this.t[i * 3 + 2] * 255; } a('aT', t, 4, false); g.setIndex(new THREE.BufferAttribute(new Uint16Array(this.ix), 1)); g.tri = this.ix.length / 3; return g; }
}
const quer = (d, R) => { const s = V(R() - 0.5, R() - 0.5, R() - 0.5).cross(d); return s.lengthSq() < 1e-6 ? V(1, 0, 0) : s.normalize(); };
let warten = null; const netze = [];
/** Holt Bäume und Zweigbilder. netze[Art][Gestalt][Stufe] */
export const ladeBaeume = () => (warten ||= (async () => { const [M, b] = await Promise.all([Promise.all(ARTEN.map((a) => lade('vegetation/' + a))), bild('laub.webp')]); zweigeEin(b); M.forEach((o, i) => { netze[i] = Array.from({ length: GESTALTEN }, (_, v) => ['a', 'b'].map((l) => pflanzeGeo(o[`${ARTEN[i]}_${v}_${l}`], AZ))); }); })());
export const baumNetze = () => (netze.length === ARTEN.length ? netze : null);
/** Busch, Farn und ähnliches: Karten rund um einen Mittelpunkt */
export function strauch(kach, { n = 26, r = 0.42, h = 0.5, gr = 0.42, seed = 1, stamm = true, farn = false, steil = 0.75, beeren = 0, bfarbe = null } = {}) {
  const R = rng(seed * 53), N = new Netz(); if (stamm) for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(), d = V(Math.cos(a) * r * 0.7, h * (0.6 + R() * 0.4), Math.sin(a) * r * 0.7); N.rohr([{ p: V(0, -0.05, 0), r: 0.022 }, { p: d.clone().multiplyScalar(0.55).setY(d.y * 0.4), r: 0.014 }, { p: d, r: 0.006 }], 4, MAT.holz, [0.36, 0.28, 0.2], 0.3); }
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R() * 0.6, t = i / n, f = R(), l = 0.85 + R() * 0.3; if (farn) { const d = V(Math.cos(a), steil * (1 - t * 0.45), Math.sin(a)).normalize(), s = V(-Math.sin(a), 0, Math.cos(a)); N.karte(V(0, 0, 0), d, s, gr * (0.8 + R() * 0.4), gr * 0.62, kach, (q) => V(q.x, 0.5, q.z).normalize(), (q) => [l, l, l, 0.4 + 0.6 * Math.min(1, Math.hypot(q.x, q.z) / gr * 1.6)], 0.4, f, -0.42); continue; }
    const p = V(Math.cos(a) * r * Math.sqrt(t), h * (0.25 + 0.75 * (1 - t * 0.7) * R() ** 0.4), Math.sin(a) * r * Math.sqrt(t)), e = V(p.x, 0.35 + R() * 0.5, p.z).normalize(); N.karte(p.clone().addScaledVector(e, -gr * 0.4), e, quer(e, R), gr, gr, kach, (q) => V(q.x, q.y - h * 0.2, q.z).normalize(), (q) => [l, l, l, 0.4 + 0.6 * Math.min(1, q.y / h)], 0.5, f, 0.1); }
  for (let i = 0; i < beeren; i++) { const a = R() * 6.283, b = 0.25 + R() * 1.1, q = V(Math.cos(a) * Math.cos(b) * (r + 0.13), h * 0.45 + Math.sin(b) * h * 0.62, Math.sin(a) * Math.cos(b) * (r + 0.13)), c = bfarbe || [0.62 + R() * 0.2, 0.08 + R() * 0.08, 0.12]; N.rohr([[-0.038, 0.012], [-0.012, 0.036], [0.018, 0.034], [0.04, 0.01]].map(([y, w]) => ({ p: q.clone().add(V(0, y, 0)), r: w })), 5, MAT.haut, c, 0.4); }
  return N.bau();
}
/** Grasbüschel: zwei gekreuzte Karten, für sehr viele Instanzen */
export function bueschel() { const g = new THREE.BufferGeometry(), p = [], u = [], ix = []; for (let k = 0; k < 2; k++) { const a = k * 1.45 + 0.3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5, b = p.length / 3; p.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); return g; }
