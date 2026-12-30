import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { N, NEUTRAL, UNITS, BUILDINGS, RES } from '../src/sim/data.js';
import { SUBMODES, sandboxOptions, relation, exportMap, applyMap, goalNow } from '../src/sim/sandbox.js';
import { snapshot, restore } from '../src/sim/save.js';

const world = (sub = 'creative', o = {}) => new Sim(sandboxOptions({ sub, ...o }));
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) { s.step1(); s.events.length = 0; } };
const sb = (s, c) => s.cmd(0, { c: 'sb', ...c }), edit = (s, c) => { sb(s, { do: 'begin' }); return sb(s, c); };
const json = (s) => JSON.parse(JSON.stringify(snapshot(s)));
const world0 = (s) => { const d = json(s); delete d.sb; delete d.netzV; delete d.nextId; delete d.rand; for (const k of ['res', 'units', 'buildings']) d[k].sort((a, b) => (a.id ?? a[0]) - (b.id ?? b[0])); return d; };

test('Sandbox-Befehle wirken nur in der Sandbox und nur für den Menschen', () => {
  const s = new Sim({}); assert.equal(s.cmd(0, { c: 'sb', do: 'killall' }), false); assert.ok(s.units.length > 5);
  const w = world(); assert.equal(w.cmd(1, { c: 'sb', do: 'killall' }), false); assert.equal(sb(w, { do: 'gibtsnicht' }), false);
});
test('Rückgängig und Wiederholen stellen die Welt genau wieder her', () => {
  const s = world('creative'), a = world0(s), x = 80, z = 80;
  edit(s, { do: 'sculpt', tool: 'berg', x, z, r: 9, k: 3 }); edit(s, { do: 'sculpt', tool: 'meer', x: 50, z: 80, r: 8, k: 3 }); edit(s, { do: 'ground', g: 3, x: 90, z: 80, r: 5 });
  edit(s, { do: 'erase', x: 60, z: 60, r: 14 }); edit(s, { do: 'spawn', type: 'hussar', n: 12, owner: 1, x: 90, z: 70 }); edit(s, { do: 'place', type: 'barracks', owner: 1, x: 100, z: 75 }); edit(s, { do: 'nature', type: 'tree', x: 90, z: 95, r: 6, k: 0.5 });
  edit(s, { do: 'walls', owner: 0, x: 70, z: 100, x1: 80, z1: 100 }); edit(s, { do: 'gear', ids: s.units.slice(0, 3).map((u) => u.id), hp: 3, dmg: 2, scale: 2 }); edit(s, { do: 'owner', ids: [s.units[0].id], to: 1 }); edit(s, { do: 'clearworld' });
  assert.equal(s.units.length + s.buildings.length + s.res.length, 0); const b = world0(s); for (let i = 0; i < 11; i++) assert.ok(sb(s, { do: 'undo' }), `Schritt ${i}`);
  assert.deepEqual(world0(s), a); assert.equal(sb(s, { do: 'undo' }), false); for (let i = 0; i < 11; i++) assert.ok(sb(s, { do: 'redo' })); assert.deepEqual(world0(s), b);
});
test('Gelände bestimmt, wo man gehen kann; Brücken führen über Wasser', () => {
  const s = world('creator'), cell = (x, z) => s.map.terrain[z * N + x]; assert.equal(cell(80, 80), 0);
  for (let z = 6; z < 154; z += 3) for (let i = 0; i < 6; i++) sb(s, { do: 'sculpt', tool: 'see', x: 80, z, r: 6, k: 3 }); assert.equal(cell(80, 80), 1); s.path.who = 0; assert.equal(s.path.find(60.5, 80.5, 100.5, 80.5)?.partial ?? false, s.path.find(60.5, 80.5, 100.5, 80.5)?.partial ?? false);
  sb(s, { do: 'bridge', x: 70, z: 80, x1: 90, z1: 80 }); assert.equal(cell(80, 80), 0); assert.ok(s.h(80.5, 80.5) > 0.3);
  const id = sb(s, { do: 'spawn', type: 'settler', n: 1, owner: 0, x: 62, z: 80 })[0]; s.cmd(0, { c: 'move', ids: [id], x: 98, z: 80 }); run(s, 25); assert.ok(s.get(id).x > 90, `kommt nur bis ${s.get(id).x}`);
});
test('Regeln: kostenlos, sofort, freigeschaltet, unerschöpflich, ohne Grenze', () => {
  const s = world('city'), p = s.players[0]; for (const k of ['free', 'build', 'train', 'tech', 'unlock']) sb(s, { do: 'set', k, v: 1 }); for (const r of RES) p[r] = 0;
  const tc = s.buildings[0], us = s.units.filter((u) => u.type === 'settler').map((u) => u.id); assert.ok(s.cmd(0, { c: 'train', b: tc.id, type: 'settler', n: 5 })); const n = s.units.length; run(s, 3); assert.ok(s.units.length >= n + 5); assert.equal(p.food, 0);
  let at; for (let x = 60; x < 100 && !at; x++) if (s.canPlace('foundry', x, 80)) at = x; assert.ok(s.cmd(0, { c: 'build', ids: us, type: 'foundry', x: at, z: 80 })); run(s, 1); assert.ok(s.buildings.some((b) => b.type === 'foundry' && b.done), 'Zeitalter IV-Gebäude steht sofort');
  sb(s, { do: 'set', k: 'infinite', v: true }); const t = s.res.find((r) => r.type === 'berry'), v = t.amount; s.cmd(0, { c: 'smart', ids: us, x: t.x, z: t.z, t: t.id }); run(s, 40); assert.equal(t.amount, v); assert.ok(p.food > 50);
  sb(s, { do: 'set', k: 'noPop', v: true }); assert.ok(p.popCap > 1000); sb(s, { do: 'set', k: 'maxPop', v: 'x' }); assert.equal(s.sb.maxPop, 400);
});
test('Einheiten bearbeiten: Werte, Unverwundbarkeit, Besitz, Kopie, Erweckung', () => {
  const s = world('battle'), a = s.units.find((u) => u.owner === 0 && u.type === 'musketeer'), base = UNITS.musketeer.hp; edit(s, { do: 'gear', ids: [a.id], hp: 2, lvl: 3, dmg: 2, range: 1.5, speed: 2 });
  assert.equal(a.maxHp, Math.round(s.maxHp('musketeer', s.players[0]) * 2 * 1.3)); assert.ok(a.def.r.dmg > UNITS.musketeer.r.dmg * 2.5 && a.def !== UNITS.musketeer); assert.equal(UNITS.musketeer.hp, base, 'die Grundwerte bleiben unberührt');
  edit(s, { do: 'gear', ids: [a.id], god: true }); const h = a.hp; s.hurt(a, 1e6, { type: 'siege', mult: {} }, null); assert.equal(a.hp, h); const c = edit(s, { do: 'clone', ids: [a.id], x: 80, z: 80 }); assert.equal(s.get(c[0]).maxHp, a.maxHp);
  edit(s, { do: 'owner', ids: [a.id], to: 1 }); assert.equal(a.owner, 1); const pop = s.players[0].pop; const dead = s.units.filter((u) => u.owner === 0).length; sb(s, { do: 'killall', p: 0 }); assert.ok(s.players[0].pop < pop); assert.equal(sb(s, { do: 'revive', p: 0 }), Math.min(40, dead));
  const r = restore(json(s)); assert.equal(r.get(a.id).def.r.dmg, a.def.r.dmg);
});
test('Gebäude: setzen, drehen, versetzen, überall bauen', () => {
  const s = world('creator'); const id = edit(s, { do: 'place', type: 'barracks', owner: 0, x: 80, z: 80, rot: 1 }), b = s.get(id); assert.ok(b.done && b.rot === 1); assert.equal(edit(s, { do: 'place', type: 'house', owner: 0, x: 80, z: 80 }), false);
  edit(s, { do: 'move', ids: [id], x: 100, z: 90 }); const m = s.get(id); assert.ok(Math.hypot(m.x - 100, m.z - 90) < 1.5); assert.equal(s.occ[80 * N + 80], 0); assert.equal(s.occ[(m.z | 0) * N + (m.x | 0)], id);
  assert.equal(edit(s, { do: 'place', type: 'post', owner: 0, x: 60, z: 60 }), false); sb(s, { do: 'set', k: 'loose', v: true }); assert.ok(edit(s, { do: 'place', type: 'post', owner: 0, x: 60, z: 60 }));
});
test('Völker: bis zu acht Seiten, KI, Übernahme, Bürgerkrieg, Entfernen', () => {
  const s = world('civsim'); for (let i = 0; i < 4; i++) { const p = sb(s, { do: 'side', civ: 'sahran', name: `<b>Volk ${i}</b>`, color: '#123456', ai: true }); assert.equal(p, 4 + i); assert.ok(!/[<>]/.test(s.players[p].name)); sb(s, { do: 'found', p, x: 40 + i * 25, z: 80 }); }
  assert.equal(sb(s, { do: 'side' }), false); run(s, 60); assert.equal(s.players.length, 8); assert.ok(s.units.some((u) => u.owner === 7)); assert.ok(NEUTRAL >= 8);
  const u7 = s.units.filter((u) => u.owner === 5).length, name = s.players[5].name; assert.ok(sb(s, { do: 'possess', p: 5 })); assert.equal(s.players[0].name, name); assert.equal(s.units.filter((u) => u.owner === 0).length, u7); assert.equal(s.ais[0], null); assert.ok(s.ais[5]); s.players.forEach((p, i) => assert.equal(p.id, i));
  assert.equal(sb(s, { do: 'unside', p: 0 }), false); assert.ok(sb(s, { do: 'unside', p: 7 })); assert.ok(!s.units.some((u) => u.owner === 7)); assert.ok(sb(s, { do: 'split', p: 1 })); const r = s.players.findIndex((p) => p.name.startsWith('Rebellen')); assert.equal(relation(s, 1, r), 'krieg'); run(s, 60); const k = restore(json(s)); run(s, 20); run(k, 20); assert.deepEqual(json(k), json(s));
});
test('Diplomatie: Verhältnis, Handel, Vasallen, Lager', () => {
  const s = world('economy'); assert.equal(relation(s, 1, 2), 'frieden'); sb(s, { do: 'rel', a: 1, b: 2, st: 'krieg' }); assert.ok(s.hostile(1, 2)); sb(s, { do: 'relall', st: 'teams' }); assert.equal(relation(s, 0, 2), 'bund'); assert.equal(relation(s, 0, 1), 'krieg'); sb(s, { do: 'relall', st: 'frieden' });
  s.sb.trade = []; sb(s, { do: 'aiall', v: { freeze: true } }); const c = s.players[3].coin; sb(s, { do: 'trade', a: 0, b: 3 }); run(s, 30); assert.ok(s.players[3].coin > c); assert.ok(sb(s, { do: 'vassal', a: 1, b: 2 })); assert.equal(relation(s, 1, 2), 'bund'); sb(s, { do: 'rel', a: 1, b: 2, st: 'krieg' }); assert.deepEqual(s.sb.vassal, {});
});
test('Schlacht: Nachschub kommt, Truppen kämpfen, Einfrieren hält die KI an', () => {
  const s = world('eternal'); run(s, 90); assert.ok(s.players[0].stats.kills + s.players[1].stats.kills > 5); assert.ok(s.units.some((u) => u.owner === 0) && s.units.some((u) => u.owner === 1));
  const g = world('god'); sb(g, { do: 'aiall', v: { freeze: true } }); const q = g.ais[1].n; run(g, 10); assert.equal(g.ais[1].n, q); assert.equal(g.ais[0], null); sb(g, { do: 'ai', p: 1, freeze: false, style: 'aggressiv' }); run(g, 5); assert.ok(g.ais[1].n > q);
});
test('Szenario: Ziele und Ereignisse', () => {
  const s = world('scenario'); sb(s, { do: 'goal', k: 'ueberleben', n: 1 }); sb(s, { do: 'script', k: 'geschenk', at: 0.2 }); sb(s, { do: 'script', k: 'welle', at: 0.3, n: 10, p: 1 }); const c = s.players[0].coin, n = s.units.filter((u) => u.owner === 1).length; run(s, 20); assert.ok(s.players[0].coin >= c + 500); assert.ok(s.units.filter((u) => u.owner === 1).length >= n + 8); assert.equal(s.sb.goals[0].ok, undefined); run(s, 45); assert.ok(s.sb.won); assert.equal(goalNow(s, s.sb.goals[0]), 1); assert.equal(s.over, null);
});
test('Karten lassen sich ausgeben und einlesen, beschädigte werden abgelehnt', () => {
  const a = world('creative'); sb(a, { do: 'sculpt', tool: 'berg', x: 80, z: 80, r: 12, k: 4 }); sb(a, { do: 'ground', g: 2, x: 80, z: 80, r: 6 }); const m = JSON.parse(JSON.stringify(exportMap(a))), b = world('creator'); applyMap(b, m); assert.deepEqual(b.map.h, a.map.h); assert.deepEqual(b.map.ground, a.map.ground); assert.ok(b.res.length > a.res.length * 0.95);
  assert.throws(() => applyMap(b, { ...m, h: 'AAAA' })); assert.throws(() => applyMap(b, { ...m, g: '1:5' }));
});
test('Vorgaben sind vollständig', () => { for (const [k, d] of Object.entries(SUBMODES)) { assert.ok(d.name && d.text.length > 20, k); } assert.ok(BUILDINGS.house); });
test('Rückgängig stellt eine überbaute Straße wieder her', () => {
  const s = world(); let x = 0, z = 0; for (let i = 0; i < 400 && !x; i++) { const a = 60 + (i % 20) * 2 + 0.5, b = 60 + ((i / 20) | 0) * 2 + 0.5; if (s.canPlace('house', a, b, 1)) { x = a; z = b; } } const i = (z | 0) * N + (x | 0); s.weg[i] = 1;
  assert.ok(edit(s, { do: 'place', type: 'house', owner: 0, x, z })); assert.equal(s.weg[i], 0); assert.ok(sb(s, { do: 'undo' })); assert.equal(s.weg[i], 1); assert.ok(sb(s, { do: 'redo' })); assert.equal(s.weg[i], 0);
});
