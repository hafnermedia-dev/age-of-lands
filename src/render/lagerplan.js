// Verteilt den Bestand eines Volkes auf die Stellplätze seiner Lager. Mit eigenen Beständen zeigt jedes Lager, was wirklich darin liegt; Nahrung und Holz verteilen sich gleichmäßig auf alle, die sie aufnehmen.
import { RES } from '../sim/data.js';

const FASST = { food: 220, wood: 220 }, JE = 50;
const menge = (p, g) => Math.floor(RES.includes(g) ? p[g] : p.w.lager[g] || 0), fasst = (g) => FASST[g] || JE;
/** alt: Map „Haus:Platz“ → Ware vom letzten Mal. Belegte Plätze behalten ihre Ware, solange genug davon da ist. Liefert Map „Haus:Platz“ → [Ware, Füllstand 0 bis 2]. */
export function verteile(p, bauten, alt = new Map()) {
  const neu = new Map(), hat = {}, orte = [], will = {}; for (const b of bauten) b.def.stapel.platz.forEach((_, i) => orte.push([`${b.id}:${i}`, b.def.stapel.was]));
  for (const [, was] of orte) for (const g of was) if (will[g] == null) { const n = menge(p, g); will[g] = n > 0 ? Math.ceil(n / fasst(g)) : 0; hat[g] = 0; }
  for (const [k, was] of orte) { const g = alt.get(k); if (g && was.includes(g) && hat[g] < will[g]) { neu.set(k, g); hat[g]++; } }
  // zuerst bekommt jede Ware einen Platz, notfalls von der mit den meisten Plätzen
  const alle = Object.keys(will).filter((g) => will[g]);
  for (const g of alle) if (!hat[g]) {
    let ort = orte.find(([k, was]) => !neu.has(k) && was.includes(g))?.[0];
    if (!ort) { let m = 1; for (const [k, was] of orte) { const h = neu.get(k); if (was.includes(g) && h && hat[h] > m) { m = hat[h]; ort = k; } } if (ort) hat[neu.get(ort)]--; }
    if (ort) { neu.set(ort, g); hat[g] = 1; }
  }
  for (const [k, was] of orte) if (!neu.has(k)) { let g = null, f = 0; for (const q of was) if (will[q] - hat[q] > f) { f = will[q] - hat[q]; g = q; } if (g) { neu.set(k, g); hat[g]++; } }
  const rest = {}, aus = new Map(); for (const [k] of orte) { const g = neu.get(k); if (!g) continue; rest[g] ??= menge(p, g); const n = Math.min(rest[g], fasst(g)) / fasst(g); rest[g] -= fasst(g); aus.set(k, [g, n < 0.34 ? 0 : n < 0.75 ? 1 : 2]); }
  return aus;
}
/** Wie verteile, aber jedes Lager für sich mit seinem eigenen Bestand */
export function verteileEigen(p, bauten, alt = new Map()) {
  const aus = new Map(), zahl = (g) => bauten.filter((b) => b.def.stapel.was.includes(g)).length || 1, food = p.food / zahl('food'), wood = p.wood / zahl('wood');
  for (const b of bauten) for (const [k, q] of verteile({ food, wood, w: { lager: b.lg || {} } }, [b], alt)) aus.set(k, q); return aus;
}
