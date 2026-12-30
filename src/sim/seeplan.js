// Seefahrt des Computergegners: sucht Ufer, baut Hafen, Werft, Fischerei und Leuchtturm, legt Routen an, passt sie an und führt Fregatten.
import * as Mh from './mathe.js';
import { N, UNITS } from './data.js';
import { NEU, WAREN } from './bau.js';
import { UEBERSEE, SEEWERT, seePreis, haefen, flotte, ausfahrt, fahrwasser, kaiFinden, zaehltSee } from './see.js';
import { vorrat, baubar } from './wirtschaft.js';
import { mangel } from './planer.js';
import { laeuft } from './ereignis.js';

/** Handelsschiffe je Zeitalter, Vorrat für die eigene Stadt, Bestand, bis zu dem eingekauft wird */
const SCHIFFE = [0, 1, 2, 3, 4], EIGEN = { food: 700, wood: 700 }, EIGENE_WARE = 25, EINKAUF = 60;

/** Bauplatz am Ufer, möglichst nah an der Stadt und mit kurzem Steg */
export function uferplatz(ai, type, tc, weit = 44) {
  let best = null, bw = 1e9; const s = ai.s, g = NEU[type].size % 2 / 2, T = fahrwasser(s).terrain;
  for (let z = 4; z < N - 4; z += 2) for (let x = 4; x < N - 4; x += 2) {
    const d = Mh.hypot(x - tc.x, z - tc.z); if (d > weit || d + 4 >= bw) continue; let nah = false; for (const [a, b] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) { const X = x + a, Z = z + b; if (X > 1 && Z > 1 && X < N - 2 && Z < N - 2 && s.h(X + 0.5, Z + 0.5) < -0.3) nah = true; } if (!nah && T.length) continue;
    const X = x + g, Z = z + g; if (!ai.platz(type, X, Z)) continue; const k = kaiFinden(s, type, X, Z), w = d + k.l * 1.5; if (w < bw) { bw = w; best = [X, Z]; }
  }
  return best;
}
/** Beste Ausfuhr und Einfuhr für einen Hafen */
function geschaeft(s, p, ziel, m) {
  const U = UEBERSEE[ziel]; let aus = null, ein = null, wa = 0, we = 0;
  for (const g in U.will) { const min = EIGEN[g] ?? EIGENE_WARE, da = vorrat(p, g) - min; if (da < SEEWERT.rest * 2 || (m[g] || 0) > 0.3) continue; const w = seePreis(s, p, ziel, g, false) * Math.min(da, 60); if (w > wa) { wa = w; aus = { g, min }; } }
  for (const g in U.hat) { if (seePreis(s, p, ziel, g, true) * 40 > p.coin * SEEWERT.kasse) continue; const w = (m[g] || 0) * WAREN_WERT(g); if (w > we && (m[g] || 0) > 0.4) { we = w; ein = { g, max: g in EIGEN ? 900 : EINKAUF }; } }
  return { aus, ein, w: (wa * 60) / (UEBERSEE[ziel].fahrt * 2 + 20) + we };
}
const WAREN_WERT = (g) => 10 + (WAREN[g]?.preis ?? 4);

export function seePlan(ai, p, tc, settlers, B, frei) {
  const s = ai.s; if (!zaehltSee(s)) { ai.meer = false; return; } const U = s.units.filter((u) => u.owner === p.id && u.def.see); if (ai.n % 4 === 0 && U.length) flottePlan(ai, p, U);
  if (ai.n % 8 !== 2) return; const n = (t) => B.filter((b) => b.type === t).length, H = haefen(s, p.id);
  if (H.length && ai.n % 40 === 2) routen(s, ai, p, B, U);
  const W = B.find((b) => b.done && b.def.werft && b.kai && !b.queue.length), hd = U.filter((u) => u.def.laden).length, fr = U.length - hd, foe = s.units.some((u) => u.type === 'fregatte' && s.foe(p.id, u.owner));
  if (W && !ai.threat && !laeuft(p, 'blockade')) {
    if (hd < SCHIFFE[p.age] && (p.w.routen || []).length && s.can(p, UNITS.handelsschiff.cost) && p.wood > 260) { ai.do({ c: 'train', b: W.id, type: 'handelsschiff' }); return; }
    if (p.age >= 2 && hd && fr < (foe ? 3 : SEEWERT.eskorte) && p.wood > 500 && p.coin > 450) { ai.do({ c: 'train', b: W.id, type: 'fregatte' }); return; }
  }
  const t = [['fischerei', p.food < 900 && !n('fischerei') && settlers.length > 14], ['hafen', p.age > 0 && !n('hafen') && s.buildings.some((b) => b.owner === p.id && b.done && b.type === 'market')], ['werft', H.length && !n('werft')], ['leuchtturm', p.age > 1 && hd > 1 && !n('leuchtturm')]].find(([k, will]) => will && !(ai.zu[k] > 0) && s.aged(p, NEU[k].age) && baubar(s, p, k));
  ai.meer = !!t && t[0] !== 'leuchtturm' && t[0] !== 'fischerei' && ai.stark && !s.can(p, s.cost(p, t[0])); if (!t || !frei || !s.can(p, s.cost(p, t[0]))) return; const at = uferplatz(ai, t[0], tc); if (!at) { ai.zu[t[0]] = 200; return; }
  const w = ai.pick(settlers, at[0], at[1], 3); if (w.length) ai.do({ c: 'build', ids: w, type: t[0], x: at[0], z: at[1] });
}

function routen(s, ai, p, B, U) {
  const m = mangel(s, p, B), L = p.w.routen || [], frei = Object.keys(UEBERSEE).filter((z) => !L.some((r) => r.ziel === z)).map((z) => [z, geschaeft(s, p, z, m)]).filter(([, g]) => g.aus || g.ein).sort((a, b) => b[1].w - a[1].w)[0];
  if (frei && L.length < Math.min(3, SCHIFFE[p.age])) { ai.do({ c: 'route', k: 'neu', ziel: frei[0], aus: frei[1].aus?.g, min: frei[1].aus?.min, ein: frei[1].ein?.g, max: frei[1].ein?.max }); return; }
  for (const r of L) {
    const g = geschaeft(s, p, r.ziel, m); if (r.aus?.g !== g.aus?.g) ai.do({ c: 'route', id: r.id, k: 'aus', g: g.aus?.g ?? null, n: g.aus?.min }); if (r.ein?.g !== g.ein?.g) ai.do({ c: 'route', id: r.id, k: 'ein', g: g.ein?.g ?? null, n: g.ein?.max });
    if (!g.aus && !g.ein && frei && !flotte(s, p.id, r).some((u) => u.fern || u.order?.st === 'hin')) ai.do({ c: 'route', id: r.id, k: 'ziel', v: frei[0] });
  }
  if (L.length) for (const u of U) if (u.def.laden && !u.rt && !u.order) { ai.do({ c: 'route', k: 'schiff', id: [...L].sort((a, b) => flotte(s, p.id, a).length - flotte(s, p.id, b).length || a.id - b.id)[0].id, d: 1 }); break; }
}

/** Fregatten: angegriffene Handelsschiffe schützen, fremde Schiffe aufbringen, sonst vor dem Hafen kreuzen, angeschlagen in die Werft */
function flottePlan(ai, p, U) {
  const s = ai.s, F = U.filter((u) => u.type === 'fregatte'); if (!F.length) return; const H = haefen(s, p.id)[0], W = s.buildings.find((b) => b.owner === p.id && b.done && b.def.werft && b.kai);
  const wund = F.filter((u) => u.hp < u.maxHp * 0.35), fit = F.filter((u) => u.hp >= u.maxHp * 0.35 && (u.hp > u.maxHp * 0.9 || !W || Mh.hypot(u.x - W.kai.x, u.z - W.kai.z) > 7));
  if (W) for (const u of wund) if (Mh.hypot(u.x - W.kai.x, u.z - W.kai.z) > 5) ai.do({ c: 'move', ids: [u.id], x: W.kai.x, z: W.kai.z });
  if (!fit.length) return; const Z = s.units.filter((u) => u.def.see && !u.fern && s.foe(p.id, u.owner) && !s.closed?.(p.id, u.x, u.z)).map((u) => [u, Mh.hypot(u.x - fit[0].x, u.z - fit[0].z) - (u.type === 'fregatte' && H && Mh.hypot(u.x - H.x, u.z - H.z) < 40 ? 40 : 0)]).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id)[0];
  if (Z && (Z[0].def.laden || fit.length > 1 || Z[1] < 25)) { const ids = fit.filter((u) => u.order?.t !== 'attack').map((u) => u.id); if (ids.length && s.tick >= (s.rules.treaty || 0) * 1200) ai.do({ c: 'smart', ids, t: Z[0].id, x: Z[0].x, z: Z[0].z }); return; }
  const a = H && ausfahrt(s, H); const ruht = fit.filter((u) => !u.order).map((u) => u.id); if (a && ruht.length && H.kai) ai.do({ c: 'patrol', ids: ruht, x: (a[0] + H.kai.x) / 2, z: (a[1] + H.kai.z) / 2 });
}
