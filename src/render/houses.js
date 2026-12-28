// Wohnhäuser: Jedes Haus sieht anders aus, und jedes Zeitalter hat seine eigene Bauweise.
// look zählt die Häuser einer Seite (benachbarte Nummern haben verschiedene Grundrisse), seed ist die Kennung des Gebäudes.
import * as THREE from 'three';
import { CIVS } from '../sim/data.js';
import { rng } from '../sim/map.js';
import { PUTZ, BRICK, PLANK, ZIEGEL, HOLZ, QUADER, EISEN, PLAIN } from './geo.js';
import { MAT } from './materialien.js';
import { win, door, koerper, schornstein, laterne, barrel, crate, fence, sack, holzstapel, eimer, bank, leiter, WOOD, DARK, STONE, LIGHT } from './parts.js';

export const SHAPES = 6;
const C = new THREE.Color(), THATCH = [0x7a6440, 0x8a7348, 0x6d5c3e, 0x94804f], SHUT = [0x4b5b3c, 0x6b2f26, 0x35506b, 0x6a5232, 0x3d5f5c, 0x7a6a3a];
const BRICKS = { albion: [0xa3563f, 0x8f4a38, 0xb06a4c], nordmark: [0x9a6a50, 0x86594a, 0xa87c5c], sahran: [0xc9a877, 0xb8935f, 0xd4b98c] }, STUCCO = { albion: [0xe9dcc0, 0xd9c49a, 0xcfd6cf], nordmark: [0xe3cf9a, 0xc9d2d8, 0xdcb9a0], sahran: [0xf0e2c4, 0xe6c79c, 0xe2d3c6] };

/** Baukörper mit Dach. y hebt ihn an, damit Obergeschosse auskragen können. */
function body(g, s, { x = 0, z = 0, w, d, fh, floors = 1, y = 0, roof = 'gable', rh = 1, front = true }) {
  g.at(x, y, z, 0, () => {
    const top = 0.2 + fh * floors; koerper(g, s, { w, d, h: fh * floors, floors, y, front });
    if (y && g.fein) for (const q of [-1, 1]) { const n = Math.max(2, Math.round(w / 0.4)); for (let i = 0; i <= n; i++) g.kasten(0.07, 0.09, 0.2, (i / n - 0.5) * (w - 0.1), 0.15, q * (d / 2 - 0.06), s.trim, HOLZ, 0.012); } // Balkenköpfe unter der Auskragung
    if (roof === 'gable') g.gable(w, rh, d, 0, top, 0, s.roof, s.wall, s.wm, 0.16); if (roof === 'turn') g.at(0, 0, 0, Math.PI / 2, () => g.gable(d, rh, w, 0, top, 0, s.roof, s.wall, s.wm, 0.16));
    if (roof === 'hip') d >= w ? g.hip(w, rh, d, 0, top, 0, s.roof, 0.18) : g.at(0, 0, 0, Math.PI / 2, () => g.hip(d, rh, w, 0, top, 0, s.roof, 0.18));
    if (roof === 'mansard') { frustum(g, w + 0.24, d + 0.24, w - 0.3, d - 0.3, rh * 0.68, top - 0.03, s.roof); g.at(0, rh * 0.68, 0, 0, () => (d >= w ? g.hip(w - 0.3, rh * 0.32, d - 0.3, 0, top, 0, s.roof, 0.05) : g.at(0, 0, 0, Math.PI / 2, () => g.hip(d - 0.3, rh * 0.32, w - 0.3, 0, top, 0, s.roof, 0.05)))); }
  });
}
function frustum(g, w0, d0, w1, d1, h, y, col) {
  const p = (w, d, q) => [[-w / 2, q, -d / 2], [w / 2, q, -d / 2], [w / 2, q, d / 2], [-w / 2, q, d / 2]], B = p(w0, d0, y), T = p(w1, d1, y + h);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.dachflaeche(B[j], B[i], T[i], T[j], col); g.first(B[i], T[i], 0.035, col, g.dachstoff); g.kasten(i % 2 ? 0.06 : w1 + 0.12, 0.06, i % 2 ? d1 + 0.12 : 0.06, i % 2 ? T[i][0] : 0, y + h, i % 2 ? 0 : T[i][2], 0xd8ceb8, QUADER, 0.015); }
}
/** Gaube: Fensterhäuschen im Dach */
const dormer = (g, s, x, y, z) => { g.box(0.42, 0.46, 0.5, x, y, z, s.wall, s.wm); g.at(x, y, z + 0.25, 0, () => win(g, { ...s, blumen: 0 }, 0, 0, 0, 0, 0.2, 0.26)); if (s.timber) for (const k of [-1, 1]) g.kasten(0.05, 0.46, 0.05, x + k * 0.2, y, z + 0.24, s.trim, HOLZ, 0.01); g.gable(0.44, 0.24, 0.5, x, y + 0.23, z, s.roof, s.wall, s.wm, 0.07); };

export function house(g, civ, age, look, seed) {
  const e = Math.min(4, Math.max(0, age | 0)), R = rng(((seed * 7919 + look * 131 + e * 17 + Object.keys(CIVS).indexOf(civ) * 50021 + 5) >>> 0) || 1), j = (a, b) => a + R() * (b - a), of = (l) => l[(R() * l.length) | 0], m = R() < 0.5 ? -1 : 1, smoke = [];
  const hue = (c, k = 1) => C.set(c).offsetHSL((R() - 0.5) * 0.025 * k, (R() - 0.5) * 0.12 * k, (R() - 0.5) * 0.07 * k).getHex(), c = CIVS[civ], shape = (look + Math.floor(look / SHAPES) * 2 + e) % SHAPES; // versetzt, damit auch Reihen hintereinander wechseln
  const s = [
    () => ({ wall: hue(of([0x8c6a45, 0x7a5a3a, 0x9c8a68])), wm: PLANK, roof: hue(of(THATCH)), timber: true, base: 0x7c7468, trim: WOOD }),
    () => ({ wall: hue(c.plaster, 1.4), wm: PUTZ, roof: hue(of([c.roof, 0x6b4a32])), timber: true, base: STONE, trim: of([WOOD, 0x4a3220, 0x6b4c30]) }),
    () => ({ wall: hue(c.plaster, 1.8), wm: PUTZ, roof: hue(c.roof, 1.6), timber: true, base: STONE, trim: of([DARK, 0x4a2c20, 0x33393a]) }),
    () => ({ wall: hue(of(BRICKS[civ] || BRICKS.albion)), wm: ZIEGEL, roof: hue(of([c.roof, 0x4c5158])), timber: false, base: LIGHT, trim: of([0xe6dcc6, 0xcdbfa4]) }),
    () => ({ wall: hue(of(STUCCO[civ] || STUCCO.albion), 1.5), wm: PUTZ, roof: hue(of([0x46505a, 0x55616a, 0x3f5f5a, c.roof])), timber: false, base: 0xcfc6b2, trim: of([0xf4eddc, 0xe2d6bd]) }),
  ][e](); Object.assign(s, { shut: of(SHUT), brace: j(0.2, 0.42), gap: j(0.72, 0.98), ww: [0.2, 0.25, 0.24, 0.26, 0.28][e], wh: [0.24, 0.36, 0.36, 0.44, 0.54][e], dw: j(0.42, 0.52), blumen: e > 0 && R() < 0.55 ? 0.6 : 0, laden: R() < 0.6, tuer: of([0x6b4a30, 0x54402e, 0x3d5a4a, 0x6e3428, 0x3a4c66]) });
  g.rr = rng(seed * 31 + look); g.dach = ['stroh', 'schindel', 'ziegel', 'ziegel', 'schiefer'][e]; g.fach = s.timber ? s.trim : 0; g.rinne = e > 2;
  const chim = (x, z, y) => { const t = j(0.26, 0.36), k = R() * 3 | 0; schornstein(g, x, z, 0.6, y, t, [0x9a6a54, 0x9a9184, 0x8a5c48][k], k === 1 ? BRICK : ZIEGEL); smoke.push([x, y + 0.2, z]); };

  if (e === 0) { // Entdeckerzeit: Hütten aus Holz, Lehm und Stroh
    const h = j(0.85, 1.1), rh = j(0.8, 1.15);
    if (shape === 0) { body(g, s, { w: j(1.6, 1.95), d: j(1.9, 2.3), fh: h, rh }); chim(m * 0.45, -0.6, 0.2 + h + rh + 0.15); }
    if (shape === 1) { const r = j(0.95, 1.15); g.cyl(r + 0.08, r + 0.1, 2.3, 0, -0.95, 0, s.base, BRICK, 20); g.cyl(r, r, h, 0, 0.2 + h / 2, 0, s.wall, s.wm, 24); for (let i = 0; i < 16; i++) { const a = (i + 0.5) * 0.3927; g.rohr([[Math.sin(a) * r, 0.1, Math.cos(a) * r, 0.05], [Math.sin(a) * r, 0.2 + h, Math.cos(a) * r, 0.042]], s.trim, HOLZ, 6); } for (const y of [0.32, 0.2 + h * 0.95]) g.add(new THREE.TorusGeometry(r + 0.03, 0.028, 5, 24), s.trim, HOLZ, 0, y, 0, Math.PI / 2); g.kegel(r + 0.3, rh + 0.4, 0, 0.1 + h, 0, s.roof, 14); g.box(s.dw + 0.16, 0.8, 0.2, 0, 0.58, r - 0.06, s.wall, s.wm); door(g, s, 0, r + 0.05, 0, s.dw, 0.72); for (const a of [-1.2, 1.2, 3.14]) win(g, s, Math.sin(a) * r * 0.98, 0.2 + h * 0.6, Math.cos(a) * r * 0.98, a, 0.2, 0.22); smoke.push([0, h + rh + 0.7, 0]); }
    if (shape === 2) { body(g, s, { w: j(2.2, 2.5), d: j(1.35, 1.6), z: -0.2, fh: h * 0.92, rh: rh * 0.85, roof: 'turn' }); chim(m * 0.8, -0.3, h + rh + 0.3); }
    if (shape === 3) { const w = j(2, 2.3), d = j(1.8, 2.2), t = j(1.9, 2.3); g.kasten(w, 2.1, d, 0, -0.95, 0, s.base, BRICK, 0.04); g.gable(w - 0.2, t, d, 0, 0.12, 0, s.roof, s.wall, s.wm, 0.14); door(g, s, 0, d / 2 + 0.05, 0, 0.44, 0.74); win(g, s, 0, t * 0.6, d / 2 + 0.04, 0, 0.16, 0.18); chim(m * 0.4, -0.45, t + 0.3); }
    if (shape === 4) { body(g, s, { x: -m * 0.3, w: j(1.45, 1.65), d: j(1.9, 2.2), fh: h, rh }); body(g, s, { x: m * 0.85, z: j(-0.35, 0.15), w: 0.85, d: j(1.1, 1.4), fh: h * 0.7, rh: 0.4, roof: 'hip', front: false }); chim(-m * 0.3, -0.7, h + rh + 0.4); }
    if (shape === 5) { body(g, s, { w: j(1.9, 2.2), d: j(1.7, 2), z: -0.15, fh: h, rh, roof: 'hip' }); for (const a of [-1, 1]) g.rohr([[a * 0.75, -0.1, 1.22, 0.065], [a * 0.75, h + 0.02, 1.22, 0.055]], WOOD, HOLZ, 7); g.kasten(1.7, 0.07, 0.07, 0, h + 0.02, 1.22, WOOD, HOLZ, 0.015); g.dachflaeche([-0.9, h - 0.02, 1.4], [0.9, h - 0.02, 1.4], [0.9, h + 0.24, 0.72], [-0.9, h + 0.24, 0.72], s.roof); chim(m * 0.5, -0.5, h + rh + 0.25); }
    if (R() < 0.6) for (let i = 0; i < 4; i++) g.cyl(0.07, 0.07, 0.55, -m * 1.28, 0.08 + (i > 1 ? 0.13 : 0), -0.35 + (i % 2) * 0.16, 0x7d5833, 0, 6, 0, 0, Math.PI / 2);
  } else {
    const fh = [0, j(0.78, 0.9), j(0.82, 0.92), j(0.92, 1.04), j(1, 1.12)][e], rh = [0, j(0.85, 1.15), j(1.2, 1.55), j(0.7, 1), j(0.85, 1.05)][e], stone = { ...s, wall: hue(0x9a907f), wm: BRICK, timber: false, trim: 0xb0a48e, shut: s.shut };
    // Festungszeit: Erdgeschoss aus Bruchstein, das Fachwerk darüber kragt aus
    const main = (o) => { if (e !== 2 || o.floors < 2) return body(g, s, { fh, rh, ...o }); body(g, stone, { ...o, w: o.w - 0.2, d: o.d - 0.2, fh, floors: 1, roof: '' }); body(g, s, { ...o, y: fh, fh, rh, floors: o.floors - 1, front: false, ...(o.rh && { rh: o.rh }) }); }, top = (n, r = rh) => 0.2 + fh * n + r;
    const A = ['', 'turn', 'gable', 'hip', 'mansard'][e], B = ['', 'gable', 'turn', 'turn', 'hip'][e], f1 = e === 1 ? 1 : 2;
    if (shape === 0) { main({ w: j(1.7, 2), d: j(1.9, 2.3), floors: 2, roof: B }); chim(m * 0.5, -0.6, top(2) + 0.12); }
    if (shape === 1) { main({ w: j(2.3, 2.5), d: j(1.5, 1.75), z: -0.2, floors: f1, roof: e === 4 ? 'mansard' : 'turn' }); chim(m * 0.85, -0.3, top(f1) + 0.15); if (e > 2) chim(-m * 0.85, -0.3, top(f1) + 0.15); if (e > 1) dormer(g, s, 0, 0.2 + fh * f1 + rh * 0.38, 0.28); }
    if (shape === 2) { main({ x: -m * 0.42, w: 1.5, d: j(2, 2.3), floors: 2, roof: 'gable' }); body(g, s, { x: m * 0.78, z: j(-0.5, -0.3), w: 1.05, d: j(1.2, 1.4), fh, floors: 1, rh: rh * 0.55, roof: 'turn', front: false }); chim(-m * 0.42, -0.75, top(2) + 0.12); }
    if (shape === 3) { main({ w: j(1.9, 2.1), d: j(1.9, 2.1), floors: 2, roof: A }); if (e > 1) for (const a of e > 2 ? [-0.45, 0.45] : [0]) if (A !== 'gable') dormer(g, s, a, 0.2 + fh * 2 + rh * 0.3, 0.72); chim(m * 0.55, -0.5, top(2) + 0.15); }
    if (shape === 4) { // Eckturm oder Erker
      main({ x: -m * 0.2, z: -0.1, w: j(1.75, 1.95), d: j(1.75, 2), floors: f1, roof: B }); const y = fh * (f1 + 0.55), tx = m * 0.85, tz = 0.68; g.cyl(0.42, 0.46, y + 1.2, tx, y / 2 - 0.4, tz, e === 2 ? stone.wall : s.wall, e === 2 ? BRICK : s.wm, 18); for (const q of [0.2 + fh, y + 0.14]) g.dreh([[0.42, -0.05], [0.47, -0.02], [0.49, 0.03], [0.42, 0.05]], tx, q, tz, s.trim, s.timber ? HOLZ : QUADER, 18); g.kegel(0.55, e === 4 ? 0.62 : 0.98, tx, y + 0.18, tz, s.roof, 12); for (let f = 0; f < f1; f++) win(g, s, tx, 0.2 + (f + 0.58) * fh, tz + 0.42, 0, 0.18, 0.34); chim(-m * 0.6, -0.6, top(f1) + 0.15);
    }
    if (shape === 5) { // Doppelhaus mit zwei Giebeln
      const n = e === 1 ? 1 : 2, w = 1.18; main({ x: -m * 0.6, w, d: j(1.9, 2.2), floors: n, rh: rh * 0.9, roof: 'gable' }); s.wall = hue(s.wall, 2); s.shut = of(SHUT); main({ x: m * 0.6, z: -0.12, w, d: j(1.7, 1.9), floors: 2, rh: rh * 0.8, roof: 'gable' }); chim(m * 0.6, -0.55, top(2, rh * 0.8) + 0.12);
    }
    if (e === 1 && R() < 0.5) { for (const a of [-1, 1]) g.kasten(0.07, 0.95, 0.07, a * 0.42 + (shape === 5 ? -m * 0.6 : shape === 2 ? -m * 0.42 : 0), 0.45, 1.36, WOOD, HOLZ, 0.015); const vx = shape === 5 ? -m * 0.6 : shape === 2 ? -m * 0.42 : 0; g.dachflaeche([vx - 0.55, 0.86, 1.46], [vx + 0.55, 0.86, 1.46], [vx + 0.55, 1.16, 1.0], [vx - 0.55, 1.16, 1.0], s.roof); }
    if (e === 4) { // Kaiserzeit: Säulen, Balkon und Giebelfeld vor dem Eingang
      const x = shape === 2 ? -m * 0.42 : shape === 5 ? -m * 0.6 : shape === 4 ? -m * 0.2 : 0; for (const a of [-0.38, 0.38]) g.dreh([[0.001, 0], [0.09, 0], [0.09, 0.05], [0.07, 0.07], [0.062, 0.1], [0.052, fh - 0.09], [0.075, fh - 0.05], [0.085, fh - 0.04], [0.085, fh], [0.001, fh]], x + a, 0.17, 1.3, s.trim, QUADER, 14); g.kasten(1, 0.1, 0.42, x, 0.24 + fh, 1.18, s.trim, QUADER, 0.02); R() < 0.5 ? g.gable(0.95, 0.28, 0.36, x, 0.28 + fh, 1.18, s.roof, s.trim, PUTZ, 0.05) : (Array.from({ length: 11 }, (_, i) => g.box(0.018, 0.25, 0.018, x - 0.46 + i * 0.092, 0.41 + fh, 1.36, 0x2f2e2c, EISEN)), g.kasten(0.98, 0.03, 0.035, x, 0.55 + fh, 1.36, 0x2f2e2c, EISEN, 0.008)); g.kasten(1, 0.3, 0.42, x, 0.02, 1.2, s.base, QUADER, 0.02);
    }
  }
  // Hof: Werkzeug, Vorräte, Garten; was da steht, entscheidet die Kennzahl des Hauses
  const X = m * 1.3, dinge = [() => barrel(g, X, j(0.9, 1.2)), () => { crate(g, X, j(0.75, 0.95), j(0.24, 0.32), R()); crate(g, X, 1.25, 0.24, R()); }, () => holzstapel(g, X + m * 0.05, 0.75, 0, 4), () => { sack(g, X, 0.85, 0.8); sack(g, X - m * 0.14, 1.1, 0.75); }, () => leiter(g, X, 0.6, 1.1, -m * 1.4), () => bank(g, -m * 0.95, 1.36, 0, 0.6), () => eimer(g, -m * 0.78, 1.34), () => { barrel(g, -X, 1.0, 0.9); eimer(g, -m * 1.05, 1.3); }];
  const erst = (R() * dinge.length) | 0; dinge[erst](); if (R() < 0.75) dinge[(erst + 5 + ((R() * 2) | 0)) % dinge.length](); if (e < 4 && R() < 0.5) fence(g, -m * 1.44, 1.46, -m * 0.55, 1.46);
  if (e === 4) for (const a of [-1, 1]) if (R() < 0.8) { const r = j(0.17, 0.22); g.kasten(0.24, 0.2, 0.24, a * 1.25, 0.08, 1.22, 0xb8ab94, QUADER, 0.02); g.fels(r, a * 1.25, 0.3, 1.22, of([0x3f5c2a, 0x4f6d33]), (seed + a * 3) & 63, 2, j(1, 1.6), MAT.wolle); }
  if (e && R() < 0.5) { g.kasten(0.75, 0.08, 0.2, m * 0.9, 0.02, 1.42, 0x75583a, HOLZ, 0.012); for (let i = 0; i < (g.fein ? 11 : 4); i++) { const x = m * 0.9 - 0.33 + g.rr() * 0.66, z = 1.36 + g.rr() * 0.12, y = 0.1 + g.rr() * 0.06; g.perle(0.05, x, y - 0.02, z, g.ton(0x4f7030, 0.2), MAT.wolle); g.perle(0.028, x, y + 0.045, z, of([0xc2402f, 0xe2b13c, 0xe9e2d2, 0x8a5aa8]), PLAIN); } }
  if (e > 0) laterne(g, -m * 0.95, 0.9, shape === 1 ? 0.6 : 0.85);
  return { smoke, shape };
}
