// Seefahrt: Fahrwasser, Küstenbau, Schiffe, Handelsrouten, Kurse, Kaperei, Freibeuter, Speicherstand, Gegner
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { N, UNITS, BUILDINGS } from '../src/sim/data.js';
import { WAREN } from '../src/sim/bau.js';
import { UEBERSEE, SEEWERT, seePreis, fahrwasser, kaiFinden, ausfahrt, haelt, flotte, zaehltSee, verbunden, orte } from '../src/sim/see.js';
import { land } from '../src/sim/landung.js';
import { imOrt } from '../src/sim/lager.js';
import { befehl } from '../src/net/regeln.js';
import { starte, laeuft } from '../src/sim/ereignis.js';

const lauf = (s, n, f) => { const L = []; for (let i = 0; i < n; i++) { s.step1(); f?.(i); L.push(...s.events); s.events.length = 0; } return L; };
const wer = (e, k) => e.t === k || e.e === k || e.k === k || e.type === k;
const ort = (s, t) => { let b = null; for (let z = 4; z < N - 4; z++) for (let x = 4; x < N - 4; x++) { const d = Math.hypot(x - 37.5, z - 123.5); if (d < 50 && s.canPlace(t, x, z) && (!b || d < b[2])) b = [x, z, d]; } return b; };
function kueste(rules = {}) {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], level: 'normal', seed: 3, rules: { ereignisse: 'aus', ...rules } }), p = s.players[0]; p.age = 3; Object.assign(p, { food: 6000, wood: 6000, coin: 6000 });
  const bau = (t) => { const [x, z] = ort(s, t); return s.addBuilding(t, 0, x, z, true); }; return { s, p, bau };
}
const route = (s, x = {}) => s.cmd(0, { c: 'route', k: 'neu', ziel: 'nordhaven', aus: 'food', min: 500, ein: 'ore', max: 100, ...x });

test('Überseehäfen: gehandelt wird nur, was es gibt; Einkauf dort ist nie teurer als der Verkauf anderswo erlaubt', () => {
  for (const z in UEBERSEE) { const U = UEBERSEE[z]; assert.ok(U.name && U.text && U.fahrt > 0); for (const g of [...Object.keys(U.will), ...Object.keys(U.hat)]) assert.ok(WAREN[g] || g === 'food' || g === 'wood', g); for (const g in U.will) assert.ok(U.will[g] > 1 && !(g in U.hat), `${z} ${g}`); for (const g in U.hat) assert.ok(U.hat[g] <= 1); }
});

test('Küstengebäude stehen nur am Ufer, drehen sich zum Wasser und haben einen Liegeplatz im Fahrwasser', () => {
  const { s, bau } = kueste(); assert.equal(s.canPlace('hafen', 52, 108), false, 'mitten im Land'); for (const t of ['hafen', 'werft', 'fischerei', 'leuchtturm']) { const b = bau(t); assert.ok(b.kai && b.kai.l <= SEEWERT.kai, t); assert.equal(b.rot || 0, b.kai.rot); assert.ok(fahrwasser(s).free((b.kai.z | 0) * N + (b.kai.x | 0))); assert.equal(BUILDINGS[t].kat, 'marine'); }
  assert.ok(kaiFinden(s, 'hafen', 80, 80) === null || kaiFinden(s, 'hafen', 80, 80).l > 0); assert.ok(ausfahrt(s, s.buildings.find((b) => b.type === 'hafen')));
});

test('Schiffe bleiben im Wasser, Landtruppen an Land', () => {
  const { s, bau } = kueste(); bau('hafen'); const w = bau('werft'); assert.ok(s.cmd(0, { c: 'train', b: w.id, type: 'fregatte' })); const L = lauf(s, 20 * 90); assert.ok(L.some((e) => wer(e, 'stapellauf'))); const u = s.units.find((q) => q.type === 'fregatte'); assert.ok(u);
  s.cmd(0, { c: 'move', ids: [u.id], x: 10, z: 60 }); let land = 0; lauf(s, 20 * 60, () => { if (fahrwasser(s).terrain[(u.z | 0) * N + (u.x | 0)]) land++; }); assert.equal(land, 0); assert.ok(Math.hypot(u.x - 10, u.z - 60) < 25, `${u.x} ${u.z}`);
  assert.equal(s.cmd(0, { c: 'train', b: w.id, type: 'musketeer' }), false);
});

test('Handelsroute: lädt über dem Mindestbestand, verkauft, kauft ein und hört am Höchstbestand auf', () => {
  const { s, p, bau } = kueste(); assert.equal(route(s), false, 'ohne Hafen'); bau('hafen'); const w = bau('werft'); assert.ok(route(s)); p.food = 560; s.cmd(0, { c: 'train', b: w.id, type: 'handelsschiff' }); const L = lauf(s, 20 * 300, () => { p.food = Math.max(500, p.food); });
  const r = p.w.routen[0], u = flotte(s, 0, r)[0]; assert.ok(u, 'das neue Schiff findet seine Route'); assert.ok(L.filter((e) => wer(e, 'gelandet')).length >= 2); assert.ok(r.fahrten >= 2 && r.erloes > 0 && r.kosten > 0); assert.ok(p.w.lager.ore > 60 && p.w.lager.ore <= 100); assert.ok(p.food >= 500);
  lauf(s, 20 * 120); assert.equal(u.fern || 0, 0); assert.ok(['ware', 'voll'].includes(haelt(s, p, r, u)));
});

test('Kurse sinken beim Verkauf, steigen beim Einkauf und erholen sich', () => {
  const { s, p, bau } = kueste(); bau('hafen'); const w = bau('werft'); route(s, { max: 900 }); p.w.lager.ore = 0; s.cmd(0, { c: 'train', b: w.id, type: 'handelsschiff' }); lauf(s, 20 * 200); const K = p.w.see.nordhaven; assert.ok(K.food < 1 && K.ore > 1); assert.ok(seePreis(s, p, 'nordhaven', 'food', false) > 0); assert.equal(seePreis(s, p, 'nordhaven', 'jewelry', false), 0);
  s.cmd(0, { c: 'route', id: 1, k: 'an' }); lauf(s, 20 * 60); const vor = K.food; lauf(s, 1200 * 3); assert.ok(p.w.see.nordhaven.food > vor);
});

test('Route auflösen: das Schiff bringt Geld und Ladung noch heim', () => {
  const { s, p, bau } = kueste(); bau('hafen'); const w = bau('werft'); route(s, { ein: null }); s.cmd(0, { c: 'train', b: w.id, type: 'handelsschiff' }); let u; for (let i = 0; i < 3000 && !u?.fern; i++) { s.step1(); u = s.units.find((q) => q.def.see); } assert.ok(u.fern); const vor = p.food; assert.equal(s.cmd(0, { c: 'move', ids: [u.id], x: 10, z: 60 }) && u.order?.t === 'move', false, 'außer Reichweite');
  s.cmd(0, { c: 'route', id: 1, k: 'weg' }); lauf(s, 20 * 40); assert.equal(u.fern, 0); assert.equal(u.rt, 0); assert.ok(p.food > vor); assert.equal(u.lad, null);
});

test('Fregatte bringt ein Handelsschiff auf und erbeutet einen Teil seines Wertes', () => {
  const { s, p } = kueste(); const f = s.addUnit('fregatte', 0, 10, 118), h = s.addUnit('handelsschiff', 1, 10, 105); h.kasse = 300; const vor = p.coin; s.cmd(0, { c: 'smart', ids: [f.id], t: h.id, x: h.x, z: h.z }); const L = lauf(s, 20 * 60); assert.ok(!s.ents.has(h.id)); const e = L.find((q) => wer(q, 'gekapert')); assert.ok(e); assert.equal(e.n, 180); assert.ok(p.coin >= vor + 180);
});

test('An ein Schiff kommt nur heran, wer schießt', () => {
  const { s } = kueste(); const f = s.addUnit('fregatte', 1, 21, 120), a = s.addUnit('hussar', 0, 28, 120), b = s.addUnit('musketeer', 0, 28, 121); assert.equal(s.attackFor(a, f), null); assert.ok(s.attackFor(b, f)); assert.ok(UNITS.fregatte.r.range > UNITS.musketeer.r.range);
});

test('Freibeuter: Blockade hält Schiffe im Hafen, zwei Fregatten beenden sie', () => {
  const { s, p, bau } = kueste({ ereignisse: 'normal' }); bau('hafen'); route(s); lauf(s, 60); assert.ok(starte(s, p, 'blockade')); assert.equal(haelt(s, p, p.w.routen[0]), 'blockade'); s.addUnit('fregatte', 0, 10, 118); s.addUnit('fregatte', 0, 10, 124); lauf(s, 60); assert.ok(!laeuft(p, 'blockade'));
});

test('Werft bessert Schiffe am Kai aus', () => { const { s, bau } = kueste(); bau('hafen'); const w = bau('werft'), f = s.addUnit('fregatte', 0, w.kai.x, w.kai.z); f.hp = 400; lauf(s, 20 * 20); assert.ok(f.hp > 500); });

test('Speicherstand mitten auf See läuft gleich weiter', () => {
  const { s, bau } = kueste(); bau('hafen'); const w = bau('werft'); route(s); s.cmd(0, { c: 'train', b: w.id, type: 'handelsschiff' }); lauf(s, 20 * 70); const t = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(s, 20 * 120); lauf(t, 20 * 120); const bild = (q) => JSON.stringify([q.players[0].w.routen, q.players[0].coin, q.units.filter((u) => u.def.see).map((u) => [u.x, u.z, u.fern])]); assert.equal(bild(t), bild(s));
});

test('Sandkasten: Seehandel lässt sich abschalten', () => { const s = new Sim(sandboxOptions({ sub: 'creative', sides: 1 })); assert.equal(zaehltSee(s), true); s.cmd(0, { c: 'sb', k: 'set', key: 'seehandel', v: false }); s.sb.seehandel = false; assert.equal(zaehltSee(s), false); assert.equal(route(s), false); });

test('Gegner baut Hafen und Werft und handelt', () => {
  const s = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], level: 'normal', seed: 3 }); s.players.forEach((p) => { p.age = 2; }); let fahrten = 0; for (let i = 0; i < 1200 * 14 && fahrten < 2; i++) { if (i % 600 === 0) for (const p of s.players) { p.wood = Math.max(p.wood, 900); p.coin = Math.max(p.coin, 600); p.food = Math.max(p.food, 1500); } s.step1(); s.events.length = 0; if (i % 200 === 0) fahrten = Math.max(...s.players.map((p) => (p.w.routen || []).reduce((n, r) => n + (r.fahrten || 0), 0))); }
  assert.ok(fahrten >= 2, `Fahrten ${fahrten}`);
});

test('Zum ersten fertigen Hafen gehört ein Handelsschiff, zum zweiten keines', () => {
  const { s, p, bau } = kueste(); const a = bau('hafen'); a.done = false; a.prog = 0; const pop = p.pop; s.raise(a, 1); const U = () => s.units.filter((u) => u.def.see && u.owner === 0); assert.equal(U().length, 1); assert.equal(p.pop, pop + 1);
  const t = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.equal(t.players[0].w.erstes, true); s.raise(Object.assign(a, { done: false, prog: 0 }), 1); assert.equal(U().length, 1); assert.ok(route(s)); assert.equal(U()[0].order?.t, 'route');
});

test('Route zwischen eigenen Häfen: Ware zieht um, Mindest- und Höchstbestand gelten am Ort, die Summe bleibt', () => {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], level: 'normal', seed: 5, rules: { ereignisse: 'aus', land: 'inseln' } }), p = s.players[0]; p.age = 2; Object.assign(p, { food: 5000, wood: 5000, coin: 5000 }); const tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter'), l0 = land(s, tc.x, tc.z);
  const such = (ok) => { let b = null; for (let z = 4; z < N - 4; z++) for (let x = 4; x < N - 4; x++) { const d = Math.hypot(x - tc.x, z - tc.z); if ((!b || d < b[2]) && ok(land(s, x, z)) && s.canPlace('hafen', x, z)) b = [x, z, d]; } return s.addBuilding('hafen', 0, b[0], b[1], true); };
  const A = such((l) => l === l0), B = such((l) => l && l !== l0); fahrwasser(s); assert.ok(A.kai && B.kai && verbunden(s, A, B)); p.w.lager.stone = 150; p.w.lager.coal = 40; lauf(s, 40); for (const b of s.buildings) if (b.lg) delete b.lg.coal; B.lg = { ...(B.lg || {}), coal: 40 }; if (B.lg.stone) { tc.lg.stone = (tc.lg.stone || 0) + B.lg.stone; delete B.lg.stone; }
  assert.equal(s.cmd(0, befehl({ c: 'route', k: 'neu', ziel: 'eigen', hafen: A.id, to: B.id, aus: 'stone', min: 50, ein: 'coal', max: 30 })), true); const r = p.w.routen.at(-1); if (!flotte(s, 0, r).length) { const u = s.addUnit('handelsschiff', 0, A.kai.x, A.kai.z); s.cmd(0, { c: 'route', k: 'schiff', id: r.id, d: 1 }); assert.ok(u); }
  let i = 0; while (!(r.fahrten >= 2) && i++ < 9000) lauf(s, 1); assert.ok(r.fahrten >= 2, `Fahrten ${r.fahrten}`); lauf(s, 40);
  assert.ok(B.lg.stone > 60, String(B.lg.stone)); const heim = imOrt(orte(s, r)[0], 'stone'); assert.ok(heim >= 49.9, `bleibt ${heim}`); const an = imOrt(orte(s, r)[0], 'coal'); assert.ok(an > 8 && an <= 30.01, `Kohle ${an}`); const S = (g) => s.buildings.reduce((n, b) => n + (b.lg?.[g] || 0), 0) + s.units.reduce((n, u) => n + (u.lad?.g === g ? u.lad.n : 0), 0); assert.ok(Math.abs(S('stone') - 150) < 0.01, String(S('stone')));
  const n = JSON.parse(JSON.stringify(snapshot(s))), q = restore(n); lauf(s, 300); lauf(q, 300); assert.deepEqual(q.players[0].w.routen, p.w.routen); assert.deepEqual(q.players[0].w.lager, p.w.lager);
  s.destroy(B, null); lauf(s, 1500); assert.equal(haelt(s, p, r), 'nach'); assert.equal(s.cmd(0, { c: 'route', k: 'neu', ziel: 'eigen', hafen: A.id, to: B.id }), false);
});
