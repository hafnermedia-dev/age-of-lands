import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPRACHEN, lies, uebersetzer } from '../src/sprache/uebersetzer.js';
import * as data from '../src/sim/data.js';
import * as modes from '../src/sim/modes.js';
import * as buerger from '../src/sim/buerger.js';
import { SCENARIOS, GROUPS } from '../src/sim/scenarios.js';
const zeilen = lies(readFileSync(new URL('../src/sprache/texte.txt', import.meta.url), 'utf8')).slice(1), T = Object.fromEntries(SPRACHEN.slice(1).map(([k]) => [k, uebersetzer(zeilen, k)]));

test('Jeder Eintrag hat alle fünf Sprachen und dieselben Einschübe', () => {
  const da = new Set();
  for (const z of zeilen) {
    assert.equal(z.length, 5, z[0]); assert.ok(!da.has(z[0]), 'doppelt: ' + z[0]); da.add(z[0]); const n = (z[0].match(/\{#?\}/g) || []).length;
    for (const x of z.slice(1)) { assert.ok(x.trim(), 'leer: ' + z[0]); const p = x.match(/\{\d*\}/g) || []; assert.equal(p.length, n, z[0] + ' → ' + x); if (p.some((q) => q !== '{}')) assert.deepEqual(p.map((q) => +q.slice(1, -1)).sort(), p.map((_, i) => i + 1), x); }
  }
});
test('Alle Namen und Beschreibungen aus Daten, Modi und Szenarien sind übersetzt', () => {
  const texte = new Set(), FELD = /^(name|desc|text|title|brief|tip|note|leader|bonus|who|lose)$/, gesehen = new Set();
  const lauf = (o, k) => { if (typeof o === 'string') { if (FELD.test(k) && /\p{L}{2}/u.test(o)) texte.add(o); return; } if (!o || typeof o !== 'object' || gesehen.has(o)) return; gesehen.add(o); for (const [a, b] of Object.entries(o)) lauf(b, Array.isArray(o) ? k : a); };
  for (const m of [data, modes, SCENARIOS, GROUPS, buerger]) for (const [k, v] of Object.entries(m)) lauf(v, k); for (const v of Object.values(buerger.EINFLUSS)) texte.add(v);
  assert.ok(texte.size > 150, 'nur ' + texte.size); for (const [k, t] of Object.entries(T)) { for (const x of texte) t(x); assert.deepEqual([...t.fehlt], [], k); }
});
test('Hinweise aus mehreren Sätzen werden satzweise übersetzt', () => {
  assert.equal(T.en('Graben mit gedrückter Maustaste ziehen. Rechtsklick beendet.'), 'Hold the mouse button to draw a moat. Right-click to finish.'); assert.ok(!/[a-z]{4}/i.test(T.ru('Mit gedrückter Maustaste malen. Rechtsklick beendet.')));
});

test('Einschübe, Zahlen, Zitate und zusammengesetzte Texte', () => {
  const { en, es, ru } = T;
  assert.equal(en('Erforscht: Stahläxte'), 'Researched: Steel axes'); assert.equal(en('Nordmark gibt auf.'), 'Nordmark surrenders.'); assert.equal(ru('Schatz geborgen: 100 Holz'), 'Сокровище найдено: Дерево (100)');
  assert.equal(en('Nebenziel verfehlt: Siegt innerhalb von 20 Minuten'), 'Side objective failed: Win within 20 minutes'); assert.match(es('Kurfürst Albrecht: „Vorwärts! Kein Schritt zurück!“'), /«¡Adelante! ¡Ni un paso atrás!»/);
  assert.equal(en('  Markt '), '  Market '); assert.equal(en('12:30'), '12:30'); assert.equal(uebersetzer(zeilen, 'de')('Markt'), 'Markt');
});
