import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { MONO } from '../src/sim/data.js';

const run = (s, sec, ev) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); ev?.push(...s.events); s.events.length = 0; } };
const fresh = (o) => new Sim({ ai: [false, false], start: 'reich', seed: 3, ...o });
const flat = (s) => { const q = s.sites[0]; return [q.x, q.z]; };

test('Handelsplätze: vier je Karte, gespiegelt und zu Fuß erreichbar', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const s = fresh({ seed }), N = 160, seen = new Uint8Array(N * N), st = [128 * N + 37]; s.path.who = 0; assert.equal(s.sites.length, 4, `Karte ${seed}`);
    while (st.length) { const i = st.pop(); for (const o of [1, -1, N, -N]) if (!seen[i + o] && s.path.free(i + o)) { seen[i + o] = 1; st.push(i + o); } }
    for (const q of s.sites) { assert.ok(s.canPlace('post', q.x, q.z)); assert.ok(seen[(q.z | 0) * N + (q.x | 0)], `Karte ${seed} unerreichbar`); assert.ok(s.sites.some((r) => r.x === N - q.x && r.z === N - q.z)); }
  }
});

test('Handelsposten nur auf Plätzen, mit wählbarem Ertrag', () => {
  const s = fresh(), p = s.players[0], q = s.sites[0], ids = [s.addUnit('settler', 0, q.x, q.z + 4).id];
  assert.equal(s.cmd(0, { c: 'build', ids, type: 'post', x: q.x + 9, z: q.z }), false); assert.equal(s.canPlace('house', q.x, q.z), false, 'Platz bleibt frei');
  const id = s.cmd(0, { c: 'build', ids, type: 'post', x: q.x + 1.7, z: q.z - 1 }); assert.ok(id); run(s, 40); const b = s.get(id); assert.ok(b.done); assert.equal(b.x, q.x);
  s.cmd(0, { c: 'stop', ids }); assert.equal(s.cmd(1, { c: 'post', b: id, res: 'coin' }), false); assert.ok(s.cmd(0, { c: 'post', b: id, res: 'coin' })); const c = p.coin; run(s, 10); assert.ok(Math.abs(p.coin - c - 15) < 0.5);
});

test('Handelsmonopol läuft ab, bricht ab und entscheidet die Partie', () => {
  const s = fresh(), ev = [], b = s.sites.slice(0, 3).map((q) => s.addBuilding('post', 0, q.x, q.z, true));
  run(s, 3); assert.equal(s.mono, null, 'erst ab der Festungszeit'); s.players[0].age = MONO.age; run(s, 3, ev); assert.equal(s.mono.p, 0);
  s.destroy(b[0], null); run(s, 2, ev); assert.equal(s.mono, null); assert.deepEqual(ev.filter((e) => e.e === 'mono').map((e) => e.on), [true, false]);
  s.addBuilding('post', 0, s.sites[0].x, s.sites[0].z, true); run(s, MONO.time + 3); assert.equal(s.over.winner, 0); assert.equal(s.over.how, 'mono');
});

test('Feldscher heilt, folgt Verwundeten und kämpft nicht', () => {
  const s = fresh(), [x, z] = flat(s), m = s.addUnit('medic', 0, x, z), u = s.addUnit('musketeer', 0, x + 10, z), foe = s.addUnit('settler', 1, x - 3, z); u.hp = 40; foe.hp = 40;
  run(s, 20); assert.equal(u.hp, u.maxHp); assert.ok(foe.hp <= 40, 'Feinde werden nicht geheilt'); assert.ok(!m.eng);
  const f2 = s.addUnit('settler', 1, x - 9, z); s.cmd(0, { c: 'smart', ids: [m.id], t: f2.id, x: f2.x, z: f2.z }); assert.equal(m.order.t, 'move');
});

test('Grenadier trifft Gruppen, Armbrust kontert schwere Infanterie', () => {
  const s = fresh(), [x, z] = flat(s), g = s.addUnit('grenadier', 0, x, z), t = [0, 1, 2].map((i) => s.addUnit('pikeman', 1, x + 5 + i * 0.7, z)); for (const u of t) { u.def = { ...u.def, m: null, s: null }; }
  s.cmd(0, { c: 'attack', ids: [g.id], t: t[1].id }); run(s, 3); assert.ok(t.filter((u) => u.hp < u.maxHp).length >= 2, 'Flächenschaden');
  const duel = (a, na, b, nb) => { const q = fresh(), [X, Z] = flat(q), A = Array.from({ length: na }, (_, i) => q.addUnit(a, 0, X - 6, Z - 3 + i * 0.8)), B = Array.from({ length: nb }, (_, i) => q.addUnit(b, 1, X + 6, Z - 3 + i * 0.8)); q.cmd(0, { c: 'amove', ids: A.map((u) => u.id), x: X + 6, z: Z }); q.cmd(1, { c: 'amove', ids: B.map((u) => u.id), x: X - 6, z: Z }); run(q, 90); const h = (l) => l.reduce((v, u) => v + Math.max(0, u.hp) / u.maxHp, 0) / l.length; return h(A) - h(B); };
  const r = { pike: duel('crossbow', 10, 'pikeman', 10), huss: duel('crossbow', 10, 'hussar', 4), xmusk: duel('crossbow', 12, 'musketeer', 10), musk: duel('grenadier', 6, 'musketeer', 10), muskH: duel('grenadier', 6, 'hussar', 5) }; console.log('Duelle', Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
  assert.ok(r.pike > 0); assert.ok(r.huss < 0);
});
