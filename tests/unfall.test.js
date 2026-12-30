// Arbeitsunfälle: Gefahr, Weg zum Arzt, Rückkehr an den Platz, Schalter und Spielstand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { verletze, gefahr, unfaelle, UNFALL } from '../src/sim/unfall.js';
import { werkPlan } from '../src/sim/arbeit.js';

const welt = (rules = { sandbox: true }) => { const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', start: 'reich', seed: 7, rules: { ...rules, ereignisse: 'aus' } }); return s; };
/** Baut fertig neben das Stadtzentrum */
function setz(s, type, r0 = 6) {
  const tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter'); for (let r = r0; r < 40; r++) for (let i = 0; i < 32; i++) { const [x, z] = s.snap(type, tc.x + Math.cos(i / 5.09) * r, tc.z + Math.sin(i / 5.09) * r); if (s.canPlace(type, x, z, 0)) return s.addBuilding(type, 0, x, z, true); } throw new Error(type);
}
function betrieb(s) {
  const b = setz(s, 'sawmill'), L = s.units.filter((u) => u.owner === 0 && u.type === 'settler').slice(0, b.def.jobs); assert.ok(L.length); s.cmd(0, { c: 'gather', ids: L.map((u) => u.id), t: b.id }); for (let i = 0; i < 1200 && b.workers < L.length; i++) { b.ein = { wood: 60 }; s.step1(); } assert.equal(b.workers, L.length); return [b, L];
}
const laeuft = (s, u) => { let n = 0; while (u.wund && n++ < 4000) s.step1(); return n / 20; };

test('Ein Verletzter geht nach Hause, genest und kehrt an seinen Platz zurück', () => {
  const s = welt(), [b, L] = betrieb(s), u = L[0]; s.events.length = 0; verletze(s, s.players[0], b, u); assert.equal(u.anim, 'sturz'); assert.ok(u.hp < u.maxHp * 0.5); assert.ok(s.events.some((e) => e.e === 'unfall' && e.p === 0 && e.b === b.id)); assert.equal(unfaelle(s, s.players[0]), 1);
  for (let i = 0; i < 5; i++) s.step1(); assert.equal(b.workers, L.length - 1, 'der Platz ist frei'); const t = laeuft(s, u); assert.ok(t > UNFALL.ohne && t < UNFALL.ohne + 40, `${t} s`); assert.ok(u.hp > u.maxHp * 0.95); assert.equal(u.order.id, b.id);
  for (let i = 0; i < 900 && b.workers < L.length; i++) { b.ein = { wood: 60 }; s.step1(); } assert.equal(b.workers, L.length, 'er arbeitet wieder');
});
test('Mit Apotheke in der Nähe geht es schneller', () => {
  const s = welt(), [b, L] = betrieb(s); setz(s, 'pharmacy'); verletze(s, s.players[0], b, L[0]); assert.ok(L[0].wund.arzt); const t = laeuft(s, L[0]); assert.ok(t < UNFALL.ohne, `${t} s`);
});
test('Befehle an Verletzte gelten nach der Genesung', () => {
  const s = welt(), [b, L] = betrieb(s), u = L[0]; verletze(s, s.players[0], b, u); s.cmd(0, { c: 'move', ids: [u.id], x: u.x + 4, z: u.z + 3 }); for (let i = 0; i < 40; i++) s.step1(); assert.ok(u.wund); assert.equal(u.anim, 'sturz'); laeuft(s, u); assert.equal(u.order?.t, 'move');
});
test('Überstunden und Erschöpfung erhöhen die Gefahr, Computergegner nehmen Rücksicht', () => {
  const b = { def: { kat: 'handwerk', jobs: 3 }, last: 2, muede: 0 }; assert.equal(gefahr(b), 1); assert.ok(gefahr({ ...b, last: 4, muede: 1 }) > 6); assert.ok(gefahr({ ...b, last: 0 }) < 0.5); assert.ok(gefahr({ ...b, def: { kat: 'industrie' } }) > gefahr({ ...b, def: { kat: 'essen' } }));
  const B = [{ id: 4, type: 'sawmill', last: 2, vorrang: 1, muede: 0, def: { kat: 'handwerk', jobs: 3, aus: { planks: 5 } } }], p = (wunde) => ({ w: { lager: {}, kap: 200, wunde } }); assert.equal(werkPlan(p(0), B, { planks: 1 }, 70).v, 3); assert.equal(werkPlan(p(4), B, { planks: 1 }, 70), null);
});
test('Ausgeschaltet verletzt sich niemand, und Verletzte sind sofort gesund', () => {
  const s = welt(), [b, L] = betrieb(s); verletze(s, s.players[0], b, L[0]); s.cmd(0, { c: 'sb', do: 'set', k: 'unfaelle', v: false }); s.step1(); assert.ok(!L[0].wund); b.last = 4; b.muede = 1; s.events.length = 0; for (let i = 0; i < 6000; i++) { b.ein = { wood: 60 }; s.step1(); } assert.ok(!s.events.some((e) => e.e === 'unfall'));
});
test('Verletzte überstehen das Speichern, der weitere Verlauf ist gleich', () => {
  const s = welt(), [b, L] = betrieb(s); verletze(s, s.players[0], b, L[0]); for (let i = 0; i < 100; i++) s.step1(); const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); for (let i = 0; i < 1500; i++) { s.step1(); r.step1(); } const f = (q) => q.units.map((u) => [u.id, u.x, u.z, u.hp, u.wund?.bis]); assert.deepEqual(f(r), f(s));
});
