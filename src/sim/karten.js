// Einstellungen für Karte, Tiere, Katastrophen und Startbedingungen. Sie stehen als einfache Werte in den Partieregeln.
import { HAEUFIGKEIT } from './ereignis.js';
export { HAEUFIGKEIT };
export const LANDE = {
  fluss: { name: 'Flussland', text: 'Ein Strom teilt die Insel. Furten verbinden die Ufer.' },
  wald: { name: 'Waldland', text: 'Dichte Wälder, viel Holz und schmale Wege.' },
  gebirge: { name: 'Bergland', text: 'Hohe Kämme und Pässe, dazu mehr Silberminen.' },
  steppe: { name: 'Steppe', text: 'Trockenes, offenes Land mit wenig Holz und viel Wild.' },
  seen: { name: 'Seenplatte', text: 'Kein Strom, dafür viele Seen und verschlungene Landwege.' },
  inseln: { name: 'Inselwelt', text: 'Jedes Volk hat seine eigene Insel. Angriff, Hilfe und neue Siedlungen brauchen Schiffe.' },
  winter: { name: 'Winterland', text: 'Flussland unter Schnee mit weniger Beeren.' },
};
export const GROESSEN = { klein: { name: 'Klein', f: 0.75 }, mittel: { name: 'Mittel', f: 0.88 }, gross: { name: 'Groß', f: 1 } };
export const HIRSCHE = { keine: { name: 'Keine', f: 0 }, wenige: { name: 'Wenige', f: 0.5 }, normal: { name: 'Normal', f: 1 }, viele: { name: 'Viele', f: 1.8 } };
export const WOELFE = { keine: { name: 'Keine' }, normal: { name: 'Nur an Schätzen' }, rudel: { name: 'Auch wilde Rudel' } };
export const KATASTROPHEN = { unwetter: { name: 'Unwetter' }, krankheit: { name: 'Krankheit' }, meteorit: { name: 'Meteorit' } };
export const HAEUFIG = { selten: { name: 'Selten', min: 9 }, mittel: { name: 'Mittel', min: 6 }, oft: { name: 'Oft', min: 3 } };
export const SIEDLER = [3, 6, 10, 15], TRUPPEN = [0, 5, 10, 20], FRIEDEN = [0, 5, 10, 15, 20, 30];
export const KARTE = { land: 'fluss', groesse: 'gross', hirsche: 'normal', woelfe: 'normal', unwetter: false, krankheit: false, meteorit: false, haeufig: 'mittel', ereignisse: 'normal', siedler: 6, truppen: 0 };
/** Übernimmt nur gültige Werte aus neu */
export function karte(alt, neu) {
  const r = { ...alt }, aus = (k, L) => { if (typeof neu[k] === 'string' && Object.hasOwn(L, neu[k])) r[k] = neu[k]; };
  aus('land', LANDE); aus('groesse', GROESSEN); aus('hirsche', HIRSCHE); aus('woelfe', WOELFE); aus('haeufig', HAEUFIG); aus('ereignisse', HAEUFIGKEIT);
  for (const k in KATASTROPHEN) if (neu[k] != null) r[k] = neu[k] === true || neu[k] === 'true';
  if (SIEDLER.includes(+neu.siedler)) r.siedler = +neu.siedler; if (TRUPPEN.includes(+neu.truppen)) r.truppen = +neu.truppen; return r;
}
