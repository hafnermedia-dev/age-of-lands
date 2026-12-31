import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { BUILDINGS } from '../src/sim/data.js';

const run = (s, sec, until) => { for (let i = 0; i < sec * 20 && !s.over && !until?.(); i++) { s.step1(); s.events.length = 0; } };
/** Freie Fläche ohne Hindernisse suchen */
function field(s, r) {
  for (let z = 20; z < 140; z++) for (let x = 20; x < 140; x++) {
    let ok = true;
    for (let b = -r; b <= r && ok; b++) for (let a = -r; a <= r && ok; a++) ok = s.canPlace('wall', x + a + 0.5, z + b + 0.5);
    if (ok) return [x + 0.5, z + 0.5];
  }
  throw new Error('keine freie Fläche');
}
const fresh = (r = 7) => {
  const s = new Sim({ ai: [false, false], start: 'reich', seed: 3 }); s.buildings.find((b) => b.owner === 1).def = { ...BUILDINGS.towncenter, atk: null };
  return [s, ...field(s, r)];
};
const ring = (s, x, z, r) => { for (let i = -r; i <= r; i++) for (const [a, b] of [[i, -r], [i, r], [-r, i], [r, i]]) if (!s.wallAt(x + a, z + b, 0)) s.addBuilding('wall', 0, x + a, z + b, true); };

test('Gezogene Mauer wird bezahlt, gebaut und schließt an', () => {
  const [s, x, z] = fresh(), p = s.players[0], ids = [0, 1, 2].map((i) => s.addUnit('settler', 0, x + i, z + 3).id);
  assert.equal(s.cmd(0, { c: 'wall', ids, x: x - 5, z, x1: x + 5, z1: z }), 11);
  assert.equal(p.wood, 1200 - 55);
  assert.equal(s.wallPlan(0, x - 5, z, x + 5, z).n, 0, 'vorhandene Stücke kosten nichts');
  assert.equal(s.cmd(0, { c: 'wall', ids, x: x + 5, z, x1: x + 5, z1: z - 4 }), 4);
  run(s, 60, () => s.buildings.every((b) => b.done));
  assert.equal(s.buildings.filter((b) => b.type === 'wall' && b.done).length, 15);
  s.destroy(s.wallAt(x, z, 0), null); assert.equal(s.wallPlan(0, x, z, x, z).n, 1, 'einzelne Lücke lässt sich schließen');
  p.wood = 12; assert.equal(s.wallPlan(0, x - 5, z + 5, x + 5, z + 5).n, 2, 'nur so lang wie das Holz reicht');
});

test('Tor braucht drei gerade Stücke und lässt nur Besitzer durch', () => {
  for (const [dx, dz] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const [s, x, z] = fresh();
    ring(s, x, z, 5);
    const own = s.addUnit('pikeman', 0, x, z), foe = s.addUnit('pikeman', 1, x + 1, z + 1);
    for (const u of [own, foe]) u.stance = 'hold', u.def = { ...u.def, m: null, los: 0 };
    const walls = s.buildings.filter((b) => b.type === 'wall'); assert.equal(s.gateSpan(s.wallAt(x - 5, z - 5, 0)), null, 'Ecke ist kein Tor');
    if (dx && dz) { // diagonale Mauer quer durch den Ring
      for (const w of walls) s.destroy(w, null);
      for (let k = -7; k <= 7; k++) if (!s.wallAt(x + dx * k, z + dz * k, 0)) s.addBuilding('wall', 0, x + dx * k, z + dz * k, true);
      const id = s.cmd(0, { c: 'gate', b: s.wallAt(x, z, 0).id }); assert.ok(id);
      s.path.who = 0; const a = s.path.find(x + 2, z - dz * 2, x - 2, z + dz * 2); assert.ok(a.length && !a.partial && a.length <= 4, 'kurzer Weg durchs Tor');
      s.path.who = 1; const len = (q, from) => q.reduce(([d, px, pz], [ax, az]) => [d + Math.hypot(ax - px, az - pz), ax, az], [0, ...from])[0];
      assert.ok(len(s.path.find(x + 2, z - dz * 2, x - 2, z + dz * 2), [x + 2, z - dz * 2]) > 12, 'Feind muss außen herum'); continue;
    }
    const side = dx ? s.wallAt(x, z - 5, 0) : s.wallAt(x - 5, z, 0);
    const id = s.cmd(0, { c: 'gate', b: side.id }); assert.ok(id); assert.equal(s.get(id).cells.length, 3);
    for (const [o, u] of [[0, own], [1, foe]]) s.cmd(o, { c: 'move', ids: [u.id], x: dx ? x : x - 7, z: dx ? z - 7 : z });
    run(s, 15);
    const out = (u) => Math.max(Math.abs(u.x - x), Math.abs(u.z - z)) > 5.5;
    assert.ok(out(own), 'eigene Einheit kommt hinaus'); assert.ok(!out(foe), 'Feind bleibt eingesperrt');
    s.destroy(s.get(id), null); s.cmd(1, { c: 'move', ids: [foe.id], x: dx ? x : x - 7, z: dx ? z - 7 : z }); run(s, 15); assert.ok(out(foe), 'zerstörtes Tor ist offen');
  }
});

test('Angreifer brechen durch einen geschlossenen Ring', () => {
  for (const c of ['amove', 'attack']) {
    const [s, x, z] = fresh(); ring(s, x, z, 4); const h = s.addBuilding('house', 0, x, z, true);
    const ids = Array.from({ length: 12 }, (_, i) => s.addUnit(i % 2 ? 'pikeman' : 'musketeer', 1, x - 6 + i, z + 7).id);
    s.cmd(1, { c, ids, x, z, t: h.id }); let worst = 0;
    for (let i = 0; i < 20 * 150 && s.get(h.id); i++) { const t = performance.now(); s.step1(); s.events.length = 0; worst = Math.max(worst, performance.now() - t); }
    assert.ok(!s.get(h.id), `${c}: Haus im Ring wurde nicht erreicht`);
    assert.ok(s.buildings.filter((b) => b.type === 'wall').length > 20, `${c}: nur eine Bresche, nicht der ganze Ring`);
    console.log(c, 'längster Takt', worst.toFixed(1), 'ms');
  }
});

test('KI besiegt einen eingemauerten, untätigen Spieler', () => {
  const s = new Sim({ level: 'hard', seed: 7 }), tc = s.buildings.find((b) => b.owner === 0); let worst = 0;
  for (let i = -8; i <= 8; i++) for (const [a, b] of [[i, -8], [i, 8], [-8, i], [8, i]]) if (s.canPlace('wall', tc.x + a, tc.z + b)) s.addBuilding('wall', 0, tc.x + a, tc.z + b, true);
  while (!s.over && s.tick < 1200 * 14) { const t = performance.now(); s.step1(); s.events.length = 0; worst = Math.max(worst, performance.now() - t); }
  console.log('Ende nach', (s.tick / 1200).toFixed(1), 'min, längster Takt', worst.toFixed(1), 'ms'); assert.equal(s.over?.winner, 1);
});

test('Verriegeltes Tor hält auch eigene Einheiten auf', () => {
  const [s, x, z] = fresh(); ring(s, x, z, 5);
  const id = s.cmd(0, { c: 'gate', b: s.wallAt(x, z - 5, 0).id }), u = s.addUnit('pikeman', 0, x, z), inside = () => Math.abs(u.z - z) < 5 && Math.abs(u.x - x) < 5;
  assert.equal(s.cmd(1, { c: 'lock', b: id }), false, 'nur der Besitzer');
  assert.ok(s.cmd(0, { c: 'lock', b: id })); s.cmd(0, { c: 'move', ids: [u.id], x, z: z - 8 }); run(s, 12); assert.ok(inside());
  assert.ok(s.cmd(0, { c: 'lock', b: id })); s.cmd(0, { c: 'move', ids: [u.id], x, z: z - 8 }); run(s, 12); assert.ok(!inside());
});

for (const seed of [3, 5, 7, 11]) test(`KI baut eine Stadtmauer und sperrt sich nicht aus (Karte ${seed})`, () => {
  const s = new Sim({ ai: [false, true], civs: ['albion', 'sahran'], level: 'normal', seed }), p = s.players[1], tc = s.buildings.find((b) => b.owner === 1);
  for (const u of s.units.filter((o) => o.owner === 0)) s.kill(u, null);
  for (let i = 0; i < 14; i++) s.addUnit('settler', 1, tc.x - 4 + (i % 7), tc.z + 4 + (i / 7 | 0));
  { const f = s.buildings.find((b) => b.owner === 0); f.hp = f.maxHp = 1e9; } // sonst endet die Partie mit dem Sieg, bevor gezählt wird
  p.age = 2; p.popCap = 60; for (const t of ['barracks', 'stable']) { const at = p.ai?.spot?.(t, tc) || (s.ais || s.ai).find((a) => a?.id === 1).spot(t, tc); s.addBuilding(t, 1, ...at, true); }
  run(s, 480); // der Ring schließt sich je nach Karte zwischen 300 und 480 Sekunden
  // Fällt ein Siedler einen Baum, der den Ring mit abschloss, flickt der Gegner die Lücke in Sekunden; dafür bekommt er höchstens 30
  const zu = () => { s.path.who = 0; return s.path.find(80, 80, tc.x, tc.z, tc.id).partial; }; for (let i = 0; i < 30 && !zu(); i++) run(s, 1);
  const mine = s.buildings.filter((b) => b.owner === 1), gates = mine.filter((b) => b.type === 'gate'), walls = mine.filter((b) => b.type === 'wall' && b.done);
  s.path.who = 1; const own = s.path.find(80, 80, tc.x, tc.z, tc.id); s.path.who = 0; const foe = s.path.find(80, 80, tc.x, tc.z, tc.id);
  console.log(`Karte ${seed}: ${gates.length} Tore, ${walls.length} Mauerstücke, für Feinde ${foe.partial ? 'geschlossen' : 'offen'}, Siedler ${s.units.filter((u) => u.owner === 1 && u.type === 'settler').length}`);
  assert.ok(gates.length >= 1); assert.ok(walls.length > 25); assert.ok(!own.partial, 'eigener Weg bleibt frei'); assert.ok(foe.partial, 'Ring ist für Feinde geschlossen');
  const idle = s.units.filter((u) => u.owner === 1 && u.type === 'settler' && !u.order).length; assert.ok(idle < 4, `${idle} untätige Siedler`);
});
