// Die Ursachenkette aus dem Auftrag am Stück: Steuern, Unmut, Abwanderung, Streik, weniger Waffen und Rekruten, danach Erholung
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { freieLeute } from '../src/sim/ruestung.js';

const MONAT = 1200;
function stadt() {
  const s = new Sim({ ai: [false], civs: ['albion'], seed: 3, rules: { ereignisse: 'aus' } }), p = s.players[0]; p.age = 2; Object.assign(p, { food: 1500, wood: 3000, coin: 1500 }); for (const r of [...s.res]) if (r.type !== 'deer') s.removeRes(r);
  const c = s.buildings.find((b) => b.type === 'towncenter'), B = {};
  const setze = (t) => { for (let r = 8; r < 45; r++) for (let k = 0; k < 40; k++) { const [x, z] = s.snap(t, c.x + Math.sin(k * 0.157) * r, c.z + Math.cos(k * 0.157) * r); if (s.canPlace(t, x, z, 1)) return (B[t] = s.addBuilding(t, 0, x, z, true)); } throw new Error(t); };
  for (const t of ['house', 'house', 'house', 'house', 'house', 'house', 'house', 'house', 'market', 'chapel', 'tavern', 'well', 'depot', 'granary', 'barracks']) setze(t);
  for (const t of ['farm', 'windmill', 'bakery', 'weaponsmith']) { const b = setze(t); s.cmd(0, { c: 'gather', ids: Array.from({ length: b.def.jobs }, () => s.addUnit('settler', 0, b.x + b.size / 2 + 1, b.z).id), t: b.id }); }
  const monate = (n) => { const w = []; for (let i = 0; i < n * MONAT; i++) { if (i % 200 === 0) p.w.lager.iron = p.w.lager.planks = 40; s.step1(); for (const e of s.events) if (e.e === 'streik') w.push(s.tick); s.events.length = 0; } return w; };
  return { s, p, B, v: () => p.w.stadt, monate, setz: (k, v) => assert.ok(s.cmd(0, { c: 'stadt', k, v })) };
}

test('Hofarbeiter bleiben bei ihrem Hof, auch wenn der Weg ans Haus eng ist', () => {
  const { s, B, monate } = stadt(); monate(6); assert.equal(s.units.filter((u) => u.order?.t === 'gather' && u.order.id === B.farm.id).length, B.farm.def.jobs);
});
test('Ausbeutung und Hunger treiben die Stadt in die Krise, Gegensteuern holt sie zurück', () => {
  const { s, p, B, v, monate, setz } = stadt(); monate(4); const gut = { zuf: v().zuf, n: v().n, leute: freieLeute(s, p) }; assert.ok(gut.zuf > 70 && gut.n > v().raum * 0.9);
  let vor = p.w.lager.swords; monate(1); const waffen = p.w.lager.swords - vor; assert.ok(waffen > 0);
  setz('steuer', 10); setz('ration', 1); monate(4); assert.ok(v().zuf < 45, `Stimmung ${v().zuf}`); assert.ok(v().n < gut.n - 10); assert.ok(freieLeute(s, p) < gut.leute - 10, 'weniger Rekruten');
  p.food = 0; // der Speicher ist leer assert.ok(s.cmd(0, { c: 'werk', b: B.weaponsmith.id, k: 'last', v: 3 })); monate(2); assert.ok(B.weaponsmith.streik, `die Waffenschmiede streikt bei Stimmung ${v().zuf}`); assert.ok(!B.farm.streik, 'die Versorgung arbeitet weiter'); vor = p.w.lager.swords; monate(1); assert.ok(p.w.lager.swords - vor < waffen / 2);
  monate(12); assert.ok(v().n >= v().raum * 0.29, 'ein Kern bleibt auch nach einem Jahr Krise'); assert.ok(p.food < 1);
  setz('steuer', 3); setz('ration', 5); p.food += 1500; monate(8); assert.ok(v().zuf > 70, `Stimmung ${v().zuf}`); assert.ok(v().n > gut.n * 0.9); assert.ok(!B.weaponsmith.streik); vor = p.w.lager.swords; monate(1); assert.ok(p.w.lager.swords > vor || p.w.lager.swords >= p.w.kap - 1);
});
