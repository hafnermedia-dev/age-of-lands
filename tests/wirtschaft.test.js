import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BUILDINGS, RES } from '../src/sim/data.js';
import { NEU, STUFEN, WAREN, KATEGORIEN, pruefe } from '../src/sim/bau.js';
import { snapshot, restore } from '../src/sim/save.js';

const welt = (age = 4) => {
  const s = new Sim({ seed: 7, civs: ['albion', 'nordmark'], ai: [false, false] }), p = s.players[0]; p.age = age; p.popCap = 200; for (const r of RES) p[r] = 50000;
  for (const [i, r] of [...s.res].entries()) if (i % 1 === 0 && r.type !== 'deer') s.removeRes(r); // freies Bauland
  return [s, p, s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter')];
};
const setze = (s, type, tc) => { for (let r = 7; r < 45; r += 1) for (let k = 0; k < 40; k++) { const a = k * 0.157, [x, z] = s.snap(type, tc.x + Math.sin(a) * r, tc.z + Math.cos(a) * r); if (s.canPlace(type, x, z, 1)) return s.addBuilding(type, 0, x, z, true); } throw new Error('kein Platz für ' + type); };
const leute = (s, b, n = b.def.jobs) => { const ids = []; for (let i = 0; i < n; i++) ids.push(s.addUnit('settler', 0, b.x + b.size / 2 + 1, b.z).id); s.cmd(0, { c: 'gather', ids, t: b.id }); };
const lauf = (s, sek) => { for (let i = 0; i < sek * 20; i++) s.step1(); };

test('Tabellen: keine fehlenden Waren, keine Kreise, alles erreichbar', () => { assert.deepEqual(pruefe(BUILDINGS), []); assert.equal(Object.keys(KATEGORIEN).length, 21); });
test('Prüfung erkennt Kreise und fehlende Hersteller', () => {
  const k = structuredClone(NEU); k.farm.ein = { bread: 1 }; assert.ok(pruefe(BUILDINGS, k).some((f) => f.startsWith('farm')));
  const h = structuredClone(NEU); delete h.coalmine; delete h.charcoal; assert.ok(pruefe(BUILDINGS, h).some((f) => f.startsWith('coal: kein Hersteller')));
});
test('Brotkette: vom Feld bis zum Einwohner', () => {
  const [s, p, tc] = welt(1); setze(s, 'house', tc).st = 1; // Brot kaufen erst die Arbeiter
  for (const t of ['farm', 'windmill', 'bakery', 'well']) { const b = setze(s, t, tc); if (b.def.jobs) leute(s, b); }
  lauf(s, 150); assert.ok(p.w.gemacht.grain > 0 && p.w.gemacht.flour > 0 && p.w.gemacht.bread > 0, JSON.stringify(p.w.gemacht)); assert.ok(p.w.deckung.bread > 0); assert.ok(p.w.umsatz > 0); assert.ok(p.w.stadt.da.bread > 0, 'die Arbeiter spüren das Brot');
});
test('Ohne Arbeiter, Rohstoff oder Strom steht der Betrieb und nennt den Grund', () => {
  const [s, p, tc] = welt(), m = setze(s, 'machineworks', tc); lauf(s, 2); assert.equal(m.eff, 0); assert.equal(m.not, 'rohstoff');
  p.w.lager.steel = p.w.lager.tools = 100; lauf(s, 25); assert.equal(m.not, 'arbeiter'); leute(s, m); lauf(s, 6); assert.equal(m.not, 'strom'); assert.equal(m.eff, 0);
  const k = setze(s, 'powerplant', tc); setze(s, 'aqueduct', tc); leute(s, k); p.w.lager.coal = 150; lauf(s, 60); assert.ok(m.eff > 0.9, `${m.eff} ${m.not} ${p.w.strom}`); assert.ok(p.w.gemacht.machines >= 1);
  s.cmd(0, { c: 'pause', b: m.id }); lauf(s, 1); assert.equal(m.not, 'pause');
});
test('Ausbau behält Platz, Besitzer, Warteschlange und Besatzung; Zeitalter und Waren zählen', () => {
  const [s, p, tc] = welt(1); p.techs.add('x'); s.cmd(0, { c: 'train', b: tc.id, type: 'settler', n: 5 }); const vor = { id: tc.id, x: tc.x, z: tc.z, q: tc.queue.length }, cap = p.popCap = 20, hp = tc.maxHp, holz = p.wood;
  assert.equal(s.cmd(0, { c: 'ausbau', b: tc.id }), true); assert.equal(p.wood, holz - 200); assert.ok(tc.umbau); lauf(s, 45); assert.equal(tc.st, 1); assert.equal(tc.umbau, null);
  assert.deepEqual([tc.id, tc.x, tc.z, tc.owner], [vor.id, vor.x, vor.z, 0]); assert.equal(p.popCap, cap + 5); assert.ok(tc.maxHp > hp);
  assert.equal(s.cmd(0, { c: 'ausbau', b: tc.id }), false, 'Stadthalle erst ab der Festungszeit'); p.age = 2; assert.equal(s.cmd(0, { c: 'ausbau', b: tc.id }), false, 'ohne Stein kein Umbau'); p.w.lager.stone = 40; assert.equal(s.cmd(0, { c: 'ausbau', b: tc.id }), true); assert.equal(p.w.lager.stone, 0);
  assert.equal(s.cmd(0, { c: 'ausbau', b: tc.id }), true, 'Abbruch'); assert.equal(p.w.lager.stone, 30); assert.equal(tc.umbau, null);
});
test('Voraussetzung und Warenkosten beim Bauen', () => {
  const [s, p, tc] = welt(1), u = s.units.find((q) => q.owner === 0 && q.type === 'settler'); let at; for (let r = 8; r < 30 && !at; r++) { const q = s.snap('bakery', tc.x + r, tc.z); if (s.canPlace('bakery', ...q)) at = q; }
  const bau = (type) => s.cmd(0, { c: 'build', ids: [u.id], type, x: at[0], z: at[1] }); assert.equal(bau('bakery'), false); setze(s, 'windmill', tc); assert.ok(bau('bakery'));
  p.age = 2; let c; for (let r = 8; r < 40 && !c; r++) { const q = s.snap('coalmine', tc.x - r, tc.z); if (s.canPlace('coalmine', ...q)) c = q; } const kohle = () => s.cmd(0, { c: 'build', ids: [u.id], type: 'coalmine', x: c[0], z: c[1] });
  assert.equal(kohle(), false); p.w.lager.planks = 25; assert.ok(kohle()); assert.equal(p.w.lager.planks, 5);
});
test('Holzfällerlager beschleunigt nur in seinem Umkreis', async () => {
  const { zug } = await import('../src/sim/wirtschaft.js'); const [s, p, tc] = welt(0), b = setze(s, 'lumber', tc); lauf(s, 2); assert.equal(zug(p, 'wood', b.x, b.z), 1.15); assert.equal(zug(p, 'wood', b.x + 40, b.z), 1); assert.equal(zug(p, 'food', b.x, b.z), 1);
});
test('Warenhandel: Einkauf teurer als Verkauf, Kurs reagiert', () => {
  const [s, p, tc] = welt(1); assert.equal(s.cmd(0, { c: 'ware', g: 'bread', n: 10, buy: true }), false); setze(s, 'market', tc); const c = p.coin; assert.ok(s.cmd(0, { c: 'ware', g: 'bread', n: 10, buy: true })); assert.equal(p.w.lager.bread, 10); assert.ok(p.w.kurs.bread > 1); assert.ok(s.cmd(0, { c: 'ware', g: 'bread', n: 10 })); assert.ok(p.coin < c); assert.equal(s.cmd(0, { c: 'ware', g: 'bread', n: -5, buy: true }), false); assert.equal(s.cmd(0, { c: 'ware', g: 'food', n: 5 }), false);
});
test('Spielstand mitten in der Produktion läuft gleich weiter, alte Stände werden nachgerüstet', () => {
  const [s, p, tc] = welt(1); for (const t of ['farm', 'windmill']) leute(s, setze(s, t, tc)); s.cmd(0, { c: 'ausbau', b: tc.id }); lauf(s, 41); const d = JSON.parse(JSON.stringify(snapshot(s))), t = restore(d); lauf(s, 20); lauf(t, 20);
  assert.deepEqual(t.players[0].w, s.players[0].w); assert.equal(t.players[0].coin, s.players[0].coin); assert.deepEqual(t.fuhren, s.fuhren);
  const alt = structuredClone(d); alt.v = 2; delete alt.fuhren; for (const q of alt.players) delete q.w; for (const b of alt.buildings) { delete b.st; delete b.umbau; } const a = restore(alt); lauf(a, 5); assert.equal(a.buildings.find((b) => b.type === 'towncenter').st, 0);
});
test('Jedes neue Gebäude läuft in seinem Zeitalter', () => {
  for (let age = 0; age < 5; age++) { const [s, p, tc] = welt(age); p.w.kap = 1e4; for (const g in WAREN) p.w.lager[g] = 100; const B = []; for (const t in NEU) if (NEU[t].age === age) B.push(setze(s, t, tc)); if (age > 1) for (const t of ['powerplant', 'aqueduct', 'aqueduct', 'warehouse', 'warehouse']) B.push(setze(s, t, tc)); for (const b of B) if (b.def.jobs) leute(s, b); lauf(s, 45); for (const b of B) if (b.def.jobs) assert.ok(b.eff > 0 || b.not === 'voll' || b.not === 'rohstoff', `${b.type}: ${b.not}`); for (const b of B) for (const g in b.def.aus) assert.ok(p.w.gemacht[g] > 0, `${b.type} liefert ${g} nicht (${b.not})`); }
});
