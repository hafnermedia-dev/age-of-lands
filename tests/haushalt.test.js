import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { UNITS } from '../src/sim/data.js';
import { snapshot, restore } from '../src/sim/save.js';
import { landestelle, land } from '../src/sim/landung.js';
import { HAUSHALT, siedlerZuerst, ueberlegen, streifzug, haushalt } from '../src/sim/haushalt.js';
import { wunsch } from '../src/sim/planer.js';
import { seePlan } from '../src/sim/seeplan.js';

const welt = (x = {}) => { const s = new Sim({ ai: [false, true], civs: ['albion', 'sahran'], level: 'hard', seed: 3, rules: { ereignisse: 'aus', ...x } }); s.fog = false; return s; };
const teile = (s) => { const a = s.ais[1], p = s.players[1], tc = a.home(), B = () => s.buildings.filter((b) => b.owner === 1 && !b.cells), S = () => s.units.filter((u) => u.owner === 1 && u.type === 'settler'); return { a, p, tc, B, S }; };
const mitschrift = (s) => { const L = [], f = s.cmd.bind(s); s.cmd = (p, c) => { const r = f(p, c); if (p === 1 && r) L.push(c); return r; }; return L; };

test('Siedler ernten auch schräg neben einem Beerenstrauch (Karte 12 stand früher still)', () => {
  const s = new Sim({ ai: [true, true], civs: ['albion', 'albion'], level: 'hard', seed: 12 }); for (let i = 0; i < 2400; i++) { s.step1(); s.events.length = 0; }
  const [a, b] = s.players.map((p) => p.stats.gathered); assert.ok(a > 700 && a > b * 0.6, `${a} gegen ${b}`);
});
test('Der Gegner kauft bei Hunger Nahrung und tauscht vor dem Aufstieg das Fehlende ein', () => {
  const s = welt(), { a, p, tc, B, S } = teile(s), L = mitschrift(s); s.addBuilding('market', 1, tc.x + 9, tc.z, true); a.n = 3; p.food = 20; p.coin = 900; p.wood = 500;
  haushalt(a, p, tc, S(), B(), false, () => ({})); assert.deepEqual(L.pop(), { c: 'trade', res: 'food', buy: true }); assert.equal(p.food, 120);
  p.age = 1; p.food = 1700; p.coin = 700; haushalt(a, p, tc, S(), B(), true, () => ({})); assert.deepEqual(L.pop(), { c: 'trade', res: 'food' });
  p.food = 1100; p.coin = 1400; haushalt(a, p, tc, S(), B(), true, () => ({})); assert.deepEqual(L.pop(), { c: 'trade', res: 'food', buy: true });
});
test('Volle Lager verkauft er, gebrauchte Waren und Steine behält er', () => {
  const s = welt(), { a, p, tc, B, S } = teile(s), L = mitschrift(s); s.addBuilding('market', 1, tc.x + 9, tc.z, true); a.n = 7; p.w.lager.grapes = p.w.kap; p.w.lager.stone = p.w.kap; const c = p.coin;
  haushalt(a, p, tc, S(), B(), false, () => ({ grapes: 0.5 })); assert.equal(L.length, 0); haushalt(a, p, tc, S(), B(), false, () => ({})); assert.equal(L[0].g, 'grapes'); assert.ok(p.coin > c);
});
test('Er bessert beschädigte Gebäude aus', () => {
  const s = welt(), { a, p, tc, B, S } = teile(s), h = s.addBuilding('house', 1, tc.x + 9, tc.z, true); h.hp = h.maxHp * 0.4; a.n = 6; haushalt(a, p, tc, S(), B(), false, () => ({})); assert.equal(S().filter((u) => u.order?.t === 'build' && u.order.id === h.id).length, 2);
});
test('Fehlt die Vorstufe eines dringenden Betriebs, wird sie zuerst gewünscht', () => {
  const s = welt(), { a, p, tc } = teile(s); p.age = 2; let k = 0; for (const t of ['farm', 'sheep', 'spinner']) s.addBuilding(t, 1, tc.x + 10, tc.z - 12 + 7 * k++, true);
  assert.equal(wunsch(s, p, teile(s).B(), { uniforms: 1 }, 99, a.zu, 99), 'weaver'); s.addBuilding('weaver', 1, tc.x - 10, tc.z, true); assert.equal(wunsch(s, p, teile(s).B(), { uniforms: 1 }, 99, a.zu, 99), 'uniformer');
});
test('Wenig Siedler: Nahrung geht zuerst in neue Siedler, aber nie ohne Grundheer', () => {
  const p = { food: 300, age: 1 }; assert.ok(siedlerZuerst(p, 10, 30, HAUSHALT.heer[1])); assert.ok(!siedlerZuerst(p, 10, 30, 2)); assert.ok(!siedlerZuerst(p, 28, 30, 20)); assert.ok(!siedlerZuerst({ food: 900, age: 1 }, 10, 30, 20));
});
test('Angriff nur mit genug Kraft, Streifzug nur mit Heer daheim; beides übersteht das Speichern', () => {
  const s = welt(), { a, tc } = teile(s), o = s.buildings.find((b) => b.owner === 0), add = (t, w, n, x) => Array.from({ length: n }, (_, i) => s.addUnit(t, w, x.x + 6 + (i % 5), x.z + 6 + ((i / 5) | 0))), R = add('hussar', 1, 6, tc), F = add('musketeer', 0, 18, o), foe = () => s.units.filter((u) => u.owner === 0 && !u.def.tags.includes('civil'));
  assert.ok(!ueberlegen(a, R, foe())); const M = add('musketeer', 1, 22, tc); assert.ok(ueberlegen(a, [...R, ...M], foe()));
  const z = s.units.find((u) => u.owner === 0 && u.type === 'settler'); z.x = 80; z.z = 80; a.waves = 1; s.addUnit('hussar', 1, 84, 80); a.blick.schau(); /* er muss den Siedler sehen */ streifzug(a, R, 500, tc); assert.equal(a.streif.size, 0); streifzug(a, [...R, ...M], 500, tc); assert.equal(a.streif.size, 6); assert.ok(R.every((u) => u.order?.t === 'amove'));
  const n = restore(snapshot(s)); assert.deepEqual([...n.ais[1].streif], [...a.streif]); assert.equal(n.ais[1].streifEnde, a.streifEnde); assert.ok(F.length);
});
test('Fregatten geben beladenen Truppentransporten Geleit', () => {
  const s = welt({ land: 'inseln' }), { a, p, tc, B, S } = teile(s), e = landestelle(s, tc.x, tc.z, land(s, tc.x, tc.z)), T = s.addUnit('transporter', 1, e.sx, e.sz), f = s.addUnit('fregatte', 1, e.sx, e.sz), m = s.addUnit('musketeer', 1, tc.x + 6, tc.z + 6);
  s.units.splice(s.units.indexOf(m), 1); s.ents.delete(m.id); T.inside = [m]; const o = s.buildings.find((b) => b.owner === 0); assert.ok(s.cmd(1, { c: 'landen', ids: [T.id], x: o.x, z: o.z, am: 1 })); a.n = 4; seePlan(a, p, tc, S(), B(), false);
  assert.equal(f.order?.t, 'amove'); assert.ok(Math.hypot(f.order.x - T.order.x, f.order.z - T.order.z) < 8); assert.ok(UNITS.fregatte);
});
