// Begehbare Burg: Wehrgang als zweite Ebene des Wegenetzes, Treppen als einziger Aufgang, Türme und Torhäuser auf der Mauer.
import * as Mh from './mathe.js';
import { N, BUILDINGS } from './data.js';
import { hatWaren, zahlWaren } from './wirtschaft.js';

/** Startwerte. hoch: Höhe des Wehrgangs · weit: mehr Reichweite von oben · deckung: Anteil des Schadens, der von unten durchkommt · fall: Sturzschaden */
export const BURGWERT = { hoch: 2.1, weit: 2, turmWeit: 3, deckung: 0.55, turmDeckung: 0.4, wucht: 1.15, fall: 45 };
const STAERKER = { wall: 'burgmauer', gate: 'burgtor' };
const TUERME = ['mauerturm', 'rundturm', 'kanonenturm'];
export const istTurm = (b) => !!b && TUERME.includes(b.type);
export const istTor = (b) => b.type === 'gate' || b.type === 'burgtor' || b.type === 'zugbruecke';
/** Was sich als Linie ziehen lässt, und das Tor, das aus drei Stücken davon entsteht */
export const ZIEHBAR = { wall: 'gate', burgmauer: 'burgtor', graben: 'zugbruecke' };
const BOHLE = 0.14; // Oberkante der Zugbrücke
const SEITEN = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const feld = (x, z) => (z | 0) * N + (x | 0);

/** Wer kann Treppen steigen? Reiter, Geschütze und Wagen bleiben unten. */
export const steigt = (u) => !u.def.mounted && !['artillery', 'cav', 'lightcav'].some((t) => u.def.tags.includes(t)) && u.type !== 'wagon' && u.type !== 'deer';
export const oben = (s, x, z) => s.path.gang[feld(x, z)];
const bauAt = (s, x, z) => s.ents.get(s.occ[feld(x, z)]);

/** Trägt die Felder eines Burgteils in die obere Ebene ein oder löscht sie */
export function gangFelder(s, b, an) {
  const P = s.path, g = b.def.gang; if (!g) return;
  b.cells.forEach(([x, z], i) => { const c = feld(x, z); P.gang[c] = an && b.done ? g : 0; P.auf[c] = an && b.done && g === 2 ? -(b.axis[1] * N + b.axis[0]) : 0; P.fuss[c] = an && b.done && g === 2 && i === 1 ? 1 : 0; });
}
/** Nach Einsturz oder Abriss: wer oben stand, fällt an Ort und Stelle in die Bresche */
export function stuerze(s, b, by) {
  if (!b.def.gang) return; const C = new Set(b.cells.map(([x, z]) => feld(x, z)));
  for (const u of s.units.filter((q) => q.o && C.has(feld(q.x, q.z)))) { u.o = 0; u.path = null; u.key = ''; u.hp -= BURGWERT.fall; u.hit = s.tick; s.emit('sturz', { x: u.x, z: u.z }); if (u.hp <= 0) s.kill(u, by); }
}
/** Höhe der Füße über null. Auf der Treppe steigt sie stetig an. */
export function hoehe(s, u, x = u.x, z = u.z) {
  if (u.def?.see) return 0; // Schiffe schwimmen auf dem Wasserspiegel
  const h = s.h(x, z); if (!u.o) { if (!s.path.gate[feld(x, z)]) return h; const b = bauAt(s, x, z); return b?.type === 'zugbruecke' ? Math.max(h, b.y + BOHLE) : h; } const b = bauAt(s, x, z), g = oben(s, x, z); if (!b || !g) return h;
  if (g === 1) return b.y + BURGWERT.hoch;
  const [ax, az] = b.axis, m = b.cells[0], w = bauAt(s, m[0] - ax, m[1] - az), t = Math.max(0, Math.min(1, ((x - m[0]) * ax + (z - m[1]) * az + 0.5) / 2)); // 0 an der Mauer, 1 am Fuß
  return ((w?.y ?? b.y) + BURGWERT.hoch) * (1 - t) + Math.max(h, b.y - 0.1) * t;
}
const turm = (s, u) => u.o && istTurm(bauAt(s, u.x, u.z));
export const reichweite = (s, u, a) => a.range + (u.o && a.range >= 2 ? (turm(s, u) ? BURGWERT.turmWeit : BURGWERT.weit) : 0);
export function deckung(s, t, a, by) {
  if (t.kind !== 'unit' || by?.kind !== 'unit') return 1;
  if (t.o && !by.o && a.type !== 'siege') return turm(s, t) ? BURGWERT.turmDeckung : BURGWERT.deckung;
  return by.o && !t.o ? BURGWERT.wucht : 1;
}

/** Plätze auf dem Wehrgang rund um ein Feld, entlang der Mauer verteilt */
export function gangPlaetze(s, x, z, n, frei = () => true) {
  const P = s.path, a = feld(x, z), L = []; if (P.gang[a] !== 1) return L; const da = new Set([a]), q = [a];
  for (let k = 0; k < q.length && L.length < n && k < 600; k++) { if (frei(q[k])) L.push([(q[k] % N) + 0.5, ((q[k] / N) | 0) + 0.5]); for (const o of [1, -1, N, -N, N + 1, N - 1, -N + 1, -N - 1]) { const j = q[k] + o; if (P.gang[j] === 1 && !da.has(j)) { da.add(j); q.push(j); } } }
  return L;
}
/** Schickt Truppen auf die Mauer; wer nicht steigen kann, sammelt sich darunter. */
export function aufMauer(s, us, c) {
  const rauf = us.filter(steigt), rest = us.filter((u) => !steigt(u)), ids = new Set(rauf.map((u) => u.id)), voll = new Set(); for (const u of s.units) if (!ids.has(u.id)) { const o = u.order?.o ? u.order : u.o && !u.order ? u : null; if (o) voll.add(feld(o.x, o.z)); }
  const L = gangPlaetze(s, c.x, c.z, rauf.length, (i) => !voll.has(i)), da = [...rauf].sort((a, b) => Mh.hypot(a.x - c.x, a.z - c.z) - Mh.hypot(b.x - c.x, b.z - c.z) || a.id - b.id);
  da.forEach((u, i) => { const f = L[i]; if (!f) return rest.push(u); const o = { t: c.c, x: f[0], z: f[1], o: 1, speed: 0, dir: null }; if (c.c === 'patrol') { o.bx = u.x; o.bz = u.z; o.bo = u.o || 0; } s.give(u, o, c.q); });
  return rest;
}

/** Freie Richtung für eine Treppe, bevorzugt zur eigenen Stadt hin */
export function treppenSeite(s, b) {
  if (!b || !b.done || !(b.type === 'burgmauer' || istTurm(b))) return null; const tc = s.buildings.find((o) => o.owner === b.owner && o.type === 'towncenter') || b; let best = null, bd = 1e9;
  for (const [ax, az] of SEITEN) {
    if (![1, 2].every((k) => s.canPlace('treppe', b.x + ax * k, b.z + az * k)) || !s.path.free(feld(b.x + ax * 3, b.z + az * 3))) continue;
    const d = Mh.hypot(b.x + ax * 2 - tc.x, b.z + az * 2 - tc.z); if (d < bd) { bd = d; best = [ax, az]; }
  }
  return best;
}
const zahlbar = (s, p, t) => s.can(p, s.cost(p, t)) && (s.ohneWaren(p) || hatWaren(p, BUILDINGS[t].waren));
const zahle = (s, p, t) => { s.pay(p, s.cost(p, t)); if (!s.ohneWaren(p)) zahlWaren(p, BUILDINGS[t].waren); };
function ersetze(s, alt, type, cells, axis) {
  const k = alt.reduce((n, w) => n + w.hp / w.maxHp, 0) / alt.length, b = alt[0].cells.length === 1 && alt.length === 3 ? alt[1] : alt[0]; for (const w of alt) { s.setCells(w, 0); s.removeEnt(w, s.buildings); s.emit('swap', { id: w.id }); }
  const n = s.addBuilding(type, b.owner, b.x, b.z, true, cells, axis); n.hp = n.maxHp * k; return n;
}
/** Befehle: treppe, turm, staerken. Geben die Nummer des neuen Teils oder false zurück. */
export function burgBefehl(s, p, b, c) {
  if (!b || b.owner !== p.id || !b.done) return false;
  if (c.c === 'treppe') {
    const a = treppenSeite(s, b); if (!a || !s.aged(p, BUILDINGS.treppe.age) || !zahlbar(s, p, 'treppe')) return false; const u = s.units.filter((q) => q.owner === p.id && q.type === 'settler' && !q.o && !q.eng).sort((v, w) => (v.order ? 12 : 0) + Mh.hypot(v.x - b.x, v.z - b.z) - (w.order ? 12 : 0) - Mh.hypot(w.x - b.x, w.z - b.z) || v.id - w.id)[0]; if (!u) return false;
    zahle(s, p, 'treppe'); const n = s.addBuilding('treppe', p.id, b.x + a[0] * 1.5, b.z + a[1] * 1.5, false, [[b.x + a[0], b.z + a[1]], [b.x + a[0] * 2, b.z + a[1] * 2]], a), alt = u.order; s.give(u, { t: 'build', id: n.id }); if (alt?.t === 'gather') u.queue.push({ ...alt, on: false }); return n.id;
  }
  if (c.c === 'turm') { const t = c.art || 'mauerturm'; if (!TUERME.includes(t) || b.type === t || !(b.type === 'burgmauer' || istTurm(b)) || !s.aged(p, BUILDINGS[t].age) || !zahlbar(s, p, t)) return false; zahle(s, p, t); return ersetze(s, [b], t, [[b.x, b.z]], null).id; }
  if (c.c === 'staerken') { // Palisade zur Burgmauer, Tor zum Torhaus; mit alle: das ganze zusammenhängende Stück, solange Holz und Stein reichen
    if (!STAERKER[b.type] || !s.aged(p, BUILDINGS.burgmauer.age)) return false; const q = [b], da = new Set([b.id]); let id = false;
    for (let k = 0; k < q.length; k++) { const w = q[k], t = STAERKER[w.type]; if (!zahlbar(s, p, t)) break; if (c.alle) for (const [cx, cz] of w.cells) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { const o = s.wallAt(cx + x, cz + z, p.id); if (o && STAERKER[o.type] && o.done && !da.has(o.id)) { da.add(o.id); q.push(o); } } zahle(s, p, t); const n = ersetze(s, [w], t, w.cells, w.axis); if (w.locked) { n.locked = true; s.setCells(n, n.id); } id ||= n.id; }
    return id;
  }
  return false;
}
