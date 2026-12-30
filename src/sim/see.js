// Seefahrt: Fahrwasser, Küstengebäude mit Kai, Schiffe, Überseehäfen und selbsttätige Handelsrouten. Alle Startwerte stehen oben.
// Ein Schiff ist eine Einheit mit def.see: Es sucht seinen Weg auf einem eigenen Raster (s.see) und verlässt auf Handelsfahrt die Karte (u.fern).
import { gilt } from './schalter.js';
import * as Mh from './mathe.js';
import { N, DT, BUILDINGS, UNITS } from './data.js';
import { WAREN } from './bau.js';
import { PathFinder } from './path.js';
import { faktor, knapp, laeuft } from './ereignis.js';
import { vorrat } from './wirtschaft.js';
import { zaehle } from './arbeit.js';
import { landNeu } from './landung.js';
import { eigene, ort, imOrt, raumIm, entnimm, lege } from './lager.js';

/** Überseehäfen: Fahrzeit je Richtung in Sekunden, Aufschlag für gesuchte und Preis für angebotene Waren im Verhältnis zum Grundpreis */
export const UEBERSEE = {
  nordhaven: { name: 'Nordhaven', text: 'Fischer und Bergleute im kalten Norden.', fahrt: 20, will: { food: 1.5, grain: 1.5, bread: 1.4, wine: 1.6, cloth: 1.4, cheese: 1.4, ropes: 1.5, barrels: 1.4 }, hat: { wood: 1, ore: 0.8, coal: 0.8, iron: 0.85, wool: 0.8, hides: 0.8 } },
  sanktalda: { name: 'Sankt Alda', text: 'Reiche Handelsstadt mit Werkstätten und Märkten.', fahrt: 28, will: { wood: 1.4, furniture: 1.5, jewelry: 1.4, planks: 1.6, wool: 1.4, beer: 1.4, cheese: 1.5, leather: 1.4, smoked: 1.4 }, hat: { clothes: 0.85, tools: 0.85, glass: 0.85, muskets: 0.9, uniforms: 0.9, ammo: 0.9, paper: 0.85 } },
  merinbucht: { name: 'Merinbucht', text: 'Junge Kolonie, die alles zum Bauen verkauft und Verpflegung sucht.', fahrt: 34, will: { bread: 1.7, flour: 1.6, tools: 1.6, clothes: 1.5, horses: 1.4, machines: 1.4, pikes: 1.5, saddles: 1.4 }, hat: { stone: 0.75, clay: 0.75, bricks: 0.8, sand: 0.75, planks: 0.8, hemp: 0.8 } },
  zimtinseln: { name: 'Zimtinseln', text: 'Ferne Inseln im warmen Süden. Lange Fahrt, beste Preise.', fahrt: 46, will: { tools: 1.6, iron: 1.6, clothes: 1.6, beer: 1.8, glass: 1.7, furniture: 1.6, bricks: 1.8, wood: 1.7, books: 1.6 }, hat: { food: 0.7, grapes: 0.7, wine: 0.75, cloth: 0.8, jewelry: 0.8 } },
};
/** tiefe: Boden so weit unter dem Wasserspiegel trägt ein Schiff · kai: so weit reicht ein Steg höchstens · laden: Zeit am Kai · rest: kleinste Ladung, für die ein Schiff ausläuft
 *  kasse: höchstens dieser Teil des Geldes geht als Einkaufskasse an Bord
 *  druck: Preisänderung je Stück · erholt: Rückkehr zum Grundpreis je Monat · beute: Anteil der Ladung für den Kaperer · werft: Reparatur je Sekunde · turm: Leuchtturm beschleunigt Fahrten */
export const SEEWERT = { tiefe: 0.7, kai: 8, laden: 130, rest: 8, druck: 0.0035, erholt: 0.25, tief: 0.45, hoch: 1.6, beute: 0.6, werft: 9, turm: 0.18, routen: 8, eskorte: 2, kasse: 0.5 };
const GRUND = { food: 1, wood: 1.3 }; // Nahrung und Holz haben keinen Warenpreis
export const ladung = (type) => UNITS[type].laden || 0;
export const istSchiff = (u) => !!u.def.see;
export const wareName = (g) => WAREN[g]?.name;
/** Szenarien haben feste Regeln; im Sandkasten ist der Seehandel abschaltbar */
export const zaehltSee = (s) => !s.sc && gilt(s, 'seehandel');

// ---------- Fahrwasser ----------
/** Raster des tiefen Wassers. Ein Feld ist befahrbar, wenn es und seine Nachbarn tief genug sind; meer sagt, was mit dem Kartenrand verbunden ist. */
export function seeNeu(s) {
  const W = N + 1, h = s.map.h, deck = s.map.deck, tief = new Uint8Array(N * N); s.see ||= new PathFinder(new Uint8Array(N * N), new Uint8Array(N * N)); const T = s.see.terrain, M = (s.meer = new Uint8Array(N * N));
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = z * W + x; tief[z * N + x] = Math.max(h[i], h[i + 1], h[i + W], h[i + W + 1]) < -SEEWERT.tiefe && !deck?.[z * N + x] ? 1 : 0; }
  T.fill(1); for (let z = 2; z < N - 2; z++) for (let x = 2; x < N - 2; x++) { const i = z * N + x; if (tief[i] && tief[i - 1] && tief[i + 1] && tief[i - N] && tief[i + N]) T[i] = 0; }
  const st = []; for (let k = 2; k < N - 2; k++) for (const i of [2 * N + k, (N - 3) * N + k, k * N + 2, k * N + N - 3]) if (!T[i] && !M[i]) { M[i] = 1; st.push(i); }
  while (st.length) { const i = st.pop(); for (const o of [1, -1, N, -N]) if (!T[i + o] && !M[i + o]) { M[i + o] = 1; st.push(i + o); } }
  s.seeAlt = false; landNeu(s); for (const b of s.buildings || []) if (b.def.kueste && (!b.kai || T[(b.kai.z | 0) * N + (b.kai.x | 0)])) { b.kai = kaiFinden(s, b.type, b.x, b.z, b.id); delete b.raus; } else if (b.raus && T[(b.raus[1] | 0) * N + (b.raus[0] | 0)]) delete b.raus;
}
export const fahrwasser = (s) => { if (!s.see || s.seeAlt) seeNeu(s); return s.see; };
/** Raster, auf dem eine Einheit läuft oder fährt */
export const raster = (s, u) => (u.def.see ? fahrwasser(s) : s.path);

/** Nächster Liegeplatz vor einem Küstengebäude: { rot, x, z, l }. Das Gebäude dreht sich von selbst zum Wasser. */
export function kaiFinden(s, type, x, z, eigen = 0) {
  const d = BUILDINGS[type], T = fahrwasser(s).terrain, r = d.size / 2; let best = null;
  for (let rot = 0; rot < 4; rot++) {
    const dx = [0, 1, 0, -1][rot], dz = [1, 0, -1, 0][rot];
    for (let l = 1; l <= SEEWERT.kai; l++) {
      const X = x + dx * (r + l - 0.5), Z = z + dz * (r + l - 0.5), i = (Z | 0) * N + (X | 0); if (X < 2 || Z < 2 || X > N - 3 || Z > N - 3) break;
      if ((s.occ[i] && s.occ[i] !== eigen) || s.h(X, Z) > 1.6) break; if (T[i] || (d.kueste === 2 && !s.meer[i])) continue; if (!best || l < best.l) best = { rot, x: (X | 0) + 0.5, z: (Z | 0) + 0.5, l }; break;
    }
  }
  return best;
}
/** Wo Schiffe dieses Hafens die Karte verlassen */
export function ausfahrt(s, b) {
  if (b.raus) return b.raus; const T = fahrwasser(s).terrain; if (!b.kai) return null; const von = (b.kai.z | 0) * N + (b.kai.x | 0), da = new Uint8Array(N * N), q = [von]; da[von] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % N, z = (i / N) | 0; if (x === 2 || z === 2 || x === N - 3 || z === N - 3) return (b.raus = [x + 0.5, z + 0.5]); for (const o of [1, -1, N, -N]) if (!da[i + o] && !T[i + o]) { da[i + o] = 1; q.push(i + o); } }
  return null;
}

// ---------- Bewegung ----------
/** Ein Schiff nimmt Fahrt auf, dreht schwerfällig und wird in der Kurve langsamer. Rückgabe: angekommen */
export function segle(s, u, speed) {
  const w = u.path && u.path[u.pi]; if (!w) { u.path = null; u.v = (u.v || 0) * 0.9; return true; }
  const dx = w[0] - u.x, dz = w[1] - u.z, d = Mh.hypot(dx, dz), a = Mh.atan2(dx, dz); let q = a - u.dir; q = Mh.atan2(Mh.sin(q), Mh.cos(q)); const dreh = u.def.wende; u.dir += Math.max(-dreh, Math.min(dreh, q));
  const letzt = u.pi === u.path.length - 1, voll = (speed || u.def.speed) * (s.pace || 1), soll = voll * Math.max(0.12, Mh.cos(q)) * (letzt ? Math.min(1, 0.2 + d / 6) : 1); u.v = (u.v || 0) + Math.max(-0.12, Math.min(0.05, soll - (u.v || 0))); const g = Math.max(0.15, u.v) * DT;
  u.moving = true; if (d <= g + 0.4) { u.pi++; if (u.pi >= u.path.length) { u.path = null; return true; } return false; }
  if (!s.step(u, (dx / d) * g, (dz / d) * g)) u.stuck += 1; return false;
}

// ---------- Preise ----------
const welle = (s, z, g) => 1 + 0.12 * Mh.sin(s.tick / 7200 + z.length * 1.9 + g.length * 2.7 + g.charCodeAt(0));
/** Preis je Stück in einem Überseehafen. kauf: Ihr kauft dort ein. 0 = wird nicht gehandelt */
export function seePreis(s, p, ziel, g, kauf) {
  const U = UEBERSEE[ziel], k = U && (kauf ? U.hat[g] : U.will[g]); if (!k) return 0; const kurs = p.w.see?.[ziel]?.[g] ?? 1;
  return (WAREN[g]?.preis ?? GRUND[g]) * k * kurs * welle(s, ziel, g) * (knapp(p, g) ? 1.5 : 1) * (kauf ? 1 : faktor(p, 'handel') * (1 + (p.w.preis || 0)));
}
function bewegt(p, ziel, g, n) { const K = ((p.w.see ||= {})[ziel] ||= {}); K[g] = Math.max(SEEWERT.tief, Math.min(SEEWERT.hoch, (K[g] ?? 1) * (1 + n * SEEWERT.druck))); }

// ---------- Routen ----------
export const haefen = (s, pid) => s.buildings.filter((b) => b.owner === pid && b.done && b.def.hafen && b.kai);
export const flotte = (s, pid, r) => s.units.filter((u) => u.owner === pid && u.rt === r.id);
/** Ziel einer Route zwischen zwei eigenen Häfen: r.hafen ist der Abgang, r.nach die Gegenseite. Jeder Hafen bedient die Lager, die ihm am nächsten liegen. */
export const HEIMAT = 'eigen';
export const heimisch = (r) => r.ziel === HEIMAT;
/** Was eine Route aus- oder einführen kann. Zwischen eigenen Häfen fahren alle Waren mit eigenem Lagerort. */
export const angebot = (r, k) => (heimisch(r) ? WAREN : UEBERSEE[r.ziel][k === 'aus' ? 'will' : 'hat']);
/** Führt Wasser von einem Kai zum anderen? */
export function verbunden(s, a, b) {
  if (!a?.kai || !b?.kai || a === b) return false; const T = fahrwasser(s).terrain, z = (b.kai.z | 0) * N + (b.kai.x | 0), q = [(a.kai.z | 0) * N + (a.kai.x | 0)], da = new Uint8Array(N * N); da[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { if (q[k] === z) return true; for (const o of [1, -1, N, -N]) { const j = q[k] + o; if (!da[j] && !T[j]) { da[j] = 1; q.push(j); } } } return false;
}
const gegen = (s, r) => { const b = s.ents.get(r.nach), a = s.ents.get(r.hafen); return b?.kai && b.done && b.owner === a?.owner && b !== a ? b : null; };
/** Lager am Abgangshafen und an der Gegenseite */
export function orte(s, r) { const a = s.ents.get(r.hafen), b = gegen(s, r); if (!a?.kai || !b) return null; const H = haefen(s, a.owner); return [ort(s, H, a), ort(s, H, b)]; }
/** Laden und Löschen zwischen eigenen Lagern: die Ware zieht um, die Bilanz des Volkes bleibt gleich */
function lade(s, p, u, L, g, n) { const m = Math.floor(entnimm(L, g, Math.floor(n))); if (m > 0) { p.w.lager[g] = Math.max(0, (p.w.lager[g] || 0) - m); u.lad = { g, n: m }; } return m; }
function raeumeAus(s, p, u, L, r) { if (!u.lad) return 0; const { g, n } = u.lad, m = lege(s, L, g, n); p.w.lager[g] = (p.w.lager[g] || 0) + m; r.befoerdert = (r.befoerdert || 0) + m; u.lad = m < n - 1e-6 ? { g, n: n - m } : null; return m; }
/** Wie viel ein Schiff am Abgang laden und drüben holen könnte */
function mengen(s, r, laden) {
  const O = orte(s, r); if (!O) return null; const f = (L, Z, q, rest) => (q ? Math.floor(Math.min(laden, imOrt(L, q.g) - rest, raumIm(s, Z, q.g))) : 0);
  return { O, hin: f(O[0], O[1], r.aus, r.aus?.min || 0), her: r.ein ? Math.floor(Math.min(f(O[1], O[0], r.ein, 0), r.ein.max - imOrt(O[0], r.ein.g))) : 0 };
}
const holeRoute = (p, id) => p.w.routen?.find((r) => r.id === id);
const platz = (p, g) => (WAREN[g] ? Math.max(0, p.w.kap - (p.w.lager[g] || 0)) : 1e9);
const nimm = (s, p, g, n) => { if (WAREN[g]) { p.w.lager[g] = Math.max(0, (p.w.lager[g] || 0) - n); } else p[g] -= n; zaehle(s, p, 'v', g, n); };
const gib = (s, p, g, n) => { if (WAREN[g]) { const m = Math.min(n, platz(p, g)); p.w.lager[g] = (p.w.lager[g] || 0) + m; zaehle(s, p, 'e', g, m); } else { p[g] += n; zaehle(s, p, 'e', g, n); } };
/** Warum ein Schiff dieser Route gerade nicht ausläuft; '' = bereit */
export function haelt(s, p, r, u) {
  if (!r.an) return 'pause'; if (!heimisch(r) && laeuft(p, 'blockade')) return 'blockade'; const L = u ? u.def.laden : 60; if (!r.aus && !r.ein) return 'leer';
  if (heimisch(r)) { if (!eigene(s)) return 'gemeinsam'; const m = mengen(s, r, L); return !m ? 'nach' : m.hin >= SEEWERT.rest || m.her >= SEEWERT.rest ? '' : r.aus && imOrt(m.O[0], r.aus.g) - r.aus.min >= SEEWERT.rest ? 'voll' : 'ware'; }
  const da = r.aus ? Math.min(L, Math.floor(vorrat(p, r.aus.g) - r.aus.min)) : 0; if (da >= SEEWERT.rest) return ''; if (!r.ein) return 'ware';
  if (vorrat(p, r.ein.g) + SEEWERT.rest > r.ein.max || platz(p, r.ein.g) < SEEWERT.rest) return r.aus ? 'ware' : 'voll'; return p.coin * SEEWERT.kasse >= seePreis(s, p, r.ziel, r.ein.g, true) * SEEWERT.rest ? '' : 'geld';
}
/** Eine Sekunde im Leben eines Handelsschiffs; die Fahrt selbst steuert updateUnit über o.x, o.z */
export function routeSchritt(s, u, o) {
  const p = s.players[u.owner], r = holeRoute(p, u.rt); if (!r) { if (s.tick < u.fern) return; u.rt = u.fern = 0; if (u.lad) gib(s, p, u.lad.g, u.lad.n); p.coin += Math.floor(u.kasse || 0); u.lad = null; u.kasse = u.will = 0; delete u.brutto; return s.next(u); } // Route aufgelöst: Ladung und Geld kommen zurück
  let b = s.ents.get(r.hafen); if (!b?.kai || !b.done || b.owner !== u.owner) { b = haefen(s, u.owner)[0]; if (b) r.hafen = b.id; }
  if (u.fern) { if (s.tick < u.fern) return; if (!b) { u.fern = s.tick + 200; return; } handelt(s, p, u, r); u.fern = 0; const q = ausfahrt(s, b) || [u.x, u.z]; u.x = u.px = q[0]; u.z = u.pz = q[1]; u.dir = Mh.atan2(b.kai.x - u.x, b.kai.z - u.z); u.path = null; u.key = ''; o.st = 'heim'; return; }
  if (!b) { u.warte = 'hafen'; s.setAnim(u, 'idle'); return; }
  if (heimisch(r) && (o.st === 'hin' || o.st === 'dort')) return drueben(s, u, o, p, r, b);
  if (o.st === 'hin') { const q = ausfahrt(s, b); if (!q) return; if (fahre(s, u, q, 1.5)) { u.fern = s.tick + Math.round((UEBERSEE[r.ziel].fahrt * 40) / (1 + turm(s, u.owner))); u.path = null; s.emit('ausfahrt', { p: u.owner, id: u.id, x: u.x, z: u.z }); } return; }
  if (o.st !== 'kai') { if (fahre(s, u, [b.kai.x, b.kai.z], 3.2)) { o.st = 'kai'; o.bis = s.tick + SEEWERT.laden; loesche(s, p, u, r); } return; }
  s.setAnim(u, 'idle'); if (s.tick < o.bis) return; u.warte = haelt(s, p, r, u); if (u.warte) { o.bis = s.tick + 40; return; }
  if (heimisch(r)) { const m = mengen(s, r, u.def.laden); if (r.aus && m.hin > 0) lade(s, p, u, m.O[0], r.aus.g, m.hin); u.kasse = u.will = 0; o.st = 'hin'; o.bis = 0; return; }
  const n = r.aus ? Math.max(0, Math.min(u.def.laden, Math.floor(vorrat(p, r.aus.g) - r.aus.min))) : 0; u.lad = n > 0 ? { g: r.aus.g, n } : null; if (n) nimm(s, p, r.aus.g, n);
  if (r.ein) { const pr = seePreis(s, p, r.ziel, r.ein.g, true), m = Math.max(0, Math.min(u.def.laden, Math.floor(r.ein.max - vorrat(p, r.ein.g)), platz(p, r.ein.g), Math.floor((p.coin * SEEWERT.kasse) / pr))); u.kasse = Math.ceil(m * pr); u.will = m; p.coin -= u.kasse; } else u.kasse = u.will = 0;
  o.st = 'hin'; o.bis = 0;
}
/** Am eigenen Hafen gegenüber: löschen, laden, heimfahren */
function drueben(s, u, o, p, r, b) {
  const z = gegen(s, r); if (!z) { o.st = 'heim'; return; }
  if (o.st === 'hin') { if (fahre(s, u, [z.kai.x, z.kai.z], 3.2)) { o.st = 'dort'; o.bis = s.tick + SEEWERT.laden; const O = orte(s, r); if (O) raeumeAus(s, p, u, O[1], r); } return; }
  s.setAnim(u, 'idle'); if (s.tick < o.bis) return; if (!u.lad && r.an) { const m = mengen(s, r, u.def.laden); if (m && m.her > 0) lade(s, p, u, m.O[1], r.ein.g, m.her); } u.path = null; u.key = ''; o.st = 'heim'; o.dort = true;
}
const turm = (s, pid) => (s.buildings.some((b) => b.owner === pid && b.done && b.type === 'leuchtturm') ? SEEWERT.turm : 0);
export function fahre(s, u, q, nah) { if (Mh.hypot(q[0] - u.x, q[1] - u.z) < nah) { u.path = null; u.key = ''; return true; } s.setAnim(u, 'walk'); s.goto(u, q[0], q[1], 0); return false; }
/** Im fremden Hafen: verkaufen und einkaufen. Das Geld kommt erst mit dem Schiff nach Hause. */
function handelt(s, p, u, r) {
  let bar = u.kasse || 0; u.brutto = 0; if (u.lad) { const e = u.lad.n * seePreis(s, p, r.ziel, u.lad.g, false); bar += e; u.brutto = e; r.erloes = (r.erloes || 0) + e; bewegt(p, r.ziel, u.lad.g, -u.lad.n); u.lad = null; }
  if (r.ein && u.will) { const pr = seePreis(s, p, r.ziel, r.ein.g, true), m = pr > 0 ? Math.min(u.will, Math.floor(bar / pr)) : 0; if (m > 0) { bar -= m * pr; r.kosten = (r.kosten || 0) + m * pr; u.lad = { g: r.ein.g, n: m }; bewegt(p, r.ziel, r.ein.g, m); } } u.kasse = bar; u.will = 0;
}
function loesche(s, p, u, r) {
  if (heimisch(r)) { const O = orte(s, r) || [ort(s, haefen(s, p.id), s.ents.get(r.hafen))], n = raeumeAus(s, p, u, O[0], r); if (u.lad) { gib(s, p, u.lad.g, u.lad.n); u.lad = null; } if (u.order.dort) { delete u.order.dort; r.fahrten = (r.fahrten || 0) + 1; s.emit('gelandet', { p: u.owner, r: r.id, id: u.id, coin: 0, ...(n && { n }), x: u.x, z: u.z }); } return; }
  if (u.lad) { gib(s, p, u.lad.g, u.lad.n); if (u.brutto != null && r.ein?.g === u.lad.g) r.geholt = (r.geholt || 0) + u.lad.n; } const bar = Math.floor(u.kasse || 0); if (bar) p.coin += bar;
  if (u.brutto != null) { r.fahrten = (r.fahrten || 0) + 1; p.stats.gathered += u.brutto; delete u.brutto; s.emit('gelandet', { p: u.owner, r: r.id, id: u.id, coin: bar, ...(u.lad && { g: u.lad.g, n: u.lad.n }), x: u.x, z: u.z }); } u.lad = null; u.kasse = 0;
}
/** Gewinn einer Route über alle Fahrten */
export const gewinn = (r) => (r.erloes || 0) - (r.kosten || 0) - (r.verlust || 0);

/** Schiff ohne Route: der Route mit den wenigsten Schiffen zuteilen */
export function heuert(s, p, u, id) { const L = p.w.routen || [], r = id ? holeRoute(p, id) : [...L].sort((a, b) => flotte(s, p.id, a).length - flotte(s, p.id, b).length || a.id - b.id)[0]; if (!r || !u.def.laden) return false; u.rt = r.id; u.queue = []; s.setOrder(u, { t: 'route', st: 'heim' }); return true; }
/** Zum ersten fertigen Hafen gehört ein Handelsschiff, damit eine Route sofort läuft. Weitere baut die Werft. */
export function erstesSchiff(s, p, b) {
  if (p.w.erstes || !zaehltSee(s) || !b.kai) return; p.w.erstes = true; const u = s.addUnit('handelsschiff', p.id, b.kai.x, b.kai.z); u.dir = ((b.rot || 0) * Math.PI) / 2; heuert(s, p, u); s.emit('erstesschiff', { p: p.id, id: u.id });
}
/** Ein versenktes Schiff: Ladung und Kasse sind verloren, der Kaperer bekommt einen Teil */
export function versenkt(s, u, by) {
  const r = s.players[u.owner] && holeRoute(s.players[u.owner], u.rt), wert = (u.kasse || 0) + (u.lad ? u.lad.n * (WAREN[u.lad.g]?.preis ?? GRUND[u.lad.g]) : 0); if (r) { r.verlust = (r.verlust || 0) + wert; r.versenkt = (r.versenkt || 0) + 1; }
  const k = by && s.players[by.owner]; if (k && wert > 0) { const n = Math.round(wert * SEEWERT.beute); k.coin += n; k.stats.gathered += n; s.emit('gekapert', { p: k.id, von: u.owner, n, x: u.x, z: u.z }); }
}

/** Befehle des Routenblatts */
export function routeBefehl(s, p, c) {
  if (!zaehltSee(s)) return false; const L = (p.w.routen ||= []), r = holeRoute(p, c.id), H = haefen(s, p.id);
  if (c.k === 'neu') { const heim = c.ziel === HEIMAT, A = H.find((b) => b.id === c.hafen) || H[0], Z = heim && H.find((b) => (c.to ? b.id === c.to : b !== A && verbunden(s, A, b))); if (!H.length || L.length >= SEEWERT.routen || (heim ? !eigene(s) || !Z || !verbunden(s, A, Z) : !Object.hasOwn(UEBERSEE, c.ziel))) return false; const n = { id: (p.w.rnr = (p.w.rnr || 0) + 1), hafen: H.some((b) => b.id === c.hafen) ? c.hafen : H[0].id, ziel: c.ziel, ...(heim && { nach: Z.id }), aus: null, ein: null, an: true }; L.push(n); ware(n, 'aus', c.aus, c.min); ware(n, 'ein', c.ein, c.max); for (const u of s.units) if (u.owner === p.id && u.def.laden && !u.rt && !u.order) { heuert(s, p, u, n.id); break; } return true; }
  if (!r) return false;
  switch (c.k) {
    case 'weg': p.w.routen = L.filter((q) => q !== r); return true; // Schiffe auf See bringen ihre Ladung noch heim, siehe routeSchritt
    case 'an': r.an = !r.an; return true;
    case 'hafen': case 'nach': { const b = H.find((q) => q.id === c.to), and = s.ents.get(c.k === 'hafen' ? r.nach : r.hafen); if (!b || (c.k === 'nach' && !heimisch(r)) || flotte(s, p.id, r).some((u) => u.fern || u.lad || u.order?.st === 'hin') || (heimisch(r) && !verbunden(s, b, and))) return false; r[c.k] = b.id; return true; }
    case 'ziel': if (c.v === HEIMAT) { const A = s.ents.get(r.hafen), Z = H.find((b) => (c.to ? b.id === c.to : verbunden(s, A, b))); if (!eigene(s) || !Z || !verbunden(s, A, Z) || flotte(s, p.id, r).some((u) => u.fern || u.lad || u.order?.st === 'hin')) return false; r.ziel = HEIMAT; r.nach = Z.id; for (const k of ['aus', 'ein']) if (r[k] && !WAREN[r[k].g]) r[k] = null; return true; }
      if (!Object.hasOwn(UEBERSEE, c.v) || flotte(s, p.id, r).some((u) => u.fern || u.order?.st === 'hin' || (heimisch(r) && u.lad))) return false; r.ziel = c.v; delete r.nach; if (r.aus && !UEBERSEE[c.v].will[r.aus.g]) r.aus = null; if (r.ein && !UEBERSEE[c.v].hat[r.ein.g]) r.ein = null; return true;
    case 'aus': return ware(r, 'aus', c.g, c.n); case 'ein': return ware(r, 'ein', c.g, c.n);
    case 'schiff': { if (c.d > 0) { const frei = s.units.filter((u) => u.owner === p.id && u.def.laden && u.rt !== r.id && !u.fern && !u.lad).sort((a, b) => (a.rt ? 1 : 0) - (b.rt ? 1 : 0) || a.id - b.id)[0]; return !!frei && heuert(s, p, frei, r.id); } const u = flotte(s, p.id, r).find((q) => !q.fern && !q.lad); if (!u) return false; u.rt = 0; s.setOrder(u, null); return true; }
  }
  return false;
}
function ware(r, k, g, n) { if (g === null || g === undefined || g === '') { r[k] = null; return true; } const M = angebot(r, k); if (!Object.hasOwn(M, g)) return false; const m = Math.max(0, Math.min(9999, Math.floor(Number.isFinite(+n) ? +n : k === 'aus' ? 20 : 80))); r[k] = k === 'aus' ? { g, min: m } : { g, max: m }; return true; }

/** Einmal je Sekunde: Kurse erholen sich, Schiffe an der Werft werden ausgebessert, freie Handelsschiffe finden ihre Route */
export function seeTick(s) {
  if (s.seeAlt) seeNeu(s); if (!s.units.some((u) => u.def.see) && !s.players.some((p) => p.w?.see)) return;
  if (s.tick % 1200 === 0) for (const p of s.players) for (const z in p.w.see) for (const g in p.w.see[z]) { const k = p.w.see[z][g]; p.w.see[z][g] = Math.abs(1 - k) < 0.01 ? 1 : k + (1 - k) * SEEWERT.erholt; }
  const W = s.buildings.filter((b) => b.done && b.kai && b.def.werft); for (const u of s.units) if (u.def.see && !u.fern && u.hp < u.maxHp && s.tick - (u.hit || -999) > 100) for (const b of W) if (s.friend(b.owner, u.owner) && Mh.hypot(b.kai.x - u.x, b.kai.z - u.z) < 6) { u.hp = Math.min(u.maxHp, u.hp + SEEWERT.werft); break; }
}
