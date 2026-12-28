// Spielmodi als reine Regelsätze. Jede Partie mischt BASE, den Modus und die Einstellungen aus dem Menü.
import * as Mh from './mathe.js';
import { KARTE } from './karten.js';
export const STARTS = {
  standard: { name: 'Standard', food: 300, wood: 300, coin: 100, ships: 0 },
  schnell: { name: 'Erhöht', food: 900, wood: 900, coin: 500, ships: 2 },
  reich: { name: 'Reichlich', food: 1200, wood: 1200, coin: 1000, ships: 2 },
  gewaltig: { name: 'Gewaltig', food: 15000, wood: 15000, coin: 15000, ships: 5 },
};

/* win: tc = letztes Stadtzentrum, all = völlige Vernichtung, regent = Tod des Regenten, none = nur Missionsziele
   treaty, time, hill in Minuten; score in Punkten; 0 schaltet die Regel ab */
export const BASE = {
  win: 'tc', mono: true, ships: true, treaty: 0, time: 0, score: 0, hill: 0, startAge: 0, endAge: 4, shipTime: 25, gather: 1, train: 1, build: 1,
  milCost: 1, milDmg: 1, diplo: false, popStart: 0, wagons: 0, packages: false, handicap: 1, bare: [], map: null,
  ...KARTE, orte: null, // orte[i]: Startpunkt von Spieler i
};

export const MODES = {
  supremacy: { name: 'Vorherrschaft', text: 'Der klassische Modus: Kolonie aufbauen, Zeitalter durchlaufen, siegen durch Eroberung oder Handelsmonopol.', start: 'standard', rules: {} },
  deathmatch: { name: 'Deathmatch', text: 'Gewaltige Vorräte, volle Bevölkerungsgrenze, doppeltes Bautempo. Erst die völlige Vernichtung entscheidet.', start: 'gewaltig', rules: { win: 'all', mono: false, startAge: 1, popStart: 200, train: 0.6, build: 2 } },
  treaty: { name: 'Vertrag', text: 'Zu Beginn herrscht Waffenstillstand. Niemand kann angreifen oder fremdes Gebiet betreten, bis der Vertrag abläuft.', start: 'reich', rules: { treaty: 10 } },
  empire: { name: 'Imperiumskrieg', text: 'Beginn in der Handelszeit mit Bauwagen, mehr Vorräten und schnellen Lieferungen. Die ersten Gefechte folgen bald.', start: 'schnell', rules: { startAge: 1, wagons: 3, shipTime: 10, gather: 1.15, train: 0.85 } },
  tycoon: { name: 'Wirtschaftsmogul', text: 'Wer zuerst die nötige Wirtschaftspunktzahl erreicht, gewinnt. Truppen sind teuer und schwach, dafür gibt es Handelspakete am Markt.', start: 'standard', rules: { score: 5000, time: 45, mono: false, milCost: 1.6, milDmg: 0.65, packages: true } },
  hill: { name: 'König des Hügels', text: 'In der Kartenmitte steht eine Festung. Nehmt sie ein und haltet sie, bis Eure Uhr abgelaufen ist.', start: 'standard', rules: { hill: 5, mono: false } },
  regicide: { name: 'Königsmord', text: 'Jede Seite hat einen Regenten. Fällt er, ist die Partie für sie verloren. Verlorene Stadtzentren allein entscheiden nichts.', start: 'standard', rules: { win: 'regent', mono: false } },
  independence: { name: 'Unabhängigkeit', text: 'Keine Heimatstadt, keine Lieferungen, keine Erfahrung. Dafür sammeln alle Siedler 20 % schneller.', start: 'schnell', rules: { ships: false, gather: 1.2 } },
  diplomacy: { name: 'Diplomatie', text: 'Bündnisse entstehen und zerbrechen im Spiel. Schickt Tribut, schließt Pakte, begeht Verrat. Jeder darf höchstens einen Verbündeten haben.', start: 'standard', min: 3, rules: { diplo: true, mono: false } },
  sandbox: { name: 'Sandbox', text: 'Offene Welt ohne Sieg und Niederlage.', start: 'reich', hide: true, rules: { win: 'none', mono: false, diplo: true, sandbox: true, sub: 'creative' } },
};

// Handelspakete im Modus Wirtschaftsmogul, mehrfach käuflich zu steigendem Preis
export const PACKS = [
  { id: 'farm', icon: 'food', name: 'Landwirtschaftspaket', text: 'Nahrung wird 10 % schneller gesammelt.', cost: { wood: 300, coin: 300 }, mods: { food: 1.1 } },
  { id: 'forst', icon: 'wood', name: 'Forstpaket', text: 'Holz wird 10 % schneller geschlagen.', cost: { food: 300, coin: 300 }, mods: { wood: 1.1 } },
  { id: 'berg', icon: 'coin', name: 'Bergbaupaket', text: 'Münzen werden 10 % schneller gewonnen.', cost: { food: 300, wood: 300 }, mods: { coin: 1.1 } },
];
export const MILESTONES = [500, 1500, 3000]; // Punkte, die je eine Lieferung freischalten
export const TRUCE = 30; // Schonfrist in Sekunden nach einem Bündnisbruch
export const packCost = (p, i) => Object.fromEntries(Object.entries(PACKS[i].cost).map(([r, v]) => [r, Math.round(v * Mh.hoch(1.45, p.packs[PACKS[i].id] || 0))]));
