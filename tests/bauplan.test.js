// Der Computergegner nutzt Baupläne und Versetzen: Wohnviertel, Wiederaufbau, Umzug zum Lager.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { viertel, umzugsWunsch, umziehen, geplant, VORAUS } from '../src/sim/bauplan.js';

const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
/** Spieler 1 ist der Computergegner, Spieler 0 bleibt untätig */
const partie = (seed = 7) => { const s = new Sim({ ai: [false, true], civs: ['albion', 'albion'], level: 'normal', seed, rules: { ereignisse: 'aus', treaty: 60 } }), p = s.players[1], ai = s.ais[1]; p.age = 1; p.wood = p.food = p.coin = 4000; p.w.lager.stone = 300; p.w.lager.planks = 200; return { s, p, ai, tc: ai.home() }; };
const haeuser = (s) => s.buildings.filter((b) => b.owner === 1 && b.type === 'house');

test('Ein Viertel: mindestens drei Häuser an einem Feldweg, die Türen zum Weg, nichts überschneidet sich', () => {
  const { s, p, ai, tc } = partie(); assert.equal(viertel(ai, p, tc), true); const H = p.w.plan.filter((q) => q.t === 'house'), W = p.w.plan.filter((q) => q.t === 'weg1'); assert.ok(H.length >= 3 && W.length >= 5, `${H.length} Häuser, ${W.length} Wegstücke`);
  for (const h of H) { for (const o of H) assert.ok(o === h || Math.abs(o.x - h.x) >= 3 || Math.abs(o.z - h.z) >= 3); const w = W.find((q) => Math.abs(q.x - h.x) < 1.6); assert.ok(w && Math.abs(w.z - h.z) < 2.1); assert.equal(w.z > h.z, !h.r, 'die Tür zeigt zum Weg'); }
  assert.ok(geplant(p).has('house')); assert.equal(ai.platz('house', H[0].x, H[0].z), false, 'der Platz ist vergeben');
});
test('Der Gegner plant Viertel von selbst und baut die Häuser daraus', () => {
  const { s, p, ai } = partie(), C = s.cmd.bind(s), Z = {}; s.cmd = (id, c) => { const r = C(id, c); if (id === 1 && r) Z[c.c + (c.type || '')] = (Z[c.c + (c.type || '')] || 0) + 1; return r; }; const orte = new Set(); for (let i = 0; i < 60; i++) { lauf(s, 100); for (const q of p.w.plan || []) if (q.t === 'house') orte.add(`${q.x},${q.z}`); }
  assert.ok(Z.planhouse >= 3, JSON.stringify(Z)); assert.ok(haeuser(s).filter((b) => orte.has(`${b.x},${b.z}`)).length >= 2, 'aus Plänen wurden Häuser'); assert.ok(p.popCap >= p.pop);
});
test('Ein zerstörter Betrieb entsteht an derselben Stelle neu, aber erst wenn die Feinde fort sind', () => {
  const { s, p, ai, tc } = partie(), at = ai.nahe('sawmill', tc.x + 9, tc.z, 14), b = s.addBuilding('sawmill', 1, ...at, true), feind = s.addUnit('musketeer', 0, at[0] + 5, at[1]); lauf(s, 40); s.destroy(b, feind); assert.equal(ai.ruinen.length, 1);
  ai.threat = null; const steht = () => s.buildings.find((q) => q.owner === 1 && q.type === 'sawmill' && q.x === at[0] && q.z === at[1]);
  for (let i = 0; i < 10 && s.ents.has(feind.id); i++) { feind.hp = feind.maxHp = 9999; ai.threat = null; ai.think(); } assert.ok(!p.w.plan?.some((q) => q.t === 'sawmill'), 'der Feind steht noch dort'); s.kill(feind, null); ai.threat = null;
  for (let i = 0; i < 90 && !steht(); i++) { p.wood = Math.max(p.wood, 2000); p.w.lager.stone = 100; lauf(s, 40); } assert.ok(steht(), JSON.stringify([p.w.plan, ai.ruinen])); for (let i = 0; i < 60 && !steht().done; i++) lauf(s, 40); assert.ok(steht().done);
});
test('Ein Betrieb weit vom Lager zieht näher heran, einer am Lager bleibt', () => {
  const { s, p, ai, tc } = partie(); let at = null; for (let r = 24; r < 40 && !at; r++) for (let k = 0; k < 40 && !at; k++) { const q = s.snap('sawmill', tc.x + Math.cos(k / 6.4) * r, tc.z + Math.sin(k / 6.4) * r); if (ai.platz('sawmill', ...q)) at = q; }
  const b = s.addBuilding('sawmill', 1, ...at, true), nah = s.addBuilding('sawmill', 1, ...ai.nahe('sawmill', tc.x, tc.z, 14), true); b.lw = [tc.id, 30]; nah.lw = [tc.id, 6]; const B = [b, nah], w = umzugsWunsch(ai, p, B); assert.equal(w?.[0], b); s.tick = 4000; ai.umzugT = 0; ai.threat = null; const vor = Math.hypot(b.x - tc.x, b.z - tc.z); assert.equal(umziehen(ai, p, B), true);
  const d = Math.hypot(b.x - tc.x, b.z - tc.z); assert.ok(d < vor - 5, `${vor} → ${d}`); assert.equal(b.done, false); assert.equal(umziehen(ai, p, B), false, `Pause von ${VORAUS.pause} Takten`); b.done = true; b.lw = [tc.id, 6]; ai.umzugT = -9999; assert.equal(umzugsWunsch(ai, p, B), null);
});
test('Pläne und Ruinen überstehen das Speichern, der weitere Verlauf ist gleich', () => {
  const { s, ai } = partie(5); lauf(s, 1500); ai.ruinen.push({ t: 'house', x: 1.5, z: 1.5, r: 0 }); const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.deepEqual(r.ais[1].ruinen, ai.ruinen); lauf(s, 1800); lauf(r, 1800);
  const f = (q) => [q.players[1].wood, q.players[1].w.plan, q.buildings.map((b) => [b.id, b.type, b.x, b.z, b.hp]), q.units.length]; assert.deepEqual(f(r), f(s));
});
