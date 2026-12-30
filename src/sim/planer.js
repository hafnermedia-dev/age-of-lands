// Stadtplaner des Gegners: liest dasselbe Register wie der Mensch, erkennt Engpässe und baut, besetzt und erweitert Betriebe.
import * as Mh from './mathe.js';
import { RES, UNITS } from './data.js';
import { NEU, WAREN, WARE, STUFEN } from './bau.js';
import { aktiv } from './buerger.js';
import { kaeufer } from './schichten.js';
import { werkPlan } from './arbeit.js';
import { AUSRUESTUNG, gilt } from './ruestung.js';
import { naechste, ausbauGrund, hatWaren, vorrat, baubar } from './wirtschaft.js';

const ERZEUGER = {}; for (const k in NEU) for (const g in NEU[k].aus) (ERZEUGER[g] ||= []).push(k);

/** Stellen in Waffenwerkstätten, die der Gegner je Zeitalter über die Alltagsbetriebe hinaus besetzt */
const HEER = [0, 4, 8, 11, 11];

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
  for (const k in NEU) {
    const d = NEU[k]; if (!d.ki || !s.aged(p, d.age) || !baubar(s, p, k) || (d.jobs || 0) > jobs + (d.kat === 'militaer' ? heer : 0) || zu[k]) continue;
    const da = n(k); if (d.limit && da >= d.limit) continue; let w = 0;
    if (d.aus) { for (const g in d.aus) w = Math.max(w, (m[g] || 0) / (1 + da * 1.5)); if (da && B.some((b) => b.type === k && b.not !== '' && b.not !== 'umbau')) w = 0; } // erst den vorhandenen Betrieb zum Laufen bringen
    else if (d.gibt?.strom) w = p.w.strom[0] > p.w.strom[1] || (!da && B.some((b) => b.def.strom)) || (!da && B.some((b) => b.type === 'steelworks')) ? 1.4 : 0;
    else if (d.gibt?.wasser) w = p.w.wasser[0] > p.w.wasser[1] ? 1.3 : 0;
    else if (d.kat === 'burg') continue; // baut ai.js: hofbau, erst die Mauer, dann die Häuser dahinter
    else if (d.stapel) w = da ? 0 : 0.7;
    else if (d.karren) w = s.fuhren.reduce((q, f) => q + (f.p === p.id ? 1 : 0), 0) >= p.w.karren ? 1.2 : da ? 0 : 0.3;
    else w = da ? 0 : 0.35;
    w *= 0.6 + d.ki * 0.05; if (w > bw) { bw = w; best = k; }
  }
  return best;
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
  if (ai.n % 4) return; if (!frei) { ai.holz = false; return; }
  const t = wunsch(s, p, B, m, quote - stellen + 1, ai.zu, heer - Math.min(heer, werk)); for (const k in ai.zu) if (--ai.zu[k] <= 0) delete ai.zu[k]; ai.holz = !!t && p.wood < Math.max(150, NEU[t].cost.wood || 0); ai.mangel = Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 3);
  // Jedes zweite Wohnhaus steigt auf, sobald seine Bewohner reif sind: mehr Platz und höhere Steuern für wenig Holz
  const haus = fertig.filter((b) => b.type === 'house'), auf = haus.filter((b) => b.st).length;
  if (haus.length > 3 && auf * 2 < haus.length && p.wood > 150 && !B.some((b) => b.umbau)) { const h = haus.filter((b) => !ausbauGrund(s, p, b)).sort((a, c) => (a.st || 0) - (c.st || 0) || a.id - c.id)[0]; if (h && ai.do({ c: 'ausbau', b: h.id })) return; }
  if (t && p.wood > 150 && s.can(p, s.cost(p, t)) && hatWaren(p, NEU[t].waren)) { const at = ai.spot(t, tc); if (at) { const w = ai.pick(settlers, at[0], at[1], 2); if (w.length && ai.do({ c: 'build', ids: w, type: t, x: at[0], z: at[1] })) return; } else ai.zu[t] = 8; } // kein Bauplatz: erst einmal etwas anderes versuchen
  // Ausbau: Betriebe mit Engpass zuerst, dann Wohnraum und der Rest
  if (B.some((b) => b.umbau) || p.wood < 350) return;
  const rang = (b) => (b.def.aus && Object.keys(b.def.aus).some((g) => m[g] > 0.5) ? 3 : 0) + (b.type === 'house' && p.popCap < 200 ? 2 : 0) + (b.type === 'towncenter' ? 1 : 0) - (b.st || 0) * 0.5;
  const b = fertig.filter((q) => STUFEN[q.type] && !ausbauGrund(s, p, q)).sort((a, c) => rang(c) - rang(a) || a.id - c.id)[0];
  if (b) ai.do({ c: 'ausbau', b: b.id });
  else if (B.some((q) => q.def.trade && q.done) && p.coin > 700) { const g = Object.keys(m).filter((q) => m[q] > 0.7).sort((a, c) => WAREN[a].preis - WAREN[c].preis)[0]; if (g) ai.do({ c: 'ware', g, n: 10, buy: true }); } // Engpass vorerst mit Einkauf überbrücken
}
