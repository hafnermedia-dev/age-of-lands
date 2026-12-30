// Straßen: dünne, begehbare Schicht über dem Boden. Auf ihnen laufen Leute und Karren schneller, und öffentliche Gebäude reichen weiter.
// Dazu die Wegesuche mit ganzen Zahlen, auf der Reichweite (dienst.js), Fuhren und Linienführung beruhen. Kein Zufall, nur mathe.js.
import * as Mh from './mathe.js';
import { N, RES } from './data.js';

/** Startwerte je Feld. tempo: Geschwindigkeit der Einheiten; kosten: Wegkosten gerade und schräg (Wiese 20 und 28) */
export const STRASSE = [
  { name: 'Straße entfernen', tempo: 1, kosten: [20, 28] },
  { name: 'Feldweg', age: 0, cost: { wood: 1 }, tempo: 1.15, kosten: [13, 18] },
  { name: 'Pflasterstraße', age: 1, cost: { coin: 1 }, waren: { stone: 1 }, tempo: 1.3, kosten: [9, 13] },
];
export const FELD = 20, MAX_LAENGE = 60;
/** Art der Straße auf einem Feld; die gemalte Straße der Sandbox zählt als Pflaster */
export const wegArt = (s, i) => s.weg[i] || (s.map.ground?.[i] === 3 ? 2 : 0);
/** Ändert sich etwas an Bauten oder Straßen, rechnen alle Reichweiten neu */
export const neuesNetz = (s) => { s.netzV = (s.netzV || 0) + 1; };

const M = N * N, D = new Int32Array(M), VON = new Int32Array(M), S = new Uint32Array(M), FERTIG = new Uint32Array(M), E = Array.from({ length: 32 }, () => []); let lauf = 0;
const KREUZ = [1, -1, N, -N], ECKE = [[1, N], [1, -N], [-1, N], [-1, -N]];
/** Breitet sich vom Grundriss aus über freie Felder aus, bis zu den Kosten max. treffer(gebäude, kosten, feld) meldet jedes angrenzende Gebäude einmal, nach Entfernung geordnet; true bricht ab. */
export function welle(s, x, z, size, max, treffer) {
  lauf++; for (const q of E) q.length = 0; const x0 = Math.round(x - size / 2), z0 = Math.round(z - size / 2), occ = s.occ, T = s.map.terrain, tor = s.path.gate, hin = new Set();
  for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) { const i = (z0 + b) * N + x0 + a; if (!(i >= 0 && i < M)) continue; S[i] = lauf; D[i] = 0; VON[i] = -1; E[0].push(i); }
  const offen = (j) => !T[j] && (!occ[j] || tor[j] > 0);
  for (let d = 0, leer = 0; d <= max && leer < 32; d++) {
    const Q = E[d & 31]; if (!Q.length) { leer++; continue; } leer = 0;
    for (let q = 0; q < Q.length; q++) {
      const i = Q[q]; if (FERTIG[i] === lauf || D[i] !== d) continue; FERTIG[i] = lauf; const cx = i % N; if (cx < 1 || cx > N - 2 || i < N || i >= M - N) continue;
      for (const o of KREUZ) {
        const j = i + o; if (FERTIG[j] === lauf) continue;
        if (!offen(j)) { const id = occ[j]; if (id > 0 && !T[j] && !hin.has(id)) { hin.add(id); const e = s.ents.get(id); if (e?.kind === 'building' && treffer(e, d, i)) return; } continue; }
        const n = d + STRASSE[wegArt(s, j)].kosten[0]; if (S[j] !== lauf || n < D[j]) { S[j] = lauf; D[j] = n; VON[j] = i; E[n & 31].push(j); }
      }
      for (const [o, p] of ECKE) {
        const j = i + o + p; if (FERTIG[j] === lauf || !offen(j) || !offen(i + o) || !offen(i + p)) continue;
        const n = d + STRASSE[wegArt(s, j)].kosten[1]; if (S[j] !== lauf || n < D[j]) { S[j] = lauf; D[j] = n; VON[j] = i; E[n & 31].push(j); }
      }
    }
    Q.length = 0;
  }
}
/** Alle Felder, die ein Gebäude erreicht, mit ihren Kosten; nur für die Anzeige */
export function erreichteFelder(x, z, size, s, max, setze) { welle(s, x, z, size, max, () => false); for (let i = 0; i < M; i++) if (FERTIG[i] === lauf && D[i] <= max) setze(i, D[i]); }
/** Felder von Gebäude a bis b auf dem schnellsten Weg oder null */
export function route(s, a, b, max = 4000) {
  let P = null; welle(s, a.x, a.z, a.size, max, (e, d, i) => { if (e !== b) return false; P = [i]; for (let c = VON[i]; c >= 0; c = VON[c]) P.push(c); P.reverse(); return true; }); return P;
}

/** Darf hier eine Straße liegen? */
export const strasseFrei = (s, i) => { const x = i % N, z = (i / N) | 0; return x > 1 && z > 1 && x < N - 2 && z < N - 2 && !s.map.terrain[i] && !s.occ[i] && !s.acker[i] && !s.siteCell[i] && (s.h(x + 0.5, z + 0.5) > 0.1 || !!s.map.deck?.[i]); };
const nahesFeld = (s, x, z) => { let best = -1, bd = 1e9; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const cx = (x | 0) + a, cz = (z | 0) + b, i = cz * N + cx; if (cx < 2 || cz < 2 || cx > N - 3 || cz > N - 3 || !strasseFrei(s, i)) continue; const d = Mh.hypot(cx + 0.5 - x, cz + 0.5 - z); if (d < bd) { bd = d; best = i; } } return best; };
/** Verlauf einer Straße: möglichst gerade, um Hindernisse herum, vorhandene Straßen werden mitbenutzt. art 0 entfernt. */
export function strassenPlan(s, p, art, x0, z0, x1, z1) {
  const A = STRASSE[art], leer = { cells: [], n: 0, kosten: {} }, los = nahesFeld(s, x0, z0), ziel = nahesFeld(s, x1, z1); if (!A || los < 0 || ziel < 0) return leer;
  const ax = los % N, az = (los / N) | 0, bx = ziel % N, bz = (ziel / N) | 0, L = Mh.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L, lx = Math.min(ax, bx) - 12, hx = Math.max(ax, bx) + 12, lz = Math.min(az, bz) - 12, hz = Math.max(az, bz) + 12;
  if (L > MAX_LAENGE) return { ...leer, weit: true };
  lauf++; for (const q of E) q.length = 0; S[los] = lauf; D[los] = 0; VON[los] = -1; E[0].push(los); const tor = s.path.gate; let gefunden = los === ziel;
  for (let d = 0, still = 0; !gefunden && still < 32 && d < 4000; d++) {
    const Q = E[d & 31]; if (!Q.length) { still++; continue; } still = 0;
    for (let q = 0; q < Q.length; q++) {
      const i = Q[q]; if (FERTIG[i] === lauf || D[i] !== d) continue; FERTIG[i] = lauf; if (i === ziel) { gefunden = true; break; }
      for (const o of KREUZ) { const j = i + o, x = j % N, z = (j / N) | 0; if (FERTIG[j] === lauf || x < lx || x > hx || z < lz || z > hz || !(strasseFrei(s, j) || tor[j])) continue; const n = d + (s.weg[j] ? 6 : 10) + Math.min(12, Math.round(Math.abs((x - ax) * uz - (z - az) * ux) * 3)); if (S[j] !== lauf || n < D[j]) { S[j] = lauf; D[j] = n; VON[j] = i; E[n & 31].push(j); } }
    }
    Q.length = 0;
  }
  if (!gefunden) return leer; const P = []; for (let c = ziel; c >= 0; c = VON[c]) P.push(c); P.reverse();
  const frei = s.gratis(p), K = { ...A.cost, ...s.waren(A.waren) }, hab = (g) => (RES.includes(g) ? p[g] : p.w.lager[g] || 0); let geld = frei || !art ? M : Math.min(...Object.keys(K).map((g) => Math.floor(hab(g) / K[g]))), n = 0;
  const cells = P.map((i) => { const neu = !tor[i] && (art ? s.weg[i] < art : s.weg[i] > 0), ok = neu && geld > 0; if (ok) { geld--; n++; } return { i, x: (i % N) + 0.5, z: ((i / N) | 0) + 0.5, neu, ok }; });
  return { cells, n, kosten: art && !frei ? Object.fromEntries(Object.entries(K).map(([g, k]) => [g, k * n])) : {} };
}
/** Legt oder entfernt die geplanten Felder und bezahlt sie */
export function strasseBauen(s, p, c) {
  const art = c.art | 0, A = STRASSE[art]; if (!A || (art && !s.aged(p, A.age)) || ![c.x, c.z, c.x1, c.z1].every(Number.isFinite)) return false;
  if (s.closed(p.id, c.x, c.z) || s.closed(p.id, c.x1, c.z1)) return s.deny(p.id, 'Während des Waffenstillstands ist fremdes Gebiet gesperrt.');
  const plan = strassenPlan(s, p, art, c.x, c.z, c.x1, c.z1); if (!plan.n) return false;
  for (const g in plan.kosten) if (RES.includes(g)) p[g] -= plan.kosten[g]; else p.w.lager[g] -= plan.kosten[g];
  let sx = 0, sz = 0; for (const q of plan.cells) if (q.ok) { s.weg[q.i] = art; sx += q.x; sz += q.z; } neuesNetz(s); s.emit('weg', { x: sx / plan.n, z: sz / plan.n, n: plan.n }); return plan.n;
}
/** Ein Gebäude steht auf der Straße: das Pflaster darunter verschwindet */
export function unterbau(s, x, z, size) { const x0 = Math.round(x - size / 2), z0 = Math.round(z - size / 2); let n = 0; for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) { const i = (z0 + b) * N + x0 + a; if (s.weg[i]) { s.weg[i] = 0; n++; } } if (n) s.emit('weg', {}); }
