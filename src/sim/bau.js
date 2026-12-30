// Register aller Wirtschafts- und Stadtgebäude: Waren, Kategorien, Ketten, Ausbaustufen. Nur Daten, keine Spiellogik.
// Ein neues Gebäude braucht hier eine Zeile, alles Weitere (Baumenü, Logistik, Gegner, Prüfung) liest diese Tabelle.

/** Waren: Name, Grundpreis in Münzen, Bedarf je Einwohner und Minute, ab welchem Zeitalter die Stadt danach verlangt */
export const WAREN = {
  grain: { name: 'Getreide', preis: 3 },
  flour: { name: 'Mehl', preis: 6 },
  bread: { name: 'Brot', preis: 11, bedarf: 0.1, ab: 1 },
  stone: { name: 'Stein', preis: 4 },
  planks: { name: 'Bretter', preis: 5 },
  furniture: { name: 'Möbel', preis: 16, bedarf: 0.04, ab: 1 },
  wool: { name: 'Wolle', preis: 4 },
  yarn: { name: 'Garn', preis: 8 },
  cloth: { name: 'Stoff', preis: 13 },
  clothes: { name: 'Kleidung', preis: 21, bedarf: 0.05, ab: 1 },
  beer: { name: 'Bier', preis: 9, bedarf: 0.06, ab: 2 },
  ore: { name: 'Eisenerz', preis: 5 },
  coal: { name: 'Kohle', preis: 5 },
  iron: { name: 'Eisen', preis: 14 },
  tools: { name: 'Werkzeug', preis: 24, bedarf: 0.02, ab: 2 },
  steel: { name: 'Stahl', preis: 30 },
  machines: { name: 'Maschinen', preis: 70 },
  oil: { name: 'Erdöl', preis: 9 },
  fuel: { name: 'Treibstoff', preis: 20 },
  cars: { name: 'Automobile', preis: 190, bedarf: 0.006, ab: 4 },
  clay: { name: 'Lehm', preis: 3 },
  bricks: { name: 'Ziegel', preis: 7 },
  sand: { name: 'Sand', preis: 3 },
  glass: { name: 'Glas', preis: 13 },
  milk: { name: 'Milch', preis: 4 },
  cheese: { name: 'Käse', preis: 10, bedarf: 0.05, ab: 1 },
  grapes: { name: 'Trauben', preis: 4 },
  wine: { name: 'Wein', preis: 15, bedarf: 0.04, ab: 2 },
  jewelry: { name: 'Schmuck', preis: 60, bedarf: 0.01, ab: 2 },
  hops: { name: 'Hopfen', preis: 4 },
  cattle: { name: 'Vieh', preis: 12 },
  meat: { name: 'Fleisch', preis: 9, bedarf: 0.05, ab: 1 },
  smoked: { name: 'Räucherfleisch', preis: 15, bedarf: 0.03, ab: 1 },
  hides: { name: 'Tierhäute', preis: 5 },
  leather: { name: 'Leder', preis: 12, truppe: true },
  hemp: { name: 'Hanf', preis: 4 },
  ropes: { name: 'Seile', preis: 10, truppe: true },
  barrels: { name: 'Fässer', preis: 9 },
  paper: { name: 'Papier', preis: 7 },
  books: { name: 'Bücher', preis: 34, bedarf: 0.015, ab: 2 },
  // Ausrüstung (ruestung.js): Abnehmer sind die Truppen
  bows: { name: 'Armbrüste', preis: 10, truppe: true },
  pikes: { name: 'Piken', preis: 8, truppe: true },
  swords: { name: 'Säbel', preis: 16, truppe: true },
  armor: { name: 'Harnische', preis: 14, truppe: true },
  muskets: { name: 'Musketen', preis: 14, truppe: true },
  ammo: { name: 'Munition', preis: 3, truppe: true },
  uniforms: { name: 'Uniformen', preis: 8, truppe: true },
  horses: { name: 'Kriegspferde', preis: 34, truppe: true },
  saddles: { name: 'Sättel', preis: 22, truppe: true },
  cannons: { name: 'Geschützrohre', preis: 150, truppe: true },
};
export const WARE = Object.keys(WAREN);
/** Aussehen des Stapels je Ware (tools/blender/generate_lager.py) */
export const STAPEL = { food: 'nahrung', wood: 'holz', grain: 'korn', flour: 'mehl', bread: 'brot', stone: 'stein', planks: 'bretter', furniture: 'kiste', wool: 'wolle', yarn: 'stoff', cloth: 'stoff', clothes: 'stoff', beer: 'fass', ore: 'erz', coal: 'kohle', iron: 'barren', tools: 'kiste', steel: 'stahl', machines: 'kiste', oil: 'oel', fuel: 'oel', cars: 'kiste', clay: 'lehm', bricks: 'ziegel', sand: 'sand', glass: 'glas', milk: 'kanne', cheese: 'kaese', grapes: 'trauben', wine: 'fass', jewelry: 'truhe', bows: 'waffen', pikes: 'waffen', swords: 'waffen', armor: 'harnisch', muskets: 'waffen', ammo: 'kugeln', uniforms: 'stoff', horses: 'sattel', cannons: 'rohr', saddles: 'sattel', hops: 'hopfen', cattle: 'vieh', meat: 'fleisch', smoked: 'fleisch', hides: 'haut', leather: 'haut', hemp: 'hanf', ropes: 'seil', barrels: 'fass', paper: 'papier', books: 'buch' };
const ESSBAR = ['food', 'grain', 'flour', 'bread', 'beer', 'milk', 'cheese', 'grapes', 'wine', 'hops', 'meat', 'smoked'];

export const KATEGORIEN = {
  wohnen: 'Wohngebäude', land: 'Landwirtschaft', rohstoff: 'Rohstoffgewinnung', essen: 'Lebensmittel', handwerk: 'Handwerk',
  industrie: 'Industrie', energie: 'Energie', logistik: 'Logistik', handel: 'Handel', infra: 'Infrastruktur',
  militaer: 'Militär', wehr: 'Verteidigung', marine: 'Marine', bildung: 'Bildung', heil: 'Gesundheit',
  glaube: 'Religion', burg: 'Burg', amt: 'Verwaltung', spass: 'Unterhaltung', zier: 'Dekoration', monument: 'Monumente',
};

/** Kategorie der schon länger vorhandenen Gebäude */
export const ALTE = {
  towncenter: 'amt', house: 'wohnen', market: 'handel', post: 'handel', barracks: 'militaer', stable: 'militaer', foundry: 'militaer',
  tower: 'wehr', wall: 'wehr', gate: 'wehr', burgmauer: 'wehr', hochmauer: 'wehr', niedermauer: 'wehr', burgtor: 'wehr', mauerturm: 'wehr', rundturm: 'wehr', kanonenturm: 'wehr', treppe: 'wehr', graben: 'wehr', zugbruecke: 'wehr', mill: 'land', plantation: 'land',
};

/** Burgteile (Regeln in burg.js). gang: 1 = begehbar in Höhe des Wehrgangs, 2 = Treppe. nurAus: entsteht nur aus einem Mauerstück, steht nicht im Baumenü. */
export const BURG = {
  burgmauer: { name: 'Burgmauer', desc: 'Starke Steinmauer mit begehbarem Wehrgang. Mit gedrückter Maustaste als Linie ziehen.', size: 1, h: 2.4, cost: { wood: 4 }, waren: { stone: 2 }, time: 5, hp: 3600, los: 4, age: 2, wall: true, gang: 1 },
  hochmauer: { name: 'Hohe Burgmauer', desc: 'Höherer Wehrgang: Schützen treffen noch weiter und stehen besser gedeckt. Türme und Torhäuser wachsen mit. Mit gedrückter Maustaste als Linie ziehen.', size: 1, h: 3.2, cost: { wood: 6 }, waren: { stone: 4 }, time: 8, hp: 5400, los: 5, age: 2, wall: true, gang: 1 },
  niedermauer: { name: 'Niedrige Steinmauer', desc: 'Brusthohe Mauer aus Feldsteinen. Hält Feinde auf, und wer dicht dahinter steht, ist vor Schüssen gedeckt. Mit gedrückter Maustaste als Linie ziehen.', size: 1, h: 0.9, cost: { wood: 2 }, waren: { stone: 1 }, time: 3, hp: 1700, los: 3, age: 1, wall: true },
  burgtor: { name: 'Torhaus', desc: 'Fallgatter für eigene Einheiten, der Wehrgang läuft darüber hinweg.', size: 1, h: 2.8, cost: { wood: 40 }, waren: { stone: 6 }, time: 1, hp: 6400, los: 6, age: 2, wall: true, gang: 1, nurAus: true },
  mauerturm: { name: 'Mauerturm', desc: 'Turm in der Burgmauer: Schützen darauf treffen weiter und stehen besser gedeckt.', size: 1, h: 2.9, cost: { wood: 20 }, waren: { stone: 10 }, time: 1, hp: 6000, los: 9, age: 2, wall: true, gang: 1, nurAus: true },
  rundturm: { name: 'Rundturm', desc: 'Runder Mauerturm ohne schwache Ecken: hält Beschuss länger stand.', size: 1, h: 2.9, cost: { wood: 20 }, waren: { stone: 16 }, time: 1, hp: 9000, los: 9, age: 2, wall: true, gang: 1, nurAus: true },
  kanonenturm: { name: 'Kanonenturm', desc: 'Mauerturm mit Kanonen in den Scharten. Feuert selbsttätig auf Feinde.', size: 1, h: 2.9, cost: { wood: 60, coin: 200 }, waren: { stone: 12, iron: 4 }, time: 1, hp: 6500, los: 14, age: 3, wall: true, gang: 1, nurAus: true, atk: { type: 'siege', dmg: 60, range: 13, cd: 4, mult: { inf: 0.8 } } },
  treppe: { name: 'Steintreppe', desc: 'Führt Fußtruppen auf den Wehrgang. Ohne Treppe kommt niemand hinauf.', size: 1, h: 1.9, cost: { wood: 10 }, waren: { stone: 6 }, time: 8, hp: 1800, los: 3, age: 2, wall: true, gang: 2, nurAus: true },
  graben: { name: 'Burggraben', desc: 'Wassergraben vor der Mauer. Niemand kommt hindurch, Angreifer müssen ihn erst zuschütten. Mit gedrückter Maustaste als Linie ziehen.', size: 1, h: 0.4, cost: { wood: 4 }, time: 6, hp: 1100, los: 2, age: 2, wall: true, grab: true },
  zugbruecke: { name: 'Zugbrücke', desc: 'Führt über den Burggraben. Senkt sich für eigene Einheiten und bleibt vor Feinden hochgezogen.', size: 1, h: 2, cost: { wood: 60 }, time: 1, hp: 2600, los: 5, age: 2, wall: true, grab: true, nurAus: true },
};

// jobs: Arbeitsplätze für Siedler · ein/aus: Waren je Durchgang · t: Sekunden je Durchgang bei voller Belegschaft
// wasser/strom: Verbrauch · gibt: Versorgung und Wirkung · kreis: Umkreis · ziehen: beschleunigt das Sammeln ringsum
// waren: Baukosten in Waren · braucht: vorausgesetztes Gebäude · unterhalt: Münzen je Minute · ki: Vorrang beim Gegner
const Z = (name, desc, kat, age, size, h, cost, time, hp, x = {}) => ({ name, desc, kat, age, size, h, cost, time, hp, los: 8, ...x });
export const NEU = {
  // ---------- I Entdeckungszeit ----------
  lumber: Z('Holzfällerlager', 'Siedler schlagen Holz im Umkreis 15 % schneller.', 'rohstoff', 0, 3, 2.4, { wood: 80 }, 14, 800, { kreis: 13, ziehen: { wood: 1.15 }, ki: 7 }),
  hunter: Z('Jagdhütte', 'Siedler sammeln Nahrung im Umkreis 15 % schneller.', 'rohstoff', 0, 3, 2.4, { wood: 80 }, 14, 800, { kreis: 13, ziehen: { food: 1.15 }, ki: 6 }),
  prospect: Z('Kleine Goldmine', 'Siedler gewinnen Münzen im Umkreis 15 % schneller.', 'rohstoff', 0, 3, 2.4, { wood: 90 }, 14, 800, { kreis: 13, ziehen: { coin: 1.15 }, ki: 4 }),
  well: Z('Brunnen', 'Versorgt Betriebe mit Wasser.', 'infra', 0, 2, 1.8, { wood: 40 }, 8, 500, { gibt: { wasser: 6 }, ki: 5 }),
  campfire: Z('Lagerfeuer', 'Verwundete erholen sich im Umkreis.', 'infra', 0, 2, 1, { wood: 30 }, 6, 300, { kreis: 7, gibt: { heil: 1.5 } }),
  depot: Z('Sammellager', 'Vergrößert das Lager und stellt zwei Karren.', 'logistik', 0, 3, 2.6, { wood: 100 }, 14, 900, { lager: 100, karren: 2, ki: 6 }),
  stapelplatz: Z('Vorratsplatz', 'Holz, Stein und Waren liegen hier sichtbar gestapelt. Vergrößert das Lager und stellt einen Karren.', 'logistik', 0, 4, 1.2, { wood: 80 }, 12, 700, { lager: 120, karren: 1, stapel: { platz: [-1, 0, 1].flatMap((z) => [-1, 0, 1].map((x) => [x * 1.14 - 0.1, z * 1.14 + 0.12])), was: Object.keys(STAPEL).filter((g) => !ESSBAR.includes(g)) }, ki: 5 }),
  granary: Z('Kornspeicher', 'Trockene Lagerung: Einwohner verbrauchen 10 % weniger Nahrung. Hier bestimmt Ihr auch die Ration.', 'logistik', 0, 4, 3.6, { wood: 140 }, 18, 1100, { lager: 60, spart: 0.9, stapel: { platz: [-1.35, -0.45, 0.45, 1.35].map((x) => [x, 1.12]), was: ESSBAR }, ki: 6 }),
  farm: Z('Bauernhof', 'Baut Getreide für Mühle und Brauerei an.', 'land', 0, 4, 2.8, { wood: 120 }, 18, 900, { jobs: 4, aus: { grain: 5 }, t: 16, anim: 'gather', feld: [6, 5], ki: 8 }),
  quarry: Z('Steinbruch', 'Bricht Stein für große Bauten.', 'rohstoff', 0, 4, 2.2, { wood: 140 }, 18, 1000, { jobs: 4, aus: { stone: 4 }, t: 16, anim: 'mine', ki: 6 }),
  // ---------- II Kolonial- und Handelszeit ----------
  sawmill: Z('Sägewerk', 'Sägt Holz zu Brettern.', 'handwerk', 1, 4, 3, { wood: 180 }, 24, 1100, { jobs: 3, ein: { wood: 6 }, aus: { planks: 6 }, t: 14, anim: 'build', ki: 8 }),
  carpenter: Z('Schreinerei', 'Fertigt Möbel aus Brettern.', 'handwerk', 1, 3, 3, { wood: 160 }, 22, 1000, { jobs: 3, ein: { planks: 4 }, aus: { furniture: 2 }, t: 18, anim: 'build', braucht: 'sawmill', ki: 7 }),
  windmill: Z('Windmühle', 'Mahlt Getreide zu Mehl.', 'essen', 1, 3, 5, { wood: 200 }, 26, 1000, { jobs: 2, ein: { grain: 5 }, aus: { flour: 4 }, t: 14, anim: 'gather', braucht: 'farm', ki: 9 }),
  bakery: Z('Bäckerei', 'Backt Brot aus Mehl und Wasser.', 'essen', 1, 3, 3, { wood: 160 }, 22, 1000, { jobs: 2, ein: { flour: 4 }, aus: { bread: 5 }, t: 16, wasser: 1, anim: 'build', braucht: 'windmill', ki: 9 }),
  sheep: Z('Schafweide', 'Liefert Wolle.', 'land', 1, 4, 2, { wood: 120, food: 80 }, 18, 800, { jobs: 2, aus: { wool: 4 }, t: 16, anim: 'gather', ki: 5 }),
  spinner: Z('Spinnerei', 'Spinnt Wolle zu Garn.', 'handwerk', 1, 3, 3, { wood: 150 }, 20, 900, { jobs: 2, ein: { wool: 4 }, aus: { yarn: 3 }, t: 14, anim: 'build', braucht: 'sheep', ki: 5 }),
  weaver: Z('Weberei', 'Webt Garn zu Stoff.', 'handwerk', 1, 3, 3, { wood: 160 }, 22, 900, { jobs: 2, ein: { yarn: 2 }, aus: { cloth: 2 }, t: 14, anim: 'build', braucht: 'spinner', ki: 5 }),
  tailor: Z('Schneiderei', 'Näht Kleidung aus Stoff.', 'handwerk', 1, 3, 3, { wood: 160 }, 22, 900, { jobs: 2, ein: { cloth: 2 }, aus: { clothes: 2 }, t: 16, anim: 'build', braucht: 'weaver', ki: 5 }),
  brewery: Z('Brauerei', 'Braut Bier aus Getreide, Hopfen und Wasser.', 'essen', 1, 3, 3, { wood: 180 }, 22, 1000, { jobs: 2, ein: { grain: 3, hops: 2 }, aus: { beer: 4 }, t: 16, wasser: 2, anim: 'build', braucht: 'hopfarm', ki: 4 }),
  charcoal: Z('Köhlerei', 'Brennt Holz in Meilern zu Kohle, lange vor der ersten Kohlemine.', 'handwerk', 1, 3, 1.4, { wood: 120 }, 18, 700, { jobs: 2, ein: { wood: 8 }, aus: { coal: 3 }, t: 18, anim: 'build', rauch: 2, ki: 2 }),
  claypit: Z('Lehmgrube', 'Sticht Lehm für die Ziegelei.', 'rohstoff', 1, 4, 2, { wood: 130 }, 18, 800, { jobs: 3, aus: { clay: 5 }, t: 16, anim: 'mine', ki: 4 }),
  brickworks: Z('Ziegelei', 'Brennt Lehm mit Holz zu Ziegeln für große Häuser.', 'handwerk', 1, 3, 3, { wood: 160 }, 22, 1000, { jobs: 2, ein: { clay: 5, wood: 2 }, aus: { bricks: 5 }, t: 16, anim: 'build', braucht: 'claypit', rauch: 2, ki: 4 }),
  sandpit: Z('Sandgrube', 'Siebt Sand für die Glashütte.', 'rohstoff', 1, 3, 1.8, { wood: 110 }, 16, 700, { jobs: 2, aus: { sand: 4 }, t: 16, anim: 'mine', ki: 3 }),
  dairy: Z('Milchfarm', 'Hält Kühe und liefert Milch für die Käserei.', 'land', 1, 4, 2.8, { wood: 140, food: 80 }, 20, 900, { jobs: 2, aus: { milk: 4 }, t: 16, anim: 'gather', ki: 4 }),
  cheesery: Z('Käserei', 'Macht aus Milch Käse, den Arbeiter und Handwerker gern kaufen.', 'essen', 1, 3, 3, { wood: 160 }, 22, 1000, { jobs: 2, ein: { milk: 4 }, aus: { cheese: 3 }, t: 16, anim: 'build', braucht: 'dairy', ki: 4 }),
  vineyard: Z('Weingut', 'Zieht Trauben für die Kelterei.', 'land', 1, 4, 2.2, { wood: 140 }, 20, 800, { jobs: 3, aus: { grapes: 5 }, t: 16, anim: 'gather', ki: 3 }),
  hopfarm: Z('Hopfenfarm', 'Zieht Hopfen an hohen Stangen für die Brauerei.', 'land', 1, 4, 2.6, { wood: 130 }, 18, 800, { jobs: 3, aus: { hops: 5 }, t: 16, anim: 'gather', ki: 4 }),
  cattle: Z('Viehhof', 'Mästet Rinder mit Getreide für die Metzgerei.', 'land', 1, 4, 2.6, { wood: 140, food: 80 }, 20, 900, { jobs: 2, ein: { grain: 4 }, aus: { cattle: 2 }, t: 18, anim: 'gather', braucht: 'farm', ki: 4 }),
  butcher: Z('Metzgerei', 'Zerlegt Vieh: Das Fleisch kauft die Stadt, die Häute gehen an die Gerberei.', 'essen', 1, 3, 3, { wood: 150 }, 22, 1000, { jobs: 2, ein: { cattle: 2 }, aus: { meat: 3, hides: 2 }, t: 16, anim: 'build', braucht: 'cattle', ki: 4 }),
  smokehouse: Z('Räucherei', 'Räuchert Fleisch über Buchenholz. Handwerker und Wohlhabende Bürger zahlen gut dafür.', 'essen', 1, 3, 3.2, { wood: 150 }, 22, 1000, { jobs: 2, ein: { meat: 3, wood: 2 }, aus: { smoked: 3 }, t: 18, anim: 'build', braucht: 'butcher', rauch: 2, ki: 3 }),
  tannery: Z('Gerberei', 'Gerbt Häute mit Lohe und viel Wasser zu Leder.', 'handwerk', 1, 3, 2.8, { wood: 160 }, 22, 1000, { jobs: 2, ein: { hides: 3, wood: 1 }, aus: { leather: 2 }, t: 18, wasser: 2, anim: 'build', braucht: 'butcher', ki: 4 }),
  saddler: Z('Sattlerei', 'Fertigt Sättel aus Leder und Brettern für die Reiterei.', 'militaer', 1, 3, 3, { wood: 160 }, 22, 900, { jobs: 2, ein: { leather: 2, planks: 1 }, aus: { saddles: 2 }, t: 18, anim: 'build', braucht: 'tannery', ki: 4 }),
  hempfarm: Z('Hanffeld', 'Baut Hanf an, dessen Fasern zu Seilen werden.', 'land', 1, 4, 2, { wood: 120 }, 18, 800, { jobs: 2, aus: { hemp: 4 }, t: 16, anim: 'gather', ki: 3 }),
  ropery: Z('Seilerei', 'Dreht Hanf auf der Seilerbahn zu Seilen für Schiffe, Bühnen und schwere Waffen.', 'handwerk', 1, 4, 2.6, { wood: 150 }, 22, 900, { jobs: 2, ein: { hemp: 4 }, aus: { ropes: 3 }, t: 16, anim: 'build', braucht: 'hempfarm', ki: 3 }),
  cooper: Z('Fassbinderei', 'Biegt Dauben über dem Feuer zu Fässern. In ihnen reift der Wein.', 'handwerk', 1, 3, 2.8, { wood: 150 }, 20, 900, { jobs: 2, ein: { planks: 3 }, aus: { barrels: 3 }, t: 16, anim: 'build', braucht: 'sawmill', rauch: 1, ki: 3 }),
  chapel: Z('Kapelle', 'Hebt die Zufriedenheit der Einwohner.', 'glaube', 1, 3, 4.4, { wood: 200, coin: 60 }, 28, 1100, { gibt: { zufrieden: 6 }, unterhalt: 4, limit: 3, ki: 3 }),
  school: Z('Schule', 'Forschung geht 10 % schneller. Handwerker verlangen sie in ihrer Nähe.', 'bildung', 1, 3, 3.2, { wood: 220, coin: 80 }, 28, 1100, { gibt: { forschung: 0.1 }, unterhalt: 5, limit: 3, ki: 3 }),
  pharmacy: Z('Apotheke', 'Verwundete erholen sich im weiten Umkreis.', 'heil', 1, 3, 3, { wood: 160, coin: 60 }, 22, 900, { kreis: 12, gibt: { heil: 2.5 }, unterhalt: 4 }),
  tavern: Z('Taverne', 'Hebt die Zufriedenheit der Einwohner.', 'spass', 1, 3, 3.2, { wood: 200 }, 24, 1000, { gibt: { zufrieden: 5 }, unterhalt: 3, limit: 4, ki: 2 }),
  badehaus: Z('Badehaus', 'Warmes Wasser und Seife: hebt die Zufriedenheit der Häuser, die es erreicht.', 'heil', 1, 3, 3, { wood: 180, coin: 40 }, 24, 1000, { gibt: { zufrieden: 3 }, unterhalt: 3, limit: 4, ki: 2 }),
  wache: Z('Stadtwache', 'Wächter gehen Streife und halten Diebe von den Häusern der Umgebung fern.', 'amt', 1, 3, 3.2, { wood: 200, coin: 40 }, 24, 1300, { gibt: { zufrieden: 2 }, unterhalt: 4, limit: 4, ki: 2 }),
  hafen: Z('Hafen', 'Legt Handelsrouten nach Übersee an. Handelsschiffe laden und löschen am Kai. Das erste Handelsschiff gehört dazu. Lagert zusätzlich Waren und steht am Ufer von Meer oder Strom.', 'marine', 1, 4, 3.2, { wood: 220, coin: 60 }, 30, 1800, { hafen: 1, kueste: 2, lager: 150, trade: true, limit: 3, unterhalt: 3, ki: 5 }),
  werft: Z('Werft', 'Baut Handelsschiffe, Transportschiffe und Fregatten und bessert Schiffe aus, die am Kai liegen.', 'marine', 1, 4, 3, { wood: 220 }, 34, 1800, { werft: 1, kueste: 2, trains: ['handelsschiff', 'transporter', 'fregatte'], limit: 3, braucht: 'hafen', ki: 5 }),
  fischerei: Z('Fischerei', 'Drei Leute fahren mit dem Boot hinaus und bringen Fisch an Land.', 'marine', 0, 3, 2.6, { wood: 110 }, 18, 800, { kueste: 1, jobs: 3, aus: { food: 14 }, t: 13, anim: 'gather', ki: 4 }),
  leuchtturm: Z('Leuchtturm', 'Weist den Weg: weite Sicht über die Küste, und Handelsschiffe kehren schneller heim.', 'marine', 1, 3, 6, { wood: 120, coin: 80 }, 28, 1500, { kueste: 1, los: 26, limit: 2, unterhalt: 2, ki: 3 }),
  feuerwache: Z('Feuerwache', 'Löschwagen und Eimerkette rücken über Wege zu brennenden Gebäuden aus.', 'amt', 1, 3, 3.4, { wood: 180, coin: 60 }, 24, 1300, { unterhalt: 4, limit: 3, ki: 6 }),
  warehouse: Z('Handelslager', 'Vergrößert das Lager deutlich und stellt vier Karren.', 'logistik', 1, 4, 3.4, { wood: 260 }, 28, 1500, { lager: 250, karren: 4, ki: 4 }),
  stud: Z('Gestüt', 'Zieht Kriegspferde für die Reiterei.', 'militaer', 1, 4, 3, { wood: 180, food: 100 }, 24, 1000, { jobs: 2, ein: { grain: 6 }, aus: { horses: 1 }, t: 20, wasser: 1, anim: 'gather', braucht: 'farm', ki: 5 }),
  bowyer: Z('Bognerei', 'Baut Armbrüste samt Bolzen aus Brettern.', 'militaer', 1, 3, 3, { wood: 150 }, 20, 900, { jobs: 2, ein: { planks: 3 }, aus: { bows: 2 }, t: 18, anim: 'build', braucht: 'sawmill', ki: 5 }),
  uniformer: Z('Uniformschneiderei', 'Näht Uniformen aus Stoff.', 'militaer', 1, 3, 3, { wood: 160 }, 22, 900, { jobs: 2, ein: { cloth: 2 }, aus: { uniforms: 4 }, t: 18, anim: 'build', braucht: 'weaver', ki: 5 }),
  // Schmuck und Grün: macht Wohnhäuser im Umkreis schöner (reiz.js), ganz ohne Arbeiter
  beet: Z('Blumenbeet', 'Bunte Blumen für die Wohnhäuser nebenan.', 'zier', 0, 1, 0.5, { wood: 15 }, 4, 80, { limit: 24 }),
  hecke: Z('Hecke', 'Geschnittenes Grün, das sich aneinanderreihen lässt.', 'zier', 0, 1, 0.9, { wood: 10 }, 3, 100, { limit: 40 }),
  alleebaum: Z('Alleebaum', 'Gepflegter Baum mit Einfassung, schön entlang einer Straße.', 'zier', 0, 1, 3, { wood: 15 }, 4, 150, { limit: 40 }),
  fahnenmast: Z('Fahnenmast', 'Zeigt weithin die Farben Eures Volks.', 'zier', 0, 1, 4, { wood: 20 }, 4, 150, { limit: 12 }),
  parkbank: Z('Parkbank', 'Ein Platz zum Ausruhen.', 'zier', 1, 1, 0.8, { wood: 20 }, 4, 100, { limit: 24 }),
  laterne: Z('Laterne', 'Öllicht auf hohem Pfahl für sichere Wege.', 'zier', 1, 1, 2.2, { wood: 15, coin: 5 }, 4, 120, { limit: 40 }),
  statue: Z('Statue', 'Standbild auf steinernem Sockel.', 'zier', 1, 1, 2.6, { coin: 60 }, 10, 400, { waren: { stone: 10 }, limit: 8 }),
  pavillon: Z('Pavillon', 'Offenes Rund mit Dach für Musik und Schatten.', 'zier', 1, 2, 2.6, { wood: 120, coin: 20 }, 12, 500, { limit: 4 }),
  teich: Z('Teich', 'Stilles Wasser mit Schilf und Seerosen.', 'zier', 1, 2, 0.5, { wood: 50, coin: 20 }, 10, 300, { limit: 4 }),
  ziergarten: Z('Gartenanlage', 'Beete, Wege und Hecken in strenger Ordnung.', 'zier', 1, 3, 1.2, { wood: 90, coin: 40 }, 14, 400, { limit: 4 }),
  park: Z('Stadtpark', 'Wiese, alte Bäume und Kieswege. Hebt eine ganze Nachbarschaft und lockt Besucher.', 'zier', 1, 4, 3, { wood: 160, coin: 80 }, 20, 600, { unterhalt: 2, limit: 3 }),
  // ---------- III Festungszeit ----------
  springbrunnen: Z('Springbrunnen', 'Fontäne über zwei steinernen Schalen, eine Sehenswürdigkeit.', 'zier', 2, 2, 2.2, { wood: 40, coin: 140 }, 18, 700, { waren: { stone: 30 }, limit: 3 }),
  denkmal: Z('Denkmal', 'Hoher Obelisk zur Erinnerung an große Taten, weithin bewundert.', 'zier', 2, 2, 5, { coin: 240 }, 24, 1200, { waren: { stone: 45 }, limit: 2 }),
  ironmine: Z('Eisenmine', 'Fördert Eisenerz.', 'rohstoff', 2, 4, 3, { wood: 260 }, 28, 1300, { waren: { planks: 20 }, jobs: 4, aus: { ore: 5 }, t: 16, anim: 'mine', ki: 7 }),
  coalmine: Z('Kohlemine', 'Fördert Kohle für Schmelze und Kraftwerk.', 'rohstoff', 2, 4, 3, { wood: 260 }, 28, 1300, { waren: { planks: 20 }, jobs: 4, aus: { coal: 6 }, t: 16, anim: 'mine', ki: 8 }),
  smelter: Z('Eisenschmelze', 'Schmilzt Erz mit Kohle zu Eisen.', 'handwerk', 2, 4, 4, { wood: 280, coin: 100 }, 32, 1500, { waren: { stone: 30 }, jobs: 3, ein: { ore: 5, coal: 3 }, aus: { iron: 4 }, t: 18, anim: 'build', braucht: 'coalmine', rauch: 2, ki: 7 }),
  toolsmith: Z('Werkzeugschmiede', 'Schmiedet Werkzeug aus Eisen und Brettern.', 'handwerk', 2, 3, 3, { wood: 220, coin: 80 }, 26, 1100, { waren: { stone: 15 }, jobs: 2, ein: { iron: 2, planks: 2 }, aus: { tools: 2 }, t: 18, anim: 'build', braucht: 'smelter', rauch: 1, ki: 6 }),
  winery: Z('Kelterei', 'Presst Trauben und lässt sie in Fässern zu Wein reifen.', 'essen', 2, 3, 3, { wood: 200, coin: 40 }, 24, 1000, { jobs: 2, ein: { grapes: 5, barrels: 1 }, aus: { wine: 3 }, t: 18, anim: 'build', braucht: 'vineyard', ki: 3 }),
  papermill: Z('Papiermühle', 'Stampft Holz und Lumpen mit Wasserkraft zu Papier.', 'handwerk', 2, 4, 3.2, { wood: 220, coin: 60 }, 26, 1100, { waren: { stone: 10 }, jobs: 2, ein: { wood: 5 }, aus: { paper: 3 }, t: 18, wasser: 3, anim: 'build', ki: 3 }),
  printer: Z('Druckerei', 'Druckt mit Rußfarbe aus Kohle und bindet Bücher in Leder. Gelehrte und Bürger lesen sie gern.', 'handwerk', 2, 3, 3.4, { wood: 220, coin: 120 }, 28, 1100, { waren: { bricks: 15 }, jobs: 3, ein: { paper: 4, leather: 1, coal: 1 }, aus: { books: 2 }, t: 20, anim: 'build', braucht: 'papermill', ki: 3 }),
  glassworks: Z('Glashütte', 'Schmilzt Sand mit Kohle zu Glas.', 'handwerk', 2, 4, 3.4, { wood: 240, coin: 80 }, 28, 1200, { waren: { bricks: 20 }, jobs: 3, ein: { sand: 4, coal: 2 }, aus: { glass: 3 }, t: 18, anim: 'build', braucht: 'sandpit', rauch: 3, ki: 4 }),
  goldsmith: Z('Goldschmiede', 'Macht aus Münzen und Glas Schmuck für Gelehrte und Wohlhabende Bürger.', 'handwerk', 2, 3, 3.4, { wood: 200, coin: 160 }, 26, 1000, { waren: { bricks: 15, glass: 4 }, jobs: 2, ein: { coin: 20, glass: 1 }, aus: { jewelry: 1 }, t: 20, anim: 'build', braucht: 'glassworks', rauch: 1, ki: 2 }),
  weaponsmith: Z('Waffenschmiede', 'Schmiedet Säbel und Piken aus Eisen und Brettern.', 'militaer', 2, 3, 3, { wood: 220, coin: 60 }, 26, 1100, { waren: { stone: 15 }, jobs: 3, ein: { iron: 2, planks: 2 }, aus: { swords: 2, pikes: 2 }, t: 18, anim: 'build', braucht: 'smelter', rauch: 1, ki: 5 }),
  armorer: Z('Rüstungsschmiede', 'Treibt Harnische und Helme aus Eisen.', 'militaer', 2, 3, 3, { wood: 220, coin: 60 }, 26, 1100, { waren: { stone: 15 }, jobs: 2, ein: { iron: 2, coal: 1 }, aus: { armor: 3 }, t: 18, anim: 'build', braucht: 'smelter', rauch: 1, ki: 4 }),
  gunsmith: Z('Büchsenmacherei', 'Fertigt Musketen aus Eisen und Brettern.', 'militaer', 2, 3, 3.2, { wood: 240, coin: 80 }, 28, 1100, { waren: { stone: 15 }, jobs: 3, ein: { iron: 2, planks: 2 }, aus: { muskets: 4 }, t: 18, anim: 'build', braucht: 'smelter', rauch: 1, ki: 6 }),
  powdermill: Z('Pulvermühle', 'Mischt Pulver aus Kohle und gießt Kugeln.', 'militaer', 2, 3, 3.2, { wood: 220, coin: 60 }, 26, 700, { waren: { stone: 20 }, jobs: 2, ein: { coal: 3 }, aus: { ammo: 10 }, t: 16, wasser: 1, anim: 'gather', ki: 6 }),
  gunfoundry: Z('Rohrgießerei', 'Gießt Rohre für Feldgeschütze und Mörser.', 'militaer', 2, 4, 3.8, { wood: 300, coin: 140 }, 32, 1500, { waren: { stone: 30 }, jobs: 3, ein: { iron: 6, coal: 4 }, aus: { cannons: 1 }, t: 26, anim: 'build', braucht: 'smelter', rauch: 2, ki: 4 }),
  bank: Z('Bank', 'Jeder Einwohner zahlt Steuern.', 'handel', 2, 4, 3.8, { wood: 300, coin: 200 }, 34, 1500, { waren: { stone: 30 }, gibt: { steuer: 1.5 }, limit: 1, ki: 5 }),
  aqueduct: Z('Aquädukt', 'Versorgt die Stadt mit viel Wasser.', 'infra', 2, 4, 4, { wood: 160, coin: 120 }, 30, 1600, { waren: { stone: 40 }, gibt: { wasser: 20, zufrieden: 3 }, unterhalt: 6 }),
  university: Z('Universität', 'Forschung geht 20 % schneller.', 'bildung', 2, 4, 4.4, { wood: 360, coin: 260 }, 38, 1600, { waren: { stone: 20, bricks: 20 }, gibt: { forschung: 0.2 }, unterhalt: 10, limit: 1, braucht: 'school', ki: 3 }),
  hospital: Z('Krankenhaus', 'Heilt im weiten Umkreis und hebt die Zufriedenheit.', 'heil', 2, 4, 3.8, { wood: 320, coin: 180 }, 34, 1500, { waren: { stone: 10, bricks: 20, glass: 4 }, kreis: 18, gibt: { heil: 4, zufrieden: 5 }, unterhalt: 8, limit: 3 }),
  theatre: Z('Theater', 'Hebt die Zufriedenheit der Einwohner.', 'spass', 2, 4, 4, { wood: 340, coin: 220 }, 34, 1400, { waren: { stone: 20, furniture: 6, ropes: 4 }, gibt: { zufrieden: 9 }, unterhalt: 8, limit: 1 }),
  cathedral: Z('Kathedrale', 'Hebt die Zufriedenheit deutlich und bringt Erfahrung.', 'glaube', 2, 5, 7.5, { wood: 500, coin: 400 }, 60, 2600, { waren: { stone: 80, glass: 12 }, gibt: { zufrieden: 12, ruhm: 0.4 }, unterhalt: 12, limit: 1, braucht: 'chapel' }),
  aussichtsturm: Z('Aussichtsturm', 'Hoher Holzturm mit weiter Sicht über das Land.', 'wehr', 1, 2, 6, { wood: 120 }, 20, 700, { los: 30, limit: 4, ki: 3 }),
  ballistenturm: Z('Ballistenturm', 'Drehbare Balliste auf steinernem Sockel. Schwere Bolzen gegen Reiterei und Geschütze.', 'wehr', 2, 2, 4.2, { wood: 220 }, 30, 2600, { waren: { stone: 20, ropes: 3 }, los: 18, limit: 5, ki: 4, atk: { type: 'ranged', dmg: 70, range: 18, cd: 3.4, mult: { cav: 1.8, lightcav: 1.5, artillery: 2 } } }),
  // Burg. drill: Ausbildung schneller · reiter: Reiterei zusätzlich schneller · waffen: Schaden der Truppen · sparsam: weniger Unterhalt · ordnung: Steuern drücken weniger · schatz: keine Plünderung · hof: Zufriedenheit durch Hofleben
  bergfried: Z('Bergfried', 'Mächtigster Turm der Burg. Beschießt Feinde weithin und nimmt zwölf Verteidiger auf.', 'burg', 2, 4, 7.4, { wood: 200, coin: 200 }, 60, 9000, { waren: { stone: 60 }, los: 20, hold: 12, limit: 1, ki: 6, atk: { type: 'ranged', dmg: 48, range: 18, cd: 1.8, mult: { cav: 1.2 } } }),
  burghof: Z('Burghof', 'Übungsplatz der Burg: Truppen werden überall 20 % schneller ausgebildet.', 'burg', 2, 4, 1.6, { wood: 120, coin: 60 }, 24, 1800, { waren: { stone: 20 }, gibt: { drill: 0.2 }, limit: 1, ki: 5 }),
  herrenhaus: Z('Herrenhaus', 'Wohnsitz für vierzehn Wohlhabende Bürger.', 'burg', 2, 4, 4.4, { wood: 260, coin: 160 }, 34, 2200, { waren: { stone: 20, bricks: 10 }, pop: 5, limit: 2, ki: 3 }),
  burgkapelle: Z('Burgkapelle', 'Gilt als Kirche der Stadt. Verwundete erholen sich im Umkreis.', 'burg', 2, 3, 4, { wood: 160, coin: 60 }, 26, 1800, { waren: { stone: 25 }, kreis: 10, gibt: { heil: 2, zufrieden: 5 }, unterhalt: 3, limit: 1, ki: 3 }),
  burgkueche: Z('Burgküche', 'Wirtschaftet sparsam: Einwohner verbrauchen 6 % weniger Nahrung.', 'burg', 2, 3, 3.4, { wood: 140 }, 22, 1500, { waren: { stone: 15 }, spart: 0.94, limit: 1, ki: 3 }),
  festsaal: Z('Festsaal', 'Feste bei Hofe heben die Zufriedenheit. Braucht eine Burgküche.', 'burg', 2, 4, 3.8, { wood: 240, coin: 100 }, 32, 2000, { waren: { stone: 25, furniture: 4 }, gibt: { hof: 6, zufrieden: 6 }, unterhalt: 5, limit: 1, braucht: 'burgkueche', ki: 3 }),
  thronsaal: Z('Thronsaal', 'Sitz der Herrschaft: hebt die Zufriedenheit und bringt laufend Erfahrung.', 'burg', 2, 4, 5, { wood: 300, coin: 300 }, 46, 2800, { waren: { stone: 60, glass: 6 }, gibt: { hof: 4, ruhm: 0.4, zufrieden: 4 }, unterhalt: 8, limit: 1, braucht: 'bergfried', ki: 3 }),
  schatzkammer: Z('Schatzkammer', 'Schützt die Münzen: Bei Aufruhr wird nichts geplündert. Jeder Einwohner zahlt etwas mehr.', 'burg', 2, 3, 3, { wood: 120, coin: 120 }, 28, 2600, { waren: { stone: 40, iron: 4 }, gibt: { schatz: 1, steuer: 0.5 }, limit: 1, braucht: 'bergfried', ki: 4 }),
  burggarten: Z('Burggarten', 'Verschönert das Stadtbild.', 'burg', 2, 3, 1.4, { wood: 80, coin: 80 }, 18, 600, { waren: { stone: 10 }, gibt: { zufrieden: 3 }, limit: 1, ki: 3 }),
  gesindehaus: Z('Gesindehaus', 'Wohnraum für sechzehn einfache Leute und ein Karren für den Warenverkehr.', 'burg', 2, 3, 3.6, { wood: 200 }, 24, 1500, { waren: { stone: 10 }, karren: 1, pop: 5, limit: 2, ki: 3 }),
  ritterquartier: Z('Ritterquartier', 'Bildet Reiterei innerhalb der Burg aus.', 'burg', 2, 4, 4.4, { wood: 260, coin: 100 }, 32, 2400, { waren: { stone: 30 }, trains: ['hussar', 'dragoon'], limit: 2, ki: 3 }),
  waffenkammer: Z('Waffenkammer', 'Gut gewartete Waffen: Alle Truppen richten 6 % mehr Schaden an.', 'burg', 2, 3, 3, { wood: 160, coin: 80 }, 26, 2000, { waren: { stone: 25, iron: 6 }, gibt: { waffen: 0.06 }, lager: 60, unterhalt: 4, limit: 1, ki: 5 }),
  burgbrunnen: Z('Burgbrunnen', 'Tiefer Brunnen mit reichlich Wasser.', 'burg', 2, 2, 2.6, { wood: 40 }, 14, 1200, { waren: { stone: 15 }, gibt: { wasser: 14 }, limit: 2, ki: 4 }),
  burgstall: Z('Burgstall', 'Reiterei wird überall weitere 25 % schneller ausgebildet.', 'burg', 2, 4, 2.8, { wood: 220, food: 100 }, 26, 1700, { waren: { stone: 15 }, gibt: { reiter: 0.25 }, limit: 1, ki: 3 }),
  kerker: Z('Kerker', 'Hält Ordnung: Der Unmut über Steuern sinkt um ein Viertel.', 'burg', 2, 3, 3.8, { wood: 100, coin: 60 }, 26, 2600, { waren: { stone: 35, iron: 2 }, gibt: { ordnung: 0.25 }, unterhalt: 3, limit: 1, braucht: 'bergfried', ki: 3 }),
  vorratskeller: Z('Vorratskeller', 'Kühles Gewölbe: vergrößert das Lager und senkt den Verbrauch von Nahrung um 4 %.', 'burg', 2, 3, 1.9, { wood: 100 }, 22, 2200, { waren: { stone: 25 }, lager: 150, spart: 0.96, limit: 1, ki: 4 }),
  burgverwaltung: Z('Burgverwaltung', 'Führt genaue Bücher: Alle Gebäude kosten 25 % weniger Unterhalt.', 'burg', 2, 3, 4, { wood: 200, coin: 140 }, 28, 1800, { waren: { stone: 20, bricks: 10 }, gibt: { sparsam: 0.25 }, limit: 1, braucht: 'bergfried', ki: 3 }),
  // ---------- IV Industriezeit ----------
  steelworks: Z('Stahlwerk', 'Kocht Eisen mit Kohle zu Stahl.', 'industrie', 3, 5, 5, { wood: 400, coin: 400 }, 44, 2200, { waren: { stone: 50, tools: 6 }, jobs: 5, ein: { iron: 4, coal: 3 }, aus: { steel: 4 }, t: 16, wasser: 3, anim: 'build', braucht: 'smelter', rauch: 6, ki: 8 }),
  powerplant: Z('Kohlekraftwerk', 'Verbrennt Kohle und versorgt Fabriken mit Strom.', 'energie', 3, 5, 5.5, { wood: 400, coin: 500 }, 46, 2200, { waren: { stone: 60, iron: 10 }, jobs: 3, ein: { coal: 3 }, t: 16, wasser: 4, gibt: { strom: 30 }, anim: 'build', braucht: 'coalmine', rauch: 8, ki: 9 }),
  machineworks: Z('Maschinenfabrik', 'Baut Maschinen aus Stahl und Werkzeug.', 'industrie', 3, 5, 4.6, { wood: 450, coin: 500 }, 46, 2200, { waren: { stone: 50, steel: 10 }, jobs: 5, ein: { steel: 3, tools: 1 }, aus: { machines: 2 }, t: 18, strom: 8, anim: 'build', braucht: 'steelworks', rauch: 4, ki: 7 }),
  textileworks: Z('Textilfabrik', 'Macht aus Wolle in einem Haus fertige Kleidung.', 'industrie', 3, 5, 4.6, { wood: 400, coin: 400 }, 42, 2000, { waren: { stone: 40, machines: 2 }, jobs: 5, ein: { wool: 8 }, aus: { clothes: 7 }, t: 16, strom: 6, anim: 'build', braucht: 'machineworks', rauch: 4, ki: 5 }),
  furnitureworks: Z('Möbelfabrik', 'Fertigt Möbel am Fließband.', 'industrie', 3, 5, 4.4, { wood: 400, coin: 400 }, 42, 2000, { waren: { stone: 40, machines: 2 }, jobs: 5, ein: { planks: 10 }, aus: { furniture: 7 }, t: 16, strom: 6, anim: 'build', braucht: 'machineworks', rauch: 3, ki: 5 }),
  freight: Z('Güterbahnhof', 'Zwölf Fuhren mehr, alle Transporte 60 % schneller.', 'logistik', 3, 5, 4, { wood: 500, coin: 400 }, 46, 2200, { waren: { steel: 12, planks: 30 }, lager: 400, karren: 12, gibt: { tempo: 0.6 }, unterhalt: 12, limit: 2, ki: 4 }),
  waterworks: Z('Wasserwerk', 'Pumpt sehr viel Wasser in die Stadt.', 'infra', 3, 4, 4, { wood: 300, coin: 300 }, 36, 1700, { waren: { stone: 40, iron: 8 }, strom: 3, gibt: { wasser: 60, zufrieden: 4 }, unterhalt: 8, ki: 4 }),
  // ---------- V Imperialzeit ----------
  oilrig: Z('Ölförderanlage', 'Fördert Erdöl.', 'rohstoff', 4, 4, 5.5, { wood: 400, coin: 600 }, 44, 1600, { waren: { steel: 20, machines: 2 }, jobs: 3, aus: { oil: 6 }, t: 16, strom: 4, anim: 'build', ki: 7 }),
  refinery: Z('Ölraffinerie', 'Verarbeitet Erdöl zu Treibstoff.', 'industrie', 4, 5, 5.5, { wood: 500, coin: 700 }, 50, 2200, { waren: { steel: 25, machines: 3 }, jobs: 4, ein: { oil: 6 }, aus: { fuel: 4 }, t: 16, strom: 6, wasser: 4, anim: 'build', braucht: 'oilrig', rauch: 7, ki: 7 }),
  carworks: Z('Automobilfabrik', 'Baut Automobile aus Stahl, Maschinen und Treibstoff.', 'industrie', 4, 5, 5, { wood: 600, coin: 900 }, 56, 2400, { waren: { steel: 30, machines: 6 }, jobs: 6, ein: { steel: 4, machines: 1, fuel: 2 }, aus: { cars: 2 }, t: 20, strom: 12, anim: 'build', braucht: 'refinery', rauch: 4, ki: 6 }),
  bigpower: Z('Großkraftwerk', 'Erzeugt aus Treibstoff Strom für das ganze Reich.', 'energie', 4, 5, 6, { wood: 600, coin: 900 }, 56, 2600, { waren: { steel: 30, machines: 5 }, jobs: 4, ein: { fuel: 2 }, t: 16, wasser: 6, gibt: { strom: 90 }, anim: 'build', braucht: 'refinery', rauch: 6, ki: 4 }),
  tradecentre: Z('Welthandelszentrum', 'Verkauft Waren zu 30 % höheren Preisen.', 'handel', 4, 5, 7, { wood: 700, coin: 1000 }, 60, 2600, { waren: { steel: 30, stone: 80 }, strom: 8, gibt: { preis: 0.3 }, unterhalt: 20, limit: 1, ki: 5 }),
  parliament: Z('Parlament', 'Hebt Zufriedenheit und Steuereinnahmen.', 'amt', 4, 5, 6.5, { wood: 700, coin: 1000 }, 60, 3000, { waren: { stone: 120, furniture: 15 }, gibt: { zufrieden: 14, steuer: 1.5 }, unterhalt: 20, limit: 1, braucht: 'bank' }),
  arch: Z('Triumphbogen', 'Bringt laufend Erfahrung und stärkt den Ruhm des Reiches.', 'monument', 4, 4, 6, { wood: 400, coin: 1200 }, 60, 3000, { waren: { stone: 150 }, gibt: { ruhm: 1, zufrieden: 6 }, unterhalt: 8, limit: 1 }),
};

/** Ausbaustufen je Zeitalter. Stelle = Zeitalter. hp, pop, jobs, tempo, dmg, wasser und ziehen gelten gegenüber der Grundstufe. */
const S = (name, cost, time, x = {}) => ({ name, cost, time, ...x });
export const STUFEN = {
  house: [S('Holzhütte'), S('Fachwerkhaus', { wood: 60 }, 14, { hp: 1.2, pop: 2 }), S('Steinhaus', { wood: 80, coin: 60 }, 20, { hp: 1.6, pop: 4, waren: { stone: 10 } }), S('Mietshaus', { wood: 100, coin: 120 }, 26, { hp: 1.9, pop: 8, waren: { bricks: 20, planks: 10 } }), S('Luxuswohnhaus', { wood: 120, coin: 250 }, 32, { hp: 2.2, pop: 12, waren: { furniture: 6, glass: 8, steel: 4 } })],
  towncenter: [S('Dorfzentrum'), S('Rathaus', { wood: 200 }, 30, { hp: 1.15, pop: 5 }), S('Stadthalle', { wood: 300, coin: 200 }, 40, { hp: 1.35, pop: 10, dmg: 1.2, waren: { stone: 40 } }), S('Stadtverwaltung', { wood: 400, coin: 400 }, 50, { hp: 1.6, pop: 15, dmg: 1.4, waren: { stone: 60, steel: 10 } }), S('Regierungspalast', { wood: 500, coin: 800 }, 60, { hp: 2, pop: 20, dmg: 1.6, waren: { stone: 100, furniture: 12 } })],
  lumber: [S('Holzfällerlager'), S('Holzplatz', { wood: 80 }, 14, { hp: 1.2, ziehen: 0.07 }), S('Großer Holzplatz', { wood: 120, coin: 60 }, 20, { hp: 1.4, ziehen: 0.14 }), S('Dampfsägeplatz', { wood: 160, coin: 160 }, 26, { hp: 1.7, ziehen: 0.22, waren: { tools: 4 } }), S('Holzindustrie', { wood: 200, coin: 300 }, 32, { hp: 2, ziehen: 0.32, waren: { machines: 1 } })],
  sawmill: [null, S('Sägewerk'), S('Großsägewerk', { wood: 160, coin: 80 }, 24, { hp: 1.3, tempo: 1.3 }), S('Dampfsägewerk', { wood: 200, coin: 200 }, 30, { hp: 1.6, tempo: 1.8, waren: { iron: 8 } }), S('Holzindustrie', { wood: 260, coin: 400 }, 36, { hp: 2, tempo: 2.5, waren: { machines: 2 } })],
  well: [S('Brunnen'), S('Wasserstation', { wood: 40 }, 10, { hp: 1.3, wasser: 1.5 }), S('Zisterne', { wood: 60 }, 14, { hp: 1.6, wasser: 2, waren: { stone: 10 } }), S('Pumpstation', { coin: 100 }, 18, { hp: 2, wasser: 3, waren: { iron: 4 } }), S('Wasserversorgungsnetz', { coin: 200 }, 24, { hp: 2.4, wasser: 4.5, waren: { steel: 6 } })],
  tower: [null, S('Wachturm'), S('Steinturm', { wood: 120 }, 24, { hp: 1.35, dmg: 1.2, waren: { stone: 20 } }), S('Geschützturm', { wood: 160, coin: 200 }, 30, { hp: 1.8, dmg: 1.6, waren: { stone: 30, iron: 6 } }), S('Moderne Stellung', { wood: 200, coin: 400 }, 36, { hp: 2.4, dmg: 2.1, waren: { stone: 40, steel: 10 } })],
  farm: [S('Bauernhof'), S('Gutshof', { wood: 100 }, 18, { hp: 1.2, tempo: 1.25 }), S('Großbauernhof', { wood: 140, coin: 80 }, 22, { hp: 1.4, tempo: 1.6 }), S('Mechanisierte Farm', { wood: 160, coin: 200 }, 28, { hp: 1.6, tempo: 2.2, waren: { tools: 6 } }), S('Agrarbetrieb', { wood: 200, coin: 400 }, 34, { hp: 1.9, tempo: 3, waren: { machines: 2 } })],
  market: [S('Tauschplatz'), S('Markt', { wood: 80 }, 16, { hp: 1.2, preis: 0.05 }), S('Handelskontor', { wood: 140, coin: 100 }, 22, { hp: 1.4, preis: 0.1 }), S('Börse', { wood: 200, coin: 300 }, 30, { hp: 1.7, preis: 0.16, waren: { stone: 30 } }), S('Großhandelshaus', { wood: 260, coin: 600 }, 36, { hp: 2, preis: 0.24, waren: { steel: 10 } })],
};
/** Erste Stufe eines Gebäudes */
export const grundStufe = (type) => Math.max(0, STUFEN[type]?.findIndex(Boolean) ?? 0);

/** Sucht Fehler in den Tabellen: unbekannte Waren, Waren ohne Hersteller, unerreichbare Freischaltungen, Kreise. Leer = in Ordnung. */
export function pruefe(alle, neu = NEU, grund = ['food', 'wood', 'coin']) {
  const f = [], macht = {}, da = new Set(grund), frei = new Set();
  for (const [k, d] of Object.entries(neu)) {
    if (!KATEGORIEN[d.kat]) f.push(`${k}: Kategorie ${d.kat} fehlt`);
    for (const g of Object.keys({ ...d.ein, ...d.aus, ...d.waren })) if (!WAREN[g] && !grund.includes(g)) f.push(`${k}: Ware ${g} unbekannt`);
    if ((d.aus || d.ein) && !(d.jobs && d.t)) f.push(`${k}: Betrieb ohne Arbeitsplätze oder Dauer`);
    if (d.braucht && !alle[d.braucht]) f.push(`${k}: Voraussetzung ${d.braucht} fehlt`);
    for (const g in d.aus) (macht[g] ||= []).push(k);
  }
  for (const g of WARE) {
    if (!macht[g]) f.push(`${g}: kein Hersteller`);
    if (!WAREN[g].bedarf && !WAREN[g].truppe && !Object.values(neu).some((d) => d.ein?.[g] || d.waren?.[g])) f.push(`${g}: kein Abnehmer`);
  }
  // Zeitalter für Zeitalter freischalten: was nie baubar oder versorgbar wird, hängt in einem Kreis
  const letztes = Math.max(...Object.values(neu).map((d) => d.age));
  for (let a = 0; a <= letztes; a++) {
    for (let neuDa = true; neuDa;) {
      neuDa = false;
      for (const [k, d] of Object.entries(neu)) {
        if (frei.has(k) || d.age > a || (d.braucht && neu[d.braucht] && !frei.has(d.braucht)) || ![...Object.keys(d.waren || {}), ...Object.keys(d.ein || {})].every((g) => da.has(g))) continue;
        frei.add(k); neuDa = true; for (const g in d.aus) da.add(g);
      }
    }
    for (const [k, d] of Object.entries(neu)) if (d.age === a && !frei.has(k)) f.push(`${k}: in Zeitalter ${a + 1} nicht erreichbar`);
    for (const [k, l] of Object.entries(STUFEN)) for (const g in l[a]?.waren) if (!da.has(g)) f.push(`${k} Stufe ${a + 1}: Ware ${g} gibt es noch nicht`);
  }
  for (const [k, l] of Object.entries(STUFEN)) { if (!alle[k]) f.push(`Stufen für unbekanntes Gebäude ${k}`); if (l.length !== 5) f.push(`${k}: braucht fünf Stufen`); }
  return f;
}
