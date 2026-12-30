// Felder: begehbare Äcker neben Mühle, Plantage und Bauernhof. Jede Teilfläche hat ihren eigenen Zustand und gehört
// während der Arbeit genau einem Siedler. Gebucht wird, was wirklich geschnitten, gesammelt und zum Haus getragen wurde.
// Läuft im festen Schritt der Simulation und benutzt nur mathe.js, damit alle Mitspieler dasselbe rechnen.
import { faktor } from './ereignis.js';
import { kraft, ruht, zaehle } from './arbeit.js';
import * as Mh from './mathe.js';
import { N, DT, BUILDINGS } from './data.js';
import { stufe, zug } from './wirtschaft.js';
import { sorte } from './buerger.js';

/** Zustände einer Teilfläche. TOT: dort steht etwas anderes, etwa ein Baum */
export const TOT = -1, BRACHE = 0, GEHACKT = 1, WAECHST = 2, REIF = 3, GARBE = 4;
/** Feldfrüchte. wachs: Sekunden bis zur Reife ohne Pflege · ertrag: Menge je Teilfläche gegenüber Weizen · ernte: Bewegung · dauer: Reben und Sträucher bleiben stehen, nach dem Lockern des Bodens wachsen sie ohne neue Aussaat */
export const FRUCHT = {
  weizen: { name: 'Weizen', von: ['mill', 'farm'], wachs: 62, ertrag: 1, ernte: 'sense' },
  roggen: { name: 'Roggen', von: ['mill', 'farm'], wachs: 54, ertrag: 0.94, ernte: 'sense' },
  gerste: { name: 'Gerste', von: ['mill', 'farm'], wachs: 48, ertrag: 0.9, ernte: 'sense' },
  mais: { name: 'Mais', von: ['mill'], wachs: 86, ertrag: 1.16, ernte: 'gather' },
  kartoffel: { name: 'Kartoffeln', von: ['mill'], wachs: 74, ertrag: 1.09, ernte: 'farm' },
  karotte: { name: 'Karotten', von: ['mill'], wachs: 44, ertrag: 0.88, ernte: 'farm' },
  kohl: { name: 'Kohl', von: ['mill'], wachs: 66, ertrag: 1.03, ernte: 'gather' },
  kuerbis: { name: 'Kürbisse', von: ['mill'], wachs: 96, ertrag: 1.2, ernte: 'gather' },
  baumwolle: { name: 'Baumwolle', von: ['plantation'], wachs: 64, ertrag: 1, ernte: 'gather' },
  tabak: { name: 'Tabak', von: ['plantation'], wachs: 54, ertrag: 0.94, ernte: 'gather' },
  zucker: { name: 'Zuckerrohr', von: ['plantation'], wachs: 84, ertrag: 1.14, ernte: 'sense' },
  tee: { name: 'Tee', von: ['plantation'], dauer: 1, wachs: 52, ertrag: 0.8, ernte: 'gather' },
  kaffee: { name: 'Kaffee', von: ['plantation'], dauer: 1, wachs: 98, ertrag: 0.98, ernte: 'gather' },
  wein: { name: 'Wein', von: ['plantation'], dauer: 1, wachs: 110, ertrag: 1.08, ernte: 'gather' },
};
export const fruechte = (type) => Object.keys(FRUCHT).filter((k) => FRUCHT[k].von.includes(type));

/** Dauer eines Handgriffs auf einer Teilfläche und Zahl der Hiebe. Die Bewegungen im Bild laufen im selben Takt */
export const ARBEIT = {
  hacken: { anim: 'farm', takte: 2, t: 4.2 }, saeen: { anim: 'saeen', takte: 1, t: 2.1 }, pflegen: { anim: 'giessen', takte: 1, t: 2.4 },
  sense: { anim: 'sense', takte: 4, t: 5.2 }, farm: { anim: 'farm', takte: 2, t: 4.2 }, gather: { anim: 'pflueck', takte: 2, t: 4.2 },
  sammeln: { anim: 'heben', takte: 1, t: 1 }, bringen: { anim: 'absetzen', takte: 1, t: 0.6 },
};
const LAST = 3, ABSTAND = 1; // Garben je Gang; Weg zwischen Haus und Feld
/** Menge je Teilfläche Weizen; so eingestellt, dass ein Siedler im Mittel FARM_RATE erreicht */
export const JE_ZELLE = { food: 13.8, coin: 10.7, grain: 1.5 };
const SEITE = [[0, 1], [1, 0], [0, -1], [-1, 0]];

const frei = (s, x, z) => {
  const i = (z | 0) * N + (x | 0); if (x < 2 || z < 2 || x > N - 2 || z > N - 2 || s.map.terrain[i] || s.occ[i] || s.siteCell[i] || s.acker[i] || s.weg[i]) return false;
  const a = s.h(x - 0.5, z - 0.5), b = s.h(x + 0.5, z - 0.5), c = s.h(x - 0.5, z + 0.5), d = s.h(x + 0.5, z + 0.5), lo = Math.min(a, b, c, d); return lo > 0.12 && Math.max(a, b, c, d) - lo < 0.75;
};
const lage = (f, i) => { const l = i % f.w, k = (i / f.w) | 0; return [f.x + f.ux * l + f.vx * k, f.z + f.uz * l + f.vz * k]; };
export const mitte = lage;

/** Bestes Feld neben einem Gebäude: zuerst die Seite, in die das Haus zeigt, sonst die mit dem meisten freien Land. plan: Baupläne, deren Grund frei bleiben soll */
export function feldPlan(s, type, x, z, rot = 0, plan = null) {
  const d = BUILDINGS[type], [w, t] = d.feld, h = d.size / 2 + ABSTAND + 0.5; let best = null;
  for (let q = 0; q < 4; q++) for (const v of [0, 2, -2]) {
    const [vx, vz] = SEITE[(rot + q) % 4], ux = vz, uz = -vx, l = v - (w - 1) / 2, f = { x: x + vx * h + ux * l, z: z + vz * h + uz * l, ux, uz, vx, vz, w, d: t, frei: 0, ok: [] };
    for (let i = 0; i < w * t; i++) { const [a, b] = lage(f, i), o = frei(s, a, b) && !plan?.some((g) => { const m = (BUILDINGS[g.t]?.size || 1) / 2; return Math.abs(g.x - a) < m && Math.abs(g.z - b) < m; }); f.ok.push(o); if (o) f.frei++; }
    if (f.frei >= w * t * 0.8) { if (!best || best.frei < w * t * 0.8) return f; } if (!best || f.frei > best.frei) best = f;
  }
  return best;
}
/** So viele Teilflächen braucht ein Hof mindestens */
export const genug = (type, f) => f.frei >= Math.min(12, (BUILDINGS[type].feld[0] * BUILDINGS[type].feld[1]) / 2);

/** Güte des Bodens: feste Unterschiede je Teilfläche, tief liegendes Land ist feuchter */
function guete(s, x, z) { const a = ((x | 0) * 73 + (z | 0) * 151 + ((x | 0) >> 2) * 37 + ((z | 0) >> 2) * 59) % 17, h = s.h(x, z); return 0.92 + a * 0.008 + (h < 1.2 ? 0.05 : 0); }

export function feldAnlegen(s, b) {
  const p = feldPlan(s, b.type, b.x, b.z, b.rot || 0, s.ais?.[b.owner] && s.players[b.owner].w?.plan), n = p.w * p.d, L = fruechte(b.type), art = L[b.id % Math.min(3, L.length)];
  const f = (b.feld = { x: p.x, z: p.z, ux: p.ux, uz: p.uz, vx: p.vx, vz: p.vz, w: p.w, d: p.d, art, s: [], a: [], g: [], p: [], r: [], c: [], q: [], n: 0 });
  for (let i = 0; i < n; i++) { f.s.push(p.ok[i] ? BRACHE : TOT); f.a.push(0); f.g.push(0); f.p.push(0); f.r.push(0); f.q.push(0); f.c.push(art); }
  belege(s, b, b.id); if (b.done) feldBestellt(b);
}
/** Trägt die Teilflächen in die Karte ein, damit dort niemand baut */
export function belege(s, b, id) { const f = b.feld; for (let i = 0; i < f.s.length; i++) { const [x, z] = lage(f, i), k = (z | 0) * N + (x | 0); if (id ? f.s[i] !== TOT : s.acker[k] === b.id) s.acker[k] = id; } }
/** Ein neuer Hof beginnt mit einem bestellten Feld: Bahn für Bahn verschieden weit, damit sofort etwas zu ernten ist */
export function feldBestellt(b) {
  const f = b.feld; for (let i = 0; i < f.s.length; i++) if (f.s[i] !== TOT) { const g = [1, 0.62, 0.3, 0.85][(i % f.w) % 4]; f.s[i] = g === 1 ? REIF : WAECHST; f.g[i] = g; f.p[i] = 1; f.a[i] = 0; }
}

/** Zweimal je Sekunde: Wachstum, verwaiste Reservierungen, Bäume und Bauten auf dem Feld */
export function feldTick(s, b) {
  const f = b.feld, wetter = s.farm || 1, k = 0.5 * (0.5 + 0.5 * wetter); let ernte = 0;
  for (let i = 0; i < f.s.length; i++) {
    if (f.r[i]) { const o = s.ents.get(f.r[i])?.order; if (o?.t !== 'gather' || o.id !== b.id || o.f?.i !== i) f.r[i] = 0; }
    if (f.s[i] === WAECHST && b.done) { f.g[i] += k / FRUCHT[f.c[i]].wachs; if (f.g[i] >= 1) { f.g[i] = 1; f.s[i] = REIF; } }
    if (f.s[i] >= REIF) ernte++;
  }
  f.n = ernte;
  if ((s.tick + b.id) % 100 < 10) for (let i = 0; i < f.s.length; i++) { // Gefälltes gibt Land frei, Neues nimmt es
    const [x, z] = lage(f, i), q = (z | 0) * N + (x | 0);
    if (f.s[i] === TOT) { if (!s.acker[q] && frei(s, x, z)) { f.s[i] = BRACHE; f.a[i] = f.g[i] = f.p[i] = f.r[i] = 0; s.acker[q] = b.id; } }
    else if (s.occ[q]) { f.s[i] = TOT; f.r[i] = 0; if (s.acker[q] === b.id) s.acker[q] = 0; }
  }
}

/** Bucht eine Last: Nahrung und Münzen sofort, Getreide in das Lager des Hofs */
export function ablegen(s, u) {
  const t = u.trag; u.trag = null; if (!t || !(t.n > 0)) return; const p = s.players[u.owner]; if (!p) return; t.n *= faktor(p, 'ernte'); if (t.res === 'food') sorte(p, s, t.c);
  if (t.res === 'grain') { const b = s.ents.get(t.b); zaehle(s, p, 'e', 'grain', t.n); p.w.gemacht.grain = (p.w.gemacht.grain || 0) + t.n; if (b) { b.aus ||= {}; b.aus.grain = (b.aus.grain || 0) + t.n; } else p.w.lager.grain = Math.min(Math.max(p.w.kap, p.w.lager.grain || 0), (p.w.lager.grain || 0) + t.n); return; }
  p[t.res] += t.n; p.stats.gathered += t.n; zaehle(s, p, 'e', t.res, t.n); s.emit('ernte', { p: u.owner, b: t.b, res: t.res, n: t.n });
}
const voll = (b) => !!b.def.aus && (b.aus?.grain || 0) >= b.def.aus.grain * 5;

/** Sucht die nächste Aufgabe: Reifes vor Aussaat vor Hacken vor Pflege, möglichst auf der eigenen, sonst freien Bahn */
function waehle(s, u, b) {
  const f = b.feld, last = u.trag?.g || 0; if (ruht(b) || voll(b)) return last ? { w: 'bringen' } : null;
  if (last >= LAST) return { w: 'bringen' };
  const besetzt = []; let garben = 0; for (let i = 0; i < f.s.length; i++) { if (f.r[i] && f.r[i] !== u.id) besetzt[i % f.w] = 1; if (f.s[i] === GARBE && !f.r[i]) garben++; }
  let best = null, bs = 1e9;
  for (let i = 0; i < f.s.length; i++) {
    const z = f.s[i]; if (z === TOT || (f.r[i] && f.r[i] !== u.id)) continue; let w, v;
    if (z === GARBE) { w = 'sammeln'; v = last ? -5 : garben >= LAST ? -1.5 : 5; }
    else if (last) continue; // mit der Last auf der Schulter wird nur noch eingesammelt
    else if (z === REIF) { w = FRUCHT[f.c[i]].ernte; v = 0; } else if (z === GEHACKT) { w = 'saeen'; v = 0.8; } else if (z === BRACHE) { w = 'hacken'; v = 2; }
    else if (f.g[i] > 0.08 + f.p[i] * 0.28 && f.p[i] < 3) { w = 'pflegen'; v = 6; } else continue;
    if (f.a[i] > 0) v -= 2; // Angefangenes zuerst fertig machen
    const [x, y] = lage(f, i), l = i % f.w; v += Mh.hypot(x - u.x, y - u.z) * 0.7 + (besetzt[l] ? 4 : 0) - (u.bahn === l ? 1.2 : 0); if (v < bs) { bs = v; best = { w, i }; }
  }
  if (!best) return last ? { w: 'bringen' } : null;
  const [x, z] = lage(f, best.i), v = (u.x - x) * f.vx + (u.z - z) * f.vz; best.d = v <= 0 ? 1 : -1; // von der Seite her, auf der er steht
  if (!s.path.freeAt(...stand(f, best, 0)) && s.path.freeAt(...stand(f, { ...best, d: -best.d }, 0))) best.d = -best.d;
  if (f.a[best.i] > 0 && f.q[best.i]) best.d = f.q[best.i]; else f.q[best.i] = best.d; // Angefangenes von derselben Seite weiter
  f.r[best.i] = u.id; u.bahn = best.i % f.w; return best;
}
/** Standort bei Fortschritt a: der Siedler rückt nach jedem Hieb ein Stück in seiner Bahn vor */
function stand(f, j, a) {
  const A = ARBEIT[j.w], n = A.takte, h = Math.min(n, a * n), k = h | 0, r = h - k, vor = j.w === 'saeen' ? a : j.w === 'pflegen' ? 0.25 : j.w === 'sammeln' ? 0.45 : (k + (r > 0.6 ? (r - 0.6) / 0.4 : 0)) / n, m = (vor - (j.w === 'saeen' ? 0.5 : j.w === 'gather' ? 0.72 : 1)) * j.d, [x, z] = lage(f, j.i);
  return [x + f.vx * m, z + f.vz * m];
}
const nah = (u, b) => { const f = b.feld, x = u.x - f.x, z = u.z - f.z, l = x * f.ux + z * f.uz, k = x * f.vx + z * f.vz; return l > -1.6 && l < f.w + 0.6 && k > -3 && k < f.d + 0.6; };

/** Ein Takt Feldarbeit eines Siedlers. Der Fortschritt steht im Feld und bleibt bei jeder Unterbrechung erhalten */
export function feldArbeit(s, u, o, b) {
  const f = b.feld; if (b.owner !== u.owner) return s.next(u);
  if (!o.on && nah(u, b)) { if (u.queue.length) return s.next(u); o.on = true; }
  if (o.on) b.cnt = (b.cnt || 0) + 1;
  let j = o.f; if (j && j.i != null && (f.r[j.i] !== u.id || (j.w === 'sammeln') !== (f.s[j.i] === GARBE))) j = o.f = null; if (ruht(b) && j && j.w !== 'bringen') { if (j.i != null) f.r[j.i] = 0; j = o.f = null; }
  if (!j) {
    if (o.wart > s.tick) { if (!u.path) s.setAnim(u, 'idle'); else s.goto(u, u.path.at(-1)[0], u.path.at(-1)[1], 0); return; }
    j = o.f = waehle(s, u, b); u.tries = 0; u.stuck = 0;
    if (!j) { o.wart = s.tick + 20; if (!nah(u, b)) { s.setAnim(u, 'walk'); s.goto(u, f.x + f.ux * ((u.id * 7) % f.w) - f.vx, f.z + f.uz * ((u.id * 7) % f.w) - f.vz, 0); } else { u.path = null; s.setAnim(u, 'idle'); } return; }
  }
  if (j.w === 'bringen') {
    if (!j.da) { if (!s.approach(u, b, 0.8)) { if (u.tries > 2) { /* vor der Grenze in sim.js: gather, sonst gibt er den Hof auf */ u.tries = 0; ablegen(s, u); o.f = null; } return; } j.da = s.tick; s.setAnim(u, 'absetzen', true); return; }
    if (s.tick - j.da >= ARBEIT.bringen.t * 20) { ablegen(s, u); o.f = null; } return;
  }
  const A = ARBEIT[j.w], i = j.i;
  if (!j.da) { // hingehen
    const [x, z] = stand(f, j, f.a[i]), d = Mh.hypot(x - u.x, z - u.z);
    if (d > 0.12) {
      s.setAnim(u, 'walk'); const end = s.goto(u, x, z, 0); if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.02) u.stuck++; else if (u.stuck > 0) u.stuck -= 0.5;
      if (u.stuck > 30 || (end && u.key && Mh.hypot(x - u.x, z - u.z) > 0.6)) { u.stuck = 0; u.key = ''; if (++u.tries > 2) { f.r[i] = 0; f.s[i] = TOT; const [cx, cz] = lage(f, i), q = (cz | 0) * N + (cx | 0); if (s.acker[q] === b.id) s.acker[q] = 0; o.f = null; } } // unerreichbar: das Land bleibt liegen, bis es wieder frei wird
      if (!end || Mh.hypot(x - u.x, z - u.z) > 0.6) return;
    }
    j.da = 1; u.path = null; s.setAnim(u, A.anim, true); u.at = s.tick - Math.round((f.a[i] * A.t * 20) % ((A.t * 20) / A.takte)); // mitten im Hieb weiter, wo aufgehört wurde
  }
  u.moving = false; u.stuck = 0; s.turn(u, Mh.atan2(f.vx * j.d, f.vz * j.d), 0.4);
  f.a[i] = Math.min(1, f.a[i] + DT / A.t); if (j.w !== 'pflegen' && j.w !== 'sammeln') { const [x, z] = stand(f, j, f.a[i]); if (s.path.freeAt(x, z)) { const dx = x - u.x, dz = z - u.z, l = Mh.hypot(dx, dz), m = Math.min(1, 0.09 / (l || 1)); u.x += dx * m; u.z += dz * m; } }
  if (f.a[i] < 1) return;
  f.a[i] = 0; f.r[i] = 0; o.f = null;
  if (j.w === 'hacken') { if (FRUCHT[f.art].dauer && f.c[i] === f.art) { f.s[i] = WAECHST; f.g[i] = f.p[i] = 0; } else f.s[i] = GEHACKT; } else if (j.w === 'saeen') { f.s[i] = WAECHST; f.g[i] = 0; f.p[i] = 0; f.c[i] = f.art; } else if (j.w === 'pflegen') { f.p[i]++; f.g[i] = Math.min(1, f.g[i] + 0.09); }
  else if (j.w === 'sammeln') {
    f.s[i] = BRACHE; f.g[i] = 0; const p = s.players[u.owner], res = b.def.gather || 'grain', [x, z] = lage(f, i), t = (u.trag ||= { b: b.id, res, n: 0, g: 0, c: f.c[i] });
    t.n += JE_ZELLE[res] * FRUCHT[f.c[i]].ertrag * guete(s, x, z) * (s.farm || 1) * (s.sb?.gather || 1) * (1 + p.w.zuf * 0.2) * (b.def.jobs ? kraft(b) : 1) * (res === 'grain' ? stufe(b).tempo || 1 : p.gather[res] * (p.w.zieh.length ? zug(p, res, b.x, b.z) : 1)); t.g++; t.c = f.c[i];
  } else f.s[i] = GARBE;
}
/** Betriebsanzeige des Bauernhofs: er kennt keinen festen Durchgang, sondern liefert, was vom Feld kommt */
export function feldBetrieb(b) { b.takt = 0; b.eff = 0; if (ruht(b)) { b.not = b.pause ? 'pause' : 'streik'; return; } const l = Math.min(1, b.workers / b.def.jobs); if (voll(b)) { b.not = 'voll'; return; } b.eff = l * kraft(b); b.not = l < 1 ? 'arbeiter' : ''; }
