// Kleine Bildhauerei: Formen als Abstandsfelder mit Höhe und Material, gemeinsam beleuchtet.
// Koordinaten sind frei wählbar, y zeigt nach unten, das Licht kommt von links oben.
import fs from 'node:fs'; import zlib from 'node:zlib';
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }, md = (a, n) => (n ? ((a % n) + n) % n : a);
/** Wertrauschen, mit nx/ny kachelbar */
export const vn = (x, y, s = 0, nx = 0, ny = 0) => { const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), h = (i, j) => hash(md(X + i, nx), md(Y + j, ny), s); return mix(mix(h(0, 0), h(1, 0), p), mix(h(0, 1), h(1, 1), p), q); };
export const fb = (x, y, s = 0, o = 4, nx = 0, ny = 0, g = 0.5) => { let r = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { r += a * vn(x, y, s + i * 13, nx, ny); t += a; a *= g; x *= 2; y *= 2; nx *= 2; ny *= 2; } return r / t; };
export const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255], m3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---------- Formen (negativ = innen) ----------
export const kreis = (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r;
export const oval = (cx, cy, a, b) => (x, y) => { const p = (x - cx) / a, q = (y - cy) / b, k = Math.hypot(p, q), g = Math.hypot(p / a, q / b); return k < 1e-6 ? -Math.min(a, b) : (k * (k - 1)) / g; };
export const kiste = (cx, cy, w, h, r = 0) => (x, y) => { const a = Math.abs(x - cx) - w / 2 + r, b = Math.abs(y - cy) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(0, Math.max(a, b)) - r; };
export const ring = (cx, cy, r, w) => (x, y) => Math.abs(Math.hypot(x - cx, y - cy) - r) - w / 2;
/** SVG-Pfad (M L H V C Q A? Z, auch klein geschrieben) in Linienzüge */
export function pfad(d, n = 10) {
  const T = d.match(/[a-zA-Z]|-?\d*\.?\d+/g), out = []; let i = 0, c = '', x = 0, y = 0, P = null, sx = 0, sy = 0; const num = () => +T[i++];
  while (i < T.length) {
    if (/[a-zA-Z]/.test(T[i])) c = T[i++]; const r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (c.toUpperCase()) {
      case 'M': x = ox + num(); y = oy + num(); sx = x; sy = y; P = [[x, y]]; P.zu = false; out.push(P); c = r ? 'l' : 'L'; break;
      case 'L': x = ox + num(); y = oy + num(); P.push([x, y]); break; case 'H': x = ox + num(); P.push([x, y]); break; case 'V': y = oy + num(); P.push([x, y]); break;
      case 'C': { const a = [x, y], b = [ox + num(), oy + num()], e = [ox + num(), oy + num()], f = [ox + num(), oy + num()]; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; P.push([0, 1].map((q) => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * e[q] + t * t * t * f[q])); } [x, y] = f; break; }
      case 'Q': { const a = [x, y], b = [ox + num(), oy + num()], f = [ox + num(), oy + num()]; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t; P.push([0, 1].map((q) => u * u * a[q] + 2 * u * t * b[q] + t * t * f[q])); } [x, y] = f; break; }
      case 'Z': P.zu = true; x = sx; y = sy; break; default: throw new Error('Pfad: ' + c);
    }
  } return out;
}
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? cl(((x - a[0]) * dx + (y - a[1]) * dy) / l) : 0; return [Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t), t]; };
/** Gefüllter Pfad */
export function form(d, n) { const S = typeof d === 'string' ? pfad(d, n) : [d], E = []; for (const P of S) for (let i = 0, j = P.length - 1; i < P.length; j = i++) E.push([P[j], P[i]]); return (x, y) => { let m = 1e9, inn = false; for (const [a, b] of E) { const q = seg(x, y, a, b)[0]; if (q < m) m = q; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inn = !inn; } return inn ? -m : m; }; }
/** Strich mit Breite w0 am Anfang, w1 in der Mitte, w2 am Ende */
export function zug(d, w0, w1 = w0, w2 = w1, n) { const S = pfad(d, n).map((P) => { const Q = P.zu ? [...P, P[0]] : P, L = [0]; for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); return { Q, L, T: L.at(-1) || 1 }; }), w = (t) => (t < 0.5 ? mix(w0, w1, t * 2) : mix(w1, w2, t * 2 - 1)) / 2; return (x, y) => { let m = 1e9; for (const { Q, L, T } of S) for (let i = 1; i < Q.length; i++) { const [q, t] = seg(x, y, Q[i - 1], Q[i]), e = q - w((L[i - 1] + (L[i] - L[i - 1]) * t) / T); if (e < m) m = e; } return m; }; }
export const un = (...f) => (x, y) => { let m = 1e9; for (const g of f) { const q = g(x, y); if (q < m) m = q; } return m; }, ab = (f, g) => (x, y) => Math.max(f(x, y), -g(x, y)), schnitt = (...f) => (x, y) => { let m = -1e9; for (const g of f) { const q = g(x, y); if (q > m) m = q; } return m; };
export const dreh = (f, a, cx = 32, cy = 32) => { const c = Math.cos(a), s = Math.sin(a); return (x, y) => { const p = x - cx, q = y - cy; return f(cx + p * c + q * s, cy - p * s + q * c); }; }, schieb = (f, dx, dy, k = 1) => (x, y) => f((x - dx) / k, (y - dy) / k) * k, spiegel = (f, cx = 32) => (x, y) => f(cx - Math.abs(x - cx), y), klapp = (f, cx = 32) => (x, y) => f(2 * cx - x, y);
export const stern = (cx, cy, n, r0, r1, a0 = 0) => form(Array.from({ length: n * 2 }, (_, i) => { const a = a0 - Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? r1 : r0; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
export const kranz = (f, n, cx = 32, cy = 32, a0 = 0) => { const s = (Math.PI * 2) / n; return (x, y) => { const p = x - cx, q = y - cy, r = Math.hypot(p, q); let a = Math.atan2(p, -q) - a0; a -= Math.round(a / s) * s; return f(cx + Math.sin(a) * r, cy - Math.cos(a) * r); }; };

// ---------- Material: Farbe, Glanz ----------
const M = (c, o = {}) => ({ c: hex(c), metall: 0, glanz: 0.12, rau: 0.35, ...o });
export const MAT = {
  gold: M(0xd59a33, { metall: 1, glanz: 0.9 }), altgold: M(0xa06c22, { metall: 1, glanz: 0.6 }), silber: M(0xb4b9bd, { metall: 1, glanz: 0.95 }), eisen: M(0x5c6067, { metall: 1, glanz: 0.55 }), kupfer: M(0xb5633a, { metall: 1, glanz: 0.7 }),
  holz: M(0x7c4a26, { faser: 1 }), hell: M(0xa8713c, { faser: 1 }), dunkel: M(0x42240f, { faser: 1 }), leder: M(0x6b3a20), tuch: M(0x9c2f22, { stoff: 1 }), blau: M(0x2f5188, { stoff: 1 }), gruen: M(0x4c6e33, { stoff: 1 }),
  laub: M(0x567a30), laub2: M(0x7e9a3c), stein: M(0x8b857a, { korn: 1 }), hellstein: M(0xb8ae9a, { korn: 1 }), ziegel: M(0xa14a2e, { korn: 1 }), papier: M(0xe6d3a4), pergament: M(0xcdb27c), haut: M(0xc9916a), knochen: M(0xe6dbbf), fleisch: M(0xa8412c, { glanz: 0.3 }), glut: M(0xffa63a, { leucht: 0.7 }), feuer: M(0xf0641e, { leucht: 0.6 }), rauch: M(0x5d554d), wasser: M(0x3c7488, { glanz: 0.7 }), wachs: M(0x9b1f18, { glanz: 0.75 }), tinte: M(0x1f1410), weiss: M(0xe9e4d8), nacht: M(0x20304c), glas: M(0x7fb3bd, { glanz: 1 }), email: M(0x6e1a14, { glanz: 0.55 }),
};
/** Lage: d Form, m Material, h Höhe, b Fasenbreite, z Grundhöhe, art: rund | fase | flach, c eigene Farbe oder Funktion, hf Zusatzhöhe */
export const L = (d, m, o = {}) => ({ d, m: typeof m === 'string' ? MAT[m] : m, h: 3, b: 3, z: 0, art: 'rund', ...o });

/** Rechnet Lagen zu einem Bild. feld: [x0, y0, x1, y1], W×H Bildpunkte. Rückgabe RGBA */
export function malen(lagen, feld, W, H, { ss = 3, tusche = 0.55, schatten = 0.5, tuschB = 1, seed = 1, malerisch = 1, hub = 1 } = {}) {
  const w = W * ss, h = H * ss, [x0, y0, x1, y1] = feld, sx = (x1 - x0) / w, sy = (y1 - y0) / h, Z = new Float32Array(w * h).fill(-3), ID = new Int16Array(w * h).fill(-1), D = new Float32Array(w * h);
  lagen.forEach((l, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + 0.5) * sx, y = y0 + (j + 0.5) * sy, d = l.d(x, y); if (d > 0) continue; const t = cl(-d / l.b), p = l.art === 'rund' ? Math.sqrt(1 - (1 - t) ** 2) : l.art === 'fase' ? t : l.art === 'hohl' ? t * t : Math.min(1, t * 4), o = j * w + i; Z[o] = l.z + l.h * p + (l.hf ? l.hf(x, y, -d) : 0); ID[o] = k; D[o] = -d; } });
  // weicher Schatten: Höhe des Umfelds in Lichtrichtung
  const R = [], px = 1 / sx, st = Math.max(1, Math.round(px * 0.55)); const at = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? -3 : Z[j * w + i]);
  const col = new Float32Array(w * h * 4), Lx = -0.52, Ly = -0.62, Lz = 0.59;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = j * w + i, k = ID[o]; let sch = 0; for (let s = 1; s <= 7; s++) { const q = at(i - s * st, Math.round(j - s * st * 1.15)) - (k < 0 ? 0 : Z[o]) - s * 0.62; if (q > sch) sch = q; } sch = cl(sch / 3.2);
    if (k < 0) { col[o * 4 + 3] = sch * schatten; col[o * 4] = 0.05; col[o * 4 + 1] = 0.025; col[o * 4 + 2] = 0.01; continue; }
    const l = lagen[k], m = l.m, x = x0 + (i + 0.5) * sx, y = y0 + (j + 0.5) * sy, g = (a, b) => { const q = b * w + a; return a < 0 || b < 0 || a >= w || b >= h || (ID[q] !== k && Math.abs(Z[q] - Z[o]) > 1.2) ? Z[o] : Z[q]; };
    let nx = ((g(i - 1, j) - g(i + 1, j)) / (2 * sx)) * hub, ny = ((g(i, j - 1) - g(i, j + 1)) / (2 * sy)) * hub; const f = malerisch * (m.metall ? 0.055 : 0.1), n1 = fb(x * 0.55, y * 0.55, seed + k * 7, 3) - 0.5, n2 = fb(x * 0.9 + 9, y * 0.9, seed + 40, 2) - 0.5; nx += (n1 + n2 * 0.6) * f * 2; ny += (n2 - n1 * 0.6) * f * 2; const q = Math.hypot(nx, ny, 1); nx /= q; ny /= q; const nz = 1 / q;
    let c = l.c ? (typeof l.c === 'function' ? l.c(x, y, D[o]) : l.c) : m.c; if (typeof c === 'number') c = hex(c);
    if (m.faser) { const a = l.dir ?? 0, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), r = fb(u * 0.12 + 3, v * 1.5 + fb(u * 0.1, v * 0.2, 5, 2) * 3, seed + 17, 3); c = mul(c, 0.66 + r * 0.72); }
    if (m.stoff) c = mul(c, 0.9 + 0.2 * fb(x * 0.7, y * 0.7, 23, 3)); if (m.korn) c = mul(c, 0.8 + 0.4 * fb(x * 0.45, y * 0.45, 29, 3));
    const dif = Math.max(0, nx * Lx + ny * Ly + nz * Lz), amb = 0.36 + 0.14 * -ny, hx = nx * Lx + ny * Ly + (nz * (Lz + 1)), hv = hx / Math.hypot(Lx, Ly, Lz + 1); let r;
    if (m.metall) { const e = -ny * 0.62 - nx * 0.42, band = sm(-0.45, -0.05, e) * 0.34 + sm(0.02, 0.42, e) * 0.62 + sm(0.42, 0.8, e) * 0.35, warm = [1, 0.9 + 0.1 * band, 0.68 + 0.36 * band]; const s = 0.24 + band * 0.92 + dif * 0.42; r = c.map((v, a) => v * s * warm[a]); const sp = hv ** 38 * m.glanz * 0.85; r = r.map((v, a) => v + sp * [1, 0.93, 0.74][a]); }
    else { const s = amb + dif * 0.92; r = c.map((v, a) => v * s * [1.04, 1, 0.93][a]); const sp = hv ** 26 * m.glanz * 0.7; r = r.map((v) => v + sp); }
    if (m.leucht) r = r.map((v, a) => mix(v, c[a] * 1.15, m.leucht)); r = r.map((v) => v * (1 - sch * 0.62));
    const rand = tusche * sm(1.15 * tuschB, 0.15, D[o]) * (l.tusche ?? 1), pin = 1 + malerisch * (fb(x * 0.9 + y * 0.5, y * 0.35 - x * 0.1, seed + 71, 3) - 0.5) * 0.24; for (let a = 0; a < 3; a++) col[o * 4 + a] = cl(mix(r[a] * pin, [0.09, 0.045, 0.02][a], rand)); col[o * 4 + 3] = 1;
  }
  const out = Buffer.alloc(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let r = 0, g = 0, b = 0, a = 0; for (let q = 0; q < ss; q++) for (let p = 0; p < ss; p++) { const o = ((j * ss + q) * w + i * ss + p) * 4, A = col[o + 3]; r += col[o] * A; g += col[o + 1] * A; b += col[o + 2] * A; a += A; } const o = (j * W + i) * 4; if (a > 0) { out[o] = Math.round((r / a) * 255); out[o + 1] = Math.round((g / a) * 255); out[o + 2] = Math.round((b / a) * 255); out[o + 3] = Math.round((a / ss / ss) * 255); } } return out;
}
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function png(file, w, h, d) { const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) d.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); const ch = (t, b) => { const o = Buffer.alloc(b.length + 12); o.writeUInt32BE(b.length); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, b.length + 8)), b.length + 8); return o; }, i = Buffer.alloc(13); i.writeUInt32BE(w); i.writeUInt32BE(h, 4); i[8] = 8; i[9] = 6; fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', i), ch('IDAT', zlib.deflateSync(raw, { level: 4 })), ch('IEND', Buffer.alloc(0))])); }

/** Abstand zu einer Maske (Uint8, >127 = innen) in Bildpunkten, innen positiv */
export function edt(m, w, h) { const lauf = (inn) => { const f = new Float64Array(w * h), I = 1e12; for (let i = 0; i < w * h; i++) f[i] = (m[i] > 127) === inn ? I : 0; const eins = (g, n) => { const v = new Int32Array(n), z = new Float64Array(n + 1), d = new Float64Array(n); let k = 0; z[0] = -I; z[1] = I; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = I; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + g[v[k]]; } return d; }; for (let x = 0; x < w; x++) { const g = new Float64Array(h); for (let y = 0; y < h; y++) g[y] = f[y * w + x]; const d = eins(g, h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { const d = eins(f.subarray(y * w, (y + 1) * w).slice(), w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; } return f; }; const a = lauf(true), b = lauf(false); return Float32Array.from(a, (v, i) => Math.sqrt(v) - Math.sqrt(b[i])); }
