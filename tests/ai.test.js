import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { N } from '../src/sim/data.js';

const run = (s, sec) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); s.events.length = 0; } };
const settlers = (s, p = 0) => s.units.filter((u) => u.owner === p && u.type === 'settler');

test('KI gegen KI: Partie entwickelt sich und bleibt gültig', () => {
  const s = new Sim({ ai: [true, true], level: 'hard', seed: 5 }), t0 = Date.now(); let worst = 0;
  for (let m = 0; m < 25 && !s.over; m++) {
    for (let i = 0; i < 1200 && !s.over; i++) { const t = performance.now(); s.step1(); worst = Math.max(worst, performance.now() - t); s.events.length = 0; }
    const f = (p) => `Z${p.age + 1} ${settlers(s, p.id).length}S ${s.units.filter((u) => u.owner === p.id && u.type !== 'settler').length}M F${p.food | 0} H${p.wood | 0} M${p.coin | 0}`;
    if (m % 3 === 2) console.log(`${m + 1} min | ${s.players.map(f).join(' | ')}`);
    for (const p of s.players) for (const r of ['food', 'wood', 'coin']) assert.ok(p[r] >= -0.01 && Number.isFinite(p[r]), r);
    for (const u of s.units) assert.ok(u.x >= 0 && u.x < N && Number.isFinite(u.z));
  }
  console.log('Ende:', s.over, 'nach', (s.tick / 1200).toFixed(1), 'min; Takt Ø', ((Date.now() - t0) / s.tick).toFixed(2), 'ms, max', worst.toFixed(1), 'ms');
  assert.ok(Math.max(...s.players.map((p) => p.age)) >= 2);
  assert.ok(s.players.every((p) => p.stats.kills > 0));
});

test('Gleiche Eingaben ergeben gleichen Verlauf', () => {
  const sig = () => { const s = new Sim({ ai: [true, true], seed: 9 }); run(s, 240); return s.units.map((u) => `${u.type}${u.x.toFixed(4)},${u.z.toFixed(4)}`).join(); };
  assert.equal(sig(), sig());
});
