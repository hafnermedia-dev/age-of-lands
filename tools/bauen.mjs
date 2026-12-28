// Fügt Teile (Distanzfelder und harte Netze) zu Figuren mit LOD-Stufen, Umgebungsverdeckung, Farben und Hautgewichten zusammen.
import { netz, vereinfachen, normalen, grad, Hart, cl, sm, mix } from './netz.mjs';
import { MAT } from '../src/render/materialien.js';
import { index } from '../src/render/skelett.js';
const S40 = Math.sin((40 * Math.PI) / 180), C40 = Math.cos((40 * Math.PI) / 180);
export const hex = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
/** Gewichte eines Punktes am Menschen; art: auto | rock | Knochenname */
export function gewMensch(art, x, y, z) {
  const k = x < 0 ? 'R' : 'L', X = Math.abs(x), W = [], add = (n, w) => w > 0.004 && W.push([n, w]);
  if (art === 'rock') { const q = 0.8 * sm(1.0, 0.72, y), l = sm(-0.13, 0.13, x), v = sm(0.62, 0.42, y) * 0.35; add('huefte', 1 - q); add('beinL', q * l * (1 - v)); add('beinR', q * (1 - l) * (1 - v)); if (v) add(l > 0.5 ? 'schienL' : 'schienR', q * v); return W; }
  if (art === 'umhang') { const q = sm(1.45, 0.8, y); add('brust', 1 - q); add('ruecken', q * (1 - sm(1.1, 0.7, y))); add('huefte', q * sm(1.1, 0.7, y)); return W; }
  const t = (X - 0.185) * S40 + (1.42 - y) * C40, n = (X - 0.185) * C40 - (1.42 - y) * S40, a = art === 'rumpf' ? 0 : sm(-0.03, 0.07, t) * sm(-0.12, -0.075, n) * sm(0.5, 0.62, y);
  if (a > 0) { const e = sm(0.235, 0.335, t), h = sm(0.515, 0.565, t), f = sm(0.618, 0.65, t); add('arm' + k, a * (1 - e)); add('unter' + k, a * e * (1 - h)); add('hand' + k, a * h * (1 - f)); add('finger' + k, a * h * f); }
  const r = 1 - a; if (r < 0.004) return W;
  if (y < 0.98) { const b = sm(0.98, 0.84, y), l = sm(-0.035, 0.035, x), kn = sm(0.56, 0.44, y), fu = sm(0.125, 0.06, y), ze = fu * sm(0.075, 0.125, z); add('huefte', r * (1 - b)); for (const [s, q] of [['L', l], ['R', 1 - l]]) { add('bein' + s, r * b * q * (1 - kn)); add('schien' + s, r * b * q * kn * (1 - fu)); add('fuss' + s, r * b * q * (fu - ze)); add('zehe' + s, r * b * q * ze); } return W; }
  const sl = art === 'rumpf' ? 0 : 0.75 * sm(0.07, 0.15, X) * sm(1.3, 1.4, y), p = r * (1 - sl), u = sm(1.0, 1.13, y), b = sm(1.17, 1.31, y), h = sm(1.45, 1.51, y), c = sm(1.525, 1.58, y); add('schl' + k, r * sl); add('huefte', p * (1 - u)); add('ruecken', p * u * (1 - b)); add('brust', p * b * (1 - h)); add('hals', p * h * (1 - c)); add('kopf', p * c); return W;
}
const grenzen = (f, g) => { const s = 0.03, b = [9, 9, 9, -9, -9, -9]; for (let x = g[0]; x <= g[3]; x += s) for (let y = g[1]; y <= g[4]; y += s) for (let z = g[2]; z <= g[5]; z += s) if (f(x, y, z) < s * 0.95) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z); } return b[0] > 8 ? null : [b[0] - 0.02, b[1] - 0.02, b[2] - 0.02, b[3] + 0.02, b[4] + 0.02, b[5] + 0.02]; };
export const RAUM = { mensch: [-0.68, -0.02, -0.42, 0.68, 2.12, 0.42], tier: [-0.55, -0.02, -1.5, 0.55, 2.6, 1.6] };
/** teile: [{ f | h, mat, art, c, w, cell, gew, fein, winkel, off, ver }] */
export function figur(teile, { sk, ziel, gew = gewMensch, raum = RAUM.mensch, pre = '' }) {
  const id = index(sk), P = [], T = [], K = [], ne = []; teile = teile.filter(Boolean);
  teile.forEach((q, i) => {
    let g; if (q.h) g = { p: q.h.p, t: q.h.t }; else { const bb = q.bb || grenzen(q.f, q.raum || raum); if (!bb) throw new Error('leeres Teil ' + i + ' ' + q.w); g = netz(q.f, bb, q.cell || 0.012); if (g.t.length / 3 > (q.max || 5000)) g = vereinfachen(g, q.max || 5000); } if (q.ver) { const p = []; for (let k = 0; k < g.p.length; k += 3) p.push(...q.ver(g.p[k], g.p[k + 1], g.p[k + 2])); g = { p, t: g.t }; }
    // doppelte Punkte harter Netze verschweißen
    if (q.h) { const m = new Map(), p = [], r = []; for (let k = 0; k < g.p.length; k += 3) { const s = `${Math.round(g.p[k] * 2e4)},${Math.round(g.p[k + 1] * 2e4)},${Math.round(g.p[k + 2] * 2e4)}`; let o = m.get(s); if (o == null) { o = p.length / 3; m.set(s, o); p.push(g.p[k], g.p[k + 1], g.p[k + 2]); } r.push(o); } g = { p, t: g.t.map((v) => r[v]) }; }
    if (g.p.length % 3 || g.t.some((v) => !(v >= 0 && v < g.p.length / 3))) throw new Error('defektes Netz ' + i + ' ' + q.mat + ' ' + q.w + ' ' + g.p.length + ' ' + g.t.filter((v) => !(v >= 0 && v < g.p.length / 3)).slice(0, 3)); ne[i] = g; });
  const offen = teile.filter((q) => q.f && !q.ohneAO).map((q) => ({ f: q.f, q })), lods = [];
  for (let L = 0; L < ziel.length; L++) {
    P.length = T.length = K.length = 0; const G = []; teile.forEach((q, i) => { if ((q.fein && L >= q.fein) || (q.nur != null && q.nur !== L)) return; const g = ne[i], o = P.length / 3; for (const v of g.p) P.push(v); for (const t of g.t) T.push(t + o); for (let k = 0; k < g.p.length / 3; k++) { K.push(i); G.push((q.gew || 1) ** (L > 1 ? 0.5 : 1)); } });
    const m = lods.length && 0 ? null : vereinfachenG({ p: P, t: T }, ziel[L], G), out = { p: [], n: [], c: [], b: [], i: [] };
    teile.forEach((q, i) => {
      const map = new Map(), p = [], t = []; for (let k = 0; k < m.t.length; k += 3) if (K[m.src[m.t[k]]] === i) for (let j = 0; j < 3; j++) { const v = m.t[k + j]; let o = map.get(v); if (o == null) { o = p.length / 3; map.set(v, o); p.push(m.p[v * 3], m.p[v * 3 + 1], m.p[v * 3 + 2]); } t.push(o); }
      if (!t.length) return; let r; if (q.h || q.hart) r = normalen({ p, t }, q.winkel || 42); else { const n = []; for (let k = 0; k < p.length; k += 3) n.push(...grad(q.f, p[k], p[k + 1], p[k + 2], [0.0014, 0.004, 0.012][L]).slice(0, 3)); r = { p, n, t }; }
      const base = out.p.length / 3, off = q.off || [0, 0, 0]; for (let k = 0; k < r.p.length; k += 3) {
        const x = r.p[k], y = r.p[k + 1], z = r.p[k + 2], nx = r.n[k], ny = r.n[k + 1], nz = r.n[k + 2]; let c = typeof q.c === 'function' ? q.c(x, y, z, nx, ny, nz) : hex(q.c), ao = 1;
        if (!q.ohneAO && !q.dingAO) { let s = 0; for (const [e, w] of [[0.012, 0.3], [0.035, 0.35], [0.09, 0.35]]) { let d = 9; for (const o of offen) { const v = o.f(x + nx * e, y + ny * e, z + nz * e); if (v < d) d = v; } s += w * cl(1 - d / e); } ao = 1 - 0.85 * cl(s * 1.15); }
        const W = q.gw ? q.gw(x, y, z) : typeof q.w === 'string' && id[pre + q.w] != null ? [[q.w, 1]] : gew(q.w || 'auto', x, y, z); W.sort((a, b) => b[1] - a[1]); W.length = Math.min(3, W.length); const s = W.reduce((a, b) => a + b[1], 0); let rest = 255; const B = [], V = []; W.forEach(([n, w], j) => { const v = j === W.length - 1 ? rest : Math.round((w / s) * 255); rest -= v; const o = id[pre + n]; if (o == null) throw new Error('Knochen fehlt: ' + pre + n); B.push(o); V.push(v); }); while (B.length < 3) { B.push(0); V.push(0); }
        out.p.push(x + off[0], y + off[1], z + off[2]); out.n.push(nx, ny, nz, ao); out.c.push(...c.map((v) => Math.round(cl(v) * 255)), MAT[q.mat] ?? 0); out.b.push(...B, q.art || 0, ...V, 0);
      } for (const v of r.t) out.i.push(v + base);
    }); lods.push(out);
  } return lods;
}
const vereinfachenG = (g, ziel, G) => { // Wichtigkeit je Teil über Skalierung der Fehlerquadrike
  return vereinfachen(g, ziel, Infinity, G);
};
/** Dateiformat: Länge des Kopfes, JSON-Kopf, danach Punkte (24 Byte) und Indizes (Uint16) */
export function packen(kopf, varianten) {
  const VB = [], IB = []; let v0 = 0, i0 = 0; kopf.varianten = varianten.map(({ lods, ...r }) => ({ ...r, lods: lods.map((l) => { const n = l.p.length / 3, b = Buffer.alloc(n * 24); for (let i = 0; i < n; i++) { const o = i * 24; for (let k = 0; k < 3; k++) { b.writeInt16LE(Math.round(cl(l.p[i * 3 + k], -4, 4) * 8000), o + k * 2); b.writeInt8(Math.round(l.n[i * 4 + k] * 127), o + 8 + k); b.writeUInt8(l.c[i * 4 + k], o + 12 + k); } b.writeInt8(Math.round(l.n[i * 4 + 3] * 127), o + 11); b.writeUInt8(l.c[i * 4 + 3], o + 15); for (let k = 0; k < 8; k++) b.writeUInt8(l.b[i * 8 + k], o + 16 + k); } if (n > 65535) throw new Error('zu viele Punkte'); const ib = Buffer.from(Uint16Array.from(l.i).buffer); const e = { v: v0, nv: n, i: i0, ni: l.i.length }; VB.push(b); IB.push(ib); v0 += n; i0 += l.i.length; return e; }) })); kopf.nv = v0; kopf.ni = i0;
  let j = Buffer.from(JSON.stringify(kopf)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const l = Buffer.alloc(4); l.writeUInt32LE(j.length); return Buffer.concat([l, j, ...VB, ...IB]);
}
export { Hart, cl, sm, mix };
