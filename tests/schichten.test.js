// Bevölkerungsschichten: Aufstieg nur mit erfüllten Bedürfnissen, keine doppelten Köpfe, Steuerkraft, alte Stände.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { BUILDINGS } from '../src/sim/data.js';
import { WAREN, STUFEN } from '../src/sim/bau.js';
import { steuern } from '../src/sim/buerger.js';
import { SCHICHTEN, DINGE, DAUER, umziehen, bewege, kaeufer, dingName, leer5 } from '../src/sim/schichten.js';

const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
function stadt(k = 4, age = 2) {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7 }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0), H = []; p.age = age;
  const setze = (t) => { for (let r = 5; r < 24; r++) for (let a = 0; a < 16; a++) { const [x, z] = s.snap(t, tc.x + Math.round(Math.cos(a / 2.55) * r), tc.z + Math.round(Math.sin(a / 2.55) * r)); if (s.canPlace(t, x, z)) return s.addBuilding(t, 0, x, z, true); } };
  for (let i = 0; i < k; i++) H.push(setze('house')); p.food = p.coin = p.wood = 9000; p.w.kap = 500; lauf(s, 40); return { s, p, v: p.w.stadt, H, setze };
}
const summe = (L) => L.reduce((a, b) => a + b, 0);

test('Jede Schicht hat eine Hausstufe, und jedes Bedürfnis ist in ihrem Zeitalter erfüllbar', () => {
  assert.equal(SCHICHTEN.length, STUFEN.house.length);
  SCHICHTEN.forEach((q, t) => { for (const k of [...q.grund, ...q.luxus]) { assert.ok(dingName(k), k); if (DINGE[k]?.hat) assert.ok(DINGE[k].hat.some((b) => BUILDINGS[b].age <= t + 1), `${q.name}: ${k}`); else if (!DINGE[k]) assert.ok(WAREN[k].bedarf, k); } });
});
test('Ein Haus steigt erst auf, wenn die Grundbedürfnisse dauerhaft erfüllt sind, und nimmt seine Bewohner mit', () => {
  const { s, p, v, H } = stadt(); assert.equal(s.cmd(0, { c: 'ausbau', b: H[0].id }), false, 'noch nicht lange genug'); lauf(s, DAUER * 20); const n = v.n; assert.equal(s.cmd(0, { c: 'ausbau', b: H[0].id }), true);
  lauf(s, 900); assert.equal(H[0].st, 1); assert.ok(v.leute[1] > 0 && v.raeume[1] === 12); assert.ok(Math.abs(summe(v.leute) - v.n) < 1e-6 && v.n < n + 12);
  p.w.lager = {}; p.w.lager.stone = 100; lauf(s, 800); assert.equal(s.cmd(0, { c: 'ausbau', b: H[0].id }), false, 'Arbeiter ohne Brot und Kleidung');
  for (let i = 0; i < 80; i++) { p.w.lager.bread = p.w.lager.clothes = 100; lauf(s, 20); } assert.equal(s.cmd(0, { c: 'ausbau', b: H[0].id }), true);
});
test('Umziehen und Wandern verlieren oder verdoppeln niemanden', () => {
  const v = { leute: [20, 5, 0, 0, 0], raeume: [10, 12, 0, 0, 0], n: 25 }; umziehen(v); assert.deepEqual(v.leute, [13, 12, 0, 0, 0]); v.raeume = [10, 0, 0, 0, 0]; umziehen(v); assert.equal(summe(v.leute), 25); assert.equal(v.leute[1], 0);
  bewege(v, -5); assert.ok(Math.abs(v.n - 20) < 1e-9); v.raeume = [20, 0, 9, 0, 0]; bewege(v, 3); assert.equal(v.leute[2], 3); assert.ok(Math.abs(v.n - 23) < 1e-9);
});
test('Höhere Schichten zahlen mehr und kaufen andere Waren', () => {
  const v = (t) => ({ ...{ steuer: 4, n: 10 }, leute: leer5().map((_, i) => (i === t ? 10 : 0)) }); for (let t = 1; t < 5; t++) assert.ok(steuern(v(t)) > steuern(v(t - 1))); assert.equal(steuern(v(0)), 10); assert.equal(steuern(v(4), 0), -10, 'Unterstützung je Kopf gleich');
  assert.equal(kaeufer(v(0), 'bread'), 0); assert.ok(kaeufer(v(1), 'bread') > 0); assert.equal(kaeufer(v(3), 'cars'), 0); assert.ok(kaeufer(v(4), 'cars') > 0);
});
test('Spielstände ohne Schichten verteilen ihre Einwohner auf die Häuser, neue laufen genau weiter', () => {
  const { s } = stadt(); lauf(s, 300); const d = JSON.parse(JSON.stringify(snapshot(s))), a = restore(d); lauf(s, 600); lauf(a, 600); assert.deepEqual(JSON.parse(JSON.stringify(a.players[0].w)), JSON.parse(JSON.stringify(s.players[0].w)));
  for (const p of d.players) for (const k of ['leute', 'raeume', 'reif', 'da']) delete p.w.stadt[k]; const n = d.players[0].w.stadt.n, b = restore(d); lauf(b, 40); const v = b.players[0].w.stadt; assert.ok(Math.abs(summe(v.leute) - v.n) < 1e-6 && Math.abs(v.n - n) < 1);
});
