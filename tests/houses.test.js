import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Geo } from '../src/render/geo.js';
import { house, SHAPES } from '../src/render/houses.js';
import { CIVS } from '../src/sim/data.js';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';

const make = (civ, age, look, id) => { const g = new Geo(), o = house(g, civ, age, look, id), geo = g.build(); return { ...o, geo, key: createHash('md5').update(Buffer.from(geo.attributes.position.array.buffer)).update(Buffer.from(geo.attributes.color.array.buffer)).digest('hex') }; };

test('Kein Wohnhaus gleicht einem anderen, in keinem Zeitalter', () => {
  const seen = new Set(); let n = 0;
  for (const civ in CIVS) for (let age = 0; age < 5; age++) { let last = -1; for (let i = 1; i <= 18; i++) {
    const h = make(civ, age, i, 100 + i * 13), b = h.geo.boundingBox; seen.add(h.key); n++; assert.notEqual(h.shape, last, 'Nachbarn haben verschiedene Grundrisse'); last = h.shape;
    assert.ok(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) < 1.75, `${civ} ${age} Form ${h.shape} ragt heraus: ${JSON.stringify(b)}`); assert.ok(b.max.y > 1.5 && b.max.y < 5, `${age}/${h.shape} Höhe ${b.max.y}`); assert.ok(h.smoke.length); assert.ok(h.geo.attributes.position.array.every(Number.isFinite));
  } }
  assert.equal(seen.size, n); assert.equal(SHAPES, 6);
});
test('Ein Haus behält sein Aussehen, auch nach dem Laden', () => {
  assert.equal(make('albion', 2, 3, 77).key, make('albion', 2, 3, 77).key); const s = new Sim({}); const l = [0, 1, 2].map((i) => s.addBuilding('house', 0, 60.5 + i * 5, 80.5, true)); assert.equal(new Set(l.map((b) => b.look)).size, 3);
  const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); for (const b of l) assert.equal(r.get(b.id).look, b.look); assert.notEqual(r.addBuilding('house', 0, 60.5, 90.5, true).look, l[2].look);
});
