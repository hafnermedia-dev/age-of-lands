// Anziehungskraft der Stadt: Schmuck, Grün und große Bauten machen Wohnhäuser schöner, Betriebe mit Rauch und Lärm machen sie hässlicher. Davon hängen Stimmung und Besucher ab.
import { gilt } from './schalter.js';
import * as Mh from './mathe.js';
import { N } from './data.js';
import { wohnraum } from './schichten.js';
import { bewohner } from './dienst.js';
import { wegArt } from './strasse.js';

/** Gebäude → [Schönheit, Umkreis in Feldern] */
export const SCHOEN = {
  beet: [4, 6], hecke: [2, 5], parkbank: [2, 6], laterne: [3, 7], alleebaum: [4, 7], fahnenmast: [2, 8], statue: [6, 10], springbrunnen: [10, 13], denkmal: [12, 16], pavillon: [8, 11], teich: [8, 12], ziergarten: [10, 13], park: [16, 18],
  burggarten: [10, 14], thronsaal: [6, 14], bergfried: [4, 16], well: [1, 5], chapel: [3, 10], school: [2, 8], badehaus: [2, 8], theatre: [8, 18], university: [8, 18], aqueduct: [4, 14], cathedral: [14, 26], parliament: [14, 24], arch: [14, 24],
};
export const GRUEN = ['beet', 'hecke', 'alleebaum', 'teich', 'ziergarten', 'park', 'burggarten'];
/** Sehenswürdigkeiten ziehen Besucher an; jede Art zählt einmal */
export const KULTUR = ['denkmal', 'springbrunnen', 'statue', 'park', 'theatre', 'university', 'cathedral', 'aqueduct', 'parliament', 'arch', 'thronsaal', 'burggarten', 'bergfried'];
/** Belastung je Betriebsart; jeder Schornstein kommt dazu */
const SCHMUTZ = { industrie: 9, energie: 10, rohstoff: 5, handwerk: 2.5, militaer: 2.5 }, RAUCH = 1.2, UMKREIS = 7;
const NOCHMAL = [1, 0.6, 0.35, 0.2, 0.1], HOECHST = 40, TAKT = 5; // die zweite Statue macht weniger Eindruck; Obergrenze je Haus; alle fünf Sekunden neu
const PFLASTER = 3, FELDWEG = 1;
export const GAST = 3; // Münzen, die ein Besucher im Monat lässt

export const schmutz = (d) => (d.jobs && SCHMUTZ[d.kat] ? [SCHMUTZ[d.kat] + (d.rauch || 0) * RAUCH, UMKREIS + (d.rauch || 0)] : null);
export const zaehltReiz = (s) => !s.sc && gilt(s, 'reiz');
const nah = (w, k, d) => (d < k ? w * (1 - (d / k) * 0.6) : 0);

/** [Schönheit, Belastung, Grün in der Nähe] eines Wohnhauses */
export function hausReiz(s, h, B) {
  let plus = 0, minus = 0, gruen = 0; const L = [];
  for (const b of B) { if (b === h) continue; const S = SCHOEN[b.type], D = schmutz(b.def); if (!S && !D) continue; const d = Math.max(0, Mh.hypot(b.x - h.x, b.z - h.z) - (b.size + h.size) / 2 + 1); if (S && d < S[1]) L.push([d, b.type, S, b.id]); if (D && b.eff > 0) minus += nah(D[0], D[1], d); }
  const n = {}; for (const [d, t, S] of L.sort((a, b) => a[0] - b[0] || a[3] - b[3])) { const k = (n[t] = (n[t] || 0) + 1); plus += nah(S[0], S[1], d) * (NOCHMAL[k - 1] || 0); if (GRUEN.includes(t)) gruen = 1; }
  const x0 = Math.round(h.x - h.size / 2) - 1, z0 = Math.round(h.z - h.size / 2) - 1, m = h.size + 1; let weg = 0; for (let i = 0; i <= m; i++) for (const [a, c] of [[i, 0], [i, m], [0, i], [m, i]]) weg = Math.max(weg, wegArt(s, (z0 + c) * N + x0 + a)); plus += weg === 2 ? PFLASTER : weg ? FELDWEG : 0;
  return [Math.min(HOECHST, plus), Math.min(HOECHST, minus), gruen];
}
export const hausWert = (r) => Math.round(Math.max(0, Math.min(100, 50 + (r[0] - r[1]) * 1.6)));
/** Hält v.reiz aktuell: wert 0 bis 100, schoen, dreck, gruen (Anteil), kultur (Zahl der Sehenswürdigkeiten) */
export function reizTick(s, p, B) {
  const v = p.w.stadt; if (v.reiz && (s.tick / 20 | 0) % TAKT !== p.id % TAKT) return v.reiz; let n = 0, S = 0, D = 0, G = 0;
  for (const h of B) if (wohnraum(h)) { const r = (h.reiz = hausReiz(s, h, B).map((q) => Math.round(q * 10) / 10)), m = bewohner(v, h) + 0.01; n += m; S += r[0] * m; D += r[1] * m; G += r[2] * m; }
  const T = new Set(B.map((b) => b.type)), kultur = KULTUR.filter((t) => T.has(t)).length; n ||= 1; S /= n; D /= n;
  return (v.reiz = { wert: Math.max(0, Math.min(100, 50 + (S - D) * 1.6 + kultur * 2)), schoen: S, dreck: D, gruen: G / n, kultur });
}
/** Wirkung auf die Zufriedenheit */
export const stadtbild = (r) => Math.max(-10, Math.min(12, (r.wert - 50) / 4));
/** Besucher je Monat: erst eine ansehnliche Stadt lockt sie an, Sehenswürdigkeiten vervielfachen sie, ohne Taverne bleibt die Hälfte fort */
export const besucher = (v) => (v.reiz ? (Math.max(0, v.reiz.wert - 55) / 45) * (8 + 8 * v.reiz.kultur) * Math.min(1, v.n / 80) * (0.5 + 0.5 * (v.da.taverne || 0)) : 0);
