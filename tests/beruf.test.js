// Berufe: feste Plätze, Buchung im Treffer, Fall des Baums, Unterbrechung, Speichern.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { snapshot, restore } from '../src/sim/save.js';
import { GRIFF, PLATZ, FAELLEN, ENTASTEN, platz, liegt, hoechstens, schlaegt } from '../src/sim/beruf.js';
import { CLIPS } from '../src/render/bewegung.js';
import { N } from '../src/sim/data.js';

/** Freie ebene Fläche mit einem Arbeitsort und n Siedlern */
function ort(type, n) {
  const s = new Sim(sandboxOptions({ sub: 'creative', seed: 7, age: 2 })), sb = (o) => s.cmd(0, { c: 'sb', ...o }); let q = null, bs = 1e9; sb({ do: 'rule', key: 'infinite', v: false }); if (s.sb) { s.sb.infinite = false; s.sb.regen = false; }
  for (let z = 25; z < N - 25; z += 2) for (let x = 25; x < N - 25; x += 2) { let v = 0; for (let a = -9; a <= 9; a += 2) for (let b = -9; b <= 9; b += 2) { const h = s.h(x + a, z + b); if (h < 0.4) v += 5; v += Math.abs(h - s.h(x, z)); } if (v < bs) { bs = v; q = { x, z }; } }
  sb({ do: 'erase', what: 'alles', x: q.x, z: q.z, r: 16 }); for (const r of [...s.res]) if (Math.hypot(r.x - q.x, r.z - q.z) < 17) sb({ do: 'del', ids: [r.id] }); for (const u of [...s.units]) sb({ do: 'del', ids: [u.id] });
  let t; if (type === 'tree' || type === 'mine') t = s.addRes(type, type === 'mine' ? q.x : q.x + 0.5, type === 'mine' ? q.z : q.z + 0.5); else { sb({ do: 'place', type, owner: 0, x: q.x, z: q.z, rot: 0, done: true }); t = s.buildings.at(-1); assert.equal(t.type, type); }
  const L = sb({ do: 'spawn', type: 'settler', n, owner: 0, x: q.x + 5, z: q.z + 5, form: 'linie', dir: 0 }); s.cmd(0, { c: 'gather', ids: L, t: t.id }); return { s, t, q, L, p: s.players[0], leute: () => L.map((i) => s.get(i)) };
}
const lauf = (s, n, je) => { for (let i = 0; i < n; i++) { s.step1(); je?.(i); } };
const eigen = (s, t, U) => { const P = U.filter((u) => u.order?.id === t.id && u.order.p != null).map((u) => u.order.p); assert.equal(new Set(P).size, P.length, 'zwei auf demselben Platz'); assert.ok(P.length <= hoechstens(t)); for (const u of U) if (u.order?.on && u.order.id === t.id) { const q = platz(t, u.order.p); assert.ok(Math.hypot(q.x - u.x, q.z - u.z) < 0.15, 'arbeitet neben dem Platz'); } };

test('Holzfäller: eigene Plätze, erst fällen, dann entasten, dann ablängen; Holz nur im Treffer', () => {
  const { s, t, p, leute } = ort('tree', 5); let vor = p.wood, k = 0, fall = 0, arten = new Set();
  lauf(s, 2600, () => {
    if (s.ents.has(t.id)) eigen(s, t, leute()); assert.ok((t.k || 0) >= k); k = t.k || 0; for (const u of leute()) if (u.order?.on) arten.add(u.anim);
    if (p.wood > vor + 1e-9) { assert.ok(liegt(t), 'Holz erst vom liegenden Stamm'); assert.ok(leute().some((u) => ['asten', 'saegen'].includes(u.anim) && schlaegt(s, u)) || !s.ents.has(t.id), 'gebucht ohne Treffer'); }
    for (const e of s.events) if (e.e === 'faellt' || e.type === 'faellt' || e[0] === 'faellt') fall++; vor = p.wood;
  });
  assert.ok(k >= FAELLEN + ENTASTEN); for (const a of ['chop', 'asten', 'saegen']) assert.ok(arten.has(a), a); void fall;
});

test('Ein Holzfäller bringt im Mittel so viel wie vorher', () => {
  const { s, t, p } = ort('tree', 1); let an = 0, vor = p.wood, i = 0; while (s.ents.has(t.id) && i++ < 9000) { s.step1(); const u = s.units[0]; if (u.order?.on && !an) an = s.tick; } assert.ok(!s.ents.has(t.id), 'Baum ganz verarbeitet');
  const je = (p.wood - vor) / ((s.tick - an) / 20) / p.gather.wood; assert.ok(je > 0.68 && je < 0.82, `je Sekunde ${je.toFixed(3)}`);
});

test('Unterbrochen und fortgesetzt: der Baum merkt sich jeden Hieb', () => {
  const { s, t, q, leute, L } = ort('tree', 1); while ((t.k || 0) < 5) s.step1(); s.cmd(0, { c: 'move', ids: L, x: q.x - 7, z: q.z - 7 }); lauf(s, 80); assert.equal(t.k, 5); assert.ok(!s.plaetze.get(t.id)?.size || leute()[0].order?.p == null);
  s.cmd(0, { c: 'gather', ids: L, t: t.id }); while (!liegt(t)) s.step1(); assert.ok(t.w >= 0 && t.amount === t.max);
});

test('Silbermine: elf Plätze an Wand und Halde, der Rest wartet oder geht weiter', () => {
  const { s, t, p, leute } = ort('mine', 14), vor = p.coin; lauf(s, 900, () => eigen(s, t, leute())); const n = leute().filter((u) => u.order?.on && u.order.id === t.id).length; assert.equal(n, 11); assert.ok(p.coin > vor + 100); assert.ok(leute().some((u) => u.anim === 'brechen'));
});

for (const type of Object.keys(PLATZ)) test(`${type}: jeder an seinem Platz im Betrieb, danach wieder hinaus`, () => {
  const { s, t, q, L, leute } = ort(type, PLATZ[type].length); t.ein = { iron: 40, planks: 40 }; lauf(s, 500, () => eigen(s, t, leute()));
  assert.ok(leute().every((u) => u.order?.on), 'alle arbeiten'); assert.equal(t.workers, PLATZ[type].length); assert.ok(t.eff > 0); const an = new Set(); lauf(s, 400, () => leute().forEach((u) => an.add(u.anim))); if (type === 'toolsmith') for (const a of ['schmieden', 'loeschen', 'gluehen']) assert.ok(an.has(a), a); else assert.ok(an.has('brechen'));
  const d = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(s, 200); lauf(d, 200); assert.deepEqual(JSON.parse(JSON.stringify(snapshot(d).units)), JSON.parse(JSON.stringify(snapshot(s).units)), 'nach dem Laden geht es gleich weiter');
  s.cmd(0, { c: 'move', ids: L, x: q.x - 8, z: q.z + 6 }); lauf(s, 400); for (const u of leute()) { assert.ok(!u.innen); assert.ok(Math.hypot(u.x - q.x + 8, u.z - q.z - 6) < 3, 'kam heraus'); }
});

test('Bewegung und Rechnung haben denselben Takt', () => { for (const a in GRIFF) { const c = CLIPS.settler[a]; assert.ok(c, a); if (a !== 'build') { assert.ok(c.fest, a); assert.ok(Math.abs(1 / c.hieb - GRIFF[a].t / 20) < 1e-6, a); } } });

test('Die gezeigte Bewegung ist im Treffer dort, wo die Rechnung bucht', async () => {
  const { backeBewegungen, bewege, FIGURDATEN } = await import('../src/render/figuren.js'), alt = FIGURDATEN.clips, typen = FIGURDATEN.typen; FIGURDATEN.clips = backeBewegungen().clips; FIGURDATEN.typen = { settler: { gross: 1 } };
  for (const n in CLIPS.settler) if (CLIPS.settler[n].fest) { const c = FIGURDATEN.clips.settler[n]; assert.ok(c.fest, n); for (const seed of [0, 2.3, 5.9]) { const st = {}, t = 0.7 / c.hieb; bewege(st, 'settler', n, t, seed, 0, 0.05, 0); assert.ok(Math.abs((st.zeile - c.y) / c.n - 0.7) < 1e-6, `${n} ${seed}`); } }
  FIGURDATEN.clips = alt; FIGURDATEN.typen = typen;
});

test('Im dichten Wald bekommt niemand einen Platz, den er nicht erreicht', () => {
  const s = new Sim(sandboxOptions({ sub: 'creative', seed: 7, age: 2 })), sb = (o) => s.cmd(0, { c: 'sb', ...o }); for (const u of [...s.units]) sb({ do: 'del', ids: [u.id] });
  let best, bn = -1; for (let z = 20; z < 140; z += 4) for (let x = 20; x < 140; x += 4) { const n = s.res.filter((r) => r.type === 'tree' && Math.hypot(r.x - x, r.z - z) < 9).length; if (n > bn) { bn = n; best = [x, z]; } }
  const B = s.res.filter((r) => r.type === 'tree').sort((a, b) => Math.hypot(a.x - best[0], a.z - best[1]) - Math.hypot(b.x - best[0], b.z - best[1])).slice(0, 16);
  for (const t of B) { const L = sb({ do: 'spawn', type: 'settler', n: 2, owner: 0, x: t.x + 1.5, z: t.z + 1.5, form: 'linie', dir: 0 }); s.cmd(0, { c: 'gather', ids: L, t: t.id }); }
  let suchen = 0; const f = s.path.find; s.path.find = function (...a) { suchen++; return f.apply(this, a); }; for (let i = 0; i < 600; i++) { if (i === 400) suchen = 0; s.step1(); s.events.length = 0; }
  const wirkt = s.units.filter((u) => GRIFF[u.anim]).length, geht = s.units.filter((u) => u.anim === 'walk').length; assert.ok(wirkt >= 28, `nur ${wirkt} von ${s.units.length} arbeiten`); assert.ok(geht <= 3, `${geht} laufen`); assert.ok(suchen < 60, `${suchen} Wegsuchen`);
});
