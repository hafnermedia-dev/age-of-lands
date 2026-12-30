// Führung der Betriebe: Arbeitsbedingungen, Erschöpfung, Streik, Vorrang, Bestandsgrenzen, selbsttätiger Handel, Bilanz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { RES } from '../src/sim/data.js';
import { snapshot, restore } from '../src/sim/save.js';
import { LAST, kraft, bilanz, schicht, belastung, werkPlan, regel } from '../src/sim/arbeit.js';

const welt = (age = 2) => { const s = new Sim({ seed: 7, civs: ['albion', 'nordmark'], ai: [false, false] }), p = s.players[0]; p.age = age; p.popCap = 200; for (const r of RES) p[r] = 50000; for (const r of [...s.res]) if (r.type !== 'deer') s.removeRes(r); return [s, p, s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter')]; };
const setze = (s, t, tc) => { for (let r = 7; r < 45; r++) for (let k = 0; k < 40; k++) { const [x, z] = s.snap(t, tc.x + Math.sin(k * 0.157) * r, tc.z + Math.cos(k * 0.157) * r); if (s.canPlace(t, x, z, 1)) return s.addBuilding(t, 0, x, z, true); } };
const leute = (s, b) => s.cmd(0, { c: 'gather', ids: [...Array(b.def.jobs)].map(() => s.addUnit('settler', 0, b.x + b.size / 2 + 1, b.z).id), t: b.id });
const lauf = (s, sek) => { for (let i = 0; i < sek * 20; i++) { s.step1(); s.events.length = 0; } };

test('Arbeitsbedingungen ändern die Leistung, Überstunden ermüden, Ruhe erholt', () => {
  const [s, p, tc] = welt(), a = setze(s, 'sawmill', tc), b = setze(s, 'sawmill', tc); for (const q of [a, b]) leute(s, q); assert.equal(s.cmd(0, { c: 'werk', k: 'last', b: a.id, v: 4 }), true); lauf(s, 60);
  assert.ok(a.eff > b.eff * 1.2, `${a.eff} ${b.eff}`); assert.ok(a.muede > 0.1 && !b.muede); const m = a.muede; s.cmd(0, { c: 'werk', k: 'last', b: a.id, v: 0 }); lauf(s, 10); assert.ok(a.muede < m);
  assert.ok(kraft({ last: 4, muede: 1 }) < 1.1); for (const c of [{ v: 5 }, { v: 1.5 }, { v: -1 }, { k: 'eff', v: 1 }, { b: tc.id, v: 1 }]) assert.equal(s.cmd(0, { c: 'werk', k: 'last', b: a.id, ...c }), false); assert.equal(s.cmd(1, { c: 'werk', k: 'last', b: a.id, v: 1 }), false, 'fremder Betrieb');
  s.cmd(0, { c: 'werk', k: 'last', b: a.id, v: 3, alle: true }); assert.equal(b.last, 3); assert.equal(belastung([a, b], 12), (6 * LAST[3].zuf) / 12);
});
test('Bei schlechter Stimmung streiken erst die Überstunden, dann alle außer der Versorgung', () => {
  const E = []; const s = { emit: (k) => E.push(k) }, B = [['sawmill', 'handwerk', 3], ['smelter', 'handwerk', 2], ['bakery', 'essen', 2]].map(([type, kat, last]) => ({ type, last, workers: 2, def: { jobs: 2, kat } })), st = () => B.map((b) => !!b.streik);
  schicht(s, { id: 0 }, B, 30); assert.deepEqual(st(), [false, false, false]); schicht(s, { id: 0 }, B, 18); assert.deepEqual(st(), [true, false, false]); schicht(s, { id: 0 }, B, 5); assert.deepEqual(st(), [true, true, false]); schicht(s, { id: 0 }, B, 22); assert.deepEqual(st(), [true, false, false], 'erst mit Abstand zurück'); schicht(s, { id: 0 }, B, 26); assert.deepEqual(st(), [false, false, false]); assert.equal(E.length, 1);
});
test('Höchstbestand hält die Fertigung an, Mindestbestand bleibt liegen', () => {
  const [s, p, tc] = welt(1), a = setze(s, 'sawmill', tc); leute(s, a); assert.equal(s.cmd(0, { c: 'regel', g: 'planks', k: 'max', v: 20 }), true); lauf(s, 150); assert.ok(p.w.lager.planks <= 20 && p.w.lager.planks > 0, `${p.w.lager.planks}`); assert.equal(a.not, 'voll');
  s.cmd(0, { c: 'regel', g: 'planks', k: 'max', v: 0 }); s.cmd(0, { c: 'regel', g: 'planks', k: 'min', v: 40 }); s.cmd(0, { c: 'pause', b: a.id }); a.aus = {}; s.fuhren.length = 0; p.w.lager.planks = 41; const c = setze(s, 'carpenter', tc); leute(s, c); lauf(s, 60); assert.ok(p.w.lager.planks >= 40); assert.equal(c.not, 'rohstoff');
  s.cmd(0, { c: 'regel', g: 'planks', k: 'max', v: 30 }); assert.deepEqual([regel(p, 'planks').min, regel(p, 'planks').max], [30, 30]); for (const q of [{ g: 'wood', k: 'min', v: 1 }, { g: 'planks', k: 'x', v: 1 }, { g: 'planks', k: 'min', v: -1 }, { g: 'toString', k: 'min', v: 1 }]) assert.equal(s.cmd(0, { c: 'regel', ...q }), false);
});
test('Der Markt kauft und verkauft nach den Grenzen, ohne Markt geschieht nichts', () => {
  const [s, p, tc] = welt(1); for (const [g, k, v] of [['stone', 'min', 50], ['stone', 'kauf', true], ['ore', 'max', 30], ['ore', 'verkauf', true]]) s.cmd(0, { c: 'regel', g, k, v }); p.w.lager.ore = 100; lauf(s, 60); assert.equal(p.w.lager.stone || 0, 0); assert.equal(p.w.lager.ore, 100);
  setze(s, 'market', tc); lauf(s, 60); assert.ok(p.w.lager.stone >= 50 && p.w.lager.stone < 60); assert.ok(p.w.lager.ore < 40 && p.w.lager.ore >= 30); p.coin = 100; p.w.lager.stone = 0; lauf(s, 10); assert.equal(p.w.lager.stone, 0, 'die Kasse bleibt gefüllt');
});
test('Vorrang bekommt knappe Karren zuerst', () => {
  const [s, p, tc] = welt(1), L = [0, 1, 2, 3, 4, 5].map(() => setze(s, 'sawmill', tc)); L.forEach((b) => leute(s, b)); s.cmd(0, { c: 'werk', k: 'vorrang', b: L[5].id, v: 2 }); lauf(s, 1); const f = s.fuhren.filter((q) => q.p === 0); assert.ok(f.length); assert.equal(f[0].b, L[5].id);
});
test('Bilanz zählt genau, was in der letzten Minute entstand und verbraucht wurde', () => {
  const [s, p, tc] = welt(1), a = setze(s, 'sawmill', tc); leute(s, a); while (s.tick % 200 < 199) s.step1(); const v = p.w.gemacht.planks || 0; lauf(s, 60); const n = p.w.gemacht.planks - v; assert.ok(n > 0); s.step1(); assert.equal(bilanz(s, p, 'planks')[0], n); assert.ok(bilanz(s, p, 'wood')[1] > 0); assert.ok(p.w.fluss.length <= 7);
  s.cmd(0, { c: 'pause', b: a.id }); lauf(s, 75); assert.deepEqual(bilanz(s, p, 'planks'), [0, 0]);
});
test('Der Computergegner führt seine Betriebe, und ein Spielstand läuft genau weiter', () => {
  const p = { w: { kap: 100, lager: { ore: 95 }, regel: {} } }, B = [{ id: 1, type: 'bakery', def: { jobs: 2, kat: 'essen', aus: { bread: 1 } } }]; assert.deepEqual(werkPlan(p, B, {}, 60), { c: 'werk', k: 'vorrang', b: 1, v: 2 }); B[0].vorrang = 2;
  assert.equal(werkPlan(p, B, { bread: 1 }, 75).v, 3); assert.equal(werkPlan(p, B, { bread: 1 }, 35).v, 1); assert.deepEqual(werkPlan(p, B, {}, 60), { c: 'regel', g: 'ore', k: 'max', v: 70 }); p.w.regel.ore = { min: 0, max: 70, kauf: false, verkauf: false }; assert.equal(werkPlan(p, B, {}, 60).k, 'verkauf');
  const [s, , tc] = welt(1), a = setze(s, 'sawmill', tc); leute(s, a); s.cmd(0, { c: 'werk', k: 'last', b: a.id, v: 4 }); s.cmd(0, { c: 'regel', g: 'planks', k: 'max', v: 50 }); lauf(s, 30); const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(s, 30); lauf(r, 30); assert.deepEqual(JSON.parse(JSON.stringify(r.players[0].w)), JSON.parse(JSON.stringify(s.players[0].w)));
});
