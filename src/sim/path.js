// A*-Wegfindung auf dem Feldraster mit Glättung der Wegpunkte.
import * as Mh from './mathe.js';
import { N } from './data.js';

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1]; // die ersten vier gerade, dann die Schrägen

export class PathFinder {
  constructor(terrain, occ) {
    this.terrain = terrain; this.occ = occ;
    this.gate = new Uint8Array(N * N); // Torfelder: Besitzer + 1
    this.masks = []; // je Spieler: Bitmaske der Besitzer, deren Tore sich öffnen
    this.who = -1; // für wen gerade gesucht wird
    // Obere Ebene (burg.js): gang 1 = Wehrgang, 2 = Treppe; auf = Versatz treppauf; fuss = unterstes Treppenfeld. Ihre Knoten liegen hinter denen am Boden.
    this.gang = new Uint8Array(N * N); this.auf = new Int16Array(N * N); this.fuss = new Uint8Array(N * N);
    this.g = new Float32Array(2 * N * N); this.f = new Float32Array(2 * N * N);
    this.from = new Int32Array(2 * N * N); this.seen = new Uint32Array(2 * N * N); this.done = new Uint32Array(2 * N * N);
    this.run = 0; this.heap = []; this.weg = null; // Straßen (strasse.js): Wege führen lieber über sie
  }
  opens(i) { return this.gate[i] && (this.masks[this.who] >> this.gate[i]) & 1; }
  free(i) { return !this.terrain[i] && (!this.occ[i] || !!this.opens(i)); }
  /** Ebene nach einem Schritt von Feld i nach j, -1 = geht nicht. Hinauf und hinunter nur über den Fuß einer Treppe und nur in ihrer Richtung. */
  wechsel(i, j, eb) {
    const G = this.gang; if (!eb) return this.free(j) ? 0 : this.fuss[j] && this.auf[j] === j - i ? 1 : -1;
    if (G[j]) return (G[i] !== 2 || Math.abs(j - i) === Math.abs(this.auf[i])) && (G[j] !== 2 || Math.abs(j - i) === Math.abs(this.auf[j])) ? 1 : -1;
    return this.fuss[i] && i - j === this.auf[i] && this.free(j) ? 0 : -1;
  }
  freeAt(x, z) { return x >= 0 && z >= 0 && x < N && z < N && this.free((z | 0) * N + (x | 0)); }
  push(i) {
    const h = this.heap, f = this.f; let c = h.length; h.push(i);
    while (c) { const p = (c - 1) >> 1; if (f[h[p]] <= f[i]) break; h[c] = h[p]; c = p; }
    h[c] = i;
  }
  pop() {
    const h = this.heap, f = this.f, top = h[0], last = h.pop();
    if (h.length) {
      let p = 0;
      for (;;) {
        let c = p * 2 + 1; if (c >= h.length) break;
        if (c + 1 < h.length && f[h[c + 1]] < f[h[c]]) c++;
        if (f[h[c]] >= f[last]) break;
        h[p] = h[c]; p = c;
      }
      h[p] = last;
    }
    return top;
  }
  /** Alle Felder, die who von einem Punkt aus erreicht */
  flood(x, z) {
    const seen = new Uint8Array(N * N), p = this.nearestFree(x, z); if (!p) return seen;
    const st = [(p[1] | 0) * N + (p[0] | 0)]; seen[st[0]] = 1;
    while (st.length) { const i = st.pop(); for (const o of [1, -1, N, -N]) if (!seen[i + o] && this.free(i + o)) { seen[i + o] = 1; st.push(i + o); } }
    return seen;
  }
  /** Merkt sich die Felder rund um einen Standort; danach beantwortet erreicht(), ob ein Punkt von dort zugänglich ist */
  umkreis(x, z) { const p = this.nearestFree(x, z); this.ma ||= new Uint32Array(N * N); this.mb ||= new Uint32Array(N * N); this.da = p ? this.insel((p[1] | 0) * N + (p[0] | 0), this.ma, null) : 1; }
  erreicht(x, z) { const i = (z | 0) * N + (x | 0); if (!this.freeAt(x, z)) return false; if (this.ma[i] === this.la) return true; return this.da !== 1 && this.insel(i, this.mb, this.ma) !== 1; }
  /** Breitensuche bis 400 Felder: 1 = abgeschlossene Insel, 2 = offenes Land, 3 = trifft auf die Marken in ziel */
  insel(i, mark, ziel) {
    const run = (this.lauf = (this.lauf || 0) + 1), q = [i]; if (!ziel) this.la = run; mark[i] = run;
    for (let k = 0; k < q.length; k++) { if (q.length > 400) return 2; for (const o of [1, -1, N, -N]) { const j = q[k] + o; if (mark[j] === run || !this.free(j)) continue; if (ziel && ziel[j] === this.la) return 3; mark[j] = run; q.push(j); } }
    return 1;
  }
  nearestFree(x, z, max = 12) {
    if (this.freeAt(x, z)) return [x, z];
    const cx = x | 0, cz = z | 0;
    for (let r = 1; r <= max; r++) {
      let best = null, bd = 1e9;
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (!this.freeAt(cx + dx, cz + dz)) continue;
        const d = Mh.hypot(cx + dx + 0.5 - x, cz + dz + 0.5 - z);
        if (d < bd) { bd = d; best = [cx + dx + 0.5, cz + dz + 0.5]; }
      }
      if (best) return best;
    }
    return null;
  }
  clear(ax, az, bx, bz) {
    const d = Mh.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3);
    if (!n) return true;
    const px = (-(bz - az) / d) * 0.28, pz = ((bx - ax) / d) * 0.28;
    for (let i = 1; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      if (!this.freeAt(x + px, z + pz) || !this.freeAt(x - px, z - pz)) return false;
    }
    return true;
  }
  /** Führt eine Abkürzung von der Straße herunter? Zwischen Straßenfeldern wird nur begradigt, was auf der Straße bleibt. */
  bleibt(ax, az, P, k, j) {
    const W = this.weg, i = (x, z) => (z | 0) * N + (x | 0); let da = 0; for (let m = k; m <= j; m++) if (W[i(P[m][0], P[m][1])]) da++; if (!da) return true; if (da < j - k + 1) return false;
    const d = Mh.hypot(P[j][0] - ax, P[j][1] - az), n = Math.ceil(d * 2); for (let m = 1; m < n; m++) if (!W[i(ax + ((P[j][0] - ax) * m) / n, az + ((P[j][1] - az) * m) / n)]) return false; return true;
  }
  nahWeg(x, z) { for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (this.weg[((z | 0) + b) * N + (x | 0) + a]) return true; return false; }
  /** Weg zu einem Punkt oder, mit goalId, an den Rand des Objekts. von/nach: Ebene am Anfang und am Ziel (1 = Wehrgang). Wegpunkte oben tragen als dritten Wert 1. */
  find(sx, sz, tx, tz, goalId = 0, von = 0, nach = 0) {
    this.cost = 0; const NN = N * N; if (nach && this.gang[(tz | 0) * N + (tx | 0)] !== 1) nach = 0; if (von && !this.gang[(sz | 0) * N + (sx | 0)]) von = 0;
    if (!goalId && !nach) {
      const p = this.nearestFree(tx, tz);
      if (!p) return null;
      [tx, tz] = p;
      if (!von && this.clear(sx, sz, tx, tz) && !(this.weg && Mh.hypot(tx - sx, tz - sz) > 12 && this.nahWeg(sx, sz) && this.nahWeg(tx, tz))) return [[tx, tz]];
    }
    const { g, f, from, seen, done, occ, terrain, weg, gate, fuss } = this, tore = this.masks[this.who];
    const run = ++this.run, start = (sz | 0) * N + (sx | 0) + (von ? NN : 0), gx = tx | 0, gz = tz | 0, goal = gz * N + gx + (nach ? NN : 0);
    const H = (i) => { if (i >= NN) i -= NN; const dx = Math.abs((i % N) - gx), dz = Math.abs(((i / N) | 0) - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    this.heap.length = 0;
    g[start] = 0; f[start] = H(start); from[start] = -1; seen[start] = run; this.push(start);
    let best = start, bh = H(start), end = -1, n = 0;
    while (this.heap.length && n++ < 14000) {
      const i = this.pop();
      if (done[i] === run) continue;
      done[i] = run;
      if (i === goal || (goalId && i < NN && occ[i] === goalId)) { end = i; break; }
      const h = H(i);
      if (h < bh && (i < NN || nach || von)) { bh = h; best = i; }
      const eb = i >= NN ? 1 : 0, k0 = eb ? i - NN : i, x = k0 % N, z = (k0 / N) | 0;
      for (let r = 0; r < 8; r++) {
        const dx = DX[r], dz = DZ[r], c = r < 4 ? 1 : 1.414;
        const nx = x + dx, nz = z + dz;
        if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue;
        let j = nz * N + nx; const rauf = !eb && fuss[j] && this.auf[j] === j - k0;
        if (eb || rauf) { const e = this.wechsel(k0, j, eb); if (e < 0 || (dx && dz && !e)) continue; if (e) j += NN; if (done[j] === run) continue; }
        else if (done[j] === run || terrain[j] || (occ[j] && occ[j] !== goalId && !(gate[j] && (tore >> gate[j]) & 1))) continue;
        if (!eb && r > 3) { const a = z * N + nx, b = nz * N + x; if (terrain[a] || terrain[b] || (occ[a] && !(gate[a] && (tore >> gate[a]) & 1)) || (occ[b] && !(gate[b] && (tore >> gate[b]) & 1))) continue; }
        const ng = g[i] + (weg && !eb && weg[j] ? c * (weg[j] > 1 ? 0.65 : 0.8) : c);
        if (seen[j] === run && ng >= g[j]) continue;
        seen[j] = run; g[j] = ng; f[j] = ng + H(j) * 1.001; from[j] = i; this.push(j);
      }
    }
    this.cost = n; const reached = end >= 0;
    let i = reached ? end : best;
    const pts = [];
    while (i >= 0 && i !== start) {
      const e = i >= NN, k = e ? i - NN : i; if (e) pts.push([(k % N) + 0.5, ((k / N) | 0) + 0.5, 1]); else if (!(goalId && occ[i] === goalId)) pts.push([(i % N) + 0.5, ((i / N) | 0) + 0.5]);
      i = from[i];
    }
    pts.reverse();
    if (reached && !goalId && pts.length) pts[pts.length - 1] = nach ? [tx, tz, 1] : [tx, tz];
    const out = []; let ax = sx, az = sz, vor = von;
    for (let k = 0; k < pts.length;) {
      if (pts[k][2] || vor) { vor = pts[k][2] || 0; out.push(pts[k]); [ax, az] = pts[k++]; continue; } // Treppe und Wehrgang Feld für Feld
      let j = Math.min(pts.length - 1, k + 24);
      for (let m = k; m <= j; m++) if (pts[m][2]) { j = m - 1; break; }
      while (j > k && !(this.clear(ax, az, pts[j][0], pts[j][1]) && (!weg || this.bleibt(ax, az, pts, k, j)))) j--;
      out.push(pts[j]); [ax, az] = pts[j]; k = j + 1;
    }
    out.partial = !reached;
    return out;
  }
}
