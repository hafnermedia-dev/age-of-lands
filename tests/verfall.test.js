// Erlegtes Wild und Gefallene: begrenzte Nahrung, Verderben, Skelette; dazu die aufklappende Schatztruhe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { FRISCH, FAUL, zustand } from '../src/sim/wild.js';
import { snapshot, restore } from '../src/sim/save.js';
import { lese } from '../src/render/asset.js';

const neu = (sandbox) => new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus', ...(sandbox && { sandbox: true }) } });
const lauf = (s, n, E = []) => { for (let i = 0; i < n; i++) { s.step1(); E.push(...s.events); s.events.length = 0; } return E; };
const hirsch = (s) => s.res.find((r) => r.type === 'deer'), erlegt = (s) => { const d = hirsch(s); d.dead = true; d.tod = s.tick; return d; };

test('Ein erlegtes Tier bleibt erst frisch, verdirbt dann und lässt sein Gerippe zurück', () => {
  const s = neu(), d = erlegt(s); lauf(s, FRISCH); assert.equal(d.amount, d.max); assert.equal(zustand(s, d).name, 'verdirbt'); lauf(s, FAUL / 2); assert.ok(Math.abs(d.amount - d.max / 2) < 2, `${d.amount}`);
  const E = lauf(s, FAUL / 2 + 5); assert.ok(!s.get(d.id)); const e = E.find((q) => q.e === 'res-' && q.id === d.id); assert.ok(e && e.dir != null, 'das Ereignis meldet die Lage für das Skelett');
});
test('Lebendes Wild verdirbt nicht', () => { const s = neu(), n = s.res.filter((r) => r.type === 'deer').length; lauf(s, FRISCH + FAUL + 20); assert.equal(s.res.filter((r) => r.type === 'deer').length, n); });
test('Siedler bergen nur, was am Tier ist', () => {
  const s = neu(), d = erlegt(s), p = s.players[0], U = s.units.filter((u) => u.owner === 0 && u.type === 'settler'); for (const r of [...s.res]) if (r.type === 'deer' && r !== d) s.removeRes(r);
  for (const u of U) { u.x = u.px = d.x + 0.5; u.z = u.pz = d.z; } const vor = p.food; s.cmd(0, { c: 'smart', ids: U.map((u) => u.id), x: d.x, z: d.z, t: d.id }); for (let i = 0; i < FRISCH + FAUL && s.get(d.id); i++) lauf(s, 1);
  assert.ok(!s.get(d.id)); const da = p.stats.gathered; assert.ok(da > 100 && da <= d.max * p.gather.food * 1.2, `${da}, vorher ${vor}`); // bis zu 20 % mehr durch Zufriedenheit
});
test('Schalter und unendliche Vorkommen halten das Wild haltbar', () => {
  for (const k of ['verfall', 'infinite']) { const s = neu(true); s.cmd(0, { c: 'sb', do: 'set', k, v: k === 'infinite' }); const d = erlegt(s); lauf(s, FRISCH + 200); assert.equal(d.amount, d.max, k); assert.equal(zustand(s, d).name, 'haltbar'); }
});
test('Spielstände: die Frist läuft weiter, ältere Stände beginnen sie neu', () => {
  const s = neu(), d = erlegt(s); lauf(s, 100); const a = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.equal(a.get(d.id).tod, d.tod);
  delete d.tod; const b = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(b, 1); assert.ok(b.get(d.id).tod >= 100 && b.get(d.id).amount === d.max);
});

const { verfall, ZEIT, NUR_GEBEIN } = await import('../src/render/gefallene.js'), { stand, DAUER } = await import('../src/render/truhe.js');
test('Gefallene: erst Körper, dann Skelett, dann nichts', () => {
  assert.deepEqual(verfall(1), { koerper: 0, gebein: false, tief: 0, weg: false }); const m = verfall(ZEIT.liegt + ZEIT.zerfall / 2); assert.ok(m.koerper > 0.4 && m.koerper < 0.6 && m.gebein); const g = verfall(NUR_GEBEIN); assert.ok(g.koerper === 1 && g.gebein && !g.weg);
  assert.ok(verfall(ZEIT.liegt + ZEIT.zerfall + ZEIT.gebein + ZEIT.sinkt).weg); assert.ok(verfall(-5).weg, 'nach dem Zurückspulen');
});
test('Truhe: Deckel klappt nach hinten auf, leuchtet, verlischt und verschwindet', () => {
  assert.equal(Math.abs(stand(0).winkel) + stand(0).licht, 0); const a = stand(DAUER.klappen + 3); assert.ok(a.winkel < -1.8 && a.licht === 1 && a.voll === 1); const e = stand(DAUER.klappen + DAUER.leuchten + DAUER.verloeschen + 0.01); assert.ok(e.licht === 0 && e.voll === 0 && !e.weg); assert.ok(stand(99).weg);
});
const netze = (n) => lese(new Uint8Array(readFileSync(new URL(`../public/assets/models/landschaft/${n}.glb`, import.meta.url))).buffer);
test('Der Deckel zeigt nach außen: seine Oberseite ist von oben zu sehen', async () => {
  const o = await netze('truhe'); for (const n of ['truhe_a', 'deckel_a', 'schatz_a', 'schein_a']) assert.ok(o[n], n);
  const g = o.deckel_a.geometry, p = g.attributes.position, I = g.index; let auf = 0, ab = 0; g.computeBoundingBox(); assert.ok(Math.abs(g.boundingBox.min.z) < 0.03, 'der Ursprung liegt auf dem Scharnier');
  for (let i = 0; i < I.count; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => { const j = I.getX(i + k); return [p.getX(j), p.getY(j), p.getZ(j)]; }); if ((a[1] + b[1] + c[1]) / 3 < 0.15) continue; const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); ny > 0 ? (auf += ny) : (ab -= ny); }
  assert.ok(auf > ab, `${auf} gegen ${ab}`);
});
test('Zu jeder Art, die sterben kann, gibt es ein Skelett in zwei Stufen', async () => { const o = await netze('gebeine'); for (const n of ['mensch_tod', 'mensch_tod2', 'mensch_tod3', 'reiter', 'hirsch', 'wolf', 'zugpferd']) for (const l of 'ab') assert.ok(o[`${n}_${l}`], n + l); });
