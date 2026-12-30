// Prozedurale, punktsymmetrische Insel mit Fluss, Furten und Hochflächen.
import * as Mh from './mathe.js';
import { N } from './data.js';
import { GROESSEN, HIRSCHE } from './karten.js';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.get = () => s; next.set = (v) => { s = v >>> 0; }; // für Spielstände
  return next;
}
const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s, o = 4) => {
  let v = 0, a = 0.5, t = 0;
  for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i * 17); t += a; a *= 0.5; x *= 2.03; y *= 2.03; }
  return v / t;
};
const sym = (x, z, f, s) => 0.5 + (fbm(x * f, z * f, s) + fbm((N - x) * f, (N - z) * f, s) - 1) * 0.72;

/** Inselwelt: Mittelpunkt und Halbmesser jeder Insel. Zuerst die Heimatinseln, dann Neuland. Alles liegt punktsymmetrisch. */
export function inselplan(four, gr) {
  const m = N / 2, I = (dx, dz, r, frei) => ({ x: m + dx * gr, z: m + dz * gr, r: r * (0.35 + 0.65 * gr), frei });
  return four ? [I(-43, 43, 30), I(43, -43, 30), I(-43, -43, 30), I(43, 43, 30), I(0, 0, 17, 1)] : [I(-43, 43, 38), I(43, -43, 38), I(-45, -45, 25, 1), I(45, 45, 25, 1), I(0, 0, 12, 1)];
}
export const BASES = [{ x: 37, z: 123 }, { x: 123, z: 37 }, { x: 37, z: 37 }, { x: 123, z: 123 }];

/** Startpunkte einer Karte; kleinere Inseln rücken sie zur Mitte */
export const basen = (groesse) => { const f = GROESSEN[groesse]?.f ?? 1; return BASES.map((b) => ({ x: N / 2 + Math.round((b.x - N / 2) * f), z: N / 2 + Math.round((b.z - N / 2) * f) })); };
/** n: Spielerzahl. Ab drei Spielern teilt ein Flusskreuz die Insel in vier Viertel. hill: trockene Mitte für die Festung. plain: offenes Schlachtfeld. */
export function generateMap(seed, { n: count = 2, hill = false, plain = false, flat = false, land = 'fluss', groesse = 'gross', hirsche = 'normal', woelfe = 'normal' } = {}) {
  const four = count > 2, gr = GROESSEN[groesse]?.f ?? 1, BASES = basen(groesse), bases = BASES.slice(0, four ? 4 : 2), wildF = (HIRSCHE[hirsche]?.f ?? 1) * (land === 'steppe' ? 1.5 : 1), dist = (x, z) => bases.map((b) => Mh.hypot(x - b.x, z - b.z)), away = (x, z, d) => dist(x, z).every((v) => v >= d);
  const W = N + 1;
  const h = new Float32Array(W * W), terrain = new Uint8Array(N * N), reach = new Uint8Array(N * N);
  const half = N / 2, weit = half * gr, inseln = land === 'inseln' && !plain && !flat ? inselplan(four, gr) : null;
  for (let versuch = 0; versuch < 5; versuch++) { // Berge und Seen dürfen keinen Startpunkt abschneiden; sonst wird das Gelände schrittweise sanfter
  terrain.fill(0); reach.fill(0);
  for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) {
    const dx = (x - half) / weit, dz = (z - half) / weit;
    const r = Math.sqrt(Math.sqrt(dx * dx * dx * dx + dz * dz * dz * dz));
    const coast = 1 - smooth(0.76, 0.99, r + (sym(x, z, 0.05, seed + 5) - 0.5) * 0.3);
    const s = (x + z) / 2; // Position entlang des Flusses
    const dv = x - half + Mh.sin(dz * Math.PI * 1.3) * 5, dh = z - half + Mh.sin(dx * Math.PI * 1.3) * 5;
    const d = plain ? 99 : four ? (Math.abs(dv) < Math.abs(dh) ? dv : dh) : (x - z) / Math.SQRT2 + Mh.sin(((s - half) / weit) * Math.PI * 1.3) * 8;
    const river = land === 'seen' || inseln ? 0 : 1 - smooth(2.2, 7.5, Math.abs(d));
    let base = 9;
    for (const b of bases) base = Math.min(base, Mh.hypot(x - b.x, z - b.z) / 22);
    const wild = plain ? 0 : smooth(0.8, 1.35, base) * (1 - smooth(0, 1, 1 - smooth(7, 16, Math.abs(d))));
    const n = sym(x, z, 0.035, seed);
    let y = 1.1 + (sym(x, z, 0.09, seed + 31) - 0.5) * 0.9;
    if (land === 'gebirge' && !plain) y += wild * (smooth(0.4, 0.75, n) * 4.2 + smooth(0.53, 0.59, n) * 2.8) * Mh.hoch(0.62, versuch);
    else y += wild * (smooth(0.45, 0.85, n) * 3 + smooth(0.6, 0.65, n) * 2.4) * (land === 'steppe' ? 0.2 : land === 'seen' ? 0.6 : 1);
    if (land === 'seen' && !plain) { const see = smooth(0.55, 0.62, sym(x, z, 0.05, seed + 77) - versuch * 0.012) * smooth(0.85, 1.25, base); y += ((versuch > 3 ? -0.14 : -1.7) - y) * see; }
    const along = four ? Math.abs(Math.abs(dv) < Math.abs(dh) ? z - half : x - half) : 0;
    const ford = four ? Math.min(along, Math.abs(along - weit * 0.5)) : Math.min(Math.abs(s - half), Math.abs(s - (half - weit * 0.48)), Math.abs(s - (half + weit * 0.48)));
    const bed = -1.5 + 1.38 * (1 - smooth(3.2, 6, ford));
    y = y + (bed - y) * river;
    if (hill) { const k = 1 - smooth(8, 15, Mh.hypot(x - half, z - half)); y += (1.3 - y) * k; }
    if (flat) y = 1.1;
    if (inseln) { // jede Insel hat ihre eigene Küste, dazwischen ist tiefes Wasser
      const rau = (sym(x, z, 0.07, seed + 5) - 0.5) * 9 * (versuch > 2 ? 0.4 : 1); let k = 0; for (const e of inseln) k = Math.max(k, 1 - smooth(e.r - 6, e.r + 3, Mh.hypot(x - e.x, z - e.z) + rau)); y = -2.6 + (y + 2.6) * k * coast; h[z * W + x] = y; continue;
    }
    y = -2.6 + (y + 2.6) * coast;
    h[z * W + x] = y;
  }
  // Begehbarkeit: tiefes Wasser und steile Hänge sperren
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = z * W + x, a = h[i], b = h[i + 1], c = h[i + W], d = h[i + W + 1];
    const lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d);
    if (lo < -0.32 || hi - lo > 0.85 || x < 2 || z < 2 || x > N - 3 || z > N - 3) terrain[z * N + x] = 1;
  }
  // Erreichbarkeit ab Basis 0
  const st = (inseln || [BASES[0]]).map((b) => (b.z | 0) * N + (b.x | 0)).filter((i) => !terrain[i]);
  for (const i of st) reach[i] = 1;
  while (st.length) {
    const i = st.pop();
    for (const o of [1, -1, N, -N]) if (!terrain[i + o] && !reach[i + o]) { reach[i + o] = 1; st.push(i + o); }
  }
  if (inseln) { // die Heimatinseln müssen getrennt und groß genug sein
    const nr = new Uint8Array(N * N); let gut = true; bases.forEach((b, k) => { const i0 = (b.z | 0) * N + (b.x | 0), q = [i0]; if (terrain[i0] || nr[i0]) { gut = false; return; } nr[i0] = k + 1; for (let j = 0; j < q.length; j++) for (const o of [1, -1, N, -N]) if (!terrain[q[j] + o] && !nr[q[j] + o]) { nr[q[j] + o] = k + 1; q.push(q[j] + o); } if (q.length < 900) gut = false; }); if (gut) break; continue;
  }
  if (land === 'fluss' || plain || flat || bases.every((b) => reach[(b.z | 0) * N + (b.x | 0)])) break;
  }
  const heightAt = (x, z) => {
    x = Math.min(N - 0.001, Math.max(0, x)); z = Math.min(N - 0.001, Math.max(0, z));
    const xi = x | 0, zi = z | 0, fx = x - xi, fz = z - zi, i = zi * W + xi;
    return (h[i] * (1 - fx) + h[i + 1] * fx) * (1 - fz) + (h[i + W] * (1 - fx) + h[i + W + 1] * fx) * fz;
  };

  const res = [], taken = new Uint8Array(N * N), treasures = [];
  const ok = (x, z, minH = 0.35) => {
    const i = (z | 0) * N + (x | 0);
    return x > 3 && z > 3 && x < N - 3 && z < N - 3 && reach[i] && !taken[i] && heightAt(x, z) > minH;
  };
  const put = (type, x, z) => {
    x = (x | 0) + 0.5; z = (z | 0) + 0.5;
    const big = type === 'mine';
    const cells = big ? [[0, 0], [-1, 0], [0, -1], [-1, -1]] : [[0, 0]];
    for (const [px, pz, m] of [[x, z, 0], [N - x, N - z, 1]]) for (const [a, b] of cells) if (!ok(px + (m ? -a : a), pz + (m ? -b : b))) return false;
    for (const [px, pz, m] of [[x, z, 0], [N - x, N - z, 1]]) {
      for (const [a, b] of cells) taken[((pz + (m ? -b : b)) | 0) * N + ((px + (m ? -a : a)) | 0)] = 1;
      const o = big ? (m ? 0.5 : -0.5) : 0;
      res.push({ type, x: px + o, z: pz + o });
    }
    return true;
  };
  const R = rng(seed + 99);
  if (flat) return { h, W, heightAt, terrain, res, treasures, sites: [], bases };
  if (hill) for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) if (Mh.hypot(x, z) < 8.5) taken[(half + z) * N + half + x] = 1;
  if (plain) { // Schlachtfeld: nur Wald an den Rändern
    for (let z = 4; z < N / 2; z++) for (let x = 4; x < N - 4; x++) if (Mh.hypot(x - half, z - half) > 50 && away(x, z, 16) && R() < smooth(0.5, 0.7, sym(x, z, 0.075, seed + 200)) * 0.5) put('tree', x, z);
    return { h, W, heightAt, terrain, res, treasures, sites: [], bases };
  }
  const cluster = (type, n, cx, cz, rad) => {
    let c = 0;
    for (let t = 0; t < n * 30 + 40 && c < n; t++) {
      const a = R() * 6.283, d = Math.sqrt(R()) * rad * (1 + t / (n * 12)); // Radius wächst, bis Platz ist
      if (put(type, cx + Mh.cos(a) * d, cz + Mh.sin(a) * d)) c++;
    }
  };
  for (const B of four ? [BASES[0], BASES[2]] : [BASES[0]]) { // die übrigen Basen entstehen durch Spiegelung
  const near = (a, d) => [B.x + Mh.cos(a) * d, B.z + Mh.sin(a) * d];
  const a0 = R() * 6.283;
  cluster('berry', land === 'winter' ? 3 : 5, ...near(a0, 10), 2.2);
  cluster('mine', 1, ...near(a0 + 1.7, 12), 2);
  cluster('mine', 1, ...near(a0 + 5.6, 19), 2);
  cluster('deer', Math.round(7 * wildF), ...near(a0 + 3.2, 14), 3.5);
  cluster('tree', 22, ...near(a0 + 0.9, 17), 4.2);
  cluster('tree', 22, ...near(a0 + 2.5, 17), 4.2);
  cluster('tree', 20, ...near(a0 + 4.6, 18), 4.2);
  }
  for (let i = 0; i < 9; i++) {
    const x = half + (14 + R() * (N - 28) - half) * gr, z = half + (14 + R() * (N - 28) - half) * gr;
    if (!away(x, z, 24)) continue;
    const t = i % 3;
    cluster(t === 0 ? 'mine' : t === 1 ? 'deer' : 'berry', t === 0 ? 1 : t === 1 ? Math.round(6 * wildF) : 4, x, z, 3.5);
  }
  if (inseln) for (const e of inseln) if (e.frei && (e.x < half || (e.x === half && e.z <= half))) { // Neuland lohnt die Überfahrt; die Gegeninsel entsteht durch Spiegelung
    const a = R() * 6.283, q = (k, d) => [e.x + Mh.cos(a + k) * e.r * d, e.z + Mh.sin(a + k) * e.r * d]; cluster('mine', e.r > 20 ? 2 : 1, ...q(0, 0.35), 3); cluster('berry', 6, ...q(2.1, 0.4), 2.5); cluster('deer', Math.round(6 * wildF), ...q(4.2, 0.4), 3.5); cluster('tree', e.r > 20 ? 34 : 14, ...q(3.1, 0.55), 5);
  }
  if (land === 'gebirge') for (let i = 0, da = 0; i < 40 && da < 3; i++) { const x = 20 + R() * (N - 40), z = 20 + R() * (N - 40); if (away(x, z, 22) && put('mine', x, z)) da++; }
  for (let i = 0; i < 40 && treasures.length < 8; i++) {
    const x = half + (16 + R() * (N - 32) - half) * gr, z = half + (16 + R() * (N - 32) - half) * gr;
    if (!ok(x, z) || !ok(N - x, N - z)) continue;
    if (!away(x, z, 26)) continue;
    if (treasures.some((t) => Mh.hypot(t.x - x, t.z - z) < 16)) continue;
    const kind = ['wood', 'food', 'coin', 'xp'][(R() * 4) | 0], amt = 80 + ((R() * 6) | 0) * 20, g = 1 + ((R() * 3) | 0), wer = R() < 0.5 ? 'wolf' : 'outlaw', who = woelfe === 'keine' ? 'outlaw' : wer;
    for (const [px, pz] of [[x, z], [N - x, N - z]]) {
      treasures.push({ x: px, z: pz, kind, amt, g, who });
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) taken[((pz + b) | 0) * N + ((px + a) | 0)] = 1;
    }
  }
  const rudel = [];
  if (woelfe === 'rudel') for (let i = 0; i < 240 && rudel.length < 6; i++) { // wilde Rudel fern der Startpunkte
    const x = half + (16 + R() * (N - 32) - half) * gr, z = half + (16 + R() * (N - 32) - half) * gr; if (!ok(x, z) || !ok(N - x, N - z) || !away(x, z, i < 80 ? 28 : 22) || treasures.some((t) => Mh.hypot(t.x - x, t.z - z) < (i < 80 ? 12 : 7)) || rudel.some((t) => Mh.hypot(t.x - x, t.z - z) < 18)) continue;
    const g = 3 + ((R() * 3) | 0); for (const [px, pz] of [[x, z], [N - x, N - z]]) rudel.push({ x: px, z: pz, g });
  }
  // Handelsplätze: zwei gespiegelte Paare, möglichst gleich weit von beiden Basen entfernt
  const sites = [];
  for (let pair = 0; pair < 2; pair++) {
    let best = null, bs = 1e9;
    for (const [far, mid, foot, flat] of [[32, 26, 3, 1], [27, 18, 2, 1.25], [23, 12, 1, 1.28], [18, 7, 1, 1.29]]) { if (best) break; // enge Karten: Anforderungen schrittweise lockern
    for (let z = 12; z < N - 12; z++) for (let x = 12; x < N - 12; x++) {
      const px = x + 0.5, pz = z + 0.5, all = dist(px, pz), [a, b] = four ? all.sort((p, q) => p - q) : all;
      if (a > b || a < far || Mh.hypot(2 * px - N, 2 * pz - N) < mid || sites.some((q) => Mh.hypot(q.x - px, q.z - pz) < mid)) continue;
      const s = b - a + (sites.length ? 0 : Math.abs(Mh.hypot(2 * px - N, 2 * pz - N) - 40) * 0.2); if (s >= bs) continue;
      let lo = 99, hi = -99, free = true;
      for (let j = -foot; j <= foot && free; j++) for (let i = -foot; i <= foot && free; i++) { if (!ok(px + i, pz + j, 0.3) || !ok(N - px - i, N - pz - j, 0.3)) free = false; if (Math.abs(i) < 3 && Math.abs(j) < 3) { const h2 = heightAt(px + i, pz + j); lo = Math.min(lo, h2); hi = Math.max(hi, h2); } }
      if (free && hi - lo < flat) { best = [px, pz]; bs = s; }
    } }
    if (best) for (const [x, z] of [best, [N - best[0], N - best[1]]]) { sites.push({ x, z }); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) taken[((z + j) | 0) * N + ((x + i) | 0)] = 1; }
  }
  // Wälder
  for (let z = 4; z < N - 4; z++) for (let x = 4; x < N - 4; x++) {
    if (x + z * N > (N * N) / 2) break;
    if (!away(x, z, 21)) continue;
    const f = sym(x, z, 0.075, seed + 200);
    if (R() < (land === 'wald' ? smooth(0.48, 0.66, f) * 0.7 + 0.01 : land === 'steppe' ? smooth(0.64, 0.8, f) * 0.45 + 0.0015 : smooth(0.56, 0.72, f) * 0.62 + 0.004)) put('tree', x, z);
  }
  // Schneisen: kein Handelsplatz darf vom Wald eingeschlossen sein
  const wood = new Set(res.filter((r) => r.type === 'tree').map((r) => (r.z | 0) * N + (r.x | 0))), rock = new Set();
  for (const r of res) if (r.type === 'mine') for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) rock.add(((r.z + b) | 0) * N + ((r.x + a) | 0)); else if (r.type === 'berry') rock.add((r.z | 0) * N + (r.x | 0));
  const B = BASES[0], links = four ? [...sites, { x: BASES[2].x, z: BASES[2].z - 5 }, { x: BASES[1].x, z: BASES[1].z - 5 }] : [...sites];
  if (hill) links.push({ x: half, z: half + 9 });
  for (const q of links) {
    const goal = ((B.z + 5) | 0) * N + (B.x | 0), from = new Map([[(q.z | 0) * N + (q.x | 0), -1]]), dq = [[...from.keys()], []]; let end = -1;
    for (let k = 0; dq[k]?.length && end < 0; k++) for (let i = 0; i < dq[k].length; i++) { // Kosten = zu fällende Bäume
      const c = dq[k][i]; if (inseln ? terrain[c + 1] || terrain[c - 1] || terrain[c + N] || terrain[c - N] : c === goal) { end = c; break; } // auf Inseln führt die Schneise zum Strand
      for (const o of [1, -1, N, -N]) { const n = c + o; if (from.has(n) || terrain[n] || rock.has(n)) continue; from.set(n, c); (dq[k + (wood.has(n) ? 1 : 0)] ||= []).push(n); }
      dq[k + 1] ||= [];
    }
    for (let c = end; c >= 0; c = from.get(c)) if (wood.has(c)) for (const n of [c, N * N - 1 - c]) { wood.delete(n); const i = res.findIndex((r) => r.type === 'tree' && (r.z | 0) * N + (r.x | 0) === n); if (i >= 0) res.splice(i, 1); }
  }
  return { h, W, heightAt, terrain, res, treasures, rudel, sites, bases };
}
