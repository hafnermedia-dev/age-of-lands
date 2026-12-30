// Wer auf einem Feld steht, das ein Gebäude, eine Mauer oder ein Baum neu belegt, tritt an den Rand.
// Gilt für Bauen, Versetzen, Sofortbau im Sandkasten und alte Spielstände gleichermaßen, weil jede Figur in jedem Schlag selbst nachsieht.
import * as Mh from './mathe.js';
import { N } from './data.js';

const WEITE = 14, SCHRITT = 0.11;
const feld = (x, z) => (z | 0) * N + (x | 0);
/** Steht die Figur in etwas Festem? Wehrgänge, eigene Tore und Arbeiter in ihrer Werkstatt zählen nicht. */
export function steckt(s, u) { if (u.o || u.fern || u.innen || u.def.see) return false; const i = feld(u.x, u.z); if (!s.occ[i]) return false; s.path.who = u.owner; return !s.path.opens(i); }

/** Nächstes freies Feld am Rand; keine Lücke, aus der kein Weg hinausführt, und möglichst nicht dort, wohin schon andere treten */
function rand(s, u) {
  const P = s.path, cx = u.x | 0, cz = u.z | 0, belegt = new Map(); P.who = u.owner; P.mr ||= new Uint32Array(N * N);
  for (const q of s.units) if (q !== u && Mh.hypot(q.x - u.x, q.z - u.z) < WEITE) { const [x, z] = q.raus || [q.x, q.z], i = feld(x, z); belegt.set(i, (belegt.get(i) || 0) + 1); }
  let best = null, bd = 1e9, not = null;
  for (let r = 1; r <= WEITE && r - 1 < bd; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== r || !P.freeAt(cx + dx, cz + dz)) continue; const x = cx + dx + 0.5, z = cz + dz + 0.5, i = feld(x, z), d = Mh.hypot(x - u.x, z - u.z) + (belegt.get(i) || 0) * 0.9; if (d >= bd) continue;
    if (P.insel(i, P.mr, null) === 1) { not ||= [x, z]; continue; } best = [x, z]; bd = d;
  }
  return best || not;
}
/** Ein Schritt hinaus. true: Die Figur ist noch damit beschäftigt, ihr Auftrag wartet so lange. */
export function machtPlatz(s, u) {
  const drin = steckt(s, u); if (!drin && !u.raus) return false;
  if (!drin && (++u.raus[2] > 14 || Mh.hypot(u.raus[0] - u.x, u.raus[1] - u.z) < 0.12)) { delete u.raus; u.path = null; u.key = ''; u.stuck = 0; return false; } // bis zur Mitte des freien Felds, nicht nur bis zur Wand
  s.path.who = u.owner; if (!u.raus || !s.path.freeAt(u.raus[0], u.raus[1])) { u.raus = rand(s, u); if (!u.raus) { delete u.raus; return false; } u.raus[2] = 0; }
  const dx = u.raus[0] - u.x, dz = u.raus[1] - u.z, d = Mh.hypot(dx, dz) || 1, k = Math.min(d, SCHRITT); u.path = null; u.moving = true; s.turn(u, Mh.atan2(dx, dz), 0.35); s.setAnim(u, 'walk'); u.x += (dx / d) * k; u.z += (dz / d) * k; return true;
}
