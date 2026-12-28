import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, LOOPS, RATE, variant, bed } from '../src/audio/foley.js';
import { DEF, LIMITS, TOTAL, hear, Bundler, Voices, Bag } from '../src/audio/mixer.js';
import { GANG } from '../src/render/bewegung.js';
import { census, footfall, surface } from '../src/audio/world.js';
import { Sim } from '../src/sim/sim.js';
import { UNITS, BUILDINGS, CIVS } from '../src/sim/data.js';

const cam = (o) => ({ x: 80, z: 80, yaw: 0, dist: 27, ...o });
test('Jeder Klang hat Regeln, jede Regel einen Klang, Wiederholtes mehrere Fassungen', () => {
  assert.deepEqual(Object.keys(SOUNDS).sort(), Object.keys(DEF).sort()); for (const n in DEF) assert.ok(LIMITS[DEF[n].cat], n);
  for (const n of ['musket', 'cannon', 'clash', 'chop', 'pick', 'hammer', 'step_grass', 'hoof', 'bird', 'pain', 'boom']) assert.ok(SOUNDS[n][0] >= 5, n); for (const c in CIVS) for (const k of ['sel', 'go', 'atk', 'work']) assert.ok(SOUNDS[`v_${c}_${k}`]);
});
test('Klänge sind sauber: endlich, nicht übersteuert, ohne Gleichspannung, jede Fassung anders', () => {
  for (const n in SOUNDS) { const two = [0, Math.min(1, SOUNDS[n][0] - 1)].map((i) => variant(n, i)); for (const y of two) { let m = 0, d = 0; for (const v of y) { if (!Number.isFinite(v)) assert.fail(n); m = Math.max(m, Math.abs(v)); d += v; } assert.ok(m > 0.08 && m <= 0.96, `${n} ${m}`); assert.ok(Math.abs(d / y.length) < 0.02, `${n} Gleichspannung`); assert.ok(Math.abs(y.at(-1)) < 0.01, `${n} endet hart`); } if (SOUNDS[n][0] > 1) assert.notDeepEqual(two[0].slice(0, 3000), two[1].slice(0, 3000), n); }
});
test('Klangflächen laufen ohne Knacken um', () => { for (const n of Object.keys(LOOPS)) { const y = bed(n); let big = 0; for (let i = 1; i < y.length; i++) big = Math.max(big, Math.abs(y[i] - y[i - 1])); assert.ok(Math.abs(y[0] - y.at(-1)) <= big, n); assert.ok(y.length >= 5 * RATE); } });
test('Die Kamera hört: ferner ist leiser, dumpfer, später; Feinheiten gibt es nur nah', () => {
  const d = DEF.musket, a = hear(d, 80, 80, cam()), b = hear(d, 130, 80, cam()); assert.ok(b.g < a.g && b.lp < a.lp && b.delay > 0 && a.delay === 0 && b.wet > a.wet); assert.ok(b.pan > 0.5 && hear(d, 30, 80, cam()).pan < -0.5); assert.ok(hear(d, 80, 40, cam({ yaw: Math.PI / 2 })).pan > 0.5, 'dreht mit der Kamera');
  assert.ok(hear(DEF.step_grass, 80, 80, cam({ dist: 14 })).g > 0.05); assert.equal(hear(DEF.step_grass, 80, 80, cam({ dist: 60 })).g, 0); assert.ok(hear(DEF.cannon, 80, 80, cam({ dist: 150 })).g > 0.15);
});
test('Tausend Schützen werden zu Salven gebündelt', () => {
  const b = new Bundler(); for (let i = 0; i < 1000; i++) b.add('musket', 70 + (i % 20), 75 + ((i / 20) % 10), 1, 50); const l = b.flush(1, cam({ dist: 50 })); assert.ok(l.length <= 12, String(l.length)); assert.ok(l.every((e) => e.n.startsWith('volley'))); b.add('musket', 80, 80, 1, 20); assert.equal(b.flush(3, cam({ dist: 20 }))[0].n, 'musket');
  b.add('musket', 81, 80, 1, 150); assert.equal(b.flush(5, cam({ dist: 150 }))[0].n, 'musket_far');
});
test('Stimmgrenzen halten, Wichtiges verdrängt Unwichtiges', () => {
  const v = new Voices(); for (let i = 0; i < 50; i++) v.ask('step', 0.1, 10, 0); assert.equal(v.count('step'), LIMITS.step); const r = v.ask('step', 0.5, 10, 0); assert.ok(r.out); assert.equal(v.ask('step', 0.05, 10, 0), null); for (const c in LIMITS) for (let i = 0; i < 40; i++) v.ask(c, 1 + Math.random(), 10, 0); assert.ok(v.on.length <= TOTAL); v.ask('ui', 1, 20, 11); assert.equal(v.on.length, 1);
});
test('Keine Fassung zweimal hintereinander, alle kommen dran', () => { const b = new Bag(); let last = -1; const seen = new Set(); for (let i = 0; i < 300; i++) { const k = b.next('x', 5); assert.notEqual(k, last); last = k; seen.add(k); } assert.equal(seen.size, 5); });
test('Schritte fallen mit dem Aufsetzen der Beine zusammen', () => {
for (const [g, off] of [['lauf', [0, 0.5]], ['schritt', GANG.schritt.off], ['trab', [0, 0.5]], ['galopp', GANG.galopp.off]]) { let last = footfall(0, g), n = 0; for (let i = 1; i < 4000; i++) { const ph = i / 1000 + 1e-7, k = footfall(ph, g); if (k !== last) { last = k; n++; assert.ok(off.some((o) => { const f = (ph + o) % 1; return f < 0.002 || f > 0.998; }), g + ph); } } assert.ok(n >= off.length * 4 - 1 && n <= off.length * 4, g + n); }
});
test('Umschau zählt nur Sichtbares und kennt den Boden', () => {
  const s = new Sim({}), tc = s.buildings.find((b) => b.owner === 0), l = cam({ x: tc.x, z: tc.z }); assert.ok(census(s, l, () => true).city > 0); const c = census(s, l, () => false); assert.equal(c.city + c.civ + c.army, 0); assert.ok(['grass', 'dirt', 'sand'].includes(surface(s, tc.x, tc.z))); assert.equal(surface(s, tc.x, tc.z, 1), 'snow'); assert.equal(surface(s, 0.5, 0.5), 'water');
  const big = new Sim({}); for (let i = 0; i < 3000; i++) big.units.push({ ...big.units[0], x: 40 + (i % 60), z: 40 + ((i / 60) | 0), anim: 'walk', def: UNITS.musketeer }); const t = performance.now(); for (let i = 0; i < 20; i++) census(big, l, () => true); assert.ok((performance.now() - t) / 20 < 12, 'Umschau über 3000 Einheiten bleibt schnell'); assert.ok(BUILDINGS.house);
});
