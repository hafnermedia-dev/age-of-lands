// Ereignisse: Brände, Dürre, Aufstände, Feste, Besuch, Speicherstand und Gegner
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { EREIGNIS, FEUER, starte, zuende, faktor, laeuft, zaehltEreignis, festGrund, festKosten, amUfer, ereignisPlan } from '../src/sim/ereignis.js';
import { handle, preisVon } from '../src/sim/wirtschaft.js';
import { EINFLUSS, einfluesse } from '../src/sim/buerger.js';
import { NEUTRAL } from '../src/sim/data.js';

const lauf = (s, n, f) => { const L = []; for (let i = 0; i < n; i++) { s.step1(); f?.(i); L.push(...s.events); s.events.length = 0; } return L; };
const bau = (s, t, x, z) => s.addBuilding(t, 0, ...s.snap(t, x, z), true);
/** Ebene Karte mit kleiner Stadt, Reichtum und laufender Zeit; würfelt nicht, weil die ersten Monate ruhig bleiben */
function stadt() { const s = new Sim(sandboxOptions({ sub: 'creator', sides: 1, start: 'reich' })); s.sb.paused = false; const p = s.players[0]; Object.assign(p, { wood: 9000, coin: 9000, food: 9000 }); p.age = 2; for (let i = 0; i < 6; i++) bau(s, 'house', 60 + i * 6, 60); lauf(s, 60); return [s, p]; }

test('Tabelle: jedes Ereignis hat Namen, Text, Stimmungszeile und gültige Werte', () => {
  for (const k in EREIGNIS) { const E = EREIGNIS[k]; assert.ok(E.name && E.text && E.ruhe > 0, k); assert.equal(EINFLUSS[`e_${k}`], E.name); assert.ok(['land', 'stadt', 'lage', 'selbst'].includes(E.wer)); if (E.wer === 'land' || E.wer === 'stadt') assert.equal(typeof E.wann, 'function', k); }
});

test('Brand: breitet sich ohne Hilfe aus und zerstört, eine Feuerwache löscht ihn', () => {
  const ohne = (() => { const [s, p] = stadt(), h = s.buildings.find((b) => b.type === 'house'); assert.ok(zuende(s, p, h)); lauf(s, 20 * 200); return !s.ents.has(h.id); })(); assert.ok(ohne, 'das Haus brennt nieder');
  const [s, p] = stadt(), h = s.buildings.find((b) => b.type === 'house'); bau(s, 'feuerwache', 60, 70); zuende(s, p, h); const L = lauf(s, 20 * 60); assert.ok(s.ents.has(h.id)); assert.equal(h.brand, undefined); assert.ok(L.some((e) => e.e === 'ereignis' && e.geloescht)); assert.ok(h.hp < h.maxHp, 'Schaden bleibt');
});

test('Brand: Siedler löschen und bessern danach aus; ein brennender Betrieb steht still', () => {
  const [s, p] = stadt(), b = bau(s, 'sawmill', 72, 70); const L = []; for (let i = 0; i < 6; i++) L.push(s.addUnit('settler', 0, b.x + i * 0.6 - 1.5, b.z + 3)); zuende(s, p, b); b.brand.k = 0.3;
  s.cmd(0, { c: 'smart', ids: L.map((u) => u.id), t: b.id, x: b.x, z: b.z }); assert.equal(L[0].order.t, 'build'); lauf(s, 40); assert.equal(b.not, 'brand'); lauf(s, 20 * 40); assert.equal(b.brand, undefined); lauf(s, 20 * 60); assert.equal(Math.round(b.hp), Math.round(b.maxHp));
});

test('Dürre, Krise und Rohstoffknappheit wirken und enden wieder', () => {
  const [s, p] = stadt(); bau(s, 'well', 60, 75); lauf(s, 40); const w = p.w.wasser[1], pr = preisVon(p, 'stone'); starte(s, p, 'duerre'); lauf(s, 40); assert.ok(p.w.wasser[1] < w * 0.65); assert.equal(faktor(p, 'ernte'), 0.7);
  starte(s, p, 'krise'); assert.equal(faktor(p, 'steuer'), 0.75); const e = starte(s, p, 'knapp'); e.g = 'stone'; assert.ok(preisVon(p, 'stone') > pr * 1.4); lauf(s, 1200 * 2 + 40); assert.equal(p.w.er.aktiv.length, 0); assert.equal(faktor(p, 'ernte'), 1); assert.ok(Math.abs(p.w.wasser[1] - w) < 0.01);
});

test('Blockade sperrt Markt und Lieferungen, Lösegeld beendet sie', () => {
  const [s, p] = stadt(); bau(s, 'market', 60, 75); p.w.lager.stone = 100; s.shipments.push({ p: 0, card: Object.keys(p.cards || {})[0] || 'x', t: 30 }); const e = starte(s, p, 'blockade'); assert.equal(handle(s, p, 'stone', 10, false), false); lauf(s, 100); assert.equal(s.shipments[0].t, 30);
  const c = p.coin; assert.ok(s.cmd(0, { c: 'ereignis', k: 'blockade', ja: true })); assert.ok(p.coin <= c - e.preis + 1); assert.ok(!laeuft(p, 'blockade')); assert.equal(handle(s, p, 'stone', 10, false), true); s.shipments.length = 0;
});

test('Fragen: Flüchtlinge ziehen ein, der Händler liefert, ohne Antwort ziehen sie weiter', () => {
  const [s, p] = stadt(), v = p.w.stadt; let n = v.n; const f = starte(s, p, 'fluechtlinge'); assert.ok(f.n >= 3); s.cmd(0, { c: 'ereignis', k: 'fluechtlinge', ja: true }); assert.ok(v.n > n + 2); assert.equal(s.cmd(0, { c: 'ereignis', k: 'fluechtlinge', ja: true }), false);
  const h = starte(s, p, 'haendler'), da = p.w.lager[h.g] || 0; s.cmd(0, { c: 'ereignis', k: 'haendler', ja: true }); assert.equal(p.w.lager[h.g], da + h.n);
  p.w.er.ruhe = {}; starte(s, p, 'fluechtlinge'); lauf(s, 800); assert.ok(!laeuft(p, 'fluechtlinge'));
});

test('Volksfest: kostet, hebt die Stimmung, geht nicht zweimal hintereinander', () => {
  const [s, p] = stadt(); s.sb.free = 0; const K = festKosten(p), c = p.food; assert.equal(festGrund(s, p), ''); assert.ok(s.cmd(0, { c: 'ereignis', k: 'fest' })); assert.ok(p.food <= c - K.food + 1); assert.ok(einfluesse(s, p, s.buildings).some(([k, n]) => k === 'e_fest' && n === 15)); assert.ok(festGrund(s, p)); lauf(s, 1300); assert.ok(!laeuft(p, 'fest')); assert.equal(s.cmd(0, { c: 'ereignis', k: 'fest' }), false);
});

test('Aufstände folgen der Stimmung: Steuern, Arbeit, Bürgerkrieg mit Rebellen', () => {
  const [s, p] = stadt(), v = p.w.stadt; starte(s, p, 'steueraufstand'); assert.equal(faktor(p, 'steuer'), 0); s.cmd(0, { c: 'stadt', k: 'steuer', v: 3 }); lauf(s, 40); assert.ok(!laeuft(p, 'steueraufstand'));
  bau(s, 'towncenter', 74, 82); const e = starte(s, p, 'buergerkrieg'); assert.ok(e.r.length >= 4); const R = e.r.map((id) => s.ents.get(id)); assert.ok(R.every((u) => u.owner === NEUTRAL)); const x = R[0].x, z = R[0].z; lauf(s, 200); assert.ok(Math.hypot(R[0].x - x, R[0].z - z) > 4, 'sie marschieren'); for (const u of R) if (s.ents.has(u.id)) s.kill(u, null, null); lauf(s, 40); assert.ok(!laeuft(p, 'buergerkrieg')); assert.ok(v.n >= 0);
});

test('Hochwasser trifft nur Bauten am Ufer', () => {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], seed: 3 }), p = s.players[0]; lauf(s, 40); let nah = null; for (const b of [...s.map.terrain.keys()]) { const x = (b % 160) + 0.5, z = ((b / 160) | 0) + 0.5; if (!s.canPlace('sawmill', x, z)) continue; const q = { x, z, size: 3 }; if (amUfer(s, q)) { nah = q; break; } }
  assert.ok(nah, 'Bauplatz am Ufer'); const b = s.addBuilding('sawmill', 0, nah.x, nah.z, true), tc = s.buildings.find((q) => q.owner === 0 && q.type === 'towncenter'), h = tc.hp; starte(s, p, 'flut'); const e = laeuft(p, 'flut'); assert.ok(e.b.includes(b.id)); lauf(s, 200); assert.equal(b.not, 'flut'); assert.ok(b.hp < b.maxHp); if (!e.b.includes(tc.id)) assert.equal(tc.hp, h);
});

test('Auslosung: gleich bei gleicher Karte, abschaltbar, trifft das Land gemeinsam', () => {
  const spiel = (r) => { const s = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], seed: 5, rules: { ereignisse: r } }); return [s, lauf(s, 1200 * 12).filter((e) => e.e === 'ereignis' && e.an)]; };
  const [a, A] = spiel('oft'), [, B] = spiel('oft'), [c, C] = spiel('aus'); assert.ok(A.length >= 3, `${A.length} Ereignisse`); assert.deepEqual(A, B); assert.equal(C.length, 0); assert.equal(zaehltEreignis(c), false); assert.ok(!c.players[0].w.er); assert.ok(zaehltEreignis(a));
});

test('Speicherstand: laufende Ereignisse und Feuer bleiben, alte Stände laden', () => {
  const [s, p] = stadt(); starte(s, p, 'duerre'); starte(s, p, 'haendler'); zuende(s, p, s.buildings[1]); const d = JSON.parse(JSON.stringify(snapshot(s))), r = restore(d); lauf(s, 300); lauf(r, 300); assert.deepEqual(r.players[0].w.er, s.players[0].w.er); assert.deepEqual(r.buildings.map((b) => [b.id, b.hp, b.brand]), s.buildings.map((b) => [b.id, b.hp, b.brand]));
  const alt = JSON.parse(JSON.stringify(d)); delete alt.players[0].w.er; delete alt.sb.ereignisse; const q = restore(alt); lauf(q, 60); assert.ok(q.players[0].w.er);
});

test('Gegner beantwortet Fragen und feiert bei schlechter Stimmung', () => {
  const [s, p] = stadt(); starte(s, p, 'haendler'); assert.equal(ereignisPlan(s, p).k, 'haendler'); s.cmd(0, ereignisPlan(s, p)); p.w.stadt.zuf = 40; assert.equal(ereignisPlan(s, p), null, 'nicht gleich zu Beginn'); s.tick = 1200 * 6; p.w.er.ruhe = {}; assert.deepEqual(ereignisPlan(s, p), { c: 'ereignis', k: 'fest' }); assert.ok(FEUER.wache > FEUER.waechst);
});
test('Das Stadtzentrum fängt kein Feuer, und Bürger mit Brunnen löschen auch ohne Feuerwache', () => {
  const s = new Sim({ ai: [false, false], civs: ['albion', 'albion'], level: 'normal', seed: 7 }), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0);
  assert.equal(zuende(s, p, tc), false); assert.ok(!tc.brand);
  const setze = (t, r0) => { for (let r = r0; r < 22; r++) for (let a = 0; a < 16; a++) { const [x, z] = s.snap(t, tc.x + Math.round(Math.cos(a * 0.4) * r), tc.z + Math.round(Math.sin(a * 0.4) * r)); if (s.canPlace(t, x, z)) return s.addBuilding(t, 0, x, z, true); } return null; };
  const h = setze('house', 7); for (let i = 0; i < 3; i++) setze('house', 8); setze('well', 6); setze('well', 6); p.food = 5000; for (let i = 0; i < 60; i++) s.step1(); p.w.stadt.n = 50;
  assert.ok(zuende(s, p, h)); for (let i = 0; i < 1200 && h.brand; i++) { s.step1(); s.events.length = 0; } assert.ok(!h.brand && h.hp > h.maxHp * 0.7, `${h.hp}/${h.maxHp}`);
});
