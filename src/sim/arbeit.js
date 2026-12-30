// Führung der Betriebe: Arbeitsbedingungen, Erschöpfung, Streik, Vorrang, Bestandsgrenzen, selbsttätiger Handel und die gemessene Warenbilanz.
import { gilt } from './schalter.js';
import { WAREN, WARE } from './bau.js';

/** Arbeitsbedingungen eines Betriebs. tempo: Leistung, zuf: Wirkung auf die Stimmung, müde: Erschöpfung je Sekunde */
export const LAST = [
  { name: 'Extrem entspannt', tempo: 0.5, zuf: 15, muede: -1 / 60 }, { name: 'Entspannt', tempo: 0.75, zuf: 8, muede: -1 / 90 }, { name: 'Normal', tempo: 1, zuf: 0, muede: -1 / 180 },
  { name: 'Überstunden', tempo: 1.25, zuf: -8, muede: 1 / 480 }, { name: 'Schichtbetrieb', tempo: 1.5, zuf: -18, muede: 1 / 240 },
];
export const VORRANG = ['Nachrangig', 'Normal', 'Vorrangig'];
export const STREIK = 20, AUFSTAND = 10, WIEDER = 5; // unter STREIK ruhen Betriebe mit Überstunden, unter AUFSTAND alle außer Landwirtschaft und Lebensmitteln
const MATT = 0.3; // so viel Leistung kostet volle Erschöpfung
const EIMER = 6, SPANNE = 200; // Bilanz: sechs Abschnitte zu zehn Sekunden

export const last = (b) => LAST[b.last ?? 2];
/** Leistung der Belegschaft: Arbeitsbedingungen abzüglich Erschöpfung */
export const kraft = (b) => last(b).tempo * (1 - MATT * (b.muede || 0));
export const ruht = (b) => !!(b.pause || b.streik);

/** Zählt Hergestelltes ('e') und Verbrauchtes ('v') für die Bilanz */
export function zaehle(s, p, k, g, n) {
  const a = Math.floor(s.tick / SPANNE), L = (p.w.fluss ||= []); let q = L[L.length - 1]; if (!q || q.a !== a) { L.push((q = { a, e: {}, v: {} })); while (L.length > EIMER + 1) L.shift(); } q[k][g] = (q[k][g] || 0) + n;
}
/** Hergestellt und verbraucht in den letzten sechs vollen Abschnitten, also in einer Minute */
export function bilanz(s, p, g) { const a = Math.floor(s.tick / SPANNE); let e = 0, v = 0; for (const q of p.w.fluss || []) if (q.a < a && q.a >= a - EIMER) { e += q.e[g] || 0; v += q.v[g] || 0; } return [e, v]; }

const LEER = { min: 0, max: 0, kauf: false, verkauf: false };
export const regel = (p, g) => p.w.regel?.[g] || LEER;
/** Was Betriebe und Einwohner nehmen dürfen: der Mindestbestand bleibt für Bauten liegen */
export const frei = (p, g) => Math.max(0, (p.w.lager[g] || 0) - regel(p, g).min);
/** Bis hierhin wird eingelagert; mit selbsttätigem Verkauf bis zum Rand, denn der Überschuss geht an den Markt */
export const grenze = (p, g) => { const r = regel(p, g); return r.max && !r.verkauf ? Math.min(p.w.kap, r.max) : p.w.kap; };

export function regelBefehl(p, c) {
  if (!Object.hasOwn(WAREN, c.g) || !Object.hasOwn(LEER, c.k)) return false; const r = { ...regel(p, c.g) };
  if (c.k === 'kauf' || c.k === 'verkauf') r[c.k] = !!c.v; else { if (!Number.isInteger(c.v) || c.v < 0 || c.v > 5000) return false; r[c.k] = c.v; if (r.max && r.min > r.max) r[c.k === 'min' ? 'max' : 'min'] = c.v; }
  (p.w.regel ||= {})[c.g] = r; return true;
}
/** Arbeitsbedingungen und Vorrang; alle: gilt für jeden eigenen Betrieb derselben Art */
export function werkBefehl(s, p, b, c) {
  if (!b || b.owner !== p.id || !b.def.jobs || !Number.isInteger(c.v) || !(c.k === 'last' ? LAST : c.k === 'vorrang' ? VORRANG : [])[c.v]) return false;
  for (const q of c.alle ? s.buildings.filter((o) => o.owner === p.id && o.type === b.type) : [b]) q[c.k] = c.v; return true;
}

/** Einmal je Sekunde: Erschöpfung und Streik */
export function schicht(s, p, B, zuf) {
  if (!gilt(s, 'belastung')) { for (const b of B) if (b.def.jobs) { b.muede = 0; b.streik = false; } return; }
  let neu = 0, alt = 0;
  for (const b of B) {
    if (!b.def.jobs) continue; if (b.streik) alt++;
    const m = b.workers && !b.streik ? last(b).muede : LAST[0].muede; if (m > 0 || b.muede) b.muede = Math.max(0, Math.min(1, (b.muede || 0) + m));
    const stock = b.streik ? WIEDER : 0, hart = (b.last ?? 2) > 2 && zuf < STREIK + stock, alle = zuf < AUFSTAND + stock && b.def.kat !== 'land' && b.def.kat !== 'essen', st = hart || alle; if (st && !b.streik) neu++; if (st || b.streik) b.streik = st;
  }
  if (neu && !alt) s.emit('streik', { p: p.id });
}
/** Wirkung der Arbeitsbedingungen auf die Stimmung, nach dem Anteil der betroffenen Siedler */
export function belastung(B, siedler) { let n = 0; for (const b of B) if (b.def.jobs && b.workers) n += Math.min(b.workers, b.def.jobs) * last(b).zuf; return siedler ? n / siedler : 0; }

/** Computergegner: Lebensmittel zuerst, Überstunden nur bei guter Laune und echtem Mangel, Überschüsse verkaufen. Liefert höchstens einen Befehl. */
export function werkPlan(p, B, m, zuf) {
  for (const b of B) {
    if (!b.def.jobs) continue; const v = b.def.kat === 'essen' || b.type === 'farm' ? 2 : 1; if ((b.vorrang ?? 1) !== v) return { c: 'werk', k: 'vorrang', b: b.id, v };
    const eng = (p.w.wunde || 0) < 3 && Object.keys(b.def.aus || {}).some((g) => m[g] > 0.6), jetzt = b.last ?? 2, soll = zuf < 40 ? 1 : jetzt > 2 ? (zuf > 52 && eng && (b.muede || 0) < 0.7 ? 3 : 2) : zuf > 60 && eng && (b.muede || 0) < 0.2 ? 3 : jetzt < 2 && zuf < 50 ? 1 : 2; if (jetzt !== soll) return { c: 'werk', k: 'last', b: b.id, v: soll };
  }
  for (const g of WARE) { const r = regel(p, g), max = Math.round(p.w.kap * 0.7); if ((p.w.lager[g] || 0) > p.w.kap * 0.85 && (!r.verkauf || r.max > max + 60)) return r.verkauf ? { c: 'regel', g, k: 'max', v: max } : { c: 'regel', g, k: r.max === max ? 'verkauf' : 'max', v: r.max === max ? true : max }; }
  return null;
}
