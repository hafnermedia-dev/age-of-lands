// Wirtschaft der Stadt: Betriebe mit eigenem Lager, Fuhren, Wasser, Strom, Zufriedenheit, Steuern, Preise und Umbauten.
// Läuft im festen Schritt der Simulation und benutzt nur mathe.js, damit alle Mitspieler dasselbe rechnen.
import * as Mh from './mathe.js';
import { DT, RES, BUILDINGS } from './data.js';
import { WAREN, WARE, STUFEN, grundStufe } from './bau.js';
import { feldBetrieb } from './feld.js';
import { kraft, zaehle, frei, grenze, regel, schicht } from './arbeit.js';
import { aktiv, stadtTick } from './buerger.js';
import { gilt } from './schalter.js';
import { kaeufer, DAUER, hausReif } from './schichten.js';
import { netzTick } from './dienst.js';
import { unfallTick } from './unfall.js';
import { faktor, knapp, laeuft, unterWasser } from './ereignis.js';
import { eigene, istLager, abgleich, nahe, umlagern, entnimm, lege, liegt, raum, passt, LAGERWERT } from './lager.js';

const GRUNDLAGER = LAGERWERT.zentrum, GRUNDKARREN = 3, GRUNDWASSER = 4, LADUNG = 12, TEMPO = 3.2; // Felder je Sekunde
const KASSE = 200; // darunter kauft der Markt nicht von selbst ein
const RESERVE = 60; // so viel Holz, Nahrung und Münzen bleiben für die Bauherren liegen

const OHNE_GRENZE = 99999;
export const neuesKonto = () => ({ lager: {}, kurs: {}, gemacht: {}, deckung: {}, zuf: 0, kap: GRUNDLAGER, karren: GRUNDKARREN, wasser: [0, GRUNDWASSER], strom: [0, 0], zieh: [], forschung: 0, tempo: 0, preis: 0, steuer: 0, unterhalt: 0 });

export const stufe = (b) => STUFEN[b.type]?.[b.st] || {};
export const naechste = (b) => (STUFEN[b.type] && STUFEN[b.type][b.st + 1]) || null;
export const nameVon = (b) => stufe(b).name || b.def.name;
export const vorrat = (p, g) => (RES.includes(g) ? p[g] : p.w.lager[g] || 0);
export const hatWaren = (p, w) => !w || Object.keys(w).every((g) => vorrat(p, g) >= w[g]);
export const zahlWaren = (p, w, k = 1) => { for (const g in w) if (RES.includes(g)) p[g] -= w[g] * k; else p.w.lager[g] = Math.max(0, (p.w.lager[g] || 0) - w[g] * k); };
export const preisVon = (p, g) => WAREN[g].preis * (p.w.kurs[g] ?? 1) * (knapp(p, g) ? 1.7 : 1);
/** Beschleunigt ein Betrieb der Umgebung das Sammeln? Der beste zählt, nicht die Summe. */
export function zug(p, res, x, z) { let k = 1; for (const q of p.w.zieh) if (q[3] === res && q[4] > k && Mh.hypot(q[0] - x, q[1] - z) < q[2]) k = q[4]; return k; }

const rein = (b, g) => b.ein?.[g] || 0;
const unterwegs = (s, b, g) => { let n = 0; for (const f of s.fuhren) if (f.b === b.id && f.g === g && f.hin) n += f.n; return n; };
const versorgt = (s, p, d) => Math.min(d.wasser && gilt(s, 'wassernetz') ? Math.min(1, p.w.wasser[1] / Math.max(0.01, p.w.wasser[0])) : 1, d.strom && gilt(s, 'stromnetz') ? Math.min(1, p.w.strom[1] / Math.max(0.01, p.w.strom[0])) : 1);

/** Ein Schritt eines fertigen Betriebs. b.eff ist die wirkliche Geschwindigkeit, daran hängen auch die Bewegungen im Bild. */
export function betrieb(s, b) {
  const d = b.def, p = s.players[b.owner]; b.eff = 0;
  if (b.umbau) { b.not = 'umbau'; return; }
  if (b.pause) { b.not = 'pause'; return; }
  if (b.streik) { b.not = 'streik'; return; } if (b.brand) { b.not = 'brand'; return; } if (unterWasser(p, b)) { b.not = 'flut'; return; }
  const netz = versorgt(s, p, d);
  if (d.feld) return feldBetrieb(b);
  if (!d.jobs) { b.not = d.wasser && netz < 1 ? 'wasser' : netz < 1 ? 'strom' : ''; b.eff = netz; return; }
  if (!(b.takt > 0)) {
    for (const g in d.aus) if ((b.aus?.[g] || 0) >= d.aus[g] * 3) { b.not = b.abseits ? 'lager' : 'voll'; return; }
    for (const g in d.ein) if (rein(b, g) < d.ein[g]) { b.not = b.abseits ? 'lager' : 'rohstoff'; b.fehlt = g; return; }
  }
  const leute = Math.min(1, b.workers / d.jobs); if (!leute) { b.not = 'arbeiter'; return; }
  if (!(b.takt > 0)) { for (const g in d.ein) { b.ein[g] -= d.ein[g]; zaehle(s, p, 'v', g, d.ein[g]); } b.takt = 1e-9; } // ab jetzt ist der Rohstoff im Werk
  if (netz <= 0) { b.not = d.strom ? 'strom' : 'wasser'; return; }
  b.eff = leute * netz * (stufe(b).tempo || 1); b.not = netz < 1 ? (d.strom && p.w.strom[1] < p.w.strom[0] ? 'strom' : 'wasser') : leute < 1 ? 'arbeiter' : '';
  b.eff *= kraft(b) * faktor(p, 'betrieb'); for (const g in d.aus) if (knapp(p, g)) b.eff *= 0.5; b.takt += (b.eff * DT) / d.t;
  if (b.takt >= 1) { b.takt = 0; b.aus ||= {}; for (const g in d.aus) { b.aus[g] = (b.aus[g] || 0) + d.aus[g]; p.w.gemacht[g] = (p.w.gemacht[g] || 0) + d.aus[g]; zaehle(s, p, 'e', g, d.aus[g]); } }
}

/** Einmal je Sekunde und Spieler: Netze, Bürger, Steuern, Heilung und neue Fuhren */
function sekunde(s, p) {
  const w = p.w, B = s.buildings.filter((b) => b.owner === p.id && b.done && !b.umbau);
  let kap = GRUNDLAGER, karren = GRUNDKARREN, wH = GRUNDWASSER, wV = 0, sH = 0, sV = 0, zufr = 0, unter = 0, fo = 0, te = 0, pr = 0, st = 0; w.zieh = []; w.burg = { drill: 0, reiter: 0, waffen: 0, sparsam: 0, ordnung: 0, schatz: 0, hof: 0 };
  const klug = {}; // Schulen gleicher Art beschleunigen die Forschung nur einmal
  const mitUnterhalt = gilt(s, 'unterhalt'), sinkt = mitUnterhalt && p.coin <= 0; // ohne Geld kein Unterhalt, ohne Unterhalt keine Wirkung
  for (const b of B) {
    const d = b.def, S = stufe(b), g = d.gibt; if (S.preis) pr = Math.max(pr, S.preis);
    if (!d.kat || !d.gibt && !d.jobs && !d.lager && !d.ziehen) continue;
    kap += d.lager || 0; karren += d.karren || 0; if (!b.pause && !b.streik && (!d.jobs || b.workers)) { wV += d.wasser || 0; sV += d.strom || 0; }
    if (d.ziehen) for (const r in d.ziehen) w.zieh.push([b.x, b.z, d.kreis, r, d.ziehen[r] + (S.ziehen || 0)]);
    if (d.unterhalt) { if (sinkt) continue; if (mitUnterhalt) unter += d.unterhalt; }
    if (!g) continue; const k = d.jobs || d.strom ? b.eff || 0 : 1;
    if (g.wasser) wH += g.wasser * k * (S.wasser || 1); if (g.strom) sH += g.strom * k; if (g.zufrieden) zufr += g.zufrieden * k; if (g.forschung && !klug[b.type]) { fo += g.forschung; klug[b.type] = 1; } if (g.tempo) te += g.tempo; if (g.preis) pr += g.preis * k; if (g.steuer) st += g.steuer;
    if (d.kat === 'burg') for (const q in w.burg) if (g[q]) w.burg[q] = Math.max(q === 'hof' ? w.burg.hof + g.hof : 0, g[q]); // gleiche Gebäude zählen einmal, Hofleben summiert sich
    if (g.ruhm) s.xp(p, g.ruhm);
    if (g.heil) s.near(b.x, b.z, d.kreis, (u) => { if (s.friend(p.id, u.owner) && u.hp > 0 && u.hp < u.maxHp && Mh.hypot(u.x - b.x, u.z - b.z) <= d.kreis) u.hp = Math.min(u.maxHp, u.hp + g.heil); });
  }
  if (!gilt(s, 'wassernetz')) wV = 0; if (!gilt(s, 'stromnetz')) sV = 0; if (!gilt(s, 'lagerplatz')) kap = OHNE_GRENZE;
  unter *= 1 - w.burg.sparsam; wH *= faktor(p, 'wasser');
  Object.assign(w, { kap, karren, wasser: [wV, wH], strom: [sV, sH], forschung: Math.min(0.5, fo + (p.w.er?.f.forschung || 0)), tempo: Math.min(1.2, te), preis: pr, steuer: st, unterhalt: unter });
  // Bürger kaufen, was da ist: das bringt Münzen und Zufriedenheit
  let arten = 0, satt = 0, handel = 0;
  for (const g of WARE) {
    const d = WAREN[g], da = w.lager[g] || 0, ziel = Math.max(0.5, Math.min(1.6, 1.6 - (da / kap) * 1.3)); w.kurs[g] = gilt(s, 'kurse') ? (w.kurs[g] ?? 1) + (ziel - (w.kurs[g] ?? 1)) * 0.02 : 1;
    if (!d.bedarf || p.age < d.ab) continue;
    const mit = aktiv(s) && w.stadt?.leute, will = ((mit ? kaeufer(w.stadt, g) : p.pop) * d.bedarf) / 60, n = Math.min(frei(p, g), will); if (mit && !will) continue; arten++;
    if (n > 0) { w.lager[g] = da - n; zaehle(s, p, 'v', g, n); const c = n * preisVon(p, g) * (1 + pr) * faktor(p, 'handel'); p.coin += c; handel += c; p.stats.gathered += c; w.umsatz = (w.umsatz || 0) + c; }
    w.deckung[g] = (w.deckung[g] || 0) * 0.95 + (will > 0 ? n / will : 0) * 0.05; satt += w.deckung[g];
  }
  p.coin = Math.max(0, p.coin + (st * p.pop - unter) / 60);
  netzTick(s, B); if (aktiv(s)) stadtTick(s, p, s.buildings.filter((b) => b.owner === p.id && b.done), { bank: (st * p.pop) / 60, handel, unterhalt: unter / 60 });
  else w.zuf = Math.min(1, zufr / 100 + (arten ? (satt / arten) * 0.55 : 0));
  schicht(s, p, B, aktiv(s) && w.stadt ? w.stadt.zuf : 50); if (w.regel && (s.tick / 20 + p.id) % 5 < 1) selbst(s, p, B);
  unfallTick(s, p, B); if (B.length) fahrplan(s, p, B);
}

/** Handel am Markt: teurer einkaufen als verkaufen, jeder Abschluss bewegt den Kurs */
export function handle(s, p, g, n, buy) {
  if (!Object.hasOwn(WAREN, g) || !(n > 0) || laeuft(p, 'blockade') || !s.buildings.some((o) => o.owner === p.id && o.done && o.def.trade)) return false;
  const L = p.w.lager, k = p.w.kurs; if (buy) { const pr = Math.ceil(preisVon(p, g) * 1.6 * n); if (p.coin < pr || (L[g] || 0) + n > p.w.kap) return false; p.coin -= pr; L[g] = (L[g] || 0) + n; if (gilt(s, 'kurse')) k[g] = Math.min(2.5, (k[g] ?? 1) * (1 + n * 0.004)); }
  else { if ((L[g] || 0) < n) return false; L[g] -= n; p.coin += Math.floor(preisVon(p, g) * 0.8 * (1 + p.w.preis) * faktor(p, 'handel') * n); if (gilt(s, 'kurse')) k[g] = Math.max(0.3, (k[g] ?? 1) * (1 - n * 0.004)); }
  return true;
}
/** Selbsttätiger Handel alle fünf Sekunden: bis zum Mindestbestand einkaufen, über dem Höchstbestand verkaufen */
function selbst(s, p, B) {
  if (!B.some((b) => b.def.trade)) return;
  for (const g of WARE) { const r = regel(p, g), da = p.w.lager[g] || 0; if (r.kauf && da < r.min && p.coin >= KASSE + preisVon(p, g) * 16) handle(s, p, g, 10, true); else if (r.verkauf && r.max && da >= r.max + 10) handle(s, p, g, 10, false); }
}

/** Nächster Ort, an dem Waren ein- und ausgehen: Stadtzentrum oder Lager, gemessen am wirklichen Weg; Straßen verkürzen ihn */
function lagerbei(s, B, b) { const o = b.lw && s.ents.get(b.lw[0]); if (o && o.done && o.owner === b.owner) return [o, b.lw[1]]; let best = null, bd = 1e9; for (const o of B) if (o !== b && (o.type === 'towncenter' || o.def.lager)) { const d = Mh.hypot(o.x - b.x, o.z - b.z); if (d < bd) { bd = d; best = o; } } return best && [best, bd]; }
function fahrplan(s, p, B) {
  const orte = eigene(s), S = orte ? abgleich(s, p) : null, sofort = !gilt(s, 'karren'); let wagen = sofort ? 1e6 : p.w.karren; for (const f of s.fuhren) if (f.p === p.id) wagen--;
  if (wagen <= 0) return;
  const los = (b, g, n, hin, L) => { if (sofort) { if (hin) { b.ein ||= {}; b.ein[g] = (b.ein[g] || 0) + n; } else if (RES.includes(g)) p[g] += n; else { p.w.lager[g] = (p.w.lager[g] || 0) + n; if (orte) lege(s, [L[0]], g, n); } return; } const t = Math.max(1, Math.ceil(L[1] / (TEMPO * (1 + p.w.tempo)))) * 20; s.fuhren.push({ p: p.id, b: b.id, l: L[0].id, g, n, hin, von: s.tick, bis: s.tick + t }); wagen--; };
  // wer am längsten wartet, kommt zuerst: die Reihenfolge wandert jede Sekunde weiter
  const W = B.filter((b) => b.def.jobs), k = W.length ? Math.floor(s.tick / 20) % W.length : 0, J = [2, 1, 0].flatMap((v) => W.map((_, i) => W[(i + k) % W.length]).filter((b) => (b.vorrang ?? 1) === v)); // Vorrang geht vor
  for (let i = 0; i < J.length && wagen > 0; i++) {
    const b = J[i], d = b.def, L0 = orte ? null : lagerbei(s, B, b), O = orte ? nahe(s, S, b) : L0 ? [L0] : []; if (!O.length) { if (!orte) return; b.abseits = true; continue; } if (b.abseits) delete b.abseits; let L = O[0];
    for (const g in b.aus) { if (wagen <= 0) return; let platz = grenze(p, g) - (p.w.lager[g] || 0); for (const f of s.fuhren) if (f.p === p.id && !f.hin && f.g === g) platz -= f.n; if (orte && !RES.includes(g)) { const m = Math.min(b.aus[g], LADUNG, platz); L = O.find(([o]) => passt(o, g) && raum(s, o, g) >= m) || O.find(([o]) => raum(s, o, g) >= m); if (!L) continue; platz = Math.min(platz, raum(s, L[0], g)); } else L = O[0]; const n = Math.min(b.aus[g], LADUNG, Math.floor(platz)); if (n >= Math.min(d.aus[g], LADUNG)) { b.aus[g] -= n; los(b, g, n, false, L); } }
    if (b.pause || b.streik) continue;
    for (const g in d.ein) {
      if (wagen <= 0) return; const fehlt = d.ein[g] * Math.ceil(2 * (stufe(b).tempo || 1)) - rein(b, g) - unterwegs(s, b, g); if (fehlt < d.ein[g]) continue;
      let n = Math.min(Math.max(d.ein[g], LADUNG), fehlt, Math.floor(RES.includes(g) ? p[g] - RESERVE : frei(p, g))); if (n <= 0) continue; L = O[0];
      if (orte && !RES.includes(g)) { L = O.find(([o]) => liegt(o, g) >= n) || O.reduce((a, o) => (liegt(o[0], g) > liegt(a[0], g) ? o : a)); n = Math.min(n, Math.floor(liegt(L[0], g))); if (n <= 0) continue; entnimm([L[0]], g, n); } // geholt wird dort, wo die Ware wirklich liegt
      zahlWaren(p, { [g]: n }); los(b, g, n, true, L);
    }
  }
  if (orte && wagen > 0) umlagern(s, S, LADUNG, (ziel, von, weg, g, n) => {
    entnimm([von], g, n); if (sofort) { lege(s, [ziel], g, n); return true; }
    zahlWaren(p, { [g]: n }); s.fuhren.push({ p: p.id, b: ziel.id, l: von.id, g, n, hin: true, um: true, von: s.tick, bis: s.tick + Math.max(1, Math.ceil(weg / (TEMPO * (1 + p.w.tempo)))) * 20 }); return --wagen > 0;
  });
}

export function wirtTick(s) {
  if (s.fuhren.length) s.fuhren = s.fuhren.filter((f) => {
    if (s.tick < f.bis) return true;
    const b = s.ents.get(f.b), p = s.players[f.p];
    if (f.hin && !f.um && b && b.owner === f.p) { b.ein ||= {}; b.ein[f.g] = (b.ein[f.g] || 0) + f.n; } else if (RES.includes(f.g)) p[f.g] += f.n; else { const alt = p.w.lager[f.g] || 0, z = s.ents.get(f.um ? f.b : f.l); p.w.lager[f.g] = Math.min(Math.max(p.w.kap, alt), alt + f.n); if (eigene(s) && z && z.done && z.owner === f.p && istLager(z)) lege(s, [z], f.g, p.w.lager[f.g] - alt); }
    return false;
  });
  for (const p of s.players) if (!p.out && (s.tick + p.id * 5) % 20 === 0) sekunde(s, p);
}

/** Wird ein Lager zerstört, geht verloren, was darin lag; teilen sich alle Lager einen Bestand, dann sein Anteil daran */
export function lagerVerlust(s, b) {
  const p = s.players[b.owner], d = b.def; if (!p || !b.done || !d.lager) return; const k = Math.min(0.5, d.lager / Math.max(1, p.w.kap)); let n = 0;
  if (eigene(s)) { for (const g in b.lg) { const q = Math.min(p.w.lager[g] || 0, b.lg[g]); p.w.lager[g] -= q; n += q; } n = Math.floor(n); delete b.lg; }
  else for (const g in p.w.lager) { const q = Math.floor(p.w.lager[g] * k); p.w.lager[g] -= q; n += q; } if (d.stapel) for (const g of ['food', 'wood']) if (d.stapel.was.includes(g)) { const q = Math.floor(p[g] * 0.15); p[g] -= q; n += q; }
  if (n) s.emit('lagerweg', { p: p.id, n, x: b.x, z: b.z });
}

// ---------- Ausbau ----------
/** Warum geht der Ausbau nicht? Leer = er geht. */
export function ausbauGrund(s, p, b) {
  const n = naechste(b); if (!n) return 'Höchste Stufe erreicht';
  if (!b.done || b.umbau) return 'Umbau läuft'; if (!s.aged(p, b.st + 1)) return 'zeitalter';
  if (b.type === 'house' && aktiv(s) && gilt(s, 'ansprueche') && !s.gratis(p) && p.w.stadt?.reif && p.w.stadt.reif[b.st] < DAUER) return 'Die Grundbedürfnisse der Bewohner sind noch nicht lange genug erfüllt.';
  if (b.type === 'house' && aktiv(s) && gilt(s, 'ansprueche') && !s.gratis(p) && !hausReif(s, p, b)) return 'Zu wenige Dienste erreichen dieses Haus.';
  return s.can(p, n.cost) && (s.ohneWaren(p) || hatWaren(p, n.waren)) ? '' : 'kosten';
}
export function ausbauStart(s, p, b, ids) {
  if (b.umbau) { const n = naechste(b); s.pay(p, n.cost, -0.75); if (!s.ohneWaren(p)) for (const g in n.waren) p.w.lager[g] = (p.w.lager[g] || 0) + Math.floor(n.waren[g] * 0.75); b.umbau = null; return true; }
  if (ausbauGrund(s, p, b)) return false;
  const n = naechste(b); s.pay(p, n.cost); if (!s.ohneWaren(p)) zahlWaren(p, n.waren); b.umbau = { t: 0, total: n.time };
  const auto = !ids?.length, us = s.units.filter((u) => u.owner === p.id && u.type === 'settler' && (auto ? u.order?.t !== 'build' && !u.eng : ids.includes(u.id)));
  us.sort((x, y) => Mh.hypot(x.x - b.x, x.z - b.z) - Mh.hypot(y.x - b.x, y.z - b.z) || x.id - y.id);
  for (const u of us.slice(0, auto ? 2 : 10)) { const alt = u.order; s.give(u, { t: 'build', id: b.id }); if (alt?.t === 'gather') u.queue.push({ ...alt, on: false }); } // danach zurück an die alte Arbeit
  s.emit('umbau', { id: b.id, p: p.id }); return true;
}
/** Fortschritt durch Bauleute; true, wenn der Umbau fertig ist */
export function ausbauSchritt(s, b, dt) {
  const u = b.umbau; if ((u.t += dt) < u.total) return false;
  const alt = stufe(b), n = naechste(b), p = s.players[b.owner]; b.umbau = null; b.st++;
  const k = (n.hp || 1) / (alt.hp || 1); b.maxHp = Math.round(b.maxHp * k); b.hp = Math.min(b.maxHp, b.hp * k);
  s.addCap(p, (n.pop || 0) - (alt.pop || 0)); s.xp(p, RES.reduce((q, r) => q + (n.cost[r] || 0), 0) * 0.2);
  s.emit('ausbau', { id: b.id, p: p.id, st: b.st }); return true;
}

export const baubar = (s, p, type) => { const d = BUILDINGS[type]; return !d.braucht || (s.sb && s.aged(p, 99)) || s.buildings.some((b) => b.owner === p.id && b.done && b.type === d.braucht); };
export const mitStufe = (type) => (STUFEN[type] ? grundStufe(type) : undefined);
/** Ältere Spielstände kennen weder Lager noch Stufen */
export function nachruesten(d) { d.players.forEach((p) => { p.w ||= neuesKonto(); }); d.buildings.forEach((b) => { if (STUFEN[b.type] && b.st == null) b.st = grundStufe(b.type); }); d.fuhren ||= []; return d; }
/** Brauerei und Kelterei brauchen seit den neuen Handwerken auch Hopfen und Fässer. Ältere Stände bekommen einen Vorrat, bis die Zulieferer stehen. */
export function nachschub(d) { const voll = (p, type, g, n) => { if (p.w?.kurs && !(g in p.w.kurs) && d.buildings.some((b) => b.owner === p.id && b.type === type)) p.w.lager[g] = Math.max(n, p.w.lager[g] || 0); }; for (const p of d.players) { voll(p, 'brewery', 'hops', 60); voll(p, 'winery', 'barrels', 30); } }
