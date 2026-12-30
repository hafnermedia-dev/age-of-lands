import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { generateMap } from '../src/sim/map.js';
import { N } from '../src/sim/data.js';
import { snapshot, restore } from '../src/sim/save.js';
import { land, landestelle, anBord, getrennt, imBoot, schwer, gewicht, BORD } from '../src/sim/landung.js';

const welt = (x = {}) => { const s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], level: 'normal', seed: 3, rules: { land: 'inseln', ereignisse: 'aus' }, ...x }); s.fog = false; return s; };
const lauf = (s, n, fertig) => { for (let i = 0; i < n; i++) { s.step1(); if (fertig?.()) return i; } return -1; };
/** Schiff vor der Heimatinsel und eine Gruppe am Strand */
function bereit(s, typen) { const tc = s.buildings.find((b) => b.owner === 0), e = landestelle(s, tc.x, tc.z, land(s, tc.x, tc.z)), u = s.addUnit('transporter', 0, e.sx, e.sz), L = typen.map((t, k) => s.addUnit(t, 0, tc.x + 5 + (k % 4), tc.z + 5 + (k >> 2))); return { tc, u, L, ids: L.map((q) => q.id) }; }
const drueben = (s) => s.buildings.find((b) => b.owner === 1 && b.type === 'towncenter');

test('Inselkarten: jede Heimat liegt auf eigenem Land, punktsymmetrisch und mit Rohstoffen auf Neuland', () => {
  for (const n of [2, 4]) for (const seed of [1, 5, 9]) {
    const m = generateMap(seed, { n, land: 'inseln' }), nr = new Uint8Array(N * N); let c = 0;
    for (let i = 0; i < N * N; i++) if (!m.terrain[i] && !nr[i] && c < 250) { const q = [i]; nr[i] = ++c; for (let k = 0; k < q.length; k++) for (const o of [1, -1, N, -N]) { const j = q[k] + o; if (!m.terrain[j] && !nr[j]) { nr[j] = c; q.push(j); } } }
    const B = m.bases.map((b) => nr[(b.z | 0) * N + (b.x | 0)]); assert.equal(new Set(B).size, n, `Karte ${n}/${seed}`); assert.ok(!B.includes(0));
    assert.ok(m.res.some((r) => r.type === 'mine' && !B.includes(nr[(r.z | 0) * N + (r.x | 0)])), 'Neuland ohne Mine');
  }
});
test('Zu Fuß kommt niemand übers Meer, die Einheit wartet am eigenen Strand', () => {
  const s = welt(), { L, tc } = bereit(s, ['settler']), z = drueben(s); assert.ok(getrennt(s, tc.x, tc.z, z.x, z.z)); s.cmd(0, { c: 'move', ids: [L[0].id], x: z.x, z: z.z }); lauf(s, 1500);
  assert.equal(land(s, L[0].x, L[0].z), land(s, tc.x, tc.z)); assert.ok(Math.hypot(L[0].x - tc.x, L[0].z - tc.z) > 8);
});
test('Einschiffen, übersetzen und landen: alle kommen drüben an, die Bevölkerung bleibt gleich', () => {
  const s = welt(), { u, ids } = bereit(s, Array(12).fill('musketeer')), z = drueben(s), pop = s.players[0].pop;
  assert.ok(s.cmd(0, { c: 'smart', ids, t: u.id, x: u.x, z: u.z })); assert.ok(lauf(s, 2400, () => u.inside?.length === 12 && !u.order) >= 0, `an Bord ${u.inside?.length}`);
  assert.equal(anBord(u), 12); assert.equal(s.players[0].pop, pop); assert.ok(ids.every((i) => !s.get(i)));
  assert.ok(s.cmd(0, { c: 'smart', ids: [u.id], x: z.x, z: z.z })); assert.ok(lauf(s, 4000, () => !u.inside.length && !u.order) >= 0, 'nicht gelandet');
  for (const i of ids) { const q = s.get(i); if (q) assert.equal(land(s, q.x, q.z), land(s, z.x, z.z)); } assert.ok(ids.filter((i) => s.get(i)).length > 6);
});
test('Der Platz ist begrenzt: Reiter zählen doppelt, Geschütze vierfach', () => {
  const s = welt(), { u, ids } = bereit(s, [...Array(7).fill('hussar'), ...Array(3).fill('falconet')]); s.cmd(0, { c: 'bord', ids, t: u.id }); lauf(s, 3000, () => !u.order);
  assert.ok(anBord(u) <= u.def.traegt); assert.equal(anBord(u), 18);
});
test('Einzelne Passagiere lassen sich absetzen, der Rest bleibt an Bord', () => {
  const s = welt(), { u, ids } = bereit(s, Array(6).fill('settler')); s.cmd(0, { c: 'bord', ids, t: u.id }); assert.ok(lauf(s, 2400, () => u.inside?.length === 6 && !u.order) >= 0);
  assert.ok(s.cmd(0, { c: 'landen', ids: [u.id], nur: [ids[0], ids[1]] })); lauf(s, 1200, () => !u.order); assert.equal(u.inside.length, 4); assert.ok(s.get(ids[0]) && s.get(ids[1]) && !s.get(ids[2]));
});
test('Reiter und Geschütze fahren im Prahm, Leute zu Fuß im Beiboot, nie gemischt', () => {
  const s = welt(), { u, ids } = bereit(s, ['hussar', 'musketeer', 'settler', 'falconet', 'hussar']); s.cmd(0, { c: 'bord', ids, t: u.id }); const F = new Set(); lauf(s, 3000, () => { if (u.order?.fracht?.length) { const T = imBoot(u, u.order); assert.ok(T.every((q) => schwer(q) === !!u.order.schwer)); assert.ok(T.reduce((n, q) => n + gewicht(q), 0) <= BORD.je); F.add(T.map((q) => q.id).join()); } return !u.order; });
  assert.equal(u.inside.length, 5); assert.equal(F.size, 3);
});
test('Mit dem Schiff gehen alle Passagiere unter', () => {
  const s = welt(), { u, ids } = bereit(s, Array(5).fill('musketeer')), pop = s.players[0].pop; s.cmd(0, { c: 'bord', ids, t: u.id }); assert.ok(lauf(s, 2400, () => u.inside?.length === 5) >= 0);
  s.kill(u, null); assert.equal(s.players[0].pop, pop - 5 - u.def.pop); assert.ok(ids.every((i) => !s.get(i)));
});
test('Spielstand mitten in der Überfahrt läuft gleich weiter', () => {
  const s = welt(), { u, ids } = bereit(s, Array(8).fill('musketeer')), z = drueben(s); s.cmd(0, { c: 'bord', ids, t: u.id }); assert.ok(lauf(s, 2400, () => u.inside?.length === 8 && !u.order) >= 0); s.cmd(0, { c: 'landen', ids: [u.id], x: z.x, z: z.z, am: 1 }); lauf(s, 200);
  const a = restore(JSON.parse(JSON.stringify(snapshot(s)))), v = a.get(u.id); assert.equal(v.inside.length, 8); assert.ok(v.inside[0].def); lauf(s, 1500); lauf(a, 1500);
  assert.deepEqual(a.units.map((q) => [q.id, q.x, q.z, q.hp]), s.units.map((q) => [q.id, q.x, q.z, q.hp]));
});
test('Nach der Wartezeit fährt das Schiff ohne Nachzügler', () => {
  const s = welt(), { u, L, ids } = bereit(s, Array(4).fill('settler')); s.cmd(0, { c: 'bord', ids, t: u.id }); const fern = L[3]; let n = 0;
  for (; n < BORD.warten + 400 && u.order; n++) { fern.x = fern.px = fern.x0 ??= fern.x; fern.z = fern.pz = fern.z0 ??= fern.z; fern.tries = 0; s.step1(); }
  assert.ok(!u.order, 'Schiff wartet noch'); assert.equal(u.inside.length, 3); assert.notEqual(fern.order?.t, 'bord');
});
test('Gegner auf Inseln bauen Transportschiffe und landen beim Feind', () => {
  const s = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], level: 'normal', seed: 1, rules: { land: 'inseln', ereignisse: 'aus' } }); let n = 0; for (let i = 0; i < 16 * 1200 && !n && !s.over; i++) { s.step1(); n += s.events.filter((e) => e.e === 'anland').length; s.events.length = 0; } assert.ok(n > 0);
});
