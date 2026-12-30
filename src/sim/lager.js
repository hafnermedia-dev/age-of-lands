// Eigene Bestände je Lager. p.w.lager bleibt die Summe eines Volkes, b.lg sagt, was davon in welchem Gebäude liegt.
// Wer Waren ohne Ort nimmt oder bringt (Markt, Einwohner, Bauten), ändert nur die Summe; abgleich verteilt den Unterschied einmal je Sekunde.
import * as Mh from './mathe.js';
import { WAREN, WARE } from './bau.js';
import { gilt } from './schalter.js';

/** zentrum: Platz je Ware im Stadtzentrum · umweg: Aufschlag auf die Luftlinie, solange kein Weg gesucht ist · sollMax: höchste Vorgabe · fuhre: ab so viel fehlt, lohnt ein Karren zwischen zwei Lagern */
export const LAGERWERT = { zentrum: 150, umweg: 1.3, sollMax: 500, fuhre: 4 };
export const eigene = (s) => gilt(s, 'lagerorte');
export const istLager = (b) => b.type === 'towncenter' || !!b.def.lager;
export const platzIn = (s, b) => (gilt(s, 'lagerplatz') ? (b.type === 'towncenter' ? LAGERWERT.zentrum : b.def.lager) : 99999);
export const lagerVon = (s, pid) => s.buildings.filter((b) => b.owner === pid && b.done && istLager(b));
export const liegt = (b, g) => b.lg?.[g] || 0;
/** Waren, die schon zu diesem Lager unterwegs sind */
export const kommt = (s, b, g) => { let n = 0; for (const f of s.fuhren) if (f.g === g && (f.hin ? f.um && f.b === b.id : f.l === b.id)) n += f.n; return n; };
export const raum = (s, b, g) => Math.max(0, platzIn(s, b) - liegt(b, g) - kommt(s, b, g));
/** Vorratsplatz und Kornspeicher sind für bestimmte Waren gedacht. Anderes nehmen sie nur, wenn sonst nirgends Platz ist. */
export const passt = (b, g) => !b.def.stapel || b.def.stapel.was.includes(g);
const setze = (b, g, n) => { b.lg ||= {}; if (n > 1e-6) b.lg[g] = n; else delete b.lg[g]; };

/** Nimmt aus den genannten Lagern der Reihe nach, liefert die gefundene Menge. Die Summe des Volkes ändert der Aufrufer. */
export function entnimm(L, g, n) { let r = n; for (const b of L) { if (r <= 0) break; const k = Math.min(r, liegt(b, g)); if (k > 0) { setze(b, g, liegt(b, g) - k); r -= k; } } return n - r; }
/** Legt der Reihe nach in die genannten Lager, liefert die untergebrachte Menge */
export function lege(s, L, g, n) { let r = n; for (const b of L) { if (r <= 0) break; const k = Math.min(r, Math.max(0, platzIn(s, b) - liegt(b, g))); if (k > 0) { setze(b, g, liegt(b, g) + k); r -= k; } } return n - r; }

/** Bringt die Bestände der Lager mit der Summe in Einklang. Alte Spielstände bekommen so ihre Verteilung. */
export function abgleich(s, p) {
  for (const b of s.buildings) if (b.owner === p.id && b.lg && (!b.done || !istLager(b))) delete b.lg; // abgebaut oder versetzt: die Waren ziehen in die übrigen Lager um
  const L = lagerVon(s, p.id); if (!L.length) return L; L.sort((a, b) => (b.type === 'towncenter') - (a.type === 'towncenter') || a.id - b.id); const fern = new Map(L.map((b) => [b, L[0].type === 'towncenter' && s.getrennt(L[0].x, L[0].z, b.x, b.z) ? 1 : 0])); // andere Inseln kommen zuletzt an die Reihe
  for (const g of WARE) {
    let da = 0; for (const b of L) da += liegt(b, g); const d = (p.w.lager[g] || 0) - da;
    if (d > 1e-6) { const r = d - lege(s, [...L].sort((a, b) => fern.get(a) - fern.get(b) || passt(b, g) - passt(a, g)), g, d); if (r > 1e-6) setze(L[0], g, liegt(L[0], g) + r); }
    else if (d < -1e-6) entnimm([...L].sort((a, b) => fern.get(a) - fern.get(b) || liegt(b, g) - liegt(a, g) || a.id - b.id), g, -d); // aus dem vollsten zuerst
  }
  return L;
}

/** Lager, die ein Gebäude auf dem Landweg erreicht: [Lager, Weglänge], das nächste zuerst. b.lws sind die auf Straßen gemessenen Wege. */
export function nahe(s, L, b) {
  const A = [], da = new Set(); for (const [id, d] of b.lws || []) { const o = s.ents.get(id); if (o && o.done && o.owner === b.owner && istLager(o)) { A.push([o, d]); da.add(id); } }
  for (const o of L) if (o !== b && !da.has(o.id) && !s.getrennt(o.x, o.z, b.x, b.z)) A.push([o, Mh.hypot(o.x - b.x, o.z - b.z) * LAGERWERT.umweg]);
  return A.sort((a, c) => a[1] - c[1] || a[0].id - c[0].id);
}
/** Vorgabe für ein Lager: so viel einer Ware sollen die Karren hierher schaffen. 0 hebt sie auf. */
export function sollBefehl(s, p, b, c) {
  if (!b || b.owner !== p.id || !b.done || !istLager(b) || !eigene(s) || !Object.hasOwn(WAREN, c.g) || !Number.isInteger(c.n) || c.n < 0) return false;
  const n = Math.min(c.n, LAGERWERT.sollMax, platzIn(s, b)); if (n) (b.soll ||= {})[c.g] = n; else if (b.soll) { delete b.soll[c.g]; if (!Object.keys(b.soll).length) delete b.soll; } if (b.soll && !b.lws) b.nt = null; return true;
}
/** Fuhren zwischen den Lagern: füllt Vorgaben aus dem Lager mit dem größten Überschuss. los(ziel, quelle, weg, ware, menge) schickt einen Karren und liefert false, wenn keiner mehr frei ist. */
export function umlagern(s, L, ladung, los) {
  for (const b of L) if (b.soll) for (const g in b.soll) {
    const fehlt = Math.min(b.soll[g] - liegt(b, g) - kommt(s, b, g), raum(s, b, g)); if (fehlt < LAGERWERT.fuhre) continue; let q = null, viel = LAGERWERT.fuhre - 1;
    for (const [o, d] of nahe(s, L, b)) { const n = liegt(o, g) - (o.soll?.[g] || 0); if (n > viel) { viel = n; q = [o, d]; } } if (!q) continue;
    const n = Math.floor(Math.min(fehlt, viel, ladung)); if (n > 0 && !los(b, q[0], q[1], g, n)) return;
  }
}

// ---------- Orte ----------
/** Zu einem Hafen gehören die Lager, die ihm auf demselben Land am nächsten liegen. Der Hafen selbst kommt zuerst. */
export function ort(s, H, h) {
  const d = (a, b) => (s.getrennt(a.x, a.z, b.x, b.z) ? 1e9 : Mh.hypot(a.x - b.x, a.z - b.z));
  return lagerVon(s, h.owner).filter((b) => { const e = d(b, h); return e < 1e9 && !H.some((o) => o !== h && (d(b, o) < e || (d(b, o) === e && o.id < h.id))); }).sort((a, b) => (b === h) - (a === h) || d(a, h) - d(b, h) || a.id - b.id);
}
export const imOrt = (L, g) => { let n = 0; for (const b of L) n += liegt(b, g); return n; };
export const raumIm = (s, L, g) => { let n = 0; for (const b of L) n += raum(s, b, g); return n; };
