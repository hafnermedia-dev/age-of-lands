import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { N, COLORS } from '../src/sim/data.js';
import { generateMap } from '../src/sim/map.js';
import { LANDE, GROESSEN, KARTE, karte } from '../src/sim/karten.js';
import { ausloesen } from '../src/sim/natur.js';
import { snapshot, restore } from '../src/sim/save.js';
import { pruefsumme } from '../src/net/netz.js';
import { partie, regeln, vorgabe, code } from '../src/net/regeln.js';
import { zerlege, sammler } from '../src/net/leitung.js';

function erreichbar(m) { const r = new Uint8Array(N * N), B = m.bases, st = [B[0].z * N + B[0].x]; r[st[0]] = 1; while (st.length) { const i = st.pop(); for (const o of [1, -1, N, -N]) if (!m.terrain[i + o] && !r[i + o]) { r[i + o] = 1; st.push(i + o); } } return B.every((b) => r[b.z * N + b.x]); }
test('Jede Landschaft in jeder Größe verbindet alle Startpunkte und hat Rohstoffe', () => {
  for (const land in LANDE) for (const groesse in GROESSEN) for (const seed of [3, 71, 905]) { const m = generateMap(seed, { n: 4, land, groesse, woelfe: 'rudel' }), was = `${land} ${groesse} ${seed}`; assert.equal(erreichbar(m), land !== 'inseln', was); /* auf Inseln trennt das Meer die Startpunkte, siehe landung.test.js */ assert.equal(m.sites.length, 4, was); assert.ok(m.res.filter((r) => r.type === 'mine').length >= 6 && m.res.filter((r) => r.type === 'tree').length > 150, was); assert.ok(m.rudel.length, was); }
});
test('Tiere, Größe und Startbedingungen wirken', () => {
  const w = (h) => generateMap(5, { n: 4, hirsche: h }).res.filter((r) => r.type === 'deer').length; assert.equal(w('keine'), 0); assert.ok(w('viele') > w('normal') && w('normal') > w('wenige'));
  const s = new Sim({ seed: 5, civs: ['albion', 'sahran'], ai: [false, false], mapN: 4, farben: [6, 3], rules: { orte: [2, 3], siedler: 10, truppen: 5, groesse: 'klein', woelfe: 'keine' } }), tc = s.buildings.filter((b) => b.type === 'towncenter');
  assert.deepEqual(tc.map((b) => [b.x | 0, b.z | 0]), [[48, 48], [112, 112]]); assert.equal(s.units.filter((u) => u.owner === 1 && u.type === 'settler').length, 10); assert.equal(s.units.filter((u) => u.owner === 0 && !u.def.tags.includes('civil') && u.type !== 'explorer').length, 5); assert.ok(!s.units.some((u) => u.type === 'wolf')); assert.deepEqual(s.players.map((p) => p.color), [COLORS[6], COLORS[3]]);
});
test('Partie aus dem Raum: verschiedene Startpunkte und Farben, nur gültige Regeln', () => {
  const m = (o) => ({ art: 'mensch', name: 'A', civ: 'albion', team: 0, ort: null, farbe: null, ...o }), r = regeln(vorgabe(), { land: 'seen', groesse: '__proto__', meteorit: 'true', siedler: 999, frieden: 10 }); assert.deepEqual([r.land, r.groesse, r.meteorit, r.siedler, r.frieden], ['seen', 'gross', true, 6, 10]); assert.deepEqual(karte(KARTE, { land: 5, haeufig: 'constructor' }), KARTE);
  for (let i = 0; i < 40; i++) { const { opts } = partie([m({ ort: 3, farbe: 5 }), m({ team: 1 }), m({ team: 2, ort: 0 }), m({ team: 3, art: 'ki' })], r); assert.equal(opts.rules.orte[0], 3); assert.equal(opts.rules.orte[2], 0); assert.equal(new Set(opts.rules.orte).size, 4); assert.equal(new Set(opts.farben).size, 4); assert.equal(opts.rules.diplo, true); }
  assert.ok(!partie([m(), m({ team: 1 }), m({ team: 1 })], r).opts.rules.diplo, 'feste Teams bleiben fest'); assert.equal(code(' ab-c2 9x'), 'ABC29');
});
const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
test('Katastrophen: Ablauf ist auf jedem Rechner gleich und übersteht das Speichern', () => {
  const o = { seed: 9, civs: ['albion', 'nordmark', 'sahran'], teams: [0, 1, 2], ai: [true, true, true], start: 'reich', mp: true, mapN: 4, rules: { unwetter: true, krankheit: true, meteorit: true, haeufig: 'oft', siedler: 15, truppen: 5, land: 'gebirge' } }, a = new Sim(o), b = new Sim(o);
  lauf(a, 400); lauf(b, 400); for (const s of [a, b]) for (const k of ['unwetter', 'krankheit', 'meteorit']) ausloesen(s, k); assert.ok(a.units.some((u) => u.krank)); lauf(a, 300); lauf(b, 300); assert.equal(pruefsumme(a), pruefsumme(b)); assert.notEqual(a.natur.weather, 'klar');
  const c = restore(JSON.parse(JSON.stringify(snapshot(a)))); assert.deepEqual([...c.map.h], [...a.map.h]); assert.deepEqual([...c.map.terrain], [...a.map.terrain]); lauf(a, 2600); lauf(b, 2600); lauf(c, 2600); assert.equal(pruefsumme(a), pruefsumme(b)); assert.equal(pruefsumme(a), pruefsumme(c), 'nach dem Laden gleich');
});
test('Krankheit schwächt, steckt an und wird vom Feldscher geheilt; Stadtzentren überstehen Meteoriten', () => {
  const s = new Sim({ seed: 4, civs: ['albion', 'sahran'], ai: [false, false], rules: { krankheit: true, meteorit: true, siedler: 15 } }), [u, v] = s.units.filter((q) => q.type === 'settler' && q.owner === 0); u.krank = 40; const hp = u.hp; lauf(s, 200); assert.ok(u.hp < hp);
  const w = s.units.filter((q) => q.type === 'settler' && q.owner === 1)[0]; w.krank = 40; s.addUnit('medic', 1, w.x + 1, w.z + 1); s.rebuildHash(); lauf(s, 160); assert.ok(!w.krank && w.immun > s.tick); assert.ok(v);
  const z = s.buildings.map((b) => b.hp); for (let i = 0; i < 25; i++) { ausloesen(s, 'meteorit'); lauf(s, 90); } assert.deepEqual(s.buildings.filter((b) => b.type === 'towncenter').map((b) => b.hp), z);
});
test('Lange Nachrichten kommen in Stücken heil an', () => { const t = 'äß€😀'.repeat(20000), da = [], n = sammler((x) => da.push(x)); for (const s of [...zerlege(t), ...zerlege('kurz'), ...zerlege('')]) n(s); assert.deepEqual(da, [t, 'kurz', '']); });
