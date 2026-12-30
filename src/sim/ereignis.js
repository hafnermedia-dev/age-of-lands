// Gesellschaftliche Ereignisse: Brände, Dürre, Aufstände, Feste, Besuch. Alle Werte stehen in der Tabelle EREIGNIS.
// Gewürfelt wird mit einer eigenen Rechenvorschrift aus Karte, Monat und Spieler, damit andere Abläufe der Partie unberührt bleiben. Der Stand liegt als JSON in p.w.er.
import { gilt } from './schalter.js';
import * as Mh from './mathe.js';
import { N, NEUTRAL } from './data.js';
import { WAREN, NEU } from './bau.js';
import { welle, FELD } from './strasse.js';
import { bewege, wohnraum, SCHICHTEN } from './schichten.js';

const MONAT = 1200, AB = 5; // Ticks je Monat; in den ersten Monaten bleibt es ruhig
/** Häufigkeit: Aussicht je Monat auf ein Ereignis der Stadt und auf eines im ganzen Land */
export const HAEUFIGKEIT = { aus: { name: 'Keine', stadt: 0, land: 0 }, selten: { name: 'Selten', stadt: 0.12, land: 0.05 }, normal: { name: 'Normal', stadt: 0.24, land: 0.1 }, oft: { name: 'Oft', stadt: 0.45, land: 0.2 } };
const fregatten = (s, p) => s.units.filter((u) => u.owner === p.id && u.type === 'fregatte').length; // zwei halten die Seewege frei
const hat = (B, ...t) => B.some((b) => b.done && t.includes(b.type)), betriebe = (B) => B.filter((b) => b.done && b.def.jobs), haeuser = (B) => B.filter((b) => b.done && wohnraum(b));
const essen = (p) => (p.w.stadt.n > 0 ? p.food / Math.max(1, p.w.stadt.n * 0.4) : 99); // Monate, die der Vorrat bei normaler Ration reicht

/** dauer und ruhe in Monaten. wer: 'land' trifft alle Völker zugleich, 'stadt' ein Volk, 'lage' folgt aus dem Zustand der Stadt, 'selbst' löst der Spieler aus.
    wann: Gewicht der Auslosung, 0 = kommt nicht in Frage. wirkt: Faktoren auf Ernte, Wasser, Betriebe, Handel, Steuern; forschung und zuf werden addiert. */
export const EREIGNIS = {
  duerre: { name: 'Dürre', text: 'Die Brunnen geben weniger Wasser, die Ernte fällt schmaler aus.', wer: 'land', schlecht: 1, dauer: 2, ruhe: 9, wirkt: { ernte: 0.7, wasser: 0.6 }, wann: (s) => (s.rules.land === 'winter' ? 0 : s.rules.land === 'steppe' ? 2 : 1) },
  flut: { name: 'Überschwemmung', text: 'Das Wasser steigt. Gebäude am Ufer nehmen Schaden, Betriebe dort stehen still.', wer: 'land', schlecht: 1, dauer: 0.75, ruhe: 9, wirkt: {}, wann: () => 1 },
  krise: { name: 'Wirtschaftskrise', text: 'Käufer fehlen, Steuern gehen zurück.', wer: 'land', schlecht: 1, dauer: 2, ruhe: 10, wirkt: { handel: 0.6, steuer: 0.75, zuf: -4 }, wann: (s, p) => (p.age > 0 ? 1 : 0) },
  knapp: { name: 'Rohstoffknappheit', text: 'Eine Ware wird im ganzen Land knapp und teuer.', wer: 'land', schlecht: 1, dauer: 2, ruhe: 7, wirkt: {}, wann: (s, p) => (p.age > 0 ? 1 : 0) },
  brand: { name: 'Stadtbrand', text: 'Ein Gebäude steht in Flammen! Feuerwache, Brunnen und Siedler helfen beim Löschen.', wer: 'stadt', schlecht: 1, dauer: 0, ruhe: 5, wirkt: {}, wann: (s, p, B) => (haeuser(B).length + betriebe(B).length < 7 ? 0 : hat(B, 'feuerwache') ? 0.6 : 1.4) },
  ernteausfall: { name: 'Ernteausfall', text: 'Mehltau befällt die Felder, die Ernte halbiert sich.', wer: 'stadt', schlecht: 1, dauer: 1.5, ruhe: 9, wirkt: { ernte: 0.5 }, wann: (s, p, B) => (B.some((b) => b.done && b.feld) ? 0.8 : 0) },
  seuche: { name: 'Krankheit', text: 'Ein Fieber geht um. Medizin, Badehaus und sauberes Wasser helfen.', wer: 'stadt', schlecht: 1, dauer: 2, ruhe: 9, wirkt: { betrieb: 0.85 }, wann: (s, p) => { const v = p.w.stadt; return v.n < 35 ? 0 : 1.6 * (1 - 0.4 * (v.da.medizin || 0) - 0.3 * (v.da.hygiene || 0) - 0.2 * v.nass); } },
  blockade: { name: 'Handelsblockade', text: 'Freibeuter sperren die Seewege: kein Handel am Markt, Lieferungen aus der Heimat warten.', wer: 'stadt', schlecht: 1, dauer: 2, ruhe: 10, wirkt: {}, frage: { ja: 'Lösegeld zahlen', nein: 'Aussitzen' }, wann: (s, p, B) => (p.age > 0 && hat(B, 'market', 'hafen') && fregatten(s, p) < 2 ? 0.6 : 0) },
  fluechtlinge: { name: 'Flüchtlinge', text: 'Familien bitten um Aufnahme. Sie brauchen Wohnraum und Nahrung.', wer: 'stadt', dauer: 0.6, ruhe: 6, wirkt: {}, frage: { ja: 'Aufnehmen', nein: 'Abweisen' }, wann: (s, p) => (p.w.stadt.raum - p.w.stadt.n > 4 ? 0.9 : 0) },
  haendler: { name: 'Händlerbesuch', text: 'Ein fahrender Händler bietet Waren unter dem Marktpreis an.', wer: 'stadt', dauer: 0.75, ruhe: 5, wirkt: {}, frage: { ja: 'Kaufen', nein: 'Weiterschicken' }, wann: (s, p) => (p.age > 0 ? 1 : 0) },
  goldfund: { name: 'Goldfund', text: 'Bergleute stoßen auf eine reiche Ader.', wer: 'stadt', dauer: 0, ruhe: 12, wirkt: {}, wann: (s, p) => (s.units.some((u) => u.owner === p.id && u.order?.t === 'gather' && s.ents.get(u.order.id)?.type === 'mine') ? 0.6 : 0) },
  erntedank: { name: 'Erntedankfest', text: 'Die Speicher sind voll, die Stadt feiert.', wer: 'stadt', dauer: 1, ruhe: 9, wirkt: { zuf: 8 }, wann: (s, p, B) => (B.some((b) => b.done && b.feld) && essen(p) > 8 ? 1 : 0) },
  aufschwung: { name: 'Wirtschaftlicher Aufschwung', text: 'Zufriedene Bürger kaufen mehr und zahlen mehr Steuern.', wer: 'stadt', dauer: 2, ruhe: 10, wirkt: { steuer: 1.25, handel: 1.25 }, wann: (s, p) => (p.w.stadt.zuf >= 68 ? 0.8 : 0) },
  durchbruch: { name: 'Wissenschaftlicher Durchbruch', text: 'Gelehrte verbessern Werkzeuge und Verfahren.', wer: 'stadt', dauer: 3, ruhe: 12, wirkt: { betrieb: 1.12, forschung: 0.2 }, wann: (s, p, B) => (hat(B, 'university') ? 1 : hat(B, 'school') ? 0.5 : 0) },
  notstand: { name: 'Lebensmittelknappheit', text: 'Der Vorrat reicht keinen Monat mehr.', wer: 'lage', schlecht: 1, dauer: 0, ruhe: 5, wirkt: { zuf: -3 } },
  steueraufstand: { name: 'Steueraufstand', text: 'Die Bürger zahlen nicht mehr. Senkt die Steuern, dann beruhigt sich die Lage.', wer: 'lage', schlecht: 1, dauer: 3, ruhe: 3, wirkt: { steuer: 0, zuf: -5 } },
  arbeiteraufstand: { name: 'Arbeiteraufstand', text: 'Arbeiter zerschlagen Maschinen und legen Feuer. Bessere Stimmung beendet den Aufstand.', wer: 'lage', schlecht: 1, dauer: 3, ruhe: 4, wirkt: { betrieb: 0.4 } },
  buergerkrieg: { name: 'Bürgerkrieg', text: 'Aufständische greifen zu den Waffen und ziehen gegen das Stadtzentrum.', wer: 'lage', schlecht: 1, dauer: 4, ruhe: 6, wirkt: { steuer: 0.5, betrieb: 0.7 } },
  fest: { name: 'Volksfest', text: 'Musik, Bier und Tanz heben die Stimmung. In dieser Zeit wird weniger gearbeitet.', wer: 'selbst', dauer: 1, ruhe: 5, wirkt: { zuf: 15, betrieb: 0.9 } },
};
/** Feuer: Anwachsen und Löschkraft je Sekunde, Schaden als Anteil der vollen Festigkeit je Sekunde */
export const FEUER = { waechst: 0.022, regen: 0.03, brunnen: 0.008, siedler: 0.012, buerger: 0.0003, eimer: 0.016, wache: 0.075, weite: 44, tempo: 4, schaden: 0.011, sprung: 0.05, hoechstens: 6 };
/** Ab diesem Zeitalter wird eine Ware gehandelt: sobald ein Betrieb sie herstellen kann */
const AB_ZEIT = {}; for (const t in NEU) for (const g in NEU[t].aus) AB_ZEIT[g] = Math.min(AB_ZEIT[g] ?? 9, NEU[t].age || 0);
const STEUERZORN = 7, FRAGE = { blockade: 1, fluechtlinge: 1, haendler: 1 };

/** Szenarien erzählen ihre eigene Geschichte, in Lobby und Sandbox ist das System abschaltbar */
export const zaehltEreignis = (s) => !s.sc && (s.sb ? gilt(s, 'ereignisse') : s.rules.ereignisse !== 'aus');
export const faktor = (p, k) => p.w.er?.f?.[k] ?? 1;
export const laeuft = (p, k) => p.w.er?.aktiv.find((e) => e.k === k);
/** Knappe Waren kosten mehr und werden langsamer hergestellt */
export const knapp = (p, g) => laeuft(p, 'knapp')?.g === g;
const neu = () => ({ aktiv: [], ruhe: {}, f: {}, zorn: 0 });
/** Zahl von 0 bis 1 aus Karte, Monat und zwei Kennzahlen */
export function wurf(s, a, b) { let h = ((s.opts.seed ?? 7) * 374761393 + Math.floor(s.tick / 20) * 668265263 + a * 2147483629 + b * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 16), 2246822519); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }
const sag = (s, p, e, o = {}) => s.emit('ereignis', { p: p.id, k: e.k, ...o });

/** Löst ein Ereignis aus. Rückgabe: der laufende Eintrag oder null */
export function starte(s, p, k, B = s.buildings.filter((b) => b.owner === p.id && b.done)) {
  const E = EREIGNIS[k], er = (p.w.er ||= neu()); if (!E || !p.w.stadt || p.out || laeuft(p, k)) return null; const v = p.w.stadt, e = { k, von: s.tick, bis: s.tick + Math.round(E.dauer * MONAT) }; let ort = null;
  if (k === 'brand') { const L = B.filter((b) => !b.cells && !b.brand && (wohnraum(b) || b.def.jobs || b.def.lager) && b.type !== 'towncenter'); if (!L.length) return null; ort = L[Math.floor(wurf(s, 5, p.id) * L.length)]; zuende(s, p, ort); }
  if (k === 'flut') { e.b = B.filter((b) => !b.cells && amUfer(s, b)).map((b) => b.id); }
  if (k === 'knapp') { const L = Object.keys(WAREN).filter((g) => (AB_ZEIT[g] ?? 1) <= Math.max(1, ...s.players.map((q) => (q.out ? 0 : q.age)))); e.g = L[Math.floor(wurf(s, 6, 0) * L.length)]; }
  if (k === 'blockade') e.preis = 80 + p.age * 60;
  if (k === 'fluechtlinge') e.n = Math.max(3, Math.min(Math.floor(v.raum - v.n), Math.round(4 + v.raum * 0.12)));
  if (k === 'haendler') { const L = Object.keys(WAREN).filter((g) => (AB_ZEIT[g] ?? 1) <= p.age && (p.w.lager[g] || 0) + 30 <= p.w.kap); if (!L.length) return null; e.g = L[Math.floor(wurf(s, 7, p.id) * L.length)]; e.n = 30; e.preis = Math.ceil(WAREN[e.g].preis * (p.w.kurs[e.g] ?? 1) * 0.6 * e.n); }
  if (k === 'goldfund') { const u = s.units.find((q) => q.owner === p.id && q.order?.t === 'gather' && s.ents.get(q.order.id)?.type === 'mine'), m = u && s.ents.get(u.order.id); if (m) { m.amount += 400; m.max = Math.max(m.max, m.amount); ort = m; } e.n = 120 + p.age * 60; p.coin += e.n; p.stats.gathered += e.n; }
  if (k === 'arbeiteraufstand') { const L = betriebe(B).filter((b) => !b.brand); if (L.length) { ort = L[Math.floor(wurf(s, 8, p.id) * L.length)]; zuende(s, p, ort); } }
  if (k === 'buergerkrieg') { ort = rebellen(s, p, e, B); if (!ort) return null; }
  if (k === 'erntedank') p.food *= 0.95;
  if (E.frage) e.frage = 1; er.ruhe[k] = s.tick + Math.round((E.dauer + E.ruhe) * MONAT); if (E.dauer || E.wer === 'lage') er.aktiv.push(e); rechne(p); sag(s, p, e, { an: 1, n: e.n, g: e.g, preis: e.preis, ...(ort && { x: ort.x, z: ort.z }) }); return e;
}
function ende(s, p, e) { const er = p.w.er; er.aktiv = er.aktiv.filter((q) => q !== e); if (e.k === 'buergerkrieg') for (const id of e.r) { const u = s.ents.get(id); if (u) s.removeEnt(u, s.units); } rechne(p); sag(s, p, e, { aus: 1 }); }
function rechne(p) { const f = {}; for (const e of p.w.er.aktiv) for (const [q, n] of Object.entries(EREIGNIS[e.k].wirkt)) f[q] = q === 'zuf' || q === 'forschung' ? (f[q] ?? 0) + n : (f[q] ?? 1) * n; p.w.er.f = f; }
/** Wirkung auf die Stimmung, je Ereignis eine Zeile */
export function launen(p) { const v = p.w.stadt; return (p.w.er?.aktiv || []).map((e) => [`e_${e.k}`, e.k === 'seuche' ? -8 * (1 - (v.da.medizin || 0)) : EREIGNIS[e.k].wirkt.zuf || 0]).filter((q) => q[1]); }

// ---------- Hochwasser ----------
const UFER = 5, TIEF = 1.6;
export function amUfer(s, b) { if (s.h(b.x, b.z) > TIEF) return false; const r = Math.ceil(b.size / 2) + UFER; for (let i = 0; i < 24; i++) for (const q of [r, r - 2]) if (s.h(b.x + Mh.sin((i / 24) * 6.2832) * q, b.z + Mh.cos((i / 24) * 6.2832) * q) < -0.05) return true; return false; }
export const unterWasser = (p, b) => !!laeuft(p, 'flut')?.b.includes(b.id);

// ---------- Feuer ----------
export function zuende(s, p, b) { if (b.brand || b.cells || !b.done || b.type === 'towncenter') return false; /* das Stadtzentrum entscheidet Partien und brennt deshalb nie durch Zufall */ b.brand = { k: 0.12, an: 0, w: 0, von: s.tick }; hilfe(s, p, b); return true; }
/** Nächste Feuerwache auf dem Weg und Brunnen in der Nähe */
function hilfe(s, p, b) {
  const f = b.brand; f.q = Math.min(3, s.buildings.filter((o) => o.owner === p.id && o.done && o.def.gibt?.wasser && Mh.hypot(o.x - b.x, o.z - b.z) < 16).length); if (f.w) return; if (b.type === 'feuerwache') { f.w = s.tick; return; }
  welle(s, b.x, b.z, b.size, FEUER.weite * FELD, (o, d) => { if (o.owner !== p.id || !o.done || o.type !== 'feuerwache' || o.brand || (p.coin <= 0 && gilt(s, 'unterhalt'))) return false; f.l = s.tick + 40; f.w = f.l + Math.round((d / FELD / FEUER.tempo) * 20); f.a = o.id; return true; });
}
const nass = (s) => ['regen', 'gewitter', 'schnee'].includes((s.sb || s.natur)?.weather);
function feuerTick(s, p, B) {
  const L = B.filter((b) => b.brand); if (!L.length) return; let n = L.length;
  for (const b of L) {
    const f = b.brand; if ((s.tick - f.von) % 200 < 20) hilfe(s, p, b); let leute = 0; for (const u of s.units) if (u.owner === p.id && u.order?.t === 'build' && u.order.id === b.id && u.anim === 'giessen') leute++;
    const da = f.w && s.tick >= f.w; f.k += FEUER.waechst - (nass(s) ? FEUER.regen : 0) - f.q * FEUER.brunnen - Math.min(6, leute) * FEUER.siedler - Math.min(FEUER.eimer, p.w.stadt.n * FEUER.buerger) - (da ? FEUER.wache : 0); f.k = Math.min(1, f.k);
    if (f.k <= 0) { delete b.brand; sag(s, p, { k: 'brand' }, { geloescht: 1, x: b.x, z: b.z }); continue; }
    b.hp -= b.maxHp * FEUER.schaden * f.k; if (b.hp <= 0) { s.destroy(b, null); sag(s, p, { k: 'brand' }, { verloren: 1, x: b.x, z: b.z }); continue; }
    if (f.k > 0.55 && n < FEUER.hoechstens && wurf(s, b.id, 11) < FEUER.sprung) { const q = B.find((o) => o !== b && !o.brand && !o.cells && o.type !== 'towncenter' && o.hp > 0 && Math.max(Math.abs(o.x - b.x), Math.abs(o.z - b.z)) < (o.size + b.size) / 2 + 1.6); if (q && zuende(s, p, q)) { n++; sag(s, p, { k: 'brand' }, { mehr: 1, x: q.x, z: q.z }); } }
  }
}

// ---------- Aufständische ----------
function rebellen(s, p, e, B) {
  const tc = B.find((b) => b.type === 'towncenter'); if (!tc) return null; const a0 = wurf(s, 9, p.id) * 6.283; let at = null; s.path.who = NEUTRAL;
  for (let i = 0; i < 16 && !at; i++) { const x = tc.x + Mh.sin(a0 + i * 0.39) * 22, z = tc.z + Mh.cos(a0 + i * 0.39) * 22; if (x > 5 && z > 5 && x < N - 5 && z < N - 5) at = s.path.nearestFree(x, z, 5); } if (!at) return null;
  e.r = []; const n = Math.min(14, 4 + Math.round(p.w.stadt.n / 14)); for (let i = 0; i < n; i++) { const u = s.addUnit(i % 3 ? 'pikeman' : 'musketeer', NEUTRAL, at[0] + (i % 4) * 0.8 - 1.2, at[1] + Math.floor(i / 4) * 0.8); u.rebell = p.id; e.r.push(u.id); s.give(u, { t: 'amove', x: tc.x, z: tc.z + tc.size / 2 + 2, dir: null }); }
  const v = p.w.stadt; bewege(v, -Math.min(v.n * 0.15, n)); return { x: at[0], z: at[1] };
}

// ---------- Takt ----------
/** Einmal je Sekunde und Spieler, aus stadtTick */
export function ereignisTick(s, p, B) {
  if (!zaehltEreignis(s)) { if (p.w.er) { for (const e of [...p.w.er.aktiv]) ende(s, p, e); p.w.er = null; for (const b of B) delete b.brand; } return; }
  const er = (p.w.er ||= neu()), v = p.w.stadt; feuerTick(s, p, B);
  for (const e of [...er.aktiv]) {
    const E = EREIGNIS[e.k];
    if (e.k === 'seuche') { const hilft = v.da.medizin || 0; bewege(v, (-v.n * 0.07 * (1 - hilft)) / 60); e.bis -= Math.round(20 * hilft); }
    if (e.k === 'flut') for (const id of e.b) { const b = s.ents.get(id); if (b && b.hp > b.maxHp * 0.25) b.hp -= (b.maxHp * 0.22) / (E.dauer * 60); }
    const vorbei = E.dauer && s.tick >= e.bis; if (e.frage && vorbei) antwort(s, p, e, false); else if (vorbei || (e.k === 'blockade' && fregatten(s, p) > 1) || (e.k === 'notstand' && essen(p) > 2) || (e.k === 'steueraufstand' && v.steuer <= 5) || (e.k === 'arbeiteraufstand' && v.zuf >= 25) || (e.k === 'buergerkrieg' && !e.r.some((id) => s.ents.has(id)))) ende(s, p, e);
  }
  const darf = (k) => !(er.ruhe[k] > s.tick) && !laeuft(p, k); if (v.n > 20 && essen(p) < 1 && !v.hunger && s.tick > 2 * MONAT && darf('notstand')) starte(s, p, 'notstand', B);
  if (Math.floor(s.tick / MONAT) === Math.floor((s.tick - 20) / MONAT) || s.tick < AB * MONAT) return;
  // Monatswechsel: erst folgt die Stadt ihrer Stimmung, dann entscheidet das Los
  er.zorn = v.zuf < 10 ? er.zorn + 1 : 0; const sicher = p.w.burg?.ordnung || 0;
  if (v.zuf < 35 && v.steuer >= STEUERZORN && darf('steueraufstand')) return void starte(s, p, 'steueraufstand', B);
  if (er.zorn >= 2 && wurf(s, 1, p.id) > sicher && darf('buergerkrieg')) return void starte(s, p, 'buergerkrieg', B);
  if (v.zuf < 18 && betriebe(B).length > 2 && darf('arbeiteraufstand')) return void starte(s, p, 'arbeiteraufstand', B);
  const H = s.sb ? HAEUFIGKEIT.normal : HAEUFIGKEIT[s.rules.ereignisse] || HAEUFIGKEIT.normal, zahl = er.aktiv.length;
  const los = (wer, a, b) => { const L = Object.keys(EREIGNIS).filter((k) => EREIGNIS[k].wer === wer && (wer === 'land' || (darf(k) && !(zahl && EREIGNIS[k].schlecht)))).map((k) => [k, EREIGNIS[k].wann(s, p, B)]).filter((q) => q[1] > 0); let r = wurf(s, a, b) * L.reduce((n, q) => n + q[1], 0); return L.find((q) => (r -= q[1]) <= 0)?.[0]; };
  // Ereignisse des Landes treffen alle Völker im selben Augenblick; ausgelost wird mit dem ersten lebenden Volk
  if (s.players.find((q) => !q.out) === p && wurf(s, 2, 0) < H.land) { const k = los('land', 3, 0); if (k && darf(k)) for (const q of s.players) starte(s, q, k); return; }
  if (zahl < 2 && wurf(s, 4, p.id) < H.stadt) { const k = los('stadt', 10, p.id); if (k) starte(s, p, k, B); }
}

// ---------- Befehle ----------
export const festKosten = (p) => ({ food: Math.round(60 + Math.max(0, p.w.stadt?.n || 0) * 1.2), coin: Math.round(30 + Math.max(0, p.w.stadt?.n || 0) * 0.6) });
/** Warum geht kein Volksfest? Leer = es geht */
export function festGrund(s, p) {
  const er = p.w.er, k = festKosten(p); if (!er || !p.w.stadt) return 'aus'; if (laeuft(p, 'fest')) return 'Das Fest ist in vollem Gang.'; if (er.ruhe.fest > s.tick) return 'Die Stadt hat erst vor Kurzem gefeiert.'; return s.can(p, k) ? '' : 'Dafür fehlen Nahrung oder Münzen.';
}
function antwort(s, p, e, ja) {
  const v = p.w.stadt; if (ja && e.k !== 'fluechtlinge' && p.coin < e.preis) return false; delete e.frage;
  if (e.k === 'blockade') { if (ja) p.coin -= e.preis; else return true; } // die Blockade selbst läuft bis zum Ende ihrer Frist weiter
  if (e.k === 'fluechtlinge' && ja) { bewege(v, Math.min(e.n, Math.max(0, v.raum - v.n))); p.food = Math.max(0, p.food - e.n * 2); }
  if (e.k === 'haendler' && ja) { p.coin -= e.preis; p.w.lager[e.g] = Math.min(Math.max(p.w.kap, p.w.lager[e.g] || 0), (p.w.lager[e.g] || 0) + e.n); }
  p.w.er.aktiv = p.w.er.aktiv.filter((q) => q !== e); rechne(p); sag(s, p, e, ja ? { ja: 1, n: e.n, g: e.g } : { aus: 1 }); return true;
}
export function ereignisBefehl(s, p, c) {
  if (!zaehltEreignis(s) || !p.w.er || !p.w.stadt) return false;
  if (c.k === 'fest') { if (festGrund(s, p)) return false; s.pay(p, festKosten(p)); return !!starte(s, p, 'fest'); }
  const e = FRAGE[c.k] && laeuft(p, c.k); return !!e?.frage && antwort(s, p, e, !!c.ja);
}
/** Computergegner: höchstens ein Befehl je Aufruf */
export function ereignisPlan(s, p) {
  const er = p.w.er, v = p.w.stadt; if (!er || !v) return null;
  for (const e of er.aktiv) if (e.frage) { if (e.k === 'fluechtlinge') return { c: 'ereignis', k: e.k, ja: p.food > 80 }; if (e.k === 'haendler') return { c: 'ereignis', k: e.k, ja: p.coin > e.preis * 2.5 }; if (e.k === 'blockade' && p.coin > e.preis * 3) return { c: 'ereignis', k: e.k, ja: true }; }
  const K = festKosten(p); return s.tick > AB * MONAT && v.zuf < 56 && p.food > K.food * 2.5 && p.coin > K.coin * 3 && !festGrund(s, p) ? { c: 'ereignis', k: 'fest' } : null;
}
