import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { SUBMODES, sandboxOptions } from '../src/sim/sandbox.js';

const world = (sub) => new Sim(sandboxOptions({ sub }));
const run = (s, sec) => { for (let i = 0; i < sec * 20; i++) { s.step1(); s.events.length = 0; } };
const sb = (s, c) => s.cmd(0, { c: 'sb', ...c });

test('Untermodi der ersten Hälfte starten, laufen und enden nie', () => {
  for (const sub of Object.keys(SUBMODES).slice(0, 7)) { const s = world(sub); run(s, 40); assert.equal(s.over, null, sub); assert.equal(s.sb.sub, sub); for (const u of s.units) assert.ok(Number.isFinite(u.x + u.z + u.hp), sub); }
  const s = world('battle'); sb(s, { do: 'killall' }); run(s, 20); assert.equal(s.over, null, 'auch ohne Einheiten geht es weiter');
});
