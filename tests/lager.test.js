// Sichtbare Lager: Verteilung auf Stellplätze, Modelle, Verlust bei Zerstörung, Kornspeicher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { NEU, WAREN, STAPEL } from '../src/sim/bau.js';
import { bedarf } from '../src/sim/buerger.js';
import { verteile } from '../src/render/lagerplan.js';
import { lese, bauGeo } from '../src/render/asset.js';

const haus = (id, type) => ({ id, def: NEU[type] }), volk = (food, wood, lager = {}) => ({ food, wood, w: { lager } }), zahl = (m, g) => [...m.values()].filter((q) => q[0] === g).length;
const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };

test('Jede Ware hat ein Lager, einen Stapel in drei Füllständen und zwei Netzstufen', async () => {
  const o = await lese(new Uint8Array(readFileSync(new URL('../public/assets/models/landschaft/stapel.glb', import.meta.url))).buffer), was = new Set([...NEU.stapelplatz.stapel.was, ...NEU.granary.stapel.was]);
  for (const g of ['food', 'wood', ...Object.keys(WAREN)]) { assert.ok(was.has(g), g); let vor = 0, erst = 0; for (let n = 0; n < 3; n++) { const [a, b] = ['a', 'b'].map((q) => { const m = o[`${STAPEL[g]}${n}_${q}`]; assert.ok(m, `${g}${n}${q}`); return bauGeo(m); }), B = a.boundingBox; assert.ok(a.index.count / 3 <= 1900 && b.index.count <= a.index.count, `${g}${n} ${a.index.count / 3}`); for (const k of ['x', 'z']) assert.ok(B.max[k] < 0.62 && B.min[k] > -0.62, `${g}${n} ragt hinaus`); const v = B.max.y * (B.max.x - B.min.x) * (B.max.z - B.min.z); assert.ok(v > vor * 0.97, `${g}${n} schrumpft`); vor = v; erst ||= v; } assert.ok(vor > erst * 1.4, `${g}: voll kaum größer als fast leer`); }
});
test('Die Stellplätze im Modell stimmen mit dem Register überein', () => {
  const py = readFileSync(new URL('../tools/blender/generate_lager.py', import.meta.url), 'utf8'); assert.match(py, /\(x \* 1\.14 - 0\.1, z \* 1\.14 \+ 0\.12\) for z in \(-1, 0, 1\) for x in \(-1, 0, 1\)/); assert.match(py, /\(x, 1\.12\) for x in \(-1\.35, -0\.45, 0\.45, 1\.35\)/);
  assert.deepEqual(NEU.stapelplatz.stapel.platz[0].map((x) => +x.toFixed(2)), [-1.24, -1.02]); assert.deepEqual(NEU.granary.stapel.platz, [[-1.35, 1.12], [-0.45, 1.12], [0.45, 1.12], [1.35, 1.12]]);
});
test('Leer bleibt leer, mehr Vorrat füllt mehr Plätze, jede Ware bekommt einen', () => {
  const L = [haus(1, 'stapelplatz')]; assert.equal(verteile(volk(0, 0), L).size, 0); assert.deepEqual([...verteile(volk(900, 30), L).values()], [['wood', 0]]); assert.equal(zahl(verteile(volk(0, 800), L), 'wood'), 4);
  const voll = verteile(volk(0, 1e5, { stone: 5, iron: 3, coal: 120 }), L); assert.equal(voll.size, 9); for (const g of ['stone', 'iron', 'coal']) assert.ok(zahl(voll, g) >= 1, g); assert.ok(zahl(voll, 'wood') >= 4);
});
test('Stapel springen nicht, wenn eine Ware dazukommt oder verschwindet', () => {
  const L = [haus(1, 'stapelplatz'), haus(2, 'granary')], a = verteile(volk(300, 500, { stone: 60 }), L), alt = new Map([...a].map(([k, q]) => [k, q[0]])), b = verteile(volk(300, 500, { stone: 60, planks: 20 }), L, alt); for (const [k, q] of a) assert.equal(b.get(k)[0], q[0], k); assert.equal(zahl(b, 'planks'), 1);
  const c = verteile(volk(300, 500, { planks: 20 }), L, new Map([...b].map(([k, q]) => [k, q[0]]))); assert.equal(zahl(c, 'stone'), 0); assert.equal(zahl(c, 'planks'), 1);
});
test('Kornspeicher spart Nahrung; ein erobertes Lager kostet Vorräte, eigener Abriss nicht', () => {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7 }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0), setze = (t) => { for (let r = 5; r < 20; r++) for (let a = 0; a < 16; a++) { const [x, z] = s.snap(t, tc.x + Math.round(Math.cos(a / 2.55) * r), tc.z + Math.round(Math.sin(a / 2.55) * r)); if (s.canPlace(t, x, z)) return s.addBuilding(t, 0, x, z, true); } };
  lauf(s, 40); const v = p.w.stadt, ohne = bedarf({ ...v, n: 100 }); setze('granary'); lauf(s, 40); assert.ok(Math.abs(bedarf({ ...v, n: 100 }) / ohne - 0.9) < 1e-9);
  const a = setze('stapelplatz'), b = setze('stapelplatz'); lauf(s, 40); p.w.lager.stone = 200; p.wood = 1000; s.destroy(a, null); assert.equal(p.w.lager.stone, 200); assert.equal(p.wood, 1000); s.destroy(b, tc); assert.ok(p.w.lager.stone < 200 && p.w.lager.stone >= 100); assert.equal(p.wood, 850);
});
