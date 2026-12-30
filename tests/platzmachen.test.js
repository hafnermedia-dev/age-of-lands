// Figuren bleiben nicht in Gebäuden stecken, die auf ihnen errichtet werden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { N } from '../src/sim/data.js';
import { steckt } from '../src/sim/platzmachen.js';

const neu = () => { const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus', sandbox: true } }); s.cmd(0, { c: 'sb', do: 'set', k: 'free', v: 1 }); s.players[0].age = 3; return s; };
const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
const wiese = (s, g) => { const h = s.buildings.find((b) => b.owner === 0); for (let r = 9; r < 40; r++) for (let a = 0; a < 6.28; a += 0.3) { const [x, z] = s.snap('barracks', h.x + Math.cos(a) * r, h.z + Math.sin(a) * r); if (s.canPlace('barracks', x, z, g)) return [x, z]; } throw new Error('kein Platz'); };
const trupp = (s, x, z, T) => T.map((t, i) => { const u = s.addUnit(t, 0, x, z); u.x = u.px = x + ((i % 3) - 1) * 0.8; u.z = u.pz = z + (((i / 3) | 0) - 1) * 0.8; return u; });
const T9 = ['settler', 'settler', 'musketeer', 'musketeer', 'pikeman', 'hussar', 'explorer', 'medic', 'falconet'];
const frei = (s, U) => U.filter((u) => steckt(s, u)).map((u) => u.type);

test('Ein fertiges Gebäude auf einem Trupp: alle treten hinaus und stehen nicht übereinander', () => {
  const s = neu(), [x, z] = wiese(s, 3), U = trupp(s, x, z, T9); s.addBuilding('barracks', 0, x, z, true); assert.ok(frei(s, U).length > 5); lauf(s, 80); assert.deepEqual(frei(s, U), []);
  for (const u of U) assert.ok(Math.hypot(u.x - x, u.z - z) < 7, `${u.type} läuft nicht weg`); lauf(s, 40); for (const a of U) for (const b of U) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.2, `${a.type} auf ${b.type}`);
});
test('Untätige bleiben draußen und gehorchen danach wie sonst', () => { const s = neu(), [x, z] = wiese(s, 3), [u] = trupp(s, x, z, ['musketeer']); s.addBuilding('house', 0, x, z, true); lauf(s, 60); assert.ok(!u.raus && !steckt(s, u)); s.cmd(0, { c: 'move', ids: [u.id], x: x + 5, z }); s.cmd(0, { c: 'smart', ids: [u.id], x: x + 5, z }); lauf(s, 160); assert.ok(Math.hypot(u.x - x - 5, u.z - z) < 1.5, `${u.x - x} ${u.z - z}`); });
test('Bauauftrag über den Köpfen: die Bauleute treten heraus und bauen fertig', () => { const s = neu(), [x, z] = wiese(s, 3), U = trupp(s, x, z, ['settler', 'settler', 'settler']); assert.ok(s.cmd(0, { c: 'build', type: 'house', x, z, ids: U.map((u) => u.id) })); const b = s.buildings.at(-1); assert.equal(b.type, 'house'); for (let i = 0; i < 2400 && !b.done; i++) lauf(s, 1); assert.ok(b.done); lauf(s, 60); assert.deepEqual(frei(s, U), []); });
test('Versetzen auf einen Trupp', () => { const s = neu(), [x, z] = wiese(s, 3), b = s.addBuilding('house', 0, x, z, true); lauf(s, 2); const [x2, z2] = wiese(s, 1), U = trupp(s, x2, z2, ['musketeer', 'pikeman', 'settler']); assert.ok(s.cmd(0, { c: 'versetzen', b: b.id, x: x2, z: z2, rot: 0 })); assert.ok(frei(s, U).length); lauf(s, 60); assert.deepEqual(frei(s, U), []); });
test('Niemand flieht in eine Lücke ohne Ausgang', () => {
  const s = neu(), [x, z] = wiese(s, 3), c = [x | 0, z | 0], id = s.addBuilding('house', 0, x, z, true).id, i0 = (c[1]) * N + c[0]; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) s.occ[(c[1] + b) * N + c[0] + a] = id; s.occ[i0] = 0; // Innenhof von einem Feld
  const [u] = trupp(s, c[0] + 1.6, c[1] + 0.5, ['settler']); u.x = u.px = c[0] + 1.3; u.z = u.pz = c[1] + 0.5; lauf(s, 120); assert.ok(!steckt(s, u)); assert.notEqual((u.z | 0) * N + (u.x | 0), i0);
});
test('Sie halten Abstand zur Wand statt genau an der Kante', () => { const s = neu(), [x, z] = s.snap('house', ...wiese(s, 3)), U = trupp(s, x, z, ['settler', 'musketeer', 'pikeman']), b = s.addBuilding('house', 0, x, z, true); lauf(s, 80); for (const u of U) assert.ok(Math.max(Math.abs(u.x - x), Math.abs(u.z - z)) > b.size / 2 + 0.25, `${u.x - x} ${u.z - z}`); });
