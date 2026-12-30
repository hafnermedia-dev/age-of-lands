// Arbeitsunfälle: Wer in einem Betrieb arbeitet, kann sich verletzen. Der Verletzte geht zur nächsten Apotheke oder ins Krankenhaus, sonst nach Hause, genest und kehrt an seine Arbeit zurück.
// Gewürfelt wird wie bei den Ereignissen aus Karte, Zeit und Gebäude, damit alle Rechner einer Partie dasselbe sehen. Der Stand steht am Siedler (u.wund) und in p.w.unf.
import { gilt } from './schalter.js';
import { wurf } from './ereignis.js';
import { wohnraum } from './schichten.js';
import * as Mh from './mathe.js';

/** Startwerte. je: Unfälle je Arbeiter und Sekunde bei normaler Arbeit · ab: so viele Takte bleibt es anfangs ruhig · matt: so viel gefährlicher macht volle Erschöpfung · sturz: Takte am Boden
    arzt, ohne: Sekunden bis zur Genesung mit und ohne Pflege · weg: längstens so viele Sekunden bis zum Arzt · weit: so weit wird ein Arzt gesucht · leben: Anteil der Gesundheit, der nach dem Unfall bleibt */
export const UNFALL = { je: 1 / 2400, ab: 3600, matt: 2, sturz: 56, arzt: 20, ohne: 50, weg: 60, weit: 60, leben: 0.45, monat: 1200, laune: 40, hoechstens: 8 };
/** Gefahr je Art des Betriebs; LASTEN je Stufe der Arbeitsbedingungen (LAST in arbeit.js) */
const GEFAHR = { land: 0.5, essen: 0.6, rohstoff: 1.5, handwerk: 1, industrie: 1.8, energie: 1.6, militaer: 1.4 }, LASTEN = [0.4, 0.7, 1, 1.8, 2.8];
export const AERZTE = ['hospital', 'pharmacy'];

/** Wie gefährlich ist die Arbeit hier? 1 = gewöhnlicher Betrieb in gutem Zustand */
export const gefahr = (b) => (GEFAHR[b.def.kat] ?? 1) * LASTEN[b.last ?? 2] * (1 + UNFALL.matt * (b.muede || 0));
export const zaehltUnfall = (s) => gilt(s, 'unfaelle');
/** Unfälle des letzten Monats */
export const unfaelle = (s, p) => (p.w.unf || []).filter((t) => s.tick - t < UNFALL.monat).length;

/** Nächster Ort der Pflege: Arzt, sonst ein Wohnhaus */
function pflege(s, u) {
  let best = null, bw = 1e9, arzt = false; for (const b of s.buildings) {
    if (b.owner !== u.owner || !b.done || b.brand) continue; const a = AERZTE.includes(b.type); if (!a && !wohnraum(b)) continue; if (arzt && !a) continue; const d = Mh.hypot(b.x - u.x, b.z - u.z); if ((a && d > UNFALL.weit) || s.getrennt(u.x, u.z, b.x, b.z)) continue;
    if ((a && !arzt) || d < bw) { best = b; bw = d; arzt ||= a; }
  }
  return [best, arzt];
}
/** Verletzt einen Siedler bei der Arbeit; sein Auftrag bleibt bestehen, sein Arbeitsplatz wird frei */
export function verletze(s, p, b, u) {
  const [h, arzt] = pflege(s, u), o = u.order; if (o?.p != null) { const L = s.plaetze.get(b.id); if (L?.get?.(o.p) === u.id) L.delete(o.p); } if (o) { o.da = 0; o.on = false; }
  u.wund = { b: b.id, h: h?.id || 0, arzt, von: s.tick, bis: 0 }; u.hp = Math.max(1, Math.min(u.hp, u.maxHp * UNFALL.leben)); u.path = null; u.key = ''; u.eng = 0; s.setAnim(u, 'sturz', true);
  (p.w.unf ||= []).push(s.tick); if (p.w.unf.length > 60) p.w.unf.shift(); s.emit('unfall', { p: p.id, b: b.id, id: u.id, x: u.x, z: u.z, arzt });
}
/** Einmal je Sekunde und Spieler */
export function unfallTick(s, p, B) {
  p.w.wunde = unfaelle(s, p); if (s.sc || s.tick < UNFALL.ab || !zaehltUnfall(s)) return;
  for (const b of B) {
    if (!b.def.jobs || !b.workers || !(b.eff > 0) || wurf(s, b.id, 31) >= b.workers * UNFALL.je * gefahr(b)) continue;
    const L = s.units.filter((u) => u.owner === p.id && !u.wund && u.order?.t === 'gather' && u.order.id === b.id && u.order.on); if (L.length) verletze(s, p, b, L[Math.floor(wurf(s, b.id, 32) * L.length)]);
  }
}
/** Ein Takt eines Verletzten. true: er tut nichts anderes. Der Weg aus dem Betrieb hinaus liegt in beruf.js: hinaus. */
export function wundSchritt(s, u) {
  const w = u.wund; if (!zaehltUnfall(s)) { gesund(s, u); return false; } const t = s.tick - w.von;
  if (t < UNFALL.sturz) { u.path = null; s.setAnim(u, 'sturz'); return true; } if (u.innen) return false;
  if (!w.bis) {
    let h = s.ents.get(w.h); if (!h || !h.done || h.owner !== u.owner) { const [n, arzt] = pflege(s, u); h = n; w.h = n?.id || 0; w.arzt = arzt; }
    if (h && t < UNFALL.sturz + UNFALL.weg * 20 && !((u.tries || 0) > 3) && !s.approach(u, h, 0.8)) return true;
    w.bis = s.tick + 20 * (w.arzt && h && s.gap(u, h) < 4 ? UNFALL.arzt : UNFALL.ohne); u.tries = 0; u.path = null; u.key = '';
  }
  s.setAnim(u, 'genesen'); if (s.tick >= w.bis) { gesund(s, u); return false; } const rest = w.bis - s.tick; u.hp += (u.maxHp - u.hp) / rest; return true;
}
function gesund(s, u) { delete u.wund; u.path = null; u.key = ''; u.stuck = u.tries = 0; s.setAnim(u, 'idle'); }
/** Wirkung auf die Stimmung: gemessen an der Zahl der Siedler, gemildert durch gute Medizin */
export const unfallLaune = (p, siedler) => (p.w.wunde && siedler ? -Math.min(UNFALL.hoechstens, ((UNFALL.laune * p.w.wunde) / siedler) * (1 - 0.5 * (p.w.stadt?.da.medizin || 0))) : 0);
