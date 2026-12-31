// Seefahrt des Computergegners: sucht Ufer, baut Hafen, Werft, Fischerei und Leuchtturm, legt Routen an, passt sie an und führt Fregatten.
import * as Mh from './mathe.js';
import { N, UNITS } from './data.js';
import { NEU, WAREN } from './bau.js';
import { UEBERSEE, SEEWERT, seePreis, haefen, flotte, ausfahrt, fahrwasser, kaiFinden, zaehltSee, heimisch, verbunden, HEIMAT } from './see.js';
import { vorrat, baubar } from './wirtschaft.js';
import { mangel } from './planer.js';
import { laeuft } from './ereignis.js';
import { eigene } from './lager.js';
import { soldat, abgabe } from './ruestung.js';
import { land, frei, gewicht, getrennt } from './landung.js';

/** Handelsschiffe je Zeitalter, Vorrat für die eigene Stadt, Bestand, bis zu dem eingekauft wird */
const SCHIFFE = [0, 1, 2, 3, 4], EIGEN = { food: 700, wood: 700 }, EIGENE_WARE = 25, EINKAUF = 60;
/** Was eine Kolonie fördert: Betrieb, Ware und bis zu welchem Bestand das Schiff sie heimholt */
const KOLONIE = [['quarry', 'stone', 130], ['coalmine', 'coal', 90], ['ironmine', 'ore', 90], ['claypit', 'clay', 90]];

/** Bauplatz am Ufer, möglichst nah an der Stadt und mit kurzem Steg */
export function uferplatz(ai, type, tc, weit = 44, eng = false) {
  let best = null, bw = 1e9; const s = ai.s, g = NEU[type].size % 2 / 2, T = fahrwasser(s).terrain, h = ai.home(), fern = h && getrennt(s, h.x, h.z, tc.x, tc.z) ? land(s, tc.x, tc.z) : 0; // fern: Kolonie auf einer anderen Insel
  for (let z = 4; z < N - 4; z += eng ? 1 : 2) for (let x = 4; x < N - 4; x += eng ? 1 : 2) {
    const d = Mh.hypot(x - tc.x, z - tc.z); if (d > weit || d + 4 >= bw) continue; let nah = false; for (const [a, b] of [[7, 0], [-7, 0], [0, 7], [0, -7]]) { const X = x + a, Z = z + b; if (X > 1 && Z > 1 && X < N - 2 && Z < N - 2 && s.h(X + 0.5, Z + 0.5) < -0.3) nah = true; } if (!nah && T.length) continue;
    const X = x + g, Z = z + g; if (fern ? land(s, X, Z) !== fern || !s.canPlace(type, X, Z, eng ? 0 : 1) : !ai.platz(type, X, Z, eng ? 0 : 1)) continue; const k = kaiFinden(s, type, X, Z), w = d + k.l * 1.5; if (w < bw) { bw = w; best = [X, Z]; }
  }
  return best || eng || (fern && weit > 34) ? best : uferplatz(ai, type, tc, weit + 10, true); // am dicht bebauten Ufer genauer suchen
}
/** Beste Ausfuhr und Einfuhr für einen Hafen */
function geschaeft(s, p, ziel, m) {
  const U = UEBERSEE[ziel]; let aus = null, ein = null, wa = 0, we = 0;
  for (const g in U.will) { const min = EIGEN[g] ?? EIGENE_WARE, da = vorrat(p, g) - min; if (da < SEEWERT.rest * 2 || (m[g] || 0) > 0.3) continue; const w = seePreis(s, p, ziel, g, false) * Math.min(da, 60); if (w > wa) { wa = w; aus = { g, min }; } }
  for (const g in U.hat) { if (seePreis(s, p, ziel, g, true) * 40 > p.coin * SEEWERT.kasse) continue; const w = (m[g] || 0) * WAREN_WERT(g); if (w > we && (m[g] || 0) > 0.4) { we = w; ein = { g, max: g in EIGEN ? 900 : EINKAUF }; } }
  return { aus, ein, w: (wa * 60) / (UEBERSEE[ziel].fahrt * 2 + 20) + we };
}
const WAREN_WERT = (g) => 10 + (WAREN[g]?.preis ?? 4);

export function seePlan(ai, p, tc, settlers, B, darf) {
  const s = ai.s, handel = zaehltSee(s), insel = nurPerSchiff(ai, tc); if (!handel && !insel) { ai.meer = false; return; } const U = s.units.filter((u) => u.owner === p.id && u.def.see); if (ai.n % 4 === 0 && U.length) flottePlan(ai, p, U);
  if (ai.n % 8 !== 2) return; const n = (t) => B.filter((b) => b.type === t).length, H = haefen(s, p.id);
  if (handel && H.length && ai.n % 40 === 2) routen(s, ai, p, B, U);
  const W = B.find((b) => b.done && b.def.werft && b.kai && !b.queue.length), hd = U.filter((u) => u.def.laden).length, tr = U.filter((u) => u.def.traegt).length, fehlt = insel && tr < (p.age > 1 ? 2 : 1) + (p.wood > 900 && p.age > 1 ? 1 : 0) && !U.some((u) => u.def.traegt && !u.order && !u.inside?.length), fr = U.length - hd - tr, foe = s.units.some((u) => u.type === 'fregatte' && s.foe(p.id, u.owner) && ai.blick.sieht(u.x, u.z));
  // Kein Platz mehr für ein Schiff: Schützen im Lager werden wieder Bürger, sonst säße das Heer auf der Insel fest
  const V = B.find((b) => b.done && b.def.werft && b.kai); if (V && insel && !tr && !ai.threat && p.pop + UNITS.transporter.pop > Math.min(p.popCap, 200) && (!V.queue.length || V.queue[0].t >= V.queue[0].total - 0.1)) { const L = s.units.filter((u) => u.owner === p.id && !u.eng && !u.def.see && soldat(u.type) && !getrennt(s, u.x, u.z, tc.x, tc.z)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp || a.id - b.id); let zuviel = p.pop - Math.min(p.popCap, 200) + UNITS.transporter.pop; const G = L.filter((u) => zuviel > 0 && (zuviel -= UNITS[u.type].pop, true)), da = G.filter((u) => abgabe(s, u)), weit = G.filter((u) => !da.includes(u)), k = B.find((b) => b.done && b.type === 'barracks'); if (da.length) ai.do({ c: 'entlassen', ids: da.map((u) => u.id) }); if (weit.length && k) ai.do({ c: 'move', ids: weit.map((u) => u.id), x: k.x, z: k.z }); }
  if (W && !ai.threat && !laeuft(p, 'blockade')) {
    if (fehlt && s.can(p, UNITS.transporter.cost)) { ai.do({ c: 'train', b: W.id, type: 'transporter' }); return; }
    if (handel && hd < SCHIFFE[p.age] && (p.w.routen || []).length && s.can(p, UNITS.handelsschiff.cost) && p.wood > 260) { ai.do({ c: 'train', b: W.id, type: 'handelsschiff' }); return; }
    if (p.age >= 2 && hd && fr < (foe ? 3 : SEEWERT.eskorte) && p.wood > 500 && p.coin > 450) { ai.do({ c: 'train', b: W.id, type: 'fregatte' }); return; }
  }
  const t = [['fischerei', p.food < 900 && !n('fischerei') && settlers.length > 14], ['hafen', p.age > 0 && !n('hafen') && s.buildings.some((b) => b.owner === p.id && b.done && b.type === (insel ? 'barracks' : 'market'))], ['werft', H.length && !n('werft')], ['leuchtturm', p.age > 1 && hd > 1 && !n('leuchtturm')]].find(([k, will]) => will && !(ai.zu[k] > 0) && s.aged(p, NEU[k].age) && baubar(s, p, k));
  ai.meer = !!t && t[0] !== 'leuchtturm' && t[0] !== 'fischerei' && (ai.stark || insel) && !s.can(p, s.cost(p, t[0])); if (W && fehlt && !s.can(p, UNITS.transporter.cost)) ai.meer = true; if (!t || !darf || !s.can(p, s.cost(p, t[0]))) return; const at = uferplatz(ai, t[0], tc); if (!at) { ai.zu[t[0]] = 200; return; }
  const w = ai.pick(settlers, at[0], at[1], 3); if (w.length) ai.do({ c: 'build', ids: w, type: t[0], x: at[0], z: at[1] });
}

function routen(s, ai, p, B, U) {
  heimholen(s, ai, p, B);
  const m = mangel(s, p, B), L = (p.w.routen || []).filter((r) => !heimisch(r)), frei = Object.keys(UEBERSEE).filter((z) => !L.some((r) => r.ziel === z)).map((z) => [z, geschaeft(s, p, z, m)]).filter(([, g]) => g.aus || g.ein).sort((a, b) => b[1].w - a[1].w)[0];
  if (frei && L.length < Math.min(3, SCHIFFE[p.age])) { ai.do({ c: 'route', k: 'neu', ziel: frei[0], aus: frei[1].aus?.g, min: frei[1].aus?.min, ein: frei[1].ein?.g, max: frei[1].ein?.max }); return; }
  for (const r of L) {
    const g = geschaeft(s, p, r.ziel, m); if (r.aus?.g !== g.aus?.g) ai.do({ c: 'route', id: r.id, k: 'aus', g: g.aus?.g ?? null, n: g.aus?.min }); if (r.ein?.g !== g.ein?.g) ai.do({ c: 'route', id: r.id, k: 'ein', g: g.ein?.g ?? null, n: g.ein?.max });
    if (!g.aus && !g.ein && frei && !flotte(s, p.id, r).some((u) => u.fern || u.order?.st === 'hin')) ai.do({ c: 'route', id: r.id, k: 'ziel', v: frei[0] });
  }
  const A = p.w.routen || []; if (A.length) for (const u of U) if (u.def.laden && !u.rt && !u.order) { ai.do({ c: 'route', k: 'schiff', id: [...A].sort((a, b) => flotte(s, p.id, a).length - flotte(s, p.id, b).length || a.id - b.id)[0].id, d: 1 }); break; }
}

/** Route zwischen dem Heimathafen und dem Hafen einer Kolonie: holt, was dort gefördert wird */
function heimholen(s, ai, p, B) {
  if (!eigene(s)) return; const L = p.w.routen || [], H = haefen(s, p.id), tc = B.find((b) => b.type === 'towncenter' && b.done); if (!tc) return; const heim = H.find((h) => !getrennt(s, h.x, h.z, tc.x, tc.z)); if (!heim) return;
  for (const h of H) {
    if (h === heim || !getrennt(s, h.x, h.z, tc.x, tc.z)) continue; const r = L.find((q) => heimisch(q) && q.nach === h.id), k = KOLONIE.find(([t]) => B.some((b) => b.type === t && b.done && !getrennt(s, b.x, b.z, h.x, h.z)));
    if (!r) { if (k && L.length < SEEWERT.routen && verbunden(s, heim, h)) { ai.do({ c: 'route', k: 'neu', ziel: HEIMAT, hafen: heim.id, to: h.id, ein: k[1], max: k[2] }); return; } continue; }
    if (!flotte(s, p.id, r).length) { ai.do({ c: 'route', k: 'schiff', id: r.id, d: 1 }); return; }
  }
}
/** Baut eine Kolonie mit Handelsposten aus: erst ein Betrieb, der Rohstoffe fördert, dann ein Hafen für die Verbindung nach Hause */
function ausbau(ai, p, leute, l, blds) {
  const s = ai.s; if (!eigene(s) || !zaehltSee(s) || p.age < 1) return false; const B = blds.filter((b) => land(s, b.x, b.z) === l), post = B.find((b) => b.type === 'post' && b.done); if (!post) return false;
  const ids = leute.map((u) => u.id), werk = B.find((b) => KOLONIE.some(([t]) => t === b.type));
  if (!werk) { const m = mangel(s, p, blds), t = KOLONIE.map(([k, g], i) => [k, (m[g] || 0) - i * 0.05]).filter(([k]) => s.aged(p, NEU[k].age)).sort((a, b) => b[1] - a[1])[0][0]; if (!s.can(p, s.cost(p, t))) return false; let at = null; for (let r = 5; r < 22 && !at; r += 1.5) for (let k = 0; k < 16 && !at; k++) { const q = s.snap(t, post.x + Mh.sin(k * 0.3927) * r, post.z + Mh.cos(k * 0.3927) * r); if (land(s, ...q) === l && s.canPlace(t, ...q, 1)) at = q; } return !!at && ai.do({ c: 'build', ids, type: t, x: at[0], z: at[1] }); }
  if (!B.some((b) => b.type === 'hafen') && !(ai.zu.kolonie > 0) && s.can(p, s.cost(p, 'hafen')) && p.wood > 420) { const at = uferplatz(ai, 'hafen', post, 30); if (at && land(s, at[0], at[1]) === l) return ai.do({ c: 'build', ids, type: 'hafen', x: at[0], z: at[1] }); ai.zu.kolonie = 200; }
  if (werk.done && werk.workers < Math.min(werk.def.jobs, 3)) return ai.do({ c: 'gather', ids: ids.slice(0, 3 - werk.workers), t: werk.id }); return false;
}

/** Fregatten: angegriffene Handelsschiffe schützen, fremde Schiffe aufbringen, sonst vor dem Hafen kreuzen, angeschlagen in die Werft */
function flottePlan(ai, p, U) {
  const s = ai.s, F = U.filter((u) => u.type === 'fregatte'); if (!F.length) return; const H = haefen(s, p.id)[0], W = s.buildings.find((b) => b.owner === p.id && b.done && b.def.werft && b.kai);
  const wund = F.filter((u) => u.hp < u.maxHp * 0.35), fit = F.filter((u) => u.hp >= u.maxHp * 0.35 && (u.hp > u.maxHp * 0.9 || !W || Mh.hypot(u.x - W.kai.x, u.z - W.kai.z) > 7));
  if (W) for (const u of wund) if (Mh.hypot(u.x - W.kai.x, u.z - W.kai.z) > 5) ai.do({ c: 'move', ids: [u.id], x: W.kai.x, z: W.kai.z });
  if (!fit.length) return;
  // Geleit: Truppentransporte mit Soldaten an Bord haben Vorrang vor der Jagd
  const T = U.find((u) => u.def.traegt && u.order?.t === 'landen' && u.inside?.some((q) => q.type !== 'settler')); if (T) { const r = fit.filter((u) => u.order?.t !== 'attack' && Mh.hypot((u.order?.x ?? u.x) - T.order.x, (u.order?.z ?? u.z) - T.order.z) > 6).map((u) => u.id); if (r.length) ai.do({ c: 'amove', ids: r, x: T.order.x, z: T.order.z }); return; }
  const Z = s.units.filter((u) => u.def.see && !u.fern && s.foe(p.id, u.owner) && ai.blick.sieht(u.x, u.z) && !s.closed?.(p.id, u.x, u.z)).map((u) => [u, Mh.hypot(u.x - fit[0].x, u.z - fit[0].z) - (u.type === 'fregatte' && H && Mh.hypot(u.x - H.x, u.z - H.z) < 40 ? 40 : 0)]).sort((a, b) => a[1] - b[1] || a[0].id - b[0].id)[0];
  if (Z && (Z[0].def.laden || fit.length > 1 || Z[1] < 25)) { const ids = fit.filter((u) => u.order?.t !== 'attack').map((u) => u.id); if (ids.length && s.tick >= (s.rules.treaty || 0) * 1200) ai.do({ c: 'smart', ids, t: Z[0].id, x: Z[0].x, z: Z[0].z }); return; }
  const a = H && ausfahrt(s, H); const ruht = fit.filter((u) => !u.order).map((u) => u.id); if (a && ruht.length && H.kai) ai.do({ c: 'patrol', ids: ruht, x: (a[0] + H.kai.x) / 2, z: (a[1] + H.kai.z) / 2 });
}

// ---------- Truppen über See ----------
/** Länder mit bekannten feindlichen Gebäuden; kennt er noch keine, die Länder, auf denen er welche vermutet */
function feindland(ai) { const s = ai.s, L = new Map(); for (const b of ai.blick.ziele()) { const l = land(s, b.x, b.z); if (l) (L.get(l) || L.set(l, []).get(l)).push(b); } return L; }
/** Liegt kein Feind auf dem eigenen Land, führt jeder Angriff übers Meer */
export function nurPerSchiff(ai, tc) { const s = ai.s; fahrwasser(s); if (s.laender < 2) return false; const h = land(s, tc.x, tc.z), F = feindland(ai); return !!h && F.size > 0 && !F.has(h); }

/** Ein Schritt des Seezugs: einschiffen, übersetzen, an der feindlichen Küste landen und dort kämpfen. Ohne eigenen Zustand, alles steht an Einheiten und Schiffen. */
export function seezug(ai, p, tc, army) {
  const s = ai.s, heim = land(s, tc.x, tc.z), F = feindland(ai), T = s.units.filter((u) => u.owner === p.id && u.def.traegt), nah = (L, o) => [...L].sort((a, b) => Mh.hypot(a.x - o.x, a.z - o.z) - Mh.hypot(b.x - o.x, b.z - o.z) || a.id - b.id)[0];
  // Beladene Schiffe, auf die niemand mehr wartet, bringen ihre Truppen an die Küste
  for (const u of T) { const L = u.inside || []; if (!L.length || u.order || L.some((q) => q.type === 'settler')) continue; const z = nah([...F.values()].flat(), u); if (z) ai.do({ c: 'landen', ids: [u.id], x: z.x, z: z.z, am: 1 }); }
  const weg = army.filter((u) => { const l = land(s, u.x, u.z); return l && l !== heim; }); for (const u of weg) ai.attack.add(u.id);
  const G = [...ai.attack].map((i) => s.get(i)).filter(Boolean), warten = [];
  for (const [l, B] of F) { const ids = G.filter((u) => !u.order && !u.eng && land(s, u.x, u.z) === l); if (ids.length) { const t = nah(ai.waves > 2 && B.some((b) => b.type === 'towncenter') ? B.filter((b) => b.type === 'towncenter') : B, ids[0]); ai.do({ c: 'amove', ids: ids.map((u) => u.id), x: t.x, z: t.z }); } }
  for (const u of G) if (!u.eng && u.order?.t !== 'bord' && !F.has(land(s, u.x, u.z))) warten.push(u);
  if (warten.length) for (const u of T.sort((a, b) => a.id - b.id)) {
    if (!warten.length) break; if ((u.order && u.order.t !== 'laden') || (u.inside || []).some((q) => q.type === 'settler') || u.hp < u.maxHp * 0.3) continue; let da = frei(s, u); const L = []; const l0 = land(s, warten[0].x, warten[0].z);
    for (const v of [...warten]) { const g = gewicht(v); if (g > da || land(s, v.x, v.z) !== l0) continue; da -= g; L.push(v.id); warten.splice(warten.indexOf(v), 1); } if (L.length) ai.do({ c: 'bord', ids: L, t: u.id });
  }
}
/** Gründet auf unbesetztem Land einen Handelsposten: vier Siedler setzen über, bauen ihn und sammeln dort weiter */
export function kolonie(ai, p, tc, settlers, blds) {
  const s = ai.s; fahrwasser(s); if (s.laender < 2) return; const heim = land(s, tc.x, tc.z), F = feindland(ai), T = s.units.filter((u) => u.owner === p.id && u.def.traegt);
  const platz = (l) => s.sites.filter((o) => { const k = land(s, o.x, o.z); return k && k !== heim && !F.has(k) && (!l || k === l) && s.canPlace('post', o.x, o.z) && !s.closed(p.id, o.x, o.z); }).sort((a, b) => Mh.hypot(a.x - tc.x, a.z - tc.z) - Mh.hypot(b.x - tc.x, b.z - tc.z) || a.x - b.x)[0];
  for (const u of T) if (u.inside?.length && !u.order && u.inside.every((q) => q.type === 'settler')) { const o = platz(); ai.do(o ? { c: 'landen', ids: [u.id], x: o.x, z: o.z } : { c: 'landen', ids: [u.id], x: tc.x, z: tc.z }); }
  const fort = settlers.filter((u) => { const l = land(s, u.x, u.z); return l && l !== heim; });
  if (fort.length && ai.n % 8 === 5) for (const l of new Set(fort.map((u) => land(s, u.x, u.z)))) if (!blds.some((b) => !b.done && land(s, b.x, b.z) === l) && ausbau(ai, p, fort.filter((u) => land(s, u.x, u.z) === l), l, blds)) return;
  for (const u of fort) if (!u.order) { const l = land(s, u.x, u.z), o = platz(l), bau = blds.find((b) => !b.done && land(s, b.x, b.z) === l); if (bau) { ai.do({ c: 'smart', ids: [u.id], t: bau.id, x: bau.x, z: bau.z }); continue; } if (o && s.can(p, s.cost(p, 'post')) && ai.do({ c: 'build', ids: fort.filter((q) => !q.order && land(s, q.x, q.z) === l).map((q) => q.id), type: 'post', x: o.x, z: o.z })) break; const n = s.nearestRes(u.x, u.z, 'coin', 40, null, 0, p.id) || s.nearestRes(u.x, u.z, 'food', 40, null, 0, p.id) || s.nearestRes(u.x, u.z, 'wood', 40, null, 0, p.id); if (n) ai.do({ c: 'gather', ids: [u.id], t: n.id }); }
  if (fort.length || settlers.length < 18 || ai.threat || ai.attack.size || !platz() || settlers.some((u) => u.order?.t === 'bord') || T.some((u) => u.inside?.length)) return;
  const u = T.find((q) => !q.order && !q.inside?.length); if (u && s.can(p, s.cost(p, 'post'))) ai.do({ c: 'bord', ids: ai.pick(settlers, u.x, u.z, 4), t: u.id });
}
