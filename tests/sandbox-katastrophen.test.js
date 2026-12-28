import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { DISASTERS, sandboxOptions } from '../src/sim/sandbox.js';
import { snapshot, restore } from '../src/sim/save.js';

const world = (sub) => new Sim(sandboxOptions({ sub }));
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) { s.step1(); s.events.length = 0; } };
const sb = (s, c) => s.cmd(0, { c: 'sb', ...c }), json = (s) => JSON.parse(JSON.stringify(snapshot(s)));

test('Katastrophen und Feuer richten Schaden an, die Flut zieht wieder ab', () => {
  for (const k of ['blitz', 'explosion', 'feuer', 'meteor', 'meteorschauer', 'erdbeben']) { const s = world('disaster'), b = s.buildings.find((q) => q.owner === 1), hp = () => s.buildings.reduce((a, q) => a + q.hp, 0) + s.units.reduce((a, u) => a + u.hp, 0); sb(s, { do: 'aiall', v: { on: false } }); const h = hp(); assert.ok(sb(s, { do: 'disaster', k, x: b.x, z: b.z, r: 8 })); run(s, 14); assert.ok(hp() < h, k); }
  const s = world('disaster'), h = s.map.h.slice(); sb(s, { do: 'disaster', k: 'flut', x: 80, z: 80 }); run(s, 8); assert.ok(s.map.h[80 * 161 + 80] < h[80 * 161 + 80] - 0.8); const mid = restore(json(s)); run(s, 32); run(mid, 32); assert.deepEqual(json(mid).map, json(s).map); let d = 0; for (let i = 0; i < h.length; i++) d = Math.max(d, Math.abs(h[i] - s.map.h[i])); assert.ok(d < 0.001, `Rest ${d}`);
  const f = world('creator'); sb(f, { do: 'nature', type: 'tree', x: 80, z: 80, r: 8, k: 0.8 }); const n = f.res.length; sb(f, { do: 'set', k: 'weather', v: 'duerre' }); sb(f, { do: 'disaster', k: 'feuer', x: 80, z: 80, r: 2 }); run(f, 60); assert.ok(f.res.length < n * 0.5, `${f.res.length} von ${n}`); assert.ok(Object.keys(DISASTERS).length === 7);
});
