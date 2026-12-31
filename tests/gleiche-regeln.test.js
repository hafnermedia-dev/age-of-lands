// Der Computergegner spielt nach den Regeln des Menschen: gleiche Preise, gleicher Nebel, keine Geschenke, keine Armee aus dem Nichts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { LEVELS, UNITS, BUILDINGS, RES } from '../src/sim/data.js';
import { land, landestelle } from '../src/sim/landung.js';
import { SICHT, anrueckende } from '../src/sim/blick.js';

const partie = (o = {}) => new Sim({ ai: [false, true], civs: ['albion', 'nordmark'], seed: 3, ...o, rules: { ereignisse: 'aus', ...o.rules } });
const lauf = (s, n, je) => { for (let i = 0; i < n && !s.over; i++) { s.step1(); je?.(s); s.events.length = 0; } };
const heim = (s, p) => s.buildings.find((b) => b.owner === p && b.type === 'towncenter');

test('Kein Gegner sammelt schneller als der Mensch', () => {
  for (const k in LEVELS) assert.ok(LEVELS[k].gather <= 1, k);
  const s = new Sim({ ai: [false, true], civs: ['albion', 'albion'], level: 'hard' }); assert.deepEqual(s.players[1].gather, s.players[0].gather);
});
test('Ohne Rohstoffe baut er nichts und stellt niemanden auf', () => {
  const s = partie({ level: 'hard', rules: { ships: false } }), n = [s.units.filter((u) => u.owner === 1).length, s.buildings.filter((b) => b.owner === 1).length];
  lauf(s, 3600, () => { for (const r of RES) s.players[1][r] = 0; }); // was er sammelt, verfällt sofort
  assert.deepEqual([s.units.filter((u) => u.owner === 1).length, s.buildings.filter((b) => b.owner === 1).length], n); assert.equal(s.players[1].stats.trained, 0);
});
test('Jeder Rohstoff ist gesammelt, geliefert oder erhandelt, jede Truppe und jedes Haus bezahlt', () => {
  const s = partie({ level: 'hard', rules: { land: 'fluss' } }), p = s.players[1], pay = s.pay.bind(s), addU = s.addUnit.bind(s), addB = s.addBuilding.bind(s), grant = s.grant.bind(s); let gabe = 0, neu = 0, bau = 0, wert = 0, gezahlt = 0;
  s.pay = (q, c, k = 1) => { if (q === p) for (const r of RES) gezahlt += (c[r] || 0) * k; pay(q, c, k); };
  s.grant = (q, x) => { if (q === p) gabe++; grant(q, x); if (q === p) gabe--; };
  s.addUnit = (t, o, ...a) => { if (o === 1 && !gabe && t !== 'explorer') { neu++; } return addU(t, o, ...a); };
  s.addBuilding = (t, o, ...a) => { if (o === 1) { bau++; const c = s.cost(p, t); if (!BUILDINGS[t].wall) for (const r of RES) wert += c[r] || 0; } return addB(t, o, ...a); };
  lauf(s, 7200, () => { for (const r of RES) assert.ok(p[r] >= -0.001, r); });
  assert.ok(neu > 15 && bau > 5, `${neu} ${bau}`); assert.ok(gezahlt >= wert * 0.9 + neu * 40, `gezahlt ${gezahlt | 0}, Gebäude ${wert}, Leute ${neu}`);
  assert.ok(neu <= p.stats.trained, 'jeder kommt aus einem Ausbildungsauftrag');
});
test('Der Gegner kennt nur, was er gesehen hat, und merkt es sich im Spielstand', () => {
  const s = partie(), a = s.ais[1], o = heim(s, 0); lauf(s, 60); assert.equal(a.blick.bauten().length, 0); assert.equal(a.blick.truppen().length, 0); assert.equal(a.blick.ziele()[0].type, 'ort'); // er vermutet nur den Startplatz
  s.addUnit('hussar', 1, o.x + 9, o.z); const m = s.addUnit('musketeer', 0, o.x + 6, o.z + 3); a.blick.schau(); assert.ok(a.blick.bauten().includes(o)); assert.ok(a.blick.truppen().includes(m)); assert.equal(a.blick.ziele()[0].id, o.id);
  const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.deepEqual([...r.ais[1].blick.bekannt], [...a.blick.bekannt]); assert.deepEqual(r.ais[1].blick.karte, a.blick.karte);
  const alt = JSON.parse(JSON.stringify(snapshot(s))); delete alt.ais[1].blick; const q = restore(alt); lauf(q, 60); assert.ok(q.ais[1].blick.karte.some((x) => x)); // Stände älterer Fassungen
});
test('Sein Kundschafter erkundet und heilt sich nicht von selbst', () => {
  const s = partie(), a = s.ais[1], n = () => a.blick.karte.reduce((q, v) => q + v, 0); lauf(s, 40); const vor = n(); lauf(s, 2400); assert.ok(n() > vor * 1.3, `${vor} ${n()}`);
  const e = s.units.find((u) => u.owner === 1 && u.type === 'explorer'); if (!e) return; e.hp = e.maxHp * 0.3; const hp = e.hp; s.setOrder(e, null); e.eng = 0; a.scout(e, heim(s, 1)); assert.equal(e.hp, hp); assert.equal(e.order?.t, 'garrison');
});
const landung = (weit) => {
  const s = partie({ ai: [false, false], rules: { land: 'inseln' } }), o = heim(s, 0), h = heim(s, 1), e = landestelle(s, h.x, h.z, land(s, h.x, h.z)), T = s.addUnit('transporter', 1, e.sx, e.sz); T.inside = [];
  for (const t of weit ? ['settler'] : ['musketeer', 'musketeer']) { const m = s.addUnit(t, 1, h.x + 6, h.z + 6); s.units.splice(s.units.indexOf(m), 1); s.ents.delete(m.id); T.inside.push(m); }
  assert.ok(s.cmd(1, { c: 'landen', ids: [T.id], x: o.x, z: o.z, am: 1 })); return { s, T, o };
};
test('Die Küstenwache meldet eine Landung, bevor jemand an Land geht, und zeigt Schiff und Strand', () => {
  const { s, T, o } = landung(false), l = land(s, o.x, o.z), M = []; let an = 0, sicht = 0;
  lauf(s, 4000, () => { for (const e of s.events) if (e.e === 'kueste') M.push([s.tick, e.p]); if (M.length && !an) { s.updateVision(); if (s.visible(T.x, T.z) && s.visible(T.order.lx, T.order.lz)) sicht++; } an ||= s.units.some((u) => u.owner === 1 && u.type === 'musketeer' && land(s, u.x, u.z) === l) ? s.tick : 0; });
  assert.equal(M.length, 1); assert.equal(M[0][1], 0); assert.ok(an - M[0][0] > 160, `${(an - M[0][0]) / 20} s vorher`); assert.ok(sicht > 160); assert.ok(SICHT.kueste > 40);
});
test('Siedler auf dem Schiff lösen keinen Alarm aus', () => { const { s } = landung(true); let n = 0; lauf(s, 2500, () => { n += s.events.filter((e) => e.e === 'kueste').length; }); assert.equal(n, 0); });
test('Ein Trupp in Sicht zählt als anrückend, ein Trupp im Nebel nicht', () => {
  const s = partie({ ai: [false, false] }), o = heim(s, 0); for (let i = 0; i < 5; i++) { s.addUnit('musketeer', 1, o.x + 10 + i * 0.6, o.z); s.addUnit('musketeer', 1, 122 + i * 0.6, 60); } s.updateVision(); assert.equal(anrueckende(s, 0).length, 5); assert.ok(UNITS.musketeer);
});
