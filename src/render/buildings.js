// Prozedurale Gebäude: je Volk eigene Farben, je Zeitalter eigene Bauweise.
import * as THREE from 'three';
import { BUILDINGS, CIVS } from '../sim/data.js';
import { Geo, TEAMC, PLAIN, PUTZ, BRICK, PLANK, HOLZ, ZIEGEL, QUADER, EISEN, STOFF, STROH, GLAS } from './geo.js';
import { MAT } from './materialien.js';
import { TEAM, U, lochen } from './shared.js';
import { plast } from './stoff.js';
import { fahnenTuch } from './tuch.js';
import { WOOD, DARK, STONE, LIGHT, door, haus, koerper, win, stufen, schornstein, laterne, stand, rad, karren, brunnen, sack, holzstapel, heu, eimer, bank, leiter, barrel, crate, fence } from './parts.js';
import { house } from './houses.js';
import { rng } from '../sim/map.js';
import { ausBlender, blenderModell, bauart, volksfarben, bewege } from './gebaeude.js';
import { wallPost, wallLink, gateFrame, gateLeaf } from './walls.js';

function style(civ, age) {
  const c = CIVS[civ], b = { ww: 0.26, wh: 0.38, dw: 0.5, blumen: 0, shut: { albion: 0x3f5a48, nordmark: 0x35506b, sahran: 0x3d6f72 }[civ], tuer: 0x5d432c };
  if (age < 1) return { ...b, wall: 0x9a7650, wm: PLANK, roof: 0xb39a64, dach: 'stroh', timber: true, base: 0x8a8174, trim: WOOD, shut: null, ww: 0.22, wh: 0.26 };
  if (age < 3) return { ...b, wall: c.plaster, wm: PUTZ, roof: c.roof, dach: 'ziegel', timber: true, base: STONE, trim: 0x5a412c, blumen: 0.35 };
  return { ...b, wall: civ === 'sahran' ? 0xd0b083 : civ === 'nordmark' ? 0xa5735a : 0xae6248, wm: ZIEGEL, roof: civ === 'nordmark' ? 0x59646e : c.roof, dach: civ === 'nordmark' ? 'schiefer' : 'ziegel', timber: false, laden: true, base: LIGHT, trim: 0xe0d6c0, wh: 0.46 };
}
/** Hofplatte: greift tief in den Hang, oben Pflaster oder gestampfte Erde */
const slab = (g, s, c, mat = BRICK) => g.kasten(s, 2.1, s, 0, -0.99, 0, c, mat, 0.05);
/** Banner in der Farbe der Seite */
const banner = (g, x, y, z, ry = 0, w = 0.3, h = 0.8) => g.at(x, y, z, ry, () => { const n = g.fein ? 6 : 1, P = (i, k) => [k * w * 0.5, -h * (i / n), 0.035 + Math.sin(i * 1.1) * 0.018]; for (let i = 0; i < n; i++) { g.quad(P(i + 1, -1), P(i + 1, 1), P(i, 1), P(i, -1), TEAMC, STOFF); g.quad(P(i + 1, 1), P(i + 1, -1), P(i, -1), P(i, 1), TEAMC, STOFF); } const e = P(n, -1), f = P(n, 1), m = [0, -h - 0.12, 0.04]; g.quad(e, m, f, null, TEAMC, STOFF); g.quad(f, m, e, null, TEAMC, STOFF); g.cyl(0.014, 0.014, w + 0.1, 0, 0.005, 0.03, WOOD, HOLZ, 6, 0, 0, Math.PI / 2); for (const k of [-1, 1]) g.kugel(0.022, k * (w / 2 + 0.05), 0.005, 0.03, 0xc79f48, EISEN); });
const mast = (g, x, z, h) => g.rohr([[x, -0.2, z, 0.05], [x, h, z, 0.03]], WOOD, HOLZ, 8);
const feld = (o, art, x0, x1, dx, z0, z1, dz, ok, k = 1) => { let i = 0; for (let z = z0; z <= z1; z += dz) for (let x = x0; x <= x1; x += dx, i++) if (ok(x, z)) o.feld.push([art, x + Math.sin(i * 7.3) * 0.05, z + Math.cos(i * 5.1) * 0.05, k * (0.85 + 0.3 * Math.abs(Math.sin(i * 3.7)))]); };
const furchen = (g, x0, x1, z0, z1, d, ok) => { for (let z = z0; z <= z1; z += d) { let a = null; for (let x = x0; x <= x1 + 0.21; x += 0.2) { const f = x <= x1 && ok(x, z); if (f && a == null) a = x; if (!f && a != null) { const L = [], n = g.fein ? Math.max(3, Math.round((x - a) / 0.22)) : 2; for (let i = 0; i <= n; i++) L.push([a + ((x - a) * i) / n, 0.035 + Math.sin(i * 2.3 + z * 9) * 0.012, z + Math.sin(i * 1.7 + z * 5) * 0.02, 0.085]); g.rohr(L, 0x77553a, MAT.schlicht, 6); a = null; } } } };

/** Liefert Geometrie sowie Punkte für Rauch, Fahne, Feldfrüchte und Windmühlenflügel. v: Spielart desselben Gebäudes */
function model(type, civ, age, v = 0, fein = true) {
  const g = new Geo(fein), s = style(civ, age), o = { smoke: [], flag: null, fan: null, feld: [] }, m = v % 2 ? -1 : 1, H = 0x8a7a62; g.rr = rng(type.length * 71 + v * 13 + 3); g.dach = s.dach; g.fach = s.timber ? s.trim : 0; g.rinne = age > 2; s.roof = g.ton(s.roof, v * 0.05);
  switch (type) {
    // nur für Porträts; im Spiel zeichnet walls.js
    case 'wall': for (const x of [-1, 0, 1]) g.at(x, 0, 0, 0, () => { wallPost(g, true); for (const r of [1, -1]) if (x * r < 1) g.at(0, 0, 0, (r * Math.PI) / 2, () => wallLink(g, true)); }); break;
    case 'gate': gateFrame(g, 3, true); g.at(-0.7, 0, 0, 0, () => gateLeaf(g, 0.7)); g.at(0.7, 0, 0, Math.PI, () => gateLeaf(g, 0.7)); break;
    case 'towncenter': {
      slab(g, 4.9, s.base); for (const a of [-1, 1]) { g.kasten(0.16, 0.5, 4.9, a * 2.42, -0.03, 0, g.ton(s.base, 0.05), QUADER, 0.03); g.kasten(4.9, 0.5, 0.16, 0, -0.03, a * 2.42, g.ton(s.base, 0.05), QUADER, 0.03); }
      haus(g, s, 0, -0.35, 2.9, 3.3, 2.1, 1.5, { floors: 2, front: false }); haus(g, s, -1.62, 0.45, 1.3, 2.2, 1.35, 0.8, { front: false, chim: false }); haus(g, s, 1.62, 0.45, 1.3, 2.2, 1.35, 0.8, { front: false, chim: false });
      // Uhrturm mit offener Glockenstube über dem Tor
      g.at(0, 0, 1.2, 0, () => { const T = { ...s, shut: null, blumen: 0, dw: 0.6 }; g.at(0, 0, 0, 0, () => { koerper(g, T, { w: 1.05, d: 1.05, h: 3.6, floors: 3, gap: 1.4, tw: 0.6 }); }); g.kasten(1.25, 0.12, 1.25, 0, 3.85, 0, s.trim, s.timber ? HOLZ : QUADER, 0.03);
        for (const a of [-1, 1]) for (const b of [-1, 1]) g.kasten(0.13, 0.62, 0.13, a * 0.46, 4.2, b * 0.46, s.trim, s.timber ? HOLZ : QUADER, 0.02); g.kasten(1.15, 0.09, 1.15, 0, 4.54, 0, s.trim, s.timber ? HOLZ : QUADER, 0.02); g.dreh([[0.001, 0.3], [0.05, 0.29], [0.09, 0.22], [0.11, 0.1], [0.16, 0.0], [0.145, 0.0], [0.08, 0.1], [0.001, 0.2]], 0, 4.1, 0, 0xc09a4e, EISEN, 16); g.kegel(0.95, 1.25, 0, 4.56, 0, s.roof, 4, Math.PI / 4);
        for (const [ry, z] of [[0, 0.54], [Math.PI / 2, 0.54], [-Math.PI / 2, 0.54]]) g.at(Math.sin(ry) * z, 3.42, Math.cos(ry) * z, ry, () => { g.cyl(0.27, 0.27, 0.05, 0, 0, 0, 0xf0e6c8, PUTZ, 24, Math.PI / 2); g.add(new THREE.TorusGeometry(0.27, 0.028, 6, 24), 0xb08d4a, EISEN, 0, 0, 0.015); for (let i = 0; i < 12; i++) g.box(0.014, i % 3 ? 0.03 : 0.055, 0.01, Math.sin(i * 0.5236) * 0.215, Math.cos(i * 0.5236) * 0.215, 0.03, DARK, 0, 0, 0, -i * 0.5236); g.box(0.02, 0.18, 0.012, 0, 0.07, 0.036, 0x1c1814); g.box(0.022, 0.12, 0.012, 0.045, -0.02, 0.036, 0x1c1814, 0, 0, 0, -1.9); }); });
      banner(g, 0, 1.95, 1.76, 0, 0.36, 0.72); laterne(g, -0.42, 1.12, 1.73); laterne(g, 0.42, 1.12, 1.73);
      brunnen(g, m * 1.85, 1.95, s); barrel(g, -m * 2.1, 2.0); barrel(g, -m * 1.85, 2.2); crate(g, -m * 1.45, 2.1, 0.36, 0.3); crate(g, -m * 1.5, 2.12, 0.27, 0.7, 0.36); sack(g, -m * 1.12, 2.22, 0.9); bank(g, m * 0.95, 2.1, 0.1, 0.7); karren(g, m * 2.05, -1.9, 0.6, 2); holzstapel(g, -2.1, -1.5, Math.PI / 2, 6); o.smoke.push([0.7, 4.4, -1.15]); o.flag = [0, 5.9, 1.2, 1]; break;
    }
    case 'market':
      slab(g, 3.8, 0xa3967e); haus(g, s, -m * 0.6, -0.95, 2.3, 1.6, 1.3, 0.85, {}); stand(g, -m * 1.12, 1.15, 0, 0xb5392c, 0); stand(g, m * 0.5, 1.25, 0, 0xd8a83e, 1); stand(g, m * 1.38, -0.15, m * -Math.PI / 2, 0x3f6a4a, 2);
      barrel(g, m * 1.62, 1.55); crate(g, m * 1.6, 0.98, 0.32, 0.2); sack(g, m * 1.32, 1.62); sack(g, -0.3 * m, 1.6, 0.85); karren(g, m * 1.35, -1.35, 0.8, 1); g.kasten(0.6, 0.34, 0.05, -m * 0.6, 1.2, -0.08, 0x8a6236, HOLZ, 0.015); g.perle(0.07, -m * 0.6, 1.2, -0.05, 0xd9b04c, EISEN); o.smoke.push([-m * 0.6 + 0.55, 2.95, -1.33]); break;
    case 'barracks':
      slab(g, 3.9, s.base); haus(g, s, -m * 0.75, 0, 1.9, 3.5, 1.9, 1.05, { floors: 2 }); haus(g, s, m * 0.95, -1, 1.6, 1.5, 1.4, 0.7, { front: false, chim: false, hip: true });
      for (let i = 0; i < 3; i++) g.at(m * (0.65 + i * 0.52), 0, 1.38, 0.15, () => { g.rohr([[0, -0.1, 0, 0.038], [0, 1.0, 0, 0.03]], WOOD, HOLZ, 7); g.rohr([[-0.24, 0.72, 0, 0.026], [0.24, 0.7, 0, 0.026]], WOOD, HOLZ, 6); g.dreh([[0.001, 0], [0.1, 0.02], [0.135, 0.15], [0.145, 0.32], [0.09, 0.4], [0.04, 0.42], [0.1, 0.48], [0.105, 0.57], [0.05, 0.64], [0.001, 0.65]], 0, 0.4, 0, 0xcdb27a, STROH, 11); g.cyl(0.075, 0.075, 0.02, 0, 0.62, 0.135, 0xa23a34, STOFF, 12, Math.PI / 2 - 0.1); for (const y of [0.5, 0.82]) g.dreh([[0.115, -0.012], [0.128, 0], [0.115, 0.012]], 0, y, 0, 0x7a5c38, STROH, 11); });
      g.at(m * 1.7, 0, 0.15, 0, () => { g.kasten(0.06, 0.05, 0.9, 0, 0.72, 0, WOOD, HOLZ, 0.01); for (const k of [-1, 1]) g.kasten(0.06, 0.75, 0.06, 0, 0.36, k * 0.42, WOOD, HOLZ, 0.01); for (let i = 0; i < 6; i++) { const z = -0.34 + i * 0.136; g.kasten(0.03, 0.95, 0.03, m * 0.1, 0.5, z, 0x6d4a2e, HOLZ, 0.008, 0, 0, m * 0.16); g.cyl(0.009, 0.009, 0.6, m * 0.02, 1.05, z, 0x8a8a8c, EISEN, 6, 0, 0, m * 0.16); } });
      banner(g, -m * 0.75, 1.98, 1.78, 0, 0.3, 0.72); for (let i = 0; i < 6; i++) g.dreh([[0.001, 0], [0.11, 0.02], [0.15, 0.05], [0.13, 0.05], [0.001, 0.03]], m * 0.75 + (i % 3) * 0.13 * m, 0.05, -0.08, 0x8f8a80, EISEN, 11, Math.PI / 2 - 0.25); crate(g, m * 1.62, 1.75, 0.3, 0.3); barrel(g, m * 0.45, 0.35); o.flag = [m * 0.95, 2.3, -1, 0.9]; o.smoke.push([-m * 0.75 + 0.456, 3.7, -0.84]); break;
    case 'stable':
      slab(g, 3.8, 0x8b7658, MAT.schlicht); haus(g, { ...s, blumen: 0, gap: 9 }, -m * 0.2, -1, 3.3, 1.6, 1.5, 0.95, { front: true, tor: [0.78, 1.18], chim: false });
      for (const x of [-1.15, 1.15]) g.at(x - m * 0.2, 0.2, -0.17, 0, () => { g.box(0.62, 1.05, 0.03, 0, 0.53, 0.0, 0x14100c); g.kasten(0.62, 0.48, 0.05, 0, 0.26, 0.03, 0x8d6a42, PLANK, 0.012); for (const k of [-1, 1]) g.kasten(0.07, 1.14, 0.07, k * 0.34, 0.56, 0.03, s.trim, HOLZ, 0.012); g.kasten(0.8, 0.08, 0.08, 0, 1.12, 0.03, s.trim, HOLZ, 0.012); });
      fence(g, -1.82, 0.1, -1.82, 1.82); fence(g, -1.82, 1.82, 1.82, 1.82); fence(g, 1.82, 1.82, 1.82, 0.1); heu(g, m * 1.25, 1.2, 1.05); for (const [x, y, z] of [[0.55, 0.17, 1.45], [0.62, 0.17, 1.05], [0.58, 0.45, 1.25]]) { g.kasten(0.42, 0.28, 0.3, m * x, y, z, 0xcdb064, STROH, 0.03, 0, x * 9); for (const k of [-1, 1]) g.box(0.012, 0.29, 0.31, m * x + k * 0.1, y, z, 0x8a6a40, STROH, 0, x * 9); }
      g.at(-m * 1, 0, 1.15, 0, () => { g.kasten(0.95, 0.05, 0.3, 0, 0.13, 0, 0x7b5d3c, PLANK, 0.01); for (const k of [-1, 1]) { g.kasten(0.95, 0.2, 0.04, 0, 0.21, k * 0.14, 0x86643f, PLANK, 0.01); g.kasten(0.04, 0.24, 0.3, k * 0.46, 0.2, 0, 0x7b5d3c, PLANK, 0.01); } g.box(0.88, 0.01, 0.25, 0, 0.26, 0, 0x6f8f98, GLAS); }); eimer(g, -m * 0.4, 1.3); leiter(g, m * 1.45, -0.1, 1.3, 0, 0.2); banner(g, -m * 0.2, 2.3, -0.12, 0, 0.26, 0.5); break;
    case 'tower': {
      g.kasten(1.8, 2.4, 1.8, 0, -0.9, 0, s.base, BRICK, 0.08); const W = age < 1 ? 0x9a8a72 : LIGHT; g.dreh([[0.9, 0.1], [0.84, 0.35], [0.8, 0.5], [0.7, 2.2], [0.68, 3.0], [0.74, 3.12], [0.88, 3.34], [0.95, 3.4]], 0, 0, 0, W, age < 1 ? BRICK : QUADER, 24); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.kasten(0.1, 0.26, 0.24, Math.sin(a) * 0.82, 3.24, Math.cos(a) * 0.82, s.trim, s.timber ? HOLZ : QUADER, 0.02, 0, a); } g.cyl(1.0, 1.0, 0.1, 0, 3.44, 0, s.trim, s.timber ? HOLZ : QUADER, 24);
      for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * 6.283, b = (i / 8) * 6.283; g.at(Math.sin(a) * 0.9, 3.5, Math.cos(a) * 0.9, a, () => g.kasten(0.44, 0.34, 0.12, 0, 0.17, 0, W, BRICK, 0.02)); g.kasten(0.1, 0.78, 0.1, Math.sin(b) * 0.92, 3.86, Math.cos(b) * 0.92, s.trim, HOLZ, 0.015, 0, b); } g.cyl(0.62, 0.62, 0.7, 0, 3.84, 0, 0x1c1511, PLAIN, 12); g.kegel(1.2, 1.1, 0, 4.2, 0, s.roof, 10);
      for (const [a, y] of [[0.0, 2.1], [2.1, 1.5], [4.2, 1.5], [3.1, 2.4], [1.2, 2.5], [5.1, 2.5]]) g.at(Math.sin(a) * 0.72, y, Math.cos(a) * 0.72, a, () => { g.kasten(0.2, 0.44, 0.08, 0, 0, 0, s.trim, QUADER, 0.02); g.box(0.07, 0.32, 0.05, 0, 0, 0.03, 0x0e0b09); }); g.box(0.62, 0.84, 0.3, 0, 0.5, 0.72, W, QUADER); door(g, s, 0, 0.88, 0, 0.36, 0.62); laterne(g, 0.36, 1.0, 0.78); banner(g, 0, 3.4, 0.98, 0, 0.36, 0.8); crate(g, m * 0.72, 0.72, 0.24, 0.4); o.flag = [0, 5.3, 0, 0.7]; break;
    }
    case 'mill': {
      const F = (x, z) => x * m > 0.5 || z > 0.65, cx = -m * 0.7, cz = -0.7; slab(g, 3.9, 0x75553a, MAT.schlicht); furchen(g, -1.8, 1.8, -1.75, 1.8, 0.35, F); feld(o, 'korn', -1.75, 1.75, 0.27, -1.75, 1.8, 0.35, F, 0.6);
      g.at(cx, 0, cz, 0, () => { g.dreh([[1.08, -0.5], [1.08, 0.42], [1.02, 0.48], [0.96, 0.5]], 0, 0, 0, s.base, BRICK, 22); g.dreh([[0.95, 0.45], [0.8, 1.3], [0.66, 2.35], [0.63, 2.62]], 0, 0, 0, s.wall, s.wm, 26); g.dreh([[0.63, 2.55], [0.7, 2.6], [0.72, 2.68], [0.66, 2.72]], 0, 0, 0, s.trim, HOLZ, 22); g.kegel(0.86, 0.9, 0, 2.66, 0, s.roof, 12);
        // Galerie mit Geländer
        g.cyl(1.2, 1.2, 0.055, 0, 1.22, 0, 0x8a6a46, PLANK, 20); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, S = Math.sin(a), K = Math.cos(a); g.kasten(0.045, 0.34, 0.045, S * 1.14, 1.4, K * 1.14, WOOD, HOLZ, 0.008, 0, a); if (i % 2) g.rohr([[S * 0.95, 0.82, K * 0.95, 0.03], [S * 1.14, 1.2, K * 1.14, 0.03]], WOOD, HOLZ, 5); } g.add(new THREE.TorusGeometry(1.14, 0.022, 5, 24), 0x86643f, HOLZ, 0, 1.56, 0, Math.PI / 2);
        g.box(0.6, 0.86, 0.3, 0, 0.62, 0.88, s.wall, s.wm); door(g, s, 0, 1.05, 0, 0.42, 0.68); for (const [a, y, r] of [[2.0, 0.85, 0.89], [4.3, 0.85, 0.89], [1.1, 1.9, 0.74], [5.2, 1.9, 0.74], [3.1, 1.9, 0.74]]) win(g, { ...s, blumen: 0 }, Math.sin(a) * r, y, Math.cos(a) * r, a, 0.2, 0.28); g.kasten(0.3, 0.3, 0.34, 0, 2.86, 0.6, s.trim, HOLZ, 0.03); g.cyl(0.055, 0.06, 0.7, 0, 2.86, 0.8, DARK, HOLZ, 10, Math.PI / 2); g.rohr([[0, 2.95, -0.7, 0.04], [0, 1.6, -1.35, 0.035], [0, 0.1, -1.75 + 0.7, 0.03]], WOOD, HOLZ, 6); });
      sack(g, cx + m * 0.72, 0.42, 0.95); sack(g, cx + m * 0.92, 0.3, 0.85); sack(g, cx - m * 0.62, 0.45, 0.9); karren(g, cx + m * 1.02, -1.35, 0.2, 2); fence(g, -1.88, 1.9, 1.88, 1.9); fence(g, m * 1.9, -1.88, m * 1.9, 1.88); o.fan = [cx, 2.86, cz + 1.12]; break;
    }
    case 'post':
      slab(g, 2.9, 0xa3967e); haus(g, s, -m * 0.42, -0.45, 1.6, 1.5, 1.15, 0.75, {}); mast(g, m * 1.15, 1.1, 2.6); g.kasten(0.8, 0.06, 0.06, m * 0.83, 2.35, 1.1, WOOD, HOLZ, 0.012); for (const k of [-0.2, 0.2]) g.cyl(0.006, 0.006, 0.1, m * 0.78 + k, 2.28, 1.1, EISEN, EISEN, 4); g.kasten(0.54, 0.42, 0.045, m * 0.78, 2.03, 1.1, 0x9b7443, HOLZ, 0.015); g.cyl(0.13, 0.13, 0.07, m * 0.78, 2.03, 1.1, 0xd9b04c, EISEN, 16, Math.PI / 2);
      crate(g, m * 1.0, -0.65, 0.4, 0.1); crate(g, m * 1.08, -0.15, 0.36, 0.5); crate(g, m * 1.02, -0.45, 0.3, 0.9, 0.4); barrel(g, -m * 1.2, 0.95); barrel(g, -m * 0.95, 1.18); barrel(g, -m * 0.55, 1.22, 0.9, true); for (let i = 0; i < 4; i++) sack(g, m * (0.18 + (i % 3) * 0.24), 1.1 + (i > 2 ? 0.2 : 0), 0.9); for (let i = 0; i < 3; i++) g.cyl(0.07, 0.07, 0.5, m * 0.55 + i * 0.13, 0.09, -1.2, [0x3f5f88, 0xa23a34, 0xd9c48e][i], STOFF, 10, Math.PI / 2); karren(g, m * 0.72, 0.35, 0.3, 0); o.flag = [m * 1.15, 1.9, 1.1, 0.6]; o.smoke.push([-m * 0.42 + 0.38, 2.7, -0.8]); break;
    case 'foundry':
      slab(g, 3.9, s.base); haus(g, { ...s, blumen: 0 }, -m * 0.4, -0.45, 2.8, 2.4, 1.6, 0.9, { hip: true, chim: false, tor: [0.95, 1.15] }); g.dreh([[0.5, -0.1], [0.5, 0.5], [0.42, 0.6], [0.31, 3.0], [0.36, 3.06], [0.38, 3.2], [0.33, 3.26], [0.25, 3.26], [0.25, 3.0]], m * 1.42, 0, -1.1, 0xa0664c, ZIEGEL, 18); for (const y of [1.1, 1.9, 2.6]) g.dreh([[0.42 - y * 0.045 + 0.028, -0.02], [0.42 - y * 0.045 + 0.036, 0], [0.42 - y * 0.045 + 0.028, 0.02]], m * 1.42, y, -1.1, 0x4a4744, EISEN, 18);
      g.box(0.8, 0.5, 0.02, -m * 0.4, 0.45, 0.5, 0xff9a40, GLAS); for (let i = 0; i < 3; i++) g.at(m * (0.62 + i * 0.36), 0.16, 1.4, 0, () => { g.dreh([[0.001, -0.6], [0.05, -0.58], [0.045, -0.53], [0.13, -0.5], [0.14, -0.35], [0.12, -0.3], [0.12, -0.05], [0.13, -0.02], [0.1, 0.02], [0.095, 0.4], [0.12, 0.44], [0.115, 0.5], [0.06, 0.5], [0.055, 0.2], [0.001, 0.2]], 0, 0, 0, i === 1 ? 0xb58f4a : 0x54524f, EISEN, 16, Math.PI / 2); for (const z of [-0.35, 0.3]) g.kasten(0.3, 0.07, 0.07, 0, -0.13, z, WOOD, HOLZ, 0.012); });
      for (const [x, y, z] of [[0, 0, 0], [1, 0, 0], [2, 0, 0], [0.5, 0, 0.87], [1.5, 0, 0.87], [1, 0, 1.73], [0.5, 1, 0.3], [1.5, 1, 0.3], [1, 1, 1.15], [1, 2, 0.6]]) g.kugel(0.105, -m * 1.72 + m * x * 0.21, 0.15 + y * 0.17, 1.25 + z * 0.21, 0x4a4846, EISEN); g.at(m * 1.25, 0, 0.35, 0.3, () => { g.dreh([[0.17, 0], [0.16, 0.36], [0.001, 0.36]], 0, 0, 0, 0x75583a, MAT.borke_eiche, 10); g.kasten(0.13, 0.1, 0.24, 0, 0.42, 0, 0x55534f, EISEN, 0.02); g.kasten(0.16, 0.07, 0.38, 0, 0.5, 0, 0x5d5b57, EISEN, 0.02); }); holzstapel(g, -m * 1.72, -1.2, Math.PI / 2, 6); eimer(g, m * 1.0, 0.15); karren(g, -m * 0.95, 1.45, 1.3, 0); o.smoke.push([m * 1.42, 3.45, -1.1], [m * 1.42, 3.45, -1.1]); break;
    case 'plantation': {
      const F = (x, z) => x * m > 0.35 || z > 0.35; slab(g, 3.9, 0x6d4a30, MAT.schlicht); haus(g, s, -m * 0.85, -0.85, 1.9, 1.7, 1.2, 0.8, {}); furchen(g, -1.75, 1.75, -1.7, 1.75, 0.46, F); feld(o, 'baumwolle', -1.6, 1.7, 0.42, -1.7, 1.75, 0.46, F, 0.75); fence(g, -1.9, 1.9, 1.9, 1.9); fence(g, m * 1.9, -1.9, m * 1.9, 1.9); sack(g, -m * 0.25, 0.22, 0.9); sack(g, -m * 0.05, 0.12, 0.8); barrel(g, -m * 1.72, 0.2); karren(g, m * 0.1, -1.0, 0.1, 2); o.smoke.push([-m * 0.85 + 0.456, 2.75, -1.26]); break;
    }
  }
  return { geo: g.build(), ...o };
}
const cache = new Map();
/** Wohnhäuser sind Einzelstücke (own: Geometrie gehört dem Gebäude), alles andere teilt sich ein Modell. */
export function buildingModel(type, civ, age, b, fein = true) {
  if (ausBlender(type)) return blenderModell(type, age, b, fein);
  age = bauart(type, age, b); if (type === 'house') { const g = new Geo(fein), { smoke } = house(g, civ, age, b?.look ?? b?.id ?? 1, b?.id ?? 1); return { geo: g.build(), smoke, flag: null, fan: null, own: true }; }
  const v = b?.id > 0 ? b.id % 3 : 0, k = `${type}|${civ}|${age < 1 ? 0 : age < 3 ? 1 : 2}|${v}|${fein}`;
  if (!cache.has(k)) cache.set(k, model(type, civ, age, v, fein));
  return cache.get(k);
}
export const buildingMat = (own) => plast({ build: true, own });
let nurTiefe;
/** Erst nur die Tiefe zeichnen: verdeckte Dächer und Wände werden danach nicht mehr beleuchtet. Gilt für fertige, unbeschädigte Häuser, bei denen kein Teil fehlt. */
const vorMat = () => { if (!nurTiefe) { nurTiefe = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }); nurTiefe.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); lochen(s, false, true); }; nurTiefe.customProgramCacheKey = () => 'hausTiefe'; } return nurTiefe; };

let fanGeo, scaffolds = {}, flagGeo, plain;
const simple = () => (plain ||= plast({ fuss: 0, side: THREE.DoubleSide }));
function fan() {
  if (fanGeo) return fanGeo; const g = new Geo();
  // Flügelkreuz: Rute, Heckscheite, halb bespanntes Segel mit Bauch
  g.cyl(0.11, 0.11, 0.2, 0, 0, -0.02, DARK, HOLZ, 12, Math.PI / 2); g.kugel(0.06, 0, 0, 0.1, 0x55534f, EISEN);
  for (let i = 0; i < 4; i++) { const m4 = new THREE.Matrix4().makeRotationZ((i * Math.PI) / 2), alt = g.stack.clone(); g.stack.multiply(m4); g.kasten(0.065, 1.78, 0.055, 0, 0.89, 0, 0x5b412b, HOLZ, 0.012); for (let k = 0; k < 9; k++) g.box(0.4, 0.02, 0.018, 0.16, 0.44 + k * 0.16, 0.015, 0x7d5d3c, HOLZ, 0, 0.12); for (const x of [0.17, 0.35]) g.box(0.016, 1.34, 0.016, x, 1.08, 0.005, 0x7d5d3c, HOLZ);
    const P = (a, b) => [0.03 + a * 0.32, 0.46 + b * 1.24, 0.03 + Math.sin(a * Math.PI) * Math.sin(b * Math.PI) * 0.045]; for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { const A = P(a / 3, b / 6), B = P((a + 1) / 3, b / 6), D = P((a + 1) / 3, (b + 1) / 6), E = P(a / 3, (b + 1) / 6); g.quad(A, B, D, E, 0xe6dcc2, STOFF); g.quad(A, E, D, B, 0xd8cdb2, STOFF); } g.stack.copy(alt); }
  return (fanGeo = g.build());
}
function scaffold(s, h) {
  const k = s + '|' + h; if (scaffolds[k]) return scaffolds[k];
  const g = new Geo(), e = s / 2 + 0.05, n = s, L = Math.ceil(h * 0.7);
  for (let i = 0; i <= n; i++) { const p = -e + (i * 2 * e) / n; for (const q of [-e, e]) { g.rohr([[p, -0.6, q, 0.05], [p + 0.02, h / 2, q, 0.045], [p, h + 0.25, q, 0.036]], g.ton(0x9a7a50, 0.1), MAT.holz, 7); if (i && i < n) g.rohr([[q, -0.6, p, 0.05], [q, h / 2, p + 0.02, 0.045], [q, h + 0.25, p, 0.036]], g.ton(0x9a7a50, 0.1), MAT.holz, 7); } }
  for (let l = 1; l <= L; l++) { const y = (l * h) / L - 0.2; for (const q of [-e, e]) { for (let k = 0; k < 2; k++) { g.kasten(2 * e + 0.2, 0.035, 0.13, 0, y, q - 0.075 + k * 0.15, g.ton(0xb08a55, 0.1), HOLZ, 0.008); g.kasten(0.13, 0.035, 2 * e + 0.2, q - 0.075 + k * 0.15, y + 0.036, 0, g.ton(0xb08a55, 0.1), HOLZ, 0.008); } g.cyl(0.028, 0.028, 2 * e * 1.05, 0, y - h / L / 2, q, 0x8a653a, HOLZ, 6, 0, 0, l % 2 ? 1.2 : -1.2); for (let k = 0; k < 4; k++) g.rohr([[q, y - h / L + 0.1, -e + 0.14, 0.018], [q, y + 0.2, -e + 0.14, 0.018]], 0x93714a, HOLZ, 5); } }
  return (scaffolds[k] = g.build());
}

export class BuildingView {
  constructor(view, b) {
    this.b = b; this.view = view; this.age = (view.sim.players[b.owner] || view.sim.players[0]).age; this.g = new THREE.Group();
    this.g.position.set(b.x, b.y, b.z); this.g.rotation.y = ((b.rot || 0) * Math.PI) / 2;
    this.u = { uBuild: { value: b.done ? 99 : 0 }, uBurn: { value: 0 }, uTeam: { value: TEAM[b.owner] || TEAM[8] }, uPhase: { value: 2 }, uSchad: { value: 0 }, uGr: { value: volksfarben((view.sim.players[b.owner] || view.sim.players[0]).civ) } }; this.mat = buildingMat(this.u);
    this.setModel(); this.t = Math.random() * 9;
    if (!b.done) { this.sc = new THREE.Mesh(scaffold(b.size, b.def.h * 0.75), simple()); this.sc.castShadow = true; this.g.add(this.sc); }
    view.scene.add(this.g); view.world.paint(b.x, b.z, b.size * 0.95, 0, 210);
  }
  setModel() {
    if (this.m?.own) { this.m.geo.dispose(); this.fernGeo?.geo.dispose(); }
    const b = this.b, m = (this.m = buildingModel(b.type, (this.view.sim.players[b.owner] || this.view.sim.players[0]).civ, this.age, b));
    for (const q of this.teile || []) this.g.remove(q.m); this.teile = []; if (m.warte) m.warte.then(() => { if (!this.weg) this.setModel(); }, () => setTimeout(() => { if (!this.weg) this.setModel(); }, 5000)); // Leitung weg: später noch einmal
    this.st = b.st;
    for (const q of m.teile || []) { const t = new THREE.Mesh(q.geo, this.mat); t.position.set(...q.ort); t.castShadow = true; this.g.add(t); this.teile.push({ m: t, q }); }
    if (this.mesh) this.g.remove(this.mesh, this.vor, this.fan || new THREE.Group(), this.pole || new THREE.Group(), this.flag || new THREE.Group());
    this.nah = true; this.fernGeo = null; this.mesh = new THREE.Mesh(m.geo, this.mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.g.add(this.mesh); this.vor = new THREE.Mesh(m.geo, vorMat()); this.vor.renderOrder = -1; this.vor.visible = false; this.g.add(this.vor); this.fan = this.flag = null;
    if (m.fan) { this.fan = new THREE.Mesh(fan(), simple()); this.fan.position.set(...m.fan); this.fan.castShadow = true; this.g.add(this.fan); }
    const f = m.flag || [b.size / 2 - 0.15, 1.7, b.size / 2 - 0.15, 0.55], y0 = m.flag ? 0 : -1.7;
    const pg = new Geo(); pg.cyl(0.025, 0.03, 1.2 * f[3] - y0, 0, (1.2 * f[3] + y0) / 2, 0, 0x6a4f35, HOLZ, 8); pg.kugel(0.05, 0, 1.2 * f[3], 0, 0xd9b04c, EISEN);
    this.pole = new THREE.Mesh(pg.build(), simple()); this.pole.position.set(f[0], f[1], f[2]); this.g.add(this.pole);
    flagGeo ||= new THREE.PlaneGeometry(1, 0.6, 8, 2).translate(0.5, 0, 0);
    this.flag = new THREE.Mesh(flagGeo.clone(), fahnenTuch(b.owner)); if (!this.flag.geometry.attributes.aMat) { const n = this.flag.geometry.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c[i * 3] = c[i * 3 + 2] = 1; this.flag.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.flag.geometry.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(n).fill(STOFF), 1)); }
    this.flag.position.set(f[0], f[1] + 1.2 * f[3] - 0.34 * f[3], f[2]); this.flag.scale.setScalar(f[3]); this.flag.castShadow = true; this.g.add(this.flag); this.saat();
  }
  /** Feldfrüchte stehen als Pflanzen im Wald-Zeichner und wachsen mit dem Bau */
  saat() { const w = this.view.world.wald, b = this.b; for (const k of this.pfl || []) w.del(k); this.pfl = []; const L = this.m.feld || [], c = Math.cos(this.g.rotation.y), s = Math.sin(this.g.rotation.y); L.forEach(([klein, x, z, k], i) => { const d = { klein, x: b.x + x * c + z * s, y: b.y + 0.05, z: b.z - x * s + z * c, ry: i * 2.4, s: k, sy: k, k0: k, c: [1, 1, 1], ph: (i * 0.37) % 1, haus: this.g }; this.pfl.push(`f${b.id}_${i}`); w.add(`f${b.id}_${i}`, d); }); this.reif = null; }
  /** Nah alle Einzelheiten, fern dieselben Umrisse mit einem Bruchteil der Dreiecke */
  stufe() { const v = this.view, b = this.b, d = v.cam.position.distanceTo(this.g.position), nah = d < [17, 27, 44, 70][v.q] * (this.nah ? 1.08 : 1); if (nah === this.nah) return; if (!nah) this.fernGeo ||= buildingModel(b.type, (v.sim.players[b.owner] || v.sim.players[0]).civ, this.age, b, false); this.nah = nah; this.mesh.geometry = this.vor.geometry = nah ? this.m.geo : this.fernGeo.geo; }
  update(dt, fx, visible) {
    const b = this.b, age = b.id < 0 ? this.age : this.view.sim.players[b.owner].age; this.t += dt;
    if (visible && age !== this.age && (this.wait = (this.wait ?? 1.2 + Math.random() * 4.5) - dt) <= 0) { this.wait = undefined; this.age = age; this.setModel(); for (let i = 0; i < 14; i++) fx.dust(b.x + (Math.random() - 0.5) * b.size, b.y + Math.random() * 2, b.z + (Math.random() - 0.5) * b.size, 1); }
    if (b.st !== this.st && visible) { this.setModel(); for (let i = 0; i < 14; i++) fx.dust(b.x + (Math.random() - 0.5) * b.size, b.y + Math.random() * 2, b.z + (Math.random() - 0.5) * b.size, 1); }
    if (visible) { this.u.uBuild.value = b.done || this.m.blender ? 99 : b.prog * b.def.h - 0.3; this.u.uPhase.value = b.done ? 2 : b.prog * 1.02; }
    const ger = !b.done || !!b.umbau || this.wait != null; if (visible && this.sc && !ger) { this.g.remove(this.sc); this.sc = null; } else if (visible && !this.sc && ger && !b.def.wall) { this.sc = new THREE.Mesh(scaffold(b.size, b.def.h * 0.75), simple()); this.sc.castShadow = true; this.g.add(this.sc); }
    if (this.teile.length) { this.lauf = (this.lauf ?? 0) + ((b.done ? (b.def.jobs || b.def.strom || b.def.wasser ? b.eff || 0 : 1) : 0) - (this.lauf ?? 0)) * Math.min(1, dt * 1.5); this.lt = (this.lt || 0) + dt * this.lauf; for (const { m, q } of this.teile) { m.visible = this.nah || q.weise === 'dreh'; if (m.visible) bewege(m, q, this.lt); } }
    const up = b.done || b.prog > 0.95; if (this.fan) { this.fan.visible = up; this.fan.rotation.z += dt * 0.9; } this.flag.visible = this.pole.visible = b.done;
    if (!this.g.visible) return; this.stufe(); const reif = b.done ? 1 : Math.max(0.02, b.prog * 0.5); if (this.pfl.length && this.reif !== reif) { this.reif = reif; for (const k of this.pfl) { const d = this.view.world.wald.d.get(k); if (d) d.s = d.sy = d.k0 * reif; } this.view.world.wald.dirty = true; }
    const p = this.flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(this.t * 6 - x * 7) * 0.13 * x); } p.needsUpdate = true;
    const dmg = b.done ? 1 - b.hp / b.maxHp : 0; this.u.uBurn.value = Math.max(0, dmg - 0.2) * 0.9; this.u.uSchad.value = dmg > 0.2 ? dmg : 0; this.vor.visible = b.done && dmg <= 0.2 && !b.def.wall && this.u.uBuild.value === 99 && this.u.uPhase.value === 2;
    if (!visible) return;
    if ((this.s = (this.s || 0) - dt) <= 0) {
      this.s = 0.22; if (b.type === 'campfire' && b.done) fx.fire(b.x, b.y + 0.3, b.z, 0.7); const an = b.def.jobs ? b.eff || 0 : 1, fett = (b.def.rauch || 0) > 2 ? 1.7 : 1; const cr = Math.cos(this.g.rotation.y), sr = Math.sin(this.g.rotation.y); if (b.done && Math.random() < an) for (const p of this.m.smoke) { const q = [p[0] * cr + p[2] * sr, p[1], p[2] * cr - p[0] * sr]; if (fett > 1) fx.smoke(b.x + q[0], b.y + q[1], b.z + q[2], 0.5, 0.3, 0.45); else fx.smoke(b.x + q[0], b.y + q[1], b.z + q[2], 0.32, 0.55, 0.35); }
      if (dmg > 0.35) for (let i = 0; i < dmg * 7; i++) { const x = b.x + (Math.sin(i * 4 + b.id) * b.size) / 3, z = b.z + (Math.cos(i * 7 + b.id) * b.size) / 3; fx.fire(x, b.y + b.def.h * (0.3 + 0.35 * ((i * 0.37) % 1)), z); if (i % 2) fx.smoke(x, b.y + b.def.h * 0.75, z, 0.7, 0.12, 0.6); }
    }
  }
  dispose() { this.weg = true; for (const k of this.pfl) this.view.world.wald.del(k); if (this.m.own) { this.m.geo.dispose(); this.fernGeo?.geo.dispose(); } this.view.scene.remove(this.g); this.mat.dispose(); }
}
export { BUILDINGS };
