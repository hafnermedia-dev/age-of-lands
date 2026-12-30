// Versetzen und Baupläne
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BUILDINGS } from '../src/sim/data.js';
import { snapshot, restore } from '../src/sim/save.js';
import { VERSETZEN, PLAN, versetzGrund, versetzPlatz, versetzPreis, planGrund, planKosten } from '../src/sim/planung.js';

const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
const partie = (x = {}) => { const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus' }, ...x }), p = s.players[0]; p.wood = p.food = p.coin = 5000; p.w.lager.stone = 500; return { s, p, tc: s.buildings.find((b) => b.owner === 0) }; };
/** nächste freie Plätze am Stadtzentrum */
const plaetze = (s, tc, t, n, ab = 7) => { const L = []; for (let r = ab; r < 30 && L.length < n; r++) for (let a = -r; a <= r && L.length < n; a++) for (const [x, z] of [[a, -r], [a, r]]) { const q = s.snap(t, tc.x + x, tc.z + z); if (L.length < n && s.canPlace(t, ...q) && !L.some((o) => Math.abs(o[0] - q[0]) < 9 && Math.abs(o[1] - q[1]) < 9)) L.push(q); } return L; };

test('Ein versetztes Haus steht am neuen Ort, behält seine Nummer und kostet ein Viertel', () => {
  const { s, p, tc } = partie(), [[x, z], [x1, z1]] = plaetze(s, tc, 'house', 2), b = s.addBuilding('house', 0, x, z, true), cap = p.popCap, look = b.look, holz = p.wood, P = versetzPreis(s, p, b); s.events.length = 0;
  assert.equal(versetzGrund(s, p, b), ''); assert.ok(versetzPlatz(s, b, x + 1, z), 'ein Feld weiter muss trotz eigener Fläche gehen'); assert.equal(s.occ[(z | 0) * 160 + (x | 0)], b.id, 'die Prüfung darf nichts ändern');
  assert.equal(s.cmd(0, { c: 'versetzen', b: b.id, x: x1, z: z1, rot: 1 }), b.id); assert.deepEqual([b.x, b.z, b.rot, b.done, b.look], [x1, z1, 1, false, look]); assert.equal(s.occ[(z | 0) * 160 + (x | 0)], 0); assert.equal(s.occ[(z1 | 0) * 160 + (x1 | 0)], b.id);
  assert.equal(holz - p.wood, P.cost.wood); assert.equal(P.cost.wood, Math.ceil(s.cost(p, 'house').wood * VERSETZEN.anteil)); assert.ok(p.popCap < cap); let xp = 0; for (let i = 0; i < 1500 && !b.done; i++) { xp = p.xp; lauf(s, 1); } assert.ok(p.xp - xp < 1, 'Versetzen bringt keine Erfahrung'); assert.ok(b.done, 'die freien Siedler bauen es wieder auf'); assert.equal(p.popCap, cap);
});
test('Die Belegschaft baut ihren Betrieb selbst wieder auf und arbeitet weiter', () => {
  const { s, p, tc } = partie(), [[x, z], [x1, z1]] = plaetze(s, tc, 'quarry', 2), b = s.addBuilding('quarry', 0, x, z, true), us = s.units.filter((u) => u.owner === 0 && u.type === 'settler').slice(0, 2); s.cmd(0, { c: 'gather', ids: us.map((u) => u.id), t: b.id }); lauf(s, 400); assert.ok(b.workers > 0);
  assert.ok(s.cmd(0, { c: 'versetzen', b: b.id, x: x1, z: z1 })); for (const u of us) assert.deepEqual([u.order.t, u.order.id], ['build', b.id]); lauf(s, 2400); assert.ok(b.done); p.w.lager.stone = 20; assert.equal(b.workers, 2, 'niemand arbeitet mehr'); const n = p.w.lager.stone + (b.aus?.stone || 0); lauf(s, 1200); assert.ok(p.w.lager.stone + (b.aus?.stone || 0) > n, 'liefert nichts');
});
test('Ein Hof nimmt sein Feld mit', () => {
  const { s, tc } = partie(), L = plaetze(s, tc, 'farm', 2, 9), b = s.addBuilding('farm', 0, ...L[0], true); const alt = s.acker.reduce((n, i) => n + (i === b.id), 0); assert.ok(alt > 0);
  assert.ok(s.cmd(0, { c: 'versetzen', b: b.id, x: L[1][0], z: L[1][1] })); assert.ok(b.feld); assert.ok(Math.hypot(b.feld.x - b.x, b.feld.z - b.z) < 12); for (let i = 0; i < s.acker.length; i++) if (s.acker[i] === b.id) assert.ok(Math.hypot((i % 160) - b.x, ((i / 160) | 0) - b.z) < 14); lauf(s, 1800); assert.ok(b.done);
});
test('Mauern, Stadtzentrum, laufende Ausbildung und fremde Gebäude bleiben stehen', () => {
  const { s, p, tc } = partie(), [[x, z]] = plaetze(s, tc, 'house', 1); assert.ok(versetzGrund(s, p, tc)); const w = s.addBuilding('wall', 0, x, z, true); assert.ok(versetzGrund(s, p, w)); const f = s.buildings.find((b) => b.owner === 1); assert.equal(s.cmd(0, { c: 'versetzen', b: f.id, x, z }), false);
  const b = s.addBuilding('barracks', 0, ...plaetze(s, tc, 'barracks', 1, 9)[0], true); b.queue.push({ unit: 'pikeman', n: 1, t: 0, total: 20 }); assert.match(versetzGrund(s, p, b), /Ausbildung/); assert.equal(s.cmd(0, { c: 'versetzen', b: b.id, x: NaN, z }), false);
});
test('Ein Plan kostet nichts und belegt nichts; auf Freigabe entsteht er der Reihe nach', () => {
  const { s, p, tc } = partie(), L = plaetze(s, tc, 'house', 3), holz = p.wood, n = s.buildings.length; for (const [x, z] of L) assert.equal(s.cmd(0, { c: 'plan', type: 'house', x, z, rot: 1 }), 1);
  assert.equal(s.cmd(0, { c: 'plan', type: 'house', x: L[0][0] + 1, z: L[0][1] }), false, 'Pläne dürfen sich nicht überlappen'); assert.equal(p.wood, holz); assert.ok(s.canPlace('house', ...L[0])); assert.equal(planKosten(s, p).wood, 3 * s.cost(p, 'house').wood);
  lauf(s, 60); assert.equal(s.buildings.length, n, 'ohne Freigabe entsteht nichts'); assert.ok(s.cmd(0, { c: 'planbau', an: true })); lauf(s, 3000); const H = s.buildings.filter((b) => b.owner === 0 && b.type === 'house'); assert.equal(H.length, 3); assert.ok(H.every((b) => b.done && b.rot === 1)); assert.equal(p.w.plan.length, 0); assert.equal(p.w.planan, false);
});
test('Fehlen die Mittel, wartet die Reihe; fehlt das Zeitalter, wird übersprungen', () => {
  const { s, p, tc } = partie(), L = plaetze(s, tc, 'house', 2), spaet = Object.keys(BUILDINGS).find((t) => BUILDINGS[t].age === 3 && !BUILDINGS[t].wall && !BUILDINGS[t].kueste && !BUILDINGS[t].post && !BUILDINGS[t].feld), [q] = plaetze(s, tc, spaet, 1, 14); p.wood = 0;
  assert.ok(s.cmd(0, { c: 'plan', type: spaet, x: q[0], z: q[1] })); for (const [x, z] of L) s.cmd(0, { c: 'plan', type: 'house', x, z }); assert.equal(planGrund(s, p, p.w.plan[0]), 'zeitalter'); assert.equal(planGrund(s, p, p.w.plan[1]), 'kosten');
  s.cmd(0, { c: 'planbau', an: true }); lauf(s, 100); assert.equal(p.w.plan.length, 3); p.wood = 2000; lauf(s, 40); assert.deepEqual(p.w.plan.map((e) => e.t), [spaet]); assert.ok(s.cmd(0, { c: 'planweg', i: p.w.plan[0].i })); assert.equal(p.w.plan.length, 0);
});
test('Mauern und Straßen lassen sich als Linie planen, der Stand übersteht das Speichern', () => {
  const { s, p, tc } = partie(); p.age = 2; const [[x, z]] = plaetze(s, tc, 'barracks', 1, 9); const m = s.cmd(0, { c: 'plan', type: 'wall', x: x - 2, z, x1: x + 2, z1: z }), w = s.cmd(0, { c: 'plan', type: 'weg1', x: x - 2, z: z + 2, x1: x + 2, z1: z + 2 }); assert.equal(m, 5); assert.ok(w >= 4);
  const r = restore(JSON.parse(JSON.stringify(snapshot(s)))), q = r.players[0]; assert.equal(q.w.plan.length, m + w); r.cmd(0, { c: 'planbau', an: true }); lauf(r, 2000); assert.equal(q.w.plan.length, 0); assert.equal(r.buildings.filter((b) => b.type === 'wall' && b.done).length, 5); assert.equal(r.weg.reduce((n, a) => n + (a > 0), 0), w);
});
test('Unsinnige Eingaben und zu viele Pläne werden abgewiesen', () => {
  const { s, p } = partie({}); for (const c of [{ type: 'nix', x: 5, z: 5 }, { type: 'house' }, { type: 'towncenter', x: 40, z: 40 }, { type: 'wall', x: 40, z: 40 }, { type: 'constructor', x: 40, z: 40 }]) assert.equal(s.cmd(0, { c: 'plan', ...c }), false); assert.equal(s.cmd(0, { c: 'planweg', i: 3 }), false); assert.equal(s.cmd(0, { c: 'planbau', an: true }), false);
  p.w.plan = Array.from({ length: PLAN.hoechstens }, (_, i) => ({ i, t: 'house', x: 1, z: 1 })); assert.equal(s.cmd(0, { c: 'plan', type: 'house', x: 60, z: 60 }), false);
});
