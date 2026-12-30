// Bäume in Park und Allee. Es sind dieselben Modelle wie im Wald: Das Spiel setzt sie in dessen Zeichnung, Blender nimmt sie für Bilder und Vorschau.
import { ARTEN } from './arten.js';

/** Gebäude → [x, z, Baumart, Größe], gemessen von der Mitte */
export const ANLAGE = {
  alleebaum: [[0, 0, 'ahorn', 0.58]],
  park: [[-1.4, -1.38, 'buche', 0.72], [1.42, -1.3, 'birke', 0.7], [1.45, 1.42, 'ahorn', 0.56], [0.15, -0.35, 'eiche', 0.8]],
};
/** Setzt oder verschiebt die Bäume einer Anlage im Wald und gibt ihre Schlüssel zurück; nr bestimmt Gestalt und Drehung */
export function pflanze(wald, name, type, nr, x, y, z, dreh) {
  const c = Math.cos(dreh), s = Math.sin(dreh), h = (n) => { const q = Math.sin(nr * 12.9 + n * 78.2) * 43758.5; return q - Math.floor(q); };
  return ANLAGE[type].map(([a, b, art, g], i) => { const id = `${name}_${i}`; wald.add(id, { k: ARTEN.indexOf(art), v: Math.floor(h(i) * 5), x: x + a * c + b * s, z: z - a * s + b * c, y: y - 0.02, ry: h(i + 9) * 6.28, s: g * (0.92 + h(i + 3) * 0.16), sy: g * (0.92 + h(i + 5) * 0.16), c: [0.95 + h(i) * 0.12, 1, 0.92], ph: h(i + 7) }); return id; });
}
