import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { MODES, PACKS, packCost, TRUCE } from '../src/sim/modes.js';
import { snapshot, restore } from '../src/sim/save.js';
import { N, NEUTRAL } from '../src/sim/data.js';

const run = (s, sec, ev) => { for (let i = 0; i < sec * 20 && !s.over; i++) { s.step1(); ev?.push(...s.events); s.events.length = 0; } };
const game = (mode, n = 2, o = {}) => new Sim({ mode, civs: ['albion', 'nordmark', 'sahran', 'albion'].slice(0, n), ai: Array(n).fill(false), seed: 3, ...o });
const tc = (s, o) => s.buildings.find((b) => b.owner === o && b.type === 'towncenter');
const duel = (s, a, b) => { const c = tc(s, 0), x = s.addUnit('musketeer', a, c.x + 9, c.z), y = s.addUnit('pikeman', b, c.x + 12, c.z); return [x, y]; };

test('Karten für drei und vier Spieler: alle Basen, Handelsplätze und der Hügel sind verbunden', () => {
  for (let seed = 1; seed <= 16; seed++) for (const hill of [0, 5]) {
    const s = game('supremacy', 4, { seed, rules: { hill } }); s.path.who = 0; const seen = s.path.flood(37, 129), on = (x, z) => seen[(z | 0) * N + (x | 0)];
    for (let p = 0; p < 4; p++) assert.ok(s.units.filter((u) => u.owner === p).every((u) => on(u.x, u.z)), `Karte ${seed}, Basis ${p}`);
    assert.equal(s.sites.length, 4, `Karte ${seed}`); for (const q of s.sites) assert.ok(on(q.x, q.z), `Karte ${seed}, Handelsplatz`); if (hill) assert.ok(on(s.hill.x, s.hill.z + 4), `Karte ${seed}, Hügel`);
    for (const r of ['food', 'wood', 'coin']) for (const b of s.map.bases) assert.ok(s.res.some((e) => e.res === r && Math.hypot(e.x - b.x, e.z - b.z) < 30), `Karte ${seed}: ${r} fehlt`);
  }
});

test('Jeder Modus startet und läuft mit KI', () => { for (const m in MODES) { const n = MODES[m].min || 2, s = game(m, n, { ai: Array(n).fill(true) }); run(s, 40); assert.equal(s.over, null, m); assert.ok(s.players.every((p) => Number.isFinite(s.score(p))), m); } });

test('Vertrag: kein Schaden, kein fremdes Gebiet, danach Krieg', () => {
  const s = game('treaty', 2, { rules: { treaty: 1 } }), [a, b] = duel(s, 0, 1), ev = [], e = tc(s, 1);
  run(s, 20, ev); assert.equal(a.hp, a.maxHp); assert.equal(b.hp, b.maxHp); assert.equal(s.cmd(0, { c: 'smart', ids: [a.id], t: b.id, x: b.x, z: b.z }), false); assert.equal(s.cmd(0, { c: 'move', ids: [a.id], x: e.x, z: e.z + 6 }), false);
  run(s, 60, ev); assert.ok(ev.some((q) => q.e === 'war')); assert.ok(a.hp < a.maxHp || b.hp < b.maxHp); assert.ok(s.cmd(0, { c: 'move', ids: [a.id], x: e.x, z: e.z + 6 }));
});

test('Verbündete: kein Beschuss, gemeinsame Sicht, offene Tore, gemeinsamer Sieg', () => {
  const s = game('supremacy', 4, { teams: [0, 1, 0, 1] }), [a, b] = duel(s, 0, 2); run(s, 15); assert.equal(a.hp, a.maxHp); assert.equal(b.hp, b.maxHp);
  const t = tc(s, 2); assert.ok(s.visible(t.x, t.z)); assert.ok(!s.visible(tc(s, 1).x, tc(s, 1).z));
  const w = [-1, 0, 1].map((i) => s.addBuilding('wall', 2, t.x + i, t.z + 9, true)); s.cmd(2, { c: 'gate', b: w[1].id }); s.path.who = 0; assert.ok(s.path.freeAt(t.x, t.z + 9)); s.path.who = 1; assert.ok(!s.path.freeAt(t.x, t.z + 9));
  const vor = s.players[2].food; assert.ok(s.cmd(0, { c: 'tribute', to: 2, res: 'food', n: 100 })); assert.equal(s.players[2].food, vor + 90); assert.equal(s.cmd(0, { c: 'tribute', to: 1, res: 'food', n: 100 }), false);
  s.destroy(tc(s, 1), null); assert.equal(s.over, null); assert.ok(!s.units.some((u) => u.owner === 1)); s.destroy(tc(s, 3), null); assert.deepEqual(s.over.winners, [0, 2]);
});

test('Jeder gegen jeden: Ausgeschiedene verschwinden, der Letzte gewinnt', () => { const s = game('supremacy', 3, { ai: [true, false, false] }); s.destroy(tc(s, 1), null); assert.equal(s.over, null); assert.ok(s.hostile(0, 2)); s.cmd(2, { c: 'resign' }); assert.equal(s.over.winner, 0); assert.equal(s.over.how, 'aufgabe'); });

test('Diplomatie: Angebot, Annahme, Verrat mit Schonfrist', () => {
  const s = game('diplomacy', 3), [a, b] = duel(s, 0, 1); assert.ok(s.cmd(1, { c: 'ally', to: 0 })); assert.ok(!s.friend(0, 1)); assert.ok(s.cmd(0, { c: 'ally', to: 1 })); assert.ok(s.friend(0, 1)); assert.equal(s.cmd(2, { c: 'ally', to: 0 }), false, 'höchstens ein Verbündeter');
  run(s, 10); assert.equal(b.hp, b.maxHp); assert.ok(s.cmd(0, { c: 'break', to: 1 })); run(s, TRUCE - 2); assert.equal(b.hp, b.maxHp, 'Schonfrist'); run(s, 12); assert.ok(b.hp < b.maxHp || a.hp < a.maxHp);
});

test('Königsmord: der Tod des Regenten entscheidet, nicht das Stadtzentrum', () => { const s = game('regicide'), k = s.units.find((u) => u.type === 'regent' && u.owner === 1); s.cmd(1, { c: 'garrison', ids: [k.id], t: tc(s, 1).id }); run(s, 12); assert.equal(tc(s, 1).inside.length, 1); s.destroy(tc(s, 1), null); assert.equal(s.over, null); s.kill(k, null); assert.equal(s.over.winner, 0); });

test('König des Hügels: einnehmen, umkämpfen, halten', () => {
  const s = game('hill', 2, { rules: { hill: 1 } }), h = s.hill, a = s.addUnit('musketeer', 0, h.x + 4, h.z); run(s, 12); assert.equal(h.p, 0); const l = h.left[0];
  const b = s.addUnit('regent', 1, h.x - 4, h.z); run(s, 3); assert.ok(h.left[0] < l, 'Zivilisten zählen nicht'); s.kill(b, null); run(s, 70); assert.equal(s.over.how, 'hill'); assert.equal(s.over.winner, 0); assert.ok(s.get(a.id));
});

test('Imperiumskrieg: Bauwagen errichtet ein Gebäude kostenlos', () => { const s = game('empire'), w = s.units.find((u) => u.type === 'wagon' && u.owner === 0), p = s.players[0], h = p.wood; assert.equal(p.age, 1); let id = 0; for (let r = 7; r < 20 && !id; r++) id = s.cmd(0, { c: 'build', ids: [w.id], type: 'barracks', x: w.x + r, z: w.z }); assert.ok(id); assert.equal(p.wood, h); run(s, 45); assert.ok(s.get(id).done); assert.ok(!s.get(w.id)); });

test('Wirtschaftsmogul, Unabhängigkeit, Deathmatch, Zeitgrenze und Endzeitalter', () => {
  const t = game('tycoon', 2, { rules: { score: 700 } }), p = t.players[0]; t.addBuilding('market', 0, tc(t, 0).x + 8, tc(t, 0).z, true); p.wood = p.coin = 2000; const c = packCost(p, 0), g = p.gather.food; assert.ok(t.cmd(0, { c: 'package', i: 0 })); assert.equal(p.wood, 2000 - c.wood); assert.ok(p.gather.food > g); assert.ok(packCost(p, 0).wood > c.wood); assert.equal(PACKS.length, 3); assert.ok(t.cost(p, 'musketeer').food > 100);
  p.stats.gathered = 5200; run(t, 2); assert.equal(p.ships, 1, 'Meilenstein'); p.stats.gathered = 7100; run(t, 2); assert.equal(t.over.how, 'punkte');
  const u = game('independence'); u.xp(u.players[0], 999); assert.equal(u.players[0].ships, 0); u.players[0].ships = 1; assert.equal(u.cmd(0, { c: 'ship', card: 'wood300' }), false);
  const d = game('deathmatch'); assert.equal(d.players[0].popCap, 200); d.destroy(tc(d, 1), null); run(d, 2); assert.equal(d.over, null); for (const e of d.units.filter((q) => q.owner === 1 && q.type === 'settler')) d.kill(e, null); run(d, 2); assert.equal(d.over.winner, 0);
  const z = game('supremacy', 2, { rules: { time: 1, endAge: 0 } }); z.players[1].stats.gathered = 5000; z.players[0].food = 9999; assert.equal(z.cmd(0, { c: 'age', b: tc(z, 0).id, pol: 0 }), false); run(z, 61); assert.equal(z.over.how, 'zeit'); assert.equal(z.over.winner, 1);
});

for (const [m, n] of [['diplomacy', 4], ['hill', 3]]) test(`Spielstand mit ${n} Spielern läuft gleich weiter (${m})`, () => {
  const a = game(m, n, { ai: Array(n).fill(true) }); run(a, 270); const sig = (s) => JSON.stringify([s.players.map((p) => [p.food, p.wood, p.xp]), s.units.map((u) => [u.id, u.x, u.z, u.hp]), s.rel, s.hill]);
  const b = restore(JSON.parse(JSON.stringify(snapshot(a)))); assert.equal(sig(b), sig(a)); run(a, 60); run(b, 60); assert.equal(sig(b), sig(a));
});

test('Spielstände der ersten Fassung werden übernommen', () => {
  const a = game('supremacy', 2, { ai: [false, true] }); run(a, 30); const d = JSON.parse(JSON.stringify(snapshot(a))); d.v = 1; d.opts = { seed: 3, civs: ['albion', 'nordmark'], level: 'normal', ai: [false, true], start: 'standard' }; for (const k of ['rel', 'truce', 'offers', 'hill', 'sc']) delete d[k];
  for (const l of [d.units, d.treasures, d.res]) for (const e of l) if (e.owner === NEUTRAL) e.owner = 2; const b = restore(d); assert.ok(b.units.some((u) => u.owner === NEUTRAL)); assert.ok(!b.units.some((u) => u.owner === 2)); run(a, 40); run(b, 40); assert.deepEqual(b.units.map((u) => [u.id, u.x]), a.units.map((u) => [u.id, u.x]));
});
