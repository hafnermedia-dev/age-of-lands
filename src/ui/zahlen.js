// Zahlen, Datum und Gruppen der Oberfläche, ohne Zugriff auf die Seite
import { saldo } from '../sim/buerger.js';
import { SEASONS } from '../sim/sandbox.js';
import { sprache } from '../sprache/sprache.js';

const MONAT = 1200;
export const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const zahl = (n) => (Math.round(n) || 0).toLocaleString(sprache());
export const plus = (n) => `${Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : ''}${zahl(Math.abs(n))}`;
/** Jede Partie beginnt im März des ersten Jahres, ein Monat dauert eine Minute. Die Sandbox führt ihren eigenen Jahreslauf. */
export function datum(s, t = s.tick) {
  const m = Math.floor(t / MONAT) + 2, monat = m % 12, jahr = Math.floor(m / 12) + 1;
  return { monat: MONATE[monat], jahr, zeit: s.sb ? SEASONS[Math.floor(s.sb.season) % 4] : SEASONS[Math.floor(((monat + 10) % 12) / 3)] };
}
/** Einnahmen und Ausgaben der Stadtkasse aus einem Monatsbericht */
export const kasse = (m) => { const ein = Math.max(0, m.steuer) + Math.max(0, m.bank) + m.handel + (m.fremd || 0); return [ein, ein - saldo(m)]; };
/** Hauptgruppen der Leiste: [Name, Symbol, Kategorien aus bau.js mit ihrem Namen als Unterkategorie] */
export const GRUPPEN = {
  bevoelkerung: ['Bevölkerung', 'gebaeude', { wohnen: 'Häuser', spass: 'Unterhaltung' }], landwirtschaft: ['Landwirtschaft', 'eco', { land: 'Höfe und Felder' }], rohstoffe: ['Rohstoffe', 'axe', { rohstoff: 'Holz, Stein und Bergbau' }],
  produktion: ['Produktion', 'zeit3', { essen: 'Nahrung', handwerk: 'Handwerk', industrie: 'Industrie' }], handel: ['Handel', 'zeit1', { handel: 'Märkte und Banken', logistik: 'Lager' }], gesellschaft: ['Gesellschaft', 'tech', { bildung: 'Bildung', glaube: 'Religion', heil: 'Gesundheit' }],
  infra: ['Infrastruktur', 'strasse', { infra: 'Straßen und Wasser', energie: 'Energie' }], burgbau: ['Burgbau', 'zeit2', { wehr: 'Mauern und Türme', burg: 'Burggebäude' }], militaer: ['Militär', 'army', { militaer: 'Kasernen und Waffen' }],
  marine: ['Marine', 'ship', { marine: 'Häfen und Werften' }], zier: ['Dekoration', 'natur', { zier: 'Parks und Bäume', monument: 'Denkmäler' }], amt: ['Verwaltung', 'imperial', { amt: 'Regierung' }],
};
