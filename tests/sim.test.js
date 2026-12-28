import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BASES } from '../src/sim/map.js';
import { UNITS } from '../src/sim/data.js';

const run = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); s.events.length = 0; } };
const passive = (o) => new Sim({ ai: [false, false], ...o });
const settlers = (s, p = 0) => s.units.filter((u) => u.owner === p && u.type === 'settler');

test('Karten sind verbunden, symmetrisch und haben Rohstoffe', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const s = passive({ seed });
    const p = s.path.find(BASES[0].x, BASES[0].z + 5, BASES[1].x, BASES[1].z - 5);
    assert.ok(p && !p.partial, `Seed ${seed}: Basen nicht verbunden`);
    for (const t of ['tree', 'berry', 'deer', 'mine']) {
      const c = BASES.map((b) => s.res.filter((r) => r.type === t && Math.hypot(r.x - b.x, r.z - b.z) < 26).length);
      assert.ok(c[0] > 0, `Seed ${seed}: kein ${t} an der Basis`);
      assert.equal(c[0], c[1], `Seed ${seed}: ${t} ungleich verteilt`);
    }
  }
});

test('Siedler sammeln jeden Rohstoff', () => {
  const s = passive();
  const us = settlers(s);
  ['food', 'wood', 'coin'].forEach((r, i) => s.cmd(0, { c: 'gather', ids: [us[i].id], t: s.nearestRes(us[i].x, us[i].z, r, 60).id }));
  const before = { ...s.players[0] };
  run(s, 60);
  for (const r of ['food', 'wood', 'coin']) assert.ok(s.players[0][r] > before[r] + 10, r);
});

test('Bauen, ausbilden, abbrechen und Bevölkerungsgrenze', () => {
  const s = passive({ start: 'reich' }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0);
  let at;
  for (let r = 6; !at; r++) for (let a = 0; a < 6.3; a += 0.4) { const q = s.snap('house', tc.x + Math.cos(a) * r, tc.z + Math.sin(a) * r); if (s.canPlace('house', ...q)) { at = q; break; } }
  const id = s.cmd(0, { c: 'build', ids: settlers(s).map((u) => u.id), type: 'house', x: at[0], z: at[1] });
  assert.ok(id); assert.equal(p.wood, 1200 - 80);
  assert.equal(s.cmd(0, { c: 'build', ids: [settlers(s)[0].id], type: 'house', x: at[0], z: at[1] }), false, 'Doppelbelegung');
  assert.equal(s.cmd(0, { c: 'build', ids: [settlers(s)[0].id], type: 'barracks', x: at[0] + 9, z: at[1] }), false, 'Zeitalter fehlt');
  run(s, 25);
  assert.ok(s.get(id).done); assert.equal(p.popCap, 20);
  const f = p.food;
  s.cmd(0, { c: 'train', b: tc.id, type: 'settler', n: 3 }); assert.equal(p.food, f - 300);
  s.cmd(0, { c: 'cancel', b: tc.id, i: 0 }); s.cmd(0, { c: 'cancel', b: tc.id, i: 0 }); assert.equal(p.food, f);
  s.cmd(0, { c: 'train', b: tc.id, type: 'settler', n: 5 }); run(s, 60);
  assert.equal(settlers(s).length, 11);
});

test('Aufstieg und Lieferung', () => {
  const s = passive({ start: 'reich' }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0);
  assert.ok(s.cmd(0, { c: 'age', b: tc.id, pol: 0 }));
  assert.ok(s.cmd(0, { c: 'ship', card: 'settlers3' }));
  assert.equal(s.cmd(0, { c: 'ship', card: 'settlers3' }), false, 'Karte nur einmal');
  assert.equal(s.cmd(0, { c: 'ship', card: 'musk6' }), false, 'Karte braucht Zeitalter II');
  run(s, 61);
  assert.equal(p.age, 1); assert.equal(settlers(s).length, 9); assert.equal(p.wood, 1600);
});

test('Gruppe erreicht das Ziel über den Fluss', () => {
  const s = passive({ seed: 3 }), us = [];
  for (let i = 0; i < 30; i++) us.push(s.addUnit(['musketeer', 'pikeman', 'hussar'][i % 3], 0, 40 + (i % 6), 110 + ((i / 6) | 0)));
  s.cmd(0, { c: 'move', ids: us.map((u) => u.id), x: 112, z: 50 });
  run(s, 70);
  const near = us.filter((u) => Math.hypot(u.x - 112, u.z - 50) < 12).length;
  assert.ok(near >= 28, `${near}/30 angekommen`);
  assert.ok(us.every((u) => !u.order), 'alle Befehle beendet');
});

test('Kontersystem wirkt bei gleichem Ressourcenwert', () => {
  const duel = (a, b, value = 1800) => {
    const s = passive({ seed: 3 });
    for (const [t, o, x] of [[a, 0, 36], [b, 1, 48]]) {
      const c = Object.values(UNITS[t].cost).reduce((q, v) => q + v, 0), n = Math.round(value / c), ids = [];
      for (let i = 0; i < n; i++) ids.push(s.addUnit(t, o, x + ((i / 8) | 0) * (o ? 1 : -1), 104 + (i % 8)).id);
      s.cmd(o, { c: 'amove', ids, x: 42, z: 108 });
    }
    run(s, 90);
    const left = (o) => s.units.filter((u) => u.owner === o && [a, b].includes(u.type)).length;
    return left(0) > left(1);
  };
  assert.ok(duel('pikeman', 'hussar'), 'Pikenier schlägt Husar');
  assert.ok(duel('skirmisher', 'musketeer'), 'Plänkler schlägt Musketier');
  assert.ok(duel('hussar', 'skirmisher'), 'Husar schlägt Plänkler');
  assert.ok(duel('dragoon', 'hussar'), 'Dragoner schlägt Husar');
  assert.ok(duel('hussar', 'falconet'), 'Husar schlägt Geschütz');
});
