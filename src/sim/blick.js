// Was ein Computergegner weiß: nur, was seine Leute, Gebäude und Verbündeten sehen oder schon gesehen haben. Für ihn gilt derselbe Nebel wie für den Menschen.
// Kennt er noch keinen Feind, sucht er an den möglichen Startplätzen der Karte und danach auf unerkundetem Land.
import * as Mh from './mathe.js';
import { N, NEUTRAL } from './data.js';
import { land, getrennt } from './landung.js';

const F = N / 2;
/** merkt: Takte, die er sich gesehene Truppen merkt · raster: Abstand der Suchpunkte · kueste: ab dieser Entfernung zum Strand meldet die Küstenwache ein Schiff · schiff, strand: Umkreis, den sie dann zeigt */
export const SICHT = { merkt: 3600, raster: 16, kueste: 60, schiff: 7, strand: 10 };

/** Trägt in v (jetzt) und e (jemals) ein, was Spieler pid sieht */
export function sicht(s, pid, v, e) {
  const mark = (x, z, r) => {
    const cx = x / 2, cz = z / 2, q = r / 2, z0 = Math.max(0, (cz - q) | 0), z1 = Math.min(F - 1, Math.ceil(cz + q));
    for (let b = z0; b <= z1; b++) {
      const w = q * q - (b + 0.5 - cz) * (b + 0.5 - cz); if (w <= 0) continue;
      const t = Math.sqrt(w), x0 = Math.max(0, Math.round(cx - t)), x1 = Math.min(F - 1, Math.round(cx + t) - 1);
      for (let a = x0; a <= x1; a++) { v[b * F + a] = 1; e[b * F + a] = 1; }
    }
  };
  for (const u of s.units) {
    if (u.fern) continue; if (s.friend(pid, u.owner)) mark(u.x, u.z, u.def.los);
    else if (u.order?.wache?.includes(pid)) { mark(u.x, u.z, SICHT.schiff); mark(u.order.lx, u.order.lz, SICHT.strand); } // gemeldete Landung
  }
  for (const b of s.buildings) if (s.friend(pid, b.owner)) mark(b.x, b.z, b.done ? b.def.los + b.size / 2 : 5);
}

/** Küstenwache: Nähert sich ein Schiff mit Soldaten einer bewohnten Küste, erfahren es deren Bewohner. Einmal je Landung. */
export function kuestenwache(s, u, o) {
  if (o.t !== 'landen' || o.wache || Mh.hypot(u.x - o.lx, u.z - o.lz) > SICHT.kueste || !u.inside?.some((q) => !q.def.tags.includes('civil'))) return;
  const l = land(s, o.lx, o.lz); o.wache = l ? s.players.filter((p) => !p.out && s.foe(u.owner, p.id) && s.buildings.some((b) => b.owner === p.id && !b.cells && land(s, b.x, b.z) === l)).map((p) => p.id) : [];
  for (const p of o.wache) s.emit('kueste', { p, id: u.id, x: o.lx, z: o.lz });
}

const i2 = (x, z) => ((z / 2) | 0) * F + ((x / 2) | 0);
export class Blick {
  constructor(s, id) { this.s = s; this.id = id; this.jetzt = new Uint8Array(F * F); this.karte = new Uint8Array(F * F); this.bekannt = new Set(); this.heer = new Map(); this.fort = new Set(); this.sucht = null; }
  /** Sieht er den Punkt gerade? */
  sieht(x, z) { return !!this.jetzt[i2(x, z)]; }
  /** Hat er den Punkt schon einmal gesehen? */
  war(x, z) { return !!this.karte[i2(x, z)]; }
  /** Einmal je Überlegung: Sicht erneuern, neue Gebäude und Truppen merken */
  schau() {
    const s = this.s; this.jetzt.fill(0); sicht(s, this.id, this.jetzt, this.karte);
    for (const id of this.bekannt) if (!s.ents.has(id)) this.bekannt.delete(id);
    for (const b of s.buildings) if (!this.bekannt.has(b.id) && s.foe(this.id, b.owner)) { const r = b.size / 2; if ([[0, 0], [r, r], [-r, r], [r, -r], [-r, -r]].some(([a, c]) => this.sieht(b.x + a, b.z + c))) this.bekannt.add(b.id); }
    for (const [id, t] of this.heer) if (!s.ents.has(id) || s.tick - t > SICHT.merkt) this.heer.delete(id);
    for (const u of s.units) if (!u.def.see && s.foe(this.id, u.owner) && !u.def.tags.includes('civil') && this.sieht(u.x, u.z)) this.heer.set(u.id, s.tick);
  }
  /** Feindliche Truppen, die er sieht oder vor Kurzem gesehen hat */
  truppen() { return this.s.units.filter((u) => this.heer.has(u.id) && this.s.foe(this.id, u.owner)); }
  /** Feindliche Gebäude, die er kennt */
  bauten() { return this.s.buildings.filter((b) => this.bekannt.has(b.id) && this.s.foe(this.id, b.owner)); }
  /** Wohin ein Angriff führt: bekannte Gebäude, sonst der nächste Ort, an dem ein Feind sein könnte */
  ziele() {
    const s = this.s, B = this.bauten().filter((b) => !b.cells); if (B.length) return B; if (!s.players.some((q) => !q.out && s.foe(this.id, q.id))) return [];
    const h = s.buildings.find((b) => b.owner === this.id && b.type === 'towncenter') || s.units.find((u) => u.owner === this.id); if (!h) return [];
    const orte = (L) => L.filter((o) => !this.war(o.x, o.z)).map((o) => ({ x: o.x, z: o.z, type: 'ort', def: {}, owner: -1, id: -1 }));
    const S = orte(s.map.bases || []); if (S.length) return S;
    const P = this.punkte(), U = orte(P).sort((a, b) => Mh.hypot(a.x - h.x, a.z - h.z) - Mh.hypot(b.x - h.x, b.z - h.z)); if (U.length) return U.slice(0, 1);
    return P.length ? [{ ...P[Math.floor(s.tick / 1200) % P.length], type: 'ort', def: {}, owner: -1, id: -1 }] : []; // alles gesehen: der Reihe nach noch einmal
  }
  /** Begehbare Suchpunkte über die ganze Karte */
  punkte() { const s = this.s, L = [], R = SICHT.raster; for (let z = R / 2; z < N; z += R) for (let x = R / 2; x < N; x += R) if (land(s, x, z)) L.push({ x: x + 0.5, z: z + 0.5 }); return L; }
  /** Nächstes Ziel des Kundschafters auf seinem Land; Punkte, die er nicht erreicht hat, lässt er aus */
  kundschaft(e, tc) {
    const s = this.s, k = (o) => (o.z | 0) * N + (o.x | 0); if (this.sucht != null) { this.fort.add(this.sucht); this.sucht = null; }
    const L = [...(s.map.bases || []), ...s.sites, ...this.punkte()].filter((o) => !this.war(o.x, o.z) && !this.fort.has(k(o)) && !getrennt(s, e.x, e.z, o.x, o.z) && !s.closed(this.id, o.x, o.z)), w = (o) => Mh.hypot(o.x - e.x, o.z - e.z) + Mh.hypot(o.x - tc.x, o.z - tc.z) * 0.6;
    let best = null, bw = 1e9; for (const o of L) { const v = w(o); if (v < bw) { bw = v; best = o; } } if (best) this.sucht = k(best); return best;
  }
  save() { return { karte: Array.from(this.karte, (x) => (x ? 1 : 0)).join('').replace(/0+|1+/g, (r) => (r[0] === '1' ? 'x' : 'o') + r.length), bekannt: [...this.bekannt], heer: [...this.heer], fort: [...this.fort], sucht: this.sucht }; }
  load(d) { if (!d) return; let i = 0; for (const m of d.karte.matchAll(/([xo])(\d+)/g)) { const n = +m[2]; this.karte.fill(m[1] === 'x' ? 1 : 0, i, i + n); i += n; } this.bekannt = new Set(d.bekannt); this.heer = new Map(d.heer); this.fort = new Set(d.fort); this.sucht = d.sucht ?? null; }
}
/** Wie viele fremde Soldaten hat der Mensch gerade nahe seiner Siedlung im Blick? Für die Warnung in der Anzeige. */
export function anrueckende(s, pid, weit = 46) {
  const B = s.buildings.filter((b) => b.owner === pid && !b.cells); return s.units.filter((u) => !u.def.see && u.owner < NEUTRAL && s.hostile(pid, u.owner) && !u.def.tags.includes('civil') && u.type !== 'explorer' && s.visible(u.x, u.z) && B.some((b) => Mh.hypot(b.x - u.x, b.z - u.z) < weit));
}
