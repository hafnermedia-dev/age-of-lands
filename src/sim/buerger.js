// Einwohner der Stadt: Steuern, Rationen, Zufriedenheit, Zuzug und Abwanderung. Alle Startwerte stehen oben, nur mathe.js, kein Zufall.
import { gilt } from './schalter.js';
import { RESOURCES, BUILDINGS } from './data.js';
import { WAREN } from './bau.js';
import { FRUCHT } from './feld.js';
import { belastung, zaehle } from './arbeit.js';
import { leer5, umziehen, bewege, pflege, wirkung, steuerkraft, wohnraum, rang } from './schichten.js';
import { zaehltWeg } from './dienst.js';
import { unfallLaune } from './unfall.js';
import { EREIGNIS, launen, faktor, ereignisTick } from './ereignis.js';
import { reizTick, zaehltReiz, stadtbild, besucher, GAST } from './reiz.js';

export const MONAT = 1200; // Ticks: ein Monat dauert eine Minute
/** Münzen je 100 Einwohner und Monat, Wirkung auf die Zufriedenheit */
export const STEUERN = [
  { name: 'Großzügige Unterstützung', gold: -100, zuf: 12 }, { name: 'Kleine Unterstützung', gold: -50, zuf: 6 }, { name: 'Steuerfrei', gold: 0, zuf: 4 },
  { name: 'Sehr niedrige Steuern', gold: 50, zuf: 2 }, { name: 'Niedrige Steuern', gold: 100, zuf: 0 }, { name: 'Normale Steuern', gold: 150, zuf: -3 },
  { name: 'Erhöhte Steuern', gold: 200, zuf: -6 }, { name: 'Hohe Steuern', gold: 300, zuf: -10 }, { name: 'Sehr hohe Steuern', gold: 400, zuf: -16 },
  { name: 'Extreme Steuern', gold: 500, zuf: -25 }, { name: 'Ausbeutung', gold: 650, zuf: -40 },
];
export const RATIONEN = [
  { name: 'Keine Rationen', teil: 0, zuf: -30 }, { name: 'Viertelration', teil: 0.25, zuf: -20 }, { name: 'Halbe Ration', teil: 0.5, zuf: -12 }, { name: 'Kleine Ration', teil: 0.75, zuf: -5 },
  { name: 'Normale Ration', teil: 1, zuf: 0 }, { name: 'Großzügige Ration', teil: 1.25, zuf: 4 }, { name: 'Anderthalbfache Ration', teil: 1.5, zuf: 7 }, { name: 'Doppelte Ration', teil: 2, zuf: 10 },
];
const VIELFALT = [0, 0, 2, 4, 6, 8, 12]; // Bonus nach Zahl der Sorten
export const EINFLUSS = {
  steuern: 'Steuern', ration: 'Rationen', vielfalt: 'Lebensmittelvielfalt', vorrat: 'Volle Speicher', hunger: 'Hungersnot', wasser: 'Wasserversorgung', wohnen: 'Wohnraum', obdachlos: 'Obdachlosigkeit',
  kirche: 'Kirche', taverne: 'Taverne', medizin: 'Medizin', hygiene: 'Badehaus', trocken: 'Häuser ohne Wasser', unsicher: 'Kriminalität', grund: 'Grundbedürfnisse', luxus: 'Annehmlichkeiten', stadtbild: 'Stadtbild', hof: 'Hofleben', arbeitslos: 'Untätige Siedler', arbeit: 'Arbeitsbedingungen', unfall: 'Arbeitsunfälle', verluste: 'Kriegsverluste', frieden: 'Lange Friedenszeit', ...Object.fromEntries(Object.keys(EREIGNIS).map((k) => [`e_${k}`, EREIGNIS[k].name])),
};
/** Ab diesem Wert gilt die Stimmung. zug: Einwohner je Monat, arbeit: Wirkung auf Ernte und Abbau */
export const STIMMUNG = [
  { ab: 95, name: 'Begeistert', zug: 20, arbeit: 1 }, { ab: 85, name: 'Sehr glücklich', zug: 14, arbeit: 0.8 }, { ab: 70, name: 'Glücklich', zug: 9, arbeit: 0.45 }, { ab: 60, name: 'Zufrieden', zug: 5, arbeit: 0.2 },
  { ab: 50, name: 'Neutral', zug: 2, arbeit: 0 }, { ab: 40, name: 'Unzufrieden', zug: -3, arbeit: 0 }, { ab: 30, name: 'Verärgert', zug: -6, arbeit: -0.5 }, { ab: 20, name: 'Wütend', zug: -10, arbeit: -1 },
  { ab: 10, name: 'Aufständisch', zug: -14, arbeit: -1.5 }, { ab: 0, name: 'Revolution', zug: -18, arbeit: -2 },
];
const ESSEN = 0.4, TEMPO = 0.4, SORTE = 3600, RUHE = 6000, KRIEG = 2400; // Nahrung je Kopf und Monat; Punkte je Sekunde; so viele Ticks zählt eine Sorte, gilt Frieden, wirken Verluste
const RUHIG = 60, BEUTE = 0.15; // bis zu dieser Größe kennt jeder jeden; so viel der Steuern verschwindet höchstens durch Diebe
const KERN = 0.3; // dieser Teil der Stadt bleibt auch in der schlimmsten Lage: Schutz vor der Abwärtsspirale
export { wohnraum, rang };
/** Münzen je Monat bei einer Steuerstufe; Unterstützung bekommt jeder Kopf gleich */
export const steuern = (v, k = v.steuer) => (STEUERN[k].gold / 100) * (STEUERN[k].gold > 0 ? steuerkraft(v) : Math.max(0, v.n));

export const stimmung = (z) => STIMMUNG.find((q) => z >= q.ab) || STIMMUNG[STIMMUNG.length - 1];
/** Szenarien behalten ihre eigene Wirtschaft, in der Sandbox ist das System abschaltbar */
export const aktiv = (s) => !s.sc && gilt(s, 'buerger');
export const neueStadt = () => ({ n: -1, raum: 0, leute: leer5(), raeume: leer5(), reif: leer5(), da: {}, steuer: 4, ration: 4, spar: 1, zuf: 50, ziel: 50, gruende: [], sorten: {}, hunger: 0, verlust: [], monat: leer(), berichte: [], alarm: -1, nass: 1, krimi: 0, reiz: null });
const leer = () => ({ steuer: 0, bank: 0, handel: 0, unterhalt: 0, essen: 0, zu: 0, ab: 0 });

/** Eine geerntete oder erlegte Sorte Nahrung merken */
export function sorte(p, s, k) { const v = p.w.stadt; if (v) v.sorten[k] = s.tick; }
export const sortenName = (k) => (k === 'bread' ? WAREN.bread.name : FRUCHT[k]?.name || RESOURCES[k]?.name || k);
export function sortenDa(p, s) { const v = p.w.stadt, L = Object.keys(v.sorten).filter((k) => s.tick - v.sorten[k] < SORTE).sort(); if ((p.w.deckung.bread || 0) > 0.25) L.push('bread'); return L; }
/** Nahrung, die die Stadt bei dieser Ration im Monat braucht */
export const bedarf = (v, r = v.ration) => Math.max(0, v.n) * ESSEN * RATIONEN[r].teil * (v.spar || 1);
export function verlust(s, p) { const v = p.w.stadt; if (v) { v.verlust.push(s.tick); if (v.verlust.length > 40) v.verlust.shift(); } }

/** Alle Einflüsse der jetzigen Lage; die Summe mit 50 ist der Zielwert. Nichts wird über die Zeit aufaddiert. */
export function einfluesse(s, p, B) {
  const v = p.w.stadt, w = p.w, G = [], dazu = (k, n) => { n = Math.round(n); if (n) G.push([k, n]); }, hat = (...t) => B.some((b) => t.includes(b.type) && (!b.def.unterhalt || p.coin > 0));
  const sz = gilt(s, 'steuern') ? STEUERN[v.steuer].zuf : 0, kost = gilt(s, 'verpflegung'); dazu('steuern', v.steuer < 2 && p.coin <= 0 ? 0 : sz < 0 ? sz * (1 - (w.burg?.ordnung || 0)) : sz);
  if (kost) if (v.hunger > 0) dazu('hunger', -35 * v.hunger); else { dazu('ration', RATIONEN[v.ration].zuf); if (v.ration > 2) dazu('vielfalt', VIELFALT[Math.min(6, sortenDa(p, s).length)]); if (v.ration > 3 && p.food > bedarf(v) * 3 + 50) dazu('vorrat', 5); }
  const [will, da] = w.wasser; if (will > da) dazu('wasser', -15 * (1 - da / will)); else if (hat('well', 'aqueduct', 'waterworks', 'burgbrunnen')) dazu('wasser', 8 * v.nass);
  const frei = v.raum ? 1 - v.n / v.raum : -1; if (frei >= 0) dazu('wohnen', 10 * Math.min(1, frei / 0.25)); else dazu('obdachlos', v.raum ? 25 * Math.max(-1, frei * 2.5) : -25);
  const E = v.da; dazu('kirche', 6 * E.kirche); dazu('taverne', 8 * E.taverne); dazu('medizin', 8 * E.medizin); dazu('hygiene', 5 * E.hygiene); dazu('trocken', -12 * (1 - v.nass)); dazu('unsicher', -10 * v.krimi);
  const [gr, lu] = gilt(s, 'ansprueche') ? wirkung(p) : [0, 0]; dazu('grund', gr); dazu('luxus', lu);
  dazu('stadtbild', zaehltReiz(s) && v.reiz ? stadtbild(v.reiz) : Math.min(10, 3 * ['theatre', 'cathedral', 'aqueduct', 'parliament', 'arch', 'university', 'burggarten', 'thronsaal'].filter((t) => hat(t)).length));
  dazu('hof', w.burg?.hof || 0);
  let alle = 0, faul = 0; for (const u of s.units) if (u.owner === p.id && u.type === 'settler') { alle++; if (!u.order) faul++; } if (alle > 4 && faul / alle > 0.2) dazu('arbeitslos', -10 * Math.min(1, (faul / alle - 0.2) * 2));
  dazu('arbeit', belastung(B, alle)); dazu('unfall', unfallLaune(p, alle));
  const tot = v.verlust.filter((t) => s.tick - t < KRIEG).length; dazu('verluste', -Math.min(10, tot)); if (!tot && s.tick > RUHE && s.tick - (v.verlust[v.verlust.length - 1] ?? 0) > RUHE) dazu('frieden', 5);
  for (const [k, n] of launen(p)) dazu(k, n);
  return G;
}

/** Zahl der Truppen, auch in Gebäuden und an Bord */
export function heer(s, p) {
  const z = (n, u) => n + (u.owner === p.id && !u.def.tags.includes('civil') ? 1 : 0) + (u.inside || []).reduce(z, 0); return s.units.reduce(z, 0) + s.buildings.reduce((n, b) => (b.owner === p.id ? b.inside.reduce(z, n) : n), 0);
}
/** Zuzug in freie Häuser, Abwanderung bis auf einen Kern, in Einwohnern; wer keine Wohnung hat, geht zuerst. sek: Dauer in Sekunden */
export function zuzug(v, sek = 1) {
  let zug = (stimmung(v.zuf).zug * Math.max(1, v.raum / 100) * sek) / 60; if (v.n > v.raum) zug = Math.min(zug, (-Math.max(6, (v.n - v.raum) * 0.5) * sek) / 60);
  return zug > 0 ? Math.min(zug, v.raum - v.n) : -Math.min(-zug, Math.max(0, v.n - v.raum * KERN));
}
/** Einmal je Sekunde und Spieler, nach Netzen und Handel. bank, handel, unterhalt: Münzen dieser Sekunde */
export function stadtTick(s, p, B, geld) {
  const v = (p.w.stadt ||= neueStadt()), alt = stimmung(v.zuf); if (!v.leute) Object.assign(v, { leute: leer5(), reif: leer5(), da: {} }); // Spielstände vor den Schichten
  v.raeume = leer5(); for (const b of B) { const k = wohnraum(b); if (k) v.raeume[rang(b)] += k; } v.raum = v.raeume.reduce((a, b) => a + b, 0);
  if (v.n < 0) v.n = Math.floor(v.raum * 0.6); if (v.n > 0 && !v.leute.some((k) => k)) v.leute = v.raeume.map((k) => (v.raum ? (v.n * k) / v.raum : 0)); umziehen(v); pflege(s, p, B);
  v.krimi = zaehltWeg(s) ? Math.max(0, Math.min(1, (v.n - RUHIG) / 240)) * (1 - v.da.sicherheit) : 0; if (zaehltReiz(s)) reizTick(s, p, B); else v.reiz = null;
  if (!v.raum && v.n < 1) { v.n = 0; p.w.zuf = 0; return; } // Heerlager ohne Häuser
  v.spar = [...new Set(B.map((b) => b.type))].reduce((n, t) => n * (BUILDINGS[t].spart || 1), 1); // jede Art zählt einmal
  // Essen: was fehlt, spürt die Stadt nach und nach
  const will = gilt(s, 'verpflegung') ? bedarf(v) / 60 : 0, isst = Math.min(p.food, will), M = v.monat; p.food -= isst; M.essen += isst; if (isst > 0) zaehle(s, p, 'v', 'food', isst); v.hunger = Math.min(1, Math.max(0, v.hunger + (will > 0 && isst < will * 0.99 ? 0.05 : -0.05)));
  const gast = zaehltReiz(s) ? besucher(v) / 60 : 0; if (gast > 0) { M.gaeste = (M.gaeste || 0) + gast; M.fremd = (M.fremd || 0) + gast * GAST; p.coin += gast * GAST; p.stats.gathered += gast * GAST; }
  ereignisTick(s, p, B); M.bank += geld.bank; M.handel += geld.handel; M.unterhalt += geld.unterhalt;
  v.gruende = einfluesse(s, p, B); v.ziel = Math.max(0, Math.min(100, v.gruende.reduce((n, g) => n + g[1], 50)));
  v.zuf += Math.max(-TEMPO, Math.min(TEMPO, v.ziel - v.zuf)); const q = stimmung(v.zuf);
  const zug = zuzug(v); bewege(v, zug); if (zug > 0) M.zu += zug; else M.ab -= zug;
  p.w.zuf = q.arbeit;
  // Gemeldet wird eine Stufe erst, wenn sie deutlich erreicht ist; an der Grenze springt sonst jede Sekunde die Meldung
  v.sagt ??= alt.ab; if (q.ab !== v.sagt && (q.ab > v.sagt ? v.zuf >= q.ab + 2 : v.zuf < v.sagt - 2)) { const auf = q.ab > v.sagt; v.sagt = q.ab; if (s.tick > 200) s.emit('stimmung', { p: p.id, name: q.name, auf }); }
  if (v.hunger >= 0.3 && v.alarm !== 1) { v.alarm = 1; s.emit('hunger', { p: p.id }); } else if (!v.hunger) v.alarm = 0;
  // Monatsende: Steuern und Bericht
  if (Math.floor(s.tick / MONAT) !== Math.floor((s.tick - 20) / MONAT) && s.tick >= MONAT) {
    const st = gilt(s, 'steuern') ? steuern(v) : 0; M.steuer = st < 0 ? -Math.min(p.coin, -st) : st * (v.hunger >= 1 ? 0.5 : 1) * faktor(p, 'steuer'); p.coin += M.steuer; if (M.steuer > 0) p.stats.gathered += M.steuer;
    if (v.krimi > 0.05 && M.steuer > 0) { M.diebstahl = M.steuer * v.krimi * BEUTE; p.coin = Math.max(0, p.coin - M.diebstahl); }
    if (v.zuf < 20 && !p.w.burg?.schatz) { M.pluenderung = p.coin * (v.zuf < 10 ? 0.1 : 0.05); p.coin -= M.pluenderung; s.emit('aufruhr', { p: p.id, n: Math.round(M.pluenderung) }); }
    v.berichte.push({ t: s.tick, n: Math.round(v.n), zuf: Math.round(v.zuf), geld: Math.round(p.coin), heer: heer(s, p), ...M }); if (v.berichte.length > 12) v.berichte.shift(); v.monat = leer(); s.emit('monat', { p: p.id, n: Math.round(M.steuer) });
  }
}
export const saldo = (m) => m.steuer + m.bank + m.handel - m.unterhalt + (m.fremd || 0) - (m.diebstahl || 0) - (m.pluenderung || 0);

export function stadtBefehl(s, p, c) {
  const v = p.w.stadt, L = { steuer: STEUERN, ration: RATIONEN }[c.k]; if (!v || !L || !aktiv(s) || !Number.isInteger(c.v) || !L[c.v]) return false; v[c.k] = c.v; return true;
}
/** Computergegner: so viel Steuer, wie die Stimmung verträgt, und Rationen nach Vorrat */
export function verwalte(s, p) {
  const v = p.w.stadt; if (!v || !aktiv(s)) return; const vor = p.food / Math.max(1, bedarf(v, 4)); let r = p.food < 60 ? 2 : vor < 2 ? 3 : vor > 25 ? 5 : 4;
  const ohne = v.ziel - STEUERN[v.steuer].zuf - RATIONEN[v.ration].zuf + RATIONEN[r].zuf; let t = 2; for (let i = 3; i < 9; i++) if (ohne + STEUERN[i].zuf >= 63) t = i; if (p.w.er?.aktiv.some((e) => e.k === 'steueraufstand')) t = Math.min(t, 5); return { steuer: t, ration: r };
}
