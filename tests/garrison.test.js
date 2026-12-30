import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';

const run = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); s.events.length = 0; } };
const fresh = () => { const s = new Sim({ ai: [false, false], seed: 3 }); return [s, s.buildings.find((b) => b.owner === 0), s.units.filter((u) => u.owner === 0 && u.type === 'settler')]; };

test('Alarm bringt Siedler in Sicherheit und danach zurück zur Arbeit', () => {
  const [s, tc, us] = fresh(), p = s.players[0], pop = p.pop;
  us.forEach((u, i) => s.cmd(0, { c: 'gather', ids: [u.id], t: s.nearestRes(u.x, u.z, i % 2 ? 'wood' : 'food', 60).id })); run(s, 12);
  const job = us.map((u) => u.order.res); us[0].hp = 50;
  assert.ok(s.cmd(0, { c: 'alarm' })); run(s, 15);
  assert.equal(tc.inside.length, 6); assert.equal(p.pop, pop); assert.ok(us.every((u) => !s.get(u.id)));
  const f = p.food; run(s, 5); assert.ok(p.food <= f && f - p.food < 2, 'drinnen wird nicht gesammelt, nur gegessen'); assert.ok(us[0].hp > 65, 'Heilung');
  assert.ok(s.cmd(0, { c: 'alarm' })); run(s, 1);
  assert.equal(tc.inside.length, 0); assert.deepEqual(us.map((u) => u.order?.res), job); assert.ok(us.every((u) => s.get(u.id) === u && s.path.freeAt(u.x, u.z)));
  run(s, 20); assert.ok(p.food > f);
});

test('Entwarnung holt auch Siedler zurück, die noch unterwegs sind', () => {
  const [s, , us] = fresh(); s.cmd(0, { c: 'gather', ids: us.map((u) => u.id), t: s.nearestRes(us[0].x, us[0].z, 'wood', 60).id }); run(s, 10);
  s.cmd(0, { c: 'alarm' }); run(s, 0.5); s.cmd(0, { c: 'alarm' }); assert.ok(us.every((u) => u.order.t === 'gather'));
});

test('Kapazität, zulässige Einheiten und Einsturz', () => {
  const [s, tc] = fresh(), ids = Array.from({ length: 9 }, (_, i) => s.addUnit('musketeer', 0, tc.x + 9 + i % 3, tc.z + 6).id), h = s.addUnit('hussar', 0, tc.x + 8, tc.z + 8);
  let at; for (let r = 7; !at; r++) for (let a = 0; a < 6.3 && !at; a += 0.3) { const q = s.snap('tower', tc.x + Math.cos(a) * r, tc.z + Math.sin(a) * r); if (s.canPlace('tower', ...q, 1)) at = q; }
  const t = s.addBuilding('tower', 0, ...at, true), foe = s.addUnit('musketeer', 1, tc.x, tc.z + 7);
  assert.equal(s.cmd(1, { c: 'garrison', ids: [foe.id], t: t.id }), false); s.kill(foe, null);
  assert.equal(s.cmd(0, { c: 'garrison', ids: [h.id], t: t.id }), false, 'Reiterei bleibt draußen');
  s.cmd(0, { c: 'garrison', ids, t: t.id }); run(s, 15); assert.equal(t.inside.length, 6);
  s.players[0].hp = 1.2; const n = s.units.length; s.destroy(t, null); assert.equal(s.units.length, n + 6); assert.ok(s.units.filter((u) => u.type === 'musketeer').some((u) => u.maxHp === 192));
});

test('Besatzung verstärkt den Beschuss', () => {
  const dmg = (n) => { const [s, tc] = fresh(); for (let i = 0; i < n; i++) s.enter(s.addUnit('musketeer', 0, tc.x, tc.z + 4), tc); const e = s.addUnit('hussar', 1, tc.x, tc.z + 10); e.stance = 'hold'; e.def = { ...e.def, m: null }; run(s, 1); return e.maxHp - e.hp; };
  assert.ok(dmg(0) > 0); assert.ok(dmg(10) > dmg(0) * 2.5);
});
