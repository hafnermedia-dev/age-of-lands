// Sichtbare Lager: Verteilung auf Stellplätze, Modelle, Verlust bei Zerstörung, Kornspeicher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { NEU, WAREN, STAPEL } from '../src/sim/bau.js';
import { bedarf } from '../src/sim/buerger.js';
import { verteile } from '../src/render/lagerplan.js';
import { liegt, LAGERWERT } from '../src/sim/lager.js';
import { befehl } from '../src/net/regeln.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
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
  const a = setze('stapelplatz'), b = setze('stapelplatz'); lauf(s, 40); p.w.lager.stone = 200; p.wood = 1000; lauf(s, 40); s.destroy(a, null); assert.equal(p.w.lager.stone, 200); lauf(s, 40); assert.equal(tc.lg.stone + b.lg.stone, 200); assert.equal(p.wood, 1000); s.destroy(b, tc); assert.ok(p.w.lager.stone < 200 && p.w.lager.stone >= 100); assert.equal(p.wood, 850);
});

// ---------- eigener Bestand je Lager ----------
const aufbau = (x = {}) => { const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus' }, ...x }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0); const bau = (t, ab = 5) => { for (let r = ab; r < 34; r++) for (let a = 0; a < 24; a++) { const [x, z] = s.snap(t, tc.x + Math.round(Math.cos(a / 3.82) * r), tc.z + Math.round(Math.sin(a / 3.82) * r)); if (s.canPlace(t, x, z)) return s.addBuilding(t, 0, x, z, true); } }; return { s, p, tc, bau }; };
const summe = (s, g) => s.buildings.reduce((n, b) => n + (b.owner === 0 ? liegt(b, g) : 0), 0), stimmt = (s) => { for (const g in s.players[0].w.lager) assert.ok(Math.abs(summe(s, g) - s.players[0].w.lager[g]) < 1e-3, `${g} ${summe(s, g)} ${s.players[0].w.lager[g]}`); };
test('Jedes Lager führt seinen Bestand; die Summe stimmt immer, auch nach Verkauf, Versetzen und Abriss', () => {
  const { s, p, tc, bau } = aufbau(), a = bau('stapelplatz'), k = bau('granary'); p.age = 2; p.w.lager.planks = 260; p.w.lager.bread = 200; lauf(s, 40); stimmt(s); assert.equal(liegt(tc, 'planks'), 150); assert.equal(liegt(a, 'planks'), 110); assert.equal(liegt(k, 'planks'), 0, 'Bretter liegen nicht im Kornspeicher'); assert.ok(liegt(k, 'bread') > 0);
  p.w.lager.planks -= 200; lauf(s, 40); stimmt(s); p.w.lager.planks = 200; lauf(s, 40); s.destroy(a, null); lauf(s, 40); stimmt(s); assert.equal(p.w.lager.planks, 200);
});
test('Ein zerstörtes Lager verliert genau, was darin lag', () => { const { s, p, tc, bau } = aufbau(), a = bau('stapelplatz'); p.w.lager.planks = 230; lauf(s, 40); assert.equal(liegt(a, 'planks'), 80); s.destroy(a, tc); assert.equal(p.w.lager.planks, 150); lauf(s, 40); stimmt(s); });
test('Karren holen Rohstoffe dort, wo sie liegen, und bringen Ware ins nächste Lager', () => {
  const { s, p, tc, bau } = aufbau(), fern = bau('stapelplatz', 18), w = bau('bakery', 6); p.age = 1; p.w.lager.flour = 60; lauf(s, 1); for (const b of s.buildings) delete b.lg; fern.lg = { flour: 60 }; let von = 0; for (let i = 0; i < 80; i++) { s.step1(); for (const f of s.fuhren) if (f.b === w.id && f.g === 'flour') von = f.l; s.events.length = 0; } assert.equal(von, fern.id); assert.notEqual(von, tc.id);
});
test('Vorgabe für ein Lager: Karren schaffen die Ware dorthin, nie aus einer fremden Vorgabe', () => {
  const { s, p, tc, bau } = aufbau(), a = bau('stapelplatz', 12); p.w.lager.stone = 100; lauf(s, 40); assert.equal(liegt(tc, 'stone'), 100); assert.equal(s.cmd(0, befehl({ c: 'soll', b: a.id, g: 'stone', n: 60 })), true); lauf(s, 1200); assert.ok(Math.abs(liegt(a, 'stone') - 60) < LAGERWERT.fuhre, String(liegt(a, 'stone'))); assert.ok(Math.abs(p.w.lager.stone - 100) < 0.01); stimmt(s);
  assert.equal(s.cmd(0, { c: 'soll', b: tc.id, g: 'stone', n: 100 }), true); lauf(s, 600); assert.ok(liegt(a, 'stone') >= 56, 'die eine Vorgabe leert die andere nicht'); assert.equal(s.cmd(0, { c: 'soll', b: a.id, g: 'stone', n: 0 }), true); assert.equal(a.soll, undefined); assert.equal(s.cmd(1, { c: 'soll', b: a.id, g: 'stone', n: 10 }), false); assert.equal(s.cmd(0, { c: 'soll', b: a.id, g: 'food', n: 10 }), false);
});
test('Spielstand mit eigenen Beständen läuft gleich weiter; alte Stände bekommen ihre Verteilung', () => {
  const { s, p, bau } = aufbau(), a = bau('stapelplatz', 12); p.w.lager.stone = 200; lauf(s, 40); s.cmd(0, { c: 'soll', b: a.id, g: 'stone', n: 90 }); lauf(s, 50); const q = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(s, 400); lauf(q, 400); assert.deepEqual(q.buildings.map((b) => b.lg), s.buildings.map((b) => b.lg)); assert.deepEqual(q.players[0].w.lager, p.w.lager);
  const d = JSON.parse(JSON.stringify(snapshot(s))); for (const b of d.buildings) { delete b.lg; delete b.soll; delete b.lws; } const alt = restore(d); lauf(alt, 40); stimmt(alt);
});
test('Sandkasten ohne eigene Bestände: ein gemeinsames Lager, Vorgaben sind gesperrt', () => {
  const s = new Sim(sandboxOptions({ sub: 'creative', sides: 1, lagerorte: false })), tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter'); s.sb.lagerorte = false; if (tc) assert.equal(s.cmd(0, { c: 'soll', b: tc.id, g: 'stone', n: 10 }), false); s.players[0].w.lager.stone = 50; lauf(s, 60); assert.equal(s.buildings.some((b) => b.lg && Object.keys(b.lg).length), false);
});
