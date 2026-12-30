// Schalter des Sandkastens für jedes Teilsystem der Wirtschaft. Außerhalb des Sandkastens gelten alle.
// Neue Teilsysteme hier eintragen: Grundeinstellung, Befehl, Regelsätze, Spielstände und Fenster lesen diese Liste.
export const SYSTEME = {
  buerger: ['Einwohner und Zufriedenheit', 'Hauptschalter: ohne ihn gibt es weder Einwohner noch Steuern, Rationen oder Stimmung.'],
  steuern: ['Steuern', 'Aus: Am Monatsende fließt nichts, und die Steuer drückt nicht auf die Stimmung.', 'buerger'],
  verpflegung: ['Rationen und Hunger', 'Aus: Die Einwohner brauchen keine Nahrung.', 'buerger'],
  ansprueche: ['Ansprüche der Schichten', 'Aus: Häuser steigen ohne Dienste und Waren auf, unerfüllte Wünsche stören niemanden.', 'buerger'],
  reichweite: ['Öffentliche Gebäude haben eine Reichweite', 'Aus: Jedes Gebäude versorgt die ganze Stadt.', 'buerger'],
  reiz: ['Schönheit, Belastung und Besucher', '', 'buerger'],
  ereignisse: ['Brände, Aufstände und Feste', '', 'buerger'],
  unterhalt: ['Unterhalt der Gebäude', 'Aus: Betrieb und Verwaltung kosten keine Münzen.'],
  belastung: ['Erschöpfung und Streiks', 'Aus: Überstunden ermüden niemanden, und kein Betrieb streikt.'],
  unfaelle: ['Arbeitsunfälle', 'Aus: Niemand verletzt sich bei der Arbeit.'],
  wassernetz: ['Wasserbedarf', 'Aus: Betriebe und Häuser haben immer Wasser.'],
  stromnetz: ['Strombedarf', 'Aus: Betriebe laufen ohne Kraftwerk.'],
  karren: ['Karren bringen die Waren', 'Aus: Waren sind sofort im Lager und im Betrieb.'],
  lagerplatz: ['Begrenzter Lagerplatz', 'Aus: Jede Ware passt in beliebiger Menge ins Lager.'],
  lagerorte: ['Jedes Lager hat seinen eigenen Bestand', 'Aus: Alle Lager eines Volkes teilen sich einen Bestand.'],
  baustoffe: ['Bauen braucht Steine, Bretter und Ziegel', 'Aus: Gebäude und Ausbau kosten nur Holz, Münzen und Nahrung.'],
  kurse: ['Schwankende Preise', 'Aus: Am Markt gilt immer der Grundpreis.'],
  seehandel: ['Seehandel mit Übersee', ''],
  verfall: ['Erlegtes Wild verdirbt', 'Aus: Ein erlegtes Tier bleibt liegen, bis alles geborgen ist.'],
  ruestung: ['Truppen brauchen Ausrüstung und Einwohner', ''],
};
/** Grundeinstellung: alles an */
export const AN = Object.fromEntries(Object.keys(SYSTEME).map((k) => [k, true]));
/** Gilt ein System? Hängt es an einem anderen, muss auch dieses an sein. */
export const gilt = (s, k) => !s.sb || (s.sb[k] !== false && (!SYSTEME[k][2] || gilt(s, SYSTEME[k][2])));
