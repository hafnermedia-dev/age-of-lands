import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { snapshot, restore } from '../src/sim/save.js';
import { SYSTEME, gilt } from '../src/sim/schalter.js';
import { handle, preisVon } from '../src/sim/wirtschaft.js';
import { ruestplan } from '../src/sim/ruestung.js';

/** Sandkasten ohne Vergünstigungen, k: abgeschaltete Systeme */
const welt = (...k) => { const s = new Sim(sandboxOptions({ sub: 'creative', sides: 1, seed: 3 })), set = (q, v) => assert.ok(s.cmd(0, { c: 'sb', do: 'set', k: q, v })); for (const q of ['free', 'build', 'train', 'tech', 'unlock']) set(q, 0); set('noPop', false); set('ereignisse', false); for (const q of k) set(q, false); return s; };
const tc = (s) => s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter');
const lauf = (s, sek) => { for (let i = 0; i < sek * 20; i++) { s.step1(); s.events.length = 0; } };
const haus = (s, t, x, z) => { const c = tc(s); return s.addBuilding(t, 0, c.x + x, c.z + z, true); };
const setze = (s, t) => { const c = tc(s); for (let r = 9; r < 45; r++) for (let k = 0; k < 40; k++) { const [x, z] = s.snap(t, c.x + Math.sin(k * 0.157) * r, c.z + Math.cos(k * 0.157) * r); if (s.canPlace(t, x, z, 1)) return s.addBuilding(t, 0, x, z, true); } };
const leute = (s, b) => s.cmd(0, { c: 'gather', ids: Array.from({ length: b.def.jobs }, () => s.addUnit('settler', 0, b.x + b.size / 2 + 1, b.z).id), t: b.id });
const stadt = (s) => { for (let i = 0; i < 4; i++) haus(s, 'house', -14 + i * 5, 12); s.players[0].food = 5000; s.players[0].coin = 2000; };

test('Jedes System ist im Sandkasten schaltbar, wird gespeichert und fehlt in alten Welten nicht', () => {
  const s = welt(); for (const k of Object.keys(SYSTEME)) { s.cmd(0, { c: 'sb', do: 'set', k, v: true }); assert.ok(gilt(s, k), k); s.cmd(0, { c: 'sb', do: 'set', k, v: false }); assert.ok(!gilt(s, k), k); s.cmd(0, { c: 'sb', do: 'set', k, v: true }); }
  s.cmd(0, { c: 'sb', do: 'set', k: 'kurse', v: false }); const d = JSON.parse(JSON.stringify(snapshot(s))); delete d.sb.unterhalt; const n = restore(d); assert.equal(n.sb.kurse, false); assert.equal(n.sb.unterhalt, true);
  s.cmd(0, { c: 'sb', do: 'set', k: 'buerger', v: false }); assert.ok(!gilt(s, 'steuern') && !gilt(s, 'reiz') && gilt(s, 'karren')); assert.ok(Object.keys(SYSTEME).every((k) => gilt(new Sim({ ai: [false], civs: ['albion'] }), k)));
});
test('Steuern und Rationen lassen sich einzeln abschalten', () => {
  const m = (...k) => { const s = welt(...k); stadt(s); lauf(s, 62); const v = s.players[0].w.stadt; return { b: v.berichte[0], g: v.gruende.map((q) => q[0]) }; };
  const a = m(), b = m('steuern'), c = m('verpflegung'); assert.ok(a.b.steuer > 0 && a.b.essen > 0); assert.equal(b.b.steuer, 0); assert.ok(!b.g.includes('steuern') && b.b.essen > 0); assert.equal(c.b.essen, 0); assert.ok(!c.g.includes('ration') && !c.g.includes('hunger') && c.b.steuer > 0);
});
test('Ohne Ansprüche steigen Häuser sofort auf', () => {
  const m = (...k) => { const s = welt(...k), p = s.players[0]; stadt(s); p.age = 2; for (const g of ['planks', 'stone', 'bricks']) p.w.lager[g] = 50; p.wood = 5000; lauf(s, 2); return s.cmd(0, { c: 'ausbau', b: s.buildings.find((b) => b.type === 'house').id }); }; assert.equal(m(), false); assert.equal(m('ansprueche'), true);
});
test('Unterhalt, Wasser und Strom', () => {
  const m = (...k) => { const s = welt(...k); s.players[0].age = 3; haus(s, 'school', 12, 0); haus(s, 'bakery', 12, 8); lauf(s, 3); return s.players[0].w; }; assert.ok(m().unterhalt > 0); assert.equal(m('unterhalt').unterhalt, 0);
  const w = (...k) => { const s = welt(...k); s.players[0].age = 3; const b = setze(s, 'textileworks'); b.ein = Object.fromEntries(Object.keys(b.def.ein).map((g) => [g, 50])); leute(s, b); lauf(s, 25); return b; };
  assert.equal(w().not, 'strom'); const b = w('stromnetz', 'wassernetz'); assert.ok(b.eff > 0, b.not);
});
test('Ohne Erschöpfung bleiben Belegschaften frisch', () => {
  const m = (...k) => { const s = welt(...k), b = setze(s, 'sawmill'); s.players[0].wood = 5000; b.last = 4; leute(s, b); lauf(s, 40); return b.muede; }; assert.ok(m() > 0.05); assert.equal(m('belastung'), 0);
});
test('Ohne Karren sind Waren sofort da, ohne Lagergrenze passt alles hinein', () => {
  const m = (...k) => { const s = welt(...k), b = haus(s, 'sawmill', 26, 0); s.players[0].wood = 5000; let f = 0; for (let i = 0; i < 60; i++) { s.step1(); f = Math.max(f, s.fuhren.length); } return [f, b.ein?.wood || 0]; }; const [f1] = m(), [f2, w2] = m('karren'); assert.ok(f1 > 0); assert.equal(f2, 0); assert.ok(w2 > 0);
  const s = welt('lagerplatz'), p = s.players[0]; haus(s, 'market', 13, 0); p.coin = 1e6; lauf(s, 2); for (let i = 0; i < 5; i++) assert.ok(handle(s, p, 'coal', 100, true)); assert.equal(p.w.lager.coal, 500);
});
test('Ohne Baustoffe kostet Bauen keine Waren, ohne Kurse bleibt der Preis fest', () => {
  const m = (...k) => { const s = welt(...k), p = s.players[0], c = tc(s), u = s.addUnit('settler', 0, c.x + 8, c.z); Object.assign(p, { age: 3, wood: 5000, coin: 5000, food: 5000 }); p.w.lager = {}; return s.cmd(0, { c: 'build', ids: [u.id], type: 'powdermill', x: c.x + 14.5, z: c.z + 0.5 }) !== false && s.buildings.some((b) => b.type === 'powdermill'); }; assert.equal(m(), false); assert.equal(m('baustoffe'), true);
  const k = (...a) => { const s = welt(...a), p = s.players[0]; haus(s, 'market', 13, 0); p.coin = 1e5; lauf(s, 2); const v = preisVon(p, 'coal'); handle(s, p, 'coal', 40, true); return preisVon(p, 'coal') / v; }; assert.ok(k() > 1.1); assert.equal(k('kurse'), 1);
});
test('Einwohner, Stadtbild, Reichweite, Ereignisse und Ausrüstung', () => {
  const mit = welt(), p = mit.players[0]; stadt(mit); lauf(mit, 62); assert.ok(p.w.stadt.berichte.length > 0 && p.w.stadt.reiz); assert.ok(mit.buildings.some((b) => b.type === 'house' && b.vers));
  const ohne = (k) => { const s = welt(k); stadt(s); lauf(s, 62); return s; };
  assert.ok(!(ohne('buerger').players[0].w.stadt?.berichte?.length > 0)); assert.equal(ohne('reiz').players[0].w.stadt.reiz, null);
  const r = (s) => s.players[0].w.stadt.da.taverne ?? 0; for (const s of [mit]) { haus(s, 'tavern', 40, 40); lauf(s, 4); } const fern = ohne('reichweite'); haus(fern, 'tavern', 40, 40); lauf(fern, 4); assert.ok(r(fern) > r(mit), `ohne Reichweite ${r(fern)}, mit ${r(mit)}`);
  const fest = (s, an) => { s.cmd(0, { c: 'sb', do: 'set', k: 'ereignisse', v: an }); lauf(s, 2); return s.cmd(0, { c: 'sb', do: 'ereignis', k: 'fest', p: 0 }); }; assert.ok(fest(mit, true)); assert.equal(fest(mit, false), false);
  const x = welt('ruestung'); assert.deepEqual(ruestplan(x, x.players[0], 'musketeer').fremd, {}); assert.ok(Object.keys(ruestplan(mit, p, 'musketeer').fremd).length > 0);
});
