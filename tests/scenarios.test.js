import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { SCENARIOS, GROUPS, list, options, medalText } from '../src/sim/scenarios.js';
import { snapshot, restore } from '../src/sim/save.js';

const run = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); s.events.length = 0; } };
const sig = (s) => JSON.stringify([s.tick, s.over, s.sc, s.units.map((u) => [u.id, u.x, u.z, u.hp])]);
for (const g in GROUPS) test(`${GROUPS[g].name}: Aufstellung vollständig, Ziele offen, Speichern unterwegs`, () => {
  for (const id of list(g)) {
    const s = new Sim(options(id)), v = s.sc.v; assert.ok(s.units.filter((u) => u.owner === 0).length >= 7, id); for (const k of ['camp', 'red', 'towers']) if (v[k]) assert.ok(v[k].every((i) => s.get(i)), `${id}: ${k}`); if (v.city) assert.ok(s.get(v.city).done, id);
    run(s, 2); assert.equal(s.over, null, id); assert.deepEqual(Object.values(s.sc.goals), [], `${id}: Ziel schon zu Beginn erfüllt`); run(s, 28);
    const b = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.equal(sig(b), sig(s), id); run(s, 30); run(b, 30); assert.equal(sig(b), sig(s), id);
  }
});
test('Niederlage und Medaillen', () => {
  const a = new Sim(options('k1')); a.destroy(a.buildings.find((b) => b.owner === 0 && b.type === 'towncenter'), null); run(a, 2); assert.equal(a.over.winner, 1);
  const w = new Sim(options('k2')); for (const i of w.sc.v.wagons.slice(0, 2)) w.kill(w.get(i), null); run(w, 2); assert.match(w.over.how, /Ziel verfehlt/);
  const u = new Sim(options('u1')); run(u, 100); u.players[0].age = 1; run(u, 2); assert.equal(u.over.winner, 0); assert.equal(u.over.medal, 'gold'); assert.equal(medalText('u1', 101), '1:41'); assert.equal(Object.keys(SCENARIOS).length, 12);
});
