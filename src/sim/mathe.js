// Winkel und Längen nur aus Grundrechenarten und Wurzel. Die sind in jedem Browser bitgenau gleich, Math.sin und Co. nicht.
// Im Mehrspieler rechnet jeder Rechner dieselbe Partie; schon die letzte Nachkommastelle würde sie auseinanderlaufen lassen.
const H = Math.PI / 2, Q = Math.PI / 4;
const s = (x) => { const y = x * x; return x * (1 + y * (-1 / 6 + y * (1 / 120 + y * (-1 / 5040 + y * (1 / 362880 + y * (-1 / 39916800 + y * (1 / 6227020800 - y / 1307674368000))))))); };
const c = (x) => { const y = x * x; return 1 + y * (-1 / 2 + y * (1 / 24 + y * (-1 / 720 + y * (1 / 40320 + y * (-1 / 3628800 + y * (1 / 479001600 - y / 87178291200)))))); };
const dreh = (x, d) => { const n = Math.round(x / H), r = x - n * H; switch ((((n + d) % 4) + 4) % 4) { case 0: return s(r); case 1: return c(r); case 2: return -s(r); default: return -c(r); } };
export const sin = (x) => dreh(x, 0);
export const cos = (x) => dreh(x, 1);
export const hypot = (a, b) => Math.sqrt(a * a + b * b);
const T8 = Math.SQRT2 - 1;
function atan(x) { // 0 ≤ x ≤ 1
  let o = 0; if (x > T8) { x = (x - 1) / (x + 1); o = Q; } const h = x / (1 + Math.sqrt(1 + x * x)), y = h * h; // Winkel halbieren, dann konvergiert die Reihe schnell
  let r = 0; for (let k = 23; k >= 1; k -= 2) r = 1 / k - y * r; return o + 2 * h * r;
}
export function atan2(y, x) {
  if (x === 0 && y === 0) return 0; const a = Math.abs(x), b = Math.abs(y); let r = a >= b ? atan(b / a) : H - atan(a / b);
  if (x < 0) r = Math.PI - r; return y < 0 ? -r : r;
}
/** Potenz mit ganzer Hochzahl */
export const hoch = (x, n) => { let r = 1; for (let i = 0; i < n; i++) r *= x; return r; };
