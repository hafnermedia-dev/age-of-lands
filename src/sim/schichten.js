// Bevölkerungsschichten: jede Ausbaustufe der Wohnhäuser beherbergt eine Schicht mit eigenen Bedürfnissen und eigener Steuerkraft.
import { gilt } from './schalter.js';
import { WAREN } from './bau.js';
import { ANBIETER, zaehltWeg, verteile } from './dienst.js';

/** Bedürfnis → Name und Erfüllung 0 bis 1. Waren stehen mit ihrem eigenen Schlüssel in den Listen. */
export const DINGE = {
  nahrung: { name: 'Nahrung', da: (o) => 1 - o.v.hunger }, wasser: { name: 'Wasser', da: (o) => { const [will, da] = o.w.wasser; return will > da ? da / will : 1; } }, markt: { name: 'Marktplatz' },
  taverne: { name: 'Taverne' }, kirche: { name: 'Kirche' }, schule: { name: 'Schule' }, medizin: { name: 'Medizin' }, hygiene: { name: 'Hygiene' },
  theater: { name: 'Theater' }, universitaet: { name: 'Universität' }, sicherheit: { name: 'Sicherheit' }, strom: { name: 'Strom', da: (o) => { const [will, da] = o.w.strom; return da <= 0 ? 0 : will > da ? da / will : 1; } },
};
/** zahlt: Vielfaches der Steuer. Der Rang entspricht der Ausbaustufe des Hauses. */
export const SCHICHTEN = [
  { name: 'Bauern', zahlt: 1, grund: ['nahrung', 'wasser', 'markt'], luxus: ['beer', 'taverne', 'kirche'] },
  { name: 'Arbeiter', zahlt: 1.3, grund: ['nahrung', 'wasser', 'bread', 'clothes'], luxus: ['beer', 'cheese', 'meat', 'kirche', 'furniture', 'taverne', 'hygiene'] },
  { name: 'Handwerker', zahlt: 1.7, grund: ['bread', 'clothes', 'furniture', 'schule', 'medizin'], luxus: ['tools', 'beer', 'cheese', 'meat', 'smoked', 'wine', 'books', 'theater', 'hygiene'] },
  { name: 'Gelehrte', zahlt: 2.2, grund: ['bread', 'clothes', 'medizin', 'universitaet', 'strom'], luxus: ['furniture', 'theater', 'wine', 'books', 'jewelry', 'hygiene'] },
  { name: 'Wohlhabende Bürger', zahlt: 3, grund: ['clothes', 'furniture', 'medizin', 'universitaet', 'sicherheit', 'strom'], luxus: ['cars', 'theater', 'wine', 'smoked', 'books', 'jewelry', 'kirche', 'hygiene'] },
];
const PLAETZE = { towncenter: 12, house: 8, herrenhaus: 14, gesindehaus: 16 }, JE_STUFE = { towncenter: 6, house: 4 };
export const wohnraum = (b) => (PLAETZE[b.type] ? PLAETZE[b.type] + (JE_STUFE[b.type] || 0) * (b.st || 0) : 0);
/** Schicht eines Wohngebäudes: das Haus steigt mit jeder Ausbaustufe auf, im Stadtzentrum wohnen einfache Leute */
export const rang = (b) => (b.type === 'house' ? Math.min(4, b.st || 0) : b.type === 'herrenhaus' ? 4 : 0);
export const GENUG = 0.6, DAUER = 30; // so weit und so viele Sekunden am Stück müssen Grundbedürfnisse erfüllt sein, damit ein Haus aufsteigen darf
const MENGE = 1.5; // Einwohner kaufen mehr als früher die Siedler, weil nicht jede Schicht jede Ware will
export const leer5 = () => [0, 0, 0, 0, 0];
export const dingName = (k) => DINGE[k]?.name || WAREN[k].name;
const will = (t, g, age) => WAREN[g] ? age >= (WAREN[g].ab ?? 0) : true;
export const liste = (t, art, age) => SCHICHTEN[t][art].filter((k) => will(t, k, age));
/** Wie viele Köpfe eine Ware verlangen */
export const kaeufer = (v, g) => v.leute.reduce((n, k, t) => n + (SCHICHTEN[t].grund.includes(g) || SCHICHTEN[t].luxus.includes(g) ? k : 0), 0) * MENGE;
/** Erfüllung je Bedürfnis: der Anteil der Einwohner, den ein Dienst erreicht. Ohne Geld für den Unterhalt wirkt ein Gebäude nicht. Ist die Reichweite abgeschaltet, gilt jedes Gebäude für die ganze Stadt. */
export function erfuellung(s, p, B) {
  const o = { w: p.w, v: p.w.stadt }, E = {}, A = zaehltWeg(s) ? verteile(s, p, B) : null; for (const k in DINGE) { const D = DINGE[k]; E[k] = D.da ? Math.max(0, Math.min(1, D.da(o))) : A ? A[k] : B.some((b) => ANBIETER[k].includes(b.type) && (!b.def.unterhalt || p.coin > 0 || !gilt(s, 'unterhalt'))) ? 1 : 0; }
  const netz = gilt(s, 'wassernetz'); p.w.stadt.nass = A && netz ? A.wasser : 1; if (!netz) E.wasser = 1; E.wasser *= p.w.stadt.nass;
  for (const g in WAREN) if (WAREN[g].bedarf) E[g] = Math.min(1, p.w.deckung[g] || 0); return E;
}
export const mittel = (E, L) => (L.length ? L.reduce((n, k) => n + E[k], 0) / L.length : 1);

/** Köpfe an den Wohnraum anpassen: ein ausgebautes Haus nimmt seine Bewohner mit nach oben, wer keinen Platz findet, rückt nach unten */
export function umziehen(v) {
  const L = v.leute, R = v.raeume;
  for (let t = 0; t < 4; t++) { const zu = L[t] - R[t]; if (zu > 0) { const n = Math.min(zu, Math.max(0, R[t + 1] - L[t + 1])); L[t] -= n; L[t + 1] += n; } }
  for (let t = 4; t > 0; t--) { const zu = L[t] - R[t]; if (zu > 0) { L[t] -= zu; L[t - 1] += zu; } }
}
/** Zuzug dorthin, wo am meisten frei ist, Wegzug anteilig */
export function bewege(v, n) {
  const L = v.leute; if (n > 0) { let b = 0, f = -1; for (let t = 0; t < 5; t++) if (v.raeume[t] - L[t] > f) { f = v.raeume[t] - L[t]; b = t; } L[b] += n; }
  else { const g = L.reduce((a, b) => a + b, 0); if (g > 0) for (let t = 0; t < 5; t++) L[t] = Math.max(0, L[t] * (1 + n / g)); }
  v.n = L.reduce((a, b) => a + b, 0);
}
/** Einmal je Sekunde: Erfüllung merken und zählen, wie lange die Grundbedürfnisse halten */
export function pflege(s, p, B) { const v = p.w.stadt, E = (v.da = erfuellung(s, p, B)); for (let t = 0; t < 5; t++) v.reif[t] = mittel(E, liste(t, 'grund', p.age)) >= GENUG ? Math.min(DAUER, v.reif[t] + 1) : 0; }
/** Bekommt dieses Haus genug, damit seine Bewohner aufsteigen? Dienste zählen, soweit sie das Haus selbst erreichen, Waren gelten für alle. */
export const hausReif = (s, p, b) => !zaehltWeg(s) || !b.vers || mittel(Object.fromEntries(liste(rang(b), 'grund', p.age).map((k) => [k, ANBIETER[k] && k !== 'wasser' ? b.vers[k] || 0 : k === 'wasser' ? Math.min(b.vers.wasser || 0, DINGE.wasser.da({ w: p.w })) : p.w.stadt.da[k] || 0])), liste(rang(b), 'grund', p.age)) >= GENUG;
/** Beitrag aller Schichten zur Stimmung, nach Köpfen gewichtet: [Grundbedürfnisse, Annehmlichkeiten] */
export function wirkung(p) {
  const v = p.w.stadt, n = Math.max(1, v.n); let g = 0, x = 0; for (let t = 0; t < 5; t++) { if (!v.leute[t]) continue; const a = v.leute[t] / n, l = liste(t, 'luxus', p.age); g += a * (mittel(v.da, liste(t, 'grund', p.age)) - 0.75) * 24; x += a * (l.length ? mittel(v.da, l) : 0) * 8; } return [g, x];
}
export const steuerkraft = (v) => v.leute.reduce((n, k, t) => n + k * SCHICHTEN[t].zahlt, 0);
