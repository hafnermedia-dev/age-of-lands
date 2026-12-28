import test from 'node:test';
import assert from 'node:assert/strict';
import { BAND, RATE, pitches, sample, hall } from '../src/music/voices.js';
import { Composer, Mood, PIECES, ENTRY } from '../src/music/score.js';
import { Sim } from '../src/sim/sim.js';

const mood = (o) => Object.assign(new Mood(), { fresh: false }, o), kinds = (b) => new Set(b.flatMap((x) => x.notes.map((n) => n.i)));
const play = (m, n, seed = 5, c = new Composer(seed)) => Array.from({ length: n }, () => c.bar(m));

test('Instrumente klingen in der richtigen Tonhöhe und übersteuern nicht', () => {
  for (const n in BAND) for (const p of pitches(n)) {
    const y = sample(n, p); let m = 0; for (const v of y) { assert.ok(Number.isFinite(v)); m = Math.max(m, Math.abs(v)); } assert.ok(m > 0.05 && m <= 0.96, `${n} ${p}: Spitze ${m}`);
    if (n === 'drum' || n === 'timpani') continue;
    // Tonhöhe über die Selbstähnlichkeit im Umkreis eines Halbtons
    const f = 440 * 2 ** ((p - 69) / 12), T = RATE / f, k = Math.max(1, Math.round(300 / T)), a = 5000, L = 5000; let best = -1, at = 0, e0 = 0; for (let i = 0; i < L; i++) e0 += y[a + i] ** 2;
    for (let d = Math.floor(T * k * 0.95); d <= Math.ceil(T * k * 1.05); d++) { let s = 0; for (let i = 0; i < L; i++) s += y[a + i] * y[a + i + d]; if (s > best) { best = s; at = d; } }
    const cents = 1200 * Math.log2((T * k) / at); assert.ok(Math.abs(cents) < 14, `${n} ${p}: ${cents.toFixed(1)} Cent daneben`); assert.ok(best / e0 > 0.2, `${n} ${p}: kein klarer Ton ${best / e0}`);
  }
  assert.equal(hall(1).length, 2);
});
test('Themen füllen ihre Takte genau, kein Melodieton fällt aus dem Tonumfang', () => {
  for (const p of PIECES) for (const s of ['A', 'B']) { assert.equal(p[s].mel.length, 8); assert.equal(p[s].ch.length, 8); p[s].mel.forEach((b, i) => assert.equal(b.reduce((a, n) => a + n[1], 0), p.beats, `${p.name} ${s} Takt ${i + 1}`)); }
  let bad = 0; const c = new Composer(3), add = c.add; c.add = function (i, p, ...r) { if (p < BAND[i].lo || p > BAND[i].hi) bad++; add.call(this, i, p, ...r); }; for (const o of [{ g: 1 }, { g: 0.3 }, { g: 1, stage: 2, heat: 1 }, { g: 0.2, stage: 2, heat: 0.6 }, { g: 1, calm: 0 }]) play(mood(o), 120, 0, c); assert.equal(bad, 0);
});
test('Die Besetzung wächst mit der Siedlung', () => {
  const small = kinds(play(mood({ g: 0 }), 120)), mid = kinds(play(mood({ g: 0.42 }), 120)), big = kinds(play(mood({ g: 1 }), 120));
  assert.deepEqual([...small].sort(), ['flute', 'guitar']); assert.ok(mid.size > small.size && big.size > mid.size); assert.equal(big.size, Object.keys(ENTRY).length); for (const i in ENTRY) assert.ok(big.has(i), i);
  const p = new Sim({}).players[0], a = Mood.growth(p); p.pop = 80; const b = Mood.growth(p); p.age = 3; const c = Mood.growth(p); p.stats.gathered = 30000; const d = Mood.growth(p); assert.ok(a < 0.1 && a < b && b < c && c < d && d <= 1, [a, b, c, d].join());
});
test('Krieg, Klage und Rückkehr zum Frieden gehen ineinander über', () => {
  const m = mood({ g: 0.8 }), c = new Composer(9), seq = [], bpm = []; m.cells.add((5 << 8) | 5); let t = 0; const sim = { ents: new Map(), players: [] }, peaks = [];
  while (t < 260) { if (t > 30 && t < 70) for (let i = 0; i < 12; i++) m.event({ e: 'shot', x: 85, z: 85 }, sim); const b = c.bar(m), s = (b.beats * 60) / b.bpm; if (seq.at(-1) !== b.mode) seq.push(b.mode); bpm.push(b.bpm); if (b.mode === 'war') peaks.push(t); for (let i = 0; i < 20; i++) { m.goal = m.g; m.update(s / 20); } t += s; }
  assert.deepEqual(seq, ['peace', 'war', 'lament', 'peace']); assert.ok(peaks[0] < 42, `Krieg beginnt bei ${peaks[0]}`); assert.ok(peaks.at(-1) > 70 && peaks.at(-1) < 105, `endet bei ${peaks.at(-1)}`); assert.equal(m.calm, 1); assert.ok(Math.max(...bpm) > 105);
});
test('Jagd und ferne Kämpfe lösen keine Kriegsmusik aus', () => {
  const m = mood({ g: 0.5 }); m.cells.add(0); const sim = { ents: new Map([[7, { def: { tags: ['civil'] } }]]) }; for (let i = 0; i < 100; i++) { m.event({ e: 'shot', id: 7, x: 3, z: 3 }, sim); m.event({ e: 'cannon', x: 150, z: 150 }, sim); } m.update(1); assert.equal(m.stage, 0); assert.equal(m.act, 0);
});
test('Die Musik wiederholt sich nicht Takt für Takt', () => { const l = play(mood({ g: 0.6 }), 200).map((b) => b.notes.map((n) => `${n.i}${n.p}@${n.t.toFixed(1)}`).join()); assert.ok(new Set(l).size > 180, String(new Set(l).size)); });
