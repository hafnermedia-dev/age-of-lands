import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BUILDINGS, UNITS } from '../src/sim/data.js';
import { snapshot, restore } from '../src/sim/save.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { hoehe, BURGWERT, HOCHWERT, BRUSTWEHR, istHoch, treppenSeite, reichweite } from '../src/sim/burg.js';

const run = (s, sec, until) => { for (let i = 0; i < sec * 20 && !s.over && !until?.(); i++) { s.step1(); s.events.length = 0; } };
function field(s, r) {
  for (let z = 20; z < 140; z++) for (let x = 20; x < 140; x++) {
    let ok = true; for (let b = -r; b <= r && ok; b++) for (let a = -r; a <= r && ok; a++) ok = s.canPlace('burgmauer', x + a + 0.5, z + b + 0.5);
    if (ok) return [x + 0.5, z + 0.5];
  }
  throw new Error('keine freie Fläche');
}
/** Freie Fläche mit einer Mauerreihe von 9 Stücken; wahlweise mit fertiger Treppe in der Mitte */
function burg(treppe = true) {
  const s = new Sim({ ai: [false, false], start: 'reich', seed: 3 }); s.buildings.find((b) => b.owner === 1).def = { ...BUILDINGS.towncenter, atk: null };
  const p = s.players[0], [x, z] = field(s, 7); p.age = 2; p.w.lager.stone = 200; p.wood = 2000;
  for (let i = -4; i <= 4; i++) s.addBuilding('burgmauer', 0, x + i, z, true);
  let t = null; if (treppe) t = s.addBuilding('treppe', 0, x, z + 1.5, true, [[x, z + 1], [x, z + 2]], [0, 1]);
  return { s, p, x, z, t };
}
const hoch = (s, typ, o, x, z) => { const u = s.addUnit(typ, o, x, z); u.x = u.px = x; u.z = u.pz = z; u.o = 1; s.rebuildHash(); return u; };
const still = (u) => { u.stance = 'hold'; u.def = { ...u.def, m: null, r: null, los: 0 }; return u; };

test('Fußtruppen steigen nur über die Treppe auf den Wehrgang und wieder hinab', () => {
  const { s, x, z } = burg(), u = s.addUnit('musketeer', 0, x + 3, z + 5); u.hp = u.maxHp; const h0 = s.h(u.x, u.z); let vor = null, sprung = 0, treppe = false;
  const schritt = () => { if (vor) sprung = Math.max(sprung, Math.hypot(u.x - vor[0], u.z - vor[1]), Math.abs(hoehe(s, u) - vor[2])); vor = [u.x, u.z, hoehe(s, u)]; if (u.o && s.path.gang[(u.z | 0) * 160 + (u.x | 0)] === 2) treppe = true; };
  assert.ok(s.cmd(0, { c: 'move', ids: [u.id], x: x - 3, z, o: 1 }));
  run(s, 40, () => { schritt(); return !u.order; });
  assert.equal(u.o, 1); assert.ok(Math.hypot(u.x - (x - 3), u.z - z) < 0.4, 'steht auf dem gewählten Mauerfeld'); assert.ok(treppe, 'ging über die Treppe');
  assert.ok(hoehe(s, u) > h0 + BURGWERT.hoch - 0.8); assert.ok(sprung < 0.45, `kein Versetzen, größter Schritt ${sprung}`);
  s.cmd(0, { c: 'move', ids: [u.id], x: x + 3, z: z + 5 }); vor = null; run(s, 40, () => { schritt(); return !u.order; });
  assert.ok(!u.o); assert.ok(Math.hypot(u.x - (x + 3), u.z - (z + 5)) < 0.6); assert.ok(sprung < 0.45);
});

test('Eine ganze Gruppe kommt oben an und verteilt sich', () => {
  const { s, x, z } = burg(), ids = Array.from({ length: 9 }, (_, i) => s.addUnit('musketeer', 0, x + (i % 3), z + 5 + ((i / 3) | 0)).id);
  s.cmd(0, { c: 'move', ids, x: x + 1, z, o: 1 }); run(s, 40, () => ids.every((i) => !s.get(i).order)); const U = ids.map((i) => s.get(i));
  assert.ok(U.every((u) => u.o && Math.abs(u.z - z) < 0.5), U.map((u) => `${(u.x - x).toFixed(1)}/${(u.z - z).toFixed(1)}`).join(' ')); assert.equal(new Set(U.map((u) => u.x | 0)).size, 9);
});

test('Ohne Treppe kommt niemand hinauf, Reiter auch nicht mit Treppe', () => {
  { const { s, x, z } = burg(false), u = s.addUnit('musketeer', 0, x, z + 4); s.cmd(0, { c: 'move', ids: [u.id], x, z, o: 1 }); run(s, 20); assert.ok(!u.o); }
  { const { s, x, z } = burg(), typ = Object.keys(UNITS).find((k) => UNITS[k].mounted && UNITS[k].cost), u = s.addUnit(typ, 0, x, z + 5); s.cmd(0, { c: 'move', ids: [u.id], x, z, o: 1 }); run(s, 20); assert.ok(!u.o); }
});

test('Gegner benutzen die Treppe von außen nicht durch die Mauer hindurch', () => {
  const { s, x, z } = burg(false), foe = still(s.addUnit('pikeman', 1, x, z - 3)); s.cmd(1, { c: 'move', ids: [foe.id], x, z: z + 3 }); run(s, 30, () => !foe.order);
  assert.ok(foe.z > z, 'geht außen herum'); assert.ok(!foe.o);
});

test('Von der Mauer schießt man weiter und steht in Deckung', () => {
  const { s, x, z } = burg(), a = hoch(s, 'musketeer', 0, x, z), b = s.addUnit('musketeer', 1, x, z - 5); still(b); a.stance = 'hold';
  assert.equal(reichweite(s, a, a.def.r), a.def.r.range + BURGWERT.weit);
  a.hp = a.maxHp = b.hp = b.maxHp = 1e4; const w = UNITS.musketeer.r, ha = a.hp, hb = b.hp; s.hurt(a, 100, w, b); s.hurt(b, 100, w, a);
  assert.ok(ha - a.hp < (hb - b.hp) * 0.6, 'oben kommt deutlich weniger an');
  assert.equal(s.attackFor(s.addUnit('pikeman', 1, x, z - 1), a), null, 'Spieße reichen nicht hinauf');
});

test('Ein zerstörtes Stück reißt eine Bresche, wer darauf steht, stürzt ab', () => {
  const { s, x, z } = burg(), u = still(hoch(s, 'musketeer', 0, x + 2, z)); const hp = u.hp, stueck = s.wallAt(x + 2, z, 0);
  assert.equal(s.path.find(x + 2, z - 3, x + 2, z + 3).length > 1, true); s.destroy(stueck, null);
  assert.ok(!u.o); assert.equal(Math.round(hp - u.hp), BURGWERT.fall); assert.equal(s.path.gang[(z | 0) * 160 + ((x + 2) | 0)], 0);
  assert.equal(s.path.find(x + 2, z - 3, x + 2, z + 3).length, 1, 'gerader Weg durch die Bresche');
  const v = s.addUnit('musketeer', 0, x, z + 4); s.cmd(0, { c: 'move', ids: [v.id], x: x + 4, z, o: 1 }); run(s, 20); assert.ok(!(v.o && v.x > x + 2), 'der Wehrgang ist unterbrochen');
});

test('Wache läuft auf dem Wehrgang hin und her', () => {
  const { s, x, z } = burg(), u = hoch(s, 'musketeer', 0, x - 4, z); s.cmd(0, { c: 'patrol', ids: [u.id], x: x + 4, z, o: 1 }); let li = 0, re = 0, unten = 0, ziel = 1;
  run(s, 60, () => { if (!u.o) unten++; if (ziel > 0 && u.x > x + 3.4) { re++; ziel = -1; } if (ziel < 0 && u.x < x - 3.4) { li++; ziel = 1; } return false; });
  assert.equal(unten, 0); assert.ok(re >= 2 && li >= 1, `${re} mal rechts, ${li} mal links`);
});

test('Treppe, Turm und Torhaus entstehen aus der Mauer; das Torhaus bleibt oben begehbar', () => {
  const { s, p, x, z } = burg(false), w = s.wallAt(x, z, 0), bau = s.addUnit('settler', 0, x + 2, z + 4), stein = p.w.lager.stone;
  assert.ok(treppenSeite(s, w)); const t = s.get(s.cmd(0, { c: 'treppe', b: w.id })); assert.equal(t.type, 'treppe'); assert.equal(p.w.lager.stone, stein - BUILDINGS.treppe.waren.stone);
  assert.equal(s.path.gang[(t.cells[0][1] | 0) * 160 + (t.cells[0][0] | 0)], 0, 'eine Baustelle trägt noch niemanden'); run(s, 60, () => t.done); assert.ok(t.done);
  const turm = s.get(s.cmd(0, { c: 'turm', b: s.wallAt(x - 3, z, 0).id })); assert.equal(turm.type, 'mauerturm');
  const tor = s.get(s.cmd(0, { c: 'gate', b: s.wallAt(x + 2, z, 0).id })); assert.equal(tor.type, 'burgtor'); assert.equal(tor.cells.length, 3);
  s.cmd(0, { c: 'move', ids: [bau.id], x: x + 4, z, o: 1 }); run(s, 40, () => !bau.order); assert.ok(bau.o && bau.x > x + 3.5, 'über das Torhaus gelaufen');
  const unten = s.addUnit('pikeman', 0, x + 2, z + 3); s.cmd(0, { c: 'move', ids: [unten.id], x: x + 2, z: z - 3 }); let min = 9; run(s, 20, () => { min = Math.min(min, Math.abs(unten.x - x - 2) + Math.abs(unten.z - z)); return !unten.order; }); assert.ok(unten.z < z && min < 1, 'unten hindurch');
});

test('Palisade wird im Ganzen verstärkt, der Preis stimmt', () => {
  const { s, p, x, z } = burg(false); for (let i = -4; i <= 4; i++) s.addBuilding('wall', 0, x + i, z - 4, true); const stein = p.w.lager.stone, holz = p.wood;
  assert.ok(s.cmd(0, { c: 'staerken', b: s.wallAt(x, z - 4, 0).id, alle: true })); for (let i = -4; i <= 4; i++) assert.equal(s.wallAt(x + i, z - 4, 0).type, 'burgmauer');
  assert.equal(stein - p.w.lager.stone, 18); assert.equal(holz - p.wood, 36);
});

test('Spielstand behält Truppen auf der Mauer, ältere Stände laden weiter', () => {
  const { s, x, z } = burg(), u = still(hoch(s, 'musketeer', 0, x + 2, z)); const d = JSON.parse(JSON.stringify(snapshot(s))), r = restore(d), v = r.get(u.id);
  assert.equal(v.o, 1); assert.equal(hoehe(r, v), hoehe(s, u)); assert.deepEqual([...r.path.gang], [...s.path.gang]); assert.deepEqual([...r.path.auf], [...s.path.auf]);
  for (const q of d.units) delete q.o; const alt = restore(d); for (let i = 0; i < 40; i++) alt.step1();
});

test('Der Gegner baut seinen Ring zur Burg aus und stellt Wachen auf den Wehrgang', () => {
  const s = new Sim({ ai: [true, true], level: 'normal', seed: 5 });
  for (const p of s.players) { p.age = 2; for (const r of ['food', 'wood', 'coin']) p[r] = 6000; p.popCap = 60; p.w.lager.stone = 60; const t = s.buildings.find((b) => b.owner === p.id && b.type === 'towncenter'); for (let i = 0; i < 30; i++) s.addUnit('settler', p.id, t.x + 3, t.z + 3); }
  const n = (o, t) => s.buildings.filter((b) => b.owner === o && b.done && b.type === t).length, gut = (o) => n(o, 'burgmauer') > 15 && n(o, 'burgtor') && n(o, 'treppe') && n(o, 'mauerturm') + n(o, 'rundturm') && s.units.some((u) => u.owner === o && u.o);
  run(s, 480, () => gut(0) || gut(1)); assert.ok(gut(0) || gut(1), JSON.stringify([0, 1].map((o) => ['burgmauer', 'burgtor', 'treppe', 'mauerturm'].map((t) => n(o, t)))));
});

test('Sandbox zieht Burgmauern ohne Kosten und nimmt sie wieder zurück', () => {
  const s = new Sim(sandboxOptions({ sub: 'creative' })), L = s.players[0].w.lager, stein = L.stone, gang = () => s.path.gang.reduce((a, b) => a + (b ? 1 : 0), 0);
  s.cmd(0, { c: 'sb', do: 'begin' }); assert.ok(s.cmd(0, { c: 'sb', do: 'walls', art: 'burgmauer', owner: 0, x: 70, z: 100, x1: 80, z1: 100 })); const n = s.buildings.filter((b) => b.type === 'burgmauer').length;
  assert.ok(n > 2, 'dazwischen stehen Bäume'); assert.equal(gang(), n); assert.equal(L.stone, stein); assert.equal(s.cmd(0, { c: 'sb', do: 'place', type: 'treppe', owner: 0, x: 90, z: 90 }), false, 'eine Treppe steht nie allein');
  assert.ok(s.cmd(0, { c: 'sb', do: 'undo' })); assert.equal(gang(), 0); assert.ok(s.cmd(0, { c: 'sb', do: 'redo' })); assert.equal(gang(), n);
});

test('Burggraben hält alle auf, die Zugbrücke trägt nur eigene Truppen, Angreifer schütten den Graben zu', () => {
  const s = new Sim({ ai: [false, false], start: 'reich', seed: 3 }); const p = s.players[0], [x, z] = field(s, 8); p.age = 2; p.wood = 3000; for (const b of s.buildings) b.def = { ...b.def, atk: null };
  const g = []; for (let i = -7; i <= 7; i++) for (const k of [-7, 7]) { g.push([x + i, z + k]); if (Math.abs(i) < 7) g.push([x + k, z + i]); } for (const [a, b] of g) s.addBuilding('graben', 0, a, b, true); // geschlossener Ring
  const u = s.addUnit('musketeer', 0, x, z), f = s.addUnit('musketeer', 1, x, z + 12); still(f); assert.ok(!s.path.gang.some(Boolean)); assert.equal(s.wallAt(x, z + 7, 0), null, 'Mauern verbinden sich nicht mit dem Graben');
  const L = s.wallPlan(0, x - 4, z - 4, x + 1, z + 4, 'graben').cells; assert.ok(L.length > 9 && L.every((q, i) => !i || Math.abs(q.x - L[i - 1].x) + Math.abs(q.z - L[i - 1].z) === 1), 'schräg gezogen bleibt das Wasser verbunden');
  s.path.who = 0; assert.ok(s.path.find(x, z, x, z + 12).partial, 'ohne Brücke kein Weg');
  const id = s.cmd(0, { c: 'gate', b: s.wallAt(x, z + 7, 0, true).id }); assert.ok(id); const b = s.get(id); assert.equal(b.type, 'zugbruecke'); assert.equal(b.cells.length, 3);
  assert.ok(!s.path.find(x, z, x, z + 12).partial); s.path.who = 1; assert.ok(s.path.find(x, z + 12, x, z).partial, 'Feinde kommen nicht hinüber');
  s.removeEnt(f, s.units); s.cmd(0, { c: 'move', ids: [u.id], x, z: z + 10 }); let steg = false; run(s, 25, () => { if (Math.abs(u.z - z - 7) < 0.3) steg = hoehe(s, u) >= b.y + 0.13; return !u.order; }); assert.ok(u.z > z + 9 && steg, 'geht auf den Bohlen hinüber');
  const t = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.equal(t.get(id).type, 'zugbruecke'); t.path.who = 0; assert.ok(!t.path.find(x, z, x, z + 12).partial);
  s.removeEnt(u, s.units); const n = s.buildings.filter((q) => q.def.grab).length, F = Array.from({ length: 6 }, (_, i) => s.addUnit('hussar', 1, x - 3 + i, z - 12)); s.cmd(1, { c: 'amove', ids: F.map((q) => q.id), x, z });
  run(s, 120, () => F.some((q) => Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5)); assert.ok(F.some((q) => Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5), 'Angreifer dringen ein'); assert.ok(s.buildings.filter((q) => q.def.grab).length < n, 'und haben dafür Graben zugeschüttet');
});

test('Burggebäude wirken: Ausbildung, Schaden, Unterhalt, Steuerunmut, Plünderung, Essen, Wohnraum', () => {
  const s = new Sim({ seed: 7, civs: ['albion', 'nordmark'], ai: [false, false] }), p = s.players[0]; p.age = 2; p.coin = p.food = p.wood = 1e5; for (const r of [...s.res]) if (r.type !== 'deer') s.removeRes(r); const tc = s.buildings.find((b) => b.owner === 0 && b.type === 'towncenter');
  const setze = (t) => { for (let r = 7; r < 50; r++) for (let k = 0; k < 40; k++) { const [x, z] = s.snap(t, tc.x + Math.sin(k * 0.157) * r, tc.z + Math.cos(k * 0.157) * r); if (s.canPlace(t, x, z, 1)) return s.addBuilding(t, 0, x, z, true); } throw new Error('kein Platz für ' + t); };
  setze('university'); setze('theatre'); run(s, 3); const u0 = p.w.unterhalt, raum = p.w.stadt.raum, wasser = p.w.wasser[1], spar = p.w.stadt.spar; s.cmd(0, { c: 'stadt', k: 'steuer', v: 7 }); run(s, 2); const st = () => p.w.stadt.gruende.find((g) => g[0] === 'steuern')[1]; assert.equal(st(), -10);
  for (const t of ['bergfried', 'burghof', 'herrenhaus', 'burgkueche', 'festsaal', 'thronsaal', 'schatzkammer', 'gesindehaus', 'waffenkammer', 'burgbrunnen', 'burgstall', 'kerker', 'vorratskeller']) setze(t); run(s, 3); const voll = p.w.unterhalt; assert.ok(voll > u0); setze('burgverwaltung'); run(s, 2);
  assert.ok(Math.abs(p.w.unterhalt - voll * 0.75) < 1e-6); assert.equal(st(), -7); assert.equal(p.w.stadt.raum, raum + 30); assert.ok(p.w.wasser[1] >= wasser + 14); assert.ok(p.w.stadt.spar < spar * 0.95); assert.equal(p.w.stadt.gruende.find((g) => g[0] === 'hof')[1], 10);
  assert.deepEqual([p.w.burg.drill, p.w.burg.reiter, p.w.burg.waffen, p.w.burg.schatz], [0.2, 0.25, 0.06, 1]);
  const b = setze('ritterquartier'), zeit = (burg) => { p.w.burg = burg; b.queue = [{ unit: 'hussar', n: 1, t: 0, total: 100 }]; s.updateBuilding(b); return b.queue[0].t; }; p.popCap = 200; const mit = zeit(p.w.burg), ohne = zeit(undefined); assert.ok(Math.abs(mit / ohne - 1.45) < 1e-6);
});

test('Erhöhen hebt Mauer, Turm und Torhaus an; der Weg dorthin führt stetig über die Stiege', () => {
  const { s, p, x, z } = burg(), stein = p.w.lager.stone, holz = p.wood; const turm = s.get(s.cmd(0, { c: 'turm', b: s.wallAt(x + 4, z, 0).id })), hp = turm.maxHp; p.w.lager.stone = stein; p.wood = holz;
  const u = s.addUnit('musketeer', 0, x, z + 4); for (const i of [2, 3, 4]) assert.ok(s.cmd(0, { c: 'erhoehen', b: s.wallAt(x + i, z, 0).id }));
  assert.equal(stein - p.w.lager.stone, 8, 'zwei Stücke und ein Turm'); assert.equal(holz - p.wood, 16); const t = s.wallAt(x + 4, z, 0); assert.equal(t.type, 'mauerturm'); assert.ok(istHoch(t)); assert.equal(t.maxHp, Math.round(hp * HOCHWERT.fest));
  assert.equal(s.cmd(0, { c: 'erhoehen', b: t.id }), false, 'nur einmal'); s.cmd(0, { c: 'move', ids: [u.id], x: x + 3, z, o: 1 }); let sprung = 0, vor = null;
  run(s, 40, () => { const h = hoehe(s, u); if (vor != null) sprung = Math.max(sprung, Math.abs(h - vor)); vor = h; return !u.order; }); assert.ok(u.o && Math.abs(u.x - x - 3) < 0.4); assert.ok(sprung < 0.45, `größter Schritt ${sprung}`);
  assert.ok(Math.abs(hoehe(s, u) - s.wallAt(x + 3, z, 0).y - HOCHWERT.hoch) < 1e-6); assert.equal(reichweite(s, u, u.def.r), u.def.r.range + HOCHWERT.weit); u.x = x + 4; assert.equal(reichweite(s, u, u.def.r), u.def.r.range + HOCHWERT.turmWeit);
  p.wood = 1e4; p.w.lager.stone = 1e4; assert.ok(s.cmd(0, { c: 'erhoehen', b: s.wallAt(x - 4, z, 0).id, alle: true })); for (let i = -4; i <= 4; i++) assert.ok(istHoch(s.wallAt(x + i, z, 0)), String(i));
  const tor = s.get(s.cmd(0, { c: 'gate', b: s.wallAt(x - 2, z, 0).id })); assert.ok(tor.type === 'burgtor' && tor.hoch); const r = restore(JSON.parse(JSON.stringify(snapshot(s)))); assert.ok(istHoch(r.get(tor.id))); assert.equal(r.get(tor.id).maxHp, tor.maxHp);
});

test('Niedrige Mauer: hält auf, ist nicht begehbar, deckt nur den, der dicht dahinter steht', () => {
  const s = new Sim({ ai: [false, false], start: 'reich', seed: 3 }), p = s.players[0], [x, z] = field(s, 7); p.age = 1; p.wood = 500; p.w.lager.stone = 40; for (const b of s.buildings) b.def = { ...b.def, atk: null };
  const w = s.addUnit('settler', 0, x, z + 3); assert.ok(s.cmd(0, { c: 'wall', art: 'niedermauer', ids: [w.id], x: x - 3, z, x1: x + 3, z1: z })); assert.equal(p.w.lager.stone, 33); run(s, 90, () => s.buildings.filter((b) => b.type === 'niedermauer').every((b) => b.done)); assert.ok(s.wallAt(x, z, 0).done);
  assert.ok(!s.path.gang.some(Boolean)); assert.ok(s.path.find(x, z - 2, x, z + 2).length > 1, 'kein gerader Weg hindurch'); const a = still(s.addUnit('musketeer', 0, x, z + 1)), b = still(s.addUnit('musketeer', 1, x, z - 5)); a.hp = a.maxHp = b.hp = b.maxHp = 1e4;
  const schuss = (t, by) => { const h = t.hp; s.hurt(t, 100, UNITS.musketeer.r, by); return h - t.hp; }, voll = schuss(b, a); assert.ok(Math.abs(schuss(a, b) / voll - BRUSTWEHR) < 1e-6); a.z = z + 4; assert.equal(schuss(a, b), voll, 'weiter hinten keine Deckung'); a.z = z + 1; b.z = z + 6; assert.equal(schuss(a, b), voll, 'von hinten keine Deckung');
  s.removeEnt(a, s.units); s.removeEnt(b, s.units); const t = s.get(s.cmd(0, { c: 'gate', b: s.wallAt(x, z, 0).id })); assert.equal(t.type, 'gate'); p.age = 2; assert.ok(s.cmd(0, { c: 'staerken', b: s.wallAt(x - 3, z, 0).id })); assert.equal(s.wallAt(x - 3, z, 0).type, 'burgmauer');
});
