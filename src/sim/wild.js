// Erlegtes Wild: Die Nahrung daran ist begrenzt. Nach einer Schonzeit verdirbt sie, bis nur das Gerippe übrig ist.
import { gilt } from './schalter.js';

/** Schläge (20 je Sekunde): so lange bleibt ein Tier frisch, danach verdirbt ein volles Tier in dieser Zeit */
export const FRISCH = 2400, FAUL = 2400;
const haelt = (s) => s.sb?.infinite || !gilt(s, 'verfall');
/** Einmal je Schlag für jedes erlegte Tier. Ältere Spielstände kennen den Zeitpunkt nicht, dort beginnt die Frist jetzt. */
export function verdirbt(s, d) { d.tod ??= s.tick; d.px = d.x; d.pz = d.z; if (haelt(s) || s.tick - d.tod <= FRISCH) return; d.amount -= d.max / FAUL; if (d.amount <= 0.001) s.removeRes(d); }
/** Für das Auswahlfenster: Zustand und Sekunden, bis die Nahrung zu verderben beginnt */
export function zustand(s, d) { if (!d.dead) return { name: 'lebt' }; if (haelt(s)) return { name: 'haltbar' }; const rest = FRISCH - (s.tick - (d.tod ?? s.tick)); return rest > 0 ? { name: 'frisch', rest: Math.ceil(rest / 20) } : { name: 'verdirbt' }; }
