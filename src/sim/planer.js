// Stadtplaner des Gegners: liest dasselbe Register wie der Mensch, erkennt Engpässe und baut, besetzt und erweitert Betriebe.
import * as Mh from './mathe.js';
import { N, RES, UNITS } from './data.js';
import { NEU, WAREN, WARE, STUFEN } from './bau.js';
import { aktiv } from './buerger.js';
import { kaeufer } from './schichten.js';
import { werkPlan } from './arbeit.js';
import { AUSRUESTUNG, gilt } from './ruestung.js';
import { DIENST, ANBIETER, zaehltWeg, bewohner } from './dienst.js';
import { SCHOEN, hausWert, zaehltReiz } from './reiz.js';
import { wohnraum, rang as schichtVon, SCHICHTEN } from './schichten.js';
import { geplant } from './bauplan.js';
import { naechste, ausbauGrund, hatWaren, vorrat, baubar } from './wirtschaft.js';

const ERZEUGER = {}; for (const k in NEU) for (const g in NEU[k].aus) (ERZEUGER[g] ||= []).push(k);

/** Stellen in Waffenwerkstätten, die der Gegner je Zeitalter über die Alltagsbetriebe hinaus besetzt */
const HEER = [0, 4, 8, 11, 11];

/** Jeder Gegner pflegt ein Gewerbe, das er aufbaut, sobald seine Grundversorgung läuft. So nutzen verschiedene Gegner verschiedene Warenketten. */
export const GEWERBE = [['cattle', 'butcher', 'tannery', 'saddler'], ['hopfarm', 'brewery'], ['sawmill', 'cooper', 'vineyard', 'winery'], ['hempfarm', 'ropery'], ['cattle', 'butcher', 'smokehouse'], ['papermill', 'cattle', 'butcher', 'tannery', 'printer']];
export const gewerbe = (s, p) => GEWERBE[((s.opts?.seed || 0) + p.id * 2) % GEWERBE.length];
/** Nächster fehlender Betrieb des eigenen Gewerbes oder null; erst wenn drei andere Betriebe laufen */
export function gewerbeWunsch(s, p, B, jobs) {
  const G = gewerbe(s, p), L = B.filter((b) => b.done && b.def.aus && !G.includes(b.type) && b.not === '').length; if (L < 3 || B.some((b) => b.def.aus && !b.done)) return null;
  for (const k of G) { if (B.some((b) => b.type === k)) continue; const d = NEU[k]; return s.aged(p, d.age) && baubar(s, p, k) && d.jobs <= jobs ? k : null; }
  return null;
}

/** Wie dringend fehlt eine Ware? 0 = genug da, höher = dringender. */
export function mangel(s, p, B) {
  const m = {}, soll = (g, n, k) => { if (RES.includes(g)) return; const q = Math.max(0, 1 - vorrat(p, g) / n) * k; if (q > (m[g] || 0)) m[g] = q; };
  // Waren des Alltags: erst was die eigenen Schichten kaufen, mit weniger Nachdruck auch das übrige für den nächsten Aufstieg
  const stadt = aktiv(s) && p.w.stadt?.leute ? p.w.stadt : null;
  for (const g of WARE) if (WAREN[g].bedarf && p.age >= WAREN[g].ab) { const k = stadt ? kaeufer(stadt, g) : p.pop; soll(g, 20 + k * 0.3, k > 0 ? 1 : 0.5); }
  for (const b of B) { for (const g in b.def.ein) soll(g, b.def.ein[g] * 6, b.not === 'rohstoff' && b.fehlt === g ? 1.6 : 0.9); const n = naechste(b); if (n && s.aged(p, b.st + 1)) for (const g in n.waren) soll(g, n.waren[g], 0.6); }
  const burg = B.some((b) => b.type === 'burgmauer' || b.type === 'burgtor'); for (const k in NEU) if (NEU[k].age <= p.age && NEU[k].ki && NEU[k].kat !== 'burg' && !B.some((b) => b.type === k)) for (const g in NEU[k].waren) soll(g, NEU[k].waren[g], 0.8);
  if (burg) soll('stone', 40, 1.1); // die Burg braucht laufend Stein
  if (gilt(s)) for (const t of new Set(B.filter((b) => b.done && b.type !== 'towncenter').flatMap((b) => b.def.trains || []))) if (UNITS[t].age <= p.age) for (const g in AUSRUESTUNG[t]) soll(g, AUSRUESTUNG[t][g] * 12, 1); // Vorrat für ein Dutzend Rekruten je Art
  // Der Mangel wandert die Kette hinauf: fehlt Brot, fehlt auch Mehl und Getreide
  for (let i = 0; i < 6; i++) for (const g in m) for (const k of ERZEUGER[g] || []) if (NEU[k].age <= p.age) for (const e in NEU[k].ein) if (!RES.includes(e)) m[e] = Math.max(m[e] || 0, m[g] * 0.95 * Math.max(0, 1 - vorrat(p, e) / 40));
  return m;
}

/** Nächstes Gebäude für die Stadt oder null. jobs: Arbeitsplätze, die die Bevölkerung noch hergibt */
export function wunsch(s, p, B, m, jobs, zu = {}, heer = 0) {
  const n = (t) => B.filter((b) => b.type === t).length; let best = null, bw = 0.25;
  // Fehlt für einen dringenden Betrieb die Vorstufe (Weberei vor der Uniformschneiderei), zählt sein Bedarf für die Vorstufe mit
  const vor = {}; for (const k in NEU) { let d = NEU[k]; if (!d.ki || !d.aus || !d.braucht || !s.aged(p, d.age) || n(k)) continue; let w = 0; for (const g in d.aus) w = Math.max(w, m[g] || 0); for (let i = 0; i < 4 && d?.braucht && !n(d.braucht); i++) { w *= 0.9; vor[d.braucht] = Math.max(vor[d.braucht] || 0, w); d = NEU[d.braucht]; } }
  const leer = {}; for (const b of B) if (b.not === 'rohstoff') leer[b.fehlt] = (leer[b.fehlt] || 0) + (b.def.jobs || 0); // wer auf eine Ware wartet, gibt seine Plätze für ihren Erzeuger her
  for (const k in NEU) {
    const d = NEU[k]; if (!d.ki || !s.aged(p, d.age) || !baubar(s, p, k) || (d.jobs || 0) > jobs + Object.keys(d.aus || {}).reduce((q, g) => q + (leer[g] || 0), 0) + (d.kat === 'militaer' ? heer : 0) || zu[k]) continue;
    if (d.kueste) continue; /* plant seeplan.js */ const da = n(k); if (d.limit && da >= d.limit) continue; let w = 0;
    if (d.aus) { for (const g in d.aus) w = Math.max(w, (m[g] || 0) / (1 + (da * 1.5) / (1 + (leer[g] || 0) / 2))); // je mehr Abnehmer deswegen stehen, desto eher ein zweiter Erzeuger
      if (da && B.some((b) => b.type === k && b.not !== '' && b.not !== 'umbau')) w = 0; } // erst den vorhandenen Betrieb zum Laufen bringen
    else if (d.gibt?.strom) w = p.w.strom[0] > p.w.strom[1] || (!da && B.some((b) => b.def.strom)) || (!da && B.some((b) => b.type === 'steelworks')) ? 1.4 : 0;
    else if (d.gibt?.wasser) w = p.w.wasser[0] > p.w.wasser[1] ? 1.3 : 0;
    else if (d.kat === 'burg') continue; // baut ai.js: hofbau, erst die Mauer, dann die Häuser dahinter
    else if (d.stapel) w = da ? 0 : 0.7;
    else if (d.karren) w = s.fuhren.reduce((q, f) => q + (f.p === p.id ? 1 : 0), 0) >= p.w.karren ? 1.2 : da ? 0 : 0.3;
    else w = da ? 0 : 0.35;
    if (!da && vor[k]) w = Math.max(w, vor[k]); w *= 0.6 + d.ki * 0.05; if (w > bw) { bw = w; best = k; }
  }
  return best;
}

/** Dienst, der den meisten Einwohnern fehlt: [Gebäude, x, z] in der Mitte der unversorgten Häuser, oder null */
export function dienstWunsch(s, p, B, zu = {}) {
  const v = p.w.stadt; if (!v?.leute || v.n < 22 || !zaehltWeg(s)) return null; const H = B.filter((b) => b.done && b.vers && wohnraum(b)); let best = null, bw = 0.12;
  for (const k in ANBIETER) {
    if (k === 'wasser' && p.w.wasser[0] > p.w.wasser[1]) continue; let n = 0, alle = 0, x = 0, z = 0;
    for (const h of H) { const S = SCHICHTEN[schichtVon(h)], will = k === 'wasser' || (k === 'sicherheit' && v.krimi > 0.05) ? 1 : S.grund.includes(k) ? 1 : S.luxus.includes(k) ? 0.5 : 0, m = bewohner(v, h) + 0.1, f = m * will * (1 - (h.vers[k] || 0)); alle += m; n += f; x += h.x * f; z += h.z * f; }
    const w = n / Math.max(1, alle) + (k === 'medizin' && !B.some((b) => ANBIETER.medizin.includes(b.type)) ? Math.min(0.24, 0.06 * (p.w.wunde || 0)) : 0); if (w <= bw || !n) continue;
    const t = ANBIETER[k].filter((q) => NEU[q] && NEU[q].kat !== 'burg' && !zu[q] && s.aged(p, NEU[q].age) && baubar(s, p, q) && hatWaren(p, s.waren(NEU[q].waren)) && (NEU[q].unterhalt || 0) * 4 < p.coin && B.filter((b) => b.type === q).length < (NEU[q].limit || 9)).sort((a, c) => DIENST[c][k][0] - DIENST[a][k][0])[0];
    if (t && !B.some((b) => b.type === t && !b.done)) { bw = w; best = [t, x / n, z / n]; }
  }
  return best;
}
/** Schmuck neben das Haus, das ihn am nötigsten hat; höchstens so viel, wie die Kasse nicht merkt */
function schmuck(ai, p, B, settlers) {
  const s = ai.s, v = p.w.stadt; if (!zaehltReiz(s) || !v?.reiz || v.reiz.wert > 72 || B.some((b) => b.def.kat === 'zier' && !b.done)) return false; const da = B.filter((b) => b.def.kat === 'zier'); if (da.length >= 6 + p.age * 5) return false;
  const h = B.filter((b) => b.done && b.reiz).sort((a, c) => hausWert(a.reiz) - hausWert(c.reiz) || a.id - c.id)[0]; if (!h) return false;
  const L = Object.keys(NEU).filter((t) => NEU[t].kat === 'zier' && s.aged(p, NEU[t].age) && p.wood >= (NEU[t].cost.wood || 0) + 90 && s.can(p, s.cost(p, t)) && hatWaren(p, s.waren(NEU[t].waren)) && p.coin >= (NEU[t].cost.coin || 0) * 3).map((t) => [t, SCHOEN[t][0] / (1 + da.filter((b) => b.type === t).length)]).sort((a, c) => c[1] - a[1]);
  if (!L.length) return false; const t = L[0][0], at = ai.nahe(t, h.x, h.z, 9); if (!at) return false; const w = ai.pick(settlers, at[0], at[1], 1); return w.length > 0 && !!ai.do({ c: 'build', ids: w, type: t, x: at[0], z: at[1] });
}
/** Straßen: vom nächsten Stück des eigenen Netzes zum nächsten Gebäude, das noch keine hat */
function strassen(ai, p, tc, B) {
  const s = ai.s; if (p.wood < 220 || ai.threat) return; const z = B.filter((b) => b.done && b !== tc && !b.cells && b.def.kat !== 'zier' && b.type !== 'tower' && !ai.wege.includes(b.id)).sort((a, c) => Mh.hypot(a.x - tc.x, a.z - tc.z) - Mh.hypot(c.x - tc.x, c.z - tc.z) || a.id - c.id)[0];
  if (!z) return; ai.wege.push(z.id); if (ai.wege.length > 160) ai.wege.shift(); let von = [tc.x, tc.z + tc.size / 2 + 0.5], bd = Mh.hypot(z.x - tc.x, z.z - tc.z) - tc.size / 2;
  s.weg.forEach((k, i) => { if (!k) return; const x = (i % N) + 0.5, y = ((i / N) | 0) + 0.5, d = Mh.hypot(x - z.x, y - z.z); if (d < bd && Mh.hypot(x - tc.x, y - tc.z) < 55) { bd = d; von = [x, y]; } });
  if (bd <= z.size / 2 + 1.2) return; const stein = p.age > 0 && (p.w.lager.stone || 0) > 60 + bd && p.coin > 200 + bd; ai.do({ c: 'strasse', art: stein ? 2 : 1, x: von[0], z: von[1], x1: z.x, z1: z.z });
}

export function planWirtschaft(ai, p, tc, settlers, B, frei) {
  const s = ai.s; if (p.age < 1 && s.tick < 6000) return;
  const fertig = B.filter((b) => b.done), stellen = B.reduce((n, b) => n + (b.def.jobs || 0), 0), heer = gilt(s) && fertig.some((b) => b.def.trains && b.type !== 'towncenter') ? Math.min(HEER[p.age], Math.floor(settlers.length * 0.2)) : 0, werk = B.reduce((n, b) => n + (b.def.kat === 'militaer' && b.def.jobs ? b.def.jobs : 0), 0), quote = Math.floor(settlers.length * (p.age < 2 ? 0.25 : p.age < 3 ? 0.36 : 0.46)) + Math.min(heer, werk);
  // Arbeitsplätze besetzen, zuerst dort, wo Rohstoffe liegen
  if (ai.n % 3 === 0) {
    const an = {}; for (const u of settlers) if (u.order?.t === 'gather') an[u.order.id] = (an[u.order.id] || 0) + 1; let belegt = 0; for (const b of fertig) if (b.def.jobs) belegt += an[b.id] || 0;
    for (const b of fertig) {
      if (!b.def.jobs) continue; const da = an[b.id] || 0, steht = b.not === 'voll';
      if (steht && da) { ai.do({ c: 'stop', ids: [settlers.find((u) => u.order?.id === b.id).id] }); break; }
      const soll = steht ? 0 : b.not === 'rohstoff' ? 1 : b.def.jobs; if (da >= soll || belegt >= quote) continue;
      const u = settlers.filter((q) => (!q.order || (q.order.t === 'gather' && !s.get(q.order.id)?.def?.jobs)) && !q.eng).sort((a, c) => Mh.hypot(a.x - b.x, a.z - b.z) - Mh.hypot(c.x - b.x, c.z - b.z) || a.id - c.id)[0];
      if (u) ai.do({ c: 'gather', ids: [u.id], t: b.id }); break;
    }
  }
  const m = ai.n % 4 && ai.n % 3 !== 1 ? null : mangel(s, p, B);
  if (ai.n % 3 === 1) { const c = werkPlan(p, fertig, m, aktiv(s) && p.w.stadt ? p.w.stadt.zuf : 50); if (c) ai.do(c); }
  if (ai.n % 20 === 6) strassen(ai, p, tc, B); if (ai.n % 600 === 599) ai.wege = []; // überbaute Stücke wieder schließen
  if (ai.n % 4) return; if (!frei) { ai.holz = false; return; }
  for (const t of geplant(p)) if (NEU[t]) ai.zu[t] = Math.max(ai.zu[t] || 0, 2); // steht schon als Bauplan auf der Karte
  const ge = gewerbeWunsch(s, p, B, quote - stellen + 2), t = ge && !ai.zu[ge] ? ge : wunsch(s, p, B, m, quote - stellen + 1, ai.zu, heer - Math.min(heer, werk)); for (const k in ai.zu) if (--ai.zu[k] <= 0) delete ai.zu[k]; ai.holz = !!t && p.wood < Math.max(150, NEU[t].cost.wood || 0); ai.mangel = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 3);
  // Jedes zweite Wohnhaus steigt auf, sobald seine Bewohner reif sind: mehr Platz und höhere Steuern für wenig Holz
  const haus = fertig.filter((b) => b.type === 'house'), auf = haus.filter((b) => b.st).length;
  if (haus.length > 3 && auf * 2 < haus.length && p.wood > 150 && !B.some((b) => b.umbau)) { const h = haus.filter((b) => !ausbauGrund(s, p, b)).sort((a, c) => (a.st || 0) - (c.st || 0) || a.id - c.id)[0]; if (h && ai.do({ c: 'ausbau', b: h.id })) return; }
  const dt = !t || ai.n % 8 === 0 ? dienstWunsch(s, p, B, ai.zu) : null; if (dt && !s.can(p, s.cost(p, dt[0]))) ai.holz = true; else if (dt) { const at = ai.nahe(...dt); if (at) { const w = ai.pick(settlers, at[0], at[1], 2); if (w.length && ai.do({ c: 'build', ids: w, type: dt[0], x: at[0], z: at[1] })) return; } else ai.zu[dt[0]] = 8; }
  if (ai.n % (t ? 16 : 8) === 0 && (!t || p.wood > 420) && schmuck(ai, p, B, settlers)) return;
  // Fehlen nur Steine oder Bretter für den Bau, kauft er sie zu; ist auch das zu teuer, kommt erst einmal etwas anderes an die Reihe
  if (t && !hatWaren(p, s.waren(NEU[t].waren))) { const f = Object.keys(NEU[t].waren).find((g) => (p.w.lager[g] || 0) < NEU[t].waren[g]); if (!ai.do({ c: 'ware', g: f, n: Math.ceil(NEU[t].waren[f] - (p.w.lager[f] || 0)), buy: true })) ai.zu[t] = 6; }
  if (t && p.wood > 150 && s.can(p, s.cost(p, t)) && hatWaren(p, s.waren(NEU[t].waren))) { const at = ai.spot(t, tc); if (at) { const w = ai.pick(settlers, at[0], at[1], 2); if (w.length && ai.do({ c: 'build', ids: w, type: t, x: at[0], z: at[1] })) return; } else ai.zu[t] = 8; } // kein Bauplatz: erst einmal etwas anderes versuchen
  // Ausbau: Betriebe mit Engpass zuerst, dann Wohnraum und der Rest
  if (B.some((b) => b.umbau) || p.wood < 350) return;
  const rang = (b) => (b.def.aus && Object.keys(b.def.aus).some((g) => m[g] > 0.5) ? 3 : 0) + (b.type === 'house' && p.popCap < 200 ? 2 : 0) + (b.type === 'towncenter' ? 1 : 0) - (b.st || 0) * 0.5;
  const b = fertig.filter((q) => STUFEN[q.type] && !ausbauGrund(s, p, q)).sort((a, c) => rang(c) - rang(a) || a.id - c.id)[0];
  if (b) ai.do({ c: 'ausbau', b: b.id });
  else if (B.some((q) => q.def.trade && q.done) && p.coin > 700) { const g = Object.keys(m).filter((q) => m[q] > 0.7).sort((a, c) => WAREN[a].preis - WAREN[c].preis)[0]; if (g) ai.do({ c: 'ware', g, n: 10, buy: true }); } // Engpass vorerst mit Einkauf überbrücken
}
