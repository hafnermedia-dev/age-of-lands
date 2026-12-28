import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';

const run = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); s.events.length = 0; } };
const sig = (s) => JSON.stringify([s.tick, s.players.map((p) => [p.food, p.wood, p.coin, p.xp, p.pop, p.age]), s.units.map((u) => [u.id, u.type, u.x, u.z, u.hp, u.order?.t]), s.buildings.map((b) => [b.id, b.type, b.hp, b.prog, b.inside.length, !!b.locked])]);

for (const [seed, min] of [[7, 4], [3, 11]]) test(`Geladener Spielstand läuft exakt wie das Original weiter (Karte ${seed}, ${min} min)`, () => {
  const a = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], level: 'hard', seed }); run(a, min * 60); assert.equal(a.over, null);
  const text = JSON.stringify(snapshot(a)), b = restore(JSON.parse(text)); console.log(`Karte ${seed}: ${(text.length / 1024).toFixed(0)} KB, ${a.units.length} Einheiten, ${a.buildings.filter((q) => q.cells).length} Mauerstücke`);
  assert.equal(sig(b), sig(a)); assert.deepEqual([...b.occ], [...a.occ]); assert.deepEqual([...b.explored], [...a.explored]);
  for (let i = 0; i < 6; i++) { run(a, 20); run(b, 20); assert.equal(sig(b), sig(a), `Abweichung nach ${(i + 1) * 20} s`); }
});

test('Besatzung, Riegel und Baustellen überstehen das Speichern', () => {
  const a = new Sim({ ai: [false, false], start: 'reich', seed: 3 }), tc = a.buildings.find((b) => b.owner === 0), us = a.units.filter((u) => u.owner === 0 && u.type === 'settler');
  a.cmd(0, { c: 'alarm' }); run(a, 12); const w = [-1, 0, 1].map((i) => a.addBuilding('wall', 0, tc.x + i, tc.z + 9, true)), g = a.cmd(0, { c: 'gate', b: w[1].id }); a.cmd(0, { c: 'lock', b: g });
  const b = restore(JSON.parse(JSON.stringify(snapshot(a)))), t2 = b.get(tc.id); assert.equal(t2.inside.length, us.length); assert.ok(b.get(g).locked); b.path.who = 0; assert.ok(!b.path.freeAt(tc.x, tc.z + 9));
  assert.ok(b.cmd(0, { c: 'alarm' })); assert.equal(b.units.filter((u) => u.owner === 0 && u.type === 'settler').length, us.length);
});

test('Fremde Fassungen werden abgelehnt', () => { assert.throws(() => restore({ v: 0 }), /anderen Fassung/); assert.throws(() => restore(null)); });
