// Versetzen fertiger Gebäude und Baupläne: Pläne kosten nichts, belegen kein Feld und werden auf Wunsch der Reihe nach gebaut.
import * as Mh from './mathe.js';
import { N, BUILDINGS, MAX_POP } from './data.js';
import { STRASSE, strasseFrei, strassenPlan, neuesNetz, unterbau } from './strasse.js';
import { hatWaren, zahlWaren, baubar } from './wirtschaft.js';
import { feldAnlegen, belege } from './feld.js';
import { ZIEHBAR } from './burg.js';
import { getrennt } from './landung.js';

/** Startwerte: Anteil des Baupreises beim Versetzen, Baufortschritt am neuen Ort, Obergrenzen der Pläne */
export const VERSETZEN = { anteil: 0.25, stand: 0.5 };
export const PLAN = { hoechstens: 400, leute: 3, jeTakt: 8, takt: 10, nah: 14 };
export const WEGPLAN = { weg1: 1, weg2: 2 };

// ---------- Versetzen ----------
/** Warum lässt sich dieses Gebäude nicht versetzen? Leer = es geht. */
export function versetzGrund(s, p, b) {
  const d = b.def; if (b.owner !== p.id) return 'Das ist nicht Euer Gebäude.';
  if (b.cells || d.wall || d.gang || d.post || b.type === 'towncenter') return 'Mauern, Stadtzentrum und Handelsposten lassen sich nicht versetzen.';
  if (d.kueste) return 'Gebäude am Ufer lassen sich nicht versetzen.'; if (!b.done || b.umbau) return 'Hier wird noch gebaut.';
  if (b.brand) return 'Das Gebäude brennt.'; if (b.queue.length) return 'Erst müssen Ausbildung und Forschung enden.'; if (b.inside.length) return 'Erst müssen alle das Gebäude verlassen.'; return '';
}
export function versetzPreis(s, p, b) {
  const f = (o) => Object.fromEntries(Object.entries(o || {}).map(([g, n]) => [g, Math.ceil(n * VERSETZEN.anteil)]).filter(([, n]) => n > 0)); return { cost: f(s.cost(p, b.type)), waren: f(s.waren(b.def.waren)) };
}
/** Ist am neuen Ort Platz, wenn das Gebäude am alten nicht mehr stünde? Ändert nichts. */
export function versetzPlatz(s, b, x, z) {
  const weg = []; for (const A of [s.occ, s.acker]) for (let i = 0; i < A.length; i++) if (A[i] === b.id) { A[i] = 0; weg.push([A, i]); }
  const ok = s.canPlace(b.type, x, z); for (const [A, i] of weg) A[i] = b.id; return ok;
}
export function versetzen(s, p, b, c) {
  if (![c.x, c.z].every(Number.isFinite) || versetzGrund(s, p, b)) return false; const [x, z] = s.snap(b.type, c.x, c.z), rot = (c.rot | 0) & 3, P = versetzPreis(s, p, b);
  if (s.closed(p.id, x, z)) return s.deny(p.id, 'Während des Waffenstillstands ist fremdes Gebiet gesperrt.');
  if ((x === b.x && z === b.z && rot === (b.rot || 0)) || !s.can(p, P.cost) || (!s.ohneWaren(p) && !hatWaren(p, P.waren)) || !versetzPlatz(s, b, x, z)) return false;
  s.pay(p, P.cost); if (!s.ohneWaren(p)) zahlWaren(p, P.waren); const alt = [b.x, b.z];
  const leute = s.units.filter((u) => u.owner === p.id && u.type === 'settler' && u.order?.t === 'gather' && u.order.id === b.id); s.plaetze.delete(b.id);
  if (b.feld) { belege(s, b, 0); b.feld = null; } s.block(b.x, b.z, b.size, 0); unterbau(s, x, z, b.size); s.block(x, z, b.size, b.id);
  b.x = x; b.z = z; if (rot) b.rot = rot; else delete b.rot; let y = -9; for (const a of [-1, 0, 1]) for (const q of [-1, 0, 1]) y = Math.max(y, s.h(x + (a * b.size) / 2, z + (q * b.size) / 2)); b.y = y;
  b.done = false; b.prog = VERSETZEN.stand; b.hp = Math.min(b.hp, b.maxHp * (0.1 + 0.9 * VERSETZEN.stand)); b.umzug = true; p.popCap = Math.min(MAX_POP, s.buildings.reduce((n, o) => n + (o.owner === p.id && o.done ? s.capOf(o) : 0), s.rules.popStart)); b.rally = null; b.nt = b.nv = b.lw = null; delete b.vers; delete b.dl; if (b.def.feld) feldAnlegen(s, b);
  const us = leute.length ? leute : freie(s, p, x, z).slice(0, PLAN.leute); for (const u of us) s.give(u, { t: 'build', id: b.id }); s.emit('versetzt', { id: b.id, p: p.id, x, z, vx: alt[0], vz: alt[1] }); return b.id;
}

// ---------- Baupläne ----------
const groesse = (t) => (WEGPLAN[t] ? 1 : BUILDINGS[t].size);
/** Überschneidet sich der Plan q mit einem Bau der Art t an dieser Stelle? */
export const trifft = (q, t, x, z) => { const w = (groesse(q.t) + groesse(t)) / 2 - 0.01; return Math.abs(q.x - x) < w && Math.abs(q.z - z) < w; };
const feldNr = (x, z) => (z | 0) * N + (x | 0);
const steht = (s, q) => (WEGPLAN[q.t] ? s.weg[feldNr(q.x, q.z)] >= WEGPLAN[q.t] : false);
export const planbar = (t) => !!WEGPLAN[t] || (Object.hasOwn(BUILDINGS, t) && t !== 'towncenter' && t !== 'gate' && (!BUILDINGS[t].wall || Object.hasOwn(ZIEHBAR, t)));
/** Passt der Plan auf die Karte und zwischen die übrigen Pläne? */
export const planFrei = (s, p, t, x, z) => (WEGPLAN[t] ? strasseFrei(s, feldNr(x, z)) && s.weg[feldNr(x, z)] < WEGPLAN[t] : s.canPlace(t, x, z)) && !(p.w.plan || []).some((q) => trifft(q, t, x, z));
/** Trägt ein Gebäude ein oder, mit x1 und z1, eine ganze Mauer oder Straße. Gibt die Zahl der neuen Pläne zurück. */
export function planen(s, p, c) {
  if (!planbar(c.type) || ![c.x, c.z].every(Number.isFinite)) return false; const L = (p.w.plan ||= []), art = WEGPLAN[c.type], linie = art || BUILDINGS[c.type].wall; let Z;
  if (linie) { if (![c.x1, c.z1].every(Number.isFinite)) return false; Z = (art ? strassenPlan(s, p, art, c.x, c.z, c.x1, c.z1).cells.filter((q) => q.neu) : s.wallPlan(p.id, c.x, c.z, c.x1, c.z1, c.type).cells.filter((q) => q.place)).map((q) => [q.x, q.z]); }
  else Z = [s.snap(c.type, c.x, c.z)];
  let n = 0; for (const [x, z] of Z) if (L.length < PLAN.hoechstens && planFrei(s, p, c.type, x, z)) { p.w.plannr = (p.w.plannr || 0) + 1; L.push({ i: p.w.plannr, t: c.type, x, z, ...(c.rot & 3 && !linie && { r: c.rot & 3 }) }); n++; } return n || false;
}
export function planWeg(s, p, c) { const L = p.w.plan; if (!L?.length) return false; if (c.alle) { p.w.plan = []; p.w.planan = false; return true; } const k = L.findIndex((q) => q.i === c.i); if (k < 0) return false; L.splice(k, 1); return true; }
export function planBau(s, p, c) { if (c.an && !p.w.plan?.length) return false; p.w.planan = !!c.an; return true; }
/** Was fehlt? '' = kann entstehen, sonst zeitalter, braucht, grenze, platz oder kosten */
export function planGrund(s, p, q) {
  const w = WEGPLAN[q.t], d = w ? STRASSE[w] : BUILDINGS[q.t]; if (!s.aged(p, d.age)) return 'zeitalter'; if (!w && !baubar(s, p, q.t)) return 'braucht';
  if (!w && d.limit && !s.sb && s.buildings.filter((o) => o.owner === p.id && o.type === q.t).length >= d.limit) return 'grenze';
  if (!(w ? strasseFrei(s, feldNr(q.x, q.z)) : s.canPlace(q.t, q.x, q.z)) || s.closed(p.id, q.x, q.z)) return 'platz';
  return s.can(p, w ? d.cost : s.cost(p, q.t)) && (s.ohneWaren(p) || hatWaren(p, d.waren || {})) ? '' : 'kosten';
}
/** Summe aller offenen Pläne */
export function planKosten(s, p) { const K = {}; for (const q of p.w.plan || []) { const w = WEGPLAN[q.t], d = w ? STRASSE[w] : BUILDINGS[q.t]; for (const o of [w ? d.cost : s.cost(p, q.t), s.waren(d.waren)]) for (const g in o || {}) K[g] = (K[g] || 0) + o[g]; } return K; }
/** Untätige Siedler, der nächste zuerst */
function freie(s, p, x, z) { return s.units.filter((u) => u.owner === p.id && u.type === 'settler' && !u.order && !u.innen && !getrennt(s, u.x, u.z, x, z)).map((u) => [Mh.hypot(u.x - x, u.z - z), u]).sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).map((q) => q[1]); }
/** Zweimal je Sekunde: Überbautes fällt heraus; ist der Bau freigegeben, entsteht der Reihe nach, was bezahlbar ist */
export function planTick(s) {
  if (s.tick % PLAN.takt) return;
  for (const p of s.players) {
    const L = p.w?.plan; if (!L?.length || p.out) continue; const eigen = (q) => { const e = s.ents.get(s.occ[feldNr(q.x, q.z)]); return e?.kind === 'building' && e.owner === p.id && (e.type === q.t || !e.cells); };
    for (let k = L.length - 1; k >= 0; k--) if (steht(s, L[k]) || eigen(L[k])) L.splice(k, 1);
    if (!p.w.planan) continue; let n = 0, netz = false;
    for (const q of [...L]) {
      if (n >= PLAN.jeTakt) break; const g = planGrund(s, p, q); if (g === 'kosten') break; if (g) continue; const art = WEGPLAN[q.t];
      if (art) { const d = STRASSE[art]; s.pay(p, d.cost); if (d.waren && !s.ohneWaren(p)) zahlWaren(p, d.waren); s.weg[feldNr(q.x, q.z)] = art; netz = true; }
      else {
        let us = freie(s, p, q.x, q.z).slice(0, PLAN.leute); const wand = BUILDINGS[q.t].wall; if (!us.length && !(wand && s.units.some((u) => u.owner === p.id && u.order?.t === 'build' && Mh.hypot(u.x - q.x, u.z - q.z) < PLAN.nah))) break;
        if (wand) { s.pay(p, s.cost(p, q.t)); if (BUILDINGS[q.t].waren && !s.ohneWaren(p)) zahlWaren(p, BUILDINGS[q.t].waren); const b = s.addBuilding(q.t, p.id, q.x, q.z); for (const u of us) s.give(u, { t: 'build', id: b.id }); }
        else if (!s.cmd(p.id, { c: 'build', ids: us.map((u) => u.id), type: q.t, x: q.x, z: q.z, rot: q.r || 0 })) continue;
      }
      L.splice(L.indexOf(q), 1); n++;
    }
    if (netz) { neuesNetz(s); s.emit('weg', {}); } if (!L.length) { p.w.planan = false; s.emit('planfertig', { p: p.id }); }
  }
}
