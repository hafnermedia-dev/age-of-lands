// Verzeichnis aller Oberflächen. Die Reihenfolge ist die Ebene im Textur-Array; tools/texturen.mjs berechnet daraus die Bilder.
// rau: Grundrauheit, metall: Metallanteil, mass: Kacheln je Spieleinheit, relief: Stärke der Normalen beim Backen
const m = (name, rau, mass, relief, metall = 0) => ({ name, rau, mass, relief, metall });
export const OBJEKT = [
  m('schlicht', 0.85, 0.6, 5), m('stoff', 0.92, 2.4, 3), m('wolle', 0.97, 1.8, 4), m('leder', 0.62, 1.9, 6), m('haut', 0.58, 1.6, 2.5), m('metall', 0.36, 1.6, 2.5, 0.9), m('holz', 0.72, 1.1, 5), m('haar', 0.62, 2.2, 6),
  m('putz', 0.94, 0.42, 6), m('ziegel', 0.9, 0.7, 9), m('quader', 0.88, 0.55, 8), m('bruchstein', 0.92, 0.55, 12), m('ton', 0.8, 0.9, 6), m('stroh', 0.98, 0.8, 7), m('bretter', 0.84, 0.75, 8), m('borke_eiche', 0.95, 0.9, 12), m('borke_kiefer', 0.95, 0.8, 11), m('borke_birke', 0.8, 0.8, 6), m('fell', 0.8, 1.3, 4),
  { ...m('fels', 0.93, 0.62, 10), eigen: true }, // eigen: Bildpaar aus Blender (tools/blender/bake_textures.py), nicht aus dem Streifen
];
export const BODEN = [m('gras', 0.95, 0.26, 7), m('trockengras', 0.97, 0.26, 7), m('erde', 0.97, 0.24, 8), m('waldboden', 0.96, 0.27, 9), m('sand', 0.94, 0.2, 5), m('kies', 0.9, 0.3, 10), m('fels', 0.86, 0.16, 12), m('pflaster', 0.84, 0.24, 11), m('acker', 0.97, 0.25, 9), m('schnee', 0.7, 0.18, 4)];
/** Kennung einer Objektoberfläche für das Vertexattribut aMat */
export const MAT = Object.fromEntries(OBJEKT.map((o, i) => [o.name, i])), ERD = Object.fromEntries(BODEN.map((o, i) => [o.name, i]));
