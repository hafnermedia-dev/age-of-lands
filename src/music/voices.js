// Akustische Instrumente als Klangmodelle: Saiten, Bögen, Bläser und Felle werden berechnet und als kurze Aufnahmen abgelegt.
// Reines Rechnen ohne Web Audio, damit es im Hintergrund (bake.js) und in den Tests läuft.
export const RATE = 32000;
const TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12);

/** lo–hi: Tonumfang, step: Abstand der Aufnahmen in Halbtönen, vol/pan/hall: Platz im Orchester, hell: Klanghelle */
export const BAND = {
  guitar: { lo: 40, hi: 79, step: 4, vol: 0.62, pan: -0.25, hall: 0.22, hell: 5200 },
  flute: { lo: 60, hi: 91, step: 5, vol: 0.34, pan: 0.2, hall: 0.42, hell: 6000, held: 1 },
  cello: { lo: 36, hi: 72, step: 4, vol: 0.5, pan: 0.3, hall: 0.36, hell: 4200, held: 1 },
  mandolin: { lo: 55, hi: 88, step: 5, vol: 0.8, pan: 0.42, hall: 0.26, hell: 7000 },
  dulcimer: { lo: 55, hi: 90, step: 5, vol: 0.5, pan: -0.5, hall: 0.36, hell: 7000 },
  pizz: { lo: 34, hi: 82, step: 5, vol: 0.5, pan: -0.1, hall: 0.4, hell: 3800 },
  oboe: { lo: 58, hi: 86, step: 5, vol: 0.27, pan: 0.05, hall: 0.4, hell: 5500, held: 1 },
  violins: { lo: 55, hi: 91, step: 4, vol: 0.4, pan: -0.38, hall: 0.46, hell: 5000, held: 1 },
  low: { lo: 28, hi: 64, step: 4, vol: 0.5, pan: 0.36, hall: 0.4, hell: 2600, held: 1 },
  horn: { lo: 41, hi: 74, step: 4, vol: 0.36, pan: -0.15, hall: 0.55, hell: 2600, held: 1 },
  timpani: { lo: 38, hi: 53, step: 4, vol: 0.6, pan: 0.12, hall: 0.5, hell: 2500 },
  drum: { lo: 60, hi: 60, step: 1, vol: 0.5, pan: 0, hall: 0.45, hell: 3000 },
};
export const pitches = (n) => { const b = BAND[n], l = []; for (let p = b.lo + (b.step >> 1); p < b.hi + b.step / 2; p += b.step) l.push(p); return l; };

function random(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Resonanz eines Klangkörpers, zum Original gemischt */
function body(x, list) {
  const y = Float32Array.from(x);
  for (const [f, q, g] of list) { const w = (TAU * f) / RATE, a = Math.sin(w) / (2 * q), n = 1 + a, c = (-2 * Math.cos(w)) / n, d = (1 - a) / n, b = a / n; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b * (x[i] - x2) - c * y1 - d * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] += v * g; } }
  return y;
}
/** Gezupfte oder angeschlagene Saite: ein Rauschimpuls läuft gedämpft in der Saitenlänge um (Karplus-Strong). */
function string(f, sec, { t60, soft, pick, hard = 1, cents = 0 }, R) {
  const n = Math.floor(sec * RATE), y = new Float32Array(n), F = f * 2 ** (cents / 1200), per = RATE / F, s = soft, dl = Math.max(2, Math.floor(per - s - 0.1)), fr = per - s - dl, ap = (1 - fr) / (1 + fr);
  const d = new Float32Array(dl), e = new Float32Array(dl); let l = 0, m = 0; for (let i = 0; i < dl; i++) { l += (R() * 2 - 1 - l) * hard; e[i] = l; m += l / dl; }
  const c = Math.max(1, Math.round(dl * pick)); for (let i = 0; i < dl; i++) d[i] = e[i] - m - (e[(i - c + dl) % dl] - m) * 0.9;
  const rho = 10 ** (-3 / (F * t60)); let k = 0, p = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) { const v = d[k]; y[i] = v; const lp = (v * (1 - s) + p * s) * rho; p = v; const o = ap * lp + ax - ap * ay; ax = lp; ay = o; d[k] = o; if (++k === dl) k = 0; }
  return y;
}
/** Eine Schwingung als Tabelle aus Obertönen */
function wave(f, amp) { const T = new Float32Array(2049), n = Math.min(60, Math.floor(13500 / f)); for (let h = 1; h <= n; h++) { const a = amp(h, h * f), ph = h * h * 0.7; for (let i = 0; i < 2048; i++) T[i] += a * Math.sin((TAU * h * i) / 2048 + ph); } T[2048] = T[0]; return T; }
const peak = (f, c, w, g) => g * Math.exp(-(((f - c) / w) ** 2));
/** Gehaltener Ton: mehrere Spieler mit eigenem Vibrato, eigener Stimmung und einem Rest Strich- oder Atemgeräusch */
function held(f, sec, { soft, full, players = 1, detune = 0, vib = 0, rate = 5.2, rise = 0.1, noise = 0, trem = 0 }, R) {
  const n = Math.floor(sec * RATE), y = new Float32Array(n), A = wave(f, soft), B = wave(f, full);
  for (let q = 0; q < players; q++) {
    let ph = R() * 2048, drift = 0, goal = 0; const ct = players > 1 ? (q / (players - 1) - 0.5) * 2 * detune + (R() - 0.5) * 3 : 0, vr = rate * (0.93 + R() * 0.14), vp = R() * TAU, start = players > 1 ? R() * 0.035 : 0, on = 0.25 + R() * 0.2, r = rise * (0.85 + R() * 0.4);
    let inc = 0, amp = 0, br = 0;
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) { const t = i / RATE - start; if (i % 3200 === 0) goal = (R() - 0.5) * 5; drift += (goal - drift) * 0.01; const v = Math.sin(TAU * vr * t + vp) * Math.min(1, Math.max(0, (t - on) / 0.6)); inc = ((f * 2 ** ((ct + drift + v * vib) / 1200)) / RATE) * 2048; const u = Math.max(0, Math.min(1, t / r)); amp = u * u * (3 - 2 * u) * (1 + v * trem); br = Math.min(1, u * (0.55 + 0.45 * Math.min(1, Math.max(0, t) / 1.4))); }
      const k = ph | 0, z = ph - k; y[i] += (A[k] + (A[k + 1] - A[k]) * z) * amp * (1 - br) + (B[k] + (B[k + 1] - B[k]) * z) * amp * br; ph += inc; if (ph >= 2048) ph -= 2048;
    }
  }
  if (noise) { let a = 0, b = 0; const w = Math.min(0.9, (TAU * Math.min(5000, f * 2.2)) / RATE); let mx = 0; for (let i = 4000; i < Math.min(n, 12000); i++) mx = Math.max(mx, Math.abs(y[i])); for (let i = 0; i < n; i++) { a += (R() * 2 - 1 - a) * w; b += (a - b) * w * 0.4; const t = i / RATE; y[i] += (a - b) * mx * noise * Math.min(1, t / 0.04) * (1 + 1.6 * Math.exp(-t / 0.07)); } }
  return y;
}
function modes(f, sec, list, thump, R) { const n = Math.floor(sec * RATE), y = new Float32Array(n); for (const [r, a, t] of list) { const w = (TAU * f * r) / RATE; for (let i = 0; i < n; i++) y[i] += a * Math.sin(w * i * (1 + 0.004 * Math.exp(-i / 900))) * Math.exp(-i / (t * RATE)); } let l = 0; for (let i = 0; i < n; i++) { l += (R() * 2 - 1 - l) * 0.12; y[i] += l * thump * Math.exp(-i / (0.03 * RATE)); } for (let i = 0; i < 40; i++) y[i] *= i / 40; return y; }
const mix = (a, b, g = 1) => { for (let i = 0; i < a.length; i++) a[i] += b[i] * g; return a; };

const MAKE = {
  guitar: (f, R) => body(string(f, 3.2, { t60: Math.min(5, 700 / f + 1.4), soft: 0.42, pick: 0.21, hard: 0.45 }, R), [[104, 5, 0.7], [205, 6, 0.6], [410, 5, 0.35], [2300, 2, 0.15]]),
  mandolin: (f, R) => body(mix(string(f, 2, { t60: 1.9, soft: 0.3, pick: 0.13, hard: 0.7, cents: -3 }, R), string(f, 2, { t60: 1.8, soft: 0.3, pick: 0.13, hard: 0.7, cents: 4 }, R)), [[290, 4, 0.6], [620, 4, 0.5], [2800, 2, 0.25]]),
  dulcimer: (f, R) => body(mix(string(f, 3, { t60: 3.4, soft: 0.2, pick: 0.09, hard: 0.55, cents: -2 }, R), string(f, 3, { t60: 3, soft: 0.22, pick: 0.09, hard: 0.55, cents: 3 }, R)), [[240, 3, 0.5], [900, 3, 0.35]]),
  pizz: (f, R) => { const y = string(f, 1.3, { t60: Math.max(0.35, Math.min(1.1, 130 / f + 0.3)), soft: 0.5, pick: 0.28, hard: 0.3, cents: -4 }, R); return body(mix(y, string(f, 1.3, { t60: Math.max(0.35, Math.min(1, 120 / f + 0.3)), soft: 0.5, pick: 0.24, hard: 0.3, cents: 5 }, R)), [[200, 3, 0.8], [440, 4, 0.5]]); },
  cello: (f, R) => { const s = (k) => (h, x) => (1 / h ** k) * (0.5 + peak(x, 220, 90, 0.8) + peak(x, 420, 140, 0.7) + peak(x, 1500, 500, 0.5) + peak(x, 2400, 600, 0.35)) / (1 + (x / 3600) ** 4); return held(f, 5, { soft: s(1.7), full: s(1.15), vib: 13, rate: 5.3, rise: 0.12, noise: 0.05, trem: 0.05 }, R); },
  violins: (f, R) => { const s = (k) => (h, x) => (1 / h ** k) * (0.5 + peak(x, 290, 80, 0.5) + peak(x, 520, 160, 0.7) + peak(x, 1100, 350, 0.4) + peak(x, 2700, 800, 0.5)) / (1 + (x / 4800) ** 4); return held(f, 5, { soft: s(1.8), full: s(1.25), players: 6, detune: 7, vib: 14, rate: 5.7, rise: 0.2, noise: 0.05, trem: 0.04 }, R); },
  low: (f, R) => { const s = (k) => (h, x) => (1 / h ** k) * (0.5 + peak(x, 120, 50, 0.6) + peak(x, 240, 90, 0.7) + peak(x, 700, 300, 0.4)) / (1 + (x / 2600) ** 4); return held(f, 5, { soft: s(1.7), full: s(1.2), players: 4, detune: 6, vib: 9, rate: 5, rise: 0.16, noise: 0.05 }, R); },
  flute: (f, R) => held(f, 5, { soft: (h) => [0, 1, 0.22, 0.08, 0.02][h] || 0, full: (h) => [0, 1, 0.42, 0.2, 0.07, 0.03, 0.01][h] || 0, vib: 9, rate: 4.9, rise: 0.08, noise: 0.16, trem: 0.13 }, R),
  oboe: (f, R) => { const s = (k) => (h, x) => (h === 1 ? 0.55 : 1 / h ** k) * (0.35 + peak(x, 1150, 420, 1.1) + peak(x, 2900, 600, 0.45)) / (1 + (x / 5200) ** 4); return held(f, 5, { soft: s(1.1), full: s(0.8), vib: 8, rate: 5.1, rise: 0.06, noise: 0.03, trem: 0.07 }, R); },
  horn: (f, R) => { const s = (c) => (h, x) => (1 / h ** 0.55) / (1 + (x / c) ** 3); return held(f, 5, { soft: s(520), full: s(1050), players: 2, detune: 3, rise: 0.11, noise: 0.02 }, R); },
  timpani: (f, R) => modes(f, 2.6, [[1, 1, 0.75], [1.5, 0.6, 0.6], [1.99, 0.35, 0.45], [2.44, 0.2, 0.3], [0.62, 0.3, 0.12]], 1.2, R),
  drum: (f, R) => modes(92, 1, [[1, 1, 0.2], [1.59, 0.5, 0.13], [2.14, 0.35, 0.1], [2.65, 0.2, 0.07]], 2.2, R),
};
/** Gleiche Lautheit für alle Töne: gehaltene nach mittlerem Pegel, gezupfte nach dem Anschlag */
function level(y, sus) { let s = 0, m = 0; const a = sus ? RATE >> 1 : 0, b = Math.min(y.length, sus ? RATE * 2 : RATE * 0.35) | 0; for (let i = a; i < b; i++) s += y[i] * y[i]; for (let i = 0; i < y.length; i++) m = Math.max(m, Math.abs(y[i])); const g = Math.min(0.16 / (Math.sqrt(s / (b - a)) || 1), 0.95 / (m || 1)), n = y.length, e = Math.min(n, RATE * 0.25) | 0; for (let i = 0; i < n; i++) y[i] *= g * Math.min(1, (n - 1 - i) / e); return y; }
export function sample(name, midi) { return level(MAKE[name](hz(midi), random(midi * 977 + name.length * 131 + name.charCodeAt(0))), BAND[name].held); }

/** Nachhall eines Konzertsaals: frühe Reflexionen und ein Ausklang, der nach oben schneller verklingt. rate muss die Rate des Ausgabegeräts sein. */
export function hall(sec = 2.6, rate = RATE) {
  return [11, 29].map((seed) => { const R = random(seed), n = Math.floor(sec * rate), y = new Float32Array(n); let l = 0, e = 0; for (let i = 0; i < n; i++) { const t = i / rate, k = 0.5 * Math.exp(-t * 1.5) + 0.05; l += (R() * 2 - 1 - l) * k; y[i] = t < 0.02 ? 0 : (l / Math.sqrt(k)) * Math.exp(-t * 2.7) * Math.min(1, (t - 0.02) / 0.05) * 0.6; } for (let i = 0; i < 9; i++) y[Math.floor((0.012 + R() * 0.075) * rate)] += (R() < 0.5 ? -1 : 1) * (1.6 - i * 0.12); for (let i = 0; i < n; i++) e += y[i] * y[i]; const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) y[i] *= g; return y; });
}
