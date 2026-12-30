// Berufe an festen Arbeitsplätzen: Holzfäller am Baum, Bergleute an Mine und Bruch, Schmied am Amboss.
// Jeder Platz gehört genau einem Siedler. Gebucht wird im Augenblick des Treffers, der Fortschritt steht am Baum oder im Betrieb.
// Läuft im festen Schritt der Simulation und benutzt nur mathe.js, damit alle Mitspieler dasselbe rechnen.
import * as Mh from './mathe.js';
import { DT, RESOURCES } from './data.js';
import { zug } from './wirtschaft.js';
import { zaehle } from './arbeit.js';

/** Handgriffe: t Ticks je Umlauf, treffer: Ticks nach Beginn, in denen das Werkzeug trifft. Die Bewegungen im Bild haben dieselbe Dauer */
export const GRIFF = {
  chop: { t: 21, treffer: [16] }, asten: { t: 21, treffer: [16] }, saegen: { t: 40, treffer: [10, 30] },
  brechen: { t: 30, treffer: [23] }, mine: { t: 21, treffer: [16] }, schaufeln: { t: 44, treffer: [30] },
  schmieden: { t: 16, treffer: [12] }, gluehen: { t: 40, treffer: [20] }, loeschen: { t: 40, treffer: [8] }, build: { t: 12, treffer: [9] },
};
export const schlaegt = (s, u) => { const G = GRIFF[u.anim]; return !!G && G.treffer.includes((s.tick - u.at) % G.t); };

// ---------- Baum ----------
export const FAELLEN = 10, ENTASTEN = 24, STAMM = 2.9; // Hiebe bis zum Fall, Hiebe an den Ästen, Länge des Stamms
const STEHEND = 3, LIEGEND = 4, NACHSCHLAG = 1.04; // so viele Leute je Baum; gleicht die Hiebe ohne Ertrag aus
const W = Math.SQRT1_2;
/** Acht Richtungen; der Index steht als t.w am gefällten Baum */
export const RICHTUNG = [[0, 1], [W, W], [1, 0], [W, -W], [0, -1], [-W, -W], [-1, 0], [-W, W]];
/** Bäume stehen nicht genau in der Zellmitte: feste Verschiebung je Baum, gleich in Rechnung und Bild */
export const versatz = (t) => [(((t.id * 73) % 41) / 40 - 0.5) * 0.44, (((t.id * 151) % 43) / 42 - 0.5) * 0.44];
export const liegt = (t) => (t.k || 0) >= FAELLEN;
/** Rest des Stamms zwischen 1 und 0; vom dünnen Ende her wird abgelängt */
export const stammRest = (t) => Math.min(1, Math.max(0, t.amount / (t.lk || t.max)));
const LAENGS = [0.75, 1.55, 2.35], NEBEN = 0.45;
function baumplatz(t, i) {
  const [vx, vz] = versatz(t), x = t.x + vx, z = t.z + vz;
  if (i < 8) { const [a, b] = RICHTUNG[i]; return { x: x + a * 0.72, z: z + b * 0.72, zx: x, zz: z }; }
  const [a, b] = RICHTUNG[t.w || 0], l = LAENGS[(i - 8) >> 1], q = i & 1 ? 1 : -1; return { x: x + a * l + b * NEBEN * q, z: z + b * l - a * NEBEN * q, zx: x + a * l, zz: z + b * l };
}

// ---------- Silbermine ----------
/** Drehung des Bergs im Bild */
export const mineDreh = (t) => (((t.id * 37) % 11) / 10 - 0.5) * 1.1;
const GRAD = Math.PI / 180, WAND = [63, 89, 115, 141, 167, 193, 219, 245, 271, 297];
/** Abstand der Felswand von der Mitte je Gestalt und Winkel, am Modell gemessen */
const FELS = [[0.8, 1.13, 1.08, 1.08, 1.23, 1.07, 1.02, 1.0, 1.06, 0.82], [0.82, 1.08, 0.96, 1.21, 1.17, 1.13, 0.98, 1.05, 1.06, 0.82], [0.85, 1.16, 1.1, 1.14, 1.12, 1.07, 0.95, 1.0, 1.18, 0.74]];
function minenplatz(t, i) {
  const r = mineDreh(t), g = t.id % 3; if (i < 10) { const w = WAND[i] * GRAD + r, d = FELS[g][i] + 0.56; return { x: t.x + Mh.sin(w) * d, z: t.z + Mh.cos(w) * d, zx: t.x, zz: t.z, anim: 'brechen' }; }
  const m = g === 1 ? -1 : 1, c = Mh.cos(r), s = Mh.sin(r), um = (x, z) => [t.x + x * c + z * s, t.z + z * c - x * s], [x, z] = um(m * 0.9, 1.72), [a, b] = um(m * 0.78, 1.02); return { x, z, zx: a, zz: b, anim: 'mine' }; // Halde vor dem Stollen
}

// ---------- Betriebe ----------
/** Plätze im Haus: Ort und Ziel des Blicks in Feldern des Modells, davor der Weg von außen */
const GRUBE = [{ p: [1.2, 1.8], z: [1.25, 1.45], weg: [[1.2, 2.45]], anim: 'mine' }, { p: [-0.15, 1.34], z: [0.45, 1.46], weg: [[-0.15, 2.45]], anim: 'schaufeln' }, { p: [1.65, -0.52], z: [1.6, -1.55], weg: [[2.45, -0.5]], anim: 'brechen' }, { p: [-0.03, -0.68], z: [0.2, -1.6], weg: [[0.05, 2.45], [0.05, 0.1]], anim: 'brechen' }];
export const PLATZ = {
  coalmine: GRUBE, ironmine: GRUBE,
  quarry: [{ p: [-1.1, -0.33], z: [-1.1, -1], weg: [[-2.45, 0.1], [-1.3, 0.1]], anim: 'brechen' }, { p: [-0.35, -0.33], z: [-0.35, -1], weg: [[-2.45, 0.35], [-0.4, 0.35]], anim: 'brechen' }, { p: [-1.1, 1.7], z: [-1.1, 1.2], weg: [[-1.1, 2.45]], anim: 'build' }, { p: [1.4, 1.78], z: [1.4, 1.35], weg: [[1.4, 2.45]], anim: 'mine' }],
  toolsmith: [{ p: [0.72, 0.5], z: [0.75, -0.1], weg: [[-0.3, 1.95], [-0.25, 0.68]], anim: 'schmieden' }, { p: [1.28, -0.58], z: [0.75, -0.95], weg: [[1.95, -0.55]], anim: 'gluehen' }],
};
/** Löschfass neben dem Amboss */
const FASS = [1.2, 0.3], CR = [1, 0, -1, 0], SR = [0, 1, 0, -1];
const insBild = (b, [x, z]) => { const r = (b.rot || 0) & 3; return [b.x + x * CR[r] + z * SR[r], b.z + z * CR[r] - x * SR[r]]; };
function hausplatz(b, i) { const q = PLATZ[b.type][i], [x, z] = insBild(b, q.p), [zx, zz] = insBild(b, q.z); return { x, z, zx, zz, anim: q.anim, weg: q.weg.map((w) => insBild(b, w)) }; }

// ---------- Vergabe ----------
export const hatPlaetze = (t) => (t.kind === 'res' ? t.type === 'tree' || t.type === 'mine' : !!PLATZ[t.type]);
export const platz = (t, i) => (t.type === 'tree' ? baumplatz(t, i) : t.type === 'mine' ? minenplatz(t, i) : hausplatz(t, i));
/** Wer sitzt wo? Verlassene Plätze fallen dabei heraus */
function belegung(s, t) {
  const L = s.plaetze.get(t.id); if (!L) return null;
  for (const [i, id] of L) { const u = s.ents.get(id), o = u?.order; if (o?.t !== 'gather' || o.id !== t.id || o.p !== i) L.delete(i); }
  if (!L.size) { s.plaetze.delete(t.id); return null; } return L;
}
export const hoechstens = (t) => (t.type === 'tree' ? (liegt(t) ? LIEGEND : STEHEND) : t.type === 'mine' ? 11 : PLATZ[t.type].length);
export const belegt = (s, t) => belegung(s, t)?.size || 0;
export const istVoll = (s, t) => hatPlaetze(t) && (belegung(s, t)?.size || 0) >= hoechstens(t);
/** Nach dem Laden. Ohne gespeicherte Belegung hilft der Blick in die Aufträge */
export function plaetzeLaden(s, P) { s.plaetze = new Map((P || []).map(([id, L]) => [id, new Map(L)])); if (P) return; for (const u of s.units) if (u.order?.t === 'gather' && u.order.p != null) nimm(s, u.order, u); }
function nimm(s, o, u) { let L = s.plaetze.get(o.id); if (!L) s.plaetze.set(o.id, (L = new Map())); L.set(o.p, u.id); }

function gueltig(s, t, i) {
  if (t.type === 'tree') { if (liegt(t) ? i >= 8 && LAENGS[(i - 8) >> 1] > Math.max(0.8, stammRest(t) * STAMM + 0.1) : i > 7) return false; } else if (t.kind === 'building') return true;
  const p = platz(t, i); return s.path.freeAt(p.x, p.z);
}
const plaetzeVon = (t) => (t.type === 'tree' ? (liegt(t) ? 14 : 8) : hoechstens(t));
/** Steht dort schon jemand Ellbogen an Ellbogen? */
const eng = (t, L, p) => { if (t.type === 'tree' && L) for (const j of L.keys()) { const q = platz(t, j); if (Mh.hypot(q.x - p.x, q.z - p.z) < 0.7) return true; } return false; };
/** Kommt man von dem Standort, der mit path.umkreis gemerkt ist, an einen freien Platz? */
export function zugang(s, t) {
  const L = s.plaetze.get(t.id); for (let i = 0, n = plaetzeVon(t); i < n; i++) if (!L?.has(i) && gueltig(s, t, i)) { const p = platz(t, i); if (!eng(t, L, p) && s.path.erreicht(p.x, p.z)) return true; } return false;
}
function waehle(s, u, t) {
  const L = belegung(s, t); if ((L?.size || 0) >= hoechstens(t)) return -1;
  const n = plaetzeVon(t), wild = t.kind === 'res'; let best = -1, bs = 1e9; if (wild) s.path.umkreis(u.x, u.z);
  for (let i = 0; i < n; i++) {
    if (L?.has(i) || !gueltig(s, t, i)) continue; const p = platz(t, i); if (eng(t, L, p) || (wild && !s.path.erreicht(p.x, p.z))) continue; let v = Mh.hypot(p.x - u.x, p.z - u.z);
    if (t.type === 'tree') { if (liegt(t) && i < 8) v += 6; } // lieber am Stamm als am Stumpf
    else if (t.kind === 'building') v = i; // der Amboss kommt vor dem Blasebalg
    if (v < bs) { bs = v; best = i; }
  }
  return best;
}

// ---------- Weg zum Platz ----------
const tempo = (s, u) => u.def.speed * DT * (u.krank || u.wund ? 0.75 : 1);
/** Geht geradeaus, auch über die gesperrten Zellen eines Betriebs; true am Ziel */
function gerade(s, u, x, z, still) {
  const dx = x - u.x, dz = z - u.z, d = Mh.hypot(dx, dz), v = tempo(s, u); if (d <= v) { u.x = x; u.z = z; return true; }
  u.x += (dx / d) * v; u.z += (dz / d) * v; if (!still || d > 0.3) { u.moving = true; s.setAnim(u, 'walk'); s.turn(u, Mh.atan2(dx, dz), 0.35); } return false;
}
/** Wer im Betrieb steht und etwas anderes vorhat, geht erst denselben Weg hinaus */
export function hinaus(s, u) {
  const e = u.innen; if (!e) return false; const o = u.order;
  if (o?.t === 'gather' && o.id === e.id && o.p === e.p && !u.eng && !u.wund && s.ents.has(e.id)) return false;
  const w = e.weg[e.k]; if (!w || Mh.hypot(w[0] - u.x, w[1] - u.z) > 6) { u.innen = null; return false; } // versetzt worden
  if (gerade(s, u, w[0], w[1]) && --e.k < 0) { u.innen = null; u.path = null; u.key = ''; } return true;
}

/** Ein Takt Arbeit am festen Platz */
export function berufsArbeit(s, u, o, t) {
  if (t.type === 'tree' && t.bis > s.tick) { u.path = null; if (o.p != null) { o.p = null; o.da = 0; } o.on = false; s.setAnim(u, 'idle'); s.turn(u, Mh.atan2(t.x - u.x, t.z - u.z), 0.2); return; } // der Baum stürzt
  let L = o.p != null && s.plaetze.get(t.id); if (o.p != null && (L?.get?.(o.p) !== u.id || (o.da && s.tick % 10 === 0 && !gueltig(s, t, o.p)))) { if (L?.get?.(o.p) === u.id) L.delete(o.p); o.p = null; o.da = 0; o.on = false; }
  if (o.p == null) {
    if (o.wart > s.tick) return s.setAnim(u, 'idle');
    const i = waehle(s, u, t);
    if (i < 0) { // voll oder zugewachsen: gleichartiges in der Nähe, sonst hier warten
      const n = t.kind === 'res' && s.nearestRes(t.x, t.z, o.res, 26, o.rt, t.id, u.owner, u); if (n) return s.setOrder(u, { t: 'gather', id: n.id }); if (t.kind === 'building' || !(belegung(s, t)?.size)) return s.next(u); // unzugänglich
      if (s.gap(u, t) > 2.5) return void s.approach(u, t, 2.4); u.path = null; s.setAnim(u, 'idle'); o.wart = s.tick + 40; return;
    }
    o.p = i; o.da = 0; o.k = 0; o.dicht = null; nimm(s, o, u); u.tries = 0; u.stuck = 0;
  }
  const P = platz(t, o.p);
  if (!o.da) {
    if (P.weg && !u.innen) { // erst vor die Tür, dann der Reihe nach hinein
      const [x, z] = P.weg[0], ziel = s.path.freeAt(x, z) ? [x, z] : s.path.nearestFree(x, z) || [x, z];
      if (Mh.hypot(ziel[0] - u.x, ziel[1] - u.z) > 0.35) { s.setAnim(u, 'walk'); s.goto(u, ziel[0], ziel[1], 0); haengt(s, u, o, t); return; }
      u.path = null; u.innen = { id: t.id, p: o.p, k: 0, weg: [[u.x, u.z], ...P.weg.slice(1)] };
    }
    if (u.innen) { const e = u.innen, w = e.weg[e.k + 1]; if (w) { if (gerade(s, u, w[0], w[1])) e.k++; return; } if (!gerade(s, u, P.x, P.z)) return; }
    else { const d = Mh.hypot(P.x - u.x, P.z - u.z); if (o.dicht !== o.p && (d > 0.9 || (d > 0.05 && !s.path.clear(u.x, u.z, P.x, P.z)))) { s.setAnim(u, 'walk'); const an = s.goto(u, P.x, P.z, 0); if (an && !u.path && d < 1.3) o.dicht = o.p; /* zwischen Stämmen zu eng für die Wegsuche: der letzte Schritt geradeaus */ else if (an && Mh.hypot(P.x - u.x, P.z - u.z) > 0.3 && !u.path && u.repath <= 0) u.stuck += 6; haengt(s, u, o, t); return; } if (!gerade(s, u, P.x, P.z)) return; }
    o.da = s.tick; u.path = null; u.stuck = 0; u.tries = 0;
  }
  if (u.queue.length) return s.next(u);
  if (Mh.hypot(P.x - u.x, P.z - u.z) > 0.02 && !gerade(s, u, P.x, P.z, true)) return; // weggeschoben: zurück an den Platz
  o.on = true;
  if (t.kind === 'building') return imBetrieb(s, u, o, t, P);
  s.turn(u, Mh.atan2(P.zx - u.x, P.zz - u.z), 0.3);
  s.setAnim(u, t.type === 'mine' ? P.anim : !liegt(t) ? 'chop' : (t.k || 0) < FAELLEN + ENTASTEN ? 'asten' : 'saegen');
  if (!schlaegt(s, u)) return;
  const p = s.players[u.owner], G = GRIFF[u.anim], R = RESOURCES[t.type], baum = t.type === 'tree';
  if (baum && !liegt(t)) { t.k = (t.k || 0) + 1; if (liegt(t)) faellt(s, u, t); return; }
  if (baum && u.anim === 'asten') { t.k++; t.lk = t.amount; }
  const roh = (R.rate * DT * G.t * (baum ? NACHSCHLAG : 1)) / G.treffer.length, k = Math.min(roh, t.amount), g = k * p.gather[o.res] * (s.sb?.gather || 1) * (1 + p.w.zuf * 0.2) * (p.w.zieh.length ? zug(p, o.res, t.x, t.z) : 1);
  p[o.res] += g; p.stats.gathered += g; zaehle(s, p, 'e', o.res, g); if (!s.sb?.infinite) t.amount -= k; if (t.amount <= 0.001) s.removeRes(t);
}
function haengt(s, u, o, t) {
  if (Mh.hypot(u.x - u.px, u.z - u.pz) < 0.02) u.stuck++; else if (u.stuck > 0) u.stuck -= 0.5; if (u.stuck <= 24) return;
  u.stuck = 0; u.key = ''; s.plaetze.get(t.id)?.delete(o.p); o.p = null; if (++u.tries > 3) { u.tries = 0; const n = t.kind === 'res' && s.nearestRes(u.x, u.z, o.res, 26, o.rt, t.id, u.owner); if (n) s.setOrder(u, { t: 'gather', id: n.id }); else s.next(u); }
}
/** Der Baum fällt dorthin, wo am meisten Platz zum Arbeiten ist, bei Gleichstand weg vom Holzfäller */
function faellt(s, u, t) {
  let best = 0, bs = -1e9; for (let q = 0; q < 8; q++) { t.w = q; let v = 0; for (let i = 8; i < 14; i++) { const p = platz(t, i); if (s.path.freeAt(p.x, p.z)) v++; } const [a, b] = RICHTUNG[q]; v += (a * (t.x - u.x) + b * (t.z - u.z)) * 0.6; if (v > bs) { bs = v; best = q; } }
  t.w = best; t.lk = t.amount; t.bis = s.tick + 34; s.plaetze.delete(t.id); s.emit('faellt', { id: t.id, x: t.x, z: t.z });
}
/** Schmied: aus dem Feuer nehmen, hämmern, im Fass löschen – im Takt des Betriebs. Bergleute hauen, solange die Grube läuft */
function imBetrieb(s, u, o, b, P) {
  b.cnt = (b.cnt || 0) + 1; if (b.owner !== u.owner) return s.next(u);
  let a = b.eff ? P.anim : 'idle', zx = P.zx, zz = P.zz;
  if (a === 'schmieden') { const k = b.takt || 0; if (k < 0.05 || k > 0.92) a = 'idle'; else if (k > 0.8) { a = 'loeschen'; [zx, zz] = insBild(b, FASS); } }
  s.turn(u, Mh.atan2(zx - u.x, zz - u.z), 0.25); s.setAnim(u, a);
}
