import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { UNITS, BUILDINGS, RES } from '../src/sim/data.js';
import { WAREN, NEU } from '../src/sim/bau.js';
import { AUSRUESTUNG, ZUKAUF, ruestplan, freieLeute } from '../src/sim/ruestung.js';
import { snapshot, restore } from '../src/sim/save.js';

const run = (s, sek) => { for (let i = 0; i < sek * 20; i++) { s.step1(); s.events.length = 0; } };
function welt(x = {}) {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'nordmark'], seed: 7, ...x }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter'); p.age = 2; p.popCap = 100; p.food = p.wood = p.coin = 5000;
  for (const r of [...s.res]) if (r.type !== 'deer') s.removeRes(r);
  const setze = (t) => { for (let r = 7; r < 40; r++) for (let k = 0; k < 40; k++) { const [a, b] = s.snap(t, tc.x + Math.sin(k * 0.157) * r, tc.z + Math.cos(k * 0.157) * r); if (s.canPlace(t, a, b, 1)) return s.addBuilding(t, 0, a, b, true); } throw new Error('kein Platz für ' + t); };
  return { s, p, tc, setze };
}

test('Jede ausbildbare Truppe hat Ausrüstung, jede Waffe eine Werkstatt, und kein Zukauf kostet mehr als die Truppe', () => {
  const truppen = new Set(Object.values(BUILDINGS).flatMap((b) => b.trains || []).filter((t) => !UNITS[t].tags.includes('civil')));
  for (const t of truppen) { assert.ok(AUSRUESTUNG[t], t); const sum = {}; for (const g in AUSRUESTUNG[t]) { assert.ok(WAREN[g] && ZUKAUF[g], g); assert.ok(Object.values(NEU).some((d) => d.aus?.[g]), 'keine Werkstatt für ' + g); for (const r in ZUKAUF[g]) sum[r] = (sum[r] || 0) + ZUKAUF[g][r] * AUSRUESTUNG[t][g]; } for (const r of RES) assert.ok((sum[r] || 0) <= (UNITS[t].cost[r] || 0), `${t}: ${r}`); }
});

test('Vorhandene Ausrüstung wird entnommen und senkt den Preis, Abbruch gibt alles zurück', () => {
  const { s, p, setze } = welt(), b = setze('barracks'); run(s, 2); assert.deepEqual(ruestplan(s, p, 'musketeer').cost, s.cost(p, 'musketeer'), 'ohne Lager der alte Preis');
  Object.assign(p.w.lager, { muskets: 2, ammo: 5, uniforms: 2 }); const vor = [p.food, p.coin, p.w.stadt.n], frei = freieLeute(s, p); assert.ok(frei >= 1);
  assert.ok(s.cmd(0, { c: 'train', b: b.id, type: 'musketeer', n: 3 })); const q = b.queue[0]; assert.equal(q.n, 3); assert.deepEqual(q.ruest, { muskets: 2, ammo: 3, uniforms: 2 }); assert.equal(p.w.lager.muskets, 0); assert.equal(p.w.lager.ammo, 2);
  assert.equal(vor[1] - p.coin, 14 + 8, 'nur der dritte Mann braucht Zukauf'); assert.equal(q.mann, Math.min(3, frei)); assert.ok(Math.abs(vor[2] - p.w.stadt.n - q.mann) < 1e-6);
  const t = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.deepEqual(t.get(b.id).queue[0], q);
  assert.ok(s.cmd(0, { c: 'cancel', b: b.id, i: 0 })); assert.equal(p.food, vor[0]); assert.equal(p.coin, vor[1]); assert.ok(Math.abs(p.w.stadt.n - vor[2]) < 1e-6); assert.equal(p.w.lager.muskets, 2); assert.equal(p.w.lager.ammo, 5);
});

test('Nur eigene Ausrüstung: Die Kaserne wartet auf die Werkstatt', () => {
  const { s, p, setze } = welt(), b = setze('barracks'); run(s, 2); s.cmd(0, { c: 'ruestung', v: 1 }); assert.ok(!s.cmd(0, { c: 'train', b: b.id, type: 'pikeman', n: 1 }));
  p.w.lager.pikes = p.w.lager.armor = 1; assert.ok(s.cmd(0, { c: 'train', b: b.id, type: 'pikeman', n: 5 })); assert.equal(b.queue[0].n, 1, 'mehr Ausrüstung ist nicht da');
});

test('Eine leere Stadt stellt Söldner, die länger brauchen; der Kern der Bevölkerung bleibt', () => {
  const { s, p, setze } = welt(), b = setze('barracks'); run(s, 2); const frei = freieLeute(s, p), n = p.w.stadt.n;
  for (let i = 0; i < 4; i++) s.cmd(0, { c: 'train', b: b.id, type: 'musketeer', n: 5 }); const mann = b.queue.reduce((a, q) => a + (q.mann || 0), 0); assert.equal(mann, frei); assert.ok(Math.abs(n - mann - p.w.stadt.n) < 1e-6); assert.ok(p.w.stadt.n >= 5);
  const letzte = b.queue.at(-1); assert.ok(letzte.fremde); assert.ok(Math.abs(letzte.total / s.trainTime(p, 'musketeer') - 1.15) < 1e-9);
});

test('Entlassen bringt Ausrüstung und Einwohner zurück, aber nur bei der Kaserne und nicht im Gefecht', () => {
  const { s, p, setze } = welt(), b = setze('stable'); setze('house'); run(s, 3); const u = s.addUnit('hussar', 0, b.x + 3, b.z + 3), n = p.w.stadt.n, pop = p.pop;
  u.eng = 1; assert.ok(!s.cmd(0, { c: 'entlassen', ids: [u.id] })); u.eng = 0; assert.ok(s.cmd(0, { c: 'entlassen', ids: [u.id, u.id] })); assert.deepEqual([p.w.lager.horses, p.w.lager.swords, p.w.lager.uniforms], [1, 1, 1]); assert.equal(p.pop, pop - 2); assert.ok(Math.abs(p.w.stadt.n - n - 1) < 1e-6); assert.ok(!s.get(u.id));
  const w = s.addUnit('hussar', 0, 80, 80); w.x = 80; w.z = 80; assert.ok(!s.cmd(0, { c: 'entlassen', ids: [w.id] }), 'fern der Heimat'); assert.ok(!s.cmd(1, { c: 'entlassen', ids: [w.id] }), 'fremde Einheit');
});

test('In der Sandbox abschaltbar', () => {
  const { s, p, setze } = welt({ mode: 'sandbox' }); if (!s.sb) return assert.fail('keine Sandbox'); const b = setze('barracks'); run(s, 2); s.sb.free = 0; s.sb.ruestung = false; p.w.lager.muskets = 9; s.cmd(0, { c: 'train', b: b.id, type: 'musketeer', n: 1 }); assert.equal(p.w.lager.muskets, 9);
});
