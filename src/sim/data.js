// Spielwerte. Alles, was sich balancieren lässt, steht hier.
import { NEU, ALTE, BURG } from './bau.js';
export const N = 160; // Kartengröße in Feldern
export const DT = 1 / 20; // fester Simulationsschritt
export const RES = ['food', 'wood', 'coin'];
export const RES_NAME = { food: 'Nahrung', wood: 'Holz', coin: 'Münzen', xp: 'Erfahrung' };
export const NEUTRAL = 8; // Besitzer 0 bis 3 sind Spieler
export const MAX_POP = 200;
export const COLORS = ['#2458b8', '#b3261e', '#1f8a4c', '#d39a12', '#6d3fa8', '#17909c', '#c9622a', '#d8d2c4']; // Grundfarben der Seiten

export const AGES = [
  { name: 'Entdeckerzeit', short: 'I', cost: {}, time: 0 },
  { name: 'Handelszeit', short: 'II', cost: { food: 800 }, time: 60 },
  { name: 'Festungszeit', short: 'III', cost: { food: 1200, coin: 1000 }, time: 75 },
  { name: 'Industriezeit', short: 'IV', cost: { food: 2000, coin: 1500 }, time: 90 },
  { name: 'Kaiserzeit', short: 'V', cost: { food: 3500, coin: 3500 }, time: 100 },
];

// Ratgeber: Auswahl beim Aufstieg in das jeweilige Zeitalter
export const POLITICIANS = [
  null,
  [
    { id: 'gouverneur', name: 'Der Gouverneur', text: '400 Holz', give: { wood: 400 } },
    { id: 'quartier', name: 'Die Quartiermeisterin', text: '4 Siedler', units: { settler: 4 } },
  ],
  [
    { id: 'oberst', name: 'Der Oberst', text: '7 Musketiere', units: { musketeer: 7 } },
    { id: 'bankier', name: 'Die Bankierin', text: '900 Münzen', give: { coin: 900 } },
  ],
  [
    { id: 'marschall', name: 'Der Marschall', text: '6 Husaren', units: { hussar: 6 } },
    { id: 'ingenieur', name: 'Die Ingenieurin', text: '2 Feldgeschütze', units: { falconet: 2 } },
  ],
  [
    { id: 'kanzler', name: 'Die Kanzlerin', text: 'Alle Sammelraten +25 %', mods: { food: 1.25, wood: 1.25, coin: 1.25 } },
    { id: 'general', name: 'Der General', text: 'Militär: +15 % Schaden', dmg: 1.15 },
  ],
];

export const CIVS = {
  albion: {
    name: 'Albion', leader: 'Königin Maud', text: 'Seefahrer und Forstleute. Holz wird 15 % schneller geschlagen, Häuser kosten 20 % weniger.',
    gather: { wood: 1.15 }, cost: { house: 0.8 }, roof: 0x8a3b26, plaster: 0xe2d3b0,
  },
  nordmark: {
    name: 'Nordmark', leader: 'Kurfürst Albrecht', text: 'Gedrillte Linien. Infanterie hat 12 % mehr Trefferpunkte und wird 10 % schneller ausgebildet.',
    hp: { inf: 1.12 }, train: { inf: 0.9 }, roof: 0x59636b, plaster: 0xd9cdb8,
  },
  sahran: {
    name: 'Sahran', leader: 'Sultanin Yasemin', text: 'Meister der Geschütze. Artillerie kostet 20 % weniger, Siedler werden 15 % schneller ausgebildet.',
    cost: { falconet: 0.8, mortar: 0.8 }, train: { civil: 0.85 }, roof: 0xb5683a, plaster: 0xeadfc6,
  },
};

const ranged = (dmg, range, cd, mult = {}, x = {}) => ({ type: 'ranged', dmg, range, cd, mult, ...x });
const melee = (dmg, cd, mult = {}, x = {}) => ({ type: 'melee', dmg, range: 0.9, cd, mult, ...x });
const siege = (dmg, range, cd, x = {}) => ({ type: 'siege', dmg, range, cd, mult: {}, ...x });

export const UNITS = {
  settler: {
    name: 'Siedler', desc: 'Sammelt Rohstoffe und errichtet Gebäude.', tags: ['civil'],
    cost: { food: 100 }, pop: 1, time: 22, hp: 150, speed: 3.4, los: 11, armor: {}, age: 0,
    m: melee(7, 1.5), s: siege(6, 0.9, 3),
  },
  explorer: {
    name: 'Kundschafter', desc: 'Held. Erkundet die Karte und birgt Schätze. Kehrt nach einer Niederlage zurück.', tags: ['hero', 'inf'],
    cost: {}, pop: 0, time: 1, hp: 420, speed: 4.2, los: 16, armor: { ranged: 0.2 }, age: 9,
    r: ranged(18, 11, 2, { guardian: 2.5 }), m: melee(16, 1.5, { guardian: 2 }), s: siege(10, 0.9, 3),
  },
  musketeer: {
    name: 'Musketier', desc: 'Vielseitige Linieninfanterie. Das Bajonett ist stark gegen Reiterei.', tags: ['inf', 'heavy', 'shooter'],
    cost: { food: 75, coin: 25 }, pop: 1, time: 28, hp: 160, speed: 3.3, los: 14, armor: { melee: 0.2 }, age: 1,
    r: ranged(23, 11, 3), m: melee(14, 1.5, { cav: 3 }), s: siege(22, 5, 3),
  },
  pikeman: {
    name: 'Pikenier', desc: 'Günstiger Nahkämpfer. Sehr stark gegen Reiterei und Gebäude.', tags: ['inf', 'heavy'],
    cost: { food: 40, wood: 40 }, pop: 1, time: 24, hp: 130, speed: 3.9, los: 12, armor: { melee: 0.1 }, age: 1,
    m: melee(10, 1.5, { cav: 4.5 }, { range: 1.3 }), s: siege(34, 0.9, 3),
  },
  skirmisher: {
    name: 'Plänkler', desc: 'Leichte Infanterie mit großer Reichweite. Stark gegen schwere Infanterie.', tags: ['inf', 'light', 'shooter'],
    cost: { food: 50, coin: 65 }, pop: 1, time: 28, hp: 120, speed: 3.6, los: 17, armor: { ranged: 0.3 }, age: 2,
    r: ranged(16, 15, 2.6, { heavy: 2, lightcav: 2, cav: 0.6 }), m: melee(6, 1.5), s: siege(14, 4, 3),
  },
  crossbow: {
    name: 'Armbrustschütze', desc: 'Günstiger, leiser Schütze ohne Münzbedarf. Früher Konter gegen schwere Infanterie, schwach gegen Reiterei.', tags: ['inf', 'light', 'shooter'],
    cost: { food: 40, wood: 40 }, pop: 1, time: 25, hp: 110, speed: 3.6, los: 15, armor: { ranged: 0.2 }, age: 1,
    r: ranged(16, 14, 2.7, { heavy: 1.9, lightcav: 1.8, cav: 0.6 }, { quiet: true }), m: melee(6, 1.5), s: siege(12, 4, 3, { quiet: true }),
  },
  grenadier: {
    name: 'Grenadier', desc: 'Wirft Granaten mit Flächenschaden. Stark gegen dichte Infanterie und Gebäude, kurze Reichweite.', tags: ['inf', 'heavy'],
    cost: { food: 100, coin: 70 }, pop: 2, time: 34, hp: 270, speed: 3.3, los: 13, armor: { ranged: 0.1 }, age: 2,
    r: ranged(26, 9, 3.2, { cav: 0.6, lightcav: 0.6 }, { proj: 'grenade', aoe: 1.7 }), m: melee(12, 1.5, { cav: 1.5 }), s: siege(62, 8, 3.2, { proj: 'grenade', aoe: 1 }),
  },
  medic: {
    name: 'Feldscher', desc: 'Heilt verwundete Truppen und Siedler in der Nähe, besonders schnell außerhalb des Gefechts. Kämpft nicht.', tags: ['inf', 'medic'],
    cost: { food: 120, coin: 40 }, pop: 1, time: 28, hp: 130, speed: 3.6, los: 13, armor: { ranged: 0.2 }, age: 1,
  },
  hussar: {
    name: 'Husar', desc: 'Schnelle schwere Reiterei. Überrennt Plänkler und Geschütze.', tags: ['cav'],
    cost: { food: 120, coin: 80 }, pop: 2, time: 34, hp: 330, speed: 6, los: 14, armor: { ranged: 0.2 }, age: 1,
    m: melee(30, 1.5, { artillery: 2, light: 1.3 }), s: siege(20, 0.9, 3),
  },
  dragoon: {
    name: 'Dragoner', desc: 'Berittene Schützen. Stark gegen schwere Reiterei.', tags: ['lightcav', 'shooter'],
    cost: { food: 90, coin: 90 }, pop: 2, time: 34, hp: 210, speed: 5.8, los: 15, armor: { ranged: 0.2 }, age: 2,
    r: ranged(23, 12, 3, { cav: 3, artillery: 1.5, inf: 0.6 }), s: siege(14, 5, 3),
  },
  falconet: {
    name: 'Feldgeschütz', desc: 'Leichte Kanone mit Flächenschaden. Verheerend gegen Infanterie, hilflos gegen Reiterei.', tags: ['artillery'],
    cost: { wood: 100, coin: 350 }, pop: 5, time: 45, hp: 220, speed: 2.4, los: 24, armor: { ranged: 0.75 }, age: 2,
    r: ranged(95, 22, 4.5, { cav: 0.4, lightcav: 0.4 }, { proj: 'ball', aoe: 2.2, deploy: 1.6 }),
    s: siege(110, 20, 4.5, { proj: 'ball', aoe: 1, deploy: 1.6 }),
  },
  mortar: {
    name: 'Mörser', desc: 'Belagerungsgeschütz mit steiler Flugbahn. Trifft nur Gebäude.', tags: ['artillery'],
    cost: { wood: 150, coin: 400 }, pop: 4, time: 50, hp: 220, speed: 2.2, los: 28, armor: { ranged: 0.75 }, age: 3,
    s: siege(330, 30, 5.5, { proj: 'shell', aoe: 2, deploy: 2, min: 5 }),
  },
  handelsschiff: {
    name: 'Handelsschiff', desc: 'Fährt selbsttätig auf Euren Handelsrouten nach Übersee, bringt Waren hin und holt andere. Unbewaffnet.', tags: ['civil', 'schiff'],
    cost: { wood: 160, coin: 60 }, pop: 1, time: 40, hp: 650, speed: 3.6, los: 14, armor: { ranged: 0.55, melee: 0.9 }, age: 1, see: 1, laden: 60, wende: 0.045,
  },
  transporter: {
    name: 'Transportschiff', desc: 'Bringt bis zu 20 Leute über das Meer. Wählt Einheiten und klickt mit rechts auf das Schiff, danach mit rechts an Land. Reiter brauchen zwei Plätze, Geschütze vier. Unbewaffnet.', tags: ['schiff', 'civil'],
    cost: { wood: 180, coin: 40 }, pop: 1, time: 36, hp: 900, speed: 3.9, los: 16, armor: { ranged: 0.6, melee: 0.9 }, age: 1, see: 1, traegt: 20, wende: 0.045,
  },
  fregatte: {
    name: 'Fregatte', desc: 'Schnelles Kriegsschiff mit Breitseiten. Schützt Eure Handelsschiffe, bringt fremde auf und beschießt die Küste. Zwei Fregatten halten Freibeuter fern.', tags: ['schiff'],
    cost: { wood: 260, coin: 200 }, pop: 3, time: 55, hp: 1500, speed: 4.2, los: 20, armor: { ranged: 0.7, melee: 0.9 }, age: 2, see: 1, wende: 0.04,
    r: ranged(80, 15, 4, { schiff: 1.7, cav: 0.5, lightcav: 0.5 }, { proj: 'ball', aoe: 1.4 }), s: siege(110, 15, 4, { proj: 'ball', aoe: 1 }),
  },
  regent: {
    name: 'Regent', desc: 'Oberhaupt der Kolonie. Kämpft nicht. Fällt der Regent, ist die Partie verloren. Im Stadtzentrum ist er am sichersten.', tags: ['civil', 'royal'],
    cost: {}, pop: 0, time: 1, hp: 700, speed: 3.5, los: 12, armor: { ranged: 0.3, melee: 0.3 }, age: 9,
  },
  wagon: {
    name: 'Bauwagen', desc: 'Errichtet einmalig ein Gebäude ohne Kosten und ohne Siedler.', tags: ['civil', 'wagon'],
    cost: {}, pop: 0, time: 1, hp: 450, speed: 3, los: 10, armor: { ranged: 0.3 }, age: 9,
  },
  wolf: {
    name: 'Wolf', desc: 'Bewacht einen Schatz.', tags: ['guardian'], cost: {}, pop: 0, time: 1, hp: 90, speed: 4.6, los: 7, armor: {}, age: 9,
    m: melee(7, 1.4),
  },
  outlaw: {
    name: 'Räuber', desc: 'Bewacht einen Schatz.', tags: ['guardian'], cost: {}, pop: 0, time: 1, hp: 130, speed: 3.3, los: 9, armor: {}, age: 9,
    r: ranged(9, 8, 3), m: melee(7, 1.5),
  },
};

for (const t in UNITS) UNITS[t].mounted = UNITS[t].tags.some((g) => g === 'cav' || g === 'lightcav');

export const BUILDINGS = {
  towncenter: {
    name: 'Stadtzentrum', desc: 'Bildet Siedler aus und ermöglicht den Aufstieg in das nächste Zeitalter.', size: 5, h: 5.4, hold: 15,
    cost: { wood: 600 }, time: 90, hp: 3600, los: 20, pop: 10, age: 2, limit: 2, trains: ['settler', 'medic'],
    atk: { type: 'ranged', dmg: 32, range: 15, cd: 2, mult: { cav: 1.2 } }, techs: [],
  },
  house: { name: 'Wohnhaus', desc: 'Bietet Platz für 10 weitere Bewohner.', size: 3, h: 3, cost: { wood: 100 }, time: 14, hp: 900, los: 7, pop: 10, age: 0 },
  market: {
    name: 'Markt', desc: 'Erforscht Wirtschaftstechniken und tauscht Rohstoffe.', size: 4, h: 3, cost: { wood: 100 }, time: 18, hp: 1200, los: 8, age: 0,
    techs: ['hunt', 'axe', 'pan', 'plow', 'saw', 'amalgam'], trade: true,
  },
  barracks: {
    name: 'Kaserne', desc: 'Bildet Infanterie aus.', size: 4, h: 3.6, cost: { wood: 200 }, time: 28, hp: 1800, los: 9, age: 1,
    trains: ['musketeer', 'pikeman', 'crossbow', 'skirmisher', 'grenadier'], techs: ['veteran', 'guard', 'imperial'],
  },
  stable: { name: 'Reiterhof', desc: 'Bildet Reiterei aus.', size: 4, h: 3.2, cost: { wood: 200 }, time: 28, hp: 1700, los: 9, age: 1, trains: ['hussar', 'dragoon'] },
  tower: {
    name: 'Wachturm', desc: 'Beschießt Feinde in der Umgebung.', size: 2, h: 4.8, hold: 6, cost: { wood: 250 }, time: 30, hp: 1500, los: 18, age: 1, limit: 7,
    atk: { type: 'ranged', dmg: 36, range: 16, cd: 2.2, mult: { cav: 1.2 } },
  },
  mill: { name: 'Mühle', desc: 'Großes Feld für bis zu 10 Siedler, das jedes Jahr neu trägt.', size: 4, h: 4.4, cost: { wood: 400 }, time: 30, hp: 1200, los: 8, age: 1, gather: 'food', feld: [10, 5] },
  foundry: { name: 'Geschützgießerei', desc: 'Fertigt Artillerie.', size: 4, h: 3.4, cost: { wood: 300 }, time: 34, hp: 1800, los: 9, age: 2, trains: ['falconet', 'mortar'] },
  post: {
    name: 'Handelsposten', desc: 'Nur auf Handelsplätzen. Liefert laufend Erfahrung oder Rohstoffe. Drei von vier Plätzen ermöglichen ab der Festungszeit das Handelsmonopol.', size: 3, h: 3.2,
    cost: { wood: 150 }, time: 25, hp: 1500, los: 14, age: 0, post: true,
  },
  // Mauern belegen einzelne Felder, Tore entstehen nur durch Umwandlung
  wall: { name: 'Mauer', desc: 'Hält Feinde auf. Mit gedrückter Maustaste als Linie ziehen.', size: 1, h: 1.4, cost: { wood: 5 }, time: 3, hp: 1200, los: 3, age: 0, wall: true },
  gate: { name: 'Tor', desc: 'Öffnet sich für eigene Einheiten und bleibt Feinden verschlossen.', size: 1, h: 2.4, cost: { wood: 30 }, time: 1, hp: 2600, los: 5, age: 0, wall: true },
  plantation: { name: 'Plantage', desc: 'Bringt mit bis zu 10 Siedlern Münzen von einem eigenen Feld.', size: 4, h: 3, cost: { wood: 600 }, time: 34, hp: 1200, los: 8, age: 2, gather: 'coin', feld: [10, 5] },
};
Object.assign(BUILDINGS, BURG);
for (const k in ALTE) BUILDINGS[k].kat = ALTE[k];
Object.assign(BUILDINGS, NEU);
export const POST_RATE = { xp: 1, food: 1.7, wood: 1.5, coin: 1.5 }; // pro Sekunde
export const MONO = { need: 3, time: 300, age: 2 }; // Handelsmonopol: so viele Posten so lange halten
export const HEAL = { range: 7, seek: 14, calm: 9, fight: 3 }; // Lebenspunkte pro Sekunde
export const GATE_COST = { wood: 30 };
export const BUILD_ORDER = ['house', 'market', 'barracks', 'stable', 'tower', 'mill', 'foundry', 'plantation', 'towncenter', 'wall', 'niedermauer', 'burgmauer', 'hochmauer', 'graben', 'post', ...Object.keys(NEU)];

// rate: Einheiten pro Sekunde und Siedler
export const RESOURCES = {
  tree: { name: 'Baum', res: 'wood', amount: 220, rate: 0.75, anim: 'chop', r: 0.4 },
  berry: { name: 'Beerenstrauch', res: 'food', amount: 500, rate: 0.95, anim: 'gather', r: 0.5 },
  deer: { name: 'Hirsch', res: 'food', amount: 400, rate: 1.15, anim: 'gather', r: 0.4 },
  mine: { name: 'Silbermine', res: 'coin', amount: 4000, rate: 0.85, anim: 'mine', r: 1 },
  crate: { name: 'Vorratskiste', res: 'food', amount: 100, rate: 7, anim: 'gather', r: 0.4 },
};
export const FARM_RATE = { food: 0.8, coin: 0.65 };

export const TECHS = {
  hunt: { name: 'Jagdhunde', text: 'Nahrung wird 12 % schneller gesammelt.', cost: { wood: 80, coin: 60 }, time: 25, age: 0, mods: { food: 1.12 } },
  axe: { name: 'Stahläxte', text: 'Holz wird 12 % schneller geschlagen.', cost: { food: 80, coin: 60 }, time: 25, age: 0, mods: { wood: 1.12 } },
  pan: { name: 'Schürfpfannen', text: 'Münzen werden 12 % schneller gewonnen.', cost: { food: 90, wood: 90 }, time: 25, age: 0, mods: { coin: 1.12 } },
  plow: { name: 'Räderpflug', text: 'Nahrung wird 20 % schneller gesammelt.', cost: { wood: 220, coin: 180 }, time: 35, age: 2, need: 'hunt', mods: { food: 1.2 } },
  saw: { name: 'Sägewerk', text: 'Holz wird 20 % schneller geschlagen.', cost: { food: 220, coin: 180 }, time: 35, age: 2, need: 'axe', mods: { wood: 1.2 } },
  amalgam: { name: 'Amalgamverfahren', text: 'Münzen werden 20 % schneller gewonnen.', cost: { food: 240, wood: 220 }, time: 35, age: 2, need: 'pan', mods: { coin: 1.2 } },
  veteran: { name: 'Veteranen', text: 'Militär: +20 % Trefferpunkte und Schaden.', cost: { wood: 250, coin: 250 }, time: 35, age: 2, hp: 1.2, dmg: 1.2, tier: 1 },
  guard: { name: 'Garderegimenter', text: 'Militär: +25 % Trefferpunkte und Schaden.', cost: { wood: 700, coin: 700 }, time: 45, age: 3, need: 'veteran', hp: 1.25, dmg: 1.25, tier: 2 },
  imperial: { name: 'Kaiserliche Truppen', text: 'Militär: +30 % Trefferpunkte und Schaden.', cost: { wood: 1300, coin: 1300 }, time: 55, age: 4, need: 'guard', hp: 1.3, dmg: 1.3, tier: 3 },
};

// Lieferungen aus der Heimatstadt. uses: 0 = unbegrenzt
export const CARDS = {
  settlers3: { name: '3 Siedler', age: 0, uses: 1, units: { settler: 3 }, kind: 'eco' },
  wood300: { name: '300 Holz', age: 0, uses: 1, give: { wood: 300 }, kind: 'supply' },
  food300: { name: '300 Nahrung', age: 0, uses: 1, give: { food: 300 }, kind: 'supply' },
  coin300: { name: '300 Münzen', age: 0, uses: 1, give: { coin: 300 }, kind: 'supply' },
  medic2: { name: '2 Feldscher', age: 1, uses: 1, units: { medic: 2 }, kind: 'army' },
  settlers5: { name: '5 Siedler', age: 1, uses: 1, units: { settler: 5 }, kind: 'eco' },
  wood700: { name: '700 Holz', age: 1, uses: 1, give: { wood: 700 }, kind: 'supply' },
  coin700: { name: '700 Münzen', age: 1, uses: 1, give: { coin: 700 }, kind: 'supply' },
  musk6: { name: '6 Musketiere', age: 1, uses: 1, units: { musketeer: 6 }, kind: 'army' },
  huss4: { name: '4 Husaren', age: 1, uses: 1, units: { hussar: 4 }, kind: 'army' },
  drill: { name: 'Exerzierplatz', text: 'Militär wird 25 % schneller ausgebildet', age: 1, uses: 1, train: 0.75, kind: 'tech' },
  skirm8: { name: '8 Plänkler', age: 2, uses: 1, units: { skirmisher: 8 }, kind: 'army' },
  falc2: { name: '2 Feldgeschütze', age: 2, uses: 1, units: { falconet: 2 }, kind: 'army' },
  food1000: { name: '1000 Nahrung', age: 2, uses: 1, give: { food: 1000 }, kind: 'supply' },
  gren5: { name: '5 Grenadiere', age: 2, uses: 1, units: { grenadier: 5 }, kind: 'army' },
  walls: { name: 'Festungsbau', text: 'Gebäude: +35 % Trefferpunkte', age: 2, uses: 1, bhp: 1.35, kind: 'tech' },
  drag5: { name: '5 Dragoner', age: 3, uses: 0, units: { dragoon: 5 }, kind: 'army' },
  musk10: { name: '10 Musketiere', age: 3, uses: 0, units: { musketeer: 10 }, kind: 'army' },
};
export const SHIP_TIME = 25;
// Einquartierung: Zusatzschaden je Schuss und Heilung pro Sekunde
export const GARRISON = { civil: 4, inf: 8, heal: 4 };
export const canHide = (def) => !def.see && !def.tags.includes('wagon') && (def.tags.includes('civil') || def.tags.includes('inf'));

// Spielweise des gegnerischen Anführers. w: Gewichtung der Truppen
export const TRAITS = {
  albion: { name: 'die Händlerin', posts: 4, first: 1.15, cap: 1.08, walls: true, w: { musketeer: 1.3 }, say: ['Der Handel dieses Landes gehört mir.', 'Genug verhandelt. Meine Regimenter marschieren!', 'Drei Handelsplätze! Bald gehört mir das Monopol.'] },
  nordmark: { name: 'der Feldherr', posts: 2, first: 0.8, cap: 0.95, walls: false, w: { musketeer: 1.2, pikeman: 1.6, hussar: 1.4, grenadier: 1.4 }, say: ['Ich verhandle nicht. Rüstet Euch!', 'Vorwärts! Kein Schritt zurück!', 'Eure Kaufleute zahlen nun Zoll an mich.'] },
  sahran: { name: 'die Belagerin', posts: 3, first: 1, cap: 1, walls: true, w: { falconet: 2.2, mortar: 2.2, dragoon: 1.4, crossbow: 1.3 }, say: ['Mauern sind nur Steine, die noch fallen müssen.', 'Bringt die Geschütze nach vorn!', 'Die Handelswege gehorchen nun mir.'] },
};

/* Computergegner spielen nach den Regeln des Menschen. gather: Sammeltempo, nie über 1 · first: frühester Angriff in Sekunden · wave, wuchs: Stärke der ersten Welle und Zuwachs · schub: höchstens so viel davon zieht wirklich los · heer: Größe des stehenden Heeres · pause: Sekunden zwischen zwei Wellen · cap: Anteil der angestrebten Siedler */
export const LEVELS = {
  easy: { name: 'Leicht', gather: 0.7, first: 900, wave: 6, wuchs: 2, schub: 1.2, heer: 0.4, pause: 300, cap: 0.6, streif: false },
  normal: { name: 'Mittel', gather: 0.9, first: 600, wave: 8, wuchs: 3, schub: 1.35, heer: 0.7, pause: 240, cap: 0.8, walls: true },
  hard: { name: 'Schwer', gather: 1, first: 360, wave: 12, wuchs: 4, schub: 2, heer: 1.4, pause: 130, cap: 1, walls: true },
};

export const costText = (c) => RES.filter((r) => c[r]).map((r) => `${c[r]} ${RES_NAME[r]}`).join(', ');
