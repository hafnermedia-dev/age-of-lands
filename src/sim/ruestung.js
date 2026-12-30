// Einberufung mit echter Ausrüstung: Was im Lager liegt, bekommt der Rekrut, Fehlendes kauft die Kaserne zu.
// Der Zukauf steckt im gewöhnlichen Preis der Truppe. Wer selbst herstellt, zahlt entsprechend weniger.
import { gilt as an } from './schalter.js';
import * as Mh from './mathe.js';
import { RES, UNITS } from './data.js';
import { aktiv } from './buerger.js';
import { bewege } from './schichten.js';
import { zaehle } from './arbeit.js';

/** Was ein Mann oder ein Geschütz braucht */
export const AUSRUESTUNG = {
  crossbow: { bows: 1, leather: 1 }, pikeman: { pikes: 1, armor: 1 }, musketeer: { muskets: 1, ammo: 1, uniforms: 1 }, skirmisher: { muskets: 1, ammo: 1, uniforms: 1 }, grenadier: { muskets: 1, ammo: 4, uniforms: 1 }, medic: { uniforms: 1 },
  hussar: { horses: 1, saddles: 1, swords: 1, uniforms: 1 }, dragoon: { horses: 1, saddles: 1, muskets: 1, ammo: 1, uniforms: 1 }, falconet: { cannons: 1, ammo: 8, uniforms: 2 }, mortar: { cannons: 1, ammo: 10, uniforms: 2 }, fregatte: { cannons: 1, ammo: 4, uniforms: 1, ropes: 4 },
};
/** Zukaufspreis je Stück. Für keine Truppe darf die Summe über ihrem Preis liegen (tests/ruestung.test.js). */
export const ZUKAUF = { bows: { wood: 24 }, pikes: { wood: 14 }, armor: { wood: 24 }, swords: { coin: 20 }, muskets: { coin: 14 }, ammo: { coin: 3 }, uniforms: { coin: 8 }, horses: { food: 30, coin: 30 }, saddles: { coin: 12 }, leather: { wood: 10 }, ropes: { wood: 12 }, cannons: { wood: 60, coin: 180 } };
/** Mindestens so viele Einwohner und dieser Teil des Wohnraums bleiben in der Stadt; darüber hinaus wirbt die Kaserne Söldner an */
export const KERN = 5, ANTEIL = 0.5, SOELDNER = 1.15, NAEHE = 12;

export const gilt = (s) => !s.sc && an(s, 'ruestung');
export const soldat = (type) => !!AUSRUESTUNG[type];
const da = (p, g) => Math.floor(p.w.lager[g] || 0);

/** Preis und Herkunft der Ausrüstung für den nächsten Rekruten: eigen und fremd je Ware, cost nach Abzug des Vorhandenen */
export function ruestplan(s, p, type) {
  const cost = s.cost(p, type), eigen = {}, fremd = {}, A = gilt(s) && AUSRUESTUNG[type]; if (!A) return { cost, eigen, fremd };
  for (const g in A) { const n = Math.min(A[g], da(p, g)); if (n) eigen[g] = n; if (n < A[g]) fremd[g] = A[g] - n; for (const r in ZUKAUF[g]) if (cost[r]) cost[r] = Math.max(0, cost[r] - ZUKAUF[g][r] * n); }
  for (const r of RES) if (!cost[r]) delete cost[r];
  return { cost, eigen, fremd };
}
/** Leer oder der Grund, warum die Kaserne niemanden aufnimmt */
export const sperre = (p, plan) => (p.w.nurEigen && Object.keys(plan.fremd).length ? 'ausruestung' : '');
export const freieLeute = (s, p) => { const v = p.w.stadt; return aktiv(s) && v && v.n > 0 ? Math.max(0, Math.floor(v.n - Math.max(KERN, v.raum * ANTEIL))) : 0; };

/** Nimmt Ausrüstung und Einwohner aus Lager und Stadt und merkt beides im Auftrag, damit ein Abbruch alles zurückgibt */
export function einberufen(s, p, b, q, type, plan) {
  q.bez ||= {}; for (const r in plan.cost) q.bez[r] = (q.bez[r] || 0) + plan.cost[r];
  if (!gilt(s) || !soldat(type)) return;
  if (!s.gratis(p)) for (const g in plan.eigen) { p.w.lager[g] -= plan.eigen[g]; (q.ruest ||= {})[g] = (q.ruest[g] || 0) + plan.eigen[g]; zaehle(s, p, 'v', g, plan.eigen[g]); }
  if (!aktiv(s) || !p.w.stadt || p.w.stadt.n < 0) return;
  if (freieLeute(s, p) >= 1) { bewege(p.w.stadt, -1); q.mann = (q.mann || 0) + 1; s.emit('rekrut', { p: p.id, b: b.id }); } else if (!q.fremde) { q.fremde = true; q.total *= SOELDNER; }
}
export function abbrechen(s, p, q) {
  s.pay(p, q.bez || Object.fromEntries(Object.entries(s.cost(p, q.unit)).map(([r, n]) => [r, n * q.n])), -1);
  for (const g in q.ruest) { p.w.lager[g] = (p.w.lager[g] || 0) + q.ruest[g]; zaehle(s, p, 'e', g, q.ruest[g]); } if (q.mann && p.w.stadt) bewege(p.w.stadt, q.mann);
}

/** Kaserne, Reiterhof, Gießerei oder Stadtzentrum in der Nähe, wo ein Soldat seine Sachen abgibt */
export const abgabe = (s, u) => s.buildings.find((b) => b.owner === u.owner && b.done && b.def.trains && Mh.hypot(b.x - u.x, b.z - u.z) < NAEHE + b.size / 2);
/** Entlassung: Der Soldat wird wieder Einwohner, seine Ausrüstung kommt ins Lager. Nicht im Gefecht. */
export function entlassen(s, p, us) {
  let n = 0; for (const u of new Set(us)) {
    const b = soldat(u.type) && !u.eng && abgabe(s, u); if (!b) continue; n++;
    if (gilt(s)) { const A = AUSRUESTUNG[u.type]; for (const g in A) { const k = Math.min(A[g], Math.max(0, p.w.kap - (p.w.lager[g] || 0))); if (k >= 1) { p.w.lager[g] = (p.w.lager[g] || 0) + Math.floor(k); zaehle(s, p, 'e', g, Math.floor(k)); } } }
    const v = p.w.stadt; if (aktiv(s) && v && v.n >= 0 && v.n + 1 <= v.raum) bewege(v, 1);
    p.pop -= UNITS[u.type].pop; s.removeEnt(u, s.units); s.emit('entlassen', { p: p.id, type: u.type, b: b.id });
  }
  return n;
}
