// Neue Ketten: Lehm → Ziegel, Sand → Glas → Schmuck, Milch → Käse, Trauben → Wein, Holz → Kohle. Jede läuft vom Rohstoff bis zum Käufer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim } from '../src/sim/sim.js';
import { RES, BUILDINGS } from '../src/sim/data.js';
import { NEU, WAREN, WARE, STUFEN, STAPEL } from '../src/sim/bau.js';
import { SCHICHTEN, liste } from '../src/sim/schichten.js';
import { mangel, GEWERBE, gewerbe, gewerbeWunsch } from '../src/sim/planer.js';
import { ruestplan } from '../src/sim/ruestung.js';
import { snapshot, restore } from '../src/sim/save.js';

const welt = (age) => {
  const s = new Sim({ seed: 7, civs: ['albion', 'nordmark'], ai: [false, false] }), p = s.players[0]; p.age = age; p.popCap = 200; for (const r of RES) p[r] = 50000; for (const r of [...s.res]) if (r.type !== 'deer') s.removeRes(r);
  return [s, p, s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter')];
};
const setze = (s, type, tc) => { for (let r = 7; r < 45; r += 1) for (let k = 0; k < 40; k++) { const a = k * 0.157, [x, z] = s.snap(type, tc.x + Math.sin(a) * r, tc.z + Math.cos(a) * r); if (s.canPlace(type, x, z, 1)) return s.addBuilding(type, 0, x, z, true); } throw new Error('kein Platz für ' + type); };
const betrieb = (s, type, tc) => { const b = setze(s, type, tc), ids = []; for (let i = 0; i < b.def.jobs; i++) ids.push(s.addUnit('settler', 0, b.x + b.size / 2 + 1, b.z).id); s.cmd(0, { c: 'gather', ids, t: b.id }); return b; };
const lauf = (s, sek) => { for (let i = 0; i < sek * 20; i++) { s.step1(); s.events.length = 0; } };

test('Lehm wird zu Ziegeln, Milch zu Käse, Holz zu Kohle; Arbeiter kaufen den Käse', () => {
  const [s, p, tc] = welt(1); setze(s, 'house', tc).st = 1; const holz = p.wood; for (const t of ['claypit', 'brickworks', 'dairy', 'cheesery', 'charcoal']) betrieb(s, t, tc); lauf(s, 130);
  for (const g of ['clay', 'bricks', 'milk', 'cheese', 'coal']) assert.ok(p.w.gemacht[g] > 0, `${g} ${JSON.stringify(p.w.gemacht)}`); assert.ok(p.wood < holz, 'Köhlerei und Ziegelei verbrauchen Holz'); assert.ok(p.w.deckung.cheese > 0, 'Käse findet Käufer');
});
test('Trauben werden zu Wein, Sand mit Kohle zu Glas, Münzen und Glas zu Schmuck', () => {
  const [s, p, tc] = welt(2); p.w.lager.coal = 60; p.w.lager.barrels = 20; for (const t of ['vineyard', 'winery', 'sandpit', 'glassworks', 'goldsmith']) betrieb(s, t, tc); lauf(s, 200);
  for (const g of ['grapes', 'wine', 'sand', 'glass', 'jewelry']) assert.ok(p.w.gemacht[g] > 0, `${g} ${JSON.stringify(p.w.gemacht)}`);
});
test('Vieh wird zu Fleisch, Räucherfleisch, Leder und Sätteln, Hanf zu Seilen, Bretter zu Fässern; Bier braucht Hopfen', () => {
  const [s, p, tc] = welt(1); setze(s, 'house', tc).st = 1; p.w.lager.grain = 100; p.w.lager.planks = 60; for (const t of ['cattle', 'butcher', 'smokehouse', 'tannery', 'saddler', 'hempfarm', 'ropery', 'cooper']) betrieb(s, t, tc); lauf(s, 60);
  const bier = betrieb(s, 'brewery', tc); lauf(s, 60); assert.equal(bier.not, 'rohstoff'); assert.equal(bier.fehlt, 'hops'); betrieb(s, 'hopfarm', tc); lauf(s, 130);
  for (const g of ['cattle', 'meat', 'hides', 'smoked', 'leather', 'saddles', 'hemp', 'ropes', 'barrels', 'hops', 'beer']) assert.ok(p.w.gemacht[g] > 0, `${g} ${JSON.stringify(p.w.gemacht)}`); assert.ok(p.w.deckung.meat > 0, 'Fleisch findet Käufer');
});
test('Holz wird zu Papier, Papier mit Leder und Kohle zu Büchern, die Handwerker kaufen', () => {
  const [s, p, tc] = welt(2); setze(s, 'house', tc).st = 2; Object.assign(p.w.lager, { leather: 20, coal: 20 }); lauf(s, 1); p.w.stadt.leute[2] = 8; for (const t of ['papermill', 'printer']) betrieb(s, t, tc); lauf(s, 130); assert.ok(p.w.gemacht.books > 0, JSON.stringify(p.w.gemacht)); assert.ok(p.w.deckung.books > 0);
});
test('Ältere Spielstände: Brauerei und Kelterei bekommen einmal einen Vorrat an Hopfen und Fässern, neue nicht', () => {
  const [s, p, tc] = welt(2); setze(s, 'brewery', tc); setze(s, 'winery', tc); lauf(s, 2); assert.equal(restore(snapshot(s)).players[0].w.lager.hops || 0, 0); const d = JSON.parse(JSON.stringify(snapshot(s))); for (const g of ['hops', 'barrels']) { delete d.players[0].w.kurs[g]; delete d.players[0].w.lager[g]; }
  const t = restore(d); assert.equal(t.players[0].w.lager.hops, 60); assert.equal(t.players[0].w.lager.barrels, 30); assert.equal(t.players[1].w.lager.hops || 0, 0); lauf(t, 2); const u = restore(JSON.parse(JSON.stringify(snapshot(t)))); assert.ok(u.players[0].w.lager.hops <= 60);
});
test('Sättel und Leder aus eigener Werkstatt senken den Preis der Truppen', () => {
  const [s, p] = welt(2); lauf(s, 1); p.w.lager = { saddles: 1, leather: 1 }; assert.equal(ruestplan(s, p, 'hussar').cost.coin, 68); assert.equal(ruestplan(s, p, 'crossbow').cost.wood, 30);
});
test('Schmuck lohnt sich: Der Verkaufswert liegt über den eingesetzten Münzen und dem Glas', () => {
  const d = NEU.goldsmith; assert.ok(WAREN.jewelry.preis * d.aus.jewelry * 0.7 > d.ein.coin + d.ein.glass * WAREN.glass.preis);
});
test('Jede neue Ware hat Käufer oder Verwendung und steigert keine Grundbedürfnisse', () => {
  for (const g of ['cheese', 'wine', 'jewelry', 'meat', 'smoked', 'books']) { assert.ok(SCHICHTEN.some((q) => q.luxus.includes(g)), g); assert.ok(!SCHICHTEN.some((q) => q.grund.includes(g)), g); }
  assert.ok(!liste(2, 'luxus', 1).includes('wine') && liste(2, 'luxus', 2).includes('wine'), 'Wein erst ab der Festungszeit'); assert.ok(STUFEN.house[3].waren.bricks > 0 && STUFEN.house[4].waren.glass > 0);
});
test('Mietshaus: ohne Ziegel kein Umbau', () => {
  const [s, p, tc] = welt(3), h = setze(s, 'house', tc); h.st = 2; lauf(s, 1); p.w.stadt.leute[2] = 5; p.w.stadt.reif.fill(30); delete h.vers; p.w.lager.planks = 30; assert.equal(s.cmd(0, { c: 'ausbau', b: h.id }), false); p.w.lager.bricks = 20; assert.equal(s.cmd(0, { c: 'ausbau', b: h.id }), true); assert.equal(p.w.lager.bricks, 0);
});
test('Der Gegner erkennt die Kette: Fehlt Käse, fehlt auch Milch', () => {
  const [s, p] = welt(1); lauf(s, 1); p.w.stadt.leute[1] = 40; const m = mangel(s, p, s.buildings.filter((b) => b.owner === 0)); assert.ok(m.cheese > 0 && m.milk > 0, JSON.stringify(m));
});
test('Jede Ware hat ein Bild in der Oberfläche und eine Ladung auf der Karre', () => {
  const css = readFileSync(new URL('../src/ui/style.css', import.meta.url), 'utf8'), d = readFileSync(new URL('../public/assets/models/landschaft/stapel.glb', import.meta.url)), da = new Set(JSON.parse(d.subarray(20, 20 + d.readUInt32LE(12)).toString()).nodes.map((n) => n.name)); for (const g of WARE) { assert.ok(css.includes(`.w-${g}{`), g); assert.ok(da.has(`${STAPEL[g]}0_b`), g); }
});
test('Kein Betrieb vernichtet Wert: Zum Grundpreis bringt jeder Arbeiter mindestens acht Münzen je Minute', () => {
  const w = (g) => WAREN[g]?.preis ?? (g === 'food' ? 0.8 : 1), sum = (o) => Object.entries(o || {}).reduce((n, [g, q]) => n + w(g) * q, 0);
  for (const k in NEU) { const d = NEU[k]; if (!d.aus || !d.jobs) continue; const je = ((sum(d.aus) - sum(d.ein)) * 60) / d.t / d.jobs - (d.unterhalt || 0) / d.jobs; assert.ok(je >= 8, `${k}: ${je.toFixed(1)}`); }
});

test('Jeder Gegner baut sein eigenes Gewerbe, sobald die Grundversorgung läuft', () => {
  for (const G of GEWERBE) for (const k of G) { const v = NEU[k].braucht; assert.ok(!v || ['farm', 'sawmill'].includes(v) || G.indexOf(v) < G.indexOf(k), `${k} braucht ${v}`); assert.ok(NEU[k].ki && NEU[k].aus); }
  const s = new Sim({ ai: [false, false], seed: 3 }), p = s.players[0], B = ['fischerei', 'farm', 'quarry'].map((type) => ({ type, def: BUILDINGS[type], done: true, not: '' })); p.age = 1;
  assert.deepEqual(gewerbe(s, p), ['hempfarm', 'ropery']); assert.notDeepEqual(gewerbe(s, s.players[1]), gewerbe(s, p));
  assert.equal(gewerbeWunsch(s, p, B.slice(1), 9), null, 'erst die Grundversorgung'); assert.equal(gewerbeWunsch(s, p, B, 9), 'hempfarm'); assert.equal(gewerbeWunsch(s, p, B, 1), null, 'nur mit freien Leuten');
});
