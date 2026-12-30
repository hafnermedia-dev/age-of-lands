import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { blenderModell, holeBau, hausArt, FORMEN } from '../src/render/gebaeude.js';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';

globalThis.fetch = async (u) => new Response(readFileSync(new URL(`../public${u}`, import.meta.url)));
const bau = (e, look, id) => blenderModell('house', e, { look, id });

test('Ohne geladene Datei wartet ein Haus, danach zeigt es die nächstliegende Bauart', async () => {
  const a = bau(3, 1, 1); assert.ok(a.warte && !a.blender); await a.warte; const b = bau(3, 1, 1); assert.ok(b.blender && !b.warte); const c = bau(1, 1, 1); assert.ok(c.warte && c.blender, 'Haus aus dem vierten Zeitalter springt ein'); await c.warte;
});
test('Kein Wohnhaus gleicht einem anderen, in keinem Zeitalter', async () => {
  await Promise.all([0, 1, 2, 3, 4].map((e) => holeBau(`house${e}`))); assert.equal(FORMEN, 6); const alle = new Set(); let n = 0;
  for (let e = 0; e < 5; e++) { let last = null; const formen = new Set(); for (let i = 1; i <= 60; i++) {
    const h = bau(e, i, 100 + i * 13), B = h.geo.boundingBox, [sx, sy, sz] = h.mass, w = `${e}/${h.stil}`; assert.notEqual(h.stil, last, 'Nachbarn haben verschiedene Grundrisse'); last = h.stil; formen.add(h.stil); n++; alle.add(JSON.stringify([h.stil, h.mass, h.farbe]));
    assert.ok(Math.max(-B.min.x, B.max.x) * Math.abs(sx) < 1.85 && Math.max(-B.min.z, B.max.z) * sz < 1.85, `${w} ragt heraus: ${JSON.stringify(B)}`); assert.ok(B.max.y * sy > 1.5 && B.max.y * sy < 5.2, `${w} Höhe ${B.max.y}`); assert.ok(h.smoke.length, w); for (const p of h.smoke) assert.ok(Math.abs(p[0]) < 1.6 && p[1] > 1, w);
  } assert.equal(formen.size, FORMEN); }
  assert.equal(alle.size, n);
});
test('Ein Haus behält sein Aussehen, auch nach dem Laden', () => {
  assert.deepEqual(hausArt(2, 3, 77), hausArt(2, 3, 77)); const s = new Sim({}); const l = [0, 1, 2].map((i) => s.addBuilding('house', 0, 60.5 + i * 5, 80.5, true)); assert.equal(new Set(l.map((b) => b.look)).size, 3);
  const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); for (const b of l) assert.equal(r.get(b.id).look, b.look); assert.notEqual(r.addBuilding('house', 0, 60.5, 90.5, true).look, l[2].look);
});
test('Gespiegelte Gebäude nehmen Rauch, Fahne und Garten mit', async () => {
  await Promise.all(['mill', 'plantation', 'post', 'towncenter'].map(holeBau)); const [a, b] = [2, 3].map((id) => blenderModell('mill', 2, { id }));
  assert.equal(b.mass[0], -a.mass[0]); assert.ok(a.garten.length > 3); a.garten.forEach((f, i) => assert.equal(b.garten[i][1], -f[1])); const [c, d] = [2, 3].map((id) => blenderModell('post', 1, { id })); assert.equal(d.smoke[0][0], -c.smoke[0][0]); assert.equal(d.flag[0], -c.flag[0]);
  assert.equal(blenderModell('towncenter', 1, { id: 3 }).mass[0], 1); assert.ok(blenderModell('towncenter', 1, { id: 3 }).flag);
});
test('Der Aufstieg ändert das Haus in jedem Zeitalter, und jedes Zeitalter ändert den Grundriss', async () => {
  await Promise.all([0, 1, 2, 3, 4].map((e) => holeBau(`house${e}`))); const h = (age, st) => blenderModell('house', age, { look: 5, id: 9, st });
  for (let age = 0; age < 5; age++) { const L = [...Array(age + 1).keys()].map((st) => h(age, st).geo); assert.equal(new Set(L).size, age + 1); if (age) assert.notEqual(h(age, 0).stil, h(age - 1, 0).stil); }
});
