// Truppentransport: Länder erkennen, Landestellen suchen, Einschiffen und Ausschiffen mit dem Beiboot. Startwerte stehen in BORD.
// Passagiere liegen in u.inside des Schiffs, wie die Besatzung eines Gebäudes. Das Beiboot pendelt zwischen Schiff und Strand (order.boot = Takt der Abfahrt).
import * as Mh from './mathe.js';
import { N } from './data.js';
import { fahrwasser, fahre } from './see.js';
import { modHp } from './sandbox.js';
import { kuestenwache } from './blick.js';

/** weit: so weit vom Strand darf das Schiff ankern · boot: Takte für eine ganze Fahrt, davon hin: Ankunft am Strand, holt: Ein- oder Aussteigen, ab: Rückweg · je: Gewicht je Fahrt · nah: so weit vom Treffpunkt warten die Leute · warten: danach fährt das Schiff ohne Nachzügler */
export const BORD = { weit: 8, kurz: 4.4, boot: 76, hin: 26, holt: 30, ab: 50, je: 4, nah: 5.5, warten: 900 };
/** Ein Land zählt erst ab dieser Größe */
const LAND = 60;

// ---------- Länder ----------
/** Zusammenhängende Landflächen (s.land, 0 = keine) und alle Strandfelder, vor denen ein Schiff ankern kann (s.ufer). Wird mit dem Fahrwasser neu berechnet. */
export function landNeu(s) {
  const T = s.path.terrain, L = (s.land = new Uint8Array(N * N)), S = s.see.terrain, M = s.meer, U = (s.ufer = []); let nr = 0; const klein = new Uint8Array(N * N);
  for (let i0 = 0; i0 < N * N; i0++) {
    if (T[i0] || L[i0] || klein[i0] || nr > 250) continue; const q = [i0]; nr++; L[i0] = nr;
    for (let k = 0; k < q.length; k++) for (const o of [1, -1, N, -N]) { const j = q[k] + o; if (j >= 0 && j < N * N && !T[j] && !L[j]) { L[j] = nr; q.push(j); } }
    if (q.length < LAND) { for (const i of q) { L[i] = 0; klein[i] = 1; } nr--; }
  }
  s.laender = nr;
  const R = BORD.weit, P = []; for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const d = Mh.hypot(a, b); if (d <= R && d >= BORD.kurz) P.push([d, a, b]); } P.sort((p, q) => p[0] - q[0] || p[2] - q[2] || p[1] - q[1]);
  for (let z = 3; z < N - 3; z++) for (let x = 3; x < N - 3; x++) {
    const i = z * N + x; if (!L[i] || !(T[i + 1] || T[i - 1] || T[i + N] || T[i - N]) || s.map.heightAt(x + 0.5, z + 0.5) > 1.2) continue;
    for (const [d, a, b] of P) { const X = x + a, Z = z + b; if (X < 2 || Z < 2 || X > N - 3 || Z > N - 3) continue; const j = Z * N + X; if (!S[j] && M[j]) { U.push({ x: x + 0.5, z: z + 0.5, sx: X + 0.5, sz: Z + 0.5, d, land: L[i] }); break; } }
  }
}
/** Nummer des Landes an einem Punkt, 0 = Wasser, Fels oder Splitter */
export function land(s, x, z) { fahrwasser(s); return s.land[(z | 0) * N + (x | 0)] || 0; }
/** Trennt tiefes Wasser zwei Punkte? Unbekannter Boden zählt nicht als getrennt. */
export function getrennt(s, ax, az, bx, bz) { fahrwasser(s); if (s.laender < 2) return false; const a = land(s, ax, az), b = land(s, bx, bz); return !!a && !!b && a !== b; }
/** Strandfeld auf dem Land nr, das einem Ziel am nächsten liegt; zu: Schiff, dessen Weg mitzählt */
export function landestelle(s, x, z, nr = 0, zu = null) {
  fahrwasser(s); let best = null, bw = 1e9; for (const e of s.ufer) { if (nr && e.land !== nr) continue; const w = Mh.hypot(e.x - x, e.z - z) + e.d * 0.4 + (zu ? Mh.hypot(e.sx - zu.x, e.sz - zu.z) * 0.3 : 0); if (w < bw && !s.occ[(e.z | 0) * N + (e.x | 0)]) { bw = w; best = e; } } return best;
}
/** Wer zu Fuß übers Wasser will, geht bis an den nächsten Strand des eigenen Landes */
export function anDenStrand(s, u, x, z) { if (!getrennt(s, u.x, u.z, x, z)) return null; const e = landestelle(s, x, z, land(s, u.x, u.z)); return e && [e.x, e.z]; }

// ---------- Platz an Bord ----------
export const gewicht = (u) => (u.def.tags.includes('artillery') || u.type === 'wagon' ? 4 : u.def.mounted ? 2 : 1);
export const anBord = (u) => (u.inside || []).reduce((n, q) => n + gewicht(q), 0);
export const kommen = (s, u) => s.units.filter((q) => q.order?.t === 'bord' && q.order.id === u.id);
export const frei = (s, u) => (u.def.traegt || 0) - anBord(u) - kommen(s, u).reduce((n, q) => n + gewicht(q), 0);

// ---------- Befehle ----------
/** Einheiten sollen auf dieses Schiff. Es kommt ihnen an den Strand entgegen. Rückgabe: wie viele Platz finden */
export function einschiffen(s, u, us, q) {
  if (!u?.def.traegt || u.hp <= 0) return 0; us = us.filter((v) => !v.def.see && !v.o && !(v.order?.t === 'bord' && v.order.id === u.id)); if (!us.length) return 0;
  const nr = land(s, us[0].x, us[0].z); us = us.filter((v) => { const l = land(s, v.x, v.z); return !l || !nr || l === nr; }); let o = u.order;
  if (o?.t !== 'laden' || (nr && land(s, o.lx, o.lz) !== nr)) {
    const e = landestelle(s, us.reduce((n, v) => n + v.x, 0) / us.length, us.reduce((n, v) => n + v.z, 0) / us.length, nr, u); if (!e) return 0;
    if (o?.t === 'laden') for (const v of kommen(s, u)) s.next(v); o = { t: 'laden', x: e.sx, z: e.sz, lx: e.x, lz: e.z, bis: s.tick + BORD.warten }; s.give(u, o);
  } else o.bis = s.tick + BORD.warten;
  let da = frei(s, u), n = 0; for (const v of us) { const g = gewicht(v); if (g > da) continue; da -= g; n++; s.give(v, { t: 'bord', id: u.id, x: o.lx, z: o.lz }, q); } return n;
}
/** Beladenes Schiff bringt seine Leute nahe an einen Punkt an Land; nur: Liste einzelner Passagiere, am: danach Angriffsmarsch zum Punkt */
export function ausschiffen(s, u, x, z, am = false, nur = null) {
  if (!u?.def.traegt || !u.inside?.length) return false; const hier = x == null; const e = hier ? landestelle(s, u.x, u.z) : landestelle(s, x, z, land(s, x, z), u); if (!e) return false;
  if (nur) nur = nur.filter((id) => u.inside.some((q) => q.id === id)); if (nur && !nur.length) return false; for (const v of kommen(s, u)) s.next(v);
  s.give(u, { t: 'landen', x: e.sx, z: e.sz, lx: e.x, lz: e.z, nx: hier ? null : x, nz: hier ? null : z, am: am ? 1 : 0, nur }); return true;
}

// ---------- Ablauf ----------
/** Einheit auf dem Weg zum Treffpunkt */
export function bordSchritt(s, u, o) {
  const b = s.ents.get(o.id); if (!b || b.order?.t !== 'laden') return s.next(u);
  if (Mh.hypot(u.x - o.x, u.z - o.z) < BORD.nah * 0.55 || (u.warteBord && Mh.hypot(u.x - o.x, u.z - o.z) < BORD.nah)) { u.warteBord = 1; u.path = null; u.key = ''; s.setAnim(u, 'idle'); s.turn(u, Mh.atan2(b.x - u.x, b.z - u.z), 0.15); return; }
  u.warteBord = 0; s.setAnim(u, 'walk'); const end = s.goto(u, o.x, o.z, 0); if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.02) u.stuck++; else if (u.stuck > 0) u.stuck -= 0.5;
  if (u.stuck > 16 || (end && u.key)) { u.stuck = 0; u.key = ''; if (Mh.hypot(u.x - o.x, u.z - o.z) < BORD.nah) u.warteBord = 1; else if ((u.tries = (u.tries || 0) + 1) > 5) s.next(u); }
}
/** Reiter, Geschütze und Wagen setzen mit dem Prahm über, alle anderen mit dem Beiboot */
export const schwer = (q) => gewicht(q) > 1;
/** Bis BORD.je Gewicht in ein Boot */
function fuhre(L, last) { const G = []; let n = 0; for (const q of L) { if (schwer(q) !== !!last) continue; const g = gewicht(q); if (G.length && n + g > BORD.je) break; G.push(q); n += g; } return G; }
function ankern(s, u, o) { if (o.da) return true; if (!fahre(s, u, [o.x, o.z], 1.1)) { if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.01) { if (++u.stuck > 120) o.da = 1; } else u.stuck = 0; if (!o.da) return false; } o.da = 1; u.stuck = 0; return true; }
const anLand = (u, o) => (u.inside || []).filter((q) => !o.nur || o.nur.includes(q.id));
/** Wer gerade im Boot sitzt; für die Ansicht */
export const imBoot = (u, o) => (o.t === 'landen' ? (o.holt ? [] : fuhre(anLand(u, o), o.schwer)) : (u.inside || []).filter((q) => o.fracht?.includes(q.id)));
/** Vor Anker legt sich das Schiff quer, damit das Boot längsseits ablegen kann */
function quer(s, u, o) { s.setAnim(u, 'idle'); u.v = (u.v || 0) * 0.9; const w = Mh.atan2(o.lx - u.x, o.lz - u.z); s.turn(u, w + (Mh.sin(w - u.dir) >= 0 ? -1.5707963 : 1.5707963), 0.04); }
const leinen = (s, o, q) => { o.boot = s.tick; o.schwer = schwer(q) ? 1 : 0; delete o.fracht; };
/** Schiff nimmt Leute auf */
export function ladeSchritt(s, u, o) {
  if (!ankern(s, u, o)) return; quer(s, u, o); const L = kommen(s, u);
  if (o.boot) {
    const t = s.tick - o.boot; if (t >= BORD.holt && !o.holt) { o.holt = s.tick; o.fracht = []; for (const q of fuhre(L.filter((v) => v.warteBord), o.schwer)) { if (gewicht(q) > u.def.traegt - anBord(u)) continue; delete q.warteBord; q.order = null; q.queue = []; q.bord = u.id; q.v = 0; s.enter(q, u); o.fracht.push(q.id); } if (u.inside?.length) s.emit('anbord', { p: u.owner, id: u.id, x: o.lx, z: o.lz }); }
    if (t >= BORD.boot) { o.boot = 0; delete o.holt; } return;
  }
  if (!L.length || s.tick > o.bis) { for (const q of L) s.next(q); return s.next(u); }
  const da = L.filter((q) => q.warteBord); if (da.length && (da.length === L.length || da.reduce((n, q) => n + gewicht(q), 0) >= BORD.je || s.tick % 60 === 0)) leinen(s, o, da[0]);
}
/** Schiff bringt Leute an Land; dort verteilen sie sich */
export function landeSchritt(s, u, o) {
  kuestenwache(s, u, o);
  if (!ankern(s, u, o)) return; quer(s, u, o); const L = anLand(u, o);
  if (o.boot) { const t = s.tick - o.boot; if (t >= BORD.holt && !o.holt) { o.holt = s.tick; an_land(s, u, o, fuhre(L, o.schwer)); } if (t >= BORD.boot) { o.boot = 0; delete o.holt; } return; }
  if (!L.length) { if (o.zahl) s.emit('anland', { p: u.owner, id: u.id, x: o.lx, z: o.lz }); return s.next(u); } leinen(s, o, L[0]);
}
function an_land(s, u, o, G) {
  s.path.who = u.owner; const w = Mh.atan2(o.lx - o.x, o.lz - o.z), p = s.players[u.owner];
  for (const q of G) {
    const k = (o.zahl = (o.zahl || 0) + 1) - 1, a = k * 2.4, r = 0.7 * Math.sqrt(k), f = s.path.nearestFree(o.lx, o.lz) || [o.lx, o.lz]; u.inside.splice(u.inside.indexOf(q), 1); delete q.bord;
    q.x = q.px = f[0]; q.z = q.pz = f[1]; q.o = 0; q.dir = q.rd = w; q.rx = q.rz = undefined; const m = s.maxHp(q.type, p) * modHp(q); q.hp *= m / q.maxHp; q.maxHp = m; /* Aufrüstungen nachholen */ s.ents.set(q.id, q); s.units.push(q); q.queue = []; s.setAnim(q, 'idle');
    // ohne Ziel verteilen sie sich hinter dem Strand, mit Ziel marschieren sie gelockert dorthin
    const zx = o.nx ?? o.lx + Mh.sin(w) * 4, zz = o.nz ?? o.lz + Mh.cos(w) * 4, g = s.path.nearestFree(zx + Mh.sin(a) * r, zz + Mh.cos(a) * r) || f; s.setOrder(q, { t: o.am && !q.def.tags.includes('civil') ? 'amove' : 'move', x: g[0], z: g[1], dir: null });
  }
}
/** Mit dem Schiff gehen alle unter, die an Bord sind */
export function mitgerissen(s, u, by) { const L = u.inside || []; u.inside = []; for (const q of L) { delete q.bord; q.tief = 1; q.x = q.px = u.x; q.z = q.pz = u.z; s.ents.set(q.id, q); s.units.push(q); s.kill(q, by); } }
