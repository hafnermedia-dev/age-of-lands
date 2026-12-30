// Zahlen hinter der Oberfläche: gemessene Ströme, erwarteter Zuzug, Monatsberichte, Gruppen des Baumenüs, Verlaufskurven.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BUILD_ORDER, BUILDINGS } from '../src/sim/data.js';
import { KATEGORIEN } from '../src/sim/bau.js';
import { bilanz } from '../src/sim/arbeit.js';
import { MONAT, zuzug, heer, saldo } from '../src/sim/buerger.js';

globalThis.addEventListener ??= () => {}; // die Oberfläche hört beim Laden auf Eingaben; hier gibt es keine
const { verlauf } = await import('../src/ui/verlauf.js');
const { datum, kasse, GRUPPEN } = await import('../src/ui/zahlen.js');
const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
const partie = () => { const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus' } }); return { s, p: s.players[0] }; };

test('Jedes Gebäude steht in genau einer Gruppe des Baumenüs', () => {
  const K = Object.values(GRUPPEN).flatMap((g) => Object.keys(g[2])); assert.equal(new Set(K).size, K.length); assert.equal(Object.keys(GRUPPEN).length, 12); assert.deepEqual([...K].sort(), Object.keys(KATEGORIEN).sort());
  for (const t of BUILD_ORDER) assert.ok(K.includes(BUILDINGS[t].kat), t); for (const k of K) assert.ok(BUILD_ORDER.some((t) => BUILDINGS[t].kat === k), `${k} ist leer`);
});
test('Gesammeltes Holz erscheint in der Bilanz der letzten Minute', () => {
  const { s, p } = partie(), tc = s.buildings.find((b) => b.owner === 0), weit = (r) => Math.hypot(r.x - tc.x, r.z - tc.z), baum = s.res.filter((r) => r.type === 'tree').sort((a, b) => weit(a) - weit(b))[0], ids = s.units.filter((u) => u.owner === 0 && u.type === 'settler').map((u) => u.id);
  const vor = p.wood; s.cmd(0, { c: 'gather', ids, t: baum.id }); lauf(s, 1200); const [e] = bilanz(s, p, 'wood'); assert.ok(p.wood > vor + 5, 'nichts gesammelt'); assert.ok(Math.abs(e - (p.wood - vor)) < 3, `${e} gezählt, ${p.wood - vor} gesammelt`);
});
test('Was die Einwohner essen, steht im Verbrauch', () => {
  const { s, p } = partie(); lauf(s, MONAT); const [, v] = bilanz(s, p, 'food'), n = p.w.stadt.n; assert.ok(v > 0 && Math.abs(v - n * 0.4) < n * 0.4, `${v} bei ${n} Einwohnern`);
});
test('Der angezeigte Zuzug ist der, der wirklich eintritt', () => {
  const v = { zuf: 90, n: 50, raum: 200 }; const m = zuzug(v, 60); assert.ok(m > 0); assert.ok(Math.abs(m - 60 * zuzug(v)) < 1e-6);
  assert.equal(zuzug({ zuf: 90, n: 198, raum: 200 }, 60), 2, 'nie mehr als freie Plätze'); assert.ok(zuzug({ zuf: 2, n: 100, raum: 200 }, 60) < 0); assert.ok(zuzug({ zuf: 90, n: 120, raum: 100 }, 60) < 0, 'ohne Wohnung geht jemand');
});
test('Der Monatsbericht hält Münzen und Truppen fest, auch die in Gebäuden', () => {
  const { s, p } = partie(); lauf(s, 40); const u = s.addUnit('pikeman', 0, 30, 30), tc = s.buildings.find((b) => b.owner === 0); const n = heer(s, p); s.units.splice(s.units.indexOf(u), 1); tc.inside.push(u); assert.equal(heer(s, p), n); tc.inside.pop(); s.units.push(u);
  lauf(s, MONAT); const m = p.w.stadt.berichte.at(-1); assert.equal(m.heer, n); assert.ok(Number.isFinite(m.geld)); const [e, a] = kasse(m); assert.ok(Math.abs(e - a - saldo(m)) < 1e-6);
});
test('Verlaufskurven: erst ab zwei Werten, Höchstwert am oberen Rand, Vorzeichen getrennt', () => {
  assert.match(verlauf([{ x: 'a', y: 1 }], { name: 'N' }), /leer/); const h = verlauf([{ x: 'März', y: -20 }, { x: 'April', y: 40 }], { name: 'N', art: 'balken' }); assert.match(h, /bk rot/); assert.match(h, /bk gut/); assert.ok(!/NaN|undefined/.test(h)); assert.ok(!/NaN|undefined/.test(verlauf([{ x: 'a', y: 0 }, { x: 'b', y: 0 }], { name: 'N' })));
});
test('Das Datum beginnt im März des ersten Jahres und läuft zwölf Monate', () => {
  const s = { tick: 0, opts: {} }; assert.equal(datum(s).monat, 'März'); assert.equal(datum(s).jahr, 1); assert.equal(datum({ ...s, tick: MONAT * 12 }).monat, 'März'); assert.equal(datum({ ...s, tick: MONAT * 12 }).jahr, 2);
});
