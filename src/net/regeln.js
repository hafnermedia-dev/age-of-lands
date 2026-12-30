// Gemeinsame Prüfregeln für Server und Browser: Plätze, Partieregeln und Befehle. Nichts aus dem Netz gelangt ungeprüft ins Spiel.
import { CIVS, LEVELS, AGES, N } from '../sim/data.js';
import { MODES, STARTS } from '../sim/modes.js';
import { KARTE, FRIEDEN, karte } from '../sim/karten.js';

export const JE_ZUG = 2, ZUG_MS = 100, PLAETZE = 4, CODE = 5, FARBZAHL = 8; // ein Zug = zwei Simulationsschritte
/** Einladungscode: fünf Zeichen ohne die verwechselbaren 0, 1, I und O */
export const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', code = (t) => String(t ?? '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, CODE);
export const TEMPO = [0.75, 1, 1.5, 2];
export const sauber = (t, n = 20) => String(t ?? '').replace(/[<>&"'`\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').trim().slice(0, n);
const eigen = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), ganz = (v, a, b, sonst) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : sonst);
export const vorgabe = () => ({ mode: 'supremacy', level: 'normal', start: 'standard', startAge: 0, frieden: 0, buendnis: true, seed: 1 + Math.floor(Math.random() * 99998), tempo: 1, ...KARTE });
export function regeln(alt, neu = {}) {
  const r = karte(alt, neu);
  if (eigen(MODES, neu.mode) && !MODES[neu.mode].hide) { if (neu.mode !== r.mode) { r.start = MODES[neu.mode].start; r.startAge = MODES[neu.mode].rules.startAge || 0; r.frieden = MODES[neu.mode].rules.treaty || 0; } r.mode = neu.mode; }
  if (eigen(LEVELS, neu.level)) r.level = neu.level; if (eigen(STARTS, neu.start)) r.start = neu.start;
  if (neu.buendnis != null) r.buendnis = neu.buendnis === true || neu.buendnis === 'true'; if (neu.frieden != null && FRIEDEN.includes(+neu.frieden)) r.frieden = +neu.frieden; if (r.mode === 'treaty' && !r.frieden) r.frieden = 10;
  if (neu.startAge != null) r.startAge = ganz(neu.startAge, 0, AGES.length - 1, 0); if (neu.seed != null) r.seed = ganz(neu.seed, 1, 99999, 7); if (TEMPO.includes(+neu.tempo)) r.tempo = +neu.tempo; return r;
}
export const volk = (c, sonst) => (eigen(CIVS, c) ? c : sonst);
export const team = (t, sonst) => ganz(t, 0, PLAETZE - 1, sonst);
/** Warum kann die Partie noch nicht beginnen? Leer, wenn alles passt. */
export function hindernis(plaetze, r) {
  const L = plaetze.filter((p) => p.art === 'mensch' || p.art === 'ki'), min = MODES[r.mode].min || 2, T = new Set(L.map((p) => p.team));
  if (L.length < min) return min > 2 ? 'Dieser Modus braucht mindestens drei Spieler.' : 'Es fehlt noch ein Mitspieler oder eine KI.';
  if (MODES[r.mode].min && T.size < L.length) return 'In diesem Modus beginnt jeder in einem eigenen Team.'; return T.size < 2 ? 'Es braucht mindestens zwei verschiedene Teams.' : '';
}
/** Startwerte der Simulation aus dem Raum; platz[i] ist der Raumplatz von Spieler i */
export function partie(plaetze, r, zufall = Math.random) {
  const platz = plaetze.map((p, i) => (p.art === 'mensch' || p.art === 'ki' ? i : -1)).filter((i) => i >= 0), L = platz.map((i) => plaetze[i]);
  const frei = Array.from({ length: PLAETZE }, (_, i) => i).filter((i) => !L.some((p) => p.ort === i)), bunt = Array.from({ length: FARBZAHL }, (_, i) => i).filter((i) => !L.some((p) => p.farbe === i)), zieh = (l) => l.splice(Math.floor(zufall() * l.length), 1)[0];
  const orte = L.map((p) => p.ort ?? zieh(frei)), farben = L.map((p) => p.farbe ?? zieh(bunt)), k = Object.fromEntries(Object.keys(KARTE).map((n) => [n, r[n]])); // wer nichts gewählt hat, bekommt einen freien Startpunkt
  return { platz, opts: { mode: r.mode, civs: L.map((p) => p.civ), teams: L.map((p) => p.team), ai: L.map((p) => p.art === 'ki'), names: L.map((p) => (p.art === 'mensch' ? p.name : '')), level: r.level, start: r.start, seed: r.seed, farben, rules: { startAge: r.startAge, treaty: r.frieden, ...(r.buendnis && L.length > 2 && new Set(L.map((p) => p.team)).size === L.length && { diplo: true }), orte, ...k }, mapN: PLAETZE, mp: true } };
}
const ERLAUBT = new Set('smart move amove patrol stop stance gather post attack build wall gate lock garrison ungarrison alarm train cancel research age ship rally trade package ally break tribute resign delete ausbau stadt regel werk pause ware ruestung entlassen strasse plan planweg planbau versetzen route bord landen ereignis frucht treppe turm staerken erhoehen soll'.split(' '));
const WORT = /^\w{1,24}$/, wort = (v) => typeof v === 'string' && WORT.test(v) && !(v in Object.prototype);
/** Lässt nur bekannte Befehle mit sinnvollen Werten durch; sonst null */
export function befehl(c) {
  if (!c || typeof c !== 'object' || !ERLAUBT.has(c.c)) return null; const o = { c: c.c };
  for (const k of ['x', 'z', 'x1', 'z1']) if (c[k] != null) { if (typeof c[k] !== 'number' || !Number.isFinite(c[k])) return null; o[k] = Math.min(N - 1, Math.max(1, c[k])); }
  for (const k of ['t', 'b', 'i', 'to', 'pol', 'n', 'id', 'rot', 'min', 'max', 'hafen']) if (c[k] != null) { if (!Number.isInteger(c[k]) || c[k] < 0 || c[k] > 1e8) return null; o[k] = c[k]; }
  for (const k of ['type', 'tech', 'card', 's', 'res', 'k', 'g', 'ziel', 'aus', 'ein']) if (c[k] != null && c[k] !== '') { if (!wort(c[k])) return null; o[k] = c[k]; }
  if (c.art != null) { if (!wort(c.art) && !(Number.isInteger(c.art) && c.art >= 0 && c.art < 10)) return null; o.art = c.art; } // Straßenart als Zahl, Mauer, Turm und Frucht als Wort
  if (c.v != null) { if (!wort(c.v) && typeof c.v !== 'boolean' && !(Number.isInteger(c.v) && c.v >= 0 && c.v <= 9999)) return null; o.v = c.v; }
  if (c.d != null) { if (c.d !== 1 && c.d !== -1) return null; o.d = c.d; }
  for (const k of ['q', 'buy', 'o', 'am', 'an', 'ja', 'alle']) if (c[k]) o[k] = true;
  for (const k of ['ids', 'nur']) if (c[k] != null) { if (!Array.isArray(c[k]) || c[k].length > 200 || !c[k].every((i) => Number.isInteger(i) && i > 0)) return null; o[k] = c[k]; }
  const muss = { move: 'xz', amove: 'xz', patrol: 'xz', smart: 'xz', build: 'xz', rally: 'xz', wall: ['x', 'z', 'x1', 'z1'], strasse: ['x', 'z', 'x1', 'z1'], plan: 'xz', versetzen: 'xzb' }[c.c]; if (muss && [...muss].some((k) => o[k] == null)) return null;
  if (['smart', 'move', 'amove', 'patrol', 'stop', 'stance', 'gather', 'attack', 'build', 'wall', 'garrison', 'bord', 'landen', 'entlassen'].includes(c.c) && !o.ids) return null;
  if (c.c === 'stance' && !['aggressive', 'defensive', 'hold'].includes(o.s)) return null; if (c.c === 'train' && o.n > 5) o.n = 5; if (c.c === 'tribute' && !(o.n > 0 && o.n <= 1000)) return null; return o;
}
