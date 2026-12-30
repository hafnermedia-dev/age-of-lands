// Einwohner auf den Straßen: Sie wohnen in den Häusern, gehen zu Markt, Schenke, Kapelle oder Brunnen und wieder heim. Zuziehende kommen vom Kartenrand oder vom Hafen, Abwandernde gehen dorthin.
// Kleidung nach Schicht (public/assets/models/figuren/buerger.glb). Nur Bild, ohne Einfluss auf das Spiel; deshalb darf hier frei gewürfelt werden.
import * as THREE from 'three';
import { N } from '../sim/data.js';
import { route } from '../sim/strasse.js';
import { DIENST } from '../sim/dienst.js';
import { wohnraum, rang } from '../sim/schichten.js';

/** Höchstzahl je Grafikstufe; anteil: so viele der Einwohner sind draußen, nachts und bei Regen weniger */
const HOECHSTENS = [14, 32, 56, 90], WAHL = { 0: 0, 1: 0.4, 2: 1.6 }, WERT = { anteil: 0.34, nacht: 0.2, regen: 0.45, tempo: 1.02, lauf: 2.3, gefahr: 13, suche: 1, spur: 0.17 };
/** Wohin man wie gern geht, wie lange man dort bleibt (Sekunden) und ob man mit vollem Korb heimgeht */
const ZIEL = { market: [4, 9, 1], tavern: [2, 0, 0], chapel: [1.6, 0, 0], cathedral: [2, 0, 0], well: [2.2, 5, 1], burgbrunnen: [2, 5, 1], school: [1, 0, 0], university: [1, 0, 0], theatre: [1.4, 0, 0], badehaus: [1.2, 0, 0], pharmacy: [0.8, 0, 1], hospital: [0.7, 0, 0], towncenter: [1.4, 8, 0], park: [2, 10, 0], bakery: [1.6, 4, 1], dairy: [0.8, 3, 1], metzgerei: [1, 3, 1] };
const M = new THREE.Matrix4(), W = (n) => Math.random() * n;

export class Passanten {
  constructor(view) { this.v = view; this.L = []; this.nr = 0; this.takt = 0; this.stadt = new Map(); this.rand = new Map(); this.offen = 0; }
  wunschzahl(s) {
    const w = this.v.fein?.leute, k = w == null || w === 'auto' ? 1 : WAHL[w] ?? 1; return Math.round(HOECHSTENS[this.v.q] * k);
  }
  /** Geglätteter Weg zwischen zwei Gebäuden; einer der beiden Punkte darf auch am Kartenrand liegen */
  weg(a, b) {
    const s = this.v.sim, dreh = !(b.kind === 'building'), F = dreh ? route(s, b, a) : route(s, a, b); if (!F) return null; let P = F.map((c) => [(c % N) + 0.5, ((c / N) | 0) + 0.5]); if (dreh) P.reverse(); if (P.length < 3) return null;
    // die Felder unter den beiden Gebäuden gehören nicht zum Weg
    const in_ = (q, e) => e.kind === 'building' && Math.max(Math.abs(q[0] - e.x), Math.abs(q[1] - e.z)) < e.size / 2; while (P.length > 3 && in_(P[1], a)) P.shift(); while (P.length > 3 && in_(P[P.length - 2], b)) P.pop();
    for (let k = 0; k < 3; k++) P = P.map((p, i) => (i && i < P.length - 1 ? [(P[i - 1][0] + p[0] * 2 + P[i + 1][0]) / 4, (P[i - 1][1] + p[1] * 2 + P[i + 1][1]) / 4] : p)); const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, S, l: S[S.length - 1] };
  }
  /** Punkt, an dem Fremde ankommen: der eigene Hafen oder das nächste begehbare Feld am Kartenrand */
  tor(p) {
    const s = this.v.sim, h = s.buildings.find((b) => b.owner === p.id && b.done && b.def.hafen); if (h && Math.random() < 0.5) return h; const t = this.rand.get(p.id); if (t && s.tick - t.t < 6000) return t.o;
    const c = s.buildings.find((b) => b.owner === p.id && b.type === 'towncenter' && b.done); let o = null, bd = 1e9; if (c) for (let i = 4; i < N - 4; i += 3) for (const [x, z] of [[i, 3], [i, N - 4], [3, i], [N - 4, i]]) { const d = Math.hypot(x - c.x, z - c.z), j = z * N + x; if (d < bd && !s.map.terrain[j] && !s.occ[j] && s.h(x + 0.5, z + 0.5) > 0.2 && !s.getrennt(c.x, c.z, x + 0.5, z + 0.5)) { bd = d; o = { x: x + 0.5, z: z + 0.5, size: 1, id: -1 - p.id }; } }
    this.rand.set(p.id, { t: s.tick, o }); return o;
  }
  neu(p, h, a, b, o = {}) { const w = this.weg(a, b); if (!w) return null; const r = { id: ++this.nr, p: p.id, h: h.id, rang: rang(h), seed: W(999), a, b, w, u: 0, rast: 0, spur: WERT.spur * (0.6 + W(0.8)), v: WERT.tempo * (0.88 + W(0.24)), ...o }; this.L.push(r); return r; }
  /** Lohnendes Ziel für die Bewohner eines Hauses: was sie über die Straßen erreicht, sonst ein Nachbar */
  ziel(p, h, B) {
    let s = 0, z = null; for (const b of B) { const Z = ZIEL[b.type]; if (!Z || b === h || b.brand) continue; const d = Math.hypot(b.x - h.x, b.z - h.z); if (d > 46 || (DIENST[b.type] && b.netz && !b.netz.some((q) => q[0] === h.id))) continue; const g = Z[0] / (1 + d * 0.05); s += g; if (Math.random() * s < g) z = b; }
    const H = B.filter((b) => b !== h && wohnraum(b) && Math.hypot(b.x - h.x, b.z - h.z) < 26); if (H.length && (!z || Math.random() < 0.18)) z = H[Math.floor(W(H.length))]; return z;
  }
  /** Einmal je Sekunde: leere Plätze auf den Straßen füllen, Zu- und Abwanderung zeigen */
  plane() {
    const s = this.v.sim, max = this.wunschzahl(s), wetter = (s.sb || s.natur)?.weather, uhr = (s.sb || s.natur)?.hour ?? 12, nacht = uhr < 5.5 || uhr > 20; if (!max) { this.L.length = 0; return; }
    const V = s.players.filter((p) => !p.out && p.w?.stadt?.n > 0); if (!V.length) return; let neu = 0;
    for (const p of V) {
      const B = s.buildings.filter((b) => b.owner === p.id && b.done), H = B.filter((b) => wohnraum(b) && !b.brand), v = p.w.stadt; if (!H.length) continue; const nah = p.id === s.me || s.friend(s.me, p.id);
      let q = this.stadt.get(p.id); if (!q) this.stadt.set(p.id, (q = { n: v.n, zu: 0 })); q.zu += v.n - q.n; q.n = v.n; if (Math.abs(q.zu) > 12) q.zu = 12 * Math.sign(q.zu); // große Sprünge kommen aus Spielständen und dem Sandkasten
      if (nah && Math.abs(q.zu) >= 1 && neu < 1 && this.L.length < max * 1.25) { const o = this.tor(p), h = H[Math.floor(W(H.length))], ein = q.zu > 0; if (o && o !== h) { const n = Math.min(3, Math.floor(Math.abs(q.zu))); q.zu -= Math.sign(q.zu) * n; neu++; let w = null; for (let i = 0; i < n; i++) { const r = w ? { ...w, id: ++this.nr, seed: W(999), u: -i * 0.75, spur: w.spur - (i % 2) * 0.42 } : this.neu(p, h, ein ? o : h, ein ? h : o, { korb: true, wander: 1 }); if (!r) break; if (w) this.L.push(r); w ||= r; } } }
      const soll = Math.min(Math.round((max * v.n) / V.reduce((k, z) => k + z.w.stadt.n, 0)), Math.ceil(v.n * WERT.anteil * (nacht ? WERT.nacht : 1) * (['regen', 'gewitter', 'schnee'].includes(wetter) ? WERT.regen : 1))), da = this.L.filter((r) => r.p === p.id).length;
      for (let i = da; i < soll && neu < 3; i++) { neu++; const h = this.haus(p, H), z = h && this.ziel(p, h, B); if (!z) break; this.neu(p, h, h, z); }
    }
  }
  /** Volle Häuser schicken mehr Leute auf die Straße; der Rang bestimmt, wie viele dort überhaupt wohnen */
  haus(p, H) { const v = p.w.stadt; let s = 0, z = null; for (const h of H) { const t = rang(h), g = v.raeume?.[t] > 0 ? (wohnraum(h) * v.leute[t]) / v.raeume[t] : 0; s += g; if (Math.random() * s < g) z = h; } return z; }
  bedroht(s, r, x, z) { for (const u of s.units) if (!u.def.tags.includes('civil') && !u.fern && Math.abs(u.x - x) < WERT.gefahr && Math.abs(u.z - z) < WERT.gefahr && s.hostile(r.p, u.owner)) return true; return false; }

  update(alpha, R) {
    const v = this.v, s = v.sim, T = (s.tick + alpha) / 20; let dt = T - (this.T ?? T); this.T = T; if (dt < 0 || dt > 2) dt = 0; if (T - this.takt > WERT.suche || T < this.takt) { this.takt = T; this.plane(); }
    for (let i = this.L.length; i--;) {
      const r = this.L[i], b = r.b.kind === 'building' ? s.ents.get(r.b.id) : r.b, W0 = r.w; if (!b || !s.players[r.p] || s.players[r.p].out) { this.L.splice(i, 1); continue; }
      if (r.rast > 0) { r.rast -= dt; if (r.angst) r.rast = 0; if (r.rast <= 0) this.heim(r); }
      else r.u += dt * (r.angst ? WERT.lauf : r.v);
      if (r.u >= W0.l && !(r.rast > 0)) { // angekommen
        const Z = ZIEL[r.b.type]; if (r.wander || r.zurueck || !Z || r.b.id === r.h) { this.L.splice(i, 1); continue; } if (!r.da) { r.da = 1; r.u = W0.l; if (Z[1]) r.rast = Z[1] * (0.6 + Math.random() * 0.8); else { this.L.splice(i, 1); continue; } }
      }
      if (r.u < 0) continue; const u = Math.min(W0.l - 0.001, r.u); let k = r.k || 0; if (W0.S[k] > u) k = 0; while (k < W0.S.length - 2 && W0.S[k + 1] <= u) k++; r.k = k;
      const t = (u - W0.S[k]) / Math.max(1e-4, W0.S[k + 1] - W0.S[k]), A = W0.P[k], B = W0.P[k + 1], C = W0.P[Math.min(W0.P.length - 1, k + 2)], d = Math.atan2(C[0] - A[0], C[1] - A[1]); r.d ??= d; r.d += Math.atan2(Math.sin(d - r.d), Math.cos(d - r.d)) * Math.min(1, dt * 6); const sp = r.spur * Math.min(1, u * 2, (W0.l - u) * 2 + (r.rast > 0 ? 1 : 0)), x = A[0] + (B[0] - A[0]) * t - Math.cos(r.d) * sp, z = A[1] + (B[1] - A[1]) * t + Math.sin(r.d) * sp;
      if (!s.friend(s.me, r.p) && !s.visible(x, z)) continue; if (!r.angst && !r.wander && (s.tick + r.id * 7) % 10 === 0 && r.gt !== s.tick) { r.gt = s.tick; if (this.bedroht(s, r, x, z)) { r.angst = 1; if (r.u < W0.l * 0.5 && !r.zurueck) this.um(r); } }
      M.makeRotationY(r.d).setPosition(x, s.h(x, z), z); R.einwohner(`p${r.id}`, r.rang, r.seed, M, r.p, r.rast > 0 ? 'idle' : 'walk', r.korb && !r.angst);
    }
  }
  /** Nach dem Besuch denselben Weg zurück, vom Markt mit vollem Korb */
  heim(r) { this.um(r); r.korb = !!ZIEL[r.b.type]?.[2]; r.rast = 0; r.zurueck = 1; const b = r.a; r.a = r.b; r.b = b; }
  um(r) { const P = [...r.w.P].reverse(), S = r.w.S.map((q) => r.w.l - q).reverse(); r.u = Math.max(0, r.w.l - r.u); r.w = { P, S, l: r.w.l }; r.k = 0; r.zurueck = 1; }
}
