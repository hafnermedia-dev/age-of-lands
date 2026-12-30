// Felder: Reservierung, Hieb für Hieb, Transport, Unterbrechung, Speichern.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { sandboxOptions } from '../src/sim/sandbox.js';
import { snapshot, restore } from '../src/sim/save.js';
import { BRACHE, GEHACKT, WAECHST, REIF, GARBE, TOT, FRUCHT, ARBEIT, JE_ZELLE, mitte, fruechte } from '../src/sim/feld.js';
import { CLIPS } from '../src/render/bewegung.js';
import { N } from '../src/sim/data.js';

/** Freie Fläche mit einem Hof und n Siedlern */
function hof(type = 'mill', n = 4, art = null) {
  const s = new Sim(sandboxOptions({ sub: 'creative', seed: 7, age: 2 })), sb = (o) => s.cmd(0, { c: 'sb', ...o }); let q = null, bs = 1e9;
  for (let z = 25; z < N - 25; z += 2) for (let x = 25; x < N - 25; x += 2) { let v = 0; for (let a = -9; a <= 9; a += 2) for (let b = -9; b <= 9; b += 2) { const h = s.h(x + a, z + b); if (h < 0.4) v += 5; v += Math.abs(h - s.h(x, z)); } if (v < bs) { bs = v; q = { x, z }; } }
  sb({ do: 'erase', what: 'alles', x: q.x, z: q.z, r: 16 }); for (const r of [...s.res]) if (Math.hypot(r.x - q.x, r.z - q.z) < 17) sb({ do: 'del', ids: [r.id] }); for (const u of [...s.units]) sb({ do: 'del', ids: [u.id] });
  sb({ do: 'place', type, owner: 0, x: q.x, z: q.z, rot: 0, done: true }); const b = s.buildings.at(-1); assert.equal(b.type, type); if (art) { b.feld.art = art; b.feld.c.fill(art); }
  const L = sb({ do: 'spawn', type: 'settler', n, owner: 0, x: q.x + 3, z: q.z + 3, form: 'linie', dir: 0 }); assert.equal(L.length, n); s.cmd(0, { c: 'gather', ids: L, t: b.id }); return { s, b, L, f: b.feld, leute: () => L.map((i) => s.get(i)) };
}
const lauf = (s, n, je) => { for (let i = 0; i < n; i++) { s.step1(); je?.(i); } };

test('Jede Teilfläche hat höchstens einen Bearbeiter, jeder Siedler seine eigene Stelle', () => {
  const { s, f, leute } = hof('mill', 10); let arbeit = 0;
  lauf(s, 1500, () => {
    const J = leute().map((u) => u.order?.f?.i).filter((i) => i != null); assert.equal(new Set(J).size, J.length, 'zwei auf derselben Fläche'); arbeit += J.length;
    for (const u of leute()) { const j = u.order?.f; if (j?.i != null) assert.equal(f.r[j.i], u.id); if (j?.da && j.i != null) { const [x, z] = mitte(f, j.i); assert.ok(Math.hypot(u.x - x, u.z - z) < 1.7, `arbeitet ${Math.hypot(u.x - x, u.z - z).toFixed(1)} neben der Fläche`); } }
  }); assert.ok(arbeit > 1500 * 6, 'die meisten arbeiten auf dem Feld');
});

test('Gebucht wird genau, was als Garbe eingesammelt und zum Haus getragen wurde', () => {
  const { s, b, f, leute } = hof('mill', 5, 'weizen'), p = s.players[0]; let vor = p.food, alt = [...f.s], getragen = 0, gebucht = 0, sprung = 0;
  lauf(s, 2400, () => {
    f.s.forEach((z, i) => { const a = alt[i]; if (a !== z) assert.ok((a === BRACHE && z === GEHACKT) || (a === GEHACKT && z === WAECHST) || (a === WAECHST && z === REIF) || (a === REIF && z === GARBE) || (a === GARBE && z === BRACHE), `Sprung ${a} → ${z}`); if (a === GARBE && z === BRACHE) getragen++; }); alt = [...f.s];
    if (p.food > vor + 0.001) { sprung++; gebucht += p.food - vor; const nah = Math.min(...leute().map((u) => s.gap(u, b))); assert.ok(nah <= 0.85, `gebucht wird am Haus, nicht ${nah} Felder davor`); } vor = p.food;
  });
  const unterwegs = leute().reduce((n, u) => n + (u.trag?.g || 0), 0), je = gebucht / (getragen - unterwegs); assert.ok(sprung > 5); assert.ok(je > JE_ZELLE.food * 0.85 && je < JE_ZELLE.food * 1.4, `je Fläche ${je}`);
});

test('Unterbrochene Arbeit bleibt liegen, wo sie war, und wird dort fortgesetzt', () => {
  const { s, b, f, leute } = hof('mill', 1, 'weizen'), [u] = leute(); let i = 0; while (i++ < 600 && !(u.anim === 'sense' && f.a[u.order.f.i] > 0.4)) s.step1(); assert.equal(u.anim, 'sense'); const j = u.order.f.i, a = f.a[j], d = f.q[j];
  s.cmd(0, { c: 'move', ids: [u.id], x: b.x - 7, z: b.z - 7 }); lauf(s, 60); assert.equal(f.a[j], a, 'Fortschritt bleibt'); assert.equal(f.r[j], 0, 'Reservierung ist frei'); assert.equal(f.s[j], REIF);
  s.cmd(0, { c: 'gather', ids: [u.id], t: b.id }); i = 0; while (i++ < 600 && f.s[j] === REIF && !(f.a[j] > a)) s.step1(); assert.ok(f.a[j] > a && f.a[j] < a + 0.05, 'geht an derselben Stelle weiter'); assert.equal(u.order.f.d, d, 'von derselben Seite');
});

test('Eine Last geht nicht verloren, wenn der Siedler anders eingeteilt wird', () => {
  const { s, leute, b } = hof('mill', 1, 'weizen'), [u] = leute(), p = s.players[0]; let i = 0; while (i++ < 1500 && !u.trag) s.step1(); const n = u.trag.n, vor = p.food; s.cmd(0, { c: 'move', ids: [u.id], x: b.x - 8, z: b.z }); lauf(s, 4); assert.equal(u.trag, null); assert.ok(Math.abs(p.food - vor - n) < 1e-6);
});

test('Stand mitten in der Ernte laden und gleich weiterrechnen', () => {
  const { s } = hof('plantation', 6, 'zucker'); lauf(s, 333); const t = restore(JSON.parse(JSON.stringify(snapshot(s)))); lauf(s, 400); lauf(t, 400);
  const bild = (q) => JSON.stringify([q.players[0].coin, q.units.map((u) => [u.id, u.x, u.z, u.anim, u.trag]), q.buildings.map((b) => b.feld)]); assert.equal(bild(t), bild(s));
});

test('Fruchtwahl: gilt für die nächste Aussaat, falsche Frucht wird abgelehnt', () => {
  const { s, b, f } = hof('mill', 8, 'weizen'); assert.equal(s.cmd(0, { c: 'frucht', b: b.id, art: 'kaffee' }), false); assert.ok(s.cmd(0, { c: 'frucht', b: b.id, art: 'kohl' })); assert.ok(f.c.every((c) => c === 'weizen')); lauf(s, 2400); assert.ok(f.c.includes('kohl'));
  assert.equal(fruechte('mill').length, 8); assert.equal(fruechte('plantation').length, 6); assert.equal(fruechte('farm').length, 3);
});

test('Reben und Sträucher werden nicht neu gesät', () => {
  const { s, f, leute } = hof('plantation', 6, 'wein'); lauf(s, 2400, () => { for (const u of leute()) assert.notEqual(u.anim, 'saeen'); }); assert.ok(f.s.every((z) => z !== GEHACKT || z === TOT));
});

test('Feld ist begehbar, aber nicht bebaubar; Abriss gibt es frei', () => {
  const { s, b, f } = hof('mill', 1), [x, z] = mitte(f, 22); assert.ok(s.path.freeAt(x, z)); assert.equal(s.canPlace('house', Math.round(x), Math.round(z)), false); s.cmd(0, { c: 'delete', t: b.id }); lauf(s, 2); assert.ok(!s.acker.includes(b.id));
});

test('Jeder Handgriff hat seine Bewegung im selben Takt', () => {
  for (const k in ARBEIT) { const A = ARBEIT[k], c = CLIPS.settler[A.anim]; assert.ok(c, k); assert.ok(Math.abs(c.d - A.t / A.takte) < 0.01, `${k}: Clip ${c.d} s, Hieb ${A.t / A.takte} s`); }
  for (const k in FRUCHT) assert.ok(ARBEIT[FRUCHT[k].ernte], k);
});

test('Sandkasten: Löschen, Rückgängig und Versetzen nehmen das Ackerland mit', () => {
  const { s, b, f } = hof('mill', 1, 'kohl'), sb = (o) => s.cmd(0, { c: 'sb', ...o }), land = () => s.acker.filter((q) => q === b.id).length, n = land(); assert.ok(n > 30);
  sb({ do: 'begin' }); sb({ do: 'del', ids: [b.id] }); assert.equal(land(), 0, 'gelöscht gibt frei'); sb({ do: 'undo' }); assert.equal(land(), n, 'Rückgängig belegt wieder');
  sb({ do: 'begin' }); assert.notEqual(sb({ do: 'move', ids: [b.id], x: b.x + 3, z: b.z }), false); const m = s.get(b.id); assert.notEqual(m.feld.x, f.x); assert.equal(m.feld.art, 'kohl'); assert.equal(land(), m.feld.s.filter((z) => z !== TOT).length);
  for (let i = 0; i < 6; i++) { sb({ do: 'del', ids: [s.buildings.at(-1).id] }); sb({ do: 'place', type: 'mill', owner: 0, x: b.x, z: b.z, rot: 0, done: true }); assert.equal(s.buildings.at(-1).type, 'mill', 'Runde ' + i); }
});
