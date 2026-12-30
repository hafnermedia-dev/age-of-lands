// Straßen, Reichweite öffentlicher Gebäude, Anziehungskraft und Besucher
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { N, BUILDINGS } from '../src/sim/data.js';
import { NEU } from '../src/sim/bau.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { DIENST, ANBIETER, erreicht, zaehltWeg } from '../src/sim/dienst.js';
import { SCHOEN, GRUEN, KULTUR, hausReiz, besucher, schmutz } from '../src/sim/reiz.js';
import { STRASSE, welle, strasseFrei } from '../src/sim/strasse.js';
import { ausbauGrund } from '../src/sim/wirtschaft.js';

const flach = () => new Sim(sandboxOptions({ sub: 'creator', sides: 1, start: 'reich' }));
const lauf = (s, n) => { for (let i = 0; i < n; i++) { s.step1(); s.events.length = 0; } };
const partie = (o = {}) => { const s = new Sim({ ai: [false, false], civs: ['albion', 'sahran'], seed: 3, ...o }); return s; };
const bau = (s, t, x, z) => s.addBuilding(t, 0, ...s.snap(t, x, z), true);
/** Ebene Sandbox-Karte mit laufender Zeit */
function stadt() { const s = flach(); s.sb.paused = false; Object.assign(s.players[0], { wood: 9000, coin: 9000, food: 9000 }); s.players[0].w.lager.stone = 900; return s; }

test('Tabellen: jeder Dienst hat Anbieter, jeder Schmuck einen Eintrag', () => {
  for (const t in DIENST) assert.ok(BUILDINGS[t], t); for (const t in SCHOEN) assert.ok(BUILDINGS[t], t); for (const t of [...GRUEN, ...KULTUR]) assert.ok(SCHOEN[t], t);
  for (const t in NEU) if (NEU[t].kat === 'zier') assert.ok(SCHOEN[t], `${t} ohne Wirkung`);
  for (const k of ['wasser', 'markt', 'taverne', 'kirche', 'schule', 'medizin', 'theater', 'universitaet', 'sicherheit', 'hygiene']) assert.ok(ANBIETER[k].length, k);
});

test('Straße: wird bezahlt, umgeht Hindernisse, lässt sich entfernen', () => {
  const s = stadt(), p = s.players[0]; s.sb.free = 0; p.wood = 100; bau(s, 'house', 60, 60);
  const plan = s.strassenPlan(0, 1, 50, 60, 70, 60); assert.ok(plan.n > 20, 'führt außen herum'); for (const q of plan.cells) assert.ok(strasseFrei(s, q.i));
  for (let i = 1; i < plan.cells.length; i++) assert.equal(Math.abs(plan.cells[i].x - plan.cells[i - 1].x) + Math.abs(plan.cells[i].z - plan.cells[i - 1].z), 1, 'lückenlos');
  if (s.gratis(p)) assert.deepEqual(plan.kosten, {}); else assert.equal(plan.kosten.wood, plan.n);
  assert.equal(s.cmd(0, { c: 'strasse', art: 1, x: 50, z: 60, x1: 70, z1: 60 }), plan.n); assert.equal([...s.weg].filter((k) => k === 1).length, plan.n);
  assert.ok(s.cmd(0, { c: 'strasse', art: 0, x: 50, z: 60, x1: 70, z1: 60 })); assert.equal([...s.weg].filter((k) => k).length, 0);
  for (const c of [{ art: 7 }, { art: 1, x: NaN }, { art: 1, x: 'a' }]) assert.equal(s.cmd(0, { c: 'strasse', x: 50, z: 60, x1: 70, z1: 60, ...c }), false);
});

test('Straße kostet in gewöhnlichen Partien Holz, Pflaster Stein und Münzen', () => {
  const s = partie(), p = s.players[0], tc = s.buildings.find((b) => b.owner === 0); Object.assign(p, { wood: 6, coin: 50 }); let z = null;
  for (let r = 4; r < 9 && !z; r++) { const plan = s.strassenPlan(0, 1, tc.x - 5, tc.z + r, tc.x + 5, tc.z + r); if (plan.cells.length > 8) z = tc.z + r; } assert.ok(z);
  const n = s.cmd(0, { c: 'strasse', art: 1, x: tc.x - 5, z, x1: tc.x + 5, z1: z }); assert.equal(n, 6, 'nur so weit das Holz reicht'); assert.equal(p.wood, 0);
  assert.equal(s.cmd(0, { c: 'strasse', art: 2, x: tc.x - 5, z, x1: tc.x + 5, z1: z }), false, 'Pflaster erst in der Kolonialzeit');
  p.age = 1; p.w.lager.stone = 4; assert.equal(s.cmd(0, { c: 'strasse', art: 2, x: tc.x - 5, z, x1: tc.x + 5, z1: z }), 4); assert.equal(p.w.lager.stone, 0); assert.equal(p.coin, 46);
});

test('Gebäude dürfen auf Straßen stehen und räumen sie', () => {
  const s = stadt(); s.cmd(0, { c: 'strasse', art: 1, x: 50, z: 60, x1: 70, z1: 60 }); const vor = [...s.weg].filter((k) => k).length; assert.ok(s.canPlace('house', ...s.snap('house', 60, 60)));
  bau(s, 'house', 60, 60); assert.ok([...s.weg].filter((k) => k).length < vor); for (let i = 0; i < N * N; i++) assert.ok(!(s.weg[i] && s.occ[i]));
});

test('Auf der Straße geht es schneller, und Wege führen über sie', () => {
  const zeit = (art) => { const s = stadt(), u = s.addUnit('settler', 0, 50.5, 60.5); if (art) s.cmd(0, { c: 'strasse', art, x: 50.5, z: 60.5, x1: 85.5, z1: 60.5 }); s.cmd(0, { c: 'move', ids: [u.id], x: 85.5, z: 60.5 }); let n = 0; while (Math.hypot(u.x - 85.5, u.z - 60.5) > 1 && n < 3000) { lauf(s, 1); n++; } return n; };
  const [wiese, feldweg, pflaster] = [zeit(0), zeit(1), zeit(2)]; assert.ok(feldweg < wiese * 0.92, `${feldweg} gegen ${wiese}`); assert.ok(pflaster < feldweg * 0.95, `${pflaster} gegen ${feldweg}`);
});

test('Reichweite: Straßen tragen weiter, Mauern halten auf, Tore nicht', () => {
  const s = stadt(), h = bau(s, 'house', 60 + 41, 60), t = 'tavern', an = () => erreicht(s, 0, t, 60, 60.5, 3).some(([id]) => id === h.id);
  assert.equal(an(), false, 'über Wiese zu weit'); s.cmd(0, { c: 'strasse', art: 2, x: 62, z: 60.5, x1: 98, z1: 60.5 }); assert.equal(an(), true, 'über Pflaster erreicht');
  const nah = bau(s, 'house', 60, 72), kosten = () => erreicht(s, 0, t, 60, 60.5, 3).find(([id]) => id === nah.id)?.[1]; const frei = kosten(); assert.ok(frei > 0);
  for (let x = 40; x <= 80; x++) s.addBuilding('wall', 0, x + 0.5, 66.5, true); const zu = kosten(); assert.ok(zu === undefined || zu > frei * 1.5, 'Mauer versperrt den Weg');
  const g = s.wallAt(60.5, 66.5, 0); assert.ok(s.cmd(0, { c: 'gate', b: g.id })); assert.ok(Math.abs(kosten() - frei) < 60, 'durch das Tor');
});

test('Welle meldet Gebäude nach Entfernung und jedes nur einmal', () => {
  const s = stadt(); for (const [x, z] of [[70, 60], [64, 60], [60, 75]]) bau(s, 'house', x, z); const L = []; welle(s, 60, 60, 2, 900, (e, d) => { L.push([e.id, d]); return false; });
  assert.equal(new Set(L.map((q) => q[0])).size, L.length); assert.ok(L.length >= 3); for (let i = 1; i < L.length; i++) assert.ok(L[i][1] >= L[i - 1][1]);
});

test('Plätze sind begrenzt: erst die nahen Häuser, ein zweites Gebäude versorgt den Rest', () => {
  const s = stadt(), p = s.players[0]; bau(s, 'tavern', 60, 60); const H = []; for (let i = 0; i < 30; i++) H.push(bau(s, 'house', 50 + (i % 10) * 3, 66 + Math.floor(i / 10) * 3)); lauf(s, 200); const v = p.w.stadt;
  v.n = v.raum; v.leute = [...v.raeume]; lauf(s, 40); const b = s.buildings.find((q) => q.type === 'tavern'); assert.ok(b.dl.taverne[0] <= b.dl.taverne[1] + 1e-6); assert.ok(v.da.taverne > 0.3 && v.da.taverne < 0.95, `${v.da.taverne}`);
  assert.ok(H.some((h) => h.vers.taverne === 1) && H.some((h) => !h.vers.taverne)); bau(s, 'tavern', 64, 78); lauf(s, 60); assert.ok(v.da.taverne > 0.95, `${v.da.taverne}`);
});

test('Fern der Stadt bringt eine Kapelle nichts, ohne Reichweite gilt sie überall', () => {
  const s = stadt(), p = s.players[0]; bau(s, 'house', 40, 40); bau(s, 'chapel', 120, 120); lauf(s, 60); assert.equal(p.w.stadt.da.kirche, 0); assert.ok(zaehltWeg(s));
  assert.ok(s.cmd(0, { c: 'sb', do: 'set', k: 'reichweite', v: false }) !== false); lauf(s, 40); assert.equal(s.sb.reichweite, false); assert.equal(p.w.stadt.da.kirche, 1);
});

test('Aufstieg nur, wenn die Dienste das Haus selbst erreichen', () => {
  const s = partie(), p = s.players[0], h = { type: 'house', st: 0, done: true, owner: 0, vers: {}, x: 1, z: 1 }; lauf(s, 60); p.age = 1; Object.assign(p, { wood: 900, coin: 900 }); p.w.stadt.reif = [30, 30, 30, 30, 30]; p.w.stadt.da = { nahrung: 1, wasser: 1, markt: 1 };
  assert.equal(ausbauGrund(s, p, h), 'Zu wenige Dienste erreichen dieses Haus.'); h.vers = { wasser: 1, markt: 1 }; assert.equal(ausbauGrund(s, p, h), '');
});

test('Schmuck verschönert, laufende Fabriken belasten, gleicher Schmuck nutzt sich ab', () => {
  const s = stadt(), h = bau(s, 'house', 60, 60), B = () => s.buildings, vor = hausReiz(s, h, B()); assert.deepEqual(vor, [0, 0, 0]);
  bau(s, 'beet', 62, 60); const eins = hausReiz(s, h, B()); assert.ok(eins[0] > 2 && eins[2] === 1); bau(s, 'beet', 62, 61); const zwei = hausReiz(s, h, B()); assert.ok(zwei[0] - eins[0] < eins[0]);
  const f = bau(s, 'steelworks', 66, 60); assert.equal(hausReiz(s, h, B())[1], 0, 'kalter Schornstein'); f.eff = 1; assert.ok(hausReiz(s, h, B())[1] > 8); assert.ok(schmutz(NEU.steelworks)[0] > schmutz(NEU.weaver)[0]);
  s.weg.fill(2); s.occ.forEach((k, i) => { if (k) s.weg[i] = 0; }); assert.ok(hausReiz(s, h, B())[0] >= zwei[0] + 3 - 1e-9);
});

test('Eine schöne Stadt mit Sehenswürdigkeiten lockt Besucher und verdient daran', () => {
  const v = { n: 100, da: { taverne: 1 }, reiz: { wert: 50, kultur: 3 } }; assert.equal(besucher(v), 0); v.reiz.wert = 85; const a = besucher(v); assert.ok(a > 10); v.da.taverne = 0; assert.ok(besucher(v) < a);
  const s = stadt(), p = s.players[0]; for (let i = 0; i < 12; i++) bau(s, 'house', 50 + (i % 6) * 3, 60 + Math.floor(i / 6) * 3); for (const [t, x, z] of [['park', 58, 72], ['springbrunnen', 52, 68], ['cathedral', 64, 78], ['denkmal', 64, 70], ['tavern', 46, 66], ['market', 44, 74]]) bau(s, t, x, z);
  lauf(s, 1300); const M = p.w.stadt.berichte.at(-1); assert.ok(p.w.stadt.reiz.wert > 60, `${p.w.stadt.reiz.wert}`); assert.ok(M.gaeste > 1 && Math.abs(M.fremd - M.gaeste * 3) < 1e-6);
});

test('Große Städte ohne Wachen leiden unter Dieben', () => {
  const s = stadt(), p = s.players[0]; for (let i = 0; i < 40; i++) bau(s, 'house', 40 + (i % 10) * 3, 60 + Math.floor(i / 10) * 3); lauf(s, 40); const v = p.w.stadt; v.n = v.raum; v.leute = [...v.raeume]; lauf(s, 40); assert.ok(v.krimi > 0.3); assert.ok(v.gruende.some(([k, n]) => k === 'unsicher' && n < 0));
  bau(s, 'wache', 54, 74); lauf(s, 60); assert.ok(v.krimi < 0.1, `${v.krimi}`);
});

test('Spielstand: Straßen und Versorgung laufen nach dem Laden gleich weiter, alte Stände laden', () => {
  const s = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], seed: 5 }); lauf(s, 7000); const tc = s.buildings[0]; s.players[0].wood += 60; s.cmd(0, { c: 'strasse', art: 1, x: tc.x - 6, z: tc.z + 5, x1: tc.x + 6, z1: tc.z + 5 }); lauf(s, 7);
  const d = JSON.parse(JSON.stringify(snapshot(s))), t = restore(d); assert.deepEqual([...t.weg], [...s.weg]); assert.ok([...t.weg].some((k) => k)); for (const q of [s, t]) lauf(q, 1500); const J = (q) => { const o = snapshot(q); return JSON.stringify([o.players, o.units, o.buildings.map((b) => ({ ...b })), o.weg, o.netzV]); }; assert.equal(J(t), J(s));
  delete d.weg; delete d.netzV; for (const b of d.buildings) { delete b.netz; delete b.nv; delete b.nt; delete b.lw; delete b.vers; delete b.dl; delete b.reiz; } for (const p of d.players) { delete p.w.stadt.nass; delete p.w.stadt.krimi; delete p.w.stadt.reiz; } for (const a of d.ais) if (a) delete a.wege;
  const alt = restore(d); lauf(alt, 100); const v = alt.players[0].w.stadt; for (const k of ['zuf', 'nass', 'krimi', 'n']) assert.ok(Number.isFinite(v[k]), k); assert.ok(v.da.wasser > 0);
});

test('Der Gegner legt Straßen an und baut fehlende Dienste', () => {
  // Je nach Karte steht der erste Dienst zwischen Schlag 6300 und 16400 (neun Karten gemessen); hier eine mittlere
  const s = new Sim({ ai: [true, true], civs: ['albion', 'sahran'], seed: 5 }), wege = () => [...s.weg].filter((k) => k).length > 15, dienst = () => s.buildings.some((b) => ['tavern', 'chapel', 'badehaus', 'pharmacy', 'wache'].includes(b.type));
  while (s.tick < 15600 && !(wege() && dienst())) lauf(s, 100); assert.ok(wege(), 'Straßen'); assert.ok(dienst(), 'Dienste');
});
