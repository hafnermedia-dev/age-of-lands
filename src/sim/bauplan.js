// Der Computergegner plant voraus: Wohnviertel mit Straße und zerstörte Gebäude trägt er als Baupläne ein und gibt den Bau frei, wenn Geld und Leute da sind.
// Betriebe mit weitem Weg zum Lager versetzt er näher heran. Alles über dieselben Befehle wie der Mensch: plan, planweg, planbau und versetzen.
import * as Mh from './mathe.js';
import { N, BUILDINGS, MAX_POP } from './data.js';
import { WEGPLAN, planGrund, planbar, planFrei, versetzGrund, versetzPreis } from './planung.js';
import { hatWaren } from './wirtschaft.js';
import { eigene } from './lager.js';

/** Startwerte. ruine: so viele zerstörte Gebäude merkt er sich · sicher: so weit müssen Feinde weg sein · haeuser: ab so vielen Häusern plant er Viertel · geduld: Takte, nach denen ein Plan ohne Fortschritt verfällt · mauer: hier verläuft später die Stadtmauer
    weit: ab diesem Lagerweg zieht ein Betrieb um · naeher: so viel muss es bringen · pause: Takte zwischen zwei Umzügen · rest: Holz, das danach bleiben muss */
export const VORAUS = { ruine: 8, sicher: 16, haeuser: 3, geduld: 3600, mauer: 14, weit: 16, naeher: 7, umkreis: 13, pause: 2400, rest: 120 };

/** Ein Gebäude des Gegners ist gefallen: für den Wiederaufbau merken */
export function verloren(ai, b) {
  if (!b.done || b.cells || b.type === 'post' || b.def.kat === 'zier' || !planbar(b.type)) return;
  ai.ruinen = ai.ruinen.filter((r) => r.x !== b.x || r.z !== b.z); ai.ruinen.push({ t: b.type, x: b.x, z: b.z, r: b.rot || 0 }); if (ai.ruinen.length > VORAUS.ruine) ai.ruinen.shift();
}
const feindNah = (s, id, x, z, w) => s.units.some((u) => s.foe(id, u.owner) && !u.def.see && s.ais[id].blick.sieht(u.x, u.z) && Mh.hypot(u.x - x, u.z - z) < w);
/** Arten, die schon als Plan auf der Karte stehen: sie werden nicht noch einmal gewünscht */
export const geplant = (p) => new Set((p.w.plan || []).map((q) => q.t));
const engAnHaus = (p) => p.popCap < MAX_POP && p.pop + 5 + p.age * 4 > p.popCap;

/** Zwei Reihen Häuser mit einem Feldweg dazwischen, die Türen zum Weg. Gibt true zurück, wenn mindestens drei Häuser eingetragen sind. */
export function viertel(ai, p, tc) {
  const ring = (a, b) => ai.L.walls && Math.abs(Math.max(Math.abs(a - tc.x), Math.abs(b - tc.z)) - VORAUS.mauer) < 3, s = ai.s, w = BUILDINGS.house.size, hinten = Mh.atan2(tc.x - N / 2, tc.z - N / 2);
  for (let r = 9; r < 25; r += 1.5) for (let k = 0; k < 16; k++) {
    const a = hinten + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.39, [x, z] = s.snap('house', tc.x + Mh.sin(a) * r, tc.z + Mh.cos(a) * r), H = [[x, z, 0], [x + w, z, 0], [x, z + w + 1, 2], [x + w, z + w + 1, 2]].filter(([a, b]) => !ring(a, b) && ai.platz('house', a, b) && planFrei(s, p, 'house', a, b)); if (H.length < 3) continue;
    const zug = ([a, b, rot]) => ai.do({ c: 'plan', type: 'house', x: a, z: b, rot }); let n = zug(H[0]) ? 1 : 0; const y = z + w / 2 + 0.5; ai.do({ c: 'plan', type: 'weg1', x: x - w / 2, z: y, x1: x + w * 1.5, z1: y }); for (const h of H.slice(1)) if (zug(h)) n++; return n >= 3;
  }
  return false;
}

/** Einmal je Überlegung. frei: Es darf ein weiterer Bau beginnen. saving: Er spart für den Aufstieg. */
export function vorausplanen(ai, p, tc, settlers, B, frei, saving) {
  const s = ai.s, an = (v) => { if (!!p.w.planan !== v) ai.do({ c: 'planbau', an: v }); };
  if (!ai.threat) for (const r of [...ai.ruinen]) { if (feindNah(s, ai.id, r.x, r.z, VORAUS.sicher)) continue; ai.ruinen.splice(ai.ruinen.indexOf(r), 1); if (!s.closed(ai.id, r.x, r.z)) ai.do({ c: 'plan', type: r.t, x: r.x, z: r.z, rot: r.r }); }
  let kopf = null, grund = ''; for (const q of [...(p.w.plan || [])]) { const g = planGrund(s, p, q); if (g === 'platz' || g === 'grenze') { ai.do({ c: 'planweg', i: q.i }); continue; } if (!kopf && (!g || g === 'kosten')) { kopf = q; grund = g; } }
  if (kopf && ai.kopf?.[0] !== kopf.i) ai.kopf = [kopf.i, s.tick]; else if (kopf && s.tick - ai.kopf[1] > VORAUS.geduld) { ai.do({ c: 'planweg', i: kopf.i }); return an(false); }
  if (!kopf || grund || ai.threat || (!WEGPLAN[kopf.t] && !frei)) return an(false);
  const haus = kopf.t === 'house'; if (haus && !engAnHaus(p) && p.wood < 700) { ai.kopf[1] = s.tick; return an(false); } // gerade genug Wohnraum: der Plan wartet, ohne zu verfallen
  if (!haus && !WEGPLAN[kopf.t] && (saving || p.wood < (s.cost(p, kopf.t).wood || 0) + VORAUS.rest)) return an(false);
  if (!WEGPLAN[kopf.t]) { // zwei Leute aus der Umgebung freistellen, der Bauplan ruft sie zu sich; wer in einem Betrieb arbeitet, bleibt dort
    const ids = ai.pick(settlers.filter((u) => !u.innen && !u.wund && !s.get(u.order?.id)?.def?.jobs), kopf.x, kopf.z, haus ? 1 : 2); if (!ids.length) return an(false); ai.do({ c: 'stop', ids });
  }
  an(true);
}

/** Betrieb mit dem weitesten Weg zum Lager und ein besserer Platz: [Gebäude, x, z] oder null */
export function umzugsWunsch(ai, p, B) {
  const s = ai.s; if (!eigene(s)) return null;
  const L = B.filter((b) => b.done && b.def.jobs && !b.def.feld && !b.umbau && b.lw?.[1] >= VORAUS.weit && !versetzGrund(s, p, b)).sort((a, c) => c.lw[1] - a.lw[1] || a.id - c.id);
  for (const b of L) {
    const P = versetzPreis(s, p, b), l = s.ents.get(b.lw[0]); if (!l || !s.can(p, P.cost) || p.wood - (P.cost.wood || 0) < VORAUS.rest || !hatWaren(p, P.waren)) continue;
    const at = ai.nahe(b.type, l.x, l.z, VORAUS.umkreis); if (at && Mh.hypot(at[0] - l.x, at[1] - l.z) + VORAUS.naeher <= b.lw[1] && Mh.hypot(at[0] - l.x, at[1] - l.z) + 5 < Mh.hypot(b.x - l.x, b.z - l.z)) return [b, ...at];
  }
  return null;
}
export function umziehen(ai, p, B) {
  const s = ai.s; if (ai.threat || s.tick - ai.umzugT < VORAUS.pause || B.some((b) => b.umzug && !b.done)) return false; const w = umzugsWunsch(ai, p, B); if (!w) return false;
  ai.umzugT = s.tick; return !!ai.do({ c: 'versetzen', b: w[0].id, x: w[1], z: w[2], rot: w[0].rot || 0 });
}
