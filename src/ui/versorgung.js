// Anzeige der öffentlichen Versorgung: welche Häuser ein Gebäude erreicht (beim Platzieren und bei der Auswahl) und die Übersicht eines Dienstes über die ganze Stadt. Dazu das Werkzeug für Straßen.
import { name as tname } from './tasten.js';
import { N, BUILDINGS, AGES } from '../sim/data.js';
import { DIENST, erreicht, plaetze, bewohner, zaehltWeg } from '../sim/dienst.js';
import { SCHOEN, schmutz, hausReiz, hausWert, zaehltReiz } from '../sim/reiz.js';
import { STRASSE, FELD, erreichteFelder } from '../sim/strasse.js';
import { wohnraum, dingName } from '../sim/schichten.js';
import { aktiv } from '../sim/buerger.js';

/** Straßen stehen im Bauverzeichnis neben den Gebäuden, sind aber keine */
export const WEGE = {
  weg1: { ...STRASSE[1], art: 1, kat: 'infra', desc: 'Fester Weg aus Erde und Kies. Leute und Karren kommen schneller voran, öffentliche Gebäude reichen gut anderthalbmal so weit.' },
  weg2: { ...STRASSE[2], art: 2, kat: 'infra', desc: 'Steinpflaster. Leute und Karren kommen am schnellsten voran, öffentliche Gebäude reichen gut doppelt so weit. Häuser daran gewinnen an Wohnwert.' },
  weg0: { ...STRASSE[0], art: 0, age: 0, cost: {}, kat: 'infra', desc: 'Nimmt eine Straße wieder auf. Baustoffe werden nicht erstattet.' },
};
export const bau = (t) => BUILDINGS[t] || WEGE[t];
const wertKlasse = (w) => (w >= 58 ? 1 : w >= 42 ? 0.5 : 0);

export class Versorgung {
  constructor(game) { this.g = game; this.dienst = null; this.sig = ''; }
  haeuser() { const s = this.g.sim; return s.buildings.filter((b) => b.owner === this.g.me && b.done && wohnraum(b)); }
  /** Übersicht eines Dienstes ('reiz' für den Wohnwert) einschalten; null schaltet ab */
  schalte(k) { this.dienst = k; this.sig = ''; if (!k) { this.g.hint(''); this.g.view.reich.aus(); } }
  /** Was gerade zu zeigen ist */
  ziel() {
    const g = this.g, m = g.mode; if (m?.t === 'build') return { type: m.type, vor: true }; if (m) return null; if (this.dienst) return { k: this.dienst };
    const e = g.sel.length === 1 && g.sim.get(g.sel[0]); return e && e.kind === 'building' && e.owner === g.me && e.done && (DIENST[e.type] || (BUILDINGS[e.type].kat === 'zier' && SCHOEN[e.type])) ? { type: e.type, b: e } : null;
  }
  takt() {
    const g = this.g, s = g.sim, V = g.view.reich, z = aktiv(s) || s.sb ? this.ziel() : null; if (!z) { if (this.sig) { this.sig = ''; V.aus(); } return; }
    const p = z.vor ? g.view.ghost?.position : z.b, sig = [z.k || z.type, z.vor ? 'v' : z.b?.id, p?.x, p?.z, s.netzV, z.vor ? 0 : (s.tick / 20) | 0].join(); if (sig === this.sig) return; this.sig = sig;
    if (z.k) return this.uebersicht(z.k); const D = DIENST[z.type], H = this.haeuser(); if (!p) return;
    if (D && zaehltWeg(s)) return this.reichweite(z, p, D, H); if (zaehltReiz(s) && (SCHOEN[z.type] || schmutz(BUILDINGS[z.type]))) return this.umkreis(z, p, H); V.aus(); if (z.vor) g.hint(g.bauHinweis(z.type));
  }
  uebersicht(k) {
    const g = this.g, H = this.haeuser(), wert = (h) => (k === 'reiz' ? wertKlasse(hausWert(h.reiz || [0, 0])) : h.vers?.[k] || 0), n = H.filter((h) => wert(h) >= 0.95).length; g.view.reich.zeige(H.map((h) => [h, wert(h)]));
    g.hint(k === 'reiz' ? `Wohnwert: ${n} von ${H.length} Häusern liegen schön. Esc: beenden.` : `${dingName(k)}: ${n} von ${H.length} Häusern voll versorgt. Esc: beenden.`);
  }
  reichweite(z, p, D, H) {
    const g = this.g, s = g.sim, v = g.p.w.stadt, k = Object.keys(D)[0], size = BUILDINGS[z.type].size, weit = D[k][0] * FELD, L = new Map(erreicht(s, g.me, z.type, p.x, p.z, size, z.b?.id || 0).filter((q) => q[1] <= weit)), felder = (setze) => erreichteFelder(p.x, p.z, size, s, weit, (i, d) => setze(i, 0.7 - (d / weit) * 0.6));
    if (z.b && wohnraum(z.b)) L.set(z.b.id, 0); let rest = plaetze(z.b || { type: z.type, st: 0 }, k), neu = 0; const platz = rest, W = new Map();
    if (z.vor) for (const id of L.keys()) { const h = s.get(id), da = h.vers?.[k] || 0, n = v && v.n > 0 ? bewohner(v, h) : 0; if (da >= 1) continue; const gibt = n > 0 ? Math.min(rest, n * (1 - da)) : 0; rest -= gibt; const w = n > 0 ? da + gibt / n : rest > 0 ? 1 : da; if (w > da + 0.01) neu++; W.set(id, w); }
    g.view.reich.zeige(H.filter((h) => z.vor || L.has(h.id) || !(h.vers?.[k] > 0.02)).map((h) => [h, W.get(h.id) ?? h.vers?.[k] ?? 0, z.vor ? W.has(h.id) : L.has(h.id)]), felder);
    if (z.vor) g.hint(`${dingName(k)}: erreicht ${L.size} von ${H.length} Häusern, ${neu} davon neu. ${platz} Plätze. ${tname('KeyR')}: drehen. Rechtsklick: abbrechen.`);
  }
  umkreis(z, p, H) {
    const g = this.g, s = g.sim, d = BUILDINGS[z.type], S = SCHOEN[z.type], X = schmutz(d), w = (S || X)[1], B = s.buildings.filter((b) => b.owner === g.me && b.done), neu = z.vor ? [...B, { id: 1e9, type: z.type, def: d, x: p.x, z: p.z, size: d.size, eff: 1 }] : B, L = [], nah = (h) => Math.hypot(h.x - p.x, h.z - p.z) - (h.size + d.size) / 2 + 1 < w;
    let n = 0; for (const h of H) { const t = nah(h); if (t) n++; L.push([h, wertKlasse(hausWert(hausReiz(s, h, neu))), t]); }
    g.view.reich.zeige(L.filter((q) => q[2]), (setze) => { const r = w + d.size / 2; for (let c = Math.max(0, Math.floor(p.z - r)); c <= Math.min(N - 1, p.z + r); c++) for (let a = Math.max(0, Math.floor(p.x - r)); a <= Math.min(N - 1, p.x + r); a++) { const e = Math.hypot(a + 0.5 - p.x, c + 0.5 - p.z) / r; if (e < 1) setze(c * N + a, 0.6 - e * 0.35); } }, S ? undefined : [240, 120, 50]);
    if (z.vor) g.hint(S ? `Verschönert ${n} Häuser. ${tname('KeyR')}: drehen. Umschalt: mehrere. Rechtsklick: abbrechen.` : `Rauch und Lärm stören ${n} Häuser. ${tname('KeyR')}: drehen. Umschalt: mehrere. Rechtsklick: abbrechen.`);
  }

  // ---------- Straßen ----------
  warum(t) { const g = this.g, d = WEGE[t]; return !g.sim.aged(g.p, d.age) ? `Benötigt: ${AGES[d.age].name}` : ''; }
  hinweis(art) { return art ? 'Straße mit gedrückter Maustaste ziehen. Rechtsklick: beenden.' : 'Über die Straße ziehen, die weg soll. Rechtsklick: beenden.'; }
  /** Vorschau unter dem Zeiger, neu gerechnet, sobald er ein anderes Feld erreicht */
  strasse(m, p) {
    const g = this.g, a = m.from || p; if (m.from) m.to = p; const sig = [m.art, a.x | 0, a.z | 0, p.x | 0, p.z | 0, g.sim.netzV, (g.sim.tick / 10) | 0].join(); if (sig === m.sig) return; m.sig = sig;
    const plan = (m.plan = g.sim.strassenPlan(g.me, m.art, a.x, a.z, p.x, p.z)); if (g.planen) for (const c of plan.cells) c.ok = c.neu; g.view.reich.strasse(plan.cells); if (!m.from) return g.hint(this.hinweis(m.art)); if (plan.weit) return g.hint('Zu weit. Zieht die Straße in Abschnitten.'); if (!plan.cells.length) return g.hint('Hier führt kein Weg hindurch.');
    if (g.planen) return g.hint(`${plan.cells.filter((c) => c.neu).length} Felder Straße einplanen`);
    const kurz = plan.cells.some((c) => c.neu && !c.ok), K = plan.kosten; g.hint(`${plan.n === 1 ? '1 Feld' : `${plan.n} Felder`}${K.wood ? `, ${K.wood} Holz` : ''}${K.coin ? `, ${K.coin} Münzen` : ''}${K.stone ? `, ${K.stone} Stein` : ''}${kurz ? '. Für den gelben Teil fehlen Mittel.' : ''}`);
  }
  lege() {
    const g = this.g, m = g.mode, a = m.from, b = m.to || a, plan = m.plan; m.from = m.to = null; m.sig = ''; const n = g.planen ? g.cmd({ c: 'plan', type: m.type || `weg${m.art}`, x: a.x, z: a.z, x1: b.x, z1: b.z }, true) : g.cmd({ c: 'strasse', art: m.art, x: a.x, z: a.z, x1: b.x, z1: b.z }, true); if (n) return g.sound.play('build');
    g.sound.play('error'); g.log(plan?.weit ? 'Zu weit. Zieht die Straße in Abschnitten.' : plan?.cells.some((c) => c.neu) ? 'Dafür fehlen die Mittel.' : m.art ? 'Hier lässt sich keine Straße bauen.' : 'Hier liegt keine Straße.', 1);
  }
}
