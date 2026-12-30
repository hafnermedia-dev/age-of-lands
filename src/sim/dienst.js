// Öffentliche Versorgung: Jedes öffentliche Gebäude erreicht Wohnhäuser über freie Wege, auf Straßen weiter, und hat Platz für eine begrenzte Zahl Einwohner.
// Wer welches Haus erreicht, steht am Gebäude (b.netz) und wird nur bei Änderungen neu gesucht. Alle Startwerte stehen oben.
import { gilt } from './schalter.js';
import { eigene, istLager } from './lager.js';
import { N } from './data.js';
import { STUFEN } from './bau.js';
import { welle, FELD } from './strasse.js';
import { wohnraum, rang, SCHICHTEN } from './schichten.js';

/** Gebäude → Dienst → [Reichweite in Feldern über Wiese, Plätze für Einwohner]. Feldwege tragen gut anderthalbmal, Pflaster gut zweimal so weit. */
export const DIENST = {
  towncenter: { wasser: [26, 90] }, well: { wasser: [20, 130] }, burgbrunnen: { wasser: [24, 220] }, aqueduct: { wasser: [44, 420] }, waterworks: { wasser: [64, 1400] },
  market: { markt: [36, 260] }, tavern: { taverne: [28, 170] }, festsaal: { taverne: [24, 160] },
  chapel: { kirche: [30, 190] }, burgkapelle: { kirche: [30, 200] }, cathedral: { kirche: [54, 700] },
  school: { schule: [32, 220] }, university: { schule: [54, 500], universitaet: [54, 600] },
  pharmacy: { medizin: [28, 190] }, hospital: { medizin: [46, 520] }, theatre: { theater: [50, 600] },
  badehaus: { hygiene: [30, 230] }, tower: { sicherheit: [20, 110] }, wache: { sicherheit: [36, 320] }, bergfried: { sicherheit: [28, 250] },
};
/** Dienst → Gebäude, die ihn leisten */
export const ANBIETER = {}; for (const t in DIENST) for (const k in DIENST[t]) (ANBIETER[k] ||= []).push(t);
const JEDER = new Set(['wasser', 'sicherheit', 'hygiene']); // davon wollen alle Einwohner etwas, gleich welcher Schicht
const LAGERWEG = 90, FRIST = 1200; // so weit fährt ein Karren höchstens; spätestens nach so vielen Ticks wird neu gesucht (gefällte Bäume)
const JE_SEKUNDE = 6;

/** Szenarien behalten ihre eigene Wirtschaft, in der Sandbox ist die Reichweite abschaltbar */
export const zaehltWeg = (s) => !s.sc && gilt(s, 'reichweite');
export const plaetze = (b, k) => DIENST[b.type][k][1] * (k === 'wasser' ? STUFEN[b.type]?.[b.st]?.wasser || 1 : 1);
const NAHE = 4; // so viele Lager merkt sich ein Betrieb mit ihrem Weg auf Straßen

/** Häuser in Reichweite: [Nummer, Kosten], das nächste zuerst. Ein ringsum zugebautes Haus wird durch seinen Nachbarn hindurch erreicht. */
export function erreicht(s, owner, type, x, z, size, id = 0) {
  const L = [], W = Math.max(...Object.values(DIENST[type]).map((q) => q[0])) * FELD; welle(s, x, z, size, W, (e, d) => { if (e.owner === owner && e.id !== id && wohnraum(e)) L.push([e.id, d]); return false; });
  const da = new Set(L.map((q) => q[0])); for (let k = 0; k < L.length; k++) {
    const h = s.ents.get(L[k][0]), d = L[k][1] + h.size * FELD, x0 = Math.round(h.x - h.size / 2) - 1, z0 = Math.round(h.z - h.size / 2) - 1, m = h.size + 1; if (d > W) continue;
    for (let i = 1; i < m; i++) for (const [a, b] of [[i, 0], [i, m], [0, i], [m, i]]) { const j = s.occ[(z0 + b) * N + x0 + a]; if (!(j > 0) || j === id || da.has(j)) continue; const e = s.ents.get(j); if (e?.kind === 'building' && e.owner === owner && wohnraum(e)) { da.add(j); L.push([j, d]); } }
  }
  return L.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
function erneuere(s, b) {
  b.nv = s.netzV || 0; b.nt = s.tick;
  if (DIENST[b.type]) { b.netz = erreicht(s, b.owner, b.type, b.x, b.z, b.size, b.id); if (wohnraum(b)) b.netz.unshift([b.id, 0]); }
  if (b.def.jobs || b.soll) { const mehr = eigene(s) ? NAHE : 1; b.lws = []; welle(s, b.x, b.z, b.size, LAGERWEG * FELD, (e, d) => { if (e.owner !== b.owner || !e.done || !istLager(e) || e === b) return false; return b.lws.push([e.id, d / FELD]) >= mehr; }); b.lw = b.lws[0] || null; }
}
/** Einmal je Sekunde: veraltete Wege neu suchen, höchstens ein paar auf einmal, die ältesten zuerst */
export function netzTick(s, B) {
  const alt = B.filter((b) => (b.def.jobs || b.soll || DIENST[b.type]) && (b.nt == null || b.nv !== (s.netzV || 0) || s.tick - b.nt >= FRIST)).sort((a, b) => (a.nt ?? -1) - (b.nt ?? -1) || a.id - b.id);
  let n = 0; for (const b of alt) { if (b.nt != null && ++n > JE_SEKUNDE) break; erneuere(s, b); }
}
/** Köpfe in einem Haus: seine Schicht verteilt sich gleichmäßig auf ihre Häuser */
export const bewohner = (v, h) => { const t = rang(h); return v.raeume[t] > 0 ? (wohnraum(h) * v.leute[t]) / v.raeume[t] : 0; };
const will = (h, k) => JEDER.has(k) || SCHICHTEN[rang(h)].grund.includes(k) || SCHICHTEN[rang(h)].luxus.includes(k);
/** Teilt die Plätze zu, die nächsten Häuser zuerst. Am Haus steht danach je Dienst sein versorgter Anteil, am Gebäude die Belegung. */
export function verteile(s, p, B) {
  const v = p.w.stadt, H = B.filter(wohnraum); for (const h of H) h.vers = {};
  for (const b of B) { if (!DIENST[b.type]) continue; b.dl = {}; if (!b.netz || (b.def.unterhalt && p.coin <= 0 && gilt(s, 'unterhalt'))) continue;
    for (const k in DIENST[b.type]) { const [weite] = DIENST[b.type][k], platz = plaetze(b, k); let rest = platz;
      for (const [id, d] of b.netz) { if (d > weite * FELD) break; const h = s.ents.get(id); if (!h?.vers || h.owner !== p.id || !h.done) continue; const da = h.vers[k] || 0; if (da >= 1) continue; const n = will(h, k) ? bewohner(v, h) : 0; if (n <= 0) { if (rest > 0) h.vers[k] = 1; continue; } const g = Math.min(rest, n * (1 - da)); if (g <= 0) continue; h.vers[k] = da + g / n > 0.999 ? 1 : da + g / n; rest -= g; }
      b.dl[k] = [platz - rest, platz]; } }
  const A = {}; for (const k in ANBIETER) { let n = 0, g = 0; for (const h of H) { if (!will(h, k)) continue; const m = bewohner(v, h) + 0.01; n += m; g += m * (h.vers[k] || 0); } if (!n) for (const h of H) { n++; g += h.vers[k] || 0; } A[k] = n ? g / n : 0; } return A;
}
