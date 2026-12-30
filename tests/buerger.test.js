// Einwohner: Steuern, Rationen, Zufriedenheit, Zuzug, Abwanderung, Speichern.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { STEUERN, RATIONEN, STIMMUNG, EINFLUSS, MONAT, bedarf, saldo, einfluesse } from '../src/sim/buerger.js';

const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
/** Stadt mit k Häusern, ohne Gegner */
function stadt(k = 6) {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7, rules: { ereignisse: 'aus' } }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0);
  let n = 0; for (let r = 6; r < 22 && n < k; r += 2) for (let a = 0; a < 12 && n < k; a++) { const [x, z] = s.snap('house', tc.x + Math.round(Math.cos(a / 1.91) * r), tc.z + Math.round(Math.sin(a / 1.91) * r)); if (s.canPlace('house', x, z)) { s.addBuilding('house', 0, x, z, true); n++; } }
  p.food = p.coin = 5000; lauf(s, 40); return { s, p, v: p.w.stadt, tc };
}

test('Die Startwerte entsprechen der Vorgabe', () => {
  assert.deepEqual(STEUERN.map((q) => [q.gold, q.zuf]), [[-100, 12], [-50, 6], [0, 4], [50, 2], [100, 0], [150, -3], [200, -6], [300, -10], [400, -16], [500, -25], [650, -40]]);
  assert.deepEqual(RATIONEN.map((q) => [q.teil * 100, q.zuf]), [[0, -30], [25, -20], [50, -12], [75, -5], [100, 0], [125, 4], [150, 7], [200, 10]]);
  assert.deepEqual(STIMMUNG.map((q) => q.ab), [95, 85, 70, 60, 50, 40, 30, 20, 10, 0]);
});
test('Steuern fließen einmal im Monat nach Einwohnern, Unterstützung kostet', () => {
  for (const [stufe, zeichen] of [[4, 1], [0, -1]]) {
    const { s, p, v } = stadt(); assert.ok(s.cmd(0, { c: 'stadt', k: 'steuer', v: stufe })); lauf(s, MONAT - (s.tick % MONAT) - 1); const vor = p.coin, n = v.n; lauf(s, 25);
    const soll = (n / 100) * STEUERN[stufe].gold; assert.ok(Math.abs(p.coin - vor - soll) < 2, `${p.coin - vor} statt ${soll}`); assert.equal(Math.sign(soll), zeichen); assert.equal(v.berichte.length, 1); assert.ok(Math.abs(saldo(v.berichte[0]) - soll) < 2);
  }
});
test('Rationen kosten Nahrung nach der gewählten Stufe', () => {
  const { s, p, v } = stadt(), iss = (r) => { s.cmd(0, { c: 'stadt', k: 'ration', v: r }); const a = p.food; lauf(s, 400); return a - p.food; };
  const halb = iss(2), voll = iss(4), doppelt = iss(7); assert.equal(Math.round(iss(0)), 0); assert.ok(halb > 0 && Math.abs(voll / halb - 2) < 0.2 && Math.abs(doppelt / voll - 2) < 0.2, `${halb} ${voll} ${doppelt}`); assert.ok(bedarf(v, 4) > 0);
});
test('Der Wert nähert sich dem Ziel und summiert dauerhafte Vorteile nicht auf', () => {
  const { s, v } = stadt(); lauf(s, 6000); const a = v.zuf, z = v.ziel; assert.equal(z, Math.min(100, Math.max(0, 50 + v.gruende.reduce((n, g) => n + g[1], 0)))); assert.ok(Math.abs(a - z) < 6, `${a} ${z}`); lauf(s, 2400); assert.ok(v.zuf <= 100 && v.zuf - a < 12); for (const [k] of v.gruende) assert.ok(EINFLUSS[k], k);
  s.cmd(0, { c: 'stadt', k: 'steuer', v: 10 }); const vor = v.zuf; lauf(s, 40); assert.ok(vor - v.zuf <= 1.3, 'kein Sprung'); lauf(s, 2400); assert.ok(v.zuf < vor - 20);
});
test('Zufriedene Städte wachsen bis zum Wohnraum, unzufriedene schrumpfen nur bis zum Kern', () => {
  const { s, p, v } = stadt(); const n = v.n; s.cmd(0, { c: 'stadt', k: 'steuer', v: 2 }); lauf(s, 9000); assert.ok(v.n > n && v.n <= v.raum + 1e-6, `${v.n} von ${v.raum}`);
  s.cmd(0, { c: 'stadt', k: 'steuer', v: 10 }); s.cmd(0, { c: 'stadt', k: 'ration', v: 0 }); lauf(s, 20000); assert.ok(v.zuf < 25, `${v.zuf}`); assert.ok(v.n < v.raum * 0.5 && v.n >= v.raum * 0.3 - 1e-6); assert.ok(p.w.zuf < 0 && p.w.zuf >= -2);
  s.cmd(0, { c: 'stadt', k: 'steuer', v: 2 }); s.cmd(0, { c: 'stadt', k: 'ration', v: 5 }); p.food = 9000; lauf(s, 12000); assert.ok(v.zuf > 50, `erholt sich: ${v.zuf}`);
});
test('Leere Speicher bringen Hunger, volle beenden ihn', () => {
  const { s, p, v } = stadt(); for (const u of s.units) if (u.owner === 0) s.setOrder(u, null); p.food = 0; lauf(s, 600); assert.ok(v.hunger > 0.9); assert.ok(v.gruende.some((g) => g[0] === 'hunger' && g[1] === -35)); p.food = 4000; lauf(s, 600); assert.equal(v.hunger, 0);
});
test('Nur wirklich geerntete Sorten zählen zur Vielfalt', () => {
  const { s, p, v } = stadt(), wert = () => einfluesse(s, p, s.buildings.filter((b) => b.owner === 0)).find((g) => g[0] === 'vielfalt')?.[1] || 0; v.sorten = {}; assert.equal(wert(), 0); v.sorten = { berry: s.tick, deer: s.tick, weizen: s.tick }; assert.equal(wert(), 4); v.sorten.deer = s.tick - 99999; assert.equal(wert(), 2);
});
test('Falsche Befehle werden abgelehnt; Szenario und Schalter lassen das System aus', () => {
  const { s } = stadt(2); for (const c of [{ k: 'steuer', v: 11 }, { k: 'steuer', v: -1 }, { k: 'steuer', v: 1.5 }, { k: 'zuf', v: 1 }, { k: 'ration', v: '4' }]) assert.equal(s.cmd(0, { c: 'stadt', ...c }), false);
  const q = new Sim(sandboxOptions({ sub: 'creative', seed: 7, age: 2 })); q.cmd(0, { c: 'sb', do: 'set', k: 'buerger', v: false }); assert.equal(q.sb.buerger, false); lauf(q, 1300); assert.equal(q.players[0].w.stadt?.berichte.length || 0, 0);
});
test('Alte Spielstände ohne Einwohner bekommen sie beim Laden, neue laufen genau weiter', () => {
  const { s } = stadt(); lauf(s, 700); const d = JSON.parse(JSON.stringify(snapshot(s))), a = restore(d); lauf(s, 1500); lauf(a, 1500); assert.deepEqual(JSON.parse(JSON.stringify(a.players[0].w)), JSON.parse(JSON.stringify(s.players[0].w)));
  for (const p of d.players) delete p.w.stadt; const b = restore(d); lauf(b, 60); assert.ok(b.players[0].w.stadt.n > 0);
});
